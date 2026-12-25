/**
 * 统一时钟（ISOCITY_REALISM_PLAN.md §1.1）
 * 1 tick = 15 分钟；hour / minute / dayOfWeek / season / weather 全部由 tick + 日期派生。
 */

import {
  START_YEAR,
  TICKS_PER_DAY,
  TICK_MINUTES,
  seasonFromMonth,
} from '../config/realism';
import type { Season, Weather, WorldClock } from '../types/realism';

/** 确定性伪随机：同一天的同一小时在任意设备上得到相同天气 */
function hash32(a: number, b: number, c: number): number {
  let h = (a | 0) * 374761393 + (b | 0) * 668265263 + (c | 0) * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

export function dayIndexFromDate(year: number, month: number, day: number): number {
  return (year - START_YEAR) * 360 + (month - 1) * 30 + (day - 1);
}

/** 0 = 周一 … 6 = 周日（2026-01-01 为周四） */
export function dayOfWeekFromDate(year: number, month: number, day: number): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  const raw = (dayIndexFromDate(year, month, day) + 3) % 7;
  return (((raw % 7) + 7) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

export function isPublicHoliday(month: number, day: number): boolean {
  if (month === 1 && day === 1) return true;
  if (month === 5 && day >= 1 && day <= 3) return true;
  if (month === 10 && day >= 1 && day <= 7) return true;
  return false;
}

export function isWeekendOrHoliday(clock: Pick<WorldClock, 'dayOfWeek' | 'isHoliday'>): boolean {
  return clock.dayOfWeek === 5 || clock.dayOfWeek === 6 || clock.isHoliday;
}

const WEATHER_TABLE: Record<Season, Array<[Weather, number]>> = {
  spring: [
    ['clear', 0.42],
    ['cloudy', 0.26],
    ['rain', 0.24],
    ['storm', 0.06],
    ['snow', 0.02],
  ],
  summer: [
    ['clear', 0.48],
    ['cloudy', 0.14],
    ['rain', 0.14],
    ['storm', 0.1],
    ['heatwave', 0.14],
  ],
  autumn: [
    ['clear', 0.4],
    ['cloudy', 0.28],
    ['rain', 0.24],
    ['storm', 0.08],
  ],
  winter: [
    ['clear', 0.28],
    ['cloudy', 0.28],
    ['rain', 0.1],
    ['storm', 0.04],
    ['snow', 0.3],
  ],
};

function pickWeather(season: Season, u: number): Weather {
  const table = WEATHER_TABLE[season];
  let acc = 0;
  for (const [weather, p] of table) {
    acc += p;
    if (u < acc) return weather;
  }
  return table[table.length - 1][0];
}

const WEATHER_INTENSITY_BASE: Record<Weather, number> = {
  clear: 0,
  cloudy: 0.2,
  rain: 0.55,
  storm: 0.9,
  snow: 0.65,
  heatwave: 0.8,
};

/** 由日期+小时确定的天气状态（每次整点可能切换，小时内保持稳定） */
export function weatherForHour(
  year: number,
  month: number,
  day: number,
  hour: number,
  tick: number
): { weather: Weather; weatherIntensity: number } {
  const season = seasonFromMonth(month);
  const dateIdx = dayIndexFromDate(year, month, day);
  const u = hash32(dateIdx * 31 + 7, hour * 17 + 3, 911);
  const weather = pickWeather(season, u);
  const jitter = hash32(dateIdx + 101, hour + 53, 277) * 0.2 - 0.1;
  const intensity = Math.max(0, Math.min(1, WEATHER_INTENSITY_BASE[weather] + (weather === 'clear' ? 0 : jitter)));
  // tick 参与是为了让同一小时不同 tick 的调用保持确定性（结果不变）
  void tick;
  return { weather, weatherIntensity: Math.round(intensity * 100) / 100 };
}

export function computeClock(
  year: number,
  month: number,
  day: number,
  tick: number,
  _prevWeather?: Weather
): WorldClock {
  const safeTick = Math.max(0, Math.floor(tick));
  const inDay = ((safeTick % TICKS_PER_DAY) + TICKS_PER_DAY) % TICKS_PER_DAY;
  const hour = Math.floor(inDay / 4);
  const minute = ((inDay % 4) * 15) as 0 | 15 | 30 | 45;
  const dayOfWeek = dayOfWeekFromDate(year, month, day);
  const season = seasonFromMonth(month);
  const isHoliday = isPublicHoliday(month, day);
  const { weather, weatherIntensity } = weatherForHour(year, month, day, hour, safeTick);
  return {
    tick: safeTick,
    hour,
    minute,
    dayOfWeek,
    season,
    isHoliday,
    weather,
    weatherIntensity,
  };
}

/** 初始状态：第 1 天正午 12:00（tick 48） */
export function createInitialClock(): WorldClock {
  return computeClock(START_YEAR, 1, 1, 48);
}

/** 下一个整点对应的 tick（用于 L2 调度：每 4 tick = 1 小时） */
export function ticksToNextHour(tick: number): number {
  const rem = ((tick % 4) + 4) % 4;
  return rem === 0 ? 4 : 4 - rem;
}

export function formatClockTime(clock: Pick<WorldClock, 'hour' | 'minute'>): string {
  return `${String(clock.hour).padStart(2, '0')}:${String(clock.minute).padStart(2, '0')}`;
}

export const WEEKDAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export const SEASON_NAMES: Record<Season, string> = {
  spring: '春',
  summer: '夏',
  autumn: '秋',
  winter: '冬',
};

export const WEATHER_NAMES: Record<Weather, string> = {
  clear: '晴',
  cloudy: '多云',
  rain: '雨',
  storm: '暴雨',
  snow: '雪',
  heatwave: '热浪',
};

export const WEATHER_ICONS: Record<Weather, string> = {
  clear: '☀️',
  cloudy: '☁️',
  rain: '🌧️',
  storm: '⛈️',
  snow: '❄️',
  heatwave: '🔥',
};

/**
 * 把累计 tick 推进 delta，并同步跨过的自然日（用于「跳到次日清晨」快捷按钮）。
 * 返回新的 tick / year / month / day。
 */
export function advanceCalendarByTicks(
  year: number,
  month: number,
  day: number,
  tick: number,
  deltaTicks: number
): { year: number; month: number; day: number; tick: number } {
  const targetTick = Math.max(0, Math.floor(tick + deltaTicks));
  const daysPassed = Math.floor(targetTick / TICKS_PER_DAY) - Math.floor(tick / TICKS_PER_DAY);
  let y = year;
  let mo = month;
  let d = day;
  for (let i = 0; i < daysPassed; i++) {
    d++;
    if (d > 30) {
      d = 1;
      mo++;
      if (mo > 12) {
        mo = 1;
        y++;
      }
    }
  }
  return { year: y, month: mo, day: d, tick: targetTick };
}

export const MINUTES_PER_TICK = TICK_MINUTES;
