/**
 * Terrain realism utilities: deterministic elevation, natural-ground tinting,
 * landscape backdrop, atmospheric edge fog and directional shadows.
 *
 * Design notes:
 * - Elevation is derived from grid coordinates (never stored in game state),
 *   so old saves keep working and multiplayer peers stay in sync.
 * - Only truly natural tiles (empty grass, no zone) are raised. Developed
 *   tiles stay flat so sprites, vehicles and placement logic remain aligned.
 * - Off-map textures last across ticks. Only a change to the city's shoreline
 *   or orientation invalidates them.
 */

import { Tile } from '@/types/game';
import { TILE_WIDTH, TILE_HEIGHT } from './types';
import { screenToGrid } from './utils';
import { getViewBuildingSize, getViewRotation, viewToWorld, worldToView } from './viewRotation';
import { getGroundMaterial, isLandscapeTree } from './groundMaterials';
import { isFenceType } from '@/games/isocity/types/decorations';
import { getCachedImage } from './imageLoader';
import { WATER_ASSET_PATH } from './constants';
import { fillWaterSurface } from './waterSurface';

// Deterministic integer hash -> [0, 1)
function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smoothstep(x - xi);
  const yf = smoothstep(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return (a * (1 - xf) + b * xf) * (1 - yf) + (c * (1 - xf) + d * xf) * yf;
}

// ---------------------------------------------------------------------------
// Per-grid cache
// ---------------------------------------------------------------------------

interface TerrainCache {
  grid: Tile[][] | null;
  gridSize: number;
  elevation: Float32Array;
  relief: Float32Array;
  tint: Uint8Array;
}

const cache: TerrainCache = {
  grid: null,
  gridSize: 0,
  elevation: new Float32Array(0),
  relief: new Float32Array(0),
  tint: new Uint8Array(0),
};

// Use a low-frequency variation on both sides of the build limit. Neighbouring
// tiles should only change by a few shades, even on a steep slope.
function meadow(x: number, y: number): number {
  return valueNoise(x * 0.075, y * 0.075, 17) * 0.74 +
    valueNoise(x * 0.21 + 31, y * 0.21 + 17, 71) * 0.26;
}

export const NATURAL_GRASS_COLORS = Array.from({ length: 32 }, (_, i) =>
  `rgb(${66 + i * 1.4}, ${102 + i * 1.06}, ${71 + i * 0.38})`
);

// Matched muted tones shared by the flat base tiles and other renderers.
export const GRASS_BASE = '#56764d';
export const GRASS_STROKE = '#3d5638';

export function isNaturalTile(tile: Tile | undefined): boolean {
  // 'empty' 是多格建筑的占位格，整块地基都应保持水平。
  return tile?.building.type === 'grass' && tile.zone === 'none';
}

/** Rebuild cached terrain data when the grid reference changes. */
export function syncTerrain(grid: Tile[][], gridSize: number): void {
  if (cache.grid === grid && cache.gridSize === gridSize) return;

  const count = gridSize * gridSize;
  // 草色和原始坡度只取决于世界坐标。种树、铺路或拆除都不改变这里原有的草色。
  if (cache.gridSize !== gridSize) {
    cache.tint = new Uint8Array(count);
    cache.relief = new Float32Array(count);
    cache.elevation = new Float32Array(count);
    for (let idx = 0; idx < count; idx++) {
      const n = meadow(idx % gridSize, Math.floor(idx / gridSize));
      cache.tint[idx] = Math.round(n * (NATURAL_GRASS_COLORS.length - 1));
      cache.relief[idx] = smoothstep(Math.max(0, (n - 0.28) / 0.72)) * 5;
    }
  }
  const { elevation, relief } = cache;

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const idx = y * gridSize + x;
      const tile = grid[y]?.[x];
      if (!isNaturalTile(tile)) {
        elevation[idx] = 0;
        continue;
      }

      // Keep beaches flat: a shore tile next to water is low coastal land.
      let nearWater = false;
      for (let dy = -1; dy <= 1 && !nearWater; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
          if (grid[ny][nx].building.type === 'water') {
            nearWater = true;
            break;
          }
        }
      }

      elevation[idx] = nearWater ? 0 : relief[idx];
    }
  }

  cache.grid = grid;
  cache.gridSize = gridSize;
  syncShoreline(grid, gridSize);
}

// Terrain data is cached in WORLD coordinates (it belongs to the land, not to
// the camera). Renderers pass VIEW coordinates, so lookups map view -> world.
function viewToWorldCell(x: number, y: number): { x: number; y: number } {
  const rotation = getViewRotation();
  if (rotation === 0 || cache.gridSize <= 0) return { x, y };
  return viewToWorld(x, y, cache.gridSize, rotation);
}

export function getElevationPx(x: number, y: number): number {
  const world = viewToWorldCell(x, y);
  if (world.x < 0 || world.y < 0 || world.x >= cache.gridSize || world.y >= cache.gridSize) return 0;
  return cache.elevation[world.y * cache.gridSize + world.x] || 0;
}

export function getNaturalGrassColor(x: number, y: number): string {
  const world = viewToWorldCell(x, y);
  if (world.x < 0 || world.y < 0 || world.x >= cache.gridSize || world.y >= cache.gridSize) {
    return GRASS_BASE;
  }
  return NATURAL_GRASS_COLORS[cache.tint[world.y * cache.gridSize + world.x] || 0];
}

/** True when a tile should be rendered with terrain relief. */
export function hasRelief(x: number, y: number): boolean {
  return getElevationPx(x, y) > 0;
}

/**
 * Mouse hit-testing correction: raised tiles appear higher on screen, so a
 * flat inverse would pick the tile behind. Two fixed-point iterations are
 * enough for the small (<9px) elevation range.
 */
export function screenToGridElevated(
  screenX: number,
  screenY: number,
  offsetX: number,
  offsetY: number
): { gridX: number; gridY: number } {
  // screenToGrid returns WORLD coordinates; elevation lookups expect VIEW coordinates.
  let point = screenToGrid(screenX, screenY, offsetX, offsetY);
  for (let i = 0; i < 2; i++) {
    const rotation = getViewRotation();
    let view = point;
    if (rotation !== 0 && cache.gridSize > 0) {
      const v = worldToView(point.gridX, point.gridY, cache.gridSize, rotation);
      view = { gridX: v.x, gridY: v.y };
    }
    const lift = getElevationPx(view.gridX, view.gridY);
    if (lift === 0) break;
    const corrected = screenToGrid(screenX, screenY + lift, offsetX, offsetY);
    if (corrected.gridX === point.gridX && corrected.gridY === point.gridY) break;
    point = corrected;
  }
  return point;
}

// ---------------------------------------------------------------------------
// Tile relief rendering
// ---------------------------------------------------------------------------

/** Draw the two visible side faces of a raised natural tile. */
export function drawTileSkirt(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  lift: number,
  leftColor = '#52734c',
  rightColor = '#496b48',
): void {
  if (lift <= 0) return;
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  const dy = screenY - lift;

  // Left face (west-south edge)
  ctx.fillStyle = leftColor;
  ctx.beginPath();
  ctx.moveTo(screenX, dy + h / 2);
  ctx.lineTo(screenX + w / 2, dy + h);
  ctx.lineTo(screenX + w / 2, screenY + h);
  ctx.lineTo(screenX, screenY + h / 2);
  ctx.closePath();
  ctx.fill();

  // Right face (south-east edge)
  ctx.fillStyle = rightColor;
  ctx.beginPath();
  ctx.moveTo(screenX + w / 2, dy + h);
  ctx.lineTo(screenX + w, dy + h / 2);
  ctx.lineTo(screenX + w, screenY + h / 2);
  ctx.lineTo(screenX + w / 2, screenY + h);
  ctx.closePath();
  ctx.fill();
}

const tuftSprites: HTMLCanvasElement[] = [];

/** A handful of small meadow details shared by empty plots. Avoid drawing
 * full trees inside the buildable area since those are simulation objects. */
function makeTuft(seed: number): HTMLCanvasElement {
  const image = document.createElement('canvas');
  image.width = 64;
  image.height = 32;
  const ctx = image.getContext('2d');
  if (!ctx) return image;
  ctx.fillStyle = 'rgba(24, 50, 19, .20)';
  ctx.beginPath();
  ctx.ellipse(32, 22, 21, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 13; i++) {
    const x = 14 + hash2(seed, i, 987) * 36;
    const y = 16 + hash2(seed, i, 213) * 10;
    const h = 6 + hash2(seed, i, 533) * 10;
    const tip = x - 8 + hash2(seed, i, 822) * 14;
    ctx.fillStyle = i % 2 ? 'rgba(161,187,94,0.64)' : 'rgba(45,76,35,0.68)';
    ctx.beginPath();
    ctx.moveTo(x - 2, y);
    ctx.lineTo(tip, y - h);
    ctx.lineTo(x + 2, y);
    ctx.fill();
    if (seed === 3 && i % 3 === 0) {
      ctx.fillStyle = '#d7c68b';
      ctx.fillRect(tip - 2, y - h, 4, 3);
    }
  }
  return image;
}

/** Small deterministic grass/pebble speckles, only at close zoom levels. */
export function drawTerrainSpeckles(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  gridX: number,
  gridY: number,
  zoom: number
): void {
  if (zoom < 0.55) return;
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  // Hash world coordinates so speckle placement stays attached to the tile when rotating
  const world = viewToWorldCell(gridX, gridY);
  const variety = hash2(world.x, world.y, 456);
  if (variety < 0.26) {
    const seed = Math.floor(variety * 30);
    const image = tuftSprites[seed] ??= makeTuft(seed);
    const width = 8 + hash2(world.x, world.y, 477) * 9;
    const x = screenX + w * (0.32 + hash2(world.x, world.y, 133) * 0.36);
    const y = screenY + h * (0.4 + hash2(world.x, world.y, 552) * 0.25);
    ctx.drawImage(image, x - width / 2, y - width * 0.35, width, width / 2);
  }
  if (zoom < 0.9) return;
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const rx = hash2(world.x, world.y, 401 + i * 13);
    const ry = hash2(world.x, world.y, 907 + i * 17);
    // Keep speckles inside the diamond (|dx|/halfW + |dy|/halfH <= 1)
    const dx = (rx - 0.5) * w * 0.42;
    const dy = (ry - 0.5) * h * 0.42;
    const px = screenX + w / 2 + dx;
    const py = screenY + h / 2 + dy;
    ctx.fillStyle = i === 0 ? 'rgba(28, 58, 24, 0.28)' : 'rgba(150, 190, 110, 0.18)';
    ctx.fillRect(px, py, 1.5, 1.5);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Landscape backdrop
// ---------------------------------------------------------------------------

// The backdrop uses small, camera-independent patches in isometric pixels.
// An 80 x 80 texture spans 640 world pixels. Trees are drawn separately at
// the actual zoom level so zooming in never magnifies a rasterised forest.
const PATCH_SIZE = 640;
const TEXEL = 8;
const PATCH_LIMIT = 256;
interface Grove { x: number; y: number; width: number; sprite: number }
interface Patch { ground: HTMLCanvasElement; groves: Grove[] }
const patches = new Map<string, Patch>();
let shoreline = '';
let hasOpenWater = false;

/** Clockwise sequence of bank/water cells. A simulation tick can replace
 * the grid without altering this sequence, so retain the landscape then. */
function syncShoreline(grid: Tile[][], size: number): void {
  const edge = (x: number, y: number) => {
    const type = grid[y]?.[x]?.building.type;
    return type === 'water' || type === 'bridge' || type === 'marina_docks_small' || type === 'pier_large' ? '1' : '0';
  };
  let mask = '';
  for (let i = 0; i < size; i++) mask += edge(i, 0);
  for (let i = 0; i < size; i++) mask += edge(size - 1, i);
  for (let i = size - 1; i >= 0; i--) mask += edge(i, size - 1);
  for (let i = size - 1; i >= 0; i--) mask += edge(0, i);
  if (mask !== shoreline) {
    shoreline = mask;
    hasOpenWater = mask.includes('1');
    patches.clear();
  }
}

/** Follow the nearest edge out from the city, gradually introducing
 * meanders. Return -1 on land, otherwise distance from shore up to one tile. */
function waterDepth(x: number, y: number, distance: number): number {
  if (!hasOpenWater) return -1;
  const n = cache.gridSize;
  const u = Math.max(0, Math.min(n, x + 0.5));
  const v = Math.max(0, Math.min(n, y + 0.5));
  const along = v < 0.5 ? u : u > n - 0.5 ? n + v : v > n - 0.5 ? 3 * n - u : 4 * n - v;
  const bend = (valueNoise(x * 0.12, y * 0.12, 424) - 0.5) * Math.min(12, Math.max(0, distance * 1.2));
  const pos = (along + bend + shoreline.length) % shoreline.length;
  const cell = Math.floor(pos);
  if (shoreline[cell] !== '1') return -1;
  const left = shoreline[(cell + shoreline.length - 1) % shoreline.length] === '0';
  const right = shoreline[(cell + 1) % shoreline.length] === '0';
  return Math.min(left ? pos - cell : 1, right ? cell + 1 - pos : 1);
}

function outsideDistance(x: number, y: number): number {
  const n = cache.gridSize;
  return Math.max(-x, -y, x - n + 1, y - n + 1) - 0.5;
}

// Draw the small clusters once. Individual crowns have a shaded side, sunlit
// needle tips and a shared pool of shade at ground level.
function makeGrove(seed: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  for (let i = 0; i < 5; i++) {
    const x = 32 + hash2(seed, i, 79) * 76;
    const y = 80 + i * 12;
    const h = 38 + hash2(seed, i, 23) * 40;
    ctx.fillStyle = 'rgba(18,34,19,0.32)';
    ctx.beginPath();
    ctx.ellipse(x + 5, y, h * 0.37, h * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#564933';
    ctx.fillRect(x - 1.5, y - h * 0.27, 3, h * 0.27);
    const hue = 80 + hash2(seed, i, 310) * 59;
    if (hue < 104) {
      // Rounder deciduous crowns interspersed with the darker conifers.
      for (let j = 0; j < 5; j++) {
        ctx.fillStyle = `hsl(${hue}, 39%, ${19 + j * 6}%)`;
        ctx.beginPath();
        ctx.arc(x + Math.sin(j * 2) * h * 0.11, y - h * (0.44 + j * 0.08),
          h * (0.3 - j * 0.032), 0, Math.PI * 2);
        ctx.fill();
      }
      continue;
    }
    for (let layer = 0; layer < 4; layer++) {
      const base = y - h * (0.12 + layer * 0.18);
      const r = h * (0.29 - layer * 0.05);
      const top = base - h * 0.34;
      ctx.fillStyle = `hsl(${hue}, 28%, ${18 + layer * 4}%)`;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + r, base - 2);
      ctx.lineTo(x, base + 3);
      ctx.lineTo(x - r, base);
      ctx.fill();
      ctx.fillStyle = `hsl(${hue - 12}, 30%, ${29 + layer * 5}%)`;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x - r, base);
      ctx.lineTo(x - r * 0.15, base - 4);
      ctx.fill();
    }
  }
  return canvas;
}
const groveSprites: HTMLCanvasElement[] = [];

function buildPatch(left: number, top: number, rotation: ReturnType<typeof getViewRotation>): Patch {
  const ground = document.createElement('canvas');
  const groves: Grove[] = [];
  // A shared one-pixel apron eliminates seams when the camera moves in
  // fractions of a pixel or the texture is enlarged.
  const side = PATCH_SIZE / TEXEL + 2;
  ground.width = ground.height = side;
  const ctx = ground.getContext('2d');
  if (!ctx) return { ground, groves };
  const n = cache.gridSize;
  const pixels = ctx.createImageData(side, side);
  const data = pixels.data;
  for (let py = 0, index = 0; py < side; py++) {
    const v = (top + (py - 0.5) * TEXEL) / TILE_HEIGHT - 0.5;
    for (let px = 0; px < side; px++, index += 4) {
      const u = (left + (px - 0.5) * TEXEL) / TILE_WIDTH - 0.5;
      const { x, y } = viewToWorld(v + u, v - u, n, rotation);
      const d = outsideDistance(x, y);
      if (d <= -0.5) continue;
      const depth = waterDepth(x, y, d);
      if (depth >= 0) {
        // The ocean is painted underneath. A translucent edge of shallows
        // continues the sand and shallows of the playable coastline.
        if (depth < 0.95) {
          const beach = Math.max(0, 1 - depth * 2.5);
          data[index] = 110 + 78 * beach;
          data[index + 1] = 198 - 26 * beach;
          data[index + 2] = 166 - 35 * beach;
          data[index + 3] = (135 + 60 * beach) * (1 - depth);
        }
        continue;
      }
      const detail = valueNoise(x * 0.71, y * 0.71, 48) - 0.5;
      const shade = meadow(x, y) + detail * 0.22;
      data[index] = 66 + shade * 43;
      data[index + 1] = 102 + shade * 33;
      data[index + 2] = 71 + shade * 12;
      data[index + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);

  // The anchors and offsets are fixed to the world, not to the camera. Visit
  // neighbours as well, since jitter can move a grove across a patch seam.
  const first = Math.floor(2 * top / TILE_HEIGHT) - 3;
  const last = Math.ceil(2 * (top + PATCH_SIZE) / TILE_HEIGHT) + 2;
  for (let sum = first; sum <= last; sum++) {
    const start = Math.floor(left / TILE_WIDTH + sum / 2) - 2;
    for (let vx = start; vx <= start + PATCH_SIZE / TILE_WIDTH + 4; vx++) {
      const { x, y } = viewToWorld(vx, sum - vx, n, rotation);
      if (outsideDistance(x, y) < 1 || hash2(x, y, 92) > 0.58) continue;
      const wx = x + hash2(x, y, 17) - 0.5;
      const wy = y + hash2(x, y, 65) - 0.5;
      if (waterDepth(wx, wy, outsideDistance(wx, wy)) >= 0) continue;
      const cover = valueNoise(wx * 0.15, wy * 0.15, 54);
      if (cover + hash2(x, y, 42) * 0.28 < 0.65) continue;
      const view = worldToView(wx, wy, n, rotation);
      const sx = (view.x - view.y + 1) * TILE_WIDTH / 2;
      const sy = (view.x + view.y + 1) * TILE_HEIGHT / 2;
      if (sx < left || sx >= left + PATCH_SIZE || sy < top || sy >= top + PATCH_SIZE) continue;
      groves.push({ x: sx, y: sy, width: 35 + 50 * cover, sprite: Math.floor(hash2(x, y, 105) * 12) });
    }
  }
  return { ground, groves };
}

export interface BackdropMapGeometry {
  gridSize: number;
  zoom: number;
  dpr: number;
}

export function drawLandscapeBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  hour: number,
  offset: { x: number; y: number },
  mapGeometry?: BackdropMapGeometry
): void {
  ctx.fillStyle = GRASS_BASE;
  ctx.fillRect(0, 0, width, height);
  if (!mapGeometry || !shoreline) return;
  const { gridSize, zoom, dpr } = mapGeometry;
  const rotation = getViewRotation();
  const scale = dpr * zoom;
  const padding = 88; // Tallest tree group, including its shadow.
  const left = -offset.x / zoom - padding;
  const top = -offset.y / zoom - padding;
  const right = left + width / scale + 2 * padding;
  const bottom = top + height / scale + 2 * padding;
  const cx = TILE_WIDTH / 2;
  const cy = gridSize * TILE_HEIGHT / 2;
  const dx = Math.max(cx - left, right - cx) / TILE_WIDTH;
  const dy = Math.max(cy - top, bottom - cy) / TILE_HEIGHT;
  if (dx + dy < gridSize / 2) return;
  const visible: Patch[] = [];
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, offset.x * dpr, offset.y * dpr);
  ctx.imageSmoothingEnabled = true;

  if (hasOpenWater) {
    // The counter-clockwise inner path preserves the grass under city tiles.
    const sea = new Path2D();
    sea.moveTo(left, top);
    sea.lineTo(right, top);
    sea.lineTo(right, bottom);
    sea.lineTo(left, bottom);
    sea.closePath();
    sea.moveTo(cx, 0);
    sea.lineTo(cx - gridSize * TILE_WIDTH / 2, cy);
    sea.lineTo(cx, 2 * cy);
    sea.lineTo(cx + gridSize * TILE_WIDTH / 2, cy);
    sea.closePath();
    fillWaterSurface(ctx, sea, getCachedImage(WATER_ASSET_PATH), hour);
  }

  for (let y = Math.floor(top / PATCH_SIZE) * PATCH_SIZE; y < bottom; y += PATCH_SIZE) {
    for (let x = Math.floor(left / PATCH_SIZE) * PATCH_SIZE; x < right; x += PATCH_SIZE) {
      // Skip patches fully covered by city tiles.
      const farX = Math.abs((x + PATCH_SIZE / 2) / TILE_WIDTH - 0.5) + PATCH_SIZE / 2 / TILE_WIDTH;
      const farY = Math.abs((y + PATCH_SIZE / 2) / TILE_HEIGHT - gridSize / 2) + PATCH_SIZE / 2 / TILE_HEIGHT;
      if (farX + farY < gridSize / 2) continue;
      const key = `${rotation}/${x}/${y}`;
      const patch = patches.get(key) ?? buildPatch(x, y, rotation);
      patches.delete(key);
      patches.set(key, patch);
      if (patches.size > PATCH_LIMIT) patches.delete(patches.keys().next().value!);
      visible.push(patch);
      ctx.drawImage(patch.ground, x - TEXEL, y - TEXEL, PATCH_SIZE + 2 * TEXEL, PATCH_SIZE + 2 * TEXEL);
    }
  }

  for (const { groves } of visible) {
    for (const tree of groves) {
      if (tree.x < left || tree.x > right || tree.y < top || tree.y > bottom) continue;
      const sprite = groveSprites[tree.sprite] ??= makeGrove(tree.sprite);
      ctx.drawImage(sprite, tree.x - tree.width / 2, tree.y - tree.width * 0.88, tree.width, tree.width);
    }
  }
  ctx.restore();
}

/** A thin survey line marks the buildable area. Fade gently outward along
 * the four ground-plane axes instead of drawing a screen-space oval. */
export function drawAtmosphericFog(
  ctx: CanvasRenderingContext2D,
  gridSize: number,
  hour: number,
  zoom: number
): void {
  const night = hour < 5 || hour >= 20;
  const mist = night ? '86, 124, 151' : hour < 8 || hour >= 17 ? '221, 175, 146' : '171, 197, 194';
  const halfW = gridSize * TILE_WIDTH / 2;
  const halfH = gridSize * TILE_HEIGHT / 2;
  ctx.save();
  ctx.translate(TILE_WIDTH / 2, halfH);
  ctx.strokeStyle = 'rgba(229, 239, 215, 0.38)';
  ctx.lineWidth = 1 / zoom;
  ctx.setLineDash([6 / zoom, 5 / zoom]);
  ctx.beginPath();
  ctx.moveTo(0, -halfH);
  ctx.lineTo(halfW, 0);
  ctx.lineTo(0, halfH);
  ctx.lineTo(-halfW, 0);
  ctx.closePath();
  ctx.stroke();

  // In grid coordinates the four boundaries are axis-aligned. Each gradient
  // starts just inside the city, leaving the built-up centre fully legible.
  ctx.scale(TILE_WIDTH / Math.SQRT2, TILE_HEIGHT / Math.SQRT2);
  ctx.rotate(Math.PI / 4);
  const radius = gridSize / 2;
  const extent = radius + (ctx.canvas.width / TILE_WIDTH + ctx.canvas.height / TILE_HEIGHT) / zoom;
  const start = radius - Math.min(5, radius * 0.32);
  for (let i = 0; i < 4; i++) {
    const mistBand = ctx.createLinearGradient(start, 0, radius + 24, 0);
    mistBand.addColorStop(0, `rgba(${mist}, 0)`);
    mistBand.addColorStop(0.25, `rgba(${mist}, 0.14)`);
    mistBand.addColorStop(1, `rgba(${mist}, 0.43)`);
    ctx.fillStyle = mistBand;
    ctx.fillRect(start, -extent, extent - start, 2 * extent);
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Directional shadows / contact AO
// ---------------------------------------------------------------------------

let softShadow: HTMLCanvasElement | undefined;
let palmShadow: HTMLCanvasElement | undefined;

function getShadowStamp() {
  if (softShadow) return softShadow;
  const image = document.createElement('canvas');
  image.width = image.height = 128;
  const pen = image.getContext('2d');
  if (!pen) return;
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(9,18,8,.45)');
  fade.addColorStop(0.52, 'rgba(9,18,8,.28)');
  fade.addColorStop(1, 'rgba(9,18,8,0)');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);
  softShadow = image;
  return image;
}

// Unequal, feathered fronds keep a boulevard of palms from casting identical round dots.
function getPalmShadow(stamp: HTMLCanvasElement) {
  if (palmShadow) return palmShadow;
  const image = document.createElement('canvas');
  image.width = image.height = 160;
  const pen = image.getContext('2d');
  if (!pen) return stamp;
  pen.translate(80, 80);
  pen.globalAlpha = 0.48;
  pen.drawImage(stamp, -75, -75, 150, 150);
  for (let i = 0; i < 10; i++) {
    pen.rotate(Math.PI / 5);
    pen.globalAlpha = 0.62;
    pen.drawImage(stamp, 8, -14, 57 + (i * 7 % 15), 28);
  }
  palmShadow = image;
  return image;
}

/** Reuse the visible building origins. Draw contact shadows even outside daylight. */
export function drawTerrainShadows(
  ctx: CanvasRenderingContext2D,
  buildings: readonly { tile: Tile; screenX: number; screenY: number }[],
  hour: number,
  zoom: number,
  isMobile: boolean
): void {
  if (zoom < 0.45 || (isMobile && zoom < 0.7)) return;
  const stamp = getShadowStamp();
  if (!stamp) return;
  const sun = Math.PI * Math.max(0, Math.min(1, (hour - 6) / 13));
  const light = Math.min(1, 3 * Math.sin(sun));
  const shift = -Math.cos(sun) * TILE_WIDTH * 0.28;
  const rotation = getViewRotation();

  ctx.save();
  for (const { tile, screenX, screenY } of buildings) {
    const type = tile.building.type;
    if (isFenceType(type) || (tile.building.constructionProgress ?? 100) < 40) continue;
    const { width, height } = getViewBuildingSize(type, rotation);
    const x = screenX + TILE_WIDTH * (0.5 + (width - height) / 4);
    const y = screenY + TILE_HEIGHT * (width + height) / 4;
    const tree = isLandscapeTree(type);
    const post = type === 'lamp_vintage' || type.includes('signpost');
    const small = getGroundMaterial(type) === 'furniture';
    const radius = tree ? 6 : post ? 3 : small ? 13 : (width + height) * 11;
    ctx.globalAlpha = 0.86;
    ctx.drawImage(stamp, x - radius, y - radius * 0.42, radius * 2, radius * 0.84);
    if (light > 0.001 && type !== 'flower_bed') {
      const palm = type === 'tree_palm';
      const spread = tree ? (palm ? 18 : 21) : radius * 1.16;
      const offset = shift * (small || type === 'hedge_block' ? 0.36 : 1);
      ctx.globalAlpha = light * (tree ? 0.63 : 0.49);
      ctx.drawImage(palm ? getPalmShadow(stamp) : stamp,
        x + offset - spread, y + 2 - spread * 0.52, spread * 2, spread * 1.04);
    }
  }
  ctx.restore();
}
