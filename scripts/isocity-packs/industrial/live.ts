// Exercise the actual city compositor on a small in-memory street. The
// preview control UI is intentionally not involved in this verification.
import * as T from 'three';
import type { Tile } from '@/types/game';
import type { Car } from '@/components/game/types';
import type { FollowActor } from '@/components/game/follow/targets';
import { createCityLayers } from '@/components/game/roam/cityLayers';
import { actorPose, createActors3D } from '@/components/game/roam/actors3d';
import { createPedestrian } from '@/components/game/pedestrianSystem';
import { planDelivery } from '@/components/game/roam/assetPacks/industrial/freight';
import { currentStop, seconds, type Stage } from '@/components/game/roam/assetPacks/industrial/motion';

const grid=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x):Tile=>({
  x,y,zone:'none',heightLevel:0,landValue:50,pollution:0,crime:0,traffic:0,hasSubway:false,
  building:{type:y===8?'road':'grass',level:1,population:0,jobs:0,powered:true,watered:true,
    onFire:false,fireProgress:0,age:0,constructionProgress:100,abandoned:false},
})));
const home={x:4,y:6},dest={x:9,y:9};
for(const lot of [home,dest]){
  for(let i=0;i<2;i++) for(let j=0;j<2;j++)grid[lot.y+i][lot.x+j].building.type='empty';
  grid[lot.y][lot.x].building.type=lot===home?'warehouse':'sawtooth_factory';
}
const freight=planDelivery(grid,[],home,dest)!;
const car:Car={tileX:4,tileY:8,progress:0,direction:'south',freight,id:1,speed:.3,
  color:'#2a7b99',laneOffset:4,age:0,maxAge:250};
const scene=new T.Scene(),city=createCityLayers(),traffic=createActors3D();
const renderer=new T.WebGLRenderer({antialias:true});
renderer.setSize(680,384,false);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const camera=new T.PerspectiveCamera(49,680/384,.002,65);
const sun=new T.DirectionalLight(0xffedce,2.4);
sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.normalBias=.001;
sun.shadow.bias=-.0002;
Object.assign(sun.shadow.camera,{left:-1,right:1,top:1,bottom:-1,near:.01,far:12});
sun.shadow.camera.updateProjectionMatrix();
const sky=new T.HemisphereLight(0xfafaf5,0xd4cdc0,1.79);
scene.add(city.terrain,city.roads,city.buildings,traffic.group,sky,sun,sun.target);
scene.background=new T.Color(0xbecccf);
city.sync(grid,0);
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!;
canvas.width=1396;canvas.height=896;
ctx.fillStyle='#f6f5ee';ctx.fillRect(0,0,canvas.width,canvas.height);
const {run}=freight;
const worker=createPedestrian(10,2,7,dest.x,dest.y,'commercial',[run.customer.curb],0,'south');
Object.assign(worker,{journey:{mode:'walk',purpose:'work',leg:'outbound',journeyId:1,walkTo:'dest'},
  activity:'working',shirtColor:'#df802a',pantsColor:'#233a51',hatColor:'#feb638',hasHat:true,hasBag:false,
  age:12,walkOffset:2,activityProgress:.42,activityDuration:110});
function capture(i:number,title:string,stage:Stage,t:number,side:number,height:number,dist:number,look:number){
  run.stage=stage;
  const site=currentStop(run),d=site.drive!;
  run.elapsed=seconds(stage,d)*t;
  car.tileX=site.curb.x;car.tileY=site.curb.y;
  freight.pathIndex=site===run.home?0:freight.path.length-1;
  camera.position.set(d.x+side*d.dz,height,d.z+dist*d.dz);
  camera.lookAt(d.x,.09,d.z+look*d.dz);
  camera.updateMatrixWorld();
  const actors: FollowActor[]=[{kind:'car',entity:car,id:1}];
  const visitors=[];
  if(site===run.customer){
    const actor={kind:'ped' as const,entity:worker,id:worker.id};
    worker.state=i===1?'entering_building':'inside_building';
    worker.buildingEntryProgress=.84;
    actors.push(actor);
    visitors.push(actorPose(actor,grid).interior!);
  }
  sun.position.set(d.x-2,4,d.z+d.dz*3);
  sun.target.position.set(d.x,0,d.z);
  const dark=i===3?.89:0;
  sky.intensity=dark?.77:1.75;
  sun.intensity=dark?.54:2.43;
  sky.color.set(dark?0xadc4ee:0xfffdfa);
  city.relight(dark);
  city.updateDetails(camera,false);
  city.updateInteriors(camera,false,visitors,dark,actors);
  traffic.update(actors,grid,undefined,dark,null,camera.position,camera,city.visibleInterior);
  if(!city.visibleInterior(site.x,site.y))throw Error('Missing active room');
  renderer.render(scene,camera);
  const x=12+(i%2)*692,y=12+Math.floor(i/2)*442;
  ctx.drawImage(renderer.domElement,x,y);
  ctx.fillStyle='#17453c';ctx.font='600 20px system-ui';ctx.fillText(title,x+6,y+418);
}
capture(0,'仓库　/　出库','depart',.37,.31,.23,1.05,.24);
capture(1,'锯齿厂　/　人车分道','dock',.68,.23,.147,.66,.07);
capture(2,'厂内　/　尾板卸货与工人核货','unloading',.64,.26,.142,-.92,-.52);
capture(3,'夜间　/　倒车返仓','park',.71,-.115,.146,.49,.05);
if(renderer.getContext().isContextLost())throw Error('Context lost');
document.body.textContent=canvas.toDataURL('image/webp',.94);
