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
  ROAD_GREENERY_MIN_ZOOM,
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

// ---------------------------------------------------------------------------
// Roadside greenery: trees, bushes, flower patches and grass tufts planted in
// the free grass corners of grass-based roads (pedestrian street, cobblestone,
// dirt road, bike lane). Everything is deterministic per tile, cheap enough to
// run every frame, and skipped on junctions so traffic lights / crosswalks
// keep their corners clear.
// ---------------------------------------------------------------------------

type GreeneryRoadType = 'pedestrian_path' | 'cobblestone_road' | 'dirt_road' | 'bike_lane' | 'community_path';

interface GreeneryStyle {
  /** 每格最多几棵乔木 */
  maxTrees: number;
  /** 乔木概率（尚有名额、角落足够开阔时） */
  tree: number;
  /** 灌木概率 */
  bush: number;
  /** 花丛概率 */
  flower: number;
  /** 草簇概率 */
  tuft: number;
  /** 花树（樱花 / 花灌木）替换普通乔木的概率 */
  blossom: number;
  /** 花丛配色 */
  flowers: string[];
}

const GREENERY_STYLE: Record<GreeneryRoadType, GreeneryStyle> = {
  pedestrian_path: {
    maxTrees: 1, tree: 0.36, bush: 0.22, flower: 0.36, tuft: 0.12, blossom: 0.32,
    flowers: ['#f48fb1', '#ffe082', '#ffffff', '#ce93d8', '#ef9a9a', '#ffb74d'],
  },
  cobblestone_road: {
    maxTrees: 1, tree: 0.28, bush: 0.18, flower: 0.32, tuft: 0.26, blossom: 0.22,
    flowers: ['#f48fb1', '#ffe082', '#ffffff', '#ef9a9a', '#ffb74d'],
  },
  bike_lane: {
    maxTrees: 1, tree: 0.3, bush: 0.24, flower: 0.28, tuft: 0.22, blossom: 0.12,
    flowers: ['#ffe082', '#ffffff', '#f48fb1', '#c5e1a5'],
  },
  dirt_road: {
    maxTrees: 1, tree: 0.16, bush: 0.18, flower: 0.2, tuft: 0.48, blossom: 0.08,
    flowers: ['#ffffff', '#ffe082', '#e1bee7'],
  },
  community_path: {
    // 宅间花园步道：花丛与灌木为主，少量花树点缀楼间景观
    maxTrees: 1, tree: 0.32, bush: 0.3, flower: 0.44, tuft: 0.16, blossom: 0.42,
    flowers: ['#f48fb1', '#ffe082', '#ffffff', '#ce93d8', '#ffb74d'],
  },
};

/** 树冠色板：[暗部, 主体, 高光] */
const CANOPY_GREENS: Array<[string, string, string]> = [
  ['#33603a', '#477a45', '#63995a'],
  ['#2f5a3c', '#427a4c', '#5c9c63'],
  ['#3a6334', '#4e8540', '#6aa656'],
];
const CANOPY_BLOSSOM: [string, string, string] = ['#b56b88', '#dc92b0', '#f4c0d5'];

function fillCircle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function fillEllipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 落地投影（让树/灌木贴在地面上） */
function drawGreeneryShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  fillEllipse(ctx, x + 0.5, y + 0.6, rx, ry, 'rgba(18, 32, 16, 0.18)');
}

function drawRoadsideTree(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  scale: number,
  variant: 'round' | 'blossom' | 'cypress',
  gridX: number,
  gridY: number,
  corner: number
): void {
  const sway = (hash01(gridX, gridY, 400 + corner) - 0.5) * 1.6 * scale;
  const trunkH = (variant === 'cypress' ? 3.4 : 5.2) * scale;
  const topX = px + sway;
  const topY = py - trunkH;

  drawGreeneryShadow(ctx, px, py, 4.8 * scale, 2.2 * scale);

  // 树干
  ctx.save();
  ctx.strokeStyle = '#6b4a30';
  ctx.lineWidth = Math.max(1, 1.5 * scale);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.quadraticCurveTo(px + sway * 0.35, py - trunkH * 0.55, topX, topY);
  ctx.stroke();
  ctx.restore();

  const palette = variant === 'blossom'
    ? CANOPY_BLOSSOM
    : CANOPY_GREENS[Math.floor(hash01(gridX, gridY, 420 + corner) * CANOPY_GREENS.length) % CANOPY_GREENS.length];
  const [dark, mid, light] = palette;

  if (variant === 'cypress') {
    // 塔形针叶树：窄椭圆逐层收窄
    fillEllipse(ctx, topX, topY - 4.2 * scale, 2.6 * scale, 5.4 * scale, dark);
    fillEllipse(ctx, topX - 0.4 * scale, topY - 4.8 * scale, 1.9 * scale, 4.2 * scale, mid);
    fillEllipse(ctx, topX - 0.7 * scale, topY - 6.2 * scale, 1.0 * scale, 2.2 * scale, light);
    return;
  }

  // 圆冠乔木：三团深色打底，再叠主体色与高光
  fillCircle(ctx, topX, topY - 1.6 * scale, 4.3 * scale, dark);
  fillCircle(ctx, topX - 2.8 * scale, topY + 0.2 * scale, 2.9 * scale, dark);
  fillCircle(ctx, topX + 2.6 * scale, topY + 0.3 * scale, 2.8 * scale, dark);
  fillCircle(ctx, topX - 0.5 * scale, topY - 2.4 * scale, 3.3 * scale, mid);
  fillCircle(ctx, topX + 1.9 * scale, topY - 0.4 * scale, 2.0 * scale, mid);
  fillCircle(ctx, topX - 1.5 * scale, topY - 3.1 * scale, 1.7 * scale, light);

  if (variant === 'blossom') {
    // 花树：冠上点几粒亮花瓣
    for (let i = 0; i < 4; i++) {
      const a = hash01(gridX, gridY, 440 + corner * 7 + i) * Math.PI * 2;
      const rad = (1.1 + hash01(gridX, gridY, 470 + corner * 7 + i) * 2.3) * scale;
      fillCircle(
        ctx,
        topX + Math.cos(a) * rad,
        topY - 1.8 * scale + Math.sin(a) * rad * 0.8,
        0.7 * scale,
        'rgba(255, 242, 248, 0.9)'
      );
    }
  }
}

function drawRoadsideBush(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  scale: number,
  gridX: number,
  gridY: number,
  salt: number
): void {
  const [dark, mid, light] =
    CANOPY_GREENS[Math.floor(hash01(gridX, gridY, salt) * CANOPY_GREENS.length) % CANOPY_GREENS.length];
  drawGreeneryShadow(ctx, px, py, 4.4 * scale, 1.9 * scale);
  fillEllipse(ctx, px, py - 1.3 * scale, 3.4 * scale, 2.3 * scale, dark);
  fillEllipse(ctx, px - 2.7 * scale, py - 0.7 * scale, 2.3 * scale, 1.7 * scale, dark);
  fillEllipse(ctx, px + 2.6 * scale, py - 0.6 * scale, 2.2 * scale, 1.6 * scale, dark);
  fillEllipse(ctx, px - 0.7 * scale, py - 1.9 * scale, 2.4 * scale, 1.5 * scale, mid);
  fillEllipse(ctx, px + 1.7 * scale, py - 1.3 * scale, 1.6 * scale, 1.2 * scale, mid);
  fillEllipse(ctx, px - 1.2 * scale, py - 2.3 * scale, 1.2 * scale, 0.8 * scale, light);
}

function drawRoadsideFlowers(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  scale: number,
  colors: string[],
  gridX: number,
  gridY: number,
  salt: number
): void {
  // 叶丛底
  fillEllipse(ctx, px, py - 0.7 * scale, 3.0 * scale, 1.6 * scale, 'rgba(66, 110, 58, 0.9)');
  fillEllipse(ctx, px - 1.8 * scale, py - 0.4 * scale, 1.6 * scale, 1.0 * scale, 'rgba(80, 126, 68, 0.85)');
  const count = 4 + Math.floor(hash01(gridX, gridY, salt + 1) * 3);
  const baseColor = Math.floor(hash01(gridX, gridY, salt + 2) * colors.length);
  for (let i = 0; i < count; i++) {
    const ang = hash01(gridX, gridY, salt + 10 + i * 3) * Math.PI * 2;
    const rad = Math.sqrt(hash01(gridX, gridY, salt + 11 + i * 3)) * 2.7 * scale;
    const fx = px + Math.cos(ang) * rad;
    const fy = py - 1.0 * scale + Math.sin(ang) * rad * 0.55;
    const r = (0.85 + hash01(gridX, gridY, salt + 12 + i * 3) * 0.35) * scale;
    fillCircle(ctx, fx, fy, r, colors[(baseColor + (i % 2)) % colors.length]);
    fillCircle(ctx, fx, fy, r * 0.38, 'rgba(122, 86, 44, 0.55)');
  }
}

function drawRoadsideGrass(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  scale: number,
  gridX: number,
  gridY: number,
  salt: number
): void {
  const blades = 4 + Math.floor(hash01(gridX, gridY, salt + 1) * 3);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.9 * scale;
  for (let i = 0; i < blades; i++) {
    const lean = (hash01(gridX, gridY, salt + 10 + i * 3) - 0.5) * 2.8 * scale;
    const len = (2.4 + hash01(gridX, gridY, salt + 11 + i * 3) * 2.4) * scale;
    const bx = px + (hash01(gridX, gridY, salt + 12 + i * 3) - 0.5) * 4.4 * scale;
    const by = py + 0.6 * scale - hash01(gridX, gridY, salt + 13 + i * 3) * 0.8;
    ctx.strokeStyle = i % 2 === 0 ? '#6d9b55' : '#83b268';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + lean * 0.35, by - len * 0.6, bx + lean, by - len);
    ctx.stroke();
  }
  ctx.restore();
}

export interface RoadGreeneryOptions {
  x: number;
  y: number;
  gridX: number;
  gridY: number;
  zoom: number;
  buildingType: string;
  adj: RoadAdjacency4;
}

/**
 * 在草底道路的空闲角落种植绿化：乔木（圆冠 / 花树 / 针叶）、灌木、花丛、草簇。
 * 仅对步行街、鹅卵石路、泥土路、自行车道、宅间步道生效；路口（3+ 连通）交给红绿灯与斑马线。
 */
export function drawRoadGreenery(ctx: CanvasRenderingContext2D, opts: RoadGreeneryOptions): void {
  const { x, y, gridX, gridY, zoom, buildingType, adj } = opts;
  if (zoom < ROAD_GREENERY_MIN_ZOOM) return;
  if (!(buildingType in GREENERY_STYLE)) return;
  const style = GREENERY_STYLE[buildingType as GreeneryRoadType];

  const connections = Number(adj.north) + Number(adj.east) + Number(adj.south) + Number(adj.west);
  if (connections >= 3) return;

  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  const cx = x + w / 2;
  const cy = y + h / 2;

  // 四个角落：顶（北/东）、右（东/南）、底（南/西）、左（西/北）
  const corners: Array<{ a: keyof RoadAdjacency4; b: keyof RoadAdjacency4; vx: number; vy: number }> = [
    { a: 'north', b: 'east', vx: 0, vy: -h / 2 },
    { a: 'east', b: 'south', vx: w / 2, vy: 0 },
    { a: 'south', b: 'west', vx: 0, vy: h / 2 },
    { a: 'west', b: 'north', vx: -w / 2, vy: 0 },
  ];

  ctx.save();
  let treesLeft = style.maxTrees;
  // 每个地块随机旋转角落顺序，避免所有绿化都堆在同一个角
  const start = Math.floor(hash01(gridX, gridY, 211) * 4);
  for (let n = 0; n < 4; n++) {
    const k = (start + n) % 4;
    const corner = corners[k];
    const freeEdges = Number(!adj[corner.a]) + Number(!adj[corner.b]);
    // 角落越开阔植株越靠外；两条边都连通时只能缩到接近角点
    const reach = freeEdges === 2 ? 0.56 : freeEdges === 1 ? 0.61 : 0.72;
    const px = cx + corner.vx * reach + (hash01(gridX, gridY, 230 + k) - 0.5) * 1.6;
    const py = cy + corner.vy * reach + (hash01(gridX, gridY, 250 + k) - 0.5) * 1.0;

    const roll = hash01(gridX, gridY, 270 + k * 11);
    // 只在比较开阔的角落种大乔木，靠路口的窄角只放花草
    const canTree = treesLeft > 0 && freeEdges >= 1 && roll < style.tree * (freeEdges === 2 ? 1 : 0.72);
    if (canTree) {
      treesLeft--;
      const scale = 0.85 + hash01(gridX, gridY, 300 + k) * 0.3;
      const variantRoll = hash01(gridX, gridY, 320 + k);
      const variant: 'round' | 'blossom' | 'cypress' =
        variantRoll < style.blossom ? 'blossom' : variantRoll > 0.88 ? 'cypress' : 'round';
      drawRoadsideTree(ctx, px, py, scale, variant, gridX, gridY, k);
      // 树下偶尔点缀一小簇花或草
      const under = hash01(gridX, gridY, 340 + k);
      if (under < 0.45) {
        drawRoadsideFlowers(
          ctx,
          px + (hash01(gridX, gridY, 350 + k) - 0.5) * 9,
          py + 2.6,
          0.8,
          style.flowers,
          gridX,
          gridY,
          360 + k * 13
        );
      } else if (under < 0.75) {
        drawRoadsideGrass(ctx, px + (hash01(gridX, gridY, 355 + k) - 0.5) * 9, py + 2.2, 0.9, gridX, gridY, 370 + k * 13);
      }
      continue;
    }

    let r = roll;
    if (r < style.tree) {
      // 本该是树但名额用完或角落太窄 → 降级成灌木 / 花丛
      r = style.tree + hash01(gridX, gridY, 380 + k) * (style.bush + style.flower);
    }
    const bushEnd = style.tree + style.bush;
    const flowerEnd = bushEnd + style.flower;
    const tuftEnd = flowerEnd + style.tuft;
    if (r < bushEnd) {
      drawRoadsideBush(ctx, px, py, 0.85 + hash01(gridX, gridY, 390 + k) * 0.3, gridX, gridY, 500 + k * 7);
    } else if (r < flowerEnd) {
      drawRoadsideFlowers(ctx, px, py, 0.9 + hash01(gridX, gridY, 395 + k) * 0.2, style.flowers, gridX, gridY, 520 + k * 17);
    } else if (r < tuftEnd) {
      drawRoadsideGrass(ctx, px, py, 0.95 + hash01(gridX, gridY, 398 + k) * 0.25, gridX, gridY, 540 + k * 17);
    }
  }
  ctx.restore();
}
