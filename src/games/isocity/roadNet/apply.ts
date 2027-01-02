import { copyWorldGrid } from '../freeBuildings';
import { nearbyFixedLots, crossesSegment } from '../freeLots';
import { streetEdge } from '@/components/game/streetDimensions';
/**
 * RoadNet 与 GameState 的衔接：校验 / 提交 / 拆除 / 扩缩图 / 吸附 / 网格不变量修复。
 * 只依赖类型与道路注册表（不引入 simulation，避免循环依赖）。
 */
import type { Building, GameState, Tile } from '@/types/game';
import { TOOL_INFO } from '@/games/isocity/types/game';
import { ROAD_BUILDING_TYPES, isCarRoadType, isRoadType, type RoadBuildingType } from '@/lib/roadTypes';
import { roadSpanTravel } from './travel';
import { deckLevel, hasGroundClearance } from '../elevated';
import { formatLevel, MIN_CLEARANCE_METERS } from '../roadHeight';
import { terrainBuildError } from '../terrainBuild';
import { isPedestrianGateType, isVehicleGateType } from '@/games/isocity/types/orientation';
import {
  curvePointAt,
  dirOfStepX,
  dirOfStepY,
  edgeEndpoints,
  nearestOnPolyline,
  polylineDistanceLT,
  rasterizeCurve,
  refineCurveCrossing,
  sampleCurvePolyline,
  segmentIntersect,
  subCurveRange,
  tileKey,
  tileOfCoord,
  type Pt,
} from './geometry';
import type {
  FreeRoadDraft,
  RoadCurveKind,
  RoadEdge,
  RoadNet,
  RoadPointSnap,
  RoadSpan,
} from './types';

/** 绘制方式与路种独立，新增地面路种也沿用相同的直线和曲线工具。 */
export const FREE_ROAD_KINDS = ROAD_BUILDING_TYPES;

export const FREE_ROAD_MIN_LENGTH = 0.8;

export function emptyRoadNet(): RoadNet {
  return { v: 1, nodes: {}, edges: {}, nextId: 1 };
}

export function makeRoadBuilding(kind: RoadBuildingType): Building {
  return {
    type: kind,
    level: 0,
    population: 0,
    jobs: 0,
    powered: false,
    watered: false,
    onFire: false,
    fireProgress: 0,
    age: 0,
    constructionProgress: 100,
    abandoned: false,
  };
}

export function makeGrassBuilding(): Building {
  return {
    type: 'grass',
    level: 0,
    population: 0,
    jobs: 0,
    powered: false,
    watered: false,
    onFire: false,
    fireProgress: 0,
    age: 0,
    constructionProgress: 100,
    abandoned: false,
  };
}

/** 与图例（图例/占位）无关：读取 state.roadNet 的安全空值 */
export function roadNetOf(state: { roadNet?: RoadNet }): RoadNet | undefined {
  return state.roadNet;
}

export interface FreeRoadValidationOk {
  ok: true;
  kind: RoadBuildingType;
  curve: RoadCurveKind;
  len: number;
  spans: RoadSpan[];
  /** 需要铺路的格（草地、树地或普通铁路道口）；已建道路交叉格不重复收费。 */
  owned: RoadSpan[];
  cost: number;
  /** 归一化后的草稿（直线不带控制点；端点已对齐吸附点） */
  norm: FreeRoadDraft;
}

export interface FreeRoadValidationFail {
  ok: false;
  reason: string;
}

export type FreeRoadValidation = FreeRoadValidationOk | FreeRoadValidationFail;

/** 施工预览与提交共用同一套吸附规则。 */
const SNAP_NODE_RADIUS = 0.75;
const SNAP_EDGE_RADIUS = 0.55;
/** 重合检测阈值：分段内采样点到已有边的距离小于它即视为贴着已有道路重铺 */
const OVERLAP_DIST = 0.065;

interface EndpointAttach extends RoadPointSnap {
  nodeId?: string;
  edgeId?: string;
  edgeT?: number;
}

// 二次曲线始终位于起点、控制点和终点的凸包内。先用包围盒排除远处路段，
// 避免每次移动光标都采样整座城市的每一条曲线。
function curveNear(
  { a, b, ctrl }: { a: Pt; b: Pt; ctrl?: Pt },
  x0: number, y0: number, x1: number, y1: number
): boolean {
  const c = ctrl ?? a;
  return Math.max(a.x, b.x, c.x) >= x0 && Math.min(a.x, b.x, c.x) <= x1 &&
    Math.max(a.y, b.y, c.y) >= y0 && Math.min(a.y, b.y, c.y) <= y1;
}

function nearestNode(net: RoadNet, x: number, y: number): EndpointAttach | null {
  let bestNodeId: string | null = null;
  let bestNodeD = SNAP_NODE_RADIUS;
  for (const [id, n] of Object.entries(net.nodes)) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestNodeD) {
      bestNodeD = d;
      bestNodeId = id;
    }
  }
  if (!bestNodeId) return null;
  return { ...net.nodes[bestNodeId], snapped: 'node', nodeId: bestNodeId };
}

function attachToFreeRoad(net: RoadNet, x: number, y: number): EndpointAttach | null {
  const node = nearestNode(net, x, y);
  if (node) return node;
  let best: { edgeId: string; t: number; x: number; y: number; dist: number } | null = null;
  for (const edge of Object.values(net.edges)) {
    const ends = edgeEndpoints(net, edge);
    if (!ends || !curveNear(ends, x - SNAP_EDGE_RADIUS, y - SNAP_EDGE_RADIUS, x + SNAP_EDGE_RADIUS, y + SNAP_EDGE_RADIUS)) continue;
    const near = nearestOnPolyline(sampleCurvePolyline(ends.a, ends.b, ends.ctrl), x, y);
    if (near.dist < SNAP_EDGE_RADIUS && (!best || near.dist < best.dist)) {
      best = { edgeId: edge.id, t: near.t, x: near.x, y: near.y, dist: near.dist };
    }
  }
  if (!best) return null;
  // 鼠标在磁吸圈外，投影点却可能在圈内；此时直接显示最终会接入的节点。
  return nearestNode(net, best.x, best.y) ??
    { x: best.x, y: best.y, snapped: 'edge', edgeId: best.edgeId, edgeT: best.t };
}

function resolveEndpointAttach(
  grid: Tile[][], net: RoadNet | undefined | null, x: number, y: number, snapCentersInSize?: number
): EndpointAttach {
  const freeRoad = net && attachToFreeRoad(net, x, y);
  if (freeRoad) return freeRoad;

  const tx = tileOfCoord(x);
  const ty = tileOfCoord(y);
  const tile = grid[ty]?.[tx];
  const road = tile && !tile.roadEdgeId && isRoadType(tile.building.type) &&
    !isVehicleGateType(tile.building.type) && !isPedestrianGateType(tile.building.type);
  // 仅鼠标预览额外吸附空地格心；程序指定的自由坐标保持不变。
  const center = snapCentersInSize !== undefined && tx >= 0 && ty >= 0 && tx < snapCentersInSize && ty < snapCentersInSize &&
    Math.abs(x - tx) <= 0.24 && Math.abs(y - ty) <= 0.24;
  if (!road && !center) return { x, y, snapped: 'free' };
  const atCenter = net && (x !== tx || y !== ty) ? attachToFreeRoad(net, tx, ty) : null;
  return atCenter ?? { x: tx, y: ty, snapped: road ? 'road' : 'center' };
}

function normalizeSplitTs(raw: number[]): number[] {
  const arr = raw.filter((t) => Number.isFinite(t) && t > 1e-4 && t < 1 - 1e-4).sort((p, q) => p - q);
  const out: number[] = [];
  for (const t of arr) {
    if (out.length === 0 || t - out[out.length - 1] > 1e-3) out.push(t);
  }
  return out;
}

interface DraftCross {
  /** 草稿上的参数 t */
  t: number;
  x: number;
  y: number;
  /** 该交点在各条已有边上的参数（同一点可能同时落在多条边上） */
  splits: { edgeId: string; t: number }[];
}

interface FreeRoadPlanOk {
  ok: true;
  grid: Tile[][];
  kind: RoadBuildingType;
  curve: RoadCurveKind;
  len: number;
  spans: RoadSpan[];
  owned: RoadSpan[];
  cost: number;
  norm: FreeRoadDraft;
  net: RoadNet;
  newEdgeIds: string[];
  label: string;
}

interface FreeRoadPlanFail {
  ok: false;
  reason: string;
}

type FreeRoadPlan = FreeRoadPlanOk | FreeRoadPlanFail;

/**
 * 自由道路规划：校验 + 端点咬合 + 与已有自由道路求交分段。
 *  - 端点：按施工预览的规则吸附到节点、已有自由道路边或网格道路格心；
 *  - 交叉：新路与已有自由路（直线或曲线）相交时，双方都在交点处打断并共享路口节点；
 *  - 重合：与已有自由道路贴着走会拒绝（提示交叉请直接拉过去）。
 */
function planFreeRoad(state: GameState, draft: FreeRoadDraft): FreeRoadPlan {
  const grid = state.grid;
  const gridSize = state.gridSize ?? grid.length;
  const kind = draft.kind ?? 'road';
  if (!isRoadType(kind)) {
    return { ok: false, reason: '道路类型无效' };
  }
  if (!Number.isFinite(draft.ax) || !Number.isFinite(draft.ay) || !Number.isFinite(draft.bx) || !Number.isFinite(draft.by)) {
    return { ok: false, reason: '位置无效' };
  }
  let ctrl: Pt | undefined;
  if (draft.cx !== undefined || draft.cy !== undefined) {
    if (draft.cx === undefined || draft.cy === undefined || !Number.isFinite(draft.cx) || !Number.isFinite(draft.cy) ||
        Math.abs(draft.cx) > gridSize * 3 || Math.abs(draft.cy) > gridSize * 3) {
      return { ok: false, reason: '弯曲点位置无效' };
    }
    ctrl = { x: draft.cx, y: draft.cy };
  }
  const prevNet = state.roadNet;

  const attA = resolveEndpointAttach(grid, prevNet, draft.ax, draft.ay);
  const attB = resolveEndpointAttach(grid, prevNet, draft.bx, draft.by);
  const a: Pt = { x: attA.x, y: attA.y };
  const b: Pt = { x: attB.x, y: attB.y };
  if (Math.hypot(b.x - a.x, b.y - a.y) < 0.05) {
    return { ok: false, reason: '起点和终点重合' };
  }

  const chord = Math.hypot(b.x - a.x, b.y - a.y);
  const ctrlOffset = ctrl ? Math.hypot(ctrl.x - (a.x + b.x) / 2, ctrl.y - (a.y + b.y) / 2) : 0;
  if (chord + 2 * ctrlOffset < FREE_ROAD_MIN_LENGTH) {
    return { ok: false, reason: '道路太短，请拉长一段再铺设' };
  }
  if (ctrl) {
    // 控制点离弦线太近时退化为直线，避免无意义的曲线边
    const bulge = chord > 1e-6
      ? Math.abs((b.x - a.x) * (a.y - ctrl.y) - (a.x - ctrl.x) * (b.y - a.y)) / chord
      : 0;
    if (bulge < 0.08) ctrl = undefined;
  }

  const ta = { x: tileOfCoord(a.x), y: tileOfCoord(a.y) };
  const tb = { x: tileOfCoord(b.x), y: tileOfCoord(b.y) };
  for (const t of [ta, tb]) {
    if (t.x < 0 || t.y < 0 || t.x >= gridSize || t.y >= gridSize) {
      return { ok: false, reason: '超出城市边界' };
    }
  }

  // 端点没有咬合到节点 / 边上，却落在别的自由道路格里 → 提示对准路边或路口
  if (!attA.nodeId && !attA.edgeId) {
    const tileA = grid[ta.y]?.[ta.x];
    if (tileA?.roadEdgeId) {
      return { ok: false, reason: '起点落在已有道路上，请对准路边或路口' };
    }
  }
  if (!attB.nodeId && !attB.edgeId) {
    const tileB = grid[tb.y]?.[tb.x];
    if (tileB?.roadEdgeId) {
      return { ok: false, reason: '终点落在已有道路上，请对准路边或路口' };
    }
  }

  // 同一对节点上的同形状边 → 已经修好
  if (prevNet && attA.nodeId && attB.nodeId) {
    for (const edge of Object.values(prevNet.edges)) {
      const sameNodes = (edge.a === attA.nodeId && edge.b === attB.nodeId) || (edge.a === attB.nodeId && edge.b === attA.nodeId);
      if (!sameNodes) continue;
      const endsCtrl = edge.curve === 'quad' && edge.cx !== undefined && edge.cy !== undefined
        ? { x: edge.cx, y: edge.cy }
        : undefined;
      if (!ctrl && !endsCtrl) return { ok: false, reason: '这段路已经修好了' };
      if (ctrl && endsCtrl) {
        // 二次贝塞尔反向绘制时控制点不变；镜像控制点对应另一条弧。
        const sameCtrl = Math.hypot(endsCtrl.x - ctrl.x, endsCtrl.y - ctrl.y) < 0.08;
        if (sameCtrl) return { ok: false, reason: '这段路已经修好了' };
      }
    }
  }

  // —— 与已有自由道路求交 ——
  const dense = sampleCurvePolyline(a, b, ctrl);
  const segN = dense.length - 1;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of dense) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  // 既有道路与草稿可能求交或共线的部分才参与后续精确采样。
  const edgePolys: { edgeId: string; ends: { a: Pt; b: Pt; ctrl?: Pt }; points: Pt[] }[] = [];
  if (prevNet) {
    for (const edge of Object.values(prevNet.edges)) {
      const ends = edgeEndpoints(prevNet, edge);
      if (!ends || !curveNear(ends, minX - OVERLAP_DIST, minY - OVERLAP_DIST, maxX + OVERLAP_DIST, maxY + OVERLAP_DIST)) continue;
      edgePolys.push({ edgeId: edge.id, ends, points: sampleCurvePolyline(ends.a, ends.b, ends.ctrl) });
    }
  }
  const crosses: DraftCross[] = [];
  for (const { edgeId, ends, points: ep } of edgePolys) {
    const em = ep.length - 1;
    if (em <= 0) continue;
    let eMinX = Infinity;
    let eMaxX = -Infinity;
    let eMinY = Infinity;
    let eMaxY = -Infinity;
    for (const p of ep) {
      if (p.x < eMinX) eMinX = p.x;
      if (p.x > eMaxX) eMaxX = p.x;
      if (p.y < eMinY) eMinY = p.y;
      if (p.y > eMaxY) eMaxY = p.y;
    }
    if (eMaxX < minX - 0.05 || eMinX > maxX + 0.05 || eMaxY < minY - 0.05 || eMinY > maxY + 0.05) continue;
    for (let i = 0; i < segN; i++) {
      const p1 = dense[i];
      const p2 = dense[i + 1];
      const sMinX = Math.min(p1.x, p2.x);
      const sMaxX = Math.max(p1.x, p2.x);
      const sMinY = Math.min(p1.y, p2.y);
      const sMaxY = Math.max(p1.y, p2.y);
      if (sMaxX < eMinX - 0.02 || sMinX > eMaxX + 0.02 || sMaxY < eMinY - 0.02 || sMinY > eMaxY + 0.02) continue;
      for (let j = 0; j < em; j++) {
        const hit = segmentIntersect(p1, p2, ep[j], ep[j + 1]);
        if (!hit) continue;
        const { t: tDraft, s: tEdge } = refineCurveCrossing(
          { a, b, ctrl }, ends, (i + hit.u) / segN, (j + hit.v) / em
        );
        if (tDraft <= 1e-4 || tDraft >= 1 - 1e-4) continue;
        // 端点处的接触由吸附逻辑（节点 / 边上打断）负责
        const { x, y } = curvePointAt(a, b, ctrl, tDraft);
        if (Math.hypot(x - a.x, y - a.y) < 0.06 || Math.hypot(x - b.x, y - b.y) < 0.06) continue;
        let merged = false;
        for (const c of crosses) {
          if (Math.hypot(c.x - x, c.y - y) < 0.06) {
            if (!c.splits.some((sp) => sp.edgeId === edgeId && Math.abs(sp.t - tEdge) < 1e-3)) {
              c.splits.push({ edgeId, t: tEdge });
            }
            merged = true;
            break;
          }
        }
        if (!merged) crosses.push({ t: tDraft, x, y, splits: [{ edgeId, t: tEdge }] });
      }
    }
  }
  crosses.sort((p, q) => p.t - q.t);

  // —— 重合检测：每个分段（交点之间）取样，若贴着已有边则拒绝 ——
  const gapParams = [0, ...crosses.map((c) => c.t), 1];
  for (let k = 0; k + 1 < gapParams.length; k++) {
    const tL = gapParams[k];
    const tR = gapParams[k + 1];
    if (tR - tL < 1e-4) continue;
    for (const frac of [0.35, 0.5, 0.65]) {
      const p = curvePointAt(a, b, ctrl, tL + (tR - tL) * frac);
      for (const { points } of edgePolys) {
        if (polylineDistanceLT(points, p.x, p.y, OVERLAP_DIST)) {
          return { ok: false, reason: '与已有道路重叠，请直接穿过或对准路边接入' };
        }
      }
    }
  }

  // —— 构建新路网：已有边按交点 / 接入口打断 → 新草稿按交点分段 ——
  const nodes: RoadNet['nodes'] = { ...(prevNet?.nodes ?? {}) };
  const nextId = { v: prevNet?.nextId ?? 1 };
  const nodeAt = (x: number, y: number) => findOrCreateNode(nodes, nextId, x, y);

  const edgeSplits = new Map<string, number[]>();
  const addSplit = (edgeId: string, t: number) => {
    const arr = edgeSplits.get(edgeId);
    if (arr) arr.push(t);
    else edgeSplits.set(edgeId, [t]);
  };
  if (attA.edgeId && attA.edgeT !== undefined) addSplit(attA.edgeId, attA.edgeT);
  if (attB.edgeId && attB.edgeT !== undefined) addSplit(attB.edgeId, attB.edgeT);
  for (const c of crosses) for (const sp of c.splits) addSplit(sp.edgeId, sp.t);

  const buildPiece = (
    sub: { a: Pt; b: Pt; ctrl: Pt | undefined },
    pieceKind: RoadBuildingType, spans: RoadSpan[]
  ): RoadEdge | null => {
    const aId = nodeAt(sub.a.x, sub.a.y);
    const bId = nodeAt(sub.b.x, sub.b.y);
    if (aId === bId) return null;
    // 合并临近路口可能改变分段端点。按落地时的实际节点栅格化，校验和报价共用这一份占地。
    const traced = rasterizeCurve(nodes[aId], nodes[bId], sub.ctrl);
    const offset = spans.at(-1)?.s1 ?? 0;
    for (const sp of traced.spans) {
      sp.s0 += offset;
      sp.s1 += offset;
      const prev = spans.at(-1);
      if (prev && prev.x === sp.x && prev.y === sp.y) {
        // 分段共享路口格，只计一次，保留整条路的进出点和累计弧长。
        prev.s1 = sp.s1;
        prev.ex1 = sp.ex1;
        prev.ey1 = sp.ey1;
        prev.outDir = sp.outDir;
      } else {
        spans.push(sp);
      }
    }
    const pid = `e${nextId.v++}`;
    const edge: RoadEdge = {
      id: pid,
      a: aId,
      b: bId,
      kind: pieceKind,
      curve: sub.ctrl ? 'quad' : 'line',
      len: traced.len,
    };
    if (sub.ctrl) {
      edge.cx = sub.ctrl.x;
      edge.cy = sub.ctrl.y;
    }
    return edge;
  };

  const outEdges: [string, RoadEdge][] = [];
  const changedCrossingTiles = new Set<string>();
  for (const [id, edge] of Object.entries(prevNet?.edges ?? {})) {
    const rawTs = edgeSplits.get(id);
    if (!rawTs || rawTs.length === 0) {
      outEdges.push([id, edge]);
      continue;
    }
    const ends = prevNet ? edgeEndpoints(prevNet, edge) : null;
    if (!ends) {
      outEdges.push([id, edge]);
      continue;
    }
    const ts = normalizeSplitTs(rawTs);
    if (ts.length === 0) {
      outEdges.push([id, edge]);
      continue;
    }
    const bounds = [0, ...ts, 1];
    const pieces: [string, RoadEdge][] = [];
    const splitSpans: RoadSpan[] = [];
    for (let i = 0; i + 1 < bounds.length; i++) {
      const sub = subCurveRange(ends.a, ends.b, ends.ctrl, bounds[i], bounds[i + 1]);
      const piece = buildPiece(sub, edge.kind, splitSpans);
      if (piece) {
        piece.streetId = edge.streetId ?? edge.id;
        if (edge.roadName) piece.roadName = edge.roadName;
        if (edge.reversed) piece.reversed = true;
        pieces.push([piece.id, piece]);
      }
    }
    if (pieces.length > 0) {
      // 恰好在格角打断旧路，零长度过渡格可能换到交叉处的另一侧。
      // 只允许在新旧路共用的路口内换格，不能把远处的旧路挤到相邻地块。
      const original = rasterizeCurve(ends.a, ends.b, ends.ctrl).spans;
      const prior = new Set(original.map(sp => tileKey(sp.x, sp.y)));
      for (const { x, y } of splitSpans) {
        const key = tileKey(x, y);
        if (prior.delete(key)) continue;
        const tile = grid[y]?.[x];
        if (!isCarRoadType(edge.kind) && (tile?.building.type === 'rail' || tile?.hasRailOverlay)) {
          return { ok: false, reason: '请从普通铁路道口以外的位置接入慢行道' };
        }
        changedCrossingTiles.add(key);
      }
      for (const key of prior) changedCrossingTiles.add(key);
      outEdges.push(...pieces);
    } else outEdges.push([id, edge]);
  }

  const newEdgeIds: string[] = [];
  const spans: RoadSpan[] = [];
  const draftBounds = [0, ...crosses.map((c) => c.t), 1];
  for (let i = 0; i + 1 < draftBounds.length; i++) {
    const sub = subCurveRange(a, b, ctrl, draftBounds[i], draftBounds[i + 1]);
    const piece = buildPiece(sub, kind, spans);
    if (!piece) continue;
    piece.streetId = newEdgeIds[0] ?? piece.id;
    outEdges.push([piece.id, piece]);
    newEdgeIds.push(piece.id);
  }
  if (newEdgeIds.length === 0) {
    return { ok: false, reason: '这段路已经修好了' };
  }

  const len = spans.at(-1)?.s1 ?? 0;
  if (spans.length === 0 || len < 0.2) {
    return { ok: false, reason: '道路太短，请拉长一段再铺设' };
  }

  const seen = new Set<string>();
  const owned: RoadSpan[] = [];
  const checkedLots = new Set<string>();
  for (const sp of spans) {
    sp.t0 = sp.s0 / len;
    sp.t1 = sp.s1 / len;
    if (sp.x < 0 || sp.y < 0 || sp.x >= gridSize || sp.y >= gridSize) {
      return { ok: false, reason: '超出城市边界' };
    }
    const key = tileKey(sp.x, sp.y);
    if (seen.has(key)) {
      return { ok: false, reason: '弯道折返过急，请把弧度拉平缓一些' };
    }
    seen.add(key);
    const tile = grid[sp.y]?.[sp.x];
    if (!tile) return { ok: false, reason: '超出城市边界' };
    const type = tile.building.type;
    // 整条道路连同路肩都不能穿过伸到邻格的建筑。
    for (const lot of nearbyFixedLots(grid, sp.x, sp.y, 1)) {
      const id = `${lot.x},${lot.y}`;
      if (checkedLots.has(id)) continue;
      checkedLots.add(id);
      for (let i = 1; i < dense.length; i++) {
        const p = dense[i - 1], q = dense[i];
        if (crossesSegment(lot, p.x, p.y, q.x, q.y, streetEdge(kind))) {
          return { ok: false, reason: '道路与建筑地块重叠，请调整路线' };
        }
      }
    }
    const terrainError = terrainBuildError(grid, sp.x, sp.y, 1, 1, 'road');
    if (terrainError) return { ok: false, reason: terrainError };
    if (tile.elevated?.ramp) return { ok: false, reason: '路段被高架坡道占用' };
    if (!hasGroundClearance(tile)) {
      return { ok: false, reason: `桥下净空仅 ${formatLevel(deckLevel(tile.elevated))}，地面道路需至少 ${MIN_CLEARANCE_METERS} 米` };
    }
    if (type === 'rail' || tile.hasRailOverlay) {
      if (tile.building.railGrade === 'high_speed') return { ok: false, reason: '高铁不能设置平交道口' };
      if (!isCarRoadType(kind)) return { ok: false, reason: '请从普通铁路道口以外的位置接入慢行道' };
    }
    if (tile.roadEdgeId) continue; // 自由道路格：交叉 / 接入由几何求交处理，不重复收费
    if (isVehicleGateType(type) || isPedestrianGateType(type)) {
      return { ok: false, reason: '请从门道旁接入，避开大门' };
    }
    if (isRoadType(type)) {
      // 穿过既有网格道路：保留原格，路面带只画到道路边缘
      continue;
    }
    if (type === 'water') {
      return { ok: false, reason: '不能在水面上修路' };
    }
    if (type !== 'grass' && type !== 'tree' && type !== 'rail') {
      return { ok: false, reason: '路段被建筑或设施占用，请先清理' };
    }
    owned.push(sp);
  }

  for (const key of changedCrossingTiles) {
    if (!seen.has(key)) return { ok: false, reason: '路口会改变已有道路的占地，请稍微调整路线' };
  }
  const net: RoadNet = { v: 1, nodes, edges: Object.fromEntries(outEdges), nextId: nextId.v };
  if (!owned.length && spans.every(sp => !grid[sp.y][sp.x].roadEdgeId)) {
    return { ok: false, reason: '这段路已经修好了' };
  }
  const cost = owned.length * TOOL_INFO[kind].cost;
  const curve: RoadCurveKind = ctrl ? 'quad' : 'line';
  const norm: FreeRoadDraft = ctrl
    ? { ax: a.x, ay: a.y, bx: b.x, by: b.y, cx: ctrl.x, cy: ctrl.y, kind }
    : { ax: a.x, ay: a.y, bx: b.x, by: b.y, kind };
  return {
    ok: true,
    grid,
    kind,
    curve,
    len,
    spans,
    owned,
    cost,
    norm,
    net,
    newEdgeIds,
    label: `铺设${kind === 'road' ? '道路' : TOOL_INFO[kind].name}`,
  };
}

export function validateFreeRoadDraft(state: GameState, draft: FreeRoadDraft): FreeRoadValidation {
  const plan = planFreeRoad(state, draft);
  if (!plan.ok) return plan;
  return {
    ok: true,
    kind: plan.kind,
    curve: plan.curve,
    len: plan.len,
    spans: plan.spans,
    owned: plan.owned,
    cost: plan.cost,
    norm: plan.norm,
  };
}

export type CommitFreeRoadResult =
  | { ok: true; state: GameState; cost: number; edgeId: string; label: string; newTiles: number }
  | { ok: false; reason: string };

function findOrCreateNode(
  nodes: Record<string, { x: number; y: number }>,
  nextId: { v: number },
  x: number,
  y: number
): string {
  let bestId: string | null = null;
  let bestD = 0.05;
  for (const [id, n] of Object.entries(nodes)) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      bestId = id;
    }
  }
  if (bestId) return bestId;
  const id = `n${nextId.v++}`;
  nodes[id] = { x, y };
  return id;
}

/** 提交一条自由道路：更新 RoadNet（含交点分段 / 路口打断）并按新路网重建自由道路格 */
export function commitFreeRoad(state: GameState, draft: FreeRoadDraft): CommitFreeRoadResult {
  const plan = planFreeRoad(state, draft);
  if (!plan.ok) return { ok: false, reason: plan.reason };
  const grid = reassignFreeRoadTiles(plan.grid, plan.net);
  return {
    ok: true,
    state: { ...state, grid, roadNet: plan.net },
    cost: plan.cost,
    edgeId: plan.newEdgeIds[0],
    label: plan.label,
    newTiles: plan.owned.length,
  };
}

/** 单行道路口之间整段换向，保留原曲线的控制点、占格和路口连接。 */
export function reverseOneWayRoad(state: GameState, edgeId: string): GameState {
  const net = state.roadNet;
  const edge = net?.edges[edgeId];
  if (!net || edge?.kind !== 'road_oneway') return state;
  const roadNet = { ...net, edges: { ...net.edges, [edgeId]: { ...edge, reversed: !edge.reversed } } };
  return { ...state, grid: reassignFreeRoadTiles(state.grid, roadNet), roadNet };
}

/** 拆除一整条自由道路：删边后按剩余边重排地块归属（孤立节点一并回收） */
export function removeRoadEdge(state: GameState, edgeId: string): GameState {
  const net = state.roadNet;
  if (!net || !net.edges[edgeId]) return state;
  const edges: RoadNet['edges'] = { ...net.edges };
  delete edges[edgeId];
  const used = new Set<string>();
  for (const e of Object.values(edges)) {
    used.add(e.a);
    used.add(e.b);
  }
  const nodes: RoadNet['nodes'] = {};
  for (const [id, n] of Object.entries(net.nodes)) {
    if (used.has(id)) nodes[id] = n;
  }
  const nextNet: RoadNet = { ...net, edges, nodes };
  const grid = reassignFreeRoadTiles(state.grid, nextNet);
  return { ...state, grid, roadNet: nextNet };
}

/**
 * 按 RoadNet 重建自由道路格归属：
 * 1. 先把所有「自由道路格」退回草地（保留高架、地铁等叠加层）；
 * 2. 按边创建顺序把每条边栅格化到的地块认领回道路 —— 先建的边优先，
 *    搭接格（端点落在别的边所在格）因此始终归先建的边，与实时提交时的归属一致；
 * 3. 旧网格道路保留原路种，穿越时只补充各自的通行方向。
 * 没有任何变化时返回原 grid 引用。
 */
export function reassignFreeRoadTiles(grid: Tile[][], net: RoadNet | undefined | null): Tile[][] {
  const gridSize = grid.length;
  // 1) 退回草地
  let changed = false;
  const cleared: Tile[][] = grid.map((row) => {
    let rowCopy: Tile[] | null = null;
    for (let x = 0; x < row.length; x++) {
      const t = row[x];
      if (!t?.roadEdgeId && t?.roadTravel === undefined) continue;
      if (!rowCopy) rowCopy = row.slice();
      const { roadEdgeId, roadTravel: _travel, ...rest } = t;
      // 先恢复道口下的普铁。重建时仍有车行道经过就重新叠加，拆路不应截断铁路。
      rowCopy[x] = roadEdgeId
        ? { ...rest, building: { ...makeGrassBuilding(), type: t.hasRailOverlay ? 'rail' : 'grass' }, zone: 'none', hasRailOverlay: false }
        : rest;
      changed = true;
    }
    return rowCopy ?? row;
  });
  // 2) 重新认领
  if (net) {
    for (const edge of Object.values(net.edges)) {
      const ends = edgeEndpoints(net, edge);
      if (!ends) continue;
      const { spans } = rasterizeCurve(ends.a, ends.b, ends.ctrl);
      for (let i = 0; i < spans.length; i++) {
        const sp = spans[i];
        if (sp.x < 0 || sp.y < 0 || sp.x >= gridSize || sp.y >= gridSize) continue;
        const t = cleared[sp.y]?.[sp.x];
        if (!t) continue;
        const shared = isRoadType(t.building.type);
        const crossing = t.building.type === 'rail' && t.building.railGrade !== 'high_speed' && isCarRoadType(edge.kind);
        if (!shared && !crossing && t.building.type !== 'grass' && t.building.type !== 'tree') continue;
        const roadTravel = (t.roadTravel ?? 0) | roadSpanTravel(edge, sp, i === 0, i === spans.length - 1);
        changed = true;
        const row = cleared[sp.y];
        if (row === grid[sp.y]) cleared[sp.y] = row.slice();
        cleared[sp.y][sp.x] = shared ? { ...t, roadTravel } : {
          ...t,
          building: makeRoadBuilding(edge.kind),
          zone: 'none',
          hasRailOverlay: crossing,
          roadEdgeId: edge.id,
          roadTravel,
        };
      }
    }
  }
  return changed ? copyWorldGrid(grid, cleared) : grid;
}

/** 兼容旧命名：修复引用了不存在边的自由道路格（等价于按 RoadNet 全量重建） */
export function reconcileRoadNetTiles(grid: Tile[][], net: RoadNet | undefined | null): Tile[][] {
  let stale = false;
  for (const row of grid) {
    for (const t of row) {
      if ((t?.roadEdgeId && (!net?.edges[t.roadEdgeId] || t.roadTravel === undefined)) ||
          (t?.roadTravel !== undefined && !net)) {
        stale = true;
        break;
      }
    }
    if (stale) break;
  }
  if (!stale) return grid;
  return reassignFreeRoadTiles(grid, net);
}

/** 扩图：所有节点坐标平移 (+dx, +dy) */
export function shiftRoadNet(net: RoadNet | undefined | null, dx: number, dy: number): RoadNet | undefined {
  if (!net || Object.keys(net.nodes).length === 0) return net ?? undefined;
  const nodes: RoadNet['nodes'] = {};
  for (const [id, n] of Object.entries(net.nodes)) {
    nodes[id] = { x: n.x + dx, y: n.y + dy };
  }
  const edges: RoadNet['edges'] = {};
  for (const [id, e] of Object.entries(net.edges)) {
    edges[id] = e.cx !== undefined && e.cy !== undefined
      ? { ...e, cx: e.cx + dx, cy: e.cy + dy }
      : { ...e };
  }
  return { ...net, nodes, edges };
}

/** 缩图：坐标原点平移 (-offset, -offset)，超出新地块范围的节点/边被裁掉。 */
export function cropRoadNet(net: RoadNet | undefined | null, newSize: number, offset: number): RoadNet | undefined {
  if (!net || Object.keys(net.nodes).length === 0) return net ?? undefined;
  const outside = (x: number, y: number) =>
    tileOfCoord(x) < 0 || tileOfCoord(y) < 0 || tileOfCoord(x) >= newSize || tileOfCoord(y) >= newSize;
  const nodes: RoadNet['nodes'] = {};
  for (const [id, n] of Object.entries(net.nodes)) {
    const x = n.x - offset;
    const y = n.y - offset;
    if (outside(x, y)) continue;
    nodes[id] = { x, y };
  }
  let dropped = Object.keys(nodes).length !== Object.keys(net.nodes).length;
  const edges: RoadNet['edges'] = {};
  const used = new Set<string>();
  for (const [id, e] of Object.entries(net.edges)) {
    if (!nodes[e.a] || !nodes[e.b]) {
      dropped = true;
      continue;
    }
    const shifted = e.cx !== undefined && e.cy !== undefined
      ? { ...e, cx: e.cx - offset, cy: e.cy - offset }
      : { ...e };
    if (shifted.cx !== undefined && shifted.cy !== undefined && outside(shifted.cx, shifted.cy)) {
      const { spans } = rasterizeCurve(nodes[e.a], nodes[e.b], { x: shifted.cx, y: shifted.cy });
      if (spans.some(sp => outside(sp.x, sp.y))) {
        dropped = true;
        continue;
      }
    }
    edges[id] = shifted;
    used.add(e.a);
    used.add(e.b);
  }
  if (!dropped && offset === 0) return net;
  for (const id of Object.keys(nodes)) if (!used.has(id)) delete nodes[id];
  return { ...net, nodes, edges };
}

/** 缩图后的整体清理：裁掉越界边 + 把失去归属的自由道路格退回草地 */
export function cropRoadNetState(state: GameState, newSize: number, offset: number): GameState {
  const net = cropRoadNet(state.roadNet, newSize, offset);
  const grid = net !== state.roadNet
    ? reassignFreeRoadTiles(state.grid, net)
    : reconcileRoadNetTiles(state.grid, net);
  if (net === state.roadNet && grid === state.grid) return state;
  return { ...state, grid, roadNet: net };
}

/**
 * 施工吸附：节点（端点互相咬合）> 自由道路边上（吸附到边、提交时打断成路口）
 * > 旧网格道路格心（接入既有路网）> 最近的格心 > 自由位置
 */
export function snapFreeRoadPoint(
  grid: Tile[][],
  gridSize: number,
  net: RoadNet | undefined | null,
  wx: number,
  wy: number
): RoadPointSnap {
  const { x, y, snapped } = resolveEndpointAttach(grid, net, wx, wy, gridSize);
  return { x, y, snapped };
}

/** 便于单测：某个格的方向辅助（由差分步进得到行进方向） */
export function travelDirBetween(fromX: number, fromY: number, toX: number, toY: number) {
  if (toX === fromX + 1 && toY === fromY) return dirOfStepX(1);
  if (toX === fromX - 1 && toY === fromY) return dirOfStepX(-1);
  if (toY === fromY + 1 && toX === fromX) return dirOfStepY(1);
  if (toY === fromY - 1 && toX === fromX) return dirOfStepY(-1);
  return null;
}
