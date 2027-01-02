// Node 回归测试，使用游戏实际的候选地点和水域查询接口。
import assert from 'node:assert/strict';
import type { Tile } from '@/types/game';
import {
  getWaterFeatures, findBays, findMarinasAndPiers, findOceanConnectedMarinas, findOceanSpawnPoints,
  findPedestrianDestinations, findResidentialBuildings,
} from '@/components/game/gridFinders';
import { PEDESTRIAN_SPAWN_BATCH_SIZE, SEAPLANE_MIN_BAY_SIZE } from '@/components/game/constants';
import { getBuildingSize } from '@/lib/simulation';
import { getPedestrianCandidates } from '@/components/game/pedestrianCandidates';
import { createBuildingOriginFinder } from '@/components/game/buildingHelpers';

function city(size: number): Tile[][] {
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x): Tile => ({
    x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    building: {
      type: 'grass', level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
    },
  })));
}

// 3×4 水域经一个狭口通往西边界，东侧依次为游艇码头和栈桥。
const world = { grid: city(10), gridSize: 10 };
for (let y = 2; y <= 5; y++) {
  for (let x = 1; x <= 3; x++) world.grid[y][x].building.type = 'water';
}
world.grid[2][0].building.type = 'water';
world.grid[2][4].building.type = 'marina_docks_small';
world.grid[5][4].building.type = 'pier_large';
const coast = getWaterFeatures(world);
assert.deepEqual(coast.docks, [{ x: 4, y: 2, type: 'marina' }, { x: 4, y: 5, type: 'pier' }]);
assert.deepEqual(coast.oceanMarinas, [{ x: 4, y: 2, type: 'marina' }]);
assert.equal(coast.bays[0].size, 13);
assert.equal(coast.spawnPoints[0].edge, 'west');

world.grid = structuredClone(world.grid);
world.grid[9][9].building.type = 'house_small';
assert.strictEqual(getWaterFeatures(world).bays, coast.bays, '陆地建筑变化不应重建海湾');
assert.strictEqual(getWaterFeatures(world).oceanMarinas, coast.oceanMarinas);

const cachedCoast = getWaterFeatures(world);
assert.deepEqual(cachedCoast.spawnPoints, findOceanSpawnPoints(world.grid, world.gridSize));
assert.deepEqual(cachedCoast.bays, findBays(world.grid, world.gridSize, SEAPLANE_MIN_BAY_SIZE));

// 联机增量更新和本地编辑都可能保留未变化的行。
function edit(x: number, y: number, type: Tile['building']['type']) {
  const tile = world.grid[y][x];
  world.grid = world.grid.slice();
  world.grid[y] = world.grid[y].slice();
  world.grid[y][x] = { ...tile, building: { ...tile.building, type } };
  return getWaterFeatures(world);
}
const lake = edit(0, 2, 'bridge');
assert.equal(lake.bays[0].size, 12, '内湖仍可起降');
assert.deepEqual(lake.oceanMarinas, [], '切断入海口后货船不再驶入');
assert.deepEqual(lake.spawnPoints, []);
assert.equal(edit(0, 2, 'water').oceanMarinas.length, 1);
assert.deepEqual(edit(4, 2, 'pier_large').oceanMarinas, [], '普通栈桥不接收货船');
assert.equal(edit(4, 2, 'grass').docks.length, 1);
world.grid = city(10);
assert.deepEqual(getWaterFeatures(world).docks, [], '切换到相同尺寸的存档后不应保留码头');
assert.deepEqual(getWaterFeatures(world).bays, []);
world.grid = city(8);
world.gridSize = 8;
world.grid[7][2].building.type = 'water';
assert.equal(getWaterFeatures(world).spawnPoints[0].edge, 'south');
console.log('✓ 水域连通、码头变更和存档切换');

const block = { grid: city(6), gridSize: 6 };
assert.equal(getPedestrianCandidates(block), null, '无住宅时跳过整批生成');
block.grid = structuredClone(block.grid);
block.grid[1][1].building.type = 'house_small';
assert.equal(getPedestrianCandidates(block), null, '无目的地时跳过整批生成');
block.grid = structuredClone(block.grid);
block.grid[1][2].building.type = 'school';
block.grid[2][4].building.type = 'shop_medium';
block.grid[2][4].building.constructionProgress = 90;
block.grid[3][2].building.type = 'tennis';
block.grid[4][4].building.type = 'water';
const trip = getPedestrianCandidates(block);
assert.ok(trip);
assert.deepEqual(trip.residentials, [{ x: 1, y: 1 }]);
assert.deepEqual(trip.destinations, [
  { x: 2, y: 1, type: 'school' },
  { x: 4, y: 2, type: 'commercial' },
  { x: 2, y: 3, type: 'park' },
]);
assert.deepEqual(trip.enterable, [{ x: 2, y: 1, buildingType: 'school' }]);
assert.equal(trip.recreation[0].type, 'sports');
assert.equal(trip.beaches.length, 4);
assert.strictEqual(getPedestrianCandidates(block), trip, '同一网格上的生成请求复用候选');
assert.strictEqual(getPedestrianCandidates(block)?.beaches, trip.beaches, '同批海滩候选只查一次');
block.grid = structuredClone(block.grid);
block.grid[1][2].building.abandoned = true;
block.grid[2][4].building.constructionProgress = 100;
assert.deepEqual(getPedestrianCandidates(block)?.enterable, [{ x: 4, y: 2, buildingType: 'shop_medium' }]);
console.log('✓ 行人候选复用、缺少起终点、竣工与废弃状态变更');

// 用真实的长方形占地检查 3D 拾取和拆除共用的建筑定位。
for (const type of ['airport', 'rail_station', 'park_large'] as const) {
  const { width, height } = getBuildingSize(type);
  const size = Math.max(width, height) + 2;
  const district = city(size);
  for (let y = 1; y <= height; y++) {
    for (let x = 1; x <= width; x++) district[y][x].building.type = x === 1 && y === 1 ? type : 'empty';
  }
  district[0][1].building.type = 'road';
  district[height + 1][width].building.type = 'empty';
  district[height][width + 1].building.type = 'empty';
  const origin = createBuildingOriginFinder(district, size);
  const expected = { originX: 1, originY: 1, buildingType: type };
  assert.deepEqual(origin(1, 1), expected);
  assert.deepEqual(origin(width, 1), expected);
  assert.deepEqual(origin(1, height), expected);
  assert.deepEqual(origin(width, height), expected);
  assert.equal(origin(width + 1, height), null);
  assert.equal(origin(width, height + 1), null);
  assert.equal(origin(1, 0), null);
  assert.equal(origin(-1, 0), null);
  assert.equal(origin(size, size), null);
}
console.log('✓ 机场、车站和公园的多格定位、相邻占位与边界处理');

// 可选本地微基准，仅比较地点查询，不含寻路、绘制和模拟。使用新快照，
// 每个样本都覆盖水域形状比较、住宅和目的地列表的重建成本。
if (process.argv.includes('--bench')) {
  for (const n of [70, 120]) {
    const sample = { grid: city(n), gridSize: n };
    const shore = Math.floor(n / 4);
    for (const row of sample.grid) {
      for (const tile of row) {
        if (tile.x < shore) tile.building.type = 'water';
        else if (tile.y % 4 === 1) tile.building.type = 'house_small';
        else if (tile.y % 4 === 3) tile.building.type = 'shop_small';
      }
    }
    sample.grid[4][shore].building.type = 'marina_docks_small';
    function compare(name: string, before: () => number, after: () => number) {
      const oldTimes: number[] = [];
      const newTimes: number[] = [];
      for (let i = 0; i < 35; i++) {
        sample.grid = sample.grid.map(row => row.slice());
        const start = performance.now();
        const expected = before();
        const middle = performance.now();
        const actual = after();
        const end = performance.now();
        assert.equal(actual, expected);
        if (i >= 5) {
          oldTimes.push(middle - start);
          newTimes.push(end - middle);
        }
      }
      const median = (ms: number[]) => ms.sort((a, b) => a - b)[Math.floor(ms.length / 2)].toFixed(3);
      console.log(`${n}×${n} ${name} (30 次中位耗时) ${median(oldTimes)} → ${median(newTimes)} ms`);
    }
    compare('水上飞机、船舶、货船查询', () =>
      findBays(sample.grid, n, SEAPLANE_MIN_BAY_SIZE).length +
      findMarinasAndPiers(sample.grid, n).length + findMarinasAndPiers(sample.grid, n).length +
      findOceanConnectedMarinas(sample.grid, n).length + findOceanSpawnPoints(sample.grid, n).length,
    () => {
      const { bays, docks, oceanMarinas, spawnPoints } = getWaterFeatures(sample);
      return bays.length + 2 * docks.length + oceanMarinas.length + spawnPoints.length;
    });
    compare(`行人住宅和目的地查询（${PEDESTRIAN_SPAWN_BATCH_SIZE} 人）`, () => {
      let total = 0;
      for (let i = 0; i < PEDESTRIAN_SPAWN_BATCH_SIZE; i++) {
        total += findResidentialBuildings(sample.grid, n).length + findPedestrianDestinations(sample.grid, n).length;
      }
      return total;
    }, () => {
      const candidates = getPedestrianCandidates(sample)!;
      return PEDESTRIAN_SPAWN_BATCH_SIZE * (candidates.residentials.length + candidates.destinations.length);
    });
  }
}
