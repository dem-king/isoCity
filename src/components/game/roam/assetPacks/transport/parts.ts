import type { Sculpt, Skin } from '../../realisticAssets/kit';

export type K = Sculpt;
export const iron = 0x344953, zinc = 0x97abb2, cream = 0xeee8da, glass = 0x426b86;
export const oak = 0xb17b4b, teak = 0x805034, brass = 0xc98e42, gold = 0xffbf39;
export const white = 0xe9eff0, blue = 0x1d59a2, lamp = 0xffdea1, ink = 0x20333e;
export const curb = 0xb3b6b1, asphalt = 0x47535d, red = 0xc14032, sea = 0x247e81;
export const sides = [-1, 1], pi = Math.PI;
export const each = (count: number, fn: (i: number, t: number) => void) => {
  for (let i = 0; i < count; ++i) fn(i, i / Math.max(1, count - 1));
};

export function ground(k: K, size: number, c = curb, skin: Skin = 'pave', h = .16) {
  k.box(0, h/2, 0, size*20-.04, h, size*20-.04, c, skin);
}

// A threshold is the centre of the glazing at the front of a clear opening.
// Jambs and fanlight remain when the sliders retract into the side walls.
export function sliders(k: K, x: number, y: number, z: number, w: number, h: number, c = iron) {
  k.at(x,y,z,0,()=>{
    k.box(0,h+.14,0,w+.4,.28,.45,c,'metal');
    for (const s of sides) {
      k.box(s*(w/2+.1),h/2,0,.2,h,.44,c,'metal');
      if (k.open) continue;
      k.box(s*w/4,h/2,0,w/2-.02,h,.12,glass,'glass');
      if (k.near) {
        k.box(s*.05,h/2,.067,.095,h,.1,c,'metal');
        k.box(s*.22,h*.44,.14,.07,h*.3,.13,zinc,'metal');
        k.box(s*w/4,h*.58,.078,w/2-.02,.085,.03,cream);
      }
    }
    if (k.near) k.box(0,h+.135,.238,.38,.085,.05,0x80e4bc,'lit');
  });
}

// Railings deliberately use a small number of posts even on long spans.
export function fence(k: K, x: number, y: number, z: number, w: number,
                      h = 1.12, c = iron, yaw = 0, timber = false, pitch = 2.45) {
  const skin = timber ? 'wood' : 'metal', t = timber ? .165 : .09;
  k.at(x,y,z,yaw,()=>{
    k.box(0,h,0,w,t*1.25,t*1.55,c,skin);
    if(k.near) k.box(0,h*.45,0,w,t*.68,t*.7,c,skin);
    each((k.near ? Math.ceil(w/pitch) : 1)+1,(_,a)=>{
      k.box((a-.5)*(w-t),h/2,0,t,h,t,c,skin);
    });
  });
}

export function seat(k: K, x: number, y: number, z: number, w = 3.2, yaw = 0, c = oak) {
  k.at(x,y,z,yaw,()=>{
    for(const s of sides) k.box(s*w*.36,.193,0,.082,.384,.434,iron,'metal');
    k.box(0,.403,0,w,.094,.48,c,'wood');
    k.box(0,.693,-.24,w,.452,.076,c,'wood',0,-.12);
    if (k.near) {
      k.box(0,.718,-.2,w,.021,.014,teak);
      for(const s of sides) k.box(s*w*.36,.57,-.3,.07,.63,.064,iron,'metal',0,-.12);
    }
  });
}

export function beacon(k: K, x: number, y: number, z: number, h = 5, yaw = 0) {
  k.at(x,y,z,yaw,()=>{
    k.box(0,h/2,0,.13,h,.13,iron,'metal');
    k.box(0,h,.52,.36,.15,1.35,iron,'metal');
    k.box(0,h-.106,.78,.28,.091,.76,lamp,'lit');
    if(k.near) {
      k.box(0,.29,0,.3,.58,.3,zinc,'metal');
      k.beam(0,h-.72,0,0,h,.62,.067,iron,'metal');
    }
  });
}

// Barrel vault with real soffits, panel seams, intermediate purlins and edge ribs.
// Length along X. Rotate the local frame for a longitudinal train shed.
export function vault(k: K, x:number,y:number,z:number,length:number,span:number,rise:number,
                      color:number, frame:number, ribs = 5, glazed = true) {
  const half = span/2;
  const n = k.near ? 10 : 4;
  k.at(x,y,z,0,()=>{
    function arc(t:number) {
      const a = (t-.5)*2.35;
      return [rise*(Math.cos(a)-Math.cos(1.175))/(1-Math.cos(1.175)), half*Math.sin(a)/Math.sin(1.175)];
    }
    for(let i=0;i<n;i++) {
      const [a,b]=arc(i/n), [u,v]=arc((i+1)/n);
      k.box(0,(a+u)/2,(b+v)/2,length,.16,Math.hypot(u-a,v-b)+.02,color,
        glazed?'solar':'metal',0,-Math.atan2(u-a,v-b));
      if(k.near) {
        k.box(0,a,b,length,.21,.095,frame,'metal');
        each(ribs,(_,t)=>k.beam((length-.11)*(t-.5),a,b,(length-.11)*(t-.5),u,v,.177,frame,'metal'));
      }
    }
    for(const s of sides) k.box(0,-.06,s*half,length,.36,.32,frame,'metal');
  });
}

// Deliberately broken up into actual treads at walking distance.
export function flight(k:K,x:number,y:number,z:number,width:number,run:number,rise:number,
                       count:number,yaw=0,c=curb,wood=false) {
  k.at(x,y,z,yaw,()=>{
    count=Math.max(count,Math.ceil(rise/.18));
    const skin=wood?'wood':'concrete';
    if(k.near) each(count,(i)=>{
      const h=rise/count, top=(i+1)*h;
      k.box(0,top-h*.52,run*(1-(i+.5)/count),width,h*1.04,run/count+.012,c,skin);
    });
    const angle=Math.atan2(rise,run);
    const outer=width/2-.074;
    k.box(0,rise/2-(k.near ? .16 : 0),run/2,width-.14,.18,Math.hypot(run,rise),c,skin,0,angle);
    for(const s of sides) {
      const xx=s*outer;
      k.beam(xx,.05,run,xx,rise,0,.21,c,skin);
      k.beam(xx,1.03,run,xx,rise+1.03,0,.064,wood?teak:iron,skin);
      if(k.near) each(Math.ceil(run/1.35)+1,(_,t)=>k.box(xx,rise*t+.502,run*(1-t),.074,1.04,.085,wood?teak:iron,skin));
    }
  });
}

export function strip(k:K,x:number,y:number,z:number,w:number,d:number,c=white,yaw=0) {
  // Flat road markings face upward and cost two triangles.
  k.at(x,y,z,yaw,()=>k.face([[-w/2,0,d/2],[w/2,0,d/2],[w/2,0,-d/2],[-w/2,0,-d/2]],c));
}

export function flag(k: K, x:number, y:number,z:number, h:number, c:number) {
  k.box(x,y+h/2,z,.085,h,.085,zinc,'metal');
  const a=h*.95+y;
  for (const s of sides) {
    const points: [number,number,number][] = [[x,a,z],[x,a-1,z],[x+1.2,a-.93,z+.26],[x+1.2,a+.07,z+.26]];
    const tip: [number,number,number][] = [points[3],points[2],[x+2.18,a-.59,z+.1]];
    k.face(s>0?points:points.reverse(),c);
    k.face(s>0?tip:tip.reverse(),c);
  }
}

// Thin wheel / life ring in the XY plane. Four quad strips, including rim walls.
export function ring(k:K,x:number,y:number,z:number,r:number,t:number,c:number,n=12) {
  function pt(i:number,radius:number,depth:number):[number,number,number] {
    return [x+radius*Math.cos(2*pi*i/n),y+radius*Math.sin(2*pi*i/n),z+depth];
  }
  for(let i=0;i<n;++i) {
    for(const s of sides) {
      const d=s*t*.46;
      const a=[pt(i,r,d),pt(i+1,r,d),pt(i+1,r-t,d),pt(i,r-t,d)];
      k.face(s>0?a:a.reverse(),c);
      const b=s>0?r:r-t;
      const edge=[pt(i,b,d),pt(i,b,-d),pt(i+1,b,-d),pt(i+1,b,d)];
      k.face(edge,c);
    }
  }
}
