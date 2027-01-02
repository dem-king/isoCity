import type { District } from '@/games/isocity/districts';

export type DistrictPoint = { x: number; y: number };
export type DistrictMode = 'inspect' | 'create' | 'add' | 'erase';
export interface DistrictMap {
  selected?: string;
  mode: DistrictMode;
  inspect: (point: DistrictPoint, label?: string) => void;
  paint: (start: DistrictPoint, end: DistrictPoint) => void;
}

const palette = ['#7dd3fc', '#fda4af', '#fcd34d', '#c4b5fd', '#fdba74', '#a5b4fc'];
export function districtColor(area: District) {
  if (area.kind === 'community') return '#62f3c4';
  let hash = 0;
  for (const char of area.id) hash = Math.imul(hash, 31) + char.charCodeAt(0) | 0;
  return palette[Math.abs(hash) % palette.length];
}

// An L-shaped area can have its centroid outside its own boundary. Keep both
// the label and the camera target on a real member tile.
export function districtCenter(cells: number[], size: number): DistrictPoint {
  let cx = 0, cy = 0;
  for (const cell of cells) {
    cx += cell % size;
    cy += Math.floor(cell / size);
  }
  cx /= cells.length;
  cy /= cells.length;
  let best = Infinity, at = 0;
  for (const cell of cells) {
    const d = (cell % size - cx) ** 2 + (Math.floor(cell / size) - cy) ** 2;
    if (d < best) { best = d; at = cell; }
  }
  return { x: at % size, y: Math.floor(at / size) };
}

// Trace only exposed edges, in world coordinates. Holes, shared corners and
// disconnected blocks can all be filled in a single canvas operation.
export function districtContours(cells: number[], size: number): number[][] {
  const members = new Set(cells);
  const edges = new Map<number, number[]>();
  const stride = size + 1;
  function edge(a: number, b: number) {
    const exits = edges.get(a);
    if (exits) exits.push(b);
    else edges.set(a, [b]);
  }
  for (const cell of cells) {
    const x = cell % size, a = cell + Math.floor(cell / size);
    if (!members.has(cell - size)) edge(a, a + 1);
    if (x === size - 1 || !members.has(cell + 1)) edge(a + 1, a + 1 + stride);
    if (!members.has(cell + size)) edge(a + 1 + stride, a + stride);
    if (!x || !members.has(cell - 1)) edge(a + stride, a);
  }
  const rings: number[][] = [];
  for (const start of edges.keys()) {
    while (edges.has(start)) {
      const ring: number[] = [];
      let at = start;
      do {
        ring.push(at);
        const exits = edges.get(at)!;
        const next = exits.pop()!;
        if (!exits.length) edges.delete(at);
        at = next;
      } while (at !== start);
      rings.push(ring);
    }
  }
  return rings;
}
