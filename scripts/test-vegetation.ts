import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { distantPineGeometry, footpathCells, plantTrees, treeSite } from '@/components/game/roam/vegetation';
import { leafMap } from '@/components/game/roam/trees/leaves';
import { speciesTable, type Species } from '@/components/game/roam/trees/species';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { buildingEntrance } from '@/components/game/entrances';
import './test-ground-cover';
import './test-garden-scale';
import './test-tree-details';
import './test-tree-scale';
import './test-orchard-scale';

const land = createInitialGameState(42, '街树', 'plain', 27).grid;
const pine = distantPineGeometry();
pine.computeBoundingBox();
assert.ok(pine.index && pine.index.count <= 60, '远山树每棵不超过 20 个三角形');
assert.equal(pine.attributes.color.count, pine.attributes.position.count);
assert.ok(pine.boundingBox!.min.y >= -.5 && pine.boundingBox!.min.y < -.44);
assert.equal(pine.boundingBox!.max.y, .5);
pine.dispose();
for (const row of land) for (const tile of row) {
  tile.building = { ...tile.building, type: 'grass', constructionProgress: 100, abandoned: false, powered: true };
  tile.zone = 'residential';
  tile.heightLevel = 0;
  tile.terrainWater = false;
}
const grid = structuredClone(land);
const types = getDecorToolsByCategory('nature').filter((type): type is Species => type.startsWith('tree_'));
assert.equal(types.length, 23);
assert.deepEqual([...types].sort(), Object.keys(speciesTable).sort());
// Any five-by-five patch includes all species, even across a region seam.
for (let x = 26; x <= 38; x++) for (let z = 24; z <= 36; z++) {
  grid[z][x].building.type = types[(x - 26 + 5 * (z - 24)) % types.length];
  grid[z][x].heightLevel = 2;
}
const city = createCityLayers();
const camera = new THREE.PerspectiveCamera(83, 1.65, .005, 300);
function trees(close: boolean) {
  const found: THREE.InstancedMesh[] = [];
  city.buildings.traverse(o => {
    if (o instanceof THREE.InstancedMesh && o.name.startsWith(close ? 'Detail tree ' : 'Trees ')) found.push(o);
  });
  return found;
}
const nearCount = () => trees(true).reduce((n, mesh) => n + mesh.count, 0);
function originals() {
  const values: number[][] = [];
  for (const mesh of trees(false)) for (let i = 0; i < mesh.count; i++) {
    values.push([...mesh.instanceMatrix.array.slice(16*i,16*i+16)]);
  }
  return values;
}
function validate(mesh: THREE.InstancedMesh, max: number) {
  const { geometry, name } = mesh;
  const { attributes, index } = geometry;
  assert.ok(index && index.count > 0 && index.count % 3 === 0 && index.count / 3 <= max, name + ' 三角形预算');
  assert.ok(index.array.every(i => i < attributes.position.count), name);
  for (const attr of Object.values(attributes)) {
    assert.equal(attr.count, attributes.position.count, name);
    assert.ok(attr.array.every(Number.isFinite), name);
  }
  assert.ok(attributes.uv.array.every(v => v >= 0 && v <= 1), name);
  assert.ok(attributes.color.array.every(v => v >= 0), name);
  assert.ok(attributes.bark.array.includes(1), name);
  assert.ok(attributes.bark.array.includes(0) || attributes.bark.array.includes(2), name);
  assert.ok(geometry.boundingBox!.min.y < 0 && geometry.boundingBox!.max.y > .9);
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite), name);
  assert.ok(mesh.instanceColor!.array.every(v => v >= 0 && v <= 1), name);
  const mat = mesh.material;
  assert.ok(mat instanceof THREE.MeshLambertMaterial && mat.map instanceof THREE.DataTexture);
  assert.ok(mat.alphaTest > 0 && !mat.transparent && mat.map.generateMipmaps);
  return mat.map;
}
assert.ok(city.sync(grid, 0));
const initial = originals();
assert.equal(initial.length, 169);
const farMeshes = new Map<string, { mesh: THREE.InstancedMesh; map: THREE.DataTexture }>();
for (const mesh of trees(false)) {
  const map = validate(mesh, 100);
  const previous = farMeshes.get(mesh.name);
  if (previous) {
    assert.equal(map.source, previous.map.source);
    assert.notEqual(mesh.geometry, previous.mesh.geometry, '分区独立释放几何');
    continue;
  }
  farMeshes.set(mesh.name, { mesh, map });
  const { data, width, height } = map.image;
  let opacity = 0;
  for (let i = 3; i < data.length; i += 4) opacity += data[i];
  const coverage = opacity / (width * height * 255);
  const material = mesh.material as THREE.MeshLambertMaterial;
  assert.ok(coverage > material.alphaTest && coverage < .6, '最远一层纹理仍能通过透明度测试，近景保留叶片空隙');
}
camera.position.set(32,40,37);
camera.lookAt(32,0,31);
city.updateDetails(camera,false);
assert.equal(trees(true).length,0);
camera.position.set(32,3.3,32.01);
camera.lookAt(32,.42,32);
assert.ok(city.updateDetails(camera,false));
assert.equal(nearCount(),36);
assert.equal(city.updateDetails(camera,false),false);
assert.equal(trees(true).length,types.length);
assert.equal(originals().filter(a => a[13] === -10000).length,36);
const nearMeshes = new Map(trees(true).map(mesh => [mesh.name, mesh]));
const shapes = new Set<string>();
for (const [i, type] of types.entries()) {
  const site = treeSite(0, 0, 0, 1, i / types.length, type);
  assert.equal(site.species, type);
  assert.ok(site.yaw >= 0 && site.yaw < 2 * Math.PI && site.height > 0 && site.width > 0, type);
  assert.equal(site.color, speciesTable[type].color);
  const far = farMeshes.get('Trees ' + type);
  const near = nearMeshes.get('Detail tree ' + type);
  assert.ok(far && near && near.count > 0, type);
  const leaf = leafMap(speciesTable[type].leaf), detail = validate(near, 950);
  assert.equal(far.map.source, leaf.source, type);
  assert.notEqual(detail, far.map);
  assert.equal(detail.source, far.map.source, '近景和远景共用叶片像素，分区材质独立释放');
  leaf.dispose();
  for (const mesh of [far.mesh, near]) {
    const shape = mesh.geometry.attributes.position.array.join(',');
    assert.ok(!shapes.has(shape), mesh.name + ' 与其他模型共用了相同的顶点布局');
    shapes.add(shape);
  }
  const tint = new THREE.Color();
  for (let j = 0; j < near.count; j++) {
    const m: number[] = [...near.instanceMatrix.array.slice(16*j, 16*j+16)];
    assert.equal(grid[m[14]][m[12]].building.type, type);
    assert.ok(Math.abs(m[13] - 2 * TERRAIN_STEP_3D) < 1e-6);
    assert.deepEqual(m, initial.find(v => v[12] === m[12] && v[14] === m[14]), type + ' 切换远近后位置、朝向与尺寸不变');
    near.getColorAt(j, tint);
    assert.equal(tint.getHex(), site.color, type);
  }
}
console.log('✓ 23 种景观树的 46 套几何、叶片贴图、分组和三角形预算');
assert.ok(city.updateDetails(camera,true));
assert.equal(nearCount(),14);
assert.equal(originals().filter(a => a[13] === -10000).length,14);
const prototypes = trees(true);
camera.position.y = 25;
city.updateDetails(camera,false);
assert.equal(nearCount(),0);
assert.deepEqual(originals(), initial);
camera.position.y = 3.3;
city.updateDetails(camera,false);
assert.equal(nearCount(),36);
assert.ok(trees(true).every((mesh,i) => mesh === prototypes[i]), '多次切换复用全部树种的近景原型');
const edit = structuredClone(grid);
edit[35][32].building.type = 'grass';
city.sync(edit,0);
assert.equal(originals().length, 168);
for (const mesh of trees(true)) for (let i = 0; i < mesh.count; i++) {
  assert.ok(mesh.instanceMatrix.array[i*16+12] !== 32 || mesh.instanceMatrix.array[i*16+14] !== 35);
}
city.sync(land.slice(0,12).map(row => row.slice(0,12)),0);
assert.equal(nearCount(),0);
assert.equal(originals().length,0);
console.log('✓ 分区植被预算、切换、复用、标高、移除和缩图');

const alley = structuredClone(land);
alley[8][30].building.type = 'house_small';
alley[8][31].building.type = 'tree';
alley[8][32].zone = alley[8][33].zone = 'none';
alley[8][34].building.type = 'road';
assert.ok(buildingEntrance(alley, 30, 8));
const cells = footpathCells(alley,{ x:32, y:0, size:32 });
for (let x = 31; x <= 33; x++) assert.ok(cells.has(8*alley.length+x));
city.sync(alley,0);
assert.equal(originals().length,1,'门外小路保留手动种植的树并排除自动生成的树');
const trunk = originals()[0];
assert.ok(trunk[12] > 31.2 && trunk[14] > 8.2);
camera.position.set(trunk[12], .32, trunk[14]);
camera.lookAt(31,.32,7);
assert.ok(city.updateDetails(camera,false));
assert.equal(nearCount(),0);
assert.equal(originals()[0][13],-10000);
camera.position.set(31, .45, 10);
camera.lookAt(31,.22,8);
assert.ok(city.updateDetails(camera,false));
assert.equal(nearCount(),1);
const patch = new THREE.Group();
plantTrees(patch,[treeSite(1,1,0,.4,.42,'tree_cherry')]);
const cherry = patch.children[0] as THREE.InstancedMesh;
assert.equal(cherry.instanceColor!.getX(0), Math.fround(new THREE.Color(0xe6a8b0).r));
// A raw Three.js intersection includes all corners of every leaf plane.
const ray = new THREE.Raycaster(new THREE.Vector3(1,.06,2), new THREE.Vector3(0,0,-1));
assert.ok(ray.intersectObject(cherry).length, '树干可选中');
let holes = 0, leaves = 0;
for (let i = -20; i <= 20; i++) {
  ray.ray.origin.set(1+i*.008, .29, 2);
  const raw: THREE.Intersection[] = [];
  THREE.InstancedMesh.prototype.raycast.call(cherry, ray, raw);
  const hits = ray.intersectObject(cherry);
  holes += raw.length - hits.length;
  leaves += hits.length;
}
assert.ok(holes > 0 && leaves > 0, '点击可穿透叶片间隙，保留枝叶和树干的命中');
let disposed = 0;
for (const mesh of prototypes) mesh.geometry.addEventListener('dispose',() => disposed++);
for (const layer of [patch,city.terrain,city.roads,city.buildings]) disposeGroup(layer);
assert.equal(disposed,types.length);
console.log('✓ 跨区步道避让、镜头穿林时剔除、花色和资源释放');

// A close garden must replace its overview shapes as a unit. In particular,
// a clipped shrub must never leave a separate wild tree behind.
const gardens = getDecorToolsByCategory('nature').filter(type => !type.startsWith('tree_'));
assert.equal(gardens.length, 10);
const flowerGrid = structuredClone(land);
gardens.forEach((type, i) => { flowerGrid[10 + Math.floor(i / 5)][8 + i % 5].building.type = type; });
const gardenCity = createCityLayers();
gardenCity.sync(flowerGrid, 0);
const shells: THREE.InstancedMesh[] = [];
gardenCity.buildings.traverse(o => {
  if (o instanceof THREE.InstancedMesh) {
    assert.ok(!o.name.startsWith('Trees '));
    shells.push(o);
  }
});
const shellY = () => shells.flatMap(mesh => [...mesh.instanceMatrix.array].filter((_, i) => i % 16 === 13));
const overview = shellY();
assert.ok(overview.length >= gardens.length && overview.every(h => h > 0));
for (const y of [4, 15, 40]) {
  camera.position.set(10,y,10.51);
  camera.lookAt(10,0,10.5);
  for (let frame=0; frame<gardens.length; frame++) gardenCity.updateDetails(camera,false);
  if (y === 40) {
    assert.deepEqual(shellY(), overview);
    continue;
  }
  assert.ok(shellY().every(h => h === -10000));
  for (const type of gardens) {
    const mesh = gardenCity.buildings.getObjectByName('Detail garden:' + type + (y === 15 ? ' medium' : ''));
    assert.ok(mesh instanceof THREE.InstancedMesh && mesh.visible && mesh.count === 1, type);
    assert.ok(mesh.geometry.index!.count / 3 <= (y === 15 ? 1100 : 3100), type);
  }
}
for (const layer of [gardenCity.terrain,gardenCity.roads,gardenCity.buildings]) disposeGroup(layer);
console.log('✓ 10 种园艺绿化近中远三档切换、整组隐藏和复原');
