import { type TreeBuilder, radial, TAU } from './builder';

type Whorl = [height: number, radius: number, branches: number];

// Break up the silhouette of each tier without shifting it between LODs.
function whorls(tiers: Whorl[], grow: (a: number, r: number, y: number, i: number, row: number) => void) {
  tiers.forEach(([height, radius, count], row) => {
    for (let i = 0; i < count; i++) {
      const n = row * 17 + i;
      const a = i * TAU / count + row * 2.4 + .12 * Math.sin(6.91 * n);
      grow(a, radius * (1 + .097 * Math.cos(8.7 * n)), height + .014 * Math.sin(2.1 * n), i, row);
    }
  });
}

// Incline the needle fans alternately left and right so horizontal branches
// retain their thickness at eye level, even on the two-triangle far mesh.
function roll(b: TreeBuilder, index: number, angle: number) {
  return (index % 2 ? angle : -angle) * (b.close ? .55 : 1);
}

function stem(b: TreeBuilder, radius: number, bark: number) {
  b.limb([0, -.013, 0], [0, .978, 0], radius, .0017, b.close ? 8 : 5, bark);
  if (b.close) for (let i = 0; i < 5; i++) {
    b.limb([0, radius * (1.2 + b.random()), 0], radial(i * 1.26, radius * (1.7 + b.random()), -.007),
      radius * .71, .004, 3, bark);
  }
}

function spire(b: TreeBuilder, width: number, height: number) {
  for (let i = 0; i < 3; i++) {
    b.spray([0, 1.02 - height, 0], i * Math.PI / 3, Math.PI / 2, width, height, 1.28);
  }
}

function pine(b: TreeBuilder) {
  // Open trunk, dead lower stubs, irregular forks ending in upturned tufts.
  const bark = 0x805038;
  stem(b, .022, bark);
  if (b.close) for (let i = 0; i < 3; i++) {
    const a = i * 2.4, y = .2 + .042 * i;
    const elbow = radial(a, .075, y - .034);
    b.limb([0, y, 0], elbow, .005, .002, 3, bark);
    b.limb(elbow, radial(a - .18, .119, y - .025), .0025, .001, 3, bark);
  }
  whorls([
    [.348, .235, 5], [.49, .254, 6], [.61, .22, 6],
    [.73, .175, 5], [.826, .13, 4], [.916, .075, 3],
  ], (a, r, y, i, row) => {
    const lift = .09 + .24 * Math.sin(a * 2);
    const tip = radial(a, r * .79, y + lift * r);
    const tone = .86 + .05 * row;
    b.spray(radial(a, r * .54, y), a, lift, r * (b.close ? .42 : .79), r * .62, tone,
      undefined, roll(b, i + row, row ? .68 : .49));
    if (b.close || i % 2) b.spray(tip, a, .79, r * .51, .047 + r * .29, tone * 1.13);
    if (!b.close) return;
    const elbow = radial(a, r * .51, y - .026);
    const radius = .023 * r;
    b.limb([0, y, 0], elbow, radius, radius * .62, 3, bark);
    b.limb(elbow, tip, radius * .64, radius * .23, 3, bark);
    for (const sign of [-1, 1]) {
      b.spray(radial(a + sign * .33, r * .76, y + lift * r * .6), a + sign * .78, .44, r * .39, r * .48, tone);
    }
    if (i === 1 && row < 4) b.gem([tip[0], tip[1] - .004, tip[2]], .003, .004, .003, 0xb06734);
  });
  spire(b, .086, .079);
}

function spruce(b: TreeBuilder) {
  // Broad blue skirt, sweeping downwards with short, stiff silver tips.
  const bark = 0x6a483d;
  stem(b, .022, bark);
  const tiers: Whorl[] = [];
  for (let j = 0; j < 7; j++) tiers.push([.237 + j * .112, .335 - j * .042, b.close ? 8 : 6]);
  whorls(tiers, (a, r, y, i, row) => {
    const tilt = -.51 + row * .067, fall = Math.tan(tilt) * r;
    const tone = .79 + row * .062;
    const mid = radial(a, r * .49, y + fall * .49);
    b.spray(mid, a, tilt, r * (b.close ? .47 : .68), r * .57 / Math.cos(tilt), tone,
      undefined, roll(b, i + row, Math.min(row * .49, .74)));
    if (!b.close) return;
    b.spray(radial(a, r * .76, y + fall * .7), a + .17, .27, r * .29, r * .34, tone * 1.24);
    b.spray(mid, a - .56, tilt + .51, r * .46, r * .53, tone * 1.1, undefined, roll(b, i, .74));
    if (row >= 2 && i % 4 === 0) b.spray([0, y, 0], a, 1.36, r * .85, row < 6 ? .14 : .103, tone * .96);
    if (row < 3) b.limb([0, y, 0], radial(a, r * .79, y + fall * .79), .016 * r, .004 * r, 3, bark);
    if (row === 2 && i % 2) b.gem(radial(a, r * .79, y + fall * .79 - .0045), .0027, .0045, .0027, 0x905238);
  });
  spire(b, .071, .11);
}

function fir(b: TreeBuilder) {
  // Short, tightly interleaved branches almost to the ground. Fir cones
  // stand upright above the needles, unlike hanging pine and spruce cones.
  const bark = 0x7d695b;
  stem(b, .019, bark);
  const tiers: Whorl[] = [];
  for (let j = 0; j < 8; j++) tiers.push([.146 + j * .108, .279 - .218 * (j / 7) ** 1.38, b.close ? 8 : 5]);
  whorls(tiers, (a, r, y, i, row) => {
    const tilt = -.23 + row * .091, rise = r * Math.tan(tilt);
    const tone = .85 + row * .045;
    const mid = radial(a, r * .51, y + rise * .51);
    b.spray(mid, a, tilt, r * (b.close ? .52 : .78), r * .59, tone,
      undefined, roll(b, i + row, row ? .74 : .27));
    if (!b.close) return;
    b.spray(radial(a + .23, .62 * r, y + rise * .6), a + .52, tilt + .52, r * .36, r * .48, tone * 1.1);
    b.spray(radial(a - .19, .39 * r, y + rise * .33 + .023), a - .34, .71 + .07 * row,
      r * .53, .58 * r + .02, tone * .98);
    if (row === 0 || (row === 1 || row === 5) && i % 2) b.limb([0, y, 0], radial(a, r * .71, y + rise * .71),
      .017 * r, .004 * r, 3, bark);
    if (row === 5 && i % 2) b.gem(radial(a, r * .71, y + rise * .71 + .006), .003, .006, .003, 0x81472c, 3);
  });
  if (!b.close) for (const a of [0, Math.PI / 2]) b.spray([0, .222, 0], a, 1.45, .26, .154, .86);
  spire(b, .047, .109);
}

function cedar(b: TreeBuilder) {
  // Broad shelves, with the ends of each shelf hanging below the main arm.
  const bark = 0x67452e;
  stem(b, .029, bark);
  whorls([
    [.241, .319, 5], [.395, .341, 5], [.56, .28, 5],
    [.701, .254, 4], [.825, .18, 4], [.931, .105, 3],
  ], (a, r, y, i, row) => {
    const tilt = .085 * Math.sin(a * 4);
    const tip = radial(a, r * .87, y + r * tilt);
    const tone = .81 + .064 * row;
    b.spray(radial(a, .49 * r, y), a, tilt - .105, r * (b.close ? .62 : .8), r * .59, tone,
      undefined, roll(b, i + row, .52));
    if (b.close || i % 2 === 0) b.spray(tip, a, -.68, r * .56, r * .36, tone * .93);
    if (!b.close) return;
    const fork = radial(a, r * .58, y + .021);
    const radius = .023 * r;
    b.limb([0, y, 0], fork, radius, radius * .62, 3, bark);
    b.limb(fork, tip, radius * .65, radius * .21, 3, bark);
    if (row > 0 && i === 1) b.gem([fork[0], fork[1] + .003, fork[2]], .0035, .003, .0035, 0x9f754d);
    b.spray(fork, a, .37, r * .43, r * .43, tone * 1.12);
    for (const sign of [-1, 1]) {
      b.spray(radial(a + sign * .39, .69 * r, y), a + sign * .93, -.28, r * .43, r * .57, tone);
    }
  });
  spire(b, .114, .083);
}

function redwood(b: TreeBuilder) {
  // Continuous furrows run up the wavy buttresses and fade into the trunk.
  // The buttress flares only at the ground. On a 37 m specimen the second
  // ring is breast height (1.3 m) and the trunk is about 2 m across there.
  const rings = b.close ? [[-.006, .069], [.036, .043], [.25, .032], [.58, .021], [.95, .002]]
    : [[-.006, .064], [.049, .043], [.95, .002]];
  const sides = b.close ? 16 : 6;
  let prev = 0;
  for (const [y, radius] of rings) {
    let start = 0;
    for (let i = 0; i < sides; i++) {
      const ridge = i % 2 === 0;
      const r = radius * (ridge ? 1 + .21 * Math.max(0, 1 - y * 4) : .93);
      const v = b.vertex(radial(i * TAU / sides, r, y), .9 + .2 * y, .5, .5, ridge ? 0xb96234 : 0x72371f, true);
      if (!i) start = v;
      if (y < 0) continue;
      const next = (i + 1) % sides;
      b.tri(prev + i, v, prev + next);
      b.tri(prev + next, v, start + next);
    }
    prev = start;
  }
  const bark = 0x914328;
  if (b.close) for (let i = 0; i < 4; i++) {
    const a = 2.4 * i, y = .32 + i * .061;
    const joint = radial(a, .076, y + .015);
    b.limb([0, y, 0], joint, .007, .004, 3, bark);
    b.limb(joint, radial(a + .1, .097, y + .034), .0045, .002, 3, bark);
  }
  whorls([
    [.448, .111, 3], [.566, .191, 6], [.713, .212, 6], [.835, .16, 5], [.923, .112, 4],
  ], (a, r, y, i, row) => {
    const tilt = .12 + .16 * Math.sin(a * 2.3);
    const end = radial(a, r * .78, y + r * tilt);
    const tone = .94 + .06 * row;
    b.spray(radial(a, r * .52, y), a, tilt, r * .67, r * .66, tone, undefined, roll(b, i + row, .65));
    if (b.close || (i % 2 && row > 0)) b.spray(end, a, .89, r * .43, r * .46, tone * 1.14);
    if (!b.close) return;
    const radius = .001 + .009 * (1 - y);
    b.limb([0, y, 0], end, radius, radius * .28, 3, bark);
    for (const sign of [-1, 1]) {
      const fork = radial(a + sign * .29, r * .68, end[1] + .009);
      b.spray(fork, a + sign * .79, -.35, r * .4, r * .51, tone * .86);
      b.spray(fork, a + sign * 1.12, .48, r * .34, r * .49, tone * 1.21);
    }
  });
  const count = b.close ? 9 : 4;
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count;
    b.spray(radial(a, .036, .947), a, 2.1 + .21 * Math.sin(i * 2.4), .092, .084, 1.26);
  }
}

export function conifer(b: TreeBuilder, type: string) {
  switch (type) {
    case 'tree_spruce': return spruce(b);
    case 'tree_fir': return fir(b);
    case 'tree_cedar': return cedar(b);
    case 'tree_redwood': return redwood(b);
    default: return pine(b);
  }
}
