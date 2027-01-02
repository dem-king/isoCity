import type { Bus, Car, EmergencyVehicle, Pedestrian, Train } from '../types';
import type { NonMotorizedVehicle } from '../nonMotorizedSystem';
import type { PendingReturn } from '../cityLife/engine';
import { counterVisit } from '../roam/assetPacks/streets/residents';
import { visitPhase } from '../cityLife/visit';
import { buildingEntrance } from '../entrances';
import type { Tile } from '@/types/game';
import { ROAD_DIRECTION_OFFSETS } from '@/lib/roadTypes';

type Entities = { ambulance: EmergencyVehicle; ped: Pedestrian; car: Car; bike: NonMotorizedVehicle; bus: Bus; train: Train };
export type ActorKind = keyof Entities;
export type FollowActor = { [K in ActorKind]: { kind: K; id: number; entity: Entities[K] } }[ActorKind];
export type ActorKey = Pick<FollowActor, 'kind' | 'id'>;
export type FollowMode = 'chase' | 'eyes' | 'auto';
export type FollowFrame = { actors: FollowActor[]; subject: FollowActor | null; mode: FollowMode };
export type Lock = ActorKey & { journeyId?: number };
export type Fleet = { [K in Exclude<ActorKind, 'ambulance'>]: { current: Entities[K][] } } &
  { ambulance?: { current: EmergencyVehicle[] } };

export function actorsOf(fleet: Fleet): FollowActor[] {
  const actors: FollowActor[] = [];
  for (const entity of fleet.car.current) actors.push({ kind: 'car', id: entity.id, entity });
  for (const entity of fleet.bus.current) actors.push({ kind: 'bus', id: entity.id, entity });
  for (const entity of fleet.bike.current) actors.push({ kind: 'bike', id: entity.id, entity });
  for (const entity of fleet.train.current) actors.push({ kind: 'train', id: entity.id, entity });
  for (const entity of fleet.ped.current) actors.push({ kind: 'ped', id: entity.id, entity });
  for (const entity of fleet.ambulance?.current ?? []) {
    if (entity.type === 'ambulance') actors.push({ kind: 'ambulance', id: entity.id, entity });
  }
  return actors;
}

export function sameActor(a: ActorKey, b: ActorKey) {
  return a.kind === b.kind && a.id === b.id;
}

export function lockOn(a: FollowActor): Lock {
  // Selecting a service follows the vehicle, selecting a traveller follows the passenger.
  const journeyId = a.kind === 'ped' ? a.entity.journey?.journeyId :
    a.kind === 'bike' ? a.entity.journeyId : a.kind === 'car' ? a.entity.driver?.journeyId : undefined;
  return { kind: a.kind, id: a.id, journeyId };
}

export function indoors(actor: FollowActor) {
  return actor.kind === 'ped' && ((actor.entity.state === 'inside_building' && !counterVisit(actor.entity)) || actor.entity.state === 'inside_transit');
}

// 室内人物仍由行程持有。仅已有的跟随锁可跨门槛，地图和街景的点选不穿墙。
export function followSubject(actor: FollowActor | null, grid: Tile[][]) {
  if (!actor || actor.kind !== 'ped' || !indoors(actor)) return actor;
  const visit = visitPhase(actor.entity);
  return visit && buildingEntrance(grid, visit.x, visit.y) ? actor : null;
}

export function selectable(a: FollowActor) {
  if (indoors(a)) return false;
  switch (a.kind) {
    case 'car': return !a.entity.driver?.arrived && a.entity.unloadTimer == null &&
      a.entity.fadeOut == null && (!a.entity.driver?.villaType || a.entity.parking?.phase !== 'parking');
    case 'bike': return !a.entity.arrived && a.entity.fadeOut == null;
    case 'ped': return !!counterVisit(a.entity) || (a.entity.state !== 'entering_building' && a.entity.state !== 'approaching_home');
    default: return true;
  }
}

export function resolveActor(actors: FollowActor[], lock: Lock): FollowActor | null {
  if (lock.journeyId == null) return actors.find(a => sameActor(a, lock)) ?? null;
  const id = lock.journeyId;
  // A passenger changes entity id when alighting. Never match by address or array position.
  let found: FollowActor | null = null;
  for (const a of actors) {
    if (a.kind === 'train' || a.kind === 'bus') {
      if (a.entity.riders?.some(r => r.journeyId === id)) return a;
    } else if (lockOn(a).journeyId === id) {
      // A departing rider can still have a fading or indoor outbound representation.
      if (selectable(a)) return a;
      found = a;
    }
  }
  return found;
}

export function worldPoint(actor: FollowActor | null, pending?: PendingReturn) {
  if (!actor) return pending ? { x: pending.fromX, y: pending.fromY } : null;
  if (actor.kind === 'ped' && (indoors(actor) || counterVisit(actor.entity) || actor.entity.state === 'at_recreation')) {
    const visit = visitPhase(actor.entity);
    if (visit) return { x: visit.x, y: visit.y };
    return { x: actor.entity.destX, y: actor.entity.destY };
  }
  const { tileX, tileY, direction, progress } = actor.kind==='train'?
    (actor.entity.carriages[0]??actor.entity):actor.entity;
  const { dx, dy } = ROAD_DIRECTION_OFFSETS[direction];
  return { x: tileX + progress * dx, y: tileY + progress * dy };
}

// A nearby traveller can be one step from vanishing. Prefer a trip with some
// road left when choosing by category, without excluding short trips from cycling.
function nearArrival(actor: FollowActor) {
  const route = actor.kind === 'ped' || actor.kind === 'bike' ? actor.entity :
    actor.kind === 'car' ? actor.entity.driver ?? actor.entity.freight ?? actor.entity.exit : null;
  return !!route?.path && route.path.length - 1 - (route.pathIndex ?? 0) <= 2;
}

export function chooseActor(actors: FollowActor[], center: { x: number; y: number }, kind?: ActorKind, previous?: Lock) {
  const candidates = actors.filter(a => selectable(a) && (!kind || a.kind === kind));
  if (previous) {
    const current = resolveActor(candidates, previous);
    const index = current ? candidates.indexOf(current) : -1;
    if (index >= 0) return candidates[(index + 1) % candidates.length];
  }
  let best: FollowActor | null = null;
  let min = Infinity;
  let short = true;
  for (const a of candidates) {
    const arriving = nearArrival(a);
    if (arriving && !short) continue;
    const d = (a.entity.tileX - center.x) ** 2 + (a.entity.tileY - center.y) ** 2;
    if (d < min || (short && !arriving)) { min = d; best = a; short = arriving; }
  }
  return best;
}
