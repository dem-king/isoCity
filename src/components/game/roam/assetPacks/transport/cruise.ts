import type { Tile } from '@/types/game';
import { dockYaw } from '@/games/isocity/transit/frontage';
import { type Boat, type Pedestrian, TILE_HEIGHT, TILE_WIDTH } from '../../../types';
import { gridToScreen } from '../../../utils';

type Point = { x: number; z: number };
export interface Cruise {
  rider: number;
  elapsed: number;
  key: string;
  duration: number;
  platform: Point;
  berth: Point;
  sea: Point;
  end: Point;
  yaw: number;
  marina: boolean;
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: Point, b: Point, t: number) => ({ x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) });
const unit = (t: number) => Math.min(1, Math.max(0, t));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const water = (grid: Tile[][], p: Point) => grid[Math.round(p.z)]?.[Math.round(p.x)]?.building.type === 'water';

export function cruisePlan(grid: Tile[][], x: number, y: number, rider: number): Cruise | undefined {
  const b = grid[y]?.[x]?.building;
  if (!b || b.abandoned || (b.constructionProgress ?? 100) < 100) return;
  const marina = b.type === 'marina_docks_small';
  if (!marina && b.type !== 'pier_large') return;
  const yaw = dockYaw(grid, x, y, marina ? 2 : 1), m = b.flipped ? -1 : 1;
  const c = Math.round(Math.cos(yaw)), s = Math.round(Math.sin(yaw)), offset = marina ? .5 : 0;
  const at = (u: number, v: number) => ({ x: x + offset + (u * m * c + v * s) / 20, z: y + offset + (v * c - u * m * s) / 20 });
  const platform = marina ? at(17, -7) : at(3, -5.7);
  const berth = marina ? at(12.65, -7) : at(3, -10.07);
  const sea = marina ? at(12.65, -30) : at(3, -20);
  if (!water(grid, sea)) return;
  // Follow a clear stretch of water from the berth. Never skip over a land tile.
  let end = sea;
  for (let i = 1; i <= 5; i++) {
    const next = { x: sea.x - s * i, z: sea.z - c * i };
    if (!water(grid, next)) break;
    end = next;
  }
  if (end === sea) return;
  const duration = distance(berth, end) / .44;
  return { rider, elapsed: 0, key: x + ',' + y, duration, platform, berth, sea, end, yaw, marina };
}

function project(boat: Boat, pos: Point, heading: number) {
  const a = gridToScreen(pos.x, pos.z, 0, 0);
  const b = gridToScreen(pos.x + Math.cos(heading), pos.z + Math.sin(heading), 0, 0);
  boat.x = a.screenX + TILE_WIDTH / 2;
  boat.y = a.screenY + TILE_HEIGHT / 2;
  boat.angle = boat.targetAngle = Math.atan2(b.screenY - a.screenY, b.screenX - a.screenX);
}

export function disembark(p: Pedestrian) {
  p.cruise = undefined;
  p.sailed = true;
  p.activityProgress = .68;
}

/** One occupied berth per dock, one actual boat and one traveller throughout. */
export function sail(boat: Boat, grid: Tile[][], p: Pedestrian, dt: number) {
  const r = boat.cruise!;
  const { berth, platform, sea, end, duration, marina } = r;
  const type = grid[boat.originY]?.[boat.originX]?.building.type;
  function release() {
    boat.cruise = undefined;
    boat.age = 0;
    boat.state = 'docked';
    if (p.cruise?.boatId === boat.id) disembark(p);
  }
  if (type !== (marina ? 'marina_docks_small' : 'pier_large') || !water(grid, sea) || p.state !== 'at_recreation' ||
    p.destX !== boat.originX || p.destY !== boat.originY) {
    release();
    return false;
  }
  const clock = r.elapsed += Math.max(0, dt);
  const dock = distance(berth, sea) / .43;
  const depart = dock + 1.6, turn = depart + duration, arrive = turn + 1.8 + duration, leave = arrive + 1.6;
  const heading = -Math.PI / 2 - r.yaw;
  const alongside = marina ? heading : heading + Math.PI / 2;
  const outward = clock < turn;
  const t = unit((outward ? clock - depart : arrive - clock) / duration);
  const approach = unit(Math.max(1 - clock / dock, (clock - leave) / dock));
  const pos = approach > 0 ? blend(berth, sea, approach) : blend(berth, end, t);
  const returning = unit((clock - turn) / 1.8);
  const angle = mix(alongside, heading, unit((t + approach) * 3)) + returning * Math.PI;
  if (distance(pos, berth) >= distance(sea, berth) && !water(grid, pos)) {
    release();
    return false;
  }
  project(boat, pos, angle);
  boat.state = approach > 0 ? (clock < dock ? 'arriving' : 'departing') : clock < depart || clock >= arrive ? 'docked' : 'touring';
  const foot = unit(Math.min(clock - dock, leave - clock) / 1.6);
  if (clock <= leave) {
    const scale = boat.sizeVariant ? 1.25 : 1;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const seat = { x: pos.x + dx * .115 * scale, z: pos.z + dz * .115 * scale };
    const rider = blend(platform, seat, foot);
    p.cruise = { boatId: boat.id, ...rider, lift: mix(marina ? .0105 : .012, -.055 + .085 * scale, foot), dx, dz, walking: foot > 0 && foot < 1 };
  } else if (p.cruise?.boatId === boat.id) disembark(p);
  if (clock >= leave + dock) {
    release();
    boat.homeScreenX = boat.x;
    boat.homeScreenY = boat.y;
  }
  return true;
}
