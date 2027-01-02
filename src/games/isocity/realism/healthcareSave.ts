import type { EmergencyVehicle } from '@/components/game/types';
import { AMBULANCE_SPEED } from './accidents';
import { diagnoses, type Healthcare, type MedicalCase } from './healthcare';

type Point = { x: number; y: number };
const coordinate = (n: number, size: number) => Number.isInteger(n) && n >= 0 && n < size;
// 住址和医院使用真实建筑坐标，车辆和路径必须落在整数道路格。
const position = (n: number, size: number) => Number.isFinite(n) && n >= 0 && n < size;
const address = (p: Point, size: number) => p && position(p.x, size) && position(p.y, size);
const inside = (p: Point, size: number) => p && coordinate(p.x, size) && coordinate(p.y, size);
const nonnegative = (n: number) => Number.isFinite(n) && n >= 0;
const directions = ['north', 'south', 'east', 'west'];
const phases = ['dispatching', 'responding', 'returning', 'admitting', 'treating', 'awaiting_route'];

function readVehicle(c: MedicalCase, size: number): EmergencyVehicle | undefined {
  const v = c.vehicle, r = v?.rescue;
  if (!v || !r || v.type !== 'ambulance' || !coordinate(v.id, Number.MAX_SAFE_INTEGER) ||
    !phases.includes(v.state) || !directions.includes(v.direction) || !address(r.hospital, size) ||
    ![v.tileX,v.tileY,v.targetX,v.targetY].every(n => coordinate(n, size)) ||
    ![v.stationX,v.stationY].every(n => position(n, size)) ||
    ![v.respondTime, v.flashTimer, v.progress, r.elapsed, r.pickupSeconds, r.admissionSeconds, r.departureSeconds].every(nonnegative) ||
    v.progress >= 1 || !r.pickupSeconds || (v.state === 'admitting' && r.admissionSeconds <= 2.8) ||
    !Array.isArray(v.path) || !coordinate(v.pathIndex, v.path.length) || v.path.length > size * size ||
    !v.path.every((p,i) => inside(p, size) && (!i || Math.abs(v.path[i-1].x-p.x) + Math.abs(v.path[i-1].y-p.y) === 1)) ||
    v.path[v.pathIndex]?.x !== v.tileX || v.path[v.pathIndex]?.y !== v.tileY) return;
  const { person, id, diagnosis } = c;
  return { ...v, speed: AMBULANCE_SPEED, laneOffset: 0, water: 0,
    rescue: { ...r, home: c.home, severity: c.severity, patient: { id, person, diagnosis },
      arrival: r.arrival && directions.includes(r.arrival) ? r.arrival : undefined,
      sceneSeconds: nonnegative(r.sceneSeconds ?? -1) ? r.sceneSeconds : undefined,
      reported: r.reported === true || c.admitted != null } };
}

// Ignore corrupt individual entries. An invalid transport checkpoint can be
// re-dispatched to an existing household but must never become a discharge.
export function normalizeHealthcare(raw: Healthcare | undefined, size: number, tick: number): Healthcare | undefined {
  if (!Array.isArray(raw?.cases)) return;
  const ids = new Set<number>(), vehicles = new Set<number>();
  const cases: MedicalCase[] = [];
  let serial = coordinate(raw.serial, Number.MAX_SAFE_INTEGER) ? Math.max(1, raw.serial) : 1;
  for (const c of raw.cases.slice(0, 2048)) {
    if (!c?.person || !coordinate(c.id, Number.MAX_SAFE_INTEGER) || ids.has(c.id) ||
        typeof c.person.name !== 'string' || typeof c.person.id !== 'string' ||
        !coordinate(c.person.slot, 100000) || !coordinate(c.person.age, 150) || !nonnegative(c.person.appearance) ||
        !Object.hasOwn(diagnoses, c.diagnosis) || !['serious','minor'].includes(c.severity) ||
        !coordinate(c.onset, tick + 1) || (c.home && !address(c.home, size)) || (c.hospital && !address(c.hospital, size)) ||
        [c.dispatched,c.pickedUp,c.admitted,c.discharged].some(t => t != null && (!coordinate(t, tick+1) || t < c.onset))) continue;
    const vehicle = c.discharged == null ? readVehicle(c, size) : undefined;
    if (vehicle && vehicles.has(vehicle.id)) continue;
    if (!vehicle && !c.home && c.discharged == null) continue;
    if (vehicle) vehicles.add(vehicle.id);
    serial = Math.max(serial, c.id + 1);
    ids.add(c.id);
    cases.push({ ...c, vehicle, reason: typeof c.reason === 'string' ? c.reason.slice(0, 80) : undefined });
  }
  return { serial, cases, completed: coordinate(raw.completed, Number.MAX_SAFE_INTEGER) ? raw.completed : 0 };
}

export function resizeHealthcare(book: Healthcare, delta: number, size: number): Healthcare {
  const move = <P extends Point>(p: P): P => ({ ...p, x: p.x + delta, y: p.y + delta });
  const cases: MedicalCase[] = [];
  for (const c of book.cases) {
    const home = c.home && move(c.home);
    let hospital = c.hospital && move(c.hospital);
    if (home && !address(home, size)) continue;
    if (hospital && !address(hospital, size)) hospital = undefined;
    let vehicle: EmergencyVehicle | undefined;
    const v = c.vehicle;
    if (v?.rescue && hospital) {
      const path = v.path.map(move);
      if (path.every(p => inside(p, size)) && [v.stationX,v.stationY].every(n => position(n + delta, size)) &&
          [v.targetX,v.targetY].every(n => coordinate(n + delta, size))) {
        vehicle = { ...v, stationX: v.stationX + delta, stationY: v.stationY + delta,
          targetX: v.targetX + delta, targetY: v.targetY + delta, tileX: v.tileX + delta, tileY: v.tileY + delta,
          path, rescue: { ...v.rescue, hospital, home } };
      }
    }
    if (!vehicle && !home && c.discharged == null) continue;
    cases.push({ ...c, home, hospital, vehicle });
  }
  return { ...book, cases };
}
