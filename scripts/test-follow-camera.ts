// Three.js projections, obstruction handling and camera motion without a WebGL context.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { actorDimensions, actorPose, createActors3D } from '@/components/game/roam/actors3d';
import { createFollowCamera } from '@/components/game/roam/followCamera';
import { streetLights } from '@/components/game/roam/landscape';
import { createPedestrian } from '@/components/game/pedestrianSystem';
import { pickVisibleActor } from '@/components/game/roam/scene';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import type { Car, Train } from '@/components/game/types';
import type { FollowActor, FollowMode } from '@/components/game/follow/targets';

const { grid } = createInitialGameState(32, '漫游', 'plain', 38);
for (const row of grid) for (const tile of row) {
  tile.building.type = tile.y === 12 || tile.y === 18 ? 'road' : 'grass';
  if (tile.y === 18) tile.elevated = { type: 'road' };
  tile.heightLevel = 0;
}
const car: Car = {
  id: 42, tileX: 10, tileY: 12, progress: 0.1, direction: 'south', color: '#338855',
  speed: 0.4, age: 0, maxAge: 100, laneOffset: 0,
};
const subject: FollowActor = { kind: 'car', id: car.id, entity: car };
const city = createCityLayers();
city.sync(grid, 0);
const screen = { width: 1200, height: 800 };
const camera = new THREE.PerspectiveCamera(43, 1.5, 0.1, 650);
const follow = createFollowCamera(camera, city, false);
function run(mode: FollowMode, frames: number, speed = 1, actor: FollowActor = subject) {
  let hidden = false;
  for (let i = 0; i < frames; i++) hidden = follow.move(actor, mode, grid, undefined, 1 / 60, speed);
  camera.updateMatrixWorld();
  assert.ok(camera.matrixWorld.elements.every(Number.isFinite));
  return hidden;
}
const pose = actorPose(subject, grid);
assert.equal(run('chase', 1), false);
assert.ok(camera.position.x < pose.x - 0.5 && camera.position.y > 0.25);
const aim = follow.anchor.clone().project(camera);
assert.ok(Math.abs(aim.x) < 0.01 && aim.y < 0 && aim.y > -0.5, '主体应在画面中间偏下');
const start = camera.position.clone();
follow.adjust(0.65, 0.12, -0.3);
run('chase', 120, 0);
assert.ok(camera.position.distanceTo(start) > 0.3, '暂停时可手动环绕');
follow.reset();
run('chase', 120, 0);
assert.ok(camera.position.distanceTo(start) < 0.001);
assert.equal(run('eyes', 110), true);
assert.ok(camera.near < 0.02 && camera.fov > 55);
assert.ok(Math.abs(camera.position.y - (pose.lift + actorDimensions('car').eye + 0.006)) < 0.001);
assert.ok(camera.getWorldDirection(new THREE.Vector3()).x > 0.98);
car.direction = 'east';
const previous = camera.position.clone(), rotation = camera.quaternion.clone();
for (let i = 0; i < 90; i++) {
  run('eyes', 1, 3);
  assert.ok(rotation.angleTo(camera.quaternion) < THREE.MathUtils.degToRad(7), '高速转弯不应突然转动镜头');
  assert.ok(previous.distanceTo(camera.position) < 0.09, '进弯时不应瞬移到另一侧车道');
  rotation.copy(camera.quaternion);
  previous.copy(camera.position);
}
assert.ok(camera.getWorldDirection(new THREE.Vector3()).z < -0.98);
car.direction = 'south';
// Model a missed simulation frame on alternate display frames. Compare
// displacement with ideal constant-speed motion after the initial acceleration.
for (const speed of [1, 3]) {
  follow.stop();
  const step = (speed === 1 ? 0.6 : 2.4) / 60;
  const probe: FollowActor = { ...subject, entity: { ...car } };
  for (let frame = 0; frame < 120; frame++) {
    const position = 16 + (frame - frame % 2) * step;
    probe.entity.tileX = Math.floor(position);
    probe.entity.progress = position % 1;
    const last = camera.position.x;
    run('eyes', 1, speed, probe);
    if (frame < 30) continue;
    assert.ok(Math.abs((camera.position.x - last) / step - 1) < 0.16, '跳帧采样时第一人称镜头仍应平稳前进');
    assert.ok(Math.abs(camera.position.x - position) < 0.12, '平滑时不应跟丢车辆');
  }
}
follow.stop();
run('auto', 1);
const auto = camera.position.clone();
run('auto', 200);
assert.ok(auto.distanceTo(camera.position) > 0.5);
run('auto', 180, 0);
const paused = camera.position.clone();
run('auto', 120, 0);
assert.ok(paused.distanceTo(camera.position) < 1e-6);
console.log('✓ 跟拍构图、手动运镜与复位、第一人称近裁面、跳帧平滑、倍速转弯与自动运镜暂停');

const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 1);
wall.setMatrixAt(0, new THREE.Matrix4().makeScale(0.1, 2, 1).setPosition(pose.x - 0.5, 1, pose.z));
city.buildings.add(wall);
follow.invalidate();
follow.stop();
run('chase', 1);
assert.ok(camera.position.x > pose.x - 0.45 && camera.position.x < pose.x - 0.2, '缩短镜头以避开楼体');
wall.removeFromParent();
follow.invalidate();
run('chase', 1);
assert.ok(camera.position.x > pose.x - 0.6, '离开遮挡后缓慢拉远');
run('chase', 160);
assert.ok(camera.position.distanceTo(start) < 0.001);
// The instance origin lies outside the cache radius, but its offset,
// non-unit geometry is rotated and scaled into the path of the camera.
const shifted = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 1, 0.05).translate(0, 0, 5), wall.material, 1);
shifted.setMatrixAt(0, new THREE.Matrix4().makeRotationY(Math.PI / 2)
  .scale(new THREE.Vector3(2.5, 2, 2)).setPosition(pose.x - 10.5, 1, pose.z));
city.buildings.add(shifted);
follow.invalidate();
run('chase', 1);
assert.ok(camera.position.x > pose.x - 0.45 && camera.position.x < pose.x - 0.2, '粗筛不能漏掉原点在远处的变换模型');
shifted.removeFromParent();
shifted.dispose();
shifted.geometry.dispose();
follow.invalidate();
const hall = new THREE.InstancedMesh(wall.geometry, wall.material, 1);
hall.setMatrixAt(0, new THREE.Matrix4().makeScale(0.8, 2, 1).setPosition(pose.x, 1, pose.z));
city.buildings.add(hall);
follow.invalidate();
run('eyes', 1);
assert.ok(camera.position.y > 2, '目标进入无内部模型的建筑时改为外景');
hall.removeFromParent();
hall.dispose();
follow.invalidate();
run('eyes', 120);
grid[12][10].terrainSpan = 'tunnel';
assert.equal(run('eyes', 1), false);
assert.ok(camera.position.y > 2, '隧道改用地表视角');
delete grid[12][10].terrainSpan;
assert.equal(run('eyes', 120), true);
const train: Train = {
  ...car, type: 'metro', carriages: [], path: [], pathIndex: 0,
  atStation: false, stationWaitTimer: 0, 
};
run('eyes', 120, 1, { kind: 'train', id: train.id, entity: train });
assert.ok(camera.position.y > 2, '地铁在地表跟随');
car.tileY = 18;
run('chase', 1);
assert.ok(camera.position.y < 0.36 && camera.position.y > 0.24, '地面追车镜头不能穿过头顶高架');
car.level = 1;
run('chase', 120);
assert.ok(camera.position.y > 0.6, '高架追车镜头不能落到地面');
delete car.level;
car.tileY = 12;
console.log('✓ 高楼避让、解除遮挡平滑回位、隧道及地铁地表镜头、高架分层');

follow.stop();
const person = createPedestrian(3, 10, 11, 12, 11, 'school', [{ x: 10, y: 12 }, { x: 11, y: 12 }], 0, 'south');
person.sidewalkSide = 'left';
const supports = city.roads.children[0].children.find(node => node instanceof THREE.InstancedMesh && streetLights(node));
assert.ok(supports instanceof THREE.InstancedMesh);
const lights = streetLights(supports)!;
const fixture = lights.posts.findIndex(i => Math.round(supports.instanceMatrix.array[i * 16 + 12]) === person.tileX);
assert.ok(fixture >= 0);
person.progress = supports.instanceMatrix.array[lights.posts[fixture] * 16 + 12] + .45 - person.tileX;
const heights = () => [
  supports.instanceMatrix.array[lights.posts[fixture] * 16 + 13],
  supports.instanceMatrix.array[(lights.posts[fixture] + 1) * 16 + 13],
  lights.bulbs.instanceMatrix.array[fixture * 16 + 13],
  lights.halos.instanceMatrix.array[fixture * 16 + 13],
];
const before = heights();
run('chase', 1, 1, { kind: 'ped', id: person.id, entity: person });
assert.ok(camera.position.distanceTo(follow.anchor) > 0.58, '经过灯柱时不应忽然推近');
assert.ok(Math.abs(follow.anchor.clone().project(camera).y) < 0.07, '行人不要太靠近面板');
assert.ok(heights().every(y => y < -camera.far), '挡住行人的灯杆、挑臂、灯头和光晕应一并隐藏');
follow.stop();
assert.deepEqual(heights(), before, '退出跟拍后恢复原有路灯');
console.log('✓ 行人构图、近景路灯避让与复原');

const traffic = createActors3D();
traffic.update([subject], grid, undefined, 0, null);
camera.position.set(pose.x - 7, 2, pose.z);
camera.lookAt(pose.x, pose.lift + 0.047, pose.z);
camera.updateMatrixWorld();
const pick = (x = 600) => pickVisibleActor(camera, city, traffic.visibleActors, screen, x, 400, 10);
const key = { kind: 'car', id: 42 };
assert.deepEqual(pick(), key);
assert.deepEqual(pick(611), key, '小目标附近也可点击');
assert.equal(pick(680), null);
city.buildings.add(wall);
assert.equal(pick(), null, '不能隔着前景楼体选车');
wall.removeFromParent();
traffic.update([subject], grid, undefined, 0, subject);
assert.equal(pick(), null, '第一人称不拾取自身');
for (const layer of [city.buildings, city.terrain, city.roads, traffic.group]) disposeGroup(layer);
wall.dispose();
wall.geometry.dispose();
wall.material.dispose();
console.log('✓ 点击实车、近旁容差、遮挡和排除隐藏目标');
