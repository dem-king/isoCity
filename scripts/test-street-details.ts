import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { commitFreeRoad, type FreeRoadDraft } from '@/games/isocity/roadNet';
import type { GameState } from '@/types/game';
import { buildingEntrance, type Entrance } from '@/components/game/entrances';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createSignalController } from '@/components/game/roam/signals';
import { canProceedThroughIntersection, getTrafficLightState, TRAFFIC_LIGHT_TIMING } from '@/components/game/trafficSystem';

const base = createInitialGameState(24, '交通设施', 'plain', 38);
const { grid } = base;
for (const row of grid) for (const tile of row) {
  Object.assign(tile.building, { type: 'grass', constructionProgress: 100, abandoned: false });
  tile.heightLevel = 0;
}
const empty = structuredClone(base);
for (let i = 5; i <= 11; i++) {
  grid[8][i].building.type = 'road';
  grid[i][8].building.type = 'road';
}
const city = createCityLayers();
city.sync(grid, 0);
const update = createSignalController(city.roads);
function lenses() {
  const mesh = city.roads.getObjectByName('Traffic signals');
  assert.ok(mesh instanceof THREE.InstancedMesh && mesh.instanceColor);
  return mesh;
}
// Read actual approach directions and the lit lens from the uploaded matrices
// and colours. The game calls the horizontal grid axis north/south.
function verify(time: number, roads: number) {
  const mesh = lenses();
  assert.equal(mesh.count, roads * 3);
  const phase = getTrafficLightState(time);
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  const directions = new Set<string>();
  for (let i = 0; i < mesh.count; i += 3) {
    mesh.getMatrixAt(i, matrix);
    const m = matrix.elements;
    const facing = Math.abs(m[8]) > Math.abs(m[10]) ? (m[8] < 0 ? 'north' : 'south') : (m[10] < 0 ? 'east' : 'west');
    assert.ok((m[12] - 8) * m[8] + (m[14] - 8) * m[10] > 0, '灯面应朝向来车');
    directions.add(facing);
    const pass = canProceedThroughIntersection(facing, phase);
    const active = pass ? (phase.startsWith('yellow') ? 1 : 2) : 0;
    for (let k = 0; k < 3; k++) {
      mesh.getColorAt(i + k, color);
      if (k !== active) assert.ok(Math.max(color.r, color.g, color.b) < .1, '一个信号灯只能点亮一种颜色');
      else if (k === 0) assert.ok(color.r > .9 && color.g < .1, '禁行方向亮红灯');
      else if (k === 1) assert.ok(color.r > .9 && color.g > .4 && color.b < .2, '黄灯倒计时');
      else assert.ok(color.g > .9 && color.r < .2, '通行方向亮绿灯');
    }
  }
  assert.equal(directions.size, roads);
  const version = mesh.instanceColor!.version;
  assert.equal(update(time + .12, false), false, '相位不变不重绘');
  assert.equal(mesh.instanceColor!.version, version, '同相位不上传颜色');
}
const { GREEN_DURATION: green, YELLOW_DURATION: yellow, TOTAL_CYCLE: cycle } = TRAFFIC_LIGHT_TIMING;
for (const t of [0, green, green + yellow, 2 * green + yellow, cycle]) {
  const version = lenses().instanceColor!.version;
  assert.ok(update(t, false));
  assert.equal(lenses().instanceColor!.version, version + 1, '相位变化每个批次仅上传一次');
  verify(t, 4);
}
const cross = lenses();
const tee = structuredClone(grid);
tee[9][8].building.type = 'grass';
const time = green + yellow + .2;
assert.ok(update(time, false));
assert.ok(update(time, city.sync(tee, 0)), '路口重建时即使相位未变也要应用当前信号');
assert.notEqual(lenses(), cross);
verify(time, 3);
const straight = structuredClone(tee);
straight[7][8].building.type = 'grass';
assert.equal(update(time, city.sync(straight, 0)), false);
assert.equal(city.roads.getObjectByName('Traffic signals'), undefined, '直路不保留原路口的信号灯');
console.log('✓ 十字及丁字路口信号与模拟一致、同相位零上传、重建恢复相位和直路移除信号');

function build(state: GameState, draft: FreeRoadDraft) {
  const result = commitFreeRoad(state, draft);
  assert.ok(result.ok, result.ok ? '' : result.reason);
  return result.state;
}
const horizontal = build(empty, { ax: 4, ay: 8, bx: 12, by: 8 });
const vertical = { ax: 8, ay: 4, bx: 8, by: 12 };
const freeCross = build(horizontal, vertical);
const mixedCross = build({ ...base, grid: straight }, vertical);
const curvedCross = build(build(empty, { ax: 4, ay: 9, cx: 8, cy: 7, bx: 12, by: 9 }), vertical);
for (const [label, state] of [['自由路', freeCross], ['网格路接自由路', mixedCross], ['曲线', curvedCross]] as const) {
  update(time, city.sync(state.grid, 0, state.roadNet));
  assert.ok(city.roads.getObjectByName('Traffic signals'), label + '十字路口缺少信号灯');
  verify(time, 4);
}
const addedBranch = structuredClone(horizontal);
for (let i = 9; i <= 12; i++) addedBranch.grid[i][8].building.type = 'road';
update(time, city.sync(addedBranch.grid, 0, addedBranch.roadNet));
verify(time, 3);
for (const state of [horizontal, build(horizontal, { ...vertical, kind: 'bike_lane' })]) {
  update(time, city.sync(state.grid, 0, state.roadNet));
  assert.equal(city.roads.getObjectByName('Traffic signals'), undefined, '拆掉支路或自行车道接入时不应设灯');
}

// Two diagonal streets can cross the same cell boundary. Both ends of
// each street must follow one phase, even when all four enter via ±Z.
for (const offset of [3, 4]) {
  const slant = build(empty, { ax: 8 - offset, ay: 4, bx: 8 + offset, by: 12 });
  const diagonal = build(slant, { ax: 8 + offset, ay: 4, bx: 8 - offset, by: 12 });
  update(time, city.sync(diagonal.grid, 0, diagonal.roadNet));
  const mesh = lenses();
  assert.equal(mesh.count, 12, '斜交路口不能在相邻格重复设灯');
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  const open = new Set<number>();
  let lit = 0;
  for (let i = 0; i < mesh.count; i += 3) {
    mesh.getMatrixAt(i, matrix);
    mesh.getColorAt(i + 2, color);
    const m = matrix.elements;
    if (color.g > .9) {
      lit++;
      open.add(Math.sign(m[8] * m[10]));
    }
  }
  assert.equal(lit, 2, '同一条斜路的两个进口应同时放行');
  assert.equal(open.size, 1, '两条斜路必须交替放行');
}
const oneWay = structuredClone(grid);
for (let i = 5; i <= 11; i++) if (i !== 8) oneWay[i][8].building.type = 'road_oneway';
update(time, city.sync(oneWay, 0));
verify(time, 3);
const originalLights = lenses();
const reversed = structuredClone(oneWay);
for (const row of reversed) if (row[8].building.type === 'road_oneway') row[8].building.flipped = true;
update(time, city.sync(reversed, 0));
verify(time, 3);
assert.notEqual(lenses(), originalLights, '单行道改向后重新确定来车方向');
for (const type of ['highway', 'community_road', 'pedestrian_path'] as const) {
  const unsignaled = structuredClone(grid);
  for (const row of unsignaled) for (const tile of row) if (tile.building.type === 'road') tile.building.type = type;
  update(time, city.sync(unsignaled, 0));
  assert.equal(city.roads.getObjectByName('Traffic signals'), undefined, type + '路口不应设灯');
}
console.log('✓ 自由路、曲线、混合路口和单行道只为实际来车设灯，斜交路口交替放行');

const parcel = structuredClone(straight);
Object.assign(parcel[14][14].building, { type: 'finance_tower', flipped: false, constructionProgress: 98 });
parcel[16][14].building.type = 'road';
city.sync(parcel, 0);
// Raycast only the actual pavement surface. A nearby building floor, road
// marking or extruded foundation must not count as a path to the entrance.
function pathAt(x: number, z: number) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0));
  return ray.intersectObject(city.roads, true).some(hit =>
    hit.object.renderOrder === 1 && Math.abs(hit.point.y - .004) < 1e-5);
}
function followsDoor(e: Entrance) {
  const points = [...e.approach, e.threshold];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    for (const t of [.1, .5, .9]) {
      assert.ok(pathAt(a.x + t * (b.x - a.x), a.z + t * (b.z - a.z)), '人行道、门前转角和门槛之间的铺装不能断开');
    }
  }
}
const complete = structuredClone(parcel);
complete[14][14].building.constructionProgress = 100;
const original = buildingEntrance(complete, 14, 14)!;
assert.equal(pathAt(original.threshold.x, original.outside.z), false, '未竣工不铺入口步道');
city.sync(complete, 0);
followsDoor(original);
const flipped = structuredClone(complete);
flipped[14][14].building.flipped = true;
const mirrored = buildingEntrance(flipped, 14, 14)!;
assert.ok(Math.abs(mirrored.threshold.x - original.threshold.x) > .5);
city.sync(flipped, 0);
followsDoor(mirrored);
assert.equal(pathAt(original.threshold.x, original.outside.z), false, '镜像后不得残留通往旧门的步道');
const abandoned = structuredClone(flipped);
abandoned[14][14].building.abandoned = true;
city.sync(abandoned, 0);
assert.equal(pathAt(mirrored.threshold.x, mirrored.outside.z), false, '弃用建筑移除入口铺装');
for (const layer of [city.buildings, city.terrain, city.roads]) disposeGroup(layer);
console.log('✓ 竣工、镜像和弃用时步道跟随真实门位，铺地网格从路缘连续通至门槛');
