import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Service, concessions, type Station } from '@/components/game/roam/assetPacks/streets/service';
import { servicePose, leaving, customer, waitingGuest } from './action';
import { workstation } from './counter';
import { people } from './people';

const ids=Object.keys(concessions) as Station[];
assert.equal(ids.length,20);
const scene=new THREE.Scene();
const cast=people(scene);
const mat=new THREE.MeshBasicMaterial();
let transactions=0;
let worstReach=0;
function reachCheck(frame:ReturnType<typeof servicePose>,station:string){
  for(const actor of [frame.staff,frame.lead]){
    for(const [sign,arm] of [[-1,actor.right],[1,actor.left]] as const) {
      if(!arm||arm.weight<.95)continue;
      const forward=.012+.084*arm.weight;
      const reach=Math.hypot(
        actor.x+Math.sin(actor.yaw)*forward+Math.cos(actor.yaw)*sign*.192-arm.at[0],
        (actor.floor??0)+1.34-arm.at[1],
        actor.z+Math.cos(actor.yaw)*forward-Math.sin(actor.yaw)*sign*.192-arm.at[2]);
      assert(reach<.69,station+' reach '+reach);
      worstReach=Math.max(worstReach,reach);
    }
  }
}
let minSpacing=Infinity;
for(const station of ids){
  const s=new Service(station);
  s.automatic=false;
  s.tick(2);
  assert.equal(s.phase,'order');
  const desk=workstation(scene,s,mat);
  const [x,,z]=s.menu.pickup;
  let revenue=0;
  for(let i=0;i<2;i++){
    s.tick(60);
    assert.equal(s.phase,'order');
    s.paused=true;
    const time=s.clock;
    assert.equal(s.act(),false);
    s.tick(100);
    assert.equal(s.clock,time);
    s.paused=false;
    assert(s.act());
    assert(!s.act());
    s.tick(4);
    assert.equal(s.phase,'recipe');
    assert(!s.act(1-s.flavor));
    assert(s.mistake);
    assert.equal(s.sales,revenue);
    assert(s.act(s.flavor));
    assert(!s.act(s.flavor));
    if(station==='food_coffee'){
      s.tick(2);
      assert.equal(s.millilitres,0);
      assert(s.pumpPaused&&s.togglePump());
      s.tick(1.7);
      const partial=s.millilitres;
      assert(partial>0&&partial<s.dose);
      assert(servicePose(s).filling);
      assert(s.togglePump());
      s.tick(50);
      assert.equal(s.millilitres,partial);
      assert(!servicePose(s).filling);
      assert(s.togglePump());
    }else assert(!s.togglePump());
    s.tick(10);
    assert.equal(s.phase,'ready');
    assert.equal(s.millilitres,station==='food_coffee'?(i?60:30):0);
    assert.equal(s.served,i);
    revenue+=s.price;
    assert(s.act());
    assert(!s.act());
    for(let j=0;j<90;j++){
      const frame=servicePose(s);
      reachCheck(frame,station);
      desk.update(frame);
      if(j%15===0){
        cast.begin();
        cast.person(frame.staff,s.clock);
        cast.person(frame.lead,s.clock);
        for(let n=1;n<4;n++) cast.person(customer(x,z,s.served+n,n),s.clock);
        cast.finish();
        scene.updateMatrixWorld(true);
        scene.traverse(obj=>{
          assert(obj.matrixWorld.elements.every(Number.isFinite));
          if(obj instanceof THREE.InstancedMesh) assert(obj.instanceMatrix.array.every(Number.isFinite));
        });
      }
      s.tick(2.64/90);
    }
    const take=servicePose(s);
    const walking=leaving(x,z,i,0);
    for(const n of [0,1,2]) assert(Math.abs(take.item[n]-walking.item[n])<.001);
    s.tick(4.5);
    assert.equal(s.sales,revenue);
    assert.equal(s.served,i+1);
    transactions++;
  }
  desk.dispose();
  const whole=new Service(station),frames=new Service(station);
  const flow=new Service(station);
  for(let i=0;i<1100;i++){
    const pose=servicePose(flow);
    reachCheck(pose,station);
    let prev=pose.lead;
    for(let j=1;j<=3;j++){
      const guest=waitingGuest(flow,j);
      const distance=Math.hypot(guest.x-prev.x,guest.z-prev.z);
      minSpacing=Math.min(minSpacing,distance);
      assert(distance>.65,station+' queue spacing '+distance);
      prev=guest;
    }
    const exit=leaving(x,z,0,i*.011,s.menu.kind==='coffee');
    assert(exit.pose.x> -8.545,station+' stepped off kerb');
    assert(exit.item.every(Number.isFinite));
    flow.tick(.028);
  }
  whole.tick(240);
  for(let i=0;i<2400;i++)frames.tick(.1);
  assert.equal(whole.served,frames.served);
  assert.equal(whole.sales,frames.sales);
  assert(whole.served>=14);
}
mat.dispose();
const takeover=new Service('food_coffee');
takeover.automatic=false;
takeover.tick(2);
takeover.act();
takeover.tick(2);
takeover.act(0);
assert(takeover.pumpPaused);
takeover.automatic=true;
takeover.tick(11);
assert.equal(takeover.sales,12);
console.log('营业交互通过',ids.length,'摊位',transactions,'笔手动交易，最小排队中心距',minSpacing.toFixed(3),'米，最大伸手距离',worstReach.toFixed(3),'米');
