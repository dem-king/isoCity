import { siteTile } from '@/games/isocity/freeBuildings';
import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { constructionIncrement } from '@/lib/simulation';
import { resolveRealismConfig } from '@/games/isocity/config/realism';
import { speedMultiplierFor } from '../speedMultiplier';
import { isPitch } from '@/games/isocity/types/sports';
import { getParkingSpec } from '@/games/isocity/types/parking';
import { getGroundMaterial } from '../groundMaterials';
import { exteriorVariant } from '../entrances';
import { modelFor } from './modelRegistry';
import { silhouette } from './modelSilhouette';
import { constructionParts, type ConstructionParts } from './constructionParts';
import { excavator, towerCrane } from './constructionEquipment';
import { drawSubstation } from './substationConstruction';

const { smoothstep, clamp } = THREE.MathUtils;
const sides = [-1, 1], spans = [-.46, 0, .46], corners = [-.46, .46];
const steel = 0x526372, concrete = 0xb9b4a7, timber = 0xb4814f, orange = 0xe87525;

// GameContext restarts the tick interval after a speed change. Spread the
// remaining work over that new interval without rewinding the current lift.
export function createConstructionClock() {
  const tickSeconds = resolveRealismConfig().speedIntervalMs[1] / 1000;
  let previousTick = -1, previousSpeed = 0, remaining = 1;
  return {
    step: 0, time: 0,
    advance(tick: number, speed: number, dt: number, reduced: boolean) {
      if (tick !== previousTick) {
        this.step = 0;
        remaining = 1;
        previousTick = tick;
      }
      if (speed !== previousSpeed) {
        remaining = 1 - this.step;
        previousSpeed = speed;
      }
      if (!speed || reduced) return;
      const seconds = dt * speedMultiplierFor(speed);
      this.time += seconds;
      this.step = Math.min(1, this.step + remaining * seconds / tickSeconds);
    },
  };
}

// Measure the selected variant once, never the crane, trees or antennae.
// Work on a copy so a future door or shop cannot open during construction.
export function constructionSite(tile: Tile, x: number, z: number, base: number, yaw: number,
                                 width: number, depth: number, seed: number) {
  const { x: gx, y: gz, building } = tile;
  const planned = { ...building, constructionProgress: 100 }, type = planned.type;
  const design = modelFor(planned, gx, gz), variant = exteriorVariant(planned, gx, gz);
  const ground = getGroundMaterial(type), parking = getParkingSpec(type);
  const substation = design?.id === 'services:5:0';
  const green = ground === 'grass' || ground === 'soil' || isPitch(type) ||
    design?.id.includes(':farm') || /^(park$|park_large|playground|pond_|community_garden|campground)/.test(type);
  const flat = green || (parking && parking.kind !== 'garage') ||
    /^(airport|military_airport|subway_station|pier_large|marina_docks_small)$/.test(type);
  const house = variant === 'cottage' || type === 'house_medium' || type === 'slate_cottage';
  const permanent = type === 'construction_site' && (building.constructionProgress ?? 100) >= 100;
  const size = Math.min(width, depth, 3);
  const parts = design && !flat && !substation ? silhouette(design) : [];
  const wall = parts.find(p => p.shape === 'wall');
  let height = 0;
  for (const part of parts) {
    if (part.shape === 'wall' || (part.shape === 'box' && part.w > .24 && part.d > .22)) {
      height = Math.max(height, part.y + part.h);
    }
  }
  if (type === 'construction_site') height = .56;
  else if (house) height = variant === 'cottage' ? .175 : .333;
  else if (variant === 'tower') height = 2.26;
  else if (variant === 'villa') height = .7;
  else if (type === 'apartment_high' && height < 1) height = 1.7;
  else if (height < .15) height = size === 1 ? .26 : .52;
  height = clamp(height, .17, 7);
  const floors = clamp(Math.round(height / .178), 1, 32);
  const w = house ? .56 : clamp(wall?.w ?? .59 * size, .48 * size, .61 * size);
  const d = house ? .5 : clamp(wall?.d ?? .54 * size, .43 * size, .56 * size);
  const glass = variant === 'tower' || wall?.skin === 'curtain' || type.startsWith('office_');
  return { gx, gz, x, z, base, yaw, width, depth, seed, type, mirror: planned.flipped ? -1 : 1,
    size, substation, flat, green, house, permanent, w, d, height, floors,
    paint: house ? 0xecd2ab : glass ? 0x6091ab : wall?.color ?? 0xb37958,
    near: false, progress: -1, phase: 0, distance: Infinity, firstStep: 0 };
}
export type ConstructionSite = ReturnType<typeof constructionSite>;

// Leave a real access gate and keep the stacks inside the hoarding.
function yard({ box }: ConstructionParts, { width, depth, near, seed }: ConstructionSite, p: number) {
  const x = width / 2 - .028, z = depth / 2 - .028, gate = Math.min(.18, x / 3);
  const hoarding = seed < .46 ? 0x406d80 : 0x38766f;
  box(0, -.006, 0, width - .038, .012, depth - .038, 0xa78a68);
  if (p > .96) return;
  box(0, .046, -z, 2 * x, .092, .013, hoarding);
  for (const sign of sides) {
    box(sign * x, .046, 0, .013, .092, z * 2, hoarding);
    box(sign * (x + gate) / 2, .046, z, x - gate, .092, .013, hoarding);
    if (!near) continue;
    box(sign * (x + gate) / 2, .09, z, x - gate, .009, .017, 0xc3cbc7);
    box(sign * x, .09, 0, .017, .009, z * 2, 0xc3cbc7);
    for (const end of sides) box(sign * x, .052, end * z, .022, .104, .022, steel);
    for (let i = 0; i < 5; i++) box(sign * gate, .012 + .024 * i, z, .025, .024, .023, i % 2 ? 0x333d40 : 0xffc235);
    box(.047 * sign, .001, z - .133, .024, .002, .276, 0x846d56);
  }
  if (near) {
    box(-gate - .098, .066, z + .009, .136, .068, .006, 0xf0f0dd);
    box(-gate - .098, .079, z + .013, .113, .018, .003, 0xd46739);
    box(-gate - .098, .048, z + .013, .091, .009, .003, steel);
  }
}

function builder({ box, beam }: ConstructionParts, x: number, y: number, z: number, t: number) {
  const reach = Math.sin(t) * .009;
  for (const side of sides) {
    box(x + side * .007, y + .021, z + side * .004, .011, .042, .014, 0x304355);
    beam(x + side * .014, y + .062, z, x + side * .015, y + .048 + side * reach, z - .023, .009, orange);
  }
  box(x, y + .055, z, .029, .034, .022, orange);
  box(x, y + .052, z, .03, .007, .023, 0xffefad);
  box(x, y + .079, z, .019, .019, .019, 0xb17b53);
  box(x, y + .091, z - .002, .026, .012, .028, 0xffca34);
}

function groundwork(k: ConstructionParts, site: ConstructionSite, p: number) {
  const { width, depth, near, green } = site;
  const w = width - .18, d = depth - .32;
  const paved = smoothstep(p, .07, .93) * w;
  k.box((paved - w) / 2, .005, -.055, paved, .01, d, green ? 0x859d55 : 0x797e80);
  if (near) {
    for (let i = 1; i < 8; i++) {
      if (paved > w * i / 8) k.box(w * (i / 8 - .5), .011, -.055, .016, .003, d, green ? 0x778b47 : concrete);
    }
    excavator(k, clamp(paved - w / 2, -.34 * width, width / 2 - .33), depth * .21, 3 * p);
  }
}

function waterTower(k: ConstructionParts, p: number, near: boolean) {
  const top = .65 * smoothstep(p, .08, .55);
  k.box(0, .012, 0, .54, .024, .54, concrete);
  for (const x of sides) for (const z of sides) {
    k.box(x * .16, top / 2, z * .16, .025, top, .025, steel);
    if (near && top) for (let j = 0; j < 3; j++) {
      k.beam(x * .16, top * j / 3, z * .16, (x === z ? -x : x) * .16, top * (j + 1) / 3,
        (x === z ? z : -z) * .16, .012, steel);
    }
  }
  if (p < .55) return;
  k.box(0, top, 0, .53, .028, .53, steel);
  const tank = .34 * smoothstep(p, .57, .93);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    k.box(.217 * Math.sin(a), top + .014 + tank / 2, .217 * Math.cos(a), .118, tank, .017, timber, a);
  }
}

// Each finished deck keeps its original elevation. Columns lead the formwork,
// the pour moves across it, and infill follows behind the active storey.
function structure(k: ConstructionParts, site: ConstructionSite, p: number) {
  const { box, beam } = k;
  const { size, w, d, height, floors, near, paint, house, permanent, phase } = site;
  const crane = !house && (size > 1 || floors >= 3);
  const rise = height / floors, slab = .017, base = .026;
  const cycles = Math.min(floors, Math.ceil(size * 1.5));
  const lifts = clamp((p - .145) / .785, 0, .99999) * cycles;
  const cycle = Math.floor(lifts), swing = permanent ? phase : lifts - cycle;
  // Pause the structure while landing the bundle on a complete slab.
  const floorAt = (i: number) => clamp(Math.round(floors * (i + .5) / (cycles - .5)), 0, floors);
  const end = floorAt(cycle), nextEnd = floorAt(cycle + 1);
  const segment = swing < .72 ? cycle : cycle + 1;
  const fraction = clamp((lifts - Math.max(0, segment - .28)) / (segment ? .75 : .47), 0, 1);
  let stage = THREE.MathUtils.lerp(floorAt(segment - 1), floorAt(segment), fraction);
  if (!crane) stage = floors * clamp((p - .14) / .56, 0, 1);
  if (permanent) stage = floors;
  const done = Math.floor(stage), next = stage - done;
  const deck = base + done * rise;
  const column = smoothstep(next, 0, .57) * (rise - slab);
  const top = deck + column;
  const finish = floors === 1 && !crane ? .7 : .35;
  const fill = permanent ? 1 : Math.min(done, floors * smoothstep(p, finish, .955));
  const pour = smoothstep(p, .012, .144);
  box(0, .004, 0, w + .047, .008, d + .047, 0x745941);
  box((pour - 1) * w / 2, .017, 0, w * pour, .018, d, concrete);
  if (near && pour < 1) for (let j = -2; j <= 2; j++) {
    box(w * j * .21, .011, 0, .008, .005, d, steel);
    box(0, .011, d * j * .21, w, .005, .008, steel);
  }

  const xs = near ? spans : corners;
  for (const a of xs) for (const b of sides) {
    const x = w * a, z = d * b * .45;
    box(x, (base + top) / 2, z, .026, top - base, .026, house ? timber : 0x949795);
    if (near && !house && stage < floors && p > .145) box(x, top + .021, z, .008, .044, .008, steel);
  }
  if (floors > 2) box(-w * .22, (base + top) / 2, -d * .12, w * .23, top - base, d * .33, 0x948e83);
  for (let i = 0; i <= done && i < floors; i++) {
    const y = base + rise * i;
    const poured = i < done ? 1 : smoothstep(next, .58, 1);
    if (poured > 0) {
      box(w * (poured - 1) / 2, y + rise - slab / 2, 0, w * poured, slab, d, concrete);
      if (near && poured < 1) for (const side of sides) box(0, y + rise - .024, side * d * .45, w, .016, .024, timber);
    }
    if (i < fill) {
      const span = w * .99 * smoothstep(fill - i, 0, 1);
      const x = (span - w * .99) / 2;
      box(x, y + (rise - slab) / 2, 0, span, rise - slab, d * .993, paint);
      if (near && house) {
        for (const a of sides) if (span > (.5 + .31 * a) * w) {
          box(a * .31 * w, y + .091, .5 * d, .107, .087, .016, 0xe7e2d5);
          box(a * .31 * w, y + .091, .5 * d + .004, .089, .071, .012, 0x3b5762);
        }
        if (!i && span > .56 * w) box(0, y + .064, .5 * d, .087, .128, .02, 0x805038);
      } else if (near) {
        box(x, y + rise * .55, 0, span * 1.003, rise * .48, d, 0x3f657a);
        for (const a of [-.35, -.15, .15, .35]) if (span > (a + .5) * w) {
          box(a * w, y + rise * .55, 0, .014, rise * .52, d + .006, paint);
        }
      }
    }
  }
  // A braced access scaffold on the flank opposite the crane. Planks follow
  // completed floors, with the working platforms screened by green netting.
  if (near && top > .105 && p < .93) {
    const x = w / 2 + .046, bottom = Math.max(0, done - 3);
    const y = bottom ? base + bottom * rise : 0;
    const h = top + .065;
    for (const side of sides) {
      box(x + .032, (h + y) / 2, side * d * .408, .009, h - y, .009, steel);
      if (bottom) beam(x + .035, y, side * d * .408, x - .079, y - rise, side * d * .408, .015, steel);
      box(x - .032, (h + y) / 2, side * d * .408, .009, h - y, .009, steel);
    }
    for (let i = bottom; i <= done; i++) {
      const level = base + rise * i, high = Math.min(h, level + rise);
      box(x, level, 0, .089, .012, d * .86, timber);
      box(x + .032, level + .054, 0, .008, .008, d * .825, steel);
      if (i < done && !house) box(x + .028, level + rise * .42, 0, .006, rise * .78, d * .82, 0x288879);
      for (const side of sides) beam(x + .034, level, side * d * .41, x + .034, high, 0, .007, 0xd2cabc);
    }
  }
  if (near && done && !house && p < .91) {
    for (const side of sides) {
      const z = side * d * .5;
      box(0, deck + .012, z, w, .024, .012, orange);
      box(0, deck + .064, z, w, .007, .008, 0xffb33e);
      for (const a of [-.49, 0, .49]) box(w * a, deck + .034, z, .009, .068, .009, steel);
    }
    builder(k, -.12 * w, deck, .31 * d, (permanent ? phase * Math.PI * 32 : p * 105));
    for (const side of sides) {
      box(-.27 * w, deck + .012, side * .25 * d, .186, .024, .061, timber);
      box(-.27 * w, deck + .029, side * .25 * d, .173, .01, .052, 0xe6b880);
    }
  }
  if (house && p >= .7) {
    for (let i = 0; i < 5; i++) {
      const z = d * (.48 - i * .24);
      const pitch = .165 * smoothstep(p, .7 + i * .036, .76 + i * .036);
      if (pitch) for (const side of sides) beam(w * .51 * side, deck, z, 0, deck + pitch, z, .017, timber);
    }
    if (p > .9) {
      box(0, deck + .165, 0, .021, .021, d * 1.09, timber);
      const cover = d * 1.08 * smoothstep(p, .9, .995);
      const dx = w * .535;
      for (const sign of sides) box(sign * dx / 2, deck + .098, (cover - d * 1.08) / 2,
        Math.hypot(dx, .17), .018, cover, 0x984d35, 0, -sign * Math.atan2(.17, dx));
    }
  }
  if (crane && p >= .1 && p < .94) {
    // The mast stays in place through a lift. Jack it up for the next group
    // of floors once the hook is empty, while the jib returns to storage.
    const mast = permanent ? height : rise * (end + (nextEnd - end) * smoothstep(swing, .74, .94));
    towerCrane(k, size, mast, base + (permanent ? floors : end) * rise, swing, near);
  } else if (near && p < .24) {
    excavator(k, -.15, size * .37, p * 5);
  }
}

function draw(k: ConstructionParts, site: ConstructionSite) {
  const { progress: p, near, size } = site;
  yard(k, site, p);
  if (site.substation) drawSubstation(k, p, near);
  else if (site.flat) groundwork(k, site, p);
  else if (site.type === 'water_tower') waterTower(k, p, near);
  else structure(k, site, p);

  if (near && p < .935) {
    const z = .407 * size;
    for (let j = 0; j < 3; j++) {
      k.box(.29 * size, .012 + j * .019, z, .17, .017, .077, j === 1 ? 0x915338 : 0xbd7450);
    }
    for (const sign of sides) k.box(.29 * size + sign * .051, .031, z, .009, .063, .082, steel);
    builder(k, -.313 * size, 0, z, p * 144 + site.seed);
  }
}

export function createConstructionBatch(sites: ConstructionSite[]) {
  const buffer = constructionParts(64 * sites.length + 256);
  const { mesh } = buffer;
  const nearby: ConstructionSite[] = [];
  const sphere = new THREE.Sphere();
  // Include future storeys in the culling and picking bounds, even at 0%.
  const bounds = new THREE.Box3(), point = new THREE.Vector3();
  for (const site of sites) {
    const r = Math.hypot(site.width, site.depth) / 2;
    bounds.expandByPoint(point.set(site.x - r, site.base, site.z - r));
    bounds.expandByPoint(point.set(site.x + r, site.base + site.height + 1.2, site.z + r));
  }
  mesh.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());

  function update(current: Tile[][], step: number, time: number,
                  camera?: THREE.Camera, mobile = false, frustum?: THREE.Frustum) {
    // Limit expensive trusses and rigging to nearby projects. A distant site
    // keeps its last pose between ticks, including when zooming out on pause.
    const limit = mobile ? 6 : 16;
    nearby.length = 0;
    for (const site of sites) {
      const h = site.height * .5;
      sphere.center.set(site.x, site.base + h, site.z);
      sphere.radius = Math.hypot(site.width, site.depth) / 2 + h + .55;
      const distance = camera ? sphere.center.distanceTo(camera.position) : 0;
      site.distance = frustum && !frustum.intersectsSphere(sphere) ? Infinity : distance;
      if (site.distance < (mobile ? 9 : 16) + site.size) nearby.push(site);
    }
    if (nearby.length > limit) nearby.sort((a, b) => a.distance - b.distance);
    const cutoff = nearby.length > limit ? nearby[limit - 1].distance : Infinity;
    let changed = false;
    for (const site of sites) {
      const tile = siteTile(current, site.gx, site.gz);
      if (!tile) continue;
      const { constructionProgress = 100, type } = tile.building;
      // A streamed replacement may still be queued. Its current batch is
      // owned by the previous block until both are removed together.
      if (type !== site.type) continue;
      const near = site.distance < (mobile ? 9 : 16) + site.size && site.distance <= cutoff;
      const moving = site.distance < (mobile ? 16 : 29) + site.size;
      // Placement can happen late in a tick, or while paused. Always start
      // at the actual foundation and use only the remaining time on step 1.
      if (site.progress < 0 && !constructionProgress) site.firstStep = step;
      if (constructionProgress || step < site.firstStep) site.firstStep = 0;
      const fraction = (step - site.firstStep) / Math.max(1 - site.firstStep, .001);
      const increment = fraction && !site.permanent ? constructionIncrement(tile, current) * fraction : 0;
      const progress = site.permanent ? .56 : clamp((constructionProgress + increment) / 100, 0, 1);
      const phase = site.permanent && moving ? (time / 6 + site.seed) % 1 : site.phase;
      if (near === site.near && phase === site.phase) {
        if (progress === site.progress) continue;
        if (!moving && site.progress >= constructionProgress / 100 && site.progress < progress) continue;
      }
      site.progress = progress;
      site.phase = phase;
      site.near = near;
      changed = true;
    }
    if (!changed) return false;
    mesh.count = 0;
    for (const site of sites) {
      buffer.origin(site.x, site.base + .014, site.z, site.yaw, site.mirror);
      draw(buffer.parts, site);
    }
    buffer.upload();
    return true;
  }
  return { mesh, update };
}
export type ConstructionBatch = ReturnType<typeof createConstructionBatch>;
