import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { scenario } from './visitors';
import { actorPose, createActors3D } from '@/components/game/roam/actors3d';
import { createRideLayer } from '@/components/game/roam/assetPacks/recreation/machines';
import type { DetailSite } from '@/components/game/roam/detailBuildings';
import { designs } from '@/components/game/roam/assetPacks/recreation';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';

const get=(id:string)=>document.getElementById(id)!;
const select=document.querySelector('select')!;
const canvas=document.querySelector('canvas')!;
const panel=canvas.parentElement!;
const refs=JSON.parse(get('images').textContent!);
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
const sun=new THREE.DirectionalLight();
sun.position.set(-3,6,4); sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024); sun.shadow.bias=-.00015; sun.shadow.normalBias=.002;
const sky=new THREE.HemisphereLight(),fill=new THREE.DirectionalLight(0xd2e8ff);
fill.position.set(1,2,-2);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(90,90),new THREE.ShadowMaterial({opacity:.21}));
floor.rotation.x=-Math.PI/2; floor.position.y=-.003; floor.receiveShadow=true;
scene.add(sky,sun,fill,floor);
const dusk={value:0};
const nearMaterial=createRealisticMaterial(dusk);
const farMaterial=createRealisticMaterial(dusk,true);
const captureMode=location.search.includes('capture');
const traffic=createActors3D(), machines=new THREE.Group();
scene.add(traffic.group,machines);
const rides=createRideLayer(machines,nearMaterial,1);
const lots=new Map<DetailSite,boolean>();
let demo:ReturnType<typeof scenario>|undefined;
let visitors=!captureMode,paused=false,progress=.43,guest=0;
let model:THREE.InstancedMesh|undefined;
let camera:THREE.OrthographicCamera|THREE.PerspectiveCamera;
let controls:OrbitControls|undefined;
type View='air'|'eye'|'rear'|'follow';
let view:View=captureMode?'air':'follow',night=false,far=false,mirror=false,open=false;
let index=designs.findIndex(d=>d.type===location.hash.slice(1));
if(index<0) index=captureMode?designs.findIndex(d=>d.type==='stadium'):0;
const active=(key:string,state:boolean)=>get(key).setAttribute('aria-pressed',String(state));
const draw=()=>renderer.render(scene,camera);
const timeline=get('timeline') as HTMLInputElement;
const labels={arcade:'街机',vr:'虚拟现实',walk:'步行',shoot:'运球投篮',kick:'起脚射门',serve:'挥拍',bat:'挥棒',swim:'游泳',
  skate:'滑板',ride:'乘坐',swing:'荡秋千',garden:'照料花草',cheer:'看台助威',rest:'落座',slide:'滑梯',putt:'推杆',lift:'升降梯',watch:'观赏'};
function animate() {
  const d=designs[index];
  if(!demo || !demo.actors.length) return;
  const {center,actors,visitors:people,grid}=demo;
  for(const [i,p] of people.entries()) p.activityProgress=Math.min(1,Math.max(0,progress+(guest-i)*.032));
  const pose=actorPose(actors[guest],grid), play=pose.play!;
  const target=new THREE.Vector3(pose.x-center,pose.lift+(play.action==='swim'?.015:.055),pose.z-center);
  if(view==='follow') {
    const sensor=target.clone();
    const distance=play.action==='ride'?.31:play.action==='shoot'?.28:play.action==='swim'?.175:.21;
    const sign=mirror?-1:1;
    const aim=Math.min(.085,play.reach/55);
    sensor.x+=pose.dx*aim;sensor.z+=pose.dz*aim;
    if(play.action==='shoot') sensor.y+=.052;
    const angle=d.type==='stadium'||d.type.includes('stadium')||d.type==='amphitheater'?-.49:1;
    camera.position.set(sensor.x+distance*sign,sensor.y+distance*.51,sensor.z+distance*angle);
    if(play.action==='ride') {
      const along=d.type==='carnival_park'?.066:.136, side=d.type==='carnival_park'?.15:.19;
      camera.position.copy(target).add(new THREE.Vector3(pose.dx*along-pose.dz*side,.052+pose.slope*along,pose.dz*along+pose.dx*side));
      if(d.type==='ferris_wheel') camera.position.copy(target).add(new THREE.Vector3(.013,.006,.087));
      if(d.type==='log_flume') camera.position.y+=.043;
    }
    if(play.action==='rest' && d.type==='park') camera.position.copy(target).add(new THREE.Vector3(.126,.04,-.083));
    if(play.action==='cheer') camera.position.copy(target).add(new THREE.Vector3(-.105,.056,-.174));
    if((play.action==='rest' && d.type!=='park') || play.action==='garden')
      camera.position.copy(target).add(new THREE.Vector3(pose.dx*.135+.013,.039,.096+pose.dz*.144));
    if(play.action==='slide') camera.position.copy(target).add(new THREE.Vector3(.132,.073,.225));
    camera.lookAt(sensor);
    camera.updateMatrixWorld();
  }
  rides(lots,actors);
  traffic.update(actors,grid,undefined,dusk.value,null,new THREE.Vector3(target.x+center,target.y+.14,target.z+center));
  const status=(people.length>1?'市民 '+(guest+1)+' / '+people.length+' · ':'')+labels[play.action]+' · '+Math.round(progress*100)+'%';
  if(get('status').textContent!==status) get('status').textContent=status;
  timeline.value=String(progress*1000);
}
function update(width?:number,height?:number) {
  controls?.dispose(); controls=undefined;
  const d=designs[index];
  select.selectedIndex=index;
  if(model) {
    scene.remove(model);
    model.geometry.dispose(); model.dispose();
  }
  const live=visitors&&!far&&d.type!=='park_gate';
  if(!live && view==='follow') view='air';
  lots.clear();
  const crowd:Record<string,number>={playground_small:3,playground_large:4,basketball_courts:2,
    tennis:2,swimming_pool:3,stadium:4,modern_football_stadium:4,baseball_stadium:4};
  const count=crowd[d.type]??1;
  guest%=count;
  (get('guest') as HTMLButtonElement).disabled=!live||count===1;
  demo=live?scenario(d,mirror,0,count,true):undefined;
  machines.visible=traffic.group.visible=live;
  if(demo) {
    const center=demo.center;
    machines.position.set(-center,0,-center);
    traffic.group.position.copy(machines.position);
    lots.set({kind:'asset',design:d,x:center,z:center,yaw:0,base:0,powered:true,mirror:mirror?-1:1,proxy:[]},false);
  }
  const geo=bake(d.draw,{lod:far?'far':'near',open:live||!!d.portal&&open,mirrored:mirror});
  geo.setAttribute('electric',new THREE.InstancedBufferAttribute(new Float32Array([1]),1));
  model=new THREE.InstancedMesh(geo,far?farMaterial:nearMaterial,1);
  model.setMatrixAt(0,new THREE.Matrix4());
  model.castShadow=model.receiveShadow=true;
  scene.add(model);
  const h=geo.boundingBox!.max.y,s=d.size;
  const size=Math.max(s*.86,h*1.14);
  Object.assign(sun.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:.1,far:16});
  sun.shadow.camera.updateProjectionMatrix();
  scene.background=new THREE.Color(night?0x152337:0xe6eeed);
  dusk.value=night?1:0;
  sky.color.set(night?0x92b7ff:0xf8fbff);
  sky.groundColor.set(night?0x7d829f:0xd9cbb3);
  sky.intensity=night?.79:1.75;
  sun.color.set(night?0xacd1ff:0xfff0d7); sun.intensity=night?.63:2.27;
  fill.intensity=night?.53:.67;
  const W=width??panel.clientWidth,H=height??panel.clientHeight,aspect=W/H;
  renderer.setPixelRatio(width?1:Math.min(devicePixelRatio,1.8));
  renderer.setSize(W,H,false);
  const target=new THREE.Vector3(0,h*.4,0);
  if(view==='eye'||view==='follow') {
    camera=new THREE.PerspectiveCamera(48,aspect,.004,90);
    camera.position.set(s*.23,.093,s*(aspect<1?1.54:1.14));
    target.set(0,Math.min(.54,h*.42),s*.17);
  } else {
    const az=view==='rear'?3.88:.77;
    const el=(h/s>.78?.35:.6)-(view==='rear'?.184:0);
    camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,100);
    camera.position.set(sin(az)*cos(el),sin(el),cos(az)*cos(el)).multiplyScalar(12).add(target);
    camera.lookAt(target); camera.updateMatrixWorld();
    const p=new THREE.Vector3(),bounds=new THREE.Box3();
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++) bounds.expandByPoint(p.fromBufferAttribute(pos,i).applyMatrix4(camera.matrixWorldInverse));
    const middle=bounds.getCenter(new THREE.Vector3()),extent=bounds.getSize(new THREE.Vector3());
    const half=Math.max(extent.y,extent.x/aspect)*(width?.556:.635);
    Object.assign(camera,{left:middle.x-half*aspect,right:middle.x+half*aspect,top:middle.y+half,bottom:middle.y-half});
    camera.updateProjectionMatrix();
  }
  camera.lookAt(target);
  if(!width && view!=='follow') {
    controls=new OrbitControls(camera,canvas);
    controls.target.copy(target); controls.maxPolarAngle=Math.PI*.499;
    controls.update(); controls.addEventListener('change',draw);
  }
  document.body.classList.toggle('dark',night);
  document.querySelector('strong')!.textContent=d.label;
  document.querySelector('img')!.src=refs[d.type];
  get('meta').textContent=d.type+'   /   '+d.status;
  get('info').textContent=(d.size*20)+' × '+(d.size*20)+' 米  ·  '+(geo.index!.count/3).toLocaleString('zh-CN')+' 三角面';
  for(const key of ['air','eye','rear','follow']) active(key,key===view);
  active('dark',night); active('far',far); active('mirror',mirror); active('door',!!d.portal&&(live||open));
  (get('door') as HTMLButtonElement).disabled=!d.portal||live;
  (get('pause') as HTMLButtonElement).disabled=timeline.disabled=!live;
  (get('follow') as HTMLButtonElement).disabled=(get('visit') as HTMLButtonElement).disabled=d.type==='park_gate';
  active('visit',live);
  get('status').textContent=d.type==='park_gate'?'通行门楼':far?'远景模型':'静态模型';
  animate();
  draw();
}
const {sin,cos}=Math;
for(const [i,d] of designs.entries()) select.add(new Option(String(i+1).padStart(2,'0')+'   '+d.label,d.type));
function choose(i:number) {
  index=(i+designs.length)%designs.length;
  guest=0;open=false; location.hash=designs[index].type; update();
}
select.onchange=()=>choose(select.selectedIndex);
get('prev').onclick=()=>choose(index-1); get('next').onclick=()=>choose(index+1);
for(const key of ['air','eye','rear'] as const) get(key).onclick=()=>{view=key;update();};
get('follow').onclick=()=>{visitors=true;far=false;view='follow';update();};
get('visit').onclick=()=>{visitors=!visitors||far;far=false;update();};
function pause(value:boolean) {
  paused=value;
  get('pause').textContent=paused?'播放':'暂停';
}
get('guest').onclick=()=>{
  if(!demo) return;
  guest=(guest+1)%demo.actors.length;
  view='follow';
  update();
};
get('pause').onclick=()=>pause(!paused);
timeline.oninput=()=>{pause(true);progress=Number(timeline.value)/1000;animate();draw();};
let lastFrame=0;
function tick(now:number) {
  const dt=Math.min(.09,(now-lastFrame)/1000);
  if(dt>=.032) {
    lastFrame=now;
    if(!paused && demo) {
      progress=(progress+dt/demo.visitors[0].activityDuration)%1;
      animate();draw();
    }
  }
  requestAnimationFrame(tick);
}
if(!captureMode) requestAnimationFrame(tick);
get('dark').onclick=()=>{night=!night;update();};
get('far').onclick=()=>{far=!far;update();};
get('mirror').onclick=()=>{mirror=!mirror;update();};
get('door').onclick=()=>{open=!open;update();};
window.addEventListener('resize',()=>update());
window.addEventListener('hashchange',()=>{
  const i=designs.findIndex(d=>d.type===location.hash.slice(1));
  if(i>=0 && i!==index) {index=i;update();}
});
update();
if(location.search.includes('capture')) {
  Object.assign(window,{capture:(i:number,v:View,evening:boolean,distant:boolean,w:number,h:number)=>{
    guest=0;visitors=v==='follow';
    index=i; view=v; night=evening; far=distant; open=v==='eye'; mirror=v==='rear';
    progress=.462;
    update(w,h);
    if(visitors && demo) {
      for(let j=160;j<800;j++) {
        const {actors,grid}=demo;
        demo.visitors[0].activityProgress=j/1000;
        const play=actorPose(actors[0],grid).play!;
        const slide=designs[i].type.includes('playground');
        if(slide && play.action==='slide') {progress=(j+27)/1000;break;}
        if(play.action==='shoot' && play.cycle>.53 && play.cycle<.56) {progress=j/1000;break;}
      }
      animate(); draw();
    }
    if(renderer.info.render.triangles<1 || renderer.getContext().getError()!==0) throw Error(designs[i].type);
    return canvas.toDataURL('image/webp',.94);
  }});
}
