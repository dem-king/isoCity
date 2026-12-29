import { TILE_HEIGHT, TILE_WIDTH } from '../types';
import { viewToWorld, worldToView, type ViewRotation } from '../viewRotation';
import type { Tile } from '@/types/game';

type Point = { x: number; y: number };
type ViewportSize = { width: number; height: number };

// A river may run through the centre of town. Frame an occupied tile close to
// the centroid, falling back to the middle of the map for a new city.
export function cityFocus(grid: Tile[][]): Point {
  const built: Point[] = [];
  let sumX = 0, sumY = 0;
  for (const [y, row] of grid.entries()) {
    for (const [x, tile] of row.entries()) {
      const { type } = tile.building;
      if (type === 'water' || type === 'tree' || type === 'grass' || type === 'empty') continue;
      built.push({ x, y });
      sumX += x;
      sumY += y;
    }
  }
  const middle = (grid.length - 1) / 2;
  if (!built.length) return { x: middle, y: middle };
  const cx = sumX / built.length, cy = sumY / built.length;
  const distance = (p: Point) => (p.x - cx) ** 2 + (p.y - cy) ** 2;
  return built.reduce((near, p) => distance(p) < distance(near) ? p : near);
}

// Keep sub-tile precision when switching projection, even on high-DPI screens.
export function cameraTarget(
  offset: Point, zoom: number, size: ViewportSize, n: number, rotation: ViewRotation
) {
  const u = (size.width / 2 - offset.x) / (zoom * TILE_WIDTH) - 0.5;
  const v = (size.height / 2 - offset.y) / (zoom * TILE_HEIGHT) - 0.5;
  return viewToWorld(v + u, v - u, n, rotation);
}

export function centerOn(
  target: Point, zoom: number, size: ViewportSize, n: number, rotation: ViewRotation
) {
  const { x, y } = worldToView(target.x, target.y, n, rotation);
  return {
    x: size.width / 2 - (x - y + 1) * TILE_WIDTH / 2 * zoom,
    y: size.height / 2 - (x + y + 1) * TILE_HEIGHT / 2 * zoom,
  };
}

export type RoamCamera = Point & { rotation: ViewRotation; zoom: number };
