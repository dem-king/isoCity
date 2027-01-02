import type { Point, Sculpt } from './parts';
import { amber, approach, awning, bands, beds, blue, cream, lobby, pair, panel, parapet, pi, plaza,
  sides, silver, steel, teal, treeBed, vault, white } from './parts';

function office(k:Sculpt,frame:number) {
  plaza(k);
  approach(k,2,11,6.73);
  lobby(k,26,22.64,11,frame,0x405562,'curtain',true);
  awning(k,11,9.3,3.8,frame,4.12);
  for(const s of pair) {
    treeBed(k,s*16,-15.86,6.77);
    beds(k,s*10,.22,16.3,9.6,2.4,s+1);
    if(k.near) {
      k.box(s*6.13,1.67,12.2,.35,2.91,1.63,steel,'metal');
      for(let j=0;j<4;j++) k.box(s*6.13,2.51-.25*j,13.07,.26,.092,.13,amber,'lit');
    }
  }
}

export function glassOffice(k:Sculpt) {
  office(k,white);
  bands(k,0,4.63,0,28.27,21.21,3,0x567d91,0x9ca8a8,3.99,.74);
  parapet(k,0,16.64,0,28.76,21.74,cream);
  for(const s of pair) {
    for(const t of pair) k.box(13.9*s,8.35,10.48*t,.49,16.37,.49,white,'metal');
    k.hvac(7.46*s,16.83,1.7*s,2.15);
    k.box(s*8.74,.44,13,7.23,.43,1.12,0x7f9854,'grass');
  }
}

// H-plan campus, with limestone frames around the paired courtyards.
export function officeLow(k:Sculpt) {
  office(k,0xb7ae9c);
  const {box,near}=k;
  bands(k,0,4.6,-1,16,15,4,0x517586,silver,3.6,.61);
  parapet(k,0,19.05,-1,16.36,15.42);
  for(const s of pair) {
    const x=s*11.69;
    bands(k,x,4.58,0,9.23,26.49,4,0x4a697f,0x9c9b96,3.6,.59);
    if(!k.open) box(x,2.36,0,9.29,4.35,26.64,0x3e5969,'curtain');
    else {
      box(s*14.64,2.36,0,3.39,4.35,26.64,0x3e5969,'curtain');
      for(const t of pair) box(x,2.36,t*12.23,9.29,4.35,2.16,0x3e5969,'curtain');
    }
    k.at(x,0,0,0,()=>sides(k,9.23,26.48,(span,f)=>{
      const bays=f%2?7:2;
      for(let j=0;j<=bays;j++) {
        const u=(span-.43)*(j/bays-.5);
        const cut=k.open && f===2+s;
        box(u,cut?11.81:9.77,.23,.47,cut?14.84:18.92,.76,0xb9ae99,'stone');
        if(near && !cut) box(u,4.37,.29,.63,.36,.91,white,'stone');
      }
    }));
    parapet(k,x,19.04,0,9.91,27.3,cream);
    for(const j of pair) k.hvac(x,19.25,j*8.11,1.39);
    treeBed(k,s*16.5,16.74,5.54);
  }
  k.at(0,0,6.52,0,()=>{for(const t of pair) box(t*6.65,11.83,0,.68,14.68,.64,white,'stone');});
  // The roof of the continuous business lobby doubles as a planted terrace.
  beds(k,0,4.67,10.39,13,1.25,2);
  if(near) for(const s of pair) k.tree(5.21*s,4.64,8.6,3.3);
}

export function officeHigh(k:Sculpt) {
  office(k,silver);
  const {box,near}=k;
  bands(k,0,4.56,-1,25.89,20,13,0x547291,0x9ca9b1,3.6,.68);
  box(-2.44,27.835,9.59,13.84,46.77,2.68,0x5983a2,'curtain');
  for(const s of pair) {
    box(-2.44+s*6.97,27.925,10.33,.27,46.83,1.69,steel,'metal');
    box(s*12.69,27.725,-.77,1.17,46.45,2.38,0x303f53,'curtain');
    if(near) for(let j=0;j<13;j++) {
      if(s===1) box(-2.44,4.61+j*3.6,10.99,13.83,.18,.19,silver,'metal');
      box(s*12.89,4.64+j*3.6,-1,.46,.54,20.44,silver,'metal');
    }
  }
  if(near) for(let j=-5;j<=5;j++) box(-2.44+j*1.22,27.825,11.02,.08,46.72,.24,silver,'metal');
  parapet(k,0,51.34,0,26.67,22.41);
  bands(k,0,51.48,-.48,23.64,18.71,2,blue,silver,3.6,.38);
  parapet(k,0,58.7,-.48,24.07,19.26,white);
  for(const s of pair) k.hvac(-7.49,58.89,s*3.91,1.85);
  const n=near?32:12;
  const p=(j:number):Point=>[3.5+5.46*Math.cos(j*pi*2/n),59.11,5.46*Math.sin(j*pi*2/n)];
  for(let i=0;i<n;i++) k.beam(...p(i),...p(i+1),.18,cream);
  for(const s of pair) box(3.5+1.29*s,59.08,0,.76,.19,4.68,white);
  box(3.5,59.08,0,2.19,.18,.64,white);
}

export function mall(k:Sculpt) {
  plaza(k,3);
  approach(k,3,6,6.75);
  lobby(k,18,26,6,0x806252);
  const {box,near}=k;
  bands(k,0,4.64,-2.61,18,34.35,3,0x3f6574,steel,4.41,.4);
  vault(k,0,17.76,-2.61,18.35,5.48,34.6,0x51778b,'glass',silver);
  box(0,12.2,14.61,17,5.8,.51,0xcac1b2,'stone');
  box(0,12.3,14.96,9.5,3.43,.37,0xb44237,'metal');
  for(let j=-2;j<=2;j++) {
    box(j*1.51,12.33,15.18,.79,1.73,.19,amber,'lit',0,0,-.31);
    if(near) box(j*1.51+.52,12.97,15.18,.57,.53,.17,white,'lit');
  }
  for(const s of pair) {
    const x=16.78*s;
    box(x,7.43,-1,16,14.49,40,0xc7b394,'stone');
    box(x,3.06,-1,16.23,5.33,40.31,0x433f43,'curtain');
    box(x,5.86,-1,16.74,.6,40.64,0x79594b,'metal');
    parapet(k,x,14.72,-1,16.44,40.43);
    for(const t of pair) {
      k.hvac(x,14.94,t*12,2.4);
      box(s*7.98,2.44,t*12,.83,4.44,.83,cream,'stone');
    }
    for(let i=0;i<4;i++) box(x-6+i*4,3.21,19.37,.41,5.94,.51,white,'metal');
    if(near) {
      k.at(s*24.85,0,-1,s*pi/2,()=>{
        for(let i=-1;i<=1;i++) {
          const u=i*11.41;
          box(u,10.17,.23,7.67,6.34,.42,steel,'metal');
          panel(k,u,10.19,.46,7,5.94,[0x896586,teal,0xcd7951][i+1],'plaster');
          for(let j=-1;j<=1;j++) box(u+j*1.35,9.79,.61,.65,3.65,.18,white,'lit',0,0,-.54);
        }
      });
      beds(k,s*12,.22,22,10,2.2,s+1);
    }
    treeBed(k,s*21.6,24,7.75);
    treeBed(k,s*22.2,-25.1,6.67);
  }
  awning(k,6,11,6,white);
}

export function neighborhood(k:Sculpt) {
  plaza(k);
  approach(k,2,6);
  lobby(k,16,20,6,silver);
  bands(k,0,4.6,0,15,15,2,0x59818e,white,4.2,.45);
  vault(k,0,13,0,16,5.25,15.33,0x437a95,'glass',silver);
  k.box(0,10,7.72,12,3,.32,0xc36375,'metal');
  for(const s of pair) {
    const x=s*11.9,z=s===1?-2:-3.24;
    if(!k.open) k.box(x,2.64,z,11.55,4.73,23.5,steel,'curtain');
    else {
      k.box(12.58*s,2.64,z,10.19,4.73,23.5,steel,'curtain');
      k.box(6.76*s,2.64,(z-17.75)/2,1.51,4.73,5.75-z,steel,'curtain');
      k.box(6.76*s,2.64,(z+17.75)/2,1.51,4.73,5.75+z,steel,'curtain');
    }
    k.box(x,8.75,z,11.89,7.57,23.91,0xd8d4c8,'stone');
    parapet(k,x,12.54,z,12.25,24.36);
    for(const y of [5,8.74,12.46]) k.box(x,y,z,12.44,.33,24.44,white,'metal');
    k.box(x,4.42,z+12.43,11.6,.41,1.76,0xb45a43,'metal');
    k.box(x,8.59,z+12.25,7,2.61,.39,0xbd5269,'metal');
    if(k.near) {
      for(let j=-2;j<=2;j++) {
        k.box(x+j*.98,8.59,z+12.47,.33,1.51,.17,white,'lit',0,0,s*.46);
        k.box(x+j*1.94,2.34,z+11.87,.17,4.23,.29,silver,'metal');
      }
    }
    k.at(17.91*s,0,z,pi*s/2,()=>panel(k,0,9,.12,15,5.62,blue,'curtain'));
    k.hvac(x,12.8,z-5,1.5);
    treeBed(k,15.3*s,15.69,6.27);
    beds(k,7.5*s,.22,14.37,4.48,1.72,s+1);
  }
  bands(k,11.8,12.78,-6,10.8,13.64,1,blue,white);
  parapet(k,11.8,16.23,-6,11.54,14.23);
  awning(k,6,6,2.61);
}

