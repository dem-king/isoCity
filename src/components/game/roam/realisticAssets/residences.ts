import type { Builder } from './geometry';
import type { Point, Sculpt } from './kit';

const light = 0xe9e6da, silver = 0xb4bdc1, steel = 0x45535e, dark = 0x2c3c4a;
const glass = 0x557891, bronze = 0xb58a5a, green = 0x597c38, stone = 0xc3bbac;
const pi = Math.PI, signs = [-1,1];

// The standard apartment lobby is also the removable room envelope for the special residences.
function plaza(k: Sculpt, finish = steel) {
  const {box,near,win,tree} = k;
  box(0,.068,0,39.6,.136,39.6,stone,'pave');
  box(0,.185,14.1,5.4,.155,11.38,0xe2d6c3,'stone');
  if (!k.open) {
    box(0,2.18,0,19.04,4.36,17,finish,'stone');
    win(0,1.77,8.52,2.5,3.03,bronze,0x324957);
    if (near) for (const s of signs) box(s*.32,1.61,8.76,.086,.78,.155,bronze,'metal');
  }
  for (const s of signs) {
    box(15.6*s,.24,15,6.58,.27,7.44,0x799456,'grass');
    box(15.6*s,.44,-16.5,6.5,.63,4.9,green,'leaf');
    tree(s*15.3,.33,15.2,s>0 ? 6.7 : 5.2);
    tree(s*15.72,.35,-16.4,6.9);
    if (!near) continue;
    win(s*5.87,2.15,8.52,6,3.35,silver,glass,4);
    k.at(s*9.52,0,0,s*pi/2,()=> win(0,2.14,0,15,3.41,silver,glass,8));
    k.at(0,0,-8.5,pi,()=> win(s*4.85,2.14,0,7.8,3.23,silver,glass,4));
    box(s*2.7,2.14,10.8,.29,4.08,.29,finish,'metal');
    for (let j=0;j<3;j++) {
      box(s*3.47,.65,13.3+2.42*j,.28,1.05,.28,steel,'metal');
      box(s*3.47,1.14,13.3+2.42*j,.291,.21,.291,0xffdda2,'lit');
    }
    for (let j=0;j<5;j++) k.ball(s*(12.67+j*1.23),.91,17.92,1.86,1.44,1.82,j%2 ? 0x729149 : green);
  }
  for(const s of signs) {
    if(k.near) {
      box(s*8.46,.31,16.9,5.48,.48,1.44,0xd1c7b5,'stone');
      box(s*8.46,.64,16.9,5.24,.42,1.26,green,'leaf');
      box(s*17.77,.28,-1.7,1.62,.45,23.48,0x67854c,'grass');
      for(const j of [-7,6]) k.tree(s*17.54,.48,j,4.35);
      for(let j=0;j<4;j++) k.ball(s*(6.38+j*1.34),.84,16.82,1.81,1.4,1.7,j%2 ? 0x759845:0x50703b);
    }
  }
  box(0,4.38,0,20,.36,18.1,light,'concrete');
  box(0,3.87,10,6.38,.29,3.8,finish,'metal');
  box(0,3.7,11.42,5.5,.09,.16,0xffdeb0,'lit');
}

function parapet(k: Sculpt, x: number,y: number,z: number,w: number,d: number,tint=light) {
  k.box(x,y,z,w,.3,d,0x82898a,'concrete');
  for(const s of signs) {
    k.box(x+s*w/2,y+.3,z,.25,.71,d+.2,tint);
    k.box(x,y+.3,z+s*d/2,w,.71,.25,tint);
  }
}

// Main sprite: recessed central slot, glazed corners and staggered roof plant.
function harbour(k: Sculpt) {
  plaza(k);
  const {box,near} = k, h=3.2, n=16, base=4.5, top=base+n*h;
  box(0,base+n*h/2,0,21.3,n*h,18.9,glass,'curtain');
  for (let face=0;face<4;face++) k.at(0,0,0,face*pi/2,()=>{
    const z=face%2 ? 10.69 : 9.49;
    const w=face%2 ? 18.9 : 21.3;
    box(0,base+n*h/2,z,7.02,n*h,.64,0x46647d,'curtain');
    for (const s of signs) {
      box(s*3.72,base+n*h/2,z+.32,.42,n*h,.88,face%2 ? dark : light,'metal');
      if (near) {
        for(let i=1;i<=3;i++) box(s*i,base+n*h/2,z+.35,.095,n*h,.13,steel,'metal');
        box(s*(w*.5-.34),base+n*h/2,z,.33,n*h,.38,steel,'metal');
      }
    }
    for (let i=0;i<n;i++) {
      const y=base+i*h;
      if (near) box(0,y+.08,z+.29,w,.185,.29,steel,'metal');
      if (face%2) continue;
      for(const s of signs) {
        box(s*7.52,y+.13,z+.85,6.96,.29,2.35,i%3 ? silver : light,'concrete');
        if(!near) continue;
        box(s*7.52,y+.85,z+1.94,6.86,1.02,.083,0x628493,'metal');
        box(s*7.52,y+1.42,z+1.96,6.92,.1,.11,dark,'metal');
        for(const t of [-1,0,1]) box(s*7.52+3.36*t,y+.85,z+1.98,.09,1.15,.11,steel);
        box(s*10.91,y+.88,z+1,.08,1.2,1.92,silver,'metal');
        if ((i+face+(s===1 ? 1 : 0))%3===0) {
          box(s*9.26,y+.59,z+.82,1.74,.65,.82,0x84634c);
          k.ball(s*9.26,y+1.16,z+.88,1.85,1.11,.96,green);
        }
      }
    }
  });
  parapet(k,0,top,0,22.17,20.44);
  box(0,top+1.9,-1,18.1,3.8,14,glass,'curtain');
  parapet(k,0,top+3.8,-1,18.5,14.6);
  box(0,top+3.21,0,7.4,6.5,19.76,steel,'metal');
  parapet(k,0,top+6.46,0,7.6,19.93);
  for (const s of signs) {
    k.hvac(6*s,top+4,-4.67);
    k.hvac(1,top+6.65,4.4*s);
    box(s*7.6,top+.95,8.17,5.8,1.2,2.29,green,'leaf');
  }
}

// Irregular cantilevered planters and trailing plants at alternate corners.
function forest(k: Sculpt) {
  plaza(k,0x69716a);
  const {box,near,ball}=k;
  const n=14, h=3.3, top=4.5+n*h;
  box(0,4.5+n*h/2,0,16.9,n*h,16.9,0x3c5559,'curtain');
  for(let f=0;f<4;f++) k.at(0,0,0,f*pi/2,()=>{
    for (const x of [-7.8,-3.6,3.6,7.8]) box(x,4.5+n*h/2,8.51,.63,n*h,.61,steel,'metal');
    for(let i=0;i<n;i++) {
      const y=4.5+i*h, sign=(f+i)%2 ? 1 : -1;
      const x=sign*(i%3===0 ? 3.2 : 5.4), w=i%3===0 ? 14.19 : 10.9;
      box(x,y,9.81,w,.36,4.23,0xccd0b9,'concrete');
      if (near) box(x,y+.52,11.26,w-.12,.92,1.19,0x53624c,'stone');
      if (!near) {
        box(x,y+1.54,11,w-.27,1.67,1.67,i%2 ? green : 0x446639,'leaf');
        continue;
      }
      box(x,y+1.35,10.63,w,.11,.14,steel);
      for(let j=0;j<4;j++) {
        const u=x+w*(j/4-.375), tall=((j+i*3+f)%5===0);
        const t=tall ? 2.85 : 1.18+.63*Math.sin(j+f+i);
        const color=[0x47632e,0x779240,0x355935,0x658442][(i+j+f)%4];
        if (tall) box(u,y+1.86,11.43,.154,2.27,.15,0x866041,'wood');
        ball(u,y+.91+.45*t,11.44,3.57,t,2.23,color);
        if ((j+i)%3===0) ball(u,y+.52,12.05,1.34,2.18,1.15,color);
      }
    }
  });
  parapet(k,0,top,0,17.62,17.62);
  for(const s of signs) {
    box(s*7.66,top+1,0,1.83,1.47,16.4,green,'leaf');
    box(0,top+1,s*7.62,14.18,1.47,1.92,0x709247,'leaf');
    k.hvac(s*2.23,top+.21,-3.7,1.41);
    box(s*2.75,top+.72,1.9,5.25,.25,5,0x4d6370,'solar',0,-.17);
  }
}

// Extrude a curved section with the same profile at both ends. The end caps close
// over the roof and the underside, so the white ribs read from street level too.
function arch(k: Sculpt,x: number,w: number,curve: [number,number][],t: number,c: number) {
  const point=(i: number,s: number,inset: number):Point=>{
    const [y,z]=curve[i];
    const a=curve[Math.max(0,i-1)], b=curve[Math.min(curve.length-1,i+1)];
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    return [x+s*w/2,y+Math.sin(angle)*inset,z-Math.cos(angle)*inset];
  };
  for(let i=1;i<curve.length;i++) {
    for(const j of [0,t]) {
      const quad = [point(i-1,-1,j),point(i-1,1,j),point(i,1,j),point(i,-1,j)];
      k.face(j ? quad.reverse() : quad,c,'metal');
    }
    for (const s of signs) {
      const quad=[point(i-1,s,0),point(i-1,s,t),point(i,s,t),point(i,s,0)];
      k.face(s===1 ? quad : quad.reverse(),c,'metal');
    }
  }
  for (const i of [0,curve.length-1]) {
    const quad = [point(i,-1,0),point(i,1,0),point(i,1,t),point(i,-1,t)];
    k.face(i ? quad : quad.reverse(),c);
  }
}

// Timber winter gardens on a lens-shaped profile, capped by a barrel skylight.
function lens(k: Sculpt) {
  plaza(k,bronze);
  const {box,near}=k, count=15, pitch=3.2;
  const depth=(i:number)=>8.4+5.58*Math.sin(Math.PI*(i+.33)/(count+.55));
  for (let i=0;i<count;i++) {
    const y=4.45+i*pitch, d=depth(i);
    box(0,y+pitch/2,0,15.27,pitch,2*d-4,0x725742,'wood');
    box(0,y,0,15.96,.37,2*d,0xe6ca96,'stone');
    if(!near) continue;
    for(const s of signs) {
      k.at(0,0,0,s>0 ? 0 : pi,()=>{
        box(0,y+1.6,d-1.94,14.9,2.86,.185,0x486570,'curtain');
        if (i===11 || i===12) {
          box(0,y+1,d-.65,14.63,1.31,.91,green,'leaf');
          for(let j=0;j<7;j++) k.ball(2*j-6,y+1.5,d-.52,2.65,1.23,1.28,j%2 ? 0x7d9954:green);
        }
        box(0,y+.82,d-.24,15.1,1.13,.089,0x826b52,'metal');
        box(0,y+1.43,d-.24,15.3,.09,.16,light,'metal');
        for(let x=-6;x<=6;x+=3) box(x,y+1.6,d-.47,.21,3.2,.24,bronze,'wood');
      });
      k.at(s*7.66,0,0,s*pi/2,()=>{
        box(0,y+1.6,0,d*2-4.1,2.77,.18,0x587383,'curtain');
        for (const x of signs) box(x*(d-2.15),y+1.6,.15,.23,3.2,.22,bronze,'metal');
      });
    }
  }
  const path:[number,number][]=[];
  for(let i=0;i<=count;i++) path.push([4.3+i*pitch,depth(i)+.31]);
  for(let i=1;i<12;i++) path.push([4.3+count*pitch+4.4*Math.sin(i*pi/12), (depth(count)+.31)*Math.cos(i*pi/12)]);
  for(let i=count;i>=0;i--) path.push([4.3+i*pitch,-depth(i)-.31]);
  for(const s of signs) {
    arch(k,s*7.95,.87,path,.72,light);
    box(s*8.01,28.43,0,.81,48.8,3.58,0x354854,'glass');
    if(near) for(const b of signs) box(s*8.53,28.4,b*1.88,.5,49,.39,bronze,'wood');
  }
  arch(k,0,15.54,path.slice(count,count+13),.44,0x5f7985);
  if(near) for(let j=-3;j<=3;j++) arch(k,2*j,.16,path.slice(count,count+13),.18,silver);
}

function bridge(k: Sculpt) {
  plaza(k,steel);
  const {box,near}=k;
  for(const x of signs) for(const z of signs) {
    const count=z<0 ? 4 : x<0 ? 3 : 2;
    k.at(x*10.73,0,z*10.73,0,()=>{
      // The corner lobbies wrap around the rectangular room without covering it.
      box(1.81*x,2.3,0,5.74,4.6,9.36,steel,'curtain');
      box(-2.87*x,2.3,1.28*z,3.62,4.6,6.8,steel,'curtain');
      for (let i=0;i<count;i++) {
        const y=4.46+i*9.6, w=i%2 ? 10.5 : 11.68;
        box(0,y+4.8,0,w,9.6,w,0x667c89,'curtain');
        box(0,y+.24,0,w+.57,.55,w+.57,light);
        if (near) for (let f=0;f<4;f++) k.at(0,y,0,f*pi/2,()=>{
          for(const j of [-2,-1,0,1,2]) box(j*(w-.58)/4,4.8,w/2+.11,.39,9.6,.42,light,'stone');
          for(const j of [1,2,3]) box(0,j*3.2,w/2+.12,w,.25,.34,silver);
        });
      }
      const top=4.46+count*9.6;
      parapet(k,0,top,0,11.51,11.51);
      k.hvac(-1.25,top+.31,1.71);
      k.tree(2.62,top+.28,-2.61,4.68);
    });
  }
  // Alternate connected floors leave the central court open to the sky.
  for (let f=0;f<4;f++) k.at(0,0,0,f*pi/2,()=>{
    const y=[14.06,4.46,23.66,14.06][f];
    box(0,y+3.2,10.73,11.3,6.4,7.85,glass,'curtain');
    for(const j of [0,6.4]) box(0,y+j,10.73,11.6,.39,8.41,light);
    if(near) for(let i=-2;i<=2;i++) box(i*2.3,y+3.2,14.77,.25,6.4,.27,silver);
    box(0,y+7.03,10.8,11.36,1.04,5.38,green,'leaf');
    if(near) for(let i=-2;i<=2;i++) k.ball(i*2.12,y+7.51,10.72,3,2.49,3.3,0x72934b);
  });
}

// Rounded rectangular rings, with +z at theta=0 and increasing theta towards +x.
type Ring = (angle:number,t:number,offset:number) => Point;
function envelope(k:Sculpt,ring:Ring,segments:number,floors:number,balcony:boolean) {
  const {face,near}=k;
  const contour=(t:number,o:number)=>Array.from({length:segments},(_,j)=>ring(2*pi*j/segments,t,o));
  for (let i=0;i<floors;i++) {
    const t=i/floors,u=(i+1)/floors;
    const a=contour(t,0),b=contour(u,0);
    for(let j=0;j<segments;j++) {
      const l=(j+1)%segments;
      face([a[j],a[l],b[l],b[j]],0x557c96,'curtain');
      if(near && j%2===0) k.beam(...a[j],...b[j],.11,silver,'metal');
    }
    const l=contour(t,balcony?1.54:.23),h=contour(t+.005,balcony?1.54:.23);
    const guard=contour(t+.027,1.52);
    for(let j=0;j<segments;j++) {
      const n=(j+1)%segments;
      face([l[j],l[n],h[n],h[j]],balcony?light:silver,'metal');
      if (!near) continue;
      face([l[n],l[j],a[j],a[n]],0x797e7e);
      face([h[j],h[n],a[n],a[j]],0x65727c);
      if (balcony) {
        face([h[j],h[n],guard[n],guard[j]],0x7797a0,'metal');
        if (j%2===0) k.beam(...h[j],...guard[j],.09,steel,'metal');
      }
    }
  }
  face(contour(1,0),0x6e7881,'concrete');
  face(contour(0,0).reverse(),silver);
}

function petal(k:Sculpt) {
  plaza(k,0x697984);
  const {near,box}=k, count=16;
  const ring:Ring=(a,t,o)=>{
    const curve=Math.sin(pi*t);
    const s=Math.sin(a), c=Math.cos(a);
    const power=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.55);
    return [power(s)*(10+1.03*curve+o),4.47+52.8*t,power(c)*(8.95+.64*curve+o)];
  };
  envelope(k,ring,near?24:12,count,true);
  // A pair of continuous load-bearing shells curve over a glazed roof.
  for (const s of signs) {
    const path:[number,number][]=[];
    for (let j=0;j<=32;j++) {
      const t=j/32;
      const a=t*pi;
      const elevation=.33+59.87*Math.pow(Math.sin(a),.34);
      const waist=Math.min(1,Math.abs((elevation-29)/32));
      const radius=12.92+1.85*waist*waist;
      path.push([elevation,radius*Math.sign(Math.cos(a))*Math.min(1,Math.pow(Math.abs(Math.cos(a)),.54)*1.74)]);
    }
    // Distribute samples along the sides as well as over the crown.
    path.splice(1,0,[4.44,14.13],[10,13.66],[18,13.18]);
    path.splice(-1,0,[18,-13.18],[10,-13.66],[4.44,-14.13]);
    arch(k,s*4.05,1.29,path,.98,0xe5e5dd);
    box(0,30.6,s*11.69,7.23,53.3,.61,0x36536d,'curtain');
    box(s*11.77,30.6,0,1.37,53.2,4.32,steel,'metal');
    for (const a of signs) box(s*12.61,30.6,a*2.08,.41,53.2,.36,silver,'metal');
    box(s*7.37,57.91,0,3.54,1.34,11.48,green,'leaf');
    if(near) for(let j=0;j<7;j++) k.ball(s*7.41,58.62,j*1.52-4.6,2.4,1.53,2.26,0x648545);
  }
  const cap:[number,number][]=[];
  for(let i=0;i<=12;i++) cap.push([57.09+2.55*Math.sin(pi*i/12),8.52*Math.cos(pi*i/12)]);
  arch(k,0,7.6,cap,.24,0x416380);
  if(near) for(let i=-2;i<=2;i++) arch(k,i*1.28,.13,cap,.08,silver);
}

function orbit(k:Sculpt) {
  plaza(k);
  const {near,face}=k;
  const ring:Ring=(a,t,o)=>{
    const r=9.16+3.06*Math.sin(pi*t);
    const power=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.53);
    return [power(Math.sin(a))*(r+o),4.46+t*48,power(Math.cos(a))*(r*.87+o)];
  };
  envelope(k,ring,near?32:12,15,false);
  // Four swept braces are true four-sided ribbons. Neighbouring strips converge at
  // opposite ends of each elevation, forming the asymmetric white exoskeleton.
  for(let j=0;j<4;j++) {
    const h=near?36:14;
    const edge=(i:number,s:number,d:number)=>{
      const t=i/h, u=j%2 ? 1-t : t;
      const a=j*pi/2 + Math.PI*.50 + (u-.5)*1.58 + s*(.045+.135*Math.abs(2*t-1)**3);
      const pt=ring(a,t,d+(1-t)**9*2.7);
      pt[1] -= (1-t)**10*4.21;
      return pt;
    };
    for(let i=0;i<h;i++) {
      for (const d of [.15,1.18]) {
        const panel=[edge(i,-1,d),edge(i,1,d),edge(i+1,1,d),edge(i+1,-1,d)];
        face(d===1.18 ? panel : panel.reverse(),light,'metal');
      }
      for(const s of signs) {
        const cheek=[edge(i,s,1.18),edge(i,s,.15),edge(i+1,s,.15),edge(i+1,s,1.18)];
        face(s>0?cheek:cheek.reverse(),silver,'metal');
      }
    }
  }
  for(const s of signs) k.hvac(s*2.62,52.49,-.35,1.67);
  const n=near ? 40 : 12;
  for(let i=0;i<n;i++) {
    const a=i*2*pi/n, b=(i+1)*2*pi/n;
    const A=ring(a,1,1.21),B=ring(b,1,1.21);
    const C=ring(b,1,-.28),D=ring(a,1,-.28);
    face([A,B,C,D],light);
    face([A,[A[0],51.83,A[2]],[B[0],51.83,B[2]],B],light);
  }
}

// A shallow reveal with four bevelled returns, a recessed pane and a projecting sill.
// On the far mesh the opening is reduced to its glazing on the solid wall.
function reveal(k:Sculpt,x:number,y:number,z:number,w:number,h:number,frame:number,glass:number) {
  function corners(a:number,b:number,d:number): Point[] {
    return [[x-a,y-b,z+d],[x+a,y-b,z+d],[x+a,y+b,z+d],[x-a,y+b,z+d]];
  }
  const pane=corners(w/2,h/2,.045);
  k.face(pane,glass,'glass');
  if(!k.near) return;
  const outer=corners(w/2+.102,h/2+.12,.166);
  const lip=corners(w/2+.102,h/2+.12,-.05);
  for(let i=0;i<4;i++) {
    const j=(i+1)%4;
    k.face([outer[i],outer[j],pane[j],pane[i]],frame,'metal');
    k.face([lip[i],lip[j],outer[j],outer[i]],frame);
  }
  if (w>1.5) k.box(x,y-h/2-.078,z+.14,w+.34,.121,.34,frame,'stone');
}

function brick(k:Sculpt) {
  const {box,near}=k, terra=0xb36a52;
  plaza(k,terra);
  box(0,10.92,-.13,32.2,12.96,16.91,terra,'brick');
  for(const s of signs) {
    box(s*13.12,8.75,1,6.86,17.41,18.76,terra,'brick');
    box(s*12.82,17.62,1,7.96,.52,19.12,stone,'stone');
    box(s*12.82,.54,11.93,6.1,.72,1.41,green,'leaf');
    for(const f of [0,1,2,3]) k.at(0,0,0,pi/2*f,()=>{
      if(f===0 || f===2) {
        for(let i=0;i<5;i++) {
          const y=i ? 6.12+(i-1)*3.2 : 2.16;
          for(let j=0;j<2;j++) {
            reveal(k,s*(10.61+3.68*j),y,10.41-(f===2?2:0),1.85,2.19,light,glass);
            if(i>0) reveal(k,s*(4.42+j*3.01),y,f===2 ? 8.65 : 8.34,1.85,2.19,light,glass);
          }
          if(!i || f===2) continue;
          box(s*14.27,y-1.42,11.2,5.25,.25,2.21,stone);
          if(near) {
            k.rail(s*14.27,y-1.3,12.21,5.25,1.17);
            for(const a of signs) k.at(s*14.27+a*2.58,y-1.31,11.22,a*pi/2,()=>k.rail(0,0,0,2.02));
          }
        }
      } else {
        for(let i=0;i<5;i++) for(const x of [2.91,6.53]) reveal(k,s*x,i ? 6.09+(i-1)*3.2 : 2.13,16.58,1.79,2.06,light,glass);
      }
    });
    k.hvac(s*11.9,17.92,-2,1.47);
  }
  for(const f of [0,2]) k.at(0,0,0,f*pi/2,()=>{
    box(0,10.92,8.65,5.39,12.87,.42,glass,'curtain');
    for(const s of signs) box(s*2.78,10.92,8.76,.36,13,.44,stone);
  });
  parapet(k,0,17.55,0,32.55,17.62,stone);
}

function blocks(k:Sculpt) {
  const {box,near}=k;
  plaza(k,0x669eab);
  // Each infill wing has a separate footprint, roof and street line.
  const lots=[
    [-11.9,4.3,8.5,15,7,0xdc8568,1],[12.3,6.9,7.6,12.6,4,0x759dbc,0],
    [-11.2,-9.6,9,10.7,6,0xc09879,0],[11.3,-8.6,9.1,14.4,8,0xe0b761,0],
    [-3,-11.68,7.3,8.1,9,0x7190af,1],[4.2,-10.78,6.6,9.3,5,0xc96b4e,0],
    [-4.7,6.1,5.92,5.12,3,0x83a6a4,0],[5.3,6.6,6.1,4.4,4,0x829eaa,1],
  ];
  for(const [x,z,w,d,n,c,pitched] of lots) {
    const base=4.51;
    if(Math.abs(x)>9) {
      const ext=w/2+Math.abs(x)-9.54;
      box(Math.sign(x)*(9.54+ext/2),2.35,z,ext,4.4,d,c,'plaster');
      k.at(Math.sign(x)*(Math.abs(x)+w/2),0,z,Math.sign(x)*pi/2,()=>k.win(0,2.3,0,d-1.6,3.07,bronze,glass,4));
      for(const s of signs) k.at(Math.sign(x)*(9.54+ext/2),0,z+d/2*s,s===1?0:pi,()=>k.win(0,2.3,0,ext-1,3.33,steel,glass));
    } else if(z<0) {
      const depth=-z+d/2-8.51;
      box(x,2.35,-8.51-depth/2,w,4.4,depth,c,'plaster');
    }
    const top=base+(n-1)*3.2;
    box(x,(base+top)/2,z,w,top-base,d,c,'plaster');
    for(let j=0;j<4;j++) k.at(x,0,z,j*pi/2,()=>{
      const span=j%2 ? d : w;
      const count=Math.floor(span/2.63);
      for(let f=base>4?1:0;f<n;f++) for(let i=0;i<count;i++) {
        const u=(i+.5-count/2)*(span/count);
        const v=(j%2 ? w : d)/2;
        const hidden=lots.some(([a,b,l,m,height])=>{
          const px=x+[u,v,-u,-v][j], pz=z+[v,-u,-v,u][j];
          return a!==x && Math.abs(px-a)<l/2+.28 && Math.abs(pz-b)<m/2+.28 && height>f;
        });
        if(!hidden) reveal(k,u,base+1.62+(f-1)*3.2,v,1.31,1.83,0x63554a,0x435762);
      }
    });
    if(pitched) {
      k.roof(x,top,z,d+.18,4.26,w+.18,c,'metal',0,pi/2);
      if(near) for(const s of signs) box(x+w*.25+.1,top+2.26,z+s*d*.159,Math.hypot(w/2,4.26)*.76,.17,d*.29,0x263e58,'solar',0,0,-Math.atan2(4.26,w/2));
    } else {
      parapet(k,x,top,z,w+.14,d+.12,stone);
      if(near) k.hvac(x,top+.2,z);
    }
  }
}

export const residences: Record<string,Builder> = {
  'normal:apartment_high': harbour,
  'dense:0:1': forest, 'dense:0:2': lens, 'dense:0:3': bridge,
  'modern:0:0': petal, 'modern:0:1': orbit,
  'extra:brick_apartments': brick, 'extra:color_block_homes': blocks,
};
