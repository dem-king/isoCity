import { promenade, terraceChair } from './promenade';
import { parcels } from '@/games/isocity/types/sports';
import type { Tile } from '@/types/game';
import type { Pedestrian } from '../../../types';
import { visitTicket } from '../recreation/schedule';
import type { Play } from '../recreation/motion';
import { ROAD_DIRECTION_OFFSETS } from '@/lib/roadTypes';
import { roadPose } from '../../trafficPose';
import { BUS_DOORS } from './depot';
import { stationSeconds, transportVisits } from './access';
import { stationType } from './index';
import { route, space, unit, type Pose, type Waypoint } from './space';
import { metroTrip } from './transfers';
import { isSpan } from './walking';

function animate(p: Pedestrian, pose: Pose, moving: boolean) {
  const play: Play = {
    action: moving ? 'walk' : 'watch', moving, seated: false, clock: p.activityAnimTimer / 4,
    cycle: 0, reach: 0, target: 0
  };
  return { ...pose, slope: 0, play };
}

/** Stay outside the walls when the chosen sidewalk lies behind or beside the entrance. */
function approach(path: Waypoint[], half: number, gate: number, level: number) {
  const [u, v] = path[0];
  const side = Math.sign(u || 1) * (half + 1.6);
  if (v < -half) path.push([side, -half - 1.6, 0]);
  if (v < half - 1) path.push([side, half + 1.4, 0]);
  path.push([gate, half + .15, level]);
}

function visitPath(type: string, path: Waypoint[], slot: number) {
  if (type === 'airport') {
    // Enter the landside frontage, never walk across the runway.
    const [u,v]=path[0];
    if(v<24) {
      const edge=Math.sign(u||1)*(parcels.airport*10+1);
      path.push([edge,v,0],[edge,37,0]);
    }
    path.push([0,37,0]);
    path.push([0, 10, .17], [0, 6, .26], [0, -6, .26], [slot * 2.7, -14, .26]);
    return true;
  }
  if (type === 'marina_docks_small') {
    path.push([Math.min(17, Math.max(-17, path[0][0])), 17, .21], [17, 17, .21], [17, -7, .21]);
    return true;
  }
  const pier = type === 'pier_large';
  const gate = type === 'bus_terminal' ? 10.5 : type === 'gazebo_waterfront' ? 2.37 : type === 'sailing_museum' ? -5.84 :
    type === 'swan_pedal_boat' ? 5.62 : type === 'weathered_pier' ? -6.64 : 0;
  if (!pier) approach(path, type === 'bus_terminal' || type === 'sailing_museum' ? 20 : 10, gate, 0);
  switch (type) {
    case 'bus_terminal': path.push([10.5, 1, .12], [10.5, -4, .24], [10.5 + slot * 1.65, -7, .24]); break;
    case 'lighthouse': path.push([0, 9.5, .18], [0, 6.1, 1.1], [0, 2.1, 1.1], [slot * .26, -1.88, 1.1]); break;
    case 'pier_large': path.push([0, 9, .24], [0, -5.7, .24], [3, -5.7, .24]); break;
    case 'sailing_museum': path.push([gate, 19.92, .83], [gate, 12.89, .83], [gate, 3.63, 5.82], [gate, 2, 5.82]); break;
    case 'weathered_pier': path.push([gate, 9.8, .93], [gate, 5, .82], [gate, -6, .82]); break;
    case 'swan_pedal_boat': path.push([gate, 9.8, .77], [gate, 1 + slot, .77]); break;
    case 'beach_umbrella': path.push([0, 2.5 + slot, .16]); break;
    case 'kayak_rack': path.push([slot * 1.75, 9.05, .16]); break;
    case 'dune_beach': path.push([0, 9.9, .72], [slot * .26, -5, .19]); break;
    case 'pier_wood': path.push([0, 9.8, .89], [slot, -4.2, .89]); break;
    case 'dock_floating': path.push([0, 9.8, .19], [0, 6.1, 1.05], [slot, .5, 1.05]); break;
    case 'sailboat_mooring': case 'speedboat_jetty': path.push([0, 8, .72], [-5.8, 8, .72], [-5.8, slot, .72]); break;
    case 'viewing_deck': path.push([0, 9.8, .19], [0, 4.33, 1.69], [slot, -3.3, 1.69]); break;
    case 'boardwalk_wood': path.push([0, 9.7, .81], [slot * 1.45, -6, 1]); break;
    case 'water_steps':
      path.push([0,9.92,.13]);
      for(const [i,t] of promenade.entries()) {
        path.push([slot*i/25,t.z,t.top]);
        if(i===25) break;
      }
      break;
    case 'gazebo_waterfront': path.push([gate, 8, .7], [gate, 4, 1.16], [slot, 0, 1.16]); break;
    case 'waterfront_cafe': {
      const {x,z,dx,dz}=terraceChair(slot);
      const aisle=z-.74*dz;
      path.push([0,aisle,.16],[x-.74*dx,aisle,.16],[x,z,.16]);
      break;
    }
    case 'seafood_shack': path.push([slot * 1.74, 5, .16]); break;
    default: return false;
  }
  return true;
}

export function passengerPose(p: Pedestrian, grid: Tile[][], road: Pose) {
  if (p.cruise) return animate(p, { ...p.cruise, slope: 0 }, p.cruise.walking);
  const leaving = p.state === 'alighting_transit', boarding = p.state === 'boarding_transit';
  const waiting = p.state === 'waiting_transit', visit = p.state === 'at_recreation', exit = p.state === 'exiting_door';
  if (!waiting && !boarding && !leaving && !visit && !exit) return;
  const j = p.journey;
  const slot = ((j?.journeyId ?? p.id) % 5) - 2;
  if ((waiting || boarding) && p.shelter && grid[p.shelter.y]?.[p.shelter.x]?.building.type === 'bus_stop') {
    const s = space(grid, p.shelter.x, p.shelter.y, 1);
    const t = unit((p.accessTime ?? 0) / 1.6);
    const queue = route(s, [s.local(road.x, road.z, road.lift), [slot * 1.52, 9.5, .19], [slot * 1.52, 6, .16]], t, .31);
    if (waiting) return animate(p, t === 1 ? s.world([slot * 1.52, 6, .16], 0, 1) : queue, t < 1);
    road = queue;
  }
  if ((boarding || leaving) && p.stopDoor && !p.vehicleHandoff) {
    const bus = roadPose(p.stopDoor, grid);
    const t = unit(leaving ? 1 - p.buildingEntryProgress : p.buildingEntryProgress);
    const ahead = leaving ? BUS_DOORS.rear : BUS_DOORS.front;
    const x = bus.x + bus.dx * ahead - bus.dz * BUS_DOORS.side;
    const z = bus.z + bus.dz * ahead + bus.dx * BUS_DOORS.side;
    const d = (Math.hypot(x - road.x, z - road.z) || 1) * (leaving ? -1 : 1);
    return animate(p, {
      x: road.x + t * (x - road.x), z: road.z + t * (z - road.z), lift: road.lift + t * (bus.lift + .018 - road.lift),
      dx: (x - road.x) / d, dz: (z - road.z) / d, slope: 0
    }, true);
  }
  const x = visit ? p.destX : leaving || exit ? p.doorX : j?.boardX;
  const y = visit ? p.destY : leaving || exit ? p.doorY : j?.boardY;
  if (x == null || y == null) return;
  const tile = grid[y]?.[x];
  if (!tile) return;
  const type = tile.building.type;
  if (visit || exit) {
    if (!transportVisits.has(type) || exit && type !== 'airport') return;
    const size = type === 'airport' ? parcels.airport : type === 'bus_terminal' || type === 'marina_docks_small' || type === 'sailing_museum' ? 2 : 1;
    const site = space(grid, x, y, size);
    const path: Waypoint[] = [site.local(road.x, road.z, road.lift)];
    const seat = type==='waterfront_cafe' ? visitTicket(p)?.slot : undefined;
    const place = seat!==undefined && seat>=0 ? seat-2 : slot;
    const full = place>2;
    if (full) path.push([0,8,.16],[(place%7-3)*1.3,6,.16]);
    else if (!visitPath(type, path, place)) return;
    if (type === 'lighthouse' && p.activityProgress >= .32 && p.activityProgress <= .68) {
      // Visitors use the same ladder transfer as walkers. Fan out along
      // the gallery, look out, then retrace the arc to the hatch.
      const leg = Math.min(p.activityProgress, 1 - p.activityProgress);
      const t = unit((leg - .32) / .123);
      const angle = (slot || 3) * .81 * t;
      const s = Math.sin(angle), c = Math.cos(angle);
      const turn = Math.sign(slot || 3) * (p.activityProgress < .5 ? 1 : -1);
      const pos: Waypoint = [s * 2.26, c * 2.26, 20.645];
      return animate(p, t === 1 ? site.world(pos, s, c) : site.world(pos, c * turn, -s * turn), t < 1);
    }
    const back = exit || (!j?.oneWay && p.activityProgress > .5);
    const t = exit ? p.buildingEntryProgress : unit((back ? 1 - p.activityProgress : p.activityProgress) / .32);
    if(type==='waterfront_cafe' && t===1 && !full) {
      const chair=terraceChair(place);
      const seated=animate(p,site.world([chair.x,chair.z,.16],chair.dx,chair.dz),false);
      seated.play.action='rest';
      seated.play.seated=true;
      return seated;
    }
    return animate(p, route(site, path, t, .32, back && t < 1), t < 1);
  }
  if (!j || !['rail', 'high_speed', 'metro'].includes(j.mode) || p.vehicleHandoff) return;
  const seconds = stationSeconds(tile);
  if (!seconds) return;
  const deck = !!stationType(tile.elevated), metro = type === 'subway_station';
  const site = space(grid, x, y, deck || metro ? 1 : 2, deck);
  const path: Waypoint[] = [site.local(road.x, road.z, road.lift)];
  const side = path[0][1] < 0 ? -1 : 1;
  const level = deck ? 7.94 : type === 'rail_station' ? .64 : .77;
  if (deck) {
    if (isSpan(tile)) {
      path.push([-8.12 * side, 10 * side, 0], [-8.12 * side, 9.4 * side, 0], [-8.12 * side, 6.65 * side, level], [-7.01 * side, 6.65 * side, level]);
    } else {
      path.push([6.91 * side, 10 * side, 0], [6.91 * side, 8.33 * side, .05], [-6.32 * side, 8.33 * side, level], [-7.03 * side, 8.33 * side, level]);
    }
    path.push([-7.01 * side, 4.19 * side, level], [slot * 1.32, 4.19 * side, level]);
  } else if (metro) {
    approach(path, 10, 0, .16);
    path.push([0, 9.43, .4], [0, 5.36, 1.84], [0, 4.74, 1.84], [slot, -1.24, .36], [slot, -4.75, .26]);
  } else {
    const gate = type === 'rail_station' ? 0 : 3.72;
    path.push([gate, 19.96 * side, level], [gate, 14.57 * side, level], [slot * 1.63, 14.57 * side, level]);
  }
  if (metro) {
    const lower = metroTrip(p, grid);
    if (lower) {
      // The follow camera stays at the station threshold while the actor
      // changes scene. Only the basement draws the lower half of this leg.
      const surface = unit(1 + lower.t);
      return animate(p, route(site, path, surface, .14, leaving), surface < 1);
    }
  }
  const progress = leaving ? 1 - p.buildingEntryProgress : boarding ? 1 : unit((p.accessTime ?? 0) / seconds);
  const join = leaving ? unit(1 - p.buildingEntryProgress * 5) : boarding ? unit(p.buildingEntryProgress) : 0;
  if (join > 0) {
    const wait = path[path.length - 1];
    let end: Waypoint = [wait[0], -6.47, .26];
    if (!metro) {
      const door = p.trainDoor;
      let u = wait[0];
      if (door) {
        const { dx, dy } = ROAD_DIRECTION_OFFSETS[door.direction];
        const local = site.local(door.tileX + dx * door.progress, door.tileY + dy * door.progress);
        u = Math.max(-7, Math.min(7, local[0]));
      }
      end = [u, side * (deck ? 2.45 : 12.45), level];
    }
    return animate(p, route(site, [wait, [end[0], wait[1], wait[2]], end], join, .12, leaving), true);
  }
  return animate(p, route(site, path, leaving ? unit(progress * 1.25) : progress, .14, leaving), progress < 1);
}
