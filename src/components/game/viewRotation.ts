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

import { Building, BuildingType, Tile } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import { isCarRoadType, isRoadBridgeTrack } from '@/lib/roadTypes';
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

/** Top-left of the rotated footprint, using world-space width and height. */
export function worldToViewOrigin(
  x: number, y: number, width: number, height: number,
  gridSize: number, rotation: ViewRotation = currentRotation
): { x: number; y: number } {
  const first = worldToView(x, y, gridSize, rotation);
  if (rotation === 0 || (width === 1 && height === 1)) return first;
  // Quarter turns keep the footprint axis-aligned, so two opposite corners suffice.
  const last = worldToView(x + width - 1, y + height - 1, gridSize, rotation);
  return { x: Math.min(first.x, last.x), y: Math.min(first.y, last.y) };
}

/** Recover the world origin from the view origin and the footprint's view-space size. */
export function viewToWorldOrigin(
  x: number, y: number, width: number, height: number,
  gridSize: number, rotation: ViewRotation = currentRotation
): { x: number; y: number } {
  if (rotation === 0 || (width === 1 && height === 1)) return viewToWorld(x, y, gridSize, rotation);
  return worldToViewOrigin(x, y, width, height, gridSize, normalizeViewRotation(-rotation));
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
//
// A few payloads store a WORLD-space axis/flow that the renderer reads as-is:
//   - bridge tiles: bridgeOrientation ('ns'/'ew'), bridgePosition ('start'/'end')
//     and bridgeIndex (ordering along the deck).
//   - one-way roads: `flipped` reverses the flow relative to the tile axis.
// These are re-expressed in view space on the proxy buildings (world data is
// never mutated), otherwise quarter-turn views draw bridge decks across the
// wrong axis (broken "staircase" bridge detached from both roads) and point
// one-way arrows backwards.

/**
 * True when a world-space axis runs in the opposite direction in view space,
 * i.e. its "start" tile ends up at the far end of the view-space axis.
 *   rot 1: world y ('ew') flips;  rot 3: world x ('ns') flips;  rot 2: both flip.
 */
function isAxisReversedInView(worldAxis: 'ns' | 'ew', rotation: ViewRotation): boolean {
  if (rotation === 2) return true;
  if (rotation === 1) return worldAxis === 'ew';
  if (rotation === 3) return worldAxis === 'ns';
  return false;
}

/** Clone a bridge building with its deck metadata re-expressed in view space. */
function toViewBridgeBuilding(building: Building, rotation: ViewRotation): Building {
  const out: Building = { ...building };
  const worldOrientation = building.bridgeOrientation;

  // Quarter turns swap the grid axes
  if (rotation === 1 || rotation === 3) {
    if (worldOrientation === 'ns') out.bridgeOrientation = 'ew';
    else if (worldOrientation === 'ew') out.bridgeOrientation = 'ns';
  }

  if (worldOrientation && isAxisReversedInView(worldOrientation, rotation)) {
    if (building.bridgePosition === 'start') out.bridgePosition = 'end';
    else if (building.bridgePosition === 'end') out.bridgePosition = 'start';
    const span = building.bridgeSpan;
    const index = building.bridgeIndex;
    if (typeof span === 'number' && typeof index === 'number') {
      out.bridgeIndex = span - 1 - index;
    }
  }
  return out;
}

/** World-space axis of a one-way road tile, matching getOneWayAxis in utils.ts. */
function getWorldOneWayAxis(worldGrid: Tile[][], gridSize: number, wx: number, wy: number): 'ns' | 'ew' {
  const isMotorRoadAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
    const building = worldGrid[y]?.[x]?.building;
    if (!building) return false;
    if (building.type === 'bridge') return isRoadBridgeTrack(building.bridgeTrackType);
    return isCarRoadType(building.type);
  };
  const ns = isMotorRoadAt(wx - 1, wy) || isMotorRoadAt(wx + 1, wy);
  const ew = isMotorRoadAt(wx, wy - 1) || isMotorRoadAt(wx, wy + 1);
  return ns && !ew ? 'ns' : ew && !ns ? 'ew' : 'ns';
}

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
      // Shallow proxy: shares the tile payload (so live state such as
      // construction progress / fire stays live) but carries view coordinates.
      // Bridges / one-way roads get a view-space clone of their building below.
      const proxy: Tile | undefined = src ? { ...src, x: vx, y: vy } : src;
      if (proxy) {
        const type = proxy.building.type;
        if (type === 'bridge') {
          // Deck orientation / tower order live in world space
          proxy.building = toViewBridgeBuilding(proxy.building, rotation);
        } else if (type === 'road_oneway') {
          // Flow direction is stored relative to the world axis: when that axis
          // runs backwards in view space the arrow must flip as well.
          const worldAxis = getWorldOneWayAxis(worldGrid, gridSize, world.x, world.y);
          const wasFlipped = proxy.building.flipped === true;
          const isFlippedInView = wasFlipped !== isAxisReversedInView(worldAxis, rotation);
          if (isFlippedInView !== wasFlipped) {
            proxy.building = { ...proxy.building, flipped: isFlippedInView };
          }
        }
      }
      row[vx] = proxy;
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
      const { x: minVx, y: minVy } = worldToViewOrigin(wx, wy, size.width, size.height, gridSize, rotation);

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
