import { getPackForBuilding } from '@/lib/renderConfig';
import type { Tile } from '@/types/game';
import { hasBuildingSprite, selectSpriteSource } from './buildingSprite';
import { TILE_HEIGHT, TILE_WIDTH } from './types';
import { viewGridToScreen } from './utils';
import { getViewBuildingSize, viewToWorldOrigin, type ViewRotation } from './viewRotation';

interface Viewport {
  offset: { x: number; y: number };
  zoom: number;
  width: number;
  height: number;
}

/** 图集预取与绘制共用视口裁剪和对角线顺序，尺寸与偏移都以 CSS 像素计。 */
export function forEachVisibleTile(
  grid: Tile[][],
  { offset, zoom, width, height }: Viewport,
  visit: (tile: Tile, x: number, y: number, screenX: number, screenY: number) => void,
) {
  const n = grid.length;
  const left = -offset.x / zoom - TILE_WIDTH;
  const top = -offset.y / zoom - TILE_HEIGHT * 2;
  const right = (width - offset.x) / zoom + TILE_WIDTH;
  const bottom = (height - offset.y) / zoom + TILE_HEIGHT * 2;
  // Tall buildings may extend above their tile.
  const first = Math.max(0, Math.floor((top - TILE_HEIGHT * 6) * 2 / TILE_HEIGHT));
  const last = Math.min(n * 2 - 2, Math.ceil((bottom + TILE_HEIGHT) * 2 / TILE_HEIGHT));
  for (let sum = first; sum <= last; sum++) {
    for (let x = Math.max(0, sum - n + 1); x <= Math.min(sum, n - 1); x++) {
      const y = sum - x;
      const { screenX, screenY } = viewGridToScreen(x, y, 0, 0);
      if (screenX + TILE_WIDTH < left || screenX > right ||
          screenY + TILE_HEIGHT * 4 < top || screenY > bottom) continue;
      visit(grid[y][x], x, y, screenX, screenY);
    }
  }
}

export function visibleSpritePaths(grid: Tile[][], viewport: Viewport, rotation: ViewRotation): Set<string> {
  const counts = new Map<string, number>();
  forEachVisibleTile(grid, viewport, ({ building }, x, y) => {
    const { type } = building;
    if (type === 'grass' || type === 'empty' || type === 'water' || building.constructionProgress < 40) return;
    const pack = getPackForBuilding(building);
    if (!hasBuildingSprite(type, pack)) return;
    // Variants are seeded by the world origin, even for rotated multi-tile buildings.
    const { width, height } = getViewBuildingSize(type, rotation);
    const world = viewToWorldOrigin(x, y, width, height, grid.length, rotation);
    const { source } = selectSpriteSource(type, building, world.x, world.y, pack);
    counts.set(source, (counts.get(source) ?? 0) + 1);
  });
  // When warming only a few sheets, cover the largest number of buildings first.
  return new Set([...counts].sort((a, b) => b[1] - a[1]).map(([src]) => src));
}
