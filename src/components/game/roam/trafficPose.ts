import {trackCenter} from '../rollingStock';
import type { GameState } from '@/types/game';
import type { Car, CarDirection, Train } from '../types';
import { ROAD_HALF_WIDTH } from './landscape';
import { ROAD_DIRECTION_OFFSETS, isRoadType, ROAD_TYPE_META } from '@/lib/roadTypes';
import { oppositeDir } from '@/games/isocity/roadNet';
import { isDirectedRoad } from '@/games/isocity/roadNet/travel';
import { activeElevatedCurve, elevatedAt, elevatedCurvePoint, elevatedRoadConnections, ELEVATED_DIRS,
  isElevatedRailLayer, isElevatedRoadMainline, isElevatedStation, type RoadLevel } from '@/games/isocity/elevated';
import { isSingleLaneDeck } from '@/games/isocity/elevatedTravel';
import { DECK_HEIGHT, PAVEMENT_HEIGHT, rampHeight3D } from './interchange';
import { resolveFreeRoadTraversal, sampleTraversalWorld } from '../freeRoadVehiclePath';
import { getDirectionToTile, levelAfterLeavingTile } from '../utils';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { roadHeightAt } from '../terrainProjection';
import { alongRoute } from '../rollingStock';

type Grid = GameState['grid'];
type RoadUser = 'ped' | 'bike' | 'car';
type Route = { path?: { x: number; y: number }[]; pathIndex?: number };
type Moving = Pick<Car, 'tileX' | 'tileY' | 'direction' | 'progress'>;
type MovingCar = Moving & Pick<Car, 'entryDir' | 'level' | 'driver' | 'exit' | 'freight' | 'elevatedTurn'> &
  Route & { sidewalkSide?: 'left' | 'right' };

function laneOffset(kind: string | undefined, user: RoadUser, sign: number) {
  if (!isRoadType(kind)) return user === 'ped' ? sign * 0.195 : user === 'bike' ? 0.148 : 0.096;
  const half = ROAD_HALF_WIDTH[kind];
  if (user === 'ped') {
    // 路灯在路肩外 0.04 格，行人走灯柱与路缘之间。步行街、社区小径走路内。
    const edge = ROAD_TYPE_META[kind].sidewalk ? half + 0.016 : half * 0.58;
    return sign * edge;
  }
  if (user === 'bike') return ROAD_TYPE_META[kind].motor ? half - 0.018 : half * 0.46;
  return isDirectedRoad(kind) ? 0 : Math.min(0.096, half * 0.53);
}

// 以格边为接缝。普通路口只在转角内走弧线，轨道圆弧则与 landscape.railCurve 同心。
function turn(x: number, z: number, entry: CarDirection, exit: CarDirection, progress: number, lane: number, radius: number) {
  const a = ROAD_DIRECTION_OFFSETS[entry], b = ROAD_DIRECTION_OFFSETS[exit];
  const sign = a.dx * b.dy - a.dy * b.dx;
  if (!sign) {
    if (entry === exit || !lane) return null;
    // 折返站在两条平行车道间掉头，不瞬移到另一侧车道。
    const r = Math.abs(lane);
    const dist = (progress - 0.5) * (1 + Math.PI * r);
    const angle = Math.min(Math.PI, Math.max(0, Math.PI / 2 + dist / r));
    const along = Math.sin(angle) * r - Math.max(0, Math.abs(dist) - Math.PI * r / 2);
    const side = Math.cos(angle) * lane;
    const lateral = -Math.sign(lane) * Math.sin(angle);
    return {
      x: x + along * a.dx - side * a.dy, z: z + along * a.dy + side * a.dx,
      dx: a.dx * Math.cos(angle) - a.dy * lateral, dz: a.dy * Math.cos(angle) + a.dx * lateral,
    };
  }
  const reach = 0.5 - sign * lane;
  const r = Math.min(reach, radius);
  // 里、外侧两个车道的切点不同，但都在同一帧通过弯道的中点。
  const dist = (progress - 0.5) * (2 * (reach - r) + r * Math.PI / 2);
  const angle = Math.min(Math.PI / 2, Math.max(0, Math.PI / 4 + dist / r));
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const u = -r * (1 - sin) + Math.min(0, dist + r * Math.PI / 4);
  const v = r * (1 - cos) + Math.max(0, dist - r * Math.PI / 4);
  return {
    x: x - (a.dy + b.dy) * lane + a.dx * u + b.dx * v,
    z: z + (a.dx + b.dx) * lane + a.dy * u + b.dy * v,
    dx: a.dx * cos + b.dx * sin, dz: a.dy * cos + b.dy * sin,
  };
}

function onSurface(grid: Grid, x: number, z: number, dx: number, dz: number, deck = 0, ramp = 0) {
  const lift = deck + roadHeightAt(grid, x, z, true) * TERRAIN_STEP_3D;
  const front = roadHeightAt(grid, x + dx * 0.08, z + dz * 0.08, true);
  const rear = roadHeightAt(grid, x - dx * 0.08, z - dz * 0.08, true);
  const slope = ramp + (front - rear) * TERRAIN_STEP_3D / 0.16;
  return { x, z, dx, dz, lift, slope };
}

/** 地面和高架分别使用模拟中相同的格内曲线。朝向是实际切线，包含坡道的纵坡。 */
export function roadPose(car: MovingCar, grid: Grid, roadNet?: GameState['roadNet'], user: RoadUser = 'car') {
  const { tileX, tileY, progress, direction, level = 0 } = car;
  const step = ROAD_DIRECTION_OFFSETS[direction];
  const next = progress >= 0.5;
  const gx = next ? tileX + step.dx : tileX, gy = next ? tileY + step.dy : tileY;
  const exitLayer = levelAfterLeavingTile(grid, grid.length, tileX, tileY, level);
  const layer = next ? exitLayer : level;
  const cell = grid[gy]?.[gx];
  const local = progress + (next ? -0.5 : 0.5);
  // 车辆模型已包含地面铺装的 0.006 偏移，整段坡道只扣除一次。
  const slope = user === 'car' && cell?.elevated?.ramp ? cell.elevated : undefined;
  const height = (t: number) => slope
    ? rampHeight3D(slope, layer === (slope.baseLevel ?? 0) ? t : 1 - t) - PAVEMENT_HEIGHT
    : layer && user === 'car' ? DECK_HEIGHT * layer - PAVEMENT_HEIGHT : 0;
  const deck = height(local);
  const rear = Math.max(0, local - .04), front = Math.min(1, local + .04);
  const ramp = slope ? (height(front) - height(rear)) / (front - rear) : 0;
  const route = car.driver ?? car.freight ?? car.exit ?? car;
  const idx = route.pathIndex ?? 0;
  const prev = route.path?.[idx - 1];
  const entry = car.entryDir ?? (prev && getDirectionToTile(prev.x, prev.y, tileX, tileY)) ?? undefined;
  const side = car.sidewalkSide === 'left' ? -1 : 1;
  let x = tileX + step.dx * progress, z = tileY + step.dy * progress;
  let dx = step.dx, dz = step.dy;
  const kind = cell?.building.type;
  const currentTile = grid[tileY]?.[tileX];
  const nextTile = grid[tileY + step.dy]?.[tileX + step.dx];
  const offset = (tile: typeof cell, at: RoadLevel) => {
    if (user === 'car') {
      if (at || tile?.elevated?.ramp) return isSingleLaneDeck(tile, at) ? 0 : 0.096;
      if (tile?.building.roadDirection) return 0;
    }
    return laneOffset(tile?.building.type, user, side);
  };
  const from = offset(currentTile, level);
  const to = offset(nextTile, exitLayer);
  const t = Math.min(1, Math.max(0, (progress - 0.36) / 0.28));
  let lane = from + (to - from) * t * t * (3 - 2 * t);
  const curve = layer && elevatedAt(cell, layer)?.curve && activeElevatedCurve(grid, gx, gy, layer);
  const path = !level && !deck && roadNet && (grid[tileY]?.[tileX]?.roadEdgeId ||
    grid[tileY + step.dy]?.[tileX + step.dx]?.roadEdgeId)
    ? resolveFreeRoadTraversal(roadNet, grid, tileX, tileY, entry, direction) : null;
  if (curve) {
    const along = next ? curve.from === oppositeDir(direction) : curve.to === direction;
    const pose = elevatedCurvePoint(curve, along ? local : 1 - local);
    x = gx + pose.x;
    z = gy + pose.y;
    dx = along ? pose.tx : -pose.tx;
    dz = along ? pose.ty : -pose.ty;
  } else if (path) {
    const pose = sampleTraversalWorld(path, progress);
    x = pose.x;
    z = pose.y;
    dx = pose.tx;
    dz = pose.ty;
    lane = laneOffset(path.kind ?? kind, user, side);
  } else {
    const after = route.path?.[idx + 2];
    const planned = car.elevatedTurn;
    let exit = planned && planned.x === gx && planned.y === gy ? planned.exitDir :
      (after && getDirectionToTile(gx, gy, after.x, after.y)) ?? direction;
    // 随机车流只在岔路提前选出口。双向弯道只有一个出口，前半弧也要在跨格前走完。
    if (next && layer && !route.path && !planned && isElevatedRoadMainline(cell, layer)) {
      const links = elevatedRoadConnections(grid, grid.length, gx, gy, layer);
      const from = oppositeDir(direction);
      if (links[from] && !links[direction]) {
        const exits = ELEVATED_DIRS.filter(d => d !== from && links[d]);
        if (exits.length === 1) exit = exits[0];
      }
    }
    if (route.path || (layer && (planned || !next || exit !== direction))) {
      const pose = turn(gx, gy, next ? direction : entry ?? direction, next ? exit : direction, local, lane, user === 'ped' ? 0.062 : 0.228);
      if (pose) return onSurface(grid, pose.x, pose.z, pose.dx, pose.dz, deck, ramp);
    } else if (entry && entry !== direction && progress < 0.36) {
      // 随机车流到格心才作转向决定，保留进格的车道和朝向，用切向连续的三次曲线驶出。
      const a = ROAD_DIRECTION_OFFSETS[entry];
      const pose = elevatedCurvePoint({
        a: { x: -a.dy * lane, y: a.dx * lane, tx: a.dx, ty: a.dy },
        b: { x: dx * 0.36 - dz * lane, y: dz * 0.36 + dx * lane, tx: dx, ty: dz },
        from: oppositeDir(entry), to: direction,
      }, Math.max(0, progress / 0.36));
      return onSurface(grid, tileX + pose.x, tileY + pose.y, pose.tx, pose.ty, deck, ramp);
    }
  }
  return onSurface(grid, x - dz * lane, z + dx * lane, dx, dz, deck, ramp);
}

export function railPose(train: Train, grid: Grid, index = 0) {
  const { tileX, tileY, progress, direction } = train.carriages[index] ?? train;
  const { dx, dy: dz } = ROAD_DIRECTION_OFFSETS[direction];
  const next = progress >= 0.5;
  const x = tileX + (next ? dx : 0), z = tileY + (next ? dz : 0);
  const network = train.type === 'high_speed' ? 'high_speed' : 'standard';
  const layer = grid[z]?.[x]?.elevated;
  const underground = train.type === 'metro';
  const raised = !underground && (isElevatedRailLayer(layer, network) || isElevatedStation(layer, network));
  // Actor origin and wheel offset contribute .195 m. The head of the
  // elevated rail is .1705 m above its deck (same as the station track).
  const deck = raised ? DECK_HEIGHT + (.1705 - .195) / 20 : 0;
  const lane = underground ? 0 : trackCenter/20;
  const route = train.route;
  if (route && route.length >= 2) {
    const pos = alongRoute(train,index);
    const i = ((Math.floor(pos + 0.5) % route.length) + route.length) % route.length;
    if(route[i].x!==x||route[i].y!==z)
      return onSurface(grid,tileX+dx*progress-dz*lane,tileY+dz*progress+dx*lane,dx,dz,deck);
    const a = route[(i + route.length - 1) % route.length], b = route[(i + 1) % route.length];
    const entry = getDirectionToTile(a.x, a.y, x, z) ?? direction;
    const exit = getDirectionToTile(x, z, b.x, b.y) ?? direction;
    const pose = turn(x, z, entry, exit, progress + (next ? -0.5 : 0.5), lane, 1);
    if (pose) return onSurface(grid, pose.x, pose.z, pose.dx, pose.dz, deck);
  }
  return onSurface(grid, tileX + dx * progress - dz * lane, tileY + dz * progress + dx * lane, dx, dz, deck);
}
