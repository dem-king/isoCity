import { type K, dark, floor, glass, iron, ivory, line, pi, safety, zinc } from './common';

// Local axle along X, round tyre profile in the YZ plane.
export function wheel(k:K,x:number,y:number,z:number,r:number,t:number,c=dark,hub=zinc) {
  const count=k.near?14:7;
  const point=(j:number,s:number,scale=1):[number,number,number]=>
    [x+s*t/2,y+r*Math.cos(j*pi*2/count)*scale,z+r*Math.sin(j*pi*2/count)*scale];
  for(let j=0;j<count;j++) k.face([point(j,-1),point(j+1,-1),point(j+1,1),point(j,1)],j%2?c:0x30363a);
  for(const s of [-1,1]) {
    const cap=(u:number,v:number,color:number)=>{
      const p=Array.from({length:count},(_,j)=>point(s*j,u*s,v));
      k.face(p,color,'metal');
    };
    cap(1,1,c);
    if(k.near) {cap(1.035,.52,hub);cap(1.065,.19,iron);}
  }
}

export function truck(k:K,x:number,z:number,c:number,bed:'box'|'tipper'|'cab'='box',yaw=0){
  k.at(x,floor,z,yaw,()=>{
    k.box(0,.84,0,2.38,.49,6.45,iron,'metal');
    k.box(0,1.52,2.11,2.43,1,2.2,c,'metal');
    k.box(0,2.55,2.14,2.34,1.15,2,glass,'glass');
    k.box(0,3.18,2.14,2.51,.18,2.21,c,'metal');
    k.box(0,1.46,3.24,1.48,.63,.1,iron,'blind');
    if(bed==='box') k.box(0,2.49,-1.13,2.56,2.87,4.35,ivory,'metal');
    if(bed==='tipper'){
      k.box(0,1.16,-1.13,2.55,.22,4.36,0x765d46,'wood');
      for(const s of [-1,1]){
        k.box(0,1.77,-1.13+2.12*s,2.6,1.24,.15,0x67776d,'wood');
        k.box(s*1.22,1.77,-1.13,.14,1.24,4.23,0x67776d,'wood');
      }
    }
    for(const s of [-1,1]){
      for(const p of [-2.04,2.04]) wheel(k,s*1.12,.62,p,.62,.38);
      if(!k.near) continue;
      k.box(.9*s,1.42,3.24,.46,.27,.12,0xffebb2,'lit');
      for(const p of [1.16,3.11]) k.box(1.14*s,2.53,p,.12,1.14,.12,c,'metal');
      k.box(s*1.34,2.51,2.95,.49,.25,.16,dark);
      if(bed!=='cab') for(const p of [-3.16,-1.12,.9])
        k.box(s*1.29,bed==='box'?2.51:1.75,p,.07,bed==='box'?2.86:1.36,.1,zinc,'metal');
    }
    if(k.near) k.box(0,1,3.29,2.59,.23,.22,zinc,'metal');
  });
}

export function tractor(k:K,x:number,z:number,yaw:number,combine=false){
  k.at(x,floor,z,yaw,()=>{
    const c=combine?safety:0xb63b25;
    k.box(0,1.32,0,2.13,.75,4.6,iron,'metal');
    k.box(0,2.56,-.88,2.14,2.23,2.18,0x395761,'glass');
    k.box(0,3.76,-.88,2.56,.23,2.62,c,'metal');
    k.box(0,1.96,1.29,1.73,1.29,2.35,c,'metal');
    k.box(0,1.87,2.5,1.39,.86,.14,dark,'blind');
    k.drum(.66,3.14,.69,.19,1.68,iron,'metal');
    for(const s of [-1,1]) {
      wheel(k,1.32*s,1.12,-1.56,1.12,.65,dark,c);
      wheel(k,1.14*s,.73,1.7,.73,.47,dark,c);
      if(k.near){
        k.box(s*1.32,2.36,-1.61,.91,.16,2.33,c,'metal');
        for(const p of [.17,-1.93]) k.box(s*1.04,2.53,p,.105,2.33,.115,iron);
        k.box(s*.53,2.33,2.6,.38,.2,.1,0xffdb94,'lit');
        k.box(s*1.15,1.02,.04,.57,.11,.73,zinc,'metal');
      }
    }
    if(combine){
      k.box(0,2.39,-3.46,3.98,2.62,3.2,c,'metal');
      k.box(0,3.87,-3.5,3.8,.47,3,0x9b6822,'metal');
      k.box(0,1.13,3.02,1.75,.71,2,c,'metal');
      k.box(0,.46,4.21,7,.46,1.55,c,'metal');
      for(const s of [-1,1]) wheel(k,s*3.25,1.37,4.4,.74,.15,dark,c);
      for(let j=0;j<6;j++) k.box(0,1.38+Math.sin(j*pi/3)*.65,4.4+Math.cos(j*pi/3)*.65,6.54,.065,.09,dark);
      line(k,[1.72,3,-4],[3.3,4.5,-4],.48,c);
      line(k,[3.3,4.5,-4],[3.3,4.5,2],.48,c);
    }
  });
}

export function bin(k:K,x:number,z:number,w:number,d:number,h:number,c:number,base=floor,open=false){
  if(open){
    k.box(x,base+.09,z,w,.18,d,iron,'metal');
    for(const s of [-1,1]){
      k.box(x+s*(w/2-.075),base+h/2,z,.15,h,d,c,'metal');
      k.box(x,base+h/2,z+s*(d/2-.08),w-.29,h,.16,c,'metal');
    }
  } else k.box(x,base+h/2,z,w,h,d,c,'metal');
  if(!k.near) return;
  for(const s of [-1,1]){
    k.box(x,base+h-.08,z+s*d/2,w,.15,.13,iron,'metal');
    for (let j=0;j<Math.ceil(w/.6);j++) k.box(x-w/2+.24+j*.6,base+h/2,z+s*d/2,.095,h,.13,c,'metal');
    for (let j=0;j<Math.ceil(d/.65);j++) k.box(x+s*w/2,base+h/2,z-d/2+.27+j*.65,.13,h,.12,c,'metal');
  }
}

export function belt(k:K,x:number,z:number,len:number,from:number,to:number,w:number,yaw=0) {
  k.at(x,0,z,yaw,()=>{
    const angle=Math.atan2(to-from,len), span=Math.hypot(len,to-from);
    k.box(0,(from+to)/2,0,w,.26,span,dark,'metal',0,angle);
    for(const s of [-1,1]){
      k.box(s*w/2,(from+to)/2+.13,0,.18,.55,span,safety,'metal',0,angle);
      for(let j=0;j<=2;j++){
        const h=from+(to-from)*j/2;
        k.box(s*w/2,h/2,len*(.5-j/2),.15,h,.19,iron,'metal');
      }
    }
    if(k.near) for(let j=.4;j<len;j+=.91){
      const h=from+(to-from)*j/len;
      k.box(0,h+.19,len/2-j,w-.11,.14,.08,zinc,'metal',0,angle);
      if(Math.sin(j*3)>.02) k.ball(.44*Math.cos(j),h+.32,len/2-j-.35,.77,.49,.6,0x907961,'stone');
    }
  });
}
