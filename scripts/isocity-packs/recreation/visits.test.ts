import assert from 'node:assert/strict';
import * as THREE from 'three';
import { designs } from '@/components/game/roam/assetPacks/recreation';
import { actorPose, createActors3D, actorDimensions } from '@/components/game/roam/actors3d';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { modelFor, modelYaw } from '@/components/game/roam/modelRegistry';
import { buildCityIndex } from '@/components/game/cityLife/cityIndex';
import { updatePedestrianState } from '@/components/game/pedestrianSystem';
import { rideTypes, visitTicket } from '@/components/game/roam/assetPacks/recreation/schedule';
import { scenario } from './visitors';
import { vehicleVisitFixture } from '../../vehicle-visit-fixture';
import { household } from './journey';
import { pitches } from '@/games/isocity/types/sports';
import { roadPose } from '@/components/game/roam/trafficPose';
import { passengerPose } from '@/components/game/roam/assetPacks/transport/passengers';
import { createFollowCamera } from '@/components/game/roam/followCamera';

const issues:string[]=[];
let tests=0,samples=0,riderChecks=0;
const traffic=createActors3D();
const camera=new THREE.PerspectiveCamera(60,1,.003,30);
assert.ok(Math.abs(actorDimensions('ped').height*20-1.78)<1e-6);
assert.equal(actorDimensions('car').length*20,4.5);
assert.equal(actorDimensions('bus').length*20,12);
for(const d of designs) {
  try {
    for(let i=0;i<8;i++) {
      const flipped=i>3,side=i%4;
      const {actors,visitors,grid,lot,center}=scenario(d,flipped,side,rideTypes.has(d.type)?2:1);
      const site=grid[lot][lot];
      assert.equal(modelFor(site.building,lot,lot)?.id,d.id);
      if(!i) {
        const index=buildCityIndex({grid,gridSize:grid.length,version:1,buildBus:false});
        assert.equal(index.leisure.length,Number(d.type!=='park_gate'),'city life destination');
      }
      if(d.type==='park_gate') continue;
      const p=visitors[0],actor=actors[0];
      assert.equal(visitTicket(p)?.slot,0);
      const yaw=modelYaw(grid,lot,lot,d.size,d.size);
      const first=actorPose(actor,grid);
      assert.ok(first.play);
      assert.equal(first.play.action,'walk');
      updatePedestrianState(p,.7,0,grid,grid.length,visitors);
      assert.deepEqual(actorPose(actor,grid),first);
      const speed=i%2?2:1;
      const advance=(time:number)=>updatePedestrianState(p,time/speed,speed,grid,grid.length,visitors);
      let prev=first;
      for(let j=1;j<=120;j++) {
        const progress=j/120*.99999;
        assert.ok(advance(p.activityDuration*(progress-p.activityProgress)));
        const pose=actorPose(actor,grid), play=pose.play!;
        assert.ok(play);
        const {x,z,lift,dx,dz,slope}=pose;
        assert.ok([x,z,lift,dx,dz,slope].every(Number.isFinite));
        assert.ok(Math.abs(Math.hypot(dx,dz)-1)<1e-6);
        if(j>=42&&j<=78) assert.ok(Math.max(Math.abs(x-center),Math.abs(z-center))<=d.size*.5+.001,'outside lot');
        assert.ok(Math.hypot(x-prev.x,z-prev.z,lift-prev.lift)<1.9,'discontinuity');
        prev=pose;
        if(j===57) {
          const eye=new THREE.Vector3(x,lift+.07,z+.21);
          traffic.update(actors,grid,undefined,.4,null,eye);
          assert.equal(traffic.visibleActors[0]?.actor.entity,p);
          for(const mesh of traffic.group.children) if(mesh instanceof THREE.InstancedMesh && mesh.visible) {
            for(let k=0;k<mesh.count*16;k++) assert.ok(Number.isFinite(mesh.instanceMatrix.array[k]));
          }
          if(rideTypes.has(d.type)) {
            assert.equal(play.action,'ride');
            assert.equal(visitTicket(visitors[1])?.slot,1);
            visitors[1].activityProgress=p.activityProgress;
            assert.equal(actorPose(actors[1],grid).play?.action,'watch');
            const city=createCityLayers();
            city.sync(grid,.6);
            camera.position.set(center,1,center+2.7);
            camera.lookAt(center,.5,center);
            city.updateDetails(camera,i%2===1);
            const occupants=city.updateRides(actors);
            assert.ok(occupants.has(p));
            const lens=new THREE.PerspectiveCamera(50,1,.004,30);
            const follow=createFollowCamera(lens,city,true);
            follow.move(actor,'eyes',grid,undefined,.01,1);
            assert.equal(follow.underground,false);
            assert.ok(Math.hypot(lens.position.x-x,lens.position.z-z)<.001);
            follow.stop();
            const key=d.type==='ferris_wheel'?'cab0':d.type==='amusement_park'?'roller_coaster_small':d.type;
            const machine=city.buildings.getObjectByName('Recreation '+key) as THREE.InstancedMesh;
            assert.ok(machine?.visible,'missing moving part, yaw='+yaw);
            const mat=new THREE.Matrix4();
            machine.getMatrixAt(0,mat);
            assert.ok(Math.abs(mat.determinant()-1)<1e-5);
            assert.ok(new THREE.Vector3().setFromMatrixPosition(mat).distanceTo(new THREE.Vector3(x,lift+.006,z))<1e-5,'detached rider');
            city.updateRides(actors);
            assert.equal(machine,city.buildings.getObjectByName('Recreation '+key));
            camera.position.set(center,35,center+2);
            city.updateDetails(camera,false);
            city.updateRides(actors);
            assert.equal(machine.visible,false);
            for(const group of [city.buildings,city.roads,city.terrain]) disposeGroup(group);
            riderChecks++;
          }
        }
        samples++;
      }
      assert.ok(Math.hypot(prev.x-first.x,prev.z-first.z)<.002,'exit');
      assert.ok(advance(.1),'start return');
      assert.equal(p.state,'walking');
      assert.ok(p.returningHome);
      const back=actorPose(actor,grid);
      assert.ok(Math.hypot(back.x-first.x,back.z-first.z)<.002,'sidewalk change');
      tests++;
    }
  } catch(e) {issues.push(d.type+': '+String(e));}
}
for(const mode of ['storm','removed'] as const) {
  const scene=scenario(designs.find(d=>d.type==='ferris_wheel')!);
  const {grid,lot,visitors}=scene,p=visitors[0];
  if(mode==='removed') grid[lot][lot].building.type='empty';
  updatePedestrianState(p,.25,1,grid,grid.length,visitors,mode==='storm'?'storm':'clear');
  assert.ok(p.returningHome && p.state==='walking');
}
disposeGroup(traffic.group);
console.log({tests,samples,riderChecks});
assert.deepEqual(issues,[]);

// The existing vehicle fixture starts one household trip and disables all
// background traffic. Change its destination before the vehicle reaches it.
const random=Math.random;
try {
  Math.random=()=>.85;
  // Let the actual city director select its sole destination, leave a
  // populated house and come home without injecting any pedestrian.
  const games={
    basketball_courts:'shoot', soccer_field_small:'kick', central_sports_park:'kick',
    tennis:'serve',clay_tennis_court:'serve',swimming_pool:'swim',
    baseball_field_small:'bat',football_field:'kick',stadium:'cheer',
    baseball_stadium:'cheer',modern_football_stadium:'cheer',
  } satisfies Record<keyof typeof pitches,string>;
  for(const [type,action] of Object.entries({...games,twin_tennis_courts:'serve',ferris_wheel:'ride'})) {
    const {grid,tick}=household(type);
    const phases=new Set<string>();
    for(let i=0;i<3200;i++) {
      const actor=tick();
      if(!actor) { phases.add('home');break; }
      assert.ok(actor.kind==='ped');
      const pose=actorPose(actor,grid);
      phases.add(pose.play?.action??actor.entity.state);
    }
    for(const phase of ['exiting_door','walking','walk',action,'approaching_home','home']) assert.ok(phases.has(phase),type+' '+phase);
  }
  console.log('director',Object.keys(games).length+2,'round trips');
  const stop=scenario(designs.find(d=>d.type==='park')!);
  for(const direction of ['north','south','east','west'] as const) {
    const p=stop.visitors[0];
    p.stopDoor={tileX:4,tileY:6,progress:0,id:91,direction};
    const bus=roadPose(p.stopDoor,stop.grid);
    for(const boarding of [true,false]){
      p.state=boarding?'boarding_transit':'alighting_transit';
      p.buildingEntryProgress=boarding?1:0;
      const at=passengerPose(p,stop.grid,bus)!;
      const dx=at.x-bus.x,dz=at.z-bus.z;
      assert.ok(Math.abs((dx*bus.dx+dz*bus.dz)*20-(boarding?4.68:-.96))<.001);
      assert.ok(Math.abs((dz*bus.dx-dx*bus.dz)*20-1.3)<.001);
    }
  }
  for(const type of ['playground_small','playground_large']) {
    const {visitors,actors,grid,center}=scenario(designs.find(d=>d.type===type)!,true,0,type==='playground_small'?3:4);
    const city=createCityLayers();
    city.sync(grid,0);
    camera.position.set(center,1,center+2);
    camera.lookAt(center,0,center);
    city.updateDetails(camera,true);
    for(const t of [.38,.44,.60]) {
      visitors.forEach(p=>p.activityProgress=t);
      const riders=city.updateRides(actors);
      assert.equal(riders.size,2);
      const seats=city.buildings.getObjectByName('Recreation swing') as THREE.InstancedMesh;
      for(const [i,actor] of actors.slice(-2).entries()) {
        const pose=actorPose(actor,grid);
        assert.equal(pose.play?.action,'swing');
        const m=new THREE.Matrix4();
        seats.getMatrixAt(i,m);
        const chain=new THREE.Vector3(0,3.74/20,0).applyMatrix4(m);
        assert.ok(Math.abs(chain.y-4.36/20)<1e-5);
        assert.ok(new THREE.Vector3().setFromMatrixPosition(m).distanceTo(new THREE.Vector3(pose.x,pose.lift+.006+.29/20,pose.z))<1e-5);
      }
    }
    for(const group of [city.buildings,city.roads,city.terrain]) disposeGroup(group);
  }
  for(const mode of ['car','bike'] as const) {
    const {grid,deps,runtime,tick,first}=vehicleVisitFixture(mode);
    grid[4][20].building.type='basketball_courts';
    grid[4][20].building.jobs=0;
    deps.gridVersionRef.current++;
    const outbound=first.kind==='car'?first.entity.driver!:first.entity.journey!;
    outbound.purpose='leisure';
    const events=new Set<string>();
    for(let i=0;i<5000;i++) {
      const actor=tick();
      if(!actor) { events.add('home');break; }
      if(actor.kind==='ped' && !actor.entity.returningHome) {
        const p=actor.entity;
        if(p.state==='alighting_transit') events.add('park');
        if(actorPose(actor,grid).play?.action==='shoot') {
          events.add('play');
          assert.equal(runtime.pending[0].visitor,p);
        }
        if(p.state==='boarding_transit') events.add('pickup');
      } else if(actor.kind===mode && events.has('pickup')) {
        events.add('return');
        assert.equal(actor.entity.color,first.entity.color);
      }
    }
    assert.deepEqual([...events],['park','play','pickup','return','home'],mode);
    assert.equal(runtime.pending.length,0);
    console.log(mode,[...events]);
  }
} finally { Math.random=random; }
