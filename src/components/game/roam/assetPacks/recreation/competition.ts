import { type Plan, type Sculpt, PI, sin, cos, sides, iron, ivory, steel, aqua, paving,
  lot, patch, rim, disk, enclosure, strip, bench, flood, fence, door, bead } from './common';
import { markings, hoop, grandstand } from './fields';

const white=0xfffdf2,turf=0x539449,clay=0xb7744f,blue=0x3577a0;
const yard=.9144;
const surface=.16, line=.177;

function arc(k:Sculpt,x:number,z:number,r:number,a:number,b:number,w=.1) {
  const count=k.near?28:12;
  const points:Plan[]=Array.from({length:count+1},(_,i)=>{
    const t=a+(b-a)*i/count;
    return [x+r*sin(t),z+r*cos(t)];
  });
  strip(k,points,w,line+.004,white,'plain');
}

export function basketball(k:Sculpt) {
  lot(k,2,0xb65f42,'concrete');
  for(const x of [-9.5,9.5]) k.at(x,0,0,0,()=>{
    patch(k,0,surface,0,15,28,0x457a72,'concrete');
    // Basketball measures between the inside edges of the boundary stripes.
    markings(k,15.05,28.05,line,.05);
    patch(k,0,line,0,15,.05,white);
    rim(k,0,line+.002,0,1.825,.05,white);
    for(const s of sides) k.at(0,0,s*14,s>0?PI:0,()=>{
      patch(k,0,.17,2.9,4.9,5.78,clay,'concrete');
      for(const u of sides) {
        patch(k,u*2.45,line,2.9,.05,5.8,white);
        patch(k,u*6.6,line,1.495,.05,2.99,white);
        if(k.near) for(let j=0;j<4;j++) patch(k,u*2.56,line,1.75+j,.18,.05,white);
      }
      patch(k,0,line,5.8,4.9,.05,white);
      rim(k,0,line+.002,5.8,1.825,.05,white);
      arc(k,0,1.575,6.75,-Math.asin(6.6/6.75),Math.asin(6.6/6.75),.05);
      arc(k,0,1.575,1.25,-PI/2,PI/2,.05);
      // The pole is outside the baseline. Extend the arm to the backboard.
      k.at(0,0,.385,0,()=>{
        hoop(k,0,0,0,1.4);
        k.box(0,1.19,-1.4,.36,2.05,.35,0x255877,'plain');
      });
    });
    for(const s of sides) bench(k,0,s*17.25,s>0?PI:0,3.2);
  });
  for(const s of sides) for(const t of sides) flood(k,s*18.77,t*15.46,9.4,-s*PI/2,.8);
  enclosure(k,39,38.44,3.25,3,steel);
}

export function tennis(k:Sculpt,kind:'club'|'clay'|'twin') {
  const twin=kind==='twin',soil=kind==='clay';
  lot(k,2,soil?0xb66d45:0x708e53);
  for(const x of twin?[-9,9]:[0]) k.at(x,0,0,0,()=>{
    const w=10.97,d=23.77;
    patch(k,0,surface,0,17.92,36.52,soil?0xc57952:0x468274,'concrete');
    patch(k,0,.168,0,w,d,soil?0xcd8053:twin?0x3875a0:0x327c75,'concrete');
    // Tennis measures to the outside of its lines.
    markings(k,w-.05,d-.05,line,.05);
    for(const s of sides){
      patch(k,s*4.115,line,0,.05,d-.05,white);
      patch(k,0,line,s*6.4,8.23,.05,white);
      patch(k,0,line,s*(d/2-.05),.05,.10,white);
      k.box(s*6.399,.727,0,.096,1.13,.096,iron,'metal');
    }
    patch(k,0,line,0,.05,12.8,white);
    const top=(x:number)=>.168+.914-.026+.156*(x/6.399)**2;
    const n=k.near?14:4;
    for(let i=0;i<n;i++) {
      const x=12.798*(i/n-.5),u=x+12.798/n;
      k.beam(x,top(x),0,u,top(u),0,.052,ivory,'plain');
      for(let j=1;j<=(k.near?7:2);j++){
        const f=j/(k.near?7.2:2.1);
        k.beam(x,top(x)*(1-f)+surface*f,0,u,top(u)*(1-f)+surface*f,0,.018,iron);
      }
    }
    if(k.near) for(let i=-38;i<=38;i++) {
      const h=top(i/6)-surface;
      k.box(i/6,surface+h/2,0,.018,h,.016,i===0?ivory:iron);
    }
    enclosure(k,17.96,36.64,3.61,2.48,steel);
    for(const s of sides) bench(k,s*5,18.79,PI,2.3);
  });
  for(const s of sides) for(const t of sides) {
    flood(k,s*(twin?18.9:10.15),t*11.52,9.16,-s*PI/2,.85);
    if(!twin) k.at(s*13.4,0,t*6,-s*PI/2,()=>grandstand(k,8.2,3,true));
  }
}

export function pool(k:Sculpt) {
  lot(k,2,0xdacdbb,'pave');
  enclosure(k,38.6,38,1.55,3,steel);
  patch(k,0,.14,0,21.5,26.5,ivory,'tile');
  patch(k,0,.18,0,20,25,aqua,'pool');
  for(let j=0;j<=8;j++) {
    const x=(j-4)*2.5;
    for(const s of sides) {
      const c=j===0||j===8?0xe5913f:j===3||j===5?0xf9d637:blue;
      k.box(x,.204,s*3.75,.095,.086,7.5,c);
      k.box(x,.204,s*10,.095,.086,5,0xc54638);
      if(k.near) for(let i=0;i<24;i++) k.box(x,.213,s*(.25+i*.51),.111,.091,.18,ivory);
    }
    if(j===8) continue;
    const lane=x+1.25;
    k.box(lane,.46,-12.97,.44,.62,.49,ivory,'tile');
    k.box(lane,.83,-12.98,.56,.14,.56,blue,'metal',0,-.08);
    for(const s of sides) {
      patch(k,lane,.184,s*10.51,.79,.087,0x397498);
      patch(k,lane,.184,s*11.49,.082,1.94,0x397498);
    }
  }
  for(const s of sides) {
    k.box(0,.224,s*12.69,20.76,.17,.38,ivory,'tile');
    k.box(s*10.19,.224,0,.38,.17,25,ivory,'tile');
    k.at(s*14.34,0,0,-s*PI/2,()=>grandstand(k,22,4,true));
    for(const t of sides) {
      for(const u of sides) bead(k,[[s*9.81,.18,t*10+u*.36],[s*9.81,.96,t*10+u*.36],
        [s*10.16,1.12,t*10+u*.36],[s*10.54,1,t*10+u*.36],[s*10.54,.12,t*10+u*.36]],.052,steel);
      flood(k,s*17,t*15,8.7,-s*PI/2);
    }
  }
}

function grass(k:Sculpt,w:number,d:number,inside=false) {
  patch(k,0,surface,0,w+2,d+2,turf,'grass');
  if(k.near) for(let i=0;i<14;i+=2) patch(k,0,.164,d*((i+.5)/14-.5),w,d/14,0x6daa59,'grass');
  const edge=inside ? .11 : -.11;
  markings(k,w+edge,d+edge,line,.11);
}
function net(k:Sculpt,w:number,h:number,b:number) {
  const y=surface, a=w/2+.06, t=y+h+.06;
  for(const s of sides) {
    k.box(s*a,y+h/2,0,.12,h,.12,white,'metal');
    k.beam(s*a,t,0,s*a,t-.24,-b,.047,steel);
    k.box(s*a,(t+y-.24)/2,-b,.045,t-.24-y,.045,steel);
    if(k.near) for(let i=1;i<8;i++) k.beam(s*a,y+i*h/8,0,s*a,y+i*(h-.19)/8,-b,.012,ivory);
  }
  k.box(0,t,0,w+.24,.12,.12,white,'metal');
  k.box(0,t-.24,-b,w+.1,.045,.045,steel);
  if(!k.near) return;
  for(let i=-Math.floor(w*3);i<=Math.floor(w*3);i++) {
    k.beam(i/6,t,0,i/6,t-.24,-b,.011,ivory);
    k.box(i/6,(t+y-.24)/2,-b,.011,t-.24-y,.011,ivory);
  }
  for(let i=0;i<12;i++) k.box(0,y+i*(h-.18)/12,-b,w,.012,.012,ivory);
}

export function soccer(k:Sculpt,full=false,fieldOnly=false) {
  if(!full && !fieldOnly) lot(k,2,0x679456);
  const w=full?68:18,d=full?105:36;
  grass(k,w,d);
  patch(k,0,line,0,w,.11,white);
  rim(k,0,line+.003,0,full?9.15:3,.11,white);
  disk(k,0,line+.004,0,.15,white);
  for(const s of sides) k.at(0,0,s*d/2,s>0?PI:0,()=>{
    net(k,full?7.32:3,full?2.44:2,full?1.95:1.04);
    if(full) {
      for(const [span,len] of [[40.32,16.5],[18.32,5.5]]){
        for(const t of sides) patch(k,t*span/2,line,len/2,.11,len,white);
        patch(k,0,line,len,span,.11,white);
      }
      arc(k,0,11,9.15,-.926,.926);
    } else {
      for(const t of sides) arc(k,t*1.5,0,6,t<0?-PI/2:0,t<0?0:PI/2);
      patch(k,0,line,6,3,.1,white);
    }
    disk(k,0,line+.01,full?11:6,.12,white);
    if(k.near) for(const t of sides) {
      k.box(t*w/2,.93,0,.036,1.5,.036,white);
      k.box(t*(w/2-.17),1.53,0,.34,.23,.038,0xffcb38);
      arc(k,t*w/2,0,full?1:.25,t>0?-PI/2:0,t>0?0:PI/2);
    }
  });
  if(!full && !fieldOnly) for(const s of sides) {
    k.at(s*13,0,0,-s*PI/2,()=>grandstand(k,21,4,true));
    for(const t of sides) flood(k,s*15.81,t*15.81,10.8,-s*PI/2);
  }
}

export function gridiron(k:Sculpt) {
  lot(k,6,0x6e9754);
  const w=160*yard/3,d=120*yard;
  grass(k,w,d,true);
  for(let i=-10;i<=10;i++) {
    const z=i*5*yard;
    patch(k,0,line,z,w,.105,white);
    if(!k.near) continue;
    for(const s of sides) {
      if(i<10) for(let j=1;j<=4;j++) patch(k,s*2.82,line,z+j*yard,.61,.09,white);
      if(Math.abs(i)===10||i%2) continue;
      k.at(s*16,.004,z,-s*PI/2,()=>{
        const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg'];
        for(const [x,n] of [[-.58,5-Math.abs(i)/2],[.58,0]])
          for(const [j,key] of [...'abcdefg'].entries()) if(digits[n].includes(key)) {
            const [dx,dz]=[[0,-.79],[.4,-.4],[.4,.4],[0,.79],[-.4,.4],[-.4,-.4],[0,0]][j];
            patch(k,x+dx,line,dz,dx?.14:.88,dx?.86:.14,white);
          }
      });
    }
  }
  for(const s of sides) {
    patch(k,0,.169,s*55*yard,w,10*yard,s>0?0x396180:0xa55344,'concrete');
    k.box(0,1.77,s*56,.21,3.18,.21,iron);
    k.beam(0,2.36,s*56,0,3.27,s*d/2,.18,0xffbf2b);
    k.box(0,3.27,s*d/2,5.78,.11,.14,0xffbf2b);
    for(const t of sides) {
      k.box(t*2.87,7.83,s*d/2,.11,9.2,.11,0xffbf2b);
      flood(k,s*43,t*42,20.6,Math.atan2(-s,-t),2);
    }
    k.at(s*33,0,0,-s*PI/2,()=>stand(k,84,14,blue,false));
  }
}

function stand(k:Sculpt,length:number,rows:number,color:number,roof:boolean,base=.18,upper=0) {
  const stair=.34,depth=.82,lowerTop=base+rows*stair;
  const spans=Math.ceil(length/10.5),bay=(length-.7)/spans;
  const back=rows*depth+(upper===6?1.62:0);
  const lip=back-upper*depth;
  const balcony=lowerTop+3.12;
  const top=upper?balcony+upper*stair:lowerTop;
  function bank(count:number,front:number,floor:number,raised:boolean) {
    const n=k.near?count:raised?2:3;
    const step=count*depth/n;
    for(let i=0;i<n;i++) {
      const z=-front-(i+.5)*step,h=floor+count*stair*(i+1)/n;
      const bottom=raised?floor-.18:0;
      k.box(0,(h+bottom)/2,z,length,h-bottom,step,0xa7a8a2,'concrete');
      if(!k.near){
        k.box(0,h+.25,z,length-.12,.5,step*.89,color);
        continue;
      }
      // Half steps in each aisle, 17 cm rise. Each section shares its plinth.
      for(let section=0;section<spans;section++) {
        const first=section===0,last=section===spans-1;
        const x=(section+.5-spans/2)*bay+(last ? .41:0)-(first ? .41:0);
        const width=bay-1.23+(first ? .82:0)+(last ? .82:0);
        k.box(x,h+.36,z-.16,width,.108,.41,color,'plain');
        k.box(x,h+.56,z-.32,width,.51,.063,color);
        // Only the front riser and two ends of the plinth are exposed.
        const l=x-width/2,r=x+width/2,v=z-.048,b=z-.294;
        k.face([[l,h,v],[r,h,v],[r,h+.308,v],[l,h+.308,v]],0x5c6975,'metal');
        k.face([[l,h,b],[l,h,v],[l,h+.308,v],[l,h+.308,b]],0x5c6975,'metal');
        k.face([[r,h,v],[r,h,b],[r,h+.308,b],[r,h+.308,v]],0x5c6975,'metal');
        if(!first){
          const lane=(section-spans/2)*bay;
          k.box(lane,h+.085,z-.205,1.2,.17,.41,paving,'concrete');
          patch(k,lane,h+.172,z-.036,1.17,.06,0xffcb59);
        }
      }
    }
  }
  bank(rows,0,base,false);
  if(!roof) return;
  if(upper) {
    bank(upper,lip,balcony,true);
    // Keep an unobstructed view below the cantilever. Its deepest beam is
    // 2.64 m above the highest tread of the lower bank.
    k.box(0,balcony+.13,-lip+.06,length,.82,.16,ivory,'concrete');
    k.box(0,balcony+1.31,-lip+.06,length,.06,.065,steel,'metal');
    k.box(0,top+.51,-back-.06,length,1.08,.12,ivory,'concrete');
    if(k.near) {
      k.box(0,balcony+.92,-lip+.06,length,.038,.06,steel,'metal');
      for(let j=0;j<=spans*4;j++) k.box((j/(spans*4)-.5)*(length-.12),balcony+.91,-lip+.06,.05,.79,.05,steel,'metal');
      for(const s of sides) k.beam(s*(length/2-.05),balcony+1.35,-lip,s*(length/2-.05),top+1.05,-back,.08,steel);
    }
  }
  const y=top+4.1;
  for(let i=0;i<=spans;i++) {
    const x=(i/spans-.5)*(length-.7);
    k.box(x,y/2,-back-.23,.26,y,.26,steel,'metal');
    if(upper){
      k.box(x,balcony-.33,-(lip+back+.25)/2,.23,.30,back+.25-lip,steel,'metal');
      k.beam(x,lowerTop-.3,-rows*depth,x,balcony-.28,-back-.23,.25,steel);
    }
    if(!k.near && i%2 && i!==spans) continue;
    k.beam(x,y,-back-.23,x,y+1.48,1.4,.21,ivory);
    k.beam(x,y-2.14,-back-.23,x,y+1.39,1.23,.15,steel);
    if(k.near) {
      k.box(x,y+1.22,1.4,2.45,.23,.28,0xfff3ca,'lit');
      if(i<spans) {
        k.box(x+bay/2,y+1.42,1.4,bay,.18,.21,steel,'metal');
        k.box(x+bay/2,y,-back-.23,bay,.2,.24,steel,'metal');
        k.beam(x,y,-back-.23,x+bay,y-2.14,-back-.23,.11,steel);
      }
    }
  }
  k.box(0,top+4.91,-back/2+.63,length+.3,.23,back+1.92,ivory,'metal',0,-Math.atan2(1.48,back+1.63));
}

export const gateZ=58.6;
function gate(k:Sculpt,c:number,ballpark=false) {
  // A full-height opening in the front ticket hall. Entry aligns to the
  // centre aisle, with seats on either side of the opening.
  for(const s of sides) {
    k.box(s*5.25,2.31,57.52,7.9,4.62,2.16,c,'concrete');
    k.box(s*5.6,2.1,58.61,5.5,2.91,.068,0x386479,'glass');
    if(k.near) for(let i=0;i<6;i++) k.box(s*(3+i),2.1,58.67,.074,2.99,.09,steel,'metal');
  }
  k.box(0,4.01,57.5,18.42,1.36,2.2,c,'concrete');
  k.box(0,4.76,ballpark?58.08:57.7,19.43,.31,ballpark?3.44:4.2,ivory,'metal');
  k.box(0,.20,57.2,2.62,.16,4.2,paving,'pave');
  door(k,0,gateZ,.28,2.6,3.05,iron);
}

export function stadium(k:Sculpt,modern:boolean) {
  lot(k,6,paving,'pave');
  const paint=modern?0x205892:0x368174;
  k.at(0,0,0,PI/2,()=>soccer(k,true));
  gate(k,paint);
  for(const s of sides) {
    k.at(0,0,42*s,s>0?PI:0,()=>{
      for(const t of sides) k.at(t*26.7,0,0,0,()=>stand(k,49,15,paint,true,.27,6));
      if(k.near) {
        for(const t of sides) {
          k.box(t*27,3.5,-12.93,50,.92,.6,ivory,'metal');
          k.box(t*27,1.86,-12.91,50,2.92,.47,0x506671,'curtain');
          for(let j=0;j<15;j++) k.box(t*(2.62+j*3.49),2.93,-13.21,.23,5.78,.29,steel,'metal');
        }
      }
      // The entrance is the only opening between the two stands.
      k.box(0,15.44,-6.33,4.45,.21,15.84,ivory,'metal',0,-.095);
      if(k.near) for(const t of sides) {
        // Enclosed stair towers to the upper concourse at the outer aisles.
        k.box(t*41.19,5.72,-15.91,4.4,11.44,3.07,0xb7b9b3,'concrete');
        for(let l=0;l<4;l++) k.box(t*41.19,2.03+l*2.7,-17.46,3.75,.91,.08,0x415766,'curtain');
        k.box(t*41.19,1.31,-17.51,1.86,2.42,.09,paint,'metal');
        k.box(t*41.19,2.63,-17.55,2.33,.15,.65,ivory,'metal');
      }
      if(modern) {
        const roof: [number,number,number][] = [];
        const n=k.near?32:12;
        for(let i=0;i<=n;i++) {
          const x=(i/n-.5)*103,h=15.5+8.07*sin(i*PI/n);
          roof.push([x,h,-6]);
          if(i%2===0) {
            k.beam(x,h,-6,x,14.77,-14.12,.085,steel);
            k.beam(x,h,-6,x,16.01,.22,.085,steel);
          }
        }
        bead(k,roof,.36,ivory,'metal');
      }
    });
    for(const t of sides) {
      flood(k,s*54.3,t*46.1,modern?21:24,Math.atan2(-s,-t),1.72);
      k.at(s*56.1,0,t*19,-s*PI/2,()=>stand(k,36,4,paint,false));
    }
    k.box(s*58.5,6,0,.47,5.4,10.52,iron,'metal');
    k.box(s*58.23,6,0,.09,4.82,10.14,0x243750,'lit');
    for(const t of sides) k.box(s*58.51,2.05,t*3,.26,4.1,.23,steel);
  }
}

export function baseball(k:Sculpt,major:boolean) {
  const run=major?90*.3048:60*.3048,home=major?46:23;
  const y=surface+.015, foul=major?99:48, field=major?122:57;
  lot(k,major?6:3,0x669744);
  if(major) gate(k,0x86453a,true);
  k.at(-home,0,home,-PI/4,()=>{
    const curve:Plan[]=Array.from({length:k.near?49:25},(_,i)=>{
      const a=(i/(k.near?48:24)-.5)*PI/2,r=foul+(field-foul)*cos(2*a)**2;
      return [r*sin(a),-r*cos(a)];
    });
    for(let j=0;j<curve.length-1;j++){
      const [x,z]=curve[j],[u,v]=curve[j+1];
      k.beam(x,1.52,z,u,1.52,v,.12,ivory);
      k.face([[x,.12,z],[u,.12,v],[u,1.5,v],[x,1.5,z]],0x285a51);
      k.face([[u,.12,v],[x,.12,z],[x,1.5,z],[u,1.5,v]],0x285a51);
    }
    const a=run/Math.SQRT2;
    k.at(0,0,-a,PI/4,()=>{
      patch(k,0,.14,0,run+4,run+4,clay,'grass');
      patch(k,0,.15,0,run-2.56,run-2.56,0x74a84b,'grass');
    });
    for(const [x,z] of [[0,0],[-a,-a],[a,-a],[0,-2*a]]) {
      disk(k,x,.166,z,major?2.77:1.98,clay,'grass');
      k.box(x,.203,z,.457,.063,.457,ivory,'plain',PI/4);
    }
    for(const t of sides) strip(k,[[0,0],[t*foul/Math.SQRT2,-foul/Math.SQRT2]],.10,y,white,'plain');
    const mound=major?18.44:14.02;
    k.drum(0,.24,-mound,4.7,.24,clay,'grass',2.24,18);
    k.box(0,.372,-mound,.61,.037,.152,white);
  });
  for(const s of sides) {
    if(major) {
      k.at(s*26.7,0,50.4,PI,()=>stand(k,49,7,0x207477,true,.27,4));
      k.at(-50.4,0,s*25.2,PI/2,()=>stand(k,49,7,0x215b79,true,.18,4));
    } else k.at(s*11,0,25.9,PI,()=>stand(k,15,3,blue,false));
    for(const t of sides) flood(k,s*(major?56.86:27.5),t*(major?56.86:24),major?21:11,Math.atan2(-s,-t),major?1.6:.85);
  }
  if(!major) k.at(0,0,-28.8,0,()=>fence(k,48,3.25));
}
