import { coasterLayouts,coasterPlan,kartPlan,riverPlan,riverHeight } from './tracks';
import { isPitch, pitches } from '@/games/isocity/types/sports';

type Box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,yaw:number)=>void;

// Map altitude uses only the existing regional box batch. Keep the boundaries
// and principal stands on the same centres as the two baked detail levels.
export function pitchOverview(type:string,side:number,x:number,z:number,yaw:number,mirror:number,box:Box) {
  const leisure=['river_rapids','log_flume','mini_golf_course','go_kart_track','roller_coaster_small','amusement_park'].includes(type);
  if(!leisure && type!=='twin_tennis_courts' && (!isPitch(type)||side!==pitches[type])) return false;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  function block(u:number,v:number,w:number,d:number,y:number,h:number,paint:number) {
    box(x+(u*mirror*c+v*s)/20,y/20,z+(v*c-u*mirror*s)/20,w/20,h/20,d/20,paint,yaw);
  }
  const clay=0xb3714d,grass=0x539449,white=0xecebdd,steel=0x697b87;
  if(leisure) {
    block(0,0,20*side-.06,20*side-.06,0,.12,0x89a958);
    if(type==='mini_golf_course'){
      for(const u of [-19,0,19]) for(const v of [-19,0,19]) block(u,v,3,14,.12,.08,grass);
      block(14,3,2.7,2.7,.12,5.1,white);
      return true;
    }
    const l=coasterLayouts[type==='amusement_park'?type:'roller_coaster_small'];
    const kart=type==='go_kart_track',water=type==='river_rapids'||type==='log_flume',flume=type==='log_flume';
    const {path,heights}=coasterPlan(l.w,l.d,l.high,32);
    const pts=kart?kartPlan(2):water?riverPlan(flume,3):path;
    pts.forEach(([a,b],i)=>{
      const [u,v]=pts[(i+1)%pts.length],dx=u-a,dz=v-b;
      const p=((u+a)/2+(kart?0:l.x))*mirror,q=(v+b)/2+(kart?0:l.z);
      const h=kart?.14:water?riverHeight(flume,i/3):heights[i];
      box(x+(p*c+q*s)/20,h/20,z+(q*c-p*s)/20,Math.hypot(dx,dz)/19,kart?.002:.046,
        kart?.4:water?.246:.09,kart?steel:water?0x2da4b6:clay,yaw-Math.atan2(dz,dx*mirror));
      if(!kart && i%2===0) block(a+l.x,b+l.z,.5,.5,.1,h,steel);
    });
    if(type==='amusement_park'){
      block(0,45,9,108,.13,.02,0xcdbb95);
      for(const t of [-1,1]) block(t*47,43,17,17,.15,6,clay);
      for(let j=0;j<20;j++) block(-50+15*Math.cos(j*Math.PI/10),-45,4.6,3,17+15*Math.sin(j*Math.PI/10),3.7,white);
    }
    return true;
  }
  const baseball=type.startsWith('baseball');
  block(0,0,20*side-.04,20*side-.04,0,.12,baseball||type==='football_field'?grass:type==='basketball_courts'?clay:0xb8b8ae);
  if(type==='central_sports_park') {
    block(0,0,59.94,59.94,.12,.02,0x80a352);
    block(-8,-15,36,18,.14,.02,grass);
    block(-8,-15,.14,18,.16,.02,white);
    block(-8,12,24,17,.14,.03,0x3894ae);
    block(18,11,7.6,7.6,3.6,1.6,0xc58648);
    return true;
  }
  if(baseball) {
    const major=side===6;
    const a=major?27.432:18.288,home=major?46:23;
    block(-home+a*.5,home-a*.5,a,a,.12,.04,clay);
    if(major) for(const t of [-1,1]) {
      block(26.7*t,53.27,49,5.74,.12,2.55,0x207477);
      block(26.7*t,54.5,49,3.28,5.65,1.52,0x207477);
      block(-54.5,25.2*t,3.28,49,5.56,1.52,0x215b79);
      block(26.7*t,52.64,49,7.66,11.86,.23,white);
      block(-53.27,25.2*t,5.74,49,.12,2.55,0x215b79);
      block(-52.64,25.2*t,7.66,49,11.77,.23,white);
    }
    return true;
  }
  const soccer=type==='soccer_field_small',stadium=type.includes('stadium');
  const pool=type==='swimming_pool',basket=type==='basketball_courts',gridiron=type==='football_field';
  const [w,d]=stadium?[105,68]:gridiron?[48.768,109.728]:soccer?[18,36]:pool?[20,25]:basket?[15,28]:[10.97,23.77];
  for(const u of basket?[-9.5,9.5]:type==='twin_tennis_courts'?[-9,9]:[0]) {
    block(u,0,w,d,.12,.04,pool?0x319fb5:basket?0x457a72:type==='clay_tennis_court'?clay:type.includes('tennis')?0x3f79a6:grass);
    for(const t of [-1,1]) {
      block(u+t*w/2,0,.13,d,.16,.022,white);
      block(u,t*d/2,w,.13,.16,.022,white);
    }
    if(pool) for(let j=-3;j<=3;j++) block(j*2.5,0,.11,d,.16,.09,white);
    else block(u,0,stadium ? .13 : w,stadium?d:.13,.16,type.includes('tennis') ? .96 : .026,white);
  }
  for(const t of [-1,1]) {
    if(stadium) {
      block(0,48.15*t,102,12.3,.12,5.25,type==='stadium'?0x368174:0x205892);
      block(0,53.42*t,103,4.92,8.35,2.14,type==='stadium'?0x368174:0x205892);
      block(0,48.33*t,103,15.84,15.33,.23,white);
      block(t*57.74,0,3.28,74,.12,1.56,steel);
    } else if(gridiron) block(38.74*t,0,11.48,84,.12,4.82,0x3577a0);
    else if(soccer||pool) block((pool?15.7:14.4)*t,0,3,21,.12,2.2,steel);
  }
  return true;
}
