import * as THREE from 'three';
import { bounds,plane,train,vessel } from './fleet';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';
import { modelFor } from '@/components/game/roam/modelRegistry';
import type { Building,BuildingType } from '@/types/game';

const w=832,h=376;
const c=document.createElement('canvas'),ctx=c.getContext('2d')!;
c.width=1736;c.height=1544;
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(w,h);
const night={value:0},mat=createRealisticMaterial(night);
const scene=new THREE.Scene();
const sky=new THREE.HemisphereLight(0xefedfb,0xd1b7a3,1.66);
const sun=new THREE.DirectionalLight(0xffefd4,2.52);
sun.position.set(-4,7,3);
scene.add(sky,sun);
function draw(str:string,x:number,y:number,px:number,bold=false,colour='#103835'){
  ctx.font=(bold?'600 ':'400 ')+px+'px "Helvetica Neue", "PingFang SC", sans-serif';
  ctx.fillStyle=colour;ctx.fillText(str,x,y);
}
function position(group:THREE.Object3D,x:number,z:number,floor:number,angle=0) {
  group.rotation.y=angle;
  const b=bounds(group),p=b.getCenter(new THREE.Vector3());
  group.position.set(x/20-p.x,floor/20-b.min.y,z/20-p.z);
  scene.add(group);
}
function panel(i:number,type:BuildingType,title:string,note:string,span:number,angle:number,el:number,
  focus=[0,0,0],dark=false) {
  night.value=dark?1:0;sky.intensity=dark?1.11:1.75;sun.intensity=dark?.59:2.55;
  scene.background=new THREE.Color(dark?0x182634:type==='container_port'?0x508996:0xd9e4e1);
  const x=24+(i%2)*(w+24),y=106+Math.floor(i/2)*466;
  const model=modelFor({type,level:1,constructionProgress:100} as Building,0,0)!;
  const mesh=new THREE.Mesh(bake(model.draw,{open:false}),mat);
  mesh.geometry.setAttribute('electric',new THREE.BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count).fill(1),1));
  scene.add(mesh);
  if(type==='container_port') position(vessel(),0,-110.1,-6.3);
  if(type==='airport'){
    position(plane('777'),-70,92,.18,Math.PI/2);
    position(plane('737'),70,107,.18,Math.PI/2);
    position(plane('a380'),153,90,.18,Math.PI/2);
  }
  if(type==='grand_rail_terminal'){
    position(train('high_speed',8),0,11.9,.2);
    position(train('high_speed',6),0,-11.9,.2,Math.PI);
  }
  const v=span/40;
  const cam=new THREE.OrthographicCamera(-v,v,v*h/w,-v*h/w,.01,360);
  const center=new THREE.Vector3(...focus).multiplyScalar(.05);
  cam.position.set(Math.sin(angle)*Math.cos(el),Math.sin(el),Math.cos(angle)*Math.cos(el));
  cam.position.multiplyScalar(133).add(center);
  cam.lookAt(center);cam.updateProjectionMatrix();
  renderer.render(scene,cam);
  ctx.drawImage(renderer.domElement,x,y);
  const scale=span>320?50:20,bar=w*scale/span;
  ctx.fillStyle='#153c42db';ctx.fillRect(x+16,y+h-47,bar+80,31);
  ctx.fillStyle='#fff';ctx.fillRect(x+26,y+h-32,bar,2);
  for(const a of [0,bar]) ctx.fillRect(x+26+a,y+h-37,2,12);
  draw(scale+' m',x+bar+38,y+h-26,15,true,'#ffffff');
  draw(title,x,y+h+35,24,true);
  draw(note,x,y+h+64,19,false,'#456764');
  for(const obj of [...scene.children]) if(obj!==sun && obj!==sky){
    obj.removeFromParent();
    obj.traverse(n=>{
      if(n instanceof THREE.Mesh) n.geometry.dispose();
      if(n instanceof THREE.InstancedMesh)n.dispose();
    });
  }
}
function capture(yards=false){
  ctx.fillStyle='#f1f5f2';ctx.fillRect(0,0,c.width,c.height);
  draw(yards?'IsoCity   /   院落、设施与厂区':'IsoCity   /   大型场地与交通工具',24,52,34,true);
  draw('1 格 = 20 米      各视图采用独立比例尺      画面由游戏网格直接渲染',25,83,19,false,'#466762');
  if(yards){
    panel(0,'prison','城市监狱 · 监舍与活动院','100 × 100 米。保留中央接待楼，增设三层监舍和四角岗楼。',193,.4,.51,[0,3,0]);
    panel(1,'army_barracks','军营 · 宿舍与集结场','100 × 100 米。两侧车库之间的通道通往主楼。',194,-.4,.53,[0,3,0]);
    panel(2,'tank_factory','车辆工厂 · 装配车间与试车道','160 × 160 米。四座长 42 米的车间围绕原有厂房。',295,.37,.49,[0,6,0]);
    panel(3,'nuclear_plant','核电站 · 双机组','360 × 360 米。安全壳直径 45 米，冷却塔高 124 米。',680,-.35,.32,[0,43,0]);
    panel(4,'military_airport','军用机场 · 停机坪','图为机库与停机坪。跑道长 2,400 米、宽 45 米。',225,3.24,.72,[0,2,99]);
    panel(5,'high_school','高中 · 运动场与教学楼','160 × 160 米。200 米训练环道与五人制足球场共用场地。',295,-.38,.49,[0,4,0]);
  }else{
  panel(0,'airport','民航机场 · 机坪','主跑道长 3,000 米。图中为航站楼、廊桥与三个机位。',439,.16,.79,[0,4,125]);
  panel(1,'grand_rail_terminal','高铁站 · 站台与列车','站场长 240 米，八节动车组含车钩长 203.5 米。',270,-.32,.56);
  panel(2,'container_port','集装箱港 · 岸桥与堆场','场地 200 × 200 米，支线集装箱船长 118 米、宽 18.8 米。',388,2.53,.5,[0,13,-8]);
  panel(3,'university','大学 · 教学楼与运动区','场地 200 × 200 米，含 200 米训练环道与五人制足球场。',355,-.48,.56);
  panel(4,'go_kart_track','卡丁车 · 维修区与赛道','场地 120 × 120 米，车道净宽 7.56 米。',215,.36,.61);
  panel(5,'amusement_park','游乐园 · 夜场','场地 200 × 200 米，过山车站台、摩天轮和旋转木马使用独立分区。',350,-.36,.55,[0,2,0],true);
  }
  renderer.dispose();
  return {url:c.toDataURL(),dimensions:'1736 × 1544'};
}
Object.assign(window,{capture});
