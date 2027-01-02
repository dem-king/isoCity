import {
  activeElevatedCurve, deckEdgeKnot, deckLevel, elevatedAt, elevatedCurvePoint, elevatedRoadConnections, elevatedSurfaceAt,
  ELEVATED_DIR_STEP, ELEVATED_DIRS, ELEVATED_OPPOSITE, isElevatedRoadKind, rampHeightAt, rampHighDirection,
  rampIndex, rampLength, rampTravelDirection, type ElevatedDir,
} from '@/games/isocity/elevated';
import { isRoadType } from '@/lib/roadTypes';
import type { ElevatedLayer, Tile } from '@/types/game';
import { ROAD_HALF_WIDTH } from '../streetDimensions';
import type { Instance } from './landscape';
import { GUIDE_SIGN_TOP, type GuideSign } from './guideSigns';

export const DECK_HEIGHT = .36;
// Pavement offset shared with vehicle tires and pedestrian feet.
export const PAVEMENT_HEIGHT = .006;
const GIRDER = .061;
export type DeckSection = { x: number; z: number; y: number; tx: number; tz: number; half: number };
type DeckSurface = {
  indices: number[];
  vertex(x: number, y: number, z: number, color: number): number;
};

const white = 0xf3f1df, amber = 0xf2bd4b;
const FLARE_STEPS = 8;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const directed = (e: ElevatedLayer) => !!e.oneWay || e.ramp === 'up' || e.ramp === 'down';
function halfWidth(e: ElevatedLayer) {
  return directed(e) ? ROAD_HALF_WIDTH.road_ramp : ROAD_HALF_WIDTH[isElevatedRoadKind(e) ? e.type : 'road'];
}

/** Only ground ramps meet the small offset of the ground pavement. */
export function rampHeight3D(e: ElevatedLayer, progressFromLow: number) {
  const height = rampHeightAt(e, progressFromLow);
  return DECK_HEIGHT * height + (e.baseLevel ? 0 : PAVEMENT_HEIGHT * (1 - height / deckLevel(e)));
}

/** 施工预览和落位共用世界坐标断面。y 是相对路基的高度，地形由顶点着色前的投影补齐。 */
export function deckSections(grid: Tile[][], x: number, z: number, e: ElevatedLayer, selectedAxis?: 'x' | 'y'): DeckSection[][] {
  const level = deckLevel(e);
  const y = DECK_HEIGHT * level;
  const half = halfWidth(e);
  if (e.ramp) {
    const { dx, dy } = ELEVATED_DIR_STEP[rampHighDirection(e)];
    const at = (i: number) => grid[z + i * dy]?.[x + i * dx];
    const index = rampIndex(e), count = rampLength(e);
    const foot = at(-index - 1);
    const lower = e.baseLevel && elevatedAt(foot, e.baseLevel);
    const top = elevatedAt(at(count - index), level);
    const lowHalf = directed(e) ? half : lower && isElevatedRoadKind(lower) ? halfWidth(lower)
      : ROAD_HALF_WIDTH[isRoadType(foot?.building.type) ? foot.building.type : 'road'];
    const highHalf = !directed(e) && isElevatedRoadKind(top) ? halfWidth(top) : half;
    const steps = count === 1 ? 2 : 6;
    const base = e.baseLevel ? DECK_HEIGHT * e.baseLevel : PAVEMENT_HEIGHT;
    return [Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps, height = rampHeight3D(e, t);
      const rise = y > base ? (height - base) / (y - base) : (index + t) / count;
      return { x: x + dx * (t - .5), z: z + dy * (t - .5), tx: dx, tz: dy,
        y: height, half: lerp(lowHalf, highHalf, rise) };
    })];
  }
  const adjacent = elevatedRoadConnections(grid, grid.length, x, z, level);
  const arms = ELEVATED_DIRS.filter(dir => adjacent[dir]);
  const junction = arms.length >= 3;
  function widthAt(dir: ElevatedDir) {
    const { dx, dy } = ELEVATED_DIR_STEP[dir];
    const neighbor = elevatedSurfaceAt(grid[z + dy]?.[x + dx], level);
    if (!isElevatedRoadKind(neighbor)) return half;
    if (directed(e) || directed(neighbor)) return ROAD_HALF_WIDTH.road_ramp;
    return neighbor.ramp ? half : (half + halfWidth(neighbor)) / 2;
  }
  let curve = e.curve && activeElevatedCurve(grid, x, z, level);
  // 加建支路后桥面让出路口，原路仍按保存的进出口贯穿此格。
  if (selectedAxis && junction && e.curve) {
    const { from, to } = e.curve;
    curve = { from, to, a: deckEdgeKnot(from, true), b: deckEdgeKnot(to, false) };
  }
  if (!curve && arms.length === 2 && ELEVATED_OPPOSITE[arms[0]] !== arms[1]) {
    const from = e.oneWay?.from ?? arms[0], to = e.oneWay?.to ?? arms[1];
    curve = { from, to, a: deckEdgeKnot(from, true), b: deckEdgeKnot(to, false) };
  }
  if (curve) {
    const a = widthAt(curve.from), b = widthAt(curve.to);
    return [Array.from({ length: 9 }, (_, i) => {
      const p = elevatedCurvePoint(curve, i / 8);
      return { x: x + p.x, z: z + p.y, tx: p.tx, tz: p.ty, y, half: lerp(a, b, i / 8) };
    })];
  }
  function section(dir: ElevatedDir, along: number, width: number): DeckSection {
    const { dx, dy } = ELEVATED_DIR_STEP[dir];
    return { x: x + dx * along, z: z + dy * along, tx: dx, tz: dy, half: width, y };
  }
  if (junction) {
    // 交叉口中心不设隔离带。分流口使用匝道的净宽，避免两侧护栏伸入主线。
    const axis = selectedAxis === 'y' ? 'west' : 'south';
    const center = [section(axis, -half, half), section(axis, half, half)];
    const exits = selectedAxis ? arms.filter(dir => dir === axis || dir === ELEVATED_OPPOSITE[axis]) : arms;
    return [center, ...exits.map(dir => {
      const width = widthAt(dir);
      if (width === ROAD_HALF_WIDTH.road_ramp && !directed(e) && width < half) {
        // A pair of quadratic fillets tangent to the through shoulder at the mouth
        // and to the ramp at the seam. Keep the whole apron inside the junction tile.
        const spread = half - width;
        const run = Math.min(.5 - half, 1.8 * spread);
        const path = Array.from({ length: FLARE_STEPS + 1 }, (_, i) => {
          const t = i / FLARE_STEPS;
          return section(dir, half + run * t * t, width + spread * (1 - t) ** 2);
        });
        if (run < .5 - half) path.push(section(dir, .5, width));
        return path;
      }
      return [section(dir, half, Math.min(half, width)), section(dir, .5, width)];
    })];
  }
  const to = e.oneWay?.to ?? arms[0] ?? 'south', from = ELEVATED_OPPOSITE[to];
  return [[section(to, adjacent[from] ? -.5 : -half, widthAt(from)), section(to, 0, half),
    section(to, adjacent[to] ? .5 : half, widthAt(to))]];
}

// Sweep a pair of profile vertices along the same centreline as the traffic. Reversing the
// profile reverses the normal, e.g. for the soffit and the outer side of a concrete barrier.
function band(mesh: DeckSurface, sections: DeckSection[], color: number,
  profile: (half: number) => [number, number, number, number]) {
  for (let i = 0; i < sections.length; i++) {
    const { x, z, y, tx, tz, half } = sections[i];
    const [a, h, b, k] = profile(half);
    // Near the footing a full-depth girder would protrude through the terrain.
    const depth = Math.min(1, y * .6 / GIRDER);
    const v = mesh.vertex(x - tz * a, y + (h < 0 ? h * depth : h), z + tx * a, color);
    mesh.vertex(x - tz * b, y + (k < 0 ? k * depth : k), z + tx * b, color);
    if (i) mesh.indices.push(v - 2, v - 1, v + 1, v - 2, v + 1, v);
  }
}

function edgeProtection(mesh: DeckSurface, path: DeckSection[], side: number) {
  // Deep box girder with a light coping, darker outside fascia and a sloping inner face.
  band(mesh, path, 0x939fa6, h => [side * (h + .018), side > 0 ? .045 : -.055,
    side * (h + .018), side > 0 ? -.055 : .045]);
  band(mesh, path, 0x5c6770, h => [side * (h + .018), side > 0 ? -.055 : -GIRDER,
    side * (h + .018), side > 0 ? -GIRDER : -.055]);
  band(mesh, path, 0xd7d9d4, h => [side * (h + .0105) - .0075, .045, side * (h + .0105) + .0075, .045]);
  band(mesh, path, 0xadb3b1, h => [side * h + Math.min(side, 0) * .003, side > 0 ? 0 : .045,
    side * h + Math.max(side, 0) * .003, side > 0 ? .045 : 0]);
  band(mesh, path, white, h => [side * (h - .026) - .005, .002, side * (h - .026) + .005, .002]);
}

// At the mouth the local guardrail tangent turns a full quarter circle, while
// the pavement cross-sections stay parallel. Offset the curb normal to its edge.
function flareGuard(path: DeckSection[], side: number) {
  const end = path[FLARE_STEPS];
  const spread = path[0].half - end.half;
  const run = Math.hypot(end.x - path[0].x, end.z - path[0].z);
  return path.map(({ x, z, y, tx, tz, half }, i) => {
    const t = Math.min(1, i / FLARE_STEPS);
    const along = run * t, across = -side * spread * (1 - t);
    const len = Math.hypot(along, across);
    return { x: x - side * tz * half, z: z + side * tx * half, y, half: 0,
      tx: (tx * along - tz * across) / len, tz: (tz * along + tx * across) / len };
  });
}

function surface(mesh: DeckSurface, path: DeckSection[], e: ElevatedLayer, part?: 'center' | 'flare') {
  band(mesh, path, e.type === 'highway' ? 0x3e454d : 0x4a5056, h => [-h, 0, h, 0]);
  band(mesh, path, 0x616d77, h => [h + .018, -GIRDER, -h - .018, -GIRDER]);
  if (part === 'center') return;
  for (const side of [-1, 1]) edgeProtection(mesh, part === 'flare' ? flareGuard(path, side) : path, side);
  if (directed(e)) return;
  if (e.type === 'road') {
    band(mesh, path, amber, () => [-.007, .002, .007, .002]);
    return;
  }
  band(mesh, path, 0x252f35, () => [-.025, .001, .025, .001]);
  band(mesh, path, 0xb9bdbb, () => [-.014, .002, .014, .002]);
  for (const side of [-1, 1]) {
    band(mesh, path, amber, () => [side * .033 - .004, .002, side * .033 + .004, .002]);
    // Two evenly spaced lane dashes on long straights, curved approaches and grades.
    const n = path.length - 1;
    for (let i = 0; i < n; i += Math.ceil(n / 2)) {
      const a = path[i], b = path[i + 1];
      const stripe = n <= 2 ? [a, { ...b, x: lerp(a.x, b.x, .45), y: lerp(a.y, b.y, .45),
        z: lerp(a.z, b.z, .45), half: lerp(a.half, b.half, .45) }] : path.slice(i, i + 3);
      band(mesh, stripe, white, h => [side * h * .54 - .005, .002, side * h * .54 + .005, .002]);
    }
  }
}

function arrow(mesh: DeckSurface, path: DeckSection[], sign: number) {
  const mid = Math.floor(path.length / 2);
  const a = path[mid - 1], b = path[mid + 1];
  if (!a || !b || Math.hypot(path[0].x - path.at(-1)!.x, path[0].z - path.at(-1)!.z) < .32) return;
  const { x, y, z, tx, tz } = path[mid];
  const slope = (b.y - a.y) / (Math.hypot(b.x - a.x, b.z - a.z) || 1);
  const point = (u: number, v: number) => mesh.vertex(x + sign * (tx * u - tz * v),
    y + .004 + sign * slope * u, z + sign * (tz * u + tx * v), white);
  const i = point(-.112, -.013);
  point(-.112, .013);
  point(.011, .013);
  point(.011, -.013);
  point(.01, -.055);
  point(.01, .055);
  point(.114, 0);
  mesh.indices.push(i, i + 1, i + 2, i, i + 2, i + 3, i + 4, i + 5, i + 6);
}

function pier(grid: Tile[][], tile: Tile, e: ElevatedLayer, p: DeckSection, structures: Instance[]) {
  // Let the higher span bridge the crossing. Piers must never stand on another deck, a road or rail.
  const below = grid[Math.round(p.z)]?.[Math.round(p.x)];
  if (tile.elevated !== e || !below || (below.elevated && deckLevel(below.elevated) < deckLevel(e)) ||
      !['grass', 'tree', 'water'].includes(below.building.type) || p.y < .04) return;
  const { x, z, y, half, tx, tz } = p;
  const yaw = Math.atan2(-tz, tx);
  const bottom = below.building.type === 'water' ? -.17 : -.012;
  const width = half * 1.66;
  if (y < .16) {
    const top = y - Math.min(GIRDER, y * .6);
    structures.push([x, (bottom + top) / 2, z, .13, top - bottom, width, 0x939da2, yaw]);
    return;
  }
  const cap = y - .081;
  structures.push(
    [x, (bottom + cap) / 2, z, .091, cap - bottom, .112, 0x939da2, yaw],
    [x, bottom + .027, z, .159, .054, .186, 0x838d92, yaw],
    [x, cap, z, .118, .042, width, 0xa0aaaf, yaw],
  );
}

// A taper on the through road, with the point facing upstream at an exit, downstream at a merge.
function split(mesh: DeckSurface, tile: Tile, e: ElevatedLayer, dir: ElevatedDir, exit: boolean, signs: GuideSign[]) {
  const { dx, dy } = ELEVATED_DIR_STEP[dir];
  const y = deckLevel(e) * DECK_HEIGHT;
  const half = halfWidth(e);
  const x = tile.x, z = tile.y;
  const sign = exit ? 1 : -1;
  const guide = (u: number, v: number, du: number, dv: number) => {
    const len = Math.hypot(du, dv);
    return { x: x + dy * u * sign + dx * v, z: z - dx * u * sign + dy * v, y, half: .005,
      tx: (dy * du * sign + dx * dv) / len, tz: (-dx * du * sign + dy * dv) / len };
  };
  const paint = (line: DeckSection[]) => band(mesh, line, white, h => [-h, .003, h, .003]);
  // The turning guide bends into the ramp. The striped gore is on the other
  // side of that lane, mirrored when the ramp merges onto the through road.
  const start = half * .52, reach = Math.min(.35, half * 1.2 - .12);
  const lateral = (t: number) => .12 + reach * (1 - t) ** 2;
  const along = (t: number) => start + (.5 - start) * t * t;
  const curve = (t: number, side: number) => guide(side * lateral(t), along(t),
    -side * reach * (1 - t), (.5 - start) * t);
  paint(Array.from({ length: 13 }, (_, i) => curve(i / 12, 1)));
  for (let i = 0; i < 12; i += 4) paint([curve(i / 12, -1), curve((i + 1) / 12, -1), curve((i + 2) / 12, -1)]);
  const stripe = (u: number, v: number, a: number, b: number) =>
    paint([guide(u, v, a - u, b - v), guide(a, b, a - u, b - v)]);
  const tip = Math.sqrt((half * .9 - start) / (.5 - start));
  stripe(lateral(0), start, lateral(tip), along(tip));
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    stripe(lateral(tip * t), along(tip * t), lerp(lateral(0), lateral(tip), t), lerp(start, along(tip), t));
  }
  const overhead = tile.upperRoads?.some(other => {
    const gap = deckLevel(other) * DECK_HEIGHT - y;
    return gap > 0 && gap < GUIDE_SIGN_TOP + GIRDER + .01;
  });
  if (exit && e.type === 'highway' && !overhead) {
    // At a right-hand exit the oncoming tangent is the branch normal, not its direction of travel.
    signs.push({ x: x - dy * .45 + dx * (half - .17), z: z + dx * .45 + dy * (half - .17),
      y, tx: dy, tz: -dx, kind: 'diverge' });
  }
}

export function drawInterchangeDeck(mesh: DeckSurface, grid: Tile[][], tile: Tile,
  e: ElevatedLayer, structures: Instance[], signs: GuideSign[]) {
  const { x, y: z } = tile;
  const parts = deckSections(grid, x, z, e);
  const path = parts[0];
  const junction = parts.length > 1;
  surface(mesh, path, e, junction ? 'center' : undefined);
  if (junction) {
    const level = deckLevel(e);
    const conn = elevatedRoadConnections(grid, grid.length, x, z, level);
    let arm = 1;
    for (const dir of ELEVATED_DIRS) {
      const { dx, dy } = ELEVATED_DIR_STEP[dir];
      const half = halfWidth(e);
      const guard = (a: number, b: number) => {
        edgeProtection(mesh, [a, b].map(s => ({
          x: x + dy * s, z: z - dx * s, y: level * DECK_HEIGHT, tx: dy, tz: -dx, half,
        })), 1);
      };
      if (!conn[dir]) {
        guard(-half, half);
        continue;
      }
      const neighbor = elevatedSurfaceAt(grid[z + dy]?.[x + dx], level);
      const access = neighbor && directed(neighbor);
      const path = parts[arm++];
      surface(mesh, path, access ? neighbor : e, access && path.length > 2 ? 'flare' : undefined);
      if (access) {
        const exit = neighbor.oneWay ? neighbor.oneWay.from === ELEVATED_OPPOSITE[dir] : neighbor.ramp === 'down';
        split(mesh, tile, e, dir, exit, signs);
      }
    }
  }
  const mid = path[Math.floor(path.length / 2)];
  const p = junction ? { ...mid, x, z } : mid;
  if ((x + z) % 2 === 0 || junction || e.ramp) pier(grid, tile, e, p, structures);
  if (!directed(e)) return;
  const direction = ELEVATED_DIR_STEP[e.oneWay?.to ?? rampTravelDirection(e)];
  const sign = direction.dx * p.tx + direction.dy * p.tz > 0 ? 1 : -1;
  arrow(mesh, path, sign);
  if (e.ramp && rampIndex(e) === (sign > 0 ? 0 : rampLength(e) - 1)) {
    signs.push({ x: p.x, z: p.z, y: p.y, tx: p.tx * sign, tz: p.tz * sign,
      kind: e.baseLevel ? 'link' : sign > 0 ? 'entrance' : 'exit' });
  }
}
