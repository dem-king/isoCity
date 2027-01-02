import type { Tile } from '@/types/game';

/** Each row stores a half-open interval. No state survives a tick, so edits,
 * undo, and a moving utility boundary all take effect immediately. */
export interface ActiveRows {
  start: Int32Array;
  end: Int32Array;
}

export function activeRows(grid: Tile[][]): ActiveRows {
  const size = grid.length;
  const start = new Int32Array(size);
  const end = new Int32Array(size);
  function idle(tile: Tile) {
    const b = tile.building;
    return (b.type === 'grass' || b.type === 'tree' || b.type === 'water') &&
      tile.zone === 'none' && !tile.hasSubway && !tile.hasRailOverlay && !tile.elevated &&
      tile.roadTravel === undefined && !tile.terrainSpan &&
      !b.powered && !b.watered && !b.onFire && !b.abandoned && !b.jobs && !b.population &&
      (b.constructionProgress ?? 100) >= 100 && tile.sim?.parkingStress === undefined;
  }
  for (let y = 0; y < size; y++) {
    const row = grid[y];
    let left = 0, right = size;
    while (left < right && idle(row[left])) left++;
    while (right > left && idle(row[right - 1])) right--;
    start[y] = left;
    end[y] = left === size ? 0 : right;
  }
  return { start, end };
}
