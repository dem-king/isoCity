import type { BuildingType, Tile } from '@/types/game';
import { getBuildingStylePack } from '@/lib/renderConfig';
import { selectSpriteSource } from './buildingSprite';
import { getGroundEdge, GroundEdge, groundSeed, isLandscapeTree, usesPlazaSurface, type GroundMaterial } from './groundMaterials';
import { drawGroundCurb, drawPavedGround, fillGround } from './pavedGround';
import { getNaturalGrassColor } from './terrain';
import { TILE_HEIGHT as H, TILE_WIDTH as W } from './types';
import { getViewRotation } from './viewRotation';

type Brush = CanvasRenderingContext2D;
type Layer = 'grass' | 'roots' | 'pit' | 'bank' | 'soil';
// Transparent details only. Colour, adjacent roads, zoom and time never enter the cache key.
const patches: Record<Layer, HTMLCanvasElement[]> = { grass: [], roots: [], pit: [], bank: [], soil: [] };

function diamond(ctx: Brush, r: number, color: string, dy = 0) {
  const h = r * H / W;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, dy - h);
  ctx.lineTo(r, dy);
  ctx.lineTo(0, dy + h);
  ctx.lineTo(-r, dy);
  ctx.closePath();
  ctx.fill();
}

function paintPatch(ctx: Brush, layer: Layer, index: number) {
  let seed = groundSeed(index + 1, 23);
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function oval(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function tuft(x: number, y: number, size: number) {
    oval(x, y, 2.4 * size, size * 0.72, 'rgba(24,41,12,.32)');
    for (let i = 0; i < 13; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#3d612c' : i % 3 === 1 ? '#79933c' : '#a4af59';
      const base = x + (rand() - 0.5) * size * 2.7;
      ctx.beginPath();
      ctx.moveTo(base - size * 0.36, y);
      ctx.lineTo(base + (rand() - 0.5) * 4 * size, y - size * (0.6 + rand() * 2.3));
      ctx.lineTo(base + size * 0.36, y);
      ctx.fill();
    }
  }

  if (layer === 'bank') {
    // Generate each edge separately so reeds always grow up, even on the near bank.
    for (let i = 0; i < 70; i++) {
      const t = (i + 2) / 74;
      const x = (t * W / 2 - 1.5) * (index >= 2 ? -1 : 1);
      const y = ((t - 1) * H / 2 + 0.9) * (index === 1 || index === 2 ? -1 : 1);
      oval(x, y, 2 + rand(), 1 + rand(), 'rgba(36,59,39,.14)');
      if (i % 9 === 3) tuft(x - 1, y + 0.8, 0.52 + rand() * 0.65);
    }
    return;
  }
  if (layer === 'grass') {
    for (let i = 0; i < 540; i++) {
      const u = rand(), v = rand();
      const x = (u - v) * W / 2, y = (u + v - 1) * H / 2;
      // Fade the grain into the adjacent meadow rather than ending on a sharp grid line.
      ctx.globalAlpha = Math.min(1, 6 * Math.min(u, v, 1 - u, 1 - v));
      ctx.fillStyle = i % 2 ? 'rgba(24,48,18,.18)' : 'rgba(209,207,110,.16)';
      ctx.fillRect(x, y, 0.22 + rand() * 0.52, 0.17 + rand() * 0.4);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      const a = (i + rand()) * 2 * Math.PI / 3;
      tuft(Math.cos(a) * 15, Math.sin(a) * 8, 0.45 + rand() * 0.51);
    }
    return;
  }

  const pit = layer === 'pit';
  const pond = layer === 'soil';
  const radius = pond ? 21 : pit ? 6.1 : 6.4 + rand() * 1.6;
  if (pit) {
    diamond(ctx, 11.6, '#695b46', 0.65);
    diamond(ctx, 11.6, '#d4c7a6');
    diamond(ctx, 9.5, '#483c29');
    diamond(ctx, 8.8, '#695330', 0.46);
  } else {
    // Irregular mulch rim, with the original grass showing between small clumps.
    oval(0, 0, radius * 1.07, radius * 0.57, 'rgba(54,44,21,.29)');
    for (let i = 0; i < 42; i++) {
      const a = i * Math.PI / 21;
      const r = radius * (0.69 + rand() * 0.18);
      oval(Math.cos(a) * r, Math.sin(a) * r * 0.52, radius * 0.25, radius * 0.14, 'rgba(92,70,37,.62)');
    }
    oval(0, 0, radius * 0.8, radius * 0.4, 'rgba(80,60,35,.85)');
  }
  for (let i = 0; i < (pond ? 245 : 83); i++) {
    const a = rand() * Math.PI * 2, r = radius * Math.sqrt(rand());
    oval(Math.cos(a) * r, Math.sin(a) * r * 0.52, 0.16 + rand() * 0.41, 0.14 + rand() * 0.16,
      i % 2 ? 'rgba(47,32,14,.66)' : 'rgba(199,162,94,.53)');
  }
  for (let i = 0; i < (pit ? 9 : pond ? 11 : 4); i++) {
    const a = i * 2.4 + rand() * 0.8;
    const r = radius * (pit ? 0.85 : 1);
    tuft(Math.cos(a) * r, Math.sin(a) * r * 0.5, 0.59 + rand() * 0.53);
  }
  if (!pond) {
    oval(0, 0.3, 4.1, 1.9, 'rgba(23,18,8,.35)');
    oval(0, 0.3, 2.6, 1.1, 'rgba(14,11,5,.54)');
  }
}

function drawPatch(ctx: Brush, layer: Layer, index: number, x: number, y: number) {
  let canvas = patches[layer][index];
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = W * 5;
    canvas.height = H * 5;
    const pen = canvas.getContext('2d');
    if (!pen) return;
    pen.setTransform(5, 0, 0, 5, canvas.width / 2, canvas.height / 2);
    diamond(pen, W / 2, 'transparent');
    pen.clip();
    paintPatch(pen, layer, index);
    patches[layer][index] = canvas;
  }
  ctx.drawImage(canvas, x, y, W, H);
}

function drawAccess(ctx: Brush, type: BuildingType, side: number, garden: boolean) {
  const post = type === 'lamp_vintage' || type.includes('signpost');
  if (side >= 0 && !post && type !== 'planter_flowers' && type !== 'planter_tower') {
    // Four paving slabs leading from the adjacent path towards the seat or door.
    ctx.save();
    ctx.transform(W / 64, H / 64, -W / 64, H / 64, 0, 0);
    ctx.rotate(side * Math.PI / 2);
    ctx.fillStyle = 'rgba(64,55,35,.46)';
    ctx.fillRect(-3.9, -16, 7.8, 16);
    ctx.fillStyle = '#b7ab91';
    for (let i = 0; i < 4; i++) ctx.fillRect(-3.55, -16 + i * 4, 7.1, 3.64);
    ctx.restore();
  }
  if (garden) return;
  if (type === 'bench_park') {
    // The four feet lie near the ends of the long axis, well beyond a centre pad.
    ctx.transform(W / 64, H / 64, -W / 64, H / 64, 0, 0);
    ctx.fillStyle = '#706754';
    ctx.fillRect(-7.6, -14.6, 15.5, 29.5);
    ctx.fillStyle = '#b7ac97';
    for (let row = 0; row < 5; row++) {
      ctx.fillRect(-7.6, -14.6 + row * 5.84, 7.34, 5.6);
      ctx.fillRect(0, -14.6 + row * 5.84, 7.34, 5.6);
    }
    return;
  }
  const radius = post ? 3.4 : type === 'stone_arch' ? 12 : 7.8;
  diamond(ctx, radius, '#665d4b', 0.6);
  diamond(ctx, radius, '#c6b99f');
  diamond(ctx, radius - 0.6, '#ab9e86');
}

/** Replaces the old full-cell slab. Called after the water pass and before shadows. */
export function drawLotGround(
  ctx: Brush, x: number, y: number, tile: Tile, material: GroundMaterial, edges: number,
  worldX: number, worldY: number, zoom: number,
): void {
  const type = tile.building.type;
  const plaza = usesPlazaSurface(type, edges);
  if (plaza) {
    drawPavedGround(ctx, x, y, 'paving', edges, worldX, worldY, zoom);
    if (zoom >= 0.5 && isLandscapeTree(type)) drawPatch(ctx, 'pit', 0, x, y);
    return;
  }
  // The low-density industrial slot also supplies farms. Match the chosen sprite.
  if (type === 'factory_small' && selectSpriteSource(type, tile.building, worldX, worldY,
    getBuildingStylePack(tile.building.style)).variantType === 'farm') material = 'garden';
  if (material === 'paving' || material === 'wood' || material === 'sand' || material === 'concrete') {
    drawPavedGround(ctx, x, y, material, edges, worldX, worldY, zoom);
    return;
  }

  fillGround(ctx, x, y, getNaturalGrassColor(tile.x, tile.y), zoom);
  if (zoom < 0.5) return;
  const variant = groundSeed(worldX, worldY) & 7;
  if (zoom >= 0.8) drawPatch(ctx, 'grass', variant, x, y);
  let access = -1;
  const rotation = getViewRotation();
  for (let i = 0; i < 4; i++) {
    // Prefer a path over a road, breaking ties in a stable world direction.
    const side = (i + rotation) % 4;
    const edge = getGroundEdge(edges, side);
    if (edge === GroundEdge.Road) {
      drawGroundCurb(ctx, x, y, side);
      if (access === -1) access = side;
    } else if (edge === GroundEdge.Path || (edge === GroundEdge.Hard && type === 'bench_park' && access === -1)) {
      access = side;
    } else if (edge === GroundEdge.Water) {
      drawPatch(ctx, 'bank', side, x, y);
    }
  }
  if (isLandscapeTree(type) || type === 'topiary_spiral') {
    drawPatch(ctx, 'roots', variant, x, y);
  } else if (material === 'soil') {
    drawPatch(ctx, 'soil', variant & 3, x, y);
  } else if (material === 'furniture' || (material === 'garden' && access >= 0)) {
    ctx.save();
    ctx.translate(x + W / 2, y + H / 2);
    drawAccess(ctx, type, access, material === 'garden');
    ctx.restore();
  }
}
