import type { Sculpt } from '../realisticAssets/kit';
import { bench, brick, cap, cream, design, foyer, hedge, lamp, leaf, pad, pane, pi, sides, steel, wood } from './common';
import { court } from './grounds';

function center(k: Sculpt) {
  pad(k,20,0x829453,'grass');
  k.box(0,.19,7.44,19.5,.06,4.65,0x737576,'concrete');
  k.box(0,.24,7,3.8,.08,5.63,cream,'pave');
  for(const s of sides) {
    for(let i=0;i<3;i++) k.box(s*(2.19+i*3.46),.25,7.67,.097,.04,3.74,cream);
    k.tree(s*8.01,.16,-6.85,4);
    hedge(k,5.74*s,3.73,5);
    k.box(5.18*s,2.44,-2.61,4.78,4.76,10.43,brick,'brick');
    k.win(5.14*s,2.35,2.61,2.68,2.35,cream,pane);
    k.at(7.57*s,0,-2.61,s*pi/2,()=>k.win(0,2.56,0,6.42,2.1,cream,pane,4));
    k.hvac(5.12*s,5.1,-3.96,.79);
    k.box(s*2.15,1.98,4.29,.36,3.87,.36,cream,'stone');
  }
  foyer(k,0,3.08,5.68,4.84,10.96,brick,2.5,2.94,'brick');
  cap(k,0,4.83,-2.53,15.61,11.02);
  k.box(0,3.87,4,5.76,.29,2.3,cream,'stone');
  k.roof(0,4.01,2.48,5.62,2.74,5.94,0x80503b,'tile',0,pi/2);
}

function animal(k: Sculpt, x: number, z: number, c: number, yaw: number) {
  k.at(x,.16,z,yaw,()=>{
    k.ball(0,1.14,0,1.43,1.56,2.41,c,'plain');
    k.ball(0,1.36,1.11,1.1,1.14,1.19,c,'plain');
    k.box(0,1.17,1.69,.67,.39,.24,0x91624d);
    for(const s of sides) {
      for(const t of sides) k.box(s*.36,.48,t*.61,.23,.94,.27,c);
      if(!k.near) continue;
      k.box(s*.4,1.8,1.12,.28,.45,.2,c,'plain',0,0,-s*.44);
      k.box(s*.26,1.51,1.53,.1,.11,.105,0x252928);
    }
  });
}

function pens(k: Sculpt) {
  pad(k,20,0x9b9957,'grass');
  for(let i=0;i<2;i++) k.at(0,0,0,i*pi/2,()=>{
    for(const z of [-8.82,0,8.82]) {
      for(const y of [.68,1.58]) k.box(0,y,z,17.76,.16,.13,wood,'wood');
      for(let j=-4;j<=4;j++) k.box(j*2.2,1.13,z,.2,1.91,.21,wood,'wood');
      if(k.near) for(let j=-20;j<=20;j++) k.box(j*.43,1.02,z,.066,1.7,.068,0x61523b,'wood');
    }
  });
  k.tree(-5.46,.18,-5.24,7.1);
  animal(k,-3,-2.9,0xc0ad8e,-.32);
  animal(k,4.39,-3.29,0x8e5133,1.7);
  animal(k,-5.45,3.67,0x695241,.83);
  animal(k,4.25,5.66,0xe3d7c2,-1.47);
  animal(k,6.56,3.26,0xd7d1b3,-1.19);
  for(const s of sides) {
    k.box(8.82*s,2.08,0,.51,.44,.51,lamp,'lit');
    k.box(2.24*s,.56,6.41,1.22,.81,2.42,wood,'wood');
    k.box(2.24*s,.99,6.41,.94,.06,2.09,0x7bbabf,'pool');
    k.box(4.29*s,.76,-7.42,3.32,1.25,1.56,0xceb161,'blind');
    if(k.near) for(let i=0;i<5;i++) k.ball(7.58*s,.71,4-i*2.3,1.13,1.2,1.64,leaf);
  }
}

function youth(k: Sculpt) {
  pad(k,40,0xb7b8b2);
  k.box(-2,4.34,-10.78,26,8.38,12.41,0xa65d41,'brick');
  k.box(-10.52,4.33,1.67,9,8.41,12.55,0xb36344,'brick');
  cap(k,-2,8.66,-10.78,26.61,12.86);
  cap(k,-10.52,8.64,1.67,9.52,12.84);
  foyer(k,-1.6,2.2,8.79,4.39,7.24,steel);
  k.drum(-1.6,6.49,-.42,10.25,4.36,pane,'curtain',10.25,24);
  k.drum(-1.6,8.73,-.42,10.66,.35,cream,'concrete',10.66,24);
  for(const y of [2.41,6.53]) {
    k.win(-10.51,y,7.97,7.38,2.47,steel,pane,5);
    k.at(-15.02,0,-4,-pi/2,()=>k.win(0,y,0,21.26,2.47,steel,pane,10));
  }
  k.box(9.4,6.31,-6.52,13.2,4.4,15.27,0x5489a4,'curtain');
  cap(k,9.4,8.56,-6.52,13.69,15.78);
  k.box(9.4,8.78,-6.52,12.61,.14,14.7,0x799548,'grass');
  k.box(9.4,4.08,-6.52,13.73,.46,15.65,cream,'concrete');
  for(const s of sides) {
    k.box(9.39+5.73*s,2.11,.16,.54,4.2,.54,steel,'metal');
    k.tree(17.16*s,.16,15,5.41);
    hedge(k,11.46*s,17.26,8);
    k.hvac(-7+3.46*s,8.89,-11.45);
    if(k.near) {
      k.at(9.4,8.76,-6.52+7.61*s,0,()=>k.rail(0,0,0,13.29));
      k.at(9.4+s*6.53,8.76,-6.52,pi/2,()=>k.rail(0,0,0,15.22));
      bench(k,-11+s*2.38,10.35);
      k.drum(9.4+s*2.81,9.34,-6.46,1.41,.92,wood,'wood');
      k.drum(9.4+s*2.81,9.83,-6.46,2.19,.16,cream,'stone');
    }
  }
  court(k,9.21,9.51,11.31,13.36,false,true);
}

function mill(k: Sculpt) {
  pad(k,40,0xb7aaa0);
  for(const s of sides) {
    k.at(s*11.52,0,2,0,()=>{
      k.box(0,5.56,0,8.81,11,26,brick,'brick');
      k.roof(0,11.06,0,26.67,3.47,9.26,0x606265,'slate',0,pi/2);
      for(const a of sides) {
        k.at(a*4.42,0,0,a*pi/2,()=>{
          for(let i=0;i<6;i++) {
            const x=i*4.18-10.45;
            k.box(x-1.98,5.64,.07,.45,10.92,.48,0x874432,'brick');
            for(const y of [2.16,5.84,9.39]) {
              if(k.near) k.win(x,y,0,2.47,2.36,steel,pane,3);
              else k.box(x,y,.06,2.58,2.32,.16,pane,'glass');
            }
          }
        });
        for(const y of [2.19,5.91,9.44]) k.win(a*1.98,y,13.03,2.29,2.36,steel,pane,3);
        for(let i=0;i<3;i++) k.box(a*2.36,12.9,i*7-7,1.82,.22,2.92,pane,'glass',0,0,-a*.642);
      }
    });
    k.drum(s*11.57,10.74,-14.45,3.71,21.32,brick,'brick',2.12,16);
    k.drum(s*11.57,21.36,-14.45,2.47,.74,0x86412e,'brick');
    k.drum(s*11.57,21.74,-14.45,1.78,.09,steel);
    k.box(s*6.64,6,9,.31,6.3,2.39,s<0 ? 0xf3b12c : 0x297c8f);
    k.box(s*6.64,9.27,9,.96,.16,2.57,lamp,'lit');
    bench(k,s*5,9.8,-s*pi/2);
  }
  foyer(k,0,-8.42,16,10.91,9.24,brick,4,3.46,'brick');
  k.roof(0,10.91,-13,17,3.64,10,0x5c5b5c,'slate',0);
  k.win(0,7.36,-8.4,10.85,4.87,steel,pane,8);
  k.drum(-4,.57,3,5.41,.86,cream,'stone');
  for(let i=0;i<3;i++) k.box(-4+(i-1)*1.3,3.54+i*.72,3,.77,4.7+i*1.43,1.54,
    [0x297689,0xb33526,0xe89534][i],'metal',i,.2,i*.32-.32);
}

export const centers = [
  design('community_center','社区活动中心',1,center),
  design('animal_pens_farm','动物围场',1,pens),
  design('youth_center','青少年活动中心',2,youth),
  design('mill_arts_center','旧厂艺术区',2,mill),
];
