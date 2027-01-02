import { siteTile } from '@/games/isocity/freeBuildings';
import type { Tile } from '@/types/game';
import type { Bus, CarParkingState } from '../../../types';
import { getParkingSpec } from '@/games/isocity/types/parking';
import { MANOEUVRE } from './depot';
import { faceRoad, route, space, unit, type Pose, type Site, type Waypoint } from './space';

export const basementLevel = -4.6;

export function depotPose(grid: Tile[][], visit: NonNullable<Bus['depotVisit']>, road: Pose) {
  if (grid[visit.y]?.[visit.x]?.building.type !== 'bus_terminal') return road;
  const site = space(grid, visit.x, visit.y, 2);
  const x = -13.225 + 7.05 * visit.bay;
  const leaving = visit.elapsed > MANOEUVRE + visit.wait;
  const t = unit((leaving ? 2 * MANOEUVRE + visit.wait - visit.elapsed : visit.elapsed) / MANOEUVRE);
  const p = route(site, [site.local(road.x, road.z, road.lift), [x, 18, .12], [x, 6, .12], [x, -11, .12]], t, 3);
  // Reverse out of the bay into the apron before steering onto the line.
  return faceRoad(p, road, leaving ? t * .36 : t);
}

function stall(grid: Tile[][], x: number, y: number, index: number) {
  const type = siteTile(grid, x, y)?.building.type;
  const spec = type ? getParkingSpec(type) : undefined;
  const slot = spec?.slots[index];
  if (!slot) return;
  const size = type === 'parking_lot' || type === 'parking_tower' ? 1 : 2;
  const site = space(grid, x, y, size);
  const target: Waypoint = slot.hidden ? [-1.54, -4.8, .16] :
    [(slot.u - size / 2) * 20, (slot.v - size / 2) * 20, type === 'parking_garage' ? 12.12 : type === 'parking_underground' ? basementLevel : .12];
  return { site, target, size, type };
}

export function parkedCar(grid: Tile[][], x: number, y: number, index: number) {
  const bay = stall(grid, x, y, index);
  if (bay) return bay.site.world(bay.target, 0, Math.sign(bay.target[1]));
}

// The central aisle of a surface lot is parallel to X. The two tangents
// meet at the stall centreline. Reverse round the opposite arc to leave
// nose first, except for the end bay where there is no turning apron.
function surfaceTurn(site: Site, size: number, target: Waypoint, road: Pose, t: number, exit: boolean) {
  const [u,v,h] = target, m = site.m, sign = Math.sign(v);
  const radius = 4.5;
  const forward = exit && m*u - radius - 2.25 >= -size*10;
  const bend = forward ? -m : m;
  const tangent = u + bend*radius;
  const edge = m*(size*10 + 1.6);
  const start = site.local(road.x,road.z,road.lift);
  const access = Math.hypot(start[0]-edge,start[1]);
  const aisle = m*(edge-tangent);
  const arc = radius*Math.PI/2;
  const travel = unit(t)*(access+aisle+arc+Math.abs(v)-radius);
  // Brake to zero at the direction change, then accelerate into the
  // outbound aisle. Match the cruise speed at both ends of this interval.
  const turnPoint = access+aisle;
  const delta = travel-turnPoint;
  const blend = Math.min(1,Math.abs(delta)/2);
  const d = forward ? turnPoint+delta*blend*(2-blend) : travel;
  if (d < access) {
    // Hermite blend into the flat aisle, tangent at the gate.
    const f=d/access, q=f*f*(3-2*f), lead=f*(1-f)**2, tail=f*f*(1-f);
    const x=start[0]+(edge-start[0])*q + lead*(edge-start[0]) + tail*m*access*.62;
    const z=start[1]*(1-q-lead);
    const dx=(edge-start[0])*(1+2*f-3*f*f) + m*access*.62*(2*f-3*f*f);
    const dz=-start[1]*(1+2*f-3*f*f);
    const length=(Math.hypot(dx,dz)||1)*(forward?-1:1);
    return faceRoad(site.world([x,z,start[2]+(h-start[2])*q],dx/length,dz/length),road,f*.22);
  }
  if (d < access+aisle) return site.world([edge-m*(d-access),0,h],-bend,0);
  const turn = d-access-aisle;
  if (turn >= arc) return site.world([u,sign*(radius+turn-arc),h],0,sign);
  const a=turn/radius, c=Math.cos(a), s=Math.sin(a);
  return site.world([u+bend*radius*(1-s),sign*radius*(1-c),h],-bend*c,sign*s);
}

export function parkingPose(grid: Tile[][], parking: CarParkingState, road: Pose) {
  const [x, y] = parking.lotKey.split(',').map(Number);
  const bay = stall(grid, x, y, parking.slot);
  if (!bay) return road;
  const { site, target, size, type } = bay;
  const [u, , h] = target;
  const exit = parking.phase === 'exiting';
  const t = exit ? 1 - (parking.progress ?? 0) : parking.progress ?? 0;
  const path: Waypoint[] = [site.local(road.x, road.z, road.lift)];
  switch (type) {
    case 'parking_garage':
      path.push([0, 22, .12], [0, 14.83, .12], [16.24, 14.83, .12]);
      for (let f = 0; f < 3; f++) {
        const s = f === 1 ? -1 : 1, top = 4 * f + .12;
        path.push([16.24 * s, 13 * s, top], [16.24 * s, -13 * s, top + 4], [16.24 * s, -14.83 * s, top + 4]);
        if (f !== 2) path.push([-16.24 * s, -14.83 * s, top + 4]);
      }
      path.push([11.28, -14.83, h], [11.28, 0, h], [u, 0, h]);
      break;
    case 'parking_tower':
      path.push([-1.54, 10, .16], [-1.54, 5, .16]);
      break;
    case 'parking_underground':
      path.push([6.7, 21, .12], [6.7, 9.78, .12], [6.7, 3.8, .12], [6.7, -11.2, h],
        [6.7, -14.36, h], [14.93, -14.36, h], [14.93, 7.72, h], [u, 7.72, h]);
      break;
    default:
      return surfaceTurn(site, size, target, road, t, exit);
  }
  path.push(target);
  // Reverse out of the stall, then drive down the same ramps in the other direction.
  const pose = route(site, path, t, type === 'parking_garage' ? 1.65 : 1.9, exit);
  if (exit) {
    const tail = type === 'parking_garage' ? .049 : type === 'parking_tower' ? .74 : type === 'parking_underground' ? .077 : .29;
    const a = Math.PI * unit((t - 1 + tail) / (.42 * tail));
    const dx = pose.dx * Math.cos(a) - pose.dz * Math.sin(a);
    pose.dz = pose.dz * Math.cos(a) + pose.dx * Math.sin(a);
    pose.dx = dx;
  }
  return faceRoad(pose, road, type === 'parking_garage' ? t * 5 : t);
}
