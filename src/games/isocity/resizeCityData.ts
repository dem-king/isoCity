import { inBounds, makeLot } from './freeLots';
import { createInitialParkingState } from '@/games/isocity/realism/parking';
import { resizeDistricts } from '@/games/isocity/districts';
import { resizeHealthcare } from './realism/healthcareSave';
import { resizeInventory } from './inventory';
import type { GameState } from '@/games/isocity/types';

type CityData = Pick<GameState, 'cities' | 'serviceNodes' | 'parking' | 'trips' | 'districts' | 'inventory' | 'healthcare'>;

/** 与地块一起平移模拟数据，暂停时也能在原址查看服务覆盖、车位及在途行程。 */
export function resizeCityData(state: GameState, newSize: number): CityData {
  const delta = (newSize - state.gridSize) / 2;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < newSize && y < newSize;

  const cities = (state.cities ?? []).flatMap(city => {
    // 默认单城管理整张地图，多城则保留各自的实际辖区。
    const bounds = state.cities.length === 1
      ? { minX: 0, minY: 0, maxX: newSize - 1, maxY: newSize - 1 }
      : {
          minX: Math.max(0, city.bounds.minX + delta),
          minY: Math.max(0, city.bounds.minY + delta),
          maxX: Math.min(newSize - 1, city.bounds.maxX + delta),
          maxY: Math.min(newSize - 1, city.bounds.maxY + delta),
        };
    if (bounds.minX > bounds.maxX || bounds.minY > bounds.maxY) return [];
    return [{ ...city, bounds }];
  });

  const serviceNodes = (state.serviceNodes ?? []).flatMap(node => {
    const x = node.x + delta, y = node.y + delta;
    if (!inside(x, y)) return [];
    const moved = { ...node, x, y };
    if (node.id === `${node.type}:${node.x},${node.y}`) moved.id = `${node.type}:${x},${y}`;
    if (node.etaCache) {
      moved.etaCache = new Map<string, number>();
      const entries = node.etaCache instanceof Map ? node.etaCache : Object.entries<number>(node.etaCache);
      for (const [key, minutes] of entries) {
        const [tx, ty] = key.split(',').map(Number);
        if (inside(tx + delta, ty + delta)) moved.etaCache.set(`${tx + delta},${ty + delta}`, minutes);
      }
    }
    return [moved];
  });

  const trips = (state.trips ?? []).flatMap(trip => {
    const originX = trip.originX + delta, originY = trip.originY + delta;
    const destX = trip.destX + delta, destY = trip.destY + delta;
    if (!inside(originX, originY) || !inside(destX, destY)) return [];
    const moved = { ...trip, originX, originY, destX, destY };
    if (trip.path) {
      // 裁掉中途路段会使原路径进度失效，不能直接把两段断路拼在一起。
      if (trip.path.some(p => !inside(p.x + delta, p.y + delta))) return [];
      moved.path = trip.path.map(p => ({ ...p, x: p.x + delta, y: p.y + delta }));
    }
    return [moved];
  });

  const parking = { ...(state.parking ?? createInitialParkingState()) };
  parking.lots = parking.lots.flatMap(lot => {
    const x = lot.x + delta, y = lot.y + delta;
    if (lot.yaw !== undefined) {
      if (inBounds(makeLot(x, y, lot.size, [x, y, lot.yaw]), newSize)) return [{ ...lot, x, y }];
    } else if (inside(x, y) && x + lot.size <= newSize && y + lot.size <= newSize) {
      return [{ ...lot, key: `${x},${y}`, x, y }];
    }
    if (lot.operational) {
      if (lot.kind === 'bike') parking.bikeCapacity = Math.max(0, parking.bikeCapacity - lot.capacity);
      else {
        parking.totalCapacity = Math.max(0, parking.totalCapacity - lot.capacity);
        parking.totalOccupied = Math.max(0, Math.round((parking.totalOccupied - lot.occupied) * 10) / 10);
      }
    }
    return [];
  });
  const data: CityData = { cities, serviceNodes, trips, parking };
  if (state.healthcare) data.healthcare = resizeHealthcare(state.healthcare, delta, newSize);
  if (state.inventory) data.inventory = resizeInventory(state.inventory, delta, newSize, trips);
  if (state.districts?.length) data.districts = resizeDistricts(state.districts, state.gridSize, newSize);
  return data;
}
