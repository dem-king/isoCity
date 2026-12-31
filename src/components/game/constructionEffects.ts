/**
 * Construction effects — animated overlay for buildings under construction.
 *
 * The static sprite sheets only contain a single "under construction" pose, so
 * a freshly placed building sat silently on its dirt plot until it finished
 * (progress was only visible in the side panel). This module draws 60fps
 * activity on top of every active site on the air canvas:
 *
 *   - Foundation phase (< 40%): piling rig hammering, growing dirt heaps,
 *     drifting dust, a roaming worker and an animated hazard-tape border.
 *   - Structure phase (40-100%): tower crane slewing + hoisting a load,
 *     welding spark bursts, dust, a worker and the same hazard-tape border.
 *   - Both phases: a floating progress badge ("施工中 xx%") with a fill bar so
 *     progress is readable directly on the map, not only in the panel.
 *
 * The renderer is a pure function (`renderConstructionOverlay`) so it can be
 * driven both by the game loop and by standalone preview harnesses.
 */

import { speedMultiplierFor } from './speedMultiplier';
import { useCallback } from 'react';
import { BuildingType, Tile } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import { WorldRenderState, TILE_WIDTH, TILE_HEIGHT } from './types';
import { getViewRotation, worldToView } from './viewRotation';
import { viewGridToScreen } from './utils';

// ============================================================================
// Types
// ============================================================================

/** A building footprint that is currently under construction (world coords). */
export interface ConstructionSite {
  /** World-space origin tile of the building footprint */
  x: number;
  y: number;
  type: BuildingType;
  /** Footprint size in world tiles */
  w: number;
  h: number;
  /** Deterministic per-site seed in [0, 1) used to desynchronise animations */
  seed: number;
}

export interface ConstructionSystemRefs {
  sitesRef: React.MutableRefObject<ConstructionSite[]>;
  animTimeRef: React.MutableRefObject<number>;
  lastScanRef: React.MutableRefObject<number>;
}

export interface ConstructionSystemState {
  worldStateRef: React.MutableRefObject<WorldRenderState>;
  isMobile: boolean;
}

export interface RenderConstructionOverlayOptions {
  grid: Tile[][];
  gridSize: number;
  sites: ConstructionSite[];
  /** Animated clock in seconds (frozen while the game is paused) */
  animTime: number;
  offset: { x: number; y: number };
  zoom: number;
  isMobile: boolean;
}

// ============================================================================
// Constants
// ============================================================================

/** How often the site list is rebuilt from the grid (ms) */
const SCAN_INTERVAL_MS = 250;
/** Progress (%) at which foundation work hands over to the structure phase — must match CanvasIsometricGrid */
const FOUNDATION_PHASE_END = 40;
/** Below this zoom only the compact progress bar is drawn */
const MIN_DETAIL_ZOOM = 0.5;
/** Below this zoom the overlay is skipped entirely */
const MIN_RENDER_ZOOM = 0.28;
/** Estimated height of a construction sprite above the plot, per max footprint span (world px) */
const STRUCTURE_HEIGHT_PER_SPAN = 46;

const BADGE_FONT_STACK = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';

// ============================================================================
// Small math / path helpers
// ============================================================================

function fract(value: number): number {
  return value - Math.floor(value);
}

function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// ============================================================================
// Site scanning
// ============================================================================

/** Rebuild the list of active construction sites from the world grid (reuses `out`). */
export function scanForConstructionSites(grid: Tile[][], gridSize: number, out: ConstructionSite[]): void {
  out.length = 0;
  for (let y = 0; y < gridSize; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < gridSize; x++) {
      const building = row[x]?.building;
      if (!building) continue;
      const progress = building.constructionProgress;
      if (progress === undefined || progress >= 100) continue;
      const size = getBuildingSize(building.type);
      out.push({
        x,
        y,
        type: building.type,
        w: size.width,
        h: size.height,
        seed: hash01(x * 12.9898 + y * 78.233),
      });
    }
  }
}

// ============================================================================
// Geometry
// ============================================================================

interface Point {
  x: number;
  y: number;
}

interface SiteDiamond {
  top: Point;
  right: Point;
  bottom: Point;
  left: Point;
  centerX: number;
  centerY: number;
}

/**
 * Screen-space corners of a building footprint's isometric diamond.
 * Handles 90° view rotations by mapping the world corners into view space first.
 */
function getFootprintDiamond(
  site: ConstructionSite,
  gridSize: number,
  rotation: ReturnType<typeof getViewRotation>
): SiteDiamond {
  const c0 = worldToView(site.x, site.y, gridSize, rotation);
  const c1 = worldToView(site.x + site.w - 1, site.y, gridSize, rotation);
  const c2 = worldToView(site.x + site.w - 1, site.y + site.h - 1, gridSize, rotation);
  const c3 = worldToView(site.x, site.y + site.h - 1, gridSize, rotation);

  const minVx = Math.min(c0.x, c1.x, c2.x, c3.x);
  const maxVx = Math.max(c0.x, c1.x, c2.x, c3.x);
  const minVy = Math.min(c0.y, c1.y, c2.y, c3.y);
  const maxVy = Math.max(c0.y, c1.y, c2.y, c3.y);

  const a = viewGridToScreen(minVx, minVy, 0, 0);
  const b = viewGridToScreen(maxVx, minVy, 0, 0);
  const c = viewGridToScreen(maxVx, maxVy, 0, 0);
  const d = viewGridToScreen(minVx, maxVy, 0, 0);

  const top = { x: a.screenX + TILE_WIDTH / 2, y: a.screenY };
  const right = { x: b.screenX + TILE_WIDTH, y: b.screenY + TILE_HEIGHT / 2 };
  const bottom = { x: c.screenX + TILE_WIDTH / 2, y: c.screenY + TILE_HEIGHT };
  const left = { x: d.screenX, y: d.screenY + TILE_HEIGHT / 2 };

  return {
    top,
    right,
    bottom,
    left,
    centerX: (top.x + bottom.x) / 2,
    centerY: (top.y + bottom.y) / 2,
  };
}

// ============================================================================
// Plot marking
// ============================================================================

/** Pulsing ground tint + marching hazard-tape border around the footprint. */
function drawPlotHazard(
  ctx: CanvasRenderingContext2D,
  diamond: SiteDiamond,
  px: number,
  animTime: number,
  seed: number,
  pulse: number
): void {
  ctx.beginPath();
  ctx.moveTo(diamond.top.x, diamond.top.y);
  ctx.lineTo(diamond.right.x, diamond.right.y);
  ctx.lineTo(diamond.bottom.x, diamond.bottom.y);
  ctx.lineTo(diamond.left.x, diamond.left.y);
  ctx.closePath();

  // Soft amber wash that breathes slowly
  ctx.fillStyle = `rgba(255, 179, 38, ${(0.05 + 0.075 * pulse).toFixed(3)})`;
  ctx.fill();

  // Dark underlay keeps the tape readable on dirt, grass and pavement alike
  ctx.strokeStyle = 'rgba(20, 14, 4, 0.32)';
  ctx.lineWidth = 4 * px;
  ctx.stroke();

  // Marching amber dashes
  const dash = 7 * px;
  const gap = 5 * px;
  const period = dash + gap;
  ctx.strokeStyle = `rgba(255, 200, 70, ${(0.72 + 0.28 * pulse).toFixed(3)})`;
  ctx.lineWidth = 2 * px;
  ctx.setLineDash([dash, gap]);
  ctx.lineDashOffset = -((animTime * 26 * px + seed * 37) % period);
  ctx.stroke();
  ctx.setLineDash([]);
}

// ============================================================================
// Foundation phase (< 40%)
// ============================================================================

function drawDirtHeap(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  // Contact shadow
  ctx.fillStyle = 'rgba(44, 28, 8, 0.34)';
  ctx.beginPath();
  ctx.ellipse(x, y + 1.6, 11 * scale, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shaded flank
  ctx.fillStyle = '#8f6636';
  ctx.beginPath();
  ctx.ellipse(x, y, 10 * scale, 4.6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Sunlit crown
  ctx.fillStyle = '#d2a870';
  ctx.beginPath();
  ctx.ellipse(x - 1.4 * scale, y - 1.7 * scale, 7 * scale, 3.2 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Highlight pebble
  ctx.fillStyle = '#ecc78f';
  ctx.beginPath();
  ctx.ellipse(x - 2.6 * scale, y - 2.6 * scale, 3 * scale, 1.3 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPilingRig(
  ctx: CanvasRenderingContext2D,
  diamond: SiteDiamond,
  animTime: number,
  seed: number,
  span: number,
  highQuality: boolean
): void {
  const halfW = (diamond.right.x - diamond.left.x) / 2;
  const baseX = diamond.centerX + (hash01(seed * 11.3) - 0.5) * halfW * 0.3;
  const baseY = diamond.centerY + 5 - (hash01(seed * 7.9) - 0.5) * 4;
  const mastH = 36 + span * 6;
  const topY = baseY - mastH;

  // Hammer cycle: slow hoist, fast gravity drop, impact at cycle wrap
  const cycle = fract(animTime * 0.9 + seed * 5.3);
  let lift: number;
  if (cycle < 0.62) {
    const rise = cycle / 0.62;
    lift = 1 - (1 - rise) * (1 - rise);
  } else {
    const drop = (cycle - 0.62) / 0.38;
    lift = 1 - drop * drop;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(20, 12, 2, 0.22)';
  ctx.beginPath();
  ctx.ellipse(baseX, baseY + 1.5, 17, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crawler base pad
  ctx.fillStyle = '#3f3f46';
  ctx.beginPath();
  ctx.ellipse(baseX, baseY, 12, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.ellipse(baseX, baseY - 1.6, 9, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.ellipse(baseX + 3, baseY + 0.4, 4.5, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mast — dark outline, amber rails, diagonal lattice braces
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(baseX - 4, baseY - 1);
  ctx.lineTo(baseX - 4, topY);
  ctx.moveTo(baseX + 4, baseY - 1);
  ctx.lineTo(baseX + 4, topY);
  ctx.stroke();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(baseX - 4, baseY - 1);
  ctx.lineTo(baseX - 4, topY);
  ctx.stroke();
  ctx.strokeStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(baseX + 4, baseY - 1);
  ctx.lineTo(baseX + 4, topY);
  ctx.stroke();

  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const rungStep = 8;
  for (let y = baseY - 6; y - rungStep > topY + 3; y -= rungStep) {
    ctx.moveTo(baseX - 4, y);
    ctx.lineTo(baseX + 4, y - rungStep / 2);
    ctx.lineTo(baseX - 4, y - rungStep);
  }
  ctx.stroke();

  // Top cap + pulley
  ctx.fillStyle = '#78350f';
  ctx.fillRect(baseX - 7, topY - 2, 14, 3);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(baseX - 6, topY - 5.5, 12, 3);
  ctx.fillStyle = '#27272a';
  ctx.beginPath();
  ctx.arc(baseX, topY - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a1a1aa';
  ctx.beginPath();
  ctx.arc(baseX, topY - 1, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Hoist cable + hammer weight
  const travel = mastH - 24;
  const hammerY = baseY - 11 - lift * travel;
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(baseX, topY);
  ctx.lineTo(baseX, hammerY - 8);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.fillRect(baseX - 6, hammerY - 8, 12, 15);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(baseX - 6, hammerY - 8, 4.2, 15);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(baseX + 2, hammerY - 8, 4, 15);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(baseX - 6, hammerY - 8, 12, 2.4);
  ctx.fillRect(baseX - 6, hammerY + 4.6, 12, 2);

  // Blinking beacon on top of the mast
  const blink = 0.5 + 0.5 * Math.sin(animTime * 5.5 + seed * 4.1);
  if (blink > 0.55) {
    ctx.fillStyle = `rgba(255, 90, 60, ${((blink - 0.55) * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(baseX, topY - 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(255, 86, 68, ${(0.4 + 0.6 * blink).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(baseX, topY - 8, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Impact dust burst right after the hammer lands (start of a new cycle)
  if (cycle < 0.2) {
    const p = cycle / 0.2;
    const ease = 1 - (1 - p) * (1 - p);
    ctx.strokeStyle = `rgba(228, 206, 172, ${((1 - p) * 0.6).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(baseX, baseY + 2, 8 + ease * 20, 4 + ease * 9, 0, 0, Math.PI * 2);
    ctx.stroke();

    const puffCount = highQuality ? 5 : 3;
    for (let i = 0; i < puffCount; i++) {
      const ang = (i / puffCount) * Math.PI * 2 + hash01(seed * 5 + i) * 1.4;
      const speed = 8 + hash01(seed * 9 + i * 3.1) * 13;
      const puffX = baseX + Math.cos(ang) * speed * ease;
      const puffY = baseY + 2 + Math.sin(ang) * speed * ease * 0.45 - Math.sin(p * Math.PI) * 8;
      ctx.fillStyle = `rgba(214, 188, 150, ${((1 - p) * 0.55).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(puffX, puffY, 2 + ease * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ============================================================================
// Shared ambient dust
// ============================================================================

function drawDustPuffs(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  animTime: number,
  seed: number,
  rgb: string,
  count: number,
  rate: number,
  riseHeight: number,
  spread: number
): void {
  for (let i = 0; i < count; i++) {
    const phase = fract(animTime * rate + seed * 4.7 + i / count);
    const fade = Math.sin(phase * Math.PI);
    if (fade <= 0.02) continue;
    const x = originX + (hash01(seed * 31 + i * 17.3) - 0.5) * spread + phase * (6 + hash01(seed + i) * 8);
    const y = originY - phase * riseHeight;
    const r = 2.2 + phase * 4.8;
    ctx.fillStyle = `rgba(${rgb}, ${(fade * 0.4).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ============================================================================
// Structure phase (40-100%)
// ============================================================================

/** Tower crane: lattice mast, slewing jib, travelling trolley and a hoisted beam. */
function drawTowerCrane(
  ctx: CanvasRenderingContext2D,
  diamond: SiteDiamond,
  animTime: number,
  seed: number,
  span: number,
  structureT: number
): void {
  // Mast stands near the left (west) corner of the plot so it stays clear of
  // the floating badge and reads beside the rising structure
  const inset = 0.28;
  const mastX = diamond.left.x + (diamond.centerX - diamond.left.x) * inset;
  const mastBaseY = diamond.left.y + (diamond.centerY - diamond.left.y) * inset + 2;
  const mastH = 50 + span * 8 + structureT * 20;
  const mastTopY = mastBaseY - mastH;

  const angle = animTime * 0.36 + seed * 6.283;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const isoY = 0.42;
  const jibLen = 36 + span * 11;
  const counterLen = jibLen * 0.34;

  // Ground shadow + base pad
  ctx.fillStyle = 'rgba(15, 10, 2, 0.22)';
  ctx.beginPath();
  ctx.ellipse(mastX + 2, mastBaseY + 1.5, 10, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#44403c';
  ctx.fillRect(mastX - 7, mastBaseY - 3, 14, 4.2);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(mastX - 7, mastBaseY - 3, 14, 1.4);

  // Mast — dark outline, yellow rails, lattice braces
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(mastX - 3, mastBaseY - 2);
  ctx.lineTo(mastX - 3, mastTopY);
  ctx.moveTo(mastX + 3, mastBaseY - 2);
  ctx.lineTo(mastX + 3, mastTopY);
  ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(mastX - 3, mastBaseY - 2);
  ctx.lineTo(mastX - 3, mastTopY);
  ctx.stroke();
  ctx.strokeStyle = '#eab308';
  ctx.beginPath();
  ctx.moveTo(mastX + 3, mastBaseY - 2);
  ctx.lineTo(mastX + 3, mastTopY);
  ctx.stroke();

  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const rungStep = 8;
  for (let y = mastBaseY - 6; y - rungStep > mastTopY + 2; y -= rungStep) {
    ctx.moveTo(mastX - 3, y);
    ctx.lineTo(mastX + 3, y - rungStep / 2);
    ctx.lineTo(mastX - 3, y - rungStep);
  }
  ctx.stroke();

  // Slewing geometry
  const jx = mastX + cosA * jibLen;
  const jy = mastTopY + sinA * jibLen * isoY;
  const cjx = mastX - cosA * counterLen;
  const cjy = mastTopY - sinA * counterLen * isoY;
  const apexY = mastTopY - 13;

  // Tie cables from the tower peak
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mastX, apexY);
  ctx.lineTo(jx, jy - 1);
  ctx.moveTo(mastX, apexY);
  ctx.lineTo(cjx, cjy - 1);
  ctx.stroke();

  // Tower peak (A-frame)
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mastX - 4, mastTopY);
  ctx.lineTo(mastX, apexY);
  ctx.lineTo(mastX + 4, mastTopY);
  ctx.stroke();

  // Counter-jib
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(mastX, mastTopY + 1.2);
  ctx.lineTo(cjx, cjy + 1.2);
  ctx.stroke();
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(mastX, mastTopY);
  ctx.lineTo(cjx, cjy);
  ctx.stroke();

  // Counterweight
  const cwX = mastX - cosA * counterLen * 0.82;
  const cwY = mastTopY - sinA * counterLen * isoY * 0.82;
  ctx.fillStyle = '#44403c';
  ctx.fillRect(cwX - 4.5, cwY, 9, 7.5);
  ctx.fillStyle = '#78716c';
  ctx.fillRect(cwX - 4.5, cwY, 9, 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(cwX - 4.5, cwY, 9, 7.5);

  // Main jib — outline, yellow body, bright top edge
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(mastX, mastTopY + 1.2);
  ctx.lineTo(jx, jy + 1.2);
  ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(mastX, mastTopY);
  ctx.lineTo(jx, jy);
  ctx.stroke();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mastX, mastTopY - 1);
  ctx.lineTo(jx, jy - 1);
  ctx.stroke();
  ctx.lineCap = 'butt';

  // Trolley rolling along the jib
  const trolleyT = 0.34 + 0.42 * (0.5 + 0.5 * Math.sin(animTime * 0.5 + seed * 9.7));
  const trX = mastX + (jx - mastX) * trolleyT;
  const trY = mastTopY + (jy - mastTopY) * trolleyT;
  ctx.fillStyle = '#334155';
  ctx.fillRect(trX - 3, trY - 1.6, 6, 4.6);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(trX - 2, trY - 1.2, 4, 1.8);

  // Hoist cable + load
  const hookLen = 9 + (0.5 + 0.5 * Math.sin(animTime * 0.8 + seed * 4.1)) * (16 + span * 4);
  const hy = trY + hookLen;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(trX, trY + 2);
  ctx.lineTo(trX, hy);
  ctx.stroke();

  if (hookLen > 17) {
    // Suspended steel beam swaying slightly
    const swing = Math.sin(animTime * 2.1 + seed * 8) * 0.14;
    ctx.save();
    ctx.translate(trX, hy);
    ctx.rotate(swing);
    ctx.fillStyle = '#7c5a3a';
    ctx.fillRect(-5, 0, 10, 5);
    ctx.fillStyle = '#a9825a';
    ctx.fillRect(-5, 0, 10, 1.8);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-5, 0, 10, 5);
    ctx.restore();
  } else {
    // Empty hook
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(trX, hy + 2, 2.2, -Math.PI * 0.15, Math.PI * 1.05);
    ctx.stroke();
  }

  // Red aviation beacon at the tower peak
  const blink = 0.5 + 0.5 * Math.sin(animTime * 4.6 + seed * 3.3);
  if (blink > 0.55) {
    ctx.fillStyle = `rgba(255, 80, 60, ${((blink - 0.55) * 0.5).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mastX, apexY, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(255, 86, 68, ${(0.4 + 0.6 * blink).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(mastX, apexY, 2.1, 0, Math.PI * 2);
  ctx.fill();
}

/** Short welding spark bursts flickering on the rising structure. */
function drawWeldingSparks(
  ctx: CanvasRenderingContext2D,
  diamond: SiteDiamond,
  animTime: number,
  seed: number,
  span: number,
  count: number,
  highQuality: boolean
): void {
  const halfW = (diamond.right.x - diamond.left.x) / 2;
  const halfH = (diamond.bottom.y - diamond.top.y) / 2;

  for (let k = 0; k < count; k++) {
    const cycleLen = 1.15 + hash01(seed * 3.1 + k * 5.7) * 0.9;
    const phaseOffset = hash01(seed * 7.3 + k * 2.9);
    const localT = fract(animTime / cycleLen + phaseOffset);
    const activeWindow = 0.24;
    if (localT > activeWindow) continue;

    const p = localT / activeWindow;
    const intensity = Math.sin(p * Math.PI);
    const fade = 1 - p;

    // Emitter position: somewhere on the structure above the plot centre
    const ex = diamond.centerX + (hash01(seed * 13.7 + k * 9.1) - 0.5) * halfW * 1.05;
    const ey = diamond.centerY - halfH * 0.35 - hash01(seed * 5.9 + k * 4.3) * (18 + span * 8);

    // Soft flash lighting up the scaffold
    ctx.fillStyle = `rgba(253, 224, 71, ${(0.22 * intensity).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ex, ey, 13 + 5 * intensity, 0, Math.PI * 2);
    ctx.fill();

    // White-hot core
    ctx.fillStyle = `rgba(255, 251, 235, ${(0.95 * fade).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ex, ey, 2.6 + 1.2 * intensity, 0, Math.PI * 2);
    ctx.fill();

    // Radiating streaks
    const rayCount = highQuality ? 7 : 4;
    ctx.strokeStyle = `rgba(253, 186, 116, ${(0.85 * fade).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let r = 0; r < rayCount; r++) {
      const a = hash01(seed * 17 + k * 7 + r * 3.3) * Math.PI * 2;
      const inner = 3 + intensity * 2;
      const outer = inner + 4 + hash01(seed + r * 5.1 + k) * 9 * intensity;
      ctx.moveTo(ex + Math.cos(a) * inner, ey + Math.sin(a) * inner * 0.9);
      ctx.lineTo(ex + Math.cos(a) * outer, ey + Math.sin(a) * outer * 0.9);
    }
    ctx.stroke();

    // Glowing embers arc out and fall
    const emberCount = highQuality ? 6 : 3;
    for (let e = 0; e < emberCount; e++) {
      const a = hash01(seed * 23.1 + k * 11.7 + e * 4.9) * Math.PI * 2;
      const speed = 8 + hash01(seed * 3.3 + e * 6.1 + k * 2.2) * 16;
      const emberX = ex + Math.cos(a) * speed * p;
      const emberY = ey + Math.sin(a) * speed * p * 0.8 + 26 * p * p;
      ctx.fillStyle =
        e % 2 === 0
          ? `rgba(254, 240, 138, ${fade.toFixed(3)})`
          : `rgba(251, 146, 60, ${fade.toFixed(3)})`;
      ctx.fillRect(emberX - 1.1, emberY - 1.1, 2.2, 2.2);
    }
  }
}

// ============================================================================
// Workers
// ============================================================================

/** Tiny hard-hatted worker pacing along the front edge of the plot. */
function drawSiteWorker(
  ctx: CanvasRenderingContext2D,
  diamond: SiteDiamond,
  animTime: number,
  seed: number,
  phaseShift: number
): void {
  const halfW = (diamond.right.x - diamond.left.x) / 2;
  const halfH = (diamond.bottom.y - diamond.top.y) / 2;
  const walk = Math.sin(animTime * 0.55 + seed * 6.1 + phaseShift);
  const wx = diamond.centerX + walk * halfW * 0.52;
  const wy = diamond.centerY + halfH * 0.5 + walk * halfW * 0.52 * (TILE_HEIGHT / TILE_WIDTH);
  const step = Math.sin(animTime * 8.5 + seed * 5 + phaseShift);
  const bob = Math.abs(Math.cos(animTime * 8.5 + seed * 5 + phaseShift)) * 0.9;

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 10, 2, 0.25)';
  ctx.beginPath();
  ctx.ellipse(wx, wy + 0.5, 3.6, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(wx - 1.2, wy - 4.5 - bob);
  ctx.lineTo(wx - 1.2 + step * 1.6, wy);
  ctx.moveTo(wx + 1.2, wy - 4.5 - bob);
  ctx.lineTo(wx + 1.2 - step * 1.6, wy);
  ctx.stroke();

  // Hi-vis vest
  ctx.fillStyle = '#f97316';
  ctx.fillRect(wx - 2.4, wy - 9.6 - bob, 4.8, 5.4);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(wx - 2.4, wy - 7.6 - bob, 4.8, 1);
  ctx.fillStyle = '#c2410c';
  ctx.fillRect(wx + 0.6, wy - 9.6 - bob, 1.8, 5.4);

  // Head + hard hat
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(wx, wy - 11.8 - bob, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(wx, wy - 12.4 - bob, 2.4, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(wx - 3.1, wy - 12.7 - bob, 6.2, 1.1);
}

// ============================================================================
// Progress badge
// ============================================================================

/**
 * Floating progress pill anchored above the site. Sizes are in screen pixels
 * (counter-scaled by zoom) so the label stays legible at every zoom level.
 */
function drawProgressBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  anchorY: number,
  px: number,
  animTime: number,
  seed: number,
  progress: number,
  compact: boolean
): void {
  const bob = Math.sin(animTime * 2.1 + seed * 6.1) * 2 * px;
  const ratio = Math.max(0, Math.min(1, progress / 100));

  if (compact) {
    // Compact bar-only marker for zoomed-out views
    const W = 48;
    const H = 7;
    const top = anchorY + bob - H * px;
    const left = cx - (W * px) / 2;
    roundedRectPath(ctx, left, top, W * px, H * px, 3.5 * px);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
    ctx.lineWidth = 1 * px;
    ctx.stroke();
    const innerW = Math.max(2 * px, (W - 2) * px * ratio);
    roundedRectPath(ctx, left + 1 * px, top + 1 * px, innerW, (H - 2) * px, 2.5 * px);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    return;
  }

  const W = 84;
  const H = 18;
  const BAR_H = 4;
  const GAP = 3;
  const totalH = H + GAP + BAR_H;

  const top = anchorY + bob - totalH * px;
  const left = cx - (W * px) / 2;
  const centerY = top + (H * px) / 2;

  // Pill background
  roundedRectPath(ctx, left, top, W * px, H * px, 5 * px);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.lineWidth = 1 * px;
  ctx.stroke();

  // Swinging hammer icon
  ctx.save();
  ctx.translate(left + 10.5 * px, centerY + 3.4 * px);
  ctx.rotate(Math.sin(animTime * 6.5 + seed * 4.7) * 0.55 - 0.35);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(-1 * px, -5.4 * px, 2 * px, 10 * px);
  ctx.fillStyle = '#e5e7eb';
  ctx.beginPath();
  ctx.moveTo(-5 * px, -8 * px);
  ctx.lineTo(5 * px, -8 * px);
  ctx.lineTo(4 * px, -3.4 * px);
  ctx.lineTo(-4 * px, -3.4 * px);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(-4 * px, -4.6 * px, 8 * px, 1.2 * px);
  ctx.restore();

  // Label
  ctx.font = `600 ${11 * px}px ${BADGE_FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText(`施工中 ${Math.floor(progress)}%`, left + 20 * px, centerY + 0.5 * px);

  // Progress bar
  const barTop = top + (H + GAP) * px;
  const barW = W * px;
  roundedRectPath(ctx, left, barTop, barW, BAR_H * px, 2 * px);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 0.8 * px;
  ctx.stroke();

  const fillW = Math.max(BAR_H * px, barW * ratio);
  roundedRectPath(ctx, left, barTop, fillW, BAR_H * px, 2 * px);
  ctx.fillStyle = '#fbbf24';
  ctx.fill();
  if (fillW > 6 * px) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(left + 2 * px, barTop + 0.8 * px, Math.max(0, fillW - 4 * px), 1 * px);
  }
}

// ============================================================================
// Overlay renderer (pure)
// ============================================================================

/**
 * Draw all animated construction activity for every active site.
 * Expects the air-canvas context in its base (untransformed) state.
 */
export function renderConstructionOverlay(
  ctx: CanvasRenderingContext2D,
  options: RenderConstructionOverlayOptions
): void {
  const { grid, gridSize, sites, animTime, offset, zoom, isMobile } = options;
  if (!grid || gridSize <= 0 || sites.length === 0 || zoom < MIN_RENDER_ZOOM) return;

  const canvas = ctx.canvas;
  const dpr = window.devicePixelRatio || 1;
  const px = 1 / zoom;

  ctx.save();
  ctx.scale(dpr * zoom, dpr * zoom);
  ctx.translate(offset.x / zoom, offset.y / zoom);
  ctx.lineJoin = 'round';

  const viewWidth = canvas.width / (dpr * zoom);
  const viewHeight = canvas.height / (dpr * zoom);
  const viewLeft = -offset.x / zoom - 140;
  const viewRight = viewWidth - offset.x / zoom + 140;
  const viewTop = -offset.y / zoom - 260;
  const viewBottom = viewHeight - offset.y / zoom + 160;

  const detailed = zoom >= MIN_DETAIL_ZOOM;
  const highQuality = detailed && !isMobile;
  const rotation = getViewRotation();

  for (let i = 0; i < sites.length; i++) {
    const site = sites[i];
    const building = grid[site.y]?.[site.x]?.building;
    if (!building || building.type !== site.type) continue;
    const progress = building.constructionProgress;
    if (progress === undefined || progress >= 100) continue;

    const diamond = getFootprintDiamond(site, gridSize, rotation);

    // Viewport culling (generous margins for cranes and badges)
    if (
      diamond.right.x < viewLeft ||
      diamond.left.x > viewRight ||
      diamond.bottom.y < viewTop ||
      diamond.top.y > viewBottom
    ) {
      continue;
    }

    const seed = site.seed;
    const span = Math.max(site.w, site.h);
    const isFoundation = progress < FOUNDATION_PHASE_END;
    const structureT = Math.min(1, Math.max(0, (progress - FOUNDATION_PHASE_END) / (100 - FOUNDATION_PHASE_END)));
    const pulse = 0.5 + 0.5 * Math.sin(animTime * 2.4 + seed * 6.283);
    const halfWidth = (diamond.right.x - diamond.left.x) / 2;
    const halfHeight = (diamond.bottom.y - diamond.top.y) / 2;

    // 1) Hazard-taped, pulsing plot border
    drawPlotHazard(ctx, diamond, px, animTime, seed, pulse);

    // 2) Phase-specific animated activity
    if (detailed) {
      if (isFoundation) {
        // Dirt heaps grow as the foundation takes shape
        const heapScale = 0.55 + (progress / FOUNDATION_PHASE_END) * 0.65;
        const heapBob = Math.sin(animTime * 2.4 + seed * 6.283) * 0.04;
        drawDirtHeap(ctx, diamond.centerX - halfWidth * 0.5, diamond.centerY + halfHeight * 0.3, heapScale + heapBob);
        drawDirtHeap(ctx, diamond.centerX + halfWidth * 0.52, diamond.centerY + halfHeight * 0.42, (heapScale + heapBob) * 0.72);
        drawDustPuffs(
          ctx,
          diamond.centerX + 5,
          diamond.centerY - 2,
          animTime,
          seed,
          '214, 188, 150',
          highQuality ? 3 : 2,
          0.36,
          26,
          halfWidth * 0.7
        );
        drawPilingRig(ctx, diamond, animTime, seed, span, highQuality);
        if (highQuality) {
          drawSiteWorker(ctx, diamond, animTime, seed, 0);
        }
      } else {
        drawDustPuffs(
          ctx,
          diamond.centerX - 4,
          diamond.centerY + 4,
          animTime,
          seed + 0.37,
          '205, 200, 188',
          highQuality ? 2 : 1,
          0.3,
          22,
          halfWidth * 0.8
        );
        drawTowerCrane(ctx, diamond, animTime, seed, span, structureT);
        drawWeldingSparks(ctx, diamond, animTime, seed, span, highQuality ? 2 : 1, highQuality);
        if (highQuality) {
          drawSiteWorker(ctx, diamond, animTime, seed, 2.4);
        }
      }
    }

    // 3) Floating progress badge above the site
    if (detailed) {
      // Slightly shrink the badge when zoomed out so it doesn't cover whole blocks
      const badgePx = px * Math.min(1, Math.max(0.82, zoom / 0.8));
      const footprintExtent = (site.w + site.h) * (TILE_HEIGHT / 2);
      const structureLift = isFoundation
        ? 0
        : Math.max(0, span * STRUCTURE_HEIGHT_PER_SPAN - footprintExtent);
      drawProgressBadge(
        ctx,
        diamond.centerX,
        diamond.top.y - structureLift - 8 * badgePx,
        badgePx,
        animTime,
        seed,
        progress,
        false
      );
    } else {
      drawProgressBadge(ctx, diamond.centerX, diamond.top.y - 4 * px, px, animTime, seed, progress, true);
    }
  }

  ctx.restore();
}

// ============================================================================
// React hook
// ============================================================================

/**
 * Drives the construction overlay: keeps the site list in sync with the grid
 * and accumulates the animation clock (frozen while paused, sped up on
 * fast-forward, matching the rest of the traffic/entity systems).
 */
export function useConstructionEffects(
  refs: ConstructionSystemRefs,
  systemState: ConstructionSystemState
) {
  const { sitesRef, animTimeRef, lastScanRef } = refs;
  const { worldStateRef, isMobile } = systemState;

  const updateConstructionEffects = useCallback(
    (delta: number) => {
      const { speed, grid, gridSize } = worldStateRef.current;
      if (grid && gridSize > 0) {
        const now = performance.now();
        if (now - lastScanRef.current >= SCAN_INTERVAL_MS) {
          lastScanRef.current = now;
          scanForConstructionSites(grid, gridSize, sitesRef.current);
        }
      }
      const speedMultiplier = speedMultiplierFor(speed);
      if (speedMultiplier > 0) {
        animTimeRef.current += delta * speedMultiplier;
      }
    },
    [worldStateRef, sitesRef, animTimeRef, lastScanRef]
  );

  const drawConstructionEffects = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      const { grid, gridSize, offset, zoom } = worldStateRef.current;
      if (!grid || gridSize <= 0 || sitesRef.current.length === 0) return;
      renderConstructionOverlay(ctx, {
        grid,
        gridSize,
        sites: sitesRef.current,
        animTime: animTimeRef.current,
        offset,
        zoom,
        isMobile,
      });
    },
    [worldStateRef, sitesRef, animTimeRef, isMobile]
  );

  return { updateConstructionEffects, drawConstructionEffects };
}
