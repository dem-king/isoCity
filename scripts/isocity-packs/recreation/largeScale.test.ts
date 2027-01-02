import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Building, BuildingType, Tile } from '@/types/game';
import { createRoads } from '@/components/game/roam/landscape';
import { modelFor } from '@/components/game/roam/modelRegistry';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { ridePose } from '@/components/game/roam/assetPacks/recreation/tracks';

let checks=0;
function close(value:number,expected:number,tolerance=.001) {
  assert.ok(Math.abs(value-expected)<tolerance,value+' expected '+expected);
  checks++;
}
function model(type:BuildingType) {
  const d=modelFor({type,level:1,constructionProgress:100} as Building,0,0)!;
  const g=bake(d.draw,{open:true});
  const p=g.attributes.position;
  const vertices=Array.from({length:p.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(p,i).multiplyScalar(20));
  g.dispose();
  return vertices;
}
function has(vertices:THREE.Vector3[],x:number,y:number,z:number){
  assert.ok(vertices.some(v=>Math.abs(v.x-x)<.001 && Math.abs(v.y-y)<.001 && Math.abs(v.z-z)<.001),
    'missing '+[x,y,z]);
  checks++;
}

// Check all runway corners on the upper surface and both parallel taxiways.
for(const military of [false,true]) {
  const points=model(military?'military_airport':'airport');
  const z=military?-70:-90,taxi=military?16:45;
  for(const s of [-1,1]) for(const t of [-1,1]) {
    has(points,s*(military?1200:1500),.18,z+t*(military?22.5:30));
    has(points,s*(military?1155:1455),.18,taxi+t*13);
  }
}
for(const wharf of [false,true]) {
  const points=model(wharf?'cargo_wharf':'container_port');
  for(const [z,length] of [[wharf?45:85,12.192],[wharf?28:68,6.058]]) {
    for(const s of [-1,1]) for(const t of [-1,1]) for(const h of [0,2.591])
      has(points,17+s*1.219,h+.6,z+t*length/2);
  }
}
for(const express of [false,true]) {
  const points=model(express?'grand_rail_terminal':'rail_station');
  const top=express?.2005:.1955;
  for(const end of [-1,1]) for(const z of [-11.9,-8.1,8.1,11.9]) for(const s of [-1,1]) {
    has(points,end*(express?120:100),top,z+s*1.435/2);
  }
  for(const axis of ['ns','ew'] as const) {
    const grid=Array.from({length:17},(_,y)=>Array.from({length:17},(_,x)=>({
      x,y,building:{type:'grass'},heightLevel:0,
      elevated:(axis==='ns'?y:x)===8?{type:x===8&&y===8?'station':'rail',railGrade:express?'high_speed':undefined,axis}:undefined,
    } as Tile)));
    const scene=createRoads(grid,0),ray=new THREE.Raycaster();
    scene.updateMatrixWorld(true);
    function hit(u:number,v:number,h:number) {
      ray.set(new THREE.Vector3(8+(axis==='ns'?u:v)/20,.5,8+(axis==='ns'?v:u)/20),new THREE.Vector3(0,-1,0));
      const height=ray.intersectObjects(scene.children)[0]?.point.y;
      close(height*20,h);
    }
    for(const s of [-1,1]) for(const side of [-1,1]){
      const end=express?120:100;
      hit(s*(end-.12),side*5,7.94);
      hit(s*(end+.12),side*4.08,7.2);
      for(const rail of [.7525,-.7525])hit(s*28,side*1.9+rail,7.3705);
    }
    scene.traverse(n=>{if(n instanceof THREE.Mesh)n.geometry.dispose();});
  }
}

// Take the lane width from the painted line edges on each of the seven campuses.
for(const [type,centre,r] of [
  ['school',-35,8],['primary_school',-35,8],['middle_school',-40,8],
  ['high_school',-55,16],['vocational_school',-50,8],['international_school',-50,8],['university',-65,16]
] as const) {
  const vertices=model(type).filter(v=>Math.abs(v.y-.17)<.00001);
  const target=r===8?100:200;
  const half=(target-2*Math.PI*(r+.3))/4;
  for(let i=0;i<=(r===8?3:4);i++) for(const s of [-1,1]){
    const a=vertices.filter(v=>Math.abs(v.z+half)<.02 && Math.abs(v.x-centre-s*(r+1.22*i))<.055);
    const b=new THREE.Box3().setFromPoints(a);
    close((b.min.x+b.max.x)/2,centre+s*(r+1.22*i));
  }
}
const routeMetres:Record<string,number>={};
for(const type of ['go_kart_track','roller_coaster_small','amusement_park','log_flume','river_rapids']){
  let prev=ridePose(type,0),length=0;
  for(let i=1;i<=2000;i++){
    const p=ridePose(type,i/2000),d=Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z);
    assert.ok(d>0 && d<2,type+' skipped '+d);
    length+=d;
    prev=p;
  }
  assert.ok(length>140);
  routeMetres[type]=Number(length.toFixed(1));
}
console.log({checks,routeMetres});
