import { TOOL_INFO, type Tile, type Tool } from '@/types/game';

export type Site = { x: number; y: number };

// Quick construction uses square lots. Reserve demolition and rezoning for
// the full editor and check every cell of a multi-tile footprint.
export function checkSite(grid: Tile[][], site: Site, tool: Tool) {
  const size = TOOL_INFO[tool].size ?? 1;
  for (let y = site.y; y < site.y + size; y++) {
    for (let x = site.x; x < site.x + size; x++) {
      const tile = grid[y]?.[x];
      if (!tile) return '超出城市边界';
      const type = tile.building.type;
      if (type === 'water') return '请选择陆地';
      const available = type === 'grass' || (type === 'tree' && tool !== 'tree');
      if (tile.zone !== 'none' || !available) return '地块已占用';
    }
  }
  return null;
}
