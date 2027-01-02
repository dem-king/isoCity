import { freeBuildingAt } from '@/games/isocity/freeBuildings';
import { ROAD_DIRECTION_OFFSETS } from '@/lib/roadTypes';
import type { Tile } from '@/types/game';
import type { ParkedVehicle } from '../types';
import {
  findDrivingPath, findPathForMode, getDirectionToTile, getOneWayDirection, isRoadTile, isTraversableTileForMode,
} from '../utils';
import { findSiteAt, type CitySite, type TileCoord } from './cityIndex';
import { stopCurbSearch, type CurbBay, type CurbSearch, type Curbs } from './curbParking';
import type { CityLifeRuntime } from './engine';
import { hasVehicleAccess, parkedTile } from './vehicleVisit';

const WALK_RADIUS = 5;

function canStop(grid: Tile[][], vehicle: ParkedVehicle, x: number, y: number) {
  return vehicle.mode === 'car' ? isRoadTile(grid, grid.length, x, y)
    : isTraversableTileForMode(grid, grid.length, x, y, vehicle.bike.kind);
}

/** 改道的目标路段被拆时，从当前位置重新寻位，不能让车继续沿旧路径驶入空地。 */
export function checkCurbRoute(runtime: CityLifeRuntime, grid: Tile[][], v: ParkedVehicle) {
  const moving = v.mode === 'car' ? v.car : v.bike;
  const search = moving.curbSearch;
  if (search?.state !== 'rerouting' || (v.mode === 'car' && v.car.level)) return;
  const { target } = search;
  const trip = v.mode === 'car' ? v.car.driver! : v.bike.journey!;
  if (runtime.curbs.bays.get(target.y * grid.length + target.x)?.some(b => b.key === target.key) &&
      canStop(grid, v, target.x, target.y) && findSiteAt(runtime.index!, trip.destX, trip.destY)?.door) return;
  stopCurbSearch(v);
}

function drive(grid: Tile[][], vehicle: ParkedVehicle, from: TileCoord, to: TileCoord) {
  if (!canStop(grid, vehicle, from.x, from.y) || !canStop(grid, vehicle, to.x, to.y)) return null;
  if (vehicle.mode === 'car') return findDrivingPath(grid, grid.length, from.x, from.y, to.x, to.y);
  const path = findPathForMode(grid, grid.length, from.x, from.y, to.x, to.y, vehicle.bike.kind);
  // 骑行寻路限制驶入单行道。离开路缘时也不能逆向驶出。
  const oneWay = getOneWayDirection(grid, grid.length, from.x, from.y);
  if (oneWay && path?.[1] && getDirectionToTile(from.x, from.y, path[1].x, path[1].y) !== oneWay) return null;
  return path;
}

function available(curbs: Curbs, grid: Tile[][], v: ParkedVehicle, site: CitySite, x: number, y: number, local: boolean) {
  const bays = curbs.bays.get(y * grid.length + x);
  if (!bays || !canStop(grid, v, x, y)) return;
  const centered = freeBuildingAt(grid, site.x, site.y);
  const cx = centered ? site.x : site.x + (site.w - 1) / 2;
  const cy = centered ? site.y : site.y + (site.h - 1) / 2;
  let best: CurbBay | undefined;
  let cost = Infinity;
  for (const bay of bays) {
    if (curbs.occupied.has(bay.key) || (!local && curbs.targets.has(bay.key))) continue;
    if (bay.forecourt) {
      if (local && v.mode === 'car' && bay.forecourt.x === site.x && bay.forecourt.y === site.y) return bay;
      continue;
    }
    const d = (cx - bay.cx) ** 2 + (cy - bay.cy) ** 2;
    if (d < cost) { cost = d; best = bay; }
  }
  return best;
}

/** 就地续驶，不重新生成车辆、驾驶者、乘客或行程编号。 */
function continueTrip(v: ParkedVehicle, path: TileCoord[]) {
  const moving = v.mode === 'car' ? v.car : v.bike;
  const direction = getDirectionToTile(moving.tileX, moving.tileY, path[1].x, path[1].y);
  if (!direction) return false;
  if (v.mode === 'car') {
    v.car.driver!.path = path;
    v.car.driver!.pathIndex = 0;
    v.car.driver!.arrived = false;
    v.car.unloadTimer = undefined;
    v.car.laneOffset = (direction === 'north' || direction === 'east' ? 1 : -1) * Math.abs(v.car.laneOffset);
  } else {
    v.bike.path = path;
    v.bike.pathIndex = 0;
    v.bike.goal = path.at(-1);
    v.bike.arrived = false;
  }
  moving.fadeOut = undefined;
  moving.direction = direction;
  moving.progress = 0;
  moving.age = 0;
  return true;
}

function divert(runtime: CityLifeRuntime, grid: Tile[][], v: ParkedVehicle, site: CitySite, attempts: number) {
  const { curbs, index } = runtime;
  const door = site.door!;
  const from = parkedTile(v);
  const moving = v.mode === 'car' ? v.car : v.bike;
  const trip = v.mode === 'car' ? v.car.driver! : v.bike.journey!;
  const home = findSiteAt(index!, trip.homeX, trip.homeY);
  const back = v.mode === 'car' ? home?.curb : home?.bikeCurb;
  if (trip.leg === 'outbound' && !back) return;
  const step = ROAD_DIRECTION_OFFSETS[moving.direction];
  const options: { bay: CurbBay; cost: number }[] = [];
  for (let dy = -WALK_RADIUS; dy <= WALK_RADIUS; dy++) {
    const span = WALK_RADIUS - Math.abs(dy);
    for (let dx = -span; dx <= span; dx++) {
      const x = door.x + dx, y = door.y + dy;
      if (x < 0 || y < 0 || x >= grid.length || y >= grid.length || (x === from.x && y === from.y)) continue;
      const bay = available(curbs, grid, v, site, x, y, false);
      if (!bay) continue;
      const reverse = (x - from.x) * step.dx + (y - from.y) * step.dy < 0;
      const cost = Math.abs(dx) + Math.abs(dy) + Math.abs(x - from.x) + Math.abs(y - from.y) + (reverse ? 3 : 0);
      options.push({ bay, cost });
    }
  }
  options.sort((a, b) => a.cost - b.cost);
  // 限制同帧寻路次数。若最近几格隔着单行道或围墙，下次继续尝试其他候选。
  const limit = Math.min(3, options.length, curbs.routeBudget);
  for (let i = 0; i < limit; i++) {
    curbs.routeBudget--;
    const { bay } = options[(attempts * 3 + i) % options.length];
    const path = drive(grid, v, from, bay);
    if (!path || path.length < 2 || path.length > 24) continue;
    const walk = findPathForMode(grid, grid.length, bay.x, bay.y, door.x, door.y, 'pedestrian');
    if (!walk || walk.length > 2 * WALK_RADIUS + 1) continue;
    if (trip.leg === 'outbound' && back) {
      if (!findPathForMode(grid, grid.length, door.x, door.y, bay.x, bay.y, 'pedestrian')) continue;
      const returnPath = drive(grid, v, bay, back);
      if (!returnPath || returnPath.length < 2) continue;
    }
    if (continueTrip(v, path)) return bay;
  }
}

/** 长期没有空位就取消本次到访，尽可能从实际停车点直接开回家。 */
function giveUp(runtime: CityLifeRuntime, grid: Tile[][], v: ParkedVehicle) {
  const trip = v.mode === 'car' ? v.car.driver! : v.bike.journey!;
  if (trip.leg === 'inbound') {
    v.dropOff = true;
    return 'park';
  }
  const home = findSiteAt(runtime.index!, trip.homeX, trip.homeY);
  const back = v.mode === 'car' ? home?.curb : home?.bikeCurb;
  const path = back && drive(grid, v, parkedTile(v), back);
  if (!path || path.length < 2 || !continueTrip(v, path)) return 'timer';
  trip.destX = trip.homeX;
  trip.destY = trip.homeY;
  trip.leg = 'inbound';
  trip.purpose = 'home';
  return 'driving';
}

/** 原车留在车流中直至实际靠边。未开放室内的建筑继续使用原本的计时返程。 */
export function resolveCurb(runtime: CityLifeRuntime, grid: Tile[][], v: ParkedVehicle,
                            site: CitySite | undefined, atCapacity: boolean) {
  const { curbs, gameTime } = runtime;
  const moving = v.mode === 'car' ? v.car : v.bike;
  const last = moving.curbSearch;
  if (last?.state === 'waiting' && last.retryAt > gameTime && site?.door) return 'driving';
  if (last) {
    curbs.searches.delete(last);
    if (last.state === 'rerouting') curbs.targets.delete(last.target.key);
    moving.curbSearch = undefined;
  }
  const trip = v.mode === 'car' ? v.car.driver! : v.bike;
  trip.arrived = true;
  if (!hasVehicleAccess(site)) return last ? giveUp(runtime, grid, v) : 'timer';
  if (v.mode === 'car' && v.car.parking?.phase === 'parking') return 'park';
  const from = parkedTile(v);
  const local = available(curbs, grid, v, site, from.x, from.y, true);
  if (local && !atCapacity && runtime.index!.canWalkFromStop(from, site.door)) {
    v.bay = local;
    return 'park';
  }
  const since = last?.since ?? gameTime;
  const attempts = last?.attempts ?? 0;
  if (!atCapacity && gameTime - since >= 30) return giveUp(runtime, grid, v);
  const target = !atCapacity && curbs.routeBudget > 0 && divert(runtime, grid, v, site, attempts);
  if (target) {
    curbs.targets.add(target.key);
    curbs.diversions++;
  }
  const search: CurbSearch = target
    ? { ...from, since, attempts: attempts + 1, state: 'rerouting', target }
    : { ...from, since, attempts: attempts + 1, state: 'waiting', retryAt: gameTime + 1 + (moving.id % 5) * .17 };
  moving.curbSearch = search;
  moving.waitingFor = undefined;
  trip.arrived = false;
  curbs.searches.add(search);
  return 'driving';
}
