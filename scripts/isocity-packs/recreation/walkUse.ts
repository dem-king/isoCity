import { household } from './journey';
import { startWalk, moveWalk } from '@/components/game/roam/walkSurface';
import type { GameState } from '@/types/game';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getParkingSpec } from '@/games/isocity/types/parking';
import { cabinPlan, cabinPlans } from '@/components/game/airframes';
import { ROAD_HALF_WIDTH } from '@/components/game/streetDimensions';
import { buildCityIndex } from '@/components/game/cityLife/cityIndex';
import { actorDimensions, actorPose } from '@/components/game/roam/actors3d';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { flightCabin } from '@/components/game/roam/assetPacks/transport/rooms';
import { space, type Pose } from '@/components/game/roam/assetPacks/transport/space';
import { parkingPose, parkedCar } from '@/components/game/roam/assetPacks/transport/driving';
import { designs as transit } from '@/components/game/roam/assetPacks/transport';
import { streetSeats } from '@/components/game/roam/assetPacks/recreation/schedule';
import { cascadeSteps,slideSteps } from '@/components/game/roam/assetPacks/recreation/stairs';
import { promenade } from '@/components/game/roam/assetPacks/transport/promenade';
import { designs } from '@/components/game/roam/assetPacks/streets';
import { scenario } from './visitors';
import type { Tile } from '@/types/game';
import type { CarParkingState } from '@/components/game/types';

const round=(x:number)=>Math.round(x*1000)/1000;
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const ray=new THREE.Raycaster(),up=new THREE.Vector3(0,1,0),down=new THREE.Vector3(0,-1,0);
function cabinChecks() {
  return (Object.keys(cabinPlans) as (keyof typeof cabinPlans)[]).map(type=>{
    const mesh=new THREE.Mesh(bake(flightCabin(type)),material);
    const plan=cabinPlan(type);
    const z=-(plan.rows-1)*plan.pitch/2;
    const heights=plan.seats.map(x=>{
      ray.set(new THREE.Vector3(x/20,.034,z/20),down);
      return round(ray.intersectObject(mesh)[0].point.y*20);
    });
    let head=Infinity,width=Infinity;
    for(const x of plan.aisles){
      for(const delta of [-.24,0,.24]){
        ray.set(new THREE.Vector3((x+delta)/20,.01,z/20),up);
        head=Math.min(head,ray.intersectObject(mesh)[0].point.y*20);
      }
      for(const side of [-1,1]){
        ray.set(new THREE.Vector3(x/20,.022,z/20),new THREE.Vector3(side,0,0));
        width=Math.min(width,ray.intersectObject(mesh)[0].distance*40);
      }
    }
    mesh.geometry.dispose();
    assert.ok(heights.every(h=>h===.45)&&width>.5&&head>1.8,type);
    return {type,pitch:plan.pitch,rows:plan.rows,heights,clearWidth:round(width),head:round(head)};
  });
}
function streetChecks(){
  return [...streetSeats,'waterfront_cafe' as const].map(type=>{
    const d=[...designs,...transit].find(d=>d.type===type)!;
    const home=household(type);
    const phases=new Set<string>();
    for(let i=0;i<3200;i++){
      const actor=home.tick();
      if(!actor){phases.add('home');break;}
      assert.equal(actor.kind,'ped');
      phases.add(actorPose(actor,home.grid).play?.action??actor.entity.state);
    }
    const action=type==='kiosk_vr'?'vr':type==='kiosk_arcade'?'arcade':'rest';
    for(const key of ['exiting_door','walking','walk',action,'approaching_home','home']) assert.ok(phases.has(key),type+' '+key);
    const geometry=bake(d.draw,{open:true});
    const mesh=new THREE.Mesh(geometry,material);
    const n=type==='waterfront_cafe'?5:type==='kiosk_photo'?1:2;
    const heights:number[]=[];
    let samples=0;
    for(const flip of [false,true]) for(let side=0;side<4;side++) {
      const {actors,visitors,grid,lot}=scenario({type,size:1},flip,side,n+1);
      const index=buildCityIndex({grid,gridSize:grid.length,version:1,buildBus:false});
      assert.ok(index.leisure.some(s=>s.x===lot&&s.y===lot),type);
      const site=space(grid,lot,lot,1);
      const state={grid} as GameState;
      const x=type==='kiosk_photo'?.31:0;
      const a=site.world([x,10.5,0]),b=site.world([x,type.startsWith('bench_')?1:type==='kiosk_photo'?.27:0,0]);
      const start=startWalk(state,a.x,a.z,0)!;
      const end=moveWalk(state,start,b.x-a.x,b.z-a.z);
      assert.ok(Math.hypot(end.x-b.x,end.z-b.z)<1e-5,type+' walk');
      const back=moveWalk(state,end,a.x-b.x,a.z-b.z);
      assert.ok(Math.hypot(back.x-a.x,back.z-a.z)<1e-5,type+' walk back');
      const occupied:Pose[]=[];
      for(const [i,actor] of actors.entries()) {
        const p=visitors[i];
        let first:Pose|undefined;
        for(let j=0;j<=100;j++){
          p.activityProgress=j/100;
          const pose=actorPose(actor,grid);
          first??=pose;
          assert.ok(pose.play&&[pose.x,pose.z,pose.lift].every(Number.isFinite),type);
          samples++;
          if(j===100) assert.ok(Math.hypot(pose.x-first.x,pose.z-first.z,pose.lift-first.lift)<1e-5,type);
          if(j!==50) continue;
          if(i===n){assert.ok(!pose.play.seated,type);continue;}
          for(const other of occupied) assert.ok(Math.hypot(pose.x-other.x,pose.z-other.z)*20>.61,type);
          occupied.push(pose);
          if(type==='kiosk_arcade'){assert.equal(pose.play.action,'arcade');continue;}
          assert.ok(pose.play.seated,type);
          const [x,z,y]=site.local(pose.x,pose.z,pose.lift+.006);
          ray.set(new THREE.Vector3(x/20,(y+.56)/20,z/20),down);
          const top=round(ray.intersectObject(mesh)[0].point.y*20-y);
          assert.ok(Math.abs(top-.45)<.014,type+' seat '+top);
          heights.push(top);
        }
      }
    }
    geometry.dispose();
    return {type,places:n,phases:[...phases],seat:[...new Set(heights)],samples};
  });
}
const car=actorDimensions('car');
const half=car.length*10,side=Math.max(car.width*10,2.05/2);
// Separating axes of the moving vehicle and of every occupied neighbouring bay.
function gap(a:Pose,b:Pose) {
  const x=(b.x-a.x)*20,z=(b.z-a.z)*20;
  const c=Math.abs(a.dx*b.dx+a.dz*b.dz),s=Math.abs(a.dx*b.dz-a.dz*b.dx);
  const length=half*(1+c)+side*s,width=side*(1+c)+half*s;
  return Math.max(...[a,b].flatMap(p=>[Math.abs(x*p.dx+z*p.dz)-length,Math.abs(x*p.dz-z*p.dx)-width]));
}
function turns(){
  return (['parking_lot','parking_lot_eco','ev_charging_lot','park_and_ride'] as const).map(type=>{
    let poses=0,clear=Infinity,turnRadius=Infinity;
    const size=type==='parking_lot'?1:2;
    const spec=getParkingSpec(type)!;
    for(const flipped of [true,false]) for(let edge=0;edge<4;edge++){
      const grid=Array.from({length:10},(_,y)=>Array.from({length:10},(_,x)=>({
        x,y,heightLevel:0,terrainWater:false,zone:'none',building:{type:'grass'}} as Tile)));
      grid[3][3].building={type,flipped,constructionProgress:100} as Tile['building'];
      for(let i=0;i<size;i++) grid[[3+size,3+i,2,3+i][edge]][[3+i,3+size,3+i,2][edge]].building.type='road';
      const site=space(grid,3,3,size);
      const bays=spec.slots.map((_,i)=>parkedCar(grid,3,3,i)!);
      for(const [slot,target] of bays.entries()) for(const phase of ['parking','exiting'] as const) {
        const road=site.world([site.m*(size*10+8),0,0],phase==='parking'?-site.m:site.m,0);
        let last:Pose|undefined;
        for(let j=0;j<=200;j++){
          const pose=parkingPose(grid,{phase,lotKey:'3,3',slot,progress:j/200} as CarParkingState,road);
          const [u,v]=site.local(pose.x,pose.z);
          if(j===(phase==='parking'?200:0)) assert.ok(Math.hypot(pose.x-target.x,pose.z-target.z)<1e-6);
          for(const [other,bay] of bays.entries()) if(slot!==other) clear=Math.min(clear,gap(pose,bay));
          if(last && Math.abs(u)<=size*10+.5 && Math.abs(v)>1e-6 && Math.abs(site.local(last.x,last.z)[1])>1e-6) {
            const sine=Math.abs(pose.dx*last.dz-pose.dz*last.dx);
            if(sine>.001) turnRadius=Math.min(turnRadius,20*Math.hypot(pose.x-last.x,pose.z-last.z)/Math.asin(sine));
          }
          last=pose;
          poses++;
        }
      }
    }
    assert.ok(clear>0&&turnRadius>4.45,type+' clearance '+clear+' radius '+turnRadius);
    return {type,slots:spec.slots.length,poses,minGap:round(clear),minRadius:round(turnRadius)};
  });
}
export function equipment() {
  const stairs=[cascadeSteps,slideSteps(3.31,false),slideSteps(5.76,false),slideSteps(4.17,true),slideSteps(2.97,true),promenade.map(t=>({y:t.top,run:t.depth}))].map(steps=>{
    const rise=Math.max(...steps.slice(1).map((t,i)=>Math.abs(t.y-steps[i].y)));
    const run=Math.min(...steps.map(t=>t.run));
    assert.ok(rise<=.18&&run>=.25);
    return {steps:steps.length,rise:round(rise),run:round(run)};
  });
  const result={cabins:cabinChecks(),street:streetChecks(),parking:turns(),stairs,
    roadWidths:Object.fromEntries(Object.entries(ROAD_HALF_WIDTH).map(([k,v])=>[k,round(v*40)]))};
  material.dispose();
  return result;
}
