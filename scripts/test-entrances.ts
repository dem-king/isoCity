import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { createInitialGameState, getBuildingSize } from '@/lib/simulation';
import { buildingEntrance, departureSide, entranceAccess, interiorPose } from '@/components/game/entrances';
import { createPedestrian, updatePedestrianState } from '@/components/game/pedestrianSystem';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createActors3D } from '@/components/game/roam/actors3d';
import type { FollowActor } from '@/components/game/follow/targets';
import type { BuildingType } from '@/types/game';

function empty(size: number) {
  const { grid } = createInitialGameState(size, '街区', 'plain', 38);
  for (const row of grid) for (const t of row) {
    t.heightLevel = 0;
    Object.assign(t.building, { type: 'grass', constructionProgress: 100, abandoned: false });
  }
  return grid;
}

const kinds: BuildingType[] = ['house_small', 'pool_villa', 'shop_small', 'corner_bistro', 'office_high', 'finance_tower'];
for (const type of kinds) for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
  for (const flipped of [true, false]) {
    const grid = empty(20);
    const { width, height } = getBuildingSize(type);
    const x = 4, y = 2;
    Object.assign(grid[y][x].building, { type, flipped });
    grid[y + height - 1][x + width - 1].heightLevel = 1;
    const curb = { x: x + (dx > 0 ? width : dx), y: y + (dz > 0 ? height : dz) };
    grid[curb.y][curb.x].building.type = 'road';
    const door = buildingEntrance(grid, x, y)!;
    assert.ok(door);
    assert.deepEqual(door.access, curb);
    assert.deepEqual(entranceAccess(grid, x, y), curb);
    assert.equal(door.base, TERRAIN_STEP_3D);
    assert.ok(Math.abs(door.threshold.lift - door.inside.lift) < 1e-8);
    assert.ok(Math.abs(Math.cos(door.yaw) - dz) < 1e-8);
    assert.ok(Math.abs(Math.sin(door.yaw) - dx) < 1e-8);
    assert.ok(Math.abs(door.threshold.x - door.cx - door.u * dz * door.mirror - door.v * dx) < 1e-8);
    assert.ok(Math.abs(door.threshold.z - door.cz + door.u * dx * door.mirror - door.v * dz) < 1e-8);
    assert.equal(departureSide(grid, x, y, [curb, { x: curb.x + dz, y: curb.y - dx }]), 'left');
    assert.equal(departureSide(grid, x, y, [curb, { x: curb.x - dz, y: curb.y + dx }]), 'right');
    for (const station of Object.values(door.stations)) {
      const along = (station.x - door.threshold.x) * dx + (station.z - door.threshold.z) * dz;
      const across = (station.x - door.threshold.x) * dz - (station.z - door.threshold.z) * dx;
      assert.ok(along < 0 && along > -door.depth && Math.abs(across) < door.width / 2);
    }
    const p = createPedestrian(61, x, y, x, y, 'commercial', [curb], 0, 'south');
    p.state = 'exiting_door';
    let crossed = 0;
    for (let i = 0; i <= 120; i++) {
      p.buildingEntryProgress = 1 - i / 120;
      const pose = interiorPose(p, grid)!;
      const gap = Math.hypot(pose.x - door.threshold.x, pose.z - door.threshold.z);
      if (gap < .04) { assert.equal(pose.open, 1); crossed++; }
      if (!i) assert.ok(pose.inside);
      if (i === 120) assert.ok(!pose.inside && pose.open === 0);
    }
    assert.ok(crossed);
  }
}
console.log('✓ 6 种建筑 × 4 个临街面 × 2 种镜像的门槛、标高、座位及出行侧向');

{
  const grid = empty(20);
  grid[7][7].building.type = 'house_small';
  grid[7][9].building.type = 'road';
  grid[7][8].building.type = 'house_small';
  const e = buildingEntrance(grid, 7, 7)!;
  assert.ok(e.approach.length >= 5);
  for (const p of e.approach) assert.ok(Math.abs(p.x - 8) >= .5 || Math.abs(p.z - 7) >= .5);
  const closed = grid.slice();
  closed[7] = grid[7].map(t => t.x === 9 ? { ...t, building: { ...t.building, type: 'grass' as const } } : t);
  assert.equal(buildingEntrance(closed, 7, 7), null);
  assert.equal(buildingEntrance(grid, 7, 7), e);
}

{
  const before = empty(20);
  before[4][4].building.type = 'shop_small';
  before[4][2].building.type = 'house_small';
  for (let x = 2; x <= 4; x++) before[3][x].building.type = 'road';
  const old = entranceAccess(before, 4, 4)!;
  assert.deepEqual(old, { x: 4, y: 3 });
  const p = createPedestrian(45, 2, 4, 4, 4, 'commercial', [old], 0, 'east');
  p.journey = { mode: 'walk', purpose: 'shop', leg: 'outbound', journeyId: 91, walkTo: 'dest' };
  p.state = 'inside_building';
  p.activity = 'shopping';
  p.activityProgress = 1;
  p.activityDuration = 30;
  const after = before.slice();
  after[5] = before[5].map(t => t.x >= 2 && t.x <= 4
    ? { ...t, building: { ...t.building, type: 'pedestrian_path' as const } } : t);
  assert.ok(updatePedestrianState(p, .05, 1, after, after.length, [p]));
  assert.equal(p.state, 'exiting_building');
  assert.equal(p.journey.journeyId, 91);
  assert.deepEqual(p.path, [{ x: 4, y: 5 }, { x: 3, y: 5 }, { x: 2, y: 5 }]);
  assert.equal(p.tileY, 5);
  console.log('✓ 购物期间新增步行街，离店和返家改走当前门外人行道');
}

const grid = empty(70);
const actors: FollowActor[] = [];
for (let y = 1; y < 69; y += 3) for (let x = 1; x < 69; x++) {
  grid[y][x].building.type = 'shop_small';
  grid[y + 1][x].building.type = 'road';
  const id = actors.length;
  const p = createPedestrian(id, x, y, x, y, 'commercial', [{ x, y: y + 1 }], 0, 'south');
  p.journey = { mode: 'walk', purpose: 'shop', leg: 'outbound', journeyId: id, walkTo: 'dest' };
  p.state = 'inside_building';
  p.activity = 'shopping';
  p.activityProgress = .3;
  actors.push({ kind: 'ped', id, entity: p });
}
const city = createCityLayers();
city.sync(grid, 0);
const traffic = createActors3D();
const camera = new THREE.PerspectiveCamera(54, 1.5, .01, 500);
const target = actors[33 + 68 * 10];
assert.ok(target.kind === 'ped');
const visit = interiorPose(target.entity, grid)!;
const { x, z } = visit;
const near = () => { camera.position.set(x, .56, z + 1.4); camera.lookAt(x, 0, z); camera.updateMatrixWorld(); };
const far = () => { camera.position.set(x, 96, z + 12); camera.lookAt(x, 0, z); camera.updateMatrixWorld(); };
function step(mobile: boolean) {
  city.updateDetails(camera, mobile);
  city.updateInteriors(camera, mobile, [], 0, actors);
  traffic.update(actors, grid, undefined, 0, null, camera.position, camera, city.visibleInterior);
}
const occupied = () => actors.filter(a => a.kind === 'ped' && city.visibleInterior(a.entity.destX, a.entity.destY)).length;
far();
step(false);
assert.equal(city.buildings.getObjectByName('Rooms'), undefined, '远景启动不分配房间网格');
const samples: string[] = [];
for (const mobile of [false, true]) {
  for (const [name, position] of [['近景', near], ['远景', far]] as const) {
    position();
    step(mobile);
    const count = occupied();
    assert.ok(position === near ? count > 0 && count <= (mobile ? 2 : 5) : count === 0);
    const rooms = city.buildings.getObjectByName('Rooms');
    assert.ok(rooms instanceof THREE.InstancedMesh);
    assert.equal(rooms.visible, position === near);
    const revision = city.interiorRevision();
    const start = performance.now();
    for (let i = 0; i < 80; i++) step(mobile);
    const ms = (performance.now() - start) / 80;
    assert.equal(city.interiorRevision(), revision);
    assert.equal(city.buildings.getObjectByName('Rooms'), rooms);
    assert.deepEqual(interiorPose(target.entity, grid), visit, '切换细节不得改变行程');
    samples.push((mobile ? '移动' : '桌面') + name + ' ' + count + ' 个房间，' + ms.toFixed(3) + ' ms');
  }
}
console.log('✓ ' + actors.length + ' 名室内旅客的 CPU 位置筛选及实例更新，不含 GPU 绘制。' + samples.join('。'));
for (const group of [city.terrain, city.roads, city.buildings, traffic.group]) disposeGroup(group);
