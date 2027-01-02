import assert from 'node:assert/strict';
import * as T from 'three';
import { createElement } from 'react';
import { allowsLaneMove, createLaneFlowLookup } from '@/components/game/trafficSystem';
import { getDirectionToTile } from '@/components/game/utils';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BuildingType, Tile, GameState } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import { buildingEntrance, interiorPose, sampleVisit } from '@/components/game/entrances';
import { startWalk, moveWalk } from '@/components/game/roam/walkSurface';
import { createPedestrian, updatePedestrianState } from '@/components/game/pedestrianSystem';
import { createCityLifeRuntime, stepCityLife, type CityLifeDeps } from '@/components/game/cityLife/engine';
import { useVehicleSystems, type VehicleSystemRefs, type VehicleSystemState } from '@/components/game/vehicleSystems';
import { createActors3D, trafficPose } from '@/components/game/roam/actors3d';
import { modelFor } from '@/components/game/roam/modelRegistry';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { designs,variants } from '@/components/game/roam/assetPacks/industrial';
import { bayFor } from '@/components/game/roam/assetPacks/industrial/bay';
import { currentStop, gateAt, inTraffic } from '@/components/game/roam/assetPacks/industrial/motion';
import { planDelivery } from '@/components/game/roam/assetPacks/industrial/freight';
import { bake } from '@/components/game/roam/realisticAssets/geometry';

const ref = <T>(current:T) => ({current});
const size=Math.max(25,21+Math.max(...designs.map(d=>d.size)));
function empty():Tile[][] {
  return Array.from({length:size},(_,y)=>Array.from({length:size},(_,x):Tile=>({
    x,y,zone:'none',heightLevel:0,landValue:50,pollution:0,crime:0,traffic:0,hasSubway:false,
    building:{type:'grass',level:1,population:0,jobs:0,powered:true,watered:true,
      onFire:false,fireProgress:0,age:0,constructionProgress:100,abandoned:false},
  })));
}
function lot(grid:Tile[][],type:BuildingType,x:number,y:number,flipped=false) {
  const {width,height}=getBuildingSize(type);
  for(let i=0;i<height;i++) for(let j=0;j<width;j++) grid[y+i][x+j].building.type='empty';
  Object.assign(grid[y][x].building,{type,flipped,jobs:8});
}
let checked=0, corridors=0;
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
for(const d of [...designs,...variants]) {
  const bay=bayFor(d);
  if(!bay) continue;
  const mesh=new T.Mesh(bake(d.draw,{open:true}),material);
  const offsets=[bay.walk-.018,bay.walk,bay.walk+.018,...(bay.motor?[-.046,0,.046]:[])];
  for(const x of offsets) for(const dy of [.014,.043,.088,.103]){
    const ray=new T.Raycaster(new T.Vector3(bay.u+x,bay.lift+dy,d.size/2+.001),
      new T.Vector3(0,0,-1),0,bay.apron+bay.depth+.018);
    assert.ok(!ray.intersectObject(mesh).length,d.id+' aisle collision '+x+'/'+dy);
    corridors++;
  }
  mesh.geometry.dispose();
  for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]]) for(const flip of [false,true]) {
    const grid=empty(), x=16;
    let y=1;
    for(;y<20;y++){
      const b={...grid[y][x].building,type:d.type};
      if(modelFor(b,x,y)?.id===d.id)break;
    }
    assert.ok(y<20,d.id);
    lot(grid,d.type,x,y,flip);
    for(let i=0;i<d.size;i++) {
      const col=x+(dx>0?d.size:dx<0?-1:i),row=y+(dz>0?d.size:dz<0?-1:i);
      grid[row][col].building.type='road';
    }
    const e=buildingEntrance(grid,x,y);
    assert.ok(e?.bay,d.id);
    assert.deepEqual(e.bay,bay);
    const state={grid} as GameState;
    const start=startWalk(state,e.outside.x+dx*bay.apron,e.outside.z+dz*bay.apron,.3)!;
    const dist=bay.apron+Math.min(.112,bay.apron*.8)+.145;
    const pos=moveWalk(state,start,-dx*dist,-dz*dist);
    assert.ok(pos.visit?.inside,d.id+' walk '+dx+'/'+dz+' '+flip+' '+JSON.stringify([start.x,start.z,pos.x,pos.z,e.outside]));
    if(bay.motor){
      const curb=startWalk(state,e.threshold.x+dx*(bay.apron+.1),e.threshold.z+dz*(bay.apron+.1),.3)!;
      const guided=moveWalk(state,curb,-dx*(bay.apron+.31),-dz*(bay.apron+.31));
      assert.ok(guided.visit?.inside,d.id+' doorway guidance');
    }
    const hit=moveWalk(state,pos,-dx*3,-dz*3);
    const depth=(e.threshold.x-hit.x)*dx+(e.threshold.z-hit.z)*dz;
    assert.ok(depth<=bay.depth+.00001 && depth>.14,d.id+' wall');
    const exit=moveWalk(state,hit,dx*(depth+bay.apron+.1),dz*(depth+bay.apron+.1));
    assert.equal(exit.visit,null);
    assert.ok(!startWalk(state,e.inside.x,e.inside.z,.27)?.visit?.inside);
    const p=createPedestrian(3,x,y,x,y,'commercial',[e.access],0,'south');
    p.activity='working';
    for(const phase of ['enter','inside','exit'] as const) {
      let cross=false;
      for(let i=0;i<=120;i++){
        const visit=sampleVisit(p,e,{x,y,phase,progress:i/120});
        const front=(visit.x-e.threshold.x)*dx+(visit.z-e.threshold.z)*dz;
        if(Math.abs(front)<.03) {
          assert.equal(visit.open,1);
          const side=(visit.x-e.threshold.x)*dz-(visit.z-e.threshold.z)*dx;
          assert.ok(Math.abs(side-e.mirror*bay.walk)<1e-6);
          cross=true;
        }
        assert.equal(visit.seated,false);
      }
      assert.equal(cross,phase!=='inside');
    }
    checked++;
  }
}
material.dispose();
assert.equal(checked,36*8);
console.log('✓',checked,'组四向与镜像步行出入、工位、门框碰撞，',corridors,'条完整通道射线');
for(const d of variants.filter(v=>v.type!=='water_tower' && !v.portal)){
  const grid=empty();
  for(let y=1;y<20;y++) {
    if(modelFor({...grid[y][16].building,type:d.type},16,y)?.id!==d.id)continue;
    lot(grid,d.type,16,y);
    grid[y-1][16].building.type='road';
    assert.equal(buildingEntrance(grid,16,y),null);
    break;
  }
}

function street(){
  const grid=empty();
  for(let x=1;x<14;x++)grid[8][x].building.type='road';
  return grid;
}
function commute(){
  const grid=street();
  lot(grid,'sawtooth_factory',5,6);
  Object.assign(grid[7][3].building,{type:'house_small',population:3});
  const deps:CityLifeDeps={
    worldStateRef:ref({grid,gridSize:size,speed:1,
      roadStates:null,parking:null}),
    gridVersionRef:ref(1),pedestriansRef:ref([]),pedestrianIdRef:ref(1),carsRef:ref([]),carIdRef:ref(1),
    nonMotorizedVehiclesRef:ref([]),nonMotorizedIdRef:ref(1),busesRef:ref([]),trainsRef:ref([]),isMobile:false,
  };
  const runtime=createCityLifeRuntime();
  const states=new Set<string>();
  const dt=.04;
  stepCityLife(deps,runtime,dt);
  const worker=deps.pedestriansRef.current[0];
  assert.ok(worker?.journey);
  assert.equal(worker.journey.purpose,'work');
  let returned=false;
  for(let i=0;i<6500;i++){
    const pose=interiorPose(worker,grid);
    if(pose && pose.entrance.bay)states.add(pose.activity);
    if(!updatePedestrianState(worker,dt,1,grid,size,deps.pedestriansRef.current)){
      returned=!!pose?.inside && pose.entrance.kind==='home';
      break;
    }
    runtime.tripAccumulator=0;
    stepCityLife(deps,runtime,dt);
  }
  assert.deepEqual([...states],['enter','work','exit']);
  assert.ok(returned);
  console.log('✓ 市民调度从住宅出门、进入锯齿厂、在岗工作、出厂、回家');
}
function vehicles(grid: Tile[][]) {
  const refs: VehicleSystemRefs = {
    carsRef:ref([]),carIdRef:ref(1),carSpawnTimerRef:ref(1e6),
    busesRef:ref([]),busIdRef:ref(0),busSpawnTimerRef:ref(0),
    emergencyVehiclesRef:ref([]),emergencyVehicleIdRef:ref(0),emergencyDispatchTimerRef:ref(0),
    activeCrimeIncidentsRef:ref(new Map()),crimeSpawnTimerRef:ref(0),
    activeAccidentsRef:ref(new Map()),accidentSpawnTimerRef:ref(0),truckSpawnTimerRef:ref(0),
    pedestriansRef:ref([]),pedestrianIdRef:ref(0),pedestrianSpawnTimerRef:ref(0),
    trafficLightTimerRef:ref(0),trainsRef:ref([]),
  };
  const state:VehicleSystemState={
    worldStateRef:ref({grid,gridSize:size,speed:1}),
    gridVersionRef:ref(1),cachedRoadTileCountRef:ref({count:0,gridVersion:-1}),
    cachedIntersectionMapRef:ref({map:new Map(),gridVersion:-1}),
    state:{services:{police:[]},stats:{population:10}},isMobile:false,
  };
  let api!:ReturnType<typeof useVehicleSystems>;
  function Probe({capture}:{capture:(hooks:typeof api)=>void}){
    capture(useVehicleSystems(refs,state));
    return null;
  }
  renderToStaticMarkup(createElement(Probe,{capture:hooks=>{api=hooks;}}));
  return {refs,state,api};
}
function runTruck(type:BuildingType,destination:BuildingType,flip=false) {
  const grid=street();
  const home={x:3,y:8-getBuildingSize(type).height},dest={x:9,y:9};
  lot(grid,type,home.x,home.y,flip);
  lot(grid,destination,dest.x,dest.y,flip);
  const {refs,state,api}=vehicles(grid);
  const dt=.025;
  state.worldStateRef.current.speed=0;
  api.updateCars(dt);
  assert.equal(refs.carsRef.current.length,0);
  state.worldStateRef.current.speed=1;
  api.updateCars(dt);
  const car=refs.carsRef.current[0],run=car?.freight?.run;
  assert.ok(run?.home.drive,type);
  const curb=destination==='shop_small';
  assert.equal(!run.customer.drive,curb);
  assert.equal(planDelivery(grid,[car],home,dest),undefined,'occupied');
  const stages=new Set<string>();
  const camera=new T.PerspectiveCamera(49,1.52,.01,100);
  const city=createCityLayers();
  city.sync(grid,0);
  const traffic=createActors3D();
  const actor={kind:'car' as const,id:car.id,entity:car};
  let prev=trafficPose(car,grid);
  let largest=0,seen=0;
  for(let i=0;i<8000;i++){
    const pose=trafficPose(car,grid);
    const gap=Math.hypot(pose.x-prev.x,pose.z-prev.z,pose.lift-prev.lift);
    largest=Math.max(largest,gap);
    assert.ok(gap<.045,type+' '+run.stage+' jump '+gap);
    prev=pose;
    if(!stages.has(run.stage)){
      state.worldStateRef.current.speed=0;
      const elapsed:number=run.elapsed;
      api.updateCars(2);
      assert.equal(run.elapsed,elapsed);
      assert.deepEqual(trafficPose(car,grid),pose);
      state.worldStateRef.current.speed=1;
    }
    stages.add(run.stage);
    const stop=currentStop(run),d=stop.drive;
    if(d && !inTraffic(run.stage)){
      const front=(pose.x-d.x)*d.dx+(pose.z-d.z)*d.dz;
      if(Math.abs(front)<.085){
        assert.ok(gateAt(run,stop.x,stop.y)>.99);
        assert.ok(Math.abs(pose.dx*d.dx+pose.dz*d.dz-1)<1e-6);
        if(i%5===0){
          camera.position.set(d.x+d.dx*.92,.28,d.z+d.dz*.92);
          camera.lookAt(d.x,.09,d.z);
          camera.updateMatrixWorld();
          city.updateDetails(camera,false);
          city.updateInteriors(camera,false,[],0,[actor]);
          assert.ok(city.visibleInterior(stop.x,stop.y));
          const doors=city.buildings.getObjectByName('Doors') as T.InstancedMesh;
          assert.ok(doors.count>0);
          const matrix=new T.Matrix4();
          doors.getMatrixAt(0,matrix);
          assert.ok(matrix.elements[13]-matrix.elements[5]/2>d.lift+.115,'shutter clearance');
          const shell=city.buildings.getObjectByName('Detail industrial:'+stop.type+' open');
          assert.ok(shell,stop.type+' open shell');
          traffic.update([actor],grid,undefined,0,null,camera.position,camera,city.visibleInterior);
          assert.equal(traffic.visibleActors.length,1);
          seen++;
        }
      }
      if(run.stage==='unloading' || run.stage==='closing') assert.ok(front<-.14);
    }
    api.updateCars(dt);
    if(!refs.carsRef.current.length) break;
    assert.equal(refs.carsRef.current.length,1);
    assert.equal(refs.carsRef.current[0],car);
  }
  assert.ok(seen>0);
  assert.equal(refs.carsRef.current.length,0);
  assert.deepEqual([...stages],['loading','depart','outbound',...(curb?[]:['dock']),'unloading','leave','returning','park','closing']);
  assert.equal(car.tileX,run.home.curb.x);
  assert.equal(car.tileY,run.home.curb.y);
  assert.equal(gateAt(run,home.x,home.y),0);
  for(const group of [city.terrain,city.roads,city.buildings,traffic.group])disposeGroup(group);
  console.log('✓',type,'→',destination,'→ 原库，同车往返、门净高、暂停，最大帧位移',largest.toFixed(4));
}
{
  const grid=empty();
  for(let x=0;x<size;x++)for(const y of [8,9])grid[y][x].building.type='road';
  for(const x of [3,17])for(let y=4;y<14;y++)grid[y][x].building.type='road';
  lot(grid,'warehouse',6,6);
  lot(grid,'sawtooth_factory',11,10);
  const pair=planDelivery(grid,[],{x:6,y:6},{x:11,y:10});
  assert.ok(pair);
  assert.notDeepEqual(pair.run.back,[...pair.path].reverse());
  const flow=createLaneFlowLookup(grid,size);
  for(const path of [pair.path,pair.run.back]) for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],direction=getDirectionToTile(a.x,a.y,b.x,b.y);
    assert.ok(direction && allowsLaneMove(flow.at(a.x,a.y),direction,flow.at(b.x,b.y)));
  }
  const one=street();
  for(let x=1;x<14;x++)one[8][x].building.type='road_oneway';
  lot(one,'warehouse',10,6);lot(one,'sawtooth_factory',3,6);
  assert.equal(planDelivery(one,[],{x:10,y:6},{x:3,y:6}),undefined);
  console.log('✓ 单行道无返程不发车，双排大道分开寻路并逐段核对车道方向');
}
const saved=Math.random;
try {
  Math.random=()=>.2;
  commute();
  runTruck('warehouse','sawtooth_factory');
  runTruck('freight_depot','chemical_plant',true);
  runTruck('tractor_shed','feed_mill',true);
  runTruck('logistics_center','vehicle_workshop');
  runTruck('warehouse','shop_small');
  {
    const grid=street();
    lot(grid,'warehouse',3,6);
    lot(grid,'sawtooth_factory',9,9);
    const {api,refs}=vehicles(grid);
    api.updateCars(.05);
    const truck=refs.carsRef.current[0];
    const blocker={...truck,id:99,speed:0,freight:undefined,progress:.25};
    refs.carsRef.current.push(blocker);
    for(let i=0;i<180;i++) api.updateCars(.05);
    assert.equal(truck.waitingFor,'traffic');
    assert.equal(truck.freight?.run?.stage,'depart');
    refs.carsRef.current=[truck];
    for(let i=0;i<70;i++) api.updateCars(.05);
    assert.equal(truck.freight?.run?.stage,'outbound');
    console.log('✓ 出库在路缘等候，车道腾空后并入道路');
  }
  for(const removal of ['home','road','dest']){
    const grid=street();
    lot(grid,'warehouse',3,6);
    lot(grid,'sawtooth_factory',9,9);
    const {api,refs}=vehicles(grid);
    api.updateCars(.05);
    assert.equal(refs.carsRef.current.length,1);
    refs.truckSpawnTimerRef.current=1e6;
    if(removal==='road') grid[8][6].building.type='grass';
    else if(removal==='home') grid[6][3].building.type='grass';
    else grid[9][9].building.type='grass';
    for(let i=0;i<600;i++) api.updateCars(.05);
    assert.equal(refs.carsRef.current.length,0,removal+' teardown');
  }
  console.log('✓ 拆除仓库、途中道路或客户后释放车辆与装卸位');
} finally { Math.random=saved; }
