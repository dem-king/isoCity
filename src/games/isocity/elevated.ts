/**
 * 高架层（Elevated Layer）核心规则：方位换算、匝道轴向、层内邻接。
 *
 * 只做纯数据判断，不依赖渲染 / React / DOM，供模拟层、交通层与渲染层共用。
 *
 * 方位约定与全项目一致：north = x-1，south = x+1，east = y-1，west = y+1。
 */

import type { ElevatedLayer, ElevatedRoadKind, Tile } from './types/game';
import { isDeckLevel, levelMeters, MIN_CLEARANCE_METERS, rampSpan } from './roadHeight';

export type ElevatedDir = 'north' | 'south' | 'east' | 'west';
/** 存档和车辆均以原版层高为单位。非整数高度由 roadHeight 量化到分米，地面为 0。 */
export type DeckLevel = number;
export type RoadLevel = number;
export type RoadAccess = 'both' | 'entrance' | 'exit' | 'link';

export function deckLevel(e?: ElevatedLayer): DeckLevel {
  return e?.height ?? 1;
}

/** 地面施工与先架桥、再从桥下穿过的施工顺序使用同一净空。最低一层总在 elevated。 */
export function hasGroundClearance(tile: Tile): boolean {
  const layer = tile.elevated;
  return !layer || (!layer.ramp && levelMeters(deckLevel(layer)) >= MIN_CLEARANCE_METERS);
}

export function elevatedAt(tile: Tile | undefined, level: RoadLevel): ElevatedLayer | undefined {
  if (!tile || !level) return;
  if (deckLevel(tile.elevated) === level) return tile.elevated;
  return tile.upperRoads?.find(layer => deckLevel(layer) === level);
}

// 匝道按高端归档。低端主线查询相邻的第一段坡时也要能找到它。
export function elevatedSurfaceAt(tile: Tile | undefined, level: RoadLevel): ElevatedLayer | undefined {
  const e = tile?.elevated;
  if (level && e?.ramp && e.baseLevel === level && rampIndex(e) === 0) return e;
  return elevatedAt(tile, level);
}

export function roadLayers(tile: Tile | undefined): ElevatedLayer[] {
  if (!tile?.elevated) return [];
  const layers: ElevatedLayer[] = isElevatedRoadKind(tile.elevated) ? [tile.elevated] : [];
  if (tile.upperRoads) for (const layer of tile.upperRoads) if (isElevatedRoadKind(layer)) layers.push(layer);
  return layers;
}
export const ELEVATED_ROAD_TOOLS = {
  elevated_road: 'road',
  elevated_avenue: 'avenue',
  elevated_highway: 'highway',
} as const;
export type ElevatedRoadTool = keyof typeof ELEVATED_ROAD_TOOLS;

export function isElevatedRoadTool(tool: string): tool is ElevatedRoadTool {
  return Object.prototype.hasOwnProperty.call(ELEVATED_ROAD_TOOLS, tool);
}

export type ElevatedNetwork = 'standard' | 'high_speed';

export const ELEVATED_DIRS: readonly ElevatedDir[] = ['north', 'south', 'east', 'west'];

export const ELEVATED_DIR_STEP: Record<ElevatedDir, { dx: number; dy: number }> = {
  north: { dx: -1, dy: 0 },
  south: { dx: 1, dy: 0 },
  east: { dx: 0, dy: -1 },
  west: { dx: 0, dy: 1 },
};

export const ELEVATED_OPPOSITE: Record<ElevatedDir, ElevatedDir> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

/** 格内桥面中心线。坐标相对于格心，切线沿建造方向，平移地图不会改变几何。 */
export interface ElevatedCurveKnot {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

export interface ElevatedCurveSpan {
  from: ElevatedDir;
  to: ElevatedDir;
  a: ElevatedCurveKnot;
  b: ElevatedCurveKnot;
}

/** 曲线、直线桥面与坡道用同一条格边中线衔接。 */
export function deckEdgeKnot(dir: ElevatedDir, entering: boolean): ElevatedCurveKnot {
  const { dx, dy } = ELEVATED_DIR_STEP[dir];
  return { x: dx / 2, y: dy / 2, tx: entering ? -dx : dx, ty: entering ? -dy : dy };
}

/** 格内三次 Hermite 插值，端点和方向由相邻格共享。桥面、标线与车辆使用同一截面。 */
export function elevatedCurvePoint({ a, b }: ElevatedCurveSpan, t: number): ElevatedCurveKnot {
  const dx = b.x - a.x, dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  const h = t * t * (3 - 2 * t);
  const p = t * (1 - t) * (1 - t) * length;
  const q = t * t * (t - 1) * length;
  const dh = 6 * t * (1 - t);
  const dp = (1 - t) * (1 - 3 * t) * length;
  const dq = t * (3 * t - 2) * length;
  const tx = dh * dx + dp * a.tx + dq * b.tx;
  const ty = dh * dy + dp * a.ty + dq * b.ty;
  const scale = Math.hypot(tx, ty) || 1;
  return {
    x: a.x + h * dx + p * a.tx + q * b.tx,
    y: a.y + h * dy + p * a.ty + q * b.ty,
    tx: tx / scale, ty: ty / scale,
  };
}

/** 高架层是否铺了指定制式的轨道（不含车站） */
export function isElevatedRailLayer(e: ElevatedLayer | undefined, network: ElevatedNetwork = 'standard'): boolean {
  if (!e || e.type !== 'rail') return false;
  return network === 'high_speed' ? e.railGrade === 'high_speed' : e.railGrade !== 'high_speed';
}

/** 高架层是否为指定制式的高架车站 */
export function isElevatedStation(e: ElevatedLayer | undefined, network?: ElevatedNetwork): boolean {
  if (!e || e.type !== 'station') return false;
  if (!network) return true;
  return network === 'high_speed' ? e.railGrade === 'high_speed' : e.railGrade !== 'high_speed';
}

/** 高架轨道或高架车站（任意制式 / 指定制式）：属于“轨交类”高架层，车辆不可通行 */
export function isElevatedRailLike(e: ElevatedLayer | undefined): boolean {
  return !!e && (e.type === 'rail' || e.type === 'station');
}

/** 高架层是否为机动车道路类（普通高架路 / 高速 / 大道，含匝道） */
export function isElevatedRoadKind(e: ElevatedLayer | undefined): e is ElevatedLayer & { type: ElevatedRoadKind } {
  if (!e) return false;
  return e.type === 'road' || e.type === 'highway' || e.type === 'avenue';
}

/** 高架道路主线格（非匝道） */
export function isElevatedRoadMainline(tile: Tile | undefined, level?: RoadLevel): boolean {
  const e = level === undefined ? tile?.elevated : elevatedAt(tile, level);
  return isElevatedRoadKind(e) && !e.ramp;
}

/** 高架匝道格 */
export function isElevatedRamp(tile: Tile | undefined): boolean {
  const e = tile?.elevated;
  return isElevatedRoadKind(e) && !!e.ramp;
}

/** 高架车站的站台/轨道延伸轴向（缺省沿北↔南） */
export function elevatedStationAxis(e: ElevatedLayer): 'ns' | 'ew' {
  return e.axis === 'ew' ? 'ew' : 'ns';
}

/** 匝道低端所在的方位（从匝道格指向低端相邻格） */
export function rampLowDirection(e: ElevatedLayer): ElevatedDir {
  const axis = e.axis ?? 'ns';
  const flipped = e.flipped === true;
  // 轴正方向：ns → south（x+1）；ew → west（y+1）
  if (axis === 'ns') return flipped ? 'south' : 'north';
  return flipped ? 'west' : 'east';
}

/** 匝道高端所在的方位（从匝道格指向高架主线相邻格） */
export function rampHighDirection(e: ElevatedLayer): ElevatedDir {
  return ELEVATED_OPPOSITE[rampLowDirection(e)];
}

/** 旧档双向坡只有 low、高端 high 两段，手动匝道仍占一格。 */
export function rampIndex(e: ElevatedLayer): number {
  return e.slopeIndex ?? (e.slopePart === 'high' ? 1 : 0);
}

export function rampLength(e: ElevatedLayer): number {
  return e.slopeLength ?? (e.ramp === 'both' ? 2 : 1);
}

/** 车辆在缓坡中途沿用入口层，直至最后一格才切换。 */
export function rampTravelDirection(e: ElevatedLayer, level: RoadLevel = e.baseLevel ?? 0): ElevatedDir {
  if (e.oneWay) return e.oneWay.to;
  return e.ramp === 'down' || (e.ramp === 'both' && level !== (e.baseLevel ?? 0)) ? rampLowDirection(e) : rampHighDirection(e);
}

export function rampEntryLevel(e: ElevatedLayer, level: RoadLevel = e.baseLevel ?? 0): RoadLevel {
  return rampTravelDirection(e, level) === rampHighDirection(e) ? (e.baseLevel ?? 0) : deckLevel(e);
}

export function rampExitLevel(e: ElevatedLayer, level: RoadLevel = e.baseLevel ?? 0): RoadLevel {
  const uphill = rampEntryLevel(e, level) === (e.baseLevel ?? 0);
  const onDeck = uphill ? rampIndex(e) === rampLength(e) - 1 : rampIndex(e) > 0;
  return onDeck ? deckLevel(e) : (e.baseLevel ?? 0);
}

/** 从本格较低的边向上量，整条缓坡共享同一条平滑曲线。 */
export function rampHeightAt(e: ElevatedLayer, progressFromLow: number): number {
  const local = Math.max(0, Math.min(1, progressFromLow));
  const t = (rampIndex(e) + local) / rampLength(e);
  const base = e.baseLevel ?? 0;
  if (t === 0) return base;
  if (t === 1) return deckLevel(e);
  return base + (deckLevel(e) - base) * (e.ramp === 'both' ? t * t * (3 - 2 * t) : t);
}

export function rampPartnerStep(e: ElevatedLayer) {
  return ELEVATED_DIR_STEP[rampIndex(e) === 0 ? rampHighDirection(e) : rampLowDirection(e)];
}

/** 坡道总是独占地块，检查整段完整性，避免把相邻两座桥的残坡拼接。 */
export function hasRampPair(grid: Tile[][], x: number, y: number): boolean {
  const e = grid[y]?.[x]?.elevated;
  if (e?.ramp !== 'both') return false;
  const high = rampHighDirection(e);
  const { dx, dy } = ELEVATED_DIR_STEP[high];
  const index = rampIndex(e), count = rampLength(e);
  const height = deckLevel(e), base = e.baseLevel ?? 0;
  if (!isDeckLevel(height) || (base !== 0 && !isDeckLevel(base)) || base >= height) return false;
  if (!Number.isInteger(index) || index < 0 || index >= count || count !== rampSpan(height, base)) return false;
  for (let i = 0; i < count; i++) {
    const part = grid[y + dy * (i - index)]?.[x + dx * (i - index)]?.elevated;
    if (part?.ramp !== 'both' || part.type !== e.type || part.baseLevel !== e.baseLevel || deckLevel(part) !== deckLevel(e) ||
        rampIndex(part) !== i || rampLength(part) !== count || rampHighDirection(part) !== high ||
        part.oneWay?.from !== e.oneWay?.from || part.oneWay?.to !== e.oneWay?.to ||
        (part.slopeIndex === undefined && !part.slopePart)) return false;
  }
  return true;
}

/** 只从坡脚开地面路口，避免侧面或坡顶误接。 */
export function connectsRampToGround(tile: Tile | undefined, dirFromGround: ElevatedDir): boolean {
  const e = tile?.elevated;
  return !!e?.ramp && !e.baseLevel && rampIndex(e) === 0 && rampHighDirection(e) === dirFromGround;
}

/**
 * 高架层同层邻接：四邻是否为高架道路主线（双向连通）。
 * 注：相邻格是高架匝道时也算连通——匝道高端与本格相接，桥面应一直铺到该边（否则主线与匝道之间会缺半格）。
 * 放置/找线逻辑若只想找主线，请直接用 isElevatedRoadMainline。
 */
export function elevatedRoadConnections(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  level: DeckLevel = deckLevel(grid[y]?.[x]?.elevated),
): Record<ElevatedDir, boolean> {
  const current = elevatedAt(grid[y]?.[x], level);
  const at = (dir: ElevatedDir): boolean => {
    const s = ELEVATED_DIR_STEP[dir];
    const nx = x + s.dx;
    const ny = y + s.dy;
    if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) return false;
    if (current?.oneWay && dir !== current.oneWay.from && dir !== current.oneWay.to) return false;
    const neighbor = grid[ny]?.[nx];
    const slope = neighbor?.elevated;
    if (slope?.ramp && slope.baseLevel === level) return rampIndex(slope) === 0 && rampHighDirection(slope) === dir;
    const e = elevatedAt(neighbor, level);
    if (!isElevatedRoadKind(e)) return false;
    if (e.ramp) return rampIndex(e) === rampLength(e) - 1 && rampLowDirection(e) === dir;
    return !e.oneWay || e.oneWay.from === ELEVATED_OPPOSITE[dir] || e.oneWay.to === ELEVATED_OPPOSITE[dir];
  };
  return { north: at('north'), south: at('south'), east: at('east'), west: at('west') };
}

/** 加建支路时让出路口，邻格在路口边缘平顺收回标准宽度和方向，拆掉支路后恢复。 */
export function activeElevatedCurve(
  grid: Tile[][], x: number, y: number, level: DeckLevel = deckLevel(grid[y]?.[x]?.elevated),
): ElevatedCurveSpan | undefined {
  const simpleSpan = (gx: number, gy: number) => {
    const span = elevatedAt(grid[gy]?.[gx], level)?.curve;
    if (!span) return;
    const conn = elevatedRoadConnections(grid, grid.length, gx, gy, level);
    if (ELEVATED_DIRS.some(dir => conn[dir] && dir !== span.from && dir !== span.to)) return;
    return span;
  };
  const span = simpleSpan(x, y);
  if (!span) return;
  const seam = (dir: ElevatedDir, knot: ElevatedCurveKnot, entering: boolean) => {
    const { dx, dy } = ELEVATED_DIR_STEP[dir];
    const next = simpleSpan(x + dx, y + dy);
    const match = entering ? next?.b : next?.a;
    if (match && Math.abs(knot.x - dx - match.x) < 1e-5 && Math.abs(knot.y - dy - match.y) < 1e-5) return knot;
    return deckEdgeKnot(dir, entering);
  };
  return { ...span, a: seam(span.from, span.a, true), b: seam(span.to, span.b, false) };
}

/** 高架铁路同层邻接：四邻是否为同制式的高架轨道或高架车站 */
export function elevatedRailConnections(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  network: ElevatedNetwork
): Record<ElevatedDir, boolean> {
  const at = (dir: ElevatedDir): boolean => {
    const s = ELEVATED_DIR_STEP[dir];
    const nx = x + s.dx;
    const ny = y + s.dy;
    if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) return false;
    const e = grid[ny]?.[nx]?.elevated;
    return isElevatedRailLayer(e, network) || isElevatedStation(e, network);
  };
  return { north: at('north'), south: at('south'), east: at('east'), west: at('west') };
}

/**
 * 高架轨道在某条边上的“高程单位”：1 = 高架高程，0 = 地面高程。
 * 邻格是地面同制式轨道 / 车站时从该边落地（形成过渡坡），否则保持高架高程。
 * `isGroundRailNeighbor` 由调用方注入（避免本模块依赖车辆 / 车站判定）。
 */
export function elevatedRailEdgeHeight(
  elevated: ElevatedLayer,
  dir: ElevatedDir,
  isGroundRailNeighbor: boolean
): number {
  if (!elevated || elevated.type !== 'rail') return 0;
  return isGroundRailNeighbor ? 0 : 1;
}
