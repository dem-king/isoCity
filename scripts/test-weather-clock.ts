import assert from 'node:assert/strict';
import { START_YEAR } from '@/games/isocity/config/realism';
import { computeClock, weatherForHour } from '@/games/isocity/realism/clock';
import type { Season, Weather, WorldClock } from '@/games/isocity/types/realism';

const neighbors: Record<Weather, Weather[]> = {
  clear: ['cloudy', 'heatwave'],
  cloudy: ['clear', 'rain', 'snow'],
  rain: ['cloudy', 'storm'],
  storm: ['rain'],
  snow: ['cloudy'],
  heatwave: ['clear'],
};

// 与原来的各季节概率对照，避免天气连续化后造成持续降雪或暴雨过少。
const expected: Record<Season, Record<Weather, number>> = {
  spring: { clear: 42, cloudy: 26, rain: 24, storm: 6, snow: 2, heatwave: 0 },
  summer: { clear: 48, cloudy: 14, rain: 14, storm: 10, snow: 0, heatwave: 14 },
  autumn: { clear: 40, cloudy: 28, rain: 24, storm: 8, snow: 0, heatwave: 0 },
  winter: { clear: 28, cloudy: 28, rain: 10, storm: 4, snow: 30, heatwave: 0 },
};
const counts: Record<Season, Partial<Record<Weather, number>>> = {
  spring: {}, summer: {}, autumn: {}, winter: {},
};
const years = 20;
const days = years * 360;
const strengthening = new Set<Weather>();
const weakening = new Set<Weather>();
let changes = 0;
let previous: WorldClock | undefined;

for (let i = 0; i < days; i++) {
  const year = START_YEAR + Math.floor(i / 360);
  const month = Math.floor(i / 30) % 12 + 1;
  const day = i % 30 + 1;
  for (let hour = 0; hour < 24; hour++) {
    const tick = (i * 24 + hour) * 4;
    const current = computeClock(year, month, day, tick, previous?.weather);
    const { weather, weatherIntensity, season } = current;
    const row = counts[season];
    row[weather] = (row[weather] ?? 0) + 1;
    assert.ok(weatherIntensity >= 0 && weatherIntensity <= 1);
    if (weather === 'clear') assert.equal(weatherIntensity, 0);
    if (weather === 'storm') assert.ok(weatherIntensity >= 0.78);
    if (previous && weather !== previous.weather) {
      changes++;
      assert.ok(neighbors[previous.weather].includes(weather),
        `${year}-${month}-${day} ${hour} 点天气突变 ${previous.weather} → ${weather}`);
    } else if (previous) {
      const change = weatherIntensity - previous.weatherIntensity;
      assert.ok(Math.abs(change) < 0.45, '同一场天气强度不应突然跳变');
      if (change > 0) strengthening.add(weather);
      if (change < 0) weakening.add(weather);
    }

    // 跳时、读档和联机同步不一定携带上一小时的天气，小时内仍须得到一致结果。
    const restored = computeClock(year, month, day, hour * 4 + 3);
    assert.equal(restored.weather, weather);
    assert.equal(restored.weatherIntensity, weatherIntensity);
    previous = current;
  }
}

for (const season of Object.keys(expected) as Season[]) {
  for (const weather of Object.keys(neighbors) as Weather[]) {
    const target = expected[season][weather];
    const share = (counts[season][weather] ?? 0) / (years * 90 * 24) * 100;
    assert.ok(target === 0 ? share === 0 : Math.abs(share - target) < 3,
      `${season} ${weather} 占比 ${share.toFixed(2)}%，预期约 ${target}%`);
  }
}
assert.ok(changes / days > 2 && changes / days < 6, '天气应持续数小时并随时间推移变化');

for (const weather of ['rain', 'storm', 'snow'] as const) {
  assert.ok(strengthening.has(weather) && weakening.has(weather), `${weather} 应有渐强和渐弱`);
}
const initial = weatherForHour(START_YEAR, 1, 1, 12, 48);
for (const tick of [49, 50, 51]) {
  assert.deepEqual(weatherForHour(START_YEAR, 1, 1, 12, tick), initial);
}
console.log(`✓ ${years} 年逐小时检查通过，平均每天切换 ${(changes / days).toFixed(2)} 次天气`);
