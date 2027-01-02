import type { Sculpt, Skin, Point } from './kit';

const light = 0xf0ede3, glass = 0x51677c, steel = 0x374450, walnut = 0x855840;
const slate = 0x424a55, sage = 0x557638, brass = 0xb09769;
const sides = [-1, 1], right = Math.PI / 2;

// Keep the room rectangle independent of porches and garage wings. A 1.8 × 2.22
// opening replaces the full ground volume when the interior owns the doorway.
function shell(k: Sculpt, wall: number, skin: Skin, door: number, large = false) {
  const x = large ? 9.52 : 5.6, z = large ? 8.5 : 5;
  if (!k.open) {
    k.box(0, 2.1, 0, x * 2, 4.2, z * 2, wall, skin);
    k.box(0, 1.64, z + .08, 1.8, 2.72, .18, door, 'wood');
    if (k.near) {
      k.box(0, 2.4, z + .19, 1.34, .96, .09, glass, 'glass');
      k.box(.75, 1.55, z + .22, .046, .32, .116, brass, 'metal');
      for (const s of sides) k.box(s * .45, 1.04, z + .2, .68, 1.01, .09, door, 'wood');
    }
  }
  for (const s of sides) {
    k.box(s * .98, 1.68, z + .12, .16, 2.85, .29, door, 'wood');
    if (k.near) {
      k.box(s * 1.71, 2.58, z + .19, .23, .62, .29, steel, 'metal');
      k.box(s * 1.71, 2.56, z + .31, .18, .43, .14, 0xffdfa3, 'lit');
    }
  }
  k.box(0, 3.12, z + .17, 2.34, .21, .37, door, 'wood');
}

function planter(k: Sculpt, x: number, y: number, z: number, w: number, flower: number) {
  k.box(x, y + .18, z, w, .36, .69, 0xa5957d, 'stone');
  k.box(x, y + .35, z, w - .15, .12, .57, 0x6a8149, 'leaf');
  if (!k.near) return;
  const n = Math.round(w / .36);
  for (let i = 0; i < n; i++) {
    const u = x + w * ((i + .5) / n - .5);
    k.ball(u, y + .48, z + Math.sin(i) * .13, .58, .54, .58, i % 2 ? sage : 0x708d42);
    k.ball(u, y + .71 + .1 * Math.sin(i), z + .19, .22, .25, .23, i % 3 ? flower : 0xefd6a9);
  }
}

function shrub(k: Sculpt, x: number, z: number, h: number) {
  k.ball(x, .12 + h * .37, z, h * 1.36, h, h * 1.24, sage);
  if (!k.near) return;
  for (const s of sides) k.ball(x + s * h * .51, .12 + h * .39, z + h * .21,
    h * .91, h * .84, h * .9, s > 0 ? 0x6b8641 : 0x799a50);
}

function shutter(k: Sculpt, x: number, z: number, w: number, tint: number) {
  k.box(x, 1.84, z, w, 3.31, .14, steel, 'metal');
  k.box(x, 1.79, z + .09, w - .29, 3.15, .11, tint, 'blind');
  if (!k.near) return;
  for (let i = 0; i < 6; i++) k.box(x, .32 + i * .53, z + .15, w - .28, .054, .05, steel, 'metal');
  for (const s of sides) k.box(x + s * w * .23, 2.72, z + .17, w * .33, .29, .1, glass, 'glass');
  k.box(x, 3.56, z + .17, w * .32, .12, .19, 0xffdc98, 'lit');
}

// A single-pitch roof with solid front and rear gables. Pitch is measured
// along X so the facades and the photovoltaic racks share one slope.
function shed(k: Sculpt, x: number, y: number, z: number, w: number, d: number,
              rise: number, paint: number, roof: number, panels = false) {
  const slope = Math.atan2(rise, w), len = Math.hypot(w, rise);
  const mid = y + Math.abs(rise) / 2;
  const top = (u: number) => mid + rise * u / w;
  for (const s of sides) {
    const a = -s * w / 2, b = -a;
    const points: Point[] = [[x + a, y - .12, z + s * d / 2], [x + b, y - .12, z + s * d / 2],
      [x + b, top(b), z + s * d / 2], [x + a, top(a), z + s * d / 2]];
    k.face(points, paint, 'plaster');
    k.box(x, mid + .04, z + s * (d / 2 + .43), len + 1.07, .29, .15, steel, 'metal', 0, 0, slope);
    if (top(b) > y) k.box(x + b, mid, z, .12, Math.abs(rise), d, paint, 'plaster');
  }
  k.box(x, mid + .23, z, len + 1.14, .28, d + 1.03, roof, 'metal', 0, 0, slope);
  if (k.near) {
    const count = Math.ceil(d / .79);
    for (let i = 0; i <= count; i++) {
      k.box(x, mid + .39, z + (i / count - .5) * (d + .81), len + 1.11, .078, .055, ironGray, 'metal', 0, 0, slope);
    }
  }
  if (!panels) return;
  for (const s of sides) {
    const a = s * w * .236;
    k.box(x + a, top(a) + .57, z, len * .43, .16, d - .39, steel, 'metal', 0, 0, slope);
    const n = k.near ? 6 : 1, span = (d - .61) / n;
    for (let i = 0; i < n; i++) {
      k.box(x + a, top(a) + .71, z + span * (i - (n - 1) / 2),
        len * .41, .15, span - .072, 0x305684, 'solar', 0, 0, slope);
    }
    if (k.near) for (const t of sides) {
      const u = a + t * w * .21;
      k.box(x + u, top(u) + .71, z, .064, .14, d - .42, 0xbcc5cc, 'metal');
    }
  }
}

const ironGray = 0x677079;

function solar(k: Sculpt) {
  k.box(0, .051, 0, 19.83, .102, 19.83, 0x82a55b, 'grass');
  k.box(0, .128, -.51, 15.18, .11, 12.57, 0xd8d1c7, 'pave');
  k.box(2.78, .172, 7.12, 8.92, .09, 5.54, 0xc3b9ab, 'pave');
  shell(k, 0xedece7, 'plaster', walnut);
  // Upper house is offset over the recessed timber entry. The garage stays
  // outside the door path, including its side wall and projecting eaves.
  k.box(-2.01, 6.29, -1.14, 7.18, 4.18, 12.28, 0xf3f1e9, 'plaster');
  k.box(-2.03, 2.12, -6.13, 7.14, 4.23, 2.27, 0xe9e5db, 'plaster');
  k.box(4.81, 2.09, -.12, 5.36, 4.18, 12.65, 0xb57b52, 'brick');
  k.box(4.75, 4.28, -.17, 5.74, .26, 13.05, 0x625448, 'metal');
  k.box(4.75, 4.43, -.17, 5.38, .11, 12.71, 0xdcc6ac, 'pave');
  shed(k, -2.01, 8.38, -1.14, 7.18, 12.28, -1.86, light, 0x6a6561, true);
  shutter(k, 4.82, 6.21, 4.62, 0x796457);
  k.win(-3.79, 2.22, 5.01, 2.11, 2.97, steel, glass);
  k.win(-3.79, 6.44, 5.01, 2, 1.77, steel, glass);
  k.at(0, 0, 0, -right, () => {
    for (const x of [-4.82, .18, 3.22]) {
      k.win(x, 2.19, 5.61, 2.17, 2.57, steel, glass);
      k.win(x, 6.48, 5.61, 2.17, 1.77, steel, glass);
    }
  });
  k.at(0, 0, 0, right, () => {
    for (const x of [-2.64, 2.28]) {
      k.win(x, 2.6, 7.49, 3.41, 1.13, steel, glass);
      k.win(x, 6.38, 1.58, 2.56, x > 0 ? 3.59 : 1.84, steel, glass);
    }
  });
  k.at(0, 0, 0, Math.PI, () => {
    k.win(-4.81, 2.32, 6.445, 3.28, 1.21, steel, glass);
    for (const y of [2.41, 6.54]) k.win(2.09, y, 7.28, 4.17, 2.31, steel, glass, 3);
  });
  k.tree(-7.31, .12, 4.88, 5.13);
  shrub(k, 7.97, -7.24, 1.72);
  shrub(k, -4.46, 8.22, 1.19);
  if (!k.near) return;
  for (const s of sides) k.rail(4.73, 4.51, -.18 + s * 6.31, 5.31, 1.18, steel);
  k.at(7.39, 0, -.18, right, () => {
    k.rail(0, 4.51, 0, 12.61, 1.18, steel);
    planter(k, 3.86, 4.49, -.64, 3.26, 0xd0e5b3);
    planter(k, -3.86, 4.49, -.64, 2.86, 0xf5bd77);
  });
  k.box(4.53, 4.67, -.94, .8, .27, 1.93, walnut, 'wood');
  k.box(4.53, 4.88, -.67, .81, .12, 1.42, 0xe8e8d9);
  k.box(4.53, 5.16, -1.69, .81, .12, .81, 0x6cabc5, 'plain', 0, .59);
  k.box(-2.04, 4.13, 5.72, 7.51, .24, 1.71, steel, 'metal');
  k.box(-1.64, 4, 6.37, 5.47, .09, .14, 0xffda8b, 'lit');
  for (let i = 0; i < 7; i++) k.box(-2.51 - .23 * i, 2.07, 6.38, .11, 3.88, .22, walnut, 'wood');
}

function slateCottage(k: Sculpt) {
  const gray = 0x808d9b;
  k.box(0, .061, 0, 19.78, .122, 19.78, 0x72954f, 'grass');
  k.box(0, .151, 0, 11.74, .16, 10.71, 0x978573, 'stone');
  shell(k, gray, 'wood', light);
  k.box(0, 4.57, 0, 11.21, .74, 10, gray, 'wood');
  k.roof(0, 4.93, 0, 11.76, 4.62, 12.92, slate, 'slate', 0, right);
  for (const s of sides) {
    k.at(0, 0, 0, s < 0 ? Math.PI : 0, () => {
      k.face([[-6.41, 4.92, 5.92], [6.41, 4.92, 5.92], [0, 9.51, 5.92]], gray, 'wood');
      k.win(0, 6.53, 5.93, 1.79, 1.78, light, glass, 2);
      for (const t of sides) {
        k.beam(0, 9.63, 5.99, t * 6.47, 4.94, 5.99, .27, light, 'wood');
        k.box(t * 5.56, 2.54, 5.04, .23, 4.81, .25, light, 'wood');
      }
    });
    k.box(6.39 * s, 4.96, 0, .22, .21, 12.08, light, 'wood');
    k.box(5.79 * s, 2.55, -4.91, .13, 4.72, .17, ironGray, 'metal');
  }
  for (let i = 0; i < 4; i++) k.at(0, 0, 0, i * right, () => {
    const edge = i % 2 ? 5.61 : 5.01;
    for (const s of sides) {
      const u = s * (i === 0 ? 3.36 : 2.63);
      k.win(u, 2.51, edge, 2.13, 2.47, light, 0x435262, 2);
      if (!k.near) continue;
      for (const t of sides) k.box(u, 2.51 + t * .41, edge + .17, 2.04, .083, .11, light);
      planter(k, u, .85, edge + .46, 2.41, i === 0 ? 0xf5b858 : 0xe6e1d3);
    }
  });
  k.box(-3.87, 7.36, -1.14, 1.63, 4.82, 1.71, 0xb3a38f, 'brick');
  k.box(-3.87, 9.86, -1.14, 1.88, .27, 1.95, 0x9e8d7b, 'stone');
  k.box(-3.87, 10.02, -1.14, 1.22, .12, 1.27, 0x27282a);
  k.box(0, .19, 7.64, 3.26, .15, 4.33, 0xb5a290, 'pave');
  k.box(0, .22, 6.02, 3.86, .12, 1.98, 0xc8b4a1, 'stone');
  if (!k.near) return;
  planter(k, -3.76, .13, 7.82, 2.23, 0xf0e3bf);
  for (const x of [3.41, 5.01]) {
    k.box(x, .39, 7.63, .08, .42, .48, steel, 'metal');
    k.box(x, .84, 7.36, .08, .94, .08, steel, 'metal');
  }
  for (let i = 0; i < 4; i++) k.box(4.21, .6, 7.43 + .12 * i, 2.09, .072, .106, walnut, 'wood');
  k.box(4.21, 1.04, 7.36, 2.09, .46, .09, walnut, 'wood');
  k.box(6.47, 1.08, 6.13, .21, 1.99, .23, walnut, 'wood');
  k.box(6.47, 2.17, 6.13, .73, .66, 1.02, light, 'metal');
  k.box(6.47, 2.13, 6.67, .57, .41, .09, 0x48515b, 'metal');
  k.box(6.92, 2.36, 6.04, .11, .57, .19, 0xb24b35);
  for (const s of sides) for (let i = 0; i < 9; i++) {
    const x = s * (7.19 + .56 * Math.cos(i)), z = i * 1.54 - 7.28;
    k.ball(x, .29, z, .67, .52, .66, sage);
    k.ball(x + .19, .48, z, .29, .26, .24, i % 3 ? 0xffe6b4 : 0xf6e8df);
  }
}

function family(k: Sculpt) {
  const cream = 0xe7d9bb, roof = 0x916849;
  k.box(0, .051, 0, 19.88, .102, 19.83, 0x85a25a, 'grass');
  k.box(0, .16, 7.31, 2.58, .13, 4.92, 0xcbbca3, 'pave');
  k.box(7.54, .16, 6.46, 4.41, .15, 6.76, 0xcbbca3, 'pave');
  shell(k, cream, 'wood', walnut);
  k.box(0, 6.03, 0, 11.2, 3.66, 10, cream, 'wood');
  k.roof(0, 7.86, 0, 12.21, 3.64, 10.83, roof, 'tile', 1.37);
  k.roof(0, 7.89, -.54, 11.82, 3.78, 7.48, roof, 'tile', 0, right);
  k.box(0, 5.94, 5.37, 6.43, 3.82, .79, cream, 'wood');
  k.roof(0, 7.86, 4.02, 4.41, 2.39, 7.18, 0x865c45, 'tile', 0, right);
  k.face([[-3.55, 7.86, 6.27], [3.55, 7.86, 6.27], [0, 10.2, 6.27]], cream, 'wood');
  k.box(0, 8.61, 6.31, 1.19, .62, .12, 0x9f9079, 'blind');
  k.box(0, 4.04, 6.08, 11.82, .23, 2.56, roof, 'tile', 0, .29);
  k.box(0, .23, 5.98, 11.42, .11, 2.41, 0xc5ac91, 'wood');
  k.box(7.56, 1.99, -.79, 3.91, 3.98, 9.16, cream, 'wood');
  k.roof(7.48, 3.98, -.79, 10.04, 2.36, 4.71, roof, 'tile', 0, right);
  k.face([[5.16, 3.98, 4.28], [9.81, 3.98, 4.28], [7.48, 6.31, 4.28]], cream, 'wood');
  shutter(k, 7.56, 3.81, 3.69, light);
  for (const s of sides) {
    for (const x of [1.71, 5.47]) k.box(s * x, 1.98, 6.99, .21, 3.49, .21, light, 'wood');
    k.win(s * 3.56, 2.37, 5.02, 2.36, 1.89, light, glass, 2);
    k.win(s * 1.47, 6.31, 5.77, 2.42, 1.86, light, glass, 3);
    k.win(s * 4.43, 6.25, 5.01, 1.53, 1.68, light, glass);
    k.at(0, 0, 0, Math.PI, () => {
      for (const y of [2.4, 6.35]) k.win(s * 2.88, y, 5, 2.65, 2.18, light, glass, 3);
    });
    k.at(0, 0, 0, right * s, () => {
      for (const x of [-2.64, 1.77]) {
        k.win(x, 2.39, s > 0 ? 9.52 : 5.61, 1.91, 1.77, light, glass);
        k.win(x, 6.73, 5.61, 2.24, 1.64, light, glass);
      }
    });
    if (k.near) {
      k.rail(s * 3.59, .29, 6.97, 3.79, 1.07, light);
      planter(k, s * 3.38, .11, 7.73, 3.61, 0xca7653);
      k.beam(3.59 * s, 7.86, 6.34, 0, 10.25, 6.34, .18, light, 'wood');
      k.beam(7.48 + 2.35 * s, 3.98, 4.36, 7.48, 6.34, 4.36, .14, light, 'wood');
    }
  }
  k.tree(-7.73, .13, 3.69, 5.1);
  k.tree(6.26, .12, -7.76, 4.76);
  for (let i = 0; i < 5; i++) shrub(k, -7.69, 7.86 - i * 3.51, 1.53);
}

function terrace(k: Sculpt) {
  const brick = 0xb28261, ivory = 0xe9e5dc;
  k.box(0, .061, -2.57, 39.73, .122, 34.78, 0x89a457, 'grass');
  k.box(0, .14, -2.71, 33.02, .13, 26.93, 0xd5cfbf, 'pave');
  k.box(3.19, .212, 9.54, 23.79, .09, 8.31, 0xac7854, 'wood');
  shell(k, ivory, 'plaster', walnut, true);
  k.box(-11.11, 2.17, -1.72, 3.19, 4.34, 20.48, brick, 'brick');
  k.box(-3.39, 2.17, -10.21, 12.27, 4.34, 3.44, brick, 'brick');
  k.box(11.44, 2.17, -2.06, 3.84, 4.34, 18.32, ivory, 'plaster');
  k.box(6.11, 2.17, -9.34, 6.78, 4.34, 1.65, ivory, 'plaster');
  k.box(0, 4.39, -1.43, 27.42, .41, 20.78, ivory, 'concrete');
  k.box(-7.36, 6.84, -1.79, 12.56, 4.66, 20.96, brick, 'brick');
  k.box(4.27, 6.61, -2.98, 10.69, 4.26, 15.58, ivory, 'plaster');
  shed(k, -7.36, 9.17, -1.79, 12.56, 20.96, 2.95, brick, 0x73767a);
  shed(k, 4.27, 8.74, -2.98, 10.69, 15.58, -2.29, ivory, 0x686b72);
  for (const y of [2.39, 6.74]) {
    const upper = y > 4;
    k.win(-6.34, y, upper ? 8.69 : 8.5, 6.32, 3.54, steel, glass, 3);
    k.win(5.71, y, upper ? 4.81 : 8.5, 6.82, upper ? 2.25 : 3.47, steel, glass, 3);
    k.at(0, 0, 0, -right, () => {
      for (const x of [-7.91, -.81, 5.14]) k.win(x, y, upper ? 13.64 : 12.705, 4.68, 3.29, steel, glass, 2);
    });
    k.at(0, 0, 0, right, () => {
      for (const x of [-.31, 6.74]) k.win(x, y, upper ? 9.615 : 13.36, 5.41, 3.47, steel, glass, 3);
    });
    k.at(0, 0, 0, Math.PI, () => {
      k.win(6.68, y, upper ? 12.27 : 11.93, 7.32, 2.97, steel, glass, 3);
      k.win(-5.84, y, upper ? 10.77 : 10.165, 5.25, 2.56, steel, glass, 3);
    });
  }
  k.box(6.49, 4.63, 6.77, 13.69, .14, 3.68, 0xb98561, 'wood');
  k.box(11.52, 4.63, -2.64, 3.81, .14, 14.97, 0xb98561, 'wood');
  for (let i = 0; i < 6; i++) shrub(k, -14.27 + i * 1.72, 11.96, 1.87);
  for (let i = 0; i < 5; i++) k.box(0, .199, 10.84 + i * .91, 3.15, .12, .68, 0xd5cdc1, 'pave');
  for (const s of sides) k.tree(s * 16.83, .11, -13.02, 6.19);
  if (!k.near) return;
  k.rail(6.73, 4.72, 8.58, 13.31, 1.23, steel);
  k.at(13.47, 0, -.82, right, () => {
    k.rail(0, 4.69, 0, 18.63, 1.26, steel);
    for (const x of [-5.62, .36, 6.21]) planter(k, x, 4.71, -.67, 4.78, 0xe8c672);
  });
  k.box(6.46, .45, 9.99, 2.61, .39, .87, walnut, 'wood');
  k.box(6.46, .84, 9.58, 2.65, .71, .17, light);
  for (let i = 0; i < 3; i++) k.box(5.59 + i * .87, .735, 10.06, .84, .16, .69, light);
  k.box(6.44, .46, 11.31, 1.27, .39, .72, walnut, 'wood');
  k.box(6.44, .7, 11.31, 1.4, .08, .79, ivory, 'stone');
  for (const x of [4.13, 8.79]) {
    k.box(x, .45, 11.89, .78, .39, .82, 0xb47c5c, 'wood');
    k.box(x, .735, 11.89, .81, .16, .84, ivory);
    k.box(x, .97, 11.51, .81, .84, .14, ivory, 'plain', 0, -.39);
  }
  k.at(0, 0, 0, Math.PI, () => {
    k.box(-6.07, 3.94, 10.81, 8.13, .21, 1.27, 0x75614a, 'wood');
    planter(k, -5.76, .23, 10.77, 5.57, 0xddc069);
  });
  k.hvac(11.46, 4.71, -8.13, .86);
}

// The four house plans use different roof datums. Rebuild wall spans
// between the finished floor, first slab and eaves. Move the roof intact.
// All nested frames in these plans are horizontal rotations at grade.
function house(draw: (k: Sculpt) => void, eaves: number) {
  return (k: Sculpt) => {
    const level = (y: number) => y < .28 ? y : y <= 4.2 ? .28 + (y - .28) * 3.2 / 3.92 :
      y <= eaves ? 3.48 + (y - 4.2) * 3.2 / (eaves - 4.2) : 6.68 + y - eaves;
    const span = (y: number, h: number): [number, number] => {
      const base = level(y - h/2), top = level(y + h/2);
      return [(base + top)/2, top - base];
    };
    draw({
      ...k,
      box(x,y,z,w,h,d,c,skin,yaw,pitch,roll) {
        const [at,height] = pitch || roll || h < .3 ? [level(y),h] : span(y,h);
        k.box(x,at,z,w,height,d,c,skin,yaw,pitch,roll);
      },
      win(x,y,z,w,h,...style) {
        const [at,height] = span(y,h);
        k.win(x,at,z,w,height,...style);
      },
      face: (p,...style) => k.face(p.map(([x,y,z])=>[x,level(y),z]),...style),
      beam: (x,y,z,a,b,c,...style) => k.beam(x,level(y),z,a,level(b),c,...style),
      roof: (x,y,z,...style) => k.roof(x,level(y),z,...style),
      rail: (x,y,z,...style) => k.rail(x,level(y),z,...style),
      hvac: (x,y,z,...style) => k.hvac(x,level(y),z,...style),
      ball: (x,y,z,...style) => k.ball(x,level(y),z,...style),
    });
  };
}

export const houses: Record<string, (k: Sculpt) => void> = {
  'extra:solar_house': house(solar, 8.38),
  'extra:slate_cottage': house(slateCottage, 8.12),
  'extra:terrace_villa': house(terrace, 9.17),
  'normal:house_medium': house(family, 7.86),
};
