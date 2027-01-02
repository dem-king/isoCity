
import { parcels } from '@/games/isocity/types/sports';
import type { Point } from '../../realisticAssets/kit';
import { type K, crate, entry, flat, floor, glass, hall, iron, ivory, ladder, line, pad, panes,
  pi, pipe, rim, safety, shed, stack, tank, wood, zinc } from './common';
import { belt, bin, truck } from './equipment';
import { clarifier, clean, desal, reuse, sewage, water } from './water';

const teal=0x328386, clear=0x318eac, moss=0x668540, blue=0x2d6d86, green=0x599549;

export function tower(k:K,level:number){
  pad(k,1,level===1?0x869052:0xa5a394,level===1?'grass':'concrete');
  if(level<=3){
    const timber=level===1,c=timber?wood:level===3?0x99624a:iron;
    const y=timber?13.5:16.55;
    for(const s of [-1,1]) for(const t of [-1,1]){
      const x=s*5.42,z=t*5.42;
      k.box(x,.64,z,1.52,.88,1.5,0x928e85,'concrete');
      line(k,[x,.74,z],[s*3.24,y,t*3.24],.57,c,timber?'wood':'metal');
      for(let j=0;j<2;j++){
        const a=5.42-j*1.09,b=a-1.09,h=.74+j*(y-.74)/2;
        line(k,[s*a,h,t*a],[-s*b,h+(y-.74)/2,t*b],.23,c);
        if(k.near) line(k,[s*a,h,t*a],[s*b,h+(y-.74)/2,-t*b],.23,c);
      }
    }
    if(level===3) {
      k.drum(0,8.35,0,9.82,16.3,0x966049,'brick',7.9,12);
      for(let j=0;j<8;j++) k.at(0,0,0,j*pi/4,()=>panes(k,0,10.18,4.24,1.38,2.38,2,iron));
      pipe(k,[[6.53,.2,0],[6.53,21,0],[4,21,0]],.89);
    } else pipe(k,[[0,y,0],[0,2.35,0],[0,2.35,6.12],[0,.21,6.12]],.84,c);
    k.drum(0,y-.15,0,11.67,.43,c,'metal',11.67,20);
    const d=timber?9:10.22,h=timber?6.86:8.21;
    if(timber) {
      k.drum(0,y+h/2,0,d,h,0xa67648,'wood',d,20);
      k.drum(0,y+h+1.53,0,d+1,3.06,0x825c40,'wood',.38,20);
      for(let j=0;j<4;j++) k.drum(0,y+.38+j*2.03,0,d+.13,.19,iron,'metal',d+.13,20);
    } else tank(k,0,0,d,h,level===3?0xa38d7d:0x9ca8a9,.24,y);
    if(k.near){
      rim(k,0,y,0,5.73,1.05,c,20);
      ladder(k,0,-5.98,.2,y+1);
      for(const h of [2.4,6.19,10.06,y-.4]) k.box(0,h,-5.25,.84,.13,1.6,iron,'metal');
      for(let j=0;j<12;j++) k.at(0,0,0,j*pi/6,()=>line(k,[0,y+h,5],[0,y+h+(timber?3:2.43),timber?.24:1.16],.08,c));
    }
  } else if(level===4) {
    k.drum(0,8.16,0,9.31,16,0xb7b4a4,'concrete',7.7,24);
    k.drum(0,16.44,0,9.38,1.8,zinc,'concrete',14.86,24);
    k.drum(0,20,0,13.4,5.43,ivory,'concrete',13.4,24);
    k.drum(0,20.44,0,13.52,1.83,glass,'curtain',13.52,24);
    k.drum(0,22.94,0,13.93,.47,iron,'metal',13.93,24);
    k.hvac(0,23.18,0,2);
    k.box(2.62,24.51,-3.17,4.2,.23,3.06,blue,'solar',0,.46);
    if(k.near) {
      rim(k,0,17.33,0,7.36,1.13,iron,24);
      rim(k,0,23.19,0,6.82,1.09,zinc,24);
      for(const x of [1,4]) k.box(x,23.8,-3.18,.16,1.28,.19,iron);
      for(const y of [5,9,13]) panes(k,0,y,4.67-y*.058,1.1,1.97,1);
    }
    k.box(0,1.73,4.6,1.86,3,.18,iron,'blind');
  } else {
    k.box(0,10,0,7.7,19.7,7.7,blue,'curtain');
    for(let i=0;i<5;i++) k.box(0,4.15+i*3.93,0,8.66,.47,8.66,ivory,'metal');
    k.box(0,20.38,0,7.7,.26,7.7,clear,'pool');
    for(const s of [-1,1]) {
      tank(k,s*6.86,-4.55,4.58,12.67,zinc,.25);
      clarifier(k,s*5.86,6.42,5.55,4.3,clear);
      pipe(k,[[s*6.86,11,-4.55],[s*6.86,11,6.44],[s*6.86,4.45,6.44]],.78);
    }
    k.box(-2.27,21.5,1.4,3.8,.21,3.15,blue,'solar',0,.38);
    k.box(-2.27,20.75,1.4,.15,1.45,.15,iron);
  }
}

function dome(k:K,x:number,z:number,r:number,h:number,c:number){
  k.drum(x,(h+floor)/2,z,2*r,h-floor,ivory,'concrete',2*r,24);
  k.drum(x,h-.16,z,2*r+.35,.61,blue,'metal',2*r+.35,24);
  const n=k.near?6:3;
  for(let i=0;i<n;i++){
    const a=pi*.49*i/n,b=pi*.49*(i+1)/n;
    k.drum(x,h+r*.44*(Math.sin(a)+Math.sin(b)),z,r*2*Math.cos(a),
      r*.88*(Math.sin(b)-Math.sin(a)),c,'metal',r*2*Math.cos(b),24);
  }
  if(k.near) for(let j=0;j<12;j++) k.at(x,0,z,j*pi/6,()=>{
    k.box(0,(h+floor)/2,r,.29,h-floor,.46,zinc,'metal');
  });
}
// A tilted box has tilted end caps. Shear the four sides instead so both
// ends of each raked column sit flush against the slab and tower shell.
function coolingTowerSupports(k: K, slabY: number, rimY: number, rimRadius: number, sides: number) {
  const pairs = k.near ? 32 : 16;
  const half = 1.21 / 2, spread = 3.5, footRadius = 40;
  const foot: Point[] = [[-half,slabY,footRadius+half], [half,slabY,footRadius+half],
    [half,slabY,footRadius-half], [-half,slabY,footRadius-half]];
  for (let i = 0; i < pairs; i++) k.at(0, 0, 0, 2*pi*i/pairs, () => {
    // At distance every second pair meets the middle of an octagon edge.
    // Keep the outside corners of both column heads inside the lower rim.
    const edge = (i*sides) % pairs === 0
      ? rimRadius - (spread + half)*Math.tan(pi/sides)
      : rimRadius*Math.cos(pi/sides);
    for (const sign of [-1, 1]) {
      const head = foot.map(([x,,z]): Point => [x + sign*spread, rimY, edge - half + (z-footRadius)]);
      for (let j = 0; j < 4; j++) {
        const next = (j+1) % 4;
        k.face([foot[j], foot[next], head[next], head[j]], ivory, 'concrete');
      }
    }
  });
}

function nuclear(k:K) {
  // The original service compound remains at the gate axis. The powerhouse,
  // containment buildings and cooling circuit have independent dimensions.
  const lawnY = .094, slabY = .135;
  k.box(0,lawnY/2,0,359.9,lawnY,359.9,0x819361,'grass');
  k.box(10.72,.123,98,9,.065,164,0x666a6b,'concrete');
  for(const t of [-1,1]){
    k.box(0,.128,t*33,331,.064,9,0x747775,'concrete');
    k.box(t*154,.127,0,8,.061,297,0x697074,'concrete');
    const x=t*78;
    k.box(x,(lawnY+slabY)/2,0,105,slabY-lawnY,286,0x999b97,'concrete');
    // Concrete hyperboloid on raked columns.
    const rings=[[14,39],[39,31],[66,25.4],[87,24],[105,24.7],[124,28]];
    const sides = k.near ? 32 : 8;
    k.at(x,0,-99,0,()=>{
      coolingTowerSupports(k, slabY, rings[0][0], rings[0][1], sides);
      for(let j=1;j<rings.length;j++){
        const [y,a]=rings[j-1],[top,b]=rings[j];
        k.drum(0,(y+top)/2,0,2*a,top-y,0xb7b6af,'concrete',2*b,sides);
      }
      k.drum(0,124.15,0,56.5,.34,0x626664,'metal',56.5,24);
      k.drum(0,124.37,0,53,.12,0x3c4041,'plain',53,24);
    });
    k.drum(x,22,0,45,44,0xd3d5d4,'concrete',45,32);
    k.ball(x,44,0,45,32,45,0xb9c6c7,'metal');
    k.drum(x,43,0,46,2,blue,'metal',46,32);
    k.box(x,15,93,66,30,98,ivory,'concrete');
    k.box(x,30.1,93,68,.65,100,0x7d99ac,'metal');
    for(const s of [-1,1]){
      k.box(x+s*33.1,19,93,.3,7,93,glass,'curtain');
      k.box(x+s*13,8,-39,2.6,2.6,49,zinc,'metal');
      k.box(x+s*13,8,33,2.6,2.6,32,zinc,'metal');
    }
    for(let j=-4;j<=4;j++) k.box(x,30.82,93+j*10,54,.85,3.6,glass,'glass');
  }

  pad(k,2,0x9aab89,'grass');
  k.box(0,.213,0,33,.03,32,0xaaa79f,'concrete');
  dome(k,-10.65,8.87,7.53,5.02,0x4686a0);
  dome(k,-8.92,-9.41,7.66,10.94,0xa1b4bc);
  dome(k,10.73,-9.87,6.21,7.83,0x879ea5);
  hall(k,10.72,14.33,10.75,10,5.43,ivory,'concrete',[[10.72,3.7,3.81]],'roll',blue);
  flat(k,10.72,14.33,10.75,10,5.65);
  k.hvac(10.72,5.88,9.21,1.68);
  for(const s of [-1,1]){
    k.box(0,4.45,s*9,13.51,2.56,2.86,zinc,'metal');
    k.box(0,4.33,s*9+1.427,13.51,1.14,.11,blue,'curtain');
    k.box(s*10.56,4.47,0,2.74,2.56,11.87,zinc,'metal');
    k.box(s*10.56,5.82,0,3.05,.17,11.87,ivory);
  }
  for(const x of [-2.7,2.7]) for(const z of [-2.96,2.96]) tank(k,x,z,3.9,2.83,blue,.16);
  stack(k,-17.39,-1.62,floor,17.89,1.16,zinc,1);
  if(k.near) for(const [x,z] of [[-17.5,16.76],[17.31,16.2],[17.13,-16.55]]) k.tree(x,.21,z,5.49);
}

function eco(k:K){
  pad(k,2,0x829487);
  for(const [x,z,d,h] of [[-11.21,-10.52,9.3,15.08],[1.37,-12,8.21,19],[12.35,-10.65,8.3,13.21],[-13.41,.84,7.7,8.6]]) {
    tank(k,x,z,d,h,0x78a580,.12);
    k.drum(x,h-1,z,d+.19,1.7,green,'metal',d+.19,20);
    pipe(k,[[x,h*.49,z],[x,h*.49,0],[x,3.91,0],[0,3.91,0]],.85,teal);
  }
  clarifier(k,.68,2,10.34,4.05,0x7ab64b);
  for(const x of [-6.6,7.1]) clarifier(k,x,12.85,9.71,2.45,0x5ca373,pi*.22);
  for(const s of [-1,1]) {
    k.box(14.55,3.55,3.87+s*3.45,4.87,.31,5.04,blue,'solar',0,.53);
    k.box(14.55,1.8,3.87+s*3.45,.36,3.58,.36,iron);
  }
  if(k.near) for(const x of [-16,16]) k.tree(x,.22,14.43,7.15);
}

function sorting(k:K) {
  pad(k,1);
  k.box(4.79,3.8,-5.69,7.53,7.16,6.32,0xadada7,'concrete');
  k.box(4.79,7.48,-5.69,8.16,.41,7.06,iron,'metal');
  bin(k,4.59,-5.94,5.61,4.66,1.18,teal,7.69,true);
  belt(k,4.25,2.35,11.42,1.19,9.42,2.44);
  k.box(4.25,9.1,-3.69,2.7,.27,1.69,iron,'metal');
  if(k.near){
    panes(k,2.18,5.48,-2.53,1.74,1.57,2);
    ladder(k,7.69,-2.28,floor,7.55);
    for(const z of [.92,3.98]) line(k,[3.07,.29,z+2.42],[3.07,5.61-(z-.92)*.72,z],.13,iron);
    for(const s of [-1,1]) {
      k.box(4.25+s*1.33,9.43,-3.69,.13,.53,1.69,safety,'metal');
      k.box(4.25+s*1.33,8.47,-3.17,.23,1.73,.19,iron,'metal');
    }
  }
  bin(k,-4.71,-4.11,5.96,5.01,2.86,blue,floor,true);
  bin(k,-4.91,3.74,5.91,5,2.67,0xb46a32,floor,true);
  if(k.near) for(let j=0;j<20;j++){
    const p=j%2;
    k.ball(-4.81+1.54*Math.sin(j*12.1),2.19+.45*Math.sin(j),p*7.85-4.11+1.25*Math.cos(j),2.16,1.84,2.13,
      j%3?0x878472:0x666860,'stone');
  }
  for(const z of [-8.74,.06,8.74]) {
    k.box(-8.66,3.35,z,.12,6.31,.12,iron,'metal');
    k.box(-8.47,6.53,z,.67,.29,.45,0xf6da94,'lit');
  }
}
function logistics(k:K){
  pad(k,1);
  shed(k,0,1.38,17.33,9.98,5.84,2.47,slateBlue);
  for(const x of [-8.49,0,8.49]) k.box(x,4.1,-8.36,.27,8.15,.28,iron,'metal');
  k.box(0,7.94,-7.7,16.98,.31,.32,iron);
  if(k.near) for(let j=0;j<=10;j++){
    const dx=j*1.66-8.3;
    line(k,[dx,5.97,1.38],[dx,8.44,-8.6],.11,zinc);
  }
  k.box(0,5.75,1.15,17.31,.27,.25,iron,'metal');
  for(const s of [-1,1]){
    line(k,[s*8.46,3.94,1.18],[s*6.59,5.79,1.18],.16,iron);
    line(k,[s*8.46,5.71,1.18],[s*8.46,8.05,-8.43],.22,iron);
  }
  // A roll-up security grille for the active loading lane.
  for(const x of [-7.2,-2.4]) k.box(x,2.77,1.38,.22,5.1,.3,iron,'metal');
  k.box(-4.8,5.22,1.38,5.1,.37,.45,iron,'metal');
  if(!k.open) k.box(-4.8,2.62,1.3,4.6,4.8,.14,zinc,'blind');
  bin(k,5.34,-5.78,5.4,4.27,3,green);
  bin(k,5.91,5.92,5.22,5.87,2.39,moss,floor,true);
  for(const x of [-8.23,-.6,1.22]) crate(k,x,4.4);
  crate(k,-8.23,4.4,1.5,1.564);
  if(k.near) {
    for(const x of [-3.02,2.73]) k.box(x,5.58,1.15,2.04,.23,.44,0xffcf89,'lit');
    k.box(0,1.31,-2.14,3.52,2.22,3.85,0xba9d73,'wood');
  }
}
const slateBlue=0x638096;

function waste(k:K){
  pad(k,2,0x898781);
  hall(k,-11,-3,14,14,10.36,0xb8b8ac,'concrete',[[-11,5.81,5.13]],'roll',green);
  flat(k,-11,-3,14,14,10.58);
  k.box(-11,8.17,-2.88,9.3,1.42,.23,green,'metal');
  k.hvac(-11,10.81,-9.41,2.17);
  k.box(1.69,5.91,-8.62,10.79,11.38,12.23,iron,'metal');
  k.box(1.69,11.74,-8.62,11.29,.42,12.51,green,'metal');
  bin(k,1.69,-8.83,8.93,8.89,1.7,green,11.95,true);
  belt(k,1.64,5.54,20.13,1.58,14.57,4.1);
  belt(k,11.04,-10.73,11.46,3.41,14.89,4.86,pi/2);
  k.box(1.64,14.42,-5.31,4.15,.33,1.84,iron,'metal');
  k.box(4.75,14.73,-10.73,1.57,.32,4.86,iron,'metal');
  if(k.near){
    ladder(k,-2.78,-2.17,floor,12.9);
    for(const x of [-16.5,-5.32]) k.box(x,.245,6.12,.13,.037,17.92,ivory);
    for(const z of [1.73,7.85]){
      line(k,[-.37,.35,z+4.91],[-.37,10.46-z*.645,z],.24,iron);
      line(k,[3.68,.35,z+4.91],[3.68,10.46-z*.645,z],.24,iron);
    }
    for(let i=0;i<4;i++) k.box(-11,8.24,-2.72,5.6-.81*i,.14,.12,ivory,'metal',0,0,(i-1.5)*.11);
  }
  for(const z of [-4.6,4.26,13.34]) {
    bin(k,13,z,9,6.23,4.17,z===4.26?blue:green,floor,true);
    if(k.near) for(let i=0;i<8;i++) k.ball(13+2.52*Math.cos(i),3.37,z+1.4*Math.sin(i),2.69,1.87,2.71,0x847b65,'stone');
  }
  truck(k,-16.93,6.03,ivory,'tipper');
  for(const z of [1.73,7.67]) bin(k,-5.46,z,3.79,4.15,3.11,0x988367);
}

export const utilities=[
  entry('eco_factory','环保工厂',2,'infrastructure',24,'绿色发酵塔、藻池和太阳能板',eco),
  entry('water_tower','木制水塔',1,'infrastructure',0,'箍桶、外爬梯和交叉支架',k=>tower(k,1)),
  entry('nuclear_plant','核电站',parcels.nuclear_plant,'infrastructure',13,'蓝色安全壳、双穹顶和架空连廊',nuclear,[10.72,14.33,3.7,3.81]),
  entry('recycling_center','回收中心',1,'infrastructure',20,'双回收箱、斜输送机和料井',sorting),
  entry('logistics_center','物流中心',1,'infrastructure',21,'货棚、卷帘装卸位和集装箱',logistics,[-4.8,1.38,4.56,4.8]),
  entry('sewage_treatment','污水处理厂',1,'infrastructure',30,'单圆池、消化罐和独立泵房',sewage,[5.57,-1,2.51,3.19]),
  entry('water_treatment','净水厂',1,'infrastructure',31,'沉淀池、双滤池和净水泵房',water,[7.61,-3,1.99,3.02]),
  entry('water_recycling','中水厂',1,'infrastructure',32,'五级回用池、双贮罐和过滤槽',reuse),
  entry('green_energy_plant','清洁能源厂',1,'infrastructure',33,'绿色生物塔、反应池与换热管',clean),
  entry('desalination_plant','海水淡化厂',1,'infrastructure',34,'双高罐、调节池和六支膜管',desal,[0,-.52,2.59,3.1]),
  entry('waste_transfer_station','垃圾分拣转运中心',2,'water1',53,'交错输送带、分拣仓和卸料车',waste,[-11,-3,5.81,5.13]),
];
export const waterLevels=['钢制高架水塔','砖砌水塔','观测水塔','水务控制中心'].map((label,i)=>
  entry('water_tower',label,1,'infrastructure',i+1,['钢罐与底部弯管','红砖塔芯和旁通管','环廊与太阳能顶','玻璃塔和双侧水池'][i],
    k=>tower(k,i+2),undefined,'精建',':level'+(i+2)));
