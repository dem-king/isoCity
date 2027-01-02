import type { Point, Sculpt } from './parts';
import { amber, approach, awning, beds, blue, bronze, cream, dome, entrance, greens, lawn, lobby, pair,
  panel, parapet, pi, plaza, silver, steel, teal, treeBed, vault, white, wood } from './parts';

export function scienceDome(k:Sculpt) {
  plaza(k);
  approach(k,2,14);
  const {box,drum,near}=k;
  // The barrel entrance cuts directly through the lower drum.
  const segments=near?32:16;
  const foot=(i:number,y:number):Point=>[12.95*Math.sin(2*pi*i/segments),y,12.95*Math.cos(2*pi*i/segments)-2];
  for(let i=segments/16;i<segments-segments/16;i++)
    k.face([foot(i,.22),foot(i+1,.22),foot(i+1,4.54),foot(i,4.54)],blue,'curtain');
  drum(0,7.88,-2,27.23,6.8,white,'plaster',27.23,32);
  drum(0,11.58,-2,27.86,.75,silver,'metal',27.86,32);
  drum(0,12.58,-2,26.64,1.31,steel,'glass',26.64,32);
  drum(0,13.43,-2,26.4,.51,white,'metal',26.4,32);
  dome(k,0,13.53,-2,12.21,9.43,0x457b98,'glass',white);
  drum(0,22.58,-2,6.64,.42,silver,'metal',6.44,20);
  drum(0,22.83,-2,5.82,.17,blue,'solar',5.81,20);
  lobby(k,10.43,4.23,14,silver);
  vault(k,0,4.44,12.3,10.98,5.1,4.64,0x427494,'glass',silver);
  for(const s of pair) {
    box(5.58*s,2.39,12.25,.84,4.35,5,white,'plaster');
    box(13.13*s,5.43,-4,9.64,10.42,12.14,white,'plaster');
    box(s*14.14,3,-4,7.94,.76,12.51,silver,'metal');
    panel(k,s*14.41,6.9,2.16,6.21,3.98,blue,'curtain');
    k.at(s*17.96,0,-4,s*pi/2,()=>k.win(0,6.83,0,9.44,4.2,silver,blue,5));
    parapet(k,s*14.31,10.77,-4,7.46,12,white);
    k.hvac(s*15.51,10.94,-6);
    drum(s*13.9,1.15,13,6.14,1.9,white,'metal',6.14,20);
    dome(k,s*13.9,2.06,13,3.09,3.37,blue,'glass',silver,false);
    treeBed(k,s*15,-14.53,6.11);
  }
  if(near) for(let j=0;j<20;j++) {
    const a=pi*j/10;
    if(j>=2 && j<=18) k.at(12.96*Math.sin(a),0,12.96*Math.cos(a)-2,a,()=>box(0,2.36,0,.24,4.32,.37,silver,'metal'));
  }
}

function fish(k:Sculpt,x:number,y:number,z:number,length:number,c:number,dir=1) {
  const {ball,beam}=k;
  const u=length*dir;
  ball(x,y,z,length*.8,length*.38,length*.32,c,'metal');
  ball(x+u*.27,y+.016*length,z,length*.41,length*.26,length*.28,c,'metal');
  for(const s of pair) {
    beam(x-u*.25,y,z,x-u*.53,y+s*length*.17,z,length*.12,c,'metal');
    beam(x,y,z,x-u*.08,y-length*.092,z+s*.24*length,length*.094,c,'metal');
    if(k.near) ball(x+u*.326,y+.038*length,z+s*.114*length,length*.054,length*.054,length*.054,steel,'metal');
  }
  beam(x,y,z,x-u*.126,y+length*.26,z,length*.107,c,'metal');
}

// Recessed concave viewing gallery. Carry the roof, sill and illuminated pool
// around the curve with the same samples to avoid planar corners over the basin.
export function aquarium(k:Sculpt) {
  plaza(k,2,0x91bbc5);
  approach(k,2,11);
  const {box,near}=k;
  // Entrance hall on the centre line, behind the cantilever.
  lobby(k,32,27,11,silver,0x306482);
  const n=near?20:10;
  const edge=(j:number,y:number):Point=>{
    const f=j/n;
    return [-16+32*f,y,14.1-9.16*Math.sin(pi*.5*f)**3];
  };
  for(let i=0;i<n;i++) {
    const a=edge(i,0),b=edge(i+1,0);
    for(const [low,high,tint] of [[4.39,5.16,white],[5.16,15.72,0x207896],[15.72,16.69,white]]) {
      const wall=[edge(i,low),edge(i+1,low),edge(i+1,high),edge(i,high)];
      k.face(wall,tint,tint===white?'concrete':'pool');
    }
    const slab=(y:number)=>[edge(i,y),edge(i+1,y),[b[0],y,-16] as Point,[a[0],y,-16] as Point];
    k.face(slab(16.69),0xbbc0bd,'concrete');
    k.face(slab(4.39).reverse(),white,'concrete');
    if(near) {
      k.beam(...edge(i,5.1),...edge(i,15.76),.111,teal,'metal');
      k.beam(...edge(i,5.43),...edge(i+1,5.43),.126,0x76ffff,'lit');
      for(let j=0;j<3;j++) {
        const [x,y,z]=edge(i+.14+j*.318,5.42+.5*Math.sin(i+j));
        k.ball(x,y,z+.23,1.62,1.72,.96,[teal,0x4a976c,0x39779b][j]);
      }
    }
  }
  for(const s of pair) {
    const d=edge(s>0?n:0,0)[2]+16;
    box(s*15.95,10.53,d/2-16,.17,12.34,d,white,'stone');
    k.at(s*16.05,0,d/2-16,s*pi/2,()=>panel(k,0,10.12,0,d-5,8,teal,'pool'));
    k.hvac(s*7,16.71,-11,1.84);
    box(s*15.46,10.56,edge(s>0?n:0,0)[2]-.16,1.29,12.35,.4,white,'stone');
  }
  box(0,10.53,-15.99,32,12.33,.16,white,'concrete');
  box(0,16.92,-15.94,32,.61,.29,white,'stone');
  k.at(0,0,-16.14,pi,()=>{
    panel(k,0,8.35,0,28,5.54,teal,'curtain');
    for(const s of pair) {
      box(14.03*s,10.59,0,.47,12.67,.42,silver,'metal');
      if(near) k.win(s*8,13.43,.03,7.44,2.29,silver,teal,4);
    }
    if(near) for(let i=-3;i<=3;i++) box(i*3.5,8.44,.05,.22,5.79,.32,white,'metal');
  });
  if(near) {
    for(const s of pair) box(s*15.95,16.94,-5.56,.23,.55,20.57,white,'stone');
    for(let i=-1;i<=1;i++) {
      box(4.56*i,17.04,-4,4,.32,5.58,blue,'solar',0,-.076);
      box(4.56*i,16.84,-4,3.86,.34,.69,silver,'metal');
    }
  }
  // Trim the projecting lower roof so the blue tank reads as a single volume.
  box(8.76,4.63,8.17,14.71,.34,6.18,white,'metal');
  awning(k,11,5.1,2.3,silver);
  for(let i=0;i<6;i+=near?1:2) {
    const [x,y,z]=edge((i+.75)*n/6,9.21+2.55*Math.cos(i*3));
    fish(k,x,y,z+1,near?2.45:1.9,i%2?0xcadacf:0x74c9cc,i%2?1:-1);
  }
  k.drum(10,.47,15.55,7,.54,white,'stone',7,20);
  k.drum(10,.78,15.55,6.38,.13,0x1b8bb1,'pool',6.38,20);
  k.drum(10,2.26,15.55,.59,2.89,steel,'metal',.38,8);
  fish(k,10,4.28,15.55,8.88,0x417b9a,-1);
  beds(k,-11,.22,16.6,10.4,1.74,2);
  treeBed(k,-17.65,-13.6,4.21);
}

function animal(k:Sculpt,x:number,z:number,c:number,scale:number) {
  k.at(x,.36,z,x*.76,()=>{
    const s=scale;
    k.ball(0,1.44*s,0,2.95*s,1.74*s,1.57*s,c);
    k.ball(1.17*s,1.83*s,0,1.48*s,1.43*s,1.41*s,c);
    for(const a of pair) {
      k.ball(1.16*s,2.38*s,a*.49*s,.49*s,.5*s,.33*s,c);
      k.ball(1.66*s,2*s,a*.331*s,.15*s,.15*s,.19*s,steel);
      for(const b of pair) k.box(a*.76*s,.56*s,b*.4*s,.41*s,1.19*s,.34*s,c);
    }
    k.ball(1.82*s,1.65*s,0,.63*s,.42*s,.49*s,steel);
  });
}

export function zoo(k:Sculpt) {
  k.box(0,.044,0,199.9,.088,199.9,0x83a258,'grass');
  k.box(0,.113,60,8,.046,80,0xc7b597,'pave');
  k.box(0,.123,-58,6,.053,78,0xc7b597,'pave');
  for(const s of pair){
    k.box(s*23,.119,0,5,.052,191,0xb8a886,'pave');
    k.box(0,.121,s*22.6,191,.048,5,0xb8a886,'pave');
    for(let j=0;j<3;j++){
      const x=s*60,z=(j-1)*60;
      const span=j===1?36:48;
      k.box(x,.12,z,63,.065,span,j===1?0x599a9c:0x829e4e,j===1?'pool':'grass');
      for(const t of pair){
        k.rail(x,.15,z+t*span/2,63,2.12);
        k.at(x+t*31.5,0,z,pi/2,()=>k.rail(0,.15,0,span,2.12));
        k.tree(x+t*19,.14,z-13,9.2);
        if(k.near) k.tree(x+t*11,.14,z+12,6);
      }
      k.box(x+15*s,2.27,z,12,4.26,8,wood,'wood');
      k.roof(x+15*s,4.39,z,14,2.9,10,0x995137,'tile',0);
      if(j!==1) for(let i=0;i<4;i++) animal(k,x+s*(i-11),z+i*4-7,0xb37544,i%2?1.09:1.33);
      else for(let i=0;i<7;i++) k.ball(x-s*7+i,.31,z-6+i*1.8,5.4,1.7,3.1,0x8b8b7b,'stone');
    }
  }
  plaza(k,2,0xcbbb91);
  approach(k,2,16);
  const {box,near}=k;
  box(0,.27,0,5.22,.1,32,0xddc7a6,'pave');
  for(const s of pair) {
    box(s*11,.32,-1,15,.2,25,lawn,'grass');
    box(s*12.67,1.03,16,11.83,1.56,.84,cream,'stone');
    box(s*17.82,1.18,0,.47,1.94,33,stoneColor,'stone');
    box(s*6.01,3.1,16,1.81,5.76,2.33,cream,'stone');
    box(s*6.01,6.17,16,2.06,.54,2.6,bronze,'metal');
    for(const x of [3.71,17.74]) k.at(x*s,0,-1,pi/2,()=>k.rail(0,.35,0,24,1.92));
    for(const z of [-13,11]) k.rail(s*10.67,.35,z,14,1.9);
    k.tree(s*13,.39,-9,8.5);
    k.tree(s*16,.39,6,6);
    animal(k,s*10,5,s>0?0x80604a:0xb99360,1.27);
    if(near) animal(k,s*8,1,s>0?0x9a6d46:0xc9a266,.85);
    for(let i=0;i<4;i++) k.ball(s*(9+i*1.76),1,-3,2.47,1.53,2.16,greens[(i+2)%5]);
    for(const x of [3.26,4.52]) box(s*x,2.47,16,.22,4.56,.58,steel,'metal');
    box(s*3.23,2.41,16,3.91,4.37,.3,steel,'blind');
    treeBed(k,s*14,-16.22,5.48);
  }
  box(0,1.23,-16,35.88,2,.56,cream,'stone');
  box(0,3,-11,8.78,5.69,6.38,wood,'wood');
  vault(k,0,5.74,-11,9.38,3.32,7.24,0xbd8055,'tile',wood);
  k.win(0,2.32,-7.76,4.13,3.92,wood,steel,4);
  entrance(k,16,2.5,2.9,bronze);
  const at=(j:number):Point=>[6*Math.cos(pi*j/12),5.41+4.4*Math.sin(pi*j/12),16];
  for(let i=0;i<12;i++) k.beam(...at(i),...at(i+1),1.24,cream,'stone');
  box(0,7.46,16.11,9,2.72,.71,wood,'wood');
  if(near) {
    const sign=k.mirrored?-1:1;
    for(const y of [6.64,8.28]) box(-2.48*sign,y,16.54,1.55,.24,.21,amber,'lit');
    k.beam(-3.2*sign,6.63,16.54,-1.8*sign,8.23,16.54,.23,amber,'lit');
    for(const x of [0,2.44*sign]) for(let i=0;i<8;i++) {
      const p=(j:number):Point=>[x+.76*Math.sin(pi*j/4),7.46+.88*Math.cos(pi*j/4),16.54];
      k.beam(...p(i),...p(i+1),.23,amber,'lit');
    }
  }
}
const stoneColor=0xb6a584;
