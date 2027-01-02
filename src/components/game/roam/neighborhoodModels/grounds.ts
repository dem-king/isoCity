import { scaledPart } from '../modelScale';
import type { Sculpt } from '../realisticAssets/kit';
import { cream, gold, pi, sides, steel, wood } from './common';

export function ring(k: Sculpt, x: number, y: number, z: number, r: number, t: number, c: number,
                     start = 0, end = 2*pi) {
  const count = Math.ceil((end-start)*(k.near ? 4 : 2));
  for(let j=0;j<count;j++) {
    const a=start+(end-start)*j/count, b=start+(end-start)*(j+1)/count;
    k.beam(x+r*Math.sin(a),y,z+r*Math.cos(a),x+r*Math.sin(b),y,z+r*Math.cos(b),t,c,'metal');
  }
}

export function court(k: Sculpt, x: number, z: number, w: number, d: number, half=false, tennis=false) {
  const {box}=k, r=Math.min(w*.16,2.45);
  k.at(x,0,z,0,()=>{
    box(0,.224,0,w,.12,d,half ? 0x73917a : 0x447e94,'concrete');
    for(const s of sides) {
      box(s*(w/2-.56),.309,0,.1,.047,d-1,cream);
      box(0,.309,s*(d/2-.56),w-1,.047,.1,cream);
      if(half && s>0) continue;
      k.at(0,0,0,s<0 ? 0 : pi,()=>{
        if(tennis) {
          box((w-1.12)/2+.914,.82,0,.09,1.08,.09,steel);
          const service=Math.min(6.4,d*.25+.18), single=Math.min(8.23,w-.6);
          box(0,.312,-service,single,.02,.05,cream);
          box(0,.312,-service/2,.05,.02,service,cream);
          box(single/2,.312,0,.05,.02,d-1.12,cream);
          return;
        }
        const b=-d/2+1;
        box(0,.301,b+1.79,2*r,.034,3.98,half ? 0xc07d51 : 0x518f92);
        box(0,2.1,b-.73,.24,3.86,.24,steel,'metal');
        box(0,3.91,b-.21,.19,.2,1.15,steel,'metal');
        box(0,3.71,b+.33,1.8,1.05,.08,cream,'metal');
        box(0,3.31,b+.45,.15,.05,.22,0xd54724,'metal');
        if(!k.near) return;
        ring(k,0,3.324,b+.75,.236,.02,0xeb4c24);
        for(let i=0;i<6;i++) {
          const a=i*pi/3;
          k.beam(.236*Math.sin(a),3.31,b+.75+.236*Math.cos(a),.15*Math.sin(a),2.9,b+.75+.15*Math.cos(a),.018,cream);
        }
        ring(k,0,.34,b+3.8,r,.072,cream);
        for(const a of sides) box(a*r,.34,b+1.76,.08,.049,4.44,cream);
        if(half) ring(k,0,.34,b,r*2.7,.079,cream,-pi/2,pi/2);
      });
    }
    if(!half) {
      if(!tennis) box(0,.34,0,w-1,.06,.12,cream);
      if(tennis) {
        box(0,.749,0,w+.7,.9,.03,steel,'blind');
        box(0,1.198,0,w+.7,.04,.05,cream);
      } else if(k.near) ring(k,0,.34,0,r,.067,cream);
    }
  });
}

export function slide(outer: Sculpt, x: number, z: number, red=false) {
  outer.at(x,.19,z,0,()=>{
    const k=scaledPart(outer,.64);
    const blue=0x218ba7, yellow=0xf8c338;
    k.box(0,2.59,-1.69,2.41,.2,2.47,blue,'metal');
    for(const s of sides) {
      for(const t of sides) k.box(s,1.93,-1.69+t,.2,3.86,.2,blue,'metal');
      k.beam(s,3.64,-2.69,s,3.64,-.69,.2,gold,'metal');
      k.beam(s*.84,2.97,-.6,s*.84,.63,2.82,.21,yellow,'metal');
      k.beam(s*.76,2.73,-2.73,s*.76,.1,-4.13,.17,0xac3c2d,'metal');
    }
    k.box(0,1.54,1.14,1.68,.17,4.18,red ? 0xe63c26 : yellow,'metal',0,.604);
    k.box(0,.36,3.35,1.7,.18,1.21,red ? 0xe63c26 : yellow,'metal');
    for(let i=1;i<=6;i++) k.box(0,.39*i,-4.14+.213*i,1.59,.13,.31,blue);
  });
}

export function swings(outer: Sculpt, x: number, z: number) {
  outer.at(x,.2,z,0,()=>{
    const k=scaledPart(outer,.6);
    k.box(0,3.53,0,6.6,.21,.23,0xe76436,'metal');
    for(const s of sides) {
      k.box(s*1.35,.76,0,1.04,.14,.61,wood,'wood');
      for(const t of sides) {
        k.beam(s*3.1,3.5,0,s*3.1,0,t*1.68,.19,0x358698,'metal');
        k.beam(s*1.35+t*.48,.78,0,s*1.35+t*.48,3.54,0,.062,steel,'metal');
      }
    }
  });
}
