import * as THREE from 'three';
import { citizenGeometry, citizenMaterial } from '@/components/game/roam/citizenModel';
import type { Position } from '@/components/game/roam/assetPacks/streets/service';

type Aim = { at:Position; weight:number };
export type Pose = {
  id:number; x:number; z:number; yaw:number; floor?:number;
  step?:number; speed?:number; seated?:boolean; employee?:boolean;
  look?:number; nod?:number; talking?:number; reading?:number; left?:Aim; right?:Aim;
};

const outfits=[
  [0x145e50,0x26373e,0x463128,0xeab18c],
  [0xca593d,0x395e78,0x392722,0xe9a579],
  [0x3e7084,0x374155,0x342727,0x9b6244],
  [0xd4a03e,0x505675,0x402522,0xeab08c],
  [0xaf606b,0x433442,0x6e4226,0xf0c7a6],
  [0x477355,0xac8056,0x1e1e21,0xc58254],
  [0x6a6394,0x32353a,0x6a392a,0xdea37a],
  [0x338a91,0x3e5861,0x342526,0xf4c59b],
  [0xe8c693,0x375369,0x613925,0xa96849],
  [0x974652,0x41434b,0x352725,0xd3936f],
];
const sole=0xf2e5d6, dark=0x23252c, apron=0x185446;
const up=new THREE.Vector3(0,1,0);
const {sin,cos,sqrt,max,min}=Math;
const axes=[-1,1];

/** Posed in metres with +Z forward. All people share two dynamic instance buffers.
 * The contact coordinates come from the counter, in world space, not screen space. */
export function people(scene:THREE.Scene,
    shadow?:(x:number,z:number,w:number,d:number,y:number)=>void){
  const fabric=citizenMaterial();
  const rounded=new THREE.InstancedMesh(citizenGeometry(),fabric,1600);
  const blocks=new THREE.InstancedMesh(new THREE.BoxGeometry(),fabric,420);
  for(const mesh of [rounded,blocks]){
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow=mesh.receiveShadow=true;
    scene.add(mesh);
  }
  const base=new THREE.Matrix4(), root=base.clone(), local=base.clone(), m=base.clone();
  const orientation=new THREE.Quaternion(), euler=new THREE.Euler(), color=new THREE.Color();
  const scale=new THREE.Vector3(), pos=scale.clone(), delta=pos.clone();
  const shoulder=pos.clone(), wrist=pos.clone(), elbow=pos.clone(), axis=pos.clone(), bend=pos.clone();
  let active=base;

  function stamp(box:boolean,c:number,x:number,y:number,z:number,w:number,h:number,d:number){
    const mesh=box?blocks:rounded;
    m.compose(pos.set(x,y,z),orientation,scale.set(w,h,d)).premultiply(active);
    mesh.setMatrixAt(mesh.count,m);
    mesh.setColorAt(mesh.count++,color.setHex(c));
  }
  function oval(c:number,x:number,y:number,z:number,w:number,h:number,d:number,pitch=0,roll=0){
    orientation.setFromEuler(euler.set(pitch,0,roll));
    stamp(false,c,x,y,z,w,h,d);
  }
  function box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,pitch=0,roll=0){
    orientation.setFromEuler(euler.set(pitch,0,roll));
    stamp(true,c,x,y,z,w,h,d);
  }
  function link(c:number,t:number,x:number,y:number,z:number,u:number,v:number,w:number){
    delta.set(u-x,v-y,w-z);
    const len=delta.length();
    orientation.setFromUnitVectors(up,delta.normalize());
    stamp(false,c,(x+u)/2,(y+v)/2,(z+w)/2,t,len+t*.8,t);
  }
  function person(p:Pose,time:number){
    const id=p.id%outfits.length;
    const [top,pants,hair,skin]=outfits[id], employee=!!p.employee;
    const shirt=employee?0xfff0d7:top;
    const stride=p.step??0, speed=Math.min(1,p.speed??0), seated=!!p.seated;
    const reach=max(p.left?.weight??0,p.right?.weight??0);
    const bob=.004*sin(time*2.7+id)-.032*speed*sin(stride)**2;
    const hip=seated?.536:.891+bob, forward=.012+.038*speed+.084*reach;
    const chest=hip+.361, sy=hip+.496-.03*reach;
    base.makeRotationY(p.yaw).setPosition(p.x,p.floor??0,p.z);
    active=base;
    shadow?.(p.x,p.z,1.013,.897,(p.floor??0)+.017);
    for(const s of axes){
      const x=s*.104, lift=max(0,s*cos(stride))**2*speed;
      const z=seated?.398:s*(.037+.256*speed*sin(stride));
      const y=.088+lift*.118;
      const dy=hip-y, d=Math.hypot(dy,z);
      if(lift<.41)shadow?.(p.x+x*cos(p.yaw)+(z+.039)*sin(p.yaw),
        p.z-x*sin(p.yaw)+(z+.039)*cos(p.yaw),.445,.418,(p.floor??0)+.017);
      const a=sqrt(max(0,.41**2-d*d/4))/d;
      const ky=seated?.498:hip-dy/2+a*z;
      const kz=seated?.402:z/2+a*dy;
      link(pants,.166,x,hip,0,x,ky,kz);
      link(pants,.132,x,ky,kz,x,y,z);
      oval(dark,x,y-.016,z+.048,.124,.113,.255,lift*.18);
      oval(sole,x,y-.071,z+.052,.129,.034,.263,lift*.12);
      oval(sole,x,y+.015,z+.078,.076,.018,.062,.36);
      oval(dark,x,y+.018,z+.075,.065,.016,.02,.36);
    }
    oval(pants,0,hip,.002,.369,.223,.275);
    oval(shirt,0,chest-.059,forward*.55,.411,.56,.281,.125*reach);
    oval(shirt,0,sy-.054,forward,.474,.226,.275);
    oval(skin,0,sy+.079,forward,.119,.205,.117);
    oval(shirt,0,sy+.021,forward,.215,.059,.207);
    if(employee){
      const bib=forward+.135,waist=.143+.032*reach;
      box(apron,0,chest-.077,bib,.322,.408,.046,.151);
      box(apron,0,hip-.007,waist,.366,.226,.039,.127);
      oval(apron,0,hip+.094,.015,.422,.096,.337);
      box(0x397863,0,hip+.051,waist+.026,.217,.112,.018);
      box(0xffe6af,.073,chest+.042,bib+.012,.106,.056,.015);
      box(0x8c633d,.073,chest+.042,bib+.021,.071,.011,.008);
      for(const s of axes){
        link(apron,.029,s*.117,sy+.067,forward-.025,s*.111,sy+.036,forward+.109);
        link(apron,.034,s*.111,sy+.036,forward+.109,s*.101,chest+.073,bib-.009);
        oval(0xbb8b44,s*.102,chest+.091,bib+.006,.018,.018,.012);
        box(0xe4c889,s*.092,hip+.061,waist+.036,.006,.087,.007);
      }
    } else {
      for(let j=0;j<3;j++) oval(sole,0,chest+.043-j*.071,forward*.68+.138,.016,.018,.012);
      if(id===1||id===5||id===8){
        oval(0x774938,0,chest-.019,-.164,.331,.422,.186);
        box(0xb27b50,0,chest-.111,-.248,.242,.167,.063);
        for(const s of axes){
          link(0x7d482c,.043,s*.142,sy+.032,forward-.048,s*.153,sy+.04,forward+.063);
          link(0x8d5630,.042,s*.153,sy+.04,forward+.063,s*.141,sy-.062,forward+.118);
          link(0x8d5630,.043,s*.141,sy-.062,forward+.118,s*.151,chest-.139,forward*.55+.111);
          link(0x8d5630,.041,s*.151,chest-.139,forward*.55+.111,s*.182,chest-.166,-.089);
          link(0x86533d,.044,s*.142,sy+.032,forward-.048,s*.14,chest,-.162);
          box(0xd1ae77,s*.149,chest-.049,forward*.77+.136,.041,.016,.009);
        }
      }
    }
    root.makeRotationY(p.look??.052*sin(time*.78+id));
    root.multiply(local.makeRotationX((p.nod??0)+.02*sin(time*1.52+id)));
    root.setPosition(0,sy+.213,forward+.026).premultiply(base);
    active=root;
    oval(skin,0,0,0,.244,.308,.256);
    oval(skin,0,-.061,.026,.214,.19,.207);
    oval(hair,0,.028,-.057,.267,.293,.193);
    oval(hair,0,.108,-.009,.279,.147,.283);
    const long=!employee && (id===1||id===4||id===6||id===8);
    if(long) {
      oval(hair,0,-.075,-.104,.263,.396,.173,-.17);
      if(id===1||id===6) oval(hair,0,.136,-.132,.131,.148,.154);
    }
    if(employee||id===2||id===7) {
      const c=employee?apron:0x273c58;
      oval(c,0,.135,-.007,.295,.144,.303);
      oval(c,0,.107,.116,.273,.026,.226,.06);
      box(cream,0,.144,.143,.067,.039,.014);
      oval(c,0,.207,-.004,.036,.023,.032);
      oval(0x9d7038,0,.147,.152,.025,.026,.008);
    } else oval(hair,.036,.091,.088,.192,.086,.093,.003,-.22);
    const blink=(time+id*.371)%4.21<.141;
    for(const s of axes) {
      oval(skin,s*.119,-.018,-.003,.045,.071,.041);
      oval(hair,s*.109,.033,.026,.037,.113,.096);
      oval(hair,s*.047,.032,.118,.049,.008,.015,0,s*.059);
      oval(dark,s*.047,.002,.121,.021,blink?.004:.026,.018);
      if(!blink) oval(sole,s*.047-.003,.008,.13,.006,.006,.005);
      if(id===3||id===8){
        box(dark,s*.053,.024,.139,.098,.009,.009);
        box(dark,s*.099,-.003,.137,.007,.054,.009);
        box(dark,s*.053,-.028,.137,.098,.008,.009);
        box(dark,s*.006,-.003,.137,.007,.054,.009);
      }
    }
    oval(skin,0,-.029,.13,.038,.046,.039);
    oval(0x803e35,0,-.073,.121,.052,.009+.019*(p.talking??0),.012);
    for(const s of axes){
      oval(hair,s*.051,.04,.119,.052,.008,.01,0,s*.14);
      oval(skin,s*.106,-.048,.046,.021,.049,.043);
      if(id===1||id===6)oval(0xeab458,s*.128,-.046,.009,.014,.017,.016);
    }
    active=base;
    for(const s of axes){
      const aim=s<0?p.right:p.left;
      const weight=aim?.weight??0;
      const swing=-s*sin(stride)*speed;
      shoulder.set(s*.192,sy-.017,forward);
      wrist.set(s*.248,sy-(seated?.379:.621)+.103*swing*swing,seated?.265:.106+.253*swing);
      if(aim){
        const dx=aim.at[0]-p.x,dz=aim.at[2]-p.z;
        wrist.lerp(axis.set(dx*cos(p.yaw)-dz*sin(p.yaw),aim.at[1]-(p.floor??0),dz*cos(p.yaw)+dx*sin(p.yaw)),weight);
      }
      axis.subVectors(wrist,shoulder);
      const d=max(.001,axis.length());
      axis.divideScalar(d);
      // Solve the elbow on the circle shared by two equal arm segments.
      bend.set(.46*s,-1,-.38);
      bend.addScaledVector(axis,-bend.dot(axis)).normalize();
      elbow.lerpVectors(shoulder,wrist,.5).addScaledVector(bend,sqrt(max(0,.334**2-d*d*.25)));
      link(shirt,.128,shoulder.x,shoulder.y,shoulder.z,elbow.x,elbow.y,elbow.z);
      link(skin,.088,elbow.x,elbow.y,elbow.z,wrist.x,wrist.y,wrist.z);
      axis.lerpVectors(elbow,wrist,employee?.24:.62);
      link(shirt,.113,elbow.x,elbow.y,elbow.z,axis.x,axis.y,axis.z);
      oval(sole,axis.x,axis.y,axis.z,.106,.076,.101);
      const {x,y,z}=wrist;
      if((p.reading??0)>.52&&s===-1){
        box(dark,x+.034,y+.048,z+.042,.083,.162,.014,-.386);
        box(0x9dbdc3,x+.034,y+.044,z+.031,.072,.134,.008,-.386);
      }
      oval(skin,x,y,z,.079,.094,.084);
      oval(skin,x-s*.031,y+.014,z+.017,.041,.046,.058);
      if(weight>.38) for(let j=0;j<4;j++) oval(skin,x-s*.015,y-.031+j*.017,z+.034,.056,.017,.041);
    }
  }
  const cream=0xffeabe;
  return {
    person,
    begin(){rounded.count=0;blocks.count=0;},
    finish(){
      for(const mesh of [rounded,blocks]){
        if(mesh.count>mesh.instanceMatrix.count) throw Error('Street crowd capacity exceeded');
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
      }
    },
  };
}
