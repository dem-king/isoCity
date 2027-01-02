import type { Tile } from '@/types/game';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import type { Pedestrian } from '../../../types';
import { foundationLevel } from '../../../terrainProjection';
import { visitPhase } from '../../../cityLife/visit';
import { modelYaw } from '../../modelRegistry';
import { counterVisit, takeaway } from './residents';
import { concessions, type Station } from './service';

export type CounterMotion = {
  station: Station; employee: boolean; moving: boolean; mirror: number;
  prep: number; brew: number; tap: number; offer: number; collect: number; carrying: boolean;
};

export function carriedOrder(p:Pedestrian):CounterMotion|undefined {
  const visit=takeaway(p);
  if(visit) return {
    station:visit.station,employee:false,moving:p.state==='walking',mirror:visit.mirror,
    prep:0,brew:0,tap:0,offer:0,collect:0,carrying:true,
  };
}

const mix = (a:number,b:number,t:number) => a+(b-a)*t;
function ramp(t:number,a:number,b:number) {
  const x = Math.max(0, Math.min(1, (t-a)/(b-a)));
  return x*x*(3-2*x);
}

type Point = { x:number; z:number; lift:number };

function path(points:Point[],t:number,sign:number) {
  const length=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
  let total=0;
  for(let i=1;i<points.length;i++) total+=length(points[i-1],points[i]);
  let left=t*total;
  for(let i=1;i<points.length;i++) {
    const a=points[i-1], b=points[i], d=Math.max(1e-8,length(a,b));
    if(left<=d || i===points.length-1) {
      const f=left/d;
      return {x:mix(a.x,b.x,f),z:mix(a.z,b.z,f),lift:mix(a.lift,b.lift,f),
        dx:sign*(b.x-a.x)/d,dz:sign*(b.z-a.z)/d};
    }
    left-=d;
  }
  throw Error('Missing approach');
}

/** Coordinates are measured on the very same baked counter as the parcel.
 * Use the scheduled pedestrian and receipt, including the first-person view. */
export function counterPose(p:Pedestrian,grid:Tile[][],road:Point) {
  const v=counterVisit(p);
  if(!v || !grid[v.y]?.[v.x]) return;
  const phase=visitPhase(p)!;
  const {station,employee}=v, menu=concessions[station];
  const ticket=station==='kiosk_ticket', tropical=station==='food_tropical';
  const mirror=grid[v.y][v.x].building.flipped?-1:1;
  const yaw=modelYaw(grid,v.x,v.y,1,1)+mirror*(ticket?Math.PI/8:0);
  const c=Math.cos(yaw), s=Math.sin(yaw);
  // Actors3D adds the 12 cm curb offset to every actor's root.
  const floor=foundationLevel(grid,v.x,v.y,1,1)*TERRAIN_STEP_3D-.006;
  const world=(x:number,z:number,h=0):Point=>({
    x:v.x+(x*mirror*c+z*s)/20,z:v.y+(z*c-x*mirror*s)/20,lift:floor+h/20,
  });
  const serving=phase.phase==='inside' && !v.closed && v.position===0;
  const buyer=employee?v.customer:p;
  const t=serving && buyer?.state==='inside_building' ? buyer.activityProgress : 0;
  const prep=ramp(t,.12,.27)*(1-ramp(t,.47,.61));
  const offer=buyer?.receipt?ramp(t,.73,.77)*(1-ramp(t,.81,.85)):0;
  const collect=buyer?.receipt?ramp(t,.77,.84)*(1-ramp(t,.87,.96)):0;
  const motion:CounterMotion={
    station,employee,mirror,prep,offer,collect,
    brew:employee && buyer?.requestedSku==='coffee' && t>.27 && t<.47 ? (t-.27)/.2 : 0,
    tap:ramp(t,.57,.67)*(1-ramp(t,.73,.78)),
    carrying:!employee && !!p.receipt && (t>=.84 || phase.phase==='exit'),
    moving:phase.phase!=='inside'||v.position>v.rank,
  };
  const [x,,z]=menu.pickup;
  const q=v.position;
  let at:Point;
  if(employee) {
    const u=mix(x+.038,menu.work[0]+.17,prep);
    const shift=Math.min(q,1);
    const extra=Math.max(0,q-1);
    const helper=-.84+extra%3*.81;
    const depth=ticket ? .35 : tropical ? -.96 : -1.32;
    at=world(mix(u,helper,shift),mix(z-(ticket?.51:.758)+offer*.061,depth-.93*Math.floor(extra/3),shift),
      ticket?.134:0);
    if(prep>0 && prep<1 && !ticket) motion.moving=true;
  } else {
    // Fold a longer queue back across the forecourt, leaving an exit lane.
    const lane=Math.floor(q/6);
    const row=lane%2?5-Math.min(5,q%6):Math.min(5,q%6);
    const across=lane+Math.max(0,q%6-5);
    at=world(x+(ticket?.085:.223)+across*1.08+Math.min(1,q)*.24,
      z+(ticket?.589:.817)+row*.99-collect*.079);
  }
  const facing=employee?1:-1;
  const still={...at,dx:s*facing,dz:c*facing};
  if(phase.phase==='inside') return {...still,slope:0,counter:motion};
  const leaving=phase.phase==='exit', tRoad=leaving?1-phase.progress:phase.progress;
  const approach=[road];
  if(employee) {
    // Carts can be reached from the left. The hut and ticket office have
    // side walls, so approach their back opening before stepping inside.
    const side=ticket?-2.94:tropical?-2.27:-1.82;
    approach.push(world(side,ticket?3:2.1),world(side,ticket?-2.75:tropical?-1.9:-1.03));
    if(ticket) approach.push(world(0,-2.36),world(0,-1.62,.134),world(0,.54,.134));
    if(tropical) approach.push(world(0,-1.82));
  } else if(leaving) {
    approach.push(world(x-1.42,z+2.2),world(x-.86,z+.95));
  } else {
    approach.push(world(x+.46,z+Math.min(7,q+2.1)));
  }
  approach.push(at);
  return {...path(approach,tRoad,leaving?-1:1),slope:0,counter:motion};
}
