import { freeBuildingAt } from '@/games/isocity/freeBuildings';
import { Tile } from '@/types/game';
import type { RoadNet } from '@/games/isocity/roadNet/types';
import { canCrossFreeGrid } from '@/games/isocity/roadNet/gridConnections';
import { allowsRoadStep, hasRoadTravel } from '@/games/isocity/roadNet/travel';
import type { WorldClock, TileCoord } from '@/games/isocity/types/realism';
import { CarDirection, TILE_WIDTH, TILE_HEIGHT } from './types';
import { OPPOSITE_DIRECTION } from './constants';
import { allowsLaneMove, createLaneFlowLookup, type LaneFlowLookup } from './trafficSystem';
import {
  getOneWayAxis,
  isCarRoadType,
  isRoadType,
  isBikeAllowedType,
  isEBikeAllowedType,
  isPedestrianWalkableType,
  isRoadBridgeTrack,
  isSlowRoadType,
} from '@/lib/roadTypes';
import { getGateAxis, isPedestrianGateType, isVehicleGateType } from '@/games/isocity/types/orientation';
import {
  ELEVATED_DIRS,
  deckLevel,
  elevatedAt,
  rampIndex,
  rampLength,
  type RoadLevel,
  rampHeightAt,
  rampEntryLevel,
  rampExitLevel,
} from '@/games/isocity/elevated';
import { elevatedPassage, roadPositionKey } from '@/games/isocity/elevatedTravel';
import { levelFromMeters } from '@/games/isocity/roadHeight';
import { roadsideLot } from './roadsideLots';

// 地面按地块复用，桥面只记录本次搜索访问的节点。高程以整数分米编码，避免浮点索引。
let bfsQueue = new Int32Array(0);
let bfsParent = new Int32Array(0);
const bfsDeckParent = new Map<number, number>();

function bfsHeight(key: number, total: number): RoadLevel {
  return key < total ? 0 : levelFromMeters(Math.floor(key / total) / 10);
}

export function clockForRendering(clock: WorldClock, weatherEnabled: boolean): WorldClock {
  return weatherEnabled ? clock : { ...clock, weather: 'clear', weatherIntensity: 0 };
}

// Get opposite direction
export function getOppositeDirection(direction: CarDirection): CarDirection {
  return OPPOSITE_DIRECTION[direction];
}

// Check if a tile is a road or road bridge (vehicles can traverse both)
// Rail bridges are NOT valid for cars
export function isRoadTile(gridData: Tile[][], gridSizeValue: number, x: number, y: number, includePedestrian = false): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (x < 0 || y < 0 || x >= gridSizeValue || y >= gridSizeValue) return false;
  const tile = gridData[y]?.[x];
  if (!tile?.building || tile.elevated?.ramp) return false;
  const type = tile.building.type;
  // Road bridges are valid, rail/high-speed viaduct bridges are not
  if (type === 'bridge') {
    return isRoadBridgeTrack(tile.building.bridgeTrackType);
  }
  if (isVehicleGateType(type)) return true;
  if (isCarRoadType(type) || hasRoadTravel(tile, 'motor')) return true;
  // 自行车道只供行人 / 骑行者使用，机动车不可通行
  return includePedestrian && isRoadType(type);
}

export function getOneWayDirection(gridData: Tile[][], gridSizeValue: number, x: number, y: number): CarDirection | null {
  const tile = gridData[y]?.[x];
  // 曲线的入口、出口方向可能不同，按实际跨过的格边判断，不能猜网格主轴。
  if (!tile || tile.roadEdgeId) return null;
  if (tile.building.roadDirection) return tile.building.roadDirection;
  if (tile.building.type !== 'road_oneway') return null;
  const flipped = tile.building.flipped === true;
  return getOneWayAxis(gridData, gridSizeValue, x, y, true) !== 'ew'
    ? (flipped ? 'south' : 'north')
    : (flipped ? 'west' : 'east');
}

/**
 * 车行门道只允许沿自身通道轴向进出（与桥梁同理）：
 * 返回 true 表示该方向会横穿门柱/围墙，应视作不可进入。
 */
export function blocksVehicleGateEntry(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  direction: CarDirection
): boolean {
  if (x < 0 || y < 0 || x >= gridSizeValue || y >= gridSizeValue) return false;
  const tile = gridData[y]?.[x];
  const type = tile?.building?.type;
  if (!type || !isVehicleGateType(type)) return false;
  const axis = getGateAxis(tile.building.orientation);
  return axis === 'ns'
    ? !(direction === 'north' || direction === 'south')
    : !(direction === 'east' || direction === 'west');
}

/**
 * 车辆在门道处的居中系数（0~1）：驶入门洞时从所在车道平滑收拢到门洞中线，
 * 穿出后再回到原车道，避免车身擦碰门柱、被门柱挡住。
 */
export function getGateLaneFactor(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  progress: number,
  stepX: number,
  stepY: number
): number {
  const isGateAt = (gx: number, gy: number): boolean => {
    if (gx < 0 || gy < 0 || gx >= gridSizeValue || gy >= gridSizeValue) return false;
    return isVehicleGateType(gridData[gy]?.[gx]?.building?.type);
  };
  const RAMP = 0.25;
  let factor = 1;
  if (isGateAt(x, y)) factor = Math.min(factor, Math.min(progress, 1 - progress) / RAMP);
  if (progress > 1 - RAMP && isGateAt(x + stepX, y + stepY)) {
    factor = Math.min(factor, (1 - progress) / RAMP);
  }
  if (progress < RAMP && isGateAt(x - stepX, y - stepY)) {
    factor = Math.min(factor, progress / RAMP);
  }
  return Math.max(0, Math.min(1, factor));
}

// Check if a car can enter a tile from a given direction
// Bridges can only be entered along their orientation (ns bridges: north/south, ew bridges: east/west)
export function canEnterTileFromDirection(gridData: Tile[][], gridSizeValue: number, x: number, y: number, direction: CarDirection): boolean {
  if (x < 0 || y < 0 || x >= gridSizeValue || y >= gridSizeValue) return false;
  const tile = gridData[y]?.[x];
  if (!tile) return false;
  const step = CAR_DIRECTION_STEP[direction];
  const from = gridData[y - step.dy]?.[x - step.dx];
  if (!allowsRoadStep(from, tile, direction, 'motor', gridData)) return false;
  if (from?.building.type === 'bridge' && from.building.bridgeOrientation &&
      from.building.bridgeOrientation !== (step.dx ? 'ns' : 'ew')) return false;
  if (blocksVehicleGateEntry(gridData, gridSizeValue, x - step.dx, y - step.dy, direction)) return false;
  
  // If it's a bridge, check if the direction matches the bridge orientation
  if (tile.building.type === 'bridge') {
    // Rail / high-speed viaduct bridges are not valid for cars
    if (!isRoadBridgeTrack(tile.building.bridgeTrackType)) return false;
    
    const orientation = tile.building.bridgeOrientation;
    // ns bridges only allow north/south travel
    if (orientation === 'ns' && (direction === 'north' || direction === 'south')) return true;
    // ew bridges only allow east/west travel
    if (orientation === 'ew' && (direction === 'east' || direction === 'west')) return true;
    // Direction doesn't match bridge orientation - can't enter
    return false;
  }

  // 车行门道（小区大门 / 道闸 / 公园大门等）同样只能沿门洞通道轴向驶入
  if (isVehicleGateType(tile.building.type)) {
    return !blocksVehicleGateEntry(gridData, gridSizeValue, x, y, direction);
  }
  
  // Regular roads can be entered from any direction; one-way roads only from their flow direction
  if (!tile.roadEdgeId && tile.building.type === 'road_oneway') {
    return direction === getOneWayDirection(gridData, gridSizeValue, x, y);
  }
  return isCarRoadType(tile.building.type) || hasRoadTravel(tile, 'motor');
}

// Get available direction options from a tile
const CAR_DIRECTION_STEP: Record<CarDirection, { dx: number; dy: number }> = {
  north: { dx: -1, dy: 0 },
  south: { dx: 1, dy: 0 },
  east: { dx: 0, dy: -1 },
  west: { dx: 0, dy: 1 },
};

export function getDirectionOptions(gridData: Tile[][], gridSizeValue: number, x: number, y: number, includeRamps = false): CarDirection[] {
  const options: CarDirection[] = [];
  const currentOneWay = getOneWayDirection(gridData, gridSizeValue, x, y);
  const candidates: { dir: CarDirection; nx: number; ny: number }[] = [
    { dir: 'north', nx: x - 1, ny: y },
    { dir: 'east', nx: x, ny: y - 1 },
    { dir: 'south', nx: x + 1, ny: y },
    { dir: 'west', nx: x, ny: y + 1 },
  ];

  for (const { dir, nx, ny } of candidates) {
    if (currentOneWay && dir !== currentOneWay) continue;
    if (includeRamps && gridData[ny]?.[nx]?.elevated?.ramp) {
      if (canVehicleEnterCell(gridData, gridSizeValue, nx, ny, dir, 0)) options.push(dir);
      continue;
    }
    if (!isRoadTile(gridData, gridSizeValue, nx, ny)) continue;
    if (!canEnterTileFromDirection(gridData, gridSizeValue, nx, ny, dir)) continue;
    // 死胡同门道（穿过门洞后不是可继续车行的路）：不主动拐进去，避免车辆进门后原地掉头
    if (isVehicleGateType(gridData[ny]?.[nx]?.building?.type)) {
      const step = CAR_DIRECTION_STEP[dir];
      const beyondX = nx + step.dx;
      const beyondY = ny + step.dy;
      if (!isRoadTile(gridData, gridSizeValue, beyondX, beyondY) ||
          blocksVehicleGateEntry(gridData, gridSizeValue, beyondX, beyondY, dir)) {
        continue;
      }
    }
    options.push(dir);
  }
  return options;
}

/**
 * 机动车可走的下一步方向：在道路连通（getDirectionOptions）的基础上叠加车道规则
 * （靠右行驶 + 按路面箭头行驶，见 allowsLaneMove）。普通单格双向路不受影响。
 */
export function getVehicleDirectionOptions(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  flowLookup?: LaneFlowLookup
): CarDirection[] {
  const lookup = flowLookup ?? createLaneFlowLookup(gridData, gridSizeValue);
  const from = lookup.at(x, y);
  const options: CarDirection[] = [];
  for (const dir of getDirectionOptions(gridData, gridSizeValue, x, y)) {
    const step = CAR_DIRECTION_STEP[dir];
    if (allowsLaneMove(from, dir, lookup.at(x + step.dx, y + step.dy))) options.push(dir);
  }
  return options;
}

// Pick next direction for vehicle movement（遵守车道规则：不逆行、只在路口格转弯）
// On bridges, cars can only go straight (no turning)
// Cars can only enter bridges from valid directions matching the bridge orientation
export function pickNextDirection(
  previousDirection: CarDirection,
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number
): CarDirection | null {
  const geoOptions = getDirectionOptions(gridData, gridSizeValue, x, y);
  if (geoOptions.length === 0) return null;

  const flowLookup = createLaneFlowLookup(gridData, gridSizeValue);
  const validOptions = getVehicleDirectionOptions(gridData, gridSizeValue, x, y, flowLookup);
  if (validOptions.length === 0) return null;

  // Check if current tile is a bridge or vehicle gate - if so, only allow going straight
  const currentTile = gridData[y]?.[x];
  if (currentTile && (currentTile.building.type === 'bridge' || isVehicleGateType(currentTile.building.type))) {
    // On a bridge or inside a gate opening, only continue in the same direction (no turning)
    if (validOptions.includes(previousDirection)) {
      return previousDirection;
    }
    // If we can't continue straight, fall back to normal behavior
  }

  const incoming = getOppositeDirection(previousDirection);
  const filtered = validOptions.filter(dir => dir !== incoming);
  const pool = filtered.length > 0 ? filtered : validOptions;
  return pool[Math.floor(Math.random() * pool.length)];
}

// The old search expanded distance 20 and inspected its neighbours too.
// Keep that range independent of map size, including after several expansions.
const ROAD_RADIUS = 21;
const ROAD_STRIDE = 2 * ROAD_RADIUS + 1;
const ROAD_BFS_MAX_SIZE = ROAD_STRIDE ** 2;
const ROAD_BFS_QUEUE_X = new Int32Array(ROAD_BFS_MAX_SIZE);
const ROAD_BFS_QUEUE_Y = new Int32Array(ROAD_BFS_MAX_SIZE);
const ROAD_BFS_QUEUE_DIST = new Uint8Array(ROAD_BFS_MAX_SIZE);
const ROAD_BFS_VISITED = new Uint16Array(ROAD_BFS_MAX_SIZE);
let roadSearchId = 0;

// Direction offsets for 8-directional search
const ADJ_DX = [-1, 1, 0, 0, -1, -1, 1, 1];
const ADJ_DY = [0, 0, -1, 1, -1, 1, -1, 1];

// Find the nearest road tile adjacent to a building
// PERF: Uses pre-allocated typed arrays and numeric visited keys
export function findNearestRoadToBuilding(
  gridData: Tile[][],
  gridSizeValue: number,
  buildingX: number,
  buildingY: number,
  includePedestrian = false
): { x: number; y: number } | null {
  if (freeBuildingAt(gridData, buildingX, buildingY)) {
    const front = roadsideLot(gridData, buildingX, buildingY)?.front;
    if (!front || !includePedestrian && !isCarRoadType(front.kind)) return null;
    return isRoadTile(gridData, gridSizeValue, front.access.x, front.access.y, includePedestrian) ? front.access : null;
  }
  if (!Number.isInteger(buildingX) || !Number.isInteger(buildingY)) return null;
  // Check adjacent tiles first (distance 1) - including diagonals
  for (let d = 0; d < 8; d++) {
    const nx = buildingX + ADJ_DX[d];
    const ny = buildingY + ADJ_DY[d];
    if (!gridData[ny]?.[nx]?.terrainSpan && isRoadTile(gridData, gridSizeValue, nx, ny, includePedestrian)) {
      return { x: nx, y: ny };
    }
  }
  
  if (++roadSearchId > 0xffff) {
    ROAD_BFS_VISITED.fill(0);
    roadSearchId = 1;
  }
  const center = ROAD_RADIUS * ROAD_STRIDE + ROAD_RADIUS;
  // BFS using pre-allocated arrays
  let queueHead = 0;
  let queueTail = 1;
  ROAD_BFS_QUEUE_X[0] = buildingX;
  ROAD_BFS_QUEUE_Y[0] = buildingY;
  ROAD_BFS_QUEUE_DIST[0] = 0;
  ROAD_BFS_VISITED[center] = roadSearchId;
  
  while (queueHead < queueTail && queueTail < ROAD_BFS_MAX_SIZE) {
    const cx = ROAD_BFS_QUEUE_X[queueHead];
    const cy = ROAD_BFS_QUEUE_Y[queueHead];
    const dist = ROAD_BFS_QUEUE_DIST[queueHead];
    queueHead++;
    
    if (dist >= ROAD_RADIUS) break;
    
    for (let d = 0; d < 8; d++) {
      const nx = cx + ADJ_DX[d];
      const ny = cy + ADJ_DY[d];
      
      if (nx < 0 || ny < 0 || nx >= gridSizeValue || ny >= gridSizeValue) continue;
      
      const visitedIdx = center + (ny - buildingY) * ROAD_STRIDE + nx - buildingX;
      if (ROAD_BFS_VISITED[visitedIdx] === roadSearchId) continue;
      ROAD_BFS_VISITED[visitedIdx] = roadSearchId;
      
      if (!gridData[ny]?.[nx]?.terrainSpan && isRoadTile(gridData, gridSizeValue, nx, ny, includePedestrian)) {
        return { x: nx, y: ny };
      }
      
      ROAD_BFS_QUEUE_X[queueTail] = nx;
      ROAD_BFS_QUEUE_Y[queueTail] = ny;
      ROAD_BFS_QUEUE_DIST[queueTail] = dist + 1;
      queueTail++;
    }
  }
  
  return null;
}

/** 居民、货车和过境车可顺行穿越高架；停车、公交和应急服务继续使用地面寻路。 */
export function findDrivingPath(grid: Tile[][], size: number, x: number, y: number, toX: number, toY: number) {
  return findPathOnRoads(grid, size, x, y, toX, toY, false, true, true);
}

// 若起点或终点已在道路上，必须走到该格。只有建筑才需要就近寻找接入道路。
// respectLaneFlow = true 时按车道规则寻路（机动车顺行、不逆行，只在路口格转弯；行人不受此限）。
// PERF: Uses pre-allocated typed arrays to avoid GC pressure from path copying
export function findPathOnRoads(
  gridData: Tile[][],
  gridSizeValue: number,
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  includePedestrian = false,
  respectLaneFlow = false,
  allowElevated = false
): TileCoord[] | null {
  const targetRoad = isRoadTile(gridData, gridSizeValue, targetX, targetY, includePedestrian)
    ? { x: targetX, y: targetY }
    : findNearestRoadToBuilding(gridData, gridSizeValue, targetX, targetY, includePedestrian);
  if (!targetRoad) return null;
  
  const startRoad = isRoadTile(gridData, gridSizeValue, startX, startY, includePedestrian)
    ? { x: startX, y: startY }
    : findNearestRoadToBuilding(gridData, gridSizeValue, startX, startY, includePedestrian);
  if (!startRoad) return null;
  
  // If start and target roads are the same, return a simple path
  if (startRoad.x === targetRoad.x && startRoad.y === targetRoad.y) {
    return [{ x: startRoad.x, y: startRoad.y }];
  }
  
  // 居民自驾与货车可走高架。坡上两个方向各占一个入口层，同一坐标的上下层互不影响。
  const layered = allowElevated && !includePedestrian;
  const total = gridSizeValue * gridSizeValue;
  if (bfsQueue.length < total) bfsQueue = new Int32Array(total);
  if (bfsParent.length < total) bfsParent = new Int32Array(total);
  let queueHead = 0;
  let queueTail = 1;
  const start = startRoad.y * gridSizeValue + startRoad.x;
  bfsQueue[0] = start;
  // 0 表示未访问，父节点用 index + 1 存储，-1 表示起点。
  bfsParent[start] = -1;
  const flow = respectLaneFlow || layered ? createLaneFlowLookup(gridData, gridSizeValue) : undefined;
  let foundIdx = -1;
  while (queueHead < queueTail) {
    const currentIdx = bfsQueue[queueHead++];
    const flat = currentIdx % total;
    const cx = flat % gridSizeValue;
    const cy = (flat / gridSizeValue) | 0;
    const level = bfsHeight(currentIdx, total);
    if (level === 0 && cx === targetRoad.x && cy === targetRoad.y) {
      foundIdx = currentIdx;
      break;
    }
    const exit = layered ? levelAfterLeavingTile(gridData, gridSizeValue, cx, cy, level) : 0;
    const directions = layered
      ? getVehicleDirectionOptionsAtLevel(gridData, gridSizeValue, cx, cy, level, flow)
      : ELEVATED_DIRS;
    for (const dir of directions) {
      const step = CAR_DIRECTION_STEP[dir];
      const nx = cx + step.dx;
      const ny = cy + step.dy;
      if (nx < 0 || ny < 0 || nx >= gridSizeValue || ny >= gridSizeValue) continue;
      const index = roadPositionKey(gridSizeValue, nx, ny, exit);
      if (exit ? bfsDeckParent.has(index) : bfsParent[index]) continue;
      if (!layered) {
        if (!isRoadTile(gridData, gridSizeValue, nx, ny, includePedestrian)) continue;
        if (includePedestrian ? !allowsRoadStep(gridData[cy][cx], gridData[ny][nx], dir, 'pedestrian', gridData) :
            !canEnterTileFromDirection(gridData, gridSizeValue, nx, ny, dir)) continue;
        if (flow && !allowsLaneMove(flow.at(cx, cy), dir, flow.at(nx, ny))) continue;
      }
      if (exit) bfsDeckParent.set(index, currentIdx);
      else bfsParent[index] = currentIdx + 1;
      if (queueTail === bfsQueue.length) {
        const larger = new Int32Array(queueTail * 2);
        larger.set(bfsQueue);
        bfsQueue = larger;
      }
      bfsQueue[queueTail++] = index;
    }
  }

  const pathReverse: TileCoord[] = [];
  for (let idx = foundIdx; idx >= 0; idx = idx < total ? bfsParent[idx] - 1 : bfsDeckParent.get(idx)!) {
    const level = bfsHeight(idx, total);
    const flat = idx % total;
    const x = flat % gridSizeValue, y = (flat / gridSizeValue) | 0;
    pathReverse.push(level ? { x, y, level } : { x, y });
  }
  for (let i = 0; i < queueTail; i++) if (bfsQueue[i] < total) bfsParent[bfsQueue[i]] = 0;
  if (bfsDeckParent.size) bfsDeckParent.clear();
  return foundIdx < 0 ? null : pathReverse.reverse();
}

// ============================================================================
// 分出行模式的通行与寻路（行人 / 自行车 / 电动车）
// 与上方机动车寻路解耦：汽车、公交、警车继续走 includePedestrian=false 的原接口。
// ============================================================================

export type PathMode = 'pedestrian' | 'bicycle' | 'ebike';

export function isTraversableTileForMode(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  mode: PathMode
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (x < 0 || y < 0 || x >= gridSizeValue || y >= gridSizeValue) return false;
  // 网格与 gridSize 可能短暂不同步（如换档/扩图瞬间），这里做空值兜底避免抛异常
  const tile = gridData[y]?.[x];
  if (!tile?.building) return false;
  const type = tile.building.type;
  if (hasRoadTravel(tile, mode)) return true;
  if (type === 'bridge') {
    return isRoadBridgeTrack(tile.building.bridgeTrackType);
  }
  if (mode === 'pedestrian') return isPedestrianWalkableType(type) || isPedestrianGateType(type);
  if (mode === 'bicycle') return isBikeAllowedType(type) || isVehicleGateType(type);
  return isEBikeAllowedType(type) || isVehicleGateType(type);
}

/** 判断能否以 direction 方向进入目标格（考虑桥梁轴向与单行道顺行） */
export function canEnterTileForMode(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  direction: CarDirection,
  mode: PathMode
): boolean {
  if (!isTraversableTileForMode(gridData, gridSizeValue, x, y, mode)) return false;
  const tile = gridData[y]?.[x];
  if (!tile?.building) return false;
  const step = CAR_DIRECTION_STEP[direction];
  if (!allowsRoadStep(gridData[y - step.dy]?.[x - step.dx], tile, direction, mode, gridData)) return false;
  if (tile.building.type === 'bridge') {
    const orientation = tile.building.bridgeOrientation;
    if (orientation === 'ns') return direction === 'north' || direction === 'south';
    if (orientation === 'ew') return direction === 'east' || direction === 'west';
    return true;
  }
  // 门道只沿自身通道轴向进出
  if (isPedestrianGateType(tile.building.type)) {
    const axis = getGateAxis(tile.building.orientation);
    return axis === 'ns'
      ? direction === 'north' || direction === 'south'
      : direction === 'east' || direction === 'west';
  }
  // 非机动车顺向驶入单行道（不逆行进入），行人不受单行道限制
  if (!tile.roadEdgeId && tile.building.type === 'road_oneway' && mode !== 'pedestrian') {
    return direction === getOneWayDirection(gridData, gridSizeValue, x, y);
  }
  return true;
}

export function getDirectionOptionsForMode(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  mode: PathMode
): CarDirection[] {
  const options: CarDirection[] = [];
  const candidates: { dir: CarDirection; nx: number; ny: number }[] = [
    { dir: 'north', nx: x - 1, ny: y },
    { dir: 'east', nx: x, ny: y - 1 },
    { dir: 'south', nx: x + 1, ny: y },
    { dir: 'west', nx: x, ny: y + 1 },
  ];
  for (const { dir, nx, ny } of candidates) {
    if (canEnterTileForMode(gridData, gridSizeValue, nx, ny, dir, mode)) {
      options.push(dir);
    }
  }

  // 当前格在桥上或门道上时只允许沿自身轴向行驶，禁止横向拐入两侧
  const selfTile = gridData[y]?.[x];
  if (selfTile?.building.type === 'bridge') {
    const orientation = selfTile.building.bridgeOrientation;
    if (orientation === 'ns') return options.filter(d => d === 'north' || d === 'south');
    if (orientation === 'ew') return options.filter(d => d === 'east' || d === 'west');
  }
  if (selfTile && isPedestrianGateType(selfTile.building.type)) {
    const axis = getGateAxis(selfTile.building.orientation);
    return options.filter(d =>
      axis === 'ns' ? d === 'north' || d === 'south' : d === 'east' || d === 'west'
    );
  }
  return options;
}

/** 查找离目标最近的可供指定模式通行的地块（起点本身合法时优先返回起点） */
export function findNearestTileForMode(
  gridData: Tile[][],
  gridSizeValue: number,
  buildingX: number,
  buildingY: number,
  mode: PathMode,
  maxDistance = 20
): { x: number; y: number } | null {
  if (!Number.isFinite(buildingX) || !Number.isFinite(buildingY)) return null;
  if (buildingX < 0 || buildingY < 0 || buildingX >= gridSizeValue || buildingY >= gridSizeValue) return null;
  if (freeBuildingAt(gridData, buildingX, buildingY)) {
    const front = roadsideLot(gridData, buildingX, buildingY)?.front;
    if (!front || (mode === 'ebike' && !isEBikeAllowedType(front.kind))) return null;
    return isTraversableTileForMode(gridData, gridSizeValue, front.access.x, front.access.y, mode) ? front.access : null;
  }
  if (!Number.isInteger(buildingX) || !Number.isInteger(buildingY)) return null;
  if (isTraversableTileForMode(gridData, gridSizeValue, buildingX, buildingY, mode)) {
    return { x: buildingX, y: buildingY };
  }

  const queue: { x: number; y: number; dist: number }[] = [{ x: buildingX, y: buildingY, dist: 0 }];
  const visited = new Set<number>([buildingY * gridSizeValue + buildingX]);
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.dist >= maxDistance) break;
    for (let d = 0; d < 8; d++) {
      const nx = cur.x + ADJ_DX[d];
      const ny = cur.y + ADJ_DY[d];
      if (nx < 0 || ny < 0 || nx >= gridSizeValue || ny >= gridSizeValue) continue;
      const key = ny * gridSizeValue + nx;
      if (visited.has(key)) continue;
      visited.add(key);
      if (!gridData[ny]?.[nx]?.terrainSpan && isTraversableTileForMode(gridData, gridSizeValue, nx, ny, mode)) {
        return { x: nx, y: ny };
      }
      queue.push({ x: nx, y: ny, dist: cur.dist + 1 });
    }
  }
  return null;
}

/** 寻路权重：数值越小越受该出行模式偏爱（慢行道权重低于机动车道） */
function getStepCostForMode(type: string, mode: PathMode): number {
  if (mode === 'pedestrian') {
    if (type === 'pedestrian_path' || type === 'community_path') return 6;
    if (type === 'bike_lane') return 7;
    if (type === 'cobblestone_road') return 8;
    if (type === 'community_road') return 9;
    if (type === 'garage_ramp') return 20;
    return 10;
  }
  // 自行车 / 电动车：自行车道是绝对主场，其次鹅卵石慢行街与宅间步道
  if (type === 'bike_lane') return 5;
  if (type === 'cobblestone_road' || type === 'community_path') return 8;
  if (mode === 'bicycle' && type === 'pedestrian_path') return 11;
  if (type === 'dirt_road' || type === 'garage_ramp') return 13;
  if (type === 'community_road') return 11;
  if (isSlowRoadType(type)) return 8;
  return 10;
}

/**
 * 分模式加权最短路（Dijkstra + 二叉最小堆）。
 * 只在实体出生 / 重新规划目的地时调用（非逐帧），网格 2048 节点上限内开销极小。
 */
export function findPathForMode(
  gridData: Tile[][],
  gridSizeValue: number,
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  mode: PathMode
): { x: number; y: number }[] | null {
  const targetRoad = findNearestTileForMode(gridData, gridSizeValue, targetX, targetY, mode);
  if (!targetRoad) return null;
  const startRoad = findNearestTileForMode(gridData, gridSizeValue, startX, startY, mode);
  if (!startRoad) return null;
  if (startRoad.x === targetRoad.x && startRoad.y === targetRoad.y) {
    return [{ x: startRoad.x, y: startRoad.y }];
  }

  const MAX_NODES = 2048;
  const bestCost = new Map<number, number>();
  const parent = new Map<number, number>();
  const closed = new Set<number>();

  // 二叉最小堆：heapCost[n] / heapIdx[n] 表示第 n 个堆条目（两个数组同步维护）
  const heapCost: number[] = [];
  const heapIdx: number[] = [];
  const heapPush = (cost: number, nodeIdx: number) => {
    let i = heapCost.length;
    heapCost.push(cost);
    heapIdx.push(nodeIdx);
    // 上浮：父节点条目下标为 (i - 1) >> 1
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapCost[p] <= cost) break;
      heapCost[i] = heapCost[p];
      heapIdx[i] = heapIdx[p];
      i = p;
    }
    heapCost[i] = cost;
    heapIdx[i] = nodeIdx;
  };
  const heapPop = (): { cost: number; nodeIdx: number } | null => {
    const n = heapCost.length;
    if (n === 0) return null;
    const topCost = heapCost[0];
    const topIdx = heapIdx[0];
    const lastPos = n - 1;
    const lastCost = heapCost[lastPos];
    const lastIdx = heapIdx[lastPos];
    heapCost.length = lastPos;
    heapIdx.length = lastPos;
    if (lastPos > 0) {
      // 下沉：在 [0, lastPos) 内为末尾条目寻找位置
      let i = 0;
      const half = lastPos >> 1;
      while (i < half) {
        let child = i * 2 + 1;
        const right = child + 1;
        if (right < lastPos && heapCost[right] < heapCost[child]) child = right;
        if (lastCost <= heapCost[child]) break;
        heapCost[i] = heapCost[child];
        heapIdx[i] = heapIdx[child];
        i = child;
      }
      heapCost[i] = lastCost;
      heapIdx[i] = lastIdx;
    }
    return { cost: topCost, nodeIdx: topIdx };
  };

  const startIdx = startRoad.y * gridSizeValue + startRoad.x;
  const targetIdx = targetRoad.y * gridSizeValue + targetRoad.x;
  bestCost.set(startIdx, 0);
  heapPush(0, startIdx);

  const DX = [-1, 1, 0, 0];
  const DY = [0, 0, -1, 1];
  const DIRS: CarDirection[] = ['north', 'south', 'east', 'west'];
  let found = false;
  let expanded = 0;

  while (expanded < MAX_NODES) {
    const node = heapPop();
    if (!node) break;
    const { cost, nodeIdx } = node;
    if (!Number.isFinite(nodeIdx) || !Number.isFinite(cost)) continue;
    if (closed.has(nodeIdx)) continue;
    closed.add(nodeIdx);
    expanded++;

    if (nodeIdx === targetIdx) {
      found = true;
      break;
    }

    const cx = nodeIdx % gridSizeValue;
    const cy = Math.floor(nodeIdx / gridSizeValue);
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= gridSizeValue || ny >= gridSizeValue) continue;
      const dir = DIRS[d];
      if (!canEnterTileForMode(gridData, gridSizeValue, nx, ny, dir, mode)) continue;

      const nIdx = ny * gridSizeValue + nx;
      if (closed.has(nIdx)) continue;
      const stepCost = getStepCostForMode(gridData[ny]?.[nx]?.building.type ?? 'grass', mode);
      const nextCost = cost + stepCost;
      const prevBest = bestCost.get(nIdx);
      if (prevBest === undefined || nextCost < prevBest) {
        bestCost.set(nIdx, nextCost);
        parent.set(nIdx, nodeIdx);
        heapPush(nextCost, nIdx);
      }
    }
  }

  if (!found) return null;

  const path: { x: number; y: number }[] = [];
  let cur: number | undefined = targetIdx;
  while (cur !== undefined) {
    path.push({ x: cur % gridSizeValue, y: Math.floor(cur / gridSizeValue) });
    cur = parent.get(cur);
  }
  return path.reverse();
}

// Get direction from current tile to next tile
export function getDirectionToTile(fromX: number, fromY: number, toX: number, toY: number): CarDirection | null {
  const dx = toX - fromX;
  const dy = toY - fromY;
  
  if (dx === -1 && dy === 0) return 'north';
  if (dx === 1 && dy === 0) return 'south';
  if (dx === 0 && dy === -1) return 'east';
  if (dx === 0 && dy === 1) return 'west';
  
  return null;
}

// Aircraft and ships use fixed isometric coordinates for their routes and speeds.
// Only their 3D models apply terrain height and camera rotation.
export function gridToScreen(x: number, y: number, offsetX: number, offsetY: number) {
  return { screenX: (x - y) * TILE_WIDTH / 2 + offsetX, screenY: (x + y) * TILE_HEIGHT / 2 + offsetY };
}

export function screenToGridFloat(screenX: number, screenY: number, offsetX: number, offsetY: number) {
  const x = (screenX - offsetX) / TILE_WIDTH - 0.5;
  const y = (screenY - offsetY) / TILE_HEIGHT - 0.5;
  return { gridX: x + y, gridY: y - x };
}

export function screenToGrid(screenX: number, screenY: number, offsetX: number, offsetY: number) {
  const { gridX, gridY } = screenToGridFloat(screenX, screenY, offsetX, offsetY);
  return { gridX: Math.round(gridX), gridY: Math.round(gridY) };
}

// ============================================================================
// 高架层通行规则（地面、高架主线、上下匝道与跨层联络匝道）
// ============================================================================

/**
 * 指定层上的机动车道判定（含车辆当前所在格）：
 *  - level 0：地面机动车道（沿用 isRoadTile）+ 上匝道（车辆驶上匝道时仍在 0 层）
 *  - level > 0：对应高度的高架主线及从该高度进入的匝道
 */
export function isMotorRoadAtLevel(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  level: RoadLevel
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (x < 0 || y < 0 || x >= gridSizeValue || y >= gridSizeValue) return false;
  const tile = gridData[y]?.[x];
  if (!tile?.building) return false;
  if (level || tile.elevated?.ramp) return !!elevatedPassage(gridData, x, y, level);
  return isRoadTile(gridData, gridSizeValue, x, y);
}

/**
 * 车辆（当前处于 level 层）沿 direction 驶入 (x, y) 是否合法。
 * 匝道只有一个合法进入方向：上匝道从低端（地面层）驶入，下匝道从高端（高架层）驶入。
 */
export function canVehicleEnterCell(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  direction: CarDirection,
  level: RoadLevel
): boolean {
  if (x < 0 || y < 0 || x >= gridSizeValue || y >= gridSizeValue) return false;
  const tile = gridData[y]?.[x];
  if (!tile?.building) return false;
  const e = tile.elevated;
  const step = CAR_DIRECTION_STEP[direction];
  const from = gridData[y - step.dy]?.[x - step.dx];
  const source = from?.elevated?.ramp ? from.elevated : elevatedAt(from, level);
  if (source?.oneWay && source.oneWay.to !== direction) return false;
  if (!level && e?.ramp && !allowsRoadStep(from, tile, direction)) return false;
  if (level || e?.ramp) {
    const passage = elevatedPassage(gridData, x, y, level);
    if (!passage || (passage.entry && passage.entry !== direction)) return false;
    if (!e?.ramp) return true;
    // 坡道的高低两端只能接对应的主线和地面，不能通过断坡或直接串入另一条坡道。
    const uphill = level === (e.baseLevel ?? 0);
    const remaining = uphill ? rampLength(e) - rampIndex(e) : rampIndex(e) + 1;
    const endX = x + remaining * step.dx;
    const endY = y + remaining * step.dy;
    const endLevel = uphill ? deckLevel(e) : e.baseLevel;
    if (endLevel) {
      const end = elevatedPassage(gridData, endX, endY, endLevel);
      return !!end && !end.ramp && (!end.entry || end.entry === direction);
    }
    return isRoadTile(gridData, gridSizeValue, endX, endY) &&
      canEnterTileFromDirection(gridData, gridSizeValue, endX, endY, direction);
  }
  if (!isRoadTile(gridData, gridSizeValue, x, y)) return false;
  return canEnterTileFromDirection(gridData, gridSizeValue, x, y, direction);
}

/** 指定层上当前格可驶向的方向（匝道内只允许沿坡向直行） */
export function getDirectionOptionsAtLevel(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  level: RoadLevel
): CarDirection[] {
  const tile = gridData[y]?.[x];
  if (!tile) return [];
  if (!level && !tile.elevated?.ramp) {
    return isRoadTile(gridData, gridSizeValue, x, y) ? getDirectionOptions(gridData, gridSizeValue, x, y, true) : [];
  }
  const passage = elevatedPassage(gridData, x, y, level);
  if (!passage) return [];
  if (passage.exit) {
    const dir = passage.exit;
    const step = CAR_DIRECTION_STEP[dir];
    return canVehicleEnterCell(gridData, gridSizeValue, x + step.dx, y + step.dy, dir, passage.exitLevel) ? [dir] : [];
  }
  const options: CarDirection[] = [];
  for (const dir of ELEVATED_DIRS) {
    const step = CAR_DIRECTION_STEP[dir];
    const nx = x + step.dx;
    const ny = y + step.dy;
    if (canVehicleEnterCell(gridData, gridSizeValue, nx, ny, dir, level)) options.push(dir);
  }
  return options;
}

/** 分层版机动车方向选项：level 0 在地面车道规则基础上追加“上匝道入口”；高架按同层连通与单行出口通行 */
export function getVehicleDirectionOptionsAtLevel(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  level: RoadLevel,
  flowLookup?: LaneFlowLookup,
  roadNet?: RoadNet
): CarDirection[] {
  const directions = getDirectionOptionsAtLevel(gridData, gridSizeValue, x, y, level);
  const hereTile = gridData[y]?.[x];
  if (level || hereTile?.elevated?.ramp) return directions;
  // 自由道路格：格内沿曲线行驶，不受网格车道箭头约束
  if (hereTile?.roadEdgeId) {
    return roadNet ? directions.filter(dir => canCrossFreeGrid(roadNet, gridData, x, y, dir)) : directions;
  }
  const lookup = flowLookup ?? createLaneFlowLookup(gridData, gridSizeValue);
  const from = lookup.at(x, y);
  const options: CarDirection[] = [];
  for (const dir of directions) {
    const step = CAR_DIRECTION_STEP[dir];
    if (roadNet && !canCrossFreeGrid(roadNet, gridData, x, y, dir)) continue;
    if (allowsLaneMove(from, dir, lookup.at(x + step.dx, y + step.dy))) options.push(dir);
  }
  return options;
}

/** 分层版下一方向选择（匝道内强制直行；地面桥梁 / 门道仍只许直行；高架出入口有向通行） */
export function pickNextDirectionAtLevel(
  previousDirection: CarDirection,
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  level: RoadLevel,
  roadNet?: RoadNet
): CarDirection | null {
  const base = getVehicleDirectionOptionsAtLevel(gridData, gridSizeValue, x, y, level, undefined, roadNet);
  if (base.length === 0) return null;
  const tile = gridData[y]?.[x];
  if (tile?.elevated?.ramp) {
    return base.includes(previousDirection) ? previousDirection : base[0];
  }
  if (level === 0 && tile && (tile.building.type === 'bridge' || isVehicleGateType(tile.building.type))) {
    if (base.includes(previousDirection)) return previousDirection;
  }
  const incoming = getOppositeDirection(previousDirection);
  const filtered = base.filter(dir => dir !== incoming);
  const pool = filtered.length > 0 ? filtered : base;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** 车辆驶离 (x, y) 格后所处的层：离开匝道时切换到对端层 */
export function levelAfterLeavingTile(
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number,
  level: RoadLevel
): RoadLevel {
  const e = gridData[y]?.[x]?.elevated;
  if (e?.ramp) return rampExitLevel(e, level);
  return level;
}

/** 车辆渲染高程。0 为地面，每单位为 7.2 米，匝道与坡面使用同一条曲线。 */
export function vehicleElevationUnits(
  gridData: Tile[][],
  gridSizeValue: number,
  tileX: number,
  tileY: number,
  level: RoadLevel,
  progress: number
): number {
  if (tileX < 0 || tileY < 0 || tileX >= gridSizeValue || tileY >= gridSizeValue) return level;
  const e = gridData[tileY]?.[tileX]?.elevated;
  if (e?.ramp) {
    return rampHeightAt(e, rampEntryLevel(e, level) === (e.baseLevel ?? 0) ? progress : 1 - progress);
  }
  return level;
}
