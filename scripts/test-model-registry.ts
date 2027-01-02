import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BUILDING_STATS, type BuildingType } from '@/games/isocity/types/buildings';
import { BUILDING_STYLE_IDS } from '@/lib/renderConfig';
import { isRoadType } from '@/lib/roadTypes';
import { createInitialGameState, getBuildingSize } from '@/lib/simulation';
import { modelFor, modelYaw } from '@/components/game/roam/modelRegistry';
import { createDetailBuildings, shellKind, type DetailSite } from '@/components/game/roam/detailBuildings';
import { silhouette } from '@/components/game/roam/modelSilhouette';
import { createBuildings } from '@/components/game/roam/buildings';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import type { InteriorSite } from '@/components/game/roam/interiors';

const grid = createInitialGameState(32, '三维模型目录', 'plain', 38).grid;
for (const row of grid) for (const tile of row) {
  Object.assign(tile, { zone: 'none', terrainWater: false, heightLevel: 0 });
  Object.assign(tile.building, { type: 'grass', constructionProgress: 100, abandoned: false, powered: true });
}
const building = grid[0][0].building;
const types = (Object.keys(BUILDING_STATS) as BuildingType[]).filter(t =>
  !isRoadType(t) && !['empty', 'grass', 'water', 'bridge', 'rail', 'tree'].includes(t) && !t.startsWith('tree_'));
const models = new Map<string, NonNullable<ReturnType<typeof modelFor>>>();
for (const type of types) {
  for (const style of BUILDING_STYLE_IDS) {
    const b = { ...building, type, style };
    if (shellKind(b, 5, 6)) continue;
    const model = modelFor(b, 5, 6);
    assert.ok(model, type + ' 缺少专用外观');
    assert.equal(model.type, type);
    assert.equal(model.size, getBuildingSize(type).width);
    assert.equal(modelFor({ ...b, constructionProgress: 50 }, 5, 6), undefined);
    assert.equal(modelFor({ ...b, abandoned: true }, 5, 6), undefined);
    models.set(model.id, model);
  }
  for (let x = 0; x < 42; x++) {
    const b = { ...building, type, level: x % 5 + 1 };
    if (shellKind(b, x, 7)) continue;
    const model = modelFor(b, x, 7)!;
    assert.equal(model.type, type);
    models.set(model.id, model);
  }
}
let triangles = 0;
for (const model of models.values()) for (const lod of ['near', 'far'] as const) {
  for (const p of silhouette(model)) {
    assert.ok([p.x, p.y, p.z, p.w, p.h, p.d, p.color, p.yaw].every(Number.isFinite), model.id);
  }
  const geo = bake(model.draw, { lod, mirrored: lod === 'far' });
  assert.ok(geo.index && geo.index.count >= 3, model.id);
  assert.ok(geo.boundingSphere && Number.isFinite(geo.boundingSphere.radius), model.id);
  assert.ok(geo.boundingBox!.max.y > 0, model.id);
  for (const a of Object.values(geo.attributes)) assert.ok(a.array.every(Number.isFinite), model.id);
  triangles += geo.index.count / 3;
  geo.dispose();
}
console.log('✓', types.length, '类建筑与设施 ×', BUILDING_STYLE_IDS.length, '个风格，抽取', models.size,
  '个新模型和变体，两级几何共', triangles, '个三角形');

const camera = new THREE.PerspectiveCamera(60, 1.6, .004, 600);
function aim(x: number, y: number, z: number) {
  camera.position.set(x, y, z);
  camera.lookAt(x, 0, 10);
}
const g = new THREE.Group();
const details = createDetailBuildings(g, 32);
const sites: DetailSite[] = [];
const rooms: InteriorSite[] = [];
for (const [x, type] of [[5, 'office_high'], [9, 'mall'], [15, 'office_high'], [20, 'community_gate_main']] as const) {
  const { width } = getBuildingSize(type);
  for (let dx = 0; dx < width; dx++) for (let dy = 0; dy < width; dy++) {
    grid[10 + dy][x + dx].building.type = dx || dy ? 'empty' : type;
  }
  grid[10 + width][x].building.type = 'road';
}
assert.equal(modelYaw(grid, 20, 10, 1, 1), Math.PI / 2);
grid[10][20].building.orientation = 1;
assert.equal(modelYaw(grid, 20, 10, 1, 1), 0);
const region = createBuildings(grid, 0, { x: 0, y: 0, size: 32 }, sites, rooms);
assert.equal(rooms.length, 3);
assert.equal(sites.length, 4);
for (const site of sites) assert.ok(site.proxy.some(p => p.heights.length));
details.replace(0, sites);
details.sync(1, .2);
aim(10, 3, 17);
for (let i = 0; i < 10; i++) details.update(camera, false);
const office = g.getObjectByName('Detail skyline:office_high') as THREE.InstancedMesh;
assert.equal(office.count, 2, '两栋相同楼宇共用一个批次');
assert.equal(details.update(camera, false), false);
details.setWalkable(new Set([rooms[0].detail!]), camera, false);
assert.equal(office.count, 1);
assert.ok(g.getObjectByName('Detail skyline:office_high open')?.visible);
details.setWalkable(new Set(), camera, false);
aim(10, 12, 21);
for (let i = 0; i < 10; i++) details.update(camera, false);
assert.ok(g.getObjectByName('Detail skyline:office_high medium')?.visible);
aim(10, 80, 14);
details.update(camera, false);
for (const { proxy } of sites) for (const { heights, mesh, start } of proxy) {
  for (let i = 0; i < heights.length; i++) assert.equal(mesh.instanceMatrix.array[(start + i) * 16 + 13], heights[i]);
}
let releases = 0;
office.geometry.addEventListener('dispose', () => releases++);
aim(10, 2, 14);
for (const design of models.values()) {
  details.replace(0, [{ kind: 'asset', design, x: 10, z: 10, base: 0, yaw: 0, powered: true, proxy: [] }]);
  details.sync(1, 0);
  details.update(camera, true);
  assert.ok(g.children.length <= 36);
}
assert.equal(releases, 1, '淘汰时释放一次几何缓冲');
disposeGroup(g);
disposeGroup(region);

const city = createCityLayers();
const streetY = 10 + getBuildingSize('mall').height;
aim(10, 2, streetY + 4);
grid[streetY][10].elevated = { type: 'station', railGrade: 'high_speed', axis: 'ew' };
grid[streetY][10].building.type = 'road';
city.sync(grid, 0);
city.updateDetails(camera, false);
const deck = city.buildings.getObjectByName('Detail transport:hsr_station_elevated:span') as THREE.InstancedMesh;
assert.equal(deck.count, 1);
assert.equal(deck.instanceMatrix.array[8], 1);
const relit = structuredClone(grid);
relit[10][5].building.powered = false;
city.sync(relit, 1);
assert.equal(deck.count, 1);
const cleared = structuredClone(relit);
delete cleared[streetY][10].elevated;
city.sync(cleared, 1);
assert.equal(deck.count, 0);
for (const group of [city.terrain, city.roads, city.buildings]) disposeGroup(group);
console.log('✓ 共用实例、开门、近中远三档、原位恢复、跨区缓存回收、高架站跨路与拆除');

