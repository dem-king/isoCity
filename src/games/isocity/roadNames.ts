import { copyWorldGrid } from './freeBuildings';
import type { GameState, Tile } from '@/types/game';
import { isRoadBridgeTrack, isRoadType, ROAD_DIRECTION_OFFSETS, type RoadBuildingType, type RoadDirection } from '@/lib/roadTypes';
import {
  deckLevel, elevatedAt, elevatedSurfaceAt, ELEVATED_OPPOSITE, isElevatedRoadKind, roadLayers,
  rampHighDirection, rampIndex, rampLength, rampLowDirection, type DeckLevel,
} from './elevated';
import { getFreeRoadTileGeoms } from './roadNet/cache';

export const ROAD_NAME_LIMIT = 32;
type Axis = 'x' | 'y';
type RoadLayer = 'ground' | 'elevated';
type Cell = { x: number; y: number; axis: Axis };
type NamedCell = Cell & { height: DeckLevel };
type GridTarget = Cell & { layer: RoadLayer; height?: DeckLevel };
export type RoadNameTarget = { layer: 'vector'; streetId: string } | GridTarget;
export type RoadNameChoice = {
  target: RoadNameTarget;
  /** 网格道路改名实际覆盖的格子，供选中预览共用。 */
  cells?: NamedCell[];
  name: string;
  kind: RoadBuildingType;
  direction: { x: number; y: number };
};
const axes: Record<Axis, RoadDirection[]> = { x: ['north', 'south'], y: ['east', 'west'] };
const axisOf = (dir: RoadDirection): Axis => ROAD_DIRECTION_OFFSETS[dir].dx ? 'x' : 'y';

export function normalizeRoadName(text: string): string {
  return Array.from(text.replace(/\s+/gu, ' ').trim()).slice(0, ROAD_NAME_LIMIT).join('').trim();
}

function gridKind(tile: Tile | undefined, layer: RoadLayer, height?: DeckLevel) {
  if (!tile) return;
  if (layer === 'elevated') {
    const deck = elevatedAt(tile, height ?? deckLevel(tile.elevated));
    return isElevatedRoadKind(deck) ? deck.type : undefined;
  }
  if (tile.roadEdgeId) return;
  const b = tile.building;
  if (b.type === 'bridge' && isRoadBridgeTrack(b.bridgeTrackType)) return 'road';
  if (isRoadType(b.type)) return b.type;
}

function directions(tile: Tile, layer: RoadLayer, axis: Axis, height: DeckLevel): RoadDirection[] {
  const deck = layer === 'elevated' ? elevatedAt(tile, height) : undefined;
  const curve = deck?.curve ?? deck?.oneWay;
  if (curve) return axisOf(curve.from) === axis ? [curve.from, curve.to] : [];
  const fixed = layer === 'elevated' ? deck?.ramp && deck.axis
    : tile.building.type === 'bridge' && tile.building.bridgeOrientation;
  return fixed && (fixed === 'ns' ? 'x' : 'y') !== axis ? [] : axes[axis];
}

function streetKind(grid: Tile[][], { x, y, axis, layer, height }: GridTarget) {
  const here = gridKind(grid[y]?.[x], layer, height);
  if (!here || layer === 'elevated') return here;
  const dx = Number(axis === 'x'), dy = 1 - dx;
  const at = (u: number, v: number) => gridKind(grid[y + v]?.[x + u], layer);
  const adjacent = at(dx, dy);
  return adjacent && adjacent === at(-dx, -dy) && at(dy, dx) === here && at(-dy, -dx) === here ? adjacent : here;
}

// Only walk along the selected street. The two axes at a crossing, and the deck
// and ground underneath it, can each carry their own name.
function traceStreet(grid: Tile[][], target: GridTarget): NamedCell[] {
  // Old rename actions omit height. Change levels only at an actual grade,
  // never where the same road moves between elevated and upperRoads.
  const { x, y, axis, layer, height = deckLevel(grid[y]?.[x]?.elevated) } = target;
  const kind = streetKind(grid, target);
  if (!kind) return [];
  const start = directions(grid[y][x], layer, axis, height);
  if (!start.length) return [];
  const branch = layer === 'elevated' && !!elevatedAt(grid[y][x], height)?.oneWay;
  const cells: NamedCell[] = [{ x, y, axis, height }];
  const visited = new Set([y * grid.length + x]);
  for (const first of start) {
    let dir = first, px = x, py = y, level = height;
    while (true) {
      const current = layer === 'elevated' ? elevatedAt(grid[py][px], level) : undefined;
      if (current?.ramp && rampIndex(current) === 0 && dir === rampLowDirection(current)) {
        if (!current.baseLevel) break;
        level = current.baseLevel;
      }
      const { dx, dy } = ROAD_DIRECTION_OFFSETS[dir];
      px += dx;
      py += dy;
      const tile = grid[py]?.[px];
      if (!tile || visited.has(py * grid.length + px)) break;
      const entry = ELEVATED_OPPOSITE[dir];
      const deck = layer === 'elevated' ? elevatedSurfaceAt(tile, level) : undefined;
      if (!!deck?.oneWay !== branch) break;
      if (deck?.ramp && !current?.ramp) {
        const low = deck.baseLevel === level;
        if (entry !== (low ? rampLowDirection(deck) : rampHighDirection(deck)) ||
            rampIndex(deck) !== (low ? 0 : rampLength(deck) - 1)) break;
        level = deckLevel(deck);
      }
      const curve = deck?.curve ?? deck?.oneWay;
      const nextAxis = curve ? axisOf(curve.from) : axisOf(dir);
      if (streetKind(grid, { x: px, y: py, layer, height: level, axis: nextAxis }) !== kind) break;
      const exits = directions(tile, layer, nextAxis, level);
      if (!exits.includes(entry)) break;
      cells.push({ x: px, y: py, axis: nextAxis, height: level });
      visited.add(py * grid.length + px);
      dir = exits[0] === entry ? exits[1] : exits[0];
    }
  }
  return cells;
}

export function roadNameChoices(state: Pick<GameState, 'grid' | 'roadNet'>, x: number, y: number): RoadNameChoice[] {
  const { grid, roadNet } = state;
  const tile = grid[y]?.[x];
  if (!tile) return [];
  const choices: RoadNameChoice[] = [];
  if (roadNet && (tile.roadEdgeId || tile.roadTravel !== undefined)) {
    const seen = new Set<string>();
    for (const g of getFreeRoadTileGeoms(roadNet, x, y)) {
      const edge = roadNet.edges[g.edgeId];
      const streetId = edge.streetId ?? edge.id;
      if (seen.has(streetId)) continue;
      seen.add(streetId);
      const i = g.pts.length - 2;
      choices.push({ target: { layer: 'vector', streetId }, name: edge.roadName ?? '', kind: edge.kind,
        direction: { x: g.pts[i] - g.pts[0], y: g.pts[i + 1] - g.pts[1] } });
    }
  }
  for (const deck of [undefined, ...roadLayers(tile)]) {
    const layer: RoadLayer = deck ? 'elevated' : 'ground';
    const height = deck && deckLevel(deck);
    const kind = gridKind(tile, layer, height);
    if (!kind) continue;
    const names = (deck ?? tile.building).roadNames;
    const runs = (['x', 'y'] as const).map(axis => {
      const target = { x, y, axis, layer, ...(height && { height }) };
      return { target, cells: traceStreet(grid, target) };
    });
    const isolated = runs.every(r => r.cells.length <= 1);
    const fallback = runs.find(r => r.cells.length && names?.[r.target.axis]) ?? runs.find(r => r.cells.length);
    for (const run of runs) {
      const { target, cells } = run;
      const axis = target.axis;
      if (!cells.length || (cells.length === 1 && !names?.[axis] && !(isolated && run === fallback))) continue;
      const curve = deck?.curve;
      const direction = curve ? { x: curve.b.x - curve.a.x, y: curve.b.y - curve.a.y }
        : { x: Number(axis === 'x'), y: Number(axis === 'y') };
      choices.push({ target, cells, name: names?.[axis] ?? '', kind: streetKind(grid, target) ?? kind, direction });
    }
  }
  return choices;
}

export function renameRoad(state: GameState, target: RoadNameTarget, text: string): GameState {
  if (typeof text !== 'string' || !target) return state;
  const name = normalizeRoadName(text) || undefined;
  const net = state.roadNet;
  if (target.layer === 'vector') {
    if (!net) return state;
    const edges = { ...net.edges };
    let changed = false;
    for (const edge of Object.values(edges)) {
      if ((edge.streetId ?? edge.id) !== target.streetId || edge.roadName === name) continue;
      edges[edge.id] = { ...edge, roadName: name };
      changed = true;
    }
    return changed ? { ...state, roadNet: { ...net, edges } } : state;
  }
  if ((target.layer !== 'ground' && target.layer !== 'elevated') ||
      (target.axis !== 'x' && target.axis !== 'y')) return state;
  const grid = copyWorldGrid(state.grid);
  let changed = false;
  for (const { x, y, axis, height } of traceStreet(state.grid, target)) {
    const tile = grid[y][x];
    const road = target.layer === 'ground' ? tile.building : elevatedAt(tile, height);
    if (!road || road.roadNames?.[axis] === name) continue;
    const names = { ...road.roadNames };
    if (name) names[axis] = name;
    else delete names[axis];
    const roadNames = names.x || names.y ? names : undefined;
    if (grid[y] === state.grid[y]) grid[y] = grid[y].slice();
    if (target.layer === 'ground') grid[y][x] = { ...tile, building: { ...tile.building, roadNames } };
    else if (tile.elevated && road === tile.elevated) grid[y][x] = { ...tile, elevated: { ...tile.elevated, roadNames } };
    else grid[y][x] = { ...tile, upperRoads: tile.upperRoads?.map(e => e === road ? { ...e, roadNames } : e) };
    changed = true;
  }
  return changed ? { ...state, grid } : state;
}
