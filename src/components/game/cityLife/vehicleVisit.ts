import { transportVisits } from '../roam/assetPacks/transport/access';
import type { Tile } from '@/types/game';
import type { ParkedVehicle, Pedestrian, TravelerAppearance } from '../types';
import { PEDESTRIAN_PANTS_COLORS, PEDESTRIAN_SHIRT_COLORS, PEDESTRIAN_SKIN_COLORS } from '../constants';
import { ROAD_DIRECTION_OFFSETS } from '@/lib/roadTypes';
import { isRetail } from '@/games/isocity/inventory';
import { buildingEntrance, departureSide, entranceKind } from '../entrances';
import { hash01 } from '../pedestrianWeather';
import { leaveVenue, recreationVenue } from '../roam/assetPacks/recreation/schedule';
import { createPedestrian } from '../pedestrianSystem';
import { findPathForMode, getDirectionToTile, isRoadTile, isTraversableTileForMode } from '../utils';
import type { CitySite, TileCoord } from './cityIndex';

export const VEHICLE_HANDOFF_SECONDS = 1.2;
export const arrivalSeconds = (v: ParkedVehicle) => v.bay?.forecourt ? 3.6 : VEHICLE_HANDOFF_SECONDS;

/** 外观在出发时就确定。切换成步行、再次开车或骑行都沿用这套颜色。 */
export function vehicleTraveler(id: number, shirt?: string): TravelerAppearance {
  const pick = (palette: string[], salt: number) => palette[Math.floor(hash01(id, salt) * palette.length)];
  return {
    skinColor: pick(PEDESTRIAN_SKIN_COLORS, 41),
    shirtColor: shirt ?? pick(PEDESTRIAN_SHIRT_COLORS, 42),
    pantsColor: pick(PEDESTRIAN_PANTS_COLORS, 43),
    hasHat: false, hatColor: '#000000', hasDog: false, hasBag: false,
  };
}

export function parkedTile(vehicle: ParkedVehicle) {
  const { tileX, tileY } = vehicle.mode === 'car' ? vehicle.car : vehicle.bike;
  return { x: tileX, y: tileY };
}

// 车辆停放后不能按最新的建筑路缘挪位置，也不能穿过已封闭的道路取车。
export function validParking(grid: Tile[][], vehicle: ParkedVehicle) {
  if (vehicle.revoked) return false;
  const { x, y } = parkedTile(vehicle);
  const tile = grid[y]?.[x];
  if (!tile || tile.terrainSpan || tile.elevated?.ramp ||
      !isTraversableTileForMode(grid, grid.length, x, y, 'pedestrian')) return false;
  return vehicle.mode === 'car'
    ? isRoadTile(grid, grid.length, x, y)
    : isTraversableTileForMode(grid, grid.length, x, y, vehicle.bike.kind);
}

/** 尚无室内模型的店铺或摊位也可以沿现有步道抵达柜台，参与库存结算。 */
export function hasVehicleAccess(site?: CitySite): site is CitySite & { door: TileCoord } {
  return !!site?.door && (!!entranceKind(site.type) || isRetail(site.type) || recreationVenue(site.type) || transportVisits.has(site.type));
}

function routeToDoor(grid: Tile[][], vehicle: ParkedVehicle, site: CitySite, pickup: boolean) {
  if (!hasVehicleAccess(site) || !validParking(grid, vehicle)) return null;
  const curb = parkedTile(vehicle);
  const start = pickup ? site.door : curb;
  const end = pickup ? curb : site.door;
  return findPathForMode(grid, grid.length, start.x, start.y, end.x, end.y, 'pedestrian');
}

function firstDirection(path: TileCoord[], vehicle: ParkedVehicle) {
  return path.length > 1
    ? getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y) ?? 'south'
    : vehicle.mode === 'car' ? vehicle.car.direction : vehicle.bike.direction;
}

/** 下车和到家均从车辆实际抵达的位置起步，不从目的地凭空补一名行人。 */
export function disembark(grid: Tile[][], vehicle: ParkedVehicle, site: CitySite, id: number): Pedestrian | null {
  const trip = vehicle.mode === 'car' ? vehicle.car.driver : vehicle.bike.journey;
  const journeyId = vehicle.mode === 'car' ? vehicle.car.driver?.journeyId : vehicle.bike.journeyId;
  if (!trip || journeyId == null) return null;
  const path = routeToDoor(grid, vehicle, site, false);
  if (!path?.length) return null;
  const inbound = trip.leg === 'inbound';
  const ped = createPedestrian(id, trip.homeX, trip.homeY, site.x, site.y,
    inbound ? 'home' : trip.purpose === 'school' ? 'school' : recreationVenue(site.type) ? 'park' : 'commercial', path, 0, firstDirection(path, vehicle));
  Object.assign(ped, trip.appearance ?? vehicleTraveler(journeyId, vehicle.mode === 'bike' ? vehicle.bike.shirtColor : undefined));
  const entrance = buildingEntrance(grid, site.x, site.y);
  if (entrance || vehicle.bay) {
    // At a one-cell stop there is no next segment to choose a sidewalk.
    // The arriving vehicle and the first step must use the same kerb.
    const facing = vehicle.mode === 'car' ? vehicle.car.direction : vehicle.bike.direction;
    const { dx, dy } = ROAD_DIRECTION_OFFSETS[facing];
    const { x, y } = path[0];
    const sidewalk = entrance?.sidewalk ?? { x: site.x, z: site.y };
    const bay = vehicle.bay;
    const sameDirection = bay && dx * bay.dx + dy * bay.dy > 0;
    const doorSide = dx * (sidewalk.z - y) - dy * (sidewalk.x - x) < 0 ? 'left' : 'right';
    vehicle.side = !bay ? doorSide : bay.forecourt ? bay.side : sameDirection ? bay.side : bay.side === 'left' ? 'right' : 'left';
    const reverse = departureSide(grid, site.x, site.y, path.slice().reverse());
    ped.sidewalkSide = reverse ? reverse === 'left' ? 'right' : 'left' : doorSide;
  }
  ped.progress = 0;
  ped.maxAge = 1200;
  ped.state = 'alighting_transit';
  ped.doorX = path[0].x;
  ped.doorY = path[0].y;
  ped.returningHome = inbound;
  ped.vehicleHandoff = vehicle;
  ped.journey = {
    journeyId, mode: vehicle.mode, purpose: trip.purpose, leg: trip.leg,
    walkTo: inbound ? 'home' : 'dest', returnScheduled: !inbound, pocketed: !inbound,
  };
  return ped;
}

/** 原人在门内完成活动，再沿当前的步道返回原车，真正上车后才派发返程车辆。 */
export function walkToVehicle(grid: Tile[][], vehicle: ParkedVehicle, site: CitySite, ped: Pedestrian) {
  const path = routeToDoor(grid, vehicle, site, true);
  if (!path?.length || !ped.journey) return false;
  ped.path = path;
  ped.pathIndex = 0;
  ped.progress = 0;
  ped.tileX = path[0].x;
  ped.tileY = path[0].y;
  const arriving = ped.direction;
  ped.direction = firstDirection(path, vehicle);
  if (ped.state === 'at_recreation') leaveVenue(ped, arriving);
  ped.sidewalkSide = departureSide(grid, site.x, site.y, path) ?? ped.sidewalkSide;
  ped.journey.leg = 'inbound';
  ped.journey.walkTo = 'vehicle';
  // Outdoor routes already finish on the sidewalk. Never play a second
  // door animation or send the visitor back through the middle of the lot.
  ped.state = ped.state === 'at_recreation' ? 'walking' : 'exiting_door';
  ped.hasBall = false;
  ped.doorX = site.x;
  ped.doorY = site.y;
  ped.visitSlot = undefined;
  ped.activity = 'none';
  ped.buildingEntryProgress = 1;
  ped.age = 0;
  return true;
}
