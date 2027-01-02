import type { Entrance, VisitPose } from '../entrances';
import { CABIN_HEIGHT, elevatorPlan, SHAFT } from './elevator';
import type { Part } from './interiorGeometry';

const ink = 0x18272c, steel = 0xc3c6c2, blue = 0x354953, bronze = 0xbd905b;
const wood = 0x855133, white = 0xf2eee3, glow = 0xffc670;
const LIGHT = 2, STEEL = 11, PANELS = 13;
const aperture = .049, doorHeight = .117;

/** The floor and ceiling stop at the shaft. Never intersect a moving cabin
 * with a continuous slab, including on the way out of the lobby. */
export function drawSlab(p: Part, e: Entrance, y: number, h: number, tint: number, skin = 0) {
  const { width: w, depth: d } = e;
  if (!elevatorPlan(e)) return p(0, y, -d / 2, w, h, d, tint, skin);
  const a = SHAFT.halfWidth, front = SHAFT.front - e.v, back = SHAFT.back - e.v;
  p(0, y, front / 2, w, h, -front, tint, skin);
  p(0, y, (back - d) / 2, w, h, back + d, tint, skin);
  for (const sign of [-1, 1]) {
    const span = w / 2 - a;
    p(sign * (a + span / 2), y, (front + back) / 2, span, h, front - back, tint, skin);
  }
}

// Seven-segment floor display; geometry stays legible at pedestrian distance
// without per-frame canvas uploads. One-based labels match the player panel.
const digits = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
function number(p: Part, e: Entrance, floor: number, y: number, z: number, inward: boolean) {
  const text = String(floor + 1);
  const across = e.mirror * (inward ? -1 : 1);
  const unit = .00365;
  for (let i = 0; i < text.length; i++) {
    const x = (i - (text.length - 1) / 2) * 2.85;
    function segment(bit: number, u: number, v: number) {
      if (!(digits[Number(text[i])] & (1 << bit))) return;
      p(across * (x + u) * unit, y + v * unit, z, (u ? .32 : 1.67) * unit, (u ? 1.67 : .32) * unit,
        .00045, glow, LIGHT);
    }
    segment(0, 0, 2);
    segment(1, 1, 1);
    segment(2, 1, -1);
    segment(3, 0, -2);
    segment(4, -1, -1);
    segment(5, -1, 1);
    segment(6, 0, 0);
  }
}

/** Fixed surrounds and call station, shared by walking collision and drawing. */
export function drawLanding(p: Part, e: Entrance, h: number) {
  const { halfWidth: a } = SHAFT;
  const z = SHAFT.front - e.v, back = SHAFT.back - e.v;
  const accent = e.kind === 'home' ? wood : e.kind === 'office' ? blue : 0x306252;
  p(0, h / 2, back + .003, a * 2, h, .006, accent, PANELS);
  for (const sign of [-1, 1]) {
    p(sign * (a - .003), h / 2, (z + back) / 2, .006, h, z - back, accent, PANELS);
    p(sign * (a + aperture) / 2, h / 2, z + .003, a - aperture, h, .006, accent, PANELS);
    p(sign * (aperture + .002), doorHeight / 2, z + .006, .004, doorHeight, .006, bronze);
  }
  p(0, (h + doorHeight) / 2, z + .003, aperture * 2, h - doorHeight, .006, accent, PANELS);
  p(0, .13, z + .006, .052, .022, .003, ink);
  p(0, .001, z + .0065, .101, .002, .012, steel, STEEL);
  p(.071, .068, z + .007, .019, .042, .004, steel, STEEL);
  for (const sign of [-1, 1]) p(.071, .068 + sign * .008, z + .0095, .009, .009, .002, ink);
}

function leaves(p: Part, z: number, open: number, front: number, y = 0) {
  for (const sign of [-1, 1]) {
    const x = sign * aperture * (.5 + open);
    // The outer edges run behind the jambs. Without this overlap there is a
    // sight line along the track through both closed leaves at oblique angles.
    p(x + sign * .002, y + doorHeight / 2, z, aperture + .004, doorHeight, .002, steel, 15);
    p(x - sign * (aperture / 2 - .0006), y + doorHeight / 2, z + front * .0011, .0012, doorHeight, .0003, blue);
    p(x + sign * .015, y + doorHeight / 2, z + front * .0011, .0016, doorHeight, .0003, bronze);
  }
}

/** Hoistway doors only open on the matched landing. During a ride both sets
 * are shut, and the passenger and the cabin use exactly the same transform. */
export function drawLiftDoors(p: Part, e: Entrance, rider?: VisitPose) {
  const state = rider?.elevator;
  const atFloor = state && state.floor === e.floor;
  const z = SHAFT.front - e.v;
  leaves(p, z - .001, atFloor ? state.open : 0, 1);
  number(p, e, state?.floor ?? e.floor, .13, z + .008, false);
  if (state && atFloor && !state.done) {
    p(.071, .068 + (state.toFloor > state.fromFloor ? .008 : -.008), z + .0106, .006, .006, .0005, glow, LIGHT);
  }
}

export function drawCabin(p: Part, e: Entrance, rider: VisitPose) {
  const state = rider.elevator!;
  const y = rider.lift - e.threshold.lift;
  const z = SHAFT.front - e.v - .005, back = SHAFT.back - e.v + .008;
  const centre = (z + back) / 2, depth = z - back;
  const h = CABIN_HEIGHT;
  p(0, y - .0025, centre, .199, .005, depth, 0x5e676a);
  p(0, y + h, centre, .199, .005, depth, white);
  p(0, y + h - .0035, centre, .127, .003, .088, white, LIGHT);
  p(0, y + h / 2, back, .199, h, .005, wood, PANELS);
  p(0, y + .083, back + .003, .163, .067, .002, 0x96a8a9, STEEL);
  p(0, y + .049, back + .009, .184, .004, .004, bronze, STEEL);
  p(0, y + (h + doorHeight) / 2, z - .002, .196, h - doorHeight, .004, blue);
  p(0, y + .127, z - .004, .049, .019, .002, ink);
  number(p, e, state.floor, y + .127, z - .0054, true);
  for (const sign of [-1, 1]) {
    p(sign * .097, y + h / 2, centre, .004, h, depth, 0xb18a66, PANELS);
    p(sign * .089, y + .049, centre, .004, .004, depth - .023, bronze, STEEL);
    p(sign * .0725, y + doorHeight / 2, z - .004, .047, doorHeight, .002, blue);
    p(sign * .051, y + doorHeight / 2, z - .0045, .004, doorHeight, .005, bronze);
    p(sign * .091, y + .082, z - .0056, .002, .063, .001, white, LIGHT);
  }
  const panel = -.072 * e.mirror;
  p(panel, y + .071, z - .006, .03, .076, .002, ink);
  for (let i = 0; i < state.floors; i++) {
    const x = panel + e.mirror * (1 - i % 3) * .008;
    const lit = i === state.toFloor;
    p(x, y + .054 + Math.floor(i / 3) * .009, z - .0072, .006, .006, .0001, lit ? glow : steel, (lit ? 40 : 20) + i + 1);
  }
  leaves(p, z - .001, state.open, -1, y);
}
