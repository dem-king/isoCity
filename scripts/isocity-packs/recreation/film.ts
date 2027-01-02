import * as THREE from 'three';
import { createCityLayers } from '@/components/game/roam/cityLayers';
import { actorPose, createActors3D } from '@/components/game/roam/actors3d';
import { household } from './journey';

const {grid,tick}=household();
const W=864,H=486;
const output=document.createElement('canvas');
output.width=W;output.height=H;
const ctx=output.getContext('2d')!;
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(W,H);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xcfe3ed);
scene.fog=new THREE.Fog(0xcfe3ed,4.2,12);
const key=new THREE.DirectionalLight(0xffeed9,2.1);
key.position.set(8,7,9);
key.target.position.set(5,0,5);
const sky=new THREE.HemisphereLight(0xfcfbff,0xd3c5a6,1.77);
const city=createCityLayers(),traffic=createActors3D();
const camera=new THREE.PerspectiveCamera(47,W/H,.002,26);
const target=new THREE.Vector3();
for(const row of grid) for(const tile of row) {
  if(tile.building.type==='empty' && (tile.y<4 || tile.x>7 || tile.y>8)) {
    tile.building.type='grass';
    tile.zone='residential';
  }
}
for(const [x,y] of [[1,6],[2,6],[8,6],[10,6],[4,3],[6,3],[3,4],[9,4]]) {
  grid[y][x].building.type='house_small';
  grid[y][x].building.population=0;
}
for(const [x,y] of [[1,5],[2,4],[7,4],[4,5],[7,6],[9,6],[11,6]]) grid[y][x].building.type='tree';
city.sync(grid,0);
scene.add(key,key.target,sky,city.buildings,city.roads,city.terrain,traffic.group);
function capture() {
  let actor=tick();
  for(let i=1;i<5 && actor;i++) actor=tick();
  if(!actor || actor.kind!=='ped') return null;
  const p=actor.entity,pose=actorPose(actor,grid);
  const progress=p.activityProgress;
  const action=pose.play?.action;
  const ride=action==='ride';
  const route=action==='walk';
  const back=p.returningHome || (route && progress>.5);
  const label=ride?'乘坐摩天轮':back?(route?'下车离场':'步行回家'):route?'进场登舱':'离家出发';
  target.set(pose.x,pose.lift+.065,pose.z);
  const boarding=route && progress>.17 && progress<.83;
  if(ride && progress>.35 && progress<.59) {
    camera.position.set(5.58,1.04,8.36);
    target.set(5.5,.9,5.5);
  } else if(ride && progress>.59) {
    camera.position.copy(target).add(new THREE.Vector3(.012,.008,.087));
  } else if(ride) {
    camera.position.copy(target).add(new THREE.Vector3(.235,.069,.48));
  } else if(boarding) {
    camera.position.copy(target).add(new THREE.Vector3(.121,.07,.17));
  } else {
    camera.position.copy(target).add(new THREE.Vector3(.195,.126,.31));
  }
  camera.lookAt(target);
  camera.updateMatrixWorld();
  city.updateDetails(camera,false);
  const interior=pose.interior;
  city.updateInteriors(camera,false,interior?[interior]:[],0,[actor],()=>1);
  const riders=city.updateRides([actor]);
  traffic.update([actor],grid,undefined,0,null,camera.position,camera,city.visibleInterior,undefined,riders);
  renderer.render(scene,camera);
  if(renderer.getContext().getError()) throw Error('Rendering failed');
  ctx.drawImage(renderer.domElement,0,0);
  ctx.fillStyle='rgba(16,39,42,.87)';
  ctx.beginPath();ctx.roundRect(21,H-65,240,45,9);ctx.fill();
  ctx.fillStyle='#ffcb53';ctx.beginPath();ctx.arc(41,H-43,4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff';ctx.font='600 17px system-ui';ctx.fillText(label,56,H-37);
  ctx.fillStyle='#c2dfdb';ctx.font='14px system-ui';ctx.fillText('同一市民  ·  6×',146,H-37);
  return output.toDataURL('image/jpeg',.965);
}
Object.assign(window,{capture});
