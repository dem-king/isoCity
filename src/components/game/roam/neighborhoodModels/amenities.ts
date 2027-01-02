import { scaledPart } from '../modelScale';
import type { Sculpt } from '../realisticAssets/kit';
import { cream, design, foyer, gold, lamp, leaf, pane, pi, sides, steel, stone, wood } from './common';

const amber=0xe6a923, ink=0x303a41, red=0xc84629;

function apron(k: Sculpt, w: number, d: number) {
  k.box(0,.085,0,w,.17,d,stone,'pave');
}

function pot(k: Sculpt, x: number, z: number) {
  k.drum(x,.55,z,.84,.83,0x985938,'tile',1.33,9);
  k.ball(x,1.31,z,1.47,1.55,1.4,leaf);
  if(k.near) for(let j=0;j<7;j++) {
    const a=2*pi*j/7;
    k.ball(x+.59*Math.sin(a),1.69,z+.58*Math.cos(a),.28,.39,.33,j%2 ? cream : red,'plain');
  }
}

function lockers(k: Sculpt, mail: boolean) {
  const w=mail ? 6.14 : 7.61, h=mail ? 2.92 : 3.64, n=mail ? 5 : 6, d=mail ? 1 : 1.77;
  apron(k,w+4.66,5.46);
  k.box(0,h/2+.24,0,w,h,d,mail ? wood : ink,mail ? 'wood' : 'metal');
  k.box(0,.36,0,w+.28,.42,d+.22,steel,'metal');
  if(mail) {
    k.roof(0,h+.25,0,w+.81,.75,2.38,0x795b3b,'tile',0);
    for(const s of sides) pot(k,s*4.29,0);
  } else {
    k.box(0,h+.34,0,w+.52,.35,d+.46,amber,'metal');
    for(const s of sides) k.box(s*w/2,h/2+.32,0,.24,h,d+.11,amber,'metal');
  }
  const pitch=(w-.27)/n;
  for(let i=0;i<n;i++) {
    const x=(i-(n-1)/2)*pitch;
    if(!mail && i===2) {
      k.box(x,2.09,d/2,pitch-.04,3.15,.25,amber,'metal');
      k.box(x,2.67,d/2+.16,1.04,1.01,.12,ink);
      k.box(x,2.72,d/2+.23,.81,.72,.07,0x62c5e1,'lit');
      k.box(x,1.96,d/2+.19,.68,.11,.08,steel);
      continue;
    }
    const rows=mail ? 5 : i%2 ? 3 : 5, step=(h-.43)/rows;
    for(let j=0;j<rows;j++) {
      const y=.58+(j+.5)*step;
      k.box(x,y,d/2,pitch-.05,step-.045,.19,mail ? 0xb7b5ab : j%3 ? 0xe7be55 : 0xe7912c,'metal');
      if(!k.near) continue;
      k.box(x,y+step*.18,d/2+.12,pitch*.68,.066,.059,ink,'metal');
      k.box(x+pitch*.28,y-step*.21,d/2+.12,.102,.09,.056,cream);
    }
  }
  k.box(0,h+.08,d/2+.13,w,.11,.11,lamp,'lit');
}

function parcels(k: Sculpt) {
  apron(k,12,10);
  foyer(k,0,1.64,7.3,4.27,5.94,0xd7b378,2,2.87,'wood');
  k.roof(0,4.23,-1.23,7.51,2.32,8.35,0x8e4a32,'tile',0,pi/2);
  for(const s of sides) {
    k.win(s*2.35,2.16,1.65,2.08,1.95,wood,pane,3);
    k.at(s*3.67,0,-1.24,s*pi/2,()=>k.win(0,2.24,0,3.9,1.85,wood,pane,4));
    k.box(s*2.4,1.15,2.12,2.44,.19,1,wood,'wood');
  }
  for(let i=-5;i<=5;i++) {
    const c=i%2 ? red : cream;
    k.box(i*.58,3.63,2.71,.585,.15,2.2,c,'plain',0,.28);
    k.box(i*.58,3.18,3.74,.585,.39,.11,c);
  }
  for(let i=0;i<6;i++) {
    const x=i<4 ? 4.52 : 2.44, z=i<4 ? -1+i%3*1.41 : 3.12;
    const y=.78+(i===3 || i===5 ? 1.18 : 0);
    k.box(x,y,z,1.33,1.16,1.28,0xb98c57,'wood');
    if(k.near) {
      k.box(x,y,z,.22,1.18,1.29,0xd6ad72);
      k.box(x-.28,y+.16,z+.66,.43,.28,.05,cream);
    }
  }
  k.box(0,4.52,1.8,2.8,.33,.15,lamp,'lit');
  pot(k,-4.47,2.54);
}

function shelter(k: Sculpt, w: number, d: number, h: number, glazed=false) {
  for(const s of sides) {
    k.box(s*(w/2-.4),h/2,-d/2+.45,.33,h,.33,glazed ? steel : wood,'metal');
    if(glazed) k.box(s*(w/2-.4),h/2,d/2-.45,.33,h,.33,steel,'metal');
    else k.beam(s*(w/2-.4),h-1.42,-d/2+.45,s*(w/2-.4),h,d/2-.39,.19,wood);
    k.box(0,h+.08,s*d/2,w+.29,.29,.22,cream,'metal');
  }
  k.box(0,h,0,w,.19,d,glazed ? 0x7a9fa9 : wood,glazed ? 'solar' : 'wood');
  for(const x of [-1,0,1]) k.box(x*w/2,h+.11,0,.22,.21,d,steel,'metal');
  k.box(0,h-.14,d/2+.12,w*.83,.14,.12,lamp,'lit');
}

function sorting(k: Sculpt) {
  apron(k,10.43,6.11);
  shelter(k,8.95,3.84,3.54);
  for(const [i,c] of [0x2d72ac,0x496b63,0x669437,0xb8352a].entries()) {
    const x=(i-1.5)*1.79;
    k.box(x,1.17,.23,1.51,1.81,1.55,c,'metal');
    k.box(x,2.18,.21,1.62,.24,1.68,c,'metal',0,.09);
    k.box(x,2.81,-1.38,1.56,.63,.1,c);
    if(k.near) {
      for(let j=0;j<3;j++) k.box(x+.26*Math.sin(j*pi*2/3),1.44+.26*Math.cos(j*pi*2/3),1.04,.46,.085,.07,cream,'plain',0,0,-j*2*pi/3);
      k.box(x,1.93,1.06,.68,.11,.12,ink);
      for(const s of sides) k.box(x+s*.51,.32,.72,.24,.31,.31,ink);
    }
  }
}

function chargers(k: Sculpt) {
  apron(k,6.5,7.7);
  k.box(0,.19,.68,5.98,.04,5.92,0x696e73,'concrete');
  for(const x of [-2.8,0,2.8]) k.box(x,.217,.68,.095,.014,5.6,cream);
  for(const s of sides) {
    const x=s*1.4;
    k.box(x,.285,-1.23,1.54,.15,.22,amber,'metal');
    k.box(x,.26,-2.87,1.16,.18,1.08,steel,'metal');
    k.box(x,1.04,-2.87,.8,1.48,.6,cream,'metal');
    k.box(x,1.45,-2.56,.6,.5,.1,ink,'metal');
    k.box(x,1.47,-2.5,.48,.35,.04,0x62bfd2,'lit');
    k.box(x,1.81,-2.87,.88,.12,.7,0x4b958d,'metal');
    for(const t of sides) {
      const a=x+t*.36;
      k.box(a,1.12,-2.5,.11,.34,.17,ink,'metal',0,0,t*.28);
      let u=a,y=.99;
      const steps=k.near ? 8 : 3;
      for(let j=1;j<=steps;j++) {
        const b=a+t*.36*j/steps, h=1.03-.58*Math.sin(pi*j/steps);
        k.beam(u,y,-2.48,b,h,-2.48,.05,ink);
        u=b; y=h;
      }
      k.beam(u,y,-2.48,a,y,-2.76,.05,ink);
    }
  }
}

function bike(outer: Sculpt,x: number,c: number) {
  outer.at(x,.19,0,-.17,()=>{
    const k=scaledPart(outer,.46);
    for(const z of [-1.34,1.34]) {
      if(k.near) k.at(0,.67,z,pi/2,()=>{
        // Vertical wheel in the bicycle's local YZ plane.
        for(let i=0;i<12;i++){
          const a=i*pi/6,b=a+pi/6;
          k.beam(.62*Math.cos(a),.62*Math.sin(a),0,.62*Math.cos(b),.62*Math.sin(b),0,.145,ink,'metal');
          if(i%2===0) k.beam(0,0,0,.61*Math.cos(a),.61*Math.sin(a),0,.038,steel);
        }
      });
      else k.box(0,.69,z,.26,1.29,1.24,ink);
    }
    k.beam(0,.67,-1.34,0,.58,.55,.26,c,'metal');
    k.beam(0,.58,.55,0,1.73,1.02,.32,c,'metal');
    k.beam(0,.67,1.34,0,2.28,.84,.16,steel,'metal');
    k.box(0,1.06,-.66,.72,.8,1.61,c,'metal');
    k.box(0,1.57,-.61,.71,.22,1.47,ink);
    k.box(0,2.23,.84,1.4,.15,.13,steel,'metal');
    if(k.near) k.box(0,1.8,1.27,.68,.44,.47,steel,'blind');
  });
}

function bikes(k: Sculpt) {
  apron(k,9.44,4.64);
  shelter(k,8.6,3.6,2.65,true);
  for(let i=0;i<5;i++) bike(k,1.3*(i-2),[amber,red,0x69a7a5,0x5886b3,gold][i]);
}

function notices(k: Sculpt) {
  apron(k,10.76,4.24);
  for(const s of sides) {
    k.box(s*3.32,2.09,0,.45,4.18,.47,wood,'wood');
    pot(k,s*4.31,.2);
  }
  k.box(0,2.49,0,6.44,2.49,.33,wood,'wood');
  k.box(0,2.49,.19,5.97,2.09,.11,0x98b5b4,'glass');
  k.roof(0,4.05,0,8.21,1.01,2.73,0x884a2e,'tile',0);
  k.box(0,3.8,.34,6.28,.14,.16,lamp,'lit');
  for(let i=-2;i<=2;i++) {
    const x=i*1.11;
    k.box(x,2.49,.26,.95,1.55,.055,cream);
    k.box(x,3,.31,.82,.32,.061,i%2 ? 0x428cb2 : red);
    if(k.near) for(let j=0;j<5;j++) k.box(x-.05,2.62-j*.16,.31,j%2 ? .72 : .52,.052,.045,steel);
  }
}

function sign(k: Sculpt) {
  apron(k,6,4.3);
  k.drum(0,.54,0,1.22,.84,stone,'stone');
  k.drum(0,2.9,0,.41,5.73,wood,'wood',.36,8);
  k.drum(0,5.83,0,.52,.21,gold,'metal');
  k.drum(0,6.03,0,.42,.21,lamp,'lit');
  for(let j=0;j<3;j++) k.at(0,5.14-j*.87,0,[0,pi*.82,-pi/2][j],()=>{
    k.box(1.11,0,.28,4,.63,.17,wood,'wood');
    k.box(3.13,0,.28,.45,.45,.16,wood,'wood',0,0,pi/4);
    if(k.near) {
      k.box(1.04,0,.39,1.69,.105,.061,cream);
      for(const s of sides) k.box(2.42,s*.1,.38,.35,.085,.081,cream,'plain',0,0,-s*.58);
    }
  });
  for(const s of sides) pot(k,s*1.77,-.32);
}

export const amenities = [
  design('parcel_lockers','智能快递柜',1,k=>lockers(scaledPart(k,.51),false)),
  design('parcel_station','快递驿站',1,parcels,[0,1.64,2,2.87]),
  design('waste_sorting','垃圾分类站',1,k=>sorting(scaledPart(k,.67))),
  design('ev_charger','新能源充电桩',1,chargers),
  design('ebike_shed','非机动车棚',1,bikes),
  design('notice_board','社区公告栏',1,k=>notices(scaledPart(k,.55))),
  design('mailbox_cluster','单元信报箱',1,k=>lockers(scaledPart(k,.54),true)),
  design('community_signpost','楼栋导视牌',1,k=>sign(scaledPart(k,.53))),
];
