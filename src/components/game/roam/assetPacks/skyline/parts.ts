import type { Point, Sculpt, Skin } from '../../realisticAssets/kit';

export type { Point, Sculpt, Skin };
export const pi = Math.PI, pair = [-1, 1], white = 0xe7e6df, steel = 0x384750,
  silver = 0xadbcc3, blue = 0x547894, teal = 0x387183, bronze = 0xb48c57,
  cream = 0xd4c3a6, lawn = 0x839951, wood = 0x82563a, amber = 0xffc478;
export const greens = [0x537738, 0x75923e, 0x38683e, 0x8caa4c, 0x476732];

// +Z is always the street side. Reuse the same threshold for the shell and the room.
export const ground = .28, lobbyTop = 4.5;
export function plaza(k:Sculpt, size=2, tone=0xbcb8af, skin:Skin='pave') {
  k.box(0,.11,0,20*size-.36,.22,20*size-.36,tone,skin);
}
export function approach(k:Sculpt, size:number, z:number, w=4.8, x=0) {
  const d=size*10-.2-z;
  k.box(x,.25,z+d/2,w,.06,d,0xded7c7,'stone');
  if (k.near) for (const sign of pair) {
    k.box(x+sign*(w/2+.11),.25,z+d/2,.12,.07,d,steel,'metal');
    if(d>5) for(let j=1;j<=2;j++) {
      const u=x+sign*(w/2+.53), v=z+d*j/2.5;
      k.box(u,.72,v,.17,1,.17,steel,'metal');
      k.box(u,1.14,v,.183,.16,.183,amber,'lit');
    }
  }
}

export function sides(k:Sculpt, w:number, d:number, draw:(span:number,face:number)=>void) {
  for(let f=0;f<4;f++) {
    const a=pi*f/2, r=(f%2?w:d)/2;
    k.at(r*Math.sin(a),0,r*Math.cos(a),a,()=>draw(f%2?d:w,f));
  }
}

// A thin single-sided panel is used for glazing on a solid wall only.
export function panel(k:Sculpt,x:number,y:number,z:number,w:number,h:number,c=blue,skin:Skin='glass') {
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2;
  k.face([[l,b,z],[r,b,z],[r,t,z],[l,t,z]],c,skin);
}

export function entrance(k:Sculpt, z:number, width=2.5, height=2.9, frame=steel, x=0) {
  const y=ground+height/2;
  k.at(x,0,z,0,()=>{
    k.box(0,.25,-.21,width+.44,.06,.42,0xcac1ab,'stone');
    k.box(0,ground+height+.14,0,width+.53,.28,.46,frame,'metal');
    k.box(0,ground+height+.11,.241,width,.072,.036,amber,'lit');
    for(const s of pair) {
      k.box(s*(width/2+.096),y,0,.19,height,.31,frame,'metal');
      if(!k.open) {
        k.box(s*width/4,y,0,width/2,height,.11,0x354e5f,'glass');
        if(k.near) {
          k.box(s*.023,y,.07,.046,height,.075,frame,'metal');
          k.box(s*.2,1.61,.14,.065,.83,.116,bronze,'metal');
          k.box(s*width/4,.43,.075,width/2,.29,.068,frame,'metal');
          k.box(s*width/4,1.46,.06,width*.48,.05,.024,silver);
        }
      }
    }
  });
}

// Ground floor has no solid volume through the doorway. Keeping it hollow in both
// LODs also reserves the existing interior's 25.6 × 22 or 14.8 × 12 volume.
export function lobby(k:Sculpt, w:number, d:number, z:number, frame=steel,
                      wall=0x456272, skin:Skin='curtain',office=false) {
  const width=office?3.6:2.5, h=office?3.2:2.9;
  const mid=z-d/2, y=(lobbyTop+.22)/2;
  k.box(0,y,z-d+.12,w,4.28,.24,wall,skin);
  for(const s of pair) {
    const span=(w-width)/2;
    k.box(s*(w/2-.117),y,mid,.234,4.28,d-.34,wall,skin);
    k.box(s*(span+width)/2,y,z-.11,span,4.28,.22,wall,skin);
  }
  k.box(0,(lobbyTop+ground+h)/2,z-.11,width,lobbyTop-ground-h,.22,wall,skin);
  k.box(0,4.53,mid,w+.35,.22,d+.35,frame,'metal');
  entrance(k,z,width,h,frame);
  if (!k.near) return;
  k.at(0,0,mid,0,()=>sides(k,w,d,(span,f)=>{
    const count=Math.ceil(span/2.65);
    for(let i=0;i<count;i++) {
      const x=span*(i/count-.5);
      if(!f && Math.abs(x)<width/2+.22) continue;
      k.box(x,y,0,.112,4.29,.21,frame,'metal');
    }
    if(f) k.box(0,.41,0,span,.37,.31,frame,'stone');
    else for(const s of pair) k.box(s*(span+width)/4,.41,0,(span-width)/2,.37,.31,frame,'stone');
    k.box(0,3.56,0,span,.106,.17,frame,'metal');
  }));
}
export function awning(k:Sculpt,z:number,w:number,d:number,c=white,y=3.96,x=0) {
  k.box(x,y,z+d/2,w,.25,d+.22,c,'metal');
  k.box(x,y-.16,z+d-.14,w-.53,.084,.144,amber,'lit');
  if (k.near) for(const s of pair) {
    const a=x+s*(w/2-.48);
    if(d>2.65) k.box(a,y/2+.11,z+d-.4,.19,y-.22,.19,steel,'metal');
    else k.beam(a,y+.6,z,a,y,z+d-.21,.06,steel,'metal');
  }
}

export function parapet(k:Sculpt,x:number,y:number,z:number,w:number,d:number,c=white) {
  k.box(x,y,z,w,.32,d,0x8b9295,'concrete');
  if (!k.near) return;
  for(const s of pair) {
    k.box(x+s*w/2,y+.235,z,.22,.77,d+.21,c,'concrete');
    k.box(x,y+.235,z+s*d/2,w-.22,.77,.22,c,'concrete');
  }
}
export function beds(k:Sculpt,x:number,y:number,z:number,w:number,d:number,seed=0) {
  k.box(x,y+.27,z,w,.54,d,0xa49a86,'stone');
  k.box(x,y+.6,z,w-.19,.49,d-.19,greens[seed%5],'leaf');
  if (!k.near) return;
  const n=Math.ceil(Math.max(w,d)/1.83);
  for(let i=0;i<n;i++) {
    const off=(i+.5)/n-.5;
    k.ball(x+(w>d?w*off:0),y+.86,z+(w>d?0:d*off),
      w>d?2.36:w,1.04+.34*Math.sin(i+seed),w>d?d:2.36,greens[(seed+i)%5]);
  }
}
export function treeBed(k:Sculpt,x:number,z:number,h=6,base=.22) {
  const w=Math.min(4.3,h*.72);
  k.box(x,base+.14,z,w,.28,w,0x7d8f56,'grass');
  k.tree(x,base+.24,z,h,greens[Math.abs(Math.round(x+z))%5]);
}

export function bands(k:Sculpt,x:number,base:number,z:number,w:number,d:number,n:number,
                     glass=blue,c=silver,pitch=3.35,thick=.42) {
  const h=n*pitch;
  k.box(x,base+h/2,z,w,h,d,glass,'curtain');
  for(let i=1;i<=n;i++) {
    if(k.near || i%3===0 || i===n) k.box(x,base+i*pitch-thick/2,z,w+.47,thick,d+.47,c,'metal');
  }
  if(k.near) k.at(x,base,z,0,()=>sides(k,w,d,span=>{
    const bays=Math.round(span/2.4);
    for(let j=0;j<bays;j++)
      k.box(span*(j/bays-.5),h/2,0,.116,h,.24,c,'metal');
  }));
}

// Rings with unequal radii support metal glints and dark spandrels without
// a second solid shell. Theta increases from +Z towards +X.
export function ring(k:Sculpt, point:(i:number,t:number)=>Point, n:number, bottom:number, top:number,
                     color:number, skin:Skin='metal') {
  for(let j=0;j<n;j++)
    k.face([point(j,bottom),point(j+1,bottom),point(j+1,top),point(j,top)],color,skin);
}

export function dome(k:Sculpt,x:number,y:number,z:number,r:number,h:number,c:number,
                     skin:Skin='glass',frame=silver,ribs=true) {
  const n=k.near?20:10, m=k.near?7:4;
  const point=(j:number,t:number):Point=>{
    const a=2*pi*j/n, b=t*pi/(2*m), p=Math.cos(b)*r;
    return [x+Math.sin(a)*p,y+Math.sin(b)*h,z+Math.cos(a)*p];
  };
  for(let i=0;i<m;i++) {
    if(i===m-1) for(let j=0;j<n;j++) k.face([point(j,i),point(j+1,i),[x,y+h,z]],c,skin);
    else ring(k,point,n,i,i+1,c,skin);
    if(k.near && ribs) for(let j=0;j<n;j++) {
      if(j%2===0) k.beam(...point(j,i),...point(j,i+1),.124,frame,'metal');
      if(i%2===0) k.beam(...point(j,i),...point(j+1,i),.108,frame,'metal');
    }
  }
}

// Half-cylinder, ridge along Z. Triangular fans close both ends.
export function vault(k:Sculpt,x:number,y:number,z:number,w:number,h:number,d:number,c:number,
                      skin:Skin='metal',frame=silver,ends=c) {
  const n=k.near?16:8;
  const p=(j:number,v:number):Point=>[x-w*.5*Math.cos(pi*j/n),y+h*Math.sin(pi*j/n),z+v];
  for(let i=0;i<n;i++) {
    k.face([p(i,d/2),p(i+1,d/2),p(i+1,-d/2),p(i,-d/2)],c,skin);
    for(const s of pair) {
      const a=p(i,s*d/2),b=p(i+1,s*d/2),center:Point=[x,y,z+s*d/2];
      k.face(s>0?[a,center,b]:[a,b,center],ends,skin);
      if(k.near) k.beam(...a,...b,.2,frame,'metal');
    }
    if(k.near && i%2===0) k.beam(...p(i,d/2),...p(i,-d/2),.097,frame,'metal');
  }
  k.face([p(0,-d/2),p(n,-d/2),p(n,d/2),p(0,d/2)],c,skin);
}

