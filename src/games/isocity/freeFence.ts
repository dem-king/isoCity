import { freeLotTouchesCell } from './freeLots';
import { isWall } from './districts';
import {
  cumulativeArc, nearestOnPolyline, pointAtArc, rasterizePolyline, sampleCurvePolyline,
  segmentIntersect, tileOfCoord, type Pt,
} from './roadNet/geometry';
import type { FreeRoadDraft } from './roadNet/types';
import { terrainBuildError } from './terrainBuild';
import { TOOL_INFO, type GameState, type Tile } from './types/game';
import type { FencePaths, WallTool } from './types/decorations';
import { getGateAxis, isPedestrianGateType } from './types/orientation';

export type FreeFenceDraft = Omit<FreeRoadDraft, 'kind'> & { kind: WallTool };
export type FenceCell = Pt & { paths: FencePaths };
type FencePlan =
  | { ok: false; reason: string }
  | { ok: true; cells: FenceCell[]; len: number; cost: number; added: number };

const EPS = 1e-7;
const distance = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** 优先接到已建端柱，其次吸附到墙身。门只吸附两侧，保留通道。 */
export function snapFencePoint(grid: Tile[][], point: Pt): Pt {
  const tx = tileOfCoord(point.x), ty = tileOfCoord(point.y);
  let nearest: Pt | null = null, best = .38;
  const consider = (x: number, y: number, bias = 0) => {
    const d = Math.hypot(point.x - x, point.y - y) + bias;
    if (d < best) {
      nearest = { x, y };
      best = d;
    }
  };
  for (let y = ty - 1; y <= ty + 1; y++) {
    for (let x = tx - 1; x <= tx + 1; x++) {
      const b = grid[y]?.[x]?.building;
      if (!b) continue;
      if (b.fencePaths) {
        for (const path of b.fencePaths) {
          for (const p of [path[0], path[path.length - 1]]) {
            // 格内断点是实际的端柱，跨格的接缝无需额外磁吸。
            if (Math.max(Math.abs(p.x), Math.abs(p.y)) < .5 - EPS) consider(x + p.x, y + p.y, -.16);
          }
          const p = nearestOnPolyline(path, point.x - x, point.y - y);
          consider(x + p.x, y + p.y);
        }
      } else if (isWall(b.type) || isPedestrianGateType(b.type)) {
        const axis = isWall(b.type) ? null : getGateAxis(b.orientation);
        for (const side of [-.5, .5]) {
          if (axis !== 'ns') consider(x + side, y, -.16);
          if (axis !== 'ew') consider(x, y + side, -.16);
        }
      }
    }
  }
  return nearest ?? (distance(point, { x: tx, y: ty }) <= .2 ? { x: tx, y: ty } : point);
}

// 每格弦高误差控制在 0.01 格内。直线只存首尾点，曲线仅在弯曲明显处细分。
function sampleSpan(points: Pt[], arc: number[], start: number, end: number, a: Pt, b: Pt, out: Pt[]) {
  const s = (start + end) / 2;
  const mid = pointAtArc(points, arc, s);
  if (end - start > .05 && nearestOnPolyline([a, b], mid.x, mid.y).dist > .01) {
    sampleSpan(points, arc, start, s, a, mid, out);
    sampleSpan(points, arc, s, end, mid, b, out);
  } else {
    out.push(b);
  }
}

function touches(path: Pt[], other: Pt[]) {
  if (path.some(p => nearestOnPolyline(other, p.x, p.y).dist < EPS)) return true;
  for (let i = 1; i < path.length; i++) {
    for (let j = 1; j < other.length; j++) {
      if (segmentIntersect(path[i - 1], path[i], other[j - 1], other[j])) return true;
    }
  }
  return false;
}

/** 自由围栏共享道路的连续坐标和曲线算法，但只占实际穿过的地块，不写入交通网络。 */
export function planFreeFence({ grid, gridSize }: Pick<GameState, 'grid' | 'gridSize'>, draft: FreeFenceDraft): FencePlan {
  if (!draft || !isWall(draft.kind)) return { ok: false, reason: '无效的围栏材质' };
  const { ax, ay, bx, by, cx, cy, kind } = draft;
  const inside = (v: number) => Number.isFinite(v) && v >= -.5 && v <= gridSize - .5;
  if (![ax, ay, bx, by].every(inside) ||
      ((cx !== undefined || cy !== undefined) && (cx === undefined || cy === undefined || !inside(cx) || !inside(cy)))) {
    return { ok: false, reason: '超出城市边界' };
  }
  const a = { x: ax, y: ay }, b = { x: bx, y: by };
  if (distance(a, b) < .3) return { ok: false, reason: '请拉开起点和终点' };
  const ctrl = cx !== undefined && cy !== undefined ? { x: cx, y: cy } : undefined;
  if (ctrl && Math.abs((bx - ax) * (ctrl.y - ay) - (by - ay) * (ctrl.x - ax)) < EPS &&
      distance(a, ctrl) + distance(b, ctrl) > distance(a, b) + EPS) {
    return { ok: false, reason: '请调整控制点，避免原路折返' };
  }
  const points = sampleCurvePolyline(a, b, ctrl);
  const { len, spans } = rasterizePolyline(points);
  const arc = cumulativeArc(points);
  const cells = new Map<number, FenceCell>();
  let joined = false, sharesSpace = false;
  let added = 0;
  for (const { x, y, s0, s1, ex0, ey0, ex1, ey1 } of spans) {
    // 道路为四连通插入的零长过渡格在围栏上会变成看不见的收费地块。
    if (s1 - s0 < EPS) continue;
    const tile = grid[y]?.[x];
    if (!tile) return { ok: false, reason: '超出城市边界' };
    const { type, fencePaths } = tile.building;
    if (type === 'water') return { ok: false, reason: '围栏不能建在水上' };
    if (tile.elevated) return { ok: false, reason: '此处有高架' };
    const error = terrainBuildError(grid, x, y);
    if (error) return { ok: false, reason: error };
    if (freeLotTouchesCell(grid, x, y) || (fencePaths ? !isWall(type) : type !== 'grass' && type !== 'tree')) {
      return { ok: false, reason: '沿线有道路或建筑，请调整路线' };
    }
    const start = { x: ex0, y: ey0 }, end = { x: ex1, y: ey1 };
    const pts = [start];
    sampleSpan(points, arc, s0, s1, start, end, pts);
    const path = pts.map(p => ({ x: p.x - x, y: p.y - y }));
    if (fencePaths) {
      if (fencePaths.some(existing => path.every(p => nearestOnPolyline(existing, p.x, p.y).dist < EPS))) {
        return { ok: false, reason: '此处已有围栏' };
      }
      if (fencePaths.some(existing => touches(path, existing))) {
        if (s0 < EPS || len - s1 < EPS) joined = true;
      } else {
        sharesSpace = true;
      }
    }
    const key = y * gridSize + x;
    let cell = cells.get(key);
    if (!cell) {
      cells.set(key, cell = { x, y, paths: [] });
      if (!fencePaths) added++;
    }
    cell.paths.push(path);
  }
  if (!cells.size) return { ok: false, reason: '请拉开起点和终点' };
  // 锐角的两条边可能连续共用几格，仅在顶点格相交。不要把它们错当成平行的独立墙。
  if (sharesSpace && !joined) {
    return { ok: false, reason: '请接到已有围栏或避开其占地' };
  }
  return { ok: true, cells: [...cells.values()], len, cost: added * TOOL_INFO[kind].cost, added };
}
