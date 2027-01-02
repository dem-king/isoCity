import { type Plan, type Sculpt, type Point, PI, sin, cos, sides, iron, ivory, steel, cedar, grass, red, aqua, lot, patch, rim, disk, enclosure, strip, bench, flood, fence, bead, join } from './common';

const chalk=0xf4f3df, turf=0x70a04c, clay=0xcf8655;
export function markings(k:Sculpt,w:number,d:number,y:number,t=.1) {
  for(const s of sides) {
    patch(k,s*w/2,y,0,t,d+t,chalk);
    patch(k,0,y,s*d/2,w-t,t,chalk);
  }
}
export function goal(k:Sculpt,w:number,h:number,y:number) {
  for(const s of sides) {
    k.box(s*w/2,y+h/2,0,.11,h,.11,chalk,'metal');
    k.beam(s*w/2,y+h,0,s*w/2,y,-.55*h,.072,steel);
    k.box(s*w/2,y,-.27*h,.075,.08,.56*h,steel);
  }
  k.box(0,y+h,0,w+.12,.105,.1,chalk);
  k.box(0,y,-.55*h,w,.085,.075,steel);
  if(!k.near) return;
  for(let i=1;i<13;i++) k.beam(w*(i/13-.5),y+h,0,w*(i/13-.5),y,-.55*h,.022,ivory);
  for(let i=1;i<6;i++) k.box(0,y+h*i/6,-.55*h*(1-i/6),w,.023,.023,ivory);
}

export function pitch(k:Sculpt,w:number,d:number,y=.16) {
  const scale=d/30;
  patch(k,0,y,0,w+1,d+1,turf,'grass');
  if(k.near) for(let j=0;j<12;j+=2) patch(k,0,y+.008,d*((j+.5)/12-.5),w,d/12,0x7baa53,'grass');
  const t=.14*scale,mark=y+.024;
  markings(k,w,d,mark,t);
  patch(k,0,mark,0,w-t,t,chalk);
  rim(k,0,mark+.005,0,d*.093,t,chalk);
  disk(k,0,mark+.01,0,t*1.35,chalk,'plain',8);
  for(const s of sides) k.at(0,0,s*d/2,s>0?PI:0,()=>{
    goal(k,Math.max(3.2,w*.245),Math.max(2.06,d*.074),mark);
    for(const [a,b] of [[.58,.164],[.30,.060]]) {
      if(!k.near && a<.35) continue;
      for(const u of sides) patch(k,u*w*a/2,mark, d*b/2,t,d*b,chalk);
      patch(k,0,mark,d*b,w*a,t,chalk);
    }
    if(!k.near) return;
    disk(k,0,mark, d*.114,t,chalk,'plain',8);
    const arc:Plan[]=Array.from({length:11},(_,i)=>[d*.09*sin(i*.192-.96),d*(.114+.09*cos(i*.192-.96))]);
    strip(k,arc,t,mark+.005,chalk,'plain');
    for(const u of sides) {
      k.box(u*w/2,mark+.59,0,.047,1.18,.047,ivory);
      k.box(u*(w/2-.17),mark+1.05,0,.34,.23,.038,0xffcb38);
    }
  });
}

export function soccer(k:Sculpt) {
  lot(k,1,0x809952);
  pitch(k,11.8,16.9);
  for(const s of sides) for(const j of sides) bench(k,s*8,j*4.4,-s*PI/2,4.2);
}

function net(k:Sculpt,w:number) {
  for(const s of sides) k.box(s*w/2,.68,0,.115,1.06,.12,iron,'metal');
  k.box(0,1.11,0,w,.064,.1,ivory);
  const n=k.near?7:2;
  for(let j=1;j<=n;j++) k.box(0,.19+j*.89/n,0,w,.039,.037,iron);
  if(k.near) for(let i=.17;i<w;i+=.185) k.box(i-w/2,.63,0,.026,.91,.027,iron);
}
export function tennis(k:Sculpt,kind:'club'|'clay'|'twin') {
  const twin=kind==='twin',club=kind==='club';
  lot(k,twin?2:1,club?grass:0x82a363);
  const w=twin?12.4:8.6,d=twin?26:15;
  for(const off of twin?[-9,9]:[0]) k.at(off,0,0,0,()=>{
    patch(k,0,.14,0,twin?17.9:15,twin?34:18,twin?0x759873:club?0xbc6452:0xb27755,'concrete');
    patch(k,0,.153,0,w,d,twin?0x397aa7:club?0x469558:0x678964,'concrete');
    const y=.18;
    markings(k,w,d,y);
    for(const s of sides) {
      patch(k,w*.375*s,y,0,.087,d-.1,chalk);
      patch(k,0,y,s*d*.27,.75*w-.09,.09,chalk);
    }
    patch(k,0,y,0,.09,d*.54,chalk);
    net(k,w+1.5);
    enclosure(k,twin?17.7:15.2,twin?34:18.3,club?3.7:3,2.4,0x455b48);
    if(club) for(const s of sides) for(const u of sides) flood(k,s*8.15,u*6.8,7.7,-s*PI/2,.8);
    if(twin) bench(k,4,18,PI);
  });
}

export function hoop(k:Sculpt,x:number,z:number,yaw:number,extension=0) {
  k.at(x,.12,z,yaw,()=>{
    k.box(0,1.70,-extension,.15,3.36,.16,iron,'metal');
    k.beam(0,2.45,-extension,0,3.28,.82,.13,iron);
    k.box(0,3.32,.41-extension/2,.13,.14,.85+extension,iron,'metal');
    k.box(0,3.43,.86,1.8,1.05,.08,ivory);
    k.drum(0,.13,-extension,.5,.18,steel,'metal',.34,8);
    if(!k.near) {k.box(0,3.08,1.16,.5,.08,.5,red);return;}
    for(const s of sides) {
      k.box(0,3.43+s*.46,.915,1.66,.065,.044,red);
      k.box(s*.8,3.43,.915,.064,.91,.044,red);
      k.box(s*.31,3.29,.92,.047,.45,.04,iron);
    }
    k.box(0,3.50,.92,.63,.05,.04,iron);
    // Horizontal facets keep the top of the steel level around the rim.
    const n=16, r=.237, half=PI/n;
    for(let i=0;i<n;i++) {
      const a=i*2*half, dx=r*sin(a), dz=r*cos(a);
      k.box(dx,3.0805,1.19+dz,2*(r+.0095)*Math.tan(half),.019,.019,0xe14220,'metal',a);
      if(i%2===0) k.beam(dx,3.08,1.19+dz,dx*.63,2.62,1.19+dz*.63,.023,ivory);
    }
  });
}
export function basketball(k:Sculpt) {
  lot(k,1,0x88857e,'concrete');
  markings(k,10.6,15.9,.15);
  patch(k,0,.15,0,10.5,.1,chalk);
  disk(k,0,.157,0,1.41,clay);
  rim(k,0,.165,0,1.47,.1,chalk);
  for(const s of sides) {
    k.at(0,0,s*7.95,s>0?PI:0,()=>{
      patch(k,0,.154,1.76,3.36,3.5,clay);
      for(const u of sides) patch(k,1.68*u,.166,1.75,.09,3.5,chalk);
      patch(k,0,.167,3.5,3.4,.09,chalk);
      rim(k,0,.18,3.5,1.67,.09,chalk);
      const arc:Plan[] = Array.from({length:21},(_,i)=>[4.84*sin(i*PI/20-PI/2),.63+4.84*cos(i*PI/20-PI/2)]);
      strip(k,[[-4.84,0],...arc,[4.84,0]],.102,.19,chalk,'plain');
    });
    hoop(k,0,s*8.8,s>0?PI:0);
    for(const u of sides) hoop(k,s*8.85,u*4.6,-s*PI/2);
  }
}

export function grandstand(k:Sculpt,w:number,rows:number,roof:boolean) {
  for(let i=0;i<rows;i++) {
    const z=-i*.91,y=.62+i*.56;
    k.box(0,y/2,z,w,y,.91,0x9a9386,'concrete');
    k.box(0,y+.15,z-.12,w-.2,.28,.48,cedar,'wood');
    if(k.near) for(const s of sides) k.box(s*w*.47,y+.27,z-.1,.13,.32,.5,steel,'metal');
  }
  const h=rows*.56+2.25,z=-(rows-1)*.91;
  if(roof) {
    for(let x=-w/2+.24;x<=w/2;x+=(w-.48)/4) {
      k.box(x,h/2,z,.17,h,.17,iron,'metal');
      k.beam(x,h-1.42,z,x,h,.28,.13,steel);
    }
    k.box(0,h+.08,z*.45,w+.44,.23,-z+1.75,0x618b83,'metal',0,-.074);
    if(k.near) for(let i=0;i<24;i++) k.box(w*(i/24-.48),h+.21,z*.45,.072,.054,-z+1.75,steel,'metal',0,-.074);
  } else {
    k.box(0,h-1.04,z,6,2.54,2.3,0x8597a8,'metal');
    k.win(0,h-.84,z+1.15,5.6,1.3,iron,0x426486,4);
    k.box(0,h+.33,z,6.6,.24,2.8,0x476682,'metal');
  }
}
export function football(k:Sculpt) {
  lot(k,2,0x76944f);
  patch(k,0,.14,0,18,34,0x658946,'grass');
  markings(k,18,34,.18,.16);
  disk(k,0,.154,0,1.55,0x805958);
  for(let i=-5;i<=5;i++) {
    patch(k,0,.18,i*2.8,17.8,.118,chalk);
    if(!k.near) continue;
    for(const s of sides) {
      if(i<5) for(let j=1;j<=4;j++) patch(k,3*s,.185,i*2.8+j*.56,.35,.08,chalk);
      if(Math.abs(i)===5) continue;
      // Stencil the yard numbers on both sidelines, facing the spectators.
      k.at(6.6*s,.195,i*2.8,-s*PI/2,()=>{
        const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg'];
        for(const [x,n] of [[-.31,5-Math.abs(i)],[.31,0]])
          for(const [j,key] of [...'abcdefg'].entries()) if(digits[n].includes(key)) {
            const [dx,dz]=[[0,-.4],[.2,-.2],[.2,.2],[0,.4],[-.2,.2],[-.2,-.2],[0,0]][j];
            patch(k,x+dx,0,dz,dx?.08:.47,dx?.39:.08,chalk);
          }
      });
    }
  }
  for(const s of sides) {
    k.box(0,1.7,s*17.65,.17,3.3,.19,iron);
    k.beam(0,2.7,s*17.65,0,3.35,s*17,.16,0xffc33f);
    k.box(0,3.35,s*17,4.8,.16,.17,0xffc33f);
    for(const u of sides) k.box(u*2.33,5.24,s*17,.14,3.9,.15,0xffc33f);
    k.at(-12.2,0,s*6.82,PI/2,()=>grandstand(k,12.9,6,false));
  }
  k.at(12.4,0,0,-PI/2,()=>grandstand(k,23,3,true));
}
export function bleachers(k:Sculpt) {
  lot(k,1,0x88aa54);
  k.at(0,0,-5,0,()=>grandstand(k,17.8,4,true));
  for(let i=0;i<5;i++) {
    patch(k,(i-2)*3.66,.137,2.8,3.64,12,i%2?0x7b9f4f:0x94af54,'grass');
    k.box((i-2)*3.45,.31,-2.8,.57,.39,.5,0xb88255,'wood');
  }
  for(const s of sides) flood(k,s*8.72,7.92,8.2,-s*PI/3+PI,.96);
  k.at(0,0,7.5,PI,()=>goal(k,4,1.9,.18));
}

export function diamond(k:Sculpt,small:boolean) {
  const home=small?12.6:10.2, b=small?8.6:7.8;
  const fan=(r:number,y:number,c:number,skin:'grass'|'plain')=>{
    const ps:Point[]=Array.from({length:25},(_,i)=>[r*sin(i*PI/48-PI/4),y,home-r*cos(i*PI/48-PI/4)]);
    // Fan triangles share home plate. A single convex face keeps the UV origin constant.
    k.face([[0,y,home],...ps.reverse()],c,skin);
  };
  if(!small) fan(26.6,.148,0x669849,'grass');
  fan(2*b,.17,0xc58b5a,'plain');
  k.at(0,0,home-b*.72,PI/4,()=>{
    patch(k,0,.19,0,b*.87,b*.87,turf,'grass');
    markings(k,b,b,.202,.085);
  });
  for(const [x,z] of [[0,0],[-b*.707,-b*.707],[b*.707,-b*.707],[0,-b*1.414]]) {
    disk(k,x,.203,home+z,.89,clay);
    k.box(x,.237,home+z,.57,.064,.57,chalk,'plain',PI/4);
  }
  disk(k,0,.21,home-b*.68,1.16,clay);
  patch(k,0,.224,home-b*.68,.66,.2,chalk);
  for(const s of sides) strip(k,[[0,home],[s*(small?17.5:15.9),home-(small?17.5:15.9)]],.12,.217,chalk,'plain');
}
export function littleLeague(k:Sculpt) {
  lot(k,2,0x7c9f49);
  diamond(k,true);
  for(const s of sides) {
    k.at(s*18,0,0,PI/2,()=>fence(k,28,3.3));
    k.at(s*10,0,17.1,PI,()=>grandstand(k,9,3,true));
    k.at(s*15.65,0,-15.65,-s*PI/4,()=>fence(k,5.9,3.3));
    flood(k,s*16,-11,10.7,-s*.54);
  }
  k.at(0,0,-17.8,0,()=>fence(k,27.7,3.3));
  k.box(0,3.34,-17.5,10,5.7,.34,0x344c47,'metal');
  if(k.near) for(let i=-3;i<=3;i++) k.box(i*1.2,3.84,-17.3,.69,1.25,.1,i===0?ivory:0xecba58,'lit');
}
export function pool(k:Sculpt) {
  lot(k,1,0xded6bd,'pave');
  enclosure(k,19,19,1.68,2.7,0x486454);
  patch(k,0,.148,0,11.65,15.68,0x4c8791,'tile');
  patch(k,0,.17,0,11.1,15.14,aqua,'pool');
  for(const s of sides) {
    k.box(5.81*s,.21,0,.47,.17,15.96,ivory,'stone');
    k.box(0,.21,7.74*s,11.2,.17,.42,ivory,'stone');
    k.at(5.64*s,0,3.8*s,s*PI/2,()=>{
      for(const u of sides) {
        const x=u*.5;
        bead(k,[[x,.17,-.66],[x,1.05,-.66],[x,1.29,-.48],[x,1.29,.16],[x,1.05,.43],[x,.16,.43]],.087,steel);
      }
      k.box(0,.34,-.67,1,.065,.12,ivory);
    });
    for(const j of sides) {
      k.at(7.7*s,0,j*4.8,0,()=>{
        k.box(0,.53,0,1.32,.19,2.62,0x4a9e99,'plain');
        k.box(0,.95,-1.47,1.32,.21,1.31,0x56b5aa,'plain',0,.67);
        for(const u of sides) k.box(0,.33,u*.94,1.23,.39,.11,steel,'metal');
      });
    }
    k.drum(s*7.64,1.64,0,.1,3.09,ivory);
    k.drum(s*7.64,3.12,0,3.53,.81,0x39a3a6,'plain',.34,10);
  }
}
export function skate(k:Sculpt) {
  lot(k,1,0xbcb8ae,'concrete');
  function pipe(x:number,z:number,w:number,a:number,h:number,c:number) {
    k.at(x,.12,z,a,()=>{
      const n=k.near?10:4;
      const edge=(u:number):Point[]=>Array.from({length:n+1},(_,i)=>{
        const t=i*PI/2/n;
        return [u*w/2,h*(1-sin(t)),h*(1-cos(t))];
      });
      const l=edge(-1),r=edge(1);
      join(k,l,r,c,'wood',false);
      for(const s of sides) {
        const pts=edge(s);
        for(let i=1;i<=n;i++) {
          const A:Point=[s*w/2,0,pts[i-1][2]],B:Point=[s*w/2,0,pts[i][2]];
          const poly=[A,pts[i-1],...(i===n?[]:[pts[i]]),B];
          k.face(s>0?poly:poly.reverse(),0x806254,'wood');
        }
      }
      k.box(0,h/2,-.79,w,h,1.6,0x89593c,'wood');
      k.box(0,h,-.76,w+.1,.1,1.63,0xb49d7d,'wood');
      k.box(0,h+.076,0,w+.08,.11,.11,steel,'metal');
      if(h>=3) k.at(0,h,-1.52,0,()=>fence(k,w,1.1));
    });
  }
  pipe(0,-7.95,17.8,0,3.4,0xb48664);
  pipe(-5.65,7.9,6.8,PI,2.8,0xce9666);
  pipe(7.94,3.95,7,-PI/2,2.7,0xdeac7c);
  if(k.near) {
    k.box(-2,.79,.25,6,.11,.13,iron,'metal',.19);
    for(const s of sides) k.box(-2+s*2.5,.46,.25-s*.48,.12,.68,.12,iron);
  }
}
