import type { Pedestrian } from '../../../types';
import type { CounterMotion } from './motion';
import { concessions, type Station } from './service';

type Shape=(paint:number,x:number,y:number,z:number,length:number,height:number,width:number,
            tilt?:number,yaw?:number,round?:boolean)=>void;
type Hand=(side:number,x:number,y:number,z:number)=>void;
const cream=0xfff0ce,coffee=0x9a5938,ink=0x1d3035,teal=0x156958,red=0xc84434;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

export function counterGestures(shape:Shape) {
  const box:Shape=(paint,x,y,z,l,h,w,a)=>shape(paint,x,y,z,l,h,w,a,0,false);
  function parcel(p:Pedestrian,id:Station,x:number,y:number,z:number){
    const sku=p.receipt!.sku;
    const kind=sku==='cake'||sku==='fruit'?'box':concessions[id].kind;
    switch(kind) {
      case 'ticket':
        box(cream,x,y+.5,z,7,.6,4.8);
        box(red,x+2,y+.86,z,1,.2,4.8);
        for(let i=0;i<5;i++) box(ink,x-2.7+.66*i,y+.85,z,.28,.18,2.9);
        break;
      case 'coffee': case 'cold': {
        const color=kind==='coffee'?teal:sku==='slush'?0x43b9e8:0xffae38;
        shape(cream,x,y+4,z,5,8.1,5);
        shape(color,x,y+4,z,5.3,4.2,5.3);
        shape(cream,x,y+7,z,5.1,2.4,5.1);
        shape(kind==='coffee'?ink:cream,x,y+8,z,5.9,1.3,5.9);
        if(kind==='coffee') shape(ink,x+1.6,y+8.6,z,1.5,.65,2.4);
        if(kind==='cold') box(red,x,y+10,z,.54,4,.54,-.14);
        break;
      }
      case 'cone': case 'floss': {
        const cone=kind==='cone';
        box(cone?0xd79540:cream,x,y+4,z,cone?3:.8,8,cone?3:.8);
        shape(cone?cream:0xf180aa,x,y+10,z,cone?7:10,cone?7:14,cone?7:10);
        if(cone) shape(0xff9ca0,x,y+13,z,5,5,5);
        break;
      }
      case 'box':
        box(0xc49257,x,y+1,z,9.3,2,10.6);
        box(cream,x,y+2.6,z,9.6,1.4,11);
        box(teal,x,y+3.4,z,2,.25,10);
        break;
      case 'fries':
        box(red,x,y+3,z,5,6,6);
        box(cream,x,y+3,z,5.2,1.3,6.2);
        for(let i=-2;i<=2;i++) box(sku==='fries'?0xf2bc4c:0xbf7836,x+.9*i,y+7,z+i,.8,4+(i%2),.9,-.08*i);
        break;
      case 'bag':
        box(0xc4915c,x,y+4,z,5.3,8,6.8);
        box(cream,x,y+8,z,4.7,1.3,7.2);
        box(red,x,y+4,z,5.7,2,7);
    }
  }

  return function pose(p:Pedestrian,m:CounterMotion,hand:Hand,hidden:boolean,step:number) {
    const id=m.station;
    const menu=concessions[id], ticket=id==='kiosk_ticket', sign=m.mirror;
    const [,,z]=menu.pickup;
    const height=menu.pickup[1]*50;
    const bob=Math.sin(p.activityAnimTimer*1.7);
    const rest=(side:number)=>hand(side,5-step*side*10,37+3*step*step,side*16);
    if(m.employee) {
      if(!hidden) {
        box(teal,8,50,0,1.8,29,18);
        box(cream,9,47,0,.7,1.5,19);
        box(0xcb9b5b,9,57,4,.7,3.8,6);
        for(const side of [-1,1]) box(teal,8.3,67,side*7,1.4,11,2.4,-.08);
      }
      if(p.state!=='inside_building') { rest(-1); rest(1); return true; }
      const lift=ticket?6.7:0;
      const machine=menu.work;
      const target=(machine[2]-z+(ticket?.51:.758))*50;
      if(m.brew) {
        const cupZ=sign*8.5;
        shape(cream,target,56.9,cupZ,4.9,5.1,4.9);
        shape(teal,target,57,cupZ,5.1,2.3,5.1);
        shape(cream,target,58.8,cupZ,5.2,.8,5.2);
        shape(coffee,target,59.15,cupZ,4.6,.35,4.6);
        box(coffee,target,60.3,cupZ,.35,2.35,.35);
      }
      const high=height-lift+6;
      hand(sign,mix(mix(13,Math.min(33,target)+bob,m.prep),ticket?24:35,m.offer),
        mix(mix(high,machine[1]*50-lift+3+bob*1.3,m.prep),high,m.offer),
        sign*mix(13,6,m.offer));
      hand(-sign,10+6*m.prep,high+1-bob, -sign*13);
      return true;
    }
    const take=m.collect, tap=m.tap;
    if(tap>0) {
      const px=mix(9,ticket?25:28,tap*tap), py=mix(43,height+11,Math.min(1,tap*2.7));
      const pz=(ticket?7:11)*sign;
      hand(sign,px-3.8,py+.5,pz+3.45*sign);
      box(ink,px,py,pz,8,.95,4.5,.15);
      box(0x71daca,px,py+.53,pz,7,.18,3.9,.15);
    } else rest(sign);
    if(p.receipt && (m.carrying || m.offer>0 || take>0)) {
      // The order sits on the mat until the hand closes over it. A rejected
      // checkout never draws a parcel, even when the requested item is known.
      const reach=m.carrying?take:1;
      const x=mix(14,ticket?26:32.5,reach);
      const y=mix(54+bob*.4,height+(ticket?.15:.64),reach)+Math.sin(reach*Math.PI)*5;
      const side=-sign*mix(12,ticket?4.25:11.15,reach);
      parcel(p,id,x,y,side);
      const grasp=m.carrying ? 1 : take;
      // Raise the wrist above the lip before extending toward the cup.
      if(grasp) hand(-sign,mix(5,x-2,grasp*grasp),
        mix(37,y+(ticket?3:4.7),Math.min(1,grasp*2.4))+Math.sin(grasp*Math.PI)*5,
        mix(-sign*16,side-sign*3.7,grasp));
      else rest(-sign);
    } else rest(-sign);
    return true;
  };
}
