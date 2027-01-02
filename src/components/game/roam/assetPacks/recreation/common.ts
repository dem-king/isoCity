import type { Point, Sculpt, Skin } from '../../realisticAssets/kit';

export type { Point, Sculpt, Skin };
export type Plan = [number, number];
export const { PI, sin, cos, sqrt } = Math;
export const TAU = 2 * PI;
export const iron = 0x384950, steel = 0x80939a, ivory = 0xeee9d9, sand = 0xd8c298;
export const grass = 0x80a352, cedar = 0x995d3a, oak = 0xc28b58, paving = 0xb9b8ae;
export const aqua = 0x319fb5, foam = 0xd2faff, amber = 0xffc867, red = 0xc74536;
export const sides = [-1, 1] as const;

export function lot(k: Sculpt, size: number, c = grass, skin: Skin = 'grass') {
  k.box(0,.06,0,size*20-.04,.12,size*20-.04,c,skin);
}

// Points run clockwise from +Z as seen from below. The same edge order on
// adjacent rings lets a profile turn from vertical fascia to horizontal ledge.
export function polar(r: number, a: number): Plan { return [r*sin(a), r*cos(a)]; }
export function circle(r: number, y: number, n: number, x=0, z=0): Point[] {
  return Array.from({length:n}, (_,i) => [x+r*sin(TAU*i/n), y, z+r*cos(TAU*i/n)]);
}
export function join(k: Sculpt, a: Point[], b: Point[], c: number, skin: Skin, closed=true) {
  for (let i=0;i<a.length-(closed?0:1);i++) {
    const j=(i+1)%a.length;
    k.face([a[i],a[j],b[j],b[i]],c,skin);
  }
}
export function bead(k: Sculpt, path: Point[], t: number, c: number, skin: Skin='metal', closed=false) {
  for(let i=0;i<path.length-(closed?0:1);i++) k.beam(...path[i],...path[(i+1)%path.length],t,c,skin);
}
export function profile(k: Sculpt, sections: Plan[], c: number, skin: Skin='stone', n=k.near?28:12) {
  let prev=circle(...sections[0],n);
  for(const [r,y] of sections.slice(1)) {
    const next=circle(r,y,n);
    join(k,prev,next,c,skin);
    prev=next;
  }
}
export function disk(k: Sculpt,x:number,y:number,z:number,r:number,c:number,skin:Skin='plain',n=k.near?24:12) {
  k.face(circle(r,y,n,x,z),c,skin);
}
export function rim(k: Sculpt,x:number,y:number,z:number,r:number,t:number,c:number,skin:Skin='plain',n=k.near?28:12) {
  join(k,circle(r,y,n,x,z),circle(r-t,y,n,x,z),c,skin);
}
export function patch(k:Sculpt,x:number,y:number,z:number,w:number,d:number,c:number,skin:Skin='plain') {
  k.face([[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]],c,skin);
}

// Tangent-normal offsets produce continuous ribbons at bends, without intersections
// between separate coplanar rectangles. Open curves use one-sided end tangents.
export function offset(points:Plan[], distance:number, loop=true): Plan[] {
  return points.map(([x,z],i)=>{
    const a=points[i-1]??(loop?points[points.length-1]:points[i]);
    const b=points[i+1]??(loop?points[0]:points[i]);
    const dx=b[0]-a[0],dz=b[1]-a[1],t=distance/Math.hypot(dx,dz);
    return [x-dz*t,z+dx*t];
  });
}
export function strip(k:Sculpt,points:Plan[],w:number,y:number,c:number,skin:Skin='pave',loop=false) {
  const edge=(t:number):Point[]=>offset(points,t,loop).map(([x,z])=>[x,y,z]);
  join(k,edge(w/2),edge(-w/2),c,skin,loop);
}
export function smooth(points:Plan[],steps:number,loop=true):Plan[] {
  const count=points.length;
  const get=(i:number)=>points[loop?(i+count)%count:Math.max(0,Math.min(count-1,i))];
  const result:Plan[]=[];
  for(let i=0;i<count-(loop?0:1);i++) {
    for(let j=0;j<steps;j++) {
      const t=j/steps;
      const at=(d:number)=>{
        const a=get(i-1)[d],b=get(i)[d],c=get(i+1)[d],e=get(i+2)[d];
        return b+.5*t*(c-a+t*(2*a-5*b+4*c-e+t*(3*(b-c)+e-a)));
      };
      result.push([at(0),at(1)]);
    }
  }
  if(!loop) result.push(points[count-1]);
  return result;
}

export function bench(k:Sculpt,x:number,z:number,a=0,w=3.1,y=.12) {
  k.at(x,y,z,a,()=>{
    k.box(0,.38,0,w,.14,.69,oak,'wood');
    k.box(0,.88,-.36,w,.51,.12,cedar,'wood',0,-.12);
    for(const s of sides) {
      k.box(s*w*.37,.17,0,.14,.34,.67,iron,'metal');
      if(k.near) {
        k.box(s*w*.37,.66,-.33,.1,.76,.13,iron,'metal');
        k.box(s*w*.37,.67,.03,.105,.1,.72,iron,'metal');
        k.box(s*w*.37,.54,.34,.1,.32,.1,iron,'metal');
      }
    }
    if(k.near) for(const u of [-.2,0,.2]) k.box(0,.451,u,w,.012,.02,0x764627);
  });
}
export function lamp(k:Sculpt,x:number,z:number,h=3.8) {
  k.box(x,h/2,z,.135,h,.135,iron,'metal');
  k.box(x,h,z,.48,.65,.48,0xffdb91,'lit');
  k.roof(x,h+.32,z,.82,.39,.82,iron,'metal');
  if(k.near) {
    k.drum(x,.43,z,.46,.66,iron,'metal',.26,7);
    for(const s of sides) k.box(x,h+s*.32,z,.62,.09,.62,iron,'metal');
  }
}
export function fence(k:Sculpt,w:number,h:number,c=iron,y=.12,spacing=2.7) {
  const n=Math.ceil(w/spacing);
  for(let i=0;i<=n;i++) {
    if(k.near || i===0 || i===n) k.box(w*(i/n-.5),y+h/2,0,.12,h,.12,c,'metal');
  }
  k.box(0,y+h,0,w,.095,.105,c,'metal');
  if(!k.near) return;
  k.box(0,y+.13,0,w,.08,.08,c,'metal');
  // Fine wire represented by crossed strips seen from either side of the panel.
  for(let i=0;i<Math.floor(w/.38);i++) {
    const x=-w/2+.18+i*.38;
    const quad:Point[]=[[x,y+.14,0],[x+.026,y+.14,0],[x+.026,y+h,0],[x,y+h,0]];
    k.face(quad,c); k.face(quad.reverse(),c);
  }
  for(let i=.47;i<h;i+=.39) k.box(0,y+i,0,w,.023,.024,c);
}
export function enclosure(k:Sculpt,w:number,d:number,h:number,gate=2.5,c=iron) {
  for(const s of sides) {
    k.at(s*w/2,0,0,PI/2,()=>fence(k,d,h,c));
    k.at(s*(w+gate)/4,0,d/2,0,()=>fence(k,(w-gate)/2,h,c));
  }
  k.at(0,0,-d/2,0,()=>fence(k,w,h,c));
}
export function flood(k:Sculpt,x:number,z:number,h:number,yaw:number,scale=1) {
  k.at(x,0,z,yaw,()=>{
    k.box(0,h/2,0,.21*scale,h,.21*scale,steel,'metal');
    k.box(0,h,0,3.1*scale,1.42*scale,.26*scale,iron,'metal',0,.28);
    if(k.near) {
      for(let j=-2;j<=2;j++) for(const s of sides)
        k.box(j*.58*scale,h+(s*.32-.07)*scale,(.19+s*.092)*scale,.48*scale,.49*scale,.14*scale,0xe6f7ff,'lit',0,.28);
      for(const s of sides) k.beam(0,h-2*scale,0,s*1.3*scale,h-.48*scale,-.11*scale,.12*scale,steel,'metal');
    } else k.box(0,h-.06,.16*scale,2.88*scale,1.12*scale,.1*scale,ivory,'lit',0,.28);
  });
}

// Standard clear opening. The facade is split at the jambs by the caller.
export function door(k:Sculpt,x:number,z:number,y=.28,w=2.6,h=3.05,c=iron) {
  for(const s of sides) {
    k.box(x+s*(w+.15)/2,y+h/2,z,.15,h,.39,c,'metal');
    if(!k.open) {
      k.box(x+s*w/4,y+h/2,z,w/2,h,.11,0x487383,'glass');
      k.box(x+s*.045,y+h/2,z+.065,.09,h,.08,c,'metal');
      if(k.near) k.box(x+s*.18,y+1.4,z+.14,.056,.61,.09,amber,'metal');
    }
  }
  k.box(x,y+h+.11,z,w+.44,.22,.46,c,'metal');
  k.box(x,y+h+.12,z+.242,1.03,.095,.05,0xffe6a9,'lit');
  k.box(x,y-.07,z,w+.38,.14,.62,paving,'stone');
}
