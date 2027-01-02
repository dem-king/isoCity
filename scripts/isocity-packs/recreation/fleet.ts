import * as THREE from 'three';
import type { Tile } from '@/types/game';
import type { Barge,Airplane,PlaneType,TrainType,Train,Seaplane } from '@/components/game/types';
import { airframes,aircraftPixel,positionFlight } from '@/components/game/flightScale';
import { createAirWater3D } from '@/components/game/roam/airWater3d';
import { createActors3D } from '@/components/game/roam/actors3d';
import { spacing } from '@/components/game/rollingStock';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { subwayCar,doorLeaf } from '@/components/game/roam/assetPacks/transport/rooms';

const grid=Array.from({length:176},(_,y)=>Array.from({length:176},(_,x)=>({
  x,y,zone:'none',heightLevel:0,terrainWater:false,building:{type:'grass',level:1,constructionProgress:100},
} as Tile)));
grid[2][2].building.type='airport';
export function bounds(group:THREE.Object3D) {
  const box=new THREE.Box3();
  const point=new THREE.Vector3(),m=new THREE.Matrix4();
  group.updateMatrixWorld(true);
  group.traverseVisible(obj=>{
    if(!(obj instanceof THREE.Mesh)||obj.geometry.type==='PlaneGeometry') return;
    const pos=obj.geometry.attributes.position;
    for(let i=0;i<(obj instanceof THREE.InstancedMesh?obj.count:1);i++){
      m.identity();
      if(obj instanceof THREE.InstancedMesh) obj.getMatrixAt(i,m);
      m.premultiply(obj.matrixWorld);
      for(let j=0;j<pos.count;j++) box.expandByPoint(point.fromBufferAttribute(pos,j).applyMatrix4(m));
    }
  });
  return box;
}
export function measures(group:THREE.Object3D) {
  const b=bounds(group);
  return b.getSize(new THREE.Vector3()).toArray().map(n=>Number((n*20).toFixed(3)));
}
export function plane(type:PlaneType) {
  const fleet=createAirWater3D();
  const a={airportX:2,airportY:2,altitude:0,color:'#2868aa',planeType:type,departure:true,elapsed:166} as Airplane;
  positionFlight(a,0);
  const from=aircraftPixel(48,12),to=aircraftPixel(49,12);
  const s={...from,color:a.color,altitude:0,angle:Math.atan2(to.y-from.y,to.x-from.x)} as Seaplane;
  const sea=type==='seaplane';
  fleet.update({airplanesRef:{current:sea?[]:[a]},helicoptersRef:{current:[]},seaplanesRef:{current:sea?[s]:[]},
    boatsRef:{current:[]},bargesRef:{current:[]}},grid);
  return fleet.group;
}
export function vessel(large=true) {
  const pos=aircraftPixel(48,12),to=aircraftPixel(49,12);
  const a={...pos,angle:Math.atan2(to.y-pos.y,to.x-pos.x),color:'#244763',cargoType:0,
    berth:large?{x:48,y:12,dx:0,dy:1,reach:12}:undefined} as Barge;
  const fleet=createAirWater3D();
  fleet.update({airplanesRef:{current:[]},helicoptersRef:{current:[]},seaplanesRef:{current:[]},
    boatsRef:{current:[]},bargesRef:{current:[a]}},grid);
  return fleet.group;
}
export function train(type:TrainType,count=1) {
  const group=new THREE.Group();
  if(type==='metro'){
    const paint=new THREE.MeshLambertMaterial({vertexColors:true});
    group.add(new THREE.Mesh(bake(subwayCar),paint));
    for(const side of [-1,1]){
      const doors=new THREE.Mesh(bake(doorLeaf),paint);
      doors.position.x=side*.37/20;
      group.add(doors);
    }
    return group;
  }
  const traffic=createActors3D();
  const carriages=Array.from({length:count},(_,i)=>{
    const x=45-i*spacing(type);
    return {type:type==='high_speed'?(i===0||i===count-1?'emu_nose':i===1?'emu_pantograph':'emu_coach'):
      type==='freight'?'freight_box':'passenger',tileX:Math.floor(x),tileY:40,progress:x%1,direction:'south',color:'#2d7f8e'};
  });
  const actor={kind:'train' as const,id:8,entity:{id:8,type,carriages} as Train};
  traffic.update([actor],grid,undefined,0,null);
  return traffic.group;
}
export const variants=Object.keys(airframes) as PlaneType[];
