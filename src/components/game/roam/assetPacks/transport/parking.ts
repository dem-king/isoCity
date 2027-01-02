import { scaledPart } from '../../modelScale';
import type { Builder } from '../../realisticAssets/geometry';
import {
  type K, asphalt, beacon, blue, cream, curb, each, fence, glass, gold, ground, ink,
  iron, lamp, pi, ring, seat, sea, sides, strip, white, zinc,
} from './parts';

type Layout = 'parking_lot'|'parking_lot_eco'|'ev_charging_lot'|'park_and_ride'|'parking_underground'|'parking_garage';

// World positions in 20ths of a tile. Compare to PARKING_SPECS without loading
// localisation and simulation modules into the model library.
export const parkingRows:Record<Layout, {n:number;pitch:number;x:number;z:number[];y:number}> = {
  parking_lot: {n:3,pitch:5.8,x:0,z:[-4.8,4.8],y:.12},
  parking_lot_eco: {n:8,pitch:4.3,x:0,z:[-10.8,10.8],y:.12},
  ev_charging_lot: {n:6,pitch:34.4/6,x:0,z:[-9,9],y:.12},
  park_and_ride: {n:8,pitch:4.3,x:0,z:[-8.6,9],y:.12},
  parking_underground: {n:4,pitch:5.7,x:-.2,z:[14.2],y:.12},
  parking_garage: {n:3,pitch:7.2,x:-.4,z:[-8,7.2],y:12.12},
};

function marker(k:K,x:number,y:number,z:number,ev=false,transfer=false) {
  k.box(x,y+1.6,z,.11,3.2,.11,iron,'metal');
  k.box(x,y+3.4,z,transfer?3.5:2,.13+1.89,.2,white);
  k.box(x,y+3.4,z,transfer?3.29:1.83,1.86,.24,ev?0x147457:blue,'metal');
  k.at(x,y+3.4,z+.14,0,()=>{
    const m=k.mirrored?-1:1;
    const glyph=(u:number,v:number,w:number,h:number)=>k.box(u*m,v,0,w,h,.04,white,'lit');
    if(ev) {
      k.box(-m*.09,.3,0,.26,.88,.04,white,'lit',0,0,-.55*m);
      glyph(0,0,.84,.16);
      k.box(m*.09,-.3,0,.26,.88,.04,white,'lit',0,0,-.55*m);
      return;
    }
    const a=transfer?-1:0;
    glyph(a-.32,0,.17,1.34);
    glyph(a+.32,.31,.16,.71);
    for(const dy of [0,.62]) glyph(a,dy,.7,.15);
    if(transfer){
      glyph(0,0,.52,.11);
      glyph(0,0,.11,.52);
      glyph(.63,0,.155,1.33);
      glyph(1.23,.31,.15,.72);
      for(const dy of [0,.62]) glyph(.93,dy,.62,.14);
      k.box(m*1.1,-.28,0,.17,.81,.05,white,'lit',0,0,.68*m);
    }
  });
}

function charger(k:K,x:number,z:number) {
  k.at(x,.12,z,z<0?0:pi,()=>{
    k.box(0,1.12,0,1.08,2.24,.61,white,'metal');
    k.box(0,1.57,.32,.82,.83,.09,ink);
    k.box(0,1.57,.38,.55,.31,.04,0x5cddbb,'lit');
    if(!k.near) return;
    k.box(0,.27,0,1.24,.54,.67,sea,'metal');
    k.box(0,1.04,.34,.3,.085,.075,zinc);
    k.beam(.54,1.79,0,.91,1.42,.25,.085,ink);
    k.beam(.91,1.42,.25,.8,.55,.44,.085,ink);
    k.beam(.8,.55,.44,.49,.44,.44,.085,ink);
    k.beam(.49,.44,.44,.45,1.19,.39,.085,ink);
    k.box(.476,1.1,.37,.14,.44,.17,sea,'metal');
  });
}

function bays(k:K,t:Layout) {
  const {n,pitch,x,z,y}=parkingRows[t];
  // Slot centres are also used by the journey planner. Mark individual bays
  // inside the reserved pitch, leaving the excess width as pedestrian aisles.
  const depth=t==='parking_lot'?5.31:5.5;
  const span=t==='ev_charging_lot'?2.9:2.6;
  for(const a of z) {
    const s=Math.sign(a);
    const stop=a+s*(depth/2-.29);
    each(n,(_,u)=>{
      const xx=x+(n-1)*pitch*(u-.5);
      if(t==='ev_charging_lot') strip(k,xx,y+.007,a,span,depth,0x396f61);
      strip(k,xx,y+.018,stop,span,.1);
      for(const side of sides) strip(k,xx+side*span/2,y+.02,a,.1,depth);
      if(!k.near) return;
      k.box(xx,y+.082,stop-.26*s,1.54,.16,.28,curb,'concrete');
      if(t==='ev_charging_lot') charger(k,xx,stop+1.21*s);
    });
  }
}

function arrow(k:K,x:number,y:number,z:number,yaw:number) {
  k.at(x,y,z,yaw,()=>{
    strip(k,0,0,0,.32,3.14);
    for(const s of sides) strip(k,s*.4,.004,1.02,.29,1.43,white,-s*.64);
  });
}

export function lot(t:Exclude<Layout,'parking_garage'|'parking_underground'>):Builder {
  return k=>{
    const small=t==='parking_lot', eco=t==='parking_lot_eco', ev=t==='ev_charging_lot';
    const size=small?1:2, a=10*size;
    ground(k,size,eco?0x7b955f:asphalt,eco?'grass':'concrete',.12);
    if(eco) {
      for(const s of sides) k.box(0,.089,s*10.8,34.71,.067,7.3,0x76836b,'pave');
      k.box(0,.081,0,39.9,.09,13.97,0x88877b,'concrete');
      for(const s of sides) for(const x of [-15,-5,5,15]) {
        k.box(x,.188,s*17.24,2.65,.18,2.82,0x597241,'grass');
        k.tree(x,.24,s*17.2,5.25+.05*x,s>0?0x56824a:0x78914d);
      }
    }
    bays(k,t);
    for(const s of sides) {
      k.box(0,.179,s*(a-.23),2*a-.16,.19,.28,curb,'concrete');
      for(const j of sides) k.box(j*(a-.23),.179,s*a*.67,.28,.19,a*.65,curb,'concrete');
      if(!small) arrow(k,s*9,.144,-s*1.53,s*pi/2);
      beacon(k,s*(a-1),.12,-s*(a-1.42),small?4.6:6.26,s>0?0:pi);
    }
    marker(k,a-1.98,.12,small?5.93:6.34,ev,t==='park_and_ride');
    if(small) {
      each(4,(_,t)=>strip(k,(t-.5)*15,.14,0,2,.095,gold));
      k.tree(-8.14,.12,-8.34,3.95);
    }
    if(ev) {
      if(!k.near) for(const z of [-13.03,13.03]) k.box(0,.97,z,33,1.72,.44,sea,'metal');
      k.box(-12.9,1.22,17.35,6.81,2.28,2.61,zinc,'metal');
      k.box(-12.9,2.41,17.35,7,.21,2.77,white,'metal');
      if(k.near) for(const x of [-14.45,-11.35]) k.box(x,1.1,18.678,2.67,1.4,.1,iron,'blind');
      k.tree(14,.12,-16.71,6.3);
    }
    if(t==='park_and_ride') {
      k.box(-3.8,4.54,-16.12,25.9,.29,5.12,0x6a96a9,'glass');
      k.box(-3.8,2.16,-18.31,25.36,3.95,.16,glass,'glass');
      for(const x of [-16,-10,-4,2,8]) {
        k.box(x,2.36,-18.22,.19,4.57,.28,iron,'metal');
        k.box(x,4.59,-16.12,.18,.28,5.25,white,'metal');
        if(k.near) k.beam(x,3,-18.2,x,4.45,-15.58,.13,iron,'metal');
      }
      k.box(-3.8,4.24,-13.68,25.85,.17,.24,lamp,'lit');
      for(const x of [-13,-7,-1,5]) seat(k,x,.12,-17,4.28);
      k.box(13.71,2.14,-16.19,7.1,4.04,5.01,curb,'concrete');
      k.box(13.71,4.4,-16.19,7.66,.47,5.39,blue,'metal');
      k.win(13.7,2.42,-13.66,6.05,2.19,iron,glass,4);
      if(k.near) each(8,(_,u)=>strip(k,0,.133,14+u*5,4,.34));
    }
  };
}

export const underground:Builder = k=>{
  // The cut in the architectural slab is covered to hide the continuous
  // terrain. Cars follow the same grade underneath in the B1 scene.
  for(const [x,w] of [[-8.74,22.46],[15.44,9.06]]) {
    k.box(x,.044,0,w,.088,39.94,0x7e9a5c,'grass');
  }
  k.box(6.7,.044,-15.73,8.43,.088,8.47,0x7e9a5c,'grass');
  k.box(0,.06,14.9,39.91,.12,10.17,asphalt,'concrete');
  k.box(-6.25,.11,-1,17.4,.044,21.64,cream,'pave');
  k.box(6.7,.06,6.81,8.44,.12,6.02,asphalt,'concrete');
  arrow(k,6.7,.132,14.32,pi);
  for(const s of sides) {
    k.box(6.7+s*4.53,1.12,-.52,.47,2.02,19.84,curb,'stone');
    k.box(6.7+s*4.53,2.17,-.52,.56,.14,19.92,gold,'metal');
    beacon(k,s*15.98,.088,7.81,4.42);
    for(const z of [-15,-6]) k.tree(s*17,.09,z,6.11);
  }
  k.box(6.7,3.54,-3.04,9.81,.44,15.77,blue,'metal');
  k.box(6.7,1.77,-10.65,8.44,3.32,.37,ink);
  for(const s of sides) k.box(6.7+s*4.41,2.43,-3.12,.55,2.74,15.22,curb,'concrete');
  k.box(6.7,3.28,4.34,8.59,.18,.28,lamp,'lit');
  if (k.near) {
    for(const z of [1,-3,-7]) k.box(6.7,3.26,z,7,.13,.23,white,'lit');
    strip(k,-8.5,.141,5.55,.18,7.5,gold);
    each(7,(i)=>strip(k,-8.5,.14,11+i*.94,3.32,.46));
  }
  marker(k,12.76,.16,7.9);
  k.box(-8.5,4.62,-6.31,8.37,8.98,7.55,0x608399,'curtain');
  k.box(-8.5,9.2,-6.31,9.22,.52,8.38,cream,'concrete');
  k.box(-8.5,5.1,-6.31,8.58,.3,7.76,zinc,'metal');
  k.box(-8.5,1.92,-2.36,3.89,3.56,.37,zinc,'metal');
  for(const s of sides) k.box(-8.5+s*.79,1.76,-2.16,1.53,3.1,.068,iron,'metal');
  if(k.near){
    for(const s of sides) k.box(-8.5+s*4.12,4.55,-2.53,.22,8.9,.21,white,'metal');
    for(const x of [-11.56,-5.42]) seat(k,x,.132,2,3.11);
    each(5,(_,u)=>k.box(6.7,.135,4.62+u*1.07,7.9,.025,.21,gold));
    k.box(-6.19,1.59,-2.44,.36,.67,.23,iron,'metal');
  }
};

export const garage:Builder = k=>{
  ground(k,2,asphalt,'concrete',.12);
  for(let floor=0;floor<=3;floor++) {
    const y=.12+floor*4, roof=floor===3;
    if(floor) {
      k.box(0,y-.29,0,27,.58,35.6,roof?0xb5b7b1:curb,'concrete');
      for(const s of sides) {
        if(k.near) k.box(0,y-.38,s*17.82,27,.23,.087,blue,'metal');
        fence(k,0,y,s*17.61,26.8,.96,gold,0,false,3);
        // Keep both crossover landings open. Protect the rest of the floor edge.
        if(k.near) fence(k,s*13.32,y,0,25.9,1.08,gold,pi/2,false,3.8);
        if(k.near) {
          k.box(s*13.32,y+.21,0,.29,.42,26.13,curb,'concrete');
          for(const j of sides) k.box(s*12.69,y-.41,j*17.85,.64,.14,.12,lamp,'lit');
        }
      }
    }
    if(!roof) {
      for(const x of k.near?[-12.74,-5.18,5.18,12.74]:[-12.74,12.74]) for(const z of k.near?[-16.95,0,16.95]:[-16.95,16.95]) {
        k.box(x,y+1.73,z,.54,3.54,.55,0xd1d3c8,'concrete');
        if(k.near) k.box(x,y+.97,z,.56,.31,.57,gold);
      }
      for(const z of k.near?[-13,-3.3,12.32]:[-3.3]) k.box(0,y+3.33,z,21,.14,.24,lamp,'lit');
      const s=floor%2===0?1:-1;
      k.at(0,y,0,s===1?0:pi,()=>{
        const a=Math.atan2(4,26);
        k.box(16.24,1.8,0,5.52,.38,Math.hypot(26,4),asphalt,'concrete',0,a);
        k.box(16.24,-.23,15.4,5.52,.46,4.8,asphalt,'concrete');
        k.box(16.24,3.77,-15.4,5.52,.46,4.8,asphalt,'concrete');
        k.box(18.97,2.24,0,.24,.74,26.42,curb,'concrete',0,a);
        k.box(18.97,2.68,0,.24,.17,26.42,gold,'metal',0,a);
        for(const j of sides) {
          if(k.near) k.box(19.09,1.995-j*1.93,15.4*j,.25,.49,4.76,curb,'concrete');
          const h=y+1.8-j*1.68;
          if(k.near&&h>.3) k.box(18.9,h/2-y,j*10.91,.54,h,.63,curb,'concrete');
        }
        if(k.near) for(const z of [-8,0,8]) {
          k.box(16.25,2.028-z*4/26,z,.24,.034,2.87,white,'plain',0,a);
          for(const j of sides) k.beam(16.25,2.24-z*4/26,z-1.42,16.25+.68*j,2.09-z*4/26,z-.39,.14,white);
        }
      });
      if(k.near) {
        for(const z of [8,-8]) each(8,(_,u)=>strip(k,(u-.5)*23,y+.016,z,.11,6.17));
      }
    }
  }
  bays(k,'parking_garage');
  if(k.near) for(const [x,z,height] of [[18.71,-16.93,11.86],[-18.71,16.93,7.86],[-18.71,-16.93,3.86],[18.71,16.93,7.86]]) {
    k.box(x,height/2,z,.49,height,.49,curb,'concrete');
    k.box(x,height-.46,z,.79,.55,.79,curb,'concrete');
  }
  k.box(-11.49,7.77,-10.51,3.54,15.21,4.48,cream,'concrete');
  k.box(-11.49,15.53,-10.51,3.93,.31,4.84,zinc,'metal');
  k.box(-11.49,13.43,-8.22,2.2,2.59,.18,iron,'metal');
  k.box(0,3.11,18.05,9,.35,3.48,blue,'metal');
  for(const s of sides) k.box(s*4.08,1.65,18.9,.26,3.04,.26,iron,'metal');
  marker(k,6.34,.12,18.8);
};

export const tower:Builder = k=>{
  ground(k,1,curb,'concrete');
  k.box(-1.63,10.97,-3.24,8.48,15.05,8.87,glass,'curtain');
  k.box(-1.63,1.82,-7.41,8.48,3.32,.52,iron,'blind');
  for(const s of sides) {
    k.box(-1.57+s*4.12,1.78,-1.34,.26,3.24,11.97,zinc,'metal');
    k.box(-1.57+s*1.64,.21,-1.51,.19,.12,11,iron,'metal');
  }
  k.box(-1.63,2.95,-2.36,5.98,.14,.28,lamp,'lit');
  k.box(4.62,9.57,-1.56,3.87,18.82,12.21,iron,'metal');
  for(const s of sides) for(const z of [-7.61,4.52]) {
    k.box(-1.55+s*4.34,9.27,z,.31,18.28,.32,white,'metal');
  }
  for(let i=0;i<=6;i++) {
    const y=3.41+i*2.56;
    k.box(0,y,-1.46,14.18,.39,13.88,white,'concrete');
    k.box(4.61,y-1.25,4.61,2.64,1.83,.24,0x356aa3,'glass');
    if(i>0) {
      k.box(-1.62,y-1.24,3.67,7.95,2.03,.12,i%2?0x7d9ca7:glass,'glass');
      if(k.near) {
        for(const x of [-5.59,-1.65,2.27]) k.box(x,y-1.19,3.81,.17,2.25,.17,zinc,'metal');
        k.box(-1.63,y-.99,3.81,8,.117,.13,zinc,'metal');
        k.box(4.62,y-1.25,4.76,.36,.25,.07,i===2?gold:0x79dddd,'lit');
      }
    }
  }
  k.box(0,19.5,-1.56,8.36,1.26,7.69,curb,'metal');
  k.hvac(0,20.13,-1.56);
  k.box(-1.54,3.1,6.07,8.53,.39,4.32,blue,'metal');
  k.box(-1.54,2.86,7.68,7.61,.12,.19,lamp,'lit');
  for(const s of sides) {
    strip(k,-1.54+s*1.52,.17,6.02,.16,7.88,gold);
    k.box(-1.54+s*4.02,1.54,5.99,.23,2.84,.23,iron,'metal');
  }
  marker(k,4.74,.16,7.66);
};

function bicycle(outer:K,x:number,z:number,c:number) {
  outer.at(x,.14,z,pi/2,()=>{
    const k=scaledPart(outer,.75);
    for(const s of sides) {
      ring(k,s*.77,.43,0,.433,.064,ink,10);
      k.beam(s*.77,.43,0,s*.49,1.21,0,.065,zinc);
      k.beam(s*.77,.43,0,-.17,.43,0,.072,c);
    }
    k.beam(-.17,.43,0,.49,1.04,0,.085,c);
    k.beam(-.17,.43,0,-.49,1.15,0,.082,c);
    k.beam(-.49,1.02,0,.49,1.04,0,.073,c);
    k.box(-.5,1.21,0,.33,.13,.21,ink);
    k.box(.49,1.21,0,.082,.08,.56,iron);
  });
}

export const bikes:Builder = k=>{
  ground(k,1,0xc0c1ab,'pave',.13);
  for(const z of [-5.65,1.6]) {
    for(const x of [-6.38,0,6.38]) {
      k.box(x,1.94,z-1.82,.16,3.62,.16,iron,'metal');
      k.beam(x,2.44,z-1.82,x,3.83,z+.52,.16,zinc,'metal');
    }
    k.box(0,3.86,z,14.1,.22,4.47,0x568574,'metal',0,-.04);
    k.box(0,3.78,z+2.21,14.17,.28,.18,white,'metal');
    k.box(0,3.58,z+1.76,12.56,.14,.13,lamp,'lit');
    k.box(0,.27,z-1.13,13.21,.13,.14,zinc,'metal');
    if(k.near) {
      each(10,(_,t)=>{
        const x=(t-.5)*12;
        k.box(x,.61,z-1.08,.063,.87,.07,zinc,'metal');
        k.box(x,.61,z+.08,.063,.87,.07,zinc,'metal');
        k.box(x,1.04,z-.5,.067,.067,1.19,zinc,'metal');
      });
      const offset=z<0?1.32:0;
      bicycle(k,-4+offset,z,blue);
      bicycle(k,1.33+offset,z,gold);
      bicycle(k,4+offset,z,sea);
    }
  }
  k.box(7.7,1.77,6,.12,3.28,.12,iron,'metal');
  k.box(7.7,3.62,6,3.13,1.85,.19,sea,'metal');
  if(k.near) {
    for(const s of sides) {
      ring(k,7.7+s*.71,3.46,6.12,.42,.089,white,8);
      k.beam(7.7+s*.71,3.46,6.14,7.7+s*.42,4.18,6.14,.067,white);
      k.beam(7.7+s*.71,3.46,6.14,7.62,3.46,6.14,.053,white);
      k.beam(7.62,3.46,6.14,7.7+s*.42,4,6.14,.061,white);
    }
    k.box(7.7,4,6.14,.84,.069,.061,white);
  }
  k.tree(-7.3,.14,7,5.91);
};
