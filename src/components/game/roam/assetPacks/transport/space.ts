import { siteTile } from '@/games/isocity/freeBuildings';
import { depthOf, parcels, isParcel } from '@/games/isocity/types/sports';
import { terminalZ } from './airfield';
import type { Tile } from '@/types/game';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { foundationLevel, roadHeightAt } from '../../../terrainProjection';
import { buildingLot } from '../../../roadsideLots';
import { modelYaw } from '../../modelRegistry';
import { stationYaw } from './index';

export type Pose = { x: number; z: number; lift: number; dx: number; dz: number; slope: number };
export type Waypoint = [x: number, z: number, height: number];
export const unit = (v: number) => Math.min(1, Math.max(0, v));
export function space(grid: Tile[][], x: number, y: number, size: number, deck = false) {
  const tile = deck ? grid[y][x] : siteTile(grid, x, y)!;
  const type=tile.building.type;
  if(!deck && isParcel(type)) size=parcels[type];
  const depth=deck?size:depthOf(type,size);
  const lot = deck ? undefined : buildingLot(grid, x, y);
  const yaw = deck ? stationYaw(tile.elevated?.axis) : modelYaw(grid, x, y, size, depth);
  // Keep the exact axes of a roadside lot for stalls, ramps and walking alike.
  const c = lot ? Math.cos(yaw) : Math.round(Math.cos(yaw));
  const s = lot ? Math.sin(yaw) : Math.round(Math.sin(yaw));
  const m = deck || !tile.building.flipped ? 1 : -1;
  const cx = lot?.cx ?? x + (size - 1) / 2;
  const cz = lot?.cz ?? y + (depth - 1) / 2 + (type==='airport'&&!deck?terminalZ/20:0);
  const base = (deck ? roadHeightAt(grid, x, y, true) : foundationLevel(grid, x, y, size, depth)) * TERRAIN_STEP_3D;
  function local(px: number, pz: number, lift = base): Waypoint {
    const a = 20 * (px - cx), b = 20 * (pz - cz);
    return [m * (a * c - b * s), a * s + b * c, 20 * (lift - base)];
  }
  function world([u, v, h]: Waypoint, du = 0, dv = -1, slope = 0): Pose {
    return {
      x: cx + (m * u * c + v * s) / 20, z: cz + (v * c - m * u * s) / 20, lift: base + h / 20,
      dx: m * du * c + dv * s, dz: dv * c - m * du * s, slope
    };
  }
  return { local, world, base, m };
}
export type Site = ReturnType<typeof space>;

const segment = (a: Waypoint, b: Waypoint) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Arc length sampling. Round bends within the adjacent clearances only. */
export function route(site: Site, nodes: Waypoint[], progress: number, radius = 0, reverse = false) {
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < nodes.length; i++) {
    total += segment(nodes[i - 1], nodes[i]);
    lengths.push(total);
  }
  function at(d: number): Waypoint {
    const i = lengths.findIndex(end => end >= d);
    if (i < 0) return nodes[nodes.length - 1];
    const a = nodes[i], b = nodes[i + 1], start = i ? lengths[i - 1] : 0;
    const t = unit((d - start) / (lengths[i] - start || 1));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  const d = total * unit(progress), r = Math.max(.001, Math.min(radius, d, total - d));
  const a = at(d - r), b = at(d + r), p = at(d);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * (reverse ? -1 : 1);
  if (!len) return site.world(p);
  if (d > 0 && d < total) for (let i = 0; i < 3; i++) p[i] = (a[i] + 2 * p[i] + b[i]) / 4;
  return site.world(p, (b[0] - a[0]) / len, (b[1] - a[1]) / len, (b[2] - a[2]) / len);
}

export function faceRoad(p: Pose, road: Pose, progress: number) {
  const t = unit(progress / .1);
  const angle = Math.atan2(road.dz, road.dx) + t * Math.atan2(road.dx * p.dz - road.dz * p.dx, road.dx * p.dx + road.dz * p.dz);
  return { ...p, dx: Math.cos(angle), dz: Math.sin(angle), slope: road.slope * (1 - t) + p.slope * t };
}
