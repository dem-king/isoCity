import assert from 'node:assert/strict';
import {
  commitFreeRoad,
  emptyRoadNet,
  getFreeRoadTileGeoms,
  makeGrassBuilding,
  makeRoadBuilding,
  removeRoadEdge,
  reverseOneWayRoad,
  rasterizeCurve,
  snapFreeRoadPoint,
  subCurveRange,
  validateFreeRoadDraft,
  type FreeRoadDraft,
} from '@/games/isocity/roadNet';
import type { GameState, Tile } from '@/types/game';
import { TOOL_INFO } from '@/games/isocity/types/game';
import { ROAD_BUILDING_TYPES } from '@/lib/roadTypes';

function emptyCity(): GameState {
  const size = 20;
  const grid = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => ({ x, y, building: makeGrassBuilding() } as Tile))
  );
  return { grid, gridSize: size, roadNet: emptyRoadNet() } as GameState;
}

function build(state: GameState, draft: FreeRoadDraft) {
  const result = commitFreeRoad(state, draft);
  assert.ok(result.ok, result.ok ? '' : result.reason);
  return result.state;
}

// 直线、曲线都以实际路种收费，旧道路交叉格不重复收费。
{
  const city = emptyCity();
  const draft = { ax: 3, ay: 9, bx: 15, by: 9 };
  for (const ctrl of [{ cx: 9 }, { cx: NaN, cy: 5 }, { cx: 9, cy: Infinity }, { cx: 1e8, cy: 2 }]) {
    assert.equal(validateFreeRoadDraft(city, { ...draft, ...ctrl }).ok, false);
  }
}

for (const kind of ROAD_BUILDING_TYPES) {
  for (const ctrl of [undefined, { cx: 9, cy: 4 }]) {
    const city = emptyCity();
    for (let y = 1; y < 19; y++) city.grid[y][9].building = makeRoadBuilding('road');
    const draft = { ax: 3, ay: 9, bx: 15, by: 9, ...ctrl, kind };
    const preview = validateFreeRoadDraft(city, draft);
    const result = commitFreeRoad(city, draft);
    assert.ok(preview.ok && result.ok, kind);
    assert.equal(preview.kind, kind);
    assert.equal(preview.curve, ctrl ? 'quad' : 'line');
    assert.equal(result.cost, preview.cost);
    assert.equal(result.cost, result.newTiles * TOOL_INFO[kind].cost);
    assert.equal(result.newTiles, preview.spans.filter(s => s.x !== 9).length);
    assert.ok(result.label.includes(kind === 'road' ? '道路' : TOOL_INFO[kind].name));
    const { grid, roadNet } = result.state;
    assert.equal(roadNet!.edges[result.edgeId].kind, kind);
    for (const { x, y } of preview.owned) assert.equal(grid[y][x].building.type, kind);
    const clean = removeRoadEdge(result.state, result.edgeId);
    for (const { x, y } of preview.spans) {
      assert.equal(clean.grid[y][x].roadTravel, undefined);
      assert.equal(clean.grid[y][x].building.type, city.grid[y][x].building.type);
    }
  }
}
console.log(`  · ${ROAD_BUILDING_TYPES.length} 种地面道路直线 / 曲线、预览报价、旧路接入与拆除通过`);

{
  const city = emptyCity();
  const draft = { ax: 3, ay: 12, bx: 15, by: 12, cx: 9, cy: 4, kind: 'avenue' } as const;
  for (let y = 2; y <= 17; y++) city.grid[y][9].building.type = 'rail';
  const r = commitFreeRoad(city, draft);
  assert.ok(r.ok);
  const updated = build(r.state, { ax: 2, ay: 16, bx: 6, by: 16, kind: 'bike_lane' });
  assert.equal(updated.grid[8][9].building.type, 'avenue');
  assert.equal(updated.grid[8][9].hasRailOverlay, true);
  const removed = removeRoadEdge(updated, r.edgeId);
  assert.equal(removed.grid[8][9].building.type, 'rail');
  assert.equal(removed.grid[8][9].hasRailOverlay, false);
  city.grid[8][9].building.railGrade = 'high_speed';
  assert.equal(validateFreeRoadDraft(city, draft).ok, false);
}

// 已命名单行道翻向、再交叉时，路名和行车方向都应传给两个子段。
{
  const built = commitFreeRoad(emptyCity(), { ax: 3, ay: 10, bx: 15, by: 10, kind: 'road_oneway' });
  assert.ok(built.ok);
  const edge = built.state.roadNet!.edges[built.edgeId];
  edge.roadName = '滨河路';
  const reversed = reverseOneWayRoad(built.state, built.edgeId);
  const crossed = build(reversed, { ax: 9, ay: 3, bx: 9, by: 16, kind: 'bike_lane' });
  const pieces = Object.values(crossed.roadNet!.edges);
  const oneWay = pieces.filter(e => e.kind === 'road_oneway');
  const lane = pieces.filter(e => e.kind === 'bike_lane');
  assert.equal(oneWay.length, 2);
  assert.equal(lane.length, 2);
  assert.ok(oneWay.every(e => e.streetId === built.edgeId && e.roadName === '滨河路' && e.reversed));
  assert.ok(lane.every(e => e.streetId === lane[0].id && !e.roadName && !e.reversed));
  assert.equal(edge.reversed, undefined);
}

// 光标在端点磁吸圈外，但投影到边上的点仍在圈内：预览与落地不能相差近一格。
{
  const state = build(emptyCity(), { ax: 8, ay: 5, bx: 14, by: 5 });
  const point = snapFreeRoadPoint(state.grid, 20, state.roadNet, 8.74, 5.51);
  const draft = { ax: point.x, ay: point.y, bx: 9, by: 13 };
  const check = validateFreeRoadDraft(state, draft);
  assert.ok(check.ok);
  assert.deepEqual([point.x, point.y], [check.norm.ax, check.norm.ay]);
  assert.equal(point.snapped, 'node');
  const joined = build(state, draft);
  assert.equal(Object.keys(joined.roadNet!.nodes).length, 3);

  // 网格路格心也必须使用与鼠标预览相同的吸附规则。
  const city = emptyCity();
  for (let y = 4; y <= 10; y++) city.grid[y][8].building = makeRoadBuilding('avenue');
  const target = snapFreeRoadPoint(city.grid, 20, city.roadNet, 8.4, 8.45);
  const result = build(city, { ax: 4, ay: 4, bx: 8.4, by: 8.45 });
  const edge = Object.values(result.roadNet!.edges)[0];
  assert.deepEqual(result.roadNet!.nodes[edge.b], { x: target.x, y: target.y });
  assert.equal(result.grid[8][8].roadEdgeId, undefined);
}

// 同一对端点的镜像弧线可以围成闭环，反向重画同一侧弧线仍应拒绝。
{
  const first = build(emptyCity(), { ax: 3, ay: 9, bx: 15, by: 9, cx: 9, cy: 1 });
  assert.equal(validateFreeRoadDraft(first, { ax: 15, ay: 9, bx: 3, by: 9, cx: 9, cy: 1 }).ok, false);
  const loop = build(first, { ax: 15, ay: 9, bx: 3, by: 9, cx: 9, cy: 17 });
  assert.equal(Object.keys(loop.roadNet!.nodes).length, 2);
  assert.equal(Object.keys(loop.roadNet!.edges).length, 2);
}

// 顶点恰落在 (6.5, 5.5) 格角。沿负方向采样时不可提前进入下一格又回退。
{
  const ctrl = { x: 6.5, y: 2 };
  const a = { x: 10, y: 9 };
  const b = { x: 3, y: 9 };
  const tiles = (p: typeof a, q: typeof b) =>
    rasterizeCurve(p, q, ctrl).spans.map(({ x, y }) => [x, y]);
  const before = tiles(a, b);
  assert.deepEqual(before, tiles(b, a).reverse());
  const curve = build(emptyCity(), { ax: a.x, ay: a.y, bx: b.x, by: b.y, cx: ctrl.x, cy: ctrl.y });
  const junction = build(curve, { ax: 6.5, ay: 1, bx: 6.5, by: 5.5 });
  assert.equal(getFreeRoadTileGeoms(junction.roadNet, 7, 6).length, 3);
  for (const [x, y] of before) {
    const owner = junction.grid[y][x].roadEdgeId;
    assert.ok(owner && junction.roadNet!.edges[owner].curve === 'quad', '接入支路后原曲线仍应连通');
  }
}
// 加入路口后各段独立栅格化，靠近格角的曲线仍须经过原来的地块。
{
  const a = { x: 6.5, y: 7.5 };
  const b = { x: 2, y: 2.5 };
  const ctrl = { x: 4.25, y: 8 };
  const cells = (from: number, to: number) => {
    const piece = subCurveRange(a, b, ctrl, from, to);
    return rasterizeCurve(piece.a, piece.b, piece.ctrl).spans.map(({ x, y }) => [x, y]);
  };
  const whole = cells(0, 1);
  for (const t of [0.5, 0.373]) {
    const left = cells(0, t);
    const right = cells(t, 1);
    assert.deepEqual(left.at(-1), right[0]);
    assert.deepEqual([...left, ...right.slice(1)], whole);
  }
}
console.log('  · 预览与提交吸附 / 镜像曲线闭环 / 半格边界路口 / 分段地块归属 通过');

function assertCrossing(city: GameState, draft: FreeRoadDraft) {
  const preview = validateFreeRoadDraft(city, draft);
  const built = commitFreeRoad(city, draft);
  assert.ok(preview.ok && built.ok);
  const added = new Set<number>();
  for (const row of built.state.grid) for (const { x, y, roadEdgeId } of row) {
    if (city.grid[y][x].roadEdgeId) assert.ok(roadEdgeId, '不能丢失已有道路格');
    else if (roadEdgeId) added.add(y * city.gridSize + x);
  }
  assert.deepEqual(new Set(preview.owned.map(p => p.y * city.gridSize + p.x)), added);
  assert.equal(added.size, built.newTiles);
  assert.equal(built.cost, added.size * TOOL_INFO[preview.kind].cost);
  assert.equal(preview.cost, built.cost);
  return built.state;
}

// 直线恰好穿过格角，旧曲线上的折线近似交点会让远处的直线偏到相邻格。
{
  const city = build(emptyCity(), { ax: 3, ay: 10, bx: 6, by: 15, cx: 12, cy: 12, kind: 'dirt_road' });
  const built = assertCrossing(city, { ax: 16, ay: 8, bx: 2, by: 14, kind: 'bike_lane' });
  assert.equal(built.grid[9][12].building.type, 'bike_lane');
  assert.equal(built.grid[10][13].building.type, 'grass');
}

// 路口恰在半格角，零长度过渡格仍归交叉口，两路都应贯通。
{
  const city = build(emptyCity(), { ax: 9, ay: 2, bx: 2, by: 9 });
  const built = assertCrossing(city, { ax: 2, ay: 2, bx: 9, by: 9 });
  assert.equal(getFreeRoadTileGeoms(built.roadNet, 6, 6).length, 4);
}

// 交点贴近旧路端点时会共用节点。按合并后的实际占地报价、检查建筑和水域。
{
  const city = build(emptyCity(), { ax: 8, ay: 8.02, bx: 8, by: 2 });
  const draft = { ax: 4, ay: 4, bx: 12, by: 12, kind: 'avenue' } as const;
  city.grid[4][5].building.type = 'house_small'; // 草稿经过，吸附后避开。
  const built = assertCrossing(city, draft);
  assert.equal(built.grid[4][5].building.type, 'house_small');
  assert.equal(built.grid[5][4].building.type, 'avenue');
  city.grid[4][5].building = makeGrassBuilding();
  for (const obstacle of ['water', 'house_small'] as const) {
    city.grid[5][4].building.type = obstacle;
    assert.equal(validateFreeRoadDraft(city, draft).ok, false);
    assert.equal(commitFreeRoad(city, draft).ok, false);
  }
}

// 极近的交点合并若会挪动路口外的曲线路面，应保留原路并提示调整。
{
  const first = build(emptyCity(), { ax: 12, ay: 3, bx: 5, by: 10 });
  const city = build(first, { ax: 17.4375, ay: 9.125, bx: 3, by: 14, cx: 8.25, cy: 2 });
  const draft = { ax: 5, ay: 4, bx: 9, by: 17 };
  assert.equal(validateFreeRoadDraft(city, draft).ok, false);
  assert.equal(commitFreeRoad(city, draft).ok, false);
  assert.ok(city.grid[7][11].roadEdgeId);
}
console.log('  · 格角交叉、临近路口合并、实际占地计费和障碍检查通过');
