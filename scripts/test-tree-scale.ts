import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createBuildings } from '@/components/game/roam/buildings';
import { cameraFloorLevel } from '@/components/game/roam/camera';
import { createEditorPicker } from '@/components/game/roam/editorPicking';
import { pickCityTile } from '@/components/game/roam/scene';
import { type Species, speciesTable } from '@/components/game/roam/trees/species';
import { treePreview, treeSite, type TreeSite } from '@/components/game/roam/vegetation';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';

// Representative height and horizontal span, measured in metres above the roots.
const targets: Record<Species, [number, number]> = {
  tree_oak: [14,13], tree_birch: [12,5], tree_elm: [14,11], tree_willow: [11,11.5],
  tree_linden: [12,8], tree_camphor: [11,9], tree_cluster: [5.2,4.6], tree_fruit: [4.5,4.2],
  tree_cherry: [7.5,7.6], tree_magnolia: [8.3,6], tree_dogwood: [5.7,5.6],
  tree_jacaranda: [10.5,9.7], tree_wisteria: [4.2,4.6], tree_frangipani: [5,4.5],
  tree_palm: [11,6.2], tree_coconut: [13.5,7.6], tree_banana: [4.4,4], tree_bamboo: [8,5.5],
  tree_pine: [14,7.2], tree_spruce: [12,6.3], tree_fir: [13,6.2], tree_cedar: [16,10], tree_redwood: [37,12.6],
};
for (const [type, [height, crown]] of Object.entries(targets)) {
  for (const close of [true, false]) {
    const tree = treePreview(type, close);
    const box = new THREE.Box3().setFromObject(tree);
    const size = box.getSize(new THREE.Vector3()).multiplyScalar(20);
    assert.ok(box.min.y < 0 && Math.abs(box.max.y * 20 - height) < .001, type + ' 地上高度');
    assert.ok(Math.abs(Math.max(size.x, size.z) - crown) < .001, type + ' 冠幅');
    tree.material.map!.dispose();
    tree.material.dispose();
    tree.geometry.dispose();
    tree.dispose();
  }
}
assert.equal(treeSite(0,0,0,.27,.15,'tree_pine').height,.27,'保留高地自生树的指定高度');
console.log('✓ 23 种树木的真实米制高度和冠幅、图鉴与两档几何一致');

const land = createInitialGameState(38, '种植间距', 'plain', 27).grid;
for (const row of land) for (const tile of row) {
  Object.assign(tile, { zone: 'residential', terrainWater: false, heightLevel: 0 });
  Object.assign(tile.building, { type: 'grass', constructionProgress: 100, abandoned: false });
}
const city = createCityLayers();
function sync(grid: typeof land, species: Species) {
  city.sync(grid,0);
  const trees: THREE.Matrix4[] = [];
  city.buildings.traverse(o => {
    if (!(o instanceof THREE.InstancedMesh) || o.name !== 'Trees ' + species) return;
    for (let i=0; i<o.count; i++) {
      const m = new THREE.Matrix4();
      o.getMatrixAt(i,m);
      const [x,y,z] = m.elements.slice(12,15);
      assert.equal(grid[Math.round(z)][Math.round(x)].building.type, species, '补树留在原地块内');
      assert.ok(Math.abs(y - cameraFloorLevel(grid,x,z)*TERRAIN_STEP_3D) < .00001,'逐株贴合坡面');
      const scale = new THREE.Vector3().setFromMatrixScale(m);
      const { heightM, crownM } = speciesTable[species];
      const age = scale.y * 20 / heightM;
      assert.ok(age >= .85 && age <= 1.15 && Math.abs(scale.x * 20 / (crownM * age) - 1) <= .04001);
      trees.push(m);
    }
  });
  return trees.sort((a,b) => a.elements[14]-b.elements[14] || a.elements[12]-b.elements[12]);
}
const single = structuredClone(land);
single[31][31].building.type = 'tree_fruit';
const first = sync(single,'tree_fruit');
assert.equal(first.length,1);
const patch = structuredClone(single);
for (const z of [31,32]) for (const x of [31,32]) {
  patch[z][x].building.type = 'tree_fruit';
  patch[z][x].heightLevel = x-31 + (z-31)*2;
}
const block = sync(patch,'tree_fruit');
assert.equal(block.length,16,'跨四个分区的两行两列果树含边缘与内部补植');
assert.deepEqual(block[0],first[0]);
for (const [i,m] of block.entries()) {
  assert.ok(Math.abs(m.elements[12] - 31 - (i%4)/3) < 1e-5);
  assert.ok(Math.abs(m.elements[14] - 31 - Math.floor(i/4)/3) < 1e-5);
}
const notch = structuredClone(patch);
notch[32][32].building.type = 'water';
assert.equal(sync(notch,'tree_fruit').length,7,'缺角或水岸不填充内部');
assert.deepEqual(sync(single,'tree_fruit'),first,'删除后恢复原株');
assert.deepEqual(sync(patch,'tree_fruit'),block,'重建后树高、冠幅、朝向均不变');

const avenue = structuredClone(land);
for (let x=30;x<=33;x++) avenue[9][x].building.type = 'tree_oak';
const row = sync(avenue,'tree_oak');
assert.equal(row.length,7);
for (let i=1;i<row.length;i++) {
  const spacing = (row[i].elements[12]-row[i-1].elements[12])*20;
  assert.ok(spacing > 9.8 && spacing < 10.2);
}
// The extra oak at x=31.495 has branches over x=32. Click through both scene
// pickers, then repeat with the ground brush and after switching to near detail.
const picker = createEditorPicker(city);
const camera = new THREE.PerspectiveCamera(60,1,.005,300);
camera.position.set(31.5,2,9.001);
camera.lookAt(31.5,0,9);
for (const close of [false,true]) {
  if (close) city.updateDetails(camera,false);
  const ray = new THREE.Raycaster(new THREE.Vector3(31.55,4,9),new THREE.Vector3(0,-1,0));
  const owner = {x:31, y:9};
  assert.deepEqual(pickCityTile(ray,city),owner);
  const hit = picker(ray);
  assert.ok(hit && hit.x === owner.x && hit.y === owner.y && hit.point.x > 31.5);
  assert.equal(picker(ray,true)?.x,32);
}
for (const group of [city.buildings,city.roads,city.terrain]) disposeGroup(group);
console.log('✓ 单株、成行、成片、坡地、水岸、跨区移除和远近树冠拾取');

const verge = structuredClone(land);
for (let x=0;x<verge.length;x++) {
  verge[10][x].building.type = 'road';
  if (x > 0 && x < verge.length-1) verge[9][x].zone = 'none';
}
function streetTrees() {
  const sites: TreeSite[] = [];
  disposeGroup(createBuildings(verge,0,undefined,undefined,undefined,sites));
  return sites.filter(t => t.z === 9.38);
}
const planted = streetTrees();
assert.ok(planted.length >= 2 && planted.length % 2 === 0);
for (let i=0;i<planted.length;i+=2) {
  const a = planted[i], b = planted[i+1];
  assert.equal(a.species,b.species);
  assert.equal(Math.abs(a.x-b.x)*20,10);
  assert.ok(a.height >= .27 && a.height < .36);
}
const corner = Math.round(planted[0].x);
verge[9][corner+1].building.type = 'water';
assert.equal(streetTrees().filter(t => Math.round(t.x) === corner).length,1,'临水路缘保留单株');
console.log('✓ 直线路缘成对种植，自动避开水岸');
