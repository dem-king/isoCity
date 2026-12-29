import type { Tile } from '@/types/game';
import { TILE_HEIGHT, TILE_WIDTH } from './types';

// Mirror the four quadrants once. The existing wave image is not tileable.
// The pattern stays in map coordinates so panning never slides the water.
const waves = new WeakMap<HTMLImageElement, CanvasPattern>();

function wavePattern(ctx: CanvasRenderingContext2D, image: HTMLImageElement) {
  const cached = waves.get(image);
  if (cached) return cached;
  const sheet = document.createElement('canvas');
  sheet.width = 512;
  sheet.height = 192;
  const brush = sheet.getContext('2d');
  if (!brush) return null;
  for (const sx of [1, -1]) {
    for (const sy of [1, -1]) {
      brush.setTransform(sx, 0, 0, sy, 256, 96);
      brush.drawImage(image, 0, 0, 256, 96);
    }
  }
  const pattern = ctx.createPattern(sheet, 'repeat');
  if (pattern) waves.set(image, pattern);
  return pattern;
}

function getWaterTint(hour: number): string {
  if (hour < 5 || hour >= 20) return 'rgba(22, 38, 62, 0.22)';
  if (hour < 8) return 'rgba(205, 155, 135, 0.18)';
  if (hour < 17) return 'rgba(160, 196, 204, 0.14)';
  return 'rgba(215, 140, 105, 0.20)';
}

// Draw in map coordinates, including outside the city, so the water pattern
// and the sky reflection stay continuous across the build boundary.
export function fillWaterSurface(
  ctx: CanvasRenderingContext2D,
  surface: Path2D,
  image: HTMLImageElement | undefined | null,
  hour: number,
) {
  ctx.fillStyle = '#26647a';
  ctx.fill(surface);
  const pattern = image && wavePattern(ctx, image);
  if (pattern) {
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = pattern;
    ctx.fill(surface);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = getWaterTint(hour);
  ctx.fill(surface);
}

export function drawWaterSurface(
  ctx: CanvasRenderingContext2D,
  tiles: readonly { tile: Tile; screenX: number; screenY: number }[],
  isLand: (x: number, y: number) => boolean,
  image: HTMLImageElement | undefined | null,
  hour: number,
  zoom: number,
) {
  if (!tiles.length) return;
  const surface = new Path2D();
  const shoreline = new Path2D();
  const w = TILE_WIDTH / 2;
  const h = TILE_HEIGHT / 2;
  for (const { tile, screenX: x, screenY: y } of tiles) {
    surface.moveTo(x, y + h);
    surface.lineTo(x + w, y);
    surface.lineTo(x + 2 * w, y + h);
    surface.lineTo(x + w, y + 2 * h);
    surface.closePath();

    if (isLand(tile.x - 1, tile.y)) {
      shoreline.moveTo(x, y + h);
      shoreline.lineTo(x + w, y);
    }
    if (isLand(tile.x, tile.y - 1)) {
      shoreline.moveTo(x + w, y);
      shoreline.lineTo(x + 2 * w, y + h);
    }
    if (isLand(tile.x + 1, tile.y)) {
      shoreline.moveTo(x + 2 * w, y + h);
      shoreline.lineTo(x + w, y + 2 * h);
    }
    if (isLand(tile.x, tile.y + 1)) {
      shoreline.moveTo(x + w, y + 2 * h);
      shoreline.lineTo(x, y + h);
    }
  }

  ctx.save();
  fillWaterSurface(ctx, surface, image, hour);

  // Bathymetric colour bands on the water side only, including tiny islands.
  ctx.clip(surface);
  ctx.lineCap = 'round';
  for (const [width, color] of [
    [61, 'rgba(77,174,166,.075)'],
    [39, 'rgba(92,184,168,.12)'],
    [23, 'rgba(110,198,166,.18)'],
    [11, 'rgba(184,216,185,.38)'],
    [6, '#bcac83'],
    [2, '#877757'],
  ] as const) {
    if (width === 2 && zoom < 0.5) break;
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke(shoreline);
  }
  ctx.restore();
}
