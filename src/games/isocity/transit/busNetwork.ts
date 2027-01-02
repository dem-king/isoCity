import { motorEntrance } from './frontage';
/**
 * IsoCity 公交线路规划（真实线路）
 *
 * 现实规则：
 *  - 公交总站（bus_terminal）是车场/首末站，必须紧邻可通车道路才发车；
 *  - 公交站牌（bus_stop）是沿途停靠站，必须紧邻可通车道路；
 *  - 每个总站会串联周边 2–6 个站牌，沿道路网生成一条闭合环线
 *    （总站 → 站牌 A → 站牌 B → … → 总站），公交车沿环线固定循环、到站必停。
 *
 * 规划只依赖地块布局，结果确定（同一张路网得到相同线路），方便每帧缓存复用。
 */

import type { Tile } from '@/types/game';
import { isCarRoadType, isRoadBridgeTrack } from '@/lib/roadTypes';
import { allowsRoadStep, hasRoadTravel } from '@/games/isocity/roadNet/travel';
import { isVehicleGateType } from '@/games/isocity/types/orientation';
import type { CarDirection } from '@/components/game/types';
import { allowsLaneMove, createLaneFlowLookup } from '@/components/game/trafficSystem';

export interface BusStopNode {
  /** 站牌（或总站）建筑左上角坐标 */
  x: number;
  y: number;
  /** 紧邻的可通车道路格（公交实际停靠位置） */
  roadX: number;
  roadY: number;
}

export interface BusLine {
  id: number;
  /** 线路名，如「1路」 */
  name: string;
  /** 线路识别色（车体/线路标记共用） */
  color: string;
  /** 车场（公交总站）左上角坐标 */
  depot: { x: number; y: number };
  /** 车场出入口道路格 */
  depotRoad: { x: number; y: number };
  /** 沿途站牌（按停靠顺序） */
  stops: BusStopNode[];
  /**
   * 闭合环线路径：path[0] 与 path[path.length - 1] 都是车场出入口道路格，
   * 相邻元素四邻相接。公交车到达终点后从下标 0 继续循环。
   */
  path: { x: number; y: number }[];
  /** 每个站牌在 path 中的停靠下标（升序，不含首尾车场） */
  stopPathIndices: number[];
  /** 环线长度（格） */
  length: number;
  /**
   * 对向环线路径（车场 → 末站 → … → 首站 → 车场），同样首尾为车场出入口道路格。
   * 双向对开时反向车沿此路径行驶；若反向路段受单行道限制无法拼接则缺省（只开单向）。
   */
  reversePath?: { x: number; y: number }[];
  /** 对向环线上每个站牌的停靠下标（与 stops 原顺序一一对应） */
  reverseStopPathIndices?: number[];
}

export interface TransitPlanConfig {
  /** 单条线路最多串联站牌数 */
  maxStopsPerLine: number;
  /** 最多线路数 */
  maxLines: number;
  /** 单条线路最长（格），超过则裁剪远端站牌 */
  maxLineLength: number;
}

export const DEFAULT_TRANSIT_PLAN_CONFIG: TransitPlanConfig = {
  maxStopsPerLine: 6,
  maxLines: 10,
  maxLineLength: 420,
};

export const BUS_LINE_COLORS = [
  '#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed',
  '#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5',
];

export const BUS_LINE_NAMES = ['1路', '2路', '3路', '4路', '5路', '6路', '7路', '8路', '9路', '10路'];

/** 可通行公交/小汽车的地块：机动车道、公路桥、车行大门 */
export function isBusRoadTile(grid: Tile[][], gridSize: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  const b = grid[y]?.[x]?.building;
  if (!b) return false;
  if (b.type === 'bridge') return isRoadBridgeTrack(b.bridgeTrackType);
  if (isVehicleGateType(b.type)) return true;
  return isCarRoadType(b.type) || hasRoadTravel(grid[y][x], 'motor');
}

/**
 * 查找紧邻建筑占地的可通车道路格（按固定顺序，结果确定）。
 * 找不到时返回 null。
 */
export function findRoadAccess(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  width: number = 1,
  height: number = 1,
  radius: number = 1
): { x: number; y: number } | null {
  for (let r = 1; r <= radius; r++) {
    // 沿占地外扩 r 格的矩形环扫描
    for (let gy = y - r; gy <= y + height - 1 + r; gy++) {
      for (let gx = x - r; gx <= x + width - 1 + r; gx++) {
        // 只取环上的格子（不在内圈矩形内）
        const insideInner = gx >= x - r + 1 && gx <= x + width - 1 + r - 1 && gy >= y - r + 1 && gy <= y + height - 1 + r - 1;
        if (insideInner || grid[gy]?.[gx]?.terrainSpan) continue;
        if (isBusRoadTile(grid, gridSize, gx, gy)) return { x: gx, y: gy };
      }
    }
  }
  return null;
}

/** 收集所有可运营的公交总站（车场）及其出入口 */
export function collectBusDepots(grid: Tile[][], gridSize: number): BusStopNode[] {
  const depots: BusStopNode[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (grid[y]?.[x]?.building.type !== 'bus_terminal') continue;
      const access = motorEntrance(grid, x, y, 2) ?? findRoadAccess(grid, gridSize, x, y, 2, 2, 2);
      if (!access) continue;
      depots.push({ x, y, roadX: access.x, roadY: access.y });
    }
  }
  return depots;
}

/** 收集所有可运营的公交站牌及其停靠道路格 */
export function collectBusStops(grid: Tile[][], gridSize: number): BusStopNode[] {
  const stops: BusStopNode[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (grid[y]?.[x]?.building.type !== 'bus_stop') continue;
      const access = findRoadAccess(grid, gridSize, x, y, 1, 1, 1);
      if (!access) continue;
      stops.push({ x, y, roadX: access.x, roadY: access.y });
    }
  }
  return stops;
}

/** 路网 BFS：返回从 (sx,sy) 到 (tx,ty) 的逐格路径（含首尾），不可达返回 null */
export function findRoadPath(
  grid: Tile[][],
  gridSize: number,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  maxVisited: number = 4096
): { x: number; y: number }[] | null {
  if (!isBusRoadTile(grid, gridSize, sx, sy) || !isBusRoadTile(grid, gridSize, tx, ty)) return null;
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];

  const total = gridSize * gridSize;
  const prev = new Int32Array(total).fill(-1);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(Math.min(total, maxVisited));
  let head = 0;
  let tail = 0;
  const startIdx = sy * gridSize + sx;
  const targetIdx = ty * gridSize + tx;
  queue[tail++] = startIdx;
  visited[startIdx] = 1;

  const DX = [-1, 1, 0, 0];
  const DY = [0, 0, -1, 1];
  const DIRS: CarDirection[] = ['north', 'south', 'east', 'west'];
  // 公交车也按路面箭头顺行：不逆行、只在路口格转弯 / 掉头
  const flowLookup = createLaneFlowLookup(grid, gridSize);
  let found = false;

  while (head < tail && tail < queue.length) {
    const cur = queue[head++];
    if (cur === targetIdx) {
      found = true;
      break;
    }
    const cx = cur % gridSize;
    const cy = (cur / gridSize) | 0;
    const fromFlow = flowLookup.at(cx, cy);
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
      const nIdx = ny * gridSize + nx;
      if (visited[nIdx]) continue;
      if (!isBusRoadTile(grid, gridSize, nx, ny)) continue;
      if (!allowsRoadStep(grid[cy][cx], grid[ny][nx], DIRS[d], 'motor', grid)) continue;
      if (!allowsLaneMove(fromFlow, DIRS[d], flowLookup.at(nx, ny))) continue;
      visited[nIdx] = 1;
      prev[nIdx] = cur;
      if (tail >= queue.length) continue;
      queue[tail++] = nIdx;
    }
  }

  if (!found) return null;

  const path: { x: number; y: number }[] = [];
  let cur = targetIdx;
  while (cur !== -1) {
    path.push({ x: cur % gridSize, y: (cur / gridSize) | 0 });
    if (cur === startIdx) break;
    cur = prev[cur];
  }
  path.reverse();
  return path[0]?.x === sx && path[0]?.y === sy ? path : null;
}

/** 从起点出发的路网 BFS 距离场（-1 表示不可达） */
function roadDistanceField(grid: Tile[][], gridSize: number, sx: number, sy: number): Int32Array {
  const total = gridSize * gridSize;
  const dist = new Int32Array(total).fill(-1);
  if (!isBusRoadTile(grid, gridSize, sx, sy)) return dist;
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const startIdx = sy * gridSize + sx;
  dist[startIdx] = 0;
  queue[tail++] = startIdx;
  const DX = [-1, 1, 0, 0];
  const DY = [0, 0, -1, 1];
  const DIRS: CarDirection[] = ['north', 'south', 'east', 'west'];
  const flowLookup = createLaneFlowLookup(grid, gridSize);

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % gridSize;
    const cy = (cur / gridSize) | 0;
    const nd = dist[cur] + 1;
    const fromFlow = flowLookup.at(cx, cy);
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
      const nIdx = ny * gridSize + nx;
      if (dist[nIdx] !== -1) continue;
      if (!isBusRoadTile(grid, gridSize, nx, ny)) continue;
      if (!allowsRoadStep(grid[cy][cx], grid[ny][nx], DIRS[d], 'motor', grid)) continue;
      if (!allowsLaneMove(fromFlow, DIRS[d], flowLookup.at(nx, ny))) continue;
      dist[nIdx] = nd;
      queue[tail++] = nIdx;
    }
  }
  return dist;
}

/**
 * 根据路网自动规划公交线路：
 *  - 每个公交总站按其可达站牌规划 1 条环线；
 *  - 先取最近站牌，再按最远点采样挑出分散的 2–6 个站牌；
 *  - 逐段 BFS 拼接闭合环路；若某站牌不可达或超长则裁剪。
 */
export function planBusLines(
  grid: Tile[][],
  gridSize: number,
  config: TransitPlanConfig = DEFAULT_TRANSIT_PLAN_CONFIG
): BusLine[] {
  const lines: BusLine[] = [];
  if (!grid || gridSize <= 0) return lines;

  const depots = collectBusDepots(grid, gridSize);
  const stops = collectBusStops(grid, gridSize);
  if (depots.length === 0 || stops.length < 2) return lines;

  let lineSeq = 0;
  for (const depot of depots) {
    if (lines.length >= config.maxLines) break;

    const dist = roadDistanceField(grid, gridSize, depot.roadX, depot.roadY);
    const reachable = stops.filter((s) => {
      const d = dist[s.roadY * gridSize + s.roadX];
      return d > 0;
    });
    if (reachable.length < 2) continue;

    // 最近站牌作为首个停靠站
    const byDist = [...reachable].sort((a, b) => {
      const da = dist[a.roadY * gridSize + a.roadX];
      const db = dist[b.roadY * gridSize + b.roadX];
      return da - db || a.y - b.y || a.x - b.x;
    });
    const selected: BusStopNode[] = [byDist[0]];
    const maxStops = Math.min(config.maxStopsPerLine, reachable.length);
    // 最远点采样：让线路覆盖不同方向的街区
    while (selected.length < maxStops) {
      let best: BusStopNode | null = null;
      let bestScore = -1;
      for (const cand of reachable) {
        if (selected.some((s) => s.x === cand.x && s.y === cand.y)) continue;
        let minSep = Infinity;
        for (const s of selected) {
          const sep = Math.abs(cand.x - s.x) + Math.abs(cand.y - s.y);
          if (sep < minSep) minSep = sep;
        }
        const depotDist = dist[cand.roadY * gridSize + cand.roadX];
        // 过远的站牌不给加分，避免线路拖太长
        const score = minSep >= 4 ? minSep - depotDist * 0.05 : minSep * 0.2;
        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      if (!best) break;
      selected.push(best);
    }

    // 逐站尝试拼接线路：某站无法接入时跳过该站，至少保留 2 个站牌
    let chosen: BusStopNode[] = [...selected];
    let path: { x: number; y: number }[] = [];
    let stopPathIndices: number[] = [];

    const buildLoop = (routeStops: BusStopNode[]): { path: { x: number; y: number }[]; indices: number[] } | null => {
      const legs: Array<{ leg: { x: number; y: number }[]; stopIdx: number | null }> = [];
      let cur = { x: depot.roadX, y: depot.roadY };
      let totalLen = 0;
      for (let i = 0; i < routeStops.length; i++) {
        const s = routeStops[i];
        const leg = findRoadPath(grid, gridSize, cur.x, cur.y, s.roadX, s.roadY);
        if (!leg) return null;
        totalLen += leg.length - 1;
        legs.push({ leg, stopIdx: i });
        cur = { x: s.roadX, y: s.roadY };
      }
      const backLeg = findRoadPath(grid, gridSize, cur.x, cur.y, depot.roadX, depot.roadY);
      if (!backLeg) return null;
      totalLen += backLeg.length - 1;
      if (totalLen > config.maxLineLength) return null;

      const full: { x: number; y: number }[] = [];
      const indices: number[] = [];
      for (const { leg, stopIdx } of legs) {
        for (let i = full.length === 0 ? 0 : 1; i < leg.length; i++) full.push(leg[i]);
        if (stopIdx !== null) indices.push(full.length - 1);
      }
      for (let i = 1; i < backLeg.length; i++) full.push(backLeg[i]);
      return { path: full, indices };
    };

    // 若整条线路超长/有站不可达，逐个剔除最远站牌重试
    let result = buildLoop(chosen);
    while (!result && chosen.length > 2) {
      chosen = chosen.slice(0, chosen.length - 1);
      result = buildLoop(chosen);
    }
    if (!result) continue;

    path = result.path;
    stopPathIndices = result.indices;
    if (path.length < 8 || stopPathIndices.length < 2) continue;

    // 对向环线：按站序倒序再拼一圈（沿路网箭头合法行驶），用于双向对开；拼不出则只开单向
    let reversePath: { x: number; y: number }[] | undefined;
    let reverseStopPathIndices: number[] | undefined;
    const revResult = buildLoop([...chosen].reverse());
    if (revResult && revResult.path.length >= 8 && revResult.indices.length === chosen.length) {
      reversePath = revResult.path;
      // 还原为与 stops 原顺序一一对应的下标
      reverseStopPathIndices = chosen.map((_, i) => revResult.indices[chosen.length - 1 - i]);
    }

    // 去掉与其它线路完全重复的站牌集合（同一批站只开一条线）
    const signature = chosen.map((s) => `${s.x},${s.y}`).sort().join('|');
    if (lines.some((l) => l.stops.map((s) => `${s.x},${s.y}`).sort().join('|') === signature)) continue;

    lines.push({
      id: lineSeq,
      name: BUS_LINE_NAMES[lineSeq % BUS_LINE_NAMES.length],
      color: BUS_LINE_COLORS[lineSeq % BUS_LINE_COLORS.length],
      depot: { x: depot.x, y: depot.y },
      depotRoad: { x: depot.roadX, y: depot.roadY },
      stops: chosen,
      path,
      stopPathIndices,
      length: path.length - 1,
      reversePath,
      reverseStopPathIndices,
    });
    lineSeq++;
  }

  return lines;
}

/**
 * 公交时段需求系数：早晚高峰加密班次，深夜减班（与轨道 trainDemandFactor 同一套作息）。
 * 配车数 = 基础配车 × 该系数（向上取整），用于 busFleetSizes。
 */
export function busDemandFactor(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if ((h >= 7 && h < 9) || (h >= 17 && h < 19)) return 1.3;
  if (h >= 22 || h < 5) return 0.6;
  if ((h >= 5 && h < 7) || (h >= 11 && h < 14)) return 0.9;
  return 1.0;
}

/**
 * 按线路长度分配配车数（与车辆系统实际投放一致）：
 * 每条线 1–4 辆（约每 22 格 1 辆，再乘以时段需求系数 demandFactor），并受全城车辆上限 maxBuses 约束。
 * 返回与 lines 同序的配车数数组。
 */
export function busFleetSizes(lines: BusLine[], maxBuses: number, demandFactor: number = 1): number[] {
  const sizes: number[] = [];
  let remaining = Math.max(0, maxBuses);
  const factor = Math.max(0.5, Math.min(1.5, demandFactor));
  for (const line of lines) {
    const base = Math.max(1, Math.min(3, Math.floor(line.length / 22) + 1));
    // 高峰四舍五入加密（1.3 倍 → 2 辆的线加到 3 辆），平峰/深夜减班
    const want = Math.max(1, Math.min(4, Math.round(base * factor)));
    const assign = Math.min(want, remaining);
    sizes.push(assign);
    remaining -= assign;
  }
  return sizes;
}

/** 城市是否已具备公交运营条件（至少能规划出 1 条由总站串联 2 个以上站牌的环线） */
export function hasBusService(grid: Tile[][], gridSize: number): boolean {
  return planBusLines(grid, gridSize).length > 0;
}

/** 线路签名：用于车辆系统判断线路是否发生变化，避免每次放建筑都重置公交 */
export function busLineSignature(lines: BusLine[]): string {
  return lines
    .map((l) => `${l.id}:${l.depotRoad.x},${l.depotRoad.y}:${l.length}:${l.reversePath?.length ?? 0}:${l.stopPathIndices.join(',')}:${(l.reverseStopPathIndices ?? []).join(',')}`)
    .join('|');
}
