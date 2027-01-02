import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { createPedestrian } from '@/components/game/pedestrianSystem';
import { createCyclist } from '@/components/game/nonMotorizedSystem';
import { spawnTrainOnLine } from '@/components/game/trainSystem';
import { resetParkingVisuals, syncParkingVisuals } from '@/components/game/parkingVisual';
import { actorPose, createActors3D } from '@/components/game/roam/actors3d';
import { roadPose } from '@/components/game/roam/trafficPose';
import { disposeGroup } from '@/components/game/roam/cityLayers';
import type { FollowActor } from '@/components/game/follow/targets';
import type { Car } from '@/components/game/types';

const { grid } = createInitialGameState(32, '出行视角', 'plain', 22);
for (const row of grid) for (const tile of row) {
  tile.building.type = 'road';
  tile.heightLevel = 0;
}
const path = [{ x: 9, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 11 }];
const car: Car = {
  id: 1, color: '#ffc876', tileX: 9, tileY: 10, direction: 'south', progress: 0.1,
  maxAge: 100, age: 0, speed: 0.4, laneOffset: 4,
};
const ped = createPedestrian(1, 8, 10, 10, 12, 'school', path, 0, 'south');
ped.progress = car.progress;
ped.sidewalkSide = 'right';
const bike = createCyclist({ ...car, kind: 'bicycle', roadType: 'road', path });
bike.progress = car.progress;
const train = spawnTrainOnLine({
  id: 1, name: '一号线', kind: 'rail', loop: true, color: car.color, length: 4,
  stops: [{ pathIndex: 0, stationX: 12, stationY: 11, terminal: false }],
  path: [{ x: 12, y: 11 }, { x: 13, y: 11 }, { x: 13, y: 12 }, { x: 12, y: 12 }],
}, { current: 1 });
const actors: FollowActor[] = [
  { kind: 'car', id: 1, entity: car },
  { kind: 'bike', id: 1, entity: bike },
  { kind: 'ped', id: 1, entity: ped },
  { kind: 'bus', id: 1, entity: { ...car, path, pathIndex: 0, stops: [], stopTimer: 2 } },
  { kind: 'train', id: 1, entity: train },
];
const [a, b, p] = actors.map(actor => actorPose(actor, grid));
assert.ok(p.z > b.z && b.z > a.z, '车辆、骑手和行人应各行其道');
const models = createActors3D();
models.update(actors, grid, undefined, 0, actors[0]);
assert.deepEqual(models.visibleActors.map(slot => slot.actor.kind), ['bike', 'ped', 'bus', ...train.carriages.map(() => 'train')]);
for (const { pose } of models.visibleActors) {
  assert.ok(Object.values(pose).every(Number.isFinite));
  assert.ok(Math.abs(Math.hypot(pose.dx, pose.dz) - 1) < 1e-6);
}
train.type = 'metro';
ped.state = 'inside_building';
models.update(actors, grid, undefined, 1, actors[3]);
assert.deepEqual(models.visibleActors.map(slot => slot.actor.kind), ['car', 'bike']);
const fleet = Array.from({ length: 900 }, (_, id): FollowActor => ({ kind: 'car', id, entity: { ...car, id } }));
models.update(fleet, grid, undefined, 0, null, new THREE.Vector3(10, 1, 10));
assert.equal(models.visibleActors.length, fleet.length);
models.update([], grid, undefined, 0, null);
assert.ok(models.group.children.every(mesh => mesh instanceof THREE.InstancedMesh && mesh.count === 0));
console.log('✓ 五类出行模型、同编号隔离、列车编组、第一人称隐藏、批次增长和清空');

const portrait = createActors3D();
const pedestrian = { ...ped, state: 'walking' as const, hasHat: false, walkOffset: 0,
  journey: { mode: 'walk' as const, purpose: 'shop' as const, leg: 'outbound' as const, journeyId: 37, walkTo: 'dest' as const } };
const close = new THREE.Vector3(p.x, .12, p.z);
const farEye = new THREE.Vector3(p.x, 20, p.z);
const roundBodies = () => portrait.group.children.filter((mesh): mesh is THREE.InstancedMesh =>
  mesh instanceof THREE.InstancedMesh && mesh.geometry instanceof THREE.SphereGeometry);
const drawPerson = (id: number, eye: THREE.Vector3) => {
  portrait.update([{ kind: 'ped', id, entity: { ...pedestrian, id } }], grid, undefined, 0, null, eye);
};
drawPerson(1, farEye);
assert.equal(roundBodies().length, 0, '初始远景不分配近景人物批次');
drawPerson(1, close);
assert.equal(roundBodies().length, 1, '头发、五官、衣服和四肢应共用一个批次');
const [round] = roundBodies();
const matrices = () => round.instanceMatrix.array.slice(0, round.count * 16);
const colors = () => round.instanceColor!.array.slice(0, round.count * 3);
const walkStart = matrices(), outfit = colors();
assert.ok(round.count < 90 && walkStart.every(Number.isFinite));
assert.ok(Math.max(...Array.from(walkStart).filter((_, i) => i % 16 === 13)) > .085);
drawPerson(77, close);
assert.deepEqual(matrices(), walkStart, '换乘后实体编号变化不应改变人物轮廓');
assert.deepEqual(colors(), outfit, '头发与服装按旅程身份保留');
pedestrian.walkOffset = Math.PI / 2;
drawPerson(77, close);
assert.notDeepEqual(matrices(), walkStart, '步行时肩、肘、膝、足应随步态变化');
drawPerson(77, farEye);
assert.equal(round.count, 0);
assert.ok(portrait.group.children.every(mesh => mesh instanceof THREE.InstancedMesh &&
  (mesh.geometry instanceof THREE.BoxGeometry ? mesh.count === 3 : mesh.count === 0)), '远景仅上传原有三件轮廓');
const companion: FollowActor = { kind: 'ped', id: 77, entity: { ...pedestrian, id: 77 } };
const lens = new THREE.Vector3(p.x, p.lift + .088, p.z);
portrait.update([companion], grid, undefined, 0, null, lens);
assert.equal(round.count, 0, '迎面擦肩时人物头部不能挡住镜头');
lens.x += .07;
portrait.update([companion], grid, undefined, 0, null, lens);
assert.ok(round.count > 0, '错身后立即恢复人物');
disposeGroup(portrait.group);
console.log('✓ 近景人物共享批次、步态、跨实体身份和远景开销');

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
camera.up.set(0, 0, -1);
function frame(x: number, z: number, actors: FollowActor[], hidden: FollowActor | null = null) {
  camera.position.set(x, 8, z);
  camera.lookAt(x, 0, z);
  camera.updateMatrixWorld();
  models.update(actors, grid, undefined, 0, hidden, camera.position, camera);
  return models.visibleActors.map(slot => slot.actor.id);
}
const near: FollowActor = { kind: 'car', id: 2, entity: { ...car, id: 2 } };
const far: FollowActor = { kind: 'car', id: 3, entity: { ...car, id: 3, tileX: 23, tileY: 23, color: '#1177ff' } };
const trainAcrossEdge: FollowActor = {
  kind: 'train', id: 4, entity: { ...train, type: 'passenger', id: 4, route: undefined,
    carriages: [{ ...train.carriages[0], tileX: 13, tileY: 10, progress: 0 },
      { ...train.carriages[1], tileX: 10, tileY: 10, progress: 0 }] },
};
const walker: FollowActor = { kind: 'ped', id: 5, entity: {
  ...ped, id: 5, tileX: 30, tileY: 30, destX: 9, destY: 10, state: 'at_recreation',
} };
const mixed = [near, far, trainAcrossEdge, walker];
const before = structuredClone(mixed);
const bodyColor = () => {
  const body = models.group.children.find(mesh => mesh instanceof THREE.InstancedMesh &&
    mesh.geometry instanceof THREE.BoxGeometry && mesh.material instanceof THREE.MeshLambertMaterial);
  assert.ok(body instanceof THREE.InstancedMesh && body.count > 0);
  const color = new THREE.Color();
  body.getColorAt(0, color);
  return color.getHexString();
};
assert.deepEqual(frame(9.5, 10, mixed), [2, 4, 5], '车头离开视野后仍能选中车厢，公园按活动位置裁剪');
assert.equal(bodyColor(), 'ffc876');
assert.deepEqual(frame(23, 23, mixed), [3]);
assert.equal(bodyColor(), '1177ff', '复用批次时车漆跟随实例切换');
assert.deepEqual(frame(9.5, 10, mixed, near), [4, 5], '第一人称主体不参加点选');
assert.deepEqual(frame(9.5, 10, mixed), [2, 4, 5]);
assert.equal(bodyColor(), 'ffc876');
assert.deepEqual(mixed, before, '视野裁剪不改变行程和模拟状态');

Object.assign(grid[18][18].building, { type: 'mansion', population: 4, constructionProgress: 100, abandoned: false });
resetParkingVisuals();
syncParkingVisuals(grid, grid.length, 1, null);
const empty = () => models.group.children.every(mesh => mesh instanceof THREE.InstancedMesh && mesh.count === 0);
assert.deepEqual(frame(19, 19, []), [], '停放车辆不可点选');
assert.equal(empty(), false);
frame(9.5, 10, []);
assert.equal(empty(), true, '停车位离开视野后不上传实例');
frame(19, 19, [{ ...far, entity: { ...far.entity, driver: {
  villaType: 'mansion', homeX: 18, homeY: 18, destX: 23, destY: 23, purpose: 'work', leg: 'outbound',
  path, pathIndex: 0, arrived: false,
} } }]);
assert.equal(empty(), true, '正在视野外行驶的车不能又出现在家中');
resetParkingVisuals();
disposeGroup(models.group);
console.log('✓ 动态实例按视锥裁剪、逐节车厢、活动位置、车漆复用与别墅停车');

function continuous(sample: (t: number) => ReturnType<typeof roadPose>) {
  let prev = sample(0);
  for (let i = 1; i <= 1000; i++) {
    const next = sample(i / 1000);
    const jump = Math.hypot(next.x - prev.x, next.z - prev.z);
    const dot = next.dx * prev.dx + next.dz * prev.dz;
    assert.ok(jump < 0.01 && dot > 0.99, '跨格时发生位置或方向跳跃 ' + JSON.stringify({ i, prev, next }));
    prev = next;
  }
}
for (const user of ['ped', 'car', 'bike'] as const) {
  for (const direction of ['east', 'west', 'north'] as const) {
    const dest = direction === 'north' ? path[0] : { x: 10, y: direction === 'east' ? 9 : 11 };
    const route = [path[0], path[1], dest];
    grid[10][10].building.type = 'avenue';
    continuous(t => roadPose({
      tileX: t < 0.5 ? 9 : 10, tileY: 10, direction: t < 0.5 ? 'south' : direction,
      progress: t < 0.5 ? t * 2 : t * 2 - 1, pathIndex: t < 0.5 ? 0 : 1, path: route,
    }, grid, undefined, user));
    grid[10][10].building.type = 'road';
  }
}
continuous(t => roadPose({
  tileX: t < 0.5 ? 9 : 10, tileY: 10, direction: t < 0.5 ? 'south' : 'west',
  progress: t < 0.5 ? t * 2 : t * 2 - 1, entryDir: 'south',
}, grid));
console.log('✓ 普通路口缓转、掉头、宽窄路衔接、随机车流转向连续');
