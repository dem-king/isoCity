import { type K, flat, floor, hall, iron, ivory, ladder, pad, panes, pi, pipe, rim, safety, stack, tank, zinc } from './common';

const teal=0x328386, clear=0x318eac, moss=0x668540, blue=0x2d6d86, green=0x599549;

// The shell, raised lip and water are separate. The bridge is supported by a central drive.
export function clarifier(k:K,x:number,z:number,d:number,h:number,c:number,yaw=0) {
  const y=floor+h;
  k.drum(x,y-h/2,z,d,h,0xa9a89a,'concrete',d,24);
  k.drum(x,y+.045,z,d-.73,.1,c,'pool',d-.73,28);
  k.at(x,y,z,yaw,()=>{
    k.drum(0,.29,0,d*.134,.54,zinc,'metal');
    k.box(0,.53,d*.248,.83,.21,d*.54,iron,'metal');
    k.drum(0,.79,0,d*.084,.45,teal,'metal');
    if(!k.near) return;
    k.box(0,.25,d*.478,.76,.49,.33,iron,'metal');
    for(const s of [-1,1]){
      k.box(s*.39,1.22,d*.255,.055,.063,d*.53,safety,'metal');
      for(const q of [.05,.25,.49]) k.box(s*.39,.92,d*q,.051,.64,.053,safety,'metal');
    }
    for(let i=0;i<6;i++) k.box(0,.65,d*(.07+.078*i),.74,.047,.09,zinc,'metal');
  });
  if(k.near) {
    rim(k,x,y,z,d*.484,.18,ivory,24);
    k.drum(x,floor+.12,z,d+.18,.24,iron,'metal',d+.18,24);
  }
}
function filter(k:K,x:number,z:number,w:number,d:number,c:number,n=3,h=1.1) {
  k.box(x,floor+h/2,z,w,h,d,0xaaa99e,'concrete');
  k.box(x,floor+h+.023,z,w-.3,.07,d-.3,c,'pool');
  for(const s of [-1,1]) k.box(x+w*.48*s,floor+h+.12,z,.23,.33,d,ivory,'concrete');
  for(let i=0;i<=n;i++) k.box(x,floor+h+.14,z+(d-.28)*(i/n-.5),w,.36,.25,ivory,'concrete');
  if(!k.near) return;
  k.box(x,floor+h+.12,z,.19,.32,d,zinc,'metal');
  for(let i=0;i<n;i++) k.box(x+w*.32,floor+h+.39,z+(d-.28)*(i/n-.5),.67,.22,.46,blue,'metal');
}

export function water(k:K){
  pad(k,1);
  clarifier(k,-4.37,-4.59,8.34,2.18,teal,pi*.35);
  filter(k,2.77,4.7,6.83,8.1,clear,2);
  k.box(7.74,.211,3.38,2.89,.034,12.76,0xb4afa2,'pave');
  filter(k,-5.24,4.78,6.91,7.77,0x617071,2,.75);
  hall(k,6.28,-3,5.48,5.85,4.48,0xb7b9ae,'concrete',[[7.61,1.99,3.02]],'roll',blue);
  flat(k,6.28,-3,5.48,5.85,4.7,0x858d87);
  stack(k,7.59,-6.47,4.93,2.21,.66,iron,0);
  pipe(k,[[-1.42,1.76,-4.97],[1.44,1.76,-4.97],[1.44,3.24,-4.97],[3.75,3.24,-4.97]],.92);
  for(const x of [4.1,5.38]) pipe(k,[[x,2.46,-3.11],[x,2.46,1.65],[x,1.18,1.65]],.45,blue);
  if(k.near) {
    k.hvac(5.32,4.93,-6.18,.92);
    for(const z of [.19,8.21]){
      k.box(6.43,.93,z,.136,1.42,.13,iron,'metal');
      k.box(6.43,1.71,z,.18,.22,.21,0xffdf96,'lit');
    }
  }
  pipe(k,[[-4.2,1.49,-1.19],[-4.2,2.52,-.08],[-4.2,2.52,1.93],[-4.2,.89,1.93]],.51);
}
export function sewage(k:K){
  pad(k,1,0x929a64,'grass');
  k.box(0,.207,-2.36,18.3,.032,13.89,0xb2ac9d,'concrete');
  clarifier(k,-4,2.72,10.07,1.9,0x367a83,pi*.38);
  tank(k,-3.27,-5.54,5.44,3.36,zinc,.44);
  hall(k,5.57,-1,6.44,7.2,4.87,0xaba598,'concrete',[[5.57,2.51,3.19]]);
  flat(k,5.57,-1,6.44,7.2,5.09,0x85867c);
  k.hvac(5.3,5.32,-5);
  pipe(k,[[-3.23,2.58,-4.16],[-3.23,3.21,-1.48],[-3.23,2,-1.48]],.84,zinc);
  pipe(k,[[-1,2.32,-5.54],[1.46,2.32,-5.54],[1.46,3.56,-5.54],[3.22,3.56,-5.54]],.71,blue);
  k.box(5.57,.206,4.25,3.62,.043,10.5,0xb4afa2,'pave');
  if(k.near) for(const x of [-8.19,8.22]) k.tree(x,.21,7.33,3.95,moss);
}
export function reuse(k:K){
  pad(k,1);
  for(let i=0;i<3;i++) clarifier(k,-5.9,-6.17+i*6.18,5.87,1.91,[clear,teal,0x59604f][i],pi/2);
  for(const x of [.84,6.26]){
    tank(k,x,-6,5.03,4.62,0xcac1ab,.3);
    pipe(k,[[x,5.95,-6],[x,6.62,-6],[3.55,6.62,-6]],.39);
  }
  pipe(k,[[3.55,6.62,-6],[3.55,2.19,-6],[3.55,2.19,-.7],[3.55,1,-.7]],.39);
  filter(k,3.14,.55,10.71,4.75,0x826946,2,.97);
  for(const x of [.37,6.3]){
    clarifier(k,x,6.31,5.51,1.36,x>3?0x806848:0x9a8b61,pi*.7);
    pipe(k,[[x,1.21,4.1],[x,2.17,4.1],[x,2.17,2.36],[x,1.08,2.36]],.31);
  }
}

export function clean(k:K) {
  pad(k,1,0x9a9f91);
  filter(k,-4.7,4.24,8.51,9.48,teal,3,1.94);
  clarifier(k,4.66,4.57,8.41,2.79,0x5d974a,-pi*.14);
  for(const [x,z,c,h,d] of [[-6.49,-5.74,zinc,8.8,4.6],[-1.71,-5.63,green,10.5,4.55],
    [6.43,-6.69,zinc,7,2.9],[7.34,-2.62,blue,6.2,2.82]]){
    tank(k,x,z,d,h,c,.21,floor,x<0);
    pipe(k,[[x,h+d*.21,z],[x,h+d*.21+1,z],[x>0?4:-4,h+d*.21+1,z],[x>0?4:-4,3.8,z]],.28);
  }
  k.box(2.69,3.64,-5.42,3.74,7.25,6.76,0xbdbeb2,'concrete');
  k.hvac(2.72,7.26,-5.42);
  panes(k,2.72,4,-2.03,2.9,3.27,3);
  pipe(k,[[-4,3.8,-5.74],[-4,3.8,2],[-4,2,2]],.49,green);
  pipe(k,[[4,3.8,-6.69],[4,3.8,2],[4,2.7,2]],.51,blue);
}

export function desal(k:K){
  pad(k,1,0x708287);
  for(const x of [-6.83,6.83]){
    tank(k,x,-5.83,4.39,8.33,0xacb9bc,.12);
    k.drum(x,8.59,-5.83,4.46,.88,clear,'pool',4.46,20);
    if(k.near){
      rim(k,x,9.04,-5.83,2.14,.13,ivory,20);
      ladder(k,x,-3.49,floor,9.33);
    }
    pipe(k,[[x,6.56,-5.83],[x,6.56,-1.62],[x*.45,6.56,-1.62],[x*.45,4.41,-1.62]],.67,blue);
  }
  hall(k,0,-.52,8.53,7.94,6.72,ivory,'metal',[[0,2.59,3.1]],'shop');
  flat(k,0,-.52,8.53,7.94,6.94,0x778686);
  panes(k,0,5.36,-.52,7.7,1.87,4);
  k.hvac(0,7.17,-5.13,1.44);
  clarifier(k,-5.94,4.52,6.24,3.1,clear);
  for(const z of [1.71,7.82]){
    for(const x of [2.83,8.51]) k.box(x,2.61,z,.21,5.1,.24,iron,'metal');
    for(let i=0;i<3;i++) k.box(5.67,1+i*1.35,z,6,.22,.25,iron,'metal');
  }
  for(const x of [4.25,7.1]) for(let i=0;i<3;i++) {
    const y=1.65+i*1.36;
    pipe(k,[[x,y,.98],[x,y,8.43]],1.15,zinc);
    if(k.near) pipe(k,[[x,y,8.4],[x,y,8.98],[5.7,y,8.98]],.29,blue);
  }
  pipe(k,[[5.7,.22,8.98],[5.7,4.45,8.98]],.32,blue);
}
