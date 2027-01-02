import type { Sculpt } from '../realisticAssets/kit';
import { brick, cream, design, foyer, gold, hedge, lamp, pane, pi, sides, steel, stone } from './common';

const red=0xcf3a29, amber=0xe6af26, iron=0x323837, aqua=0x56e2df;

function arch(k: Sculpt) {
  const sandstone=0xc9ae82;
  for(const s of sides) {
    const x=7.8*s;
    k.box(x,4.14,0,1.88,8.28,1.96,sandstone,'stone');
    for(const [y,w,h] of [[.28,2.88,.56],[.77,2.57,.43],[1.14,2.29,.34],[7.08,2.34,.38],[7.54,2.73,.54]]) {
      k.box(x,y,0,w,h,w,sandstone,'stone');
    }
    k.roof(x,8.61,0,3.8,1.5,3.54,0x92714f,'tile',1);
    for(const t of sides) {
      k.box(x,4.16,t,1.02,4.46,.11,0xab8256,'stone');
      if(k.near) {
        k.box(x,4.12,t*1.07,.62,4.12,.08,0xdbbe8a,'stone');
        k.box(x,6.53,t*1.63,.19,.19,1.54,iron,'metal');
        k.drum(x,5.69,t*2.15,1.04,1.43,red,'lit',.91,8);
        for(const y of [4.94,6.39]) k.drum(x,y,t*2.15,.85,.13,gold,'metal');
        k.box(x,4.64,t*2.15,.11,.52,.11,gold,'metal');
      }
    }
    k.beam(6.96*s,5.87,0,5.04*s,7.5,0,.49,sandstone,'stone');
    k.beam(6.95*s,6.38,0,5.46*s,7.62,0,.64,sandstone,'stone');
  }
  k.box(0,8.18,0,17.49,1.82,1.94,sandstone,'stone');
  k.box(0,9.78,0,12.42,1.65,2.31,0xb4976a,'stone');
  k.roof(0,10.56,0,14.55,2.37,4.67,0x887052,'tile',2.08);
  k.box(0,12.95,0,11,.19,.21,gold,'metal');
  for(const s of sides) {
    k.box(0,9.26,s*1.18,6.7,1.73,.23,gold,'metal');
    k.box(0,9.26,s*1.31,6.33,1.46,.11,0x805337,'wood');
    if(k.near) for(let j=-2;j<=2;j++) {
      k.box(j*1.14,9.26,s*1.41,.63,.63,.085,gold,'metal',0,0,pi/4);
      k.box(j*1.14,9.26,s*1.47,.31,.31,.06,0x8e5732,'wood',0,0,pi/4);
    }
    k.box(0,7.25,s*.81,9,.1,.18,lamp,'lit');
  }
}

function booth(k: Sculpt) {
  k.box(0,.12,0,8,.24,7.4,stone,'pave');
  foyer(k,0,2.15,4.84,3.8,4.3,0xba9560,1.59,2.56,'metal');
  for(let i=0;i<4;i++) k.at(0,0,0,i*pi/2,()=>{
    const z=i%2 ? 2.44 : 2.17;
    if(i) k.win(0,2,z,i%2 ? 3.72 : 4.24,2.46,steel,pane,3);
    else for(const s of sides) k.win(s*1.59,2,z,1.18,2.46,steel,pane);
    k.box(0,3.63,z,4.88,.23,.27,lamp,'lit');
  });
  k.box(0,3.88,0,5.77,.33,5.33,steel,'metal');
  k.roof(0,4.05,0,5.61,.91,5.21,0x7193a3,'solar',2.44);
  if(k.near) {
    k.drum(-3,.58,2.28,1,.71,0xab623b,'tile',1.25);
    k.ball(-3,1.09,2.28,1.55,1.55,1.52,0x74964d);
  }
}

function fence(k: Sculpt) {
  k.box(0,.37,0,20,.73,.77,brick,'brick');
  k.box(0,.77,0,20,.15,.87,stone,'stone');
  for(const x of [-9.26,0,9.26]) {
    k.box(x,1.38,0,1.13,2.76,1.05,brick,'brick');
    k.box(x,2.83,0,1.35,.27,1.31,cream,'stone');
    k.box(x,3.04,0,1.04,.21,1.08,stone,'stone');
    if(k.near) k.box(x,2.38,.54,.52,.23,.09,lamp,'lit');
  }
  for(const y of [1.01,2.17]) k.box(0,y,0,19,.1,.15,iron,'metal');
  for(const s of sides) {
    hedge(k,4.65*s,-1.23,8.21,1.49);
    for(let i=1;i<17;i+=k.near ? 1 : 2) {
      const x=s*(.38+i*.498);
      k.box(x,1.68,0,.086,1.77,.097,iron,'metal');
      if(k.near) k.drum(x,2.64,0,.19,.32,iron,'metal',.016,4);
    }
  }
}

function plinth(k: Sculpt,x: number) {
  k.box(x,.21,0,2.22,.42,2.28,iron,'concrete');
  for(const s of sides) {
    if(k.near) for(let j=-1;j<=1;j++) k.box(x+j*.73,.23,s*1.15,.3,.34,.037,amber,'metal',0,0,-.33);
    k.box(x+s*.88,.45,0,.35,.08,2.28,amber);
  }
}

function barrier(k: Sculpt) {
  for(const s of sides) {
    const x=8.2*s;
    plinth(k,x);
    k.box(x,.92,0,.68,1.06,.74,amber,'metal');
    k.box(x,1.51,0,.74,.18,.81,iron,'metal');
    k.box(x,1.21,.38,.39,.27,.045,steel,'metal');
    k.box(x,1.26,.42,.23,.055,.03,k.open ? aqua : 0xff442a,'lit');
    k.at(x,1.06,0,0,()=>{
      const a=k.open ? 1.43 : .008;
      const count=k.near ? 10 : 4;
      for(let j=0;j<count;j++) {
        const d=(j+.5)*8.1/count;
        k.box(-s*d*Math.cos(a),d*Math.sin(a),0,8.1/count+.01,.13,.087,j%2 ? cream : red,'metal',0,0,-s*a);
      }
    });
  }
  k.drum(-8.2,2.19,-1.85,.16,4.38,steel,'metal');
  k.box(-8.2,4.39,-1.68,.64,.53,1.12,cream,'metal',0,.21);
  k.box(-8.2,4.29,-1.08,.41,.31,.11,iron,'glass');
}

function canopy(k: Sculpt, garage: boolean) {
  const x=garage ? 7.8 : 7.6, y=garage ? 6.37 : 4.68, d=garage ? 5.38 : 3.83;
  for(const s of sides) {
    plinth(k,s*x);
    k.box(s*x,y/2+.18,0,1.59,y-.36,1.67,cream,'metal');
    k.box(s*x,y-.46,0,1.69,.55,1.79,steel,'metal');
    k.box(s*x/2,y,0,x-.18,.16,d,0x5993a3,'solar');
    k.box(0,y+.04,s*d/2,x*2+2.55,.27,.25,steel,'metal');
    k.box(0,y-.12,s*(d/2+.116),x*1.76,.11,.12,lamp,'lit');
    if(!garage) {
      k.box(s*x,1.34,.91,.61,.77,.18,steel,'metal');
      k.box(s*x,1.42,1.04,.47,.42,.11,0x4398b4,'glass');
      k.box(s*x,1.12,1.04,.38,.06,.12,aqua,'lit');
    }
  }
  for(let j=-2;j<=2;j++) k.box(j*x/2,y+.13,0,.17,.19,d+.18,cream,'metal');
  if(garage) {
    for(const s of sides) k.box(s*4.68,y-.49,1.33,.12,1,.14,steel,'metal');
    k.box(0,y-1.23,1.33,10.81,.68,.26,amber,'metal');
    if(k.near) for(let i=-6;i<=6;i++) k.box(i*.81,y-1.23,1.33,.38,.66,.29,iron,'metal',0,0,-.44);
  }
}

export const gates = [
  design('community_gate_main','小区大门',1,arch,[0,0,12.72,5.69,0]),
  design('security_booth','保安岗亭',1,booth,[0,2.15,1.59,2.56]),
  design('community_fence','小区围墙',1,fence),
  design('parking_barrier','车辆道闸',1,barrier,[0,0,13.3,4.4,0]),
  design('pedestrian_gate','人行门禁',1,k=>canopy(k,false),[0,0,12.93,4.42,0]),
  design('garage_entrance','地下车库入口',1,k=>canopy(k,true),[0,0,13.33,4.7,0]),
];
