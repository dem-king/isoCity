import { siteTile } from '@/games/isocity/freeBuildings';
import type { Building, Tile } from '@/types/game';
import { isVilla, villaCurb } from '@/components/game/villaParking';
import { frontageAt, roadsideLot, type RoadsideLot } from '@/components/game/roadsideLots';
import { isBikeAllowedType, isCarRoadType, isPedestrianWalkableType, isRoadBridgeTrack } from '@/lib/roadTypes';
import { hasRoadTravel } from '@/games/isocity/roadNet/travel';
import { isCarParkingType, isParkingBuildingType } from '@/games/isocity/types/parking';
import { isVehicleGateType } from '@/games/isocity/types/orientation';

/** The two-row surface lots have a through aisle on their local X axis. */
export function parkingYaw(type: string, yaw: number) {
  return ['parking_lot', 'parking_lot_eco', 'ev_charging_lot', 'park_and_ride'].includes(type)
    ? yaw - Math.PI / 2 : yaw;
}

/** Project the centre of the model's ramp or lift lane, including mirrored sites. */
export function parkingGateOffset(b: Building) {
  const u = b.type === 'parking_underground' ? 6.7 : b.type === 'parking_tower' ? -1.54 : 0;
  return u * (b.flipped ? -1 : 1) / 20;
}

function adjacent(grid: Tile[][], x: number, y: number, size: number, accepts: (t: Tile) => boolean) {
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < size; i++) {
      const col = side === 1 ? x + size : side === 3 ? x - 1 : x + i;
      const row = side === 0 ? y + size : side === 2 ? y - 1 : y + i;
      const t = grid[row]?.[col];
      if (t && !t.terrainSpan && accepts(t)) return { x: col, y: row, yaw: side * Math.PI / 2 };
    }
  }
}

/** Use the same gate for capacity, the model and both traffic directions. */
export function parkingEntrance(grid: Tile[][], x: number, y: number, size: number) {
  const b = siteTile(grid, x, y)?.building;
  if (!b || !isParkingBuildingType(b.type)) return;
  const lot = roadsideLot(grid, x, y);
  if (lot) {
    const front = frontageAt(grid, lot, parkingGateOffset(b));
    if (grid[front.access.y][front.access.x].elevated?.ramp ||
        (b.type === 'bike_parking' ? !isBikeAllowedType(front.kind) : !isCarRoadType(front.kind))) return;
    return { ...front.access, yaw: parkingYaw(b.type, lot.yaw) };
  }
  if (b.freeLot) return;
  const gate = adjacent(grid, x, y, size, t => {
    if (t.elevated?.ramp) return false;
    const { type, bridgeTrackType } = t.building;
    if (type === 'bridge') return isRoadBridgeTrack(bridgeTrackType);
    if (b.type === 'bike_parking') return isBikeAllowedType(type);
    return isVehicleGateType(type) || isPedestrianWalkableType(type) && (isCarRoadType(type) || hasRoadTravel(t, 'motor'));
  });
  if (gate) return { ...gate, yaw: (parkingYaw(b.type, gate.yaw) + 2 * Math.PI) % (2 * Math.PI) };
}

/** 居民私家车、停车场车辆及交通模拟共用入口。偏心车道可能落在相邻道路格。 */
export function streetCurb(grid: Tile[][], lot: RoadsideLot, type: Building['type'], door = lot.front.access) {
  if (!isCarRoadType(lot.front.kind)) return;
  if (isVilla(type)) return villaCurb(grid, lot.x, lot.y);
  if (isCarParkingType(type)) {
    const gate = parkingEntrance(grid, lot.x, lot.y, lot.size);
    return gate && { x: gate.x, y: gate.y };
  }
  return door;
}

export function motorEntrance(grid: Tile[][], x: number, y: number, size: number) {
  const type = siteTile(grid, x, y)?.building.type;
  if (!type) return;
  if (isCarParkingType(type)) return parkingEntrance(grid, x, y, size);
  if (['bus_terminal', 'container_port', 'cargo_wharf'].includes(type)) {
    return adjacent(grid, x, y, size, t => isCarRoadType(t.building.type) || hasRoadTravel(t, 'motor'));
  }
}

/** Landward deck points along +Z. Prefer a connected water exit opposite it. */
export function dockYaw(grid: Tile[][], x: number, y: number, n: number) {
  let best = -Infinity, yaw = 0;
  for (let side = 0; side < 4; side++) {
    const c = Math.round(Math.cos(side * Math.PI / 2)), s = Math.round(Math.sin(side * Math.PI / 2));
    let score = 0;
    for (let i = 0; i < n; i++) {
      const px = x + (n - 1) / 2 + (i - (n - 1) / 2) * c, py = y + (n - 1) / 2 - (i - (n - 1) / 2) * s;
      const front = grid[py + c * (n + 1) / 2]?.[px + s * (n + 1) / 2]?.building.type;
      const back = grid[py - c * (n + 1) / 2]?.[px - s * (n + 1) / 2]?.building.type;
      if (back === 'water') score += 3;
      if (front && front !== 'water' && front !== 'empty') score += isCarRoadType(front) ? 8 : 4;
    }
    if (score > best) { best = score; yaw = side * Math.PI / 2; }
  }
  return yaw;
}
