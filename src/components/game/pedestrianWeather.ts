/**
 * 行人 / 骑行者对天气的行为与装备规则（纯函数，不依赖渲染）
 *
 * 天气在数据层已经影响车速、出行量、事故率与幸福度；本模块把同一份天气
 * 接到「人」身上：下雨打伞/穿雨衣、下雪戴冬帽围巾、热浪打遮阳伞/扇风，
 * 以及雨雪天赶路、户外活动停摆、海滩关闭、半路折返等真实反应。
 *
 * 所有「随机」都从行人 id 与天气确定性派生：同一行人同一装备不会逐帧闪烁，
 * 不同行人之间又能自然错开。
 */

import type { Weather } from '@/games/isocity/types/realism';
import type { PedestrianActivity, PedestrianDestType } from './types';

export type PedestrianWeatherGear =
  | 'none'
  | 'umbrella'   // 雨伞（雨 / 暴雨）
  | 'raincoat'   // 连帽雨衣（雨 / 暴雨）
  | 'winter_hat' // 毛线帽 + 围巾（雪）
  | 'parasol'    // 遮阳伞（热浪）
  | 'fan';       // 手摇扇（热浪）

/** 稳定伪随机：同一 seed + salt 永远得到同一个 0..1 值 */
export function hash01(seed: number, salt: number): number {
  let h = (Math.imul(Math.abs(Math.round(seed)) + 1, 2654435761) ^ Math.imul(salt + 17, 40503)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 3266489917) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 雨 / 暴雨 / 雪：地面湿滑、需要打伞或缩着走的天气 */
export function isWetWeather(weather: Weather): boolean {
  return weather === 'rain' || weather === 'storm' || weather === 'snow';
}

/** 需要「非必要不出门」的天气：雨、暴雨、雪、热浪 */
export function isAdverseWeather(weather: Weather): boolean {
  return isWetWeather(weather) || weather === 'heatwave';
}

/**
 * 按天气给行人分配装备：
 * - 雨：约六成打伞、两成穿雨衣，其余没带伞只能赶路
 * - 暴雨：伞容易被吹翻，更多人改穿雨衣
 * - 雪：约七成戴毛线帽围巾
 * - 热浪：三成打遮阳伞、两成多摇扇子
 */
export function weatherGearFor(id: number, weather: Weather): PedestrianWeatherGear {
  const u = hash01(id, 31);
  switch (weather) {
    case 'rain':
      return u < 0.62 ? 'umbrella' : u < 0.82 ? 'raincoat' : 'none';
    case 'storm':
      return u < 0.36 ? 'umbrella' : u < 0.8 ? 'raincoat' : 'none';
    case 'snow':
      return u < 0.74 ? 'winter_hat' : 'none';
    case 'heatwave':
      return u < 0.3 ? 'parasol' : u < 0.56 ? 'fan' : 'none';
    default:
      return 'none';
  }
}

/** 赶路系数：雨雪天加快脚步，热浪天放慢 */
export function pedestrianWeatherSpeedFactor(weather: Weather): number {
  switch (weather) {
    case 'rain':
      return 1.14;
    case 'storm':
      return 1.24;
    case 'snow':
      return 1.08;
    case 'heatwave':
      return 0.86;
    default:
      return 1;
  }
}

/** 海滩 / 泳池是否开放：雨雪暴雨关闭，热浪照常（反而更热闹） */
export function beachAllowedInWeather(weather: Weather): boolean {
  return weather === 'clear' || weather === 'cloudy' || weather === 'heatwave';
}

/** 露天活动：天气不好时应当停摆或中断 */
const OUTDOOR_ACTIVITIES: ReadonlySet<PedestrianActivity> = new Set<PedestrianActivity>([
  'playing_basketball',
  'playing_tennis',
  'playing_soccer',
  'playing_baseball',
  'swimming',
  'beach_swimming',
  'lying_on_mat',
  'skateboarding',
  'sitting_bench',
  'picnicking',
  'walking_dog',
  'jogging',
  'playground',
  'watching_game',
]);

/** 热浪天仍有人做的户外活动：泡水、沙滩 */
const HEATWAVE_OUTDOOR_ACTIVITIES: ReadonlySet<PedestrianActivity> = new Set<PedestrianActivity>([
  'swimming',
  'beach_swimming',
  'lying_on_mat',
]);

/** 下雪天仍有人做的户外活动：遛狗（其余户外活动全部停摆） */
const SNOW_OUTDOOR_ACTIVITIES: ReadonlySet<PedestrianActivity> = new Set<PedestrianActivity>([
  'walking_dog',
]);

export function isOutdoorActivity(activity: PedestrianActivity): boolean {
  return OUTDOOR_ACTIVITIES.has(activity);
}

/** 当前天气下这项活动是否还能进行（室内活动 / 通勤 / 购物不受影响） */
export function activityAllowedInWeather(activity: PedestrianActivity, weather: Weather): boolean {
  if (!isOutdoorActivity(activity)) return true;
  switch (weather) {
    case 'rain':
    case 'storm':
      return false;
    case 'snow':
      return SNOW_OUTDOOR_ACTIVITIES.has(activity);
    case 'heatwave':
      return HEATWAVE_OUTDOOR_ACTIVITIES.has(activity);
    default:
      return true;
  }
}

/** 从候选活动里按天气挑一个；一个都不合适时返回 null（表示今天不开张） */
export function pickWeatherSuitableActivity(
  activities: readonly PedestrianActivity[] | undefined,
  weather: Weather
): PedestrianActivity | null {
  if (!activities || activities.length === 0) return null;
  const allowed = activities.filter((a) => activityAllowedInWeather(a, weather));
  if (allowed.length === 0) return null;
  return allowed[Math.floor(Math.random() * allowed.length)];
}

/**
 * 行人正在前往的户外目的地，是否应该因天气半路折返。
 * destinationAllowsShelter：目的地本身能进楼避雨（如博物馆、社区中心），
 * 这类地方雨天照常去，到门口再决定进馆。
 */
export function shouldAbandonOutdoorTrip(
  destType: PedestrianDestType,
  weather: Weather,
  destinationAllowsShelter: boolean
): boolean {
  if (destinationAllowsShelter) return false;
  if (destType === 'beach') return !beachAllowedInWeather(weather);
  if (destType === 'park') {
    // 雨雪天公园露天设施全部关闭；热浪天公园里还有泳池/沙滩，到地方再按活动筛选
    return weather === 'rain' || weather === 'storm' || weather === 'snow';
  }
  return false;
}
