import { siteTile } from '@/games/isocity/freeBuildings';
import type { Tile, BuildingType } from '@/types/game';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import type { Pedestrian } from '../../../types';
import { foundationLevel } from '../../../terrainProjection';
import { isPitch } from '@/games/isocity/types/sports';
import { modelFor, modelYaw } from '../../modelRegistry';
import { cascadeSteps, slideSteps } from './stairs';
import { spectator, rideTypes, visitTicket, swingSlot } from './schedule';
import { type Point, PI, TAU, sin, cos } from './common';
import { ridePose, swingPose, turns, board, alight } from './tracks';

export type Action = 'walk'|'watch'|'rest'|'cheer'|'shoot'|'kick'|'bat'|'serve'|'putt'|'swim'|
  'arcade'|'vr'|'skate'|'ride'|'swing'|'slide'|'garden'|'lift';
export interface Play {
  action:Action;
  seated:boolean;
  moving:boolean;
  clock:number;
  cycle:number;
  reach:number;
  target:number;
}
type Local = {x:number;y:number;z:number;dx:number;dz:number;slope:number;action:Action;
  cycle?:number;reach?:number;target?:number};
const point=(x:number,z:number,y=.12):Point=>[x,y,z];
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
function face([x,y,z]:Point,dx:number,dz:number,action:Action='watch'):Local {
  const d=Math.hypot(dx,dz)||1;
  return {x,y,z,dx:dx/d,dz:dz/d,slope:0,action};
}

// Precompute arc lengths once per arrival, including the path along the outside
// edge if the last sidewalk is beside or behind the entrance.
function path(nodes:Point[]) {
  const segments:{a:Point;b:Point;start:number;end:number}[]=[];
  let length=0;
  for(let i=1;i<nodes.length;i++) {
    const a=nodes[i-1],b=nodes[i],start=length;
    const d=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    if(d<1e-5) continue;
    length+=d;
    segments.push({a,b,start,end:length});
  }
  return {length,at(t:number,reverse=false):Local {
    const d=length*clamp(t);
    const seg=segments.find(v=>d<=v.end)??segments[segments.length-1];
    if(!seg) return face(nodes[0],0,-1);
    const {a,b,start,end}=seg,f=(d-start)/(end-start),sign=reverse?-1:1;
    const [x,y,z]=[mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f)];
    const dx=b[0]-a[0],dz=b[2]-a[2];
    return Math.hypot(dx,dz)<1e-5 ? face([x,y,z],0,1,'lift') : face([x,y,z],dx*sign,dz*sign,'walk');
  }};
}

type Sample=(u:number,seconds:number)=>Local;
function plan(type:BuildingType,size:number,p:Pedestrian,slot:number,start:Point):Sample {
  const edge=size*10, margin=edge-.38, side=slot%2?1:-1;
  const entry:Point[]=[start];
  const [a,,b]=start;
  const border=(a<0?-1:1)*margin;
  if(b<margin) {
    if(b< -margin) entry.push(point(border,-margin));
    entry.push(point(border,Math.max(-margin,b)),point(border,margin));
  }
  const bank=type.startsWith('stream_') || type==='waterfall_steps' || type==='waterfall_cliff';
  const gate=bank?side*(type==='waterfall_steps'?7.18:8.43):
    type==='playground_small'?2.27:type==='park'?-2.2:type==='skate_park'?1.65:0;
  entry.push(point(gate,edge+.28));
  function visit(route:Point[],sample:Sample,fixed=false):Sample {
    const walk=path(entry.concat(route));
    const duration=p.activityDuration;
    const part=fixed?board:Math.max(.06,Math.min(.34,walk.length/(duration*2.16)));
    return (t,seconds)=>{
      if(t<part) return walk.at(t/part);
      if(t>1-part) return walk.at((1-t)/part,true);
      return sample((t-part)/(1-2*part),seconds-part*duration);
    };
  }
  function stop(route:Point[],dx:number,dz:number,action:Action='watch'):Sample {
    const at=face(route[route.length-1],dx,dz,action);
    return visit(route,()=>at);
  }
  function walk(route:Point[],loop:Point[],speed=1.68):Sample {
    const trip=path(loop);
    return visit(route,u=>{
      const laps=Math.max(1,Math.round(p.activityDuration*.45*speed/(2*trip.length)));
      const t=(u*laps)%1;
      return trip.at(1-Math.abs(2*t-1),t>.5);
    });
  }
  function game(route:Point[],action:Action,x:number,z:number,period:number,y=0):Sample {
    const pos=route[route.length-1],dx=x-pos[0],dz=z-pos[2];
    const base=face(pos,dx,dz,action);
    const reach=Math.hypot(dx,dz);
    return visit(route,(_,t)=>{
      // Approach the shot and step back for the rebound. The release point
      // remains fixed so the ball still crosses the centre of the actual rim.
      const cycle=t/period%1;
      const back=action==='shoot' && cycle<.36 ? .84*sin(PI*cycle/.36)**2 :
        action==='kick' && cycle<.2 ? 1.06*sin(PI*cycle/.2)**2 : 0;
      return {...base,x:base.x-base.dx*back,z:base.z-base.dz*back,cycle,reach:reach+back,target:y};
    });
  }
  const regulation=isPitch(type);
  if(spectator(p,type,slot)) {
    if(regulation) return stop([point(side*(2+slot%5),edge-.61)],0,-1);

    const col=Math.floor(slot/2)%6;
    if(type==='soccer_field_small') return stop([point(side*7,9),point(side*7,4.4),point(side*8,4.4,.18)],-side,0,'rest');
    if(type==='football_field') return stop([point(10,18),point(11,slot*1.14),point(12.52,slot*1.14,.52)],-1,0,'cheer');
    if(type==='baseball_field_small') return stop([point(0,15),point(side*(8+col),15),point(side*(8+col),17.22,.52)],0,-1,'cheer');
    if(type==='tennis') return stop([point(0,8.48),point(side*(2+col),8.48)],0,-1);
    return stop([point(side*(1.5+col*1.04),edge-.76)],-side*.14,-1);
  }
  // The slot belongs to the pedestrian until departure. Overflow waits
  // outside instead of sharing the seat of an earlier visitor.
  if(type.startsWith('bench_')) {
    const x=side*.39, top=type==='bench_log'?.485:type==='bench_concrete'?.47:.4675;
    return stop([point(x,.88,0),point(x,.012,top-.45)],0,1,'rest');
  }
  if(type==='kiosk_photo') {
    return stop([point(.31,1.3,0),point(.31,.679,.094),point(.56,.07,.094),
      point(.57,-.395,.094)],-1,0,'rest');
  }
  if(type==='kiosk_arcade') {
    return stop([point(0,2.14),point(0,.27),point(side*.721,-.055),point(side*.721,-.485)],0,-1,'arcade');
  }
  if(type==='kiosk_vr') {
    return stop([point(0,2.13),point(side*1.03,1.54),point(side*1.11,.85,.24),point(side*1.173,0,.24)],
      -side*sin(.117),cos(.117),'vr');
  }
  if(rideTypes.has(type)) {
    const r=ridePose(type,0);
    const route:Point[]=[];
    if(type==='ferris_wheel') route.push(point(0,10,.18),point(0,9,.49),point(0,8.5,.71),
      point(0,6.35,.71),point(0,1.8,2.41));
    else if(type==='carnival_park') route.push(point(0,21),point(10,21),point(11.02,21),point(12.49,21,1.11),point(17,21.4,1.11));
    else if(type==='amusement_park'||type==='roller_coaster_small') {
      if(type==='amusement_park') route.push(point(0,74),point(0,6),point(42,6));
      route.push(point(r.x,r.z+6.6),point(r.x,r.z+2.7,3.2),point(r.x,r.z+1.15,3.2));
    } else if(type==='go_kart_track') route.push(point(r.x,59.65),point(r.x,r.z+4.1,.18));
    else route.push(point(r.x,r.z+4.7,.19),point(r.x,r.z+2.74,1.62),point(r.x,r.z+1.83,1.62));
    route.push(point(r.x,r.z,r.y));
    return visit(route,u=>({...ridePose(type,turns(board+u*(alight-board),p.activityDuration,type)),action:'ride'}),true);
  }
  if(regulation || type==='twin_tennis_courts') {
    switch(type) {
      case 'basketball_courts': {
        const x=9.5*side,z=slot<2?1:-1;
        const path=[point(0,18.43),point(x+side*2.7,18.43)];
        const a=slot<4?0:3.47*side;
        if(z<0) path.push(point(x+side*2.7,0,.16));
        return game([...path,point(x+a,z*8.19,.16)],'shoot',x,z*12.425,4.6,3.04);
      }
      case 'tennis': case 'clay_tennis_court': case 'twin_tennis_courts': {
        const x=type==='twin_tennis_courts'?(slot<2?-9:9):0;
        const route=[point(0,19.65),point(x,19.65),point(x,14.4,.16)];
        if(side>0) route.push(point(x+7.61,12,.16),point(x+7.61,-12,.16));
        return game([...route,point(x+side*1.52,-side*11.18,.17)],'serve',x+side*1.52,side*11.18,4.1);
      }
      case 'swimming_pool': {
        const x=(slot%2?1:-1)*(1.25+2.5*Math.floor(slot/2));
        return visit([point(0,17),point(x,15),point(x,12.65,.31),point(x,11.56,.18)],u=>{
          const f=TAU*u*Math.max(1,Math.round(p.activityDuration/43));
          return face(point(x,11.56*cos(f),.18),0,sin(f)>0?-1:1,'swim');
        });
      }
      case 'central_sports_park':
        return game([point(3,27,.24),point(5,21,.24),point(9,9,.24),point(6,-1,.24),
          point(0,-1,.24),point(0,-5),point(-8+side*8,-14,.16)],'kick',-8+side*18,-15,4.8);
      case 'soccer_field_small':
        return game([point(3.4,19.5),point(side*1.84,side*9.5,.16)],'kick',0,side*18,4.8);
      case 'football_field':
        return game([point(4,58),point(side*2,side*32,.16)],'kick',0,side*54.864,6.6,4.36);
      case 'baseball_field_small':
        return game([point(0,24),point(-23.56,22.64,.18)],'bat',-4,2,5.3);
      case 'stadium': case 'modern_football_stadium': case 'baseball_stadium': {
        const z=type==='baseball_stadium'?50.4:42;
        const x=side*(2.9+Math.floor(slot/2)*.69);
        return stop([point(0,59.46,.28),point(0,55.18,.28),point(0,z-1.11),
          point(x,z-1.11),point(x,z+.52,.61)],0,-1,'cheer');
      }
    }
  }
  switch(type) {
    case 'basketball_courts': {
      const x=slot<2?0:side*7.66,z=slot<2?side*7.61:slot<4?4.6:-4.6;
      return game([point(1.13,8.97),point(slot<2?0:side*3.77,slot<2?side*3.86:z,.16)],'shoot',x,z,4.6,3.01);
    }
    case 'tennis': case 'clay_tennis_court': case 'twin_tennis_courts': {
      const twin=type==='twin_tennis_courts',x=twin?(slot<2?-9:9):0,z=twin?11.8:6.52;
      const route=[point(x,twin?19.32:9.55),point(x,z,.18)];
      if(side>0) route.push(point(x+(twin?7.92:6.32),z,.18),point(x+(twin?7.92:6.32),-z,.18));
      route.push(point(x+side*1.24,-side*z,.18));
      return game(route,'serve',x+side*1.24,side*z,3.8);
    }
    case 'soccer_field_small': return game([point(2.42,9.42),point(side*1.9,side*2.42,.17)],'kick',0,side*8.46,4.1);
    case 'central_sports_park': return game([point(2,17,.24),point(2,1,.24),point(2,-6),
      point(-8+side*2,-8,.17)],'kick',-8+side*8.38,-9,4.3);
    case 'football_field': return game([point(2.69,18.3),point(side*1.8,side*6,.16)],'kick',0,side*17,4.8,4.11);
    case 'baseball_field_small': return game([point(-.81,12.58,.22)],'bat',-1,-12,5.1);
    case 'mini_golf_course': return game([point(0,27),point(0,25.45,.25)],'putt',0,12.7,5.1);
    case 'skate_park': {
      const x=1.87+slot*1.37;
      return visit([point(x,6,.12),point(x,4.68,.27)],u=>{
        const f=TAU*u*Math.max(1,Math.round(p.activityDuration/8)),z=-1+5.68*cos(f);
        const dir=sin(f)>0?-1:1,v=Math.max(0,-z-4.55);
        const h=Math.sqrt(3.4**2-v*v);
        return {...face(point(x,z,.27+3.4-h),0,dir,'skate'),slope:-dir*v/h};
      });
    }
    case 'swimming_pool': {
      if(slot>=5) return stop([point(side*3,8.29)],0,-1);
      const x=[0,-1.81,1.81,-3.62,3.62][slot];
      return visit([point(0,8.72),point(x,8.53),point(x,7.72,.30),point(x,6.41,.18)],u=>{
        const f=TAU*u*Math.max(1,Math.round(p.activityDuration/22));
        return face(point(x,6.41*cos(f),.17),0,sin(f)>0?-1:1,'swim');
      });
    }
    case 'playground_small': case 'playground_large': case 'splash_playground': {
      const small=type==='playground_small',water=type==='splash_playground';
      if(swingSlot(type,slot)) {
        const index=slot-(small?1:2);
        const {x,y,z}=swingPose(type,index,0,p.activityDuration);
        const approach=small?[point(2.23,-1.67),point(x,-2.14)]:[point(0,16),point(x,15)];
        return visit([...approach,point(x,z,y)],u=>{
          const seat=swingPose(type,index,board+u*(alight-board),p.activityDuration);
          return face(point(x,seat.z,seat.y),0,1,'swing');
        },true);
      }
      const x=small?5:water?-6:7*side,z=small?-2.33:water?-5:-7,h=small?3.31:water?4.17:5.76;
      const end=z+1.67+h*1.41+1.22;
      const lane=x+(small?-2.67:water?2.64:side*2.8);
      const base=point(lane,end+.87,water?.22:.15);
      const steps=slideSteps(h,water), approach=z+steps[0].z-.64;
      const climb=path([base,point(lane,approach),point(x,approach),
        ...steps.map(t=>point(x,z+t.z,t.y)),point(x,z+1.67,h)]);
      const down=path([point(x,z+1.67,h-.38),point(x,z+2.21,h-.38),point(x,z+2.77,h-.66),
        point(x,end-1.6,.33),point(x,end-.81,.13),point(x,end,.09)]);
      const back=path([point(x,end,.14),point(x,end+.87),base]);
      const access=small?[base]:water?[point(-4,15,.22),base]:[point(side*2,16),point(side*3,6),base];
      return visit(access,u=>{
        const t=u*Math.max(1,Math.round(p.activityDuration/24))%1;
        if(t<.69) return climb.at(t/.69);
        if(t>.87) return back.at((t-.87)/.13);
        const f=(t-.69)/.18;
        return {...down.at(f*f),action:'slide'};
      });
    }
    case 'stadium': case 'modern_football_stadium': case 'baseball_stadium': {
      const ball=type==='baseball_stadium',pro=type==='modern_football_stadium';
      const d=ball?17.1:18.3,w=ball?17.1:12.9;
      const t=.51/7*.43,h=1.14+3.54/7;
      const power=ball?2.54:pro?5.8-t*3.65:5.2-t*1.25;
      const route=[point(0,28.27,.28),point(0,20.87,.28),point(0,18.55,h),point(0,d+.31,h)];
      const bearing=(1.34+.57*Math.floor(slot/2))*TAU/48;
      const a=sin(bearing),b=cos(bearing),r=(a**power+b**power)**(-1/power);
      const x=side*a*mix(w,ball?27.7:pro?26.4:25.7,t)*r,z=b*mix(d,27.8,t)*r;
      route.push(point(x,z,h));
      return stop(route,-x,-z,'cheer');
    }
    case 'bleachers_field': {
      const x=(slot-2.5)*1.46;
      return stop([point(3,9),point(3,5),point(x,-3.96),point(x,-5.12,.52)],0,1,'cheer');
    }
    case 'amphitheater': {
      const a=side*(.21+Math.floor(slot/2)*.13);
      return stop([point(0,6.36),point(8.97*sin(a),8.97*cos(a)-.69,.75)],-sin(a),-cos(a),'cheer');
    }
    case 'park': {
      const route=[point(-2.2,6.32,.15),point(-1.72,4.76,.16)];
      if(p.activity==='sitting_bench') {
        const a=slot*PI/2;
        for(let i=0;i<=slot*4;i++) route.push(point(-4.65*sin(i*PI/8),4.65*cos(i*PI/8),.16));
        route.push(point(-6.61*sin(a),6.61*cos(a),.18));
        return stop(route,sin(a),-cos(a),'rest');
      }
      const ring=Array.from({length:25},(_,i)=>point(4.62*sin(i*TAU/24-.35),4.62*cos(i*TAU/24-.35),.16));
      return walk(route,ring);
    }
    case 'campground': return stop([point(0,5.94),point(2.65*side,5.94),point(2.65*side,7.36,.18)],-.33*side,-1,'rest');
    case 'cabin_house': case 'mountain_lodge':
      return stop([point(0,type==='cabin_house'?4.5:7.15,.28),point(0,-1.7,.28),point(side*2.35,-1.7,.34)],-side,0,'rest');
    case 'mountain_trailhead': return walk([point(0,29,.18)],
      [[0,29],[-1,22],[-7,16],[1,8],[6,2],[-1,-3]].map(([x,z])=>point(x,z,.18)),2.9);
    case 'greenhouse_garden':
      return stop([point(0,7.1,.28),point(0,4-slot*2,.28),point(-4.71,4-slot*2,.28)],-1,0,'garden');
    case 'community_garden': return stop([point(.93*side,6.91-3.92*Math.floor(slot/2),.15)],side,0,'garden');
    case 'observation_tower': {
      const x=(slot%3-1)*.84;
      return stop([point(0,8.91,.28),point(x,0,.28),point(x,0,41.5),point(x*4,5.76,41.5)],x,1);
    }
    case 'woodland_pond':
      if(p.activity==='sitting_bench') return stop([point(0,12),point(6*side,11.76),point(7*side,13.07,.18)],-.38*side,-1,'rest');
      return walk([point(0,11,.17)],[[0,11],[11,10],[14,2],[9,-11],[-1,-13],[-12,-8],[-15,1],[-9,9],[0,11]].map(([x,z])=>point(x,z,.17)));
    case 'park_large': case 'pond_park': case 'pond_bridge': {
      const across=type==='pond_bridge',large=type==='park_large';
      const length=across?17.6:size*6.83,h=across?1.48:large?1.67:.91;
      const bridge=Array.from({length:21},(_,i)=>{
        const z=length*(.5-i/20),y=.385+h*sin(i*PI/20),lane=side*.38;
        return across?point(z,lane,y):point(lane,z,y);
      });
      return walk(across?[point(9.54,9.23),point(9.54,.5),bridge[0]]:[bridge[0]],bridge);
    }
    case 'pond_stepping_stones': {
      const stones:Point[]=[];
      for(let i=4;i>=-4;i--) {
        stones.push(point(.71*sin(i),2.1*i,.56));
        if(i>-4) stones.push(point(.355*(sin(i)+sin(i-1)),2.1*i-1.05,.72));
      }
      return walk([stones[0]],stones);
    }
    case 'stream_shallow': case 'stream_rapids': case 'waterfall_cliff':
      return walk([point(gate,9.41)],[point(gate,9.41),point(gate,type==='waterfall_cliff'?2:-8.5)]);
    case 'waterfall_steps': {
      const stairs=cascadeSteps.map(t=>point(gate,t.z,t.y));
      return walk([stairs[0]],stairs);
    }
    case 'fountain_grid': case 'fountain_color_jets': {
      const x=side*(type==='fountain_grid'?.64:4.7);
      return walk([point(x,17,.14)],[point(x,17,.14),point(x,-16,.14)]);
    }
    default: {
      // Small ornamental ponds and fountains are for viewing from dry land.
      const z=type==='pond_lily'||type==='pond_koi'||type==='pond_reed'?8.79:edge-.52;
      return stop([point(side*(.65+Math.floor(slot/2)*1.13),z,.15)],-.24*side,-1);
    }
  }
}

type Street={x:number;z:number;lift:number};
const paths=new WeakMap<Pedestrian,{key:string;sample:Sample}>();
export function recreationPose(p:Pedestrian,grid:Tile[][],street:Street) {
  const x=p.destX,z=p.destY,b=siteTile(grid, x, z)?.building;
  const ticket=visitTicket(p);
  if(!b || !ticket || ticket.type!==b.type) return;
  const design=modelFor(b,x,z);
  if(!design || !(design.id.startsWith('recreation:') || design.id.startsWith('streets:'))) return;
  const size=design.size, cx=b.freeLot?.[0]??x+(size-1)/2,cz=b.freeLot?.[1]??z+(size-1)/2;
  const yaw=modelYaw(grid,x,z,size,size),c=cos(yaw),s=sin(yaw),mirror=b.flipped?-1:1;
  const base=foundationLevel(grid,x,z,size,size)*TERRAIN_STEP_3D;
  const u=(street.x-cx)*20,v=(street.z-cz)*20;
  const key=[design.id,x,z,yaw,mirror,base,u,v,street.lift,ticket.slot,p.activity,p.activityDuration].join('/');
  let cached=paths.get(p);
  if(!cached || cached.key!==key) {
    const start=point(mirror*(c*u-s*v),s*u+c*v,.12+20*(street.lift-base));
    cached={key,sample:plan(b.type,size,p,Math.max(0,ticket.slot),start)};
    paths.set(p,cached);
  }
  const clock=p.activityProgress*p.activityDuration;
  const local=cached.sample(p.activityProgress,clock);
  const {action,cycle=0,reach=0,target=0}=local;
  const seated=action==='vr'||action==='ride'||action==='swing'||action==='cheer'||action==='rest'||action==='slide';
  const play:Play={action,seated,moving:action==='walk',clock,cycle,reach,target};
  return {
    x:cx+(c*mirror*local.x+s*local.z)/20,z:cz+(-s*mirror*local.x+c*local.z)/20,
    lift:base+local.y/20-.006,dx:c*mirror*local.dx+s*local.dz,dz:-s*mirror*local.dx+c*local.dz,
    slope:local.slope,play,
  };
}
