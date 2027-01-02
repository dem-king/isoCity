import type { Kit, Point, Sculpt, Skin } from './kit';

const ink = 0x242c33, brass = 0xba8945, silver = 0x8c999d, ivory = 0xffedc4, walnut = 0x714132;
const sides = [-1, 1], right = Math.PI / 2;

// Stroke paths on a 4 × 6 grid. Separate geometry lets the sign cast shadows
// on its backboard and keeps the shop names sharp at walking height.
const alphabet: Record<string, string> = {
  H: '0006 4046 0343', P: '06003041423303', U: '000516364540',
  F: '060040 0333', W: '0016233640', D: '06003041453606',
  A: '062046 1333', C: '4130100105163645', E: '40000646 0333',
  G: '4010010516464323', K: '0006 400346', L: '000646',
  M: '0600234046', N: '06004640', O: '103041453616050110',
  R: '06003041423303 2346', S: '40100102133344453606',
  T: '0040 2026', V: '002640', Y: '002340 2326', I: '0040 2026 0646',
};

function sign(k: Kit, word: string, y: number, z: number, width: number, color: number) {
  if (!k.near) return;
  const n = word.length * 6 - 2, unit = width / n;
  for (let i = 0; i < word.length; i++) {
    for (const stroke of alphabet[word[i]].split(' ')) {
      const px = (j: number) => (6 * i + Number(stroke[j]) - n / 2) * unit * (k.mirrored ? -1 : 1);
      const py = (j: number) => y + (3 - Number(stroke[j + 1])) * unit;
      for (let j = 2; j < stroke.length; j += 2)
        k.beam(px(j - 2), py(j - 2), z, px(j), py(j), z, unit * .86, color, 'lit');
    }
  }
}

function pavement(k: Kit, color = 0xb5afa3) {
  k.box(0, .048, .25, 19.65, .096, 19.38, color, 'pave');
}

// A shallow perimeter skin stays in place when drawRoom supplies the inner walls,
// floor, moving door and transparent shopfront. The entry is always 2.5 × 2.9.
function shell(k: Kit, h: number, color: number, skin: Skin, trim: number, glass = 0x405e65) {
  const { box, near, open } = k;
  for (const s of sides) {
    box(7.5*s, h/2, 0, .2, h, 12, color, skin);
    box(7.44*s, h/2, 6, .32, h, .33, trim, skin);
  }
  box(0, h/2, -6.1, 15.2, h, .2, color, skin);
  box(0, (h+3.16)/2, 5.94, 14.8, h-3.16, .28, color, skin);
  box(0, h-.14, 0, 14.96, .28, 12, color, skin);
  if (open) return;
  box(0, .178, 0, 14.8, .2, 12, trim, 'pave');
  slidingDoor(k,trim,glass);
}

function slidingDoor(k: Kit, trim: number, glass: number) {
  const { box, near } = k;
  box(0, 2.98, 6.05, 2.76, .4, .25, trim, 'metal');
  for (const s of sides) {
    box(.605*s, 1.53, 6, 1.21, 2.5, .08, glass, 'glass');
    box(1.33*s, 1.57, 6.05, .16, 3.14, .3, trim, 'metal');
    if (!near) continue;
    box(.22*s, 1.36, 6.15, .045, .48, .105, brass, 'metal');
    box(.625*s, .33, 6.06, 1.23, .23, .11, trim, 'metal');
  }
  box(0, 1.52, 6.07, .08, 2.83, .11, trim, 'metal');
  box(0, .19, 6.36, 2.89, .18, .78, silver, 'stone');
  if (near) box(0, 2.95, 6.21, 2.19, .08, .11, ivory, 'lit');
}

// Bays are built in wall-local coordinates. The back glass sits behind
// the display ledge so stock and frames have real parallax.
function bay(k: Kit, w: number, h: number, trim: number, glass: number, display = false) {
  const { box, near } = k;
  box(0, .36, 0, w, .72, .29, trim);
  box(0, (h+.59)/2, display ? -.34 : -.07, w, h-.55, .09, glass, 'glass');
  if (!near) return;
  for (const s of sides) {
    box((w/2-.08)*s, h/2, -.09, .18, h, .57, trim, 'metal');
    box(0, s < 0 ? .7 : h, -.08, w, .14, .58, trim, 'metal');
  }
  if (!display) box(0, (h+.7)/2, .065, .085, h-.7, .14, trim, 'metal');
  box(0, h-.3, .04, w-.25, .085, .1, trim, 'metal');
  box(0, h-.11, -.23, w-.52, .044, .07, ivory, 'lit');
}

function service(k: Kit, trim: number, glass = 0x42545b) {
  if (!k.near) return;
  k.at(0, 0, -6.2, Math.PI, () => {
    k.box(-2.2, 1.56, .059, 2.41, 3.08, .14, trim, 'metal');
    k.box(-2.2, 1.54, .15, 2.1, 2.84, .09, silver, 'metal');
    k.box(-1.43, 1.52, .23, .3, .075, .14, ink);
    k.win(3.2, 2.53, 0, 3.9, 1.35, trim, glass);
    k.box(-2.2, 3.26, .23, 1.38, .11, .38, ivory, 'lit');
    for (const s of sides) k.box(s*6.92, 2.23, .08, .12, 4.45, .2, silver, 'metal');
  });
}

function menu(k: Kit, x: number, z: number) {
  if (!k.near) return;
  k.at(x, 0, z, -.23, () => {
    const { box } = k;
    for (const s of sides) box(0, 1.23, s*.24, 1.59, 2.37, .1, walnut, 'wood', 0, -.2*s);
    box(0, 1.35, .29, 1.38, 1.81, .08, 0x243737, 'plain', 0, -.2);
    for (let i = 0; i < 6; i++)
      box(i ? -.08 : 0, 2-i*.23, .21+i*.047, i ? 1-.22*(i%3) : .74, i ? .04 : .12, .04, ivory);
  });
}

function market(k: Kit) {
  const { box, at, near } = k;
  const pine = 0x395729, oak = 0xa57948, pinewood = 0xc39560;
  pavement(k, 0xaba18f);
  shell(k, 6.04, oak, 'wood', walnut);
  service(k, walnut);
  for (const s of sides) {
    if (!k.open) at(4.4*s, 0, 6.03, 0, () => bay(k, 5.94, 3.37, walnut, 0x31372a));
    at(s*7.61, 0, 0, s*right, () => {
      if (near) {
        k.win(0, 2.3, .01, 10.83, 2.15, walnut, 0x323825, 5);
        box(0, 4.99, .15, 8.23, 1.32, .19, pine);
        sign(k, 'MARKET', 5, .28, 5.45, ivory);
      }
      shade(10.96, 1.78);
      stall(0, .91, 9.83);
    });
    at(s*4.44, 0, 6.05, 0, () => {
      shade(5.96, 2.31);
      stall(0, 1.02, 4.96);
    });
  }
  function shade(w: number, d: number) {
    box(0, 3.78, d*.455, w, .16, d, pinewood, 'wood', 0, .39);
    if (!near) return;
    for (let i = 0; i < w*1.35; i++)
      box(-w/2+(i+.5)*(w/Math.ceil(w*1.35)), 3.87, d*.455, .073, .045, d, oak, 'wood', 0, .39);
    for (const s of sides) k.beam(s*(w/2-.2), 2.46, 0, s*(w/2-.2), 3.29, d*.8, .11, walnut, 'wood');
  }
  function stall(x: number, z: number, w: number) {
    box(x, .76, z, w, 1.31, 1.61, oak, 'wood');
    if (!near) return box(x, 1.54, z, w-.2, .28, 1.48, pine, 'leaf');
    for (const y of [.36, .86, 1.34]) box(x, y, z+.79, w+.04, .34, .12, pinewood, 'wood');
    const n = Math.round(w/2.5);
    for (let i=0; i<n; i++) {
      const px = x-w/2+w/n*(i+.5);
      const c = [0x79a226, 0xbc3c20, 0xeca92a, 0x4e7032][i];
      box(px, 1.57, z, w/n-.16, .25, 1.65, c, 'leaf', 0, .18);
      for (let j=0; j<15; j++)
        k.ball(px + (j%5-2)*.431, 1.77-.1*Math.floor(j/5), z-.53+Math.floor(j/5)*.51,
          .46, .45, .47, c, 'leaf');
      box(px, 1.25, z+.88, .61, .32, .07, ivory);
    }
    for (let i=0; i<=n; i++)
      box(x-w/2+w*i/n, 1.54, z, .13, .57, 1.89, pinewood, 'wood', 0, .18);
  }
  box(0, 5.05, 6.19, 11.6, 1.57, .33, pine);
  sign(k, 'MARKET', 5.06, 6.39, 6.65, ivory);
  box(0, 6.11, 0, 15.94, .24, 12.79, pinewood, 'wood');
  for (const s of sides) box(7.36*s, 3.06, 6.18, .43, 6.12, .43, pinewood, 'wood');
  // Three planted cedar beds run to the roof edge, with a central aisle.
  for (const [x, z, w, d] of [[-3.72, -2.96, 6.32, 4.73], [-3.72, 2.96, 6.32, 4.73], [3.72, 0, 6.32, 10.65]]) {
    box(x, 6.63, z, w, .91, d, oak, 'wood');
    box(x, 7.09, z, w-.39, .14, d-.4, 0x57432f, 'wood');
    for (const offset of [-1, 0, 1]) {
      const color = offset === 0 ? 0x729535 : z > 0 ? 0x427433 : 0x45672c;
      if (!near) box(x+offset*1.91, 7.35, z, 1.41, .67, d-.54, color, 'leaf');
      else for (let j=0; j<Math.floor(d/.79); j++)
        k.ball(x+offset*1.91+.13*Math.cos(j), 7.39, z+(j-(Math.floor(d/.79)-1)/2)*.79,
          1.52, .96+.33*Math.sin(j), 1.26, color, 'leaf');
    }
  }
  if (near) for (const s of sides) {
    k.drum(7.32*s, .94, 7.88, 1.42, 1.71, oak, 'wood', 1.54);
    for (const y of [.39, 1.35, 1.77]) k.drum(7.32*s, y, 7.88, 1.59, .1, ink, 'metal');
  }
}

function taco(k: Kit) {
  const { box, near, drum, at, beam } = k;
  const blue = 0x468f94, yellow = 0xe7ac3b, coral = 0xb95638;
  pavement(k);
  shell(k, 6.73, yellow, 'plaster', coral);
  service(k, blue);
  for (const s of sides) {
    if (!k.open) at(s*4.38, 0, 6.04, 0, () => bay(k, 5.93, 3.69, blue, 0x483931));
    box(s*4.42, .65, 6.18, 5.85, 1.29, .41, blue, 'plaster');
    box(s*4.42, 1.42, 6.68, 6.15, .19, 1.47, 0xe6d6ba, 'stone');
    box(7.61*s, .68, 0, .13, 1.32, 12, blue, 'plaster');
    if (near && s>0) {
      k.drum(8.61, .91, -4.01, 1.76, 1.66, 0x536d86, 'metal');
      k.drum(8.61, 1.83, -4.01, 1.86, .28, 0x71879f, 'metal');
      k.drum(8.62, .68, 4.39, .87, 1.18, coral, 'stone', 1.32);
      for (let j=0; j<7; j++) k.ball(8.62+.49*Math.cos(j), 1.42+.32*Math.sin(j), 4.39+.49*Math.sin(j),
        .59, .93, .53, 0x587630, 'leaf');
    }
    at(s*7.62, 0, 0, s*right, () => {
      box(.29, 1.94, .07, 2.2, 3.74, .16, coral, 'wood');
      if (!near) return;
      box(1.09, 1.85, .19, .11, .44, .12, brass, 'metal');
      k.win(-3.5, 2.8, 0, 1.71, 1.71, blue, 0x487487, 2);
      box(3.54, 2.99, .11, 2.19, 3.17, .17, ivory);
      for (let j=0; j<7; j++) box(3.54, 4.16-.37*j, .24, j ? 1.59 : 1.13, j ? .07 : .21, .08, coral);
    });
    for (const i of [0, 1]) {
      const x = s*(2.88+i*2.71);
      drum(x, 1.15, 8.35, 1.19, .19, 0xce743c, 'wood');
      if (!near) drum(x, .58, 8.35, .21, 1, ink, 'metal');
      else for (const a of sides) for (const b of sides)
        beam(x+a*.42, .14, 8.35+b*.42, x+a*.27, 1.1, 8.35+b*.27, .086, ink, 'metal');
      if (near) {
        drum(x+.55, 1.81, 6.64, .23, .63, i ? 0x9d3828 : yellow);
        drum(x+.55, 2.15, 6.64, .12, .16, ivory);
      }
    }
  }
  for (const s of sides) {
    box(s*7.54, 7.02, 0, .4, .71, 12.56, coral, 'plaster');
    box(0, 7.02, s*6.16, 15.13, .71, .39, coral, 'plaster');
  }
  box(0, 6.78, 0, 15.1, .14, 12.33, 0xab9f90, 'pave');
  k.hvac(4.81, 6.85, -3.49);
  // A folded corn shell with a scalloped edge and pieces of filling.
  const slices = near ? 23 : 9;
  for (let i=0; i<slices; i++) {
    const u = (2*i+1)/slices-1, h = 3.7*Math.sqrt(1-u*u), x = 4.15*u;
    for (const s of sides) box(x, 6.88+h/2, 3.31+s*(.71+h*.054), 8.32/slices, h, .32,
      0xf3cb61, 'plaster', 0, s*.108);
    if (near) for (const s of sides)
      k.ball(x, 6.89+h+.08*Math.sin(6*i+s), 3.31+s*.39, .57, .69, .98,
        [coral, 0x669122, ivory, 0x477520][(i+s+1)%4], 'leaf');
  }
  for (let i=0; i<17; i++) {
    const color = [0x66ada7, ivory, coral, yellow][i%4];
    box((i-8)*.81, 4.6, 7.06, .808, .13, 2.52, color, 'plain', 0, .36);
    if (near) box((i-8)*.81, 4.04, 8.21, .807, .37, .1, color);
  }
  if (!near) return;
  sign(k, 'TACOS', 5.98, 6.16, 4.73, 0x77372e);
  // Festoon wires follow a quadratic sag. Keep posts off the footpath.
  for (const a of sides) for (const b of sides) {
    const x = 8.94*a, z = 9.27*b;
    drum(x, 4.52, z, .13, 9, walnut, 'wood');
    let px = x, pz = z, py = 8.97;
    for (let j = 1; j<=12; j++) {
      const t = j/12, y = 8.97-5.3*t*(1-t);
      const nx = a*b > 0 ? x*(1-2*t) : x, nz = a*b > 0 ? z : z*(1-2*t);
      beam(px, py, pz, nx, y, nz, .045, ink);
      if (j < 12) k.ball(nx, y-.16, nz, .23, .35, .23, 0xffdb88, 'lit');
      px = nx; py = y; pz = nz;
    }
  }
}

function bakery(k: Sculpt) {
  const { box, at, roof, near, win } = k;
  const stone = 0xaaa18e, pale = 0xd7c9a9, slate = 0x535b64, dark = 0x5d4938;
  pavement(k, 0x918a7f);
  shell(k, 6.05, stone, 'stone', dark, 0x77402c);
  service(k, dark);
  // A masonry oven, with a shallower lean-to on one side and a tall flue.
  roof(0, 5.94, 0, 13.35, 4.93, 16.4, slate, 'slate', 0, right);
  for (const s of sides) {
    at(0, 0, 6.68*s, s < 0 ? Math.PI : 0, () => {
      k.face([[-8.17, 5.94, .03], [8.17, 5.94, .03], [0, 10.83, .03]], stone, 'stone');
      box(0, 5.93, .02, 15.58, .22, .21, pale, 'stone');
      win(0, 7.59, .08, 2.45, 1.21, dark, 0x845d3c, 3);
      if (near) for (const side of sides) {
        k.beam(0, 10.77, .05, side*8.15, 5.89, .05, .26, slate, 'slate');
        k.beam(0, 10.36, .12, side*7.52, 5.87, .12, .23, pale, 'stone');
      }
    });
    at(s*7.6, 0, 0, s*right, () => {
      for (const u of (s<0 ? [-2.87, 2.87] : [2.91])) win(u, 3.08, .02, 3.47, 3.22, dark, 0x965c35, 3);
    });
    if (!k.open) at(4.44*s, 0, 6.02, 0, () => bay(k, 5.92, 3.18, dark, 0x6d371d, true));
    box(6.88*s, 2.54, 6.19, 1.34, 5.08, .78, stone, 'stone');
    box(3.92*s, 1.36, 6.42, 4.82, 2.66, .7, stone, 'stone');
    box(3.92*s, 2.73, 6.6, 4.99, .27, 1.31, pale, 'stone');
    if (!near) continue;
    for (let j=0; j<7; j++) {
      const x = s*(1.97+j*.6);
      box(x, 3.28, 6.16, .63, 1.51, 1, 0x4c281d, 'wood');
      k.ball(x, 3.23, 6.8, .61, .57, .81, 0xd8943d, 'plaster');
      k.ball(x, 3.68, 6.7, .61, .52, .68, 0xe7b45a, 'plaster');
    }
    for (const x of [1.71, 6.19]) {
      box(x*s, 3.14, 6.41, .61, 2.54, .77, pale, 'stone');
      box(x*s, 4.31, 6.47, .83, .4, .94, pale, 'stone');
    }
  }
  for (let i=-9; i<=9; i++) {
    const a = i*Math.PI/19;
    box(6.66*Math.sin(a), 4.13+1.91*Math.cos(a), 6.47, .51+.59*Math.cos(a), i ? .72 : 1,
      .97, i%2 ? pale : 0xc3b89e, 'stone', 0, 0, -.53*a);
  }
  // A slate lean-to protects the side stack of oven firewood.
  box(8.67, 3.59, 2.82, 2.54, .23, 6.28, slate, 'slate', 0, 0, -.45);
  box(8.48, .29, 2.81, 1.77, .39, 5.8, dark, 'wood');
  for (const z of [.11,5.51]) box(9.27, 1.56, z, .24, 3.07, .24, dark, 'wood');
  if (near) {
    for (let j=0; j<5; j++) for (let i=0; i<10; i++) {
      const z = .53+i*.49+.18*(j%2);
      box(8.41, .67+j*.43, z, 1.52+.22*Math.sin(i+j), .42, .47, (i+j)%3 ? 0x956b42 : 0xb48c5e, 'wood', 0, .39*j);
    }
    for (const z of [.11, 5.51]) k.beam(9.27, 1.94, z, 7.61, 3.56, z, .13, dark, 'wood');
  } else box(8.42, 1.36, 2.81, 1.39, 2.21, 5.41, 0x966934, 'wood');
  box(5.41, 5.68, -3.69, 2.23, 11.36, 2.36, stone, 'stone');
  box(5.41, 11.44, -3.69, 2.67, .46, 2.78, pale, 'stone');
  box(5.41, 11.68, -3.69, 1.83, .09, 1.96, ink);
  if (!near) return;
  for (let i=0; i<5; i++) box(0, 7.11+i*.224, 6.97, 2.28, .115, .16, walnut, 'wood');
  box(5.21, .71, 8.38, 4.18, 1.26, 1.79, 0x925935, 'wood');
  for (let i=0; i<10; i++) {
    const x = 3.52+(i%5)*.81;
    box(x, 1.51+.31*Math.floor(i/5), 8.32, .62, .29, 1.36, 0xe7ac53, 'plaster', 0, .28);
    for (let j=0; j<3; j++) box(x, 1.8+.31*Math.floor(i/5)-j*.1, 8+j*.32, .4, .05, .08, 0xf6d898, 'plain', .28);
  }
  for (const y of [.27, .79, 1.3]) box(5.21, y, 9.31, 4.33, .29, .11, walnut, 'wood');
  menu(k, -5.76, 8.62);
}

function neon(k: Kit) {
  const { box, at, near } = k;
  const steel = 0x242631, blue = 0x43cfff, dark = 0x141823;
  pavement(k, 0x666771);
  shell(k, 7.99, steel, 'metal', dark, 0x294372);
  service(k, steel, 0x314472);
  box(0, 8.07, 0, 14.84, .19, 11.74, 0x383c46, 'pave');
  k.hvac(-4.46, 8.17, -3.74, 1.36);
  for (let i=0; i<4; i++) {
    at(0, 0, 0, i*right, () => {
      const z = i%2 ? 7.62 : 6.17, w = i%2 ? 12.77 : 15.72;
      box(0, 6.92, z, w, 2.91, .71, steel, 'metal');
      box(0, 5.38, z, w, .19, .74, dark, 'metal');
      if (near) for (let j=.19; j<w; j+=.35)
        box(j-w/2, 6.93, z+.37, .1, 2.73, .13, 0x3a3b46, 'metal');
      if (i===0) sign(k, 'NEON', 6.95, z+.52, 7.6, blue);
      else if (i%2) box(0, 6.82, z+.45, w-.76, .23, .13, blue, 'lit');
      if (!i || i===2) return;
      box(-3, 2.83, z+.1, 5.22, 4.97, .35, dark, 'metal');
      box(-3, 2.94, z+.31, 4.57, 4.31, .11, 0x314171, 'glass');
      for (const s of sides) box(-3+s*2.35, 2.91, z+.36, .08, 4.45, .08, blue, 'lit');
      if (near) for (let j=0; j<12; j++) box(.49+.43*j, 2.78, z, .13, 5.17, .15, dark, 'metal');
    });
  }
  for (const s of sides) {
    at(s*4.39, 0, 6.43, 0, () => {
      if (!k.open) {
        bay(k, 5.93, 5.31, dark, 0x303f65, true);
        if (near) for (let i=0; i<3; i++) {
          const x = (i-1)*1.58;
          box(x, 1.25, -.07, 1.36, 1.29, .48, 0x414760, 'metal');
          box(x, 2.32, -.1, .93, .69, .16, ink);
          box(x, 2.32, .01, .86, .61, .08, i%2 ? 0x913a85 : 0x346caf, 'lit');
          box(x, 1.93, -.06, 1.04, .08, .46, silver, 'metal');
        }
      }
      for (const y of [.81, 5.09]) box(0, y, .21, 5.63, .087, .13, blue, 'lit');
      for (const a of sides) box(2.81*a, 2.95, .21, .09, 4.36, .13, blue, 'lit');
    });
    box(s*7.33, 2.7, 6.29, .74, 5.34, .86, dark, 'metal');
  }
}

function planter(k: Kit, w: number, x: number, z: number) {
  k.box(x, .58, z, w, .94, 1.14, 0x966347, 'wood');
  k.box(x, 1.07, z, w+.16, .16, 1.22, 0xb79063, 'wood');
  if (!k.near) return k.box(x, 1.43, z, w, .66, 1.13, 0x528236, 'leaf');
  for (let i=0; i<w; i++) {
    k.ball(x+i-(w-1)/2, 1.39, z, 1.21, 1.04, 1.19, i%2 ? 0x689244 : 0x3f712c, 'leaf');
    for (let j=0; j<3; j++)
      k.ball(x+i-(w-1)/2+.34*Math.cos(2*j), 1.86+.25*Math.sin(i+j), z+.39*Math.sin(2*j), .33, .39, .39,
        [0xe8a535, ivory, 0xb6535a][(j+i)%3], 'leaf');
  }
}

function conservatory(k: Kit) {
  const { box, beam, at, near } = k;
  const frame = 0x413e39, glass = 0x7d9589;
  pavement(k, 0xaea394);
  shell(k, 6.46, glass, 'glass', frame, 0x526d61);
  k.roof(0, 6.45, 0, 15.34, 4.34, 12.56, 0x91abb1, 'glass', 0);
  box(0, 10.86, 0, 15.77, .21, .23, frame, 'metal');
  for (const s of sides) {
    at(0, 0, s*6.14, s<0 ? Math.PI : 0, () => {
      if (s<0) box(0, 3.3, .11, 14.98, 6.34, .11, glass, 'glass');
      for (const dir of sides) {
        if (s>0 && !k.open) box(dir*4.38, 3.52, -.11, 5.92, 5.88, .18, 0x416051, 'glass');
        box(dir*4.5, .47, .14, 5.98, .83, .36, 0x664a37, 'brick');
        box(dir*1.41, 3.27, .24, .17, 6.48, .24, frame, 'metal');
      }
      for (const y of [3.31, 6.42]) box(0, y, .22, 15.64, .22, .28, frame, 'metal');
      for (let i=-2; i<=2; i++) {
        if (i===0 && s>0) continue;
        box(i*3+.01, 3.26, .21, .14, 6.47, .19, frame, 'metal');
      }
    });
    // The triangular end walls have a central ridge post and radiating struts.
    at(7.71*s, 0, 0, right*s, () => {
      box(0, 3.19, 0, 12.64, .19, .23, frame, 'metal');
      box(0, .43, -.04, 12.46, .74, .41, 0x664a37, 'brick');
      for (let i=-3; i<=3; i++) {
        const h = 10.89-1.42*Math.abs(i);
        box(i*2.08, h/2, .01, .19, h, .19, frame, 'metal');
      }
      for (const dir of sides) beam(0, 6.47, 0, dir*3.06, 8.74, 0, .12, frame, 'metal');
      if (near) planter(k, 8, 0, 1.11);
    });
    const n = near ? 8 : 4;
    for (let i=0; i<=n; i++) {
      const x = (i/n-.5)*15.41;
      beam(x, 10.88, 0, x, 6.46, s*6.37, .19, frame, 'metal');
    }
    if (near) for (const t of [.33, .67]) box(0, 10.86-4.39*t, s*6.34*t, 15.52, .11, .13, frame, 'metal');
    planter(k, 5, s*4.68, 7.73);
  }
  if (near) for (const s of sides) {
    k.tree(s*8.06, .12, -6.79, 4.17, 0x537742);
    k.tree(s*6.18, .12, 7.71, 4.7, 0x487a38);
  }
}

function parapet(k: Kit, h: number, trim: number, surface: number) {
  k.box(0, h, 0, 15.26, .17, 12.52, surface, 'pave');
  for (const s of sides) {
    k.box(0, h+.34, 6.21*s, 15.64, .79, .37, trim, 'metal');
    k.box(7.64*s, h+.34, 0, .37, .79, 12.11, trim, 'metal');
  }
  k.hvac(4.41, h+.09, -3.58);
  if (k.near) {
    k.box(.31,h+.17,-3.69,6.45,.18,.21,silver,'metal');
    k.box(-2.87,h+.17,-4.76,.21,.18,2.28,silver,'metal');
  }
}

function jeweller(k: Kit) {
  const { box, at, near } = k;
  const gold = 0xc49b54, dark = 0x39312f, light = 0xf3ce82;
  pavement(k, 0xcdc0aa);
  shell(k, 7.79, dark, 'stone', gold, 0x564738);
  service(k, gold);
  parapet(k, 7.77, gold, 0x535154);
  for (let i=0; i<4; i++) at(0, 0, 0, i*right, () => {
    const z = i%2 ? 7.7 : 6.25, w = i%2 ? 12.81 : 15.74;
    box(0, 7.77, z, w+.53, .25, .79, light, 'metal');
    box(0, 6.55, z, w, .29, .45, gold, 'metal');
    if (i===2) return;
    if (near) {
      box(0, 7.08, z, w, .95, .25, dark, 'stone');
      sign(k, 'GEMS', 7.09, z+.19, 2.84, light);
      for (let j=0; j<16; j++) for (const s of sides)
        box(s*(2.03+(w/2-2.31)*j/15), 7.08, z+.18, .16, j%2 ? .27 : .45, .19, gold, 'metal', 0, 0, .71);
    }
    for (const s of sides) {
      const x = s*(w/2-.56);
      box(x, 3.31, z+.11, .65, 6.47, .76, dark, 'stone');
      for (const y of [.48, 6.07]) box(x, y, z+.11, 1.03, .64, .99, gold, 'metal');
      if (near) {
        for (const y of [.94, 5.61]) box(x, y, z+.12, .91, .21, .94, light, 'metal');
        for (const t of sides) box(x+t*.26, 3.24, z+.51, .071, 4.77, .12, gold, 'metal');
      }
    }
    function display(x: number, width: number) {
      at(x, 0, z+.04, 0, () => {
        if (i || !k.open) {
          bay(k, width, 5.71, dark, 0x413737, true);
          if (near) for (let j=-1; j<=1; j++) {
            const u=j*(width/3-.16), y = j ? 1.35 : 1.58;
            box(u, y-.41, .02, 1.07, y-.65, .71, 0xd5bf97, 'stone');
            k.drum(u, y+.29, 0, .84, .82, ivory, 'plaster', .38);
            for (const t of sides) k.beam(u+.31*t, y+.6, .26, u, y+.13, .39, .061, gold, 'metal');
            k.ball(u, y+.11, .39, .17, .24, .12, 0x69ada5, 'lit');
          }
        }
        for (const y of [.67, 5.74]) box(0, y, .21, width+.24, .16, .43, gold, 'metal');
        if (near) for (const t of sides) box(t*width/2, 3.18, .22, .14, 5.17, .18, gold, 'metal');
      });
    }
    if (!i) for (const s of sides) display(s*4.22, 5.14);
    else display(0, 9.91);
  });
}

function vinyl(k: Sculpt) {
  const { box, beam, near, at, face } = k;
  const gray = 0x565354, sand = 0xb9a893, aqua = 0x67d7c6;
  pavement(k);
  shell(k, 6.67, gray, 'concrete', ink);
  service(k, ink);
  parapet(k, 6.66, gray, 0xbcb7ae);
  for (const s of sides) {
    box(0, 5.73, 6.21*s, 15.78, 1.81, .61, ink, 'metal');
    box(7.57*s, 5.73, 0, .56, 1.81, 12.39, ink, 'metal');
    at(s*7.77, 0, 0, s*right, () => {
      bay(k, 10.77, 4.81, sand, 0x454451, true);
      sleeves(11);
    });
    if (!k.open) at(4.38*s, 0, 6.34, 0, () => {
      bay(k, 5.82, 4.81, sand, 0x42404d, true);
      sleeves(6);
    });
  }
  function sleeves(n: number) {
    if (!near) return;
    for (let j=0; j<2; j++) {
      const y = 1.12+1.67*j;
      box(0, y, .1, n*.93, .12, .74, walnut, 'wood');
      for (let i=0; i<n; i++) {
        const x = (i-(n-1)/2)*.91;
        box(x, y+.53, .09, .84, .84, .11, [0x537796, 0xba5333, 0xdda237, 0x70aca6, 0xdfddbc][(i+j)%5], 'plain', 0, -.13);
        box(x, y+.52, .16, .39, .39, .09, ink, 'plain', 0, 0, .29*i);
      }
    }
  }
  sign(k, 'VINYL', 5.79, 6.61, 5.69, aqua);
  menu(k, 3.13, 8.82);
  // Pressed vinyl sign carried on two triangular trusses above the side wall.
  at(6.88, 11.84, 0, right, () => {
    box(0, 0, 0, 11.72, 10.44, .41, ink, 'metal');
    box(0, 0, .24, 11.34, 10.17, .13, 0xe7ded2);
    for (const s of sides) {
      beam(4.48*s, 3.84, -.13, 4.48*s, -5.15, -6.31, .23, ink, 'metal');
      beam(4.48*s, -5, -.18, 4.48*s, -5, -6.41, .23, ink, 'metal');
      box(4.48*s, 0, -.34, .24, 10, .26, ink, 'metal');
    }
    const n = near ? 48 : 16;
    const point = (i: number, r: number, z: number): Point =>
      [r*Math.cos(i*2*Math.PI/n), r*Math.sin(i*2*Math.PI/n), z];
    function disc(r: number, z: number, c: number) {
      face(Array.from({ length:n }, (_, i) => point(i, r, z)), c, 'metal');
    }
    disc(4.93, .61, 0x14141a);
    for (let i=0; i<n; i++) face([point(i,4.93,.31), point(i+1,4.93,.31), point(i+1,4.93,.61), point(i,4.93,.61)], ink, 'metal');
    if (near) for (let j=0; j<11; j++) {
      const r = 4.71-j*.25;
      for (let i=0; i<n; i++)
        face([point(i,r,.618), point(i+1,r,.618), point(i+1,r-.052,.618), point(i,r-.052,.618)],
          i%24 < 4 ? 0x4a4b57 : 0x23252e, 'metal');
    }
    disc(1.76, .64, 0xbb412e);
    disc(.19, .67, ivory);
  });
}

function container(k: Kit) {
  const { box, at, near } = k;
  const yellow = 0xf3c72b, rust = 0x96712c, lip = 0xffdd51;
  pavement(k, 0x878988);
  shell(k, 5.89, yellow, 'metal', rust);
  box(0, 5.99, 0, 15.83, .21, 12.72, yellow, 'metal');
  for (const s of sides) {
    for (const y of [.29, 5.93]) {
      box(s*7.73, y, 0, .44, .39, 12.67, lip, 'metal');
      if (s<0 || y>1) box(0, y, 6.25*s, 15.57, .41, .4, lip, 'metal');
    }
    for (const c of sides) box(s*7.62, 3.01, c*6.14, .56, 5.97, .58, lip, 'metal');
    at(s*7.63, 0, 0, s*right, () => {
      for (const t of sides) {
        box(t*2.88, 3.07, .13, 5.69, 5.37, .24, yellow, 'metal');
        for (const u of [1.01, 4.44]) box(t*u, 3.05, .32, .13, 5.58, .19, rust, 'metal');
        if (!near) continue;
        for (let j=0; j<4; j++) {
          box(t*5.55, 1.29+j*1.14, .33, .77, .29, .29, lip, 'metal');
          box(t*2.77, 1.29+j*1.15, .29, 3.12, .72, .12, 0xe6b32c, 'metal');
        }
        box(t*1.42, 2.44, .53, 1.33, .17, .18, silver, 'metal');
      }
    });
    if (!k.open) at(s*4.37, 0, 6.06, 0, () => bay(k, 5.95, 4.28, yellow, 0x413736));
    if (near) for (let j=0; j<6; j++)
      box(s*(1.85+j*.93), .79, 6.37, .31, 1.36, .12, lip, 'metal');
    box(4.32*s, 1.52, 6.57, 5.51, .21, 1.48, ivory, 'stone');
    box(4.32*s, .79, 6.19, 5.61, 1.39, .31, yellow, 'metal');
    k.beam(s*6.47, 2.45, 6.14, s*6.47, 4.14, 8.87, .12, silver, 'metal');
    if (near) for (let i=0; i<3; i++)
      k.drum(s*(4.83+i*.52), 1.91, 6.72, .36, .56, i===1 ? 0xc1462b : ivory, 'plain', .43);
  }
  box(0, 4.69, 7.77, 13.72, .16, 3.31, lip, 'metal', 0, .29);
  for (let i=-9; i<=9; i++) {
    box(i*.78, 6.14, 0, .23, .14, 12.4, lip, 'metal');
    if (near) {
      box(i*.78, 3, -6.26, .28, 5.43, .22, lip, 'metal');
      if (i) box(i*.72, 4.8, 7.77, .14, .13, 3.26, yellow, 'metal', 0, .29);
    }
  }
}

// Curved sign with a deep rim, built as a fan on each face.
function crest(k: Sculpt, y: number, z: number, radius: number, rise: number, trim: number, paint: number) {
  const count = k.near ? 20 : 8;
  const point = (i: number, dz: number): Point =>
    [radius*Math.cos(i*Math.PI/count), y+rise*Math.sin(i*Math.PI/count), z+dz];
  const arc = Array.from({length: count+1}, (_,i) => i);
  k.face(arc.map(i => point(i,.21)), paint, 'plaster');
  k.face(arc.map(i => point(count-i,-.21)), trim, 'stone');
  for (let i=0; i<count; i++) {
    k.face([point(i,-.21), point(i+1,-.21), point(i+1,.21), point(i,.21)], trim, 'metal');
    if (k.near) k.beam(...point(i,.21), ...point(i+1,.21), .14, trim, 'metal');
  }
}

function florist(k: Sculpt) {
  const { box, at, near, drum, ball } = k;
  const sage = 0x585f4e, dark = 0x373c32, leaf = 0x536931;
  const flowers = [0xf8e2a8, 0xf3eeeb, 0xb13644, 0xffc15c, 0xe59bab, 0xfdf6e3];
  pavement(k, 0x9e9a85);
  shell(k, 6.91, sage, 'wood', dark, 0x46392e);
  service(k, sage);
  box(0, 6.98, 0, 15.58, .21, 12.47, 0x9d988c, 'pave');
  for (const s of sides) {
    box(0, 7.24, s*6.13, 15.7, .67, .42, sage, 'stone');
    box(s*7.61, 7.24, 0, .48, .67, 12.16, sage, 'stone');
    box(s*7.61, 7.63, 0, .71, .17, 12.38, 0x717767, 'stone');
    if (!k.open) at(s*4.4, 0, 6.48, 0, () => bay(k, 5.86, 5.37, dark, 0x4d4635, true));
    at(s*7.61, 0, 0, s*right, () => {
      for (const t of sides) {
        k.win(2.73*t, 3.08, .01, 4.71, 4.47, dark, 0x495339, 2);
        bouquet(t*2.88, 1.14, 2.19, t+3);
      }
    });
    for (const px of [1.71, 7.22]) {
      box(px*s, 2.94, 6.44, .54, 5.77, .77, sage, 'wood');
      for (const y of [.53, 5.49]) box(px*s, y, 6.45, .79, .71, .98, dark, 'stone');
      if (near) {
        for (const y of [.94, 5.08]) box(px*s, y, 6.45, .83, .11, 1, brass, 'metal');
        for (const x of [-.14, .14]) box(px*s+x, 3.01, 6.86, .068, 3.92, .09, 0x8c8a67, 'wood');
      }
    }
    // Hanging baskets and irregular rows of cut flowers wrap the pavement.
    if (near) {
      k.beam(7.23*s, 5.53, 6.69, 7.23*s, 5.53, 8.07, .13, ink, 'metal');
      for (const t of sides) k.beam(s*7.23, 5.52, 8.01, s*7.23+.46*t, 4.11, 8.01, .046, ink);
      at(s*7.23, 3.41, 8.01, 0, () => bouquet(0,0,1.13,s+4));
    }
    for (let i=0; i<5; i++)
      bouquet(s*(2.71+i*1.35), 7.68+.54*(i%2), 1.85+1.08*(i%2), (i+s+2)%6);
    if (near) for (let i=0; i<3; i++)
      bouquet(s*(3.04+i*2.33), 8.99, 1.24, (i+3)%6);
  }
  function bouquet(x:number,z:number,h:number,i:number) {
    if (!near) return box(x,h*.48,z,1.5,h*.88,1.27,leaf,'leaf');
    drum(x, h*.27, z, .84, h*.5, i%2 ? 0x995238 : 0x9d9383, 'stone', 1.23, 8);
    ball(x, h*.64, z, 1.63, h*.69, 1.49, leaf, 'leaf');
    for (let j=0; j<7; j++) {
      const px = x+.51*Math.cos(j*2.4), pz = z+.48*Math.sin(j*2.4);
      const py = h*(.93+.14*Math.sin(j+i));
      k.beam(x,h*.58,z,px,py,pz,.069,leaf);
      ball(px,py,pz,.48,.46,.49,flowers[i],'plaster');
    }
  }
  box(0, 6.48, 6.49, 15.86, 1.56, .63, sage, 'wood');
  box(0, 7.33, 6.41, 16.08, .25, .97, 0x82826c, 'stone');
  crest(k, 7.38, 6.6, 3.32, 1.53, dark, sage);
  sign(k, 'FLOWERS', 6.51, 6.86, 8.54, ivory);
  if (near) for (let i=0; i<7; i++) {
    const a=2*i*Math.PI/7;
    ball(.44*Math.cos(a),8.06+.41*Math.sin(a),6.87,.53,.51,.19,flowers[i%6],'plaster');
  }
}

function autoParts(k: Sculpt) {
  const { box, at, drum, near, face } = k;
  const brick = 0x945442, lintel = 0xb19d83;
  pavement(k, 0x8e8d85);
  shell(k, 8.67, brick, 'brick', ink, 0x2d3031);
  service(k, ink);
  parapet(k, 8.68, brick, 0x555458);
  for (const s of sides) {
    at(7.62*s, 0, 0, s*right, () => {
      k.win(-1.09, 4.57, 0, 6.81, 3.54, ink, 0x49505a, 5);
      box(-1.09, 4.53, .13, 6.83, .14, .15, ink, 'metal');
      box(4.01, 1.93, .12, 1.98, 3.75, .21, silver, 'metal');
      if (near) box(4.71, 1.79, .31, .12, .43, .22, ink, 'metal');
    });
    box(6.39*s, 3.24, 6.3, 2.31, 6.44, .89, brick, 'brick');
    if (!k.open) {
      box(3.38*s, 1.89, 5.49, 4.05, 3.6, .11, 0x292526, 'metal');
      if (near) {
        drum(3.43*s, 1.18, 6.31, 1.46, 2.16, s<0 ? 0x9b3d29 : silver, 'metal');
        for (const y of [.62,1.67]) drum(3.43*s, y, 6.31, 1.51, .083, ink, 'metal');
      }
    }
    if (near) {
      box(5.23*s, 2.86, 6.51, .17, 5.61, .35, silver, 'metal');
      for (let i=0; i<(s>0?4:2); i++) {
        const x=s*8.46, z=s>0 ? .42 : 7.11;
        drum(x, .54+i*.85, z, 2.6, .78, ink, 'metal', 2.6, 18);
        drum(x, .94+i*.85, z, 1.36, .061, 0x151619, 'metal', 1.36, 16);
      }
    }
  }
  box(0, 5.87, 6.47, 10.96, .51, .68, lintel, 'stone');
  box(0, 4.41, 6.22, 10.4, 2.41, .32, 0x454548, 'blind');
  box(0, 7.52, 6.31, 13.42, 2.09, .31, ivory, 'plaster');
  sign(k, 'AUTOPARTS', 7.54, 6.54, 10.39, ink);
  if (!near) return;
  for (let i=0; i<8; i++) box(0, 3.33+i*.29, 6.42, 10.39, .061, .12, silver, 'metal');
  // A tyre leaning on the right pier, with open hub and separate tread.
  at(6.71, 1.43, 7.86, -.46, () => {
    const pt=(i:number, r:number, z:number): Point =>
      [r*Math.cos(i*Math.PI/12), r*Math.sin(i*Math.PI/12), z-r*.17*Math.sin(i*Math.PI/12)];
    for (let i=0; i<24; i++) {
      const a=i, b=i+1;
      face([pt(a,1.31,-.42),pt(b,1.31,-.42),pt(b,1.31,.42),pt(a,1.31,.42)], i%2 ? 0x373538 : ink);
      face([pt(a,.73,.42),pt(b,.73,.42),pt(b,.73,-.42),pt(a,.73,-.42)], silver,'metal');
      face([pt(a,1.31,.42),pt(b,1.31,.42),pt(b,.73,.42),pt(a,.73,.42)],ink);
      face([pt(a,1.31,-.42),pt(a,.73,-.42),pt(b,.73,-.42),pt(b,1.31,-.42)],ink);
      if (i%4===0) k.beam(0,0,0,...pt(i,.76,.14),.19,silver,'metal');
    }
  });
}

function beach(k: Kit) {
  const { box, at, drum, near } = k;
  const bamboo = 0xb38958, straw = 0xcaa569, reeds = 0x8d653d;
  for (const s of sides) for (const t of sides) {
    drum(s*8.35, .29, t*8.37, .49, .57, walnut, 'wood');
    drum(s*8.16, 3.05, t*7.84, .39, 5.96, bamboo, 'wood');
  }
  box(0, .14, 0, 19.46, .18, 18.86, bamboo, 'wood');
  shell(k, 5.86, bamboo, 'wood', walnut, 0x344746);
  service(k, walnut);
  for (const s of sides) {
    at(s*7.61, 0, 0, s*right, () => {
      k.win(0, 3.14, .01, 10.91, 2.37, walnut, 0x454835, 3);
      if (near) for (let j=0; j<20; j++) box((j-9.5)*.57, 1.11, .13, .33, 1.68, .16, reeds, 'wood');
    });
    if (!k.open) at(4.39*s, 0, 6.04, 0, () => bay(k, 5.88, 4.37, walnut, 0x3e392b));
    box(4.31*s, 1.58, 6.51, 5.71, .18, 1.29, reeds, 'wood');
    if (!near) continue;
    for (let j=0; j<2; j++) {
      const x = s*(2.67+j*2.08);
      drum(x,1.27,8.29,1.22,.19,bamboo,'wood');
      for (const t of sides) for (const u of sides)
        k.beam(x+t*.43,.24,8.29+u*.44,x+t*.28,1.27,8.29+u*.28,.1,walnut,'wood');
    }
    at(s*7.16, .29, 7.67, -.32*s, () => {
      // Rounded board with a broad painted band.
      const color = s>0 ? 0x357d8c : 0xd9b678;
      for (let j=-5; j<=5; j++) {
        const x = j*.158, h=6.14*Math.sqrt(1-(j/5.65)**2);
        box(x-.35, 3.07-x*.1, -.44, .162, h, .24, color, 'plain', 0, -.14, .1);
      }
      box(-.41, 3.84, -.36, 1.76, .86, .11, ivory, 'plain', 0, -.14, .1);
    });
  }
  if (near) for (let j=0; j<22; j++) box((j-10.5)*.88, .235, 0, .049, .044, 18.75, reeds, 'wood');
  // Overlapping grass courses cast a ragged silhouette around the eaves.
  for (let i=0; i<4; i++) {
    const w=19.18-4*i, d=18.45-4*i;
    k.roof(0, 5.43+1.52*i, 0, w, d*.341, d, i%2 ? straw : 0xb99961, 'wood');
    if (!near) continue;
    for (let side=0; side<4; side++) {
      const len = side%2 ? d : w, span = side%2 ? w : d;
      at(0, 0, 0, side*right, () => {
        for (let j=0; j<Math.floor(len/.46); j++) {
          const x = -.5*len+.43+j*.46, fringe = .32+.17*Math.sin(j*42+i);
          box(x, 5.39+1.52*i, span/2-.02, .49, .11, fringe,
            j%3===0 ? reeds : straw, 'wood', 0, .71);
        }
      });
    }
  }
}

function tea(k: Sculpt) {
  const { box, at, face, near, beam, drum } = k;
  const red=0x8b3e2c, white=0xe3d5ba, stone=0x5a5e5e;
  pavement(k,0xcac1a9);
  shell(k,5.48,white,'plaster',red,0x603322);
  box(0,7.89,0,10.72,4.87,9.95,white,'plaster');
  // Rising corners and a shallow concave pitch on both tiers.
  function canopy(base:number, radius:number, rise:number) {
    const n=near ? 14 : 6;
    const curve=(u:number,t:number): Point => {
      const r=radius*(1-t);
      return [u*r,base+rise*(.42*t+.58*t*t)+Math.pow(u,4)*(1-t)*.89,r];
    };
    for (let i=0; i<4; i++) at(0,0,0,i*right,()=>{
      for (let j=0; j<n; j++) {
        const u=2*j/n-1,v=2*(j+1)/n-1;
        const steps=near?3:2;
        for (let l=0; l<steps; l++) {
          const t=l/steps,b=(l+1)/steps;
          const a=curve(u,t),c=curve(v,t),d=curve(v,b),e=curve(u,b);
          face(b===1 ? [a,c,d] : [a,c,d,e],stone,'slate');
          if (near && j===0) beam(...a,...e,.21,0x302f2b,'metal');
          else if (near) {
            const edge=curve(u+.014,t), top=curve(u+.014,b);
            const stripe: Point[]=[a,edge,top];
            if (b!==1) stripe.push(e);
            face(stripe.map(([x,y,z])=>[x,y+.025,z]),0x363a3c,'metal');
          }
        }
        if (near) {
          const [x,y,z]=curve(u,0),[a,b,c]=curve(v,0);
          face([[x,y-.31,z],[a,b-.31,c],[a,b,c],[x,y,z]],walnut,'wood');
          beam(x,y,z,a,b,c,.19,stone,'slate');
          face([[a,b-.23,c],[x,y-.23,z],[x*.65,base-.5,z*.65],[a*.65,base-.5,c*.65]],red,'wood');
        }
      }
    });
  }
  canopy(5.06,9.65,4.85);
  canopy(10.24,7.16,4.9);
  drum(0,15.46,0,.61,1.22,brass,'metal',.12);
  for (let i=0; i<4; i++) at(0,0,0,i*right,()=>{
    const z=i%2 ? 7.64 : 6.24, w=i%2 ? 12 : 14.8;
    box(0,4.56,z,w+.33,.52,.45,red,'wood');
    box(0,9.92,i%2 ? 5.4 : 5,11.06,.35,.34,red,'wood');
    if (near) for(const t of sides) k.win(2.39*t,9.12,i%2?5.39:5.03,4.15,1.25,walnut,0x724832,5);
    for(const s of sides) {
      const x=w*.292*s;
      if (near) {
        box(s*5.18,8.04,i%2 ? 5.38 : 4.99,.39,4.52,.38,red,'wood');
      }
      if(i%2===0) {
        box(s*8.14,2.77,8.14,.47,5.52,.47,red,'wood');
        box(s*8.14,.42,8.14,.71,.67,.71,stone,'stone');
      }
      if (!i && k.open) continue;
      k.win(x,2.77,z,w*.347,2.55,walnut,0x86614a,near?7:1);
      if (near) for(const y of [2.26,3.21]) box(x,y,z+.13,w*.347,.093,.13,walnut,'wood');
    }
    if (near && !i) for (const s of sides) {
      k.ball(s*6.14,3.66,6.99,1.23,1.52,1.23,0xe66c47,'lit');
      drum(s*6.14,4.65,6.99,.17,.91,brass,'metal');
    }
  });
  box(0,3.96,6.47,3.29,1.23,.32,walnut,'wood');
  sign(k,'TEA',3.96,6.69,1.97,ivory);
}

function sweets(k: Sculpt) {
  const { box, at, near } = k;
  const pink=0xd8679c, mint=0x6abbb4, gold=0xeaba61, lilac=0x9b86ae;
  pavement(k,0xc0ad95);
  shell(k,7.63,lilac,'plaster',pink,0x804d5e);
  service(k,lilac);
  parapet(k,7.69,ivory,0x958680);
  box(0,6.42,6.31,15.77,1.64,.52,lilac,'plaster');
  box(0,7.28,6.29,15.78,.24,.71,ivory,'stone');
  box(0,7.44,6.66,8.61,1.84,.49,pink,'plaster');
  crest(k,8.35,6.7,4.32,1.94,ivory,pink);
  sign(k,'CANDY',7.54,6.99,5.51,ivory);
  if (near) for (const s of [-1,0,1]) {
    const x = s*1.67;
    k.ball(x,9.12-.29*Math.abs(s),7.04,.74,.72,.21,s ? gold : ivory,'lit');
    for (const t of sides) box(x+t*.41,9.12-.29*Math.abs(s),7.03,.22,.46,.17,mint,'plain',0,0,t*.32);
  }
  function display(w:number,n:number) {
    for(let i=0; i<n; i++) {
      const col=[mint,pink,lilac,pink][i%4];
      const x=w*((i+.5)/n-.5);
      box(x,5.08,.88,w/n,.14,2.19,col,'plain',0,.57);
      if (near) {
        box(x,4.32,1.77,w/n,.42,.13,col);
        k.ball(x,4.11,1.77,w/n,.49,.15,col,'plaster');
      }
    }
    bay(k,w,4.71,mint,0x58475f,true);
    if(!near) return;
    for(let r=0; r<2; r++) {
      box(0,.98+1.33*r,.12,w-.21,.11,.73,ivory,'wood');
      for(let j=0; j<Math.floor(w/1.03); j++) {
        const x=(j-(Math.floor(w/1.03)-1)/2)*1.03;
        const c=[pink,gold,mint,lilac,ivory][(r+j)%5];
        k.drum(x,1.43+r*1.33,.06,.65,.76,c,'plaster',.65,7);
        k.drum(x,1.84+r*1.33,.06,.65,.11,ivory,'metal',.65,7);
        box(x,1.44+r*1.33,.38,.38,.31,.05,ivory);
      }
    }
  }
  for(const s of sides) {
    box(7.16*s,2.98,6.39,.74,5.88,.75,gold,'plaster');
    box(7.16*s,.84,6.39,.83,1.66,.86,mint,'wood');
    at(s*7.64,0,0,s*right,()=>display(10.43,10));
    at(s*4.22,0,6.41,0,()=>{
      if (!k.open) display(5.77,6);
      else box(0,5.08,.88,5.77,.14,2.19,pink,'plain',0,.57);
    });
    k.drum(s*8.67,.66,7.74,.94,1.22,walnut,'wood',1.31,8);
    k.box(s*8.67,1.82,7.74,.17,1.38,.17,walnut,'wood');
    k.ball(s*8.67,2.89,7.74,2.11,2.16,2.03,0x779935,'leaf');
  }
  box(0,.134,7.81,2.82,.047,1.63,pink);
}

function generalStore(k: Kit) {
  const { box, at, near }=k;
  const brick=0xab674d, cream=0xe5c9ad, blue=0x5791ba;
  pavement(k,0xb5b3ad);
  shell(k,8.65,brick,'brick',walnut);
  service(k,walnut);
  parapet(k,8.68,brick,0x645e5b);
  k.hvac(-4.33,8.77,-1.23,.99);
  for (let i=0; i<4; i++) at(0,0,0,i*right,()=>{
    const w=i%2 ? 12.52 : 15.58,z=i%2?7.63:6.25;
    box(0,7.32,z,w,1.97,.41,cream,'plaster');
    for(const y of [6.24,8.37]) box(0,y,z,w+.32,.26,.7,walnut,'wood');
    if(i===2) return;
    if(!i) sign(k,'SHOP',7.32,z+.33,6.28,0x933d2d);
    for(const s of sides) {
      const x=s*w*.293;
      box(s*(w/2-.43),4.47,z,.83,8.86,.68,brick,'brick');
      box(s*(w/2-.43),.64,z,.92,1.23,.79,0x918b82,'stone');
      if(!i && k.open) continue;
      at(x,0,z+.21,0,()=>{
        bay(k,w*.323,5.81,walnut,0x5a4545,true);
        if(near) {
          box(0,1.03,0,w*.32,.24,.71,cream,'stone');
          for(let j=0; j<4; j++) {
            const u=(j-1.5)*.81;
            box(u,1.79+.18*Math.cos(j),.13,.68,1.29+.36*Math.cos(j),.42,
              [0x679098,0xe7ac4e,0x984338,0xdabcd9][j],'wood');
            box(u,1.78,.36,.51,.22,.08,ivory);
          }
          box(0,3.8,.11,.13,4.03,.13,walnut,'wood');
        }
      });
      if(!i) for(let j=-4; j<=4; j++) {
        const color=j%2 ? ivory : blue;
        box(x+j*.606,5.38,z+1.08,.604,.19,2.31,color,'plain',0,.55);
        if(near) box(x+j*.606,4.58,z+2.01,.604,.49,.13,color);
      }
    }
    if(i%2) box(0,3.17,z,.79,6.34,.73,brick,'brick');
  });
  menu(k,-3.39,8.42);
  if (near) {
    k.drum(-8.66,2.37,8.86,.22,4.67,ink,'metal');
    k.drum(-8.66,.56,8.86,.54,.93,ink,'metal',.31);
    k.drum(-8.66,5.01,8.86,.53,.88,ivory,'lit',.83);
    k.drum(-8.66,5.64,8.86,1.02,.41,ink,'metal',.21);
    planter(k,3,4.36,8.31);
  }
}

function aegean(k: Kit) {
  const { box, at, near, win } = k;
  const chalk=0xf5f2e7, blue=0x385d87, fog=0xd4cdc0;
  pavement(k,0xc7b99f);
  shell(k,5.51,chalk,'plaster',blue);
  box(-1.01,8.52,-1.46,12.41,6.17,8.91,chalk,'plaster');
  box(-3.87,8.52,3.98,6.69,6.17,2.14,chalk,'plaster');
  box(-1.01,11.67,-1.46,12.67,.31,9.13,chalk,'plaster');
  box(-3.87,11.67,3.98,6.86,.31,2.36,chalk,'plaster');
  box(-1.01,11.89,-1.46,12.19,.13,8.63,0xe2dbcf,'pave');
  box(2.48,5.55,4.62,6.58,.22,3.11,fog,'pave');
  box(2.13,7.53,3.05,2.44,4.07,.23,blue,'wood');
  win(-3.91,8.71,5.06,2.06,3.67,blue,0x446185,2);
  for (const s of sides) {
    if (!k.open) at(4.41*s,0,6.13,0,()=>{
      box(0,2.14,0,5.95,4.25,.17,chalk,'plaster');
      win(0,2.71,.12,3.61,2.51,blue,0x566981);
    });
    at(s*7.61,0,0,right*s,()=>win(0,2.85,0,4.86,2.59,blue,0x536279,3));
    at(s<0?-7.22:5.22,0,-1.43,right*s,()=>win(.17,8.41,.03,2.71,4.27,blue,0x61728b,2));
    at(-1.14,0,-5.95,Math.PI,()=>win(2.68*s,8.41,0,2.71,2.86,blue,0x536279));
  }
  service(k,blue);
  box(-4.77,5.47,6.87,6.54,.46,3.55,chalk,'plaster');
  for(const x of [-7.58,-2.14]) {
    box(x,2.72,7.87,.86,5.41,.86,chalk,'plaster');
    box(x,4.51,7.87,1.52,1.57,.82,chalk,'plaster',0,0,.69);
  }
  box(-4.77,6.02,8.53,6.62,.76,.35,chalk,'plaster');
  k.rail(-4.77,6.22,8.53,6.62,1.14,blue);
  at(7.7,0,-1.55,right,()=>k.rail(0,5.4,0,8.88,1.19,blue));
  // Outdoor stairs descend along the apron to the right of the shop door.
  for(let i=0; i<14; i++) {
    const h=(i+1)*.39;
    box(7.46-i*.39,h/2,7.58,.41,h,2.61,chalk,'plaster');
    if(near) box(7.46-i*.39,h+.04,7.58,.42,.09,2.55,fog,'stone');
  }
  k.beam(7.76,.46,8.95,2.09,6.12,8.95,.42,chalk,'plaster');
  box(2.07,5.55,6.84,1.19,.23,1.69,fog,'pave');
  if(!near) return;
  for (const [x,y,z] of [[-6.49,5.66,6.84],[-3.14,5.66,7.01],[6.62,5.56,1.83],[8.65,.12,7.89]]) {
    k.drum(x,y+.43,z,.68,.94,0x99583e,'stone',.99);
    k.ball(x,y+1.31,z,1.41,1.75,1.48,0x47724a,'leaf');
  }
  for (let j=0; j<18; j++) {
    const h = 2+.3*j;
    k.ball(-2.35+.37*Math.sin(j),h,8.41+.36*Math.cos(4*j),.93,1.1,.81,j%3?0xab5388:0x50724a,'leaf');
  }
}

function ski(k: Sculpt) {
  const { box, at, near, face, beam }=k;
  const snow=0xeff4fa, pine=0x975e3e, dark=0x583a29, glass=0x3e5366;
  pavement(k,snow);
  shell(k,4.91,pine,'wood',dark,glass);
  // A steep snow-covered gable and a dormer over the equipment room.
  k.roof(0,4.65,0,14.61,11.53,18.55,snow,'plaster',0,right);
  for (const s of sides) {
    at(0,0,s*7.34,s<0?Math.PI:0,()=>{
      face([[-8.83,4.65,.02],[8.83,4.65,.02],[0,15.77,.02]],pine,'wood');
      box(0,4.77,-.63,17.55,.47,1.74,dark,'wood');
      k.win(0,9.08,.12,5.69,4.13,dark,glass,3);
      for(const t of sides) {
        beam(0,15.72,.17,8.92*t,4.58,.17,.48,dark,'wood');
        beam(t*2.35,4.88,.18,t*2.35,12.64,.18,.24,dark,'wood');
        if(near) beam(0,11.71,.17,3.42*t,7.33,.17,.32,dark,'wood');
      }
    });
    if(!k.open) at(s*4.38,0,6.27,0,()=>bay(k,5.81,4.26,dark,glass));
    box(8.76*s,2.49,0,.56,4.83,14.61,snow,'plaster',0,0,-.17*s);
    for(const z of [-6.11,6.21]) {
      box(7.96*s,2.36,z,1.14,4.56,.36,pine,'wood');
      box(8.23*s,2.37,z, .26,4.61,.39,dark,'wood',0,0,-.16*s);
    }
    if(near) {
      for(const z of [-6.91,-4.41,-1.98,.31,3.42,6.51])
        k.ball(s*8.46,.63,z,2.45,1.42,2.73,snow,'plaster');
      for (let i=0;i<5;i++) {
        const x=(4.93+i*.57)*s;
        const c = [0x385194, 0x295662, 0x973b3a][i%3];
        box(x,2.47,8.34,.38,4.72,.17,c,'metal',0,-.14,.11*s);
        box(x-.21*s,4.21,8.13,.37,.45,.22,ivory,'plain',0,-.14,.11*s);
        box(x,2.31,8.54,.44,.73,.32,ink,'metal');
      }
      box(s*6.09,1.34,8.52,3.61,.29,.41,pine,'wood');
    }
  }
  service(k,dark,glass);
  at(6.51,0,.76,right,()=>{
    k.roof(0,7.66,0,5.91,3.11,4.97,snow,'plaster',0,right);
    face([[-2.35,7.66,2.97],[2.35,7.66,2.97],[0,10.58,2.97]],dark,'wood');
    k.win(0,8.67,2.99,1.6,1.27,dark,glass);
  });
  box(0,6.08,7.61,6.97,1.43,.34,0x44616d,'wood');
  sign(k,'SKI',6.08,7.84,2.82,ivory);
}

function apparel(k: Sculpt) {
  const { box, at, near, face }=k;
  const brick=0xa76550, gray=0x928779, dark=0x3d473d;
  pavement(k);
  shell(k,10.56,brick,'brick',dark);
  parapet(k,10.62,gray,0x776e68);
  service(k,dark);
  for (const s of sides) {
    box(0,5.61,s*6.24,15.65,.51,.46,gray,'stone');
    box(0,10.28,s*6.24,15.92,.51,.51,gray,'stone');
    for(let i=-1; i<=1; i++) at(0,0,s*6.24,s<0?Math.PI:0,()=>{
      k.win(i*4.51,8.16,.06,2.27,3.47,dark,0x354858);
      box(i*4.51,6.39,.11,2.59,.23,.47,gray,'stone');
    });
    if(!k.open) at(s*4.41,0,6.51,0,()=>{
      bay(k,5.86,5.34,dark,0x544d42,true);
      if(near) for(const t of sides) {
        const x=1.28*t, c=s*t>0?0xd4a551:0xdddad3;
        k.drum(x,1.48,.04,.62,1.47,dark,'metal',.34);
        k.drum(x,2.77,.04,1.21,1.65,c,'plaster',1.09);
        for(const a of sides) k.beam(x+.49*a,3.51,.05,x+.89*a,2.63,.19,.38,c,'plaster');
        k.ball(x,3.99,.1,.79,.91,.72,ivory,'plain');
      }
    });
    if(near) {
      planter(k,3,s*5.26,8.16);
      box(s*7.29,5.33,6.38,.22,10.56,.31,silver,'metal');
    }
  }
  at(-7.61,0,0,-right,()=>{
    for (const x of [-2.7,2.7]) for(const y of [2.91,8.03]) k.win(x,y,0,3.12,3.29,dark);
  });
  // An original cut-metal relief, assembled from convex enamel shapes.
  at(7.64,0,0,right,()=>{
    box(0,5.41,.01,12.36,10.74,.22,0xb6b8ae,'stone');
    const rust=0xba673d, charcoal=0x303b43, pale=0xf5e7cc;
    let layer=.15;
    function patch(c:number, points:number[][]) {
      layer+=.019;
      face(points.map(([x,y])=>[x,y,layer]),c,'plaster');
    }
    patch(rust,[[-5,4.6],[2,2.61],[5.62,8.31],[-.65,9.46]]);
    patch(charcoal,[[-3.73,6.62],[.47,3.21],[3.58,8.71],[.36,9.64],[-2.24,8.89]]);
    patch(pale,[[-1.88,5.36],[-.27,4.71],[1.14,6.08],[.97,7.91],[-.74,8.1],[-1.99,7.34]]);
    patch(charcoal,[[-1.89,6.75],[-.88,6.39],[-.55,6.79],[-1.5,6.96]]);
    patch(charcoal,[[-.18,6.81],[.22,6.52],[.94,6.96]]);
    patch(rust,[[-1.43,5.78],[-.75,5.43],[-.21,5.68]]);
    patch(charcoal,[[-5.48,.47],[5.63,.62],[1.4,4.38],[-2.12,3.69]]);
    patch(pale,[[-3.6,.68],[.73,2.21],[-.65,3.74]]);
    if(near) for(let j=0; j<7; j++) {
      k.beam(-5.96,.79+j*1.41,.38,-4.12,2.19+j*1.27,.38,.09,charcoal);
      k.beam(4.28,.97+j*1.31,.38,5.91,2.6+j*1.31,.38,.074,charcoal);
    }
  });
}

function arcadeBar(k: Kit) {
  const { box, at, near, drum }=k;
  const dark=0x3d344a, pink=0xf563a2, blue=0x61d8e6;
  pavement(k,0x5c5466);
  shell(k,6.81,dark,'metal',ink,0x6a3d6c);
  service(k,dark);
  parapet(k,6.84,ink,0x706775);
  k.hvac(-4.63,6.97,-3.36,.91);
  for(let i=0;i<3;i++) {
    const s=i===2?-1:1;
    const side=i>0;
    at(side?7.68*s:0,0,side?0:6.23,side?right*s:0,()=>{
      const w=side?12.26:15.41;
      box(0,5.57,.11,w,2.52,.68,dark,'metal');
      for(const y of [4.51,6.57]) box(0,y,.49,w,.117,.17,blue,'lit');
      sign(k,'ARCADE',5.51,.54,8.42,pink);
      for(const t of sides) {
        const x=(w/2-2.94)*t;
        if(!side && !k.open) box(x,2.89,.03,5.46,3.11,.16,0x774479,'glass');
        if(side) box(x,2.82,.12,5.87,3.09,.24,0x754676,'glass');
        box(x,.88,.29,5.43,1.59,.61,dark,'metal');
        box(x,1.78,.76,5.56,.22,1.67,pink,'lit');
        if(near) for(const d of sides) {
          const cx=x+d*1.18;
          drum(cx,.71,1.77,.21,1.24,silver,'metal');
          drum(cx,.18,1.77,.73,.18,ink,'metal');
          drum(cx,1.42,1.77,.97,.22,dark,'metal');
          drum(cx,1.57,1.77,.91,.13,pink,'plain');
        }
      }
    });
  }
  for (const s of sides) {
    // Chamfered corner screens and vertical blade signs.
    at(7.49*s,0,6.19,.785*s,()=>{
      box(0,3.56,.82,2.39,6.89,.71,dark,'metal');
      for (const y of [1.71,4.71,5.55,6.43]) box(0,y,1.24,2.33,.14,.12,y<2?pink:blue,'lit');
    });
    at(s*8.52,0,-5.37,0,()=>{
      box(0,6.21,0,1.71,6.56,.57,dark,'metal');
      for(const t of sides) box(.84*t,6.22,.31,.095,6.46,.1,pink,'lit');
      for(let j=0;j<4;j++) sign(k,'PLAY'[j],8.36-j*1.45,.38,.72,pink);
      if(near) for(const y of [3.81,6.44]) box(-s*.88,y,0,1.47,.13,.21,silver,'metal');
    });
  }
}

// Exposed counters are removed when the standard interactive room is loaded.
function techCube(k: Kit) {
  const { box, near, at }=k;
  const steel=0x343b44, white=0xe6e7ea;
  box(0,.12,0,15.58,.24,12.76,white,'pave');
  // Slim structural mullions run unbroken from floor to the glass roof.
  for(let i=0;i<4;i++) at(0,0,0,i*right,()=>{
    const z=i%2 ? 7.61 : 6.22, w=i%2 ? 12.62 : 15.36;
    box(0,10.43,z,w,.21,.23,steel,'metal');
    if(i===0) for(const t of sides) box(t*(w+2.8)/4,.29,z,(w-2.8)/2,.21,.23,steel,'metal');
    else box(0,.29,z,w,.21,.23,steel,'metal');
    box(w/2-.06,5.32,z,.17,10.36,.17,steel,'metal');
    if (i===2 || i===3) {
      box(0,5.29,z-.18,w-.31,10.32,.14,0xa7bbc9,'glass');
      if(near) for(const h of [2.83,6.86]) box(0,h,z-.04,w,.11,.14,silver,'metal');
    }
    if(near) {
      for(const s of sides) box(s*w*.21,5.29,z,.071,10.26,.084,silver,'metal');
      box(0,9.43,z-.31,w-.63,.073,.19,ivory,'lit');
    }
    if(i===2 || i===3) return;
    box(0,8.63,z-.13,w-.24,3.38,.13,0x9bb7cb,'glass');
    box(0,6.91,z,w,.08,.19,silver,'metal');
  });
  for (const s of sides) box(0,10.36,5.44*s,15.01,.12,1.29,0x819fb4,'glass');
  if (near) for(const s of sides) box(7.14*s,10.36,0,.68,.12,9.61,0x89a1b5,'glass');
  if(near) for(const x of [-3.23,3.23]) box(x,10.41,0,.07,.07,12.31,silver,'metal');
  if (k.open) return;
  slidingDoor(k,steel,0x91a9b5);
  for (const s of sides) {
    box(1.33*s,3.52,6.04,.094,6.81,.12,steel,'metal');
    at(s<0?-6.34:0,0,s<0?0:-4.98,s<0?right:0,()=>{
      box(0,3.49,0,10.4,6.47,1.89,white,'metal');
      if(!near) return;
      for(let j=0;j<3;j++){
        const y=1.18+1.51*j;
        box(0,y+.61,.97,9.89,1.32,.11,0xacb4ba,'metal');
        box(0,y,1.31,10,.17,.81,white,'metal');
        box(0,y+1.18,1.22,9.86,.08,.29,ivory,'lit');
        for(let l=0;l<9;l++) {
          const x=(l-4)*1.07;
          box(x,y+.51,1.31,.53,.78,.26,steel,'metal',0,-.17);
          box(x,y+.51,1.46,.42,.61,.09,l%2?0x476387:0x505973,'lit',0,-.17);
        }
      }
    });
    box(s*3.86,1.29,1.46,2.77,2.14,6.58,white,'metal');
    box(s*3.86,2.39,1.46,3.05,.17,6.88,0xf6f5f2,'plaster');
    if(near) for(let j=0;j<4;j++) {
      const z=3.79-1.55*j;
      box(s*3.86,2.61,z,1.39,.14,.95,silver,'metal');
      box(s*3.86,3.14,z-.34,1.39,1.08,.12,steel,'metal',0,-.27);
      box(s*3.86,3.17,z-.26,1.21,.86,.06,0x377ca3,'lit',0,-.27);
    }
  }
}

function gallery(k: Kit) {
  const { box, near, at }=k;
  const stone=0xb6b5b1, white=0xe7e6df;
  box(0,.12,0,17.92,.24,15.71,0x9d9791,'concrete');
  box(0,8.41,0,17.97,2.76,15.71,stone,'concrete');
  box(0,9.84,0,16.93,.16,14.71,0xcfcecb,'pave');
  for(const s of sides) {
    box(0,10.13,s*7.61,17.96,.79,.51,stone,'concrete');
    box(s*8.74,10.13,0,.51,.79,14.74,stone,'concrete');
  }
  // Two perpendicular floating gallery walls leave the corner open.
  box(-7.93,3.57,0,1.74,7.12,15.54,stone,'concrete');
  box(0,3.57,-7.01,17.78,7.12,1.64,stone,'concrete');
  box(7.87,3.62,-2.62,1.95,7.14,7.61,white,'concrete');
  box(-2.87,3.62,5.69,2.83,7.14,.83,white,'concrete');
  box(2.87,3.62,5.69,2.83,7.14,.83,white,'concrete');
  box(0,5.14,5.69,3.24,3.98,.83,white,'concrete');
  if(!k.open) slidingDoor(k,0x7d7772,0x8d99a1);
  if(!near) return;
  // Concrete formwork tie holes, expansion joints and a rear loading door.
  for(const s of [-1,1]) at(s<0?-8.81:0,0,s<0?0:-7.84,s<0?-right:Math.PI,()=>{
    const w=s<0?15.51:17.81;
    for(let i=0;i<5;i++){
      const x=w*(i-2)/5;
      if(i) box(x-w/10,3.68,.016,.047,6.61,.07,0x8c8987,'concrete');
      for(const t of sides) for(const y of [1.01,3.42,6.06])
        box(x+t*.89,y,.031,.083,.086,.07,0x7d7772,'metal');
    }
    if(s>0) {
      box(-3.17,2.01,.12,3.53,3.79,.21,0x777777,'metal');
      for(const t of sides) box(-3.17+t*.83,2.01,.24,1.58,3.48,.13,stone,'metal');
      box(-3.17,4.04,.26,2.32,.19,.53,ivory,'lit');
    }
  });
  for (const z of [-5,3.32,7.04]) box(0,7.01,z,14.38,.11,.14,ivory,'lit');
  for (let i=0;i<2;i++) at(i?0:-7,0,i?-6.19:0,i?0:right,()=>{
    for(const s of sides) {
      box(s*3.42,3.83,.18,4.23,4.16,.19,white,'plaster');
      box(s*3.42,3.91,.29,3.64,3.47,.11,s>0?0x264f60:0xc4915a,'plaster');
      k.ball(s*3.11,4.21,.36,1.86,1.74,.19,s>0?0xc2854c:0x384f54,'plaster');
      box(s*3.34,3.39,.59,3.23,.57,.082,white,'plaster',0,0,.41*s);
    }
  });
  at(6.11,0,4.24,-.31,()=>{
    box(0,1.09,0,1.74,1.79,1.74,white,'concrete');
    for(let i=0;i<4;i++) box(0,2.43+i*.72,0,1.73,.79,.94,0x785337,'metal',.51*i);
  });
}

function skateCourt(k: Sculpt) {
  const { box, near, at, face, beam }=k;
  const stone=0x98948f, gray=0x6a6563, white=0xe0d5c6;
  box(0,.12,0,18.34,.24,17.21,stone,'concrete');
  box(0,5.68,-8.25,18.49,11.27,.53,stone,'concrete');
  box(-8.98,5.68,0,.51,11.27,17.07,stone,'concrete');
  const radius=4.83, n=near ? 19 : 6;
  const arc=(i:number,x:number):Point => {
    const a=right*i/n;
    return [x,.25+radius*(1-Math.cos(a)),-2.97-radius*Math.sin(a)];
  };
  for(let i=0;i<n;i++) {
    face([arc(i,-8.69),arc(i,8.89),arc(i+1,8.89),arc(i+1,-8.69)],0xb1aaa3,'concrete');
    const end=arc(i+1,8.89);
    face([arc(i,8.89),[8.89,.23,-7.95],end],gray,'concrete');
  }
  box(.1,5.12,-7.88,17.94,.18,.41,silver,'metal');
  box(8.99,2.67,-5.56,.36,4.91,5.08,stone,'concrete');
  box(5.02,.73,1.89,6.23,.98,1.91,gray,'concrete',-.21);
  box(5.02,1.26,1.89,6.38,.12,2.05,silver,'metal',-.21);
  // A low sliding steel-and-glass gate keeps the court open to the sky.
  if(!k.open) slidingDoor(k,ink,0x6593a3);
  for(const s of sides) {
    box(s*1.41,1.68,6.04,.18,3.21,.22,ink,'metal');
    box(s*5.13,.53,6.03,7.37,.59,.56,stone,'concrete');
    k.rail(s*5.13,.82,6.03,7.37,1.11,ink);
  }
  // Hand-drawn polygons in the style of layered spray paint.
  function graffiti(y:number,z:number,colors:number[]) {
    for(let i=0;i<5;i++) {
      const x=(i-2)*2.59, offset=.24*Math.sin(i*1.81);
      const shape=[[ -1.32,-1.23 ], [.35,-1.39], [1.71,-.26], [.91,1.63], [-1.57,.91]];
      for(let l=0;l<(near?3:2);l++) {
        const r=[1.17,1,.71][l];
        face(shape.map(([u,v])=>[x+u*r,y+v*r+offset,z+(i*3+l)*.027]),l===0?ink:colors[l-1],'plaster');
      }
      if(near) {
        const d=z+(i*3+3)*.027;
        beam(x-1,y+.91,d,x+.49,y+.63,d,.16,white);
        beam(x+.49,y+.63,d,x-.56,y-.73,d,.26,ink);
        beam(x-.56,y-.73,d,x+.81,y-.49,d,.24,ink);
        for(let j=0;j<3;j++) box(x+.21*j,y-1.61,d,.046,.68+.64*Math.cos(j),.041,colors[0]);
      }
    }
  }
  graffiti(8.02,-7.95,[0xa94732,0xc79946]);
  at(-8.71,0,0,right,()=>graffiti(7.15,.01,[0x5487a7,0xca7ead]));
  if(!near) return;
  for(const s of sides) {
    box(8.98,1.48,s*2.88,.17,2.61,.17,ink,'metal');
    box(-6.34+s*1.76,.92,1.31,.16,1.5,.16,silver,'metal');
  }
  // Buttresses brace each free-standing wall along the outer perimeter.
  for (const t of [-1,1]) at(t<0?-9.24:0,0,t<0?0:-8.53,t<0?-right:Math.PI,()=>{
    for(const x of [-7.56,-3.78,0,3.78,7.56]) {
      box(x,5.03,.22,.52,10.01,.52,gray,'concrete');
      box(x,.49,.28,.96,.93,.87,stone,'concrete');
    }
    box(0,10.09,.17,16.91,.37,.45,gray,'concrete');
    for(let j=0;j<5;j++) box(-3.02+j*1.52,4.81,.15,1.09,2.13,.14,j%2?0xa86642:white,'plaster',0,0,-.31);
  });
  box(-6.34,1.71,1.31,4.31,.15,.15,ink,'metal');
  box(8.98,2.77,.24,.14,.11,6.87,ink,'metal');
}
export const retail: Record<string, (k: Sculpt) => void> = {
  'shop:0:3': market,
  'shop:0:4': taco,
  'shop:1:3': bakery,
  'shop:1:2': neon,
  'shop:4:1': conservatory,
  'shop:4:3': jeweller,
  'shop:5:2': vinyl,
  'shop:1:4': container,
  'shop:1:1': florist,
  'shop:4:2': autoParts,
  'shop:4:4': beach,
  'shop:3:0': tea,
  'normal:shop_small': sweets,
  'normal:shop_medium': generalStore,
  'shop:3:1': aegean,
  'shop:3:2': ski,
  'shop:4:0': apparel,
  'shop:5:0': arcadeBar,
  'shop:0:0': techCube,
  'shop:3:4': gallery,
  'shop:0:2': skateCourt,
};
