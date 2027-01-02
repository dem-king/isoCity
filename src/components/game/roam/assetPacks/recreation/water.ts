import { type Point, type Plan, type Sculpt, PI, TAU, sin, cos, sides, steel, amber, iron,
  lot, polar, profile, disk, rim, bead, join, patch, aqua, foam, ivory } from './common';

const limestone=0xe0cba6, shadow=0x9a8d7b, bronze=0x9a804b, blue=0x329bae;
const lights=[0xf86969,0x69efbd,0x55adff,0xffd956,0x9c80ff];

// Cross sections perpendicular to a curved axis in the local YZ plane.
// Used for tapered sprays, fish bodies and carved wings.
type Station = [y:number,z:number,rx:number,ry:number];
function sweep(k:Sculpt,stations:Station[],c:number,skin:'lit'|'pool'|'metal'|'stone'|'plain',n=k.near?8:5) {
  let prev:Point[]=[];
  stations.forEach(([y,z,rx,ry],i)=>{
    const a=stations[i-1]??stations[i],b=stations[i+1]??stations[i];
    const tilt=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const ring:Point[]=Array.from({length:n},(_,j)=>{
      const u=TAU*j/n;
      return [rx*sin(u),y-ry*cos(u)*sin(tilt),z+ry*cos(u)*cos(tilt)];
    });
    if(i===0) k.face([...ring].reverse(),c,skin);
    else join(k,prev,ring,c,skin);
    if(i===stations.length-1) k.face(ring,c,skin);
    prev=ring;
  });
}
export function spray(k:Sculpt,r:number,from:number,to:number,rise:number,t=.1,c=0x8de4f4) {
  const count=k.near?9:5;
  const path:Station[]=Array.from({length:count+1},(_,i)=>{
    const u=i/count, w=t*(1.1-.4*u);
    return [from+(to-from)*u+4*u*(1-u)*rise,r*u,w,w];
  });
  sweep(k,path,c,'pool',k.near?5:3);
  if(k.near) {
    disk(k,0,to+.023,r,3*t,foam,'plain',9);
    rim(k,0,to+.028,r,5.6*t,.05,0xa7e3ed,'plain',12);
  }
}
function jet(k:Sculpt,x:number,y:number,z:number,h:number,t=.22,c=0x99e5f4,glow=false) {
  if(k.near) {
    k.drum(x,y+.031,z,t*2,.104,steel,'metal',t*1.6,8);
    rim(k,x,y+.016,z,t*4,.078,foam,'plain',12);
  }
  k.drum(x,y+h/2,z,t*1.35,h,c,glow?'lit':'pool',t*.81,5);
  if(k.near) k.ball(x,y+h,z,t*1.31,t*1.87,t*1.33,glow?c:foam,glow?'lit':'pool');
  if(k.near) for(let j=0;j<4;j++) {
    const [a,b]=polar(t*1.17,j*PI/2+x+z);
    k.beam(x,y+h*.88,z,x+a,y+h*(.99-j*.015),z+b,t*.23,c,glow?'lit':'pool');
    k.ball(x+a*1.35,y+h*(.96-j*.017),z+b*1.35,t*.46,t,t*.46,foam,'plain');
  }
}
export function basin(k:Sculpt,r:number,y=1,c=limestone,water=blue) {
  const n=k.near?36:16;
  const shape:Plan[]=k.near?[[r,0],[r,.19],[r-.18,.29],[r-.14,y],[r+.04,y+.06],[r+.04,y+.23],[r-.64,y+.23],[r-.64,y-.12]]:
    [[r,0],[r,y+.23],[r-.64,y+.23],[r-.64,y-.12]];
  profile(k,shape,c,'stone',n);
  disk(k,0,y,0,r-.61,water,'pool',n);
  if(k.near) {
    profile(k,[[r-.12,.36],[r-.12,.43]],shadow,'stone',n);
    rim(k,0,y+.242,0,r-.18,.048,0xc0ad8e,'plain',n);
  }
}
function bowl(k:Sculpt,r:number,y:number) {
  profile(k,[[r*.28,y-.93],[r*.71,y-.52],[r,y-.16],[r,y+.19],[r-.24,y+.19],[r-.29,y-.04]],limestone,'stone');
  disk(k,0,y,0,r-.245,aqua,'pool',k.near?28:12);
  if(k.near) profile(k,[[r*.86,y-.4],[r+.065,y-.21],[r+.065,y-.11]],0xbba485);
}
function pillar(k:Sculpt,y:number,h:number,r:number,c=limestone) {
  k.at(0,y,0,0,()=>{
    profile(k,[[r*1.4,0],[r*1.4,h*.1],[r*1.13,h*.16],[r*.89,h*.32],[r*.78,h*.69],[r*1.21,h*.9],[r*1.22,h]],c,'stone',k.near?18:10);
    if(k.near) for(let j=0;j<12;j++) {
      const [x,z]=polar(r*.82,TAU*j/12);
      k.box(x,h*.5,z,r*.12,h*.58,r*.14,c,'stone',TAU*j/12);
    }
  });
}
export function classic(k:Sculpt,kind:'plaza'|'tiered'|'three'|'column') {
  const classic=kind==='tiered', column=kind==='column';
  if(classic) {
    const n=k.near?64:32;
    const shape=(y:number,t:number):Point[]=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n,r=7.8+.86*cos(a*4)+.48*cos(a*8)+t;
      return [r*sin(a),y,r*cos(a)];
    });
    join(k,shape(.02,0),shape(1.34,0),0xc7ab85,'stone');
    join(k,shape(1.34,0),shape(1.34,-.81),limestone,'stone');
    join(k,shape(1.34,-.81),shape(.96,-.81),shadow,'stone');
    const water=shape(1,-.8);
    for(let i=0;i<n;i++) k.face([[0,1,0],water[i],water[(i+1)%n]],aqua,'pool');
    if(k.near) {
      bead(k,shape(.25,.05),.28,limestone,'stone',true);
      bead(k,shape(1.19,.06),.24,limestone,'stone',true);
    }
    for(let j=0;j<4;j++) {
      const [x,z]=polar(6.23,j*PI/2);
      jet(k,x,1,z,1.67,.17);
    }
  } else basin(k,kind==='three'?6.5:7.45);
  const levels=classic?3:kind==='three'?2:1;
  let y=1;
  for(let i=0;i<levels;i++) {
    const r=(classic?3.96:kind==='three'?3.74:3.26)-i*1.19,h=i===0?3.33:2.17;
    pillar(k,y,h-.43,r*.41);
    bowl(k,r,y+h);
    if(k.near && !column) for(let j=0;j<6;j++) k.at(0,0,0,j*PI/3,()=>{
      k.at(0,0,r-.18,0,()=>spray(k,.53,y+h+.13,y,.62,.055));
    });
    y+=h;
  }
  if(column) {
    pillar(k,y,5.56,1.33);
    k.box(0,y+5.73,0,3.54,.32,3.54,limestone,'stone',PI/4);
    k.box(0,y+5.94,0,3.21,.17,3.21,0xc3aa85,'stone',PI/4);
    if(k.near) for(const u of sides) for(const v of sides) {
      k.ball(u*1.02,y+5.19,v*1.02,.93,1.06,1.09,limestone,'stone');
      k.ball(u*1.02,y+5.19,v*1.43,.47,.54,.32,shadow,'stone');
    }
    for(let j=0;j<4;j++) k.at(0,0,0,j*PI/2,()=>{
      profileSection(k,3.18,3.84,y+.21,1,.65);

    });
  } else if(kind==='plaza') jet(k,0,y,0,1.74,.34);
  else {
    k.drum(0,y+.23,0,1.11,.48,limestone,'stone');
    k.ball(0,y+.98,0,1.19,1.77,1.19,classic?bronze:limestone,'stone');
  }
}
function profileSection(k:Sculpt,r:number,end:number,y:number,base:number,arc:number) {
  const count=k.near?7:3;
  const row=(t:number):Point[]=>Array.from({length:count+1},(_,j)=>{
    const a=(j/count-.5)*arc,d=r+(end-r)*t;
    return [d*sin(a),y+(base-y)*t,d*cos(a)];
  });
  join(k,row(1),row(0),0x6abbd3,'pool',false);
  if(k.near) for(const [x,,z] of row(1)) k.ball(x,base+.14,z,.84,.42,.71,foam,'pool');
}

export function geometric(k:Sculpt) {
  k.box(0,.63,0,14.4,1.26,14.4,0xcac0ad,'concrete');
  patch(k,0,1.28,0,12.23,12.23,blue,'pool');
  for(let j=0;j<4;j++) k.at(0,0,0,j*PI/2,()=>{
    k.box(0,1.42,6.51,14.4,.51,1.19,0xe1d7c4,'stone');
    k.box(0,2.95,2.1,2.83,3.51,2.2,0xb6aea1,'concrete');
    k.box(0,4.76,2.1,2.45,.14,1.91,aqua,'pool');
    k.box(0,7.44,1.48,.57,.53,.42,iron,'metal');
    k.at(0,0,1.66,0,()=>spray(k,1.09,7.44,4.86,.45,.17));
    k.at(0,0,3.04,0,()=>spray(k,1.44,4.81,1.28,.6,.18));
  });
  k.box(0,4.48,0,2.91,7,2.91,0xccc6bc,'concrete');
  patch(k,0,8,0,1.76,1.76,steel,'metal');
}

function petal(k:Sculpt,r:number,h:number,w:number,c:number) {
  // Curved edges and a recessed centre vein. Both sides are visible
  // to a walking camera looking up past the edge of the basin.
  const n=k.near?6:3;
  const edge=(side:number):Point[]=>Array.from({length:n+1},(_,i)=>{
    const t=i/n,f=sin(PI*t);
    return [side*w*(.04+f**.76),h*(t-.21*f)+side*side*w*.24*f,r*(t+.081*f)];
  });
  const a=edge(0);
  for(const u of sides) {
    const b=edge(u);
    join(k,a,b,c,'plain',false);
    join(k,b,a,c,'plain',false);
  }
}
export function lotus(k:Sculpt,small=false) {
  if(!small) basin(k,8.48);
  const t=small?.14:1;
  for(let j=0;j<(small?1:k.near?3:2);j++) for(let i=0;i<(small?6:8);i++)
    k.at(0,small?0:1.04,0,(i+j*.5)*TAU/(small?6:8),()=>petal(k,(6-j*1.44)*t,(1.6+j*1.84)*t,(2.27-j*.31)*t,small?0xff9aba:[0xd87392,0xee93ab,0xffc7ce][j]));
  if(small) k.ball(0,.19,0,.39,.39,.39,amber,'plain');
  else {
    k.drum(0,2.06,0,1.77,2.07,0xffaf52,'plain',2.24,14);
    k.ball(0,3.54,0,2.73,2.66,2.73,amber,'plain');
    if(k.near) for(let j=0;j<20;j++) {
      const [x,z]=polar(.91,TAU*j/20);
      k.ball(x,4.14+.09*sin(j),z,.23,.49,.25,0xffde78,'plain');
    }
  }
  if(!small) for(let j=0;j<6;j++) k.at(0,0,0,j*PI/3+.43,()=>disk(k,0,1.06,5.06,1.86,0x63934a,'leaf',12));
}
export function dolphin(k:Sculpt,leap:boolean) {
  basin(k,leap?8.57:7.2);
  const c=leap?0x99a9b5:bronze;
  k.at(0,0,-1.23,0,()=>{
    k.drum(0,1.41,0,3.13,.91,shadow,'stone',2.45,12);
    sweep(k,[[1.65,0,.56,.63],[2.5,-.51,.49,.68],[3.82,-.89,.81,1.02],[5.41,-.75,1,1.25],
      [6.9,.26,1.17,1.19],[7.38,1.52,1.03,1],[7.11,2.71,.65,.63],[6.79,3.54,.28,.24]],c,'metal',k.near?12:6);
    for(const s of sides) {
      k.at(0,2.39,-.27,s*1.09,()=>petal(k,2.28,.49,.76,c));
      k.at(0,5.64,-.39,s*1.45,()=>petal(k,2.06,-1.1,.56,c));
      k.ball(s*.92,7.47,2.18,.21,.23,.24,iron,'metal');
    }
    k.at(0,5.73,-1.29,PI,()=>petal(k,1.72,1.04,.52,c));
    if(k.near) {
      sweep(k,[[6.83,2.36,.41,.19],[6.58,2.93,.36,.15],[6.65,3.53,.22,.11]],c,'metal',8);
      for(let j=0;j<7;j++) {
        const [x,z]=polar(1.43,TAU*j/7);
        k.ball(x,1.53,z,1.32,1.36,1.48,leap?0xb5c3c4:shadow,'stone');
      }
    }
    if(!leap) k.at(0,0,3.46,0,()=>spray(k,3.01,6.8,1,1.05,.19));
  });
  if(leap) for(let i=0;i<5;i++) k.at(0,0,0,(i+.5)*TAU/5,()=>spray(k,6.89,6.38,1,4.05,.086));
}

export function angel(k:Sculpt) {
  const c=0xe1d7c4;
  k.drum(0,.28,-1,5.6,.56,shadow,'stone',5.31,24);
  k.at(0,.56,-1,0,()=>{
    pillar(k,0,1.11,1.85);
    k.drum(0,1.13,0,4.32,.19,c,'stone');
    k.drum(0,3.54,0,3.54,4.75,c,'stone',1.47,14);
    for(const s of sides) {
      k.ball(s*.55,1.44,.91,.93,.58,1.47,c,'stone');
      k.beam(s*.94,6.42,0,s*1.24,5.57,.82,.62,c,'stone');
      k.beam(s*1.24,5.57,.82,s*.48,5.71,1.64,.52,c,'stone');
      for(let j=0;j<(k.near?6:3);j++) k.at(s*.46,6.08,-.57,s*2.15,()=>{
        petal(k,4.3-j*.34,3.42-j*.66,1.03,j%2?0xc6bbaa:c);
      });
    }
    k.ball(0,6.01,0,2.61,2.84,1.89,c,'stone');
    k.drum(0,7.22,0,.82,1,c,'stone');
    k.ball(0,8.05,.18,2.07,2.53,2.16,c,'stone');
    if(k.near) {
      for(let j=0;j<12;j++) {
        const [x,z]=polar(1,TAU*j/12);
        k.ball(x*.88,8.77-.54*z*z*(z<0?2:0),z*.81,.82,.98,.85,0xc2b7a3,'stone');
        k.beam(x*1.63,1.46,z*1.63,x*.82,5.3,z*.82,.21,0xd7cbb6,'stone');
      }
      k.ball(0,7.98,1.13,.38,.51,.42,c,'stone');
      for(const s of sides) k.ball(.39*s,8.14,1.059,.24,.098,.128,shadow,'stone');
    }
    k.ball(0,5.62,1.61,1.65,1.69,1.58,bronze,'metal');
    k.beam(0,5.53,1.84,0,5.92,2.62,.65,bronze,'metal');
    k.at(0,0,2.59,0,()=>spray(k,5.55,5.92,-.42,1.35,.128));
  });
  disk(k,0,.12,7.14,1.47,aqua,'pool');
}

type Show = 'ring'|'musical'|'cascade'|'neon'|'mist'|'grid'|'color';
export function show(k:Sculpt,kind:Show) {
  if(kind==='grid'||kind==='color'||kind==='mist'||kind==='musical') {
    lot(k,2,kind==='color'?0xa9a197:0xd9c8ac,'pave');
    const grid=kind==='grid',mist=kind==='mist',music=kind==='musical',n=grid?4:3;
    if(music||mist) patch(k,0,.15,0,35,35,0x448fa8,'pool');
    for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
      const x=(i-(n-1)/2)*39/n,z=(j-(n-1)/2)*39/n,t=(i+j*n)%5;
      const r=Math.hypot(x,z);
      if(grid) {
        patch(k,x,.151,z,6.52,6.52,shadow);
        patch(k,x,.169,z,5.98,5.98,aqua,'pool');
      }
      if(kind==='color') {
        k.drum(x,.23,z,3.78,.21,iron,'metal',3.31,16);
        disk(k,x,.35,z,1.48,lights[t],'lit');
        rim(k,x,.36,z,1.19,.19,ivory,'metal');
      }
      const h=music?16-r*.35:mist?6.4:8.6-r*.21;
      jet(k,x,kind==='color'?.36:.18,z,h,music?.54:.27,kind==='color'?lights[t]:0x99e4ff,kind==='color');
      if(mist || music) {
        for(let l=0;l<(k.near?10:4);l++) {
          const [a,b]=polar(mist?2.54:1.03,l*2.4);
          k.beam(x,.21,z,x+a,h*(.78+.17*sin(l)),z+b,.085,0xcdeaf0,'pool');
          if(k.near && mist) k.ball(x+a,h*(.88+.17*sin(l)),z+b,.29,.41,.29,foam,'pool');
        }
      }
    }
    return;
  }
  const neon=kind==='neon',r=kind==='ring'?9.18:18;
  basin(k,r,1.14,neon?steel:limestone,neon?0x394780:aqua);
  if(neon) {
    const n=k.near?88:40;
    const ribbon=(d:number):Point[]=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n,rr=11+2.42*cos(8*a)+d;
      return [rr*sin(a),1.18,rr*cos(a)];
    });
    join(k,ribbon(.28),ribbon(-.28),0xff58cb,'lit');
    rim(k,0,1.2,0,6.46,.41,0x48ffd9,'lit');
    if(k.near) for(const [x,y,z] of ribbon(0)) k.ball(x,y,z,.51,.38,.51,0xffd9ff,'lit');
  }
  for(let j=0;j<(neon?1:2);j++) {
    const count=j===0?12:6;
    for(let i=0;i<count;i++) k.at(0,0,0,TAU*(i+.33*j)/count,()=>{
      const d=r*(j===0?.77:.43);
      if(kind==='cascade') k.at(0,0,d,PI,()=>spray(k,d*.69,1.14,1.14,10-j*3,.146));
      else jet(k,0,1.14,d,neon?5.4:3.12+j*1.52,.23,neon?0x47d7ff:0x9edcf4,neon);
    });
  }
  if(kind!=='ring') for(let i=0;i<9;i++) {
    const [x,z]=polar(2.94,i*TAU/9);
    jet(k,x,1.14,z,10+sin(i*4.9)*1.61,.39,neon?0x8c74ff:0xa6e4ff,neon);
  }
  jet(k,0,1.14,0,kind==='ring'?6.48:15,.71,neon?0xed56ec:foam,neon);
}

function cupola(k:Sculpt,r:number,c:number) {
  const shape:Plan[]=[[r*.9,0],[r*.9,.21*r],[r,.27*r]];
  const n=k.near?8:4;
  for(let i=1;i<=n;i++) shape.push([r*cos(i*1.48/n),r*(.27+sin(i*1.48/n))]);
  profile(k,shape,c,'stone',k.near?22:10);
  k.drum(0,r*1.43,0,r*.18,r*.42,bronze,'metal',.064,7);
  k.ball(0,r*1.57,0,r*.24,r*.24,r*.24,amber,'metal');
}
export function palace(k:Sculpt,white:boolean) {
  lot(k,2,white?0xe7ded3:0xd9c298,'pave');
  const c=white?0xf0eee4:0xd7b785, trim=white?0xb7b9b8:0xac8c67;
  const w=white?8.6:10.3, h=white?10.3:9.1;
  k.box(0,h/2,0,w*2,h,w*2,c,'stone');
  k.box(0,h,0,w*2+.63,.56,w*2+.63,trim,'stone');
  k.at(0,h+.25,0,0,()=>cupola(k,white?6.26:5.86,c));
  for(let j=0;j<4;j++) k.at(0,0,0,j*PI/2,()=>{
    const r=white?16:10;
    k.at(r,0,r,0,()=>{
      const a=white?1.12:2.22,ht=white?14.8:12.3;
      k.drum(0,ht/2+.1,0,a*2,ht,c,'stone',a*1.53,white?10:8);
      for(const f of [.12,.76,.98]) k.drum(0,ht*f,0,a*2.08,.47,trim,'stone',a*2.24,10);
      k.at(0,ht,0,0,()=>cupola(k,a,c));
      if(k.near) for(let u=0;u<8;u++) k.at(0,ht*.87,0,u*PI/4,()=>{
        k.box(0,0,a*.761,.44,ht*.116,.09,iron,'glass');
      });
    });
    if(k.near) {
      k.box(0,h-.84,w+.15,2*w,.39,.68,trim,'stone');
      for(const sign of sides) k.box(sign*(w-.94),h/2,w+.21,.76,h,.81,c,'stone');
    }
    if(white) {
      k.box(0,.64,r,31.2,1.08,.69,c,'stone');
      k.at(w-2.1,h+.25,w-2.1,0,()=>cupola(k,1.86,c));
    }
    for(const x of k.near?[0,-w*.68,w*.68]:[0]) {
      const radius=x===0?2.89:1.04,base=x===0?4.66:3.37;
      k.at(x,0,w,0,()=>{
        k.box(0,base/2,.076,2*radius,base,.168,0x514c44,'glass');
        const n=k.near?12:5;
        const arc:Point[]=Array.from({length:n+1},(_,i)=>[-radius*cos(i*PI/n),base+radius*sin(i*PI/n),.173]);
        k.face([...arc].reverse(),0x514c44,'glass');
        if(k.near) {
          bead(k,[[-radius,.12,.19],...arc,[radius,.12,.19]],.31,trim,'stone');
          if(!x) {
            k.box(0,base+radius+.92,.19,7.39,.31,.89,trim,'stone');
            for(const sign of sides) k.box(sign*3.47,4.19,.25,.37,8.36,.74,trim,'stone');
          }
        }
        if(k.near) for(const s of sides) {
          k.box(s*(radius+.37),base/2,.19,.32,base,.59,c,'stone');
          k.box(s*(radius+.37),base,.29,.57,.45,.64,trim,'stone');
        }
      });
    }
    if(!white || j%2===0) {
      const radius=white?3.03:4.08;
      k.at(0,0,w+radius-.44,0,()=>{
        basin(k,radius,.81,c);
        k.at(0,0,.49-radius,0,()=>spray(k,radius,3.54,.81,1.12,.34));
      });
    }
  });
}
