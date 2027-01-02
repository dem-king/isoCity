import { market } from './market';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { designs } from '@/components/game/roam/assetPacks/streets';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';

const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
const canvas=renderer.domElement;
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(32,1,.002,25);
const controls=new OrbitControls(cam,canvas);
const night={value:0};
const materials=[createRealisticMaterial(night),createRealisticMaterial(night,true)];
const ground=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.MeshStandardMaterial({color:0xc2c4ba}));
ground.rotateX(-Math.PI/2);
ground.receiveShadow=true;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const key=new THREE.DirectionalLight(0xffefd7,2);
key.position.set(1.7,3,2);
key.castShadow=true;
key.shadow.mapSize.set(1024,1024);
key.shadow.bias=-.00015;
key.shadow.normalBias=.00023;
const sky=new THREE.HemisphereLight(0xe4f1ff,0xd4c0af,1.8);
const fill=new THREE.DirectionalLight(0xfffffa,.6);
fill.position.set(-1,1,-1.7);
scene.add(key,sky,ground,fill);
const opts=new URLSearchParams(location.search);
const find=(id:string)=>Math.max(0,designs.findIndex(d=>d.type===id));
let choice=find(opts.get('type')||location.hash.slice(1)),far=false,mirror=false,open=true;
let model:THREE.Mesh|undefined;
const bounds=new THREE.Box3();
function draw(){renderer.render(scene,cam);}
function select(){
  if(model) {
    scene.remove(model);
    model.geometry.dispose();
  }
  const geo=bake(designs[choice].draw,{mirrored:mirror,open,lod:far?'far':'near'});
  model=new THREE.Mesh(geo,materials[Number(far)]);
  model.castShadow=model.receiveShadow=true;
  scene.add(model);
  bounds.copy(geo.boundingBox!);
  const a=geo.boundingSphere!.radius*1.52;
  Object.assign(key.shadow.camera,{left:-a,right:a,top:a,bottom:-a,near:1,far:7});
  key.shadow.camera.updateProjectionMatrix();
  const dim=night.value;
  scene.background=new THREE.Color(dim?0x253147:0xe4ebed);
  sky.intensity=dim?.41:1.75;
  key.intensity=dim?.32:2.33;
  key.color.setHex(dim?0x87a9f3:0xfff1de);
  fill.intensity=dim?.6:.56;
  fill.color.setHex(dim?0x98baff:0xfff8ea);
  document.getElementById('stats')!.textContent=[designs[choice].type,geo.index!.count/3+' △',night.value?'夜间':'白天',far?'远景':'近景',mirror?'镜像':'原向',designs[choice].portal?(open?'开放':'关门'):''].filter(Boolean).join(' · ');
}
function frame(yaw=.57,pitch=.352,walk=false){
  const center=bounds.getCenter(new THREE.Vector3());
  const size=bounds.getSize(new THREE.Vector3());
  const width=Math.abs(size.x*Math.cos(yaw))+Math.abs(size.z*Math.sin(yaw));
  const depth=Math.abs(size.z*Math.cos(yaw))+Math.abs(size.x*Math.sin(yaw));
  const height=size.y*Math.cos(pitch)+depth*Math.sin(pitch);
  cam.fov=walk?53:29;
  const distance=walk ? Math.max(.12,width*.87,depth*.62):Math.max(width/cam.aspect,height)*.58/Math.tan(cam.fov*Math.PI/360)+depth*.25;
  cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance).add(center);
  if(walk) {
    cam.position.y=.082;
    center.y=Math.min(.091,center.y+.008);
  }
  cam.near=.0006;
  cam.updateProjectionMatrix();
  controls.target.copy(center);
  controls.update();
  draw();
}

function contact(sheet:string) {
  const special=sheet==='views'||sheet==='detail';
  const inspect=sheet==='views'?['food_icecream','food_coffee','food_tropical','food_gyro','kiosk_emporium','kiosk_ticket','kiosk_arcade','kiosk_photo',
    'lamp_castle','lamp_double','stone_arch','bench_ornate']:
    ['kiosk_souvenir','kiosk_camera','kiosk_apparel','kiosk_stroller','food_burger','food_sushi','food_slush','food_waffle','signpost_map','bin_metal','planter_hook','planter_tower'];
  const list=special?inspect.map(t=>designs[find(t)]):designs.filter(d=>d.atlas.sheet===sheet);
  const cols=special?4:5, w=special?490:365,h=special?384:289;
  const capture=document.createElement('canvas');
  capture.width=cols*w;
  capture.height=Math.ceil(list.length/cols)*(h+38);
  const ctx=capture.getContext('2d')!;
  ctx.fillStyle='#19282c';
  ctx.fillRect(0,0,capture.width,capture.height);
  ctx.font='17px system-ui';
  ctx.fillStyle='#e6e9e9';
  renderer.setSize(w*1.5,h*1.5,false);
  cam.aspect=w/h;
  list.forEach((d,i)=>{
    const x=i%cols*w,y=Math.floor(i/cols)*(h+38);
    choice=find(d.type);
    night.value=Number(sheet==='views' && i>=5);
    mirror=sheet==='detail'&&i<4;
    far=sheet==='detail'&&(i===6||i===11);
    open=sheet!=='detail';
    select();
    const yaw=sheet==='shops'?(d.type==='kiosk_lockers'||d.type==='kiosk_face_paint'?-.55:.318):.55;
    frame(special?[.09,-.34,2.77,.63][i%4]:yaw,special?[.16,.22,.46,.39][i%4]:d.atlas.sheet==='furniture'?.314:.35,special&&i%4===0);
    ctx.drawImage(canvas,x+1,y+1,w-2,h-1);
    ctx.fillText(d.label+'   ·   '+d.type+(far?'   远景':''),x+14,y+h+24);
  });
  if(list.length%cols) {
    const x=(list.length%cols)*w+30,y=capture.height-h;
    ctx.fillStyle='#abe0cd';
    ctx.font='25px system-ui';
    ctx.fillText('ISO CITY   /   STREETS',x,y+64);
    ctx.font='bold 34px system-ui';
    ctx.fillText(sheet==='shops'?'商亭与服务设施':'街头餐饮',x,y+125);
    ctx.font='20px system-ui';
    ctx.fillText(list.length+' 款   ·   独立模型预览',x,y+182);
  }
  document.body.textContent='CAPTURE'+capture.toDataURL('image/webp',.94)+'END';
}

function viewer(){
  const mount=document.querySelector('main')!;
  mount.append(canvas);
  const menu=document.querySelector('select')!;
  designs.forEach((d,i)=>menu.add(new Option((i+1)+'   '+d.label,''+i)));
  function refresh(reset=false) {
    menu.selectedIndex=choice;
    location.hash=designs[choice].type;
    select();
    if(reset) frame();
    else draw();
  }
  function resize(){
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    renderer.setSize(mount.clientWidth,mount.clientHeight);
    cam.aspect=mount.clientWidth/mount.clientHeight;
    cam.updateProjectionMatrix();
    draw();
  }
  controls.addEventListener('change',draw);
  window.addEventListener('resize',resize);
  function step(n:number){choice=(choice+n+designs.length)%designs.length;refresh(true);}
  const actions:Record<string,()=>void>={
    '上一件':()=>step(-1),'下一件':()=>step(1),'全貌':()=>frame(),'背面':()=>frame(2.62),'视高':()=>frame(.12,0,true),
    '昼夜':()=>{night.value=1-night.value;refresh();},'远近':()=>{far=!far;refresh();},
    '镜像':()=>{mirror=!mirror;refresh();},'开关门':()=>{open=!open;refresh();},
  };
  Object.entries(actions).forEach(([name,run],i)=>{
    const button=document.createElement('button');
    button.textContent=name;
    button.onclick=()=>{run(); if(i>4) button.classList.toggle('on');};
    document.querySelector('footer')!.append(button);
  });
  window.addEventListener('keydown',e=>{
    if(e.target===menu) return;
    if(e.key==='ArrowLeft') step(-1);
    if(e.key==='ArrowRight') step(1);
  });
  menu.onchange=()=>{choice=menu.selectedIndex;refresh(true);};
  resize();refresh(true);
}
// A staging area for scale comparison. Dimensions here are in model units,
// independent of the game's one-type-per-tile placement constraint.
function street(){
  const capture=document.createElement('canvas');
  capture.width=1680;
  capture.height=1480;
  const ctx=capture.getContext('2d')!;
  const pieces:[string,number,number,number][]=[
    ['kiosk_candy',-3.98,-4.615,.09],['kiosk_ticket',3.097,-3.212,-.23],
    ['kiosk_emporium',10.421,-4.767,-.15],['food_coffee',.724,2.553,-.254],
    ['food_icecream',3.461,1.736,-.037],['lamp_double',-.095,1.045,.279],
    ['lamp_vintage',5.281,.711,-.285],['lamp_vintage',-6.109,.688,0],
    ['bench_park',-3.618,2.295,.383],['planter_flowers',-1.952,2.323,.112],
    ['planter_barrel',4.969,1.202,.338],['signpost_map',-5.449,1.084,.364],
    ['bin_ornate',-4.982,2.394,.247],['planter_shrub',1.004,-1.774,.431],
    ['planter_shrub',5.041,-1.571,.163],
  ];
  const pavement=new THREE.Mesh(bake(k=>{
    k.box(0,-.116,0,19.998,.218,8.17,0xc1baad,'pave');
    k.box(0,-.144,4.229,20,.274,.293,0xcacac5,'stone');
    k.box(0,-.185,6.502,20,.11,4.243,0x6a6d6c,'concrete');
  }),materials[0]);
  pavement.receiveShadow=true;
  scene.add(pavement);
  ground.position.y=-.007;
  for(const [id,x,z,yaw] of pieces){
    const d=designs[find(id)];
    if(d.type!==id) throw Error(id);
    const mesh=new THREE.Mesh(bake(d.draw,{open:false}),materials[0]);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.position.set(x/20,0,z/20);
    mesh.rotation.y=yaw;
    scene.add(mesh);
  }
  const bulbs=pieces.filter(([id])=>id.startsWith('lamp_')).map(([,x,z])=>{
    const point=new THREE.PointLight(0xffc583,0,.323,2);
    point.position.set(x/20,.138,z/20);
    scene.add(point);
    return point;
  });
  const panels=pieces.filter(([id])=>id.startsWith('kiosk_')).map(([id,x,z])=>{
    const point=new THREE.PointLight(0xffd0a6,0,.252,2);
    point.position.set(x/20,.101,(z+(id==='kiosk_ticket'?2.51:3.96))/20);
    scene.add(point);
    return point;
  });
  renderer.setSize(1680,740,false);
  key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-.57,right:.57,top:.57,bottom:-.57,near:1,far:7});
  key.shadow.camera.updateProjectionMatrix();
  cam.aspect=1680/740;
  cam.fov=27;
  cam.position.set(.103,.147,.611);
  cam.lookAt(.009,.083,.061);
  cam.updateProjectionMatrix();
  for(let i=0;i<2;i++){
    night.value=i;
    sky.intensity=i?.36:1.75;
    key.intensity=i?.49:2.33;
    key.color.setHex(i?0x87a9f3:0xfff1de);
    fill.intensity=i?.55:.56;
    fill.color.setHex(i?0x98baff:0xfff8ea);
    for(const light of bulbs) light.intensity=i*.061;
    for(const light of panels) light.intensity=i*.021;
    scene.background=new THREE.Color(i?0x213651:0xc2d5e0);
    draw();
    ctx.drawImage(canvas,0,740*i);
  }
  document.body.textContent='CAPTURE'+capture.toDataURL('image/webp',.94)+'END';
}
const sheet=opts.get('sheet');
if(sheet==='market'||sheet==='stalls'||sheet==='plates'||(!sheet&&!opts.has('type')&&!location.hash&&opts.get('view')!=='models')){
  controls.dispose();
  ground.geometry.dispose();
  ground.material.dispose();
  for(const material of materials)material.dispose();
  market(renderer,sheet);
}
else if(sheet==='street') street();
else if(sheet) contact(sheet);
else viewer();
