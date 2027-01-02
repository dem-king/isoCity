import { buildingTiles, siteTile } from '@/games/isocity/freeBuildings';
import { nearbyFixedLots, overlaps } from '@/games/isocity/freeLots';
import {railCenters} from '../rollingStock';
import { ROAD_HALF_WIDTH, streetEdge } from '../streetDimensions';
import { buildingLot, frontageAt, lotPoint, roadsideLot, roadsideLotAt, type LotPose } from '../roadsideLots';
import { parkingGateOffset } from '@/games/isocity/transit/frontage';
import { isCarParkingType } from '@/games/isocity/types/parking';
import { bindEntranceRoads, blocksDriveway, buildingEntrance, type Entrance } from '../entrances';
import { createBuildingOriginFinder } from '../buildingHelpers';
import { freeSignalJunctions, gridSignalJunction, type SignalJunction } from '../signalJunctions';
import type { DetailSite } from './detailBuildings';
import { deckModel, modelFor } from './modelRegistry';
import { streetMaterial } from './streetMaterial';
import { addSignals, type Signal } from './signals';
import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { terrainLevel, routeLevel, TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { roadHeightAt, foundationLevel } from '../terrainProjection';
import { getFreeRoadTileGeoms, geomPoseAt, type RoadNet, type TileRoadGeom } from '@/games/isocity/roadNet';
import { getFreeGridConnections } from '@/games/isocity/roadNet/gridConnections';
import { isDirectedRoad } from '@/games/isocity/roadNet/travel';
import { getRibbonStyle } from '../roadSurface';
import { getBuildingSize } from '@/lib/simulation';
import { isPedestrianGateType, isVehicleGateType } from '@/games/isocity/types/orientation';
import { isFenceType } from '@/games/isocity/types/decorations';
import { getGroundMaterial } from '../groundMaterials';
import { connectsToRoad, isCarRoadType, isRoadType, ROAD_DIRECTION_OFFSETS, ROAD_TYPE_META, type RoadDirection, type RoadBuildingType } from '@/lib/roadTypes';
import { getAdjacentRail, isRailTile } from '@/components/game/railSystem';
import { connectsRampToGround, elevatedRailConnections, roadLayers } from '@/games/isocity/elevated';
import { DECK_HEIGHT, drawInterchangeDeck } from './interchange';
import { addGuideSigns, type GuideSign } from './guideSigns';
import { hash, noise, texture, grassMaterial, waterMaterial, riverStone } from './landscapeTextures';
import { meshBanks, WATER_LEVEL, wetTile } from './riverBank';
import { distantPineGeometry } from './vegetation';
import { tuftGeometry, tuftMaterial } from './groundCover';

const DIRECTIONS = Object.keys(ROAD_DIRECTION_OFFSETS) as RoadDirection[];
const { lerp, smoothstep, clamp } = THREE.MathUtils;

// Only generate meshes for origins inside this square. Neighbour lookups
// still use the full city, including roads and lots across the boundary.
export type TileRegion = { x: number; y: number; size: number };

// 同材质地面合并成索引网格，街道的细线和斑马线都不单独产生 draw call。
class Surface {
  positions: number[] = [];
  colors: number[] = [];
  uv: number[] = [];
  indices: number[] = [];
  private color = new THREE.Color();
  // 路缘、沥青、标线与钢轨在同一高程面上叠放；住宅铺地可指定水平地基。
  pad?: number;
  constructor(private readonly grid?: Tile[][]) {}

  vertex(x: number, y: number, z: number, tint: THREE.Color | number) {
    const index = this.positions.length / 3;
    if (this.grid) y += (this.pad ?? roadHeightAt(this.grid, x, z, true)) * TERRAIN_STEP_3D;
    this.positions.push(x, y, z);
    this.color.set(tint);
    this.colors.push(this.color.r, this.color.g, this.color.b);
    this.uv.push(x, z);
    return index;
  }

  rect(x: number, z: number, w: number, d: number, y: number, tint: number) {
    if (this.grid && this.pad === undefined && this.graded) {
      // 道路在坡顶或谷底转折。沿格心拆分后，沥青、路缘和标线共用地表三角面的折线。
      const xs = [x - w / 2, x + w / 2], zs = [z - d / 2, z + d / 2];
      if (Math.round(x) > xs[0] && Math.round(x) < xs[1]) xs.splice(1, 0, Math.round(x));
      if (Math.round(z) > zs[0] && Math.round(z) < zs[1]) zs.splice(1, 0, Math.round(z));
      for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) {
        this.slopePatch(xs[i - 1], zs[j - 1], xs[i], zs[j], y, tint);
      }
      return;
    }
    const i = this.vertex(x - w / 2, y, z - d / 2, tint);
    this.vertex(x - w / 2, y, z + d / 2, tint);
    this.vertex(x + w / 2, y, z + d / 2, tint);
    this.vertex(x + w / 2, y, z - d / 2, tint);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  parcel(lot: LotPose, width: number, depth: number, tint: number, lift = .002) {
    const corner = (u: number, v: number) => {
      const p = lotPoint(lot, u * width / 2, v * depth / 2);
      return this.vertex(p.x, lift, p.z, tint);
    };
    const i = corner(-1, -1);
    corner(-1, 1);
    corner(1, 1);
    corner(1, -1);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  graded = false;
  // Follow the same bends, driveway gate and landing as the walking route.
  // At a setback property the final road can be several tiles from the door.
  approach(e: Entrance) {
    const points = [...e.approach, e.threshold];
    const half = e.kind === 'home' ? .054 : .079;
    const tint = e.kind === 'home' ? 0xccc6b5 : 0xbfb8aa;
    const vertex = (i: number, x: number, z: number) => {
      const { lift } = points[i];
      this.pad = (i >= points.length - 2 ? e.base : lift) / TERRAIN_STEP_3D;
      return this.vertex(x, .004, z, tint);
    };
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const dx = b.x - a.x, dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      if (length < .001) continue;
      const ux = -dz * half / length, uz = dx * half / length;
      const j = vertex(i - 1, a.x - ux, a.z - uz);
      vertex(i - 1, a.x + ux, a.z + uz);
      vertex(i, b.x + ux, b.z + uz);
      vertex(i, b.x - ux, b.z - uz);
      this.indices.push(j, j + 1, j + 2, j, j + 2, j + 3);
      const c = points[i + 1];
      if (c && Math.abs(dx * (c.z - b.z) - dz * (c.x - b.x)) > .0001) {
        roundCap(this, b.x, b.z, half, .004, tint);
      }
    }
    if (e.forecourt) for (const centre of [e.forecourt.centre, e.forecourt.emergency]) {
      if (!centre) continue;
      // Join the parking strip to the sidewalk across the soft verge.
      const s = Math.sin(e.yaw), c = Math.cos(e.yaw);
      const run = (e.sidewalk.x - centre.x) * s + (e.sidewalk.z - centre.z) * c;
      const corner = (v: number, u: number, lift: number) => {
        this.pad = lift / TERRAIN_STEP_3D;
        return this.vertex(centre.x + s * v + c * u, .005, centre.z + c * v - s * u, 0x92928a);
      };
      const half = centre === e.forecourt.emergency ? .068 : .055;
      const j = corner(.145, -half, e.base);
      corner(run, -.112, e.sidewalk.lift);
      corner(run, .112, e.sidewalk.lift);
      corner(.145, half, e.base);
      this.indices.push(j, j + 1, j + 2, j, j + 2, j + 3);
    }
    this.pad = undefined;
  }
  private slopePatch(x0: number, z0: number, x1: number, z1: number, y: number, tint: number) {
    const diagonal = Math.floor(x0) + Math.floor(z0) + 1;
    const corners = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
    const lower: number[] = [], upper: number[] = [];
    for (let i = 0; i < 4; i++) {
      const [x, z] = corners[i], [nx, nz] = corners[(i + 1) % 4];
      const a = x + z - diagonal, b = nx + nz - diagonal;
      const v = this.vertex(x, y, z, tint);
      if (a <= 0) lower.push(v);
      if (a >= 0) upper.push(v);
      if (a * b < 0) {
        const t = a / (a - b);
        const cut = this.vertex(lerp(x, nx, t), y, lerp(z, nz, t), tint);
        lower.push(cut);
        upper.push(cut);
      }
    }
    for (const poly of [lower, upper]) {
      for (let i = 2; i < poly.length; i++) this.indices.push(poly[0], poly[i - 1], poly[i]);
    }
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

export type Instance = [x: number, y: number, z: number, width: number, height: number, depth: number, color: number, yaw?: number];

function instances(group: THREE.Group, rows: Instance[], geometry: THREE.BufferGeometry, material: THREE.Material) {
  const mesh = new THREE.InstancedMesh(geometry, material, rows.length);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  const scale = new THREE.Vector3();
  rows.forEach(([x, y, z, w, h, d, color, yaw], i) => {
    if (yaw) matrix.makeRotationY(yaw).scale(scale.set(w, h, d));
    else matrix.makeScale(w, h, d);
    mesh.setMatrixAt(i, matrix.setPosition(x, y, z));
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

// A bridge or a new riverside lot can cover the bank without changing
// the water mask. Only move the affected details, keeping the terrain mesh.
const bankDetails = new WeakMap<THREE.Object3D, { mesh: THREE.InstancedMesh; rows: Instance[] }[]>();
export function updateBanks(ground: THREE.Object3D, grid: Tile[][]) {
  for (const { mesh, rows } of bankDetails.get(ground) ?? []) {
    const buffer = mesh.instanceMatrix;
    for (let i = 0; i < rows.length; i++) {
      const [x, y, z] = rows[i];
      let blocked = false;
      for (let j = Math.ceil(z - .59); j <= z + .59; j++) for (let k = Math.ceil(x - .59); k <= x + .59; k++) {
        const type = grid[j]?.[k]?.building.type;
        if (type && type !== 'grass' && type !== 'water' && type !== 'tree' && !type.startsWith('tree_')) blocked = true;
      }
      if (!blocked) for (const lot of nearbyFixedLots(grid, x, z, .1)) {
        if (overlaps(lot, { cx: x, cz: z, dx: 0, dz: 1, size: .2 })) { blocked = true; break; }
      }
      const offset = i * 16 + 13, base = blocked ? -10000 : Math.fround(y);
      if (buffer.array[offset] === base) continue;
      buffer.array[offset] = base;
      buffer.addUpdateRange(offset, 1);
      buffer.needsUpdate = true;
    }
  }
}

// Preserve the close hills. Beyond them, broader, oblique ridges stay
// readable on the increasingly coarse grid without forming a square rim.
function hillside(x: number, z: number, r: number, patch: number) {
  const ridge = noise(x / 29, z / 29) * .71 + noise(x / 15, z / 15) * .25 + .04 * patch;
  const hills = Math.max(0, Math.min(115, r) - 1) * (.014 + .13 * smoothstep(ridge, .21, .87)) * smoothstep(r, 1, 18);
  if (r <= 85) return hills;
  const folds = noise((x + .42 * z) / 170, (z - .42 * x) / 95) * .58
              + noise((x - z) / 110, (x + z) / 175) * .29 + ridge * .13;
  // Keep the elevation angle below the shallowest construction lens (10°).
  const peaks = Math.min(84, r * .12) * (.04 + .96 * smoothstep(folds, .23, .86) ** 1.6);
  return lerp(hills, peaks, smoothstep(r, 85, 200));
}

export function createGround(grid: Tile[][]): THREE.Group {
  const group = new THREE.Group();
  const n = grid.length;
  const water = new Uint8Array(n * n);
  for (const row of grid) for (const tile of row) {
    const { x, y, building: { type } } = tile;
    if (wetTile(tile)) water[y * n + x] = 1;
    if (type === 'marina_docks_small') {
      const { width, height } = getBuildingSize(type);
      for (let i = x; i < x + width; i++) for (let j = y; j < y + height; j++) water[j * n + i] = 1;
    }
  }

  // 同一张地表跨过城市边界。城内逐格采样，向外逐渐降低网格密度，河口向山谷延伸。
  const apron: number[] = [];
  // Keep the original close samples, then grow spacing out to the horizon.
  const extent = Math.max(900, 10 * n);
  for (let r = 1; r < extent;) {
    apron.push(r);
    const density = r < 100 ? 15 : r < 700 ? 8 : 4;
    r += Math.max(1, Math.floor(r / density));
  }
  apron.push(extent);
  const middle = (n - 1) / 2;
  const horizon = new THREE.Vector2(middle, middle + extent);
  const axis = [...apron.map(d => -d).reverse(), ...grid.map((_, i) => i), ...apron.map(d => n - 1 + d)];
  const land = new Surface(), lake = new Surface();
  const pines: Instance[] = [], stones: Instance[] = [];
  const meadow = new THREE.Color(0x528453), straw = new THREE.Color(0xb3a966);
  const forest = new THREE.Color(0x426e4e), stone = new THREE.Color(0xa6a597);
  const granite = new THREE.Color(0x747f7c);
  const snow = new THREE.Color(0xf0f6f7);
  const deep = new THREE.Color(0x174868), shoal = new THREE.Color(0x378c8b);
  const tint = new THREE.Color();
  const distance = (x: number, z: number) => Math.max(0, -x, -z, x - n + 1, z - n + 1);
  // Continue broad southern outlets into the scenery beyond the buildable
  // grid. A single pond touching the edge should not turn into a sea.
  const outlets: [number, number][] = [];
  if (n >= 200) {
    for (let x = 0; x < n;) {
      const first = x;
      while (x < n && water[(n - 1) * n + x]) x++;
      if (x - first >= 16) outlets.push([first, x - 1]);
      x++;
    }
  }
  const mask = new Uint8Array(axis.length ** 2);
  let k = 0;
  for (const z of axis) for (const x of axis) {
    const r = distance(x, z);
    if (r === 0) {
      mask[k++] = water[z * n + x];
      continue;
    }
    const edge = r < 235 ? noise(x / 22, z / 22) : 0;
    const reach = n >= 200 ? 62 + 36 * edge : 14 + 16 * edge;
    let wet = 0;
    if (r < reach) {
      const bend = r * .43 * (noise(x / 14, z / 14) - .5);
      const col = clamp(Math.round(x + bend), 0, n - 1), row = clamp(Math.round(z - bend), 0, n - 1);
      wet = water[row * n + col];
    }
    if (z >= n && outlets.length) {
      const coast = lerp(edge, noise(x / 125, z / 138), smoothstep(r, 70, 235));
      const spread = (z - n + 1) * (.5 + 1.15 * coast);
      for (const [left, right] of outlets) if (x >= left - spread && x <= right + spread) {
        wet = 1;
        break;
      }
    }
    mask[k++] = wet;
  }
  const shore = shoreDistances(axis, mask);
  for (const z of axis) for (const x of axis) {
    const i = land.positions.length / 3;
    const r = distance(x, z), wet = mask[i];
    // Narrow colour patches would stretch into stripes on the long triangles.
    const coarse = smoothstep(r, 50, 125);
    const fine = noise(x / 5 + 6, z / 5);
    const patch = coarse ? lerp(fine, noise((x + .63 * z) / 47, (z - .63 * x) / 58), coarse) : fine;
    const hills = r > 1 && !wet ? hillside(x, z, r, patch) : 0;
    const tile = grid[clamp(z, 0, n - 1)][clamp(x, 0, n - 1)];
    // 扩展城市边缘标高，再逐步过渡至原有远山，避免地图外圈出现断崖。
    const level = terrainLevel(tile) * (1 - smoothstep(r, 0, 12));
    const y = wet ? -0.12 : level * TERRAIN_STEP_3D + hills * smoothstep(shore[i], 1, 21);
    tint.copy(meadow).lerp(straw, .46 * patch ** 1.35 + .09 * (1 - coarse) * hash(x, z));
    const distant = smoothstep(r, 85, 240);
    tint.lerp(forest, smoothstep(r, 0, 20) * (.92 - .46 * patch))
      .lerp(stone, (1 - distant) * smoothstep(y, 5, 15))
      .lerp(granite, distant * smoothstep(y, 14, 58))
      .lerp(snow, smoothstep(y + 7 * patch, 61, 97));
    if (level > 0) {
      tint.lerp(forest, .65 * smoothstep(level, 0, 4))
        .lerp(stone, smoothstep(level + patch, 5.2, 8.6))
        .lerp(snow, smoothstep(level + patch, 9.3, 11.1));
      if (!r && level > 6 && tile.building.type === 'grass' && hash(x, z, 17) < .24 && !roadsideLotAt(grid, x, z)) {
        const s = .08 + hash(x, z, 18) * .17;
        stones.push([x, y, z, s, s * .75, s * .83, level > 10 ? 0xe9eff0 : 0x7d817a]);
      }
    }
    const index = land.vertex(x, y, z, tint);
    const shallows = 0.66 * (1 - smoothstep(shore[i], 0, 3.8)) + 0.24 * patch;
    lake.vertex(x, WATER_LEVEL, z, tint.copy(deep).lerp(shoal, wet ? shallows : 1));

    // 用地形三角形内插树根高度，镜头降低时树林仍紧贴坡地。
    if (r > 1 && r <= 23 && shore[i] > 1 && !wet && patch > 0.32 && hash(x, z, 17) < 0.48) {
      const left = land.positions[(index - 1) * 3 + 1], up = land.positions[(index - axis.length) * 3 + 1];
      if (left < 0 || up < 0) continue;
      const u = hash(x, z, 87), v = hash(x, z, 37) * (1 - u);
      const h = Math.min(0.27 + 0.58 * hash(x, z, 36), 0.135 * r);
      const radius = h * 0.35;
      pines.push([x - u, y + u * (left - y) + v * (up - y) + h * 0.44, z - v,
        radius, h, radius, hash(x, z, 71) < 0.5 ? 0x325d42 : 0x467c4b, hash(x, z, 83) * 6.28]);
    }
  }

  const { bankDepth, margins } = meshBanks(axis, mask, land, lake);
  const reeds: Instance[] = [];
  for (const index of margins) {
    const x = land.positions[index * 3], z = land.positions[index * 3 + 2], y = land.positions[index * 3 + 1];
    if (distance(x, z) > 82) continue;
    const px = Math.round(x * 12), pz = Math.round(z * 12);
    const patch = noise(x * 1.24, z * 1.24 + 3);
    const seed = hash(px, pz, 41);
    if (patch > .52 && seed < .42) {
      const h = (.058 + .084 * hash(px, pz, 42)) * (.68 + .51 * patch);
      reeds.push([x, y, z, h*.46, h, h*.46, hash(px, pz, 60) < .6 ? 0xd8ddab : 0xffe6a0, seed*38]);
    } else if (seed > .94 || (patch < .38 && seed > .67)) {
      const r = .012 + .066 * hash(px, pz, 61) ** 2;
      stones.push([x, y - .005, z, r, r * (.46 + hash(px, pz, 49) * .34), r * .8,
        hash(px, pz, 4) < .5 ? 0x817e70 : 0xafa692, seed*55]);
    }
  }
  const details = [];
  if (reeds.length) {
    const tuft = instances(group, reeds, tuftGeometry(), tuftMaterial('reeds'));
    tuft.name = 'Bank reeds';
    tuft.receiveShadow = tuft.castShadow = true;
    details.push({ mesh: tuft, rows: reeds });
  }
  const ground = land.mesh(grassMaterial(horizon));
  ground.name = 'City ground';
  ground.castShadow = true;
  group.add(ground);
  if (stones.length) {
    const rocks = instances(group, stones, riverStone(), grassMaterial(horizon));
    rocks.castShadow = rocks.receiveShadow = true;
    details.push({ mesh: rocks, rows: stones });
  }
  if (pines.length) instances(group, pines, distantPineGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  // Establish stable bounds before temporarily hiding any instances.
  for (const { mesh } of details) mesh.computeBoundingSphere();
  bankDetails.set(group, details);
  updateBanks(group, grid);
  if (!lake.indices.length) return group;
  const material = waterMaterial(horizon);
  const surface = lake.mesh(material);
  surface.geometry.setAttribute('bankDepth', new THREE.Float32BufferAttribute(bankDepth, 1));
  surface.name = 'City water';
  surface.onBeforeRender = () => { material.normalMap!.offset.y = (performance.now() * .000032) % 1; };
  group.add(surface);
  return group;
}


export { ROAD_HALF_WIDTH };

const roadPaint = (kind: RoadBuildingType) => Number.parseInt(getRibbonStyle(kind).asphalt.slice(1), 16);

interface RoadKnot {
  x: number;
  z: number;
  tx: number;
  tz: number;
  s: number;
}

/** 在同一条曲线的法线上铺路面、路肩和标线，沿整条边的弧长截出虚线。 */
function roadStrip(
  surface: Surface, knots: RoadKnot[], offset: number, half: number, y: number, color: number,
  start = knots[0].s, end = knots[knots.length - 1].s
) {
  const section = (p: RoadKnot, connect: boolean) => {
    const point = (r: number) => surface.vertex(p.x - p.tz * r, y, p.z + p.tx * r, color);
    const v = point(offset - half);
    point(offset + half);
    if (connect) surface.indices.push(v - 2, v - 1, v + 1, v - 2, v + 1, v);
  };
  if (end <= start) return;
  let connected = false;
  for (let i = 1; i < knots.length; i++) {
    const a = knots[i - 1], b = knots[i];
    if (b.s <= start || a.s >= end) continue;
    const at = (s: number) => {
      const t = (s - a.s) / (b.s - a.s);
      return {
        x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t),
        tx: lerp(a.tx, b.tx, t), tz: lerp(a.tz, b.tz, t), s,
      };
    };
    if (!connected) section(start > a.s ? at(start) : a, false);
    section(end < b.s ? at(end) : b, true);
    connected = true;
  }
}

function roundCap(surface: Surface, x: number, z: number, radius: number, y: number, color: number) {
  const center = surface.vertex(x, y, z, color);
  for (let i = 0; i < 16; i++) {
    const t = i * Math.PI / 8;
    const v = surface.vertex(x + Math.cos(t) * radius, y, z - Math.sin(t) * radius, color);
    surface.indices.push(center, v, center + 1 + (i + 1) % 16);
  }
}

/** 格界采用相邻两段的共享切线，包括跨 32×32 分块的接缝。 */
function roadKnots(net: RoadNet, x: number, z: number, geom: TileRoadGeom): RoadKnot[] {
  const { pts, len, s0 = 0 } = geom;
  const last = pts.length - 2;
  const knots: RoadKnot[] = [];
  const straight = net.edges[geom.edgeId].curve === 'line';
  for (let i = 0; i <= last; i += straight ? last : 2) {
    const a = Math.max(0, i - 2), b = Math.min(last, i + 2);
    let dx = pts[b] - pts[a], dz = pts[b + 1] - pts[a + 1];
    if (!straight && (i === 0 || i === last)) {
      const sign = i === 0 ? -1 : 1;
      const step = ROAD_DIRECTION_OFFSETS[i === 0 ? geom.inDir : geom.outDir];
      const neighbor = getFreeRoadTileGeoms(net, x + sign * step.dx, z + sign * step.dy)
        .find(g => g.edgeId === geom.edgeId && g.len > 1e-8);
      if (neighbor) {
        const j = i === 0 ? last - 2 : 2;
        dx = sign * (neighbor.pts[j] - pts[i === 0 ? b : a]);
        dz = sign * (neighbor.pts[j + 1] - pts[(i === 0 ? b : a) + 1]);
      }
    }
    const l = Math.hypot(dx, dz) || 1;
    knots.push({ x: pts[i], z: pts[i + 1], tx: dx / l, tz: dz / l, s: s0 + len * i / last });
  }
  return knots;
}

function markJunction(grid: Tile[][], { x, z, arms }: SignalJunction, marks: Surface, signals: Signal[]) {
  for (const { dx, dz, kind, phaseDir, incoming } of arms) {
    const half = ROAD_HALF_WIDTH[kind];
    const curb = half + .05;
    // At an oblique crossing, move the mast out of the neighbouring lane.
    let out = curb;
    for (const other of arms) {
      const sin = dz * other.dx - dx * other.dz;
      if (sin < 1e-6) continue;
      const cos = dx * other.dx + dz * other.dz;
      out = Math.max(out, Math.min(.65, (ROAD_HALF_WIDTH[other.kind] + .05 + curb * cos) / sin));
    }
    const knots = [0, .13].map(s => ({ x: x + dx * (out + s), z: z + dz * (out + s), tx: dx, tz: dz, s }));
    if (ROAD_TYPE_META[kind].crosswalks) {
      for (let i = -3; i <= 3; i++) roadStrip(marks, knots, half * i / 4, half * .065, .008, 0xeee9da, 0, .088);
    }
    if (!incoming) continue;
    const lane = isDirectedRoad(kind) ? 0 : half * .5;
    roadStrip(marks, knots, -lane, (half - lane) * .86, .008, 0xf3efdf, .106, .12);
    const px = x + out * dx + curb * dz, pz = z + out * dz - curb * dx;
    signals.push({ x: px, z: pz, dx, dz, phaseDir, reach: curb - lane,
      base: roadHeightAt(grid, px, pz, true) * TERRAIN_STEP_3D });
  }
}

function curvedStreet(
  net: RoadNet, grid: Tile[][], x: number, z: number, geoms: TileRoadGeom[],
  paving: Surface, asphalt: Surface, marks: Surface, shrubs: Instance[], signals: Signal[],
  lightStreet: (geom: TileRoadGeom, length: number) => void
) {
  const links = getFreeGridConnections(net, grid, x, z);
  for (const junction of freeSignalJunctions(net, grid, x, z, geoms, links)) {
    markJunction(grid, junction, marks, signals);
  }
  for (const geom of geoms) {
    if (geom.len < 1e-8) continue; // 正好斜过格角时的过渡格没有路面长度。
    const { kind } = geom;
    const edge = net.edges[geom.edgeId];
    const meta = ROAD_TYPE_META[kind];
    const half = ROAD_HALF_WIDTH[kind];
    const outer = streetEdge(kind);
    const curb = meta.sidewalk ? 0xbab9af : 0x8e9282;
    const paint = roadPaint(kind);
    const knots = roadKnots(net, x, z, geom);
    const first = knots[0], last = knots[knots.length - 1];
    roadStrip(paving, knots, 0, outer, 0.002, curb);
    roadStrip(asphalt, knots, 0, half, 0.006, paint);
    for (const p of [first, last]) {
      if (p.s > 1e-6 && p.s < edge.len - 1e-6) continue;
      roundCap(paving, p.x, p.z, outer, 0.002, curb);
      roundCap(asphalt, p.x, p.z, half, 0.006, paint);
    }
    const junction = geoms.length > 1 || links.some(link => !link.through);
    if (junction) continue;
    if (meta.streetLamps && !links.length && !grid[z][x].hasRailOverlay) lightStreet(geom, edge.len);
    const line = (offset: number, width: number, color: number, period = 0) => {
      if (!period) return roadStrip(marks, knots, offset, width / 2, 0.008, color);
      for (let s = Math.floor(first.s / period) * period; s < last.s; s += period) {
        roadStrip(marks, knots, offset, width / 2, 0.008, color, s, s + period * 0.49);
      }
    };
    if (kind === 'dirt_road') {
      for (const sign of [-1, 1]) line(sign * half * 0.5, 0.047, 0x936f47);
      continue;
    }
    if (!meta.motor && kind !== 'bike_lane') continue;
    for (const sign of [-1, 1]) {
      const warning = kind === 'fire_lane' || kind === 'garage_ramp';
      line(sign * (half - 0.022), 0.009, warning ? 0xf3bd59 : 0xdddcca, kind === 'garage_ramp' ? 0.14 : 0);
      if (kind === 'highway' || kind === 'avenue') line(sign * half * 0.54, 0.011, 0xedece1, 0.32);
    }
    if (kind === 'avenue') {
      line(0, 0.08, 0x618343);
      if (geom.len > 0.55) {
        const p = geomPoseAt(geom, 0.5);
        shrubs.push([p.x, 0.036, p.y, 0.076, 0.079, 0.076, 0x678e4b]);
      }
    } else if (kind === 'highway') {
      line(0, 0.035, 0x999e9b);
    } else if (kind === 'road' || kind === 'community_road') {
      line(0, 0.012, kind === 'road' ? 0xeec157 : 0xe6e1d0, 0.27);
    } else if ((kind === 'road_oneway' || kind === 'road_ramp') && geom.len > 0.42) {
      const p = geomPoseAt(geom, 0.5);
      const scale = (geom.reversed ? -1 : 1) / (Math.hypot(p.tx, p.ty) || 1);
      const tx = p.tx * scale, tz = p.ty * scale;
      const point = (a: number, b: number) => marks.vertex(p.x + tx * a - tz * b, 0.008, p.y + tz * a + tx * b, 0xf6f4ea);
      const v = point(-0.02, -0.035);
      point(-0.02, 0.035);
      point(0.063, 0);
      marks.indices.push(v, v + 1, v + 2);
      line(0, 0.012, 0xf6f4ea, 0.27);
    }
  }

  // 格路接入的位置必须和模拟的跨格点相同，不能对所有相邻格一律补十字臂。
  for (const { x: px, y: pz, bx, by, gx, gy, geom, through } of links) {
    const gridType = grid[gy][gx].building.type;
    const kind = isRoadType(gridType) ? gridType : 'road';
    const dx = gx - px, dz = gy - pz, length = Math.hypot(dx, dz);
    if (!length) continue;
    const tx = dx / length, tz = dz / length;
    const first = { x: px, z: pz, tx, tz, s: 0 };
    const middle = { x: bx, z: by, tx, tz, s: Math.hypot(bx - px, by - pz) };
    const end = { x: gx, z: gy, tx, tz, s: length };
    const half = ROAD_HALF_WIDTH[through ? geom.kind : kind];
    roadStrip(paving, [first, end], 0, half + 0.025, 0.002, 0xbab9af);
    if (middle.s > 1e-8) roadStrip(asphalt, [first, middle], 0, half, 0.006, roadPaint(geom.kind));
    roadStrip(asphalt, [middle, end], 0, half, 0.006, roadPaint(kind));
    roundCap(asphalt, bx, by, half, 0.006, roadPaint(kind));
  }
}

// 衔接两侧直线轨道，内外轨与道床共享弧心，枕木沿半径方向铺设。
function railCurve(x: number, z: number, sx: number, sz: number, bed: Surface, ties: Surface, steel: Surface, deck = 0) {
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
    segment(bed, .5, deck ? .21 : .18, i * step, (i + 1) * step, deck || .002, deck ? 0x969ca3 : 0x8b8172);
    segment(ties, 0.5, 0.15, i * step, i * step + 0.042, deck ? deck+.004 : 0.0085, 0x675547);
    for (const r of railCenters) segment(steel, .5+r, .00175, i * step, (i + 1) * step, deck ? deck+.008525 : 0.01, 0xc6cbcf);
  }
}

function roadNetwork(group: THREE.Group, grid: Tile[][], bulbs: Instance[], pools: Instance[], region: TileRegion, roadNet?: RoadNet, decks?: DetailSite[]) {
  const originAt = createBuildingOriginFinder(grid, grid.length);
  const stations: { start: number; site: DetailSite }[] = [];
  const signals: Signal[] = [];
  const paving = new Surface(grid), asphalt = new Surface(grid), markings = new Surface(grid), rails = new Surface(grid);
  const structures: Instance[] = [], shrubs: Instance[] = [];
  const posts: number[] = [];
  const spans: Instance[] = [];
  // 灯臂和光斑沿指向路面的单位法线旋转。灯杆、挑臂的实例顺序供跟随镜头使用。
  function addLamp(px: number, pz: number, nx: number, nz: number) {
    const yaw = Math.atan2(nx, nz);
    posts.push(structures.length);
    structures.push([px, .12, pz, .012, .24, .012, 0x434e57]);
    structures.push([px + nx * .035, .24, pz + nz * .035, .014, .012, .08, 0x495963, yaw]);
    bulbs.push([px + nx * .075, .24, pz + nz * .075, .044, .025, .044, 0xffe6b6]);
    pools.push([px + nx * .14, .017, pz + nz * .14, 1.16, 1, .83, 0xffa653, yaw]);
  }
  function lightStreet(geom: TileRoadGeom, length: number) {
    // 沿整条边每 30 米左右交替布灯。格内弧长取左闭右开区间，跨分区也只生成一次。
    const start = geom.s0 ?? 0;
    const spacing = 1.5;
    const index = Math.ceil(start / spacing - .5);
    const s = (index + .5) * spacing;
    if (s >= start + geom.len || s > length - spacing / 2) return;
    const p = geomPoseAt(geom, (s - start) / geom.len);
    const scale = (index % 2 ? -1 : 1) / (Math.hypot(p.tx, p.ty) || 1);
    const nx = p.ty * scale, nz = -p.tx * scale;
    const offset = ROAD_HALF_WIDTH[geom.kind] + (ROAD_TYPE_META[geom.kind].sidewalk ? .054 : .016);
    const px = p.x - nx * offset, pz = p.y - nz * offset;
    const site = grid[Math.round(pz)]?.[Math.round(px)];
    if (!site || (site.roadEdgeId !== geom.edgeId && site.building.type !== 'grass')) return;
    const parcel = roadsideLotAt(grid, p.x - nx * .62, p.y - nz * .62);
    const lot = !parcel && originAt(Math.round(p.x - nx), Math.round(p.y - nz));
    const entrance = parcel ? buildingEntrance(grid, parcel.x, parcel.y) : lot && buildingEntrance(grid, lot.originX, lot.originY);
    if (entrance && blocksDriveway(entrance, px, pz)) return;
    const building = parcel && siteTile(grid, parcel.x, parcel.y)?.building;
    if (parcel && building && isCarParkingType(building.type)) {
      const street = roadsideLot(grid, parcel.x, parcel.y);
      if (street?.front.edgeId === geom.edgeId) {
        const front = frontageAt(grid, street, parkingGateOffset(building));
        if (Math.hypot(front.x - p.x, front.z - p.y) < .22) return;
      }
    }
    addLamp(px, pz, nx, nz);
  }
  const getType = (x: number, z: number) => {
    const b = grid[z]?.[x]?.building;
    return b?.type === 'bridge' && (b.bridgeTrackType === 'rail' || b.bridgeTrackType === 'hsr') ? undefined : b?.type;
  };
  const orientation = (x: number, z: number) => {
    const b = grid[z]?.[x]?.building;
    return b?.type === 'bridge' || grid[z]?.[x]?.terrainSpan ? (b?.bridgeOrientation === 'ew' ? 1 : 0) : b?.orientation;
  };

  const endY = Math.min(grid.length, region.y + region.size);
  const endX = Math.min(grid.length, region.x + region.size);
  for (const tile of buildingTiles(grid, region.x, region.y, endX, endY)) {
    const { x, y: z, building } = tile;
    const { type } = building;
    if (type === 'water' || type === 'empty' || type === 'grass' || type === 'tree') continue;
    const bridge = type === 'bridge';
    const gate = isPedestrianGateType(type);
    const rail = !building.freeLot && isRailTile(grid, grid.length, x, z);
    const alongX = building.bridgeOrientation !== 'ew';
    paving.pad = undefined;
    const baseLevel = routeLevel(tile);
    paving.graded = asphalt.graded = markings.graded = rails.graded =
      !!tile.terrainSpan || baseLevel > 0 || DIRECTIONS.some(dir => {
        const { dx, dy } = ROAD_DIRECTION_OFFSETS[dir];
        return routeLevel(grid[z + dy]?.[x + dx]) > 0;
      });
    if (tile.terrainSpan) {
      const deck = routeLevel(tile) * TERRAIN_STEP_3D;
      const at = (u: number) => grid[z + (alongX ? 0 : u)]?.[x + (alongX ? u : 0)];
      const beam = (u: number, side: number, base: number, length: number, height: number, width: number, color: number) => {
        spans.push([x + (alongX ? u : side), base + height / 2, z + (alongX ? side : u),
          alongX ? length : width, height, alongX ? width : length, color]);
      };
      if (tile.terrainSpan === 'bridge') {
        const foot = tile.terrainWater ? -.13 : terrainLevel(tile) * TERRAIN_STEP_3D;
        const clearance = deck - foot;
        if (clearance > .07 && ((x + z) % 3 === 0 || !at(-1)?.terrainSpan || !at(1)?.terrainSpan)) {
          beam(0, 0, foot - .05, .115, clearance, .23, 0x8e9595);
        }
        beam(0, 0, deck - .068, 1.004, .061, .5, 0x687780);
        for (const side of [-.24, .24]) {
          beam(0, side, deck - .016, 1, .088, .018, 0xbfc6bf);
          beam(0, side, deck + .072, 1, .012, .023, 0xd98949);
        }
      } else {
        // 仅在山体和引道交界生成洞门；中间路段和车辆由山体深度遮挡。
        for (const sign of [-1, 1]) {
          if (at(sign)?.terrainSpan === 'tunnel') continue;
          const entry = sign * .57;
          const y = (routeLevel(at(sign)) + routeLevel(tile)) * TERRAIN_STEP_3D / 2;
          for (const side of [-.25, .25]) beam(entry, side, y - .045, .35, .29, .095, 0x979589);
          beam(entry, 0, y + .235, .38, .08, .63, 0xb6b8ae);
          beam(sign * .54, 0, y, .03, .235, .41, 0x172125);
        }
      }
    }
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

    const geoms = tile.roadEdgeId && roadNet ? getFreeRoadTileGeoms(roadNet, x, z) : undefined;
    if (roadNet && geoms?.length) {
      curvedStreet(roadNet, grid, x, z, geoms, paving, asphalt, markings, shrubs, signals, lightStreet);
    } else if (isRoadType(type) || (bridge && !rail) || gate) {
      const kind = isRoadType(type) ? type : gate && !isVehicleGateType(type) ? 'pedestrian_path' : 'road';
      const meta = ROAD_TYPE_META[kind];
      const half = ROAD_HALF_WIDTH[kind];
      const edge = streetEdge(kind);
      const paint = roadPaint(kind);
      const arms = DIRECTIONS.filter(dir => {
        const { dx, dy } = ROAD_DIRECTION_OFFSETS[dir];
        if (bridge) return Boolean(dx) === alongX;
        if (roadNet && grid[z + dy]?.[x + dx]?.roadEdgeId) return false;
        return connectsToRoad(type, x, z, dir, getType, orientation) ||
          (meta.motor && connectsRampToGround(grid[z + dy]?.[x + dx], dir));
      });
      const signalized = gridSignalJunction(grid, roadNet, x, z);
      if (signalized) markJunction(grid, signalized, markings, signals);
      const junction = arms.length >= 3 || !!signalized;
      const straight = !junction && arms.length === 2 &&
        Math.abs(ROAD_DIRECTION_OFFSETS[arms[0]].dx) === Math.abs(ROAD_DIRECTION_OFFSETS[arms[1]].dx);
      const street = meta.motor && kind !== 'dirt_road';
      if (!bridge) paving.rect(x, z, edge * 2, edge * 2, 0.002, meta.sidewalk ? 0xbab9af : 0x8e9282);
      asphalt.rect(x, z, half * 2, half * 2, 0.006, paint);
      for (const dir of arms) {
        if (!bridge) strip(paving, dir, edge, 0.5, 0, edge * 2, 0.002, meta.sidewalk ? 0xbab9af : 0x8e9282);
        strip(asphalt, dir, half, 0.5, 0, half * 2, 0.006, paint);
        if (!street) continue;
        for (const sign of [-1, 1]) {
          if (meta.sidewalk && !bridge && !tile.terrainSpan) {
            const start = straight ? 0 : edge;
            strip(markings, dir, start, .5, sign * (half + .004), .009, .007, 0xd8d2bf);
            strip(markings, dir, start, .5, sign * (half - .006), .011, .007, 0x3c4041);
          }
          strip(markings, dir, straight ? 0 : half, 0.5, sign * (half - 0.022), 0.008, 0.008, 0xc3c4b8);
          if (kind === 'highway' || kind === 'avenue') {
            strip(markings, dir, 0.36, 0.47, sign * half / 2, 0.011, 0.008, 0xf3edda);
            if (straight) strip(markings, dir, 0.11, 0.22, sign * half / 2, 0.011, 0.008, 0xf3edda);
          }
        }
        if (signalized) continue;
        if (junction && meta.crosswalks) {
          for (let i = -3; i <= 3; i++) strip(markings, dir, half + 0.042, half + 0.13, half * i / 4, half * 0.13, 0.008, 0xeee9da);
        } else if (kind !== 'road_ramp') {
          const median = kind === 'highway' || kind === 'avenue';
          const color = kind === 'road_oneway' ? 0xe7e1d4 : 0xf5c963;
          strip(markings, dir, median ? (straight ? 0 : half) : 0.33, median ? 0.5 : 0.45, 0, median ? 0.022 : 0.011, 0.008, color);
          if (straight && !median) strip(markings, dir, 0.08, 0.2, 0, 0.011, 0.008, color);
        }
      }
      if (!bridge && !tile.terrainSpan && !gate && meta.streetLamps && arms.length && !signalized) {
        const { dx, dy } = ROAD_DIRECTION_OFFSETS[arms[0]];
        const side = (x + z) % 2 === 0 ? 1 : -1;
        // Keep lamp posts clear of front doors and their access paths at tile centres.
        let a = junction ? half + 0.05 : .32;
        const b = side * (half + (meta.sidewalk ? 0.054 : 0.016));
        const lot = originAt(x - side * dy, z + side * dx);
        const e = lot && buildingEntrance(grid, lot.originX, lot.originY);
        if (e?.forecourt && blocksDriveway(e, x + a * dx - b * dy, z + a * dy + b * dx)) {
          a = -a;
          if (blocksDriveway(e, x + a * dx - b * dy, z + a * dy + b * dx)) continue;
        }
        const px = x + a * dx - b * dy, pz = z + a * dy + b * dx;
        addLamp(px, pz, side * dy, -side * dx);
      }
    } else if (!rail) {
      const { width, height } = getBuildingSize(type,grid,x,z);
      paving.pad = foundationLevel(grid, x, z, width, height);
      if (type === 'marina_docks_small' || type === 'pier_large') continue;
      const ground = getGroundMaterial(type);
      if (ground === 'planting' || ground === 'grass' || ground === 'soil' || isFenceType(type)) continue;
      if (!isCarParkingType(type) && /^(park|playground|community_garden|campground|pond_|mountain_trail|animal_pens|greenhouse|soccer_|football_|baseball_|tennis)/.test(type)) continue;
      if (ground === 'furniture') {
        const post = type === 'lamp_vintage' || type.includes('signpost');
        paving.rect(x, z, post ? 0.13 : 0.55, post ? 0.13 : 0.34, 0.002, 0xaaa18e);
        continue;
      }
      const parcel = buildingLot(grid, x, z);
      const garden = ground === 'garden' || type === 'cabin_house' || type === 'mountain_lodge';
      const concrete = ground === 'wood' ? 0xa47b56 : ground === 'sand' ? 0xd8bc87
        : ground === 'concrete' || /factory|industrial|warehouse|airport|plant/.test(type) ? 0x999995 : 0xbfb8aa;
      if (!garden) {
        const gap = ground === 'standard' ? 0.04 : 0;
        if (parcel) paving.parcel(parcel, width - gap, height - gap, concrete);
        else paving.rect(x + (width - 1) / 2, z + (height - 1) / 2, width - gap, height - gap, 0.002, concrete);
      } else if ((building.constructionProgress ?? 100) >= 100 && hash(x, z, 42) < 0.74) {
        const edge = hash(x, z, 45) > 0.5 ? x - 0.388 : x + width - 0.612;
        const count = 2 + Math.floor(2 * hash(x, z, 46));
        for (let i = 0; i < count; i++) {
          const r = 0.036 + 0.04 * hash(x, z, 50 + i);
          const u = edge + r * (hash(x, z, i) - 0.5), v = z + height - 0.62 - i * 0.084;
          const p = parcel ? lotPoint(parcel, u - x - (width - 1) / 2, v - z - (height - 1) / 2) : { x: u, z: v };
          shrubs.push([p.x, 0.032, p.z,
            r, r * 0.91, r, hash(x, z, i + 12) < 0.5 ? 0x4d8244 : 0x749941]);
        }
      }
      const entrance = buildingEntrance(grid, x, z);
      if (entrance) {
        paving.approach(entrance);
        continue;
      }
      if (parcel) {
        const lot = roadsideLot(grid, x, z);
        if (!lot) continue;
        // 步道接人行道，停车场车道穿过路缘直达沥青面。地下车库的人行门单独接到电梯。
        const apron = (u: number, width: number, motor = false) => {
          const front = frontageAt(grid, lot, u);
          if (motor && !isCarRoadType(front.kind)) return;
          const edge = (motor ? ROAD_HALF_WIDTH[front.kind] : streetEdge(front.kind)) - .015;
          const start = lotPoint(lot, u, lot.size / 2 - .025);
          const vx = front.x - front.dx * edge - start.x, vz = front.z - front.dz * edge - start.z;
          const run = Math.hypot(vx, vz);
          if (run > .001) paving.parcel({
            cx: start.x + vx / 2, cz: start.z + vz / 2, dx: vx / run, dz: vz / run,
          }, width, run, motor ? 0x777a76 : concrete, .004);
        };
        const mirror = building.flipped ? -1 : 1;
        if (isCarParkingType(type)) {
          apron(parkingGateOffset(building), type === 'parking_tower' ? .22 : .32, true);
          if (type === 'parking_underground') apron(-8.5 / 20 * mirror, .16);
        } else {
          const portal = modelFor(building, x, z)?.portal;
          apron((portal?.u ?? 0) * mirror, portal ? .225 : .16);
        }
        continue;
      }
      // Other buildings retain their original apron.
      for (const dir of ['west', 'south', 'east', 'north'] as const) {
        const { dx, dy } = ROAD_DIRECTION_OFFSETS[dir];
        const cx = (width - 1) / 2, cz = (height - 1) / 2;
        const half = (dx ? width : height) / 2;
        const road = getType(x + Math.floor(cx + dx * (half + 0.5)), z + Math.floor(cz + dy * (half + 0.5)));
        if (!isRoadType(road) || road === 'highway' || road === 'road_ramp') continue;
        const start = cx * dx + cz * dy;
        const reach = 0.5 - streetEdge(road);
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
      for (const offset of railCenters) strip(rails, dir, 0, 0.5, offset, .0035, .01, 0xc6cbcf);
    }
  }
  [paving, asphalt, markings, rails].forEach((surface, i) => {
    if (!surface.indices.length) return;
    const mesh = surface.mesh(streetMaterial(i));
    mesh.renderOrder = i + 1;
    group.add(mesh);
  });

  // ---- 高架层（3D 低模）：高架道路 / 匝道 / 高架轨道 ----
  const ELEV_Y = DECK_HEIGHT;
  const signs: GuideSign[] = [];
  const elevated = new Surface(grid);
  for (let row = region.y; row < endY; row++) for (let col = region.x; col < endX; col++) {
    const tile = grid[row]?.[col];
    const e = tile?.elevated;
    if (!e) continue;
    const { x, y: z, building } = tile;
    if (e.type === 'rail' || e.type === 'station') {
      const net = e.railGrade === 'high_speed' ? 'high_speed' : 'standard';
      const conn = elevatedRailConnections(grid, grid.length, x, z, net);
      const isStation = e.type === 'station';
      const alongX = isStation
        ? e.axis !== 'ew'
        : (conn.north || conn.south || (!conn.east && !conn.west));
      const sx = Number(conn.south) - Number(conn.north), sz = Number(conn.west) - Number(conn.east);
      if (!isStation && sx && sz) {
        railCurve(x, z, sx, sz, elevated, elevated, elevated, ELEV_Y);
      } else {
        const width = isStation ? .6775 : .42;
        const cross = !isStation && (conn.north || conn.south) && (conn.east || conn.west);
        const w = alongX || cross ? 1 : width, d = !alongX || cross ? 1 : width;
        // A continuous deck spans each 20 m bay between piers.
        structures.push([x, ELEV_Y-.024, z, w, .048, d, isStation ? 0xc2c7cd : 0x969ca3]);
        for (const off of railCenters) {
          if (alongX || cross) elevated.rect(x, z + off, 1, .0035, ELEV_Y + .008525, 0xc6cbcf);
          if (!alongX || cross) elevated.rect(x + off, z, .0035, 1, ELEV_Y + .008525, 0xc6cbcf);
        }
      }
      if(!isStation && !!(conn.north||conn.south) !== !!(conn.east||conn.west)){
        // Extend the two side platforms only over contiguous straight viaduct.
        const reach=net==='high_speed'?6:5;
        let platformLength=0, platformOffset=0;
        for(const sign of [-1,1]) for(let i=1;i<=reach;i++){
          const tx=x+(alongX?i*sign:0),tz=z+(alongX?0:i*sign);
          const f=grid[tz]?.[tx]?.elevated;
          if(!f || (f.railGrade==='high_speed')!==(net==='high_speed')) break;
          if(f.type==='station'){
            if((f.axis!=='ew')===alongX) {
              // End halfway across the last cell, 100 / 120 m from the centre.
              const fraction=i===reach?.5:1;
              if(fraction>platformLength){
                platformLength=fraction;
                platformOffset=sign*(1-fraction)*.5;
              }
            }
            break;
          }
          if(f.type!=='rail') break;
          const link=elevatedRailConnections(grid,grid.length,tx,tz,net);
          if(alongX?(link.east||link.west):(link.north||link.south)) break;
        }
        if(platformLength) for(const side of [-1,1]){
          const section=(offset:number,bottom:number,width:number,h:number,length:number,paint:number)=>{
            const long=Math.min(length,platformLength);
            structures.push([x+(alongX?platformOffset:side*offset),bottom+h/2,z+(alongX?side*offset:platformOffset),
              alongX?long:width,h,alongX?width:long,paint]);
          };
          section(.259,.363,.164,.034,1,0xc0c6c6);
          section(.187,.397,.018,.001,1,0xffcb40);
          section(.307,.397,.014,.188,.014,0x697984);
          section(.25,.585,.196,.016,1,0xcbd8db);
        }
      }
      if (isStation) {
        const deck = decks && deckModel(tile);
        if (deck && decks) {
          const site: DetailSite = { ...deck, kind: 'asset', x, z, powered: true,
            base: roadHeightAt(grid, x, z, true) * TERRAIN_STEP_3D, proxy: [] };
          decks.push(site);
          stations.push({ start: structures.length, site });
        }
        // 低模车站：站台 + 雨棚 + 四角立柱
        structures.push([x, ELEV_Y + 0.03, z, 0.42, 0.012, 0.42, 0xd5dbe1]);
        structures.push([x, ELEV_Y + .24, z, 0.46, 0.05, 0.46, e.railGrade === 'high_speed' ? 0x9db7d6 : 0x8fb2c9]);
        for (const [dx, dz] of [[-.28,-.28],[.28,-.28],[-.28,.28],[.28,.28]]) {
          structures.push([x + dx, ELEV_Y + 0.04, z + dz, 0.03, 0.20, 0.03, 0x8a9199]);
        }
      } else if (building.type !== 'road' && building.type !== 'rail' && !isCarRoadType(building.type)) {
        structures.push([x, ELEV_Y / 2, z, 0.09, ELEV_Y, 0.09, 0x8a9199]);
      }
    } else {
      for (const layer of roadLayers(tile)) drawInterchangeDeck(elevated, grid, tile, layer, structures, signs);
    }
  }
  if (elevated.indices.length) {
    const mesh = elevated.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.renderOrder = 5;
    mesh.castShadow = true;
    group.add(mesh);
  }

  for (const collection of [structures, shrubs, bulbs, pools]) {
    for (const row of collection) row[1] += roadHeightAt(grid, row[0], row[2], true) * TERRAIN_STEP_3D;
  }
  for (const span of spans) structures.push(span);
  addSignals(group, signals, structures);
  addGuideSigns(group, grid, signs, structures);
  const supports = structures.length ? instances(group, structures, new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()) : null;
  if (supports) supports.name = 'Street structures';
  if (supports) for (const { start, site } of stations) {
    const heights = new Float32Array(6);
    for (let i = 0; i < heights.length; i++) heights[i] = supports.instanceMatrix.array[(start + i) * 16 + 13];
    site.proxy.push({ mesh: supports, start, heights });
  }
  if (shrubs.length) instances(group, shrubs, new THREE.IcosahedronGeometry(), new THREE.MeshLambertMaterial());
  return { supports, posts };
}

// 灯杆与挑臂在同一批次中相邻，灯头和光晕使用同一个路灯序号。
const fixtures = new WeakMap<THREE.InstancedMesh, {
  posts: number[]; bulbs: THREE.InstancedMesh; halos: THREE.InstancedMesh;
}>();
export function streetLights(mesh: THREE.InstancedMesh) {
  return fixtures.get(mesh);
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

export function createRoads(grid: Tile[][], night: number, region: TileRegion = { x: 0, y: 0, size: grid.length }, roadNet?: RoadNet, decks?: DetailSite[]): THREE.Group {
  const group = new THREE.Group();
  bindEntranceRoads(grid, roadNet);
  const bulbs: Instance[] = [], pools: Instance[] = [];
  const { supports, posts } = roadNetwork(group, grid, bulbs, pools, region, roadNet, decks);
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
    const heads = instances(group, bulbs, new THREE.BoxGeometry(), lamp);
    heads.name = 'Street light bulbs';
    instances(group, pools, new THREE.PlaneGeometry().rotateX(-Math.PI / 2), glow);
    const halos = instances(group, bulbs.map(([x, y, z]) => [x, y, z, 1, 1, 1, 0xffb452]), new THREE.PlaneGeometry(), halo);
    if (supports) fixtures.set(supports, { posts, bulbs: heads, halos });
    lights.set(group, { bulbs: lamp, pools: glow, halos: halo });
    updateLandscapeLights(group, night);
  }
  return group;
}
