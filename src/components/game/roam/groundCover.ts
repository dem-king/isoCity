import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { terrainLevel, TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { cameraFloorLevel } from './camera';
import { onBank } from './riverBank';
import { footpathCells } from './vegetation';

type Kind = 'grass' | 'oats' | 'flowers' | 'reeds';
const TAU = Math.PI * 2;
const reach = 20;

// Bake thin curved leaves and seed heads into reusable cutouts. A
// clump has three crossed, slightly splayed fans so it reads from overhead
// as well as at eye height. The roots are darker where the leaves overlap.
const textures = new Map<Kind, THREE.DataTexture>();
function blades(kind: Kind) {
  const cached = textures.get(kind);
  if (cached) return cached.clone();
  const size = 256, data = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 100;
    data[i + 1] = 139;
    data[i + 2] = 57;
  }
  let seed = 7945;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function dab(x: number, y: number, w: number, h: number, r: number, g: number, b: number) {
    const u = size * (.5 + x / 3.8), v = size * (y + .24) / 1.86;
    const rx = w * size / 3.8, ry = h * size / 1.86;
    for (let j = Math.max(0, Math.floor(v - ry)); j <= Math.min(size - 1, v + ry); j++) {
      for (let i = Math.max(0, Math.floor(u - rx)); i <= Math.min(size - 1, u + rx); i++) {
        if (((i - u) / rx) ** 2 + ((j - v) / ry) ** 2 > 1) continue;
        const k = 4 * (j * size + i);
        data[k] = r;
        data[k + 1] = g;
        data[k + 2] = b;
        data[k + 3] = 255;
      }
    }
  }
  for (let i = 0; i < 53; i++) {
    const root = (rand() - .5) * 1.76;
    const bend = .4 * root + (rand() - .5) * 1.22;
    const stalk = i < 2 && kind !== 'grass';
    const width = stalk ? (kind === 'reeds' ? .027 : .011) : .012 + .017 * rand();
    const height = stalk ? 1.14 + i * .19 : .32 + .85 * rand() - .24 * Math.abs(bend);
    const dry = rand(), light = .81 + .31 * rand();
    for (let j = 0; j <= 190; j++) {
      const t = j / 190;
      const x = root + bend * t * t;
      const y = -.23 + (height + .23) * t + .26 * Math.abs(bend) * Math.sin(Math.PI * t);
      const shade = light * (.39 + .67 * Math.max(t, .14));
      dab(x, y, width * (stalk ? 1 : 1 - t ** 3), .011, (115 + 45 * dry) * shade, (155 + 27 * dry) * shade, 85 * shade);
    }
    const tip = root + bend;
    if (stalk && kind === 'reeds') {
      dab(tip, height + .07, .039, .107, 108, 72, 39);
      dab(tip + .012, height + .09, .016, .081, 159, 117, 59);
    } else if (stalk && kind === 'oats') {
      for (let j = 0; j < 11; j++) {
        dab(tip + bend * .011 * j + .015 * (j % 2), height + .02 * j, .023, .033, 212, 193, 113);
      }
    } else if (stalk) {
      for (let j = 0; j < 6; j++) {
        const a = TAU * j / 6;
        dab(tip + .065 * Math.cos(a), height + .047 * Math.sin(a), .047, .035, 255, 242, 195);
      }
      dab(tip, height, .048, .042, 232, 174, 56);
    }
  }
  const map = new THREE.DataTexture(data, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  textures.set(kind, map);
  return map.clone();
}

const fade = `
  #include <begin_vertex>
  float d = distance(cameraPosition, instanceMatrix[3].xyz);
  transformed *= 1. - smoothstep(.72 * tuftRange, tuftRange, d);
`;

export function tuftGeometry() {
  const pos: number[] = [], uv: number[] = [], normals: number[] = [], index: number[] = [];
  for (let i = 0; i < 3; i++) {
    const angle = i * TAU / 3;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    for (const v of [0, 1]) for (const u of [0, 1]) {
      const run = (u - .5) * 3.8, lean = .015 + v * (.57 + .15 * i);
      pos.push(run * dx - lean * dz, (1.86 * v - .24) * (1.1 - i * .13), run * dz + lean * dx);
      uv.push(u, v);
      normals.push(.21 * run * dx, 1, .21 * run * dz);
    }
    const p = i * 4;
    index.push(p, p + 1, p + 3, p, p + 3, p + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

export function tuftMaterial(kind: Kind) {
  const material = new THREE.MeshLambertMaterial({
    map: blades(kind), side: THREE.DoubleSide, alphaTest: .38,
  });
  material.onBeforeCompile = shader => {
    // Thin the meadow progressively, without transparency or a moving hard
    // ring. Both sides of a translucent blade receive the same skylight.
    if (kind !== 'reeds') {
      shader.vertexShader = 'attribute float tuftRange;\n' + shader.vertexShader.replace('#include <begin_vertex>', fade);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
      #include <normal_fragment_begin>
      normal *= faceDirection;
    `);
  };
  material.customProgramCacheKey = () => kind === 'reeds' ? 'reeds' : 'grass-fade';
  return material;
}

function batch(kind: Kind, capacity: number) {
  const geo = tuftGeometry();
  const range = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
  geo.setAttribute('tuftRange', range.setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.InstancedMesh(geo, tuftMaterial(kind), capacity);
  mesh.name = 'Meadow ' + kind;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // culled per tile below
  mesh.visible = false;
  mesh.count = 0;
  return { mesh, range };
}

// Shared transforms keep the contact shade directly under each root. Ease
// it off in the distance as the grass tips become smaller than a pixel.
function rootShade(grass: ReturnType<typeof batch>) {
  const geometry = new THREE.PlaneGeometry(3.9, 3.9).rotateX(-Math.PI / 2);
  geometry.setAttribute('tuftRange', grass.range);
  const material = new THREE.MeshBasicMaterial({
    color: 0x15260f, transparent: true, opacity: .34, depthWrite: false,
    polygonOffset: true, polygonOffsetUnits: -2,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float tuftRange;\nvarying vec3 vRoot;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', fade + '\nvRoot = vec3(uv, 1. - .67 * smoothstep(.7, 5., d));');
    shader.fragmentShader = 'varying vec3 vRoot;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      diffuseColor.a *= vRoot.z * (1. - smoothstep(.04, .5, length(vRoot.xy - .5)));
    `);
  };
  const mesh = new THREE.InstancedMesh(geometry, material, 0);
  mesh.instanceMatrix = grass.mesh.instanceMatrix;
  mesh.name = 'Meadow shade';
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

export function createGroundCover() {
  const group = new THREE.Group();
  const grass = batch('grass', 7600), oats = batch('oats', 880), flowers = batch('flowers', 320);
  const patches = [grass, oats, flowers];
  for (const { mesh } of patches) group.add(mesh);
  const shade = rootShade(grass);
  group.add(shade);
  const eye = new THREE.Vector3(), rotation = new THREE.Quaternion();
  const matrix = new THREE.Matrix4(), projection = new THREE.Matrix4(), tint = new THREE.Color();
  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere();
  let grid: Tile[][] = [], dirty = true, wasMobile = false;

  function populate(camera: THREE.PerspectiveCamera, mobile: boolean) {
    const radius = mobile ? 13 : reach;
    if (!grid.length || eye.y > radius + 2) return;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(projection, camera.matrixWorldInverse));
    const col = Math.floor(eye.x) - radius - 1, row = Math.floor(eye.z) - radius - 1;
    const size = radius * 2 + 3;
    const paths = footpathCells(grid, { x: col, y: row, size });
    const open = (x: number, z: number) => {
      const tile = grid[z]?.[x];
      return (tile?.building.type === 'grass' || tile?.building.type === 'tree') && tile.zone === 'none' && !tile.terrainWater && !tile.elevated &&
        !tile.terrainSpan && !tile.roadEdgeId && !tile.hasRailOverlay && terrainLevel(tile) <= 7 && !paths.has(z * grid.length + x);
    };
    const cells: { x: number; z: number; distance: number }[] = [];
    for (let z = Math.max(0, row); z < Math.min(grid.length, row + size); z++) {
      for (let x = Math.max(0, col); x < Math.min(grid.length, col + size); x++) {
        if (!open(x, z)) continue;
        sphere.center.set(x, terrainLevel(grid[z][x]) * TERRAIN_STEP_3D, z);
        const distance = sphere.center.distanceTo(eye);
        sphere.radius = 1.25 + .07 * distance;
        if (distance <= radius + 1.25 && frustum.intersectsSphere(sphere)) cells.push({ x, z, distance });
      }
    }
    cells.sort((a, b) => a.distance - b.distance);
    for (const { x, z, distance } of cells) {
      // Independent, repeatable seeds for each patch. Moving the camera or
      // placing a house cannot reshuffle the tufts on surrounding parcels.
      const dense = mobile ? 10 : 17;
      const clumps = distance < 3.8 ? dense * 3 : dense;
      for (let i = 0; i < clumps; i++) {
        let seed = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(i + 1, 1274126177);
        const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const cx = x + rand() - .5, cz = z + rand() - .5;
        const warmth = rand(), scale = i < dense ? .017 + rand() * .026 : .01 + rand() * .015;
        const type = rand(), count = 2 + Math.floor(7 * rand());
        for (let k = 0; k < count; k++) {
          const limit = i < dense ? 2 + (radius - 2) * rand() ** 2.8 : .7 + 1.8 * rand();
          const px = cx + (rand() - .5) * .32, pz = cz + (rand() - .5) * .24;
          const angle = TAU * rand(), h = scale * (.66 + rand() * .57);
          const variant = rand(), light = .9 + .22 * rand();
          if (distance > limit + 1.25) continue;
          // The shoreline mesh displaces mixed land/water triangles. Leave
          // those to the reeds and keep roots on the regular terrain mesh.
          const nx = x + Math.sign(px - x), nz = z + Math.sign(pz - z);
          if (onBank(grid, x, z, nx, nz)) continue;
          // Patches spill over grass-to-grass boundaries but leave enough
          // clearance for their longest blades beside paved lots.
          const edgeX = Math.abs(px - x) > .4, edgeZ = Math.abs(pz - z) > .4;
          if ((edgeX && !open(nx, z)) || (edgeZ && !open(x, nz)) || (edgeX && edgeZ && !open(nx, nz))) continue;
          const { mesh, range } = variant < .38 && type < .14 ? oats : variant < .25 && type > .95 ? flowers : grass;
          if (mesh.count >= range.count * (mobile ? .3 : 1)) continue;
          const s = Math.sin(angle) * h, c = Math.cos(angle) * h;
          const ground = cameraFloorLevel(grid, px, pz) * TERRAIN_STEP_3D;
          const dx = (cameraFloorLevel(grid, px + .03, pz) * TERRAIN_STEP_3D - ground) / .03;
          const dz = (cameraFloorLevel(grid, px, pz + .03) * TERRAIN_STEP_3D - ground) / .03;
          matrix.set(c, 0, s, px, c * dx - s * dz, h, s * dx + c * dz, ground, -s, 0, c, pz, 0, 0, 0, 1);
          tint.setRGB(light * (.83 + warmth * .29), light, light * (1.12 - warmth * .18));
          mesh.setMatrixAt(mesh.count, matrix);
          mesh.setColorAt(mesh.count, tint);
          range.setX(mesh.count++, limit);
        }
      }
    }
  }

  function update(camera: THREE.PerspectiveCamera, mobile: boolean) {
    // The culling margin allows small camera movements without any CPU
    // regeneration or buffer uploads. The GPU still fades individual plants.
    if (!dirty && wasMobile === mobile && eye.distanceToSquared(camera.position) < .16 &&
        Math.abs(rotation.dot(camera.quaternion)) > .99955 && projection.equals(camera.projectionMatrix)) return false;
    dirty = false;
    wasMobile = mobile;
    eye.copy(camera.position);
    rotation.copy(camera.quaternion);
    projection.copy(camera.projectionMatrix);
    const previous = patches.some(p => p.mesh.visible);
    for (const { mesh } of patches) mesh.count = 0;
    populate(camera, mobile);
    shade.count = grass.mesh.count;
    shade.visible = shade.count > 0;
    for (const { mesh, range } of patches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor!, range]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
    return previous || patches.some(p => p.mesh.visible);
  }

  return { group, update, sync(next: Tile[][]) { grid = next; dirty = true; } };
}
