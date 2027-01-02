// 视觉验收场景生成：高架车站 + 落坡 + 匝道 + 上下分层，输出压缩后的存档字符串
import { buildStraightPath } from '@/components/game/trackDrag';
import { buildElevatedRoad, createInitialGameState, placeBuilding } from '@/lib/simulation';
import { compressToUTF16 } from 'lz-string';
import type { GameState, Tool, BuildingType } from '@/types/game';
import { writeFileSync } from 'node:fs';

const SIZE = 20;
const base = createInitialGameState(50, '高架车站验收');
const grid: any[] = [];
for (let y = 0; y < SIZE; y++) {
  const row: any[] = [];
  for (let x = 0; x < SIZE; x++) {
    row.push({
      x, y, zone: 'none',
      building: {
        type: 'grass', level: 0, population: 0, jobs: 0, powered: true, watered: true,
        onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
      },
      landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    });
  }
  grid.push(row);
}
let s = { ...base, grid, gridSize: SIZE, stats: { ...base.stats, money: 1e9 }, selectedTool: 'select' as Tool } as GameState;

const put = (x: number, y: number, tool: Tool, building: BuildingType) => {
  s = placeBuilding({ ...s, selectedTool: tool }, x, y, building, null);
};

// 1) 地面背景：东西向大道（在 y=7 从 x=8..19），从高架下方穿过
for (let x = 8; x <= 19; x++) put(x, 7, 'avenue', 'avenue');

// 2) 普速高架铁路：y=5，从地面铁路落坡 → 高架 → 高架车站 → 高架
put(0, 5, 'rail', 'rail');
put(1, 5, 'rail', 'rail');
for (let x = 2; x <= 14; x++) {
  if (x === 7) continue;
  put(x, 5, 'rail_elevated', 'rail');
}
put(7, 5, 'rail_station_elevated', 'rail_station');

// 3) 高铁：y=9，地面高铁落坡 → 高架 → 两座高架高铁站
put(1, 9, 'hsr', 'rail');
for (let x = 2; x <= 15; x++) {
  if (x === 6 || x === 12) continue;
  put(x, 9, 'hsr_elevated', 'rail');
}
put(6, 9, 'hsr_station_elevated', 'grand_rail_terminal');
put(12, 9, 'hsr_station_elevated', 'grand_rail_terminal');

// 4) 高架高速：x=17 列，从 y=3..13，两端经匝道落地接地面道路
put(17, 1, 'road', 'road');
put(17, 0, 'road', 'road');
put(17, 15, 'road', 'road');
put(17, 16, 'road', 'road');
s = buildElevatedRoad(s, buildStraightPath({ x: 17, y: 1 }, { x: 17, y: 15 }, 'v'), 'elevated_highway');

// 5) 周边建筑与树，作为遮挡/尺度参照
for (const [bx, by, bt] of [
  [5, 3, 'house_small'], [9, 3, 'house_small'], [13, 3, 'house_medium'],
  [3, 11, 'house_small'], [5, 12, 'house_small'], [9, 13, 'office_low'],
  [13, 7, 'shop_small'], [3, 7, 'house_small'], [10, 7, 'shop_small'],
] as Array<[number, number, BuildingType]>) {
  put(bx, by, bt, bt);
}
for (const [tx, ty] of [[4, 2], [6, 2], [8, 2], [11, 2], [15, 2], [2, 7], [4, 7], [15, 11], [12, 11]]) {
  put(tx, ty, 'tree', 'tree');
}

// 清掉施工进度，避免脚手架遮挡
s = {
  ...s,
  selectedTool: 'select',
  grid: s.grid.map(row => row.map(t => ({
    ...t,
    building: { ...t.building, constructionProgress: 100 },
  }))),
};

const compressed = compressToUTF16(JSON.stringify(s));
writeFileSync('/tmp/isocity-elevated-scene.txt', compressed);
console.log('scene ready', compressed.length, 'chars');
