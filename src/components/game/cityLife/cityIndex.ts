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

import { buildingTiles, siteTile } from '@/games/isocity/freeBuildings';
import type { Tile, BuildingType } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import { streetCurb } from '@/games/isocity/transit/frontage';
import { findPathForMode, isRoadTile, isTraversableTileForMode } from '../utils';
import { isVilla, villaCurb } from '../villaParking';
import { roadsideLot } from '../roadsideLots';
import { entranceAccess, entranceKind, invalidateEntrances } from '../entrances';
import { findRecreationAreas } from '../gridFinders';
import { planBusLines, type BusLine } from '@/games/isocity/transit/busNetwork';
import { planRailLines, type RailLine } from '@/games/isocity/transit/railLines';
import { getLandmarkToolsByCategory } from '@/games/isocity/types/landmarks';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';
import { EDUCATION_PROFILES, getEducationProfile } from '@/games/isocity/types/education';
import { isStation } from '../roam/assetPacks/streets/residents';
import { RESIDENTIAL_TYPES } from '@/games/isocity/realism/healthcare';
import { isRetail } from '@/games/isocity/inventory';

const COMMERCIAL_TYPES = new Set<string>([
  'shop_small', 'shop_medium', 'office_low', 'office_high', 'mall',
  ...getLandmarkToolsByCategory('commercial'),
  'farmers_market', ...getDecorToolsByCategory('vendor'),
]);

// 学校类教育建筑（含幼儿园/中小学/职校/特殊教育/国际学校，不含公共图书馆）
const SCHOOL_TYPES = new Set<string>(
  Object.entries(EDUCATION_PROFILES).filter(([, profile]) => profile.isSchool).map(([type]) => type)
);

/** 轨道/航空枢纽：地块类型 → 站点制式 */
const STATION_KIND_BY_TYPE: Partial<Record<BuildingType, StationKind>> = {
  subway_station: 'metro',
  rail_station: 'rail',
  grand_rail_terminal: 'high_speed',
  airport: 'airport',
};

export type StationKind = 'metro' | 'rail' | 'high_speed' | 'airport';
export type SiteRole = 'home' | 'job' | 'medical' | 'shop' | 'school' | 'leisure' | StationKind;

export interface TileCoord {
  x: number;
  y: number;
}

/** 城市里的一个可出行地点 */
export interface CitySite {
  /** 独立建筑为精确中心，固定格建筑为左上角格心。 */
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
  hospitals: CitySite[];
  leisure: CitySite[];
  metroStations: CitySite[];
  railStations: CitySite[];
  highSpeedStations: CitySite[];
  airports: CitySite[];
  busLines: BusLine[];
  busStops: CityBusStop[];
  /** 轨道线路（普铁 / 高铁 / 地铁，已按连通分量 + 站序规划） */
  railLines: RailLine[];
  boundaryRoads: TileCoord[];
  /** 建筑坐标 → 地点（用于返程时按目的地坐标找回门口/路缘） */
  siteByTile: Map<string, CitySite>;
  /** 仅在规划乘车行程时确认下车后的接驳段，按路网版本缓存结果。 */
  canWalkFromStop: (from: TileCoord, to: TileCoord) => boolean;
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
  // 桥跨与隧道内没有路缘，居民必须从两端的地面道路出入。
  const outside = (tx: number, ty: number) => !(tx >= x && tx < x + w && ty >= y && ty < y + h) &&
    !grid[ty]?.[tx]?.terrainSpan;
  // 露天摊位从临街侧进入，避开斜穿邻楼的捷径。优先次序和模型选取临街面一致。
  const building = siteTile(grid, x, y)?.building;
  const type = building?.type;
  if (type==='airport'||type==='rail_station'||type==='grand_rail_terminal'){
    const access=(ok:(a:number,b:number)=>boolean)=>{
      for(let i=0;i<w;i++){
        const a=x+Math.floor(w/2)+(i%2?-(i+1)/2:i/2);
        for(const b of type==='airport'?[y+h]:[y+h,y-1])
          if(outside(a,b)&&ok(a,b)) return {x:a,y:b};
      }
      return null;
    };
    return {
      door:access((a,b)=>isTraversableTileForMode(grid,gridSize,a,b,'pedestrian')),
      curb:access((a,b)=>isRoadTile(grid,gridSize,a,b)),
      bikeCurb:access((a,b)=>isTraversableTileForMode(grid,gridSize,a,b,'bicycle')),
    };
  }
  if (type && isStation(type)) {
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const tx = x + dx, ty = y + dy;
      if (!outside(tx, ty) || !isTraversableTileForMode(grid, gridSize, tx, ty, 'pedestrian')) continue;
      const door = { x: tx, y: ty };
      return { door, curb: isRoadTile(grid, gridSize, tx, ty) ? door : null,
        bikeCurb: isTraversableTileForMode(grid, gridSize, tx, ty, 'bicycle') ? door : null };
    }
    return { door: null, curb: null, bikeCurb: null };
  }
  // 样板楼只能从实际入口通往人行道，不能绕过墙壁，从任意邻近道路出入。
  const frontage = roadsideLot(grid, x, y);
  if (building?.freeLot) {
    // 仅使用实际入口接路，街区背面可能有另一条更近的路。
    const door = frontage && (entranceKind(building.type) ? entranceAccess(grid, x, y) : frontage.front.access);
    if (!door) return { door: null, curb: null, bikeCurb: null };
    const gate = streetCurb(grid, frontage, building.type, door);
    const curb = gate && isRoadTile(grid, gridSize, gate.x, gate.y) ? gate : null;
    const bikeCurb = isTraversableTileForMode(grid, gridSize, door.x, door.y, 'bicycle') ? door : null;
    return { door, curb, bikeCurb };
  }
  const door = type && entranceKind(type) ? entranceAccess(grid, x, y) : frontage?.front.access ?? findAccessTile(grid, gridSize, x, y, w, h, (tx, ty) =>
    outside(tx, ty) && isTraversableTileForMode(grid, gridSize, tx, ty, 'pedestrian')
  );
  // The actual entrance takes precedence over a closer road behind the lot.
  // Never send a car to a civic building with no accessible pedestrian route.
  const civic = type && entranceKind(type) === 'civic';
  if (civic && !door) return { door: null, curb: null, bikeCurb: null };
  const curb = (civic || frontage) && door && isRoadTile(grid, gridSize, door.x, door.y) ? door : findAccessTile(grid, gridSize, x, y, w, h, (tx, ty) =>
    outside(tx, ty) && isRoadTile(grid, gridSize, tx, ty)
  );
  const bikeCurb = (civic || frontage) && door && isTraversableTileForMode(grid, gridSize, door.x, door.y, 'bicycle')
    ? door : findAccessTile(grid, gridSize, x, y, w, h, (tx, ty) =>
    outside(tx, ty) && isTraversableTileForMode(grid, gridSize, tx, ty, 'bicycle')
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
  const walkable = new Map<string, boolean>();
  const index: CityIndex = {
    version,
    gridSize,
    homes: [],
    jobs: [],
    shops: [],
    schools: [],
    hospitals: [],
    leisure: [],
    metroStations: [],
    railStations: [],
    highSpeedStations: [],
    airports: [],
    busLines: [],
    busStops: [],
    railLines: [],
    boundaryRoads: [],
    siteByTile: new Map(),
    canWalkFromStop(from, to) {
      const key = `${from.x},${from.y}>${to.x},${to.y}`;
      const known = walkable.get(key);
      if (known !== undefined) return known;
      // 与下车时使用相同的步行路网，避免把隔河相望或被围墙分隔的两个站点当作可换乘。
      const ok = !!findPathForMode(grid, gridSize, from.x, from.y, to.x, to.y, 'pedestrian');
      walkable.set(key, ok);
      return ok;
    },
    totalPopulation: 0,
    totalJobs: 0,
  };
  if (!grid || gridSize <= 0) return index;
  invalidateEntrances(grid);

  const accessCache = new Map<string, { door: TileCoord | null; curb: TileCoord | null; bikeCurb: TileCoord | null }>();
  const getAccess = (x: number, y: number, w: number, h: number) => {
    const key = `${x},${y}:${w},${h}`;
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

  for (const tile of buildingTiles(grid, 0, 0, gridSize, gridSize)) {
    const { x, y } = tile;
    if (!tile?.building) continue;
    const type = tile.building.type as BuildingType;
    const b = tile.building;
    const size = getBuildingSize(type,grid,x,y);
    const w = size.width;
    const h = size.height;
    const operational = isOperational(tile);

    // 高架层与下方道路独立。线路停靠点以高架格坐标为键。
    if (tile.elevated?.type === 'station') {
      const fast = tile.elevated.railGrade === 'high_speed';
      const station = makeSite(tile, fast ? 'high_speed' : 'rail', 1, 1, 1, true, getAccess(x, y, 1, 1));
      if (station.door) {
        (fast ? index.highSpeedStations : index.railStations).push(station);
        register(station);
      }
    }

    // 住宅：住了人的房子才会发出出行
    if (RESIDENTIAL_TYPES.has(type)) {
      if (!operational || !(b.population > 0)) continue;
      const site = makeSite(tile, 'home', Math.round(b.population), w, h, true, getAccess(x, y, w, h));
      if (isVilla(type) && !b.freeLot) site.curb = villaCurb(grid, x, y) ?? site.curb;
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

    if (!operational || (b.onFire && (isStation(type) || entranceKind(type) === 'civic'))) continue;

    // A clinic accepts patients even when there are no open commuter jobs.
    if (type === 'hospital') {
      const site = makeSite(tile, 'medical', 30 * Math.max(1, b.level || 1), w, h, true, getAccess(x, y, w, h));
      if (site.door) {
        index.hospitals.push(site);
        register(site);
      }
    }

    // 学校（按学段使用各自的通学容量）
    if (SCHOOL_TYPES.has(type)) {
      const profile = getEducationProfile(type);
      const capacity = Math.round((profile?.tripCapacity ?? 160) * Math.pow(1.5, Math.max(0, (b.level || 1) - 1)));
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
      if ((isRetail(type) || COMMERCIAL_TYPES.has(type)) && entranceKind(type) !== 'office') {
        const shopSite = makeSite(tile, 'shop', Math.max(6, Math.round(b.jobs)), w, h, true, getAccess(x, y, w, h));
        if (shopSite.door || shopSite.curb) {
          index.shops.push(shopSite);
          register(shopSite);
        }
      }
    }
  }

  // 休闲目的地（公园、球场、游乐场、可参观地标等）
  for (const area of findRecreationAreas(grid, gridSize)) {
    const tile = siteTile(grid, area.x, area.y);
    if (!tile || !isOperational(tile) || (tile.building.onFire && entranceKind(tile.building.type) === 'civic')) continue;
    const size = getBuildingSize(tile.building.type,grid,area.x,area.y);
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

  // 轨道线路（真实规划：同一连通网络内的站点串成环线/往返线，列车按线路循环运行）
  index.railLines = planRailLines(grid, gridSize).lines;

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
