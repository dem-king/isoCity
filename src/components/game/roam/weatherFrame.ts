import { resolveRealismConfig } from '@/games/isocity/config/realism';
import type { Weather, WorldClock } from '@/games/isocity/types/realism';

export type WeatherInput = Pick<WorldClock, 'weather' | 'weatherIntensity'> & {
  season?: WorldClock['season'];
  preview?: boolean;
};

const previewIntensity = resolveRealismConfig().weatherIntensity;

// A preview belongs to this lens only. Never write into a simulation clock.
export function weatherForView(clock: WorldClock, enabled: boolean, realtime: boolean, preview: Weather | 'auto'): WeatherInput | undefined {
  if (!enabled) return;
  if (preview === 'auto') return realtime ? clock : undefined;
  return { weather: preview, weatherIntensity: previewIntensity[preview], preview: true };
}

export type WeatherFrame = {
  rain: number; storm: number; snow: number; cloudy: number; heat: number;
  wetness: number; cover: number;
  time: number; night: number; windX: number; windZ: number;
  petals: number; leaves: number;
};

// Shared by sky, land and precipitation. The simulation changes in whole hours,
// but the air responds in seconds and surfaces retain water or snow for longer.
export function createWeatherFrame() {
  const frame: WeatherFrame = {
    rain: 0, storm: 0, snow: 0, cloudy: 0, heat: 0, wetness: 0, cover: 0,
    night: 0, time: 0, windX: 0, windZ: 0, petals: 0, leaves: 0,
  };
  let previous: WeatherInput | undefined;
  function update(input: WeatherInput | undefined, night: number, dt: number, reduced: boolean, paused = false) {
    const kind = input?.weather;
    const strength = Math.min(1, Math.max(0, input?.weatherIntensity ?? 0));
    const rain = kind === 'rain' || kind === 'storm' ? strength : 0;
    const snow = kind === 'snow' ? strength : 0;
    const fair = kind === 'clear' || kind === 'cloudy';
    let changed = frame.night !== night;
    frame.night = night;
    const frozen = paused && !input?.preview;
    if (frozen && !reduced && previous === input) return changed;
    // Never carry preview snow or wet streets back into the live city.
    const immediate = !input || reduced || frozen || !previous || (previous.preview && !input.preview);
    previous = input;
    function approach(key: keyof WeatherFrame, target: number, seconds = .55) {
      const current = frame[key];
      if (current === target) return;
      frame[key] = immediate || Math.abs(target - current) < .002
        ? target : current + (target - current) * (1 - Math.exp(-dt / seconds));
      changed = true;
    }
    approach('rain', rain);
    approach('storm', kind === 'storm' ? strength : 0);
    approach('snow', snow);
    approach('cloudy', kind === 'cloudy' ? strength : 0);
    approach('heat', kind === 'heatwave' ? strength : 0);
    approach('petals', fair && input?.season === 'spring' ? 1 : 0);
    approach('leaves', fair && input?.season === 'autumn' ? 1 : 0);

    // In a manual preview allow a quick comparison. In real time let the
    // thaw leave damp ground even after the last flakes have disappeared.
    const melt = !immediate && snow === 0 && !input?.preview ? frame.cover * .7 : 0;
    const settled = !immediate && snow > 0 && !input?.preview ? frame.cover : 0;
    approach('wetness', Math.max(melt, Math.sqrt(rain)), input?.preview ? .8 : rain ? 1.6 : 5 - 3 * frame.heat);
    approach('cover', Math.max(settled, Math.sqrt(snow)), input?.preview ? 1.25 : snow ? 4 : 9 - 5 * Math.max(frame.rain, frame.heat));
    if (!reduced && !frozen) frame.time += dt;
    // The prevailing wind across the city is south-west to north-east.
    const t = frame.time;
    const direction = -Math.PI / 4 + .32 * Math.sin(.37 * t) + .13 * Math.sin(t * .93);
    const gust = 1 + .21 * Math.sin(.81 * t) + .12 * Math.sin(2.1 * t);
    const speed = (.08 + .12 * frame.rain + .28 * frame.storm + .05 * frame.snow) * gust;
    frame.windX = Math.cos(direction) * speed;
    frame.windZ = Math.sin(direction) * speed;
    return changed;
  }
  return { frame, update };
}
