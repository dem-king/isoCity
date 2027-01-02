import { getBuildingSize, getWaterAdjacency, requiresWaterAdjacency } from '@/lib/simulation';
import { terrainBuildError, terrainToolKind } from '@/games/isocity/terrainBuild';
import { canAffordMoney } from '@/lib/money';
import { TOOL_INFO, type BuildingType, type Building, type Tile, type Tool } from '@/types/game';

/** Use the actual footprint. Elevated stations, tracks and editing tools occupy a single cell. */
export function mobileFootprint(tool: Tool) {
  const size = getBuildingSize(tool as BuildingType);
  return size.width >= 2 && size.height >= 2 ? size : null;
}

/** Read-only counterpart of the normal multi-tile checks in placeBuilding. Zoned grass is buildable. */
export function mobilePlacementError(grid: Tile[][], site: { x: number; y: number; freeLot?: Building['freeLot'] }, tool: Tool, money: number) {
  const type = tool as BuildingType;
  const { width, height } = getBuildingSize(type);
  const { x, y } = site;
  if (!canAffordMoney(money, TOOL_INFO[tool].cost)) return '资金不足';
  // 自由地块已由 planBuildingSite 按实际四边完成校验。
  if (site.freeLot) return null;
  const terrain = terrainBuildError(grid, x, y, width, height, terrainToolKind(tool));
  if (terrain) return terrain;
  for (let ty = y; ty < y + height; ty++) {
    for (let tx = x; tx < x + width; tx++) {
      const tile = grid[ty][tx];
      if (tile.elevated) return '此处有高架';
      if (tile.building.type === 'water') return '请选择陆地';
      if (tile.building.type !== 'grass' && tile.building.type !== 'tree') return '地块已占用';
    }
  }
  if (requiresWaterAdjacency(type) && !getWaterAdjacency(grid, x, y, width, height, grid.length).hasWater) {
    return '需要紧邻水域';
  }
  return null;
}
