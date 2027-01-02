import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCyclist } from '@/components/game/nonMotorizedSystem';
import { disembark, walkToVehicle } from '@/components/game/cityLife/vehicleVisit';
import { buildCityIndex } from '@/components/game/cityLife/cityIndex';
import { destinationPool } from '@/components/game/cityLife/tripPlanner';
import { concessions, type Station } from '@/components/game/roam/assetPacks/streets/service';
import { counterStatus, counterVisit, takeaway } from '@/components/game/roam/assetPacks/streets/residents';
import { actorPose, createActors3D } from '@/components/game/roam/actors3d';
import { modelFor, modelYaw } from '@/components/game/roam/modelRegistry';
import { followSubject, selectable, worldPoint, lockOn, resolveActor } from '@/components/game/follow/targets';
import { actor, fixedRandom, size, town, x, y } from './resident-town';

const stations=Object.keys(concessions) as Station[];
assert.equal(stations.length,20);
const actors=createActors3D();
for (const station of stations) {
  const t=town(station), {grid,building,frame,people}=t;
  const index=buildCityIndex({grid,gridSize:size,version:1,buildBus:false});
  assert.equal(modelFor(building,x,y)?.id,'streets:'+station);
  for(const purpose of ['shop','work'] as const) {
    const site=destinationPool(index,purpose,'clear').find(s=>s.type===station);
    assert.deepEqual(site?.door,{x,y:y+1},station);
  }
  const shop=t.stock();
  shop.items.forEach((item,i)=>{item.quantity=+!i;});
  t.city.inventory={shops:{[x+','+y]:shop}};
  const staff=t.arrive(50,true), first=t.arrive(17), next=t.arrive(4);
  const target=actor(first);
  for(let i=0;i<60;i++)frame(.1);
  assert.equal(staff.state,'inside_building');
  assert.equal(counterVisit(staff)?.customer,first);
  assert.equal(counterVisit(first)?.rank,0);
  assert.equal(counterVisit(next)?.rank,1);
  assert.match(counterStatus(next)!,/排队/);
  assert.equal(next.activityProgress,0);
  assert.equal(followSubject(target,grid),target);
  assert.ok(selectable(target));
  assert.deepEqual(worldPoint(target),{x,y});
  actors.update(people.map(actor),grid,undefined,0,null);
  assert.equal(actors.visibleActors.length,3);
  const counts=()=>actors.group.children.reduce((sum,m)=>sum+(m as THREE.InstancedMesh).count,0);
  const close=counts();
  actors.update(people.map(actor),grid,undefined,1,null,new THREE.Vector3(x,0,y+6));
  assert.ok(counts()<close && counts()>0);
  const before=first.activityProgress;
  frame(30,0);
  assert.equal(first.activityProgress,before);
  assert.equal(t.calls.length,0);

  const dirs=[[0,1],[1,0],[0,-1],[-1,0]];
  for(const [side,[dx,dz]] of dirs.entries()){
    for(const [u,v] of dirs) grid[y+v][x+u].building.type='grass';
    grid[y+dz][x+dx].building.type='road';
    for(const flip of [true,false]){
      building.flipped=flip;
      assert.equal(modelYaw(grid,x,y,1,1),side*Math.PI/2);
      const a=actorPose(target,grid), b=actorPose(actor(staff),grid), c=actorPose(actor(next),grid);
      assert.ok(a.counter && b.counter && c.counter);
      actors.update(people.map(actor),grid,undefined,0,null);
      const picks = actors.visibleActors;
      assert.deepEqual(picks.map(hit => hit.actor.entity.id).sort((a,b) => a-b), [4,17,50], station);
      assert.equal(new Set(picks.map(({pose}) => pose.x + ',' + pose.z)).size, 3, station);
      assert.ok(a.dx*dx+a.dz*dz<-.9 && b.dx*dx+b.dz*dz>.9,station);
      assert.ok((a.x-b.x)*b.dx+(a.z-b.z)*b.dz>.05,station);
      assert.ok(Math.hypot(a.x-c.x,a.z-c.z)>.043,station);
      for(const pos of [a,b,c]) {
        assert.ok(Math.abs(pos.x-x)<.5 && Math.abs(pos.z-y)<.5 && Number.isFinite(pos.lift));
      }
    }
  }
  grid[y][x-1].building.type='grass';
  grid[y+1][x].building.type='road';
  const desired=shop.items[0].sku;
  first.requestedSku=next.requestedSku=desired;
  frame(first.activityDuration*(.78-before));
  assert.equal(first.receipt?.sku,desired,station);
  assert.equal(t.stock().sold,1);
  assert.equal(t.stock().revenue,first.receipt!.price);
  assert.equal(next.activityProgress,0);
  assert.ok(actorPose(target,grid).counter?.offer);
  frame(first.activityDuration*.1);
  assert.ok(actorPose(target,grid).counter?.carrying);
  for(let i=0;i<155;i++)frame(.1);
  assert.equal(first.returningHome,true);
  assert.equal(counterVisit(first),undefined);
  assert.equal(takeaway(first)?.station,station);
  for (const state of ['idle','socializing','waiting_transit'] as const) {
    first.state=state;
    assert.equal(takeaway(first)?.station,station);
  }
  assert.equal(next.receipt,null);
  assert.equal(next.hasBag,false);
  assert.equal(staff.receipt,undefined);
  assert.equal(t.stock().sold,1);
  assert.equal(t.stock().lostSales,1);
  assert.deepEqual(t.calls,['17','4']);
}
console.log('✓ 20 款摊位 × 4 朝向 × 2 镜像，员工到岗、先到先得、缺货、暂停、三维近远景与跟随');

for (const changes of [{powered:false},{onFire:true},{abandoned:true},{type:'food_burger'},{type:'grass'},{constructionProgress:5}]) {
  const t=town('food_coffee'), p=t.arrive(3);
  for(let i=0;i<65;i++)t.frame(.1);
  Object.assign(t.building,changes);
  t.frame(12);
  assert.equal(t.calls.length,0);
  assert.ok(p.returningHome);
  assert.equal(p.receipt,undefined);
}
{
  const t=town('food_icecream'),p=t.arrive(1),q=t.arrive(2,false,true);
  for(let i=0;i<60;i++)t.frame(.1);
  t.people.splice(t.people.indexOf(p),1);
  for(let i=0;i<160;i++)t.frame(.1);
  assert.ok(q.receipt);
  assert.deepEqual(t.calls,['2']);
  assert.equal(q.activityProgress,1);
  t.building.powered=false;
  t.frame(10);
  assert.ok(q.receipt);
  assert.equal(t.stock().sold,1);
}
{
  const t=town('food_coffee');
  t.building.type='shop_small';
  const p=t.arrive(1);
  for(let i=0;i<60;i++)t.frame(.1);
  actors.update([actor(p)],t.grid,undefined,0,null);
  assert.equal(actors.visibleActors.length,0);
  assert.ok(!counterVisit(p) && !selectable(actor(p)));
}
console.log('✓ 停电、火灾、换摊、拆除、队首取消、待换乘和普通商店隔离');

fixedRandom(()=>{
  const t=town('food_coffee');
  const tracked=new Map<number,ReturnType<typeof lockOn>>();
  const purchased=new Set<number>();
  let duty=false, returned=false;
  for(let i=0;i<1800 && !returned;i++){
    t.frame(.1,1,true);
    const people=t.deps.pedestriansRef.current;
    for(const p of people){
      const id=p.journey?.journeyId;
      if(id===undefined || p.journey?.mode!=='walk')continue;
      if(p.state==='exiting_door' && !p.returningHome)tracked.set(id,lockOn(actor(p)));
      if(!tracked.has(id))continue;
      if(p.state==='inside_building' && counterVisit(p)){
        assert.equal(resolveActor(people.map(actor),tracked.get(id)!)?.entity,p);
        if(p.activity==='working') duty=true;
        if(p.receipt) purchased.add(id);
      }
      if(p.state==='entering_building' && p.returningHome && purchased.has(id)) {
        assert.ok(p.receipt && !counterVisit(p));
        returned=true;
      }
    }
  }
  assert.ok(duty && returned && purchased.size>0,JSON.stringify({duty,returned,tracked:tracked.size,calls:t.calls}));
  console.log('✓ CityLife 自动派出住宅居民，上班及购物，原行程结账并步行返回住宅');
});

{
  const t=town('kiosk_ticket'), grid=t.grid;
  const site=buildCityIndex({grid,gridSize:size,version:1,buildBus:false}).shops[0];
  const bike=createCyclist({kind:'bicycle',tileX:x-1,tileY:y+1,direction:'east',roadType:'road',id:10,
    journeyId:90,journey:{purpose:'shop',leg:'outbound',destX:x,destY:y,homeX:5,homeY:y}});
  const stop={mode:'bike' as const,bike};
  const rider=disembark(grid,stop,site,11)!;
  assert.ok(rider);
  rider.state='walking';
  t.people.push(rider);
  for(let i=0;i<350;i++)t.frame(.1);
  assert.equal(rider.receipt?.sku,'ticket');
  assert.equal(rider.activityProgress,1);
  assert.ok(walkToVehicle(grid,stop,site,rider));
  assert.equal(rider.journey?.journeyId,90);
  assert.ok(actorPose(actor(rider),grid).counter?.carrying);
  for(let i=0;i<220;i++)t.frame(.1);
  assert.equal(rider.state,'boarding_transit');
  assert.equal(rider.tileX,bike.tileX);
  assert.deepEqual(t.calls,['90']);
}
console.log('✓ 骑车到售票亭、买票、原路取车');
