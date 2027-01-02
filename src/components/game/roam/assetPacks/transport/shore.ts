import { promenade } from './promenade';
import { scaledPart } from '../../modelScale';
import type { Builder } from '../../realisticAssets/geometry';
import type { Point } from '../../realisticAssets/kit';
import {
  type K, blue, brass, cream, curb, each, fence, flag, flight, ground, ink,
  iron, lamp, oak, pi, red, ring, sea, seat, sides, teak, white,
} from './parts';
import { inlet } from './boats';
import { decking } from './piers';

function blades(k:K,x:number,y:number,z:number,r=1) {
  k.ball(x,y+.31*r,z,1.58*r,.86*r,1.62*r,0x768642);
  if(k.near) each(8,(i)=>{
    const a=2.4*i;
    k.beam(x+.22*Math.sin(a),y,z+.19*Math.cos(a),x+r*.86*Math.sin(a),y+r*(.65+i*.096),
      z+r*.86*Math.cos(a),.134*r,i%2?0x9ca956:0x5a7945);
  });
}

function pot(k:K,x:number,y:number,z:number) {
  k.drum(x,y+.57,z,1,1.14,0xb8774b,'stone',1.42,10);
  k.drum(x,y+1.12,z,1.51,.19,0x975e3c,'stone',1.51,10);
  blades(k,x,y+1.21,z,1.27);
}

export const steps:Builder = k=>{
  inlet(k);
  for(const {z,top,depth} of promenade) {
    k.box(0,(top+.13)/2,z,14.4,top-.13,depth+.003,top<.4?0x89887a:0xc9baa1,'stone');
  }
  k.box(0,1.255,5.62,19.86,2.25,1.96,0xc0ad92,'stone');
  for(const s of sides) {
    const x=s*6.92;
    k.beam(x,1.2,9.92,x,3.38,6.6,.062,iron);
    k.beam(x,3.38,6.6,x,3.38,4.64,.062,iron);
    k.beam(x,3.38,4.64,x,1.35,-6,.062,iron);
    if(k.near) for(const [i,t] of promenade.entries()){
      if(i<13?i%4===0:i%2===1||i===26) k.box(x,t.top+.46,t.z,.068,1.04,.068,iron);
    }
    k.box(s*8.46,2.71,5.58,2.89,1.41,2.53,0xab9c84,'stone');
    k.box(s*8.46,3.54,5.58,2.96,.28,2.58,cream,'stone');
    k.box(s*8.43,1.91,.16,2.31,1.05,9.44,0xb7aa92,'stone',0,-.256);
    for(const z of [-4.26,-1.47,1.44,4.23]) k.box(s*8.45,.89+z*.117,z,2.49,1.65+z*.23,2.8,0x918878,'stone');
    k.ball(s*8.22,.47,-6.11,2.81,1.89,2.57,0x8e8477,'stone');
    blades(k,s*8.34,.83,-5.61);
  }
};

export const dune:Builder = k=>{
  inlet(k);
  // A low beach slope with two windward ridges either side of the footpath.
  const height=(x:number,z:number)=>.13+.036*(z+6.6)+
    Math.max(0,z+4)*.122*(.51-.51*Math.cos(x*.64))*(.96+.23*Math.cos(z*1.37+x));
  const n=k.near?16:6;
  function edge(a:Point,b:Point) {
    k.face([[a[0],.06,a[2]],[b[0],.06,b[2]],b,a],0xc7ab75,'plaster');
  }
  for(let i=0;i<n;++i) for(let j=0;j<n;++j) {
    const p=(u:number,v:number):Point=>{
      const x=(u/n-.5)*19.9, z=-7.64+v*17.54/n+.54*Math.cos(x*.42)*(1-v/n);
      return [x,height(x,z),z];
    };
    const a=p(i,j),b=p(i+1,j),c=p(i+1,j+1),d=p(i,j+1);
    const color=j<=n*.17?0xd4b782:0xe6cd96;
    k.face([a,d,c],color,'plaster');
    k.face([a,c,b],color,'plaster');
    if(i===0) edge(d,a);
    if(i===n-1) edge(b,c);
    if(j===0) edge(a,b);
    if(j===n-1) edge(c,d);
  }
  for(const s of sides) each(k.near?12:5,(i,t)=>{
    const x=(5+Math.cos(i*4.31)*2.21)*s,z=-1.52+9.62*t;
    blades(k,x,height(x,z)-.06,z,.83+.27*Math.sin(i*17));
  });
};

function parasol(k:K,x:number,y:number,z:number,shade:boolean) {
  const h=shade?2.65:2.55,r=shade?1.75:1.55;
  k.at(x,y,z,0,()=>{
    if(!k.near){
      k.box(0,h/2,0,.066,h,.066,teak,'wood');
      k.drum(0,h-.23,0,2*r,.46,shade?0xc65d44:0x4e8d73,'plain',.24,8);
      return;
    }
    k.drum(0,h/2,0,.055,h,teak,'wood',.052,8);
    k.drum(0,.057,0,.49,.114,curb,'stone',.4,8);
    k.ball(0,h+.045,0,.15,.16,.15,brass,'metal');
    const palette=shade?[0xc65d44,0x4199af,0xe6b846,0x7d985c,0x95648b]:[cream,0x4e8d73];
    each(12,(i)=>{
      const p=(j:number,t:number):Point=>[r*t*Math.sin(pi*j/6),h-.426*t*t,r*t*Math.cos(pi*j/6)];
      const a=p(i,1),b=p(i+1,1),c=p(i,.54),d=p(i+1,.54);
      const color=palette[i%palette.length];
      for(const row of [[[0,h,0] as Point,c,d],[c,a,b,d],[a,[a[0],a[1]-.14,a[2]] as Point,
        [b[0],b[1]-.14,b[2]] as Point,b]]) {
        k.face(row,color);
        k.face(row.reverse(),color);
      }
      if(k.near) {
        k.beam(0,h-.06,0,...c,.04,cream);
        k.beam(...c,...a,.039,cream);
        k.beam(0,h-.74,0,...c,.043,iron);
      }
    });
  });
}

export const umbrella:Builder = k=>{
  ground(k,1,0xe2c893,'plaster');
  for(const s of sides) {
    for(const z of [-3.6,2.4]) {
      parasol(k,s*3.86,.16,z,true);
      for(const side of sides) k.at(s*3.86+side*.85,.16,z+.68,-.18*side,()=>{
        const c=side===1?sea:0xc7924f;
        k.box(0,.31,.23,.69,.08,1.36,c,'wood');
        k.box(0,.564,-.738,.69,.08,.8,c,'wood',0,.688);
        if(!k.near) return;
        for(const a of sides) {
          k.box(a*.34,.29,.23,.04,.06,1.39,teak,'wood');
          k.box(a*.34,.55,-.74,.04,.06,.87,teak,'wood',0,.688);
          for(const foot of [-.38,.68]) k.box(a*.34,.15,foot,.05,.3,.06,teak,'wood');
          k.beam(a*.34,.01,-.96,a*.34,.65,-.87,.045,teak,'wood');
        }
        if(k.near) each(8,(_,t)=>k.box(0,.351,-.38+1.23*t,.66,.008,.014,cream));
      });
    }
    blades(k,s*7.14,.16,-6.52);
    for(let i=0;i<4;i++) k.ball(s*(6.15+i*.61),.18,5.75+Math.cos(i*1.63),.65,.38,.72,0xb9a584,'stone');
  }
};

export const cafe:Builder = k=>{
  ground(k,1,0xc4b39b,'pave');
  for(const x of [-3.6,3.6]) for(const z of [-3.32,1.75]) k.at(x,.16,z,0,()=>{
    parasol(k,0,0,0,false);
    if(k.near) k.drum(0,.35,0,.16,.7,teak,'wood',.15,8);
    k.drum(0,.72,0,1.4,.065,oak,'wood',1.4,k.near?16:8);
    each(5,i=>k.at(0,0,0,i*pi*.4,()=>{
      if(k.near) seat(k,0,0,-.96,.5);
      else {
        k.box(0,.41,-.96,.5,.08,.48,oak,'wood');
        k.box(0,.45,-1.16,.5,.9,.09,oak,'wood');
      }
      if(k.near) {
        k.drum(0,.76,-.49,.18,.015,cream,'plain',.18,8);
        k.drum(0,.823,-.49,.081,.11,white,'plaster',.1,8);
        k.drum(0,.879,-.49,.087,.006,teak,'plain',.087,8);
      }
    }));
  });
  for (const s of sides) {
    pot(k,6.96*s,.16,-6.73);
    pot(k,6.96*s,.16,6.51);
    fence(k,s*8.64,.16,0,15.18,1.29,teak,pi/2,true);
  }
};

export const lifeguard:Builder = k=>{
  ground(k,1,0xdac192,'plaster');
  for(const s of sides) {
    for(const j of sides) {
      k.beam(3.35*s,.21,-2.35+3.46*j,2.64*s,6.26,-2.35+2.57*j,.49,teak,'wood');
      k.box(2.64*s,7.71,-2.35+2.57*j,.33,3.62,.33,oak,'wood');
      k.box(3.31*s,.46,-2.35+3.4*j,.78,.62,.78,curb,'stone');
    }
    k.beam(s*3.21,1,-5.63,s*2.71,5.41,.2,.24,teak,'wood');
    k.beam(s*3.21,1,1.01,s*2.71,5.41,-5.13,.24,teak,'wood');
    fence(k,s*3.68,5.97,-2.35,7.29,1.4,teak,pi/2,true);
    fence(k,s*2.54,5.97,1.17,2.49,1.4,teak,0,true);
    blades(k,s*6.16,.16,-6.44);
  }
  decking(k,0,5.97,-2.35,7.73,7.44);
  flight(k,0,.16,1.37,2.6,8.36,5.81,24,0,oak,true);
  fence(k,0,5.97,-5.91,7.48,1.41,teak,0,true);
  seat(k,0,5.97,-4.25,3,0);
  k.roof(0,9.51,-2.35,8.14,2.67,8.14,oak,'wood');
  k.box(0,9.33,-2.35,8.13,.37,8.13,teak,'wood');
  ring(k,2.53,4.61,1.07,1.03,.31,cream);
  if(k.near) {
    for(const s of sides) k.box(2.53+s*.84,4.61,1.07,.33,.41,.35,red);
    flag(k,0,12.21,-2.35,2.31,red);
    k.box(0,9.08,-2.35,1.33,.16,.59,lamp,'lit');
  }
};

export const gazebo:Builder = k=>{
  // Octagonal outline of the waterfront atlas, patinated double-eaved cap.
  k.drum(0,.35,0,17.6,.7,0xb5ab96,'stone',17.6,8);
  k.drum(0,.89,0,16.3,.39,cream,'stone',16.3,8);
  k.drum(0,1.08,0,15.77,.16,0xc0ad8e,'pave',15.77,8);
  each(8,(i)=>{
    const a=pi*i/4;
    k.at(0,0,0,a,()=>{
      k.drum(0,4.24,6.45,.49,6.18,cream,'stone',.38,8);
      if(k.near) for(const h of [1.71,6.97]) k.box(0,h,6.45,.82,.96,.81,white,'stone');
      if(i!==0&&i!==7) k.at(0,0,0,pi/8,()=>{
        fence(k,0,1.13,5.95,4.91,1.36,sea,0,false,.51);
        k.box(0,7,5.95,5.14,.33,.31,sea,'metal');
        if(k.near) for(const s of sides) k.beam(2.42*s,5.71,5.95,1.29*s,7.01,5.95,.16,sea,'metal');
      });
    });
    const radii=[[8.47,7.21],[6.58,7.81],[3.57,9.81],[2.46,10.22],[.46,12.83]];
    for(let j=1;j<radii.length;++j) {
      function p(q:number,t:number):Point {
        return [radii[q][0]*Math.sin(t),radii[q][1],radii[q][0]*Math.cos(t)];
      }
      const b=a+pi/4;
      const roof=[p(j-1,a),p(j-1,b),p(j,b),p(j,a)];
      k.face(roof,i%2?0x408677:0x39826f,'tile');
      k.face(roof.reverse(),0x42675b,'wood');
      if(k.near) k.beam(...p(j-1,a),...p(j,a),.17,0x285f58,'metal');
    }
  });
  k.drum(0,13.43,0,1.16,1.61,brass,'metal',.1,8);
  k.drum(0,7.37,0,1.21,.93,lamp,'lit',1.31,8);
  k.box(0,8.94,0,.1,3.16,.11,iron);
  if(k.near) for(const s of sides) seat(k,4.67*s,1.16,-.58,3.74,-s*pi/2);
};

export const shack:Builder = outer=>{
  ground(outer,1,0xbaaa92,'pave');
  const k=scaledPart(outer,.55);
  decking(k,0,.55,-1.82,13.24,9.41);
  k.box(0,3.56,-5.78,11.8,6.12,.29,teak,'wood');
  for(const s of sides) {
    k.box(s*5.77,3.42,-3.15,.28,5.91,5.58,oak,'wood');
    k.box(s*5.81,3.04,1.81,.39,5.17,.39,teak,'wood');
    k.box(0,6.86,-2.14+s*2.35,13.61,.39,5.43,blue,'metal',0,.36*s);
    const x=s*5.77;
    const gable:Point[]=[[x,5.83,-6.76],[x,7.77,-2.14],[x,5.83,2.48]];
    k.face(s>0?gable:gable.reverse(),teak,'wood');
    k.face(gable.reverse(),oak,'wood');
    if(k.near) {
      k.box(x,5.95,-2.13,.37,.31,9.21,teak,'wood');
      for(const j of sides) k.beam(x,5.86,-2.14+j*4.77,x,7.71,-2.14,.28,oak,'wood');
    }
    k.at(s*5.91,0,-3.05,s*pi/2,()=>k.win(0,3.64,0,3.43,2.19,cream,ink,3));
    k.box(s*4.25,.78,4.21,3.42,1.22,2.65,s>0?oak:sea,'wood');
    k.box(s*4.25,1.41,4.21,3.09,.08,2.31,ink);
    each(4,(_,t)=>k.ball(s*4.24+(t-.5)*2.21,1.62,4.21,.62,.47,1.35,t<.5?0x8caaae:0xc98668,'plain'));
  }
  k.box(0,1.39,1.06,11.62,1.68,1.62,0x629a8e,'wood');
  k.box(0,2.33,1.09,12.37,.23,1.94,oak,'wood');
  k.box(0,7.88,-2.14,13.74,.35,.36,blue,'metal');
  k.box(0,5.89,-.62,11.71,.42,.55,teak,'wood');
  k.box(0,5.57,-.62,9,.16,.29,lamp,'lit');
  each(11,(i,t)=>{
    const x=(t-.5)*12, c=i%2?cream:blue;
    k.box(x,5.23,1.81,1.193,.16,5.13,c,'plain',0,.29);
    k.box(x,4.23,4.24,1.193,.57,.17,c);
  });
  if(k.near) {
    for(const y of [2.4,3.82]) {
      k.box(0,y,-5.08,10,.16,1.1,oak,'wood');
      each(7,(i,t)=>k.drum((t-.5)*8,y+.41,-5.14,.41,.69,[sea,cream,red][i%3],'plaster',.34,8));
    }
    for(const x of [-4.25,3,4.4]) k.drum(x,2.84,1.19,.86,.81,cream,'metal',1.02,10);
    k.box(0,3.51,-5.98,5.59,2.12,.13,sea,'wood');
    k.ball(0,3.57,-6.11,3.67,1.27,.45,white,'plain');
    pot(k,8.17,.16,-2.6);
  }
};
