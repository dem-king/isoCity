import { wheel } from '../assetPacks/industrial/equipment';
import { parcels } from '@/games/isocity/types/sports';
import { airfield } from '../assetPacks/transport/airfield';
import { scaledPart } from '../modelScale';
import type { Point, Sculpt } from '../realisticAssets/kit';
import { brick, cap, cream, design, foyer, gold, lamp, pad, pane, pi, pole, sides, steel, stone } from './common';

const olive=0x747650, tan=0xb1a880, dark=0x414538, tarmac=0x686b67;

function perimeter(k: Sculpt, span: number, gap: number, height: number) {
  const edge=span/2-.65;
  for(let i=0;i<4;i++) k.at(0,0,0,i*pi/2,()=>{
    const n=Math.ceil(edge/3.5);
    for(const s of sides) {
      const start=i===0 ? gap/2 : 0, w=edge-start;
      for(const h of [.48,height-.17,height+.28]) k.box(s*(edge-w/2),h,edge,w,.09,.08,dark,'metal');
      for(let j=0;j<=n;j++) {
        if(j===n && i!==0 && s<0) continue;
        const x=s*(edge-j*w/n);
        k.box(x,height/2+.24,edge,.15,height+.35,.15,dark,'metal');
        if(k.near && j<n) {
          const a=x-s*w/n;
          k.beam(x,.5,edge,a,height-.18,edge,.052,steel,'metal');
          k.beam(a,.5,edge,x,height-.18,edge,.052,steel,'metal');
          for(let l=1;l<5;l++) k.box(x-s*l*w/n/5,height/2+.15,edge,.04,height-.66,.04,dark);
        }
      }
    }
  });
}

function tower(k: Sculpt, x: number, z: number, h: number, solid=false) {
  k.at(x,0,z,0,()=>{
    if(solid) k.box(0,h/2,0,3.2,h,3.2,0xb3a38a,'stone');
    else for(let j=0;j<4;j++) k.at(0,0,0,j*pi/2,()=>{
      k.beam(1.82,.24,1.82,1.44,h,1.44,.27,dark,'metal');
      if(k.near) for(let i=0;i<3;i++) {
        const a=1.82-.126*i;
        k.beam(a,.13+h*i/3,a,-a+.126,h*(i+1)/3,a-.126,.13,dark);
        k.beam(-a,.13+h*i/3,a,a-.126,h*(i+1)/3,a-.126,.13,dark);
      }
    });
    k.box(0,h,0,4.4,.42,4.4,dark,'metal');
    k.box(0,h+.64,0,3.62,1.16,3.62,solid ? stone : olive,'metal');
    k.box(0,h+1.91,0,3.51,1.42,3.51,pane,'curtain');
    k.roof(0,h+2.61,0,4.56,1.62,4.56,solid ? steel : olive,'slate');
    for(const s of sides) {
      k.box(0,h-.19,s*2.15,1.31,.24,.21,lamp,'lit');
      if(k.near) for(const t of sides) k.box(s*1.76,h+1.91,1.76*t,.17,1.49,.17,dark);
    }
    k.drum(0,h+4.72,0,.1,1.63,dark,'metal');
  });
}

function camp(k: Sculpt) {
  pad(k,40,0xb3a06a,'grass');
  perimeter(k,40,6,2.6);
  tower(k,-14,-13,10);
  k.box(0,.185,1,6,.05,37.57,0xd1bb85,'pave');
  for(const s of sides) for(const z of [-11,0,11]) {
    if(s<0 && z<0) continue;
    k.at(s*11,0,z,-s*pi/2,()=>{
      k.box(0,.91,0,7.44,1.49,9.2,olive,'wood');
      k.roof(0,1.65,0,9.82,2.97,8.33,s>0 ? tan : 0xc3b27e,'plain',0,pi/2);
      k.box(0,1.34,4.64,1.99,2.37,.11,0x423e2a);
      if(!k.near) return;
      for(const a of sides) {
        k.beam(0,4.59,a*4.85,4.14,1.66,a*4.85,.1,cream);
        for(const b of sides) k.beam(a*3.89,1.89,b*4.34,a*4.9,.16,b*4.63,.047,cream);
        k.box(a*1.4,1.37,4.78,.76,2.39,.12,tan,'wood',a*.25);
      }
    });
  }
  pole(k,-4.7,10,9);
  for(const s of sides) {
    for(let i=0;i<3;i++) k.box(5*s,.83,-13+3*i,2,1.36,2.16,olive,'wood');
    k.box(s*3.26,1.75,19.34,.52,3.4,.52,dark,'metal');
    k.box(s*3.26,3.62,19.34,.54,.29,.54,lamp,'lit');
  }
}

// Curved corrugated sheds with a recessed sectional door.
function hangar(k: Sculpt, x: number, z: number, w: number, d: number, c: number, pass=false) {
  k.at(x,0,z,0,()=>{
    const h=w*.43, r=w*.49, n=k.near ? 14 : 6;
    if(pass) foyer(k,0,d/2,w,h,d,c,5,4,'metal');
    else k.box(0,h/2,0,w,h,d,c,'metal');
    for(let i=0;i<n;i++) {
      const a=i*pi/n, b=(i+1)*pi/n;
      const x1=w*.51*Math.cos(a), y1=h+r*.68*Math.sin(a);
      const x2=w*.51*Math.cos(b), y2=h+r*.68*Math.sin(b);
      const f=d/2+.18;
      k.face([[x1,y1,f],[x1,y1,-f],[x2,y2,-f],[x2,y2,f]],c,'metal');
      for(const s of sides) {
        const points: Point[]=[[0,h,s*f],[x1,y1,s*f],[x2,y2,s*f]];
        k.face(s>0 ? points : points.reverse(),c,'metal');
        if(k.near) k.beam(x1,y1,s*f,x2,y2,s*f,.14,dark,'metal');
      }
    }
    if(!pass) k.box(0,h*.48,d/2+.07,w*.69,h*.91,.15,dark,'blind');
    k.box(0,h+.64,d/2+.23,w*.46,.69,.15,pane,'curtain');
    for(const s of sides) {
      k.box(s*(w/2-.57),h*.83,d/2+.11,.5,.21,.23,lamp,'lit');
      if(k.near) k.at(s*w/2,0,0,s*pi/2,()=>k.win(0,h*.62,0,d*.8,1.31,dark,pane,7));
    }
  });
}

function truck(k:Sculpt,x:number,z:number) {
  k.at(x,.16,z,0,()=>{
    k.box(0,.84,0,2.4,.33,7.36,dark,'metal');
    k.box(0,2.09,-1.1,2.5,2.17,5.08,tan,'blind');
    k.box(0,1.9,2.61,2.46,2.16,2.14,olive,'metal');
    k.box(0,2.31,3.7,2.24,.82,.08,pane,'glass');
    for(const s of sides) {
      k.box(s*1.24,2.33,2.86,.075,.79,1.25,pane,'glass');
      k.box(s*.86,1.14,3.73,.41,.26,.1,lamp,'lit');
      for(const axle of [2.67,-1.18,-2.61]) {
        wheel(k,s*1.05,.51,axle,.51,.38,0x2d3030,olive);
      }
    }
  });
}

function armor(k:Sculpt,x:number,z:number) {
  k.at(x,.16,z,0,()=>{
    k.box(0,1.25,0,3.42,1.06,6.95,olive,'metal');
    for(const s of sides) {
      k.box(s*1.46,.65,0,.68,1.27,6.81,0x292d2a,'metal');
      if(k.near) for(let i=-2;i<=2;i++) k.box(s*1.81,.64,i*1.15,.12,.87,.91,olive,'metal');
      k.box(s*1.18,1.39,3.49,.43,.27,.12,lamp,'lit');
    }
    k.drum(0,2.09,-.45,3.59,1.1,tan,'metal',2.45,8);
    k.beam(0,2.13,0,0,2.51,6.12,.25,olive,'metal');
    if(k.near) k.drum(.48,2.74,-.7,1,.21,dark,'metal');
  });
}

// Double-loaded residential wing. The facade follows the room bays.
function wing(k:Sculpt,x:number,z:number,custody:boolean) {
  const floors=custody?3:2, h=floors*3.35;
  k.at(x,0,z,0,()=>{
    k.box(0,.16+h/2,0,31,h,13.4,custody?brick:tan,'concrete');
    cap(k,0,.28+h,0,31.72,14.12);
    for(const s of sides){
      for(let f=0;f<floors;f++) {
        const y=f*3.35+2.07;
        for(let i=-4;i<=4;i++) {
          if(!i&&!f) continue;
          const u=i*3.29;
          k.box(u,y,s*6.72,custody?1.26:2.16,1.36,.1,pane,'glass');
          if(k.near) {
            k.box(u,y-.74,s*6.78,custody?1.5:2.42,.12,.34,stone,'concrete');
            for(let j=custody?-2:0;j<=(custody?2:0);j++)
              k.box(u+j*.231,y,s*6.79,.042,1.39,.064,dark,'metal');
          }
        }
      }
      k.box(0,1.46,s*6.79,2.08,2.6,.19,steel,'metal');
      k.box(0,2.93,s*7.31,3.32,.19,1.6,cream);
      if(k.near) k.hvac(s*10,h+.43,0,1);
    }
  });
}

function barracks(k: Sculpt) {
  const span=parcels.army_barracks*20;
  pad(k,span,0x849364,'grass');
  perimeter(k,span,8,2.4);
  k.box(0,.13,1,44,.12,45,tarmac,'concrete');
  k.box(0,.15,36,8,.08,27,tarmac,'concrete');
  k.box(0,.15,-24,83,.08,6,stone,'concrete');
  k.box(0,.15,-19,4,.09,4,stone,'pave');
  for(const s of sides) {
    wing(k,s*19,-36,false);
    k.at(s*34,-.01,-3,-s*pi/2,()=>wing(k,0,0,false));
    k.box(s*24,.15,0,5,.08,43,stone,'pave');
    k.box(s*24,.15,32,36,.08,19,tarmac,'concrete');
    for(let i=0;i<6;i++) k.box(s*(10+5.6*i),.197,32,.1,.014,16,cream);
  }
  hangar(k,-12,4,10,14,0x8c8d66);
  k.box(0,.205,5,4,.04,21,stone,'pave');
  hangar(k,12,4,10,14,0x858961);
  foyer(k,0,-6,25,6,11,tan,3,3.1,'concrete');
  cap(k,0,6,-11.5,25.6,11.44);
  for(const s of sides) {
    k.win(s*7,3.56,-6,8.58,2.21,dark,pane,5);
    k.box(s*6,6.61,-12,8,.35,4,0x46575a,'solar',0,.17);
    truck(k,s*13,15.2);
    if(k.near) for(let j=0;j<5;j++) k.box(s*(4+j*3.5),.19,15.5,.1,.05,7.1,cream);
  }
  pole(k,-16,-14,11);
  k.hvac(0,6.2,-11);
}

function factory(k: Sculpt) {
  const span=parcels.tank_factory*20;
  pad(k,span,0x9a9c92,'concrete');
  perimeter(k,span,10,2.9);
  // A perimeter service loop connects the loading yards and assembly sheds.
  for(const s of sides) {
    k.box(s*69,.14,0,10,.12,148,tarmac,'concrete');
    k.box(0,.14,s*69,128,.12,10,tarmac,'concrete');
    k.box(s*23,.143,0,6,.12,128,tarmac,'concrete');
    for(const z of [-33,31]) {
      hangar(k,s*45,z,30,42,olive);
      if(k.near) for(let j=0;j<4;j++) k.hvac(s*45,22.86,z-12+j*8,1.6);
    }
    hangar(k,s*10,-43,16,32,tan);
    for(let j=0;j<5;j++) {
      k.box(s*(33+j*6),.187,56,.14,.05,7,gold);
      if(j%2===0) truck(k,s*(35+j*6),57);
    }
  }
  k.box(0,.14,50,10,.12,59,tarmac,'concrete');
  for(const s of sides) for(let i=0;i<4;i++) {
    k.box(s*13,.189,28+i*8,12,.052,.11,cream);
    if(i<3) k.at(s*13,0,32+i*8,-s*pi/2,()=>armor(k,0,0));
  }
  hangar(k,-10,-6,14,21,0x797e61,true);
  hangar(k,6,-8,14,17,0x909276);
  for(const x of [-10,6]) {
    armor(k,x,12);
    for(const s of sides) k.box(x+s*3.12,.2,11,.16,.07,15.52,gold);
  }
  for(const x of [15.8,18]) {
    k.drum(x,6.1,-13,1.37,12,olive,'metal',1.04);
    k.drum(x,12.2,-13,1.21,.56,0xb34b36,'metal');
    k.drum(x,12.51,-13,1,.11,0xff6038,'lit');
  }
  k.box(6,12.3,-8,6.14,3.45,4.1,dark,'metal');
  for(const s of sides) k.box(6+s*4.79,7.05,-8,.42,13.9,.6,olive,'metal');
  k.box(6,13.94,-8,10.36,.62,.92,olive,'metal');
  for(let i=-1;i<=1;i++) {
    k.beam(6+1.84*i,12,-5.7,6+1.84*i,18.3,-12,.86,tan,'metal');
    if(k.near) k.beam(6+1.84*i,17.4,-11.1,6+1.84*i,18,-11.7,.93,brick,'metal');
  }
  for(let i=0;i<5;i++) k.box(16,.73,3+i*2.9,3,1.21,2.61,olive,'wood');
}

function jet(k: Sculpt, x: number, z: number, yaw: number) {
  k.at(x,0,z,yaw,()=>{
    k.box(0,1.73,0,1.97,1.3,8.1,0x8798aa,'metal');
    k.box(0,2.41,0,1.14,.11,4.19,0x7d8fa1,'metal');
    for(const s of sides) {
      const verts: Point[]=[[0,1.95,4],[s*6,1.95,-3],[0,1.95,-2.14]];
      k.face(s>0 ? verts : verts.reverse(),0x839bb3,'metal');
      k.beam(0,1.94,4,s*6,1.94,-3,.18,0xb4bdc8,'metal');
      k.box(s*.79,1.54,-3.56,1.06,1.11,4.48,steel,'metal');
      k.box(s*1.21,2.91,-4,.23,3.24,2.24,0x50647e,'metal',0,-.37,-s*.28);
      if(k.near) {
        k.box(s*1.67,.88,-1.7,.25,1.47,.3,steel);
        k.ball(s*5.81,2,-2.9,.34,.29,.34,s>0 ? 0x72edd5 : 0xff5151,'lit');
      }
    }
    k.at(0,1.74,4.06,0,()=>k.ball(0,0,0,2.33,1.43,6.65,0x9aabba,'metal'));
    k.at(0,2.43,2.52,0,()=>k.ball(0,0,0,1.68,1.64,4.75,0x354e6a,'solar'));
    k.box(0,.72,3.8,.33,1.12,.53,dark,'metal');
  });
}

function airport(k: Sculpt) {
  airfield(k,true);
  tower(k,-33,116,14,true);
  for(const s of sides) for(let j=0;j<4;j++) {
    const x=s*(70+j*83);
    k.at(x,0,85,pi,()=>jet(scaledPart(k,1.32),0,0,0));
    if(k.near) for(const t of sides) k.box(x+t*13,.201,85,.18,.012,33,cream);
  }
}

// The shared material is opaque. Leave the shield cells open between emitters.
function shield(k: Sculpt) {
  const blue=0x6eeaff, alloy=0x9eafbc;
  pad(k,40,0x444f61,'metal');
  k.drum(0,.48,0,35,.64,alloy,'metal',34,24);
  k.drum(0,.88,0,31,.38,steel,'metal',31,24);
  k.drum(0,3.54,0,9,5,alloy,'metal',6);
  k.drum(0,7.3,0,4.71,4,blue,'lit',2.66);
  for(let i=0;i<8;i++) k.at(0,0,0,i*pi/4,()=>{
    if(i!==0) {
      k.box(0,2.1,14.4,6.72,4.12,5.27,steel,'metal');
      k.beam(0,1,18,0,8.7,12,2.59,alloy,'metal');
      k.box(0,6,11.98,5.61,4.86,3.46,0x596c86,'metal');
      k.box(0,8.58,11.98,4.33,.68,3.52,blue,'lit');
      for(const s of sides) k.box(s*2.42,2.77,17.1,.38,2.6,.24,blue,'lit');
    }
    k.beam(0,5.45,17.7,0,11.52,14,.18,blue,'lit');
    k.beam(0,11.52,14,0,16.3,8,.16,blue,'lit');
    k.beam(0,16.3,8,0,18,0,.13,blue,'lit');
    for(const [y,r] of [[11.52,14],[16.3,8]]) {
      k.beam(0,y,r,r*.7071,y,r*.7071,.14,blue,'lit');
      if(k.near) k.ball(0,y,r,.65,.65,.65,cream,'lit');
    }
    if(k.near) {
      k.beam(0,11.52,14,5.657,16.3,5.657,.072,0x438ab7,'metal');
      k.box(0,1.12,8,.36,.1,7.8,blue,'lit');
    }
  });
  k.ball(0,18,0,1.2,1.2,1.2,blue,'lit');
}

function prison(k: Sculpt) {
  const span=parcels.prison*20;
  pad(k,span,0x9f9e96,'concrete');
  perimeter(k,span,6,5.3);
  for(const s of sides){
    for(const t of sides) tower(k,s*45.4,t*45.4,8.5,true);
    k.box(s*48,2.47,0,.46,4.94,96,stone,'concrete');
    k.box(s*25.5,2.47,48,45,4.94,.46,stone,'concrete');
    wing(k,s*19,-32,true);
    k.at(s*32,0,-1,-s*pi/2,()=>wing(k,0,0,true));
    k.box(s*17,.145,0,6,.1,49,tarmac,'pave');
    k.box(s*21,.145,29,30,.09,20,0x817d73,'concrete');
    for(const t of sides) {
      k.box(s*21,.197,29+t*9,28,.014,.08,cream);
      k.box(s*21+t*14,.197,29,.08,.014,18,cream);
    }
    k.box(s*21,.197,29,.08,.014,18,cream);
  }
  k.box(0,2.47,-48,96,4.94,.46,stone,'concrete');
  k.box(0,.14,-20,42,.12,5,tarmac,'pave');
  k.box(0,.14,18,42,.12,4,tarmac,'pave');
  k.box(-.5,.14,26,4,.13,46,stone,'pave');
  foyer(k,-1,3.57,11.5,6.5,9.2,brick,2.36,2.94,'brick');
  cap(k,-1,6.54,-1,12,9.74);
  for(const s of sides) {
    k.hvac(-1+s*3.4,6.75,-.7,.88);
    k.at(-1+s*5.75,0,-1.03,s*pi/2,()=>{
      for(let i=-1;i<=1;i++) k.win(i*2.47,4.78,0,1.14,1.18,steel,pane,5);
    });
  }
  for(let i=-2;i<=2;i++) k.win(-1+i*2.16,4.99,3.58,1.21,1.22,steel,pane,5);
  k.box(-1,3.66,4.19,3.25,.25,1.63,stone,'concrete');
  k.box(-1,3.49,4.84,2.15,.12,.12,lamp,'lit');
}

export const defense = [
  design('military_base','军事基地',parcels.military_base,camp,[0,19.35,6,3.4,.16]),
  design('army_barracks','部队营区',parcels.army_barracks,barracks,[0,-6,3,3.1]),
  design('tank_factory','坦克工厂',parcels.tank_factory,factory,[-10,4.5,5,4]),
  design('military_airport','军用机场',parcels.military_airport,airport),
  design('shield_dome','护盾基地',2,shield),
  design('prison','城市监狱',parcels.prison,prison,[-1,3.57,2.36,2.94]),
];
