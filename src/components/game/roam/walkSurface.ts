import { siteTile } from '@/games/isocity/freeBuildings';
import { amenityFloor } from './amenityFloor';
import { transportFloor } from './assetPacks/transport/walking';
import type { GameState } from '@/types/game';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { roadLayers } from '@/games/isocity/elevated';
import { isParkingBuildingType } from '@/games/isocity/types/parking';
import { isRoadType } from '@/lib/roadTypes';
import { deckSections, PAVEMENT_HEIGHT, type DeckSection } from './interchange';
import { createBuildingOriginFinder } from '../buildingHelpers';
import { buildingEntrance, type Entrance, type VisitPose } from '../entrances';
import { buildingLot, roadsideLotAt } from '../roadsideLots';
import { roadHeightAt } from '../terrainProjection';
import { isTraversableTileForMode } from '../utils';
import { cameraFloorLevel } from './camera';
import { SHAFT, elevatorPlan, floorEntrance } from './elevator';
import { walkOpening } from './assetPacks/industrial/bay';
import { drawRoom } from './interiorGeometry';

type Grid = GameState['grid'];
export type WalkPosition = { x: number; y: number; z: number; visit: VisitPose | null };

// Same sole offset and eye height as the pedestrian model in followCamera.
const EYE = PAVEMENT_HEIGHT + .082;
const RADIUS = .018;
const STEP = .015;

function entranceAt(grid: Grid, col: number, row: number) {
  if (grid[row]?.[col]?.building.freeLot) return null;
  if (grid[row]?.[col]?.building.type !== 'empty') return buildingEntrance(grid, col, row);
  const lot = createBuildingOriginFinder(grid, grid.length)(col, row);
  return lot && buildingEntrance(grid, lot.originX, lot.originY);
}

// Reuse the renderer's wall, glazing, desk and bookshelf dimensions. Local
// boxes are shared across simulation ticks, including rotated/mirrored lots.
type Box = { x: number; z: number; halfX: number; halfZ: number };
const obstacles = new Map<string, Box[]>();
function roomBoxes(e: Entrance) {
  const key = [e.type, e.variant, e.width, e.depth, e.floor].join('/');
  const cached = obstacles.get(key);
  if (cached) return cached;
  const boxes: Box[] = [];
  drawRoom((x, y, z, w, h, d) => {
    if (y + h / 2 < .028 || y - h / 2 > .1) return;
    boxes.push({ x, z, halfX: w / 2 + RADIUS, halfZ: d / 2 + RADIUS });
  }, { entrance: e, paint: 0, proxy: [], powered: false });
  obstacles.set(key, boxes);
  return boxes;
}

function atDoor(e: Entrance, x: number, z: number, floor: number, previous?: WalkPosition): WalkPosition | null {
  const dx = x - e.threshold.x, dz = z - e.threshold.z;
  const sin = Math.sin(e.yaw), cos = Math.cos(e.yaw);
  const side = (dx * cos - dz * sin) * e.mirror, front = dx * sin + dz * cos;
  const inside = front < 0;
  const prior = previous?.visit;
  const same = prior && prior.entrance.x === e.x && prior.entrance.y === e.y && prior.entrance.type === e.type;
  // Only a short step through the jambs can change sides. In particular a
  // flight ending on a roof cannot spawn inside the room under it.
  if (inside !== !!(same && prior.inside) && (!same || Math.abs(front) > STEP + 1e-6)) return null;
  // Restrict industrial lots to the surveyed aisle, including the apron.
  // Leave the central loading lane clear for moving trucks.
  if (e.civic && !inside && Math.abs(side) > e.civic.doorWidth / 2 - RADIUS) return null;
  if (e.bay && (Math.abs(side) > e.width / 2 - RADIUS ||
      (e.bay.motor && side < .067))) return null;
  const doorway = e.bay ? e.bay.width / 2 - RADIUS : e.door === 'revolve' ? .024 : e.door === 'swing' ? .022 : .04;
  const sweep = e.door === 'swing' ? front > -.068 && front < .03 : Math.abs(front) < .048;
  if (e.floor && !inside) return null;
  if (!e.floor && sweep && Math.abs(side) > doorway) return null;
  if (elevatorPlan(e) && Math.abs(side) < SHAFT.halfWidth + RADIUS &&
      front + e.v < SHAFT.landing - 1e-6) return null;
  if (inside && (Math.abs(side) > e.width / 2 || front < -e.depth)) return null;
  // Only the front path leads through the additional wings of these lots.
  if (!inside && (e.variant === 'villa' || e.variant === 'tower') && Math.abs(side) > .16) return null;
  if (roomBoxes(e).some(b => Math.abs(side - b.x) < b.halfX && Math.abs(front - b.z) < b.halfZ)) return null;
  const t = Math.max(0, Math.min(1, (.17 - Math.hypot(side, front)) / .09));
  const mx = x - (previous?.x ?? x), mz = z - (previous?.z ?? z);
  const speed = Math.hypot(mx, mz);
  const lift = inside ? e.threshold.lift : Math.max(e.threshold.lift, floor);
  const visit: VisitPose = {
    x, z, lift, entrance: e, inside, followed: true, journeyId: -1, open: e.floor ? 0 : e.bay ? walkOpening(front) : t * t * (3 - 2 * t),
    dx: speed ? mx / speed : -sin, dz: speed ? mz / speed : -cos, moving: !!speed, slope: 0, seated: false,
    activity: speed ? (mx * sin + mz * cos > 0 ? 'exit' : 'enter') : prior?.activity ?? 'enter',
  };
  return { x, z, y: lift + .082, visit };
}

// Use the same endpoint cross-sections as the actual mesh. This keeps the
// walking width correct for highway tapers and single-lane ramps as well.
function stripHeight(path: DeckSection[], x: number, z: number, inset: number) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if ((x - a.x) * a.tx + (z - a.z) * a.tz < -1e-7 ||
        (x - b.x) * b.tx + (z - b.z) * b.tz > 1e-7) continue;
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const half = a.half + (b.half - a.half) * t;
    if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) <= half - inset) {
      return a.y + (b.y - a.y) * t - PAVEMENT_HEIGHT;
    }
  }
}

function sample(grid: Grid, x: number, z: number, previous?: WalkPosition, height = Infinity): WalkPosition | null {
  const level = previous?.visit?.entrance;
  if (level?.floor) {
    const entry = buildingEntrance(grid, level.x, level.y);
    if (!entry || entry.type !== level.type || entry.yaw !== level.yaw || level.mirror !== entry.mirror) return null;
    return atDoor(floorEntrance(entry, level.floor), x, z, 0, previous);
  }
  const col = Math.round(x), row = Math.round(z);
  const tile = grid[row]?.[col];
  if (!tile || Math.min(x, z) < -.5 + RADIUS || Math.max(x, z) > grid.length - .5 - RADIUS) return null;
  const { building, terrainSpan } = tile;
  const { type } = building;
  const floor = cameraFloorLevel(grid, x, z) * TERRAIN_STEP_3D;
  const road = roadHeightAt(grid, x, z, true) * TERRAIN_STEP_3D;
  const u = x - col, v = z - row;
  const stand = (lift: number): WalkPosition => ({ x, z, y: lift + EYE, visit: null });
  if (tile.elevated) {
    // Drop onto the highest deck below a flying camera. While walking choose
    // the closest surface to the previous foot position, including the ground.
    const reference = previous ? previous.y - EYE - road : height - road;
    let best: number | undefined, blocked = false;
    for (const layer of roadLayers(tile)) {
      const paths = deckSections(grid, col, row, layer);
      for (let i = 0; i < paths.length; i++) {
        const h = stripHeight(paths[i], x, z, !i && paths.length > 1 ? 0 : RADIUS);
        if (h === undefined) continue;
        if (h < .12) blocked = true;
        if (previous ? (h < .035 || Math.abs(reference - h) < Math.abs(reference - (best ?? 0)))
          : h <= reference && (best === undefined || h > best)) best = h;
        break;
      }
    }
    if (best !== undefined) return stand(road + best);
    if (blocked) return null;
  }
  const lot = roadsideLotAt(grid, x, z);
  const lotType = lot && siteTile(grid, lot.x, lot.y)?.building.type;
  if ((!lot && building.freeLot) || lotType === 'park') return stand(floor);
  if (lot && lotType && !isParkingBuildingType(lotType)) {
    const e = buildingEntrance(grid, lot.x, lot.y);
    return e && atDoor(e, x, z, floor, previous);
  }
  const amenity = lot ? undefined : amenityFloor(grid,x,z);
  if (amenity !== undefined) return amenity === null ? null : stand(amenity - PAVEMENT_HEIGHT);
  const transit = transportFloor(grid, x, z, previous ? previous.y - .082 : Number.isFinite(height) ? height : undefined, lot ?? null);
  if (transit !== undefined) return transit === null ? null : stand(transit - PAVEMENT_HEIGHT);
  if (lot) return null;
  if (type === 'bridge' || terrainSpan === 'bridge') {
    const lateral = building.bridgeOrientation === 'ew' ? u : v;
    if (Math.abs(lateral) > .21 || !isTraversableTileForMode(grid, grid.length, col, row, 'pedestrian')) return null;
    return stand(road);
  }
  if (type === 'water' || tile.terrainWater || terrainSpan === 'tunnel') return null;
  if (isRoadType(type) || isTraversableTileForMode(grid, grid.length, col, row, 'pedestrian')) {
    return stand(Math.max(floor, road));
  }
  if (type === 'grass' || type === 'tree' || type.startsWith('tree_') || type === 'rail' || type === 'park') {
    return stand(floor);
  }
  const entrance = entranceAt(grid, col, row);
  if (entrance && buildingLot(grid, entrance.x, entrance.y)) return stand(floor);
  return entrance && atDoor(entrance, x, z, floor, previous);
}

/** Prefer a nearby street when dropping from the build camera. A low flight
 * can instead land at its exact coordinates, including below an overpass. */
export function startWalk({ grid }: GameState, x: number, z: number, height?: number): WalkPosition | null {
  const col = Math.max(0, Math.min(grid.length - 1, Math.round(x)));
  const row = Math.max(0, Math.min(grid.length - 1, Math.round(z)));
  const direct = sample(grid, x, z, undefined, height);
  if (direct && (height !== undefined || grid[row][col].elevated ||
      isTraversableTileForMode(grid, grid.length, col, row, 'pedestrian'))) return direct;
  const lot = roadsideLotAt(grid, x, z);
  const entry = lot ? buildingEntrance(grid, lot.x, lot.y) : entranceAt(grid, col, row);
  if (entry) {
    const approach = sample(grid, entry.outside.x, entry.outside.z);
    if (approach) return approach;
  }
  let best = direct;
  let score = best ? 9 : Infinity;
  function consider(a: number, b: number) {
    if (!grid[b]?.[a]) return;
    const d = (a - x) ** 2 + (b - z) ** 2 + (isTraversableTileForMode(grid, grid.length, a, b, 'pedestrian') ? 0 : 9);
    if (d >= score) return;
    const candidate = sample(grid, a, b);
    if (candidate) { best = candidate; score = d; }
  }
  consider(col, row);
  for (let r = 1; r < grid.length && (r - .5) ** 2 <= score; r++) {
    for (let i = -r; i < r; i++) {
      consider(col + i, row - r);
      consider(col - i, row + r);
      consider(col - r, row - i);
      consider(col + r, row + i);
    }
  }
  return best;
}

export function moveWalk(state: GameState, current: WalkPosition, dx: number, dz: number): WalkPosition {
  const { grid } = state;
  // Recheck even at rest: the simulation or a co-op player may change a lot.
  const valid = sample(grid, current.x, current.z, current) ?? startWalk(state, current.x, current.z);
  if (!valid) return { ...current, visit: null };
  let at = valid;
  // Subdivide the short transfer through a station lift. A normal 30 cm
  // stride would rise 87 cm here, exceeding the deck-edge guard below.
  const station = (x:number,z:number) => grid[Math.round(z)]?.[Math.round(x)]?.elevated?.type === 'station';
  const stepLength = station(at.x,at.z) || station(at.x+dx,at.z+dz) ? .01 : STEP;
  const steps = Math.ceil(Math.hypot(dx, dz) / stepLength);
  function step(x: number, z: number) {
    const next = sample(grid, x, z, at);
    if (!next && !at.visit) {
      // Slide along the kerb towards the marked path when the player aims
      // straight at a loading door. Never cross the truck lane on the lot.
      const lot = roadsideLotAt(grid, x, z);
      const e = lot ? buildingEntrance(grid, lot.x, lot.y) : entranceAt(grid, Math.round(x), Math.round(z));
      if (e?.bay?.motor) {
        const s = Math.sin(e.yaw), c = Math.cos(e.yaw);
        const u = (at.x - e.threshold.x) * c - (at.z - e.threshold.z) * s;
        const v = (at.x - e.threshold.x) * s + (at.z - e.threshold.z) * c;
        const stepIn = (at.x - x) * s + (at.z - z) * c;
        if (stepIn > 1e-6 && v >= e.bay.apron - 1e-6 && Math.abs(u) <= e.width / 2) {
          const slide = Math.max(-stepIn, Math.min(stepIn, e.bay.walk * e.mirror - u));
          return sample(grid, at.x + c * slide, at.z - s * slide, at);
        }
      }
    }
    if (!next && at.visit && at.visit.open > .9) {
      // When pushing straight into an open door, slide along its jamb just as
      // we slide along walls. Never pull the player in from beyond the opening.
      const { yaw, threshold } = at.visit.entrance;
      const s = Math.sin(yaw), c = Math.cos(yaw);
      const side = (at.x - threshold.x) * c - (at.z - threshold.z) * s;
      const forward = (x - at.x) * s + (z - at.z) * c;
      if (Math.abs(side) < .062 && (at.visit.inside ? forward > 0 : forward < 0)) {
        const slide = Math.sign(side) * Math.min(Math.abs(side), Math.abs(forward));
        return sample(grid, at.x - c * slide, at.z + s * slide, at);
      }
    }
    // Even the lowest one-metre span has an impassable curb at its side.
    const maxStep = grid[Math.round(at.z)]?.[Math.round(at.x)]?.elevated ? .035 : .05;
    return next && (next.visit || at.visit || Math.abs(next.y - at.y) < maxStep) ? next : null;
  }
  for (let i = 0; i < steps; i++) {
    const x = at.x + dx / steps, z = at.z + dz / steps;
    const next = step(x, z) ?? (dx && dz ? step(x, at.z) ?? step(at.x, z) : null);
    if (!next) break;
    at = next;
  }
  return at;
}
