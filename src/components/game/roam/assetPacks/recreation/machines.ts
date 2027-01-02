import * as THREE from 'three';
import type { Pedestrian } from '../../../types';
import type { FollowActor } from '../../../follow/targets';
import type { DetailSite } from '../../detailBuildings';
import { bake, type Builder } from '../../realisticAssets/geometry';
import { type Point, type Sculpt, sides, TAU, sin, cos, bead, join, steel, cedar, ivory, oak, iron, red, amber, profile, disk, rim } from './common';
import { gondola, spokes } from './rides';
import { movingEquipment, hasSwings, swingSlot, visitTicket } from './schedule';
import { ridePose, swingPose, turns } from './tracks';

function tyre(k:Sculpt,x:number,y:number,z:number,r:number,side:number) {
  const ring=(u:number,d:number):Point[]=>Array.from({length:12},(_,i)=>
    [x+u,y+d*sin(TAU*i/12),z+d*cos(TAU*i/12)]);
  const inner=ring(-.14,r),outer=ring(.14,r);
  join(k,outer,inner,0x1e272c,'plain');
  k.face(inner,0x20262b);
  k.face(outer.reverse(),0x20262b);
  const hub=ring(.146*side,r*.58);
  k.face(side<0?hub:hub.reverse(),steel,'metal');
  k.box(x+.15*side,y,z,.033,r*.53,r*.53,iron,'metal');
}
function vehicle(k:Sculpt,type:string) {
  const raft=type==='river_rapids', log=type==='log_flume', kart=type==='go_kart_track';
  if(raft) {
    profile(k,[[1.5,-.31],[1.77,.16],[1.51,.64],[1.17,.54],[1.1,-.04]],0xffb534,'metal',16);
    disk(k,0,-.01,0,1.22,iron);
    rim(k,0,.62,0,1.52,.23,red);
  } else {
    k.box(0,-.09,0,kart?1.27:1.88,.21,2.38,log?oak:red,log?'wood':'metal');
    for(const s of sides) {
      k.box((kart?.56:.87)*s,.15,0,.17,log?.66:.43,2.34,log?cedar:red,log?'wood':'metal');
      if(!log) for(const end of sides) {
        const x=s*(kart?.72:.86);
        tyre(k,x,kart?.09:-.21,end*.76,kart?.27:.24,s);
        k.box(x*.5,kart?.09:-.21,end*.76,Math.abs(x),.086,.084,iron,'metal');
      }
    }
    k.box(0,.24,.92,kart?1.13:1.72,.57,.53,log?cedar:0xffbe47,log?'wood':'metal');
    k.box(0,.21,-1.06,kart?1.13:1.72,.49,.21,log?cedar:red);
    if(kart) {
      k.box(0,.63,-.99,1.64,.11,.44,red);
      for(const s of sides) {
        k.box(s*.48,.47,-.99,.058,.31,.11,iron,'metal');
        k.box(s*.48,.08,1.21,.86,.12,.17,iron,'metal');
        k.box(s*.42,.23,1.19,.18,.16,.083,ivory,'metal');
        k.box(s*.42,.24,-1.19,.22,.11,.057,red,'metal');
        k.box(s*.22,.535,.92,.07,.02,.5,ivory);
      }
    }
  }
  k.box(0,.225,-.08,.81,.45,.56,iron);
  k.box(0,.806,-.36,.82,1.03,.16,iron);
  if(kart) {
    bead(k,Array.from({length:12},(_,i)=>[.275*sin(i*TAU/12),.87+.21*cos(i*TAU/12),.46+.14*cos(i*TAU/12)]),.053,iron,'metal',true);
    k.beam(0,.87,.46,0,.47,.77,.081,iron,'metal');
  }
  k.box(0,.87,.46,kart?.53:.91,.064,.074,steel,'metal');
  for(const s of sides) k.beam(s*.41,.87,.46,s*.41,.14,.64,.06,steel,'metal');
}

function pony(k:Sculpt) {
  k.box(0,1.4,.51,.1,4.46,.1,amber,'metal');
  k.ball(0,-.08,0,.62,.75,2.16,ivory,'wood');
  k.ball(0,.58,.89,.58,1.15,.73,ivory,'wood');
  k.ball(0,.79,1.2,.53,.35,.54,ivory);
  k.box(0,1.01,.81,.41,.13,.43,cedar,'wood');
  for(const s of sides) {
    k.ball(.28*s,.87,.99,.064,.105,.119,iron,'metal');
    k.ball(.15*s,1.1,.94,.13,.32,.16,ivory);
    k.box(.29*s,.67,.95,.052,.082,.64,cedar);
    k.beam(.28*s,.67,.81,.27*s,.87,.44,.036,cedar,'wood');
  }
  for(const s of sides) k.beam(0,-.12,s*.53,0,-.78,s*.87,.18,ivory,'wood');
  k.box(0,.31,0,.56,.16,.71,red,'wood');
}

// Detail batches own the shells. Each moving component is baked once per
// scene and shared by all nearby lots, including mirrored ones.
export function createRideLayer(parent:THREE.Group,material:THREE.Material,capacity:number) {
  const meshes=new Map<string,THREE.InstancedMesh>();
  const root=new THREE.Matrix4(),local=new THREE.Matrix4(),frame=new THREE.Matrix4(),euler=new THREE.Euler();
  const running=new Map<string,Pedestrian>();
  const riders=new Set<Pedestrian>();
  function put(key:string,build:Builder,count:number,site:DetailSite) {
    let mesh=meshes.get(key);
    if(!mesh) {
      const geometry=bake(build);
      geometry.setAttribute('electric',new THREE.InstancedBufferAttribute(new Float32Array(count*capacity),1));
      mesh=new THREE.InstancedMesh(geometry,material,count*capacity);
      mesh.name='Recreation '+key;
      mesh.count=0;
      mesh.receiveShadow=true;
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      meshes.set(key,mesh);
      parent.add(mesh);
    }
    mesh.geometry.attributes.electric.setX(mesh.count,Number(site.powered));
    mesh.setMatrixAt(mesh.count++,frame.multiplyMatrices(root,local));
  }
  return (sites:ReadonlyMap<DetailSite,boolean>,actors:readonly FollowActor[])=>{
    for(const mesh of meshes.values()) mesh.count=0;
    running.clear();
    riders.clear();
    let needed=false;
    for(const [site,mid] of sites) if(!mid && site.design && movingEquipment(site.design.type)) {
      needed=true;
      break;
    }
    if(!needed) {
      for(const mesh of meshes.values()) mesh.visible=false;
      return riders;
    }
    for(const actor of actors) {
      if(actor.kind!=='ped' || actor.entity.state!=='at_recreation') continue;
      const p=actor.entity,ticket=visitTicket(p);
      if(!ticket || !movingEquipment(ticket.type)) continue;
      const {slot,type}=ticket;
      if(hasSwings(type)?!swingSlot(type,slot):slot!==0) continue;
      running.set(type+'/'+p.destX+'/'+p.destY+'/'+slot,p);
    }
    for(const [site,medium] of sites) {
      const design=site.design;
      if(medium || !design?.id.startsWith('recreation:') || !movingEquipment(design.type)) continue;
      const {type,size}=design, off=(size-1)/2;
      const key=type+'/'+(site.x-off)+'/'+(site.z-off)+'/';
      const p=running.get(key+0);
      if(p) riders.add(p);
      const turn=p?turns(p.activityProgress,p.activityDuration,type):0;
      const mirror=site.mirror??1;
      root.makeRotationY(site.yaw).setPosition(site.x,site.base,site.z);
      if(hasSwings(type)) {
        for(let i=0;i<2;i++){
          const occupant=running.get(key+(i+(type==='playground_large'?2:1)));
          if(occupant) riders.add(occupant);
          const {x,y,z,angle}=swingPose(type,i,occupant?.activityProgress??0,occupant?.activityDuration??0);
          local.makeRotationX(-angle).setPosition(mirror*x/20,(y+.29)/20,z/20);
          put('swing',k=>{
            k.box(0,.098,0,1.07,.124,.5,0x563e2e,'wood');
            for(const s of sides) k.box(s*.47,1.87,0,.049,3.74,.049,iron,'metal');
          },2,site);
        }
      } else if(type==='ferris_wheel') {
        local.makeRotationZ(turn*Math.PI*2*mirror).setPosition(0,20.13/20,0);
        put('rim',k=>spokes(k,15.22,20,0),1,site);
        for(let i=0;i<20;i++) {
          const cab=ridePose(type,turn+i/20);
          local.makeTranslation(mirror*cab.x/20,cab.y/20,0);
          const paint=[red,0xffcb49,0x346799,0x429989,0xda8043][i%5];
          put('cab'+i%5,k=>gondola(k,paint),4,site);
        }
      } else {
        const carousel=type==='carnival_park', key=type==='amusement_park'?'roller_coaster_small':type;
        for(let i=0;i<(carousel?8:1);i++){
          const {x,y,z,dx,dz,slope}=ridePose(type,turn+i/8);
          local.makeRotationFromEuler(euler.set(-Math.atan(slope),Math.atan2(mirror*dx,dz),0,'YXZ'));
          local.setPosition(mirror*x/20,y/20,z/20);
          put(key,carousel?pony:k=>vehicle(k,key),carousel?8:1,site);
        }
      }
    }
    for(const mesh of meshes.values()) {
      mesh.visible=mesh.count>0;
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=mesh.geometry.attributes.electric.needsUpdate=true;
    }
    return riders;
  };
}
