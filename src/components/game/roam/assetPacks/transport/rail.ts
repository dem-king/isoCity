import {trackCenter} from '../../../rollingStock';
import { parcels } from '@/games/isocity/types/sports';
import type { Builder } from '../../realisticAssets/geometry';
import {
  type K, asphalt, beacon, blue, brass, cream, curb, each, fence, flight, glass, gold, ink,
  iron, lamp, pi, red, seat, sides, sliders, strip, teak, vault, white, zinc,
} from './parts';

// The train pose is displaced 1.90 metres from the centre of each through corridor.
// Both lanes remain clear up to the underside of the roof, including at the portals.
function track(k: K, z: number, y: number, length: number, raised=false) {
  k.box(0,y-.095,z,length,.19,6.91,raised?0x777e84:0x736d63,'concrete');
  if (k.near) each(Math.round(length/1.12),(_,t)=>{
    k.box((t-.5)*(length-.47),y+.034,z,.31,.069,6.43,raised?curb:teak,raised?'concrete':'wood');
  });
  for (const lane of sides) for(const offset of sides) {
    k.box(0,y+.105,z+lane*trackCenter+offset*.7525,length,.131,.07,zinc,'metal');
  }
}

function platform(k: K, z: number, y: number, w: number, depth: number, edge: number) {
  k.box(0,y-.337,z,w,.674,depth,curb,'pave');
  const end = z+edge*(depth/2-.23);
  strip(k,0,y+.012,end,w-.22,.34,gold);
  if(k.near) strip(k,0,y+.012,end-edge*.46,w-.22,.084);
}

function dial(k: K, x: number, y: number, z: number) {
  k.at(x,y,z,0,()=>{
    k.box(0,0,0,2.77,2.77,.27,iron,'metal',0,0,pi/4);
    k.box(0,0,.14,2.09,2.09,.17,cream,'lit');
    k.beam(0,0,.25,-.61,.34,.25,.109,ink);
    k.beam(0,0,.252,.38,.72,.252,.085,ink);
    if(k.near) each(12,(i)=>{
      const a=i*pi/6;
      k.box(.9*Math.sin(a),.9*Math.cos(a),.24,.058,.17,.07,brass,'metal',0,0,-a);
    });
  });
}

// Station atlas 0/0: stone entrance piers, a glazed lunette and a steel train shed.
export const station:Builder = k=>{
  const span=parcels.rail_station*20;
  extensions(k,span,false);
  const limestone=0xcfb992, light=0xe7d8b8, slate=0x516578;
  for(const s of sides) {
    track(k,s*10,.025,span);
    platform(k,s*16.71,.64,span-.4,6.3,-s);
    platform(k,s*3.21,.64,span-.4,6.41,s);
    k.at(0,0,s*17.3,s>0?0:pi,()=>{
      for(const a of sides) {
        const x=a*12.23;
        k.box(x,5.71,0,7.36,10.14,4.35,limestone,'stone');
        if(k.near) k.box(x,1.14,0,7.61,1.01,4.61,light,'stone');
        if(k.near) k.box(x,10.68,0,7.71,.56,4.62,light,'stone');
        k.box(x,11.19,0,7.43,.47,4.41,slate,'slate');
        k.win(x,5.82,2.18,4.7,6.55,iron,glass,3);
        if(k.near) k.box(x,5.1,2.36,5.08,.32,.3,light,'stone');
        k.box(a*5.2,3.54,.75,6.12,5.81,.31,glass,'curtain');
        k.box(a*8.46,6.35,.76,.9,11.47,1.79,light,'stone');
        if(k.near) {
          for(const j of sides) {
            k.box(x+j*3,5.96,2.24,.46,8.85,.4,light,'stone');
            k.box(x+j*3,9.85,2.24,.78,.64,.65,light,'stone');
          }
          k.at(a*15.92,0,0,a*pi/2,()=>k.win(0,6.14,0,2.17,5.22,iron,glass,2));
          k.box(a*5.3,1.05,1,6.03,.82,.39,limestone,'stone');
          for(const j of [3.91,6.08]) k.box(a*j,3.56,1,.21,5.85,.32,light,'stone');
        }
      }
      sliders(k,0,.64,.75,4.17,3.92);
      k.box(0,5.53,.75,4.35,1.59,.34,glass,'curtain');
      k.box(0,6.66,.77,17.4,.55,1.24,light,'stone');
      k.box(0,9.12,.8,16.18,4.42,.3,glass,'curtain');
      const n=k.near?14:4;
      // Radial glazing set within a segmented archivolt.
      for(let i=0;i<n;i++) {
        const a=i*pi/n, b=(i+1)*pi/n;
        const x=8.42*Math.cos(a), y=11.26+5.42*Math.sin(a);
        const u=8.42*Math.cos(b), v=11.26+5.42*Math.sin(b);
        k.face([[0,11.26,.94],[x,y,.94],[u,v,.94]],glass,'glass');
        k.face([[0,11.26,.66],[u,v,.66],[x,y,.66]],glass,'glass');
        k.beam(x,y,1,u,v,1,1.01,limestone,'stone');
        if(k.near) k.beam(0,11.24,1,x,y,1,.114,zinc,'metal');
      }
      k.box(0,11.28,1.13,16.93,.36,.46,light,'stone');
      if(k.near) each(9,(_,t)=>k.box((t-.5)*15.9,9,1.08,.11,4.23,.22,iron,'metal'));
      dial(k,0,9.63,1.57);
    });
  }
  k.at(0,0,0,pi/2,()=>vault(k,0,11.25,0,36.11,17,5.52,0x446b80,iron,10));
  for (const s of sides) {
    // Close the haunches between the barrel and the flat side roofs.
    k.box(s*8.55,11.18,0,.49,.5,35.87,slate,'metal');
    k.box(s*12.36,10.82,0,8.29,.49,31.12,slate,'slate');
    k.box(s*16.4,9.42,0,.51,2.69,31.31,limestone,'stone');
    if(k.near) k.box(s*16.49,8.12,0,.69,.43,31.27,light,'stone');
    if(k.near) k.box(s*8.21,10.32,0,.52,1.86,31.15,limestone,'stone');
    for(const z of [-14.45,0,14.45]) {
      k.box(s*16.21,4.87,z,1.13,8.68,1.26,limestone,'stone');
      if(k.near) k.box(s*16.21,1.37,z,1.62,1.47,1.74,light,'stone');
      if(k.near) {
        k.box(s*16.21,7.45,z,1.63,.88,1.76,light,'stone');
        k.box(s*8.38,10.08,z,16.53,.45,.32,iron,'metal');
        k.box(s*8.27,9.74,z,12,.14,.18,lamp,'lit');
      }
    }
    if(k.near) {
      each(10,(_,t)=>k.box(s*16.65,9.39,(t-.5)*29,.092,1.58,2.11,glass,'glass'));
      for(const x of [-10,-5,5,10]) seat(k,x,.64,s*2.6,3.6,s>0?0:pi);
    }
  }
};

function concourse(k: K, z:number, line:number, wide:boolean) {
  const d=wide?11.2:5.48, roof=5.81;
  vault(k,0,roof,z,35.9,d,wide?3.9:1.55,0x728da0,iron,wide?9:7);
  for(const s of sides) {
    const row=z+(wide?s*4.68:0);
    if(!wide && s===-1) continue;
    for(const x of k.near?[-16,-8,0,8,16]:[-15,0,15]) {
      k.box(x,3.3,row,.26,5.07,.26,iron,'metal');
      if(k.near) {
        k.box(x,1.13,row,.5,.75,.5,zinc,'metal');
        for(const a of sides) k.beam(x,4.17,row,x+a*1.36,5.68,row,.146,zinc,'metal');
      }
    }
    k.box(0,5.64,row,35.73,.34,.29,iron,'metal');
    k.box(0,5.42,row,31.6,.12,.128,lamp,'lit');
    if(k.near) for(const x of [-12,12]) seat(k,x,.77,row+(wide?-s*.76:.79),4,wide? (s>0?pi:0):0);
  }
  k.box(0,5.68,z+d/2+.19,10.2,1.16,.19,line,'metal');
  if (k.near) for (const s of sides) {
    k.box(0,5.57,z+s*d/2,33.25,.126,.38,lamp,'lit');
    k.box(s*5.16,5.68,z+d/2+.18,.18,1.19,.24,iron,'metal');
  }
  if(k.near) each(7,(i,t)=>k.box((t-.5)*8,5.68,z+d/2+.301,i%2 ? .62 : .87,.13,.07,white,'lit'));
}

export const grandTerminal:Builder = k=>{
  const span=parcels.grand_rail_terminal*20;
  extensions(k,span,true);
  for(const s of sides) {
    track(k,s*10,.03,span);
    platform(k,s*16.74,.77,span-.07,6.36,-s);
    platform(k,s*3.21,.77,span-.07,6.41,s);
    concourse(k,s*16.28,s===1?red:blue,false);
    for(const x of [-18.8,18.8]) {
      beacon(k,x,.77,s*18.63,4.83,s>0?pi:0);
      if(k.near) k.box(x,1.47,s*15.74,.91,1.44,.69,zinc,'metal');
    }
    if(k.near) for (const x of [-11.87,11.87]) {
      k.box(x,2.23,s*17.61,1.14,2.92,.8,iron,'metal');
      k.box(x,2.64,s*18.03,.93,1.18,.096,0x608bb9,'lit');
      k.box(x,1.93,s*18.09,.77,.13,.29,cream);
    }
  }
  concourse(k,0,red,true);
  if(k.near) for(const s of sides) {
    k.box(s*8,2.87,0,3.4,4.21,4.71,glass,'curtain');
    k.box(s*8,5.03,0,3.7,.3,5.1,zinc,'metal');
    k.box(s*8,1.02,0,3.62,.49,5,curb,'stone');
  }
};

export const RAIL_LEVEL = .36;
export const PLATFORM_TOP = 7.94;
export function elevated(express:boolean,span=false):Builder {
  return k=>{
    const line=express?0xbf3337:blue, y=RAIL_LEVEL*20;
    k.box(0,y-.5,0,20,.96,13.55,0x949fa7,'concrete');
    track(k,0,y,20,true);
    for(const s of sides) {
      platform(k,s*5.16,PLATFORM_TOP,19.86,3.2,-s);
      k.box(0,6.58,s*6.79,19.96,.79,.27,line,'metal');
      k.box(0,7.09,s*6.79,19.96,.18,.29,white,'metal');
      k.box(s*8.21,5.99,0,1.03,.61,span?13.52:18.43,curb,'concrete');
      // Outside supports and stairs leave the central span unobstructed.
      if(!span) for(const x of [-8.28,8.28]) {
        k.box(x,2.91,s*8.6,1.05,5.82,1.07,0x8c999c,'concrete');
        k.box(x,5.48,s*8.6,1.37,.59,1.42,curb,'concrete');
      }
      k.at(0,0,0,s===1?0:pi,()=>{
        if(!span) {
          k.box(-8.14,7.02,8.26,3.64,1.84,2.87,curb,'pave');
          flight(k,-6.32,0,8.33,2.79,13.32,PLATFORM_TOP,36,pi/2);
          fence(k,-8.13,PLATFORM_TOP,9.66,3.53,1.16,iron);
        } else {
          // Street-level lift landing in the corner, clear of either crossing axis.
          for(const j of sides) {
            k.box(-8.12+j*1.59,5.4,8.36,.17,10.8,2.88,glass,'glass');
            for(const z of [7.03,9.69]) k.box(-8.12+j*1.59,5.42,z,.21,10.84,.21,iron,'metal');
          }
          k.box(-8.12,10.99,8.36,3.58,.33,3.17,line,'metal');
          k.box(-8.12,10.72,8.36,2.64,.18,.16,lamp,'lit');
          k.box(-8.12,.08,8.37,3.19,.16,2.94,curb,'pave');
        }
        fence(k,1.6,PLATFORM_TOP,6.66,16.1,1.14,iron);
        for(const x of [-8,0,8]) {
          k.box(x,10.16,5.95,.22,4.62,.22,iron,'metal');
          if(k.near) {
            k.beam(x,10.84,5.95,x,express?14.53:13.05,4.24,.14,zinc,'metal');
            k.box(x,8.27,5.95,.39,.66,.41,zinc,'metal');
          }
        }
        k.box(0,12.34,5.95,19.32,.32,.25,iron,'metal');
        k.box(0,12.1,5.95,18.8,.15,.15,lamp,'lit');
        k.box(0,11.51,6.17,4.75,1.45,.16,line,'metal');
        if(k.near) {
          seat(k,4,PLATFORM_TOP,5.71,3.27,pi);
          k.box(0,11.3,6.265,3.23,.16,.05,white,'lit');
        }
      });
    }
    if(express) vault(k,0,12.46,0,19.5,13.43,3.23,0x5591a9,zinc,6);
    else for(const s of sides) {
      k.box(0,13.27,s*3.35,19.34,.32,6.91,0x728da6,'metal',0,s*.223);
      k.box(0,12.48,s*6.67,19.42,.36,.24,line,'metal');
      if(k.near) each(8,(_,t)=>k.box((t-.5)*19.06,13.44,s*3.35,.094,.1,6.9,zinc,'metal',0,s*.223));
    }
    if(k.near) k.box(0,6.21,0,19.88,.21,1.4,asphalt,'metal');
  };
}

function extensions(k:K,length:number,express:boolean) {
  const d=length/2-20, count=d/10;
  for(const side of sides) for(const z of [-17,0,17]) {
    const x=side*(20+d/2);
    k.box(x,5.86,z,d,.32,5.5,express?0xd4e1e4:0x537381,'metal');
    k.box(x,5.6,z+1.6,d,.09,.16,lamp,'lit');
    for(let i=0;i<count;i++){
      const u=side*(25+10*i);
      k.box(u,3.16,z,.3,5.1,.3,iron,'metal');
      if(!k.near) continue;
      k.box(u,5.42,z,.21,.24,5.37,iron,'metal');
      k.box(u,4.62,z+1.38,.17,.89,1.65,blue,'metal');
      if(i%2===0) seat(k,u+side*3,express?.77:.64,z,3,z>0?pi:0);
    }
  }
}
