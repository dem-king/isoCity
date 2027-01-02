import * as THREE from 'three';

export type DetailKind = 'villa' | 'shop' | 'tower' | 'cottage' | 'bistro';

// Dimensions below are in the reference models' 20-unit workspaces. Repeated
// details (books, curtain wall bays, mortar, paving) are surface patterns, not
// separate meshes. Each finished design costs one draw call across all lots.
const GLASS = 1, CURTAIN = 2, BRICK = 3, WINDOW = 4, BOOKS = 5, POOL = 6, PAVING = 7, LIGHT = 8, LOBBY = 9;
const SIDING = 10, SHINGLE = 11, BLOSSOMS = 12, CANVAS = 13, BISTRO = 14, STUCCO = 15, TIMBER = 16;
const white = 0xedece5, slate = 0x495760, steel = 0x838e96, sand = 0xdaceba, green = 0x577a39;

function model() {
  const box = new THREE.BoxGeometry();
  const leaf = new THREE.IcosahedronGeometry(.5);
  const drum = new THREE.CylinderGeometry(.5, .5, 1, 10);
  const positions: number[] = [], colors: number[] = [], indices: number[] = [], surfaces: number[] = [];
  const point = new THREE.Vector3(), angles = new THREE.Euler(), tint = new THREE.Color();
  function part(x: number, y: number, z: number, w: number, h: number, d: number,
                color: number, skin = 0, yaw = 0, pitch = 0, geo: THREE.BufferGeometry = box) {
    const { position, uv } = geo.attributes;
    const start = positions.length / 3;
    angles.set(pitch, yaw, 0, 'YXZ');
    tint.setHex(color);
    for (let i = 0; i < position.count; i++) {
      point.set(position.getX(i) * w, position.getY(i) * h, position.getZ(i) * d).applyEuler(angles);
      positions.push(x + point.x, y + point.y, z + point.z);
      colors.push(tint.r, tint.g, tint.b);
      const side = i < 8, cap = i >= 8 && i < 16;
      if (skin === BISTRO) surfaces.push(uv.getX(i), uv.getY(i), i >= 16 && i < 20 ? BISTRO : 0);
      else surfaces.push(uv.getX(i) * (side ? d : w), uv.getY(i) * (cap ? d : h), cap && skin === GLASS ? 0 : skin);
    }
    const idx = geo.index;
    for (let i = 0; i < (idx?.count ?? position.count); i++) indices.push(start + (idx ? idx.getX(i) : i));
  }
  function round(x: number, y: number, z: number, diameter: number, h: number, color: number) {
    part(x, y, z, diameter, h, diameter, color, 0, 0, 0, drum);
  }
  // The roof planes close the other two sides of the attic. The eaves
  // overhang the gable by half a unit, hiding the top edge of the siding.
  function gable(width: number, z: number, bottom: number, top: number, color: number) {
    const first = positions.length / 3;
    tint.setHex(color);
    for (const sign of [-1, 1]) {
      for (const i of [-1, 1, 0]) {
        positions.push(i * sign * width / 2, i ? bottom : top, sign * z);
        colors.push(tint.r, tint.g, tint.b);
        surfaces.push((i + 1) * width / 2, i ? bottom : top, SIDING);
      }
    }
    indices.push(first, first + 1, first + 2, first + 3, first + 4, first + 5);
  }
  function shrub(x: number, y: number, z: number, size: number) {
    part(x, y, z, size, size * .82, size, 0x658842, 0, x, .13, leaf);
  }
  function tree(x: number, z: number, size: number) {
    part(x, 1.06 * size, z, .13, 2.12 * size, .13, 0x67503f);
    part(x, 2.18 * size, z, size * 1.65, size * 2.05, size * 1.6, green, 0, 1, 0, leaf);
    part(x - size * .29, 2.62 * size, z, size, size * 1.54, size, 0x769349, 0, .51, .1, leaf);
    part(x + size * .48, 1.91 * size, z + .18, size, size * 1.12, size, 0x43652d, 0, 2, .5, leaf);
  }
  function condenser(x: number, y: number, z: number, w = 2.3, d = 1.7) {
    part(x, y + .09, z, w + .1, .18, d + .1, slate);
    part(x, y + .59, z, w, .94, d, 0xabafaf);
    part(x, y + .5, z + d / 2, w * .78, .54, .08, slate);
    round(x, y + 1.1, z, Math.min(w, d) * .74, .11, 0x384551);
    round(x, y + 1.17, z, .24, .12, steel);
    for (let i = 0; i < 3; i++) part(x, y + 1.16, z, Math.min(w, d) * .67, .04, .046, steel, 0, i * Math.PI / 3);
  }
  function finish(kind: DetailKind) {
    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('surface', new THREE.Float32BufferAttribute(surfaces, 3));
    // The front quarter tile is reserved for the simulated villa parking bay.
    if (kind === 'villa') geo.scale(.096, .1, .085).translate(0, .012, -.1);
    else if (kind === 'tower') geo.scale(.096, .102, .096).translate(0, .008, 0);
    else if (kind === 'shop') geo.scale(.047, .045, .047).translate(0, .003, 0);
    else geo.scale(.05, .05, .05);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
  return { part, round, tree, shrub, condenser, gable, finish };
}

type Model = ReturnType<typeof model>;

// Facing +z is always the street side. Build trim outwards from each wall
// so the interior kit can take over the ground floor without duplicate glass.
function facade(part: Model['part'], index: number, halfWidth: number, halfDepth: number) {
  const yaw = index * Math.PI / 2, sin = Math.sin(yaw), cos = Math.cos(yaw);
  const edge = index % 2 ? halfWidth : halfDepth;
  return (u: number, y: number, v: number, w: number, h: number, d: number,
          paint: number, skin = 0, pitch = 0) => {
    part(cos * u + sin * (edge + v), y, cos * (edge + v) - sin * u, w, h, d, paint, skin, yaw, pitch);
  };
}

// Original house_small, main sheet row 3, column 3. Twenty model units make
// one tile. Door, transom and sills coincide with the .56 × .50 interior.
function cottage({ part, gable }: Model, open: boolean) {
  const plaster = 0xf0dfbf, walnut = 0x784c35, roof = 0x88503a, dark = 0x493729;
  const eaves = 3.52, crest = 7.35;
  if (!open) {
    part(0, eaves / 2, 0, 11.2, eaves, 10, plaster, SIDING);
    part(0, 1.39, 5.13, 1.8, 2.22, .14, 0xa8683a, TIMBER);
    part(0, 2.64, 5.13, 1.83, .25, .085, 0x587787, GLASS);
    part(.73, 1.32, 5.25, .052, .24, .12, 0xc49848);
  }
  gable(11.25, 5.05, 3.5, crest, plaster);
  const slope = Math.atan((crest - eaves) / 5.625);
  const length = 6.24 / Math.cos(slope), mid = crest - 3.12 * Math.tan(slope);
  for (const sign of [-1, 1]) {
    const yaw = sign * Math.PI / 2;
    part(sign * 3.12, mid, 0, 11.17, .15, length, dark, 0, yaw, slope);
    part(sign * 3.12, mid + .145, 0, 11.39, .15, length + .13, roof, SHINGLE, yaw, slope);
    for (const z of [-5.59, 5.59]) part(sign * 3.12, mid - .106, z, .13, .22, length, walnut, 0, yaw, slope);
    part(sign * 6.17, 3.03, 0, .185, .19, 11.26, 0x6a5549);
    part(sign * 5.88, 1.55, -4.74, .112, 3.02, .112, 0x73655a);
    part(sign * 5.88, 3, -4.74, .56, .11, .13, 0x73655a);
  }
  part(0, crest + .17, 0, .33, .237, 11.54, 0x74422e);
  part(-3.04, 5.98, -1.92, 1.33, 3.13, 1.32, 0x99533c, BRICK);
  part(-3.04, 7.55, -1.92, 1.52, .23, 1.55, sand);
  part(-3.04, 7.68, -1.92, 1.0, .06, 1.01, 0x322c29);

  for (let i = 0; i < 4; i++) {
    const face = facade(part, i, 5.6, 5);
    const span = i % 2 ? 10 : 11.2;
    if (i !== 0) {
      face(0, 1.77, .053, span, 3.52, .088, plaster, SIDING);
      face(0, .23, .122, span, .39, .14, 0xada18d);
    } else {
      // Separate left and right wall sections leave .09 tile clear for
      // both moving leaves. The egress corridor runs all the way to the gate.
      face(0, 3.15, .173, span, .75, .103, plaster, SIDING);
      face(0, 2.66, .29, 2.17, .18, .39, walnut);
      for (const sign of [-1, 1]) {
        face(sign * 3.425, .606, .17, 4.34, 1.18, .1, plaster, SIDING);
        face(sign * 3.425, .23, .22, 4.34, .39, .14, 0xada18d);
        face(sign * 1.68, 2, .19, 1.27, 1.77, .12, plaster, SIDING);
        face(sign * 5.08, 2, .19, 1.04, 1.77, .12, plaster, SIDING);
        face(sign * 1, 1.44, .27, .14, 2.47, .23, walnut);
      }
    }
    if (i % 2 === 0) {
      face(0, 4.8, .117, 1.7, 1.61, .184, walnut);
      face(0, 4.8, .235, 1.44, 1.38, .08, 0x455b67, WINDOW);
      face(0, 4.8, .28, 1.44, .06, .04, white);
      face(0, 4.8, .28, .06, 1.38, .04, white);
    }
    for (const sign of [-1, 1]) {
      face(sign * (span / 2 - .028), 1.75, .18, .18, 3.5, .184, sand);
      const u = sign * (i === 0 ? 3.425 : 2.32);
      if (!open || i !== 0) face(u, 1.97, .252, 2.39, 1.76, .105, 0x567481, WINDOW);
      for (const side of [-1, 1]) {
        face(u + side * 1.2, 1.97, .287, .14, 1.94, .18, walnut);
        face(u, 1.97 + side * .944, .278, 2.66, .134, .19, walnut);
      }
      face(u, 1.97, .32, .073, 1.79, .059, white);
      face(u, 1.97, .32, 2.33, .062, .06, white);
      if (i !== 2) {
        face(u, .94, .489, 2.84, .39, .74, 0x9c7047, TIMBER);
        face(u, 1.24, .52, 2.72, .29, .72, 0x587437, BLOSSOMS);
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    const height = i === 2 ? .15 : .28;
    part(0, height / 2, 5.51 + .64 * i, 3.14 + i * .13, height, .627, sand, PAVING);
  }
  for (const z of [7.54, 8.33, 9.12]) part(0, .078, z, 2.24, .15, .743, 0xd4c4a5, PAVING);
  for (const sign of [-1, 1]) {
    part(sign * 4.11, .384, 6.24, 3.53, .71, 1.46, 0x466731, BLOSSOMS);
    part(sign * 6.83, .323, -.51, 1.24, .63, 8.24, 0x537031, BLOSSOMS);
    part(sign * 8.99, .56, -.18, .092, .15, 17.68, white);
    part(sign * 5.32, .52, 8.67, 7.59, .14, .093, walnut);
    for (let i = 0; i < 18; i++) part(sign * 8.99, .52, -8.78 + i, .18, 1.04, .35, white);
    for (let i = 0; i < 9; i++) part(sign * (1.7 + .91 * i), .474, 8.68, .28, .948, .166, walnut);
  }
}

// Corner bistro from water1, row 1, column 0. Keep the terrace and bench
// outside the entrance so passing customers can see through the storefront.
function bistro({ part, round, shrub, condenser }: Model, open: boolean) {
  const stucco = 0xe9d5b9, cornice = 0xb58064, wine = 0x963839, timber = 0x6c4835, iron = 0x374141;
  if (!open) {
    part(0, 2.2, 0, 14.8, 4.4, 12, stucco, STUCCO);
    part(0, 1.74, 6.114, 2.54, 2.93, .12, timber);
    part(0, 1.86, 6.2, 2.27, 2.39, .083, 0x65818c, GLASS);
    part(0, 1.76, 6.25, .083, 2.82, .104, timber);
  }
  part(0, 4.58, 0, 15.26, .42, 12.46, stucco);
  part(0, 4.79, 0, 14.98, .16, 12.2, 0x8d8982, PAVING);
  condenser(3.21, 4.89, -2.57, 3.43, 1.72);
  for (let i = 0; i < 4; i++) {
    const face = facade(part, i, 7.4, 6), span = i % 2 ? 12 : 14.8;
    face(0, 4.47, .124, span + .66, .152, .38, 0xf4debc);
    face(0, 5.02, .014, span + .32, .83, .39, cornice, STUCCO);
    face(0, 5.5, .012, span + .65, .163, .609, 0xf5dfbc);
    for (const sign of [-1, 1]) {
      face(sign * (span / 2 - .11), 2.32, .18, .43, 4.31, .264, sand);
      face(sign * (span / 2 - .11), .433, .201, .53, .82, .39, cornice);
    }
    if (i !== 0) {
      face(0, 2.22, .051, span, 4.39, .082, stucco, STUCCO);
      face(0, .4, .115, span, .79, .12, cornice, BRICK);
      face(0, .834, .124, span, .14, .174, sand);
      const u = i === 1 ? -3.32 : 0;
      face(u, 2.34, .15, 3.04, 2.66, .124, timber);
      face(u, 2.34, .23, 2.75, 2.41, .074, 0x627b83, WINDOW);
      face(u, 1.0, .28, 3.29, .13, .38, sand);
      if (i !== 1) continue;
      face(2.04, 2.7, .109, 4.43, 1.64, .089, cornice);
      face(2.04, 2.7, .175, 4.18, 1.41, .061, wine, BISTRO);
    } else {
      face(0, 3.97, .159, span, .86, .17, stucco, STUCCO);
      face(0, 3.375, .25, 3.3, .37, .21, timber);
      for (const sign of [-1, 1]) {
        const x = sign * 4.325;
        if (!open) face(x, 2.075, .23, 5.34, 2.655, .118, 0x577482, GLASS);
        face(x, .41, .184, 6.12, .819, .16, cornice, BRICK);
        face(x, .855, .244, 6.12, .124, .27, sand);
        face(x, 3.432, .25, 6.12, .237, .21, timber);
        face(x, 2.879, .307, 5.72, .07, .083, timber);
        for (const offset of [-2.84, 0, 2.84]) face(x + offset, 2.15, .27, offset ? .284 : .096, 2.54, .245, timber);
        face(sign * 1.368, 1.72, .255, .18, 3.13, .202, timber);
        face(sign * 6.94, 2.84, .418, .18, .56, .24, iron);
        face(sign * 6.94, 2.85, .545, .152, .361, .086, 0xffd489, LIGHT);
      }
    }
    // Break the canvas into a gently rounded slope and a hanging valance.
    const x = i === 1 ? -3.32 : 0, width = i === 1 ? 3.84 : 14.24;
    const reach = i === 1 ? 1.94 : 2.49;
    face(x, 4.01, reach * .437, width, .109, Math.hypot(reach * .88, .685), white, CANVAS, Math.atan(.685 / (reach * .88)));
    face(x, 3.53, reach * .938, width, .11, Math.hypot(reach * .144, .32), white, CANVAS, Math.atan(.32 / (reach * .144)));
    face(x, 3.18, reach, width, .453, .096, white, CANVAS);
    face(x, 3.31, reach - .109, width, .091, .105, timber);
  }
  part(0, 5.674, 6.22, 8.09, 1.59, .513, sand);
  part(0, 6.43, 6.22, 6.94, .39, .51, sand);
  part(0, 5.707, 6.524, 7.74, 1.391, .172, wine, BISTRO);
  part(0, 6.494, 6.503, 6.77, .246, .128, wine);
  // Slatted bench and chalk menu.
  for (const x of [-5.58, -2.85]) {
    part(x, .265, 7.14, .094, .42, .51, iron);
    part(x, .69, 6.91, .077, .57, .091, iron);
  }
  for (let j = 0; j < 3; j++) {
    part(-4.22, .477, 6.99 + j * .16, 3.02, .07, .145, 0xad6e3e, TIMBER);
    part(-4.22, .612 + j * .146, 6.86, 3.02, .128, .075, 0xb07645, TIMBER);
  }
  for (const sign of [-1, 1]) part(-6.98, 1.017, 8.214 + sign * .315, 1.28, 1.96, .13, timber, 0, 0, sign * -.309);
  part(-6.98, 1.014, 8.62, 1.093, 1.684, .062, iron, 0, 0, -.309);
  for (let j = 0; j < 5; j++) part(-6.98, 1.573 - j * .257, 8.516 + j * .082, j % 2 ? .54 : .768, .055, .029, j ? sand : white);
  // Bistro table with folded napkins, two chairs and a flanking planter.
  round(3.91, .415, 8.12, .099, .71, iron);
  round(3.91, .78, 8.12, .86, .06, 0xd7b683);
  for (const sign of [-1, 1]) {
    const x = 3.91 + sign * .76;
    part(x, .47, 8.12, .46, .08, .465, timber);
    for (const z of [7.94, 8.3]) part(x, .25, z, .412, .39, .053, iron);
    part(x + sign * .214, .695, 8.12, .042, .46, .46, timber, TIMBER);
    part(3.91 + sign * .245, .82, 8.12, .163, .02, .22, white);
  }
  for (const [x, z] of [[6.83, 7.41], [8.395, -5.69]]) {
    round(x, .453, z, 1.16, .816, cornice);
    round(x, .853, z, 1.256, .19, 0x92563d);
    shrub(x, 1.233, z, 1.31);
    shrub(x, 1.871, z, 1.102);
  }
}

function villa({ part, round, tree, shrub, condenser }: Model, open: boolean) {
  part(0, -.24, 0, 20, .48, 20, 0x86a456);
  part(0, open ? -.035 : .021, 0, 16, .08, 15.91, 0xe7d9c4, PAVING);
  for (const sign of [-1, 1]) {
    part(9.71 * sign, .29, 0, .46, .65, 20, green);
    if (!open || sign < 0) part(0, .29, 9.71 * sign, 19.6, .65, .46, green);
    else for (const [x, w] of [[-7.9, 3.8], [-.3, 6], [7.6, 4.4]]) part(x, .29, 9.71, w, .65, .46, green);
  }
  for (const [x, z] of [[-8.6, 8], [-8.7, -8.7], [8.6, -8.5], [8.39, 8.29], [-8.6, -2.35]]) tree(x, z, .89);
  for (const [x, z] of [[-7.5, 4.6], [-7.3, 5.7], [-8, 6.5], [-6.2, 7.7], [-4.6, 8.19], [-3.5, 8.3], [3.3, 8.7],
    [5.4, 8.5], [7.8, .8], [7.5, 2.04], [7.7, 3.2], [8.4, 4.2], [8.2, 6.2]]) {
    if (!open || z < 7 || x < -6 || x > 5.5) shrub(x, .41, z, 1.07);
  }
  // L-shaped curtain walls, recessed upper storey and projecting shade slabs.
  for (const [x, z, w, d, h] of [[-4.76, -2.18, 4.46, 9.52, 6.55], [.37, -4, 5.86, 5.88, 7.24],
    [5.29, -4.6, 4.05, 4.72, 6.14], [5.29, -1.29, 4.05, 1.91, 3.34]]) {
    const bottom = open && x < -4 ? 3.2 : 0;
    part(x, (h + bottom) / 2, z, w, h - bottom, d, 0x62798a, GLASS);
    for (const u of [-1, 1]) for (const v of [-1, 1]) {
      part(x + u * w / 2, h / 2, z + v * d / 2, .125, h, .125, 0x3e4547);
    }
    part(x, 3.28, z, w + .37, .22, d + .42, white);
    if (h < 4) continue;
    part(x, h, z, w + .51, .28, d + .69, white);
    part(x, h + .14, z, w + .35, .065, d + .53, 0xb5b3aa);
    part(x, h + .18, z, w + .22, .04, d + .4, 0xe7e2d9);
    for (const y of [2.78, h - .65]) part(x, y, z, w + .069, .05, d + .069, 0x343f45);
  }
  for (const [x, z, w] of [[-4.75, 3.1, 4.99], [5.27, -.07, 4.36]]) {
    part(x, 3.3, z - .36, w, .25, .92, white);
    part(x, 4.17, z, w, .048, .052, slate);
    for (let i = 0; i <= 4; i++) part(x + (i / 4 - .5) * w, 3.79, z, .038, .8, .038, slate);
  }
  part(4.6, 3.65, -.59, 2.25, .56, .48, 0xbdb6a9);
  for (let i = 0; i < 6; i++) shrub(3.71 + i * .35, 3.98, -.59, .54);
  part(-5.3, 6.88, -.92, 2.33, .29, 2.58, slate);
  for (let k = -1; k <= 1; k++) part(-5.3 + k * .75, 7.03, -.92, .68, .18, 2.4, 0x557180, 0, 0, .08);
  condenser(-5.19, 6.75, -4.4, 1.65, 1.55);
  part(2.52, .081, 5.74, 8.91, .105, 3.97, white);
  part(2.52, .136, 5.74, 8.49, .05, 3.56, 0x32bed9, POOL);
  for (const z of [4.78, 5.3]) {
    for (const x of [6.43, 6.94]) part(x, .35, z, .05, .49, .05, steel);
    part(6.68, .59, z, .54, .05, .05, steel);
  }
  for (const x of [.43, 1.77, 3.11, 4.45]) {
    part(x, .12, 1.93, .421, .17, 1.16, 0x906749);
    part(x, .217, 2.12, .42, .057, .79, white);
    part(x, .338, 1.51, .42, .057, .52, white, 0, 0, .55);
    part(x, .47, 1.41, .32, .056, .15, sand, 0, 0, .55);
  }
  if (open) return;
  round(-5, .24, 4.76, .101, .36, 0x76513a);
  round(-5, .42, 4.76, .69, .036, 0xb88f66);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * .4;
    part(-5 + Math.sin(a) * .55, .173, 4.76 + Math.cos(a) * .61, .26, .225, .29, sand, 0, a);
  }
}

function shop({ part, condenser }: Model, open: boolean) {
  const brick = 0x975846, wood = 0x583a2b, pine = 0x355d46;
  const bottom = open ? 5 : 0;
  part(0, 6.05 + bottom / 2, 0, 15.6, 12.1 - bottom, 9.6, brick, BRICK);
  if (!open) part(0, .21, 0, 15.83, .42, 9.83, 0x7d4835);
  part(0, 11.84, 0, 15.95, .29, 9.95, 0x774230);
  part(0, 12.12, 0, 15.54, .13, 9.54, 0x97918b, PAVING);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, sin = Math.sin(a), cos = Math.cos(a);
    const length = i % 2 ? 9.6 : 15.6, depth = i % 2 ? 7.8 : 4.8;
    function face(u: number, y: number, v: number, w: number, h: number, d: number, paint: number, skin = 0, pitch = 0) {
      part(cos * u + sin * (depth + v), y, cos * (depth + v) - sin * u, w, h, d, paint, skin, a, pitch);
    }
    face(0, 12.32, -.14, length, .44, .31, brick, BRICK);
    face(0, 12.56, -.14, length + .13, .13, .42, 0x7e4935);
    function windowAt(u: number, y: number) {
      face(u, y, .06, 1.61, 2.96, .14, wood);
      face(u, y, .141, 1.31, 2.66, .05, 0x30414d, WINDOW);
      face(u, y - 1.5, .17, 1.79, .18, .45, sand);
      face(u, y + 1.53, .07, 1.78, .19, .23, 0x874936);
    }
    const n = i % 2 ? 3 : 5;
    for (let j = 0; j < n; j++) windowAt((j - (n - 1) / 2) * 2.8, 8.93);
    if (i >= 2) {
      for (const sign of [-1, 1]) windowAt(sign * length * .31, 3.29);
      face(length * .46, 5.8, .13, .13, 11.6, .15, steel);
    } else {
      for (const side of i ? [0] : [-1, 1]) {
        const u = side * 4.28, w = i ? 7.58 : 5.08;
        if (!open || i !== 0) {
          face(u, 2.72, .29, w, 4.1, .53, wood);
          face(u, 2.72, .6, w - .24, 3.96, .08, 0xffffff, BOOKS);
        }
        face(u, .55, .29, w + .18, .21, .71, sand);
        face(u, 5.63, .99, w + .48, .13, 2.12, 0x496b51, 0, .49);
        face(u, 4.96, 1.9, w + .48, .42, .11, pine);
        face(u, 6.16, .09, w + .58, .09, .18, pine);
      }
    }
    if (i % 2 === 0 && !(open && i === 0)) {
      face(0, 2.4, .11, 2.39, 4.8, .27, pine);
      face(0, 3.07, .27, 1.86, 2.36, .09, 0x354453, WINDOW);
      face(0, .12, .43, 2.69, .24, .96, sand);
      face(.81, 1.9, .34, .065, .54, .13, 0xc49958);
      face(0, 4.97, .14, 2.31, .42, .29, wood);
    }
  }
  for (const [x, z, width, yaw] of [[-7.52, 6.99, 2.86, .62], [4.85, 7.3, 4.36, -.05],
    [8.84, 3.37, 3, 1.57], [8.8, -2.84, 3, 1.57]]) {
    part(x, 1.11, z, width, 1.92, .89, 0xffffff, BOOKS, yaw);
    for (const y of [.23, 1.12, 2.03]) part(x, y, z, width + .12, .11, 1.02, wood, 0, yaw);
    for (const i of [-1, 1]) part(x + Math.cos(yaw) * i * width / 2, 1.05, z - Math.sin(yaw) * i * width / 2,
      .13, 2.13, 1.02, wood, 0, yaw);
  }
  part(-2.04, 1.25, 6.89, 1.66, 2.39, .21, 0x324135, 0, .32, -.17);
  for (let i = 0; i < 4; i++) {
    part(-2.01, 1.94 - i * .34, 7.17 - i * .059, i === 1 ? .63 : 1.12, .077, .04, 0xe7d2a4, 0, .32);
  }
  condenser(-4.64, 12.25, -2.49, 3.59, 1.96);
}

function tower({ part, tree, condenser }: Model, open: boolean) {
  part(0, -.065, 0, 20, .13, 20, 0xcac6bd, PAVING);
  for (const [x, z, w, d, h] of [[.225, -1.68, 12.45, 7.24, 22.05], [-2.665, 4.6, 6.71, 5.26, 18.52]]) {
    if (open && x > 0) {
      part(-2.66, 1.24, z, 6.48, 2.48, d - .32, 0xb1926c, GLASS);
      part(5.85, 1.24, z, .92, 2.48, d - .32, 0xb1926c, GLASS);
    } else part(x, 1.24, z, w - .32, 2.48, d - .32, 0xb1926c, GLASS);
    part(x, (h + 2.55) * .5, z, w, h - 2.55, d, 0x92b0c7, CURTAIN);
    part(x, 2.47, z, w + .21, .22, d + .21, steel);
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= 5; i++) {
        const u = x + w * (i / 5 - .5);
        if (!(open && x > 0 && sign > 0 && u > .65 && u < 5.4)) part(u, 1.22, z + d * sign / 2, .15, 2.44, .15, slate);
      }
      for (let i = 1; i < 4; i++) part(x + w * sign / 2, 1.22, z + d * (i / 4 - .5), .15, 2.44, .15, slate);
    }
    for (const y of [4.315, h - 1.765, h]) part(x, y, z, w + .14, .093, d + .14, slate);
    part(x, h + .09, z, w + .04, .16, d + .04, 0xa2a6a6, PAVING);
    for (const sign of [-1, 1]) {
      part(x + sign * w / 2, h + .22, z, .13, .33, d, steel);
      part(x, h + .22, z + sign * d / 2, w, .33, .13, steel);
    }
  }
  for (const x of [-5.59, .26]) part(x, 19.04, 4.7, .56, .64, 4.89, green);
  part(-2.72, 19.04, 6.8, 5.73, .64, .62, green);
  for (let i = 0; i < 4; i++) part(-4.6 + i * 1.51, 18.98, 4.41, .61, .49, .65, sand);
  condenser(4.05, 22.25, -2.36, 2.13, 1.91);
  condenser(4.05, 22.25, -.32, 2.13, 1.91);
  condenser(-3.24, 22.25, -3.39, 3.37, 1.55);
  condenser(-3.45, 22.25, -.03, 1.85, 1.36);
  for (const offset of [0, .28]) {
    part(.8, 22.36, -3.93 + offset, 4.49, .14, .13, steel);
    part(2.28 + offset, 22.36, -1.74, .11, .13, 4.53, steel);
  }
  // The curved glass lobby sits in the inside corner of the two towers.
  if (!open) for (let i = 0; i < 3; i++) part(2.94, .06 + .087 * i, 4.17, 4.52 - i * .31, .092, 4.52 - i * .31, sand);
  for (let j = 0; j < 12; j++) {
    const angle = (j + .5) * Math.PI / 24, yaw = Math.PI / 2 - angle;
    const a = Math.cos(angle), b = Math.sin(angle);
    if (!open) part(.7 + a * 3.49, 1.36, 1.94 + b * 3.49, .46, 2.22, .074, 0x57798b, LOBBY, yaw);
    part(.7 + a * 2.17, 2.55, 1.94 + b * 2.17, .61, .17, 4.35, 0x69818d, 0, yaw);
    part(.7 + a * 4.35, 2.58, 1.94 + b * 4.35, .59, .24, .12, 0xcacccd, 0, yaw);
  }
  for (const [x, z, s] of [[-8.3, 8.45, 1], [8.44, -7.7, 1.1], [7.95, -1, .73], [-.9, 8.79, .65],
    [-4.83, 8.78, .6], [-8, -7.41, .84], [7.79, 4.59, .66]]) {
    part(x, .12, z, s * 1.68, .25, s * 1.63, 0x575e44);
    tree(x, z, s);
  }
  for (const [x, z] of [[-5.8, 9.12], [3.22, 9.1], [8.49, 8.2], [9.2, 2.85], [9.2, -4.32]]) {
    if (open && x === 3.22) continue;
    part(x, .8, z, .073, 1.6, .073, slate);
    part(x, 1.71, z, .14, .22, .14, 0xffdb94, LIGHT);
  }
}

export function createDetailGeometry(kind: DetailKind, walkable = false, mirrored = false) {
  const builder = model();
  ({ villa, shop, tower, cottage, bistro })[kind](builder, walkable);
  const geometry = builder.finish(kind);
  if (mirrored) {
    // InstancedMesh cannot use a negative scale. Reflect the prototype once
    // and restore its triangle winding instead of mirroring individual lots.
    geometry.scale(-1, 1, 1);
    if (kind === 'bistro') {
      const uv = geometry.getAttribute('surface');
      for (let i = 0; i < uv.count; i++) if (uv.getZ(i) === BISTRO) uv.setX(i, 1 - uv.getX(i));
    }
    const indices = geometry.index!.array;
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i];
      indices[i] = indices[i + 2];
      indices[i + 2] = a;
    }
  }
  return geometry;
}

// Surface coordinates are in facade units. The derivative-based fade suppresses
// shimmering between frames when the camera moves close to a grazing angle.
export function createDetailMaterial(night: THREE.IUniform<number>) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.uniforms.cityNight = night;
    shader.vertexShader = `
      attribute vec3 surface;
      attribute float electric;
      varying vec3 vSurface;
      flat out float vPower;
      flat out float vBuilding;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vSurface = surface;
      vPower = electric;
      vBuilding = dot(instanceMatrix[3].xz, vec2(7.43, 13.87));
    `);
    shader.fragmentShader = `
      uniform float cityNight;
      varying vec3 vSurface;
      flat in float vPower;
      flat in float vBuilding;
      float cellRandom(vec2 cell) {
        return fract(sin(dot(cell, vec2(47.06, 21.52)) + vBuilding) * 43758.54);
      }
      // Hand-lettered raised sign, in its own normalized face coordinates.
      // The six glyphs share the same stroke width and do not need a font atlas.
      float bistroSign(vec2 uv) {
        vec2 st = (uv - .5) * vec2(7.5, 1.48);
        float letter = floor(st.x) + 3.;
        float x = fract(st.x) - .5, y = st.y;
        if (letter < 0. || letter > 5. || abs(y) > .52) return 1.;
        float stem = abs(x + .273);
        float bowl = abs(length(vec2(max(0.,x - .018),abs(y) - .23)) - .23);
        if (letter == 0.) return min(stem, max(bowl,-x-.273));
        if (letter == 1.) return min(abs(x),max(abs(x)-.21,abs(abs(y)-.46)));
        if (letter == 2.) {
          // Open the outer quadrant of each bowl far enough that a filtered
          // shop sign still reads as S, even at street-view pixel sizes.
          float arc = abs(length(vec2(x,abs(y)-.23)) - .23);
          return max(arc,min(sign(y)*x+.018, .412-abs(y)));
        }
        if (letter == 3.) return min(abs(x),max(abs(x)-.307,abs(y-.46)));
        if (letter == 4.) return min(stem,min(max(max(bowl,-x-.273),-y),max(y,abs(x+.67*y))));
        return abs(length(vec2(x,max(.0,abs(y)-.19))) - .27);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 uv = vSurface.xy;
      float kind = floor(vSurface.z + .5);
      float pixel = max(.001, max(fwidth(uv.x), fwidth(uv.y)));
      float fine = 1. - smoothstep(.16, .69, pixel);
      vec3 warmth = vec3(1., .62, .29) * cityNight * vPower;
      if (kind == ${GLASS}. || kind == ${CURTAIN}. || kind == ${WINDOW}.) {
        bool tower = kind == ${CURTAIN}.;
        bool framed = kind == ${WINDOW}.;
        vec2 bay = tower ? vec2(.596, 1.765) : framed ? vec2(.655, .887) : vec2(1.13, 3.23);
        vec2 cell = uv / bay;
        vec2 edge = abs(fract(cell) - .5) * bay;
        vec2 light = smoothstep(vec2(.003), vec2(.056 + pixel * .4), .5 * bay - edge);
        float mask = mix(.87, light.x * light.y, fine);
        float tone = cellRandom(floor(cell));
        float reveal = smoothstep(.04, .24, fract(cell.y));
        float sky = tower ? smoothstep(.0, 15., uv.y) : smoothstep(0.,6.,uv.y);
        float reflection = 1. - abs(dot(normalize(vViewPosition), normalize(vNormal)));
        vec3 pane = diffuseColor.rgb * (.43 + .74 * sky + .54 * tone);
        if (tower) {
          float silhouette = 1. - smoothstep(.0,.37,uv.y - 2. - 6.5 * cellRandom(vec2(floor(uv.x/2.1), .4)));
          pane = mix(pane, vec3(.083,.064,.057) + .08 * tone, silhouette * .47);
        }
        pane += vec3(.12,.16,.18) * reflection * reflection;
        pane *= mix(1., .55 + .45 * reveal, fine);
        if (!tower && !framed) {
          float curtain = 1. - smoothstep(.72,.79,uv.x);
          float pleat = .44 + .095 * sin(uv.x * 47.);
          pane = mix(pane, vec3(1.,.89,.81) * pleat, curtain * .72);
          pane += vec3(.054,.049,.043) * smoothstep(.75, .88, fract(cell.y));
        }
        diffuseColor.rgb = mix(vec3(.029, .042, .057), pane, mask);
        float lit = mix(.14, step(.52, tone) * (.28 + tone * .58), fine);
        totalEmissiveRadiance += warmth * lit * mask;
      } else if (kind == ${BRICK}. || kind == ${PAVING}.) {
        bool brick = kind == ${BRICK}.;
        vec2 cell = brick ? uv * vec2(2.1, 4.2) : uv;
        if (brick) cell.x += mod(floor(cell.y), 2.) * .5;
        float joint = max(abs(fract(cell.x) - .5), abs(fract(cell.y) - .5));
        float fade = 1. - smoothstep(.035, .4, pixel);
        diffuseColor.rgb *= 1. + fade * (cellRandom(floor(cell)) - .5) * .31;
        diffuseColor.rgb += (brick ? .117 : -.113) * fade * smoothstep(brick ? .372 : .43,.493,joint);
      } else if (kind == ${BOOKS}.) {
        float shelf = floor(uv.y);
        vec2 cell = vec2(uv.x * 4.8 + shelf * .52, uv.y);
        float seed = cellRandom(floor(cell));
        float top = .60 + .34 * seed;
        vec3 book = mix(vec3(.084,.145,.12), vec3(.48,.255,.102), seed);
        if (seed < .15) book = vec3(.54,.44,.28);
        if (seed > .8) book = vec3(.162,.069,.056);
        if (fract(cell.y) > top || fract(cell.x) < .078) book = vec3(.051,.022,.015);
        if (abs(fract(cell.y) - top + .13) < .03) book *= 2.3;
        if (fract(cell.y) < .10) book = vec3(.15,.077,.032);
        diffuseColor.rgb = mix(vec3(.22,.133,.069), book, 1. - smoothstep(.04, .34, pixel));
      } else if (kind == ${POOL}.) {
        float wave = sin(uv.x * 14. + sin(uv.y * 10.)) + cos(uv.y * 12. - uv.x * 4.);
        diffuseColor.rgb += fine * .085 * pow(abs(wave * .5), 4.);
        totalEmissiveRadiance += vec3(.0,.21,.26) * cityNight * vPower;
      } else if (kind == ${LOBBY}.) {
        float pane = smoothstep(.003,.035,uv.x);
        diffuseColor.rgb *= pane * (.67 + .91 * uv.y);
        totalEmissiveRadiance += warmth * pane * .66;
      } else if (kind == ${LIGHT}.) {
        totalEmissiveRadiance += 1.65 * warmth;
      } else if (kind == ${SIDING}. || kind == ${TIMBER}.) {
        vec2 p = kind == ${SIDING}. ? uv : uv.yx;
        float board = p.y * 3.74;
        float seam = abs(fract(board) - .5);
        float grain = sin(p.y * 56. + 2.5 * sin(p.x*3.1));
        float amount = 1. - smoothstep(.034,.256,pixel);
        diffuseColor.rgb *= 1. + amount * (.047 * grain - .24 * smoothstep(.37,.49,seam)
          + .109 * (cellRandom(vec2(floor(board),1.))-.5));
      } else if (kind == ${SHINGLE}.) {
        vec2 cell = uv * vec2(1.37,2.4);
        cell.x += .5 * mod(floor(cell.y),2.);
        float row = abs(fract(cell.y)-.5);
        float joint = abs(fract(cell.x)-.5);
        float amount = 1. - smoothstep(.044,.412,pixel);
        float tone = cellRandom(floor(cell))-.5;
        diffuseColor.rgb *= .93 + amount * (.42*tone + .16*fract(cell.y)
          - .42*smoothstep(.35,.47,row) - .29*smoothstep(.447,.49,joint));
      } else if (kind == ${BLOSSOMS}.) {
        vec2 p = uv * 5.;
        p.x += .71 * floor(p.y);
        float seed = cellRandom(floor(p));
        float radius = length(fract(p)-.5);
        vec3 bloom = seed > .91 ? vec3(.92,.76,.53) : vec3(.76,.11,.14);
        float flower = step(.67,seed) * (1.-smoothstep(.21,.41,radius));
        vec3 leaves = diffuseColor.rgb * (.75 + seed * .72 - radius * .42);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(leaves,bloom,flower), fine);
      } else if (kind == ${CANVAS}.) {
        float stripe = fract(uv.x / 2.05);
        float band = smoothstep(.232,.25 + pixel * .18,abs(stripe - .5));
        diffuseColor.rgb = mix(vec3(.54,.048,.051),vec3(.953,.846,.653),mix(.5,band,fine));
        diffuseColor.rgb *= .928 + .068 * sin(uv.x * 6.13) * fine;
      } else if (kind == ${STUCCO}.) {
        float fade = 1. - smoothstep(.018,.075,pixel);
        diffuseColor.rgb *= 1. + .117 * fade * (cellRandom(floor(uv*47.))-.5);
      } else if (kind == ${BISTRO}.) {
        float edge = max(abs(uv.x-.5),abs(uv.y-.5));
        float ink = (1.-smoothstep(.04,.081 + pixel,bistroSign(uv))) * (1.-smoothstep(.05,.19,pixel));
        float trim = smoothstep(.46,.484,edge);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.96,.77,.44),max(ink,trim));
        totalEmissiveRadiance += warmth * (.12 + 1.4*ink);
      }
    `);
  };
  return material;
}
