import { type Point, type Plan, type Sculpt, PI, TAU, sin, cos, sides, cedar, ivory, oak, iron, sand, paving,
  lot, polar, strip, bench, lamp, patch, bead, door, smooth, disk, join, amber } from './common';
import { stone } from './ponds';

function hut(k:Sculpt,x:number,z:number,yaw:number) {
  k.at(x,0,z,yaw,()=>{
    k.box(0,1.36,0,3.54,2.52,4.22,cedar,'wood');
    k.roof(0,2.58,0,4.92,1.79,4.18,0x745748,'wood',0,PI/2);
    k.box(0,1.22,2.14,1.34,2.12,.14,0x473529,'wood');
    k.box(0,.27,2.42,2.51,.27,.87,oak,'wood');
    if(k.near) for(const s of sides) {
      k.box(s*.78,1.33,2.21,.13,2.19,.11,oak);
      k.beam(0,4.36,2.44,s*2.06,2.61,2.44,.15,oak,'wood');
      k.at(s*1.76,0,0,s*PI/2,()=>k.win(0,1.58,0,1.34,1.05,cedar));
    }
  });
}
export function campsite(k:Sculpt) {
  lot(k,1);
  for(const s of sides) {
    hut(k,6.41*s,-5.22,-s*.44);
    hut(k,6.45*s,3.22,-s*1.21);
    k.tree(s*2.85,.12,-7.42,5.31);
    bench(k,s*2.65,7.36,PI+s*.32,3.04);
  }
  disk(k,0,.15,.51,3.08,0xb79c75,'pave');
  for(let i=0;i<12;i++) {
    const [x,z]=polar(1.59,i*TAU/12);
    stone(k,x,.17,z+.52,.45,.5,i);
    if(i%2===0) {
      k.beam(x*.67,.25,z*.67+.52,0,1.21,.52,.33,cedar,'wood');
      k.drum(x*.27,.88,z*.27+.52,.58,1.72,.5+sin(i)>.75?amber:0xff6a20,'lit',.05,5);
    }
  }
  k.drum(0,1.29,.52,.89,2.03,0xffdb65,'lit',.06,7);
}

export function lodge(k:Sculpt,big:boolean) {
  const size=big?2:1, w=big?18:10.8, d=big?14:8.7, h=big?8.56:4.39;
  const roof=big?0x4d6376:0x56745a;
  lot(k,size,big?paving:0x80a055,big?'pave':'grass');
  const z=d/2;
  k.box(0,.2,0,w+.46,.16,d+.46,0x908679,'stone');
  k.box(0,h/2,-z,w,h,.32,cedar,'wood');
  for(const s of sides) {
    k.box(s*(w+2.6)/4,h/2,z,(w-2.6)/2,h,.32,big?0x95816d:cedar,big?'stone':'wood');
    k.box(s*w/2,h/2,0,.32,h,d+.32,cedar,'wood');
    k.box(s*(w/2-.16),h/2,z+.19,.39,h,.43,0x6a4834,'wood');
    k.win(s*w*.306,2.24,z+.16,big?3.5:2,2.02,0x573f34);
    k.at(s*w/2,0,0,s*PI/2,()=>{
      for(const u of sides) {
        k.win(u*d*.26,2.3,.16,2.44,1.97,oak);
        if(big) k.win(u*d*.26,6.37,.16,2.77,2.1,cedar);
      }
    });
    k.at(0,0,-z-.17,PI,()=>{
      k.win(s*w*.23,2.26,0,2.35,1.83,oak);
      if(big) k.win(s*w*.23,6.44,0,2.54,1.88);
    });
    if(k.near) {
      for(let j=0;j<h-.46;j+=.47) {
        k.box(s*w*.5,j+.42,z+.26,.36,.33,.6,oak,'wood');
        k.box(s*(w/2+.18),j+.42,0,.055,.053,d,0x623b28);
      }
      k.box(s*1.81,2.85,z+.36,.28,.66,.29,amber,'lit');
    }
  }
  k.box(0,(h+3.33)/2,z,2.6,h-3.33,.32,cedar,'wood');
  door(k,0,z,.28,2.6,3.05,0x664335);
  if(k.open) {
    for(const s of sides) bench(k,s*2.35,-1.7,-s*PI/2,3.18,.28);
    k.box(0,.99,-z+.47,3.31,1.42,.61,cedar,'wood');
    k.box(0,1.73,-z+.47,3.54,.12,.87,oak,'wood');
    k.box(0,2.85,-z+.26,1.34,.27,.15,amber,'lit');
  }
  k.roof(0,h,0,w+2.1,big?5.7:3.64,d+2,roof,'slate',0);
  // Projecting gable above the sheltered entrance.
  const rh=big?4.1:2.43,rw=big?12.4:7.6,front=z+(big?3.71:2.82);
  k.roof(0,h-.06,front*.62,front*.88,rh,rw,roof,'slate',0,PI/2);
  k.box(0,4.04,(z+front)/2,rw-.42,.28,front-z+.29,oak,'wood');
  for(const s of sides) {
    k.box(s*(rw/2-.62),2.07,front-.43,.39,4.04,.4,cedar,'wood');
    k.beam(s*(rw/2-.62),2.96,front-.43,s*(rw/2-1.72),4,front-.43,.24,cedar,'wood');
    k.beam(s*rw/2,h,front*1.06,0,h+rh,front*1.06,.22,oak,'wood');
    if(big) {
      k.win(s*5,6.28,z+.18,3.6,2.74,oak,0x527381,3);
      k.win(s*1.27,6.16,z+.18,2.23,3.28,cedar);
      k.at(s*6.85,0,4.14,0,()=>{
        k.box(0,10.16,0,2.96,3.53,2.93,cedar,'wood');
        k.roof(0,11.86,0,3.5,1.53,3.65,roof,'slate',0,PI/2);
        k.win(0,11.04,1.47,1.76,1.4,oak);
      });
    }
    const bx=s*(size*7.61);
    k.tree(bx,.12,-size*6.92,big?9.14:5.11);
    bench(k,bx,size*6.26,-s*PI/2,big?4.29:2.72);
  }
  if(big) {
    k.rail(0,4.17,front,rw-.44,1.32,cedar);
    for(const s of sides) {
      k.box(s*5.81,6.32,front-.43,.32,4.41,.35,cedar,'wood');
      k.beam(s*5.81,7.19,front-.43,s*4.44,8.58,front-.43,.24,oak,'wood');
      k.box(s*12.61,.46,13.43,5.53,.81,2.16,0x938878,'stone');
      k.box(s*12.61,.99,13.43,5.18,.44,1.82,0x668443,'leaf');
      lamp(k,s*4.7,14.18);
    }
    for(const s of sides) k.at(s*(rw/2-.24),4.17,z+1.86,PI/2,()=>k.rail(0,0,0,3.71,1.32,cedar));
  }
  k.box(w*.32,h+1.87,-d*.25,1.28,6.04,1.32,0x8c7d6a,'stone');
  k.box(w*.32,h+4.99,-d*.25,1.54,.29,1.58,iron);
  patch(k,0,.15,(z+size*10)/2,3.83,size*10-z,sand,'pave');
}
export function trail(k:Sculpt) {
  lot(k,3);
  const pts:Plan[]=[[0,29],[-1,22],[-7,16],[1,8],[6,2],[-1,-3],[3,-12]];
  strip(k,smooth(pts,k.near?6:3,false),4,.174,sand,'pave');
  for(const [x,z,r,h] of [[-9,-16,11,15],[11,-17,10,17],[0,-17,12,24]]) {
    k.at(x,.13,z,0,()=>{
      const n=k.near?13:7;
      const ring=(radius:number,y:number):Point[]=>Array.from({length:n},(_,i)=>{
        const a=i*TAU/n,scale=radius*(.89+.16*sin(i*7.3+x));
        return [scale*sin(a)+y*.066,y*(1+.068*cos(7*i)),scale*cos(a)];
      });
      const foot=ring(r,0),mid=ring(.69*r,h*.45),snow=ring(.31*r,h*.79),peak=ring(.05*r,h);
      join(k,foot,mid,0x758467,'stone'); join(k,mid,snow,0x848786,'stone'); join(k,snow,peak,ivory,'stone');
      k.face(peak,ivory,'stone');
    });
  }
  for(const s of sides) {
    for(let i=0;i<6;i++) {
      const z=24-9*i,x=s*(21.6+1.97*sin(i));
      k.tree(x,.12,z,8.17+2.02*cos(i));
      stone(k,x-3*s,.12,z+2,2.53,2.63,i);
    }
    k.at(s*12,0,s*3+13,-s*.51,()=>{
      for(const u of sides) k.box(u*3.47,2.35,0,.4,4.58,.44,cedar,'wood');
      k.box(0,3.61,0,8.2,3.26,.42,oak,'wood');
      k.box(0,3.63,.244,7.48,2.73,.14,0xe6dbb9,'pave');
      k.roof(0,5.21,0,8.98,1.09,2.26,cedar,'wood',0);
      if(k.near) {
        bead(k,[[-3,2.77,.36],[-1.9,3.49,.36],[-1.01,3.27,.36],[.48,4.43,.36],[1.44,3.68,.36],[2.69,4.37,.36]],.12,0x458363);
        k.box(0,2.56,.36,6,.12,.08,0x7d5640);
      }
    });
  }
  if(k.near) for(let j=0;j<17;j++) {
    const x=17*cos(j*2.39),z=-9.74+5.72*sin(j*2.39);
    if(Math.abs(x)>4) stone(k,x,.12,z,2.09+.77*cos(j),3.12+1.66*sin(j),j);
  }
  lamp(k,4,25); bench(k,-11,24,PI,5.43);
}

export function theater(k:Sculpt) {
  lot(k,2);
  disk(k,0,.144,-3,15.77,0xc0ad8e,'pave',32);
  k.at(0,0,-8,0,()=>{
    k.drum(0,.71,0,14.4,1.24,oak,'wood',14.4,26);
    k.box(0,4.49,-4.13,15.68,8.84,.53,0x674737,'wood');
    k.box(0,9.21,-.31,16.98,.59,8.76,0x865c43,'wood',0,-.076);
    for(const s of sides) {
      k.box(s*7.61,4.46,-.32,.56,8.82,7.98,cedar,'wood');
      k.box(s*7.59,4.56,3.62,.65,9.03,.72,0x9c9081,'stone');
    }
    if(k.near) for(let j=-4;j<=4;j++) k.box(j*1.55,9.14,3.99,.53,.69,.66,amber,'lit');
  });
  const n=k.near?18:9;
  for(const s of sides) {
    const arc=(r:number,y:number):Point[]=>Array.from({length:n+1},(_,i)=>{
      const a=s*(.11+i*1.95/n);
      return [r*sin(a),y,r*cos(a)-.69];
    });
    for(let i=0;i<7;i++) {
      const r=8.12+i*1.51,h=.93+.72*i;
      const a=arc(r,h),b=arc(r+1.51,h);
      const surface=(A:Point[],B:Point[],c:number)=>join(k,s===1?A:B,s===1?B:A,c,'stone',false);
      surface(a,arc(r,h-.82),0x897e70);
      surface(b,a,0xd5cfc0);
      if(i===6) surface(arc(r+1.51,.12),b,0x999381);
      if(k.near) bead(k,arc(r+.92,h+.09),.24,0xa39278,'wood');
      for(const j of [0,n]) {
        const v=a[j],u=b[j];
        const wall:Point[]=[v,u,[u[0],.12,u[2]],[v[0],.12,v[2]]];
        k.face((j===0)===(s===1)?wall:wall.reverse(),0xa49b90,'stone');
      }
    }
    k.tree(s*14.64,.12,-14.69,7.42);
  }
}
