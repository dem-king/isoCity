import {
  deckLevel, elevatedAt, ELEVATED_OPPOSITE, hasRampPair, isElevatedRoadKind,
  rampEntryLevel, rampExitLevel, rampTravelDirection, type ElevatedDir, type RoadLevel,
} from './elevated';
import type { Tile } from './types/game';
import { levelKey } from './roadHeight';

/** 分米数仅用于生成整数键。不能把物理高度当数组的下标或层数。 */
export function roadPositionKey(size: number, x: number, y: number, height: RoadLevel): number {
  return (levelKey(height) * size + y) * size + x;
}

/** 单向出入口车道居中。坡道无论从哪个层级进入，都使用同一个路面。 */
export function isSingleLaneDeck(tile: Tile | undefined, level: RoadLevel): boolean {
  const e = tile?.elevated?.ramp ? tile.elevated : elevatedAt(tile, level);
  return !!e?.oneWay || e?.ramp === 'up' || e?.ramp === 'down';
}

/** entry 和 exit 表示车辆行进方向。坡道用入口层区分两向车流，驶离末段才换层。 */
export interface ElevatedPassage {
  entry?: ElevatedDir;
  exit?: ElevatedDir;
  exitLevel: RoadLevel;
  ramp: boolean;
}

/** 实时车辆和写实交通图共用同层及匝道准入规则。地面普通道路由各自的路权逻辑处理。 */
export function elevatedPassage(grid: Tile[][], x: number, y: number, level: RoadLevel): ElevatedPassage | null {
  const tile = grid[y]?.[x];
  const e = tile?.elevated?.ramp ? tile.elevated : elevatedAt(tile, level);
  if (!isElevatedRoadKind(e)) return null;
  if (e.ramp) {
    if (rampEntryLevel(e, level) !== level || (e.ramp === 'both' && !hasRampPair(grid, x, y))) return null;
    const direction = rampTravelDirection(e, level);
    return { entry: direction, exit: direction, exitLevel: rampExitLevel(e, level), ramp: true };
  }
  return {
    entry: e.oneWay && ELEVATED_OPPOSITE[e.oneWay.from], exit: e.oneWay?.to,
    exitLevel: deckLevel(e), ramp: false,
  };
}
