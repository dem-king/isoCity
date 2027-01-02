import { depthOf } from '@/games/isocity/types/sports';
import { freeLotTouchesCell } from '@/games/isocity/freeLots';
import { TOOL_INFO, type BuildingType, type Tile, type Tool } from '@/types/game';
import { terrainBuildError, terrainToolKind } from '@/games/isocity/terrainBuild';
import { canElevateOver } from '@/games/isocity/elevatedRoadPlan';

export type Site = { x: number; y: number };

// Reserve demolition and rezoning for
// the full editor and check every cell of a multi-tile footprint.
export function checkSite(grid: Tile[][], site: Site, tool: Tool & BuildingType) {
  const size = TOOL_INFO[tool].size ?? 1;
  const depth=depthOf(tool,size);
  for (let y = site.y; y < site.y + depth; y++) {
    for (let x = site.x; x < site.x + size; x++) {
      const tile = grid[y]?.[x];
      if (!tile) return '超出城市边界';
      const type = tile.building.type;
      if (type === 'water') return '请选择陆地';
      const available = type === 'grass' || (type === 'tree' && tool !== 'tree');
      if (tile.zone !== 'none' || !available || tile.elevated?.ramp || freeLotTouchesCell(grid, x, y) ||
          (tile.elevated && !canElevateOver(tool))) return '地块已占用';
    }
  }
  return terrainBuildError(grid, site.x, site.y, size, depth, terrainToolKind(tool));
}
