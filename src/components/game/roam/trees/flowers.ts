import { type TreeBuilder, type Point, radial, TAU } from './builder';

// Two crossed, tapered slivers keep the pedicel connected to its blossom
// even when viewed edge-on. The same geometry supports distant boughs.
export function sprig(b: TreeBuilder, [x,y,z]: Point, end: Point, radius: number, wood: number) {
  const a = Math.atan2(end[2]-z, end[0]-x), c = Math.cos(a), s = Math.sin(a);
  const tilt = Math.atan2(end[1]-y, Math.hypot(end[0]-x,end[2]-z));
  const d = radius*Math.sin(tilt), h = radius*Math.cos(tilt);
  const p = b.vertex(end,1,.5,.5,wood,true);
  for (const sign of [-1,1]) {
    b.vertex([x-s*sign*radius,y,z+c*sign*radius],.84,.5,.5,wood,true);
    b.vertex([x-c*d*sign,y+h*sign,z-s*d*sign],.81,.5,.5,wood,true);
  }
  b.tri(p,p+1,p+3);
  b.tri(p,p+2,p+4);
}

// Tilt the plane of the blossom outwards. A high cup on the upright
// magnolias, four flat bracts on dogwood and a yellow throat on plumeria.
export function flower(b: TreeBuilder, [x,y,z]: Point, a: number, size: number, type: string) {
  const dogwood = type === 'tree_dogwood', magnolia = type === 'tree_magnolia';
  if (!b.close) {
    // At a distance each cutout represents the group at a branch tip.
    b.spray([x,y,z],a,-.74,size*2.7,size*2.4,1.38,magnolia ? 0xfff3ec : 0xffffe8);
    return;
  }
  const count = dogwood ? 4 : magnolia ? 6 : 5;
  const c = Math.cos(a), s = Math.sin(a);
  const tilt = magnolia ? .67 : 1.03, h = Math.sin(tilt), v = Math.cos(tilt);
  const cup = magnolia ? .74 : .27;
  function point(u: number, w: number, rise: number, color: number) {
    const d = (w*v + rise*h) * size;
    return b.vertex([x+d*c-size*u*s, y+size*(rise*v-w*h), z+d*s+size*u*c],1,.5,.5,color);
  }
  const heart = point(0,0,0, magnolia ? 0xffdb9c : dogwood ? 0xc3bb5a : 0xf6a206);
  for (let i=0; i<count; i++) {
    const angle = TAU*i/count + a;
    const r = magnolia ? .83 : 1;
    const u = Math.cos(angle)*r, w = Math.sin(angle)*r;
    const wide = dogwood ? .47 : .32;
    const p = point(.57*u-w*wide,.57*w+u*wide,cup*.49,0xffeee0);
    point(u,w,cup,0xffffff);
    point(.57*u+w*wide,.57*w-u*wide,cup*.56,0xfffdf4);
    b.tri(heart,p+1,p);
    b.tri(heart,p+2,p+1);
  }
}

export function frangipani(b: TreeBuilder) {
  const wood = 0x846143;
  const kink: Point = [-.096,.195,.015], fork: Point = [.052,.37,-.048];
  b.limb([0,-.015,0],kink,.032,.022,b.close ? 7 : 4,wood);
  b.limb(kink,fork,.024,.016,b.close ? 7 : 4,wood);
  if (b.close) for (let i=0; i<5; i++) b.limb([-.029,.05,.004],radial(i*1.27,.071,-.014),.019,.008,4,wood);
  // Thick crooked branches with terminal whorls of broad, glossy leaves.
  for (let i=0; i<6; i++) {
    const a = i*2.4, r = i === 5 ? .046 : .345 - i*.024;
    const end = radial(a,r,.476+.077*i);
    if (b.close) {
      const knee = radial(a-.33,r*.71,end[1]-.096);
      b.limb(i===1 ? kink : fork,knee,.012,.008,5,wood);
      b.limb(knee,end,.009,.006,4,wood);
      b.spray(end,a,.16,.155,.18,1.1);
      for (const sign of [-1,1]) {
        const tip = radial(a+sign*.26,r+.076,end[1]+.077+.029*sign);
        b.limb(end,tip,.004,.002,3,wood);
        b.spray(tip,a,.24,.14,.132,1.13);
        b.spray(tip,a+1.6,1.33,.124,.119,1.06);
        const bunch = radial(a,.042,tip[1]+.048);
        b.spray([tip[0]+bunch[0],bunch[1],tip[2]+bunch[2]],a,-.95,.043,.039,2,0xffe7a2);
        for (let j=0; j<5; j++) {
          const angle = a+j*2.4, length = .068+.012*Math.sin(j*4);
          const rise = -.038+.014*j;
          const c = Math.cos(angle), s = Math.sin(angle);
          const leaf = (t: number, side: number, lift: number, hex: number) => b.vertex([
            tip[0]+c*t*length-s*side, tip[1]+rise*t+lift, tip[2]+s*t*length+c*side
          ],1,.5,.5,hex);
          const p = leaf(0,0,0,0x53752e);
          leaf(.57,-.012,.011,j%2 ? 0x3e7137 : 0x577c39);
          leaf(1,0,0,0x96a657);
          leaf(.57,.012,.011,0x385d35);
          leaf(.57,0,.014,0xa7b154);
          for (let k=0; k<4; k++) b.tri(p+4,p+k,p+(k+1)%4);
        }
        for (let j=0; j<2; j++) {
          const offset = radial(a+j*1.2,.029,.037+j*.013);
          const heart: Point = [tip[0]+offset[0],tip[1]+offset[1],tip[2]+offset[2]];
          sprig(b,tip,heart,.0018,0x648331);
          flower(b,heart,a+j,.01,'tree_frangipani');
        }
      }
    } else {
      b.limb(i===1 ? kink : fork,end,.013,.004,3,wood);
      b.spray(end,a,.04,.203,.225,1.1);
      b.spray(end,a+1.6,.59,.185,.218,1.06);
      b.spray([end[0],end[1]+.085,end[2]],a,-.87,.036,.031,1.68,0xffd871);
    }
  }
}

export function pendants(b: TreeBuilder) {
  const wood = 0x805b43;
  const fork: Point = [0,.5,0];
  if (b.close) {
    for (let strand=0; strand<3; strand++) {
      const at = (i: number) => radial(i*.71+strand*TAU/3,.012-.00082*i,i*.057-.01);
      for (let i=0; i<9; i++) b.limb(at(i),at(i+1),.011,.01,3,strand===1 ? 0x604236 : wood);
    }
  } else b.limb([0,-.01,0],fork,.022,.015,4,wood);

  for (let i=0; i<7; i++) {
    const a = i*2.4, y = .735+.056*Math.cos(i*5);
    const end = radial(a,.313,y);
    if (b.close) b.limb(fork,end,.008,.003,3,wood);
    else sprig(b,fork,end,.009,wood);
    b.spray(end,a,.32,b.close ? .187 : .245,.219,1.1);
    b.spray(end,a+1.34,.73,b.close ? .162 : .229,.188);
    if (b.close) for (let k=0; k<5; k++) {
      const p = radial(a+.32*k,.24,y+.095*Math.sin(k*2));
      b.spray(p,a+k*1.9,.26+.36*k,.148,.154,1+k*.039);
    }
    // Pendant racemes, darkest at their base, narrowing to pale lavender.
    if (!b.close) {
      for (let j=-1; j<=1; j++) {
        const dir = a+j*.26;
        b.spray(radial(dir,.394,y-.096),dir,-1.47,.056,.075,2.15,0xc389ff);
      }
      continue;
    }
    for (const sign of [-1,1]) {
      const arm = radial(a+sign*.21,.365,y-.048);
      b.limb(end,arm,.003,.0015,3,wood);
      for (let j=0; j<4; j++) {
        const dir = a+sign*(.056+j*.096), r = .385+.024*Math.cos(i+j*3);
        const h = .101+.029*Math.sin(j*2+i*4), w = .012+.0024*Math.cos(i+j);
        const [x,top,z] = radial(dir,r,y-.039+.024*Math.cos(j*2));
        sprig(b,arm,[x,top,z],.0013,wood);
        for (let k=0; k<3; k++) {
          const t = dir + k*Math.PI/3, dx = w*Math.cos(t), dz = w*Math.sin(t);
          const p = b.vertex([x-dx,top,z-dz],1.53,0,0,0x9d58cd);
          b.vertex([x+dx,top,z+dz],1.7,1,0,0xab62df);
          b.vertex([x+.25*dx,top-h,z+.25*dz],2,1,1,0xe3bffe);
          b.vertex([x-.25*dx,top-h,z-.25*dz],2,0,1,0xd2a5fb);
          b.tri(p,p+1,p+2);
          b.tri(p,p+2,p+3);
        }
      }
    }
  }
  for (let j=0; j<3; j++) b.spray([0,.854,0],j*2.4,.56,.27,.25,1.21);
}
