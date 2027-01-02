/**
 * Dawn: 04–08, day: 08–17, dusk: 17–21, night: 21–04.
 * Ease into and out of twilight over sixteen quarter-hour steps.
 * @returns Value from 0 (full daylight) to 1 (full night)
 */
export function getDarkness(hour: number): number {
  const t = Math.min(1, Math.max(0, (8 - hour) / 4, (hour - 17) / 4));
  return t * t * (3 - 2 * t);
}
