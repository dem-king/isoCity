import { supportsFreeLot } from '@/components/game/roadsideLots';
import type { FreeBuilding } from '@/games/isocity/freeBuildings';
import { lotCells, lotRadius, makeLot, overlaps, validFreeLot, type Square } from '@/games/isocity/freeLots';
import { getBuildingSize } from '@/lib/buildingSize';

/** 文件、分享码、联机和蓝图共用。相同的地形格可容纳多个建筑边角，按实际轮廓检查。 */
export function validFreeBuildings(value: unknown, width: number, height = width): value is FreeBuilding[] | undefined {
  if (value === undefined) return true;
  if (!Array.isArray(value) || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width < 1 || height < 1 || value.length > width * height) return false;
  const ids = new Set<number>();
  const cells = new Map<number, Square[]>();
  for (const b of value) {
    if (!b || !Number.isSafeInteger(b.id) || b.id <= 0 || b.id >= Number.MAX_SAFE_INTEGER || ids.has(b.id) ||
        typeof b.type !== 'string' || !supportsFreeLot(b.type) ||
        !validFreeLot(b.freeLot) ||
        ![b.level, b.population, b.jobs, b.fireProgress, b.age, b.constructionProgress].every(Number.isFinite) ||
        ![b.powered, b.watered, b.onFire, b.abandoned].every(flag => typeof flag === 'boolean') ||
        (b.flipped !== undefined && typeof b.flipped !== 'boolean') ||
        (b.style !== undefined && typeof b.style !== 'string') ||
        (b.parkingStress !== undefined && !Number.isFinite(b.parkingStress))) return false;
    ids.add(b.id);
    const [cx, cz] = b.freeLot;
    const lot = makeLot(cx, cz, getBuildingSize(b.type).width, b.freeLot);
    const r = lotRadius(lot) - 1e-6;
    if (cx - r < -.5 || cz - r < -.5 || cx + r > width - .5 || cz + r > height - .5) return false;
    for (const { x, y } of lotCells(lot)) {
      const key = y * width + x;
      const bucket = cells.get(key);
      if (!bucket) cells.set(key, [lot]);
      else {
        if (bucket.some(other => overlaps(lot, other))) return false;
        bucket.push(lot);
      }
    }
  }
  return true;
}
