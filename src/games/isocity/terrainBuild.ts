import { freeLotTouchesCell } from './freeLots';
import { isRoadType } from '@/lib/roadTypes';
import type { Tile } from '@/types/game';
import { routeLevel, terrainLevel } from './terrain';

export type TerrainBuildKind = 'building' | 'road' | 'zone' | 'elevated' | 'scenic';

const SCENIC = new Set([
  'mountain_lodge', 'mountain_trailhead', 'observation_tower', 'cabin_house',
  'campground', 'tree', 'park', 'park_large',
]);

export function terrainToolKind(tool: string): TerrainBuildKind {
  if (tool.startsWith('elevated_') || tool.endsWith('_elevated') || tool === 'ramp_up' || tool === 'ramp_down') return 'elevated';
  if (isRoadType(tool) || tool === 'rail' || tool === 'hsr') return 'road';
  if (tool.startsWith('zone_')) return 'zone';
  return SCENIC.has(tool) ? 'scenic' : 'building';
}

const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

/** 建造预览、落位、蓝图和自动开发共用。只判断地形，费用和占用由相应工具检查。 */
export function terrainBuildError(
  grid: Tile[][], x: number, y: number, width = 1, height = 1, kind: TerrainBuildKind = 'building',
): string | null {
  let min = Infinity;
  let max = -Infinity;
  for (let ty = y; ty < y + height; ty++) {
    for (let tx = x; tx < x + width; tx++) {
      const tile = grid[ty]?.[tx];
      if (!tile) return '超出城市边界';
      if (kind === 'elevated' && freeLotTouchesCell(grid, tx, ty)) return '此处有建筑';
      if (tile.terrainSpan) return '此处有跨谷桥或穿山隧道，请先拆除';
      const level = terrainLevel(tile);
      min = Math.min(min, level);
      max = Math.max(max, level);
      if (max - min > 1) return '建筑地基高差超过一层，请先平整土地';
      for (const [dx, dy] of SIDES) {
        const neighbor = grid[ty + dy]?.[tx + dx];
        if (!neighbor) continue;
        // 桥隧入口的道路接在路面上，山体和谷底不影响入口纵坡。
        const along = neighbor.building.bridgeOrientation === (dx ? 'ns' : 'ew');
        const adjacent = kind === 'road' && neighbor.terrainSpan && along
          ? routeLevel(neighbor) : terrainLevel(neighbor);
        if (Math.abs(level - adjacent) > (kind === 'scenic' ? 2 : 1)) {
          return kind === 'road' || kind === 'elevated'
            ? '路面坡度过大，请先平整土地或改用跨谷桥、穿山隧道'
            : '坡度过大，请先平整土地';
        }
      }
    }
  }
  return null;
}

/** 入口处虽是普通道路，拆除或淹没它会切断相邻桥隧。 */
export function isTerrainApproach(grid: Tile[][], x: number, y: number): boolean {
  if (grid[y]?.[x]?.building.type !== 'road') return false;
  return SIDES.some(([dx, dy]) => {
    const neighbor = grid[y + dy]?.[x + dx];
    return !!neighbor?.terrainSpan && neighbor.building.bridgeOrientation === (dx ? 'ns' : 'ew');
  });
}
