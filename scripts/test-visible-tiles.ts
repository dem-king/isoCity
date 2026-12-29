import assert from 'node:assert/strict';
import { centerOn } from '@/components/game/roam/camera';
import { TILE_HEIGHT, TILE_WIDTH } from '@/components/game/types';
import { buildViewGrid } from '@/components/game/viewRotation';
import { forEachVisibleTile, visibleSpritePaths } from '@/components/game/visibleTiles';
import { getBuildingStylePack, getDefaultBuildingStylePack } from '@/lib/renderConfig';
import type { Tile } from '@/types/game';

const n = 32;
const grid = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x): Tile => ({
  x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
  building: {
    type: 'grass', level: 1, population: 0, jobs: 0, powered: true, watered: true,
    onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
  },
})));

// 全图投影作为参照，检查对角线遍历没有漏格、重复或改变遮挡顺序。
const size = { width: 389, height: 253 };
for (const zoom of [0.6, 1, 2.4]) {
  for (const target of [{ x: 0, y: 0 }, { x: 15, y: 16 }, { x: 31, y: 31 }]) {
    const offset = centerOn(target, zoom, size, n, 0);
    const w = TILE_WIDTH * zoom;
    const h = TILE_HEIGHT * zoom;
    const expected = grid.flat().filter(({ x, y }) => {
      const left = offset.x + (x - y) * w / 2;
      const top = offset.y + (x + y) * h / 2;
      return left >= -2 * w && left <= size.width + w && top >= -6 * h && top <= size.height + 2 * h;
    }).sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.x - b.x);
    const visited: Tile[] = [];
    forEachVisibleTile(grid, { ...size, zoom, offset }, (tile, x, y, sx, sy) => {
      assert.equal(tile, grid[y][x]);
      assert.equal(sx, (x - y) * TILE_WIDTH / 2);
      assert.equal(sy, (x + y) * TILE_HEIGHT / 2);
      visited.push(tile);
    });
    assert.deepEqual(visited, expected);
  }
}

const base = getDefaultBuildingStylePack();
const china = getBuildingStylePack('sprites4-china');
const viewport = { ...size, zoom: 1, offset: centerOn({ x: 15.5, y: 15.5 }, 1, size, n, 0) };
const house = grid[15][15].building;
house.type = 'house_medium';
for (const [progress, expected] of [[39, []], [40, [base.constructionSrc]], [100, [base.src]]] as const) {
  house.constructionProgress = progress;
  assert.deepEqual(visibleSpritePaths(grid, viewport, 0), new Set(expected), `施工进度 ${progress}%`);
}

// 视野外的工业时代房屋不应触发下载。2×2 公寓在世界起点 (14,16) 命中现代图集。
Object.assign(grid[0][0].building, { type: 'house_medium', style: 'sprites4-industrial' });
Object.assign(grid[16][16].building, { type: 'house_medium', style: china.id });
grid[16][14].building.type = 'apartment_high';
for (const [x, y] of [[15, 16], [14, 17], [15, 17]]) grid[y][x].building.type = 'empty';
for (const rotation of [0, 1, 2, 3] as const) {
  const view = buildViewGrid(grid, n, rotation);
  assert.deepEqual(visibleSpritePaths(view, viewport, rotation),
    new Set([base.src, china.src, base.modernSrc]), `旋转 ${rotation * 90}° 后选图不变`);
}
console.log('✓ 视口裁剪和绘制顺序、施工阶段、混合风格及四向多格建筑选图通过');
