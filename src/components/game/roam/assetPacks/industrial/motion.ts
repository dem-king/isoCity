import type { BuildingType } from '@/types/game';
import { clamp01, ease } from './bay';

type Cell = { x: number; y: number };
export type Driveway = {
  x: number; z: number; lift: number; dx: number; dz: number;
  apron: number; depth: number;
};
export type Stop = Cell & { type: BuildingType; curb: Cell; drive?: Driveway };
export type Pose = { x:number; z:number; lift:number; dx:number; dz:number; slope:number };
export const stages = {
  loading:'装车中', depart:'驶出车库', outbound:'配送中', dock:'倒入装卸位',
  unloading:'卸货中', leave:'驶离装卸位', returning:'返仓途中', park:'倒车入库', closing:'已回库',
};
export type Stage = keyof typeof stages;
export type FreightRun = {
  home: Stop; customer: Stop; stage: Stage; elapsed: number;
  back: Cell[];
  arrival?: import('@/components/game/types').CarDirection;
};

export const inTraffic = (stage: Stage) => stage === 'outbound' || stage === 'returning';
export const mergeProgress = .23;
export function currentStop(run: FreightRun) {
  return run.stage === 'depart' || run.stage === 'loading' || run.stage === 'park' || run.stage === 'closing'
    ? run.home : run.customer;
}
export function seconds(stage: Stage, drive?: Driveway) {
  if(stage === 'loading' || stage === 'closing') return 1.65;
  if(stage === 'unloading') return 3.8;
  const reverse = stage === 'park' || stage === 'dock';
  return drive ? (drive.apron + .65) / .37 + (reverse ? 1.65 : .45) : 1.2;
}
export const berth = (drive: Driveway) => Math.min(.32, drive.depth - .137);

// Longitudinal distance to the threshold. During the turn all four wheels
// have already passed the parcel boundary. Reversing uses the same tangent.
function frontAt(stage: Stage, t: number, drive: Driveway) {
  const back = berth(drive);
  if(stage === 'loading' || stage === 'unloading' || stage === 'closing') return -back;
  const reverse = stage === 'park' || stage === 'dock';
  return ease(reverse ? (1 - t) / .78 : t) * (drive.apron + back + .55) - back;
}
export function occupiesLane(run: FreightRun, dt = 0) {
  if(inTraffic(run.stage)) return true;
  const drive = currentStop(run).drive;
  if(!drive) return true;
  const t = (run.elapsed+dt)/seconds(run.stage,drive);
  return frontAt(run.stage,t,drive) >= drive.apron + .17;
}
export function doorMotion(stage: Stage, t: number, drive: Driveway) {
  if(stage === 'loading') return ease((t - .24) / .76);
  if(stage === 'closing') return 1 - ease(t / .78);
  if(stage === 'unloading') return 1;
  if(inTraffic(stage)) return 0;
  const front = frontAt(stage,t,drive);
  return 1 - ease((front - .15) / .27);
}
export function gateAt(run: FreightRun, x: number, y: number) {
  if(inTraffic(run.stage)) return 0;
  const stop = currentStop(run);
  if(!stop.drive || stop.x !== x || stop.y !== y) return 0;
  return doorMotion(run.stage,run.elapsed / seconds(run.stage,stop.drive),stop.drive);
}

export function maneuver(stage: Stage, t: number, drive: Driveway, road: Pose): Pose {
  const {x,z,lift,dx,dz,apron} = drive;
  const position = frontAt(stage,t,drive);
  if(position <= apron) return { x:x+dx*position, z:z+dz*position, lift, dx,dz,slope:0 };

  // Pull beyond the bay before shifting into reverse. This short run also
  // avoids interpolating a turn through a wall when the door is off-centre.
  const reverse = stage === 'dock' || stage === 'park';
  const over = reverse ? .34 * ease(t / .22) : 0;
  const a = x + dx * apron, b = z + dz * apron;
  const endX = road.x + road.dx*over, endZ = road.z + road.dz*over;
  const u = clamp01((position-apron)/.55), v = 1-u;
  const tangent = (p:number,q:number,d:number,r:number) =>
    (v*v*d*.2 + 2*v*u*(q-p-r*.19-d*.2) + u*u*r*.19);
  const curve = (p:number,q:number,d:number,r:number) =>
    p*v*v*v + 3*(p+d*.2)*v*v*u + 3*(q-r*.19)*v*u*u + q*u*u*u;
  const tx = tangent(a,endX,dx,road.dx), tz = tangent(b,endZ,dz,road.dz);
  const length = Math.hypot(tx,tz);
  return {x:curve(a,endX,dx,road.dx), z:curve(b,endZ,dz,road.dz),
    lift:lift+(road.lift-lift)*ease(u), slope:road.slope*ease(u),
    dx:length>1e-6 ? tx/length : dx, dz:length>1e-6 ? tz/length : dz};
}

export function dockingPose(run: FreightRun, road: Pose, fromCurb?: Pose) {
  if(inTraffic(run.stage)) return road;
  const { drive } = currentStop(run);
  const t = clamp01(run.elapsed/seconds(run.stage,drive));
  if(drive) return maneuver(run.stage,t,drive,road);
  if(!fromCurb || run.stage !== 'leave') return road;
  // A curbside customer may need a U-turn onto the opposite lane.
  const a = fromCurb, s = ease(t);
  const turn = Math.atan2(a.dx*road.dz-a.dz*road.dx,a.dx*road.dx+a.dz*road.dz);
  const angle = Math.atan2(a.dz,a.dx)+turn*s, reach = .118*Math.sin(Math.PI*s);
  return { x:a.x+(road.x-a.x)*s+reach*a.dx, z:a.z+(road.z-a.z)*s+reach*a.dz,
    dx:Math.cos(angle),dz:Math.sin(angle),lift:a.lift+(road.lift-a.lift)*s,slope:road.slope*s };
}
