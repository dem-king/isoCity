import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState, getBuildingSize } from '@/lib/simulation';
import { buildingEntrance, type Entrance, type VisitPose } from '@/components/game/entrances';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import type { FollowActor } from '@/components/game/follow/targets';
import type { BuildingType, Tile } from '@/types/game';

const terrain = createInitialGameState(20, '门廊', 'plain', 27).grid;
for (const row of terrain) for (const t of row) {
  t.building = { ...t.building, type: 'grass', constructionProgress: 100, abandoned: false, powered: true };
  t.zone = 'none';
  t.terrainWater = false;
  t.heightLevel = 0;
}
const camera = new THREE.PerspectiveCamera(54, 1.6, .003, 150);
function place(grid: Tile[][], x: number, y: number, type: BuildingType, back = false, side = 0) {
  const { width, height } = getBuildingSize(type);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    grid[y + j][x + i].building.type = i || j ? 'empty' : type;
  }
  grid[back ? y - 1 : y + height][x + side].building.type = 'road';
  const e = buildingEntrance(grid, x, y);
  assert.ok(e, type);
  return e;
}

function local(e: Entrance, u: number, v: number, h: number) {
  const s = Math.sin(e.yaw), c = Math.cos(e.yaw);
  return new THREE.Vector3(e.threshold.x + u * c * e.mirror + v * s, e.threshold.lift + h,
    e.threshold.z - u * s * e.mirror + v * c);
}

function visitor(entrance: Entrance, open: number): VisitPose {
  return { entrance, journeyId: 1, ...entrance.threshold, dx: 0, dz: -1, slope: 0,
    activity: 'enter', moving: true, inside: false, seated: false, open };
}

function check(type: BuildingType, back = false, side = 0) {
  const grid = structuredClone(terrain);
  const e = place(grid, 4, 2, type, back, side);
  const city = createCityLayers();
  city.sync(grid, 0);
  camera.position.copy(local(e, 0, .62, .18));
  camera.lookAt(local(e, 0, -.2, .08));
  city.updateDetails(camera, false);
  assert.ok(city.updateInteriors(camera, false, [], 0));
  assert.ok(city.visibleInterior(4, 2));
  assert.ok(!city.updateInteriors(camera, false, [], 0));
  const rooms = city.buildings.getObjectByName('Rooms');
  assert.ok(rooms instanceof THREE.InstancedMesh);
  assert.ok(rooms.count > 30 && rooms.count < 192);
  const version = rooms.instanceMatrix.version;
  const revision = city.interiorRevision();
  const ray = new THREE.Raycaster();
  function probe(x = 0, h = .082, from = .11, to = -.14) {
    const start = local(e, x, from, h), end = local(e, x, to, h);
    ray.far = start.distanceTo(end);
    ray.set(start, end.sub(start).normalize());
    return ray.intersectObject(city.buildings, true).map(hit => hit.object.name);
  }
  assert.ok(probe().length, type + ' 关门状态');
  assert.ok(city.updateInteriors(camera, false, [visitor(e, .5)], 0));
  const doorBatch = city.buildings.getObjectByName('Doors');
  assert.ok(doorBatch instanceof THREE.InstancedMesh);
  const entering = new Float32Array(doorBatch.instanceMatrix.array);
  assert.ok(city.updateInteriors(camera, false, [visitor(e, 1), visitor(e, .2)], 0));
  for (const x of [-.018, 0, .018]) for (const h of [.019, .064, .082, .098]) {
    assert.deepEqual(probe(x, h), [], `${type} 门口不应有遮挡 x=${x} h=${h}`);
  }
  assert.ok(city.updateInteriors(camera, false, [{ ...visitor(e, .5), inside: true }], 0));
  if (e.door === 'revolve') assert.notDeepEqual(doorBatch.instanceMatrix.array, entering, '继续旋转，不能反转');
  assert.equal(rooms.instanceMatrix.version, version, '只动门，不刷新家具');
  assert.equal(city.interiorRevision(), revision, '只动门，不刷新碰撞结构');
  assert.ok(city.updateInteriors(camera, false, [], 0));
  assert.ok(probe().length > 0);
  if (type === 'pool_villa') {
    const closed = probe(.4 - e.u, .061, 1.09 - e.v, .91 - e.v);
    assert.ok(closed.includes('Doors'));
    const car = { kind: 'car', id: 8, entity: { parking: { phase: 'exiting', progress: .4 },
      driver: { villaType: type, homeX: 4, homeY: 2 } } } as FollowActor;
    assert.ok(city.updateInteriors(camera, false, [], 0, [car]));
    assert.deepEqual(probe(.4 - e.u, .061, 1.09 - e.v, .91 - e.v), []);
    assert.ok(city.updateInteriors(camera, false, [], 0, []));
  }
  assert.ok(city.updateInteriors(camera, false, [], 1));
  assert.equal(rooms.instanceMatrix.version, version);
  camera.position.y = 25;
  city.updateDetails(camera, false);
  assert.ok(city.updateInteriors(camera, false, [], 1));
  assert.equal(rooms.count, 0);
  assert.equal(city.visibleInterior(4, 2), false);
  assert.ok(probe(0, .082, .24).length, type + ' 恢复远景');
  for (const group of [city.buildings, city.terrain, city.roads]) disposeGroup(group);
  console.log('✓', type, e.variant, e.door, e.mirror);
}

for (const type of ['house_small', 'house_medium', 'apartment_low', 'shop_medium', 'corner_bistro',
  'office_low', 'pool_villa', 'shop_small', 'finance_tower', 'primary_school', 'hospital',
  'museum', 'public_library', 'youth_center'] as const) check(type);
check('pool_villa', true);
check('pool_villa', false, 1);

const block = structuredClone(terrain);
const entries: Entrance[] = [];
for (let i = 0; i < 7; i++) entries.push(place(block, 5 + i, 8, 'shop_medium'));
const city = createCityLayers();
city.sync(block, 0);
camera.position.set(8, .25, 9.5);
camera.lookAt(8, .09, 8.5);
camera.fov = 110;
camera.updateProjectionMatrix();
city.updateDetails(camera, false);
const count = () => entries.filter(e => city.visibleInterior(e.x, e.y)).length;
city.updateInteriors(camera, false, [], 0);
assert.equal(count(), 5);
const focus = { ...visitor(entries[1], 1), followed: true };
city.updateInteriors(camera, true, [focus], 0);
assert.equal(count(), 2);
assert.ok(city.visibleInterior(focus.entrance.x, focus.entrance.y));
const edit = structuredClone(block);
edit[8][6].building.type = 'grass';
city.sync(edit, 0);
city.updateInteriors(camera, true, [focus], 0);
assert.equal(city.visibleInterior(6, 8), false);
for (const group of [city.buildings, city.terrain, city.roads]) disposeGroup(group);
console.log('✓ 室内预算、跟随优先、编辑失效和资源回收');

// A setback lot at the edge of a chunk can be reached from a road in the
// next chunk. The owner chunk must also refresh if the alley is blocked.
const blockMap = Array.from({ length: 40 }, () =>
  Array.from({ length: 40 }, () => structuredClone(terrain[0][0])));
blockMap[8][28].building.type = 'office_low';
blockMap[8][29].building.type = blockMap[9][29].building.type = blockMap[9][28].building.type = 'empty';
blockMap[8][33].building.type = 'road';
const edge = createCityLayers();
const e = buildingEntrance(blockMap, 28, 8);
assert.ok(e);
camera.position.copy(local(e, 0, .6, .12));
camera.lookAt(local(e, 0, -.2, .08));
function inspect(map: Tile[][], visible: boolean) {
  edge.sync(map, 0);
  edge.updateDetails(camera, false);
  edge.updateInteriors(camera, false, [], 0);
  assert.equal(edge.visibleInterior(28, 8), visible);
}
inspect(blockMap, true);
const blocked = structuredClone(blockMap);
blocked[8][32].building.type = 'police_station';
inspect(blocked, false);
inspect(blockMap, true);
const resized = structuredClone(terrain);
inspect(resized, false);
for (const group of [edge.buildings, edge.terrain, edge.roads]) disposeGroup(group);
console.log('✓ 跨分区通道阻断、恢复与缩图');
