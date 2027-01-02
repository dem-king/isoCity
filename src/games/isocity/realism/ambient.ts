/**
 * 环境活跃度曲线（IsoCity 拟真）
 *
 * 画面演示层（canvas 车辆/行人）的出生数量与运行节律不再恒定：
 * 按统一时钟的作息规律调制，使凌晨车流稀少、早晚高峰拥挤、
 * 雨雪/酷暑天气行人显著减少。
 *
 * 与数据层 departureProbability 曲线同源但更平滑，
 * 避免画面实体数量出现锯齿突变（车辆/行人有 45~75 秒自然寿命，
 * 出生率下降后存量平滑衰减，无需强制清除）。
 */

import type { Weather } from '../types/realism';
import { roadTileKey } from './roadGraph';

/** 时段活跃度：0（深夜空城）~ 1（高峰满负荷） */
function hourActivity(hour: number, weekend: boolean): number {
  const h = ((hour % 24) + 24) % 24;
  if (weekend) {
    // 周末：夜间谷底，9-21 点平缓高原，无通勤双峰
    if (h < 6) return 0.12;
    if (h < 8) return 0.3;
    if (h < 21) return 0.75;
    if (h < 23) return 0.4;
    return 0.18;
  }
  // 工作日：双峰通勤 + 白天平台
  if (h < 5) return 0.1;
  if (h < 6.5) return 0.22;
  if (h < 7) return 0.5;
  if (h < 9.5) return 1.0; // 早高峰
  if (h < 11) return 0.72;
  if (h < 16) return 0.62;
  if (h < 19.5) return 0.9; // 晚高峰
  if (h < 21.5) return 0.5;
  if (h < 23) return 0.3;
  return 0.14;
}

/** 车辆活跃度（含天气修正）：车辆有车壳遮风挡雨，雨雪影响相对温和 */
const VEHICLE_WEATHER_FACTOR: Record<Weather, number> = {
  clear: 1,
  cloudy: 0.98,
  rain: 0.9,
  storm: 0.72,
  snow: 0.78,
  heatwave: 0.9,
};

/** 行人活跃度（含天气修正）：行人对暴雨/大雪/酷暑远比车辆敏感 */
const PEDESTRIAN_WEATHER_FACTOR: Record<Weather, number> = {
  clear: 1,
  cloudy: 0.95,
  rain: 0.45,
  storm: 0.15,
  snow: 0.5,
  heatwave: 0.4,
};

/** 骑行者活跃度（含天气修正）：比步行抗雨雪，但暴雨/大雪天也基本收车 */
const CYCLIST_WEATHER_FACTOR: Record<Weather, number> = {
  clear: 1,
  cloudy: 0.97,
  rain: 0.5,
  storm: 0.2,
  snow: 0.35,
  heatwave: 0.65,
};

/** 骑行者赶路系数：雨雪天路滑骑得慢，热浪天略慢 */
const CYCLIST_WEATHER_SPEED: Record<Weather, number> = {
  clear: 1,
  cloudy: 1,
  rain: 0.88,
  storm: 0.74,
  snow: 0.68,
  heatwave: 0.9,
};

/** 画面车辆数量调制系数（0~1） */
export function ambientVehicleFactor(hour: number, weekend: boolean, weather: Weather): number {
  return hourActivity(hour, weekend) * VEHICLE_WEATHER_FACTOR[weather];
}

/** 画面行人数量调制系数（0~1） */
export function ambientPedestrianFactor(hour: number, weekend: boolean, weather: Weather): number {
  return hourActivity(hour, weekend) * PEDESTRIAN_WEATHER_FACTOR[weather];
}

/** 画面非机动车数量调制系数（0~1） */
export function ambientCyclistFactor(weather: Weather): number {
  return CYCLIST_WEATHER_FACTOR[weather];
}

/** 骑行者速度的天气系数 */
export function cyclistWeatherSpeedFactor(weather: Weather): number {
  return CYCLIST_WEATHER_SPEED[weather];
}

/**
 * 路段拥堵系数：roadStates.speed / freeSpeed，夹逼到 [minRatio, 1]。
 * 数据层 BPR 公式算出的实际速度越低，画面车辆推进越慢；
 * 无路况数据（交通层关闭/初始 tick）时返回 1。
 */
export function segmentSpeedRatio(
  roadStates: Record<string, { speed: number; freeSpeed: number }> | null | undefined,
  x: number,
  y: number,
  minRatio = 0.3,
  level = 0
): number {
  if (!roadStates) return 1;
  const st = roadStates[roadTileKey(x, y, level)];
  if (!st || !(st.freeSpeed > 0) || !(st.speed > 0)) return 1;
  return Math.max(minRatio, Math.min(1, st.speed / st.freeSpeed));
}
