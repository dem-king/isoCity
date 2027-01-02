import type { ConstructionParts } from './constructionParts';

const steel = 0x526372, silver = 0xb9c2c8, carbon = 0x333842, yellow = 0xf2ac27;
const sides = [-1, 1], halfPi = Math.PI / 2;
const bays = [[-.4305, -.4065], [.4305, -.4065], [.4305, .418]];

function ease(value: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

// Match the three outdoor transformer bays and brick control room of services:5:0.
export function drawSubstation(k: ConstructionParts, p: number, near: boolean): void {
  const slab = ease(p, 0, .08);
  if (slab) k.box(0, .005 * slab, 0, 1.586, .01 * slab, 1.5935, 0x919190);
  const room = .226 * ease(p, .13, .57);
  if (room) k.box(-.45, .01 + room / 2, .5895, .444, room, .321, 0xad755c);
  if (p >= .57) {
    k.box(-.45, .244, .5895, .467, .016, .344, steel);
    k.box(-.45, .098, .751, .12, .168, .012, 0x344c56);
    if (near) for (const s of sides) k.box(-.45 + .145 * s, .123, .751, .09, .097, .01, 0x78a4b7);
  }

  // Each unit waits in the aisle immediately before its bay. Slew in one
  // direction, clearing the crossbars before turning or lowering the rig.
  const cycle = (p - .1) / .27;
  for (const [i, [bx, bz]] of bays.entries()) {
    const pad = ease(p, .08 + .022 * i, .12 + .022 * i), t = cycle - i;
    if (pad) k.box(bx, .01 + pad * .005, bz, .6715, .01 * pad, .6635, 0xc0b9ab);
    const posts = .286 * ease(t, .075, .27);
    if (posts) for (const s of sides) {
      const z = bz + s * .1735;
      for (const sign of sides) k.box(bx + sign * .2655, .02 + posts / 2, z, .014, posts, .014, steel);
      if (t >= .27) k.box(bx, .311, z, .553, .014, .014, steel);
    }

    const lift = ease(t, .02, .25), swing = ease(t, .25, .48), lower = ease(t, .48, .7);
    const turn = ease(t, .79, .92), release = ease(t, .7, .79) - (i < 2 ? ease(t, .92, 1) : 0);
    const start = -(i + 1) * halfPi, end = Math.atan2(bx, bz) - (i ? 2 * Math.PI : 0);
    const angle = start + (end - start) * swing;
    const reach = .5 + (Math.hypot(bx, bz) - .5) * swing;
    const x = Math.sin(angle) * reach, z = Math.cos(angle) * reach;
    const y = .01 * slab + .015 * (1 - lift) + .41 * (lift - lower) + .01 * lower;
    const yaw = i === 1 ? halfPi * (1 - swing) : 0;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    if (t < .25) for (const sign of sides)
      k.box(x + sign * .108 * c, .01 * slab + .0075, z - sign * .108 * s, .04, .015, .165, 0x997450, yaw);
    k.box(x, y + .064, z, .368, .128, .196, steel, yaw);
    k.box(x, y + .136, z, .393, .016, .212, silver, yaw);
    for (const side of sides) {
      const u = x + s * side * .101, v = z + c * side * .101;
      k.box(u, y + .067, v, .342, .11, .024, carbon, yaw);
      if (near) for (let j = -2; j <= 2; j++)
        k.box(u + c * j * .069, y + .067, v - s * j * .069, .013, .108, .041, 0x697b87, yaw);
      if (t > .8) for (let j = near ? -1 : 0; j <= (near ? 1 : 0); j++) {
        const h = .11 * ease(t, .8, .97);
        k.box(x + j * .121, y + .144 + h / 2, z + side * .067, .027, h, .027, 0x86543d);
      }
    }
    if ((i > 0 && t < 0) || (i < 2 && t >= 1)) continue;

    // The crane sits on four outriggers. Only the upper works turn.
    const ground = .01 * slab;
    k.box(0, ground + .064, 0, .137, .055, .445, carbon);
    k.box(0, ground + .108, .166, .137, .089, .106, yellow);
    k.box(0, ground + .12, .177, .139, .04, .091, 0x314950);
    for (const side of sides) {
      k.box(0, ground + .057, side * .122, .435, .022, .027, yellow);
      for (const sign of sides) {
        k.box(sign * .209, ground + .024, side * .122, .036, .048, .036, steel);
        k.box(sign * .07, ground + .034, side * .15, .034, .068, .087, 0x252a30);
      }
    }
    const rotation = angle + (start - halfPi - end) * turn;
    const dx = Math.sin(rotation), dz = Math.cos(rotation);
    const fold = i === 2 ? ease(p, .91, 1) : 0;
    const length = reach + (.5 - reach) * turn - .21 * fold;
    const tip = .92 - .665 * fold, tx = dx * length, tz = dz * length;
    k.box(0, ground + .119, 0, .153, .057, .192, yellow, rotation);
    k.box(-dx * .098, ground + .151, -dz * .098, .15, .064, .067, steel, rotation);
    if (near) k.box(.068 * dz, ground + .181, -.068 * dx, .062, .08, .089, 0x416679, rotation);
    k.beam(0, ground + .142, 0, tx, tip, tz, .034, steel);
    k.beam(0, ground + .142, 0, tx * .62, (ground + .142) * .38 + tip * .62, tz * .62, .057, yellow);
    k.box(tx, tip, tz, .052, .044, .051, yellow, rotation);
    const hook = y + .26 + .41 * release + .005 * turn - .49 * fold;
    k.beam(tx, tip, tz, tx, hook, tz, .007, carbon);
    k.box(tx, hook, tz, .04, .038, .034, yellow, rotation);
    const sling = yaw + (i === 0 ? halfPi * turn : 0);
    for (const side of sides) {
      const offset = side * .14 * (1 - release);
      if (!offset && side === -1) continue;
      k.beam(tx, hook, tz, tx + Math.cos(sling) * offset, hook - .116 - release * .065,
        tz - Math.sin(sling) * offset, .007, carbon);
    }
  }

  const tower = ease(p, .3, .81);
  if (tower) for (const x of [-.7, 0, .7]) {
    for (const s of sides) {
      k.beam(x + s * .071, 0, -.853, x + s * .007, .5835 * tower, -.853, .012, steel);
      if (near) for (let j = 0; j < 4; j++)
        k.beam(x + s * (.071 - .016 * j), j * .146 * tower, -.853,
          x - s * (.055 - .016 * j), (j + 1) * .146 * tower, -.853, .007, silver);
    }
    if (p >= .81) for (const h of [.36, .471]) k.box(x, h, -.853, .016, .016, .194, silver);
  }
  if (p > .92) for (const x of [-.7, 0]) for (const z of [-.938, -.768]) {
    k.beam(x, .468, z, x + .35, .423, z, .005, carbon);
    k.beam(x + .35, .423, z, x + .7, .468, z, .005, carbon);
  }
}
