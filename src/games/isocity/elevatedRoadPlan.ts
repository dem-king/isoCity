import { isCarRoadType, isRoadType } from '@/lib/roadTypes';
import { canAffordMoney } from '@/lib/money';
import { terrainBuildError } from './terrainBuild';
import { formatLevel, isDeckLevel, levelKey, levelMeters, MAX_DECKS, MIN_CLEARANCE_METERS, rampSpan } from './roadHeight';
import { TOOL_INFO, type BuildingType, type ElevatedLayer, type Tile } from '@/types/game';
import type { TileCoord } from './types/realism';
import type { FreeRoadDraft } from './roadNet/types';
import { isMotorRoadEndpoint, isStraightMotorRoad } from './roadNet/travel';
import { cumulativeArc, pointAtArc, rasterizePolyline, sampleCurvePolyline, type Pt } from './roadNet/geometry';
import {
  ELEVATED_OPPOSITE, ELEVATED_ROAD_TOOLS, deckLevel, deckEdgeKnot, elevatedAt, elevatedRoadConnections, isElevatedRoadKind, roadLayers,
  type DeckLevel, type ElevatedCurveKnot, type ElevatedDir, type ElevatedRoadTool, type RoadAccess, type RoadLevel,
} from './elevated';

export function canElevateOver(type: BuildingType): boolean {
  return type === 'grass' || type === 'tree' || type === 'water' || type === 'bridge' || type === 'rail' || isRoadType(type);
}

/** 坡道占用地面，不能在路口、水面或轨道上落坡。 */
export function canPlaceSlope(tile: Tile): boolean {
  return !tile.elevated && (tile.building.type === 'grass' || tile.building.type === 'tree');
}

type RoadStep = { kind: 'existing'; level: RoadLevel } | { kind: 'landing' } | { kind: 'build'; layer: ElevatedLayer };
export type ElevatedRoadPlan =
  | { ok: false; reason: string }
  | { ok: true; steps: RoadStep[]; cost: number; slopes: number };

export function elevatedAnchor(tile: Tile | undefined, height: DeckLevel) {
  if (tile?.terrainSpan) return null;
  const layer = elevatedAt(tile, height);
  if (isElevatedRoadKind(layer) && !layer.ramp && !layer.oneWay) return 'deck';
  // 自由路只从车行端点或直通路段补一格平路连接坡脚，避免接入擦过格角的斜线。
  if (tile && !tile.elevated?.ramp && isCarRoadType(tile.building.type) &&
      (!tile.roadEdgeId || isMotorRoadEndpoint(tile) || isStraightMotorRoad(tile))) return 'road';
  return null;
}

// 仅在首格携带施工参数，使预览、联机重放和正式施工不依赖本机工具栏。
export type ElevatedPathPoint = TileCoord & {
  bend?: Pt | null;
  /** 分段主线可以指定一端接地（0）。旧路径未记录起点时两端同高。 */
  height?: RoadLevel;
  startHeight?: RoadLevel;
  access?: RoadAccess;
  keepDeck?: boolean;
};

interface DeckProfile {
  /** 两端各自吸附时选中的高度，height 为变坡以外的主体桥面高度。 */
  start: RoadLevel;
  end: RoadLevel;
  height: DeckLevel;
  transition?: { base: DeckLevel; uphill: boolean };
}

function validHeights(start: RoadLevel | undefined, end: RoadLevel, access: RoadAccess, keepDeck: boolean) {
  if (start === 0 || end === 0) {
    return access === 'both' && keepDeck === true && (start === 0 ? isDeckLevel(end) : isDeckLevel(start));
  }
  return isDeckLevel(end) && (start === undefined || isDeckLevel(start));
}

// 只有指定的两端允许变坡，中途遇到不同高度的主线一律按跨越处理。
function deckProfile(grid: Tile[][], a: Pt, b: Pt, access: RoadAccess, keepDeck: boolean,
                     end: RoadLevel, startHeight?: RoadLevel): DeckProfile {
  let start = startHeight ?? end;
  // 地面只决定哪一端落坡，坡段与平桥始终按另一端的正高度建造。
  if (start === 0 || end === 0) return { start, end, height: Math.max(start, end) };
  if (access === 'link' && startHeight === undefined) {
    // 兼容未记录起点高度的联机路径，它们只连接可见的最高主线。
    const top = (p: Pt) => {
      const tile = grid[p.y]?.[p.x];
      const e = tile?.upperRoads?.at(-1) ?? tile?.elevated;
      return isElevatedRoadKind(e) && !e.ramp && !e.oneWay ? deckLevel(e) : 0;
    };
    start = top(a);
    end = top(b);
  }
  const flat = { start: end, end, height: end };
  if (start === end || (access !== 'both' && access !== 'link')) return flat;
  const from = elevatedAnchor(grid[a.y]?.[a.x], start);
  const to = elevatedAnchor(grid[b.y]?.[b.x], end);
  if (from !== 'deck' || to !== 'deck') {
    if (access === 'link' || !keepDeck) return flat;
    // 明确吸附到地面路时仍按该端地面接坡，另一端决定桥面高度。
    if (from === 'road' || to === 'road') {
      return { start, end, height: to === 'road' && from !== 'road' ? start : end };
    }
  }
  return { start, end, height: Math.max(start, end), transition: { base: Math.min(start, end), uphill: start < end } };
}

// 预留直坡与最终施工使用同一份端点规则。自由路和坡脚之间加一格平路作为过渡。
function roadEnd(
  at: (i: number) => Tile | undefined, length: number, height: RoadLevel, keepDeck: boolean,
  transitionSlope?: boolean,
) {
  if (transitionSlope != null) return { existing: 1, landing: false, slope: transitionSlope };
  const anchor = (i: number) => elevatedAnchor(at(i), height);
  const first = at(0);
  const here = elevatedAnchor(first, height);
  // 分段架桥只认显式点中的地面道路，在路边的空地上也可以保留悬空桥头。
  if (!here && keepDeck && height !== 0) return { existing: 0, landing: false, slope: false };
  let connection = here ?? anchor(-1);
  let existing = here ? 1 : 0;
  // 允许越过断头路一格。孤立的横穿道路仍留在桥下。
  if (!connection && length >= 3 && first && canPlaceSlope(first) && anchor(1) === 'road' && anchor(2) === 'road') {
    connection = 'road';
    existing = 1;
  }
  if (connection === 'road') {
    while (existing < length && anchor(existing) === 'road') existing++;
  }
  const landing = !connection || (connection === 'road' && !!at(existing - 1)?.roadEdgeId);
  return { existing, landing, slope: connection !== 'deck' };
}

function traceElevatedRoad(grid: Tile[][], a: Pt, b: Pt, bend: Pt | null, profile: DeckProfile, keepDeck = false) {
  const { height, transition } = profile;
  const slopeLength = rampSpan(height, transition?.base);
  const trace = (points: Pt[], shortBy = 0) => ({ ...rasterizePolyline(points), points, shortBy });
  const distance = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
  const approaches = (start: Pt, other: Pt) => {
    const vx = (bend?.x ?? other.x) - start.x, vy = (bend?.y ?? other.y) - start.y;
    const x = { dx: Math.sign(vx || other.x - start.x), dy: 0 };
    const y = { dx: 0, dy: Math.sign(vy || other.y - start.y) };
    // 两端各试沿切线和另一可行方向起坡。正对角线在两端优先选不同的坡向。
    const alongX = Math.abs(vx) === Math.abs(vy) ? start.x < other.x : Math.abs(vx) > Math.abs(vy);
    const dirs = (alongX ? [x, y] : [y, x]).filter(d => d.dx || d.dy);
    return dirs.map(({ dx, dy }, preference) => {
      const tile = (i: number) => grid[start.y + dy * i]?.[start.x + dx * i];
      const end = roadEnd(tile, grid.length, start === a ? profile.start : profile.end, keepDeck,
        transition && (start === a) === transition.uphill);
      const depth = end.slope ? end.existing + Number(end.landing) + slopeLength : 0;
      const top = { x: start.x + depth * dx, y: start.y + depth * dy };
      let blocked = false;
      for (let i = end.existing; i < depth; i++) {
        const t = tile(i);
        if (!t || !canPlaceSlope(t)) { blocked = true; break; }
      }
      // 长路中间宜从路侧接出，不沿原路滑向街区另一头。
      return { top, depth, dx, dy, blocked, preference: preference + Math.max(0, end.existing - 1) };
    });
  };
  const starts = approaches(a, b), ends = approaches(b, a);
  // 坡顶不能越过对面的坡顶后掉头。只有主动把控制点拉到坡顶外侧，才允许继续向外绕弯。
  const overrun = ({ top, depth, dx, dy }: typeof starts[number], other: Pt) => {
    if (!depth || (bend && (bend.x - top.x) * dx + (bend.y - top.y) * dy >= 0)) return 0;
    return (top.x - other.x) * dx + (top.y - other.y) * dy;
  };
  let best: ReturnType<typeof trace> | undefined;
  let overlap: typeof best;
  let bestScore = Infinity;
  let shortBy = Infinity;
  for (const start of starts) for (const end of ends) {
    const p = start.top, q = end.top;
    const missing = Math.max(start.depth + end.depth - distance, overrun(start, q), overrun(end, p));
    if (missing > 0) { shortBy = Math.min(shortBy, missing); continue; }
    const score = start.preference + end.preference + (start.blocked || end.blocked ? 2 * grid.length : 0);
    if (score >= bestScore) continue;
    // 短弯的控制点常落在直坡内。把控制点推到坡顶切面，防止曲线折回并占用坡格。
    const control = bend && (p.x !== q.x || p.y !== q.y) ? { ...bend } : undefined;
    if (control) for (const side of [start, end]) {
      if (!side.depth) continue;
      if ((control.x - side.top.x) * side.dx < 0) control.x = side.top.x;
      if ((control.y - side.top.y) * side.dy < 0) control.y = side.top.y;
    }
    const candidate = trace([a, ...sampleCurvePolyline(p, q, control), b]);
    const keys = new Set(candidate.spans.map(s => s.y * grid.length + s.x));
    if (keys.size < candidate.spans.length) { overlap ??= candidate; continue; }
    best = candidate;
    bestScore = score;
  }
  // 过短的草稿保留真实长度，让规划器给出还差几格的提示。
  return best ?? overlap ?? trace([a, b], shortBy);
}

/** 任意方向的高架预览与落位使用同一组四连通占格，不改变原有直线网格拖建。 */
export function buildElevatedRoadPath(
  grid: Tile[][], draft: FreeRoadDraft, height: RoadLevel = 1, access: RoadAccess = 'both', keepDeck = false,
  startHeight?: RoadLevel,
): ElevatedPathPoint[] {
  const a = { x: Math.round(draft.ax), y: Math.round(draft.ay) };
  const b = { x: Math.round(draft.bx), y: Math.round(draft.by) };
  const bend = draft.cx != null && draft.cy != null ? { x: draft.cx, y: draft.cy } : null;
  if (!grid[a.y]?.[a.x] || !grid[b.y]?.[b.x] || !validHeights(startHeight, height, access, keepDeck)) return [];
  const profile = deckProfile(grid, a, b, access, keepDeck, height, startHeight);
  if (access === 'link' && startHeight === undefined && profile.transition) height = profile.height;
  const options = {
    height, access,
    ...(access === 'both' && keepDeck ? { keepDeck: true } : {}),
    ...((access === 'both' || access === 'link') && startHeight !== undefined ? { startHeight } : {}),
  };
  if (a.x === b.x && a.y === b.y) return bend ? [] : [{ ...a, ...options }];
  if (bend && !validControl(bend, grid.length)) return [];
  if (!bend && (a.x === b.x || a.y === b.y)) {
    const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
    return Array.from({ length: 1 + Math.abs(b.x - a.x) + Math.abs(b.y - a.y) },
      (_, i) => i ? { x: a.x + dx * i, y: a.y + dy * i } : { ...a, ...options });
  }
  const { spans } = traceElevatedRoad(grid, a, b, bend, profile, options.keepDeck);
  return spans.map(({ x, y }, i) => i ? { x, y } : { x, y, bend, ...options });
}

function validControl(p: Pt, size: number): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.y) &&
    p.x >= -size && p.x <= 2 * size && p.y >= -size && p.y <= 2 * size;
}

function setDeckCurves(steps: RoadStep[], trace: ReturnType<typeof traceElevatedRoad>) {
  const { spans, points } = trace;
  const arc = cumulativeArc(points);
  // 斜线恰穿格角时会出现零长过渡格。两侧各借四分之一段弧长，车速和桥墩间距保持平滑。
  function join(i: number): ElevatedCurveKnot {
    const s = (spans[i - 1].s0 + 2 * spans[i].s0 + spans[i].s1) / 4;
    const p = pointAtArc(points, arc, s);
    const before = pointAtArc(points, arc, s - 0.1);
    const after = pointAtArc(points, arc, s + 0.1);
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    return { ...p, tx: (after.x - before.x) / length, ty: (after.y - before.y) / length };
  }
  const deck = (s?: RoadStep) => s?.kind === 'build' && !s.layer.ramp;
  for (const [i, step] of steps.entries()) {
    if (step.kind !== 'build' || step.layer.ramp) continue;
    const { x, y, inDir, outDir } = spans[i];
    const local = (p: ElevatedCurveKnot) => ({ ...p, x: p.x - x, y: p.y - y });
    const from = ELEVATED_OPPOSITE[inDir];
    step.layer.curve = {
      from, to: outDir,
      a: deck(steps[i - 1]) ? local(join(i)) : deckEdgeKnot(from, true),
      b: deck(steps[i + 1]) ? local(join(i + 1)) : deckEdgeKnot(outDir, false),
    };
  }
}

function obstacle(tile: Tile): string {
  if (tile.elevated?.ramp) return '已有坡道';
  if (tile.elevated) return isElevatedRoadKind(tile.elevated) ? `已有 ${formatLevel(deckLevel(tile.elevated))} 高架` : '有高架轨道';
  const type = tile.building.type;
  if (type === 'water') return '是水面';
  if (type === 'rail') return '有铁路';
  if (isCarRoadType(type)) return tile.roadEdgeId && !elevatedAnchor(tile, 1)
    ? '位于斜路或路口，需对准车行道端点或直线段' : '已有道路';
  if (isRoadType(type)) return '是慢行道，需接机动车道或空地';
  return '有建筑或设施';
}

/** 入口和出口按用途定向，联络匝道按拖动方向定向。预览、扣款和联机重放共享此规划。 */
export function planElevatedRoad(
  grid: Tile[][], path: readonly ElevatedPathPoint[], tool: ElevatedRoadTool, money = Infinity,
): ElevatedRoadPlan {
  const first = path[0];
  const last = path[path.length - 1];
  if (!first || !last || path.length > 4 * grid.length) return { ok: false, reason: '请在地图内选择高架两端' };
  const { height: endHeight = 1, startHeight, access = 'both' } = first;
  const keepDeck = access === 'both' && first.keepDeck === true;
  if (!validHeights(startHeight, endHeight, access, keepDeck) || !['both', 'entrance', 'exit', 'link'].includes(access)) {
    return { ok: false, reason: '高架高度或通行方式无效' };
  }
  const profile = deckProfile(grid, first, last, access, keepDeck, endHeight, startHeight);
  const { height, transition } = profile;
  if (access === 'link' && (!transition || (first.startHeight === undefined && height !== endHeight))) {
    return { ok: false, reason: '起点和终点需分别点在两条不同高度的高架主线上' };
  }
  const slopeLength = rampSpan(height, transition?.base);
  if (path.some(p => !grid[p.y]?.[p.x]) || (first.bend && !validControl(first.bend, grid.length))) {
    return { ok: false, reason: '请在地图内铺设高架' };
  }
  const location = (i: number) => i === 0 ? '起点' : i === path.length - 1 ? '终点' : `从起点数第 ${i + 1} 格`;
  for (const [i, { x, y }] of path.entries()) {
    const error = terrainBuildError(grid, x, y, 1, 1, 'elevated');
    if (error) return { ok: false, reason: `${location(i)}，${error}` };
  }
  const dx = Math.sign(last.x - first.x), dy = Math.sign(last.y - first.y);
  const trace = first.bend === undefined ? null : traceElevatedRoad(grid, first, last, first.bend, profile, keepDeck);
  if (trace) {
    if (trace.spans.length !== path.length || path.some((p, i) => p.x !== trace.spans[i].x || p.y !== trace.spans[i].y) ||
        new Set(path.map(p => p.x + p.y * grid.length)).size !== path.length) {
      return { ok: false, reason: '弯道太急或与自身重叠，请拉开两端、调整弯曲点' };
    }
  } else if ((path.length > 1 && Math.abs(dx) + Math.abs(dy) !== 1) ||
      path.some((p, i) => p.x !== first.x + i * dx || p.y !== first.y + i * dy)) {
    return { ok: false, reason: '请保持路径连续' };
  }
  const point = (i: number) => {
    if (path[i]) return path[i];
    const edge = i < 0 ? first : last;
    const next = path[i < 0 ? 1 : path.length - 2];
    return { x: 2 * edge.x - next.x, y: 2 * edge.y - next.y };
  };
  const at = (i: number) => {
    const p = point(i);
    return grid[p.y]?.[p.x];
  };
  const type = ELEVATED_ROAD_TOOLS[tool];
  const steps: RoadStep[] = path.map(() => ({ kind: 'build', layer: { type, height } }));
  let slopes = 0;
  let travel: 1 | -1 | undefined;
  if (path.length === 1) {
    // 单击只允许补齐两段高架之间的缺口。
    if (access !== 'both') return { ok: false, reason: '请从地面路拖到同层高架或反向拖动' };
    if (transition || !profile.start || !profile.end) {
      return { ok: false, reason: `起点和终点高度不同，请再拉长 ${slopeLength + 1} 格接坡` };
    }
    const links = elevatedRoadConnections(grid, grid.length, first.x, first.y, height);
    if (Object.values(links).filter(Boolean).length < 2) {
      return { ok: false, reason: keepDeck ? '请从起点再拖出至少 1 格桥面' : '请拖动选择终点，单击只可修补高架缺口' };
    }
  } else {
    // 可以点在已有路上，也可以从与它相接的第一格开始拖。
    const end = (i: number, step: 1 | -1) => {
      const { existing, landing, slope } = roadEnd(
        k => at(i + k * step), path.length, i === 0 ? profile.start : profile.end, keepDeck,
        transition && (i === 0) === transition.uphill,
      );
      if (transition) {
        // 两端各保留一格平桥。空地上需补建真实桥头，已有同高主线原样保留。
        const level = slope ? transition.base : height;
        steps[i] = elevatedAnchor(at(i), level) === 'deck'
          ? { kind: 'existing', level } : { kind: 'build', layer: { type, height: level } };
      } else {
        for (let k = 0; k < existing; k++) steps[i + k * step] = { kind: 'existing', level: slope ? 0 : height };
        if (landing && existing < path.length) steps[i + existing * step] = { kind: 'landing' };
      }
      return { i, step, offset: existing + Number(landing), slope, landing };
    };
    const ends = [end(0, 1), end(path.length - 1, -1)];
    if (access === 'link') travel = 1;
    else if (access !== 'both') {
      if (ends[0].slope === ends[1].slope) return { ok: false, reason: ends[0].slope
        ? `起点或终点需接入 ${formatLevel(height)} 高架主线` : '起点或终点需接地面机动车道或留空地落坡' };
      // 入口永远上行，出口永远下行，拖动顺序不改变箭头。
      travel = (access === 'entrance') === ends[0].slope ? 1 : -1;
    }
    const slopesNeeded = ends.filter(e => e.slope);
    const needsDeck = slopesNeeded.length > 0 && ends.every(e => e.slope || (keepDeck && !e.offset));
    const required = ends[0].offset + ends[1].offset + slopeLength * slopesNeeded.length + Number(needsDeck);
    const missing = Math.max(required - path.length, trace?.shortBy ?? 0);
    if (missing > 0) {
      if (!slopesNeeded.length) return { ok: false, reason: '已有高架，无需重复建造' };
      const side = slopesNeeded.length === 2 ? '起点和终点各' : location(slopesNeeded[0].i);
      const rise = transition ? `${formatLevel(transition.base)} 至 ${formatLevel(height)}` : `桥面高 ${formatLevel(height)}`;
      return { ok: false, reason: `${rise}，${side}需 ${slopeLength} 格缓坡，请沿坡向再拉长 ${missing} 格` };
    }
    for (const { i, step, offset, landing } of ends) {
      if (!landing) continue;
      const tile = at(i + step * (offset - 1));
      if (!canPlaceSlope(tile)) return { ok: false, reason: `${location(i)}引道处${obstacle(tile)}，请留 1 格空地` };
    }
    for (const { i, step, offset, slope } of ends) {
      if (!slope) continue;
      slopes++;
      const foot = point(i + step * (offset - 1));
      const top = point(i + step * (offset + slopeLength));
      const sx = (top.x - foot.x) / (slopeLength + 1), sy = (top.y - foot.y) / (slopeLength + 1);
      if (Math.abs(sx) !== 1 && Math.abs(sy) !== 1) {
        return { ok: false, reason: `${location(i)}需连续 ${slopeLength} 格直坡，请把弯曲点移到坡顶以外` };
      }
      for (let part = 0; part < slopeLength; part++) {
        const index = i + step * (offset + part);
        if (!canPlaceSlope(at(index))) {
          return { ok: false, reason: `${location(i)}缓坡第 ${part + 1} 格${obstacle(at(index))}，需连续 ${slopeLength} 格空地` };
        }
        steps[index] = {
          kind: 'build',
          layer: {
            type, height, ...(transition ? { baseLevel: transition.base } : {}), ramp: 'both', slopeIndex: part, slopeLength,
            slopePart: part === 0 ? 'low' : part === slopeLength - 1 ? 'high' : undefined,
            axis: sx ? 'ns' : 'ew', flipped: (sx || sy) < 0,
          },
        };
      }
    }
  }

  let cost = 0;
  for (const [i, step] of steps.entries()) {
    if (step.kind === 'existing') continue;
    if (step.kind === 'landing') {
      cost += TOOL_INFO.road.cost;
      continue;
    }
    const tile = at(i);
    const level = deckLevel(step.layer);
    const existing = elevatedAt(tile, level);
    if (isElevatedRoadKind(existing) && !existing.ramp) {
      if (travel || existing.oneWay) return { ok: false, reason: '出入口仅可在端点接入同层高架' };
      steps[i] = { kind: 'existing', level };
      continue;
    }
    if ((tile.elevated && (!isElevatedRoadKind(tile.elevated) || tile.elevated.ramp)) ||
        !canElevateOver(tile.building.type)) {
      return { ok: false, reason: `${location(i)}${obstacle(tile)}，请调整路线` };
    }
    const ground = tile.building.type;
    if ((isRoadType(ground) || ground === 'bridge' || ground === 'rail' || tile.hasRailOverlay) &&
        levelMeters(level) < MIN_CLEARANCE_METERS) {
      const surface = ground === 'rail' || tile.hasRailOverlay ? '铁路' : '地面道路';
      return { ok: false, reason: `${location(i)}跨越${surface}，桥面仅高 ${formatLevel(level)}，需至少 ${MIN_CLEARANCE_METERS} 米净空` };
    }
    const layers = roadLayers(tile);
    if (layers.length >= MAX_DECKS) {
      return { ok: false, reason: `${location(i)}已有 ${MAX_DECKS} 层桥面，请绕行` };
    }
    for (const layer of layers) {
      const other = deckLevel(layer);
      const gap = Math.abs(levelKey(other) - levelKey(level)) / 10;
      if (gap < MIN_CLEARANCE_METERS) {
        return { ok: false, reason: `${location(i)}与 ${formatLevel(other)} 桥面仅相差 ${gap} 米，需至少 ${MIN_CLEARANCE_METERS} 米净空` };
      }
    }
    if (travel) {
      const side = (p: Pt): ElevatedDir => p.x < tile.x ? 'north' : p.x > tile.x ? 'south' : p.y < tile.y ? 'east' : 'west';
      step.layer.oneWay = { from: side(point(i - travel)), to: side(point(i + travel)) };
    }
    cost += TOOL_INFO[tool].cost;
  }
  if (!cost) return { ok: false, reason: '已有高架，无需重复建造' };
  if (!canAffordMoney(money, cost)) return { ok: false, reason: `资金不足，整段需 $${cost.toLocaleString()}` };
  if (trace) setDeckCurves(steps, trace);
  return { ok: true, steps, cost, slopes };
}
