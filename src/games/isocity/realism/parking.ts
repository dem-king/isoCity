/**
 * IsoCity 停车写实层（L1 交通的停车子系统）
 *
 * 解决的问题：
 *  1. 停车需求随作息变化（通勤早高峰 / 午间购物 / 夜间居民停车），不是恒定值；
 *  2. 车位供给按「服务半径 + 距离衰减」分配给周边建筑，容量不足 → 停车满足率下降、
 *     产生「未满足需求」（违停 / 占道 / 巡游寻位）；
 *  3. 停车场必须接入道路、建成且满足通电要求才能运营；自行车棚也可接入慢行道；
 *     未接路的停车场不计入供给（信息面板会提示「未接入道路」）；
 *  4. 换乘停车场（P+R）要靠近地铁/火车站才生效：附近居民可开车到此换乘轨道进城，
 *     在 L1 模式选择里把自驾出行转成公共交通；
 *  5. 自行车停放点降低周边骑行的广义成本；充电停车场 / 生态停车场额外提升地价与满意度。
 *
 * 每 tick（15 分钟）调用一次；占用率向目标值平滑过渡，避免瞬间跳变。
 */

import { activeBuildingTiles, copyWorldGrid, freeBuildings, siteTile } from '@/games/isocity/freeBuildings';
import type { ActiveRows } from './activeRows';
import type { Tile } from '@/types/game';
import type { GameState } from '../types/game';
import type { BuildingType } from '../types/buildings';
import type {
  ParkingKindId,
  ParkingLotState,
  ParkingState,
  WorldClock,
} from '../types/realism';
import type { RealismConfig } from '../config/realism';
import { isCarRoadType, isRoadBridgeTrack } from '@/lib/roadTypes';
import { isVehicleGateType } from '../types/orientation';
import {
  getParkingSpec,
  isParkingBuildingType,
  isVilla,
  parkingSiteId,
  PARKING_BUILDING_TYPES,
  type ParkingBuildingType,
  type ParkingSpec,
} from '../types/parking';
import { LANDMARK_BY_TYPE } from '../types/landmarks';
import { bindRoadsideLots, roadsideLot } from '@/components/game/roadsideLots';
import { parkingEntrance } from '../transit/frontage';

/** 通用接路查询的默认半径。停车场按实际出入口判断。 */
export const PARKING_ACCESS_RADIUS = 2;

/** 经营类访客目的地（除员工通勤停车外，额外产生购物/游玩停车需求） */
const VISITOR_PARKING_TYPES: ReadonlySet<string> = new Set([
  'shop_small', 'shop_medium', 'mall',
  'corner_bistro', 'neighborhood_mall', 'pool_resort', 'retro_cinema', 'surf_shop',
  'bubble_cafe', 'retro_diner', 'timber_inn', 'neon_arcade', 'farmers_market', 'farm_winery',
  'grand_department_store', 'grand_theater', 'star_cinema', 'aquarium_house', 'city_zoo',
  'science_dome', 'clock_tower_hall', 'stadium', 'modern_football_stadium', 'amusement_park',
  'museum', 'carnival_park', 'ferris_wheel', 'observation_tower', 'log_flume', 'river_rapids',
  'sailing_museum', 'space_exhibition', 'central_sports_park', 'woodland_pond',
  'baseball_stadium', 'football_field',
]);

// ---------------------------------------------------------------------------
// 分时段需求曲线（0..1）
// ---------------------------------------------------------------------------

/** 工作日岗位停车：早高峰快速爬升，9–16 时满负荷，晚间回落 */
const JOB_PROFILE = [
  0.06, 0.05, 0.05, 0.05, 0.05, 0.07,
  0.14, 0.42, 0.9, 1.0, 1.0, 1.0,
  1.0, 1.0, 1.0, 1.0, 0.88, 0.55,
  0.26, 0.14, 0.09, 0.07, 0.06, 0.06,
];

/** 商业访客停车：午间至傍晚为高峰，夜间餐饮尾声回落 */
const SHOP_PROFILE = [
  0.06, 0.04, 0.03, 0.03, 0.03, 0.04,
  0.06, 0.1, 0.16, 0.28, 0.52, 0.82,
  1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
  0.95, 0.86, 0.72, 0.5, 0.26, 0.12,
];

/** 居民夜间停车：夜间基本满位，白天部分车辆开走 */
const HOME_PROFILE = [
  1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
  0.96, 0.78, 0.52, 0.4, 0.34, 0.34,
  0.34, 0.34, 0.34, 0.38, 0.46, 0.62,
  0.84, 0.96, 1.0, 1.0, 1.0, 1.0,
];

function hourIndex(hour: number): number {
  return ((Math.floor(hour) % 24) + 24) % 24;
}

export function jobParkingProfile(hour: number): number {
  return JOB_PROFILE[hourIndex(hour)];
}
export function shopParkingProfile(hour: number): number {
  return SHOP_PROFILE[hourIndex(hour)];
}
export function homeParkingProfile(hour: number): number {
  return HOME_PROFILE[hourIndex(hour)];
}

// ---------------------------------------------------------------------------
// 需求计算
// ---------------------------------------------------------------------------

export interface BuildingParkingDemand {
  /** 总停车需求（车位当量） */
  total: number;
  /** 需要公共停车场承担的部分（扣除住宅/单位自有车位后） */
  publicDemand: number;
}

/** 住宅自有车位比例：越是对人口稀少的小住宅，自带车位越充足 */
export function residentialSelfShare(population: number): number {
  if (population <= 24) return 0.85;
  if (population <= 140) return 0.42;
  return 0.24;
}

/**
 * 单个建筑在某时刻的停车需求（车位当量）。
 *  - 居民：人口 × 拥车率 × 夜间曲线；低密度住宅自带车位，高层公寓缺口大
 *  - 岗位：岗位 × 通勤驾车比例 × 岗位曲线（周末明显降低）
 *  - 商业访客：商业岗位 × 访客驾车比例 × 商业曲线（周末更高）
 */
export function buildingParkingDemand(
  type: string,
  population: number,
  jobs: number,
  hour: number,
  weekend: boolean,
  config: RealismConfig
): BuildingParkingDemand {
  const p = config.parking;
  let total = 0;
  let publicDemand = 0;

  if (population > 0) {
    const res = population * p.residentCarShare * homeParkingProfile(hour);
    total += res;
    // 扣除院内新增的一个专属车位，空余容量不能供周边建筑使用。
    const gap = res * (1 - residentialSelfShare(population));
    publicDemand += isVilla(type) ? Math.max(0, gap - 1) : gap;
  }

  if (jobs > 0) {
    const job = jobs * p.jobCarShare * jobParkingProfile(hour) * (weekend ? 0.4 : 1);
    total += job;
    publicDemand += job * 0.88;
  }

  if (VISITOR_PARKING_TYPES.has(type) && jobs > 0) {
    const shop = jobs * p.shopVisitorCarShare * shopParkingProfile(hour) * (weekend ? 1.15 : 1);
    total += shop;
    publicDemand += shop * 0.95;
  }

  return { total, publicDemand };
}

// ---------------------------------------------------------------------------
// 初始状态 / 存档归一
// ---------------------------------------------------------------------------

export function createInitialParkingState(): ParkingState {
  return {
    lots: [],
    totalCapacity: 0,
    totalOccupied: 0,
    totalDemand: 0,
    served: 0,
    overflow: 0,
    satisfactionRate: 1,
    avgSearchMinutes: 2.5,
    parkAndRideTrips: 0,
    bikeCapacity: 0,
    updatedTick: 0,
  };
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** 读档/分享还原：丢弃非法条目并补齐缺省字段 */
export function normalizeParkingState(raw: unknown): ParkingState {
  const base = createInitialParkingState();
  if (typeof raw !== 'object' || raw === null) return base;
  const src = raw as Record<string, unknown>;
  const lots: ParkingLotState[] = [];
  if (Array.isArray(src.lots)) {
    for (const item of src.lots) {
      if (typeof item !== 'object' || item === null) continue;
      const lot = item as Record<string, unknown>;
      const type = String(lot.type ?? '');
      if (!isParkingBuildingType(type)) continue;
      const x = toFiniteNumber(lot.x, -1);
      const y = toFiniteNumber(lot.y, -1);
      if (x < 0 || y < 0) continue;
      const kind = String(lot.kind ?? 'surface') as ParkingKindId;
      const capacity = Math.max(0, Math.round(toFiniteNumber(lot.capacity, getParkingSpec(type)?.capacity ?? 0)));
      const occupied = Math.max(0, Math.min(capacity, toFiniteNumber(lot.occupied, 0)));
      lots.push({
        ...(typeof lot.yaw === 'number' && Number.isFinite(lot.yaw) ? { yaw: lot.yaw } : {}),
        key: typeof lot.key === 'string' ? lot.key : `${x},${y}`,
        x,
        y,
        type: type as BuildingType,
        kind,
        size: Math.max(1, Math.round(toFiniteNumber(lot.size, 1))),
        capacity,
        occupied,
        demand: Math.max(0, toFiniteNumber(lot.demand, occupied)),
        utilization: capacity > 0 ? Math.max(0, Math.min(1, occupied / capacity)) : 0,
        connected: lot.connected !== false,
        operational: lot.operational !== false,
        turnover: Math.max(0, toFiniteNumber(lot.turnover, 0)),
        overflow: Math.max(0, toFiniteNumber(lot.overflow, 0)),
      });
    }
  }
  return {
    lots,
    totalCapacity: Math.max(0, Math.round(toFiniteNumber(src.totalCapacity, 0))),
    totalOccupied: Math.max(0, toFiniteNumber(src.totalOccupied, 0)),
    totalDemand: Math.max(0, toFiniteNumber(src.totalDemand, 0)),
    served: Math.max(0, toFiniteNumber(src.served, 0)),
    overflow: Math.max(0, toFiniteNumber(src.overflow, 0)),
    satisfactionRate: Math.max(0, Math.min(1, toFiniteNumber(src.satisfactionRate, 1))),
    avgSearchMinutes: Math.max(0, toFiniteNumber(src.avgSearchMinutes, base.avgSearchMinutes)),
    parkAndRideTrips: Math.max(0, toFiniteNumber(src.parkAndRideTrips, 0)),
    bikeCapacity: Math.max(0, Math.round(toFiniteNumber(src.bikeCapacity, 0))),
    updatedTick: Math.max(0, Math.round(toFiniteNumber(src.updatedTick, 0))),
  };
}

// ---------------------------------------------------------------------------
// 道路接入与运营判定
// ---------------------------------------------------------------------------

/** 停车场按实际出入口判定。其他地块按占地外扩 radius 格搜索车行道路。 */
export function hasRoadAccess(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number = PARKING_ACCESS_RADIUS
): boolean {
  const b = siteTile(grid, x, y)?.building;
  if (b && isParkingBuildingType(b.type)) {
    const gate = parkingEntrance(grid, x, y, width);
    if (b.freeLot) return !!gate;
    return !!gate && gate.x >= x - radius && gate.x < x + width + radius &&
      gate.y >= y - radius && gate.y < y + height + radius;
  }
  if (b?.freeLot) {
    const front = roadsideLot(grid, x, y)?.front;
    return !!front && isCarRoadType(front.kind);
  }
  const x0 = Math.max(0, x - radius);
  const x1 = Math.min(gridSize - 1, x + width - 1 + radius);
  const y0 = Math.max(0, y - radius);
  const y1 = Math.min(gridSize - 1, y + height - 1 + radius);
  for (let yy = y0; yy <= y1; yy++) {
    const row = grid[yy];
    if (!row) continue;
    for (let xx = x0; xx <= x1; xx++) {
      const b = row[xx]?.building;
      if (!b || row[xx].terrainSpan) continue;
      if (b.type === 'bridge') {
        if (!isRoadBridgeTrack(b.bridgeTrackType)) continue;
        return true;
      }
      if (isCarRoadType(b.type) || isVehicleGateType(b.type)) return true;
    }
  }
  return false;
}

function isBuiltOperational(tile: Tile): boolean {
  const b = tile.building;
  if (b.abandoned || b.onFire) return false;
  if ((b.constructionProgress ?? 100) < 100) return false;
  return true;
}

/** 保留模拟层的曼哈顿服务半径，自由地块围绕实地中心计算，旋转不改变服务范围。 */
export function parkingBounds(grid: Tile[][], x: number, y: number, size: number) {
  const pose = siteTile(grid, x, y)?.building.freeLot;
  const left = pose ? pose[0] - (size - 1) / 2 : x;
  const top = pose ? pose[1] - (size - 1) / 2 : y;
  return { left, top, right: left + size - 1, bottom: top + size - 1 };
}

export function parkingDistance(x: number, y: number, area: ReturnType<typeof parkingBounds>) {
  return Math.max(0, area.left - x, x - area.right) + Math.max(0, area.top - y, y - area.bottom);
}

// ---------------------------------------------------------------------------
// 停车层
// ---------------------------------------------------------------------------

export interface ParkingLayerResult {
  state: ParkingState;
  /** 每个地块的停车压力 0..1；-1 表示不参与（无需求、非停车场） */
  stress: Float32Array;
  /** 目的地停车覆盖 0..1（无需求时为 1） */
  coverageByFlat: Float32Array;
  /** 目的地停车寻位时间（分钟） */
  searchMinutesByFlat: Float32Array;
  /** 出发点附近是否有可用的换乘停车场（P+R + 轨道站） */
  parkAndRideByFlat: Uint8Array;
  /** 目的地附近是否有自行车停放点 */
  bikeParkingByFlat: Uint8Array;
  /** 住宅拥车率：别墅 1 / 小住宅 0.85 / 中密度 0.42 / 高层 0.24，非住宅格为 0 */
  homeCarShareByFlat: Float32Array;
}

interface LotRuntime {
  key: string;
  flat: number;
  yaw?: number;
  area: ReturnType<typeof parkingBounds>;
  x: number;
  y: number;
  type: ParkingBuildingType;
  spec: ParkingSpec;
  size: number;
  capacity: number;
  connected: boolean;
  operational: boolean;
  isBike: boolean;
}

interface DemandTile {
  flat: number;
  x: number;
  y: number;
  publicDemand: number;
  population: number;
}

/**
 * 执行停车层。
 * 只读 grid，不修改地块；返回的 state / stress 等由 simulateTick 写回。
 */
export function runParkingLayer(
  state: GameState,
  grid: Tile[][],
  size: number,
  clock: WorldClock,
  config: RealismConfig,
  rows?: ActiveRows
): ParkingLayerResult {
  const total = size * size + freeBuildings(grid).length;
  const stress = new Float32Array(total);
  const coverageByFlat = new Float32Array(total);
  const searchMinutesByFlat = new Float32Array(total);
  const parkAndRideByFlat = new Uint8Array(total);
  const bikeParkingByFlat = new Uint8Array(total);
  const homeCarShareByFlat = new Float32Array(total);
  const baseSearch = config.modeChoice.carParkingMinutes;
  stress.fill(-1);
  coverageByFlat.fill(1);
  searchMinutesByFlat.fill(baseSearch);

  const demandTiles: DemandTile[] = [];
  const lotRuntimes: LotRuntime[] = [];
  let parkingGrid: Tile[][] | undefined;
  const transitStops: Array<{ x: number; y: number }> = [];
  const weekend = clock.dayOfWeek === 5 || clock.dayOfWeek === 6 || clock.isHoliday;
  const p = config.parking;

  // ---------- 1) 扫描：停车场、需求建筑、轨道站点 ----------
  // 同一快照下独立建筑按实体数组顺序追加，两栋斜街建筑可对应同一地形格。
  let freeIndex = size * size;
  for (const tile of activeBuildingTiles(grid, rows)) {
    const { x, y, building: b } = tile;
    const flat = b.freeLot ? freeIndex++ : y * size + x;
    const type = b.type;
    if (!type || type === 'empty' || type === 'grass' || type === 'water') continue;

    if (isParkingBuildingType(type)) {
      const spec = getParkingSpec(type)!;
      const sizePx = LANDMARK_BY_TYPE[type]?.size ?? 1;
      // 后面的开发层还会写入 grid。独立的数组键可防止把本步的临时布局
      // 留给下一帧，同时允许建筑未变时复用前一帧的计算。
      if (!parkingGrid) {
        parkingGrid = state.roadNet ? copyWorldGrid(grid) : grid;
        if (state.roadNet) bindRoadsideLots(parkingGrid, state.roadNet, state.grid);
      }
      const connected = !!parkingEntrance(parkingGrid, x, y, sizePx);
      const built = isBuiltOperational(tile);
      const poweredOk = !spec.needsPower || b.powered;
      const operational = built && connected && poweredOk;
      lotRuntimes.push({
        key: parkingSiteId(b, x, y), flat, yaw: b.freeLot?.[2],
        area: parkingBounds(grid, x, y, sizePx),
        x,
        y,
        type,
        spec,
        size: sizePx,
        capacity: spec.capacity,
        connected,
        operational,
        isBike: spec.kind === 'bike',
      });
      continue;
    }

    if (!isBuiltOperational(tile)) continue;

    if (type === 'subway_station' || type === 'rail_station' || type === 'grand_rail_terminal') {
      transitStops.push({ x, y });
    }

    const pop = b.population || 0;
    const jobs = b.jobs || 0;
    if (pop <= 0 && jobs <= 0) continue;
    // 住宅自有车位率（≈拥车率）：供交通层做「有没有车」约束
    if (pop > 0) {
      homeCarShareByFlat[flat] = isVilla(type) ? 1 : residentialSelfShare(pop);
    }
    const demand = buildingParkingDemand(type, pop, jobs, clock.hour, weekend, config);
    // 自家有车位的住户仍可使用附近的换乘停车场和自行车停放点。
    if (demand.publicDemand > 0.01 || (pop > 0 && isVilla(type))) {
      demandTiles.push({ flat, x, y, publicDemand: demand.publicDemand, population: pop });
    }
  }

  // ---------- 2) 换乘停车场（P+R）与自行车停放点的覆盖范围 ----------
  const transitAccess = config.modeChoice.transitAccessTiles;
  const prActive: LotRuntime[] = [];
  const bikeLots: LotRuntime[] = [];
  for (const lot of lotRuntimes) {
    if (!lot.operational) continue;
    if (lot.spec.kind === 'parkAndRide') {
      const nearTransit = transitStops.some((s) => parkingDistance(s.x, s.y, lot.area) <= transitAccess);
      if (nearTransit) prActive.push(lot);
    } else if (lot.isBike) {
      bikeLots.push(lot);
    }
  }
  let parkAndRideTrips = 0;
  if (prActive.length > 0 || bikeLots.length > 0) {
    for (const d of demandTiles) {
      if (prActive.some((lot) => parkingDistance(d.x, d.y, lot.area) <= p.parkAndRideRadius)) {
        parkAndRideByFlat[d.flat] = 1;
        // 附近居民驾车到此换乘轨道：拦截一部分原本全程自驾的出行
        parkAndRideTrips += d.publicDemand * 0.35 * config.carOccupancy;
      }
      if (bikeLots.some((lot) => parkingDistance(d.x, d.y, lot.area) <= p.bikeParkRadius)) {
        bikeParkingByFlat[d.flat] = 1;
      }
    }
  }

  // ---------- 3) 需求分配：按「容量 × 距离衰减」把公共停车需求分给服务半径内的停车场 ----------
  const carLots = lotRuntimes.filter((lot) => !lot.isBike && lot.operational && lot.capacity > 0);
  const assigned = new Float64Array(lotRuntimes.length);
  let totalDemand = 0;
  let served = 0;
  let overflow = 0;
  let searchWeighted = 0;
  const radius = Math.max(1, p.catchmentRadius);

  for (const d of demandTiles) {
    if (d.publicDemand <= 0.01) continue;
    totalDemand += d.publicDemand;

    // 车位不足时的额外寻位时间（0..searchStressMinutes）
    let weightedCap = 0;
    let matched: Array<{ j: number; wCap: number }> | null = null;
    for (let j = 0; j < lotRuntimes.length; j++) {
      const lot = lotRuntimes[j];
      if (lot.isBike || !lot.operational || lot.capacity <= 0) continue;
      const dist = parkingDistance(d.x, d.y, lot.area);
      if (dist > radius) continue;
      // 距离越远步行越久，吸引力越低（1 格内 1.0，半径边缘约 0.25）
      const weight = Math.max(0.25, 1 - (dist / (radius + 1)) * 0.75);
      const wCap = lot.capacity * weight;
      weightedCap += wCap;
      if (!matched) matched = [];
      matched.push({ j, wCap });
    }

    const coverage = weightedCap > 0 ? Math.min(1, weightedCap / d.publicDemand) : 0;
    const demandStress = 1 - coverage;
    coverageByFlat[d.flat] = coverage;
    stress[d.flat] = demandStress;
    const searchMin = baseSearch + demandStress * p.searchStressMinutes;
    searchMinutesByFlat[d.flat] = searchMin;
    searchWeighted += searchMin * d.publicDemand;

    if (matched && weightedCap > 0) {
      for (const m of matched) assigned[m.j] += d.publicDemand * (m.wCap / weightedCap);
    }
    served += d.publicDemand * coverage;
    overflow += d.publicDemand * demandStress;
  }

  // 自行车停放点占用估算：周边居民白天骑行停放
  for (let j = 0; j < lotRuntimes.length; j++) {
    const lot = lotRuntimes[j];
    if (!lot.isBike || !lot.operational) continue;
    let bikeDemand = 0;
    for (const d of demandTiles) {
      if (d.population <= 0) continue;
      if (parkingDistance(d.x, d.y, lot.area) > p.bikeParkRadius) continue;
      bikeDemand += d.population * 0.035 * (clock.hour >= 7 && clock.hour < 20 ? 1 : 0.35);
    }
    assigned[j] = bikeDemand;
  }

  // ---------- 4) 占用率平滑更新 ----------
  const prevByKey = new Map<string, ParkingLotState>();
  const prevLots = state.parking?.lots;
  if (Array.isArray(prevLots)) {
    for (const lot of prevLots) prevByKey.set(lot.key, lot);
  }
  const lots: ParkingLotState[] = lotRuntimes.map((lot, j) => {
    const { key } = lot;
    const prior = prevByKey.get(key);
    const prev = prior?.type === lot.type && prior.x === lot.x && prior.y === lot.y ? prior : undefined;
    const prevOccupied = prev ? Math.max(0, Math.min(lot.capacity, prev.occupied)) : 0;
    const prevTurnover = prev ? prev.turnover : 0;
    const isBike = lot.isBike;
    const cap = lot.capacity;
    const target = lot.operational ? Math.max(0, Math.min(cap, assigned[j] / (isBike ? 1 : 1))) : 0;

    let occupied: number;
    if (lot.operational) {
      const maxStep = Math.max(0.25, cap * p.occupancyLerp);
      const diff = target - prevOccupied;
      occupied = prevOccupied + Math.max(-maxStep, Math.min(maxStep, diff));
    } else {
      occupied = Math.max(0, prevOccupied - Math.max(0.5, cap * p.occupancyLerp));
    }
    occupied = Math.max(0, Math.min(cap, Math.round(occupied * 10) / 10));
    const turnover = Math.round((prevTurnover + Math.abs(occupied - prevOccupied)) * 10) / 10;
    const lotOverflow = lot.operational && !isBike ? Math.max(0, assigned[j] - cap) : 0;

    return {
      key,
      ...(lot.yaw !== undefined ? { yaw: lot.yaw } : {}),
      x: lot.x,
      y: lot.y,
      type: lot.type as BuildingType,
      kind: lot.spec.kind as ParkingKindId,
      size: lot.size,
      capacity: cap,
      occupied,
      demand: Math.round(assigned[j] * 10) / 10,
      utilization: cap > 0 ? Math.max(0, Math.min(1, Math.round((occupied / cap) * 1000) / 1000)) : 0,
      connected: lot.connected,
      operational: lot.operational,
      turnover,
      overflow: Math.round(lotOverflow * 10) / 10,
    };
  });

  let totalCapacity = 0;
  let totalOccupied = 0;
  let bikeCapacity = 0;
  for (let j = 0; j < lots.length; j++) {
    const lot = lots[j];
    if (!lot.operational) continue;
    if (lot.kind === 'bike') {
      bikeCapacity += lot.capacity;
    } else {
      totalCapacity += lot.capacity;
      totalOccupied += lot.occupied;
    }
  }

  // 停车场所在格：把占用率写入同一「停车压力」字段（供停车压力图层着色：绿=空 → 红=满）
  for (const [j, lot] of lots.entries()) {
    if (lot.kind === 'bike') continue;
    stress[lotRuntimes[j].flat] = lot.operational ? lot.utilization : 0;
  }

  const satisfactionRate = totalDemand > 0.01 ? Math.max(0, Math.min(1, served / totalDemand)) : 1;
  const avgSearchMinutes = totalDemand > 0.01 ? searchWeighted / totalDemand : baseSearch;

  const parkingState: ParkingState = {
    lots,
    totalCapacity,
    totalOccupied: Math.round(totalOccupied * 10) / 10,
    totalDemand: Math.round(totalDemand * 10) / 10,
    served: Math.round(served * 10) / 10,
    overflow: Math.round(overflow * 10) / 10,
    satisfactionRate: Math.round(satisfactionRate * 1000) / 1000,
    avgSearchMinutes: Math.round(avgSearchMinutes * 100) / 100,
    parkAndRideTrips: Math.round(parkAndRideTrips * 10) / 10,
    bikeCapacity,
    updatedTick: clock.tick,
  };

  return {
    state: parkingState,
    stress,
    coverageByFlat,
    searchMinutesByFlat,
    parkAndRideByFlat,
    bikeParkingByFlat,
    homeCarShareByFlat,
  };
}

/** 按建筑中心或固定建筑原点精确查找。 */
export function findParkingLot(parking: ParkingState | undefined, x: number, y: number): ParkingLotState | undefined {
  if (!parking || !Array.isArray(parking.lots)) return undefined;
  return parking.lots.find((lot) => lot.x === x && lot.y === y);
}

/** 供 UI：点击多格停车场的任意一格都能找到对应停车场（按占地范围匹配） */
export function findParkingLotAt(parking: ParkingState | undefined, x: number, y: number): ParkingLotState | undefined {
  if (!parking || !Array.isArray(parking.lots)) return undefined;
  const exact = findParkingLot(parking, x, y);
  if (exact) return exact;
  for (const lot of parking.lots) {
    if (lot.yaw !== undefined) {
      const dx = x - lot.x, dy = y - lot.y, c = Math.cos(lot.yaw), s = Math.sin(lot.yaw);
      if (Math.max(Math.abs(dx * c - dy * s), Math.abs(dx * s + dy * c)) <= lot.size / 2) return lot;
    } else if (x >= lot.x && x < lot.x + lot.size && y >= lot.y && y < lot.y + lot.size) return lot;
  }
  return undefined;
}


/** 所有可用作换乘的停车场类型（供文案/UI 使用） */
export const PARK_AND_RIDE_TYPES: readonly ParkingBuildingType[] = PARKING_BUILDING_TYPES.filter(
  (type) => getParkingSpec(type)?.kind === 'parkAndRide'
);
