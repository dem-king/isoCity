import type { Point, Sculpt } from './parts';
import { amber, approach, awning, bands, beds, blue, bronze, cream, lobby, pair, panel, parapet, pi, plaza,
  silver, steel, teal, treeBed, white } from './parts';

const cherry=0x9d3f37, plum=0x632f39, brass=0xcb9b53;
// Lettering on projecting signs. Reverse the layout before the geometry mirror.
function sign(k:Sculpt,text:string,y:number,z:number,h:number,color=amber) {
  const shape:Record<string,string>={A:'062046 1333',C:'40000646',D:'06003041453606',E:'40000646 0333',
    H:'0006 4046 0343',I:'0040 2026 0646',L:'000646',M:'0600234046',N:'06004640',
    O:'0040460600',P:'0600404303',R:'0600404303 2346',S:'400003434606',T:'0040 2026',Z:'00400646'};
  if(!k.near) return;
  const step=h/6,dir=k.mirrored?-1:1;
  for(let i=0;i<text.length;i++) {
    const x=(i-(text.length-1)/2)*h;
    for(const stroke of shape[text[i]].split(' ')) {
      const p=(j:number):Point=>[(x+(Number(stroke[j])-2)*step)*dir,y+(3-Number(stroke[j+1]))*step,z];
      for(let j=2;j<stroke.length;j+=2) k.beam(...p(j-2),...p(j),step*.82,color,'lit');
    }
  }
}

function cinema(k:Sculpt,small:boolean) {
  const size=small?1:2, w=small?15:29,d=small?13:24,z=small?5:10,h=small?10:17;
  const {box,near}=k, mid=z-d/2;
  plaza(k,size);
  approach(k,size,z);
  lobby(k,w,d,z,plum);
  box(0,(h+4.49)/2,mid,w,h-4.49,d,small?0xbca789:0xc2a584,'stone');
  box(0,h-.58,mid,w+.38,.57,d+.33,cherry,'metal');
  parapet(k,0,h,mid,w+.42,d+.42,plum);
  for(const s of pair) {
    k.hvac(s*w*.28,h+.18,mid-3,small?1:1.88);
    box(s*(w/2-.22),2.44,mid,.71,4.4,d+.34,cherry,'stone');
    box(s*w*.36,2.4,z+.24,small?2.45:4.19,3.54,.48,plum,'metal');
    panel(k,s*w*.36,2.43,z+.49,small?2.11:3.72,3.21,s>0?teal:0x9c5d42,'metal');
    if(near) for(let j=-1;j<=1;j++) box(s*w*.36+j*.51,2.4,z+.53,.26,2-.48*j,.084,amber,'lit',0,0,.37);
  }
  if(near) {
    // Exit passages, acoustic vents and a service stair on the rear elevation.
    k.at(0,0,z-d,pi,()=>{
      for(const s of pair) {
        const x=s*w*.33;
        box(x,2.16,.19,2.68,3.95,.49,plum,'metal');
        box(x,1.95,.47,2.32,3.32,.19,steel,'metal');
        box(x,1.48,.61,1.97,.14,.12,silver,'metal');
        box(x,3.91,.54,1.72,.23,.41,amber,'lit');
        box(x,6.17,.22,3.17,1.54,.43,steel,'blind');
      }
      for(const s of pair) box(s*.68,h*.55,.36,.1,h*.91,.15,steel,'metal');
      for(let j=1;j<h/.64;j++) box(0,.66+j*.64,.36,1.39,.09,.16,silver,'metal');
    });
    for(const s of pair) k.at(s*w/2,0,mid,s*pi/2,()=>{
      const count=small?2:4;
      for(let j=0;j<count;j++) {
        const x=((j+.5)/count-.5)*d;
        box(x,h*.67,.13,2.93,small?3.61:6.25,.25,plum,'metal');
        panel(k,x,h*.67,.279,2.61,small?3.3:5.86,j%2?teal:0x9a6c45,'metal');
        box(x,h*.67,.32,1.37,.64,.18,brass,'lit',0,0,.58);
      }
    });
  }
  if(small) {
    for(let i=-2;i<=2;i++) {
      const height=4.5-1.09*Math.abs(i);
      box(i*1.25,8+height/2,z+.62,1.3,height,1.83,[brass,teal,cherry,teal,brass][i+2],'metal');
      box(i*1.25,8+height/2,z+1.58,.22,height-.31,.14,amber,'lit');
    }
    for(const y of [5.14,7.77]) box(0,y,z+1.89,14,.32,4,brass,'metal');
    box(0,6.43,z+1.78,13.74,2.57,3.96,white,'plaster');
    sign(k,'CINEMA',6.43,z+3.86,1.59,0x522733);
    for(const s of pair) box(5.77*s,2.68,z+.71,.39,4.95,1.17,brass,'metal');
  } else {
    box(0,12.33,z+.63,11.31,11.93,2.36,plum,'metal');
    for(const s of pair) for(let j=0;j<3;j++)
      box(s*(6.22+j*.84),11.54,z+1.67,.88,13.29-j*1.88,3.59-j*.56,j%2?brass:cherry,'metal');
    const p=(j:number):Point=>{
      const r=j%2?1.52:3.68;
      return [r*Math.sin(j*pi/5),13.56+r*Math.cos(j*pi/5),z+1.97];
    };
    for(let j=0;j<10;j++) {
      k.face([[0,13.56,z+2.86],p(j+1),p(j)],j%2?brass:amber,'lit');
      k.beam(...p(j),...p(j+1),.115,white,'lit');
    }
    box(0,6.04,z+2,19.74,2.75,4,cherry,'metal');
    const n=near?20:8;
    const edge=(j:number,y:number):Point=>[19.5*(j/n-.5),y,z+3.94+2.16*Math.sin(pi*j/n)];
    for(let j=0;j<n;j++) {
      k.face([edge(j,5.08),edge(j+1,5.08),edge(j+1,7.01),edge(j,7.01)],white,'plaster');
      const a=edge(j,7.49),b=edge(j+1,7.49);
      k.face([a,b,[b[0],7.49,z+.17],[a[0],7.49,z+.17]],plum,'metal');
      for(const y of [4.87,7.26]) k.beam(...edge(j,y),...edge(j+1,y),.51,cherry,'metal');
    }
    sign(k,'STAR',8.49,z+2.16,1.47);
  }
  if(near) for(const s of pair) {
    const x=(w/2-1.34)*s;
    box(x,2.5,z+2.92,.17,4.68,.17,steel,'metal');
    k.ball(x,4.88,z+2.92,.64,.72,.64,amber,'lit');
  }
}
export const starCinema=(k:Sculpt)=>cinema(k,false);
export const retroCinema=(k:Sculpt)=>cinema(k,true);

export function department(k:Sculpt) {
  plaza(k);
  approach(k,2,11);
  lobby(k,31,24,11,bronze);
  const {box,near}=k;
  box(0,8.13,-1,31.42,7.13,24.3,0xcebaa4,'stone');
  parapet(k,0,11.76,-1,31.66,24.64,white);
  box(0,8.18,11.51,10.48,8.5,1.19,0x855f47,'wood');
  sign(k,'MODE',6.26,12.23,1.36,white);
  awning(k,11,8.93,2.22,bronze);
  for(const s of pair) {
    box(s*4.85,2.37,11.52,.83,4.4,1.22,0x845d49,'wood');
    box(s*10.4,7.64,11.45,9.54,7.69,.75,cream,'stone');
    box(s*10.36,2.84,11.16,8.94,4.83,.41,steel,'metal');
    panel(k,s*10.36,2.91,11.38,8.39,4.27,0x927c71,'glass');
    k.hvac(8.43*s,12,-2.61,2.2);
    k.at(s*15.76,0,-1,s*pi/2,()=>{
      panel(k,0,4,.02,16,5.52,blue,'curtain');
      if(near) for(let j=-2;j<=2;j++) box(j*4,4,.11,.21,5.87,.29,bronze,'metal');
    });
    treeBed(k,s*16.48,15.77,5.42);
    if(near) for(let j=0;j<3;j++) {
      const x=s*(7.89+j*2.39),c=[0xbd694f,0x548ca3,0xcd917b][j];
      box(x,1,11.64,1,.84,.48,cream,'stone');
      k.drum(x,1.91,11.76,1.31,1.28,c,'plaster',.42,8);
      k.ball(x,2.78,11.76,1.03,1.34,.73,c);
      k.ball(x,3.56,11.76,.49,.59,.56,white,'plaster');
      box(x,4.75,11.8,1.4,.16,.41,amber,'lit');
    }
  }
}

export function resort(k:Sculpt) {
  plaza(k);
  approach(k,2,6,5.14);
  lobby(k,26,22,6,white);
  const {box,near}=k;
  bands(k,0,4.6,-7.11,9,17.33,9,teal,silver);
  parapet(k,0,34.8,-7,9.18,17.74);
  for(const s of pair) {
    const x=s*9.41;
    bands(k,x,4.58,-6,10.48,19.65,8,blue,white,3.35,.37);
    parapet(k,x,31.43,-6,11.08,20.07);
    for(let i=0;i<8;i++) {
      const y=4.64+i*3.35;
      box(x,y,5.38,11.41,.32,3.62,white,'concrete');
      box(x,y+.67,7.12,11.33,1.08,.152,0x8badb1,'metal');
      if(near) {
        box(x,y+1.25,7.12,11.43,.13,.15,white,'metal');
        for(const t of pair) box(x+t*5.56,y+.71,5.32,.16,1.21,3.61,white,'metal');
      }
    }
    k.hvac(x,31.67,-11,1.34);
    beds(k,x,31.66,2.91,9.78,1.53);
    // Pool split around a pedestrian pier.
    box(x*1.115,.35,15.26,14.64,.32,8.91,white,'stone');
    box(x*1.115,.55,15.26,13.94,.13,8.11,0x2db5c2,'pool');
    box(x,.34,9.19,13.87,.25,3.47,0xbf9169,'wood');
    for(const u of [6.64,13.19]) {
      box(u*s,.78,9.36,2.42,.51,1.22,cream,'plaster');
      k.drum((u+1.32)*s,1.93,9.17,.094,2.97,steel,'metal');
      k.drum((u+1.32)*s,3.46,9.17,3.39,.96,white,'plaster',.21,10);
    }
    treeBed(k,17.26*s,5.13,6.2);
  }
  awning(k,6,6.42,2.5,white);
}

