import assert from 'node:assert/strict';
import * as THREE from 'three';
import { captureBlueprint, applyBlueprintToState, loadBlueprints } from '@/games/isocity/blueprints';
import {
  deckLevel, elevatedRoadConnections, hasRampPair, rampHeightAt, roadLayers, type RoadAccess, type DeckLevel,
} from '@/games/isocity/elevated';
import { buildElevatedRoadPath, planElevatedRoad } from '@/games/isocity/elevatedRoadPlan';
import { buildElevatedRoad, createInitialGameState } from '@/lib/simulation';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { levelFromMeters, levelMeters } from '@/games/isocity/roadHeight';
import { buildPreview } from '@/components/game/roam/buildPreview';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createEditorLayer } from '@/components/game/roam/editorLayer';
import { approachHeight, describeElevatedPlan, sketchAnchor, sketchElevatedPath, snapElevatedPoint } from '@/components/game/elevatedSketch';
import { commitFreeRoad } from '@/games/isocity/roadNet';
import { commitRoadBridge } from '@/components/game/trackDrag';
import type { GameState } from '@/types/game';
import type { FreeRoadDraft } from '@/games/isocity/roadNet';

const size = 48;
const empty = createInitialGameState(size, '立交测试', 'plain', 3);
for (const tile of empty.grid.flat()) {
  tile.heightLevel = 0;
  tile.building.type = 'grass';
  tile.zone = 'none';
}
const make = (state: GameState, draft: FreeRoadDraft, height: DeckLevel, access: RoadAccess = 'both') => {
  const path = buildElevatedRoadPath(state.grid, draft, height, access);
  const plan = planElevatedRoad(state.grid, path, 'elevated_highway');
  assert.ok(plan.ok, plan.ok ? '' : plan.reason);
  return { path, plan, built: buildElevatedRoad(state, path, 'elevated_highway') };
};
const base = structuredClone(empty);
for (const [x, y] of [[3, 29], [44, 29], [31, 3], [31, 44], [15, 44]]) base.grid[y][x].building.type = 'road';
const lower = make(base, { ax: 3, ay: 29, bx: 44, by: 29 }, 1).built;
const cross = make(lower, { ax: 31, ay: 3, bx: 31, by: 44 }, 3).built;
const city = createCityLayers();
city.sync(cross.grid, 0);
const scene = new THREE.Scene();
const editor = createEditorLayer(scene, city);
const ray = new THREE.Raycaster(new THREE.Vector3(31.03, 10, 29.05), new THREE.Vector3(0, -1, 0));
assert.equal(editor.pick(ray)?.level, 3);
assert.equal(editor.pick(ray, true)?.level, 0);
const preview = scene.getObjectByName('Construction preview') as THREE.Mesh;
const draft = { ax: 15, ay: 29, bx: 31, by: 14, cx: 16, cy: 14 };
const { path, plan, built } = make(cross, draft, 1, 'link');
assert.equal(path[0].height, 3);
assert.equal(elevatedRoadConnections(built.grid, size, 15, 29, 1).east, true);
const down = make(cross, { ax: 31, ay: 14, bx: 15, by: 29, cx: 16, cy: 14 }, 2, 'link');
assert.deepEqual(down.path.map(p => [p.x, p.y]).reverse(), path.map(p => [p.x, p.y]));
for (let y = 25; y <= 28; y++) {
  const a = built.grid[y][15].elevated!, b = down.built.grid[y][15].elevated!;
  assert.equal(a.baseLevel, 1);
  assert.equal(a.oneWay?.to, b.oneWay?.from);
  assert.equal(rampHeightAt(a, .5), rampHeightAt(b, .5));
}
const input = {
  state: { ...cross, selectedTool: 'elevated_highway' as const }, hover: null, selectedTile: null,
  pickingTool: false, blueprintStamp: null, drag: null, linear: false, zoning: false, brush: [],
  terrain: { active: false, preview: null, invalid: false },
  road: { active: true, height: 1 as const, access: 'link' as const, preview: draft, invalid: false,
    sketch: null, elevated: { path, plan } },
};
editor.preview(buildPreview(input));
assert.ok(preview.visible);
const positions = preview.geometry.getAttribute('position');
const heights = Array.from({ length: preview.geometry.drawRange.count * 2 / 3 }, (_, i) => positions.getY(i));
assert.ok(Math.abs(Math.min(...heights) - .36) < .001 && Math.abs(Math.max(...heights) - 1.094) < .001);
assert.ok(new Set(heights).size > 18, '施工预览平顺衔接两个桥面');
const removal = buildPreview({ ...input, state: { ...built, selectedTool: 'bulldoze' },
  road: { ...input.road, active: false }, hover: { x: 15, y: 27 } });
assert.equal(removal?.tiles.length, 4);
for (const deckHeight of [1, 3]) {
  const sample = buildPreview({ ...input, state: cross, pickingTool: true, road: { ...input.road, active: false },
    hover: { x: 31, y: 29, elevated: true, deckHeight } });
  assert.equal(sample?.level, deckHeight, '多层高架取样预览应落在点中的桥面');
}
// 地面路头位于格边，隔着半格点击也能吸附，斜视下圆心不应悬在一层高架上。
const free = commitFreeRoad(empty, { ax: 10.2, ay: 35, bx: 10.2, by: 20.55, kind: 'road' });
assert.ok(free.ok);
const at = snapElevatedPoint(free.state.grid, free.state.roadNet, { x: 10.24, y: 19.96 }, { x: 10, y: 20 }, 1, 'both');
assert.deepEqual(at, { x: 10, y: 21 });
const start = sketchAnchor(free.state.grid[at.y][at.x], 1, 'both');
assert.ok(start.attached);
assert.equal(start.level, 0);
const snapPreview = buildPreview({ ...input, state: { ...free.state, selectedTool: 'elevated_road' },
  road: { ...input.road, access: 'both', preview: null, elevated: null }, hover: at });
assert.equal(snapPreview?.handles?.levels?.[0], 0);
assert.equal(snapPreview?.color, 0x43efbc);
const curved = make(free.state, { ax: at.x, ay: at.y, bx: 18, by: 16, cx: at.x, cy: 16 }, 1);
assert.match(describeElevatedPlan(curved.plan, curved.path, free.state.grid, 1, 'both', false), /地面路.*7\.2 米.*自动接地.*平均坡度 18%/);
assert.equal(approachHeight(cross.grid, { ax: 31, ay: 16, bx: 43, by: 16 }, 1, 'exit'), 3);
assert.equal(sketchAnchor(empty.grid[3][3], 2, 'both', true).level, 2);
assert.equal(sketchAnchor(empty.grid[3][3], 2, 'both', false).level, 0);
console.log('✓ 格边自由路头吸附、地面起笔、短弯自动接地、高速出口自动匹配层高');
// 主线按小数米降坡，预览要使用每格自己的桥面高度，不能全段都取低端高度。
const high = levelFromMeters(17.7), low = levelFromMeters(9.5);
const descent = { ax: 5, ay: 13, bx: 29, by: 13 };
const graded = sketchElevatedPath(empty.grid, descent, low, 'both', true, high);
const gradedPlan = planElevatedRoad(empty.grid, graded, 'elevated_highway');
assert.ok(gradedPlan.ok && gradedPlan.slopes === 1);
assert.match(describeElevatedPlan(gradedPlan, graded, empty.grid, low, 'both', true), /17\.7 米 ↔ 9\.5 米.*平均坡度 13\.67%/);
const gradedState = buildElevatedRoad(empty, graded, 'elevated_highway');
city.sync(empty.grid, 0);
const grading = buildPreview({ ...input, state: { ...empty, selectedTool: 'elevated_highway' }, road: {
  ...input.road, access: 'both', keepDeck: true, height: low, startHeight: high, preview: descent,
  elevated: { path: graded, plan: gradedPlan },
}});
assert.deepEqual(grading?.handles?.levels, [high, low]);
editor.preview(grading);
const gradedPoints = preview.geometry.getAttribute('position');
const ys = Array.from({ length: preview.geometry.drawRange.count * 2 / 3 }, (_, i) => gradedPoints.getY(i));
assert.ok(Math.min(...ys) >= .474 && Math.max(...ys) >= .884 && new Set(ys).size > 11);
city.sync(gradedState.grid, 0);
for (const [x, h] of [[5, high], [29, low]]) {
  const hit = editor.pick(new THREE.Raycaster(new THREE.Vector3(x, 12, 13), new THREE.Vector3(0, -1, 0)));
  assert.equal(hit?.level, h);
}
assert.equal(approachHeight(gradedState.grid, { ax: 5, ay: 13, bx: 5, by: 33 }, 1, 'entrance'), high);
const extension = { ax: 29, ay: 13, bx: 29, by: 37 };
const attached = sketchElevatedPath(gradedState.grid, extension, 1, 'both', false, 1, low);
assert.equal(attached[0].height, low);
assert.ok(planElevatedRoad(gradedState.grid, attached, 'elevated_road').ok);
for (const [a, b] of [[0, high], [high, 0], [low, high]]) {
  const route = sketchElevatedPath(empty.grid, descent, b, 'both', true, a);
  const proposal = planElevatedRoad(empty.grid, route, 'elevated_highway');
  assert.ok(proposal.ok);
  const ghost = buildPreview({ ...input, state: { ...empty, selectedTool: 'elevated_highway' }, road: {
    ...input.road, access: 'both', keepDeck: true, height: high, startHeight: a,
    preview: descent, elevated: { path: route, plan: proposal },
  }});
  assert.deepEqual(ghost?.handles?.levels?.map(levelMeters), [levelMeters(a), levelMeters(b)]);
}
console.log('✓ 17.7 米降至 9.5 米的预览、均坡、3D 拾取、单端接地及续接');
editor.dispose();
for (const group of [city.terrain, city.roads, city.buildings]) disposeGroup(group);
console.log('✓ 3D 拾取、架空曲线联络匝道、施工预览和整段拆除');

const complete = make(built, { ax: 15, ay: 29, bx: 15, by: 44 }, 1, 'exit').built;
for (let x = 5; x <= 8; x++) complete.grid[5][x].building.type = 'water';
const bridge = commitRoadBridge(complete, { ax: 2, ay: 5, bx: 12, by: 5, kind: 'road_oneway' });
assert.ok(bridge?.ok);
const loaded = decompressGameState(compressGameState(bridge.state));
assert.ok(loaded?.grid);
const grid = loaded.grid;
assert.equal(grid[5][7].building.roadDirection, 'south');
assert.deepEqual(roadLayers(grid[29][31]).map(deckLevel), [1, 3]);
for (const { x, y } of path) {
  const a = built.grid[y][x].elevated!, b = grid[y][x].elevated!;
  assert.deepEqual(b.oneWay, a.oneWay);
  assert.equal(deckLevel(b), deckLevel(a));
  assert.equal(!!b.curve, !!a.curve);
  if (a.ramp) {
    assert.equal(b.baseLevel, 1);
    assert.ok(hasRampPair(grid, x, y));
    assert.equal(rampHeightAt(b, .5), rampHeightAt(a, .5));
  }
}
assert.ok(hasRampPair(grid, 15, 26));
const capture = (x: number, y: number, width: number, height: number) =>
  captureBlueprint({ grid, gridSize: size, originX: x, originY: y, width, height, name: '高架' });
assert.equal(capture(15, 25, 1, 3).ok, false);
const ramp = capture(15, 25, 1, 5), stack = capture(31, 29, 1, 1);
assert.ok(ramp.ok && stack.ok);
const saved = JSON.stringify([ramp.slot, stack.slot]);
Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: { getItem: () => saved } } });
const slots = loadBlueprints();
Reflect.deleteProperty(globalThis, 'window');
const copy = applyBlueprintToState(empty, slots[0], 10, 10);
const upper = applyBlueprintToState(empty, slots[1], 10, 10);
assert.ok(copy.ok && upper.ok);
assert.ok(hasRampPair(copy.state.grid, 10, 12));
assert.equal(copy.state.grid[12][10].elevated?.baseLevel, 1);
assert.ok(copy.state.grid[12][10].elevated?.oneWay);
assert.deepEqual(roadLayers(upper.state.grid[10][10]).map(deckLevel), [1, 3]);
console.log('✓ 分享恢复、跨水单行道、蓝图保存与复用');
