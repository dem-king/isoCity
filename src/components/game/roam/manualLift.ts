import type { GameState } from '@/types/game';
import { buildingEntrance, type VisitPose } from '../entrances';
import { elevatorPlan, manualElevatorPose, type ElevatorPhase } from './elevator';
import type { WalkPosition } from './walkSurface';

export const liftLabels: Record<ElevatorPhase, string> = {
  waiting: '候梯', opening: '开门', boarding: '进入轿厢', closing: '关门',
  riding: '运行中', arriving: '到站开门', leaving: '走出电梯', shutting: '关门', done: '已到达',
};

export type LiftDisplay = {
  floor: number; floors: number; ready: boolean;
  target?: number; phase?: ElevatorPhase;
};

export function liftDisplay(visit?: VisitPose | null): LiftDisplay | null {
  if (!visit?.inside) return null;
  const { entrance: e, elevator: ride } = visit;
  const plan = elevatorPlan(e);
  if (!plan) return null;
  const dx = visit.x - plan.landing.x, dz = visit.z - plan.landing.z;
  // Limit auto-boarding to the free aisle in front of the lift.
  const ready = Math.abs(dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) < .083 &&
    Math.hypot(dx, dz) <= .13;
  return { floor: ride?.floor ?? e.floor, floors: plan.floors, ready,
    target: ride?.toFloor, phase: ride?.phase };
}

/** A free walker owns a clock, never a simulated resident or their trip. */
export function createManualLift() {
  let trip: { start: VisitPose; to: number; elapsed: number; approach: number } | null = null;
  function call(walker: WalkPosition | null, to: number) {
    const start = walker?.visit;
    const panel = liftDisplay(start);
    if (!start || !panel?.ready || trip || !Number.isInteger(to) ||
        to < 0 || to >= panel.floors || to === panel.floor) return false;
    const { landing } = elevatorPlan(start.entrance)!;
    trip = { start, to, elapsed: 0, approach: Math.hypot(start.x - landing.x, start.z - landing.z) / .2 };
    return true;
  }
  function step(state: GameState, dt: number): WalkPosition | null {
    if (!trip) return null;
    const { start, to, approach } = trip;
    const e = start.entrance;
    const base = buildingEntrance(state.grid, e.x, e.y);
    if (!base || base.type !== e.type || base.yaw !== e.yaw || base.mirror !== e.mirror || base.base !== e.base) {
      trip = null;
      return null;
    }
    trip.elapsed += dt;
    const pose = manualElevatorPose(base, e.floor, to, trip.elapsed - approach);
    if (trip.elapsed < approach) {
      const t = trip.elapsed / approach;
      pose.x = start.x + (pose.x - start.x) * t;
      pose.z = start.z + (pose.z - start.z) * t;
      pose.moving = true;
    }
    if (pose.elevator?.done) {
      trip = null;
      delete pose.elevator;
    }
    return { x: pose.x, z: pose.z, y: pose.lift + .082, visit: pose };
  }
  return { call, step, reset() { trip = null; } };
}
