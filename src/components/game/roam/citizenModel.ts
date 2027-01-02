import * as THREE from 'three';
import type { Pedestrian } from '../types';
import type { VisitPose } from '../entrances';
import type { PedestrianWeatherGear } from '../pedestrianWeather';
import type { Play } from './assetPacks/recreation/motion';
import { counterGestures } from './assetPacks/streets/gestures';
import type { CounterMotion } from './assetPacks/streets/motion';
import { animatePlay } from './assetPacks/recreation/animation';
import { fabric } from './weatherGear';

// One unit here is a thousandth of a tile. The same skeleton drives the
// visible citizen and the hands in first person, including the wristwatch.
export const SEATED_DROP = .016;
type Paint = number | string;
type Draw = (matrix: THREE.Matrix4, paint: Paint, round: boolean) => void;

const cream = 0xfff0cf, leather = 0x865232, sole = 0xe6dcc8, midnight = 0x202c38;
const steel = 0xcedce2, brass = 0xf3c168, teal = 0x247573;
const hairColors = [0x31201d, 0x29272b, 0x603824, 0x56352c, 0x3c2b21, 0x8e5732, 0x352a2a, 0x252326];
const sides = [-1, 1] as const;
const { sin, cos, sqrt } = Math;

// Flatten the poles of a smooth low-poly sphere slightly. With a non-uniform
// scale this makes a rounded shoe, a fingertip or a long sleeve in one batch.
export function citizenGeometry() {
  const shape = new THREE.SphereGeometry(.5, 10, 6);
  const position = shape.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    position.setY(i, y * (1.33 - 1.32 * y * y));
  }
  // Match normals at the duplicated seam vertices.
  const normal = shape.attributes.normal;
  for (let i = 0; i < normal.count; i++) {
    const y = normal.getY(i), ny = y / (1.33 - .99 * y * y);
    const k = 1 / sqrt(Math.max(.001, 1 - y * y + ny * ny));
    normal.setXYZ(i, normal.getX(i) * k, ny * k, normal.getZ(i) * k);
  }
  return shape;
}

export function citizenMaterial() {
  const material = new THREE.MeshLambertMaterial();
  // A soft fill from above the viewer keeps fingers legible under a ceiling
  // where the direct sun is occluded. Preserve skin tone and scene shadows.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float fill = max(dot(normal, vec3(-.44, .78, .44)), 0.);
      outgoingLight += diffuseColor.rgb * (.05 + .32 * fill);
      outgoingLight += vec3(.035, .026, .019) * pow(fill, 6.);
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function createCitizenModel(draw: Draw) {
  const matrix = new THREE.Matrix4(), local = new THREE.Matrix4();
  const rotation = new THREE.Quaternion(), euler = new THREE.Euler();
  const position = new THREE.Vector3(), scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();
  const normal = new THREE.Vector3(), across = new THREE.Vector3();
  const nails = new Map<string, number>();
  const blush = new THREE.Color(0xf3b5a2);
  let skin: Paint, shirt: Paint, pants: Paint, nail: Paint;

  function shape(paint: Paint, x: number, y: number, z: number, length: number, height: number,
                 width: number, tilt = 0, yaw = 0, rounded = true) {
    rotation.setFromEuler(euler.set(0, yaw, tilt, 'ZYX'));
    draw(matrix.compose(position.set(x, y, z), rotation, scale.set(length, height, width)), paint, rounded);
  }
  function box(paint: Paint, x: number, y: number, z: number, length: number, height: number,
               width: number, tilt = 0, yaw = 0) {
    shape(paint, x, y, z, length, height, width, tilt, yaw, false);
  }
  // Rotate a rounded segment between two joint centres. Overlap the end caps
  // slightly, so that bent knees, fingers and elbows never come apart.
  function link(paint: Paint, diameter: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    direction.set(bx - ax, by - ay, bz - az);
    const length = direction.length();
    rotation.setFromUnitVectors(up, direction.normalize());
    position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    draw(matrix.compose(position, rotation, scale.set(diameter, length + diameter * .76, diameter)), paint, true);
  }

  function head(p: Pedestrian, x: number, y: number, seed: number, clock: number, gear: PedestrianWeatherGear) {
    // Keep eyes at camera height. Scale features about that point so
    // glasses, ears, hats and hair never move independently of the face.
    const facePart: typeof shape = (paint,u,v,w,l,h,d,tilt,yaw,round) =>
      shape(paint,x+(u-x)*.61,y+(v-y)*.57,w*.54,l*.61,h*.57,d*.54,tilt,yaw,round);
    const hair = hairColors[seed % hairColors.length];
    const fringe = seed % 3;
    facePart(skin, x, y, 0, 17.5, 20, 17.4);
    facePart(skin, x + 2.7, y - 4.1, 0, 12.5, 11.4, 14.2);
    facePart(hair, x - 4.4, y + 1.2, 0, 12.6, 19.8, 18.4);
    facePart(hair, x - 1.3, y + 6.5, 0, 20.7, 11.6, 19.6, -.1);
    if (gear === 'winter_hat') {
      const wool = fabric(p.id);
      facePart(wool, x - 1, y + 9, 0, 24, 15, 23);
      facePart(wool, x - 1, y + 6, 0, 25, 7, 24);
      facePart(cream, x - 1, y + 16, 0, 6, 6, 6);
      facePart(wool, x - 1, y - 11, 0, 21, 7, 25);
      facePart(wool, x + 7.8, y - 18, -6, 4, 17, 7, -.16);
    } else if (gear === 'raincoat') {
      facePart(shirt, x - 5, y + 1, 0, 17, 25, 24);
      facePart(shirt, x, y + 9, 0, 25, 11, 24);
      facePart(shirt, x + 7, y + 6.5, 0, 14, 2, 20, -.1);
    } else if (p.hasHat) {
      facePart(p.hatColor, x, y + 8.6, 0, 22.5, 10.1, 21.3);
      facePart(p.hatColor, x + 9.2, y + 5.2, 0, 13.5, 1.6, 18.9, -.12);
      facePart(cream, x + 10.3, y + 8.2, 0, 1.2, 3.2, 3.2);
    } else {
      facePart(hair, x + 4.6, y + 6.8, fringe - 1, 11.2, 7.6, 15.8, -.3, fringe * .23 - .23);
      if (!fringe) facePart(hair, x - 10.3, y + 7, 0, 10, 10.5, 11);
    }
    const blink = (clock + seed * .31) % 4.8 < .11;
    for (const side of sides) {
      facePart(skin, x - .3, y - 1, 8.7 * side, 3.7, 5.5, 2.7);
      facePart(hair, x - .3, y + 3.4, 8 * side, 6, 7.7, 3.2, -.25);
      facePart(hair, x + 7.9, y + 2.2, 3.6 * side, 1.6, .84, 3.4);
      facePart(0x251e21, x + 8.3, y, 3.7 * side, 1.8, blink ? .5 : 2.35, 1.8);
      if (!blink) facePart(cream, x + 9.1, y + .5, 3.7 * side, .5, .57, .55);
    }
    facePart(skin, x + 9, y - 1.8, 0, 3, 3.2, 2.7);
    facePart(0x843d35, x + 8.8, y - 4.7, 0, .9, .8, 3.6);
  }

  function leg(side: number, hip: number, phase: number, walking: boolean, seated: boolean, stride: number) {
    const z = side * 4.96;
    const swing = walking ? Math.max(0, side * cos(phase)) : 0;
    const ankle = seated ? 18 : walking ? side * stride * sin(phase) : side * 1.4;
    const raise = swing * swing * 6;
    const dy = hip - (5 + raise);
    // Two equal segments put the knee ahead of the straight hip–ankle line.
    const d = Math.hypot(ankle, dy);
    const bend = walking ? sqrt(Math.max(0, 19.75 ** 2 - .25 * d * d)) / d : .04;
    const knee = seated ? 18 : ankle * .5 + dy * bend;
    const kneeY = seated ? 24 : hip - dy * .5 + ankle * bend;
    link(pants, 8.2, 0, hip, z, knee, kneeY, z);
    link(pants, 6.4, knee, kneeY, z, ankle, 6 + raise, z);
    const pitch = -.22 * swing;
    shape(midnight, ankle + 2.6, 4.15 + raise, z, 14.1, 6.9, 6, pitch);
    shape(sole, ankle + 2.8, 1.4 + raise, z, 14.6, 2.4, 6.3, pitch);
  }

  function bag(x: number, y: number, z: number) {
    box(0xc39560, x, y - 18, z, 18, 19, 10);
    box(0xe4c692, x, y - 9, z, 18.8, 2.2, 10.6);
    for (const side of sides) link(leather, 1.2, x + side * 5.4, y - 9, z, x, y, z);
    shape(teal, x, y - 17, z - 5, 7, 7.2, .8);
  }

  function arm(side: number, shoulderX: number, shoulderY: number, x: number, y: number, z: number,
               hidden: boolean, seated: boolean) {
    const sx = shoulderX, sy = shoulderY, sz = 9.6 * side;
    const dx = x - sx, dy = y - sy, d = Math.hypot(dx, dy);
    // Bend backwards and down from the shoulder to the wrist. The forearm
    // stays above the edge of a desk when reaching across a keyboard.
    const reach = dx < 15 && dy < -20 ? 16.3 : 19.4;
    const bend = sqrt(Math.max(0, reach ** 2 - .25 * d * d)) / Math.max(d, 1);
    const ex = sx + dx * .5 + dy * bend;
    const ey = Math.max(seated && x < 21 ? 33 : 41, sy + dy * .5 - dx * bend);
    const ez = side * 12.2;
    if (!hidden) {
      link(shirt, 6.3, sx, sy, sz, ex, ey, ez);
      shape(shirt, sx, sy, sz, 6.8, 7.5, 6.8);
    }
    // The cuff, strap and dial travel on one rigid frame attached to the
    // forearm, so the watch cannot float loose when the palm turns upwards.
    direction.set(x - ex, y - ey, z - ez);
    const length = direction.length();
    direction.normalize();
    normal.set(-direction.y, direction.x, 0).normalize();
    across.crossVectors(direction, normal);
    local.makeBasis(direction, normal, across).setPosition(x, y, z);
    const sleeve = side > 0 ? 2.6 : 6.1;
    function band(color: Paint, a: number, b: number, c: number, l: number, h: number, w: number) {
      matrix.makeScale(l, h, w).setPosition(a, b, c).premultiply(local);
      draw(matrix, color, true);
    }
    band(skin, -length * .5, 0, 0, length + 3.2, 4.7, 4.7);
    band(shirt, -(length + sleeve) / 2, 0, 0, length - sleeve + 5.2, 6.5, 6.5);
    band(cream, -sleeve + .5, 0, 0, 1.9, 6.24, 6.24);
    band(shirt, -sleeve - .85, 0, 0, 2.7, 6.66, 6.66);
    if (side < 0 && length > 9) {
      band(midnight, -2.95, 0, 0, 2.6, 5.32, 5.32);
      band(brass, -2.95, 2.5, 0, 2.6, .83, 2.6);
      band(midnight, -2.95, 2.87, 0, 2.12, .46, 2.12);
      band(cream, -2.69, 3.1, 0, .68, .14, .12);
      band(cream, -3, 3.1, -.36, .12, .14, .93);
    }
  }

  // A pair of separately tilted leaves with a raised spine, page edges, a
  // chapter heading and short lines of print. All pieces share the prop batch.
  function book(y: number, t: number) {
    const angle = -.46 + .035 * sin(t * 1.5);
    for (const side of sides) {
      local.makeRotationZ(angle).multiply(matrix.makeRotationY(-side * .18)).setPosition(34, y, 0);
      function page(paint: number, x: number, h: number, z: number, l: number, a: number, w: number) {
        matrix.makeScale(l, a, w).setPosition(x, h, z * side).premultiply(local);
        draw(matrix, paint, false);
      }
      page(0x794638, 1.3, 0, 7.35, 1.5, 21, 14.6);
      page(cream, 0, 0, 7.2, 1.7, 20.1, 13.8);
      page(side > 0 ? teal : 0x985938, -.92, 7.3, 6.6, .17, .9, 8.5);
      for (let i = 0; i < 10; i++) {
        const w = i % 4 === 3 ? 6.3 : 10 - (i * 3 % 5) * .33;
        page(0x736659, -.92, 5 - i * 1.39, 7.1 + (w - 10) * .5 * side, .14, .3, w);
      }
    }
    shape(0x784c38, 34, y, 0, 2.8, 21.3, 1.2, angle);
  }

  function keyboard(side: number, t: number) {
    const x = 18.7 + .85 * sin(3.1 * t + side), z = side * (5.3 + .8 * cos(2 * t + side));
    shape(skin, x, 43.1, z, 9, 4.7, 8.6, -.06);
    for (let finger = 0; finger < 4; finger++) {
      const dz = side * (finger - 1.5) * 2.08;
      const tap = Math.max(0, sin(t * 12 + finger * 2 + side * 1.4)) ** 4;
      const end = x + 9.2 - (finger - 1.2) ** 2 * .7;
      const knuckle = 43.9 - tap;
      link(skin, 2.12, x + 2, 43.4, z + dz, x + 6, knuckle, z + dz);
      link(skin, 1.9, x + 6, knuckle, z + dz, end, 42 - 1.9 * tap, z + dz * 1.13);
      shape(nail, end - .4, 42.9 - 1.9 * tap, z + dz * 1.13, 1.46, .42, 1.04, -.77);
    }
    link(skin, 2.6, x - 1, 43.2, z - 3 * side, x + 4, 41.4, z - 6.4 * side);
  }

  function grasp(side: number, x: number, y: number, z: number, reading = false) {
    // Keep the grip centre fixed relative to bars, cutlery and rackets.
    // Four finger widths add up to about 9 cm across the knuckles.
    shape(skin, x, y, z, 4.84, 5.36, 3.86, -.36);
    for (let i = 0; i < 4; i++) {
      const h = y + 1.88 - i * 1.12;
      link(skin, 1.17, x + .64, h, z + side * .45, x + 3, h + .27, z - side * 1.53);
      link(skin, 1.1, x + 3, h + .27, z - side * 1.53, x + 2.56, h, z - side * 2.82);
    }
    const tip = y + (reading ? 3.39 : 2.11);
    link(skin, 1.92, x - 1.15, y, z - side * .64, x - 1, y + 1.66, z - side * 1.92);
    link(skin, 1.59, x - 1, y + 1.66, z - side * 1.92, x - .38, tip, z - side * 3.26);
    shape(nail, x - 1.09, tip - .08, z - side * 3.16, .29, 1.11, .86, -.22, side * .14);
  }

  function gestures(visit: VisitPose, t: number, shoulderX: number, shoulderY: number, hidden: boolean) {
    const { activity, seated } = visit;
    const reading = activity === 'read' || activity === 'study' ||
      (activity === 'browse' && visit.entrance.variant === 'bookshop');
    const lift = .5 - .5 * cos(t * 2.2);
    const pageY = (seated ? 54 : 69) + sin(t * 1.43) * .68;
    if (reading) book(pageY, t);
    for (const side of sides) {
      let x = 16, y = seated ? 32 : 41, z = 17 * side;
      if (activity === 'dine' && side < 0) { x = 20; y = 46; z = -13; }
      if (activity === 'work' && visit.entrance.bay) {
        // Standing inventory check. Hold a scanner and tap its display.
        x = side < 0 ? 25 : 20 + lift * 4;
        y = 55 + lift * 2;
        z = side < 0 ? -9 : 6;
        if (side < 0) {
          box(midnight, 26, y + 3, 0, 3, 17, 15, -.4);
          box(0x64bec2, 24.5, y + 3.8, 0, .8, 12, 12, -.4);
          box(cream, 23.3, y + 7, 0, .6, 1, 8, -.4);
        }
      } else if (activity === 'work') {
        keyboard(side, t);
        arm(side, shoulderX, shoulderY, 15.7 + .85 * sin(t * 3.1 + side), 43, side * 5.3, hidden, seated);
        continue;
      } else if (activity === 'dine' && side === 1) {
        // Raise the spoon before pulling it towards the mouth. The wrist
        // remains outside the plate rim and the bite disappears at the lips.
        const bite = THREE.MathUtils.smoothstep(lift, .08, .93);
        x = 23 - 7 * bite;
        y = 45 + 15.1 * Math.sqrt(bite);
        z = 12.5 - bite * 2.2;
        const tip = 29 - 15.5 * bite;
        link(steel, 1.45, x + 1, y + 1.8, z + 4, tip, y - 2 + 2.55 * bite, 1);
        shape(steel, tip, y - 2 + 2.5 * bite, 1, 5.5, 1.55, 6.6);
        const loaded = lift < .035 || (lift < .86 && sin(t * 2.2) > 0);
        if (loaded) shape(0xf7ba60, tip, y - .3 + 2.5 * bite, 1, 4.35, 3.05, 4.6);
      } else if (reading) {
        x = 29;
        y = pageY - 5.1;
        z = side * 15.6;
      } else if (activity === 'browse' && side === 1) {
        x = 19 + 8 * lift;
        y = 58 + 14 * lift;
        z = 11;
        shape(teal, x + 3, y + 1, z - 5, 8.6, 16, 8.6);
        shape(cream, x + 3, y + 1, z - 5, 9.2, 8.9, 9.2);
        shape(brass, x + 3, y + 9.3, z - 5, 6.6, 2.5, 6.6);
      } else if (activity === 'checkout' || activity === 'queue') {
        if (side === 1) {
          x = activity === 'queue' ? 26 : 17 + 5.5 * lift;
          y = activity === 'queue' ? 61 + 2.8 * lift : 55 + 1.7 * lift;
          z = 12;
          box(teal, x + 1.4, y + 3, z - 8, .8, 8.7, 14.6, -.48);
          box(brass, x + 1.1, y + 3.4, z - 12, .43, 1.85, 2.35, -.48);
          box(cream, x, y + 1.4, z - 9, .45, .49, 8.3, -.48);
        } else {
          x = 8 + lift * 1.5;
          z = -21;
          bag(x + 2, y, z);
        }
      } else if (activity === 'rest' && side === 1) {
        y += lift * 6;
        box(midnight, x + 3, y + 3, z - 3, 16, 3.5, 6, .18);
        shape(0xc45642, x + 8, y + 5.8, z - 3, 2, 1, 2);
      }
      arm(side, shoulderX, shoulderY, x - 2, y - 2, z, hidden, seated);
      grasp(side, x, y, z, reading);
    }
  }

  const playMotion = animatePlay(shape, link);
  const counterMotion = counterGestures(shape);
  return function citizen(p: Pedestrian, visit: VisitPose | undefined, hidden: boolean, walking: boolean,
                          gear: PedestrianWeatherGear = 'none', play?: Play, stall?: CounterMotion) {
    skin = p.skinColor;
    if (!nails.has(skin)) nails.set(skin, new THREE.Color(skin).lerp(blush, .21).getHex());
    nail = nails.get(skin)!;
    shirt = gear === 'raincoat' ? fabric(p.id) : p.shirtColor;
    pants = p.pantsColor;
    const seed = p.journey?.journeyId ?? p.id;
    const seated = play?.seated ?? !!visit?.seated;
    const active = visit?.inside && !walking && visit.activity !== 'enter' && visit.activity !== 'exit';
    const clock = play ? play.clock : p.state === 'inside_building' ? p.activityProgress * p.activityDuration : p.age;
    const phase = stall?.moving && p.state === 'inside_building' ? p.activityAnimTimer * 2 : play ? clock * 9 : p.state === 'inside_building' ? clock * 8 : p.walkOffset;
    const step = walking ? sin(phase) : 0;
    const stride = visit?.inside ? 10 : p.activity === 'jogging' ? 17 : 14;
    const bob = seated ? -SEATED_DROP * 1000 : walking ? 1 - step * step * 2.25 : .33 * sin(clock * 2);
    const hip = 42 + bob;
    const shoulderY = 70 + bob;
    const lean = seated ? 3.2 + sin(clock * 2) * .46 : walking ? 1.65 : .7;
    const shopping = p.hasBag && p.returningHome && p.journey?.purpose === 'shop';
    if (play?.action === 'swim') {
      if (!hidden) head(p, 0, 9.5 + sin(clock * 4.2), seed, clock, 'none');
      playMotion(play, () => {}, skin, shirt, hidden);
      return;
    }
    if (!hidden) {
      shape(pants, 0, hip, 0, 12.7, 10.1, 18.5);
      shape(shirt, lean * .5, 55 + bob, 0, 12.5, 31, 19.2, -lean * .033);
      shape(shirt, lean, 66 + bob, 0, 13.8, 15.4, 20.2);
      shape(skin, lean, 74 + bob, 0, 6.6, 9.8, 6.6);
      shape(cream, lean, 72.9 + bob, 0, 10.1, 2.6, 12);
      shape(shirt, lean, 71.7 + bob, 0, 12.8, 3.8, 16.8);
      for (let i = 0; i < 3; i++) shape(cream, lean + 6.6 - .23 * i, 63 + bob - 4.2 * i, 0, .93, .8, .8);
      head(p, lean + .7, 82 + bob, seed, clock, gear);
      if (p.hasBag && !stall && !seated && !shopping) {
        shape(leather, -10.6, 53 + bob, 0, 11.6, 26, 20.8);
        shape(0xb1794a, -15.1, 49 + bob, 0, 5, 10.1, 15.3);
        shape(brass, -17.9, 51.3 + bob, 0, 1.3, 2.3, 3.9);
        for (const side of sides) link(leather, 3.2, -11, 61 + bob, side * 6, 4, 67 + bob, side * 9.2);
      }
      for (const side of sides) {
        if (play?.action === 'slide') {
          const z = side * 6;
          link(pants, 10.4, 0, hip, z, 17, 25, z);
          link(pants, 9, 17, 25, z, 33, 23, z);
          shape(midnight, 35, 25, z, 8, 15, 9);
        } else if (play?.action === 'kick' && side === 1) {
          const f = THREE.MathUtils.clamp((play.cycle - .09) / .23, 0, 1);
          leg(side, hip, Math.PI * (2 * f - .86), true, false, 19);
        } else leg(side, hip, phase, walking, seated, stride);
      }
    }
    if (stall && counterMotion(p, stall, (side, x, y, z) => {
      arm(side, lean, shoulderY, x - 2, y - 2, z, hidden, false);
      grasp(side, x, y, z);
    }, hidden, step)) return;
    if (play && playMotion(play, (side, x, y, z) => {
      arm(side, lean, shoulderY, x - 2, y - 2, z, hidden, seated);
      grasp(side, x, y, z);
    }, skin, shirt, hidden)) return;
    if (active) {
      gestures(visit, clock, lean, shoulderY, hidden);
      return;
    }
    for (const side of sides) {
      if (side === 1 && (gear === 'umbrella' || gear === 'parasol')) {
        arm(side, lean, shoulderY, 12, 57, 15, hidden, false);
        grasp(side, 13, 58, 15);
        continue;
      }
      const swing = -step * side;
      const push = visit && visit.entrance.door !== 'slide' && side === 1 ? visit.open : 0;
      const x = THREE.MathUtils.lerp(3 + swing * 11, 33, push);
      const y = THREE.MathUtils.lerp(34 + bob + 4 * swing * swing, 65, push);
      const z = side * (shopping ? 20 : 13.15);
      arm(side, lean, shoulderY, x, y + 2, z, hidden, false);
      shape(skin, x + .4, y, z, 4.1, 8.3, 3.8, swing * .38);
      shape(skin, x + 2, y + .6, z - side * 2, 2.48, 4.3, 1.89, .35);
      if (push > .05) {
        for (let i = 0; i < 4; i++) {
          const offset = (i - 1.5) * 1.65;
          link(skin, 1.62, x + 1, y + 1, z + offset * .73,
            x + 1 + push * 2, y + 2 + push * (6 - .38 * i), z + offset);
        }
      }
      if (shopping && side < 0) bag(x, y, z);
    }
  };
}
