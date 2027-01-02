import type { Point, Sculpt } from './parts';
import { amber, approach, awning, beds, blue, bronze, cream, dome, lobby, pair, panel, parapet, pi, plaza,
  sides, silver, steel, teal, white, wood } from './parts';

export function surf(k:Sculpt) {
  plaza(k,1,0xc3ac87);
  approach(k,1,6,3.8);
  lobby(k,15,12,6,wood,0x96633f,'wood');
  const {box,near}=k;
  k.roof(0,4.52,0,14.12,4.75,16.53,0x875333,'wood',0,pi/2);
  k.face([[-8.23,4.59,7.09],[8.23,4.59,7.09],[0,9.25,7.09]],0x895337,'wood');
  for(const s of pair) {
    box(6.78*s,2.4,7.63,.43,4.36,.41,wood,'wood');
    box(4.95*s,.35,7.41,6.12,.23,3.08,0xb47c51,'wood');
    k.rail(s*5.57,.48,8.85,4.61,1.14,wood);
    k.win(s*4.74,2.37,6.08,3.33,2.2,0xd5a36d,teal,3);
    k.beam(0,9.26,7.22,s*8.15,4.57,7.22,.34,0xd4a97f,'wood');
    if(near) {
      for(let j=0;j<10;j++) box(s*(.29+j*.82),9.24-j*.47,0,.98,.18,14.25,0x92644a,'wood',0,0,-s*.512);
      for(let i=0;i<8;i++) box(0,4.7+i*.51,7.14,15.77-i*1.83,.41,.19,0xa36e48,'wood');
    }
    k.at(s*7.52,0,0,s*pi/2,()=>k.win(0,2.64,.01,4.13,2.26,cream,blue));
  }
  box(-4,7.12,-2.36,1.64,5.02,1.84,0x81766b,'stone');
  box(-4,9.67,-2.36,1.88,.41,2.12,0x574e46,'stone');
  for(let i=0;i<3;i++) {
    // A pointed surfboard with thickness, pinstripe and a projecting fin.
    k.at(8.61,.3,4.6-i*2.37,pi/2-.32,()=>{
      const c=[0xe6b139,0x287aaf,0xcb5542][i];
      const p=(j:number,t:number):Point=>[.73*Math.sin(j*pi/8),2.71+2.7*Math.cos(j*pi/8),t+.35*Math.cos(j*pi/8)];
      for(let j=0;j<16;j++) k.face([p(j,.1),p(j+1,.1),p(j+1,-.1),p(j,-.1)],cream,'metal');
      const q=Array.from({length:16},(_,j)=>p(j,.1));
      k.face(q.reverse(),c,'metal');
      k.face(Array.from({length:16},(_,j)=>p(j,-.1)),c,'metal');
      k.beam(...p(0,.12),...p(8,.12),.048,white,'metal');
      k.box(0,.84,-.54,.12,.43,.48,white,'metal');
    });
  }
}

export function inn(k:Sculpt) {
  plaza(k,1);
  approach(k,1,5,3.44);
  const dark=0x4e3729, w=13.12;
  lobby(k,w,12.41,5,dark,0x977152,'brick');
  k.box(0,6.53,-1.23,w+.6,4.1,13,0xe2cdaa,'plaster');
  k.at(0,0,-1.23,0,()=>sides(k,w+.6,13,(span,f)=>{
    for(let i=-2;i<=2;i++) {
      const x=(span-.29)*i/4;
      k.box(x,6.57,.1,.29,4.21,.34,dark,'wood');
      if(f || i!==0) k.box(x,2.42,.02,.36,4.54,.55,dark,'wood');
      if(Math.abs(i)===1) {
        k.win(x,6.63,.31,2.04,2.35,dark,0x766357,3);
        k.win(x,2.51,.15,1.86,2.09,dark,0x433d37,3);
      }
    }
    for(const s of pair) k.beam(s*(span/2-.14),4.61,.15,s*(span*.26),8.43,.15,.23,dark,'wood');
    for(const y of [4.57,8.53]) k.box(0,y,.15,span+.64,.35,.47,dark,'wood');
  }));
  k.roof(0,8.59,-1.22,15.18,5.3,14.35,0x99533f,'tile',0);
  k.roof(-2.33,8.6,3.62,7.38,4.23,7.74,0x99533f,'tile',0,pi/2);
  const gable=(h:number,r:number)=>{
    k.face([[-r,8.65,0],[r,8.65,0],[0,8.65+h,0]],0xd7bf99,'plaster');
    for(const s of pair) k.beam(0,8.65+h,.12,s*r,8.65,.12,.31,dark,'wood');
    for(let j=-1;j<=1;j++) k.box(j*r*.41,8.66+h*(j?.28:.49),.12,.28,h*(j?.58:.99),.24,dark,'wood');
    k.box(0,8.65,.12,2*r,.33,.31,dark,'wood');
  };
  for(const s of pair) {
    k.at(s*7.61,0,-1.22,s*pi/2,()=>gable(5.25,7.11));
    for(let j=0;j<3;j++) {
      const z=4.65-j*1.76;
      k.drum(8*s,1.1,z,1.57,1.84,0x815437,'wood',1.62,10);
      if(k.near) for(const y of [.57,1.62]) k.drum(8*s,y,z,1.68,.14,steel,'metal',1.68,10);
    }
    beds(k,5*s,.22,7.36,3.43,1.14);
  }
  k.at(-2.33,0,7.34,0,()=>gable(4.19,3.82));
  k.box(4.23,12.36,-4.28,1.43,6.13,1.61,0x7d5746,'brick');
  k.box(4.23,15.49,-4.28,1.71,.36,1.84,dark,'stone');
  awning(k,5,4.36,2.14,dark);
}

// Rounded shop windows: clip the cylindrical skin to the outside of the
// rectangular room. Splitting at each wall keeps the ends flush at any LOD.
function storefront(k:Sculpt,x:number,y:number,z:number,d:number,h:number,c:number,glass:boolean,n:number) {
  const skin=glass?'glass':'metal';
  if(!k.open) return k.drum(x,y,z,d,h,c,skin,d,n);
  const steps=k.near?n:8;
  const p=(j:number):Point=>[x+d*.5*Math.sin(j*pi*2/steps),y-h/2,z+d*.5*Math.cos(j*pi*2/steps)];
  const raised=([a,b,c]:Point):Point=>[a,b+h,c];
  for(let j=0;j<steps;j++) {
    const a=p(j), b=p(j+1), dx=b[0]-a[0], dz=b[2]-a[2];
    const left=(7.32*Math.sign(x)-a[0])/dx, front=(5.92*Math.sign(z)-a[2])/dz;
    const cuts=[0,1,left,front].filter(t=>t>=0 && t<=1).sort((a,b)=>a-b);
    const at=(t:number):Point=>[a[0]+t*dx,a[1],a[2]+t*dz];
    for(let i=1;i<cuts.length;i++) {
      const t=cuts[i-1],u=cuts[i], v=at((t+u)/2);
      if(u-t<1e-5 || (Math.abs(v[0])<7.32 && Math.abs(v[2])<5.92)) continue;
      k.face([at(t),at(u),raised(at(u)),raised(at(t))],c,skin);
    }
  }
}

export function bubble(k:Sculpt) {
  plaza(k,1,0xd6c6b8);
  approach(k,1,6,3.49);
  lobby(k,14.84,12.15,6,white,0x799aa0,'glass');
  const {box,near}=k;
  for(const s of pair) {
    storefront(k,4.98*s,2.24,4.13,6.15,4.03,0x72afb2,true,20);
    for(const y of [.66,4.4]) storefront(k,4.98*s,y,4.13,6.56,.67,y===.66?0xca90ac:white,false,20);
    dome(k,4.98*s,4.57,4.13,3.07,3.58,s>0?0xc591ae:0x9fbaba,'glass',white,false);
    dome(k,4.14*s,4.58,-2.86,4.17,4.76,s>0?0x9ebfc7:0xd19cb0,'glass',white,false);
    k.drum(4.14*s,4.42,-2.86,8.65,.69,white,'plaster',8.65,20);
    storefront(k,4.14*s,2.26,-2.86,8.12,4.12,teal,true,20);
    if(near) {
      for(let j=-3;j<=3;j++) {
        const a=j*.45;
        if(k.open && Math.abs(4.98*s+3.09*Math.sin(a))<7.4 && 4.13+3.09*Math.cos(a)<6) continue;
        box(4.98*s+3.09*Math.sin(a),2.52,4.13+3.09*Math.cos(a),.12,3.52,.18,white,'metal',a);
      }
    }
  }
  k.drum(0,4.69,.22,6.42,.45,white,'plaster',6.42,20);
  for(let i=0;i<5;i++) {
    const d=4.53-i*.87;
    k.drum(.22*Math.sin(i),5.41+i*.94,.22,d,1.31,i%2?0xf09db6:0xffe6d9,'plaster',d-.77,16);
  }
  k.ball(.25,9.93,.19,.91,.92,.89,0xc74767,'metal');
  awning(k,6,4.32,1.84,white);
}

export function diner(k:Sculpt) {
  plaza(k,1);
  approach(k,1,6,3.8);
  const red=0xb13436;
  lobby(k,15.27,12.12,6,silver);
  for(const s of pair) for(const t of pair) {
    storefront(k,s*6.92,2.29,t*5.31,2.73,4.15,steel,true,12);
    for(const [y,d,h,c] of [[.85,2.97,1.28,silver],[1.5,2.98,.16,red],[3.85,3,.32,red],[4.3,3.14,.57,silver]])
      storefront(k,s*6.92,y,t*5.31,d,h,c,false,12);
  }
  sides(k,15.33,12.21,(w,f)=>{
    for(const [y,h,c] of [[.52,.4,steel],[1.06,.79,silver],[1.53,.17,red],[3.77,.25,red],[4.26,.69,silver]]) {
      if(!f && y<2) for(const s of pair) k.box(s*(w+3.16)/4,y,.16,(w-3.16)/2,h,.58,c,'metal');
      else k.box(0,y,.16,w,h,.58,c,'metal');
    }
    if(k.near) for(let j=0;j<3;j++) {
      if(!f) for(const s of pair) k.box(s*(w+3.19)/4,.81+j*.25,.47,(w-3.19)/2,.064,.082,red,'metal');
      else k.box(0,.81+j*.25,.47,w,.064,.082,red,'metal');
    }
  });
  k.box(0,4.74,0,15.59,.48,12.73,red,'metal');
  k.box(0,5.16,0,15.39,.45,12.52,silver,'metal');
  for(const s of pair) k.hvac(4.24*s,5.39,0);
  awning(k,6,5.03,1.97,silver,4.07);
  k.box(0,4.31,7.05,4.93,.14,1.99,red,'metal');
}

export function arcade(k:Sculpt) {
  plaza(k,1,0x2a253d,'metal');
  approach(k,1,1,3.6);
  lobby(k,16,8,1,0x2d233b);
  parapet(k,0,8.17,-3,16.45,8.47,steel);
  k.box(0,6.29,-3,16,3.83,8,0x272235,'metal');
  const neon=[0x4fd4ec,0x84e88c,0xcf59b9];
  for(let j=-1;j<=1;j++) {
    const c=neon[j+1],x=j*5.42;
    k.box(x,7.46,2.15,5.18,1.36,3.27,0x35284e,'metal');
    k.box(x,7.53,3.83,4.79,.79,.11,steel,'metal');
    for(let t=-2;t<=2;t++) k.box(x+t*.78,7.51,3.94,.39,.45,.17,c,'lit',0,0,-.52);
    if(!j) {
      k.box(0,5.59,1.27,4.52,1.97,.48,c,'lit');
      k.box(0,5.59,1.53,3.87,1.63,.15,0x152744,'metal');
      for(const s of pair) k.box(s*2.12,2.29,1.26,.14,4.13,.14,c,'lit');
      continue;
    }
    k.box(x,3.2,2.08,4.87,6.37,3.61,0x241d35,'metal');
    k.box(x,4.69,4.04,4.44,3.79,.41,0x57497c,'metal',0,-.19);
    k.box(x,4.88,4.29,4.08,3.28,.13,0x2a526f,'pool',0,-.19);
    k.box(x,2.67,4.46,4.99,.64,2.72,0x35294d,'metal');
    k.box(x,2.67,5.85,4.99,.11,.14,c,'lit');
    k.drum(x-1.11,3.32,5,.13,.71,silver,'metal');
    k.ball(x-1.11,3.77,5,.51,.51,.51,0xff3d48,'metal');
    for(let i=0;i<3;i++) k.drum(x+.41+i*.5,3.03,5,.36,.15,neon[i],'lit',.36,8);
    k.drum(x,1.55,7.41,1.74,.34,c,'metal');
    for(const s of pair) for(const t of pair) k.box(x+.55*s,.84,7.41+.55*t,.12,1.27,.12,steel,'metal');
    if(k.near) for(let i=0;i<8;i++) {
      k.beam(j*8.08,3.74,-2,j*8.08,1.1+.92*i,-6.96,.14,neon[i%3],'lit');
      k.box(x-1.63+i*.46,4.64+.65*Math.sin(i),4.51-.115*Math.sin(i),.32,.32,.14,neon[i%3],'lit');
    }
  }
}
