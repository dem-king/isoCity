import { dockYaw, motorEntrance } from '@/games/isocity/transit/frontage';
import { parcels } from '@/games/isocity/types/sports';
import type { Tile } from '@/types/game';
import { TILE_HEIGHT, TILE_WIDTH, type Barge } from './types';
import { gridToScreen } from './utils';

export const feeder = { length: 118, beam: 18.8, draft: 5.2 };
export type Berth = { x: number; y: number; dx: number; dy: number; reach: number };

// Coordinate origin on the quay face. The 8 × 8 turning basin covers
// the swept diagonal at the pivot, plus the lateral move alongside.
// The open-sea approach follows a straight two-cell channel.
export function planBerth(grid: Tile[][], x: number, y: number): Berth | undefined {
  const size = parcels.container_port;
  const yaw = motorEntrance(grid, x, y, size)?.yaw ?? dockYaw(grid, x, y, size);
  const dx = Math.round(Math.sin(yaw)), dy = Math.round(Math.cos(yaw));
  const cx = x + (size - 1) / 2 - dx * size / 2;
  const cy = y + (size - 1) / 2 - dy * size / 2;
  const reach = dx ? (dx > 0 ? cx + .5 : grid.length - .5 - cx)
    : (dy > 0 ? cy + .5 : grid.length - .5 - cy);
  if (reach < 8) return;
  for (let j = .5; j < reach; j++) {
    const half = j < 8 ? 4 : 1;
    for (let i = .5 - half; i < half; i++) {
      const t = grid[cy - dy * j - dx * i]?.[cx - dx * j + dy * i];
      if (t?.building.type !== 'water' || t.elevated || t.terrainSpan) return;
    }
  }
  return {x: cx, y: cy, dx, dy, reach};
}

const ease = (u: number) => u * u * (3 - 2 * u);

// Metres, seconds. Slow to a halt before turning, warp alongside, then
// reverse the sequence with a second quarter turn to head back out to sea.
export function stepFeeder(ship: Barge, grid: Tile[][], dt: number, deliver?: (amount: number, cargo: number) => void) {
  const berth = ship.berth!;
  const {x, y, dx, dy, reach} = berth;
  if (grid[ship.targetMarinaY]?.[ship.targetMarinaX]?.building.type !== 'container_port') return false;
  const travel = (reach - 4) * 20 + feeder.length / 2;
  const run = travel / 6 + 12, turn = 64, shift = 82, stop = run + turn + shift;
  ship.age += dt;
  const outbound = ship.age >= stop + ship.maxDockTime;
  const t = outbound ? 2 * stop + ship.maxDockTime - ship.age : ship.age;
  if (t < 0) return false;
  if (outbound && ship.state !== 'departing' && ship.state !== 'leaving') deliver?.(ship.cargoValue, ship.cargoType);
  ship.state = outbound ? (t < run ? 'leaving' : 'departing')
    : t >= stop ? 'docked' : t >= run ? 'docking' : 'approaching';
  const remaining = Math.max(0,run - t);
  const brake = remaining < 24 ? remaining * remaining / 8 : remaining * 6 - 72;
  const side = ease(Math.max(0, Math.min(1, (t - run - turn) / shift)));
  const distance = (80 + brake - (80 - feeder.beam / 2 - .7) * side) / 20;
  const a = ease(Math.max(0, Math.min(1,(t - run) / turn))) * Math.PI / 2;
  const angle = outbound ? Math.PI - a : a;
  const ux = dx * Math.cos(angle) + dy * Math.sin(angle);
  const uy = dy * Math.cos(angle) - dx * Math.sin(angle);
  const px = x - dx * distance, py = y - dy * distance;
  // A new bridge or reclamation can close an active channel.
  const tile = grid[Math.round(py)]?.[Math.round(px)];
  if (tile && (tile.building.type !== 'water' || tile.elevated || tile.terrainSpan)) return false;
  const p = gridToScreen(px, py, TILE_WIDTH / 2, TILE_HEIGHT / 2);
  const q = gridToScreen(px + ux, py + uy, TILE_WIDTH / 2, TILE_HEIGHT / 2);
  ship.x = p.screenX;
  ship.y = p.screenY;
  ship.angle = Math.atan2(q.screenY - p.screenY, q.screenX - p.screenX);
  return true;
}
