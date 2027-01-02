import type { Point, Sculpt, Skin } from './kit';

const steel = 0x526372, silver = 0xb9c2c8, cream = 0xd9d3c3, rust = 0x774539;
const carbon = 0x333842, gold = 0xe9aa44, aqua = 0x85e2fd, red = 0xcb4435;
const sides = [-1, 1], pi = Math.PI, right = pi/2;

function grounds(k: Sculpt, x: number, front: number, lawn: boolean) {
  k.box(0, .068, 0, 39.68, .136, 39.68, lawn?0x78914d:0x747478, lawn?'grass':'concrete');
  k.box(x, .203, (front+19.81)/2, 4.53, .154, 19.81-front, cream, 'pave');
  if (k.near) for (const s of sides) {
    k.box(x+2.36*s, .236, (front+19.81)/2, .19, .093, 19.81-front, gold, 'metal');
    k.box(x+2.44*s, 1.03, front+1.91, .21, 1.86, .21, steel, 'metal');
    k.box(x+2.44*s, 2.03, front+1.91, .26, .29, .26, 0xffc767, 'lit');
  }
}

// A small control room with a real void through the +Z wall and an inset threshold.
function control(k: Sculpt, x: number, front: number, w: number, depth: number, h: number, paint: number, skin: Skin) {
  const { box, at, near } = k;
  const z = front-depth/2, span = (w-2.4)/2;
  box(x,.204,z,w,.151,depth,cream,'pave');
  box(x,h/2,front-depth+.17,w,h,.34,paint,skin);
  box(x,(h+3.64)/2,front-.16,w,h-3.64,.32,paint,skin);
  box(x,h+.16,z,w+.45,.32,depth+.45,steel,'metal');
  if (!k.open) {
    box(x,1.96,front,2.4,3.36,.18,0x446175,'glass');
    if (near) {
      box(x,1.96,front+.12,.09,3.36,.17,silver,'metal');
      box(x,.61,front+.12,2.4,.65,.16,steel,'metal');
      box(x+.32,1.77,front+.23,.11,.61,.16,gold,'metal');
    }
  }
  for(const s of sides) {
    box(x+s*(w/2-.17),h/2,z,.34,h,depth-.64,paint,skin);
    box(x+s*(1.2+span/2),1.96,front-.16,span,3.36,.32,paint,skin);
    box(x+s*1.31,1.96,front+.12,.22,3.36,.34,steel,'metal');
    if (w>7) k.win(x+s*(1.35+span/2),2.46,front,span*.64,1.97,steel);
    at(x+s*w/2,0,z,s*pi/2,()=>k.win(0,2.63,0,depth*.62,1.96,steel,0x435b6c,3));
  }
  box(x,3.85,front+.51,3.44,.34,1.53,steel,'metal');
  if (near) {
    box(x,3.69,front+.81,2.05,.11,.52,0xffdb94,'lit');
    box(x,h+.39,z,w-.46,.18,depth-.46,0x767575,'concrete');
    box(x,h-.16,z,.71,.16,depth*.65,cream,'lit');
    k.hvac(x+.57,h+.48,z-.44,.88);
  }
}

// Round duct ends face +Z. Concentric shells use the same angular samples,
// allowing the casing, steel flanges and inset endcaps to share a seam.
function roll(k: Sculpt, x: number, y: number, z: number, r: number, depth: number, color: number) {
  const n=k.near?20:8;
  const point=(i:number, end:number):Point => [x+r*Math.cos(i*2*pi/n), y+r*Math.sin(i*2*pi/n), z+depth*end*.5];
  for(let i=0;i<n;i++)
    k.face([point(i,-1),point(i+1,-1),point(i+1,1),point(i,1)],color,'metal');
  for(const end of sides) k.face(Array.from({length:n},(_,i)=>point(end*i,end)),color,'metal');
}

function chimney(k: Sculpt,x:number,z:number,base:number,h:number,r:number,stripes:boolean) {
  const { drum, near }=k;
  drum(x,base+h/2,z,r*2,h,0xa9a5a2,'concrete',r*1.43,18);
  drum(x,base+h+.03,z,r*1.49,.22,silver,'metal',r*1.49,18);
  drum(x,base+h+.165,z,r*1.18,.08,carbon,'metal',r*1.18,18);
  if (!near) return;
  for(let i=0;i<5;i++) {
    const y=base+h*(.12+i*.196);
    drum(x,y,z,r*(2.03-.11*i),.17,steel,'metal',r*(2.03-.11*i),18);
    if(stripes && i>=3) drum(x,y+.43,z,r*(2.02-.11*i),.83,red,'metal',r*(2-.11*i),18);
  }
  for (const s of sides) k.ball(x+s*r*.69,base+h+.29,z,.29,.34,.29,0xff5142,'lit');
}

function substation(k: Sculpt) {
  const { box, at, beam, near }=k;
  grounds(k,-9,15,true);
  box(0,.176,0,31.72,.083,31.87,0x919190,'concrete');
  control(k,-9,15,8.88,6.42,4.74,0xad755c,'brick');
  // Transformer pads surround two clear service aisles.
  for(const [x,z] of [[-8.61,-8.13],[8.61,-8.13],[8.61,8.36]]) at(x,0,z,0,()=>{
    box(0,.31,0,13.43,.18,13.27,0xc0b9ab,'pave');
    box(0,1.68,0,7.36,2.59,3.92,steel,'metal');
    box(0,3.08,0,7.85,.29,4.23,silver,'metal');
    for (const s of sides) {
      box(0,1.69,2*s,6.84,2.34,.53,carbon,'blind');
      box(0,6.11,s*3.47,11.06,.22,.21,steel,'metal');
      for(const t of sides) box(t*5.31,3.21,s*3.47,.19,5.88,.21,steel,'metal');
      if(!near) {
        for(let j=-1;j<=1;j++) box(j*2.43,4.32,s*1.33,.56,2.38,.54,rust,'metal');
        continue;
      }
      for(let j=-7;j<=7;j++) box(j*.439,1.67,s*2.26,.116,2.34,.57,steel,'metal');
      for(let j=-1;j<=1;j++){
        const u=j*2.43;
        box(u,4.29,s*1.33,.29,2.31,.29,carbon,'metal');
        for(let l=0;l<4;l++) box(u,3.43+l*.48,s*1.33,.59,.19,.59,0x886354,'metal');
        beam(u,5.33,s*1.33,u,6.18,s*3.47,.073,carbon,'metal');
        box(u,6.29,s*3.47,.41,.38,.43,0x88a498,'glass');
      }
    }
    if (near) for(const s of sides) at(0,0,s*6.16,0,()=> {
      for(let j=-3;j<=3;j++) box(j*2.08,1.41,0,.13,2.06,.15,steel,'metal');
      for(const y of [.77,1.62,2.28]) box(0,y,0,12.58,.075,.09,steel,'metal');
    });
  });
  // Three lattice pylons and slack conductors along the rear boundary.
  for(const x of [-14,0,14]) at(x,0,-17.06,0,()=>{
    for(const s of sides) {
      beam(s*1.42,.14,0,s*.14,11.67,0,.21,steel,'metal');
      if (near) for(let j=0;j<5;j++)
        beam(s*(1.42-.24*j),j*2.16+.14,0,-s*(1.18-.24*j),j*2.16+2.3,0,.129,silver,'metal');
    }
    for(const y of [7.21,9.42]) {
      box(0,y,0,.21,.23,4.53,silver,'metal');
      if(near) for(const s of sides) {
        beam(0,y-1.11,0,0,y,s*2.14,.11,steel,'metal');
        box(0,y-.48,s*2.04,.26,1.07,.26,0x729388,'metal');
      }
    }
  });
  if(!near) {
    for(const z of [-19.1,-15.02]) box(0,9.42,z,28.42,.09,.09,steel,'metal');
    return;
  }
  const sag=(j:number)=>Math.pow((j-3)/3,2)*.98;
  for (const x of [-14,0]) for(const y of [7.21,9.42]) for(const z of [-19.1,-15.02]) for(let j=0;j<6;j++)
    beam(x+j*14/6,y-1.91+sag(j),z,x+(j+1)*14/6,y-1.91+sag(j+1),z,.072,carbon);
}

function steamPlant(k: Sculpt) {
  const { box, at, drum, near }=k;
  grounds(k,-3,14,false);
  box(-2,.17,-1,31.64,.07,30.34,0xbfb8aa,'pave');
  control(k,-3,14,13.67,9.39,7.19,0x794435,'brick');
  box(-3,7.67,9.27,14.23,.38,9.76,0x433d40,'metal');
  box(-1,8.76,-4.41,15.46,17.38,15.28,0x78483c,'brick');
  box(-1,17.53,-4.41,15.98,.33,15.86,carbon,'metal');
  box(10.21,5.37,-4.08,7.36,10.62,21.04,0x754533,'brick');
  box(10.21,10.78,-4.08,7.76,.29,21.57,0x4c4845,'metal');
  for(const z of [-6.91,1.39]) chimney(k,-12.13,z,.16,25.9,1.67,false);
  chimney(k,11.43,-10.71,10.89,12.37,1.26,true);
  for(const s of sides) {
    at(-1,0,s>0?3.23:-12.05,s>0?0:pi,()=>{
      for(let j=-1;j<=1;j++) {
        const x=4.48*j;
        box(x,10.46,.11,3.17,11.83,.24,0x58372d,'brick');
        k.win(x,11.61,.26,2.39,8.48,steel,0x343d49,3);
        if(near) {
          box(x,11.57,.44,2.42,.16,.13,silver,'metal');
          box(x+1.74,8.67,.33,.79,17.23,.78,0xad8d70,'stone');
          box(x,16.01,.36,2.77,.41,.61,cream,'stone');
        }
      }
    });
    const x=s>0?16.27:-14.83, z=s>0?-9.12:9.78;
    drum(x,2.67,z,4.39,5.06,silver,'metal');
    drum(x,5.51,z,4.47,.71,cream,'metal',2.93);
    if(near) {
      for(const y of [.59,2.66,5.12]) drum(x,y,z,4.48,.21,steel,'metal');
      k.hvac(-1+s*3.36,17.71,-4.08,1.91);
      k.hvac(-1+s*3.36,17.71,-9.09,1.32);
      if(s>0) for(const zz of [3.23,-4.12,-12.09]) at(13.89,0,zz,right,()=>k.win(0,5.48,0,3.29,6.53,steel,0x48515b,3));
    }
  }
  for(const x of [8.14,12.86]) {
    roll(k,x,2.04,12.69,1.71,8.76,0x3e3a40);
    for(const z of [9.44,15.71]) {
      box(x,.61,z,3.97,.91,1.08,0x948b82,'concrete');
      if(near) roll(k,x,2.04,z,1.81,.18,silver);
    }
    if(near) roll(k,x,2.04,17.17,.54,.27,carbon);
  }
  if(!near) return;
  for(const z of [-6.91,1.39]) {
    k.beam(-12.13,4.03,z,-8.19,4.03,z,1.23,silver,'metal');
    k.beam(-12.13,4.03,z,-12.13,7.01,z,.9,steel,'metal');
  }
  for(const s of sides) {
    at(-8.74,0,-4.41,-right,()=>k.win(3.21*s,10.43,0,4.83,6.41,steel,0x405266,4));
    box(10.21+1.79*s,6.31,6.57,2.74,4.89,.36,steel,'blind');
  }
  for(let i=0;i<8;i++) box(1.11+i*1.72,.21,18.19,.54,.07,1.04,i%2?gold:carbon,'metal',.42);
  for (const x of [-7.36,-1.19,4.83]) {
    k.beam(x,8.31,3.41,x,15.61,3.41,.4,silver,'metal');
    k.beam(x,8.31,3.41,x,8.31,5.78,.41,silver,'metal');
  }
  k.rail(-1,17.67,3.02,14.97,1.23,silver);
  for(const s of sides) at(-1+7.61*s,0,-4.47,right,()=>k.rail(0,17.71,0,15.13,1.16,silver));
}

function twinPlant(k: Sculpt) {
  const { box, at, near }=k;
  grounds(k,14,13,false);
  control(k,14,13,6.57,7.94,4.97,0xa5a29a,'concrete');
  for(const x of [-10.46,5.81]) at(x,0,0,0,()=>{
    box(0,.182,-.61,14.43,.081,34.49,0xb9b3a5,'pave');
    box(0,6.71,-8.61,12.61,13.13,12.91,0x869098,'concrete');
    box(0,13.41,-8.61,13.08,.41,13.29,cream,'metal');
    box(0,1.06,6.39,9.58,1.58,18.39,steel,'concrete');
    roll(k,0,5.72,6.14,4.7,17.39,0x8497a7);
    roll(k,0,5.72,14.64,4.89,1.14,silver);
    roll(k,0,5.72,15.39,3.93,.69,steel);
    roll(k,0,5.72,15.84,2.64,.41,carbon);
    for(const s of sides) {
      chimney(k,s*3.38,-11.89,13.61,10.68,1.21,true);
      if(!near) {
        box(s*6.31,8.71,-8.61,.14,4.83,9.44,steel,'glass');
        continue;
      }
      at(s*6.31,0,-8.61,s*right,()=>{
        k.win(0,8.71,.01,9.46,4.84,steel,0x455158,6);
        box(0,3.24,.15,6.37,3.64,.31,steel,'blind');
      });
      k.hvac(s*2.93,13.61,-5.27,1.28);
      for(const z of [-1.77,3.22,8.21,13.67]) {
        if(s<0) roll(k,0,5.72,z,4.79,.19,steel);
        box(s*4.25,2.16,z,.41,3.94,.76,silver,'metal');
      }
      k.beam(s*5.16,4.41,-3.01,s*5.16,4.41,11.78,.44,silver,'metal');
      k.beam(s*5.16,4.41,11.78,s*5.16,.33,11.78,.44,silver,'metal');
    }
    if(!near) return;
    roll(k,0,5.72,16.14,.91,.41,silver);
    for(let i=0;i<12;i++)
      box(1.73*Math.sin(i*pi/6),5.72+1.73*Math.cos(i*pi/6),16.17,.34,1.63,.19,steel,'metal',0,0,-i*pi/6);
    at(0,0,-15.08,pi,()=>k.win(0,9.68,0,9.21,4.11,steel,0x426177,7));
    k.rail(0,13.61,-2.46,11.82,1.12,steel);
  });
}

function fusion(k: Sculpt) {
  const { box, drum, near, at, face }=k;
  grounds(k,0,16,true);
  drum(0,.185,0,35.63,.097,0xa9ada8,'pave',35.63,32);
  drum(0,2.01,0,23.91,3.58,steel,'metal',21.46,28);
  drum(0,8.61,0,17.23,11.22,0x6a91a6,'curtain',15.16,32);
  drum(0,14.11,0,17.93,2.04,silver,'metal',18.61,32);
  drum(0,15.33,0,17.01,.63,cream,'concrete',17.01,32);
  // A segmented glass dome with a structural ring around the oculus.
  const segments=near?28:10, bands=near?6:3;
  const point=(i:number,j:number):Point=>{
    const a=2*pi*i/segments,b=j/bands*1.37;
    return [7.91*Math.sin(a)*Math.cos(b),15.63+4.31*Math.sin(b),7.91*Math.cos(a)*Math.cos(b)];
  };
  for(let i=0;i<segments;i++) for(let j=0;j<bands;j++) {
    face([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],0x76bfd9,'glass');
    if(near&&i%2===0) k.beam(...point(i,j),...point(i,j+1),.115,silver,'metal');
  }
  drum(0,19.84,0,3.3,.17,aqua,'lit');
  control(k,0,16,6.46,7.91,5.42,0xc7d5d9,'metal');
  for(let i=0;i<4;i++) at(0,0,0,pi/4+i*pi/2,()=>{
    const z=16.48;
    drum(0,1.04,z,9.12,1.67,0xe0ded6,'concrete',8.62,20);
    drum(0,3.18,z,7.88,3.13,steel,'metal',6.72,20);
    drum(0,5.03,z,6.72,.69,cream,'metal');
    drum(0,11.91,z,4.34,13.46,0x7994ac,'metal',2.79,18);
    drum(0,18.88,z,3.31,.67,cream,'metal');
    drum(0,19.27,z,2.51,.19,steel,'metal');
    box(0,2.66,11.29,4.26,3.01,6.18,silver,'metal');
    k.beam(0,13.11,8.08,0,4.43,14.39,2.11,0xc0d1d8,'metal');
    if(!near) return;
    for(const s of sides) {
      k.beam(s*1.09,13.11,8.03,s*1.09,4.47,14.39,.31,aqua,'lit');
      k.beam(s*2.19,2.51,9.68,s*2.19,2.51,14.41,.19,steel,'metal');
    }
    for(const y of [2.4,4.48,6.46,17.85]) {
      const w=y<5?7.81:5.27-y*.115;
      drum(0,y,z,w,.26,steel,'metal',w,18);
    }
    for(let j=0;j<12;j++) at(0,0,z,j*pi/6,()=>{
      box(0,3.24,3.74,.47,1.96,.29,aqua,'lit');
      k.beam(0,5.62,2.14,0,18.45,1.44,.16,silver,'metal');
    });
  });
  if(!near) return;
  for(const s of sides) {
    for(const t of sides) k.tree(17.16*s,.14,7.14*t,5.74);
    k.tree(6.78*s,.14,16.54,5.51);
    at(16.34*s,0,0,s*right,()=>{
      box(0,2.36,0,6.89,4.41,4.12,steel,'metal');
      box(0,4.57,0,7.28,.34,4.41,silver,'metal');
      k.win(0,2.77,2.11,5.64,2.19,silver,0x547088,5);
      k.hvac(0,4.76,0);
    });
  }
}

export const utility: Record<string,(k:Sculpt)=>void> = {
  'services:5:0': substation,
  'services:5:1': steamPlant,
  'services:5:2': twinPlant,
  'services:5:4': fusion,
};
