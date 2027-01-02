import type { Tile } from '@/types/game';
import { deckLevel, elevatedRoadConnections, isElevatedRoadMainline, type DeckLevel } from '@/games/isocity/elevated';

/**
 * 是否为高架道路主线的三/四向岔路格（两连接弯道、直线、匝道与尽头均不算）。
 * updateCars 用它判断是否需要提前预判出口方向。
 */
export function isElevatedRoadJunction(
  grid: Tile[][],
  gridSize: number,
  tileX: number,
  tileY: number,
  level: DeckLevel = deckLevel(grid[tileY]?.[tileX]?.elevated)
): boolean {
  if (tileX < 0 || tileY < 0 || tileX >= gridSize || tileY >= gridSize) return false;
  if (!isElevatedRoadMainline(grid[tileY]?.[tileX], level)) return false;
  const c = elevatedRoadConnections(grid, gridSize, tileX, tileY, level);
  const count = (c.north ? 1 : 0) + (c.east ? 1 : 0) + (c.south ? 1 : 0) + (c.west ? 1 : 0);
  return count >= 3;
}
