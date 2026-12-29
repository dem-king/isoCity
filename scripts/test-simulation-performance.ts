import assert from 'node:assert/strict';
import { createInitialGameState, simulateTick } from '@/lib/simulation';
import { resolveRealismConfig } from '@/games/isocity/config/realism';
import { computeServiceNodes } from '@/games/isocity/realism/services';
import { accessibilityAt, collectAccessibilityAnchors, computeUrbanLayer } from '@/games/isocity/realism/urban';

function town(size: number) {
  const state = createInitialGameState(size, 'Test');
  for (const row of state.grid) for (const tile of row) {
    tile.zone = 'none';
    Object.assign(tile.building, {
      type: 'grass', powered: false, watered: false, jobs: 0, population: 0,
      constructionProgress: 100, abandoned: false, onFire: false,
    });
  }
  return state;
}

// Bound work by counting reads, not by using machine-dependent timing thresholds.
function services() {
  const state = town(32);
  const { grid, gridSize, clock } = state;
  for (let x = 0; x < 6; x++) grid[1][x].building.type = 'road';
  grid[0][0].building.type = 'police_station';
  grid[2][1].building.type = 'water';
  grid[2][4].building.type = 'road';
  grid[3][5].building.type = 'road'; // only a diagonal connection, cannot relay service
  grid[0][3].building.population = 90;
  let reads = 0;
  const far = grid[31][31].building;
  Object.defineProperty(grid[31][31], 'building', { get() { reads++; return far; } });
  const cfg = resolveRealismConfig(state.realism);
  const run = () => computeServiceNodes(grid, gridSize, {}, clock, cfg);
  const [police] = run();
  const firstReads = reads;
  assert.equal(police.etaCache?.get('0,1'), 0);
  assert.equal(police.etaCache?.get('1,0'), 0.5);
  assert.equal(police.etaCache?.get('2,0'), (police.etaCache?.get('1,1') ?? -1) + 0.5);
  assert.equal(police.etaCache?.has('1,2'), false);
  assert.equal(police.etaCache?.has('5,3'), true);
  assert.equal(police.etaCache?.has('6,4'), false);
  assert.equal(police.load, 90);
  grid[0][5].building.type = 'fire_station';
  reads = 0;
  const more = run();
  assert.equal(more.length, 2);
  assert.deepEqual(more[0], police);
  assert.equal(reads, firstReads, '新增设施不应再次读取远离路网的地块');
}

function urban() {
  const state = town(24);
  const { grid, gridSize, services } = state;
  grid[0][0].building.type = 'water';
  grid[5][6].building.type = 'school';
  grid[5][6].building.level = 2;
  grid[7][9].building.type = 'park';
  grid[11][0].building.type = 'shop_small';
  grid[11][0].building.jobs = 60;
  grid[14][13].building.type = 'university';
  const cfg = resolveRealismConfig(state.realism);
  const anchors = collectAccessibilityAnchors(grid, gridSize);
  const exp = Math.exp;
  let calls = 0;
  let result;
  try {
    Math.exp = v => { calls++; return exp(v); };
    result = computeUrbanLayer(state, grid, gridSize, services, {}, cfg);
  } finally {
    Math.exp = exp;
  }
  for (const row of grid) for (const { x, y, building } of row) {
    const expected = building.type === 'water' ? 0
      : accessibilityAt(x, y, anchors, cfg.accessibilityTau, cfg.minutesPerTileCar);
    assert.equal(result.accessibilities[y * gridSize + x], Math.fround(expected));
  }
  const scales = new Set(anchors.map(a => a.tauScale));
  assert.ok(calls <= 2 * gridSize * scales.size, '每种衰减系数、每个距离只需一次指数运算');
}

function sharing() {
  const state = town(24);
  state.disastersEnabled = true;
  const row = state.grid[10];
  row[0].building.type = 'water';
  row[1].building.type = 'road';
  row[2].building.type = 'house_small';
  row[2].zone = 'residential';
  row[2].building.onFire = true;
  row[2].building.fireProgress = 1;
  row[3].pollution = 35;
  row[3].hasSubway = true;
  row[4].building.type = 'tree';
  row[4].pollution = 25;
  row[6].building.type = 'apartment_high';
  row[7].building.type = 'empty';
  row[8].building.type = 'empty';
  const before = JSON.stringify(state);
  const next = simulateTick(state);
  assert.ok(next.grid[10][2].building.fireProgress > 1);
  assert.equal(JSON.stringify(state) === before, true, '旧存档及撤销快照必须不变');
  assert.equal(next.grid[10][0], row[0], '修改同一行的其他格不应复制水域');
  assert.equal(next.grid[10][1], row[1], '零流量不变的路段不应重复写入');
  assert.equal(next.grid[10][3], row[3], '非日结时受到污染的草地不应被复制');
  assert.equal(next.grid[10][4], row[4], '非日结时受到污染的树木不应被复制');
  assert.equal(next.grid[10][7], row[7], '有效的建筑占位应当保留');
  assert.equal(next.grid[10][8].building.type, 'grass', '孤立占位必须清理');
  assert.equal(next.budget.transportation.cost, 5, '草地下的地铁需要计入预算');
}

for (const test of [services, urban, sharing]) {
  test();
  console.log('✓', test.name);
}
