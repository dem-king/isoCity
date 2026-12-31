/**
 * 城市生活出行 · 城市设施索引
 *
 * 把地块网格翻译成「谁住在哪、谁在哪上班、哪里能购物/上学/休闲、哪里能坐车坐地铁坐飞机」：
 * - 每个地点都解析出三个接驳口：行人门口（door）、机动车路缘（curb）、非机动车路缘（bikeCurb）；
 * - 公交站/线路直接复用 busNetwork 的真实规划结果（总站串联站牌的环线）；
 * - 结果按网格版本缓存，只在路网/建筑变化时重建。
 *
 * 画面层所有会动的单位（行人、骑行、汽车、公交乘客、轨道乘客、游客）都从这里取出发地与目的地，
 * 不允许再在路中间凭空生成。
 */

import type { Tile, BuildingType } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import { isRoadTile, isTraversableTileForMode } from '../utils';
import { findRecreationAreas } from '../gridFinders';
import { planBusLines, type BusLine } from '@/games/isocity/transit/busNetwork';
import { getLandmarkToolsByCategory } from '@/games/isocity/types/landmarks';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';

const RESIDENTIAL_TYPES = new Set<string>([
  'house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high',
  ...getLandmarkToolsByCategory('residential'),
]);

const COMMERCIAL_TYPES = new Set<string>([
  'shop_small', 'shop_medium', 'office_low', 'office_high', 'mall',
  ...getLandmarkToolsByCategory('commercial'),
  'farmers_market', ...getDecorToolsByCategory('vendor'),
]);

const SCHOOL_TYPES = new Set<string>(['school', 'university']);

/** 轨道/航空枢纽：地块类型 → 站点制式 */
const STATION_KIND_BY_TYPE: Partial<Record<BuildingType, StationKind>> = {
  subway_station: 'metro',
  rail_station: 'rail',
  grand_rail_terminal: 'high_speed',
  airport: 'airport',
};

export type StationKind = 'metro' | 'rail' | 'high_speed' | 'airport';
export type SiteRole = 'home' | 'job' | 'shop' | 'school' | 'leisure' | StationKind;

export interface TileCoord {
  x: number;
  y: number;
}

/** 城市里的一个可出行地点 */
export interface CitySite {
  /** 建筑左上角地块 */
  x: number;
  y: number;
  w: number;
  h: number;
  type: BuildingType;
  role: SiteRole;
  /** 人口 / 岗位 / 学位 / 访客容量（引力模型权重，也是出发强度） */
  capacity: number;
  /** 行人门口：紧邻建筑的可步行格（人行道/步行街/自行车道等） */
  door: TileCoord | null;
  /** 机动车路缘：紧邻建筑的机动车道格 */
  curb: TileCoord | null;
  /** 非机动车路缘：紧邻建筑的可骑行格 */
  bikeCurb: TileCoord | null;
  /** 是否为已建成、未废弃、通电的建筑 */
  operational: boolean;
}

export interface CityBusStop {
  /** 站牌地块 */
  x: number;
  y: number;
  /** 公交实际停靠的道路格（候车位置） */
  roadX: number;
  roadY: number;
  /** 停靠此站的线路 id */
  lineIds: number[];
}

export interface CityIndex {
  version: number;
  gridSize: number;
  homes: CitySite[];
  jobs: CitySite[];
  shops: CitySite[];
  schools: CitySite[];
  leisure: CitySite[];
  metroStations: CitySite[];
  railStations: CitySite[];
  highSpeedStations: CitySite[];
  airports: CitySite[];
  busLines: BusLine[];
  busStops: CityBusStop[];
  boundaryRoads: TileCoord[];
  /** 地块左上角 → 地点（用于返程时按目的地坐标找回门口/路缘） */
  siteByTile: Map<string, CitySite>;
  totalPopulation: number;
  totalJobs: number;
}

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export interface SiteDeps {
  grid: Tile[][];
  gridSize: number;
  version: number;
  buildBus?: boolean;
}

function isOperational(tile: Tile | undefined): boolean {
  if (!tile?.building) return false;
  const b = tile.building;
  return b.constructionProgress >= 100 && !b.abandoned && b.powered !== false;
}

/**
 * 在建筑占地外圈找第一个满足条件的接驳格（最多向外 4 格）。
 * 先扫四邻再扫四角，保持结果确定。
 */
function findAccessTile(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  w: number,
  h: number,
  accept: (tx: number, ty: number) => boolean
): TileCoord | null {
  for (let r = 1; r <= 4; r++) {
    const x0 = x - r;
    const y0 = y - r;
    const x1 = x + w - 1 + r;
    const y1 = y + h - 1 + r;
    // 先边后角：矩形环上非角点的格子
    for (let gx = x0; gx <= x1; gx++) {
      if (accept(gx, y0)) return { x: gx, y: y0 };
      if (accept(gx, y1)) return { x: gx, y: y1 };
    }
    for (let gy = y0 + 1; gy <= y1 - 1; gy++) {
      if (accept(x0, gy)) return { x: x0, y: gy };
      if (accept(x1, gy)) return { x: x1, y: gy };
    }
  }
  return null;
}

function inBounds(gridSize: number, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < gridSize && y < gridSize;
}

/** 解析一个地点的门口 / 路缘 / 骑行路缘 */
export function resolveSiteAccess(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  w: number,
  h: number
): { door: TileCoord | null; curb: TileCoord | null; bikeCurb: TileCoord | null } {
  const inside = (tx: number, ty: number) => tx >= x && tx < x + w && ty >= y && ty < y + h;
  const door = findAccessTile(grid, gridSize, x, y, w, h, (tx, ty) =>
    !inside(tx, ty) && isTraversableTileForMode(grid, gridSize, tx, ty, 'pedestrian')
  );
  const curb = findAccessTile(grid, gridSize, x, y, w, h, (tx, ty) =>
    !inside(tx, ty) && isRoadTile(grid, gridSize, tx, ty)
  );
  const bikeCurb = findAccessTile(grid, gridSize, x, y, w, h, (tx, ty) =>
    !inside(tx, ty) && isTraversableTileForMode(grid, gridSize, tx, ty, 'bicycle')
  );
  return { door, curb, bikeCurb };
}

/** 网格边缘上的机动车道格（车辆合法进出城的出入口） */
export function collectBoundaryRoadTiles(grid: Tile[][], gridSize: number): TileCoord[] {
  const out: TileCoord[] = [];
  const seen = new Set<number>();
  const push = (x: number, y: number) => {
    if (!inBounds(gridSize, x, y)) return;
    const key = y * gridSize + x;
    if (seen.has(key)) return;
    if (!isRoadTile(grid, gridSize, x, y)) return;
    seen.add(key);
    out.push({ x, y });
  };
  for (let i = 0; i < gridSize; i++) {
    push(i, 0);
    push(i, gridSize - 1);
    push(0, i);
    push(gridSize - 1, i);
  }
  return out;
}

function makeSite(
  tile: Tile,
  role: SiteRole,
  capacity: number,
  w: number,
  h: number,
  operational: boolean,
  access: { door: TileCoord | null; curb: TileCoord | null; bikeCurb: TileCoord | null }
): CitySite {
  return {
    x: tile.x,
    y: tile.y,
    w,
    h,
    type: tile.building.type,
    role,
    capacity,
    door: access.door,
    curb: access.curb,
    bikeCurb: access.bikeCurb,
    operational,
  };
}

/**
 * 构建城市设施索引（纯函数，结果确定）。
 * 没有接路（door/curb/bikeCurb 全为空）的地点不进入索引——它无法产生任何合法的出行。
 */
export function buildCityIndex(deps: SiteDeps): CityIndex {
  const { grid, gridSize, version } = deps;
  const index: CityIndex = {
    version,
    gridSize,
    homes: [],
    jobs: [],
    shops: [],
    schools: [],
    leisure: [],
    metroStations: [],
    railStations: [],
    highSpeedStations: [],
    airports: [],
    busLines: [],
    busStops: [],
    boundaryRoads: [],
    siteByTile: new Map(),
    totalPopulation: 0,
    totalJobs: 0,
  };
  if (!grid || gridSize <= 0) return index;

  const accessCache = new Map<number, { door: TileCoord | null; curb: TileCoord | null; bikeCurb: TileCoord | null }>();
  const getAccess = (x: number, y: number, w: number, h: number) => {
    const key = (y * gridSize + x) * 64 + w * 8 + h;
    let access = accessCache.get(key);
    if (!access) {
      access = resolveSiteAccess(grid, gridSize, x, y, w, h);
      accessCache.set(key, access);
    }
    return access;
  };

  const register = (site: CitySite) => {
    const key = tileKey(site.x, site.y);
    if (!index.siteByTile.has(key)) index.siteByTile.set(key, site);
  };
  const connected = (s: CitySite) => !!(s.door || s.curb || s.bikeCurb);

  for (let y = 0; y < gridSize; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < gridSize; x++) {
      const tile = row[x];
      if (!tile?.building) continue;
      const type = tile.building.type as BuildingType;
      const b = tile.building;
      const size = getBuildingSize(type);
      const w = size.width;
      const h = size.height;
      const operational = isOperational(tile);

      // 住宅：住了人的房子才会发出出行
      if (RESIDENTIAL_TYPES.has(type)) {
        if (!operational || !(b.population > 0)) continue;
        const site = makeSite(tile, 'home', Math.round(b.population), w, h, true, getAccess(x, y, w, h));
        if (!connected(site)) continue;
        index.homes.push(site);
        index.totalPopulation += site.capacity;
        register(site);
        continue;
      }

      // 交通枢纽
      const stationKind = STATION_KIND_BY_TYPE[type];
      if (stationKind) {
        if (!operational) continue;
        const site = makeSite(tile, stationKind, stationKind === 'airport' ? 200 : 1, w, h, true, getAccess(x, y, w, h));
        if (stationKind === 'airport' ? !(site.door || site.curb) : !site.door && !site.curb) continue;
        if (stationKind === 'metro') index.metroStations.push(site);
        else if (stationKind === 'rail') index.railStations.push(site);
        else if (stationKind === 'high_speed') index.highSpeedStations.push(site);
        else index.airports.push(site);
        register(site);
        continue;
      }

      if (!operational) continue;

      // 学校
      if (SCHOOL_TYPES.has(type)) {
        const capacity = Math.round((type === 'university' ? 260 : 160) * Math.pow(1.5, Math.max(0, (b.level || 1) - 1)));
        const site = makeSite(tile, 'school', capacity, w, h, true, getAccess(x, y, w, h));
        if (site.door || site.curb) {
          index.schools.push(site);
          register(site);
        }
      }

      // 岗位（含商业、工业、服务业、写字楼等一切有 jobs 的建筑）
      if (b.jobs > 0) {
        const site = makeSite(tile, 'job', Math.round(b.jobs), w, h, true, getAccess(x, y, w, h));
        if (site.door || site.curb) {
          index.jobs.push(site);
          index.totalJobs += site.capacity;
          register(site);
        }
        // 商业设施：可购物、也可作为游客目的地
        if (COMMERCIAL_TYPES.has(type) || (type === 'shop_small' || type === 'shop_medium' || type === 'mall')) {
          const shopSite = makeSite(tile, 'shop', Math.max(6, Math.round(b.jobs)), w, h, true, getAccess(x, y, w, h));
          if (shopSite.door || shopSite.curb) {
            index.shops.push(shopSite);
            register(shopSite);
          }
        }
      }
    }
  }

  // 休闲目的地（公园、球场、游乐场、可参观地标等）
  for (const area of findRecreationAreas(grid, gridSize)) {
    const tile = grid[area.y]?.[area.x];
    if (!tile || !isOperational(tile)) continue;
    const size = getBuildingSize(tile.building.type);
    const site = makeSite(tile, 'leisure', 40 + 10 * Math.max(1, tile.building.level || 1), size.width, size.height, true, getAccess(area.x, area.y, size.width, size.height));
    if (!site.door && !site.curb) continue;
    index.leisure.push(site);
    register(site);
  }

  // 公交线路与站牌（真实规划：总站串联站牌的闭合环线）
  if (deps.buildBus !== false) {
    const lines = planBusLines(grid, gridSize);
    index.busLines = lines;
    const stopMap = new Map<string, CityBusStop>();
    for (const line of lines) {
      for (const stop of line.stops) {
        const key = tileKey(stop.x, stop.y);
        let entry = stopMap.get(key);
        if (!entry) {
          entry = { x: stop.x, y: stop.y, roadX: stop.roadX, roadY: stop.roadY, lineIds: [] };
          stopMap.set(key, entry);
        }
        if (!entry.lineIds.includes(line.id)) entry.lineIds.push(line.id);
      }
    }
    index.busStops = [...stopMap.values()];
  }

  index.boundaryRoads = collectBoundaryRoadTiles(grid, gridSize);
  return index;
}

/** 按目的地/出发地建筑坐标找地点（取首个注册的地点；门口与路缘在同一建筑上一致） */
export function findSiteAt(index: CityIndex, x: number, y: number): CitySite | undefined {
  return index.siteByTile.get(tileKey(x, y));
}

/** 距目标格曼哈顿距离最近的站点/站牌（限定半径） */
export function nearestBusStop(
  stops: CityBusStop[],
  tile: TileCoord | null,
  radius: number
): CityBusStop | null {
  if (!tile) return null;
  let best: CityBusStop | null = null;
  let bestDist = radius + 1;
  for (const stop of stops) {
    const d = Math.abs(stop.roadX - tile.x) + Math.abs(stop.roadY - tile.y);
    if (d <= radius && d < bestDist) {
      best = stop;
      bestDist = d;
    }
  }
  return best;
}

/** 距目标格曼哈顿距离最近、且具备行人门口的站点（限定半径） */
export function nearestStation(
  stations: CitySite[],
  tile: TileCoord | null,
  radius: number
): CitySite | null {
  if (!tile) return null;
  let best: CitySite | null = null;
  let bestDist = radius + 1;
  for (const st of stations) {
    if (!st.door) continue;
    const d = Math.abs(st.door.x - tile.x) + Math.abs(st.door.y - tile.y);
    if (d <= radius && d < bestDist) {
      best = st;
      bestDist = d;
    }
  }
  return best;
}

/** 建筑是否接入机动车道（用于判断能否开车前往） */
export function hasCarAccess(site: CitySite): boolean {
  return !!site.curb;
}
