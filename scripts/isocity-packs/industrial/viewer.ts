import * as T from 'three';
import { createDemo } from './demo';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { designs,variants,type IndustrialDesign } from '@/components/game/roam/assetPacks/industrial';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';

declare const references:Record<string,string>;
const all=[...designs,...variants];
const main=document.querySelector('main')!;
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:false});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const stage=new T.Scene(), sky=new T.HemisphereLight(0xfffdfa,0xcac1b2,1.63);
const sun=new T.DirectionalLight(0xffedce,2.35);
sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.normalBias=.001;
sun.shadow.bias=-.0002;
sun.shadow.radius=2;
const bounce=new T.DirectionalLight(0xc5ddf7,.65);
bounce.position.set(1,1,-1.8);
stage.add(sky,sun,bounce);
const bg=new T.MeshStandardMaterial({color:0xc2cec7,roughness:1});
const ground=new T.Mesh(new T.PlaneGeometry(200,200),bg);
ground.rotation.x=-Math.PI/2;
ground.position.y=-.0004;
ground.receiveShadow=true;
stage.add(ground);
const night={value:0},near=createRealisticMaterial(night),far=createRealisticMaterial(night,true);
const camera=new T.PerspectiveCamera(29,1,.003,144);
let model:T.Mesh|undefined;
type View='day'|'street'|'night'|'reverse'|'far'|'detail';
const btn=(id:string)=>document.getElementById(id) as HTMLButtonElement;
const sceneColor=new T.Color();
function install(d:IndustrialDesign,distant:boolean,mirrored:boolean,open:boolean,dusk:boolean){
  if(model) {stage.remove(model); model.geometry.dispose();}
  const geometry=bake(d.draw,{lod:distant?'far':'near',open,mirrored});
  model=new T.Mesh(geometry,distant?far:near);
  model.castShadow=model.receiveShadow=true;
  model.userData.mirrored=mirrored;
  stage.add(model);
  night.value=dusk?1:0;
  sky.color.set(dusk?0x9dbff0:0xfffdfa);
  sky.groundColor.set(dusk?0x829ac5:0xb8b3a5);
  sky.intensity=dusk?.72:1.75;
  sun.color.set(dusk?0x9abff9:0xffedcf);
  sun.intensity=dusk?.51:2.43;
  bounce.intensity=dusk?.36:.72;
  sun.position.set(-2.87*d.size,4.35*d.size,2.31*d.size);
  const clip=Math.max(d.size,geometry.boundingBox!.max.y)*1.13;
  Object.assign(sun.shadow.camera,{left:-clip,right:clip,top:clip,bottom:-clip,near:.02,far:16*clip});
  sun.shadow.camera.updateProjectionMatrix();
  stage.background=sceneColor.set(dusk?0x1d3249:0xd9e4e6);
  bg.color.set(dusk?0x4c6984:0xc2cdd0);
  return geometry.index!.count/3;
}

// Project actual vertices onto the image axes so tall chimneys and flat fields have comparable margins.
function frame(d:IndustrialDesign,view:View,aspect:number,padding=1.16){
  const g=model!.geometry;
  const pos=g.attributes.position;
  const h=g.boundingBox!.max.y;
  const center=new T.Vector3(0,h*.45,0);
  camera.aspect=aspect;
  camera.fov=view==='street'?55:29;
  if(view==='street'||view==='detail'){
    const a=(d.portal?.u??0)*(model!.userData.mirrored?-1:1), z=d.portal?.v??d.size*.18;
    const dist=view==='detail'?.58:d.type==='windmill'?1.32:d.type==='watermill'?1.11:.93;
    center.set(a,d.type==='windmill'?.49:d.type==='watermill'?.32:Math.max(.064,Math.min(.24,h*.28)),z);
    camera.position.set(a+dist*.33,view==='street'?.089:.37,z+dist);
  } else {
    const dir=view==='reverse'?new T.Vector3(-1,.62,-1.27):
      new T.Vector3(.95,h<.4?.99:.79,1.32);
    dir.normalize();
    camera.position.copy(dir).multiplyScalar(5).add(center);
    camera.lookAt(center); camera.updateMatrixWorld();
    const transform=camera.quaternion.clone().invert();
    const p=new T.Vector3();
    const span=Math.tan(camera.fov*Math.PI/360);
    let distance=0;
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).sub(center).applyQuaternion(transform);
      distance=Math.max(distance,p.z+padding*Math.max(Math.abs(p.x)/aspect,Math.abs(p.y))/span);
    }
    camera.position.copy(center).addScaledVector(dir,distance);
  }
  camera.lookAt(center); camera.updateProjectionMatrix();
  return center;
}
function render(){
  // Keep the paving distinct from the grass when the camera backs away
  // to fit a large site. Restore close clipping for street-level inspection.
  const sphere = model?.geometry.boundingSphere;
  const nearClip = sphere ? Math.max(.003, (camera.position.distanceTo(sphere.center)-sphere.radius)*.1) : .003;
  if (camera.near !== nearClip) {
    camera.near = nearClip;
    camera.updateProjectionMatrix();
  }
  renderer.render(stage,camera);
}

function gallery(){
  main.appendChild(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.maxPolarAngle=Math.PI*.499;
  controls.minDistance=.085;
  controls.addEventListener('change',render);
  const select=document.querySelector('select')!;
  all.forEach((d,i)=>select.add(new Option(String(i+1).padStart(2,'0')+'　'+d.label+(i>=52?' · 变体':''),String(i))));
  const initial=all.findIndex(d=>d.type===location.hash.slice(1));
  select.selectedIndex=initial<0?all.findIndex(d=>d.type==='sawtooth_factory'):initial;
  let mode:View='day',distant=false,mirrored=false,open=false,dusk=false;
  const active=(id:string,state:boolean)=>{
    btn(id).classList.toggle('on',state);
    btn(id).setAttribute('aria-pressed',String(state));
  };
  const demo=createDemo(stage);
  const scrub=document.getElementById('progress') as HTMLInputElement;
  let running=false,paused=false,first=false,progress=0,previous=0,raf=0;
  function paint(){
    if(running) {
      const state=demo.sample(all[select.selectedIndex],mirrored,progress,first,dusk);
      if(first) {
        camera.position.copy(state.palm);
        camera.lookAt(state.look);
      }
      btn('phase').textContent=state.label;
      scrub.value=String(Math.round(progress*1000));
    }
    render();
  }
  function tick(now:number){
    raf=0;
    if(!running||paused)return;
    if(previous)progress=(progress+Math.min(80,now-previous)/18000)%1;
    previous=now;
    paint();
    raf=requestAnimationFrame(tick);
  }
  function play(){
    previous=0;
    btn('pause').textContent=paused?'继续':'暂停';
    if(raf)cancelAnimationFrame(raf);
    if(running&&!paused)raf=requestAnimationFrame(tick);
  }
  function fit(){
    const w=main.clientWidth,h=main.clientHeight;
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
    renderer.setSize(w,h);
    const d=all[select.selectedIndex];
    if(running){
      const x=d.portal!.u*(mirrored?-1:1), z=d.portal!.v, apron=d.size*.5-z;
      camera.aspect=w/h;
      camera.fov=first?76:w<720?52:39;
      camera.updateProjectionMatrix();
      controls.target.set(x,.081,z+apron*.32);
      const distance=Math.max(.79,apron+.37)*(w<720?1.22:1);
      camera.position.set(x+distance*(mirrored?-.29:.29),.14+distance*.21,z+distance);
    }else controls.target.copy(frame(d,mode,w/h,w<720?1.19:1.13));
    // The full 18×18 power station needs more than 32 tiles even on desktop.
    controls.maxDistance=Math.max(32,camera.position.distanceTo(controls.target)*1.5);
    camera.far=Math.max(144,controls.maxDistance+2*d.size);
    camera.updateProjectionMatrix();
    controls.enabled=!first;
    controls.update(); paint();
  }
  function show(reset=true){
    const d=all[select.selectedIndex];
    if(!d.portal) {open=false;running=false;}
    if(!running){first=false;demo.hide();}
    document.body.classList.toggle('playing',running);
    btn('motion').hidden=!running;
    btn('demo').disabled=!d.portal;
    btn('demo').textContent=running?'退出演示':'作业演示';
    btn('pov').textContent=first?'自由观察':'工人视角';
    active('demo',running);
    active('pov',first);
    play();
    const tris=install(d,distant,mirrored,open||running,dusk);
    document.querySelector('h1')!.textContent=d.label;
    btn('feature').textContent=d.feature;
    btn('meta').textContent=d.type+'　'+d.size+' × '+d.size+' 格';
    btn('count').textContent=tris.toLocaleString('zh-CN')+' 个建筑三角形　·　'+d.grade+'　·　'+(running?'单地块演示':d.portal?'可切换门态':'无可切换门洞');
    document.querySelector('img')!.src=references[d.id];
    document.querySelector('figcaption')!.textContent='原图 · '+d.atlas.sheet+' '+d.atlas.row+'/'+d.atlas.col;
    document.body.classList.toggle('night',dusk);
    btn('door').disabled=!d.portal||running;
    for(const id of ['far','street','back'])btn(id).disabled=running;
    active('door',open); active('night',dusk); active('mirror',mirrored);
    active('far',distant); active('street',mode==='street'); active('back',mode==='reverse');
    if(reset) fit(); else paint();
  }
  btn('demo').onclick=()=>{
    running=!running;
    first=paused=distant=open=false;
    progress=0;mode='day';
    show();
  };
  btn('pause').onclick=()=>{paused=!paused;play();};
  scrub.oninput=()=>{progress=Number(scrub.value)/1000;paused=true;play();paint();};
  btn('pov').onclick=()=>{
    first=!first;active('pov',first);
    btn('pov').textContent=first?'自由观察':'工人视角';
    fit();
  };
  btn('door').onclick=()=>{open=!open;show(false);};
  btn('night').onclick=()=>{dusk=!dusk;show(false);};
  btn('far').onclick=()=>{distant=!distant;show(false);};
  btn('mirror').onclick=()=>{mirrored=!mirrored;show(running||mode==='street');};
  btn('street').onclick=()=>{mode=mode==='street'?'day':'street';show();};
  btn('back').onclick=()=>{mode=mode==='reverse'?'day':'reverse';show();};
  btn('reset').onclick=()=>{mode='day';running=distant=mirrored=open=dusk=false;show();};
  const go=(n:number)=>{select.selectedIndex=(select.selectedIndex+n+all.length)%all.length;show();};
  btn('prev').onclick=()=>go(-1);btn('next').onclick=()=>go(1);
  document.onkeydown=e=>{
    if(e.target===select||e.target===scrub)return;
    if(e.key==='ArrowRight')go(1);
    if(e.key==='ArrowLeft')go(-1);
  };
  select.onchange=()=>show();
  new ResizeObserver(fit).observe(main);
  running=location.search==='?activity';
  show();
}

function proof(){
  const standard=designs.filter(d=>d.type!=='eco_factory');
  const get=(types:string)=>types.split(' ').map(t=>designs.find(d=>d.type===t)!);
  const front=get('sawtooth_factory warehouse chemical_plant grain_silo windmill farm_greenhouse water_treatment nuclear_plant');
  const scenes:[string,string,IndustrialDesign[],View,number,number][]=[
    ['industry','工业与仓储',[...standard.slice(0,15),...get('eco_factory')],'day',4,394],
    ['farm','农业与牧场',standard.slice(15,41),'day',5,336],
    ['water','水电、回收与物流',standard.slice(41),'day',5,356],
    ['variants','等级和位置变体',variants.filter(d=>!d.id.match(/:farm[01]/)),'day',4,362],
    ['night','夜间照明',get('sawtooth_factory warehouse chemical_plant industrial_complex farm_greenhouse farmhouse desalination_plant farmers_market'),'night',4,404],
    ['street','街面视角 · 开门',get('sawtooth_factory warehouse chemical_plant windmill farm_greenhouse farmers_market dairy_barn watermill'),'street',3,476],
    ['reverse','背面 · 镜像',front,'reverse',4,404],
    ['far','远景几何',front,'far',4,404],
  ];
  renderer.setPixelRatio(1);
  const results:string[]=[];
  for(const [name,title,entries,mode,cols,w] of scenes){
    const dark=mode==='night',h=Math.round(w*.75);
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!;
    const head=80,space=12;
    canvas.width=(w+space)*cols+space;
    canvas.height=head+Math.ceil(entries.length/cols)*(h+44+space);
    ctx.fillStyle=dark?'#132336':'#f6f6f0';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle=dark?'#f2eee2':'#163c40';
    ctx.font='600 28px system-ui';ctx.fillText('IsoCity　/　'+title,22,51);
    ctx.font='15px system-ui';ctx.fillText('INDUSTRIAL    ·    '+entries.length+' 款独立预览',canvas.width-270,48);
    renderer.setSize(w,h,false);
    for(const [i,d] of entries.entries()){
      const x=space+(i%cols)*(w+space),y=head+Math.floor(i/cols)*(h+44+space);
      const n=install(d,mode==='far',mode==='reverse',mode==='street',dark);
      frame(d,mode,w/h,1.12);
      render();
      ctx.drawImage(renderer.domElement,x,y,w,h);
      ctx.font='600 18px system-ui';ctx.fillText(d.label,x+5,y+h+28);
      ctx.font='14px system-ui';ctx.fillText(n+' 面',x+w-81,y+h+28);
    }
    results.push(name+'='+canvas.toDataURL('image/webp',.91));
    canvas.width=canvas.height=1;
  }
  if(renderer.getContext().isContextLost()) throw Error('WebGL context lost');
  document.body.textContent=results.join('\n');
}
if(location.search==='?proof')proof();else gallery();
