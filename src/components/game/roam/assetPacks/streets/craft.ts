import type { Point, Sculpt, Skin } from '../../realisticAssets/kit';

export type { Point, Sculpt, Skin };
export const iron = 0x323941, steel = 0xadb9bb, brass = 0xcea15b, cream = 0xffebc3;
export const ebony = 0x1d2126, wood = 0x995935, oak = 0xc98d53, porcelain = 0xfff6df;
export const red = 0xc04136, blue = 0x346284, teal = 0x357778, mint = 0x86c8bc;
export const sides = [-1, 1];
export const tau = 2*Math.PI;
type XY = [number,number];

/** Convex counterclockwise profile looking at the shop, extruded along local Z. */
export function plate(k:Sculpt, points:XY[], z:number, d:number, color:number, skin:Skin='plain') {
  const end = (t:number) => points.map(([x,y]):Point => [x,y,t]);
  const a = end(z-d/2), b = end(z+d/2);
  k.face(b,color,skin);
  for (let i=0;i<a.length;i++) {
    const j=(i+1)%a.length;
    k.face([a[i],a[j],b[j],b[i]],color,skin);
  }
  k.face(a.reverse(),color,skin);
}

export function disc(k:Sculpt,x:number,y:number,z:number,r:number,d:number,c:number,skin:Skin='plain',n=12) {
  const count=k.near?n:Math.min(n,8);
  plate(k,Array.from({length:count},(_,i)=>[x+r*Math.cos(i*tau/count),y+r*Math.sin(i*tau/count)]),z,d,c,skin);
}

/** Revolved [height, radius] stations, from foot to crown. No internal caps at seams. */
export function turn(k:Sculpt,x:number,y:number,z:number,profile:XY[],color:number,skin:Skin='metal',n=12) {
  const count=k.near?n:Math.min(n,8);
  const rings=profile.map(([h,r])=>Array.from({length:count},(_,i):Point=>
    [x+r*Math.sin(i*tau/count),y+h,z+r*Math.cos(i*tau/count)]));
  for (let s=1;s<rings.length;s++) {
    const a=rings[s-1], b=rings[s];
    for(let i=0;i<count;i++){
      const j=(i+1)%count;
      k.face([a[i],a[j],b[j],b[i]],color,skin);
    }
  }
  k.face(rings[0].reverse(),color,skin);
  k.face(rings[rings.length-1],color,skin);
}

export function orb(k:Sculpt,x:number,y:number,z:number,w:number,h:number,c:number,skin:Skin='plain') {
  if(!k.near) return k.ball(x,y,z,w,h,w,c,skin);
  turn(k,x,y,z,[[-.49*h,.12*w],[-.35*h,.36*w],[0,.5*w],[.35*h,.36*w],[.49*h,.12*w]],c,skin,10);
}

export function line(k:Sculpt,points:Point[],t:number,c:number,skin:Skin='metal'){
  for(let i=1;i<points.length;i++) k.beam(...points[i-1],...points[i],t,c,skin);
}

export function curl(k:Sculpt,x:number,y:number,z:number,r:number,side:number,t:number,c:number) {
  const p:Point[]=[];
  for(let i=0;i<=12;i++) {
    const a=i*.49, radius=r*(1-i*.061);
    p.push([x+side*radius*Math.sin(a),y+radius*Math.cos(a),z]);
  }
  line(k,p,t,c);
}

// Single-stroke enamel lettering. Points address a 3 × 5 grid, from the top left.
// Apply a second local reflection so a mirrored shop still reads left to right.
const glyphs:Record<string,string>={
  A:'c9315be 68',B:'c0157bdc 67',C:'2139de',D:'c015bdc',E:'20ce 67',F:'c02 67',
  G:'2139deb87',H:'0c 2e 68',I:'02 1d ce',J:'02 2bd9',K:'0c 26e',L:'0ce',M:'c072e',
  N:'c0e2',O:'139db51',P:'c01576',Q:'139db51 ae',R:'c01576 7e',S:'2137bdc',
  T:'02 1d',U:'09db2',V:'06d82',W:'0cae2',X:'0e 2c',Y:'072 7d',Z:'02ce',
  '1':'31d ce','2':'0159ce','3':'0157bdc','4':'068 2e','5':'2067bdc','6':'139db76',
  '7':'02d','8':'139db51 68','9':'b75137 5bd','0':'139db51', '+':'4a 68',
};
export function type(k:Sculpt,text:string,x:number,y:number,z:number,width:number,h:number,c:number,skin:Skin='plain') {
  if(!k.near) return;
  const step=Math.min(width/text.length,h*.86), unit=step*.31, t=Math.min(h*.074,unit*.31);
  const point=(i:number,code:string):XY=>{
    const v=parseInt(code,16);
    return [x+(k.mirrored?-1:1)*((i-(text.length-1)/2)*step+(v%3-1)*unit),y+(2-Math.floor(v/3))*h/4];
  };
  [...text].forEach((ch,i)=>{
    for(const path of (glyphs[ch]??'').split(' ')) for(let j=1;j<path.length;j++){
      const [a,b]=point(i,path[j-1]),[u,v]=point(i,path[j]);
      const len=Math.hypot(u-a,v-b);
      if(!len) continue;
      const dx=t*(u-a)/len,dy=t*(v-b)/len;
      k.face([[a-dx+dy,b-dy-dx,z],[u+dx+dy,v+dy-dx,z],[u+dx-dy,v+dy+dx,z],[a-dx-dy,b-dy+dx,z]],c,skin);
    }
  });
}

export function plaque(k:Sculpt,text:string,x:number,y:number,z:number,w:number,h:number,base:number,edge=brass,ink=cream) {
  k.box(x,y,z,w,h,.14,edge,'metal');
  k.box(x,y,z+.077,w-.09,h-.09,.05,base);
  type(k,text,x,y,z+.106,w-.21,h*.56,ink,'lit');
}

export function stripes(k:Sculpt,x:number,y:number,z:number,w:number,d:number,c:number,b=porcelain,n=9) {
  const pitch=.38, drop=d*Math.sin(pitch)/2, reach=d*Math.cos(pitch)/2;
  for(let i=0;i<n;i++){
    const u=x+w*((i+.5)/n-.5), tint=i%2?b:c;
    k.box(u,y,z,w/n,.075,d,tint,'plain',0,pitch);
    if(k.near) {
      k.box(u,y-drop-.065,z+reach,w/n,.16,.052,tint);
      plate(k,[[u-w/n*.5,y-drop-.14],[u-w/n*.31,y-drop-.21],[u+w/n*.31,y-drop-.21],[u+w/n*.5,y-drop-.14]],
        z+reach,.05,tint);
    }
  }
}

export function bear(k:Sculpt,x:number,y:number,z:number,h:number,c:number,plush=false){
  k.at(x,y,z,0,()=>{
    const form=(x:number,y:number,z:number,w:number,d:number)=>{
      if(plush) k.ball(x,y,z,w,d,w,c,'plain');
      else orb(k,x,y,z,w,d,c);
    };
    form(0,h*.36,0,h*.58,h*.68);
    orb(k,0,h*.72,0,h*.5,h*.47,c);
    for(const s of sides) {
      form(s*h*.189,h*.9,0,h*.156,h*.16);
      k.ball(s*h*.255,h*.41,.105*h,.16*h,.31*h,.19*h,c,'plain');
      form(s*h*.185,h*.135,h*.16,h*.25,h*.28);
      if(k.near) {
        disc(k,s*h*.087,h*.766,h*.225,h*.023,h*.039,ebony,'plain',7);
        if(!plush) disc(k,s*h*.189,h*.9,h*.058,h*.046,h*.018,wood,'plain',9);
        if(!plush) disc(k,s*h*.185,h*.132,h*.278,h*.067,h*.013,oak,'plain',9);
      }
    }
    disc(k,0,h*.677,h*.227,h*.09,h*.078,0xeac292);
    if(k.near) disc(k,0,h*.702,h*.274,h*.031,h*.026,ebony);
  });
}
