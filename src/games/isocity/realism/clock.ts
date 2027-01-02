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

// 每段的宽度是季节占比。把多云分布在晴天与雨、雪之间，暴雨只和雨相邻。
// 段内强度随天气推进而变化，春雪较轻，冬雪可从零星发展到大雪。
type WeatherBand = [weather: Weather, upper: number, startIntensity: number, endIntensity: number];
const WEATHER_BANDS: Record<Season, WeatherBand[]> = {
  spring: [
    ['snow',   0.02, 0.45, 0.32],
    ['cloudy', 0.15, 0.32, 0.08],
    ['clear',  0.57, 0,    0],
    ['cloudy', 0.70, 0.08, 0.32],
    ['rain',   0.94, 0.32, 0.78],
    ['storm',  1,    0.78, 1],
  ],
  summer: [
    ['heatwave', 0.14, 1,    0.55],
    ['clear',    0.62, 0,    0],
    ['cloudy',   0.76, 0.08, 0.32],
    ['rain',     0.90, 0.32, 0.78],
    ['storm',    1,    0.78, 1],
  ],
  autumn: [
    ['clear',  0.40, 0,    0],
    ['cloudy', 0.68, 0.08, 0.32],
    ['rain',   0.92, 0.32, 0.78],
    ['storm',  1,    0.78, 1],
  ],
  winter: [
    ['snow',   0.30, 0.96, 0.32],
    ['cloudy', 0.44, 0.32, 0.08],
    ['clear',  0.72, 0,    0],
    ['cloudy', 0.86, 0.08, 0.32],
    ['rain',   0.96, 0.32, 0.78],
    ['storm',  1,    0.78, 1],
  ],
};

// 每小时最多移动 1/11，小于最窄的过渡带（冬季普通雨占 0.10）。
const FRONT_HOURS = 11;

function frontPhase(index: number): number {
  let h = Math.imul(index, 374761393) + Math.imul(911, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function weatherPosition(absoluteHour: number): number {
  const time = absoluteHour / FRONT_HOURS;
  const index = Math.floor(time);
  const a = frontPhase(index);
  const delta = frontPhase(index + 1) - a;
  // 沿圆周短弧插值，再折回 [0, 1]。跨午夜连续，插值中段也保持均匀分布。
  const phase = a + (delta - Math.round(delta)) * (time - index);
  return 2 * Math.abs(phase - Math.round(phase));
}

export function weatherForHour(
  year: number,
  month: number,
  day: number,
  hour: number,
  _tick: number
): { weather: Weather; weatherIntensity: number } {
  const season = seasonFromMonth(month);
  const position = weatherPosition(dayIndexFromDate(year, month, day) * 24 + hour);
  // 季节表在换季时切换，边界几小时渐收至四季共有的晴/云区，避免春雪直接切成热浪。
  const seasonHour = ((month % 3) * 30 + day - 1) * 24 + hour;
  const margin = Math.min(seasonHour, 90 * 24 - 1 - seasonHour) / FRONT_HOURS;
  const value = Math.max(0.44 - margin, Math.min(0.67 + margin, position));
  let lower = 0;
  for (const [weather, upper, from, to] of WEATHER_BANDS[season]) {
    if (value <= upper) {
      const intensity = from + (to - from) * (value - lower) / (upper - lower);
      return { weather, weatherIntensity: Math.round(intensity * 100) / 100 };
    }
    lower = upper;
  }
  return { weather: 'clear', weatherIntensity: 0 };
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
