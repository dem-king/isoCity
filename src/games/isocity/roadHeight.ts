/** 每格 20 米，原版一层桥面高 0.36 格。存档沿用层为单位，编辑和比较用整数分米。 */
export const MIN_DECK_METERS = 1;
export const MAX_DECK_METERS = 36;
export const MIN_CLEARANCE_METERS = 6;
export const MAX_DECKS = 6;
const UNITS_PER_LEVEL = 72;

export function levelKey(height: number): number {
  return Math.round(height * UNITS_PER_LEVEL);
}

export function levelMeters(height: number): number {
  return levelKey(height) / 10;
}

export function levelFromMeters(meters: number): number {
  const value = Number.isFinite(meters) ? meters : MIN_DECK_METERS;
  return Math.round(Math.max(MIN_DECK_METERS, Math.min(MAX_DECK_METERS, value)) * 10) / UNITS_PER_LEVEL;
}

export function isDeckLevel(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && levelFromMeters(levelMeters(value)) === value;
}

export function formatLevel(height: number): string {
  return height === 0 ? '地面' : levelMeters(height) + ' 米';
}

/** 继承原来的每层两格，非整层向上取整，避免舍入造成坡长抖动。 */
export function rampSpan(height: number, base = 0): number {
  return Math.max(2, Math.ceil(Math.abs(levelKey(height) - levelKey(base)) * 2 / UNITS_PER_LEVEL));
}
