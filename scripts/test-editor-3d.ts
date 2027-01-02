// Three.js 几何层回归。可在无 WebGL 的 Node 环境中执行。
import assert from 'node:assert/strict';
import './test-incidents-3d';
import * as THREE from 'three';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInitialGameState, placeBuilding } from '@/lib/simulation';
import { commitFreeRoad } from '@/games/isocity/roadNet';
import { roadsideLot } from '@/components/game/roadsideLots';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { ROAD_HALF_WIDTH } from '@/components/game/streetDimensions';
import type { CitizenTarget } from '@/components/game/citizenMap';
import { buildPreview } from '@/components/game/roam/buildPreview';
import { appendBrushSegment, isBrushBuilding, planBuildingBrush } from '@/components/game/roam/buildingBrush';
import { TOOL_INFO } from '@/games/isocity/types';
import { CitizenLocation3D, CityLabels3D } from '@/components/game/roam/CityLabels3D';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createEditorLayer } from '@/components/game/roam/editorLayer';
import { OVERLAY_MODES } from '@/components/game/overlays';
import './test-street-details';

const state = createInitialGameState(40, '规划视图', 'plain', 73);
const { grid } = state;
for (const row of grid) for (const tile of row) {
  tile.building.type = 'grass';
  tile.zone = 'none';
  tile.heightLevel = 0;
}
for (const z of [29, 30, 31, 32, 33]) for (const x of [30, 31, 32]) grid[z][x].heightLevel = x - 27;
grid[5][4].building.type = 'water';
grid[5][5].building.type = 'water';
grid[11][9].building.type = 'road';
grid[11][9].elevated = { type: 'road' };
grid[10][9].elevated = { type: 'road' };
grid[12][9].elevated = { type: 'road' };
grid[16][16].building.type = 'house_small';
grid[16][16].zone = 'residential';
grid[16][17].zone = 'commercial';
grid[16][18].zone = 'industrial';
grid[10][7].building.type = 'bus_terminal';
grid[10][16].building.type = grid[10][21].building.type = 'bus_stop';
for (let x = 7; x <= 23; x++) grid[12][x].building.type = 'road';
grid[11][16].building.type = grid[11][21].building.type = 'road';
grid[12][13].hasSubway = true;
grid[13][14].sim = { noise: 75, parkingStress: .65, accessibility: 82, landValue: 72, pollution: 5, developScore: 60 };
const city = createCityLayers();
city.sync(grid, 0);
const scene = new THREE.Scene();
const editor = createEditorLayer(scene, city);
const preview = scene.getObjectByName('Construction preview') as THREE.Mesh;
const rim = scene.getObjectByName('Construction outline') as THREE.Mesh<THREE.InstancedBufferGeometry>;
const accents = scene.getObjectByName('Construction accents') as THREE.Mesh<THREE.InstancedBufferGeometry>;
const overlay = scene.getObjectByName('City overlay') as THREE.Mesh;
const boundaries = scene.getObjectByName('District boundaries') as THREE.Mesh;
const vertical = (x: number, z: number) => new THREE.Raycaster(new THREE.Vector3(x, 20, z), new THREE.Vector3(0, -1, 0));
const oblique = (x: number, z: number, y: number) => {
  const aim = new THREE.Vector3(x, y, z);
  const from = aim.clone().add(new THREE.Vector3(0, 7, 9));
  return new THREE.Raycaster(from, aim.sub(from).normalize());
};
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-5, x + ' ≠ ' + y);
assert.deepEqual(editor.pick(vertical(9.03, 11.19)), { x: 9, y: 11, level: 1, point: { x: 9.03, y: 11.19 } });
assert.equal(editor.pick(vertical(9.03, 11.19), true)?.level, 0);
assert.equal(editor.pick(vertical(9.4, 11.19))?.level, 0);
assert.equal(editor.pick(vertical(-.6, 12)), null);
assert.equal(editor.pick(vertical(39.6, 2)), null);
const shortRay = vertical(9, 11);
shortRay.far = 17;
assert.equal(editor.pick(shortRay), null);
const slope = editor.pick(oblique(31.3, 30.15, 4.3 * TERRAIN_STEP_3D), true);
assert.ok(slope);
close(slope.point.x, 31.3);
close(slope.point.y, 30.15);

// 把不同视角的地表、边界及水岸命中与原始网格的全量射线结果交叉核验。
const terrain = ['City ground', 'City water'].map(name => city.terrain.getObjectByName(name)!);
for (const [x, z] of [[4.13, 5.37], [4.78, 4.6], [31.77, 29.9], [32.19, 30.16], [.44, .08]]) {
  const ray = oblique(x, z, 0);
  const expected = ray.intersectObjects(terrain, false)[0].point;
  const actual = editor.pick(ray, true);
  assert.ok(actual);
  close(actual.point.x, expected.x);
  close(actual.point.y, expected.z);
}
const tower = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 4, 1), new THREE.MeshBasicMaterial(), 1);
tower.setMatrixAt(0, new THREE.Matrix4().makeTranslation(25, 2, 25));
city.buildings.add(tower);
const roof = oblique(25, 25, 4);
assert.equal(editor.pick(roof)?.y, 25);
assert.equal(editor.pick(roof, true)?.y, 20);
const changed = grid.map(row => row.slice());
changed[25][25] = { ...changed[25][25], heightLevel: 8 };
city.sync(changed, 0);
close(editor.pick(oblique(25, 25, 8 * TERRAIN_STEP_3D), true)!.point.y, 25);
city.sync(grid, 0);
console.log('✓ 3D 笔刷穿透屋顶、桥面分层、水岸、坡地、分区边界及地形更新');

editor.preview({ tiles: [{ x: 3, y: 3 }, { x: 4, y: 3 }], valid: true });
assert.ok(preview.visible && preview.geometry.drawRange.count >= 12);
const colors = () => preview.geometry.getAttribute('color');
assert.ok(colors().getY(0) > colors().getX(0));
assert.ok(colors().getW(0) > 0 && colors().getW(0) < .3, '施工填色保留地表纹理');
assert.ok(rim.visible && accents.visible);
assert.equal(accents.geometry.instanceCount, 8, '两格合为一圈，只标出四个外角');
assert.equal(rim.geometry.instanceCount, 12, '六条外边各采样两段，不画共享边');
editor.preview({ tiles: [{ x: 39, y: 3 }, { x: 40, y: 3 }, { x: 39, y: 4 }], valid: false });
assert.equal(rim.geometry.instanceCount, 16, '越界的 L 形占地仍应沿缺口描边');
const first = preview.geometry;
editor.preview({ tiles: [{ x: 3, y: 3 }], valid: false, color: 0x00ff00, level: 1 });
assert.equal(preview.geometry, first);
assert.ok(colors().getX(0) > colors().getY(0));
assert.ok(preview.geometry.getAttribute('position').getY(0) > .35);
editor.preview({ tiles: [], valid: true, curve: { ax: 10, ay: 4, bx: 30, by: 4, cx: 20, cy: 12, kind: 'avenue' } });
const position = preview.geometry.getAttribute('position');
assert.ok(preview.visible && preview.geometry.drawRange.count > 240);
assert.ok(Array.from({ length: preview.geometry.drawRange.count / 6 * 4 }, (_, i) => position.getZ(i)).some(z => z > 8.25));
editor.preview({ tiles: [], valid: false, fence: true, curve: { ax: 10, ay: 4, bx: 30, by: 4 } });
assert.ok(colors().getX(0) > colors().getY(0));
assert.ok(Math.abs(position.getZ(0) - 4) < .06, '围栏预览应是细线');
const anchor = { x: 12.35, y: 7.24 };
const radius = ROAD_HALF_WIDTH.road;
for (const pixel of [.02, .001]) {
  editor.preview({ tiles: [], valid: true, handles: { points: [anchor], radius } }, pixel);
  const ring = rim.geometry.getAttribute('instanceStart');
  assert.ok(rim.visible && accents.visible && rim.geometry.instanceCount > 16);
  for (let i = 0; i < rim.geometry.instanceCount; i++) {
    close(Math.hypot(ring.getX(i) - anchor.x, ring.getZ(i) - anchor.y), radius);
    close(ring.getY(i), 0);
  }
  const ticks = accents.geometry.getAttribute('instanceEnd');
  assert.equal(accents.geometry.instanceCount, 4);
  const extent = Math.hypot(ticks.getX(0) - anchor.x, ticks.getZ(0) - anchor.y) - radius;
  assert.ok(extent > 0 && extent < pixel * 10, '近景定位刻度不能跟随道路无限放大');
}
editor.preview(null);
assert.ok(!preview.visible && !rim.visible && !accents.visible);
console.log('✓ 3D 施工外沿、越界缺口、精确落点与缩放时的道路宽度');
const outline = scene.getObjectByName('Selection outline') as THREE.Mesh<THREE.InstancedBufferGeometry>;
const corners = scene.getObjectByName('Selection corners') as THREE.Mesh<THREE.InstancedBufferGeometry>;
editor.preview({ tiles: [{ x: 7, y: 10 }, { x: 7, y: 11 }, { x: 8, y: 10 }, { x: 8, y: 11 }], valid: true, selection: true });
assert.ok(outline.visible && corners.visible && !preview.visible, '选中整栋建筑时不能叠加施工格');
assert.equal(corners.geometry.instanceCount, 8, '四个拐角各两段');
const start = outline.geometry.getAttribute('instanceStart'), end = outline.geometry.getAttribute('instanceEnd');
assert.ok(outline.geometry.instanceCount > 0);
for (let i = 0; i < outline.geometry.instanceCount; i++) {
  const vertical = start.getX(i) === end.getX(i);
  const distance = vertical ? Math.abs(start.getX(i) - 7.5) : Math.abs(start.getZ(i) - 10.5);
  assert.ok(distance > .95 && distance <= 1, '只描外沿，无内部分隔线');
}
editor.preview({ tiles: [{ x: 9, y: 11 }], valid: true, selection: true, level: 1 });
assert.equal(outline.geometry.getAttribute('instanceStart'), start);
assert.ok(start.getY(0) > .35, '选中高架时外框贴合桥面');
editor.preview({ tiles: [{ x: 31, y: 30 }], valid: true, selection: true });
assert.ok(Math.abs(start.getY(0) - end.getY(0)) > .01, '坡地外框贴合地形');
editor.preview({ tiles: [{ x: 31, y: 30 }], valid: true });
assert.ok(!outline.visible && !corners.visible && preview.visible, '切换施工工具时撤掉选择框');
editor.preview(null);
assert.ok(!outline.visible && !corners.visible && !preview.visible);
console.log('✓ 3D 建筑外框、角标、单格、高架、坡地和清除选择');
editor.overlay('none', state);
assert.equal(overlay.geometry.drawRange.count, 12);
editor.overlay('none', { ...state, selectedTool: 'zone_dezone' });
assert.equal(overlay.geometry.drawRange.count, 18);
for (const mode of OVERLAY_MODES) {
  editor.overlay(mode, state);
  assert.ok(overlay.visible && overlay.geometry.drawRange.count, '图层为空 ' + mode);
  const version = overlay.geometry.getAttribute('position') as THREE.BufferAttribute;
  const last = version.version;
  editor.overlay(mode, state);
  assert.equal(version.version, last);
}
const plain = createInitialGameState(28, '电站施工', 'plain', 73);
for (const row of plain.grid) for (const tile of row) {
  tile.building.type = 'grass';
  tile.heightLevel = 0;
  delete tile.terrainWater;
}
const street = commitFreeRoad(plain, { ax: 4, ay: 4, bx: 22, by: 22 });
assert.ok(street.ok);
for (const town of [plain, street.state]) {
  const site = placeBuilding(town, 13, 10, 'power_plant', null);
  city.sync(site.grid, 0, site.roadNet);
  const lot = roadsideLot(site.grid, 13, 10);
  assert.equal(!!lot, town === street.state);
  const { cx, cz, dx, dz } = lot ?? { cx: 13.5, cz: 10.5, dx: 0, dz: 1 };
  editor.overlay('power', site);
  assert.equal(overlay.geometry.drawRange.count, 24, '工地沿完整占地描四边');
  const vertices = overlay.geometry.getAttribute('position'), tint = overlay.geometry.getAttribute('color');
  for (let i = 0; i < 16; i++) {
    const x = vertices.getX(i) - cx, z = vertices.getZ(i) - cz;
    const inset = Math.max(Math.abs(x * dx + z * dz), Math.abs(x * dz - z * dx));
    assert.ok(inset > .94 && inset <= 1, '电力高亮应贴合工地外沿，不盖住施工模型');
    assert.ok(tint.getW(i) > 0 && tint.getW(i) < 1);
  }
  const finished = structuredClone(site);
  finished.grid[10][13].building.constructionProgress = 100;
  editor.overlay('power', finished);
  assert.equal(overlay.geometry.drawRange.count, 24, '竣工后仍沿实际占地描边');
  assert.equal(overlay.geometry.getAttribute('color').getW(0), 1, '竣工后加亮供电设施轮廓');
}
console.log('✓ 在建电站图层沿整块地基描边，跟随斜路朝向，竣工恢复高亮');
state.districts = [{ id: 'one', name: '山城', kind: 'district', cells: [3, 4, 43] }];
const map = { mode: 'inspect' as const, inspect() {}, paint() {} };
editor.district(map, state);
assert.ok(boundaries.visible && boundaries.geometry.drawRange.count > 18);
const alpha = boundaries.geometry.getAttribute('color').getW(0);
editor.district({ ...map, selected: 'one' }, state);
assert.ok(boundaries.geometry.getAttribute('color').getW(0) > alpha);
editor.district(null, state);
assert.ok(!boundaries.visible);
let disposed = 0;
for (const mesh of [boundaries, overlay, preview, outline, corners]) mesh.geometry.addEventListener('dispose', () => disposed++);
editor.dispose();
assert.equal(scene.children.length, 0);
assert.equal(disposed, 5);
for (const group of [city.terrain, city.roads, city.buildings]) disposeGroup(group);
console.log('✓ 3D 多格预览、曲线、高架、用地、城区、数据图层缓存与资源回收');

const project = ({ x, y, roadLevel }: CitizenTarget) => ({ x: 120 + 12 * x, y: 80 + 10 * y - (roadLevel ? 30 : 0) });
const location = {
  scene: { project }, viewport: { width: 320, height: 190 }, marker: { x: 5, y: 4, roadLevel: 1 as const },
  english: false, showPin: true,
};
const highlight = renderToStaticMarkup(createElement(CitizenLocation3D, location));
assert.match(highlight, /left:180px;top:90px/, '图钉必须落在高架层中央');
assert.match(highlight, /points="174,85 186,85 186,95 174,95"/, '四个角必须使用同一高架层投影');
assert.equal(renderToStaticMarkup(createElement(CitizenLocation3D, { ...location,
  scene: { project: () => ({ x: -1000, y: -1000 }) } })), '', '镜头外不显示地块标记');
const props = {
  scene: { project }, state, viewport: { width: 800, height: 600 }, mobile: false, showDistrictNames: false,
  view: { angle: 0, center: { gridX: 20, gridY: 20 }, corners: [
    { gridX: 0, gridY: 0 }, { gridX: 40, gridY: 0 }, { gridX: 40, gridY: 40 }, { gridX: 0, gridY: 40 },
  ] },
};
assert.equal(renderToStaticMarkup(createElement(CityLabels3D, props)), '');
const html = renderToStaticMarkup(createElement(CityLabels3D, { ...props, districts: { ...map, selected: 'one' } }));
assert.match(html, /aria-pressed="true"/);
assert.match(html, /left:156px;top:60px/);
assert.match(html, /山城/);
console.log('✓ 3D 区名、选中态与市民高架标记使用镜头坐标');

type Preview = Parameters<typeof buildPreview>[0];
const base: Preview = {
  state, hover: { x: 23, y: 25 }, selectedTile: null, pickingTool: false, blueprintStamp: null,
  road: { active: false, preview: null, sketch: null, invalid: false, elevated: null, fenceCells: null },
  terrain: { active: false, preview: null, invalid: false },
  drag: null, linear: false, zoning: false, brush: [],
};
const before = JSON.stringify(state);
const plan = (selectedTool: typeof state.selectedTool, input: Partial<Preview> = {}) =>
  buildPreview({ ...base, state: { ...state, selectedTool }, ...input });
const roadHover = { ...base.road, active: true };
for (const tool of ['road', 'highway', 'bike_lane'] as const) {
  const cursor = plan(tool, { road: roadHover, hover: anchor });
  assert.deepEqual(cursor?.tiles, []);
  assert.deepEqual(cursor?.handles, { points: [anchor], radius: ROAD_HALF_WIDTH[tool] });
}
assert.equal(plan('road', { road: roadHover, hover: null }), null);
const bend = { tool: 'road', phase: 'bend', a: anchor, b: { ...anchor } } as const;
assert.equal(plan('road', { road: { ...roadHover, sketch: bend } })?.handles?.points.length, 1);
const control = { x: 13.75, y: 7.7 };
assert.deepEqual(plan('road', { road: { ...roadHover, sketch: { ...bend, b: control } } })?.handles?.points, [anchor, control]);
assert.equal(plan('hospital')?.tiles.length, 4);
assert.ok(plan('hospital')?.valid);
assert.equal(plan('hospital', { hover: { x: 39, y: 39 } })?.valid, false);
assert.equal(plan('house_small', { hover: { x: 31, y: 29 } })?.valid, false);
assert.equal(plan('bus_stop')?.valid, false);
assert.ok(plan('bus_stop', { hover: { x: 13, y: 13 } })?.valid);
assert.equal(plan('pier_large')?.valid, false);
assert.equal(plan('bulldoze', { hover: { x: 7, y: 10 } })?.tiles.length, 4);
const selected = plan('select', { hover: null, selectedTile: { x: 7, y: 10 } });
assert.ok(selected?.selection && selected.tiles.length === 4);
assert.equal(plan('select', { hover: null, selectedTile: { x: 9, y: 11, elevated: true } })?.level, 1);
assert.equal(plan('select', { hover: null, selectedTile: { x: 9, y: 11, elevated: false } })?.level, 0);
assert.ok(!plan('select', { hover: { x: 7, y: 10 }, pickingTool: true })?.selection);
assert.equal(plan('select', { hover: { x: 9, y: 11, elevated: true }, pickingTool: true })?.level, 1);
const drag = { start: { x: 6, y: 5 }, end: { x: 3, y: 5 }, axis: null };
const bridge = plan('road', { linear: true, drag: { ...drag, tool: 'road' } });
assert.ok(bridge?.valid && bridge.tiles.length === 4);
assert.equal(plan('subway', { linear: true, drag: { ...drag, tool: 'subway' } })?.valid, false);
assert.equal(plan('zone_commercial', { zoning: true, drag: { ...drag, tool: 'zone_commercial' } })?.tiles.length, 2);
assert.equal(plan('select', { districtMap: { ...map, mode: 'add' },
  drag: { ...drag, tool: 'select', end: { x: 3, y: 6 } } })?.tiles.length, 8);
assert.equal(plan('zone_land', { brush: [drag.start, { x: 5, y: 5 }] })?.tiles.length, 1);
{
  for (const tool of ['house_small', 'hospital', 'bench_park', 'tree_cherry'] as const) assert.ok(isBrushBuilding(tool));
  for (const tool of ['rail', 'road', 'ramp_down', 'fence_iron', 'zone_land', 'tree', 'terrain_raise', 'rail_station_elevated'] as const) {
    assert.ok(!isBrushBuilding(tool));
  }
  const cells = new Map<number, { x: number; y: number }>();
  const a = { x: 2, y: 20 }, b = { x: 7, y: 20 };
  appendBrushSegment(cells, state.gridSize, null, a);
  appendBrushSegment(cells, state.gridSize, a, b);
  assert.ok(!appendBrushSegment(cells, state.gridSize, b, a));
  const brush = [...cells.values()];
  assert.deepEqual(brush.map(p => p.x), [2, 3, 4, 5, 6, 7]);
  assert.equal(plan('bench_park', { brush })?.tiles.length, 6);
  assert.deepEqual(planBuildingBrush({ ...state, selectedTool: 'hospital' }, brush), [brush[0], brush[2], brush[4]]);
  assert.equal(plan('hospital', { brush })?.tiles.length, 12);
  const limited = { ...state, selectedTool: 'hospital' as const, stats: { ...state.stats, money: 2 * TOOL_INFO.hospital.cost } };
  const blocked = [{ x: 4, y: 5 }, { x: 39, y: 39 }, ...brush];
  assert.deepEqual(planBuildingBrush(limited, blocked), [brush[0], brush[2]]);
  assert.equal(plan('hospital', { state: limited, brush: blocked })?.tiles.length, 8);
  assert.equal(plan('hospital', { state: { ...limited, stats: { ...limited.stats, money: 0 } }, brush })?.valid, false);
  const c = { x: 12, y: 20 };
  appendBrushSegment(cells, state.gridSize, null, c);
  appendBrushSegment(cells, state.gridSize, c, { x: 10, y: 22 });
  assert.deepEqual([...cells.values()].slice(6), [c, { x: 11, y: 21 }, { x: 10, y: 22 }]);
  console.log('✓ 3D 建筑与装饰连续拖放、快速划过、折返去重、占地冲突和预算截断');
}
const curve = { ax: 10, ay: 4, bx: 30, by: 4, cx: 20, cy: 12, kind: 'avenue' as const };
assert.equal(plan('avenue', { road: { ...base.road, active: true, preview: curve } })?.curve, curve);
assert.equal(plan('select', { hover: { x: 16, y: 16 }, blueprintStamp: {
  name: '小屋', id: 'one', note: '', width: 1, height: 1, thumbnail: '', createdAt: 0, updatedAt: 0,
  tiles: [{ dx: 0, dy: 0, zone: 'none', building: 'house_small', level: 1, population: 1, jobs: 0 }],
} })?.valid, false);
assert.equal(JSON.stringify(state) === before, true, '预览不能修改模拟、费用或存档');
console.log('✓ 3D 选址、蓝图、框选、画笔、自由道路、桥面、采样与拆除预览');

{
  const preview = { ax: 31.32, ay: 29.79, bx: 31.41, by: 30.1, cx: 31.18, cy: 30.1 };
  const fenceCells = [{ x: 31, y: 30, paths: [[{ x: .32, y: -.21 }, { x: .41, y: .1 }]] }];
  for (const type of ['fence_iron', 'wall_stone', 'community_fence'] as const) {
    const result = plan(type, { road: { ...base.road, active: true, preview, fenceCells } });
    assert.ok(result?.fence && result.curve === preview && result.tiles === fenceCells);
  }
  const layers = createCityLayers();
  const fenced = structuredClone(grid);
  const a = { x: -.42, y: -.22 }, b = { x: .45, y: .31 };
  const wall = fenced[30][31].building;
  Object.assign(wall, { type: 'community_fence', constructionProgress: 100, fencePaths: [[a, b]] });
  layers.sync(fenced, 0);
  const camera = new THREE.PerspectiveCamera(54, 1.65, .025, 300);
  camera.position.set(31, 2, 33);
  camera.lookAt(31, 4 * TERRAIN_STEP_3D, 30);
  layers.updateDetails(camera, false);
  const mesh = layers.buildings.getObjectByName('Detail local:community_fence') as THREE.InstancedMesh;
  assert.equal(mesh.count, 1);
  const transform = new THREE.Matrix4();
  mesh.getMatrixAt(0, transform);
  for (const [i, p] of [a, b].entries()) {
    const end = new THREE.Vector3(i - .5, 0, 0).applyMatrix4(transform);
    close(end.x, 31 + p.x);
    close(end.z, 30 + p.y);
    close(end.y, (4 + p.x) * TERRAIN_STEP_3D);
  }
  const corner = fenced.map(row => row.slice());
  corner[30][31] = { ...fenced[30][31], building: { ...wall, fencePaths: [[a, b], [a, { x: -.5, y: .25 }]] } };
  assert.ok(layers.sync(corner, 0));
  assert.equal(mesh.count, 2, '同一格续建转角应刷新模型');
  layers.sync(grid, 0);
  assert.equal(mesh.count, 0);
  for (const group of [layers.terrain, layers.roads, layers.buildings]) disposeGroup(group);
  console.log('✓ 3D 自由围栏曲线预览、坡地斜线、续建转角和拆除');
}
