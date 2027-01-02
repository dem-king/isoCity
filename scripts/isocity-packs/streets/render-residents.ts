import * as THREE from 'three';
import { SKU } from '@/games/isocity/inventory';
import { createActors3D } from '@/components/game/roam/actors3d';
import { modelFor, modelYaw } from '@/components/game/roam/modelRegistry';
import { counterStatus, counterVisit } from '@/components/game/roam/assetPacks/streets/residents';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';
import { actor, fixedRandom, town, x, y } from './resident-town';
import { terrace } from './square';

// Replay a seeded CityLife day from the same home. No scripted extras, poses,
// customer ids or purchases. Only the lights, framing and backdrop are staged.
function replay(frame:number) {
  return fixedRandom(()=>{
    const t=town('food_coffee');
    for(let i=0;i<=frame;i++) t.frame(.1,1,true);
    return t;
  });
}
function render(){
  const w=780,h=416,band=54,pad=14;
  const canvas=document.createElement('canvas');
  canvas.width=w*2+pad*3;canvas.height=3*(h+band+pad)+pad;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#13292a';ctx.fillRect(0,0,canvas.width,canvas.height);
  const scene=new THREE.Scene(),renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(w,h);
  renderer.shadowMap.enabled=true;
  const cam=new THREE.PerspectiveCamera(36,w/h,.0007,4);
  const sky=new THREE.HemisphereLight(0xfffaf3,0xe6d7ce,1.93);
  const sun=new THREE.DirectionalLight(0xffedcd,2.38);
  sun.position.set(x+.16,.32,y+.18);
  sun.target.position.set(x,0,y);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-.23,right:.23,bottom:-.23,top:.23,near:.001,far:1});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.00025;
  sun.shadow.bias=-.00004;
  sun.shadow.mapSize.set(1024,1024);
  scene.fog=new THREE.Fog(0xe4f0e9,.35,1.4);
  const dusk={value:0},mat=createRealisticMaterial(dusk);
  const t=replay(0);
  const stall=modelFor(t.building,x,y)!;
  const cart=new THREE.Mesh(bake(stall.draw),mat);
  cart.position.set(x,0,y);cart.rotation.y=modelYaw(t.grid,x,y,1,1);
  const square=new THREE.Mesh(bake(k=>{
    k.box(0,-.041,0,94,.082,94,0xb7af9f,'pave');
    terrace(k);
    for(const dir of [1,-1]){
      const facade=modelFor({...t.building,type:dir===1?'kiosk_souvenir':'kiosk_camera'},x,y)!;
      k.at(4.05*dir,0,-8,0,()=>facade.draw(k));
      k.at(4.05*dir,0,10,Math.PI,()=>facade.draw(k));
      k.at(10*dir,0,0,-dir*Math.PI/2,()=>facade.draw(k));
    }
  }),mat);
  square.position.set(x,0,y);
  cart.castShadow=cart.receiveShadow=square.castShadow=square.receiveShadow=true;
  const actors=createActors3D();
  scene.add(cart,square,sky,sun,sun.target,actors.group);
  const frames=[
    [517,3.98,2.21,3.48,.3,1,.65],
    [597,-1.23,1.5,-1.28,-.228,1.25,-.28],
    [636,1.32,2.13,.37,.48,1.17,.23],
    [653,1.82,1.55,.29,.26,1.11,.07],
    [669,2.91,1.65,-.79,.38,1.12,.6],
    [679,1.38,1.79,4.87,-.57,.96,2.06],
  ];
  for(const [i,[at,a,b,c,u,v,r]] of frames.entries()) {
    const sample=replay(at),people=sample.deps.pedestriansRef.current;
    const person=people.find(p=>p.id===1);
    if(!person || !counterStatus(person)?.startsWith(['排队','等待','正在付款','取餐','已取餐','离开'][i])) {
      throw Error('Unexpected resident state at '+at+' '+(person && counterStatus(person)));
    }
    cam.position.set(x+a/20,b/20,y+c/20);
    cam.lookAt(x+u/20,v/20,y+r/20);cam.updateMatrixWorld();
    actors.update(people.map(actor),sample.grid,undefined,0,null,cam.position,cam);
    for(const part of actors.group.children) {
      if((part as THREE.Mesh).geometry.type!=='PlaneGeometry') part.castShadow=true;
    }
    scene.background=new THREE.Color(0xe4f0e9);
    renderer.render(scene,cam);
    const left=pad+i%2*(w+pad),top=pad+Math.floor(i/2)*(h+band+pad);
    ctx.drawImage(renderer.domElement,left,top,w,h);
    ctx.fillStyle='#e5c193';ctx.font='bold 22px system-ui';
    const name='居民 '+person.journey?.journeyId+'   ·   '+(counterStatus(person)??'步行返家');
    ctx.fillText(name,left+8,top+h+35);
    const receipt=person.receipt;
    ctx.fillStyle='#d5ece4';ctx.font='20px system-ui';ctx.textAlign='right';
    const info=receipt?'已购'+SKU[receipt.sku].name+'   $'+receipt.price:
      people.some(p=>p.state==='inside_building' && counterVisit(p)?.employee)?'店员在岗':'';
    ctx.fillText(info+'    /    本摊已售 '+sample.stock().sold+' 件',left+w-6,top+h+35);
    ctx.textAlign='left';
  }
  document.body.textContent='CAPTURE'+canvas.toDataURL('image/webp',.94)+'END';
}
try {render();} catch(e) { document.body.textContent=String(e)+' '+(e as Error).stack; }
