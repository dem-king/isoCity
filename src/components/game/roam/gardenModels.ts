import { scaledPart } from './modelScale';
import { Vector3 } from 'three';
import type { Builder } from './realisticAssets/geometry';
import type { Point, Sculpt } from './realisticAssets/kit';

const walls = {
  fence_iron: '锻铁栅栏', fence_picket: '白木围栏', fence_rail: '牧场围栏', fence_bamboo: '竹篱',
  hedge_wall: '绿篱墙', wall_brick: '砖墙', wall_stone: '石墙', wall_plaster: '粉墙',
  fence_chainlink: '铁丝网', fence_glass: '玻璃围挡', hoarding_construction: '施工围挡', balustrade_stone: '石栏杆',
};

function fence(type: string): Builder {
  return k => {
    const iron = 0x304049, chalk = 0xe7d9bb;
    const timber = type === 'fence_rail' || type === 'fence_picket' || type === 'fence_bamboo';
    const color = type === 'fence_picket' ? 0xf3eddd : type === 'fence_bamboo' ? 0xc3ac6c :
      timber ? 0x94613d : type === 'balustrade_stone' ? chalk : iron;
    if (type === 'hedge_wall') {
      k.box(0, 1.4, 0, 20, 2.8, 1.7, 0x477145, 'leaf');
      if (k.near) for (let x = -9; x <= 9; x += 2) k.ball(x, 2.55, 0, 2, 1.3, 1.92, 0x679645, 'leaf');
      return;
    }
    if (type.startsWith('wall_')) {
      const brick = type === 'wall_brick', stone = type === 'wall_stone';
      k.box(0, .9, 0, 20, 1.8, stone ? .4 : .24, brick ? 0xb57055 : stone ? 0x9c9486 : 0xe5d6be, brick ? 'brick' : stone ? 'stone' : 'plaster');
      k.box(0, 1.845, 0, 20, .09, stone ? .5 : .34, stone ? chalk : 0x504b4b, 'stone');
      if (k.near) for (const x of [-9.68, -4.84, 0, 4.84, 9.68]) {
        k.box(x, .965, 0, .48, 1.93, .49, stone ? 0x958779 : chalk, 'stone');
        k.box(x, 1.99, 0, .59, .12, .59, 0x544e49, 'stone');
      }
      return;
    }
    // Keep the 20 m centreline continuous while sizing each bay independently.
    const tall = type === 'hoarding_construction' || type === 'fence_chainlink';
    const h = tall ? 2.4 : type === 'fence_iron' ? 1.65 : type === 'fence_bamboo' ? 1.8 : 1.15;
    const masonry = type === 'balustrade_stone';
    const post = masonry ? .22 : timber ? .12 : .08;
    const skin = timber ? 'wood' : masonry ? 'stone' : 'metal';
    for (let i=0;i<=8;i++) k.box((i-4)*(20-post)/8,h/2,0,post,h,post,color,skin);
    for (const y of [.15,h-.08]) k.box(0,y,0,20,masonry ? .14:.082,post*.94,color,skin);
    if (type === 'hoarding_construction') {
      k.box(0,h/2,0,20,h,.052,0x45768f,'metal');
      if (k.near) for (let x=-9;x<10;x+=2) k.box(x,.45,0,.67,.34,.063,0xf1b140,'plain',0,0,.3);
    } else if (type === 'fence_glass') {
      for (let i=-4;i<4;i++) k.box((i+.5)*2.49,h/2,0,2.42,h-.21,.025,0x95c6c7,'glass');
    } else if (type === 'fence_rail') {
      for (let i=-4;i<4;i++) k.beam(i*2.49,.15,0,(i+1)*2.49,h-.08,0,.09,color,'wood');
    } else if (type === 'fence_chainlink') {
      for(let x=-9.89;x<7.88;x+=k.near ? .36:1.2) for(const sign of [-1,1])
        k.beam(x+(sign<0?2:0),.15,0,x+(sign>0?2:0),h-.08,0,.021,0x969da0,'metal');
    } else {
      const n=k.near ? (masonry ? 64 : timber ? 104 : 96) : 32;
      for(let i=0;i<n;i++) {
        const x=(i+.5)*19.84/n-9.92;
        if(masonry) k.drum(x,.61,0,.19,.88,chalk,'stone',.11,6);
        else if(type==='fence_bamboo') k.drum(x,.9,0,.143,1.73+.09*Math.cos(i),color,'wood',.12,6);
        else {
          k.box(x,h/2,0,timber ? .145:.035,h-.12,.046,color,skin);
          if(k.near) k.roof(x,h-.06,0,timber ? .145:.07,.094,.046,color,'plain',0,Math.PI/2);
        }
      }
    }
  };
}

const tau = Math.PI * 2;
const shades = [0x305534, 0x417136, 0x578535, 0x67963d, 0x78a746];
const pink = 0xff6786, rose = 0xeb324d, gold = 0xffc42e, ivory = 0xfff9df, violet = 0x9950de;

// Physical dimensions in metres. A planting is one object, even on a 20 m lot.
const hedge = { w: 3.6, h: 1.36, d: 1.18 };
const ballDiameter = 1.25, spiralHeight = 2.4, elephantHeight = 3, potHeight = 1.1;
const plots = {
  flower_bed: { w: 4.2, d: 2.6, base: .12, h: .64 },
  flower_border: { w: 4.8, d: 3.1, base: .08, h: 1.18 },
  flower_meadow: { w: 5.4, d: 4.6, base: .05, h: .84 },
  flower_groundcover: { w: 5.4, d: 4.6, base: .05, h: .25 },
  flower_stepping_stones: { w: 4.8, d: 19.2, base: .05, h: .29 },
};
type Plot = keyof typeof plots;

// Keep every tread in the same position, including in the regional batches.
const treads = Array.from({ length: 31 }, (_, i) => ({
  x: .74 * Math.sin((i - 15) * Math.PI / 15),
  z: (i - 15) * .615,
  diameter: .55 + .032 * Math.sin(i * 21),
}));
const treadHeight = .085, sandstone = 0xc3aa82;

// A closed ring of points at each step. The foliage shader adds fine leaf grain
// while the curved surface carries the larger changes in light and silhouette.
function clipped(k: Sculpt, steps: number, sides: number, point: (t: number, angle: number) => Point, density = 5) {
  let prev: Point[] = [];
  const u = new Vector3(), v = new Vector3(), normal = new Vector3(), p = new Vector3(), origin = new Vector3();
  let seed = 193;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let j = 0; j <= steps; j++) {
    const ring = Array.from({ length: sides }, (_, i) => point(j / steps, tau * i / sides));
    for (let i = 0; i < prev.length; i++) {
      const next = (i + 1) % sides;
      const light = Math.min(1, (ring[i][1] + prev[i][1]) / 14);
      const n = Math.round(1 + light * 2 + .31 * Math.sin(i * 83 + j * 7));
      const quad = [prev[i], ring[i], ring[next], prev[next]];
      k.face(quad, shades[n], 'leaf');
      if (!k.near) continue;
      // Scatter small leaf tips in the tangent frame of each triangle, including
      // along the silhouette. Use surface area so the poles never form tufts.
      for (let side = 0; side < 2; side++) {
        origin.fromArray(quad[side * 2]);
        u.fromArray(quad[side ? 3 : 1]).sub(origin);
        v.fromArray(quad[side ? 0 : 2]).sub(origin);
        const area = normal.crossVectors(u, v).length() / 2;
        if (area < 1e-6) continue;
        const count = Math.floor(density * area + rand());
        normal.normalize();
        for (let m = 0; m < count; m++) {
          const a = Math.sqrt(rand()), b = rand();
          p.copy(origin).addScaledVector(u, a*b).addScaledVector(v, a*(1-b));
          const size = .14 + .14*rand();
          const leaf = (x: number, y: number, z: number): Point => {
            const tip = p.clone().addScaledVector(u,x*size/u.length()).addScaledVector(v,y*size/v.length())
              .addScaledVector(normal,z*size);
            return [tip.x, Math.max(0,tip.y), tip.z];
          };
          k.face([leaf(-.27,.39,-.06),leaf(-.21,-.37,.13),leaf(.72,rand()-.5,.49)],
            shades[Math.min(4,n + (rand() > .38 ? 1 : -1))], 'leaf');
        }
      }
    }
    prev = ring;
  }
}

function shrub(k: Sculpt, x: number, y: number, z: number, w: number, h: number, d: number, squared = false, density = 5) {
  const shape = (v: number) => squared ? Math.sign(v) * Math.pow(Math.abs(v), .19) : v;
  clipped(k, k.near ? 10 : 6, k.near ? 16 : 8, (t, a) => {
    const b = (t - .5) * Math.PI;
    const r = shape(Math.cos(b)) * (.5 + .008 * Math.cos(5 * a + t * 26));
    return [x + w * r * shape(Math.cos(a)), y + h * shape(Math.sin(b)) / 2, z + d * r * shape(Math.sin(a))];
  }, density);
}

function spiral(k: Sculpt) {
  // The clipped helix overlaps the tapered core, with a shallower pitch at the tip.
  k.drum(0, 3.56, 0, 4.12, 7.12, 0x3e712d, 'leaf', .46);
  k.drum(0, .44, 0, 4.83, .88, 0x436d24, 'leaf', 5.37, 18);
  clipped(k, k.near ? 84 : 30, k.near ? 10 : 6, (t, a) => {
    const angle = 4.46 - tau * 3.85 * t;
    const r = (1 - t) * 1.83 + (.35 + .95 * (1 - t)) * Math.cos(a);
    const y = 1.21 + 6.46 * (1 - (1 - t) ** 1.21) + (1.21 - .67 * t) * Math.sin(a);
    return [r * Math.cos(angle), y, r * Math.sin(angle)];
  }, 4);
  k.ball(-.46, 1.21, -1.77, 2.66, 2.43, 2.66, 0x578535);
  k.ball(0, 7.7, 0, .74, 1.1, .74, 0x78a746);
}

function elephant(k: Sculpt) {
  shrub(k, -1.32, 4.35, 0, 7.73, 5.57, 5.07);
  shrub(k, 2.42, 5.11, 0, 4.4, 4.56, 4.15);
  for (const sign of [-1, 1]) {
    k.ball(1.48, 5.15, sign * 2.07, 3.45, 4.23, 1.64, 0x83a948);
    k.ball(1.62, 5.08, sign * 2.57, 2.84, 3.46, .84, 0x41652b);
    k.ball(3.76, 5.46, sign * 1.53, .42, .42, .39, 0x172214, 'plain');
    if (k.near) k.ball(3.89, 5.54, sign * 1.65, .12, .12, .12, ivory, 'plain');
    for (const x of [-3.34, .77]) {
      k.drum(x, 1.77, sign * 1.34, 1.39, 3.54, 0x588832, 'leaf', 1.85, 9);
      k.drum(x, .18, sign * 1.34, 1.61, .36, 0x517f32, 'leaf', 1.39, 9);
    }
    k.beam(3.52, 4.25, sign, 4.89, 3.28, sign * 1.18, .24, 0xffe6a8);
    k.beam(4.84, 3.3, sign * 1.18, 5.44, 3.43, sign * 1.16, .15, ivory);
  }
  // Sweep a narrowing trunk along a half circle, turning the tip upward.
  clipped(k, k.near ? 18 : 9, k.near ? 10 : 6, (t, a) => {
    const angle = Math.PI * (1.02 * t - .09);
    const r = (1.05 - .61 * t) * Math.cos(a);
    return [5.26 - (1.62 + r) * Math.cos(angle), 4.72 - (2.65 + r) * Math.sin(angle) - 1.23 * t, (.93 - .52 * t) * Math.sin(a)];
  }, 3);
  k.ball(6.88, 2.95, 0, 1.08, .85, .96, 0x608d34);
  k.beam(-4.83, 4.9, 0, -5.57, 2.23, .42, .26, 0x507e30, 'leaf');
  k.ball(-5.57, 2.17, .42, .52, .87, .48, 0x3c6729);
}

// Folded leaves and petal fans use a few triangles each. Vary their size,
// phase and inclination within each clump to avoid regular rows of dots.
function sprig(k: Sculpt, x: number, y: number, z: number, s: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + x * 3 + z;
    const c = Math.cos(a), b = Math.sin(a), r = s * (.71 + .24 * Math.sin(a * 3));
    const h = s * (.51 + .37 * Math.cos(a * 4));
    const tip: Point = [x + c * r, y + h, z + b * r];
    const u = x + c * r * .42, v = z + b * r * .42;
    const l: Point = [u - b * s * .16, y + h * .69, v + c * s * .16];
    const m: Point = [u + b * s * .16, y + h * .69, v - c * s * .16];
    k.face([[x, y, z], l, tip, m], shades[1 + i % 4], 'leaf');
  }
}

function bloom(k: Sculpt, x: number, y: number, z: number, r: number, color: number, base: number) {
  // A tapered three-sided stem reaches the centre of every flower, including
  // those seen edge-on above the foliage from a pedestrian camera.
  const a: Point = [x - .09*r,base,z - .05*r];
  const b: Point = [x + .09*r,base,z - .05*r];
  const c: Point = [x,base,z + .11*r];
  const tip: Point = [x,y,z];
  for (const edge of [[a,b], [b,c], [c,a]]) k.face([edge[0],tip,edge[1]],0x557d30,'leaf');
  if (!k.near) {
    k.face([[x-r,y,z], [x,y+r*.45,z+r], [x+r,y,z], [x,y+r*.45,z-r]], color);
    return;
  }
  for (let i = 0; i < 5; i++) {
    const a = i * tau / 5 + x * 4, u = Math.cos(a) * r, v = Math.sin(a) * r;
    const h = y + r * (.36 + .23 * Math.sin(z + a));
    k.face([[x,y,z], [x + u*.72 - v*.48,h,z + v*.72 + u*.48],
      [x + u,h+r*.08,z + v], [x + u*.72 + v*.48,h,z + v*.72 - u*.48]], color);
  }
  const d = .31 * r;
  k.face([[x-d,y+d*.35,z], [x,y+d*.55,z+d], [x+d,y+d*.35,z], [x,y+d*.55,z-d]], color === gold ? 0xb45820 : gold);
}

function clump(k: Sculpt, x: number, y: number, z: number, r: number, color: number, count = 8) {
  k.ball(x, y + r*.37, z, 2*r, .87*r, 2*r, 0x477529);
  sprig(k, x, y + r*.22, z, r * 1.19, k.near ? 11 : 4);
  const flowers = k.near ? count : 4;
  for (let i = 0; i < flowers; i++) {
    const a = i * 2.4 + x * 2, d = Math.sqrt(i / flowers);
    bloom(k, x + Math.cos(a)*r*d*.82, y + r*(.92 - d*d*.32), z + Math.sin(a)*r*d*.82,
      r * (.19 + .038*Math.sin(53*a)), color, y + r*.29);
  }
}

function flowerPot(k: Sculpt) {
  const clay = 0xc36a43;
  k.drum(0, 1.1, 0, 2.29, 2.2, clay, 'plaster', 3.33, 22);
  for (const [y,d,h] of [[.13,2.46,.21], [.44,2.61,.09], [1.71,3.22,.13], [2.09,3.62,.36]]) {
    k.drum(0,y,0,d,h,0xe68c59,'plaster',d+.04,22);
  }
  k.drum(0,2.28,0,3.16,.06,0x56351c);
  k.ball(0,2.39,0,3.65,.72,3.65,0x40662e);
  if (k.near) for (let i = 0; i < 40; i++) {
    const a = tau*i/40, h = 1.35+.19*Math.cos(a*8), r = 1.14+h*.24;
    k.ball(Math.sin(a)*r,h,Math.cos(a)*r,.23,.22,.23,0xe38b55,'plain');
  }
  clump(k, 0, 2.68, -.15, 1.1, rose);
  for (let i = 0; i < 6; i++) {
    const a = i*tau/6, x = Math.cos(a), z = Math.sin(a);
    clump(k, x*1.14, 2.34+.16*Math.sin(i*15), z*1.14, .82, [pink,ivory,violet][i%3], 6);
    if (!k.near || i % 2) continue;
    for (let j = 0; j < 8; j++) {
      const b = a + .09*Math.sin(j*23);
      k.ball(1.83*Math.cos(b), 2.42-j*.19, 1.83*Math.sin(b), .31,.41,.38, shades[1+j%4]);
    }
  }
}

function bed(k: Sculpt, type: 'flower_bed' | 'flower_border') {
  const { w, d, base, h } = plots[type];
  const border = type === 'flower_border';
  k.box(0,base/2,0,w,base,d,0x567629,'grass');
  if (!border) {
    for (const side of [-1,1]) {
      k.box(0,.08,side*d/2,w+.08,.16,.08,0x94613a,'wood');
      k.box(side*w/2,.08,0,.08,.16,d,0x94613a,'wood');
    }
  }
  const colors = border ? [gold, violet, ivory, gold, pink] : [rose, pink, gold, ivory, rose];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) {
    const x = (j-2) * w/5 + Math.sin(i*41+j)*.055, z = (i-1)*d/3 + Math.cos(j*11+i)*.06;
    clump(k, x,base-.01,z,Math.min(w/10,d/6),colors[(i+j*3)%5], 7);
  }
  if (border) for (let i = 0; i < 5; i++) {
    const x = (i-2)*.57, y = h-.17+.14*Math.cos(3*i), z = Math.sin(4*i)*.42;
    k.beam(x,base,z,x,y,z,.012,0x466628);
    for (let j = 0; j < 5; j += k.near ? 1 : 4) {
      const r = .136 - j*.018;
      k.ball(x,y-.308+j*.077,z,r,r,r, i%2 ? pink : violet,'plain');
    }
  }
}

function meadow(k: Sculpt, type: 'flower_meadow' | 'flower_groundcover' | 'flower_stepping_stones') {
  const { w, d, base, h } = plots[type];
  const stones = type === 'flower_stepping_stones', tall = type === 'flower_meadow';
  k.box(0,base/2,0,w,base,d,stones ? 0x647835 : 0x547b2c,'grass');
  if (stones) for (const { x, z, diameter } of treads) {
    k.drum(x,treadHeight/2,z,diameter,treadHeight,sandstone,'plaster',diameter-.016,k.near ? 7 : 5);
  }
  const colors = stones ? [0xac7ad6, violet, 0xe7b3ff] : [gold,0x8e9df7,ivory,rose,0xeca842];
  const count = k.near ? (tall ? 82 : stones ? 80 : 104) : 51;
  for (let i = 0; i < count; i++) {
    const margin = tall ? .4 : .22;
    const x = (w-2*margin) * ((i*.754877666 + .5) % 1 - .5);
    const z = (d-2*margin) * ((i*.569840291 + .5) % 1 - .5);
    if (stones && treads.some(p => Math.hypot(x-p.x,z-p.z) < .57)) continue;
    const y = base + (h-base-.027)*(.69+.31*Math.sin(i*42));
    const color = colors[i % colors.length];
    const r = tall ? .067 : stones ? .053 : .036;
    sprig(k,x,base-.005,z,tall ? .43 : .22,k.near ? (tall ? 10 : 6) : 2);
    if (tall || stones || i%4) bloom(k,x,y,z,r,color,base-.005);
  }
}

const planting: Record<string, [string, Builder]> = {
  hedge_block: ['方形绿篱', k => shrub(scaledPart(k,.25),0,hedge.h*2,0,hedge.w*4,hedge.h*4,hedge.d*4,true,5)],
  topiary_ball: ['球形树', k => shrub(scaledPart(k,ballDiameter/6),0,3,0,6,6,6,false,14)],
  topiary_spiral: ['螺旋树', k => spiral(scaledPart(k,spiralHeight/8.2))],
  topiary_elephant: ['象形绿雕', k => elephant(scaledPart(k,elephantHeight/7.4))],
  flower_bed: ['花坛', k => bed(k,'flower_bed')],
  flower_border: ['花境', k => bed(k,'flower_border')],
  flower_pot: ['陶盆花', k => flowerPot(scaledPart(k,potHeight/4.06))],
  flower_meadow: ['野花草甸', k => meadow(k,'flower_meadow')],
  flower_groundcover: ['地被花卉', k => meadow(k,'flower_groundcover')],
  flower_stepping_stones: ['汀步花径', k => meadow(k,'flower_stepping_stones')],
};
export const designs = [
  ...Object.entries(planting).map(([type, [label, draw]]) => ({ type, label, draw })),
  ...Object.entries(walls).map(([type, label]) => ({ type, label, draw: fence(type) })),
].map(d => ({ ...d, size: 1, id: 'garden:' + d.type }));

type GardenPart = (shape: 'crown' | 'box' | 'drum', x: number, y: number, z: number,
  w: number, h: number, d: number, color: number) => void;

/** Distant silhouettes use the same metre dimensions and ground datum as the detailed models. */
export function gardenOverview(type: string, part: GardenPart) {
  // The regional unit icosahedron has extrema at ±0.425325, inside its bounding sphere.
  const span = .850650808;
  const crown = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) =>
    part('crown', x, y + (h - h/span)/2, z, w/span, h/span, d/span, color);
  if (type === 'hedge_block') {
    part('box', 0, 0, 0, hedge.w, hedge.h, hedge.d, 0x588443);
  } else if (type === 'topiary_ball') {
    crown(0,0,0,ballDiameter,ballDiameter,ballDiameter,0x67933b);
  } else if (type === 'topiary_spiral') {
    for (let i=0; i<5; i++) {
      const w = spiralHeight * (.7 - .134*i);
      crown(.048*Math.sin(i*3),spiralHeight*.2*i,0,w,spiralHeight*(.34-.035*i),w,0x568534);
    }
  } else if (type === 'topiary_elephant') {
    const s = elephantHeight / 7.4;
    for (const x of [-3.34,.77]) for (const z of [-1.34,1.34]) {
      part('drum',x*s,0,z*s,1.62*s,3.54*s,1.62*s,0x527a35);
    }
    crown(-1.32*s,1.56*s,0,7.73*s,5.57*s,5.07*s,0x58863c);
    crown(2.42*s,2.84*s,0,4.4*s,4.56*s,4.15*s,0x709a46);
    for (const sign of [-1,1]) crown(1.48*s,3*s,sign*2.16*s,3.45*s,4.23*s,2.86*s,0x70943a);
    crown(-5.3*s,1.98*s,.4*s,.97*s,2.96*s,.5*s,0x507e30);
    crown(3.92*s,.75*s,0,1.52*s,4.15*s,1.55*s,0x568437);
    crown(5.38*s,.54*s,0,3.45*s,1.35*s,1.28*s,0x629443);
    crown(6.78*s,1.35*s,0,1.08*s,1.94*s,1.03*s,0x629443);
  } else if (type === 'flower_pot') {
    const s = potHeight;
    part('drum',0,0,0,.81*s,.56*s,.81*s,0xc96a41);
    crown(0,.52*s,0,.97*s,.38*s,.97*s,0x597c2d);
    for (let i=0; i<3; i++) crown(.27*s*Math.cos(i*2.1),.78*s,.27*s*Math.sin(i*2.1),.33*s,.22*s,.33*s,
      [pink,ivory,violet][i]);
  } else if (Object.hasOwn(plots,type)) {
    const { w, d, h, base } = plots[type as Plot];
    const stones = type === 'flower_stepping_stones';
    part('box',0,0,0,w,base,d,0x547b2c);
    const colors = stones ? [0xc59aea,0xa983dd] : [0xdc5368,0xffdb61,0xf3ebd0,0xab93e5];
    for (let i=0; i<8; i++) {
      const u = stones ? (i%2 ? .34 : -.34) : (i%4-1.5)*.216+.04*Math.sin(i);
      const v = stones ? (Math.floor(i/2)-1.5)*.245 : (i<4 ? -.206 : .206)+.076*Math.cos(i);
      crown(w*u,base,d*v,w*.22,h-base,d*(stones ? .19 : .32),colors[(i+(i>>2))%colors.length]);
    }
    if (stones) for (const { x, z, diameter } of treads) {
      part('box',x,0,z,diameter,treadHeight,diameter,sandstone);
    }
  }
}

