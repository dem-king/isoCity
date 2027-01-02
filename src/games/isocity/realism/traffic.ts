/**
 * L1 交通层（ISOCITY_REALISM_PLAN.md §3.1 / §3.2）
 *
 * 单 tick 流程：先按上一 tick 的 roadStates.speed 推进现有 trip → 结算到达
 * → 生成本 tick 新 trip（作息曲线 + 引力分配 + 方式选择）→ 计算新 flow 与 BPR 速度写入 roadStates。
 */

import { activeBuildingTiles, copyWorldGrid, freeBuildingAt, freeBuildings } from '@/games/isocity/freeBuildings';
import { bindRoadsideLots, roadsideLot } from '@/components/game/roadsideLots';
import { streetCurb } from '../transit/frontage';
import type { ActiveRows } from './activeRows';
import type { BuildingType } from '../types/buildings';
import type { Tile, ZoneType } from '@/types/game';
import type { DestType, RoadSegmentState, TileCoord, TransitKind, Trip, TripMode, Weather, WorldClock } from '../types/realism';
import type { GameState } from '../types/game';
import { COMMERCIAL_BUILDINGS, INDUSTRIAL_BUILDINGS } from '../types/buildings';
import {
  TICK_MINUTES,
  TICKS_PER_DAY,
  departureProbability,
  type RealismConfig,
} from '../config/realism';
import { isWeekendOrHoliday } from './clock';
import type { ParkingLayerResult } from './parking';
import { planBusLines } from '../transit/busNetwork';
import { planRailLines, type RailLine } from '../transit/railLines';
import { findInterchangeHubs, hubTransitKinds } from '../transit/interchange';
import { getEducationProfile } from '../types/education';
import { isDeliveryHour, isRetail, reconcileInventory, restock, supplierAt, type RetailInventory, type Supplier } from '../inventory';
import {
  buildRoadGraph,
  collectNeighbors,
  findRoadPath,
  nearestRoadNode,
  nodeAtCoord,
  pathNodesToCoords,
  roadTileKey,
  type RoadGraph,
} from './roadGraph';

export interface TrafficLayerResult {
  trips: Trip[];
  inventory?: RetailInventory;
  roadStates: Record<string, RoadSegmentState>;
  avgArrivedCommuteMin: number | null;
  arrivedWeight: number;
  generatedTrips: number;
  generatedGroups: number;
  peakCongestion: number;
  overflowCount: number;
  /** 本 tick 到达的公共交通客流（人次，按制式） */
  arrivedByKind: Record<TransitKind, number>;
}

function emptyByKind(): Record<TransitKind, number> {
  return { bus: 0, metro: 0, rail: 0, high_speed: 0 };
}

interface Anchor {
  x: number;
  y: number;
  capacity: number;
  /** 目的地停车寻位时间（分钟；住宅/站点等非目的地锚点不填） */
  searchMinutes?: number;
  /** 目的地是否有自行车停放点覆盖 */
  bikeParking?: boolean;
  /** 公交/轨道站点制式（transitStops 专用）；缺省按地铁处理（兼容旧数据） */
  kind?: TransitKind;
}

const COMMERCIAL_SET = new Set<string>(COMMERCIAL_BUILDINGS);
const INDUSTRIAL_SET = new Set<string>(INDUSTRIAL_BUILDINGS);
/** 货运出发点：仓库与物流中心 */
const FREIGHT_ORIGIN_TYPES = new Set<string>(['warehouse', 'logistics_center']);

const PARK_TYPES = new Set<string>([
  'park', 'park_large', 'tennis', 'basketball_courts', 'playground_small', 'playground_large',
  'baseball_field_small', 'soccer_field_small', 'football_field', 'baseball_stadium',
  'community_center', 'swimming_pool', 'skate_park', 'mini_golf_course', 'bleachers_field',
  'go_kart_track', 'amphitheater', 'greenhouse_garden', 'animal_pens_farm', 'cabin_house',
  'campground', 'marina_docks_small', 'pier_large', 'roller_coaster_small', 'community_garden',
  'pond_park', 'park_gate', 'mountain_lodge', 'mountain_trailhead', 'plaza', 'fountain',
  // 小区休闲设施也会吸引居民驾车/步行前往
  'community_plot', 'fitness_equipment', 'kids_slide', 'community_pavilion',
  'pet_corner', 'half_basketball', 'parcel_station', 'parcel_lockers',
]);

function isOperational(tile: Tile): boolean {
  const b = tile.building;
  if (b.abandoned) return false;
  if (b.constructionProgress !== undefined && b.constructionProgress < 100) return false;
  if (b.onFire) return false;
  return true;
}

/** mulberry32 —— 确定性伪随机，保证同 tick 同输入可复现 */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 确定性稳定随机（家庭拥车判定用）：同一天同一户结果恒定，隔天重掷 */
function stableUnit(a: number, b: number): number {
  let h = (a | 0) * 374761393 + (b | 0) * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 只有路网节点使用整数格。独立建筑的起终点保留真实坐标，按门前投影接路。 */
function accessNode(grid: Tile[][], graph: RoadGraph, { x, y }: TileCoord): number {
  const b = freeBuildingAt(grid, x, y);
  if (!b) {
    return Number.isInteger(x) && Number.isInteger(y) ? nearestRoadNode(graph, x, y) : -1;
  }
  const lot = roadsideLot(grid, x, y);
  const gate = lot && streetCurb(grid, lot, b.type);
  return gate ? nearestRoadNode(graph, gate.x, gate.y, 0) : -1;
}

function drivePath(grid: Tile[][], graph: RoadGraph, startNode: number, dest: TileCoord): TileCoord[] | undefined {
  const route = findRoadPath(graph, startNode, accessNode(grid, graph, dest));
  return route ? pathNodesToCoords(graph, route.path) : undefined;
}

/** 已在途的车辆只能沿仍然连通的边行驶，包括门道方向限制。 */
function routeStillOpen(graph: RoadGraph, path: TileCoord[], start: number, neighbors: Int32Array): boolean {
  let node = nodeAtCoord(graph, path[start].x, path[start].y, path[start].level ?? 0);
  if (node < 0) return false;
  for (let i = start + 1; i < path.length; i++) {
    const next = nodeAtCoord(graph, path[i].x, path[i].y, path[i].level ?? 0);
    if (next < 0) return false;
    const count = collectNeighbors(graph, node, neighbors);
    let k = 0;
    while (k < count && neighbors[k] !== next) k++;
    if (k === count) return false;
    node = next;
  }
  return true;
}

function pickDestType(hour: number, weekend: boolean, rng: () => number): DestType {
  let weights: Array<[DestType, number]>;
  if (weekend) {
    if (hour >= 9 && hour <= 19) {
      weights = [['shop', 0.44], ['park', 0.38], ['job', 0.16], ['school', 0.02]];
    } else if (hour >= 6 && hour < 9) {
      // 周末清晨：晨练与早市为主，几乎没有通勤，也不上学
      weights = [['park', 0.55], ['shop', 0.3], ['job', 0.15]];
    } else {
      // 深夜：夜班通勤与少量便利店购物，不去公园/学校
      weights = [['job', 0.6], ['shop', 0.4]];
    }
  } else if (hour >= 6 && hour <= 9) {
    weights = [['job', 0.66], ['school', 0.23], ['shop', 0.06], ['park', 0.05]];
  } else if (hour >= 10 && hour <= 15) {
    weights = [['shop', 0.42], ['job', 0.2], ['park', 0.24], ['school', 0.14]];
  } else if (hour >= 16 && hour <= 19) {
    weights = [['shop', 0.44], ['job', 0.2], ['park', 0.3], ['school', 0.06]];
  } else if (hour >= 20 && hour <= 22) {
    // 晚间：加班返工、夜间购物与散步
    weights = [['shop', 0.4], ['job', 0.35], ['park', 0.25]];
  } else {
    // 深夜（23-5点）：只有夜班通勤与便利店/药店类购物，不去学校
    weights = [['job', 0.7], ['shop', 0.3]];
  }
  let r = rng();
  for (const [type, w] of weights) {
    if (r < w) return type;
    r -= w;
  }
  return weights[weights.length - 1][0];
}

/**
 * 目的地停留时长（tick）。返程在「到达 + 停留」后出发，
 * 形成 出门 → 活动 → 回家 的完整出行链闭环。
 */
function pickDwellTicks(destType: DestType, hour: number, weekend: boolean, rng: () => number): number {
  switch (destType) {
    case 'job': {
      // 工作班次：工作日约 8 小时（32 tick）；周末兼职/轮班偏短
      const base = weekend ? 20 : 32;
      return Math.round(base * 0.85 + rng() * base * 0.5);
    }
    case 'school':
      // 在校 6-8 小时
      return 24 + Math.round(rng() * 8);
    case 'shop': {
      // 深夜便利店短买 15-40 分钟；白天购物 40-130 分钟
      const night = hour >= 21 || hour < 7;
      const baseMin = night ? 15 : 40;
      const spanMin = night ? 25 : 90;
      return Math.max(1, Math.round((baseMin + rng() * spanMin) / TICK_MINUTES));
    }
    case 'park':
      // 30-120 分钟
      return Math.max(1, Math.round((30 + rng() * 90) / TICK_MINUTES));
    default:
      return 2;
  }
}

function pickGravityDestination(
  anchors: Anchor[],
  originX: number,
  originY: number,
  config: RealismConfig,
  rng: () => number
): Anchor | null {
  if (anchors.length === 0) return null;
  let total = 0;
  const weights = new Array<number>(anchors.length);
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const dist = Math.abs(a.x - originX) + Math.abs(a.y - originY);
    const c = Math.max(0.75, dist * config.minutesPerTileCar);
    const w = Math.pow(Math.max(1, a.capacity), config.gravityGamma) / Math.pow(c, config.gravityDelta);
    weights[i] = w;
    total += w;
  }
  if (total <= 0) return null;
  // 最多检查 64 个候选做截断采样，避免极端情况下遍历过长
  let r = rng() * total;
  for (let i = 0; i < anchors.length; i++) {
    r -= weights[i];
    if (r <= 0) return anchors[i];
  }
  return anchors[anchors.length - 1];
}

interface DestinationLists {
  jobs: Anchor[];
  shops: Anchor[];
  schools: Anchor[];
  parks: Anchor[];
  transitStops: Anchor[];
}

/** 换乘枢纽联程选项：枢纽车场的公交站点序列 + 可换乘的轨道制式（含枢纽轨道站坐标，用于校验线路连通） */
interface HubOption {
  routes: Array<Array<{ x: number; y: number }>>;
  kinds: TransitKind[];
  stations: Array<{ x: number; y: number; kind: TransitKind }>;
}

function collectCityAnchors(grid: Tile[][], size: number, parking?: ParkingLayerResult | null, rows?: ActiveRows): {
  homes: Array<{ x: number; y: number; pop: number; zone: ZoneType; parkAndRide: boolean; carShare: number }>;
  dests: DestinationLists;
  /** 货运出发点（仓库/物流中心）与收货点（工业） */
  freightOrigins: Anchor[];
  freightDests: Anchor[];
  stores: TileCoord[];
  suppliers: Supplier[];
  totalPop: number;
  /** 每条已开通公交环线的站点序列（含车场），用于「同一线路」乘车判定 */
  busRoutes: Array<Array<{ x: number; y: number }>>;
  /** 综合换乘枢纽（总站 + 轨道站同台） */
  hubs: HubOption[];
  /** 已规划轨道线路（普铁/高铁/地铁），用于校验轨道方式是否同线连通 */
  railLines: RailLine[];
} {
  const homes: Array<{ x: number; y: number; pop: number; zone: ZoneType; parkAndRide: boolean; carShare: number }> = [];
  const jobs: Anchor[] = [];
  const shops: Anchor[] = [];
  const schools: Anchor[] = [];
  const parks: Anchor[] = [];
  const transitStops: Anchor[] = [];
  const freightOrigins: Anchor[] = [];
  const freightDests: Anchor[] = [];
  const stores: TileCoord[] = [];
  const suppliers: Supplier[] = [];
  let totalPop = 0;

  // 公交服务：按真实线路判定——只有能由接路总站串联 2 个以上接路站牌成线的
  // 站牌/总站才算运营中的公交站点，未连通道路的站牌不进入方式分担
  const busLines = planBusLines(grid, size);
  const busRoutes: Array<Array<{ x: number; y: number }>> = [];
  const busStopKeys = new Set<string>();
  const busDepotKeys = new Set<string>();
  const routeByLineId = new Map<number, Array<{ x: number; y: number }>>();
  for (const line of busLines) {
    const points: Array<{ x: number; y: number }> = [{ x: line.depot.x, y: line.depot.y }];
    busDepotKeys.add(`${line.depot.x},${line.depot.y}`);
    for (const s of line.stops) {
      busStopKeys.add(`${s.x},${s.y}`);
      points.push({ x: s.x, y: s.y });
    }
    busRoutes.push(points);
    routeByLineId.set(line.id, points);
  }

  // 综合换乘枢纽：总站紧邻轨道站（≤2 格）时，可「公交接驳轨道」或「轨道接驳公交」联程
  const hubs: HubOption[] = [];
  for (const hub of findInterchangeHubs(grid, size, busLines)) {
    const routes = hub.lineIds
      .map((id) => routeByLineId.get(id))
      .filter((r): r is Array<{ x: number; y: number }> => !!r);
    if (routes.length === 0) continue;
    hubs.push({
      routes,
      kinds: hubTransitKinds(hub) as TransitKind[],
      stations: hub.stations.map((st) => ({ x: st.x, y: st.y, kind: st.kind as TransitKind })),
    });
  }

  // 轨道线路（站点/连通关系按 railLines 统一规划：只有同一条线路上有上、下车站的出行才能乘轨道）
  const railLines = planRailLines(grid, size).lines;

  // 同一快照下独立建筑按实体数组顺序追加，两栋斜街建筑可对应同一地形格。
  let freeIndex = size * size;
  for (const tile of activeBuildingTiles(grid, rows)) {
    const { x, y, building: b } = tile;
    const flat = b.freeLot ? freeIndex++ : y * size + x;
    const type = b.type as BuildingType;
    if (!isOperational(tile)) continue;
    if (isRetail(type)) stores.push({ x, y });
    const source = supplierAt(tile, x, y, size);
    if (source) suppliers.push(source);
    // 独立建筑没有临街入口时不生成出行，不能借用另一栋建筑背后的道路。
    if (b.freeLot && !roadsideLot(grid, x, y)) continue;
    const searchMinutes = parking?.searchMinutesByFlat?.[flat];
    const bikeParking = parking ? parking.bikeParkingByFlat[flat] === 1 : false;
    if (b.population > 0) {
      homes.push({
        x, y, pop: b.population, zone: tile.zone,
        parkAndRide: parking ? parking.parkAndRideByFlat[flat] === 1 : false,
        carShare: parking ? parking.homeCarShareByFlat[flat] : 0.55, // 停车层关闭时的默认拥车率
      });
      totalPop += b.population;
    }
    if (b.jobs > 0) {
      jobs.push({ x, y, capacity: b.jobs, searchMinutes, bikeParking });
      if (COMMERCIAL_SET.has(type)) {
        shops.push({ x, y, capacity: b.jobs, searchMinutes, bikeParking });
      }
      if (INDUSTRIAL_SET.has(type)) {
        freightDests.push({ x, y, capacity: b.jobs, searchMinutes, bikeParking });
      }
      if (FREIGHT_ORIGIN_TYPES.has(type)) {
        freightOrigins.push({ x, y, capacity: b.jobs, searchMinutes, bikeParking });
      }
    }
    // 通学目的地：学校/大学/幼儿园/中小学/职校/特殊教育/国际学校（图书馆不产生通学客流）
    const educationProfile = getEducationProfile(type);
    if (educationProfile && educationProfile.tripCapacity > 0) {
      schools.push({
        x, y,
        capacity: Math.round(
          educationProfile.tripCapacity * Math.pow(1.5, Math.max(0, (b.level || 1) - 1))
        ),
      });
    }
    if (PARK_TYPES.has(type)) {
      parks.push({ x, y, capacity: 40 + 10 * (b.level || 1), searchMinutes, bikeParking });
    }
    if (type === 'subway_station') {
      transitStops.push({ x, y, capacity: 1, kind: 'metro' });
    } else if (type === 'rail_station') {
      transitStops.push({ x, y, capacity: 1, kind: 'rail' });
    } else if (type === 'grand_rail_terminal') {
      // 高铁站：城市门户，更大的集散能力
      transitStops.push({ x, y, capacity: 2, kind: 'high_speed' });
    } else if (busStopKeys.has(`${x},${y}`)) {
      transitStops.push({ x, y, capacity: 1, kind: 'bus' });
    } else if (busDepotKeys.has(`${x},${y}`)) {
      transitStops.push({ x, y, capacity: 2, kind: 'bus' });
    }
  }

  return { homes, dests: { jobs, shops, schools, parks, transitStops }, freightOrigins, freightDests, stores, suppliers, totalPop, busRoutes, hubs, railLines };
}

function nearTransit(stops: ReadonlyArray<{ x: number; y: number }>, x: number, y: number, radius: number): boolean {
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    if (Math.abs(s.x - x) + Math.abs(s.y - y) <= radius) return true;
  }
  return false;
}

/**
 * 轨道同线连通校验：存在一条该制式的线路，在 (ox,oy) 的接驳半径内和 (dx,dy) 的接驳半径内
 * 各有一个（不同的）停靠站——即真正能坐同一趟车从起点站到终点站。
 */
function nearSameRailLine(
  lines: ReadonlyArray<RailLine>,
  kind: TransitKind,
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  access: number
): boolean {
  for (const line of lines) {
    if (line.kind !== kind) continue;
    let oi = -1;
    let di = -1;
    let bestO = Infinity;
    let bestD = Infinity;
    for (let i = 0; i < line.stops.length; i++) {
      const s = line.stops[i];
      const dO = Math.abs(s.stationX - ox) + Math.abs(s.stationY - oy);
      if (dO <= access && dO < bestO) { bestO = dO; oi = i; }
      const dD = Math.abs(s.stationX - dx) + Math.abs(s.stationY - dy);
      if (dD <= access && dD < bestD) { bestD = dD; di = i; }
    }
    if (oi >= 0 && di >= 0 && oi !== di) return true;
  }
  return false;
}

/** 枢纽换乘校验：存在一条该制式线路，同时停靠枢纽站 (sx,sy) 与 (px,py) 接驳圈内的另一个站 */
function railLineLinks(
  lines: ReadonlyArray<RailLine>,
  kind: TransitKind,
  sx: number,
  sy: number,
  px: number,
  py: number,
  access: number
): boolean {
  for (const line of lines) {
    if (line.kind !== kind) continue;
    let atStation = -1;
    let nearPoint = -1;
    let bestS = Infinity;
    let bestP = Infinity;
    for (let i = 0; i < line.stops.length; i++) {
      const s = line.stops[i];
      const ds = Math.abs(s.stationX - sx) + Math.abs(s.stationY - sy);
      if (ds <= 1 && ds < bestS) { bestS = ds; atStation = i; }
      const dp = Math.abs(s.stationX - px) + Math.abs(s.stationY - py);
      if (dp <= access && dp < bestP) { bestP = dp; nearPoint = i; }
    }
    if (atStation >= 0 && nearPoint >= 0 && atStation !== nearPoint) return true;
  }
  return false;
}

interface ModeCost {
  mode: TripMode;
  utility: number;
  cost: number;
  /** 选用公共交通时实际乘坐的制式 */
  transitKind?: TransitKind;
}

interface ModeChoiceContext {
  /** 目的地停车寻位时间（分钟，含基础寻位与车位紧张带来的额外巡游） */
  searchMinutes: number;
  /** 出发点附近有可用的换乘停车场（P+R 且靠近轨道站） */
  parkAndRide: boolean;
  /** 目的地有自行车停放点覆盖 */
  bikeParking: boolean;
  /** 出行家庭是否有车（无车家庭只能步行/骑行/公共交通） */
  carAvailable: boolean;
  /** 当前天气：恶劣天气下方式分担向公共交通转移（骑行/步行成本上升） */
  weather?: Weather;
  /** 已开通公交环线的站点序列（同一线路起终点都有站才可乘公交） */
  busRoutes: Array<Array<{ x: number; y: number }>>;
  /** 综合换乘枢纽（公交 ↔ 轨道联程） */
  hubs: HubOption[];
  /** 已规划轨道线路（同一线路上起终点都有站才可乘轨道） */
  railLines: RailLine[];
}

function chooseMode(
  originX: number,
  originY: number,
  destX: number,
  destY: number,
  transitStops: Anchor[],
  config: RealismConfig,
  ctx: ModeChoiceContext = {
    searchMinutes: config.modeChoice.carParkingMinutes,
    parkAndRide: false,
    bikeParking: false,
    carAvailable: true,
    busRoutes: [],
    hubs: [],
    railLines: [],
  }
): ModeCost {
  const mc = config.modeChoice;
  const dist = Math.abs(destX - originX) + Math.abs(destY - originY);
  const options: ModeCost[] = [];

  // 恶劣天气下的方式转移：骑行/步行成本上升（淋雨/路滑），公交相对更有吸引力，
  // 自驾也略慢（雨雪路滑）。真实城市雨天骑行者大量转向地铁。
  const weather = ctx.weather ?? 'clear';
  const bikeWeatherFactor = weather === 'storm' ? 2.2 : weather === 'snow' ? 1.8 : weather === 'rain' ? 1.5 : weather === 'heatwave' ? 1.25 : 1;
  const walkWeatherFactor = weather === 'storm' ? 1.6 : weather === 'snow' ? 1.4 : weather === 'rain' ? 1.3 : weather === 'heatwave' ? 1.2 : 1;
  const carWeatherFactor = weather === 'storm' ? 1.2 : weather === 'snow' ? 1.25 : weather === 'rain' ? 1.1 : 1;
  const transitWeatherBonus = (weather === 'storm' || weather === 'rain' || weather === 'snow') ? 0.25 : 0;

  if (dist <= mc.maxWalkTiles) {
    const cost = dist * mc.speed.walk * walkWeatherFactor;
    options.push({ mode: 'walk', cost, utility: -mc.beta.walk * cost + mc.alpha.walk });
  }
  if (dist <= mc.maxBikeTiles) {
    // 目的地有自行车停放点：省去寻找/停放自行车的麻烦
    const cost = Math.max(0.2, dist * mc.speed.bike * bikeWeatherFactor - (ctx.bikeParking ? config.parking.bikeTimeSavingMinutes : 0));
    options.push({ mode: 'bike', cost, utility: -mc.beta.bike * cost + mc.alpha.bike });
  }
  // ---------- 公共交通：按制式分层计算广义成本 ----------
  // 公交（站牌/总站）、地铁、普速铁路、高铁各有速度 / 候车 / 覆盖半径；
  // 轨道/高铁：起终点同时落在同一制式的覆盖半径内即可乘车；
  // 公交：起终点必须分别靠近「同一条线路」的站点（或车场），才能乘该线路直达。
  const transitModes = mc.transitModes;
  let bestTransitCost = Number.POSITIVE_INFINITY;
  let bestTransitKind: TransitKind | undefined;
  if (transitModes) {
    const busParams = transitModes.bus;
    if (busParams) {
      for (const route of ctx.busRoutes) {
        if (!nearTransit(route, originX, originY, busParams.accessTiles)) continue;
        if (!nearTransit(route, destX, destY, busParams.accessTiles)) continue;
        const cost = dist * busParams.speed + busParams.waitMinutes + busParams.transferMinutes;
        if (cost < bestTransitCost) {
          bestTransitCost = cost;
          bestTransitKind = 'bus';
        }
        break; // 同制式成本相同，找到一条可用线路即可
      }
    }
    for (const kind of ['high_speed', 'rail', 'metro'] as TransitKind[]) {
      const params = transitModes[kind];
      if (!params) continue;
      const stops = transitStops.filter((s) => (s.kind ?? 'metro') === kind);
      if (stops.length === 0) continue;
      // 必须存在一条该制式线路同时连通起点站与终点站（不是只看两座站都存在）
      if (!nearSameRailLine(ctx.railLines, kind, originX, originY, destX, destY, params.accessTiles)) continue;
      const cost = dist * params.speed + params.waitMinutes + params.transferMinutes;
      if (cost < bestTransitCost) {
        bestTransitCost = cost;
        bestTransitKind = kind;
      }
    }
    // 综合换乘枢纽联程：出发地靠近枢纽公交线路站点、目的地靠近轨道站（公交 → 轨道），
    // 或反向（轨道 → 公交）；额外计入一次公交换乘候车与站内换乘时间。
    // 轨道段同样要求「枢纽轨道站」与另一端站点在同一条已规划轨道线路上连通。
    if (busParams && ctx.hubs.length > 0) {
      for (const hub of ctx.hubs) {
        for (const kind of hub.kinds) {
          const params = transitModes[kind];
          if (!params) continue;
          const hubStations = hub.stations.filter((s) => s.kind === kind);
          if (hubStations.length === 0) continue;
          const nearBusOrigin = hub.routes.some((r) => nearTransit(r, originX, originY, busParams.accessTiles));
          const nearBusDest = hub.routes.some((r) => nearTransit(r, destX, destY, busParams.accessTiles));
          const nearRailOrigin = nearTransit(hubStations, originX, originY, params.accessTiles);
          const nearRailDest = nearTransit(hubStations, destX, destY, params.accessTiles);
          const busToRail = nearBusOrigin && nearRailDest &&
            hubStations.some((st) => railLineLinks(ctx.railLines, kind, st.x, st.y, destX, destY, params.accessTiles));
          const railToBus = nearRailOrigin && nearBusDest &&
            hubStations.some((st) => railLineLinks(ctx.railLines, kind, st.x, st.y, originX, originY, params.accessTiles));
          if (!busToRail && !railToBus) continue;
          const cost = dist * params.speed + params.waitMinutes + params.transferMinutes +
            mc.transitTransferMinutes + busParams.waitMinutes;
          if (cost < bestTransitCost) {
            bestTransitCost = cost;
            bestTransitKind = kind;
          }
        }
      }
    }
    // P+R 需要先开车到换乘停车场：无车家庭不可用
    if (!Number.isFinite(bestTransitCost) && ctx.parkAndRide && ctx.carAvailable) {
      // 换乘停车（P+R）：先开车到轨道站旁的换乘停车场，再乘轨道/高铁进城
      for (const kind of ['high_speed', 'rail', 'metro'] as TransitKind[]) {
        const params = transitModes[kind];
        if (!params) continue;
        const stops = transitStops.filter((s) => (s.kind ?? 'metro') === kind);
        if (stops.length === 0) continue;
        if (!nearTransit(stops, destX, destY, params.accessTiles)) continue;
        // 目的站所在轨道线路须有成线的站点（至少两站，能真正坐到车）
        const hasLine = ctx.railLines.some((l) => l.kind === kind && l.stops.length >= 2 &&
          l.stops.some((s) => Math.abs(s.stationX - destX) + Math.abs(s.stationY - destY) <= params.accessTiles));
        if (!hasLine) continue;
        const cost = dist * params.speed + params.waitMinutes + params.transferMinutes + config.parking.parkAndRideMinutes;
        if (cost < bestTransitCost) {
          bestTransitCost = cost;
          bestTransitKind = kind;
        }
      }
    }
  }
  if (Number.isFinite(bestTransitCost)) {
    options.push({
      mode: 'transit',
      cost: bestTransitCost,
      // 雨雪天公交相对更有吸引力（不用淋雨等车？——候车亭+直达，效用加成）
      utility: -mc.beta.transit * bestTransitCost + mc.alpha.transit + transitWeatherBonus,
      transitKind: bestTransitKind,
    });
  }
  {
    // 自驾广义成本：行驶时间（雨雪更慢） + 目的地停车寻位时间。
    // 仅「有车家庭」可选——家里没车位（高层公寓）的居民只能公共交通/骑行/步行。
    if (ctx.carAvailable) {
      const cost = dist * mc.speed.car * carWeatherFactor + ctx.searchMinutes;
      options.push({ mode: 'car', cost, utility: -mc.beta.car * cost + mc.alpha.car });
    }
  }

  // 兜底：无车且无公交且超出骑行范围的远距离出行仍按步行处理（现实中极其罕见）
  if (options.length === 0) {
    const cost = dist * mc.speed.walk;
    options.push({ mode: 'walk', cost, utility: -mc.beta.walk * cost + mc.alpha.walk });
  }

  let best = options[0];
  for (let i = 1; i < options.length; i++) {
    if (options[i].utility > best.utility) best = options[i];
  }
  return best;
}

/** BPR 形态路段速度：v = v_free / (1 + α·(q/q_cap)^β)，夹逼到 [minSpeedRatio·v_free, v_free] */
export function bprSpeed(freeSpeed: number, flow: number, capacity: number, config: RealismConfig): number {
  const q = Math.max(0, Math.min(flow, capacity * config.roadLoadCapMultiplier));
  const ratio = capacity > 0 ? q / capacity : 0;
  const raw = freeSpeed / (1 + config.bprAlpha * Math.pow(ratio, config.bprBeta));
  const minSpeed = freeSpeed * config.minSpeedRatio;
  return Math.max(minSpeed, Math.min(freeSpeed, raw));
}

function trimActiveTrips(trips: Trip[], maxActive: number): Trip[] {
  if (trips.length <= maxActive) return trips;
  // 保留最新出发的出行（按 departTick 降序截断）
  trips.sort((a, b) => b.departTick - a.departTick);
  trips.length = maxActive;
  return trips;
}

/**
 * 执行 L1 交通层。
 * 注意：不修改 grid（只读取），返回新的 trips 与 roadStates 由 simulateTick 写回。
 */
export function runTrafficLayer(
  state: GameState,
  grid: Tile[][],
  clock: WorldClock,
  config: RealismConfig,
  parking?: ParkingLayerResult | null,
  rows?: ActiveRows
): TrafficLayerResult {
  const size = state.gridSize;
  const emptyResult: TrafficLayerResult = {
    trips: [],
    roadStates: {},
    avgArrivedCommuteMin: null,
    arrivedWeight: 0,
    generatedTrips: 0,
    generatedGroups: 0,
    peakCongestion: 0,
    overflowCount: 0,
    arrivedByKind: emptyByKind(),
  };

  if (!config.features.traffic) {
    emptyResult.inventory = reconcileInventory(state.inventory, grid, []);
    return emptyResult;
  }

  const weatherFactor = config.features.weather ? config.weatherSpeedFactor[clock.weather] : 1;
  const prevGraph: RoadGraph = buildRoadGraph(grid, size, state.roadStates, weatherFactor, 'traffic', rows);
  if (prevGraph.count === 0) {
    emptyResult.inventory = reconcileInventory(state.inventory, grid, []);
    return emptyResult;
  }

  if (state.roadNet && freeBuildings(grid).length) {
    grid = copyWorldGrid(grid);
    bindRoadsideLots(grid, state.roadNet, state.grid);
  }

  // 流量只按实际路段节点分配，不为每个可选高度预留一张地图。
  const flow = new Float32Array(prevGraph.count);
  const rng = createRng((clock.tick * 2654435761 + size * 97 + 13) >>> 0);
  const nextTrips: Trip[] = [];
  const arrivals: Trip[] = [];
  let arrivedCommuteWeighted = 0;
  let arrivedWeight = 0;
  const arrivedByKind = emptyByKind();

  // ---------- 1) 推进现有 trip ----------
  const existing = state.trips ?? [];
  const weekend = isWeekendOrHoliday(clock);
  let seq = 0;

  const neighbors = new Int32Array(4);

  // 各类自驾和货运均在发车当步只计起点流量，从下一步才开始移动。
  function departByRoad(origin: TileCoord, dest: TileCoord, weight: number, freight = false) {
    const start = accessNode(grid, prevGraph, origin);
    const path = drivePath(grid, prevGraph, start, dest);
    if (!path || (freight && path.length < 2)) return undefined;
    flow[start] += weight / config.carOccupancy;
    return path;
  }

  function scheduleReturnTrip(t: Trip): void {
    if (t.destType === 'home') return;
    const dwell = t.freight ? 2 : pickDwellTicks(t.destType, clock.hour, weekend, rng);
    const departTick = clock.tick + dwell;
    // 只预约起终点。车辆发车时按当时的道路与拥堵重新选路，非自驾沿用去程时长。
    nextTrips.push({
      id: clock.tick * 1000 + seq++,
      originX: t.destX,
      originY: t.destY,
      destX: t.originX,
      destY: t.originY,
      destType: 'home',
      mode: t.mode,
      departTick,
      weight: t.weight ?? 1,
      arriveTick: t.mode === 'car' ? undefined : departTick + Math.max(1, clock.tick - t.departTick),
      transitKind: t.transitKind,
      freight: t.freight === true,
    });
  }

  for (let i = 0; i < existing.length; i++) {
    const t = existing[i];
    const age = clock.tick - t.departTick;
    if (age > 96 * 2) continue; // 超过 2 天未到达视为失效，避免泄漏

    // 尚未出发的行程（预约返程等）：等待到出发时刻再推进
    if (clock.tick < t.departTick) {
      nextTrips.push(t);
      continue;
    }

    const weight = t.weight ?? 1;
    if (t.mode === 'car') {
      let path = t.path;
      let idx = t.pathIndex ?? 0;
      if (age === 0 || !path?.length) {
        // 旧存档中的预约返程可能已保存反向路径，出发时仍须重新寻路。
        path = departByRoad({ x: t.originX, y: t.originY }, { x: t.destX, y: t.destY }, weight, t.freight);
        if (!path) continue;
        nextTrips.push({ ...t, path, pathIndex: 0 });
        continue;
      }

      if (!(idx >= 0 && idx < path.length)) continue;
      const current = path[Math.floor(idx)];
      const node = nodeAtCoord(prevGraph, current.x, current.y, current.level ?? 0);
      if (node < 0) continue; // 所在路段已被拆除，不把车辆传送到其他道路
      if (!routeStillOpen(prevGraph, path, Math.floor(idx), neighbors)) {
        path = drivePath(grid, prevGraph, node, { x: t.destX, y: t.destY });
        if (!path) continue; // 无法改道则取消，不记为到达
        idx = 0;
      }

      const end = path.length - 1;
      const advanceTo = Math.min(end, idx + prevGraph.speed[node]);
      for (let j = Math.floor(idx); j < end && j <= advanceTo; j++) {
        const { x, y, level } = path[j];
        flow[nodeAtCoord(prevGraph, x, y, level)] += weight / config.carOccupancy;
      }
      if (advanceTo < end - 1e-6) {
        nextTrips.push({ ...t, path, pathIndex: advanceTo });
        continue;
      }
    } else if (clock.tick < (t.arriveTick ?? t.departTick + 1)) {
      nextTrips.push(t);
      continue;
    }

    if (!t.freight) {
      const parkingMinutes = t.mode === 'car' ? t.parkingSearchMinutes ?? 0 : 0;
      const commute = Math.min(240, Math.max(0, age * TICK_MINUTES + parkingMinutes));
      arrivedCommuteWeighted += commute * weight;
      arrivedWeight += weight;
      if (t.mode === 'transit') arrivedByKind[t.transitKind ?? 'metro'] += weight;
    } else if (t.destType === 'freight') {
      arrivals.push(t);
    }
    scheduleReturnTrip(t);
  }

  // ---------- 2) 生成新 trip ----------
  const city = collectCityAnchors(grid, size, parking, rows);
  const { homes, dests, totalPop, busRoutes, hubs, railLines } = city;
  let generatedGroups = 0;

  function dispatchFreight(origin: TileCoord, dest: TileCoord) {
    const path = departByRoad(origin, dest, config.carOccupancy, true);
    if (!path) return undefined;
    const id = clock.tick * 1000 + seq++;
    nextTrips.push({
      id, originX: origin.x, originY: origin.y, destX: dest.x, destY: dest.y,
      destType: 'freight', mode: 'car', departTick: clock.tick, path, pathIndex: 0,
      weight: config.carOccupancy, freight: true,
    });
    return id;
  }

  // 缺货订单先占用现有货运配额，避免高峰时普通出行用尽全部在途名额。
  const freightHours = isDeliveryHour(clock.hour);
  const before = nextTrips.length;
  const settled = reconcileInventory(state.inventory, grid, nextTrips, arrivals, clock.tick);
  const inventory = restock(grid, settled, city.stores, city.suppliers, clock.tick,
    freightHours ? Math.min(2, Math.max(0, config.maxActiveTrips - before)) : 0, dispatchFreight);
  const dispatched = nextTrips.length - before;

  const aggWeight = Math.max(1, Math.min(60, Math.ceil(totalPop / Math.max(1, config.tripAggregationDivisor))));
  const maxNew = Math.min(config.maxNewTripsPerTick, Math.max(0, config.maxActiveTrips - nextTrips.length));

  if (homes.length > 0 && totalPop > 0) {
    const pDepart = departureProbability(clock.hour, weekend ? 'weekend' : 'weekday');
    const weatherTrip = config.features.weather ? config.weatherTripFactor[clock.weather] : 1;
    const pTrip = pDepart * weatherTrip;

    for (let i = 0; i < homes.length && generatedGroups < maxNew; i++) {
      const home = homes[i];
      const expected = (home.pop * pTrip) / aggWeight;
      if (expected <= 0) continue;
      let count = Math.floor(expected);
      if (rng() < expected - count) count++;
      for (let c = 0; c < count && generatedGroups < maxNew; c++) {
        const destType = pickDestType(clock.hour, weekend, rng);
        let list =
          destType === 'job' ? dests.jobs :
          destType === 'shop' ? dests.shops :
          destType === 'school' ? dests.schools :
          destType === 'park' ? dests.parks : dests.jobs;
        if (list.length === 0) {
          // 目的地缺失时按 就业→商业→学校→公园 回退
          list = dests.jobs.length > 0 ? dests.jobs
            : dests.shops.length > 0 ? dests.shops
            : dests.schools.length > 0 ? dests.schools
            : dests.parks;
        }
        if (list.length === 0) continue;
        const dest = pickGravityDestination(list, home.x, home.y, config, rng);
        if (!dest) continue;

        // 家庭拥车判定：按自有车位率（小住宅 0.85 / 中密度 0.42 / 高层 0.24），
        // 同一天内同一户恒定（有车/无车），跨天重掷
        const dayIndex = Math.floor(clock.tick / TICKS_PER_DAY);
        const carOwned = stableUnit(home.x * 131 + home.y * 197, dayIndex) < home.carShare;
        const searchMinutes = dest.searchMinutes ?? config.modeChoice.carParkingMinutes;
        const modeCost = chooseMode(home.x, home.y, dest.x, dest.y, dests.transitStops, config, {
          searchMinutes,
          parkAndRide: home.parkAndRide,
          bikeParking: dest.bikeParking === true,
          carAvailable: carOwned,
          weather: config.features.weather ? clock.weather : 'clear',
          busRoutes,
          hubs,
          railLines,
        });
        const dist = Math.abs(dest.x - home.x) + Math.abs(dest.y - home.y);
        let mode: TripMode = modeCost.mode;
        let pathCoords: Array<{ x: number; y: number }> | undefined;
        let arriveTick: number | undefined;
        let durationTicks = Math.max(1, Math.ceil(modeCost.cost / 15));

        if (mode === 'car') {
          pathCoords = departByRoad(home, dest, aggWeight);
          if (!pathCoords) {
            if (dist > config.modeChoice.maxBikeTiles * 1.6) continue;
            mode = 'bike';
            durationTicks = Math.max(1, Math.ceil(dist * config.modeChoice.speed.bike / TICK_MINUTES));
          }
        }
        if (mode !== 'car') {
          durationTicks = Math.max(1, durationTicks);
          arriveTick = clock.tick + durationTicks;
        }

        nextTrips.push({
          id: clock.tick * 1000 + seq,
          originX: home.x,
          originY: home.y,
          destX: dest.x,
          destY: dest.y,
          destType,
          mode,
          departTick: clock.tick,
          path: pathCoords,
          pathIndex: 0,
          weight: aggWeight,
          arriveTick,
          parkingSearchMinutes: mode === 'car' ? searchMinutes : undefined,
          transitKind: mode === 'transit' ? modeCost.transitKind : undefined,
        });
        seq++;
        generatedGroups++;
      }
    }
  }

  // ---------- 2b) 工作日午间链式出行：在职者从单位外出就餐（单位→餐馆→单位） ----------
  if (!weekend && clock.hour >= 11 && clock.hour <= 13
      && dests.jobs.length > 0 && dests.shops.length > 0
      && generatedGroups < maxNew) {
    // 城市越大午餐客流越多，但每 tick 最多 3 组，避免喧宾夺主
    const lunchGroups = Math.min(3, Math.max(1, Math.round(dests.jobs.length / 30)));
    for (let g = 0; g < lunchGroups && generatedGroups < maxNew; g++) {
      if (rng() > 0.55) continue;
      // 从就业锚点中按岗位容量挑一个作为出发地
      let totalJobs = 0;
      for (const j of dests.jobs) totalJobs += Math.max(1, j.capacity);
      let r = rng() * totalJobs;
      let origin = dests.jobs[dests.jobs.length - 1];
      for (const j of dests.jobs) {
        r -= Math.max(1, j.capacity);
        if (r <= 0) { origin = j; break; }
      }
      const dest = pickGravityDestination(dests.shops, origin.x, origin.y, config, rng);
      if (!dest) continue;
      const dist = Math.abs(dest.x - origin.x) + Math.abs(dest.y - origin.y);
      if (dist > config.modeChoice.maxBikeTiles * 2) continue; // 午餐就近解决

      const modeCost = chooseMode(origin.x, origin.y, dest.x, dest.y, dests.transitStops, config, {
        searchMinutes: dest.searchMinutes ?? config.modeChoice.carParkingMinutes,
        parkAndRide: false,
        bikeParking: dest.bikeParking === true,
        carAvailable: true,
        weather: config.features.weather ? clock.weather : 'clear',
        busRoutes,
        hubs,
        railLines,
      });
      const lunchWeight = Math.max(1, Math.round(aggWeight / 4));
      let mode: TripMode = modeCost.mode;
      let pathCoords: Array<{ x: number; y: number }> | undefined;
      let arriveTick: number | undefined;
      let durationTicks = Math.max(1, Math.ceil(modeCost.cost / 15));

      if (mode === 'car') {
        pathCoords = departByRoad(origin, dest, lunchWeight);
        if (!pathCoords) {
          mode = 'walk';
          durationTicks = Math.max(1, Math.ceil((dist * config.modeChoice.speed.walk) / 15));
        }
      }
      if (mode !== 'car') {
        arriveTick = clock.tick + durationTicks;
      }

      // destType='shop'：到达后由 scheduleReturnTrip 自动安排「回单位」的返程
      nextTrips.push({
        id: clock.tick * 1000 + seq++,
        originX: origin.x,
        originY: origin.y,
        destX: dest.x,
        destY: dest.y,
        destType: 'shop',
        mode,
        departTick: clock.tick,
        path: pathCoords,
        pathIndex: 0,
        weight: lunchWeight,
        arriveTick,
        parkingSearchMinutes: mode === 'car' ? (dest.searchMinutes ?? config.modeChoice.carParkingMinutes) : undefined,
        transitKind: mode === 'transit' ? modeCost.transitKind : undefined,
      });
      generatedGroups++;
    }
  }

  // ---------- 2c) 货运配送：仓库/物流中心 → 商业补货 & 工业原料 ----------
  // 配送时段：清晨补货 5-11 点、午后补货 13-17 点；每 tick 最多 3 车，
  // weight = carOccupancy 使 1 辆货车折算为 1 台车计入 BPR 路网流量。
  if (city.freightOrigins.length > 0
      && (dests.shops.length > 0 || city.freightDests.length > 0)
      && freightHours) {
    const maxFreight = Math.min(3 - dispatched, Math.max(0, config.maxActiveTrips - nextTrips.length));
    for (let g = 0; g < maxFreight; g++) {
      if (rng() > 0.45) continue;
      // 出发地：按岗位容量加权挑仓库/物流中心
      let totalCap = 0;
      for (const o of city.freightOrigins) totalCap += Math.max(1, o.capacity);
      let r = rng() * totalCap;
      let origin = city.freightOrigins[0];
      for (const o of city.freightOrigins) {
        r -= Math.max(1, o.capacity);
        if (r <= 0) { origin = o; break; }
      }
      // 目的地：60% 商业补货，40% 工业原料；缺失时回退
      const destPool = rng() < 0.6 ? dests.shops : city.freightDests;
      const list = destPool.length > 0 ? destPool
        : dests.shops.length > 0 ? dests.shops
        : city.freightDests;
      if (list.length === 0) break;
      const dest = pickGravityDestination(list, origin.x, origin.y, config, rng);
      if (!dest) continue;

      if (!inventory?.shops[`${dest.x},${dest.y}`]?.order) dispatchFreight(origin, dest);
    }
  }

  trimActiveTrips(nextTrips, config.maxActiveTrips);

  // ---------- 3) 计算新 roadStates（BPR） ----------
  const roadStates: Record<string, RoadSegmentState> = {};
  let peakCongestion = 0;
  let overflowCount = 0;
  for (let i = 0; i < prevGraph.count; i++) {
    const lvl = prevGraph.nodeLevel[i];
    const flat = prevGraph.flatOf[i];
    const x = flat % size;
    const y = (flat / size) | 0;
    const cap = prevGraph.capacity[i];
    const free = prevGraph.freeSpeed[i];
    let f = flow[i];
    if (!Number.isFinite(f) || f < 0) f = 0;
    const hardCap = cap * config.roadLoadCapMultiplier;
    if (f > hardCap) {
      overflowCount++;
      f = hardCap;
    }
    const ratio = cap > 0 ? f / cap : 0;
    const speed = bprSpeed(free, f, cap, config);
    if (ratio > peakCongestion) peakCongestion = ratio;
    roadStates[roadTileKey(x, y, lvl)] = {
      flow: Math.round(f * 100) / 100,
      capacity: cap,
      speed: Math.round(speed * 1000) / 1000,
      freeSpeed: free,
      // 噪音：夜间同等车流主观上更吵（背景安静，+8）；深夜车流本身低，双重作用后
      // 夜间街道确实安静，但任何一辆车经过都更扰民
      noise: Math.min(100, Math.round(5 + ratio * 60 + ((clock.hour >= 22 || clock.hour < 6) ? 8 : 0))),
    };
  }

  return {
    trips: nextTrips,
    inventory,
    roadStates,
    avgArrivedCommuteMin: arrivedWeight > 0 ? arrivedCommuteWeighted / arrivedWeight : null,
    arrivedWeight,
    generatedTrips: nextTrips.length,
    generatedGroups,
    peakCongestion,
    overflowCount,
    arrivedByKind,
  };
}
