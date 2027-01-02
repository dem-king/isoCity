import { MathUtils } from 'three';
import { ROAD_DIRECTION_OFFSETS } from '@/lib/roadTypes';
import type { GameState } from '@/types/game';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import type { ParkedVehicle, Pedestrian } from '../types';
import { roadHeightAt } from '../terrainProjection';
import { villaDriveway } from './buildings';
import { roadPose } from './trafficPose';

type Grid = GameState['grid'];
type Net = GameState['roadNet'];
type Pose = ReturnType<typeof roadPose>;
const { lerp, smoothstep } = MathUtils;

export function blend(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const turn = Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz);
  const heading = Math.atan2(a.dz, a.dx) + turn * t;
  return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), dx: Math.cos(heading), dz: Math.sin(heading),
    lift: lerp(a.lift, b.lift, t), slope: lerp(a.slope, b.slope, t) };
}

// Use the tangent of a short cubic for steering. Linear interpolation of
// the heading alone makes a returning car spin sideways through the kerb.
export function steer(a: Pose, b: Pose, t: number) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const length = Math.min(.13, Math.hypot(a.x - b.x, a.z - b.z) * .46);
  const u = 1 - t, s = t * t * (3 - 2 * t);
  const x = lerp(a.x, b.x, s) + 3 * length * u * t * (u * a.dx - t * b.dx);
  const z = lerp(a.z, b.z, s) + 3 * length * u * t * (u * a.dz - t * b.dz);
  const tx = 2 * t * u * (b.x - a.x) + length * (u * (1 - 3 * t) * a.dx + t * (3 * t - 2) * b.dx);
  const tz = 2 * t * u * (b.z - a.z) + length * (u * (1 - 3 * t) * a.dz + t * (3 * t - 2) * b.dz);
  const d = Math.hypot(tx, tz);
  if (d < .0001) return blend(a, b, t);
  return { x, z, dx: tx / d, dz: tz / d, lift: lerp(a.lift, b.lift, s), slope: lerp(a.slope, b.slope, s) };
}

export function inGarage(v: ParkedVehicle) {
  return v.mode === 'car' && v.car.driver?.villaType && v.car.parking?.phase === 'parking';
}

// The pedestrian owns the parked vehicle for the duration of a visit, including
// the time spent indoors. Use its original road tangent even after turning back.
export function parkedPose(v: ParkedVehicle, grid: Grid, net?: Net, arriving = 1): Pose {
  const bike = v.mode === 'bike';
  const vehicle = bike ? v.bike : v.car;
  const trip = bike ? v.bike.journey : v.car.driver;
  if (trip && inGarage(v)) return villaDriveway(grid, trip.homeX, trip.homeY);
  if (v.dropOff) return roadPose(vehicle, grid, net, v.mode);
  if (v.bay?.forecourt) {
    const { cx: x, cy: z, dx, dy: dz, forecourt } = v.bay;
    const stall = { x, z, dx, dz, lift: forecourt.lift, slope: 0 };
    if (arriving >= .46) return stall;
    // Finish turning before the gate, then follow the marked lane head-on.
    const gate = { ...stall, x: x - dx * .26, z: z - dz * .26, lift: forecourt.walk.lift };
    if (arriving >= .31) return blend(gate, stall, smoothstep(arriving, .31, .46));
    return steer(roadPose(vehicle, grid, net, v.mode), gate, smoothstep(arriving, 0, .31));
  }
  if (v.bay) {
    const { cx: x, cy: z } = v.bay;
    const step = ROAD_DIRECTION_OFFSETS[vehicle.direction];
    const sign = step.dx * v.bay.dx + step.dy * v.bay.dy < 0 ? -1 : 1;
    const dx = sign * v.bay.dx, dz = sign * v.bay.dy;
    const height = (d: number) => roadHeightAt(grid, x + d * dx, z + d * dz, true) * TERRAIN_STEP_3D;
    const bay = { x, z, dx, dz, lift: height(0), slope: (height(.08) - height(-.08)) / .16 };
    if (arriving >= .46) return bay;
    return steer(roadPose(vehicle, grid, net, v.mode), bay, smoothstep(arriving, 0, .46));
  }
  const curb = roadPose({ ...vehicle, progress: 0, sidewalkSide: v.side }, grid, net, 'ped');
  const { dx, dz } = curb;
  const side = (v.side === 'left' ? -1 : 1) * (bike ? .047 : .091);
  const ahead = bike ? .103 : .211;
  const x = curb.x + dx * ahead - dz * side, z = curb.z + dz * ahead + dx * side;
  const bay = { ...curb, x, z, lift: roadHeightAt(grid, x, z, true) * TERRAIN_STEP_3D };
  if (arriving >= .46) return bay;
  return steer(roadPose(vehicle, grid, net, v.mode), bay, smoothstep(arriving, 0, .46));
}

export function pullAway(road: Pose, v: ParkedVehicle | undefined, t: number | undefined, grid: Grid, net?: Net) {
  if (v?.bay?.forecourt && !v.revoked && t != null && t < 1) {
    const stall = parkedPose(v, grid, net);
    const gate = { ...stall, x: stall.x - stall.dx * .27, z: stall.z - stall.dz * .27,
      lift: v.bay.forecourt.walk.lift };
    if (t <= .28) return blend(stall, gate, smoothstep(t, 0, .28));
    // Back up along a curve until facing the return lane, then move forward.
    // The turn must end behind the merge point even for an offset driveway.
    const along = (gate.x - road.x) * road.dx + (gate.z - road.z) * road.dz;
    const offset = Math.min(-.05, along - .17);
    const lane = { ...road, x: road.x + road.dx * offset, z: road.z + road.dz * offset };
    if (t <= .69) return steer(lane, gate, 1 - smoothstep(t, .28, .69));
    return blend(lane, road, smoothstep(t, .69, 1));
  }
  return v && !v.revoked ? steer(parkedPose(v, grid, net), road, t ?? 1) : road;
}

export function handoffMotion(p: Pedestrian) {
  if (!p.vehicleHandoff) return;
  if (p.state === 'alighting_transit') return p.buildingEntryProgress;
  if (p.state === 'boarding_transit') return 1 - p.buildingEntryProgress;
}

// First move the entire vehicle to its bay, step out beside it and only
// then walk to the sidewalk. Pickup reverses the walk, not the parking turn.
export function handoffPose(p: Pedestrian, v: ParkedVehicle, t: number, sidewalk: Pose, grid: Grid, net?: Net) {
  const boarding = p.state === 'boarding_transit';
  const bay = parkedPose(v, grid, net, boarding ? 1 : t);
  const garage = inGarage(v);
  const start = boarding || garage ? 0 : .46;
  if (t <= start) return bay;
  const progress = (t - start) / (1 - start);
  const side = (v.side === 'left' ? 1 : -1) * (v.mode === 'car' ? .06 : .031);
  const step = garage ? { ...bay, x: bay.x + bay.dx * .193, z: bay.z + bay.dz * .193 } :
    { ...bay, x: bay.x - bay.dz * side, z: bay.z + bay.dx * side };
  const lot = v.bay?.forecourt;
  if (lot) return blend(bay, { ...lot.walk, dx: bay.dx, dz: bay.dz, slope: 0 }, smoothstep(progress, 0, 1));
  const dist = Math.hypot(sidewalk.x - step.x, sidewalk.z - step.z);
  const sign = boarding ? -1 : 1;
  if (dist > .001 && !garage) {
    step.dx = sign * (sidewalk.x - step.x) / dist;
    step.dz = sign * (sidewalk.z - step.z) / dist;
  }
  const split = garage ? .45 : .31;
  if (progress < split) return blend(bay, step, smoothstep(progress, 0, split));
  return blend(step, sidewalk, smoothstep(progress, split, 1));
}

export function riding(p: Pedestrian) {
  const t = handoffMotion(p);
  if (t === undefined) return false;
  return t < (p.state === 'boarding_transit' ? .2 : inGarage(p.vehicleHandoff!) ? .23 : .565);
}
