import { freeBuildingAt, siteTile } from '@/games/isocity/freeBuildings';
import type { Tile, BuildingType } from '@/types/game';
import { AMBULANCE_SPEED, MAX_AMBULANCES_PER_HOSPITAL, accidentSceneSeconds, reportAccidentOutcome,
  type AccidentIncident, type AccidentSeverity } from '@/games/isocity/realism/accidents';
import { getBuildingSize } from '@/lib/simulation';
import { isRoadType, ROAD_TYPE_META } from '@/lib/roadTypes';
import { roadsideLot } from '../roadsideLots';
import { buildingEntrance, type Entrance } from '../entrances';
import { advanceRoadProgress, resolveRouteTraversal } from '../freeRoadVehiclePath';
import { findStations } from '../gridFinders';
import type { CarDirection, EmergencyVehicle, WorldRenderState } from '../types';
import { findPathOnRoads, getDirectionToTile, isRoadTile } from '../utils';
import { treatmentSeconds, type MedicalCase } from '@/games/isocity/realism/healthcare';
import type { CityIndex, TileCoord } from './cityIndex';

type Grid = Tile[][];
type Van = EmergencyVehicle;
type Residence = TileCoord & { type: BuildingType };
export interface Rescue {
  home?: Residence;
  patient?: Pick<MedicalCase, 'id' | 'person' | 'diagnosis'>;
  reported?: boolean;
  severity: AccidentSeverity;
  // The receiving hospital can change without changing the crew's home base.
  hospital: TileCoord;
  departureSeconds: number;
  pickupSeconds: number;
  elapsed: number;
  sceneSeconds?: number;
  arrival?: CarDirection;
  admissionSeconds: number;
}

export const DOCK_SECONDS = 2.8;

export function rescueStatus(v: Van) {
  const r = v.rescue;
  switch (v.state) {
    case 'dispatching':
      if (r && r.elapsed < r.departureSeconds) return '驶出急诊区';
      return r?.home ? '赶往住宅' : '赶往事故现场';
    case 'responding': {
      const t = v.respondTime / (r?.pickupSeconds ?? 1);
      return t < .39 ? '医护下车接人' : t < .58 ? '现场急救' : t < .92 ? '担架转运' : '病人上车';
    }
    case 'returning': return '送医途中';
    case 'awaiting_route': return '等待可达的急诊入口';
    case 'admitting': return v.respondTime < DOCK_SECONDS ? '抵达急诊区' : '送入急诊';
    case 'treating': return '急诊治疗中';
  }
}

export function hospitalOperational(grid: Grid, station: TileCoord) {
  const b = siteTile(grid, station.x, station.y)?.building;
  return b?.type === 'hospital' && !b.abandoned && !b.onFire && b.powered !== false &&
    (b.constructionProgress ?? 100) >= 100;
}

// A transferred patient reserves the receiving bay even if the local
// ambulance is still at its base. Never place two vans in the same stall.
function occupiesBay(v: Van, station: TileCoord) {
  const r = v.rescue;
  return !!r && r.hospital.x === station.x && r.hospital.y === station.y &&
    (v.state === 'admitting' || v.state === 'treating' || v.state === 'returning' ||
     (v.state === 'dispatching' && r.elapsed < r.departureSeconds));
}

export function ambulanceAvailable(fleet: Van[], station: TileCoord) {
  let assigned = 0;
  for (const v of fleet) {
    if (v.type !== 'ambulance') continue;
    if (occupiesBay(v, station)) return false;
    if (v.stationX === station.x && v.stationY === station.y) assigned++;
  }
  return assigned < MAX_AMBULANCES_PER_HOSPITAL;
}

function route(grid: Grid, a: TileCoord, b: TileCoord) {
  if (!isRoadTile(grid, grid.length, a.x, a.y) || !isRoadTile(grid, grid.length, b.x, b.y)) return null;
  return findPathOnRoads(grid, grid.length, a.x, a.y, b.x, b.y, false, true)
    ?? findPathOnRoads(grid, grid.length, a.x, a.y, b.x, b.y);
}

// Only motor access on the frontage can originate a call. A walking
// approach across a neighbouring vacant parcel is not a hospital driveway.
export function emergencyEntrance(grid: Grid, station: TileCoord, refresh = false) {
  if (!hospitalOperational(grid, station)) return;
  const e = buildingEntrance(grid, station.x, station.y, refresh);
  // Direct approach contains the sidewalk, gate and apron. Extra points
  // would take the ambulance across a setback instead of a street entrance.
  if (!e || e.type !== 'hospital' || e.approach.length > 3) return;
  if (isRoadTile(grid, grid.length, e.access.x, e.access.y)) return e;
}

// Some inhabited towers, farmhouses and cabins have no walkable lobby.
// Meet at the sidewalk touching their own lot, never across a wall or ramp.
export function residentialCurb(grid: Grid, home: Residence) {
  const { x, y, type } = home;
  if (freeBuildingAt(grid, x, y)) {
    const lot = roadsideLot(grid, x, y);
    if (!lot || !ROAD_TYPE_META[lot.front.kind].sidewalk ||
        !isRoadTile(grid, grid.length, lot.front.access.x, lot.front.access.y)) return;
    return { access: lot.front.access, dx: lot.dx, dy: lot.dz };
  }
  const { width, height } = getBuildingSize(type, grid, x, y);
  for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    for (let i = 0; i < (dx ? height : width); i++) {
      const col = x + (dx ? (dx > 0 ? width : -1) : i);
      const row = y + (dy ? (dy > 0 ? height : -1) : i);
      const tile = grid[row]?.[col];
      const road = tile?.building.type;
      if (tile && !tile.terrainSpan && isRoadType(road) && ROAD_TYPE_META[road].sidewalk &&
          isRoadTile(grid, grid.length, col, row)) return { access: { x: col, y: row }, dx, dy };
    }
  }
}

function atDoor(grid: Grid, home: Residence) {
  const b = siteTile(grid, home.x, home.y)?.building;
  if (b?.type !== home.type || !b.population || b.onFire || b.abandoned) return;
  const e = buildingEntrance(grid, home.x, home.y);
  if (e?.kind === 'home' && isRoadTile(grid, grid.length, e.access.x, e.access.y)) {
    return { ...home, access: e.access, entrance: e };
  }
  if (!e) {
    const curb = residentialCurb(grid, home);
    if (curb) return { ...home, access: curb.access, entrance: undefined };
  }
}

function walkingTime(e: Entrance) {
  let total = 0;
  let previous = e.sidewalk;
  for (const point of [...e.approach, e.threshold]) {
    total += Math.hypot(previous.x - point.x, previous.z - point.z);
    previous = point;
  }
  return (total + .39) / .265;
}

export function startRescue(hospital: TileCoord, severity: AccidentSeverity, home?: Entrance, fromBay = false): Rescue {
  return {
    hospital: { x: hospital.x, y: hospital.y }, severity, elapsed: 0, admissionSeconds: 0,
    departureSeconds: fromBay ? DOCK_SECONDS : 0,
    home: home && { x: home.x, y: home.y, type: home.type },
    pickupSeconds: home ? 6 + 2 * walkingTime(home) : accidentSceneSeconds(severity),
  };
}

// The incident system has first choice on the next dispatch cycle. Reserve
// only a reachable crew per unassigned crash, not every hospital in town.
export function homeStations(grid: Grid, index: CityIndex | null, fleet: Van[], incidents: AccidentIncident[] = []) {
  if (!index?.hospitals.length) return '需要有电、已接路的医院';
  const stations = index.hospitals.flatMap(h => emergencyEntrance(grid, h, true) ?? []);
  if (!stations.length) return '医院入口需要接通机动车道并保持供电';
  const free = stations.filter(h => ambulanceAvailable(fleet, h));
  if (!free.length) return '暂无空闲救护车';
  const pending = incidents.filter(a => a.vehicleId === null).sort((a,b) => a.timeRemaining - b.timeRemaining);
  for (const accident of pending) {
    let best = -1, distance = Infinity;
    for (let i = 0; i < free.length; i++) {
      const door = free[i].access;
      if (Math.abs(door.x - accident.x) + Math.abs(door.y - accident.y) + 1 >= distance) continue;
      const path = route(grid, door, accident);
      if (path && path.length < distance) { best = i; distance = path.length; }
    }
    if (best >= 0) free.splice(best, 1);
    if (!free.length) return '交通事故优先，等待空车';
  }
  return free;
}

// A simulated household call uses a populated, accessible residence in this
// city. No synthetic road, fake crash or entry in the crash statistics.
export function dispatchHome(grid: Grid, index: CityIndex | null, fleet: Van[],
                             serial: { current: number }, near?: TileCoord, patient?: MedicalCase,
                             stations = homeStations(grid, index, fleet)): Van | string {
  if (typeof stations === 'string') return stations;
  if (!index) return '等待更新城市道路';
  const hospitals = stations.filter(h => ambulanceAvailable(fleet, h));
  if (!hospitals.length) return '暂无空闲救护车';
  const homes = (patient?.home ? [patient.home] : index.homes).filter(h => !fleet.some(v => v.rescue?.home?.x === h.x && v.rescue.home.y === h.y));
  if (!homes.length) return patient ? '同一住址已有救护车出勤' : '附近没有可呼救的住户';
  const distance = (a: TileCoord, b: TileCoord) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  if (near) homes.sort((a, b) => distance(a, near) - distance(b, near));
  const first = near ? 0 : Math.floor(Math.random() * homes.length);
  // Bound the routing cost in disconnected cities, even on a failed call.
  let budget = 32;
  for (let i = 0; i < homes.length && budget; i++) {
    const home = atDoor(grid, homes[(first + i) % homes.length]);
    if (!home || (patient && (siteTile(grid, home.x, home.y)?.building.population ?? 0) <= patient.person.slot)) continue;
    hospitals.sort((a, b) => distance(a.access, home.access) - distance(b.access, home.access));
    let best: { hospital: Entrance; path: TileCoord[] } | undefined;
    for (const h of hospitals) {
      if (!budget || (best && distance(h.access, home.access) >= best.path.length - 1)) break;
      budget--;
      const path = route(grid, h.access, home.access);
      if (path && (!best || path.length < best.path.length)) best = { hospital: h, path };
    }
    if (!best) continue;
    const { hospital, path } = best;
    const [a, b] = path;
    const van: Van = {
      type: 'ambulance', id: serial.current++, stationX: hospital.x, stationY: hospital.y,
      targetX: home.access.x, targetY: home.access.y, tileX: a.x, tileY: a.y,
      direction: b && getDirectionToTile(a.x, a.y, b.x, b.y) || 'south',
      state: 'dispatching', path, pathIndex: 0, progress: 0, speed: AMBULANCE_SPEED,
      respondTime: 0, flashTimer: 0, laneOffset: 0, water: 0,
      rescue: { ...startRescue(hospital, patient?.severity ?? 'serious', home.entrance, !!hospital.forecourt?.emergency),
        home: { x: home.x, y: home.y, type: home.type },
        patient: patient && { id: patient.id, person: patient.person, diagnosis: patient.diagnosis } },
    };
    fleet.push(van);
    return van;
  }
  return '没有连通住宅与医院入口的机动车道';
}

const same = (v: Van, p: TileCoord) => v.tileX === p.x && v.tileY === p.y;

function receive(grid: Grid, van: Van, fleet: Van[]) {
  const r = van.rescue!;
  const from = { x: van.tileX, y: van.tileY };
  const pathTo = (h: TileCoord) => {
    if (fleet.some(other => other !== van && occupiesBay(other, h))) return;
    const e = emergencyEntrance(grid, h);
    const path = e && route(grid, from, e.access);
    if (path) return { e, path };
  };
  let best = pathTo(r.hospital);
  if (!best) {
    for (const station of findStations(grid, grid.length, 'hospital')) {
      const candidate = pathTo(station);
      if (candidate && (!best || candidate.path.length < best.path.length)) best = candidate;
    }
  }
  van.progress = van.pathIndex = van.respondTime = 0;
  if (!best) {
    van.state = 'awaiting_route';
    van.path = [from];
    return;
  }
  const { e, path } = best;
  r.arrival = van.direction;
  r.hospital = { x: e.x, y: e.y };
  van.path = path;
  van.state = path.length === 1 ? 'admitting' : 'returning';
  r.admissionSeconds = DOCK_SECONDS + 2 + walkingTime(e);
  if (path[1]) van.direction = getDirectionToTile(from.x, from.y, path[1].x, path[1].y) ?? van.direction;
}

// One clock and one patient from dispatch through the receiving room. Once
// loaded, a lost return route must never free the crew or count as admission.
export function advanceRescue(v: Van, world: WorldRenderState, seconds: number,
                              incidents: Map<string, AccidentIncident>, fleet: Van[]) {
  if (seconds <= 0 || !world.speed) return true;
  const { grid, roadNet } = world;
  const key = v.targetX + ',' + v.targetY;
  const incident = incidents.get(key);
  const r = v.rescue ??= startRescue({ x: v.stationX, y: v.stationY }, incident?.severity ?? 'minor');
  const departing = Math.max(0, r.departureSeconds - r.elapsed);
  r.elapsed += seconds;
  const cancel = () => {
    if (!r.home && incident?.vehicleId === v.id) incident.vehicleId = null;
    return false;
  };
  if (v.state === 'treating') {
    if (!hospitalOperational(grid, r.hospital)) {
      receive(grid, v, fleet);
      return true;
    }
    v.respondTime += seconds;
    return v.respondTime < treatmentSeconds(r.severity);
  }
  if (v.state === 'awaiting_route') {
    v.respondTime += seconds;
    if (v.respondTime >= 2.5) receive(grid, v, fleet);
    return true;
  }
  const outbound = v.state === 'dispatching' || v.state === 'responding';
  if (outbound) {
    const home = r.home && atDoor(grid, r.home);
    if (!isRoadTile(grid, grid.length, v.targetX, v.targetY) ||
        (r.home ? home?.access.x !== v.targetX || home.access.y !== v.targetY : incident?.vehicleId !== v.id)) return cancel();
  } else {
    const e = buildingEntrance(grid, r.hospital.x, r.hospital.y);
    const last = v.path.at(-1)!;
    if (!hospitalOperational(grid, r.hospital) || !e || e.access.x !== last.x || e.access.y !== last.y ||
        !isRoadTile(grid, grid.length, last.x, last.y)) {
      receive(grid, v, fleet);
      return true;
    }
  }
  if (v.state === 'responding') {
    if (v.tileX !== v.targetX || v.tileY !== v.targetY) return cancel();
    v.respondTime += seconds;
    if (v.respondTime >= r.pickupSeconds) {
      r.sceneSeconds = r.elapsed;
      if (!r.home) incidents.delete(key);
      receive(grid, v, fleet);
    }
    return true;
  }
  if (v.state === 'admitting') {
    v.respondTime += seconds;
    if (v.respondTime >= r.admissionSeconds) {
      if (!r.home && !r.reported) reportAccidentOutcome({ kind: 'handled', severity: r.severity, x: v.targetX, y: v.targetY,
        responseSeconds: r.sceneSeconds });
      r.reported = true;
      v.state = 'treating';
      v.respondTime = 0;
    }
    return true;
  }
  const interrupted = () => {
    if (outbound) return cancel();
    receive(grid, v, fleet);
    return true;
  };
  if (!isRoadTile(grid, grid.length, v.tileX, v.tileY)) return interrupted();
  if (departing > 0) {
    if (!hospitalOperational(grid, r.hospital)) return cancel();
    seconds -= departing;
    if (seconds <= 0) return true;
  }
  const nextTile = v.path[v.pathIndex + 1];
  if (nextTile && !isRoadTile(grid, grid.length, nextTile.x, nextTile.y)) return interrupted();
  const traversal = resolveRouteTraversal(roadNet, grid, v);
  v.progress = advanceRoadProgress(v.progress, v.speed * seconds, traversal);
  while (v.progress >= 1 && v.pathIndex < v.path.length - 1) {
    const next = v.path[v.pathIndex + 1];
    if (!isRoadTile(grid, grid.length, next.x, next.y)) return interrupted();
    v.tileX = next.x;
    v.tileY = next.y;
    v.pathIndex++;
    v.progress--;
    const after = v.path[v.pathIndex + 1];
    if (after) v.direction = getDirectionToTile(next.x, next.y, after.x, after.y) ?? v.direction;
  }
  if (v.pathIndex === v.path.length - 1 && same(v, v.path[v.pathIndex])) {
    v.state = outbound ? 'responding' : 'admitting';
    v.progress = v.respondTime = 0;
  }
  return true;
}
