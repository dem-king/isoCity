import type { FreeRoadTileGeomMap, RoadNet, TileRoadGeom } from './types';
import { buildFreeRoadTileGeomAll, tileKey } from './geometry';

// RoadNet 是不可变对象（每次编辑产生新引用），用 WeakMap 缓存每格的几何，避免每帧重算。
const geomAllCache = new WeakMap<RoadNet, Map<string, TileRoadGeom[]>>();
const geomFirstCache = new WeakMap<RoadNet, FreeRoadTileGeomMap>();
const emptyFirst: FreeRoadTileGeomMap = new Map();

function getAllMap(net: RoadNet): Map<string, TileRoadGeom[]> {
  let map = geomAllCache.get(net);
  if (!map) {
    map = buildFreeRoadTileGeomAll(net);
    geomAllCache.set(net, map);
  }
  return map;
}

export function getFreeRoadGeomMap(net: RoadNet | undefined | null): FreeRoadTileGeomMap {
  if (!net) return emptyFirst;
  let map = geomFirstCache.get(net);
  if (!map) {
    const all = getAllMap(net);
    map = new Map();
    for (const [key, list] of all) {
      if (list.length > 0) map.set(key, list[0]);
    }
    geomFirstCache.set(net, map);
  }
  return map;
}

/** 该地块上全部自由道路边的格内几何（交叉口 / 分叉口可能有两条以上，按边创建顺序） */
export function getFreeRoadTileGeoms(
  net: RoadNet | undefined | null,
  x: number,
  y: number
): TileRoadGeom[] {
  if (!net) return [];
  return getAllMap(net).get(tileKey(x, y)) ?? [];
}

/** 该地块的主几何（归属边，先建的边优先） */
export function getFreeRoadTileGeom(
  net: RoadNet | undefined | null,
  x: number,
  y: number
): TileRoadGeom | undefined {
  if (!net) return undefined;
  return getAllMap(net).get(tileKey(x, y))?.[0];
}
