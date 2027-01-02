import { isParcel,parcels } from '@/games/isocity/types/sports';
import type { Builder } from './realisticAssets/geometry';
import type { Sculpt } from './realisticAssets/kit';
import { soccer } from './assetPacks/recreation/competition';
import { hoop } from './assetPacks/recreation/fields';
import { strip,patch,bench,lamp, type Plan } from './assetPacks/recreation/common';

const cream=0xe6e1d3,pane=0x456479,steel=0x47535d,light=0xfbfbf0;
function block(k:Sculpt,x:number,z:number,w:number,d:number,floors:number,wall:number,workshop=false) {
  const pitch=workshop?6:3.6,h=floors*pitch;
  k.box(x,h/2+.1,z,w,h,d,wall,'concrete');
  k.box(x,h+.22,z,w+.6,.3,d+.6,0xb6b8af,'concrete');
  for(const s of [-1,1]) {
    const v=z+s*(d/2+.05);
    for(let i=0;i<floors;i++){
      k.box(x,2.2+i*pitch,v,w-2,1.77,.16,pane,'curtain');
      if(!k.near) continue;
      k.box(x,1.27+i*pitch,v,w-1.6,.15,.55,cream);
      for(let j=1;j<w/2;j++) k.box(x-w/2+2*j,2.2+i*pitch,v,.11,1.86,.24,cream);
    }
    k.box(x,1.53,v+s*.1,3.8,2.86,.3,steel,'glass');
    k.box(x,3.23,v+s*.79,5.1,.19,2.16,cream,'metal');
    if(workshop) for(const t of [-1,1]) k.box(x+t*w*.28,2.41,v+s*.13,5.4,4.62,.26,steel,'blind');
  }
  if(k.near) k.hvac(x-w*.25,h+.37,z,1.4);
}

function runningTrack(k:Sculpt,x:number,long:boolean) {
  const r=long?16:8, lanes=long?4:3, half=((long?200:100)-Math.PI*2*(r+.3))/4;
  const n=k.near?28:10;
  function loop(radius:number):Plan[] {
    const points:Plan[]=[];
    for(const s of [-1,1]) for(let i=0;i<=n;i++){
      const a=i*Math.PI/n;
      points.push([x+s*radius*Math.cos(a),s*(half+radius*Math.sin(a))]);
    }
    return points;
  }
  const span=lanes*1.22;
  strip(k,loop(r+span/2),span,.153,0xb76145,'concrete',true);
  for(let i=0;i<=lanes;i++) strip(k,loop(r+1.22*i),.05,.17,light,'plain',true);
  patch(k,x+r+span/2,.172,half,span,.06,light);
  if(long) k.at(x,0,0,0,()=>soccer(k,false,true));
  else {
    patch(k,x,.16,0,15,28,0x36797a,'concrete');
    for(const t of [-1,1]){
      patch(k,x+t*7.525,.17,0,.05,28.1,light);
      patch(k,x,.17,t*14.025,15,.05,light);
      hoop(k,x,t*13.615,t===1?Math.PI:0,1.4);
    }
    patch(k,x,.17,0,15,.05,light);
  }
}

// The original lobby, entrance and occupied classroom stay on the same local
// axes. Add full-size teaching wings and outdoor sports, not scaled copies.
export function campus(type:string,draw:Builder):Builder {
  if(!isParcel(type)||type==='military_airport') return draw;
  const r=parcels[type]*10;
  return k=>{
    const base=type==='military_base', launch=type==='space_program',tech=type==='tech_campus';
    k.box(0,.044,0,2*r-.08,.088,2*r-.08,0x799957,'grass');
    draw(k);
    const school=type==='primary_school'||type==='school'||type==='middle_school',centre=school||base||tech?20:30;
    const wall=base?0x838775:launch?0xcbd6dc:type==='international_school'?0xa95e44:0xe5d6b7;
    const hall=launch||base||type==='vocational_school';
    const spine=hall?10:5;
    patch(k,0,.12,(r+centre)/2,spine,r-centre,0xb5b6b1,'pave');
    for(const t of [-1,1]) {
      const z=t*(centre+3);
      patch(k,0,.126,z,2*r-12,4,0xc0beba,'pave');
      if(!hall) for(const a of [-1,1]) {
        bench(k,a*9,z,0,2.2);
        lamp(k,a*16,z);
      }
    }
    const floors=type==='primary_school'||type==='school'?3:4;
    const side=(r+centre)/2;
    if(tech){
      for(const s of [-1,1]){
        for(const t of [-1,1]){
          block(k,s*45,t*35,39,19,t===1?4:3,t===1?0xb16649:0xd9d8c6);
          patch(k,s*45,.135,t*23,40,4,0xb7b9b7,'concrete');
        }
        if(s<0) block(k,0,s*51,33,16,3,0xb66844);
        for(let i=-1;i<=1;i++) k.tree(s*(39+i*9),.09,0,8.4);
      }
      return;
    }
    if(base||launch) {
      for(const s of [-1,1]){
        patch(k,s*side,.125,0,r-centre-4,2*r-6,0x959a98,'concrete');
        for(const t of [-1,1]) block(k,s*side,t*r*.54,r-centre-10,base?19:31,base?1:2,wall,true);
        for(let i=-2;i<=2;i++) patch(k,s*side,.14,i*4,20,.14,light);
      }
      block(k,0,-r+15,centre*1.65,19,base?3:4,wall);
      if(launch) {
        for(const s of [-1,1]) {
          k.drum(s*66,7,0,13,14,cream,'metal',13,16);
          k.drum(s*66,14.4,0,13,.8,steel,'metal',7,16);
          k.box(s*48,1.5,0,24,.47,.47,steel,'metal');
        }
      }
      return;
    }
    const long=r-centre>=48;
    runningTrack(k,-side,long);
    block(k,0,-r+12,centre*1.72,14,floors,wall,hall);
    const w=Math.min(r-centre-7,44);
    const count=r>=70?3:2;
    for(let i=0;i<count;i++) {
      const z=(i-(count-1)/2)*(r*.52);
      block(k,side,z,w,14,hall?2:floors,wall,hall);
      patch(k,side,.135,z+10,w+4,4,0xc4c2b9,'pave');
    }
    patch(k,centre+2,.13,0,3.4,2*r-9,0xc4c2b9,'pave');
    if(r>=70) for(const t of [-1,1]) block(k,t*21,r-16,26,15,3,wall);
    if(k.near) for(let j=0;j<4;j++) for(const t of [-1,1]) {
      const z=centre+6+(r-centre-11)*j/3;
      k.tree(t*5,.1,z,5.9+j*.21);
    }
  };
}
