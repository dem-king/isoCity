import type { Pedestrian, Train } from '../../../types';
import { route, unit, type Site, type Waypoint } from './space';
import { stationSeconds } from './access';
import type { Tile } from '@/types/game';

// Convert scheduled route progress to a signed distance along the platform.
// A through service and a terminating service use the same local track.
export function stationTrain(train: Train, x: number, y: number) {
  if (train.type !== 'metro') return;
  if (train.atStation) {
    if (train.stopX === x && train.stopY === y) return {count:train.carriages.length, offset: 0, open: unit(train.stationWaitTimer / .13) };
    return;
  }
  const n = train.route?.length;
  if (!n || train.routeIndex == null || !train.routeStops) return;
  for (const stop of train.routeStops) {
    if (stop.stationX !== x || stop.stationY !== y) continue;
    let d = train.routeIndex + train.progress - stop.pathIndex;
    d -= Math.round(d / n) * n;
    if (Math.abs(d) < 7) return {count:train.carriages.length, offset: d * 20, open: 0 };
  }
}

// A single, bidirectional handover between the entrance and the lower stairs.
// t < 0 is outdoors. t > 1 is the short walk between the queue and the train.
export function metroTrip(p: Pedestrian, grid: Tile[][]) {
  if (p.journey?.mode !== 'metro' || p.vehicleHandoff) return;
  const leaving = p.state === 'alighting_transit', boarding = p.state === 'boarding_transit';
  if (!leaving && !boarding && p.state !== 'waiting_transit') return;
  const x = leaving ? p.doorX : p.journey.boardX, y = leaving ? p.doorY : p.journey.boardY;
  if (x == null || y == null || grid[y]?.[x]?.building.type !== 'subway_station') return;
  const seconds = stationSeconds(grid[y][x]);
  const access = leaving ? (1 - p.buildingEntryProgress) * 1.25 : boarding ? 1 : unit((p.accessTime ?? 0) / seconds);
  const t = boarding ? 1 + p.buildingEntryProgress : access > 1 ? 1 + 4 * (access - 1) : 2 * access - 1;
  return { x, y, t, leaving };
}

export function metroPose(site: Site, p: Pedestrian, t: number, leaving: boolean) {
  const seat = (p.journey?.journeyId ?? p.id) % 15;
  const lane = 2 * (seat % 3 - 1);
  const wait: Waypoint = [(seat % 5 - 2) * 1.18, -4.75 + Math.floor(seat / 5) * .81, -8];
  const leg: Waypoint[] = t > 1 ? [wait, [0, -5.27, -8], [0, -7.42, -8]] :
    [[lane, 13.43, -5.6], [lane, 11.96, -5.6], [lane, 6.8, -8], [lane, 2.77, -8], wait];
  const pose = route(site, leg, t > 1 ? t - 1 : t, .11, leaving);
  if (t === 1) return site.world(wait);
  return pose;
}
