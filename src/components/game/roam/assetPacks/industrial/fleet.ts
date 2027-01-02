import type { Stage } from './motion';
import { ease } from './bay';

type Paint = number | string;
type Draw = (c:Paint,l:number,h:number,w:number,y:number,x?:number,z?:number,tyre?:boolean)=>void;
const steel=0x9caab4, glass=0x35546a, rubber=0x202530, orange=0xf3a029, red=0xb43e2a;
const sides = [-1,1] as const;

// Reuse the actor renderer's instanced boxes and cylinders. Local +X is
// the direction of travel. Dimensions include the tyres and door opening.
export function fleetVehicle(p: Draw, paint: Paint, farm: boolean, near: boolean, phase: Stage, t: number) {
  function axle(x:number,z:number,r:number,w:number) {
    for(const s of sides) {
      p(rubber,r*2,r*2,w,r,x,z*s,true);
      if(near) p(farm?red:steel,r,r,w+.001,r,x,z*s,true);
    }
  }
  if(farm) {
    p(steel,.139,.021,.051,.035);
    p(red,.071,.036,.05,.058,.034);
    p(glass,.054,.057,.055,.074,-.026);
    p(red,.063,.006,.064,.104,-.026);
    p(orange,.008,.006,.008,.11,-.047,.019);
    if(near) {
      p(rubber,.004,.028,.04,.055,.07);
      for(const sign of sides) p(0xffedb6,.004,.007,.012,.064,.073,sign*.013);
      for(let j=0;j<4;j++)p(steel,.002,.001,.031,.044+j*.004,.072);
      p(steel,.005,.051,.005,.082,.022,.017);
      for(const sign of sides) {
        p(red,.066,.005,.022,.064,-.043,sign*.035);
        for(const x of [-.051,-.002]) p(red,.004,.057,.004,.074,x,sign*.027);
      }
    }
    axle(-.043,.035,.029,.019);
    axle(.046,.032,.018,.012);
    return;
  }
  p(rubber,.154,.014,.066,.024);
  p(paint,.05,.03,.072,.041,.051);
  p(glass,.046,.026,.067,.067,.051);
  p(paint,.05,.005,.074,.082,.051);
  axle(-.048,.033,.016,.012);
  axle(.049,.033,.016,.012);
  if(!near) { p(0xf3ece0,.1,.078,.079,.065,-.027); return; }
  p(steel,.103,.005,.08,.102,-.027);
  p(steel,.102,.008,.078,.032,-.027);
  p(rubber,.003,.014,.039,.037,.076);
  p(steel,.006,.005,.073,.026,.076);
  p(0xe9dabc,.002,.005,.015,.025,.079);
  p(0x2f4555,.002,.018,.062,.066,.074);
  for(let j=0;j<3;j++)p(steel,.001,.001,.032,.033+j*.004,.078);
  for(const sign of sides) {
    p(0xffedb6,.003,.008,.012,.041,.077,sign*.027);
    p(orange,.003,.005,.005,.041,.077,sign*.034);
    p(red,.003,.006,.013,.028,-.078,sign*.027);
    p(0xf3ece0,.1,.064,.004,.068,-.027,sign*.037);
    p(paint,.093,.009,.001,.063,-.027,sign*.0395);
    p(orange,.021,.004,.001,.073,.006,sign*.0395);
    for(const x of [-.075,-.023,.021]) p(steel,.002,.066,.002,.068,x,sign*.039);
    for(const x of [.03,.069]) p(paint,.003,.027,.003,.068,x,sign*.033);
    p(rubber,.009,.011,.004,.068,.064,sign*.042);
    p(steel,.002,.003,.01,.063,.064,sign*.038);
  }
  // The rear shutter rises before the pallet moves. When parked, the pallet
  // is supported by a folding liftgate instead of floating above the floor.
  const loading=phase==='loading', handling=loading || phase==='unloading';
  const open=handling ? ease(t/.19)*ease((1-t)/.19) : 0;
  const h=.063-.059*open;
  p(steel,.003,h,.074,.1-h*.5,-.077);
  p(rubber,.004,.004,.073,.1-h,-.077);
  if(handling) {
    const s=loading?1-t:t;
    const out=ease((s-.24)/.42), up=1-ease((s-.68)/.27);
    const y=.005+.031*up;
    p(steel,.055,.004,.061,y-.002,-.104);
    const x=-.044-.06*out;
    p(0x865131,.043,.005,.051,y+.0025,x);
    p(0xc58a4c,.042,.034,.049,y+.022,x);
    for(const sign of sides) p(0x78522f,.043,.035,.003,y+.022,x,sign*.015);
    p(0xffefd6,.001,.01,.014,y+.022,x-.021);
  }
}
