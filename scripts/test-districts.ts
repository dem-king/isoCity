import assert from 'node:assert/strict';
import { districtCenter, districtContours } from '@/components/game/districtMap';
import { bulldozeTile, commitFreeFence, createInitialGameState, placeBuilding } from '@/lib/simulation';
import type { BuildingType, GameState } from '@/types/game';
import { FENCE_DECOR_TYPES } from '@/games/isocity/types/decorations';
import { PEDESTRIAN_GATE_TYPES } from '@/games/isocity/types/orientation';
import {
  applyDistrictEdit, DISTRICT_NAME_LIMIT, districtsAt, isCommunityFeature, normalizeDistrictName,
  resizeDistricts, sanitizeDistricts, syncCommunities,
} from '@/games/isocity/districts';

const city = createInitialGameState(16);
for (const row of city.grid) {
  for (const tile of row) {
    tile.building.type = 'grass';
    tile.zone = 'none';
  }
}
function set(state: GameState, x: number, y: number, type: BuildingType, orientation: 0 | 1 = 0) {
  Object.assign(state.grid[y][x].building, { type, orientation });
}
function fence(state: GameState, x0: number, y0: number, x1: number, y1: number, type: BuildingType = 'wall_brick') {
  for (let x = x0; x <= x1; x++) {
    set(state, x, y0, type);
    set(state, x, y1, type);
  }
  for (let y = y0; y <= y1; y++) {
    set(state, x0, y, type);
    set(state, x1, y, type);
  }
}

for (const type of [...FENCE_DECOR_TYPES, 'community_fence'] as BuildingType[]) {
  assert.ok(isCommunityFeature(type), type);
  const enclosed = structuredClone(city);
  fence(enclosed, 0, 0, 4, 4, type);
  assert.equal(syncCommunities(enclosed), enclosed, '空围墙不自动标为小区');
  enclosed.grid[3][2].zone = 'residential';
  const full = syncCommunities(enclosed);
  const local = districtsAt(full, 2, 1).community!;
  assert.deepEqual(local.cells, [17, 18, 19, 33, 34, 35, 49, 50, 51]);
  assert.equal(districtsAt(full, 1, 0).community, undefined);
  assert.equal(districtsAt(full, 17, 0).community, undefined);
  assert.equal(syncCommunities(full), full, '边界和名称无变化时复用状态');
  set(enclosed, 0, 0, 'grass');
  assert.equal(syncCommunities(enclosed), enclosed, '斜角缺口不能闭合，地图边缘不代替墙');
}
console.log('✓ 所有围墙类型都可围合住宅区，缺角、空地和地图边缘处理正确');

function draw(state: GameState, ax: number, ay: number, bx: number, by: number, cx?: number, cy?: number) {
  const result = commitFreeFence(state, { kind: 'community_fence', ax, ay, bx, by, cx, cy });
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

const homes = structuredClone(city);
homes.grid[7][7].zone = 'residential';
for (const radius of [1, 4]) {
  const lo = 7 - radius, hi = 7 + radius;
  let diamond = draw(homes, 7, lo, hi, 7);
  diamond = draw(diamond, hi, 7, 7, hi);
  diamond = draw(diamond, 7, hi, lo, 7);
  assert.equal(districtsAt(diamond, 7, 7).community, undefined);
  diamond = draw(diamond, lo, 7, 7, lo);
  assert.equal(diamond.grid.flat().filter(t => t.building.fencePaths).length, radius * 4, '斜墙不占擦过的格');
  const expected = homes.grid.flat().filter(t => Math.abs(t.x - 7) + Math.abs(t.y - 7) < radius);
  assert.deepEqual(districtsAt(diamond, 7, 7).community?.cells, expected.map(t => t.y * homes.gridSize + t.x));
  assert.equal(districtsAt(syncCommunities(bulldozeTile(diamond, 7, lo)), 7, 7).community, undefined);
}
let uShape = draw(homes, 3, 4, 3, 11);
uShape = draw(uShape, 3, 11, 11, 11);
uShape = draw(uShape, 11, 11, 11, 4);
const rounded = draw(uShape, 11, 4, 3, 4, 7, 0);
assert.ok(districtsAt(rounded, 7, 3).community, '小区边界跟随曲墙的弧度');
assert.equal(districtsAt(rounded, 7, 1).community, undefined);
for (const offset of [0, .15]) {
  const start = draw(uShape, 3, 4, 6.5, 4 + offset);
  const end = draw(start, 6.5, 4, 11, 4);
  assert.equal(!!districtsAt(end, 7, 7).community, offset === 0, '相邻围栏共用端点才闭合');
  const gap = draw(start, 7.5, 4, 11, 4);
  for (const type of ['wall_brick', 'community_gate_main'] as const) {
    const joined = syncCommunities(placeBuilding(gap, 7, 4, type, null, undefined, 1));
    assert.equal(!!districtsAt(joined, 7, 7).community, offset === 0, '网格墙和门柱只接边中点');
  }
}
console.log('✓ 自由斜墙、曲墙、缺口、网格墙和大门的围合识别');

for (const type of PEDESTRIAN_GATE_TYPES) {
  const gated = structuredClone(city);
  fence(gated, 2, 2, 9, 8);
  set(gated, 4, 4, 'sky_residence_tower');
  assert.ok(isCommunityFeature('sky_residence_tower'));
  assert.ok(isCommunityFeature(type as BuildingType));
  set(gated, 4, 2, type as BuildingType, 0);
  assert.equal(syncCommunities(gated), gated, '横跨门洞的围墙不应封口');
  set(gated, 4, 2, type as BuildingType, 1);
  set(gated, 2, 4, type as BuildingType, 0);
  assert.equal(syncCommunities(gated).districts?.length, 1, type);
  set(gated, 2, 4, type as BuildingType, 1);
  assert.equal(syncCommunities(gated), gated);
}
const gated = structuredClone(city);
fence(gated, 1, 1, 11, 6);
const decorative = structuredClone(gated);
set(decorative, 2, 4, 'wall_brick');
set(decorative, 3, 4, 'community_gate_main', 1);
set(decorative, 4, 4, 'wall_brick');
assert.equal(syncCommunities(decorative), decorative, '内部门楼不能将围墙内的非住宅用地变成小区');
set(gated, 3, 1, 'community_gate_main', 1);
const emptyHomes = syncCommunities(gated);
assert.equal(emptyHomes.districts!.length, 1, '大门已建成时无需等入住');
const id = emptyHomes.districts![0].id;
const named = applyDistrictEdit(emptyHomes, { type: 'rename', id, name: '  桂花\n苑 ' });
assert.equal(named.districts![0].name, '桂花 苑');
assert.equal(applyDistrictEdit(named, { type: 'remove', id }), named);
assert.equal(applyDistrictEdit(named, { type: 'rename', id, name: '   ' }), named);
assert.equal(syncCommunities(named), named);
assert.equal(Array.from(normalizeDistrictName('🌿'.repeat(30))).length, DISTRICT_NAME_LIMIT);
console.log('✓ 门柱方向与围墙匹配，识别特色住宅、小区大门与自定义名称');

const modified = structuredClone(named);
set(modified, 4, 4, 'house_small');
set(modified, 8, 4, 'apartment_high');
for (let y = 2; y <= 5; y++) set(modified, 5, y, 'hedge_wall');
const split = syncCommunities(modified);
assert.equal(split.districts!.length, 2);
const left = districtsAt(split, 4, 4).community!;
const right = districtsAt(split, 8, 4).community!;
assert.equal(right.id, id, '原名保留给较大部分');
assert.equal(right.name, '桂花 苑');
assert.notEqual(left.id, id);
assert.notEqual(left.name, right.name);
const connected = structuredClone(split);
set(connected, 5, 5, 'grass');
const reunited = syncCommunities(connected);
assert.equal(reunited.districts?.length, 1);
assert.equal(reunited.districts![0].name, right.name);
assert.equal(reunited.districts![0].cells.length, 33);
const opened = bulldozeTile(reunited, 11, 4);
const dissolved = syncCommunities(opened);
assert.deepEqual(dissolved.districts, [], '拆墙打开后清除原边界');
assert.equal(syncCommunities(reunited), reunited, '拆墙前的快照仍保有旧名和围墙');
const rotated = placeBuilding(dissolved, 11, 4, 'community_gate_main', null, undefined, 1);
assert.equal(syncCommunities(rotated), rotated, '门的朝向错误时缺口不能闭合');
const rebuilt = placeBuilding(dissolved, 11, 4, 'community_gate_main', null);
assert.equal(rebuilt.grid[4][11].building.orientation, 0, '两侧沿 y 轴接墙，通行轴自动为 x');
assert.deepEqual(syncCommunities(rebuilt).districts![0].cells, reunited.districts![0].cells, '重建后重新识别');
const replaced = placeBuilding(bulldozeTile(reunited, 8, 6), 8, 6, 'pedestrian_gate', null);
assert.equal(replaced.grid[6][8].building.orientation, 1, '两侧沿 x 轴接墙，通行轴自动为 y');
assert.equal(syncCommunities(replaced).districts![0].name, right.name, '同一次提交替换围墙为门保留原名');
console.log('✓ 共墙小区拆分、合并、非矩形范围和开口重建');

const paint = { type: 'paint', id: 'a', name: '南城区', start: { x: 5, y: 6 }, end: { x: 3, y: 2 } } as const;
const before = structuredClone(split);
const south = applyDistrictEdit(split, paint);
assert.deepEqual(split, before, '编辑不应破坏撤销用的快照');
assert.deepEqual(districtsAt(south, 4, 4).community, left);
assert.equal(districtsAt(south, 4, 4).district?.name, '南城区');
assert.equal(applyDistrictEdit(south, paint), south);
assert.equal(applyDistrictEdit(south, { ...paint, id: left.id }), south);
assert.equal(applyDistrictEdit(south, { ...paint, start: { x: 6, y: 16 } }), south);
assert.equal(applyDistrictEdit(south, { ...paint, start: { x: 6, y: 0.1 } }), south);
const b = { ...paint, start: { x: 3, y: 7 }, id: 'b', name: '河滨区' };
const overlap = applyDistrictEdit(south, b);
assert.equal(districtsAt(overlap, 3, 4).district?.id, 'b');
assert.equal(districtsAt(overlap, 4, 4).district?.cells.length, 10);
const erased = applyDistrictEdit(overlap, { ...paint, erase: true });
assert.equal(districtsAt(erased, 3, 4).district?.id, 'b');
assert.equal(districtsAt(erased, 4, 4).district, undefined);
assert.equal(applyDistrictEdit(erased, { type: 'remove', id: 'b' }).districts?.length, 2);
assert.deepEqual(districtsAt(south, 3, 4).district?.id, 'a', '同格查址缓存不可覆盖历史状态');
console.log('✓ 城区可与小区重叠，同层重画会转移归属，擦除及删除只影响选中的城区');

const cleaned = sanitizeDistricts([null, {}, ...overlap.districts!, ...south.districts!,
  { kind: 'district', id: 'c', name: ' 西城区 ', cells: [400, 0.5, 9, 1, '3', 9, -1, 68] },
  { kind: 'district', id: 'd', name: '', cells: [5] },
  { kind: 'unknown', id: 'e', name: 'x', cells: [6] },
], 16);
assert.deepEqual(cleaned.slice(0, -1), overlap.districts);
assert.deepEqual(cleaned.at(-1), { kind: 'district', id: 'c', name: '西城区', cells: [1, 9] });
assert.deepEqual(resizeDistricts(resizeDistricts(cleaned, 16, 46), 46, 16), cleaned);
const smaller = resizeDistricts(cleaned, 16, 10);
assert.equal(smaller.some(d => d.id === 'c'), false);
assert.equal(districtsAt({ gridSize: 10, districts: smaller }, 0, 1).district?.id, 'b');
assert.equal(districtsAt({ gridSize: 10, districts: smaller }, 5, 1).community?.name, right.name);
console.log('✓ 存档清洗、扩缩城平移裁剪、名称与坐标保持一致');

// A hole, an island touching at just one corner, and cells on opposite row ends.
for (const cells of [[0, 1, 2, 5, 7, 10, 11, 12], [0, 6, 12, 18], [4, 5, 9, 10], [0, 5, 10, 15, 20, 21, 22]]) {
  const { x, y } = districtCenter(cells, 5);
  assert.ok(cells.includes(y * 5 + x), '地名和相机定位都在区内');
  const rings = districtContours(cells, 5);
  let twiceArea = 0;
  for (const ring of rings) {
    for (const [i, a] of ring.entries()) {
      const b = ring[(i + 1) % ring.length];
      const ax = a % 6, ay = Math.floor(a / 6), bx = b % 6, by = Math.floor(b / 6);
      assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1, '轮廓逐格相连');
      twiceArea += ax * by - ay * bx;
    }
  }
  assert.equal(twiceArea, cells.length * 2, '填色面积应扣除内部空洞');
}
console.log('✓ 地名位置、孔洞、对角接触和跨行边界');
