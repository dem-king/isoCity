import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState, getBuildingSize } from '@/lib/simulation';
import { buildingEntrance } from '@/components/game/entrances';
import { createPedestrian, updatePedestrianState } from '@/components/game/pedestrianSystem';
import { describe } from '@/components/game/follow/details';
import { followSubject, lockOn, resolveActor, selectable, type FollowActor } from '@/components/game/follow/targets';
import { actorPose, createActors3D } from '@/components/game/roam/actors3d';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createFollowCamera } from '@/components/game/roam/followCamera';

const state = createInitialGameState(24, '邻里购物', 'plain', 27);
const { grid } = state;
for (const row of grid) for (const tile of row) {
  tile.building.type = tile.y === 10 ? 'road' : 'grass';
  tile.heightLevel = 0;
}
for (const [x, type] of [[6, 'house_small'], [9, 'shop_small'], [11, 'shop_small'], [12, 'corner_bistro'], [15, 'office_low']] as const) {
  Object.assign(grid[9][x].building, { type, abandoned: false, constructionProgress: 100 });
}
const path = [6, 7, 8, 9].map(x => ({ x, y: 10 }));
const ped = createPedestrian(1, 6, 9, 9, 9, 'commercial', path, 0, 'south');
ped.state = 'exiting_door';
ped.buildingEntryProgress = 1;
ped.sidewalkSide = 'left';
ped.progress = 0;
ped.speed = 0.21;
ped.journey = { mode: 'walk', purpose: 'shop', leg: 'outbound', journeyId: 81, walkTo: 'dest' };
const subject: FollowActor = { kind: 'ped', id: 1, entity: ped };
const lock = lockOn(subject);
const actors = [subject];
const city = createCityLayers();
city.sync(grid, 0);
const camera = new THREE.PerspectiveCamera(54, 1.5, 0.1, 400);
const follow = createFollowCamera(camera, city, false);
const last = camera.position.clone();
const stages = new Set<string>();
let completed = false;
// Exercise the real state machine, including both road directions and the last
// step into the house. Rain disables random social/idle interruptions.
for (let frame = 0; frame < 3600; frame++) {
  const active = followSubject(resolveActor(actors, lock), grid);
  assert.equal(active, subject);
  const pose = actorPose(subject, grid);
  const visit = pose.interior;
  assert.equal(follow.move(subject, 'eyes', grid, undefined, 1 / 30, 1), true);
  assert.equal(follow.visit?.inside, visit?.inside, '雨雪遮罩跟随同一门槛');
  if (city.updateDetails(camera, false)) follow.invalidate();
  const revision = city.interiorRevision();
  city.updateInteriors(camera, false, visit ? [{ ...visit, followed: true }] : [], 0, actors);
  if (revision !== city.interiorRevision()) follow.invalidate();
  assert.ok(!follow.underground && camera.position.y < 0.14, '进出住宅和商店时不能切到屋顶');
  if (frame) assert.ok(camera.position.distanceTo(last) < 0.035, '镜头在门口跳变 ' + ped.state);
  last.copy(camera.position);
  if (visit) {
    assert.equal(visit.journeyId, 81);
    if (visit.inside) assert.ok(city.visibleInterior(visit.entrance.x, visit.entrance.y), '跟随人物进楼时必须已加载该室内');
    if (visit.open > 0.9 || (!visit.moving && visit.inside)) stages.add(visit.entrance.kind + '/' + visit.activity);
  }
  if (!updatePedestrianState(ped, 1 / 30, 1, grid, grid.length, [ped], 'rain')) {
    completed = true;
    assert.ok(visit?.inside && visit.entrance.kind === 'home', '只有跨过住宅门槛后才结束跟随');
    break;
  }
}
assert.ok(completed);
assert.deepEqual([...stages], ['home/exit', 'shop/enter', 'shop/browse', 'shop/queue', 'shop/checkout', 'shop/exit', 'home/enter']);
console.log('✓ 同一市民第一人称住宅出门、进店浏览、排队结账、返程进屋全程跟随');

const traffic = createActors3D();
const body = () => {
  const meshes = traffic.group.children.filter((m): m is THREE.InstancedMesh =>
    m instanceof THREE.InstancedMesh && (m.geometry instanceof THREE.SphereGeometry || m.geometry instanceof THREE.BoxGeometry));
  assert.ok(meshes.some(m => m.geometry instanceof THREE.SphereGeometry));
  return meshes.flatMap(mesh => Array.from(mesh.instanceMatrix.array.slice(0, mesh.count * 16)));
};
const point = new THREE.Vector3(), part = new THREE.Matrix4();
function checkClearance(visit: NonNullable<ReturnType<typeof actorPose>['interior']>) {
  // Sample the transformed vertices, not just palm centres. Distances are
  // in thousandths of a tile from each activity station, facing the furniture.
  for (const mesh of traffic.group.children) {
    if (!(mesh instanceof THREE.InstancedMesh) || mesh.geometry instanceof THREE.PlaneGeometry) continue;
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, part);
      assert.ok(part.determinant() > 0, '关节矩阵必须可逆');
      for (let j = 0; j < position.count; j++) {
        point.fromBufferAttribute(position, j).applyMatrix4(part);
        const x = ((point.x - visit.x) * visit.dx + (point.z - visit.z) * visit.dz) * 1000;
        const z = Math.abs((point.z - visit.z) * visit.dx - (point.x - visit.x) * visit.dz) * 1000;
        const y = (point.y - visit.lift) * 1000;
        if (visit.activity === 'browse') assert.ok(x < 43, '翻书或取货时不穿过货架');
        if (visit.activity === 'checkout' && x > 23.5) assert.ok(x < 26.5 && y >= 47, '刷卡时避开收银台和读卡器');
        if ((visit.activity === 'dine' || visit.activity === 'work') && x > (visit.activity === 'work' ? 15 : 20.5)) {
          assert.ok(y >= 37.5, '前臂和袖口不能穿过桌面');
          if (visit.activity === 'work' && x > 22 && z < 11) assert.ok(y >= 39.2, '指尖停在键面上');
          if (visit.activity === 'dine' && x > 22 && z < 7) assert.ok(y >= 39.2, '餐具、手掌和衣袖不穿过盘面');
        }
      }
    }
  }
}
ped.state = 'inside_building';
ped.returningHome = false;
ped.journey.leg = 'outbound';
ped.activityDuration = 40;
for (const [x, progress, activity, status] of [
  [9, 0.3, 'browse', /挑选商品/], [11, 0.3, 'browse', /翻阅图书/], [9, 0.6, 'queue', /排队/], [9, 0.78, 'checkout', /结账/],
  [12, 0.5, 'dine', /用餐/], [15, 0.5, 'work', /办公/],
] as const) {
  ped.destX = x;
  ped.activityProgress = progress;
  ped.activity = activity === 'work' ? 'working' : activity === 'dine' ? 'dining' : 'shopping';
  const pose = actorPose(subject, grid);
  const visit = pose.interior!;
  assert.equal(visit.activity, activity);
  assert.equal(selectable(subject), false);
  const panel = describe(lock, { actor: subject, actors, mode: 'eyes', pending: undefined, time: 0, grid, speed: 0 }, state);
  assert.equal(panel.id, 81);
  assert.equal(panel.color, ped.shirtColor);
  assert.match(panel.status, status);
  assert.match(panel.status, /已暂停/);
  const visible = (tx: number, ty: number) => tx === x && ty === 9;
  traffic.update(actors, grid, undefined, 0, null, undefined, undefined, visible);
  const whole = body();
  assert.ok(whole.length > 0 && whole.every(Number.isFinite));
  assert.equal(traffic.visibleActors.length, 0, '不可隔墙点选');
  traffic.update(actors, grid, undefined, 0, null, undefined, undefined, () => false);
  assert.equal(body().length, 0, '未加载室内的建筑不上传人物实例');
  follow.stop();
  assert.equal(follow.visit, undefined, '取消跟随后恢复室外天气');
  follow.move(subject, 'eyes', grid, undefined, 1 / 60, 0);
  // VisitPose measures the finished floor independently of the street offset.
  const eyeMetres = (camera.position.y - visit.lift) * 20;
  assert.ok(Math.abs(eyeMetres - (visit.seated ? 1.32 : 1.64)) < 0.02);
  camera.updateMatrixWorld();
  const firstPerson = () => {
    traffic.update(actors, grid, undefined, 0, subject, camera.position, camera, visible);
    return body();
  };
  const hands = firstPerson();
  assert.ok(hands.length < whole.length, '第一人称不显示自己的头部和躯干');
  assert.deepEqual(firstPerson(), hands, '暂停后室内动作保持静止');
  const projected = new THREE.Vector3();
  let visibleParts = 0;
  for (let i = 12; i < hands.length; i += 16) {
    projected.fromArray(hands, i).project(camera);
    if (Math.max(Math.abs(projected.x), Math.abs(projected.y), Math.abs(projected.z)) <= 1) visibleParts++;
  }
  assert.ok(visibleParts, '第一人称应能看到动作或手持物 ' + activity);
  ped.activityProgress += 0.008;
  assert.notDeepEqual(firstPerson(), hands, '动作由行程时间推进');
  for (let i = 0; i <= 32; i++) {
    ped.activityProgress = progress + (i - 16) / 400;
    traffic.update(actors, grid, undefined, 0, subject, camera.position, camera, visible);
    checkClearance(visit);
  }
  ped.activityProgress = progress;
  follow.stop();
  follow.move(subject, 'chase', grid, undefined, 1 / 60, 1);
  const { threshold, yaw, width, depth } = visit.entrance;
  for (let frame = 0; frame < 90; frame++) {
    follow.adjust(0.1, 0.01, 0.05);
    follow.move(subject, 'chase', grid, undefined, 1 / 60, 1);
    const u = camera.position.x - threshold.x, v = camera.position.z - threshold.z;
    const inward = -Math.sin(yaw) * u - Math.cos(yaw) * v;
    assert.ok(inward > 0 && inward < depth && Math.abs(Math.cos(yaw) * u - Math.sin(yaw) * v) < width / 2);
    assert.ok(camera.position.y < threshold.lift + 0.18, '跟拍环绕时镜头不得穿过天花板');
  }
}
ped.state = 'inside_transit';
assert.equal(followSubject(subject, grid), null);
ped.state = 'inside_building';
ped.destX = 21;
assert.equal(followSubject(subject, grid), null, '非样板建筑仍沿用旧停留逻辑');
follow.stop();
for (const layer of [city.buildings, city.terrain, city.roads, traffic.group]) disposeGroup(layer);
console.log('✓ 室内活动面板、第一人称双手和坐姿、暂停、远景剔除、环绕碰撞和旧建筑兼容');

for (const type of ['pool_villa', 'finance_tower'] as const) {
  const parcel = structuredClone(grid);
  const x = 18, y = 10 - getBuildingSize(type).height;
  Object.assign(parcel[y][x].building, { type, abandoned: false, constructionProgress: 100 });
  const entrance = buildingEntrance(parcel, x, y)!;
  const layers = createCityLayers();
  layers.sync(parcel, 0);
  const eyes = createFollowCamera(camera, layers, false);
  const visitor = createPedestrian(2, 6, 9, x, y, 'commercial', [entrance.access], 0, 'south');
  visitor.state = 'entering_building';
  visitor.progress = 0;
  visitor.sidewalkSide = 'left';
  visitor.journey = { mode: 'walk', purpose: 'work', leg: 'outbound', journeyId: 82, walkTo: 'dest' };
  const actor: FollowActor = { kind: 'ped', id: 2, entity: visitor };
  for (let frame = 0; frame <= 180; frame++) {
    visitor.buildingEntryProgress = frame / 180;
    const visit = actorPose(actor, parcel).interior!;
    assert.ok(eyes.move(actor, 'eyes', parcel, undefined, 1 / 60, 1));
    if (layers.updateDetails(camera, true)) eyes.invalidate();
    const revision = layers.interiorRevision();
    layers.updateInteriors(camera, true, [{ ...visit, followed: true }], 0, [actor]);
    if (revision !== layers.interiorRevision()) eyes.invalidate();
    assert.ok(!eyes.underground && camera.position.y < 0.14, '前院和雨棚不得触发屋顶镜头');
  }
  eyes.stop();
  for (const layer of [layers.buildings, layers.terrain, layers.roads]) disposeGroup(layer);
}
console.log('✓ 近景别墅前院和金融塔楼入口的第一人称镜头不切屋顶');
