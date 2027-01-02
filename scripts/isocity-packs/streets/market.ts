import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';
import { Service, concessions, type Station, waiting } from '@/components/game/roam/assetPacks/streets/service';
import { district, terrace, traffic, tables } from './square';
import { foley } from './foley';
import { people } from './people';
import { boardAnchor } from './board';
import { lightLayers } from './lighting';
import { waitingGuest, leaving, servicePose } from './action';
import { workstation, selection } from './counter';

const keys=Object.keys(concessions) as Station[];
const palette=[0xcc5740,0xffd77e,0x317763,0xeee1bc];

function plaza(){
  // A pedestrian square, leaving an unobstructed strip across +Z for the queue.
  return bake(k=>{
    function place(id:string,x:number,z:number,yaw=0) {
      k.at(x,0,z,yaw,()=>selection(id).draw(k));
    }
    k.box(3.55,-.116,0,25,.232,35,0xbfb5a4,'pave');
    terrace(k);
    for(const s of [-1,1]) {
      k.box(0,.002,4.4*s,17.8,.004,.191,0x918b77,'pave');
      k.box(0,.002,4.71*s,17.8,.004,.083,0x918b77,'pave');
      place('lamp_double',s*3.13,-1.272,.29*s);
      place('planter_flowers',s<0?-2.844:5.329,s<0?-.493:1.021);
      place('planter_barrel',s*5.247,-.926);
      place('street_bollard',-8.762,s*1.728);
      place('lamp_vintage',s*5.012,5.81);
      place('planter_tower',s*7.838,3.407);
      place('bench_park',s*4.156,-.831);
    }
    place('kiosk_candy',-4.389,-8.311,.038);
    place('kiosk_souvenir',4.548,-8.14,-.045);
    place('kiosk_emporium',-21.31,-.154,Math.PI/2);
    place('kiosk_apparel',12.314,-.117,-Math.PI/2);
    place('kiosk_camera',-3.626,10.834,Math.PI);
    place('kiosk_plush',4.792,10.834,Math.PI);
    place('signpost_map',-6.423,-.859,.291);
    place('bin_ornate',5.907,-.449,.45);
    place('signpost',-.324,-4.491,.024);
    for(let i=0;i<18;i++) {
      const px=i*.83-7.47,py=3.423+.017*(i-9)**2;
      k.beam(px,py,-3.76,px+.83,3.423+.017*(i-8)**2,-3.76,.019,0x403a32,'metal');
      k.drum(px,py-.033,-3.76,.075,.069,0x3e3836,'metal',.075,7);
      k.ball(px,py-.119,-3.76,.126,.152,.126,0xffdc92,'lit');
      const flag:[number,number,number][]=[[px+.19,py,-3.76],[px+.414,py-.39,-3.716],[px+.641,py,-3.76]];
      k.face(flag,palette[i%4]);
      k.face(flag.reverse(),palette[i%4]);
    }
  });
}

export function marketScene(renderer:THREE.WebGLRenderer,initial:Station){
  const scene=new THREE.Scene(),clock={value:0};
  const cam=new THREE.PerspectiveCamera(36,1,.019,76);
  const orbit=new OrbitControls(cam,renderer.domElement);
  orbit.minDistance=.53;
  orbit.maxDistance=10.4;
  orbit.maxPolarAngle=Math.PI*.495;
  orbit.enablePan=false;
  const sun=new THREE.DirectionalLight(0xffe6bc,2.14);
  sun.position.set(6.6,7.53,4.54);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.bias=-.00023;
  sun.shadow.normalBias=.009;
  Object.assign(sun.shadow.camera,{near:1,far:26,left:-6,right:6,top:6,bottom:-6});
  sun.shadow.camera.updateProjectionMatrix();
  const sky=new THREE.HemisphereLight(0xdff1ff,0xd7b9a2,1.73);
  const rim=new THREE.DirectionalLight(0xffedcd,.674);
  rim.position.set(-5,4,-3);
  const lights=[-1,0,1].map(x=>{
    const point=new THREE.PointLight(0xffdb94,0,6,2);
    point.position.set(x*3.13,x?2.978:3.433,x?-1.27:1.04);
    scene.add(point);
    return point;
  });
  const mat=createRealisticMaterial(clock);
  const backdrop=new THREE.Mesh(plaza(),mat);
  backdrop.scale.setScalar(20);
  backdrop.receiveShadow=backdrop.castShadow=true;
  scene.add(backdrop,sun,sky,rim);
  const horizon=new THREE.Mesh(bake(district,{lod:'far'}),createRealisticMaterial(clock,true));
  horizon.scale.setScalar(20);
  scene.add(horizon);
  const passing=traffic(scene,mat);
  const layers=lightLayers(scene);
  const cast=people(scene,layers.shadow);
  let s=new Service(initial), desk=workstation(scene,s,mat);
  let exitTime=Infinity,last=-1,previousFlavor=0,view=0;

  function lighting(dusk:boolean){
    clock.value=+dusk;
    const c=dusk?0x20344c:0xc9dfe9;
    scene.background=new THREE.Color(c);
    scene.fog=new THREE.FogExp2(c,dusk?.038:.026);
    sky.intensity=dusk?.502:1.371;
    sun.intensity=dusk?.572:2.35;
    sun.color.setHex(dusk?0x8db6ed:0xffe0b0);
    rim.intensity=dusk?.382:.712;
    for(const light of lights) light.intensity=dusk?8.88:0;
  }
  lighting(false);

  function camera(n=view){
    view=n;
    const [x,y,z]=s.menu.pickup;
    const r=cam.aspect<.87;
    const ticket=s.station==='kiosk_ticket';
    orbit.target.set(x*.68,y+.022,z+.291);
    if(view===0){
      cam.fov=r?46:35;
      if(ticket) {
        cam.position.set(r?-2.813:-2.146,2.073,z+(r?6.394:4.981));
        orbit.target.set(-.42,1.572,z+.46);
      }else if(s.station==='food_coffee'){
        // See over the card reader and along the gap in front of the grinder.
        cam.position.set(x+(r?5.541:3.983),r?4.186:3.428,z+(r?1.693:1.168));
        orbit.target.set(x*.68,y+.022,z+.326);
      } else {
        cam.position.set(x*.62+(r?5.634:4.38),r?3.116:2.431,z+(r?2.531:2.193));
        orbit.target.set(x*.715,y+.013,z+.428);
      }
    }else if(view===1){
      cam.fov=r?62:52;
      if(ticket){
        cam.position.set(-.591,1.684,.849);
        orbit.target.set(.111,1.357,2.19);
      }else if(s.station==='food_coffee'){
        cam.position.set(-.979,r?2.192:2.012,r?-1.42:-.982);
        orbit.target.set(-.12,1.228,-.159);
      }else{
        cam.position.set(x+.781,y+1.029,z-(r?1.912:1.566));
        orbit.target.set(x-.183,y+.235,z-.062);
      }
    }else if(view===2){
      cam.fov=39;
      cam.position.set(x+1.506,7.777,z+2.031);
      orbit.target.set(x*.56,1,z+.61);
    }else if(view===5){
      cam.fov=r?57:42;
      cam.position.set(x+(ticket?-.457:.556),y+.614,z+.44);
      orbit.target.set(x,y+.086,z-.063);
    }else if(view===6){
      // A low reverse angle on the left pavement for the end of the recorded sale.
      cam.fov=36;
      cam.position.set(-5.644,1.713,.24);
      orbit.target.set(-2.772,1.271,1.187);
    }else if(view===4){
      cam.fov=r?57:37;
      cam.position.set(x+(r?5.156:4.726),1.647,z+(r?1.575:1.247));
      orbit.target.set(x-.105,1.159,z+.293);
    }else{
      cam.fov=44;
      cam.position.set(x-2.962,y+1.128,z+3.493);
      orbit.target.set(x*.4,y+.256,z+.036);
    }
    cam.updateProjectionMatrix();
    orbit.update();
  }
  function resize(w:number,h:number,ratio:number){
    renderer.setPixelRatio(ratio);
    renderer.setSize(w,h,true);
    cam.aspect=w/h;
    camera();
  }
  function change(id:Station){
    const wasAuto=s.automatic;
    desk.dispose();
    s=new Service(id);
    s.automatic=wasAuto;
    desk=workstation(scene,s,mat);
    exitTime=Infinity;
    last=-1;
    camera();
  }

  function paint(){
    if(last!==s.served){
      if(last>=0) exitTime=s.clock-s.elapsed;
      last=s.served;
    }
    const a=servicePose(s);
    const [x,,z]=s.menu.pickup;
    const t=s.clock;
    const age=t-exitTime+1.27;
    passing(t);
    layers.begin(s.station==='kiosk_ticket',s.station==='food_tropical');
    const [signX,signZ]=boardAnchor(s);
    layers.shadow(signX,signZ,1.358,1.342);
    cast.begin();
    cast.person(a.staff,t);
    cast.person(a.lead,t);
    let departed;
    if(Number.isFinite(age)&&age<12.271){
      const guest=leaving(x,z,s.served-1,age,s.menu.kind==='coffee');
      cast.person(guest.pose,t);
      departed={position:guest.item,flavor:previousFlavor,tilt:-guest.sip*.859};
    }else previousFlavor=s.flavor;
    desk.update(a,departed);
    for(let i=1;i<=3;i++)cast.person(waitingGuest(s,i),t);
    // Neighbours at rest and two independent through-routes behind the stand.
    for(const side of [-1,1]){
      const x=side*4.156;
      cast.person({x,z:-.808,id:side<0?6:5,yaw:0,seated:true,nod:.21+.11*Math.cos(t),
        left:{at:[x+.141,.777,-.558],weight:1},right:{at:[x-.135,.76,-.574],weight:1}},t);
      const distance=((t*(side>0?1.173:1.038)+(side<0?6:13))%18)-9;
      cast.person({x:distance*side,z:side>0?-2.585:-3.392,id:side<0?9:4,
        yaw:side*Math.PI/2,step:distance*5.743,speed:1},t);
    }
    for(const [i,[tx,tz]] of tables.entries()){
      if(i===1)continue;
      for(const side of [-1,1]){
        const seat=tx+side*.673;
        cast.person({x:seat,z:tz,id:i+(side<0?4:6),yaw:-side*Math.PI/2,seated:true,
          nod:.116+.087*Math.sin(t*2.186+i+side),look:.163*Math.sin(.82*t+side),
          left:{at:[tx+side*.36,.82,tz+side*.162],weight:1},
          right:{at:[tx+side*.33,.844+.059*Math.sin(1.472*t+side),tz-side*.136],weight:1}},t);
      }
    }
    cast.finish();
    layers.finish(cam,clock.value);
    renderer.render(scene,cam);
    return a;
  }
  orbit.addEventListener('change',()=>{if(s.paused) paint();});
  const screen=new THREE.Vector3();
  return {
    change,lighting,camera,resize,paint,
    advance(dt:number){
      const count=s.served,old=s.flavor;
      s.tick(dt);
      if(s.served!==count) previousFlavor=old;
    },
    get state(){return s;},
    project(p:[number,number,number]){
      screen.set(...p).project(cam);
      return [(screen.x+1)*50,(1-screen.y)*50,screen.z];
    },
  };
}

type Scene=ReturnType<typeof marketScene>;
function capture(world:Scene,renderer:THREE.WebGLRenderer,sheet:string){
  const all=sheet==='stalls';
  const frames:[Station,number,number,boolean][]=[
    ['food_coffee',3.65,4,false],['food_coffee',7.201,1,false],['food_coffee',11.866,0,false],
    ['food_icecream',8.01,0,false],['food_burger',6.26,3,false],['kiosk_ticket',2.134,0,true],
    ['food_coffee',4.82,4,true],['food_coffee',8.49,2,false],
  ];
  const plates:typeof frames=[
    ['food_burger',11.046,5,false],['food_sushi',9.4,5,false],
    ['food_waffle',9.16,5,false],['food_icecream',9.14,5,false],
    ['food_coffee',11.94,5,false],['food_coffee',15.74,6,false],
  ];
  const list=all?keys.map((k):typeof frames[number]=>[k,6.674,0,false]):sheet==='plates'?plates:frames;
  const cols=all?4:2,w=all?456:821,h=all?291:474;
  const result=document.createElement('canvas');
  result.width=w*cols;
  result.height=h*Math.ceil(list.length/cols);
  const ctx=result.getContext('2d')!;
  world.resize(w,h,1);
  list.forEach(([id,t,index,night],i)=>{
    world.change(id);world.camera(index);world.lighting(night);
    if(index===6){
      world.paint();
      world.advance(14.4);
      world.paint();
      world.advance(t-14.4);
    }else world.advance(t);
    world.paint();
    ctx.drawImage(renderer.domElement,(i%cols)*w,Math.floor(i/cols)*h);
  });
  document.body.textContent='CAPTURE'+result.toDataURL('image/webp',.94)+'END';
}

export function market(renderer:THREE.WebGLRenderer,sheet:string|null){
  const id=new URLSearchParams(location.search).get('stall') as Station;
  const world=marketScene(renderer,keys.includes(id)?id:'food_coffee');
  if(sheet) capture(world,renderer,sheet);
  else live(world,renderer.domElement);
}

function live(world:Scene,canvas:HTMLCanvasElement){
  const ui=document.querySelector<HTMLElement>('#market')!;
  document.body.classList.add('inMarket');
  ui.hidden=false;
  const get=(id:string)=>document.getElementById(id)!;
  const stage=get('plaza');
  stage.prepend(canvas);
  const btn=(id:string)=>get(id) as HTMLButtonElement;
  const picker=get('stall') as HTMLSelectElement;
  for(const key of keys) picker.add(new Option(selection(key).label,key));
  picker.value=world.state.station;
  const books=new Map<Station,{served:number;sales:number}>();
  const frames=['街景','操作台','俯看','顾客侧','平视','取餐区'];
  let camera=0,night=false,followMachine=false;
  for(const [i,name] of frames.entries()) {
    const button=document.createElement('button');
    button.textContent=name;
    button.onclick=()=>{followMachine=false;camera=i;world.camera(i);update();};
    get('cameras').append(button);
  }

  let effects:ReturnType<typeof foley>|undefined,sound=false;
  const syncAudio=()=>effects?.active(sound&&!document.hidden&&!world.state.paused);
  if(!window.AudioContext)btn('sound').hidden=true;
  btn('sound').onclick=()=>{
    effects??=foley();
    sound=!sound;
    btn('sound').textContent=sound?'关声音':'开声音';
    btn('sound').setAttribute('aria-pressed',String(sound));
    syncAudio();
  };
  document.addEventListener('visibilitychange',syncAudio);
  function act(choice?:number){
    const s=world.state;
    if(s.paused) return;
    if(s.togglePump()){update();return;}
    if(!waiting(s.phase)) return;
    s.automatic=false;
    s.act(choice);
    if(s.pumpControl&&camera===0){
      followMachine=true;
      camera=1;
      world.camera(camera);
    }
    update();
  }
  function restoreView(){
    if(!followMachine)return;
    followMachine=false;
    camera=0;
    world.camera(camera);
  }
  btn('auto').onclick=()=>{
    const s=world.state;
    s.automatic=!s.automatic;
    s.paused=false;
    syncAudio();
    s.mistake=false;
    update();
  };
  btn('pause').onclick=()=>{
    world.state.paused=!world.state.paused;
    syncAudio();
    update();
    world.paint();
  };
  btn('night').onclick=()=>{night=!night;world.lighting(night);update();world.paint();};
  btn('again').onclick=()=>{restoreView();world.change(world.state.station);syncAudio();update();};
  picker.onchange=()=>{
    restoreView();
    const old=world.state;
    books.set(old.station,{served:old.served,sales:old.sales});
    const id=picker.value as Station;
    world.change(id);
    syncAudio();
    const ledger=books.get(id);
    if(ledger) Object.assign(world.state,ledger);
    update();
  };
  btn('first').onclick=()=>act(0);
  btn('second').onclick=()=>act(1);
  btn('pin').onclick=()=>act();
  window.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLButtonElement||e.repeat)return;
    if(e.key==='1'||e.key==='2') act(Number(e.key)-1);
    if(e.code==='Space'){e.preventDefault();if(world.state.phase!=='recipe') act();}
  });

  function update(){
    const s=world.state;
    const p=s.phase,choose=p==='recipe',pump=s.pumpControl,busy=(!waiting(p)&&!pump)||s.paused;
    const brew=s.pumpPaused?(s.elapsed?'继续萃取':'启动萃取'):'暂停萃取';
    const status={
      approach:'顾客正在上前',order:'等候收款',payment:'顾客正在感应付款',recipe:'请选择顾客点的品项',
      preparing:'店员正在'+s.menu.verb,ready:'已备好，请交给顾客',handover:'顾客正在取走商品',depart:'已交付，下一位请上前',
    };
    if(s.dose)status.preparing=(s.pumpPaused?(s.elapsed?'已停泵':'等待开机'):'萃取中')+' · '+Math.round(s.millilitres)+' / '+s.dose+' mL';
    const action=p==='order'?'收款 ¥'+s.price:p==='ready'?(s.menu.kind==='ticket'?'递票':'交给顾客'):s.paused?'已暂停':pump?brew:status[p];
    get('note').textContent=s.paused?'营业暂停':s.mistake?'与订单不符，请重新选择':s.automatic&&choose?'店员正在核对订单':status[p];
    get('note').classList.toggle('warn',s.mistake);
    get('item').textContent=s.item;
    get('order').textContent='NO. '+String(s.served+1).padStart(3,'0')+'　¥'+s.price;
    get('total').textContent=s.served+' 单　¥'+s.sales;
    btn('first').textContent=choose?s.menu.choices[0]:action;
    btn('first').disabled=busy;
    btn('second').hidden=!choose;
    btn('second').disabled=busy;
    btn('second').textContent=s.menu.choices[1];
    btn('pin').hidden=busy||choose;
    btn('pin').textContent=pump?brew:p==='order'?'收款':s.menu.kind==='ticket'?'递票':'交付';
    btn('auto').textContent=s.automatic?'我来操作':'自动营业';
    btn('night').textContent=night?'白天':'夜景';
    btn('pause').textContent=s.paused?'继续':'暂停';
    get('state').textContent=s.paused?'暂停中':s.automatic?'自动营业':'手动营业';
    get('state').classList.toggle('manual',!s.automatic);
    const buttons=get('cameras').children;
    for(let i=0;i<buttons.length;i++) buttons[i].setAttribute('aria-pressed',String(i===camera));
  }
  function resize(){
    world.resize(stage.clientWidth,stage.clientHeight,Math.min(devicePixelRatio,1.6));
    world.paint();
  }
  update();resize();
  window.addEventListener('resize',resize);
  let last=0;
  function animate(ms:number){
    requestAnimationFrame(animate);
    if(document.hidden||ms-last<1000/45)return;
    const dt=Math.min(.09,(ms-last)/1000);
    last=ms;
    const s=world.state,p=s.phase,pump=s.pumpControl,ml=Math.round(s.millilitres);
    if(s.paused)return;
    world.advance(dt);
    if(sound)effects?.update(s);
    if(p!==s.phase||s.pumpControl!==pump||ml!==Math.round(s.millilitres)){
      if(s.phase==='ready')restoreView();
      update();
    }
    const a=world.paint();
    get('progress').style.transform='scaleX('+s.progress+')';
    if(!btn('pin').hidden){
      const point=s.pumpControl?a.tool:s.phase==='order'?a.cashier:a.item;
      const [x,y,z]=world.project(point);
      const pin=btn('pin');
      pin.style.visibility=z>1||z<-1||x<6||x>94||y<17||y>96?'hidden':'visible';
      pin.style.left=x+'%';pin.style.top=y+'%';
    }
  }
  requestAnimationFrame(animate);
}
