import type { Sculpt as Kit, Skin, Point } from './kit';

// The level-one shell has the exact dimensions of a standard large home.
// Only that volume and its entrance disappear for drawRoom / drawDoors.
// +z = 15..20 stays completely free for the city's driveway and garage.
const X = 9.52, Z = 8.5, level = 4.2;
const white = 0xf3efe5, limestone = 0xe7d9be, iron = 0x374150, brass = 0xb89757;
const glass = 0x48677a, slate = 0x505c6e, oak = 0x764536, green = 0x4c733c;
const sides = [-1, 1], right = Math.PI / 2;

function grounds(k: Kit, formal = false, sidePool = false) {
  const { box, tree, near } = k;
  box(0, .055, -2.5, 39.6, .11, 34.9, 0x799656, 'grass');
  box(0, .15, -1.7, formal ? 26.8 : 33.6, .08, 26.4, formal ? 0xbeb49f : 0xe0d5c0, 'pave');
  box(0, .195, 11.6, formal ? 5.2 : 3.9, .06, 6.6, 0xdacfbb, 'pave');
  box(0, .77, -19.1, 39.3, 1.38, 1.23, green, 'leaf');
  // Rear garden, with clipped hedges against the service terrace.
  box(0, .23, -14.33, 27.1, .16, 1.94, 0x997e59, 'stone');
  box(0, .57, -14.37, 26.71, .76, 1.61, green, 'leaf');
  for (const s of sides) {
    if (formal) {
      box(s * 19.03, .74, -2.37, 1.2, 1.38, 34.4, green, 'leaf');
      if (!(sidePool && s > 0)) box(s * 14.13, .57, -.31, 1.05, .83, 18.19, 0x658442, 'leaf');
    } else {
      box(s * 19.03, .79, -2.37, .82, 1.55, 34.4, white, 'concrete');
      box(s * 18.31, .69, -2.37, 1.19, 1.14, 34.4, green, 'leaf');
    }
    tree(s * 15.75, .1, -16.3, 6.7, 0x587437);
    if (!near) continue;
    for (const z of [-18.41, -7.51, 3.04, 14.12]) {
      box(s * 19.06, .82, z, 1.42, 1.57, 1.45, formal ? 0xb9ad98 : white, 'stone');
      box(s * 19.06, 1.65, z, 1.57, .16, 1.6, limestone);
    }
    if (formal && !(sidePool && s > 0)) {
      for (const z of [-8.85, 1.96]) topiary(k, s * 15.67, z, z < 0 ? 5.86 : 4.77);
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 2.95 + .4;
      k.ball(s * a, .79, -16.32, 1.83, 1.55, 1.77, i % 2 ? green : 0x829949, 'leaf');
    }
    for (const z of [-11, -5, 1, 7, 13]) {
      box(s * 17.74, .6, z, .23, .95, .23, iron, 'metal');
      box(s * 17.74, 1.11, z, .26, .24, .26, 0xffdd9b, 'lit');
    }
  }
}

function topiary(k: Kit, x: number, z: number, h: number) {
  k.box(x, .92, z, .24, 1.62, .24, oak, 'wood');
  k.ball(x, h * .49, z, 2.03, h * .73, 2.1, 0x466732, 'leaf');
  k.ball(x, h * .72, z, 1.33, h * .62, 1.24, 0x63833b, 'leaf');
}

function core(k: Kit, paint: number, skin: Skin) {
  if (k.open) return;
  k.box(0, level / 2, 0, 2 * X, level, 2 * Z, paint, skin);
  k.box(0, 1.73, Z + .09, 2.5, 2.9, .13, glass, 'glass');
  k.box(0, 1.39, Z + .17, 1.8, 2.22, .09, oak, 'wood');
  if (!k.near) return;
  for (const s of sides) {
    k.box(s * .45, 1.95, Z + .225, .63, .76, .045, glass, 'glass');
    k.box(s * .45, .87, Z + .22, .68, .86, .045, 0x8c563a, 'wood');
    k.box(s * .13, 1.32, Z + .27, .046, .31, .093, brass, 'metal');
    k.box(s * 1.37, 1.65, Z + .14, .23, 3.05, .32, iron, 'metal');
    k.box(s * 1.87, 2.42, Z + .22, .29, .75, .33, iron, 'metal');
    k.box(s * 1.87, 2.42, Z + .34, .23, .57, .17, 0xffdb9c, 'lit');
  }
  k.box(0, 3.21, Z + .18, 3.13, .29, .46, white);
}

// Cornice, raking mouldings and a tympanum under the actual gable.
function pediment(k: Kit, x: number, y: number, z: number, w: number, d: number, rise: number, stone: number) {
  const front = z + d / 2;
  k.box(x, y - .21, z, w, .46, d, stone, 'stone');
  k.roof(x, y, z, d, rise, w, slate, 'slate', 0, right);
  if (!k.near) return;
  k.face([[x - w / 2, y, front + .09], [x + w / 2, y, front + .09], [x, y + rise, front + .09]], stone, 'stone');
  for (const s of sides) {
    k.beam(x + s * w / 2, y + .02, front + .15, x, y + rise + .05, front + .15, .26, white);
  }
  k.box(x, y, front + .11, w + .45, .2, .54, white);
  if (rise < 5) k.ball(x, y + rise * .41, front + .12, Math.min(1.7, rise * .59), Math.min(1.7, rise * .6), .29, 0xc8bba6, 'stone');
}

function chimney(k: Kit, x: number, z: number, y: number, tint: number) {
  k.box(x, y - 2.77, z, 1.27, 5.54, 1.51, tint, 'brick');
  if (!k.near) return;
  k.box(x, y - .32, z, 1.42, .18, 1.64, limestone);
  k.box(x, y, z, 1.55, .22, 1.75, limestone);
  for (const s of sides) k.drum(x, y + .4, z + s * .37, .56, .64, iron, 'metal');
}

function dormer(k: Kit, x: number, y: number, z: number) {
  k.box(x, y + .99, z - 1.25, 1.87, 2, 2.5, 0x8a8882, 'stone');
  k.roof(x, y + 1.99, z - 1.15, 2.93, .86, 2.24, iron, 'slate', 0, right);
  k.win(x, y + 1.11, z, 1.23, 1.57, white, glass);
}

function sash(k: Kit, x: number, y: number, z: number, shutters = false) {
  k.win(x, y, z, 1.77, 2.53, white, 0x455765, 2);
  if (!k.near) return;
  k.box(x, y + 1.37, z + .11, 2.19, .17, .32, limestone, 'stone');
  k.box(x, y + .19, z + .147, 1.7, .07, .083, white);
  if (shutters) for (const s of sides) {
    k.box(x + s * 1.24, y, z + .084, .54, 2.57, .15, 0x3e4e41, 'blind');
  }
}

function rearAndSides(k: Kit, floors: number, shutters = false) {
  for (const face of [1, 2, 3]) k.at(0, 0, 0, face * right, () => {
    const back = face === 2;
    const points = back ? [-7.3, -3.64, 0, 3.64, 7.3] : [-6.25, -2.09, 2.09, 6.25];
    for (let i = 0; i < floors; i++) {
      for (const x of points) {
        if (i === 2) k.win(x, 10.02, back ? Z : X, 1.49, 1.94, limestone, 0x455765, 2);
        else sash(k, x, 2.41 + i * level, back ? Z : X, shutters && back);
      }
    }
  });
}

function column(k: Kit, x: number, z: number, h: number, w: number) {
  k.drum(x, h / 2, z, w, h, limestone, 'stone', .84 * w, k.near ? 12 : 6);
  if (!k.near) return;
  for (const y of [.44, h - .18]) {
    k.box(x, y, z, w * 1.32, .36, w * 1.32, white, 'stone');
    k.drum(x, y + (y < 1 ? .23 : -.23), z, w * 1.26, .17, white, 'stone', w, 10);
  }
}

function parterre(k: Kit, x: number, clipped: boolean) {
  const tone = clipped ? 0x547335 : 0x6a863e;
  k.box(x, .18, 12.35, 10.77, .23, 4.98, 0x8b9b58, 'grass');
  for (const s of sides) {
    k.box(x + s * 5.01, .62, 12.35, .59, .87, 4.54, tone, 'leaf');
    k.box(x, .62, 12.35 + s * 1.95, 10, .87, .59, tone, 'leaf');
    if (!k.near) continue;
    for (let i = Math.abs(x) > 10 ? 3 : 1; i < 5; i++) {
      k.ball(x + s * i * .98, .73, 12.38, 1.23, .93 + .25 * (i % 2), 1.35, i % 2 ? tone : 0x829d49, 'leaf');
    }
  }
}

function fountain(k: Kit, x: number, z: number) {
  k.drum(x, .41, z, 4.28, .46, 0xc3b395, 'stone', 4.52, 16);
  k.drum(x, .65, z, 4.07, .09, 0x51b2c5, 'pool', 4.07, 16);
  if (!k.near) return;
  k.drum(x, 1.32, z, .86, 1.36, limestone, 'stone', .36);
  k.drum(x, 1.91, z, .68, .47, limestone, 'stone', 2.07);
  k.drum(x, 2.19, z, 1.77, .12, 0x6dcad2, 'pool');
  k.ball(x, 2.51, z, .62, .75, .62, white, 'stone');
}

function eastCoast(k: Kit, georgian: boolean) {
  grounds(k, true);
  const c = georgian ? 0xab5f47 : 0xe6dfcf;
  const skin = georgian ? 'brick' : 'stone';
  core(k, c, skin);
  k.box(0, 6.39, 0, X * 2, 4.38, Z * 2, c, skin);
  rearAndSides(k, 2, !georgian);
  k.box(0, 8.67, 0, 19.8, .36, 17.73, limestone, 'stone');
  k.roof(0, 8.85, 0, 20.25, 5.17, 18.03, georgian ? 0x535764 : slate, 'slate', georgian ? 4.5 : 6.05);
  for (const s of sides) {
    for (const y of [2.41, 6.61]) for (const x of [3.92, 7.36]) {
      sash(k, s * x, y, Z, !georgian);
    }
    if (k.near) {
      for (const t of sides) {
        k.box(s * X, 4.42, t * Z, .39, 8.34, .39, 0xd1bea6, 'stone');
        if (georgian) for (let i = 0; i < 11; i++) {
          k.box(s * (X + .02), .67 + .72 * i, t * (Z + .02), .77, .41, .77, 0xe0d0b8, 'stone');
        }
      }
      dormer(k, s * 7.02, 9.16, 8.64);
      k.at(0, 0, 0, Math.PI, () => dormer(k, s * 4.9, 9.18, 8.68));
    }
    chimney(k, s * 8.34, -1.1, 14.33, georgian ? 0x954d3b : 0xc1aa8f);
    parterre(k, s * (s === (georgian ? -1 : 1) ? 10.77 : 10), !georgian);
    if (k.near) {
      for (const z of [-6.25, 6.25]) {
        k.box(s * 10.43, .32, z, 1.21, .29, 1.46, 0x96896f, 'stone');
        k.box(s * 10.43, .47, z, .37, .14, .39, 0xffc887, 'lit');
      }
    }
  }
  k.box(0, 4.36, 0, 19.31, .26, 17.27, limestone, 'stone');
  if (georgian) {
    k.box(0, 6.53, Z + .29, 5.36, 4.46, .74, 0x984d39, 'brick');
    sash(k, 0, 6.33, Z + .66);
    pediment(k, 0, 9.06, 6.86, 6.57, 5.5, 2.47, limestone);
    for (const s of sides) {
      column(k, s * 2.19, 10.18, 3.99, .56);
      k.box(s * 2.53, 6.46, 9.25, .48, 4.19, .34, limestone, 'stone');
      k.tree(s * 16.3, .15, 7.92, 7.65, 0x547136);
    }
    k.box(0, 4.1, 9.62, 5.76, .46, 2.77, limestone, 'stone');
    fountain(k, -10.78, 12.35);
  } else {
    sash(k, 0, 6.59, Z);
    for (const x of [-4.56, -1.87, 1.87, 4.56]) column(k, x, 11.56, 8.58, .86);
    pediment(k, 0, 8.98, 8.4, 10.94, 8.6, 3.67, limestone);
    k.box(0, .22, 10.55, 10.85, .11, 4.54, 0xc5b39a, 'stone');
    if (k.near) for (const x of [-4.56, -1.87, 1.87, 4.56]) {
      k.drum(x, .32, 12.48, .48, .11, 0xffcb81, 'lit');
    }
    fountain(k, 10.78, 12.37);
  }
}

function turret(k: Kit, x: number, z: number) {
  const cream = 0xe4d5ba, d = 5.22;
  const n = k.near ? 15 : 8;
  k.drum(x, 6.04, z, d, 12, cream, 'stone', d, n);
  k.drum(x, 15.74, z, 5.93, 7.26, 0x3c5269, 'slate', .13, n);
  if (!k.near) return;
  for (const y of [.65, 4.31, 8.53, 11.63, 12]) {
    k.drum(x, y, z, d + .49, .29, white, 'stone', d + .39, n);
  }
  // Three outward bays per tower. Rear windows keep clear of the main hall.
  for (const i of [0, Math.sign(x), 2 * Math.sign(x)]) k.at(x, 0, z, i * Math.PI * .4, () => {
    for (const y of [2.41, 6.61, 10.37]) {
      k.win(0, y, d / 2, 1.14, 2.03, limestone, 0x4a5861, 1);
    }
  });
  k.drum(x, 19.58, z, .13, 1.08, brass, 'metal');
  k.ball(x, 19.7, z, .51, .51, .51, brass, 'metal');
}

function chateau(k: Kit) {
  grounds(k, true);
  const c = 0xdbcaac;
  core(k, c, 'stone');
  k.box(0, 7.85, 0, 2 * X, 7.3, 2 * Z, c, 'stone');
  rearAndSides(k, 3);
  k.roof(0, 11.6, 0, 19.93, 5.91, 17.89, 0x41546a, 'slate');
  for (const y of [4.23, 8.42, 11.49]) k.box(0, y, 0, 19.7, .31, 17.77, white, 'stone');
  for (const s of sides) {
    turret(k, s * 12.22, 7.65);
    chimney(k, s * 7.07, -4.85, 16.8, 0xb28465);
    for (const y of [2.41, 6.56, 10.06]) {
      for (const x of [3.41, 6.81]) sash(k, x * s, y, Z);
    }
    column(k, s * 2.06, 10.72, 4.05, .57);
    k.box(s * 2.44, 8.03, 8.93, .57, 7.39, .87, limestone, 'stone');
    k.tree(s * 15.44, .14, -4.87, 7);
    if (!k.near) continue;
    dormer(k, s * 5.64, 11.59, 8.84);
    k.at(0, 0, 0, s * right, () => dormer(k, 0, 11.59, 9.84));
    for (let i = 0; i < 7; i++) {
      k.ball(s * (6 + i * 1.46), 1.02, 12.85 + .8 * Math.sin(i), 1.83, 1.74, 1.65, green, 'leaf');
    }
  }
  sash(k, 0, 6.46, Z);
  sash(k, 0, 10.03, Z);
  k.box(0, 4.19, 9.94, 5.73, .45, 3.09, limestone, 'stone');
  pediment(k, 0, 11.97, 8.52, 5.73, 2.54, 2.98, white);
  if (k.near) k.rail(0, 4.42, 11.35, 5.47, 1.12, brass);
}

function veranda(k: Kit, width: number, edge: number, posts: number, front = false) {
  const cream = 0xeee7d9;
  k.box(0, .224, edge + 1.47, width, .087, 3.08, 0xc3ac90, 'wood');
  k.box(0, 3.99, edge + 1.52, width + .16, .37, 3.2, cream, 'wood');
  k.box(0, 4.48, edge + 1.46, width + .31, .23, 3.5, 0x63646b, 'slate', 0, .24);
  const gap = (width - .6) / (posts - 1);
  for (let i = 0; i < posts; i++) {
    const x = gap * (i - (posts - 1) / 2);
    k.box(x, 2.06, edge + 2.72, .24, 3.7, .24, cream, 'wood');
    if (!k.near) continue;
    k.box(x, .92, edge + 2.72, .53, 1.41, .53, 0xbca99a, 'stone');
    k.box(x, 1.57, edge + 2.72, .61, .19, .61, white, 'wood');
    if (i < posts - 1 && (!front || Math.abs(x + gap / 2) > 1.5)) {
      k.rail(x + gap / 2, .27, edge + 2.72, gap, 1.02, cream);
    }
    if (i > 0) k.beam(x, 3.03, edge + 2.72, x - .69, 3.88, edge + 2.72, .14, cream);
    if (i < posts - 1) k.beam(x, 3.03, edge + 2.72, x + .69, 3.88, edge + 2.72, .14, cream);
  }
}

function victorian(k: Kit) {
  grounds(k, true);
  const ash = 0xb8b3ab;
  core(k, ash, 'wood');
  k.box(0, 6.66, 0, X * 2, 4.92, Z * 2, ash, 'wood');
  rearAndSides(k, 2);
  k.box(0, 9.12, 0, 19.81, .39, 17.85, white, 'wood');
  k.roof(0, 9.3, 0, 20.25, 4.96, 18.21, 0x464750, 'slate', 5.1);
  veranda(k, 25.08, Z, 8, true);
  for (const s of sides) {
    for (const x of [4.04, 7.14]) sash(k, s * x, 2.32, Z);
    k.at(0, 0, 0, s * right, () => veranda(k, 17.02, X, 6));
    chimney(k, s * 8.02, -3.64, 14.76, 0x8e6452);
    if (k.near) {
      k.at(0, 0, 0, s * right, () => dormer(k, -1.78, 9.66, 9.75));
      k.rail(s * 10.88, .18, 14.46, 14.94, 1.25, white);
      k.tree(s * 15.86, .16, .77, 6.38);
    }
  }
  for (const x of [3.32, 7.22]) {
    sash(k, x, 6.91, Z);
    dormer(k, x, 9.59, 8.94);
  }
  // Projecting bay, tall cross-gabled stair hall, roof walk.
  k.box(-2.87, 7.21, 8.71, 8.09, 5.31, 3.25, 0xaaa79f, 'wood');
  k.box(-2.87, 9.71, 8.71, 8.46, .38, 3.65, white);
  pediment(k, -2.87, 10.1, 5.46, 8.99, 10.65, 4.26, ash);
  for (const x of [-5.37, -2.87, -.37]) sash(k, x, 7.09, 10.335);
  k.win(-2.87, 11.51, 10.91, 1.09, 1.55, white, glass);
  k.box(0, 12.62, -1.34, 12.51, 1.93, 6.97, iron, 'slate');
  if (k.near) {
    for (const s of sides) {
      k.rail(0, 13.58, -1.34 + s * 3.41, 12.44, 1.11, iron);
      k.at(s * 6.17, 0, -1.34, right, () => k.rail(0, 13.58, 0, 6.91, 1.11, iron));
    }
  }
}

function pool(k: Kit, x: number, z: number, w: number, d: number) {
  k.box(x, .23, z, w + .84, .19, d + .85, white, 'stone');
  k.box(x, .334, z, w + .22, .046, d + .22, 0x207889, 'stone');
  k.box(x, .36, z, w, .054, d, 0x40b8d2, 'pool');
  if (!k.near) return;
  for (const t of [0, .72]) {
    const a = x + w / 2 - 1.33 - t, b = z - d / 2;
    k.drum(a, .66, b - .22, .09, .76, iron, 'metal');
    k.drum(a, .66, b + .53, .09, .76, iron, 'metal');
    k.box(a, 1.04, b + .155, .09, .09, .8, white, 'metal');
  }
  for (let i = 0; i < 3; i++) {
    k.box(x - w / 2 + i * .45 + .22, .39, z, .45, .05, d * .7, 0x71c8d8 - i * 0x080601, 'pool');
  }
}

function deck(k: Kit, x: number, z: number, count: number) {
  if (!k.near) return;
  for (let i = 0; i < count; i++) {
    const a = x + 2.09 * i;
    k.box(a, .37, z, .76, .27, 1.94, oak, 'wood');
    k.box(a, .56, z + .32, .78, .11, 1.39, white);
    k.box(a, .795, z - .71, .78, .11, .83, white, 'plain', 0, .57);
    k.box(a, 1.01, z - .86, .58, .11, .29, limestone, 'plain', 0, .57);
  }
}

function arcade(k: Kit, half: number, n: number, z: number) {
  const span = 2 * half / n;
  for (let i = 0; i <= n; i++) {
    const x = i * span - half;
    k.box(x, 2.16, z, .53, 4, .71, 0xd1ad83, 'plaster');
    if (!k.near) continue;
    k.box(x, .65, z, .72, .83, .91, 0xb28e68, 'stone');
    k.box(x, 2.41, z, .77, .23, .95, limestone, 'stone');
    if (i === n) continue;
    for (let j = 0; j < 11; j++) {
      const t = (j + .5) / 11;
      const bottom = 2.39 + 1.45 * Math.sqrt(1 - (2 * t - 1) ** 2);
      k.box(x + span * t, (bottom + 4.17) / 2, z, span / 11, 4.17 - bottom, .65, 0xe2c094, 'plaster');
      const point = (a: number) => [x + span * a, 2.39 + 1.45 * Math.sqrt(1 - (2 * a - 1) ** 2)];
      const a = point(j / 11), b = point((j + 1) / 11);
      k.beam(a[0], a[1], z + .33, b[0], b[1], z + .33, .24, limestone, 'stone');
    }
  }
}

function tuscan(k: Kit) {
  grounds(k);
  const sand = 0xe8c799, red = 0xbd6743;
  core(k, sand, 'plaster');
  k.box(0, 6.51, -.86, 2 * X, 4.62, 18.72, sand, 'plaster');
  k.box(0, 2.1, -9.36, 2 * X, 4.2, 1.72, sand, 'plaster');
  k.roof(0, 8.82, -.86, 20.77, 3.84, 20.08, red, 'tile', 5.72);
  for (const s of sides) {
    for (const x of [4.04, 7.43]) {
      sash(k, x * s, 2.43, Z);
      sash(k, x * s, 6.57, Z, true);
    }
    k.at(0, 0, 0, s * right, () => {
      const side = s < 0 ? 15.84 : X;
      for (const x of [-7, -2.63, 2.45, 6.77]) {
        sash(k, x, 2.42, side);
        sash(k, x, 6.52, side, true);
      }
    });
    k.tree(s * 16.59, .1, -12.56, 6.77);
  }
  k.at(0, 0, 0, Math.PI, () => {
    for (const x of [-13.32, -8.13, -4.1, .17, 4.44, 8]) {
      for (const y of [2.42, 6.52]) sash(k, -x, y, 10.22);
    }
  });
  k.box(-12.68, 4.41, .53, 6.32, 8.82, 21.5, 0xe4bd91, 'plaster');
  k.roof(-12.03, 8.84, .53, 22.8, 3.82, 10.73, red, 'tile', 5.08, right);
  k.box(-12.68, 4.17, 11.36, 6.78, .35, 4.4, sand, 'plaster');
  arcade(k, 2.41, 1, 10.34);
  k.at(-12.71, 0, 0, 0, () => arcade(k, 2.63, 1, 13.21));
  k.box(0, 4.23, 9.54, 5.31, .32, 2.44, sand, 'plaster');
  for (const x of [-14.04, -11.38]) {
    sash(k, x, 2.38, 11.28);
    sash(k, x, 6.52, 11.28);
  }
  k.win(0, 6.38, Z, 2.42, 3.47, oak, glass, 2);
  if (k.near) {
    k.rail(0, 4.39, 10.62, 5.21, 1.19, iron);
    k.rail(-12.68, 4.36, 13.44, 6.72, 1.18, iron);
  }
  for (const z of [-8.54, -3.21, 2.12, 7.45]) topiary(k, 13.92, z, 5.88);
  chimney(k, 6.46, -3.04, 13.42, 0xd7ae8a);
  pool(k, 9.27, 11.96, 11.56, 4.53);
  deck(k, -8.09, 12.15, 3);
}

function heli(k: Kit, x: number, y: number, z: number) {
  k.drum(x, y, z, 7.79, .1, white, 'concrete', 7.79, k.near ? 28 : 10);
  k.drum(x, y + .09, z, 7.12, .13, 0x625e55, 'concrete', 7.12, k.near ? 28 : 10);
  for (const s of sides) k.box(x + s * 1.17, y + .18, z, .61, .075, 3.89, white);
  k.box(x, y + .18, z, 1.84, .075, .61, white);
  if (!k.near) return;
  for (let i = 0; i < 8; i++) {
    k.drum(x + Math.sin(i * Math.PI / 4) * 4.12, y + .15, z + Math.cos(i * Math.PI / 4) * 4.12,
      .19, .23, 0xffc583, 'lit');
  }
}

function terrace(k: Kit, x: number, y: number, z: number, w: number, d: number, tint = white) {
  k.box(x, y, z, w, .46, d, tint, 'concrete');
  if (!k.near) return;
  k.box(x, y - .234, z + d / 2 - .24, w - .58, .048, .11, 0xfdd7a9, 'lit');
  k.box(x, y + .22, z, w - .57, .081, d - .57, 0xbfb8ab, 'pave');
  for (const s of sides) {
    k.box(x, y + .3, z + s * (d / 2 - .09), w, .16, .18, tint, 'metal');
    k.box(x + s * (w / 2 - .09), y + .3, z, .18, .16, d, tint, 'metal');
  }
}

function pavilion(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, tint = 0x628090) {
  k.box(x, y + h / 2, z, w, h, d, tint, 'glass');
  if (!k.near) return;
  for (const s of sides) {
    const n = Math.ceil(w / 2.45), m = Math.ceil(d / 2.45);
    for (let i = 0; i <= n; i++) {
      k.box(x + w * (i / n - .5), y + h / 2, z + s * d / 2, .14, h, .16, iron, 'metal');
    }
    for (let i = 1; i < m; i++) {
      k.box(x + s * w / 2, y + h / 2, z + d * (i / m - .5), .13, h, .14, iron, 'metal');
    }
    for (const a of [.33, h - .68]) {
      k.box(x, y + a, z + s * d / 2, w, .09, .12, iron, 'metal');
      k.box(x + s * w / 2, y + a, z, .12, .09, d, iron, 'metal');
    }
  }
}

function podium(k: Kit) {
  grounds(k);
  core(k, 0xb8b0a1, 'concrete');
  for (const s of sides) {
    k.win(s * 5.84, 2.12, Z, 6.93, 3.35, iron, 0x537785, 3);
    k.at(0, 0, 0, s * right, () => {
      for (const x of [-4, 4]) k.win(x, 2.12, X, 6.11, 3.36, iron, 0x56748c, 3);
    });
    k.at(0, 0, 0, Math.PI, () => k.win(s * 4.5, 2.12, Z, 7.86, 3.11, iron, glass, 3));
    if (k.near) {
      k.tree(s * 16.03, .15, 5.83, 6.48, 0x6a8c42);
      for (let i = 0; i < 6; i++) k.box(s * (1.54 + i * .12), 2.19, 8.78, .074, 3.81, .54, oak, 'wood');
    }
  }
}

function skyHouse(k: Kit) {
  podium(k);
  for (const s of sides) {
    const x = s * 9.16, z = s * 1.61 - .46;
    pavilion(k, s * 11.61, .2, z - .48, 4.16, 3.94, 13.88);
    terrace(k, x, 4.21, z, 11.86, 16.42);
    pavilion(k, x, 4.38, z - .95, 10.77, 4.28, 12.35, 0x758993);
    terrace(k, x, 8.74, z - .19, 12.17, 15.26);
    k.box(s * 14.23, 6.48, z - 3.93, .93, 4.46, 7.06, white, 'stone');
    k.box(s * 10.76, 6.51, z - 7.03, 7.25, 4.51, .88, white, 'stone');
    if (k.near) k.rail(x, 4.47, z + 7.85, 11.39, 1.08, iron);
  }
  // Dark tower core and a two-storey recessed glass slot.
  pavilion(k, 0, 4.22, -.82, 6.57, 7.26, 17.68, 0x435865);
  k.box(0, 7.86, -9.69, 6.82, 7.19, .4, iron, 'metal');
  for (const s of sides) k.box(s * 3.32, 7.86, -.82, .54, 7.39, 18.71, 0x484b4d, 'metal');
  terrace(k, 0, 11.62, -.82, 7.24, 18.95, 0x56595d);
  heli(k, 9.16, 9.04, 1.82);
  if (k.near) {
    k.hvac(0, 11.9, -7.43, .83);
    k.hvac(0, 11.9, -4.74, .83);
    k.drum(-14.65, 1.95, 8.27, .16, 3.56, iron, 'metal');
    k.drum(-14.65, 3.77, 8.27, 4.26, .95, white, 'plain', .27, 8);
  }
  pool(k, -8.67, 12.06, 12.18, 4.45);
  deck(k, 4.21, 12.02, 4);
}

function greenCourt(k: Kit) {
  podium(k);
  k.box(-12.26, 2.16, -.56, 5.39, 4.21, 20.25, 0xcac8c2, 'concrete');
  k.box(11.9, 2.16, -5.61, 4.75, 4.21, 10.39, 0xd6d2ca, 'stone');
  k.box(0, 2.2, -9.78, 19.04, 4.09, 2.56, 0xa59c90, 'concrete');
  k.box(0, 4.23, 4.13, 20.11, .38, 9.95, iron, 'metal');
  for (const [x, z, w, d] of [[-9.85, -.46, 11.86, 22.94], [5.7, -6.36, 19.2, 11.14]]) {
    terrace(k, x, 4.43, z, w, d);
    pavilion(k, x, 4.68, z, w - .5, 4.12, d - .5, 0x697882);
    terrace(k, x, 8.99, z, w + .09, d + .09);
    k.box(x, 9.32, z, w - .73, .17, d - .74, 0x829e4f, 'grass');
  }
  // Open roof terrace in the crook of the L.
  k.box(2.94, 4.54, 4.01, 13.57, .33, 9.95, 0xe2d6c3, 'pave');
  k.box(-12.38, 1.73, 9.6, 4.52, 2.99, .28, 0x4a5053, 'blind');
  k.at(0, 0, 0, Math.PI, () => {
    for (const x of [-11.3, -5.2, .3, 5.7, 11.4]) k.win(x, 2.13, 11.07, 3.68, 1.89, iron, glass);
  });
  for (const x of [-14.14, -5.15, 5.18, 14.43]) {
    const z = x < -5.14 ? 10.21 : -1.32;
    k.box(x, 2.28, z, .64, 4.51, .71, white, 'stone');
  }
  if (k.near) {
    for (const z of [-5.66, -.66, 4.34]) {
      k.at(0, 0, z, -right, () => k.win(0, 2.13, 14.95, 3.68, 2.9, iron, glass));
    }
    for (const z of [-8.66, -4.44, -1.59]) {
      k.at(0, 0, z, right, () => k.win(0, 2.13, 14.28, 2.03, 1.38, iron, glass));
    }
    k.rail(2.94, 4.71, 8.88, 13.47, 1.22, iron);
    k.at(9.61, 4.71, 3.88, right, () => k.rail(0, 0, 0, 9.82, 1.22, iron));
    k.hvac(-10.2, 9.39, -7.14, 1.32);
    k.hvac(-6.26, 9.39, -7.14, 1.32);
    for (let i = 0; i < 13; i++) k.box(-3.65, 6.71, 1.62 + i * .49, .42, 4.22, .18, oak, 'wood');
    for (let i = 0; i < 6; i++) k.ball(13.16, .93, 1.54 + i * 1.82, 2.31, 1.65, 2.46, green, 'leaf');
  }
  heli(k, 9.08, 9.44, -6.35);
  k.box(1.33, .206, 11.98, 21.33, .12, 5.86, 0xc9c4bd, 'pave');
}

function cantilever(k: Kit) {
  podium(k);
  k.box(12.27, 2.23, -.24, 5.49, 4.45, 17.79, 0xc3b8a5, 'stone');
  k.box(-11.45, 2.08, -3.32, 3.85, 4.15, 11.28, iron, 'metal');
  k.box(10.98, 1.89, 8.78, 7.41, 3.34, .41, 0x716356, 'blind');
  terrace(k, 1.91, 4.4, -.16, 28.77, 19.64, 0xdddbc9);
  pavilion(k, -1.56, 4.62, -1.33, 21.53, 4.27, 14.48);
  terrace(k, -1.47, 9.11, -1.04, 23.88, 16.49, 0xd1c4af);
  pavilion(k, -3.25, 9.36, -1.95, 18.72, 3.96, 12.22, 0x4e6970);
  terrace(k, -3.18, 13.49, -1.91, 21.72, 14.77, iron);
  for (const s of sides) {
    k.box(s * 3.48, 6.87, 8.27, .85, 13.17, 2.21, 0xa78b6e, 'stone');
    k.box(s * 11.88, 6.71, -3.06, .82, 4.11, 11.23, 0xc0ad8e, 'stone');
    if (!k.near) continue;
    k.rail(s * 7.98, 4.67, 9.39, 7.93, 1.24, iron);
    k.box(s * 7.98, 4.97, 8.54, 6.57, .73, .93, 0xbaad97, 'stone');
    for (let i = 0; i < 5; i++) {
      k.ball(s * (5.33 + i * 1.3), 5.54, 8.54, 1.48, 1.04, 1.12, i % 2 ? green : 0x82984e, 'leaf');
    }
  }
  k.box(0, 13.17, 8.19, 7.71, .59, 2.25, 0xb7a58d, 'stone');
  pavilion(k, 0, 4.62, 7.26, 6.22, 8.29, 2.52, 0x344653);
  if (k.near) {
    k.rail(-4.75, 9.38, 7, 16.97, 1.14, iron);
    k.hvac(-9.44, 13.76, -6.18, 1.1);
    k.at(15.03, 0, 0, right, () => {
      for (const x of [-5.33, -.7, 3.94]) k.win(x, 2.11, 0, 3.13, 1.48, iron, glass);
    });
    k.at(-13.38, 0, 0, -right, () => k.win(-3.21, 2.14, 0, 8.92, 3.37, iron, glass, 4));
    for (let i = 0; i < 6; i++) {
      k.box(-5.65, 13.94, -6.92 + i * 1.73, 4.63, .18, 1.57, 0x3e5670, 'solar', 0, .13);
    }
  }
  pool(k, -11.54, 11.93, 8.78, 4.87);
  k.box(10.91, .21, 12.11, 8.68, .15, 5.57, 0xb5b3ac, 'pave');
  for (const x of [-5.41, 4.97]) k.box(x, .64, 12.28, 1.91, 1.04, 3.83, green, 'leaf');
}

// Shallow elliptical carriage walk. The active car bay still owns the
// outer quarter tile, so the two ends of the loop stop before it.
function carriageWalk(k: Kit) {
  const n = k.near ? 26 : 12;
  const point = (i: number, inner: number, y: number): Point => {
    const t = (i / n - .5) * Math.PI;
    return [Math.sin(t) * (14.5 - inner * 3.94), y, 14.83 - Math.cos(t) * (5.7 - inner * 3.12)];
  };
  for (let i = 0; i < n; i++) {
    k.face([point(i, 1, .238), point(i + 1, 1, .238), point(i + 1, 0, .238), point(i, 0, .238)], 0xd4cabb, 'pave');
    if (k.near) for (const edge of [0, 1]) {
      k.beam(...point(i, edge, .239), ...point(i + 1, edge, .239), .14, limestone, 'stone');
    }
  }
  for (const s of sides) {
    topiary(k, s * 16.23, 12.35, 4.59);
    for (let i = 0; i < 6; i++) {
      k.ball(s * (3.15 + i * 1.22), .91, 13.14 + i * i * .041, 1.44, 1.35, 1.48, green, 'leaf');
    }
  }
}

// Original main-sheet mansion, including the lateral pool, projecting
// garden bays and the cross-ridges at the back of the house.
function original(k: Kit) {
  grounds(k, true, true);
  carriageWalk(k);
  const chalk = 0xe7ddc6, zinc = 0x4c5569;
  core(k, chalk, 'stone');
  k.box(0, 6.42, 0, X * 2, 4.44, Z * 2, chalk, 'stone');
  k.box(0, 8.67, 0, 19.46, .32, 17.45, white, 'stone');
  k.roof(0, 8.83, 0, 20.48, 4.45, 18.18, zinc, 'slate', 4.19);
  for (const s of sides) {
    k.box(s * 10.77, 4.34, .6, 2.5, 8.68, 5.86, 0xd8cdb5, 'stone');
    k.roof(s * 9.91, 8.68, .6, 6.01, 2.69, 6.84, zinc, 'slate');
    k.box(s * 5.17, 4.32, -9.83, 4.8, 8.64, 2.66, chalk, 'stone');
    k.roof(s * 5.17, 8.64, -8.24, 5.92, 3.19, 7.13, zinc, 'slate');
    for (const y of [2.41, 6.55]) {
      for (const x of [3.77, 7.25]) sash(k, s * x, y, Z);
      k.at(0, 0, 0, s * right, () => {
        k.win(-s * .6, y, 12.02, 2.68, 2.56, white, glass, 3);
        for (const x of [-5.59, 5.98]) sash(k, s * x, y, X);
      });
      k.at(0, 0, 0, Math.PI, () => {
        sash(k, s * 5.17, y, 11.16);
        sash(k, s * 1.49, y, Z);
      });
    }
    chimney(k, s * 5.27, -2.6, 14.03, 0xc3b89e);
    dormer(k, s * 7.16, 8.95, 8.69);
    column(k, s * 1.97, 10.64, 8.42, .65);
    column(k, s * 4.49, 10.64, 8.42, .71);
    if (k.near) topiary(k, s * 8.76, 9.53, 3.44);
  }
  sash(k, 0, 6.54, Z);
  pediment(k, 0, 8.86, 6.07, 10.98, 10.75, 4.47, white);
  k.box(14.82, .18, -1.05, 5.59, .14, 19.94, 0xdecdb4, 'pave');
  pool(k, 14.81, -.37, 3.96, 11.61);
  if (k.near) {
    k.at(14.81, 0, -8.03, right, () => deck(k, -.92, 0, 2));
    k.at(14.81, 0, 7.21, -right, () => deck(k, -.92, 0, 2));
    for (const s of sides) k.rail(s * 3.29, .29, 11.06, 3.61, .83, white);
    k.tree(-13.88, .21, 6.41, 6.17, 0x618b38);
  }
}

function cortile(k: Kit) {
  const clay = 0xbb623e, sand = 0xe2bc8e;
  grounds(k);
  core(k, sand, 'plaster');
  k.box(0, 6.47, 0, X * 2, 4.54, Z * 2, sand, 'plaster');
  k.box(0, 4.17, 9.52, 18.83, .28, 2.78, sand, 'plaster');
  k.roof(0, 8.72, 0, 20.86, 3.97, 19.83, clay, 'tile', 6.05);
  k.box(-12.31, 4.35, -2.38, 5.58, 8.7, 12.24, 0xe7c59d, 'plaster');
  k.roof(-11.82, 8.69, -2.51, 14.75, 3.09, 8.41, clay, 'tile', 3.64, right);
  k.box(-12.93, 2.35, 8.04, 6.36, 4.7, 8.61, 0xdaba94, 'plaster');
  k.roof(-12.83, 4.7, 8.03, 7.66, 2.37, 9.95, clay, 'tile');
  k.box(-12.94, 1.92, 12.39, 4.83, 3.52, .16, 0x704734, 'wood');
  if (k.near) {
    k.box(-12.94, 1.92, 12.5, .15, 3.52, .1, iron);
    for (const y of [.65, 3.21]) k.box(-12.94, y, 12.5, 4.77, .12, .12, iron);
  }
  arcade(k, 9.03, 5, 10.26);
  for (const x of [-7.21, -3.64, 0, 3.64, 7.21]) {
    if (x) sash(k, x, 2.41, Z);
    sash(k, x, 6.38, Z, x !== 0);
    if (k.near && x !== 0) k.box(x, 4.89, 8.85, 2.47, .46, .68, 0xb05f43, 'tile');
  }
  k.at(0, 0, 0, Math.PI, () => {
    for (const x of [-7.27, -3.7, -.1, 3.81, 7.64, 12.31]) {
      for (const y of [2.42, 6.52]) sash(k, x, y, Z);
    }
  });
  for (const y of [2.42, 6.52]) {
    k.at(0, 0, 0, right, () => {
      for (const x of [-6.19, -2.04, 2.09, 6.23]) sash(k, x, y, X, true);
    });
    k.at(0, 0, 0, -right, () => {
      for (const x of [-6.19, -2.23, 1.67]) sash(k, x, y, 15.1);
      if (y < 3) for (const x of [6.24, 9.95]) sash(k, x, y, 16.11);
    });
  }
  sash(k, -12.33, 6.52, 3.74, true);
  k.box(0, .2, 12.05, 19.38, .11, 5.73, 0xd4a17d, 'pave');
  fountain(k, 6.01, 12.21);
  chimney(k, 6.71, -3.66, 13.12, 0xe5c7a6);
  for (const s of sides) {
    k.box(s * 9.93, .93, 14.59, 15.61, 1.65, .71, sand, 'plaster');
    k.box(s * 9.93, 1.81, 14.59, 15.63, .22, .77, clay, 'tile');
    if (k.near) for (const x of [5.36, 11.18, 17.36]) {
      k.box(x * s, 1.39, 14.41, .98, 2.65, .97, limestone, 'stone');
      k.box(x * s, 2.8, 14.41, 1.08, .28, 1.08, clay, 'tile');
    }
  }
  arcade(k, 2.18, 1, 14.09);
  k.roof(0, 4.14, 14.08, 5.12, .62, 1.39, clay, 'tile', .46);
  for (const z of [-8.67, -4.46, -.28, 4.18, 8.89]) topiary(k, 13.82, z, 6.94);
}

// Sloped facets connect the lower cornice to a smaller flat zinc roof.
function mansard(k: Kit, w: number, d: number, base: number, h: number, inset: number, tint: number) {
  const a = w / 2, b = d / 2, peak = base + h;
  for (let i = 0; i < 4; i++) k.at(0, 0, 0, right * i, () => {
    const u = i % 2 ? b : a, v = i % 2 ? a : b;
    k.face([[-u, base, v], [u, base, v], [u - inset, peak, v - inset], [inset - u, peak, v - inset]], tint, 'slate');
    if (!k.near) return;
    k.beam(u, base, v, u - inset, peak, v - inset, .12, iron, 'metal');
    for (const s of sides) dormer(k, s * (u - 3.21), base + .15, v - .11);
  });
  k.box(0, base, 0, w + .14, .29, d + .14, limestone, 'stone');
  k.box(0, peak, 0, w - inset * 2 + .34, .29, d - inset * 2 + .34, 0xb0a899, 'metal');
}

function parisian(k: Kit) {
  const ivory = 0xe3dbc9;
  grounds(k, true);
  core(k, ivory, 'stone');
  k.box(0, 6.47, 0, X * 2, 4.54, Z * 2, ivory, 'stone');
  k.box(0, 4.25, 0, 19.38, .29, 17.35, white, 'stone');
  rearAndSides(k, 2);
  mansard(k, 20.05, 18.04, 8.74, 3.94, 2.53, 0x526074);
  for (const s of sides) {
    for (const x of [4.88, 7.55]) for (const y of [2.41, 6.54]) sash(k, s * x, y, Z);
    k.box(s * 3.25, 4.48, Z + .15, .81, 8.56, .53, limestone, 'stone');
    column(k, s * 1.88, 11.04, 8.47, .74);
    column(k, s * 3.96, 11.04, 8.47, .82);
    k.box(s * 3.78, .57, 13.31, 1.03, .79, 2.56, limestone, 'stone');
    if (k.near) {
      k.drum(s * 3.78, 1.34, 13.41, .9, .88, 0xb6a48a, 'stone', 1.43);
      k.ball(s * 3.78, 2.08, 13.41, 1.52, 1.3, 1.52, green);
      k.tree(s * 11.36, .12, 10.84, 5.34);
      k.box(s * 6.89, 4.56, 8.82, 4.89, .35, .9, limestone, 'stone');
      k.rail(s * 6.89, 4.74, 9.21, 4.83, .93, iron);
    }
  }
  sash(k, 0, 6.46, Z);
  pediment(k, 0, 8.91, 8.01, 9.75, 7.88, 3.98, white);
  for (const x of [-3.34, 3.34]) k.hvac(x, 12.86, -2.88, 1.07);
  k.box(0, 12.95, .63, 3.04, .27, 4.87, iron, 'metal');
  k.box(0, 13.11, .63, 2.77, .11, 4.55, glass, 'glass');
  if (k.near) {
    for (const z of [-.43, .69, 1.81]) k.box(0, 13.2, z, 2.97, .1, .14, white, 'metal');
    k.box(0, 13.2, .63, .12, .11, 4.63, white, 'metal');
  }
}

function squareSpire(k: Kit, x: number, z: number, w: number, h: number, rise: number) {
  const cream = 0xd4c4a8;
  k.box(x, h / 2, z, w, h, w, cream, 'stone');
  k.roof(x, h, z, w + .69, rise, w + .69, 0x404f66, 'slate');
  k.box(x, h + rise, z, .13, 1.53, .13, brass, 'metal');
  for (const yaw of [Math.sign(x) * right, z < 0 ? Math.PI : 0]) k.at(x, 0, z, yaw, () => {
    for (let y = 2.44; y < h - 1; y += 4.2) {
      k.win(0, y, w / 2, 1.87, 2.56, limestone, 0x455765, 2);
    }
    if (k.near) dormer(k, 0, h + .09, w / 2 + .12);
  });
  if (!k.near) return;
  for (let y = 4.18; y < h - .8; y += 4.2) k.box(x, y, z, w + .33, .3, w + .33, limestone, 'stone');
  k.box(x, h - .21, z, w + .46, .42, w + .46, white, 'stone');
  k.ball(x, h + rise + .39, z, .44, .44, .44, brass, 'metal');
}

function fourTowers(k: Kit) {
  const cream = 0xdfd1b6;
  grounds(k, true);
  core(k, cream, 'stone');
  k.box(0, 7.89, 0, 2 * X, 7.38, 2 * Z, cream, 'stone');
  for (const y of [4.23, 8.42, 11.59]) k.box(0, y, 0, 19.61, .26, 17.53, white, 'stone');
  k.roof(0, 11.71, 0, 19.97, 4.89, 18.06, slate, 'slate', 5.29);
  for (const s of sides) {
    for (const t of sides) squareSpire(k, 9.79 * s, 8.27 * t, 4.38, 12.4, 6.46);
    for (const y of [2.41, 6.54, 10.11]) {
      sash(k, 4.99 * s, y, Z);
      k.at(0, 0, 0, Math.PI, () => sash(k, 4.59 * s, y, Z));
      k.at(0, 0, 0, right * s, () => {
        for (const x of [-3.15, 2.96]) k.win(x, y, X, 1.96, 2.42, limestone, glass);
      });
    }
    k.box(s * 2.62, 6.1, Z + .43, .71, 11.52, .91, limestone, 'stone');
    column(k, s * 1.99, 10.53, 3.95, .53);
    if (k.near) {
      dormer(k, s * 4.89, 11.78, 8.92);
      k.rail(s * 4.95, 4.46, 9.2, 3.32, .94, iron);
      k.box(s * 4.95, 4.26, 8.93, 3.44, .44, 1.08, white, 'stone');
    }
    topiary(k, s * 13.26, 12.54, 5.56);
  }
  k.at(0, 0, 0, Math.PI, () => {
    for (const y of [2.41, 6.54, 10.11]) sash(k, 0, y, Z);
    if (k.near) dormer(k, 0, 11.78, 8.92);
  });
  k.box(0, 8.01, 8.86, 5.01, 7.48, .86, 0xebddc1, 'stone');
  k.box(0, 4.04, 9.78, 5.45, .49, 2.83, white, 'stone');
  k.win(0, 6.39, 9.29, 2.59, 2.88, limestone, glass, 3);
  k.win(0, 10.03, 9.29, 1.72, 1.94, limestone, glass);
  pediment(k, 0, 12.09, 6.4, 6.38, 6.89, 4.53, cream);
  fountain(k, -7.01, 12.17);
  if (k.near) k.rail(0, 4.3, 11.01, 5.28, 1.04, brass);
}

function dutch(k: Kit) {
  const brick = 0xa65741, red = 0x95452f;
  grounds(k, true);
  core(k, brick, 'brick');
  k.box(0, 6.42, 0, X * 2, 4.44, Z * 2, brick, 'brick');
  rearAndSides(k, 2);
  k.box(0, 4.17, 0, 19.39, .24, 17.29, limestone, 'stone');
  mansard(k, 19.84, 17.98, 8.62, 4.82, 2.19, 0x4c4c58);
  for (const s of sides) {
    for (const x of [3.58, 7.34]) {
      for (const y of [2.41, 6.55]) sash(k, x * s, y, Z);
      if (k.near) {
        k.box(x * s, 4.23, 8.81, 2.91, .21, .91, 0xcfbfa1, 'stone');
        k.rail(x * s, 4.36, 9.23, 2.86, .93, iron);
      }
    }
    k.box(s * 2.19, 6.51, 8.95, .44, 12.8, .97, limestone, 'stone');
    k.box(s * 9.45, 4.3, Z, .56, 8.51, .55, red, 'brick');
    chimney(k, s * 7.59, -4.92, 15.26, red);
    topiary(k, s * 14.19, 11.9, 5.15);
    k.box(s * 8.53, .67, 13.41, 9.21, 1.14, 1.15, green, 'leaf');
    if (!k.near) continue;
    for (let i = 0; i < 10; i++) {
      k.box(s * 9.32, .7 + .83 * i, Z + .08, .93, .36, .51, limestone, 'stone');
    }
    for (const z of [-6.06, 6.06]) k.box(s * 9.63, 4.32, z, .44, .29, 2.32, limestone);
  }
  // Projecting central bay and stepped stone copings.
  k.box(0, 8.61, 8.89, 4.42, 9.53, 1.55, 0xb6654a, 'brick');
  for (const y of [6.43, 10.21]) sash(k, 0, y, 9.665);
  for (let i = 0; i < 4; i++) {
    const w = 5.33 - i * 1.13;
    k.box(0, 13.23 + i * .63, 8.25, w, .71, 2.95, brick, 'brick');
    k.box(0, 13.54 + i * .63, 8.25, w + .27, .17, 3.31, white, 'stone');
  }
  k.box(0, 3.66, 9.22, 5.12, .48, 1.87, white, 'stone');
  if (k.near) {
    k.box(0, 8.35, 9.78, 4.99, .28, .54, white, 'stone');
    k.box(0, 12.35, 9.78, 5.09, .27, .42, white, 'stone');
    k.ball(0, 14.27, 9.98, 1.23, 1.24, .33, brass, 'metal');
    k.rail(0, 13.64, -6.73, 15.51, .83, iron);
    k.hvac(2.87, 13.65, -3.76, 1.04);
  }
  fountain(k, -6.15, 11.08);
}

function gableHouse(k: Kit) {
  const honey = 0xdbc4a1;
  grounds(k, true);
  core(k, honey, 'stone');
  k.box(0, 6.59, 0, 2 * X, 4.78, 2 * Z, honey, 'stone');
  k.box(0, 4.21, 0, 19.38, .32, 17.31, limestone, 'stone');
  k.roof(0, 8.96, 0, 20.34, 7.56, 18.4, 0x40536d, 'slate', 4.36);
  k.at(0, 0, 0, Math.PI, () => {
    for (const x of [-7.3, -3.64, 0, 3.64, 7.3]) {
      for (const y of [2.41, 6.54]) sash(k, x, y, Z);
    }
    if (k.near) for (const x of [-5.23, 0, 5.23]) dormer(k, x, 9.03, 9.05);
  });
  for (const s of sides) {
    k.at(0, 0, 0, s * right, () => {
      for (const x of [-5.63, 0, 5.63]) {
        for (const y of [2.41, 6.54]) sash(k, x, y, X);
      }
      dormer(k, 0, 9.17, 9.96);
    });
    squareSpire(k, s * 8.52, 8.41, 5.72, 9.13, 5.47);
    k.box(s * 4.66, 6.83, 9.11, 2.54, 5.31, 1.49, limestone, 'stone');
    sash(k, s * 4.49, 2.41, Z);
    sash(k, s * 4.66, 6.68, 9.855);
    chimney(k, s * 6.62, -3.99, 15.19, 0xb77859);
    column(k, s * 2.63, 11.49, 4.04, .69);
    k.box(s * 3.32, 7.34, 10.51, .67, 6.39, .69, limestone, 'stone');
    if (k.near) {
      k.beam(s * 3.44, 10.34, 11.21, 0, 16.77, 11.21, .24, limestone, 'stone');
      k.box(s * 8.48, .63, 13.23, 8.22, 1.03, 1.09, green, 'leaf');
      for (let i = 0; i < 7; i++) k.ball(s * (5.16 + i * 1.18), 1.19, 13.23, 1.37, 1.15, 1.31, 0x6a863e);
    }
  }
  // A steep forward-facing gable shelters a deep balcony above the door.
  k.box(0, 4.21, 10.32, 7.27, .46, 4.04, white, 'stone');
  k.box(0, 7.36, 9.32, 6.72, 5.84, 1.82, 0xd9c8ac, 'stone');
  k.win(0, 6.39, 10.23, 3.74, 3.67, oak, glass, 3);
  pediment(k, 0, 10.47, 5.65, 8.96, 10.89, 6.86, limestone);
  k.win(0, 12.81, 11.33, 1.76, 2.54, limestone, glass);
  if (k.near) {
    k.rail(0, 4.45, 12.22, 7.11, 1.08, iron);
    for (const s of sides) k.at(s * 3.45, 0, 11.38, right, () => k.rail(0, 4.45, 0, 1.74, 1.08, iron));
  }
}

// Neoclassical variants share a two-storey hall. Each site builds its
// own frontage, garden, roof structure and secondary volumes.
function hall(k: Kit, paint: number, skin: Skin, shutters = false) {
  grounds(k, true);
  core(k, paint, skin);
  k.box(0, 6.46, 0, X * 2, 4.52, Z * 2, paint, skin);
  k.box(0, 8.67, 0, 19.66, .32, 17.64, limestone, 'stone');
  k.box(0, 4.24, 0, 19.37, .22, 17.29, 0xd9cdb6, 'stone');
  rearAndSides(k, 2, shutters);
  if (!k.near) return;
  for (const s of sides) for (const t of sides) {
    k.box(s * X, 4.31, t * Z, .33, 8.51, .33, limestone, 'stone');
    k.box(s * X, .61, t * Z, .49, .96, .49, 0xc3b196, 'stone');
  }
}

function bed(k: Kit, x: number, z: number, width: number, flowers: number) {
  k.box(x, .32, z, width, .33, 1.48, 0xb19d83, 'stone');
  k.box(x, .63, z, width - .19, .48, 1.29, 0x607a42, 'leaf');
  if (!k.near) return;
  const n = Math.round(width / .67);
  for (let i = 0; i < n; i++) {
    const a = x + width * ((i + .5) / n - .5);
    k.ball(a, .92, z + Math.sin(i) * .31, .76, .52, .87, i % 3 ? 0x839b54 : 0x52713f);
    k.ball(a, 1.13, z + Math.sin(i) * .31, .42, .33, .39, i % 3 ? flowers : 0xffdba9);
  }
}

function archedSash(k: Kit, x: number, y: number, z: number) {
  k.win(x, y - .23, z, 1.88, 2.13, limestone, 0x4c5c64);
  if (!k.near) return;
  const point = (i: number): Point => [x - Math.cos(i * Math.PI / 8) * .9, y + .81 + Math.sin(i * Math.PI / 8) * .73, z + .14];
  for (let i = 0; i < 8; i++) {
    k.face([[x, y + .78, z + .14], point(i + 1), point(i)], 0x536e7c, 'glass');
    k.beam(...point(i), ...point(i + 1), .16, limestone, 'stone');
    if (i % 2 === 0) k.beam(x, y + .79, z + .16, ...point(i), .065, limestone);
  }
  k.box(x, y + 1.56, z + .17, .32, .35, .29, white, 'stone');
}

function brickPorch(k: Kit) {
  hall(k, 0xaf6951, 'brick');
  carriageWalk(k);
  k.roof(0, 8.83, 0, 20.46, 5.86, 18.21, 0x716e6b, 'slate', 4.81);
  k.box(0, 6.5, 9.02, 6.89, 4.44, 1.18, 0xa95b41, 'brick');
  k.box(0, 4.14, 9.67, 6.31, .44, 2.72, limestone, 'stone');
  pediment(k, 0, 8.92, 7.47, 7.85, 5.73, 2.81, limestone);
  for (const s of sides) {
    chimney(k, s * 8.83, .78, 14.06, 0x994836);
    dormer(k, s * 6.72, 8.92, 8.96);
    column(k, s * 2.59, 10.47, 4.01, .53);
    sash(k, s * 1.42, 6.56, 9.61);
    for (const x of [4.94, 7.69]) for (const y of [2.41, 6.45]) sash(k, s * x, y, Z);
    if (!k.near) continue;
    k.box(s * 3.28, 6.42, 9.62, .46, 4.35, .37, limestone, 'stone');
    k.tree(s * 15.41, .15, 7.43, 6.06, 0x769546);
    for (const z of [-5.47, 5.47]) k.box(s * 9.71, 4.24, z, .52, .37, 2.89, white);
  }
  if (k.near) k.rail(0, 4.35, 10.89, 6.13, .94, iron);
  k.drum(-4.84, .34, 13.55, 2.55, .42, limestone, 'stone');
  k.drum(-4.84, .58, 13.55, 2.27, .11, 0x59bad1, 'pool');
  k.drum(-4.84, 1.04, 13.55, .62, .83, white, 'stone', .29);
}

function porticoCourt(k: Kit) {
  hall(k, 0xa56550, 'brick');
  k.roof(0, 8.83, 0, 20.21, 5.16, 18.24, 0x5d6370, 'slate', 6.71);
  k.box(0, .195, 11.74, 30.51, .13, 6.27, 0xd4cbb8, 'pave');
  // Broad arrival square between the corner pavilions and an avenue of limes.
  for (const s of sides) {
    const x = s * 10.23;
    k.box(x, 4.32, 5.41, 3.47, 8.64, 6.16, 0xb0765e, 'brick');
    k.roof(x, 8.64, 5.41, 4.25, 2.49, 6.87, slate, 'slate');
    k.at(x, 0, 5.41, right * s, () => {
      for (const y of [2.41, 6.53]) sash(k, 0, y, 1.735);
    });
    for (const y of [2.41, 6.53]) {
      sash(k, x, y, Z);
      sash(k, 6.43 * s, y, Z);
      sash(k, 3.05 * s, y, Z);
    }
    column(k, s * 2.01, 11.91, 8.61, .83);
    column(k, s * 5.01, 11.91, 8.61, .88);
    chimney(k, s * 7.94, -3.49, 14.41, 0xa65847);
    dormer(k, s * 7.03, 9.03, 8.74);
    k.box(s * 10.34, .68, 14.26, 11.81, 1.11, 1.23, green, 'leaf');
    topiary(k, s * 15.62, 12.64, 7.88);
    if (k.near) {
      k.tree(s * 15.49, .17, 7.1, 5.91);
      k.box(s * 4.25, 1.04, 14.19, 1.34, 1.66, 1.36, limestone, 'stone');
      k.drum(s * 4.25, 2.13, 14.19, .61, .71, 0xffd498, 'lit');
    }
  }
  pediment(k, 0, 9.01, 7.63, 11.73, 10.26, 4.66, white);
  sash(k, 0, 6.58, Z);
}

function shuttersHouse(k: Kit) {
  hall(k, 0xe7e2d5, 'plaster', true);
  k.roof(0, 8.83, 0, 20.61, 5.15, 18.67, 0x596a76, 'slate');
  chimney(k, 1.43, -4.87, 13.92, 0xab674d);
  pediment(k, 0, 8.96, 7.67, 8.89, 8.46, 3.37, white);
  for (const s of sides) {
    for (const x of [4.33, 7.72]) for (const y of [2.37, 6.45]) sash(k, x * s, y, Z, true);
    column(k, s * 1.96, 11.05, 8.59, .87);
    column(k, s * 3.82, 11.05, 8.59, .77);
    bed(k, s * 7.16, 10.33, 4.78, 0xf6e6c1);
    k.tree(s * 13.84, .12, 9.98, 6.39);
    if (k.near) {
      k.box(s * 6.09, .18, 12.56, 8.53, .15, 1.56, 0xcbbca1, 'pave', s * -.36);
      topiary(k, s * 12.65, 12.74, 3.17);
    }
  }
  k.win(0, 6.59, Z, 2.47, 2.73, white, glass, 3);
  // Side access to the garden room.
  k.at(X, 0, -.12, right, () => {
    k.box(0, 1.81, .14, 1.91, 2.99, .25, 0xa99984, 'wood');
    k.box(0, 2.11, .33, 1.61, 1.71, .15, glass, 'glass');
    k.box(0, 3.59, 1.03, 3.95, .19, 2.24, slate, 'metal', 0, .15);
    k.box(0, .25, 1.97, 3.75, .19, 3.81, limestone, 'stone');
    if (k.near) for (const s of sides) {
      k.box(1.63 * s, 1.88, 1.94, .18, 3.13, .18, white);
      k.at(1.63 * s, 0, 1.97, right, () => k.rail(0, .33, 0, 3.53, 1.01, white));
    }
  });
}

function brownGate(k: Kit) {
  hall(k, 0xddcdb3, 'stone');
  const tile = 0x885f4c;
  k.roof(0, 8.83, 0, 20.28, 5.79, 18.14, tile, 'tile', 4.58);
  for (const s of sides) {
    for (const x of [3.58, 7.07]) for (const y of [2.42, 6.46]) archedSash(k, s * x, y, Z);
    k.box(s * 9.79, 5.56, 1.88, 1.73, 11.12, 2.07, 0xb78a73, 'brick');
    chimney(k, s * 9.79, 1.88, 14.04, 0xac7962);
    column(k, s * 1.83, 11.28, 8.67, .81);
    column(k, s * 4.01, 11.28, 8.67, .81);
    bed(k, 8.43 * s, 10.11, 6.52, 0xd56a59);
    k.box(s * 9.31, .71, 14.19, 11.37, 1.24, 1.22, green, 'leaf');
    k.box(s * 3.41, 1.46, 14.18, 1.39, 2.74, 1.34, limestone, 'stone');
    k.box(s * 3.41, 2.89, 14.18, 1.52, .23, 1.46, white, 'stone');
    if (k.near) {
      k.ball(s * 3.41, 3.34, 14.18, .86, .86, .86, 0xffdeb2, 'lit');
      k.tree(s * 13.97, .17, 8.54, 6.81);
    }
  }
  k.box(0, .22, 10.34, 9.58, .12, 3.89, limestone, 'stone');
  k.box(0, 8.78, 9.63, 9.99, .51, 5.01, white, 'stone');
  k.roof(0, 9.05, 6.84, 10.93, 4.33, 10.52, tile, 'tile', 0, right);
  k.face([[-5.26, 9.05, 12.32], [5.26, 9.05, 12.32], [0, 13.38, 12.32]], limestone, 'stone');
  if (k.near) {
    for (const s of sides) k.beam(s * 5.26, 9.05, 12.41, 0, 13.38, 12.41, .26, white);
    k.ball(0, 10.36, 12.39, 1.48, 1.47, .28, 0xc3b39a, 'stone');
  }
  archedSash(k, 0, 6.57, Z);
}

function curvedDrive(k: Kit) {
  hall(k, 0xb06e55, 'brick');
  carriageWalk(k);
  k.roof(0, 8.83, 0, 20.17, 4.91, 17.88, 0x5e6775, 'slate', 7.58);
  k.box(0, 4.37, -9.32, 9.72, 8.74, 2.79, 0xb56751, 'brick');
  k.roof(0, 8.72, -6.31, 10.48, 4.17, 10.25, slate, 'slate', 0, right);
  k.at(0, 0, 0, Math.PI, () => {
    for (const x of [-3.02, 0, 3.02]) for (const y of [2.41, 6.52]) sash(k, x, y, 10.715);
  });
  for (const s of sides) {
    chimney(k, s * 8.36, -3.36, 13.89, 0xa7634f);
    dormer(k, s * 7.12, 9.08, 8.84);
    for (const x of [4.38, 7.48]) for (const y of [2.41, 6.46]) archedSash(k, s * x, y, Z);
    column(k, s * 2.62, 10.42, 8.26, .8);
    k.box(s * 2.56, 4.23, 8.72, .87, 8.24, .67, limestone, 'stone');
    if (k.near) {
      k.tree(s * 13.21, .16, 6.14, 6.01, 0x668540);
      k.box(s * 6.14, 4.29, 8.75, 5.74, .41, .31, white, 'stone');
    }
  }
  k.win(0, 6.53, Z, 2.43, 2.64, white, glass, 3);
  pediment(k, 0, 8.71, 7.37, 7.01, 7.91, 3.63, white);
  k.drum(4.62, .37, 13.27, 2.71, .46, limestone, 'stone');
  k.drum(4.62, .63, 13.27, 2.39, .16, 0x62aab1, 'pool');
  k.drum(4.62, 1.31, 13.27, .61, 1.31, limestone, 'stone', .36);
}

function skylight(k: Kit, x: number, y: number, z: number, w: number, d: number) {
  k.box(x, y + .14, z, w, .29, d, iron, 'metal');
  k.box(x, y + .31, z, w - .18, .16, d - .18, 0x7e99af, 'glass');
  if (k.near) {
    for (const i of [-1, 0, 1]) k.box(x, y + .44, z + i * d / 4, w, .11, .13, 0xc3cacc, 'metal');
    k.box(x, y + .44, z, .13, .11, d, 0xc3cacc, 'metal');
  }
}

function bistroSet(k: Kit, x: number, y: number, z: number) {
  if (!k.near) return;
  k.drum(x, y + .61, z, .16, 1.22, iron, 'metal');
  k.drum(x, y + 1.22, z, 2.01, .16, limestone, 'stone');
  for (let i = 0; i < 4; i++) k.at(x, y, z, right * i, () => {
    k.box(0, .35, 1.66, .89, .67, .92, oak, 'wood');
    k.box(0, .73, 1.66, .91, .21, .94, white);
    k.box(0, .94, 2.11, .93, 1.03, .17, oak, 'wood');
  });
}

function recessedTower(k: Kit, w: number, h: number, z: number, d: number, tint: number) {
  pavilion(k, 0, 4.26, z, w, h - 4.39, d, 0x445661);
  terrace(k, 0, h, z, w + 1.12, d + 1.13, tint);
  for (const s of sides) {
    k.box(s * (w / 2 + .09), (h + 4.21) / 2, z, .78, h - 4.14, d + 1.06, tint, 'concrete');
    k.box(s * (w / 2 + .09), 2.19, 8.86, .78, 4.17, .81, tint, 'concrete');
  }
}

function terraceHouse(k: Kit) {
  podium(k);
  const walnut = 0x835d4c, ash = 0x675e55;
  terrace(k, 0, 4.18, -.56, 27.1, 19.31, 0xcdbca6);
  recessedTower(k, 6.41, 12.62, -.71, 16.23, white);
  skylight(k, 0, 12.89, -.54, 2.87, 5.26);
  for (const s of sides) {
    const x = s * 9.16;
    pavilion(k, s * 11.14, .21, -.47, 3.21, 3.89, 15.62, 0x6a8184);
    pavilion(k, x, 4.4, -3.51, 10.51, 5.67, 11.77, 0x677172);
    terrace(k, x, 10.14, -3.43, 10.88, 12.31, ash);
    k.box(s * 14.19, 5.21, -3.54, .72, 10.12, 12.08, walnut, 'wood');
    k.box(x, 5.22, -9.34, 10.28, 10.04, .46, walnut, 'wood');
    k.at(x, 0, 0, Math.PI, () => {
      for (const y of [2.41, 7.24]) k.win(0, y, 9.57, 8.73, 2.77, iron, glass, 4);
    });
    k.at(0, 0, 0, s * right, () => {
      for (const a of [-.61, 3.06, 6.85]) for (const y of [2.19, 6.6]) {
        k.win(s * a, y, 14.55, 2.13, 2.86, iron, glass, 1);
      }
    });
    k.box(x, 4.23, 5.41, 9.09, .47, 7.58, white, 'stone');
    if (!k.near) continue;
    k.rail(x, 4.47, 9.11, 8.98, 1.26, iron);
    k.at(s * 13.62, 0, 5.74, right, () => k.rail(0, 4.47, 0, 6.74, 1.26, iron));
    bistroSet(k, x, 4.47, 5.67);
    k.box(x, 1.13, 8.67, 4.67, .97, .87, limestone, 'stone');
    for (let i = 0; i < 5; i++) k.ball(x - 1.94 + i * .94, 1.86, 8.67, 1.23, .86, 1.17, green);
  }
  pool(k, -8.67, 12.06, 12.37, 4.61);
  deck(k, 4.55, 11.96, 4);
}

function twoPools(k: Kit) {
  podium(k);
  terrace(k, 0, 4.21, -.9, 28.83, 17.94);
  recessedTower(k, 6.24, 11.84, -2.22, 14.88, iron);
  skylight(k, 0, 12.11, 1.42, 4.54, 6.29);
  for (const s of sides) {
    const x = s * 9.26;
    pavilion(k, s * 11.71, .21, -1.02, 4.37, 3.78, 14.83);
    pavilion(k, x, 4.4, -1.53, 10.24, 4.57, 14.69);
    terrace(k, x, 9.08, -1.43, 11.79, 16.41);
    k.box(s * 14.49, 6.75, -4.92, .56, 4.62, 8.42, white, 'stone');
    k.at(0, 0, 0, s * right, () => {
      for (const a of [3.04, 6.95]) k.win(a * s, 6.63, 14.77, 1.88, 3.07, iron, glass);
    });
    if (k.near) {
      k.rail(x, 4.49, 7.93, 10.31, 1.18, iron);
      for (const a of [-1, 0, 1]) k.box(x + a * 2.21, 8.42, 6.22, .09, 1.17, .87, iron, 'metal');
    }
  }
  heli(k, 9.26, 9.37, .98);
  pool(k, 9.21, 11.99, 11.78, 4.83);
  pool(k, -5.69, 10.98, 4.94, 2.76);
  deck(k, -14.19, 10.98, 3);
  k.box(0, 4.19, 8.62, 7.62, .35, 1.83, iron, 'metal');
  if (k.near) {
    k.drum(-13.31, 2.31, 11.61, .14, 4.34, iron, 'metal');
    k.drum(-13.31, 4.54, 11.61, 4.21, 1.09, 0xb7af9e, 'plain', .22, 8);
    k.hvac(-10.49, 9.37, -5.64);
  }
}

function glassAtrium(k: Kit) {
  podium(k);
  terrace(k, 0, 4.21, -.31, 27.46, 18.45);
  recessedTower(k, 4.63, 12.57, -.31, 18.89, white);
  for (const s of sides) {
    const x = s * 8.32;
    pavilion(k, s * 11.14, .21, -.79, 3.23, 3.92, 14.39);
    const depth = s < 0 ? 17.61 : 11.86;
    const z = s < 0 ? -.67 : -3.14;
    const h = s < 0 ? 10.12 : 9.89;
    terrace(k, x, h, z, 10.86, depth + .51);
    pavilion(k, x, 4.41, z, 9.76, h - 4.49, depth - .56);
    k.box(s * 13.17, (h + 4.21) / 2, z - 1.78, .54, h - 4.21, depth - 3.01, white, 'stone');
    if (k.near) {
      k.at(0, 0, 0, s * right, () => k.win(s * 4.57, 7.03, 13.44, 5.08, 3.84, iron, glass, 3));
      k.rail(x, 4.5, 8.87, 10.71, 1.26, iron);
    }
  }
  terrace(k, 8.22, 4.54, 6.18, 11.42, 6.92, 0xd7d1c6);
  k.box(8.13, 5.17, 8.16, 9.01, .83, 1.18, limestone, 'stone');
  if (k.near) {
    for (let i = 0; i < 10; i++) k.ball(4.09 + i * .91, 5.76, 8.16, 1.42, 1.05, 1.36, i % 2 ? green : 0x8caa5d);
    k.at(13.71, 0, 6.16, right, () => k.rail(0, 4.86, 0, 6.64, 1.22, iron));
    k.hvac(0, 12.84, -6.49, .88);
    bistroSet(k, -11.78, .21, 11.71);
    k.drum(-11.78, 2.21, 11.71, .13, 4.14, iron, 'metal');
    k.drum(-11.78, 4.38, 11.71, 5.49, 1.12, white, 'plain', .17, 10);
  }
  pool(k, 9.72, 11.99, 12.99, 4.67);
  deck(k, -7.76, 11.84, 3);
}

function bayGallery(k: Kit) {
  hall(k, 0xdad7ce, 'wood');
  mansard(k, 19.98, 17.97, 8.76, 4.71, 2.64, 0x555f70);
  k.roof(0, 13.54, 0, 14.64, 1.78, 12.52, slate, 'slate');
  for (const s of sides) {
    k.box(s * 11.46, 2.07, 3.51, 3.92, 4.14, 10.11, 0xbfb8ab, 'stone');
    k.roof(s * 11.42, 4.12, 3.51, 4.87, 1.53, 10.97, 0x667181, 'slate');
    k.at(0, 0, 0, s * right, () => {
      for (const x of [-.03, 3.53, 6.78]) k.win(-s * x, 2.19, 13.42, 2.82, 2.81, white, glass, 3);
    });
    k.win(s * 11.46, 2.19, 8.565, 2.86, 2.83, white, glass, 3);
    k.box(s * 6.69, 4.18, 9.64, 6.13, .42, 2.91, white, 'wood');
    for (const x of [4.57, 8.58]) k.box(s * x, 2.1, 10.74, .41, 3.88, .41, white, 'wood');
    for (const x of [5.06, 8.07]) for (const y of [2.4, 6.63]) sash(k, x * s, y, Z);
    column(k, 2.54 * s, 11.19, 4.21, .61);
    chimney(k, s * 8.79, -4.06, 15.32, 0xc4b296);
    bed(k, s * 9.21, 12.78, 10.13, 0xe7d2ca);
    if (k.near) k.rail(s * 6.57, 4.39, 10.99, 6.16, 1.19, white);
  }
  k.box(0, 4.19, 9.87, 7.21, .44, 3.92, white, 'stone');
  k.box(0, 7.36, 8.94, 6.72, 5.91, 1.39, 0xe3ddd1, 'wood');
  k.roof(0, 10.27, 8.44, 7.46, 3.45, 3.56, 0x555f70, 'slate');
  pediment(k, 0, 10.54, 7.96, 4.83, 4.33, 2.71, limestone);
  archedSash(k, 0, 8.46, 9.635);
  k.win(0, 5.71, 9.635, 2.09, 2.07, white, glass, 2);
  if (k.near) {
    k.rail(0, 4.43, 11.76, 7.07, 1.22, white);
    for (const s of sides) k.box(s * 2.63, 7.09, 9.66, .49, 5.59, .54, white, 'wood');
  }
}

// Individual blades curve away from the crown in two segments.
function palm(k: Kit, x: number, z: number, h: number) {
  k.drum(x, h / 2, z, .53, h, 0x805740, 'wood', .32, 8);
  if (!k.near) {
    k.ball(x, h, z, 4.82, 2.11, 4.71, green);
    return;
  }
  for (let i = 0; i < 11; i++) k.at(x, h, z, i * 2.39, () => {
    const c = i % 2 ? 0x6a8741 : 0x557638;
    const tip = i % 3 ? 2.89 : 2.12;
    const dip = i % 3 ? -.84 : -1.59;
    const a: Point = [0, 0, 0], b: Point = [0, dip, tip], u: Point = [-.52, .31, 1.46];
    const v: Point = [.52, .31, 1.46], mid: Point = [0, .59, 1.43];
    for (const [j, l] of [[a, u], [u, b], [b, v], [v, a]]) {
      k.face([j, l, mid], c, 'leaf');
      k.face([mid, l, j], c, 'leaf');
    }
  });
}

function motorCourt(k: Kit) {
  const stucco = 0xd8b892, tile = 0xbf6743;
  grounds(k);
  core(k, stucco, 'plaster');
  k.box(0, 6.5, 0, 2 * X, 4.6, 2 * Z, stucco, 'plaster');
  rearAndSides(k, 2, true);
  k.roof(0, 8.8, 0, 20.48, 3.77, 18.57, tile, 'tile', 5.84);
  k.box(-12.11, 4.4, -1.09, 5.19, 8.8, 14.23, 0xe8c69e, 'plaster');
  k.roof(-11.49, 8.8, -1.09, 7.58, 2.88, 15.47, tile, 'tile');
  k.at(0, 0, 0, -right, () => {
    for (const x of [-5.64, -1.17, 3.28]) for (const y of [2.23, 6.56]) sash(k, x, y, 14.705);
  });
  k.box(-12.88, 2.15, 9.03, 6.66, 4.3, 6.44, stucco, 'plaster');
  k.roof(-12.88, 4.29, 9.03, 7.51, 2.41, 7.39, tile, 'tile');
  k.box(6.76, 4.42, 9.13, 5.54, 8.76, 2.11, stucco, 'plaster');
  k.roof(6.58, 8.8, 7.66, 6.84, 2.99, 6.83, tile, 'tile');
  for (const [x, z] of [[-12.88, 12.25], [-5.95, Z]]) {
    k.box(x, 1.92, z + .09, 5.31, 3.52, .23, oak, 'wood');
    k.box(x, 1.92, z + .23, .15, 3.52, .09, iron, 'metal');
    if (k.near) for (const y of [.66, 3.17]) k.box(x, y, z + .23, 5.28, .17, .12, iron, 'metal');
  }
  archedSash(k, 6.74, 2.41, 10.19);
  archedSash(k, 6.74, 6.58, 10.19);
  for (const x of [-12.12, -7.42, -4.03, .29, 2.84]) sash(k, x, 6.47, x < -10 ? 6.025 : Z);
  k.box(0, .2, 11.52, 29.61, .12, 6.83, 0xd6c4a8, 'pave');
  chimney(k, 5.46, -3.59, 13.72, 0xe2caa4);
  palm(k, 15.81, -.48, 7.82);
  palm(k, -16.41, -7.98, 7.04);
  fountain(k, 13.12, 11.96);
  bed(k, 7.51, 12.51, 5.94, 0xe7915d);
}

function gardenHouse(k: Kit) {
  hall(k, 0xeadfc9, 'stone');
  carriageWalk(k);
  k.roof(0, 8.83, 0, 20.48, 5.3, 18.36, 0x637083, 'slate', 5.53);
  k.box(0, 4.27, -9.34, 7.91, 8.54, 2.67, 0xe7d8c6, 'stone');
  k.roof(0, 8.54, -7.46, 8.18, 3.88, 8.62, 0x637083, 'slate', 0, right);
  k.at(0, 0, 0, Math.PI, () => {
    for (const x of [-2.27, 2.27]) for (const y of [2.4, 6.46]) sash(k, x, y, 10.675);
  });
  for (const s of sides) {
    for (const x of [3.69, 7.41]) for (const y of [2.41, 6.61]) sash(k, x * s, y, Z);
    k.box(s * 9.79, 5.82, -1.32, 1.37, 11.64, 1.83, 0xb19179, 'brick');
    chimney(k, s * 9.79, -1.32, 14.19, 0xc4997f);
    dormer(k, s * 6.85, 8.89, 8.93);
    column(k, s * 1.84, 11.18, 8.51, .68);
    column(k, s * 4.63, 11.18, 8.51, .81);
    bed(k, s * 11.27, 9.01, 4.94, 0xe7ebd8);
    k.tree(s * 12.13, .18, -7.73, 7.38, 0x86a658);
    if (k.near) k.rail(s * 3.23, .29, 11.28, 2.64, .77, limestone);
  }
  k.box(0, 4.18, 9.11, 6.52, .22, 1.32, limestone, 'stone');
  k.win(0, 6.52, Z, 2.31, 2.97, white, glass, 3);
  pediment(k, 0, 8.95, 6.69, 10.74, 10.73, 4.66, limestone);
  k.box(-2.87, .44, 13.31, 1.45, .55, 1.23, 0xb39f7d, 'stone');
  k.ball(-2.87, 1.19, 13.31, 1.42, 1.32, 1.43, green);
}

function loggia(k: Kit) {
  grounds(k);
  const c = 0xe2bc8c, tile = 0xba6641;
  core(k, c, 'plaster');
  k.box(0, 6.57, 0, X * 2, 4.74, Z * 2, c, 'plaster');
  k.roof(0, 8.94, 0, 20.61, 4.12, 18.48, tile, 'tile', 5.87);
  k.box(0, 4.11, 9.48, 18.89, .41, 2.46, 0xead3b1, 'stone');
  arcade(k, 8.94, 5, 10.23);
  for (const x of [-7.19, -3.58, 0, 3.58, 7.19]) {
    if (x) k.win(x, 2.31, Z, 2.06, 2.94, oak, glass, 2);
    sash(k, x, 6.69, Z, true);
    k.at(0, 0, 0, Math.PI, () => {
      for (const y of [2.41, 6.57]) sash(k, x, y, Z);
    });
  }
  for (const s of sides) {
    const x = 12.46 * s;
    k.box(x, 4.42, -.24, 5.88, 8.84, 16.53, 0xe6ca99, 'plaster');
    k.roof(x, 8.83, -.24, 17.88, 3.36, 7.31, tile, 'tile', 3.28, right);
    k.box(x, 2.17, 9.98, 5.88, 4.34, 4.18, c, 'plaster');
    k.roof(x, 4.33, 9.93, 6.81, 2.06, 5.34, tile, 'tile');
    archedSash(k, x, 2.43, 12.07);
    k.win(x, 7.34, 8.03, 2.79, 1.99, oak, glass, 3);
    k.at(0, 0, 0, s * right, () => {
      for (const u of [-5.47, -.16, 5.38]) for (const y of [2.38, 6.71]) sash(k, u, y, 15.4);
    });
    k.at(x, 0, 0, Math.PI, () => {
      for (const y of [2.41, 6.58]) sash(k, 0, y, 8.505);
    });
    k.box(s * 10.21, .94, 14.33, 14.96, 1.71, .76, 0xd4ad86, 'stone');
    k.box(s * 10.21, 1.91, 14.33, 14.98, .23, .83, tile, 'tile');
    k.box(s * 2.61, 1.63, 14.33, .92, 3.08, 1.07, 0xebcfab, 'stone');
    if (k.near) {
      k.ball(s * 2.61, 3.47, 14.33, .62, .68, .62, 0xffd49c, 'lit');
      k.rail(4.41 * s, 4.33, 10.57, 8.78, 1.12, iron);
    }
  }
  k.box(0, .195, 11.46, 19.01, .12, 5.71, 0xd2ab81, 'pave');
  fountain(k, 6.11, 11.92);
  bistroSet(k, -5.81, .26, 11.71);
  palm(k, 16.54, -7.19, 8.31);
  palm(k, -16.41, 3.12, 7.24);
}

function sunDeck(k: Kit) {
  podium(k);
  terrace(k, 0, 4.24, -.71, 27.01, 17.86);
  recessedTower(k, 6.61, 12.47, -2.61, 12.99, 0x585352);
  for (const s of sides) {
    const x = s * 9.26;
    pavilion(k, s * 11.18, .24, -.37, 3.34, 3.93, 14.12);
    pavilion(k, x, 4.42, -.36, 10.31, 4.31, 13.18, 0x79939d);
    terrace(k, x, 8.89, -.34, 11.31, 16.66);
    k.box(x, 4.27, 7.85, 11.49, .47, 3.18, white, 'concrete');
    k.box(s * 13.44, 2.18, .01, 1.68, 4.13, 14.71, 0xafa89f, 'stone');
    k.at(0, 0, 0, right * s, () => {
      k.win(0, 2.28, 14.28, 6.13, 2.23, iron, glass, 3);
      if (k.near) k.rail(0, 4.54, 14.34, 13.13, 1.23, iron);
    });
    if (k.near) {
      k.rail(x, 4.54, 9.31, 11.18, 1.21, brass);
      for (let i = 0; i < 7; i++) k.box(s * 13.49, 6.52, -5.71 + i * .29, 2.07, 4.37, .1, oak, 'wood');
    }
  }
  k.hvac(-9.24, 9.16, -5.24, .98);
  skylight(k, 8.69, 9.16, -1.14, 3.46, 3.43);
  k.box(0, 4.29, 7.01, 7.11, .33, 4.78, 0xb59c7c, 'wood');
  if (k.near) {
    bistroSet(k, 0, 4.51, 6.71);
    k.rail(0, 4.53, 9.31, 7.12, 1.21, iron);
    k.drum(-13.56, 1.95, 11.43, .14, 3.57, iron, 'metal');
    k.drum(-13.56, 3.78, 11.43, 4.93, 1.09, 0xe5f2fd, 'plain', .13, 8);
  }
  k.box(-11.43, .23, 12.11, 10.18, .16, 5.27, 0x996c49, 'wood');
  pool(k, 9.85, 12.03, 12.72, 4.69);
  deck(k, -11.71, 12.33, 4);
}

function crossingHall(k: Kit) {
  hall(k, 0xe8e5dd, 'stone');
  carriageWalk(k);
  k.roof(0, 8.83, 0, 20.44, 5.74, 18.38, 0x636e7b, 'slate', 7.79);
  k.roof(0, 8.86, -.96, 20.26, 5.76, 13.22, 0x647384, 'slate', 0, right);
  k.box(0, 4.37, -9.55, 11.75, 8.74, 2.12, 0xd8d4c9, 'stone');
  k.at(0, 0, 0, Math.PI, () => {
    for (const x of [-3.61, 0, 3.61]) for (const y of [2.41, 6.5]) sash(k, x, y, 10.61);
  });
  for (const s of sides) {
    column(k, s * 1.81, 11.84, 8.38, .77);
    column(k, s * 4.45, 11.84, 8.38, .75);
    column(k, s * 6.66, 11.84, 8.38, .71);
    for (const x of [3.37, 7.55]) for (const y of [2.42, 6.49]) sash(k, s * x, y, Z);
    dormer(k, 7.88 * s, 8.89, 8.88);
    if (k.near) {
      k.at(0, 0, 0, right * s, () => {
        for (const x of [-4.18, 0, 4.18]) dormer(k, x, 8.99, 9.98);
      });
      k.box(s * 6.66, 8.53, 10.58, 1.56, .57, 4.26, limestone, 'stone');
      k.tree(s * 14.38, .18, 5.93, 6.47, 0x6a8a43);
    }
  }
  k.win(0, 6.34, Z, 2.39, 3.06, white, glass, 3);
  k.box(0, 8.57, 10.43, 14.91, .61, 4.49, white, 'stone');
  pediment(k, 0, 8.98, 10.14, 11.04, 5.26, 4.98, white);
  bed(k, -5.71, 13.53, 5.31, 0xc15a4f);
}

function lanternHall(k: Kit) {
  hall(k, 0xe8e0cd, 'stone');
  mansard(k, 20.34, 18.28, 8.81, 4.67, 2.98, 0x64707e);
  skylight(k, 0, 13.64, -2.08, 7.38, 3.12);
  for (const s of sides) {
    k.box(s * 10.67, 4.38, 1.11, 2.28, 8.71, 9.07, 0xd7cfba, 'stone');
    k.roof(s * 10.46, 8.71, 1.08, 4.43, 2.11, 9.87, slate, 'slate');
    k.at(0, 0, 0, right * s, () => {
      for (const x of [-3.33, 1.16]) {
        archedSash(k, x * s, 2.41, 11.81);
        sash(k, x * s, 6.41, 11.81);
      }
    });
    chimney(k, s * 8.17, -4.13, 14.19, 0xb78d64);
    column(k, s * 2.03, 11.62, 8.46, .74);
    column(k, s * 5.13, 11.62, 8.46, .82);
    for (const x of [3.71, 7.46]) {
      archedSash(k, x * s, 2.33, Z);
      sash(k, x * s, 6.39, Z);
    }
    bed(k, 9.57 * s, 10.46, 6.73, 0xf1d596);
    k.box(11.93 * s, .16, 13.35, 7.48, .11, 2.52, 0xcbbfae, 'pave');
    if (!k.near) continue;
    k.drum(s * 6.48, 1.89, 13.62, .18, 3.37, iron, 'metal');
    k.box(s * 6.48, 3.79, 13.62, .56, .79, .56, 0xffdd9d, 'lit');
    k.roof(s * 6.48, 4.19, 13.62, .91, .46, .91, iron, 'metal');
  }
  k.box(0, .198, 11.58, 16.71, .13, 6.57, 0xd9cfbd, 'pave');
  pediment(k, 0, 8.94, 7.89, 12.08, 9.37, 4.64, white);
  k.win(0, 6.46, Z, 2.68, 3.09, white, glass, 3);
}

function gardenCastle(k: Kit) {
  hall(k, 0xe6cfac, 'stone');
  mansard(k, 20.06, 17.89, 8.81, 5.11, 2.41, 0x424c61);
  k.box(0, 8.62, 8.88, 7.22, 8.86, 1.11, limestone, 'stone');
  k.box(0, 4.24, 9.81, 7.45, .44, 3.63, white, 'stone');
  k.win(0, 6.59, 9.44, 2.81, 3.41, limestone, glass, 3);
  archedSash(k, 0, 10.81, 9.44);
  pediment(k, 0, 13.12, 7.87, 7.61, 4.21, 2.74, limestone);
  for (const s of sides) {
    squareSpire(k, 9.89 * s, 8.22, 4.33, 10.82, 5.11);
    column(k, 2.78 * s, 10.98, 4.08, .74);
    chimney(k, 8.39 * s, -3.71, 14.98, 0xa66444);
    for (const y of [2.42, 6.44]) sash(k, 5.47 * s, y, Z);
    k.box(s * 3.52, 8.74, 9.42, .61, 8.84, .74, white, 'stone');
    k.box(s * 3.52, 13.33, 9.42, .97, .44, .99, limestone, 'stone');
    bed(k, 9.98 * s, 12.19, 8.17, 0xd4b2bb);
    if (k.near) {
      k.ball(s * 3.52, 13.83, 9.42, .73, .81, .73, brass, 'metal');
      k.rail(s * 2.29, 4.46, 11.59, 2.82, .97, iron);
      k.hvac(s * 4.92, 14.08, -3.21, .87);
    }
  }
  // Formal garden marquee. Four open corners show the table beneath.
  k.at(13.77, 0, -.62, 0, () => {
    for (const x of [-2.79, 2.79]) for (const z of [-3.09, 3.09]) {
      k.box(x, 1.97, z, .17, 3.91, .17, limestone, 'wood');
    }
    k.roof(0, 3.88, 0, 6.77, 3.76, 7.62, white, 'plain');
    bistroSet(k, 0, .19, 0);
  });
  if (k.near) {
    k.tree(-13.34, .18, 4.89, 7.23);
    k.at(-12.93, 0, -2.16, right, () => bed(k, 0, 0, 6.43, 0xb87c75));
  }
}

export const villas: Record<string, (k: Kit) => void> = {
  'mansion:0:0': victorian,
  'mansion:0:2': skyHouse,
  'mansion:0:3': k => eastCoast(k, true),
  'mansion:0:4': k => eastCoast(k, false),
  'mansion:1:0': brickPorch,
  'mansion:1:1': terraceHouse,
  'mansion:1:2': greenCourt,
  'mansion:1:3': tuscan,
  'mansion:1:4': porticoCourt,
  'mansion:2:0': bayGallery,
  'mansion:2:1': twoPools,
  'mansion:2:2': cortile,
  'mansion:2:3': shuttersHouse,
  'mansion:2:4': fourTowers,
  'mansion:3:0': brownGate,
  'mansion:3:1': glassAtrium,
  'mansion:3:2': curvedDrive,
  'mansion:3:3': motorCourt,
  'mansion:3:4': parisian,
  'mansion:4:0': gardenHouse,
  'mansion:4:1': loggia,
  'mansion:4:2': cantilever,
  'mansion:4:3': sunDeck,
  'mansion:4:4': chateau,
  'mansion:5:0': dutch,
  'mansion:5:1': crossingHall,
  'mansion:5:2': lanternHall,
  'mansion:5:3': gableHouse,
  'mansion:5:4': gardenCastle,
  'normal:mansion': original,
};
