import type { Bus } from '../../../types';

// Measured from the centre of a 12 m bus, in tiles. The passenger
// trajectory and the visible door panels share these coordinates.
export const BUS_DOORS = { front: .234, rear: -.048, side: .065 } as const;

export const MANOEUVRE = 3.2;
type Stop = { x: number; y: number };

/** Reserve a physical service bay. Occupied depots hold returning buses at the kerb. */
export function enterDepot(bus: Bus, fleet: Bus[], depot: Stop, dispatch = false, wait = 0) {
  const occupied = fleet.filter(b => b !== bus && b.depotVisit?.x === depot.x && b.depotVisit.y === depot.y);
  const bay = [1, 0, 2].find(i => !occupied.some(b => b.depotVisit?.bay === i));
  if (bay === undefined) return false;
  bus.depotVisit = { ...depot, bay, elapsed: dispatch ? MANOEUVRE : 0, wait, arrival: bus.direction };
  bus.waitingFor = undefined;
  bus.stopTimer = 0;
  bus.progress = bus.pathIndex = 0;
  bus.entryDir = undefined;
  return true;
}

export function advanceDepot(bus: Bus, dt: number) {
  const visit = bus.depotVisit;
  if (!visit) return false;
  visit.elapsed += Math.max(0, dt);
  if (visit.elapsed >= MANOEUVRE * 2 + visit.wait) bus.depotVisit = undefined;
  return true;
}
