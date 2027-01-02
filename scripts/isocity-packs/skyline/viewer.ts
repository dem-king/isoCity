import * as T from 'three';
import { expected } from './expected';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { designs } from '@/components/game/roam/assetPacks/skyline';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';

const order:readonly string[]=expected;
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:proof,alpha:true});
const canvas=renderer.domElement;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(29,1,.005,120);
const sun=new T.DirectionalLight(0xffefd7,2.4),sky=new T.HemisphereLight(0xe4f3ff,0xe7d7c6,1.88);
const rim=new T.DirectionalLight(0xe1f6ff,1.23);
const ground=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({opacity:.16}));
ground.rotation.x=-Math.PI/2;
ground.receiveShadow=true;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true;
const shadowSize=proof||innerWidth>780?1536:768;
sun.shadow.mapSize.set(shadowSize,shadowSize);
sun.shadow.normalBias=.0022;
sun.shadow.bias=-.00013;
sun.position.set(-5,9,5.4);
rim.position.set(1,2,-4);
scene.add(ground,sun,sky,rim);
const dusk={value:0};
const materials=[createRealisticMaterial(dusk),createRealisticMaterial(dusk,true)];
const controls=new OrbitControls(camera,canvas);
controls.minDistance=.075;
controls.maxPolarAngle=Math.PI/2-.003;
let current:T.Mesh, index=0, far=false, mirrored=false, open=false;
const get=(id:string)=>document.getElementById(id)!;
const views=['正面','背面','街景','顶视'];
const draw=()=>renderer.render(scene,camera);
function model(i:number) {
  index=i;
  const d=designs[i];
  if(current) {
    scene.remove(current);
    current.geometry.dispose();
  }
  const geo=bake(d.draw,{lod:far?'far':'near',open,mirrored});
  current=new T.Mesh(geo,materials[Number(far)]);
  current.castShadow=current.receiveShadow=true;
  const extent=Math.max(d.size*.94,geo.boundingBox!.max.y*.73);
  Object.assign(sun.shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent,near:.1,far:22});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(current);
  get('caption').textContent=d.detail;
  get('meta').textContent=`${d.size}×${d.size} 格 · ${geo.index!.count/3} 三角面 · ${d.status}`;
  get('code').textContent=d.type;
  const ref=order.indexOf(d.type);
  get('ref').style.backgroundPosition=`${ref%5*25}% ${Math.floor(ref/5)*100/7}%`;
}
function aim(view:number) {
  camera.fov=29;
  const d=designs[index], h=current.geometry.boundingBox!.max.y;
  const a=[.67,3.8,.18,.01][view], b=[h>2?.31:.51,.36,.15,1.39][view];
  const target=controls.target;
  target.set(0,h*.46,0);
  camera.position.copy(target).add(new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)));
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const axis=new T.Vector3(),v=new T.Vector3();
  camera.getWorldDirection(axis).negate();
  const attr=current.geometry.attributes.position, t=Math.tan(camera.fov*Math.PI/360);
  let r=.15;
  for(let i=0;i<attr.count;i++) {
    v.fromBufferAttribute(attr,i).applyMatrix4(camera.matrixWorldInverse);
    r=Math.max(r,v.z+1+Math.max(Math.abs(v.x)/camera.aspect,Math.abs(v.y))*1.12/t);
  }
  camera.position.copy(target).addScaledVector(axis,r);
  if(view===2) {
    camera.position.set(.13,.105,d.size/2+.39);
    target.set(0,.204,d.portal.v);
    camera.fov=52;
  }
  camera.updateProjectionMatrix();
  controls.update();
  draw();
}
function light(night:boolean) {
  dusk.value=+night;
  sky.intensity=night?.45:1.75;
  sun.intensity=night?.31:2.26;
  rim.intensity=night?.7:1.16;
  sun.color.set(night?0xa9d0ff:0xfff0d7);
  document.body.classList.toggle('dark',night);
}

declare const proof:boolean;
function proofSheet() {
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d',{willReadFrequently:true})!;
  const targets=['twisted_tower','vertical_garden_tower','art_deco_tower','eco_ring_tower','sky_garden_towers','clock_tower_hall','grand_theater','aquarium_house','tech_campus','office_high','space_program','retro_cinema'];
  const list=targets.map(t=>designs.findIndex(d=>d.type===t)).filter(i=>i>=0);
  const output:string[]=[];
  for(const [ids,cols,size,mode] of [[designs.map((_,i)=>i),5,390,0],[list,4,448,1],[list,4,448,2],[list,4,370,3]] as const) {
    sheet.width=cols*size;
    sheet.height=Math.ceil(ids.length/cols)*(size+40);
    far=mode===3;
    mirrored=far;
    open=far;
    light(mode===1);
    renderer.setSize(size,size);
    ctx.fillStyle=mode===1?'#152434':'#edf1f3';
    ctx.fillRect(0,0,sheet.width,sheet.height);
    ctx.fillStyle=mode===1?'#e4f6fd':'#142b3e';
    ctx.font='500 18px system-ui';
    ids.forEach((i,j)=>{
      const x=j%cols*size, y=Math.floor(j/cols)*(size+40);
      model(i);
      const reverse=mode===1 && [1,3,5,8,9].includes(j);
      aim(mode===3 ? (j%3===0?3:1) : mode===1 ? (reverse?1:0) : mode);
      ctx.drawImage(canvas,x,y);
      if(mode!==2) {
        // Fade only the floor shadow at the boundaries of each contact-sheet cell.
        const edge=ctx.createLinearGradient(x,0,x+size,0);
        const bg=mode===1?'#152434':'#edf1f3';
        edge.addColorStop(0,bg); edge.addColorStop(.054,bg+'00');
        edge.addColorStop(.946,bg+'00'); edge.addColorStop(1,bg);
        ctx.save();
        ctx.fillStyle=edge;
        ctx.fillRect(x,y,size,size);
        ctx.restore();
      }
      ctx.fillText(designs[i].label+'   /   '+designs[i].type,x+16,y+size+20,size-32);
    });
    output.push(sheet.toDataURL('image/webp',.925));
  }
  document.body.replaceChildren(document.createTextNode(output.join('|')));
}
function gallery() {
  const stage=get('stage'),select=get('list') as HTMLSelectElement;
  stage.append(canvas);
  let view=0;
  function fit() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.8));
    renderer.setSize(stage.clientWidth,stage.clientHeight);
    camera.aspect=stage.clientWidth/stage.clientHeight;
    camera.updateProjectionMatrix();
    aim(view);
  }
  function show(i:number) {
    select.selectedIndex=i;
    model(i);
    aim(view);
    history.replaceState(null,'','#'+designs[i].type);
  }
  designs.forEach(d=>select.add(new Option(d.label,d.type)));
  select.onchange=()=>show(select.selectedIndex);
  get('prev').onclick=()=>show((index+designs.length-1)%designs.length);
  get('next').onclick=()=>show((index+1)%designs.length);
  views.forEach((title,i)=>{
    const button=document.createElement('button');
    button.textContent=title;
    button.onclick=()=>aim(view=i);
    get('views').appendChild(button);
  });
  const toggle=(id:string,fn:(enabled:boolean)=>void)=>{
    const el=get(id);
    el.onclick=()=>{
      const enabled=el.getAttribute('aria-pressed')!=='true';
      el.setAttribute('aria-pressed',String(enabled));
      fn(enabled);
      draw();
    };
  };
  toggle('night',light);
  toggle('far',v=>{far=v;model(index);});
  toggle('mirror',v=>{mirrored=v;model(index);});
  toggle('open',v=>{open=v;model(index);});
  light(false);
  show(Math.max(0,designs.findIndex(d=>d.type===location.hash.slice(1))));
  new ResizeObserver(fit).observe(stage);
  controls.addEventListener('change',draw);
}
if(proof) proofSheet();
else gallery();
