import type { Tile } from './game';

// Every plan has one footprint. Coordinates in geometry are metres, the
// simulation and terrain use cells. Runways and through stations run along X.
export const pitches = {
  basketball_courts:2, tennis:2, clay_tennis_court:2, soccer_field_small:2,
  baseball_field_small:3, central_sports_park:3, swimming_pool:2, football_field:6,
  stadium:6, modern_football_stadium:6, baseball_stadium:6,
} as const;
export type PitchType = keyof typeof pitches;
export function isPitch(type:string):type is PitchType {
  return Object.hasOwn(pitches,type);
}

export const parcels = {
  ...pitches, airport:168, military_airport:132, military_base:7, space_program:10,
  prison:5, army_barracks:5, tank_factory:8,
  rail_station:10, grand_rail_terminal:12, container_port:10, cargo_wharf:6,
  school:5, primary_school:5, middle_school:6, high_school:8, vocational_school:7,
  international_school:7, university:10, mini_golf_course:3, go_kart_track:6,
  roller_coaster_small:4, amusement_park:10, log_flume:5,river_rapids:6,
  city_zoo:10,tech_campus:7,nuclear_plant:18,
} as const;
export type ParcelType = keyof typeof parcels;
export function isParcel(type:string):type is ParcelType {return Object.hasOwn(parcels,type);}
export const lotDepth = {airport:22,military_airport:18,rail_station:2,grand_rail_terminal:2} as const;
export function depthOf(type:string,width:number) {
  return Object.hasOwn(lotDepth,type)?lotDepth[type as keyof typeof lotDepth]:width;
}
export const parcelSizes = Object.fromEntries(Object.entries(parcels).map(([type,width])=>[type,{width,height:depthOf(type,width)}]));
export const MAX_LOT_SIDE=Math.max(...Object.values(parcels));
export const MAX_LOT_DEPTH=Math.max(...Object.values(parcelSizes).map(v=>v.height));
export const MAX_LOCAL_SIDE=18;

// Only cells reserved within the station footprint can belong to it.
export function stationOwner(grid:Tile[][],x:number,y:number,type:'rail_station'|'grand_rail_terminal') {
  if(grid[y]?.[x]?.building.type===type) return {x,y};
  if(grid[y]?.[x]?.building.type!=='empty') return null;
  for(let j=y;j>=Math.max(0,y-1);j--) for(let i=x;i>=Math.max(0,x-parcels[type]+1);i--){
    const b=grid[j]?.[i]?.building.type;
    if(b===type) return {x:i,y:j};
    if(b!=='empty') break;
  }
  return null;
}
