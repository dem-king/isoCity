import { buildingsInBounds, siteTile } from './freeBuildings';
import { getBuildingSize } from '@/lib/buildingSize';
import type { Building, Tile } from '@/types/game';

export type FreeLot = NonNullable<Building['freeLot']>;
export type LotPose = { cx: number; cz: number; dx: number; dz: number };
export type Square = LotPose & { size: number };
/** 手建地块的 x/y 就是世界中心。分区建筑的 x/y 仍为分区原点。 */
export type BuildingLot = Square & { x: number; y: number; yaw: number; free?: true };

export const MAX_FREE_SIZE = 10;
const EPS = 1e-6;

export function validFreeLot(pose: unknown): pose is FreeLot {
  return Array.isArray(pose) && pose.length === 3 && pose.every(Number.isFinite) &&
    Math.abs(pose[2]) <= Math.PI * 2;
}

export function makeLot(x: number, y: number, size: number, [cx, cz, yaw]: FreeLot): BuildingLot {
  return { x, y, size, cx, cz, yaw, dx: Math.sin(yaw), dz: Math.cos(yaw), free: true };
}

export function fixedLot(grid: Tile[][], x: number, y: number) {
  const b = siteTile(grid, x, y)?.building;
  if (!b?.freeLot || !validFreeLot(b.freeLot)) return;
  const { width, height } = getBuildingSize(b.type);
  if (width !== height || width > MAX_FREE_SIZE) return;
  const lot = makeLot(x, y, width, b.freeLot);
  if (inBounds(lot, grid.length)) return lot;
}

export function lotRadius(lot: Square) {
  return (Math.abs(lot.dx) + Math.abs(lot.dz)) * lot.size / 2;
}

export function inBounds(lot: Square, side: number) {
  const r = lotRadius(lot) - EPS;
  return Math.min(lot.cx, lot.cz) - r >= -.5 && Math.max(lot.cx, lot.cz) + r <= side - .5;
}

// 分离轴检测，允许两个地块恰好共边。只看轴对齐包围盒会误伤整排斜街。
export function overlaps(a: Square, b: Square) {
  const x = b.cx - a.cx, z = b.cz - a.cz;
  const span = Math.abs(a.dx * b.dx + a.dz * b.dz) + Math.abs(a.dx * b.dz - a.dz * b.dx);
  const on = (p: Square) => Math.max(Math.abs(x * p.dx + z * p.dz), Math.abs(x * p.dz - z * p.dx));
  return on(a) < (a.size + b.size * span) / 2 - EPS && on(b) < (b.size + a.size * span) / 2 - EPS;
}

export function* lotCells(lot: Square) {
  const r = lotRadius(lot) + .5;
  for (let y = Math.ceil(lot.cz - r); y <= lot.cz + r; y++) {
    for (let x = Math.ceil(lot.cx - r); x <= lot.cx + r; x++) {
      if (overlaps(lot, { cx: x, cz: y, dx: 0, dz: 1, size: 1 })) yield { x, y };
    }
  }
}

/** 索引只做粗筛。多栋地块可同时穿过同一地形格，不必保留矩形占位格。 */
export function* nearbyFixedLots(grid: Tile[][], cx: number, cz: number, reach: number) {
  const radius = MAX_FREE_SIZE / Math.SQRT2 + reach;
  for (const b of buildingsInBounds(grid, cx - radius, cz - radius, cx + radius, cz + radius)) {
    yield makeLot(b.freeLot[0], b.freeLot[1], getBuildingSize(b.type).width, b.freeLot);
  }
}

export function freeLotTouchesCell(grid: Tile[][], x: number, y: number) {
  const cell = { cx: x, cz: y, dx: 0, dz: 1, size: 1 };
  for (const lot of nearbyFixedLots(grid, x, y, .5)) if (overlaps(lot, cell)) return true;
  return false;
}

/** 在地块局部坐标中检测有宽度的路段。两个方向相同的贴边道路可以共边。 */
export function crossesSegment(lot: Square, ax: number, az: number, bx: number, bz: number, radius: number) {
  const { cx, cz, dx, dz } = lot;
  const u = (ax - cx) * dz - (az - cz) * dx, v = (ax - cx) * dx + (az - cz) * dz;
  const a = (bx - cx) * dz - (bz - cz) * dx, b = (bx - cx) * dx + (bz - cz) * dz;
  const r = lot.size / 2 + radius - EPS;
  if (Math.min(a, u) >= r || Math.max(a, u) <= -r || Math.min(b, v) >= r || Math.max(b, v) <= -r) return false;
  const len = Math.hypot(a - u, b - v);
  if (!len) return false;
  return Math.abs(a * v - b * u) < lot.size / 2 * (Math.abs(a - u) + Math.abs(b - v)) + (radius - EPS) * len;
}
