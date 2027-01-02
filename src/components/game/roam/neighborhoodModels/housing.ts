import type { Sculpt } from '../realisticAssets/kit';
import { cap, cream, design, gold, hedge, lamp, leaf, pad, pane, pi, sides, steel, stone } from './common';

function lobby(k: Sculpt, home: boolean) {
  const w = home ? 19.04 : 14.8, z = home ? 8.5 : 6, door = home ? 2.5 : 3.6;
  if (!k.open) {
    k.box(0,2.19,0,w,4.38,z*2,home ? steel : stone,'stone');
    const height = home ? 2.9 : 3.2;
    k.win(0,.28+height/2,z,door,height,gold,0x314859,home ? 2 : 4);
  }
  for(const s of sides) {
    k.win(s*w*.303,2.27,z+.04,w*.316,2.48,steel,pane,4);
    k.at(s*w/2,0,0,s*pi/2,()=>k.win(0,2.28,.03,z*1.62,2.64,steel,pane,6));
    k.at(0,0,-z,pi,()=>k.win(s*w*.25,2.27,.03,w*.4,2.59,steel,pane,4));
    k.box(s*(door/2+.3),2.1,z+.3,.36,4.2,.64,home ? gold : cream,'stone');
  }
  k.box(0,3.88,z+1,door+2,.26,2.35,steel,'metal');
  k.box(0,3.7,z+1.93,door+.7,.11,.14,lamp,'lit');
}

function apartments(k: Sculpt) {
  const { box, near } = k;
  pad(k,40,0xb7b3a5);
  box(0,.219,14.1,5.6,.12,11.38,cream,'stone');
  lobby(k,true);
  if (k.open) {
    for(const s of sides) {
      box(s*8.6,4.4,0,2.8,.32,17.64,cream,'concrete');
      box(0,4.4,s*8.18,14.4,.32,1.28,cream,'concrete');
    }
  } else box(0,4.4,0,20,.32,17.64,cream,'concrete');
  // Upper interior spans x ±7.22, z [-7.50, 7.16]. Keep the slab cut out for the lift.
  if (!k.open) box(0,10.84,-.17,14.44,12.8,14.66,pane,'curtain');
  for(const s of sides) {
    box(s*8.39,10.86,-.18,2.32,12.82,14.67,0xdee0d8,'plaster');
    box(s*2.7,2.13,10.05,.26,4.16,.27,steel,'metal');
    for(const z of [-14,13]) {
      box(s*14.64,.225,z,7.3,.14,9.5,0x849958,'grass');
      k.tree(s*15,.28,z,z<0 ? 7 : 5.4);
      hedge(k,s*13,z+3.46,8);
    }
    hedge(k,7*s,16,5.3);
    if(near) for(const z of [11,14,17]) {
      box(s*3.6,.76,z,.27,1.19,.27,steel,'metal');
      box(s*3.6,1.39,z,.28,.22,.28,lamp,'lit');
    }
    k.at(9.55*s,0,0,s*pi/2,()=>{
      box(0,10.92,.025,5.56,12.7,.21,steel,'metal');
      for(let f=0;f<4;f++) {
        const y=4.4+3.2*f;
        k.win(0,y+1.7,.14,4.9,2.22,cream,pane,3);
        for(const t of sides) k.win(t*4.86,y+1.7,0,2.5,1.75,steel,pane);
      }
    });
    k.at(0,0,s===1 ? 7.16 : -7.5,s===1 ? 0 : pi,()=>{
      // Outward-only glazing hides unoccupied storeys without blocking the view from inside.
      if(k.open) k.face([[-7.24,4.44,.04],[7.24,4.44,.04],[7.24,17.24,.04],[-7.24,17.24,.04]],pane,'curtain');
      for(const t of sides) {
        box(t*8.28,10.88,.12,2.55,12.7,.41,0x445667,'metal');
        box(t*2.64,10.88,.24,.38,12.84,.68,cream,'concrete');
        for(let f=0;f<4;f++) {
          const y=4.4+3.2*f;
          box(t*6.28,y+.12,1.13,7.2,.26,2.42,cream,'concrete');
          box(t*6.28,y+.81,2.23,7.14,1.04,.105,0x618897,'metal');
          if(!near) continue;
          box(t*6.28,y+1.38,2.23,7.23,.1,.15,steel,'metal');
          box(t*9.78,y+.81,1.08,.12,1.09,2.19,steel,'metal');
          for(const j of [3,5.1,7.2,9.57]) box(t*j,y+.85,2.31,.084,1.15,.095,steel);
          if((f+t*s+1)%3) {
            box(t*8,y+.52,1.5,2,.61,.8,0x965139,'tile');
            k.ball(t*8,y+.98,1.5,2.22,1.1,1.04,leaf);
          }
        }
      }
      if(near) for(let j=-1;j<2;j++) box(j*1.38,10.86,.11,.11,12.68,.22,steel,'metal');
    });
  }
  cap(k,0,17.36,0,20.2,19.92);
  box(0,18.86,-2.8,7.3,2.74,7.34,steel,'metal');
  box(0,20.25,-2.8,7.75,.3,7.73,cream,'concrete');
  for(const s of sides) {
    k.hvac(6.6*s,17.53,-3.3,1.25);
    box(5.4*s,18.15,5,6.6,.26,3.2,0x315379,'solar',0,.23);
    if(near) for(const a of sides) box(s*5.4+a*2.36,17.93,4.3,.15,.82,.22,steel);
  }
}

function office(k: Sculpt) {
  const { box }=k;
  pad(k,20,0xabb28c,'grass');
  box(0,.22,7.86,5.6,.12,3.89,stone,'pave');
  lobby(k,false);
  box(0,6.22,0,15,3.76,12.25,0xdbcfb5,'stone');
  cap(k,0,8.15,0,15.46,12.68);
  for(const s of sides) {
    k.win(s*5.42,6.2,6.13,3.47,2.37,steel,pane,3);
    k.at(s*7.5,0,0,s*pi/2,()=>k.win(0,6.2,0,10.34,2.35,steel,pane,6));
    k.at(0,0,-6.14,pi,()=>k.win(s*3.64,6.2,0,6.49,2.38,steel,pane,4));
    box(s*3.17,4.27,6.79,.72,8.33,1.68,0xb36a48,'brick');
    hedge(k,s*6.7,8,5.4);
    k.tree(s*8.22,.16,-7.39,4.46);
    k.hvac(s*5.18,8.36,-2.96,.97);
  }
  box(0,6.27,6.74,5.71,4.29,1.28,0x466678,'curtain');
  k.win(0,6.25,7.4,5.55,3.43,cream,pane,5);
  k.roof(0,8.4,4.29,8.03,1.93,8.29,0x478581,'tile',0,pi/2);
  box(0,4.37,7.57,5.82,.48,1.75,cream,'stone');
  if(k.near) {
    box(0,4.72,7.95,5.17,.43,.69,leaf,'leaf');
    for(let i=-3;i<=3;i++) k.ball(i*.72,4.95,7.95,.85,.67,.91,i%2 ? leaf : 0x839847);
  }
}

export const housing = [
  design('apartment_low','海港低层公寓',2,apartments,[0,8.5,2.5,2.9]),
  design('office_building_small','青瓦小型办公楼',1,office,[0,6,3.6,3.2]),
];
