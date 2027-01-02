import { type Plan, type Point, type Sculpt, PI, TAU, sin, cos, sides, iron, cedar, ivory, oak, sand, paving, red,
  lot, polar, offset, strip, rim, bench, lamp, patch, bead, door, smooth, disk, fence, join } from './common';
import { bridge, lake, stone } from './ponds';
import { basin } from './water';
import { soccer } from './competition';
import { pitch } from './fields';

function gazebo(k:Sculpt,x:number,z:number,r:number,c=0x87523b) {
  k.at(x,0,z,0,()=>{
    k.drum(0,.27,0,2*r,.37,paving,'stone',2*r,8);
    k.drum(0,4.88,0,2.14*r,2.45,c,'tile',.39,8);
    k.drum(0,3.54,0,2.14*r,.26,cedar,'wood',2.14*r,8);
    for(let i=0;i<8;i++) {
      const [u,v]=polar(r*.82,TAU*i/8);
      k.box(u,1.96,v,.23,3.1,.23,oak,'wood');
      if(k.near) k.beam(u,3.48,v,0,6.12,0,.112,cedar,'wood');
    }
    k.ball(0,6.25,0,.51,.51,.51,0xe7be86,'metal');
  });
}
function bed(k:Sculpt,x:number,z:number,w:number,d:number,flowers=false) {
  k.at(x,0,z,0,()=>{
    k.box(0,.36,0,w,.48,d,cedar,'wood');
    patch(k,0,.614,0,w-.35,d-.35,0x684930,'grass');
    if(k.near) for(const s of sides) {
      k.box(s*(w-.17)/2,.68,0,.17,.16,d,oak,'wood');
      k.box(0,.68,s*(d-.17)/2,w-.34,.16,.17,oak,'wood');
    }
    const n=Math.max(1,Math.floor(w/1.41));
    for(let i=0;i<n;i++) {
      const u=w*((i+.5)/n-.5);
      k.box(u,.81,0,.71,.42,d-.78,i%2?0x659746:0x487b3c,'leaf');
      if(k.near) {
        const m=Math.max(1,Math.floor(d/.81));
        for(let j=0;j<m;j++) k.ball(u,1.05,d*((j+.5)/m-.5),.72,.59,.72,flowers?[0xf5cc48,0xe95c53,0xeeeaca][(j+i)%3]:j%2?0x80a939:0x73a761,'leaf');
      }
    }
  });
}
export function garden(k:Sculpt) {
  lot(k,1,0x8c9759);
  patch(k,0,.139,0,18,2.1,sand,'pave');
  patch(k,0,.146,0,2.4,19.93,sand,'pave');
  for(const s of sides) for(const z of [-6.91,-2.99,2.99,6.91]) {
    const x=s*5.34;
    bed(k,x,z,7.36,3.17,z*s>4);
    if(k.near && z*s<0) {
      for(const u of sides) k.box(x+3.1*u,1.47,z,.11,2.39,.11,oak,'wood');
      k.box(x,2.61,z,6.43,.11,.14,cedar,'wood');
      for(let j=-2;j<=2;j++) k.beam(x+1.23*j,.72,z-.83,x+1.23*j,2.61,z,.064,oak,'wood');
    }
  }
}
function glassHouse(k:Sculpt,w:number,d:number,main:boolean) {
  const h=main?6.28:3.76,p=main?4.7:2.86,frame=0xb6ccc1;
  k.box(0,.2,0,w,.16,d,0x849381,'concrete');
  k.box(0,h/2,-d/2,w,h,.28,0x679899,'glass');
  for(const s of sides) {
    k.box(s*w/2,h/2,0,.32,h,d,0x57878c,'glass');
    k.box(s*(w+2.6)/4,h/2,d/2,(w-2.6)/2,h,.28,0x608e88,'glass');
    k.box(s*w/2,.67,0,.43,1.14,d,0x968975,'stone');
    k.box(s*w/2,h,0,.41,.32,d+.62,frame,'metal');
    if(k.near) {
      for(let i=0;i<=6;i++) {
        const z=d*(i/6-.5);
        k.box(s*w/2,h/2,z,.49,h,.15,frame,'metal');
        k.beam(s*(w/2+.24),h,z,0,h+p+.25,z,.21,frame,'metal');
      }
      for(let i=1;i<4;i++) k.box(s*w*i/8,h+p*(1-i/4)+.09,0,.15,.13,d+.46,frame,'metal');
      for(let i=0;i<3;i++) k.box(s*(1.4+(w*.5-1.42)*i/3),h/2,d/2,.16,h,.42,frame,'metal');
    }
  }
  k.box(0,(h+3.33)/2,d/2,2.6,h-3.33,.28,0x6da1a7,'glass');
  k.box(0,h+p+.08,0,.32,.28,d+.7,frame,'metal');
  k.roof(0,h,0,d+.44,p,w+.52,0x669698,'glass',0,PI/2);
  if(k.near) {
    k.box(0,h,d/2+.15,w,.34,.39,frame,'metal');
    k.box(0,h+p/2,d/2+.22,.16,p,.19,frame,'metal');
    bed(k,-w/2+1.37,0,1.72,d-2);
  }
  door(k,0,d/2,.28,2.6,3.05,frame);
}
export function greenhouse(k:Sculpt) {
  lot(k,2);
  patch(k,0,.15,5,3.8,29.8,sand,'pave');
  k.at(0,0,-3,0,()=>glassHouse(k,15,20,true));
  k.at(13.13,0,-6,0,()=>glassHouse(k,9,13,false));
  for(const s of sides) {
    bed(k,s*9,13,11.76,3.88,true);
    bed(k,s*10,8.8,13.54,2.88);
    k.at(s*11,0,18.43,0,()=>fence(k,15,1.38,cedar,.12,1.85));
  }
  for(const z of [-12,0,13]) k.tree(-15.27,.12,z,7.46);
  lamp(k,-3,16);
  lamp(k,3,16);
}

export function park(k:Sculpt) {
  lot(k,1);
  patch(k,0,.137,0,19.9,3.5,paving,'pave');
  patch(k,0,.144,0,3.5,19.9,paving,'pave');
  disk(k,0,.159,0,6.06,0xcac6b9,'pave',28);
  rim(k,0,.172,0,5.97,.24,0x877970,'stone');
  basin(k,2.56,.74);
  k.drum(0,1.18,0,.76,1.08,ivory,'stone',.38,8);
  k.drum(0,1.72,0,.54,.42,ivory,'stone',1.72,12);
  k.drum(0,2.43,0,.22,1.21,0x9fe5fa,'pool',.12,6);
  if(k.near) for(let j=0;j<8;j++) k.at(0,0,0,j*PI/4,()=>{
    bead(k,[[0,2.72,0],[0,2.89,.39],[0,2.69,.67],[0,2.06,1],[0,.77,1.37]],.068,0xc0f3ff,'pool');
  });
  for(let i=0;i<4;i++) k.at(0,0,0,i*PI/2,()=>{
    bench(k,0,-6.61);
    k.tree(7.31,.12,6.21,i===0?4.04:6.97+.54*cos(i));
    bed(k,3.75,7.29,1.51,3.68,true);
    if(i%2===0) lamp(k,-3.18,-5.84);
  });
}
export function lakeside(k:Sculpt,large:boolean) {
  const s=large?3:1;
  lot(k,s);
  // One connected water body with a pinched waist, sampled along the bridge.
  // Keeping the two shorelines monotone avoids intersecting paths in the neck.
  const n=k.near?38:20;
  const shore=(t:number):Plan[]=>Array.from({length:n},(_,i)=>{
    const a=TAU*i/n,x=sin(a),z=cos(a);
    return [s*(6.37+t)*x,s*((2.41+t)+5.91*x*x+.48*sin(3*a))*z];
  });
  const cross=(sign:number):Point[]=>Array.from({length:n/2},(_,i)=>{
    const a=(i+.5)*TAU/n-PI/2,x=sin(a),z=sign*cos(a);
    return [s*6.37*x,.19,s*(2.41+5.91*x*x+.48*sin(3*a))*z];
  });
  join(k,cross(1),cross(-1),0x398997,'pool',false);
  strip(k,shore(.12),s*.61,.208,0xa4ad66,'grass',true);
  strip(k,shore(1.38),large?2.54:1.04,.18,sand,'pave',true);
  for(const u of sides) patch(k,0,.189,s*6.46*u,s*1.17,s*6.89,sand,'pave');
  if(k.near) for(let j=0;j<shore(0).length;j+=3) {
    const [x,z]=shore(0)[j];
    if(Math.abs(x)>1.9) stone(k,x,.15,z,s*.24,.31,j);
  }
  bridge(k,s*6.83,large?4.07:2.34,large?1.67:.91);
  if(large) {
    for(const [x,z] of [[-21,-17],[21,-17],[-22,17]]) gazebo(k,x,z,4.31);
    for(const x of [-11,11]) for(const sign of sides) bench(k,x,sign*21,sign>0?PI:0,4.7);
    for(const u of sides) {
      strip(k,[[u*15.51,-12.46],[u*21,-17]],2.25,.184,sand,'pave');
      lamp(k,u*3.14,17.92);
    }
    strip(k,[[-16,12.5],[-22,17]],2.34,.184,sand,'pave');
    for(let i=0;i<12;i++) {
      const [x,z]=polar(25.28,TAU*i/12);
      if(Math.abs(x)>3 && Math.abs(z)>18) k.tree(x,.12,z,7.46+.84*cos(i));
    }
  } else {
    k.tree(-6.64,.12,-7.11,6.22); k.tree(6.87,.12,6.98,5.58);
    bench(k,-5.13,7.6,PI,2.78); lamp(k,4.2,-7.42);
  }
}
export function sportsPark(k:Sculpt) {
  lot(k,3);
  k.at(-8,.01,12,0,()=>lake(k,12.25,9.06,2));
  k.at(-8,0,-15,PI/2,()=>{
    patch(k,0,.135,0,22.4,41,0xb66444,'concrete');
    soccer(k,false,true);
  });
  for(const x of [16.4,24]) for(const z of [-20,-13,-6]) bed(k,x,z,5.75,4.31,z===-6);
  gazebo(k,18,11,3.8,0xc58648);
  const loop=smooth([[-23,-1],[-7,-1],[6,-1],[9,9],[5,21],[-9,25],[-23,20],[-25,7]],k.near?6:3);
  strip(k,loop,2.52,.23,sand,'pave',true);
  patch(k,3,.244,25.85,2.86,8.26,sand,'pave');
  patch(k,13,.244,11,9,2.2,sand,'pave');
  patch(k,20,.17,-12,1.96,34,sand,'pave');
  strip(k,[[18,8],[20,5]],1.96,.17,sand,'pave');
  for(const s of sides) {
    lamp(k,s*5,25);
    for(const z of [6,16]) bench(k,s*19.5-8,z,-s*PI/2,2.2);
  }
  for(const x of [-21,-13,-5,3]) bench(k,x,-3.22,PI,2.3);
}

export function woodland(k:Sculpt,central:boolean) {
  lot(k,2);
  if(central) {
    k.at(-8,.01,8,0,()=>lake(k,8.39,7.04,1.7));
    k.at(-8,0,-9,PI/2,()=>{
      patch(k,0,.149,0,15,20,0xb66444,'concrete');
      pitch(k,10.6,16.75);
    });
    for(const x of [6.9,13.68]) for(const z of [-12,-6.86,-1.7]) bed(k,x,z,5.75,4.31,z===-1.7);
    gazebo(k,13,8,3.5,0xc58648);
    const loop=smooth([[-17,-1],[-5,0],[1,-1],[2,9],[0,16],[-8,17],[-17,14],[-18,6]],k.near?6:3);
    strip(k,loop,1.87,.23,sand,'pave',true);
    patch(k,2,.244,14.4,2.1,10.92,sand,'pave');
  } else {
    lake(k,11.43,8.3,2.31);
    const path=smooth([[0,11],[11,10],[14,2],[9,-11],[-1,-13],[-12,-8],[-15,1],[-9,9]],k.near?5:3);
    strip(k,path,2.35,.17,sand,'pave',true);
    patch(k,0,.182,15.4,2.66,9,sand,'pave');
    for(let j=0;j<16;j++) {
      const [x,z]=polar(16.03,j*TAU/16);
      if(![0,4,8,12,15].includes(j)) k.tree(x,.12,z,5.86+1.31*sin(j));
    }
    for(const s of sides) bench(k,7*s,13.07,PI+s*.36);
    gazebo(k,0,-16,3.2);
  }
  lamp(k,-3.11,16.58); lamp(k,5.21,16.74);
}
export function gate(k:Sculpt) {
  k.box(0,.05,0,5.38,.1,19.92,paving,'pave');
  for(const s of sides) {
    k.box(s*3.1,.42,0,1.8,.84,2.01,0x9b6b53,'stone');
    k.box(s*3.1,3.41,0,1.23,5.33,1.26,0xcd9e7a,'stone');
    k.box(s*3.1,5.89,0,1.83,.43,1.92,cedar,'wood');
    k.box(s*6.83,1.23,0,6.09,2.46,.59,0xd4a180,'plaster');
    k.box(s*6.83,2.44,0,6.09,.42,.81,0x51674a,'leaf');
    bed(k,s*6.94,1.21,5.87,1.59,true);
    if(k.near) {
      k.box(s*3.1,3.27,.67,.61,3.55,.13,0xab7558,'brick');
      k.ball(s*3.88,5.43,.84,.59,.94,.59,0xff963a,'lit');
      for(let i=0;i<3;i++) k.box(s*3.1,6.17+i*.27,0,2.1+i*.36,.24,2.15+i*.39,cedar,'wood');
    }
  }
  k.box(0,6.43,0,8.81,.69,1.76,0x864028,'wood');
  k.box(0,6.04,.94,2.51,.94,.21,0x284746,'metal');
  k.roof(0,6.79,0,10.69,1.42,3.86,0x365450,'tile',1.1);
  for(const s of sides) {
    bead(k,[[-5.66,7.44,s*2.08],[-4.34,6.81,s*1.91],[4.34,6.81,s*1.91],[5.66,7.44,s*2.08]],.26,0x825934,'wood');
    k.beam(4.23*s,8.2,0,4.81*s,8.72,0,.21,cedar);
  }
}

export function golf(k:Sculpt) {
  lot(k,3);
  for(let i=0;i<9;i++){
    const row=Math.floor(i/3),col=i%3,x=(col-1)*19,z=19-19*row;
    const turn=i===1?0:(i%2?-1:1)*(1+i%4);
    const path:Plan[]=[[x,z+6.6],[x,z+3.1],[x+turn,z-.3],[x+turn,z-3],[x,z-6.3]];
    const pts=smooth(path,k.near?5:3,false);
    strip(k,pts,2.9,.21,0x93633b,'wood');
    strip(k,pts,2.52,.24,0x469351,'grass');
    for(const sign of sides) {
      const rail=offset(pts,sign*1.35,false);
      bead(k,rail.map(([u,v]):Point=>[u,.283,v]),.115,oak,'wood',false);
    }
    const hole=z-6.3;
    disk(k,x,.25,hole,1.96,0x4c9850,'grass');
    disk(k,x,.257,hole,.054,iron);
    k.box(x, .833,hole,.021,1.15,.021,ivory);
    k.box(x+.15,1.29,hole,.3,.2,.018,i%2?red:0xffb13e);
    if(i!==1){
      for(const t of sides) k.box(x+turn+t*.94,.48,z,.57,.48,.56,oak,'wood');
      if(i%2===0) k.box(x+turn,.85,z,2.45,.31,.57,red,'wood');
      if(k.near) stone(k,x+6,.13,z,1.3,1,i);
    }
  }
  for(const s of sides) {
    patch(k,s*9.5,.146,0,2.41,58,sand,'pave');
    patch(k,0,.149,s*9.5,56,1.84,sand,'pave');
    lamp(k,s*12,19);
    bench(k,s*13,-13,0,1.89);
  }
  k.at(14,.12,3,0,()=>{
    k.drum(0,2.33,0,2.71,4.66,ivory,'plaster',1.64);
    k.roof(0,4.63,0,2.49,1.32,2.49,red,'tile');
    for(let i=0;i<4;i++) {
      const a=i*PI/2+.54;
      k.box(-1.41*sin(a),3.93+1.41*cos(a),1.35,.53,2.91,.14,oak,'wood',0,0,a);
    }
  });
}
