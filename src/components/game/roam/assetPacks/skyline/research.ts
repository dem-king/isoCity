import type { Point, Sculpt } from './parts';
import { amber, approach, awning, bands, beds, blue, dome, greens, lobby, pair, panel, parapet, pi, plaza,
  ring, sides, silver, steel, teal, treeBed, vault, white } from './parts';

// Tilt a paraboloid and its feed assembly as a unit. The darker rear shell
// closes across the rim, so flying behind the reflector does not expose a hole.
function dish(k:Sculpt,x:number,base:number,z:number,r:number,yaw:number) {
  k.at(x,base,z,yaw,()=>{
    const n=k.near?16:9;
    const P=(u:number,v:number,t:number):Point=>[r*u,r*(1.15+.81*v-.586*t),r*(.586*v+.81*t)];
    const p=(j:number,t:number,offset=0):Point=>{
      const a=pi*2*j/n;
      return P(t*Math.sin(a),.34*t*t+offset,t*Math.cos(a));
    };
    k.drum(0,.13*r,0,r,.26*r,silver,'metal',.87*r);
    k.drum(0,.66*r,0,.39*r,.95*r,steel,'metal',.28*r);
    for(let j=0;j<n;j++) {
      for(const inset of [0,-.076]) {
        const c=inset?0x758594:white;
        const q=[p(j,.51,inset),p(j+1,.51,inset),p(j+1,1,inset),p(j,1,inset)];
        const t=[p(j,.51,inset),p(j+1,.51,inset),p(0,0,inset)];
        k.face(inset?q:q.reverse(),c,'metal');
        k.face(inset?t.reverse():t,c,'metal');
      }
      k.face([p(j,1,-.076),p(j+1,1,-.076),p(j+1,1),p(j,1)],silver,'metal');
      if(j%Math.ceil(n/3)===0) k.beam(...p(j,.93),...P(0,1.04,0),r*.034,steel,'metal');
      if(k.near && j%2===0) k.beam(...p(j,1,-.072),...p(0,0,-.076),r*.054,silver,'metal');
    }
    k.ball(...P(0,1.035,0),.24*r,.23*r,.23*r,steel,'metal');
  });
}

function mast(k:Sculpt,x:number,y:number,z:number,h:number) {
  k.drum(x,y+h/2,z,.24,h,steel,'metal',.11,6);
  for(const s of pair) {
    k.box(x+s*.56,y+h-.84,z,.29,1.82,.33,white,'metal');
    k.box(x,y+h-.86,z,1.31,.1,.14,steel,'metal');
  }
  k.ball(x,y+h,z,.23,.26,.23,0xff4841,'lit');
}
export function station(k:Sculpt) {
  plaza(k,1);
  approach(k,1,6,3.8);
  lobby(k,15,13,6,0x92755f,0x95513d,'brick');
  k.box(0,5.08,-.5,15,1.02,13,0x95513d,'brick');
  parapet(k,0,5.61,-.5,15.46,13.4,0xd7c9ac);
  for(const s of pair) {
    k.win(s*4.68,2.77,6.03,3.48,2.42,0xd1c2a8,blue,3);
    k.at(s*7.51,0,-.5,s*pi/2,()=>{
      for(const j of pair) k.win(j*3.49,2.63,0,2.56,2.34,0xd1c2a8,blue,3);
    });
    k.drum(s*8.6,1.6,-2,1.36,2.77,silver,'metal');
    beds(k,s*5.62,.22,8,4.52,1.42,s+1);
  }
  dish(k,-2.62,5.81,-2.46,3.36,.63);
  k.hvac(4.5,5.83,-2.7,1.11);
  mast(k,-5.71,5.84,4.1,3.71);
  awning(k,6,4.95,1.61,silver,3.81);
}

export function lab(k:Sculpt) {
  plaza(k,1);
  approach(k,1,3,3.6);
  lobby(k,12,11,3,0x858681);
  const {box,near}=k;
  bands(k,-.5,4.56,-2.32,12.67,11.44,2,blue,0xc0bdb3,3.46,.92);
  bands(k,-4.58,.22,5.17,4.73,6.6,3,0x436379,0xc3bfb3,3.75,1.01);
  box(-.5,11.57,-2.31,13.35,.54,12.14,0xb7b4ad,'stone');
  box(-4.58,11.61,5.16,5.22,.48,6.93,0xb7b4ad,'stone');
  box(2.84,12.93,-5.15,5.73,2.3,4.64,silver,'blind');
  k.hvac(-4.31,11.89,-4.8);
  dish(k,-4.51,11.88,5.2,1.41,-.49);
  dish(k,3.28,14.07,-5.22,1.53,.47);
  mast(k,.84,14.08,-6,3.72);
  box(1.63,11.97,.94,5.64,.25,3,steel,'solar');
  // Freestanding greenhouse with a glass barrel roof.
  box(5.83,1.3,6.35,6.39,2.17,4.68,0x548675,'glass');
  k.at(5.83,2.37,6.35,pi/2,()=>vault(k,0,0,0,4.73,1.97,6.48,0x50826c,'glass',silver));
  for(const s of pair) {
    box(5.83,1.43,6.35+s*2.39,6.43,.11,.21,silver,'metal');
    if(near) for(let j=0;j<=4;j++) box(2.65+1.6*j,1.37,6.35+s*2.38,.13,2.37,.14,white,'metal');
  }
  awning(k,3,3.62,1.83,silver);
}

function wind(k:Sculpt,x:number,z:number,h:number) {
  k.drum(x,.22+h/2,z,.34,h,white,'metal',.14,8);
  k.box(x,h,z,.48,.41,.92,silver,'metal');
  for(let i=0;i<3;i++) {
    const a=pi*(i*2/3+.1);
    const v=(u:number,t:number):Point=>[x+Math.sin(a)*t+u*Math.cos(a),h+Math.cos(a)*t-u*Math.sin(a),z+.53];
    const q=[v(0,0),v(.26,.66),v(.14,2.55),v(-.12,2.87),v(-.18,1)];
    k.face(q,white,'metal');
    k.face(q.map(([x,y,z]):Point=>[x,y,z-.03]).reverse(),white,'metal');
    k.beam(...v(.02,2.47),...v(-.11,2.93),.128,0xcd5247,'metal');
  }
  k.ball(x,h,z+.5,.43,.43,.47,white,'metal');
}
export function dataCenter(k:Sculpt) {
  plaza(k,1);
  approach(k,1,6,3.45);
  lobby(k,13,13,6,silver);
  bands(k,0,4.57,-.5,13.37,13.51,2,teal,white,3.55,.29);
  parapet(k,0,11.74,-.5,13.75,13.68);
  k.box(0,9.52,6.34,6.4,5.14,1.12,0x447189,'curtain');
  k.at(0,12.06,5.41,pi/2,()=>vault(k,0,0,0,3.26,1.4,6.67,blue,'solar',silver));
  for(const s of pair) {
    k.box(s*3.29,8.17,6.7,.32,7.8,.72,white,'metal');
    k.box(s*3.16,12.62,-2.84,5.16,.22,4.31,0x406696,'solar',0,-.28);
    k.box(s*3.16,12.22,-2.84,3.18,.74,.34,steel,'metal');
    k.hvac(s*4.31,11.9,1.08,.96);
    k.at(s*8,0,4.54*s,pi/2,()=>wind(k,0,0,15.24+s*.64));
    beds(k,5.49*s,.22,8.33,4.75,1.51);
  }
  mast(k,0,11.95,-5.8,5.4);
  awning(k,6,5.43,2.21,white);
}

export function campus(k:Sculpt) {
  plaza(k);
  approach(k,2,10,6);
  lobby(k,12.55,19,10,silver);
  const {box,near}=k;
  const brick=0xab6d50;
  for(const [x,z,w,d,n] of [[0,-8,32,12,4],[-11.46,4.83,9.08,14,3],[11.68,3.66,8.64,11.5,3]]) {
    const h=n*4.15;
    box(x,.22+h/2,z,w,h,d,brick,'brick');
    k.at(x,.22,z,0,()=>sides(k,w,d,(span,f)=>{
      for(let j=0;j<n;j++) {
        const y=j*4.15+2.32;
        if(!x || f%2) {
          panel(k,0,y,.048,span-1.11,2.37,0x52667a,'curtain');
          if(near) {
            box(0,y-1.28,.116,span-.84,.18,.42,0xc7b499,'concrete');
            for(let a=-Math.floor(span/4.5);a<=Math.floor(span/4.5);a++)
              box(a*2.03,y,.09,.13,2.43,.21,steel,'metal');
          }
        } else for(const s of pair) k.win(s*1.97,y,.051,2.41,2.52,steel,blue,2);
      }
    }));
    parapet(k,x,.24+h,z,w+.57,d+.52);
    k.hvac(x+(x===0?8:0),h+.45,z,1.44);
  }
  bands(k,0,4.6,4,13.55,12.4,2,blue,silver,3.77,.16);
  k.box(0,12.29,3.49,13.82,.31,13.21,0x658495,'solar');
  for(const s of pair) {
    k.box(s*6.66,6.34,10.36,.24,12.38,.3,steel,'metal');
    if(near) k.beam(6.4*s,4.58,10.34,0,12.31,10.34,.1,silver,'metal');
    treeBed(k,s*16.23,-16.71,5.3);
    beds(k,s*11,.22,14.23,9.85,2.44,s+1);
    k.box(s*4,2.31,13.65,.18,4.15,.18,silver,'metal');
  }
  k.box(0,4.43,12.24,9,.23,4.7,blue,'glass');
  k.box(0,4.31,14.47,9,.19,.16,amber,'lit');
}

const cyan=0x5de4f0;
function reactor(k:Sculpt,x:number,z:number,r:number,h:number) {
  k.drum(x,h*.5+.22,z,2*r,h,0x287a92,'curtain',r*2,16);
  for(const y of [.64,h*.18,h-.59]) k.drum(x,y,z,2*r+.62,1.11,silver,'metal',2*r+.62,16);
  k.drum(x,h+.16,z,r*1.89,.44,cyan,'lit',r*1.89,16);
  if(k.near) dome(k,x,h+.31,z,r*.82,r*.68,0x3eacc7,'pool',silver,false);
  else k.drum(x,h+.27+r*.31,z,r*1.72,r*.62,0x3eacc7,'pool',.61*r,8);
  for(let j=0;j<6;j+=k.near?1:2) {
    const t=j*pi/3;
    k.box(x+r*Math.sin(t),h/2,z+r*Math.cos(t),.4,h,.55,white,'metal',t);
  }
}

export function futureCity(k:Sculpt) {
  plaza(k,2,0x4a5368,'metal');
  approach(k,2,12);
  lobby(k,9,7,12,silver);
  awning(k,12,6,3,silver);
  const {box,near}=k;
  for(let j=-2;j<=2;j++) {
    const a=j*pi/4;
    k.at(15*Math.sin(a),0,-14*Math.cos(a),-a,()=>{
      bands(k,0,.25,0,12,6.5,3,0x345572,silver,3.39,.64);
      box(0,9.98,3.41,11.6,.19,.21,cyan,'lit');
      if(j===0) mast(k,-3,10.44,0,6.24);
      if(j===-1) dish(k,0,10.47,0,2.58,.62);
      if(j===1) k.hvac(0,10.42,0);
      if(Math.abs(j)===2) {
        box(0,13.4,0,7.22,5.32,.68,steel,'metal');
        panel(k,0,13.5,.38,6.85,4.51,0x2d90ae,'pool');
        if(near) for(let i=-2;i<=2;i++) box(i,13.41,.4,.34,3.46-.38*i,.15,cyan,'lit',0,0,.62);
      }
    });
  }
  reactor(k,0,-2,3.93,7.26);
  for(const s of pair) {
    box(s*8.7,.27,7,.54,.11,19.2,cyan,'lit');
    k.tree(s*13,.24,14,5,greens[2]);
    k.box(s*3.75,4.85,8.91,.54,1.47,.56,silver,'metal');
    k.beam(s*3.75,5.43,9,s*2.12,5.43,1,.43,steel,'metal');
  }
}

export function complex(k:Sculpt) {
  plaza(k,2,0x515e6b,'metal');
  approach(k,2,16);
  lobby(k,10.12,6,16,silver);
  awning(k,16,6.1,2.35,silver);
  for(let j=0;j<3;j++) {
    const x=(j-1)*11.74;
    reactor(k,x,-8.51,4.49,17.4+j*3.53);
    if(k.near) k.hvac(x,.24,-15.71,1.23);
  }
  bands(k,9.43,.23,3.79,11,10,4,teal,silver,3.55,.47);
  parapet(k,9.43,14.51,3.79,11.76,10.71);
  dish(k,9.43,14.76,3.79,3.56,-.44);
  for(const s of pair) {
    k.box(s*17.71,2.32,0,.64,4.23,35.65,0x3c9fbe,'pool');
    k.box(10.98*s,2.32,17.32,13.21,4.23,.56,0x3c9fbe,'pool');
    for(let j=-2;j<=2;j++) k.box(s*17.74,2.57,j*8.63,.93,4.73,.91,silver,'metal');
    k.box(s*17.73,4.48,0,.69,.19,35.64,cyan,'lit');
    k.box(s*11,4.48,17.34,13.28,.19,.62,cyan,'lit');
    k.beam(s*11.74,6.32,-8.51,0,6.32,-8.51,1.55,white,'metal');
  }
  k.box(0,2.32,-17.45,35.73,4.21,.47,0x3c9fbe,'pool');
  reactor(k,-9.6,6.3,3.4,9.58);
}
