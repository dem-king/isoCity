import { lotDepth, parcels } from '@/games/isocity/types/sports';
import { gridToScreen } from './utils';
import { TILE_HEIGHT, TILE_WIDTH, type Airplane } from './types';
import { stripZ,terminalZ } from './roam/assetPacks/transport/airfield';

export { airframes } from './airframes';
export function airportPoint(x:number,y:number,u:number,v:number) {
  return {x:x+(parcels.airport-1)/2+u/20,z:y+(lotDepth.airport-1)/2+v/20};
}
export function aircraftPixel(x:number,z:number){
  const pos=gridToScreen(x,z,0,0);
  return {x:pos.screenX+TILE_WIDTH/2,y:pos.screenY+TILE_HEIGHT/2};
}
export function helipad(x:number,y:number,size:number){
  if(size===parcels.airport){
    const p=airportPoint(x,y,18,terminalZ);
    return aircraftPixel(p.x,p.z);
  }
  return aircraftPixel(x+(size-1)/2,y+(size-1)/2);
}

// Ground roll starts after a stationary boarding interval and a taxi along
// the parallel lane. The reciprocal arrival uses a three-degree approach.
export function flightAt(departure:boolean,t:number) {
  if(!departure) {
    const d=t-48;
    const u=d<0?-1200+72*d:-1200+72*Math.min(36,d)-Math.min(36,d)**2;
    return {u,v:stripZ,h:Math.max(0,-d*72*Math.tan(Math.PI/60)),done:d>=36};
  }
  const taxi=Math.max(0,t-7)*12;
  const r=36,quarter=r*Math.PI/2, z=stripZ+135;
  // Apron straight, quarter turn west, two left turns onto the runway.
  let s=taxi;
  const ground=(u:number,v:number)=>({u,v,h:0,done:false});
  if(s<15) return ground(-70,z+r+15-s);
  s-=15;
  if(s<quarter) return ground(-106+r*Math.cos(s/r),z+r-r*Math.sin(s/r));
  s-=quarter;
  if(s<1298) return ground(-106-s,z);
  s-=1298;
  if(s<quarter) return ground(-1404-r*Math.sin(s/r),z-r+r*Math.cos(s/r));
  s-=quarter;
  if(s<63) return ground(-1440,z-r-s);
  s-=63;
  if(s<quarter) return ground(-1404-r*Math.cos(s/r),stripZ+r-r*Math.sin(s/r));
  const run=(s-quarter)/12, elapsed=Math.min(42,run);
  const u=-1404+12*elapsed+.82*elapsed*elapsed+Math.max(0,run-42)*81;
  return {u,v:stripZ,h:Math.max(0,(run-42)*9.4),done:run>120};
}
export function positionFlight(a:Airplane,dt:number) {
  const t=a.elapsed=(a.elapsed??0)+dt;
  const dep=!!a.departure;
  const p=flightAt(dep,t),q=flightAt(dep,dep?Math.max(7.001,t+.001):t+.001);
  const pos=airportPoint(a.airportX,a.airportY,p.u,p.v);
  const next=airportPoint(a.airportX,a.airportY,q.u,q.v);
  const s=aircraftPixel(pos.x,pos.z),end=aircraftPixel(next.x,next.z);
  a.x=s.x;a.y=s.y;
  a.angle=Math.atan2(end.y-s.y,end.x-s.x);
  a.speed=Math.hypot(end.x-s.x,end.y-s.y)/.001;
  a.altitude=Math.min(1,p.h/720);
  a.state=dep?(t<7?'taxiing':p.h>140?'flying':'taking_off'):'landing';
  return !p.done;
}
