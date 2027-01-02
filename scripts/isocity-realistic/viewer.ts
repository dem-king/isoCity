import { exportGlb } from './export';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createAssetLibrary, designs, modelMap, type Design } from '@/components/game/roam/realisticAssets';

type View = 'iso'|'street'|'back';
const find = (id: string) => document.getElementById(id)!;
const canvas=document.querySelector('canvas')!;
const input=document.querySelector('input')!;
const refs=(window as Window & {ISOCITY_REFERENCES?: Record<string,string>}).ISOCITY_REFERENCES!;
const frame=canvas.parentElement!;
const proof=location.search.includes('proof');
document.body.classList.toggle('proof',proof);
const active=(id:string,v:boolean)=>find(id).setAttribute('aria-pressed',String(v));
const scene=new THREE.Scene();
function rendererForPreview() {
  try {
    return new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:proof});
  } catch(e) { find('fail').hidden=false; throw e; }
}
const renderer=rendererForPreview();
renderer.setPixelRatio(proof ? 1 : Math.min(devicePixelRatio,innerWidth<760 ? 1.65 : 2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const sun=new THREE.DirectionalLight();
sun.castShadow=true;
const shadowSize=innerWidth<760&&!proof ? 1024 : 2048;
sun.shadow.mapSize.set(shadowSize,shadowSize);
const sky=new THREE.HemisphereLight(0xfffaff,0xded1bb);
const rim=new THREE.DirectionalLight(0xfff0ce);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(90,90),new THREE.ShadowMaterial({opacity:.16}));
floor.rotation.x=-Math.PI/2;
floor.position.y=-.065;
floor.receiveShadow=true;
// The front quarter of a villa is reserved by the game. A removable display apron
// fills that space in the viewer only. It never enters the asset, export or budget.
const apron=new THREE.Group();
function apronPart(x:number,y:number,z:number,w:number,h:number,b:number,color:number) {
  const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,b),new THREE.MeshStandardMaterial({color}));
  part.position.set(x,y,z);
  part.receiveShadow=true;
  apron.add(part);
}
apronPart(0,-.001,.875,1.98,.01,.25,0x87975f);
apronPart(0,.004,.876,.214,.009,.246,0xd4c9b8);
apronPart(.43,.004,.875,.283,.01,.249,0x9e9c94);
for(let i=0;i<3;i++) apronPart(0,.008,.804+i*.077,.213,.002,.003,0x948f82);
for(const s of [-1,1]) apronPart(.43+s*.125,.009,.875,.007,.002,.216,0xe6e1d3);
scene.add(apron);
const plinth=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({color:0xb8b3a5}));
plinth.receiveShadow=plinth.castShadow=true;
scene.add(sun,sky,rim,floor,plinth);
let camera: THREE.OrthographicCamera | THREE.PerspectiveCamera;
let controls:OrbitControls;
let d=modelMap.get(location.hash.slice(1))??designs[0];
let library=createAssetLibrary(), model:THREE.InstancedMesh;
let height=1,night=false,electric=true,far=false,mirror=false,open=false,spin=false;
let view:View='iso',filter='全部',pending=0;
function render() {
  renderer.render(scene,camera);
}
function tick() {
  pending=0;
  if(spin) {
    controls.autoRotate=true;
    controls.update();
    pending=requestAnimationFrame(tick);
  }
  render();
}
function request() {
  if(!pending && !spin) pending=requestAnimationFrame(tick);
}
function lighting() {
  document.body.classList.toggle('dark',night);
  library.night.value=+night;
  sky.color.set(night?0x95b5ff:0xf2f6ff);
  sky.groundColor.set(night?0x947d85:0xe9d8bd);
  sky.intensity=night ? .72:1.75;
  sun.color.set(night?0xabceff:0xfff1d9);
  sun.intensity=night ? .68:2.08;
  rim.color.set(night?0x738dd9:0xe3f4ff);
  rim.intensity=night ? .53:.68;
  floor.material.opacity=night?.31:.18;
  active('night',night);
  active('power',electric);
}
function aim(v:View) {
  view=v;
  controls?.dispose();
  const w=frame.clientWidth,h=frame.clientHeight;
  renderer.setSize(w,h,false);
  const a=w/h, t=height/d.size;
  if (v==='street') {
    const eye=d.size*(t>1?1.18:1.34);
    camera=new THREE.PerspectiveCamera(43,a,.005,80);
    camera.position.set(eye*.21,Math.min(.185,height*.27),eye);
    const target=new THREE.Vector3((mirror?-1:1)*d.portal.u,Math.min(.365,height*.48),d.size*.2);
    camera.lookAt(target);
    controls=new OrbitControls(camera,canvas);
    controls.target.copy(target);
  } else {
    const az=v==='back' ? Math.PI+0.69 : .73;
    const elevation=(t>1?.39:.54)+(v==='back'?-.16:0);
    const extent=d.size*1.41*Math.sin(elevation)+height*Math.cos(elevation);
    const span=Math.max(d.size*1.415/a,extent)*(proof?1.09:1.32);
    camera=new THREE.OrthographicCamera(-span*a/2,span*a/2,span/2,-span/2,.01,100);
    const target=new THREE.Vector3(0,height*.435,0);
    camera.position.set(Math.sin(az)*Math.cos(elevation),Math.sin(elevation),Math.cos(az)*Math.cos(elevation));
    camera.position.multiplyScalar(9).add(target);
    camera.lookAt(target);
    controls=new OrbitControls(camera,canvas);
    controls.target.copy(target);
  }
  if(camera instanceof THREE.OrthographicCamera) {
    controls.update();
    camera.updateMatrixWorld();
    const p=new THREE.Vector3();
    const positions=model.geometry.getAttribute('position');
    let lo=1, hi=-1,side=0;
    const project=()=>{
      p.project(camera);
      lo=Math.min(lo,p.y);
      hi=Math.max(hi,p.y);
      side=Math.max(side,Math.abs(p.x));
    };
    for(let i=0;i<positions.count;i++) {
      p.fromBufferAttribute(positions,i);
      project();
    }
    for(const x of [-.5,.5]) for(const z of [-.5,.5]) {
      p.set(d.size*x,-.065,d.size*z);
      project();
    }
    const offset=new THREE.Vector3(0,(lo+hi)*(camera.top-camera.bottom)/4,0).applyQuaternion(camera.quaternion);
    camera.position.add(offset);
    controls.target.add(offset);
    camera.zoom=Math.min((proof?.904:.72)*2/(hi-lo),(proof?.928:.874)/side);
    camera.updateProjectionMatrix();
  }
  controls.minPolarAngle=.045;
  controls.maxPolarAngle=Math.PI*.499;
  controls.minZoom=.42;
  controls.maxZoom=7;
  controls.minDistance=.11;
  controls.maxDistance=20;
  controls.zoomSpeed=1.18;
  controls.autoRotateSpeed=1.66;
  controls.addEventListener('change',request);
  controls.update();
  for(const name of ['iso','back','street']) active(name,name===v);
}
function show(design:Design,reset=true) {
  d=design;
  if(model?.geometry.name!==design.id) {
    library.dispose();
    library=createAssetLibrary();
  } else model.removeFromParent();
  const batch=library.batch(d,{lod:far?'far':'near',open,mirrored:mirror},1);
  model=batch.place([{x:0,z:0,yaw:0,base:0,powered:electric}]);
  scene.add(model);
  height=model.geometry.boundingBox!.max.y;
  const r=Math.max(d.size,height);
  sun.position.set(-r*1.5,r*2.85,r*1.98);
  rim.position.set(r*2,r*1.55,-r*2);
  sun.shadow.normalBias=r*.00127;
  sun.shadow.bias=-.0002;
  const c=sun.shadow.camera;
  c.left=c.bottom=-r*.98;
  c.right=c.top=r*.98;
  c.near=.04;
  c.far=6*r;
  c.updateProjectionMatrix();
  apron.visible=d.type==='mansion'||d.type==='terrace_villa';
  apron.scale.x=mirror?-1:1;
  plinth.scale.set(d.size,.064,d.size);
  plinth.position.y=-.0325;
  (find('reference') as HTMLImageElement).src=refs[d.id];
  find('category').textContent='ISOCITY  /  '+d.group;
  find('count').textContent=String(designs.indexOf(d)+1).padStart(2,'0')+' / '+designs.length;
  document.querySelector('h1')!.textContent=d.label;
  find('key').textContent=d.id+'　'+d.type;
  find('size').textContent=d.size+'×'+d.size;
  find('triangles').textContent=(model.geometry.index!.count/3).toLocaleString('en-US');
  find('calls').textContent=String(model.visible && model.count>0 ? 1 : 0);
  find('tip').textContent=open ? '已显示预留门洞，室内与动态门由游戏按需加载' : '拖动旋转　滚轮缩放　右键平移　← → 切换建筑';
  document.querySelectorAll<HTMLElement>('.row').forEach(el=>el.setAttribute('aria-current',String(el.dataset.id===d.id)));
  active('mirror',mirror);
  active('open',open);
  active('far',far);
  active('spin',spin);
  if(reset) aim(view);
  lighting();
  render();
}
function zoom(f:number) {
  if(camera instanceof THREE.OrthographicCamera) {
    camera.zoom=THREE.MathUtils.clamp(camera.zoom*f,.42,7);
    camera.updateProjectionMatrix();
  } else {
    camera.position.sub(controls.target).divideScalar(f).add(controls.target);
    controls.update();
  }
  render();
}
function results() {
  const q=input.value.toLowerCase().trim();
  return designs.filter(a=>(filter==='全部'||a.group===filter) && (a.id+a.label+a.type).includes(q));
}
function choose(next:Design) {
  if(d!==next) {
    show(next);
    if(!proof) location.hash=next.id;
  }
}
function list() {
  const items=results();
  const el=find('list');
  el.replaceChildren();
  if(!items.length) el.textContent='没有匹配的建筑';
  for(const item of items) {
    const button=document.createElement('button');
    button.className='row';
    button.dataset.id=item.id;
    button.setAttribute('aria-current',String(d===item));
    const img=new Image();
    img.src=refs[item.id];
    img.alt='';
    img.loading='lazy';
    const text=document.createElement('span');
    text.textContent=item.label;
    button.append(img,text);
    button.onclick=()=>choose(item);
    el.appendChild(button);
  }
}
for(const name of ['全部','庄园','商铺','住宅','公共']) {
  const button=document.createElement('button');
  button.textContent=name;
  button.setAttribute('aria-pressed',String(name===filter));
  button.onclick=()=>{
    filter=name;
    input.value='';
    for(const node of document.querySelectorAll('.filters button')) node.setAttribute('aria-pressed',String(node===button));
    list();
    find('list').scrollTop=0;
    if(filter!=='全部' && d.group!==filter) choose(results()[0]);
  };
  document.querySelector('.filters')!.appendChild(button);
}
input.oninput=list;
find('export').onclick=async()=>{
  const button=find('export') as HTMLButtonElement;
  button.disabled=true;
  try {
    await exportGlb(model.geometry,d,mirror,open,far);
  } catch(e) {
    console.error(e);
    button.textContent='导出失败';
  } finally {
    button.disabled=false;
  }
};
find('mirror').onclick=()=>{mirror=!mirror;show(d,false);};
find('open').onclick=()=>{open=!open;show(d,false);};
find('far').onclick=()=>{far=!far;show(d,false);};
find('night').onclick=()=>{night=!night;lighting();render();};
find('power').onclick=()=>{electric=!electric;show(d,false);};
find('plus').onclick=()=>zoom(1.3);
find('minus').onclick=()=>zoom(1/1.3);
find('spin').onclick=()=>{
  spin=!spin;
  active('spin',spin);
  controls.autoRotate=spin;
  if(!pending) pending=requestAnimationFrame(tick);
};
for(const name of ['iso','street','back'] as const) find(name).onclick=()=>{aim(name);render();};
window.addEventListener('keydown',e=>{
  if(e.target===input || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
  const items=results();
  if(!items.length) return;
  choose(items[(items.indexOf(d)+(e.key==='ArrowLeft'?-1:1)+items.length)%items.length]);
  document.querySelector('.row[aria-current=true]')?.scrollIntoView({block:'nearest'});
});
window.addEventListener('hashchange',()=>{
  const next=modelMap.get(location.hash.slice(1));
  if(next && d!==next) show(next);
});
window.addEventListener('resize',()=>{aim(view);render();});
list();
show(d);
if(proof) {
  Object.assign(window,{measure:(id:string,n:number,f:boolean)=>{
    const design=modelMap.get(id)!;
    const testScene=new THREE.Scene();
    const testLibrary=createAssetLibrary();
    const batch=testLibrary.batch(design,{lod:f?'far':'near'},n);
    const cols=Math.ceil(Math.sqrt(n)), span=cols*design.size;
    const mesh=batch.place(Array.from({length:n},(_,i)=>({
      x:((i%cols)-(cols-1)/2)*design.size,z:(Math.floor(i/cols)-(cols-1)/2)*design.size,
      yaw:(i%4)*Math.PI/2,base:0,powered:i%3!==0,
    })));
    testScene.add(mesh);
    const ortho=new THREE.OrthographicCamera(-span,span,span,-span,.01,200);
    ortho.position.set(0,25,26);
    ortho.lookAt(0,1,0);
    renderer.render(testScene,ortho);
    const result={id,lod:f?'far':'near',instances:mesh.count,calls:renderer.info.render.calls,
      triangles:renderer.info.render.triangles,instanceBytes:mesh.instanceMatrix.array.byteLength+mesh.geometry.getAttribute('electric').array.byteLength};
    testLibrary.dispose();
    return result;
  },capture:(id:string,v:View,n:boolean,f:boolean,m:boolean,o:boolean,z:number,p:boolean)=>{
    view=v;night=n;far=f;mirror=m;open=o;electric=p;
    show(modelMap.get(id)!);
    zoom(z);
    return {image:canvas.toDataURL(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
  }});
}
