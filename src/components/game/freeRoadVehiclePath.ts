/**
 * 自由道路（RoadNet）上的车辆行进路径。
 *
 * 网格道路上车辆按「格心 → 下一格心」的直线走；自由道路的格内中心线是一条弧线
 * （进格边界点 → 出格边界点）。为了让「网格路 ↔ 自由路」的衔接处不跳变、不倒车：
 *  - 自由格：路径 = [进格边界点 → 格内折线（8 段） → 出格收尾点]；
 *    出格收尾点：下一格是同一条自由路上的自由格 → 取下一格的进格边界点（与本格出格点重合，天然连续），
 *    否则取下一格的格心（与网格车在格心起步的约定对齐）。
 *  - 下一格是自由路的普通网格格：路径 = [本格格心 → 下一格自由路的进格边界点]
 *    （在格内微微收尾到曲线入口），长度随之变化，车速按路径长度换算保持匀速。
 *  - 其它情况返回 null，沿用原来的网格直线逻辑。
 */
import type { RoadNet, TileRoadGeom } from '@/games/isocity/roadNet';
import type { RoadLevel } from '@/games/isocity/elevated';
import { getFreeRoadTileGeoms } from '@/games/isocity/roadNet';
import { canCrossFreeGrid, getFreeGridConnections } from '@/games/isocity/roadNet/gridConnections';
import { isDirectedRoad } from '@/games/isocity/roadNet/travel';
import { isCarRoadType, type RoadBuildingType } from '@/lib/roadTypes';
import type { Tile } from '@/types/game';
import type { CarDirection } from './types';
import { canVehicleEnterCell, getDirectionToTile } from './utils';

const OPPOSITE_DIR: Record<CarDirection, CarDirection> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const CAR_STEP: Record<CarDirection, { dx: number; dy: number }> = {
  north: { dx: -1, dy: 0 },
  south: { dx: 1, dy: 0 },
  east: { dx: 0, dy: -1 },
  west: { dx: 0, dy: 1 },
};

// 仅在行车几何中补齐后铺的网格路连接臂。按路网几何与实际接入方向复用，
// 因此拆除支路后不会留下旧出口，也不改变自由路边的归属或存档。
const junctionCache = new WeakMap<TileRoadGeom[], Map<string, TileRoadGeom[]>>();

function travelGeoms(net: RoadNet, grid: Tile[][] | undefined, x: number, y: number): TileRoadGeom[] {
  const geoms = getFreeRoadTileGeoms(net, x, y);
  if (!grid || !geoms.length) return geoms;
  const links = getFreeGridConnections(net, grid, x, y).filter(link => !link.through);
  if (!links.length) return geoms;
  const key = links.map(link => link.dir).join();
  let cache = junctionCache.get(geoms);
  if (!cache) {
    cache = new Map();
    junctionCache.set(geoms, cache);
  }
  const cached = cache.get(key);
  if (cached) return cached;

  const result = geoms.slice();
  for (const link of links) {
    const { geom, dir, bx, by } = link;
    const index = result.indexOf(geom);
    const mid = (geom.pts.length - 2) / 2;
    // 接在直通格的中部时，先把格内路径按接点拆为两段，复用普通路口的转向算法。
    if (index >= 0 && geom.len > 1e-8 && link.x === geom.pts[mid] && link.y === geom.pts[mid + 1]) {
      result.splice(index, 1,
        { ...geom, pts: geom.pts.slice(0, mid + 2), len: geom.len / 2, outDir: geom.inDir },
        { ...geom, pts: geom.pts.slice(mid), len: geom.len / 2, inDir: geom.outDir }
      );
    }
    // 在实际格界处分段，网格车走「格心 ↔ 格界」，自由路车走「格界 ↔ 接点」。
    result.push({
      edgeId: `${geom.edgeId}:${dir}`, kind: isDirectedRoad(geom.kind) ? 'road' : geom.kind,
      inDir: dir, outDir: dir,
      pts: [link.x, link.y, bx, by], len: Math.hypot(bx - link.x, by - link.y),
    });
  }
  cache.set(key, result);
  return result;
}

export interface TilePathInfo {
  /** 世界格心坐标折线，扁平 [x0,y0,x1,y1,...] */
  pts: Float64Array;
  /** 每个顶点的累计弧长 */
  cum: Float64Array;
  /** 折线总长（格） */
  len: number;
}

export interface TileTraversal {
  /** 以实际通过的道路为准，混合路口的先建地块类型不一定是当前路种。 */
  kind?: RoadBuildingType;
  info: TilePathInfo;
  /** 收尾追加终点（世界格心坐标） */
  tail: { x: number; y: number } | null;
  tailLen: number;
  /** 整段路径长度（格） */
  len: number;
}

function canDriveGeometry(geom: TileRoadGeom, forward: boolean): boolean {
  return isCarRoadType(geom.kind) && (!isDirectedRoad(geom.kind) || forward !== !!geom.reversed);
}

function makePathInfo(pts: Float64Array): TilePathInfo {
  const n = pts.length / 2;
  const cum = new Float64Array(n);
  let len = 0;
  for (let i = 1; i < n; i++) {
    len += Math.hypot(pts[i * 2] - pts[(i - 1) * 2], pts[i * 2 + 1] - pts[(i - 1) * 2 + 1]);
    cum[i] = len;
  }
  return { pts, cum, len };
}

/** 自由格：车辆沿 entryDir 驶入时对应的出格方向（与格内折线方向对齐时） */
export function freeTileExitDirection(geom: TileRoadGeom, entryDir: CarDirection): CarDirection | null {
  if (geom.inDir === entryDir && canDriveGeometry(geom, true)) return geom.outDir;
  if (OPPOSITE_DIR[geom.outDir] === entryDir && canDriveGeometry(geom, false)) return OPPOSITE_DIR[geom.inDir];
  return null;
}

/**
 * 交叉口 / 分叉口的格上有多条自由道路边经过：
 * 按进格方向挑出与车辆所在那条边匹配的几何与出格方向（优先该格的归属边）。
 */
export function pickFreeTileExit(
  net: RoadNet | undefined | null,
  x: number,
  y: number,
  entryDir: CarDirection,
  preferEdgeId?: string
): { geom: TileRoadGeom; exitDir: CarDirection } | null {
  const geoms = getFreeRoadTileGeoms(net, x, y);
  let fallback: { geom: TileRoadGeom; exitDir: CarDirection } | null = null;
  for (const g of geoms) {
    const exitDir = freeTileExitDirection(g, entryDir);
    if (!exitDir) continue;
    if (preferEdgeId && g.edgeId === preferEdgeId) return { geom: g, exitDir };
    if (!fallback) fallback = { geom: g, exitDir };
  }
  return fallback;
}

/**
 * 一条格内几何（TileRoadGeom）的两种行进方向：
 *  - 正向：pts[0] → pts[last]，进格方向 = inDir，出格方向 = outDir
 *  - 反向：pts[last] → pts[0]，进格方向 = 反向(outDir)，出格方向 = 反向(inDir)
 * 路口格里每条边都在路口节点（格心）处被打断，所以「进格段」的终点与
 * 「出格段」的起点重合在格心，转向路径就是两段首尾相接。
 */
interface GeomVariant {
  geom: TileRoadGeom;
  forward: boolean;
  entryDir: CarDirection;
  exitDir: CarDirection;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

function geomVariants(g: TileRoadGeom): [GeomVariant, GeomVariant] {
  const n = g.pts.length;
  const sx = g.pts[0];
  const sy = g.pts[1];
  const ex = g.pts[n - 2];
  const ey = g.pts[n - 1];
  return [
    {
      geom: g,
      forward: true,
      entryDir: g.inDir as CarDirection,
      exitDir: g.outDir as CarDirection,
      startX: sx,
      startY: sy,
      endX: ex,
      endY: ey,
    },
    {
      geom: g,
      forward: false,
      entryDir: OPPOSITE_DIR[g.outDir as CarDirection],
      exitDir: OPPOSITE_DIR[g.inDir as CarDirection],
      startX: ex,
      startY: ey,
      endX: sx,
      endY: sy,
    },
  ];
}

/**
 * 找「驶入本格」的那一段：路口格里进格段与出格段的 (entryDir, exitDir) 可能完全相同，
 * 进格段从对应格边界出发。交点可能紧贴格界，不能按离格心的远近猜测。
 */
function findEntryVariant(
  geoms: TileRoadGeom[],
  entryDir: CarDirection,
  preferEdgeId: string | undefined,
  cx: number,
  cy: number,
  motorOnly = false
): GeomVariant | null {
  let best: GeomVariant | null = null;
  let bestDistance = Infinity;
  const { dx, dy } = CAR_STEP[entryDir];
  for (const g of geoms) {
    for (const v of geomVariants(g)) {
      if (v.entryDir !== entryDir) continue;
      if (motorOnly && !canDriveGeometry(g, v.forward)) continue;
      const d = Math.abs((v.startX - cx) * dx + (v.startY - cy) * dy + 0.5);
      if (d < bestDistance - 1e-6 || (d <= bestDistance + 1e-6 && g.edgeId === preferEdgeId)) {
        bestDistance = d;
        best = v;
      }
    }
  }
  return best;
}

function findTurnOutVariant(
  geoms: TileRoadGeom[],
  inVar: GeomVariant,
  exitDir: CarDirection,
  preferEdgeId?: string
): GeomVariant | null {
  let fallback: GeomVariant | null = null;
  for (const g of geoms) {
    if (g === inVar.geom) continue;
    for (const v of geomVariants(g)) {
      if (v.exitDir !== exitDir) continue;
      if (Math.hypot(v.startX - inVar.endX, v.startY - inVar.endY) > 1e-6) continue;
      if (preferEdgeId && g.edgeId === preferEdgeId) return v;
      if (!fallback) fallback = v;
    }
  }
  return fallback;
}

export interface FreeExitOption {
  exitDir: CarDirection;
  /** true = 沿所在边继续（直行 / 顺弯），false = 在路口拐到另一条边 */
  straight: boolean;
}

/** 列出自由格 (x,y) 沿 entryDir 进格后的全部可行出格方向（直行在前，路口转向在后，不含原地掉头） */
export function listFreeTileExitOptions(
  net: RoadNet | undefined | null,
  x: number,
  y: number,
  entryDir: CarDirection,
  preferEdgeId?: string,
  grid?: Tile[][]
): FreeExitOption[] {
  if (!net) return [];
  const geoms = travelGeoms(net, grid, x, y);
  if (geoms.length === 0) return [];
  const inVar = findEntryVariant(geoms, entryDir, preferEdgeId, x, y, true);
  if (!inVar) return [];
  const options: FreeExitOption[] = [{ exitDir: inVar.exitDir, straight: true }];
  for (const g of geoms) {
    if (g === inVar.geom) continue;
    for (const v of geomVariants(g)) {
      if (Math.hypot(v.startX - inVar.endX, v.startY - inVar.endY) > 1e-6) continue;
      if (!canDriveGeometry(g, v.forward)) continue;
      if (options.some((o) => o.exitDir === v.exitDir)) continue;
      options.push({ exitDir: v.exitDir, straight: false });
    }
  }
  return options;
}

/** 自由格沿 entryDir 进格时，沿所在边继续的出格方向（用于尽头掉头时反向） */
export function getFreeStraightExit(
  net: RoadNet | undefined | null,
  x: number,
  y: number,
  entryDir: CarDirection,
  preferEdgeId?: string
): CarDirection | null {
  if (!net) return null;
  const geoms = getFreeRoadTileGeoms(net, x, y);
  const inVar = findEntryVariant(geoms, entryDir, preferEdgeId, x, y, true);
  return inVar ? inVar.exitDir : null;
}

/**
 * 自由格选下一段方向：直行权重 2、每个路口转向权重 1；
 * 只考虑出格方向对应的下一格能开进去的选项（canVehicleEnterCell）。
 * 返回 null 表示无路可走（尽头 / 被堵）→ 调用方原地掉头。
 */
export function pickFreeTileDirection(
  net: RoadNet | undefined | null,
  grid: Tile[][] | undefined | null,
  gridSize: number,
  x: number,
  y: number,
  entryDir: CarDirection,
  preferEdgeId?: string,
  level: RoadLevel = 0
): CarDirection | null {
  if (!net || !grid) return null;
  const options = listFreeTileExitOptions(net, x, y, entryDir, preferEdgeId, grid);
  if (options.length === 0) return null;
  const valid = options.filter((o) => {
    const st = CAR_STEP[o.exitDir];
    return canVehicleEnterCell(grid, gridSize, x + st.dx, y + st.dy, o.exitDir, level) &&
      (level !== 0 || canCrossFreeGrid(net, grid, x, y, o.exitDir));
  });
  if (valid.length === 0) return null;
  let total = 0;
  for (const o of valid) total += o.straight ? 2 : 1;
  let r = Math.random() * total;
  for (const o of valid) {
    r -= o.straight ? 2 : 1;
    if (r <= 0) return o.exitDir;
  }
  return valid[valid.length - 1].exitDir;
}

// 格内基础折线（进格边界 → 出格边界）按行进方向缓存：geom 对象随 roadNet 缓存复用
const basePathCache = new WeakMap<TileRoadGeom, { f?: TilePathInfo; b?: TilePathInfo }>();

function getFreeBasePath(geom: TileRoadGeom, forward: boolean): TilePathInfo {
  let slot = basePathCache.get(geom);
  if (!slot) {
    slot = {};
    basePathCache.set(geom, slot);
  }
  const key = forward ? 'f' : 'b';
  let info = slot[key];
  if (!info) {
    const src = geom.pts;
    const n = src.length / 2;
    const pts = new Float64Array(src.length);
    if (forward) {
      for (let i = 0; i < src.length; i++) pts[i] = src[i];
    } else {
      for (let i = 0; i < n; i++) {
        pts[i * 2] = src[(n - 1 - i) * 2];
        pts[i * 2 + 1] = src[(n - 1 - i) * 2 + 1];
      }
    }
    info = makePathInfo(pts);
    slot[key] = info;
  }
  return info;
}

// 路口转向路径缓存：进格段几何 → (进格方向|出格边|出格方向) → 拼好的折线
const turnPathCache = new WeakMap<TileRoadGeom, Map<string, TilePathInfo>>();

function getTurnPathInfo(inVar: GeomVariant, outVar: GeomVariant): TilePathInfo {
  let map = turnPathCache.get(inVar.geom);
  if (!map) {
    map = new Map();
    turnPathCache.set(inVar.geom, map);
  }
  const key = `${inVar.forward ? 'f' : 'b'}|${outVar.geom.edgeId}|${outVar.forward ? 'f' : 'b'}`;
  const cached = map.get(key);
  if (cached) return cached;
  const a = getFreeBasePath(inVar.geom, inVar.forward);
  const b = getFreeBasePath(outVar.geom, outVar.forward);
  const info = makePathInfo(joinWithFillet(a, b, TURN_FILLET_RADIUS));
  map.set(key, info);
  return info;
}

/** 路口转向的圆角半径（格）：在路口节点处把 90° 左右的硬折角磨成一小段圆弧，像真实车辆转弯轨迹 */
const TURN_FILLET_RADIUS = 0.24;

/**
 * 首尾相接两段折线（a 的终点 = 路口节点 ≈ b 的起点），在接点做二次贝塞尔圆角倒角。
 * 直行（两段共线）时圆角退化为直线，不影响原路径。
 */
function joinWithFillet(a: TilePathInfo, b: TilePathInfo, radius: number): Float64Array {
  const aPts = a.pts;
  const bPts = b.pts;
  const an = aPts.length / 2;
  const bn = bPts.length / 2;
  const jx = aPts[(an - 1) * 2];
  const jy = aPts[(an - 1) * 2 + 1];

  // 从节点沿 a 往回量 radius，得到入弯切点 P0，保留 a 中比 P0 更早的点
  let cutA = an - 1; // 点下标 < cutA 的 a 点原样保留
  let p0x = aPts[(an - 1) * 2];
  let p0y = aPts[(an - 1) * 2 + 1];
  {
    let cx = jx;
    let cy = jy;
    let idx = an - 2;
    let remain = radius;
    let found = false;
    while (idx >= 0) {
      const px = aPts[idx * 2];
      const py = aPts[idx * 2 + 1];
      const d = Math.hypot(cx - px, cy - py);
      if (d >= remain && d > 1e-9) {
        const f = remain / d;
        p0x = cx + (px - cx) * f;
        p0y = cy + (py - cy) * f;
        cutA = idx + 1; // 保留 0..idx，再保留 P0
        found = true;
        break;
      }
      remain -= d;
      cx = px;
      cy = py;
      idx--;
    }
    if (!found) {
      cutA = 0;
      p0x = aPts[0];
      p0y = aPts[1];
    }
  }

  // 从节点沿 b 往前量 radius，得到出弯切点 P1，retain b 中 P1 之后的点
  let startB = bn; // b 中下标 >= startB 的点原样保留（不含）
  let p1x = bPts[0];
  let p1y = bPts[1];
  {
    let cx = jx;
    let cy = jy;
    let idx = 1;
    let remain = radius;
    let found = false;
    while (idx < bn) {
      const px = bPts[idx * 2];
      const py = bPts[idx * 2 + 1];
      const d = Math.hypot(px - cx, py - cy);
      if (d >= remain && d > 1e-9) {
        const f = remain / d;
        p1x = cx + (px - cx) * f;
        p1y = cy + (py - cy) * f;
        startB = idx; // 从 idx 起（含）原样保留
        found = true;
        break;
      }
      remain -= d;
      cx = px;
      cy = py;
      idx++;
    }
    if (!found) {
      startB = bn;
      p1x = bPts[(bn - 1) * 2];
      p1y = bPts[(bn - 1) * 2 + 1];
    }
  }

  // 拼装：a[0..cutA-1] + P0 + 二次贝塞尔(P0, 节点, P1) + P1 + b[startB..]
  const filletSamples = 12;
  const out: number[] = [];
  for (let i = 0; i < cutA; i++) out.push(aPts[i * 2], aPts[i * 2 + 1]);
  out.push(p0x, p0y);
  for (let k = 1; k < filletSamples; k++) {
    const t = k / filletSamples;
    const u = 1 - t;
    out.push(
      u * u * p0x + 2 * u * t * jx + t * t * p1x,
      u * u * p0y + 2 * u * t * jy + t * t * p1y
    );
  }
  out.push(p1x, p1y);
  for (let i = startB; i < bn; i++) out.push(bPts[i * 2], bPts[i * 2 + 1]);
  return Float64Array.from(out);
}

function freeTravelForward(geom: TileRoadGeom, entryDir: CarDirection | undefined, exitDir: CarDirection): boolean | null {
  if (entryDir) {
    // 进格方向与出格方向都要和格内折线一致（交叉口一格多边时用来区分走的是哪条边）
    if (geom.inDir === entryDir && geom.outDir === exitDir) return true;
    if (OPPOSITE_DIR[geom.outDir as CarDirection] === entryDir && OPPOSITE_DIR[geom.inDir as CarDirection] === exitDir) return false;
    return null;
  }
  if (geom.outDir === exitDir) return true;
  if (geom.inDir === OPPOSITE_DIR[exitDir]) return false;
  return null;
}

/**
 * 解析车辆当前格的行进路径：
 *  - 当前格是自由格 → 格内曲线（可带出格收尾点）
 *  - 当前格是普通格且下一格是方向对齐的自由格 → [格心 → 自由格入口]
 *  - 其它 → null（沿用网格直线逻辑）
 */
export function resolveFreeRoadTraversal(
  roadNet: RoadNet | undefined | null,
  grid: Tile[][] | undefined | null,
  tileX: number,
  tileY: number,
  entryDir: CarDirection | undefined,
  exitDir: CarDirection
): TileTraversal | null {
  if (!roadNet || !grid) return null;
  const gridSize = grid.length;
  const tile = grid[tileY]?.[tileX];
  if (!tile) return null;

  const step = CAR_STEP[exitDir];
  const nx = tileX + step.dx;
  const ny = tileY + step.dy;
  const nextTile = nx >= 0 && ny >= 0 && nx < gridSize && ny < gridSize ? grid[ny]?.[nx] : undefined;
  const nextGeoms = nextTile?.roadEdgeId ? travelGeoms(roadNet, grid, nx, ny) : [];
  // 下一格的进格边界点：按进格方向找真正「边界 → 格内」的那一段（交叉口一格多边时不会误取格心端点）
  const nv = nextGeoms.length ? findEntryVariant(nextGeoms, exitDir, nextTile?.roadEdgeId, nx, ny) : null;
  const nextEntry = nv ? { x: nv.startX, y: nv.startY } : null;

  if (tile.roadEdgeId) {
    const geoms = travelGeoms(roadNet, grid, tileX, tileY);
    let info: TilePathInfo | null = null;
    const inVar = entryDir ? findEntryVariant(geoms, entryDir, tile.roadEdgeId, tileX, tileY) : null;
    let kind = inVar?.geom.kind;
    if (inVar) {
      if (inVar.exitDir === exitDir) {
        // 沿所在边继续（直行 / 顺弯）：路口格里继续把「路口节点 → 出格边界」的出格段也拼上，曲线路口也顺滑
        const cont = findTurnOutVariant(geoms, inVar, exitDir, tile.roadEdgeId);
        info = cont ? getTurnPathInfo(inVar, cont) : getFreeBasePath(inVar.geom, inVar.forward);
      } else {
        // 路口转向：进格段（→ 路口节点）+ 出格段（路口节点 → 出格边界）
        const outVar = findTurnOutVariant(geoms, inVar, exitDir, tile.roadEdgeId);
        if (outVar) info = getTurnPathInfo(inVar, outVar);
      }
    } else if (!entryDir) {
      // 没记录进格方向（旧存档 / 兜底）：沿用按 (entryDir, exitDir) 精确匹配的旧逻辑
      let geom: TileRoadGeom | undefined;
      let forward: boolean | null = null;
      for (const g of geoms) {
        const f = freeTravelForward(g, undefined, exitDir);
        if (f === null) continue;
        if (g.edgeId === tile.roadEdgeId) {
          geom = g;
          forward = f;
          break;
        }
        if (!geom) {
          geom = g;
          forward = f;
        }
      }
      if (geom && forward !== null) {
        kind = geom.kind;
        info = getFreeBasePath(geom, forward);
      }
    }
    if (!info) return null;
    // 出格收尾点：下一格同属自由路时对齐其进格边界点，否则对齐格心
    const tail = nextEntry ?? { x: nx, y: ny };
    const last = info.pts.length - 2;
    const tailLen = Math.hypot(tail.x - info.pts[last], tail.y - info.pts[last + 1]);
    if (tailLen > 1e-6) {
      return { kind, info, tail, tailLen, len: info.len + tailLen };
    }
    // 正好穿过格角的过渡格没有长度，取下一格的切向，避免车头在这里闪到 x 轴。
    const len = info.len;
    if (len <= 1e-9 && nv) info = getFreeBasePath(nv.geom, nv.forward);
    return { kind, info, tail: null, tailLen: 0, len };
  }

  if (nextEntry) {
    const info = makePathInfo(new Float64Array([tileX, tileY, nextEntry.x, nextEntry.y]));
    if (info.len <= 1e-6) return null;
    return { kind: nv?.geom.kind, info, tail: null, tailLen: 0, len: info.len };
  }

  return null;
}

/** 固定路线的行人和应急车辆直接由前一路径格求入射方向。 */
export function resolveRouteTraversal(
  net: RoadNet | undefined,
  grid: Tile[][],
  traveler: { tileX: number; tileY: number; path: { x: number; y: number }[]; pathIndex: number; direction: CarDirection }
): TileTraversal | null {
  if (!net) return null;
  const { tileX, tileY, path, pathIndex, direction } = traveler;
  const prev = path[pathIndex - 1];
  const entry = prev && getDirectionToTile(prev.x, prev.y, tileX, tileY);
  return resolveFreeRoadTraversal(net, grid, tileX, tileY, entry ?? undefined, direction);
}

/** 极短的过渡格应立即通过，越界部分按世界距离带入下一格，避免放大后跳过数格。 */
export function advanceRoadProgress(progress: number, distance: number, traversal: TileTraversal | null): number {
  if (!traversal || distance <= 0) return progress + distance;
  const remaining = (1 - progress) * traversal.len;
  return distance >= remaining ? 1 + distance - remaining : progress + distance / traversal.len;
}

export interface TraversalWorldPose {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

function samplePathInfo(info: TilePathInfo, s: number): TraversalWorldPose {
  const pts = info.pts;
  const cum = info.cum;
  const n = pts.length / 2;
  if (n <= 1 || info.len <= 1e-9) {
    return { x: pts[0] ?? 0, y: pts[1] ?? 0, tx: 1, ty: 0 };
  }
  const target = Math.min(Math.max(s, 0), info.len);
  let i = 1;
  while (i < n - 1 && cum[i] < target) i++;
  const s0 = cum[i - 1];
  const s1 = cum[i];
  const segLen = s1 - s0;
  const t = segLen > 1e-9 ? (target - s0) / segLen : 0;
  const ax = pts[(i - 1) * 2];
  const ay = pts[(i - 1) * 2 + 1];
  const bx = pts[i * 2];
  const by = pts[i * 2 + 1];
  let tx = bx - ax;
  let ty = by - ay;
  let tl = Math.hypot(tx, ty);
  if (tl <= 1e-9) {
    // 退化零长度段：向后/向前找最近的非零分段取切向
    let found = false;
    for (let j = i + 1; j < n && !found; j++) {
      const dx = pts[j * 2] - pts[(j - 1) * 2];
      const dy = pts[j * 2 + 1] - pts[(j - 1) * 2 + 1];
      const l = Math.hypot(dx, dy);
      if (l > 1e-9) { tx = dx / l; ty = dy / l; found = true; }
    }
    for (let j = i - 1; j >= 1 && !found; j--) {
      const dx = pts[j * 2] - pts[(j - 1) * 2];
      const dy = pts[j * 2 + 1] - pts[(j - 1) * 2 + 1];
      const l = Math.hypot(dx, dy);
      if (l > 1e-9) { tx = dx / l; ty = dy / l; found = true; }
    }
    if (!found) { tx = 1; ty = 0; }
  } else {
    tx /= tl;
    ty /= tl;
  }
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, tx, ty };
}

/** 按 progress(0..1) 采样路径（世界格心坐标 + 单位切向） */
export function sampleTraversalWorld(trav: TileTraversal, progress: number): TraversalWorldPose {
  const p = Math.min(Math.max(progress, 0), 1);
  const info = trav.info;
  const target = p * trav.len;
  if (!trav.tail || (info.len > 1e-9 && target <= info.len)) {
    return samplePathInfo(info, Math.min(target, info.len));
  }
  const last = info.pts.length - 2;
  const ax = info.pts[last];
  const ay = info.pts[last + 1];
  const dx = trav.tail.x - ax;
  const dy = trav.tail.y - ay;
  const d = trav.tailLen > 1e-9 ? trav.tailLen : 1;
  const t = Math.min(Math.max((target - info.len) / d, 0), 1);
  return { x: ax + dx * t, y: ay + dy * t, tx: dx / d, ty: dy / d };
}
