// npm run test:terrain-3d — Three.js 几何与射线检查，无需启动 WebGL。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { TERRAIN_STEP_3D as step, applyTerrainEdit } from '@/games/isocity/terrain';
import { applyTerrainRoute } from '@/games/isocity/terrainRoutes';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { cameraFloorLevel, focusLevel } from '@/components/game/roam/camera';
import { villaDriveway } from '@/components/game/roam/buildings';
import { roadPose } from '@/components/game/roam/trafficPose';
import { pickCityTile, trafficPose } from '@/components/game/roam/scene';
import { checkSite } from '@/components/game/roam/site';
import type { Car } from '@/components/game/types';
import './test-river-banks';
import './test-horizon';

function close(value: number, expected: number, tolerance = 1e-6) {
  assert.ok(Math.abs(value - expected) < tolerance, '高度或坐标不匹配，预期 ' + expected + '，实际 ' + value);
}

const size = 40;
let state = createInitialGameState(size, '山城漫游', 'plain', 22);
for (const row of state.grid) for (const tile of row) {
  tile.building.type = 'grass';
  tile.building.level = 0;
  tile.heightLevel = 0;
}

// 以 32×32 区域边界为中心建立高台，另设置一段坡道、桥与隧道。
for (let y = 28; y <= 35; y++) for (let x = 28; x <= 35; x++) state.grid[y][x].heightLevel = 8;
for (let y = 12; y <= 14; y++) for (let x = 8; x <= 16; x++) {
  state.grid[y][x].heightLevel = (x - 8) * 0.75;
  if (y === 13) state.grid[y][x].building.type = 'road';
}
for (const x of [6, 12]) state.grid[7][x].heightLevel = 4;
for (let x = 5; x <= 9; x++) {
  state.grid[20][x].building.type = 'road';
  state.grid[20][x].heightLevel = x === 7 ? 1 : 0;
}
for (let x = 7; x <= 11; x++) state.grid[7][x].building.type = 'water';
state.grid[5][19].building.type = 'water';
state.grid[25][22].elevated = { type: 'road' };
for (let y = 12; y < 17; y++) state.grid[y][25].heightLevel = 6;
state = applyTerrainRoute(state, 'terrain_bridge', [{ x: 6, y: 7 }, { x: 12, y: 7 }]);
state = applyTerrainRoute(state, 'terrain_tunnel', [{ x: 25, y: 11 }, { x: 25, y: 17 }]);
const { grid } = state;
assert.equal(checkSite(grid, { x: 31, y: 31 }, 'apartment_high'), null);
assert.match(checkSite(grid, { x: 27, y: 30 }, 'house_small') ?? '', /坡度|高差/);
assert.match(checkSite(grid, { x: 28, y: 34 }, 'road') ?? '', /坡度|高差/);
assert.equal(checkSite(grid, { x: 22, y: 25 }, 'house_small'), '地块已占用');
assert.equal(checkSite(grid, { x: 22, y: 25 }, 'road'), null);

const city = createCityLayers();
city.sync(grid, 0);
const before = city.terrain.children[0];
assert.ok(before.getObjectByName('City ground') && before.getObjectByName('City water'));

// 建造镜头定位时应对准高台、桥面或隧道上方可见的山体。
close(focusLevel(grid, 31.7, 32.25), 8);
close(focusLevel(grid, 9, 7), 4);
close(focusLevel(grid, 25, 14), 6);
const oblique = (x: number, z: number, level: number) => {
  const aim = new THREE.Vector3(x, level * step, z);
  const origin = aim.clone().add(new THREE.Vector3(0, 4, 5));
  return new THREE.Raycaster(origin, aim.sub(origin).normalize());
};
assert.deepEqual(pickCityTile(oblique(31, 31, 8), city), { x: 31, y: 31 });
assert.deepEqual(pickCityTile(oblique(9, 7, 4), city), { x: 9, y: 7 });
assert.deepEqual(pickCityTile(oblique(25, 14, 6), city), { x: 25, y: 14 });
assert.deepEqual(pickCityTile(oblique(19, 5, 0), city), { x: 19, y: 5 });
assert.equal(pickCityTile(oblique(-3, -3, 0), city), null);

const edited = applyTerrainEdit(state, 'terrain_raise', [{ x: 31, y: 31 }]);
assert.ok(city.sync(edited.grid, 0));
assert.notEqual(city.terrain.children[0], before, '仅抬高地面也需刷新地形');
const ray = new THREE.Raycaster(new THREE.Vector3(31, 4, 31), new THREE.Vector3(0, -1, 0));
const land = city.terrain.getObjectByName('City ground')!;
close(ray.intersectObject(land)[0].point.y, 9 * step);
for (const [x, z] of [[30.5, 30.3], [30.5, 30.7], [31.25, 30.75], [27.9, 27.75]]) {
  ray.set(new THREE.Vector3(x, 4, z), new THREE.Vector3(0, -1, 0));
  close(ray.intersectObject(land)[0].point.y, cameraFloorLevel(edited.grid, x, z) * step);
}
assert.equal(city.sync(edited.grid.map(row => row.map(tile => ({ ...tile, traffic: 1 }))), 0), false);
console.log('✓ 3D 山地选址、镜头定位、可见坡面与桥面选格、地形刷新');

const up = roadPose({ tileX: 11, tileY: 13, direction: 'south', progress: 0.5 }, grid);
const down = roadPose({ tileX: 12, tileY: 13, direction: 'north', progress: 0.5 }, grid);
close(up.lift, 3.5 * 0.75 * step);
close(up.slope, 0.75 * step);
close(down.slope, -up.slope);
close(up.lift, down.lift);
const elevated = roadPose({ tileX: 11, tileY: 13, direction: 'south', progress: 0.5, level: 1 }, grid);
close(elevated.lift - up.lift, 0.354);
const bridge = roadPose({ tileX: 9, tileY: 7, direction: 'south', progress: 0.35 }, grid);
const tunnel = roadPose({ tileX: 25, tileY: 14, direction: 'west', progress: 0.35 }, grid);
close(bridge.lift, 4 * step);
close(tunnel.lift, 0);
const asphalt = city.roads.children.flatMap(group => group.children).filter(m => m.renderOrder === 2);
for (const x of [6.64, 6.95, 7, 7.12, 7.42]) {
  for (const z of [19.9, 20, 20.09]) {
    ray.set(new THREE.Vector3(x, 4, z), new THREE.Vector3(0, -1, 0));
    close(ray.intersectObjects(asphalt)[0].point.y, ray.intersectObject(land)[0].point.y + 0.006);
  }
}
for (const pose of [up, down, bridge, tunnel]) {
  ray.set(new THREE.Vector3(pose.x, 4, pose.z), new THREE.Vector3(0, -1, 0));
  const hits = ray.intersectObjects(asphalt);
  assert.ok(hits.length, '车辆不可驶离道路');
  close(hits[0].point.y, pose.lift + 0.006, 0.012);
}

const car: Car = {
  id: 1, tileX: 11, tileY: 13, direction: 'south', progress: 0, speed: 0.4,
  age: 0, maxAge: 100, color: '#ffffff', laneOffset: 0,
  parking: { phase: 'parking', lotKey: '10,11', slot: 0, progress: 0.5 },
  driver: { villaType: 'mansion', homeX: 10, homeY: 11, destX: 8, destY: 13, leg: 'inbound',
    purpose: 'home', arrived: true, path: [], pathIndex: 0 },
};
grid[11][10].building.type = 'mansion';
grid[11][10].heightLevel = 3;
const bay = villaDriveway(grid, 10, 11);
close(bay.lift, 3 * step);
close(trafficPose(car, grid).lift, (roadPose(car, grid).lift + bay.lift) / 2);
for (const layer of [city.terrain, city.roads, city.buildings]) disposeGroup(layer);
console.log('✓ 车辆随坡俯仰、桥隧与沥青路面一致、高架相对标高、院内车位衔接');
