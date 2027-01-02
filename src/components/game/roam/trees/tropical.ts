import { type TreeBuilder, type Point, radial, TAU } from './builder';

// Keep the ridges of the trunk continuous around bends. Sharing a ring between
// sections also avoids gaps on the outside of a leaning coconut palm.
function stalk(b: TreeBuilder, sides: number) {
  let previous: number | undefined;
  return ([x, y, z]: Point, radius: number, hex: number, shade = 1) => {
    let ring = 0;
    for (let i = 0; i < sides; i++) {
      const a = i * TAU / sides;
      const p = b.vertex([x + radius * Math.cos(a), y, z + radius * Math.sin(a)],
        shade * (.95 + .1 * Math.sin(17 * a)), .5, .5, hex, true);
      if (!i) ring = p;
      if (previous !== undefined) {
        const j = (i + 1) % sides;
        b.tri(previous + i, p, previous + j);
        b.tri(previous + j, p, ring + j);
      }
    }
    previous = ring;
  };
}

// A folded blade along an arch. Older leaves sweep down while the youngest
// shoots stand almost upright. Flatten the fold at distance, keeping the arc.
function frond(b: TreeBuilder, from: Point, angle: number, reach: number, rise: number,
  tip: number, width: number, tone: number, segments: number) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const columns = b.close ? 3 : 2;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const h = from[1] + t * (tip + 4 * rise * (1 - t));
    const x = from[0] + c * reach * t, z = from[2] + s * reach * t;
    const twist = .23 * Math.sin(3 * angle + 4 * t);
    for (let j = 0; j < columns; j++) {
      const u = j / (columns - 1), across = width * (2 * u - 1);
      const dip = b.close ? .32 * Math.abs(across) : .09 * width * t;
      const p = b.vertex([x - s * across, h - dip + twist * across, z + c * across],
        tone * (b.close && j === 1 ? 1.22 : 1 - .13 * u), u, t);
      if (i && j) {
        b.tri(p - columns - 1, p - columns, p);
        b.tri(p - columns - 1, p, p - 1);
      }
    }
  }
}

function palm(b: TreeBuilder, coconut: boolean) {
  const ring = stalk(b, b.close ? 7 : coconut ? 4 : 6);
  const axis = (t: number): Point => [
    coconut ? .247 * t - .047 * Math.sin(t * TAU) : .014 * t, t * (coconut ? .714 : .76), 0,
  ];
  const rings = b.close ? 11 : coconut ? 3 : 1;
  ring([0, -.012, 0], coconut ? .032 : .034, 0x805a42);
  for (let i = 1; i <= rings; i++) {
    const t = i / rings, r = (coconut ? .021 : .026) - .005 * t;
    if (b.close) ring(axis(t - .004), r + .0013, 0xb69070);
    ring(axis(t), r, b.close ? 0x87674e : 0xad8764);
  }
  const crown = axis(1);
  const count = coconut ? 10 : 14;
  for (let i = 0; i < count + (b.close ? 4 : 0); i++) {
    const a = i * 2.4;
    const age = i < count ? i / count : (i - count + .5) / 4;
    const reach = (coconut ? .467 : .358) * (1 - .59 * age ** 3) * (.93 + .14 * b.random());
    const rise = (coconut ? .165 : .119) - .062 * age;
    const tip = coconut ? .58 * age - .252 : .58 * age - .298;
    const segments = b.close ? 7 : 3;
    frond(b, crown, a, reach, rise, tip, coconut ? .105 : .116,
      .73 + .45 * age, segments);
    if (b.close) {
      const t = .19;
      b.limb(crown, [crown[0] + reach * t * Math.cos(a),
        crown[1] + t * (tip + 4 * rise * (1 - t)), reach * t * Math.sin(a)],
      .006, .002, 3, 0x8c903a);
    }
  }
  if (coconut) {
    // At 13.5 m tall each drupe measures about 23 cm across and 30 cm long.
    for (let i = 0; i < (b.close ? 5 : 1); i++) {
      const [dx, , z] = radial(.34 + i * 2.4, .037, 0);
      const x = crown[0] + dx, y = crown[1] - .032 + .006 * Math.cos(i * 2);
      const stem: Point = [x, y + .011, z];
      const color = i % 2 ? 0x929e30 : 0xc3b54a;
      b.limb(crown, stem, .0036, .002, 3, 0x81923d);
      if (b.close) b.fruit(stem, [x, y, z], .015, .0115, color, 6);
      else b.gem([x, y, z], .016, .011, .016, color, 3);
    }
  }
}

function bananas(b: TreeBuilder) {
  // Four hands on a vertical rachis. Retain the same stalk and blossom centres
  // on the far mesh, merging the individual curved bananas into one bunch.
  const x = .124;
  const hook: Point = [x, .465, 0];
  const bud: Point = [x, .32, 0];
  b.limb([0, .518, 0], hook, .009, .006, 3, 0x809039);
  if (b.close) {
    b.limb(hook, bud, .006, .003, 3, 0x869341);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 7; i++) {
        const a = TAU * (i + .5 * j) / 7;
        const y = .415 - .021 * j;
        const bend: Point = [x + .024 * Math.cos(a), y + .004, .024 * Math.sin(a)];
        const tip: Point = [x + .034 * Math.cos(a), y + .032, .034 * Math.sin(a)];
        const yellow = j < 2 ? 0xffd743 : 0xbada3a;
        b.limb([x, y, 0], bend, .0025, .006, 3, yellow);
        b.limb(bend, tip, .006, .002, 3, yellow);
      }
    }
    b.fruit([x, .345, 0], bud, .014, .027, 0xba325e, 6);
  } else {
    b.fruit(hook, [x, .397, 0], .041, .055, 0xfcd141, 3);
    b.gem(bud, .014, .027, .014, 0xba325e, 3);
  }
}

function banana(b: TreeBuilder) {
  const ring = stalk(b, b.close ? 7 : 4);
  ring([0, -.012, 0], .041, 0x896441);
  if (b.close) {
    ring([-.006, .235, 0], .029, 0x98a440);
    ring([0, .41, 0], .023, 0xa8bf50);
  }
  ring([0, .55, 0], .019, 0x7f9b36);
  if (b.close) {
    // Overlapping leaf sheaths peel away from the ochre base.
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7;
      const mid = radial(a + .14, .031, .154 + .07 * b.random());
      const dry = i % 3 === 0;
      b.limb(radial(a, .031, .006), mid, .013, .009, 3, dry ? 0xa07846 : 0x95ab40);
      b.limb(mid, radial(a + .18, dry ? .055 : .022, dry ? .283 : .445),
        .009, .002, 3, dry ? 0xc59961 : 0xaac755);
    }
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + .76;
    const height = .435 + .015 * i;
    const start = radial(a, .077, height + .065);
    const young = i >= 5;
    const reach = i === 8 ? .083 : young ? .318 : .436;
    const tip = i === 8 ? .439 : young ? .311 : -.063 + i * .041;
    const width = i === 8 ? .047 : .103;
    const base = Math.min(height, .545);
    if (b.close) b.limb([0, base, 0], start, .01, .005, 4, 0x97be3c);
    frond(b, b.close ? start : [0, base, 0], a,
      reach + (b.close ? 0 : .077), young ? .09 : .168, tip + (b.close ? 0 : start[1] - base),
      width, .84 + i * .057, b.close ? 8 : 3);
  }
  // Young sucker growing from the same corm.
  const sprout: Point = [-.126, .209, .073];
  b.limb([-.065, -.011, .05], sprout, .016, .01, b.close ? 5 : 3, 0x849536);
  for (let i = 0; i < (b.close ? 5 : 3); i++) {
    frond(b, sprout, 1 + i * 2.4, .17, .061, .07 + .041 * i, .059, 1.12, b.close ? 4 : i === 1 ? 2 : 1);
  }
  bananas(b);
}

function bamboo(b: TreeBuilder) {
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 5;
    const height = i === 5 ? .96 : .75 + .19 * b.random();
    const axis = (t: number) => radial(a, i === 5 ? .018 * t : .108 + .068 * t, t * height);
    const ring = stalk(b, 3);
    const green = i % 2 ? 0x789836 : 0x63833a;
    ring(axis(-.012), .009, green);
    if (b.close) {
      // Roughly 40 cm internodes on the exposed lower culm. Above this
      // the bamboo is almost entirely covered by the leaf sprays.
      for (let j = 1; j <= 8; j++) {
        const t = j / 16, r = .009 - .006 * t;
        ring(axis(t - .004), r + .001, green, .62);
        ring(axis(t), r, 0xacc653);
      }
    }
    ring(axis(1), .0025, green);
    for (let j = 0; j < (b.close ? 12 : 5); j++) {
      const t = 1 - (j % 4) / 6;
      const angle = a + j * 2.4 + .53 * Math.sin(i + j);
      const start = axis(t);
      const rise = j === 0 ? .54 : .09 + .65 * Math.cos(j + i * 4);
      const length = .251 + .038 * Math.sin(i * 7 + j * 3);
      const dx = Math.cos(angle) * Math.cos(rise), dz = Math.sin(angle) * Math.cos(rise);
      const at = (s: number): Point => [start[0] + s * dx, start[1] + s * Math.sin(rise), start[2] + s * dz];
      if (b.close && j === 3) b.limb(start, at(length * .51), .0025, .001, 3, green);
      b.spray(at(length * .46), angle, rise, b.close ? .113 : .153, length * .56, .81 + .26 * t);
    }
  }
}

export function tropical(b: TreeBuilder, type: string) {
  if (type === 'tree_bamboo') bamboo(b);
  else if (type === 'tree_banana') banana(b);
  else palm(b, type === 'tree_coconut');
}
