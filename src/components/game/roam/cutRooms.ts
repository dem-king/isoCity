import * as THREE from 'three';
import { getBuildingSize } from '@/lib/simulation';
import type { Entrance } from '../entrances';
import { isVilla } from '@/games/isocity/types/parking';
import { elevatorPlan, SHAFT } from './elevator';

type Bounds = [number, number, number, number, number, number];

// Local coordinates after baking, before instancing. An inset keeps the
// envelope intact wherever an exterior face coincides with a room wall.
function openings(entry: Entrance, legacyTower: boolean) {
  const x = entry.mirror * entry.u;
  const floor = entry.threshold.lift - entry.base;
  const boxes: Bounds[] = [];
  if (!legacyTower) {
    const half = entry.width / 2 - .008;
    // Civic lobbies already have a paving slab at the finished floor level.
    // Trim that surface under the room to avoid two floors at the same depth.
    boxes.push([x - half, x + half, floor + (entry.civic ? -.001 : .0002), floor + (entry.kind === 'home' && !elevatorPlan(entry) && !isVilla(entry.type) &&
        entry.type !== 'color_block_homes' ? .155 : .201),
      entry.v - entry.depth + .008, entry.v - .002]);
    // The opening extends to the curb side of the parcel, so a recessed door
    // remains accessible under a portico or between the wings of a mall.
    const revolving = entry.door === 'revolve';
    const clear = entry.civic ? entry.civic.doorWidth / 2 : revolving ? .09 : entry.door === 'swing' ? .045 : .0625;
    const { width, height } = getBuildingSize(entry.type);
    const edge = Math.max(width, height) / 2;
    boxes.push([x - clear, x + clear, floor + (entry.civic ? .006 : .0002), floor + (entry.civic?.doorHeight ?? (revolving ? .16 : entry.door === 'swing' ? .111 : .145)), entry.v - .025, edge + .005]);
    if (isVilla(entry.type)) {
      const centre = .4 * entry.mirror;
      boxes.push([centre - .115, centre + .115, .006, floor + .132, .757, 1.01]);
    }
  }
  const plan = elevatorPlan(entry);
  if (plan) {
    const { upperWidth, upperDepth, upperV, firstHeight, floorHeight, floors } = plan;
    const half = upperWidth / 2 - .008;
    const bottom = floor + firstHeight;
    const top = bottom + floorHeight * (floors - 1) - .013;
    boxes.push([x - half, x + half, bottom + .0002, top, upperV - upperDepth + .008, upperV - .002]);
    boxes.push([x - SHAFT.halfWidth, x + SHAFT.halfWidth, floor - .006, top, SHAFT.back, SHAFT.front]);
  }
  return boxes;
}

/** Cut the walkable volumes once per baked, mirrored prototype. Disjoint
 * triangles keep their original indices. For straddlers, emit each outside
 * polygon and pass only its inside remainder to the next half-space. The
 * room kit supplies jambs, walls and ceilings instead of generic CSG caps.
 * Consumes the source geometry. Add instance attributes after this step. */
export function cutRooms(geometry: THREE.BufferGeometry, entry: Entrance, legacyTower: boolean): THREE.BufferGeometry {
  const { position } = geometry.attributes;
  const originalCount = position.count;
  const xyz = position.array;
  const added: number[] = [];
  const cuts: { a: number; b: number; t: number }[] = [];
  const get = (i: number, axis: number) => i < originalCount
    ? xyz[i * 3 + axis] : added[(i - originalCount) * 3 + axis];
  function split(a: number, b: number, t: number) {
    const index = originalCount + cuts.length;
    cuts.push({ a, b, t });
    for (let k = 0; k < 3; k++) added.push(get(a, k) * (1 - t) + get(b, k) * t);
    return index;
  }
  let indices: ArrayLike<number> = geometry.index?.array ?? Array.from({ length: originalCount }, (_, i) => i);
  let changed = false;
  for (const box of openings(entry, legacyTower)) {
    const masks = new Uint8Array(originalCount + cuts.length);
    for (let i = 0; i < masks.length; i++) {
      const x = get(i, 0), y = get(i, 1), z = get(i, 2);
      masks[i] = (x <= box[0] ? 1 : x >= box[1] ? 2 : 0) |
        (y <= box[2] ? 4 : y >= box[3] ? 8 : 0) | (z <= box[4] ? 16 : z >= box[5] ? 32 : 0);
    }
    const next: number[] = [];
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2];
      if (masks[a] & masks[b] & masks[c]) {
        next.push(a, b, c);
        continue;
      }
      changed = true;
      const active = masks[a] | masks[b] | masks[c];
      if (!active) continue;
      let rest = [a, b, c];
      for (let face = 0; face < 6 && rest.length >= 3; face++) {
        if (!(active & (1 << face))) continue;
        const axis = face >> 1;
        const sign = face % 2 ? -1 : 1;
        const inside: number[] = [], outside: number[] = [];
        let prev = rest[rest.length - 1];
        let before = sign * (get(prev, axis) - box[face]);
        for (const index of rest) {
          const after = sign * (get(index, axis) - box[face]);
          if (before * after < 0) {
            const cut = split(prev, index, before / (before - after));
            inside.push(cut);
            outside.push(cut);
          }
          if (after >= 0) inside.push(index);
          if (after <= 0) outside.push(index);
          prev = index;
          before = after;
        }
        for (let j = 2; j < outside.length; j++) next.push(outside[0], outside[j - 1], outside[j]);
        rest = inside;
      }
    }
    indices = next;
  }
  if (!changed) return geometry;
  const result = new THREE.BufferGeometry();
  result.setIndex(new THREE.BufferAttribute(
    originalCount + cuts.length > 65535 ? new Uint32Array(indices) : new Uint16Array(indices), 1));
  for (const [name, src] of Object.entries(geometry.attributes)) {
    const size = src.itemSize;
    // Interpolate in the encoded domain. Normalization is linear on the
    // baked colors (Uint16) and normals (Int8), and UVs remain Float32.
    const ArrayType = src.array.constructor as THREE.TypedArrayConstructor;
    const data = new ArrayType((originalCount + cuts.length) * size);
    data.set(src.array);
    const integer = !(data instanceof Float32Array || data instanceof Float64Array);
    let cursor = originalCount * size;
    for (const { a, b, t } of cuts) for (let k = 0; k < size; k++) {
      const value = data[a * size + k] * (1 - t) + data[b * size + k] * t;
      data[cursor++] = integer ? Math.round(value) : value;
    }
    result.setAttribute(name, new THREE.BufferAttribute(data, size, src.normalized));
  }
  result.computeBoundingBox();
  result.computeBoundingSphere();
  geometry.dispose();
  return result;
}
