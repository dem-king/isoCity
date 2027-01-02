/**
 * 沿路路权图（ISOCITY_REALISM_PLAN.md §3.2 / §3.3）
 *
 * - 车行图：机动车道 + 桥（高速公路可供小汽车通行）
 * - 应急/服务图：机动车道 + 匝道 + 桥，不含高速公路主路（消防/救护不跨高速）
 * - 边权 = 通行时间（分钟）= TICK_MINUTES / 当前速度(格/tick)
 * - 水域不可通行；桥梁把被水域隔断的两岸连起来
 */

import type { ActiveRows } from './activeRows';
import type { BuildingType } from '../types/buildings';
import type { Tile } from '../types/game';
import type { RoadSegmentState, TileCoord } from '../types/realism';
import { ROAD_TYPE_META, isCarRoadType, isRoadBridgeTrack, isRoadType } from '@/lib/roadTypes';
import { allowsRoadStep, hasRoadTravel } from '../roadNet/travel';
import { getGateAxis, isVehicleGateType } from '../types/orientation';
import { TICK_MINUTES } from '../config/realism';
import { deckLevel, elevatedAt, isElevatedRoadKind, roadLayers, type RoadLevel } from '../elevated';
import { elevatedPassage, type ElevatedPassage } from '../elevatedTravel';
import { levelKey, levelFromMeters, levelMeters } from '../roadHeight';

export type RoadGraphMode = 'traffic' | 'service';

export const BRIDGE_FREE_SPEED = 10;
export const BRIDGE_CAPACITY = 20;

enum RoadNodeKind { Road, Ramp }

export interface RoadGraph {
  size: number;
  /** 单层格数：size * size */
  total: number;
  count: number;
  /** 地面用 y*size+x，高架紧接其后按实际节点数分配。-1 表示不可通行。 */
  nodeOf: Int32Array;
  /** 分米数 * total + flat -> nodeOf 和 dist 中的紧凑索引。 */
  deckIndex: Map<number, number>;
  /** 节点编号 -> 地面格 flat（y*size+x） */
  flatOf: Int32Array;
  /** 节点编号 -> 所在高度，沿用存档的归一化单位。 */
  nodeLevel: Float64Array;
  /** 节点编号 -> 节点类型。双向坡道的上下行各自沿入口层行驶，驶出末格时才换层。 */
  nodeKind: Uint8Array;
  /** 入口与出口的行进方向（0 北 1 南 2 东 3 西），-1 不限方向。 */
  entryDir: Int8Array;
  exitDir: Int8Array;
  exitLevel: Float64Array;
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
  /** 曲线道路的禁行出口（按 0 北 1 南 2 东 3 西 编码），未铺曲线时不分配。 */
  blockedExits?: Uint8Array;
  /** 桥隧中段只允许通过，建筑无法直接接入。 */
  spans?: Uint8Array;
  mode: RoadGraphMode;
}

/** 方位编码：0 北(x-1) 1 南(x+1) 2 东(y-1) 3 西(y+1) */
const DIR_DX = [-1, 1, 0, 0];
const DIR_DY = [0, 0, -1, 1];
const DIR_NAMES = ['north', 'south', 'east', 'west'] as const;
const RAMP_FREE_SPEED = 5;
const RAMP_CAPACITY = 8;

export function roadTileKey(x: number, y: number, level = 0): string {
  return level ? `${x},${y},${levelFromMeters(levelMeters(level))}` : `${x},${y}`;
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
  mode: RoadGraphMode = 'traffic',
  rows?: ActiveRows
): RoadGraph {
  const total = size * size;
  const deckIndex = new Map<number, number>();
  const gateAxis = new Int8Array(total);
  let blockedExits: Uint8Array | undefined;
  let spans: Uint8Array | undefined;
  const flatList: number[] = [];
  const levelList: RoadLevel[] = [];
  const passages: (ElevatedPassage | undefined)[] = [];

  const addNode = (level: RoadLevel, flat: number, passage?: ElevatedPassage) => {
    if (level) {
      const key = levelKey(level) * total + flat;
      if (deckIndex.has(key)) return;
      deckIndex.set(key, total + deckIndex.size);
    }
    flatList.push(flat);
    levelList.push(level);
    passages.push(passage);
  };

  for (let y = 0; y < size; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = rows?.start[y] ?? 0, end = rows?.end[y] ?? size; x < end; x++) {
      const tile = row[x];
      if (!tile) continue;
      const flat = y * size + x;
      const e = tile.elevated;
      const motorCrossing = !isCarRoadType(tile.building.type) && hasRoadTravel(tile, 'motor');
      const bridge = tile.building.type === 'bridge';
      if (!e?.ramp && (!bridge || isRoadBridgeTrack(tile.building.bridgeTrackType)) &&
          (isDrivableType(tile.building.type, mode) || motorCrossing)) {
        addNode(0, flat);
        if (tile.terrainSpan) {
          spans ??= new Uint8Array(total);
          spans[flat] = 1;
        }
        if (tile.roadTravel !== undefined || tile.building.roadDirection || tile.terrainSpan || tile.heightLevel) {
          blockedExits ??= new Uint8Array(total);
          for (let d = 0; d < 4; d++) {
            const nx = x + DIR_DX[d];
            const ny = y + DIR_DY[d];
            const neighbor = grid[ny]?.[nx];
            if (!neighbor) continue;
            if (!allowsRoadStep(tile, neighbor, DIR_NAMES[d], 'motor', grid)) blockedExits[flat] |= 1 << d;
            if (!allowsRoadStep(neighbor, tile, DIR_NAMES[d ^ 1], 'motor', grid)) blockedExits[ny * size + nx] |= 1 << (d ^ 1);
          }
        }
        if (bridge && tile.building.bridgeOrientation) {
          gateAxis[flat] = tile.building.bridgeOrientation === 'ns' ? 1 : 2;
        } else if (isVehicleGateType(tile.building.type)) {
          gateAxis[flat] = getGateAxis(tile.building.orientation) === 'ns' ? 1 : 2;
        }
      }
      // 主线交叉只保留各自的层。每个坡道按允许的入口层分别添加一个有向节点。
      if (mode !== 'traffic' || !e) continue;
      for (const layer of roadLayers(tile)) {
        const height = deckLevel(layer);
        const deck = elevatedPassage(grid, x, y, height);
        if (deck) addNode(height, flat, deck);
        if (layer.ramp) {
          const base = layer.baseLevel ?? 0;
          const up = elevatedPassage(grid, x, y, base);
          if (up) addNode(base, flat, up);
        }
      }
    }
  }

  const count = flatList.length;
  const nodeOf = new Int32Array(total + deckIndex.size);
  nodeOf.fill(-1);
  const flatOf = new Int32Array(count);
  const nodeLevel = new Float64Array(count);
  const nodeKind = new Uint8Array(count);
  const entryDir = new Int8Array(count);
  const exitDir = new Int8Array(count);
  const exitLevel = new Float64Array(count);
  const freeSpeed = new Float32Array(count);
  const capacity = new Float32Array(count);
  const speed = new Float32Array(count);
  let maxSpeed = 0.5;

  for (let i = 0; i < count; i++) {
    const flat = flatList[i];
    const level = levelList[i];
    const passage = passages[i];
    const kind = passage?.ramp ? RoadNodeKind.Ramp : RoadNodeKind.Road;
    nodeOf[level ? deckIndex.get(levelKey(level) * total + flat)! : flat] = i;
    flatOf[i] = flat;
    nodeLevel[i] = level;
    nodeKind[i] = kind;
    entryDir[i] = passage?.entry ? DIR_NAMES.indexOf(passage.entry) : -1;
    exitDir[i] = passage?.exit ? DIR_NAMES.indexOf(passage.exit) : -1;
    exitLevel[i] = passage?.exitLevel ?? level;
    const x = flat % size;
    const y = (flat / size) | 0;
    const tile = grid[y]?.[x];
    const type = tile?.building.type;
    let baseFree = BRIDGE_FREE_SPEED;
    let cap = BRIDGE_CAPACITY;
    if (kind !== 0) {
      baseFree = RAMP_FREE_SPEED;
      cap = RAMP_CAPACITY;
    } else if (level !== 0) {
      const e = elevatedAt(tile, level);
      const meta = isElevatedRoadKind(e) ? ROAD_TYPE_META[e.type] : undefined;
      baseFree = meta?.freeSpeed ?? BRIDGE_FREE_SPEED;
      cap = meta?.capacity ?? BRIDGE_CAPACITY;
    } else if (type && isVehicleGateType(type)) {
      // 经过小区门道要减速（门禁/道闸）
      baseFree = 3.0;
      cap = 8;
    } else if (type && type !== 'bridge' && isCarRoadType(type) && isRoadType(type)) {
      const meta = ROAD_TYPE_META[type];
      baseFree = meta.freeSpeed;
      cap = meta.capacity;
    }
    const fFree = baseFree * weatherSpeedFactor;
    freeSpeed[i] = fFree;
    capacity[i] = cap;
    const state = roadStates?.[roadTileKey(x, y, level)];
    let s = state && state.speed > 0 ? state.speed : fFree;
    // 防御：旧存档或异常值
    if (!Number.isFinite(s) || s <= 0) s = fFree;
    if (s > fFree) s = fFree;
    if (s < fFree * 0.15) s = fFree * 0.15;
    speed[i] = s;
    if (fFree > maxSpeed) maxSpeed = fFree;
  }

  return {
    size, total, count, nodeOf, deckIndex, flatOf, nodeLevel, nodeKind, entryDir, exitDir, exitLevel,
    freeSpeed, capacity, speed, maxSpeed, gateAxis, blockedExits, spans, mode,
  };
}

/** 分层路径节点查询：按格 + 层取节点编号，不存在返回 -1 */
export function nodeAtCoord(graph: RoadGraph, x: number, y: number, level: number = 0): number {
  if (x < 0 || y < 0 || x >= graph.size || y >= graph.size) return -1;
  const flat = y * graph.size + x;
  const index = level === 0 ? flat : graph.deckIndex.get(levelKey(level) * graph.total + flat);
  return index === undefined ? -1 : graph.nodeOf[index] ?? -1;
}

/** 邻居遍历：把 4 个方向中可通行节点写入 out[0..k-1]，返回 k（含匝道跨层边） */
export function collectNeighbors(graph: RoadGraph, node: number, out: Int32Array): number {
  const flat = graph.flatOf[node];
  const level = graph.nodeLevel[node];
  const exit = graph.exitLevel[node];
  const size = graph.size;
  const x = flat % size;
  const y = (flat / size) | 0;
  const ramp = graph.nodeKind[node] === RoadNodeKind.Ramp;
  const selfAxis = level === 0 && !ramp ? graph.gateAxis[flat] : 0;
  const blocked = exit === 0 ? graph.blockedExits?.[flat] ?? 0 : 0;
  const required = graph.exitDir[node];
  let k = 0;
  for (let d = 0; d < 4; d++) {
    if ((required >= 0 && required !== d) || (blocked & (1 << d))) continue;
    const axis = d < 2 ? 1 : 2;
    if (selfAxis && selfAxis !== axis) continue;
    const n = nodeAtCoord(graph, x + DIR_DX[d], y + DIR_DY[d], exit);
    if (n < 0 || (graph.entryDir[n] >= 0 && graph.entryDir[n] !== d)) continue;
    const nextRamp = graph.nodeKind[n] === RoadNodeKind.Ramp;
    // 坡面中途只通往下一坡段，驶出末格后必须接主线或地面道路。
    if (ramp && nextRamp !== (level === exit)) continue;
    if (exit === 0 && !nextRamp) {
      const targetAxis = graph.gateAxis[graph.flatOf[n]];
      if (targetAxis && targetAxis !== axis) continue;
    }
    out[k++] = n;
  }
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
  // 沿街建筑只能接入地面路，禁止把坡道中段当作出发点或目的地。
  if (direct >= 0 && !graph.spans?.[y * size + x] && graph.nodeKind[direct] === RoadNodeKind.Road) return direct;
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
          if (n >= 0 && !graph.spans?.[yy * size + xx] && graph.nodeKind[n] === RoadNodeKind.Road) return n;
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

  ensureAstar(graph.count);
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

/** 节点 → 紧凑分层索引。地面索引保持不变，服务覆盖仍可按地块查询。 */
export function layeredFlatOf(graph: RoadGraph, node: number): number {
  const flat = graph.flatOf[node], level = graph.nodeLevel[node];
  return level ? graph.deckIndex.get(levelKey(level) * graph.total + flat)! : flat;
}

/** 单源 Dijkstra：返回每个节点到服务点的通行分钟数（只填充 <= maxMinutes） */
export function dijkstraMinutes(graph: RoadGraph, source: number, maxMinutes: number): IsochroneResult {
  const total = graph.nodeOf.length;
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
  const sourceFlat = layeredFlatOf(graph, source);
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
      const nextFlat = layeredFlatOf(graph, nextNode);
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

/** 把路径节点序列转成地块坐标序列（高架记录实际层号，旧地面路径不附加层号） */
export function pathNodesToCoords(graph: RoadGraph, path: number[]): TileCoord[] {
  const size = graph.size;
  const out: TileCoord[] = [];
  for (let i = 0; i < path.length; i++) {
    const flat = graph.flatOf[path[i]];
    const x = flat % size;
    const y = (flat / size) | 0;
    const level = graph.nodeLevel[path[i]] as RoadLevel;
    out.push(level ? { x, y, level } : { x, y });
  }
  return out;
}
