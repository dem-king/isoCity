import * as THREE from 'three';
import { designs, spanningStations } from '@/components/game/roam/assetPacks/transport';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';

const get=(id:string)=>document.getElementById(id)!;
const select=get('models') as HTMLSelectElement, ref=get('ref') as HTMLImageElement;
const refs:Record<string,string>=JSON.parse(get('refs').textContent!);
const canvas=get('stage') as HTMLCanvasElement;
const mode=location.hash.slice(1);
const renderMode=['day','night','far','detail','shore'].includes(mode);
const scene=new THREE.Scene();
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:renderMode||mode==='check'});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const night={value:0}, material={
  near:createRealisticMaterial(night), far:createRealisticMaterial(night,true)
};
const sun=new THREE.DirectionalLight();
sun.castShadow=true;
sun.shadow.mapSize.setScalar(renderMode?1024:1536);
sun.shadow.bias=-.0003;
sun.shadow.normalBias=.0011;
const ambient=new THREE.HemisphereLight(0xfffcf8,0xcacdd0,1.8);
const base=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({roughness:.93}));
base.rotation.x=-Math.PI/2;
base.receiveShadow=true;
scene.add(base,ambient,sun,sun.target);
const perspective=new THREE.PerspectiveCamera(33,1,.005,150);
const ortho=new THREE.OrthographicCamera(-1,1,1,-1,.005,120);
const target=new THREE.Vector3();
const states={dark:false,mirror:false,open:false,far:false,power:false,low:false,span:false};
type State=keyof typeof states;
let mesh:THREE.InstancedMesh | undefined;
let turn=.63, pitch=.54, zoom=1, panX=0,panY=0;
let width=480,height=380, current=1, radius=1;
function populate(){
  if(mesh){
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.dispose();
  }
  const d=designs[current], lod=states.far?'far':'near';
  const span=states.span&&(d.type==='rail_station_elevated'||d.type==='hsr_station_elevated')?spanningStations[d.type]:undefined;
  const geometry=bake(span??d.draw,{lod,mirrored:states.mirror,open:!!d.portal&&states.open});
  geometry.setAttribute('electric',new THREE.InstancedBufferAttribute(new Float32Array([states.power?0:1]),1));
  mesh=new THREE.InstancedMesh(geometry,material[lod],1);
  mesh.setMatrixAt(0,new THREE.Matrix4());
  mesh.castShadow=mesh.receiveShadow=true;
  scene.add(mesh);
  const wet=['marina_docks_small','pier_large'].includes(d.type);
  base.position.y=wet?-.055:-.001;
  base.material.color.setHex(wet?0x3f8796:(states.dark?0x627889:0xd9e1d7));
  const top=geometry.boundingBox!.max.y;
  radius=Math.max(top*1.04,d.size);
  night.value=+states.dark;
  sun.color.setHex(states.dark?0xa9c8ff:0xfff1de);
  sun.intensity=states.dark?1.12:2.55;
  ambient.color.setHex(states.dark?0x91b7ee:0xe9f5ff);
  ambient.groundColor.setHex(states.dark?0x44567c:0xe0d4c2);
  ambient.intensity=states.dark?.89:1.75;
  sun.position.set(-2.2*radius,3.8*radius,2.4*radius);
  sun.target.position.set(0,0,0);
  const l=radius*.94;
  Object.assign(sun.shadow.camera,{left:-l,right:l,top:l,bottom:-l,near:.01,far:radius*8});
  sun.shadow.camera.updateProjectionMatrix();
  scene.background=new THREE.Color(states.dark?0x132339:0xc2d6e2);
  if(!renderMode){
    const src=refs[d.type];
    ref.style.display=src?'block':'none';
    if(src) ref.src=src;
    get('info').textContent=d.atlas?[d.atlas.sheet,d.atlas.row,d.atlas.col].join(' · '):'高架层 · 程序绘制';
    get('stat').textContent=d.type+'   /   '+d.size+' × '+d.size+' 格   /   '+geometry.index!.count/3+' 三角形';
    (get('open') as HTMLButtonElement).disabled=!d.portal;
    get('span').hidden=!d.type.endsWith('_elevated');
    for(const key of Object.keys(states) as State[]) get(key).setAttribute('aria-pressed',String(states[key] && (key!=='open'||!!d.portal)));
    select.value=String(current);
  }
  draw();
}

function draw() {
  if(!mesh) return;
  const geometry=mesh.geometry, top=geometry.boundingBox!.max.y;
  const aspect=width/height;
  const camera=renderMode&&!states.low?ortho:perspective;
  const d=designs[current], c=Math.cos(turn),s=Math.sin(turn);
  const a=states.low?.106:pitch;
  target.set(c*panX*radius,top*(states.low?.407:.41)+panY*radius,-s*panX*radius);
  const direction=new THREE.Vector3(Math.cos(a)*s,Math.sin(a),Math.cos(a)*c);
  if(camera===ortho) {
    // Fit against the projected vertices, not a cube around the whole lot.
    ortho.position.copy(direction).multiplyScalar(radius*3);
    ortho.lookAt(0,0,0);
    ortho.updateMatrixWorld();
    const p=geometry.getAttribute('position'), v=new THREE.Vector3(), bounds=new THREE.Box3();
    for(let i=0;i<p.count;i++) bounds.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(ortho.matrixWorldInverse));
    const centre=bounds.getCenter(v), size=bounds.getSize(new THREE.Vector3());
    const h=Math.max(size.y,size.x/aspect)*.553;
    Object.assign(ortho,{left:centre.x-h*aspect,right:centre.x+h*aspect,top:centre.y+h,bottom:centre.y-h});
  } else {
    perspective.aspect=aspect;
    const dist=Math.max(radius*2.08,d.size*2.62/aspect)*zoom;
    camera.position.copy(direction).multiplyScalar(dist).add(target);
    camera.lookAt(target);
  }
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
}
function resize(){
  const scale=Math.min(2,window.devicePixelRatio);
  width=Math.round(canvas.clientWidth*scale);height=Math.round(canvas.clientHeight*scale);
  renderer.setSize(width,height,false);
  draw();
}

function sheets() {
  const close=mode==='detail', coast=mode==='shore';
  const indices=close?[1,2,3,4,5,6,7,10,15,16,18,37]:coast?[19,20,21,24,25,26,27,28,29,30,31,32]:designs.map((_,i)=>i);
  const cols=close?3:coast?4:5;
  width=close?570:coast?410:mode==='far'?260:378;
  height=close?360:coast?315:mode==='far'?185:277;
  const sheet=document.createElement('canvas'), gutter=3, legend=34;
  sheet.width=cols*(width+gutter)+gutter;
  sheet.height=Math.ceil(indices.length/cols)*(height+legend+gutter)+gutter;
  const ctx=sheet.getContext('2d')!;
  const dark=mode==='night';
  ctx.fillStyle=dark?'#122136':'#eff3ee';
  ctx.fillRect(0,0,sheet.width,sheet.height);
  renderer.setSize(width,height,false);
  states.dark=dark;
  states.far=mode==='far';
  states.low=close;
  states.open=!dark;
  states.mirror=dark;
  turn=dark?2.45:close?-.33:.67;
  pitch=dark?.49:.61;
  indices.forEach((j,i)=>{
    const x=gutter+i%cols*(width+gutter), y=gutter+Math.floor(i/cols)*(height+legend+gutter);
    current=j;
    if(close) {
      zoom=[.78,.78,.8,.82,.77,.94,.87,.79,1.08,.82,1.12,.87][i];
      turn=[.34,.42,-.19,.74,.49,-.68,1.21,.66,-.78,-.31,.26,-.53][i];
    }
    if(coast) {
      turn=[.38,-.74,2.52,-.72,2.71,-.19,.47,.74,.51,-.39,-.27,.39][i];
      pitch=[.32,.37,.31,.43,.32,.24,.21,.34,.23,.49,.21,.24][i];
    }
    populate();
    ctx.drawImage(canvas,x,y);
    ctx.font='600 15px system-ui, sans-serif';
    ctx.fillStyle=dark?'#dfefe9':'#243833';
    ctx.fillText(String(j+1).padStart(2,'0')+'   '+designs[j].label,x+10,y+height+22);
    ctx.font='12px monospace';
    ctx.fillStyle=dark?'#98c2c8':'#456562';
    ctx.fillText(String(mesh!.geometry.index!.count/3)+' △',x+width-75,y+height+22);
  });
  const result=document.createElement('output');
  result.textContent=sheet.toDataURL('image/png').split(',')[1];
  document.body.replaceChildren(result);
}

function app() {
  designs.forEach((d,i)=>select.appendChild(new Option(String(i+1).padStart(2,'0')+'  '+d.label,String(i))));
  const initial=designs.findIndex(d=>d.type===mode);
  if(initial>=0) current=initial;
  const reset=()=>{turn=.63;pitch=.54;zoom=1;panX=panY=0;states.low=false;populate()};
  const choose=(i:number)=>{
    current=(i+designs.length)%designs.length;
    states.open=false;
    location.hash=designs[current].type;
    reset();
  };
  select.onchange=()=>choose(Number(select.value));
  window.onhashchange=()=>{
    const i=designs.findIndex(d=>d.type===location.hash.slice(1));
    if(i>=0&&i!==current) choose(i);
  };
  get('next').onclick=()=>choose(current+1);
  get('prev').onclick=()=>choose(current-1);
  get('reset').onclick=reset;
  for(const key of Object.keys(states) as State[]) get(key).onclick=()=>{states[key]=!states[key];populate()};
  window.onkeydown=e=>{
    if(e.target===select) return;
    if(e.key==='ArrowRight') choose(current+1);
    if(e.key==='ArrowLeft') choose(current-1);
  };
  const drag=new Map<number,THREE.Vector2>();
  const scale=(factor:number)=>zoom=THREE.MathUtils.clamp(zoom*factor,.13,3.3);
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    drag.set(e.pointerId,new THREE.Vector2(e.clientX,e.clientY));
  };
  canvas.onpointerup=canvas.onpointercancel=e=>drag.delete(e.pointerId);
  canvas.onpointermove=e=>{
    const from=drag.get(e.pointerId);
    if(!from) return;
    const next=new THREE.Vector2(e.clientX,e.clientY);
    const dx=e.clientX-from.x,dy=e.clientY-from.y;
    if(drag.size>1) {
      const other=Array.from(drag.values()).find(v=>v!==from)!;
      scale(from.distanceTo(other)/Math.max(1,next.distanceTo(other)));
    } else if(e.shiftKey) {
      panX-=dx*zoom/canvas.clientHeight;
      panY+=dy*zoom/canvas.clientHeight;
    } else {
      turn-=dx*.009;
      pitch=THREE.MathUtils.clamp(pitch+dy*.008,.015,1.56);
    }
    drag.set(e.pointerId,next);
    draw();
  };
  canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(e.deltaY*.0012));draw()};
  new ResizeObserver(resize).observe(canvas);
  resize();
  populate();
}
if(renderMode) sheets(); else app();

// Smoke test the compressed file with the same controls used interactively.
if(mode==='check') {
  function pick(type:string) {
    select.value=String(designs.findIndex(d=>d.type===type));
    select.dispatchEvent(new Event('change'));
    if(designs[current].type!==type) throw Error(type);
  }
  pick('bus_terminal');
  const closed=mesh!.geometry.index!.count;
  get('open').click();
  if(mesh!.geometry.index!.count>=closed) throw Error('Door state');
  pick('rail_station_elevated');
  get('span').click();
  const positions=mesh!.geometry.getAttribute('position');
  let lift=false;
  for(let i=0;i<positions.count;i++) {
    if(positions.getY(i)>=.27) continue;
    if(Math.min(Math.abs(positions.getX(i)),Math.abs(positions.getZ(i)))<=.31) throw Error('Road span');
    lift=true;
  }
  if(!lift||!states.span) throw Error('Station lift');
  pick('lighthouse');
  get('dark').click();
  const day=canvas.toDataURL();
  get('power').click();
  if(canvas.toDataURL()===day) throw Error('No power response');
  get('mirror').click();
  get('far').click();
  if(mesh!.material!==material.far||!states.mirror) throw Error('LOD');
  const result=document.createElement('output');
  result.textContent=canvas.toDataURL().split(',')[1];
  document.body.replaceChildren(result);
}
