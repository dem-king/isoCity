import type { Point, Sculpt } from './parts';
import { amber, approach, awning, bands, beds, blue, bronze, cream, greens, lawn, lobby, pair,
  panel, parapet, pi, plaza, sides, silver, steel, teal, treeBed, white } from './parts';

function court(k:Sculpt,w:number,d:number,z:number,frame=steel) {
  plaza(k);
  approach(k,2,z);
  lobby(k,w,d,z,frame);
  awning(k,z,7.6,3.8,frame);
  for(const s of pair) {
    treeBed(k,16.3*s,15.2,6+s);
    treeBed(k,s*16,-15.6,6.6);
    beds(k,s*10,.22,17,7.4,1.66,s+1);
  }
}

// A three-lobed plan rotates through 169 degrees. Widen the porcelain
// exoskeleton at the foundations and the crown without stacking rotated boxes.
export function twisted(k:Sculpt) {
  plaza(k,2,0xa5abb1);
  approach(k,2,7);
  lobby(k,14,14,7,silver);
  awning(k,7,6,2,silver);
  const levels=k.near?32:16, n=k.near?24:12;
  const point=(j:number,t:number,extra=0):Point=>{
    const f=t/levels, theta=2*pi*j/n, a=theta+.19+2.95*f;
    const foot=5.8*Math.exp(-25*f), bulb=2.3*Math.exp(-((f-.796)**2)/.019);
    const cap=f>.85?Math.sqrt(Math.max(.004,1-((f-.85)/.15)**2)):1;
    const rad=(8.82+foot+bulb+.97*Math.cos(3*theta)+extra)*cap;
    return [rad*Math.sin(a),4.45+100*f,rad*Math.cos(a)];
  };
  for(let i=0;i<levels;i++) for(let j=0;j<n;j++) {
    const v=j%(n/3), blade=v===0 || (k.near && v===7);
    const a=point(j,i), b=point(j+1,i), c=point(j+1,i+1), d=point(j,i+1);
    k.face([a,b,c,d],blade?white:0x396080,blade?'metal':'curtain');
    if(k.near && (blade || v%2===0)) k.beam(...a,...d,blade?.204:.089,blade?0xcad3dc:steel,'metal');
    if(k.near && !blade) {
      // A folded spandrel only needs its two exterior triangles.
      k.face([point(j,i+.956,.043),point(j+1,i+.956,.043),point(j+1,i+1,.043),point(j,i+1,.043)],0x263e58,'metal');
    }
    if(!i) {
      // Continuous soffit above a recessed glazed lobby.
      k.face([b,a,[0,4.45,0]],0xa7b0b4,'metal');
      if(Math.abs(a[0])>3 || a[2]<0) {
        const x=a[0]*1.09, z=a[2]*1.09;
        k.beam(x,blade?.6:.22,z,...a,blade?1.82:.42,white,'metal');
        if(blade) k.box(x,.45,z,2.36,.68,2.36,silver,'concrete');
      }
    }
  }
  for(let f=0;f<3;f++) {
    const j=f*n/3;
    for(let i=0;i<levels;i++) for(const s of pair) {
      const a=point(j,i,.82),b=point(j+s*.48*(k.near?2:1),i),c=point(j+s*.48*(k.near?2:1),i+1),d=point(j,i+1,.82);
      k.face(s>0?[a,b,c,d]:[b,a,d,c],s>0?0xc4d2dc:0xf2f2ef,'metal');
    }
  }
  k.drum(0,104.46,0,1.5,.33,white,'metal',.56);
  k.drum(0,104.74,0,.24,.31,0xff7150,'lit');
  for(const s of pair) {
    treeBed(k,15.8*s,-15,6);
    beds(k,14*s,.22,15.4,7,2.1,s+1);
  }
}

// Copper brick piers and corner balconies continue through two stepped garden roofs.
export function gardenTower(k:Sculpt) {
  court(k,26,23,11,0x716c5c);
  const {box,near}=k, wall=0x9b624c;
  for(const [base,count,w,d] of [[4.56,9,24,21],[33.36,2,20,17]]) {
    const h=count*3.2;
    bands(k,0,base,0,w,d,count,0x526872,0xaba9a0,3.2,.3);
    sides(k,w,d,(span,f)=>{
      for(const s of pair) {
        const edge=span/2;
        for(const x of [3.7,edge-4.1]) box(s*x,base+h/2,.27,1.07,h,.84,wall,'brick');
        if(f%2===0) for(let j=0;j<count;j++) {
          const y=base+3.2*j;
          if(!near && j%2===1) continue;
          box(s*(edge-1.6),y,.75,5.3,.24,2.48,0xb7b4ad,'concrete');
          box(s*(edge-1.6),y+.63,1.89,5.22,1.04,.156,0x688289,'metal');
          if(near) {
            box(s*(edge-1.6),y+1.18,1.91,5.3,.09,.13,steel,'metal');
            box(s*(edge+.97),y+.68,.78,.09,1.12,2.35,steel,'metal');
            if((j+f+s)%3===0) k.ball(s*(edge-2.7),y+.95,1.15,1.5,1.55,1.3,greens[j%5]);
          }
        }
      }
      if(near) box(0,base+h/2,.32,.49,h,.66,wall,'brick');
      beds(k,0,base+h+.16,.04,span-1,1.81,f);
    });
    parapet(k,0,base+h,0,w+1.94,d+1.94,cream);
  }
  box(0,40,0,17,.29,14,lawn,'grass');
  box(-2.2,41.91,-2,8.2,3.6,7,wall,'brick');
  parapet(k,-2.2,43.75,-2,8.57,7.32,cream);
  k.win(-2.2,41.75,1.51,3.3,2.76);
  for(const s of pair) {
    k.tree(6.7,40.07,4.7*s,4.7);
    if(near) {
      if(s===1) box(-1.6,40.19,4.22,10,.1,3.8,0xc0a482,'wood');
      if(s===1) box(-1,40.615,4.48,2.9,.75,1,white,'metal');
      for(const t of pair) box(-1+t,40.465,4.48+s*.91,.49,.45,.48,0xb5814b,'wood');
    }
  }
}

export function deco(k:Sculpt) {
  court(k,27.4,24,12,cream);
  const limestone=0xd4c4a8, trim=0xe7d8b8, {box,near}=k;
  for(const [y,h,w,d,n] of [[4.52,10,28,24,9],[14.5,6.7,23.2,20,7],[21.18,33.5,18.3,16,7],
    [54.66,10.05,15.4,13,5],[64.69,6.7,12.2,10.5,5],[71.36,5.48,8.7,7.7,3]]) {
    box(0,y+h/2,0,w,h,d,limestone,'stone');
    sides(k,w,d,(span,f)=>{
      const bays=f%2?n-2:n, pitch=(span-1.64)/bays;
      for(let j=0;j<bays;j++) {
        const x=(j-(bays-1)/2)*pitch;
        panel(k,x,y+h/2,.03,pitch*.68,h-.96,0x384652,'curtain');
        if(near) {
          const projection=Math.abs(x)<4?.77:.43;
          box(x-pitch*.5,y+h/2,projection/2,pitch*.23,h+.5,projection,trim,'stone');
          if(j===bays-1) box(x+pitch*.5,y+h/2,projection/2,pitch*.23,h+.5,projection,trim,'stone');
          box(x,y+h-.63,.122,pitch*.64,.21,.23,bronze,'metal');
        }
      }
      if(near) {
        for(let i=1;i<Math.round(h/3.35);i++) box(0,y+i*3.35,.042,span-.94,.57,.119,0x8c8173,'metal');
        for(const s of pair) box(s*(span/2-.37),y+h/2,.2,.77,h+1,.54,trim,'stone');
      }
    });
    box(0,y+h,0,w+.74,.46,d+.74,trim,'stone');
    if(near) box(0,y+h-.38,0,w+.48,.19,d+.48,0x827362,'metal');
  }
  k.roof(0,77,0,9.3,5.65,8.27,0x75837d,'metal');
  k.drum(0,83.37,0,.7,3.05,bronze,'metal',.18,8);
  k.ball(0,84.8,0,.32,.36,.32,amber,'lit');
  for(const s of pair) {
    box(s*4.6,5.35,13.3,1.27,10.3,3.2,limestone,'stone');
    box(s*3.39,4.1,13.4,.99,7.86,3.12,trim,'stone');
    box(s*2.39,3.08,13.1,.64,5.72,2.5,bronze,'metal');
    if(near) for(let j=0;j<5;j++) k.beam(0,4.69,12.55,s*(j+.48)*.5,7.7-.41*j,12.55,.125,bronze,'metal');
  }
}

// Square superellipse with a central court and a saddle sloping towards the street.
export function ecoRing(k:Sculpt) {
  plaza(k);
  approach(k,2,14);
  lobby(k,15,7,14,white);
  awning(k,14,5.4,2);
  const n=k.near?40:20, levels=11;
  const p=(j:number,y:number,r:number):Point=>{
    const a=2*pi*j/n, s=Math.sin(a), c=Math.cos(a);
    const u=r/Math.pow(s**4+c**4,.25);
    return [s*u,y,c*u];
  };
  const top=(j:number)=>37-11*Math.cos(2*pi*j/n)-4*Math.cos(4*pi*j/n+.7);
  const level=(j:number,i:number)=>4.49+(top(j)-4.49)*i/levels;
  for(let j=0;j<n;j++) {
    for(const [r,s] of [[14,1],[7.6,-1]]) {
      const strip=(y0:number,y1:number,h0:number,h1:number,r0:number,r1:number,c:number,glass=false)=>{
        const q=[p(j,y0,r0),p(j+1,y1,r0),p(j+1,h1,r1),p(j,h0,r1)];
        k.face(s>0?q:q.reverse(),c,glass?'curtain':'concrete');
      };
      if(j>=n/20 && j<19*n/20) strip(.22,.22,4.5,4.5,r,r,0x384d4e,true);
      if(s>0) strip(4.49,4.49,4.49,4.49,7.6,14,0x9ea798);
      strip(4.49,4.49,top(j),top(j+1),r,r,0x43615c,true);
      if(!k.near && s<0) continue;
      for(let i=1;i<=levels;i+=(k.near?1:2)) {
        const a=level(j,i),b=level(j+1,i),outer=r+s*1.04;
        strip(a-.22,b-.22,a-.22,b-.22,r,outer,0x868e8c);
        strip(a-.22,b-.22,a+.22,b+.22,outer,outer,white);
        strip(a+.22,b+.22,a+.22,b+.22,outer,r,0xacc09a);
        if(k.near && (i+j)%3!==0)
          strip(a+.18,b+.18,a+.84,b+.84,outer-s*.11,outer-s*.32,greens[(i+j)%5]);
      }
    }
    const a=top(j),b=top(j+1);
    k.face([p(j,a,14),p(j+1,b,14),p(j+1,b,7.6),p(j,a,7.6)],lawn,'grass');
    if(j%(k.near?3:4)===0) {
      const [x,y,z]=p(j,a-.2,11);
      k.tree(x,y,z,3.15+.84*Math.sin(j),greens[j%5]);
    }
    if(k.near && j%2===0) {
      // Soft planting at the perimeter and metal parapet at the inner opening.
      const [x,y,z]=p(j,a,12.86);
      k.ball(x,y+.27,z,3.8,1.7,3.4,greens[j%5]);
      k.beam(...p(j,a+1.04,7),...p(j+2,top(j+2)+1.04,7),.12,silver,'metal');
      k.beam(...p(j,a,7),...p(j,a+1.04,7),.11,silver,'metal');
    }
    if(j%Math.round(n/4)===Math.floor(n/8)) {
      const start=p(j-n/20,.44,15.3), end=p(j+n/20,top(j+n/20),15.22);
      k.box(start[0],.37,start[2],1.22,.55,1.22,white,'stone');
      k.beam(...start,...end,.87,white,'concrete');
    }
  }
  for(const s of pair) treeBed(k,s*16.5,16.6,5);
}

// Twin garden bridges along Z. Each cuts an arch through a column-free base
// and climbs in planted terraces towards a different rear tower.
export function skyGardens(k:Sculpt) {
  plaza(k);
  approach(k,2,7);
  lobby(k,10,16,7,steel);
  awning(k,7,7,3,white);
  const {box,near}=k;
  for(const s of pair) {
    const x=s*9.67, w=10.4, tall=s<0?56:42;
    const h=(v:number)=>16+(tall-16)*Math.pow(Math.min(1,Math.max(0,(6-v)/13)),2);
    const low=(v:number)=>.22+6.6*Math.sqrt(Math.max(0,1-(v/8.5)**2));
    const steps=near?24:12;
    for(let i=0;i<steps;i++) {
      const z=15-30*i/steps,b=z-30/steps;
      const front=h(z), back=h(b);
      for(const sign of pair) {
        const u=x+sign*w/2;
        const quad:Point[]=[[u,low(z),z],[u,low(b),b],[u,back,b],[u,front,z]];
        k.face(sign>0?quad:quad.reverse(),sign===s?0x6593a3:teal,'curtain');
        k.beam(u,front,z,u,back,b,.31,white,'metal');
        if(near) {
          k.beam(u,low(z),z,u,low(b),b,.43,silver,'concrete');
          box(u,(low(z)+front)/2,z,.135,front-low(z),.145,0xa5c7cb,'metal');
        }
      }
      k.face([[x-w/2,low(b),b],[x+w/2,low(b),b],[x+w/2,low(z),z],[x-w/2,low(z),z]],white,'concrete');
      if (!near || z>5 || z<=-7)
        k.face([[x-w/2,front,z],[x+w/2,front,z],[x+w/2,back,b],[x-w/2,back,b]],lawn,'grass');
      if(near && z<=5 && z>-7) {
        const y=front+.31;
        box(x,y,z-.62,w,.23,1.31,lawn,'grass');
        box(x,y+(back-front)/2,b,w,back-front+.15,.19,blue,'curtain');
        box(x,y+.2,b,w,.21,.56,white,'concrete');
        for(const t of pair) box(x+t*3.79,y+(back-front)/2,b,.14,back-front,.36,silver,'metal');
        for(const t of pair) k.ball(x+t*3.1,y+.52,z-.37,3.8,1.6,1.2,greens[i%5]);
      }
    }
    for(const t of pair) {
      k.at(x,0,15*t,t>0?0:pi,()=>{
        panel(k,0,(h(15*t)+.22)/2,0,w,h(15*t)-.22,0x6795a5,'curtain');
        if(near) for(let j=-2;j<=2;j++) box(j*2.35,h(15*t)/2,0,.142,h(15*t),.27,silver,'metal');
      });
      beds(k,x,tall,-11+t*2.7,w-1,1.65,t+1);
      k.tree(x+t*2.8,16,10+t*2,4.2);
      treeBed(k,t*17.53,s*13,4.29);
    }
    k.hvac(x,tall,-11,1.36);
    beds(k,x,16,14,w-.6,1.45);
    beds(k,x,16,6.31,w-.6,1.46,2);
  }
  for(const [z,y] of [[11,10],[-11,24]]) {
    box(0,y,z,9,6.7,7.99,blue,'curtain');
    box(0,y-3.32,z,9.12,.4,8.07,white,'concrete');
    box(0,y+3.46,z,9.15,.42,8.12,lawn,'grass');
    beds(k,0,y+3.63,z,7.3,1.91);
  }
}

export function skyResidence(k:Sculpt) {
  court(k,23,20,10,silver);
  const {box,near}=k;
  bands(k,0,4.6,0,21,18,15,0x6991a9,silver,3.125,.27);
  for(const s of pair) {
    box(s*10.4,28.04,0,1.87,46.94,7.1,0x888a90,'stone');
    box(s*11.36,28.07,0,.21,46.92,1.44,steel,'curtain');
    for(const f of pair) {
      box(s*4.9,28.1,f*9.38,.49,47,1.37,steel,'metal');
      box(s*8,28.05,f*9.62,5.81,46.91,2.26,0x7094ab,'curtain');
      for(let i=0;i<15;i++) {
        const y=4.62+i*3.125;
        if(!near && i%2) continue;
        box(s*8,y,f*10,6.69,.251,2,silver,'metal');
        if(s<0) continue;
        box(0,y,f*10,9.43,.27,2.64,white,'concrete');
        box(0,y+.67,f*11.22,9.4,1.06,.097,0x516979,'metal');
        if(near) {
          box(0,y+1.24,f*11.23,9.5,.087,.138,steel,'metal');
          for(const j of [-2,0,2]) box(j*2.35,y+.71,f*11.24,.081,1.1,.14,steel,'metal');
          if(i%4===0) beds(k,2.9*f,y+.14,f*10.16,2.5,1.3,i%5);
        }
      }
    }
  }
  bands(k,0,51.47,0,20.2,18.3,1,blue,steel);
  parapet(k,0,54.86,0,20.66,18.7);
  for(const s of pair) k.hvac(s*6.4,55.01,s*4,1.51);
}

export function cloudOffice(k:Sculpt) {
  court(k,24,24,12,white);
  const {box,near}=k;
  bands(k,0,4.59,0,21.3,20,14,0x45768f,steel,3.59,.19);
  bands(k,0,54.8,-1.7,18.3,15.9,3,0x477792,white,3.55,.2);
  parapet(k,0,54.84,0,22,20.8);
  parapet(k,0,65.45,-1.7,19,16.5);
  for(const s of pair) {
    for(const t of pair) box(s*10.56,29.85,t*9.67,1.08,50.75,1.57,0xb0aaa2,'stone');
    const z=s*10.4;
    box(0,34.8,z,10.48,60.29,3.43,0x528298,'curtain');
    box(0,64.97,z,11,.42,3.8,cream,'stone');
    for(const t of pair) box(5.47*t,34.71,z,.79,60.65,4.02,cream,'stone');
    if(near) {
      for(let j=-2;j<=2;j++) box(j*2.03,34.82,s*12.18,.13,60.2,.27,silver,'metal');
      for(let i=1;i<=16;i++) box(0,4.6+i*3.59,s*12.13,10.32,.19,.15,steel,'metal');
    }
    k.hvac(s*5,65.62,-5.58,1.81);
    box(s*4.96,65.39,3,4.27,.67,4.1,steel,'blind');
  }
  for(let i=-2;i<=2;i++) k.box(i*1.41,65.4,10.2,1.22,.5,2.76,blue,'solar',0,-.21);
}

export function hotel(k:Sculpt) {
  plaza(k);
  approach(k,2,6);
  lobby(k,31,20,6,white);
  awning(k,6,12,5.3,cream);
  const {box,near}=k;
  bands(k,0,4.58,-4,12,21,14,0x406780,0x52667c,3.35,.19);
  parapet(k,0,51.54,-4,12.74,21.52);
  box(0,48.69,6.86,9.76,2.75,.76,0xb45049,'metal');
  for(let j=-2;j<=2;j++) {
    for(let t=0;t<3;t++) box(j*1.72,48.71,7.3,1.22,.17,.1,amber,'lit',0,0,t*pi/3);
  }
  for(const s of pair) {
    const h=s>0?36.85:43.55;
    const x=10.64*s;
    box(x,4.53+h/2,-4,9.82,h,18.37,0xeeeae0,'stone');
    k.at(x,0,-4,0,()=>sides(k,9.82,18.37,(span,f)=>{
      if(f===1 && s<0 || f===3 && s>0) return;
      const n=f%2?5:3;
      for(let j=0;j<n;j++) {
        const u=(j-(n-1)/2)*(span-1.11)/n;
        panel(k,u,4.6+h/2,.035,2.03,h-.77,0x3e566b,'curtain');
      }
      if(near) for(let i=1;i*3.35<h-.2;i++) box(0,4.57+i*3.35,.048,span,.84,.105,white,'stone');
    }));
    parapet(k,x,4.6+h,-4,10.32,18.9);
    bands(k,x,4.84+h,-4,8.94,15,1,blue,white);
    k.hvac(x,8.2+h,-7);
    box(x,.247,12.5,10,.05,12.1,0x797f83,'concrete');
    if(near) for(let j=-1;j<=1;j++) box(x+j*2.83,.285,15,.063,.024,5.02,white);
    beds(k,8*s,.22,9,6.8,1.44);
    treeBed(k,17.41*s,7.6,5.7);
  }
}
