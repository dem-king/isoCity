/**
 * 写实层状态初始化、存档迁移与本地埋点工具（ISOCITY_REALISM_PLAN.md §5）
 */

import type { GameState } from '../types/game';
import type {
  DevApplication,
  RealismFeatureSwitches,
  RealismIntensity,
  RealismMetrics,
  RealismSettings,
  RealismTelemetry,
  ResidentSatisfaction,
  RoadSegmentState,
  ServiceNode,
  TransitKind,
  Trip,
  WorldClock,
  YearbookEntry,
} from '../types/realism';
import { INFINITE_MONEY } from '@/lib/money';
import { validFreeBuildings } from '@/lib/freeBuildingSave';
import { bindFreeBuildings } from '../freeBuildings';
import {
  DEFAULT_REALISM_FEATURES,
  DEFAULT_REALISM_SETTINGS,
  GAME_VERSION,
  TICKS_PER_DAY,
} from '../config/realism';
import { computeClock, createInitialClock } from './clock';
import { createInitialParkingState, normalizeParkingState } from './parking';
import { normalizeCitizenFeed, normalizeFeedHistory } from '@/games/isocity/feedback';
import type { CitizenPost } from '../feedback/types';
import { normalizeCitizenNotebook } from '@/games/isocity/feedback/notebook';
import { reconcileRoadNetTiles } from '../roadNet/apply';
import { sanitizeDistricts, syncCommunities } from '../districts';
import { normalizeHealthcare } from './healthcareSave';
import { normalizeInventory } from '../inventory';
import { isRoadType } from '@/lib/roadTypes';
import { isDeckLevel } from '../roadHeight';
import { isPedestrianGateType, isVehicleGateType } from '../types/orientation';

/**
 * 公园大门在加入朝向体系之前就存在，旧存档里它的 orientation 是 undefined：
 * 读档时按周围道路走向补一个朝向，避免门洞背对道路（0=南北通道，1=东西通道）。
 */
function backfillParkGateOrientations(grid: unknown): void {
  if (!Array.isArray(grid)) return;
  const size = grid.length;
  const roadAt = (gx: number, gy: number): boolean => {
    if (gx < 0 || gy < 0 || gx >= size || gy >= size) return false;
    const row = grid[gy] as Array<{ building?: { type?: string } }> | undefined;
    const type = row?.[gx]?.building?.type;
    return !!type && (isRoadType(type) || type === 'bridge' || isVehicleGateType(type) || isPedestrianGateType(type));
  };
  for (let y = 0; y < size; y++) {
    const row = grid[y] as Array<{ building?: { type?: string; orientation?: 0 | 1 } }> | undefined;
    if (!Array.isArray(row)) continue;
    for (let x = 0; x < size; x++) {
      const building = row[x]?.building;
      if (!building || building.type !== 'park_gate' || building.orientation !== undefined) continue;
      let ns = 0;
      let ew = 0;
      for (const dist of [1, 2]) {
        const weight = dist === 1 ? 3 : 1;
        if (roadAt(x - dist, y) || roadAt(x + dist, y)) ns += weight;
        if (roadAt(x, y - dist) || roadAt(x, y + dist)) ew += weight;
      }
      building.orientation = ew > ns ? 1 : 0;
    }
  }
}

export function createDefaultMetrics(): RealismMetrics {
  return {
    avgCommuteMin: 0,
    peakCongestion: 0,
    avgAccessibility: 0,
    avgNoise: 0,
    powerRatio: 1,
    waterRatio: 1,
    lastTripCount: 0,
    monthIncidents: 0,
    monthResponseMinutes: 0,
    monthResponseCount: 0,
    monthCrimes: 0,
    monthCrimesResolved: 0,
    monthCrimesEscaped: 0,
    monthCrimeResponseSec: 0,
    crimePressure: 0,
    monthAccidents: 0,
    monthAccidentsHandled: 0,
    monthAmbulanceSeconds: 0,
    monthAmbulanceCount: 0,
    accidentPressure: 0,
    lastMonthPopulation: 0,
    monthInMigration: 0,
    monthOutMigration: 0,
    parkingSatisfactionRate: 1,
    parkingDemand: 0,
    parkingCapacity: 0,
    parkingOccupied: 0,
    parkingOverflow: 0,
    parkingSearchMinutes: 2.5,
    transitDailyRidership: { bus: 0, metro: 0, rail: 0, high_speed: 0 },
  };
}

/** 清洗分制式客流指标：缺字段/非法值按 0 处理（兼容旧存档） */
function normalizeTransitRidership(raw: unknown): Record<TransitKind, number> {
  const out: Record<TransitKind, number> = { bus: 0, metro: 0, rail: 0, high_speed: 0 };
  if (!isObject(raw)) return out;
  for (const kind of Object.keys(out) as TransitKind[]) {
    const v = Number((raw as Record<string, unknown>)[kind]);
    if (Number.isFinite(v) && v >= 0) out[kind] = v;
  }
  return out;
}

export function createDefaultTelemetry(): RealismTelemetry {
  return {
    trip_generated: 0,
    road_congestion_peak: 0,
    dev_approved: 0,
    dev_rejected: 0,
    service_overload: 0,
    incident_response_time: 0,
    power_shortage: 0,
    satisfaction_snapshot: 0,
    congestion_overflow: 0,
  };
}

export interface InitialRealismFields {
  clock: WorldClock;
  roadStates: Record<string, RoadSegmentState>;
  serviceNodes: ServiceNode[];
  trips: Trip[];
  devQueue: DevApplication[];
  satisfaction: ResidentSatisfaction[];
  yearbook: YearbookEntry[];
  realism: RealismSettings;
  realismMetrics: RealismMetrics;
  telemetry: RealismTelemetry;
  parking: GameState['parking'];
  citizenFeed: CitizenPost[];
}

export function createInitialRealismFields(): InitialRealismFields {
  return {
    clock: createInitialClock(),
    roadStates: {},
    serviceNodes: [],
    trips: [],
    devQueue: [],
    satisfaction: [],
    yearbook: [],
    realism: {
      intensity: DEFAULT_REALISM_SETTINGS.intensity,
      features: { ...DEFAULT_REALISM_FEATURES },
    },
    realismMetrics: createDefaultMetrics(),
    telemetry: createDefaultTelemetry(),
    parking: createInitialParkingState(),
    citizenFeed: [],
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function normalizeServiceNodes(raw: unknown): ServiceNode[] {
  if (!Array.isArray(raw)) return [];
  const out: ServiceNode[] = [];
  for (const item of raw) {
    if (!isObject(item)) continue;
    const x = Number(item.x);
    const y = Number(item.y);
    const type = String(item.type ?? '');
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (type !== 'police' && type !== 'fire' && type !== 'health' && type !== 'education' && type !== 'power' && type !== 'water') {
      continue;
    }
    let etaCache: Map<string, number>;
    if (item.etaCache instanceof Map) {
      etaCache = item.etaCache as Map<string, number>;
    } else if (isObject(item.etaCache)) {
      etaCache = new Map<string, number>();
      for (const [k, v] of Object.entries(item.etaCache)) {
        const n = Number(v);
        if (Number.isFinite(n)) etaCache.set(k, n);
      }
    } else {
      etaCache = new Map<string, number>();
    }
    out.push({
      x,
      y,
      type: type as ServiceNode['type'],
      capacity: Number(item.capacity) || 0,
      load: Number(item.load) || 0,
      etaCache,
      validUntilTick: Number(item.validUntilTick) || 0,
      eta: typeof item.eta === 'number' ? item.eta : undefined,
      level: typeof item.level === 'number' ? item.level : undefined,
      id: typeof item.id === 'string' ? item.id : `${type}:${x},${y}`,
    });
  }
  return out;
}

function normalizeTrips(raw: unknown): Trip[] {
  if (!Array.isArray(raw)) return [];
  const out: Trip[] = [];
  for (const item of raw) {
    if (!isObject(item)) continue;
    const mode = item.mode;
    if (mode !== 'walk' && mode !== 'bike' && mode !== 'transit' && mode !== 'car') continue;
    const destType = item.destType;
    if (destType !== 'job' && destType !== 'shop' && destType !== 'school' && destType !== 'park' && destType !== 'home' && destType !== 'freight') continue;
    let path: Trip['path'];
    if (Array.isArray(item.path)) {
      path = [];
      for (const p of item.path) {
        if (!isObject(p)) continue;
        // 高架和地面可能共享同一坐标。旧档未指定层级时仍按地面处理。
        path.push({
          x: Number(p.x) || 0, y: Number(p.y) || 0,
          ...(p.level === 0 || isDeckLevel(p.level) ? { level: p.level } : {}),
        });
      }
    }
    out.push({
      id: Number(item.id) || 0,
      originX: Number(item.originX) || 0,
      originY: Number(item.originY) || 0,
      destX: Number(item.destX) || 0,
      destY: Number(item.destY) || 0,
      destType,
      mode,
      departTick: Number(item.departTick) || 0,
      path,
      pathIndex: typeof item.pathIndex === 'number' ? item.pathIndex : 0,
      weight: typeof item.weight === 'number' ? item.weight : 1,
      arriveTick: typeof item.arriveTick === 'number' ? item.arriveTick : undefined,
      parkingSearchMinutes: typeof item.parkingSearchMinutes === 'number' ? item.parkingSearchMinutes : undefined,
      transitKind: item.transitKind === 'bus' || item.transitKind === 'metro' || item.transitKind === 'rail' || item.transitKind === 'high_speed'
        ? item.transitKind
        : undefined,
      freight: item.freight === true,
    });
  }
  return out;
}

function mergeRealismSettings(raw: unknown): RealismSettings {
  const intensity: RealismIntensity =
    isObject(raw) && (raw.intensity === 'casual' || raw.intensity === 'realistic' || raw.intensity === 'hardcore')
      ? raw.intensity
      : 'realistic';
  const features: RealismFeatureSwitches = { ...DEFAULT_REALISM_FEATURES };
  if (isObject(raw) && isObject(raw.features)) {
    for (const key of Object.keys(features) as Array<keyof RealismFeatureSwitches>) {
      const v = (raw.features as Record<string, unknown>)[key];
      if (typeof v === 'boolean') features[key] = v;
    }
  }
  return { intensity, features };
}

function normalizeRoadStates(raw: unknown): Record<string, RoadSegmentState> {
  if (!isObject(raw)) return {};
  const out: Record<string, RoadSegmentState> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!isObject(value)) continue;
    const flow = Number(value.flow);
    const capacity = Number(value.capacity);
    const speed = Number(value.speed);
    const freeSpeed = Number(value.freeSpeed);
    if (![flow, capacity, speed, freeSpeed].every((n) => Number.isFinite(n))) continue;
    out[key] = {
      flow,
      capacity,
      speed,
      freeSpeed,
      noise: Number(value.noise) || 0,
    };
  }
  return out;
}

/**
 * 存档迁移链 v0 → v1：
 * - 旧 tick 语义为「1 tick = 1 日」，乘 96 并 +48（对齐正午 12:00）转为 15 分钟 tick
 * - 补齐 clock / roadStates / serviceNodes / trips / devQueue / satisfaction / yearbook
 * - 保留 stats / budget / services 字段兼容
 */
export function migrateGameState<T extends object>(input: T): T & GameState {
  const parsed = input as unknown as Record<string, unknown> & Partial<GameState>;
  // 旧工具只会建普通道路，存量路段的几何仍由 roadNet 还原。
  if (['free_road', 'free_curve'].includes(String(parsed.selectedTool))) parsed.selectedTool = 'road';
  // 单格匝道仍按原方向通车，只替换读档时拿在手里的旧工具。
  if (parsed.selectedTool === 'ramp_up' || parsed.selectedTool === 'ramp_down') parsed.selectedTool = 'elevated_road';
  const hadClock = isObject(parsed.clock);
  const prevVersion = typeof parsed.gameVersion === 'number' ? parsed.gameVersion : 0;

  // 旧 tick 语义转换（只对没有 clock 的旧存档执行一次）
  if (!hadClock) {
    const oldTick = typeof parsed.tick === 'number' ? parsed.tick : 0;
    // 旧版本 tick 上限 30；乘 96 后对齐到正午 12:00
    parsed.tick = Math.max(0, Math.floor(oldTick)) * TICKS_PER_DAY + 48;
  } else if (typeof parsed.tick !== 'number') {
    parsed.tick = 48;
  }

  const year = typeof parsed.year === 'number' ? parsed.year : 2026;
  const month = typeof parsed.month === 'number' && parsed.month >= 1 && parsed.month <= 12 ? parsed.month : 1;
  const day = typeof parsed.day === 'number' && parsed.day >= 1 && parsed.day <= 30 ? parsed.day : 1;

  const prevClock = hadClock ? (parsed.clock as Partial<WorldClock>) : undefined;
  parsed.clock = computeClock(year, month, day, parsed.tick as number, prevClock?.weather);
  // 顶层 hour 保留，仅由 clock.hour 写入
  parsed.hour = (parsed.clock as WorldClock).hour;

  parsed.roadStates = normalizeRoadStates(parsed.roadStates);
  parsed.serviceNodes = normalizeServiceNodes(parsed.serviceNodes);
  parsed.trips = normalizeTrips(parsed.trips);
  parsed.devQueue = Array.isArray(parsed.devQueue) ? (parsed.devQueue as DevApplication[]) : [];
  parsed.satisfaction = Array.isArray(parsed.satisfaction) ? (parsed.satisfaction as ResidentSatisfaction[]) : [];
  parsed.yearbook = Array.isArray(parsed.yearbook) ? (parsed.yearbook as YearbookEntry[]) : [];
  parsed.realism = mergeRealismSettings(parsed.realism);
  // 停车状态：旧存档无该字段时初始化为空，新存档做一遍清洗
  parsed.parking = normalizeParkingState(parsed.parking);
  // 市民吐槽：旧存档无该字段时补空数组，脏数据逐条清洗
  if (!Number.isSafeInteger(parsed.citizenGridOffset)) parsed.citizenGridOffset = 0;
  parsed.citizenFeed = normalizeCitizenFeed(parsed.citizenFeed, parsed.tick, parsed.gridSize, undefined, parsed.citizenGridOffset);
  parsed.citizenFeedHistory = normalizeFeedHistory(parsed.citizenFeedHistory, parsed.tick);
  parsed.citizenNotebook = normalizeCitizenNotebook(parsed.citizenNotebook, parsed.tick, parsed.gridSize, parsed.citizenGridOffset);
  if (parsed.activePanel === 'citizen') parsed.activePanel = 'none';

  const defaultMetrics = createDefaultMetrics();
  if (isObject(parsed.realismMetrics)) {
    const merged = { ...defaultMetrics, ...(parsed.realismMetrics as Partial<RealismMetrics>) };
    merged.transitDailyRidership = normalizeTransitRidership(merged.transitDailyRidership);
    parsed.realismMetrics = merged;
  } else {
    parsed.realismMetrics = defaultMetrics;
  }
  const defaultTelemetry = createDefaultTelemetry();
  if (isObject(parsed.telemetry)) {
    parsed.telemetry = { ...defaultTelemetry, ...(parsed.telemetry as Partial<RealismTelemetry>) };
  } else {
    parsed.telemetry = defaultTelemetry;
  }

  if (parsed.stats) {
    parsed.stats.money = INFINITE_MONEY;
  }
  if (parsed.roadNet && parsed.grid) parsed.grid = reconcileRoadNetTiles(parsed.grid, parsed.roadNet);
  // 路网恢复可能替换网格外壳。后续的库存和小区核对要能读到同一份手建实体。
  if (Array.isArray(parsed.grid)) {
    if (!validFreeBuildings(parsed.freeBuildings, parsed.grid.length)) throw new Error('存档中的自由建筑数据无效');
    bindFreeBuildings(parsed.grid, parsed.freeBuildings);
  }
  backfillParkGateOrientations(parsed.grid);
  // 旧存档的围合住宅也应在暂停时就有小区名。先补齐门的朝向，再按实际围墙核对边界。
  if (parsed.gridSize && Array.isArray(parsed.grid) && parsed.grid.length === parsed.gridSize) {
    parsed.healthcare = normalizeHealthcare(parsed.healthcare, parsed.gridSize, parsed.tick);
    parsed.inventory = normalizeInventory(parsed.inventory, parsed.grid, parsed.trips, parsed.tick);
    parsed.districts = sanitizeDistricts(parsed.districts, parsed.gridSize);
    parsed.districts = syncCommunities(parsed as GameState).districts;
  }
  parsed.gameVersion = GAME_VERSION;

  // 清理旧版遗留字段合法性
  if (parsed.clock && (parsed.clock as WorldClock).tick !== parsed.tick) {
    parsed.clock = computeClock(year, month, day, parsed.tick as number, (parsed.clock as WorldClock).weather);
  }

  // 将旧版本号记录在控制台便于排查（仅首次）
  if (prevVersion < GAME_VERSION && typeof console !== 'undefined') {
    // console.debug(`[IsoCity] migrated save v${prevVersion} -> v${GAME_VERSION}`);
  }

  return parsed as T & GameState;
}

/** 给深拷贝存档用：去掉不可 JSON 序列化的运行时 Map（保留普通字段） */
export function serializeSafeState<T extends GameState>(state: T): T {
  // 结构化克隆 / JSON 序列化时 Map 会丢失；无需额外处理，迁移会重建。
  return state;
}

/** helper 供 UI 判断是否写实功能开启 */
export function featureEnabled(state: GameState, key: keyof RealismFeatureSwitches): boolean {
  return state.realism?.features?.[key] !== false;
}
