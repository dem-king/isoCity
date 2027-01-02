import { type Point, type Sculpt, PI, TAU, sin, cos, sides, steel, cedar, ivory, oak, iron, sand, paving, red, aqua, amber,
  lot, polar, bench, patch, bead, disk, join, offset, lamp, fence, profile, rim } from './common';
import { coasterLayouts, coasterPlan, riverPlan, riverHeight, ridePose } from './tracks';
import { basin } from './water';
import { stone } from './ponds';

const yellow=0xffcb49, blue=0x346799;
function station(k:Sculpt,w:number,d:number,z:number) {
  k.box(0,.41,z,w,.59,d,oak,'wood');
  for(const s of sides) for(const t of sides) k.box(s*(w/2-.17),2.27,z+t*(d/2-.22),.23,3.98,.24,cedar,'wood');
  k.roof(0,4.14,z,w+.82,1.56,d+.87,0x936144,'wood',0);
  k.box(0,.31,z+d/2+.63,3.46,.36,1.26,cedar,'wood');
  if(k.near) for(const s of sides) k.rail(s*w*.34,.71,z+d/2,w*.29,1.12,cedar);
}
function wheel(k:Sculpt,small:boolean) {
  const r=small?12.4:15.22,h=r+4.91,n=k.near?(small?16:20):12;
  const node=(i:number,rad:number,z:number):Point=>[rad*sin(TAU*i/n),h+rad*cos(TAU*i/n),z];
  k.box(0,.33,0,2*r+.43,.43,13.04,0xb0a595,'stone');
  for(const s of sides) {
    for(const t of sides) {
      k.beam(t*r*.67,.51,5.63*s,0,h,s*2.39,.83,blue,'metal');
      k.box(t*r*.67,.71,s*5.63,2.4,.74,2.44,steel,'concrete');
      if(k.near) k.beam(t*r*.67,.63,s*5.63,0,h*.52,s*3.86,.19,steel,'metal');
    }
    if(s===1) k.box(0,h,0,1.07,1.09,6.42,iron,'metal');
    k.ball(0,h,s*2.89,3.8,3.8,1.24,blue,'metal');
    k.ball(0,h,s*3.39,1.63,1.63,.66,yellow,'metal');
  }
  if(!small) {
    // Landing meets the cabin floor midway between the two wheel planes.
    for(let i=0;i<10;i++) k.box(0,.70+.17*i,6.03-i*.45,2.52,.36,.46,oak,'wood');
    k.box(0,2.30,1.56,2.52,.22,.52,oak,'wood');
  }
  if(!small && k.near && k.open) { station(k,10.4,4.4,6.47); return; }
  spokes(k,r,n,h);
  for(let i=0;i<n;i++) {
    const [x,y]=node(i,r,0),c=[red,yellow,blue,0x429989,0xda8043][i%5];
    if(!k.near) {
      k.box(x,y-1.22,0,2.52,2.47,2.64,c,'metal');
      continue;
    }
    k.at(x,y-2.5,0,0,()=>gondola(k,c));
  }
  station(k,10.4,4.4,6.47);
}
export function gondola(k:Sculpt,c:number) {
  k.box(0,2.5,0,.17,.22,3.27,steel,'metal');
  k.box(0,-.10,0,2.42,.20,2.47,c,'metal');
  k.box(0,.46,-1.15,2.32,.93,.12,c,'metal');
  k.box(0,.38,-.1,1.98,.14,.55,oak,'wood');
  k.box(0,.717,-.4,1.98,.69,.11,cedar,'wood');
  k.box(0,.87,.46,1.91,.068,.07,steel,'metal');
  k.box(0,2.19,0,2.63,.18,2.61,c,'metal');
  k.box(0,2.36,0,.21,.56,.27,iron);
  for(const s of sides) {
    k.box(s*1.1,.55,0,.17,1.1,2.4,c,'metal');
    k.box(s*.86,.55,1.12,.52,1.1,.12,c,'metal');
    for(const u of sides) k.box(s*1.03,1.46,u*1.09,.12,1.32,.13,ivory,'metal');
  }
}
export function spokes(k:Sculpt,r:number,n:number,h:number) {
  const node=(i:number,rad:number,z:number):Point=>[rad*sin(TAU*i/n),h+rad*cos(TAU*i/n),z];
  for(const s of sides) {
    for(let i=0;i<n;i++) {
      const z=1.48*s,outer=node(i,r,z),inner=node(i,r-1.11,z);
      k.beam(...outer,...node(i+1,r,z),.31,0xc9814c,'metal');
      k.beam(...inner,0,h,z,.112,steel,'metal');
      if(k.near) {
        k.beam(...inner,...node(i+1,r-1.11,z),.17,0xac6439,'metal');
        k.beam(...outer,...node(i+.5,r-1.11,z),.12,ivory,'metal');
        k.beam(...node(i+.5,r-1.11,z),...node(i+1,r,z),.12,ivory,'metal');
        k.beam(...outer,...inner,.16,iron);
        k.ball(outer[0],outer[1],z+.15*s,.41,.42,.42,amber,'lit');
        k.beam(...inner,...node(i+1,3.61,z),.065,ivory,'metal');
      } else k.beam(...outer,...inner,.18,steel);
    }
  }
}
export function ferris(k:Sculpt) {
  lot(k,2);
  patch(k,0,.14,0,35,22,paving,'pave');
  wheel(k,false);
  for(const s of sides) k.at(s*9.36,0,10.63,0,()=>fence(k,12,1.43));
  patch(k,0,.18,14.2,5.87,11.44,sand,'pave');
  for(const s of sides) lamp(k,s*6.6,13);
}

function coaster(k:Sculpt,w:number,d:number,high:number) {
  const n=k.near?128:48;
  // A low straight for boarding, two unequal lift hills and a low valley.
  const {path,heights}=coasterPlan(w,d,high,n);
  const rail=(off:number,dy=0)=>offset(path,off).map(([x,z],i):Point=>[x,heights[i]+dy,z]);
  const l=rail(-.86),r=rail(.86),spine=rail(0,-.55);
  if(k.near) bead(k,spine,.45,0x6a382d,'metal',true);
  if(k.near) for(const line of [l,r]) bead(k,line,.18,0xcc532a,'metal',true);
  else {
    join(k,r,l,0xac4c2b,'metal'); join(k,l,r,0x703931,'metal');
    join(k,r,spine,0xc58244,'metal'); join(k,spine,l,0xc58244,'metal');
  }
  for(let i=0;i<n;i++) {
    const [x,y,z]=spine[i];
    if(k.near) k.beam(...l[i],...r[i],.14,oak,'wood');
    if(k.near) {
      k.beam(...l[i],...spine[i],.128,red,'metal');
      k.beam(...r[i],...spine[i],.128,red,'metal');
    }
    if(i%(n/(k.near?32:16))===0) {
      k.box(x,(y+.46)/2,z,.36,y+.46,.36,steel,'metal');
      if(k.near) k.box(x,y-.23,z,.51,.19,.52,amber,'lit');
      if(k.near) k.box(x,.57,z,.95,.94,.95,paving,'concrete');
      if(k.near && y>5) {
        const [u,,v]=spine[(i+4)%n];
        k.beam(x,y-.61,z,u,.57,v,.19,iron,'metal');
        k.beam(x,.57,z,u,heights[(i+4)%n]-1.12,v,.19,steel,'metal');
      }
    }
  }
  // Bank the train along the tangent of the second hill.
  if(!k.open || !k.near || w===23) for(let i=0;i<4;i++) {
    const j=Math.round(n*.72)+i, [x,z]=path[j];
    const [a,b]=path[(j+1)%n],[e,f]=path[j-1];
    const slope=Math.atan2(heights[(j+1)%n]-heights[j-1],Math.hypot(a-e,b-f));
    k.at(x,heights[j]+.49,z,Math.atan2(a-e,b-f),()=>{
      k.box(0,0,0,1.96,.79,1.53,i%2?red:yellow,'metal',0,-slope);
      k.box(0,.59,-.34,1.67,.67,.39,iron,'metal',0,-slope);
    });
  }
  // Raised platform alongside the rails. Keep the train envelope clear.
  for(const sign of sides) for(const end of sides)
    k.box(4.41*sign,3.19,d+end*2.15,.22,6.22,.25,cedar,'wood');
  k.roof(0,6.21,d,10.02,1.46,5.55,0x936144,'wood',0);
  k.box(0,1.64,d+1.94,8.52,3.12,1.61,oak,'wood');
  for(let j=0;j<14;j++) {
    const h=.22*(j+1);
    k.box(0,h/2+.12,d+6.34-j*.269,2.93,h,.277,oak,'wood');
  }
}
export function roller(k:Sculpt) {
  lot(k,4);
  const c=coasterLayouts.roller_coaster_small;
  coaster(k,c.w,c.d,c.high);
  for(const s of sides){
    lamp(k,s*6,36);
    bench(k,s*11,36,PI,2.2);
  }
  for(const s of sides) for(const u of sides) k.tree(8*s,.12,5*u,6.41);
  patch(k,0,.15,36,4,7.9,sand,'pave');
}
function carousel(k:Sculpt,r:number,c:number) {
  k.drum(0,.49,0,2*r,.74,0x983e32,'wood',2*r,20);
  k.drum(0,.97,0,1.97*r,.27,oak,'wood',1.97*r,20);
  k.drum(0,3.76,0,2,5.69,amber,'metal',1.61,12);
  const n=16;
  for(let i=0;i<n;i++) {
    const [x,z]=polar(r,i*TAU/n),[a,b]=polar(r,(i+1)*TAU/n);
    k.face([[x,6.41,z],[a,6.41,b],[0,9.57,0]],i%2?c:0xffe6aa,'plain');
    k.face([[x,5.73,z],[a,5.73,b],[a,6.41,b],[x,6.41,z]],i%2?ivory:c);
    if((!k.open || !k.near || r!==7.63) && i%(k.near?2:4)===0) k.at(x*.73,0,z*.73,i*TAU/n,()=>{
      k.box(0,3.66,0,.14,5.43,.14,amber,'metal');
      k.ball(0,2.45,0,2.49,.97,.95,ivory,'wood');
      if(k.near) k.ball(.86,3.18,0,.96,1.23,.74,ivory,'wood');
      if(k.near) {
        for(const s of sides) k.beam(s*.56,2.33,0,s*.86,1.53,0,.21,ivory,'wood');
        k.box(0,2.93,0,.89,.23,.78,c,'wood');
        k.box(1.24,3.44,0,.61,.41,.51,ivory);
      }
    });
    if(k.near) k.ball(x,5.81,z,.44,.49,.44,amber,'lit');
  }
  const ceiling:Point[]=Array.from({length:n},(_,i)=>[r*sin(TAU*i/n),5.74,r*cos(TAU*i/n)]);
  k.face(ceiling.reverse(),oak,'wood');
  k.drum(0,10.11,0,1.1,1.8,amber,'metal',.12);
}
export function fair(k:Sculpt,big:boolean) {
  const size=big?10:3;
  lot(k,size);
  patch(k,0,.15,7,32,size*20-15,sand,'pave');
  patch(k,0,.16,6,size*20-4,17.92,sand,'pave');
  if(big) {
    const c=coasterLayouts.amusement_park;
    k.at(-50,0,-45,0,()=>wheel(k,true));
    k.at(c.x,0,c.z,0,()=>coaster(k,c.w,c.d,c.high));
    for(const s of sides){
      const x=s*47;
      k.at(x,0,43,0,()=>carousel(k,s===1?10.46:8.5,s===1?blue:red));
      patch(k,x,.151,36,9.5,84,sand,'pave');
      patch(k,0,.154,s*74,104,8,sand,'pave');
      patch(k,s*75,.148,35,6,78,sand,'pave');
      for(const z of [22,44,66]) {
        lamp(k,s*69,z);
        k.at(s*83,0,z,PI*s/2,()=>station(k,7.6,4.8,0));
        bench(k,s*66,z,PI*s/2,2.6);
      }
    }
    patch(k,-50,.15,-24,8,50,sand,'pave');
    patch(k,42,.158,3,6,8,sand,'pave');
    k.at(-29,0,22,0,()=>{
      basin(k,7.23);
      k.drum(0,2.45,0,1.42,3.17,ivory,'stone',.76);
      k.drum(0,4.22,0,.92,.81,ivory,'stone',4.38);
      k.drum(0,6,0,.51,3.11,aqua,'pool',.19);
    });
  } else {
    k.at(0,0,-9,0,()=>coaster(k,23,14.8,16.9));
    for(let i=0;i<5;i++) k.box(11.10+.33*i,.22+i*.196,21, .36,.21,1.75,oak,'wood');
    for(const s of sides) k.at(s*17,0,15,0,()=>carousel(k,s>0?7.63:8.13,s>0?red:blue));
  }
  if(k.near) {
    for(const s of sides) {
      const x=s*(big?91.4:26.3);
      for(const z of big?[-78,-56,-30,9,25,53,78]:[-14,2,19]) k.tree(x,.12,z,big?7.46:5.62);
      for(const z of big?[3,23,56]:[3,17]) lamp(k,s*10,z);
      k.at(s*(big?26:13),0,big?59:0,0,()=>station(k,5.21,3.36,0));
    }
  }
  const front=size*10-5.73;
  for(const s of sides) {
    k.at(s*6.66,0,front,0,()=>{
      k.drum(0,4.91,0,4.16,9.6,0xf1ba6d,'plaster',3.56,12);
      k.drum(0,12.21,0,4.56,5.16,red,'metal',.17,12);
      k.ball(0,14.84,0,.76,.76,.76,amber,'lit');
      k.box(0,3.13,1.92,1.6,2.81,.16,0x405e75,'glass');
    });
    lamp(k,s*10,front);
    bench(k,s*14,front,PI,4.7);
  }
  k.box(0,7.47,front,12.21,2.64,.89,red,'metal');
  if(k.near) for(let j=-5;j<=5;j++) k.ball(j,7.47,front+.51,.54,.67,.38,amber,'lit');
}

export function river(k:Sculpt,flume:boolean) {
  lot(k,flume?5:6);
  const pts=riverPlan(flume,k.near?5:3);
  const n=pts.length;
  const height=(i:number)=>riverHeight(flume,i/n*14);
  const dock=ridePose(flume?'log_flume':'river_rapids',0);
  const front=dock.z+4.57,edge=flume?50:60;
  patch(k,dock.x,.15,(front+edge)/2,5.6,edge-front,sand,'pave');
  k.box(dock.x,.865,dock.z+2.49,6.45,1.51,.75,oak,'wood');
  for(const s of sides) {
    lamp(k,dock.x+s*4,front);
    bench(k,dock.x+s*9,edge-2,PI,2.1);
    for(let i=0;i<6;i++) k.tree(s*(edge-4),.15,(i-2.5)*edge*.32,7+i%3);
  }
  for(let j=0;j<6;j++) {
    const h=.246*(j+1);
    k.box(dock.x,.12+h/2,front-.16-j*.31,2.4,h,.32,oak,'wood');
  }
  const path=(dx:number,dy:number):Point[]=>offset(pts,dx).map(([x,z],i)=>[x,height(i)+dy,z]);
  join(k,path(2.46,0),path(-2.46,0),aqua,'pool');
  join(k,path(-2.45,-.66),path(2.45,-.66),cedar,'wood');
  for(const s of sides) {
    const a=path(s*2.45,.64),b=path(s*2.45,-.66);
    // Ground-contact skirts for the low reach, with piers under elevated bends.
    const bottom=b.map(([x,y,z]):Point=>[x,Math.min(y-.08,.12),z]);
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      if(Math.max(b[i][1],b[j][1])<1.28) {
        const panel=[bottom[i],bottom[j],b[j],b[i]];
        k.face(s===1?panel:panel.reverse(),0x928073,'stone');
      }
    }
    join(k,s===1?b:a,s===1?a:b,cedar,'wood');
    join(k,s===1?a:b,s===1?b:a,oak,'wood');
    if(k.near) bead(k,a,.24,oak,'wood',true);
    for(let j=0;j<n;j+=k.near?3:6) {
      const [x,y,z]=a[j];
      if(k.near||y>2) k.box(x,y/2,z,.31,y+.12,.31,cedar,'wood');
      if(y>3 && k.near) {
        const [u,,v]=b[(j+3)%n];
        k.beam(x,y-1.32,z,u,.16,v,.23,cedar,'wood');
      }
    }
  }
  if(flume) {
    for(let i=0;i<5;i++) {
      stone(k,-16,.14,-28+i*8,6.2,12-i*1.6,i);
      stone(k,11,.12,-28+i*7,5.46,9-i*1.47,i+1);
    }
    for(let i=0;i<(k.near?12:5);i++) k.ball(1.82*sin(i),1.21,10+1.23*cos(i*4.6),.83,.77,1.41,ivory,'pool');
    k.at(23,0,-25,0,()=>{ k.tree(0,.12,0,6.56); k.tree(4.44,.12,5.45,7.22); });
    if(!k.open || !k.near) {
      const {x,y,z,dx,dz}=ridePose('log_flume',.8);
      k.at(x,y,z,Math.atan2(dx,dz),()=>{
        k.box(0,-.09,0,1.88,.21,2.38,oak,'wood');
        for(const s of sides) k.box(s*.87,.15,0,.17,.66,2.34,cedar,'wood');
        k.box(0,.24,.92,1.72,.57,.53,cedar,'wood');
        k.box(0,.21,-1.06,1.72,.49,.21,cedar,'wood');
      });
    }
  } else {
    k.at(-51,0,0,PI/2,()=>{
      station(k,12.64,6.3,0);
      k.box(0,.94,3.72,12.51,1.62,1.59,cedar,'wood');
      k.box(0,.94,-3.72,12.51,1.62,1.59,cedar,'wood');
    });
    for(let i=0;i<4;i++) {
      k.tree(-20+i*6,.12,-12+i*9,5.4+i*.44);
      stone(k,-28+i*8,.12,-6+i*8,4.69,4.68,i);
    }
    const raft=ridePose('river_rapids',.8);
    if(!k.open || !k.near) k.at(raft.x,raft.y,raft.z,0,()=>{
      profile(k,[[1.5,-.31],[1.77,.16],[1.51,.64],[1.17,.54],[1.1,-.04]],yellow,'metal',14);
      disk(k,0,-.01,0,1.22,iron);
      rim(k,0,.62,0,1.52,.23,red);
    });
  }
}
