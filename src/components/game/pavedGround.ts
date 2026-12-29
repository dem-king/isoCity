import { TILE_HEIGHT, TILE_WIDTH } from './types';
import { getGroundEdge, GroundEdge, groundSeed } from './groundMaterials';

const BASE = {
  paving: '#b7af9c',
  wood: '#a47b56',
  sand: '#d8bc87',
  concrete: '#92938e',
};
type Material = keyof typeof BASE;
type Border = 'curb' | 'timber' | 'wetSand';

// Each stamp uses local square coordinates, projected onto the tile diamond once.
// Four variants per material and four directions per border, independent of map size.
const SIDE = 32;
const RESOLUTION = 5;
const stamps: Record<Material | Border, HTMLCanvasElement[]> = {
  paving: [], wood: [], sand: [], concrete: [], curb: [], timber: [], wetSand: [],
};

function paintSurface(ctx: CanvasRenderingContext2D, material: Material, variant: number) {
  let seed = variant + 1;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (material !== 'sand') {
    const stone = material === 'paving';
    const wood = material === 'wood';
    const rows = stone ? 6 : wood ? 8 : 2;
    const columns = stone ? 4 : wood ? 1 : 2;
    const width = SIDE / columns;
    const height = SIDE / rows;
    // Offset cuts from the cell boundary so a course continues across adjacent tiles.
    for (let row = -1; row < rows; row++) {
      const v = (row + 0.35) * height;
      const shift = stone ? (row & 1) * 0.5 : wood ? ((row * 3) & 7) / 8 : 0;
      for (let col = -1; col < columns; col++) {
        const u = (col + (0.2 + shift) % 1) * width;
        // A slab crossing the tile edge must have the same tint on both halves.
        const crosses = u < 0 || u + width > SIDE || v < 0 || v + height > SIDE;
        const tone = crosses ? ((row + rows) % rows) * 0.37 % 1 : random();
        ctx.fillStyle = tone < 0.5 ? 'rgba(58,42,19,.07)' : 'rgba(255,244,218,.08)';
        ctx.fillRect(u, v, width, height);
        ctx.fillStyle = wood ? 'rgba(55,30,15,.55)' : stone ? 'rgba(60,53,43,.38)' : 'rgba(55,55,48,.15)';
        ctx.fillRect(u, v, width, 0.28);
        ctx.fillRect(u, v, 0.24, height);
        ctx.fillStyle = 'rgba(255,246,218,.29)';
        ctx.fillRect(u, v + 0.28, width, 0.17);
        if (wood) {
          for (let i = 0; i < 9; i++) {
            ctx.fillStyle = i % 2 ? 'rgba(74,38,12,.16)' : 'rgba(255,221,156,.22)';
            ctx.fillRect(u + random() * width, v + 0.6 + random() * (height - 1), 2 + random() * 7, 0.14);
          }
        }
      }
    }
  }

  // Fine aggregate on stone and concrete. Wood already has directional grain.
  if (material === 'wood') return;
  const sandy = material === 'sand';
  for (let i = 0; i < (sandy ? 480 : 270); i++) {
    const size = 0.1 + random() * (sandy ? 0.36 : 0.22);
    ctx.fillStyle = i % 2 ? 'rgba(61,41,20,.16)' : 'rgba(255,248,213,.19)';
    ctx.fillRect(random() * SIDE, random() * SIDE, size, size);
  }
}

function paintBorder(ctx: CanvasRenderingContext2D, border: Border) {
  if (border === 'wetSand') {
    for (let i = 0; i < SIDE; i++) {
      const depth = 2.8 + 0.55 * Math.sin(i * Math.PI / 8);
      ctx.fillStyle = 'rgba(135,94,56,.19)';
      ctx.fillRect(i, 0, 1, depth);
      ctx.fillRect(i, 0, 1, depth * 0.46);
    }
    return;
  }
  const wood = border === 'timber';
  ctx.fillStyle = 'rgba(48,37,24,.44)';
  ctx.fillRect(0, 0, SIDE, 2.05);
  ctx.fillStyle = wood ? '#906846' : '#b5aa92';
  ctx.fillRect(0, 0.24, SIDE, 1.34);
  ctx.fillStyle = 'rgba(255,243,204,.52)';
  ctx.fillRect(0, 0.25, SIDE, 0.27);
  ctx.fillStyle = 'rgba(55,42,28,.52)';
  for (let i = 0; i < SIDE; i += 8) ctx.fillRect(i + 4, 0.24, 0.26, wood ? 0.32 : 1.34);
}

function getStamp(kind: Material | Border, index: number) {
  const cached = stamps[kind][index];
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(TILE_WIDTH * RESOLUTION);
  canvas.height = Math.round(TILE_HEIGHT * RESOLUTION);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const dx = canvas.width / (2 * SIDE);
  const dy = canvas.height / (2 * SIDE);
  ctx.setTransform(dx, dy, -dx, dy, canvas.width / 2, 0);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(SIDE, 0);
  ctx.lineTo(SIDE, SIDE);
  ctx.lineTo(0, SIDE);
  ctx.closePath();
  ctx.clip();
  if (kind === 'curb' || kind === 'timber' || kind === 'wetSand') {
    ctx.translate(SIDE / 2, SIDE / 2);
    ctx.rotate(index * Math.PI / 2);
    ctx.translate(-SIDE / 2, -SIDE / 2);
    paintBorder(ctx, kind);
  } else {
    paintSurface(ctx, kind, index);
  }
  stamps[kind][index] = canvas;
  return canvas;
}

export function drawGroundCurb(ctx: CanvasRenderingContext2D, x: number, y: number, side: number) {
  const border = getStamp('curb', side);
  if (border) ctx.drawImage(border, x, y, TILE_WIDTH, TILE_HEIGHT);
}

export function fillGround(
  ctx: CanvasRenderingContext2D, x: number, y: number, color: string, zoom: number,
): void {
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  // Extend only the solid undercoat by half a screen pixel. The textured layers
  // keep their exact pitch even at fractional zoom, with no dark grid beneath.
  const bleed = 0.6 / zoom;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - bleed);
  ctx.lineTo(x + w + bleed * w / h, y + h / 2);
  ctx.lineTo(x + w / 2, y + h + bleed);
  ctx.lineTo(x - bleed * w / h, y + h / 2);
  ctx.closePath();
  ctx.fill();
}

/** Edges are packed clockwise in four-bit fields, starting at the upper right. */
export function drawPavedGround(
  ctx: CanvasRenderingContext2D, x: number, y: number, material: Material,
  edges: number, worldX: number, worldY: number, zoom: number,
): void {
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  fillGround(ctx, x, y, BASE[material], zoom);
  if (zoom < 0.65) return;

  const variant = groundSeed(worldX, worldY) >>> 30;
  const surface = getStamp(material, variant);
  if (surface) ctx.drawImage(surface, x, y, w, h);
  for (let side = 0; side < 4; side++) {
    const neighbor = getGroundEdge(edges, side);
    // Leave shared courses, walkways and transitions to other hard surfaces flush.
    if (neighbor !== GroundEdge.Road && neighbor !== GroundEdge.Water) continue;
    const wet = neighbor === GroundEdge.Water && material === 'sand';
    const kind = wet ? 'wetSand' : material === 'wood' ? 'timber' : 'curb';
    const border = getStamp(kind, side);
    if (border) ctx.drawImage(border, x, y, w, h);
  }
}
