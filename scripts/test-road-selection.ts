import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildElevatedRoadPath } from '@/games/isocity/elevatedRoadPlan';
import { renameRoad } from '@/games/isocity/roadNames';
import { commitFreeRoad } from '@/games/isocity/roadNet';
import { buildElevatedRoad, createInitialGameState } from '@/lib/simulation';
import { pickRoad, roadContains, roadOptions, roadSelection, selectRoad } from '@/components/game/roadSelection';
import { buildPreview } from '@/components/game/roam/buildPreview';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createEditorLayer } from '@/components/game/roam/editorLayer';
import { DECK_HEIGHT } from '@/components/game/roam/interchange';
import { ROAD_HALF_WIDTH } from '@/components/game/streetDimensions';
import type { SamplePoint } from '@/components/game/toolSampling';
import type { GameState } from '@/types/game';

const state = createInitialGameState(32, '道路选择', 'plain', 83);
state.selectedTool = 'select';
for (const tile of state.grid.flat()) {
  tile.building.type = 'grass';
  tile.zone = 'none';
  tile.heightLevel = 0;
}
const scene = new THREE.Scene();
const city = createCityLayers();
const editor = createEditorLayer(scene, city);
const fill = scene.getObjectByName('Construction preview') as THREE.Mesh;
const outline = scene.getObjectByName('Selection outline') as THREE.Mesh<THREE.InstancedBufferGeometry>;
const corners = scene.getObjectByName('Selection corners')!;
function show(state: GameState, selectedTile: SamplePoint) {
  const p = buildPreview({
    state, selectedTile, hover: null, pickingTool: false, blueprintStamp: null, drag: null, linear: false, zoning: false, brush: [],
    road: { active: false, preview: null, invalid: false, sketch: null, elevated: null },
    terrain: { active: false, preview: null, invalid: false },
  });
  assert.ok(p?.selection && p.road);
  editor.preview(p);
  assert.ok(fill.visible && outline.visible && !corners.visible, '道路使用连续填色，两侧描边，无建筑角标');
  const pos = fill.geometry.getAttribute('position');
  return Array.from({ length: fill.geometry.drawRange.count / 6 * 4 }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i));
}

const junction = { x: 12, y: 12, elevated: false };
const { grid } = state;
for (let i = 3; i <= 20; i++) {
  grid[12][i].building.type = 'road';
  grid[i][12].building.type = 'road';
  grid[12][i].elevated = { type: 'road' };
  const top = { type: 'highway' as const, height: 3 };
  if (i === 12) grid[i][12].upperRoads = [top];
  else grid[i][12].elevated = top;
}
grid[13][15].elevated = { type: 'road', height: 1 };
grid[12][23].building.type = 'road';
grid[2][2].building.type = 'house_small';
assert.equal(roadSelection(state, { x: 2, y: 2 }), undefined);
city.sync(grid, 0);
editor.preview({ tiles: [{ x: 2, y: 2 }], selection: true, valid: true });
assert.ok(corners.visible);
const horizontal = pickRoad(state, junction, { x: 12.35, y: 12 });
const vertical = pickRoad(state, junction, { x: 12, y: 12.35 });
const ground = roadSelection(state, horizontal);
assert.ok(ground?.layer === 'ground' && ground.cells.length === 18);
assert.equal(roadContains(ground, { x: 23, y: 12 }), false, '不跨越缺口');
assert.ok(show(state, horizontal).every(p => Math.abs(p.z - 12) < .18 && p.y < .01));
assert.ok(show(state, vertical).every(p => Math.abs(p.x - 12) < .18 && p.y < .01));
const upper = { ...junction, elevated: true, deckHeight: 3 };
const lower = { ...upper, deckHeight: 1 };
assert.ok(show(state, upper).every(p => Math.abs(p.x - 12) < .40 && Math.abs(p.y - DECK_HEIGHT * 3) < 1e-5));
assert.ok(show(state, lower).every(p => Math.abs(p.z - 12) < ROAD_HALF_WIDTH.road + 1e-5 && Math.abs(p.y - DECK_HEIGHT) < 1e-5));
assert.equal(roadContains(roadSelection(state, lower)!, upper), false, '立交同格不同层');
console.log('✓ 3D 路口分向、双层桥面、支路、建筑角标和断路');

const free = commitFreeRoad(state, { ax: 4, ay: 27, bx: 20, by: 27, cx: 12, cy: 21, kind: 'avenue' });
assert.ok(free.ok);
const cross = commitFreeRoad(free.state, { ax: 12, ay: 21, bx: 12, by: 29, kind: 'road' });
assert.ok(cross.ok);
const at = { x: 12, y: 24, elevated: false };
const picked = pickRoad(cross.state, at, { x: 12.33, y: 24 });
const road = roadSelection(cross.state, picked);
assert.ok(road?.layer === 'vector' && road.edges.length === 2);
assert.ok(road.edges.every(e => e.kind === 'avenue'));
const { choices, selected } = roadOptions(cross.state, picked);
const named = renameRoad(cross.state, selected.target, '滨河大道');
assert.deepEqual(Object.values(named.roadNet!.edges).filter(e => e.roadName).map(e => e.id), road.edges.map(e => e.id));
const other = selectRoad(picked, choices.find(c => c.kind === 'road')!.target);
city.sync(cross.state.grid, 0);
const points = show(cross.state, picked);
assert.ok(points.some(p => p.x < 4) && points.some(p => p.x > 20) && points.every(p => p.z > 23));
assert.ok(show(cross.state, other).every(p => Math.abs(p.x - 12) < .18));
console.log('✓ 自由路按实际点击方向跨越切分点，选区与改名范围一致，面板切换道路');

const draft = { ax: 2, ay: 4, bx: 26, by: 26, cx: 26, cy: 4 };
const path = buildElevatedRoadPath(grid, draft);
const built = buildElevatedRoad(state, path, 'elevated_road');
assert.notEqual(built, state);
city.sync(built.grid, 0);
const mid = path[Math.floor(path.length / 2)];
const bridge = show(built, { ...mid, elevated: true });
assert.ok(bridge.some(p => p.y < .01) && bridge.some(p => p.y > .35));
assert.ok(bridge.some(p => p.z > 23) && bridge.some(p => p.x < 5), '弯道延伸至两侧坡脚');
editor.preview(null);
assert.ok(!fill.visible && !outline.visible && !corners.visible);
editor.dispose();
for (const group of [city.terrain, city.roads, city.buildings]) disposeGroup(group);
console.log('✓ 3D 弯桥、坡道与取消选择');
