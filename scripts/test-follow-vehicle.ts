import assert from 'node:assert/strict';
import * as THREE from 'three';
import { vehicleVisitFixture } from './vehicle-visit-fixture';
import { actorPose, createActors3D } from '@/components/game/roam/actors3d';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createFollowCamera } from '@/components/game/roam/followCamera';
import { parkedPose } from '@/components/game/roam/curbPose';
import { resetParkingVisuals, syncParkingReturns, syncParkingVisuals } from '@/components/game/parkingVisual';
import { villaDriveway } from '@/components/game/roam/buildings';
import { roadPose } from '@/components/game/roam/trafficPose';

function checkVisit(mode: 'car' | 'villa' | 'bike', destination?: 'hospital' | 'high_school') {
  const dt = 1 / 30;
  const { grid, tick, first, runtime } = vehicleVisitFixture(mode, dt, destination);
  const city = createCityLayers();
  const camera = new THREE.PerspectiveCamera(54, 1.5, .003, 150);
  const follow = createFollowCamera(camera, city, false);
  const batch = createActors3D();
  const paint = new THREE.Color(first.entity.color);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  const positions = () => {
    const found: THREE.Vector3[] = [];
    for (const mesh of batch.group.children) {
      if (!(mesh instanceof THREE.InstancedMesh) || !(mesh.geometry instanceof THREE.BoxGeometry)) continue;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getColorAt(i, tint);
        if (Math.abs(tint.r - paint.r) + Math.abs(tint.b - paint.b) + Math.abs(tint.g - paint.g) > .0001) continue;
        mesh.getMatrixAt(i, matrix);
        const length = new THREE.Vector3().setFromMatrixColumn(matrix, 0).length();
        if (Math.abs(length - (mode === 'bike' ? .059 : .154)) < .0001) {
          found.push(new THREE.Vector3().setFromMatrixPosition(matrix));
        }
      }
    }
    return found;
  };
  syncParkingVisuals(grid, grid.length, 1, null);
  syncParkingReturns(runtime.pending);
  city.sync(grid, 0);
  let bay: ReturnType<typeof parkedPose> | undefined;
  let board = false, merged = false, home = false, unloaded = false, garage = false;
  const last = camera.position.clone();
  for (let i = 0; i < 8000; i++) {
    const actor = tick();
    if (!actor) break;
    const pose = actorPose(actor, grid);
    const visit = pose.interior;
    follow.move(actor, 'eyes', grid, undefined, dt, 1);
    if (city.updateDetails(camera, false)) follow.invalidate();
    const rev = city.interiorRevision();
    city.updateInteriors(camera, false, visit ? [{ ...visit, followed: true }] : [], 0, [actor]);
    if (rev !== city.interiorRevision()) follow.invalidate();
    const label = mode + '/' + (actor.kind === 'ped' ? actor.entity.state : actor.kind) + '/' + i;
    assert.ok(!follow.underground, '第一人称不能切到屋顶 ' + label);
    if (i > 0) assert.ok(camera.position.distanceTo(last) < .078, '跟随镜头跳位 ' + label + ' ' + camera.position.distanceTo(last));
    last.copy(camera.position);
    if (actor.kind === 'car' || actor.kind === 'bike') {
      if (actor.entity.departingFrom && !merged) {
        assert.ok(board && bay);
        assert.ok(Math.hypot(pose.x - bay.x, pose.z - bay.z) < .035, '取车必须接上原车位置');
        merged = true;
      }
      continue;
    }
    if (actor.kind !== 'ped') continue;
    const p = actor.entity;
    const v = p.vehicleHandoff!;
    assert.ok(v);
    if (p.returningHome) {
      if (visit?.inside) home = true;
      if (mode === 'villa' && p.state === 'alighting_transit' && p.buildingEntryProgress < .48) {
        const g = villaDriveway(grid, p.homeX, p.homeY);
        const doors = city.buildings.getObjectByName('Doors')!;
        const ray = new THREE.Raycaster(new THREE.Vector3(g.x, g.lift + .08, g.z),
          new THREE.Vector3(g.dx, 0, g.dz), 0, .18);
        assert.ok(doors && !ray.intersectObject(doors).length, '住户从车头走出时车库门仍应打开');
        batch.update([actor], grid, undefined, 0, null, camera.position);
        assert.equal(positions().length, 1, '车位只显示一次原车');
        garage = true;
      }
      continue;
    }
    bay ??= parkedPose(v, grid);
    if (p.state === 'alighting_transit' && p.buildingEntryProgress === 0) {
      const road = roadPose(v.mode === 'car' ? v.car : v.bike, grid, undefined, v.mode);
      assert.equal(pose.x, road.x);
      assert.equal(pose.z, road.z);
    }
    if (p.state === 'boarding_transit') board = true;
    if (p.state !== 'inside_building' && !board) continue;
    if (p.state === 'inside_building' && unloaded) continue;
    for (const roomsVisible of [true, false, true]) {
      batch.update([actor], grid, undefined, 0, null, camera.position, undefined, () => roomsVisible);
      const bodies = positions();
      assert.equal(bodies.length, 1, '室内卸载或取车时仍只有一辆停靠车');
      assert.ok(Math.hypot(bodies[0].x - bay.x, bodies[0].z - bay.z) < .0001);
      if (!roomsVisible && !board) {
        assert.equal(batch.visibleActors.length, 0);
        unloaded = true;
      }
    }
  }
  assert.ok(unloaded && board && merged && home && (mode !== 'villa' || garage));
  for (const group of [city.buildings, city.terrain, city.roads, batch.group]) disposeGroup(group);
}

const saved = Math.random;
try {
  Math.random = () => .85;
  for (const mode of ['car', 'bike', 'villa'] as const) {
    resetParkingVisuals();
    checkVisit(mode);
  }
  Math.random = () => .96;
  for (const type of ['hospital', 'high_school'] as const) {
    resetParkingVisuals();
    checkVisit('car', type);
  }
} finally {
  resetParkingVisuals();
  Math.random = saved;
}
console.log('✓ 停车、下车进店、远近景切换、原车并道和别墅下车开门的 3D 跟随');
