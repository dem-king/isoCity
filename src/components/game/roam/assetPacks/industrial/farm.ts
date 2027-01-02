import { type K, crate, dark, entry, flat, floor, gable, glass, hall, iron, ivory, ladder, line, pad,
  panes, pi, pipe, red, rim, shed, stack, tank, wood, zinc } from './common';


const earth=0x9d804f, meadow=0x869055, straw=0xce9c4d, slate=0x566373;
export function lawn(k:K,c=meadow){
  pad(k,1,c,'grass');
  if(k.near) for(let j=0;j<20;j++){
    const a=pi*j/10, x=9.14*Math.sin(a),z=9.12*(Math.cos(a)>0?1:-1);
    if(Math.abs(x)>(z>0?6.73:3)) k.ball(x,.34,z,.65,.42,.49,j%3?0x728337:0x9e9c4e,'leaf');
  }
}

export function fence(k:K, x:number,z:number,w:number,yaw=0,c=wood,h=1.36) {
  k.at(x,0,z,yaw,()=>{
    const n=Math.ceil(w/3.5);
    for(let i=0;i<=n;i++) k.box(w*(i/n-.5),floor+h/2,0,.19,h,.19,c,'wood');
    for(const y of k.near?[.34,.83]:[.8]) k.box(0,floor+h*y,0,w,.14,.12,c,'wood');
  });
}
export function enclosure(k:K,gate=0,c=wood){
  for(const s of [-1,1]) {
    fence(k,s*9.28,0,18.55,pi/2,c);
    const a=gate+2.42*s;
    fence(k,(s*9.1+a)/2,9.27,Math.abs(s*9.1-a),0,c);
  }
  fence(k,0,-9.27,18.2,0,c);
}

function silo(k:K){
  lawn(k,0xb29c56);
  k.drum(0,.39,0,13,.4,0x97907e,'concrete',13,24);
  for(let i=0;i<8;i++){
    const a=i*pi/4;
    k.at(0,0,0,a,()=>{
      k.box(0,2.77,4.76,.34,4.5,.4,iron,'metal');
      if(!k.near) return;
      line(k,[0,.64,4.76],[3.366,4.65,3.366],.136,iron);
      line(k,[0,4.65,4.76],[3.366,.64,3.366],.136,iron);
    });
  }
  k.drum(0,3.51,0,1.08,3.5,0xa0abb2,'metal',10.34,24);
  tank(k,0,0,10.36,12.58,0xb3bab8,.25,5.08);
  k.drum(0,1.35,0,1.17,.92,iron,'metal');
  if(k.near){
    ladder(k,0,5.58,.59,18.22);
    for(const v of [4.93,8,11,14,17.64]) k.box(0,v,5.18,1.25,.12,.87,iron,'metal');
    for(let i=0;i<16;i++){
      k.at(0,0,0,i*pi/8,()=>line(k,[0,17.7,5.21],[0,20.33,1.14],.072,0x7d8988));
    }
    for(const s of [-1,1]) for(let i=0;i<10;i++)
      k.ball(8.12*s,.52,-8+i*1.77,1.6,.88,2.1,i%3?straw:0xba8843,'grass');
    k.box(0,1.21,.63,1.66,.19,.3,0xe39c42,'metal');
  }
}

function sails(k:K,x:number,y:number,z:number,r:number){
  const u=r/8.65;
  k.box(x,y,z-.66*u,.79*u,.79*u,2.75*u,iron,'metal');
  for(let i=0;i<4;i++){
    const a=pi*(.234+i/2),ca=Math.cos(a),sa=Math.sin(a);
    function plank(p:number,t:number,depth:number,w:number,h:number,d:number,c:number){
      k.box(x+u*(ca*p-sa*t),y+u*(sa*p+ca*t),z+depth*u,w*u,h*u,d*u,c,'wood',0,0,a);
    }
    plank(4.4,0,0,8.35,.27,.25,0x60432f);
    plank(5.41,.84,.005,6.21,1.47,.115,0xe0cfa8);
    if(k.near){
      plank(5.41,1.57,.087,6.32,.14,.13,wood);
      plank(5.41,.82,.078,6.32,.085,.081,wood);
      for(let j=0;j<10;j++) plank(2.37+.68*j,.84,.113,.087,1.75,.081,0x694831);
    }
  }
  k.box(x,y,z+.245*u,1.03*u,1.03*u,.29*u,wood,'wood',0,0,.73);
  k.ball(x,y,z+.45*u,.55*u,.55*u,.57*u,iron,'metal');
}

function windmill(k:K){
  lawn(k);
  k.box(0,.215,6.66,3.22,.021,5.98,earth,'grass');
  // Faceted mill skirt with an open front segment, instead of a solid cylinder behind a door.
  for(let j=0;j<10;j++) k.at(0,0,-1,j*pi/5,()=>{
    if(j) k.box(0,2.25,4.42,2.95,4.1,.29,0x8e6951,'wood');
    else {
      for(const s of [-1,1]) k.box(1.19*s,2.25,4.42,.51,4.1,.29,0x836044,'wood');
      k.box(0,3.81,4.42,1.9,.98,.29,wood,'wood');
      if(!k.open) k.box(0,1.77,4.42,1.9,3.1,.17,0x523a2a,'wood');
      for(const s of [-1,1]) k.box(s*1.04,1.89,4.59,.18,3.34,.23,0x583a26,'wood');
      k.box(0,3.5,4.67,2.29,.17,.66,ivory,'wood');
      k.box(0,3.72,4.65,.43,.22,.21,0xfcdb95,'lit');
    }
    if(k.near && j%2===0) {
      k.box(0,6.29,3.82,1.28,1.61,.39,0x563920,'wood',0,-.17);
      panes(k,0,6.29,4.07,1,1.44,2,0xdfba81);
    }
  });
  k.drum(0,4.28,-1,10.08,.38,0x573b29,'wood',10.08,10);
  if(k.near){
    rim(k,0,4.47,-1,4.9,.86,0x62402c,10);
    k.box(0,.202,1.1,2.1,.051,5.08,0xb18755,'wood');
    for(const x of [-2.31,2.31]) tank(k,x,-.92,1.34,1.85,wood,.06);
  }
  k.drum(0,8.79,-1,8.79,8.71,0xab7950,'wood',5.75,10);
  k.drum(0,13.21,-1,6.87,.42,0x583929,'wood',6.87,10);
  k.drum(0,14.87,-1,7.23,3.1,0x76472f,'tile',1.33,10);
  k.drum(0,16.58,-1,1.46,.38,iron,'metal');
  if(k.near) for(let j=0;j<10;j++) k.at(0,0,-1,pi*(j+.5)/5,()=>{
    line(k,[0,4.41,4.4],[0,13.27,2.87],.117,0x573f2e,'wood');
    line(k,[0,13.38,3.62],[0,16.46,.68],.098,wood,'wood');
  });
  k.box(0,12.67,3.36,.71,.71,3.91,wood,'wood');
  sails(k,0,12.67,5.15,9.84);
  for(const s of [-1,1]) fence(k,s*6.49,7.34,4.25,0,wood,1.01);
}

// Eight bays. Some panes vent open so crops remain visible with the opaque shared shader.
function greenhouse(k:K){
  lawn(k);
  const a=7.65,y=4.72,peak=9.05;
  for(const side of [-1,1]){
    k.box(side*a,.52,0,.28,.62,16.22,0x9b9788,'concrete');
    k.box(side*a,y,0,.23,.22,16.35,zinc,'metal');
    for(let j=0;j<=8;j++){
      const z=j*2-8;
      k.box(side*a,2.47,z,.155,4.56,.157,zinc,'metal');
      line(k,[0,peak,z],[side*a,y,z],.17,zinc);
      if(j===8) continue;
      if(j%3!==1) k.box(side*a,2.53,z+1,.064,3.66,1.98,0x7fa8a9,'glass');
      const tilt=Math.atan2(peak-y,a);
      const vent=(j+(side>0?0:1))%4===2;
      if(vent){
        k.box(side*a*.5,peak-.62,z+1,7.81,.062,1.9,0x87a7ae,'glass',0,0,-side*.16);
        for(const dz of (k.near?[.12,1.88]:[1])) line(k,[side*a,y,z+dz],[side*a,peak-1.22,z+dz],.079,iron);
      } else k.box(side*a*.5,(peak+y)/2,z+1,Math.hypot(a,peak-y),.064,1.92,0x81aab1,'glass',0,0,-side*tilt);
    }
    if(k.near) {
      k.box(side*a,2.63,0,.13,.097,16.18,ivory,'metal');
      k.box(side*a/2,(peak+y)/2+.036,0,.121,.133,16.23,ivory,'metal');
    }
  }
  k.box(0,peak,0,.22,.23,16.4,zinc,'metal');
  for(const s of [-1,1]){
    k.at(0,0,s*8,s===1?0:pi,()=>{
      k.face([[-a,y,0],[a,y,0],[0,peak,0]],0x77a2a0,'glass');
      if(k.open && k.near) k.face([[a,y,0],[-a,y,0],[0,peak,0]],0x77a2a0,'glass');
      for(const b of [-1,1]) {
        k.box(4.55*b,2.46,0,6.17,4.48,.065,0x749ea1,'glass');
        for(const x of [1.47,3.53,5.59]) {
          const h=peak-x*(peak-y)/a;
          k.box(x*b,(h+floor)/2,.068,.134,h-floor,.147,ivory,'metal');
        }
      }
      k.box(0,4.07,0,2.93,1.25,.07,0x749ea1,'glass');
      if(!k.open||s<0) k.box(0,1.84,0,2.93,3.24,.103,glass,'glass');
      k.box(0,y,.09,15.46,.14,.21,zinc,'metal');
      k.box(0,3.54,.085,3.29,.2,.29,ivory,'metal');
      k.box(0,3.71,.14,1.36,.087,.17,0xffdb94,'lit');
    });
  }
  for(const x of [-5.92,-2.96,2.96,5.92]){
    k.box(x,.66,0,1.98,.86,14.3,earth,'wood');
    k.box(x,1.26,0,1.82,.54,14.08,0x527232,'leaf');
    if(k.near) for(let j=0;j<12;j++) k.ball(x,1.71,-6.49+j*1.15,1.9,1.18,1.33,j%2?0x648738:0x91aa43);
  }
  if(k.near) for(const x of [-8.71,8.71]) for(let i=0;i<12;i++)
    k.ball(x,.54,-7.75+i*1.37,1.42,.78,1.68,i%3?0x4c732d:0x668732);
}

function farmhouse(k:K) {
  lawn(k);
  enclosure(k,0,ivory);
  hall(k,0,3.63,13.1,10.78,5.94,0xddd0ac,'plaster',[[0,2.31,3.03]],'barn',0x604939);
  k.at(0,0,-1.76,pi/2,()=>gable(k,0,6.55,10.78,13.1,6.16,4.73,0x806454,ivory,'slate','plaster'));
  k.box(0,.213,6.53,2.75,.03,5.94,0xbda991,'pave');
  for(const x of [-4.18,4.18]){
    panes(k,x,2.56,3.64,2.42,2.53,2,ivory);
    k.box(x,7.76,2,2.75,2.65,2.3,ivory,'wood');
    gable(k,x,3.17,2.87,3.5,9.09,1.49,0x695341,ivory,'slate');
    panes(k,x,7.97,3.16,1.64,1.81,2,wood);
    if(k.near) for(const s of [-1,1]) k.box(x+1.48*s,2.56,3.77,.41,2.56,.16,0x4e6355,'blind');
  }
  shed(k,0,6.22,12.44,2.69,3.64,1.12,0x826957);
  k.box(4.74,9.21,-3.45,1.18,4.72,1.26,0x987964,'brick');
  k.box(4.74,11.56,-3.45,1.43,.27,1.52,ivory,'stone');
  for(const s of [-1,1]){
    k.box(s*2.15,1.92,6,.21,3.51,.21,ivory,'wood');
    k.rail(s*4.04,floor,6,3.61,1.06,ivory);
    k.tree(s*7.82,.2,-6.81,5.05,0x62823c);
  }
}

export const signatureFarms=[
  entry('grain_silo','谷物筒仓',1,'farm',21,'锥形出粮斗、八柱斜撑和检修梯',silo),
  entry('windmill','风车磨坊',1,'farm',24,'十角木塔、格栅帆板和贯通门廊',windmill,[0,3.56,1.86,3.07]),
  entry('farm_greenhouse','蔬菜温室',1,'farm',34,'八跨玻璃、上悬通风窗及四排苗床',greenhouse,[0,8,2.77,3.19]),
  entry('farmhouse','农家小院',1,'farm',20,'双老虎窗、白围栏和木廊',farmhouse,[0,3.63,2.31,3.03]),
];

function dairy(k:K) {
  pad(k,1);
  hall(k,-3.18,1.66,10.36,9.96,7.97,ivory,'plaster',[[-3.18,3.54,3.61]]);
  flat(k,-3.18,1.66,10.36,9.96,8.19,0xa9aea8,slate);
  panes(k,-3.18,5.84,1.66,8.25,2.1,5);
  k.hvac(-4,8.42,-3.39,1.4);
  for(const z of [-5.91,-.54]){
    tank(k,5.71,z,4.92,10.65,zinc,.31);
    pipe(k,[[5.71,7.34,z],[2.99,7.34,z],[2.99,6.53,z],[1.84,6.53,z]],.74);
  }
  for(const x of [1.32,5.79]){
    tank(k,x,5.84,3.89,4.3,zinc,.23);
    pipe(k,[[x,5.26,5.84],[x,6.19,5.84],[x,6.19,1.36]],.47);
  }
  k.box(-7.61,1.17,5.93,2.45,1.84,4.31,ivory,'metal');
  if(k.near) ladder(k,-7.67,1.96,floor,8.72);
}

function watermill(k:K) {
  lawn(k,0x8c894e);
  k.box(6.52,.244,0,6.15,.048,19.63,0x468d97,'pool');
  for(const x of [3.42,9.52]) k.box(x,.45,0,.4,.66,19.63,0x736d5b,'stone');
  hall(k,-2.61,5.28,11.38,12.62,8.28,0xbda77f,'stone',[[-2.61,2.59,3.23]],'barn',0x60432f);
  gable(k,-2.61,5.28,11.38,12.62,8.5,4.61,0x815b40,0xb5976b,'tile');
  panes(k,-2.61,6.21,5.28,2.69,2.15,3,wood);
  sails(k,-2.61,9.09,6.46,5.56);
  k.box(5.42,4.19,-.12,5.52,.61,.61,0x604631,'wood');
  const n=k.near?20:12;
  for(let i=0;i<n;i++){
    const a=pi*2*i/n,dy=3.67*Math.cos(a),dz=3.67*Math.sin(a);
    k.box(5.96,4.19+dy,-.12+dz,3.47,.65,.16,0x80552e,'wood',0,a);
    for(const s of [-1,1]){
      const x=5.96+s*1.61;
      if(i%2===0) line(k,[x,4.19,-.12],[x,4.19+dy,-.12+dz],.246,wood,'wood');
      line(k,[x,4.19+dy,-.12+dz],[x,4.19+3.67*Math.cos(a+2*pi/n),-.12+3.67*Math.sin(a+2*pi/n)],.31,0x55391f,'wood');
    }
  }
  k.box(8.1,2.37,-.12,.4,4.3,.57,wood,'wood');
  for(const x of [-7.05,.6]) crate(k,x,7.02,1.74);
}

function smoke(k:K) {
  pad(k,1,0x786c5b,'stone');
  hall(k,0,4.82,10.52,12.13,6.02,0x866043,'wood',[[0,3.13,3.48]],'barn',0x4a3226);
  gable(k,0,4.82,10.52,12.13,6.24,4.57,0x495663,wood,'slate');
  stack(k,-2.24,-3.56,8.24,5.48,1.28,iron,0);
  for(const x of [-4.94,4.94]) k.box(x,3.26,4.87,.42,6.44,.36,0x4f3425,'wood');
  for(const z of [-5.34,-2.47,.46,3.39]) {
    tank(k,7.47,z,2.37,2.83,0x72523b,.05);
    if(k.near) for(let j=0;j<4;j++) k.box(-7.28,.47+j*.52,z,3.1,.42,2.32,j%2?0xa57e54:0x7d5636,'wood');
  }
  k.box(0,7.77,4.92,2.46,1.44,.21,dark,'blind');
  shed(k,0,6.44,6.2,1.74,4.07,.67,slate);
}

function feed(k:K) {
  pad(k,1,0x9b947e);
  hall(k,-3.57,4.19,9.88,12.73,6.81,red,'wood',[[-3.57,4.87,4.37]],'barn',ivory);
  gable(k,-3.57,4.19,9.88,12.73,7.03,3.75,slate,red);
  panes(k,-3.57,5.96,4.19,3.61,1.25,3,ivory);
  for(const z of [-6.72,-1.69]){
    tank(k,5.93,z,4.53,z< -5?11.27:9.83,zinc,.22);
    pipe(k,[[5.93,7.04,z],[-.18,7.04,z]],.44);
  }
  hall(k,5.29,5.71,6.93,4.73,4.14,red,'wood',[[5.29,3.47,2.95]],'barn',ivory,false);
  flat(k,5.29,5.71,6.93,4.73,4.36,slate,iron);
  for(const x of [-7.62,1.25]) for(const z of [5.91,8.21]) tank(k,x,z,1.91,2.52,wood,.04);
}

function market(k:K){
  pad(k,1,0xb5a991,'pave');
  hall(k,0,3.41,12.6,11.25,5.28,0xb79364,'wood',[[0,2.55,3.3]],'shop',0x345637);
  flat(k,0,3.41,12.6,11.25,5.5,0xa39377,ivory);
  k.box(0,5.35,3.51,10.61,1.38,.29,0x385d34,'wood');
  if(k.near) for(let i=0;i<5;i++) k.ball(1.67*(i-2),5.41,3.74,.94,.87,.27,[straw,ivory,0x9db54d,ivory,straw][i]);
  for(const face of [0,1,-1]){
    k.at(0,0,face? -2.13:0,face*pi/2,()=>{
      const f=face?6.31:3.47,w=face?10.82:12.81;
      for(let j=0;j<12;j++){
        const a=w*((j+.5)/12-.5),c=j%2?ivory:0x508044;
        k.box(a,4.62,f+1.24,w/12,.15,2.87,c,'plain',0,.432);
        if(k.near) k.box(a,3.89,f+2.52,w/12,.57,.11,c);
      }
      for(const s of [-1,1]){
        k.box(s*(w/2-.24),2.01,f+2.46,.13,4.02,.13,wood);
        k.box(s*w*.306,.96,f+1.52,w*.36,1.52,1.86,wood,'wood');
        for(let i=0;i<3;i++){
          const x=s*w*.306+(i-1)*w*.116;
          k.box(x,1.83,f+1.52,w*.114,.27,1.76,0xb8834f,'wood');
          const color=[0xe99d26,0x9bb445,0xa92e19][i];
          for(let j=0;j<(k.near?7:1);j++) k.ball(x+.42*Math.cos(j),2.06,f+1.52+.55*Math.sin(j),.55,.56,.58,color,'leaf');
        }
      }
    });
  }
}
function winery(k:K){
  pad(k,1,0x998e78);
  hall(k,-2.67,5.5,11.7,13.59,8.24,0x957654,'wood',[[-2.67,4.82,4.12]],'barn',0x654534);
  gable(k,-2.67,5.5,11.7,13.59,8.46,4.14,0x586371,0x887565,'slate');
  panes(k,-2.67,6.43,5.5,9.11,1.87,6,iron);
  for(const z of [-5.91,-.39,5.13]){
    tank(k,6.42,z,4.57,z>4?5.18:7.3,zinc,.21,floor,z<0);
    pipe(k,[[6.42,z>4?6.2:8.31,z],[6.42,9.21,z],[2.79,9.21,z],[2.79,8.35,z]],.34);
  }
  for(const x of [-7.25,1.92]) tank(k,x,7.53,2.41,2.69,wood,.07);
}
export const farmWorks=[
  entry('dairy_plant','乳品加工厂',1,'farm',40,'高低双列储奶罐和回奶管',dairy,[-3.18,1.66,3.54,3.61]),
  entry('watermill','水车磨坊',1,'farm',41,'水渠、辐条木轮和风帆',watermill,[-2.61,5.28,2.59,3.23]),
  entry('smokehouse','熏制小屋',1,'farm',42,'熏烟管、木料堆和排风窗',smoke,[0,4.82,3.13,3.48]),
  entry('feed_mill','饲料加工站',1,'farm',43,'红色主厂、附房与双料塔',feed,[-3.57,4.19,4.87,4.37]),
  entry('farmers_market','农夫市集',1,'farm',44,'三面条纹遮阳篷和果蔬展台',market,[0,3.41,2.55,3.3]),
  entry('farm_winery','乡村酒坊',1,'shops',53,'木质酿造间、三罐与橡木桶',winery,[-2.67,5.5,4.82,4.12]),
];
