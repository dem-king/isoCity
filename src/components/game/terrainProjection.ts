import { siteTile } from '@/games/isocity/freeBuildings';
import { routeLevel, terrainLevel } from '@/games/isocity/terrain';
import type { Tile } from '@/types/game';

export function foundationLevel(grid: Tile[][], x: number, y: number, w: number, h: number) {
  // 自由地块的坐标指向中心，选址时已校验整个地基等高。
  const lot = siteTile(grid, x, y)?.building.freeLot;
  if (lot) return terrainLevel(grid[Math.round(lot[1])]?.[Math.round(lot[0])]);
  let high = 0;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    high = Math.max(high, terrainLevel(grid[j]?.[i]));
  }
  return high;
}

/** 世界坐标以格心为整数。桥上和隧道内沿路面标高行驶，地表仍保留原高度。 */
export function roadHeightAt(grid: Tile[][], x: number, y: number, triangulated = false): number {
  const max = grid.length - 1;
  const u = Math.max(0, Math.min(max, x)), v = Math.max(0, Math.min(max, y));
  const i = Math.floor(u), j = Math.floor(v);
  if (u === i && v === j) return routeLevel(grid[j]?.[i]);
  // 桥隧的横断面保持水平，包含两端引道伸入相邻格的半格路面。
  const row = grid[Math.round(v)], col = Math.round(u);
  const left = row?.[i], right = row?.[i + 1];
  if ((left?.terrainSpan && left.building.bridgeOrientation === 'ns') ||
      (right?.terrainSpan && right.building.bridgeOrientation === 'ns')) {
    const level = routeLevel(left);
    return level + (routeLevel(right) - level) * (u - i);
  }
  const top = grid[j]?.[col], bottom = grid[j + 1]?.[col];
  if ((top?.terrainSpan && top.building.bridgeOrientation === 'ew') ||
      (bottom?.terrainSpan && bottom.building.bridgeOrientation === 'ew')) {
    const level = routeLevel(top);
    return level + (routeLevel(bottom) - level) * (v - j);
  }
  // 桥隧旁的其他道路仍贴合原地表，不借用邻近桥面或隧道的标高。
  const a = terrainLevel(grid[j]?.[i]), b = terrainLevel(grid[j]?.[i + 1]);
  const c = terrainLevel(grid[j + 1]?.[i]), d = terrainLevel(grid[j + 1]?.[i + 1]);
  if (triangulated) {
    const dx = u - i, dy = v - j;
    return dx + dy <= 1
      ? a + (b - a) * dx + (c - a) * dy
      : d + (c - d) * (1 - dx) + (b - d) * (1 - dy);
  }
  return (a + (b - a) * (u - i)) * (1 - (v - j)) + (c + (d - c) * (u - i)) * (v - j);
}
