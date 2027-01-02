import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { cameraFloorLevel } from '@/components/game/roam/camera';
import { createGroundCover } from '@/components/game/roam/groundCover';

const grid = createInitialGameState(32, '草坡', 'plain', 27).grid;
for (const row of grid) for (const tile of row) {
  tile.building.type = 'grass';
  tile.zone = 'none';
  tile.heightLevel = (tile.x % 5 + tile.y % 4) * .25;
}
grid[14][13].building.type = 'water';
grid[14][15].building.type = 'house_small';
grid[14][16].building.type = 'road';
grid[14][17].terrainWater = true;
grid[14][18].zone = 'residential';
grid[14][19].building.type = 'empty';

const cover = createGroundCover();
const camera = new THREE.PerspectiveCamera(54, 1.65, .005, 300);
camera.position.set(16, 3, 18);
camera.lookAt(16, 0, 14);
cover.sync(grid);
assert.ok(cover.update(camera, false));
assert.equal(cover.update(camera, false), false);
const meshes = cover.group.children.filter(child => child.name !== 'Meadow shade') as THREE.InstancedMesh[];
assert.equal(meshes.length, 3);
const shade = cover.group.getObjectByName('Meadow shade') as THREE.InstancedMesh;
assert.ok(shade.visible);
assert.equal(shade.instanceMatrix, meshes[0].instanceMatrix);
assert.equal(shade.count, meshes[0].count);
const count = () => meshes.reduce((n, m) => n + m.count, 0);
const desktop = count();
assert.ok(desktop > 500 && desktop <= 8800);
const positions = () => meshes.map(m => m.instanceMatrix.array.slice(0, 16 * m.count));
const before = positions();
let slope = false;
for (const mesh of meshes) {
  assert.ok(mesh.count > 0 && !mesh.castShadow && mesh.receiveShadow);
  assert.ok(mesh.geometry.index && mesh.geometry.index.count === 18);
  const map = (mesh.material as THREE.MeshLambertMaterial).map as THREE.DataTexture;
  assert.ok(map.generateMipmaps);
  const pixels = map.image.data;
  let opaque = 0;
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) opaque++;
  assert.ok(opaque > pixels.length / 50 && opaque < pixels.length / 8, '草叶贴图应保留足够透空的缝隙');
  const a = mesh.instanceMatrix.array;
  for (let i = 0; i < mesh.count; i++) {
    const x = a[i * 16 + 12], y = a[i * 16 + 13], z = a[i * 16 + 14];
    const tile = grid[Math.round(z)][Math.round(x)];
    assert.equal(tile.building.type, 'grass');
    assert.equal(tile.zone, 'none');
    for (const waterX of [13, 17]) assert.ok(Math.hypot(waterX - x, 14 - z) >= 1);
    assert.ok(Math.abs(y - cameraFloorLevel(grid, x, z) * TERRAIN_STEP_3D) < 1e-6);
    if (y > 0) slope = true;
  }
}
assert.ok(slope);
assert.ok(cover.update(camera, true));
assert.ok(count() > 0 && count() < desktop && count() <= 2640);
assert.ok(cover.update(camera, false));
assert.deepEqual(positions(), before, '恢复桌面视角后草丛位置与高度应保持稳定');
camera.position.y = 40;
assert.ok(cover.update(camera, false));
assert.equal(count(), 0);
assert.equal(shade.visible, false);
camera.position.y = 3;
assert.ok(cover.update(camera, false));
for (const row of grid) for (const tile of row) tile.zone = 'commercial';
cover.sync(grid);
assert.ok(cover.update(camera, false));
assert.equal(count(), 0, '编辑后的分区不保留草丛');
assert.equal(shade.count, 0);
console.log('✓ 近景草丛贴地、水岸与地块避让、远近切换、移动端预算、编辑刷新');
