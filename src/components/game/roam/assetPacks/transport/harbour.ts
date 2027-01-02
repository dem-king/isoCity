import { parcels } from '@/games/isocity/types/sports';
import { scaledPart } from '../../modelScale';
import type { Builder } from '../../realisticAssets/geometry';
import type { Point } from '../../realisticAssets/kit';
import {
  type K, beacon, brass, cream, curb, each, glass, gold, ground, ink,
  iron, lamp, oak, pi, red, sides, strip, teak, white, zinc,
} from './parts';

function container(k:K,x:number,y:number,z:number,c:number,long=false) {
  const d=long?12.192:6.058;
  k.box(x,y+1.2955,z,2.438,2.591,d,c,'metal');
  if(!k.near) return;
  for(const s of sides) {
    k.box(x+s*.59,y+1.29,z+d/2,.067,2.3,.085,zinc,'metal');
    k.box(x+s*1.153,y+1.29,z+d/2,.092,2.58,.087,iron,'metal');
    k.box(x+s*1.14,y+2.55,z,.084,.085,d-.05,zinc,'metal');
  }
  k.box(x,y+2.1,z+d/2+.033,.76,.41,.035,cream);
}

function gantry(k:K,x:number,z:number,high:boolean) {
  const paint=high?0xea962c:0xe6b23d;
  k.at(x,0,z,0,()=>{
    for(const s of sides) {
      k.box(s*3.94,1.18,0,.79,1.18,11.67,iron,'metal');
      k.box(s*3.94,11.31,-.9,.61,.74,21.32,paint,'metal');
      for(const j of sides) {
        k.beam(s*3.91,1.41,j*4.8,s*3.9,11.31,j*2.7,.67,paint,'metal');
        if(k.near) k.box(s*3.94,.76,j*4.85,1.13,.87,2.22,ink,'metal');
        if(k.near) {
          k.beam(s*3.91,4,j*4.31,s*3.9,9.78,-j*2.91,.158,paint,'metal');
          k.box(s*3.94,1.76,j*4.32,.42,.3,.44,gold,'lit');
        }
      }
      k.beam(s*3.94,11.33,-2.61,s*3.94,19.41,-3.04,.47,paint,'metal');
      k.beam(s*3.94,11.34,4.41,s*3.94,19.41,-3.04,.31,paint,'metal');
      for(const end of [-11.22,9.62]) k.beam(s*3.91,19.29,-3.04,s*3.91,11.66,end,.122,iron,'metal');
      k.box(0,11.25,s*10.48-.89,8.52,.68,.43,paint,'metal');
      if(k.near) k.box(s*3.94,19.7,-3.04,.28,.37,.31,red,'lit');
      if(k.near) {
        k.box(s*3.94,11.98,-.9,.13,.12,21.2,cream,'metal');
        each(9,(_,t)=>k.box(s*3.94,11.78,-11.34+20.92*t,.084,.61,.086,paint,'metal'));
      }
    }
    k.box(0,19.26,-3.04,8.32,.4,.47,paint,'metal');
    k.box(0,11.42,6.17,8.1,.4,4.38,zinc,'metal');
    k.box(0,12.79,6.14,5.63,2.43,3.8,cream,'metal');
    k.box(0,12.96,8.05,4.52,1.28,.14,glass,'curtain');
    if(k.near) k.box(0,14.12,6.11,5.89,.32,4.09,paint,'metal');
    k.box(0,11.41,-7.72,8.1,.67,2.84,iron,'metal');
    // The operator and twistlocks keep the same dimensions on both frames.
    const unit=1/(high?2.55:1.35);
    const spread=(high?12.192:6.058)*unit;
    for(const s of sides) for(const j of sides)
      k.box(s*(spread/2-.23*unit),8.85,-7.72+j*unit,.067*unit,4.52,.067*unit,ink);
    k.box(0,6.59,-7.72,spread,.51*unit,2.438*unit,paint,'metal');
    if(k.near) {
      const centre=11.075-1.405*unit;
      k.box(2.94,centre,-7.72,2.34*unit,2.81*unit,2.65*unit,paint,'metal');
      k.box(2.94,centre+.32*unit,-7.72,2.51*unit,1.52*unit,2.76*unit,glass,'glass');
      k.box(2.94,centre-1.37*unit,-7.72,2.52*unit,.22*unit,2.82*unit,zinc,'metal');
    }
  });
}

// +Z is the landward edge. Quay face and fenders stop inside the shore tile.
// No static ship: the adjacent water cell belongs to the boat and barge systems.
export function port(wharf:boolean):Builder {
  return k=>{
    const n=wharf?parcels.cargo_wharf:parcels.container_port,r=n*10;
    const edge=-r+(wharf?23:1), deck=.6;
    if(wharf) ground(k,n,0x337f94,'pool',.12);
    k.box(0,-.8,(r+edge)/2,2*r-.15,2.8,r-edge-.15,0xa7a699,'concrete');
    const palette=[0x28738b,0xce5433,0x496b98,0xe3a63b,0x487868,0xefdfbc];
    for(const s of sides) {
      if(wharf) k.box(s*(r-8),-.8,edge-11.4,15.92,2.8,23,curb,'concrete');
      const scale=wharf?1.35:2.55;
      const z=edge+12*scale;
      for(let j=0;j<(wharf?1:2);j++){
        const x=s*(wharf?31:26+j*44);
        k.at(x,deck*(1-scale),z,0,()=>gantry(scaledPart(k,scale),0,0,!wharf));
        for(const t of sides) strip(k,x+t*3.94*scale,.614,z,.29,scale*20,iron);
      }
      for(const x of [4,8.4]) strip(k,s*x,.628,(r+edge)/2,.18,r-edge-3,x===4?white:gold);
      for(let j=0;j<n-1;j++){
        const x=s*(7+j*10);
        k.box(x,.12,edge,2.2,2.7,.85,ink);
        k.drum(x,1,edge+1.27,.64,.86,iron,'metal',.8,8);
      }
      for(let block=0;block<(wharf?2:3);block++){
        const x=s*(17+block*(wharf?20:28));
        for(let j=0;j<(wharf?4:6);j++){
          const u=x+s*j*2.83;
          for(let row=0;row<(wharf?2:4);row++){
            const v=r-15-17*row;
            const count=1+(j*13+row*7+block*5)%4;
            const c=palette[(row+block+j)%6];
            if(!k.near) k.box(u,deck+1.2955*count,v,2.438,2.591*count,row%2?6.058:12.192,c,'metal');
            else for(let h=0;h<count;h++) container(k,u,deck+h*2.591,v,palette[(row+block+j+h)%6],row%2===0);
          }
        }
      }
      for(const j of [-1,0,1]) beacon(k,s*(r-4),deck,j*r*.86,wharf?14:23,pi);
      if(k.near) for(let j=0;j<n;j++) strip(k,s*5.7,.629,r-4-j*7,.16,3,white);
    }
    strip(k,0,.62,r-4,7.8,.26,white);
    for(const u of [-12,12]) {
      k.box(u,2.19,r-6,4.8,3.18,7.11,cream,'concrete');
      k.box(u,2.54,r-6,4.87,1.36,7.18,glass,'curtain');
      k.box(u,3.98,r-6,5.55,.43,8,zinc,'metal');
    }
  };
}

function drumWall(k:K, z:number) {
  // Leave the actual masonry open behind the door, including the inside face.
  const a=Math.asin(1.34/3.62), n=k.near?26:10;
  const point=(i:number,y:number,r:number):Point=>{
    const t=a+(2*pi-2*a)*i/n;
    return [Math.sin(t)*r,y,Math.cos(t)*r];
  };
  for(let i=0;i<n;++i) {
    k.face([point(i,1.1,3.62),point(i+1,1.1,3.62),point(i+1,4.9,3.62),point(i,4.9,3.62)],cream,'stone');
    k.face([point(i,4.9,3.33),point(i+1,4.9,3.33),point(i+1,1.1,3.33),point(i,1.1,3.33)],0x908679,'stone');
  }
  for(const s of sides) k.box(s*1.3,2.91,z,.29,3.64,.72,curb,'stone');
  k.box(0,4.59,z,2.91,.76,.62,curb,'stone');
  if(!k.open) {
    k.box(0,2.65,z,2.43,3.11,.21,teak,'wood');
    if(k.near) {
      k.box(0,3.3,z+.135,1.21,.77,.1,glass,'glass');
      k.box(.81,2.46,z+.21,.16,.28,.21,brass,'metal');
    }
  }
}

export const lighthouse:Builder = k=>{
  k.drum(0,.14,0,17.1,.6,0x758860,'grass',15.74,16);
  each(k.near?20:6,(_,t)=>{
    const a=1.04+t*4.21;
    k.ball(7.7*Math.sin(a),.38,7.7*Math.cos(a),3.29,1.74+.84*Math.cos(a*7),3.13,
      a<2.2?0x83837a:0x938b7b,'stone');
  });
  k.drum(0,.57,0,12.75,1.06,0x9b9282,'stone',12.23,16);
  each(5,(i)=>k.box(0,.107*(i+1),9.24-i*.68,4.24,.214*(i+1),.7,curb,'stone'));
  drumWall(k,3.39);
  for (let i=0;i<5;i++) {
    const bottom=7.24-i*.56;
    k.drum(0,6.37+i*2.94,0,bottom,2.94,i%2?0xf3ebd5:0xb94032,'plaster',bottom-.56,24);
    if(k.near) k.at(0,6.37+i*2.94,0,i*pi*.58,()=>{
      const r=bottom/2-.14;
      k.box(0,0,r,.96,1.57,.14,cream,'stone',0,-.095);
      k.box(0,0,r+.069,.63,1.22,.13,glass,'glass',0,-.095);
      k.box(0,-.78,r+.14,1.16,.13,.35,curb,'stone');
    });
  }
  k.drum(0,19.97,0,4.47,.76,cream,'stone',6.73,20);
  k.drum(0,20.49,0,6.94,.31,iron,'metal',6.94,20);
  k.drum(0,21,0,1.68,.73,cream,'stone',1.68,16);
  k.drum(0,22.58,0,1.51,2.47,lamp,'lit',1.51,16);
  if(k.near) {
    // Brass ladder and matching deck hatch. The annular gallery gives a
    // continuous 360° sightline between the lens housing and the handrail.
    for(const s of sides) k.box(.45*s,3,-2.62,.084,3.81,.12,brass,'metal');
    each(11,i=>k.box(0,1.35+i*.33,-2.62,.94,.062,.1,iron,'metal'));
    k.box(0,20.659,2.05,1.17,.028,1.22,iron,'metal');
    each(5,i=>k.box(0,20.68,1.61+i*.22,1.05,.023,.058,zinc,'metal'));
    each(9,i=>k.drum(0,21.41+i*.28,0,1.62,.051,i%4?brass:iron,'metal',1.62,16));
  }
  each(k.near?16:8,(i)=>{
    const n=k.near?16:8, a=i*2*pi/n, b=a+2*pi/n;
    k.box(3.21*Math.sin(a),21.25,3.21*Math.cos(a),.095,1.26,.1,iron,'metal');
    k.beam(3.21*Math.sin(a),21.86,3.21*Math.cos(a),3.21*Math.sin(b),21.86,3.21*Math.cos(b),.105,iron,'metal');
    if(i%2===0) k.box(.91*Math.sin(a),22.59,.91*Math.cos(a),.16,2.57,.16,iron,'metal');
  });
  k.drum(0,23.96,0,5.18,.37,iron,'metal',5.31,20);
  k.drum(0,25.08,0,5.19,1.95,0x32776b,'metal',.53,20);
  k.drum(0,26.61,0,.55,1.42,brass,'metal',.12,10);
  if(k.near) k.ball(0,26.74,0,.74,.72,.74,brass,'metal');
  if(k.near) {
    k.box(0,4.21,3.89,.38,.48,.32,lamp,'lit');
    for(const s of sides) {
      k.beam(s*2.21,1.14,5.45,s*2.21,.15,9.36,.41,curb,'stone');
      k.ball(s*5.79,.76,4.09,2.1,1.32,2.21,0x718f43);
    }
  }
};
