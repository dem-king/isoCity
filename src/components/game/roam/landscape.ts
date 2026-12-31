import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import { isPedestrianGateType, isVehicleGateType } from '@/games/isocity/types/orientation';
import { isFenceType } from '@/games/isocity/types/decorations';
import { getGroundMaterial } from '../groundMaterials';
import { connectsToRoad, isRoadType, ROAD_DIRECTION_OFFSETS, ROAD_TYPE_META, type RoadDirection, type RoadBuildingType } from '@/lib/roadTypes';
import { getAdjacentRail, isRailTile } from '@/components/game/railSystem';

const WATER_LEVEL = -0.055;
const DIRECTIONS = Object.keys(ROAD_DIRECTION_OFFSETS) as RoadDirection[];
const { lerp, smoothstep, clamp } = THREE.MathUtils;

// Only generate meshes for origins inside this square. Neighbour lookups
// still use the full city, including roads and lots across the boundary.
export type TileRegion = { x: number; y: number; size: number };

function hash(x: number, z: number, seed = 0): number {
  let k = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1274126177);
  k = Math.imul(k ^ (k >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, z: number, period = 0): number {
  const i = Math.floor(x), j = Math.floor(z);
  const u = smoothstep(x - i, 0, 1), v = smoothstep(z - j, 0, 1);
  const a = period ? i % period : i, b = period ? j % period : j;
  const c = period ? (i + 1) % period : i + 1, d = period ? (j + 1) % period : j + 1;
  return lerp(lerp(hash(a, b), hash(c, b), u), lerp(hash(a, d), hash(c, d), u), v);
}

// 平铺纹理只在创建场景时生成。草地用多尺度斑驳，水面用切线空间波纹法线。
function texture(size: number, pixel: (u: number, v: number) => number[]): THREE.DataTexture {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) data.set(pixel((i % size) / size, Math.floor(i / size) / size), i * 4);
  const map = new THREE.DataTexture(new Uint8Array(data.buffer), size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// 同材质地面合并成索引网格，街道的细线和斑马线都不单独产生 draw call。
class Surface {
  positions: number[] = [];
  colors: number[] = [];
  uv: number[] = [];
  indices: number[] = [];
  private color = new THREE.Color();

  vertex(x: number, y: number, z: number, tint: THREE.Color | number) {
    const index = this.positions.length / 3;
    this.positions.push(x, y, z);
    this.color.set(tint);
    this.colors.push(this.color.r, this.color.g, this.color.b);
    this.uv.push(x, z);
    return index;
  }

  rect(x: number, z: number, w: number, d: number, y: number, tint: number) {
    const i = this.vertex(x - w / 2, y, z - d / 2, tint);
    this.vertex(x - w / 2, y, z + d / 2, tint);
    this.vertex(x + w / 2, y, z + d / 2, tint);
    this.vertex(x + w / 2, y, z - d / 2, tint);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  mesh(material: THREE.Material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    return mesh;
  }
}

type Instance = [x: number, y: number, z: number, width: number, height: number, depth: number, color: number];

function instances(group: THREE.Group, rows: Instance[], geometry: THREE.BufferGeometry, material: THREE.Material) {
  const mesh = new THREE.InstancedMesh(geometry, material, rows.length);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  rows.forEach(([x, y, z, w, h, d, color], i) => {
    mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
    mesh.setColorAt(i, tint.setHex(color));
  });
  group.add(mesh);
  return mesh;
}

// 在疏密不同的远景网格上估算每个顶点距岸边的实际距离。陆侧压缓山坡，水侧渐变为深水。
function shoreDistances(axis: number[], wet: Uint8Array) {
  const width = axis.length;
  const result = new Float32Array(wet.length).fill(Infinity);
  const visit = (i: number, j: number, step: number) => {
    result[i] = Math.min(result[i], step + (wet[i] === wet[j] ? result[j] : 0));
  };
  for (const dir of [1, -1]) {
    const start = dir > 0 ? 0 : width - 1;
    for (let z = start; z >= 0 && z < width; z += dir) {
      for (let x = start; x >= 0 && x < width; x += dir) {
        const i = z * width + x;
        if (x !== start) visit(i, i - dir, (axis[x] - axis[x - dir]) * dir);
        if (z !== start) visit(i, i - dir * width, (axis[z] - axis[z - dir]) * dir);
      }
    }
  }
  return result;
}

export function createGround(grid: Tile[][]): THREE.Group {
  const group = new THREE.Group();
  const n = grid.length;
  const water = new Uint8Array(n * n);
  for (const row of grid) for (const { x, y, building: { type } } of row) {
    if (type === 'water' || type === 'bridge' || type === 'pier_large') water[y * n + x] = 1;
    if (type === 'marina_docks_small') {
      const { width, height } = getBuildingSize(type);
      for (let i = x; i < x + width; i++) for (let j = y; j < y + height; j++) water[j * n + i] = 1;
    }
  }

  // 同一张地表跨过城市边界。城内逐格采样，向外逐渐降低网格密度，河口向山谷延伸。
  const apron: number[] = [];
  for (let r = 1; r < 320; r += Math.max(1, Math.floor(r / 15))) apron.push(r);
  const axis = [...apron.map(d => -d).reverse(), ...grid.map((_, i) => i), ...apron.map(d => n - 1 + d)];
  const land = new Surface(), lake = new Surface();
  const pines: Instance[] = [], stones: Instance[] = [];
  const meadow = new THREE.Color(0x699764), straw = new THREE.Color(0xb7be73);
  const forest = new THREE.Color(0x426e4e), stone = new THREE.Color(0xa6a597);
  const deep = new THREE.Color(0x226481), shoal = new THREE.Color(0x52aca8);
  const tint = new THREE.Color();
  const distance = (x: number, z: number) => Math.max(0, -x, -z, x - n + 1, z - n + 1);
  const mask = new Uint8Array(axis.length ** 2);
  let k = 0;
  for (const z of axis) for (const x of axis) {
    const r = distance(x, z);
    const bend = r * 0.43 * (noise(x / 14, z / 14) - 0.5);
    const col = clamp(Math.round(x + bend), 0, n - 1), row = clamp(Math.round(z - bend), 0, n - 1);
    mask[k++] = r < 14 + 16 * noise(x / 22, z / 22) ? water[row * n + col] : 0;
  }
  const shore = shoreDistances(axis, mask);
  for (const z of axis) for (const x of axis) {
    const i = land.positions.length / 3;
    const r = distance(x, z), wet = mask[i];
    const patch = noise(x / 5 + 6, z / 5);
    const ridge = noise(x / 29, z / 29) * 0.71 + noise(x / 15, z / 15) * 0.25 + 0.04 * patch;
    // 山脊的最大仰角低于漫游相机的最小仰角 (10°)，沿地图边缘旋转时避免穿山。
    const hills = Math.max(0, Math.min(115, r) - 1) * (0.014 + 0.13 * smoothstep(ridge, 0.21, 0.87)) * smoothstep(r, 1, 18);
    const y = wet ? -0.12 : hills * smoothstep(shore[i], 1, 21) * (1 - smoothstep(r, 85, 180));
    tint.copy(meadow).lerp(straw, 0.52 * patch + 0.16 * hash(x, z));
    tint.lerp(forest, smoothstep(r, 0, 20) * (0.92 - 0.46 * patch)).lerp(stone, smoothstep(y, 5, 15));
    const index = land.vertex(x, y, z, tint);
    const shallows = 0.66 * (1 - smoothstep(shore[i], 0, 3.8)) + 0.24 * patch;
    lake.vertex(x, WATER_LEVEL, z, tint.copy(deep).lerp(shoal, wet ? shallows : 1));

    // 用地形三角形内插树根高度，镜头降低时树林仍紧贴坡地。
    if (r > 1 && r <= 28 && !wet && patch > 0.29 && hash(x, z, 17) < 0.55) {
      const left = land.positions[(index - 1) * 3 + 1], up = land.positions[(index - axis.length) * 3 + 1];
      if (left < 0 || up < 0) continue;
      const u = hash(x, z, 87), v = hash(x, z, 37) * (1 - u);
      const h = Math.min(0.27 + 0.58 * hash(x, z, 36), 0.135 * r);
      const radius = h * 0.35;
      pines.push([x - u, y + u * (left - y) + v * (up - y) + h * 0.44, z - v,
        radius, h, radius, hash(x, z, 71) < 0.5 ? 0x325d42 : 0x467c4b]);
    }
  }

  // 水陆混合的三角形沿等高线插入一圈浅色沙岸，避免方格湖岸和悬空边缘。
  const edges = new Map<number, [number, number]>();
  const bank = (a: number, b: number) => {
    const i = mask[a] ? b : a, j = mask[a] ? a : b;
    const key = i * mask.length + j;
    let pair = edges.get(key);
    if (!pair) {
      const x = land.positions[i * 3], z = land.positions[i * 3 + 2];
      const dx = land.positions[j * 3] - x, dz = land.positions[j * 3 + 2] - z;
      const t = 0.2 + 0.21 * noise(x + dx / 2, z + dz / 2);
      const tx = x + dx * (t + 0.205), tz = z + dz * (t + 0.205);
      pair = [
        land.vertex(x + dx * t, -0.009, z + dz * t, 0xd6c694),
        land.vertex(tx, -0.048, tz, 0xaaa47e),
      ];
      edges.set(key, pair);
      if (hash(i, j, 61) < 0.19) {
        const s = 0.035 + 0.058 * hash(i, j, 253);
        stones.push([tx, -0.043, tz, s, s * 0.55, s * 0.78, hash(i, j, 4) < 0.5 ? 0x8c8981 : 0xbeb39b]);
      }
    }
    return mask[a] ? [pair[1], pair[0]] : pair;
  };
  const face = (a: number, b: number, c: number) => {
    const wa = mask[a], wb = mask[b], wc = mask[c];
    if (wa || wb || wc) lake.indices.push(a, b, c);
    if (wa === wb && wb === wc) {
      land.indices.push(a, b, c);
      return;
    }
    if (wa === wb) [a, b, c] = [c, a, b];
    else if (wa === wc) [a, b, c] = [b, c, a];
    const [ab, ba] = bank(a, b), [ac, ca] = bank(a, c);
    land.indices.push(a, ab, ac, ab, ba, ca, ab, ca, ac, ba, b, c, ba, c, ca);
  };
  for (let j = 1; j < axis.length; j++) for (let i = 1; i < axis.length; i++) {
    const c = j * axis.length + i, a = c - axis.length - 1;
    face(a, c - 1, a + 1);
    face(c, a + 1, c - 1);
  }

  const grass = texture(256, (u, v) => {
    const tuft = noise(u * 27, v * 27, 27);
    const shade = 130 + 54 * noise(u * 7, v * 7, 7) + 43 * tuft + hash(u * 256, v * 256) * 76;
    return [shade + (tuft - 0.5) * 30, shade, shade - 12, 255];
  });
  grass.repeat.setScalar(0.32);
  group.add(land.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, map: grass })));
  if (stones.length) instances(group, stones, new THREE.IcosahedronGeometry(), new THREE.MeshLambertMaterial());
  if (pines.length) instances(group, pines, new THREE.ConeGeometry(1, 1, 6, 1, true), new THREE.MeshLambertMaterial({ flatShading: true }));
  if (!lake.indices.length) return group;
  const ripples = texture(128, (u, v) => [
    128 + (noise(12 * u, 12 * v, 12) - 0.5) * 39,
    128 + (noise(22 * u, 22 * v, 22) - 0.5) * 67 + (noise(57 * u, 57 * v, 57) - 0.5) * 38,
    255, 255,
  ]);
  ripples.repeat.set(0.19, 0.73);
  const waterMaterial = new THREE.MeshPhongMaterial({
    normalMap: ripples, vertexColors: true, specular: 0x455356, shininess: 63, emissive: 0x081d2b,
  });
  // Shallow viewing angles pick up more of the horizon colour. Use the same
  // rippled normals as the sun glint so the two change together when orbiting.
  waterMaterial.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      #ifdef USE_FOG
        float grazing = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
        outgoingLight = mix(outgoingLight, fogColor, 0.43 * pow(grazing, 3.0));
      #endif
      #include <opaque_fragment>
    `);
  };
  const surface = lake.mesh(waterMaterial);
  surface.onBeforeRender = () => { ripples.offset.y = (performance.now() * 0.000035) % 1; };
  group.add(surface);
  return group;
}

const ROAD_HALF_WIDTH: Record<RoadBuildingType, number> = {
  road: 0.175, road_oneway: 0.135, highway: 0.39, avenue: 0.285, road_ramp: 0.15,
  dirt_road: 0.145, pedestrian_path: 0.135, bike_lane: 0.09, cobblestone_road: 0.14,
  community_road: 0.115, community_path: 0.105, fire_lane: 0.125, garage_ramp: 0.12,
};

// 衔接两侧直线轨道，内外轨与道床共享弧心，枕木沿半径方向铺设。
function railCurve(x: number, z: number, sx: number, sz: number, bed: Surface, ties: Surface, steel: Surface) {
  const point = (layer: Surface, radius: number, angle: number, height: number, color: number) =>
    layer.vertex(x + sx * (0.5 - radius * Math.sin(angle)), height, z + sz * (0.5 - radius * Math.cos(angle)), color);
  const segment = (layer: Surface, r: number, width: number, from: number, to: number, y: number, tint: number) => {
    const i = point(layer, r - width, from, y, tint);
    point(layer, r + width, from, y, tint);
    point(layer, r + width, to, y, tint);
    point(layer, r - width, to, y, tint);
    if (sx * sz > 0) layer.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    else layer.indices.push(i, i + 2, i + 1, i, i + 3, i + 2);
  };
  const step = Math.PI / 20;
  for (let i = 0; i < 10; i++) {
    segment(bed, 0.5, 0.18, i * step, (i + 1) * step, 0.002, 0x8b8172);
    segment(ties, 0.5, 0.15, i * step, i * step + 0.042, 0.0085, 0x675547);
    for (const r of [0.39, 0.45, 0.55, 0.61]) segment(steel, r, 0.006, i * step, (i + 1) * step, 0.01, 0xc6cbcf);
  }
}

function roadNetwork(group: THREE.Group, grid: Tile[][], bulbs: Instance[], pools: Instance[], region: TileRegion) {
  const paving = new Surface(), asphalt = new Surface(), markings = new Surface(), rails = new Surface();
  const structures: Instance[] = [], shrubs: Instance[] = [];
  const getType = (x: number, z: number) => {
    const b = grid[z]?.[x]?.building;
    return b?.type === 'bridge' && (b.bridgeTrackType === 'rail' || b.bridgeTrackType === 'hsr') ? undefined : b?.type;
  };
  const orientation = (x: number, z: number) => {
    const b = grid[z]?.[x]?.building;
    return b?.type === 'bridge' ? (b.bridgeOrientation === 'ew' ? 1 : 0) : b?.orientation;
  };

  const endY = Math.min(grid.length, region.y + region.size);
  const endX = Math.min(grid.length, region.x + region.size);
  for (let row = region.y; row < endY; row++) for (let col = region.x; col < endX; col++) {
    const tile = grid[row][col];
    const { x, y: z, building } = tile;
    const { type } = building;
    if (type === 'water' || type === 'empty' || type === 'grass' || type === 'tree') continue;
    const bridge = type === 'bridge';
    const gate = isPedestrianGateType(type);
    const rail = isRailTile(grid, grid.length, x, z);
    const alongX = building.bridgeOrientation !== 'ew';
    if (bridge) {
      const width = rail ? 0.39 : 0.53;
      structures.push([x, -0.015, z, alongX ? 1 : width, 0.04, alongX ? width : 1, 0x92999c]);
      if ((building.bridgeIndex ?? 0) % 3 === 1) structures.push([x, -0.06, z, 0.12, 0.07, 0.12, 0x777e81]);
    }

    // 局部坐标沿道路向外，横向偏移为正时在行进方向右侧。
    const strip = (surface: Surface, dir: RoadDirection, start: number, end: number, side: number, width: number, y: number, color: number) => {
      const { dx, dy } = ROAD_DIRECTION_OFFSETS[dir];
      const middle = (start + end) / 2;
      surface.rect(x + dx * middle - dy * side, z + dy * middle + dx * side,
        dx ? end - start : width, dx ? width : end - start, y, color);
    };

    if (isRoadType(type) || (bridge && !rail) || gate) {
      const kind = isRoadType(type) ? type : gate && !isVehicleGateType(type) ? 'pedestrian_path' : 'road';
      const meta = ROAD_TYPE_META[kind];
      const half = ROAD_HALF_WIDTH[kind];
      const edge = half + (meta.sidewalk ? 0.075 : 0.022);
      const paint = kind === 'dirt_road' ? 0xb69b75 : kind === 'bike_lane' ? 0x498673 :
        kind === 'pedestrian_path' ? 0xcbbfa7 : kind === 'cobblestone_road' ? 0x9c9387 :
        kind === 'community_road' ? 0x555b5e : kind === 'community_path' ? 0xc9a383 :
        kind === 'fire_lane' ? 0x484c50 : kind === 'garage_ramp' ? 0x3f4348 : 0x4c5359;
      const arms = DIRECTIONS.filter(dir => bridge
        ? Boolean(ROAD_DIRECTION_OFFSETS[dir].dx) === alongX
        : connectsToRoad(type, x, z, dir, getType, orientation));
      const junction = arms.length >= 3;
      const straight = arms.length === 2 &&
        Math.abs(ROAD_DIRECTION_OFFSETS[arms[0]].dx) === Math.abs(ROAD_DIRECTION_OFFSETS[arms[1]].dx);
      const street = meta.motor && kind !== 'dirt_road';
      if (!bridge) paving.rect(x, z, edge * 2, edge * 2, 0.002, meta.sidewalk ? 0xbab9af : 0x8e9282);
      asphalt.rect(x, z, half * 2, half * 2, 0.006, paint);
      for (const dir of arms) {
        if (!bridge) strip(paving, dir, edge, 0.5, 0, edge * 2, 0.002, meta.sidewalk ? 0xbab9af : 0x8e9282);
        strip(asphalt, dir, half, 0.5, 0, half * 2, 0.006, paint);
        if (!street) continue;
        for (const sign of [-1, 1]) {
          strip(markings, dir, straight ? 0 : half, 0.5, sign * (half - 0.022), 0.008, 0.008, 0xc3c4b8);
          if (kind === 'highway' || kind === 'avenue') {
            strip(markings, dir, 0.36, 0.47, sign * half / 2, 0.011, 0.008, 0xf3edda);
            if (straight) strip(markings, dir, 0.11, 0.22, sign * half / 2, 0.011, 0.008, 0xf3edda);
          }
        }
        if (junction && meta.crosswalks) {
          for (let i = -3; i <= 3; i++) strip(markings, dir, half + 0.042, half + 0.13, half * i / 4, half * 0.13, 0.008, 0xeee9da);
        } else if (kind !== 'road_ramp') {
          const median = kind === 'highway' || kind === 'avenue';
          const color = kind === 'road_oneway' ? 0xe7e1d4 : 0xf5c963;
          strip(markings, dir, median ? (straight ? 0 : half) : 0.33, median ? 0.5 : 0.45, 0, median ? 0.022 : 0.011, 0.008, color);
          if (straight && !median) strip(markings, dir, 0.08, 0.2, 0, 0.011, 0.008, color);
        }
      }
      if (!bridge && !gate && meta.streetLamps && arms.length) {
        const { dx, dy } = ROAD_DIRECTION_OFFSETS[arms[0]];
        const side = (x + z) % 2 === 0 ? 1 : -1;
        const a = junction ? half + 0.05 : 0, b = side * (half + (meta.sidewalk ? 0.04 : 0.016));
        const px = x + a * dx - b * dy, pz = z + a * dy + b * dx;
        structures.push([px, 0.12, pz, 0.012, 0.24, 0.012, 0x434e57]);
        structures.push([px + side * dy * 0.035, 0.24, pz - side * dx * 0.035, dx ? 0.014 : 0.08, 0.012, dx ? 0.08 : 0.014, 0x495963]);
        bulbs.push([px + side * dy * 0.075, 0.24, pz - side * dx * 0.075, 0.044, 0.025, 0.044, 0xffe6b6]);
        pools.push([px + side * dy * 0.14, 0.017, pz - side * dx * 0.14, dx ? 1.16 : 0.83, 1, dx ? 0.83 : 1.16, 0xffa653]);
      }
    } else if (!rail) {
      const { width, height } = getBuildingSize(type);
      if (type === 'marina_docks_small' || type === 'pier_large') continue;
      const ground = getGroundMaterial(type);
      if (ground === 'planting' || ground === 'grass' || ground === 'soil' || isFenceType(type)) continue;
      if (/^(park|playground|community_garden|campground|pond_|mountain_trail|animal_pens|greenhouse|soccer_|football_|baseball_|tennis)/.test(type)) continue;
      if (ground === 'furniture') {
        const post = type === 'lamp_vintage' || type.includes('signpost');
        paving.rect(x, z, post ? 0.13 : 0.55, post ? 0.13 : 0.34, 0.002, 0xaaa18e);
        continue;
      }
      const garden = ground === 'garden' || type === 'cabin_house' || type === 'mountain_lodge';
      const concrete = ground === 'wood' ? 0xa47b56 : ground === 'sand' ? 0xd8bc87
        : ground === 'concrete' || /factory|industrial|warehouse|airport|plant/.test(type) ? 0x999995 : 0xbfb8aa;
      if (!garden) {
        const gap = ground === 'standard' ? 0.04 : 0;
        paving.rect(x + (width - 1) / 2, z + (height - 1) / 2, width - gap, height - gap, 0.002, concrete);
      } else if (hash(x, z, 42) < 0.74) {
        const edge = hash(x, z, 45) > 0.5 ? x - 0.388 : x + width - 0.612;
        const count = 2 + Math.floor(2 * hash(x, z, 46));
        for (let i = 0; i < count; i++) {
          const r = 0.036 + 0.04 * hash(x, z, 50 + i);
          shrubs.push([edge + r * (hash(x, z, i) - 0.5), 0.032, z + height - 0.62 - i * 0.084,
            r, r * 0.91, r, hash(x, z, i + 12) < 0.5 ? 0x4d8244 : 0x749941]);
        }
      }
      // 将临街铺面和住宅入口接入对应人行道，避免整排建筑与街道之间留一条草沟。
      for (const dir of ['west', 'south', 'east', 'north'] as const) {
        const { dx, dy } = ROAD_DIRECTION_OFFSETS[dir];
        const cx = (width - 1) / 2, cz = (height - 1) / 2;
        const half = (dx ? width : height) / 2;
        const road = getType(x + Math.floor(cx + dx * (half + 0.5)), z + Math.floor(cz + dy * (half + 0.5)));
        if (!isRoadType(road) || road === 'highway' || road === 'road_ramp') continue;
        const start = cx * dx + cz * dy;
        const reach = 0.5 - ROAD_HALF_WIDTH[road] - (ROAD_TYPE_META[road].sidewalk ? 0.075 : 0.022);
        // 与房屋模型共用门廊的水平偏移。
        const doorX = garden ? cx + (hash(x, z, 2) < 0.5 ? 0.055 : -0.055) * width : cx;
        strip(paving, dir, start + (garden ? 0 : half - 0.02), start + half + reach,
          cz * dx - doorX * dy, garden ? 0.135 : 0.32, 0.002, concrete);
        break;
      }
    }

    if (!rail) continue;
    const neighbors = getAdjacentRail(grid, grid.length, x, z);
    const track = DIRECTIONS.filter(dir => bridge ? Boolean(ROAD_DIRECTION_OFFSETS[dir].dx) === alongX : neighbors[dir]);
    if (!track.length) track.push('north', 'south');
    const sx = Number(neighbors.south) - Number(neighbors.north);
    const sz = Number(neighbors.west) - Number(neighbors.east);
    if (!bridge && !tile.hasRailOverlay && sx && sz) {
      railCurve(x, z, sx, sz, paving, markings, rails);
      continue;
    }
    for (const dir of track) {
      if (!bridge && !tile.hasRailOverlay) strip(paving, dir, 0, 0.5, 0, 0.36, 0.002, 0x8b8172);
      for (let i = 0; i < 7; i++) strip(markings, dir, i / 14, i / 14 + 0.021, 0, 0.3, 0.0085, 0x675547);
      for (const offset of [-0.11, -0.05, 0.05, 0.11]) strip(rails, dir, 0, 0.5, offset, 0.012, 0.01, 0xc6cbcf);
    }
  }
  [paving, asphalt, markings, rails].forEach((surface, i) => {
    if (!surface.indices.length) return;
    const mesh = surface.mesh(new THREE.MeshLambertMaterial({
      vertexColors: true, polygonOffset: true, polygonOffsetUnits: -(i + 1),
    }));
    mesh.renderOrder = i + 1;
    group.add(mesh);
  });
  if (structures.length) instances(group, structures, new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
  if (shrubs.length) instances(group, shrubs, new THREE.IcosahedronGeometry(), new THREE.MeshLambertMaterial());
}

const lights = new WeakMap<THREE.Group, {
  bulbs: THREE.MeshLambertMaterial;
  pools: THREE.MeshBasicMaterial;
  halos: THREE.MeshBasicMaterial;
}>();

export function updateLandscapeLights(group: THREE.Group, night: number): void {
  const light = lights.get(group);
  if (!light) return;
  light.bulbs.emissiveIntensity = night * 2.1;
  light.pools.opacity = 0.58 * night;
  light.halos.opacity = 0.85 * night;
  light.halos.visible = light.pools.visible = night > 0.01;
}

export function createRoads(grid: Tile[][], night: number, region: TileRegion = { x: 0, y: 0, size: grid.length }): THREE.Group {
  const group = new THREE.Group();
  const bulbs: Instance[] = [], pools: Instance[] = [];
  roadNetwork(group, grid, bulbs, pools, region);
  if (bulbs.length) {
    // 光斑随日夜统一调节，无需为每盏路灯添加实时光源。
    const lamp = new THREE.MeshLambertMaterial({ emissive: 0xffb452 });
    const glow = new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetUnits: -5,
      map: texture(48, (u, v) => [255, 255, 255, 255 * Math.max(0, 1 - 2 * Math.hypot(u - 0.5, v - 0.5)) ** 1.55]),
    });
    // 灯头光晕朝向相机，保留深度测试以免隔着高楼透光。
    const halo = glow.clone();
    halo.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
        vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
        mvPosition.xy += position.xy * 0.22;
        gl_Position = projectionMatrix * mvPosition;
      `);
    };
    instances(group, bulbs, new THREE.BoxGeometry(), lamp);
    instances(group, pools, new THREE.PlaneGeometry().rotateX(-Math.PI / 2), glow);
    instances(group, bulbs.map(([x, y, z]) => [x, y, z, 1, 1, 1, 0xffb452]), new THREE.PlaneGeometry(), halo);
    lights.set(group, { bulbs: lamp, pools: glow, halos: halo });
    updateLandscapeLights(group, night);
  }
  return group;
}
