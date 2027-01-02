import { buildingTiles, siteTile } from '@/games/isocity/freeBuildings';
import type { BuildingType, GameState, Tile } from '@/types/game';
import type { EmergencyVehicle } from '@/components/game/types';
import { hash01, hashString, personaForTile, stableTileKey } from '../feedback/names';
import { RESIDENTIAL_BUILDINGS } from '../types/buildings';
import { LANDMARK_HOMES } from '../types/landmarks';
import { TICKS_PER_DAY } from '../config/realism';

type Point = { x: number; y: number };
export const diagnoses = {
  asthma: '哮喘急性发作', cardiac: '急性胸痛', fall: '跌倒受伤', fever: '高热', trauma: '交通外伤',
};
type Illness = keyof typeof diagnoses;
export type Resident = {
  id: string;
  name: string;
  age: number;
  slot: number;
  appearance: number;
};
export interface MedicalCase {
  id: number;
  person: Resident;
  home?: Point & { type: BuildingType };
  diagnosis: Illness;
  onset: number;
  severity: 'minor' | 'serious';
  reason?: string;
  hospital?: Point;
  dispatched?: number;
  pickedUp?: number;
  admitted?: number;
  discharged?: number;
  // Immutable save checkpoint, never the live vehicle used by the renderer.
  vehicle?: EmergencyVehicle;
}
export interface Healthcare {
  serial: number;
  cases: MedicalCase[];
  completed: number;
}
export type HealthView = Pick<GameState, 'grid' | 'tick' | 'citizenGridOffset' | 'healthcare'>;
export const emptyHealthcare = (): Healthcare => ({ serial: 1, cases: [], completed: 0 });
export const RESIDENTIAL_TYPES: ReadonlySet<BuildingType> = new Set<BuildingType>([...RESIDENTIAL_BUILDINGS, ...LANDMARK_HOMES, 'cabin_house']);
const HISTORY = 96;
const MAX_PENDING = 12;

// Housing in IsoCity is a population count. Materialise identities on demand,
// using the same spokesperson as the citizen feed for the first resident.
export function residentAt(tile: Tile, slot: number, offset = 0): Resident | undefined {
  const b = tile.building;
  if (!RESIDENTIAL_TYPES.has(b.type) || !Number.isInteger(slot) || slot < 0 || slot >= Math.floor(b.population) || b.abandoned ||
      (b.constructionProgress ?? 100) < 100) return;
  const key = stableTileKey(tile.x, tile.y, offset);
  const id = slot ? key + '/' + slot : key;
  return { id, slot, name: personaForTile(id, b.level).name,
    age: Math.floor(slot ? 4 + 86 * hash01('age/' + id) : 20 + 55 * hash01('age/' + id)),
    appearance: hashString(id) };
}

export function recoveryUntil(c: MedicalCase) {
  return c.discharged == null ? Infinity : c.discharged + (c.severity === 'serious' ? TICKS_PER_DAY : TICKS_PER_DAY / 2);
}

export function treatmentSeconds(severity: MedicalCase['severity']) {
  return severity === 'serious' ? 22 : 14;
}

export function patientHealth(c: MedicalCase, tick: number) {
  if (c.discharged != null) {
    return Math.min(100, 72 + Math.floor(28 * (tick - c.discharged) / (recoveryUntil(c) - c.discharged)));
  }
  const waited = (c.pickedUp ?? tick) - c.onset;
  const initial = Math.max(5, (c.severity === 'serious' ? 36 : 58) - Math.floor(waited / 2));
  if (c.vehicle?.state !== 'treating') return initial;
  const progress = c.vehicle.respondTime / treatmentSeconds(c.severity);
  return Math.min(71, initial + Math.floor((72 - initial) * progress));
}

export function medicalStatus(c: MedicalCase, tick: number) {
  if (c.discharged != null) return tick < recoveryUntil(c) ? '出院休养' : '已康复';
  if (!c.vehicle) return '等待派车';
  return ({dispatching:'出车中', responding:'现场急救', returning:'转运中', awaiting_route:'等待通路',
    admitting:'进入急诊', treating:'治疗中'})[c.vehicle.state];
}

export function activeAt(book: Healthcare | undefined, x: number, y: number, tick: number) {
  return book?.cases.filter(c => c.home?.x === x && c.home.y === y && recoveryUntil(c) > tick) ?? [];
}

export function triage(c: MedicalCase, tick: number) {
  return tick - c.onset + (c.severity === 'serious' ? 18 : 0);
}

export function recordCase(book: Healthcare, data: Omit<MedicalCase, 'id'>): Healthcare {
  return { ...book, serial: book.serial + 1, cases: [{ ...data, id: book.serial }, ...book.cases] };
}

export function reportIllness(view: HealthView, tile: Tile, slot: number): Healthcare | string {
  const person = residentAt(tile, slot, view.citizenGridOffset);
  if (!person || tile.building.onFire) return '住户当前无法接诊';
  const book = view.healthcare ?? emptyHealthcare();
  if (book.cases.some(c => c.person.id === person.id && recoveryUntil(c) > view.tick)) return '该居民正在救治或休养';
  if (book.cases.filter(c => !c.vehicle && c.discharged == null).length >= MAX_PENDING) return '急救队列已满';
  const factor = hash01(person.id + '/symptoms/' + view.tick);
  const diagnosis: Illness = tile.pollution > 30 && factor < .72 ? 'asthma' :
    person.age >= 56 && factor < .65 ? 'cardiac' : factor < .45 ? 'fall' : 'fever';
  return recordCase(book, { home: { x: tile.x, y: tile.y, type: tile.building.type }, person,
    severity: diagnosis === 'cardiac' || diagnosis === 'asthma' || person.age < 10 || person.age > 70 ? 'serious' : 'minor',
    onset: view.tick, diagnosis });
}

export function livingAtHome(grid: Tile[][], c: MedicalCase) {
  const h = c.home;
  if (!h) return false;
  const b = siteTile(grid, h.x, h.y)?.building;
  return b?.type === h.type && !b.abandoned && b.population > c.person.slot;
}

// City ticks, including saves without a mounted 3D view, own illness and
// recovery. Sampling is deterministic and does not change traffic RNG.
export function advanceHealth(view: HealthView, coverage: number[][], cityId: string) {
  const { grid, tick } = view;
  let book = view.healthcare;
  if (book) {
    let history = 0;
    const cases = book.cases.filter(c => {
      if (c.discharged != null) return recoveryUntil(c) > tick || ++history <= HISTORY;
      return !!c.vehicle || livingAtHome(grid, c);
    });
    if (cases.length !== book.cases.length) book = { ...book, cases };
  }
  // Sample once per six game hours. A large city contributes more calls
  // but no more than one new emergency per sampling interval.
  if (tick % 24 || (book?.cases.filter(c => !c.vehicle && c.discharged == null).length ?? 0) >= MAX_PENDING) return book;
  const seed = cityId + '/illness/' + tick;
  let risk = 0;
  let chosen: Tile | undefined;
  for (const tile of buildingTiles(grid)) {
    const b = tile.building;
    if (!(b.population >= 1) || !RESIDENTIAL_TYPES.has(b.type) || b.abandoned || b.onFire || (b.constructionProgress ?? 100) < 100) continue;
    const local = Math.max(0, Math.min(100, coverage[Math.round(tile.y)]?.[Math.round(tile.x)] ?? 0));
    const weight = b.population * (1 + tile.pollution / 60 + (100 - local) / 100 + (b.watered ? 0 : .8));
    risk += weight;
    if (hash01(seed + '/' + tile.x + ',' + tile.y) * risk < weight) chosen = tile;
  }
  if (!chosen || hash01(seed) >= Math.min(.72, 1 - Math.exp(-risk / 2400))) return book;
  const slot = Math.floor(hash01(seed + '/person') * chosen.building.population);
  const next = reportIllness({ ...view, healthcare: book }, chosen, slot);
  return typeof next === 'string' ? book : next;
}

export function healthBurden(book: Healthcare | undefined, tick: number, population: number) {
  if (!book || !population) return 0;
  let burden = 0;
  for (const c of book.cases) if (c.home && recoveryUntil(c) > tick) burden += 100 - patientHealth(c, tick);
  return Math.min(12, Math.round(burden / Math.max(12, Math.sqrt(population))));
}
