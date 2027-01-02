import { buildingTiles, siteTile } from '@/games/isocity/freeBuildings';
import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import { isCarRoadType, isRoadType } from '@/lib/roadTypes';
import { isFenceType } from '@/games/isocity/types/decorations';
import { isWall } from '@/games/isocity/districts';
import { lotRadius } from '@/games/isocity/freeLots';
import { isLandmarkBuildingType, LANDMARK_BY_TYPE } from '@/games/isocity/types/landmarks';
import { isSchoolBuildingType } from '@/games/isocity/types/education';
import { isPedestrianGateType } from '@/games/isocity/types/orientation';
import { shellKind, type DetailSite } from './detailBuildings';
import { pitchOverview } from './assetPacks/recreation/overview';
import { orchardOverview } from './assetPacks/industrial/crops';
import { silhouette } from './modelSilhouette';
import { modelFor, modelYaw } from './modelRegistry';
import { gardenOverview } from './gardenModels';
import { buildingLot, frontageAt, lotPoint, roadsideLot, type BuildingLot } from '../roadsideLots';
import { buildingEntrance } from '../entrances';
import { appearanceCell } from '../buildingSprite';
import { footpathCells, isTreeSpecies, plantRow, plantTrees, treeSite, type TreeSite } from './vegetation';
import type { InteriorSite } from './interiors';
import { hasDriveway, villaCurb } from '../villaParking';
import { ROAD_HALF_WIDTH, type TileRegion } from './landscape';
import { foundationLevel } from '../terrainProjection';
import { terrainLevel, TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { cameraFloorLevel } from './camera';
import { fenceProfile, fenceSegments } from './fenceSegments';
import { onBank } from './riverBank';
import { noise } from './landscapeTextures';
import { constructionSite, createConstructionBatch, type ConstructionBatch, type ConstructionSite } from './construction';

// All dimensions below are in tiles, with y at the bottom of each part.
// A signed facade code encodes the architecture and whether the power is on.
const HOUSE = 1, FLAT = 2, GLASS = 3, WORKSHOP = 4, CURTAIN = 5;
const stone = 0xe7ddc9, trim = 0xe3e6df, steel = 0x536571, charcoal = 0x384551;
const walls = [0xe8c69f, 0xf1dfc2, 0xe6e1d7, 0xc98e72, 0xa2b9bc, 0xbfc6bf];
const roofs = [0x9d503b, 0xbb6845, 0x515e6a, 0x556e75, 0x714e47, 0x917561];
const greens = [0x497e4e, 0x679850, 0x3e7752, 0x7d9e50, 0x548848, 0x91aa58];
const quarterTurn = Math.PI / 2;

// 车道与居民实际出发的路缘对齐。无车道时仍在前院留出车位。
export function villaDriveway(grid: Tile[][], gx: number, gz: number) {
  const lot = buildingLot(grid, gx, gz);
  if (lot) {
    const u = siteTile(grid, gx, gz)?.building.flipped ? -.4 : .4;
    const street = roadsideLot(grid, gx, gz);
    const front = street && frontageAt(grid, street, u);
    const reach = front && isCarRoadType(front.kind) ? Math.max(0, front.distance - ROAD_HALF_WIDTH[front.kind]) : 0;
    return { ...lotPoint(lot, u, .875), dx: lot.dx, dz: lot.dz, reach,
      lift: foundationLevel(grid, gx, gz, 2, 2) * TERRAIN_STEP_3D, slope: 0 };
  }
  const curb = villaCurb(grid, gx, gz);
  const u = curb ? curb.x - gx : 1, v = curb ? curb.y - gz : 2;
  const dx = u < 0 ? -1 : u > 1 ? 1 : 0;
  const dz = v < 0 ? -1 : v > 1 ? 1 : 0;
  const x = gx + 0.5 + (dx ? dx * 0.875 : (u - 0.5) * 0.8);
  const z = gz + 0.5 + (dz ? dz * 0.875 : (v - 0.5) * 0.8);
  const road = curb && grid[curb.y][curb.x].building.type;
  const reach = isRoadType(road) ? 0.5 - ROAD_HALF_WIDTH[road] : 0;
  return { x, z, dx, dz, reach, lift: foundationLevel(grid, gx, gz, 2, 2) * TERRAIN_STEP_3D, slope: 0 };
}

function random(x: number, z: number, salt: number) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(salt, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function hippedRoof() {
  const a = [-0.5, -0.5, -0.5], b = [0.5, -0.5, -0.5];
  const c = [0.5, -0.5, 0.5], d = [-0.5, -0.5, 0.5];
  const l = [-0.31, 0.5, 0], r = [0.31, 0.5, 0];
  const positions = [d,c,r, d,r,l, b,a,l, b,l,r, c,b,r, a,d,l, a,b,c, a,c,d].flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Each tower section costs one box. Generate window bays in its local UVs so
// floors line up across each corner, including setback wings and rotated lots.
// Keep Three's Lambert lighting, shadows, fog and output color management.
function facadeMaterial(night: THREE.IUniform<number>) {
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = shader => {
    shader.uniforms.cityNight = night;
    shader.vertexShader = `
      attribute float facadeCode;
      varying vec2 vBays;
      flat out vec2 vFacade;
      varying vec2 vWallUv;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float span = abs(normal.x) > 0.5 ? length(instanceMatrix[2].xyz) : length(instanceMatrix[0].xyz);
      float height = length(instanceMatrix[1].xyz);
      float bay = abs(facadeCode) == 1.0 ? 0.19 : abs(facadeCode) == 5.0 ? 0.172 : 0.137;
      vec2 count = max(vec2(1.), floor(vec2(span / bay, height / 0.135) + 0.5));
      vBays = uv * count;
      // The seed must be constant across the face. Perspective interpolation
      // otherwise turns subpixel rounding into a different light per pixel.
      vFacade = vec2(facadeCode * (1.0 - abs(normal.y)),
        dot(instanceMatrix[3].xz, vec2(7.43, 13.87)) + normal.x + 2.0 * normal.z);
      vWallUv = uv;
    `);
    shader.fragmentShader = `
      uniform float cityNight;
      varying vec2 vBays;
      flat in vec2 vFacade;
      varying vec2 vWallUv;
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 footprint = fwidth(vBays);
      if (abs(vFacade.x) > 0.5) {
        bool curtain = abs(vFacade.x) == 5.0;
        bool glass = abs(vFacade.x) == 3.0 || curtain;
        bool factory = abs(vFacade.x) == 4.0;
        vec2 cell = fract(vBays);
        vec2 dist = abs(cell - vec2(0.5, factory ? 0.68 : 0.53));
        vec2 extent = curtain ? vec2(0.474, 0.436) : glass ? vec2(0.433, 0.378)
          : factory ? vec2(0.36, 0.15) : vec2(0.285, 0.305);
        vec2 aa = max(footprint * 0.56, vec2(0.012));
        vec2 mask = 1.0 - smoothstep(extent - aa, extent + aa, dist);
        float fine = 1.0 - smoothstep(0.35, 1.05, max(footprint.x, footprint.y));
        float windowMask = mix(4.0 * extent.x * extent.y, mask.x * mask.y, fine);
        vec2 index = floor(vBays);
        float sampleId = fract(sin(dot(index, vec2(12.9898, 78.233)) + vFacade.y) * 43758.5453);
        float suite = fract(sin(dot(floor(index * vec2(0.4, 1.0)), vec2(17.31, 56.62)) + vFacade.y) * 13427.18);
        float reveal = 0.72 + 0.28 * smoothstep(0.0, 0.32, vWallUv.y);
        float lintel = 1.0 - 0.26 * fine * smoothstep(0.87, 0.98, cell.y);
        vec3 wall = diffuseColor.rgb * reveal * lintel;
        vec3 pane = mix(vec3(0.035,0.068,0.085), vec3(0.27,0.47,0.59),
                        vWallUv.y * (glass ? 0.94 : 0.49));
        if (curtain) {
          float fresnel = 1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal)));
          vec3 sky = mix(vec3(0.20,0.41,0.52), vec3(0.34,0.57,0.66), fract(vFacade.y));
          pane = mix(vec3(0.016,0.062,0.089), sky, 0.12 + 0.8 * vWallUv.y);
          pane += vec3(0.26,0.29,0.30) * fresnel * fresnel;
        }
        pane *= 0.94 + fine * (sampleId - 0.5) * 0.42;
        pane *= 1.0 - 0.34 * fine * smoothstep(0.61, 0.85, cell.y);
        diffuseColor.rgb = mix(wall, pane, windowMask);
        vec3 light = glass && suite > 0.78 ? vec3(0.56, 0.78, 0.98) : vec3(1.0, 0.62, 0.27);
        float occupied = smoothstep(0.53, 0.62, mix(sampleId, suite, glass ? 0.68 : 0.4));
        float lit = mix(0.13, occupied * (0.32 + 0.47 * sampleId), fine);
        totalEmissiveRadiance += light * windowMask * lit * cityNight * step(0.5, vFacade.x);
      }
    `);
  };
  return material;
}

function sailGeometry() {
  const sail = new THREE.BufferGeometry();
  // A shallow fold gives the sail a belly instead of a paper-thin profile.
  sail.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.5,-0.5,0, 0,-0.5,0.12, -0.47,0.5,0,
    0,-0.5,0.12, 0.5,-0.5,0, -0.47,0.5,0,
  ], 3));
  sail.computeVertexNormals();
  return sail;
}

type Shape = 'wall' | 'box' | 'roof' | 'crown' | 'cone' | 'drum' | 'lamp' | 'sail';
type Lighting = { night: THREE.IUniform<number>; lamps: THREE.MeshLambertMaterial };
const lighting = new WeakMap<THREE.Group, Lighting>();

export function updateBuildingLights(group: THREE.Group, night: number): void {
  const state = lighting.get(group);
  if (!state) return;
  state.night.value = THREE.MathUtils.clamp(night, 0, 1);
  state.lamps.emissiveIntensity = state.night.value * 1.45;
}

export function createBuildings(
  grid: Tile[][], night: number, region: TileRegion = { x: 0, y: 0, size: grid.length }, sites?: DetailSite[],
  rooms?: InteriorSite[], trees: TreeSite[] = [], registerWork?: (batch: ConstructionBatch) => void,
): THREE.Group {
  const works: ConstructionSite[] = [];
  const proxies: { site: Pick<DetailSite, 'proxy'>; shape: Shape; start: number; end: number }[] = [];
  const group = new THREE.Group();
  group.name = 'City buildings';
  const parts: Record<Shape, number[]> = {
    wall: [], box: [], roof: [], crown: [], cone: [], drum: [], lamp: [], sail: [],
  };
  const facadeCodes: number[] = [];
  // Extra in-plane rotation only for inclined beams (windmills and rides).
  const beamTilts = new Map<number, number>();
  const fenceRises = new Map<number, number>();
  let base = 0;
  // 未使用精细模型的远景体块按地块的局部坐标绘制。
  let localLot: BuildingLot | undefined;
  function part(shape: Shape, x: number, y: number, z: number, w: number, h: number, d: number,
                color: number, yaw = 0, facade = 0) {
    if (localLot) {
      const p = lotPoint(localLot, x - localLot.cx, z - localLot.cz);
      x = p.x;
      z = p.z;
      yaw += localLot.yaw;
    }
    parts[shape].push(x, base + y + h / 2, z, w, h, d, color, yaw);
    if (shape === 'wall') facadeCodes.push(facade);
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw = 0) {
    part('box', x, y, z, w, h, d, color, yaw);
  }
  function beam(x: number, y: number, z: number, dx: number, dy: number, thickness: number, tint: number) {
    beamTilts.set(parts.box.length, Math.atan2(dy, dx));
    box(x + dx / 2, y + (dy - thickness) / 2, z, Math.hypot(dx, dy), thickness, thickness, tint);
  }
  function frontage(x: number, z: number, w: number, d: number) {
    if (isRoadType(grid[z + d]?.[x]?.building.type)) return { dx: 0, dz: 1 };
    if (isRoadType(grid[z]?.[x + w]?.building.type)) return { dx: 1, dz: 0 };
    if (isRoadType(grid[z - 1]?.[x]?.building.type)) return { dx: 0, dz: -1 };
    if (isRoadType(grid[z]?.[x - 1]?.building.type)) return { dx: -1, dz: 0 };
    return undefined;
  }

  function dock(x: number, z: number, s: number, powered: boolean, exhibit = false) {
    // The local u-axis runs from shore to the head of the pier. For a 2×2
    // marina the only dry neighbour may be off-centre, so give the gangway
    // its own lane and join it to the central walkway via a transverse pier.
    const wet = (px: number, pz: number) => {
      const t = grid[pz]?.[px]?.building.type;
      if (!t || t === 'water' || t === 'bridge' || t === 'pier_large' || t === 'marina_docks_small') return true;
      return t === 'empty' && (grid[pz]?.[px - 1]?.building.type === 'marina_docks_small' ||
        grid[pz - 1]?.[px]?.building.type === 'marina_docks_small' ||
        grid[pz - 1]?.[px - 1]?.building.type === 'marina_docks_small');
    };
    let dx = 1, dz = 0, lane = 0, best = -1;
    for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      for (let i = 0; i < s; i++) {
        const v = i - (s - 1) / 2, edge = (s + 1) / 2;
        const px = x - v * b, pz = z + v * a;
        const score = (wet(px - a * edge, pz - b * edge) ? 0 : 2) +
          (wet(px + a * edge, pz + b * edge) ? 1 : 0);
        if (score > best) {
          dx = a;
          dz = b;
          lane = v;
          best = score;
        }
      }
    }
    const yaw = -Math.atan2(dz, dx);
    const px = (u: number, v: number) => x + u * dx - v * dz;
    const pz = (u: number, v: number) => z + u * dz + v * dx;
    const timber = (u: number, v: number, w: number, d: number) => {
      box(px(u, v), 0.012, pz(u, v), w, 0.046, d, 0xb3855b, yaw);
      const planks = Math.round(Math.max(w, d) / 0.12);
      for (let i = 0; i < planks; i += 2) {
        const offset = (i + 0.5) / planks - 0.5;
        const pu = u + (w > d ? offset * w : 0), pv = v + (w > d ? 0 : offset * d);
        box(px(pu, pv), 0.057, pz(pu, pv), w > d ? w / planks : w, 0.004,
          w > d ? d : d / planks, 0xc49971, yaw);
      }
    };
    const uEnd = 0.36 * s;
    const start = s === 2 ? -0.72 : -0.8;
    // 帆船展池建在岸上，不延伸栈桥到相邻道路。
    if (exhibit) box(x, 0, z, 1.86, 0.012, 1.86, 0x54aebf);
    else {
      const abutment = -s / 2 - 0.24;
      box(px(abutment, lane), -0.075, pz(abutment, lane), 0.19, 0.097, 0.24, 0x918579, yaw);
    }
    timber((start + uEnd) * 0.5, 0, uEnd - start, 0.17);
    timber(uEnd, 0, 0.17, 0.78 * s);
    if (s === 2) {
      timber(start, 0, 0.17, 1.56);
      if (!exhibit) timber(-1.03, lane, 0.62, 0.19);
    }
    for (const sign of [-1, 1]) {
      for (const u of [uEnd, start + 0.04]) {
        const v = sign * (s === 1 && u !== uEnd ? 0.077 : 0.33 * s);
        part('drum', px(u, v), -0.14, pz(u, v), 0.066, 0.287, 0.066, 0x684732);
        part(powered && u === uEnd ? 'lamp' : 'box', px(u, v), 0.147, pz(u, v), 0.052, 0.032, 0.052, stone);
      }
    }
    const boat = (u: number, v: number, length: number, sail: boolean) => {
      const cx = px(u, v), cz = pz(u, v);
      part('drum', cx, -0.079, cz, length, 0.099, length * 0.35, 0x315168, yaw);
      part('drum', cx, 0.02, cz, length * 1.02, 0.035, length * 0.37, trim, yaw);
      box(cx, 0.055, cz, length * 0.43, 0.055, length * 0.24, 0x3c5965, yaw);
      box(cx, 0.11, cz, length * 0.46, 0.022, length * 0.27, stone, yaw);
      if (!sail) return;
      box(cx, 0.132, cz, 0.014, length * 0.91, 0.014, steel);
      const rig = yaw + 0.33;
      for (const sign of [-1, 1]) {
        const w = length * (sign === 1 ? 0.43 : 0.31);
        const offset = sign * (w * 0.5 + 0.011);
        part('sail', cx + Math.cos(rig) * offset, 0.15, cz - Math.sin(rig) * offset,
          w, length * (sign === 1 ? 0.82 : 0.59), length, sign === 1 ? 0xfff9ea : 0xe6b77c,
          rig + (sign === 1 ? 0 : Math.PI));
      }
    };
    if (s === 2) {
      boat(-0.02, 0.37, 0.78, true);
      boat(0.23, -0.39, 0.53, false);
    } else {
      boat(-0.08, -0.23, 0.44, false);
    }
  }
  // A lot can emit several shape streams and leave through any category branch.
  // Flush the ranges at the next lot boundary, excluding the permanent foundation.
  const shapes = Object.keys(parts) as Shape[];
  const starts = new Map<Shape, number>();
  let pending: DetailSite | undefined;
  let landscaped = false;
  function finishLot() {
    if (pending) for (const shape of shapes) {
      const start = starts.get(shape)!, end = parts[shape].length / 8;
      if (end > start) proxies.push({ site: pending, shape, start, end });
    }
    localLot = undefined;
    pending = undefined;
    landscaped = false;
  }
  function tree(x: number, z: number, height: number, seed: number, type = '') {
    // Modelled gardens bring their own planting. Keep distant crowns in the
    // shell batch so they disappear with it, never through an interior wall.
    if (landscaped) {
      box(x, 0, z, .026, height * .54, .026, 0x69543e);
      part('crown', x, height * .27, z, height * .69, height * .73, height * .69, greens[Math.floor(seed * greens.length)]);
      return;
    }
    trees.push(treeSite(x, z, base, height, seed, type));
  }
  const paths = footpathCells(grid, region);

  const endY = Math.min(grid.length, region.y + region.size);
  const endX = Math.min(grid.length, region.x + region.size);
  for (const tile of buildingTiles(grid, region.x, region.y, endX, endY)) {
      finishLot();
      const { x: gx, y: gz } = tile;
      const b = tile.building;
      const t = b.type;
      if (t === 'empty' || t === 'water' || t === 'rail' || isRoadType(t)) continue;
      base = terrainLevel(tile) * TERRAIN_STEP_3D;
      const cell = b.freeLot && appearanceCell(b.freeLot);
      const rand = (salt: number) => random(cell?.[0] ?? gx, cell?.[1] ?? gz, salt);
      const pick = (palette: number[], salt: number) => palette[Math.floor(rand(salt) * palette.length)];

      if (t === 'grass') {
        if (tile.zone !== 'none' || tile.terrainWater || terrainLevel(tile) > 7 || paths.has(gz * grid.length + gx)) continue;
        // A sparse undergrowth layer, deterministic across rebuilds. Empty
        // placeholders are excluded above, so trees never grow through lots.
        const street = rand(6) < 0.36 ? frontage(gx, gz, 1, 1) : undefined;
        if (street) {
          // 连续路缘每十米一株。弯角、路口和水边保留原来的单株落点。
          const { dx, dz } = street;
          const clear = (side: number) => {
            const i = gx - side * dz, j = gz + side * dx;
            return isRoadType(grid[j + dz]?.[i + dx]?.building.type) && !isRoadType(grid[j]?.[i]?.building.type) &&
              !onBank(grid, gx, gz, i + dx, j + dz);
          };
          if (clear(-1) && clear(1)) {
            const species = base > .5 || rand(5) < .23 ? 'tree_pine' : 'tree_oak';
            for (const side of [-1, 1]) {
              const x = gx + dx * .38 - side * dz * .25;
              const z = gz + dz * .38 + side * dx * .25;
              base = cameraFloorLevel(grid, x, z) * TERRAIN_STEP_3D;
              tree(x, z, .27 + rand(12 + side) * .09, rand(15 + side), species);
            }
            continue;
          }
        }
        const patch = noise(gx / 4.7 + 11, gz / 4.7);
        if (street || rand(1) < .016 + .47 * THREE.MathUtils.smoothstep(patch, .58, .92)) {
          const dx = street ? street.dx * .38 : rand(2) * .56 - .28;
          const dz = street ? street.dz * .38 : rand(3) * .56 - .28;
          // Only the dry centre is guaranteed to remain level on a bank.
          const bank = onBank(grid, gx, gz, gx + Math.sign(dx), gz + Math.sign(dz));
          const x = bank ? gx : gx + dx, z = bank ? gz : gz + dz;
          base = cameraFloorLevel(grid, x, z) * TERRAIN_STEP_3D;
          tree(x, z, street ? 0.27 + rand(4) * 0.09 : 0.25 + 0.22 * rand(4), rand(5), base > .5 ? 'tree_pine' : '');
          if (!street && patch > .74 && Math.hypot(dx, dz) > .2 && rand(7) < .48 &&
              !onBank(grid, gx, gz, gx - Math.sign(dx), gz - Math.sign(dz))) {
            base = cameraFloorLevel(grid, gx - dx, gz - dz) * TERRAIN_STEP_3D;
            tree(gx - dx, gz - dz, .16 + .14 * rand(8), rand(9), base > .5 ? 'tree_pine' : '');
          }
        }
        continue;
      }
      if (t === 'bridge') {
        const alongX = b.bridgeOrientation !== 'ew';
        const edge = b.bridgeTrackType === 'rail' || b.bridgeTrackType === 'hsr' ? 0.183 : 0.253;
        const tower = b.bridgeType === 'suspension' &&
          (b.bridgeIndex === 1 || b.bridgeIndex === (b.bridgeSpan ?? 0) - 2);
        for (const sign of [-1, 1]) {
          const px = gx + (alongX ? 0 : edge * sign), pz = gz + (alongX ? edge * sign : 0);
          box(px, 0.064, pz, alongX ? 1 : 0.021, 0.023, alongX ? 0.021 : 1, 0xc1ccca);
          box(px, 0.005, pz, tower ? 0.065 : 0.028, tower ? 0.86 : 0.07, tower ? 0.065 : 0.028, tower ? 0xab5644 : steel);
        }
        if (tower) box(gx, 0.73, gz, alongX ? 0.062 : 0.54, 0.065, alongX ? 0.54 : 0.062, 0xab5644);
        continue;
      }

      const { width, height } = getBuildingSize(t, grid, gx, gz);
      const lot = buildingLot(grid, gx, gz);
      const x = lot?.cx ?? gx + (width - 1) / 2, z = lot?.cz ?? gz + (height - 1) / 2;
      const s = Math.min(width, height);
      const level = THREE.MathUtils.clamp((b.level ?? 1) - 1, 0, 4);
      const power = b.powered && !b.abandoned ? 1 : -1;
      const flip = rand(2) < 0.5 ? -1 : 1;
      const chinese = b.style === 'sprites4-china';
      const gothic = b.style === 'sprites4-harry' || b.style === 'sprites4-medeival';
      const plaster = b.abandoned ? 0x8d8981 : chinese ? stone : gothic ? 0xae9f90
        : b.style === 'sprites4-industrial' ? 0xb5785b : pick(walls, 1);
      const roof = chinese ? 0x465b62 : gothic ? charcoal : pick(roofs, 7);

      if (isTreeSpecies(t)) {
        plantRow(trees, grid, paths, gx, gz, t, rand);
        continue;
      }
      if (t === 'tree') {
        // A planted tree remains visible when an alley is routed through it.
        // Set the trunk back from the centre lines of both crossing paths.
        const inset = paths.has(gz * grid.length + gx) ? .266 : 0;
        base = cameraFloorLevel(grid, x + inset, z + inset) * TERRAIN_STEP_3D;
        tree(x + inset, z + inset, 0.46 + rand(4) * 0.17, rand(3), base > .5 ? 'tree_pine' : '');
        continue;
      }
      // 自由围栏沿折线贴地，不立整格的挡土墙，也不通过相邻格猜测朝向。
      if (b.fencePaths && isWall(t)) {
        const design = modelFor(b, gx, gz);
        const profile = fenceProfile(t);
        for (const span of fenceSegments(grid, gx, gz, b.fencePaths)) {
          const { length, rise, yaw } = span;
          base = span.base;
          const start = parts.box.length / 8;
          if (rise) fenceRises.set(parts.box.length, rise);
          box(span.x, 0, span.z, length, profile.height, profile.depth, profile.color, yaw);
          // 掠过格角时只补一小截接缝，不把二十米的完整栅栏模型挤到一米以内。
          if (sites && design && length >= .05) {
            const site: DetailSite = {
              kind: 'asset', design, style: b.style, x: span.x, z: span.z, base, yaw,
              fence: { length, rise }, powered: power > 0, proxy: [],
            };
            sites.push(site);
            proxies.push({ site, shape: 'box', start, end: start + 1 });
          }
        }
        continue;
      }
      // 同一建筑的每个构件和车位采用同一标高，低侧用挡土墙补齐。
      base = foundationLevel(grid, gx, gz, width, height) * TERRAIN_STEP_3D;
      if (base > 0) {
        let low = base;
        const radius = lot ? lotRadius(lot) + 1 : 0;
        const left = lot ? Math.ceil(x - radius) : gx - 1, right = lot ? x + radius : gx + width;
        const top = lot ? Math.ceil(z - radius) : gz - 1, bottom = lot ? z + radius : gz + height;
        for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
          if (grid[j]?.[i]) low = Math.min(low, terrainLevel(grid[j][i]) * TERRAIN_STEP_3D);
        }
        if (base > low) box(x, low - base - .018, z, width - .04, base - low + .018, height - .04, 0x918a7f, lot?.yaw);
      }
      if (t === 'construction_site' || (b.constructionProgress ?? 100) < 100) {
        const yaw = modelYaw(grid, gx, gz, width, height);
        works.push(constructionSite(tile, x, z, base, yaw, width, height, rand(83)));
        continue;
      }

      const bay = hasDriveway(b) ? villaDriveway(grid, gx, gz) : undefined;
      if (bay) {
        const angle = Math.atan2(bay.dx, bay.dz);
        const apron = bay.reach / 2;
        box(bay.x + bay.dx * apron, 0, bay.z + bay.dz * apron, 0.18, 0.007, 0.25 + bay.reach, 0x93948e, angle);
        for (const side of [-0.078, 0.078]) {
          box(bay.x + side * bay.dz, 0.007, bay.z - side * bay.dx, 0.01, 0.003, 0.23, trim, angle);
        }
        box(bay.x - bay.dx * 0.094, 0.007, bay.z - bay.dz * 0.094, 0.115, 0.017, 0.022, stone, angle);
      }

      // Geometry must be identical for standalone previews and live chunks.
      // Only registration of the swap ranges depends on the runtime index.
      const entrance = buildingEntrance(grid, gx, gz);
      const kind = shellKind(b, gx, gz);
      if (kind) {
        // Keep the characteristic silhouette from skyline altitude to the
        // street. Align each entrance with the curb, including the second
        // cell along each edge of a two-tile parcel.
        const face = lot ?? bay ?? frontage(gx, gz, width, height)
          ?? (isRoadType(grid[gz + height]?.[gx + width - 1]?.building.type) ? { dx: 0, dz: 1 }
            : isRoadType(grid[gz + height - 1]?.[gx + width]?.building.type) ? { dx: 1, dz: 0 }
            : isRoadType(grid[gz - 1]?.[gx + width - 1]?.building.type) ? { dx: 0, dz: -1 }
            : isRoadType(grid[gz + height - 1]?.[gx - 1]?.building.type) ? { dx: -1, dz: 0 } : undefined);
        const yaw = entrance?.yaw ?? lot?.yaw ?? (face ? Math.atan2(face.dx, face.dz) : (b.flipped ? quarterTurn : 0));
        const mirror = entrance?.mirror ?? (lot && b.flipped ? -1 : 1);
        const sin = Math.sin(yaw), cos = Math.cos(yaw);
        const startWall = parts.wall.length / 8, startBox = parts.box.length / 8, startRoof = parts.roof.length / 8;
        const shell = (u: number, v: number, y: number, w: number, h: number, d: number,
                       paint: number, facade = 0) => {
          const across = u * mirror;
          part(facade ? 'wall' : 'box', x + across * cos + v * sin, y, z + v * cos - across * sin,
            w, h, d, paint, yaw, facade * power);
        };
        if (kind === 'villa') {
          shell(0, -.1, 0, 1.92, .012, 1.7, 0x7b984e);
          shell(0, -.17, .012, 1.54, .009, 1.18, 0xdcd2bf);
          shell(.24, .38, .021, .84, .008, .33, 0x38b5d4);
          for (const [u, v, w, d, h] of [[-.46, -.28, .46, .83, .67], [.02, -.45, .6, .54, .74], [.52, -.48, .41, .43, .62]]) {
            shell(u, v, .016, w, h - .046, d, 0xbfc6bf, GLASS);
            shell(u, v, h - .03, w + .032, .03, d + .03, 0xefe9e2);
          }
          shell(.52, -.2, .016, .39, .33, .17, 0xbfc6bf, GLASS);
        } else if (kind === 'cottage') {
          shell(0, 0, .002, .56, .173, .50, 0xf0dfbf, HOUSE);
          part('roof', x, .175, z, .57, .197, .623, 0x85513b, yaw + quarterTurn);
          shell(-.153, -.095, .203, .075, .14, .073, 0x986252);
          shell(0, .255, .014, .09, .111, .014, 0x8c5635);
        } else if (kind === 'bistro') {
          shell(0, 0, .002, .74, .235, .6, 0xe9d2b5, GLASS);
          shell(0, 0, .237, .768, .036, .627, 0xb77d63);
          shell(0, 0, .273, .705, .006, .566, 0x858380);
          shell(0, .363, .178, .708, .036, .133, 0xb94446);
          shell(0, .302, .259, .398, .061, .031, 0x8e3831);
        } else if (kind === 'shop') {
          shell(0, 0, .002, .74, .55, .46, 0x934e3b, HOUSE);
          shell(0, 0, .552, .75, .02, .47, 0x8e5846);
          shell(0, 0, .572, .72, .005, .44, 0x98948f);
          shell(0, .27, .222, .68, .05, .1, 0x345941);
          shell(.41, 0, .222, .1, .05, .37, 0x345941);
        } else {
          for (const [u, v, w, d, h] of [[.022, -.16, 1.2, .7, 2.257], [-.256, .444, .65, .51, 1.898]]) {
            shell(u, v, 0, w, h, d, 0x537284, CURTAIN);
            shell(u, v, h, w + .02, .028, d + .02, 0x9ca5aa);
          }
          shell(.35, -.15, 2.285, .23, .107, .37, 0xc0c7ca);
          shell(.27, .42, .003, .42, .26, .43, 0x857663, GLASS);
        }
        if (sites) {
          const site: DetailSite = { kind, style: b.style, entrance: entrance ?? undefined, x, z, base, yaw, mirror, powered: power > 0, proxy: [] };
          sites.push(site);
          if (entrance) rooms?.push({ entrance, detail: site, powered: site.powered, proxy: [], paint: plaster });
          proxies.push({ site, shape: 'wall', start: startWall, end: parts.wall.length / 8 },
            { site, shape: 'box', start: startBox, end: parts.box.length / 8 });
          if (startRoof < parts.roof.length / 8) proxies.push({ site, shape: 'roof', start: startRoof, end: parts.roof.length / 8 });
        }
        continue;
      }

      const model = modelFor(b, gx, gz);
      landscaped = !!model;
      if (model) {
        const yaw = entrance?.yaw ?? modelYaw(grid, gx, gz, width, height);
        const mirror = entrance?.mirror ?? (b.flipped ? -1 : 1);
        if (sites) {
          const site: DetailSite = {
            kind: 'asset', design: model, style: b.style, entrance: entrance ?? undefined,
            x, z, base, powered: power > 0, yaw, mirror, proxy: [],
          };
          sites.push(site);
          if (entrance) rooms?.push({ entrance, detail: site, powered: site.powered, proxy: [], paint: plaster });
          pending = site;
          for (const shape of shapes) starts.set(shape, parts[shape].length / 8);
        }
        if (pitchOverview(t, width, x, z, yaw, mirror, box)) continue;
        // Narrow street furniture disappears from a building-scale volume
        // filter. Use its measured dimensions here as well as at street level.
        if (t.startsWith('bench_') || t.startsWith('bin_') || t === 'street_bollard' || t.startsWith('lamp_')) {
          const c = Math.cos(yaw), sn = Math.sin(yaw);
          const piece = (u:number,y:number,v:number,w:number,h:number,d:number,paint:number,lit=false) =>
            part(lit ? 'lamp' : 'box', x + (u*c+v*sn)/20,y/20,z + (v*c-u*sn)/20,w/20,h/20,d/20,paint,yaw);
          if (t.startsWith('bench_')) {
            const bench = t === 'bench_concrete' ? stone : t === 'bench_metal' || t === 'bench_ornate' ? steel : 0x926443;
            piece(0,.37,0,1.96,.1,.49,bench);
            for (const sign of [-1,1]) piece(sign*.84,0,0,.105,.37,.45,steel);
            if (t !== 'bench_concrete' && t !== 'bench_log') piece(0,.46,-.25,1.92,.49,.07,bench);
          } else if (t.startsWith('lamp_')) {
            const h = t === 'lamp_path' ? .95 : t === 'lamp_modern' ? 4.89 : 3.84;
            piece(0,0,0,.125,h-.24,.125,steel);
            piece(0,h-.3,0,t === 'lamp_double' ? 1.77 : .32,.3,.31,0xffdb94,true);
          } else {
            const n = t === 'bin_recycling' ? 3 : t === 'bin_dual' ? 2 : 1;
            const w = t === 'street_bollard' ? .29 : n===3 ? .5 : .63;
            const h = t === 'bin_metal' ? .85 : t === 'street_bollard' ? .97 : 1.06;
            for (let i=0;i<n;i++) {
              const u=(i-(n-1)/2)*(w+.04);
              piece(u,0,0,w,h-.08,w,[steel,0x4c8965,0x5983ba][i]);
              piece(u,h-.08,0,w+.025,.08,w+.025,charcoal);
            }
          }
          continue;
        }
        // Open-air exhibits, piers, fences and parks already have regional
        // geometry for their waterline, paths and connected edges.
        const outdoors = model.id.startsWith('recreation:') || model.id.startsWith('garden:') ||
          /pier|dock|mooring|boardwalk|sailing|lighthouse|water_tower|farm$|_field$|_patch$|orchard|vineyard|apiary/.test(t) ||
          isFenceType(t) || isPedestrianGateType(t);
        const volumes = outdoors ? undefined : silhouette(model);
        if (volumes?.length) {
          const c = Math.cos(yaw), s = Math.sin(yaw);
          const themed = b.style && b.style !== 'sprites4';
          for (const p of volumes) {
            const facade = p.shape !== 'wall' ? 0 : p.skin === 'curtain' ? CURTAIN : p.skin === 'glass' ? GLASS :
              model.id.startsWith('industrial:') ? WORKSHOP : p.h > .42 ? FLAT : HOUSE;
            const paint = themed && p.shape === 'roof' ? roof : themed && facade ? plaster : p.color;
            part(p.shape, x + p.x * mirror * c + p.z * s, p.y, z + p.z * c - p.x * mirror * s,
              p.w, p.h, p.d, paint, yaw + mirror * p.yaw, facade * power);
          }
          if (entrance) {
            // Door panels are thinner than a skyline mass. Keep a closed inset
            // in the far batch at exactly the threshold used by pedestrians.
            const { threshold, door } = entrance;
            box(threshold.x + .005 * s, .01, threshold.z + .005 * c,
              door === 'revolve' ? .18 : .125, .153, .014, 0x364b51, yaw);
          }
          continue;
        }
      }
      if (t.startsWith('topiary_') || t === 'hedge_block' || t.startsWith('flower_') || t === 'fruit_orchard') {
        const yaw = entrance?.yaw ?? modelYaw(grid, gx, gz, width, height);
        const mirror = entrance?.mirror ?? (b.flipped ? -1 : 1);
        const c = Math.cos(yaw), sn = Math.sin(yaw);
        const planting = (shape: Shape, u: number, y: number, v: number, w: number, h: number, d: number,
                          color: number, angle = 0) => {
          part(shape, x + (u*mirror*c + v*sn)/20, y/20, z + (v*c - u*mirror*sn)/20,
            w/20, h/20, d/20, color, yaw + mirror*angle);
        };
        if (t === 'fruit_orchard') orchardOverview(planting);
        else gardenOverview(t, planting);
        continue;
      }

      if (!entrance) localLot = lot;
      const design = isLandmarkBuildingType(t) ? LANDMARK_BY_TYPE[t] : undefined;
      const category = design?.group;
      // Only replace the ground storey. Keep roofs, upper floors, foundations
      // and the driveway in the regional batches through every LOD transition.
      const room = !model && rooms && entrance && { entrance, powered: power > 0, proxy: [], paint: plaster };
      const startWall = parts.wall.length / 8, startBox = parts.box.length / 8;
      function recordStorey() {
        if (!room || !rooms) return;
        rooms.push(room);
        proxies.push({ site: room, shape: 'wall', start: startWall, end: parts.wall.length / 8 });
        if (startBox < parts.box.length / 8) proxies.push({ site: room, shape: 'box', start: startBox, end: parts.box.length / 8 });
      }
      // 低矮作物以成行田垄区分，蜂箱沿用现有箱体。
      if (category === 'agriculture' && /_field$|_patch$|vineyard|apiary/.test(t)) {
        const crop = t === 'wheat_field' ? 0xe4bd55 : t === 'sunflower_field' ? 0xf3cb32
          : t === 'pumpkin_patch' ? 0xde8032 : t === 'tomato_patch' ? 0xb64c3c : 0x769743;
        box(x, 0, z, 0.96, 0.024, 0.96, 0x94684a);
        if (t === 'apiary') {
          for (const dx of [-0.23, 0.23]) for (const dz of [-0.23, 0.23]) {
            box(x + dx, 0.024, z + dz, 0.21, 0.18, 0.16, 0xe4b45c);
          }
        } else {
          for (let i = -2; i <= 2; i++) box(x + i * 0.18, 0.024, z, 0.13, 0.08 + rand(i) * 0.05, 0.88, crop);
        }
        continue;
      }
      if (t === 'windmill' || t === 'grain_silo') {
        part('drum', x, 0, z, 0.43, 0.57, 0.43, t === 'windmill' ? stone : 0xaab5ba);
        part('cone', x, 0.57, z, 0.49, 0.18, 0.49, roof);
        if (t === 'windmill') {
          for (const sign of [-1, 1]) beam(x - 0.29, 0.46 - sign * 0.29, z + 0.24, 0.58, sign * 0.58, 0.05, charcoal);
        }
        continue;
      }
      const apartment = t.startsWith('apartment_') || t === 'brick_apartments' || t === 'color_block_homes';
      const farmstead = category === 'agriculture' &&
        /barn|coop|pasture|pig_pen|stable|farmhouse|tractor_shed|watermill|smokehouse|winery/.test(t);
      if (t === 'house_small' || t === 'house_medium' || t === 'mansion' || farmstead ||
          t === 'cabin_house' || t === 'mountain_lodge' || (category === 'residential' && !apartment)) {
        if (entrance) {
          const { width: w, depth: d, yaw } = entrance;
          const h = s > 1 || t === 'house_medium' ? .37 : .215;
          part('wall', x, 0, z, w, .215, d, plaster, yaw, HOUSE * power);
          box(entrance.threshold.x, 0, entrance.threshold.z, .125, .158, .016, charcoal, yaw);
          recordStorey();
          if (h > .215) part('wall', x, .215, z, w, h - .215, d, plaster, yaw, HOUSE * power);
          part('roof', x, h, z, w + .075, .15 * Math.sqrt(s), d + .08, roof, yaw);
          box(x + .17, h, z - .12, .05, .18, .056, 0x976651);
          tree(x + .39 * s, z - .36 * s, .32 + .13 * rand(11), rand(12));
          continue;
        }
        const w = (0.51 + rand(5) * 0.15) * s, d = (0.43 + rand(6) * 0.12) * s;
        const h = s > 1 ? 0.4 : t === 'house_medium' ? 0.29 : rand(8) + level * 0.08 > 0.67 ? 0.24 : 0.16;
        const yaw = rand(9) > 0.5 ? quarterTurn : 0;
        const px = x - flip * s * 0.055;
        const roofHeight = (gothic ? 0.25 : 0.15) * Math.sqrt(s);
        part('wall', px, 0, z, w, h, d, plaster, yaw, HOUSE * power);
        part('roof', px, h, z, w + 0.075, roofHeight, d + 0.08, roof, yaw);
        const { dx, dz } = frontage(gx, gz, width, height) ?? { dx: 0, dz: 1 };
        const doorX = px + dx * (yaw ? d : w) / 2, doorZ = z + dz * (yaw ? w : d) / 2;
        const facing = dx ? quarterTurn : 0;
        box(doorX, 0, doorZ, 0.093, 0.124, 0.025, chinese ? 0xa44636 : charcoal, facing);
        box(doorX + dx * 0.03, 0.125, doorZ + dz * 0.03, 0.15, 0.024, 0.11, roof, facing);
        box(doorX + dx * 0.055, 0, doorZ + dz * 0.055, 0.17, 0.02, 0.12, stone, facing);
        if (chinese) {
          box(px, h + roofHeight - 0.012, z, w * 0.87, 0.027, 0.033, 0x31464b, yaw);
        } else if (rand(3) > 0.28) {
          box(px + w * 0.25, h, z - d * 0.16, 0.063, roofHeight + 0.057, 0.074, 0x976651);
        }
        if (s > 1) {
          part('wall', x + flip * 0.55, 0, z + 0.26, 0.44, 0.29, 0.84, plaster, 0, HOUSE * power);
          part('roof', x + flip * 0.55, 0.29, z + 0.26, 0.92, 0.23, 0.52, roof, quarterTurn);
        }
        if (rand(10) > 0.15) tree(x + flip * 0.365 * s, z - 0.34 * s, 0.29 + rand(11) * 0.18, rand(12));
        continue;
      }

      if (apartment || t === 'office_low' || t === 'office_high' || t === 'future_city' ||
          t === 'glass_office' || t === 'tech_campus' || t === 'pool_resort' || category === 'skyscraper') {
        const office = !apartment && !design?.maxPop;
        const tall = t.endsWith('_high') || t === 'future_city' || category === 'skyscraper';
        // Narrow curtain-wall towers, terraced blocks and twin slabs use the
        // same instanced geometry. Keep a neighbourhood's style after edits.
        const variant = t === 'sky_garden_towers' || t === 'tech_campus' ? 3 : chinese || gothic ? 0 : Math.floor(rand(35) * 6);
        const slender = variant === 1 || variant === 5;
        const stepped = variant === 2 || variant === 5;
        const twins = variant === 3;
        const glazed = slender || office || variant === 4;
        const floors = tall ? 10 + level + Math.floor(rand(9) * 11) + (slender ? 4 : 0)
          : 4 + level + Math.floor(rand(9) * 5);
        const h = floors * 0.135;
        const w = twins ? 0.58 : slender ? 0.68 + 0.21 * rand(4) : 0.92 + 0.32 * rand(4);
        const d = variant === 4 ? 0.65 : 0.71 + 0.37 * rand(5);
        const px = x - flip * (twins ? 0.4 : variant === 0 ? 0.17 : 0.045);
        const pz = z + (rand(13) - 0.5) * 0.23;
        const color = slender ? pick([0x4a697c, 0x507477, 0x254655, 0x638091], 6)
          : office ? pick([0xa3babe, 0xe4ded5, 0x71899a, 0xbecac8], 6) : plaster;
        const code = (slender ? CURTAIN : glazed ? GLASS : FLAT) * power;
        const podium = entrance ? .26 : variant === 4 ? 0.44 : twins ? 0.17 : 0.30;
        const cornice = slender ? steel : trim;
        part('wall', x, 0, z, entrance?.width ?? 1.57, podium - 0.04, entrance?.depth ?? 1.47, 0xb3ada3, entrance?.yaw ?? 0, GLASS * power);
        recordStorey();
        localLot = lot;
        box(x, podium - 0.04, z, 1.63, 0.04, 1.53, cornice);

        const top = podium + h;
        const upperFloors = stepped ? Math.ceil(floors * 0.28) : 0;
        const ledge = top - upperFloors * 0.135;
        const crownW = w * (stepped ? 0.72 : 1), crownD = d * (stepped ? 0.75 : 1);
        const crownX = stepped ? px + 0.07 * flip : px;
        part('wall', px, podium, pz, w, ledge - podium, d, color, 0, code);
        if (stepped) {
          box(px, ledge - 0.02, pz, w + 0.058, 0.04, d + 0.058, cornice);
          part('wall', crownX, ledge, pz, crownW, top - ledge, crownD, color, 0, code);
          for (const sign of [-1, 1]) {
            box(px, ledge + 0.02, pz + sign * d * 0.44, w * 0.72, 0.063, d * 0.08, 0x537656);
          }
        }
        if (twins || variant === 0) {
          const wing = Math.ceil(floors * (twins ? 0.72 + 0.18 * rand(10) : 0.31 + 0.32 * rand(10))) * 0.135;
          const wingX = x + flip * 0.43;
          part('wall', wingX, podium, z + 0.14, 0.57, wing, 0.86, color, 0, code);
          box(wingX, wing + podium, z + 0.14, 0.61, 0.036, 0.90, trim);
          if (twins) part('wall', x, podium + wing * 0.53, z, 0.37, 0.14, 0.29, steel, 0, GLASS * power);
        }
        box(crownX, top, pz, crownW + 0.052, 0.04, crownD + 0.052, cornice);
        box(crownX, top + 0.04, pz, crownW - 0.055, 0.016, crownD - 0.055, 0x79878a);
        if (chinese || gothic) {
          part('roof', px, top + 0.04, pz, w + 0.15, gothic ? 0.45 : 0.26, d + 0.14, roof);
        } else if (slender) {
          for (const sign of [-1, 1]) {
            box(px + sign * (w / 2 - 0.03), podium, pz, 0.047,
              ledge - podium + (sign === flip ? 0.15 : 0.05), d + 0.045, 0xadc2c8);
          }
          part('wall', crownX, top + 0.05, pz, crownW * 0.74, 0.19, crownD * 0.67, steel, 0, code);
          if (tall) {
            box(crownX, top + 0.23, pz, 0.026, 0.41, 0.026, steel);
            if (power > 0) part('lamp', crownX, top + 0.64, pz, 0.036, 0.042, 0.036, 0xff8767);
          }
        } else {
          box(crownX - 0.09, top + 0.056, pz, crownW * 0.42, 0.12, crownD * 0.39, stone);
          for (let floor = 2; floor < floors - upperFloors; floor += variant === 4 ? 2 : 4) {
            if (variant === 4) {
              box(px, podium + floor * 0.135, pz, w + 0.083, 0.032, d + 0.084, trim);
            } else {
              for (const sign of [-1, 1]) {
                box(px, podium + floor * 0.135, pz + sign * d / 2, w * 0.87, 0.04, 0.14, trim);
              }
            }
          }
        }
        tree(x - 0.81, z + 0.78, 0.38, rand(15));
        tree(x + 0.75, z + 0.79, 0.34, rand(14));
        continue;
      }

      // 先处理街道小物，避免花盆和回收箱误入工厂的 plant、recycling 匹配。
      if (t.startsWith('bin_') || t === 'street_bollard') {
        const n = t === 'bin_recycling' ? 3 : t === 'bin_dual' ? 2 : 1;
        const w = t === 'street_bollard' ? 0.06 : 0.15;
        for (let i = 0; i < n; i++) {
          const px = x + (i - (n - 1) / 2) * 0.18;
          box(px, 0, z, w, 0.18, w, [steel, 0x4c8965, 0x5983ba][i]);
          box(px, 0.18, z, w + 0.01, 0.025, w + 0.01, charcoal);
        }
        continue;
      }
      if (t.startsWith('planter_')) {
        const h = .16, w = .27;
        part('drum', x, 0, z, w, h, w, 0xb06c49);
        for (let i = 0; i < 5; i++) part('crown', x + Math.cos(i * 1.26) * w * 0.3, h, z + Math.sin(i * 1.26) * w * 0.3,
          w * 0.45, 0.12, w * 0.45, t === 'planter_shrub' || i % 2 ? greens[i] : 0xe8a3ab);
        continue;
      }
      if (category === 'industrial' || t === 'mill_arts_center' || t === 'feed_mill' || t === 'cargo_wharf' ||
          /factory|plant|industrial|warehouse|recycling|sewage|water_treatment|logistics|desalination/.test(t)) {
        const h = 0.24 + rand(5) * 0.21;
        const color = pick([0xb38266, 0xc3b7a5, 0x9ea9ac, 0xa66552], 3);
        part('wall', x - 0.1 * s, 0, z, 0.6 * s, h, 0.72 * s, color, 0, WORKSHOP * power);
        for (let i = 0; i < 3; i++) {
          const rz = z + (i - 1) * 0.24 * s;
          part('roof', x - 0.1 * s, h, rz, 0.636 * s, 0.093, 0.244 * s, i === 1 ? steel : 0x849294);
          box(x - 0.1 * s, h + 0.074, rz, 0.36 * s, 0.028, 0.064, 0xbcced3);
        }
        if (t === 'cargo_wharf') {
          for (const sign of [-1, 1]) box(x + 0.57, 0, z - 0.35 + sign * 0.18, 0.61, 0.27, 0.29, sign > 0 ? 0x3f8395 : 0xb75643);
        } else if (t !== 'warehouse' && t !== 'freight_depot' && t !== 'vehicle_workshop') {
          const stackH = t === 'power_plant' ? 1.68 : 0.52 + s * rand(8) * 0.4;
          for (let i = 0; i < 2; i++) {
            const pz = z - (0.1 + i * 0.18) * s;
            part('drum', x + 0.31 * s, 0, pz, 0.095 * s, stackH, 0.095 * s, 0x985446);
            for (const band of [0.69, 0.88]) {
              part('drum', x + 0.31 * s, stackH * band, pz, 0.099 * s, stackH * 0.078, 0.099 * s, stone);
            }
          }
        }
        part('drum', x + 0.31 * s, 0, z + 0.19 * s, 0.21 * s, 0.34, 0.21 * s, 0xc8cecb);
        part('drum', x + 0.31 * s, 0.25, z + 0.19 * s, 0.215 * s, 0.027, 0.215 * s, steel);
        continue;
      }

      if (t === 'lighthouse' || t === 'water_tower' || t === 'lifeguard_tower' || t === 'observation_tower') {
        const light = t === 'lighthouse';
        part('drum', x, 0, z, 0.24, 0.82, 0.24, stone);
        part('drum', x, 0.43, z, 0.246, 0.18, 0.246, light ? 0xba4841 : steel);
        part('drum', x, 0.77, z, 0.41, 0.052, 0.41, charcoal);
        part(light ? 'lamp' : 'drum', x, 0.82, z, light ? 0.21 : 0.42, 0.24, light ? 0.21 : 0.42, light ? 0xffdc92 : 0xa5bcc5);
        part('cone', x, 1.06, z, 0.47, 0.18, 0.47, light ? 0xae4c42 : steel);
        continue;
      }
      if (isFenceType(t) || isPedestrianGateType(t) || t === 'stone_arch') {
        const gate = !isFenceType(t);
        const alongZ = gate ? b.orientation !== 1 : b.orientation === 1 ||
          grid[gz - 1]?.[gx]?.building.type === t || grid[gz + 1]?.[gx]?.building.type === t;
        const railHeight = t === 'fence_chainlink' || t === 'hoarding_construction' ? 2.4 :
          t === 'fence_iron' ? 1.75 : t === 'fence_bamboo' ? 1.81 :
          t.startsWith('fence_') || t === 'balustrade_stone' ? 1.15 : 3.25;
        for (const sign of [-1, 1]) {
          const post = gate ? .088 : .013;
          box(x + (alongZ ? 0 : sign * 0.4), 0, z + (alongZ ? sign * 0.4 : 0), post, gate ? 0.39 : railHeight/20, post, stone);
        }
        const depth = gate || railHeight > 3 ? .09 : .009;
        box(x, gate ? 0.34 : 0.005, z, alongZ ? depth : 1, gate ? 0.067 : railHeight/20-.005, alongZ ? 1 : depth,
          t === 'hedge_wall' ? 0x557c45 : gate ? 0xaa5441 : steel);
        continue;
      }

      if (t === 'space_program' || t === 'space_exhibition') {
        part('drum', x, 0, z, 1.6, 0.19, 1.6, steel);
        part('drum', x, 0.19, z, 0.39, 2.32, 0.39, trim);
        part('drum', x, 1.75, z, 0.4, 0.21, 0.4, charcoal);
        part('cone', x, 2.51, z, 0.39, 0.52, 0.39, stone);
        for (const sign of [-1, 1]) {
          part('drum', x + sign * 0.27, 0.19, z, 0.22, 1.23, 0.22, 0xc36d41);
          part('cone', x + sign * 0.27, 1.42, z, 0.22, 0.31, 0.22, trim);
        }
        box(x, 0, z - 0.68, 0.21, 2.39, 0.21, 0xa65740);
        for (const h of [0.51, 1.12, 1.72, 2.28]) box(x, h, z - 0.49, 0.29, 0.074, 0.64, steel);
        continue;
      }
      if (t === 'amusement_park' || t === 'ferris_wheel' || t === 'carnival_park') {
        // 独立摩天轮仅占 2×2，缩小轮圈并去掉两侧帐篷。
        const radius = Math.min(1.15, s * 0.41), center = radius + 0.3;
        for (const sign of [-1, 1]) {
          beam(x, center, z + 0.17, sign * 0.56, -center, 0.078, steel);
          beam(x, center, z - 0.17, sign * 0.56, -center, 0.078, steel);
        }
        box(x, center - 0.074, z, 0.15, 0.15, 0.43, 0xaf4934);
        for (let i = 0; i < 20; i++) {
          const a = i * Math.PI / 10, next = a + Math.PI / 10;
          const u = radius * Math.cos(a), v = radius * Math.sin(a);
          beam(x + u, center + v, z, radius * Math.cos(next) - u, radius * Math.sin(next) - v, 0.046, trim);
          if (i % 2 === 0) {
            beam(x, center, z, u, v, 0.024, trim);
            box(x + u, center + v - 0.17, z, 0.19, 0.166, 0.26, i % 4 === 0 ? 0xd95337 : 0x369caa);
            if (power > 0) part('lamp', x + u, center + v - 0.107, z, 0.194, 0.052, 0.268, 0xffdd85);
          }
        }
        if (t === 'ferris_wheel') continue;
        for (const sign of [-1, 1]) {
          part('cone', x + sign * 0.2875 * s, 0.31, z + 0.26 * s, 0.91, 0.49, 0.91, 0xd85b43);
          part('drum', x + sign * 0.2875 * s, 0, z + 0.26 * s, 0.81, 0.32, 0.81, stone);
          tree(x + sign * 0.375 * s, z - 0.355 * s, 0.64, rand(7 + sign));
        }
        continue;
      }

      if (category === 'sports' || t === 'modern_football_stadium' || t === 'splash_playground' ||
          /^(stadium|tennis|soccer|football|baseball|basketball|half_basketball|bleachers_field|swimming_pool)/.test(t)) {
        const stadium = t.includes('stadium');
        const water = t === 'swimming_pool' || t === 'splash_playground';
        if (stadium) part('drum', x, 0, z, s * 0.96, 0.36, s * 0.88, 0xa1b0b3);
        const y = stadium ? 0.36 : 0.012;
        const w = s * (stadium ? 0.62 : 0.84), d = w * 0.64;
        box(x, y, z, w, 0.018, d, water ? 0x54bbcf : t.includes('basketball') ? 0xb96c47 : 0x549665);
        for (const sign of [-1, 1]) {
          box(x + sign * w * 0.46, y + 0.018, z, 0.018, 0.006, d * 0.91, trim);
          box(x, y + 0.018, z + sign * d * 0.45, w * 0.94, 0.006, 0.018, trim);
          if (stadium) box(x, y, z + sign * d * 0.76, w * 0.92, 0.19, d * 0.23, trim);
        }
        box(x, y + 0.018, z, 0.017, 0.006, d * 0.92, trim);
        continue;
      }

      const fountain = /pond|fountain|waterfall|stream_|log_flume|river_rapids/.test(t);
      if (fountain || /park|bench_|garden|playground|golf|campground|trailhead|community_plot|hedge/.test(t)) {
        const count = t.startsWith('fountain') || t.startsWith('bench_') ? 0 : s * s * 3;
        for (let i = 0; i < count; i++) {
          const angle = 6.28 * i / count;
          const radius = (0.25 + 0.14 * rand(18 + i)) * s;
          tree(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius,
            0.25 + rand(53 + i) * 0.28, rand(i + 100));
        }
        if (fountain || t === 'park_large') {
          const r = fountain ? 0.64 : 0.35;
          part('drum', x, 0, z, s * r, 0.079, s * r, stone);
          part('drum', x, 0.079, z, s * r * 0.88, 0.012, s * r * 0.88, 0x64becd);
          part('drum', x, 0.091, z, 0.086, 0.22, 0.086, stone);
          part('drum', x, 0.29, z, 0.32, 0.043, 0.32, 0x86c8cb);
        } else {
          const seat = t === 'bench_concrete' ? stone : t === 'bench_metal' || t === 'bench_ornate' ? steel : 0x926443;
          box(x, 0.06, z, 0.31, 0.04, 0.087, seat);
          for (const sign of [-1, 1]) box(x + sign * 0.11, 0, z, 0.033, 0.06, 0.075, seat);
          if (t !== 'bench_concrete' && t !== 'bench_log') box(x, 0.04, z - 0.035, 0.31, 0.14, 0.033, seat);
        }
        continue;
      }

      if (t === 'dune_beach') {
        box(x, 0, z, 0.96, 0.028, 0.96, 0xe9cf9b);
        for (const sign of [-1, 1]) part('crown', x + sign * 0.31, 0.028, z - 0.21, 0.16, 0.12, 0.15, 0x829958);
        continue;
      }
      if (t === 'marina_docks_small' || t === 'pier_large' || t === 'sailing_museum') {
        dock(x, z, s, power > 0, t === 'sailing_museum');
        continue;
      }
      if (/pier|dock|boardwalk|sailboat|speedboat|viewing_deck|water_steps|kayak|swan_pedal/.test(t)) {
        for (const sign of [-1, 1]) {
          box(x + sign * 0.31 * s, -0.07, z, 0.075, 0.29, 0.075, 0x775541);
        }
        box(x, 0.17, z, s * 0.7, 0.042, 0.06, 0x8e7154);
        continue;
      }
      if (t.startsWith('lamp_') || t.includes('signpost') || t === 'notice_board') {
        const h = t === 'lamp_path' ? 0.14 : 0.34;
        box(x, 0, z, 0.027, h, 0.027, charcoal);
        if (t === 'lamp_double') {
          box(x, h - 0.02, z, 0.27, 0.02, 0.021, charcoal);
          for (const sign of [-1, 1]) part('lamp', x + sign * 0.12, h, z, 0.073, 0.1, 0.073, 0xffdb94);
        } else if (t.startsWith('lamp_')) part('lamp', x, h, z, 0.073, 0.1, 0.073, 0xffdb94);
        else box(x, 0.24, z, 0.28, 0.13, 0.06, steel);
        continue;
      }

      // Retail, civic and other service buildings.
      if (entrance) {
        const { width: w, depth: d, yaw } = entrance;
        const restaurant = entrance.kind === 'restaurant';
        const paint = restaurant ? 0xad4f43 : 0x427567;
        part('wall', x, 0, z, w, .22, d, plaster, yaw, GLASS * power);
        box(entrance.threshold.x, 0, entrance.threshold.z, .13, .158, .016, charcoal, yaw);
        recordStorey();
        box(x, .22, z, w + .045, .031, d + .045, paint, yaw);
        box(x, .251, z, w - .045, .012, d - .045, 0x9b9792, yaw);
        box(x - .13, .263, z, .13, .061, .12, 0xb7bdbd);
        continue;
      }
      const small = t.startsWith('food_') || t.startsWith('kiosk_') || t === 'security_booth' || t === 'farmers_market';
      const retail = small || t.startsWith('shop_') || t === 'mall' || category === 'commercial' || t === 'grand_department_store';
      const w = (small ? 0.39 : 0.77) * s, d = (small ? 0.36 : 0.62) * s;
      const h = small ? 0.18 : retail ? 0.24 + 0.10 * (s - 1) : 0.33 + rand(14) * 0.27;
      const accent = t === 'fire_station' || t === 'hospital' ? 0xb84439
        : t === 'police_station' ? 0x416582 : pick([0xbb5947, 0xdfaa4b, 0x488486, 0x617b99], 5);
      part('wall', x, 0, z, w, h, d, plaster, 0, power * (retail ? GLASS : FLAT));
      box(x, h, z, w + 0.05, 0.045, d + 0.05, retail ? accent : trim);
      box(x, h + 0.045, z, w - 0.053, 0.026, d - 0.053, 0x778389);
      const { dx, dz } = frontage(gx, gz, width, height) ?? { dx: 0, dz: 1 };
      box(x + dx * (w / 2 + 0.035), h * 0.61, z + dz * (d / 2 + 0.035),
        (dx ? d : w) * 0.77, 0.049, 0.15, accent, dx ? quarterTurn : 0);
      if (t === 'hospital') {
        box(x, h + 0.072, z, 0.62, 0.022, 0.21, accent);
        box(x, h + 0.072, z, 0.21, 0.024, 0.62, accent);
      } else if (t === 'city_hall' || t === 'museum' || isSchoolBuildingType(t) || design?.culturalVenue) {
        for (let i = -2; i <= 2; i++) {
          part('drum', x + i * w * 0.173, 0, z + d * 0.59, 0.093, h + 0.04, 0.093, stone);
        }
        part('roof', x, h + 0.04, z, w + 0.2, 0.31, d + 0.44, 0x668986);
        part('drum', x, h + 0.18, z, 0.51, 0.39, 0.51, stone);
        part('cone', x, h + 0.57, z, 0.62, 0.32, 0.62, 0x547977);
      } else if (t === 'airport' || t === 'military_airport') {
        part('drum', x, h, z, 0.32, 1.06, 0.32, stone);
        part('wall', x, h + 1.06, z, 0.55, 0.24, 0.55, steel, 0, GLASS * power);
        box(x, h + 1.3, z, 0.64, 0.08, 0.64, trim);
      } else if (small || gothic || chinese) {
        part('roof', x, h + 0.055, z, w + 0.11, gothic ? 0.32 : 0.13, d + 0.16, roof);
      } else {
        box(x - w * 0.22, h + 0.071, z, 0.19, 0.066, 0.19, 0xb7bdbd);
      }
  }

  finishLot();
  const state: Lighting = {
    night: { value: 0 },
    lamps: new THREE.MeshLambertMaterial({ emissive: 0xffbe72 }),
  };
  lighting.set(group, state);
  updateBuildingLights(group, night);
  const position = new THREE.Vector3(), scale = new THREE.Vector3(), rotation = new THREE.Quaternion();
  const matrix = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), color = new THREE.Color();
  const forward = new THREE.Vector3(0, 0, 1);
  const geometries: Record<Shape, () => THREE.BufferGeometry> = {
    wall: () => new THREE.BoxGeometry(), box: () => new THREE.BoxGeometry(),
    roof: hippedRoof, crown: () => new THREE.IcosahedronGeometry(0.5, 0),
    cone: () => new THREE.ConeGeometry(0.5, 1, 8),
    drum: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
    lamp: () => new THREE.BoxGeometry(),
    sail: sailGeometry,
  };
  for (const shape of Object.keys(parts) as Shape[]) {
    const data = parts[shape];
    if (!data.length) continue;
    const geometry = geometries[shape]();
    if (shape === 'wall') {
      geometry.setAttribute('facadeCode', new THREE.InstancedBufferAttribute(new Float32Array(facadeCodes), 1));
    }
    const material = shape === 'wall' ? facadeMaterial(state.night)
      : shape === 'lamp' ? state.lamps : new THREE.MeshLambertMaterial({ flatShading: true });
    if (shape === 'sail') material.side = THREE.DoubleSide;
    const mesh = new THREE.InstancedMesh(geometry, material, data.length / 8);
    mesh.name = shape;
    mesh.castShadow = shape !== 'lamp';
    mesh.receiveShadow = true;
    for (let i = 0; i < data.length; i += 8) {
      position.fromArray(data, i);
      scale.fromArray(data, i + 3);
      const tilt = shape === 'box' ? beamTilts.get(i) : undefined;
      rotation.setFromAxisAngle(tilt === undefined ? up : forward, tilt ?? data[i + 7]);
      matrix.compose(position, rotation, scale);
      if (shape === 'box' && fenceRises.size) matrix.elements[1] = fenceRises.get(i) ?? matrix.elements[1];
      mesh.setMatrixAt(i / 8, matrix);
      mesh.setColorAt(i / 8, color.setHex(data[i + 6]));
    }
    for (const proxy of proxies) {
      if (proxy.shape !== shape) continue;
      const { site, start, end } = proxy;
      const heights = new Float32Array(end - start);
      for (let i = start; i < end; i++) heights[i - start] = mesh.instanceMatrix.array[16 * i + 13];
      site.proxy.push({ mesh, start, heights });
    }
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  if (works.length) {
    const batch = createConstructionBatch(works);
    group.add(batch.mesh);
    if (registerWork) registerWork(batch);
    else batch.update(grid, 0, 0);
  }
  plantTrees(group, trees);
  return group;
}
