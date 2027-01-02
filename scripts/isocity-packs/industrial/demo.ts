import * as T from 'three';
import type { Pedestrian } from '@/components/game/types';
import type { VisitPose } from '@/components/game/entrances';
import type { IndustrialDesign } from '@/components/game/roam/assetPacks/industrial';
import { citizenGeometry, citizenMaterial, createCitizenModel } from '@/components/game/roam/citizenModel';
import { aisle, bayFor, clamp01, ease, isDispatchSite, shutter, walkOpening } from '@/components/game/roam/assetPacks/industrial/bay';
import { fleetVehicle } from '@/components/game/roam/assetPacks/industrial/fleet';
import { doorMotion, inTraffic, maneuver, seconds, stages, type Stage } from '@/components/game/roam/assetPacks/industrial/motion';

// A short, seekable demonstration using the game's body, doors and vehicle
// samplers. Coordinates in this group are relative to the primary threshold.
export function createDemo(scene:T.Scene) {
  const root=new T.Group();
  scene.add(root);
  const matrix=new T.Matrix4(), basis=new T.Matrix4(), color=new T.Color();
  function batch(geometry:T.BufferGeometry,capacity:number,mat:T.Material=new T.MeshStandardMaterial()) {
    const mesh=new T.InstancedMesh(geometry,mat,capacity);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count=0;
    root.add(mesh);
    return mesh;
  }
  const boxes=batch(new T.BoxGeometry(),280);
  const wheels=batch(new T.CylinderGeometry(.5,.5,1,16).rotateX(Math.PI/2),10);
  const skin=batch(citizenGeometry(),180,citizenMaterial());
  const lights=batch(new T.BoxGeometry(),8,new T.MeshBasicMaterial());
  const layers=[boxes,wheels,skin,lights];
  const lamp=new T.PointLight(0xffdea3,.065,.69);
  root.add(lamp);
  const worker={id:52,age:0,walkOffset:0,skinColor:'#d8a57b',shirtColor:'#ed8e28',
    pantsColor:'#24425c',hasHat:true,hatColor:'#ffb739',state:'walking'} as Pedestrian;
  function submit(mesh:T.InstancedMesh,tint:number|string) {
    if(mesh.count>=mesh.instanceMatrix.count) throw Error('Demo instance budget');
    mesh.setMatrixAt(mesh.count,matrix);
    mesh.setColorAt(mesh.count++,color.set(tint));
  }
  const citizen=createCitizenModel((m,c,round)=>{
    matrix.multiplyMatrices(basis,m);
    submit(round?skin:boxes,c);
  });
  const put=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>{
    matrix.makeScale(w,h,d).setPosition(x,y,z);
    submit(boxes,c);
  };
  const palm=new T.Vector3(), look=new T.Vector3();
  function hide(){root.visible=false;}
  function sample(d:IndustrialDesign,mirror:boolean,fraction:number,first:boolean,dark:boolean) {
    const bay=bayFor(d)!;
    const dispatch=isDispatchSite(d.type);
    const farm=d.type==='tractor_shed';
    const sign=mirror?-1:1;
    root.visible=true;
    root.position.set(sign*bay.u,bay.lift,bay.v);
    root.scale.x=sign;
    lamp.position.set(0,bay.height+.014,.065);
    lamp.visible=dark;
    for(const layer of layers) layer.count=0;
    const {apron,depth,walk}=bay;
    const drive={x:0,z:0,lift:0,dx:0,dz:1,apron,depth};
    const seq:Stage[]=dispatch?['loading','depart','outbound','returning','park','closing']
      :['returning','dock','unloading','leave','outbound'];
    const duration=(s:Stage)=>inTraffic(s)?2.5:seconds(s,drive);
    const total=bay.motor?seq.reduce((v,s)=>v+duration(s),0):12;
    const time=total*fraction;
    let left=time,stage=seq[0];
    for(const s of seq){
      stage=s;
      if(left<=duration(s))break;
      left-=duration(s);
    }
    const t=clamp01(left/duration(stage));
    const roadZ=apron+.5;
    // Concrete apron, dropped kerb, two lanes and dashed centreline.
    put(0,-.013,apron+.14,12,.023,.31,0xb7b5a8);
    put(0,-.017,roadZ,12,.016,.43,0x535f64);
    for(const s of [-1,1]){
      put(0,-.008,roadZ+s*.183,12,.0015,.008,0xece5ce);
      put(s*3.1,-.004,roadZ-.215,5.87,.011,.019,0xeee9dc);
    }
    for(let i=-21;i<=21;i++) put(.26*i,-.008,roadZ,.129,.0015,.007,0xf5ebca);
    aisle(put,bay);
    const inward=clamp01((fraction-.02)/.34),outward=clamp01((fraction-.61)/.34);
    const distance=apron+.22+depth*.74;
    const front=apron+.22-distance*(inward-outward);
    const turn=Math.PI*ease((fraction-.53)/.08);
    const walking=inward>0 && inward<1 || outward>0 && outward<1;
    const inside=front<0;
    const working=inward===1 && outward===0;
    worker.age=time;
    worker.walkOffset=(inward+outward)*distance*62;
    basis.makeRotationY(Math.PI/2-turn).scale(palm.setScalar(.001)).setPosition(walk,.001,front);
    citizen(worker,{inside,open:walkOpening(front),activity:working?'work':inside?'exit':'enter',
      entrance:{bay,door:'slide'}} as VisitPose,first,walking);
    let open=walkOpening(front);
    if(bay.motor){
      const incoming=stage==='returning'||stage==='park'||stage==='dock';
      const road={x:incoming?-.22:.22,z:roadZ+(incoming?-.093:.093),dx:incoming?-1:1,dz:0,lift:-.009,slope:0};
      if(inTraffic(stage))road.x+=3.8*(incoming?1-t:t);
      const pose=inTraffic(stage)?road:maneuver(stage,t,drive,road);
      open=Math.max(open,doorMotion(stage,t,drive));
      basis.makeRotationY(Math.atan2(-pose.dz,pose.dx)).setPosition(pose.x,pose.lift+.001,pose.z);
      fleetVehicle((c,l,h,w,y,x=0,z=0,tyre=false)=>{
        matrix.makeScale(l,h,w).setPosition(x,y,z).premultiply(basis);
        submit(tyre?wheels:boxes,c);
      },0x357496,farm,true,stage,t);
      if(dark)for(const s of [-1,1]) {
        matrix.makeScale(.003,.009,.014).setPosition(farm?.074:.079,farm?.063:.041,s*(farm?.013:.027)).premultiply(basis);
        submit(lights,0xffe6ae);
        matrix.makeScale(.003,.006,.013).setPosition(farm?-.069:-.08,.031,s*.027).premultiply(basis);
        submit(lights,0xcd2e23);
      }
    }
    shutter(put,bay,open);
    for(const layer of layers){
      layer.instanceMatrix.needsUpdate=true;
      if(layer.instanceColor)layer.instanceColor.needsUpdate=true;
    }
    palm.set((bay.u+walk)*sign,bay.lift+.084+(walking?.001*Math.sin(worker.walkOffset*2):0),bay.v+front);
    look.set(-sign*Math.sin(turn),-.48*ease((fraction-.36)/.06)*ease((.53-fraction)/.05),-Math.cos(turn)).add(palm);
    const person=working?'工人核货':inward<1?'工人进门':'工人离开';
    const delivery=stage==='returning'&&!dispatch?'送货到厂':stage==='outbound'&&!dispatch?'驶上道路':stages[stage];
    return {palm,look,label:bay.motor?person+'　·　'+(farm?'农机':'货车')+delivery:person};
  }
  hide();
  return {sample,hide};
}
