import assert from 'node:assert/strict';
import * as THREE from 'three';
import { designs } from '@/components/game/roam/assetPacks/recreation';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { isPitch } from '@/games/isocity/types/sports';

// Measure actual vertices and ray hits, without importing builder constants.
// Coordinates here are metres, including the 0.16 m pitch surface.
const material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
let checks=0, models=0;
for(const d of designs) {
  if(!isPitch(d.type) && d.type!=='twin_tennis_courts') continue;
  const g=bake(d.draw,{open:true});
  const m=new THREE.Mesh(g,material);
  m.scale.setScalar(20);
  m.updateMatrixWorld();
  const pos=g.attributes.position;
  const points=Array.from({length:pos.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(pos,i).multiplyScalar(20));
  const white=points.filter(p=>Math.abs(p.y-.177)<.00001);
  function close(what:string,a:number,b:number,tolerance=.001) {
    assert.ok(Math.abs(a-b)<tolerance,d.type+' '+what+' measured '+a+' expected '+b);
    checks++;
  }
  function ray(x:number,y:number,z:number,dx:number,dy:number,dz:number) {
    const hit=new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(dx,dy,dz)).intersectObject(m)[0];
    assert.ok(hit,d.type+' no hit at '+[x,y,z]);
    return hit.distance;
  }
  function bounds(u:number,v:number,w:number,l:number,inside:boolean,thickness:number) {
    for(const a of [-1,1]) for(const b of [-1,1]) {
      // The long side stripe covers the corners. The short stripe abuts it.
      const offset=inside?0:thickness;
      const x=u+a*(w/2-offset),z=v+b*(l/2-offset);
      assert.ok(white.some(p=>Math.abs(p.x-x)<.00001&&Math.abs(p.z-z)<.00001),d.type+' marking '+[x,z]);
      checks++;
    }
  }
  switch(d.type) {
    case 'basketball_courts':
      for(const x of [-9.5,9.5]) {
        bounds(x,0,15,28,true,.05);
        for(const z of [-12.425,12.425]) {
          const ring=points.filter(p=>Math.abs(p.y-3.2)<.024&&Math.abs(p.x-x)<.26&&Math.abs(p.z-z)<.26);
          const box=new THREE.Box3().setFromPoints(ring);
          close('rim axis X',box.getCenter(new THREE.Vector3()).x,x);
          close('rim axis Z',box.getCenter(new THREE.Vector3()).z,z);
          close('rim height',box.max.y-.16,3.05,.003);
          close('rim opening',ray(x,3.2,z,1,0,0)+ray(x,3.2,z,-1,0,0),.455,.01);
        }
      }
      break;
    case 'tennis': case 'clay_tennis_court': case 'twin_tennis_courts':
      for(const x of d.type==='twin_tennis_courts'?[-9,9]:[0]) {
        bounds(x,0,10.97,23.77,false,.05);
        close('net centre',3-ray(x,3,0,0,-1,0)-.168,.914);
      }
      break;
    case 'soccer_field_small': case 'central_sports_park': case 'stadium': case 'modern_football_stadium': {
      const full=d.size===6,across=d.type!=='soccer_field_small';
      const [x,z]=d.type==='central_sports_park'?[-8,-15]:[0,0];
      const [w,l]=full?[68,105]:[18,36];
      bounds(x,z,across?l:w,across?w:l,false,.11);
      for(const s of [-1,1]) {
        const a=x+(across?s*l/2:0),b=z+(across?0:s*l/2);
        close('goal width',ray(a,1,b,across?0:1,0,across?1:0)+ray(a,1,b,across?0:-1,0,across?-1:0),full?7.32:3);
        close('goal height',ray(a,.5,b,0,1,0)+.34,full?2.44:2);
      }
      break;
    }
    case 'football_field':
      bounds(0,0,48.768,109.728,true,.11);
      close('crossbar',ray(1,.5,54.864,0,1,0)+.34,3.048,.01);
      break;
    case 'swimming_pool': {
      const water=new THREE.Box3().setFromPoints(points.filter(p=>Math.abs(p.y-.18)<.00001 && Math.abs(p.x)<=10.01 && Math.abs(p.z)<=12.51));
      close('pool length',water.max.z-water.min.z,25);
      close('pool width',water.max.x-water.min.x,20);
      for(let i=1;i<8;i++) close('lane divider',ray(i*2.5-10,1,2,0,-1,0),.753,.02);
      break;
    }
    case 'baseball_stadium': case 'baseball_field_small': {
      const bags=points.filter(p=>Math.abs(p.y-.2345)<.00001);
      const box=new THREE.Box3().setFromPoints(bags);
      const length=d.size===6?27.432:18.288;
      close('base distance X',box.max.x-box.min.x-.457,length);
      close('base distance Z',box.max.z-box.min.z-.457,length);
      break;
    }
    default: throw Error('missing measurement');
  }
  if(d.type.includes('stadium')) {
    const baseball=d.type==='baseball_stadium';
    // Sample above the highest occupied tread on each side of the main aisle.
    for(const s of [-1,1]) for(const x of [3.2,12.1,24.4,32.1,48.3]) {
      const clear=ray(s*x,(baseball?2.65:5.37)+1,baseball?55.79:53.99,0,1,0)+1;
      assert.ok(clear>=2.6,d.type+' short headroom '+clear);
      checks++;
    }
  }
  g.dispose();
  models++;
}
material.dispose();
assert.equal(models,12);
console.log({models,checks});
