import type {PlaneType} from './types';
// Reference variants in metres. Span includes the wing tips, height includes gear.
export const airframes={
  '737':[39.47,35.8,12.55,3.76,2],
  '777':[73.86,64.8,18.5,6.20,2],
  '747':[76.25,68.45,19.35,6.50,4],
  a380:[72.72,79.75,24.09,7.14,4],
  g650:[30.41,30.36,7.82,2.57,2],
  seaplane:[10.95,15.87,4.27,1.63,1],
} as const satisfies Record<PlaneType, readonly number[]>;

// Passenger deck plan. Sidewall spacing and seat centres in metres.
// 737 premium 2+2, widebodies 2+3+2 / 2+4+2, business jet 1+1.
export const cabinPlans={
  '737':{width:3.54,length:30.02,pitch:.98,seats:[-1.32,-.72,.72,1.32],aisles:[0]},
  '777':{width:5.86,length:58.68,pitch:.96,seats:[-2.51,-1.92,-.59,0,.59,1.92,2.51],aisles:[-1.25,1.25]},
  '747':{width:6.1,length:58.08,pitch:.98,seats:[-2.67,-2.1,-.84,-.28,.28,.84,2.1,2.67],aisles:[-1.47,1.47]},
  a380:{width:6.5,length:49.9,pitch:.99,seats:[-2.83,-2.21,-.9,-.3,.3,.9,2.21,2.83],aisles:[-1.54,1.54]},
  g650:{width:2.49,length:16.33,pitch:1.45,seats:[-.73,.73],aisles:[0]},
} as const;
export function cabinPlan(type?:PlaneType){
  const key=type&&type!=='seaplane'?type:'737';
  const p=cabinPlans[key];
  const rows=Math.floor((p.length-3.5)/p.pitch);
  return {...p,key,rows,headroom:key==='g650'?1.91:2.32,front:p.length/2-1.12};
}
