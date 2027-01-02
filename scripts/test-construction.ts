import assert from 'node:assert/strict';
import * as THREE from 'three';
import { constructionIncrement, createInitialGameState, placeBuilding, simulateTick } from '@/lib/simulation';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createConstructionClock } from '@/components/game/roam/construction';
import { constructionParts } from '@/components/game/roam/constructionParts';
import { towerCrane } from '@/components/game/roam/constructionEquipment';

const clock = createConstructionClock();
clock.advance(36, 1, .5, false);
assert.equal(clock.step, .25);
clock.advance(36, 0, 60, false);
assert.deepEqual([clock.time, clock.step], [.5, .25]);
clock.advance(36, 3, .25, false);
assert.deepEqual([clock.time, clock.step], [1.5, .625]);
clock.advance(36, 3, .25, false);
assert.equal(clock.step, 1);
clock.advance(37, 3, .5, true);
assert.deepEqual([clock.time, clock.step], [2.5, 0]);
console.log('✓ 工期插值遵守暂停、变速、减少动态效果与下一步边界');

const state = createInitialGameState(24, '施工现场', 'plain', 27);
state.disastersEnabled = false;
for (const row of state.grid) for (const tile of row) {
  Object.assign(tile.building, { type: 'grass', constructionProgress: 100, abandoned: false, powered: false, watered: false });
  tile.zone = 'none';
  tile.heightLevel = 0;
  delete tile.terrainWater;
}
const city = createCityLayers(), camera = new THREE.PerspectiveCamera(43, 1, .01, 200);
const view = { camera, focus: new THREE.Vector3(13.5, .3, 10.5), mobile: false };
camera.position.set(13.5, 2, 14);
camera.lookAt(view.focus);
const frame = (step: number, time = 0) => city.updateConstruction(camera, false, step, time);
const site = () => {
  const mesh = city.buildings.getObjectByName('Construction sites');
  assert.ok(mesh instanceof THREE.InstancedMesh && mesh.count > 0);
  return mesh;
};
const power = placeBuilding(state, 13, 10, 'power_plant', null);
const current = power.grid[10][13];
assert.equal(constructionIncrement(current, power.grid), 12.5);
const stalled = placeBuilding(state, 13, 10, 'office_high', null);
assert.equal(constructionIncrement(stalled.grid[10][13], stalled.grid), 0);
city.sync(stalled.grid, 0, undefined, view);
frame(0);
assert.equal(frame(.8, 3), false, '缺水电的工地不会自行开工');
city.sync(power.grid, 0, undefined, view);
frame(.5);
const batch = site(), initial = batch.instanceMatrix.array.slice();
assert.ok(frame(.75));
assert.notDeepEqual(batch.instanceMatrix.array, initial);
assert.equal(frame(.75), false, '暂停时不应重新上传');
assert.equal(current.building.constructionProgress, 0, '帧间插值不写入模拟');
const next = simulateTick(power);
frame(1);
const landed = batch.instanceMatrix.array.slice();
assert.equal(next.grid[10][13].building.constructionProgress, 12.5);
city.sync(next.grid, 0, undefined, view);
frame(0);
assert.equal(batch, site(), '正常施工不替换整个建筑分区');
assert.deepEqual(batch.instanceMatrix.array, landed, '跨步吊物不跳位');
console.log('✓ 停工、自建、中途放置、跨步连续性、暂停零上传与模拟隔离');

const office = structuredClone(stalled.grid);
Object.assign(office[10][13].building, { powered: true, watered: true, constructionProgress: 25 });
city.sync(office, 0, undefined, view);
frame(0);
const officeBatch = site();
function slabs() {
  const heights: number[] = [];
  for (let i = 0; i < officeBatch.count; i++) {
    const m = officeBatch.instanceMatrix.array, j = 16 * i;
    if (Math.abs(m[j + 5] - .017) < .00001 && m[j] > 1 && m[j + 10] > .8) heights.push(m[j + 13]);
  }
  return heights;
}
const lower = slabs();
assert.ok(lower.length > 0);
for (let i = 1; i <= 30; i++) {
  frame(i / 30);
  assert.deepEqual(slabs().slice(0, lower.length), lower, '已建楼板不应改变标高');
  assert.ok(officeBatch.instanceMatrix.array.every(Number.isFinite));
}
assert.ok(slabs().length > lower.length);
const closeCount = officeBatch.count;
camera.position.y = 46;
camera.lookAt(view.focus);
frame(1);
assert.ok(officeBatch.count < closeCount);
assert.deepEqual(slabs().slice(0, lower.length), lower);
const finished = structuredClone(office);
finished[10][13].building.constructionProgress = 100;
let disposed = 0;
officeBatch.geometry.addEventListener('dispose', () => disposed++);
city.sync(finished, 0, undefined, view);
assert.equal(disposed, 1);
assert.equal(city.buildings.getObjectByName('Construction sites'), undefined);
assert.equal(frame(.5), false);
console.log('✓ 原位加层、远近景切换、竣工与施工批次释放');

const parts = constructionParts(2);
parts.origin(3, .25, 4, Math.PI / 4, -1);
const box = new THREE.Matrix4(), end = new THREE.Vector3();
parts.parts.beam(0, 0, 0, .4, .3, .2, .01, 0xff0000);
parts.mesh.getMatrixAt(0, box);
end.set(0, .5, 0).applyMatrix4(box);
assert.ok(end.distanceTo(new THREE.Vector3(3 - .2 / Math.SQRT2, .55, 4 + .6 / Math.SQRT2)) < .00001);
let previous: THREE.Vector3 | undefined;
for (let i = 0; i <= 200; i++) {
  parts.mesh.count = 0;
  towerCrane(parts.parts, 2, 1.1, 1.126, i / 200, true);
  const buffer = parts.mesh.instanceMatrix.array;
  const hook = Array.from({ length: parts.mesh.count }, (_, j) => j * 16)
    .find(j => Math.abs(buffer[j + 5] - .043) < .000001);
  assert.ok(hook !== undefined);
  const point = new THREE.Vector3().fromArray(buffer, hook + 12);
  if (previous) assert.ok(previous.distanceTo(point) < .1, '回钩不能瞬移');
  previous = point;
}
disposeGroup(parts.mesh);
for (const layer of [city.terrain, city.roads, city.buildings]) disposeGroup(layer);
console.log('✓ 斜向镜像、吊钩全程连续与实例容量扩展');
