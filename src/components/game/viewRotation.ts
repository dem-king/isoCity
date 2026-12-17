// View rotation system
// ============================================================================
// IsoCity renders pre-baked 2D isometric sprites, so the camera cannot orbit
// continuously in 3D. Instead the whole city can be rotated in 90° steps
// around the map centre (the classic 2D isometric "four view directions"
// trick): every tile is re-projected into view space while buildings stay
// upright, exactly as if the city had been rebuilt facing the new direction.
//
// View space = the rotated coordinate system the renderer draws in.
// World space = the authoritative simulation coordinates (state.grid).
//
// Rotation k (clockwise steps of the view):
//   k = 0: (wx, wy) -> (wx, wy)
//   k = 1: (wx, wy) -> (N1 - wy, wx)
//   k = 2: (wx, wy) -> (N1 - wx, N1 - wy)
//   k = 3: (wx, wy) -> (wy, N1 - wx)
// where N1 = gridSize - 1.
// ============================================================================

import { BuildingType, Tile } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import type { CarDirection } from './types';

export type ViewRotation = 0 | 1 | 2 | 3;

// Module-level rotation state. Only one city canvas is active at a time (the
// same pattern as the active sprite pack in renderConfig.ts), so keeping this
// here lets every coordinate helper (gridToScreen, DIRECTION_META, terrain,
// entity systems, ...) stay rotation-aware without threading a parameter
// through dozens of call sites.
let currentRotation: ViewRotation = 0;
let currentGridSize = 0;

export function normalizeViewRotation(value: number): ViewRotation {
  return (((Math.round(value) % 4) + 4) % 4) as ViewRotation;
}

/** Update the active view rotation. Called synchronously during render so the
 *  whole pipeline sees the new orientation before drawing. */
export function setViewRotationState(rotation: number, gridSize: number): void {
  currentRotation = normalizeViewRotation(rotation);
  if (gridSize > 0) currentGridSize = gridSize;
}

export function getViewRotation(): ViewRotation {
  return currentRotation;
}

export function getRotationGridSize(): number {
  return currentGridSize;
}

/** Rotate a world tile coordinate into view space. Works with fractions too. */
export function worldToView(
  wx: number,
  wy: number,
  gridSize: number,
  rotation: ViewRotation = currentRotation
): { x: number; y: number } {
  const n1 = gridSize - 1;
  switch (rotation) {
    case 1:
      return { x: n1 - wy, y: wx };
    case 2:
      return { x: n1 - wx, y: n1 - wy };
    case 3:
      return { x: wy, y: n1 - wx };
    default:
      return { x: wx, y: wy };
  }
}

/** Rotate a view-space tile coordinate back into world space. */
export function viewToWorld(
  vx: number,
  vy: number,
  gridSize: number,
  rotation: ViewRotation = currentRotation
): { x: number; y: number } {
  const n1 = gridSize - 1;
  switch (rotation) {
    case 1:
      return { x: vy, y: n1 - vx };
    case 2:
      return { x: n1 - vx, y: n1 - vy };
    case 3:
      return { x: n1 - vy, y: vx };
    default:
      return { x: vx, y: vy };
  }
}

// World-space step vectors for each cardinal direction (matches utils.ts).
const DIRECTION_STEP: Record<CarDirection, { x: number; y: number }> = {
  north: { x: -1, y: 0 },
  east: { x: 0, y: -1 },
  south: { x: 1, y: 0 },
  west: { x: 0, y: 1 },
};

/** Rotate a grid step vector from world space into view space. */
export function rotateStepToView(
  dx: number,
  dy: number,
  rotation: ViewRotation = currentRotation
): { x: number; y: number } {
  switch (rotation) {
    case 1:
      return { x: -dy, y: dx };
    case 2:
      return { x: -dx, y: -dy };
    case 3:
      return { x: dy, y: -dx };
    default:
      return { x: dx, y: dy };
  }
}

/** Map a world direction to the view-space direction it points along on screen. */
export function rotateDirection(
  direction: CarDirection,
  rotation: ViewRotation = currentRotation
): CarDirection {
  if (rotation === 0) return direction;
  const step = DIRECTION_STEP[direction];
  const viewStep = rotateStepToView(step.x, step.y, rotation);
  if (viewStep.x === -1) return 'north';
  if (viewStep.x === 1) return 'south';
  if (viewStep.y === -1) return 'east';
  return 'west';
}

/** Footprint size in view space (width/height swap for 90°/270° rotations). */
export function getViewBuildingSize(
  buildingType: BuildingType,
  rotation: ViewRotation = currentRotation
): { width: number; height: number } {
  const size = getBuildingSize(buildingType);
  if (rotation % 2 === 1) {
    return { width: size.height, height: size.width };
  }
  return size;
}

// ----------------------------------------------------------------------------
// Rotated view grid
// ----------------------------------------------------------------------------
// The renderer (roads, rails, bridges, beaches, terrain rims, overlays, ...)
// derives connections from neighbouring tiles and assumes a multi-tile
// building's origin tile sits at the min-x/min-y corner of its footprint.
// Rather than teaching every drawing routine about rotation, we hand the
// renderer a rotated copy of the grid: tile positions are view coordinates and
// multi-tile building payloads are moved to the view-space corner of their
// footprint. All adjacency logic then works untouched in view space.

let cachedViewGridSource: Tile[][] | null = null;
let cachedViewGridRotation: ViewRotation = 0;
let cachedViewGridSize = 0;
let cachedViewGrid: Tile[][] | null = null;

export function buildViewGrid(
  worldGrid: Tile[][],
  gridSize: number,
  rotation: ViewRotation
): Tile[][] {
  if (rotation === 0 || !worldGrid) return worldGrid;

  if (
    cachedViewGrid &&
    cachedViewGridSource === worldGrid &&
    cachedViewGridRotation === rotation &&
    cachedViewGridSize === gridSize
  ) {
    return cachedViewGrid;
  }

  const view: Tile[][] = new Array(gridSize);
  for (let vy = 0; vy < gridSize; vy++) {
    const row: Tile[] = new Array(gridSize);
    for (let vx = 0; vx < gridSize; vx++) {
      const world = viewToWorld(vx, vy, gridSize, rotation);
      const src = worldGrid[world.y]?.[world.x];
      // Shallow proxy: keeps the building reference (so live state such as
      // construction progress / fire is shared) but carries view coordinates.
      row[vx] = src ? { ...src, x: vx, y: vy } : src;
    }
    view[vy] = row;
  }

  // Relocate multi-tile building origins to the view-space min corner.
  // Swapping the building payloads between proxy tiles only mutates the
  // freshly created proxies, never the world tiles or building objects.
  for (let wy = 0; wy < gridSize; wy++) {
    const worldRow = worldGrid[wy];
    if (!worldRow) continue;
    for (let wx = 0; wx < gridSize; wx++) {
      const tile = worldRow[wx];
      const type = tile?.building?.type;
      if (!type) continue;
      const size = getBuildingSize(type);
      if (size.width <= 1 && size.height <= 1) continue;

      const c0 = worldToView(wx, wy, gridSize, rotation);
      const c1 = worldToView(wx + size.width - 1, wy, gridSize, rotation);
      const c2 = worldToView(wx, wy + size.height - 1, gridSize, rotation);
      const c3 = worldToView(wx + size.width - 1, wy + size.height - 1, gridSize, rotation);
      const minVx = Math.min(c0.x, c1.x, c2.x, c3.x);
      const minVy = Math.min(c0.y, c1.y, c2.y, c3.y);

      if (minVx === c0.x && minVy === c0.y) continue;

      const originTile = view[c0.y]?.[c0.x];
      const targetTile = view[minVy]?.[minVx];
      if (!originTile || !targetTile) continue;

      const payload = originTile.building;
      originTile.building = targetTile.building;
      targetTile.building = payload;
    }
  }

  cachedViewGridSource = worldGrid;
  cachedViewGridRotation = rotation;
  cachedViewGridSize = gridSize;
  cachedViewGrid = view;
  return view;
}
