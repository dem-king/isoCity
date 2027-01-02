// 高架层（高架铁路 / 高铁 / 高架道路 / 上下匝道 / 立交分层通行）自测脚本
// 运行：npm run test:elevated
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRoads } from '@/components/game/roam/landscape';
import { disposeGroup } from '@/components/game/roam/cityLayers';
import { roadPose, railPose } from '@/components/game/roam/trafficPose';
import { DECK_HEIGHT } from '@/components/game/roam/interchange';
import { buildStraightPath, trackPreview } from '@/components/game/trackDrag';
import { createInitialGameState, placeBuilding, bulldozeTile, buildElevatedRoad, placeWaterTerraform } from '@/lib/simulation';
import {
  isRailTile,
  isRailStationTile,
  isGroundRailAt,
  countRailTiles,
  findPathOnRails,
  findRailStations,
  getAdjacentRail,
} from '@/components/game/railSystem';
import { spawnTrain, spawnHighSpeedTrain, updateTrain } from '@/components/game/trainSystem';
import { isElevatedRoadJunction } from '@/components/game/elevatedRoadTraversal';
import {
  findDrivingPath,
  isRoadTile,
  isMotorRoadAtLevel,
  canVehicleEnterCell,
  getDirectionOptionsAtLevel,
  getVehicleDirectionOptionsAtLevel,
  levelAfterLeavingTile,
  vehicleElevationUnits,
} from '@/components/game/utils';
import { buildElevatedRoadPath, planElevatedRoad } from '@/games/isocity/elevatedRoadPlan';
import { renameRoad, roadNameChoices } from '@/games/isocity/roadNames';
import { commitFreeRoad, reverseOneWayRoad } from '@/games/isocity/roadNet/apply';
import { getFreeGridConnections } from '@/games/isocity/roadNet/gridConnections';
import { TOOL_INFO } from '@/types/game';
import { type RoadLevel, activeElevatedCurve, elevatedCurvePoint, elevatedRailConnections, elevatedRoadConnections, rampTravelDirection, rampHighDirection, hasRampPair, connectsRampToGround } from '@/games/isocity/elevated';
import {
  buildRoadGraph,
  findRoadPath,
  nodeAtCoord,
  pathNodesToCoords,
} from '@/games/isocity/realism/roadGraph';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { ROAD_BUILDING_TYPES } from '@/lib/roadTypes';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useVehicleSystems, type VehicleSystemRefs, type VehicleSystemState } from '@/components/game/vehicleSystems';
import { computeClock } from '@/games/isocity/realism/clock';
import type { Car, CarDirection } from '@/components/game/types';
import type { GameState, Tool, BuildingType } from '@/types/game';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean, extra?: unknown) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.log(`  ✗ ${name}`, extra ?? '');
  }
}

function makeGrid(size: number, filler = 'grass') {
  const grid: any[] = [];
  for (let y = 0; y < size; y++) {
    const row: any[] = [];
    for (let x = 0; x < size; x++) {
      row.push({
        x, y, zone: 'none',
        building: {
          type: filler, level: 0, population: 0, jobs: 0, powered: true, watered: true,
          onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
        },
        landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
      });
    }
    grid.push(row);
  }
  return grid;
}

function flatState(size: number): GameState {
  const base = createInitialGameState(50, '高架测试');
  return {
    ...base,
    grid: makeGrid(size),
    gridSize: size,
    stats: { ...base.stats, money: 1e9 },
    selectedTool: 'select',
  } as GameState;
}

function put(state: GameState, x: number, y: number, tool: Tool, building: BuildingType): GameState {
  return placeBuilding({ ...state, selectedTool: tool }, x, y, building, null);
}

function vehicleProbe(refs: VehicleSystemRefs, state: VehicleSystemState) {
  type VehicleCallbacks = ReturnType<typeof useVehicleSystems>;
  function VehicleTest({ capture }: { capture: (callbacks: VehicleCallbacks) => void }) {
    capture(useVehicleSystems(refs, state));
    return null;
  }
  let vehicles!: VehicleCallbacks;
  renderToStaticMarkup(createElement(VehicleTest, { capture: (cb: VehicleCallbacks) => { vehicles = cb; } }));
  return vehicles;
}

const DIR_STEP: Record<string, { dx: number; dy: number }> = {
  north: { dx: -1, dy: 0 }, south: { dx: 1, dy: 0 }, east: { dx: 0, dy: -1 }, west: { dx: 0, dy: 1 },
};

// ---------------------------------------------------------------------------
console.log('0) 普通道路之间直接拖建高架');
{
  let s = flatState(16);
  const path = buildStraightPath({ x: 3, y: 5 }, { x: 12, y: 5 }, 'h');
  check('空地上预览两端引道和中间高架', trackPreview(s.grid, path, 'elevated_road').every((t, i) =>
    t === (i === 0 || i === path.length - 1 ? 'land' : 'valid')));
  s = put(s, 2, 5, 'road', 'road');
  s = put(s, 13, 5, 'road', 'road');
  for (let y = 2; y <= 8; y++) s = put(s, 7, y, 'road', 'road');
  const longer = put(put(s, 1, 5, 'road', 'road'), 14, 5, 'road', 'road');
  const overshoot = buildStraightPath({ x: 0, y: 5 }, { x: 15, y: 5 }, 'h');
  const snapped = buildElevatedRoad(longer, overshoot, 'elevated_road');
  check('拖过断头路一格时自动接到路端，不覆盖原路或多收费', hasRampPair(snapped.grid, 3, 5) && hasRampPair(snapped.grid, 12, 5) &&
    snapped.grid[5][0] === longer.grid[5][0] && snapped.stats.money === longer.stats.money - 10 * TOOL_INFO.elevated_road.cost);
  const before = s;
  s = buildElevatedRoad(s, path, 'elevated_road');
  const graph = buildRoadGraph(s.grid, s.gridSize, undefined, 1, 'traffic');
  const a = nodeAtCoord(graph, 2, 5, 0), b = nodeAtCoord(graph, 13, 5, 0);
  check('无需另建匝道，两端地面路可以双向通行', !!findRoadPath(graph, a, b) && !!findRoadPath(graph, b, a));
  const g = s.grid;
  check('居民逐格寻路同样能双向通过', findDrivingPath(g, 16, 2, 5, 13, 5)?.length === 12 &&
    findDrivingPath(g, 16, 13, 5, 2, 5)?.length === 12);
  check('地面和高架交叉处不能直接换层', !findRoadPath(graph, a, nodeAtCoord(graph, 7, 2)) &&
    findDrivingPath(g, 16, 2, 5, 7, 2) === null);
  check('原路端点不收费，整段仅付十格，未污染原地图', !before.grid[5][3].elevated &&
    before.stats.money - s.stats.money === 10 * TOOL_INFO.elevated_road.cost && !g[5][2].elevated);
  check('两格坡道自动定向，地面和主线各接正确一端', hasRampPair(g, 3, 5) && hasRampPair(g, 12, 5) &&
    connectsRampToGround(g[5][3], 'south') && !connectsRampToGround(g[5][4], 'south') &&
    !connectsRampToGround(g[5][3], 'east') && elevatedRoadConnections(g, 16, 5, 5).north &&
    !elevatedRoadConnections(g, 16, 4, 4).west);
  check('同一位置两方向车高相同、坡段接缝连续', vehicleElevationUnits(g, 16, 3, 5, 0, 1) === 0.5 &&
    vehicleElevationUnits(g, 16, 4, 5, 1, 1) === 0.5 && vehicleElevationUnits(g, 16, 4, 5, 0, 1) === 1 &&
    vehicleElevationUnits(g, 16, 3, 5, 0, 0.25) === vehicleElevationUnits(g, 16, 3, 5, 1, 0.75));
  check('不可在坡上铺路、造楼或挖水', put(s, 4, 5, 'road', 'road').grid === g &&
    put(s, 4, 5, 'house_small', 'house_small').grid === g && placeWaterTerraform(s, 4, 5) === s);
  const beside = put(s, 3, 4, 'road', 'road');
  check('坡道侧面不开放地面路口', !getVehicleDirectionOptionsAtLevel(beside.grid, 16, 3, 4, 0).includes('west'));
  const damaged = structuredClone(g);
  delete damaged[5][4].elevated;
  check('损坏的半坡不能通行', !canVehicleEnterCell(damaged, 16, 3, 5, 'south', 0) &&
    findDrivingPath(damaged, 16, 2, 5, 13, 5) === null);
  const demolished = bulldozeTile(s, 4, 5);
  check('拆一格坡道同时清理配对格，保留主线及原路', !demolished.grid[5][3].elevated && !demolished.grid[5][4].elevated &&
    !!demolished.grid[5][5].elevated && demolished.grid[5][2].building.type === 'road' && hasRampPair(g, 3, 5));
  const gap = bulldozeTile(s, 7, 5);
  const fixed = buildElevatedRoad(gap, [{ x: 7, y: 5 }], 'elevated_road');
  check('单击可修补高架缺口，保留桥下地面道路', !!fixed.grid[5][7].elevated && fixed.grid[5][7].building.type === 'road');
  const restored = decompressGameState(compressGameState(s))!.grid!;
  check('分享码保留每端高低段、轴向、坡向和通行能力', hasRampPair(restored, 4, 5) && hasRampPair(restored, 11, 5) &&
    findDrivingPath(restored, 16, 13, 5, 2, 5)?.length === 12);

  const broke = { ...before, stats: { ...before.stats, money: 599 } };
  check('预算不足整段拒绝', buildElevatedRoad(broke, path, 'elevated_road') === broke);
  const blocked = put(before, 8, 5, 'house_small', 'house_small');
  check('遇到建筑整段拒绝', buildElevatedRoad(blocked, path, 'elevated_road') === blocked);
  const wet = placeWaterTerraform(before, 4, 5);
  check('坡段不能落在水上', buildElevatedRoad(wet, path, 'elevated_road') === wet);
  const river = placeWaterTerraform(before, 8, 5);
  const over = buildElevatedRoad(river, path, 'elevated_road');
  check('主线能跨水且保留水面', !!over.grid[5][8].elevated && over.grid[5][8].building.type === 'water');
}
{
  let state = flatState(16);
  check('单击空地不再竖起孤立桥面或匝道', put(state, 5, 6, 'elevated_road', 'road').grid === state.grid &&
    put(state, 5, 6, 'ramp_up', 'road_ramp').grid === state.grid);
  const path = buildStraightPath({ x: 5, y: 12 }, { x: 5, y: 3 }, 'v');
  const standalone = buildElevatedRoad(state, path, 'elevated_highway');
  check('两端为空地时自动补地面引道和缓坡，按实际类型收费', standalone.grid[3][5].building.type === 'road' &&
    standalone.grid[12][5].building.type === 'road' && findDrivingPath(standalone.grid, 16, 5, 3, 5, 12)?.length === 10 &&
    state.stats.money - standalone.stats.money === 8 * TOOL_INFO.elevated_highway.cost + 2 * TOOL_INFO.road.cost);
  state = put(state, 5, 12, 'road', 'road');
  const short = path.slice(0, 6);
  check('太短无法落坡，预览与落位一致', trackPreview(state.grid, short, 'elevated_avenue').every(t => t === 'invalid') &&
    buildElevatedRoad(state, short, 'elevated_avenue') === state);
  const landing = buildElevatedRoad(state, path, 'elevated_avenue');
  check('只接一端自动补齐地面路，按实际类型收费', landing.grid[3][5].building.type === 'road' &&
    landing.grid[10][5].elevated?.type === 'avenue' && findDrivingPath(landing.grid, 16, 5, 3, 5, 12)?.length === 10 &&
    state.stats.money - landing.stats.money === 8 * TOOL_INFO.elevated_avenue.cost + TOOL_INFO.road.cost);
  state = put(state, 5, 3, 'avenue', 'avenue');
  const plan = planElevatedRoad(state.grid, path, 'elevated_highway');
  const built = buildElevatedRoad(state, path, 'elevated_highway');
  check('反向拖到已有大道，保留两端并生成同样的双向坡', plan.ok && plan.slopes === 2 &&
    built.grid[3][5].building.type === 'avenue' && built.grid[11][5].elevated?.flipped === true &&
    built.grid[4][5].elevated?.axis === 'ew' && findDrivingPath(built.grid, 16, 5, 12, 5, 3)?.length === 10);
  const branch = buildStraightPath({ x: 5, y: 7 }, { x: 12, y: 7 }, 'h');
  const extended = buildElevatedRoad(built, branch, 'elevated_road');
  check('从已有主线接出支线，高处不生成额外落坡', extended.grid[7][5] === built.grid[7][5] &&
    extended.grid[7][6].elevated?.type === 'road' && !extended.grid[7][6].elevated?.ramp &&
    hasRampPair(extended.grid, 11, 7) && !!findDrivingPath(extended.grid, 16, 5, 3, 12, 7));

}

// 三种高架沿同一条曲线或任意方向直线拖建，预览、联机路径回放、车辆和分享码一致。
{
  let base = flatState(24);
  base = put(base, 2, 4, 'road', 'road');
  base = put(base, 19, 17, 'avenue', 'avenue');
  const draft = { ax: 2, ay: 4, bx: 19, by: 17 };
  for (const tool of ['elevated_road', 'elevated_avenue', 'elevated_highway'] as const) {
    for (const control of [{}, { cx: 19, cy: 4 }]) {
      const path = buildElevatedRoadPath(base.grid, { ...draft, ...control });
      assert.ok(path.length > base.gridSize);
      const plan = planElevatedRoad(base.grid, path, tool);
      assert.ok(plan.ok && plan.slopes === 2);
      const built = buildElevatedRoad(base, JSON.parse(JSON.stringify(path)), tool);
      assert.equal(base.stats.money - built.stats.money, plan.cost);
      const mid = path[Math.floor(path.length / 2)];
      const blocked = put(base, mid.x, mid.y, 'house_small', 'house_small');
      assert.equal(buildElevatedRoad(blocked, path, tool), blocked);
      const layer = built.grid[mid.y][mid.x].elevated!;
      assert.equal(layer.type, tool.slice('elevated_'.length));
      // 从中间命名，再从另一端改名、清空。跨格转向不应把同一桥面拆成多条路。
      const start = roadNameChoices(built, mid.x, mid.y).find(c => c.target.layer === 'elevated');
      assert.ok(start);
      const named = renameRoad(built, start.target, '环城高架');
      const other = path[path.length - 4];
      const end = roadNameChoices(named, other.x, other.y).find(c => c.target.layer === 'elevated');
      assert.equal(end?.name, '环城高架');
      const renamed = renameRoad(named, end.target, '广安高架');
      const cleared = renameRoad(renamed, start.target, '');
      for (const { x, y } of path.slice(1, -1)) {
        assert.deepEqual(Object.values(renamed.grid[y][x].elevated?.roadNames ?? {}), ['广安高架']);
        assert.equal(cleared.grid[y][x].elevated?.roadNames, undefined);
        assert.equal(built.grid[y][x].elevated?.roadNames, undefined);
      }
      assert.equal(renamed.grid[draft.ay][draft.ax].building.roadNames, undefined);
      layer.roadNames = { x: '广安高架', y: '河滨高架' };
      const restored = decompressGameState(compressGameState(built))!.grid!;
      assert.deepEqual(restored[mid.y][mid.x].elevated?.roadNames, layer.roadNames);
      const original = activeElevatedCurve(built.grid, mid.x, mid.y)!;
      const curve = activeElevatedCurve(restored, mid.x, mid.y)!;
      assert.ok(Math.abs(original.a.x - curve.a.x) < 0.0002);
      assert.ok(findDrivingPath(restored, restored.length, 2, 4, 19, 17));
      assert.ok(findDrivingPath(restored, restored.length, 19, 17, 2, 4));
      const graph = buildRoadGraph(restored, restored.length, undefined, 1, 'traffic');
      assert.ok(findRoadPath(graph, nodeAtCoord(graph, 2, 4), nodeAtCoord(graph, 19, 17)));
      const center = elevatedCurvePoint(curve, .5);
      const lanes = [curve.from, curve.to].map(direction =>
        roadPose({ tileX: mid.x, tileY: mid.y, direction, progress: 0, level: 1 }, restored));
      assert.ok(Math.abs((lanes[0].x + lanes[1].x) / 2 - mid.x - center.x) < 1e-5);
      assert.ok(Math.abs((lanes[0].z + lanes[1].z) / 2 - mid.y - center.y) < 1e-5);
      const model = createRoads(restored, 0);
      const ray = new THREE.Raycaster();
      for (const { x, y } of path.slice(3, -3)) {
        const span = activeElevatedCurve(restored, x, y)!;
        const local = elevatedCurvePoint(span, .5);
        ray.set(new THREE.Vector3(x + local.x, 1, y + local.y), new THREE.Vector3(0, -1, 0));
        assert.ok(ray.intersectObjects(model.children).some(hit => hit.point.y > .35));
      }
      disposeGroup(model);
    }
    check(`${tool} 斜线和曲线支持双向通车、原子提交、3D 车道和带路名分享`, true);
  }
}

{
  const base = put(flatState(24), 10, 5, 'road', 'road');
  base.grid[5][10].building.roadNames = { x: '公园北路', y: '青石巷' };
  const laid = commitFreeRoad(base, { ax: 2, ay: 8, bx: 18, by: 8, cx: 10, cy: 2, kind: 'road_oneway' });
  assert.ok(laid.ok);
  const state = reverseOneWayRoad(laid.state, laid.edgeId);
  const edge = state.roadNet!.edges[laid.edgeId];
  edge.streetId = 'street1';
  edge.roadName = '滨河路';
  const restored = decompressGameState(compressGameState(state))!;
  assert.deepEqual(restored.roadNet, state.roadNet);
  assert.deepEqual(restored.grid![5][10].building.roadNames, base.grid[5][10].building.roadNames);
  for (const row of state.grid) for (const t of row) {
    const shared = restored.grid![t.y][t.x];
    assert.equal(shared.roadEdgeId, t.roadEdgeId);
    assert.equal(shared.roadTravel, t.roadTravel);
    assert.equal(shared.building.type, t.building.type);
  }
  check('分享码保留单行曲线的方向、路名、旧网格路口及逐格通行规则', true);
}

{
  let state = flatState(48);
  for (const [i, kind] of ROAD_BUILDING_TYPES.entries()) {
    const y = 2 + i * 3;
    const laid = commitFreeRoad(state, { kind, ax: 2, ay: y, bx: 38, by: y, cx: 23, cy: y + 2.4 });
    assert.ok(laid.ok);
    state = laid.state;
  }
  const crossing = commitFreeRoad(state, { kind: 'road', ax: 20, ay: 0, bx: 20, by: 45 });
  assert.ok(crossing.ok);
  const restored = decompressGameState(compressGameState(crossing.state))!;
  assert.deepEqual(restored.roadNet, crossing.state.roadNet);
  for (const tile of crossing.state.grid.flat()) {
    const shared = restored.grid![tile.y][tile.x];
    assert.equal(shared.roadEdgeId, tile.roadEdgeId);
    assert.equal(shared.roadTravel, tile.roadTravel);
    assert.equal(shared.building.type, tile.building.type);
  }
  check('分享码保留所有路种的曲线、打断的道路身份及交叉路权', true);
}

{
  const left = commitFreeRoad(flatState(28), { ax: 1, ay: 5, bx: 6, by: 4, cx: 3, cy: 2, kind: 'avenue' });
  assert.ok(left.ok);
  const right = commitFreeRoad(left.state, { ax: 20, ay: 18, bx: 22, by: 24, kind: 'community_road' });
  assert.ok(right.ok);
  const base = right.state;
  const path = buildElevatedRoadPath(base.grid, { ax: 6, ay: 4, bx: 20, by: 18, cx: 20, cy: 4 });
  const plan = planElevatedRoad(base.grid, path, 'elevated_road');
  assert.ok(plan.ok && plan.steps.filter(s => s.kind === 'landing').length === 2);
  const built = buildElevatedRoad(base, path, 'elevated_road');
  assert.equal(base.stats.money - built.stats.money, plan.cost);
  assert.equal(built.grid[4][6].roadEdgeId, left.edgeId);
  assert.equal(built.grid[18][20].roadEdgeId, right.edgeId);
  assert.equal(built.grid[4][7].building.type, 'road');
  assert.equal(built.grid[17][20].building.type, 'road');
  assert.ok(findDrivingPath(built.grid, 28, 1, 5, 22, 24));
  assert.ok(findDrivingPath(built.grid, 28, 22, 24, 1, 5));
  const blocked = put(base, 7, 4, 'house_small', 'house_small');
  assert.equal(buildElevatedRoad(blocked, path, 'elevated_road'), blocked);
  const bike = commitFreeRoad(flatState(28), { ax: 1, ay: 5, bx: 6, by: 4, kind: 'bike_lane' });
  assert.ok(bike.ok);
  const invalid = buildElevatedRoadPath(bike.state.grid, { ax: 6, ay: 4, bx: 20, by: 18 });
  assert.equal(planElevatedRoad(bike.state.grid, invalid, 'elevated_road').ok, false);
  check('自由车行道端点自动补平路后接双向曲线高架，障碍和慢行道不会误接', true);
}

{
  const state = flatState(24);
  for (let x = 0; x < 24; x++) {
    state.grid[3][x].building.type = 'road';
    state.grid[15][x].building.type = 'avenue';
  }
  const draft = { ax: 3, ay: 3, bx: 19, by: 15 };
  const path = buildElevatedRoadPath(state.grid, draft);
  const built = buildElevatedRoad(state, path, 'elevated_avenue');
  check('长街中段斜向接出高架，两端缓坡垂直接入', hasRampPair(built.grid, 3, 4) &&
    hasRampPair(built.grid, 19, 14) && !!findDrivingPath(built.grid, 24, 3, 3, 19, 15));
}

{
  const first = commitFreeRoad(flatState(32), { ax: 2, ay: 4, bx: 26, by: 4 });
  assert.ok(first.ok);
  const second = commitFreeRoad(first.state, { ax: 2, ay: 24, bx: 26, by: 24, kind: 'avenue' });
  assert.ok(second.ok);
  const base = second.state;
  for (const tool of ['elevated_road', 'elevated_avenue', 'elevated_highway'] as const) {
    for (const end of [{ bx: 12 }, { bx: 22 }, { bx: 12, cx: 16, cy: 14 }]) {
      const path = buildElevatedRoadPath(base.grid, { ax: 12, ay: 4, by: 24, ...end });
      const plan = planElevatedRoad(base.grid, path, tool);
      assert.ok(plan.ok && plan.slopes === 2);
      const built = buildElevatedRoad(base, path, tool);
      assert.equal(base.stats.money - built.stats.money, plan.cost);
      assert.equal(built.grid[4][12].roadEdgeId, first.edgeId);
      assert.equal(built.grid[24][end.bx].roadEdgeId, second.edgeId);
      assert.ok(findDrivingPath(built.grid, 32, 3, 4, 25, 24));
      assert.ok(findDrivingPath(built.grid, 32, 25, 24, 3, 4));
      assert.ok(getFreeGridConnections(built.roadNet!, built.grid, 12, 4).some(c => c.gy === 5));
    }
  }
  const diagonal = commitFreeRoad(flatState(32), { ax: 2, ay: 2, bx: 18, by: 18 });
  assert.ok(diagonal.ok);
  const path = buildElevatedRoadPath(diagonal.state.grid, { ax: 7, ay: 6, bx: 7, by: 29 });
  assert.equal(planElevatedRoad(diagonal.state.grid, path, 'elevated_road').ok, false);
  check('三类高架可从自由路中段双向接入，斜穿格角不能当作坡脚', true);

  const deck = buildElevatedRoad(base, buildElevatedRoadPath(base.grid, { ax: 2, ay: 4, bx: 2, by: 24 }), 'elevated_road');
  const approach = commitFreeRoad(deck, { ax: 4, ay: 13, bx: 18, by: 13 });
  assert.ok(approach.ok);
  for (const tool of ['ramp_up', 'ramp_down'] as const) {
    assert.equal(trackPreview(approach.state.grid, [{ x: 3, y: 13 }], tool)[0], 'land');
    const { grid, roadNet } = put(approach.state, 3, 13, tool, 'road_ramp');
    const graph = buildRoadGraph(grid, 32, undefined, 1, 'traffic');
    const low = nodeAtCoord(graph, 18, 13), high = nodeAtCoord(graph, 2, 13, 1);
    assert.equal(!!findRoadPath(graph, low, high), tool === 'ramp_up');
    assert.equal(!!findRoadPath(graph, high, low), tool === 'ramp_down');
    assert.equal(!!findDrivingPath(grid, 32, 18, 13, 2, 4), tool === 'ramp_up');
    assert.equal(!!findDrivingPath(grid, 32, 2, 4, 18, 13), tool === 'ramp_down');
    assert.equal(getFreeGridConnections(roadNet!, grid, 4, 13)[0]?.bx, 3.5);
  }
  const bike = commitFreeRoad(deck, { ax: 4, ay: 13, bx: 18, by: 13, kind: 'bike_lane' });
  assert.ok(bike.ok);
  assert.equal(trackPreview(bike.state.grid, [{ x: 3, y: 13 }], 'ramp_up')[0], 'invalid');
  check('手动上下匝道衔接自由路端点，车流与坡向一致，不误接慢行道', true);
}

{
  for (const [gate, orientation, kind, connected] of [
    ['community_gate_main', 0, 'community_road', true],
    ['community_gate_main', 1, 'community_road', false],
    ['pedestrian_gate', 0, 'community_path', true],
    ['pedestrian_gate', 0, 'community_road', false],
  ] as const) {
    const base = placeBuilding(flatState(24), 10, 8, gate, null, undefined, orientation);
    const left = commitFreeRoad(base, { kind, ax: 4, ay: 8, bx: 9, by: 8 });
    assert.ok(left.ok);
    const right = commitFreeRoad(left.state, { kind, ax: 11, ay: 8, bx: 16, by: 8 });
    assert.ok(right.ok);
    const { roadNet, grid } = right.state;
    for (const x of [9, 11]) {
      assert.equal(getFreeGridConnections(roadNet!, grid, x, 8).some(link => link.gx === 10), connected);
    }
    assert.equal(!!findDrivingPath(grid, 24, 4, 8, 16, 8), connected && kind === 'community_road');
    if (!connected) continue;
    const model = createRoads(grid, 0, undefined, roadNet);
    for (let i = 0; i <= 20; i++) {
      const ray = new THREE.Raycaster(new THREE.Vector3(9 + i / 10, 2, 8), new THREE.Vector3(0, -1, 0));
      assert.ok(ray.intersectObjects(model.children).length > 0, '门道两侧的自由路面应连续');
    }
    disposeGroup(model);
  }
  check('自由路面沿门洞方向延伸，车辆不得穿越人行门禁', true);
}

// 对实际拖建的 3D 路面做垂直射线检测，覆盖坡脚、两半坡接缝和相邻桥面。
{
  for (const direction of ['north', 'south', 'west', 'east'] as const) {
    const { dx, dy } = DIR_STEP[direction];
    const start = { x: dx < 0 ? 8 : 1, y: dy < 0 ? 8 : 1 };
    const end = { x: start.x + 7 * dx, y: start.y + 7 * dy };
    const base = put(flatState(10), start.x, start.y, 'road', 'road');
    const state = put(base, end.x, end.y, 'road', 'road');
    const path = buildStraightPath(start, end, null);
    const viaduct = buildElevatedRoad(state, path, 'elevated_highway').grid;
    assert.equal(rampHighDirection(viaduct[path[1].y][path[1].x].elevated!), direction);
    const model = createRoads(viaduct, 0);
    const ray = new THREE.Raycaster();
    let prev = 0;
    for (let i = 0; i < 140; i++) {
      const t = (i + .5) / 20;
      ray.set(new THREE.Vector3(start.x + dx * t - dy * .05, 1, start.y + dy * t + dx * .05), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(model.children).find(h => !(h.object instanceof THREE.InstancedMesh));
      assert.ok(hit, `坡向 ${direction} 第 ${i} 段路面缺失`);
      const height = hit.point.y;
      assert.ok(Math.abs(height - prev) < 0.02, '坡道不应突然跳高或跌落');
      if (i >= 50 && i < 90) assert.ok(height > 0.35, '高架主线应处于全高');
      prev = height;
    }
    assert.ok(prev < 0.01);
    disposeGroup(model);
  }
  check('四向铺设高架坡向正确，3D 桥面连续', true);
}

// ---------------------------------------------------------------------------
console.log('1) 高架铁路 / 高架高铁：放置、联网与识别');
{
  let s = flatState(16);
  s = put(s, 3, 5, 'rail_elevated', 'rail');
  s = put(s, 4, 5, 'rail_elevated', 'rail');
  s = put(s, 5, 5, 'rail_elevated', 'rail');
  check('高架铁路落位 elevated.type=rail', s.grid[5][3].elevated?.type === 'rail' && s.grid[5][3].elevated?.railGrade === undefined);
  check('高架铁路不改变地面类型（仍为草地）', s.grid[5][3].building.type === 'grass');
  check('isRailTile 标准网识别高架铁路', isRailTile(s.grid, s.gridSize, 4, 5, 'standard'));
  check('高架铁路不属高铁网', !isRailTile(s.grid, s.gridSize, 4, 5, 'high_speed'));
  const adj = getAdjacentRail(s.grid, s.gridSize, 4, 5, 'standard');
  check('相邻高架铁路互相连通', adj.north && adj.south, adj);
  check('countRailTiles 计入高架铁路', countRailTiles(s.grid, s.gridSize, 'standard') === 3, countRailTiles(s.grid, s.gridSize, 'standard'));

  s = put(s, 3, 8, 'hsr_elevated', 'rail');
  check('高架高铁落位 railGrade=high_speed', s.grid[8][3].elevated?.type === 'rail' && s.grid[8][3].elevated?.railGrade === 'high_speed');
  check('高架高铁只属高铁网', isRailTile(s.grid, s.gridSize, 3, 8, 'high_speed') && !isRailTile(s.grid, s.gridSize, 3, 8, 'standard'));

  // 跨水：水面可直接架高架轨道（不生成桥）
  s = { ...s, grid: s.grid.map((row, y) => row.map((t, x) => (x === 2 && y === 5 ? { ...t, building: { ...t.building, type: 'water' } } : t))) };
  s = put(s, 2, 5, 'rail_elevated', 'rail');
  check('高架铁路可直接架在水面上', s.grid[5][2].elevated?.type === 'rail' && s.grid[5][2].building.type === 'water');

  // 建筑地块不可架设
  s = put(s, 8, 5, 'house_small', 'house_small');
  const s2 = put(s, 8, 5, 'rail_elevated', 'rail');
  check('已有建筑的地块不能架高架铁路', s2.grid[5][8].elevated === undefined && s2.grid[5][8].building.type === 'house_small');

  // 高架铁路接入地面车站：findPathOnRails 能连通
  let s3 = flatState(24);
  s3 = put(s3, 8, 10, 'rail_station', 'rail_station');
  s3 = put(s3, 8, 8, 'rail_elevated', 'rail');
  s3 = put(s3, 8, 9, 'rail_elevated', 'rail');
  check('地面车站 + 高架轨道可被轨道寻路连通', findPathOnRails(s3.grid, s3.gridSize, 8, 8, 8, 10, 'standard') !== null);
}

// ---------------------------------------------------------------------------
console.log('2) 高架道路 / 匝道 / 上跨下穿：分层连通规则');
{
  let s = flatState(16);
  // 地面路沿东西向（固定 x=5，y=3..11）
  for (let y = 3; y <= 11; y++) s = put(s, 5, y, 'road', 'road');
  // 高架高速沿南北向（固定 y=5，x=2..11），在 (5,5) 与地面路正交汇合
  for (let x = 2; x <= 11; x++) s.grid[5][x].elevated = { type: 'highway' }; // 旧存档的悬空主线
  const g = s.grid;
  const size = s.gridSize;

  check('立交交叉格同时保留地面道路与高架层',
    g[5][5].building.type === 'road' && g[5][5].elevated?.type === 'highway');
  check('地面层道路判定仍为 true', isRoadTile(g, size, 5, 5) && isMotorRoadAtLevel(g, size, 5, 5, 0));
  check('高架层道路判定 true', isMotorRoadAtLevel(g, size, 5, 5, 1));

  const groundOpts = getDirectionOptionsAtLevel(g, size, 5, 5, 0);
  const elevatedOpts = getDirectionOptionsAtLevel(g, size, 5, 5, 1);
  check('交叉格地面层只能东西走（南北上跨不连通）', groundOpts.includes('east') && groundOpts.includes('west') && !groundOpts.includes('north') && !groundOpts.includes('south'), groundOpts);
  check('交叉格高架层只能南北走（与地面不连通）', elevatedOpts.includes('north') && elevatedOpts.includes('south') && !elevatedOpts.includes('east') && !elevatedOpts.includes('west'), elevatedOpts);

  // 上匝道：放 (12,5)，北邻高架 (11,5)，南侧接地面路 (13,5)
  s = put(s, 13, 5, 'road', 'road');
  s = put(s, 12, 5, 'ramp_up', 'road_ramp');
  // 下匝道：放 (1,5)，南邻高架 (2,5)，北侧接地面路 (0,5)
  s = put(s, 0, 5, 'road', 'road');
  s = put(s, 1, 5, 'ramp_down', 'road_ramp');
  const gg = s.grid;
  const up = gg[5][12].elevated!;
  const down = gg[5][1].elevated!;
  check('上匝道自动把高端对准相邻高架主线（北）', up.ramp === 'up' && up.axis === 'ns' && up.flipped === true && rampTravelDirection(up) === 'north', up);
  check('下匝道自动把高端对准相邻高架主线（南）', down.ramp === 'down' && down.axis === 'ns' && down.flipped === false && rampTravelDirection(down) === 'north', down);

  check('地面车可从低端驶入上匝道', canVehicleEnterCell(gg, size, 12, 5, 'north', 0));
  check('高架车不能从高端驶入上匝道', !canVehicleEnterCell(gg, size, 12, 5, 'south', 1));
  check('上匝道格只允许沿坡向直行', JSON.stringify(getDirectionOptionsAtLevel(gg, size, 12, 5, 0)) === JSON.stringify(['north']));
  check('驶离上匝道后切换到高架层（0→1）', levelAfterLeavingTile(gg, size, 12, 5, 0) === 1);
  check('上匝道出口接高架主线（level 1 可进入）', canVehicleEnterCell(gg, size, 11, 5, 'north', 1));
  check('高架车可从高端驶入下匝道', canVehicleEnterCell(gg, size, 1, 5, 'north', 1));
  check('地面车不能从低端驶入下匝道', !canVehicleEnterCell(gg, size, 1, 5, 'north', 0));
  check('驶离下匝道后回到地面层（1→0）', levelAfterLeavingTile(gg, size, 1, 5, 1) === 0);
  check('下匝道出口接地面路（level 0 可进入）', canVehicleEnterCell(gg, size, 0, 5, 'north', 0));

  // 车辆沿规则逐格走完：地面 13,5 → 上匝道 → 高架 → 下匝道 → 地面 0,5
  {
    let x = 13, y = 5, level: RoadLevel = 0;
    let dir: CarDirection = 'north';
    const trail: string[] = [`${x},${y}@${level}`];
    for (let step = 0; step < 30; step++) {
      const opts = getDirectionOptionsAtLevel(gg, size, x, y, level);
      if (opts.length === 0) break;
      const nextDir: CarDirection = opts.includes(dir) ? dir : opts[0];
      const st = DIR_STEP[nextDir];
      const nx = x + st.dx, ny = y + st.dy;
      const exitLevel = levelAfterLeavingTile(gg, size, x, y, level);
      if (!canVehicleEnterCell(gg, size, nx, ny, nextDir, exitLevel)) break;
      x = nx; y = ny; level = exitLevel; dir = nextDir;
      trail.push(`${x},${y}@${level}`);
      if (x === 0 && y === 5) break;
    }
    check('车辆完整走过 地面→上匝道→高架→下匝道→地面', trail.includes('12,5@0') && trail.includes('11,5@1') && trail.includes('5,5@1') && trail.includes('2,5@1') && trail.includes('1,5@1') && trail.includes('0,5@0'), trail);
    check('车流全程共 14 格（含匝道 2 格）', trail.length === 14, trail.length);
  }

  // 匝道坡度视觉高程
  check('上匝道半程高程 0.5', Math.abs(vehicleElevationUnits(gg, size, 12, 5, 0, 0.5) - 0.5) < 1e-6);
  check('高架主线高程 1', vehicleElevationUnits(gg, size, 5, 5, 1, 0.5) === 1);
  check('下匝道 1/4 处高程 0.75', Math.abs(vehicleElevationUnits(gg, size, 1, 5, 1, 0.25) - 0.75) < 1e-6);
  check('地面高程 0', vehicleElevationUnits(gg, size, 13, 5, 0, 0.5) === 0);

  // 拆除：先拆高架层、再拆地面
  const afterFirst = bulldozeTile(s, 5, 5);
  check('拆除先移除高架层，地面道路保留', afterFirst.grid[5][5].elevated === undefined && afterFirst.grid[5][5].building.type === 'road');
  const afterSecond = bulldozeTile(afterFirst, 5, 5);
  check('再次拆除移除地面道路', afterSecond.grid[5][5].building.type === 'grass');
}

// ---------------------------------------------------------------------------
console.log('3) 写实层双层路网：A* 可经匝道选高架上穿');
{
  let s = flatState(16);
  for (let y = 3; y <= 11; y++) s = put(s, 5, y, 'road', 'road');
  for (let x = 2; x <= 11; x++) s.grid[5][x].elevated = { type: 'highway' }; // 旧存档的悬空主线
  s = put(s, 13, 5, 'road', 'road');
  s = put(s, 12, 5, 'ramp_up', 'road_ramp');
  s = put(s, 0, 5, 'road', 'road');
  s = put(s, 1, 5, 'ramp_down', 'road_ramp');

  const graph = buildRoadGraph(s.grid, s.gridSize, undefined, 1, 'traffic');
  check('高架层节点进入路网图', nodeAtCoord(graph, 5, 5, 1) >= 0 && nodeAtCoord(graph, 5, 5, 0) >= 0);
  check('匝道节点按入口层登记', nodeAtCoord(graph, 12, 5, 0) >= 0 && nodeAtCoord(graph, 1, 5, 1) >= 0);

  const start = nodeAtCoord(graph, 13, 5, 0);
  const goal = nodeAtCoord(graph, 0, 5, 0);
  const route = findRoadPath(graph, start, goal);
  const coords = route ? pathNodesToCoords(graph, route.path) : [];
  check('A* 经上匝道→高架→下匝道连通两端', !!route && coords.some(c => c.level === 1 && c.x === 5 && c.y === 5), coords.length);
  check('路径在高架段带 level=1 坐标', coords.filter(c => c.level === 1).length >= 10, coords.filter(c => c.level === 1).length);
  check('路径从地面出发/结束', coords[0]?.x === 13 && !coords[0]?.level && coords[coords.length - 1]?.x === 0 && !coords[coords.length - 1]?.level);

  // 地面直行不绕上高架：南北向地面路直穿交叉格下方
  const gStart = nodeAtCoord(graph, 5, 3, 0);
  const gGoal = nodeAtCoord(graph, 5, 11, 0);
  const groundRoute = findRoadPath(graph, gStart, gGoal);
  const groundCoords = groundRoute ? pathNodesToCoords(graph, groundRoute.path) : [];
  check('地面直行路径保持地面层（与高架互不干扰）', groundCoords.length === 9 && groundCoords.every(c => !c.level), groundCoords.length);
}

// ---------------------------------------------------------------------------
console.log('4) 分享码：高架层编码往返');
{
  let s = flatState(16);
  s = put(s, 3, 5, 'rail_elevated', 'rail');
  s = put(s, 3, 6, 'hsr_elevated', 'rail');
  for (const x of [2, 5, 10]) s.grid[5][x].elevated = { type: 'highway' };
  s = put(s, 12, 5, 'road', 'road');
  s = put(s, 11, 5, 'ramp_up', 'road_ramp');
  s = put(s, 0, 5, 'road', 'road');
  s = put(s, 1, 5, 'ramp_down', 'road_ramp');

  const compressed = compressGameState(s);
  const restored = decompressGameState(compressed);
  const rg = restored?.grid as any;
  check('分享码可还原且保留高架普铁', rg?.[5]?.[3]?.elevated?.type === 'rail' && rg[5][3].elevated.railGrade === undefined);
  check('分享码保留高架高铁', rg?.[6]?.[3]?.elevated?.railGrade === 'high_speed');
  check('分享码保留高架高速', rg?.[5]?.[5]?.elevated?.type === 'highway');
  check('分享码保留上匝道方向', rg?.[5]?.[11]?.elevated?.ramp === 'up' && rg[5][11].elevated.axis === 'ns' && rg[5][11].elevated.flipped === true);
  check('分享码保留下匝道方向', rg?.[5]?.[1]?.elevated?.ramp === 'down' && rg[5][1].elevated.axis === 'ns' && !rg[5][1].elevated.flipped);
  check('无高架层地块不携带 elevated', rg?.[5]?.[13]?.elevated === undefined);
}


// ---------------------------------------------------------------------------
console.log('5) 真实车辆更新循环（updateCars）：地面 → 上匝道 → 高架 → 下匝道 → 地面');
for (const automatic of [false, true]) {
  const size = 16;
  let st = flatState(size);
  for (let y = 3; y <= 11; y++) st = put(st, 5, y, 'road', 'road');
  st = put(st, 13, 5, 'road', 'road');
  st = put(st, 0, 5, 'road', 'road');
  if (automatic) {
    st = buildElevatedRoad(st, buildStraightPath({ x: 0, y: 5 }, { x: 13, y: 5 }, 'h'), 'elevated_highway');
  } else {
    for (let x = 2; x <= 11; x++) st.grid[5][x].elevated = { type: 'highway' };
    st = put(st, 12, 5, 'ramp_up', 'road_ramp');
    st = put(st, 1, 5, 'ramp_down', 'road_ramp');
  }
  const grid = st.grid;

  const ref = <T,>(current: T) => ({ current });
  const refs: VehicleSystemRefs = {
    carsRef: ref<Car[]>([]), carIdRef: ref(0), carSpawnTimerRef: ref(0),
    busesRef: ref([]), busIdRef: ref(0), busSpawnTimerRef: ref(0),
    emergencyVehiclesRef: ref([]), emergencyVehicleIdRef: ref(0), emergencyDispatchTimerRef: ref(0),
    activeCrimeIncidentsRef: ref(new Map()), crimeSpawnTimerRef: ref(0),
    activeAccidentsRef: ref(new Map()), accidentSpawnTimerRef: ref(0), truckSpawnTimerRef: ref(999),
    pedestriansRef: ref([]), pedestrianIdRef: ref(0), pedestrianSpawnTimerRef: ref(999),
    trafficLightTimerRef: ref(0), trainsRef: ref([]),
  };
  const vState: VehicleSystemState = {
    worldStateRef: ref({
      grid, gridSize: size, speed: 1,
      clock: computeClock(2026, 1, 7, 12),
    }),
    gridVersionRef: ref(0), cachedRoadTileCountRef: ref({ count: 0, gridVersion: -1 }),
    cachedIntersectionMapRef: ref({ map: new Map(), gridVersion: -1 }),
    state: { services: { police: [] }, stats: { population: 10 } }, isMobile: false,
  };
  const vehicles = vehicleProbe(refs, vState);

  refs.carsRef.current.push({
    id: 1, tileX: 13, tileY: 5, direction: 'north', progress: 0.4, speed: 0.35,
    age: 0, maxAge: 9999, color: '#4a90d9', laneOffset: 4, level: 0,
  });

  if (automatic) {
    const path = findDrivingPath(grid, size, 0, 5, 13, 5)!;
    refs.carsRef.current.push({
      ...refs.carsRef.current[0], id: 2, tileX: 0, direction: 'south',
      driver: { path, pathIndex: 0, purpose: 'work', leg: 'outbound', homeX: 0, homeY: 5, destX: 13, destY: 5, arrived: false },
    });
    refs.carsRef.current.push({ ...refs.carsRef.current[0], id: 3, tileX: 5, tileY: 3, direction: 'west' });
  }
  let reverseArrived = false, underpassArrived = false;
  const random = Math.random;
  let seed = 20261231;
  Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let sawElevated = false;
  let sawRampUp = false;
  let sawRampDown = false;
  let arrived = false;
  let violations = 0;
  try {
    for (let frame = 0; frame < 1600; frame++) {
      vehicles.updateCars(0.1);
      if (automatic) {
        const driver = refs.carsRef.current.find(item => item.id === 2);
        const below = refs.carsRef.current.find(item => item.id === 3);
        if (driver?.tileX === 13 && driver.tileY === 5 && !driver.level) reverseArrived = true;
        if (below?.level) violations++;
        if (below?.tileY === 11 && below.tileX === 5) underpassArrived = true;
        if (arrived && reverseArrived && underpassArrived) break;
      }
      const c = refs.carsRef.current.find(item => item.id === 1);
      if (!c) break;
      if (c.tileX === 12 && c.tileY === 5 && c.level === 0) sawRampUp = true;
      if (c.level === 1 && c.tileX === 5 && c.tileY === 5) sawElevated = true;
      if (c.tileX === 1 && c.tileY === 5 && c.level === 1) sawRampDown = true;
      // 不变量：高架层车辆只能位于高架主线 / 下匝道上
      if (c.level === 1 && !grid[5]?.[c.tileX]?.elevated && c.tileY === 5) violations++;
      if (c.tileX === 0 && c.tileY === 5 && (c.level ?? 0) === 0) { arrived = true; if (!automatic) break; }
    }
  } finally {
    Math.random = random;
  }
  if (automatic) check('自动双向坡道可同时会车和下穿', reverseArrived && underpassArrived && arrived);
  check('updateCars：车辆驶入上匝道', sawRampUp);
  check('updateCars：车辆升到高架层并跨过地面路口上方', sawElevated);
  check('updateCars：车辆在高架层驶入下匝道', sawRampDown);
  check('updateCars：车辆落回地面并到达终点', arrived);
  check('updateCars：高架车全程只在高于地面的路面格上', violations === 0, violations);
}

// ---------------------------------------------------------------------------
console.log('5.5) 高架道路弯道：车辆沿桥面圆弧连续行驶');
{
  const dirs: CarDirection[] = ['north', 'east', 'south', 'west'];
  const opp: Record<CarDirection, CarDirection> = { north: 'south', south: 'north', east: 'west', west: 'east' };
  const stepOf: Record<CarDirection, { dx: number; dy: number }> = { north: { dx: -1, dy: 0 }, east: { dx: 0, dy: -1 }, south: { dx: 1, dy: 0 }, west: { dx: 0, dy: 1 } };
  type Pose = ReturnType<typeof roadPose>;
  const distance = (a: Pose, b: Pose) => Math.hypot(a.x - b.x, a.z - b.z);
  const angleStep = (a: Pose, b: Pose) => Math.acos(Math.min(1, Math.max(-1, a.dx * b.dx + a.dz * b.dz)));
  // 直接取游戏里 3D 车身的位置，检查进格前后两段弧线的衔接。
  function checkTurn(grid: GameState['grid'], entry: CarDirection, exit: CarDirection, junction: boolean) {
    const x = 3, y = 3;
    const a = stepOf[entry], b = stepOf[exit];
    const path = [{ x: x - a.dx, y: y - a.dy }, { x, y }, { x: x + b.dx, y: y + b.dy }];
    const pose = (t: number) => {
      const i = t < 1 ? 0 : 1;
      return roadPose({
        tileX: path[i].x, tileY: path[i].y, level: 1, direction: i ? exit : entry, progress: t - i,
        entryDir: i ? entry : undefined,
        elevatedTurn: junction && !i ? { x, y, entryDir: entry, exitDir: exit } : undefined,
      }, grid);
    };
    let previous = pose(.5);
    assert.ok(previous.dx * a.dx + previous.dz * a.dy > .999);
    for (let i = 1; i <= 200; i++) {
      const next = pose(.5 + i / 200);
      assert.ok(distance(previous, next) < .01, '跨格时车身跳动 ' + entry + ' → ' + exit);
      assert.ok(angleStep(previous, next) < .03, '跨格时方向跳动 ' + entry + ' → ' + exit);
      assert.ok(next.lift > .35 && next.lift < DECK_HEIGHT);
      previous = next;
    }
    assert.ok(previous.dx * b.dx + previous.dz * b.dy > .999);
  }
  for (const entry of dirs) for (const exit of dirs) {
    if (exit === entry || exit === opp[entry]) continue;
    const grid = flatState(7).grid;
    const a = stepOf[entry], b = stepOf[exit];
    for (const [x, y] of [[3 - a.dx, 3 - a.dy], [3, 3], [3 + b.dx, 3 + b.dy]]) grid[y][x].elevated = { type: 'road' };
    checkTurn(grid, entry, exit, false);
  }
  check('3D 高架八种弯向接缝连续，车头朝向平滑转过直角', true);

  // 真实 updateCars：上匝道 → 高架直路 → 90°弯道 → 下匝道，逐帧位姿连续
  const size = 16;
  let st = flatState(size);
  st = put(st, 0, 5, 'road', 'road');
  st = put(st, 6, 1, 'road', 'road');
  for (const [x, y] of [[2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [6, 4], [6, 3]]) st.grid[y][x].elevated = { type: 'road' };
  st = put(st, 1, 5, 'ramp_up', 'road_ramp');
  st = put(st, 6, 2, 'ramp_down', 'road_ramp');
  const grid = st.grid;
  const ref = <T,>(current: T) => ({ current });
  const refs: VehicleSystemRefs = {
    carsRef: ref<Car[]>([]), carIdRef: ref(0), carSpawnTimerRef: ref(999),
    busesRef: ref([]), busIdRef: ref(0), busSpawnTimerRef: ref(999),
    emergencyVehiclesRef: ref([]), emergencyVehicleIdRef: ref(0), emergencyDispatchTimerRef: ref(999),
    activeCrimeIncidentsRef: ref(new Map()), crimeSpawnTimerRef: ref(999),
    activeAccidentsRef: ref(new Map()), accidentSpawnTimerRef: ref(999), truckSpawnTimerRef: ref(999),
    pedestriansRef: ref([]), pedestrianIdRef: ref(0), pedestrianSpawnTimerRef: ref(999),
    trafficLightTimerRef: ref(0), trainsRef: ref([]),
  };
  const vState: VehicleSystemState = {
    worldStateRef: ref({
      grid, gridSize: size, speed: 1,
      clock: computeClock(2026, 1, 7, 12),
    }),
    gridVersionRef: ref(0), cachedRoadTileCountRef: ref({ count: -1, gridVersion: -1 }),
    cachedIntersectionMapRef: ref({ map: new Map(), gridVersion: -1 }),
    state: { services: { police: [] }, stats: { population: 1 } }, isMobile: false,
  };
  const vehicles = vehicleProbe(refs, vState);
  refs.carsRef.current.push({
    id: 1, tileX: 0, tileY: 5, direction: 'south', progress: 0.1, speed: 0.35,
    age: 0, maxAge: 1e9, color: '#4a90d9', laneOffset: 5, level: 0,
  });
  const random = Math.random;
  let seed = 7;
  Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let sawCurve = false, sawExitEast = false, laneDrift = 0, maxAngleStep = 0, maxStep = 0, prevPose: Pose | null = null;
  try {
    for (let frame = 0; frame < 400; frame++) {
      vehicles.updateCars(0.05);
      const c = refs.carsRef.current.find(item => item.id === 1);
      if (!c) break;
      refs.carsRef.current = refs.carsRef.current.filter(item => item.id === 1);
      if ((c.level ?? 0) === 1) {
        if (c.tileX === 6 && c.tileY === 5) sawCurve = true;
        if (c.tileX === 6 && c.tileY === 4 && c.direction === 'east') sawExitEast = true;
        laneDrift = Math.max(laneDrift, Math.abs(Math.abs(c.laneOffset) - 5));
        const pose = roadPose(c, grid);
        if (prevPose) {
          maxStep = Math.max(maxStep, distance(pose, prevPose));
          maxAngleStep = Math.max(maxAngleStep, angleStep(pose, prevPose));
        }
        prevPose = pose;
      } else prevPose = null;
      if (c.tileX === 6 && c.tileY === 2) break;
    }
  } finally {
    Math.random = random;
  }
  check('高架车驶过弯道格并转向出口方向', sawCurve && sawExitEast);
  check('高架弯道逐帧朝向变化平滑（<0.12rad/帧）', maxAngleStep < 0.12, maxAngleStep);
  check('高架弯道逐帧位移无跳变（<0.05格/帧）', maxStep < .05, maxStep);
  check('高架转弯保持车道偏移大小（横向无跳动）', laneDrift < 1e-6, laneDrift);

  // -------------------------------------------------------------------------
  // 5.5.1) 三/四向岔路格：提前预判出口方向，入口 → 出口沿同一圆弧连续转弯
  {
    const junctionConfigs: { name: string; arms: CarDirection[] }[] = [
      { name: '四向十字', arms: ['north', 'east', 'south', 'west'] },
      { name: 'T 缺北', arms: ['east', 'south', 'west'] },
      { name: 'T 缺东', arms: ['north', 'south', 'west'] },
      { name: 'T 缺南', arms: ['north', 'east', 'west'] },
      { name: 'T 缺西', arms: ['north', 'east', 'south'] },
    ];
    const makeJunction = (arms: CarDirection[]) => {
      const s = flatState(7);
      s.grid[3][3].elevated = { type: 'road' };
      for (const arm of arms) {
        const st = stepOf[arm];
        s.grid[3 + st.dy][3 + st.dx].elevated = { type: 'road' };
      }
      return s;
    };
    for (const cfg of junctionConfigs) {
      const s = makeJunction(cfg.arms);
      check(`${cfg.name}：岔路格识别`, isElevatedRoadJunction(s.grid, 7, 3, 3) === true && isElevatedRoadJunction(s.grid, 7, 3 + stepOf[cfg.arms[0]].dx, 3 + stepOf[cfg.arms[0]].dy) === false);
      for (const from of cfg.arms) for (const exit of cfg.arms) {
        if (from !== exit) checkTurn(s.grid, opp[from], exit, true);
      }
    }
    check('3D 高架所有 T 形与十字岔路的转弯和直行位姿连续', true);

    // 真实 updateCars：上匝道 → 高架直路 → T 形岔路转弯 → 下匝道（任一出口都接好下匝道）
    const jSize = 16;
    let st = flatState(jSize);
    st = put(st, 0, 5, 'road', 'road');
    st = put(st, 4, 1, 'road', 'road');
    st = put(st, 4, 9, 'road', 'road');
    for (const [x, y] of [[2, 5], [3, 5], [4, 5], [4, 4], [4, 3], [4, 6], [4, 7]]) st.grid[y][x].elevated = { type: 'road' };
    st = put(st, 1, 5, 'ramp_up', 'road_ramp');
    st = put(st, 4, 2, 'ramp_down', 'road_ramp');
    st = put(st, 4, 8, 'ramp_down', 'road_ramp');
    const jGrid = st.grid;
    const ref = <T,>(current: T) => ({ current });
    const refs: VehicleSystemRefs = {
      carsRef: ref<Car[]>([]), carIdRef: ref(0), carSpawnTimerRef: ref(999),
      busesRef: ref([]), busIdRef: ref(0), busSpawnTimerRef: ref(999),
      emergencyVehiclesRef: ref([]), emergencyVehicleIdRef: ref(0), emergencyDispatchTimerRef: ref(999),
      activeCrimeIncidentsRef: ref(new Map()), crimeSpawnTimerRef: ref(999),
      activeAccidentsRef: ref(new Map()), accidentSpawnTimerRef: ref(999), truckSpawnTimerRef: ref(999),
      pedestriansRef: ref([]), pedestrianIdRef: ref(0), pedestrianSpawnTimerRef: ref(999),
      trafficLightTimerRef: ref(0), trainsRef: ref([]),
    };
    const vState: VehicleSystemState = {
      worldStateRef: ref({
        grid: jGrid, gridSize: jSize, speed: 1,
        clock: computeClock(2026, 1, 7, 12),
      }),
      gridVersionRef: ref(0), cachedRoadTileCountRef: ref({ count: -1, gridVersion: -1 }),
      cachedIntersectionMapRef: ref({ map: new Map(), gridVersion: -1 }),
      state: { services: { police: [] }, stats: { population: 1 } }, isMobile: false,
    };
    const jVehicles = vehicleProbe(refs, vState);
    refs.carsRef.current.push({
      id: 1, tileX: 0, tileY: 5, direction: 'south', progress: 0.1, speed: 0.32,
      age: 0, maxAge: 1e9, color: '#4a90d9', laneOffset: 5, level: 0,
    });
    const jRandom = Math.random;
    let jSeed = 7;
    Math.random = () => { jSeed = (jSeed * 1664525 + 1013904223) >>> 0; return jSeed / 4294967296; };
    let jSawJunction = false, jSawTurn = false, jSawExitArm = false, jSawRampDown = false;
    let jSawPlanAhead = false, jPlannedExit: CarDirection | null = null, jChosenExit: CarDirection | null = null;
    let jLaneDrift = 0, jMaxAngleStep = 0, jMaxStep = 0;
    let jPrevPose: Pose | null = null;
    try {
      for (let frame = 0; frame < 800; frame++) {
        jVehicles.updateCars(0.05);
        const c = refs.carsRef.current.find(item => item.id === 1);
        if (!c) break;
        refs.carsRef.current = refs.carsRef.current.filter(item => item.id === 1);
        if ((c.level ?? 0) === 1) {
          if (c.tileX === 4 && c.tileY === 5) {
            jSawJunction = true;
            if (c.direction === 'east' || c.direction === 'west') {
              jSawTurn = true;
              if (!jChosenExit) jChosenExit = c.direction;
            }
          }
          if ((c.tileX === 4 && c.tileY === 4 && c.direction === 'east') || (c.tileX === 4 && c.tileY === 6 && c.direction === 'west')) {
            jSawExitArm = true;
          }
          if ((c.tileX === 4 && c.tileY === 2) || (c.tileX === 4 && c.tileY === 8)) jSawRampDown = true;
          if (c.tileX === 3 && c.tileY === 5 && c.progress > 0.6 && c.elevatedTurn
            && c.elevatedTurn.x === 4 && c.elevatedTurn.y === 5
            && (c.elevatedTurn.exitDir === 'east' || c.elevatedTurn.exitDir === 'west')) {
            jSawPlanAhead = true;
            if (!jPlannedExit) jPlannedExit = c.elevatedTurn.exitDir;
          }
          jLaneDrift = Math.max(jLaneDrift, Math.abs(Math.abs(c.laneOffset) - 5));
          const pose = roadPose(c, jGrid);
          if (jPrevPose) {
            jMaxStep = Math.max(jMaxStep, distance(pose, jPrevPose));
            jMaxAngleStep = Math.max(jMaxAngleStep, angleStep(pose, jPrevPose));
          }
          jPrevPose = pose;
        } else jPrevPose = null;
        if (jSawRampDown) break;
      }
    } finally {
      Math.random = jRandom;
    }
    check('updateCars：车辆经 T 形岔路格转弯（进格前已预判出口）', jSawJunction && jSawTurn && jSawPlanAhead && jSawExitArm);
    check('updateCars：实际出口与进格前预判的出口一致', jPlannedExit !== null && jPlannedExit === jChosenExit, { jPlannedExit, jChosenExit });
    check('updateCars：岔路转弯后驶入下匝道', jSawRampDown);
    check('高架岔路逐帧朝向变化平滑（<0.12rad/帧）', jMaxAngleStep < 0.12, jMaxAngleStep);
    check('高架岔路逐帧位移无跳变（<0.05格/帧）', jMaxStep < .05, jMaxStep);
    check('高架岔路转弯保持车道偏移大小（不漂移）', jLaneDrift < 1e-6, jLaneDrift);
  }
}

// ---------------------------------------------------------------------------
console.log('6) 高架车站：放置、定轴、联网、停靠与序列化');
{
  // 6.1 标准高架车站：沿线加站（替换高架轨道格）自动定轴
  let s = flatState(16);
  for (let x = 2; x <= 12; x++) s = put(s, x, 5, 'rail_elevated', 'rail');
  const beforeCount = countRailTiles(s.grid, s.gridSize, 'standard');
  s = put(s, 7, 5, 'rail_station_elevated', 'rail_station');
  const se = s.grid[5][7].elevated;
  check('高架车站可放在既有高架铁路格上（替换）', se?.type === 'station' && se?.railGrade === undefined);
  check('高架车站沿相邻轨道自动定为南北轴（线路沿 x 方向）', se?.axis === 'ns', se);
  check('高架车站不改变地面（仍为草地）', s.grid[5][7].building.type === 'grass');
  check('isRailStationTile 标准网识别高架车站', isRailStationTile(s.grid, 16, 7, 5, 'standard'));
  check('高架车站不属高铁网', !isRailStationTile(s.grid, 16, 7, 5, 'high_speed'));
  check('isRailTile 不把车站当轨道格', !isRailTile(s.grid, 16, 7, 5, 'standard'));
  check('countRailTiles 不含车站格', countRailTiles(s.grid, 16, 'standard') === beforeCount - 1);
  const foundStd = findRailStations(s.grid, 16, 'standard');
  check('findRailStations 找到高架车站', foundStd.some(p => p.x === 7 && p.y === 5));
  check('高架车站不算地面落坡端', !isGroundRailAt(s.grid, 16, 7, 5, 'standard'));
  check('相邻高架轨道向车站连通', elevatedRailConnections(s.grid, 16, 6, 5, 'standard').south === true);
  check('高架车站不参与高架道路连通', Object.values(elevatedRoadConnections(s.grid, 16, 7, 5)).every(v => !v));
  check('车辆不可驶入高架车站格', !canVehicleEnterCell(s.grid, 16, 7, 5, 'south', 1) && !isMotorRoadAtLevel(s.grid, 16, 7, 5, 1));
  check('轨道寻路可穿过高架车站', findPathOnRails(s.grid, 16, 2, 5, 12, 5, 'standard') !== null);
  s = put(s, 8, 12, 'rail_station_elevated', 'rail_station');
  check('孤立高架车站默认南北轴', s.grid[12][8].elevated?.axis === 'ns');
  const over = put(s, 2, 5, 'rail_station_elevated', 'rail_station');
  check('同制式高架轨道格可被车站替换', over.grid[5][2].elevated?.type === 'station');
  const wrongNet = put(over, 2, 5, 'hsr_station_elevated', 'grand_rail_terminal');
  check('异制式车站不能替换（已占用）', wrongNet.grid[5][2].elevated?.type === 'station' && wrongNet.grid[5][2].elevated?.railGrade === undefined);

  // 6.2 普铁列车：从高架车站附近生成，并在车站停靠
  let rng = 20261231;
  const origRandom = Math.random;
  Math.random = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 4294967296; };
  try {
    const train = spawnTrain(s.grid, 16, { current: 1 });
    check('spawnTrain：存在高架车站时可在高架线上生成普铁列车', !!train && !!s.grid[train.tileY]?.[train.tileX]?.elevated);
    if (train) {
      train.type = 'passenger';
      let sawStop = false;
      let offTrack = false;
      for (let frame = 0; frame < 600 && !sawStop; frame++) {
        updateTrain(train, 0.1, 1, s.grid, 16, [train]);
        if (train.atStation && train.tileX === 7 && train.tileY === 5) sawStop = true;
        if (!s.grid[train.tileY]?.[train.tileX]?.elevated) offTrack = true;
      }
      check('普铁列车驶入高架车站并停靠', sawStop);
      check('车站格列车抬升至高架桥面', Math.abs(railPose(train, s.grid).lift - DECK_HEIGHT) < .01);
      check('车站格对另一制式列车无抬升', railPose({ ...train, type: 'high_speed' }, s.grid).lift === 0);
      check('普铁列车全程在高架层轨道/车站上', !offTrack);
    }
  } finally {
    Math.random = origRandom;
  }

  // 6.3 高架高铁站与高铁列车
  let h = flatState(16);
  for (let x = 2; x <= 12; x++) h = put(h, x, 9, 'hsr_elevated', 'rail');
  h = put(h, 4, 9, 'hsr_station_elevated', 'grand_rail_terminal');
  h = put(h, 10, 9, 'hsr_station_elevated', 'grand_rail_terminal');
  check('高架高铁站 railGrade=high_speed', h.grid[9][4].elevated?.type === 'station' && h.grid[9][4].elevated?.railGrade === 'high_speed');
  check('高架高铁站轴向随高架高铁线路', h.grid[9][4].elevated?.axis === 'ns' && h.grid[9][10].elevated?.axis === 'ns');
  const hsrStations = findRailStations(h.grid, 16, 'high_speed');
  check('findRailStations(high_speed) 找到两座高架高铁站', hsrStations.length === 2);
  check('高架高铁站只属高铁网', isRailStationTile(h.grid, 16, 4, 9, 'high_speed') && !isRailStationTile(h.grid, 16, 4, 9, 'standard'));
  rng = 20261231;
  Math.random = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 4294967296; };
  try {
    const hsr = spawnHighSpeedTrain(h.grid, 16, { current: 1 });
    check('spawnHighSpeedTrain：两座高架高铁站之间可生成动车组', !!hsr && (hsr.route?.length ?? 0) >= 3, hsr?.route?.length);
    if (hsr) {
      const startsAtStation = hsr.route![0].x === 4 || hsr.route![0].x === 10;
      // 循环线路：两端高架高铁站都是折返停靠站（terminal），列车到终点站折返后继续运营
      const terminalXs = (hsr.routeStops ?? [])
        .filter((s) => s.terminal)
        .map((s) => s.stationX)
        .sort((a, b) => a - b);
      check('动车组路线从高架高铁站出发，两座高架站都是折返停靠站',
        startsAtStation && terminalXs.length === 2 && terminalXs[0] === 4 && terminalXs[1] === 10,
        { startsAtStation, terminalXs });
      let sawStop = false;
      let sawMid = false;
      let offTrack = false;
      for (let frame = 0; frame < 1500; frame++) {
        const alive = updateTrain(hsr, 0.1, 1, h.grid, 16, [hsr]);
        if (!alive) break;
        if (hsr.atStation && (hsr.tileX === 4 || hsr.tileX === 10)) sawStop = true;
        if (hsr.tileX > 5 && hsr.tileX < 9) sawMid = true;
        if (!h.grid[hsr.tileY]?.[hsr.tileX]?.elevated) offTrack = true;
        if (sawStop && sawMid) break;
      }
      check('动车组在高架高铁站停靠', sawStop);
      check('动车组在高架层跨站间运行', sawMid);
      check('动车组全程在高架层', !offTrack);
    }
  } finally {
    Math.random = origRandom;
  }

  // 6.4 序列化与拆除
  const code = compressGameState(h);
  const back = decompressGameState(code);
  const bg = back?.grid as any;
  check('分享码保留高架车站类型与轴向', bg?.[9]?.[4]?.elevated?.type === 'station' && bg?.[9]?.[4]?.elevated?.axis === 'ns');
  check('分享码保留高架高铁站制式', bg?.[9]?.[4]?.elevated?.railGrade === 'high_speed');
  const code2 = compressGameState(s);
  const back2 = decompressGameState(code2);
  const bg2 = back2?.grid as any;
  check('分享码保留普速高架车站（无 railGrade）', bg2?.[5]?.[7]?.elevated?.type === 'station' && bg2?.[5]?.[7]?.elevated?.railGrade === undefined);
  const removed = bulldozeTile(h, 4, 9);
  check('拆除可移除高架高铁站', removed.grid[9][4].elevated === undefined && removed.grid[9][4].building.type === 'grass');
}

console.log(`\n结果：${pass} 通过，${fail} 失败`);
if (fail > 0) process.exit(1);
