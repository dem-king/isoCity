import type { Builder } from '../../realisticAssets/geometry';
import {
  type K, beacon, brass, each, fence, flight, ink, iron, oak, pi, ring, seat, sides,
  teak, white, zinc,
} from './parts';
import { INLET, WATER, inlet, yacht } from './boats';

function pile(k:K,x:number,y:number,z:number,water:number,rope=true) {
  const d=.54;
  if(!k.near) {
    k.box(x,(y+water)/2,z,d,y-water+2.6,d,teak,'wood');
    return;
  }
  k.drum(x,(y+water)/2,z,d,y-water+2.6,teak,'wood',d,8);
  k.drum(x,y+1.31,z,.58,.13,oak,'wood',.58,8);
  if(rope) for(const dy of [.74,.87,1]) k.drum(x,y+dy,z,.67,.113,0xc8ad7b,'plain',.67,8);
}

export function decking(k:K,x:number,y:number,z:number,w:number,d:number,weathered=false) {
  const plank=weathered?0x8c7c6c:oak;
  k.box(x,y-.22,z,w,.44,d,plank,'wood');
  if(!k.near) return;
  for(const s of sides) {
    k.box(x+s*(w/2-.38),y-.533,z,.33,.31,d,teak,'wood');
    k.box(x,y-.27,z+s*(d/2-.02),w,.32,.11,teak,'wood');
  }
  each(Math.ceil(d/1.53),(_,t)=>k.box(x,y-.035,z+(d-.32)*(t-.5),w-.06,.082,.046,teak,'wood'));
}

function rings(k:K,x:number,y:number,z:number,yaw:number) {
  k.at(x,y,z,yaw,()=>{
    ring(k,0,0,0,.81,.234,ink,k.near?12:7);
    if(k.near) {
      k.beam(0,.82,-.36,0,.65,.14,.131,0xc1ac82);
      k.box(0,.73,.11,.14,.41,.13,0xc1ac82);
    }
  });
}

export const floating:Builder = k=>{
  inlet(k);
  k.box(0,.39,0,11.86,.89,12.51,iron,'metal');
  decking(k,0,1.05,0,12.52,13.07);
  k.box(0,.52,8.05,3.54,.21,3.82,oak,'wood',0,.227);
  for(const s of sides) k.beam(s*1.67,1.99,6.21,s*1.67,1.22,9.83,.083,iron,'metal');
  for(const s of sides) for(const j of sides) {
    rings(k,s*6.46,.75,j*3,s*pi/2);
    rings(k,s*3,.75,j*6.75,j===1?0:pi);
    pile(k,s*5.87,1.05,j*6.04,INLET);
  }
  if(k.near) for(const s of sides) {
    k.at(s*3.67,1.16,-4.18,0,()=>{
      for(let j=0;j<3;j++) each(10,(i)=>{
        const a=i*pi/5, b=a+pi/5,r=1.16-j*.185;
        k.beam(Math.sin(a)*r,0,Math.cos(a)*r,Math.sin(b)*r,0,Math.cos(b)*r,.154,0xd1b684);
      });
    });
  }
};

export const pier:Builder = k=>{
  inlet(k);
  decking(k,0,.89,1.39,8.48,17.13);
  for(const s of sides) {
    for(const z of [-6.83,1.44,9.33]) pile(k,s*4.07,.89,z,INLET);
    if(k.near) {
      k.beam(s*4.33,1.71,1.44,s*4.39,.16,2.4,.08,0xd2be91);
      k.beam(s*4.39,.16,2.4,s*4.39,.16,3.54,.08,0xd2be91);
      k.beam(s*4.39,.16,3.54,s*4.31,1.85,9.33,.08,0xd2be91);
    }
  }
};

export function mooring(sail:boolean):Builder {
  return k=>{
    inlet(k);
    decking(k,0,.72,8.06,15.46,3.76);
    decking(k,-5.82,.72,.28,3.81,11.77);
    for(const z of [-5.37,.64,6.32]) pile(k,-4.13,.72,z,INLET);
    pile(k,6.88,.72,6.49,INLET);
    k.at(.64,INLET,.11,pi,()=>yacht(k,sail));
    k.beam(-4.13,1.46,6.32,-.64,1.76,4.14,.065,0xbfa277);
    k.beam(-4.13,1.54,-5.37,.64,1.89,-4.91,.068,0xbfa277);
    if(k.near) for(const z of [-3.23,3.18]) rings(k,-3.69,.75,z,pi/2);
  };
}

export const marina:Builder = k=>{
  decking(k,0,.21,16.9,39.9,6.09);
  for(const x of [-17,0,17]) {
    decking(k,x,.21,-1.92,4.43,31.49);
    for(const z of k.near?[-17.15,-7,3,13.49]:[-17.15,13.49]) for(const s of sides) {
      pile(k,x+s*1.98,.21,z,WATER,false);
      if(k.near) k.drum(x+s*1.98,1.58,z,.64,.19,white,'metal',.56,8);
    }
    beacon(k,x,.21,-16.42,3.03);
  }
  // Two berths occupied, two left free on the water-facing side.
  for(const s of sides) {
    k.at(s*6.43,WATER,s*7.42,s>0?pi:0,()=>yacht(k,false));
    if(k.near) for(const j of sides) k.beam(s*2.03,1.32,s*7.42+j*5.02,s*5.45,.49,s*7.42+j*3.88,.067,0xcbb184);
  }
};

export const crossPier:Builder = k=>{
  decking(k,0,.24,-5.79,19.92,4.44);
  decking(k,0,.24,3.2,4.24,13.5);
  for(const s of sides) {
    for(const z of [-3.48,2.37,9.41]) pile(k,s*1.92,.24,z,WATER,false);
    for(const z of [-7.77,-3.86]) pile(k,s*9.41,.24,z,WATER,false);
    if(k.near) {
      rings(k,s*6.3,-.21,-8.25,pi);
      k.beam(s*1.96,-1.15,2.71,s*1.96,.14,6.44,.22,teak,'wood');
    }
  }
};

export const ruin:Builder = k=>{
  inlet(k);
  decking(k,0,.82,-6.97,19.8,5.12,true);
  decking(k,-6.66,.82,.39,6.48,9.57,true);
  // One intact strip of boards leads to the surviving western pier.
  k.box(-6.64,.77,7.53,3.46,.27,4.87,teak,'wood');
  if(k.near) each(7,(_,t)=>k.box(-6.64,.926,7.53+(t-.5)*4.19,3.47,.07,.63,oak,'wood'));
  for(const x of [-9.13,-3.65,3.42,9.24]) {
    for(const z of [-8.88,-4.63]) pile(k,x,.82,z,INLET,false);
    pile(k,x,x>0?-.63:.41,5,INLET,false);
  }
  for(const z of [-2.49,.18,2.84]) {
    k.box(6.39,.57,z,6.33,.34,1.68,0x897563,'wood',.11*z,.09);
  }
  each(6,(i,t)=>k.box(-9.24+t*5.3,.55,6.1+Math.cos(i)*.45,.76,.35,3.21,0x9f896e,'wood',i*.053,.29));
  k.box(7.5,.38,5.44,4.57,.29,1.05,0x8b7b63,'wood',.91);
  if(k.near) {
    fence(k,0,.82,-9.41,19.33,1.12,0x726857,0,true);
    beacon(k,-8.51,.82,-8.06,4.51);
    for(let i=0;i<5;i++) k.box(1.46*Math.cos(i*1.45),.23,i*1.64,.53,.21,2.71,0x907660,'wood',i*1.83);
  }
};

export function promenade(view:boolean):Builder {
  return k=>{
    k.box(0,.076,0,19.92,.152,19.92,0x728952,'grass');
    const y=view?1.69:1, z=view?-1.8:0, d=view?12.26:19.8;
    decking(k,0,y,z,14,d);
    for(const s of sides) {
      fence(k,s*6.77,y,z,d-.47,1.45,teak,pi/2,true,1.51);
      for(const j of sides) {
        pile(k,s*6.69,y+.36,z+j*(d/2-.38),.44,false);
        k.ball(s*8.15,.59,j*6.33,3.04,1.63,2.41,0x638439);
        if(k.near) k.ball(s*8.16,.41,j*4.45,2.17,1.17,2.43,0x829949);
      }
    }
    if(view) {
      fence(k,0,y,-7.72,13.6,1.45,teak,0,true,1.47);
      seat(k,0,y,-6.55,7.63);
      flight(k,0,.19,4.33,5.71,5.51,1.5,7,0,oak,true);
      for(const s of sides) fence(k,s*4.86,y,4.1,3.78,1.44,teak,0,true);
    } else {
      for(const s of sides) {
        k.box(0,.61,s*9.63,13.23,.25,.68,oak,'wood');
        if(k.near) k.box(s*6.75,2.54,0,.26,.33,.26,brass,'metal');
      }
    }
  };
}
