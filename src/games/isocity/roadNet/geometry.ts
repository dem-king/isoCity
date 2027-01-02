/**
 * RoadNet 几何工具：曲线求值、采样、4 连通栅格化（DDA）。
 *
 * 坐标系：格心坐标系。地块 (i, j) 覆盖 [i-0.5, i+0.5) × [j-0.5, j+0.5)。
 * 方向命名与车辆系统一致：south = +x，north = -x，west = +y，east = -y。
 */
import type { RoadCurveKind, RoadDir, RoadEdge, RoadNet, RoadSpan, TileRoadGeom, FreeRoadTileGeomMap } from './types';

export interface Pt {
  x: number;
  y: number;
}

export function tileOfCoord(v: number): number {
  return Math.floor(v + 0.5);
}

export function dirOfStepX(sx: number): RoadDir {
  return sx > 0 ? 'south' : 'north';
}

export function dirOfStepY(sy: number): RoadDir {
  return sy > 0 ? 'west' : 'east';
}

export function stepOfDir(dir: RoadDir): { dx: number; dy: number } {
  switch (dir) {
    case 'north':
      return { dx: -1, dy: 0 };
    case 'south':
      return { dx: 1, dy: 0 };
    case 'east':
      return { dx: 0, dy: -1 };
    default:
      return { dx: 0, dy: 1 };
  }
}

export function oppositeDir(dir: RoadDir): RoadDir {
  switch (dir) {
    case 'north':
      return 'south';
    case 'south':
      return 'north';
    case 'east':
      return 'west';
    default:
      return 'east';
  }
}

/** 曲线在参数 t∈[0,1] 处的点 */
export function curvePointAt(a: Pt, b: Pt, ctrl: Pt | undefined, t: number): Pt {
  if (!ctrl) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * ctrl.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * ctrl.y + t * t * b.y,
  };
}

/** 曲线在参数 t 处的切向量（未归一化） */
export function curveTangentAt(a: Pt, b: Pt, ctrl: Pt | undefined, t: number): Pt {
  if (!ctrl) {
    return { x: b.x - a.x, y: b.y - a.y };
  }
  return {
    x: 2 * (1 - t) * (ctrl.x - a.x) + 2 * t * (b.x - ctrl.x),
    y: 2 * (1 - t) * (ctrl.y - a.y) + 2 * t * (b.y - ctrl.y),
  };
}

export function polylineLength(pts: Pt[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

export function cumulativeArc(pts: Pt[]): number[] {
  const cum = new Array<number>(pts.length);
  cum[0] = 0;
  for (let i = 1; i < pts.length; i++) {
    cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return cum;
}

/** 沿折线按弧长 s 取点（超出范围时退回端点） */
export function pointAtArc(pts: Pt[], cum: number[], s: number): Pt {
  const n = pts.length;
  if (n === 0) return { x: 0, y: 0 };
  if (n === 1 || s <= 0) return { x: pts[0].x, y: pts[0].y };
  const total = cum[n - 1];
  if (s >= total) return { x: pts[n - 1].x, y: pts[n - 1].y };
  let lo = 0;
  let hi = n - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= s) lo = mid;
    else hi = mid;
  }
  const segLen = cum[hi] - cum[lo];
  if (segLen <= 1e-12) return { x: pts[hi].x, y: pts[hi].y };
  const f = (s - cum[lo]) / segLen;
  return {
    x: pts[lo].x + (pts[hi].x - pts[lo].x) * f,
    y: pts[lo].y + (pts[hi].y - pts[lo].y) * f,
  };
}

function curveSegmentCount(a: Pt, b: Pt, ctrl: Pt): number {
  const approx = Math.hypot(b.x - a.x, b.y - a.y) + 2 * Math.hypot(ctrl.x - a.x, ctrl.y - a.y);
  return Math.max(16, Math.min(192, Math.ceil(approx / 0.06)));
}

/** 均匀参数采样（直线 2 点，曲线按弧长自适应段数） */
export function sampleCurvePolyline(a: Pt, b: Pt, ctrl: Pt | undefined, segments?: number): Pt[] {
  if (!ctrl) return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
  const n = segments ?? curveSegmentCount(a, b, ctrl);
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    pts.push(curvePointAt(a, b, ctrl, i / n));
  }
  return pts;
}

const MAX_GRID_STEPS = 20000;

/**
 * 4 连通 DDA：沿折线逐段追踪经过的地块，产出每个地块的 [s0, s1] 弧长区间与进出点。
 * - 线段只会逐轴跨格（不会跳过对角格），因此结果天然 4 连通；
 * - 恰好穿过格角（tMaxX === tMaxY）时按「先 x 后 y」拆成两步，插入一个零长度地块，
 *   保证网格连通性（车辆以 1/短弧长 的进度速率快速通过，不会停顿）。
 */
export function rasterizePolyline(pts: Pt[]): { spans: RoadSpan[]; len: number } {
  const total = polylineLength(pts);
  if (pts.length < 2 || total <= 1e-9) return { spans: [], len: 0 };

  const spans: RoadSpan[] = [];
  const p0 = pts[0];
  let cur: RoadSpan = {
    x: tileOfCoord(p0.x),
    y: tileOfCoord(p0.y),
    s0: 0,
    s1: 0,
    t0: 0,
    t1: 0,
    ex0: p0.x,
    ey0: p0.y,
    ex1: p0.x,
    ey1: p0.y,
    inDir: 'south',
    outDir: 'south',
  };
  spans.push(cur);

  let sBase = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const A = pts[i];
    const B = pts[i + 1];
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 1e-12) continue;
    const sx = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    const sy = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    // 半格边界归坐标较大的一侧。按本段终点所在格收尾，向负方向恰好
    // 抵达边界时，留到下一段实际跨过边界后再换格，避免重复进入上一格。
    const endTileX = tileOfCoord(B.x);
    const endTileY = tileOfCoord(B.y);
    let tMaxX = dx !== 0 ? ((sx > 0 ? cur.x + 0.5 : cur.x - 0.5) - A.x) / dx : Infinity;
    let tMaxY = dy !== 0 ? ((sy > 0 ? cur.y + 0.5 : cur.y - 0.5) - A.y) / dy : Infinity;
    if (tMaxX < 0 && tMaxX > -1e-6) tMaxX = 0;
    if (tMaxY < 0 && tMaxY > -1e-6) tMaxY = 0;
    const tDeltaX = dx !== 0 ? 1 / Math.abs(dx) : Infinity;
    const tDeltaY = dy !== 0 ? 1 / Math.abs(dy) : Infinity;

    let guard = 0;
    while (guard++ < MAX_GRID_STEPS) {
      if (cur.x === endTileX) tMaxX = Infinity;
      if (cur.y === endTileY) tMaxY = Infinity;
      const uBest = Math.min(tMaxX, tMaxY);
      if (!(uBest <= 1 + 1e-9)) break;
      const u = Math.min(Math.max(uBest, 0), 1);
      const px = A.x + dx * u;
      const py = A.y + dy * u;
      const sNow = sBase + segLen * u;

      // 先结束当前格
      cur.s1 = sNow;
      cur.ex1 = px;
      cur.ey1 = py;

      const tie = Math.abs(tMaxX - tMaxY) <= 1e-9;
      if (tie) {
        // 穿过格角：先 x 后 y，插入零长度地块保持 4 连通
        if (sx !== 0) {
          const d = dirOfStepX(sx);
          cur.outDir = d;
          const nx = cur.x + sx;
          cur = { x: nx, y: cur.y, s0: sNow, s1: sNow, t0: 0, t1: 0, ex0: px, ey0: py, ex1: px, ey1: py, inDir: d, outDir: d };
          spans.push(cur);
        }
        if (sy !== 0) {
          const d = dirOfStepY(sy);
          cur.outDir = d;
          const ny = cur.y + sy;
          cur = { x: cur.x, y: ny, s0: sNow, s1: sNow, t0: 0, t1: 0, ex0: px, ey0: py, ex1: px, ey1: py, inDir: d, outDir: d };
          spans.push(cur);
        }
        tMaxX += tDeltaX;
        tMaxY += tDeltaY;
      } else if (tMaxX < tMaxY) {
        const d = dirOfStepX(sx);
        cur.outDir = d;
        const nx = cur.x + sx;
        cur = { x: nx, y: cur.y, s0: sNow, s1: sNow, t0: 0, t1: 0, ex0: px, ey0: py, ex1: px, ey1: py, inDir: d, outDir: d };
        spans.push(cur);
        tMaxX += tDeltaX;
      } else {
        const d = dirOfStepY(sy);
        cur.outDir = d;
        const ny = cur.y + sy;
        cur = { x: cur.x, y: ny, s0: sNow, s1: sNow, t0: 0, t1: 0, ex0: px, ey0: py, ex1: px, ey1: py, inDir: d, outDir: d };
        spans.push(cur);
        tMaxY += tDeltaY;
      }
    }
    sBase += segLen;
  }

  const last = pts[pts.length - 1];
  cur.s1 = total;
  cur.ex1 = last.x;
  cur.ey1 = last.y;

  // 收尾整理：合并相邻的同格区段（浮点导致的零碎重复），去掉夹在中间的空重复段
  const compact: RoadSpan[] = [];
  for (const sp of spans) {
    // 仅与格边相切就返回原格时，去掉零长的绕行；保留真正跨过格角的过渡格。
    const prior = compact[compact.length - 2];
    let prev = compact[compact.length - 1];
    if (prior && prior.x === sp.x && prior.y === sp.y && prev.s1 - prev.s0 < 1e-9) {
      compact.pop();
      prev = prior;
    }
    if (prev && prev.x === sp.x && prev.y === sp.y) {
      prev.s1 = sp.s1;
      prev.ex1 = sp.ex1;
      prev.ey1 = sp.ey1;
      prev.outDir = sp.outDir;
      continue;
    }
    compact.push(sp);
  }
  // 首尾区段若是零长度且与相邻区段同格，也已被上面合并；这里补齐 t 并清理首段方向
  compact[0].inDir = compact[0].outDir;
  const lastSpan = compact[compact.length - 1];
  lastSpan.outDir = lastSpan.inDir;
  for (const sp of compact) {
    sp.t0 = sp.s0 / total;
    sp.t1 = sp.s1 / total;
  }
  return { spans: compact, len: total };
}

function lerpPt(p: Pt, q: Pt, t: number): Pt {
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
}

/**
 * 按参数区间 [t0, t1] 截取子曲线（直线 / 二次贝塞尔，de Casteljau 细分，形状严格不变）。
 * 供路口打断已有边、以及新路在交点处分段时使用。
 */
export function subCurveRange(
  a: Pt,
  b: Pt,
  ctrl: Pt | undefined,
  t0: number,
  t1: number
): { a: Pt; b: Pt; ctrl: Pt | undefined } {
  const c0 = Math.min(Math.max(t0, 0), 1);
  const c1 = Math.min(Math.max(t1, 0), 1);
  if (!ctrl) {
    return { a: lerpPt(a, b, c0), b: lerpPt(a, b, c1), ctrl: undefined };
  }
  const splitAt = (p0: Pt, p1: Pt, p2: Pt, t: number) => {
    const q0 = lerpPt(p0, p1, t);
    const q1 = lerpPt(p1, p2, t);
    const r = lerpPt(q0, q1, t);
    return {
      left: { a: p0, ctrl: q0, b: r },
      right: { a: r, ctrl: q1, b: p2 },
    };
  };
  if (c1 >= 1 - 1e-12) {
    const right = splitAt(a, ctrl, b, c0).right;
    return { a: right.a, b: right.b, ctrl: right.ctrl };
  }
  const first = splitAt(a, ctrl, b, c0).right;
  const span = (c1 - c0) / Math.max(1e-9, 1 - c0);
  const second = splitAt(first.a, first.ctrl, first.b, span).left;
  return { a: second.a, b: second.b, ctrl: second.ctrl };
}

/**
 * 折线最近点（按 0..1 参数返回：折线按均匀参数采样，所以下标比例 = 曲线参数）。
 * 返回距离、投影点与该参数 t。
 */
export function nearestOnPolyline(
  pts: Pt[],
  x: number,
  y: number
): { x: number; y: number; dist: number; t: number } {
  const n = pts.length;
  if (n === 0) return { x, y, dist: Infinity, t: 0 };
  if (n === 1) return { x: pts[0].x, y: pts[0].y, dist: Math.hypot(x - pts[0].x, y - pts[0].y), t: 0 };
  const denom = n - 1;
  let bestD = Infinity;
  let bx = pts[0].x;
  let by = pts[0].y;
  let bT = 0;
  for (let i = 0; i + 1 < n; i++) {
    const ax = pts[i].x;
    const ay = pts[i].y;
    const cx = pts[i + 1].x;
    const cy = pts[i + 1].y;
    const dx = cx - ax;
    const dy = cy - ay;
    const l2 = dx * dx + dy * dy;
    let f = l2 > 1e-12 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0;
    f = Math.min(1, Math.max(0, f));
    const px = ax + dx * f;
    const py = ay + dy * f;
    const d = Math.hypot(x - px, y - py);
    if (d < bestD) {
      bestD = d;
      bx = px;
      by = py;
      bT = (i + f) / denom;
    }
  }
  return { x: bx, y: by, dist: bestD, t: bT };
}

/** 点到折线的最小距离（带提前退出阈值，用于重合检测） */
export function polylineDistanceLT(pts: Pt[], x: number, y: number, limit: number): boolean {
  const n = pts.length;
  const lim2 = limit * limit;
  for (let i = 0; i + 1 < n; i++) {
    const ax = pts[i].x;
    const ay = pts[i].y;
    const cx = pts[i + 1].x;
    const cy = pts[i + 1].y;
    const dx = cx - ax;
    const dy = cy - ay;
    const l2 = dx * dx + dy * dy;
    let f = l2 > 1e-12 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0;
    f = Math.min(1, Math.max(0, f));
    const px = ax + dx * f;
    const py = ay + dy * f;
    const ddx = x - px;
    const ddy = y - py;
    if (ddx * ddx + ddy * ddy < lim2) return true;
  }
  return false;
}

/** 线段求交（返回两条线段上的参数 u、v 与交点；平行/不相交返回 null） */
export function segmentIntersect(
  p: Pt,
  p2: Pt,
  q: Pt,
  q2: Pt
): { u: number; v: number; x: number; y: number } | null {
  const rx = p2.x - p.x;
  const ry = p2.y - p.y;
  const sx = q2.x - q.x;
  const sy = q2.y - q.y;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-12) return null;
  const qpx = q.x - p.x;
  const qpy = q.y - p.y;
  const u = (qpx * sy - qpy * sx) / denom;
  const v = (qpx * ry - qpy * rx) / denom;
  const eps = 1e-9;
  if (u < -eps || u > 1 + eps || v < -eps || v > 1 + eps) return null;
  const cu = Math.min(1, Math.max(0, u));
  return { u: cu, v: Math.min(1, Math.max(0, v)), x: p.x + rx * cu, y: p.y + ry * cu };
}

/** 折线求交只用于找初值。用两条曲线的切线迭代求交，让分段共用的节点同时落在原曲线上。 */
export function refineCurveCrossing(
  p: { a: Pt; b: Pt; ctrl?: Pt },
  q: { a: Pt; b: Pt; ctrl?: Pt },
  t: number, s: number
): { t: number; s: number } {
  const estimate = { t, s };
  if (!p.ctrl && !q.ctrl) return estimate;
  for (let i = 0; i < 6; i++) {
    const a = curvePointAt(p.a, p.b, p.ctrl, t);
    const b = curvePointAt(q.a, q.b, q.ctrl, s);
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) + Math.abs(dy) < 1e-12) return { t, s };
    const u = curveTangentAt(p.a, p.b, p.ctrl, t);
    const v = curveTangentAt(q.a, q.b, q.ctrl, s);
    const det = u.x * v.y - u.y * v.x;
    if (Math.abs(det) < 1e-12) break;
    t += (dx * v.y - dy * v.x) / det;
    s += (dx * u.y - dy * u.x) / det;
    if (t < 0 || t > 1 || s < 0 || s > 1) break;
  }
  return estimate;
}

// 路口分段会改变均匀采样间距，擦过格角时折线可能落到相邻格。
// 在栅格和车辆共用的折线上插入贝塞尔与格边的精确交点，不改变求交/吸附使用的均匀参数。
function sampleForTiles(a: Pt, b: Pt, ctrl?: Pt): Pt[] {
  if (!ctrl) return [a, b];
  const cuts: number[] = [];
  const addCut = (t: number) => {
    if (t > 0 && t < 1) cuts.push(t);
  };
  const crossings = (start: number, bend: number, end: number) => {
    // 单轴二次方程 q*t² + 2*d*t + start = boundary。
    const d = bend - start;
    const q = end - bend - d;
    const linear = Math.abs(q) < 1e-10;
    if (!linear) addCut(-d / q); // 相邻两根之间还需保留极值点。
    const lo = tileOfCoord(Math.min(start, bend, end));
    const hi = tileOfCoord(Math.max(start, bend, end));
    const count = Math.min(hi - lo, MAX_GRID_STEPS);
    for (let i = 0; i < count; i++) {
      const offset = lo + i + 0.5 - start;
      if (linear) {
        addCut(offset / (end - start));
      } else {
        const delta = d * d + q * offset;
        if (delta <= 1e-12 * Math.abs(q)) continue;
        // 避免接近直线时两项相减丢失精度。
        const root = -d - (d < 0 ? -1 : 1) * Math.sqrt(delta);
        addCut(root / q);
        addCut(-offset / root);
      }
    }
  };
  crossings(a.x, ctrl.x, b.x);
  crossings(a.y, ctrl.y, b.y);
  cuts.sort((p, q) => p - q);
  const boundary = (v: number) => {
    const half = Math.floor(v) + 0.5;
    return Math.abs(v - half) < 1e-9 ? half : v;
  };
  const n = curveSegmentCount(a, b, ctrl);
  const pts: Pt[] = [a];
  let j = 0;
  for (let i = 1; i <= n; i++) {
    while (j < cuts.length && cuts[j] <= i / n) {
      const p = curvePointAt(a, b, ctrl, cuts[j++]);
      pts.push({ x: boundary(p.x), y: boundary(p.y) });
    }
    pts.push(curvePointAt(a, b, ctrl, i / n));
  }
  return pts;
}

/** 栅格化一条曲线草稿（直线或二次贝塞尔） */
export function rasterizeCurve(a: Pt, b: Pt, ctrl: Pt | undefined): { spans: RoadSpan[]; len: number } {
  return rasterizePolyline(sampleForTiles(a, b, ctrl));
}

// ============================================================================
// RoadNet 上的边求值
// ============================================================================

export function edgeEndpoints(net: RoadNet, edge: RoadEdge): { a: Pt; b: Pt; ctrl: Pt | undefined } | null {
  const na = net.nodes[edge.a];
  const nb = net.nodes[edge.b];
  if (!na || !nb) return null;
  const ctrl = edge.curve === 'quad' && edge.cx !== undefined && edge.cy !== undefined
    ? { x: edge.cx, y: edge.cy }
    : undefined;
  return { a: { x: na.x, y: na.y }, b: { x: nb.x, y: nb.y }, ctrl };
}

export function edgeCurveKind(edge: RoadEdge): RoadCurveKind {
  return edge.curve === 'quad' && edge.cx !== undefined && edge.cy !== undefined ? 'quad' : 'line';
}

/** 渲染与车辆使用同一条折线，保证曲线进入网格道路时的格界交点一致。 */
export function sampleEdgeForRender(net: RoadNet, edge: RoadEdge): Pt[] {
  const ends = edgeEndpoints(net, edge);
  return ends ? sampleForTiles(ends.a, ends.b, ends.ctrl) : [];
}

/** 车辆在格内取位用：对每个地块生成 9 点弧长均匀折线 */
export const TILE_GEOM_SEGMENTS = 8;

export function buildFreeRoadTileGeomMap(net: RoadNet | undefined | null): FreeRoadTileGeomMap {
  const map: FreeRoadTileGeomMap = new Map();
  if (!net) return map;
  for (const edge of Object.values(net.edges)) {
    const ends = edgeEndpoints(net, edge);
    if (!ends) continue;
    const geom = buildEdgeTileGeoms(edge, ends.a, ends.b, ends.ctrl);
    // 先建的边优先：搭接格（多条边的端点落在同一格）始终沿用先修那条边的几何
    for (const [key, value] of geom) {
      if (!map.has(key)) map.set(key, value);
    }
  }
  return map;
}

/**
 * 同一地块上可能有多条自由道路经过（交叉口 / 分叉口）：
 * 返回每个地块上全部边的几何（按边创建顺序，第一条 = 该格的归属边）。
 * 车辆在一格里按「进格方向」挑选与自己所在那条边匹配的几何。
 */
export function buildFreeRoadTileGeomAll(net: RoadNet | undefined | null): Map<string, TileRoadGeom[]> {
  const map = new Map<string, TileRoadGeom[]>();
  if (!net) return map;
  for (const edge of Object.values(net.edges)) {
    const ends = edgeEndpoints(net, edge);
    if (!ends) continue;
    const geoms = buildEdgeTileGeoms(edge, ends.a, ends.b, ends.ctrl);
    for (const [key, value] of geoms) {
      const list = map.get(key);
      if (list) list.push(value);
      else map.set(key, [value]);
    }
  }
  return map;
}

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function buildEdgeTileGeoms(
  edge: RoadEdge,
  a: Pt,
  b: Pt,
  ctrl: Pt | undefined
): Array<[string, TileRoadGeom]> {
  const dense = sampleForTiles(a, b, ctrl);
  const cum = cumulativeArc(dense);
  const traced = rasterizePolyline(dense);
  const out: Array<[string, TileRoadGeom]> = [];
  const seg = TILE_GEOM_SEGMENTS;
  for (const sp of traced.spans) {
    const pts = new Array<number>((seg + 1) * 2);
    const spanLen = Math.max(0, sp.s1 - sp.s0);
    for (let k = 0; k <= seg; k++) {
      const p = spanLen > 1e-9
        ? pointAtArc(dense, cum, sp.s0 + (spanLen * k) / seg)
        : { x: sp.ex0, y: sp.ey0 };
      pts[k * 2] = p.x;
      pts[k * 2 + 1] = p.y;
    }
    out.push([
      tileKey(sp.x, sp.y),
      {
        edgeId: edge.id,
        kind: edge.kind,
        reversed: edge.reversed,
        s0: sp.s0,
        pts,
        len: spanLen,
        inDir: sp.inDir,
        outDir: sp.outDir,
      },
    ]);
  }
  return out;
}

export interface GeomPose {
  /** 世界格心坐标 */
  x: number;
  y: number;
  /** 切向量（格心坐标，未归一化） */
  tx: number;
  ty: number;
}

/** 在格内几何上按进度 p∈[0,1] 取位置与切线 */
export function geomPoseAt(geom: TileRoadGeom, p: number): GeomPose {
  const seg = TILE_GEOM_SEGMENTS;
  const pts = geom.pts;
  const f = Math.min(Math.max(p, 0), 1) * seg;
  let i = Math.floor(f);
  if (i >= seg) i = seg - 1;
  const local = f - i;
  const x0 = pts[i * 2];
  const y0 = pts[i * 2 + 1];
  const x1 = pts[(i + 1) * 2];
  const y1 = pts[(i + 1) * 2 + 1];
  // 切线取当前分段方向；退化时向前/向后找最近的非零分段
  let tx = x1 - x0;
  let ty = y1 - y0;
  if (Math.abs(tx) + Math.abs(ty) < 1e-9) {
    for (let k = 0; k < seg; k++) {
      const ax = pts[k * 2];
      const ay = pts[k * 2 + 1];
      const bx = pts[(k + 1) * 2];
      const by = pts[(k + 1) * 2 + 1];
      if (Math.abs(bx - ax) + Math.abs(by - ay) >= 1e-9) {
        tx = bx - ax;
        ty = by - ay;
        break;
      }
    }
  }
  return { x: x0 + (x1 - x0) * local, y: y0 + (y1 - y0) * local, tx, ty };
}

/** 格内折线总切线（进格→出格），用于整格判断与朝向 */
export function geomChordDir(geom: TileRoadGeom): Pt {
  const n = geom.pts.length;
  return {
    x: geom.pts[n - 2] - geom.pts[0],
    y: geom.pts[n - 1] - geom.pts[1],
  };
}
