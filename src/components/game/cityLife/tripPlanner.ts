/**
 * 城市生活出行 · 出行决策（纯函数）
 *
 * 还原真实城市的出行链条：
 *   住宅里的居民（按人口加权） → 按作息/天气选出行目的（上班/上学/购物/休闲/去机场）
 *   → 按引力模型（容量^γ / 距离^δ）选目的地 → 按广义成本选方式（步行/自行车/汽车/公交/地铁/铁路/高铁）
 *
 * 只做决策，不碰画布；随机数可注入，便于测试。
 */

import type { Weather } from '@/games/isocity/types/realism';
import type { JourneyMode, JourneyPurpose } from '../types';
import {
  nearestBusStop,
  nearestStation,
  type CityBusStop,
  type CityIndex,
  type CitySite,
  type StationKind,
} from './cityIndex';
import { isEnterableBuilding } from '../gridFinders';

export interface ModeChoice {
  mode: JourneyMode;
  /** 公交：线路、上车站与下车站（同一线路） */
  lineId?: number;
  boardStop?: CityBusStop;
  alightStop?: CityBusStop;
  /** 轨道/机场枢纽：出发站与到达站 */
  boardStation?: CitySite;
  alightStation?: CitySite;
}

export interface PlannedTrip {
  origin: CitySite;
  dest: CitySite;
  purpose: JourneyPurpose;
  mode: JourneyMode;
  choice: ModeChoice;
}

export interface TripContext {
  hour: number;
  weekend: boolean;
  weather: Weather;
  isMobile?: boolean;
}

const INDOOR_LEISURE = new Set([
  'museum', 'community_center', 'mountain_lodge', 'greenhouse_garden', 'amphitheater', 'city_hall', 'library',
]);

/** 各方式接驳半径与广义成本参数（单位：分钟当量） */
const MODE_PARAMS = {
  walk: { maxTiles: 24, rate: 0.95, alpha: 0.35 },
  bike: { maxTiles: 46, rate: 0.6, overhead: 1.2, alpha: 0 },
  car: { rate: 0.48, parking: 2.6, alpha: 0 },
  bus: { rate: 0.4, wait: 3, transfer: 0.5, access: 6, accessRate: 0.35, alpha: 2.0 },
  metro: { rate: 0.28, wait: 3, transfer: 0.5, access: 5, accessRate: 0.35, alpha: 2.8 },
  rail: { rate: 0.32, wait: 4, transfer: 0.5, access: 7, accessRate: 0.35, alpha: 2.8 },
  high_speed: { rate: 0.2, wait: 5, transfer: 0.5, access: 9, accessRate: 0.35, alpha: 2.8 },
} as const;

function isWet(weather: Weather): boolean {
  return weather === 'rain' || weather === 'storm' || weather === 'snow';
}

/**
 * 出行强度作息曲线（0 深夜 ~ 1 高峰）：工作日双峰（早通勤、晚高峰），周末白天平缓高原。
 */
export function departureActivity(hour: number, weekend: boolean): number {
  const h = ((hour % 24) + 24) % 24;
  if (weekend) {
    if (h < 6) return 0.1;
    if (h < 8) return 0.3;
    if (h < 21) return 0.8;
    if (h < 23) return 0.45;
    return 0.2;
  }
  if (h < 5) return 0.08;
  if (h < 6.5) return 0.22;
  if (h < 7) return 0.55;
  if (h < 9.5) return 1.0;
  if (h < 11) return 0.72;
  if (h < 16) return 0.62;
  if (h < 19.5) return 0.95;
  if (h < 21.5) return 0.55;
  if (h < 23) return 0.32;
  return 0.14;
}

/** 天气对出行强度的整体抑制 */
export function tripWeatherFactor(weather: Weather): number {
  switch (weather) {
    case 'clear': return 1;
    case 'cloudy': return 0.96;
    case 'rain': return 0.82;
    case 'storm': return 0.55;
    case 'snow': return 0.68;
    case 'heatwave': return 0.78;
    default: return 1;
  }
}

interface PurposeWeights {
  work: number;
  school: number;
  shop: number;
  leisure: number;
  travel: number;
}

/** 按小时与工作日/周末给出出行目的权重（未归一化） */
export function purposeWeights(hour: number, weekend: boolean, weather: Weather): PurposeWeights {
  const h = ((hour % 24) + 24) % 24;
  let w: PurposeWeights;
  if (weekend) {
    if (h >= 8 && h < 21) w = { work: 0.09, school: 0.03, shop: 0.38, leisure: 0.42, travel: 0.08 };
    else if (h >= 6 && h < 8) w = { work: 0.06, school: 0.02, shop: 0.22, leisure: 0.62, travel: 0.08 };
    else if (h >= 21) w = { work: 0.12, school: 0.01, shop: 0.34, leisure: 0.5, travel: 0.03 };
    else w = { work: 0.3, school: 0, shop: 0.3, leisure: 0.32, travel: 0.08 };
  } else if (h >= 5 && h < 9.5) {
    w = { work: 0.56, school: 0.22, shop: 0.08, leisure: 0.06, travel: 0.08 };
  } else if (h >= 9.5 && h < 12) {
    w = { work: 0.14, school: 0.08, shop: 0.32, leisure: 0.36, travel: 0.1 };
  } else if (h >= 12 && h < 16.5) {
    w = { work: 0.2, school: 0.08, shop: 0.32, leisure: 0.28, travel: 0.12 };
  } else if (h >= 16.5 && h < 20) {
    w = { work: 0.2, school: 0.05, shop: 0.32, leisure: 0.35, travel: 0.08 };
  } else if (h >= 20 && h < 23) {
    w = { work: 0.18, school: 0.01, shop: 0.3, leisure: 0.46, travel: 0.05 };
  } else {
    w = { work: 0.5, school: 0, shop: 0.28, leisure: 0.12, travel: 0.1 };
  }
  // 雨雪/暴雨天户外休闲锐减，热浪天略减
  if (weather === 'storm') w.leisure *= 0.1;
  else if (isWet(weather)) w.leisure *= 0.35;
  else if (weather === 'heatwave') w.leisure *= 0.7;
  return w;
}

/** 选出行目的；缺少对应目的地（如城市没有学校/机场）时重新归一化 */
export function pickPurpose(index: CityIndex, ctx: TripContext, rng: () => number): JourneyPurpose | null {
  const w = purposeWeights(ctx.hour, ctx.weekend, ctx.weather);
  const pools: Array<[JourneyPurpose, number, boolean]> = [
    ['work', w.work, index.jobs.length > 0],
    ['school', w.school, index.schools.length > 0],
    ['shop', w.shop, index.shops.length > 0],
    ['leisure', w.leisure, index.leisure.length > 0],
    ['travel', w.travel, index.airports.length > 0],
  ];
  let total = 0;
  for (const [, weight, ok] of pools) if (ok) total += weight;
  if (total <= 0) return null;
  let r = rng() * total;
  for (const [purpose, weight, ok] of pools) {
    if (!ok) continue;
    r -= weight;
    if (r <= 0) return purpose;
  }
  for (let i = pools.length - 1; i >= 0; i--) {
    if (pools[i][2]) return pools[i][0];
  }
  return null;
}

const PURPOSE_MAX_DIST: Record<JourneyPurpose, number> = {
  work: 72,
  school: 40,
  shop: 44,
  leisure: 36,
  travel: 90,
  tour: 60,
  home: 90,
};

/** 目的地候选池（按目的与天气过滤） */
export function destinationPool(index: CityIndex, purpose: JourneyPurpose, weather: Weather): CitySite[] {
  switch (purpose) {
    case 'work':
      // 只去可进楼的岗位（工厂/写字楼/商场/医院/学校等）；露天设施没有行人进楼的落点
      return index.jobs.filter((s) => isEnterableBuilding(s.type));
    case 'school':
      return index.schools;
    case 'shop':
      return index.shops;
    case 'leisure': {
      const pool = index.leisure;
      if (isWet(weather)) {
        const indoor = pool.filter((s) => INDOOR_LEISURE.has(s.type));
        return indoor.length > 0 ? indoor : [];
      }
      return pool;
    }
    case 'travel':
      return index.airports.filter((s) => s.door || s.curb);
    case 'tour': {
      const pool = [...index.shops, ...index.leisure];
      return isWet(weather) ? pool.filter((s) => INDOOR_LEISURE.has(s.type) || index.shops.includes(s)) : pool;
    }
    default:
      return [];
  }
}

/**
 * 引力模型选目的地：权重 ∝ 容量^γ / (距离 + 3)^δ，超出目的最大距离的候选不参与。
 */
export function pickDestination(
  index: CityIndex,
  purpose: JourneyPurpose,
  origin: CitySite,
  ctx: TripContext,
  rng: () => number
): CitySite | null {
  const pool = destinationPool(index, purpose, ctx.weather);
  if (pool.length === 0) return null;
  const maxDist = PURPOSE_MAX_DIST[purpose] ?? 60;
  const weights = new Array<number>(pool.length);
  let total = 0;
  for (let i = 0; i < pool.length; i++) {
    const site = pool[i];
    if (site.x === origin.x && site.y === origin.y) {
      weights[i] = 0;
      continue;
    }
    if (!site.door && !site.curb) {
      weights[i] = 0;
      continue;
    }
    const dist = Math.abs(site.x - origin.x) + Math.abs(site.y - origin.y);
    if (dist > maxDist) {
      weights[i] = 0;
      continue;
    }
    const cap = Math.max(1, purpose === 'travel' ? 4 : site.capacity);
    const w = Math.pow(cap, 0.8) / Math.pow(dist + 3, 1.6);
    weights[i] = w;
    total += w;
  }
  if (total <= 0) return null;
  let r = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0 && weights[i] > 0) return pool[i];
  }
  for (let i = pool.length - 1; i >= 0; i--) {
    if (weights[i] > 0) return pool[i];
  }
  return null;
}

/** 站点制式 → 对应索引内的站点列表与接驳半径 */
function stationListFor(index: CityIndex, kind: StationKind): CitySite[] {
  switch (kind) {
    case 'metro': return index.metroStations;
    case 'rail': return index.railStations;
    case 'high_speed': return index.highSpeedStations;
    default: return index.airports;
  }
}

function accessTiles(site: CitySite): { x: number; y: number } | null {
  if (site.door) return site.door;
  if (site.curb) return site.curb;
  return null;
}

export interface ModeChoiceOptions {
  /** 出行家庭是否有车（无车家庭只能步行/骑行/公交） */
  carAvailable: boolean;
  isMobile?: boolean;
  /** 注入随机噪声（默认 Math.random） */
  rng?: () => number;
}

/**
 * 方式选择：对每种「可用的」方式计算广义成本（时间 + 候车/换乘 + 接驳步行 + 停车），
 * 取效用最高者（效用 = -成本 + 方式偏好常数 + 小噪声）。
 * 不可用的方式（没有车、没有接驳的公交线路/车站、超出步行/骑行距离）直接不参与。
 */
export function chooseMode(
  index: CityIndex,
  origin: CitySite,
  dest: CitySite,
  purpose: JourneyPurpose,
  ctx: TripContext,
  opts: ModeChoiceOptions
): ModeChoice | null {
  const rng = opts.rng ?? Math.random;
  const originAcc = accessTiles(origin);
  const destAcc = accessTiles(dest);
  if (!originAcc || !destAcc) return null;
  const dist = Math.abs(dest.x - origin.x) + Math.abs(dest.y - origin.y);
  const weather = ctx.weather;

  // 天气对步行/骑行/开车的成本惩罚（雨雪天骑车的人大批转向公交地铁）
  const walkW = weather === 'storm' ? 1.8 : weather === 'snow' ? 1.5 : weather === 'rain' ? 1.35 : weather === 'heatwave' ? 1.15 : 1;
  const bikeW = weather === 'storm' ? 2.6 : weather === 'snow' ? 2.0 : weather === 'rain' ? 1.6 : weather === 'heatwave' ? 1.2 : 1;
  const carW = weather === 'storm' ? 1.2 : weather === 'snow' ? 1.2 : weather === 'rain' ? 1.08 : 1;

  interface Option { choice: ModeChoice; utility: number }
  const options: Option[] = [];
  const push = (choice: ModeChoice, cost: number, alpha: number) => {
    options.push({ choice, utility: -cost + alpha + rng() * 1.2 });
  };

  // 步行
  if (dist <= MODE_PARAMS.walk.maxTiles && origin.door && dest.door) {
    push({ mode: 'walk' }, dist * MODE_PARAMS.walk.rate * walkW, MODE_PARAMS.walk.alpha);
  }
  // 自行车 / 电动车
  if (dist > 0 && dist <= MODE_PARAMS.bike.maxTiles && origin.bikeCurb && dest.bikeCurb) {
    const cost = (dist * MODE_PARAMS.bike.rate + MODE_PARAMS.bike.overhead) * bikeW;
    push({ mode: 'bike' }, cost, MODE_PARAMS.bike.alpha);
  }
  // 自驾：需要家里有车、两头都能接机动车道
  if (opts.carAvailable && origin.curb && dest.curb) {
    push({ mode: 'car' }, dist * MODE_PARAMS.car.rate * carW + MODE_PARAMS.car.parking, MODE_PARAMS.car.alpha);
  }
  // 公交：起终点附近要有「同一条线路」的站牌
  if (origin.door && dest.door && index.busStops.length > 0) {
    const board = nearestBusStop(index.busStops, origin.door, MODE_PARAMS.bus.access);
    const alight = nearestBusStop(index.busStops, dest.door, MODE_PARAMS.bus.access);
    if (board && alight) {
      // 同站上下车没意义；要求存在一条同时服务两站的线路
      const shared = board.lineIds.find((id) => alight.lineIds.includes(id));
      if (shared !== undefined && !(board.roadX === alight.roadX && board.roadY === alight.roadY)) {
        const accessWalk = (Math.abs(board.roadX - origin.door.x) + Math.abs(board.roadY - origin.door.y) +
          Math.abs(alight.roadX - dest.door.x) + Math.abs(alight.roadY - dest.door.y)) * MODE_PARAMS.bus.accessRate;
        const cost = dist * MODE_PARAMS.bus.rate + MODE_PARAMS.bus.wait + MODE_PARAMS.bus.transfer + accessWalk;
        push({ mode: 'bus', lineId: shared, boardStop: board, alightStop: alight }, cost, MODE_PARAMS.bus.alpha);
      }
    }
  }
  // 地铁 / 铁路 / 高铁：起终点附近都有同制式车站（且不是同一站）
  const railKinds: Array<{ kind: 'metro' | 'rail' | 'high_speed'; mode: JourneyMode }> = [
    { kind: 'metro', mode: 'metro' },
    { kind: 'rail', mode: 'rail' },
    { kind: 'high_speed', mode: 'high_speed' },
  ];
  for (const { kind, mode } of railKinds) {
    const params = MODE_PARAMS[kind];
    const stations = stationListFor(index, kind);
    if (stations.length === 0) continue;
    const board = nearestStation(stations, originAcc, params.access);
    const alight = nearestStation(stations, destAcc, params.access);
    if (!board || !alight || !board.door || !alight.door) continue;
    if (board.x === alight.x && board.y === alight.y) continue;
    const accessWalk = (Math.abs(board.door.x - originAcc.x) + Math.abs(board.door.y - originAcc.y) +
      Math.abs(alight.door.x - destAcc.x) + Math.abs(alight.door.y - destAcc.y)) * params.accessRate;
    const cost = dist * params.rate + params.wait + params.transfer + accessWalk;
    push({ mode, boardStation: board, alightStation: alight }, cost, params.alpha);
  }

  if (options.length === 0) return null;
  // 极短距离（隔壁/街对面）直接步行，不开车不坐车
  if (dist <= 2) {
    const walk = options.find((o) => o.choice.mode === 'walk');
    if (walk) return walk.choice;
  }
  let best = options[0];
  for (let i = 1; i < options.length; i++) {
    if (options[i].utility > best.utility) best = options[i];
  }
  // 雨雪天长途步行/骑行兜底：若只有步行可选且明显超出身强力壮范围，仍允许（现实里也得走）
  return best.choice;
}

/** 住宅类型对应的家庭拥车率（决定该户能否自驾） */
export function homeCarShare(home: CitySite): number {
  switch (home.type) {
    case 'house_small': return 0.8;
    case 'house_medium': return 0.85;
    case 'mansion': return 0.95;
    case 'apartment_low': return 0.55;
    case 'apartment_high': return 0.4;
    default: return 0.55;
  }
}

export interface PlanTripInput {
  origin: CitySite;
  /** 已选好的目的地（返程/机场进城时直接指定） */
  dest?: CitySite;
  /** 已选好的目的（缺省按作息抽取） */
  purpose?: JourneyPurpose;
  /** 本次出行所属家庭（决定拥车率；缺省用 origin） */
  homeSite?: CitySite;
  /** 由调用方决定的拥车状态（同一户同一天内保持一致） */
  carAvailable?: boolean;
  ctx: TripContext;
  rng?: () => number;
}

/** 完整规划一次出行：目的 → 目的地 → 方式 */
export function planTrip(index: CityIndex, input: PlanTripInput): PlannedTrip | null {
  const rng = input.rng ?? Math.random;
  const { origin, ctx } = input;
  const purpose = input.purpose ?? pickPurpose(index, ctx, rng);
  if (!purpose) return null;
  const dest = input.dest ?? pickDestination(index, purpose, origin, ctx, rng);
  if (!dest) return null;
  const home = input.homeSite ?? origin;
  const carAvailable = input.carAvailable ?? (rng() < homeCarShare(home));
  const choice = chooseMode(index, origin, dest, purpose, ctx, {
    carAvailable,
    isMobile: ctx.isMobile,
    rng,
  });
  if (!choice) return null;
  return { origin, dest, purpose, mode: choice.mode, choice };
}
