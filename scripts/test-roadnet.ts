import assert from 'node:assert/strict';
import type { GameState, Tile } from '@/types/game';
import { ROAD_NAME_LIMIT, normalizeRoadName, renameRoad, roadNameChoices } from '@/games/isocity/roadNames';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { bulldozeTile, createBridgesOnPath, placeBuilding } from '@/lib/simulation';
import { allowsRoadStep } from '@/games/isocity/roadNet/travel';
import { buildStraightPath, commitRoadBridge, planRoadBridge, reverseRoadBridge, trackPreview } from '@/components/game/trackDrag';
import { withoutCitizenFeed } from '@/lib/citySaveSnapshot';
import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import './test-roadnet-junctions';
import {
  commitFreeRoad,
  removeRoadEdge,
  validateFreeRoadDraft,
  shiftRoadNet,
  cropRoadNetState,
  snapFreeRoadPoint,
  buildFreeRoadTileGeomMap,
  getFreeRoadTileGeoms,
  geomPoseAt,
  geomChordDir,
  rasterizeCurve,
  sampleEdgeForRender,
  emptyRoadNet,
  tileKey,
  TILE_GEOM_SEGMENTS,
  type RoadSpan,
  type RoadDir,
} from '@/games/isocity/roadNet';

function grassTile(x: number, y: number): Tile {
  return {
    x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    building: {
      type: 'grass', level: 0, population: 0, jobs: 0, powered: false, watered: false,
      onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
    },
  };
}

function makeState(size = 30): GameState {
  const grid: Tile[][] = [];
  for (let y = 0; y < size; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < size; x++) row.push(grassTile(x, y));
    grid.push(row);
  }
  return { grid, gridSize: size, roadNet: undefined } as unknown as GameState;
}

{
  for (const kind of ['road_oneway', 'road_ramp'] as const) {
    for (const [dx, dy, dir, back] of [[1, 0, 'south', 'north'], [-1, 0, 'north', 'south'],
        [0, 1, 'west', 'east'], [0, -1, 'east', 'west']] as const) {
      const state = makeState();
      state.selectedTool = 'elevated_road'; // 远程玩家可能持有不同工具
      const tile = (s: GameState, n: number) => s.grid[8 + n * dy][8 + n * dx];
      for (let i = -1; i <= 1; i++) tile(state, i).building.type = 'water';
      const result = commitRoadBridge(state, { kind, ax: 8 - dx * 3, ay: 8 - dy * 3, bx: 8 + dx * 3, by: 8 + dy * 3 });
      assert.ok(result?.ok);
      assert.equal(result.state.selectedTool, state.selectedTool);
      assert.equal(tile(state, 0).building.type, 'water');
      assert.equal(tile(state, -2).building.type, 'grass');
      const reversed = reverseRoadBridge(result.state, 8 - dx * 2, 8 - dy * 2);
      for (let i = -3; i < 3; i++) {
        const a = tile(result.state, i), b = tile(result.state, i + 1);
        assert.equal(allowsRoadStep(a, b, dir), true);
        assert.equal(allowsRoadStep(b, a, back), false);
        assert.equal(allowsRoadStep(b, a, back, 'pedestrian'), true);
        assert.equal(allowsRoadStep(tile(reversed, i + 1), tile(reversed, i), back), true);
      }
    }
  }
}

{
  let state = makeState();
  state.selectedTool = 'road';
  for (const x of [3, 4, 5]) state.grid[2][x].building.type = 'water';
  const draft = { ax: 7.1, ay: 2.2, bx: 1.2, by: 1.9 };
  const bridge = planRoadBridge(state, draft);
  assert.ok(bridge);
  assert.deepEqual(bridge.approaches.map(p => p.x), [7, 6, 2, 1]);
  assert.equal(bridge.cost, 100, '仅收取两岸四格新道路的费用');
  assert.equal(planRoadBridge(state, { ...draft, cx: 4, cy: 5 }), null, '曲线不能被拉直');
  assert.equal(planRoadBridge(state, { ...draft, by: 3 }), null, '斜线保持自由方向');
  assert.equal(planRoadBridge(state, { ...draft, bx: 6 }), null, '陆地上不锁定方向');
  assert.equal(planRoadBridge(state, { ...draft, bx: 4 }), null, '未到对岸不能架桥');
  assert.equal(planRoadBridge(state, { ...draft, kind: 'bike_lane' }), null);
  for (const { x, y } of bridge.approaches) state = placeBuilding(state, x, y, 'road', null);
  const linked = createBridgesOnPath(state, bridge.path, 'road');
  assert.deepEqual(bridge.path.map(({ x, y }) => linked.grid[y][x].building.type),
    ['road', 'road', 'bridge', 'bridge', 'bridge', 'road', 'road']);
  console.log('  · 自由直线跨河自动架桥，保留陆地自由绘制');
}

{
  // 两岸各有一条横向可架桥支路，拖动只能在选定的纵向河道施工。
  const path = buildStraightPath({ x: 5, y: 5 }, { x: 5, y: 8 }, 'v');
  for (const kind of ['road', 'rail', 'hsr'] as const) {
    const state = makeState();
    for (const y of [5, 8]) {
      state.grid[y][4].building.type = 'water';
      for (const x of [3, 5]) {
        const building = state.grid[y][x].building;
        building.type = kind === 'road' ? 'road' : 'rail';
        if (kind === 'hsr') building.railGrade = 'high_speed';
      }
    }
    for (const y of [6, 7]) state.grid[y][5].building.type = 'water';
    assert.deepEqual(trackPreview(state.grid, path, kind), ['land', 'valid', 'valid', 'land']);
    const linked = createBridgesOnPath(state, path, kind);
    const reverse = createBridgesOnPath(state, [...path].reverse(), kind);
    for (const y of [6, 7]) {
      const { building } = linked.grid[y][5];
      assert.equal(building.bridgeOrientation, 'ew');
      assert.equal(building.bridgeTrackType, kind);
      assert.deepEqual(reverse.grid[y][5].building, building);
      assert.equal(state.grid[y][5].building.type, 'water', '架桥不修改撤销快照');
    }
    for (const y of [5, 8]) assert.equal(linked.grid[y][4].building.type, 'water', '不得额外架设支路桥');
    assert.equal(createBridgesOnPath(linked, path, kind), linked, '重复提交不重建');
  }
  console.log('  · 道路、普铁与高铁跨水只建所选水段，逆向拖动结果相同');
}

{
  const state = makeState();
  state.selectedTool = 'road';
  const draft = { ax: 1, ay: 9, bx: 13, by: 9 };
  for (const x of [6, 7, 8, 11]) state.grid[9][x].building.type = 'water';
  for (const kind of ['bike_lane', 'pedestrian_path', 'cobblestone_road', 'community_path'] as const) {
    state.grid[9][3].building.type = kind;
    assert.equal(planRoadBridge(state, draft), null, '纯慢行道阻断引道时不能预告架桥');
  }
  state.grid[9][3].building.type = 'avenue';
  state.grid[9][12].building.type = 'road';
  const bridge = planRoadBridge(state, { ...draft, bx: 11 });
  assert.ok(bridge, '拖到水面末格时可以连接紧邻的既有对岸道路');
  let built = state;
  for (const { x, y } of bridge.approaches) built = placeBuilding(built, x, y, 'road', null);
  const linked = createBridgesOnPath(built, bridge.path);
  assert.equal(linked.grid[9][3].building.type, 'avenue');
  assert.equal(linked.grid[9][6].building.bridgeSpan, 3);
  assert.equal(linked.grid[9][11].building.bridgeSpan, 1);
  console.log('  · 多段水面、旧路接入与慢行引道阻断检查通过');
}

const STEP: Record<RoadDir, { dx: number; dy: number }> = {
  north: { dx: -1, dy: 0 },
  south: { dx: 1, dy: 0 },
  east: { dx: 0, dy: -1 },
  west: { dx: 0, dy: 1 },
};

function assertFourConnected(spans: RoadSpan[], label: string) {
  const seen = new Set<string>();
  for (let i = 0; i < spans.length; i++) {
    const k = tileKey(spans[i].x, spans[i].y);
    assert.ok(!seen.has(k), `${label}: 不得重复经过地块 ${k}`);
    seen.add(k);
    if (i === 0) continue;
    const prev = spans[i - 1];
    const cur = spans[i];
    const step = STEP[cur.inDir];
    assert.equal(prev.x + step.dx, cur.x, `${label}: 第 ${i} 步 x 不连续`);
    assert.equal(prev.y + step.dy, cur.y, `${label}: 第 ${i} 步 y 不连续`);
    assert.equal(prev.outDir, cur.inDir, `${label}: 第 ${i} 步方向不衔接`);
  }
}

function assertContinuous(spans: RoadSpan[], label: string) {
  for (let i = 1; i < spans.length; i++) {
    const prev = spans[i - 1];
    const cur = spans[i];
    const d = Math.hypot(prev.ex1 - cur.ex0, prev.ey1 - cur.ey0);
    assert.ok(d < 1e-6, `${label}: 第 ${i} 个接缝不闭合（${d}）`);
    assert.ok(Math.abs(prev.s1 - cur.s0) < 1e-6, `${label}: 第 ${i} 个弧长区间不衔接`);
  }
  for (const sp of spans) {
    assert.ok(sp.s1 >= sp.s0 - 1e-9, `${label}: 弧长回退`);
  }
}

// 1. 直线：沿 x 轴 6 格
{
  const { spans, len } = rasterizeCurve({ x: 2, y: 2 }, { x: 8, y: 2 }, undefined);
  assert.equal(spans.length, 7);
  assert.ok(Math.abs(len - 6) < 1e-9);
  assert.equal(spans[0].x, 2);
  assert.equal(spans[spans.length - 1].x, 8);
  assert.ok(spans.every((s) => s.y === 2 && s.inDir === 'south'));
  assertFourConnected(spans, '直线');
  assertContinuous(spans, '直线');
  console.log('  · 直线栅格化通过');
}

// 2. 45° 对角线：穿过格角时插入零长度地块，保持 4 连通
{
  const { spans, len } = rasterizeCurve({ x: 2, y: 2 }, { x: 6, y: 6 }, undefined);
  assert.ok(Math.abs(len - 4 * Math.SQRT2) < 1e-6, `45° 长度 ${len}`);
  assertFourConnected(spans, '45°');
  assertContinuous(spans, '45°');
  const zeroSpans = spans.filter((s) => s.s1 - s.s0 < 1e-9);
  assert.ok(zeroSpans.length >= 1, '45° 应包含零长度过渡格');
  assert.equal(spans[0].x, 2);
  assert.equal(spans[0].y, 2);
  assert.equal(spans[spans.length - 1].x, 6);
  assert.equal(spans[spans.length - 1].y, 6);
  // 过渡格不产生停顿：总弧长守恒
  const sum = spans.reduce((acc, s) => acc + (s.s1 - s.s0), 0);
  assert.ok(Math.abs(sum - len) < 1e-6);
  console.log(`  · 45° 对角栅格化通过（${spans.length} 格，含 ${zeroSpans.length} 个过渡格）`);
}

// 3. 任意斜率直线
{
  const { spans, len } = rasterizeCurve({ x: 2, y: 2 }, { x: 9, y: 5 }, undefined);
  assert.ok(Math.abs(len - Math.hypot(7, 3)) < 1e-6);
  assertFourConnected(spans, '斜线');
  assertContinuous(spans, '斜线');
  assert.equal(spans[spans.length - 1].x, 9);
  assert.equal(spans[spans.length - 1].y, 5);
  console.log(`  · 任意斜率栅格化通过（${spans.length} 格）`);
}

// 4. 二次贝塞尔曲线
{
  const a = { x: 2, y: 2 };
  const c = { x: 7, y: -2 };
  const b = { x: 12, y: 6 };
  const { spans, len } = rasterizeCurve(a, b, c);
  assert.ok(len > Math.hypot(10, 4), '曲线长度应大于弦长');
  assertFourConnected(spans, '曲线');
  assertContinuous(spans, '曲线');
  assert.equal(spans[0].x, 2);
  assert.equal(spans[0].y, 2);
  assert.equal(spans[spans.length - 1].x, 12);
  assert.equal(spans[spans.length - 1].y, 6);
  // 曲线应向上方（y 更小）鼓出
  const minY = Math.min(...spans.map((s) => s.y));
  assert.ok(minY <= 1, `控制点 (7,-2) 应把曲线拉向 y<=1，实际 minY=${minY}`);
  console.log(`  · 曲线栅格化通过（${spans.length} 格，弧长 ${len.toFixed(2)}）`);
}

// 5. 提交 / 校验 / 拆除 / 穿过旧道路
{
  let state = makeState(30);
  const before = state;

  // 太短
  const tooShort = validateFreeRoadDraft(state, { ax: 5, ay: 5, bx: 5.3, by: 5.2 });
  assert.equal(tooShort.ok, false);

  // 正常直连
  const res = commitFreeRoad(state, { ax: 4, ay: 4, bx: 10, by: 4 });
  assert.ok(res.ok);
  if (!res.ok) throw new Error('unreachable');
  state = res.state;
  assert.equal(res.newTiles, 7);
  assert.equal(res.cost, 7 * 25);
  assert.ok(state.roadNet && Object.keys(state.roadNet.edges).length === 1);
  for (let x = 4; x <= 10; x++) {
    const t = state.grid[4][x];
    assert.equal(t.building.type, 'road');
    assert.equal(t.roadEdgeId, res.edgeId);
  }
  const untouched = state.grid[4][3];
  assert.equal(untouched.building.type, 'grass');

  // 与已有自由道路重叠 → 拒绝
  const overlap = validateFreeRoadDraft(state, { ax: 6, ay: 4, bx: 12, by: 4 });
  assert.equal(overlap.ok, false);

  // 重复同一条 → 拒绝
  const dup = validateFreeRoadDraft(state, { ax: 4, ay: 4, bx: 10, by: 4 });
  assert.equal(dup.ok, false);

  // 从端点吸附延伸（共享节点）
  const res2 = commitFreeRoad(state, { ax: 10, ay: 4, bx: 10, by: 9 });
  assert.ok(res2.ok);
  if (!res2.ok) throw new Error('unreachable');
  state = res2.state;
  assert.equal(Object.keys(state.roadNet!.edges).length, 2);
  assert.equal(Object.keys(state.roadNet!.nodes).length, 3, '共享端点节点应复用');
  // 格 (10,4) 已属于第一条边，第二条边穿过它时保持原归属
  assert.equal(state.grid[4][10].roadEdgeId, res.edgeId);

  // 几何：直边每格一个几何，弦长 1
  const geomMap = buildFreeRoadTileGeomMap(state.roadNet);
  const g = geomMap.get(tileKey(6, 4));
  assert.ok(g);
  assert.ok(Math.abs(g!.len - 1) < 1e-6);
  const p0 = geomPoseAt(g!, 0);
  const p1 = geomPoseAt(g!, 1);
  assert.ok(Math.abs(p0.x - 5.5) < 1e-6 && Math.abs(p1.x - 6.5) < 1e-6, '进格/出格点应在格边界');
  const chord = geomChordDir(g!);
  assert.ok(chord.x > 0 && Math.abs(chord.y) < 1e-6);

  // 穿过旧网格道路（手工摆一条旧 road 横穿）
  const legacyState = {
    ...makeState(30),
  } as GameState;
  for (let y = 2; y <= 12; y++) {
    legacyState.grid[y][8] = {
      ...grassTile(8, y),
      building: { ...grassTile(8, y).building, type: 'road' },
    };
  }
  const crossing = commitFreeRoad(legacyState, { ax: 4, ay: 7, bx: 12, by: 7 });
  assert.ok(crossing.ok, '应允许自由道路穿过既有网格道路');
  if (crossing.ok) {
    assert.equal(crossing.newTiles, 8, '穿过的那一格不计入新建格');
    assert.equal(crossing.state.grid[7][8].building.type, 'road');
    assert.equal(crossing.state.grid[7][8].roadEdgeId, undefined, '旧道路格保持原样');
    // 拆除后恢复草地，但旧道路格不受影响
    const removed = removeRoadEdge(crossing.state, crossing.edgeId);
    assert.equal(removed.grid[7][4].building.type, 'grass');
    assert.equal(removed.grid[7][8].building.type, 'road');
    assert.equal(removed.roadNet!.edges[crossing.edgeId], undefined);
  }

  // 拆除第一条边：其独占格恢复草地，与第二条边共用的端点格 (10,4) 归第二条边继续保留
  const removed = removeRoadEdge(state, res.edgeId);
  for (let x = 4; x <= 9; x++) {
    assert.equal(removed.grid[4][x].building.type, 'grass');
    assert.equal(removed.grid[4][x].roadEdgeId, undefined);
  }
  assert.equal(removed.grid[4][10].building.type, 'road');
  assert.equal(removed.grid[4][10].roadEdgeId, res2.edgeId, '搭接格应归剩余的边');
  assert.equal(Object.keys(removed.roadNet!.edges).length, 1);
  assert.equal(Object.keys(removed.roadNet!.nodes).length, 2);
  // 再拆第二条边：整条路全部恢复草地
  const removed2 = removeRoadEdge(removed, res2.edgeId);
  for (let y = 4; y <= 9; y++) {
    assert.equal(removed2.grid[y][10].building.type, 'grass');
  }
  assert.equal(Object.keys(removed2.roadNet!.edges).length, 0);

  // 原状态未被修改（不可变）
  assert.equal(before.grid[4][4].building.type, 'grass');

  // 曲线提交 + 几何连续性（格间接缝闭合）
  const curveRes = commitFreeRoad(state, { ax: 20, ay: 20, bx: 26, by: 25, cx: 24, cy: 18 });
  assert.ok(curveRes.ok, curveRes.ok ? '' : curveRes.reason);
  if (curveRes.ok) {
    const net = curveRes.state.roadNet!;
    const edge = net.edges[curveRes.edgeId];
    assert.equal(edge.curve, 'quad');
    const map = buildFreeRoadTileGeomMap(net);
    // 按渲染折线验证：格内几何的端点都在曲线上
    const poly = sampleEdgeForRender(net, edge);
    assert.ok(poly.length > 10);
    // 连续两格在共享边界处闭合：沿边的每个地块几何首尾应与栅格区间一致
    const spans = rasterizeCurve(
      net.nodes[edge.a],
      net.nodes[edge.b],
      edge.cx !== undefined && edge.cy !== undefined ? { x: edge.cx, y: edge.cy } : undefined
    ).spans;
    let total = 0;
    for (const sp of spans) {
      const g = map.get(tileKey(sp.x, sp.y));
      assert.ok(g, `缺少地块 ${sp.x},${sp.y} 的几何`);
      total += g!.len;
      const a = geomPoseAt(g!, 0);
      const b = geomPoseAt(g!, 1);
      assert.ok(Math.hypot(a.x - sp.ex0, a.y - sp.ey0) < 1e-6, '几何起点应等于进格点');
      assert.ok(Math.hypot(b.x - sp.ex1, b.y - sp.ey1) < 1e-6, '几何终点应等于出格点');
    }
    assert.ok(Math.abs(total - edge.len) < 1e-6, `格内几何总长 ${total} 应等于边长 ${edge.len}`);
    // 采样点数量（9 点）
    const firstGeom = map.get(tileKey(spans[0].x, spans[0].y))!;
    assert.equal(firstGeom.pts.length, (TILE_GEOM_SEGMENTS + 1) * 2);
  }
  console.log('  · 提交 / 校验 / 拆除 / 穿旧路 / 曲线几何通过');
}

// 6. 扩图 / 缩图
{
  let state = makeState(30);
  const r = commitFreeRoad(state, { ax: 4, ay: 4, bx: 10, by: 4 });
  assert.ok(r.ok);
  if (!r.ok) throw new Error('unreachable');
  state = r.state;
  const shifted = shiftRoadNet(state.roadNet, 15, 15)!;
  for (const n of Object.values(shifted.nodes)) {
    assert.ok(n.x >= 15 && n.y >= 15);
  }
  // 缩图：越界边裁掉，地块退回草地
  const withNet = { ...state, grid: state.grid.map((row) => row.map((t) => t)) };
  const cropped = cropRoadNetState(withNet, 8, 0);
  assert.equal(Object.keys(cropped.roadNet!.edges).length, 0, '端点 10 在 [0,7] 外 → 边应被裁掉');
  assert.equal(cropped.roadNet!.edges[r.edgeId], undefined);
  // 裁剪后引用被删边的格恢复草地
  for (let x = 4; x <= 7; x++) {
    assert.equal(cropped.grid[4][x].building.type, 'grass');
  }
  // crop 结果为被裁剪的边时，保留在范围内的边
  const shiftedState = { ...state, roadNet: shiftRoadNet(state.roadNet, 0, 0)!, gridSize: 30 };
  const keep = cropRoadNetState(shiftedState, 30, 0);
  assert.equal(Object.keys(keep.roadNet!.edges).length, 1);
  assert.equal(keep, shiftedState, '未裁剪时应返回原对象');
  console.log('  · 扩图平移 / 缩图裁剪通过');
}

// 7. 吸附
{
  let state = makeState(30);
  const r = commitFreeRoad(state, { ax: 4, ay: 4, bx: 10, by: 4 });
  assert.ok(r.ok);
  if (!r.ok) throw new Error('unreachable');
  state = r.state;
  const snapNode = snapFreeRoadPoint(state.grid, 30, state.roadNet, 10.3, 4.2);
  assert.equal(snapNode.snapped, 'node');
  assert.equal(snapNode.x, 10);
  assert.equal(snapNode.y, 4);
  const snapCenter = snapFreeRoadPoint(state.grid, 30, state.roadNet, 6.1, 7.05);
  assert.equal(snapCenter.snapped, 'center');
  assert.equal(snapCenter.x, 6);
  assert.equal(snapCenter.y, 7);
  const snapFree = snapFreeRoadPoint(state.grid, 30, state.roadNet, 6.5, 7.5);
  assert.equal(snapFree.snapped, 'free');
  console.log('  · 施工吸附通过');
}

// 8. 空 RoadNet 基线
{
  const net = emptyRoadNet();
  assert.equal(Object.keys(net.nodes).length, 0);
  assert.equal(buildFreeRoadTileGeomMap(net).size, 0);
  console.log('  · 空路网基线通过');
}

// 9. 路口：端点吸附到已有边（T 型接入）；新路与已有自由路交叉（直 × 直、直 × 曲）；端点磁吸咬合
{
  const round = (v: number) => Math.round(v * 1000) / 1000;
  // --- T 型接入：在 (7, 4.2) 收尾 → 磁吸到已有直线 y=4 的 (7,4)，原边打断成两段 ---
  let state = makeState(30);
  const e1 = commitFreeRoad(state, { ax: 4, ay: 4, bx: 10, by: 4 });
  assert.ok(e1.ok);
  if (!e1.ok) throw new Error('unreachable');
  state = e1.state;
  const snapEdge = snapFreeRoadPoint(state.grid, 30, state.roadNet, 7.2, 4.25);
  assert.equal(snapEdge.snapped, 'edge', '靠近已有自由道路边应吸附到边上');
  assert.ok(Math.abs(snapEdge.x - 7.2) < 1e-6 && Math.abs(snapEdge.y - 4) < 1e-6, `边上吸附点应在路面中线上：(${snapEdge.x},${snapEdge.y})`);

  const tRes = commitFreeRoad(state, { ax: 7, ay: 1, bx: 7, by: 4.2 });
  assert.ok(tRes.ok, `T 型接入应成功：${tRes.ok ? '' : tRes.reason}`);
  if (!tRes.ok) throw new Error('unreachable');
  state = tRes.state;
  const netT = state.roadNet!;
  assert.equal(Object.keys(netT.edges).length, 3, 'T 型接入后：原路 2 段 + 新路 1 段');
  const jIds = Object.keys(netT.nodes).filter((id) => Math.abs(netT.nodes[id].x - 7) < 1e-6 && Math.abs(netT.nodes[id].y - 4) < 1e-6);
  assert.equal(jIds.length, 1, '路口节点应落在 (7,4) 且只有一个');
  const jId = jIds[0];
  const edgesAt7 = Object.values(netT.edges).filter((e) => e.a === jId || e.b === jId);
  assert.equal(edgesAt7.length, 3, '路口节点应连接 3 条边');
  for (const e of Object.values(netT.edges)) {
    if (e.curve === 'quad' && (e.cx === undefined || e.cy === undefined)) throw new Error('曲线段应保留控制点');
  }
  // 路口格上应能取到 3 条边的几何（供车辆按进格方向匹配）
  {
    const geomsHere = getFreeRoadTileGeoms(netT, 7, 4);
    assert.ok(geomsHere.length >= 3, `路口格 (7,4) 应有 3 条边的几何，实际 ${geomsHere.length}`);
  }
  // 拆除其中一段：只剩它的独占格退回草地，路口节点仍由另外两条边保留
  const pieces = Object.values(netT.edges);
  const westPiece = pieces.find((e) => {
    const a = netT.nodes[e.a];
    const b = netT.nodes[e.b];
    return (Math.abs(a.x - 4) < 1e-6 && Math.abs(b.x - 7) < 1e-6 && Math.abs(a.y - 4) < 1e-6 && Math.abs(b.y - 4) < 1e-6) ||
      (Math.abs(b.x - 4) < 1e-6 && Math.abs(a.x - 7) < 1e-6 && Math.abs(a.y - 4) < 1e-6 && Math.abs(b.y - 4) < 1e-6);
  });
  assert.ok(westPiece, '应能找到 (4,4)-(7,4) 段');
  const afterRemove = removeRoadEdge(state, westPiece!.id);
  assert.equal(afterRemove.grid[4][5].building.type, 'grass', '拆掉的独占格恢复草地');
  assert.equal(afterRemove.grid[4][7].roadEdgeId !== undefined && afterRemove.grid[4][7].building.type, 'road', '路口格仍保留道路');
  assert.equal(afterRemove.grid[2][7].building.type, 'road', '北侧新路仍保留');

  // --- X 型交叉：直 × 直 ---
  let state2 = makeState(30);
  const h1 = commitFreeRoad(state2, { ax: 8, ay: 2, bx: 8, by: 12 });
  assert.ok(h1.ok);
  if (!h1.ok) throw new Error('unreachable');
  state2 = h1.state;
  const xRes = commitFreeRoad(state2, { ax: 3, ay: 7, bx: 13, by: 7 });
  assert.ok(xRes.ok, `直 × 直 交叉应成功：${xRes.ok ? '' : xRes.reason}`);
  if (!xRes.ok) throw new Error('unreachable');
  state2 = xRes.state;
  const netX = state2.roadNet!;
  assert.equal(Object.keys(netX.edges).length, 4, '十字交叉：双方各 2 段，共 4 段');
  const xNodes = Object.values(netX.nodes).filter((n) => Math.abs(n.x - 8) < 1e-6 && Math.abs(n.y - 7) < 1e-6);
  assert.equal(xNodes.length, 1, '交点应合并成一个节点');
  const xNodeId = Object.keys(netX.nodes).find((id) => Math.abs(netX.nodes[id].x - 8) < 1e-6 && Math.abs(netX.nodes[id].y - 7) < 1e-6)!;
  assert.equal(Object.values(netX.edges).filter((e) => e.a === xNodeId || e.b === xNodeId).length, 4, '交点节点应连接 4 条边');
  assert.ok(getFreeRoadTileGeoms(netX, 8, 7).length >= 2, '交叉格应有两条边的几何');
  // 交叉格的归属仍是先修的那条边（先建边优先）
  assert.ok(state2.grid[7][8].roadEdgeId !== undefined && state2.grid[7][8].building.type === 'road');

  // --- 直 × 曲 交叉（原先被“与已有自由道路重叠”拒绝） ---
  let state3 = makeState(30);
  const c1 = commitFreeRoad(state3, { ax: 4, ay: 10, bx: 14, by: 10, cx: 9, cy: 2 });
  assert.ok(c1.ok);
  if (!c1.ok) throw new Error('unreachable');
  state3 = c1.state;
  const curveLenBefore = c1.state.roadNet!.edges[c1.edgeId].len;
  const crossCurve = commitFreeRoad(state3, { ax: 9, ay: 2, bx: 9, by: 18 });
  assert.ok(crossCurve.ok, `直线穿过曲线应成功：${crossCurve.ok ? '' : crossCurve.reason}`);
  if (!crossCurve.ok) throw new Error('unreachable');
  state3 = crossCurve.state;
  const net3 = state3.roadNet!;
  const curvePieces = Object.values(net3.edges).filter((e) => e.curve === 'quad');
  assert.ok(curvePieces.length >= 2, `曲线应被打断成至少 2 段，实际 ${curvePieces.length}`);
  const curveLenAfter = curvePieces.reduce((acc, e) => acc + e.len, 0);
  assert.ok(Math.abs(curveLenAfter - curveLenBefore) / curveLenBefore < 0.03, `曲线打断后总长应守恒（${round(curveLenBefore)} → ${round(curveLenAfter)}）`);
  const linePieces = Object.values(net3.edges).filter((e) => e.curve === 'line' && e.kind === 'road');
  assert.ok(linePieces.length >= 2, '穿过曲线的新路也应被交点分段');
  // 曲线被打断后仍保持二次贝塞尔（每段都有控制点）
  for (const e of curvePieces) assert.ok(e.cx !== undefined && e.cy !== undefined, '曲线分段应保留控制点');
  // 交点格上两条边的几何都能找到
  {
    let foundMulti = false;
    for (let y = 0; y < 30 && !foundMulti; y++) {
      for (let x = 0; x < 30 && !foundMulti; x++) {
        if (getFreeRoadTileGeoms(net3, x, y).length >= 2) foundMulti = true;
      }
    }
    assert.ok(foundMulti, '交叉口附近应存在含多条边几何的格');
  }

  // --- 端点磁吸：新路端点离已有节点 0.6 以内自动咬合 ---
  let state4 = makeState(30);
  const s1 = commitFreeRoad(state4, { ax: 4, ay: 20, bx: 10, by: 20 });
  assert.ok(s1.ok);
  if (!s1.ok) throw new Error('unreachable');
  state4 = s1.state;
  const s2 = commitFreeRoad(state4, { ax: 10.5, ay: 20.4, bx: 10.5, by: 25 });
  assert.ok(s2.ok, `端点磁吸应成功：${s2.ok ? '' : s2.reason}`);
  if (!s2.ok) throw new Error('unreachable');
  const net4 = s2.state.roadNet!;
  assert.equal(Object.keys(net4.edges).length, 2);
  assert.equal(Object.keys(net4.nodes).length, 3, '新路端点应咬合到已有节点（共享节点，不再多出节点）');
  assert.equal(Object.keys(net4.nodes).filter((id) => Math.abs(net4.nodes[id].x - 10) < 1e-6 && Math.abs(net4.nodes[id].y - 20) < 1e-6).length, 1);

  // --- 重合仍拒绝 ---
  const overlapCurve = validateFreeRoadDraft(state3, { ax: 4, ay: 10, bx: 14, by: 10, cx: 9, cy: 2 });
  assert.equal(overlapCurve.ok, false, '沿原曲线重铺应拒绝');
  console.log('  · T 型接入 / 直 × 直、直 × 曲交叉 / 端点磁吸 / 分段拆除 通过');
}

// 10. 同一次施工的曲线被路口打断后，各段共享路名，另一次施工的路段互不干扰。
function savedCities(state: GameState): GameState[] {
  const saved = compressToUTF16(JSON.stringify(withoutCitizenFeed(state)));
  const local = JSON.parse(decompressFromUTF16(saved)) as GameState;
  const shared = decompressGameState(compressGameState({ ...state, stats: { ...state.stats, money: 2000 } }));
  assert.ok(shared?.grid);
  return [local, { ...state, ...shared }];
}

{
  const first = commitFreeRoad(makeState(), { kind: 'avenue', ax: 4, ay: 12, bx: 16, by: 12, cx: 10, cy: 4 });
  assert.ok(first.ok);
  const target = roadNameChoices(first.state, 4, 12)[0].target;
  const named = renameRoad(first.state, target, '  滨河\n  大道  ');
  assert.equal(roadNameChoices(first.state, 4, 12)[0].name, '', '撤销快照不被修改');
  assert.equal(roadNameChoices(named, 16, 12)[0].name, '滨河 大道');
  assert.equal(renameRoad(named, target, '滨河 大道'), named);
  const cropped = cropRoadNetState({
    ...named,
    gridSize: 24,
    grid: named.grid.slice(3, 27).map((row, y) => row.slice(3, 27).map((tile, x) => ({ ...tile, x, y }))),
  }, 24, 3);
  assert.equal(roadNameChoices(cropped, 7, 5)[0].name, '滨河 大道', '缩图后弯道、路名和占格应一起平移');
  const cross = commitFreeRoad(named, { kind: 'avenue', ax: 10, ay: 3, bx: 10, by: 16 });
  assert.ok(cross.ok);
  const choices = roadNameChoices(cross.state, 10, 8);
  assert.equal(choices.length, 2, '四个分段应对应两条街道');
  const other = choices.find(c => !c.name);
  assert.ok(other);
  const both = renameRoad(renameRoad(cross.state, other.target, '迎春大道'), target, '滨河大道');
  for (const restored of savedCities(both)) {
    assert.deepEqual(roadNameChoices(restored, 10, 8).map(c => c.name).sort(), ['滨河大道', '迎春大道'].sort());
    for (const x of [4, 16]) assert.equal(roadNameChoices(restored, x, 12)[0].name, '滨河大道');
    for (const y of [3, 16]) assert.equal(roadNameChoices(restored, 10, y)[0].name, '迎春大道');
    const cleared = renameRoad(restored, target, '   ');
    for (const x of [4, 16]) assert.equal(roadNameChoices(cleared, x, 12)[0].name, '');
    assert.equal(roadNameChoices(cleared, 10, 16)[0].name, '迎春大道');
  }
  assert.equal(normalizeRoadName('🌲'.repeat(ROAD_NAME_LIMIT + 1)), '🌲'.repeat(ROAD_NAME_LIMIT));
}

// 13. 十字路口两条地面街道与同一地块上方的高架各自命名。
for (const kind of ['road', 'avenue'] as const) {
  const state = makeState();
  for (let i = 3; i <= 16; i++) {
    state.grid[i][10].building.type = 'road';
    state.grid[10][i].building.type = kind;
    state.grid[10][i].elevated = { type: 'highway' };
  }
  state.grid[10][10].building.type = kind;
  for (let i = 20; i < 24; i++) state.grid[10][i].building.type = kind;
  const crossing = roadNameChoices(state, 10, 10);
  const eastWest = crossing.find(c => c.target.layer === 'ground' && c.target.axis === 'x');
  const northSouth = crossing.find(c => c.target.layer === 'ground' && c.target.axis === 'y');
  const deck = crossing.find(c => c.target.layer === 'elevated');
  assert.ok(eastWest && northSouth && deck, '同格应可选择两条地面路和高架');
  assert.equal(eastWest.kind, kind);
  assert.equal(northSouth.kind, 'road');
  const ground = renameRoad(renameRoad(state, eastWest.target, '春江街'), northSouth.target, '文庙街');
  const all = renameRoad(ground, deck.target, '环城高速');
  assert.equal(state.grid[10][10].building.roadNames, undefined);
  assert.equal(ground.grid[10][10].elevated?.roadNames, undefined);
  for (const restored of savedCities(all)) {
    for (const i of [3, 10, 16]) {
      assert.equal(restored.grid[10][i].building.roadNames?.x, '春江街');
      assert.equal(restored.grid[i][10].building.roadNames?.y, '文庙街');
      assert.equal(restored.grid[10][i].elevated?.roadNames?.x, '环城高速');
    }
    assert.equal(restored.grid[10][21].building.roadNames, undefined, '断开的路段不串名');
    const clear = renameRoad(restored, northSouth.target, '');
    assert.equal(clear.grid[3][10].building.roadNames, undefined);
    assert.deepEqual(clear.grid[10][10].building.roadNames, { x: '春江街' });
    assert.deepEqual(clear.grid[10][10].elevated?.roadNames, { x: '环城高速' });
  }
}
// 新曲线穿过已命名的网格路，交叉格仍可选到曲线。同一位置的高架保留自己的名字。
{
  const city = makeState();
  for (let i = 3; i <= 16; i++) {
    city.grid[i][10].building.type = 'road';
    city.grid[i][10].elevated = { type: 'highway' };
  }
  const ground = renameRoad(city, { layer: 'ground', x: 10, y: 8, axis: 'y' }, '沿江路');
  const deck = renameRoad(ground, { layer: 'elevated', x: 10, y: 8, axis: 'y' }, '沿江高架');
  const crossing = commitFreeRoad(deck, { kind: 'bike_lane', ax: 4, ay: 12, bx: 16, by: 12, cx: 10, cy: 4 });
  assert.ok(crossing.ok);
  const choice = roadNameChoices(crossing.state, 10, 8).find(c => c.target.layer === 'vector');
  assert.ok(choice);
  const all = renameRoad(crossing.state, choice.target, '滨江绿道');
  for (const restored of savedCities(all)) {
    const names = (city: GameState) => roadNameChoices(city, 10, 8).map(c => c.name).sort();
    assert.deepEqual(names(restored), ['沿江路', '沿江高架', '滨江绿道'].sort());
    const removed = removeRoadEdge(restored, crossing.edgeId);
    assert.deepEqual(names(removed), ['沿江路', '沿江高架'].sort());
    const deckRemoved = bulldozeTile(restored, 10, 8);
    assert.deepEqual(names(deckRemoved), ['沿江路', '滨江绿道'].sort());
    const gridRoadRemoved = bulldozeTile(deckRemoved, 10, 8);
    const reclaimed = gridRoadRemoved.grid[8][10];
    assert.equal(reclaimed.building.type, 'bike_lane');
    assert.equal(reclaimed.roadEdgeId, crossing.edgeId);
    assert.equal(reclaimed.roadTravel, restored.grid[8][10].roadTravel);
    assert.deepEqual(names(gridRoadRemoved), ['滨江绿道']);
    assert.equal(gridRoadRemoved.grid[7][10].building.roadNames?.y, '沿江路');
    assert.equal(gridRoadRemoved.grid[9][10].building.roadNames?.y, '沿江路');
    const bothRemoved = bulldozeTile(gridRoadRemoved, 10, 8);
    assert.equal(bothRemoved.grid[8][10].building.type, 'grass');
    assert.deepEqual(names(bothRemoved), []);
  }
}
console.log('  · 路名分段继承、网格十字路口、同格高架、清空与本地存档 / 分享恢复通过');
console.log('✓ 道路内核：4 连通栅格化、曲线几何、提交/拆除/扩缩图/吸附与道路命名全部通过');
