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
  Trip,
  WorldClock,
  YearbookEntry,
} from '../types/realism';
import { INFINITE_MONEY } from '@/lib/money';
import {
  DEFAULT_REALISM_FEATURES,
  DEFAULT_REALISM_SETTINGS,
  GAME_VERSION,
  TICKS_PER_DAY,
} from '../config/realism';
import { computeClock, createInitialClock } from './clock';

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
    lastMonthPopulation: 0,
    monthInMigration: 0,
    monthOutMigration: 0,
  };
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
    if (destType !== 'job' && destType !== 'shop' && destType !== 'school' && destType !== 'park' && destType !== 'home') continue;
    let path: Array<{ x: number; y: number }> | undefined;
    if (Array.isArray(item.path)) {
      path = [];
      for (const p of item.path) {
        if (isObject(p)) path.push({ x: Number(p.x) || 0, y: Number(p.y) || 0 });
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

  const defaultMetrics = createDefaultMetrics();
  if (isObject(parsed.realismMetrics)) {
    parsed.realismMetrics = { ...defaultMetrics, ...(parsed.realismMetrics as Partial<RealismMetrics>) };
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
