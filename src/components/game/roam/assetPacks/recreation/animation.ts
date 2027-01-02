import type { Play } from './motion';

type Paint = number|string;
type Shape=(paint:Paint,x:number,y:number,z:number,length:number,height:number,width:number,tilt?:number,yaw?:number,rounded?:boolean)=>void;
type Link=(paint:Paint,d:number,ax:number,ay:number,az:number,bx:number,by:number,bz:number)=>void;
type Hand=(side:number,x:number,y:number,z:number)=>void;
const {sin,cos,PI}=Math;
const sides=[-1,1];
const charcoal=0x203439,chrome=0xc4d3d5;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));

// Citizen coordinates are thousandths of a tile. The same phase drives the
// wrists, feet, equipment and the ball, even with simulation time paused.
export function animatePlay(shape:Shape,link:Link) {
  function ball(x:number,y:number,z:number,d:number,c:number) {
    shape(c,x,y,z,d,d,d);
  }
  return (play:Play,hand:Hand,skin:Paint,shirt:Paint,hidden:boolean)=>{
    const {action,clock,cycle:t}=play,range=play.reach*50;
    const wave=sin(clock*3.1);
    if(action==='walk'||action==='watch'||action==='lift') return false;
    if(action==='swim') {
      if(!hidden) {
        shape(shirt,-18,-2,0,42,18,24,.24);
        shape(skin,0,2,0,10,12,10);
        shape(shirt,-23,.1,0,38,4,22);
      }
      for(const side of sides) {
        const a=clock*4.2+side*PI/2;
        const x=16*cos(a)-10,y=16*sin(a)+1,z=side*16;
        link(shirt,8,-11,0,side*10,x,y,z);
        link(skin,6,x,y,z,x+14,y-6,side*17);
        shape(skin,x+17,y-6,side*17,10,4,6);
      }
      return true;
    }
    if(action==='shoot') {
      const wind=clamp((t-.36)/.14),follow=clamp((.69-t)/.19);
      const lift=wind*follow;
      const bounce=Math.abs(cos(t*PI*3/.36));
      const wrist=47+9*bounce;
      for(const side of sides) hand(side,18+3*lift,wrist+(92-wrist)*lift,side*(15-9*lift));
      let x=22,y=6+42*bounce,z=15;
      if(t>=.36 && t<.5) {y=48+50*wind;z=15*(1-wind);}
      if(t>=.5 && t<.76) {
        const u=(t-.5)/.26;
        x=22+(range-22)*u;z=0;
        y=98+(play.target*50-98)*u+246*u*(1-u);
      } else if(t>=.76) {
        const u=(t-.76)/.24,drop=clamp(u/.36),rebound=clamp((u-.36)/.64);
        x=range-(range-22)*rebound;
        z=15*rebound;
        y=6+(play.target*50-6)*(1-drop*drop)+42*rebound+96*rebound*(1-rebound);
      }
      ball(x,Math.max(6.1,y),z,12.2,0xed7023);
      shape(charcoal,x,y,z,12.33,.68,12.33,t*18);
      return true;
    }
    if(action==='kick') {
      const u=clamp((t-.2)/.48),back=clamp((t-.68)/.32);
      for(const side of sides) hand(side,6-side*8*sin(t*PI*2),38,side*22);
      const x=20+(range-20)*(u-back);
      const y=5.6+play.target*50*u*(1-back)+135*u*(1-u);
      ball(x,y,5,11,0xf5ebd7);
      shape(charcoal,x,y,5,4,11.24,4,x*.16);
      return true;
    }
    if(action==='serve'||action==='bat'||action==='putt') {
      const golf=action==='putt',bat=action==='bat',swing=sin(2*PI*(t-.23));
      const x=16+11*swing,z=golf?7:22,y=golf?37:56+9*swing;
      hand(1,x,y,z);
      hand(-1,golf?x-1:12,golf?y+3:46,golf?z-3:-20);
      const end=x+12+9*swing, high=golf?3:y+(bat?2:12);
      link(charcoal,2.1,x,y,z,end,high,z);
      if(golf) shape(chrome,end,1.66,z,2.4,3.17,6.1);
      else if(bat) link(0xd7ad75,3.32,end-1,high,z,end+20,high,z);
      else {
        shape(0xc03c27,end+8,high,z,1.3,17,12.5,.28);
        shape(0xe9eff5,end+8,high,z,1.38,15.5,11,.28);
      }
      const hit=golf?29:bat?41:36;
      const f=clamp((t-.23)/.52),back=clamp((t-.75)/.25);
      const ahead=hit+(range-hit)*(f-back);
      const diameter=golf?2.14:bat?3.7:3.35;
      const up=diameter/2+(golf?0:(bat?56:66)*(1-f+back)+310*(f*(1-f)+back*(1-back)));
      ball(ahead,up,z,diameter,bat||golf?0xfff9dc:0xdbfb4e);
      return true;
    }
    if(action==='skate') {
      shape(0x1d5158,0,-1.7,0,44,2.96,12,0,0,false);
      for(const s of sides) for(const end of sides) ball(15*s,-5.11,4.75*end,4.66,0xe29d3c);
    }
    for(const side of sides) {
      if(action==='arcade') hand(side,27.7,side<0?59:52+wave,side<0?-12.1:7.2);
      else if(action==='vr') hand(side,14.5,40.5,side*20);
      else if(action==='swing') hand(side,0,57,side*23.5);
      else if(action==='ride') hand(side,22,44,side*14);
      else if(action==='slide'||action==='skate') hand(side,14,action==='skate'?54+6*side*wave:47,side*31);
      else if(action==='garden') hand(side,31+3*wave,53+7*side*wave,side*12);
      else if(action==='cheer') hand(side,23,61+10*wave,side*(4+10*Math.abs(sin(6*clock))));
      else hand(side,18,32,side*13);
    }
    return true;
  };
}
