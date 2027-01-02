// Geometry regressions for the surface actually rendered and picked in 3D.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { WATER_LEVEL } from '@/components/game/roam/riverBank';

const size = 28;
const grid = createInitialGameState(size, '水岸', 'plain', 27).grid;
for (const row of grid) for (const tile of row) {
  const { x, y } = tile;
  const lake = x >= 3 && x <= 11 && y >= 3 && y <= 23 && !(x === 7 && y === 12);
  const stream = x >= 16 && x <= 24 && y === 9 + Math.abs(x - 20);
  tile.building.type = lake || stream || (x === 20 && y === 21) ? 'water' : 'grass';
  tile.terrainWater = false;
  tile.heightLevel = 0;
  tile.zone = 'none';
}
const city = createCityLayers();
city.sync(grid, 0);
const ground = city.terrain.getObjectByName('City ground') as THREE.Mesh;
const water = city.terrain.getObjectByName('City water') as THREE.Mesh;
const reeds = city.terrain.getObjectByName('Bank reeds') as THREE.InstancedMesh;
const blades = city.terrain.getObjectByName('Meadow grass') as THREE.InstancedMesh;
assert.ok(reeds.count && blades);
const { position, bankDepth } = water.geometry.attributes;
assert.equal(bankDepth.count, position.count);
assert.ok(bankDepth.array.every(Number.isFinite));
for (let i = 0; i < position.count; i++) assert.ok(Math.abs(position.getY(i) - WATER_LEVEL) < 1e-6);
const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
function surface(x: number, z: number) {
  ray.ray.origin.set(x, 5, z);
  return ray.intersectObjects([ground, water], false)[0]?.object;
}
assert.equal(surface(7, 12), ground, '单格小岛仍然露出水面');
assert.equal(surface(20, 21), water, '保留单格池塘');
assert.equal(surface(20.8, 21), ground);
for (let x = 16; x <= 24; x += .25) {
  assert.equal(surface(x, 9 + Math.abs(x - 20)), water, '两种对角线的窄河都应连通');
}

// Check consistent winding and exactly two incident faces on each internal
// edge, including transitions from the dense bank to ordinary terrain.
const geo = ground.geometry, pos = geo.attributes.position, indices = geo.index!.array;
const edges = new Map<number, number>();
const inside = (i: number) => pos.getX(i) >= 0 && pos.getZ(i) >= 0 && pos.getX(i) < size && pos.getZ(i) < size;
const crossings: number[] = [];
for (let i = 0; i < indices.length; i += 3) {
  const a = indices[i], b = indices[i+1], c = indices[i+2];
  if (!inside(a) && !inside(b) && !inside(c)) continue;
  const up = (pos.getZ(b) - pos.getZ(a)) * (pos.getX(c) - pos.getX(a))
    - (pos.getX(b) - pos.getX(a)) * (pos.getZ(c) - pos.getZ(a));
  assert.ok(up > 0, '地表三角形必须朝上');
  for (const [p,q] of [[a,b], [b,c], [c,a]]) {
    if (!inside(p) || !inside(q)) continue;
    const key = Math.min(p,q) * pos.count + Math.max(p,q);
    edges.set(key, (edges.get(key) ?? 0) + 1);
    if (pos.getX(p) < 11 || pos.getX(p) > 12 || pos.getZ(p) < 5 || pos.getZ(p) > 21) continue;
    const low = pos.getY(p), high = pos.getY(q);
    if (low <= WATER_LEVEL && high > WATER_LEVEL) {
      crossings.push(THREE.MathUtils.lerp(pos.getX(p), pos.getX(q), (WATER_LEVEL - low)/(high - low)));
    }
  }
}
assert.ok([...edges.values()].every(count => count === 2), '水岸加密处不允许裂缝或重叠面');
assert.ok(crossings.length >= 100 && Math.max(...crossings) - Math.min(...crossings) > .12,
  '沿长直水岸应有连续、细分的弯曲');
const initial = reeds.instanceMatrix.array.slice();
const paving = structuredClone(grid);
for (let z = 3; z <= 23; z++) paving[z][12].building.type = 'road';
city.sync(paving, 0);
assert.equal(city.terrain.getObjectByName('City ground'), ground);
assert.ok(reeds.instanceMatrix.array.some((value, i) => i % 16 === 13 && value < -100), '新路应清除路缘芦苇');
city.sync(grid, 0);
assert.deepEqual(reeds.instanceMatrix.array, initial, '拆路后原位恢复');
const drained = structuredClone(grid);
for (const row of drained) for (const tile of row) tile.building.type = 'grass';
city.sync(drained, 0);
assert.equal(city.terrain.getObjectByName('City water'), undefined);
assert.equal(city.terrain.getObjectByName('Bank reeds'), undefined);
assert.equal(city.terrain.getObjectByName('Meadow grass'), blades, '修改岸线后复用草丛批次');
for (const layer of [city.terrain, city.roads, city.buildings]) disposeGroup(layer);
console.log('✓ 河湖岸线细分、接缝、对角河道、单格水陆、铺路避让与填湖刷新');
