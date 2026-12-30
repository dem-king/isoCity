import { useEffect } from 'react';
import type { Tile } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import { DECOR_JOB_TYPES, isDecorBuildingType } from '@/games/isocity/types/decorations';
import { isLandmarkBuildingType, LANDMARK_BY_TYPE } from '@/games/isocity/types/landmarks';
import { TILE_WIDTH, TILE_HEIGHT } from './types';
import {
  NON_LIT_BUILDING_TYPES,
  RESIDENTIAL_BUILDING_TYPES,
  COMMERCIAL_BUILDING_TYPES,
  ROAD_LAMP_MIN_ZOOM,
} from './constants';
import { viewGridToScreen } from './utils';
import { normalizeViewRotation, viewToWorld, worldToView, type ViewRotation } from './viewRotation';
import { isRoadType, isRoadBridgeTrack, ROAD_TYPE_META } from '@/lib/roadTypes';

// ============================================================================
// LIGHTING UTILITY FUNCTIONS
// ============================================================================

/**
 * Dawn: 04–08, day: 08–17, dusk: 17–21, night: 21–04.
 * Ease into and out of twilight over sixteen quarter-hour steps.
 * @returns Value from 0 (full daylight) to 1 (full night)
 */
export function getDarkness(hour: number): number {
  const t = Math.min(1, Math.max(0, (8 - hour) / 4, (hour - 17) / 4));
  return t * t * (3 - 2 * t);
}

/**
 * RGB transmission of the unlit scene. Keep a little amber during twilight,
 * then let the blue channel dominate as direct sunlight disappears.
 */
export function getAmbientColor(hour: number): { r: number; g: number; b: number } {
  const night = getDarkness(hour);
  const twilight = 4 * night * (1 - night);
  const midday = hour > 8 && hour < 17 ? Math.sin(Math.PI * (hour - 8) / 9) : 0;
  const warmth = 1 - night - midday;
  return {
    r: Math.round(255 - 149 * night + 26 * twilight - midday),
    g: Math.round(255 - 119 * night - 4 * warmth),
    b: Math.round(255 - 76 * night - 21 * twilight - 9 * warmth),
  };
}

/**
 * Deterministic pseudo-random function for consistent window lighting patterns
 * @param seed - Base seed (typically derived from tile position)
 * @param n - Additional variation factor
 * @returns Value between 0 and 1
 */
export function pseudoRandom(seed: number, n: number): number {
  const s = Math.sin(seed + n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

// ============================================================================
// TYPES
// ============================================================================

export interface LightingSystemConfig {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  grid: Tile[][];
  visualHour: number;
  tickIntervalMs: number;
  offset: { x: number; y: number };
  zoom: number;
  canvasWidth: number;
  canvasHeight: number;
  isMobile: boolean;
  isPanning: boolean;
  /** Current view rotation (0-3) so lights follow the rotated camera */
  viewRotation?: number;
}

// ============================================================================
// CACHED LIGHTS
// ============================================================================

// Fixed-size, lazily built textures. A city with thousands of lights still
// creates only this small set of gradients, independent of the zoom or hour.
function makeGlow(rgb: string, strength: number, angle = 0, aspect = 1, point = false) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 96;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;
  const r = sprite.width / 2;
  ctx.translate(r, r);
  ctx.rotate(angle);
  ctx.scale(1, aspect);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  gradient.addColorStop(0, `rgba(${rgb}, ${strength})`);
  if (point) {
    gradient.addColorStop(0.13, `rgba(${rgb}, ${strength * 0.9})`);
    gradient.addColorStop(0.24, `rgba(${rgb}, ${strength * 0.56})`);
    gradient.addColorStop(0.52, `rgba(${rgb}, ${strength * 0.16})`);
  } else {
    gradient.addColorStop(0.37, `rgba(${rgb}, ${strength * 0.72})`);
    gradient.addColorStop(0.72, `rgba(${rgb}, ${strength * 0.27})`);
  }
  gradient.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  return sprite;
}

function makeLightSprites() {
  const angle = Math.atan2(TILE_HEIGHT, TILE_WIDTH);
  return {
    roadNS: makeGlow('183, 142, 91', 0.72, angle, 0.39),
    roadEW: makeGlow('183, 142, 91', 0.72, -angle, 0.39),
    crossing: makeGlow('182, 146, 104', 0.67, 0, 0.66),
    residence: makeGlow('182, 151, 110', 0.55),
    business: makeGlow('156, 169, 171', 0.59),
    utility: makeGlow('164, 146, 117', 0.48),
    warm: makeGlow('255, 215, 151', 0.94, 0, 1, true),
    cool: makeGlow('206, 232, 247', 0.9, 0, 1, true),
    blue: makeGlow('130, 180, 246', 0.84, 0, 1, true),
    red: makeGlow('255, 141, 107', 0.84, 0, 1, true),
  };
}

let lightSprites: ReturnType<typeof makeLightSprites> | undefined;

function hasStreetLights(tile?: Tile): boolean {
  const type = tile?.building.type;
  return type === 'bridge' ? isRoadBridgeTrack(tile?.building.bridgeTrackType)
    : isRoadType(type) && ROAD_TYPE_META[type].streetLamps;
}

function drawLights(
  ctx: CanvasRenderingContext2D,
  grid: Tile[][],
  rotation: ViewRotation,
  offset: { x: number; y: number },
  scale: number,
  zoom: number,
  intensity: number,
  reduced: boolean,
) {
  const sprites = lightSprites ??= makeLightSprites();
  const size = grid.length;
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;

  // Traverse only visible diagonals and columns in view space, including
  // enough margin for multi-tile buildings at the viewport boundary.
  const minSum = Math.max(0, Math.floor((-offset.y / zoom) * 2 / h) - 10);
  const maxSum = Math.min(2 * size - 2, Math.ceil((ctx.canvas.height / scale - offset.y / zoom) * 2 / h) + 10);
  const left = -offset.x / zoom / w - 3;
  const right = (ctx.canvas.width / scale - offset.x / zoom) / w + 3;
  const pointRadius = Math.max(5, Math.min(13, 3.2 / zoom));
  const lampFade = Math.max(0, Math.min(1, (ROAD_LAMP_MIN_ZOOM - zoom) / 0.35));

  for (let sum = minSum; sum <= maxSum; sum++) {
    const first = Math.max(0, sum - size + 1, Math.ceil(sum / 2 + left));
    const last = Math.min(size - 1, sum, Math.floor(sum / 2 + right));
    for (let vx = first; vx <= last; vx++) {
      const vy = sum - vx;
      const { x, y } = viewToWorld(vx, vy, size, rotation);
      const tile = grid[y][x];
      const building = tile.building;
      const type = building.type;
      const seed = x * 1000 + y;

      if (hasStreetLights(tile)) {
        const cx = (vx - vy + 1) * w / 2;
        const cy = (sum + 1) * h / 2;
        const ns = hasStreetLights(grid[y][x - 1]) || hasStreetLights(grid[y][x + 1]);
        const ew = hasStreetLights(grid[y - 1]?.[x]) || hasStreetLights(grid[y + 1]?.[x]);
        const diagonal = rotation % 2 ? ew : ns;
        const sprite = ns === ew ? sprites.crossing : diagonal ? sprites.roadNS : sprites.roadEW;
        const radius = ns === ew ? 31 : 45;
        const variation = pseudoRandom(seed, 1);
        ctx.globalAlpha = intensity * (0.8 + variation * 0.2);
        ctx.drawImage(sprite, cx - radius, cy - radius, radius * 2, radius * 2);

        // At map scale the road renderer omits individual street lamps.
        // Fade out these curb lights as real poles become visible.
        if (lampFade && variation > 0.58 && ns !== ew) {
          const side = pseudoRandom(seed, 2) > 0.5 ? 1 : -1;
          const lx = cx + side * (diagonal ? -5 : 5);
          const ly = cy + side * 6;
          ctx.globalAlpha = intensity * lampFade * 0.9;
          ctx.drawImage(sprites.warm, lx - pointRadius, ly - pointRadius, 2 * pointRadius, 2 * pointRadius);
        }
        continue;
      }

      if (!building.powered || building.abandoned || building.constructionProgress < 100 ||
          NON_LIT_BUILDING_TYPES.has(type) || type === 'rail' || type === 'bridge') continue;
      const lamp = type.startsWith('lamp_');
      if (isDecorBuildingType(type) && !DECOR_JOB_TYPES.has(type) && type !== 'lighthouse' && !lamp) continue;
      const landmark = isLandmarkBuildingType(type) ? LANDMARK_BY_TYPE[type] : undefined;
      if (landmark?.group === 'agriculture' && landmark.pollution < 0) continue;

      // Origins move to different corners as the camera rotates. Project the
      // center of the whole world footprint, keeping the seed on its origin.
      const { width, height } = getBuildingSize(type);
      const center = worldToView(x + (width - 1) / 2, y + (height - 1) / 2, size, rotation);
      const { screenX, screenY } = viewGridToScreen(center.x, center.y, 0, 0);
      const cx = screenX + w / 2;
      const cy = screenY + h / 2;
      const residential = RESIDENTIAL_BUILDING_TYPES.has(type) || (landmark?.maxPop ?? 0) > 0;
      const commercial = COMMERCIAL_BUILDING_TYPES.has(type) || landmark?.group === 'commercial';
      const tower = type === 'apartment_high' || type === 'office_high' || landmark?.group === 'skyscraper';
      const span = (width + height) / 2;
      const glow = residential ? sprites.residence : commercial ? sprites.business : sprites.utility;
      const brightness = pseudoRandom(seed, 0);
      const radius = 33 * Math.sqrt(span);
      ctx.globalAlpha = intensity * (0.74 + brightness * 0.26);
      ctx.drawImage(glow, cx - radius, cy - radius * (tower ? 1.3 : 0.85), radius * 2, radius * (tower ? 1.9 : 1.35));

      // Keep isolated service beacons and sparse occupied windows legible at
      // map scale. Use restrained, smaller points on close-up facades.
      const beacon = type === 'police_station' ? sprites.blue
        : type === 'hospital' || type === 'fire_station' ? sprites.red
        : lamp || type === 'lighthouse' || type === 'power_plant' ? sprites.warm
        : null;
      if (beacon) {
        const r = Math.max(pointRadius, 10);
        ctx.drawImage(beacon, cx - r, cy - h * 0.4 - r, r * 2, r * 2);
      } else if (residential || commercial) {
        const count = tower ? (reduced ? 2 : 5) : span > 1 && !reduced ? 3 : 1;
        const color = commercial && brightness > 0.3 ? sprites.cool : sprites.warm;
        for (let i = 0; i < count; i++) {
          if (pseudoRandom(seed, i + 3) > (residential ? 0.54 : 0.73)) continue;
          const dx = (pseudoRandom(seed, i + 10) - 0.5) * 18 * span;
          const dy = (tower ? (i + 1) * 8 : 5 + i * 4) + Math.abs(dx) * h / w;
          ctx.drawImage(color, cx + dx - pointRadius, cy - dy - pointRadius, 2 * pointRadius, 2 * pointRadius);
        }
      }
    }
  }
}

export function useLightingSystem(config: LightingSystemConfig): React.CSSProperties {
  const {
    canvasRef, grid, visualHour, offset, zoom, canvasWidth, canvasHeight,
    isMobile, isPanning, viewRotation = 0,
  } = config;
  const darkness = getDarkness(visualHour);
  const night = darkness > 0;
  const ambient = getAmbientColor(visualHour);
  const litGrid = night ? grid : null;
  const camera = night ? offset : null;
  const cameraZoom = night ? zoom : 1;
  const reduced = night && (isMobile || isPanning || zoom < 0.4);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !canvasWidth || !canvasHeight) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const vcx = canvasWidth / 2;
    const vcy = canvasHeight / 2;
    const vignette = ctx.createRadialGradient(
      vcx, vcy, Math.min(canvasWidth, canvasHeight) * 0.46,
      vcx, vcy, Math.hypot(canvasWidth, canvasHeight) * 0.6
    );
    vignette.addColorStop(0, 'rgba(24, 34, 54, 0)');
    vignette.addColorStop(0.72, 'rgba(24, 34, 54, 0.065)');
    vignette.addColorStop(1, 'rgba(24, 34, 54, 0.25)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    if (!litGrid || !camera) return;
    const dpr = window.devicePixelRatio || 1;
    const scale = dpr * cameraZoom;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, camera.x * dpr, camera.y * dpr);
    drawLights(ctx, litGrid, normalizeViewRotation(viewRotation), camera, scale, cameraZoom, darkness, reduced);
    ctx.restore();
  }, [canvasRef, canvasWidth, canvasHeight, litGrid, camera, cameraZoom, darkness, reduced, viewRotation]);

  // Hard-light below middle gray multiplies the scene by twice the channel value.
  // Interpolate behind the transparent lamp canvas without redrawing the city each frame.
  return {
    mixBlendMode: 'hard-light',
    backgroundColor: `rgb(${ambient.r / 2}, ${ambient.g / 2}, ${ambient.b / 2})`,
    transition: `background-color ${config.tickIntervalMs || 500}ms linear`,
  };
}
