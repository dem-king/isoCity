import assert from 'node:assert/strict';
import { testRoadNet3D } from './test-roadnet-3d';
import type { GameState, Tile } from '@/types/game';
import {
  commitFreeRoad,
  emptyRoadNet,
  getFreeRoadTileGeom,
  makeRoadBuilding,
  rasterizeCurve,
  reverseOneWayRoad,
} from '@/games/isocity/roadNet';
import { getFreeGridConnections } from '@/games/isocity/roadNet/gridConnections';
import { findDrivingPath, findPathForMode, getVehicleDirectionOptionsAtLevel, isRoadTile } from '@/components/game/utils';
import { findRoadPath as findBusPath } from '@/games/isocity/transit/busNetwork';
import { buildRoadGraph, findRoadPath, nodeAtCoord } from '@/games/isocity/realism/roadGraph';
import type { CarDirection } from '@/components/game/types';
import { roadPose } from '@/components/game/roam/trafficPose';
import {
  type FreeExitOption,
  type TileTraversal,
  freeTileExitDirection,
  advanceRoadProgress,
  resolveRouteTraversal,
  getFreeStraightExit,
  listFreeTileExitOptions,
  pickFreeTileDirection,
  resolveFreeRoadTraversal,
  sampleTraversalWorld,
} from '@/components/game/freeRoadVehiclePath';

function grassTile(x: number, y: number): Tile {
  return {
    x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    building: {
      type: 'grass', level: 0, population: 0, jobs: 0, powered: false, watered: false,
      onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
    },
  };
}

function makeState(size = 20): GameState {
  const grid: Tile[][] = [];
  for (let y = 0; y < size; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < size; x++) row.push(grassTile(x, y));
    grid.push(row);
  }
  return { grid, gridSize: size, roadNet: emptyRoadNet() } as unknown as GameState;
}

const STEP: Record<CarDirection, { dx: number; dy: number }> = {
  north: { dx: -1, dy: 0 },
  south: { dx: 1, dy: 0 },
  east: { dx: 0, dy: -1 },
  west: { dx: 0, dy: 1 },
};
const OPP: Record<CarDirection, CarDirection> = {
  north: 'south', south: 'north', east: 'west', west: 'east',
};
const tileOf = (v: number) => Math.floor(v + 0.5);

// 单向弯道经过栅格时，进出格方向可以不同。要求自驾、公交、写实交通与画面一致。
for (const kind of ['road_oneway', 'road_ramp'] as const) {
  const draft = { ax: 4, ay: 6, bx: 14, by: 12, cx: 12, cy: 1, kind };
  const r = commitFreeRoad(makeState(), draft);
  assert.ok(r.ok);
  const { spans } = rasterizeCurve({ x: 4, y: 6 }, { x: 14, y: 12 }, { x: 12, y: 1 });
  const directions = (city: GameState, reversed: boolean) => {
    const { grid, roadNet, gridSize } = city;
    const graph = buildRoadGraph(grid, gridSize, undefined, 1);
    for (const [sx, sy, tx, ty, forward] of [[4, 6, 14, 12, true], [14, 12, 4, 6, false]] as const) {
      const expected = forward !== reversed;
      assert.equal(!!findDrivingPath(grid, gridSize, sx, sy, tx, ty), expected, kind);
      assert.equal(!!findBusPath(grid, gridSize, sx, sy, tx, ty), expected, kind);
      assert.equal(!!findRoadPath(graph, nodeAtCoord(graph, sx, sy), nodeAtCoord(graph, tx, ty)), expected, kind);
      if (kind === 'road_oneway') {
        assert.ok(findPathForMode(grid, gridSize, sx, sy, tx, ty, 'pedestrian'));
        assert.equal(!!findPathForMode(grid, gridSize, sx, sy, tx, ty, 'bicycle'), expected);
      }
    }
    for (const { x, y, inDir, outDir } of spans.slice(1, -1)) {
      const exit = reversed ? OPP[inDir] : outDir;
      const entry = reversed ? OPP[outDir] : inDir;
      assert.deepEqual(getVehicleDirectionOptionsAtLevel(grid, gridSize, x, y, 0, undefined, roadNet), [exit]);
      assert.equal(pickFreeTileDirection(roadNet, grid, gridSize, x, y, entry), exit);
      assert.equal(pickFreeTileDirection(roadNet, grid, gridSize, x, y, OPP[exit]), null);
    }
  };
  directions(r.state, false);
  if (kind === 'road_oneway') directions(reverseOneWayRoad(r.state, r.edgeId), true);
}

// 先铺慢行道再穿过机动车道，路口的两条方向各自保留路权。
for (const legacy of [false, true]) {
  let state = makeState();
  if (legacy) {
    for (let y = 2; y <= 17; y++) state.grid[y][9].building = makeRoadBuilding('bike_lane');
  } else {
    const bike = commitFreeRoad(state, { ax: 9, ay: 2, bx: 9, by: 17, kind: 'bike_lane' });
    assert.ok(bike.ok);
    state = bike.state;
  }
  const car = commitFreeRoad(state, { ax: 3, ay: 12, bx: 15, by: 12, cx: 9, cy: 4, kind: 'avenue' });
  assert.ok(car.ok);
  const { roadNet, grid, gridSize } = car.state;
  assert.ok(findDrivingPath(grid, gridSize, 3, 12, 15, 12));
  assert.ok(findBusPath(grid, gridSize, 15, 12, 3, 12));
  assert.ok(!isRoadTile(grid, gridSize, 9, 6));
  assert.deepEqual(getVehicleDirectionOptionsAtLevel(grid, gridSize, 9, 8, 0, undefined, roadNet).sort(), ['north', 'south']);
  assert.ok(findPathForMode(grid, gridSize, 9, 2, 9, 17, 'bicycle'));
}

{
  const r = commitFreeRoad(makeState(), { ax: 2, ay: 2, bx: 9, by: 9, kind: 'community_path' });
  assert.ok(r.ok);
  const { roadNet, grid, gridSize } = r.state;
  assert.equal(findDrivingPath(grid, gridSize, 2, 2, 9, 9), null);
  assert.equal(findPathForMode(grid, gridSize, 2, 2, 9, 9, 'ebike'), null);
  const path = findPathForMode(grid, gridSize, 2, 2, 9, 9, 'pedestrian');
  assert.ok(path);
  const traveler = { path, pathIndex: 1, tileX: 3, tileY: 2, direction: 'west' as const, progress: 0 };
  const pose = resolveRouteTraversal(roadNet, grid, traveler);
  assert.ok(pose && pose.len === 0, '45° 过渡格的实际长度应为 0');
  assert.ok(advanceRoadProgress(0, 0.01, pose) >= 1);
  const mid = sampleTraversalWorld(pose, 0);
  const left = roadPose({ ...traveler, sidewalkSide: 'left' }, grid, roadNet, 'ped');
  const right = roadPose({ ...traveler, sidewalkSide: 'right' }, grid, roadNet, 'ped');
  assert.ok(Math.hypot((left.x + right.x) / 2 - mid.x, (left.z + right.z) / 2 - mid.y) < 1e-6);
  const dx = right.x - left.x, dz = right.z - left.z;
  assert.ok(Math.abs(dx * mid.tx + dz * mid.ty) < 1e-6 && mid.tx * dz - mid.ty * dx > 0,
    '3D 行人应沿路径法线分别位于小径左右两侧');
}
console.log('  · 机动车、公交与慢行路径按实际路种分流，单行和匝道顺行验证通过');

function maxTurnAngle(trav: TileTraversal, steps: number) {
  let prev = sampleTraversalWorld(trav, 0);
  let max = 0;
  for (let i = 1; i <= steps; i++) {
    const curr = sampleTraversalWorld(trav, i / steps);
    const cross = prev.tx * curr.ty - prev.ty * curr.tx;
    const dot = prev.tx * curr.tx + prev.ty * curr.ty;
    max = Math.max(max, Math.abs(Math.atan2(cross, dot)));
    prev = curr;
  }
  return max;
}

function checkWalk(label: string, state: GameState, startX: number, startY: number, entryDir: CarDirection) {
  const grid = state.grid;
  const net = state.roadNet!;
  let x = startX;
  let y = startY;
  let dir = entryDir;
  let prevEnd: { x: number; y: number } | null = null;
  let tiles = 0;
  let lastExit: CarDirection = entryDir;
  let lastTile = { x, y };
  for (let guard = 0; guard < 80; guard++) {
    const geom = getFreeRoadTileGeom(net, x, y);
    if (!geom) break;
    lastTile = { x, y };
    const exitDir = freeTileExitDirection(geom, dir);
    assert.ok(exitDir, `${label}: (${x},${y}) 进格方向 ${dir} 应匹配格内曲线`);
    const trav = resolveFreeRoadTraversal(net, grid, x, y, dir, exitDir);
    assert.ok(trav, `${label}: (${x},${y}) 应解析出曲线路径`);
    const start = sampleTraversalWorld(trav, 0);
    const end = sampleTraversalWorld(trav, 1);
    if (prevEnd) {
      const gap = Math.hypot(start.x - prevEnd.x, start.y - prevEnd.y);
      assert.ok(gap < 1e-6, `${label}: (${x},${y}) 与上一格衔接跳变 ${gap} 格`);
    }
    // 格内至少采样 5 个点，位置与朝向均为有限值
    for (let i = 0; i <= 5; i++) {
      const p = sampleTraversalWorld(trav, i / 5);
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(Math.hypot(p.tx, p.ty) - 1) < 1e-6,
        `${label}: 坐标应为有限值且切向长度应为 1`);
    }
    prevEnd = end;
    lastExit = exitDir;
    tiles++;
    const st = STEP[exitDir!];
    x += st.dx;
    y += st.dy;
    dir = exitDir!;
  }
  return { lastTile, endTile: { x, y }, tiles, lastExit, endPos: prevEnd! };
}

// ---- 直线自由路：从 (4,10) 到 (11,10)（沿 +x = south 方向）----
{
  const state = makeState(20);
  const res = commitFreeRoad(state, { ax: 4, ay: 10, bx: 11, by: 10, kind: 'road' });
  assert.ok(res.ok, '直线自由路应能提交');
  state.grid = res.state.grid;
  state.roadNet = res.state.roadNet;

  const firstGeom = getFreeRoadTileGeom(state.roadNet, 4, 10);
  assert.ok(firstGeom, '起点格应有几何');
  const entry: CarDirection = firstGeom!.inDir as CarDirection;
  const fwd = checkWalk('直线正向', state, 4, 10, entry);
  assert.equal(fwd.tiles, 8, `直线应穿过 8 格，实际 ${fwd.tiles}`);
  assert.equal(fwd.endTile.x, 12);
  assert.equal(fwd.endTile.y, 10);

  // 反向（从终点格往起点走）
  const lastGeom = getFreeRoadTileGeom(state.roadNet, 11, 10);
  assert.ok(lastGeom);
  const backEntry = OPP[lastGeom!.outDir as CarDirection];
  const bwd = checkWalk('直线反向', state, 11, 10, backEntry);
  assert.equal(bwd.tiles, 8);

  // 普通网格格驶入自由路：路径为 [格心 → 自由格入口]，终点与自由格起点重合
  const gridStart = resolveFreeRoadTraversal(state.roadNet, state.grid, 3, 10, 'south', 'south');
  assert.ok(gridStart, '网格格驶向自由路应有收尾路径');
  const gEnd = sampleTraversalWorld(gridStart, 1);
  const gStart = sampleTraversalWorld(gridStart, 0);
  const freeStart = sampleTraversalWorld(resolveFreeRoadTraversal(state.roadNet, state.grid, 4, 10, 'south', 'south')!, 0);
  assert.ok(Math.hypot(gStart.x - 3, gStart.y - 10) < 1e-6, '网格格路径应从格心出发');
  assert.ok(Math.hypot(gEnd.x - freeStart.x, gEnd.y - freeStart.y) < 1e-6, '网格格路径终点应衔接自由格入口');
  assert.ok(gridStart!.len > 0.4 && gridStart!.len <= 1.001, `网格格收尾路径长度应不超过整格（实际 ${gridStart!.len.toFixed(3)}）`);
  console.log('  · 直线自由路：正向/反向逐格衔接连续、网格驶入收尾对齐通过');

  // 拆除后路径回到 null（不残留）
  state.roadNet = emptyRoadNet();
  assert.equal(resolveFreeRoadTraversal(state.roadNet, state.grid, 4, 10, 'south', 'south'), null);
}

// ---- 曲线自由路：a(4,4) → ctrl(12,2) → b(12,4)？ 取明显弯曲的二次贝塞尔 ----
{
  const state = makeState(24);
  const res = commitFreeRoad(state, { ax: 4, ay: 6, bx: 14, by: 12, cx: 12, cy: 1, kind: 'road' });
  assert.ok(res.ok, '曲线自由路应能提交');
  state.grid = res.state.grid;
  state.roadNet = res.state.roadNet;

  // 找起点格（节点 a 所在格）
  const startX = tileOf(4);
  const startY = tileOf(6);
  const startGeom = getFreeRoadTileGeom(state.roadNet, startX, startY);
  assert.ok(startGeom, '曲线起点格应有几何');
  const entry = startGeom!.inDir as CarDirection;
  const fwd = checkWalk('曲线正向', state, startX, startY, entry);
  const endX = tileOf(14);
  const endY = tileOf(12);

  const lastGeom = getFreeRoadTileGeom(state.roadNet, endX, endY);
  assert.ok(lastGeom);
  assert.deepEqual(fwd.lastTile, { x: endX, y: endY }, '曲线应止于终点节点所在格');
  const bwd = checkWalk('曲线反向', state, endX, endY, OPP[lastGeom!.outDir as CarDirection]);
  assert.equal(bwd.tiles, fwd.tiles, '曲线反向应走同样格数');
  assert.deepEqual(bwd.lastTile, { x: startX, y: startY }, '曲线反向应止于起点节点所在格');

  // 曲线上的朝向应平滑变化：格内相邻采样的角度差不应出现直角突变（> 0.7 rad）
  let x = startX;
  let y = startY;
  let dir = entry;
  let maxTurn = 0;
  for (let g = 0; g < 60; g++) {
    const geom = getFreeRoadTileGeom(state.roadNet, x, y);
    if (!geom) break;
    const exitDir = freeTileExitDirection(geom, dir)!;
    const trav = resolveFreeRoadTraversal(state.roadNet, state.grid, x, y, dir, exitDir)!;
    maxTurn = Math.max(maxTurn, maxTurnAngle(trav, 8));
    const st = STEP[exitDir];
    x += st.dx; y += st.dy; dir = exitDir;
  }
  assert.ok(maxTurn < 0.75, `曲线格内朝向应平滑，最大单步转角 ${maxTurn.toFixed(3)} rad`);
  console.log(`  · 曲线自由路：正向/反向逐格衔接连续（${fwd.tiles} 格），最大单步转角 ${maxTurn.toFixed(3)} rad 通过`);
}

// ---- 自由路路口转向：十字 / T 型 / 尽头掉头 ----
{
  // 十一路口：横向 (4,10)→(14,10)，纵向 (9,3)→(9,17)，交点格 (9,10)
  let st = makeState(20);
  let r = commitFreeRoad(st, { ax: 4, ay: 10, bx: 14, by: 10 });
  assert.ok(r.ok); if (!r.ok) throw new Error('unreachable');
  st = r.state;
  r = commitFreeRoad(st, { ax: 9, ay: 3, bx: 9, by: 17 });
  assert.ok(r.ok, r.ok ? '' : r.reason); if (!r.ok) throw new Error('unreachable');
  st = r.state;
  const net = st.roadNet!;
  const grid = st.grid;
  const size = 20;

  // 1) 十字路口：从西侧沿 +x('south') 驶入，应有 直行 + 左右转 三个选项
  const opts = listFreeTileExitOptions(net, 9, 10, 'south', grid[10][9].roadEdgeId);
  const dirs = opts.map((o) => o.exitDir).sort();
  assert.deepEqual(dirs, ['east', 'south', 'west'], `十字路口选项应含直行+左右转，实际 ${dirs.join(',')}`);
  assert.ok(opts.find((o) => o.straight)?.exitDir === 'south', '直行选项应是沿原边继续（south）');

  // 2) 方向选择：直行与转向都会出现，直行明显更频繁；且都合法
  let straightN = 0;
  let turnN = 0;
  for (let i = 0; i < 300; i++) {
    const d = pickFreeTileDirection(net, grid, size, 9, 10, 'south', grid[10][9].roadEdgeId, 0);
    assert.ok(d === 'south' || d === 'east' || d === 'west', `路口选择应来自三个候选，实际 ${d}`);
    if (d === 'south') straightN++; else turnN++;
  }
  // 权重 2:1:1 → 直行约 50%、左右转各约 25%；样本 300 次，给 6σ 余量防随机波动
  assert.ok(straightN >= 100 && straightN <= 200, `300 次中直行应约占一半，实际 ${straightN}`);
  assert.ok(turnN >= 80, `300 次中转向应约占一半，实际 ${turnN}`);

  // 3) 右转/左转路径：起点在西侧边界、经过路口节点(9,10)、终点在出格边界
  for (const turnDir of ['east', 'west'] as CarDirection[]) {
    const trav = resolveFreeRoadTraversal(net, grid, 9, 10, 'south', turnDir);
    assert.ok(trav, `路口转向 ${turnDir} 应解析出拼接路径`);
    if (!trav) continue;
    const p0 = sampleTraversalWorld(trav, 0);
    const p1 = sampleTraversalWorld(trav, 1);
    assert.ok(Math.hypot(p0.x - 8.5, p0.y - 10) < 0.1, `转向路径起点应在西侧边界 (8.5,10)，实际 (${p0.x.toFixed(2)},${p0.y.toFixed(2)})`);
    const expectEndY = turnDir === 'east' ? 9.5 : 10.5;
    assert.ok(Math.hypot(p1.x - 9, p1.y - expectEndY) < 0.12, `转向路径终点应在 ${expectEndY} 边界，实际 (${p1.x.toFixed(2)},${p1.y.toFixed(2)})`);
    // 路径应经过路口节点（格心 9,10）附近，且连续无跳变
    let minNodeD = Infinity;
    let prev = p0;
    for (let i = 1; i <= 40; i++) {
      const p = sampleTraversalWorld(trav, i / 40);
      minNodeD = Math.min(minNodeD, Math.hypot(p.x - 9, p.y - 10));
      const stepD = Math.hypot(p.x - prev.x, p.y - prev.y);
      assert.ok(stepD < 0.2, `转向路径采样点跳变 ${stepD.toFixed(3)}`);
      prev = p;
    }
    assert.ok(minNodeD < 0.12, `转向路径应经过路口节点附近（圆角半径内），最近距离 ${minNodeD.toFixed(3)}`);
    // 转向时车头朝向应连续平滑（圆角倒角生效：没有一步 90° 的硬折角）
    const maxTurnStep = maxTurnAngle(trav, 16);
    assert.ok(maxTurnStep < 0.75, `路口转向朝向应平滑（圆角倒角），最大单步转角 ${maxTurnStep.toFixed(3)} rad`);
  }

  // 4) 模拟整段行驶：沿横路进入路口格 → 右转 → 沿纵路向北直到尽头，逐格路径首尾相接
  let x = 4;
  let y = 10;
  let dir: CarDirection = 'south';
  let prevEnd: { x: number; y: number } | null = null;
  let turned = false;
  let visitedEndTile = false;
  for (let guard = 0; guard < 40; guard++) {
    const atJunction = x === 9 && y === 10;
    let exitDir: CarDirection;
    if (atJunction) {
      exitDir = 'east';
      turned = true;
    } else {
      const geom = getFreeRoadTileGeom(net, x, y);
      assert.ok(geom, `行驶途中 (${x},${y}) 应有自由路几何`);
      exitDir = freeTileExitDirection(geom!, dir)!;
    }
    const trav = resolveFreeRoadTraversal(net, grid, x, y, dir, exitDir);
    assert.ok(trav, `行驶途中 (${x},${y}) ${dir}→${exitDir} 应有路径`);
    const s = sampleTraversalWorld(trav!, 0);
    const e = sampleTraversalWorld(trav!, 1);
    if (prevEnd) {
      const gap = Math.hypot(s.x - prevEnd.x, s.y - prevEnd.y);
      assert.ok(gap < 0.12, `(${x},${y}) 与上一格不衔接：缺口 ${gap.toFixed(3)} 格`);
    }
    prevEnd = e;
    if (x === 9 && y === 3) { visitedEndTile = true; break; }
    const step = STEP[exitDir];
    x += step.dx;
    y += step.dy;
    dir = exitDir;
  }
  assert.ok(turned, '行驶途中应经过路口并转向');
  assert.ok(visitedEndTile, '转向后应沿纵路一直行驶到尽头格 (9,3)');

  // 4b) 反向进路口（从南往北，'east'）：进格段必须选「南边界 → 格心」那一段，不能误用「格心 → 北边界」
  {
    const jTrav = resolveFreeRoadTraversal(net, grid, 9, 10, 'east', 'east');
    assert.ok(jTrav, '反向直线通过路口应能解析路径');
    const js = sampleTraversalWorld(jTrav!, 0);
    const je = sampleTraversalWorld(jTrav!, 1);
    assert.ok(Math.hypot(js.x - 9, js.y - 10.5) < 0.1, `反向进路口起点应在南边界 (9,10.5)，实际 (${js.x.toFixed(2)},${js.y.toFixed(2)})`);
    assert.ok(Math.hypot(je.x - 9, je.y - 9.5) < 0.12, `反向通过路口终点应在北边界 (9,9.5)，实际 (${je.x.toFixed(2)},${je.y.toFixed(2)})`);
    const jTurn = resolveFreeRoadTraversal(net, grid, 9, 10, 'east', 'north');
    assert.ok(jTurn, '反向进路口左转应能解析路径');
    const ts = sampleTraversalWorld(jTurn!, 0);
    const te = sampleTraversalWorld(jTurn!, 1);
    assert.ok(Math.hypot(ts.x - 9, ts.y - 10.5) < 0.1, `反向进路口左转起点应在南边界，实际 (${ts.x.toFixed(2)},${ts.y.toFixed(2)})`);
    assert.ok(Math.hypot(te.x - 8.5, te.y - 10) < 0.12, `反向进路口左转终点应在西边界 (8.5,10)，实际 (${te.x.toFixed(2)},${te.y.toFixed(2)})`);
    // 从南端 (9,17) 反向直行到北端 (9,3)，逐格衔接无跳变
    let rx = 9;
    let ry = 17;
    let rdir: CarDirection = 'east';
    let prev: { x: number; y: number } | null = null;
    let reached = false;
    for (let guard = 0; guard < 30; guard++) {
      const owner = grid[ry][rx].roadEdgeId;
      const opt: FreeExitOption | undefined = listFreeTileExitOptions(net, rx, ry, rdir, owner).find((o) => o.straight);
      assert.ok(opt, `反向直行 (${rx},${ry}) 应有直行选项`);
      const trav = resolveFreeRoadTraversal(net, grid, rx, ry, rdir, opt!.exitDir);
      assert.ok(trav, `反向直行 (${rx},${ry}) 应有路径`);
      const s0 = sampleTraversalWorld(trav!, 0);
      const s1 = sampleTraversalWorld(trav!, 1);
      if (prev) {
        const gap = Math.hypot(s0.x - prev.x, s0.y - prev.y);
        assert.ok(gap < 0.12, `反向直行 (${rx},${ry}) 与上一格不衔接：缺口 ${gap.toFixed(3)} 格`);
      }
      prev = s1;
      if (rx === 9 && ry === 3) { reached = true; break; }
      const step = STEP[opt!.exitDir];
      rx += step.dx;
      ry += step.dy;
      rdir = opt!.exitDir;
    }
    assert.ok(reached, '反向直行应能从 (9,17) 走到 (9,3)');
  }

  // 5) 尽头格：直行方向无路可走 → pickFreeTileDirection 返回 null；掉头反向路径可解析
  assert.equal(getFreeStraightExit(net, 9, 3, 'east', grid[3][9].roadEdgeId), 'east');
  assert.equal(pickFreeTileDirection(net, grid, size, 9, 3, 'east', grid[3][9].roadEdgeId, 0), null, '尽头无路可走应返回 null');
  const uturn = resolveFreeRoadTraversal(net, grid, 9, 3, 'west', 'west');
  assert.ok(uturn, '尽头掉头（反向沿同一条边）应能解析路径');

  // 6) T 型路口：从支路沿 +y('west') 进路口格 (9,6)，直行方向是草地 → 只能在左右转里选
  let st2 = makeState(20);
  let r2 = commitFreeRoad(st2, { ax: 4, ay: 6, bx: 14, by: 6 });
  assert.ok(r2.ok); if (!r2.ok) throw new Error('unreachable');
  st2 = r2.state;
  r2 = commitFreeRoad(st2, { ax: 9, ay: 2, bx: 9, by: 6 });
  assert.ok(r2.ok, r2.ok ? '' : r2.reason); if (!r2.ok) throw new Error('unreachable');
  st2 = r2.state;
  const net2 = st2.roadNet!;
  const tOpts = listFreeTileExitOptions(net2, 9, 6, 'west', st2.grid[6][9].roadEdgeId);
  assert.ok(tOpts.some((o) => o.exitDir === 'west' && o.straight), 'T 型路口应保留沿支路直行（通向草地、会被可达性过滤）');
  const tTurns = tOpts.filter((o) => !o.straight).map((o) => o.exitDir).sort();
  assert.deepEqual(tTurns, ['north', 'south'], `T 型路口转向候选应是左右两个主路方向，实际 ${tTurns.join(',')}`);
  const seenT = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const d = pickFreeTileDirection(net2, st2.grid, 20, 9, 6, 'west', st2.grid[6][9].roadEdgeId, 0);
    assert.ok(d === 'north' || d === 'south', `支路进 T 型路口只能拐上主路，实际 ${d}`);
    if (d) seenT.add(d);
  }
  assert.equal(seenT.size, 2, 'T 型路口左右转都应出现');

  console.log(`  · 路口转向：十字直行/左右转（直行 ${straightN} vs 转向 ${turnN}）、T 型拐上主路、尽头掉头 通过`);
}

// 路口靠近格边界：进格段可能只有 0.03 格，不能被同方向的长出格段抢走。
{
  const h = commitFreeRoad(makeState(), { ax: 4, ay: 10, bx: 14, by: 10 });
  assert.ok(h.ok);
  const cross = commitFreeRoad(h.state, { ax: 9.47, ay: 3, bx: 9.47, by: 17 });
  assert.ok(cross.ok);
  const { grid, roadNet } = cross.state;
  const opts = listFreeTileExitOptions(roadNet, 9, 10, 'north', grid[10][9].roadEdgeId);
  assert.deepEqual(opts.map(o => o.exitDir).sort(), ['east', 'north', 'west']);
  const turn = resolveFreeRoadTraversal(roadNet, grid, 9, 10, 'north', 'west');
  assert.ok(turn);
  assert.ok(Math.abs(sampleTraversalWorld(turn, 0).x - 9.5) < 1e-6);
  assert.ok(Math.abs(sampleTraversalWorld(turn, 1).y - 10.5) < 1e-6);
}

// 先铺自由路再接网格支路，验证两种方向在每个接缝处使用同一坐标。
for (const curve of [undefined, { cx: 7, cy: 5 }]) {
  const r = commitFreeRoad(makeState(), { ax: 4, ay: 6, bx: 10, by: 6, ...curve });
  assert.ok(r.ok);
  const { grid, roadNet, gridSize } = r.state;
  for (let y = 7; y < 13; y++) grid[y][10].building.type = 'avenue';
  const owner = grid[6][10].roadEdgeId;
  assert.ok(getVehicleDirectionOptionsAtLevel(grid, gridSize, 10, 7, 0, undefined, roadNet).includes('east'));
  assert.equal(pickFreeTileDirection(roadNet, grid, gridSize, 10, 6, 'south', owner), 'west');
  assert.equal(pickFreeTileDirection(roadNet, grid, gridSize, 10, 6, 'east', owner), 'north');
  for (const [entry, exit] of [['south', 'west'], ['east', 'north']] as const) {
    const here = resolveFreeRoadTraversal(roadNet, grid, 10, 6, entry, exit);
    const prev = resolveFreeRoadTraversal(roadNet, grid, 10 - STEP[entry].dx, 6 - STEP[entry].dy, entry, entry);
    assert.ok(here && prev);
    const start = sampleTraversalWorld(here, 0);
    const prevEnd = sampleTraversalWorld(prev, 1);
    assert.ok(Math.hypot(start.x - prevEnd.x, start.y - prevEnd.y) < 1e-6);
    const end = sampleTraversalWorld(here, 1);
    assert.ok(Math.abs(end.x - (exit === 'west' ? 10 : 9.5)) < 1e-6);
    if (exit === 'west') assert.ok(Math.abs(end.y - 7) < 1e-6);
  }
}

// 网格支路接入自由路中段，拆除后恢复直通；贴着自由路平行铺设不生成支路。
{
  const r = commitFreeRoad(makeState(), { ax: 4, ay: 6, bx: 10, by: 6 });
  assert.ok(r.ok);
  const { grid, roadNet } = r.state;
  assert.ok(roadNet);
  grid[7][7].building.type = 'road';
  const turns = () => listFreeTileExitOptions(roadNet, 7, 6, 'south', grid[6][7].roadEdgeId, grid);
  assert.deepEqual(turns().map(o => o.exitDir).sort(), ['south', 'west']);
  const turn = resolveFreeRoadTraversal(roadNet, grid, 7, 6, 'south', 'west');
  assert.ok(turn);
  assert.ok(Math.abs(sampleTraversalWorld(turn, 0).x - 6.5) < 1e-6);
  assert.ok(Math.abs(sampleTraversalWorld(turn, 1).y - 7) < 1e-6);
  grid[7][7].building.type = 'grass';
  assert.deepEqual(turns().map(o => o.exitDir), ['south']);
  for (let x = 4; x <= 10; x++) grid[7][x].building.type = 'road';
  for (let x = 4; x <= 10; x++) {
    assert.deepEqual(getFreeGridConnections(roadNet, grid, x, 6), []);
    assert.ok(!getVehicleDirectionOptionsAtLevel(grid, grid.length, x, 7, 0, undefined, roadNet).includes('east'));
  }
}

// 45° 自由路经格角进入旧路时，零长过渡格仍需把车送到旧路格心。
{
  const s = makeState();
  for (let x = 2; x < 15; x++) s.grid[8][x].building.type = 'highway';
  const r = commitFreeRoad(s, { ax: 4, ay: 5, bx: 12, by: 13 });
  assert.ok(r.ok);
  const { grid, roadNet } = r.state;
  assert.ok(roadNet);
  const links = getFreeGridConnections(roadNet, grid, 7, 7);
  assert.equal(links.length, 1);
  assert.ok(links[0].through);
  const cross = resolveFreeRoadTraversal(roadNet, grid, 7, 7, 'south', 'west');
  assert.ok(cross);
  const end = sampleTraversalWorld(cross, 1);
  assert.deepEqual([end.x, end.y], [7, 8]);
}

console.log('✓ 自由道路车辆路径：直线/曲线逐格衔接连续、网格路接入、路口转向、朝向平滑');

testRoadNet3D(makeState(48));
