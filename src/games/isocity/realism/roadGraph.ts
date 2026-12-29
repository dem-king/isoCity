/**
 * 沿路路权图（ISOCITY_REALISM_PLAN.md §3.2 / §3.3）
 *
 * - 车行图：机动车道 + 桥（高速公路可供小汽车通行）
 * - 应急/服务图：机动车道 + 匝道 + 桥，不含高速公路主路（消防/救护不跨高速）
 * - 边权 = 通行时间（分钟）= TICK_MINUTES / 当前速度(格/tick)
 * - 水域不可通行；桥梁把被水域隔断的两岸连起来
 */

import type { BuildingType } from '../types/buildings';
import type { Tile } from '../types/game';
import type { RoadSegmentState } from '../types/realism';
import { ROAD_TYPE_META, isCarRoadType, isRoadType } from '@/lib/roadTypes';
import { getGateAxis, isVehicleGateType } from '../types/orientation';
import { TICK_MINUTES } from '../config/realism';

export type RoadGraphMode = 'traffic' | 'service';

export const BRIDGE_FREE_SPEED = 10;
export const BRIDGE_CAPACITY = 20;

export interface RoadGraph {
  size: number;
  total: number;
  count: number;
  /** flat(y*size+x) -> 节点编号，-1 表示不可通行 */
  nodeOf: Int32Array;
  /** 节点编号 -> flat */
  flatOf: Int32Array;
  /** 自由流速度（含天气修正，格/tick） */
  freeSpeed: Float32Array;
  /** 通行能力（等效车辆/tick） */
  capacity: Float32Array;
  /** 当前用于寻路的速度（格/tick） */
  speed: Float32Array;
  /** 最大速度，用于 A* 启发式 */
  maxSpeed: number;
  /** 门道节点的通道轴向：0=普通路段，1=南北(x轴)，2=东西(y轴) */
  gateAxis: Int8Array;
  mode: RoadGraphMode;
}

export function roadTileKey(x: number, y: number): string {
  return `${x},${y}`;
}

function isDrivableType(type: BuildingType, mode: RoadGraphMode): boolean {
  if (type === 'bridge' || isVehicleGateType(type)) return true;
  if (!isCarRoadType(type)) return false;
  if (mode === 'service' && type === 'highway') return false;
  return true;
}

export function buildRoadGraph(
  grid: Tile[][],
  size: number,
  roadStates: Record<string, RoadSegmentState> | undefined,
  weatherSpeedFactor: number,
  mode: RoadGraphMode = 'traffic'
): RoadGraph {
  const total = size * size;
  const nodeOf = new Int32Array(total);
  nodeOf.fill(-1);
  const gateAxis = new Int8Array(total);
  const flatList: number[] = [];

  for (let y = 0; y < size; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < size; x++) {
      const tile = row[x];
      if (!tile) continue;
      if (isDrivableType(tile.building.type, mode)) {
        const flat = y * size + x;
        nodeOf[flat] = flatList.length;
        flatList.push(flat);
        if (isVehicleGateType(tile.building.type)) {
          gateAxis[flat] = getGateAxis(tile.building.orientation) === 'ns' ? 1 : 2;
        }
      }
    }
  }

  const count = flatList.length;
  const flatOf = new Int32Array(count);
  const freeSpeed = new Float32Array(count);
  const capacity = new Float32Array(count);
  const speed = new Float32Array(count);
  let maxSpeed = 0.5;

  for (let i = 0; i < count; i++) {
    const flat = flatList[i];
    flatOf[i] = flat;
    const x = flat % size;
    const y = (flat / size) | 0;
    const type = grid[y][x].building.type;
    let baseFree = BRIDGE_FREE_SPEED;
    let cap = BRIDGE_CAPACITY;
    if (isVehicleGateType(type)) {
      // 经过小区门道要减速（门禁/道闸）
      baseFree = 3.0;
      cap = 8;
    } else if (type !== 'bridge' && isCarRoadType(type) && isRoadType(type)) {
      const meta = ROAD_TYPE_META[type];
      baseFree = meta.freeSpeed;
      cap = meta.capacity;
    }
    const fFree = baseFree * weatherSpeedFactor;
    freeSpeed[i] = fFree;
    capacity[i] = cap;
    const state = roadStates?.[`${x},${y}`];
    let s = state && state.speed > 0 ? state.speed : fFree;
    // 防御：旧存档或异常值
    if (!Number.isFinite(s) || s <= 0) s = fFree;
    if (s > fFree) s = fFree;
    if (s < fFree * 0.15) s = fFree * 0.15;
    speed[i] = s;
    if (fFree > maxSpeed) maxSpeed = fFree;
  }

  return { size, total, count, nodeOf, flatOf, freeSpeed, capacity, speed, maxSpeed, gateAxis, mode };
}

/** 邻居遍历：把 4 个方向中可通行节点写入 out[0..k-1]，返回 k */
export function collectNeighbors(graph: RoadGraph, node: number, out: Int32Array): number {
  const flat = graph.flatOf[node];
  const size = graph.size;
  const x = flat % size;
  const y = (flat / size) | 0;
  let k = 0;
  const selfAxis = graph.gateAxis[flat];
  // 1=南北(x轴，flat±1)，2=东西(y轴，flat±size)，0=普通路段
  const allows = (gateAxis: number, alongX: boolean) =>
    gateAxis === 0 || (gateAxis === 1 ? alongX : !alongX);
  const tryAdd = (neighborFlat: number, alongX: boolean) => {
    const n = graph.nodeOf[neighborFlat];
    if (n >= 0 && allows(selfAxis, alongX) && allows(graph.gateAxis[neighborFlat], alongX)) {
      out[k++] = n;
    }
  };
  if (x > 0) tryAdd(flat - 1, true);
  if (x < size - 1) tryAdd(flat + 1, true);
  if (y > 0) tryAdd(flat - size, false);
  if (y < size - 1) tryAdd(flat + size, false);
  return k;
}

/** 找到离 (x,y) 最近的可通行路段节点（曼哈顿半径 maxRadius 内） */
export function nearestRoadNode(
  graph: RoadGraph,
  x: number,
  y: number,
  maxRadius: number = 8
): number {
  const size = graph.size;
  if (x < 0 || y < 0 || x >= size || y >= size) return -1;
  const direct = graph.nodeOf[y * size + x];
  if (direct >= 0) return direct;
  const maxR = Math.min(maxRadius, Math.max(size, 1));
  for (let r = 1; r <= maxR; r++) {
    for (let dx = -r; dx <= r; dx++) {
      const dy = r - Math.abs(dx);
      const xs = [x + dx];
      const ys = dy === 0 ? [y] : [y - dy, y + dy];
      for (const yy of ys) {
        if (yy < 0 || yy >= size) continue;
        for (const xx of xs) {
          if (xx < 0 || xx >= size) continue;
          const n = graph.nodeOf[yy * size + xx];
          if (n >= 0) return n;
        }
      }
    }
  }
  return -1;
}

export function tileMinutesAt(graph: RoadGraph, node: number): number {
  const s = graph.speed[node] > 0.1 ? graph.speed[node] : graph.freeSpeed[node];
  return TICK_MINUTES / Math.max(0.1, s);
}

class MinHeap {
  private nodes: number[] = [];
  private keys: number[] = [];
  get size(): number {
    return this.nodes.length;
  }
  push(node: number, key: number): void {
    const nodes = this.nodes;
    const keys = this.keys;
    let i = nodes.length;
    nodes.push(node);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= keys[i]) break;
      const tn = nodes[p];
      nodes[p] = nodes[i];
      nodes[i] = tn;
      const tk = keys[p];
      keys[p] = keys[i];
      keys[i] = tk;
      i = p;
    }
  }
  /** 支持重复入堆的懒删除：返回 key 最小的节点 */
  pop(): number {
    const nodes = this.nodes;
    const keys = this.keys;
    const top = nodes[0];
    const lastNode = nodes.pop() as number;
    const lastKey = keys.pop() as number;
    if (nodes.length > 0) {
      nodes[0] = lastNode;
      keys[0] = lastKey;
      let i = 0;
      const n = nodes.length;
      for (;;) {
        let smallest = i;
        const l = i * 2 + 1;
        const r = l + 1;
        if (l < n && keys[l] < keys[smallest]) smallest = l;
        if (r < n && keys[r] < keys[smallest]) smallest = r;
        if (smallest === i) break;
        const tn = nodes[i];
        nodes[i] = nodes[smallest];
        nodes[smallest] = tn;
        const tk = keys[i];
        keys[i] = keys[smallest];
        keys[smallest] = tk;
        i = smallest;
      }
    }
    return top;
  }
  clear(): void {
    this.nodes.length = 0;
    this.keys.length = 0;
  }
}

// A* 复用的数组（非递归、单线程使用）
let astarCapacity = 0;
let astarG: Float32Array = new Float32Array(0);
let astarStamp: Uint32Array = new Uint32Array(0);
let astarClosed: Uint32Array = new Uint32Array(0);
let astarParent: Int32Array = new Int32Array(0);
let astarStampCur = 0;
const astarHeap = new MinHeap();

function ensureAstar(total: number): void {
  if (astarCapacity < total) {
    astarCapacity = total;
    astarG = new Float32Array(total);
    astarStamp = new Uint32Array(total);
    astarClosed = new Uint32Array(total);
    astarParent = new Int32Array(total);
    astarStampCur = 0;
  }
}

export interface PathResult {
  /** 节点编号序列（含起终点） */
  path: number[];
  /** 通行时间（分钟） */
  cost: number;
}

/**
 * A* 最短路（成本为通行分钟数，随路段拥堵变化）。
 * 返回节点序列；不可达返回 null。
 */
export function findRoadPath(graph: RoadGraph, startNode: number, goalNode: number): PathResult | null {
  if (startNode < 0 || goalNode < 0 || startNode >= graph.count || goalNode >= graph.count) return null;
  if (startNode === goalNode) return { path: [startNode], cost: 0 };

  const total = graph.total;
  ensureAstar(total);
  astarStampCur++;
  if (astarStampCur >= 0xfffffffe) {
    astarStamp.fill(0);
    astarClosed.fill(0);
    astarStampCur = 1;
  }
  const stamp = astarStampCur;
  const size = graph.size;

  const goalFlat = graph.flatOf[goalNode];
  const gx = goalFlat % size;
  const gy = (goalFlat / size) | 0;
  const minMinutes = TICK_MINUTES / Math.max(0.5, graph.maxSpeed);
  const heuristic = (node: number): number => {
    const f = graph.flatOf[node];
    const dx = Math.abs((f % size) - gx);
    const dy = Math.abs(((f / size) | 0) - gy);
    return (dx + dy) * minMinutes;
  };

  astarHeap.clear();
  astarG[startNode] = 0;
  astarStamp[startNode] = stamp;
  astarParent[startNode] = -1;
  astarHeap.push(startNode, heuristic(startNode));
  const nb = NB_SCRATCH;
  let found = false;
  let guard = 0;
  const maxExpand = Math.min(graph.count * 6, 60000);

  while (astarHeap.size > 0) {
    const cur = astarHeap.pop();
    if (astarClosed[cur] === stamp) continue;
    astarClosed[cur] = stamp;
    if (cur === goalNode) {
      found = true;
      break;
    }
    if (++guard > maxExpand) break;
    const k = collectNeighbors(graph, cur, nb);
    const stepCost = tileMinutesAt(graph, cur);
    const gCur = astarG[cur];
    for (let i = 0; i < k; i++) {
      const next = nb[i];
      if (astarClosed[next] === stamp) continue;
      const ng = gCur + stepCost;
      if (astarStamp[next] !== stamp || ng < astarG[next]) {
        astarStamp[next] = stamp;
        astarG[next] = ng;
        astarParent[next] = cur;
        astarHeap.push(next, ng + heuristic(next));
      }
    }
  }

  if (!found) return null;
  const pathRev: number[] = [];
  let cur = goalNode;
  let guardPath = 0;
  while (cur !== -1 && guardPath++ < graph.count + 1) {
    pathRev.push(cur);
    if (cur === startNode) break;
    cur = astarParent[cur];
  }
  if (pathRev[pathRev.length - 1] !== startNode) return null;
  pathRev.reverse();
  return { path: pathRev, cost: astarG[goalNode] };
}

export interface IsochroneResult {
  dist: Float32Array;
  /** 按距离升序到达的节点（仅 <= maxMinutes） */
  reached: number[];
}

const NB_SCRATCH = new Int32Array(4);

/** 单源 Dijkstra：返回每个节点到服务点的通行分钟数（只填充 <= maxMinutes） */
export function dijkstraMinutes(graph: RoadGraph, source: number, maxMinutes: number): IsochroneResult {
  const total = graph.total;
  const dist = new Float32Array(total);
  dist.fill(Infinity);
  const reached: number[] = [];
  if (source < 0 || source >= graph.count || maxMinutes <= 0) return { dist, reached };

  // 每次调用使用新的访问戳，避免清空大数组
  if (dijkstraVisited.length < total) {
    dijkstraVisited = new Uint32Array(total);
    dijkstraStampCur = 0;
  }
  dijkstraStampCur++;
  if (dijkstraStampCur >= 0xfffffffe) {
    dijkstraVisited.fill(0);
    dijkstraStampCur = 1;
  }
  const stamp = dijkstraStampCur;

  const heap = new MinHeap();
  const sourceFlat = graph.flatOf[source];
  dist[sourceFlat] = 0;
  heap.push(sourceFlat, 0);

  while (heap.size > 0) {
    const curFlat = heap.pop();
    if (dijkstraVisited[curFlat] === stamp) continue;
    dijkstraVisited[curFlat] = stamp;
    const curNode = graph.nodeOf[curFlat];
    if (curNode < 0) continue;
    const d = dist[curFlat];
    if (d > maxMinutes) break;
    reached.push(curNode);
    const k = collectNeighbors(graph, curNode, NB_SCRATCH);
    const step = tileMinutesAt(graph, curNode);
    for (let i = 0; i < k; i++) {
      const nextNode = NB_SCRATCH[i];
      const nextFlat = graph.flatOf[nextNode];
      if (dijkstraVisited[nextFlat] === stamp) continue;
      const nd = d + step;
      if (nd <= maxMinutes && nd < dist[nextFlat]) {
        dist[nextFlat] = nd;
        heap.push(nextFlat, nd);
      }
    }
  }
  return { dist, reached };
}

let dijkstraStampCur = 0;
let dijkstraVisited = new Uint32Array(0);

/** 把路径节点序列转成地块坐标序列 */
export function pathNodesToCoords(graph: RoadGraph, path: number[]): Array<{ x: number; y: number }> {
  const size = graph.size;
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < path.length; i++) {
    const flat = graph.flatOf[path[i]];
    out.push({ x: flat % size, y: (flat / size) | 0 });
  }
  return out;
}
