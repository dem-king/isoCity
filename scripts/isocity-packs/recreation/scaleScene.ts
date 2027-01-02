import * as THREE from 'three';
import type { Tile } from '@/types/game';
import type { FollowActor } from '@/components/game/follow/targets';
import { createPedestrian } from '@/components/game/pedestrianSystem';
import { actorPose, createActors3D } from '@/components/game/roam/actors3d';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';
import { designs as local } from '@/components/game/roam/neighborhoodModels';
import { designs as street } from '@/components/game/roam/assetPacks/streets';
import { designs as transport } from '@/components/game/roam/assetPacks/transport';

const grid=Array.from({length:6},(_,y)=>Array.from({length:6},(_,x)=>({
  x,y,zone:'none',heightLevel:0,terrainWater:false,building:{type:'road',level:1,constructionProgress:100},
} as Tile)));
const W=1560,H=928, ppm=72,mid=W/2;
const sheet=document.createElement('canvas');
sheet.width=W; sheet.height=H;
const ctx=sheet.getContext('2d')!;
const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setSize(W,288);
const material=createRealisticMaterial({value:0});
const spec:Record<string,number[]>={};
function text(str:string,x:number,y:number,px:number,bold=false,colour='#204549',align:CanvasTextAlign='center'){
  ctx.textAlign=align;
  ctx.font=(bold?'600 ':'400 ')+px+'px "Helvetica Neue", "PingFang SC", sans-serif';
  ctx.fillStyle=colour; ctx.fillText(str,x,y);
}
function label(x:number,y:number,a:string,b:string) {
  text(a,mid+x*ppm,y+38,21,true);
  text(b,mid+x*ppm,y+68,18,false,'#476970');
}
function frame(y:number) {
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-mid/ppm/20,mid/ppm/20,4/20,0,.001,4);
  camera.position.set(0,0,1.3);
  const sun=new THREE.DirectionalLight(0xfff0d7,2.4);
  sun.position.set(-2,4,5);
  scene.add(sun,new THREE.HemisphereLight(0xe6faff,0xedd1bf,1.67));
  ctx.fillStyle='#d5e4e3';
  for(let m=0;m<=3;m++){
    ctx.fillRect(84,y-m*ppm,1412,1.4);
    text(m+' m',64,y-m*ppm+6,16,false,'#628384','right');
  }
  ctx.fillStyle='#487476';
  ctx.fillRect(84,y,1412,2);
  for(let i=-19;i<=19;i++) ctx.fillRect(mid+ppm*i/2,y,1.5,i%2?5:10);
  function visitor(kind:'ped'|'car'|'bus',x:number,lift=0) {
    const traffic=createActors3D();
    const p=createPedestrian(12,2,2,4,2,'home',[{x:2,y:2},{x:3,y:2}],0,'south');
    Object.assign(p,{state:'waiting_transit',direction:'south',progress:0,walkOffset:Math.PI/2,age:1,
      shirtColor:'#cc4d31',skinColor:'#c6835a',pantsColor:'#213d56',hasHat:false,hasBag:false,hasDog:false});
    const actor={kind,id:12,entity:kind==='ped'?p:{id:12,tileX:2,tileY:2,direction:'south',progress:0,
      color:kind==='car'?'#d47738':'#307e88'}} as FollowActor;
    traffic.update([actor],grid,undefined,0,null);
    const pose=actorPose(actor,grid);
    const bounds=new THREE.Box3();
    traffic.group.traverseVisible(obj=>{
      if(!(obj instanceof THREE.InstancedMesh)||obj.geometry.type==='PlaneGeometry') return;
      const pos=obj.geometry.attributes.position;
      const point=new THREE.Vector3(),m=new THREE.Matrix4();
      for(let i=0;i<obj.count;i++) {
        obj.getMatrixAt(i,m);
        for(let j=0;j<pos.count;j++) bounds.expandByPoint(point.fromBufferAttribute(pos,j).applyMatrix4(m));
      }
    });
    const dimensions=bounds.getSize(new THREE.Vector3()).toArray().map(n=>Number((n*20).toFixed(3)));
    spec[kind]=dimensions;
    if(!dimensions.every(n=>n>0) || Math.abs(dimensions[kind==='ped'?1:0]-({car:4.5,bus:12,ped:1.78}[kind]))>.015)
      throw Error(kind+' visible mesh '+dimensions);
    traffic.group.position.set(x/20-pose.x,lift/20-bounds.min.y,.34-pose.z);
    scene.add(traffic.group);
  }
  function object(type:string,x:number,base=0) {
    const design=[...local,...street,...transport].find(d=>d.type===type)!;
    const geo=bake(design.draw,{lod:'near',open:false});
    geo.setAttribute('electric',new THREE.InstancedBufferAttribute(new Float32Array([1]),1));
    const model=new THREE.InstancedMesh(geo,material,1);
    model.setMatrixAt(0,new THREE.Matrix4().makeTranslation(x/20,base/20,0));
    scene.add(model);
  }
  function paint() {
    renderer.render(scene,camera);
    ctx.drawImage(renderer.domElement,0,y-288);
  }
  return {visitor,object,paint};
}
function capture(){
  ctx.fillStyle='#f1f7f6';ctx.fillRect(0,0,W,H);
  text('IsoCity   /   街面尺度实测',82,65,34,true,'#143b40','left');
  text('正投影视图      1 格 = 20 米      横向短刻度 = 0.5 米',1496,62,20,false,'#476970','right');
  const top=frame(371);
  top.visitor('ped',-8.94);
  top.visitor('car',-5.22);
  top.visitor('bus',3.65);
  top.paint();
  label(-8.94,371,'成年市民','身高约 1.78 m');
  label(-5.22,371,'小轿车','车长 4.50 m');
  label(3.65,371,'城市公交','车长 12.00 m');
  const low=frame(765);
  low.object('bench_park',-8.57);
  low.object('parcel_lockers',-4.12,.16);
  low.object('bus_stop',2.4);
  low.visitor('ped',-1.6,.16);
  low.visitor('ped',-.09,.16);
  low.paint();
  label(-8.57,765,'公园长椅','座面 0.47 m');
  label(-4.12,765,'智能快递柜','屏幕中心距地面 1.30 m');
  label(2.4,765,'公交候车亭','座面距站台 0.45 m');
  text('同一比例展示两组场景。人物与车辆取自游戏渲染层，设施采用近景模型。',82,898,17,false,'#607e7d','left');
  return {url:sheet.toDataURL(),dimensions:spec};
}
Object.assign(window,{capture});
