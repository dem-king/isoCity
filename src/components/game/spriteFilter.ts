export interface SpriteFilterOptions {
  threshold?: number;
  /** 透明边缘可能受红底染色的像素宽度。 */
  edgeRadius?: number;
}

/** Both the worker and the main-thread fallback must produce identical transparency for calibration. */
export function removeRedBackdrop(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  source: HTMLImageElement | ImageBitmap,
  { threshold = 155, edgeRadius = 0 }: SpriteFilterOptions = {},
) {
  const { width, height } = ctx.canvas;
  ctx.drawImage(source, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  const limit = threshold * threshold;
  for (let i = 0; i < data.length; i += 4) {
    // Squared RGB distance from the red backdrop (255, 0, 0).
    const dr = 255 - data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (dr * dr + g * g + b * b <= limit) data[i + 3] = 0;
  }
  // 降低阈值能保住果蔬和农机，但会留下红边。只校正靠近透明背景的前景色，
  // 保留主体内部的红色，也不改变锚点校准使用的透明度。
  if (edgeRadius > 0) {
    const dx = edgeRadius * 4;
    const dy = dx * width;
    for (let y = 0; y < height; y++) {
      for (let x = 0, i = y * width * 4; x < width; x++, i += 4) {
        const alpha = i + 3;
        if (!data[alpha]) continue;
        if ((x >= edgeRadius && !data[alpha - dx]) || (x + edgeRadius < width && !data[alpha + dx]) ||
            (y >= edgeRadius && !data[alpha - dy]) || (y + edgeRadius < height && !data[alpha + dy])) {
          data[i] = Math.min(data[i], Math.max(data[i + 1], data[i + 2]) * 1.15);
        }
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
}
