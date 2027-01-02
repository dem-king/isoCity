import type { Tile } from '@/types/game';
import {
  isBikeAllowedType,
  isCarRoadType,
  isEBikeAllowedType,
  isPedestrianWalkableType,
  isRoadType,
  type RoadBuildingType,
} from '@/lib/roadTypes';
import { oppositeDir } from './geometry';
import { connectsRampToGround, ELEVATED_DIRS, ELEVATED_DIR_STEP } from '../elevated';
import { routeLevel } from '../terrain';
import type { RoadDir, RoadEdge, RoadSpan } from './types';

/** 单向边沿绘制顺序行驶。掉头只翻转路权与箭头，避免重采样改变经过格角的地块。 */
export function isDirectedRoad(kind: RoadBuildingType): boolean {
  return kind === 'road_oneway' || kind === 'road_ramp';
}

// 只接收 Tile[][] 的寻路器也需要知道弯道真正穿过哪些格边。每条格边一个字节，
// 每种出行方式两位（出 / 入）。路口叠加所有经过该格的边，与先后施工顺序无关。
const shift = { north: 0, south: 8, east: 16, west: 24 };
const exitBit = { motor: 1, bicycle: 4, ebike: 16, pedestrian: 64 };
type Mode = keyof typeof exitBit;
const allowed = {
  motor: isCarRoadType,
  bicycle: isBikeAllowedType,
  ebike: isEBikeAllowedType,
  pedestrian: isPedestrianWalkableType,
};

export function roadSpanTravel(edge: RoadEdge, span: RoadSpan, first: boolean, last: boolean): number {
  const kind = edge.kind;
  let modes = 0;
  if (isCarRoadType(kind)) modes |= exitBit.motor;
  if (isBikeAllowedType(kind)) modes |= exitBit.bicycle;
  if (isEBikeAllowedType(kind)) modes |= exitBit.ebike;
  if (isPedestrianWalkableType(kind)) modes |= exitBit.pedestrian;
  const backward = isDirectedRoad(kind) ? modes & exitBit.pedestrian : modes;
  const forwardModes = edge.reversed ? backward : modes;
  const reverseModes = edge.reversed ? modes : backward;
  // 栅格器在首尾格补齐切向；这两个虚拟方向并没有真正跨出格界。
  const from = first ? 0 : (reverseModes | (forwardModes << 1)) << shift[oppositeDir(span.inDir)];
  const to = last ? 0 : (forwardModes | (reverseModes << 1)) << shift[span.outDir];
  return from | to;
}

/** 慢行道与车行道相交时，不能只看先建道路的类型。 */
export function hasRoadTravel(tile: Tile, mode: Mode): boolean {
  return !!tile.roadTravel && isRoadType(tile.building.type) &&
    (tile.roadTravel & (exitBit[mode] * 0x03030303)) !== 0;
}

function motorRoadSides(tile: Tile): number {
  const mask = tile.roadEdgeId ? tile.roadTravel ?? 0 : 0;
  return (mask | (mask >>> 1)) & 0x01010101;
}

/** 仅一侧有机动车道的端点可直接接入手动匝道。 */
export function isMotorRoadEndpoint(tile: Tile): boolean {
  const sides = motorRoadSides(tile);
  return sides !== 0 && (sides & (sides - 1)) === 0;
}

/** 车道从相对的两条格边穿过，排除斜穿格角的过渡格和交叉路口。 */
export function isStraightMotorRoad(tile: Tile): boolean {
  const sides = motorRoadSides(tile);
  return sides === (1 << shift.north | 1 << shift.south) || sides === (1 << shift.east | 1 << shift.west);
}

/** 同一条斜路可能从两侧贴着坡脚，只从正对缓坡的路头接出一条引道。 */
export function rampLandingContact(grid: Tile[][], from: Tile, to: Tile): 'aligned' | 'duplicate' | undefined {
  const free = from.roadEdgeId ? from : to;
  const landing = from.roadEdgeId ? to : from;
  if (!free.roadEdgeId || landing.roadEdgeId || landing.roadTravel !== undefined || landing.building.type !== 'road') return;
  const { x, y } = landing;
  for (const dir of ELEVATED_DIRS) {
    const { dx, dy } = ELEVATED_DIR_STEP[dir];
    if (!connectsRampToGround(grid[y + dy]?.[x + dx], dir)) continue;
    const head = grid[y - dy]?.[x - dx];
    if (head?.roadEdgeId === free.roadEdgeId) return head === free ? 'aligned' : 'duplicate';
  }
}

export function allowsRoadStep(from: Tile | undefined, to: Tile | undefined, dir: RoadDir, mode: Mode = 'motor', grid?: Tile[][]): boolean {
  // 跨谷桥和穿山隧道只认入口方向，禁止沿山腰、桥下或平行隧道横向接入。
  if (from && to && (from.terrainSpan || to.terrainSpan)) {
    const axis = dir === 'north' || dir === 'south' ? 'ns' : 'ew';
    if ((from.terrainSpan && from.building.bridgeOrientation !== axis) ||
        (to.terrainSpan && to.building.bridgeOrientation !== axis)) return false;
  }
  if (from && to && Math.abs(routeLevel(from) - routeLevel(to)) > 1) return false;
  if (mode !== 'pedestrian') {
    const a = from?.building.roadDirection, b = to?.building.roadDirection;
    if ((a && a !== dir) || (b && b !== dir)) return false;
  }
  if (from?.roadTravel === undefined && to?.roadTravel === undefined) return true;
  if (!from || !to) return false;
  const out = ((from.roadTravel ?? 0) >>> shift[dir]) & 255;
  const into = ((to.roadTravel ?? 0) >>> shift[oppositeDir(dir)]) & 255;
  const bit = exitBit[mode];
  if (out || into) return (!out || !!(out & bit)) && (!into || !!(into & (bit << 1)));
  // 两条曲线仅仅相邻，不应跨行换路。后铺的网格支路没有记录在曲线里，
  // 仍可从原路种允许的方向接入，精确接点由 getFreeGridConnections 计算。
  if (from.roadEdgeId && to.roadEdgeId) return false;
  if (grid && rampLandingContact(grid, from, to) === 'duplicate') return false;
  return (from.roadTravel === undefined || allowed[mode](from.building.type)) &&
    (to.roadTravel === undefined || allowed[mode](to.building.type));
}
