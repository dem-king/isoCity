import { siteTile } from '@/games/isocity/freeBuildings';
import type { Building, Tile } from '@/types/game';
import { isVilla } from '@/games/isocity/types/parking';
import type { PendingReturn } from './cityLife/engine';
import { CAR_COLORS } from './constants';
import { groundSeed } from './groundMaterials';
import { appearanceCell } from './buildingSprite';
import type { Car } from './types';
import { ROAD_TYPE_META } from '@/lib/roadTypes';
import { frontageAt, roadsideLot } from './roadsideLots';
import { isRoadTile } from './utils';

export { isVilla, type VillaType } from '@/games/isocity/types/parking';

export function hasDriveway(building: Pick<Building, 'type' | 'constructionProgress' | 'abandoned'>): boolean {
  return isVilla(building.type) && (building.constructionProgress ?? 100) >= 100 && !building.abandoned;
}

export function hasVillaCar(building: Building): boolean {
  return hasDriveway(building) && building.population > 0;
}

// 车道优先接到临街的一边，避免普通建筑的外圈搜索先选到斜对角的路口。
const edges = [[1, 2], [2, 1], [0, 2], [2, 0], [1, -1], [-1, 1], [0, -1], [-1, 0]] as const;
export function villaCurb(grid: Tile[][], x: number, y: number) {
  const lot = roadsideLot(grid, x, y);
  if (lot && ROAD_TYPE_META[lot.front.kind].motor) {
    const u = siteTile(grid, x, y)?.building.flipped ? -.4 : .4;
    const gate = frontageAt(grid, lot, u);
    if (ROAD_TYPE_META[gate.kind].motor) return gate.access;
  }
  if (siteTile(grid, x, y)?.building.freeLot) return;
  for (const [dx, dy] of edges) {
    const tx = x + dx, ty = y + dy;
    if (!grid[ty]?.[tx]?.terrainSpan && isRoadTile(grid, grid.length, tx, ty)) return { x: tx, y: ty };
  }
}

/** 同一户的车在车位、去程和返程使用相同的漆色和车型，与车辆调度编号无关。 */
export function villaCarAppearance(x: number, y: number, freeLot?: Building['freeLot']) {
  if (freeLot) [x, y] = appearanceCell(freeLot);
  const seed = groundSeed(x, y);
  return { color: CAR_COLORS[(seed >>> 8) % CAR_COLORS.length], seed };
}

/** 在外停留期间车仍属于原来的住户。复用实际行程，避免额外维护车位占用的存档状态。 */
export function villaCarsAway(cars: Car[], pending: PendingReturn[]): Set<string> {
  const away = new Set<string>();
  for (const { driver } of cars) {
    if (driver?.villaType) away.add(`${driver.homeX},${driver.homeY}`);
  }
  for (const trip of pending) {
    if (trip.villaType) away.add(`${trip.toX},${trip.toY}`);
  }
  return away;
}
