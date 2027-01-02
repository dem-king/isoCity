import { type Point, type Sculpt, TAU, sin, cos, sides, iron, ivory, steel, paving, amber,
  lot, patch, flood, door, join, bead, bench } from './common';
import { pitch, diamond } from './fields';

type Arena = 'city'|'baseball'|'modern';
type Loop = Point[];

/** Three bowls use the same radial sections but have different plans, roof
 * load paths and entrances. Each row is a tread and an inward-facing riser.
 * Upper rows cantilever over the dark concourse between the two tiers. */
export function stadium(k:Sculpt,kind:Arena) {
  const pro=kind==='modern', ball=kind==='baseball';
  const n=k.near?48:24;
  const w=ball?17.1:12.9,d=ball?17.1:18.3;
  const X=pro?26.4:ball?27.7:25.7,Z=27.8;
  const seats=ball?[0x44797a,0xdac6a0]:pro?[0x1e4881,0x36689e]:[0x4c7776,0x90a99c];
  const wall=pro?0x4a90b9:0x435361;
  lot(k,3,paving,'pave');
  // Radial intersection with |x/a|^p + |z/b|^p = 1. Sampling by bearing
  // keeps entrances a consistent width at low and high detail.
  const loop=(t:number,y:number,extra=0,arch=0):Loop=>Array.from({length:n},(_,i)=>{
    const a=TAU*i/n, u=sin(a),v=cos(a);
    const p=ball?2.54:pro?5.8-t*3.65:5.2-t*1.25;
    const r=(Math.abs(u)**p+Math.abs(v)**p)**(-1/p);
    return [u*((1-t)*w+t*X+extra)*r,y+arch*u*u,v*((1-t)*d+t*Z+extra)*r];
  });
  patch(k,0,.135,0,ball?35:26.3,36.6,ball?0x6a9942:0xb5664b,ball?'grass':'concrete');
  if(ball) {
    for(let i=-4;i<=4;i++) patch(k,i*3.6,.151,0,1.8,29,0x77a84f,'grass');
    diamond(k,false);
  } else pitch(k,20.2,30.4);
  const fascia=loop(0,1.14);
  join(k,fascia,loop(0,.12),ball?0x326052:0x354549,'metal');
  if(k.near) bead(k,fascia,.095,ivory,'metal',true);

  function tier(from:number,to:number,base:number,rise:number,upper:boolean) {
    const rows=k.near?7:2;
    const step=(to-from)/rows;
    for(let j=0;j<rows;j++) {
      const t=from+j*step, y=base+rise*(j+1)/rows;
      const back=loop(t+step,y), lip=loop(t,y), lower=loop(t,y-rise/rows);
      for(let i=0;i<n;i++) {
        if(!upper && k.open && (i===0 || i===n-1)) continue;
        const b=(i+1)%n, aisle=(i+1)%6===0,block=Math.floor(i*12/n);
        const c=aisle?0xc0bbb3:seats[ball?Number(block%3!==0):Number((j+Number(upper))%3===0)];
        k.face([lip[i],lip[b],lower[b],lower[i]],aisle?0x9a9287:c,'plain');
        k.face([back[i],back[b],lip[b],lip[i]],aisle?0xd5cfc4:c,'concrete');
      }
      if(k.near) {
        const top=loop(t+step*.88,y+.77);
        const floor=loop(t+step*.77,y+.39);
        const bottom=loop(t+step*.77,y);
        const seat=loop(t+step*.11,y+.39);
        for(let i=0;i<n;i++) if((i+1)%6!==0 && (upper || !k.open || i!==0)) {
          const b=(i+1)%n;
          const c=seats[ball?Number(Math.floor(i/4)%3!==0):Number((j+Number(upper))%3===0)];
          // Continuous bleacher rail underneath separate molded backs. Their
          // rear faces share the bench silhouette when seen from above.
          k.face([floor[i],floor[b],seat[b],seat[i]],c);
          k.face([seat[i],seat[b],bottom[b],bottom[i]],c);
          k.face([floor[i],floor[b],top[b],top[i]],c);
          const along=(line:Loop,u:number):Point=>[
            line[i][0]*(1-u)+line[b][0]*u,line[i][1],line[i][2]*(1-u)+line[b][2]*u,
          ];
          const count=Math.max(2,Math.round(Math.hypot(top[i][0]-top[b][0],top[i][2]-top[b][2])/.92));
          for(let seatIndex=0;seatIndex<count;seatIndex++) {
            const a=(seatIndex+.048)/count,end=(seatIndex+.952)/count;
            k.face([along(top,a),along(top,end),along(floor,end),along(floor,a)],c);
          }
        }
      }
    }
  }
  tier(0,.51,1.14,3.54,false);
  if(k.open) {
    // The accessible lower aisle rises inside the tunnel. Keep its ceiling
    // above head height, and land level with the first seat tread.
    const top=1.14+3.54/7;
    k.box(0,.2,21.82,3.16,.16,2.4,paving,'pave');
    for(let i=0;i<8;i++) {
      const h=.28+(top-.28)*(i+1)/8;
      k.box(0,h/2,20.72-i*.29,3.22,h,.30,paving,'stone');
    }
    const span=d*.13;
    k.box(0,top/2,(d+18.55)/2,span*2,top,18.55-d+.28,paving,'pave');
  }
  join(k,loop(.75,4.68),loop(.51,4.68),paving,'concrete');
  join(k,loop(.74,6.08),loop(.74,4.68),iron,'glass');
  join(k,loop(.46,5.91),loop(.75,5.91),steel,'concrete');
  join(k,loop(.46,6.56),loop(.46,5.91),ball?0x42636b:0xc9d2d2,'metal');
  tier(.46,.93,6.56,3.78,true);
  join(k,loop(1,10.34),loop(.93,10.34),paving,'concrete');
  join(k,loop(.99,11.44),loop(.99,10.34),iron,'metal');

  // Recessed main tunnel through the lower facade.
  const feet=loop(1,.12),belt=loop(1,4.17);
  for(let i=1;i<n-1;i++) {
    const b=i+1;
    k.face([feet[i],feet[b],belt[b],belt[i]],wall,'glass');
  }
  const span=feet[1][0],front=stadiumFront(pro,ball),lintel=3.33;
  const trim=pro?0xbcc9d3:ball?0xccaf85:0xe9aa36;
  for(const s of sides) {
    const gap=span-1.3;
    k.box(s*(span+1.3)/2,1.75,front-.19,gap,3.28,.45,iron,'glass');
    if(!k.near) k.box(s*span,2.03,(front+feet[1][2])/2,.47,3.98,front-feet[1][2]+.32,trim,'metal');
    k.box(s*span,2.13,front-.35,.62,4.16,1.4,trim,'metal');
    k.box(s*span,1.99,front-2.85,.23,3.79,5.4,steel,'concrete');
  }
  k.box(0,3.75,front-.16,span*2,.84,.43,iron,'metal');
  k.box(0,4.17,front-.05,span*2+.86,.57,1.64,trim,'metal');
  k.box(0,3.91,front-3.1,span*2,.27,5.25,paving,'concrete');
  k.box(0,.2,front-2.45,span*2,.16,5.63,paving,'pave');
  door(k,0,front,.28,2.6,lintel-.28,trim);
  join(k,belt,loop(1,11.47),wall,'glass');
  for(const y of [4.23,7.46,10.97]) {
    const a=loop(1,y-.24,.43),b=loop(1,y+.22,.43);
    join(k,a,b,0xc0c8cc,'metal');
    join(k,b,loop(1,y+.22),steel,'metal');
    if(k.near) join(k,loop(1,y-.24),a,steel,'metal');
  }
  if(k.near) for(let j=0;j<5;j++) {
    const y=4.88+j*1.21;
    join(k,loop(1,y,.05),loop(1,y+.12,.05),steel,'metal');
  }
  const ribs=loop(1,0,.37);
  for(let i=1;i<n;i+=k.near?1:2) {
    const [x,,z]=ribs[i];
    k.box(x,5.68,z,i%3===0?.55:.29,11.16,.41,0xaab5b9,'concrete',TAU*i/n);
    if(k.near && i%3===0) k.box(x,1.03,z,.79,1.81,.68,0x7d8c96,'concrete',TAU*i/n);
  }

  if(!ball) {
    const outer=loop(1,11.53,.81), peak=loop(.71,12.15,.22,pro?1.86:.48);
    const edge=loop(pro?.19:.44,11.96,0,pro?2.54:.27);
    if(pro) for(const [i,p] of edge.entries()) {
      // The end stands have a short eave. The two sideline wings are deeper.
      const u=Math.abs(cos(TAU*i/n));
      p[2]+=Math.sign(p[2])*4.39*u**4;
    }
    const drop=(ps:Loop):Loop=>ps.map(([x,y,z])=>[x,y-.45,z]);
    const under=drop(edge);
    join(k,outer,peak,ivory,'metal'); join(k,peak,edge,0xf5f6ef,'concrete');
    join(k,edge,under,steel,'metal'); join(k,under,drop(outer),0x6a7c87,'metal');
    join(k,drop(outer),outer,ivory,'metal');
    if(k.near) {
      bead(k,edge,.15,iron,'metal',true);
      for(let i=0;i<n;i++) {
        k.beam(...outer[i],...peak[i],.14,0x959fa2,'metal');
        k.beam(...peak[i],...edge[i],.13,0xa4aeb1,'metal');
        k.beam(...under[i],ribs[i][0],10.3,ribs[i][2],.18,steel,'metal');
        if(i%2===0) k.beam(...under[i],...under[(i+1)%n],.15,0xcaf0ff,'lit');
      }
    }
    if(pro) for(const s of sides) {
      // Bowstring trusses over the long edges and cantilever tie rods.
      const arch:Point[]=Array.from({length:17},(_,i)=>{
        const t=i/16;
        return [s*(16.5+2.32*sin(t*Math.PI)),11.84+5.33*sin(t*Math.PI),35*(t-.5)];
      });
      bead(k,arch,.29,ivory,'metal');
      if(k.near) for(let j=0;j<=16;j+=2) {
        const [x,y,z]=arch[j];
        const support=edge.reduce((best,p)=>p[0]*s>0 && Math.abs(z-p[2])<Math.abs(z-best[2])?p:best,edge[s>0?n/4:3*n/4]);
        k.beam(x,y,z,...support,.12,steel,'metal');
        if(j>0 && j<16) k.beam(x,y,z,...edge[(edge.indexOf(support)+1)%n],.09,ivory,'metal');
      }
    }
  } else {
    join(k,loop(1,11.48),loop(.975,11.48),ivory,'metal');
    for(const s of sides) {
      k.at(s*9.5,0,21.94,s*.36,()=>{
        k.box(0,12.6,0,12.7,.32,5.3,0xb5b8aa,'metal',0,.085);
        for(const u of sides) {
          k.box(u*5.49,10.48,1.73,.19,4.24,.23,steel);
          k.beam(u*5.49,11.17,1.73,u*5.49,12.61,-2.36,.16,steel,'metal');
        }
      });
    }
  }
  for(const s of sides) k.at(s*(X+.09),0,0,s*Math.PI/2,()=>{
    k.box(0,1.96,0,5.88,3.8,.29,iron,'glass');
    k.box(0,4,.1,6.91,.54,1.33,trim,'metal');
    for(const u of sides) k.box(u*3.12,2,.1,.49,3.93,.75,trim,'metal');
    if(k.near) for(let i=-2;i<=2;i++) k.box(i,1.99,.18,.082,3.73,.11,steel,'metal');
  });
  const screenZ=ball?-20.26:-20.11;
  k.box(0,9.08,screenZ,9.43,4.15,.52,iron,'metal');
  k.box(0,9.08,screenZ+.28,8.7,3.51,.12,0x122c39);
  for(const s of sides) {
    k.box(s*3.4,7.01,screenZ,.23,7.02,.29,steel,'metal');
    if(k.near) {
      for(const u of sides) {
        k.box(s*2.35+u*.64,9.08,screenZ+.38,.16,1.94,.09,amber,'lit');
        k.box(s*2.35,9.08+u*.91,screenZ+.38,1.2,.15,.09,amber,'lit');
      }
      k.box(0,9.08+s*.33,screenZ+.38,.19,.19,.09,ivory,'lit');
    }
    for(const t of sides) {
      if(!pro) flood(k,s*19.85,t*21.37,16.3,Math.atan2(-s,-t),1.49);
      else {
        k.box(s*21,.49,t*24,8,.85,1.75,0x838981,'stone');
        k.box(s*21,1,t*24,7.63,.37,1.42,0x67854c,'leaf');
      }
    }
    if(k.near) bench(k,s*11.7,28.28);
  }
}

// Keep the door on the same plane even when the facade uses wider panels.
export function stadiumFront(pro:boolean,ball:boolean) {
  const a=TAU/48,p=ball?2.54:pro?2.15:3.95;
  return 27.8*cos(a)/(sin(a)**p+cos(a)**p)**(1/p);
}
