import { deckLevel, isElevatedRoadKind, rampLength, type DeckLevel, type RoadAccess } from '@/games/isocity/elevated';
import { formatLevel, levelKey } from '@/games/isocity/roadHeight';
import { buildElevatedRoadPath, elevatedAnchor, type ElevatedPathPoint, type ElevatedRoadPlan } from '@/games/isocity/elevatedRoadPlan';
import { tileOfCoord, type FreeRoadDraft, type Pt, type RoadNet } from '@/games/isocity/roadNet';
import { isMotorRoadEndpoint } from '@/games/isocity/roadNet/travel';
import type { Tile } from '@/types/game';

export function sketchAnchor(tile: Tile | undefined, height: DeckLevel, access: RoadAccess, keepDeck = false) {
  const top = tile?.upperRoads?.at(-1) ?? tile?.elevated;
  const anchor = elevatedAnchor(tile, height);
  if (access !== 'both' && anchor !== 'deck') {
    if (isElevatedRoadKind(top) && !top.ramp && !top.oneWay) {
      return { label: formatLevel(deckLevel(top)) + ' 主线', level: deckLevel(top), attached: true };
    }
  }
  if (anchor === 'deck') return { label: formatLevel(height) + ' 主线', level: height, attached: true };
  if (anchor === 'road' && access !== 'link') return { label: '地面路', level: 0 as const, attached: true };
  if (access === 'link') return { label: '请选择高架主线', level: 0 as const, attached: false };
  return access === 'both' && keepDeck && height > 0
    ? { label: '新建 ' + formatLevel(height) + ' 桥面', level: height, attached: false }
    : { label: '自动接地', level: 0 as const, attached: false };
}

/** 高架按整格施工，但自由路的路头可能正好落在格边。只在光标附近查找可接入的车道。 */
export function snapElevatedPoint(
  grid: Tile[][], net: RoadNet | undefined, point: Pt, tile: Pt, height: DeckLevel, access: RoadAccess, keepDeck = false,
): Pt {
  const here = grid[tile.y]?.[tile.x];
  if (!here || sketchAnchor(here, height, access).attached) return tile;
  // 不要把玩家明确指向的建筑或尚未补上的一格桥面挪到旁边。
  if (here.building.type !== 'grass' && here.building.type !== 'tree' && !here.roadEdgeId) return tile;
  let best = tile, distance = Infinity;
  for (let y = tile.y - 1; y <= tile.y + 1; y++) for (let x = tile.x - 1; x <= tile.x + 1; x++) {
    const candidate = grid[y]?.[x];
    if (!candidate) continue;
    const target = sketchAnchor(candidate, height, access);
    if (!target.attached) continue;
    let d = Math.hypot(point.x - x, point.y - y);
    const end = !target.level && isMotorRoadEndpoint(candidate);
    const edge = end && candidate.roadEdgeId && net?.edges[candidate.roadEdgeId];
    if (edge && net) for (const id of [edge.a, edge.b]) {
      const node = net.nodes[id];
      if (node && tileOfCoord(node.x) === x && tileOfCoord(node.y) === y) {
        d = Math.min(d, Math.hypot(node.x - point.x, node.y - point.y));
      }
    }
    const range = keepDeck && access === 'both' && !target.level ? .58 : end ? 1.15 : target.level ? .91 : .79;
    if (d < range && d < distance) {
      distance = d;
      best = { x, y };
    }
  }
  return best;
}

export function approachHeight(grid: Tile[][], draft: { ax: number; ay: number; bx: number; by: number },
                               height: DeckLevel, access: RoadAccess) {
  if (access !== 'entrance' && access !== 'exit') return height;
  const a = sketchAnchor(grid[draft.ay]?.[draft.ax], height, access);
  const b = sketchAnchor(grid[draft.by]?.[draft.bx], height, access);
  return a.level || b.level || height;
}

// 只在端点匹配点中的桥面，途中的交叉保持玩家设定的高度。
// 接地时，一端点中已有桥面就从该高度落坡。保留桥面时，两端可以分别指定。
export function sketchElevatedPath(grid: Tile[][], draft: FreeRoadDraft, height: DeckLevel,
                                   access: RoadAccess, keepDeck: boolean, startHeight: DeckLevel,
                                   hitStart?: DeckLevel, hitEnd?: DeckLevel) {
  if (access === 'both' && keepDeck) {
    // 端点指定接地时，若实际点中的是可连接的桥面，仍优先连接该桥。
    return buildElevatedRoadPath(grid, draft, hitEnd ?? height, access, true, hitStart ?? startHeight);
  }
  if ((access === 'link' || access === 'both') && hitStart && hitEnd) {
    return buildElevatedRoadPath(grid, draft, hitEnd, access, false, hitStart);
  }
  const target = hitStart ?? hitEnd ?? approachHeight(grid, draft, height, access);
  return buildElevatedRoadPath(grid, draft, target, access);
}

export function describeElevatedPlan(plan: ElevatedRoadPlan, path: ElevatedPathPoint[], grid: Tile[][], height: DeckLevel,
                                      access: RoadAccess, keepDeck: boolean) {
  if (!plan.ok) return plan.reason;
  const end = (i: number) => {
    const { x, y } = path[i];
    const step = plan.steps[i];
    if (step.kind === 'landing') return '自动接地';
    if (step.kind === 'build') return step.layer.ramp ? '接地' : formatLevel(deckLevel(step.layer));
    return step.level ? sketchAnchor(grid[y][x], step.level, access, keepDeck).label : '地面路';
  };
  const labels = [end(0), end(path.length - 1)];
  if (access === 'both' && plan.slopes === 2) labels.splice(1, 0, formatLevel(height || path[0].startHeight || 1));
  const direction = access === 'entrance' ? '地面 → ' + formatLevel(height) : access === 'exit' ? formatLevel(height) + ' → 地面'
    : labels.join(access === 'link' ? ' → ' : ' ↔ ');
  const slope = plan.steps.find(step => step.kind === 'build' && step.layer.ramp);
  let grade = '';
  if (slope?.kind === 'build') {
    // 坡面有缓入和缓出，按实际坡长计算平均坡度。每格 20 米。
    const e = slope.layer;
    const rise = (levelKey(deckLevel(e)) - levelKey(e.baseLevel ?? 0)) / 10;
    grade = ' · 平均坡度 ' + Number((rise * 100 / (20 * rampLength(e))).toFixed(2)) + '%';
  }
  return direction + grade + ' · ' + path.length + ' 格 · $' + plan.cost.toLocaleString();
}

