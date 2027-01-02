import { type Plan, type Sculpt, type Point, TAU, sin, cos, sides, lot, bead, patch, polar, strip,
  grass, cedar, oak, foam, ivory, aqua, disk, join, PI, sand } from './common';
import { cascadeSteps } from './stairs';
import { lotus } from './water';

const rocks=[0x8e8477,0xa69b85,0x736d63,0xc0b197,0x686661];
export function stone(k:Sculpt,x:number,y:number,z:number,r:number,h:number,i:number) {
  k.ball(x,y+h*.5,z,r*2.1,h*1.15,r*1.87,rocks[i%5],'stone');
}
export function bridge(k:Sculpt,length:number,width:number,h:number) {
  const n=k.near?20:8;
  const at=(i:number,x:number,lift=0):Point=>[x,.28+h*sin(PI*i/n)+lift,length*(i/n-.5)];
  for(let i=0;i<n;i++) {
    const [,y,z]=at(i,0),[,v,b]=at(i+1,0);
    k.box(0,(y+v)/2,(z+b)/2,width,.21,Math.hypot(v-y,b-z)+.011,i%3?oak:0xad7447,'wood',0,-Math.atan2(v-y,b-z));
  }
  for(const s of sides) {
    const x=s*(width/2-.13);
    for(let i=0;i<=n;i+=n/4) {
      const [,y,z]=at(i,x);
      k.box(x,y+.69,z,.21,1.64,.24,cedar,'wood');
      if(k.near) k.box(x,y+1.49,z,.31,.15,.32,0xc5a875,'metal');
    }
    for(const lift of k.near?[-.16,.71,1.29]:[1.29])
      bead(k,Array.from({length:n+1},(_,i)=>at(i,x,lift)),lift<0?.29:.147,cedar,'wood');
  }
}

// Fan built around the origin so even a deeply scalloped shoreline is watertight.
export function lake(k:Sculpt,w:number,d:number,phase=0,color=0x327f86,indent=.13) {
  const n=k.near?36:20;
  const bank=(angle:number,scale:number,y:number):Point=>{
    const f=scale*(1+indent*(cos(angle*3+phase)+.44*sin(angle*5+phase)));
    return [w*f*sin(angle),y,d*f*cos(angle)];
  };
  for(let j=0;j<n;j++) {
    const a=TAU*j/n,b=TAU*(j+1)/n;
    k.face([[0,.19,0],bank(a,1,.19),bank(b,1,.19)],color,'pool');
    k.face([bank(a,1.075,.23),bank(b,1.075,.23),bank(b,1,.19),bank(a,1,.19)],0x809952,'grass');
    k.face([bank(a,1.13,.12),bank(b,1.13,.12),bank(b,1.075,.23),bank(a,1.075,.23)],grass,'grass');
    if(k.near && j%7<3) {
      const [x,,z]=bank(a,.99,.19);
      stone(k,x,.15,z,.42+.14*sin(j),.39+.22*cos(j),j);
    }
  }
}
function reed(k:Sculpt,x:number,z:number,count:number) {
  for(let i=0;i<(k.near?count:4);i++) {
    const [dx,dz]=polar(.5+.32*sin(31*i),2.4*i);
    const y=1.56+.61*cos(7*i+x);
    k.beam(x+dx*.42,.16,z+dz*.42,x+dx,y,z+dz,.111,i%2?0x5c8436:0x9aa750,'leaf');
    if(k.near && i%4===0) k.box(x+dx,y,z+dz,.14,.5,.136,0x765034,'wood');
  }
}
// Water in the shared material is opaque. Surface-feeding koi therefore
// expose their dorsal half above the waterline and end in a submerged keel.
function koi(k:Sculpt,variant:number) {
  const vermilion=0xe55720, charcoal=0x343936;
  const bent=variant%2?1:-1;
  const stations:Plan[]=k.near?[[.86,.064],[.68,.22],[.46,.29],[.1,.35],[-.34,.27],[-.72,.13],[-.91,.068]]:
    [[.86,.083],[.28,.34],[-.91,.071]];
  const sections=stations.map(([z,r])=>{
    const x=bent*.24*Math.max(0,-z)**2;
    const ring:Point[]=[];
    for(let i=0;i<=6;i++) {
      const t=i*PI/6;
      ring.push([x+r*cos(t),-.024+.72*r*sin(t),z]);
    }
    return ring;
  });
  const primary=variant%3===0?0xf69932:ivory;
  for(let i=1;i<sections.length;i++) {
    const color=(i+variant)%3===1?vermilion:variant===2 && i===4?charcoal:primary;
    join(k,sections[i],sections[i-1],color,'plain',false);
  }
  k.face(sections[0],primary);
  for(const s of sides) {
    const tail:Point[]=[[.17*bent,.036,-.78],[.37*bent+s*.39,.054,-1.34],[.32*bent,.076,-1.21]];
    k.face(s>0?tail:tail.reverse(),primary);
    if(k.near) {
      k.ball(s*.183,.094,.61,.094,.072,.089,charcoal,'plain');
      const fin:Point[]=[[s*.25,.052,.25],[s*.57,.034,-.13],[s*.21,.086,-.24]];
      k.face(s>0?fin:fin.reverse(),0xf3ae68);
    }
  }
  if(k.near) {
    const dorsal:Point[]=[[0,.18,.21],[0,.32,-.23],[.064*bent,.083,-.59]];
    k.face(dorsal,vermilion); k.face(dorsal.reverse(),vermilion);
  }
}
type Pond = 'koi'|'bridge'|'lily'|'reed'|'stones';
export function pond(k:Sculpt,kind:Pond) {
  lot(k,1);
  lake(k,7.44,7.25,kind==='lily'?1.31:2.1,kind==='reed'?0x568f7d:0x327e96);
  if(kind==='bridge') k.at(0,0,0,PI/2,()=>bridge(k,17.6,3.66,1.48));
  if(kind==='stones') {
    for(let i=-4;i<=4;i++) k.drum(.71*sin(i),.33,2.1*i,1.72,.45,rocks[(i+4)%5], 'stone',1.45,9);
    for(const s of sides) for(let i=0;i<6;i++) stone(k,s*7.45,.12,2.46*i-6.1,1.21,.95+.5*cos(i),i);
  }
  if(kind==='koi') for(let i=0;i<7;i++) {
    const [x,z]=polar(i===6?.63:4.37,i*1.06);
    k.at(x,.19,z,i*3.47,()=>koi(k,i));
  }
  if(kind==='lily'||kind==='stones'||kind==='bridge') for(let i=0;i<(kind==='lily'?17:6);i++) {
    const [x,z]=polar(1.34+.3*i,i*2.39);
    if((kind==='stones'&&Math.abs(x)<1.9)||(kind==='bridge'&&Math.abs(z)<2)) continue;
    disk(k,x,.22+i*.002,z,.77+.28*cos(i),i%2?0x7f9d38:0x9bb648,'leaf',10);
    if(i%4===1) k.at(x,.28,z,0,()=>lotus(k,true));
  }
  const count=kind==='reed'?11:3;
  for(let i=0;i<count;i++) {
    const [x,z]=polar(6.39,.25+TAU*i/count);
    reed(k,x,z,12);
  }
}
function falls(k:Sculpt,w:number,h:number,y:number,z:number) {
  const n=k.near?10:4;
  for(let i=0;i<n;i++) {
    const x=w*((i+.5)/n-.5),d=w/n;
    const edge=(u:number):Point[]=>[[x+u,y+.04,z-.69],[x+u,y+.055,z+.08],[x+u,y-.18,z+.46],
      [x+u,y-.66,z+.74],[x+u,y-h,z+1.19]];
    join(k,edge(-d/2),edge(d/2),i%3?aqua:0x81d0dd,'pool',false);
    if(k.near) {
      bead(k,edge(d*.28),.061,0xbcebf9,'pool');
      k.ball(x,y-h+.18,z+1.24,d*1.94,.37+.32*sin(i)**2,1.72,foam,'pool');
    }
  }
}
export function waterfall(k:Sculpt,kind:'cliff'|'pool'|'rock'|'steps') {
  const steps=kind==='steps',cliff=kind==='cliff',rock=kind==='rock';
  lot(k,1,steps?0xb8a78d:grass,steps?'stone':'grass');
  if(steps||cliff) patch(k,0,.19,0,steps?8.46:12.89,19.93,0x3f94a4,'pool');
  else k.at(0,0,3.42,0,()=>lake(k,6.37,5.08,1.11,0x337f87));
  const n=steps?4:cliff?1:rock?3:2;
  const w=steps?7.92:cliff?9:4.88, h=steps?1.18:cliff?10.3:rock?2.73:2.14;
  for(let i=0;i<n;i++) {
    const y=.19+(n-i)*h,z=cliff?-2.4:steps?-5.43+i*3.48:rock?-5.22+i*3.24:-3.24+i*3.76;
    k.box(0,y/2,z/2-4.77,w,y,9.54+z,0x736755,'stone');
    patch(k,0,y+.021,z/2-4.77,w,9.54+z,aqua,'pool');
    falls(k,w,h,y,z);
    if(!steps) for(const s of sides) {
      const x=s*(w/2+1.35);
      stone(k,x,.12,z-1.91,2.46,y+.56,i+3);
      stone(k,x,.12,z-.48,1.91,y+.18,i+1);
      if(rock) {
        reed(k,x,z+2,8);
        stone(k,x+s*1.89,.12,z+1.4,1.83,y*.5,i);
      }
    }
  }
  for(const s of sides) {
    if(steps) {
      for(const {y,z,run} of cascadeSteps) {
        k.box(s*7.18,y/2,z,5.42,y,run+.005,0xcfbfa3,'stone');
        k.box(s*4.29,y/2+.21,z,.56,y+.32,run+.005,0xb3a38b,'stone');
      }
      for(const edge of [4.67,9.67]) {
        const x=s*edge;
        for(let i=0;i<30;i+=10){
          const a=cascadeSteps[i],b=cascadeSteps[i+9];
          const end=b.z+b.run/2-.54;
          k.beam(x,a.y+1,a.z,x,b.y+1,end,.065,cedar);
          k.beam(x,b.y+1,end,x,b.y+1,b.z-b.run/2,.065,cedar);
          if(i) k.beam(x,a.y+.84,a.z+.27,x,a.y+1,a.z,.065,cedar);
          if(k.near) for(let j=i;j<=i+9;j+=3) {
            const t=cascadeSteps[j];
            k.box(x,t.y+.49,t.z,.068,1.02,.068,cedar);
          }
        }
      }
    } else for(let j=0;j<6;j++) stone(k,s*(cliff?6.51:6.23-.13*j),.16,-.33+j*1.72,1.39-.11*j,1.32-.16*j,j);
  }
}
export function stream(k:Sculpt,fast:boolean) {
  lot(k,1);
  const pts:Plan[]=Array.from({length:19},(_,i)=>[i<2||i>16?0:.61*sin(i*.36),-9.95+19.9*i/18]);
  strip(k,pts,10.64,.151,sand,'stone');
  strip(k,pts,fast?9.8:8.21,.18,fast?0x429bb6:0x648f90,'pool');
  for(const s of sides) for(let j=1;j<18;j++) {
    const [x,z]=pts[j];
    if(k.near || j%2===0) stone(k,x+s*(4.81+.41*cos(j)),.16,z,.63+.48*sin(6.58*j)**2,fast?.91:.58,j);
    if(k.near && !fast) for(let i=0;i<4;i++) stone(k,x+s*(3.42+.59*cos(j*3+i)),.15,z+.21*i,.21,.17,j+i);
  }
  for(let j=0;j<5;j++) {
    const z=-7+3.46*j,x=1.91*sin(j*4.21);
    stone(k,x,.15,z,fast?1:.54,fast?.98:.32,j);
    if(fast) for(const s of sides) strip(k,[[x,.06+z],[x+s*1.18,z+.62],[x+s*.74,z+2.25]],.31,.21,foam,'pool');
  }
}
