import * as THREE from 'three';
import type { BuildingType, Tile } from '@/types/game';
import { createPedestrian } from '@/components/game/pedestrianSystem';
import { buildingEntrance } from '@/components/game/entrances';
import { actorPose, createActors3D } from '@/components/game/roam/actors3d';
import { modelFor } from '@/components/game/roam/modelRegistry';
import { shellKind } from '@/components/game/roam/detailBuildings';
import { createDetailGeometry, createDetailMaterial } from '@/components/game/roam/detailGeometry';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';
import { createRoomBatch,drawRoom,drawDoors } from '@/components/game/roam/interiorGeometry';
import { cutRooms } from '@/components/game/roam/cutRooms';
import { designs as parks } from '@/components/game/roam/assetPacks/recreation';
import { flightCabin } from '@/components/game/roam/assetPacks/transport/rooms';
import { roomContents } from '@/components/game/roam/assetPacks/transport/roomScene';
import { designs as streets } from '@/components/game/roam/assetPacks/streets';
import { designs as transit } from '@/components/game/roam/assetPacks/transport';
import { scenario } from './visitors';

const w=648,h=402,gap=12, row=h+56;
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!;
canvas.width=w*3+gap*4; canvas.height=row*4+86;
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(w,h);
type View='room'|'street'|'air'|'play'|'cabin'|'shore';
type Shot=[BuildingType,string,View,number,number,number,number?,boolean?,boolean?];
const shots:Shot[]=[
  ['house_small','住宅入口   /   站立视线','street',2.4,1.64,4.6,1.15],
  ['apartment_high','高层公寓   /   楼层与阳台','air',46,43,69,29],
  ['factory_small','厂房   /   人行入口','street',-3.1,1.64,6,1.8],
  ['house_medium','客厅   /   沙发与茶几','room',-1.64,1.48,2.22,.85],
  ['office_high','办公室   /   屏幕与键盘','room',-.82,1.56,1.78,1,false,true],
  ['corner_bistro','餐厅   /   座椅与餐具','room',.9,1.49,1.8,.87],
  ['primary_school','小学   /   课桌与过道','room',1.72,1.64,2.05,.94],
  ['hospital','门诊   /   候诊区','room',1.8,1.64,1.15,1.04],
  ['office_low','办公楼   /   夜间门厅','street',2.3,1.64,5.6,1.43,true],
  ['waterfall_steps','瀑布   /   台阶与扶手','play',-2.6,2.47,5.35,1],
  ['waterfront_cafe','滨水咖啡   /   户外就座','shore',-1.55,1.62,2.33,.85,false,true],
  ['airport','客舱   /   乘客与过道','cabin',1.45,1.66,-.61,1.04],
];
type Items=Parameters<ReturnType<typeof createActors3D>['roomActors']>[0][number][];
const uses:Shot[]=[
  ['kiosk_photo','拍照亭   /   对准镜头','play',-.29,1.26,2.1,1.06],
  ['kiosk_arcade','街机厅   /   操作摇杆','play',1.42,1.62,1.25,1.1],
  ['kiosk_vr','体验馆   /   座舱与手柄','play',1.14,1.36,1.91,1.03,false,true],
  ['bench_park','公园长椅   /   双人就座','play',1.5,1.55,2.55,.72],
  ['bench_ornate','雕花铁椅   /   扶手与靠背','play',-2.2,1.39,1.56,.81],
  ['waterfront_cafe','滨水咖啡   /   五个独立座位','play',2,3.25,8.4,.64],
  ['water_steps','滨水台阶   /   亲水平台','play',4,2.8,-7,1],
  ['playground_small','小游乐场   /   滑道与护边','play',3.3,1.9,3.8,.89],
  ['playground_large','大游乐场   /   夜间全景','play',14,16,24,1,true],
];
const measurements:Record<string,string>={};
function paint([type,title,view,x,y,z,look=1,dark=false,flip=false]:Shot,index:number){
  const scene=new THREE.Scene(), night={value:dark?1:0};
  scene.background=new THREE.Color(dark?0x192d48:0xd9e7ee);
  const camera=new THREE.PerspectiveCamera(view==='air'?48:55,w/h,.001,80);
  const sun=new THREE.DirectionalLight(dark?0xb1cdf8:0xfff0d7,dark?.64:2.08);
  sun.position.set(-4,6,4);
  scene.add(sun,new THREE.HemisphereLight(dark?0xb1ccfd:0xf2fbff,0xe6cfb5,dark?.89:1.88));
  const city=createActors3D(),items:Items=[];
  const point=new THREE.Vector3();
  const person=createPedestrian(12,2,2,5,5,'home',[{x:5,y:6},{x:5,y:5}],0,'south');
  Object.assign(person,{state:'inside_building',activityDuration:120,activityProgress:.5,visitSlot:0,
    activity:type==='corner_bistro'?'dining':type.includes('office')?'working':'visiting',
    shirtColor:'#bb5234',skinColor:'#c58555',pantsColor:'#233f54',hasBag:false,hasHat:false,hasDog:false});
  function shell(g:THREE.BufferGeometry,a:number,b:number,yaw=0,detail=false){
    g.setAttribute('electric',new THREE.InstancedBufferAttribute(new Float32Array([1]),1));
    const obj=new THREE.InstancedMesh(g,detail?createDetailMaterial(night):createRealisticMaterial(night,view==='air'),1);
    obj.setMatrixAt(0,new THREE.Matrix4().makeRotationY(yaw).setPosition(a,0,b));
    scene.add(obj);
  }
  if(view==='play'){
    const design=[...parks,...streets,...transit].find(d=>d.type===type)!;
    const count=type.startsWith('bench_')?2:type==='waterfront_cafe'?5:1;
    const {grid,actors,visitors,center}=scenario({type,size:design.size},flip,0,count,true);
    for(const [i,p] of visitors.entries()){
      p.activityProgress=type.startsWith('playground')?.445:.46;
      if(type==='playground_small') {
        for(let j=0;j<=500;j++){
          p.activityProgress=j/500;
          const position=actorPose(actors[i],grid);
          if(position.play?.action==='slide' && position.lift*20<1.85) break;
        }
      }
      items.push({pose:actorPose(actors[i],grid),person:p});
    }
    const pose=actorPose(actors[0],grid);
    measurements[type]=pose.play!.action;
    shell(bake(design.draw,{open:true,mirrored:flip}),center,center);
    if(type.startsWith('bench_')||type==='waterfront_cafe'||type==='playground_large') point.set(center,0,center);
    else point.set(pose.x,pose.lift+.006,pose.z);
  }else if(view==='cabin'){
    shell(bake(flightCabin('737')),0,0);
    roomContents({type:'airport',plane:{planeType:'737',passengers:[person]}} as Parameters<typeof roomContents>[0],{} as Parameters<typeof roomContents>[1],[],items);
    const pose=items[0].pose;
    point.set(pose.x,0,pose.z);
  }else{
    const grid=Array.from({length:18},(_,j)=>Array.from({length:18},(_,i)=>({
      x:i,y:j,zone:'none',heightLevel:0,terrainWater:false,building:{type:'grass',level:1,constructionProgress:100,powered:true},
    } as Tile)));
    const b=grid[5][5].building;
    Object.assign(b,{type,level:2,flipped:flip});
    const model=modelFor(b,5,5),kind=shellKind(b,5,5);
    const size=model?.size??1;
    for(let i=0;i<size;i++) grid[5+size][5+i].building.type='road';
    const e=buildingEntrance(grid,5,5);
    const open=view!=='air';
    let g=kind?createDetailGeometry(kind,open,flip):bake(model!.draw,{open,mirrored:flip,lod:open?'near':'far'});
    if(open&&e&&!e.bay&&(!kind||kind==='tower')) g=cutRooms(g,e,kind==='tower');
    shell(g,e?.cx??5,e?.cz??5,e?.yaw,!!kind);
    if(view==='shore') Object.assign(person,{state:'at_recreation',id:13});
    const pose=actorPose({kind:'ped',id:person.id,entity:person},grid);
    if(view==='room'||view==='shore'){
      point.set(pose.x,pose.lift+.006,pose.z);
      items.push({pose,person});
    }else{
      const threshold=e!.threshold;
      point.set(threshold.x,threshold.lift,threshold.z);
      const offset=e!.bay?.walk??0;
      point.x+=offset;
      items.push({person,pose:{x:point.x,z:point.z+.035,lift:point.y-.006,dx:0,dz:-1,slope:0}});
    }
    if(e&&open){
      const site={entrance:pose.interior?.entrance??e,paint:0xe1d6b7,powered:true,proxy:[]};
      const root=new THREE.Group(),batch=createRoomBatch(root,'Room',4096,night);
      batch.clear();batch.at(site);drawRoom(batch.part,site);
      if(!site.entrance.floor) drawDoors(batch.part,e,view==='street'?1:0,0);
      batch.finish();scene.add(root);
    }
    measurements[type]=[kind??model?.id,pose.interior?.activity??pose.play?.action].join(' / ');
  }
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.MeshLambertMaterial({color:0x9bad94}));
  ground.rotation.x=-Math.PI/2;ground.position.set(point.x,-.0003,point.z);scene.add(ground);
  camera.position.copy(point).add(new THREE.Vector3(x,y,z).multiplyScalar(.05));
  camera.lookAt(point.clone().add(new THREE.Vector3(0,look/20,0)));
  city.roomActors(items,camera.position); scene.add(city.group);
  renderer.render(scene,camera);
  const left=gap+index%3*(gap+w),top=82+Math.floor(index/3)*row;
  ctx.drawImage(renderer.domElement,left,top);
  ctx.font='500 21px "PingFang SC", sans-serif';ctx.fillStyle='#153e47';
  ctx.fillText(String(index+1).padStart(2,'0')+'     '+title,left+6,top+h+33);
  scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();o.material.dispose();}});
}
function capture(before=false,amenities=false){
  if(amenities) canvas.height=row*3+86;
  let seed=327;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  ctx.fillStyle='#f0f5f4';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#143d46';ctx.font='600 33px "PingFang SC", sans-serif';
  ctx.fillText('IsoCity    /    '+(before?'开工快照':amenities?'设施使用':'步行复核'),21,52);
  ctx.font='500 21px "PingFang SC", sans-serif';
  ctx.fillText('20 米 / 格      ·      成年市民 1.784 米      ·      站姿眼高 1.64 米',1300,49);
  (amenities?uses:shots).forEach(paint);
  return {url:canvas.toDataURL(),dimensions:measurements};
}
Object.assign(window,{capture});
