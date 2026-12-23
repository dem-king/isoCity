/**
 * Terrain realism utilities: deterministic elevation, natural-ground tinting,
 * landscape backdrop, atmospheric edge fog, directional shadows and water tint.
 *
 * Design notes:
 * - Elevation is derived from grid coordinates (never stored in game state),
 *   so old saves keep working and multiplayer peers stay in sync.
 * - Only truly natural tiles (empty grass, no zone) are raised. Developed
 *   tiles stay flat so sprites, vehicles and placement logic remain aligned.
 * - All heavy work is cached per grid reference and rebuilt only when the
 *   grid object changes (i.e. when the player modifies the city).
 */

import { Tile } from '@/types/game';
import { TILE_WIDTH, TILE_HEIGHT } from './types';
import { getBuildingSize } from '@/lib/simulation';
import { screenToGrid } from './utils';
import { getViewRotation, viewToWorld, worldToView } from './viewRotation';
import { isRoadType } from '@/lib/roadTypes';

const LEVEL_PX = 3;
const MAX_LEVEL = 3;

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
  tint: Uint8Array;
}

const cache: TerrainCache = {
  grid: null,
  gridSize: 0,
  elevation: new Float32Array(0),
  tint: new Uint8Array(0),
};

// Muted, slightly olive grass family (lower saturation so land sits inside the
// same atmosphere as the sky instead of reading as a neon plane).
export const NATURAL_GRASS_COLORS = [
  '#56764d',
  '#517049',
  '#5a7a51',
  '#4d6c46',
  '#5e7d54',
] as const;

// Matched muted tones shared by the flat base tiles and other renderers.
export const GRASS_BASE = '#56764d';
export const GRASS_STROKE = '#3d5638';

function isNaturalTile(tile: Tile | undefined): boolean {
  if (!tile) return false;
  return (
    (tile.building.type === 'grass' || tile.building.type === 'empty') &&
    tile.zone === 'none'
  );
}

/** Rebuild cached terrain data when the grid reference changes. */
export function syncTerrain(grid: Tile[][], gridSize: number): void {
  if (cache.grid === grid && cache.gridSize === gridSize) return;

  const count = gridSize * gridSize;
  const elevation = new Float32Array(count);
  const tint = new Uint8Array(count);

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const idx = y * gridSize + x;
      const tile = grid[y]?.[x];
      if (!isNaturalTile(tile)) {
        elevation[idx] = 0;
        tint[idx] = 0;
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

      const broad = valueNoise(x * 0.11, y * 0.11, 17);
      const detail = valueNoise(x * 0.27 + 31, y * 0.27 + 17, 71);
      const n = broad * 0.7 + detail * 0.3;
      const level = nearWater ? 0 : n < 0.42 ? 0 : n < 0.58 ? 1 : n < 0.74 ? 2 : MAX_LEVEL;

      elevation[idx] = level * LEVEL_PX;
      tint[idx] = Math.min(
        NATURAL_GRASS_COLORS.length - 1,
        Math.floor(valueNoise(x * 0.19 + 7, y * 0.19 + 13, 211) * NATURAL_GRASS_COLORS.length)
      );
    }
  }

  cache.grid = grid;
  cache.gridSize = gridSize;
  cache.elevation = elevation;
  cache.tint = tint;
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
    return NATURAL_GRASS_COLORS[0];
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
  lift: number
): void {
  if (lift <= 0) return;
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  const dy = screenY - lift;

  // Left face (west-south edge)
  ctx.fillStyle = '#3c5b3a';
  ctx.beginPath();
  ctx.moveTo(screenX, dy + h / 2);
  ctx.lineTo(screenX + w / 2, dy + h);
  ctx.lineTo(screenX + w / 2, screenY + h);
  ctx.lineTo(screenX, screenY + h / 2);
  ctx.closePath();
  ctx.fill();

  // Right face (south-east edge)
  ctx.fillStyle = '#324e33';
  ctx.beginPath();
  ctx.moveTo(screenX + w / 2, dy + h);
  ctx.lineTo(screenX + w, dy + h / 2);
  ctx.lineTo(screenX + w, screenY + h / 2);
  ctx.lineTo(screenX + w / 2, screenY + h);
  ctx.closePath();
  ctx.fill();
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
  if (zoom < 0.9) return;
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  // Hash world coordinates so speckle placement stays attached to the tile when rotating
  const world = viewToWorldCell(gridX, gridY);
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

/** Wet-sand rim on the land side of a shoreline tile. */
export function drawShorelineRim(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  grid: Tile[][],
  gridSize: number,
  gridX: number,
  gridY: number
): void {
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  const dy = screenY - getElevationPx(gridX, gridY);
  const top = { x: screenX + w / 2, y: dy };
  const right = { x: screenX + w, y: dy + h / 2 };
  const bottom = { x: screenX + w / 2, y: dy + h };
  const left = { x: screenX, y: dy + h / 2 };
  const cx = screenX + w / 2;
  const cy = dy + h / 2;

  const isWater = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < gridSize && y < gridSize && grid[y][x].building.type === 'water';

  const inset = (p: { x: number; y: number }, amount: number) => ({
    x: p.x + (cx - p.x) * amount,
    y: p.y + (cy - p.y) * amount,
  });

  ctx.fillStyle = 'rgba(122, 104, 74, 0.32)';
  // (x-1,y) shares the top-left edge, (x,y-1) top-right, etc.
  const edges: Array<[boolean, { x: number; y: number }, { x: number; y: number }]> = [
    [isWater(gridX - 1, gridY), top, left],
    [isWater(gridX, gridY - 1), top, right],
    [isWater(gridX + 1, gridY), bottom, right],
    [isWater(gridX, gridY + 1), bottom, left],
  ];

  for (const [active, a, b] of edges) {
    if (!active) continue;
    const ai = inset(a, 0.06);
    const bi = inset(b, 0.06);
    const ao = inset(a, 0.2);
    const bo = inset(b, 0.2);
    ctx.beginPath();
    ctx.moveTo(ai.x, ai.y);
    ctx.lineTo(bi.x, bi.y);
    ctx.lineTo(bo.x, bo.y);
    ctx.lineTo(ao.x, ao.y);
    ctx.closePath();
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// Landscape backdrop
// ---------------------------------------------------------------------------

interface SkyPalette {
  top: string;
  mid: string;
  horizon: string;
  farHill: string;
  nearHill: string;
  haze: string;
  /** Solid atmospheric colour used for edge fog / horizon blending */
  fog: string;
  /** Distant land beyond the playable diamond, already mixed with haze */
  apron: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

const SKY_NIGHT: SkyPalette = {
  top: '#060b12', mid: '#0b1622', horizon: '#152536',
  farHill: '#111d29', nearHill: '#0a141c', haze: 'rgba(90,120,150,0.06)',
  fog: '#1b2e42', apron: '#152738',
};
const SKY_DAWN: SkyPalette = {
  top: '#182335', mid: '#3d3b4c', horizon: '#86655c',
  farHill: '#3a3c44', nearHill: '#202c2b', haze: 'rgba(220,160,120,0.10)',
  fog: '#8c6f67', apron: '#6d6059',
};
const SKY_DAY: SkyPalette = {
  top: '#1b2c3a', mid: '#334f63', horizon: '#6b8790',
  farHill: '#2c463c', nearHill: '#1a2c24', haze: 'rgba(190,215,205,0.09)',
  fog: '#90a9a6', apron: '#718f7a',
};
const SKY_DUSK: SkyPalette = {
  top: '#1b2130', mid: '#4a3b45', horizon: '#a06d58',
  farHill: '#3d3540', nearHill: '#221f26', haze: 'rgba(230,150,100,0.11)',
  fog: '#9d7363', apron: '#7a6056',
};

function paletteForHour(hour: number): SkyPalette {
  if (hour < 5 || hour >= 20) return SKY_NIGHT;
  if (hour < 8) return SKY_DAWN;
  if (hour < 17) return SKY_DAY;
  return SKY_DUSK;
}

interface BackdropCache {
  gradient: CanvasGradient | null;
  key: string;
}

const backdropCache: BackdropCache = { gradient: null, key: '' };

export interface BackdropMapGeometry {
  gridSize: number;
  zoom: number;
  dpr: number;
}

/**
 * Draw sky, parallax hill ridges, haze, and the distant ground apron behind
 * the map diamond. The apron gives the playable land a soft continuation into
 * the horizon haze so the diamond stops reading as a floating sticker.
 */
export function drawLandscapeBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  hour: number,
  offset: { x: number; y: number },
  mapGeometry?: BackdropMapGeometry
): void {
  const palette = paletteForHour(hour);
  const key = `${Math.floor(hour)}:${width}x${height}`;
  if (!backdropCache.gradient || backdropCache.key !== key) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, palette.top);
    gradient.addColorStop(0.52, palette.mid);
    gradient.addColorStop(0.78, palette.horizon);
    gradient.addColorStop(1, palette.mid);
    backdropCache.gradient = gradient;
    backdropCache.key = key;
  }
  ctx.fillStyle = backdropCache.gradient;
  ctx.fillRect(0, 0, width, height);

  const horizonY = height * 0.56;
  const layers = [
    { color: palette.farHill, parallax: 0.06, amp: 26, wave: 210, base: horizonY - 34 },
    { color: palette.nearHill, parallax: 0.12, amp: 18, wave: 150, base: horizonY - 6 },
  ];

  for (const layer of layers) {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, layer.base);
    const shift = offset.x * layer.parallax;
    for (let sx = 0; sx <= width + 12; sx += 12) {
      const t = (sx + shift) / layer.wave;
      const y = layer.base - (Math.sin(t) * 0.6 + Math.sin(t * 2.3 + 1.7) * 0.4) * layer.amp;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  // Horizon haze band
  const haze = ctx.createLinearGradient(0, horizonY - 30, 0, horizonY + 40);
  haze.addColorStop(0, 'rgba(0,0,0,0)');
  haze.addColorStop(0.5, palette.haze);
  haze.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizonY - 30, width, 70);

  // Night stars
  if (hour < 5 || hour >= 20) {
    ctx.fillStyle = 'rgba(220,230,255,0.5)';
    for (let i = 0; i < 48; i++) {
      const sx = hash2(i, 3, 991) * width;
      const sy = hash2(i, 7, 553) * horizonY * 0.85;
      ctx.fillRect(sx, sy, 1, 1);
    }
  }

  // Distant land apron around the map diamond: a soft, blurred extension of
  // the land silhouette that dissolves into the horizon haze, so the buildable
  // edge reads as "land continuing past the city" instead of a cut-out sticker.
  if (mapGeometry) {
    const { gridSize, zoom, dpr } = mapGeometry;
    const cx = ((TILE_WIDTH / 2) * zoom + offset.x) * dpr;
    const cy = ((gridSize * TILE_HEIGHT) / 2 * zoom + offset.y) * dpr;
    const halfW = ((gridSize * TILE_WIDTH) / 2) * zoom * dpr;
    const halfH = ((gridSize * TILE_HEIGHT) / 2) * zoom * dpr;
    const expand = 1.13;
    const feather = Math.max(4, Math.min(26, halfW * 0.04));

    ctx.save();
    // Feather the silhouette edge (ignored gracefully where filter is absent)
    ctx.filter = `blur(${feather.toFixed(1)}px)`;
    ctx.fillStyle = rgba(palette.apron, 0.34);
    ctx.beginPath();
    ctx.moveTo(cx, cy - halfH * expand);
    ctx.lineTo(cx + halfW * expand, cy);
    ctx.lineTo(cx, cy + halfH * expand);
    ctx.lineTo(cx - halfW * expand, cy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Edge fog drawn over the scene (inside the world transform, after all tiles
 * and sprites). Fades the outer band of the map into the horizon fog colour so
 * the map border dissolves into atmosphere. Fades down when zoomed in so
 * close-up building near the border stays legible.
 */
export function drawAtmosphericFog(
  ctx: CanvasRenderingContext2D,
  gridSize: number,
  hour: number,
  zoom: number
): void {
  const palette = paletteForHour(hour);
  const strength = Math.max(0.25, Math.min(1, (1.6 - zoom) / 0.8));
  const halfW = (gridSize * TILE_WIDTH) / 2;
  const halfH = (gridSize * TILE_HEIGHT) / 2;
  const cx = TILE_WIDTH / 2;
  const cy = (gridSize * TILE_HEIGHT) / 2;

  ctx.save();
  ctx.translate(cx, cy);
  // Squash Y so the gradient circle maps to the diamond's 2:1 iso bounding ellipse.
  ctx.scale(1, halfH / halfW);
  const r = halfW;
  // Map edge midpoints sit at r * 0.707, corners at r * 1.0.
  const fog = ctx.createRadialGradient(0, 0, r * 0.58, 0, 0, r);
  fog.addColorStop(0, rgba(palette.fog, 0));
  fog.addColorStop(0.32, rgba(palette.fog, 0.3 * strength));
  fog.addColorStop(0.62, rgba(palette.fog, 0.42 * strength));
  fog.addColorStop(0.88, rgba(palette.fog, 0.55 * strength));
  fog.addColorStop(1, rgba(palette.fog, 0.66 * strength));
  ctx.fillStyle = fog;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Sky-coupled tint laid over water tiles so the surface shares the scene's
 * white balance (cool sheen by day, warm reflection at dawn/dusk, deep navy at
 * night) instead of a saturated flat blue.
 */
export function getWaterTint(hour: number): string {
  if (hour < 5 || hour >= 20) return 'rgba(22, 38, 62, 0.22)';
  if (hour < 8) return 'rgba(205, 155, 135, 0.18)';
  if (hour < 17) return 'rgba(160, 196, 204, 0.14)';
  return 'rgba(215, 140, 105, 0.20)';
}

// ---------------------------------------------------------------------------
// Directional shadows / contact AO
// ---------------------------------------------------------------------------

/**
 * Paint soft sun shadows and contact ambient occlusion on the ground.
 * Called after base tiles but before water/buildings so sprites sit on top.
 */
export function drawTerrainShadows(
  ctx: CanvasRenderingContext2D,
  grid: Tile[][],
  gridSize: number,
  bounds: {
    viewLeft: number;
    viewTop: number;
    viewRight: number;
    viewBottom: number;
  },
  hour: number,
  zoom: number,
  isMobile: boolean
): void {
  if (zoom < 0.45 || (isMobile && zoom < 0.7)) return;
  if (hour < 6 || hour >= 19) return;

  // Morning sun from the left, noon overhead, afternoon from the right.
  const t = (hour - 6) / 13;
  const dirX = -Math.cos(t * Math.PI);
  const horizontal = 0.4 + Math.abs(dirX) * 0.85;
  const length = TILE_WIDTH * 0.24 * horizontal;

  ctx.save();
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const tile = grid[y][x];
      const type = tile.building.type;
      if (type === 'grass' || type === 'empty' || type === 'water' || isRoadType(type)) continue;

      const sx = (x - y) * (TILE_WIDTH / 2);
      const sy = (x + y) * (TILE_HEIGHT / 2);
      if (
        sx < bounds.viewLeft - TILE_WIDTH ||
        sx > bounds.viewRight + TILE_WIDTH ||
        sy < bounds.viewTop - TILE_HEIGHT * 2 ||
        sy > bounds.viewBottom + TILE_HEIGHT * 2
      ) continue;

      const size = getBuildingSize(type);
      const spanW = TILE_WIDTH * (0.34 + Math.min(2, size.width + size.height - 2) * 0.12);
      const spanH = TILE_HEIGHT * (0.3 + Math.min(2, size.width + size.height - 2) * 0.1);
      const cx = sx + TILE_WIDTH / 2 + dirX * length;
      const cy = sy + TILE_HEIGHT * 0.62 + length * 0.22;

      ctx.fillStyle = 'rgba(10, 20, 12, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, spanW, spanH, 0, 0, Math.PI * 2);
      ctx.fill();

      // Contact AO directly under the footprint
      ctx.fillStyle = 'rgba(6, 12, 8, 0.22)';
      ctx.beginPath();
      ctx.ellipse(
        sx + TILE_WIDTH / 2,
        sy + TILE_HEIGHT * 0.6,
        spanW * 0.72,
        spanH * 0.58,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.restore();
}
