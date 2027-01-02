import { siteTile } from '@/games/isocity/freeBuildings';
import type { GameState } from '@/types/game';
import type { AccidentIncident } from '@/games/isocity/realism/accidents';
import { hashString } from '@/games/isocity/feedback/names';
import {
  activeAt, emptyHealthcare, livingAtHome, recordCase, recoveryUntil, reportIllness, treatmentSeconds, triage,
  type HealthView, type Healthcare, type MedicalCase,
} from '@/games/isocity/realism/healthcare';
import type { EmergencyVehicle } from '../types';
import type { CityLifeRuntime } from './engine';
import type { TileCoord } from './cityIndex';
import { dispatchHome, homeStations } from './rescue';

type Incidents = Map<string, AccidentIncident>;
type Serial = { current: number };

export function restoreCare(book: Healthcare | undefined, fleet: EmergencyVehicle[], serial: Serial, accidents: Incidents) {
  for (const c of book?.cases ?? []) {
    if (!c.vehicle?.rescue || c.discharged != null || fleet.some(v => v.rescue?.patient?.id === c.id)) continue;
    const v = structuredClone(c.vehicle);
    serial.current = Math.max(serial.current, v.id + 1);
    fleet.push(v);
    if (!c.home && (v.state === 'responding' || v.state === 'dispatching')) {
      accidents.set(v.targetX + ',' + v.targetY, { x: v.targetX, y: v.targetY, severity: c.severity,
        vehicleId: v.id, timeRemaining: 40, totalTime: 40, dispatchSeconds: v.rescue!.elapsed });
    }
  }
}

function checkpoint(c: MedicalCase, v: EmergencyVehicle, tick: number, save: boolean): MedicalCase {
  const r = v.rescue!;
  if (!save && c.vehicle?.state === v.state &&
      c.hospital?.x === r.hospital.x && c.hospital.y === r.hospital.y) return c;
  const loaded = v.state !== 'dispatching' && v.state !== 'responding';
  return { ...c, vehicle: structuredClone(v), hospital: { ...r.hospital }, reason: undefined,
    dispatched: c.dispatched ?? tick, pickedUp: c.pickedUp ?? (loaded ? tick : undefined),
    admitted: c.admitted ?? (v.state === 'treating' ? tick : undefined) };
}

function locationKey(home: TileCoord) { return home.x + ',' + home.y; }

function updateAvailability(runtime: CityLifeRuntime, cases: MedicalCase[], tick: number) {
  runtime.unavailable.clear();
  for (const c of cases) if (c.home && tick < recoveryUntil(c)) {
    const key = locationKey(c.home);
    runtime.unavailable.set(key, 1 + (runtime.unavailable.get(key) ?? 0));
  }
}

// Capture stage changes immediately. On a moving vehicle only update its
// serializable position once per game tick, not once per animation frame.
export function syncCare(view: HealthView, runtime: CityLifeRuntime, fleet: EmergencyVehicle[],
                         serial: Serial, accidents: Incidents, force = false): Healthcare | undefined {
  const { tick, grid } = view;
  const checkpointDue = force || runtime.medicalTick !== tick;
  const previous = runtime.medicalFleet;
  const retry = force || runtime.medicalBook !== view.healthcare || runtime.gameTime >= runtime.retryMedical;
  if (!checkpointDue && !retry) {
    // Only the few active crews need inspecting between simulation ticks.
    let matched = 0;
    for (const v of fleet) {
      const r = v.rescue;
      if (!r || (r.home && !r.patient)) continue;
      const tracked = r.patient && previous.get(r.patient.id);
      if (tracked?.live !== v || tracked.saved.state !== v.state ||
          tracked.saved.rescue?.hospital.x !== r.hospital.x || tracked.saved.rescue.hospital.y !== r.hospital.y) {
        matched = -1;
        break;
      }
      matched++;
    }
    if (matched === previous.size) return view.healthcare;
  }
  if (retry) runtime.retryMedical = runtime.gameTime + 2.5;
  runtime.medicalTick = tick;
  let book = view.healthcare;
  for (const v of fleet) {
    const r = v.rescue;
    if (!r || r.patient || r.home) continue;
    // Traffic incidents do not carry a household identity. Keep their own
    // case and do not assign injuries to an unrelated resident.
    const current = book ?? emptyHealthcare();
    const id = 'road/' + current.serial;
    const person = { id, slot: 0, name: '伤员 ' + current.serial, age: 0, appearance: hashString(id) };
    book = recordCase(current, { person, severity: r.severity, diagnosis: 'trauma', onset: tick });
    r.patient = { id: current.serial, person, diagnosis: 'trauma' };
  }
  if (!book) {
    previous.clear();
    runtime.medicalBook = undefined;
    runtime.unavailable.clear();
    return;
  }
  const live = new Map<number, EmergencyVehicle>();
  for (const v of fleet) if (v.rescue?.patient) live.set(v.rescue.patient.id, v);
  let changed = false;
  let completed = book.completed;
  const cases: MedicalCase[] = [];
  const waiting: MedicalCase[] = [];
  for (const c of book.cases) {
    if (c.discharged != null) { cases.push(c); continue; }
    const v = live.get(c.id);
    const last = previous.get(c.id)?.live;
    if (v) {
      const updated = checkpoint(c, v, tick, checkpointDue);
      if (updated !== c) changed = true;
      cases.push(updated);
    } else if (last?.state === 'treating' && last.respondTime >= treatmentSeconds(c.severity)) {
      completed++;
      changed = true;
      cases.push({ ...c, discharged: tick, vehicle: undefined });
    } else if (c.vehicle && (c.pickedUp != null || !last)) {
      // A render reset must never count as a discharge or drop a loaded
      // patient. Resume the last complete snapshot if the fleet was cleared.
      restoreCare({ ...book, cases: [c] }, fleet, serial, accidents);
      live.set(c.id, fleet[fleet.length - 1]);
      cases.push(c);
    } else if (livingAtHome(grid, c)) {
      const pending = c.vehicle ? { ...c, vehicle: undefined, hospital: undefined, reason: '出车道路中断，等待改派' } : c;
      if (pending !== c) changed = true;
      cases.push(pending);
      if (retry) waiting.push(pending);
    } else changed = true;
  }
  if (waiting.length) {
    waiting.sort((a,b) => triage(b, tick) - triage(a, tick) || a.id - b.id);
    const stations = homeStations(grid, runtime.index, fleet, Array.from(accidents.values()));
    for (const c of waiting) {
      const dispatched = dispatchHome(grid, runtime.index, fleet, serial, undefined, c, stations);
      if (typeof dispatched !== 'string') live.set(c.id, dispatched);
      if (typeof dispatched === 'string' && dispatched === c.reason) continue;
      cases[cases.indexOf(c)] = typeof dispatched === 'string'
        ? { ...c, reason: dispatched } : checkpoint(c, dispatched, tick, true);
      changed = true;
    }
  }
  previous.clear();
  for (const c of cases) if (c.vehicle) {
    const v = live.get(c.id);
    if (v) previous.set(c.id, { live: v, saved: c.vehicle });
  }
  updateAvailability(runtime, cases, tick);
  runtime.medicalBook = changed ? { ...book, cases, completed } : book;
  return runtime.medicalBook;
}

// Manual call near the camera. Always show an existing pending emergency
// before simulating an additional one. A submitted call survives a busy fleet.
export function callNear(state: GameState, runtime: CityLifeRuntime, near: TileCoord): Healthcare | string {
  const waiting = state.healthcare?.cases.some(c => c.discharged == null && !c.vehicle);
  if (waiting) return state.healthcare!;
  const distance = (pos: TileCoord) => Math.abs(pos.x - near.x) + Math.abs(pos.y - near.y);
  const homes = runtime.index?.homes.slice().sort((a,b) => distance(a) - distance(b)) ?? [];
  for (const home of homes) {
    const tile = siteTile(state.grid, home.x, home.y);
    if (!tile || tile.building.type !== home.type) continue;
    const patients = activeAt(state.healthcare, home.x, home.y, state.tick);
    if (patients.some(c => c.discharged == null)) continue;
    const slot = Array.from({ length: patients.length + 1 }, (_,i) => i)
      .find(i => i < tile.building.population && !patients.some(c => c.person.slot === i));
    if (slot != null) return reportIllness(state, tile, slot);
  }
  return '附近暂无可以发起呼救的住户';
}
