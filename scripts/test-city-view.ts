// 在 Node 中验证镜头投影与场景数据，不依赖浏览器或 WebGL 上下文。
import assert from 'node:assert/strict';
import './test-city-assets';
import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { DECOR_DEFINITIONS } from '@/games/isocity/types/decorations';
import { getGroundMaterial } from '@/components/game/groundMaterials';
import { getDarkness } from '@/components/game/lightingSystem';
import { buildStraightPath, snapTrackEnd, surfaceTrackType, trackPreview } from '@/components/game/trackDrag';
import { createBridgesOnPath, createInitialGameState, placeBuilding } from '@/lib/simulation';
import { cityFocus } from '@/components/game/roam/camera';
import { createBuildings, updateBuildingLights } from '@/components/game/roam/buildings';
import { createGround, createRoads, updateLandscapeLights } from '@/components/game/roam/landscape';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { checkSite } from '@/components/game/roam/site';

type Point = { x: number; y: number };
function close(actual: Point, expected: Point) {
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y) < 1e-8,
    `坐标偏差过大，预期 (${expected.x}, ${expected.y})，实际 (${actual.x}, ${actual.y})`);
}

// 即使是极速档，晨昏也不能在少量时钟更新内骤亮或骤暗。
assert.equal(getDarkness(12), 0);
assert.equal(getDarkness(22), 1);
assert.equal(getDarkness(23.75), getDarkness(0));
for (let hour = 0; hour < 24; hour += 0.25) {
  const delta = getDarkness(hour + 0.25) - getDarkness(hour);
  assert.ok(Math.abs(delta) <= 0.1, `${hour} 时的亮度突变过大`);
  assert.ok(hour < 12 ? delta <= 0 : delta >= 0, `${hour} 时的光照方向反转`);
}
console.log('✓ 晨昏渐变连续，午夜亮度稳定');

// 固定的小城覆盖住宅、停电商铺、道路、铁路拐角、临水码头与多格占位。
const grid = Array.from({ length: 10 }, (_, y) => Array.from({ length: 10 }, (_, x): Tile => ({
  x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
  building: {
    type: x > 7 ? 'water' : y === 4 ? 'road' : 'grass',
    level: 2, population: 0, jobs: 0, powered: true, watered: true,
    onFire: false, fireProgress: 0, age: 10, constructionProgress: 100, abandoned: false,
  },
})));
function place(x: number, y: number, type: Tile['building']['type'], size = 1, target = grid) {
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
    target[y + dy][x + dx].building.type = dx || dy ? 'empty' : type;
  }
}

// 从右岸反向快速划过三格水面。检查漏掉中间移动事件、锁轴和两岸落点。
let riverCity = createInitialGameState(32);
const river = riverCity.grid;
for (let x = 1; x <= 7; x++) place(x, 2, x >= 3 && x <= 5 ? 'water' : 'grass', 1, river);
const bank = { x: 7, y: 2 };
assert.equal(surfaceTrackType('road'), 'road');
assert.equal(surfaceTrackType('select'), null);
const moving = snapTrackEnd(bank, { x: 4, y: 2 }, null);
assert.equal(moving.axis, 'h');
const release = snapTrackEnd(bank, { x: 1, y: 3 }, moving.axis);
const crossing = buildStraightPath(bank, release.end, release.axis);
assert.deepEqual(crossing, [7, 6, 5, 4, 3, 2, 1].map(x => ({ x, y: 2 })));
assert.deepEqual(trackPreview(river, crossing, 'road'),
  ['land', 'land', 'valid', 'valid', 'valid', 'land', 'land']);
assert.equal(trackPreview(river, crossing.slice(0, 5), 'road')[4], 'invalid', '未触及对岸时不应预告架桥');
assert.equal(trackPreview(river, crossing, 'bike_lane')[3], 'invalid');
for (const { x, y } of crossing) {
  if (river[y][x].building.type !== 'water') riverCity = placeBuilding(riverCity, x, y, 'road', null);
}
const linked = createBridgesOnPath(riverCity, crossing, 'road');
assert.deepEqual(crossing.map(({ x, y }) => linked.grid[y][x].building.type),
  ['road', 'road', 'bridge', 'bridge', 'bridge', 'road', 'road']);
assert.equal(linked.grid[2][4].building.bridgeType, 'large');
console.log('✓ 反向拖动连续铺路，跨河预览和大桥落点一致');

// 绿化评分不能决定地面：同为绿化的树、池塘、喷泉和木栈道需要不同材质。
const plants = DECOR_DEFINITIONS.filter(item => item.category === 'nature');
const samples = [
  ...plants.map(item => [item.type, 'planting'] as const),
  ['tree', 'planting'], ['bench_park', 'furniture'], ['lamp_vintage', 'furniture'],
  ['community_plot', 'grass'], ['pond_koi', 'soil'], ['boardwalk_wood', 'wood'],
  ['beach_umbrella', 'sand'], ['food_coffee', 'paving'], ['ev_charger', 'concrete'],
  ['house_small', 'garden'], ['shop_small', 'paving'],
] as const;
for (const [type, material] of samples) {
  assert.equal(getGroundMaterial(type), material, type);
}

close(cityFocus(grid), { x: 3, y: 4 });
close(cityFocus([[grid[0][0], grid[0][1]], [grid[1][0], grid[1][1]]]), { x: 0.5, y: 0.5 });
place(1, 2, 'apartment_high', 2);
place(3, 5, 'shop_small');
grid[5][3].building.powered = false;
place(5, 5, 'tree');
place(6, 2, 'marina_docks_small', 2);
place(1, 7, 'rail');
place(2, 7, 'rail');
place(2, 8, 'rail');

const original = structuredClone(grid);
assert.equal(checkSite(grid, { x: 4, y: 1 }, 'apartment_high'), null);
assert.equal(checkSite(grid, { x: 4, y: 9 }, 'apartment_high'), '超出城市边界');
assert.equal(checkSite(grid, { x: 7, y: 0 }, 'apartment_high'), '请选择陆地');
assert.equal(checkSite(grid, { x: 0, y: 1 }, 'apartment_high'), '地块已占用');
assert.equal(checkSite(grid, { x: 2, y: 3 }, 'road'), '地块已占用');
assert.equal(checkSite(grid, { x: 5, y: 5 }, 'tree'), '地块已占用');
console.log('✓ 3D 选址校验通过，包括多格占地、水域和边界');
const ground = createGround(grid);
const roads = createRoads(grid, 0);
const buildings = createBuildings(grid, 0);
const waterOnly = { x: 8, y: 0, size: 2 };
assert.equal(createBuildings(grid, 0, waterOnly).children.length, 0, '局部建模不应生成区域外的建筑');
assert.equal(createRoads(grid, 0, waterOnly).children.length, 0, '局部建模不应生成区域外的道路');
const walls = buildings.getObjectByName('wall');
assert.ok(walls instanceof THREE.InstancedMesh);
const facades: THREE.InstancedBufferAttribute = walls.geometry.getAttribute('facadeCode');
assert.equal(facades.count, walls.count);
assert.ok(facades.array.some(code => code > 0) && facades.array.some(code => code < 0),
  '立面应区分通电住宅和停电商铺');
assert.ok(buildings.getObjectByName('sail') instanceof THREE.InstancedMesh, '码头缺少帆船');
for (const layer of [ground, roads, buildings]) {
  let meshes = 0;
  layer.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    meshes++;
    const geometry: THREE.BufferGeometry = node.geometry;
    const vertices = geometry.getAttribute('position').count;
    assert.ok(vertices > 0);
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      assert.ok(attribute.array.every(Number.isFinite), `${node.name} 的 ${name} 含非法数值`);
    }
    if (geometry.index) assert.ok(geometry.index.array.every(i => i >= 0 && i < vertices));
    if (node instanceof THREE.InstancedMesh) {
      assert.ok(node.count > 0 && node.count <= node.instanceMatrix.count);
      assert.ok(node.instanceMatrix.array.every(Number.isFinite));
      if (node.instanceColor) assert.ok(node.instanceColor.array.every(Number.isFinite));
    }
  });
  assert.ok(meshes > 0, '图层缺少网格');
}

function checkLights(group: THREE.Group, update: (layer: THREE.Group, night: number) => void) {
  const children = [...group.children];
  const lamp = children.find(node => node instanceof THREE.Mesh &&
    node.material instanceof THREE.MeshLambertMaterial && node.material.emissive.getHex() !== 0);
  assert.ok(lamp instanceof THREE.Mesh && lamp.material instanceof THREE.MeshLambertMaterial, '缺少灯光材质');
  const material = lamp.material;
  assert.equal(material.emissiveIntensity, 0);
  update(group, 0.5);
  const dusk = material.emissiveIntensity;
  update(group, 1);
  assert.ok(dusk > 0 && material.emissiveIntensity > dusk);
  update(group, 0);
  assert.equal(material.emissiveIntensity, 0);
  assert.equal(group.children.length, children.length);
  children.forEach((node, i) => assert.equal(group.children[i], node));
  assert.equal(lamp.material, material);
}
checkLights(roads, updateLandscapeLights);
checkLights(buildings, updateBuildingLights);
assert.deepEqual(grid, original);
console.log('✓ 地表、道路和建筑网格有效，昼夜切换复用模型且未修改城市数据');

// 让游乐场入口跨过区域边界，右下角另放一座不会受局部编辑影响的灯塔。
const town = Array.from({ length: 68 }, (_, y) => Array.from({ length: 68 }, (_, x): Tile => ({
  ...grid[0][0], x, y, building: { ...grid[0][0].building },
})));
town[60][60].building.type = 'lighthouse';
town[8][28].building.type = 'roller_coaster_small';
for (let y = 8; y < 12; y++) for (let x = 28; x < 32; x++) {
  if (x !== 28 || y !== 8) town[y][x].building.type = 'empty';
}
town[8][33].building.type = town[8][34].building.type = 'road';
town[14][31].building.type = 'rail';
town[31][6].building.type = 'fence_iron';
town[18][30].building.type = 'marina_docks_small';
town[18][30].building.powered = false;
town[18][31].building.type = town[19][30].building.type = town[19][31].building.type = 'empty';
town[18][32].building.type = 'water';
const city = createCityLayers();
assert.ok(city.sync(town, 0));
const lamp = city.buildings.getObjectByName('lamp');
assert.ok(lamp instanceof THREE.InstancedMesh && lamp.material instanceof THREE.MeshLambertMaterial);
const originalRoads = [...city.roads.children];
const originalTerrain = city.terrain.children[0];
const newShop = structuredClone(town);
newShop[9][40].building.type = 'shop_small';
assert.ok(city.sync(newShop, 0));
assert.ok(city.buildings.getObjectByName('lamp') === lamp, '建造商铺不应重建远处的灯塔');
assert.equal(originalRoads.filter(chunk => !chunk.parent).length, 1, '只需刷新商铺所在区域的铺装');
const streets = [...city.roads.children];
const blackout = structuredClone(newShop);
blackout[9][40].building.powered = false;
assert.ok(city.sync(blackout, 0));
assert.ok(streets.every(chunk => chunk.parent === city.roads), '停电不影响道路和铺装');
const trafficOnly = structuredClone(blackout);
trafficOnly[8][34].traffic++;
assert.ok(!city.sync(trafficOnly, 0), '车流变化不影响静态场景');
city.relight(1);
assert.ok(lamp.material.emissiveIntensity > 0, '复用区域的灯光仍应同步');

// 比较世界坐标、形状、颜色和通电标记，忽略分批绘制导致的实例排序差异。
function meshData(root: THREE.Group) {
  const entries: string[] = [];
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    if (!(node instanceof THREE.InstancedMesh)) {
      const { position, color } = node.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        entries.push([node.renderOrder, position.array.slice(i * 3, i * 3 + 3),
          color.array.slice(i * 3, i * 3 + 3)].join('/'));
      }
      return;
    }
    const codes = node.geometry.getAttribute('facadeCode');
    for (let i = 0; i < node.count; i++) {
      entries.push([node.name, node.instanceMatrix.array.slice(16 * i, 16 * (i + 1)),
        node.instanceColor?.array.slice(3 * i, 3 * (i + 1)), codes?.array[i]].join('/'));
    }
  });
  return entries.sort();
}
const roadExtension = structuredClone(trafficOnly);
roadExtension[8][32].building.type = roadExtension[9][32].building.type = 'road';
roadExtension[14][32].building.type = 'rail';
roadExtension[32][6].building.type = 'fence_iron';
assert.ok(city.sync(roadExtension, 1));
assert.deepEqual(meshData(city.buildings), meshData(createBuildings(roadExtension, 1)));
assert.deepEqual(meshData(city.roads), meshData(createRoads(roadExtension, 1)));
assert.ok(city.terrain.children[0] === originalTerrain, '陆地上的编辑不需要重建地形');
const filled = structuredClone(roadExtension);
filled[18][32].building.type = 'grass';
assert.ok(city.sync(filled, 1));
assert.ok(city.terrain.children[0] !== originalTerrain, '岸线发生变化时需要重建地形');
assert.deepEqual(meshData(city.buildings), meshData(createBuildings(filled, 1)));
assert.ok(city.sync(grid, 1));
assert.deepEqual(meshData(city.buildings), meshData(buildings), '切换到小地图后不应残留原城市模型');
for (const layer of [city.terrain, city.roads, city.buildings]) disposeGroup(layer);
console.log('✓ 3D 区域刷新、跨区连接、停电、昼夜光照与切换地图通过');

for (const type of ['flower_bed', 'hedge_block', 'community_plot'] as const) {
  const patch = [[{ ...grid[0][0], building: { ...grid[0][0].building, type } }]];
  assert.equal(createRoads(patch, 0).children.length, 0, `漫游视角下 ${type} 不应整格铺水泥`);
}
console.log('✓ 3D 植被与设施地表材质通过');
