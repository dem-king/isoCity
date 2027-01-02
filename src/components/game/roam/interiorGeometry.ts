import { civicSeats, type CivicPlan } from '../cityLife/civicPlans';
import * as THREE from 'three';
import { aisle, shutter } from './assetPacks/industrial/bay';
import { isVilla } from '../villaParking';
import type { Entrance } from '../entrances';
import type { InteriorSite } from './interiors';
import { elevatorPlan, secondWorkstation } from './elevator';
import { drawLanding, drawSlab } from './elevatorGeometry';

const timber = 0x89553a, oak = 0xc8925d, linen = 0xf2e5cc, brass = 0xd7ae68, frame = 0x364244;
const leaf = 0x427655, pine = 0x285248, ink = 0x162529, pearl = 0xe9e9de, terra = 0xb45639;
const FLOOR = 1, LIGHT = 2, BOOKS = 3, DISPLAY = 4, WALL = 5, WOOD = 6, GLASS = -1;
const KEYS = 7, COFFEE = 8, CHINA = 9, GRILL = 10, STEEL = 11, MONITOR = 12, PANELS = 13, MAT = 14;
const LIFT_SHEET = 15;

// One opaque and one transparent batch per layer. The static batches only
// upload when a room changes. Opening a door never rebuilds the furniture.
function createParts(name: string, count: number, night: THREE.IUniform<number>, glass: boolean) {
  const geo = new THREE.BoxGeometry();
  const surface = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  geo.setAttribute('finish', surface);
  const material = new THREE.MeshLambertMaterial(glass ? { transparent: true, opacity: .21, depthWrite: false } : {});
  if (!glass) material.onBeforeCompile = shader => {
    shader.uniforms.roomNight = night;
    shader.vertexShader = `
      attribute vec2 finish;
      flat out vec2 vFinish;
      varying vec2 roomUv;
      varying vec3 faceUv;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vFinish = finish;
      faceUv = vec3(uv, normal.y);
      vec3 dims = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      roomUv = uv * (abs(normal.y) > .5 ? dims.xz : abs(normal.x) > .5 ? dims.zy : dims.xy);
    `);
    shader.fragmentShader = `
      uniform float roomNight;
      flat in vec2 vFinish;
      varying vec2 roomUv;
      varying vec3 faceUv;
      float grain(vec2 p) { return fract(sin(dot(p, vec2(47.06, 21.52))) * 43758.54); }
      float numeral(vec2 p, int digit) {
        const int codes[10] = int[10](63,6,91,79,102,109,125,7,127,111);
        bool horizontal = abs(p.x) < .7;
        int i = horizontal ? (p.y > 1. ? 0 : p.y < -1. ? 3 : 6) :
          p.x > 0. ? (p.y > 0. ? 1 : 2) : (p.y > 0. ? 5 : 4);
        float distance = horizontal ? min(abs(p.y),abs(abs(p.y)-2.)) : abs(abs(p.x)-1.);
        return float((codes[digit] >> i) & 1) * (1. - smoothstep(.19,.34,distance))
          * (1.-smoothstep(2.12,2.38,abs(p.y)));
      }
      vec3 workstation(vec2 q) {
        vec3 bezel = vec3(.016,.047,.061), mint = vec3(.07,.58,.47);
        vec3 paper = vec3(.75,.82,.77), blue = vec3(.058,.22,.30);
        // Toolbar, navigation and a city activity report. Drawn in the same
        // material as the casing, without allocating a canvas per screen.
        if (q.y > .89) {
          if (length((q - vec2(.94,.945))*vec2(1.7,1.)) < .029) return mint;
          if (q.x < .067 && abs(q.y-.945) < .024) return vec3(.98,.52,.09);
          if (q.x < .24 && abs(q.y-.945) < .009) return paper;
          return bezel;
        }
        if (q.x < .17) {
          float row = fract(q.y*13.);
          if (q.y > .27 && row > .37 && row < .61 && q.x > .027 && q.x < .129)
            return q.x < .053 ? mint : vec3(.34,.48,.47);
          return q.y > .68 && q.y < .76 ? blue : bezel * 1.8;
        }
        vec2 st = (q - vec2(.20,.05)) / vec2(.77,.8);
        if (min(st.x,st.y) < .0 || max(st.x,st.y) > 1.) return paper * .79;
        if (st.y > .77) {
          vec2 cell = vec2(fract(st.x * 3.), (st.y-.77)/.23);
          if (cell.x > .94) return paper*.79;
          if (cell.x < .11) return st.x < .34 ? mint : st.x < .67 ? blue : vec3(.92,.44,.12);
          return cell.x < .65 && abs(cell.y-.55) < .085 ? blue : paper;
        }
        if (st.y > .32) {
          vec2 chart = vec2(st.x,(st.y-.32)/.45);
          float line = .21 + .51 * chart.x + .079 * sin(chart.x*26.) - .055 * cos(chart.x*13.);
          if (abs(chart.y - line) < .016) return mint;
          if (chart.y < line) return vec3(.35,.68,.59);
          return fract(chart.y*5.) < .045 ? vec3(.52,.61,.6) : paper;
        }
        float bar = floor(st.x * 17.);
        return fract(st.x * 17.) < .76 && st.y < .06 + .2 * grain(vec2(bar,2.))
          ? (bar > 13. ? mint : blue) : paper;
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float kind = vFinish.x;
      float px = max(fwidth(roomUv.x), fwidth(roomUv.y));
      float fine = 1. - smoothstep(.001, .009, px);
      vec3 light = vec3(1., .78, .51) * vFinish.y;
      if (kind == ${FLOOR}. || kind == ${WOOD}.) {
        vec2 st = roomUv * vec2(36., 7.);
        st.y += grain(vec2(floor(st.x), 7.));
        float seam = smoothstep(.452, .499, max(abs(fract(st.x)-.5), abs(fract(st.y)-.5)));
        float fiber = sin(st.x * 64. + 2. * sin(st.y * 6.));
        diffuseColor.rgb *= 1. + fine * (.22 * grain(floor(st)) - .13 - .25 * seam + .045 * fiber);
      } else if (kind == ${BOOKS}.) {
        vec2 cell = roomUv * vec2(156., 38.46);
        float seed = grain(floor(cell));
        vec3 book = mix(vec3(.048,.108,.104), vec3(.56,.217,.092), seed);
        if (seed < .14) book = vec3(.66,.564,.38);
        if (seed > .80) book = vec3(.076,.274,.264);
        if (fract(cell.y) > .68 + .27 * seed || fract(cell.x) < .053) book = vec3(.04,.023,.02);
        if (fract(cell.y) < .12) book = vec3(.22,.094,.035);
        if (abs(fract(cell.y) - .29) < .038) book *= 2.6;
        diffuseColor.rgb = mix(vec3(.27,.168,.1), book, fine);
      } else if (kind == ${WALL}.) {
        diffuseColor.rgb *= .78 + .22 * smoothstep(.0,.062,roomUv.y);
      } else if (kind == ${PANELS}.) {
        float joint = abs(fract(roomUv.x * 22.)-.5);
        float inset = smoothstep(.34,.405,joint);
        diffuseColor.rgb *= .91 + fine * (.22 * inset - .59 * smoothstep(.457,.49,joint));
        diffuseColor.rgb *= .52 + .48 * smoothstep(.0,.046,roomUv.y);
      } else if (kind == ${MONITOR}.) {
        vec3 screen = mix(vec3(.10,.24,.25), workstation(faceUv.xy), fine);
        diffuseColor.rgb = mix(vec3(.008,.014,.017),screen*.63,vFinish.y);
        totalEmissiveRadiance += screen * (.58-.32*roomNight) * vFinish.y;
      } else if (kind == ${KEYS}. && faceUv.z > .5) {
        vec2 key = vec2(faceUv.y*14.,faceUv.x*5.);
        key.x += floor(key.y)*.18;
        if (key.y < 1. && abs(key.x-7.) < 3.) key.x = .5;
        vec2 edge = abs(fract(key)-.5);
        float cap = 1.-smoothstep(.38,.47,max(edge.x,edge.y));
        float label = step(max(edge.x,edge.y),.11);
        vec3 paint = key.x < 1. && key.y > 4. ? vec3(.59,.16,.055) : vec3(.145,.186,.19);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.008,.013,.012) +
          cap * paint * (.73 + .45 * fract(key.y)) + label*.29, fine);
      } else if (kind == ${COFFEE}.) {
        if (faceUv.z > .5) {
          float edge = max(abs(faceUv.x - .5),abs(faceUv.y - .5));
          diffuseColor.rgb = edge < .421 ? vec3(.092,.037,.012) + .21 * smoothstep(.32,.43,edge) : vec3(.82,.78,.62);
        } else {
          diffuseColor.rgb *= .55 + faceUv.y*.57;
          if (abs(faceUv.y-.82) < .031 || faceUv.y > .93) diffuseColor.rgb = vec3(.79,.53,.21);
        }
      } else if (kind == ${CHINA}.) {
        vec2 q = faceUv.xy * 2. - 1.;
        if (faceUv.z > .5) {
          float rim = length(q);
          diffuseColor.rgb *= .71 + .26 * smoothstep(.68,.82,rim);
          if (abs(rim-.90) < .022 || abs(rim-.83) < .009) diffuseColor.rgb = vec3(.035,.19,.18);
        } else diffuseColor.rgb *= .76;
      } else if (kind == ${GRILL}.) {
        vec2 q = faceUv.xy;
        float charred = smoothstep(.69,.98,sin(q.x*24. + q.y*9.));
        diffuseColor.rgb *= 1. + fine * (.27*grain(floor(q*32.)) - .63*charred);
      } else if (kind == ${STEEL}.) {
        diffuseColor.rgb *= .64 + .86 * smoothstep(.15,.43,faceUv.y) - .55 * smoothstep(.68,1.,faceUv.y);
      } else if (kind == ${LIFT_SHEET}.) {
        vec2 st = faceUv.xy;
        float edge = 1. - smoothstep(.0,.08,min(st.x,1.-st.x));
        float brushed = grain(floor(roomUv * vec2(64.,5100.))) - .5;
        diffuseColor.rgb *= .78 + .45 * smoothstep(.28,.92,st.y) - .29 * edge +
          .32 * exp(-pow(abs(st.y-.72)*16.,2.)) + fine * .085 * brushed;
      } else if (kind > 20.) {
        vec2 q = faceUv.xy - vec2(.5);
        float r = length(q);
        int n = int(mod(kind,20.));
        float digit = n < 10 ? numeral(q*10.,n) :
          numeral(vec2(q.x*10. + (q.x < -.049 ? 2.15 : -1.12),q.y*10.),q.x < -.049 ? 1 : n-10);
        float selected = step(40.,kind);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.014,.028,.034),smoothstep(.42,.49,r));
        diffuseColor.rgb *= (1. - digit * .98) * (.8 + .4 * faceUv.y);
        totalEmissiveRadiance += diffuseColor.rgb * (selected*1.6+.15) * vFinish.y;
      } else if (kind == ${MAT}.) {
        float edge = max(abs(faceUv.x-.5),abs(faceUv.y-.5));
        if (abs(edge-.45) < .008 || abs(edge-.473) < .005) diffuseColor.rgb = vec3(.79,.53,.26);
        diffuseColor.rgb *= .63 + .37 * smoothstep(.24,.37,edge);
      } else if (kind == ${DISPLAY}.) {
        vec2 cell = roomUv * 540.;
        float text = step(.38,fract(cell.y)) * step(.23,grain(floor(cell/vec2(4.,1.))));
        diffuseColor.rgb += text * vec3(.17,.28,.26) * fine;
        totalEmissiveRadiance += diffuseColor.rgb * vFinish.y;
      } else if (kind == ${LIGHT}.) {
        totalEmissiveRadiance += light * (1.2 + roomNight);
      }
      totalEmissiveRadiance += diffuseColor.rgb * light * (.11 + roomNight * .65);
    `);
  };
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.name = name;
  mesh.count = 0;
  mesh.receiveShadow = !glass;
  mesh.castShadow = !glass && !name.startsWith('Doors');
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return { mesh, surface };
}

export function createRoomBatch(parent: THREE.Group, name: string, count: number, night: THREE.IUniform<number>) {
  const solid = createParts(name, count, night, false);
  const glass = createParts(name + ' glass', 96, night, true);
  parent.add(solid.mesh, glass.mesh);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  let origin: Entrance, power: number, sin: number, cos: number;
  // Metres in tile units relative to the door. +z points outdoors, +y up.
  function part(x: number, y: number, z: number, w: number, h: number, d: number, color: number, skin = 0, yaw = 0) {
    const { mesh, surface } = skin === GLASS ? glass : solid;
    const i = mesh.count++;
    const { threshold, mirror } = origin;
    if (i >= surface.count) throw new RangeError('Room instance budget exceeded');
    const a = origin.yaw + mirror * yaw;
    const s = Math.sin(a), c = Math.cos(a);
    matrix.set(
      c * w, 0, s * d, threshold.x + mirror * x * cos + z * sin,
      0, h, 0, threshold.lift + y,
      -s * w, 0, c * d, threshold.z + z * cos - mirror * x * sin,
      0, 0, 0, 1
    );
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, tint.setHex(color));
    surface.setXY(i, skin, power);
  }
  return {
    part,
    clear() { solid.mesh.count = glass.mesh.count = 0; },
    at(site: InteriorSite) {
      origin = site.entrance;
      power = Number(site.powered);
      sin = Math.sin(origin.yaw);
      cos = Math.cos(origin.yaw);
    },
    finish() {
      for (const { mesh, surface } of [solid, glass]) {
        mesh.visible = mesh.count > 0;
        mesh.boundingBox = mesh.boundingSphere = null;
        if (!mesh.visible) continue;
        mesh.computeBoundingSphere();
        for (const attr of [mesh.instanceMatrix, mesh.instanceColor!, surface]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, mesh.count * attr.itemSize);
          attr.needsUpdate = true;
        }
      }
    },
  };
}

export type Part = ReturnType<typeof createRoomBatch>['part'];

function plant(p: Part, x: number, z: number, y = 0) {
  p(x, .015 + y, z, .033, .03, .033, terra);
  p(x, .031 + y, z, .037, .005, .037, oak);
  for (let i = 0; i < 5; i++) p(x + .011 * Math.cos(i * 2.5), .049 + y, z + .011 * Math.sin(i * 2.5),
    .012, i % 2 ? .052 : .034, .019, i % 2 ? leaf : 0x789852, 0, i);
}

// Use the visitor's hip as the datum. The 45 cm cushion meets the underside
// of the thigh. An open knee space separates the chair from the two trestles.
function table(p: Part, x: number, z: number, office: boolean) {
  const sign = office ? 1 : -1;
  const centre = x + sign * (office ? .035 : .039);
  const tint = office ? 0x426674 : terra;
  p(x, .01, z, .015, .02, .016, frame);
  p(x, .0205, z, .024, .004, .025, tint);
  p(x - sign * .012, .034, z, .003, .03, .025, tint);
  p(centre, .03625, z, office ? .04 : .037, .0025, .072, office ? 0xded7c7 : oak, WOOD);
  for (const side of [-.031, .031]) p(centre, .018, z + side, .032, .036, .003, frame);
  if (office) {
    p(centre, .03765, z, .035, .0003, .06, 0x455b60, MAT);
    p(x + .047, .058, z, .002, .0185, .032, ink);
    p(x + .0459, .058, z, .0006, .017, .03, 0x176174, MONITOR);
    p(x + .0459, .0494, z + .013, .0007, .00035, .0006, 0xd4eccc, LIGHT);
    p(x + .047, .044, z, .003, .012, .004, frame);
    p(x + .046, .0383, z, .011, .001, .014, ink);
    p(x + .026, .0385, z, .008, .0014, .022, frame, KEYS);
    p(x + .026, .0388, z + .016, .006, .002, .0035, pearl);
    p(x + .027, .0399, z + .016, .0016, .0004, .0006, frame);
  } else {
    p(x - .0325, .03765, z, .023, .0003, .026, 0x8e4731, MAT);
    p(x - .029, .0385, z, .014, .0014, .014, pearl, CHINA);
    p(x - .029, .0399, z - .001, .008, .0014, .006, 0xd16f38, GRILL, .22);
    p(x - .027, .04, z + .004, .004, .0016, .003, leaf, 0, -.32);
    p(x - .031, .04, z + .004, .003, .0016, .0025, 0x8faa46, 0, .49);
    p(x - .032, .04, z - .004, .002, .0016, .002, 0xd93f24, 0, .26);
    p(x - .029, .0408, z + .0007, .002, .0005, .003, 0xf9cd62, 0, -.56);
    for (const side of [-1, 1]) p(x - .029, .0382, z + side * .01, .01, .0008, .001, 0xc5cbd0, STEEL);
    for (let i = -1; i <= 1; i++) p(x - .034, .0382, z + .01 + i * .00055, .003, .0005, .0003, pearl, STEEL);
  }
  const cupX = x + sign * .037, cupZ = z - .021;
  p(cupX, .0381, cupZ, .0075, .0006, .0075, 0xdcccb1, CHINA);
  p(cupX, .0409, cupZ, .0045, .005, .0045, office ? 0x477282 : pine, COFFEE);
  for (const y of [.0396, .0422]) p(cupX, y, cupZ - .003, .0007, .0006, .002, linen);
  p(cupX, .0409, cupZ - .0038, .0007, .003, .0006, linen);
}

function products(p: Part, x: number, z: number, depth: number, fraction: number, bookshop: boolean) {
  // Keep the frame and backboard when empty. Use the same physical shelf
  // extent for all stock levels so walking clearance cannot change mid-step.
  p(x - .011, .049, z, .002, .098, depth, timber, WOOD);
  for (let i = 0; i <= 5; i++) p(x, .001 + i * .019, z, .024, .002, depth, timber);
  const count = Math.round(fraction * 30);
  const colors = [terra, 0x4c8381, 0xe9b264, pine, 0xb97650, 0x5577a2];
  for (let i = 0; i < count; i++) {
    const row = i % 5, column = (Math.floor(i / 5) + row * 5) % 6;
    const h = .012 + ((column + row * 3) % 4) * .0008;
    p(x, .002 + row * .019 + h / 2, z + (column - 2.5) * depth / 6, .021, h, depth * .154,
      colors[(column + row * 2) % 6], bookshop ? BOOKS : DISPLAY);
  }
}

function furnishings(p: Part, e: Entrance, stock = 1) {
  const { width: w, depth: d, kind } = e;
  // Project the same world-space stations used by the visit director back into
  // room coordinates, so mirrored entries and edits keep hands on the desk.
  function station(key: keyof Entrance['stations'], point = e.stations[key]) {
    const dx = point.x - e.threshold.x, dz = point.z - e.threshold.z;
    return { x: e.mirror * (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)),
      z: dx * Math.sin(e.yaw) + dz * Math.cos(e.yaw) };
  }
  const work = station('work');
  if (!e.floor && elevatorPlan(e) && kind !== 'shop') {
    // Lobby seating is arranged along the walls. The central corridor links
    // the street door directly to the lift, also in the narrow curved tower.
    for (const sign of [-1, 1]) {
      const x = sign * (.5 * w - .058);
      p(x, .009, -.395 * d, .031, .018, .118, pine);
      p(x + sign * .014, .03, -.395 * d, .005, .03, .118, 0x35615c);
      p(x, .02025, -.395 * d, .026, .0045, .116, 0x5d8377);
      plant(p, x, -.72 * d);
      p(sign * (w * .5 - .018), .108, -.395 * d, .008, .076, .135, brass);
      p(sign * (w * .5 - .023), .108, -.395 * d, .003, .064, .122, 0x35585f, DISPLAY);
    }
    return;
  } else if (kind === 'home') {
    const { x, z } = station('rest');
    p(x - .026, .001, z, .172, .002, .24, 0xb18167);
    p(x, .01225, z, .036, .0205, .115, 0x638278);
    p(x + .014, .031, z, .008, .028, .115, 0x49685e);
    for (const sign of [-1, 1]) {
      p(x, .021, z + sign * .054, .036, .026, .008, 0x49685e);
      p(x + .006, .031, z + sign * .038, .009, .019, .021, sign > 0 ? linen : oak);
    }
    const wall = -.5 * w;
    p(wall + .025, .015, z, .026, .03, .116, timber, WOOD);
    p(wall + .016, .06, z, .004, .041, .073, ink);
    p(wall + .019, .06, z, .002, .038, .069, 0x2d5a62);
    p(wall + .0202, .058, z + .007, .001, .018, .036, 0x477f75);
    p(wall + .0202, .069, z - .018, .001, .008, .008, 0xd9a878);
    p(x - .054, .021, z, .033, .003, .064, oak, WOOD);
    p(x - .054, .01, z, .018, .02, .053, timber);
    p(x - .053, .0235, z + .01, .011, .002, .015, 0x416279);
    plant(p, .33 * w, -.81 * d);
  } else if (kind === 'shop') {
    const browse = station('browse'), desk = station('checkout');
    products(p, browse.x - .055, browse.z, .48 * d, stock, e.variant === 'bookshop');
    if (elevatorPlan(e)) {
      products(p, .37 * w, -.81 * d, .24 * d, stock, false);
    } else {
      p(0, .068, -d + .02, w * .74, .136, .009, timber, WOOD);
      if (stock > 0) p(0, .068, -d + .046, w * .74 * stock, .136, .044, timber, BOOKS);
    }
    p(desk.x + .043, .022, desk.z + .018, .036, .044, .083, pine);
    p(desk.x + .043, .0455, desk.z + .018, .039, .003, .086, oak, WOOD);
    p(desk.x + .032, .054, desk.z, .009, .014, .017, ink);
    p(desk.x + .027, .056, desk.z, .001, .009, .014, 0x2a766d, DISPLAY);
    for (let i = 0; i < Math.round(3 * stock); i++) p(desk.x + .043, .0485 + .003 * i, desk.z + .039, .016, .003, .012, [terra, linen, leaf][i]);
  } else if (kind === 'restaurant') {
    const diner = station('dine');
    p(-w / 2 + .014, .038, -d / 2, .004, .076, d - .024, 0x487064, PANELS);
    p(-w / 2 + .016, .077, -d / 2, .009, .005, d - .024, oak, WOOD);
    p(-w / 2 + .016, .069, -d / 2, .006, .002, d - .024, brass);
    table(p, diner.x, diner.z, false);
    table(p, diner.x, diner.z + .184, false);
    p(0, .024, -d + .051, .72 * w, .048, .04, pine);
    p(0, .0495, -d + .051, .75 * w, .003, .044, oak, WOOD);
    for (let i = -1; i <= 1; i++) {
      p(.136 * i, .133, -d + .022, .115, .078, .006, ink);
      for (let j = 0; j < 5; j++) p(.136 * i, .151 - j * .01, -d + .026, .048 + .02 * (j % 3), .002, .002, j ? linen : oak);
    }
    for (let i = 0; i < 9; i++) p(-.195 + .022 * i, .061, -d + .041, .009, .02, .009, i % 3 ? leaf : terra);
  } else {
    p(w / 2 - .014, .044, -d / 2, .004, .088, d - .024, 0x778d8b, PANELS);
    p(w / 2 - .016, .09, -d / 2, .007, .006, d - .024, frame);
    p(w / 2 - .017, .094, -d / 2, .005, .002, d - .024, linen, LIGHT);
    if (w > .65) for (const z of [-.28 * d, -.66 * d]) table(p, -.342 * w, z, true);
    if (e.floor) {
      const second = station('work', secondWorkstation(e));
      if (w < .5) {
        const reflected: Part = (x, y, z, width, height, depth, color, skin, yaw = 0) =>
          p(-x, y, z, width, height, depth, color, skin, -yaw);
        table(reflected, -second.x, second.z, true);
      } else table(p, second.x, second.z, true);
    } else table(p, work.x, -.29 * d, true);
    p(0, .08, -d + .024, .71 * w, .121, .016, 0x415761);
    for (let i = 0; i < 11; i++) p(w * (.048 * i - .24), .066, -d + .034, .026 * w, .022 + (i * 3 % 8) * .007, .006, i % 2 ? 0x63acac : brass);
  }
  if (kind !== 'home') table(p, work.x, work.z, true);
}

function garage(p: Part, e: Entrance) {
  const x = .4 - e.u, z = .875 - e.v;
  p(x, .141, z, .255, .018, .251, frame);
  p(x, .066, z - .118, .226, .132, .013, 0x89857a);
  for (const side of [-1, 1]) {
    p(x + .116 * side, .064, z, .012, .143, .246, pearl);
    p(x + .107 * side, .062, z + .119, .006, .142, .012, frame);
  }
}

function doorLeaf(e: Entrance) {
  const revolving = e.door === 'revolve';
  const width = e.civic ? e.civic.doorWidth / 2 - .0005 : revolving ? .089 : .062;
  const opening = e.civic?.doorHeight ?? (revolving ? .16 : .145);
  const height = Math.min(opening, e.civic ? .129 : revolving ? .136 : .125);
  return { width, opening, height };
}

export function drawRoom(p: Part, site: InteriorSite) {
  const { entrance: e, paint } = site;
  if (e.bay) return aisle(p, e.bay);
  const { width: w, depth: d, variant, kind, door } = e;
  const home = kind === 'home', restaurant = kind === 'restaurant';
  const plan = elevatorPlan(e);
  const h = plan && e.floor ? plan.floorHeight - .009 :
    variant === 'villa' ? .316 : variant === 'tower' ? .241 :
    home && !plan && !isVilla(e.type) && e.type !== 'color_block_homes' ? .16 : .207;
  const doorWidth = e.civic?.doorWidth ?? (door === 'revolve' ? .18 : .125);
  const doorHeight = e.civic?.doorHeight ?? (door === 'revolve' ? .16 : .145);
  const trim = home ? timber : restaurant ? terra : kind === 'shop' ? pine : frame;
  const wall = e.floor ? [0xdbd6c7, 0xe9decd, 0xd4e1dc][e.floor % 3] :
    variant === 'bookshop' ? 0xa26247 : home ? paint : 0xdbd6c7;
  drawSlab(p, e, -.007, .014, home || restaurant ? 0xbf9266 : 0xc5bdaa, FLOOR);
  drawSlab(p, e, h - .004, .008, pearl);
  if (plan) drawLanding(p, e, h);
  p(0, h / 2, -d + .006, w, h, .012, wall, WALL);
  p(0, .009, -d + .013, w, .018, .006, trim);
  for (const side of [-1, 1]) {
    const edge = side * (w / 2 - .006);
    p(edge, h / 2, -d / 2, .012, h, d, wall, WALL);
    p(edge - side * .007, .009, -d / 2, .006, .018, d, trim);
    p(edge - side * .009, h - .02, -d / 2, .009, .016, d, trim);
    if (e.floor) {
      p(side * Math.max(.145, w * .245), h - .013, -.42 * d, .05, .006, .164, 0xffedb5, LIGHT);
      p(side * w * .49, .067, -.012, .018, .134, .023, trim);
      if (w >= .65) {
        plant(p, side * w * .386, -.058);
        const x = side * w * .245;
        p(x, .013, -.039, .135, .026, .046, trim, PANELS);
        p(x, .028, -.039, .141, .004, .052, oak, WOOD);
        for (let i = 0; i < 4; i++) p(x - .048 + i * .013, .048, -.039, .011, .036 + (i % 2) * .007,
          .021, [pine, linen, terra, brass][(i + e.floor) % 4]);
      }
      continue;
    }
    // Glazing ends at the jambs. No polygon, including a transparent pane,
    // spans the open passage, so picking and sight lines work from either side.
    const span = (w - doorWidth) / 2, x = side * (doorWidth + span) / 2;
    const sill = home ? .057 : .022;
    p(x, sill / 2, 0, span, sill, .015, trim);
    p(x, (doorHeight + sill) / 2, 0, span, doorHeight - sill, .003, 0xa2d5ea, GLASS);
    p(x, sill, 0, span, .006, .019, brass);
    p(x, (doorHeight + sill) / 2, 0, .005, doorHeight - sill, .008, trim);
    p(side * (doorWidth / 2 + .005), doorHeight / 2, 0, .01, doorHeight, .018, trim);
    p(x, h - .025, -.48 * d, .044, .009, .155, 0xffedb5, LIGHT);
    if (!home && !e.civic) plant(p, side * (w / 2 - .054), -.062);
  }
  if (e.floor) {
    // Continuous sill and window panes close the entire street-facing wall.
    const sill = home ? .052 : .025, head = h - .024;
    p(0, sill / 2, -.006, w, sill, .013, trim);
    p(0, (head + sill) / 2, -.005, w, head - sill, .003, 0x9cc4d3, GLASS);
    p(0, h - .012, -.006, w, .024, .012, trim);
    p(0, sill, -.009, w, .006, .019, brass);
    for (let i = -2; i <= 2; i++) p(i * w / 6, (head + sill) / 2, -.006, .006, head - sill, .012, trim);
    furnishings(p, e, site.stock);
    return;
  }
  p(0, (h + doorHeight) / 2, 0, w, h - doorHeight, .016, trim);
  p(0, doorHeight + .006, .012, doorWidth + .048, .012, .042, frame);
  p(0, doorHeight + .006, .034, doorWidth - .022, .005, .003, 0xffdc86, LIGHT);
  p(0, -.003, .047, doorWidth + .052, .006, .089, 0xada99c);
  if (door !== 'swing') {
    const { width, opening, height } = doorLeaf(e);
    if (opening > height) {
      p(0, (opening + height) / 2, 0, width * 2, opening - height, .003, 0x94b6bf, GLASS);
      p(0, height + .002, 0, width * 2, .004, .008, frame);
    }
  }
  if (e.civic) return furnishCivic(p, e.civic);
  if (home) {
    // Fixed sidelights and a transom occupy the original masonry opening.
    // The pair of 90 cm leaves share the threshold with the outside shell.
    for (const sign of [-1, 1]) {
      p(sign * .054, .056, 0, .016, .112, .004, 0x94b6bf, GLASS);
      p(sign * .046, .056, 0, .002, .112, .008, trim);
    }
    p(0, .113, 0, .125, .003, .008, trim);
    p(0, .1295, 0, .125, .03, .004, 0x94b6bf, GLASS);
    if (variant !== 'cottage') plant(p, .133, .063);
    if (isVilla(e.type)) garage(p, e);
  } else if (variant === 'standard') {
    for (let i = 0; i < 13; i++) {
      const color = restaurant && i % 2 ? linen : trim;
      p((i - 6) * w / 13, .182, .054, w / 13, .013, .114, color);
      p((i - 6) * w / 13, .169, .107, w / 13, .021, .009, color);
    }
  }
  furnishings(p, e, site.stock);
}

export function drawDoors(p: Part, e: Entrance, open: number, garageOpen: number) {
  if (e.bay) return shutter(p, e.bay, open);
  if (e.door === 'swing') {
    // Two short leaves stay clear of a pedestrian while the door closes
    // behind them, even on the short landing of a one-cell house.
    for (const sign of [-1, 1]) {
      const yaw = -sign * open * Math.PI / 2, c = Math.cos(yaw), s = Math.abs(Math.sin(yaw));
      const x = sign * (.045 - c * .0225), z = -s * .0225;
      p(x, .0555, z, .0451, .111, .003, timber, WOOD, yaw);
      p(x, .079, z, .031, .037, .004, 0x537985, 0, yaw);
      p(sign * (.045 - c * .038), .052, -s * .038, .003, .012, .009, brass, 0, yaw);
    }
  } else {
    // Paired balanced revolving wings keep the centreline clear for traffic
    // in both directions. Each leaf rotates about its own vertical spindle.
    const revolving = e.door === 'revolve';
    const { width, height } = doorLeaf(e);
    for (const sign of [-1, 1]) {
      const turn = open < 0 ? 2 + open : open;
      const yaw = revolving ? -sign * turn * Math.PI / 2 : 0;
      const x = sign * (width / 2 + (revolving ? 0 : (width + .004) * open));
      const z = revolving ? 0 : .012;
      p(x, height / 2, z, width, height, .003, 0x84b7d0, GLASS, yaw);
      for (const edge of [-1, 1]) {
        p(x + edge * width / 2 * Math.cos(yaw), height / 2, z - edge * width / 2 * Math.sin(yaw),
          .004, height, .006, frame, 0, yaw);
        p(x, height / 2 + edge * (height / 2 - .005), z, width, .01, .006, frame, 0, yaw);
      }
      p(x, .057, z, width, .004, .005, brass, 0, yaw);
      if (revolving) p(x, height / 2, z, .005, height, .005, brass);
    }
  }
  if (!isVilla(e.type)) return;
  // A sectional overhead door folds from the vertical rail into ceiling tracks.
  const x = .4 - e.u, z = .993 - e.v;
  for (let i = 0; i < 7; i++) {
    const rail = (i + .5) * .02 + garageOpen * .147;
    if (rail < .14) p(x, rail - .01, z, .205, .019, .005, i === 4 ? frame : 0xb5b6ae);
    else p(x, .13, z - (rail - .14), .205, .005, .019, 0xa1a49f);
  }
}

// Shared room shell, different uses. Chairs are sampled from the visit plan,
// so a seated character and the furnished room use exactly the same transform.
function furnishCivic(p: Part, plan: CivicPlan) {
  const { width: w, depth: d, hall } = plan;
  const study = hall === 'reading' || hall === 'classroom';
  const clinic = hall === 'clinic';
  const accent = clinic ? 0x317d87 : study ? pine : 0x855047;
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - .015);
    p(x, .054, -d / 2, .005, .012, d - .028, accent);
    p(x, .156, -d / 2, .005, .007, d - .028, brass);
  }
  if (hall === 'gallery' || hall === 'service') {
    for (const side of [-1, 1]) for (let i = 1; i <= 3; i++) {
      const x = side * (w / 2 - .017), z = -i * d / 4;
      p(x, .094, z, .01, .101, d * .19, timber, WOOD);
      p(x - side * .006, .094, z, .004, .089, d * .17, linen);
      p(x - side * .009, .094, z, .003, .079, d * .15,
        hall === 'service' ? 0x397987 : [terra, pine, brass][i - 1], DISPLAY);
      p(x - side * .009, .157, z, .014, .004, d * .165, linen, LIGHT);
    }
    if (w > .24) {
      p(0, .033, -d + .063, w * .5, .066, .059, oak, WOOD);
      p(0, .068, -d + .063, w * .53, .006, .066, pearl);
      p(0, .104, -d + .065, .057, .069, .017, brass, STEEL, .65);
    }
    return;
  }
  for (const { x, z } of civicSeats(plan)) {
    p(x, .01, z, .016, .02, .018, frame);
    p(x, .0205, z, .025, .004, .024, accent);
    p(x, .033, z + .012, .025, .029, .003, accent);
    if (!study) continue;
    p(x, .036, z - .032, .05, .003, .029, oak, WOOD);
    for (const s of [-1, 1]) p(x + s * .022, .018, z - .032, .003, .036, .021, timber);
    p(x, .0378, z - .033, .015, .0006, .0105, linen);
  }
  if (clinic) {
    p(0, .022, -d + .055, w * .65, .044, .037, accent, PANELS);
    p(0, .0455, -d + .055, w * .68, .003, .04, pearl);
    p(.058, .057, -d + .058, .03, .02, .003, ink);
    p(.058, .057, -d + .06, .028, .017, .0015, 0x53bfc7, MONITOR);
    p(0, .131, -d + .014, .102, .093, .007, pearl);
    p(0, .131, -d + .019, .062, .021, .004, 0xd33937);
    p(0, .131, -d + .019, .021, .062, .004, 0xd33937);
  } else if (hall === 'reading') {
    for (const s of [-1, 1]) {
      p(s * w * .237, .081, -d + .03, w * .445, .161, .034, timber, WOOD);
      for (let i = 0; i < 4; i++) p(s * w * .237, .03 + i * .036, -d + .049,
        w * .417, .029, .009, [terra, brass, pine, 0x507294][i], BOOKS);
    }
  } else {
    p(0, .103, -d + .018, w * .79, .112, .009, oak, WOOD);
    p(0, .103, -d + .024, w * .75, .1, .004, accent);
    for (let i = 0; i < 4; i++) p(-w * .13, .13 - i * .017, -d + .027, w * (.3 - .04 * i), .002, .001, pearl);
    p(0, .05, -d + .03, w * .77, .004, .024, brass);
  }
}
