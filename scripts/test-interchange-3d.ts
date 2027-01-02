import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { renameRoad, roadNameChoices } from '@/games/isocity/roadNames';
import { streetName } from '@/games/isocity/feedback/events';
import { CityLabels3D } from '@/components/game/roam/CityLabels3D';
import { citizenRoadHeight, type CitizenTarget } from '@/components/game/citizenMap';
import { moveWalk, startWalk } from '@/components/game/roam/walkSurface';
import { levelFromMeters, MAX_DECKS, MIN_CLEARANCE_METERS, rampSpan } from '@/games/isocity/roadHeight';
import { buildElevatedRoadPath, planElevatedRoad } from '@/games/isocity/elevatedRoadPlan';
import { deckLevel, rampHeightAt, type DeckLevel, type RoadAccess } from '@/games/isocity/elevated';
import { createInitialGameState, buildElevatedRoad } from '@/lib/simulation';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createRoads } from '@/components/game/roam/landscape';
import { DECK_HEIGHT, deckSections } from '@/components/game/roam/interchange';
import { roadPose } from '@/components/game/roam/trafficPose';
import { getDirectionToTile } from '@/components/game/utils';
import type { GameState } from '@/types/game';

function flat() {
  const state = createInitialGameState(48);
  for (const tile of state.grid.flat()) tile.building.type = 'grass';
  return state;
}
function build(state: GameState, ax: number, ay: number, bx: number, by: number, height: DeckLevel,
  access: RoadAccess = 'both', bend?: { cx: number; cy: number }) {
  const path = buildElevatedRoadPath(state.grid, { ax, ay, bx, by, ...bend }, height, access);
  const plan = planElevatedRoad(state.grid, path, 'elevated_highway');
  assert.ok(plan.ok, plan.ok ? '' : plan.reason);
  return buildElevatedRoad(state, path, 'elevated_highway');
}
const ray = new THREE.Raycaster();
function heights(root: THREE.Group, x: number, z: number) {
  ray.set(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0));
  return ray.intersectObjects(root.children, true).filter(h => h.object.renderOrder === 5).map(h => h.point.y);
}
function near(root: THREE.Group, x: number, z: number, y: number) {
  const hits = heights(root, x, z);
  assert.ok(hits.some(h => Math.abs(h - y) < .004), `桥面 (${x},${z}) 缺少高度 ${y}，实际 ${hits}`);
}

// Cross the regional boundary on a high span above a lower road and an existing ground route.
const state = flat();
for (const [x, z] of [[3, 32], [44, 32], [32, 3], [32, 44], [32, 32], [19, 10], [39, 12], [3, 10], [44, 10]]) {
  state.grid[z][x].building.type = 'road';
}
const lower = build(state, 3, 32, 44, 32, 1);
const both = build(lower, 32, 3, 32, 44, 3);
const crossing = roadNameChoices(both, 32, 32);
assert.deepEqual(crossing.map(c => c.target.layer === 'elevated' ? c.target.height : 0), [0, 1, 3]);
const named = renameRoad(renameRoad(both, crossing[1].target, '一层高速'), crossing[2].target, '三层高速');
assert.equal(named.grid[32][32].building.roadNames, undefined);
assert.equal(named.grid[32][32].elevated?.roadNames?.x, '一层高速');
assert.equal(named.grid[32][32].upperRoads?.[0].roadNames?.y, '三层高速');
assert.equal(both.grid[32][32].upperRoads?.[0].roadNames, undefined);
assert.equal(roadNameChoices(named, 32, 21)[0].name, '三层高速');
const cleared = renameRoad(named, { layer: 'elevated', axis: 'y', x: 32, y: 21 }, '');
assert.equal(cleared.grid[32][32].upperRoads?.[0].roadNames, undefined);
assert.equal(cleared.grid[32][32].elevated, named.grid[32][32].elevated);
assert.equal(streetName(named, { x: 32, y: 32 }, 3), '三层高速');
assert.equal(citizenRoadHeight({ x: 32, y: 32, roadLevel: 3 }, named.grid), 3);
const labels = renderToStaticMarkup(createElement(CityLabels3D, {
  state: named, mobile: false, viewport: { width: 1200, height: 1000 },
  scene: { project: ({ x, y, roadLevel }: CitizenTarget) => ({ x: 20 * x, y: 20 * y - 40 * (roadLevel ?? 0) }) },
  view: { angle: 0, center: { gridX: 24, gridY: 24 }, corners: [
    { gridX: 0, gridY: 0 }, { gridX: 48, gridY: 0 }, { gridX: 48, gridY: 48 }, { gridX: 0, gridY: 48 },
  ] },
}));
assert.equal(labels.match(/一层高速/g)?.length, 1);
assert.equal(labels.match(/三层高速/g)?.length, 1);
console.log('✓ 互通各层独立命名、清除、地图投影与拥堵地名');
const city = createCityLayers();
assert.ok(city.sync(lower.grid, 0));
assert.ok(city.sync(both.grid, 0));
const roads = createRoads(both.grid, 0);
for (const group of [roads, city.roads]) {
  for (const level of [1, 3]) near(group, 32.07, 32.08, DECK_HEIGHT * level);
  for (const x of [31.49, 31.51]) near(group, x, 32.08, DECK_HEIGHT);
  for (const z of [31.49, 31.51]) near(group, 32.08, z, DECK_HEIGHT * 3);
  near(group, 32 + .4, 25.25, DECK_HEIGHT * 3 + .045);
  group.traverse(mesh => {
    if (!(mesh instanceof THREE.InstancedMesh) || mesh.name !== 'Street structures') return;
    for (let i = 0; i < mesh.count; i++) {
      const p = new THREE.Vector3().fromArray(mesh.instanceMatrix.array, i * 16 + 12);
      assert.ok(Math.hypot(p.x - 32, p.z - 32) > .16, '交叉处不得把桥墩放在下层车道中央');
    }
  });
}
for (let index = 0; index < 6; index++) {
  const e = both.grid[4 + index][32].elevated!;
  assert.equal(deckLevel(e), 3);
  for (let j = 0; j < 20; j++) {
    const t = (j + .5) / 20;
    near(roads, 32.07, 3.5 + index + t, .006 + (3 * DECK_HEIGHT - .006) * rampHeightAt(e, t) / 3);
  }
}
disposeGroup(roads);

// Only the upper layer changes. The lower deck instance and the land tile remain untouched.
const edit = both.grid.slice();
edit[32] = edit[32].slice();
edit[32][32] = { ...edit[32][32], upperRoads: [{ type: 'highway', height: 2 }] };
assert.ok(city.sync(edit, 0), '只改上层桥面高度也需刷新所在分区');
near(city.roads, 32.07, 32.08, DECK_HEIGHT * 2);
assert.ok(!city.sync(edit, 1), '昼夜变化不重建桥面');
for (const group of [city.terrain, city.roads, city.buildings]) disposeGroup(group);
console.log('✓ 高架实际路面、六格坡、护栏、桥墩避让和区域缓存');

for (const access of ['entrance', 'exit'] as const) {
  const built = build(lower, 19, 10, 19, 32, 1, access);
  const scene = createRoads(built.grid, 0);
  const sign = scene.getObjectByName('Highway ' + access);
  assert.ok(sign instanceof THREE.InstancedMesh && sign.count === 1);
  const pose = new THREE.Matrix4();
  sign.getMatrixAt(0, pose);
  assert.equal(Math.sign(pose.elements[10]), access === 'exit' ? 1 : -1, '标牌正面应朝向来车');
  assert.equal(!!scene.getObjectByName('Highway diverge'), access === 'exit');
  // The curved apron widens at the mainline, then returns to ramp width at the seam.
  for (const side of [-1, 1]) {
    near(scene, 19 + side * .215, 31.59, DECK_HEIGHT);
    near(scene, 19 + side * .216, 31.57, DECK_HEIGHT + .045);
    assert.ok(!heights(scene, 19 + side * .215, 31.54).length);
    assert.ok(heights(scene, 19 + side * .159, 31.59).every(y => y <= DECK_HEIGHT + .005),
      '喇叭口不能残留横穿路面的直护栏');
    const path = [{ x: 19 + side, y: 32 }, { x: 19, y: 32 }, { x: 19, y: 31 }];
    if (access === 'entrance') path.reverse();
    for (let i = 0; i < 2; i++) {
      const { x, y } = path[i];
      const direction = getDirectionToTile(x, y, path[i + 1].x, path[i + 1].y)!;
      for (let j = 0; j < 20; j++) {
        const p = roadPose({ tileX: x, tileY: y, path, pathIndex: i, direction, level: 1, progress: j / 20 }, built.grid);
        const hits = heights(scene, p.x, p.z);
        assert.ok(hits.length && Math.abs(Math.max(...hits) - DECK_HEIGHT) < .005, '转向车道下必须有连续路面且没有护栏');
      }
    }
  }
  for (let z = 13; z < 32; z++) {
    near(scene, 19.07, z, DECK_HEIGHT);
    near(scene, 19.159, z, DECK_HEIGHT + .045);
    assert.ok(!heights(scene, 19.3, z).length, '出入口不沿用双向高速路宽');
  }
  disposeGroup(scene);
}
const curved = build(lower, 39, 12, 26, 32, 1, 'exit', { cx: 32, cy: 22 });
const scene = createRoads(curved.grid, 0);
let sampled = 0;
for (const { x, y, elevated: e } of curved.grid.flat()) {
  if (!e?.curve || !e.oneWay) continue;
  const path = deckSections(curved.grid, x, y, e)[0];
  const p = path[Math.floor(path.length / 2)];
  near(scene, p.x - p.tz * .06, p.z + p.tx * .06, DECK_HEIGHT);
  sampled++;
}
assert.ok(sampled > 5);
disposeGroup(scene);
console.log('✓ 出入口标牌朝向、导流提示、单向匝道路宽和曲线桥面');

// The same low-end cross-section meets a first-level deck in either travel direction.
const parallel = build(lower, 3, 10, 44, 10, 3);
for (const up of [true, false]) {
  const linked = build(parallel, 19, up ? 32 : 10, 19, up ? 10 : 32, 3, 'link');
  const ramp = renameRoad(linked, roadNameChoices(linked, 19, 20)[0].target, '跨层联络线');
  assert.equal(roadNameChoices(ramp, 19, 31)[0].name, '跨层联络线');
  for (const end of [10, 32]) assert.equal(ramp.grid[end][19].elevated?.roadNames, undefined);
  const scene = createRoads(linked.grid, 0);
  const sign = scene.getObjectByName('Highway link');
  assert.ok(sign instanceof THREE.InstancedMesh && sign.count === 1);
  const pose = new THREE.Matrix4();
  sign.getMatrixAt(0, pose);
  assert.equal(Math.sign(pose.elements[10]), up ? 1 : -1);
  assert.ok(!scene.getObjectByName('Highway entrance') && !scene.getObjectByName('Highway exit'));
  near(scene, 19.07, 31.52, DECK_HEIGHT);
  near(scene, 19.159, 31.52, DECK_HEIGHT + .045);
  assert.ok(!heights(scene, 19.32, 31.52).length, '低端分流口也应使用单向匝道宽度');
  for (let i = 0; i < 4; i++) {
    const e = linked.grid[31 - i][19].elevated!;
    assert.equal(e.baseLevel, 1);
    for (let j = 0; j < 20; j++) {
      const t = (j + .5) / 20;
      const y = rampHeightAt(e, t) * DECK_HEIGHT;
      assert.ok(y > DECK_HEIGHT);
      near(scene, 19.07, 31.5 - i - t, y);
      near(scene, 19.159, 31.5 - i - t, y + .045);
    }
  }
  disposeGroup(scene);
}
console.log('✓ 联络匝道两端、单向标志和四格架空坡道');

function span(state: GameState, ax: number, ay: number, bx: number, by: number, start: number, end = start) {
  const path = buildElevatedRoadPath(state.grid, { ax, ay, bx, by }, levelFromMeters(end), 'both', true, levelFromMeters(start));
  const plan = planElevatedRoad(state.grid, path, 'elevated_highway');
  assert.ok(plan.ok, plan.ok ? '' : plan.reason);
  return buildElevatedRoad(state, path, 'elevated_highway');
}
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
for (const [low, high] of [[1, 1.1], [6.8, 18.3], [7.6, 36]]) {
  const a = levelFromMeters(low), b = levelFromMeters(high);
  const count = rampSpan(b, a);
  for (const reverse of [false, true]) {
    const built = reverse ? span(flat(), 42, 17, 4, 17, high, low) : span(flat(), 4, 17, 42, 17, low, high);
    const roads = createRoads(built.grid, 0);
    const lowChoice = roadNameChoices(built, 4, 17)[0];
    const named = renameRoad(built, lowChoice.target, '滨河高架');
    const other = roadNameChoices(named, 41, 17)[0];
    assert.equal(other.name, '滨河高架');
    assert.equal(renameRoad(named, other.target, '').grid[17][4].elevated?.roadNames, undefined);
    assert.equal(streetName(named, { x: 5, y: 17 }, a), '滨河高架');
    for (let i = 0; i < count; i++) {
      const e = built.grid[17][5 + i].elevated!;
      assert.equal(e.baseLevel, a);
      assert.ok(!e.oneWay);
      const path = deckSections(built.grid, 5 + i, 17, e)[0];
      close(path[0].half, .39);
      close(path[0].y, rampHeightAt(e, 0) * DECK_HEIGHT);
      const center = { x: 5 + i, y: 17 };
      for (const sign of [-1, 1]) {
        const roadLevel = sign > 0 ? a : b;
        const edge = citizenRoadHeight({ x: center.x + sign * .5, y: center.y, roadCenter: center, roadLevel }, built.grid);
        close(edge, rampHeightAt(e, sign > 0 ? 1 : 0));
        for (const progress of [0, .125, .25, .375, .499]) {
          const pose = roadPose({ tileX: 5 + i, tileY: 17, direction: sign > 0 ? 'south' : 'north',
            progress, level: roadLevel }, built.grid);
          close(pose.lift + .006, DECK_HEIGHT * rampHeightAt(e, .5 + progress * sign));
          assert.ok(pose.slope * sign > 0);
          near(roads, pose.x, pose.z, pose.lift + .006);
        }
      }
    }
    const start = startWalk(built, 4, 17)!;
    close(start.y, low / 20 + .082);
    assert.ok(moveWalk(built, start, 0, 1).z < 17.4, '最低桥面也不能从侧面穿过护栏');
    const top = moveWalk(built, start, 20, 0);
    close(top.x, 24);
    close(top.y, high / 20 + .082);
    close(moveWalk(built, top, -20, 0).y, start.y);
    disposeGroup(roads);
  }
}
console.log('✓ 0.1 米级双向坡、桥宽、行车俯仰、步行、反馈定位和连续路名');

let stack = flat();
stack.stats.money = 1e6;
stack.grid[22][22].building.type = 'road';
for (let i = 1; i <= MAX_DECKS; i++) {
  const m = i * MIN_CLEARANCE_METERS;
  const tooClose = buildElevatedRoadPath(stack.grid,
    { ax: 5, ay: 22, bx: 42, by: 22 }, levelFromMeters(m - .1), 'both', true);
  const invalid = planElevatedRoad(stack.grid, tooClose, 'elevated_highway');
  assert.ok(!invalid.ok && invalid.reason.includes('净空'));
  stack = i % 2 ? span(stack, 5, 22, 42, 22, m) : span(stack, 22, 5, 22, 42, m);
}
const stacked = createRoads(stack.grid, 0);
const levels = roadNameChoices(stack, 22, 22).filter(c => c.target.layer === 'elevated');
assert.equal(levels.length, MAX_DECKS);
for (let i = 1; i <= MAX_DECKS; i++) {
  const h = i * MIN_CLEARANCE_METERS / 20;
  near(stacked, 22.07, 22.07, h);
  const walker = startWalk(stack, 22, 22, h + .09)!;
  close(walker.y, h + .082);
  const after = moveWalk(stack, walker, i % 2 ? 3 : 0, i % 2 ? 0 : 3);
  close(after.y, walker.y);
  close(after.x + after.z, 47);
}
close(startWalk(stack, 22, 22, .1)!.y, .088);
disposeGroup(stacked);
console.log('✓ 六层桥面和地面各自可达，净空少 0.1 米时拒绝施工');

const exit = build(lower, 19, 10, 19, 32, 1, 'exit');
for (const gap of [6, 9.5]) {
  const overhead = span(exit, 19, 23, 19, 41, 7.2 + gap);
  const roads = createRoads(overhead.grid, 0);
  assert.equal(!!roads.getObjectByName('Highway diverge'), gap === 9.5, '上方桥梁需为下层指路标牌留出足够净空');
  disposeGroup(roads);
}
console.log('✓ 分流标牌按梁底净空避让');
