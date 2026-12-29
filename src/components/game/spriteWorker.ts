import { removeRedBackdrop } from './spriteFilter';

self.onmessage = ({ data: image }: MessageEvent<ImageBitmap>) => {
  try {
    const canvas = new OffscreenCanvas(image.width, image.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Offscreen 2D canvas unavailable');
    removeRedBackdrop(ctx, image);
    const sheet = canvas.transferToImageBitmap();
    self.postMessage(sheet, { transfer: [sheet] });
  } catch {
    self.postMessage(null);
  } finally {
    image.close();
  }
};
