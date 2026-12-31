// 在 Node 中验证镜头投影与场景数据，不依赖浏览器或 WebGL 上下文。
import assert from 'node:assert/strict';
import './test-city-assets';
import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { DECOR_DEFINITIONS } from '@/games/isocity/types/decorations';
import { HEIGHT_RATIO, TILE_HEIGHT, TILE_WIDTH } from '@/components/game/types';
import { createTileMetadataLookup } from '@/components/game/buildingHelpers';
import { getGroundEdge, GroundEdge, usesPlazaSurface } from '@/components/game/groundMaterials';
import { getSpriteRenderInfo } from '@/components/game/buildingSprite';
import { analyzeCellPixels } from '@/components/game/spriteCalibration';
import { getElevationPx, getNaturalGrassColor, syncTerrain } from '@/components/game/terrain';
import { getAmbientColor, getDarkness } from '@/components/game/lightingSystem';
import { buildStraightPath, moveTouchTrack, surfaceTrackType, trackPreview, type TrackDrag } from '@/components/game/trackDrag';
import { createBridgesOnPath, createInitialGameState, placeBuilding } from '@/lib/simulation';
import { buildViewGrid, getViewBuildingSize, viewToWorldOrigin, worldToView, worldToViewOrigin } from '@/components/game/viewRotation';
import { cameraTarget, centerOn, cityFocus } from '@/components/game/roam/camera';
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
assert.deepEqual(getAmbientColor(23.75), getAmbientColor(0));
for (let hour = 0; hour < 24; hour += 0.25) {
  const delta = getDarkness(hour + 0.25) - getDarkness(hour);
  assert.ok(Math.abs(delta) <= 0.1, `${hour} 时的亮度突变过大`);
  assert.ok(hour < 12 ? delta <= 0 : delta >= 0, `${hour} 时的光照方向反转`);
}
console.log('✓ 晨昏渐变连续，午夜亮度稳定');

const n = 96;
// 各方向下位于视图原点的世界坐标，独立验证旋转方向和半格偏移。
const corners = [{ x: 0, y: 0 }, { x: 0, y: n - 1 }, { x: n - 1, y: n - 1 }, { x: n - 1, y: 0 }];
let cases = 0;
for (const rotation of [0, 1, 2, 3] as const) {
  for (const size of [{ width: 390, height: 844 }, { width: 1355, height: 857 }, { width: 2880, height: 1800 }]) {
    for (const zoom of [0.2, 0.63, 1, 2.4]) {
      close(centerOn(corners[rotation], zoom, size, n, rotation), {
        x: (size.width - TILE_WIDTH * zoom) / 2,
        y: (size.height - TILE_HEIGHT * zoom) / 2,
      });
      for (const point of [{ x: 13.375, y: 42.875 }, { x: 95, y: 0.03125 }, { x: 47.5, y: 47.5 }]) {
        const offset = centerOn(point, zoom, size, n, rotation);
        close(cameraTarget(offset, zoom, size, n, rotation), point);
        cases++;
      }
    }
  }
}
console.log(`✓ 四向镜头投影及反算通过，共 ${cases} 组坐标`);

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

// 从右岸反向快速划过三格水面。检查手指抖动、漏掉中间移动事件、锁轴和两岸落点。
let riverCity = createInitialGameState(32);
const river = riverCity.grid;
for (let x = 1; x <= 7; x++) place(x, 2, x >= 3 && x <= 5 ? 'water' : 'grass', 1, river);
const bank = { x: 7, y: 2 };
const touch: TrackDrag = { tool: 'road', start: bank, end: { ...bank }, axis: null };
assert.equal(surfaceTrackType(touch.tool), 'road');
assert.equal(surfaceTrackType('select'), null);
assert.equal(moveTouchTrack(touch, { x: 7, y: 3 }, 3), touch, '格线附近轻点不应铺到邻格');
const moving = moveTouchTrack(touch, { x: 4, y: 2 }, 55);
const release = moveTouchTrack(moving, { x: 1, y: 3 }, 108);
const crossing = buildStraightPath(release.start, release.end, release.axis);
assert.deepEqual(crossing, [7, 6, 5, 4, 3, 2, 1].map(x => ({ x, y: 2 })));
assert.deepEqual(trackPreview(river, crossing, touch.tool),
  ['land', 'land', 'valid', 'valid', 'valid', 'land', 'land']);
assert.equal(trackPreview(river, crossing.slice(0, 5), touch.tool)[4], 'invalid', '未触及对岸时不应预告架桥');
assert.equal(trackPreview(river, crossing, 'bike_lane')[3], 'invalid');
for (const { x, y } of crossing) {
  if (river[y][x].building.type !== 'water') riverCity = placeBuilding(riverCity, x, y, 'road', null);
}
const linked = createBridgesOnPath(riverCity, crossing, 'road');
assert.deepEqual(crossing.map(({ x, y }) => linked.grid[y][x].building.type),
  ['road', 'road', 'bridge', 'bridge', 'bridge', 'road', 'road']);
assert.equal(linked.grid[2][4].building.bridgeType, 'large');
console.log('✓ 触屏反向拖动连续铺路，跨河预览和大桥落点一致');

// 预览与正式建筑都应落在旋转后占地的最小坐标，选图则始终使用原始世界坐标。
const sites = [
  { x: 1, y: 8, size: 1, type: 'shop_small' },
  { x: 3, y: 5, size: 2, type: 'mansion' },
  { x: 6, y: 0, size: 3, type: 'university' },
  { x: 6, y: 6, size: 4, type: 'airport' },
] as const;
const lots = structuredClone(grid);
for (const { x, y, size, type } of sites) place(x, y, type, size, lots);
for (const rotation of [0, 1, 2, 3] as const) {
  const view = buildViewGrid(lots, lots.length, rotation);
  for (const { x, y, size, type } of sites) {
    const origin = worldToViewOrigin(x, y, size, size, lots.length, rotation);
    assert.equal(view[origin.y][origin.x].building.type, type);
    assert.deepEqual(viewToWorldOrigin(origin.x, origin.y, size, size, lots.length, rotation), { x, y });
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
      const cell = worldToView(x + dx, y + dy, lots.length, rotation);
      assert.ok(cell.x >= origin.x && cell.x < origin.x + size && cell.y >= origin.y && cell.y < origin.y + size);
    }
  }
  // 矩形占地在 90° / 270° 下反算时，应使用视图中的宽高。
  const rect = worldToViewOrigin(1, 2, 2, 3, 10, rotation);
  const [w, h] = rotation % 2 ? [3, 2] : [2, 3];
  assert.deepEqual(viewToWorldOrigin(rect.x, rect.y, w, h, 10, rotation), { x: 1, y: 2 });
}
console.log('✓ 单格、多格建筑四向预览原点与实际占地一致，反算保留世界坐标');

// 种树沿用原有草色，但占地须平整，避免有高度的地表遮住树根。
syncTerrain(grid, grid.length);
const meadowHeight = getElevationPx(6, 2);
assert.ok(meadowHeight > 0, '测试地块应有自然起伏');
const meadow = getNaturalGrassColor(6, 2);
const shore = getNaturalGrassColor(7, 2);
const planted = structuredClone(grid);
place(6, 2, 'tree_palm', 1, planted);
place(7, 2, 'tree', 1, planted);
syncTerrain(planted, planted.length);
assert.equal(getNaturalGrassColor(6, 2), meadow, '棕榈树应保留草色');
assert.equal(getNaturalGrassColor(7, 2), shore, '临水普通树应保留草色');
assert.equal(getElevationPx(6, 2), 0);
assert.equal(getElevationPx(7, 2), 0);
syncTerrain(grid, grid.length);
assert.equal(getElevationPx(6, 2), meadowHeight, '移除树木后地形应恢复');
assert.equal(getElevationPx(7, 2), 0, '移除临水树木后岸边仍须平整');

// 绿化评分不能决定地面：同为绿化的树、池塘、喷泉和木栈道需要不同材质。
const landscaping = structuredClone(grid);
const plants = DECOR_DEFINITIONS.filter(item => item.category === 'nature');
const samples = [
  ...plants.map(item => [item.type, 'planting'] as const),
  ['tree', 'planting'], ['bench_park', 'furniture'], ['lamp_vintage', 'furniture'],
  ['community_plot', 'grass'], ['pond_koi', 'soil'], ['boardwalk_wood', 'wood'],
  ['beach_umbrella', 'sand'], ['food_coffee', 'paving'], ['ev_charger', 'concrete'],
  ['house_small', 'garden'], ['shop_small', 'paving'],
] as const;
for (const [type, material] of samples) {
  place(7, 3, type, 1, landscaping); // 右邻水域，下邻车道
  const tile = createTileMetadataLookup(landscaping, landscaping.length)(7, 3)!;
  assert.equal(tile.groundMaterial, material, type);
  assert.ok(!tile.needsGreyBase && !tile.needsGreenBaseOverWater && !tile.needsGreenBaseForPark,
    `${type} 的地面不能被临水补绘或建筑灰底覆盖`);
  if (type === 'shop_small') assert.ok(tile.hasAdjacentRoad, '铺面材质不应改变商铺朝向判断');
}

place(7, 3, 'tree_palm', 1, landscaping);
place(7, 2, 'flower_bed', 1, landscaping);
place(6, 3, 'pedestrian_path', 1, landscaping);
place(0, 0, 'tree_willow', 1, landscaping);
place(1, 0, 'community_gate_main', 1, landscaping);
place(0, 1, 'pedestrian_gate', 1, landscaping);
place(6, 6, 'fountain_musical', 2, landscaping);
place(5, 6, 'ev_charger', 1, landscaping);
place(0, 6, 'airport', 4, landscaping);
for (const rotation of [0, 1, 2, 3] as const) {
  const view = buildViewGrid(landscaping, landscaping.length, rotation);
  const lookup = createTileMetadataLookup(view, view.length, type => getViewBuildingSize(type, rotation));
  const at = (wx: number, wy: number) => {
    const { x, y } = worldToView(wx, wy, view.length, rotation);
    return lookup(x, y)!;
  };
  // 按世界坐标的 y-1、x+1、y+1、x-1 顺序检查旋转后的四条边。
  const worldEdges = (wx: number, wy: number) => {
    const { groundEdges } = at(wx, wy);
    return [0, 1, 2, 3].map(side => getGroundEdge(groundEdges, (side + rotation) % 4));
  };
  const { Same, Water, Road, Path, Other, Hard } = GroundEdge;
  assert.deepEqual(worldEdges(7, 3), [Same, Water, Road, Path], '相邻花境、水、车道和步道');
  assert.deepEqual(worldEdges(0, 0), [Other, Road, Path, Other], '地图边界与车行、人行门');
  assert.deepEqual(worldEdges(6, 6), [Other, Same, Same, Hard], '喷泉内部接缝及邻接硬地');
  for (let y = 6; y < 8; y++) for (let x = 6; x < 8; x++) {
    const tile = at(x, y);
    assert.equal(tile.groundMaterial, 'paving', '临水音乐喷泉的占位格应沿用主格铺装');
    assert.ok(!tile.needsGreyBase && !tile.needsGreenBaseOverWater && !tile.needsGreenBaseForPark);
  }
  assert.ok(at(0, 6).needsGreyBase && at(3, 9).needsGreyBase, '机场应保留原有地基');
  assert.ok(at(7, 1).needsGreenBaseOverWater, '临水草地仍需补绘');
}
console.log('✓ 植物与设施地面分类、四向接缝、临水占位和地图边界通过');

syncTerrain(lots, lots.length);
for (const { x, y, size, type } of sites) {
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
    assert.equal(getElevationPx(x + dx, y + dy), 0, `${type} 的占地应与建筑底座同高`);
  }
}

// 同一幢楼放在不同裁剪框中，屋顶高度、透明留白、邻行碎片都不应改变底座中心。
for (const [cx, cy, roof, skew] of [[60, 75, 4, 0], [91, 98, 68, 0], [75, 82, 8, 12]]) {
  const width = 156;
  const height = 140;
  const pixels = new Uint8Array(width * height * 4);
  for (let x = cx - 50; x <= cx + 50; x++) {
    const front = cy + 50 * HEIGHT_RATIO - Math.abs((x - cx) * HEIGHT_RATIO - skew);
    for (let y = roof; y <= Math.round(front); y++) pixels[(y * width + x) * 4 + 3] = 255;
  }
  pixels.fill(255, (height - 2) * width * 4);
  const base = analyzeCellPixels(pixels, width, height, {
    insetPx: 0, cropTopPx: 0, cropBottomPx: 0, footprintSlope: HEIGHT_RATIO,
  });
  assert.ok(base && Math.abs(base.anchorX - cx) <= 1 && Math.abs(base.anchorY - cy) <= 1,
    `预期底座 (${cx}, ${cy})，实际 (${base?.anchorX}, ${base?.anchorY})`);
}
console.log('✓ 不同留白、屋高、非对称建筑和邻行碎片下的地基定位通过');

// 取图集上实测的树根、支脚和底座位置，检查内缩、裁切和多格缩放后的落点。
for (const [type, cellW, footX, footY, size] of [
  ['tree_willow', 341, 172, 315, 1],
  ['bench_park', 409, 207, 240, 1],
  ['stone_arch', 409, 204, 263, 1],
  ['fountain_angel', 409, 206, 232, 1],
  ['fountain_musical', 409, 205, 165, 2],
  ['food_lemonade', 409, 233, 278, 1],
  ['speedboat_jetty', 409, 204, 208, 1],
] as const) {
  const [sheetW, sheetH] = type === 'speedboat_jetty' ? [2045, 1023] : [2048, 2048];
  const info = getSpriteRenderInfo(type, { ...grid[0][0].building, type }, 3, 5, 0, 0, sheetW, sheetH);
  assert.ok(info?.source.variant, type);
  const { col, row } = info.source.variant;
  const { positioning: p, coords: c } = info;
  const x = p.drawX + (col * cellW + footX - c.sx) * p.destWidth / c.sw;
  const y = p.drawY + (row * 341 + footY - c.sy) * p.destHeight / c.sh;
  assert.ok(Math.hypot(x - TILE_WIDTH / 2, y - size * TILE_HEIGHT / 2) < 1, `${type} 落点 (${x}, ${y})`);
}
console.log('✓ 装饰物底座与占地中心一致');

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

// 让机场入口跨过区域边界，右下角另放一座不会受局部编辑影响的灯塔。
const town = Array.from({ length: 68 }, (_, y) => Array.from({ length: 68 }, (_, x): Tile => ({
  ...grid[0][0], x, y, building: { ...grid[0][0].building },
})));
town[60][60].building.type = 'lighthouse';
town[8][28].building.type = 'airport';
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

// 同一地点的树在预览、建成和旋转后应当等高，相邻地点可以有轻微高差。
function willowWidth(x: number, turn: 0 | 1 | 2 | 3) {
  const tree = { ...grid[0][0].building, type: 'tree_willow' as const };
  const info = getSpriteRenderInfo(tree.type, tree, x, 3, 0, 0, 2048, 2048, { viewRotation: turn })!;
  const { drawY, destHeight, destWidth } = info.positioning;
  assert.ok(Math.abs(drawY + (315 - info.coords.sy) * destHeight / info.coords.sh - TILE_HEIGHT / 2) < 1);
  return destWidth;
}
const widths = Array.from({ length: 10 }, (_, x) => willowWidth(x, 0));
for (const turn of [1, 2, 3] as const) {
  widths.forEach((width, x) => assert.equal(willowWidth(x, turn), width));
}
assert.ok(new Set(widths).size > 1 && Math.max(...widths) / Math.min(...widths) < 1.15, '同种树大小应有轻微、稳定的变化');
for (const type of ['flower_bed', 'hedge_block', 'community_plot'] as const) {
  const patch = [[{ ...grid[0][0], building: { ...grid[0][0].building, type } }]];
  assert.equal(createRoads(patch, 0).children.length, 0, `漫游视角下 ${type} 不应整格铺水泥`);
}
console.log('✓ 植被大小稳定、树根对齐与漫游视角的地表一致性通过');

for (const edges of [0x0550, 0x5500, 0x5005, 0x0055, 0x5030]) {
  assert.ok(usesPlazaSurface('tree_palm', edges), '广场内部的树应保留铺装并开树池');
  assert.ok(usesPlazaSurface('bench_park', edges), '广场长椅应与周围铺装相连');
  assert.ok(!usesPlazaSurface('flower_bed', edges), '花境自带土边，不叠加树池');
}
for (const edges of [0x2222, 0x1552, 0x5450, 0x3200, 0]) {
  assert.ok(!usesPlazaSurface('tree_palm', edges), '街角、成排或临水树木应优先保留绿带');
}
