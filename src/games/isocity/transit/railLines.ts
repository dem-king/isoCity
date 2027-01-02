import { stationOwner,parcels } from '../types/sports';
/**
 * IsoCity 轨道交通线路规划（普铁 / 高铁 / 地铁）
 *
 * 把"有轨道的站点"组织成可按站序循环运行的线路：
 *  - 普速铁路：rail_station 站通过普速轨道连通 → 普铁线路（客货混跑）
 *  - 高速铁路：grand_rail_terminal 站通过高铁轨道连通 → 高铁线路
 *  - 地铁：subway_station 站通过 hasSubway 地下管网连通 → 地铁线路
 *
 * 线路 path 是一条「首尾相接的循环路径」：
 *  - loop=true：真正的环线，单向绕圈；
 *  - loop=false：往返线，path 自身包含去程 + 回程，走到终点站后原路折返。
 * 列车沿 path 的循环下标运行，到 stops[].pathIndex 对应的站区停靠，无需再判断折返。
 */

import type { Tile } from '@/types/game';
import {
  isRailTile,
  isRailStationTile,
  findPathOnRails,
  type RailNetwork,
} from '@/components/game/railSystem';

export type RailLineKind = 'rail' | 'high_speed' | 'metro';

export interface RailLineStop {
  /** 站房左上角地块（与 cityIndex 中站点 CitySite 的 x/y 一致） */
  stationX: number;
  stationY: number;
  /** 在 line.path 中的停靠下标 */
  pathIndex: number;
  /** 终点折返站（停站时间更长） */
  terminal: boolean;
}

export interface RailLine {
  id: number;
  kind: RailLineKind;
  name: string;
  color: string;
  loop: boolean;
  /** 循环路径（相邻格四邻相接，末格与首格也相邻） */
  path: Array<{ x: number; y: number }>;
  stops: RailLineStop[];
  /** 一圈经过的格数（= path.length） */
  length: number;
}

export interface RailPlan {
  lines: RailLine[];
  /** 线路拓扑签名：变化时才需要重建在线列车 */
  signature: string;
}

const NETWORK_BY_KIND: Record<RailLineKind, RailNetwork> = {
  rail: 'standard',
  high_speed: 'high_speed',
  metro: 'standard', // 地铁不走地面 railSystem，单独用 hasSubway 管网
};

const STATION_TYPE_BY_KIND: Record<'rail' | 'high_speed', string> = {
  rail: 'rail_station',
  high_speed: 'grand_rail_terminal',
};

const ID_BASE: Record<RailLineKind, number> = { rail: 100, high_speed: 200, metro: 300 };
const NAME_PREFIX: Record<RailLineKind, string> = { rail: '铁路', high_speed: '高铁', metro: '地铁' };
const LINE_COLORS: Record<RailLineKind, string[]> = {
  rail: ['#b45309', '#7c3aed', '#0f766e', '#9f1239'],
  high_speed: ['#1d5fbf', '#c0392b', '#0f7b6c', '#6b46c1'],
  metro: ['#0ea5e9', '#16a34a', '#f97316', '#db2777'],
};

/**
 * 站点归属判定：给定地块返回它属于哪座站的左上角 origin（不是站区格返回 null）。
 * 普铁/高铁：地面站（左上角为建筑，其余为占位格）或 1 格高架站。
 * 地铁：subway_station 建筑（1×1）。
 */
export function stationOriginAt(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  kind: RailLineKind
): { x: number; y: number } | null {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return null;
  const tile = grid[y]?.[x];
  if (!tile?.building) return null;

  if (kind === 'metro') {
    return tile.building.type === 'subway_station' ? { x, y } : null;
  }

  const stationType = STATION_TYPE_BY_KIND[kind];
  const network = NETWORK_BY_KIND[kind];

  // 高架车站：单格 elevated.type === 'station'，按 railGrade 区分普铁/高铁网
  const e = tile.elevated;
  if (e?.type === 'station') {
    const gradeOk = network === 'high_speed' ? e.railGrade === 'high_speed' : e.railGrade !== 'high_speed';
    return gradeOk ? { x, y } : null;
  }

  return stationOwner(grid,x,y,stationType==='rail_station'?'rail_station':'grand_rail_terminal');
}

/** 该地块是否属于对应制式的可通行线路网络 */
export function isRailLineTile(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  kind: RailLineKind
): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  const tile = grid[y]?.[x];
  if (!tile) return false;
  if (kind === 'metro') {
    return tile.hasSubway === true || tile.building?.type === 'subway_station';
  }
  const network = NETWORK_BY_KIND[kind];
  return isRailTile(grid, gridSize, x, y, network) || isRailStationTile(grid, gridSize, x, y, network);
}

/** 地铁地下管网 BFS（hasSubway 格 + 地铁站格 四邻连通） */
function findMetroPath(
  grid: Tile[][],
  gridSize: number,
  sx: number,
  sy: number,
  tx: number,
  ty: number
): Array<{ x: number; y: number }> | null {
  if (!isRailLineTile(grid, gridSize, sx, sy, 'metro')) return null;
  if (!isRailLineTile(grid, gridSize, tx, ty, 'metro')) return null;
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];

  const total = gridSize * gridSize;
  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const queue: number[] = [];
  const start = sy * gridSize + sx;
  const goal = ty * gridSize + tx;
  visited[start] = 1;
  queue.push(start);

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  let head = 0;
  let found = false;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === goal) {
      found = true;
      break;
    }
    const cx = cur % gridSize;
    const cy = (cur - cx) / gridSize;
    for (let i = 0; i < 4; i++) {
      const nx = cx + dirs[i][0];
      const ny = cy + dirs[i][1];
      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
      const ni = ny * gridSize + nx;
      if (visited[ni]) continue;
      if (!isRailLineTile(grid, gridSize, nx, ny, 'metro')) continue;
      visited[ni] = 1;
      parent[ni] = cur;
      queue.push(ni);
    }
  }
  if (!found) return null;

  const path: Array<{ x: number; y: number }> = [];
  let cur = goal;
  while (cur !== -1) {
    const cx = cur % gridSize;
    path.push({ x: cx, y: (cur - cx) / gridSize });
    if (cur === start) break;
    cur = parent[cur];
  }
  path.reverse();
  return path;
}

function pathBetween(
  grid: Tile[][],
  gridSize: number,
  from: { x: number; y: number },
  to: { x: number; y: number },
  kind: RailLineKind
): Array<{ x: number; y: number }> | null {
  if (kind === 'metro') return findMetroPath(grid, gridSize, from.x, from.y, to.x, to.y);
  return findPathOnRails(grid, gridSize, from.x, from.y, to.x, to.y, NETWORK_BY_KIND[kind]);
}

function collectStations(grid: Tile[][], gridSize: number, kind: RailLineKind): Array<{ x: number; y: number; key: string }> {
  const stations: Array<{ x: number; y: number; key: string }> = [];
  const seen = new Set<string>();
  for (let y = 0; y < gridSize; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < gridSize; x++) {
      const tile = row[x];
      if (!tile?.building) continue;
      if (kind === 'metro') {
        if (tile.building.type === 'subway_station' && !seen.has(`${x},${y}`)) {
          seen.add(`${x},${y}`);
          stations.push({ x, y, key: `${x},${y}` });
        }
        continue;
      }
      const stationType = STATION_TYPE_BY_KIND[kind];
      const network = NETWORK_BY_KIND[kind];
      let isStation = tile.building.type === stationType;
      const e = tile.elevated;
      if (!isStation && e?.type === 'station') {
        isStation = network === 'high_speed' ? e.railGrade === 'high_speed' : e.railGrade !== 'high_speed';
      }
      if (isStation && !seen.has(`${x},${y}`)) {
        seen.add(`${x},${y}`);
        stations.push({ x, y, key: `${x},${y}` });
      }
    }
  }
  return stations;
}

/** 对所有站点做网络连通分量划分（只用可通行地块做 BFS，不依赖寻路算法） */
function connectedComponents(
  grid: Tile[][],
  gridSize: number,
  kind: RailLineKind,
  stations: Array<{ x: number; y: number; key: string }>
): number[][] {
  if (stations.length === 0) return [];
  const byKey = new Map<string, number>();
  stations.forEach((s, i) => byKey.set(s.key, i));

  const total = gridSize * gridSize;
  const visited = new Uint8Array(total);
  const groups: number[][] = [];
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (let si = 0; si < stations.length; si++) {
    const s = stations[si];
    const start = s.y * gridSize + s.x;
    if (visited[start]) continue;
    const comp: number[] = [si];
    visited[start] = 1;
    const queue: number[] = [start];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const cx = cur % gridSize;
      const cy = (cur - cx) / gridSize;
      for (let d = 0; d < 4; d++) {
        const nx = cx + dirs[d][0];
        const ny = cy + dirs[d][1];
        if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
        const ni = ny * gridSize + nx;
        if (visited[ni]) continue;
        if (!isRailLineTile(grid, gridSize, nx, ny, kind)) continue;
        visited[ni] = 1;
        queue.push(ni);
        const o = stationOriginAt(grid, gridSize, nx, ny, kind);
        if (o) {
          const idx = byKey.get(`${o.x},${o.y}`);
          if (idx !== undefined && !comp.includes(idx)) comp.push(idx);
        }
      }
    }
    groups.push(comp);
  }
  return groups;
}

function concatPaths(legs: Array<Array<{ x: number; y: number }>>): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (const leg of legs) {
    if (out.length === 0) {
      for (const p of leg) out.push(p);
    } else {
      for (let i = 1; i < leg.length; i++) out.push(leg[i]);
    }
  }
  return out;
}

/**
 * 按循环路径扫描站区「连续段」（同属一座站的连续格为一 run），每个 run 记一次停靠：
 *  - 若 run 内存在折返点（上一格与下一格是同一格，即行进到此原路返回）→ 停靠点取折返点、terminal=true；
 *  - 否则取 run 的进入格，terminal=false。
 * 没有站点的格跳过。结果按 pathIndex 升序。
 */
function buildStops(
  route: Array<{ x: number; y: number }>,
  grid: Tile[][],
  gridSize: number,
  kind: RailLineKind
): RailLineStop[] {
  const L = route.length;
  const origins = route.map((p) => stationOriginAt(grid, gridSize, p.x, p.y, kind));
  const sameOrigin = (
    a: { x: number; y: number } | null,
    b: { x: number; y: number } | null
  ): boolean => !!a && !!b && a.x === b.x && a.y === b.y;

  // 从某个 run 边界（当前格与前格不属同一站区）开始环形扫描
  let start = 0;
  for (let k = 0; k < L; k++) {
    if (!sameOrigin(origins[k], origins[(k - 1 + L) % L])) {
      start = k;
      break;
    }
  }

  const stops: RailLineStop[] = [];
  let scanned = 0;
  let idx = start;
  let guard = 0;
  while (scanned < L && guard++ < L + 2) {
    const o = origins[idx];
    if (!o) {
      idx = (idx + 1) % L;
      scanned++;
      continue;
    }
    const run: number[] = [];
    let j = idx;
    while (run.length < L && sameOrigin(origins[j], o)) {
      run.push(j);
      j = (j + 1) % L;
    }
    if (run.length >= L) break; // 整圈都在同一站区（异常线路）
    let stopIndex = run[Math.floor(run.length/2)];
    let terminal = false;
    for (const k of run) {
      const prev = route[(k - 1 + L) % L];
      const next = route[(k + 1) % L];
      if (prev.x === next.x && prev.y === next.y) {
        stopIndex = k;
        terminal = true;
        break;
      }
    }
    stops.push({ stationX: o.x, stationY: o.y, pathIndex: stopIndex, terminal });
    scanned += run.length;
    idx = j;
  }
  stops.sort((a, b) => a.pathIndex - b.pathIndex);
  return stops;
}

/**
 * 单站线路（线路上只有 1 座站）：从该站沿网络走到最远的可达尽头再原路折返，
 * 形如「单站往返支线」——列车在站台停靠后驶向尽头、折返、回站。
 */
function findSingleStationRoute(
  grid: Tile[][],
  gridSize: number,
  station: { x: number; y: number },
  kind: RailLineKind
): Array<{ x: number; y: number }> | null {
  const total = gridSize * gridSize;
  const dist = new Int32Array(total).fill(-1);
  const parent = new Int32Array(total).fill(-1);
  const start = station.y * gridSize + station.x;
  dist[start] = 0;
  const queue: number[] = [start];
  let head = 0;
  let far = -1;
  let farDist = 0;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % gridSize;
    const cy = (cur - cx) / gridSize;
    for (let d = 0; d < 4; d++) {
      const nx = cx + dirs[d][0];
      const ny = cy + dirs[d][1];
      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
      const ni = ny * gridSize + nx;
      if (dist[ni] !== -1) continue;
      if (!isRailLineTile(grid, gridSize, nx, ny, kind)) continue;
      dist[ni] = dist[cur] + 1;
      parent[ni] = cur;
      queue.push(ni);
      // 最远点不能仍在站区内（避免在站台占地里打转）
      const o = stationOriginAt(grid, gridSize, nx, ny, kind);
      const inStation = !!o && o.x === station.x && o.y === station.y;
      if (!inStation && dist[ni] > farDist) {
        farDist = dist[ni];
        far = ni;
      }
    }
  }
  if (far < 0 || farDist < 1) return null;

  const path: Array<{ x: number; y: number }> = [];
  let cur = far;
  while (cur !== -1) {
    const cx = cur % gridSize;
    path.push({ x: cx, y: (cur - cx) / gridSize });
    if (cur === start) break;
    cur = parent[cur];
  }
  path.reverse();
  return path;
}

function planLinesForKind(grid: Tile[][], gridSize: number, kind: RailLineKind): RailLine[] {
  const stations = collectStations(grid, gridSize, kind);
  if (stations.length === 0) return [];

  const groups = connectedComponents(grid, gridSize, kind, stations);
  const lines: RailLine[] = [];
  let seq = 0;

  for (const group of groups) {
    let route: Array<{ x: number; y: number }> | null = null;
    let loop = false;

    if (group.length === 1) {
      // 单站往返支线：从站台驶向最远尽头再原路折返
      const station = stations[group[0]];
      const branch = findSingleStationRoute(grid, gridSize, station, kind);
      if (!branch || branch.length < 2) continue;
      route = [...branch, ...branch.slice(1, -1).reverse()];
    } else {
      // 最近邻排序：从扫描序第一座站出发，每次走近路能到的下一座站
      const remaining = new Set<number>(group);
      const firstIdx = group[0];
      remaining.delete(firstIdx);
      const order: number[] = [firstIdx];
      const legs: Array<Array<{ x: number; y: number }>> = [];
      let curIdx = firstIdx;
      let ok = true;
      while (remaining.size > 0) {
        let bestIdx = -1;
        let bestPath: Array<{ x: number; y: number }> | null = null;
        for (const cand of remaining) {
          const p = pathBetween(grid, gridSize, stations[curIdx], stations[cand], kind);
          if (!p || p.length < 2) continue;
          if (!bestPath || p.length < bestPath.length) {
            bestPath = p;
            bestIdx = cand;
          }
        }
        if (bestIdx < 0 || !bestPath) {
          ok = false;
          break;
        }
        legs.push(bestPath);
        order.push(bestIdx);
        remaining.delete(bestIdx);
        curIdx = bestIdx;
      }
      if (!ok || legs.length === 0) continue;

      const openPath = concatPaths(legs);
      if (openPath.length < 2) continue;
      const openLen = openPath.length - 1;

      // 环线判定：末站回到首站存在一条明显更短的"闭合弧"，且整圈长度不超过开放路径太多
      let closePath: Array<{ x: number; y: number }> | null = pathBetween(
        grid,
        gridSize,
        stations[order[order.length - 1]],
        stations[order[0]],
        kind
      );
      if (closePath && closePath.length >= 2) {
        const closeLen = closePath.length - 1;
        const loopLen = openLen + closeLen;
        if (closeLen < openLen * 0.9 && loopLen <= openLen * 1.45) loop = true;
      }

      if (loop && closePath) {
        const closing = closePath.slice(1, -1);
        route = [...openPath, ...closing];
        if (route.length < 3) {
          loop = false;
          route = [...openPath, ...openPath.slice(1, -1).reverse()];
        }
      } else {
        route = [...openPath, ...openPath.slice(1, -1).reverse()];
      }
    }

    if (!route || route.length < 2) continue;
    if(kind!=='metro'&&!loop){
      // A through platform spans the complete straight. Align each turnback
      // with its middle and the approach track, not a corner of the parcel.
      const half=route.slice(0,route.length/2+1);
      for(const reverse of [false,true]){
        if(reverse) half.reverse();
        const origin=stationOriginAt(grid,gridSize,half[0].x,half[0].y,kind);
        if(origin){
          const type=grid[origin.y][origin.x].building.type;
          if(type==='rail_station'||type==='grand_rail_terminal'){
            const end=half.findIndex(p=>p.x<origin.x||p.x>=origin.x+parcels[type]||p.y<origin.y||p.y>=origin.y+2);
            if(end>0 && half[end].y>=origin.y && half[end].y<origin.y+2){
              const toward=half[end].x<origin.x?1:-1;
              const extension=Array.from({length:parcels[type]/2},(_,i)=>({
                x:half[end].x+toward*(parcels[type]/2-i),y:half[end].y
              }));
              half.splice(0,end,...extension);
            }
          }
        }
        if(reverse) half.reverse();
      }
      route=[...half,...half.slice(1,-1).reverse()];
    }
    const stops = buildStops(route, grid, gridSize, kind);
    if (stops.length < 1) continue;

    seq++;
    const colors = LINE_COLORS[kind];
    lines.push({
      id: ID_BASE[kind] + seq,
      kind,
      name: `${NAME_PREFIX[kind]}${seq}号线`,
      color: colors[(seq - 1) % colors.length],
      loop,
      path: route,
      stops,
      length: route.length,
    });
  }

  return lines;
}

export function railPlanSignature(lines: RailLine[]): string {
  return lines
    .map(
      (l) =>
        `${l.id}:${l.kind}:${l.loop ? 1 : 0}:${l.path.length}:${l.stops
          .map((s) => `${s.pathIndex}@${s.stationX},${s.stationY}${s.terminal ? 'T' : ''}`)
          .join(';')}:${l.path.map((p) => `${p.x}.${p.y}`).join(',')}`
    )
    .join('|');
}

/** 规划全部轨道线路（普铁、高铁、地铁） */
export function planRailLines(grid: Tile[][], gridSize: number): RailPlan {
  const lines: RailLine[] = [
    ...planLinesForKind(grid, gridSize, 'rail'),
    ...planLinesForKind(grid, gridSize, 'high_speed'),
    ...planLinesForKind(grid, gridSize, 'metro'),
  ];
  return { lines, signature: railPlanSignature(lines) };
}

/**
 * 一条线路的基础配车数：按一圈格数折算班次，再按时段需求系数（0.7~1.3）增减，
 * 早/晚高峰加车、深夜减车。
 */
export function railLineFleet(line: RailLine, demandFactor: number = 1): number {
  const tilesPerTrain = line.kind === 'high_speed' ? 42 : line.kind === 'metro' ? 28 : 24;
  const base = Math.max(1, Math.min(4, Math.round(line.length / tilesPerTrain)));
  const scaled = Math.round(base * demandFactor);
  return Math.max(1, Math.min(5, scaled));
}
