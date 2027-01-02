import type { Sculpt } from '../realisticAssets/kit';
import { bench, cap, cream, design, foyer, gold, hedge, lamp, leaf, pad, pane, pi, pole, sides, steel, stone, wood } from './common';
import { court, slide, swings } from './grounds';

const navy=0x405169, teal=0x417273, sand=0xe0c8a9;

function campus(k: Sculpt, size=40, garden=false) {
  pad(k,size,garden ? 0x849456 : 0xcfc5b2,garden ? 'grass' : 'pave');
  const e=size/2-1;
  k.box(0,.67,-e,2*e,.98,.53,stone,'stone');
  for(const s of sides) {
    k.box(s*e,.69,0,.55,1.05,2*e,stone,'stone');
    k.box(s*(e+3.5)/2,.65,e,e-3.5,1,.62,stone,'stone');
    for(const z of [-e,-e*.41,e*.31,e]) {
      k.box(s*e,1.07,z,.92,2.11,.92,cream,'stone');
      if(k.near) k.box(s*e,2.14,z,1.09,.16,1.09,stone,'stone');
    }
    k.box(s*3.85,1.26,e,1.19,2.51,1.19,cream,'stone');
    k.box(s*3.85,2.64,e,1,.33,1,lamp,'lit');
    for(let i=0;i<(size===60 ? 6 : 4);i++) {
      const z=4-e+i*8.46;
      k.tree(s*(e-1.91),.16,z,4.54+((i+2*s+4)%3)*.84,i%2 ? leaf : 0x7d9440);
    }
    hedge(k,s*(e+4)/2,e-1.22,e-5);
  }
  if(k.near) bench(k,6.3,e-3.33,pi);
}

// Classroom bars keep windows on each exposed elevation, with grouped bands at distance.
function wing(k: Sculpt, x: number, z: number, w: number, d: number, floors: number,
              c=cream, roof=0, yaw=0) {
  k.at(x,0,z,yaw,()=>{
    const h=floors*3.58+.42;
    k.box(0,h/2,0,w,h,d,c,'plaster');
    for(let i=0;i<4;i++) k.at(0,0,0,pi*i/2,()=>{
      const front=(i%2 ? w : d)/2, width=i%2 ? d : w;
      const n=k.near ? Math.max(1,Math.floor(width/3.62)) : 1;
      const bay=(width-.9)/n;
      for(let f=0;f<floors;f++) {
        const y=f*3.58+.49;
        if(k.near) k.box(0,y,front,width+.14,.21,.34,cream,'stone');
        for(let j=0;j<n;j++)
          k.win((j-(n-1)/2)*bay,y+1.82,front,bay*.77,2.13,steel,pane,3);
      }
    });
    if(roof) {
      k.box(0,h,0,w+.76,.36,d+.77,cream,'stone');
      k.roof(0,h+.15,0,w+1.04,Math.min(4.53,d*.38),d+1,roof,'slate',Math.min(w,d)*.33);
    } else {
      cap(k,0,h,0,w+.4,d+.45);
      k.hvac(w*.27,h+.2,0);
    }
  });
}

function clock(k: Sculpt, x: number, y: number, z: number, size: number, roof: number) {
  k.at(x,y,z,0,()=>{
    k.box(0,size/2,0,size,size,size,cream,'stone');
    k.roof(0,size,0,size+.66,size*.82,size+.66,roof,'slate');
    k.drum(0,size*1.91,0,.12,size*.47,gold,'metal');
    for(let i=0;i<4;i++) k.at(0,size*.53,0,pi*i/2,()=>{
      const face=size/2;
      k.at(0,0,face,0,()=>k.ball(0,0,0,size*.79,size*.79,.42,navy,'plain'));
      k.at(0,0,face+.1,0,()=>k.ball(0,0,0,size*.67,size*.67,.43,0xffefbf,'lit'));
      k.beam(0,0,face+.33,size*.11,size*.18,face+.33,.1,steel);
      k.beam(0,0,face+.33,-size*.21,.02,face+.33,.11,steel);
    });
  });
}

function courtyard(k: Sculpt,x: number,z: number,w: number,d: number) {
  k.box(x,.188,z,w,.071,d,0xc0ad99,'pave');
  k.box(x,.241,z,w-4,.106,d-4,leaf,'grass');
  for(const s of sides) {
    k.tree(x+s*(w/2-3),.28,z,4.7);
    if(k.near) {
      k.box(x,.655,z+s*(d/2-1),2,.09,.55,0x966742,'wood');
      for(const t of sides) k.box(x+t*.78,.43,z+s*(d/2-1),.1,.42,.45,steel,'metal');
    }
  }
}

function kindergarten(k: Sculpt) {
  campus(k,40,true);
  wing(k,0,-9,26,10,2,0xf1ce84,navy);
  foyer(k,0,-.8,7.46,7.79,3.28,0xffdc86,3,3.1,'plaster');
  k.roof(0,7.71,-4.05,7.9,3.08,8,navy,'slate',0,pi/2);
  clock(k,0,10,-4,2.77,navy);
  for(const s of sides) {
    k.win(s*1.58,5.77,-.77,2.17,2.29,cream,pane);
    for(let i=0;i<6;i++) k.box(s*(5.78+i*1.17),3.69,-3.25,1.18,.19,1.89,i%2 ? cream : 0x64aa71,'plain',0,.26);
  }
  for(let i=0;i<6;i++) for(let j=0;j<3;j++)
    k.box((i-2.5)*4.67,.202,3+j*4.86,4.61,.079,4.8,[0xe9a34e,0x81b6b2,0x98b757,0xedc95d,0xcb7250][(i+j*3)%5]);
  slide(k,-9,7);
  swings(k,8.7,7);
  k.box(0,.252,8.8,4.55,.056,19.5,cream,'pave');
}

function primary(k: Sculpt) {
  campus(k);
  wing(k,0,-10,27,9,3,sand,navy);
  wing(k,-10,-1,8,9,3,sand,navy);
  foyer(k,0,-2.74,6.44,11.38,3,sand);
  k.roof(0,11.36,-5.58,7.44,3.02,6.64,navy,'slate');
  for(const y of [5.82,9.34]) k.win(0,y,-2.73,4.6,2.29,cream,pane,4);
  for(const x of [-10,-5,5,10]) {
    k.box(x,12.41,-7.41,1.87,2.09,2.84,sand,'stone');
    k.roof(x,13.43,-7.42,3.12,1.07,2.22,navy,'slate',0,pi/2);
    k.win(x,12.55,-5.96,1.14,1.17,cream,pane);
  }
  courtyard(k,-8.6,9.43,14.61,9.78);
  k.box(0,.222,8.5,2.4,.116,22.26,cream,'pave');
  for(const x of [7.6,10.11,12.62]) pole(k,x,4.34,6.8,navy);
}

function middle(k: Sculpt) {
  campus(k);
  wing(k,-3,-11,24,7.92,3);
  wing(k,-11,0,8,14,3);
  foyer(k,0,-4,5.7,12.9,3.24,stone);
  clock(k,0,12.63,-6.45,3.98,navy);
  k.win(0,8.1,-3.97,3.55,7.66,cream,pane,3);
  courtyard(k,8.43,2,13.98,9);
  k.box(0,.22,7.88,2.34,.12,23.44,cream,'pave');
  courtyard(k,10.37,11.43,9.53,8.21);
  pole(k,-4.82,8.3,7);
  hedge(k,-9.4,11.98,7);
}

function high(k: Sculpt) {
  campus(k,60);
  for(const s of sides) {
    wing(k,s*11.37,-18.54,18.05,10.28,4,0xe7d9bb,teal);
    wing(k,s*17.84,-9.34,9.92,8,3,cream,teal);
  }
  foyer(k,0,-9.35,8.62,17.92,14.61,sand,4,3.5);
  k.roof(0,17.81,-16.31,9.26,4.74,15.44,teal,'slate',undefined,pi/2);
  clock(k,0,18.61,-12,4.73,teal);
  for(const s of sides) {
    k.box(s*3.42,8.83,-9.03,.82,17.43,.8,cream,'stone');
    k.box(s*3.32,2.03,-6.83,.56,4.02,.58,cream,'stone');
  }
  k.box(0,4.18,-7.8,8.4,.48,4.21,cream,'stone');
  for(let i=0;i<3;i++) k.win(0,6.83+i*3.81,-9.31,4.51,2.86,cream,pane,4);
  court(k,-16.2,10.8,16.12,29.12);
  courtyard(k,13.89,11.03,24.8,18.86);
  k.box(0,.22,10.19,2.38,.12,38.79,cream,'pave');
  pole(k,-5.3,-4.81,10.2);
}

function vocational(k: Sculpt) {
  campus(k,60);
  wing(k,-7.6,-14,22,17,4,cream);
  wing(k,12.56,-14,18.29,12,2,0xd1d2c8);
  foyer(k,0,-.2,8.9,15.32,6.45,0xc3a052,3.6,3.4,'metal');
  k.box(0,9.34,-.16,6.53,10.38,.22,pane,'curtain');
  k.box(0,3.94,1,7,.35,3.33,steel,'metal');
  for(const x of [-20,-13]) {
    k.box(x,3.71,4,6.92,7.22,17.41,0xc4bda9,'concrete');
    k.roof(x,7.29,4,17.9,1.96,7.42,0x688393,'metal',0,pi/2);
    k.box(x,2.84,12.78,5.38,5.28,.19,steel,'blind');
    k.box(x,5.76,12.91,5.11,.17,.13,lamp,'lit');
  }
  court(k,15.55,10.9,16.12,29.12);
  for(const s of sides) {
    k.box(-9+s*4,15.41,-14,6,.25,7,0x35557a,'solar',0,.17);
    hedge(k,s*4.86,9.73,3.24);
  }
  pole(k,-6,17,9.2);
}

function library(k: Sculpt) {
  campus(k);
  for(const s of sides) {
    wing(k,s*10,-5,8,15,s>0 ? 4 : 3,cream);
    for(let i=0;i<3;i++) {
      const x=s*(10-i*.65), y=3.71+i*3.64;
      k.box(x,y,3.26,8.72,.47,3.7,cream,'stone');
      k.box(x,y+.46,4.46,8,.56,.81,leaf,'leaf');
    }
  }
  foyer(k,0,3.27,12,4.4,15.72,stone,4,3.1);
  k.box(0,10.29,-4.83,13.59,12.22,14.81,pane,'curtain');
  for(const s of sides) k.box(s*6.43,10.58,2,.81,12.44,4.79,cream,'stone');
  k.box(0,4.38,3,14.5,.57,6,cream,'stone');
  cap(k,0,16.56,-4.16,14.37,17.03);
  for(const x of [-4,0,4]) k.box(x,17.23,-4,3.42,.23,9.74,0x36557a,'solar',0,.11);
  k.drum(-9,.53,10,6.19,.78,cream,'stone');
  k.drum(-9,.99,10,5.47,.16,0x4ea2b9,'pool');
  k.drum(-9,1.67,10,1.12,1.43,0x99def1,'pool',.21);
  for(const s of sides) {
    k.box(8+s*1.64,1.22,10,3.64,.81,4.5,gold,'metal',0,0,s*.34);
    k.box(8+s*1.58,1.67,10,3.44,.22,4.35,cream,'stone',0,0,s*.34);
  }
}

function special(k: Sculpt) {
  campus(k,40,true);
  wing(k,0,-10.33,25.87,8.6,2,sand,wood);
  wing(k,-9,0,12,7,2,sand,wood,pi/2);
  foyer(k,0,-3.16,6,7.72,3.1,sand);
  k.win(0,5.82,-3.14,3.74,2.16,wood,pane,3);
  for(let i=0;i<7;i++) k.box(i+3.38,3.7,-5,1,.23,2.5,i%2 ? cream : leaf,'plain',0,.26);
  k.box(0,.204,8.27,4.16,.09,22.94,0xdec49b,'pave');
  for(const s of sides) {
    k.box(s*2.17,.73,.11,.11,.12,6.54,wood,'wood');
    for(let j=0;j<4;j++) k.box(s*2.17,.5,-3+j*2,.11,.62,.11,wood,'wood');
  }
  k.drum(-8,.235,10.29,10.93,.13,0xc29165,'pave');
  k.drum(-8,.311,10.29,8,.09,0x72a1a0,'pool');
  for(let i=0;i<12;i++) k.ball(-8+4*Math.cos(i*pi/6),.61,10.3+4*Math.sin(i*pi/6),1.83,1.42,1.34,i%3 ? leaf : 0xc8bc9c,i%3 ? 'leaf' : 'stone');
  swings(k,9,5);
  bench(k,7,-1);
}

function international(k: Sculpt) {
  campus(k,60,true);
  for(const s of sides) {
    wing(k,s*13,-14,17,12,3,cream);
    for(let f=0;f<3;f++) {
      const y=3.61*f+.32;
      k.drum(s*17.16,y+1.81,-8.6,11.82,3.58,pane,'curtain',11.82,24);
      k.drum(s*17.16,y+3.33,-8.6,12.94,.76,cream,'stone',12.94,24);
    }
    hedge(k,s*7,1.68,6.82);
    k.box(s*15,11.89,-14.5,10,.89,4.64,leaf,'leaf');
  }
  foyer(k,0,-3.37,10,4.3,17.24,cream,4,3.38);
  k.drum(0,9.41,-7.28,12.32,10.55,0x507f97,'curtain',12.32,32);
  for(const y of [4.32,10.29,14.7]) k.drum(0,y,-7.28,13,.65,cream,'stone',13,32);
  k.drum(0,15.08,-7.28,10.93,.24,pane,'glass',10.43,24);
  court(k,16,12.8,12.09,24.89,false,true);
  courtyard(k,-13,12.33,23,15);
  k.box(2,.217,13,5.73,.11,31.9,cream,'pave');
  for(let i=0;i<4;i++) pole(k,-9+2.55*i,2.77,7.54,[0xda6545,navy,gold,teal][i]);
}

export const education = [
  design('kindergarten','幼儿园',2,kindergarten),
  design('primary_school','小学',2,primary),
  design('middle_school','初中',2,middle),
  design('high_school','高中',3,high),
  design('vocational_school','职业技术学校',3,vocational),
  design('public_library','公共图书馆',2,library),
  design('special_education_school','特殊教育学校',2,special),
  design('international_school','国际学校',3,international),
];
