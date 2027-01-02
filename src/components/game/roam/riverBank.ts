import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { noise } from './landscapeTextures';

const { smoothstep, lerp, clamp } = THREE.MathUtils;
export const WATER_LEVEL = -.055;

export function wetTile(tile?: Tile) {
  const type = tile?.building.type;
  return !!tile?.terrainWater || type === 'water' || type === 'bridge' || type === 'pier_large' || type === 'marina_docks_small';
}

// For a root offset from a dry tile centre, check the other three
// corners of the patch. Its actual bank can curve in either direction.
export function onBank(grid: Tile[][], x: number, z: number, nx: number, nz: number) {
  return wetTile(grid[z][nx]) || wetTile(grid[nz]?.[x]) || wetTile(grid[nz]?.[nx]);
}

type GridSurface = {
  positions: number[];
  colors: number[];
  indices: number[];
  vertex(x: number, y: number, z: number, color: THREE.Color): number;
};

// Uniform cubic B-spline basis. Adjacent patches see the same 3 rows of
// control points at their common edge, with the same first derivative.
function basis(t: number) {
  const s = 1 - t;
  return [s ** 3 / 6, (4 - 6*t*t + 3*t*t*t) / 6, (4 - 6*s*s + 3*s*s*s) / 6, t ** 3 / 6];
}

/** The mask samples tile centres. Only quads crossing the waterline need a
 * finer mesh. Land, water, depth tint and the editor all share these samples. */
export function meshBanks(axis: number[], mask: Uint8Array, land: GridSurface, lake: GridSurface) {
  const width = axis.length, mixed = new Uint8Array(mask.length);
  let count = 0;
  for (let j = 0; j < width - 1; j++) for (let i = 0; i < width - 1; i++) {
    const a = j * width + i;
    const sum = mask[a] + mask[a+1] + mask[a+width] + mask[a+width+1];
    if (sum > 0 && sum < 4) {
      mixed[a] = 1;
      count++;
    }
  }

  // Keep the vertex budget bounded on maps painted with many small ponds.
  const steps = count <= 160 ? 12 : count <= 260 ? 10 : count <= 980 ? 8 : count <= 2500 ? 6 : count <= 6200 ? 4 : 2;
  const weights = Array.from({ length: steps + 1 }, (_, i) => basis(i / steps));
  const split = new Map<number, number[]>();
  const dryColor = new THREE.Color(), waterColor = new THREE.Color(), color = new THREE.Color();
  const silt = new THREE.Color(0x88785b), sand = new THREE.Color(0xdac394), grass = new THREE.Color(0x638445);
  const shallows = new THREE.Color(0x619c86), edge = new THREE.Color(0x8eac8a);
  const points = new Uint32Array((steps + 1) ** 2);
  const bed = new Float32Array(4);
  const bankDepth = Array.from(mask, wet => wet - .5);
  const margins: number[] = [];
  const corners = [0, 0, 0, 0];
  const fractions = [0, 0, 0, 0];

  function face(a: number, b: number, c: number, water: boolean) {
    land.indices.push(a, b, c);
    if (water) lake.indices.push(a, b, c);
  }

  function refine(a: number) {
    const b = a + 1, c = a + width, d = c + 1;
    const saddle = mask[a] === mask[d] && mask[b] === mask[c];
    corners[0] = a; corners[1] = b; corners[2] = c; corners[3] = d;
    const left = land.positions[3*a], top = land.positions[3*a+2];
    const right = land.positions[3*b], bottom = land.positions[3*c+2];
    // Each grid edge is indexed by its origin and direction. Even a steep
    // bank shares vertices (including normals) with the next patch.
    const north = split.get(2*a) ?? [a], south = [c];
    const west = split.get(2*a+1) ?? [a], east = [b];
    split.set(2*a, north); split.set(2*a+1, west);
    split.set(2*c, south); split.set(2*b+1, east);
    north[steps] = b; south[steps] = d; west[steps] = c; east[steps] = d;
    // Open sea can reach the last row or column of the scenery. Extend
    // boundary samples for the spline instead of reading into the next row.
    const iz = Math.floor(a / width), ix = a % width;
    const above = Math.max(0, iz - 1) * width, below = Math.min(width - 1, iz + 2) * width;
    for (let j = 0; j <= steps; j++) {
      const v = j / steps, z = lerp(top, bottom, v);
      for (let k = 0; k < 4; k++) {
        const x = clamp(ix - 1 + k, 0, width - 1);
        bed[k] = weights[j][0]*mask[above+x] + weights[j][1]*mask[iz*width+x] +
          weights[j][2]*mask[(iz+1)*width+x] + weights[j][3]*mask[below+x];
      }
      for (let i = 0; i <= steps; i++) {
        const slot = j * (steps + 1) + i;
        const row = j === 0 ? north : j === steps ? south : undefined;
        const col = i === 0 ? west : i === steps ? east : undefined;
        const existing = row?.[i] ?? col?.[j];
        if (existing !== undefined) {
          points[slot] = existing;
          continue;
        }
        const u = i / steps, x = lerp(left, right, u);
        const w = weights[i];
        const wet = bed[0]*w[0] + bed[1]*w[1] + bed[2]*w[2] + bed[3]*w[3];
        const bend = .34 * (noise(.53*x + 4, .53*z) - .5) + .105 * (noise(1.63*x, 1.63*z) - .5)
          + .038 * (noise(5*x, 5*z) - .5);
        // Keep both orientations of diagonal streams connected. Protect the
        // centre of a one-tile island or pond from the smoothing kernel.
        const join = saddle ? 16*u*(1-u)*v*(1-v) : 0;
        const field = lerp(.5 - wet + bend, -.15, join);
        fractions[0] = (1-u)*(1-v); fractions[1] = u*(1-v);
        fractions[2] = (1-u)*v; fractions[3] = u*v;
        let elevation = 0, dry = 0, nearestDry = 2, nearestWet = 2;
        dryColor.setRGB(0,0,0);
        waterColor.setRGB(0,0,0);
        for (let k = 0; k < 4; k++) {
          const index = corners[k], t = fractions[k];
          const distance = (u - (k & 1)) ** 2 + (v - (k >> 1)) ** 2;
          if (!mask[index]) {
            nearestDry = Math.min(nearestDry, distance);
            dry += t;
            elevation += t * land.positions[index * 3 + 1];
            dryColor.add(color.fromArray(land.colors, 3 * index).multiplyScalar(t));
          } else {
            nearestWet = Math.min(nearestWet, distance);
            waterColor.add(color.fromArray(lake.colors, 3 * index).multiplyScalar(t));
          }
        }
        const profile = clamp(field, .34 - Math.sqrt(nearestDry), Math.sqrt(nearestWet) - .34);
        const dist = lerp(dry - .5, profile, smoothstep(Math.min(dry, 1-dry), 0, .22));
        const texture = noise(x * 1.7 + 11, z * 1.7);
        const beach = .13 + .19 * texture;
        const cover = smoothstep(dist, .035, beach);
        const rise = clamp(dist / (.18 + .11 * texture), -1, 1);
        const height = WATER_LEVEL + rise * (dist > 0 ? -WATER_LEVEL : .065) +
          (dry ? elevation / dry : 0) * smoothstep(dist, .02, .34);
        if (dry) dryColor.multiplyScalar(1/dry);
        if (dry < 1) waterColor.multiplyScalar(1/(1-dry));
        color.copy(silt).lerp(sand, smoothstep(dist, -.014, .12))
          .lerp(grass, (1 - smoothstep(texture, .18, .64)) * smoothstep(dist, .01, .1))
          .lerp(dryColor, cover);
        const index = land.vertex(x, height, z, color);
        const depth = smoothstep(-dist, .015, .42);
        color.copy(edge).lerp(shallows, smoothstep(-dist, 0, .14)).lerp(waterColor, depth);
        lake.vertex(x, WATER_LEVEL, z, color);
        bankDepth.push(-dist);
        points[slot] = index;
        if (row) row[i] = index;
        if (col) col[j] = index;
        if (dist > -.035 && dist < .125 && height < .004) margins.push(index);
      }
    }
    for (let j = 0; j < steps; j++) for (let i = 0; i < steps; i++) {
      const k = j * (steps + 1) + i;
      const p = points[k], q = points[k+1], r = points[k+steps+1], s = points[k+steps+2];
      const water = Math.max(bankDepth[p], bankDepth[q], bankDepth[r], bankDepth[s]) >= 0;
      face(p, r, q, water);
      face(q, r, s, water);
    }
  }

  for (let a = 0; a < mask.length; a++) if (mixed[a]) refine(a);

  // Stitch adjacent coarse faces to the refined edges without T-junctions.
  // The new centre sits exactly on the original SW–NE terrain diagonal.
  for (let j = 0; j < width - 1; j++) for (let i = 0; i < width - 1; i++) {
    const a = j * width + i;
    if (mixed[a]) continue;
    const b = a + 1, c = a + width, d = c + 1, water = !!mask[a];
    const north = split.get(2*a), west = split.get(2*a+1), south = split.get(2*c), east = split.get(2*b+1);
    if (!north && !west && !south && !east) {
      face(a, c, b, water);
      face(d, b, c, water);
      continue;
    }
    const mid = land.positions.length / 3;
    for (const surface of [land, lake]) {
      const pos = surface.positions;
      color.fromArray(surface.colors, b*3).lerp(dryColor.fromArray(surface.colors, c*3), .5);
      surface.vertex((pos[b*3]+pos[c*3])/2, (pos[b*3+1]+pos[c*3+1])/2, (pos[b*3+2]+pos[c*3+2])/2, color);
    }
    bankDepth.push(water ? .5 : -.5);
    for (const edge of [west ?? [a,c], south ?? [c,d]]) {
      for (let k = 1; k < edge.length; k++) face(mid, edge[k-1], edge[k], water);
    }
    for (const edge of [north ?? [a,b], east ?? [b,d]]) {
      for (let k = 1; k < edge.length; k++) face(mid, edge[k], edge[k-1], water);
    }
  }
  return { bankDepth, margins };
}
