/** Both the worker and the main-thread fallback must produce identical transparency for calibration. */
export function removeRedBackdrop(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  source: HTMLImageElement | ImageBitmap,
  threshold = 155,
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
  ctx.putImageData(pixels, 0, 0);
}
