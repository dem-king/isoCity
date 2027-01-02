import { type Plan, type Point, smooth, TAU, sin, cos } from './common';

export const kartScale=3.4;
export const coasterLayouts={
  roller_coaster_small:{x:0,z:0,w:33,d:29,high:21.5},
  amusement_park:{x:42,z:-44,w:43,d:38,high:30},
} as const;
export function kartPlan(steps:number) {
  return smooth([[-15,11],[-15,-10],[-12,-15],[-7,-15],[-4,-11],[-4,3],[0,7],[4,3],[4,-10],[8,-15],[13,-14],[15,-8],[15,11],[11,15],[-10,15]],steps).map(([x,z]):Plan=>[x*kartScale,z*kartScale]);
}
export function riverPlan(flume:boolean,steps:number) {
  const path=flume?smooth([[-11,14],[-15,7],[-15,-8],[-11,-14],[-5,-14],[-1,-10],[0,-3],[0,4],[5,7],[10,4],[14,2],[16,8],[11,14],[0,16]],steps):
    smooth([[-10,14],[-15,8],[-15,-8],[-10,-14],[-4,-13],[1,-8],[8,-13],[14,-10],[13,-4],[6,2],[6,7],[10,11],[6,15],[-3,15]],steps);
  const scale=flume?2.65:3.26;
  return path.map(([x,z]):Plan=>[x*scale,z*scale]);
}
export function riverHeight(flume:boolean,t:number) {
  if(!flume || t<1 || t>7) return .96;
  return .96+10.72*(t<3.8?(t-1)/2.8:t<5?1:1-(t-5)/2);
}
export function coasterPlan(w:number,d:number,high:number,n:number) {
  const path:Plan[]=[], heights:number[]=[];
  for(let i=0;i<n;i++) {
    const a=TAU*i/n;
    path.push([w*sin(a)*(1+.25*cos(a)**2),d*cos(a)*(1+.28*sin(a)**2)]);
    heights.push(2.71+high*(.91*((1+cos(a-2.1))/2)**6+.72*((1+cos(a-4.59))/2)**7));
  }
  return {path,heights};
}

export type RidePose = {x:number;y:number;z:number;dx:number;dz:number;slope:number;angle:number};
type Circuit = { points:Point[]; time:number[] };
const circuits = new Map<string,Circuit>();
function circuit(type:string) {
  const stored=circuits.get(type);
  if(stored) return stored;
  let points:Point[];
  if(type==='go_kart_track') {
    points=kartPlan(6).map(([x,z])=>[x,.18,z]);
  } else if(type==='log_flume'||type==='river_rapids') {
    const flume=type==='log_flume';
    points=riverPlan(flume,5).map(([x,z],i)=>[x,riverHeight(flume,i/5),z]);
  } else {
    const layout=coasterLayouts[type==='amusement_park'?type:'roller_coaster_small'];
    const {path,heights}=coasterPlan(layout.w,layout.d,layout.high,128);
    points=path.map(([x,z],i)=>[x+layout.x,heights[i],z+layout.z]);
  }
  const station=type==='amusement_park'||type==='roller_coaster_small'?0:points.reduce((best,[x,,z],i)=>
    z>(type==='go_kart_track'?48:35) && Math.abs(x)<Math.abs(points[best][0])?i:best,0);
  points=points.slice(station).concat(points.slice(0,station+1));
  const time=[0];
  const high=Math.max(...points.map(p=>p[1]));
  for(let i=1;i<points.length;i++){
    const [x,y,z]=points[i], [u,v,w]=points[i-1];
    // More time over lift hills, faster through the valleys.
    time.push(time[i-1]+Math.hypot(x-u,y-v,z-w)/Math.sqrt(4+high-(y+v)/2));
  }
  const result={points,time};
  circuits.set(type,result);
  return result;
}

export const board=.28, alight=1-board;
export function swingPose(type:string,index:number,t:number,seconds:number) {
  const phase=Math.min(1,Math.max(0,(t-board)/(alight-board)));
  const angle=.57*sin(phase*TAU*Math.round(seconds*(alight-board)/3.7))*Math.min(1,phase*9,(1-phase)*9);
  const x=(type==='playground_small'?-4:-10)+(index?1.44:-1.44);
  const z=(type==='playground_small'?-5.85:11)+3.74*sin(angle);
  const y=4.36-3.74*cos(angle)-.29;
  return {x,y,z,angle};
}
export function turns(progress:number,seconds:number,type:string) {
  const t=Math.max(0,Math.min(1,(progress-board)/(alight-board)));
  const laps=Math.max(1,Math.round(seconds*(alight-board)/(type==='ferris_wheel'?30:type==='go_kart_track'?49:type==='log_flume'?51:type==='river_rapids'?78:type==='amusement_park'?32:type==='roller_coaster_small'?25:20)));
  // Brief acceleration and braking, at rest at both platform handoffs.
  const ease=(u:number)=>u<.1?5*u*u:u-.05;
  return (t<.5?ease(t)/.9:1-ease(1-t)/.9)*laps;
}
export function ridePose(type:string,turn:number):RidePose {
  const angle=TAU*(turn%1);
  if(type==='ferris_wheel') {
    return {x:15.22*sin(angle),y:2.41+15.22*(1-cos(angle)),z:0,dx:0,dz:1,slope:0,angle};
  }
  if(type==='carnival_park') {
    return {x:17+5.57*sin(angle),y:2.17+.19*sin(4*angle),z:15+5.57*cos(angle),
      dx:cos(angle),dz:-sin(angle),slope:0,angle};
  }
  const {points,time}=circuit(type);
  const moment=turn%1*time[time.length-1];
  let i=1;
  while(i<time.length-1 && moment>time[i]) i++;
  const fraction=(moment-time[i-1])/(time[i]-time[i-1]);
  const [a,b,c]=points[i-1],[u,v,w]=points[i];
  // Interpolate neighbouring tangents to avoid snapping at polygon joints.
  const prev=points[i-2]??points[points.length-2],next=points[i+1]??points[1];
  const dx=(u-prev[0])*(1-fraction)+(next[0]-a)*fraction;
  const dz=(w-prev[2])*(1-fraction)+(next[2]-c)*fraction;
  const dy=(v-prev[1])*(1-fraction)+(next[1]-b)*fraction;
  const h=Math.hypot(dx,dz);
  const [x,y,z]=[a+(u-a)*fraction,b+(v-b)*fraction,c+(w-c)*fraction];
  const foot=type==='go_kart_track'?.18:type==='river_rapids'||type==='log_flume'?.23:.49;
  return {x,y:y+foot,z,dx:dx/h,dz:dz/h,slope:dy/h,angle};
}
