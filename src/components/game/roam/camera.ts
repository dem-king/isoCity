import { buildingTiles } from '@/games/isocity/freeBuildings';
import type { Tile } from '@/types/game';
import { groundHeight, terrainLevel } from '@/games/isocity/terrain';
import { roadHeightAt } from '../terrainProjection';
import { visibilityDepth } from './atmosphere';

type Point = { x: number; y: number };

// Fit the map diagonal, including the near corner in the 16° aerial preset.
// In portrait the horizontal field of view is the limiting dimension.
export function aerialRadius(size: number, aspect: number) {
  const halfFov = Math.tan(43 * Math.PI / 360) * Math.min(1, aspect);
  return (size + 4) * Math.SQRT1_2 * (1 / halfFov + Math.sin(16 * Math.PI / 180));
}

export function cameraRange(size: number, aspect: number) {
  const maxDistance = Math.max(100, aerialRadius(size, aspect));
  // Size the frustum for clear weather once per resize, so zooming or
  // changing weather never shifts a hard clip plane through visible scenery.
  const far = Math.max(650, visibilityDepth(maxDistance, maxDistance, 0) + 32);
  return { maxDistance, far };
}

// A river may run through the centre of town. Frame an occupied tile close to
// the centroid, falling back to the middle of the map for a new city.
export function cityFocus(grid: Tile[][]): Point {
  const built: Point[] = [];
  let sumX = 0, sumY = 0;
  for (const { x, y, building: { type } } of buildingTiles(grid)) {
    if (type === 'water' || type === 'tree' || type === 'grass' || type === 'empty') continue;
    built.push({ x, y });
    sumX += x;
    sumY += y;
  }
  const middle = (grid.length - 1) / 2;
  if (!built.length) return { x: middle, y: middle };
  const cx = sumX / built.length, cy = sumY / built.length;
  const distance = (p: Point) => (p.x - cx) ** 2 + (p.y - cy) ** 2;
  return built.reduce((near, p) => distance(p) < distance(near) ? p : near);
}

/** 桥上对准桥面，隧道处对准可见的山体。 */
export function focusLevel(grid: Tile[][], x: number, y: number) {
  return Math.max(groundHeight(grid, x, y), roadHeightAt(grid, x, y));
}

/** 与 createGround 的两个三角面采用同一条对角线，避免贴近陡坡时镜头陷入坡面。 */
export function cameraFloorLevel(grid: Tile[][], x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z);
  if (i < 0 || j < 0 || i + 1 >= grid.length || j + 1 >= grid.length) return groundHeight(grid, x, z);
  const u = x - i, v = z - j;
  const b = terrainLevel(grid[j][i + 1]), c = terrainLevel(grid[j + 1][i]);
  return u + v <= 1
    ? (1 - u - v) * terrainLevel(grid[j][i]) + u * b + v * c
    : (u + v - 1) * terrainLevel(grid[j + 1][i + 1]) + (1 - v) * b + (1 - u) * c;
}

export type RoamCamera = Point & { rotation: number; zoom: number };
