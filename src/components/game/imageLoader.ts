import { HD_BUILDINGS_SRC, PARK_GATE_SPRITE_SRC } from '@/lib/renderConfig';
import { LANDMARK_SHEETS } from '@/games/isocity/types/landmarks';
import { removeRedBackdrop, type SpriteFilterOptions } from './spriteFilter';

// Cache the prepared thumbnails only. Large source bitmaps can be released
// once the worker has removed their backdrop.
export type SpriteSheet = HTMLCanvasElement | ImageBitmap | HTMLImageElement;
const sheets = new Map<string, Promise<SpriteSheet>>();
let webpSupport: Promise<boolean> | undefined;

function readImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

function supportsWebP(): Promise<boolean> {
  webpSupport ??= readImage('data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=')
    .then(img => img.width > 0 && img.height > 0, () => false);
  return webpSupport;
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  if (src.endsWith('.png') && await supportsWebP()) {
    try {
      return await readImage(src.replace(/\.png$/, '.webp'));
    } catch {
      // New or custom sheets may only have a PNG.
    }
  }
  return readImage(src);
}

/** Keep the filtered pixels directly drawable. No full-size PNG encoding or second image decode. */
function filterBackgroundColor(img: HTMLImageElement, options?: SpriteFilterOptions): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not get canvas context');

  removeRedBackdrop(ctx, img, options);
  return canvas;
}

// Each worker owns at most one full-size sheet at a time. Queue before creating the bitmap
// so that opening the build catalogue doesn't allocate dozens of temporary RGBA buffers at once.
const idleWorkers: Worker[] = [];
const waiting: Array<() => void> = [];
let busyWorkers = 0;
let workersDisabled = false;
let releaseTimer: ReturnType<typeof setTimeout> | undefined;

function canPrepareSpritesInBackground(): boolean {
  return !workersDisabled && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' &&
    typeof createImageBitmap !== 'undefined';
}

async function prepareSheet(img: HTMLImageElement, options?: SpriteFilterOptions): Promise<SpriteSheet> {
  if (!canPrepareSpritesInBackground()) {
    await img.decode?.();
    return filterBackgroundColor(img, options);
  }
  const limit = Math.min(3, Math.max(1, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
  if (busyWorkers >= limit) await new Promise<void>(resolve => waiting.push(resolve));
  busyWorkers++;
  clearTimeout(releaseTimer);
  let worker: Worker | undefined;
  try {
    if (!workersDisabled) {
      await img.decode?.();
      const bitmap = await createImageBitmap(img);
      worker = idleWorkers.pop() ?? new Worker(new URL('./spriteWorker.ts', import.meta.url));
      const sheet = await filterInWorker(worker, bitmap, options);
      idleWorkers.push(worker);
      return sheet;
    }
  } catch {
    worker?.terminate();
    workersDisabled = true;
  } finally {
    busyWorkers--;
    waiting.shift()?.();
    if (!busyWorkers) {
      releaseTimer = setTimeout(() => {
        for (const idle of idleWorkers.splice(0)) idle.terminate();
      }, 15_000);
    }
  }
  return filterBackgroundColor(img, options);
}

function filterInWorker(worker: Worker, bitmap: ImageBitmap, options?: SpriteFilterOptions): Promise<ImageBitmap> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(reject, 3500);
    worker.onmessage = ({ data }: MessageEvent<ImageBitmap | null>) => {
      clearTimeout(timer);
      if (data) resolve(data);
      else reject();
    };
    worker.onerror = worker.onmessageerror = () => {
      clearTimeout(timer);
      reject();
    };
    worker.postMessage({ image: bitmap, options }, [bitmap]);
  });
}

/** Concurrent toolbar and catalogue icons share one decode per sheet. */
export function loadSpriteImage(src: string, applyFilter = true): Promise<SpriteSheet> {
  const filter = applyFilter && src !== HD_BUILDINGS_SRC && src !== PARK_GATE_SPRITE_SRC;
  const key = filter ? src : 'transparent:' + src;
  const cached = sheets.get(key);
  if (cached) return cached;
  const request = loadImage(src).then(image => {
    if (!filter) return image;
    // Keep the orange pumpkins and tomatoes on the farm sheet.
    return prepareSheet(image, src === LANDMARK_SHEETS.farm.src ? { threshold: 95, edgeRadius: 5 } : undefined);
  }).catch(error => {
    sheets.delete(key);
    throw error;
  });
  sheets.set(key, request);
  return request;
}
