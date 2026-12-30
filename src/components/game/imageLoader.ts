import { HD_BUILDINGS_SRC, PARK_GATE_SPRITE_SRC } from '@/lib/renderConfig';
import { LANDMARK_SHEETS } from '@/games/isocity/types/landmarks';
import { removeRedBackdrop, type SpriteFilterOptions } from './spriteFilter';

// Raw images are used by water and aircraft. Building sprites and thumbnails
// share the same transparent bitmap, including while it is being prepared.
export type SpriteSheet = HTMLCanvasElement | ImageBitmap | HTMLImageElement;
const images = new Map<string, HTMLImageElement>();
const sheets = new Map<string, SpriteSheet>();
const imageRequests = new Map<string, Promise<HTMLImageElement>>();
const sheetRequests = new Map<string, Promise<SpriteSheet>>();
const missingFromMap = new Set<string>();
const retryAfter = new Map<string, number>();
const RETRY_DELAY_MS = 30_000;
let webpSupport: Promise<boolean> | undefined;

type ImageLoadCallback = (src: string, filtered: boolean) => void;
const imageLoadCallbacks = new Set<ImageLoadCallback>();

export function onImageLoaded(callback: ImageLoadCallback): () => void {
  imageLoadCallbacks.add(callback);
  return () => { imageLoadCallbacks.delete(callback); };
}

function loadOnce<T>(
  src: string,
  cache: Map<string, T>,
  pending: Map<string, Promise<T>>,
  filtered: boolean,
  create: () => Promise<T>,
): Promise<T> {
  const cached = cache.get(src);
  if (cached) return Promise.resolve(cached);
  const existing = pending.get(src);
  if (existing) return existing;

  const request = create().then(result => {
    // Don't repopulate the cache with a stale request after clearImageCache().
    if (pending.get(src) === request) {
      cache.set(src, result);
      if (filtered) retryAfter.delete(src);
      // Loading an unrelated style preview should not invalidate the entire map.
      if (!filtered || missingFromMap.delete(src)) {
        imageLoadCallbacks.forEach(callback => callback(src, filtered));
      }
    }
    return result;
  }).finally(() => {
    if (pending.get(src) === request) pending.delete(src);
  });
  pending.set(src, request);
  return request;
}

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

export function loadImage(src: string): Promise<HTMLImageElement> {
  return loadOnce(src, images, imageRequests, false, async () => {
    if (src.endsWith('.png') && await supportsWebP()) {
      try {
        return await readImage(src.replace(/\.png$/, '.webp'));
      } catch {
        // New or custom sheets may only have a PNG.
      }
    }
    return readImage(src);
  });
}

/** Keep the filtered pixels directly drawable. No full-size PNG encoding or second image decode. */
export function filterBackgroundColor(img: HTMLImageElement, options?: SpriteFilterOptions): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not get canvas context');

  removeRedBackdrop(ctx, img, options);
  return canvas;
}

// Each worker owns at most one full-size sheet at a time. Queue before creating the bitmap
// so that opening a large save doesn't allocate dozens of temporary RGBA buffers at once.
const idleWorkers: Worker[] = [];
const waiting: Array<() => void> = [];
let busyWorkers = 0;
let workersDisabled = false;
let releaseTimer: ReturnType<typeof setTimeout> | undefined;

export function canPrepareSpritesInBackground(): boolean {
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

export function loadSpriteImage(src: string, applyFilter?: true): Promise<SpriteSheet>;
export function loadSpriteImage(src: string, applyFilter: false): Promise<HTMLImageElement>;
export function loadSpriteImage(src: string, applyFilter = true): Promise<SpriteSheet> {
  if (!applyFilter) return loadImage(src);
  return loadOnce(src, sheets, sheetRequests, true, async () => {
    const image = await loadImage(src);
    // PNG 和 WebP 均自带透明通道，抠红会抹掉消防站、校舍和医院标志。
    // 公园大门图集已是透明底，且灯笼/木牌的暖橙与纯红距离在抠红阈值内，同样跳过。
    if (src === HD_BUILDINGS_SRC || src === PARK_GATE_SPRITE_SRC) return image;
    // 农场图集里的南瓜、番茄和红色拖拉机与背景色接近，默认阈值会把它们挖空。
    return prepareSheet(image, src === LANDMARK_SHEETS.farm.src ? { threshold: 95, edgeRadius: 5 } : undefined);
  });
}

export function isImageCached(src: string, filtered = false): boolean {
  return (filtered ? sheets : images).has(src);
}

// A missing file should not trigger fresh WebP and PNG requests on every frame,
// simulation tick, or transition from the menu to the map.
function requestMapSheet(src: string) {
  if (Date.now() < (retryAfter.get(src) ?? 0)) return;
  return loadSpriteImage(src).catch(() => {
    retryAfter.set(src, Date.now() + RETRY_DELAY_MS);
  });
}

export async function preloadMapSheets(paths: Iterable<string>): Promise<void> {
  await Promise.all(Array.from(paths, requestMapSheet));
}

/** Pan, construction, style changes and placement previews can reveal new sheets at any time. */
export function getOrLoadSprite(src: string): SpriteSheet | undefined {
  const sheet = sheets.get(src);
  if (sheet) return sheet;
  missingFromMap.add(src);
  if (!sheetRequests.has(src)) void requestMapSheet(src);
  return undefined;
}

export function getCachedImage(src: string, filtered: true): SpriteSheet | undefined;
export function getCachedImage(src: string, filtered?: false): HTMLImageElement | undefined;
export function getCachedImage(src: string, filtered = false) {
  return filtered ? sheets.get(src) : images.get(src);
}

export function clearImageCache(): void {
  images.clear();
  sheets.clear();
  imageRequests.clear();
  sheetRequests.clear();
  missingFromMap.clear();
  retryAfter.clear();
}
