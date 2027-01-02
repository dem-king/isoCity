import type { Building, BuildingType } from '@/types/game';
import { oppositeDir } from '@/games/isocity/roadNet';
import type { CarDirection, Pedestrian, PedestrianActivity } from '../../../types';

// This is the only module used in the simulation. Keep the simulation independent
// of Three.js, scene lifetimes and frame rates. A slot lasts for one visit.
export const streetSeats = ['bench_park','bench_metal','bench_ornate','bench_concrete','bench_log',
  'kiosk_photo','kiosk_arcade','kiosk_vr'] as const satisfies readonly BuildingType[];
export const extraActivities: Partial<Record<BuildingType, PedestrianActivity[]>> = {
  ...Object.fromEntries(streetSeats.map(type=>[type,['sitting_bench']])),
  go_kart_track: ['playground'], roller_coaster_small: ['playground'],
  ferris_wheel: ['playground'], carnival_park: ['playground'], amusement_park: ['playground'],
  log_flume: ['playground'], river_rapids: ['playground'], splash_playground: ['playground'],
  mini_golf_course: ['playground'], observation_tower: ['watching_game'],
  cabin_house: ['sitting_bench'], mountain_lodge: ['sitting_bench'],
  greenhouse_garden: ['watching_game'], mountain_trailhead: ['jogging'],
  modern_football_stadium: ['watching_game'], central_sports_park: ['playing_soccer'],
  clay_tennis_court: ['playing_tennis'], twin_tennis_courts: ['playing_tennis'],
  woodland_pond: ['sitting_bench', 'walking_dog'],
};
export const rideTypes = new Set<string>(['go_kart_track', 'roller_coaster_small', 'ferris_wheel',
  'log_flume', 'river_rapids', 'carnival_park', 'amusement_park']);
export const hasSwings = (type:string)=>type==='playground_small'||type==='playground_large';
export const movingEquipment = (type:string)=>rideTypes.has(type)||hasSwings(type);
export const swingSlot = (type:string,slot:number)=>hasSwings(type) && slot>=(type==='playground_large'?2:1);
const venues = new Set<string>([...Object.keys(extraActivities), 'basketball_courts','soccer_field_small',
  'baseball_field_small','football_field','baseball_stadium','stadium','swimming_pool','skate_park',
  'bleachers_field','park','park_large','tennis','playground_small','playground_large','community_garden',
  'pond_park','amphitheater','campground','woodland_pond','stream_shallow','stream_rapids']);
const limits: Partial<Record<BuildingType, number>> = {
  ...Object.fromEntries(streetSeats.map(type=>[type,type==='kiosk_photo'?1:2])),
  basketball_courts: 6, tennis: 2, clay_tennis_court: 2, twin_tennis_courts: 4, swimming_pool: 8,
  soccer_field_small: 2, baseball_field_small: 1, football_field: 2, skate_park: 2, mini_golf_course: 1,
  central_sports_park: 2, playground_small: 3, playground_large: 4, splash_playground: 1,
  park: 4, campground: 2, cabin_house: 2, mountain_lodge: 2, woodland_pond: 2,
  stadium: 6, baseball_stadium: 6, modern_football_stadium: 6, amphitheater: 6, bleachers_field: 6,
  ...Object.fromEntries([...rideTypes].map(type=>[type,1])),
};
interface Ticket { type: BuildingType; slot: number }
const tickets = new WeakMap<Pedestrian, Ticket>();
export const visitTicket = (p:Pedestrian) => tickets.get(p);

// Returning in the opposite direction reverses the lane normal. Stay on
// the pavement the visitor actually came from instead of jumping the road.
export function leaveVenue(p:Pedestrian,arriving:CarDirection) {
  if (oppositeDir(arriving)===p.direction) p.sidewalkSide=p.sidewalkSide==='left'?'right':'left';
  tickets.delete(p);
}

export function recreationVenue(type:BuildingType) {
  return venues.has(type) || /^(?:fountain|pond|waterfall)_/.test(type);
}
export function startVisit(p:Pedestrian, type:BuildingType) {
  tickets.delete(p);
  if (!recreationVenue(type) && type!=='waterfront_cafe') return;
  tickets.set(p, { type, slot: -1 });
  // Leave time for a complete circuit and the walk from and back to the curb.
  const minimum = type==='football_field' ? 132 : type==='central_sports_park' ? 106 :
    type.includes('stadium') || type==='baseball_field_small' ? 90 :
    ['swimming_pool','basketball_courts','soccer_field_small','tennis','clay_tennis_court','twin_tennis_courts'].includes(type)?68:
    type==='river_rapids'?178:type==='log_flume'?119:type==='amusement_park'?320:type==='go_kart_track'?116:
    type==='roller_coaster_small'?110:type==='carnival_park'?84:
    rideTypes.has(type) || type==='mountain_trailhead' ? 58 : 38;
  p.activityDuration = Math.max(minimum,p.activityDuration);
  p.maxAge=Math.max(p.maxAge,p.age+p.activityDuration+25);
}

export function reserveVisit(p:Pedestrian, building:Building|undefined, people:readonly Pedestrian[]) {
  const ticket=tickets.get(p);
  if (!ticket) return true;
  if (building?.type!==ticket.type || building.abandoned || (building.constructionProgress??100)<100) return false;
  if (ticket.slot>=0) return true;
  // Only scan on arrival. Never reshuffle occupants when a neighbour leaves.
  const occupied=new Set<number>();
  for (const other of people) {
    if (other===p || other.state!=='at_recreation' || other.destX!==p.destX || other.destY!==p.destY) continue;
    const t=tickets.get(other);
    if (t?.type===ticket.type && t.slot>=0) occupied.add(t.slot);
  }
  let slot=0;
  while (occupied.has(slot)) slot++;
  ticket.slot=slot;
  if (ticket.type==='playground_large' && slot<4) p.activity='playground';
  if (slot===0 && p.activity==='watching_game') {
    // At an empty court the first visitor starts practising.
    const practice:Partial<Record<BuildingType,PedestrianActivity>>={
      basketball_courts:'playing_basketball',tennis:'playing_tennis',soccer_field_small:'playing_soccer',
      baseball_field_small:'playing_baseball',football_field:'playing_soccer',skate_park:'skateboarding',
    };
    p.activity=practice[ticket.type]??p.activity;
    p.hasBall=p.activity.startsWith('playing_');
  }
  if (slot >= (limits[ticket.type]??6)) {
    p.activity='watching_game';
    p.hasBall=false;
  }
  return true;
}

export function spectator(p:Pedestrian,type:BuildingType,slot:number) {
  return slot >= (limits[type]??6) ||
    (p.activity==='watching_game' && ['basketball_courts','tennis','soccer_field_small',
      'baseball_field_small','football_field','skate_park'].includes(type));
}
