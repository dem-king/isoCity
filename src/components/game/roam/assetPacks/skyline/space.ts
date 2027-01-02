import type { Sculpt } from './parts';
import { approach, blue, cream, entrance, lobby, pair, parapet, pi, plaza, silver, steel, vault, white } from './parts';

const red=0xad4735, orange=0xd27d3c, dark=0x323d46;
function vehicle(k:Sculpt,base:number,scale:number,exhibit:boolean) {
  const part=(x:number,y:number,d:number,h:number,tone:number,d2=d)=>{
    k.drum(x*scale,base+(y+h/2)*scale,0,d*scale,h*scale,tone,'metal',d2*scale,k.near?18:10);
  };
  part(0,0,4.16,2,dark,3.8);
  part(0,2,4.77,1.51,orange);
  part(0,3.5,4.77,24.51,white);
  part(0,28,4.78,1.56,steel);
  part(0,29.53,4.77,6.21,white);
  part(0,35.71,4.78,.51,red);
  part(0,36.16,4.78,4.35,white,3.81);
  part(0,40.5,3.82,3.61,white,1.54);
  part(0,44.1,1.55,1.89,red,.11);
  for(const s of pair) {
    part(3.57*s,.21,1.94,1.41,dark,1.24);
    part(3.57*s,1.61,2.52,2.13,orange);
    part(3.57*s,3.74,2.5,15.43,white);
    part(3.57*s,19.12,2.5,4.59,silver,.45);
    if(k.near) {
      for(const y of [5,17.87]) {
        part(3.57*s,y,2.59,.23,steel);
        k.box(2.69*s*scale,base+y*scale,0,1.24*scale,.72*scale,.83*scale,steel,'metal');
      }
      k.box(3.59*s*scale,base+11.3*scale,1.25*scale,.13*scale,14.4*scale,.1*scale,silver,'metal');
      k.box(s*.84*scale,base+15.37*scale,2.19*scale,.17*scale,22.64*scale,.19*scale,silver,'metal');
    }
  }
  if(exhibit) for(const s of pair) {
    k.face([[0,base+3,1],[s*4.9,base+2,1.6],[0,base+12,1.5]],steel,'metal');
    k.face([[0,base+12,1.49],[s*4.9,base+2,1.59],[0,base+3,.99]],white,'metal');
  }
}

function gantry(k:Sculpt,x:number,base:number,z:number,w:number,h:number,n:number,c:number,service=false) {
  const bay=h/n;
  k.at(x,base,z,0,()=>{
    for(const s of pair) for(const t of pair) {
      k.box(s*w/2,h/2,t*w/2,.27,h,.27,c,'metal');
      if(!k.near && (t===1 || !service)) continue;
      k.at(0,0,0,pi*((s+1)+(t+1)/2)/2,()=>{
        for(let i=0;i<n;i++) {
          const u=(i%2?.5:-.5)*w;
          k.beam(u,i*bay,w/2,-u,(i+1)*bay,w/2,.15,c,'metal');
          if(k.near) k.box(0,i*bay,w/2,w,.17,.18,steel,'metal');
        }
      });
    }
    k.box(0,h,0,w+.57,.51,w+.57,silver,'metal');
    if(service) for(const f of [.15,.52,.79]) {
      k.box(0,f*h,0,w+.87,.28,w+.87,steel,'metal');
      k.beam(0,h*f,0,-x-1.6,h*f,-z,.93,c,'metal');
    }
    k.drum(0,h+1.6,0,.24,3,silver,'metal',.12,6);
    k.ball(0,h+3.06,0,.45,.44,.45,0xff3426,'lit');
  });
}

export function launchPad(k:Sculpt) {
  plaza(k,3,0xa7a299,'concrete');
  approach(k,3,10,5.27);
  lobby(k,22,20,10,silver,0x596573,'blind');
  k.box(0,4.94,0,23,.81,21,0x798692,'metal');
  k.drum(0,5.5,0,11,.4,steel,'metal',11,16);
  vehicle(k,5.67,1,false);
  gantry(k,-8,5.32,-5,4,36,9,red,true);
  for(const s of pair) {
    gantry(k,s*21,.22,-21,3.14,23.44,6,silver);
    gantry(k,s*22,.22,14.51,2.3,17.55,5,0x66747c);
    // Recessed flame trench with a steel rim, clear of the main pedestrian gate.
    if(s<0) k.box(0,.24,19.82*s,7.7,.04,18.42,dark,'metal');
    for(const t of pair) k.box(t*3.93,.36,19.79*s,.67,.26,18.56,silver,'metal');
    if(k.near) {
      k.rail(s*6.66,5.36,10.38,8.76);
      k.at(s*11.26,0,0,pi/2,()=>k.rail(0,5.36,0,19));
      for(let j=0;j<14;j++) k.box(s*(15.7-.29*j),.26+.177*j,.34,9.3-.58*j,.23+.354*j,2.71,0xb7b6ac,'concrete');
    }
    k.box(0,.262,-21+s*3,45,.043,.15,cream);
  }
}

export function exhibition(k:Sculpt) {
  plaza(k,2,0x8e9293,'concrete');
  approach(k,2,16.3);
  const {box,near}=k;
  k.drum(0,.49,-3,10,.53,steel,'metal',10,20);
  k.at(0,.73,-3,0,()=>vehicle(k,0,.66,true));
  gantry(k,-5.51,.22,-6,1.97,24.31,7,steel,true);
  box(0,2.1,-15,14.32,3.84,7.88,silver,'blind');
  parapet(k,0,4.04,-15,14.62,8.12);
  for(const s of pair) {
    k.hvac(s*4.32,4.26,-15);
    k.at(s*13.4,0,s*2.7,-s*pi/2,()=>{
      // Open-sided display hangars face the central rocket.
      vault(k,0,3.72,0,12.11,4.51,10.68,blue,'solar',white);
      for(const t of pair) {
        box(t*5.73,2,0,.59,3.6,10.57,white,'plaster');
        k.at(t*6.04,0,0,t*pi/2,()=>k.win(0,2.1,0,8.7,2.12,silver,blue,6));
      }
      box(0,2,-5.23,11.67,3.62,.21,steel,'blind');
      box(0,.44,0,11.65,.45,10.65,0x535f65,'concrete');
    });
    box(s*4.38,2.17,16.22,5.96,3.93,.52,blue,'curtain');
    box(s*7.26,2.26,16.31,.54,4.16,.83,white,'metal');
    if(near) {
      box(s*12.7,.261,-13.1,.18,.09,7.73,cream);
      box(s*10.31,.275,12.38,5.54,.08,.17,cream);
    }
  }
  entrance(k,16.3);
  box(0,4.29,16.26,15.43,.48,2.83,white,'metal');
  box(0,3.88,16.26,3.25,.68,.54,steel,'metal');
}
