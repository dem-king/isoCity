import assert from 'node:assert/strict';
import { sampleVisit, type Entrance, type VisitPose } from '@/components/game/entrances';
import { drawRoom, type Part } from '@/components/game/roam/interiorGeometry';
import type { Pedestrian } from '@/components/game/types';
import type { Item } from './cityInventory';
import { fixture } from './walkFixture';

const mm=(x:number)=>Math.round(x*20000)/1000;
const distance=(a:VisitPose,b:VisitPose)=>Math.hypot(a.x-b.x,a.z-b.z,a.lift-b.lift);
function local(e:Entrance,p:VisitPose){
  const c=Math.cos(e.yaw),s=Math.sin(e.yaw),dx=p.x-e.threshold.x,dz=p.z-e.threshold.z;
  return {x:e.mirror*(dx*c-dz*s),z:dx*s+dz*c};
}
function overlaps(part:Parameters<Part>,x:number,z:number,r=0){
  const [u,,v,w,,d,,,yaw=0]=part,c=Math.cos(yaw),s=Math.sin(yaw);
  const a=Math.max(0,Math.abs((x-u)*c-(z-v)*s)-w/2);
  const b=Math.max(0,Math.abs((x-u)*s+(z-v)*c)-d/2);
  return a*a+b*b<=r*r;
}
export function activity(d:Item) {
  const e=fixture(d)?.e;
  if(!e) return;
  const person={id:12,visitSlot:0,activityDuration:120,state:'inside_building',
    activity:e.kind==='restaurant'?'dining':e.kind==='shop'?'shopping':e.kind==='office'||e.bay?'working':'visiting'} as Pedestrian;
  const variants=new Set<string>();
  let total=0,error=0,steps=0;
  let contact:number|undefined,desk:number|undefined,routeHits=0;
  const actions=new Set<string>();
  for(const side of [0,1,2,3]) for(const flip of [false,true]) {
    const door=fixture(d,flip,side)?.e;
    if(!door) continue;
    variants.add(Math.round(door.yaw*2/Math.PI)+'/'+door.mirror);
    const at=(phase:'inside'|'enter'|'exit',progress:number)=>sampleVisit(person,door,{phase,progress,x:door.x,y:door.y});
    const p=at('inside',.5);
    const {x,z}=local(p.entrance,p);
    const parts:Parameters<Part>[]=[];
    drawRoom((...a)=>parts.push(a),{entrance:p.entrance,paint:0,powered:true,proxy:[]});
    if(p.seated) {
      // Only count support exactly under this visitor's hip.
      const support=parts.filter(a=>overlaps(a,x,z)&&a[1]+a[4]/2<.032);
      contact=mm(Math.max(...support.map(a=>a[1]+a[4]/2)));
      if(!Number.isFinite(contact)) contact=undefined;
      const front=parts.filter(a=>a[3]>.024&&a[5]>.02&&a[1]>.032&&a[1]<.04&&
        overlaps(a,x+door.mirror*(p.dx*Math.cos(door.yaw)-p.dz*Math.sin(door.yaw))*.033,
          z+(p.dx*Math.sin(door.yaw)+p.dz*Math.cos(door.yaw))*.033));
      if(front.length) desk=mm(front[0][1]+front[0][4]/2);
    }
    const start=at('enter',0),end=at('exit',1);
    error=Math.max(error,distance(start,end),distance(at('enter',1),at('inside',0)),distance(at('inside',1),at('exit',0)));
    const blockers=parts.filter(a=>a[1]+a[4]/2>.045&&a[1]-a[4]/2<.0892);
    for(const phase of ['enter','inside','exit'] as const) {
      let last=at(phase,0);
      for(let j=1;j<=60;j++){
        const point=at(phase,j/60);
        assert.ok([point.x,point.z,point.lift,point.dx,point.dz].every(Number.isFinite),d.id);
        steps++;
        if(phase==='inside'){
          actions.add(point.activity);
          if(point.moving && point.entrance.floor===p.entrance.floor && !point.elevator) {
            const q=local(point.entrance,point);
            if(blockers.some(a=>overlaps(a,q.x,q.z,.009))) routeHits++;
          }
        }
        total+=distance(point,last);
        last=point;
      }
    }
  }
  return {orientations:variants.size,steps,routeMetres:mm(total/(steps/180)),joinError:mm(error),
    actions:[...actions],seat:contact,desktop:desk,routeHits};
}
