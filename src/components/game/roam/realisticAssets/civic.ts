import type { Sculpt as Kit, Skin } from './kit';

// The services sheet is indexed by service and upgrade level. Each plan is
// dimensioned independently of the size of its image in the atlas.
const chalk = 0xf1eddf, buff = 0xd4c4a8, stone = 0xb8b3a5, trim = 0xede0c6;
const brick = 0xaa5440, oxblood = 0x813c32, slate = 0x494958, zinc = 0x82878b;
const steel = 0x354555, gold = 0xd9a94c, night = 0xffdc95, verdigris = 0x568378;
const blue = 0x274675, grass = 0x779050, signal = 0xc52c26;
const pi = Math.PI;
const sides = [-1, 1];

// A shallow raised plaza gives a level route to the street, without steps.
function site(k: Kit, half: number, x: number, front: number, width: number, hard = false) {
  k.box(0, .074, 0, half * 2 - .24, .148, half * 2 - .24, hard ? 0x858585 : grass, hard ? 'concrete' : 'grass');
  const end = half - .12;
  k.box(x, .211, (end + front) / 2, width, .138, end - front, 0xccc6b6, 'pave');
  if (k.near) for (const s of sides) k.box(x + s * (width + .18) / 2, .22, (end + front) / 2, .18, .16, end - front, chalk);
}

function bed(k: Kit, x: number, z: number, w: number, d = 1.15) {
  k.box(x, .66, z, w, .88, d, 0x527338, 'leaf');
  if (!k.near) return;
  k.box(x, .37, z, w + .32, .42, d + .32, buff, 'stone');
  const n = Math.ceil(w / 1.3);
  for (let i = 0; i < n; i++) {
    k.ball(x - w / 2 + w * (i + .5) / n, 1.05, z, w / n * 1.32, .8 + .26 * (i % 3), d * 1.16,
      [0x63833c, 0x77953d, 0x5d762b][i % 3], 'leaf');
  }
}

// Clear span 2.4 x 3.36. The sill and the interior finished floor are at .28.
// The open version actually removes the wall and both leaves below the lintel.
function lobby(k: Kit, x: number, z: number, w: number, d: number, h: number, paint: number, skin: Skin, frame = steel) {
  const { box, near, open } = k;
  if (open) {
    box(x, .21, z - d / 2, w, .14, d, buff, 'pave');
    box(x, 2.29, z - d + .18, w, 4.02, .36, paint, skin);
    box(x, (h + 4.3) / 2, z - d / 2, w, h - 4.3, d, paint, skin);
    box(x, 3.97, z - .18, w, .66, .36, paint, skin);
    for (const s of sides) {
      box(x + s * (w - .25) / 2, 2.29, z - d / 2, .25, 4.02, d - .72, paint, skin);
      const span = (w - 2.4) / 2;
      box(x + s * (1.2 + span / 2), 1.96, z - .18, span, 3.36, .36, paint, skin);
    }
    if (near) {
      box(x, 4.26, z - d / 2, 1.7, .09, d * .55, night, 'lit');
      box(x, 1.96, z - d + .39, w - .8, 3.36, .08, trim, 'plaster');
    }
  } else {
    k.box(x, (h + .14) / 2, z - d / 2, w, h - .14, d, paint, skin);
    box(x, 1.96, z + .08, 2.4, 3.36, .16, 0x4a6b80, 'glass');
    if (near) {
      box(x, 1.96, z + .19, .09, 3.36, .1, frame, 'metal');
      box(x, .41, z + .18, 2.4, .26, .08, frame, 'metal');
      box(x, 2.91, z + .18, 2.4, .115, .085, frame, 'metal');
      box(x, 1.48, z + .225, 2.32, .065, .018, chalk);
      for (const s of sides) box(x + s * .19, 1.42, z + .245, .045, .55, .1, gold, 'metal');
    }
  }
  for (const s of sides) box(x + s * 1.3, 1.96, z + .13, .2, 3.36, .35, frame, 'metal');
  box(x, 3.79, z + .13, 2.8, .3, .35, frame, 'metal');
  if (near) {
    box(x, 3.71, z + .322, 1.8, .075, .05, night, 'lit');
    box(x, .21, z + .25, 2.4, .14, .52, stone, 'stone');
  }
}

function parapet(k: Kit, x: number, y: number, z: number, w: number, d: number, c = trim) {
  const { box, near } = k;
  box(x, y + .09, z, w + .11, .18, d + .11, 0x706f73, 'concrete');
  for (const s of sides) {
    box(x, y + .345, z + s * (d - .23) / 2, w + .13, .69, .36, c, 'stone');
    box(x + s * (w - .23) / 2, y + .345, z, .36, .69, d - .59, c, 'stone');
  }
  if (!near) return;
  box(x, y - .125, z, w + .32, .24, d + .32, c, 'stone');
  for (const s of sides) {
    box(x, y + .76, z + s * (d - .23) / 2, w + .33, .14, .56, chalk);
    box(x + s * (w - .23) / 2, y + .76, z, .56, .14, d - .79, chalk);
  }
}

function row(k: Kit, n: number, x: number, y: number, z: number, step: number, w: number, h: number, frame = chalk) {
  for (let i = 0; i < n; i++) {
    const u = x + (i - (n - 1) / 2) * step;
    k.win(u, y, z, w, h, frame, 0x547285, 2);
    if (k.near) k.box(u, y - h / 2 - .065, z + .12, w + .33, .16, .43, trim, 'stone');
  }
}

function badge(k: Kit, x: number, y: number, z: number, color: number) {
  // Raised octagonal enamel plaque and star.
  k.at(x, y, z, 0, () => {
    k.box(0, 0, .1, 1, 1, .2, gold, 'metal', 0, 0, pi / 4);
    k.box(0, 0, .21, .85, .85, .11, color, 'metal', 0, 0, pi / 4);
    if (k.near) for (let i = 0; i < 3; i++)
      k.box(0, 0, .29 + .012 * i, .79, .15, .06, gold, 'metal', 0, 0, i * pi / 3);
  });
}

function precinct(k: Kit) {
  const { box, at, near } = k;
  site(k, 10, 0, 5, 4.4);
  lobby(k, 0, 5, 15, 11, 9.7, 0x9d5241, 'brick', blue);
  parapet(k, 0, 9.7, -.5, 15, 11);
  for (const s of sides) {
    bed(k, s * 4.9, 6.1, 4.6);
    box(s * 2.03, 4.9, 5.18, .67, 9.46, .52, oxblood, 'brick');
    box(s * 4.59, .66, 5.06, 5.79, .97, .21, buff, 'stone');
    at(s * 7.5, 0, -.5, s * pi / 2, () => {
      for (const y of [2.78, 7.28]) row(k, 3, 0, y, 0, 3.21, 1.32, 2.15);
    });
  }
  at(0, 0, -6, pi, () => {
    for (const y of [2.78, 7.28]) row(k, 5, 0, y, 0, 2.88, 1.36, 2.15);
  });
  box(0, 4.99, -.5, 15.26, .23, 11.27, buff, 'stone');
  for (const y of [2.78, 7.28]) for (const s of sides) row(k, 2, s * 4.79, y, 5, 2.36, 1.28, 2.15);
  k.win(0, 7.28, 5, 2.06, 2.27, trim, 0x42647c, 2);
  box(0, 4.03, 5.57, 4.25, .31, 1.6, trim, 'stone');
  box(0, 4.75, 5.25, 3.27, 1.14, .37, blue, 'metal');
  badge(k, 0, 4.82, 5.43, blue);
  k.hvac(3.83, 9.88, -2.63, 1.28);
  if (!near) return;
  for (const s of sides) {
    box(s * 2.03, 9.15, 5.24, .93, .3, .64, trim, 'stone');
    box(s * 1.8, 2.72, 5.56, .28, .71, .31, night, 'lit');
    box(s * 1.8, 3.11, 5.56, .41, .12, .41, steel, 'metal');
    k.tree(s * 7.65, .15, -7.52, 4.65);
    k.drum(-4.3 + .62 * s, 10.65, .8, .36, 1.54, zinc, 'metal');
    k.drum(-4.3 + .62 * s, 11.41, .8, .62, .14, steel, 'metal');
    box(s * 7.48, 4.74, 4.29, .21, 9.1, .24, zinc, 'metal');
  }
}

function helipad(k: Kit, x: number, y: number, z: number, d: number) {
  const { drum, box, near } = k;
  drum(x, y + .08, z, d, .16, 0x5b6468, 'concrete', d, near ? 32 : 12);
  drum(x, y + .18, z, d * .83, .04, gold, 'plain', d * .83, near ? 32 : 12);
  drum(x, y + .205, z, d * .788, .025, 0x5b6468, 'concrete', d * .788, near ? 32 : 12);
  for (const s of sides) box(x + s * d * .129, y + .23, z, d * .068, .04, d * .46, chalk, 'lit');
  box(x, y + .23, z, d * .203, .04, d * .068, chalk, 'lit');
  if (near) for (let i = 0; i < 8; i++) {
    const a = i * pi / 4;
    drum(x + Math.cos(a) * d * .456, y + .185, z + Math.sin(a) * d * .456, .14, .1, night, 'lit', .12, 6);
  }
}

function airPrecinct(k: Kit) {
  const { at, box, near } = k;
  site(k, 10, 0, 4, 5, true);
  lobby(k, 0, 4, 4.94, 11.1, 13.79, 0xe7dccc, 'stone', steel);
  // Double-height glass staircase, set forward of the lower brick wings.
  box(0, 8.86, 4.12, 4.39, 8.57, .38, steel, 'metal');
  for (const y of [6.68, 10.91]) k.win(0, y, 4.32, 4.04, 3.95, zinc, 0x476c82, 4);
  box(0, 4.28, 4.67, 5.15, .32, 1.78, zinc, 'metal');
  for (const s of sides) {
    const x = s * 5.4;
    box(x, 4.72, -2.14, 5.86, 9.14, 9.9, brick, 'brick');
    box(x, 4.8, -2.14, 5.96, .31, 10.03, trim, 'stone');
    box(x, 1.02, -2.14, 6.04, 1.7, 10.08, chalk, 'stone');
    bed(k, x, 3.98, 4.74);
    if (s === 1) box(x, 10.49, -2.14, 5.86, 2.4, 9.9, 0x537589, 'glass');
    const top = s === 1 ? 11.69 : 9.29;
    parapet(k, x, top, -2.14, 5.86, 9.9);
    for (const y of [3.3, 7.01]) {
      row(k, 2, x, y, 2.81, 2.44, 1.48, 2.12, steel);
      at(s * 8.33, y, -2.14, s * pi / 2, () => row(k, 3, 0, 0, 0, 2.79, 1.88, 2.12, steel));
      if (near) at(x, y, -7.09, pi, () => row(k, 2, 0, 0, 0, 2.45, 1.65, 2.12));
    }
    if (near) {
      box(2.5 * s, 6.98, 3.35, .29, 13.56, 1.82, chalk, 'stone');
      box(s * 1.74, 2.49, 4.16, .37, 1.17, .24, night, 'lit');
      for (let i = 0; i < 3; i++) box(s * (2.68 + i * 3.05), .157, 7.69, .09, .018, 3.72, chalk);
    }
  }
  parapet(k, 0, 13.79, -1.55, 4.94, 11.1, chalk);
  box(5.53, 12.49, -1.84, 6.17, .41, 7.23, stone, 'concrete');
  helipad(k, 5.53, 12.695, -1.84, 6.1);
  k.hvac(-5.41, 9.47, -3.27);
  badge(k, -5.42, 5, 3.01, blue);
  if (!near) return;
  for (const y of [2.8, 6.63, 10.9]) at(0, y, -7.11, pi, () => row(k, 2, 0, 0, 0, 1.89, 1.39, 2.34));
  for (const s of sides) at(2.47 * s, 10.93, -1, s * pi / 2, () => row(k, 3, 0, 0, 0, 2.74, 1.8, 1.76));
  for (const z of [-5.6, -2.2, 1.2]) box(8.35, 10.46, z, .16, 2.27, .15, zinc, 'metal');
  k.drum(-8.19, 4.64, 5.27, .105, 9, zinc, 'metal');
  box(-7.09, 8.3, 5.27, 2.2, 1.22, .06, blue);
  box(-7.09, 7.95, 5.29, 2.2, .13, .08, chalk);
}

function bay(k: Kit, x: number, z: number, w: number, h: number) {
  const { box, near } = k;
  box(x, .27 + h / 2, z + .08, w, h, .16, 0x512625, 'metal');
  box(x, .19 + h / 2, z + .14, w - .38, h - .18, .16, 0xb72720, 'metal');
  for (const s of sides) box(x + s * (w / 2 + .13), .25 + h / 2, z + .2, .26, h, .48, buff, 'stone');
  box(x, h + .42, z + .2, w + .69, .35, .58, trim, 'stone');
  const eye = h * .675;
  if (!near) {
    box(x, eye, z + .24, w * .89, h * .14, .061, steel, 'glass');
    return;
  }
  for (let i = 1; i < 9; i++) {
    const y = .2 + (h - .22) * i / 9;
    if (Math.abs(y - eye) > .082 * h) box(x, y, z + .232, w - .39, .041, .057, oxblood, 'metal');
  }
  for (let i = -1; i <= 1; i++) {
    box(x + i * w * .28, eye, z + .231, w * .243, h * .139, .04, steel, 'metal');
    box(x + i * w * .28, eye, z + .271, w * .218, h * .115, .047, 0x386077, 'glass');
  }
  box(x, .38, z + .234, w - .38, .23, .052, steel, 'metal');
  for (const s of sides) {
    box(x + s * (w / 2 + .14), h - .34, z + .49, .23, .58, .12, signal, 'lit');
    if (z !== 0) box(x + s * (w / 2 - .22), .303, z + (z > 5 ? 2 : 2.61), .107, .026, z > 5 ? 3.64 : 4.44, chalk);
  }
}

function fireHouse(k: Kit) {
  const { at, box, near } = k;
  site(k, 10, .45, 4, 14.3);
  box(-1.9, 3.61, -1.67, 10.96, 6.93, 13.2, 0xae634a, 'brick');
  lobby(k, 5.4, 4, 3.64, 10.6, 5.3, brick, 'brick', oxblood);
  parapet(k, 5.4, 5.3, -1.3, 3.64, 10.6);
  parapet(k, -1.9, 7.07, -1.67, 10.96, 13.2);
  bay(k, -1.9, 4.93, 6.19, 4.93);
  box(-1.9, 6.63, 5.11, 10.99, 2.37, .59, brick, 'brick');
  // Brick false front, stepped shoulders below a shallow segmental cap.
  for (const s of sides) {
    box(-1.9 + 4.97 * s, 4, 5.09, .93, 7.52, 1, brick, 'brick');
    box(-1.9 + 4.97 * s, .88, 5.11, 1.03, 1.27, 1.08, buff, 'stone');
    box(-1.9 + 4.97 * s, 7.78, 5.11, 1.16, .37, 1.15, chalk, 'stone');
    box(-1.9 + 2.56 * s, 7.41, 5.11, 4.19, 1.32, .59, brick, 'brick', 0, 0, -s * .215);
    box(-1.9 + 2.56 * s, 8.19, 5.13, 4.15, .26, .83, trim, 'stone', 0, 0, -s * .215);
  }
  box(-1.9, 7.79, 5.11, 1.35, 1.42, .61, brick, 'brick');
  box(-1.9, 8.61, 5.13, 1.45, .26, .84, trim, 'stone');
  box(-1.9, 5.81, 5.27, 10.93, .26, .81, buff, 'stone');
  badge(k, -1.9, 6.91, 5.41, signal);
  k.hvac(-1.28, 7.25, -5.31, 1.3);
  at(-7.38, 0, -1.67, -pi / 2, () => row(k, 3, 0, 3.95, 0, 3.43, 1.93, 2.1, steel));
  at(7.22, 0, -1.3, pi / 2, () => row(k, 2, 0, 2.59, 0, 4.11, 1.72, 2.12));
  at(-1.9, 0, -8.27, pi, () => row(k, 3, 0, 3.95, 0, 3.02, 2, 2.1, steel));
  if (!near) return;
  for (const s of sides) {
    const x = -1.9 + s * 4.37;
    k.drum(x, 1.04, 6.13, .29, 1.53, signal, 'metal');
    k.drum(x, 1.58, 6.13, .31, .224, chalk, 'metal');
    k.drum(5.41, 6.11, -2.01 + .61 * s, .48, 1.26, zinc, 'metal');
    k.drum(5.41, 6.71, -2.01 + .61 * s, .65, .14, steel, 'metal');
  }
  box(5.4, 4.13, 4.47, 3.39, .25, 1.46, 0x793f36, 'metal');
  box(5.4, 4.02, 4.94, 2.59, .08, .1, night, 'lit');
  bed(k, -8.62, 4.16, 1.14);
  bed(k, 8.44, 2.86, 1.22);
}

function fireCommand(k: Kit) {
  const { box, at, near } = k;
  site(k, 10, 0, 2.1, 18.75);
  lobby(k, 0, 3, 3.04, 11.6, 8.16, brick, 'brick', oxblood);
  for (const s of sides) {
    box(s * 3.49, 4.155, -2.8, 3.94, 8.01, 11.6, brick, 'brick');
    box(s * 7.4, 2.86, -3.1, 3.88, 5.42, 10.4, 0x995240, 'brick');
    parapet(k, s * 7.4, 5.57, -3.1, 3.88, 10.4);
    bay(k, s * 3.45, 3, 3.08, 4.37);
    bay(k, s * 7.4, 2.1, 2.91, 4.09);
    k.win(s * 3.45, 6.47, 3, 2.33, 1.26, trim, 0x5a7181, 3);
    box(s * 5.25, 4.1, 3.19, .67, 7.89, .66, brick, 'brick');
    box(s * 5.25, 1.02, 3.23, .86, 1.47, .77, buff, 'stone');
    at(s * 9.34, 0, -3.1, s * pi / 2, () => row(k, 3, 0, 3.07, 0, 2.9, 1.68, 1.61, stone));
    if (near) {
      at(s * 5.46, 0, -2.8, s * pi / 2, () => row(k, 4, 0, 7.03, 0, 2.55, 1.66, 1.15, steel));
      k.hvac(s * 7.4, 5.75, -5.63, .85);
      box(s * 1.57, 2.33, 3.36, .35, 4.26, .66, trim, 'stone');
    }
  }
  // Standing-seam barrel vault. The brick tympanum steps follow the underside
  // of the rolled roof. Fewer panels are sufficient at district scale.
  const n = near ? 16 : 6;
  const arch = (x: number) => 8.13 + 1.44 * (1 - (x / 5.61) ** 2);
  for (let i = 0; i < n; i++) {
    const a = i * 11.34 / n - 5.67, b = a + 11.34 / n;
    const dy = arch(b) - arch(a), roll = Math.atan2(dy, b - a);
    const mid = (a + b) / 2, rise = arch(mid);
    box(mid, rise, -2.75, Math.hypot(dy, b - a) + .049, .31, 12.62, slate, 'metal', 0, 0, roll);
    box(mid, (rise + 7.59) / 2, -2.8, b - a, rise - 7.59, 11.59, brick, 'brick');
    if (near) {
      box(a, arch(a) + .165, -2.75, .057, .108, 12.61, zinc, 'metal');
      box(mid, rise, 3.58, Math.hypot(dy, b - a) + .024, .317, .12, trim, 'stone', 0, 0, roll);
    }
  }
  at(0, 0, -8.6, pi, () => {
    row(k, 4, 0, 2.86, 0, 2.54, 1.43, 1.99);
    row(k, 4, 0, 6.41, 0, 2.54, 1.43, 1.79);
  });
  box(0, 5.24, 3.25, 10.65, .31, .67, trim, 'stone');
  box(0, 4.06, 3.65, 3.41, .26, 1.76, oxblood, 'metal');
  badge(k, 0, 7.09, 3.17, signal);
  if (!near) return;
  for (const s of sides) {
    box(s * 1.34, 6.92, 3.17, .27, .73, .24, night, 'lit');
    for (let i = 0; i < 3; i++)
      box(s * 5.32, .336, 5.25 + 1.69 * i, .35, .05, 1.67, 0xedbc5f, 'plain', s * .47);
    k.drum(s * 5.32, 1.04, 4.15, .29, 1.53, signal, 'metal');
    k.drum(s * 5.32, 1.58, 4.15, .31, .224, chalk, 'metal');
  }
}

function hospitalSign(k: Kit, x: number, y: number, z: number, size: number) {
  k.box(x, y, z + .185, size, size, .37, chalk, 'metal');
  k.box(x, y, z + .4, size * .82, size * .28, .14, signal, 'lit');
  k.box(x, y, z + .407, size * .28, size * .82, .15, signal, 'lit');
}

function clinic(k: Kit) {
  const { box, at, near } = k;
  site(k, 20, 0, 1, 7.5);
  lobby(k, 0, 1, 11, 16, 5.35, 0xf0e7ce, 'plaster', verdigris);
  box(-10.5, 2.75, -2.5, 10, 5.21, 25, chalk, 'plaster');
  box(10.5, 2.75, -7, 10, 5.21, 16, 0xe9e1d3, 'plaster');
  parapet(k, 0, 5.35, -7, 11, 16, 0xac5949);
  parapet(k, -10.5, 5.35, -2.5, 10, 25, 0xac5949);
  parapet(k, 10.5, 5.35, -7, 10, 16, 0xac5949);
  for (const s of sides) {
    k.win(s * 2.94, 2.45, 1, 2.73, 2.93, steel, 0x508592, 2);
    box(s * 3.48, 2.14, 4.86, .28, 4.04, .28, verdigris, 'metal');
    box(s * 3.48, .65, 4.86, .61, .93, .61, buff, 'stone');
    at(s * 15.5, 0, s < 0 ? -2.5 : -7, s * pi / 2, () => {
      row(k, s < 0 ? 5 : 3, 0, 2.76, 0, 4.49, 2.88, 2.4, verdigris);
    });
    k.hvac(10.32 * s, 5.53, -8.51, 1.57);
    box(s * 10.5, .76, s < 0 ? 10.13 : 1.13, 10.1, 1.19, .29, brick, 'brick');
    box(s * 10.5, 4.74, s < 0 ? 10.13 : 1.13, 10.1, .61, .29, brick, 'brick');
  }
  box(0, 4.29, 3.27, 8.53, .42, 4.95, verdigris, 'metal');
  box(0, 4.52, 3.27, 8.7, .14, 5.12, zinc, 'metal');
  if (near) box(0, 4.07, 4.62, 5.96, .081, .31, night, 'lit');
  row(k, 2, -10.49, 2.85, 10.27, 4.26, 3.25, 2.89, steel);
  row(k, 2, 10.49, 2.85, 1.27, 4.26, 3.25, 2.89, steel);
  at(0, 0, -15, pi, () => row(k, 7, 0, 2.74, 0, 4.31, 2.43, 2.17, verdigris));
  at(-5.5, 0, 5.8, pi / 2, () => row(k, 2, 0, 2.67, 0, 3.68, 2.56, 2.39, steel));
  hospitalSign(k, -10.49, 5.11, 10.38, 2.58);
  bed(k, -10.57, 11.46, 8.01);
  bed(k, 10.54, 2.42, 8.01);
  // Ambulance pull-in and striped parking bays stop short of the walkway.
  box(11.13, .169, 12.22, 14.33, .064, 14.56, 0x777775, 'concrete');
  box(11.13, .217, 8.16, 14.31, .035, 6.01, 0x92908b, 'concrete');
  for (let i = 0; i < 5; i++) box(4.41 + i * 3.36, .246, 8.15, .137, .027, 5.93, chalk);
  if (!near) return;
  for (const s of sides) {
    k.tree(16.82 * s, .15, -16.38, 7.14);
    k.tree(-13.88 + 3.45 * s, .15, 15.61, s < 0 ? 5.99 : 7.18);
    k.drum(1.46 * s, 6.01, -11.42, 1.07, 1.09, zinc, 'metal');
    k.drum(1.46 * s, 6.58, -11.42, 1.32, .19, steel, 'metal');
    box(-10.49 + s * 4.56, 2.75, 10.14, .74, 5.22, .39, brick, 'brick');
  }
  box(0, 4.26, 5.84, 5.39, .16, .08, 0xeabe76, 'lit');
}

function wards(k: Kit) {
  const { box, at, near } = k;
  site(k, 20, 0, 5, 8.92);
  lobby(k, 0, 5, 10, 10, 32.7, 0xe9e1d2, 'stone');
  parapet(k, 0, 32.7, 0, 10, 10, chalk);
  k.hvac(-1.68, 32.88, 0, 1.71);
  for (const s of sides) {
    k.win(s * 3.07, 2.46, 5, 2.86, 2.93, steel, 0x557882, 3);
    box(s * 3.54, 2.35, 13.95, .63, 4.23, .62, zinc, 'metal');
    if (near) box(s * 3.54, .77, 13.95, .95, .99, .95, stone, 'stone');
    bed(k, s * 10.87, 5.78, 10.66, 1.52);
    k.tree(s * 13.12, .15, 8.58, 6.99, verdigris);
    if (near) {
      for (const x of [6.9, 15.83]) k.tree(s * x, .15, 8.96, 5.54);
      for (const z of [-9, -15]) k.tree(s * 13.16, .15, z, 7.1);
    }
  }
  // The street arm bridges the drop-off lane on two piers. All other
  // wards extend down to the landscaped podium.
  for (let i = 0; i < 4; i++) at(0, 0, 0, i * pi / 2, () => {
    const base = i === 0 ? 4.56 : .17;
    box(0, (base + 29.8) / 2, 10.7, 8.21, 29.8 - base, 11.4, 0xe3dbce, 'stone');
    parapet(k, 0, 29.8, 10.7, 8.21, 11.4, chalk);
    box(0, (base + 29.65) / 2, 16.56, 3.34, 29.65 - base, .58, 0x417290, 'glass');
    for (const s of sides) {
      box(s * 2.13, (base + 29.81) / 2, 16.56, .93, 29.81 - base, .71, chalk, 'concrete');
      at(4.105 * s, 0, 10.7, s * pi / 2, () => {
        if (!near) {
          box(0, 17.39, .052, 10.48, 23.54, .164, 0x51758b, 'glass');
          return;
        }
        for (let j = 0; j < 6; j++) {
          const y = 6.99 + j * 3.96;
          box(0, y, .064, 10.39, 2.42, .16, steel, 'metal');
          for (let t = -2; t <= 2; t++) box(t * 2.053, y, .18, 1.947, 2.19, .106, 0x57798c, 'glass');
          box(0, y - 1.28, .19, 10.61, .17, .58, chalk, 'concrete');
        }
        if (i !== 0) k.win(0, 2.58, .08, 9.83, 2.8, zinc, 0x51768a, 6);
      });
    }
    if (near) {
      box(0, (base + 29.65) / 2, 16.88, .11, 29.65 - base, .16, zinc, 'metal');
      for (let j = 0; j <= 6; j++) box(0, 4.87 + j * 3.96, 16.88, 3.31, .23, .16, steel, 'metal');
      k.hvac(0, 29.98, 11.71, 1.54);
      box(0, 30.27, 8.38, 2.52, .69, 3.44, zinc, 'metal');
    }
  });
  box(0, 4.49, 10.87, 8.85, .45, 11.89, stone, 'metal');
  box(0, 4.39, 16.93, 8.97, .44, .36, signal, 'metal');
  hospitalSign(k, 0, 25.7, 16.96, 3.75);
  if (near) {
    for (const s of sides) {
      box(s * 1.8, 4.24, 10.68, .21, .08, 9.48, night, 'lit');
      box(s * 11.78, .173, 15.79, 14.42, .093, 7.44, 0x777675, 'concrete');
      for (let i = 0; i < 5; i++) box(s * (5.5 + i * 3.18), .24, 15.79, .13, .042, 6, chalk);
    }
  }
}

function clock(k: Kit, z: number) {
  const { box, near } = k;
  for (let i = 0; i < 4; i++) {
    box(0, 0, z + i * .004, 2.7, 1.13, .22, steel, 'metal', 0, 0, i * pi / 4);
    box(0, 0, z + .147 + i * .004, 2.32, .967, .12, chalk, 'lit', 0, 0, i * pi / 4);
  }
  if (near) {
    for (let i = 0; i < 12; i++) {
      const t = i * pi / 6;
      box(Math.sin(t), Math.cos(t), z + .238, .088, .212, .046, steel, 'metal', 0, 0, -t);
    }
    k.beam(0, 0, z + .27, .73, .42, z + .27, .097, steel, 'metal');
    k.beam(0, 0, z + .28, -.41, .32, z + .28, .136, steel, 'metal');
  }
}

function school(k: Kit) {
  const { at, box, near, beam, roof } = k;
  site(k, 20, 0, 10, 5.34);
  lobby(k, 0, 10, 8, 21, 7.61, 0xb0533e, 'brick', 0x684433);
  box(0, 7.64, -.5, 9.18, .38, 22.22, trim, 'wood');
  roof(0, 7.82, -.5, 22.24, 4.65, 9.19, slate, 'slate', 0, pi / 2);
  // Cross-gabled wings; the short front gable has a brick infill and an oculus.
  for (const s of sides) {
    const x = 9.24 * s;
    box(x, 3.78, -1.02, 10.48, 7.24, 13.72, brick, 'brick');
    box(x, .92, -1.02, 10.71, 1.49, 13.96, stone, 'stone');
    box(x, 7.43, -1.02, 11.59, .36, 14.85, trim, 'wood');
    roof(x, 7.61, -1.02, 11.64, 5.05, 14.92, slate, 'slate', 0);
    row(k, 3, x, 4.15, 5.84, 2.97, 1.73, 3.46, trim);
    at(x, 0, -7.88, pi, () => row(k, 3, 0, 4.15, 0, 2.97, 1.73, 3.46, trim));
    at(14.48 * s, 0, -1.02, s * pi / 2, () => {
      row(k, 3, 0, 4.15, 0, 3.39, 2.02, 3.46, trim);
      k.face([[-7.38, 7.61, .618], [7.38, 7.61, .618], [0, 12.63, .618]], brick, 'brick');
      if (near) {
        box(0, 9.38, .61, 1.99, 1.61, .26, trim, 'wood');
        box(0, 9.38, .76, 1.65, 1.31, .12, steel, 'blind');
      }
    });
    box(s * 2.48, .86, 10.15, 1.97, 1.14, .42, stone, 'stone');
    box(s * 1.82, 2.19, 10.39, .54, 3.98, .87, buff, 'stone');
    box(s * 1.82, 4.03, 10.39, .8, .39, 1.04, trim, 'stone');
    beam(s * 4.62, 7.82, 10.66, 0, 12.52, 10.66, .32, chalk, 'wood');
    bed(k, s * 9.17, 7.08, 9.7, 1.39);
    if (near) {
      for (const j of sides) {
        box(x + j * 4.74, 4.39, 5.94, .72, 5.73, .46, oxblood, 'brick');
        box(x + j * 4.74, 7.02, 5.94, .93, .41, .68, buff, 'stone');
        box(s * 14.72, 4.38, -1.02 + j * 6.46, .23, 6.23, .25, zinc, 'metal');
        beam(s * 15.1, 7.65, -1.02 + j * 7.46, s * 15.1, 12.69, -1.02, .29, trim, 'wood');
      }
      k.tree(15.47 * s, .15, -12.56, 8.19);
      k.tree(10.21 * s, .15, -14.47, 6.26);
      k.win(s * 2.79, 5.97, 10, 1.36, 2.14, trim);
    }
  }
  at(0, 0, -11, pi, () => row(k, 2, 0, 4.04, 0, 3.66, 2.03, 3.46, trim));
  box(0, 4.35, 10.54, 5.36, .34, 1.42, trim, 'stone');
  roof(0, 4.52, 10.54, 1.44, 1.12, 5.38, buff, 'stone', 0, pi / 2);
  k.face([[-4.53, 7.83, 10.64], [4.53, 7.83, 10.64], [0, 12.43, 10.64]], brick, 'brick');
  at(0, 9.16, 10.69, 0, () => clock(k, 0));
  // Timber lantern with a suspended bell and a metal pyramid cap.
  box(0, 11.94, -.61, 4.21, 2.92, 4.21, 0x774339, 'wood');
  box(0, 13.32, -.61, 4.74, .44, 4.74, chalk, 'wood');
  for (const s of sides) for (const t of sides) {
    box(1.82 * s, 15.09, -.61 + 1.82 * t, .45, 3.18, .45, trim, 'wood');
    if (near) box(1.82 * s, 16.41, -.61 + 1.82 * t, .71, .52, .71, trim, 'wood');
  }
  box(0, 16.78, -.61, 4.92, .37, 4.92, trim, 'wood');
  roof(0, 16.97, -.61, 5.43, 3.67, 5.43, 0x405e56, 'metal');
  k.drum(0, 15.14, -.61, 2.28, 1.93, gold, 'metal', 1.1);
  if (!near) return;
  k.drum(0, 14.27, -.61, 2.48, .25, gold, 'metal');
  k.drum(0, 16.26, -.61, .31, .76, steel, 'metal');
  k.drum(0, 21.67, -.61, .128, 2.87, gold, 'metal');
  box(1, 22.46, -.61, 2, 1.17, .08, signal);
  box(2.82, 22.39, -.36, 1.78, 1.17, .08, oxblood, 'plain', -.29, 0, -.076);
}

function university(k: Kit) {
  const { box, at, near, roof, drum } = k;
  site(k, 30, 0, 12, 14.72);
  lobby(k, 0, 12, 13.5, 29, 14.81, trim, 'stone', 0x503936);
  box(0, 14.91, -2.5, 14.64, .37, 30.13, chalk, 'stone');
  roof(0, 15.1, -3.27, 28.63, 4.37, 15.45, slate, 'slate', 0, pi / 2);
  k.face([[7.67, 15.1, -17.63], [-7.67, 15.1, -17.63], [0, 19.44, -17.63]], trim, 'stone');
  for (const s of sides) {
    const x = s * 14.75;
    box(x, 6.81, -2.2, 16, 13.29, 17.6, 0x9a4939, 'brick');
    box(x, 1.13, -2.2, 16.33, 1.89, 17.96, stone, 'stone');
    box(x, 7.16, -2.2, 16.24, .38, 17.83, buff, 'stone');
    box(x, 13.24, -2.2, 16.94, .63, 18.59, chalk, 'stone');
    roof(x, 13.56, -2.2, 17.05, 3.32, 18.83, 0x696875, 'slate', 3.4);
    for (const y of [4.37, 10.28]) {
      row(k, 4, x, y, 6.6, 3.47, 2.27, 3.32, buff);
      at(x, y, -11, pi, () => row(k, 4, 0, 0, 0, 3.47, 2.27, 3.32, buff));
      at(s * 22.75, y, -2.2, s * pi / 2, () => row(k, 4, 0, 0, 0, 3.71, 2.27, 3.32, buff));
      at(s * 6.75, y, -13.91, s * pi / 2, () => k.win(0, 0, 0, 2.59, 3.61, buff));
      at(s * 6.75, y, 9.49, s * pi / 2, () => k.win(0, 0, 0, 2.68, 3.61, buff));
    }
    bed(k, x, 8.16, 14.63, 1.94);
    k.tree(s * 21.68, .15, 16.41, 11.6);
    if (near) {
      k.tree(s * 23.44, .15, -17.14, 10.88);
      k.tree(s * 12.21, .15, -20.01, 12.68);
      for (let j = 0; j < 5; j++) {
        const u = x + s * (j - 2) * 3.47;
        box(u, 7.38, 6.76, .68, 10.57, .41, oxblood, 'brick');
        box(u, 12.47, 6.76, .92, .84, .64, trim, 'stone');
      }
      box(s * 17.74, .19, 20.48, 20.46, .071, 3.21, 0xcac6b9, 'pave');
      bed(k, s * 15.01, 23.39, 11.7, 1.62);
      box(s * 5.85, 7.12, 12.21, .69, 13.86, .71, buff, 'stone');
      k.win(s * 4.18, 3.64, 12, 2.36, 4.51, 0x775c43, 0x50738a, 3);
      box(s * 1.72, 3.12, 12.3, .35, 1.29, .45, night, 'lit');
    }
  }
  for (const y of [4.37, 10.28]) at(0, y, -17, pi, () => row(k, 3, 0, 0, 0, 3.91, 2.64, 3.42, buff));
  row(k, 3, 0, 9.47, 12, 4.22, 2.6, 5.59, 0x78523e);
  // Four tapered limestone columns carry the entablature and deep pediment.
  for (const x of [-5.94, -2.39, 2.39, 5.94]) {
    box(x, .81, 15.53, 2.07, 1.08, 2.07, buff, 'stone');
    drum(x, 7.48, 15.53, 1.55, 12.26, trim, 'stone', 1.19, 16);
    box(x, 13.5, 15.53, 2.1, .72, 2.1, chalk, 'stone');
    if (near) for (const y of [1.32, 1.66, 12.73, 13.14])
      drum(x, y, 15.53, y < 2 ? 1.94 : 1.69, .25, chalk, 'stone', undefined, 16);
  }
  box(0, 14.28, 14.58, 14.88, 1.12, 5.47, buff, 'stone');
  box(0, 14.94, 14.58, 15.34, .41, 5.86, chalk, 'stone');
  roof(0, 15.14, 14.58, 5.87, 4.37, 15.45, trim, 'stone', 0, pi / 2);
  if (!near) return;
  for (const s of sides) {
    k.beam(0, 19.58, 17.54, s * 7.86, 15.1, 17.54, .38, chalk, 'stone');
    k.beam(0, 18.88, 17.56, s * 6.42, 15.23, 17.56, .19, stone, 'stone');
  }
  for (let i = -10; i <= 10; i++) box(i * .72, 14.51, 17.42, .38, .49, .47, chalk, 'stone');
  badge(k, 0, 16.83, 17.54, verdigris);
}

// Classical stone buildings use the same local column proportions, but a
// different bay spacing, roof structure, plan and height on each parcel.
function portico(k: Kit, z: number, w: number, h: number, d: number, rise: number, count: number) {
  const { box, drum, near, beam } = k;
  const front = z + d, half = w / 2;
  const diameter = count === 6 ? 1.17 : 1.68;
  for (let i = 0; i < count; i++) {
    const x = count === 4 ? [-5.16, -2.43, 2.43, 5.16][i] : [-9.26, -5.67, -2.13, 2.13, 5.67, 9.26][i];
    const v = front - diameter;
    box(x, .719, v, diameter * 1.31, .88, diameter * 1.31, 0xc3bba8, 'stone');
    drum(x, h / 2 - .09, v, diameter, h - 2.4, trim, 'stone', diameter * .81, 16);
    box(x, h - 1.39, v, diameter * 1.34, .58, diameter * 1.34, chalk, 'stone');
    if (!near) continue;
    drum(x, 1.23, v, diameter * 1.21, .29, chalk, 'stone', diameter * 1.19, 16);
    drum(x, 1.53, v, diameter * 1.11, .33, buff, 'stone', diameter, 16);
    drum(x, h - 1.98, v, diameter * .83, .55, buff, 'stone', diameter * 1.17, 16);
  }
  box(0, h - .56, z + d / 2, w, 1.12, d, buff, 'stone');
  box(0, h + .14, z + d / 2, w + .45, .29, d + .45, chalk, 'stone');
  k.roof(0, h + .29, z + d / 2, d + .48, rise, w + .63, 0x697684, 'metal', 0, pi / 2);
  k.face([[-half, h + .29, front + .29], [half, h + .29, front + .29],
    [0, h + .29 + rise, front + .29]], trim, 'stone');
  for (const s of sides) {
    beam(0, h + rise + .36, front + .31, s * (half + .32), h + .29, front + .31, .37, chalk, 'stone');
    if (!near) continue;
    beam(0, h + rise - .21, front + .31, s * (half - 1.47), h + .42, front + .31, .19, stone, 'stone');
    box(s * (half - .41), .86, front + .42, .87, 1.19, 3.86, 0xb8ab96, 'stone');
    box(s * (half - .41), 1.51, front + .42, .98, .21, 3.95, trim, 'stone');
    k.win(s * (half - 2.16), 3.14, z, 2.04, 3.82, steel, 0x3e5a69, 3);
    box(s * 2.01, 2.99, z + .22, .39, 1.17, .46, night, 'lit');
    box(s * 2.01, 3.63, z + .22, .49, .19, .53, steel, 'metal');
  }
  if (!near) return;
  for (let i = -10; i <= 10; i++) box(i * w / 22, h - .18, front + .076, w / 42, .38, .34, chalk, 'stone');
  badge(k, 0, h + .93 + .23 * rise, front + .28, 0x5d7481);
  box(0, 4.18, z + .29, 4, .44, .75, stone, 'stone');
  box(0, 4.48, z + .29, 4.58, .24, .93, chalk, 'stone');
}

function ashlarBays(k: Kit, n: number, width: number, h: number) {
  const { box, near } = k;
  const step = width / n;
  for (const y of [h * .32, h * .71]) {
    if (!near) {
      box(0, y, .09, width * .81, h * .22, .234, 0x5f7681, 'glass');
      continue;
    }
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * step, w = step * .49;
      // One recessed reveal instead of four overlapping strips. Raised stone
      // lintels, mullion and transom still cast individual shadows at street level.
      box(x, y, .069, w + .13, h * .245, .154, 0x635749, 'metal');
      box(x, y, .148, w - .13, h * .235, .084, 0x516171, 'glass');
      box(x, y, .21, .091, h * .24, .12, 0x695848, 'metal');
      box(x, y + h * .046, .214, w, .102, .13, 0x796c59);
      box(x, y + h * .132, .15, w + .49, .31, .39, chalk, 'stone');
      box(x, y - h * .128, .15, w + .48, .29, .41, 0xa39a8b, 'stone');
    }
  }
  if (near) for (let j = 0; j <= n; j++) {
    const x = (j - n / 2) * step;
    box(x, h / 2, .14, .61, h - 2.12, .43, 0xe7ded2, 'stone');
    box(x, h - 1.19, .17, .94, .52, .55, chalk, 'stone');
    box(x, 1.97, .17, .91, .35, .58, buff, 'stone');
  }
}

function dome(k: Kit, y: number) {
  const { drum, near, at, box } = k;
  drum(0, y + .51, 0, 11.84, 1.02, trim, 'stone', 11.41, 24);
  drum(0, y + 3.35, 0, 10.83, 4.86, 0x526372, 'glass', 10.83, 32);
  if (near) for (let i = 0; i < 16; i++) at(0, y + .99, 0, i * pi / 8, () => {
    box(0, 2.29, 5.433, .63, 4.76, .64, chalk, 'stone');
    box(0, 4.34, 5.52, .87, .43, .77, trim, 'stone');
    box(0, .28, 5.52, .79, .58, .72, buff, 'stone');
  });
  drum(0, y + 5.73, 0, 11.81, .59, trim, 'stone', 12.13, 32);
  drum(0, y + 6.27, 0, 12.04, .52, chalk, 'stone', 11.82, 32);
  // Revolved stone courses and raised radial seams follow the same sphere.
  const n = near ? 7 : 3;
  for (let j = 0; j < n; j++) {
    const theta = j * 1.41 / n, next = (j + 1) * 1.41 / n;
    const r = 5.69 * Math.cos(theta), R = 5.69 * Math.cos(next);
    const a = y + 6.52 + 6.07 * Math.sin(theta), b = y + 6.52 + 6.07 * Math.sin(next);
    drum(0, (a + b) / 2, 0, 2 * r, b - a, 0xe3dbc8, 'stone', 2 * R, 32);
    if (near) for (let i = 0; i < 16; i++) {
      const u = Math.cos(i * pi / 8), v = Math.sin(i * pi / 8);
      k.beam(u * r, a, v * r, u * R, b, v * R, .116, 0xbab6a7, 'metal');
    }
  }
  drum(0, y + 13.42, 0, 1.97, 1.92, zinc, 'metal', 1.71, 16);
  drum(0, y + 14.43, 0, 2.29, .32, chalk, 'stone', 2.19, 16);
  drum(0, y + 14.99, 0, 1.95, .84, trim, 'stone', .41, 16);
  if (near) {
    drum(0, y + 16.09, 0, .103, 1.63, gold, 'metal');
    k.ball(0, y + 16.86, 0, .37, .48, .37, gold, 'metal');
  }
}

function cityHall(k: Kit) {
  const { box, near, at } = k;
  site(k, 20, 0, 10, 14.94);
  lobby(k, 0, 10, 13.62, 22.12, 14.41, 0xe0d8c8, 'stone');
  portico(k, 10, 13.19, 12.53, 5.12, 3.31, 4);
  box(0, 14.51, -1.08, 14.01, .58, 22.65, chalk, 'stone');
  box(0, 15.58, -.72, 12.71, 1.86, 12.71, 0xd7d0bc, 'stone');
  box(0, 16.58, -.72, 13.43, .39, 13.43, chalk, 'stone');
  at(0, 16.67, -.72, 0, () => dome(k, 0));
  for (const s of sides) {
    const x = s * 12.04;
    box(x, 6.3, -2.57, 10.46, 12.3, 14.62, 0xd8cfc0, 'stone');
    box(x, 1.02, -2.57, 10.66, 1.73, 15.26, 0xafa79c, 'stone');
    box(x, 6.22, -2.57, 10.66, .35, 15.26, buff, 'stone');
    box(x, 12.15, -2.57, 11.11, .61, 15.42, trim, 'stone');
    k.roof(x, 12.46, -2.57, 11.12, 2.38, 15.48, 0x718493, 'metal', 4.79);
    at(x, 0, 4.74, 0, () => ashlarBays(k, 2, 9.11, 12.45));
    at(x, 0, -9.88, pi, () => ashlarBays(k, 2, 9.11, 12.45));
    at(s * 17.27, 0, -2.57, s * pi / 2, () => ashlarBays(k, 3, 13.04, 12.45));
    bed(k, x, 6.03, 8.67);
    k.tree(s * 13.51, .16, 11.57, 7.72);
    if (near) {
      for (const y of [3.45, 9.44]) at(6.81 * s, y, 7.31, pi * s / 2, () => k.win(0, 0, 0, 2.54, 4.06, buff));
      k.tree(s * 13.23, .16, -14.36, 8.61);
      k.tree(s * 10.37, .16, 14.29, 5.59);
      k.drum(s * 8.79, 2.84, 17.64, .17, 5.48, steel, 'metal');
      k.drum(s * 8.79, 5.91, 17.64, .62, .92, night, 'lit', .78);
      k.drum(s * 8.79, 6.51, 17.64, .94, .42, steel, 'metal', .16);
    }
  }
  at(0, 0, -12.12, pi, () => ashlarBays(k, 3, 12.33, 14.41));
  if (near) row(k, 3, 0, 8.86, 10, 3.55, 2.39, 4.27, buff);
}

function museum(k: Kit) {
  const { box, at, near, beam } = k;
  site(k, 30, 0, 16, 23.91);
  lobby(k, 0, 16, 21, 35, 16, 0xd9cdb6, 'stone');
  portico(k, 16, 20.91, 15.71, 6.61, 5.13, 6);
  box(0, 15.42, -1.5, 22.13, 1.16, 36.14, trim, 'stone');
  k.roof(0, 16, -1.5, 36.17, 5.17, 22.23, 0x677b8e, 'metal', 0, pi / 2);
  at(0, 0, -19, pi, () => ashlarBays(k, 5, 19.65, 16));
  row(k, 4, 0, 10.13, 16, 4.34, 2.98, 4.81, buff);
  for (const s of sides) {
    const x = s * 17.24;
    box(x, 8.06, -1.51, 13.48, 15.89, 22, 0xd7cbb7, 'stone');
    box(x, 1.07, -1.51, 13.74, 1.85, 22.91, 0xa9a29a, 'stone');
    box(x, 15.42, -1.51, 14.61, 1.16, 23.14, trim, 'stone');
    at(x, 0, 9.49, 0, () => ashlarBays(k, 3, 12.39, 16));
    at(x, 0, -12.51, pi, () => ashlarBays(k, 3, 12.39, 16));
    at(s * 23.98, 0, -1.51, s * pi / 2, () => ashlarBays(k, 4, 19.79, 16));
    for (const z of [-15.69, 12.59]) at(s * 10.5, 0, z, s * pi / 2, () => ashlarBays(k, 1, 4.98, 16));
    bed(k, x, 11.38, 11.91);
    k.tree(s * 20.13, .15, 17.44, 11.79);
    if (near) {
      k.tree(s * 16.71, .15, 22.26, 8.6);
      k.tree(s * 22.79, .15, -18.44, 10.55);
      box(s * 19.71, .19, 25.82, 15.52, .084, 2.93, stone, 'pave');
      for (let i = 0; i < 17; i++) {
        const z = i * 2.09 - 18.21;
        if (Math.abs(z + 1.51) > 11.58) beam(0, 21.23, z, s * 11.09, 16.06, z, .11, zinc, 'metal');
      }
    }
  }
  k.roof(0, 16, -1.51, 49.12, 5.24, 23.19, 0x6a8298, 'metal', 0);
  for (const s of sides) {
    at(s * 24.62, 0, -1.51, s * pi / 2, () => {
      k.face([[-11.61, 16, 0], [11.61, 16, 0], [0, 21.24, 0]], buff, 'stone');
      if (near) {
        k.win(0, 17.93, .12, 5.04, 1.91, 0x726556, 0x56748c, 5);
        for (const t of sides) beam(0, 21.31, .11, t * 11.69, 16, .11, .36, chalk, 'stone');
      }
    });
    if (near) for (let i = 0; i < 23; i++) {
      const x = (i - 11) * 2.11;
      beam(x, 21.31, -1.51, x, 16.03 + Math.max(0, 1 - Math.abs(x) / 11.1) * 5.17,
        -1.51 + s * 11.6 * Math.min(1, Math.abs(x) / 11.1), .11, zinc, 'metal');
    }
  }
  box(0, 21.28, -1.49, 6.21, .3, 3.94, zinc, 'metal');
  box(0, 21.53, -1.49, 5.92, .37, 3.63, 0x93bacd, 'glass');
  if (near) for (let i = -3; i <= 3; i++) box(i * .942, 21.73, -1.49, .12, .12, 3.75, zinc, 'metal');
}

function watchTower(k: Kit) {
  const { box, at, drum, near } = k;
  site(k, 10, 0, 5, 6.43, true);
  lobby(k, 0, 5, 6.9, 10.1, 5.29, 0x7c8795, 'metal');
  box(0, 5.44, 4.93, 7.72, .46, 2.45, steel, 'metal');
  badge(k, 0, 5.46, 6.19, blue);
  // Security wall with a clear passage between the gatehouses.
  for (const s of sides) {
    at(3.45 * s, 0, -.54, s * pi / 2, () => row(k, 3, 0, 2.65, 0, 2.81, 1.94, 1.99, steel));
    for (const z of [-7.93, 7.93]) {
      drum(s * 7.94, 1.94, z, 3.14, 3.62, zinc, 'concrete', 2.89, 12);
      drum(s * 7.94, 3.86, z, 3.22, .35, steel, 'metal');
      if (near) {
        drum(s * 7.94, 4.1, z, 2.54, .23, zinc, 'metal');
        drum(s * 7.94, 4.42, z, .92, .6, steel, 'metal');
        drum(s * 7.94, 4.84, z, .49, .24, signal, 'lit');
      }
    }
    box(s * 8.04, 1.61, 0, .74, 2.95, 14.19, 0xb5b7b2, 'concrete');
    box(s * 8.04, 3.08, 0, .92, .24, 14.19, steel, 'metal');
    box(s * 5.73, 1.64, 8.04, 4.87, 2.99, .71, 0xb7b9b1, 'concrete');
    box(s * 5.73, 3.11, 8.04, 5.08, .27, .92, steel, 'metal');
    if (near) {
      for (let j = -2; j <= 2; j++) box(s * 8.08, 1.66, j * 2.58, .98, 3.04, .29, zinc, 'metal');
      box(s * 3.76, 1.92, 8.09, .73, 3.43, .96, zinc, 'metal');
      box(s * 3.76, 3.72, 8.09, .61, .38, .78, night, 'lit');
    }
  }
  box(0, 1.61, -8.04, 14.19, 2.95, .74, 0xb5b7b2, 'concrete');
  box(0, 3.08, -8.04, 14.19, .24, .92, steel, 'metal');
  drum(0, 8.9, -.88, 8.83, 9.02, 0x85909d, 'concrete', 6.12, 8);
  drum(0, 13.42, -.88, 7.05, .63, steel, 'metal', 8.81, 8);
  drum(0, 14.14, -.88, 8.81, .95, 0xbac7cd, 'metal', 10.17, 8);
  drum(0, 15.36, -.88, 9.87, 1.79, 0x1e4257, 'glass', 10.46, 16);
  drum(0, 16.36, -.88, 10.77, .39, 0xcbcac1, 'metal', 10.75, 16);
  drum(0, 17.83, -.88, 10.17, 2.66, 0x30516f, 'glass', 10.98, 16);
  drum(0, 19.45, -.88, 11.46, .71, 0x596275, 'metal', 11.13, 16);
  drum(0, 19.88, -.88, 10.88, .29, stone, 'concrete', 10.88, 16);
  if (!near) return;
  at(0, 0, -5.1, pi, () => row(k, 2, 0, 2.67, 0, 2.96, 2.14, 1.94, steel));
  for (let i = 0; i < 16; i++) at(0, 0, -.88, i * pi / 8, () => {
    k.beam(0, 16.44, 5.11, 0, 19.17, 5.56, .123, zinc, 'metal');
    k.beam(0, 14.46, 4.98, 0, 16.26, 5.27, .16, steel, 'metal');
    if (i % 2 === 0) k.beam(0, 4.61, 4.48, 0, 13.33, 3.21, .47, steel, 'metal');
    if (i % 4 === 0) badge(k, 0, 10.22, 3.98, blue);
  });
  for (const s of sides) {
    k.beam(s * 4.68, 3.19, -.74, s * 3.46, 11.36, -.74, .44, steel, 'metal');
    k.drum(s * 1.18, 22.06, -2.13, .14, 4.11, zinc, 'metal');
    k.drum(s * 1.18, 24.14, -2.13, .26, .21, signal, 'lit');
  }
  k.hvac(2.84, 20.02, .44, .87);
  drum(-2.51, 20.72, .77, .66, 1.48, steel, 'metal');
  drum(-2.51, 21.63, .77, .61, .69, chalk, 'metal', 2.77, 12);
  drum(-2.51, 22.21, .77, .12, 1.08, steel, 'metal');
}

function glassStation(k: Kit) {
  const { box, near, at } = k;
  site(k, 10, 0, 6, 17.45);
  lobby(k, 0, 6, 4.02, 13.88, 5.33, 0xc3bdb0, 'stone');
  for (const s of sides) {
    box(s * 5.27, 2.73, -.94, 6.52, 5.18, 13.88, 0x6b8490, 'metal');
    bay(k, s * 5.19, 6, 5.07, 4.11);
    for (const z of [-.9, -5.44]) at(8.53 * s, 0, z, pi * s / 2, () => k.win(0, 2.71, 0, 3.41, 2.61, steel, 0x46667b, 3));
    at(s * 9.22, 0, 2.41, pi / 2, () => bed(k, 0, 0, 3.21, .81));
    k.hvac(s * 5.54, 15.98, -5.61, 1.34);
  }
  box(0, 5.36, -.41, 17.92, .51, 15.66, 0x9caab2, 'metal');
  box(0, 5.29, 7.38, 17.93, .116, .13, signal, 'lit');
  badge(k, 0, 5.43, 7.49, signal);
  box(0, 10.67, -.93, 17.08, 10.23, 13.81, 0x3e657f, 'glass');
  for (let i = 0; i < 4; i++) at(0, 0, -.93, i * pi / 2, () => {
    const z = i % 2 ? 8.54 : 6.905, w = i % 2 ? 13.81 : 17.08;
    for (let j = 0; j < 3; j++) {
      const y = 7.26 + j * 3.34;
      box(0, y - 1.51, z + .147, w + .42, .39, .39, 0xa2b4bb, 'metal');
      if (!near) continue;
      for (let t = -4; t <= 4; t++) box(t * w / 9, y, z + .148, w / 9 - .093, 2.91, .158, 0x52788e, 'glass');
      box(0, y + .61, z + .24, w, .081, .112, 0xa2b4bb, 'metal');
    }
    if (near) for (let j = -4.5; j <= 4.5; j++) box(j * w / 9, 10.59, z + .24, .096, 10.23, .167, zinc, 'metal');
  });
  parapet(k, 0, 15.8, -.93, 17.08, 13.81, 0xbfcacf);
  for (const s of sides) {
    box(s * 3.61, 16.21, .85, 2.37, .56, 6.29, zinc, 'metal');
    box(s * 3.61, 16.54, .85, 2.19, .22, 6.13, 0x7fa7c9, 'glass');
    if (near) for (let j = -2; j <= 2; j++) box(s * 3.61, 16.67, .85 + j * 1.38, 2.25, .079, .091, steel, 'metal');
  }
  at(0, 0, -7.88, pi, () => row(k, 4, 0, 2.72, 0, 3.86, 2.64, 2.46, steel));
}

function campus(k: Kit) {
  const { box, at, near } = k;
  site(k, 20, -4, 1, 4.74);
  lobby(k, -4, 1, 7.38, 17.12, 10.77, 0x9e5946, 'brick');
  parapet(k, -4, 10.77, -7.56, 7.38, 17.12);
  box(-4, 4.14, 1.96, 7.89, .41, 2.54, steel, 'metal');
  row(k, 2, -4, 7.07, 1, 3.14, 2.46, 2.61, buff);
  at(-4, 9.69, 1.23, 0, () => clock(k, 0));
  for (const [x, z, w, d] of [[-12.47, -6.17, 9.56, 11.55], [8.44, -10.53, 17.5, 9.43]]) {
    box(x, 4.44, z, w, 8.6, d, 0xb25e48, 'brick');
    box(x, 4.47, z, w + .16, .32, d + .21, buff, 'stone');
    parapet(k, x, 8.74, z, w, d);
    k.hvac(x, 8.92, z);
    for (const y of [2.67, 6.63]) for (const s of sides) {
      at(x, y, z + s * d / 2, s < 0 ? pi : 0, () => row(k, x < 0 ? 3 : 5, 0, 0, 0, x < 0 ? 2.78 : 3.14, 2.04, 2.39));
      if ((s < 0) === (x < 0)) at(x + s * w / 2, y, z, s * pi / 2, () => row(k, 3, 0, 0, 0, 2.81, 2.04, 2.39));
    }
  }
  at(-4, 0, -16.12, pi, () => row(k, 2, 0, 6.58, 0, 3.24, 2.21, 2.36));
  // Shaded courtyard. The competition facilities sit outside the central block.
  box(10.3, .202, 6.4, 17.1, .106, 20.5, 0xcbb69e, 'pave');
  for (const z of [1.4,11.4]) {
    box(10.3,.28,z,12,.16,5.5,0x819656,'grass');
    for (const x of [6.8,13.8]) {
      k.tree(x,.34,z,5.4);
      if(near) {
        box(x,.66,z+3.4,2,.1,.49,0x976540,'wood');
        for(const t of sides) box(x+t*.76,.45,z+3.4,.12,.43,.45,steel,'metal');
      }
    }
  }
  bed(k, -12.68, 1.12, 7.38);
  if (!near) return;
  for (const z of [4.57, 8.88, 14.15]) k.tree(-15.53, .16, z, 7.23);
  k.tree(2.14, .16, -2.45, 5.34);
  for (const z of [6.36, 10.34, 13.88]) {
    box(-10.23, 1.07, z, 1.04, .16, 2.97, 0x96633f, 'wood');
    for (const s of sides) box(-10.23, .62, z + s * 1.13, .87, .77, .23, steel, 'metal');
  }
}

// Open cooling-tower shells. The inner and outer rings are separate surfaces,
// leaving a visible dark throat and a structural rim even from overhead.
function cooler(k: Kit) {
  const { face, drum, near } = k;
  const n = near ? 24 : 10;
  const ring = near ? [[2, 7.75], [6.21, 6.03], [10, 4.97], [14, 4.36], [17.36, 4.25], [21, 4.59]]
    : [[2, 7.75], [9, 5.26], [16, 4.27], [21, 4.59]];
  drum(0, .56, 0, 16.03, .82, 0x5c6366, 'concrete', 15.91, n);
  drum(0, 1.99, 0, 15.92, .31, 0xadaea6, 'concrete', 15.63, n);
  for (let i = 0; i < n; i++) {
    const a = i * 2 * pi / n, b = (i + 1) * 2 * pi / n;
    const corner = (r: number, y: number, t: number): [number, number, number] => [r * Math.sin(t), y, r * Math.cos(t)];
    for (let j = 0; j < ring.length - 1; j++) {
      const [y, r] = ring[j], [Y, R] = ring[j + 1];
      face([corner(r, y, a), corner(r, y, b), corner(R, Y, b), corner(R, Y, a)], 0xc1bdb4, 'concrete');
      face([corner(r - .26, y, b), corner(r - .26, y, a), corner(R - .26, Y, a), corner(R - .26, Y, b)], 0x4e5053, 'concrete');
    }
    face([corner(4.59, 21, a), corner(4.59, 21, b), corner(4.33, 21, b), corner(4.33, 21, a)], chalk, 'stone');
    if (!near) continue;
    k.beam(...corner(7.46, .89, a), ...corner(7.33, 1.89, (a + b) / 2), .34, zinc, 'concrete');
    k.beam(...corner(7.46, .89, b), ...corner(7.33, 1.89, (a + b) / 2), .34, zinc, 'concrete');
  }
  drum(0, 2.1, 0, 14.97, .15, 0x31383e, 'plain', 14.97, n);
}

function powerStation(k: Kit) {
  const { at, box, drum, near } = k;
  site(k, 20, 0, 9, 6.68, true);
  lobby(k, 0, 9, 12.21, 9.34, 6.86, 0xa39c8b, 'concrete');
  parapet(k, 0, 6.86, 4.33, 12.21, 9.34, stone);
  box(0, 4.43, 9.93, 4.05, .39, 2.33, 0x606972, 'metal');
  for (const s of sides) {
    at(9.64 * s, 0, -9.43, 0, () => cooler(k));
    row(k, 1, 3.86 * s, 3.64, 9, 1, 3.28, 2.77, steel);
    at(6.105 * s, 0, 4.33, s * pi / 2, () => row(k, 2, 0, 3.64, 0, 3.92, 3.11, 2.77, steel));
    drum(12.81 * s, 3.72, 9.91, 8.16, 7.11, 0xa5abb1, 'metal', 8.16, 20);
    drum(12.81 * s, 7.62, 9.91, 8.42, .81, 0xd5d4cb, 'metal', 3.11, 20);
    drum(12.81 * s, 8.06, 9.91, 2.07, .42, steel, 'metal');
    if (!near) continue;
    k.hvac(2.87 * s, 7.04, 4.41, 1.43);
    for (const y of [.42, 3.68, 7.22]) drum(12.81 * s, y, 9.91, 8.31, .23, steel, 'metal', 8.31, 20);
    for (const t of sides) {
      const x = s * (11.94 + t * .88);
      k.beam(x, 1.66, -1.63, x, 1.66, 6.27, .59, zinc, 'metal');
      box(6.67 * s, 1.59, 8.61 + t, 3.43, .61, .61, 0x82775b, 'metal');
      box(3.82 * s, 1.1, 14.66 + t * 2.86, .23, 1.79, .29, gold, 'metal');
      box(3.82 * s, 2.01, 14.66 + t * 2.86, .26, .24, .32, night, 'lit');
    }
    for (let i = 0; i < 10; i++) box(s * (5.71 + i * 1.44), .22, 17.22, .58, .049, 1.67, i % 2 ? steel : gold, 'plain', -.56);
  }
  if (near) {
    at(0, 0, -.34, pi, () => row(k, 3, 0, 3.64, 0, 3.77, 2.48, 2.77, steel));
    k.rail(0, 7.42, 8.57, 11.84, 1.01, gold);
    for (const s of sides) at(5.73 * s, 0, 4.31, s * pi / 2, () => k.rail(0, 7.42, 0, 8.58, 1.01, gold));
  }
}

// A window module for post-war institutional buildings. Projecting mullions,
// reveals and a sloped sill read independently of the reflection in the glass.
function bays(k: Kit, span: number, floors: number, pitch: number, style: 'clinic'|'ward'|'school') {
  const { near, box } = k;
  const ribbon = style === 'ward', school = style === 'school';
  const n = Math.round(span / (ribbon ? 2.45 : 3.27));
  const spacing = span / n, w = spacing * (school ? .72 : .51), h = pitch * (school ? .55 : .47);
  if (!near) {
    if (ribbon) box(0, pitch * floors / 2, .09, span - .41, floors * pitch - 1.03, .24, 0x597384, 'curtain');
    else for (let j = 0; j < floors; j++) box(0, pitch * (j + .55), .09, span - .73, h, .24, 0x597384, 'curtain');
    return;
  }
  for (let j = 0; j < floors; j++) {
    const y = pitch * (j + .55);
    if (ribbon) {
      box(0, y, .06, span, h + .26, .21, steel, 'metal');
      box(0, y, .182, span - .11, h, .14, 0x4a697c, 'curtain');
      box(0, y - h / 2 - .24, .26, span + .19, .23, .66, chalk, 'stone');
      box(0, y + h / 2 + .28, .115, span, .33, .29, 0xc5cace, 'metal');
    } else {
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * spacing;
        box(x, y, .061, w + .21, h + .21, .19, school ? buff : steel, 'metal');
        box(x, y, .183, w, h, .105, school ? 0x456277 : 0x556b79, 'glass');
        if (!school || j === 0) box(x, y + (school ? .39 : .12), .237, w, .102, .103, school ? trim : zinc, 'metal');
        box(x, y - h / 2 - .157, .205, w + .42, .16, .57, chalk, 'stone', 0, .068);
        if (school) box(x, y, .236, .106, h, .119, trim, 'metal');
      }
    }
  }
  if (ribbon) for (let i = 0; i <= n; i++) box((i - n / 2) * spacing, pitch * floors / 2, .243,
    .114, pitch * floors - .17, .087, zinc, 'metal');
}

function ambulanceCanopy(k: Kit, z: number, width: number, d: number) {
  const { box, near } = k;
  box(0, 4.68, z + d / 2, width, .59, d, 0xd9d8cd, 'concrete');
  box(0, 5.02, z + d / 2, width + .22, .18, d + .27, chalk, 'metal');
  box(0, 4.58, z + d, width + .07, .23, .13, 0xab3733, 'metal');
  for (const s of sides) {
    const x = (width / 2 - .58) * s;
    box(x, 2.29, z + d - .83, .45, 4.26, .49, steel, 'metal');
    if (!near) continue;
    box(x, .92, z + d - .83, .84, 1.37, .82, buff, 'stone');
    box(x * .75, 4.36, z + d / 2, .18, .082, d * .82, night, 'lit');
    k.win(2.42 * s, 2.44, z, 1.73, 3.55, steel, 0x4c7986, 2);
  }
}

function outpatient(k: Kit) {
  const { box, at, near } = k;
  site(k, 20, 0, 8, 8.93);
  lobby(k, 0, 8, 8.46, 22.2, 20.21, 0xe9e5d7, 'plaster');
  parapet(k, 0, 20.21, -3.1, 8.46, 22.2, chalk);
  ambulanceCanopy(k, 8, 8.45, 4.81);
  hospitalSign(k, 0, 17.31, 8.12, 3.83);
  at(0, 5.09, 8, 0, () => bays(k, 7.64, 2, 4.38, 'clinic'));
  at(0, 0, -14.2, pi, () => bays(k, 7.64, 4, 4.92, 'clinic'));
  for (const s of sides) {
    const x = 10.74 * s;
    box(x, 8.74, -3.61, 13.02, 17.22, 16, 0xe2ded0, 'plaster');
    box(x, .69, -3.61, 13.32, 1.09, 16.37, 0xa59c8d, 'stone');
    parapet(k, x, 17.35, -3.61, 13.02, 16, chalk);
    k.hvac(x, 17.53, -3.61, 1.74);
    for (const dir of sides) at(x, 0, -3.61 + dir * 8, dir > 0 ? 0 : pi, () => bays(k, 12.77, 4, 4.24, 'clinic'));
    at(s * 17.25, 0, -3.61, s * pi / 2, () => bays(k, 15.78, 4, 4.24, 'clinic'));
    box(s * 4.3, 10.04, 6.27, .33, 19.86, 2.86, 0x537186, 'curtain');
    bed(k, x, 5.69, 10.77);
    box(x, .182, 12.16, 12.31, .092, 7.61, 0x858483, 'concrete');
    bed(k, x, 17.29, 8.26, 1.65);
    if (!near) continue;
    k.tree(s * 15.77, .15, -15.44, 8.22);
    k.tree(s * 15.26, .15, 7.29, 6.28);
    k.tree(s * 7.49, .15, 7.04, 4.89);
    box(s * 4.46, 10.16, 7.98, .58, 19.96, .44, chalk, 'stone');
    box(s * 4.46, 10.16, 4.68, .58, 19.96, .44, chalk, 'stone');
    for (let i = 0; i < 3; i++) box(x - 4.57 + 4.57 * i, .239, 12.15, 2.58, .03, .15, chalk);
    for (let i = 1; i < 5; i++) box(s * 4.45, i * 4.32, 6.24, .19, .24, 3.22, zinc, 'metal');
  }
  if (near) {
    k.hvac(0, 20.39, -9.05);
    box(0, 20.71, -4.46, 2.12, .68, 6.73, zinc, 'metal');
  }
}

function driveCircle(k: Kit, x: number, z: number, diameter: number) {
  const { drum, near } = k;
  drum(x, .166, z, diameter, .077, 0xb5b0a7, 'pave', diameter, 32);
  drum(x, .216, z, diameter - .88, .068, 0x787777, 'concrete', diameter - .88, 32);
  drum(x, .259, z, diameter * .42, .117, buff, 'stone', diameter * .42, 24);
  drum(x, .338, z, diameter * .37, .104, grass, 'grass', diameter * .37, 24);
  if (!near) return;
  for (let i = 0; i < 10; i++) {
    const a = i * pi / 5;
    const u = x + Math.sin(a) * diameter * .13, v = z + Math.cos(a) * diameter * .13;
    k.ball(u, .71, v, 1.51, 1.33, 1.64, i % 2 ? 0x627950 : 0x66823f, 'leaf');
    k.box(x + Math.sin(a) * diameter * .34, .264, z + Math.cos(a) * diameter * .34, 1.13, .04, .141, chalk, 'plain', a);
  }
}

function medicalCenter(k: Kit) {
  const { box, near, at } = k;
  site(k, 20, 0, 5, 6.36);
  // Four patient wings in a pinwheel plan, on top of a two-storey podium.
  lobby(k, 0, 5, 8.5, 9.25, 31.32, 0xd7dacf, 'stone');
  parapet(k, 0, 31.32, .375, 8.5, 9.25, chalk);
  ambulanceCanopy(k, 5, 7.12, 5.8);
  const lengths = [10.26, 12.86, 12.06, 12.86];
  for (let i = 0; i < 4; i++) at(0, 0, 0, i * pi / 2, () => {
    const L = lengths[i], z = (i === 0 ? 5 : 4.25) + L / 2, mid = i === 0 ? -8 : 0;
    const y = 28.39;
    box(mid, (y + .14) / 2, z, 7.67, y - .14, L, 0xe6e2d7, 'stone');
    box(mid, y * .5, z + L / 2 + .216, 2.73, y - 1.2, .56, 0x3e657f, 'curtain');
    parapet(k, mid, y, z, 7.67, L, chalk);
    k.hvac(mid, y + .18, z, 1.51);
    for (const t of sides) {
      box(mid + t * 1.87, y * .5, z + L / 2 + .26, 1.01, y - .27, .84, chalk, 'concrete');
      at(mid + t * 3.835, 0, z, t * pi / 2, () => bays(k, L - .61, 7, 4.02, 'ward'));
    }
    if (near) {
      box(mid, y + .52, z + 2.94, 2.81, .77, 2.99, zinc, 'metal');
      for (let j = 1; j < 7; j++) box(mid, j * 4.02, z + L / 2 + .49, 2.76, .23, .22, steel, 'metal');
    }
  });
  box(-8, 13.76, 4.45, 6.44, 27.1, 2.24, 0x638497, 'curtain');
  box(0, 17.12, 5.14, 7.44, 23.62, .53, 0x385b72, 'curtain');
  hospitalSign(k, 0, 25.77, 5.57, 4.32);
  // Low emergency wing wraps the inside corners, below the wards.
  for (const s of sides) {
    const z = s > 0 ? 5.41 : -8.78;
    for (const t of sides) {
      if (s > 0 && t < 0) continue;
      const x = 10 * t, d = s > 0 ? 3.11 : 9.94;
      box(x, 3.88, z, 11.6, 7.49, d, 0xc7c8c0, 'concrete');
      parapet(k, x, 7.63, z, 11.6, d, stone);
      at(x, 0, z + s * d / 2, s < 0 ? pi : 0, () => bays(k, 10.91, 2, 3.74, 'ward'));
      if (near) {
        at(t * 15.8, 0, z, t * pi / 2, () => bays(k, d - .73, 2, 3.74, 'ward'));
        k.tree(t * 15.7, .15, s < 0 ? -16.38 : 8.7, 5.65);
        k.hvac(x, 7.81, z);
      }
    }
  }
  driveCircle(k, 8.69, 13.37, 12.67);
  bed(k, -13.27, 16.98, 7.44);
  if (near) {
    for (const s of sides) k.tree(-15.53, .16, 10.07 + s * 3.21, 7.74);
    box(8.69, .258, 18.16, 8.65, .041, 3.56, 0x787777, 'concrete');
    box(8.69, 2.78, 13.37, .16, 4.91, .16, zinc, 'metal');
    box(8.69, 5.24, 13.37, .59, .25, .59, night, 'lit');
  }
}

function linkedHospital(k: Kit) {
  const { box, near, at } = k;
  site(k, 20, 0, 2, 5.43);
  lobby(k, 0, 2, 12.4, 9.14, 6.81, 0xe4ddca, 'stone');
  ambulanceCanopy(k, 2, 8.44, 6.1);
  // The connecting ward crosses between two offset slabs. The glass-backed
  // pedestrian passage is suspended over the lower reception floor.
  box(0, 11.83, -2.91, 12.4, 9.37, 6.29, 0x4f758a, 'curtain');
  for (let j = 0; j <= 3; j++) box(0, 7.05 + j * 3.24, -2.91, 12.49, .52, 6.78, chalk, 'stone');
  hospitalSign(k, 0, 13.67, .67, 3.26);
  for (const s of sides) {
    const x = s * 10.87, z = s > 0 ? -.66 : -2.83, d = s > 0 ? 18.72 : 30.04;
    const floors = s > 0 ? 5 : 7, h = floors * 3.97;
    box(x, (h + .13) / 2, z, 9.34, h - .13, d, 0xe1e0d6, 'concrete');
    parapet(k, x, h, z, 9.34, d, chalk);
    k.hvac(x, h + .18, z + d * .23, 1.74);
    for (const t of sides) {
      at(x + t * 4.67, 0, z, pi * t / 2, () => bays(k, d - .93, floors, 3.97, 'ward'));
      at(x, 0, z + t * d / 2, t < 0 ? pi : 0, () => {
        box(0, h * .49, .17, 3.97, h - 1.17, .43, 0x577588, 'curtain');
        for (const j of sides) box(j * 2.46, h * .5, .15, .95, h - .29, .72, chalk, 'stone');
        if (near) for (let j = 1; j < floors; j++) box(0, j * 3.97, .44, 3.98, .24, .23, zinc, 'metal');
      });
    }
    const v = z - d * .22;
    box(x, h + 1.17, v, 5.11, 2.43, 6.71, 0xb9c0c3, 'metal');
    box(x, h + 2.42, v, 5.48, .29, 7.19, chalk, 'concrete');
    if (near) {
      k.tree(17.68 * s, .16, 10.33, 5.71);
      k.tree(17.63 * s, .16, -12.89, 5.63);
      k.tree(s * 2.68, .16, -12.14, 7.48);
      box(x + s * 2.61, h + 1.26, v, .12, 1.26, 5.26, steel, 'blind');
    }
  }
  box(10.47, 2.57, 12.44, 8.76, 4.87, 7.48, 0xe9e6d9, 'stone');
  parapet(k, 10.47, 5.01, 12.44, 8.76, 7.48);
  at(10.47, 0, 16.18, 0, () => bays(k, 7.51, 1, 4.79, 'ward'));
  bed(k, 10.47, 17.19, 7.63);
  bed(k, -10.87, 13.42, 7.27);
  driveCircle(k, -5.38, 14.67, 9.89);
  if (!near) return;
  for (const s of sides) at(10.47 + 4.38 * s, 0, 12.44, pi * s / 2, () => bays(k, 6.54, 1, 4.79, 'ward'));
  k.hvac(10.47, 5.19, 12.44);
  k.tree(-14.55, .16, 16.99, 6.32);
}

function teachingBlock(k: Kit, x: number, z: number, w: number, d: number, floors: number, openEnds = 0) {
  const { box, at, near } = k;
  const pitch = 4.12, h = pitch * floors + .36;
  box(x, h / 2 + .08, z, w, h - .16, d, 0xa65543, 'brick');
  box(x, .64, z, w + .16, .97, d + .17, buff, 'stone');
  parapet(k, x, h, z, w, d, 0xdfd5c4);
  for (const s of sides) {
    at(x, 0, z + s * d / 2, s < 0 ? pi : 0, () => bays(k, w - .57, floors, pitch, 'school'));
    if (openEnds === s || openEnds === 2) at(x + w * s / 2, 0, z, s * pi / 2, () => bays(k, d - .73, floors, pitch, 'school'));
  }
  if (!near) return;
  for (let i = 1; i < floors; i++) box(x, i * pitch + .11, z, w + .26, .21, d + .27, 0xe7d2b4, 'stone');
  for (const s of sides) for (const t of sides) {
    box(x + (w / 2 - .33) * s, h / 2, z + t * (d / 2 + .025), .41, h - .73, .41, oxblood, 'brick');
  }
  if (w > 10) k.hvac(x + w * .23, h + .18, z);
}

function playSchool(k: Kit) {
  const { box, beam, at, near } = k;
  site(k, 20, -5, 2, 5.84);
  lobby(k, -5, 2, 7.64, 18.35, 9.79, 0xb35e47, 'brick');
  teachingBlock(k, -13.49, -6.68, 9.34, 13.41, 2, -1);
  teachingBlock(k, 7.79, -8.97, 17.94, 13.13, 2, 1);
  box(-5, 4.46, 3.57, 7.54, .42, 3.51, 0x60585c, 'metal');
  row(k, 2, -5, 7.12, 2, 3.14, 2.56, 2.78, trim);
  at(-5, 0, -16.35, pi, () => row(k, 2, 0, 5.07, 0, 2.94, 2.07, 4.21, trim));
  // A shallow vaulted assembly hall over the entrance.
  const n = near ? 12 : 4;
  for (let i = 0; i < n; i++) {
    const a = i * 8.44 / n - 4.22, b = a + 8.44 / n;
    const A = 12.22 - .131 * a * a, B = 12.22 - .131 * b * b;
    const w = Math.hypot(b - a, B - A), roll = Math.atan2(B - A, b - a);
    box((a + b) / 2 - 5, (A + B) / 2, -7.2, w + .031, .37, 19.46, 0x706f72, 'metal', 0, 0, roll);
    box((a + b) / 2 - 5, (A + B) / 2, 2.55, w + .038, .45, .22, trim, 'stone', 0, 0, roll);
    const x = a - 5, X = b - 5;
    k.face([[x, 9.68, 2], [X, 9.68, 2], [X, B, 2], [x, A, 2]], brick, 'brick');
    k.face([[X, 9.68, -16.35], [x, 9.68, -16.35], [x, A, -16.35], [X, B, -16.35]], brick, 'brick');
    if (near) box(x, A + .17, -7.2, .119, .108, 19.42, zinc, 'metal');
  }
  at(-5, 10.37, 2.23, 0, () => clock(k, 0));
  for (const s of sides) {
    box(-5 + s * 3.41, 2.37, 4.58, .36, 4.26, .43, trim, 'stone');
    bed(k, s < 0 ? -13.48 : 7.59, s < 0 ? 1.24 : -1.08, s < 0 ? 7.67 : 15.61);
  }
  box(8.76, .239, 10.41, 16.83, .19, 14.19, 0xb49b77, 'stone');
  box(8.76, .339, 10.41, 16.23, .097, 13.58, 0xe0c59d, 'pave');
  // Climbing frame, pitched shade roof, slides with raised sides, and swings.
  const paint = 0x3477a1;
  for (const s of sides) {
    const x = 8.91 + 5.73 * s, z = 10.51 + 3.73 * s;
    box(x, 3.19, z, 2.85, .29, 2.85, paint, 'metal');
    for (const j of sides) for (const t of sides) box(x + 1.19 * j, 2.93, z + 1.19 * t, .16, 5.14, .16, signal, 'metal');
    k.roof(x, 5.49, z, 3.38, 1.47, 3.38, paint, 'metal');
    const end = z - s * 5.93;
    box(x, 2, z - s * 3.67, 1.78, .15, 5.31, paint, 'metal', 0, -s * .541);
    if (!near) continue;
    for (const dir of sides) {
      beam(x + dir * .83, 3.56, z - s * 1.24, x + dir * .83, .81, end, .24, 0x62a5c4, 'metal');
      beam(x + dir * .88, 3.33, z + s * 1.19, x + dir * .88, .37, z + s * 2.34, .15, gold, 'metal');
    }
    for (let i = 0; i < 5; i++) box(x, .78 + i * .57, z + s * (2.24 - i * .225), 1.81, .14, .26, gold, 'metal');
    for (const dir of sides) beam(8.91 + s * 2.3, .39, 10.51 + dir * 1.56, 8.91 + s * 2.3, 4.36, 10.51, .17, signal, 'metal');
    for (const dir of sides) box(8.91 + s * 1.08 + dir * .62, 2.89, 10.51, .068, 2.93, .068, steel, 'metal');
    box(8.91 + s * 1.08, 1.41, 10.51, 1.51, .16, .88, paint);
  }
  if (!near) return;
  box(8.91, 4.36, 10.51, 5.12, .17, .17, signal, 'metal');
  for (const z of [6.14, 11.32, 16.16]) k.tree(-15.27, .16, z, 7.87);
  for (let i = 0; i < 3; i++) {
    box(-10.14, .87, 5.48 + i * 4.64, 1.31, .24, 3.26, 0xb78445, 'wood');
    for (const s of sides) box(-10.14, .53, 5.48 + i * 4.64 + s * 1.19, 1.25, .66, .32, steel, 'metal');
  }
}

function academy(k: Kit) {
  const { at, box, near } = k;
  site(k, 20, 0, 1, 8.21);
  lobby(k, 0, 1, 8.48, 17.93, 16.22, 0xa4563d, 'brick');
  parapet(k, 0, 16.22, -7.965, 8.48, 17.93);
  box(0, 4.78, 3.07, 9.61, .65, 4.73, buff, 'stone');
  box(0, 4.47, 5.44, 9.81, .28, .32, steel, 'metal');
  box(0, 9.99, 1.16, 6.43, 9.39, .38, 0x466579, 'curtain');
  at(0, 0, -16.93, pi, () => bays(k, 7.44, 4, 3.94, 'school'));
  teachingBlock(k, -10.97, -9.83, 13.46, 10.71, 3, -1);
  teachingBlock(k, 10.97, -9.83, 13.46, 10.71, 3, 1);
  // A separate classroom wing faces the sheltered drop-off plaza.
  at(-13.67, 0, 8.57, pi / 2, () => teachingBlock(k, 0, 0, 16.97, 8.64, 3, 2));
  box(-13.67, 4.61, -2.19, 6.26, .42, 4.63, zinc, 'metal');
  box(-13.67, .204, -2.19, 6.41, .18, 4.78, 0xd4cbb8, 'pave');
  box(9.27, .172, 12.91, 18.51, .117, 12.94, 0x787777, 'concrete');
  box(-6.43, .189, 4.26, 6.02, .108, 8.67, 0xd0c8b7, 'pave');
  for (const s of sides) {
    box(s * 3.51, 2.34, 4.76, .58, 4.47, .58, trim, 'stone');
    box(s * 3.41, 10.06, 1.22, .44, 10.56, .64, 0xe3d2bc, 'stone');
    bed(k, s * 8.77, -3.2, 6.34);
    if (near) {
      box(s * 1.13, 10.06, 1.44, .117, 9.32, .21, zinc, 'metal');
      at(4.24 * s, 0, -1.57, s * pi / 2, () => bays(k, 4.67, 4, 3.9, 'school'));
      k.hvac(s * 1.91, 16.4, -5.38, 1.41);
      if (s === 1) for (const z of [7.03, 12.87, 18.59]) box(11.29, .248, z, 12.01, .048, .11, chalk);
    }
  }
  for (let i = 0; i <= 4; i++) {
    box(5.41 + 3.03 * i, .256, 12.8, .119, .049, 11.64, chalk);
    if (near) box(0, 5.59 + i * 2.27, 1.44, 6.43, .1, .17, zinc, 'metal');
  }
  if (!near) return;
  for (let i = 0; i < 3; i++) k.tree(8.23 + i * 4.08, .16, 2.28, 7.27);
  k.tree(-6.07, .16, 14.17, 7.11);
  box(0, 4.43, 4.57, 4.87, .082, .41, night, 'lit');
}

function courtyardSchool(k: Kit) {
  const { box, drum, at, near } = k;
  site(k, 20, 0, -5, 4.21);
  lobby(k, 0, -5, 7.24, 13.84, 15.31, 0xb46a4f, 'brick');
  parapet(k, 0, 15.31, -11.92, 7.24, 13.84);
  at(0, 4.52, -5, 0, () => bays(k, 6.77, 2, 4.12, 'school'));
  at(0, 0, -18.84, pi, () => bays(k, 6.53, 3, 4.41, 'school'));
  box(0, 4.29, -3.43, 7.63, .49, 3.62, 0xbeb9a7, 'stone');
  badge(k, 0, 14.07, -4.87, blue);
  // A paved axis bisects the oval quad for a direct, level approach.
  drum(0, .195, 6.57, 18.59, .119, 0xccc6b6, 'pave', 18.59, 32);
  drum(0, .251, 6.57, 14.61, .034, 0x799456, 'grass', 14.61, 32);
  box(0, .273, 6.57, 21.64, .011, 2.04, 0xd0c8b7, 'pave');
  for (const s of sides) {
    teachingBlock(k, s * 11.21, -12.64, 15.18, 9.53, 3);
    const length = s > 0 ? 23.88 : 18.06;
    at(s * 14.89, 0, length / 2 - 7.85, pi / 2 * s, () => teachingBlock(k, 0, 0, length, 7.8, 3, -s));
    bed(k, s * 8.16, -6.65, 4.87);
    at(s * 18.8, 0, -12.64, s * pi / 2, () => {
      box(0, 6.29, .22, 3.18, 10.96, .54, 0x527388, 'curtain');
      if (near) {
        for (const t of sides) box(t * 1.77, 6.31, .19, .39, 11.45, .68, trim, 'stone');
        for (let j = 0; j < 5; j++) box(0, 1.39 + 2.45 * j, .54, 3.25, .24, .21, zinc, 'metal');
      }
    });
    box(2.93 * s, 2.37, -2.23, .38, 4.15, .41, steel, 'metal');
    if (!near) continue;
    for (const z of [-2.49, 10.92]) k.tree(s * 8.49, .15, z, 5.61);
    for (const t of sides) {
      box(5.82 * s, .83, 6.57 + t * 7.26, 2.82, .18, .77, 0x975e3c, 'wood', s * t * .61);
      for (const j of sides) box(5.82 * s + .79 * j, .47, 6.57 + t * 7.26 - .56 * j * s * t, .27, .67, .32, steel, 'metal');
    }
  }
  box(-11.48, .176, 15.23, 12.83, .088, 7.59, 0x7d7a75, 'concrete');
  if (near) for (let i = 0; i < 5; i++) box(-17.51 + i * 3.01, .239, 15.27, .094, .046, 6.64, chalk);
}


// Middle service levels. Keep access on the centreline even on the L-shaped
// plans, with the apparatus bays and the personnel entrance on separate axes.
function districtPolice(k: Kit) {
  const { box, at, near } = k;
  site(k, 10, 0, 3, 5.38, true);
  lobby(k, 0, 3, 5.43, 11.74, 10.27, 0xe9e3d8, 'stone', steel);
  box(0, 10.32, 2.85, 6.1, .49, 1.12, chalk, 'stone');
  box(0, 9.94, -2.94, 5.42, .69, 10.46, 0x777779, 'concrete');
  box(0, 10.15, -8.67, 5.63, .59, .54, trim, 'stone');
  box(0, 10.32, -2.94, 5.29, .12, 10.74, 0x777779, 'concrete');
  row(k, 2, 0, 6.46, 3, 2.22, 1.44, 2.36, steel);
  at(0, 0, -8.74, pi, () => bays(k, 4.68, 2, 4.69, 'clinic'));
  badge(k, 0, 8.86, 3.09, blue);
  box(0, 4.46, 3.7, 5.64, .47, 2.11, trim, 'stone');
  box(0, 4.38, 4.71, 5.31, .23, .19, blue, 'metal');
  for (const s of sides) {
    const x = 5.81 * s;
    box(x, 4.63, -3.09, 6.19, 8.99, 10.44, brick, 'brick');
    box(x, 4.61, -3.09, 6.49, .24, 10.81, trim, 'stone');
    box(x, .73, -3.09, 6.47, 1.18, 10.79, 0xc3b9a2, 'stone');
    parapet(k, x, 9.13, -3.09, 6.19, 10.44);
    for (const y of [2.91, 6.93]) {
      row(k, 2, x, y, 2.13, 2.53, 1.44, 2.09, steel);
      at(x, y, -8.31, pi, () => row(k, 2, 0, 0, 0, 2.53, 1.44, 2.08, steel));
      at(s * 8.905, y, -3.09, s * pi / 2, () => row(k, 3, 0, 0, 0, 2.84, 1.51, 2.09, steel));
    }
    box(s * 2.42, 2.2, 4.34, .41, 4.13, .52, trim, 'stone');
    bed(k, x, 3.31, 5.02, .99);
    if (!near) continue;
    box(s * 2.42, .64, 4.34, .65, .92, .74, stone, 'stone');
    box(s * 2.42, 4.02, 4.34, .74, .41, .83, chalk, 'stone');
    box(s * 1.83, 2.87, 3.13, .29, .96, .31, night, 'lit');
    box(s * 8.79, 4.66, 1.66, .35, 8.9, .31, zinc, 'metal');
    for (let i = 0; i < 3; i++) box(s * (3.15 + i * 2.94), .158, 7.08, .11, .049, 4.89, chalk);
  }
  k.hvac(-5.92, 9.31, -4.11, 1.26);
  if (!near) return;
  for (const z of [-5.71, -1.65]) {
    k.drum(5.18, 9.89, z, .45, 1.23, zinc, 'metal');
    k.drum(5.18, 10.49, z, .67, .14, steel, 'metal');
  }
  k.drum(-8.98, 3.76, 4.61, .112, 7.22, zinc, 'metal');
  box(-7.93, 6.73, 4.61, 2.09, 1.11, .08, blue);
  box(-7.93, 6.42, 4.61, 2.09, .11, .12, chalk);
}

function dispatch(k: Kit) {
  const { box, at, near } = k;
  site(k, 10, 0, 3, 4.36, true);
  lobby(k, 0, 3, 4.42, 11.02, 13.82, 0x868f95, 'metal', steel);
  box(0, 8.97, 3.03, 3.41, 8.91, .27, 0x30516c, 'curtain');
  box(0, 4.31, 3.84, 4.76, .33, 2.06, chalk, 'metal');
  box(0, 13.92, -2.51, 4.58, .26, 11.23, chalk, 'stone');
  badge(k, 0, 10.82, 3.24, blue);
  // Overhanging glazed command room, lower communications wing and roof plant.
  box(-5.48, 6.65, -1.36, 6.54, 13.05, 14.13, 0xd8d9d3, 'concrete');
  box(5.53, 4.52, -4.46, 6.64, 8.77, 8.18, 0xc1c6c5, 'metal');
  parapet(k, -5.48, 13.18, -1.36, 6.54, 14.13, chalk);
  parapet(k, 5.53, 8.91, -4.46, 6.64, 8.18, chalk);
  at(-5.48, 0, 5.705, 0, () => {
    box(0, 8.55, .28, 5.42, 7.02, .87, 0x3e6680, 'curtain');
    box(0, 4.99, .33, 5.68, .47, 1.02, chalk, 'concrete');
    box(0, 12.22, .33, 5.68, .47, 1.02, chalk, 'concrete');
    k.win(0, 2.6, 0, 4.54, 1.32, steel, 0x426580, 3);
    if (near) {
      box(0, 8.59, .73, 5.49, .32, .19, steel, 'metal');
      for (let i = -1; i <= 1; i++) box(i * 1.29, 8.59, .74, .09, 6.63, .18, zinc, 'metal');
    }
  });
  at(-8.75, 0, -1.36, -pi / 2, () => bays(k, 12.81, 3, 4.21, 'ward'));
  at(-5.48, 0, -8.425, pi, () => bays(k, 5.96, 3, 4.21, 'clinic'));
  at(5.53, 0, -.37, 0, () => bays(k, 6.22, 2, 4.21, 'ward'));
  at(5.53, 0, -8.55, pi, () => bays(k, 6.22, 2, 4.21, 'ward'));
  at(8.85, 0, -4.46, pi / 2, () => bays(k, 7.57, 2, 4.21, 'ward'));
  at(0, 0, -8.02, pi, () => bays(k, 4.07, 3, 4.21, 'clinic'));
  k.hvac(-5.69, 13.36, -4.89, 1.51);
  k.hvac(5.36, 9.09, -5.91, 1.12);
  bed(k, -5.66, 7.04, 5.06);
  bed(k, 8.44, 8.86, 1.96);
  if (!near) return;
  box(0, 9.04, 3.21, .11, 8.94, .19, zinc, 'metal');
  for (let i = 0; i < 3; i++) box(2.71 + i * 3.06, .168, 4.83, .107, .056, 5.54, chalk);
  for (const s of sides) {
    k.drum(4.99 + s * 1.42, 9.65, -2.77, .87, 1.14, zinc, 'metal');
    k.drum(4.99 + s * 1.42, 10.27, -2.77, 1.08, .12, steel, 'metal');
    box(s * 1.74, 2.74, 3.14, .21, 1.35, .29, night, 'lit');
    k.beam(s * 1.91, 3.34, 3.12, s * 1.91, 4.18, 4.71, .15, zinc, 'metal');
  }
  box(-5.48, 13.57, 1.91, 3.92, .43, 2.29, zinc, 'metal');
  box(-5.48, 13.81, 1.91, 3.61, .21, 2.09, 0x68839a, 'glass');
}

function doubleFire(k: Kit) {
  const { box, at, near } = k;
  site(k, 10, 0, 4, 16.94);
  lobby(k, 0, 4, 3.61, 11.92, 9.41, brick, 'brick', oxblood);
  box(0, 4.36, 4.48, 3.77, .45, 1.44, trim, 'stone');
  for (const s of sides) {
    box(s * 5.39, 4.79, -2, 7.17, 9.28, 11.76, brick, 'brick');
    bay(k, s * 5.11, 3.88, 5.42, 4.27);
    row(k, 3, s * 5.38, 7.08, 3.88, 2.12, 1.15, 1.91, buff);
    at(s * 8.975, 0, -2, s * pi / 2, () => {
      row(k, 4, 0, 7.19, 0, 2.44, 1.25, 2.11, trim);
      row(k, 2, 0, 2.97, 0, 4.91, 1.72, 1.42, steel);
    });
    box(s * 8.48, 4.74, 4.03, .86, 9.21, .52, 0x964535, 'brick');
    box(s * 8.48, 1.01, 4.06, .91, 1.49, .65, stone, 'stone');
    box(s * 1.67, 4.77, 4.11, .41, 9.17, .51, trim, 'stone');
    if (!near) continue;
    k.hvac(5.22 * s, 9.61, -4.32, .96);
    k.drum(s * 1.81, 1, 5.65, .33, 1.49, gold, 'metal');
    k.drum(s * 1.81, 1.44, 5.65, .35, .29, steel, 'metal');
  }
  box(0, 5.19, -2, 18.21, .29, 12.92, trim, 'stone');
  parapet(k, 0, 9.43, -2, 17.95, 11.76);
  // Arched central cornice rises above the flat roof and aligns with the bays.
  const n = near ? 12 : 4;
  for (let i = 0; i < n; i++) {
    const a = i * 9.92 / n - 4.96, b = a + 9.92 / n;
    const A = 11.53 - .054 * a * a, B = 11.53 - .054 * b * b;
    const roll = Math.atan2(B - A, b - a);
    box((a + b) / 2, (A + B) / 2, 4.23, Math.hypot(B - A, b - a) + .038, .36, .86, trim, 'stone', 0, 0, roll);
    k.face([[a, 9.55, 4.42], [b, 9.55, 4.42], [b, B, 4.42], [a, A, 4.42]], brick, 'brick');
    k.face([[b, 9.55, 3.94], [a, 9.55, 3.94], [a, A, 3.94], [b, B, 3.94]], brick, 'brick');
  }
  box(0, 8.91, 4.19, 3.58, 2.66, .53, brick, 'brick');
  box(0, 6.56, 4.14, 2.61, 1.61, .38, steel, 'blind');
  badge(k, 0, 9.46, 4.53, signal);
  at(0, 0, -7.88, pi, () => bays(k, 16.94, 2, 4.41, 'school'));
  if (!near) return;
  for (const t of sides) {
    k.drum(t * .58, 10.31, -.59, .43, 1.47, zinc, 'metal');
    k.drum(t * .58, 11.03, -.59, .56, .17, steel, 'metal');
  }
}

function brigade(k: Kit) {
  const { at, near, box } = k;
  site(k, 10, 0, 0, 4.45, true);
  lobby(k, 0, 0, 4.73, 8.85, 11.29, brick, 'brick', 0x70312a);
  parapet(k, 0, 11.29, -4.425, 4.73, 8.85);
  box(0, 4.31, .53, 4.73, .36, 1.87, trim, 'stone');
  k.win(0, 6.32, 0, 2.59, 2.58, buff, 0x466583, 3);
  badge(k, 0, 9.51, .1, signal);
  // The appliance hall opens sideways onto the paved forecourt.
  box(-5.91, 3.02, -.59, 6.94, 5.77, 15.58, brick, 'brick');
  parapet(k, -5.91, 5.91, -.59, 6.94, 15.58);
  at(-2.44, 0, 3.22, pi / 2, () => {
    for (const s of sides) bay(k, s * 1.94, 0, 3.02, 4.12);
  });
  box(-5.91, 7.07, 5.33, 6.12, 2.81, 3.67, brick, 'brick');
  k.roof(-5.91, 8.47, 5.33, 6.75, 1.49, 4.35, slate, 'slate', 0);
  row(k, 2, -5.91, 7.25, 7.18, 2.56, 1.66, 1.57, buff);
  row(k, 2, -5.91, 3.27, 7.2, 2.78, 1.84, 2.08, buff);
  box(5.87, 4.16, -4.57, 7.01, 8.05, 7.44, 0xa4553c, 'brick');
  parapet(k, 5.87, 8.19, -4.57, 7.01, 7.44);
  for (const y of [2.38, 6.19]) {
    k.win(5.87, y, -.85, 5.99, 2.03, buff, 0x456272, 5);
    box(5.87, y + 1.14, -.63, 6.31, .25, .48, trim, 'stone');
  }
  at(9.375, 0, -4.57, pi / 2, () => bays(k, 6.52, 2, 3.97, 'school'));
  at(-9.38, 0, -.59, -pi / 2, () => bays(k, 14.43, 1, 5.76, 'school'));
  at(-5.91, 0, -8.38, pi, () => bays(k, 6.19, 1, 5.58, 'school'));
  at(0, 0, -8.85, pi, () => bays(k, 4.33, 2, 4.96, 'clinic'));
  at(5.87, 0, -8.29, pi, () => bays(k, 6.53, 2, 3.97, 'school'));
  bed(k, -5.91, 8.41, 5.84);
  bed(k, 5.91, 8.41, 5.76);
  if (!near) return;
  for (const x of [3.38, 6.08, 8.78]) box(x, .175, 3.04, .117, .057, 6.51, chalk);
  k.hvac(6.16, 8.37, -5.94);
  k.hvac(-6.19, 6.09, -4.78);
  k.drum(0, 12.17, -1.91, .52, 1.42, steel, 'metal');
  k.drum(0, 13.09, -1.91, .53, .68, zinc, 'metal', 2.18);
  k.drum(0, 13.82, -1.91, .094, 1.09, steel, 'metal');
}

// Long college wings use a single inset glass band per storey. Projecting
// brick piers run between openings and bound the glass on the visible sides.
function collegeWing(k: Kit, x: number, z: number, w: number, d: number, h: number, hip = true) {
  const { box, at, near } = k;
  box(x, h / 2 + .08, z, w, h - .16, d, 0x9a503e, 'brick');
  box(x, h, z, w + .49, .43, d + .49, trim, 'stone');
  if (hip) k.roof(x, h + .22, z, w + .61, Math.min(3.21, d * .36), d + .61, 0x5d5a60, 'slate', 1.94);
  else box(x, h + .26, z, w - .61, .22, d - .61, 0x646166, 'concrete');
  for (let i = 0; i < 4; i++) {
    const span = (i % 2 ? d : w) - 1.29, length = i % 2 ? w : d;
    at(x, 0, z, i * pi / 2, () => {
      const wall = length * .5;
      if (!near) {
        box(0, h * .53, wall + .072, span, h * .62, .19, 0x795e53, 'curtain');
        return;
      }
      const n = Math.round(span / 3.32), floors = h > 10 ? 3 : 2;
      for (let j = 0; j < floors; j++) {
        const y = h * (j + .55) / floors;
        box(0, y, wall + .105, span, h * .57 / floors, .22, 0x506273, 'curtain');
        box(0, y - h * .285 / floors, wall + .26, span + .83, .23, .46, buff, 'stone');
      }
      for (let j = 0; j <= n; j++) box(span * (j / n - .5), h * .5, wall + .144,
        span * .31 / n, h - .34, .38, 0x9d503d, 'brick');
    });
  }
}

function academyGate(k: Kit, front: number, h: number, w: number, depth: number) {
  lobby(k, 0, front, w, depth, h, 0xa4553c, 'brick', 0x705038);
  k.box(0, h, front - depth / 2, w + .47, .43, depth + .47, trim, 'stone');
  k.roof(0, h + .22, front - depth / 2, depth + .62, 3.43, w + .62, slate, 'slate', 0, pi / 2);
  k.face([[-w / 2, h + .22, front + .36], [w / 2, h + .22, front + .36], [0, h + 3.63, front + .36]], trim, 'stone');
  row(k, 2, 0, h * .69, front, w * .41, 2.26, 3.01, trim);
  k.at(0, 0, front - depth, pi, () => bays(k, w - .94, 2, h / 2, 'school'));
  for (const s of sides) {
    k.box(s * (w * .5 - .52), h * .5, front + .41, .83, h - .44, .98, trim, 'stone');
    k.box(s * 2.14, 2.32, front + 1.85, .56, 4.27, .61, trim, 'stone');
  }
  k.box(0, 4.58, front + 1.18, 5.89, .41, 2.68, trim, 'stone');
  k.roof(0, 4.78, front + 1.18, 2.79, 1.27, 5.93, buff, 'stone', 0, pi / 2);
  if (k.near) badge(k, 0, h + 1.34, front + .44, blue);
}

function groveCollege(k: Kit) {
  site(k, 30, 0, -6, 5.71);
  academyGate(k, -6, 11.61, 10.51, 18.39);
  for (const s of sides) {
    collegeWing(k, s * 12.62, -17.31, 14.73, 11.11, 9.48);
    k.box(s * 10.68, .196, 4.67, 15.58, .12, 3.43, 0xcac1b2, 'pave');
    k.box(s * 18.77, .199, -3.49, 3.16, .12, 13.57, 0xcac1b2, 'pave');
    bed(k, s * 12.13, -9.83, 8.18);
    k.tree(s * 8.01, .16, -5.34, 8.12);
    if (!k.near) continue;
    for (const z of [-19.45, -11.88, 3.37]) k.tree(s * 24.36, .16, z, 8.72);
    for (let i = 0; i < 4; i++) k.tree(s * 6.46, .16, 8.57 + i * 5.17, 7.24);
    k.box(s * 2.09, 2.83, -5.78, .29, .73, .39, night, 'lit');
  }
  for (const s of sides) k.at(5.255 * s, 0, -8.97, s * pi / 2, () => bays(k, 4.83, 2, 5.54, 'school'));
  // Formal lecture hall, barrel vault and freestanding colonnade.
  k.box(-17.88, 4.54, 15.19, 16.91, 8.79, 11.57, 0xc9ae8c, 'stone');
  const n = k.near ? 12 : 4;
  for (let i = 0; i < n; i++) {
    const a = i * 13.19 / n - 6.595, b = a + 13.19 / n;
    const A = 12.09 - .069 * a * a, B = 12.09 - .069 * b * b;
    k.box(-17.88, (A + B) / 2, 15.19 + (a + b) / 2, 17.73, .36, Math.hypot(B - A, b - a) + .05,
      0x756e67, 'metal', 0, -Math.atan2(B - A, b - a));
    for (const s of sides) {
      const x = -17.88 + 8.47 * s;
      const points: [number, number, number][] = [[x, 8.91, 15.19 + a], [x, A, 15.19 + a],
        [x, B, 15.19 + b], [x, 8.91, 15.19 + b]];
      k.face(s < 0 ? points.reverse() : points, trim, 'stone');
    }
  }
  for (let j = -2; j <= 2; j++) k.drum(-17.88 + 3.49 * j, 4.53, 22.27, 1.06, 8.57, trim, 'stone', .83, 8);
  k.box(-17.88, 8.84, 21.76, 17.71, .58, 3.21, chalk, 'stone');
  row(k, 4, -17.88, 4.51, 20.99, 3.51, 1.92, 5.03);
  k.at(-17.88, 0, 9.41, pi, () => bays(k, 15.61, 2, 4.44, 'school'));
  for (const s of sides) k.at(-17.88 + 8.455 * s, 0, 15.19, s * pi / 2, () => bays(k, 10.51, 2, 4.44, 'school'));
  k.at(18.64, 0, 15.61, pi / 2, () => collegeWing(k, 0, 0, 19.02, 12.27, 11.11));
  k.box(0, .178, 26.65, 24.71, .119, 5.31, 0x767775, 'concrete');
  if (k.near) for (const s of sides) for (let j = 0; j < 4; j++)
    k.box(s * (3.33 + j * 2.91), .259, 26.68, .117, .057, 4.97, chalk);
}

function quadCollege(k: Kit) {
  const { box, at, near } = k;
  site(k, 30, 0, -12, 6.91);
  academyGate(k, -12, 15.11, 12.67, 14.89);
  for (const s of sides) {
    collegeWing(k, s * 16.46, -21.15, 20.22, 9.98, 11.71);
    at(s * 6.335, 0, -14.09, s * pi / 2, () => bays(k, 3.63, 3, 4.91, 'school'));
    at(s * 21.62, 0, -4.43, s * pi / 2, () => collegeWing(k, 0, 0, 23.41, 9.88, 11.71));
    collegeWing(k, s * 17.08, 21.17, 19.03, 10.43, 11.71);
    at(s * 21.62, 0, 11.65, s * pi / 2, () => collegeWing(k, 0, 0, 9.48, 9.91, 8.19));
    box(s * 14.18, .211, 1.21, 3.87, .114, 28.27, 0xd8c8b3, 'pave');
    for (const z of [-10.81, 13.21]) box(s * 7.76, .221, z, 8.84, .11, 3.97, 0xd8c8b3, 'pave');
    for (const z of [-7.21, 8.49]) k.tree(s * 10.61, .16, z, 6.73);
    if (!near) continue;
    for (const z of [-14.14, 10.33, 17.24]) {
      box(s * 21.62, 6.56, z, 10.53, 12.86, 5.59, 0xbb8b69, 'brick');
      k.roof(s * 21.62, 13.01, z, 11.06, 2.69, 6.16, slate, 'slate', 0, 0);
      at(s * 16.35, 0, z, -s * pi / 2, () => bays(k, 5.17, 3, 4.24, 'clinic'));
    }
    for (let j = 0; j < 3; j++) box(s * (4.11 + .69 * j), 7.37, -11.42, .41, 14.22, .62, trim, 'stone');
  }
}

function sportsCollege(k: Kit) {
  const { box, at, near, drum } = k;
  site(k, 30, -4, -4, 5.34);
  at(-4, 0, 0, 0, () => academyGate(k, -4, 12.59, 9.43, 12.24));
  for (const s of sides) at(-4 + 4.715 * s, 0, -10.21, pi * s / 2, () => bays(k, 10.94, 3, 4.07, 'school'));
  // A pair of brick quadrangles and a stadium, each with a separate lawn.
  for (const [x, z] of [[-16.49, 12.64], [-16.49, -15.62]]) {
    for (const s of sides) {
      collegeWing(k, x, z + s * 8.62, 19.09, 5.24, 8.82);
      at(x + 7.07 * s, 0, z, pi * s / 2, () => collegeWing(k, 0, 0, 11.97, 4.96, 8.82));
      box(x + 7.11 * s, 5.41, z + 8.68 * s, 5.31, 10.48, 5.43, 0x9d4c38, 'brick');
      k.roof(x + 7.11 * s, 10.66, z + 8.68 * s, 5.74, 2.83, 5.74, slate, 'slate');
      if (near) k.tree(x + s * 2.41, .16, z, 6.16);
    }
    if (near) {
      k.drum(x + 7.11, 14.57, z + 8.68, .107, 3.71, steel, 'metal');
      box(x + 8.31, 15.79, z + 8.68, 2.41, 1.19, .06, signal);
    }
  }
  for (const [z, d, w] of [[-13.59, 21.41, 26.12], [14.43, 14.72, 22.84]]) {
    const r = d / 2, x = 14.32, half = (w - d) / 2;
    box(x, .203, z, 2 * half, .109, d, 0xb76052, 'concrete');
    for (const s of sides) drum(x + half * s, .207, z, d, .112, 0xb76052, 'concrete', d, 24);
    box(x, .282, z, w * .67, .089, d * .57, 0x719455, 'grass');
    box(x, .346, z, .13, .065, d * .54, chalk);
    for (const s of sides) {
      box(x + s * w * .32, .346, z, .113, .065, d * .54, chalk);
      box(x, .346, z + s * d * .27, w * .644, .065, .124, chalk);
      if (near) box(x + s * w * .32, 1.12, z, .18, 1.59, 3.42, 0xb9c2c2, 'blind');
    }
    if (z > 0) continue;
    // Curved stands constructed from radial sections around two semicircles.
    const n = near ? 16 : 6;
    for (const s of sides) {
      box(x, 3.13, z + s * r, half * 2, 5.98, 2.74, zinc, 'metal');
      box(x, 6.26, z + s * r, half * 2, .47, 3.48, chalk, 'metal');
      for (let i = 0; i < n; i++) {
        const a = ((i + .5) / n - .5) * pi + s * pi / 2;
        const span = (r + 1.53) * 2 * Math.tan(pi / (2 * n));
        at(x + s * half + Math.sin(a) * r, 0, z + Math.cos(a) * r, a, () => {
          box(0, 3.13, 0, span, 5.98, 2.74, 0x536272, 'metal');
          box(0, 6.26, 0, span + .09, .47, 3.48, chalk, 'metal');
          if (!near) return;
          box(0, 3.04, 1.44, .46, 5.81, .55, chalk, 'stone');
          box(0, 3.73, 1.39, span, 2.31, .12, 0x456783, 'glass');
          box(0, 3.55, -1.86, span * .83, 4.63, 1.51, 0x8e453e, 'metal', 0, -.41);
        });
      }
    }
  }
  box(11.84, .207, 1.88, 30.87, .087, 3.98, 0xc8beac, 'pave');
  if (near) for (const x of [3.62, 13.61, 24.21]) k.tree(x, .16, 25.76, 7.61);
}

function futureCollege(k: Kit) {
  const { at, box, drum, near, face } = k;
  site(k, 30, 0, 0, 6.46);
  lobby(k, 0, 0, 9.16, 11.88, 6.74, 0xb9cbd5, 'metal');
  box(0, 4.92, 1.53, 10.37, .68, 4.77, chalk, 'metal');
  // Curved white ribbon and alternating horizontal glazing around an open court.
  const n = near ? 13 : 7;
  for (const side of sides) {
    for (let j = 0; j < n; j++) {
      const a = side * (.72 + 2.26 * (j + .5) / n);
      const h = 9.58 + 3.17 * (1 - j / n);
      const span = 2 * Math.tan(1.13 / n);
      at(Math.sin(a) * 21.37, 0, Math.cos(a) * 21.37, a, () => {
        box(0, h / 2 + .08, 0, 25.63 * span, h - .16, 7.95, 0x3f657e, 'curtain');
        box(0, h, 0, 26.26 * span, .74, 9.31, chalk, 'metal');
        if (near) {
          for (let i = 0; i < 3; i++) box(0, h * (i + .14) / 3, 0, 26.11 * span, .73, 8.86, 0xd4e2eb, 'metal');
          box(0, h / 2, 4.11, .26, h, .39, zinc, 'metal');
          if (j % 4 === 1) k.hvac(0, h + .37, 0);
        }
      });
    }
  }
  // Two blade-shaped research towers rise at the ends of the ring.
  for (const s of sides) {
    const a = s * .79;
    at(21.3 * Math.sin(a), 0, 21.3 * Math.cos(a), a, () => {
      box(0, 9.21, 0, 3.43, 17.92, 6.29, 0x5983a4, 'curtain');
      for (const t of sides) {
        k.beam(t * 2.71, .18, 2.89, t * 1.81, 18.59, 2.89, .64, chalk, 'metal');
        box(t * 1.81, 15.33, 0, .45, 5.94, 6.11, chalk, 'metal');
      }
      box(0, 18.38, 0, 4.25, .65, 6.67, chalk, 'metal');
    });
  }
  // Loft the tapered glass spire along two bending axes with swept white ribs.
  const levels = [[5.91, 6.61, -5.31], [9.44, 5.04, -5.71], [19.42, 3.47, -6.86],
    [28.54, 2.94, -8.44], [34.35, 2.34, -9.46]];
  const steps = near ? 24 : 10;
  for (let i = 0; i < steps; i++) {
    for (let j = 1; j < levels.length; j++) {
      const p = (idx: number, step: number): [number, number, number] => {
        const [h, r, z] = levels[idx], phase = step * 2 * pi / steps;
        return [r * Math.sin(phase), h + .19 * r * Math.cos(phase), z + .84 * r * Math.cos(phase)];
      };
      const a = p(j - 1, i), b = p(j - 1, i + 1), c = p(j, i + 1), d = p(j, i);
      face([a, b, c, d], 0x447caa, 'curtain');
      if (i % (near ? 4 : 2) === 0) k.beam(...a, ...d, .62, chalk, 'metal');
      if (j === levels.length - 1) face([d, c, [0, 34.35, -9.46]], chalk, 'metal');
    }
  }
  for (const side of sides) {
    const x = side * 11.19;
    drum(x, .271, 11.34, 9.23, .29, chalk, 'stone', 9.23, 24);
    drum(x, .43, 11.34, 8.44, .23, 0x3394ba, 'pool', 8.44, 24);
    drum(x, 1.57, 11.34, 1.07, 2.21, 0xa2c8ce, 'metal', .31);
    box(x, .226, 22.26, 15.91, .095, 3.17, 0xd5cfbf, 'pave');
    if (!near) continue;
    for (const z of [-8.11, -1.84, 5.14]) k.tree(side * 12.52, .16, z, 7.46);
    for (let i = 0; i < 8; i++) {
      const a = i * pi / 4;
      drum(x + Math.sin(a) * 3.32, .94, 11.34 + Math.cos(a) * 3.32, .21, 1.12, 0x92c9e8, 'lit', .12, 6);
    }
    box(side * 3.41, 2.34, 3.03, .44, 4.61, .44, chalk, 'metal');
    k.win(side * 2.96, 2.47, 0, 2.56, 3.88, zinc, 0x5178a2, 2);
    box(side * 11.41, 5.04, -5.49, 14.19, .65, 4.01, chalk, 'metal');
    box(side * 11.41, 7.96, -5.49, 14.19, .65, 4.01, chalk, 'metal');
    box(side * 11.41, 6.52, -5.49, 14.09, 2.37, 3.57, 0x507896, 'curtain');
    for (const x of [7.64, 15.21]) box(side * x, 2.44, -5.49, .85, 4.61, 1.07, chalk, 'concrete');
  }
  if (near) drum(0, 34.78, -9.46, .38, 1.48, signal, 'lit');
}

export const civic: Record<string, (k: Kit) => void> = {
  'services:0:0': precinct,
  'services:0:2': airPrecinct,
  'services:1:0': fireHouse,
  'services:1:2': fireCommand,
  'services:2:0': clinic,
  'services:2:2': wards,
  'services:3:0': school,
  'services:4:0': university,
  'normal:city_hall': cityHall,
  'normal:museum': museum,
  'services:0:4': watchTower,
  'services:1:4': glassStation,
  'services:3:2': campus,
  'services:5:3': powerStation,
  'services:2:1': outpatient,
  'services:2:3': medicalCenter,
  'services:2:4': linkedHospital,
  'services:3:1': playSchool,
  'services:3:3': academy,
  'services:3:4': courtyardSchool,
  'services:0:1': districtPolice,
  'services:0:3': dispatch,
  'services:1:1': doubleFire,
  'services:1:3': brigade,
  'services:4:1': groveCollege,
  'services:4:2': quadCollege,
  'services:4:3': sportsCollege,
  'services:4:4': futureCollege,
};
