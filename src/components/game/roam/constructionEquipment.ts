import { MathUtils } from 'three';
import type { ConstructionParts } from './constructionParts';

const { smoothstep, lerp } = MathUtils;
const yellow = 0xffb52e, ochre = 0xd78118, dark = 0x303d46, red = 0xc24630;
const sides = [-1, 1];

// The boom, stick and bucket share pivot points, including during the return
// stroke. The excavator fits along the street side of a single house lot.
export function excavator({ box, beam }: ConstructionParts, x: number, z: number, phase: number) {
  const turn = 2 * Math.PI * phase;
  const a = .84 + .36 * Math.sin(turn), b = -.99 + .45 * Math.cos(turn);
  const elbow = x + .036 + .146 * Math.cos(a), top = .079 + .146 * Math.sin(a);
  const tip = elbow + .119 * Math.cos(b), y = Math.max(.041, top + .119 * Math.sin(b));
  for (const s of sides) {
    box(x, .02, z + s * .044, .183, .04, .033, dark);
    box(x, .021, z + s * .044, .158, .019, .035, 0x737776);
  }
  box(x, .052, z, .181, .032, .119, yellow);
  box(x - .048, .08, z, .083, .034, .112, ochre);
  box(x + .014, .099, z + .03, .079, .062, .046, 0x2d515e);
  box(x + .014, .134, z + .03, .087, .01, .054, yellow);
  beam(x + .036, .079, z, elbow, top, z, .026, yellow);
  beam(x - .004, .064, z, elbow, top - .015, z, .011, dark);
  beam(elbow, top, z, tip, y, z, .019, ochre);
  box(tip - .015, y - .018, z, .049, .036, .061, dark);
  box(tip - .043, y - .031, z, .032, .009, .063, 0x565859);
}

// A complete lift runs from the roadside stack to the pouring deck. Slewing
// waits for clearance, and the empty hook retracts before the return swing.
export function towerCrane({ box, beam }: ConstructionParts, size: number, top: number, deck: number,
                           phase: number, near: boolean) {
  const s = size, x = -.385 * s, z = .065 * s;
  const h = Math.max(.67, top + .41), r = .038, length = .71 * s, tail = .151 * s;
  const swing = smoothstep(phase, .2, .47) - smoothstep(phase, .72, .88);
  const pick = .435 * s, across = .303 * s;
  const pickupAngle = -Math.atan2(across, pick);
  const yaw = lerp(pickupAngle, .11, swing);
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const u = (a: number) => x + a * c, v = (a: number) => z - a * sn;

  box(x, .028, z, .173, .056, .173, 0x88857c);
  if (!near) {
    box(x, h / 2, z, .054, h, .054, ochre);
    box(u((length - tail) / 2), h, v((length - tail) / 2), length + tail, .045, .052, yellow, yaw);
    box(u(-tail), h - .022, v(-tail), .092, .081, .086, dark, yaw);
    return;
  }
  box(x + pick, .026, z + across, .211, .052, .083, 0x97653f, pickupAngle);
  const sections = Math.min(24, Math.ceil(h / .15));
  for (const a of sides) for (const b of sides) {
    const px = x + a * r, pz = z + b * r;
    box(px, h / 2, pz, .013, h, .013, ochre);
    for (let j = 0; j < sections; j++) {
      beam(px, j * h / sections, pz, a === b ? x - a * r : px, (j + 1) * h / sections,
        a === b ? pz : z - b * r, .008, yellow);
    }
  }
  box(x, h - .033, z, .141, .033, .141, dark, yaw);
  box(u(.093), h - .047, v(.093), .09, .088, .088, 0x345768, yaw);
  box(u(.093), h - .083, v(.093), .094, .023, .09, yellow, yaw);
  box(x, h + .12, z, .024, .24, .025, yellow, yaw);
  box(x, h + .245, z, .028, .023, .028, red, yaw);
  box(u(-tail / 2), h, v(-tail / 2), tail, .038, .09, yellow, yaw);
  box(u(.5 * length), h, v(.5 * length), length, .019, .058, ochre, yaw);
  box(u(.5 * length), h + .053, v(.5 * length), length, .012, .012, yellow, yaw);
  for (let i = 0; i < 16; i++) {
    const start = length * i / 16, end = length * (i + 1) / 16;
    beam(u(start), h + (i % 2 ? .053 : 0), v(start), u(end), h + (i % 2 ? 0 : .053), v(end), .01, yellow);
  }
  for (let i = 0; i < 3; i++) {
    const at = -tail + .023 + i * .04;
    box(u(at), h - .025, v(at), .037, .106, .11, 0x62666a, yaw);
  }
  for (const anchor of [-tail + .044, .43 * length, .88 * length]) {
    beam(x, h + .232, z, u(anchor), h + (anchor > 0 ? .053 : .018), v(anchor), .007, dark);
  }
  box(u(length), h + .026, v(length), .041, .069, .067, red, yaw);

  const reach = .53 * s;
  const trolley = lerp(Math.hypot(pick, across), reach, swing);
  const tx = u(trolley), tz = v(trolley);
  // Lumber rests on spacers at pickup and on the finished slab at release.
  const clearance = h - .232;
  const landing = smoothstep(phase, .47, .58) - smoothstep(phase, .62, .75);
  const hoist = smoothstep(phase, 0, .2) - smoothstep(phase, .88, 1);
  const bottom = lerp(lerp(.052, clearance, hoist), deck, landing);
  const hook = bottom + .12;
  box(tx, h - .017, tz, .073, .027, .087, dark, yaw);
  box(tx, (h - .027 + hook) / 2, tz, .006, h - .027 - hook, .006, dark);
  box(tx, hook, tz, .032, .043, .035, yellow, yaw);
  box(tx, hook - .02, tz, .018, .021, .02, dark, yaw);
  const released = phase > .62;
  if (!released) for (const sign of sides) {
    beam(tx, hook - .019, tz, tx + .075 * sign * c, bottom + .028, tz - .075 * sign * sn, .006, dark);
  }
  // The bundle stays behind on the deck as the hook returns to the stack.
  const a = released ? .11 : yaw;
  const px = released ? x + reach * Math.cos(a) : tx;
  const pz = released ? z - reach * Math.sin(a) : tz;
  const py = (released ? deck : bottom) + .018;
  box(px, py, pz, .201, .036, .076, 0xd39452, a);
  for (const sign of sides) box(px + .075 * sign * Math.cos(a), py, pz - .075 * sign * Math.sin(a),
    .012, .04, .079, dark, a);
}
