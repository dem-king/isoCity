import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState, getBuildingSize } from '@/lib/simulation';
import { buildingEntrance, interiorPose, type Entrance, type VisitPose } from '@/components/game/entrances';
import { createPedestrian, updatePedestrianState } from '@/components/game/pedestrianSystem';
import type { FollowActor } from '@/components/game/follow/targets';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createFollowCamera } from '@/components/game/roam/followCamera';
import {
  CABIN_HEIGHT, SHAFT, elevatorPlan, elevatorSeconds, floorEntrance,
  homeLiftSeconds, manualElevatorPose, roomPoint,
} from '@/components/game/roam/elevator';
import { drawRoom } from '@/components/game/roam/interiorGeometry';
import type { BuildingType } from '@/types/game';

const state = createInitialGameState(16, '楼层', 'plain', 27);
for (const row of state.grid) for (const tile of row) {
  Object.assign(tile.building, { type: 'grass', constructionProgress: 100, abandoned: false, powered: true });
  tile.terrainWater = false;
  tile.heightLevel = 1;
  tile.zone = 'none';
}
const types = ['apartment_low', 'apartment_high', 'brick_apartments', 'office_high', 'office_low',
  'finance_tower', 'glass_office', 'mall', 'neighborhood_mall'] as const;
function fixture(type: BuildingType, dx = 0, dz = 1, flipped = false) {
  const x = 5, y = 6;
  const grid = structuredClone(state.grid);
  const { width, height } = getBuildingSize(type);
  for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) {
    grid[y + j][x + i].building.type = i || j ? 'empty' : type;
  }
  grid[y][x].building.flipped = flipped;
  const road = { x: x + (dx > 0 ? width : dx), y: y + (dz > 0 ? height : dz) };
  grid[road.y][road.x].building.type = 'road';
  const e = buildingEntrance(grid, x, y)!;
  const p = createPedestrian(15, x, y, x, y, 'commercial', [road], 0, 'south');
  p.journey = { mode: 'walk', purpose: e.kind === 'shop' ? 'shop' : 'work', leg: 'outbound', journeyId: 15, walkTo: 'dest' };
  p.state = 'inside_building';
  p.activity = e.kind === 'office' ? 'working' : 'shopping';
  p.activityDuration = e.kind === 'office' ? 100 : 38;
  p.age = 0;
  p.maxAge = 500;
  const actor: FollowActor = { kind: 'ped', id: 15, entity: p };
  return { grid, e, p, actor };
}
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-6, x + ' ≠ ' + y);
const xyz = (v: { x: number; z: number; lift: number }) => new THREE.Vector3(v.x, v.lift, v.z);
function local(e: Entrance, point: THREE.Vector3) {
  const x = point.x - e.threshold.x, z = point.z - e.threshold.z;
  return { u: (x * Math.cos(e.yaw) - z * Math.sin(e.yaw)) * e.mirror,
    v: e.v + x * Math.sin(e.yaw) + z * Math.cos(e.yaw) };
}
assert.equal(elevatorPlan(fixture('shop_medium').e), null);
for (const type of types) for (const [dx, dz] of [[1, 0], [0, -1], [0, 1], [-1, 0]]) for (const flip of [true, false]) {
  const { e } = fixture(type, dx, dz, flip);
  const plan = elevatorPlan(e)!;
  assert.ok(plan.floors > 2);
  const top = plan.floors - 1;
  const suite = floorEntrance(e, top);
  assert.equal(floorEntrance(suite, 0), e);
  assert.equal(floorEntrance(suite, top + 1), suite);
  assert.equal(floorEntrance(suite, -2), e);
  close(suite.threshold.lift - e.threshold.lift, plan.firstHeight + plan.floorHeight * (top - 1));
  for (const room of [e, suite]) {
    const shaft = elevatorPlan(room)!;
    close(shaft.cabin.x, plan.cabin.x);
    close(shaft.cabin.z, plan.cabin.z);
    const cabin = local(room, xyz(shaft.cabin));
    close(cabin.u, 0);
    close(cabin.v, SHAFT.centre);
    // The hoistway must be clear of floor plates, lights and furniture in
    // both the lobby and every permitted upper-floor envelope.
    drawRoom((x, y, z, w, h, d) => {
      assert.ok(Math.abs(x) - w / 2 >= .09 || z + room.v - d / 2 >= SHAFT.front - .001 ||
        z + room.v + d / 2 <= SHAFT.back + .007, [type, room.floor, x, y, z, w, h, d].join('/'));
    }, { entrance: room, paint: 0, powered: true, proxy: [] });
  }
  for (const [from, to] of [[0, top], [top, 1], [1, 0]]) {
    const duration = elevatorSeconds(from, to);
    const phases = new Set<string>();
    const displayed = new Set<number>();
    let last: VisitPose | undefined;
    for (let i = 0; i <= 560; i++) {
      const t = duration * (i / 560);
      const v = manualElevatorPose(suite, from, to, t);
      const elevator = v.elevator!;
      phases.add(elevator.phase);
      displayed.add(elevator.floor);
      if (last) {
        assert.ok(xyz(last).distanceTo(xyz(v)) < .025);
        assert.ok((v.lift - last.lift) * (to - from) >= -1e-9);
        if (elevator.open) close(v.lift, floorEntrance(e, elevator.floor).threshold.lift);
      }
      last = v;
      const { u, v: forward } = local(e, xyz(v));
      close(u, 0);
      if (Math.abs(forward - SHAFT.front) < .032) assert.equal(elevator.open, 1);
      if (elevator.phase === 'riding') {
        close(forward, SHAFT.centre);
        assert.equal(v.moving, false);
      }
      assert.equal(elevator.done, i === 560);
    }
    assert.deepEqual([...phases], ['waiting', 'opening', 'boarding', 'closing', 'riding', 'arriving', 'leaving', 'shutting', 'done']);
    assert.equal(displayed.size, Math.abs(to - from) + 1);
    assert.ok(xyz(last!).distanceTo(xyz(elevatorPlan(floorEntrance(e, to))!.landing)) < 1e-6);
  }
}
console.log('✓ 9 种多层楼 × 4 朝向 × 2 镜像，井道无阻、轿厢闭门升降、逐层显示、任意楼层往返');

for (const type of types) {
  const { grid, e, p, actor } = fixture(type, -1, 0, true);
  const home = e.kind === 'home';
  const city = createCityLayers();
  city.sync(grid, 0);
  const camera = new THREE.PerspectiveCamera(54, 1.6, .004, 500);
  const follow = createFollowCamera(camera, city, false);
  const directions = new Set<string>();
  const floors = new Set<number>();
  const actions = new Set<string>();
  const mesh = (name: string) => city.buildings.getObjectByName(name) as THREE.InstancedMesh;
  let checked = false;
  const phases = home ? ['exiting_door', 'entering_building'] as const : ['inside_building'] as const;
  for (const phase of phases) {
    p.state = phase;
    p.returningHome = phase === 'entering_building';
    p.buildingEntryProgress = phase === 'exiting_door' ? 1 : 0;
    p.activityProgress = 0;
    let last: VisitPose | undefined;
    const seconds = home ? homeLiftSeconds(type) + (p.returningHome ? 2 : 5) : p.activityDuration;
    const frames = Math.round(seconds * 30);
    for (let frame = 0; frame < frames; frame++) {
      const v = interiorPose(p, grid)!;
      if (last) assert.ok(xyz(v).distanceTo(xyz(last)) < .055, type + ' 行程跳变 ' + p.activityProgress);
      last = v;
      if (!v.moving && !v.elevator) actions.add(v.activity);
      if (v.entrance.floor) floors.add(v.entrance.floor);
      if (!home && e.kind === 'shop') {
        for (const [activity, a, b] of [['browse', .18, .41], ['queue', .56, .65], ['checkout', .73, .84]] as const) {
          if (p.activityProgress >= a && p.activityProgress <= b) assert.ok(!v.moving && v.activity === activity);
        }
      }
      if (v.elevator?.phase === 'riding') {
        directions.add(v.elevator.toFloor > v.elevator.fromFloor ? 'up' : 'down');
        assert.equal(v.elevator.open, 0);
      }
      if (v.elevator || frame % 12 === 0) {
        const mobile = frame % 60 < 30;
        follow.move(actor, 'eyes', grid, undefined, 1 / 30, 1);
        assert.ok(!follow.underground);
        if (v.elevator) close(camera.position.y - v.lift, .082);
        const focus = { ...v, followed: true };
        city.updateDetails(camera, mobile);
        if (city.updateInteriors(camera, mobile, [focus], 0, [actor])) follow.invalidate();
        assert.ok(city.visibleInterior(e.x, e.y, v));
        if (v.entrance.floor) assert.ok(mesh('Upper rooms').count);
        if (v.elevator?.phase === 'riding' && !checked) {
          checked = true;
          const revision = city.interiorRevision();
          const rooms = mesh('Rooms').instanceMatrix.version;
          const lift = mesh('Lift cars').instanceMatrix.version;
          assert.ok(updatePedestrianState(p, 1, 0, grid, grid.length, [p]));
          assert.deepEqual(interiorPose(p, grid), v);
          assert.equal(city.updateInteriors(camera, mobile, [focus], 0, [actor]), false);
          assert.equal(city.interiorRevision(), revision);
          assert.equal(mesh('Rooms').instanceMatrix.version, rooms);
          assert.equal(mesh('Lift cars').instanceMatrix.version, lift);
          for (let i = 0; i < 80; i++) {
            follow.adjust(.143, .01, .04);
            follow.move(actor, 'chase', grid, undefined, 1 / 30, 0);
            const { u, v: front } = local(e, camera.position);
            assert.ok(Math.abs(u) < .083 && front < SHAFT.front - .017 && front > SHAFT.back + .028);
            assert.ok(camera.position.y > v.lift && camera.position.y < v.lift + CABIN_HEIGHT);
          }
          camera.position.y = 25;
          city.updateInteriors(camera, mobile, [], 0, []);
          assert.equal(mesh('Lift cars').count, 0);
          assert.equal(city.visibleInterior(e.x, e.y), false);
          follow.stop();
          follow.move(actor, 'eyes', grid, undefined, 1 / 30, 0);
          city.updateInteriors(camera, mobile, [focus], 0, [actor]);
          assert.ok(mesh('Lift cars').count);
          assert.deepEqual(interiorPose(p, grid), v);
        }
      }
      const active = updatePedestrianState(p, 1 / 30, 1, grid, grid.length, [p], 'clear');
      if (frame < frames - 1) assert.ok(active && p.state === phase, type + ' 时钟不匹配');
    }
  }
  assert.ok(checked);
  assert.equal(floors.size, 1);
  assert.equal(directions.size, 2);
  assert.deepEqual([...actions], home ? ['rest'] : e.kind === 'office' ? ['work'] : ['browse', 'queue', 'checkout']);
  follow.stop();
  for (const layer of [city.buildings, city.terrain, city.roads]) disposeGroup(layer);
}
console.log('✓ 住户同层往返、办公室与商场原时钟、第一人称与环绕镜头、暂停与 LOD 恢复');

{
  const { e, grid, p } = fixture('mall');
  p.activityProgress = .3;
  const v = { ...interiorPose(p, grid)!, followed: true };
  const city = createCityLayers();
  const camera = new THREE.PerspectiveCamera(54, 1.6, .004, 500);
  camera.position.copy(xyz(roomPoint(v.entrance, 0, -.2)));
  camera.position.y += .083;
  city.sync(grid, 0);
  const update = (stock: number) => city.updateInteriors(camera, false, [v], 0, [], (x, y) => {
    assert.equal(x, e.x);
    assert.equal(y, e.y);
    return stock;
  });
  assert.equal(update(1), true);
  const mesh = city.buildings.getObjectByName('Upper rooms') as THREE.InstancedMesh;
  const full = mesh.count, version = mesh.instanceMatrix.version, revision = city.interiorRevision();
  assert.equal(update(1), false);
  assert.equal(mesh.instanceMatrix.version, version);
  assert.equal(update(.5), true);
  const half = mesh.count;
  assert.equal(update(0), true);
  assert.ok(mesh.count < half && half < full);
  assert.equal(city.interiorRevision(), revision);
  assert.equal(update(1), true);
  assert.equal(mesh.count, full);
  for (const layer of [city.buildings, city.terrain, city.roads]) disposeGroup(layer);
}
console.log('✓ 实际库存控制陈列数量，补货恢复，静止时不重传家具或重建碰撞');
