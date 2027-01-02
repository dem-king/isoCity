import type { Builder } from '../../realisticAssets/geometry';
import type { Point, Sculpt, Skin } from '../../realisticAssets/kit';
import type { BuildingType } from '@/types/game';

export type K = Sculpt;
export const pi = Math.PI;
export const iron = 0x384551, zinc = 0xb4c0c6, ivory = 0xe7e2ce, safety = 0xeaa636;
export const wood = 0x855634, glass = 0x537989, dark = 0x243139, red = 0xa44634;
export const floor = .22;
type Sheet = 'normal'|'water1'|'farm'|'shops'|'infrastructure'|'dense';
export type Entry = {
  id: `industrial:${string}`;
  type: BuildingType;
  label: string;
  size: number;
  draw: Builder;
  portal?: { u:number; v:number; width:number; height:number; lift:number };
  atlas: { sheet:Sheet; row:number; col:number; kind:'normal'|'extra'|'infrastructure'|'dense'|'farm' };
  feature: string;
  reuseOf?: `industrial:${string}`;
  grade: '精建'|'基础'|'复用';
};
export type Door = [x:number, front:number, width:number, height:number];
export function entry(type:BuildingType, label:string, size:number, sheet:Sheet, cell:number,
  feature:string, draw:Builder, door?:Door, grade:Entry['grade']='精建', suffix=''): Entry {
  const kind = sheet==='farm' && type==='factory_small' ? 'farm'
    : sheet==='water1' || sheet==='shops' || sheet==='farm' ? 'extra' : sheet;
  return {id:`industrial:${type}${suffix}`, type,label,size,draw,grade,feature,
    atlas:{sheet,row:Math.floor(cell/10),col:cell%10,kind},
    ...(door && {portal:{u:door[0]/20,v:door[1]/20,width:door[2]/20,height:door[3]/20,lift:floor/20}})};
}

export function pad(k:K, size:number, c=0x938f86, skin:Skin='concrete') {
  const span=size*20-.36;
  k.box(0,floor/2,0,span,floor,span,c,skin);
}
export function line(k:K, a:Point, b:Point, t:number, color=iron, skin:Skin='metal') {
  k.beam(...a,...b,t,color,skin);
}

// Tube cross-sections use one ring normal per axis. The square LOD keeps the run and its bends.
export function pipe(k:K, points:Point[], d:number, color=zinc, flange=true) {
  for(let i=1;i<points.length;i++){
    const [x,y,z]=points[i-1], [a,b,c]=points[i];
    const len=Math.hypot(a-x,b-y,c-z);
    if (!len) continue;
    if(!k.near || d<.27) { line(k,[x,y,z],[a,b,c],d,color); continue; }
    if(x===a && z===c) k.drum(x,(y+b)/2,z,d,len,color,'metal',d,10);
    else {
      const yaw=Math.atan2(a-x,c-z), slope=Math.asin((b-y)/len);
      k.at(x,y,z,yaw,()=>{
        const point=(j:number,s:number):Point=>{
          const v=Math.sin(pi*j/4)*d/2;
          return [Math.cos(pi*j/4)*d/2,v*Math.cos(slope)+s*Math.sin(slope),s*Math.cos(slope)-v*Math.sin(slope)];
        };
        for(let j=0;j<8;j++) k.face([point(j,0),point(j+1,0),point(j+1,len),point(j,len)],color,'metal');
        for(const s of [0,len]) {
          const cap=Array.from({length:8},(_,j)=>point(j,s));
          k.face(s?cap:cap.reverse(),color,'metal');
        }
      });
    }
    if(i>1) k.ball(x,y,z,d*1.14,d*1.14,d*1.14,color,'metal');
    if(flange && len>3*d) {
      const f=(t:number):Point=>[x+(a-x)*t,y+(b-y)*t,z+(c-z)*t];
      line(k,f(.34),f(.34+d*.22/len),d*1.11,iron);
    }
  }
}

export function ladder(k:K, x:number, z:number, bottom:number, h:number, c=iron) {
  if(!k.near) return;
  for(const s of [-1,1]) k.box(x+s*.38,bottom+h/2,z,.085,h,.13,c,'metal');
  for(let j=.24;j<h;j+=.46) k.box(x,bottom+j,z,.76,.068,.074,c,'metal');
}

export function rim(k:K,x:number,y:number,z:number,r:number,h:number,c:number,n=16) {
  const p=(j:number,dy:number):Point=>[x+r*Math.sin(2*pi*j/n),y+dy,z+r*Math.cos(2*pi*j/n)];
  for(let j=0;j<n;j++){
    line(k,p(j,h),p(j+1,h),.085,c);
    if(j%2===0) line(k,p(j,0),p(j,h),.09,c);
  }
}

// Industrial tanks with a spun cap, rolled seams, discharge valve and maintenance ladder.
export function tank(k:K,x:number,z:number,d:number,h:number,c=zinc,cap=.17,base=floor,service=false) {
  const top=base+h;
  k.drum(x,base+h/2,z,d,h,c,'metal',d,20);
  k.drum(x,top+d*cap/2,z,d+.08,d*cap,c,'metal',d*.22,20);
  if(!k.near) return;
  const n=Math.max(2,Math.round(h/1.94));
  for(let i=0;i<=n;i++) k.drum(x,base+.09+(h-.14)*i/n,z,d+.11,i===0?.18:.083,0x697980,'metal',d+.11,20);
  k.drum(x,top+cap*d+.085,z,d*.25,.18,iron,'metal');
  if(h>5&&d>3.32){
    const tag=Math.min(1.47,d*.25);
    for(const s of [-1,1]) k.at(x,base,z,s*.82,()=>{
      k.box(0,h*.6,d*.49,tag,tag*.57,.16,iron,'metal');
      k.box(0,h*.6,d*.49+.094,tag*.87,tag*.43,.05,ivory,'plain');
      k.box(-tag*.23,h*.6,d*.49+.13,tag*.16,tag*.27,.045,0xca6e28,'plain');
      for(let j=0;j<2;j++) k.box(tag*.14,h*.6+tag*(j-.5)*.11,d*.49+.13,tag*.39,.043,.045,iron);
    });
  }
  if(service){
    ladder(k,x,z+d/2+.18,base,h+.4);
    for(const dy of [.4,h*.5,h-.2]) k.box(x,base+dy,z+d/2,.83,.08,.42,iron,'metal');
    pipe(k,[[x+d*.4,base+1.1,z],[x+d*.65,base+1.1,z],[x+d*.65,base,z]],.26);
  }
}

export function stack(k:K,x:number,z:number,y:number,h:number,d:number,c=0xa7acaa,bands=1) {
  k.drum(x,y+h/2,z,d,h,c,'metal',d*.82,16);
  for(let j=0;j<bands;j++){
    const r=.9-.17*j, w=d*(1.027-.18*r);
    k.drum(x,y+r*h,z,w,h*.088,red,'metal',w-.016*d,16);
  }
  k.drum(x,y+h+.032,z,d*.835,.075,dark,'plain',d*.835,16);
  if(!k.near) return;
  k.drum(x,y+.22,z,d*1.28,.45,iron,'metal',d*1.28,16);
  k.drum(x,y+h-.12,z,d*.9,.21,iron,'metal',d*.9,16);
  k.box(x+d*.34,y+h+.12,z,.13,.25,.13,0xe94321,'lit');
}

export function crate(k:K,x:number,z:number,s=1.6,y=floor,c=0xb88b57) {
  k.box(x,y+s*.42,z,s,s*.84,s,c,'wood');
  if(!k.near) return;
  for(const dx of [-.38,.38]) k.box(x+dx*s,y+s*.43,z,.065*s,.87*s,1.016*s,0x785b3c,'wood');
  line(k,[x-s*.31,y+.07,z+s*.51],[x+s*.31,y+s*.8,z+s*.51],s*.06,0x735635,'wood');
}
export function panes(k:K,x:number,y:number,z:number,w:number,h:number,n:number,frame=iron) {
  k.box(x,y,z+.04,w,h,.125,glass,'curtain');
  if(!k.near) return;
  for(const s of [-1,1]) k.box(x,y+s*h*.5,z+.105,w+.1,.112,.17,frame,'metal');
  for(let j=0;j<=n;j++) k.box(x+w*(j/n-.5),y,z+.123,.088,h,.126,frame,'metal');
}

// Main facade is actually split around each door. Portal width/height are inner clearances.
// Bay tuples are world-local x, width and height. Positive Z is the street.
type Bay = [x:number,width:number,height:number];
type Finish = 'roll'|'barn'|'shop';

// Only built when the primary bay is open. Shelves sit against the back wall,
// clear of the door swing and the vehicle approach.
function racking(k:K,x:number,rear:number,w:number,h:number,trim:number){
  const n=Math.max(2,Math.min(5,Math.round(w/3.5)));
  const rack=w*.74,step=rack/n,post=Math.min(5.58,h*.67),lift=post/3;
  const z=rear+1.23;
  for(let i=0;i<=n;i++){
    const dx=x-rack/2+step*i;
    for(const s of [-1,1]) k.box(dx,floor+post/2,z+s*.74,.1,post,.13,trim,'metal');
    if(i===n) continue;
    for(let j=0;j<3;j++){
      if((j+2*i)%5===4) continue;
      const cy=floor+lift*j+.12+lift*.36;
      const cx=dx+step*.5;
      k.box(cx,cy,z,step*.82,lift*.72,1.31,j===1?0x806950:0xb78d57,'wood');
      k.box(cx,cy+.11,z+.666,step*.27,lift*.21,.04,ivory,'plain');
    }
  }
  for(let j=0;j<3;j++) k.box(x,floor+lift*j+.05,z,rack,.14,1.59,0xc3782c,'metal');
}
export function hall(k:K,x:number,front:number,w:number,d:number,h:number,color:number,skin:Skin,
                     bays:Bay[],finish:Finish='roll',trim=iron,primary=true) {
  const a=x-w/2,b=x+w/2,rear=front-d,y=floor+h/2,t=.26;
  k.box(x,y,rear+t/2,w,h,t,color,skin);
  for(const s of [-1,1]) k.box(x+s*(w-t)/2,y,front-d/2,t,h,d-.48,color,skin);
  let edge=a;
  const panel=(l:number,r:number,bot:number)=>{
    if(r>l) k.box((l+r)/2,y+bot/2,front-t/2,r-l,h-bot,t,color,skin);
  };
  for (const [j,[cx,bw,bh]] of bays.entries()) {
    const l=cx-bw/2,r=cx+bw/2;
    panel(edge,l,0); panel(l,r,bh); edge=r;
    const barn=finish==='barn', shop=finish==='shop';
    const leaf=barn?color:shop?glass:0x79868b;
    if(!primary || !k.open || j!==0){
      k.box(cx,floor+bh/2,front-.087,bw,bh,.125,leaf,barn?'wood':shop?'glass':'blind');
      if(k.near) {
        k.box(cx,floor+.09,front+.02,bw,.18,.1,trim,'metal');
        if(barn||shop) k.box(cx,floor+bh/2,front+.015,.11,bh,.12,trim,'wood');
        if(barn) for(const sign of [-1,1]) for(const dir of [-1,1])
          line(k,[cx,floor+bh*(.5-dir*.44),front+.06],[cx+sign*bw*.46,floor+bh*(.5+dir*.44),front+.06],.11,trim,'wood');
        if(!barn&&!shop) for(let j=1;j<=3;j++) k.box(cx,floor+j*bh/4,front+.01,bw,.066,.071,iron,'metal');
      }
    }
    if(k.near) {
      for(const s of [-1,1]) k.box(cx+s*(bw/2+.095),floor+bh/2,front+.035,.19,bh,.31,trim,'metal');
      k.box(cx,floor+bh+.12,front+.05,bw+.54,.24,.42,trim,'metal');
      if(finish==='roll'&&bw>=3.2){
        const edge=cx+bw/2+.63<b-.19?cx+bw/2+.63:cx-bw/2-.63;
        k.box(edge,floor+1.7,front+.16,.46,.86,.27,trim,'metal');
        k.box(edge,floor+1.7,front+.31,.35,.72,.06,0xc3bca1,'metal');
        k.box(edge,floor+1.88,front+.36,.16,.16,.07,0x589757,'lit');
        k.box(edge,floor+1.58,front+.36,.19,.15,.07,0xb12c18,'lit');
        k.box(edge,floor+1.02,front+.11,.075,1.28,.085,zinc,'metal');
        k.box(cx,floor+bh+.18,front-.32,bw+.43,.39,.61,iron,'metal');
        for(const s of [-1,1]){
          k.box(cx+s*(bw/2+.27),floor+.63,front+.29,.26,1.26,.26,safety,'metal');
          k.box(cx+s*(bw/2+.27),floor+.89,front+.29,.27,.25,.27,dark);
          k.box(cx+s*(bw/2+.27),floor+.07,front+.3,.42,.14,.45,iron,'metal');
          k.box(cx+s*(bw/2+.087),floor+bh/2,front+.211,.157,bh,.057,0x6a7377,'metal');
          if(primary && k.open && !j){
            k.box(cx+s*(bw/2-.29),floor+.016,front-d*.38,.126,.024,d*.74,safety);
          }
        }
      }
      k.box(cx,floor+bh+.38,front+.12,Math.min(1.56,bw*.68),.25,.25,trim,'metal');
      k.box(cx,floor+bh+.36,front+.256,Math.min(1.33,bw*.55),.13,.14,0xffdb94,'lit');
    }
  }
  panel(edge,b,0);
  if(!k.near) return;
  // Ribs, trusses, slab edge, rear windows and under-roof lights.
  const posts=Math.max(2,Math.round(d/4.5));
  for(const s of [-1,1]){
    k.at(x+s*w/2,0,front-d/2,s*pi/2,()=>{
      if(skin!=='glass') {
        k.box(0,floor+.22,0,d,.44,.13,0x837f73,'concrete');
        panes(k,0,floor+h*.69,0,d*.8,Math.min(h*.26,1.95),posts*2,trim);
      }
      for(let j=0;j<=posts;j++) k.box((j/posts-.5)*(d-.3),y,.055,.17,h,.22,trim,'metal');
    });
  }
  k.at(x,0,rear,pi,()=>panes(k,0,floor+h*.69,0,w*.78,h*.22,Math.ceil(w/2),trim));
  if(finish==='roll'&&w>7){
    for(const s of [-1,1]){
      const dx=x+s*(w/2-.22);
      k.box(dx,y,front+.05,.22,h,.26,trim,'metal');
      k.box(dx,y,rear-.16,.165,h,.19,zinc,'metal');
      for(const h1 of [.19,.76]) k.box(dx,floor+h1*h,rear-.16,.28,.11,.26,iron,'metal');
    }
    if(k.open && d>5) racking(k,x,rear,w,h,trim);
  }
  if(k.open) for(let j=0;j<posts;j++){
    const z=rear+(j+.5)*d/posts;
    k.box(x,floor+h-.18,z,w-.3,.24,.2,trim,'metal');
    if(h>6) for(const s of [-1,1]){
      k.box(x+s*(w*.5-.4),y,z,.27,h,.24,trim,'metal');
      line(k,[x+s*(w*.5-.4),floor+h-1.6,z],[x+s*(w*.5-2),floor+h-.18,z],.18,trim);
    }
    k.box(x,floor+h-.35,z,w*.32,.12,.17,0xf0dda9,'lit');
  }
}

export function flat(k:K,x:number,f:number,w:number,d:number,top:number,c=0x878a85,trim=ivory) {
  const z=f-d/2;
  k.box(x,top+.11,z,w+.22,.24,d+.22,c,'concrete');
  if(!k.near) return;
  for(const s of [-1,1]){
    k.box(x,top+.33,z+s*d/2,w+.21,.49,.21,trim,'metal');
    k.box(x+s*w/2,top+.33,z,.21,.49,d-.21,trim,'metal');
  }
}

// Ridge parallel to Z. Solid bargeboards, separate sloped sheets and end walls.
export function gable(k:K,x:number,f:number,w:number,d:number,y:number,rise:number,
  c:number,end:number,skin:Skin='metal',endSkin:Skin='wood') {
  const a=w/2, z=f-d/2;
  for(const s of [-1,1]){
    const angle=Math.atan2(rise,a);
    k.box(x+s*(a+.28)/2,y+rise*.5-.14*rise/a,z,Math.hypot(a+.28,rise*(1+.28/a))+.04,
      .19,d+.68,c,skin,0,0,-s*angle);
    const tips:Point[]=[[x-a,y,z+s*d/2],[x+a,y,z+s*d/2],[x,y+rise,z+s*d/2]];
    const outward = s===1 ? tips : tips.reverse();
    k.face(outward,end,endSkin);
    if(k.open && k.near) k.face([...outward].reverse(),end,endSkin);
    if(!k.near) continue;
    k.box(x+s*(a+.23),y-.17,z,.18,.26,d+.74,iron,'metal');
    for(let i=0;i<=Math.floor(d/1.25);i++){
      const dz=z+(i/Math.floor(d/1.25)-.5)*d;
      line(k,[x,y+rise+.092,dz],[x+s*(a+.23),y+.092-.23*rise/a,dz],.065,c,skin);
    }
    for(const side of [-1,1]){
      const zz=z+side*(d/2+.34);
      line(k,[x,y+rise,zz],[x+s*(a+.3),y-.3*rise/a,zz],.21,c,skin);
    }
  }
  k.box(x,y+rise+.062,z,.3,.2,d+.72,c,skin);
}

export function shed(k:K,x:number,front:number,w:number,d:number,y:number,slope:number,c:number) {
  k.box(x,y+slope/2,front-d/2,w,.22,Math.hypot(d,slope),c,'metal',0,Math.atan2(slope,d));
  for (const sign of [-1,1]) k.box(x+sign*(w/2-.23),y/2,front-.2,.18,y,.18,iron,'metal');
}
