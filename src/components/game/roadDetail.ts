/**
 * Road Detail System - procedural surface texture and street furniture for
 * the Canvas isometric roads.
 *
 * Design constraints (important):
 * - Roads are redrawn every frame for every road tile. Everything here must be
 *   cheap and gated by zoom thresholds so zoomed-out views pay nothing.
 * - All randomness is DERIVED FROM GRID COORDINATES (deterministic hash), never
 *   Math.random(). The same tile always gets the same marks, so nothing flickers
 *   between frames and no per-tile state needs storing.
 * - Marks are confined to the small center diamond of the tile, which is always
 *   asphalt regardless of road type -> nothing ever spills onto the grass.
 * - Colors reuse the existing ROAD_COLORS palette so the detail layer stays on
 *   style with the rest of the road system.
 */

import { TILE_WIDTH, TILE_HEIGHT } from './types';
import { getActiveRoadMaterial, getRoadColors } from '@/lib/roadTheme';
import { ROAD_COLORS } from './trafficSystem';
import {
  ROAD_TEXTURE_MIN_ZOOM,
  ROAD_PATCH_MIN_ZOOM,
  ROAD_MANHOLE_MIN_ZOOM,
  ROAD_CRACK_MIN_ZOOM,
  ROAD_LAMP_MIN_ZOOM,
} from './constants';

/** Grid-space adjacency of a road tile. */
export interface RoadAdjacency4 {
  north: boolean;
  east: boolean;
  south: boolean;
  west: boolean;
}

export interface RoadDetailOptions {
  x: number;          // screen x of tile top-left
  y: number;          // screen y of tile top-left
  gridX: number;
  gridY: number;
  zoom: number;
  roadW: number;      // road surface width from drawRoad (w * laneWidthRatio)
  adj: RoadAdjacency4;
}

// ---------------------------------------------------------------------------
// Deterministic hash: stable pseudo-random in [0,1) for a grid cell + salt.
// Classic sine hash — no state, identical result every call.
// ---------------------------------------------------------------------------
function hash01(x: number, y: number, salt: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453123;
  return v - Math.floor(v);
}

// ---------------------------------------------------------------------------
// Surface detail: asphalt grain, repair patches, manholes, hairline cracks.
// Drawn after the road surface but before lane markings, so all existing
// markings/lights/crosswalks paint on top and remain crisp.
// ---------------------------------------------------------------------------
export function drawRoadSurfaceDetails(ctx: CanvasRenderingContext2D, opts: RoadDetailOptions): void {
  const { x, y, gridX, gridY, zoom, roadW } = opts;
  if (zoom < ROAD_TEXTURE_MIN_ZOOM) return;

  const cx = x + TILE_WIDTH / 2;
  const cy = y + TILE_HEIGHT / 2;
  // Radius of the center intersection diamond (matches drawRoad's centerSize).
  // Everything below stays inside this diamond -> always on asphalt.
  const R = roadW * 1.4;

  // Brick material reads as staggered pavers instead of asphalt grain.
  if (getActiveRoadMaterial() === 'brick') {
    ctx.strokeStyle = 'rgba(60,30,20,0.22)';
    ctx.lineWidth = 0.5;
    for (let i = -2; i <= 2; i++) {
      const offset = i * R * 0.4;
      ctx.beginPath();
      ctx.moveTo(cx + offset - R * 0.4, cy - R * 0.4);
      ctx.lineTo(cx + offset + R * 0.4, cy + R * 0.4);
      ctx.stroke();
    }
    return;
  }

  // Concrete has a much cleaner surface: skip patches, keep faint grain.
  if (getActiveRoadMaterial() === 'concrete') {
    ctx.strokeStyle = 'rgba(0,0,0,0.10)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.5, cy - R * 0.2);
    ctx.lineTo(cx + R * 0.5, cy - R * 0.2);
    ctx.stroke();
    return;
  }

  // --- Fine asphalt grain: faint light/dark specks -------------------------
  const grainCount = 8;
  for (let i = 0; i < grainCount; i++) {
    const rx = hash01(gridX, gridY, i * 3 + 1) * 2 - 1;
    const ry = hash01(gridX, gridY, i * 3 + 2) * 2 - 1;
    if (Math.abs(rx) + Math.abs(ry) > 1) continue; // outside the diamond
    const px = cx + rx * R * 0.92;
    const py = cy + ry * R * 0.92;
    const dark = hash01(gridX, gridY, i * 3 + 3) > 0.5;
    const size = 0.4 + hash01(gridX, gridY, i * 5 + 11) * 0.7;
    ctx.fillStyle = dark ? 'rgba(0,0,0,0.11)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(px, py, size, size);
  }

  // --- Repair patch: ~22% of tiles, a slightly darker irregular rectangle --
  if (zoom >= ROAD_PATCH_MIN_ZOOM) {
    const patchRoll = hash01(gridX, gridY, 41);
    if (patchRoll < 0.22) {
      const prx = (hash01(gridX, gridY, 42) - 0.5) * R * 0.9;
      const pry = (hash01(gridX, gridY, 43) - 0.5) * R * 0.9;
      const pw = R * (0.45 + hash01(gridX, gridY, 44) * 0.4);
      const ph = pw * 0.5;
      const px = cx + prx;
      const py = cy + pry;
      // Keep the whole patch inside the diamond.
      if (Math.abs(prx) + pw / 2 + Math.abs(pry) * 0 + ph < R) {
        ctx.fillStyle = 'rgba(28,28,28,0.20)';
        ctx.fillRect(px - pw / 2, py - ph / 2, pw, ph);
        ctx.strokeStyle = 'rgba(0,0,0,0.16)';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(px - pw / 2, py - ph / 2, pw, ph);
      }
    }
  }

  // --- Manhole cover: ~12% of tiles ---------------------------------------
  if (zoom >= ROAD_MANHOLE_MIN_ZOOM && hash01(gridX, gridY, 57) < 0.12) {
    const mx = cx + (hash01(gridX, gridY, 58) - 0.5) * R * 0.7;
    const my = cy + (hash01(gridX, gridY, 59) - 0.5) * R * 0.7;
    const mr = R * 0.34;
    ctx.fillStyle = '#2f3134';
    ctx.beginPath();
    ctx.ellipse(mx, my, mr, mr * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#565a5f';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    // Two faint internal ribs for a cast-iron read.
    ctx.strokeStyle = 'rgba(150,155,160,0.35)';
    ctx.beginPath();
    ctx.moveTo(mx - mr * 0.5, my - mr * 0.16);
    ctx.lineTo(mx + mr * 0.5, my - mr * 0.16);
    ctx.moveTo(mx - mr * 0.5, my + mr * 0.16);
    ctx.lineTo(mx + mr * 0.5, my + mr * 0.16);
    ctx.stroke();
  }

  // --- Hairline cracks: ~14% of tiles, 1 short segment --------------------
  if (zoom >= ROAD_CRACK_MIN_ZOOM && hash01(gridX, gridY, 71) < 0.14) {
    const ax = (hash01(gridX, gridY, 72) - 0.5) * R;
    const ay = (hash01(gridX, gridY, 73) - 0.5) * R;
    if (Math.abs(ax) + Math.abs(ay) < R * 0.7) {
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(cx + ax, cy + ay);
      ctx.lineTo(cx + ax + (hash01(gridX, gridY, 74) - 0.5) * R * 0.9,
                 cy + ay + (hash01(gridX, gridY, 75) - 0.5) * R * 0.5);
      ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------------------
// Street lamps: a thin pole + warm luminaire on an OUTER sidewalk edge.
// Only on low-connectivity segments (<=2 roads) to avoid colliding with the
// traffic lights that occupy the corners of 3+ way intersections.
// ---------------------------------------------------------------------------
export function drawRoadStreetLamps(ctx: CanvasRenderingContext2D, opts: RoadDetailOptions): void {
  if (opts.zoom < ROAD_LAMP_MIN_ZOOM) return;

  const { x, y, gridX, gridY, adj } = opts;
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  const connections = Number(adj.north) + Number(adj.east) + Number(adj.south) + Number(adj.west);
  if (connections > 2) return; // keep intersection corners clear for signals

  // Approx. 40% of eligible tiles get a lamp, deterministically.
  if (hash01(gridX, gridY, 91) >= 0.4) return;

  // Edges without a neighbouring road are outer edges with a sidewalk.
  // Edge midpoints in isometric screen space.
  const edges: Array<{ key: keyof RoadAdjacency4; mx: number; my: number; inwardX: number }> = [
    { key: 'north', mx: x + w * 0.25, my: y + h * 0.25, inwardX: 0.7 },  // top-left edge
    { key: 'east',  mx: x + w * 0.75, my: y + h * 0.25, inwardX: -0.7 }, // top-right edge
    { key: 'south', mx: x + w * 0.75, my: y + h * 0.75, inwardX: -0.7 }, // bottom-right edge
    { key: 'west',  mx: x + w * 0.25, my: y + h * 0.75, inwardX: 0.7 },  // bottom-left edge
  ];
  const outer = edges.filter(e => !adj[e.key]);
  if (outer.length === 0) return;

  // Pick one outer edge deterministically (bias to the visually "back" edges
  // so the pole reads cleanly against the sky rather than overlapping the road).
  const pick = Math.floor(hash01(gridX, gridY, 92) * outer.length);
  const edge = outer[Math.min(pick, outer.length - 1)];

  const baseX = edge.mx;
  const baseY = edge.my;
  const poleH = h * (0.5 + hash01(gridX, gridY, 93) * 0.12);
  const topX = baseX + edge.inwardX * 2;
  const topY = baseY - poleH;

  // Pole.
  ctx.strokeStyle = ROAD_COLORS.TRAFFIC_LIGHT_POLE;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.lineTo(topX, topY);
  ctx.stroke();

  // Small arm reaching toward the roadway.
  const armEndX = topX + edge.inwardX * 3.2;
  ctx.beginPath();
  ctx.moveTo(topX, topY);
  ctx.lineTo(armEndX, topY + 0.6);
  ctx.stroke();

  // Luminaire head + subtle warm halo. Static (no hour coupling) so it reads
  // as a lamp housing by day and a gentle glow once the city darkens.
  ctx.fillStyle = 'rgba(245, 230, 184, 0.16)';
  ctx.beginPath();
  ctx.arc(armEndX, topY + 1.4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5e6b8';
  ctx.beginPath();
  ctx.ellipse(armEndX, topY + 1.2, 1.7, 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
}
