import type { SpriteCoords } from './buildingSprite';
import type { SpriteSheet } from './imageLoader';

interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Find the main artwork, ignoring specks and fragments from adjacent rows. */
export function thumbnailBounds(pixels: Uint8ClampedArray, width: number, height: number): Bounds | null {
  const size = width * height;
  const mask = new Uint8Array(size);
  let count = 0;
  for (let i = 0; i < size; i++) {
    if (pixels[i * 4 + 3] > 48) {
      mask[i] = 1;
      count++;
    }
  }
  if (count < 12 || count > size * 0.9) return null;

  // Separate disconnected artwork with an eight-neighbour flood fill.
  const stack = new Int32Array(size);
  const components: (Bounds & { area: number })[] = [];
  for (let start = 0; start < size; start++) {
    if (!mask[start]) continue;
    let length = 0;
    stack[length++] = start;
    mask[start] = 0;
    let area = 0, minX = width, minY = height, maxX = -1, maxY = -1;
    while (length) {
      const index = stack[--length];
      const y = Math.floor(index / width);
      const x = index % width;
      area++;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          const neighbour = ny * width + nx;
          if (mask[neighbour]) {
            mask[neighbour] = 0;
            stack[length++] = neighbour;
          }
        }
      }
    }
    components.push({ area, minX, maxX, minY, maxY });
  }

  // Removing the red backdrop can detach a roof or sign from the building.
  const main = components.reduce((a, b) => a.area >= b.area ? a : b);
  let { minX, maxX, minY, maxY } = main;
  for (const part of components) {
    if (part === main || part.area < Math.max(24, main.area * 0.2)) continue;
    const overlap = Math.min(part.maxX, main.maxX) - Math.max(part.minX, main.minX) + 1;
    const narrower = Math.min(part.maxX - part.minX, main.maxX - main.minX) + 1;
    if (overlap < narrower * 0.5) continue;
    minX = Math.min(minX, part.minX);
    minY = Math.min(minY, part.minY);
    maxX = Math.max(maxX, part.maxX);
    maxY = Math.max(maxY, part.maxY);
  }
  return { minX, minY, maxX, maxY };
}

const cache = new WeakMap<SpriteSheet, Map<string, Bounds | null>>();
let scratch: CanvasRenderingContext2D | null = null;

/** Cache the bounds relative to the crop so all icon sizes can share them. */
export function getThumbnailBounds(sheet: SpriteSheet, { sx, sy, sw, sh }: SpriteCoords): Bounds | null {
  if (sw < 8 || sh < 8 || typeof document === 'undefined') return null;
  let cells = cache.get(sheet);
  if (!cells) {
    cells = new Map();
    cache.set(sheet, cells);
  }
  const key = [sx, sy, sw, sh].join(',');
  const cached = cells.get(key);
  if (cached !== undefined) return cached;
  const w = Math.min(192, Math.round(sw));
  const h = Math.round(sh * w / sw);
  let bounds: Bounds | null = null;
  try {
    scratch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!scratch) return null;
    if (scratch.canvas.width !== w) scratch.canvas.width = w;
    if (scratch.canvas.height !== h) scratch.canvas.height = h;
    scratch.clearRect(0, 0, w, h);
    scratch.drawImage(sheet, sx, sy, sw, sh, 0, 0, w, h);
    const box = thumbnailBounds(scratch.getImageData(0, 0, w, h).data, w, h);
    if (box) {
      bounds = {
        minX: box.minX * sw / w,
        minY: box.minY * sh / h,
        maxX: (box.maxX + 1) * sw / w - 1,
        maxY: (box.maxY + 1) * sh / h - 1,
      };
    }
  } catch {
    // When pixel access is restricted, display the full crop.
  }
  cells.set(key, bounds);
  return bounds;
}
