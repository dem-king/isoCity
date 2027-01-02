import type { GameState } from '@/types/game';
import type { EmergencyVehicle } from '../types';
import { buildingEntrance, travel, type Entrance, type VisitPose, type PortalPoint } from '../entrances';
import { DOCK_SECONDS, residentialCurb } from '../cityLife/rescue';
import { roomPoint } from './elevator';
import { steer, blend } from './curbPose';
import { roadPose } from './trafficPose';

type Pose = ReturnType<typeof roadPose> & { interior?: VisitPose };
type Motion = {
  van: Pose;
  focus: Pose;
  team?: Pose;
  patient?: Pose;
  patientHeight: number;
  open: number;
  aboard: boolean;
  walking: boolean;
};
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const offset = (p: Pose, ahead: number, side = 0): Pose => ({
  ...p, x: p.x + p.dx * ahead - p.dz * side, z: p.z + p.dz * ahead + p.dx * side,
});

// Cross the verge only after lining up with the red bay. The rear doors
// face the hospital and the visitor's parking space stays unobstructed.
function dock(road: Pose, e: Entrance, progress: number, leaving = false) {
  const bay = e.forecourt?.emergency;
  if (!bay) return road;
  const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw);
  const end = { ...bay, dx, dz, slope: 0 };
  const entry = offset(end, .26);
  entry.lift = e.base;
  // Reverse from a point beyond the driveway. Departures join at the
  // first point along the route that allows a forward turn.
  const along = (entry.x - road.x) * road.dx + (entry.z - road.z) * road.dz;
  if (leaving) {
    if (progress < .72) return steer(entry, road, 1 - ease(progress / .72));
    return blend(entry, end, ease((progress - .72) / .28));
  }
  const lane = offset(road, Math.max(.04, along + .21));
  if (progress < .31) return blend(road, lane, ease(progress / .31));
  if (progress < .72) {
    const t = ease((progress - .31) / .41);
    return steer(entry, lane, 1 - t);
  }
  return blend(entry, end, ease((progress - .72) / .28));
}

function visit(v: EmergencyVehicle, e: Entrance, p: Pose, moving: boolean): VisitPose {
  const x = p.x - e.threshold.x, z = p.z - e.threshold.z;
  return { ...p, entrance: e, journeyId: -v.id - 1, seated: false, moving,
    activity: v.state === 'treating' ? 'duty' : v.state === 'responding' ? 'exit' : 'enter',
    inside: x * Math.sin(e.yaw) + z * Math.cos(e.yaw) < 0,
    open: ease((.21 - Math.hypot(x, z)) / .085) };
}

// Pure sampling. Pausing, skipping a render or switching camera never
// moves the stretcher, opens a different door or spawns a second patient.
export function ambulanceMotion(v: EmergencyVehicle, grid: GameState['grid'], net?: GameState['roadNet']): Motion {
  const r = v.rescue;
  let van = roadPose(v, grid, net);
  if (r?.departureSeconds && v.state === 'dispatching' && !v.pathIndex) {
    const station = buildingEntrance(grid, v.stationX, v.stationY);
    const bay = station?.forecourt?.emergency;
    if (bay && station) {
      const road = roadPose({ ...v, progress: 0 }, grid, net);
      const along = (bay.x - road.x) * road.dx + (bay.z - road.z) * road.dz;
      const merge = v.path.length > 1 ? clamp(along + .21) : 0;
      const duration = r.departureSeconds + merge / v.speed;
      if (r.elapsed < duration) {
        const join = roadPose({ ...v, progress: merge }, grid, net);
        van = dock(join, station, 1 - r.elapsed / duration, true);
      }
    }
  }
  if (v.state === 'returning' && r?.arrival && !v.pathIndex && v.progress < .35) {
    const before = roadPose({ ...v, direction: r.arrival, path: undefined, progress: 0 }, grid, net);
    van = blend(before, van, ease(v.progress / .35));
  }
  const motion: Motion = { van, focus: van, open: 0, patientHeight: .045, walking: false,
    aboard: v.state === 'returning' || v.state === 'awaiting_route' };
  if (!r) return motion;
  const scene = v.state === 'responding';
  const care = v.state === 'treating';
  if (!scene && !care && v.state !== 'admitting') return motion;
  const site = scene ? r.home : r.hospital;
  const e = site && buildingEntrance(grid, site.x, site.y);
  if (!scene && !e) return motion;
  if (!scene && e) {
    motion.van = motion.focus = van = dock(van, e, care ? 1 : v.respondTime / DOCK_SECONDS);
    motion.aboard = true;
    if (!care && v.respondTime < DOCK_SECONDS) return motion;
  }
  const t = care ? 1 : scene ? v.respondTime / r.pickupSeconds :
    (v.respondTime - DOCK_SECONDS) / (r.admissionSeconds - DOCK_SECONDS);
  motion.open = ease(t / .055) * (1 - ease((t - (scene ? .95 : .35)) / .05));
  const tail = offset(van, -.228);
  const hatch = offset(van, -.072);
  const points: PortalPoint[] = [tail, offset(van, -.27)];
  if (scene) {
    const curb = !e && r.home && residentialCurb(grid, r.home);
    if (e) points.push(...e.approach);
    else if (curb) points.push({ x: curb.access.x - curb.dx * .415, z: curb.access.y - curb.dy * .415, lift: van.lift });
    else points.push(offset(van, -.225, .19), offset(van, .029, .19));
  } else if (e) {
    if (e.forecourt?.emergency) {
      // Wheel straight out of the bay before turning into the central aisle.
      points.push(roomPoint(e, 0, 1 - e.v - .42), e.outside);
    } else points.push(...e.approach);
    points.push(e.threshold, e.inside, roomPoint(e, 0, -e.depth + .185));
  }
  const back = scene && t >= .58;
  const progress = clamp(scene ? back ? (t - .58) / .30 : (t - .10) / .29 : (t - .15) / .85);
  // Orient the stretcher from the two handles, smoothing sharp corners.
  const along = back ? 1 - progress : progress;
  const team = travel(points, along);
  motion.walking = progress > 0 && progress < 1;
  if (motion.walking) {
    const a = travel(points, along - .035), b = travel(points, along + .035);
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d > .0001) {
      team.dx = (b.x - a.x) / d;
      team.dz = (b.z - a.z) / d;
    }
  }
  const outside = ease((t - .04) / (scene ? .06 : .11)) * (scene ? 1 - ease((t - .88) / .075) : 1);
  const rear = { ...hatch, dx: -van.dx, dz: -van.dz };
  const bed = outside < 1 ? blend(rear, team, outside) : team;
  // The lens turns during the pause to load the patient. The stretcher
  // itself stays head first relative to the patient on the return walk.
  const fromRear = 1 - ease((t - (scene ? .10 : .15)) / .05);
  const turn = Math.PI * (fromRear + (scene ? ease((t - .5) / .08) : 0));
  const facing = { ...bed, dx: bed.dx*Math.cos(turn) - bed.dz*Math.sin(turn),
    dz: bed.dz*Math.cos(turn) + bed.dx*Math.sin(turn) };
  const focus: Pose = { ...blend(van, facing, outside) };
  if (outside > 0) motion.team = bed;
  motion.focus = focus;
  if (e) focus.interior = visit(v, e, focus, motion.walking);
  if (scene && t < .5) {
    // Lift beside the trolley, then slide the patient over the guard rail.
    const lift = ease((t - .39) / .055), over = ease((t - .445) / .055);
    motion.patient = offset(travel(points, 1), 0, .036 * (1 - over));
    motion.patientHeight = .003 + .042 * lift + .012 * Math.sin(Math.PI * over);
  } else if (outside > 0) motion.patient = bed;
  motion.aboard = !motion.patient;
  return motion;
}
