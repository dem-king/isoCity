import { siteTile } from '@/games/isocity/freeBuildings';
import { freeLotTouchesCell } from '@/games/isocity/freeLots';
import type { Building, BuildingType, Tile } from '@/types/game';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { isRoadType, ROAD_TYPE_META } from '@/lib/roadTypes';
import { getBuildingSize } from '@/lib/simulation';
import { foundationLevel, roadHeightAt } from './terrainProjection';
import type { RoadNet } from '@/games/isocity/roadNet';
import { bindRoadsideLots, frontageAt, roadsideLot } from './roadsideLots';
import { ROAD_HALF_WIDTH } from './streetDimensions';
import { industrialBay } from './roam/assetPacks/industrial/access';
import { hasIndustrialDoor, walkOpening, type Bay } from './roam/assetPacks/industrial/bay';
import { isRoadTile, isTraversableTileForMode } from './utils';
import { isVilla, villaCurb } from './villaParking';
import { selectSpriteSource } from './buildingSprite';
import { FORECOURT, civicPlan, civicSeats, hasCivicDoor, type CivicActivity, type CivicPlan } from './cityLife/civicPlans';
import { DOOR_WALK_SECONDS, visitPhase } from './cityLife/visit';
import { PEDESTRIAN_APPROACH_TIME, PEDESTRIAN_BUILDING_ENTER_TIME } from './constants';
import {
  elevatorPlan, elevatorSeconds, floorEntrance, homeLiftSeconds, manualElevatorPose,
  residentFloor, roomPoint, secondWorkstation, type ElevatorState,
} from './roam/elevator';
import type { Pedestrian } from './types';

type Cell = { x: number; y: number };
export type PortalPoint = { x: number; z: number; lift: number };
type Direction = { dx: number; dz: number };
type Place = 'home' | 'shop' | 'restaurant' | 'office' | 'workshop' | 'civic';
type Activity = 'browse' | 'queue' | 'checkout' | 'work' | 'dine' | 'rest';
export interface Entrance extends Cell {
  type: BuildingType;
  kind: Place;
  bay?: Bay;
  civic?: CivicPlan;
  forecourt?: { centre: PortalPoint; walk: PortalPoint; emergency?: PortalPoint };
  variant: 'villa' | 'bookshop' | 'tower' | 'bistro' | 'cottage' | 'standard';
  door: 'slide' | 'revolve' | 'swing';
  /** +v faces the street. Mirror the local u axis before rotating. */
  yaw: number;
  mirror: 1 | -1;
  base: number;
  cx: number;
  cz: number;
  /** Local door centre and clear room dimensions behind it, in tiles. */
  u: number;
  v: number;
  width: number;
  depth: number;
  threshold: PortalPoint;
  inside: PortalPoint;
  outside: PortalPoint;
  sidewalk: PortalPoint;
  access: Cell;
  approach: PortalPoint[];
  floor: number;
  residenceModel?: string;
  stations: Record<Activity, PortalPoint>;
}

export interface VisitPose extends PortalPoint, Direction {
  entrance: Entrance;
  journeyId: number;
  followed?: boolean;
  inside: boolean;
  moving: boolean;
  seated: boolean;
  slope: number;
  open: number;
  activity: Activity | CivicActivity | 'enter' | 'exit';
  elevator?: ElevatorState;
}

// Keep the full turn between the road graph node and the gate clear. The
// lateral offset can exceed half a tile on an even-width mirrored parcel.
export function blocksDriveway(e: Entrance, x: number, z: number, margin = 0) {
  if (!e.forecourt) return false;
  const { centre, emergency } = e.forecourt;
  const s = Math.sin(e.yaw), c = Math.cos(e.yaw);
  const dx = x - e.access.x, dz = z - e.access.y;
  const across = dx * c - dz * s;
  const end = (centre.x - e.access.x) * c - (centre.z - e.access.y) * s;
  const ambulance = emergency ? (emergency.x - e.access.x) * c - (emergency.z - e.access.y) * s : 0;
  const side = -(dx * s + dz * c);
  return side > 0 && side < .5 && across > Math.min(0, end, ambulance) - .23 - margin &&
    across < Math.max(0, end, ambulance) + .23 + margin;
}

const venues: Partial<Record<BuildingType, Place>> = {
  house_small: 'home', house_medium: 'home', mansion: 'home', apartment_low: 'home',
  apartment_high: 'home', terrace_villa: 'home', pool_villa: 'home', solar_house: 'home',
  slate_cottage: 'home', brick_apartments: 'home', color_block_homes: 'home',
  shop_small: 'shop', shop_medium: 'shop', surf_shop: 'shop', neighborhood_mall: 'shop', mall: 'shop',
  corner_bistro: 'restaurant', retro_diner: 'restaurant', bubble_cafe: 'restaurant',
  office_low: 'office', office_high: 'office', glass_office: 'office', finance_tower: 'office',
  office_building_small: 'office',
};

export function entranceKind(type: BuildingType) {
  return venues[type] ?? (hasCivicDoor(type) ? 'civic' : hasIndustrialDoor(type) ? 'workshop' : null);
}

export function exteriorVariant(b: Building, gx: number, gz: number): Entrance['variant'] {
  if (b.abandoned || (b.constructionProgress ?? 100) < 100) return 'standard';
  if (b.type === 'pool_villa') return 'villa';
  if (b.type === 'finance_tower') return 'tower';
  if (b.type === 'corner_bistro') return 'bistro';
  if (b.type === 'house_small') return 'cottage';
  if (b.style && b.style !== 'sprites4') return 'standard';
  if (b.type !== 'mansion' && b.type !== 'shop_small') return 'standard';
  const { variant: cell } = selectSpriteSource(b.type, b, gx, gz);
  if (cell?.row === 0 && cell.col === 1) return b.type === 'mansion' ? 'villa' : 'bookshop';
  return 'standard';
}

const directions = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
interface PathStep extends Cell, Direction { prev?: PathStep; distance: number }

/** Prefer a real frontage over diagonally adjacent intersections. For a setback
 * lot, search through open ground only. A neighbouring wall is never a shortcut. */
function accessPath(grid: Tile[][], x: number, y: number, type: BuildingType, bay?: Bay, civic?: CivicPlan) {
  // 自由地块没有临街面时不能从其存档格另外寻找入口。
  if (siteTile(grid, x, y)?.building.freeLot) return null;
  const { width, height } = getBuildingSize(type, grid, x, y);
  const road = (tx: number, ty: number) => !grid[ty]?.[tx]?.terrainSpan &&
    isTraversableTileForMode(grid, grid.length, tx, ty, 'pedestrian');
  const curb = isVilla(type) && villaCurb(grid, x, y);
  if (curb && road(curb.x, curb.y)) {
    const dx = curb.x < x ? -1 : curb.x >= x + width ? 1 : 0;
    const dz = curb.y < y ? -1 : curb.y >= y + height ? 1 : 0;
    return { ...curb, dx, dz, distance: 1 } as PathStep;
  }
  // Match the exact lateral offset of an asymmetric or mirrored loading door.
  // Prefer a road usable by both pedestrians and motor vehicles.
  if (bay || civic) {
    let first: PathStep | undefined;
    const u = (bay ?? civic!).u * (siteTile(grid, x, y)?.building.flipped ? -1 : 1);
    for (const [dx, dz] of directions) {
      const tx = Math.round(x + (width - 1) / 2 + dz * u + dx * (width + 1) / 2);
      const ty = Math.round(y + (height - 1) / 2 - dx * u + dz * (height + 1) / 2);
      if (!road(tx, ty)) continue;
      const hit: PathStep = { x: tx, y: ty, dx, dz, distance: 1 };
      if ((!civic && !bay?.motor) || isRoadTile(grid, grid.length, tx, ty)) return hit;
      first ??= hit;
    }
    if (first) return first;
  }
  const queue: PathStep[] = [];
  const seen = new Set<number>();
  const check = (tx: number, ty: number, dx: number, dz: number, prev?: PathStep) => {
    const t = grid[ty]?.[tx];
    if (!t || seen.has(ty * grid.length + tx) || t.terrainSpan) return;
    const step: PathStep = { x: tx, y: ty, dx, dz, prev, distance: (prev?.distance ?? 0) + 1 };
    if (road(tx, ty)) return step;
    seen.add(ty * grid.length + tx);
    if (step.distance < 4 && !t.elevated?.ramp && (t.building.type === 'grass' || t.building.type === 'tree') &&
        !freeLotTouchesCell(grid, tx, ty)) queue.push(step);
  };
  for (const [dx, dz] of directions) {
    for (let i = 0; i < (dx ? height : width); i++) {
      const hit = check(x + (dx > 0 ? width : dx < 0 ? -1 : i), y + (dz > 0 ? height : dz < 0 ? -1 : i), dx, dz);
      if (hit) return hit;
    }
  }
  for (const prev of queue) for (const [a, b] of directions) {
    const hit = check(prev.x + a, prev.y + b, prev.dx, prev.dz, prev);
    if (hit) return hit;
  }
  return null;
}

/** Cheap index lookup. Do not construct rooms for the whole population. */
export function entranceAccess(grid: Tile[][], x: number, y: number): Cell | null {
  const type = siteTile(grid, x, y)?.building.type;
  if (!type || !entranceKind(type)) return null;
  if (hasIndustrialDoor(type) || hasCivicDoor(type)) return buildingEntrance(grid, x, y)?.access ?? null;
  const lot = roadsideLot(grid, x, y);
  if (lot) return isVilla(type) || type === 'finance_tower' ? buildingEntrance(grid, x, y)?.access ?? null : lot.front.access;
  const hit = accessPath(grid, x, y, type);
  return hit ? { x: hit.x, y: hit.y } : null;
}

// The first road segment fixes which side of the street the walk starts on.
// Re-evaluate on departure from the destination since the path now runs back.
export function departureSide(grid: Tile[][], x: number, y: number, path: Cell[]) {
  if (path.length < 2) return;
  const entry = buildingEntrance(grid, x, y);
  if (!entry || path[0].x !== entry.access.x || path[0].y !== entry.access.y) return;
  const [a, b] = path;
  const lot = roadsideLot(grid, x, y);
  const cross = lot ? (b.y - a.y) * lot.dx - (b.x - a.x) * lot.dz
    : (b.x - a.x) * (entry.sidewalk.z - a.y) - (b.y - a.y) * (entry.sidewalk.x - a.x);
  return cross > 0 ? 'right' : cross < 0 ? 'left' : undefined;
}

function dimensions(kind: Place, variant: Entrance['variant'], large: boolean) {
  if (variant === 'villa') return { u: -.45696, v: .1193, width: .428, depth: .8092 };
  if (variant === 'bookshop') return { u: 0, v: .2256, width: .7332, depth: .4512 };
  if (variant === 'tower') return { u: .29, v: .52, width: .44, depth: .98 };
  if (kind === 'home') return large ? { u: 0, v: .425, width: .952, depth: .85 }
    : { u: 0, v: .25, width: .56, depth: .5 };
  if (kind === 'office' && large) return { u: 0, v: .55, width: 1.28, depth: 1.10 };
  return { u: 0, v: .30, width: .74, depth: .60 };
}

const cached = new WeakMap<Tile[][], Map<number | string, Entrance | null>>();
// A map edit can reuse the grid object. Both successful and failed frontage
// searches depend on roads beyond the parcel, so expire them with the index.
export function invalidateEntrances(grid: Tile[][]) {
  cached.delete(grid);
}

// 交通和渲染可先后拿到同一快照。仅路网变化也会改变门的位置。
export function bindEntranceRoads(grid: Tile[][], net?: RoadNet, previous?: Tile[][]) {
  if (bindRoadsideLots(grid, net, previous)) invalidateEntrances(grid);
}

export function buildingEntrance(grid: Tile[][], x: number, y: number, refresh = false): Entrance | null {
  const b = siteTile(grid, x, y)?.building;
  const kind = b && entranceKind(b.type);
  if (!kind || b.abandoned || (b.constructionProgress ?? 100) < 100) return null;
  let cache = cached.get(grid);
  if (!cache) { cache = new Map(); cached.set(grid, cache); }
  const key = b.freeLot ? x + ',' + y : y * grid.length + x;
  const existing = cache.get(key);
  if (!refresh && existing !== undefined) return existing;
  const bay = kind === 'workshop' ? industrialBay(b, x, y) : undefined;
  if (kind === 'workshop' && !bay) { cache.set(key, null); return null; }
  let civic: CivicPlan | undefined;
  if (kind === 'civic') {
    const src = (!b.style || b.style === 'sprites4') &&
      selectSpriteSource(b.type, b, x, y, getDefaultBuildingStylePack());
    const cell = src && src.variantType === 'services' && src.variant;
    civic = civicPlan(b.type, cell ? `services:${cell.row}:${cell.col}` : undefined);
  }
  const lot = roadsideLot(grid, x, y);
  const { width: w, height: h } = getBuildingSize(b.type, grid, x, y);
  const variant = exteriorVariant(b, x, y);
  const { u, v, width, depth } = civic ?? bay ?? dimensions(kind, variant, w > 1 && h > 1);
  const base = foundationLevel(grid, x, y, w, h) * TERRAIN_STEP_3D;
  const cx = lot?.cx ?? x + (w - 1) / 2, cz = lot?.cz ?? y + (h - 1) / 2;
  const front = lot && frontageAt(grid, lot, (u + (bay?.walk ?? 0)) * (b.flipped ? -1 : 1));
  const path: PathStep | null = lot && front
    ? { ...front.access, dx: lot.dx, dz: lot.dz, distance: 1 }
    : accessPath(grid, x, y, b.type, bay, civic);
  if (!path) { cache.set(key, null); return null; }
  const { dx, dz } = path;
  const parkingSide = (path.x - cx) * dz - (path.y - cz) * dx;
  const mirror = (!lot && isVilla(b.type) ? parkingSide < 0 : b.flipped) ? -1 : 1;
  const local = (du: number, dv: number): PortalPoint => ({
    x: cx + (u + du) * dz * mirror + (v + dv) * dx,
    z: cz - (u + du) * dx * mirror + (v + dv) * dz, lift: base + (bay?.lift ?? .014),
  });
  const ground = (x: number, z: number): PortalPoint =>
    ({ x, z, lift: roadHeightAt(grid, x, z, true) * TERRAIN_STEP_3D });
  const road = front?.kind ?? grid[path.y][path.x].building.type;
  const lane = isRoadType(road) ? (ROAD_TYPE_META[road].sidewalk ? ROAD_HALF_WIDTH[road] + .016 : ROAD_HALF_WIDTH[road] * .58) : .195;
  const sidewalk = front ? ground(front.x - front.dx * lane, front.z - front.dz * lane)
    : ground(path.x - (path.prev ? path.x - path.prev.x : dx) * lane,
    path.y - (path.prev ? path.y - path.prev.y : dz) * lane);
  const walk = bay?.walk ?? 0;
  const outside = local(walk, Math.min(.112, (bay?.apron ?? 1) * .8));
  const approach = [sidewalk];
  for (let node = path.prev; node; node = node.prev) approach.push(ground(node.x, node.y));
  // Walk straight off the parcel before turning towards an off-centre curb.
  const gate = local(walk, (dx ? w : h) / 2 - v);
  gate.lift = Math.max(base, ground(gate.x, gate.z).lift);
  approach.push(gate, outside);
  const entrance: Entrance = {
    x, y, type: b.type, kind, variant, bay, civic, door: kind === 'home' ? 'swing' : kind === 'office' ? 'revolve' : 'slide',
    yaw: Math.atan2(dx, dz), mirror, base, cx, cz, width, depth, u, v,
    access: { x: path.x, y: path.y }, sidewalk, approach, outside,
    threshold: local(0, 0), inside: local(walk, civic ? -.083 : bay ? -.16 : -Math.min(.31 * depth, .16)), floor: 0,
    stations: {
      browse: local(-.21 * width, -.60 * depth), queue: local(.07 * width, -.58 * depth),
      checkout: local(.21 * width, -.46 * depth), dine: local(-.18 * width, -.67 * depth),
      work: bay ? local(walk, -.74 * depth) : local(.18 * width, -.67 * depth), rest: local(-.12 * width, -.61 * depth),
    },
  };
  const curb = grid[path.y][path.x];
  if (!lot && civic && (civic.hall === 'classroom' || civic.hall === 'clinic') && !path.prev &&
      Math.abs(parkingSide - mirror * u) <= .501 &&
      isRoadType(road) && ROAD_TYPE_META[road].motor && ROAD_TYPE_META[road].sidewalk &&
      !curb.roadEdgeId && !curb.hasRailOverlay && !curb.elevated?.ramp &&
      !isRoadTile(grid, grid.length, path.x + dx, path.y + dz) &&
      (isRoadTile(grid, grid.length, path.x - dz, path.y + dx) ||
       isRoadTile(grid, grid.length, path.x + dz, path.y - dx)) &&
      Math.abs(sidewalk.lift - base) < .02) {
    const inset = (dx ? w : h) / 2 - v - FORECOURT.inset;
    const centre = local(FORECOURT.across, inset);
    centre.lift = base + FORECOURT.lift;
    entrance.forecourt = { centre, walk: local(0, inset) };
    if (b.type === 'hospital') {
      const emergency = local(-FORECOURT.emergencyAcross, inset);
      emergency.lift = centre.lift;
      entrance.forecourt.emergency = emergency;
    }
  }
  if (b.type === 'apartment_high' && (!b.style || b.style === 'sprites4')) {
    const { variant, variantType } = selectSpriteSource(b.type, b, x, y, getDefaultBuildingStylePack());
    if (variant) entrance.residenceModel = [variantType, variant.row, variant.col].join(':');
  }
  cache.set(key, entrance);
  return entrance;
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

/** Sample at constant walking speed between waypoints, including non-flat lots. */
export function travel(points: PortalPoint[], progress: number, reverse = false) {
  const distance = (a: PortalPoint, b: PortalPoint) => Math.hypot(b.x - a.x, b.z - a.z);
  let length = 0;
  for (let i = 1; i < points.length; i++) length += distance(points[i - 1], points[i]);
  let cursor = length * clamp(reverse ? 1 - progress : progress);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], d = distance(a, b);
    if (d < 1e-6) continue;
    if (cursor > d && i < points.length - 1) { cursor -= d; continue; }
    const t = clamp(cursor / d), k = (reverse ? -1 : 1) / d;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, lift: a.lift + (b.lift - a.lift) * t,
      dx: (b.x - a.x) * k, dz: (b.z - a.z) * k, slope: (b.lift - a.lift) * k };
  }
  return { ...points[0], dx: 0, dz: 1, slope: 0 };
}

function indoors(entrance: Entrance, journeyId: number, activity: VisitPose['activity'], points: PortalPoint[],
                 progress: number, reverse = false): VisitPose {
  return { ...travel(points, progress, reverse), entrance, journeyId, inside: true, open: 0,
    moving: true, seated: false, activity };
}

// Keep the clock on the pedestrian. A home leg runs between the sofa and the
// foyer. A visit continues from the upper landing to its own activity stations.
function liftLeg(entry: Entrance, upper: Entrance, journeyId: number, up: boolean,
                 progress: number, duration: number, home = false): VisitPose {
  const plan = elevatorPlan(entry)!;
  const { floor, stations } = upper;
  const ride = elevatorSeconds(0, floor);
  const acrossLobby = Math.hypot(entry.inside.x - plan.landing.x, entry.inside.z - plan.landing.z) / .233;
  const suite = home ? 1.52 : 0;
  const length = acrossLobby + ride + suite;
  const elapsed = progress * length;
  const along = up ? elapsed : length - elapsed;
  const activity = up ? 'enter' : 'exit';
  if (along < acrossLobby) {
    return indoors(entry, journeyId, activity, [entry.inside, plan.landing],
      (up ? along : acrossLobby - along) / acrossLobby, !up);
  }
  if (home && along > acrossLobby + ride) {
    const t = (along - ride - acrossLobby) / suite;
    if (t >= .91) {
      return { ...stations.rest, entrance: upper, journeyId, dx: -upper.mirror * Math.cos(upper.yaw),
        dz: upper.mirror * Math.sin(upper.yaw), slope: 0, inside: true, open: 0,
        moving: false, seated: true, activity: 'rest' };
    }
    // Approach the sofa from its open end, clear of the backrest.
    const aisle = roomPoint(upper, -.21 * upper.width, -.42 * upper.depth - .12);
    return indoors(upper, journeyId, activity, [upper.inside, aisle, stations.rest],
      up ? t / .91 : 1 - t / .91, !up);
  }
  const pose = manualElevatorPose(entry, up ? 0 : floor, up ? floor : 0, elapsed - (up ? acrossLobby : suite));
  pose.journeyId = journeyId;
  pose.followed = false;
  pose.elevator!.remaining *= duration / length;
  return pose;
}

/** A visit is sampled from the live journey clock. No per-room timer or object
 * advances off-screen, and returning to a room cannot restart its occupants. */
export function interiorPose(p: Pedestrian, grid: Tile[][], road?: PortalPoint): VisitPose | null {
  const visit = visitPhase(p);
  if (!visit) return null;
  const entry = buildingEntrance(grid, visit.x, visit.y);
  if (!entry) return null;
  return sampleVisit(p, entry, visit, road);
}

export function sampleVisit(p: Pedestrian, entry: Entrance, visit: NonNullable<ReturnType<typeof visitPhase>>,
                            road?: PortalPoint): VisitPose {
  const { phase } = visit;
  let { progress } = visit;
  const journeyId = p.journey?.journeyId ?? p.id;
  const { threshold, yaw, mirror } = entry;
  if (phase !== 'inside') {
    const seconds = homeLiftSeconds(entry.type);
    if (seconds && p.state === 'exiting_door' && entry.x === p.homeX && entry.y === p.homeY) {
      const t = progress * (seconds + DOOR_WALK_SECONDS);
      if (t < seconds) return liftLeg(entry, floorEntrance(entry, residentFloor(entry, journeyId)),
        journeyId, false, t / seconds, seconds, true);
      progress = (t - seconds) / DOOR_WALK_SECONDS;
    } else if (seconds && p.state === 'entering_building' && p.returningHome) {
      const crossing = PEDESTRIAN_BUILDING_ENTER_TIME;
      const t = p.buildingEntryProgress * (seconds + crossing);
      if (t > crossing) return liftLeg(entry, floorEntrance(entry, residentFloor(entry, journeyId)),
        journeyId, true, (t - crossing) / seconds, seconds, true);
      progress = (PEDESTRIAN_APPROACH_TIME + t) / DOOR_WALK_SECONDS;
    }
    const parked = p.vehicleHandoff;
    const lot = !parked?.revoked && parked?.bay?.forecourt;
    const points = lot && lot.x === entry.x && lot.y === entry.y
      ? [lot.walk, entry.outside, threshold, entry.inside]
      : [road ?? entry.sidewalk, ...entry.approach, ...(entry.bay ? [] : [threshold]), entry.inside];
    const pose = travel(points, progress, phase === 'exit');
    const signed = (pose.x - threshold.x) * Math.sin(yaw) + (pose.z - threshold.z) * Math.cos(yaw);
    const distance = Math.hypot(pose.x - threshold.x, pose.z - threshold.z);
    const open = entry.bay ? walkOpening(signed) : smooth((.137 - distance) / .077);
    return { ...pose, entrance: entry, journeyId, inside: signed <= 0 && (entry.bay ? signed >= -.161 : distance < .17), open, moving: true, seated: false, activity: phase };
  }

  if (entry.civic) return civicVisit(p, entry, entry.civic, journeyId, progress);
  if (entry.bay) {
    const shift = Math.min(Math.max(0, entry.depth * .74 - .16), (p.visitSlot ?? 0) * .06);
    const target = { x: entry.stations.work.x + shift * Math.sin(yaw),
      z: entry.stations.work.z + shift * Math.cos(yaw), lift: threshold.lift };
    const activity = p.activity === 'shopping' ? 'browse' : 'work';
    if (progress < .18 || progress > .82) {
      const leaving = progress > .82;
      return indoors(entry, journeyId, activity, [entry.inside, target],
        (progress - (leaving ? .82 : 0)) / .18, leaving);
    }
    return { ...target, entrance: entry, journeyId, activity, inside: true, moving: false,
      seated: false, slope: 0, dx: -Math.sin(yaw), dz: -Math.cos(yaw), open: 0 };
  }
  const single: Activity = entry.kind === 'home' ? 'rest' : p.activity === 'working' || entry.kind === 'office'
    ? 'work' : entry.kind === 'restaurant' ? 'dine' : 'browse';
  const upper = floorEntrance(entry, residentFloor(entry, journeyId));
  const { inside, stations } = upper;
  // The commerce simulation reserves and charges stock at fixed fractions
  // of the stay. Use only the lead-in and tail for the trip to the sales floor.
  const leg = upper.floor ? single === 'browse' ? .124 : .134 : 0;
  if (leg && (progress < leg || progress > 1 - leg)) {
    const up = progress < leg;
    return liftLeg(entry, upper, journeyId, up, (up ? progress : progress + leg - 1) / leg, leg * p.activityDuration);
  }
  // A full visit starts and ends at the *same* landing. Queue and checkout
  // are separate stops, with enough time between them to walk to the counter.
  const stops: [Activity, number, number][] = single === 'browse'
    ? [['browse', .18, .41], ['queue', .56, .65], ['checkout', .73, .84]]
    : [[single, .18, .82]];
  let previous = inside, start = leg;
  let aisle: PortalPoint | undefined;
  for (const [activity, arrive, leave] of stops) {
    // Seats and aisles belong to the visit, not to the render order. A
    // departing customer must not move everybody else by one chair.
    const slot = p.visitSlot ?? 0;
    const secondDesk = activity === 'work' && upper.floor && entry.kind === 'office' && slot % 2;
    const station = secondDesk ? secondWorkstation(upper) : stations[activity];
    const lane = slot % 2 ? 1 : -1;
    const shift = upper.floor ? activity === 'queue' || activity === 'browse' ? lane * Math.min(.09, slot * .036) : 0
      : !slot ? 0 : activity === 'dine' && slot === 1 ? .184
      : activity === 'work' && entry.kind === 'office' && slot === 1 ? .38 * entry.depth
      : lane * Math.min(.22 * entry.depth, Math.ceil(slot / 2) * .063);
    const target = !shift ? station : { x: station.x + shift * Math.sin(yaw),
      z: station.z + shift * Math.cos(yaw), lift: station.lift };
    if ((activity === 'work' || activity === 'dine') && (progress < arrive || progress > leave)) {
      // Enter a desk from its side, not through the back of the chair.
      const direction = (inside.x - target.x) * Math.sin(yaw) + (inside.z - target.z) * Math.cos(yaw);
      const offset = direction < 0 ? -.073 : .073;
      aisle = { x: target.x + offset * Math.sin(yaw), z: target.z + offset * Math.cos(yaw), lift: target.lift };
    }
    if (progress < arrive) {
      const path = aisle ? [previous, aisle, target] : [previous, target];
      return indoors(upper, journeyId, activity, path, (progress - start) / (arrive - start));
    }
    if (progress <= leave) {
      const reverse = activity === 'browse' || activity === 'dine' || activity === 'rest' || (secondDesk && upper.width < .5);
      const sign = (reverse ? -1 : 1) * mirror;
      return { ...target, entrance: upper, journeyId, inside: true, open: 0, activity, moving: false,
        seated: activity === 'work' || activity === 'dine' || activity === 'rest',
        dx: sign * Math.cos(yaw), dz: -sign * Math.sin(yaw), slope: 0 };
    }
    previous = target;
    start = leave;
  }
  const path = aisle ? [previous, aisle, inside] : [previous, inside];
  return indoors(upper, journeyId, 'exit', path, (progress - start) / (1 - leg - start));
}

// A visitor walks down the aisle before turning towards a chair. The same
// assigned place remains theirs until the simulation releases the visit slot.
function civicVisit(p: Pedestrian, e: Entrance, plan: CivicPlan, journeyId: number, t: number): VisitPose {
  const { hall, width, depth } = plan;
  const slot = p.visitSlot ?? 0;
  const onDuty = p.activity === 'working';
  const study = hall === 'reading' || hall === 'classroom';
  const seatedArea = study || hall === 'clinic' || hall === 'community';
  const seats = civicSeats(plan);
  const seat = !onDuty && seatedArea ? seats[slot] : undefined;
  const activity: CivicActivity = onDuty ? 'duty' : hall === 'reading' ? 'read' :
    study ? 'study' : hall === 'clinic' ? 'waiting' : hall === 'community' ? 'meet' : 'visit';
  const side = slot % 2 ? 1 : -1;
  const narrow = width < .22;
  const row = Math.floor(slot / 2);
  const clinic = hall === 'clinic';
  const target = seat ?? (seatedArea
    ? { x: side * Math.min(width / 2 - .039, (clinic ? .098 : .044) + .052 * (row % 3)),
      z: -depth + (clinic ? .11 : .071) }
    : { x: side * Math.max(0, width / 2 - .075),
      z: narrow ? -.094 - (slot % 5) * .056 : -(.25 + .22 * (row % 3)) * depth });
  const point = roomPoint(e, target.x, target.z);
  const still = (at: PortalPoint, action: CivicActivity, sitting: boolean, across: number, front: number): VisitPose => ({
    ...at, entrance: e, journeyId, inside: true, open: 0, moving: false, seated: sitting,
    activity: action, slope: 0, dx: across * e.mirror * Math.cos(e.yaw) + front * Math.sin(e.yaw),
    dz: front * Math.cos(e.yaw) - across * e.mirror * Math.sin(e.yaw),
  });
  const register = clinic && !onDuty;
  // Two registration positions, with waiting space along the centre aisle.
  const desk = roomPoint(e, side * .026, -depth + .106 + Math.min(row, 3) * .056);
  if (register && t < .24) {
    if (t < .12) return indoors(e, journeyId, 'register', [e.inside, desk], t / .12);
    return still(desk, 'register', false, 0, -1);
  }
  const start = register ? .24 : 0;
  if (t < start + .14 || t > .86) {
    const leaving = t > .86;
    const path = [register && !leaving ? desk : e.inside];
    if (seat && width >= .4 && Math.abs(seat.x) > .13) {
      // Enter a double desk via the gap behind the row, then turn beside
      // the selected chair. Return along the same route at dismissal.
      const gap = seat.z + .043;
      const turn = seat.x - side * .042;
      path.push(roomPoint(e, 0, gap), roomPoint(e, turn, gap), roomPoint(e, turn, seat.z));
    } else {
      path.push(roomPoint(e, 0, target.z));
    }
    path.push(point);
    return indoors(e, journeyId, leaving ? 'exit' : activity, path, (t - (leaving ? .86 : start)) / .14, leaving);
  }
  return seatedArea ? still(point, activity, !!seat, 0, onDuty ? 1 : -1)
    : still(point, activity, false, side, 0);
}
