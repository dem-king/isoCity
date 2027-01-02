import assert from 'node:assert/strict';
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { applyBlueprintToState, captureBlueprint, loadBlueprints, saveBlueprints, type BlueprintSlot } from '@/games/isocity/blueprints';
import { deckLevel, hasRampPair, roadLayers } from '@/games/isocity/elevated';
import { buildElevatedRoadPath } from '@/games/isocity/elevatedRoadPlan';
import { levelFromMeters, MAX_DECKS, rampSpan } from '@/games/isocity/roadHeight';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { buildElevatedRoad, createInitialGameState } from '@/lib/simulation';
import type { ElevatedLayer, Tile } from '@/types/game';

const size = 40;
const flat = createInitialGameState(size, '立交存档', 'plain', 1267);
flat.stats.money = 1e7;
for (const row of flat.grid) for (const tile of row) {
  tile.building.type = 'grass';
  tile.heightLevel = 0;
  tile.zone = 'none';
}
let city = structuredClone(flat);
const rise = [[1, 36], [17.1, 7.5], [8.2, 8.3], [7.2, 21.6], [7.5, 14.4]];
for (const [i, [start, end]] of rise.entries()) {
  const pos = { ax: 2, ay: 2 + i * 2, bx: 37, by: 2 + i * 2 };
  const path = buildElevatedRoadPath(city.grid, pos, levelFromMeters(end), 'both', true, levelFromMeters(start));
  city = buildElevatedRoad(city, path, 'elevated_avenue');
  const ramps = city.grid[pos.ay].filter(t => t.elevated?.ramp);
  assert.equal(ramps.length, rampSpan(levelFromMeters(start), levelFromMeters(end)));
}
const stack = [6, 12, 18, 24, 30, 36].map(levelFromMeters);
assert.equal(stack.length, MAX_DECKS);
for (const height of stack) {
  const path = buildElevatedRoadPath(city.grid, { ax: 2, ay: 12, bx: 37, by: 12 }, height, 'both', true);
  city = buildElevatedRoad(city, path, 'elevated_highway');
}
for (const [i, e] of roadLayers(city.grid[12][20]).entries()) e.roadNames = { x: '桥面' + i };
const legacy: ElevatedLayer[] = [
  { type: 'road' }, { type: 'highway', height: 2 }, { type: 'avenue', height: 3 },
  { type: 'rail' }, { type: 'rail', railGrade: 'high_speed' },
  { type: 'station', axis: 'ns' }, { type: 'station', railGrade: 'high_speed', axis: 'ew' },
  { type: 'road', ramp: 'both', axis: 'ns', slopePart: 'low' },
  { type: 'road', ramp: 'both', axis: 'ns', slopePart: 'high' },
];
for (const [x, e] of legacy.entries()) city.grid[14][x].elevated = e;
for (let dm = 10; dm <= 360; dm++) {
  city.grid[16 + Math.floor(dm / size)][dm % size].elevated = { type: 'road', height: levelFromMeters(dm / 10) };
}
// 自由高度主线、连接两条主线的单向联络坡及地面入口。
for (const [y, meters] of [[26, 36], [39, 7.5]]) {
  const path = buildElevatedRoadPath(city.grid, { ax: 2, ay: y, bx: 37, by: y }, levelFromMeters(meters));
  city = buildElevatedRoad(city, path, 'elevated_road');
}
for (const access of ['entrance', 'link'] as const) {
  const x = access === 'entrance' ? 16 : 20;
  const path = buildElevatedRoadPath(city.grid, { ax: x, ay: access === 'entrance' ? 38 : 39, bx: x, by: 26 },
    levelFromMeters(36), access);
  city = buildElevatedRoad(city, path, 'elevated_road');
  assert.ok(city.grid[32][x].elevated?.oneWay);
}

function describe(tile: Tile) {
  return tile.elevated ? [tile.elevated, ...tile.upperRoads ?? []].map(e => ({
    type: e.type, height: deckLevel(e), base: e.baseLevel, ramp: e.ramp, index: e.slopeIndex, length: e.slopeLength,
    part: e.slopePart, axis: e.axis, flipped: !!e.flipped, oneWay: e.oneWay, names: e.roadNames, grade: e.railGrade,
  })) : [];
}

function check(grid: Tile[][]) {
  assert.deepEqual(roadLayers(grid[12][20]).map(deckLevel), stack);
  for (const row of city.grid) for (const tile of row) {
    const { x, y } = tile;
    const actual = grid[y][x];
    if (tile.elevated?.ramp === 'both') assert.ok(hasRampPair(grid, x, y), '整段变坡应可通行');
    assert.deepEqual(describe(actual), describe(tile), '恢复桥面 ' + x + ',' + y);
  }
}

const shared = compressGameState(city);
const restored = decompressGameState(shared);
assert.ok(restored?.grid);
check(restored.grid);
const raw = JSON.parse(decompressFromEncodedURIComponent(shared)) as { g: unknown[][][] };
assert.deepEqual(legacy.map((_, x) => raw.g[14][x][17]), [1, 258, 515, 4, 5, 6, 39, 25, 153]);
console.log('✓ 分享恢复全部 351 种高度、双向变坡、十格长坡与六层路名，原版公路及轨道数字编码不变');

function reload(slot: BlueprintSlot) {
  let json = '';
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
    getItem: () => json, setItem: (_key: string, value: string) => { json = value; },
  } } });
  try {
    assert.ok(saveBlueprints([slot]));
    return loadBlueprints()[0];
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
}
const captured = captureBlueprint({
  grid: city.grid, gridSize: size, originX: 0, originY: 0, width: size, height: size, name: '高架存档',
});
assert.ok(captured.ok);
const pasted = applyBlueprintToState(flat, reload(captured.slot), 0, 0);
assert.ok(pasted.ok);
check(pasted.state.grid);
console.log('✓ 蓝图保存、重载和放置后桥面、路名、坡道层高与轨交一致');

// 非法高度和坡段应丢弃，不能默认回到旧版第一层，或变为接地坡。
const broken = structuredClone(captured.slot);
const bad = [
  { encoded: [1, 9], layer: { height: 9 / 72 } },
  { encoded: [1, 361], layer: { height: 361 / 72 } },
  { encoded: [1, 12.5], layer: { height: 12.5 / 72 } },
  { encoded: [25 | (1 << 8), 103, 103], layer: { ramp: 'both', height: 103 / 72, baseLevel: 103 / 72, slopeIndex: 0, slopeLength: 2 } },
  { encoded: [25 | (3 << 8), 103, 102], layer: { ramp: 'both', height: 103 / 72, baseLevel: 102 / 72, slopeIndex: 2, slopeLength: 2 } },
] as const;
for (const [x, { encoded, layer }] of bad.entries()) {
  raw.g[14][x][17] = encoded;
  broken.tiles[14 * size + x].elevated = { type: 'road', ...layer };
}
const tooClose = levelFromMeters(11.9);
broken.tiles[12 * size + 20].upperRoads![0].height = tooClose;
(raw.g[12][20][22] as unknown[][])[0][0] = [2, 119];
const decoded = decompressGameState(compressToEncodedURIComponent(JSON.stringify(raw)))?.grid;
assert.ok(decoded);
const sanitized = reload(broken).tiles;
for (const x of bad.keys()) {
  assert.equal(decoded[14][x].elevated, undefined);
  assert.equal(sanitized[14 * size + x].elevated, undefined);
}
for (const above of [decoded[12][20].upperRoads, sanitized[12 * size + 20].upperRoads]) {
  assert.deepEqual(above?.map(deckLevel), stack.slice(2));
}
console.log('✓ 分享与蓝图忽略超界、非分米高度、层间净空不足和无效坡段');
