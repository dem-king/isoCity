import { type Point, type Sculpt, PI, TAU, sin, sides, steel, cedar, ivory, oak, iron, sand, paving, red, aqua, amber,
  lot, strip, bench, patch, bead, join, enclosure, offset, door, rim, profile, lamp } from './common';
import { kartPlan,ridePose } from './tracks';
import { slideSteps } from './stairs';
import { spray } from './water';

const yellow=0xf9b733, green=0x488969, blue=0x3683c1;
function slide(k:Sculpt,h:number,z:number,c:number) {
  const edge=(x:number):Point[]=>[[x,h,0],[x,h,.54],[x,h-.28,1.1],[x,.71,z-1.6],[x,.51,z-.81],[x,.47,z]];
  // Two-sided steel chute with raised side cheeks.
  join(k,edge(-.84),edge(.84),c,'metal',false);
  join(k,edge(.84),edge(-.84),c,'metal',false);
  for(const s of sides) {
    const bottom=edge(s*.86),top=bottom.map(([x,y,z]):Point=>[x,y+.39,z]);
    join(k,bottom,top,c,'metal',false); join(k,top,bottom,c,'metal',false);
    bead(k,top,.113,c,'metal');
    k.box(s*.72,.31,z-.58,.19,.54,.24,iron);
  }
}
function climbing(k:Sculpt,x:number,z:number,h:number,water=false) {
  k.at(x,0,z,0,()=>{
    const post=water?blue:cedar;
    const steps=slideSteps(h,water);
    for(const s of sides) {
      for(const u of sides) k.box(s*1.72,h/2+1.23,u*1.72,.25,h+2.42,.25,post,'wood');
      k.box(s*1.69,h+1.04,0,.17,.19,3.54,post,'wood');
      const span=steps.length===19?19:18;
      for(let i=0;i<steps.length;i+=span) {
        const a=steps[i], b=steps[Math.min(i+span-1,steps.length-1)];
        const start=a.z-a.run/2, end=b.z-b.run/2+.255;
        const x=s*.86;
        for(const y of [-.11,.75,1.04]){
          k.beam(x,a.y+y-.16,start,x,b.y+y,end,y<0?.16:.06,post);
          if(b.run>.3) k.beam(x,b.y+y,end,x,b.y+y,b.z+b.run/2,y<0?.16:.06,post);
        }
      }
      if(k.near) {
        for(const {y,z,run} of steps) k.box(s*.86,y+.45,z-run/2+.17,.061,1.08,.061,post);
        for(let j=0;j<20;j++) k.box(s*1.72,h+.56,-1.52+.16*j,.071,1.09,.075,oak);
        for(const t of sides) k.box(s*1.28,h+.55,t*1.7,.77,1.1,.078,post,'wood');
      }
    }
    for(const {y,z,run} of steps) k.box(0,y-.086,z,1.81,.172,run+.008,water?green:oak,'wood');
    k.box(0,h-.165,0,3.6,.33,3.62,oak,'wood');
    k.roof(0,h+2.43,0,4.52,1.94,4.51,water?yellow:green,'metal');
    k.at(0,0,1.67,0,()=>slide(k,h,h*1.41+1.22,water?yellow:steel));
    if(water) {
      k.box(0,h+4.91,0,.12,1.74,.12,iron);
      k.box(.71,h+5.41,0,1.36,.63,.11,red);
    }
  });
}
function swing(k:Sculpt,x:number,z:number,a:number) {
  k.at(x,0,z,a,()=>{
    for(const s of sides) {
      for(const u of sides) k.beam(s*3.48,.13,u*1.76,s*3.27,4.4,0,.22,cedar,'wood');
      k.box(s*3.4,1.39,0,.17,.17,2.52,oak,'wood');
      if(!k.open || !k.near || (x!==-4 && x!==-10)) {
        k.box(s*1.44,.718,0,1.07,.124,.5,0x563e2e,'wood');
        for(const u of sides) k.box(s*1.44+u*.47,2.49,0,.049,3.74,.049,iron,'metal');
      }
    }
    k.box(0,4.36,0,7.36,.23,.26,cedar,'wood');
  });
}
export function playground(k:Sculpt,large:boolean) {
  lot(k,large?2:1,0x88aa5a);
  patch(k,0,.145,0,large?35:18,large?34:17,sand,'pave');
  if(large) {
    enclosure(k,38,38,1.46,4,cedar);
    for(const s of sides) climbing(k,7*s,-7,5.76);
    k.box(0,5.62,-7,10.7,.31,3.31,oak,'wood');
    for(const s of sides) k.at(0,5.72,-7+1.58*s,0,()=>k.rail(0,0,0,10.66,1.46,cedar));
    k.box(0,2.94,-2.16,3.61,.3,8.48,cedar,'wood',0,.74);
    if(k.near) for(let i=0;i<14;i++) k.ball(1.17*sin(i*7.42),.59+i*.407,.81-i*.439,.38,.32,.49,i%2?red:blue,'metal');
    swing(k,-10,11,0); swing(k,11,11,0);
    for(const s of sides) bench(k,s*16,3,-s*PI/2);
  } else {
    climbing(k,5,-2.33,3.31);
    swing(k,-4,-5.85,0); swing(k,-6,3,PI/2);
  }
  const z=large?11:4.71;
  k.box(0,.79,z,.68,1.34,.86,iron,'metal');
  k.box(0,1.36,z,1.04,.23,5.69,oak,'wood',0,.27);
  for(const s of sides) k.box(0,1.52-s*.64,z+s*2.35,1.14,.19,.82,red);
}
export function splash(k:Sculpt) {
  lot(k,2,0xd7bfa2,'pave');
  k.drum(0,.14,0,35.4,.15,aqua,'pool',35.4,32);
  rim(k,0,.221,0,17.71,.49,ivory,'stone',32);
  climbing(k,-6,-5,4.17,true);
  k.at(8,0,2,-PI/2,()=>climbing(k,0,0,2.97,true));
  for(const s of sides) {
    k.at(10*s,0,-8*s,0,()=>{
      k.drum(0,2.82,0,.48,5.26,green,'metal',.35);
      for(let i=0;i<6;i++) k.at(0,0,0,i*PI/3,()=>{
        k.beam(0,5.22,0,0,4.85,1.94,.28,green,'metal');
        spray(k,2.83,5.18,.23,1.53,.1);
      });
      k.drum(0,5.34,0,2.21,.67,yellow,'metal',.31,8);
    });
  }
  k.at(-1,.21,11.38,PI,()=>{
    k.box(0,1,0,.4,2,.41,red);
    k.box(0,2,.42,.71,.68,2.11,yellow,'metal');
    k.at(0,0,1.42,0,()=>spray(k,5.6,2,.035,1.52,.149));
  });
}
export function kart(k:Sculpt) {
  lot(k,6);
  const pts=kartPlan(k.near?6:3),stop=ridePose('go_kart_track',0);
  strip(k,pts,8,.16,0x595954,'concrete',true);
  strip(k,pts,7.56,.18,0x737371,'plain',true);
  patch(k,stop.x,.154,56,31,7.8,paving,'concrete');
  for(const s of sides) {
    const path=offset(pts,3.91*s);
    const base=path.map(([x,z]):Point=>[x,.16,z]),top=path.map(([x,z]):Point=>[x,.61,z]);
    for(let i=0;i<path.length;i++){
      const j=(i+1)%path.length;
      const [x,z]=path[i],[u,v]=path[j];
      if((z+v)/2>stop.z+2 && Math.min(x,u)<stop.x+1.6 && Math.max(x,u)>stop.x-1.6) continue;
      join(k,[base[i],base[j]],[top[i],top[j]],ivory,'metal',false);
      join(k,[top[i],top[j]],[base[i],base[j]],ivory,'metal',false);
      k.beam(...top[i],...top[j],.34,i%2?red:ivory,'plain');
    }
    for(const z of [-38,-12,16,41]) lamp(k,s*58,z);
    for(const x of [18,32]) k.box(s*x,2.1,56.9,.26,4,.26,steel,'metal');
    k.box(s*25,4.16,56.9,15.2,.25,3.67,red,'metal');
    bench(k,s*25,57,0,3.9);
  }
  if(k.near) for(let i=0;i<10;i++) for(let j=0;j<2;j++) patch(k,6+j*.71,.201,stop.z-3.1+i*.7,.71,.7,(i+j)%2?ivory:iron);
  if(!k.open || !k.near) [red,blue,yellow,green].forEach((c,i)=>{
    const {x,y,z,dx,dz}=ridePose('go_kart_track',[.16,.4,.6,.8][i]);
    k.at(x,y,z,Math.atan2(dx,dz),()=>{
      k.box(0,-.09,0,1.27,.21,2.38,c,'metal');
      k.box(0,.68,-.36,.82,.86,.16,iron);
      k.box(0,.24,.92,1.13,.57,.53,c);
      k.box(0,.63,-.99,1.64,.11,.44,c,'metal');
      for(const s of sides) {
        k.box(.56*s,.15,0,.17,.43,2.34,c,'metal');
        for(const j of sides) k.box(.72*s,.09,.76*j,.28,.54,.54,0x272c2c);
      }
    });
  });
}
export function tower(k:Sculpt) {
  lot(k,2);
  patch(k,0,.136,4.9,4.71,29.88,paving,'pave');
  k.drum(0,.19,0,19,.18,paving,'stone',19,28);
  // Individual facade panels leave the front bay clear for a pair of doors.
  const n=20;
  for(let i=1;i<n;i++) k.at(0,0,0,i*TAU/n,()=>{
    k.box(0,2.36,8.79,2.83,4.24,.39,0x4d899e,'glass');
    if(k.near) k.box(1.38,2.36,8.97,.16,4.24,.31,ivory,'metal');
  });
  k.box(0,3.92,8.79,2.91,1.19,.41,ivory,'metal');
  door(k,0,8.79);
  k.drum(0,4.61,0,19,.52,ivory,'metal',18.4,28);
  k.drum(0,5.86,0,13.8,2.33,0x396987,'glass',13.5,26);
  k.drum(0,7.12,0,14.06,.43,steel,'metal',13.56,26);
  k.drum(0,23,0,6.91,32,0xc0c1b6,'metal',5.49,20);
  for(let j=0;j<8;j++) k.at(0,0,0,j*PI/4,()=>{
    k.beam(0,7,3.44,0,39,2.76,.31,j%2?ivory:0x9b624c,'metal');
    if(k.near) k.beam(.23,7,3.45,.23,39,2.77,.096,amber,'lit');
  });
  profile(k,[[2.6,37],[7.83,39.8],[8.08,40.5],[7.99,40.8]],0xb98164,'metal');
  if(k.open) {
    k.drum(0,40.5,0,15.8,.22,ivory,'concrete',15.8,28);
    k.drum(0,41,0,15.8,.83,0x385c8e,'glass',16.12,28);
    k.drum(0,41.43,0,16.3,.09,steel,'metal',16.3,28);
    k.drum(0,41.45,0,15.72,.09,ivory,'concrete',15.72,28);
    for(const s of sides) k.box(s*1.52,2.28,0,.24,4.24,2.8,steel,'metal');
  } else k.drum(0,42.22,0,15.79,3.33,0x385c8e,'glass',17.84,28);
  for(let j=0;j<24;j++) k.at(0,0,0,j*PI/12,()=>k.beam(0,40.61,7.87,0,43.91,8.99,.16,ivory,'metal'));
  k.drum(0,44.22,0,19.79,.96,ivory,'metal',19.96,32);
  k.drum(0,45.69,0,11.45,2.54,steel,'metal',8.11,18);
  k.drum(0,47.55,0,5.93,1.68,0x31464b,'glass',5.66,14);
  k.drum(0,51.57,0,.52,6.72,red,'metal',.24,8);
  k.ball(0,55,0,.61,.66,.61,red,'lit');
  for(const s of sides) for(const u of sides) k.tree(13*s,.12,12*u,7.8);
  lamp(k,4,13); lamp(k,-4,13);
}
