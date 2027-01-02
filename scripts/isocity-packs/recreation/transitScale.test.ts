import assert from 'node:assert/strict';
import type { Tile } from '@/types/game';
import type { Barge } from '@/components/game/types';
import { planBerth, stepFeeder } from '@/components/game/portTraffic';
import { airWaterPose } from '@/components/game/roam/airWater3d';
import { bounds,measures,plane,train,variants,vessel } from './fleet';
import { stock,spacing } from '@/components/game/rollingStock';
import { cabinPlan } from '@/components/game/airframes';
import { airframes,flightAt } from '@/components/game/flightScale';
import { roomFloor } from '@/components/game/roam/assetPacks/transport/destinations';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { flightCabin } from '@/components/game/roam/assetPacks/transport/rooms';
import { writeFileSync } from 'node:fs';

const measurements:Record<string,number[]>={};
function check(tag:string,d:number[],reference:number[],epsilon=.014){
  measurements[tag]=d;
  assert.ok(d.every((n,i)=>Math.abs(n-reference[i])<epsilon),tag+': '+d+' expected '+reference);
}
for(const t of variants) {
  const [length,span,height]=airframes[t];
  const model=plane(t);
  check(t,measures(model),[length,height,span]);
  if(t==='seaplane') continue;
  assert.ok(Math.abs(bounds(model).min.y*20-.18)<.01,t+' gear contact');
  const p=cabinPlan(t);
  const room=bake(flightCabin(t)),box=room.boundingBox!;
  const depth=20*(box.max.z-box.min.z);
  assert.ok(Math.abs(depth-p.length)<.01,t+' interior '+depth);
  for(const a of p.aisles) for(let j=-p.front;j<=p.front;j+=.25) assert.equal(roomFloor('airport',a,j,t),0);
  room.dispose();
}
for(const t of ['passenger','freight','high_speed','metro'] as const) {
  const {length,height,width}=stock[t];
  const d=measures(train(t));
  if(t==='metro') {
    check('metro × 6',d,[length+5*20*spacing(t),height,2.97],.025);
  } else {
    check(t,d,[length,height,width],.05);
    const n=t==='freight'?10:8;
    const dims=measures(train(t,n)),total=length+(n-1)*20*spacing(t);
    assert.ok(Math.abs(dims[0]-total)<.05);
    assert.ok(total<=(t==='high_speed'?240:200));
    if(t==='high_speed') assert.ok(dims[1]>5 && dims[1]<5.2,'pantograph clearance');
    measurements[t+' × '+n]=dims;
  }
}
check('feeder',measures(vessel()),[118,27.2,18.8]);
check('lighter',measures(vessel(false)),[24.7,8.01,7.56]);
let samples=0;
for(const departure of [true,false]){
  let prev=flightAt(departure,0);
  for(let i=1;i<3200;i++){
    const pose=flightAt(departure,i/10);
    assert.ok(Math.hypot(pose.u-prev.u,pose.v-prev.v,pose.h-prev.h)<8.3);
    if(pose.h===0) assert.ok(Math.abs(pose.u)<1500&&pose.v>=-90&&pose.v<=96);
    if(!departure&&pose.h>0) assert.ok(Math.abs(pose.h/(-1200-pose.u)-Math.tan(Math.PI/60))<.00001);
    samples++;
    prev=pose;
    if(pose.done)break;
  }
  assert.ok(prev.done&&departure===(prev.h>0));
}
let hullSamples=0;
{
  for(const side of [0,1,2,3] as const) {
    const dx=Math.round(Math.sin(side*Math.PI/2)),dy=Math.round(Math.cos(side*Math.PI/2));
    const grid=Array.from({length:40},(_,y)=>Array.from({length:40},(_,x)=>({
      x,y,building:{type:(x-19.5)*dx+(y-19.5)*dy < -5?'water':'grass'},
    } as Tile)));
    grid[15][15].building.type='container_port';
    const berth=planBerth(grid,15,15)!;
    assert.ok(berth && berth.dx===dx && berth.dy===dy);
    const ship={berth,age:0,targetMarinaX:15,targetMarinaY:15,maxDockTime:12,state:'approaching'} as Barge;
    const block=grid[Math.round(berth.y-dy*5+dx*3)][Math.round(berth.x-dx*5-dy*3)];
    block.building.type='bridge';
    assert.equal(planBerth(grid,15,15),undefined);
    block.building.type='water';
    let deliveries=0,dockTime=0;
    for(let i=0;i<3200;i++){
      if(!stepFeeder(ship,grid,.25,()=>deliveries++)) break;
      const p=airWaterPose(ship);
      if(ship.state==='docked') {
        dockTime+=.25;
        assert.ok(Math.abs((berth.x-p.x)*dx+(berth.y-p.z)*dy-.505)<1e-6);
      }
      for(const end of [-2.95,2.95]) for(const side of [-.47,.47]){
        const x=p.x+Math.cos(p.yaw)*end+Math.sin(p.yaw)*side;
        const y=p.z-Math.sin(p.yaw)*end+Math.cos(p.yaw)*side;
        const tile=grid[Math.round(y)]?.[Math.round(x)];
        if(tile) assert.equal(tile.building.type,'water');
        hullSamples++;
      }
    }
    assert.equal(deliveries,1);
    assert.equal(dockTime,12);
    assert.equal(ship.state,'leaving');
  }
}
console.log({samples,hullSamples,measurements});
writeFileSync('public/assets/isocity-packs/recreation/fleet.json',JSON.stringify({units:'m',order:['length','height','width'],measurements,samples,hullSamples},null,2)+'\n');
