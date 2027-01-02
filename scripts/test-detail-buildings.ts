// Bundle with esbuild in the same manner as test-city-view.ts. No DOM needed.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { selectSpriteSource } from '@/components/game/buildingSprite';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { detailKind } from '@/components/game/roam/detailBuildings';
import { createDetailGeometry } from '@/components/game/roam/detailGeometry';
import { buildingEntrance } from '@/components/game/entrances';
import { createBuildings, villaDriveway } from '@/components/game/roam/buildings';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import type { Building, BuildingType, Tile } from '@/types/game';

const size = 40;
const grid = createInitialGameState(size, '街景', 'plain', 27).grid;
const empty: Building = { ...grid[0][0].building, type: 'grass', constructionProgress: 100, abandoned: false, powered: true };
for (const row of grid) for (const tile of row) {
  tile.building = { ...empty };
  // Keep the near-building hysteresis assertion independent of trees that
  // enter the frustum as the camera moves. test-vegetation covers those.
  tile.zone = 'residential';
  tile.heightLevel = 0;
  tile.terrainWater = false;
}

for (const type of ['mansion', 'shop_small'] as const) {
  const b = { ...empty, type };
  let matches = 0;
  for (let x = 0; x < size; x++) for (let z = 0; z < size; z++) {
    const source = selectSpriteSource(type, b, x, z, getDefaultBuildingStylePack());
    const matched = source.variant?.row === 0 && source.variant?.col === 1;
    assert.equal(detailKind(b, x, z) !== undefined, matched);
    if (matched) matches++;
  }
  assert.ok(matches > 0 && matches < size * size / 4);
}
for (const attrs of [{ abandoned: true }, { constructionProgress: 99 }, { style: 'sprites4-china' }]) {
  for (const type of ['mansion', 'shop_small', 'pool_villa', 'finance_tower', 'corner_bistro', 'house_small'] as const) {
    assert.equal(detailKind({ ...empty, type, ...attrs }, 0, 0), undefined);
  }
}
assert.equal(detailKind({ ...empty, type: 'shop_medium' }, 4, 2), undefined);

function place(map: Tile[][], x: number, z: number, type: BuildingType, width = 1) {
  for (let v = 0; v < width; v++) for (let u = 0; u < width; u++) {
    map[z + v][x + u].building = { ...empty, type: u || v ? 'empty' : type };
  }
}
for (const [type, kind] of [['house_small', 'cottage'], ['corner_bistro', 'bistro']] as const) {
  const pack = getDefaultBuildingStylePack();
  const source = selectSpriteSource(type, { ...empty, type }, 5, 5, pack);
  if (type === 'house_small') {
    assert.equal(source.source, pack.src);
    assert.equal(pack.spriteOrder.indexOf(type), 3 * pack.cols + 3);
  } else {
    assert.ok(source.source.includes('sprites_red_water1'));
    assert.equal(source.variant?.row, 1);
    assert.equal(source.variant?.col, 0);
  }
  const map = structuredClone(grid);
  place(map, 5, 5, type);
  place(map, 5, 6, 'road');
  const building = map[5][5].building;
  assert.equal(detailKind(building, 5, 5), kind);
  const entrance = buildingEntrance(map, 5, 5)!;
  assert.equal(entrance.variant, kind);
  const material = new THREE.MeshBasicMaterial();
  for (const mirrored of [false, true]) for (const open of [false, true]) {
    const geometry = createDetailGeometry(kind, open, mirrored);
    const box = geometry.boundingBox!;
    const triangles = geometry.index!.count / 3;
    assert.ok(triangles > 500 && triangles < 3000, kind + ' 三角形数量超出近景预算 ' + triangles);
    assert.ok(box.min.x >= -.5 && box.max.x <= .5 && box.min.z >= -.5 && box.max.z <= .5);
    for (const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
    const mesh = new THREE.Mesh(geometry, material);
    for (const u of [-.027, 0, .027]) for (const y of [.04, .096, .126]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(u, y, .5), new THREE.Vector3(0, 0, -1), 0, .5 - entrance.v + .13);
      assert.equal(ray.intersectObject(mesh).length === 0, open, kind + ' 门廊、台阶和通道必须留空');
    }
    if (!mirrored) console.log('✓', kind, open ? '室内' : '外观', triangles, '三角形');
    geometry.dispose();
  }
  material.dispose();
}
place(grid, 4, 2, 'shop_small');
place(grid, 3, 2, 'road');
place(grid, 5, 4, 'pool_villa', 2);
place(grid, 7, 5, 'road');
place(grid, 2, 4, 'finance_tower', 2);
for (let x = 5; x <= 6; x++) for (let z = 4; z <= 5; z++) grid[z][x].heightLevel = 3;
const original = structuredClone(grid);
const city = createCityLayers();
assert.ok(city.sync(grid, 0));
const camera = new THREE.PerspectiveCamera(54, 1.65, .025, 300);
function aim(x: number, y: number, z: number, at: [number, number, number] = [4, .45, 4]) {
  camera.position.set(x, y, z);
  camera.lookAt(...at);
}
function details(kind: string): THREE.InstancedMesh<THREE.BufferGeometry> {
  const mesh = city.buildings.getObjectByName('Detail ' + kind);
  assert.ok(mesh instanceof THREE.InstancedMesh);
  return mesh;
}
function regionMatrices() {
  const result: Float32Array[] = [];
  city.buildings.traverse(node => {
    if (node instanceof THREE.InstancedMesh && !node.name.startsWith('Detail ')) result.push(new Float32Array(node.instanceMatrix.array));
  });
  return result;
}
const before = regionMatrices();
aim(4, 54, 16);
assert.equal(city.updateDetails(camera, false), false);
assert.equal(city.buildings.getObjectByName('Detail shop'), undefined, '远景不分配近景资源');
aim(4, 3, 9);
assert.ok(city.updateDetails(camera, false));
assert.equal(city.updateDetails(camera, false), false);
assert.ok(regionMatrices().some(values => values.includes(-10000)), '实体切换须剔除同址远景');
const matrix = new THREE.Matrix4(), bay = villaDriveway(grid, 5, 4);
for (const kind of ['shop', 'tower', 'villa']) {
  const mesh = details(kind);
  assert.equal(mesh.count, 1);
  assert.equal(mesh.geometry.getAttribute('electric').getX(0), 1);
  for (const value of Object.values(mesh.geometry.attributes)) {
    assert.ok(value.array.every(Number.isFinite));
  }
  const triangles = mesh.geometry.index!.count / 3;
  assert.ok(triangles > 500 && triangles < 3000, kind + ' 三角形数量超出近景预算');
  mesh.getMatrixAt(0, matrix);
  const local = mesh.geometry.boundingBox!;
  const half = kind === 'shop' ? .5 : 1;
  assert.ok(local.min.x >= -half && local.max.x <= half && local.min.z >= -half && local.max.z <= half);
  if (kind === 'villa') {
    assert.ok(Math.abs(matrix.elements[13] - 3 * TERRAIN_STEP_3D) < .00001);
    assert.equal(matrix.elements[8], 1, '右侧临街时庭院朝向车道');
    assert.ok(local.clone().applyMatrix4(matrix).max.x <= bay.x - .124, '院墙退出模拟停车位');
  }
  if (kind === 'shop') assert.equal(matrix.elements[8], -1, '左侧临街时店面朝向道路');
  console.log('✓', kind, triangles, '三角形');
}
assert.deepEqual(grid, original);
const shop = details('shop');
city.relight(1);
assert.equal(shop, details('shop'));
aim(4, .3, 12);
assert.equal(city.updateDetails(camera, false), false, '边界微动保留已显示细节');
assert.equal(shop.count, 1);
aim(4, 52, 16);
assert.ok(city.updateDetails(camera, false));
assert.equal(shop.count, 0);
assert.deepEqual(regionMatrices(), before, '远离时精确恢复原始实例');
aim(4, 3, 9);
assert.ok(city.updateDetails(camera, false));
assert.equal(shop, details('shop'), '重新接近时复用几何体和材质');
const dark = structuredClone(grid);
dark[2][4].building.powered = false;
assert.ok(city.sync(dark, 1));
assert.equal(shop.geometry.getAttribute('electric').getX(0), 0);
const edit = structuredClone(dark);
edit[2][4].building.abandoned = true;
assert.ok(city.sync(edit, 1));
assert.equal(shop.count, 0, '弃用时同帧移除近景');
const field = structuredClone(grid);
for (let z = 23; z < 39; z += 2) for (let x = 23; x < 39; x += 2) place(field, x, z, 'finance_tower', 2);
assert.ok(city.sync(field, 0));
aim(31, 5, 36, [31, 0, 30]);
assert.ok(city.updateDetails(camera, false));
assert.equal(details('tower').count, 14, '跨区共用桌面端预算');
assert.ok(city.updateDetails(camera, true));
assert.equal(details('tower').count, 5, '移动端预算');
const smaller = grid.slice(0, 12).map(row => row.slice(0, 12));
assert.ok(city.sync(smaller, 0));
assert.equal(details('tower').count, 0, '缩图不残留旧城市模型');
const region = createBuildings(smaller, 0);
assert.ok(region.children.length);
let disposed = 0;
shop.geometry.addEventListener('dispose', () => disposed++);
for (const group of [region, city.terrain, city.roads, city.buildings]) disposeGroup(group);
assert.equal(disposed, 1);
console.log('✓ 图集对应、道路朝向、车位净空、地形标高、昼夜供电、跨区预算、切换和释放');
