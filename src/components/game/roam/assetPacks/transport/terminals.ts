import { airfield, terminalZ } from './airfield';
import { scaledPart } from '../../modelScale';
import type { Builder } from '../../realisticAssets/geometry';
import {
  type K, asphalt, beacon, blue, brass, cream, curb, each, glass, gold, ground, ink,
  iron, lamp, oak, pi, red, seat, sea, sides, sliders, strip, white, zinc,
} from './parts';

function busMark(k:K,x:number,y:number,z:number) {
  k.box(x,y,z,1.46,1.46,.17,blue,'metal');
  k.box(x,y,z+.1,.87,.82,.055,white,'lit');
  if(!k.near) return;
  k.box(x,y+.105,z+.135,.71,.37,.025,blue);
  for(const s of sides) {
    k.box(x+s*.29,y-.25,z+.137,.117,.106,.02,blue);
    k.box(x+s*.28,y-.46,z+.1,.14,.12,.04,white);
  }
}

export const stop:Builder = k=>{
  ground(k,1,0xc3cacc);
  // +Z is the kerb. Leave a continuous 3.7-unit waiting strip.
  k.box(0,.182,9.54,19.84,.064,.61,cream,'concrete');
  each(k.near?16:6,(_,t)=>strip(k,(t-.5)*16,.17,8.8,k.near ? .79 : 2,.58,gold));
  k.at(0,.07,2.52,0,()=>{
    const frame=scaledPart(k,.58);
    for (const x of [-5,5]) for(const z of [-.24,4.2]) {
      frame.box(x,2.4,z,.15,4.5,.15,iron,'metal');
      if(frame.near) frame.box(x,.45,z,.27,.58,.27,zinc,'metal');
    }
    frame.box(0,2.13,-.25,10,3.54,.085,0x7094a1,'glass');
    frame.box(-5,2.13,1.96,.09,3.52,4.3,0x628b99,'glass');
    frame.box(0,4.66,2.04,11.44,.32,5.86,white,'metal',0,-.021);
    frame.box(0,4.71,2.05,.42,.34,5.9,blue,'metal',0,-.021);
    frame.box(0,4.34,4.54,11,.16,.22,lamp,'lit');
    if(!frame.near) return;
    for(const x of [-2.5,0,2.5]) frame.box(x,2.29,-.185,.08,4.28,.098,zinc,'metal');
    frame.box(0,2.14,-.153,10,.094,.035,white);
    frame.box(3.57,2.33,-.07,1.86,2.32,.19,iron);
    frame.box(3.57,2.33,.034,1.65,2.08,.045,cream);
    for (const [j,c] of [blue,red,sea].entries()) {
      frame.box(3.57,3.08-j*.38,.071,1.34,.066,.025,c);
      each(4,(_,t)=>frame.box(3.08+t*.96,3.1-j*.38,.09,.078,.134,.033,c));
    }
  });
  seat(k,-.44,.16,3.3,3.54);
  k.box(6.6,1.39,6,.078,2.47,.078,iron,'metal');
  k.at(6.6,2.63,6,0,()=>busMark(scaledPart(k,.52),0,0,0));
  if(!k.near) return;
  k.box(6.6,1.56,6,.56,.56,.1,white);
  for(const y of [1.44,1.56,1.68]) k.box(6.56,y,6.06,.36,.033,.02,ink);
  k.drum(6.6,.24,6,.31,.16,zinc,'metal');
};

export const busTerminal:Builder = k=>{
  ground(k,2,asphalt,'concrete',.1);
  const front=-3, back=-17.5, w=34;
  // Three open through-height dispatch bays with the passenger lobby on the right.
  k.box(0,3.95,back,w,7.7,.45,0xc8c8be,'concrete');
  for(const x of [-16.75,4.4,16.75]) k.box(x,3.94,-10.25,.5,7.68,14.5,cream,'concrete');
  k.box(0,7.97,-10.25,34.8,.54,15.38,white,'metal');
  k.box(0,8.28,-10.25,34,.13,14.67,0x9d9f9e,'concrete');
  for(const s of sides) {
    k.box(s*17.17,8.43,-10.25,.32,.5,15.21,cream,'metal');
    k.box(0,8.43,-10.25+s*7.44,34.3,.5,.32,cream,'metal');
    k.box(0,6.71,-10.25+s*7.29,34.4,1.21,.38,blue,'metal');
    k.box(s*17.04,6.71,-10.25,.38,1.21,14.41,blue,'metal');
    if(k.near) {
      k.at(s*17,0,-10.25,s*pi/2,()=>k.win(0,3.57,0,10.92,1.76,iron,glass,7));
      k.at(s*8.15,0,-17.74,pi,()=>k.win(0,4.16,0,13.55,1.86,iron,glass,7));
    }
  }
  for(const x of [-16.75,-9.7,-2.65,4.4]) {
    k.box(x,3.13,front,.59,6.08,.74,curb,'concrete');
    k.box(x,.84,front,.64,1.46,.81,ink,'metal');
    if(k.near) k.box(x,1.35,front,.65,.31,.825,gold);
    strip(k,x,.118,5.5,.127,16);
  }
  for(const x of [-13.225,-6.175,.875]) {
    k.box(x,5.56,front,6.49,1.19,.42,0x808c93,'blind');
    k.box(x,5.03,front+.23,6.48,.16,.17,iron,'metal');
    k.box(x,4.82,front,4,.09,.1,lamp,'lit');
    strip(k,x,.117,-14,5.77,.16,gold);
    if(k.near) {
      k.box(x,7.61,-10,5,.21,.53,lamp,'lit');
      for(const s of sides) {
        k.box(x+s*2.85,.75,-2,.21,1.34,.21,gold,'metal');
        strip(k,x+s*.395,.121,11,.24,1.45,cream,-s*.64);
      }
      strip(k,x,.119,9.54,.26,2.11);
      k.box(x,6.72,-2.72,1.95,.65,.15,ink);
      for(const [i,c] of [gold,white,white].entries()) k.box(x-.53+i*.5,6.72,-2.63,.32,.094,.05,c,'lit');
    }
  }
  k.box(10.47,.17,-8.5,11.95,.14,18,curb,'pave');
  for(const x of [6.61,14.39]) k.box(x,3.19,-3,4.16,5.9,.26,glass,'curtain');
  sliders(k,10.5,.24,-3,3.5,3.24);
  k.box(10.5,4.91,-3,3.8,2.4,.28,glass,'curtain');
  k.box(10.5,4.08,-1.62,13.61,.26,4.36,blue,'metal');
  for (const x of [5.08,15.89]) k.box(x,2.11,.15,.23,3.79,.24,white,'metal');
  busMark(k,10.5,5.39,-2.67);
  seat(k,14.26,.24,-1.73);
  for(const x of [-12,8.5,12]) k.hvac(x,8.35,-10.25,1.28);
  for(const x of [-18.71,18.71]) beacon(k,x,.1,14.6,6.1,pi);
  if(k.near) {
    each(11,(_,t)=>strip(k,10.5,.125,1.5+t*14,.55,.88,gold));
    each(8,(_,t)=>strip(k,10.5,.12,16+t*3.1,5,.22));
    k.box(10.68,1.04,-9.14,8,1.6,1.2,oak,'wood');
    k.box(10.68,1.89,-9.14,8.4,.14,1.53,cream,'stone');
  }
};

export const subway:Builder = k=>{
  const green=0x205249, patina=0x327968;
  ground(k,1,0xb7b4a9);
  // A raised curb keeps the top risers visible even with an uncut city terrain.
  for(const s of sides) {
    k.box(s*6.86,1,-1,6.12,1.68,13,curb,'stone');
    k.at(s*3.89,1.84,-1,0,()=>{
      k.box(0,.32,0,.37,.64,12.95,green,'metal');
      k.box(0,1.65,0,.25,.19,12.95,green,'metal');
      k.box(0,1.783,0,.19,.09,13,brass,'metal');
      each(k.near?27:6,(_,t)=>k.box(0,1.13,(t-.5)*12.64,.083,1.14,.083,green,'metal'));
    });
    k.beam(s*3.49,1.15,-3.56,s*3.49,2.86,5.36,.12,brass,'metal');
    for(const z of [-7.38,5.4]) {
      const x=s*3.89;
      k.box(x,3.69,z,.27,4.76,.27,green,'metal');
      if(k.near) k.drum(x,2.3,z,.57,1.16,green,'metal',.37,8);
      if(k.near) k.drum(x,5.77,z,.33,.32,brass,'metal',.69,8);
      k.ball(x,6.35,z,1.13,1.15,1.13,0x69daaa,'lit');
      if(k.near) k.drum(x,6.89,z,.62,.22,green,'metal',.08,8);
    }
  }
  k.box(0,1,-8.71,19.84,1.68,2.42,curb,'stone');
  k.box(0,1.94,-7.4,7.74,3.11,.33,green,'metal');
  k.box(0,1.92,-7.17,7.22,3.19,.26,ink);
  k.box(0,3.51,-7.01,7.21,.15,.16,patina);
  k.box(0,.21,-2.41,7.51,.1,9.84,0x242e34);
  each(9,(i)=>{
    const top=.36+i*.185, z=-1.24+i*.747;
    k.box(0,(top+.17)/2,z,7.54,top-.17,.75,0x6d787c,'concrete');
    if(k.near) strip(k,0,top+.011,z-.29,7.38,.096,curb);
  });
  each(7,(i)=>{
    const h=(i+1)*.24;
    k.box(0,.16+h/2,9.43-i*.61,19.84,h,.61,curb,'stone');
  });
  k.box(0,1,5.36,19.81,1.68,.7,curb,'stone');
  strip(k,0,1.857,5.45,7.32,.53,gold);
  if(k.near) {
    for(const s of sides) {
      k.box(1.02*s,2.31,-7,.21,1.51,.19,white,'lit');
      k.beam(1.02*s,3.04,-7,0,2.05,-7,.18,white,'lit');
      k.box(2.61*s,2.22,-7,.14,1.62,.12,gold,'lit');
      for(const j of sides) k.beam(2.61*s,1.48,-7,2.61*s+j*.44,2.02,-7,.12,gold,'lit');
    }
    for (const s of sides) k.box(s*3.65,1.32,-1,.21,1.42,12.59,green,'metal');
    for(const s of sides) {
      const x=s*3.89;
      k.box(x,4.93,5.4,.49,.16,.49,brass,'metal');
      k.box(x,4.38,5.4,.39,.83,.39,patina,'metal');
    }
  }
};

export const airport:Builder = k=>{
  airfield(k);
  k.at(0,0,terminalZ,0,()=>{
    k.box(0,.115,-4,77.7,.113,56.5,0xa9a8a0,'concrete');
    // Passenger lobby and projecting check-in canopy
    k.box(0,4.53,-23,57,8.73,.63,glass,'curtain');
    k.box(0,8.96,-13.6,58.4,.49,20.87,white,'metal');
    k.box(0,9.24,-13.6,57.4,.14,19.73,curb,'concrete');
    for(const s of sides) {
      k.box(s*28.18,4.49,-13.5,.65,8.67,19.5,glass,'curtain');
      k.box(s*15.37,4.47,-4,26.27,8.58,.44,0x356687,'curtain');
      k.box(0,4.79,-13.5+s*9.63,57.58,.41,.69,cream,'metal');
      k.box(0,8.38,-13.5+s*9.65,57.69,.75,.6,white,'metal');
      k.box(s*27.89,4.45,-13.5,1.18,8.61,20.1,cream,'concrete');
      k.box(s*12,9.66,-13.7,6.5,.87,5,glass,'glass');
      if(k.near) {
        each(4,(_,t)=>k.box(s*12,10.1,-15.99+t*4.59,6.64,.14,.104,zinc,'metal'));
        each(11,(i,t)=>{
          const positions=i===5 && s>0 ? [-2.4,2.4] : [(t-.5)*53.6];
          for(const x of positions) k.box(x,4.46,-13.5+s*9.78,.24,8.64,.43,white,'metal');
        });
      }
    }
    sliders(k,0,.26,-4,4.37,3.72);
    k.box(0,6.45,-4,4.51,4.39,.42,glass,'curtain');
    k.box(0,.209,-7.3,24,.102,29.9,cream,'pave');
    k.box(0,4.54,.63,21,.45,10.06,cream,'metal');
    k.box(0,4.54,5.68,21.04,.55,.32,blue,'metal');
    for(const x of [-9,-4,4,9]) {
      k.box(x,2.29,4.8,.38,4.36,.38,iron,'metal');
      k.box(x,4.27,1,.24,.14,6.72,lamp,'lit');
    }
    // Keep the entire check-in queue clear from the entrance through z=-15.
    if(k.near) {
      for(const s of sides) {
        seat(k,s*9.39,.26,-10.52,6.12,-s*pi/2);
        for(const z of [-8,-14,-19.5]) k.box(s*5,8.52,z,7.77,.16,.28,lamp,'lit');
      }
      for(const x of [-6.4,-3.2,0,3.2,6.4]) {
        k.box(x, .745,-17.35,2.95,.97,1.39,blue,'metal');
        k.box(x,1.28,-17.35,3.16,.10,1.64,cream,'stone');
        k.box(x,1.06,-16.63,2.84,.086,.057,white);
        k.box(x,1.51,-17.36,.073,.36,.073,iron,'metal');
        k.box(x,1.82,-17.34,.66,.42,.09,iron);
        k.box(x,1.82,-17.29,.6,.35,.027,0x5698b2,'lit');
        k.box(x,5.62,-17.29,2.98,1.61,.14,ink);
        for(const j of [-1,0,1]) {
          k.box(x-.34,5.65+j*.37,-17.21,1.63,.085,.043,white,'lit');
          k.box(x+.96,5.65+j*.37,-17.21,.51,.094,.043,j===1?gold:0x60dcbd,'lit');
        }
      }
      for(const s of sides) k.box(s*7.33,7.36,-17.29,.072,2.4,.072,zinc,'metal');
      for(let i=0;i<6;i++) strip(k,0,.266,-6.12-i*1.65,.17,.97,gold);
    }
    // Glazed boarding bridge with bellows, a service undercarriage and a gate kiosk.
    k.at(k.mirrored?19:-19,0,-4,0,()=>{
      k.box(0,4.6,4.58,4.17,2.84,9.4,zinc,'metal');
      if(k.near) k.box(0,4.67,4.58,4.27,1.58,8.93,glass,'curtain');
      k.box(0,4.63,9.39,4.41,3.01,2.19,iron,'blind');
      k.box(0,4.63,10.48,3.47,2.47,.16,glass,'glass');
      k.box(0,4.18,7.67,4.65,.18,3.08,blue,'metal');
      for(const s of sides) {
        k.box(s*1.44,1.84,7.28,.46,3.32,.53,iron,'metal');
        if(k.near) {
          k.box(s*1.42,.62,7.28,.72,.93,1.81,ink);
          each(6,(_,t)=>k.box(s*2.15,4.62,.54+t*7.58,.11,2.87,.15,white,'metal'));
          k.box(s*1.56,5.97,10.49,.21,.21,.23,red,'lit');
        }
      }
      k.box(0,2.98,7.23,4.12,.25,1.04,iron,'metal');
    });
    if(k.near) {
      // Tall floodlights on the two service aprons, outside the approach corridor.
      for(const s of sides) k.at(s*36.82,0,-6,0,()=>{
        k.drum(0,5.52,0,.46,10.92,zinc,'metal',.24,8);
        k.box(0,10.98,0,4.12,.24,.25,iron,'metal');
        for(const x of [-1.6,-.52,.52,1.6]) k.box(x,11.31,0,.91,.68,.43,lamp,'lit',0,.47);
      });
      k.box(0,8.42,-3.25,8.56,.86,.27,blue,'metal');
      for(const s of sides) {
        k.box(s*2.85,8.42,-3.091,1.89,.16,.06,white,'lit');
        k.beam(s*.12,8.19,-3.08,s*1.58,8.68,-3.08,.14,white,'lit');
      }
      each(11,(_,t)=>strip(k,0,.2,8.91+t*5.61,4.83,.24));
    }
    // Airport hotel roof is also the helicopter landing platform.
    k.at(k.mirrored?-18:18,0,0,0,()=>{
      k.box(0,7,0,12.7,13.66,11.7,0x507088,'curtain');
      for(const h of [4,8.47,12.84]) k.box(0,h,0,13.23,.57,12.09,cream,'metal');
      k.box(0,13.86,0,13.4,.6,12.5,white,'metal');
      k.drum(0,14.22,0,10,.15,asphalt,'concrete',10,24);
      for(const s of sides) strip(k,s*1.34,14.318,0,.61,5);
      strip(k,0,14.317,0,2.69,.59);
      if(k.near) each(24,(i)=>{
        const a=i*pi/12;
        strip(k,4.37*Math.sin(a),14.32,4.37*Math.cos(a),1.18,.19,gold,a);
      });
    });
    const controlX=k.mirrored?31:-31;
    k.at(controlX,0,-19.5,0,()=>{
      k.box(0,11.72,0,5.25,23.1,5.25,cream,'concrete');
      k.box(0,13.29,2.66,1.24,19.12,.18,glass,'curtain');
      k.drum(0,23.5,0,5.7,2.51,blue,'metal',9.4,8);
      k.drum(0,24.89,0,10.26,.51,white,'metal',10.26,8);
      k.drum(0,26.77,0,7.84,3.3,glass,'glass',9.55,8);
      k.drum(0,28.59,0,10.2,.46,white,'metal',10.2,8);
      k.box(0,30.96,0,.16,4.47,.16,iron);
      k.box(0,33.2,0,.32,.25,.32,red,'lit');
      if(k.near) {
        each(8,(i)=>{
          const a=i*pi/4;
          k.beam(3.92*Math.sin(a),25.1,3.92*Math.cos(a),4.78*Math.sin(a),28.4,4.78*Math.cos(a),.18,iron,'metal');
        });
        k.box(0,31.12,0,4.6,.62,.31,zinc,'metal',.6);
        k.hvac(2,28.79,0,.86);
      }
    });
    // Apron and service access are free of permanently parked actors.
    for(const s of sides) {
      for(const z of [8.64,14.82]) strip(k,s*19,.184,z,37.85,.16);
      each(5,(_,t)=>strip(k,s*(8+t*26),.183,18.56,.127,6.28,white,s*.28));
      if(k.near) {
        for(const x of [4,8]) k.hvac(s*x,9.32,-20,1.46);
        for(const x of [6,12,24,34]) beacon(k,s*x,.174,-30,6.84);
        each(4,(_,t)=>strip(k,s*(5+t*28),.186,11.67,4.4,.17,gold));
      }
    }
  });
};
