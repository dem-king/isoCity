// The simulation and WebGL lens all use the same frame clock. Discard a
// long background-tab gap rather than advancing traffic several tiles at once.
export function followSeconds(elapsedMs: number) {
  return Math.min(0.06, Math.max(0, elapsedMs / 1000));
}

// Ignore isolated stalls and require a long stable run before raising resolution.
// Only drop below CSS resolution for sustained frame times over 50 ms.
export function followResolution(nativeRatio: number) {
  let ratio = nativeRatio;
  let elapsed = 0, frames = 0, late = 0, severe = 0, stable = 0;
  return (dt: number, active: boolean) => {
    if (!active) {
      elapsed = frames = late = severe = stable = 0;
      return ratio = nativeRatio;
    }
    if (dt <= 0 || dt >= 0.5) return ratio;
    frames++;
    elapsed += dt;
    if (dt > 0.023) late++;
    if (dt > 0.05) severe++;
    if (elapsed < 1.25 || frames < 6) return ratio;
    if (late / frames > 0.3) {
      if (severe / frames > 0.5) ratio = Math.min(ratio, Math.max(.67, ratio - .25));
      else if (ratio > 1) ratio = Math.max(1, ratio - .25);
      stable = 0;
    } else {
      stable = late / frames < 0.05 ? stable + 1 : 0;
      if (stable >= 6) {
        ratio = Math.min(nativeRatio, ratio + 0.25);
        stable = 0;
      }
    }
    elapsed = frames = late = severe = 0;
    return ratio;
  };
}
