import { scaledPart } from '../modelScale';
import type { Sculpt } from '../realisticAssets/kit';
import { bench, cream, design, gold, lamp, leaf, pad, pi, sides, steel, stone, wood } from './common';
import { court, ring, slide, swings } from './grounds';

function pathLight(k: Sculpt, x: number, z: number, h=1.34) {
  k.box(x,h/2,z,.2,h,.2,steel,'metal');
  k.box(x,h,z,.42,.42,.42,lamp,'lit');
  if(k.near) {
    k.box(x,h+.23,z,.51,.09,.51,steel,'metal');
    k.box(x,.31,z,.47,.29,.47,stone,'stone');
  }
}

function plot(k: Sculpt) {
  for(const s of sides) pathLight(k,s*6.37,4.47);
  k.box(0,.086,0,14.4,.17,12.4,0x899a53,'grass');
  for(const s of sides) for(const t of sides) {
    k.at(s*3.06,0,t*2.52,0,()=>{
      k.box(0,.62,0,4.81,.94,3.8,wood,'wood');
      k.box(0,1.08,0,4.46,.11,3.44,0x66442e,'grass');
      for(const a of sides) for(const b of sides)
        k.box(a*2.34,.73,b*1.86,.28,1.21,.28,0xad8750,'wood');
      for(let j=0;j<3;j++) for(const a of sides) {
        const x=(j-1)*1.31,z=a*.83,h=1.27+.29*t+.16*j;
        k.ball(x,1.31,z,1.37,h,1.68,s>0 ? 0x528640 : 0x779744);
        if(k.near) {
          k.ball(x+.31,1.57,z+.26,.74,h*.79,.75,leaf);
          if(t>0 || j%2===0) k.ball(x-.21,1.52+h*.29,z,.5,.5,.51,s>0 ? 0xf3b933 : 0xd95129,'plain');
        }
      }
    });
  }
}

function fitness(k: Sculpt) {
  k.box(0,.095,0,14,.19,11,0x55595b,'concrete');
  for(const s of sides) pathLight(k,s*6.27,-4.46,4.86);
  const yellow=0xf5bd26, red=0xcc4734;
  for(const s of sides) {
    for(let i=0;i<6;i++) k.box(i*2.31-5.77,.22,s*5.22,1.21,.07,.29,yellow);
    for(let i=0;i<4;i++) k.box(s*6.66,.22,i*2.48-3.72,.29,.07,1.28,yellow);
    k.drum(s*1.65,1.31,-3.22,.11,2.26,steel,'metal');
    k.drum(s*1.65,.28,-3.22,.36,.19,stone,'concrete');
    k.drum(s*1.65,2.46,-3.22,.18,.1,yellow,'metal');
    k.at(s*3,.1,1.87,s*.21,()=>{
      const station=scaledPart(k,.5);
      station.box(0,.29,0,3.56,.23,3.11,steel,'metal');
      for(const a of sides) {
        station.box(a*1.22,1.45,0,.24,2.35,.27,yellow,'metal');
        station.beam(a*1.22,.44,-1.23,a*1.22,2.56,0,.13,steel,'metal');
        station.beam(a*1.22,2.5,0,a*1.22,.65,a*.78,.16,steel,'metal');
        station.beam(a*1.22,2.5,0,a*.97,3.34,-a*.5,.16,yellow,'metal');
        station.box(a*.93,3.34,-a*.5,.63,.18,.19,red,'metal');
        station.box(a*.87,.59,a*.78,.94,.18,1.19,red,'metal');
      }
      station.box(0,2.49,0,2.59,.18,.18,steel,'metal');
    });
  }
  k.box(0,2.35,-3.22,3.39,.049,.049,red,'metal');
}

function playground(k: Sculpt) {
  k.box(0,.092,0,18.19,.18,12.91,0x83a45b,'grass');
  k.box(0,.199,0,16.78,.045,10.82,0x78a598);
  for(const s of sides) pathLight(k,s*8.15,4.72,3.8);
  slide(k,-4,0,true);
  swings(k,3.77,-1);
  bench(k,3.55,4.48,pi);
  if(k.near) for(let j=0;j<8;j++) k.drum(-7+j*2,.24,4.79,.57,.047,j%2 ? cream : gold);
}

function pavilion(k: Sculpt) {
  k.box(0,.09,0,13,.18,12,0x74974e,'grass');
  k.box(0,.217,0,10.34,.17,9.78,stone,'pave');
  for(const s of sides) {
    for(const t of sides) {
      const x=s*3.54,z=t*3.54;
      k.box(x,2.59,z,.48,4.64,.48,wood,'wood');
      k.box(x,.66,z,.81,.74,.81,stone,'stone');
      k.beam(x,3.52,z,s*2.16,4.84,z,.27,wood,'wood');
      k.beam(x,3.52,z,x,4.84,t*2.16,.27,wood,'wood');
      if(k.near) {
        k.drum(x,4.22,z+t*.57,.66,.85,0xf08839,'lit',.58,8);
        k.box(x,4.68,z+t*.57,.14,.27,.12,wood);
      }
    }
    k.box(s*3.54,4.92,0,.55,.49,9.24,wood,'wood');
    k.box(0,4.83,s*3.54,9.24,.5,.53,wood,'wood');
    k.at(3.54*s,0,0,s*pi/2,()=>k.rail(0,.29,0,6.93,1.29,wood));
    k.at(0,.14,0,0,()=>bench(k,s*2.8,0,-s*pi/2));
    k.drum(0,.5,s*.98,.34,.41,stone,'stone');
    k.drum(0,.71,s*.98,.48,.1,cream,'stone');
  }
  k.drum(0,.64,0,.49,.69,stone,'stone');
  k.drum(0,1.02,0,1.37,.1,cream,'stone',1.37,16);
  k.roof(0,5.08,0,10.14,3.21,10.14,0x9e5936,'tile');
  k.drum(0,8.52,0,.63,.82,gold,'metal',.1);
  k.ball(0,4.59,0,.91,.98,.91,lamp,'lit');
}

function pets(k: Sculpt) {
  pad(k,20,0x849a51,'grass');
  for(let i=0;i<4;i++) k.at(0,0,0,i*pi/2,()=>{
    const half=i===0 ? 3.36 : 4.26;
    for(const s of sides) {
      for(const h of [.59,1.36]) k.box(s*(8.56-half),h,8.56,2*half,.14,.17,wood,'wood');
      for(let j=0;j<10;j+=k.near ? 1 : 2) {
        const x=s*(8.56-j*half*.2);
        k.box(x,.95,8.56,.41,1.73,.27,0xc59865,'wood');
        if(k.near) k.roof(x,1.81,8.56,.44,.28,.31,0xc59865,'wood',0,pi/2);
      }
    }
  });
  for(const s of sides) pathLight(k,s*1.83,8.52,2.06);
  for(const x of [-5,-2.5]) k.at(x,.16,-4.41,0,()=>{
    for(const s of sides) k.box(s*.48,.44,0,.4,.88,1.42,wood,'wood');
    k.box(0,.44,-.68,.64,.88,.06,wood,'wood');
    k.box(0,.79,0,.64,.18,1.42,wood,'wood');
    k.roof(0,.88,0,1.68,.48,1.61,0x79432b,'tile',0,pi/2);
  });
  k.drum(4.44,.27,-4.2,.78,.22,stone,'stone',.86,16);
  k.drum(4.44,.38,-4.2,.71,.022,0x69acc1,'pool');
  k.beam(4.44,.16,-4.69,4.44,.88,-4.69,.062,steel,'metal');
  k.beam(4.44,.86,-4.69,4.44,.86,-4.27,.056,steel,'metal');
  k.box(4.44,.62,-4.27,.025,.48,.025,0x8bc4d8,'pool');
  k.box(5.8,.85,5.74,.095,1.38,.095,steel,'metal');
  k.box(5.8,1.26,5.74,.57,.53,.32,0x427252,'metal');
  k.box(5.8,1.15,5.91,.37,.09,.04,cream);
  k.at(-1,.93,2.55,0,()=>{
    for(const s of sides) {
      k.box(s*.42,-.39,0,.05,.79,.05,steel,'metal');
      k.box(s*.42,-.74,0,.09,.06,.65,steel,'metal');
    }
    for(let j=0;j<16;j++) {
      const a=j*pi/8,b=a+pi/8;
      k.beam(.39*Math.cos(a),.39*Math.sin(a),0,.39*Math.cos(b),.39*Math.sin(b),0,.078,j%2 ? gold : cream);
    }
  });
  k.ball(2.84,.24,2.45,.16,.16,.16,0xcc5934,'plain');
}

function basketball(k: Sculpt) {
  pad(k,20);
  court(k,0,1.9,16.12,15.12,true);
  for(const s of sides) {
    bench(k,s*5.63,-7.41);
    k.drum(s*8.6,3.62,-7.5,.23,7.14,steel,'metal',.14,7);
    k.box(s*8.6,7.14,-7.46,1.96,.97,.45,steel,'metal',0,.47);
    k.box(s*8.6,6.99,-7.2,1.79,.81,.11,lamp,'lit',0,.47);
  }
  if(k.near) {
    k.ball(7.46,.404,-3,.24,.24,.24,0xc55d2e,'plain');
    ring(k,7.46,.404,-3,.119,.006,steel);
  }
}

export const outdoors = [
  design('community_plot','共享菜圃',1,plot),
  design('fitness_equipment','健身器材',1,fitness),
  design('kids_slide','儿童滑梯',1,playground),
  design('community_pavilion','社区凉亭',1,pavilion),
  design('pet_corner','宠物乐园',1,pets),
  design('half_basketball','半场篮球架',1,basketball),
];
