import * as THREE from 'three';
import { designs } from '@/components/game/roam/assetPacks/recreation';
import { actorPose } from '@/components/game/roam/actors3d';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { isPitch } from '@/games/isocity/types/sports';
import { scenario } from './visitors';

const ray=new THREE.Raycaster(), dir=new THREE.Vector3(0,1,0);
const both=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
let rays=0, routes=0;
const issues:string[]=[];
// Keep the sampled walk / swim / lift phases identical across repeat runs.
const random=Math.random;
let seed=12345;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(const d of designs) {
  if(d.type==='park_gate') continue;
  const counts:Record<string,number>={swimming_pool:8,basketball_courts:6,twin_tennis_courts:4,baseball_field_small:1};
  const slots=counts[d.type]??(d.type.includes('stadium')?6:isPitch(d.type)?2:1);
  const {actors,visitors,grid,center}=scenario(d,false,0,slots,true);
  const mesh=new THREE.Mesh(bake(d.draw,{open:true}),both);
  for(let visitor=0;visitor<slots;visitor++) {
    routes++;
    const hits=[];
    for(let i=0;i<=400;i++) {
      visitors[visitor].activityProgress=i/400;
      const pose=actorPose(actors[visitor],grid);
      const play=pose.play!;
      if(play.action==='lift'||play.action==='swim') continue;
      const pos=new THREE.Vector3(pose.x-center,pose.lift+.006,pose.z-center);
      for(const shift of [0,-.196,.196]) {
        ray.set(pos.clone().add(new THREE.Vector3(-pose.dz*shift/20,0,pose.dx*shift/20)),dir);
        ray.near=(play.seated?.63:.54)/20;
        ray.far=(play.seated?1.54:1.84)/20;
        const hit=ray.intersectObject(mesh)[0];
        rays++;
        if(hit) hits.push([i, ...hit.point.toArray().map(n=>Number((n*20).toFixed(2))),play.action]);
      }
    }
    if(hits.length) issues.push(JSON.stringify([d.type,visitor,hits.length,hits[0],hits.at(-1)]));
  }
  mesh.geometry.dispose();
}
Math.random=random;
both.dispose();
console.log({rays,routes,issues});
if(issues.length) process.exitCode=1;
