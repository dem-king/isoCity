import type { Point, Sculpt } from './parts';
import { amber, approach, beds, bronze, cream, lobby, pair, panel, parapet, pi, plaza,
  sides, steel, treeBed, vault, white } from './parts';

const stone=0xcebda3, chalk=0xe6dcc8, slate=0x505565, rust=0x8e5142;
function pier(k:Sculpt,x:number,z:number,h:number,r:number) {
  k.box(x,.6,z,r*2.9,.8,r*2.9,stone,'stone');
  k.drum(x,(h+.9)/2,z,2*r,h-.92,chalk,'stone',r*1.72,12);
  for(const [dy,w] of [[.28,2.77],[.6,2.24]]) k.box(x,h-dy,z,r*w,.34,r*w,stone,'stone');
  if(k.near) {
    for(const y of [1.01,1.31,h-.91]) k.drum(x,y,z,2.3*r,.21,chalk,'stone');
    for(let i=0;i<10;i++) {
      const t=2*pi*i/10;
      k.beam(x+.96*r*Math.sin(t),1.37,z+.96*r*Math.cos(t),
        x+.829*r*Math.sin(t),h-1,z+.829*r*Math.cos(t),.082,stone,'stone');
    }
  }
}

function classical(k:Sculpt,clock:boolean) {
  const {box,near}=k, wall=clock?0xc0ad95:0xd9cbb9;
  const w=clock?33:29,d=clock?16:21,z=clock?7:8,mid=z-d/2,front=13;
  plaza(k);
  approach(k,2,z,4.35);
  lobby(k,w,d,z,stone,wall,'stone');
  box(0,8.35,mid,w,7.53,d,wall,'stone');
  k.at(0,0,mid,0,()=>sides(k,w,d,(span,f)=>{
    const count=Math.floor(span/3.6);
    for(let j=0;j<count;j++) {
      const x=span*((j+.5)/count-.5);
      if(!f && Math.abs(x)<2) continue;
      for(const y of [2.67,6.14,9.52]) {
        panel(k,x,y,.048,1.87,2.69,0x405668,'glass');
        if(!near) continue;
        box(x,y,.1,.11,2.69,.13,chalk,'metal');
        box(x,y+.45,.1,1.87,.11,.14,chalk,'metal');
        box(x,y-1.42,.162,2.17,.23,.45,chalk,'stone');
      }
    }
    for(let j=0;j<=count;j++) {
      const x=(span-.43)*(j/count-.5);
      if(!f && Math.abs(x)<1.9) continue;
      box(x,6.44,.28,.66,10.43,.68,chalk,'stone');
      if(near) box(x,1.03,.22,.93,1.6,.89,stone,'stone');
      if(near) box(x,11.24,.32,1.11,.31,.98,stone,'stone');
    }
  }));
  box(0,11.74,mid,w+1,.59,d+1,stone,'stone');
  box(0,12.18,mid,w+1.6,.32,d+1.6,chalk,'stone');
  if(clock) k.roof(0,12.31,mid,w+.88,3.8,d+.89,slate,'slate',5.31);
  else parapet(k,0,12.38,mid,w+.23,d+.25,chalk);
  const span=clock?14:20;
  for(let i=0;i<4;i++) pier(k,(i-1.5)*(span-3)/3+(clock && i===1?-.61:clock && i===2?.61:0),front,11.59,clock?.72:1.04);
  const depth=front-z+1.7;
  box(0,11.9,front-depth/2+1.24,span,1.02,depth,stone,'stone');
  box(0,12.42,front-depth/2+1.24,span+.56,.29,depth+.33,chalk,'stone');
  const rise=clock?3.43:5.2, pitch=clock?12:28;
  k.roof(0,12.56,14.4-pitch/2,pitch,rise,span,slate,'slate',0,pi/2);
  k.face([[-span/2,12.56,14.47],[span/2,12.56,14.47],[0,12.56+rise,14.47]],stone,'stone');
  for(const s of pair) {
    k.beam(0,12.58+rise,14.53,s*(span/2+.24),12.46,14.53,.39,chalk,'stone');
    if(near) k.beam(0,11.91+rise,14.53,s*(span/2-1.77),12.86,14.53,.19,chalk,'stone');
    beds(k,s*13,.22,14.7,6,2.2,s+1);
    treeBed(k,s*16.36,-14.5,6);
    if(!clock) k.hvac(12.14*s,12.58,-7);
  }
  // Low side steps flank the clear central walk.
  for(const s of pair) for(let j=0;j<4;j++) {
    const w=span/2-2.27;
    box(s*(2.27+w/2),.27+j*.072,17.74-j*.91,w,.1+j*.144,.96,chalk,'stone');
  }
  if(!clock) {
    disc(k,0,14.2,14.56,1,bronze);
    disc(k,0,14.2,14.63,.8,chalk);
  }
}

function disc(k:Sculpt,x:number,y:number,z:number,r:number,c:number,lit=false) {
  const n=k.near?24:12;
  k.face(Array.from({length:n},(_,i):Point=>[x+r*Math.cos(i*2*pi/n),y+r*Math.sin(i*2*pi/n),z]),c,lit?'lit':'metal');
}
export function courthouse(k:Sculpt) {
  classical(k,false);
}
export function clockHall(k:Sculpt) {
  classical(k,true);
  const {box,near}=k;
  box(0,19.5,-1,7.6,13.4,7.6,stone,'stone');
  box(0,28.27,-1,6.66,4.33,6.66,chalk,'stone');
  for(const [y,w] of [[18.77,8.35],[19.4,8.02],[25.86,8.3],[26.54,7.64],[30.4,7.3]])
    box(0,y,-1,w,.47,w,chalk,'stone');
  k.at(0,0,-1,0,()=>sides(k,7.6,7.6,()=>{
    for(const s of pair) box(s*3.48,22.64,.1,.57,6.14,.36,chalk,'stone');
    disc(k,0,22.55,.06,2.66,steel);
    disc(k,0,22.55,.09,2.43,bronze);
    disc(k,0,22.55,.12,2.25,0xf2dfa8,true);
    if(near) for(let i=0;i<12;i++) {
      const a=i*pi/6;
      box(1.9*Math.sin(a),22.55+1.9*Math.cos(a),.18,.13,i%3?.38:.63,.086,steel,'metal',0,0,-a);
    }
    k.beam(0,22.55,.21,-.91,23.31,.21,.23,steel,'metal');
    k.beam(0,22.55,.22,1.38,23.49,.22,.14,steel,'metal');
    disc(k,0,22.55,.31,.17,bronze);
    for(let i=-1;i<=1;i++) {
      panel(k,i*1.77,28.39,-.44,1.27,2.89,steel,'blind');
      if(near) box(i*1.77,29.88,-.41,1.47,.24,.42,stone,'stone');
    }
  }));
  k.roof(0,30.52,-1,7.55,4.25,7.55,slate,'slate');
  k.drum(0,35.27,-1,.49,1.69,bronze,'metal',.12);
  k.ball(0,36.03,-1,.53,.53,.53,bronze,'metal');
}

function archWindow(k:Sculpt,x:number,y:number,z:number,w:number,h:number) {
  const r=w/2, t=y+h-r, n=k.near?10:5;
  panel(k,x,y+(h-r)/2,z,w,h-r,0x493f4a,'glass');
  if(k.near) for(const s of pair) k.box(x+s*r,t-(h-r)/2,z+.06,.27,h-r,.42,cream,'stone');
  const p=(j:number):Point=>[x+r*Math.cos(pi*j/n),t+r*Math.sin(pi*j/n),z];
  for(let j=0;j<n;j++) {
    k.face([[x,t,z],p(j),p(j+1)],0x493f4a,'glass');
    if(k.near) k.beam(...p(j),...p(j+1),.29,chalk,'stone');
  }
  if(k.near) {
    k.box(x,y+h/2,z+.09,.12,h,.14,bronze,'metal');
    k.box(x,t,z+.09,w,.17,.18,cream,'stone');
    k.box(x,y+h*.41,z+.09,w,.12,.17,bronze,'metal');
  }
}

export function theater(k:Sculpt) {
  plaza(k);
  approach(k,2,10,6.1);
  lobby(k,29,25,10,bronze,rust,'brick');
  const {box,near}=k;
  box(0,11.5,-2.5,29,13.94,25,rust,'brick');
  for(const y of [5.06,16.76,18.43]) box(0,y,-2.5,29.73,.54,25.58,cream,'stone');
  k.at(0,0,-2.5,0,()=>sides(k,29,25,(w,f)=>{
    if(!f) return;
    for(let j=0;j<5;j++) {
      const x=(j-2)*(w-2)/5;
      archWindow(k,x,6.34,.069,2.55,8.45);
      panel(k,x,2.47,.086,2.39,3.15,0x584447,'glass');
      if(near) box(x,5.87,.12,3,.37,.45,cream,'stone');
    }
    if(near) for(let j=0;j<=5;j++) box((j-2.5)*(w-2)/5,9.6,.11,.55,17.8,.59,0xab6d56,'brick');
  }));
  vault(k,0,18.5,-2,19.67,6.84,26.49,0x925141,'metal',0x783c35,0xb78164);
  vault(k,0,18.46,11.32,20.72,7.56,1.23,cream,'stone',chalk,rust);
  vault(k,0,18.47,11.99,17.37,6.38,.26,rust,'brick',cream,0xbb825f);
  box(0,12,10.71,20,13.18,1.39,0xba795a,'brick');
  for(let j=-1;j<=1;j++) archWindow(k,5.47*j,7.33,11.46,3.72,9.25);
  for(const x of [-8.32,-2.74,2.74,8.32]) {
    box(x,12.45,11.66,.86,11.65,.91,cream,'stone');
    box(x,17.92,11.8,1.49,.78,1.19,chalk,'stone');
  }
  disc(k,0,21.08,12.16,1.89,cream);
  disc(k,0,21.08,12.21,1.4,bronze);
  if(near) {
    for(let j=0;j<12;j++) {
      const t=pi*j/6;
      k.beam(.39*Math.sin(t),21.08+.39*Math.cos(t),12.28,
        1.23*Math.sin(t),21.08+1.23*Math.cos(t),12.28,.14,chalk,'stone');
    }
    for(const s of pair) {
      box(s*2.19,2.44,10.43,.57,4.54,.87,cream,'stone');
      box(s*2.19,3.77,11.02,.37,.79,.48,amber,'lit');
    }
  }
  for(const s of pair) {
    const x=s*12.23;
    box(x,10.99,10.63,5.22,21.57,4.46,rust,'brick');
    box(x,20.68,10.63,4.94,4.32,4.67,stone,'stone');
    for(const y of [1,5.25,17.9,19.07,22.6]) box(x,y,10.63,5.56,.53,4.87,chalk,'stone');
    archWindow(k,x,19.66,13.03,1.86,2.28);
    archWindow(k,x,7.38,12.93,2.56,8.58);
    k.roof(x,22.78,10.63,5.76,3.2,5.53,rust,'tile');
    k.drum(x,26.28,10.63,.27,1.32,bronze,'metal',.09);
    for(const t of pair) box(x+t*2.16,10.1,12.93,.48,17.5,.57,cream,'stone');
    k.win(s*5.57,2.36,10.06,5.42,3.64,bronze,0x50393d,4);
    treeBed(k,s*17.09,-2,5.67);
    k.hvac(s*12.03,18.72,-10,1.36);
    pier(k,s*7.7,14.6,5.42,.44);
  }
  box(0,5.43,13,19.46,.86,6.25,cream,'stone');
  box(0,5.93,13,19.88,.17,6.55,bronze,'metal');
  if(near) for(let j=-15;j<=15;j++) k.ball(j*.61,5.37,16.16,.22,.22,.22,amber,'lit');
}
