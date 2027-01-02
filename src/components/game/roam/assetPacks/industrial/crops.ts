import type { Point } from '../../realisticAssets/kit';
import { type K, entry, floor, iron, ivory, line, pad, pi, wood } from './common';
import { fence, lawn } from './farm';

const soil=0x875b3b, grass=0x4f792e, olive=0x79932f, wheat=0xe6b850;
function random(i:number){const v=Math.sin(i*12.881+5.33)*26887.263;return v-Math.floor(v);}

// A folded, two-sided blade in the plant frame, tapered from the stem to its tip.
function blade(k:K,x:number,y:number,z:number,a:number,w:number,r:number,dy:number,c:number) {
  const u=Math.cos(a),v=Math.sin(a);
  const base:Point=[x,y,z], tip:Point=[x+r*u,y+dy,z+r*v];
  const mid=(s:number):Point=>[x+u*r*.53-v*w*s,y+dy*.57+.25-Math.abs(s)*.14,z+v*r*.53+u*w*s];
  const points=[base,mid(1),mid(0),mid(-1)];
  for(let i=1;i<3;i++){
    const p=points[i],q=points[i+1];
    k.face([base,p,q],c,'leaf'); k.face([tip,q,p],c,'leaf');
    k.face([q,p,base],grass,'leaf'); k.face([p,q,tip],grass,'leaf');
  }
}
function flower(k:K,x:number,y:number,z:number,r:number,seed:number){
  const n=k.near?14:6,rot=random(seed)*.55-.24;
  k.at(x,y,z,rot,()=>{
    const p=(j:number,t:number,d:number):Point=>[Math.cos(j*2*pi/n)*t*r,Math.sin(j*2*pi/n)*t*r,d*r-Math.sin(j*2*pi/n)*t*r*.27];
    if(k.near) for(let j=0;j<n;j++){
      const a=p(j-.66,.42,0),b=p(j+.66,.42,0),tip=p(j,1,.08),c=p(j,.64,.19);
      const gold=j%3?0xffbe15:0xffd435;
      k.face([a,tip,c],gold,'leaf');k.face([c,tip,b],gold,'leaf');
      k.face([c,tip,a],wheat);k.face([b,tip,c],wheat);
    } else k.face(Array.from({length:n},(_,i)=>p(i,1,0)),0xffca24,'leaf');
    k.ball(0,0,.03*r,1.22*r,1.19*r,.59*r,0x60351b,'grass');
    if(k.near) k.ball(0,0,-.17*r,1.45*r,1.34*r,.54*r,grass);
  });
}

function crop(k:K,kind:number) {
  const maize=kind===0,grain=kind===1,sun=kind===2,pumpkin=kind===3;
  const rows=grain?8:maize?7:sun?6:5;
  pad(k,1,soil,'grass');
  const pitch=18/rows;
  for(let i=0;i<rows;i++){
    const x=(i+.5)*pitch-9;
    k.box(x,.314,0,pitch*.78,.21,18.75,grain?0xa57b34:0x68472c,'grass');
    const h=maize?1.87:grain?1.53:sun?1.31:pumpkin?.48:1.55;
    const c=grain?0xc99d46:i%2?grass:0x54782b;
    if(!k.near){
      k.box(x,h*.5+.32,0,pitch*.72,h,18,c,'leaf');
      if(grain) k.box(x,h+.41,0,pitch*.73,.33,18.21,wheat,'leaf');
      if(maize) k.box(x,h+.59,0,pitch*.29,.61,17.92,olive,'leaf');
    }
    const count=k.near?(grain?20:maize?12:sun?7:6):5;
    for(let j=0;j<count;j++){
      const seed=i*31+j*113,v=random(seed),u=random(seed+1);
      const z=17.5*((j+.5)/count-.5),a=x+(v-.5)*pitch*.28;
      if(grain){
        if(!k.near) continue;
        for(let l=-1;l<=1;l++) {
          const y=1.48+random(seed+13*l)*.69,dx=x+.64*l,dz=z+.54*(v-.5);
          const b=dx+.18*u;
          const color=v>.51?0xf3cb72:0xd9a945;
          const stalk=(s:number,t:number):Point=>[(t?b:dx)+.094*Math.cos(s*2*pi/3),t?y:.38,dz+.094*Math.sin(s*2*pi/3)];
          const ear=(s:number):Point=>[b+.24*Math.cos(s*2*pi/3),y+.21,dz+.24*Math.sin(s*2*pi/3)];
          for(let s=0;s<3;s++){
            k.face([stalk(s,0),stalk(s,1),stalk(s+1,1),stalk(s+1,0)],l?0xb59235:0xe9bd58,'grass');
            k.face([[b,y-.16,dz],ear(s),ear(s+1)],color,'grass');
            k.face([[b+.12,y+.61,dz],ear(s+1),ear(s)],color,'grass');
          }
        }
      } else if(maize||sun){
        const y=(maize?2.79:2.33)+.67*v;
        if(k.near){
          line(k,[a,.36,z],[a,y,z],sun?.14:.112,olive,'grass');
          const leaves=maize?7:5;
          for(let l=0;l<leaves;l++) blade(k,a,.53+(y-.7)*l/leaves,z,l*2.37+4*u,sun?.46:.255,1.23,.19+u*.36,l%2?grass:olive);
          if(maize){
            k.ball(a+.165,y-.86,z,.53,.9,.42,0xe5b442,'grass');
            for(const l of [-1,0,1]) line(k,[a,y-.14,z],[a+l*.21,y+.52-.18*Math.abs(l),z],.058,0xd4be78,'grass');
          }
        }
        if(sun) flower(k,a,k.near?y:1.87,z,k.near?1.03:1.36,seed);
      } else {
        const size=.84+u*.79;
        if(k.near){
          for(let m=0;m<5;m++) k.ball(a+Math.sin(m*1.3)*.74,pumpkin?.58:1.49+.58*Math.sin(m*3.8),
            z+.84*Math.cos(m*1.3),1.52,pumpkin?.69:1.99,1.37,m%2?grass:0x647f29);
        }
        if(pumpkin) {
          const y=k.near?.39+size*.43:1.07;
          k.ball(a,y,z,size*1.23,size,size*1.18,0xdf651c,'grass');
          if(k.near){
            for(let t=0;t<7;t++) k.ball(a+.35*size*Math.cos(t*2*pi/7),y,z+.35*size*Math.sin(t*2*pi/7),.53*size,.96*size,.52*size, t%2?0xf07f1e:0xe56c0c,'grass');
            line(k,[a,y+size*.36,z],[a+.11,y+size*.72,z],.18,0x5b6329,'wood');
          }
        } else {
          if(k.near) k.box(a,1.57,z,.1,2.7,.1,wood,'wood');
          for(let t=0;t<(k.near?6:1);t++) {
            const r=k.near?.49:.81;
            k.ball(a+.86*Math.cos(t*2.14),k.near?1.2+.22*t:2,z+Math.sin(t*2.14),r,r,r,t%2?0xce351b:0xec5931,'leaf');
          }
        }
      }
    }
  }
}

// All three distances share the same 20 m lot, including the raised lawn,
// paths, root positions and measured canopy heights. Both crown meshes use
// the same icosahedron, whose vertical span is 0.85065 times its diameter.
const orchardTrees = Array.from({ length: 9 }, (_, index) => {
  const i = Math.floor(index / 3), j = index % 3, seed = i * 31 + j;
  const height = 4.5 + .48 * (random(seed) - .5);
  return {
    x: (i - 1) * 6.32, z: (j - 1) * 6.14, seed, height, color: j % 2 ? 0x608338 : 0x486f37,
    trunk: .53 * height, crownY: floor + .655 * height, crownH: .69 * height / .850650808,
  };
});

function orchardSkeleton(k: Pick<K, 'box' | 'ball'>) {
  for (const { x, z, trunk, crownY, crownH, color } of orchardTrees) {
    k.box(x, floor + trunk / 2, z, .29, trunk, .29, wood, 'wood');
    k.ball(x, crownY, z, 5.35, crownH, 5.2, color);
  }
  for (const x of [-3.15, 3.15]) k.box(x, floor + .0175, 0, 1.91, .035, 18.68, 0x9b8654, 'grass');
}

export function orchardOverview(emit: (shape: 'crown' | 'box', x: number, y: number, z: number,
  w: number, h: number, d: number, color: number, yaw: number) => void) {
  emit('box', 0, 0, 0, 19.64, floor, 19.64, 0x869055, 0);
  orchardSkeleton({
    box: (x,y,z,w,h,d,c) => emit('box',x,y-h/2,z,w,h,d,c,0),
    ball: (x,y,z,w,h,d,c) => emit('crown',x,y-h/2,z,w,h,d,c,x*13+z),
  });
}

function orchard(k: K) {
  lawn(k);
  orchardSkeleton(k);
  if (!k.near) return;
  for (const { x, z, height, seed } of orchardTrees) {
    for (let l = 0; l < 7; l++) {
      const a = pi*l*2/7 + .25*random(seed);
      const b = x + 1.36*Math.cos(a), c = z + 1.34*Math.sin(a);
      const y = floor + height*(.52 + random(seed*15+l)*.23);
      line(k,[x,floor+1.16,z],[b,y,c],.106,wood,'wood');
      k.ball(b,y,c,2.45,2.26,2.45,l%3 ? 0x587831 : 0x708e36);
      // Extend the same fruiting branch below the outer leaves. The spur
      // terminates inside the top of a single 9 cm apple.
      const dir = a + .46*(random(seed*7+l)-.5);
      const u = b + Math.cos(dir)*1.07, v = c + Math.sin(dir)*1.07;
      line(k,[b,y,c],[u,y-.73,v],.018,wood,'wood');
      k.ball(u,y-.765,v,.1,.1,.1,(seed+l)%3 ? 0xd4321b : 0xe58628,'plain');
    }
  }
}
function vineyard(k:K) {
  pad(k,1,0x8e7045,'grass');
  for(const x of [-7.3,-2.46,2.46,7.3]){
    for(const z of [-8.66,0,8.66]) k.box(x,1.72,z,.25,3.16,.27,wood,'wood');
    k.box(x,2.52,0,1.96,1.25,17.39,grass,'leaf');
    if(!k.near) continue;
    for(const h of [1.32,2.01,3]) k.box(x,h,0,.061,.061,17.38,iron,'metal');
    for(let j=0;j<10;j++){
      const z=-7.65+1.71*j;
      line(k,[x,.22,z-.37],[x,2.46,z+.21],.12,wood,'wood');
      k.ball(x,2.91,z,2.87,1.75,2.35,j%3?0x6e882f:0x486d2c);
      for(const s of [-1,1]){
        const y=1.78+random(j+x)*.43;
        k.ball(x+s*.88,y,z,.77,.93,.73,0x4d3154);
        k.ball(x+s*.88,y-.41,z,.51,.66,.53,0x693c62);
      }
    }
  }
}

function apiary(k:K) {
  lawn(k,0x96944e); fence(k,0,-9,18.37);
  for(const s of [-1,1]) fence(k,s*9,0,17.7,pi/2);
  for(const z of [-6.25,0,6.25]) for(const x of [-5.64,0,5.64]){
    if(x===0&&z>=0)continue;
    k.box(x,.59,z,2.53,.81,2.12,wood,'wood');
    k.box(x,2.17,z,2.83,2.51,2.33,0xd8ae6d,'wood');
    k.roof(x,3.42,z,3.37,.91,2.86,0xb47c42,'wood',0);
    if(k.near){
      for(const y of [1.19,1.83,2.46,3.09]){
        k.box(x,y,z,2.88,.085,2.39,0x8e633b,'wood');
        k.box(x,y+.22,z+1.17,.83,.135,.06,0x3c3023);
      }
      k.box(x,1.16,z+1.38,1.95,.095,.46,ivory,'wood');
    }
  }
  if(k.near) for(let i=0;i<60;i++){
    const x=random(i)*15-7.5,z=(i%2?3:-3)+random(i+71)*2-1;
    k.ball(x,.43,z,.74,.57,.72,grass,'leaf');
    k.ball(x,.76,z,.4,.32,.41,i%3?0xffce36:ivory,'leaf');
  }
}

function pond(k:K) {
  lawn(k);
  k.drum(0,.29,-.5,17.58,.22,0x328797,'pool',17.58,28);
  for(let j=0;j<(k.near?36:12);j++){
    const a=2*pi*j/(k.near?36:12),x=Math.sin(a)*8.55,z=Math.cos(a)*8.55-.5;
    k.ball(x,.43,z,2.07,.71,2.07,j%4?0x66823e:0xa5a187,j%4?'leaf':'stone');
    if(k.near && j%3) for(let i=0;i<3;i++)
      line(k,[x,.48,z],[x+.25*i,1.06+random(j+i)*1.13,z-.13*i],.074,olive,'grass');
  }
  k.box(0,.72,6.14,3.86,.28,6.92,wood,'wood');
  for(const x of [-1.76,1.76]) for(const z of [2.78,5.87,9.33]) k.box(x,.68,z,.26,1.27,.26,0x714833,'wood');
  if(k.near){
    for(let i=0;i<15;i++) k.box(0,.92,2.91+i*.45,3.94,.14,.42,0xb38354,'wood');
    for(let j=0;j<8;j++){
      const x=Math.sin(3.21*j)*4.41,z=-1.87+Math.cos(j)*3.76;
      k.at(x,.411,z,j*1.83,()=>{
        k.ball(0,0,0,1.27,.17,.44,j%2?0xe6893c:0x95bfb5,'plain');
        k.box(.59,0,0,.32,.034,.42,0xffcb76,'plain',pi/4);
      });
    }
  }
}

export const crops=[
  entry('corn_field','玉米田',1,'farm',0,'七垄卷叶、玉米棒和抽穗',k=>crop(k,0)),
  entry('wheat_field','小麦田',1,'farm',1,'八垄错高麦秆与金色麦穗',k=>crop(k,1)),
  entry('sunflower_field','向日葵田',1,'farm',2,'随行错落的花盘、花瓣和阔叶',k=>crop(k,2)),
  entry('pumpkin_patch','南瓜地',1,'farm',3,'蔓叶和分瓣瓜果',k=>crop(k,3)),
  entry('tomato_patch','番茄地',1,'farm',4,'支架、茄株和不同成熟度的挂果',k=>crop(k,4)),
  entry('fruit_orchard','苹果园',1,'farm',30,'九株果树、分枝和红黄果实',orchard),
  entry('vineyard','葡萄园',1,'farm',31,'四行拉丝架、老藤和葡萄串',vineyard),
  entry('apiary','养蜂场',1,'farm',32,'七座木制蜂箱、出入口和花丛',apiary),
  entry('fish_pond','养殖鱼塘',1,'farm',33,'卵石草岸、栈桥和鱼群',pond),
];
