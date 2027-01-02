import { type K, entry, floor, gable, hall, iron, ivory, line, panes, pi, red, shed, tank, wood } from './common';
import { lawn, enclosure } from './farm';

const slate=0x51677b, straw=0xce9b51;
type Species = 'cow'|'hen'|'ewe'|'pig'|'horse';

function animal(k:K,x:number,z:number,yaw:number,kind:Species,i:number){
  const [size,body,face,legs]={
    cow:[1,0xeee9d9,0x433833,0x51453c],
    pig:[.79,0xdb927b,0xe2a390,0x9b6159],
    hen:[.39,i%3?0xffefcf:0x9e572a,0xe9d5a5,0xc18932],
    ewe:[.74,ivory,0x504537,0x564738],
    horse:[1.19,i%2?0x603829:0x985e3a,0x643a28,0x412c22],
  }[kind];
  const horse=kind==='horse',hen=kind==='hen',pig=kind==='pig',cow=kind==='cow';
  const low=pig?.29:horse?.94:.65, hip=low+.54, head=hip+(horse?.91:hen?.64:pig?-.13:.21);
  const nose=hen?.61:horse?1.31:1.04;
  k.at(x,floor,z,yaw,()=>{
    const ball=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>
      k.ball(x*size,y*size,z*size,w*size,h*size,d*size,c,'plain');
    ball(0,hip,0,horse?.91:1.27,horse?1.14:1.26,hen?1.69:2.26,body);
    ball(0,head,nose,.81,.94,.86,face);
    if(!k.near) {
      k.box(0,low*size/2,0,.62*size,low*size,.96*size,legs);
      return;
    }
    const limb=(x:number,y:number,z:number,a:number,b:number,c:number,t:number,color:number)=>
      line(k,[x*size,y*size,z*size],[a*size,b*size,c*size],t*size,color,'plain');
    if(horse||hen) limb(0,hip,.62,0,head,nose,.59,body);
    if(horse) {
      limb(0,hip+.3,.56,0,head+.35,nose-.17,.25,legs);
      limb(0,hip+.16,-.95,0,.45,-1.34,.25,legs);
    }
    if(!hen) ball(0,head-.19,nose+.33,.64,.41,.53,cow?0xd39b83:pig?0xb46a5a:legs);
    else {
      ball(0,head+.46,nose,.28,.46,.54,0xc83c21);
      ball(0,head-.05,nose+.42,.36,.32,.49,0xe7a421);
    }
    for(const s of [-1,1]){
      ball(s*.288,head+.07,nose+.257,.117,.127,.102,0x222020);
      if(!hen) ball(s*.34,head+.34,nose-.03,.27,horse?.48:.31,.21,body);
      for(const q of hen?[0]:[-1,1]) {
        const a=s*.299,b=q*.63;
        limb(a,hip,b,a,.124,b+.064*s,hen?.11:.165,legs);
        ball(a,.11,b+.072*s,.245,.224,.28,legs);
      }
      if(cow) {
        ball(s*.49,hip+.14,-.38,.49,.81,.82,face);
        ball(s*.48,hip-.12,.36,.38,.54,.63,face);
      } else if(kind==='ewe') {
        ball(s*.4,hip+.23,.24,.87,1.14,1.41,ivory);
        ball(s*.32,hip+.15,-.53,.81,1.17,1.08,ivory);
      }
    }
  });
}

function gambrel(k:K,x:number,f:number,w:number,d:number,y:number,c:number,wall:number){
  const r=w*.28,b=w*.31,a=w/2;
  for(const s of [-1,1]){
    k.box(x+s*(a+b)/2,y+r*.37,f-d/2,Math.hypot(a-b,r*.74)+.21,.17,d+.56,c,'metal',0,0,-s*Math.atan2(r*.74,a-b));
    k.box(x+s*b/2,y+r*.87,f-d/2,Math.hypot(b,r*.26)+.14,.17,d+.57,c,'metal',0,0,-s*Math.atan2(r*.26,b));
    k.at(x,0,f-d/2+s*d/2,s>0?0:pi,()=>{
      k.face([[-a,y,0],[a,y,0],[b,y+r*.74,0],[0,y+r,0],[-b,y+r*.74,0]],wall,'wood');
      panes(k,0,y+.42*r,0,w*.21,.48*r,2,ivory);
      if(k.near) for(const t of [-1,1]){
        line(k,[t*a,y,.28],[t*b,y+r*.74,.28],.17,ivory);
        line(k,[t*b,y+r*.74,.28],[0,y+r,.28],.17,ivory);
      }
    });
    if(k.near) for(let j=0;j<=10;j++){
      const z=f-d*j/10;
      line(k,[x+s*a,y+.1,z],[x+s*b,y+r*.74+.1,z],.081,c);
      line(k,[x+s*b,y+r*.74+.1,z],[x,y+r+.1,z],.081,c);
    }
  }
  k.box(x,y+r+.073,f-d/2,.26,.18,d+.61,c,'metal');
}

function dairyBarn(k:K) {
  lawn(k); enclosure(k,-2.62);
  hall(k,-2.62,2.1,10.43,10.58,5.75,red,'wood',[[-2.62,4.29,4.42]],'barn',ivory);
  gambrel(k,-2.62,2.1,10.43,10.58,5.97,slate,red);
  k.box(-2.62,9.12,-4.36,1.85,1.87,1.69,red,'wood');
  k.roof(-2.62,10.04,-4.36,2.31,.91,2.08,slate,'metal');
  tank(k,5.96,-5.27,5.3,11.27,0xacb7bb,.32,floor,true);
  for(const [x,z,r] of [[4.8,2.52,.62],[2.65,6.43,2.4],[-6.47,5.92,1.29]]) animal(k,x,z,r,'cow',1);
}

function coop(k:K){
  lawn(k,0x9e8957); enclosure(k);
  for(const x of [-3.48,3.48]) for(const z of [-6.74,-1.17]) k.box(x,1.19,z,.37,2.26,.39,wood,'wood');
  k.at(0,1.66,0,0,()=>{
    k.box(0,.1,-4,8.35,.24,7.23,wood,'wood');
    hall(k,0,-.55,8.21,6.87,3.92,0xb68756,'wood',[[0,2.2,2.42]],'barn',0x604027);
    gable(k,0,-.55,8.21,6.87,4.14,2.76,0x795742,0xad814d,'slate');
  });
  k.box(0,1.06,2.11,2.25,.18,5.76,0xa27d50,'wood',0,.303);
  if(k.near) for(let i=0;i<10;i++) k.box(0,1.94-i*.17,-.37+.54*i,2.23,.12,.13,wood);
  for(let i=0;i<12;i++) {
    const x=(i%2===0?1:-1)*(2.24+i%3*2.32),z=1.6+Math.floor(i/6)*3.95+1.53*Math.cos(i);
    animal(k,x,z,i*4.68,'hen',i);
  }
}

function pasture(k:K) {
  lawn(k,0x829c49); enclosure(k);
  for(const [x,z,a] of [[-5,-4,1.86],[-1,-5,.56],[5,-5,2.4],[2,1,-1.43],[-5,3.1,-.8],[5.41,5,.25],[-1.42,5,1.34]]) animal(k,x,z,a,'ewe',0);
  if(k.near) for(let i=0;i<54;i++) {
    const x=8*Math.sin(i*4.25),z=8*Math.cos(i*1.47);
    line(k,[x,.21,z],[x+.19,.62,z],.073,0x657934,'grass');
  }
}

function pigs(k:K){
  lawn(k,0x987350); enclosure(k);
  k.box(0,2.44,-7.51,15.46,4.45,.29,wood,'wood');
  for(const x of [-7.58,0,7.58]) k.box(x,2.41,-4.46,.26,4.4,6.19,0xa67a4d,'wood');
  k.at(0,0,-4.46,pi/2,()=>gable(k,0,7.88,6.45,15.76,4.59,2.08,0x84563e,wood,'tile'));
  for(const x of [-7.56,0,7.56]) k.box(x,2.42,-.97,.31,4.36,.41,wood,'wood');
  k.box(0,.55,7.27,8.23,.65,1.01,0x745538,'wood');
  k.box(0,.89,7.27,7.89,.072,.75,straw,'grass');
  for(let j=0;j<6;j++) animal(k,-5.94+j%3*5.32,1+(j>=3?3.7:0),j*.91,'pig',j);
}
function horses(k:K) {
  lawn(k,0xad935e); enclosure(k);
  for(const s of [0,1]) k.at(0,0,0,s*pi/2,()=>{
    const x=s?-2.96:0,w=s?9.66:15.72;
    k.box(x,2.69,-7.75,w,4.96,.29,wood,'wood');
    for(let i=0;i<3;i++) k.box(x+(i-1)*w*.49,2.61,-4.9,.26,4.77,5.62,0xae8356,'wood');
    k.at(x,0,-4.9,pi/2,()=>gable(k,0,w/2,5.92,w,5.1,2.36,0x7d543a,wood,'slate'));
    k.box(x,4.61,-2.07,w,.71,.24,wood,'wood');
  });
  animal(k,1.93,2.22,1.33,'horse',0); animal(k,5.39,5.36,-1.81,'horse',1);
}
function hay(k:K) {
  lawn(k);
  hall(k,-1.56,4.16,11.52,12.58,6.53,0xc5b597,'wood',[[-1.56,5.25,4.88]],'barn',wood);
  gambrel(k,-1.56,4.16,11.52,12.58,6.75,0x866044,0xb69471);
  for(const [x,z] of [[6.94,3.6],[6.94,-1.05],[6.94,-5.45],[-6.34,6.82],[2.88,7.34]]){
    k.drum(x,1.19,z,3.12,1.93,straw,'grass',3.12,14);
    if(k.near) for(const y of [.65,1.66]) k.drum(x,y,z,3.16,.071,wood,'wood',3.16,14);
  }
  k.drum(6.94,3.12,-1.05,3,1.93,0xbf934c,'grass',3,14);
}
function tractorShed(k:K){
  lawn(k,0xada18d);
  hall(k,-2.81,.42,11.73,9.37,6.53,0xb5ab92,'metal',[[-2.81,6.53,4.86]]);
  gable(k,-2.81,.42,11.73,9.37,6.75,3.53,slate,0xc0b29d);
  shed(k,6.4,1.74,5.93,10.14,4.94,1.15,slate);
  for(const x of [3.69,9.13]) k.box(x,3,-8.13,.19,6,.19,iron,'metal');
  for(const x of [3.8,8.9]) k.box(x,.237,4.74,.12,.02,6.65,ivory);
  for(const z of [-4.3,-1.03]) k.drum(5.96,1.2,z,1.52,1.98,red,'metal');
}

export const ranch=[
  entry('dairy_barn','奶牛场',1,'farm',10,'红色折线屋顶、奶牛和储料塔',dairyBarn,[-2.62,2.1,4.29,4.42]),
  entry('chicken_coop','养鸡场',1,'farm',11,'高脚鸡舍、踏板和散养鸡群',coop),
  entry('sheep_pasture','绵羊牧场',1,'farm',12,'草地围栏及七只绵羊',pasture),
  entry('pig_pen','养猪场',1,'farm',13,'双间猪舍和饲料槽',pigs),
  entry('horse_stable','马厩',1,'farm',14,'转角马舍、分栏和围场',horses),
  entry('hay_barn','干草仓',1,'farm',22,'木制折顶谷仓和捆扎草卷',hay,[-1.56,4.16,5.25,4.88]),
  entry('tractor_shed','农机库',1,'farm',23,'双坡钢屋面、侧棚和农机车位',tractorShed,[-2.81,.42,6.53,4.86]),
];
