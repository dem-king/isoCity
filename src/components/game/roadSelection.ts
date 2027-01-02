import { deckLevel } from '@/games/isocity/elevated';
import { roadNameChoices, type RoadNameChoice, type RoadNameTarget } from '@/games/isocity/roadNames';
import { getFreeRoadTileGeoms, nearestOnPolyline, type Pt, type RoadEdge, type RoadNet } from '@/games/isocity/roadNet';
import type { GameState, Tile } from '@/types/game';
import type { SamplePoint } from './toolSampling';

type RoadState = Pick<GameState, 'grid' | 'roadNet'>;
export type RoadSelection =
  | { layer: 'vector'; net: RoadNet; edges: RoadEdge[] }
  | { layer: 'ground' | 'elevated'; kind: RoadNameChoice['kind']; cells: NonNullable<RoadNameChoice['cells']> };

/** 穿过路口时只连接两侧，不在内部的切分节点画圆头。 */
export function streetEnds(edges: RoadEdge[]) {
  const degree = new Map<string, number>();
  for (const { a, b } of edges) {
    for (const node of [a, b]) degree.set(node, (degree.get(node) ?? 0) + 1);
  }
  return (node: string) => degree.get(node) === 1;
}

export function roadKey(target: RoadNameTarget) {
  return target.layer === 'vector' ? 'vector:' + target.streetId : target.layer + (target.height ?? 0) + target.axis;
}

export function selectRoad(point: SamplePoint, target: RoadNameTarget): SamplePoint {
  const elevated = target.layer === 'elevated';
  return { x: point.x, y: point.y, roadKey: roadKey(target), elevated, deckHeight: elevated ? target.height : undefined };
}

function onLayer(tile: Tile, point: SamplePoint, choices: RoadNameChoice[]) {
  const height = tile.elevated && (point.elevated ?? true)
    ? point.deckHeight ?? deckLevel(tile.upperRoads?.at(-1) ?? tile.elevated) : 0;
  return choices.filter(({ target }) => (target.layer === 'elevated' ? target.height : 0) === height);
}

export function roadOptions(state: RoadState, point: SamplePoint) {
  const { x, y } = point;
  const choices = roadNameChoices(state, x, y);
  const roads = choices.length ? onLayer(state.grid[y][x], point, choices) : [];
  const selected = roads.find(c => roadKey(c.target) === point.roadKey) ?? roads[0];
  return { choices, selected };
}

/** 同格先分层，再按点击位置距中心线的距离选方向。正好点在交点时沿用面板顺序。 */
export function pickRoad(state: RoadState, point: SamplePoint, hit: Pt): SamplePoint {
  const { x, y } = point;
  const tile = state.grid[y]?.[x];
  if (!tile) return point;
  const choices = onLayer(tile, point, roadNameChoices(state, x, y));
  if (!choices.length) return point;
  let best = choices[0], distance = Infinity;
  if (choices.length > 1) {
    const geoms = getFreeRoadTileGeoms(state.roadNet, x, y);
    for (const choice of choices) {
      const t = choice.target;
      let d = Infinity;
      if (t.layer === 'vector') {
        for (const { edgeId, pts } of geoms) {
          if ((state.roadNet?.edges[edgeId].streetId ?? edgeId) !== t.streetId) continue;
          const path = Array.from({ length: pts.length / 2 }, (_, i) => ({ x: pts[2 * i], y: pts[2 * i + 1] }));
          d = Math.min(d, nearestOnPolyline(path, hit.x, hit.y).dist);
        }
      } else d = Math.abs(t.axis === 'x' ? hit.y - y : hit.x - x);
      if (d < distance) { distance = d; best = choice; }
    }
  }
  return selectRoad(point, best.target);
}

// 拆分过路口的自由路仍属于同一笔。按不可变路网缓存，移动鼠标时不用扫描全城。
const streets = new WeakMap<RoadNet, Map<string, RoadEdge[]>>();
function streetEdges(net: RoadNet, id: string) {
  let index = streets.get(net);
  if (!index) {
    index = new Map();
    for (const edge of Object.values(net.edges)) {
      const key = edge.streetId ?? edge.id;
      const edges = index.get(key);
      if (edges) edges.push(edge);
      else index.set(key, [edge]);
    }
    streets.set(net, index);
  }
  return index.get(id);
}

export function roadSelection(state: RoadState, point: SamplePoint): RoadSelection | undefined {
  const { selected: choice } = roadOptions(state, point);
  if (!choice) return;
  const { target, cells, kind } = choice;
  if (target.layer === 'vector') {
    const net = state.roadNet;
    const edges = net && streetEdges(net, target.streetId);
    if (net && edges) return { layer: 'vector', net, edges };
  } else if (cells) return { layer: target.layer, kind, cells };
}

export function roadContains(road: RoadSelection, point: SamplePoint) {
  const { x, y, elevated, deckHeight } = point;
  if ((road.layer === 'elevated') !== !!elevated) return false;
  if (road.layer === 'vector') {
    return getFreeRoadTileGeoms(road.net, x, y).some(g => road.edges.includes(road.net.edges[g.edgeId]));
  }
  return road.cells.some(c => c.x === x && c.y === y && (!deckHeight || c.height === deckHeight));
}
