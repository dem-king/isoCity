import type { Service, Position } from '@/components/game/roam/assetPacks/streets/service';
import type { Pose } from './people';

export const blend=(a:number,b:number,t:number)=>a+(b-a)*t;
export function ramp(x:number,from=0,to=1){
  const t=Math.max(0,Math.min(1,(x-from)/(to-from)));
  return t*t*(3-2*t);
}
const mix=(a:Position,b:Position,t:number):Position=>[blend(a[0],b[0],t),blend(a[1],b[1],t),blend(a[2],b[2],t)];
export const shift=(p:Position,x:number,y:number,z:number):Position=>[p[0]+x,p[1]+y,p[2]+z];
const guestId=(n:number)=>1+n%8;
export function customer(x:number,z:number,serial:number,q:number):Pose{
  // Waiting spots follow a curved lane clear of the pick-up and departure path.
  const behind=Math.max(0,q-1);
  const f=ramp(q), offset=.067*Math.sin(serial*5.243);
  return {x:x+.223+q*.272+behind*.398+f*offset,z:z+.829+q*.926-behind*.242-f*offset*.718,
    yaw:-Math.PI+Math.min(.775,.341*q),id:guestId(serial)};
}

export function waitingGuest(s:Service,rank:number){
  const [x,,z]=s.menu.pickup;
  // Each follower reacts to the person ahead, then settles into their own stance.
  const delay=rank*.231;
  const progress=ramp(s.orderAge,delay,delay+1.38);
  const number=s.served+rank;
  const guest=customer(x,z,number,rank+1-progress);
  const t=s.clock;
  const walking=Math.sin(progress*Math.PI);
  guest.step=progress*5.65+number*2.293;
  guest.speed=walking;
  guest.look=.177*Math.sin(.85*t+number)+.172*Math.cos(.442*t+rank);
  guest.nod=.085+.061*Math.cos(t*1.467+number);
  if(rank===3){
    // Enter by the clear lane in front of the camera shop and join from the back.
    const arrival=ramp(s.orderAge,0,6.12);
    const x0=2.645+1.184*Math.cos(number*2.14);
    guest.x=blend(x0,guest.x,arrival);
    guest.z=blend(6.953,guest.z,arrival);
    guest.yaw=blend(-Math.PI,guest.yaw,arrival);
    guest.step=arrival*16.36;
    guest.speed=Math.sin(arrival*Math.PI);
  }
  if(rank===2){
    const read=ramp(progress,.65,1)*ramp(Math.sin(t*.61+number),-.65,.48);
    const u=-.144,v=.143+read*.212;
    const c=Math.cos(guest.yaw),sn=Math.sin(guest.yaw);
    guest.right={at:[guest.x+c*u+sn*v,.845+read*.363,guest.z-sn*u+c*v],weight:read};
    guest.reading=read;
    guest.nod+=read*.428;
    guest.look*=1-read;
  }
  return guest;
}

export function leaving(x:number,z:number,serial:number,time:number,drink=false){
  const t=Math.min(1,time/.68);
  const pose=customer(x,z,serial,0);
  const turn=(pose.x+7.61)/1.39;
  const bend=ramp(time,turn-.35,turn+1.18);
  const walk=Math.min(time,turn+.565);
  pose.x-=1.39*walk*t*(2-t);
  pose.z+=.384*ramp(time,0,.82);
  pose.z=blend(pose.z,2.185,ramp(time,turn-1.8,turn))+
    Math.max(0,time-turn)*1.356*ramp(time,turn,turn+.693);
  pose.yaw+=Math.PI/2*(ramp(time,0,.59)+bend);
  pose.speed=ramp(time,0,.35);
  pose.step=time*7.85;
  const {sin,cos}=Math;
  const sip=drink?ramp(time,1.622,2.416)*(1-ramp(time,2.946,3.737)):0;
  pose.nod=.159*sip;
  const u=.223-.261*sip,v=.315-.004*sip;
  const palm:Position=[pose.x+u*cos(pose.yaw)+v*sin(pose.yaw),1.163+.013*sin(time*8)+.282*sip,
    pose.z-u*sin(pose.yaw)+v*cos(pose.yaw)];
  pose.left={at:palm,weight:1};
  const item=shift(palm,.055*cos(pose.yaw)+.033*sin(pose.yaw)*sip,-.071,-.055*sin(pose.yaw)+.033*cos(pose.yaw)*sip);
  return {pose,item,sip};
}

export function servicePose(s:Service){
  const {phase:p,progress:f,menu,clock}=s;
  const {kind,work}=menu;
  const [x,y,z]=menu.pickup;
  const coffee=kind==='coffee', ticket=kind==='ticket';
  const pay=p==='payment'?Math.min(ramp(f,0,.375),1-ramp(f,.7,1)):0;
  const prep=p==='preparing'?f:p==='ready'||p==='handover'||p==='depart'?1:0;
  const pass=p==='handover'?f:p==='depart'?1:0;
  const machine=p==='preparing'?Math.min(ramp(f,0,.195),1-ramp(f,.895,1)):0;
  const queue=p==='approach'?1-ramp(f):0;
  const cashier:Position=ticket?[x+.204,y+.101,z+.041]:[x+.441,y+.149,z+.229];
  // Shift weight toward the counter during the exchange. Keep both pairs
  // of shoes outside the plinth while bringing the wrists within reach.
  const offer=Math.min(ramp(pass,.29,.476),1-ramp(pass,.592,.741));
  const take=Math.min(ramp(pass,.53,.694),1-ramp(pass,.78,.994));
  const workerZ=z-(ticket?.49:.728)+(ticket?0:.094)*offer;
  const ry=ticket?.134:0;
  const workerHome=x+.039;
  const prepX=work[0]+.172;
  // Step along the back of the cart before reaching for product. Switch back
  // to the pick-up point before presenting the parcel to the customer.
  const shiftLeft=p==='preparing'?Math.min(ramp(f,0,.246),1-ramp(f,.6,.963)):0;
  const workAmount=coffee?Math.max(shiftLeft,
    p==='ready'?1:p==='preparing'?ramp(f,0,.246):p==='handover'?1-ramp(f,.207,.421):0):shiftLeft;
  const staff:Pose={x:blend(workerHome,prepX,workAmount),z:workerZ,yaw:0,id:0,employee:true,
    floor:ry,step:workAmount*(prepX-workerHome)*6,speed:Math.abs(Math.sin(workAmount*Math.PI))*.73,
    look:.139-.359*machine,nod:.091+.335*Math.max(machine,pay,Math.sin(pass*Math.PI))};
  const lead=customer(x,z,s.served,queue);
  lead.z-=.078*take;
  lead.step=(1-queue)*5.31+s.served*2.293;
  lead.speed=Math.sin(queue*Math.PI);
  lead.nod=.064+pay*.418+.176*machine+.253*Math.sin(pass*Math.PI)+.036*Math.sin(clock*1.571);
  lead.look=.183+.109*Math.sin(clock*1.46)-pay*.465;
  if(p==='order')lead.talking=.5+.5*Math.sin(clock*16.825);
  if(p==='recipe')staff.talking=.5+.5*Math.sin(clock*14.622);

  const posBack=shift(cashier,ticket?0:-.135,-.013,ticket?-.118:-.492);
  staff.left={at:posBack,weight:pay*.78};
  const phone=shift(cashier,0,.041,.039);
  const wallet:Position=[lead.x+.248,.911,lead.z-.126];
  const tap=mix(wallet,phone,pay);
  tap[1]+=.173*Math.sin(pay*Math.PI);
  lead.right={at:shift(tap,.012,-.014,.055),weight:pay};

  // The coffee stays on the drip tray while extracting. It slides out below
  // the head before the worker can lift it past the appliance housing.
  const start:Position=coffee?work:[x,y,z-(ticket?.107:.238)];
  let item:Position=start;
  if(coffee) {
    item=mix(start,shift(start,0,0,-.169),ramp(pass,.131,.224));
    item=mix(item,[x,y+.159,z-.339],ramp(pass,.224,.37));
  }else if(p==='preparing'){
    // Carry a full-size portion clear of the equipment before setting it down.
    const from:Position=ticket?[x-.076,y+.022,z-.071]:
      [work[0],Math.max(work[1]-.041,y+.041),z-.426];
    const transfer=ramp(prep,.553,.879);
    item=mix(from,start,transfer);
    item[1]+=(ticket?.037:.161)*Math.sin(transfer*Math.PI);
  }else item=mix(start,[x,y+.123,z-(ticket?.087:.251)],ramp(pass,.125,.318));
  const stop:Position=[x,y+(ticket?0:.01),z+(ticket?.051:.057)];
  item=mix(item,stop,ramp(pass,.37,.548));
  const handed=leaving(x,z,s.served,0);
  const lift=ramp(pass,.746,.972);
  item=mix(item,handed.item,lift);
  item[1]+=.082*Math.sin(Math.PI*lift);
  const grasp=Math.min(ramp(pass,0,.134),1-ramp(pass,.558,.67));
  const collect=ramp(pass,.55,.748);
  const handPos=shift(item,coffee?-.065:-.074,coffee?.048:.069,0);
  // Start at the appliance, lift a utensil and return to the insulated tray.
  const tool:Position=coffee?[-.27,1.46,-.399]:shift(work,.012,.097,-.04);
  const stroke=Math.sin(prep*Math.PI*8);
  const utensil=shift(tool,.034*Math.cos(prep*Math.PI*8),.032*stroke,0);
  const prepHand=coffee?tool:mix(utensil,handPos,ramp(prep,.435,.528));
  staff.right={at:p==='handover'?handPos:prepHand,weight:p==='handover'?grasp:
    coffee?machine*(1-ramp(prep,.218,.36)):machine};
  lead.left={at:mix(shift(item,.061,.071,0),handed.pose.left!.at,lift),weight:collect};

  if(p==='depart') {
    const exit=leaving(x,z,s.served,s.elapsed);
    Object.assign(lead,exit.pose);
    item=exit.item;
  }
  return {staff,lead,queue,cashier,tap,pay,item,prep,pass,collect,grasp,
    tool,filling:coffee&&!s.pumpPaused&&p==='preparing'&&f>.205&&f<.858,volume:s.millilitres};
}

