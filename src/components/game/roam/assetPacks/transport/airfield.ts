import { lotDepth, parcels } from '@/games/isocity/types/sports';
import type { Sculpt } from '../../realisticAssets/kit';

export const terminalZ=184;
export const stripZ=-90;
export const runwayLength=3000;
const white=0xefeeda, yellow=0xf5c757, pavement=0x484e52;
const sides=[-1,1];
export function airfield(k:Sculpt,military=false) {
  const type=military?'military_airport':'airport';
  const w=parcels[type]*20,d=lotDepth[type]*20;
  const length=military?2400:runwayLength, width=military?45:60;
  const z=military?-70:stripZ, taxi=z+(military?86:135);
  k.box(0,.036,0,w-.08,.072,d-.08,0x82985a,'grass');
  const paint=(x:number,v:number,a:number,b:number,c=white)=>k.box(x,.193,v,a,.016,b,c);
  k.box(0,.11,z,length,.14,width,pavement,'concrete');
  k.box(0,.11,taxi,length-90,.14,26,0x636b70,'concrete');
  k.box(0,.10,(taxi+d/2-36)/2,740,.126,d/2-36-taxi,0xa6a7a5,'concrete');
  paint(0,taxi,length-90,.24,yellow);
  for(let x=-length/2+240;x<length/2-220;x+=60) paint(x,z,30,.9);
  for(const s of sides) {
    paint(0,z+s*(width/2-1),length,.9);
    const end=s*(length/2-60);
    k.box(end,.112,(taxi+z)/2,27,.119,taxi-z,0x616365,'concrete');
    paint(end,(taxi+z+width/2)/2,.29,taxi-z-width/2,yellow);
    paint(end,z+width/2+31,26,.67,yellow);
    for(let i=0;i<8;i++) for(const t of sides) paint(s*(length/2-25),z+t*(2+i*(width-5)/16),30,1.42);
    for(const t of sides) {
      paint(s*(length/2-330),z+t*11.4,45,6);
      if(k.near) for(let j=1;j<=6;j++) if(j!==2) for(let i=0;i<4-Math.ceil(j/2);i++)
        paint(s*(length/2-j*150),z+t*(10+2*i),22.5,.9);
    }
    const spacing=k.near?60:180;
    for(let j=-length/2;j<=length/2;j+=spacing)
      k.box(j,.38,z+s*(width/2+1.4),.37,.43,.37,0xffefb8,'lit');
    for(let j=0;j<4;j++) {
      const u=s*(70+83*j);
      paint(u,taxi+41,.23,82,yellow);
      paint(u,taxi+82,6,.24,yellow);
      if(k.near) for(const t of sides) paint(u+t*40,taxi+57,.18,86);
      const h=military?13:18,b=military?29:64;
      if(j>=2 || military) {
        const v=d/2-39;
        k.box(u,h/2,v,b,h,58,0xb5b7b3,'metal');
        k.box(u,h/2,v-29.1,b-4,h-1,.24,0x617280,'blind');
        k.box(u,h+.26,v,b+1,.52,59,0xdedbcf,'metal');
        if(k.near) for(let i=-3;i<=3;i++) k.box(u+i*(b-4)/8,h/2,v-29.26,.19,h-1,.19,white);
      }
    }
  }
  if(military) return;
  for(const s of sides) {
    // Concourse extensions, service roads and gate bridges along the apron.
    k.box(s*107,5.1,terminalZ-14,156,10,19,0x58788b,'curtain');
    k.box(s*107,10.38,terminalZ-14,158,.62,21,0xf2eee6,'metal');
    for(let j=0;j<2;j++) {
      const x=s*(70+j*83);
      k.box(x,5.2,149,4,3.8,25,0xbfc4c6,'metal');
      k.box(x,5.2,138,5.56,4.2,4,0x444c57,'blind');
      k.box(x,1.7,141,.66,3.4,.74,0x738390,'metal');
      if(k.near) for(const a of sides) k.box(x+a*2.02,5.32,149,.08,1.81,20,0x3e6475,'glass');
    }
    if(k.near) for(let i=0;i<32;i++) k.box(s*(30.2+4.9*i),5,160.37,.22,10,.34,white,'metal');
    k.box(s*132,.11,205,256,.131,11,pavement,'concrete');
    for(let i=0;i<33;i++) paint(s*(8+7.61*i),205,4,.16);
  }
  k.box(0,.11,208,6,.127,24,0xccc6b8,'pave');
  for(let i=0;i<10;i++) paint(0,200.5+i,5,.46);
}
