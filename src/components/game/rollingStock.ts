import type { Train,TrainType } from './types';

// Body over end walls, outer width, rail-to-roof height, coupling allowance (m).
export const stock={
  passenger: {length:24.5,width:3.05,height:4.10,gap:.5},
  high_speed:{length:25,width:3.14,height:3.95,gap:.5},
  freight:   {length:15.5,width:3,height:4,gap:.65},
  metro:     {length:19,width:2.97,height:3.8,gap:.45},
} as const satisfies Record<TrainType,Record<'length'|'width'|'height'|'gap',number>>;
export function spacing(type:TrainType){return (stock[type].length+stock[type].gap)/20;}
export function alongRoute(train:Train,i:number){
  return (train.routeIndex??0)+train.progress+((train.carriages.length-1)/2-i)*spacing(train.type);
}

// Standard gauge measured between the inner faces of 70 mm rail heads.
export const trackCenter=1.9;
export const railCenters=[-trackCenter-.7525,-trackCenter+.7525,trackCenter-.7525,trackCenter+.7525].map(x=>x/20);
