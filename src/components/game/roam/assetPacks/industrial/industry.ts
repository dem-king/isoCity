import { type K, crate, dark, entry, flat, floor, gable, glass, hall, iron, ivory, ladder, line, pad,
  panes, pi, pipe, red, rim, safety, shed, stack, tank, wood, zinc } from './common';
import { bin, truck } from './equipment';

const clay=0xa06550, chalk=0xd4cbb6, slate=0x516374, blue=0x356482;

function teeth(k:K,x:number,f:number,w:number,d:number,y:number,n:number) {
  const pitch=d/n, rise=pitch*.52;
  for(let i=0;i<n;i++){
    const z=f-pitch*i;
    k.box(x,y+rise/2,z-pitch/2,w+.42,.18,Math.hypot(pitch,rise)+.14,i%2?0x5c6e80:slate,'metal',0,Math.atan2(rise,pitch));
    k.box(x,y+rise/2,z-pitch+.06,w,rise,.13,glass,'curtain');
    for(const s of [-1,1]) {
      const a=x+s*w/2;
      if(s>0 || k.open && k.near) k.face([[a,y,z],[a,y,z-pitch],[a,y+rise,z-pitch]],chalk,'plaster');
      if(s<0 || k.open && k.near) k.face([[a,y,z],[a,y+rise,z-pitch],[a,y,z-pitch]],chalk,'plaster');
      if(!k.near) continue;
      line(k,[a,y,z],[a,y+rise,z-pitch],.19,zinc);
      line(k,[a,y,z-pitch],[a,y+rise,z-pitch],.17,iron);
    }
    if(!k.near) continue;
    k.box(x,y+rise,z-pitch,w+.5,.2,.26,iron,'metal');
    k.box(x,y+rise*.44,z-pitch-.04,w,.105,.15,zinc,'metal');
    for(let j=0;j<=10;j++){
      const a=x+w*(j/10-.5);
      k.box(a,y+rise/2,z-pitch-.05,.126,rise,.14,zinc,'metal');
      line(k,[a,y+.1,z],[a,y+rise+.1,z-pitch],.071,slate);
    }
    if(k.open) {
      k.box(x,y,z-pitch,w,.2,.19,iron);
      for(let j=0;j<8;j++){
        const a=x+w*(j/8-.5);
        line(k,[a,y+(j%2)*rise,z-pitch+.2],[a+w/8,y+((j+1)%2)*rise,z-pitch+.2],.1,iron);
      }
    }
  }
}

function sawtooth(k:K){
  pad(k,2);
  hall(k,3,7,21,24,9,chalk,'plaster',[[-2,5.6,5.2],[7.6,5.6,5.2]]);
  teeth(k,3,7,21,24,9+floor,4);
  panes(k,3,7.65,7,19,1.52,10);
  hall(k,-12.5,11,9.7,13,5.6,0xc0c1b6,'concrete',[[-12.5,4,3.8]],'roll',iron,false);
  flat(k,-12.5,11,9.7,13,5.82); k.hvac(-13,6.05,4,1.6);
  tank(k,-12.8,-10,6.2,12,zinc,.25,floor,true);
  for(const z of [-13.7,-8.4]){
    stack(k,16.3,z,floor,z< -10?18:16.5,2.14,0xb4ada4);
    pipe(k,[[13.2,6,z],[16.3,6,z]],.79);
  }
  // Combustion-air manifold on the exposed gable end.
  k.box(16.19,2.68,.64,4.87,4.96,12.38,0x939fa1,'metal');
  k.box(16.19,5.25,.64,5.17,.23,12.66,iron,'metal');
  for(const z of [-3.23,.57,4.37]){
    pipe(k,[[13.26,8.52,z],[16.65,8.52,z],[16.65,5.23,z]],1.14,zinc);
    if(k.near){
      k.box(18.64,2.69,z,.13,3.54,2.7,iron,'blind');
      k.box(16.65,5.46,z,1.67,.24,1.63,zinc,'metal');
      for(const sign of [-1,1]) k.box(18.73,2.73,z+1.41*sign,.14,3.91,.11,zinc,'metal');
    }
  }
  pipe(k,[[-12.8,12,-10],[-12.8,14,-10],[-8.3,14,-10],[-8.3,6,-10],[-7.3,6,-10]],.5);
  crate(k,-7,11,2); crate(k,-7,13.2,2);
  if(k.near) {
    crate(k,-7,11,1.9,1.9);
    k.box(-2,6.42,7.15,3.14,.76,.19,blue,'metal');
    for(let i=0;i<3;i++) k.box(-2.87+.85*i,6.45,7.26,.55,.31,.06,ivory,'plain',0,0,.33);
    k.box(-12.5,4.88,11.08,4.1,.42,.2,slate,'blind');
    ladder(k,-16.47,11.28,.22,6.42);
    for(const x of [-5.1,1.1,4.5,10.7]) k.box(x,.237,13.4,.15,.027,10.55,ivory);
  }
}

function warehouse(k:K){
  pad(k,2);
  hall(k,-4.5,6,24,23,9.2,0xdedbd0,'concrete',[[-10,6.3,5.3],[1,6.3,5.3]]);
  gable(k,-4.5,6,24,23,9.42,4.65,0x59748b,0xcdcaba,'metal','plaster');
  panes(k,-4.5,7.48,6,18.7,1.54,10);
  hall(k,13,-2,10.7,14.7,5.6,0xb8b4a9,'concrete',[[13,2.4,3.1]],'shop',iron,false);
  gable(k,13,-2,10.7,14.7,5.82,2.12,slate,chalk);
  shed(k,-4.5,8,21,2.1,5.97,.46,iron);
  for(const x of [.2,2.1]) crate(k,x,8.2,1.76);
  crate(k,10,2,2.3); crate(k,12.6,2.2,2.3); crate(k,10,2,2.1,2.152);
  if(!k.near) return;
  for(const s of [-1,1]){
    k.box(-4.5+s*2,11.31,6.05,.11,1.41,.2,iron);
    for(const x of [-10,1]) k.box(x+s*3.55,.238,12.7,.14,.026,12.55,ivory);
  }
  panes(k,-4.5,11.28,6,3.9,1.44,4);
  bin(k,14.5,8,3.4,5.7,2.8,blue);
}

function freight(k:K){
  pad(k,2,0x818385);
  const bays:[number,number,number][]=[-14,-7,0,7,14].map(x=>[x,4.55,4.67]);
  hall(k,0,3,36,19.5,7.35,0xc8c9bf,'metal',bays);
  k.at(0,0,-6.75,pi/2,()=>gable(k,0,18,19.5,36,7.57,3.84,0x718496,zinc));
  k.box(0,6.53,3.15,36,.94,.33,blue,'metal');
  shed(k,0,5.25,35.6,2.4,5.62,.37,slate);
  for(const x of [-10.5,-3.5,3.5,10.5]) {
    k.box(x,.245,11,.17,.036,14.8,ivory);
    k.box(x,9.84,-2.36,1.78,.16,3,glass,'glass',0,.375);
    if(k.near) k.box(x,9.84,-11.14,1.78,.16,3,glass,'glass',0,-.375);
  }
  for(const x of [-7,7]) bin(k,x,8.5,2.57,5,2.65,x>0?blue:ivory);
  crate(k,13.25,7,2.4); crate(k,16,7,2.4);
}

function workshop(k:K){
  pad(k,2,0x878786);
  hall(k,0,3,35,19.5,8.35,ivory,'plaster',[[-12,6.25,5.35],[-2,6.25,5.35],[11,2.7,3.14]],'roll',blue);
  flat(k,0,3,35,19.5,8.57);
  k.box(0,7.22,3.16,35,1.59,.37,blue,'metal');
  panes(k,6.59,2.73,3,4.17,3.14,3); panes(k,14.78,2.73,3,3.32,3.14,2);
  shed(k,10.9,5.63,12.34,2.83,4.5,.57,blue);
  for(const x of [-9,9]) k.hvac(x,8.8,-10,1.75);
  for(const x of [-16,-7,2,7,12,17]) k.box(x,.24,12,.14,.03,10.75,ivory);
  for(const x of [-3.6,-.4]) k.box(x,.37,9.3,.51,.3,6.1,safety,'metal');
  if(k.near) for(const x of [3.8,5.4]) for(let i=0;i<4;i++)
    k.drum(x,.46+i*.49,6.7,1.44,.47,dark,'plain',1.44,16);
}

function small(k:K){
  pad(k,1);
  hall(k,-3,3,11,11.6,7.66,clay,'brick',[[-3,4.14,4]]);
  flat(k,-3,3,11,11.6,7.88,0x777674);
  panes(k,-3,6.04,3,9.26,1.62,6);
  for(const x of [-6.25,-3.62]){
    stack(k,x,-5.76,8.11,5.95,1.07,0xd5d4cb,0);
    if(k.near) k.hvac(x,8.11,-.74,.94);
  }
  bin(k,5.8,-3.95,4.58,8,3.12,blue);
  bin(k,6.4,3.31,3.31,5.42,2.6,slate);
  for(const z of [-6,-3]) pipe(k,[[2.3,6.7,z],[5.7,6.7,z],[5.7,3.25,z]],.5);
  crate(k,1.61,4.52); crate(k,1.53,6.35); crate(k,-7.42,4.43,1.8);
}

function brick(k:K){
  pad(k,1);
  hall(k,-3.4,5.33,9.7,13.22,5.77,clay,'brick',[[-3.4,4.3,3.65]]);
  teeth(k,-3.4,5.33,9.7,13.22,5.99,3);
  hall(k,5.22,4.34,6.55,6.81,3.95,0x965643,'brick',[[5.22,2.1,2.86]],'roll',iron,false);
  flat(k,5.22,4.34,6.55,6.81,4.17);
  stack(k,5.7,-5.98,floor,14.8,2,0xd3cfc2);
  pipe(k,[[1.3,4.1,-5.98],[5.7,4.1,-5.98]],.62);
  bin(k,1.2,6.72,2.71,2.99,2.6,slate);
  if(k.near) { ladder(k,-7.4,5.61,floor,6); k.hvac(5.41,4.4,.23); }
}

function medium(k:K){
  pad(k,2);
  hall(k,-6,-2,17.1,15,12,0xb4ae9e,'concrete',[[-6,4.6,5.2]],'roll',iron,false);
  flat(k,-6,-2,17.1,15,12.22);
  for(const x of [-10,-3]) k.box(x,13.28,-9.5,2.67,1.68,10,slate,'blind');
  hall(k,-9.8,11,14,12.86,7.2,chalk,'plaster',[[-9.8,5.4,4.85]]);
  gable(k,-9.8,11,14,12.86,7.42,3.53,0x635f59,chalk);
  hall(k,11,5,12,13,6.6,chalk,'concrete',[[11,4.65,4.5]],'roll',iron,false);
  flat(k,11,5,12,13,6.82); k.hvac(11,7.05,-2,1.4);
  for(const [x,z] of [[7,-13.6],[14.5,-13.6]]) {
    tank(k,x,z,5.68,14,zinc,.29,floor,x<10);
    pipe(k,[[x,9,z],[x,9,-9.6+x*.11],[2,9,-9.6+x*.11]],.63);
  }
  for(const x of [-16.6,1.1]) stack(k,x,-13.4,x>0?12.45:floor,x>0?9:18,1.92);
  for(const x of [-.3,3.6]) bin(k,x,7,3.24,6.1,2.92,x>1?blue:0x9e8860);
  crate(k,-4.41,13,2); crate(k,15.25,8,2.42);
}

function brewery(k:K){
  pad(k,1,0x847b70);
  hall(k,-3.18,5,10.7,12.91,7,0x896959,'brick',[[-3.18,3.46,3.1]],'barn',0x56372a);
  flat(k,-3.18,5,10.7,12.91,7.22,0x90867b,iron);
  panes(k,-3.18,5.59,5,9,1.67,5);
  stack(k,-6,-5,7.45,5.62,1.55,iron,0);
  for(const [z,h] of [[-5.6,10.87],[.31,7.35],[5.82,4.15]]){
    tank(k,5.56,z,4.42,h,0xb5704e,.32);
    pipe(k,[[5.56,h+1.6,z],[5.56,h+2.55,z],[-.2,h+2.55,z],[-.2,z>4?5.4:7.45,z>4?4.8:z]],.42,0xba8667);
  }
  ladder(k,-7.76,5.36,floor,7.4);
  for(const x of [-6.44,-.06]) tank(k,x,7.2,1.55,2.1,wood,.04);
}

export const workshops = [
  entry('factory_small','小工厂',1,'normal',42,'双烟囱、砖墙和蓝色料箱',small,[-3,3,4.14,4]),
  entry('factory_medium','中型工厂',2,'normal',43,'高低联跨、储罐与包装车间',medium,[-9.8,11,5.4,4.85]),
  entry('warehouse','仓库',2,'normal',41,'双跨钢板屋面、出货雨棚和装卸位',warehouse,[-10,6,6.3,5.3]),
  entry('brick_workshop','红砖工坊',1,'water1',20,'砖墙、阶梯顶、独立排烟塔',brick,[-3.4,5.33,4.3,3.65]),
  entry('sawtooth_factory','锯齿顶厂房',2,'water1',21,'四跨北向采光窗、钢桁架和双排烟筒',sawtooth,[-2,7,5.6,5.2]),
  entry('freight_depot','货运仓库',2,'water1',23,'五个货位、双坡长屋脊和装卸车道',freight,[-14,3,4.55,4.67]),
  entry('vehicle_workshop','车辆维修厂',2,'water1',33,'双车位、接待窗和检修坪',workshop,[-12,3,6.25,5.35]),
  entry('microbrewery','精酿工坊',1,'shops',10,'铜锅、冷凝管、木桶和吊装门',brewery,[-3.18,5,3.46,3.1]),
];

function pylon(k:K,x:number,z:number,h:number){
  for(const s of [-1,1]){
    for(const t of [-1,1]) line(k,[x+s*1.78,floor,z+t*1.78],[x+s*.33,h,z+t*.33],.21,iron);
    k.box(x,h*(s>0?.81:.94),z,6.42,.19,.53,iron,'metal');
    if(!k.near) continue;
    for(let i=0;i<5;i++){
      const a=1.78-i*.29,b=a-.29;
      for(const t of [-1,1]){
        line(k,[x+a*t,floor+(h-floor)*i/5,z+s*a],[x-b*t,floor+(h-floor)*(i+1)/5,z+s*b],.107,iron);
        line(k,[x+a*s,floor+(h-floor)*i/5,z+t*a],[x+b*s,floor+(h-floor)*(i+1)/5,z-t*b],.107,iron);
      }
    }
  }
}

function chemical(k:K){
  pad(k,2,0xa7a699);
  hall(k,-10.7,1,14.4,17.4,10.1,0x939998,'concrete',[[-11,4.7,4.89]]);
  flat(k,-10.7,1,14.4,17.4,10.32,0x666d66,iron);
  panes(k,-10.7,7.88,1,12.41,2.1,6);
  for(const x of [-15.6,-12.3,-9]) stack(k,x,-12.34,10.55,10-(x+15.6)*.41,1.31,0xcac9b9,0);
  for(const [x,z,d,h,c] of [[-2.5,10,7.64,9.4,ivory],[6.8,11.81,7,6.7,0xbbb5a5],
    [14.93,9.7,5.63,9.34,0xd1c7b1],[13.2,.92,6.12,12.51,zinc],[-16.5,11,4.44,6.31,0xbe793e]]) {
    tank(k,x,z,d,h,c,.21,floor,x===-2.5);
    pipe(k,[[x,z>10?6.11:7.19,z],[x,z>10?6.11:7.19,3.8]],.46);
  }
  for(const x of [1.73,6.93]){
    tank(k,x,-7.72,4.14,12.55,iron,.2);
    pipe(k,[[x,9,-7.72],[x,9,2.6],[x,7.19,2.6],[x,7.19,3.8]],.95,0xb19058);
    if(k.near) rim(k,x,12.74,-7.72,2.07,.95,safety);
  }
  for(const h of [6.11,7.19]) pipe(k,[[-16.5,h,3.8],[15,h,3.8]],.46,zinc);
  for(const x of [-15,-2,6,14]){
    k.box(x,3.66,3.8,.22,7.25,.26,iron,'metal');
  }
  for(const x of [3.1,14.9]) pylon(k,x,-15.27,18.3);
}

function pipeWorks(k:K){
  pad(k,2);
  hall(k,-3,1,15,17,14.84,0xa99888,'concrete',[[-2,5.45,5.2]]);
  flat(k,-3,1,15,17,15.06,0x756f69);
  panes(k,-3,10.53,1,13.4,3.2,6);
  for(const x of [-7,-2]) k.hvac(x,15.29,-10,1.61);
  hall(k,11.8,4,12,16,8.15,0xabb1ac,'concrete',[[11.8,5.3,4.6]],'roll',iron,false);
  flat(k,11.8,4,12,16,8.37);
  hall(k,-12.8,12,10,10,5.9,0xc0b9a5,'brick',[[-13,4.8,4.12]],'roll',iron,false);
  flat(k,-12.8,12,10,10,6.12,0x8e6755);
  for(const x of [-16,-12.4,8.5,12,15.5]) stack(k,x,-14.5,floor,x>0?14:22,1.5,zinc,0);
  for(const x of [-15.69,-11.72]) tank(k,x,-4.76,3.58,12.7,zinc,.25);
  for(let i=0;i<3;i++){
    const x=[-7.5,-5.88,3.42][i], z=6.7+i*2.15;
    pipe(k,[[x,15.19,-3],[x,17.13+i*1.12,-3],[x,17.13+i*1.12,z],[x,6.84+i*.47,z],[7.1+i*1.35,6.84+i*.47,z],[7.1+i*1.35,6.84+i*.47,4]],.86,i===2?0xa1684a:zinc);
  }
  for(const x of [2.4,5.85]){
    for(const z of [6.43,11.38]) k.box(x,3.3,z,.29,6.51,.31,iron,'metal');
    k.box(x,6.33,8.91,.37,.31,5.38,iron,'metal');
    if(k.near){
      line(k,[x,.28,6.43],[x,6.31,11.38],.131,iron);
      line(k,[x,.28,11.38],[x,6.31,6.43],.131,iron);
      for(let j=1;j<=2;j++) k.box(x,6.49+j*.23,6.71+j*2.15,.36,j*.49,.4,iron,'metal');
    }
  }
  ladder(k,4,1.28,floor,15.2);
}

function complex(k:K){
  pad(k,2);
  hall(k,2,2,19,18.4,9.55,0x597786,'metal',[[3,6.31,5.28]]);
  flat(k,2,2,19,18.4,9.77,0x606e6c,blue);
  k.box(2,7.68,2.12,19,1.21,.29,safety,'metal');
  tank(k,-13,-10,8.4,16.75,0x73858b,.18,floor,true);
  for(const z of [-5,1.75]) tank(k,15.46,z,5.82,13.66,zinc,.26);
  for(const z of [-8.8,-11.2]) pipe(k,[[-13,16.5,z],[-13,19.65,z],[-2,19.65,z],[-2,10,z]],1.66);
  for(const x of [-14.04,13.22]){
    bin(k,x,11.34,5.56,11.76,3.53,blue);
    k.box(x,4.01,8,4.38,1.64,4,iron,'metal');
    k.box(x,5.75,8,3.14,2.15,2.32,safety,'metal');
    k.box(x,6.13,9.19,2.85,1.06,.17,glass,'glass');
    line(k,[x,6.42,7.25],[x*.75,12.8,8.31],1.22,safety);
    line(k,[x*.75,12.8,8.31],[x*.58,9.38,14.7],.88,safety);
    line(k,[x*.58,9.38,14.7],[x*.58,5.4,14.7],.25,iron);
    k.box(x*.58,5.19,14.7,1.55,.65,1.52,iron,'metal');
    if(k.near){
      for(const q of [-1,1]){
        line(k,[x+.37*q,6.37,8.47],[x*.75+.37*q,11.92,9.22],.21,iron);
        line(k,[x*.75+.41*q,12.41,8.93],[x*.58+.41*q,9.81,14.65],.139,zinc);
        line(k,[x*.58+q*.69,5.24,14.7],[x*.58+q*.38,4.33,14.7],.18,safety);
      }
      k.ball(x*.75,12.8,8.31,1.61,1.65,1.65,iron,'metal');
      k.box(x,7.02,8,.35,.37,.35,0xfe8128,'lit');
    }
  }
}

function large(k:K,mode=0){
  pad(k,3,0x888983);
  const c=mode===2?0xaca99e:0x81796d;
  hall(k,-3,6,22,28,17.4,c,'concrete',[[-3,7.1,6.4]]);
  if(mode===4) teeth(k,-3,6,22,28,17.62,4);
  else{
    flat(k,-3,6,22,28,17.62,0x716d61,iron);
    for(const z of [-16,-8,-.4]) k.hvac(-3,17.85,z,2.65);
  }
  panes(k,-3,11.45,6,19.95,4,10);
  hall(k,18,3,16.52,19,9.86,0xb1b1a3,'concrete',[[17,6.3,5.64]],'roll',iron,false);
  flat(k,18,3,16.52,19,10.08);
  for(const x of [13,17,21]) {
    pipe(k,[[x,10.31,-4],[x,13,-4],[x,13,-10],[8,13,-10]],1.13,zinc);
  }
  for(let i=0;i<3;i++){
    const x=-24+i*6;
    stack(k,x,-25,floor,26+i*4.25,3,0xcec4af,mode===4?1:2);
  }
  for(const x of [14.1,22.69]) stack(k,x,-21.5,floor,mode===2?19:28,3.42,zinc,2);
  if(mode===4){
    hall(k,-21.71,12,12.83,27.56,10.87,0x91a3a6,'metal',[[-21.71,5.62,4.6]],'roll',iron,false);
    gable(k,-21.71,12,12.83,27.56,11.09,3.83,blue,0xa4a8a6);
    truck(k,-21.71,18,ivory);
  } else {
    for(const z of [-14,-3,8]) tank(k,-21,z,mode===2&&z===8?7.77:10.57,z===-14?17:12,mode===1?ivory:zinc,.29,floor,z===8);
    for(const h of [5.59,8.75]) pipe(k,[[-21,h,8],[-16,h,8],[-16,h,-13],[-12,h,-13]],1.14);
  }
  if(mode===1){
    for(const x of [-20,-7,6,19]) tank(k,x,21,11.45,7.41,0xd9d3c3,.14);
    for(let i=0;i<2;i++) pipe(k,[[6,4+i,6],[6,4+i,14.26+i],[-20,4+i,14.26+i],[-20,4+i,21]],.6);
  } else if(mode===2){
    hall(k,-16,20,18,8,7.86,chalk,'metal',[[-12,5,4.3]],'roll',iron,false);
    flat(k,-16,20,18,8,8.08); truck(k,17,11,ivory);
    for(const x of [3,7]) crate(k,x,17,3.5);
  } else if(mode===4){
    for(const x of [4,10,16,22]) bin(k,x,20,5,11,4.5,0x66866c);
    truck(k,16,9,0xd4c19b);
  } else {
    for(const x of [9.56,13.62,17.68]){
      pipe(k,[[x,4,3],[x,4,10],[x,9,10],[x,9,24],[x,.21,24]],1.61);
    }
    for(const z of [14,21]){
      k.box(13.62,8.02,z,10.91,.54,.48,iron);
      for(const x of [8.44,18.8]) k.box(x,4,z,.51,8,.51,iron);
    }
    tank(k,-12,16.69,8.19,10.75,zinc,.37); bin(k,24,7,5.3,6,4,slate);
  }
  if(k.near) {
    ladder(k,6.6,6.44,floor,17.71);
    for(const x of [-12.64,5.88]) pipe(k,[[x,floor,6.82],[x,16.44,6.82],[x,16.44,5.87]],.79,0x99745c);
  }
}

function heavy(k:K){
  pad(k,1);
  hall(k,-5.56,6.2,6.6,14.77,9.3,0x928e87,'concrete',[[-5.56,3.83,4.99]]);
  flat(k,-5.56,6.2,6.6,14.77,9.52);
  hall(k,3.84,-1,11.6,7.44,7.46,0xb2ab98,'concrete',[[4.41,4.24,4.68]],'roll',iron,false);
  flat(k,3.84,-1,11.6,7.44,7.68);
  for(const z of [-5.7,-1.7]) stack(k,-5.93,z,9.75,6.33,1.6,iron,1);
  for(const x of [1.1,7.83]) k.box(x,3.8,4.25,.42,7.4,.51,safety,'metal');
  k.box(4.46,7.67,4.25,7.38,.67,.67,safety,'metal');
  k.box(4.46,5.81,4.25,.14,3.14,.14,iron);
  if(k.near){
    k.hvac(2.51,7.91,-4.73,1.33);
    k.hvac(6.51,7.91,-4.73,1.33);
    for(const x of [1.1,7.83]) {
      k.box(x,.45,4.25,.84,.57,1.41,iron,'metal');
      line(k,[x,6.18,4.25],[x>4?6.48:2.45,7.44,4.25],.28,safety);
    }
    k.box(4.46,7.53,4.26,1.41,1.12,1.19,iron,'metal');
    k.box(4.46,4.25,4.24,.91,.35,.84,safety,'metal');
  }
  if(k.near) for(let j=0;j<4;j++) k.box(4.46,.42+j*.39,4.25,4.76,.36,3.77,j%2?iron:slate,'metal');
}

function construction(k:K) {
  pad(k,1,0x9e8a70);
  for(let i=0;i<3;i++){
    const y=floor+i*3.75;
    for(const x of [-7,-2.14,2.72]) for(const z of [-6.9,-1.71,3.47])
      k.box(x,y+1.88,z,.47,3.76,.47,0xb7b5a9,'concrete');
    k.box(-2.14,y+3.72,-1.71,10.52,.29,11.16,0x9f9e96,'concrete');
    if(k.near) {
      k.box(-2.14,y+4.01,3.81,10.5,.51,.12,0xce701e,'metal');
      for(const x of [-7,-2.14,2.72]) k.box(x,y+4.32,3.75,.1,1.04,.1,iron);
      k.box(-2.14,y+4.8,3.75,10.5,.06,.12,safety,'metal');
    }
    if(i<2) k.box(-4.52,y+1.8,-6.9,4.75,3.6,.37,clay,'brick');
  }
  for(const s of [-1,1]) for(const t of [-1,1]){
    k.box(6+s*.76,9.11,-3+t*.76,.21,18.21,.21,safety,'metal');
    if(k.near) for(let i=0;i<10;i++){
      const x=6+s*.76,z=-3+t*.76;
      line(k,[x,.16+i*1.8,z],[s===t?12-x:x,.16+(i+1)*1.8,s===t?z:-6-z],.13,safety);
    }
  }
  k.box(0,17.48,-3,18.21,.53,1.67,safety,'metal');
  k.box(8.06,17.18,-3,1.97,1.93,2.1,iron,'concrete');
  k.box(4.27,16.45,-3,1.91,1.79,1.82,glass,'glass');
  line(k,[6,20,-3],[-8.75,17.51,-3],.134,iron);
  line(k,[6,20,-3],[8.75,17.51,-3],.134,iron);
  k.box(6,19,-3,.29,2.16,.33,safety,'metal');
  k.box(-6,15.41,-3,.091,4.21,.09,iron);
  k.box(-6,13.29,-3,.88,.53,.45,safety);
  for(const x of [-6,-3.15]) crate(k,x,7,2.6);
  if(k.near){
    for(const s of [-1,1]) {
      for(let j=0;j<3;j++){
        const bottom=floor+j*3.75;
        line(k,[-7.75,bottom,s===1?2.77:-6.61],[-7.75,bottom+3.75,s===1?-6.61:2.77],.12,iron);
        k.box(-7.75,bottom+1.87,s===1?2.77:-6.61,.12,3.75,.12,iron,'metal');
        k.box(-4.64,bottom+1.1,s===1?2.95:-5.55,3.32,2.26,.24,clay,'brick');
      }
    }
    for(const x of [-7,-2.14,2.72]) for(const z of [-6.9,-1.71,3.47])
      for(const q of [-1,1]) k.box(x+.15*q,12.22,z+.14*q,.081,1.64,.081,iron,'metal');
    for(let i=0;i<5;i++) k.box(3.21,.35+i*.28,6.22,5.97,.24,1.56,0x927c5d,'wood');
    k.box(4.21,.75,8.41,.7,1.02,.71,safety,'metal');
    k.box(4.21,1.41,8.41,.2,.29,.2,0xf15f22,'lit');
  }
  for(const s of [-1,1]) k.box(9.26*s,1.16,0,.19,2.12,18.46,0x737d80,'metal');
}

function hangar(k:K) {
  pad(k,1);
  hall(k,0,4,17,12,6.16,0x98a5ac,'metal',[[0,13.3,5.38]]);
  const n=k.near?14:6;
  for(let i=0;i<n;i++){
    const a=pi*(i/n-.5), b=pi*((i+1)/n-.5);
    const x=Math.sin(a)*8.67,y=6.38+Math.cos(a)*3.94,u=Math.sin(b)*8.67,v=6.38+Math.cos(b)*3.94;
    k.box((x+u)/2,(y+v)/2,-2,Math.hypot(u-x,v-y)+.025,.17,12.52,slate,'metal',0,0,Math.atan2(v-y,u-x));
    for(const s of [-1,1]){
      const z=-2+s*6;
      if(s>0 || k.open && k.near) k.face([[0,6.38,z],[u,v,z],[x,y,z]],zinc,'metal');
      if(s<0 || k.open && k.near) k.face([[0,6.38,z],[x,y,z],[u,v,z]],zinc,'metal');
      if(k.near) line(k,[x,y,z+.25*s],[u,v,z+.25*s],.19,ivory);
    }
  }
  panes(k,0,7.56,4,11.1,1.31,8);
  k.box(0,.223,6.77,.16,.006,5.28,safety);
  if(k.near) {
    for(const sign of [-1,1]){
      k.box(sign*7.52,2.93,4.11,1.04,5.21,.25,blue,'metal');
      k.box(sign*7.52,5.81,4.22,1.04,.22,.23,0xffdfa3,'lit');
      k.box(sign*6.79,.223,6.73,.14,.006,5.23,ivory);
      for(let j=0;j<6;j++) k.box(sign*7.52,1.14+j*.59,4.27,.97,.16,.15,safety,'metal',0,0,sign*.46);
    }
    k.box(0,5.96,4.13,15.77,.26,.49,iron,'metal');
  }
  for(const x of [-7.64,7.64]) k.box(x,6.81,4.12,.23,.27,.25,0xff5322,'lit');
}

export const processPlants=[
  entry('factory_large','大型工厂',3,'normal',44,'储罐群、跨场管廊和五根烟囱',k=>large(k),[-3,6,7.1,6.4]),
  entry('industrial_complex','工业园',2,'infrastructure',22,'双机械臂、储料斗和跨屋风管',complex,[3,2,6.31,5.28]),
  entry('chemical_plant','化工厂',2,'infrastructure',23,'分馏塔、五罐区、双路管汇和电塔',chemical,[-11,1,4.7,4.89]),
  entry('pipe_factory','管道加工厂',2,'water1',22,'高低设备间和三路折返管线',pipeWorks,[-2,1,5.45,5.2]),
  entry('heavy_factory','重型工厂',1,'infrastructure',51,'折角厂房和钢板龙门吊',heavy,[-5.56,6.2,3.83,4.99]),
  entry('construction_site','建筑工地',1,'infrastructure',52,'三层现浇框架、砖墙和塔吊',construction),
  entry('aircraft_hangar','飞机库',1,'infrastructure',53,'拱券钢壳、宽门和引导线',hangar,[0,4,13.3,5.38]),
];
export const densePlants=[
  entry('factory_large','炼油罐区',3,'dense',40,'四联罐和回流管',k=>large(k,1),undefined,'精建',':dense0'),
  entry('factory_large','联合动力厂',3,'dense',42,'长跨厂房与出车间',k=>large(k,2),[-3,6,7.1,6.4],'精建',':dense2'),
  entry('factory_large','蓝顶重工园',3,'dense',44,'锯齿顶与仓储车队',k=>large(k,4),[-3,6,7.1,6.4],'精建',':dense4'),
];
