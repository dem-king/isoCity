import { scaledPart } from '../../modelScale';
import type { Builder } from '../../realisticAssets/geometry';
import type { Point } from '../../realisticAssets/kit';
import {
  type K, brass, cream, each, fence, flag, flight, glass, ink, iron, oak, pi, red, sea,
  sides, teak, white, zinc,
} from './parts';

// Lofts have five chines from keel to gunwale. The bow is local +Z.
function hull(k:K,l:number,w:number,h:number,c:number,trim:number,deck:number,doubleEnd=false) {
  const shape=doubleEnd?[.02,.64,.92,1,1,.92,.6,.02]:[.61,.91,1,1,.96,.78,.42,.02];
  const stations=k.near?[0,1,2,3,4,5,6,7]:[0,2,4,6,7];
  const n=stations.length;
  const point=(i:number,s:number,j:number):Point=>{
    const f=stations[i], u=f/7;
    const rise=Math.pow((u-.41)*1.7,2);
    return [
      s*shape[f]*w*.5*[.53,.84,.99,1,.93][j],
      ([-.22,.21,.69,.79,1][j]+rise*(j+1)*.042)*h,
      (u-.5)*l*(.88+.03*j),
    ];
  };
  const colors=[ink,c,trim,c];
  for(let i=0;i<n-1;i++) {
    for(const s of sides) for(let j=0;j<4;j++) {
      const a=[point(i,s,j),point(i,s,j+1),point(i+1,s,j+1),point(i+1,s,j)];
      k.face(s>0?a:a.reverse(),colors[j],c===teak?'wood':'plain');
    }
    k.face([point(i,-1,4),point(i+1,-1,4),point(i+1,1,4),point(i,1,4)],deck,'wood');
    if(k.near) k.face([point(i,-1,0),point(i,1,0),point(i+1,1,0),point(i+1,-1,0)],ink);
  }
  for(const s of sides) {
    const i=s>0?n-1:0;
    for(let j=0;j<4;j++) {
      const a=[point(i,-1,j),point(i,1,j),point(i,1,j+1),point(i,-1,j+1)];
      k.face(s>0?a:a.reverse(),colors[j]);
    }
  }
}

function sail(k:K,a:Point,b:Point,c:Point,color:number) {
  // A cut cloth with a small camber. Explicit back faces for single-sided city material.
  const centre:Point=[(a[0]+b[0]+c[0])/3+.28,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3+.26];
  const ends=[a,b,c,a];
  for(let i=0;i<3;i++) {
    k.face([ends[i],ends[i+1],centre],color);
    k.face([centre,ends[i+1],ends[i]],color);
    if(k.near) k.beam(...ends[i],...ends[i+1],.043,brass);
  }
}

export function yacht(k:K,mast:boolean) {
  hull(k,10.6,3.98,1.37,white,sea,cream);
  k.box(0,1.69,-.27,2.95,.62,5.63,white);
  k.box(0,2.51,-.47,2.66,1.19,3.89,glass,'glass');
  k.box(0,2.48,1.56,2.6,1.42,.24,glass,'glass',0,-.52);
  k.box(0,3.19,-.68,2.96,.29,4.52,white);
  k.box(0,1.64,3.14,1.92,.17,1.29,sea,'metal');
  for(const s of sides) {
    k.box(s*1.35,2.54,-1.36,.1,1.27,.13,white);
    k.beam(s*1.33,1.94,1.89,s*1.33,3.15,1.19,.14,white);
    if(k.near) {
      k.beam(s*1.73,2.07,1.2,s*.84,2.32,4.04,.061,zinc,'metal');
      k.beam(s*.84,2.32,4.04,0,2.36,5.11,.061,zinc,'metal');
      for(const z of [-3.88,-1.7,1.22]) k.box(s*1.74,1.75,z,.082,.64,.081,zinc,'metal');
      k.beam(s*1.74,2.04,-3.88,s*1.74,2.04,1.26,.067,zinc,'metal');
    }
  }
  if(mast) {
    k.box(0,7.44,1,.135,13.43,.148,teak,'wood');
    k.beam(0,4.56,1,0,4.41,-4.51,.13,teak,'wood');
    sail(k,[0,4.6,.89],[0,13.59,.89],[0,4.46,-4.35],cream);
    sail(k,[0,4.02,1.19],[0,12.69,1.18],[0,3.17,4.55],white);
    for(const s of sides) k.beam(0,13.64,1,s*1.75,1.52,-2.93,.038,iron);
    flag(k,0,1.49,-4.34,2.24,red);
  } else {
    k.box(0,3.48,.06,1.83,.41,1.23,sea,'metal');
    k.beam(0,1.48,-4.13,0,5.16,-4.76,.44,sea,'metal');
    k.box(0,5.24,-4.76,1.73,.27,.68,zinc,'metal');
    if(k.near) k.box(0,1.83,-3.41,2.31,.63,.61,teak,'wood');
  }
}

// On regular land the decorative water occupies a shallow inlet over the foundation.
// The two water-mask sites (marina/pier) use the actual terrain plane instead.
export const INLET=.13, WATER=-1.1;
export function inlet(k:K) {
  k.box(0,.067,0,19.93,.126,19.93,0x357f94,'pool');
}

export const swan:Builder = k=>{
  inlet(k);
  // Outer floating landing, separate from the decorative pedal boat.
  k.box(5.62,.39,3.53,3.17,.71,12.76,teak,'wood');
  if(k.near) {
    each(16,(_,t)=>k.box(5.62,.76,3.53+(t-.5)*11.88,3.18,.066,.74,oak,'wood'));
    for(const z of [-2.42,8.8]) k.drum(6.91,.96,z,.45,1.92,iron,'metal',.47,8);
  }
  const outer=k;
  outer.at(2,INLET,0,-.59,()=>{
    const k=scaledPart(outer,.42);
    hull(k,7.8,4.13,1.15,white,sea,0x4695a0);
    for(const s of sides) {
      k.box(s*1.6,1.47,-.15,.88,1.49,3.74,white,'plaster',0,.23);
      for(const z of [-1.57,-.63,.32,1.02]) k.ball(s*1.75,1.62-z*.23,z,1.41,1.27,1.43,white,'plaster');
      k.box(s*1.4,1.24,-2.98,.83,.44,2.61,cream,'plaster',0,.49);
      k.box(s*.66,1.39,-.74,1.15,.42,1.1,cream);
      k.box(s*.66,1.81,-1.21,1.1,1.12,.34,sea);
      if(k.near) {
        k.box(s*.63,1.58,.81,.62,.18,.26,ink);
        for(let i=0;i<3;++i) k.box(s*1.97,1.68,-1.04+i*.58,.18,.55,2.65,cream,'plaster',0,.45);
      }
    }
    // Cross sections sweep from the breast around the curve of the neck.
    const neck=[[1.03,2.29,.94],[1.51,2.58,.81],[2.12,2.83,.63],[2.76,2.86,.51],
      [3.39,2.69,.45],[3.95,2.42,.406],[4.42,2.29,.406],[4.86,2.29,.425],
      [5.26,2.46,.46],[5.58,2.78,.53],[5.75,3.15,.52]];
    const count=k.near?12:6;
    function pt(i:number,j:number):Point {
      const [y,z,r]=neck[i], a=j*2*pi/count;
      const prev=neck[Math.max(0,i-1)], next=neck[Math.min(neck.length-1,i+1)];
      const b=Math.atan2(next[1]-prev[1],next[0]-prev[0]);
      const dz=r*Math.cos(a);
      return [r*Math.sin(a),y-dz*Math.sin(b),z+dz*Math.cos(b)];
    }
    for(let i=0;i<neck.length-1;i++) for(let j=0;j<count;j++)
      k.face([pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j)],white,'plaster');
    k.ball(0,5.72,3.3,1.42,1.42,1.73,white,'plaster');
    k.box(0,5.52,4.24,.71,.45,1.25,0xe68c29,'plain',0,.27);
    if(k.near) {
      k.box(0,5.65,3.83,.86,.54,.25,ink,'plain',0,.23);
      k.box(0,5.31,4.24,.62,.081,1.21,brass,'plain',0,.27);
    }
    for(const s of sides) k.ball(s*.53,5.77,3.64,.27,.27,.26,ink,'plain');
    if(k.near) for(let j=0;j<3;j++) k.box(0,6.42,2.77+j*.28,.23,.69,.23,cream,'plaster',0,-.49);
  });
};

export const kayaks:Builder = k=>{
  k.box(0,.08,0,19.91,.16,19.91,0x88915b,'grass');
  k.box(0,.19,1,15.46,.11,15.3,0xbaaa8b,'pave');
  const outer=k;
  for(const side of sides) outer.at(3.42*side,.16,1.3,0,()=>{
    const k=scaledPart(outer,.325);
    for(const x of [-6.83,-2.26,2.26,6.83]) k.box(x,1.795,-4.51,.44,3.59,.46,teak,'wood');
    for(const y of [1.71,3.26]) k.box(0,y,-4.51,13.97,.35,.32,oak,'wood');
    each(3,(i,t)=>k.at((t-.5)*9,0,0,(t-.5)*.24,()=>{
      const c=[0xe6b533,0xcc6c43,0x209795][i];
      k.at(0,1.48,1.23,0,()=>{
        // Loft stations are lowered individually along the supporting rack.
        const pitched:K={...k,face:(p,color,skin)=>k.face(p.map(([x,y,z])=>[x,y-z*.161,z]),color,skin)};
        hull(pitched,13.59,2.64,.91,c,ink,c,true);
      });
      k.box(0,2.39,1.56,1.39,.14,4.14,ink,'plain',0,.159);
      k.box(0,2.62,.47,1.17,.23,.57,teak,'wood',0,.159);
      for(const z of [-4,6.51]) {
        const y=z<0?2.16:.44;
        k.box(0,y,z,3.85,.35,.46,oak,'wood');
        if(z<0) for(const side of sides) k.box(side*1.41,y/2,z,.24,y,.29,oak,'wood');
      }
      if(k.near) {
        for(const s of sides) {
          k.box(s*.74,2.52,1.56,.092,.146,4.25,ink,'plain',0,.159);
          k.box(0,2.52-s*.33,1.56+s*2.08,1.53,.145,.12,ink,'plain',0,.159);
        }
        k.box(0,2.52,1.41,.84,.13,.98,c,'plain',0,.159);
        k.beam(-1.28,2.58,2.5,1.26,2.76,.28,.086,oak);
        k.box(-1.39,2.58,2.58,.43,.115,1.19,teak,'wood',-.84);
      }
    }));
  });
  for (const s of sides) k.ball(s*8,.58,-6.76,3.22,1.88,3.16,0x5b8135);
};

export const museum:Builder = k=>{
  k.box(0,.055,0,39.93,.11,39.93,0x326779,'pool');
  // Full-rigged preserved hull, with a timber visitor pontoon at the stern.
  k.at(0,.19,-1,pi/2,()=>{
    hull(k,32.71,10.22,5.44,teak,brass,oak);
    k.box(0,7.19,-10.51,6.4,3.06,5.2,teak,'wood');
    k.box(0,8.82,-10.51,6.85,.33,5.66,oak,'wood');
    k.box(0,7.41,-13.21,5.73,1.66,.25,glass,'curtain');
    k.box(0,7.16,-7.79,1.89,2.43,.34,ink,'wood');
    k.box(0,8.37,-7.61,2.32,.24,.46,brass,'metal');
    if(k.near) {
      fence(k,0,8.97,-13.21,6.47,1.03,brass,0,true,.72);
      for(const j of [-2,-1,0,1,2]) k.box(j*1.12,7.42,-13.39,.15,1.83,.16,brass,'metal');
      each(3,(_,i)=>k.drum(1.7,6.48,1+i*3.8,1.18,1.17,oak,'wood',1.18,8));
    }
    for(const s of sides) {
      k.box(s*3.23,7.46,-10.55,.19,1.52,4.77,glass,'curtain');
      if(k.near) {
        const run=s<0?8.21:13;
        fence(k,s*4.34,5.74,s<0 ? .85 : -1.73,run,1.11,teak,pi/2,true);
        k.box(s*3.23,8.97,-10.51,.23,.33,5.75,brass,'metal');
        for(const z of [-12.7,-11.6,-10.5,-9.4,-8.3]) k.box(s*3.36,7.45,z,.17,1.89,.16,brass,'metal');
        k.beam(s*3.41,6.12,9.1,s*.31,6.71,16.13,.14,brass,'metal');
        each(10,(_,t)=>{
          const z=(t-.5)*16-1.6;
          k.box(s*(4.97-Math.abs(t-.45)*.7),3.29,z,.37,.69,.88,ink);
          k.box(s*(5.14-Math.abs(t-.45)*.7),3.29,z,.077,.5,.5,brass,'metal');
        });
      }
    }
    k.beam(0,5.68,9.12,0,8.74,19.42,.28,teak,'wood');
    sail(k,[0,8.46,18.95],[0,20.44,7.99],[0,7.92,8.41],cream);
    for(const [z,h] of [[-8.37,18.54],[0,25.39],[7.75,21.86]]) {
      k.box(0,h/2+2.86,z,.37,h-5,.36,teak,'wood');
      for(const s of sides) k.beam(s*3.81,5.68,z-1.38,0,h,z,.064,iron);
      k.drum(0,h-4,z,1.73,.91,oak,'wood',2.62,10);
      k.at(0,0,z,z>0 ? .51 : -.24,()=>{
        for(const y of [h-10.13,h-3]) {
          if(y<13) continue;
          const w=(y===h-3?4.47:5.82);
          k.box(0,y,0,2*w+.73,.23,.23,teak,'wood');
          for(const s of sides) {
            k.beam(0,y+2.44,0,s*w,y,0,.051,ink);
            const a:Point=[s*w,y-.14,0], b:Point=[0,y-.14,0], c:Point=[0,y-5.73,1.11], d:Point=[s*w*.84,y-5.52,.22];
            sail(k,a,b,c,cream);
            sail(k,a,c,d,cream);
          }
        }
      });
      if(k.near) flag(k,0,h-.19,z,1.87,z===0?ink:red);
    }
  });
  k.box(-5.84,.46,16.42,5,.74,7.11,oak,'wood');
  flight(k,-5.84,.83,3.63,3.43,9.26,4.99,23,0,oak,true);
  k.box(-5.84,5.65,3.36,3.62,.35,1.34,teak,'wood');
  for(const s of sides) {
    fence(k,-5.84+s*2.39,.83,16.36,6.94,1.17,teak,pi/2,true);
    k.box(-5.84+s*1.5,1.93,6.39,.31,3.83,.34,teak,'wood');
    if(k.near) {
      k.box(-5.84+s*2.38,1.28,19.41,.4,2.54,.4,teak,'wood');
      k.box(-5.84+s*2.38,2.63,19.41,.37,.31,.37,0xffd996,'lit');
    }
  }
};
