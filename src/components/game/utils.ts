import { Tile } from '@/types/game';
import type { WorldClock } from '@/games/isocity/types/realism';
import { CarDirection, TILE_WIDTH, TILE_HEIGHT } from './types';
import { OPPOSITE_DIRECTION } from './constants';
import { getViewRotation, getRotationGridSize, viewToWorld } from './viewRotation';
import {
  isCarRoadType,
  isRoadType,
  isBikeAllowedType,
  isEBikeAllowedType,
  isPedestrianWalkableType,
  isRoadBridgeTrack,
  isSlowRoadType,
} from '@/lib/roadTypes';
import { getGateAxis, isPedestrianGateType, isVehicleGateType } from '@/games/isocity/types/orientation';

// PERF: Pre-allocated typed arrays for BFS pathfinding to reduce GC pressure
// Max path length of 2048 nodes should be sufficient for most city sizes
const MAX_PATH_LENGTH = 2048;
const BFS_QUEUE_X = new Int16Array(MAX_PATH_LENGTH);
const BFS_QUEUE_Y = new Int16Array(MAX_PATH_LENGTH);
const BFS_PARENT_X = new Int16Array(MAX_PATH_LENGTH); // Parent index for path reconstruction
const BFS_PARENT_Y = new Int16Array(MAX_PATH_LENGTH);
const BFS_VISITED = new Uint8Array(256 * 256); // Max 256x256 grid size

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
  if (!tile?.building) return false;
  const type = tile.building.type;
  // Road bridges are valid, rail/high-speed viaduct bridges are not
  if (type === 'bridge') {
    return isRoadBridgeTrack(tile.building.bridgeTrackType);
  }
  if (type === 'pedestrian_path') return includePedestrian;
  if (isVehicleGateType(type)) return true;
  if (isCarRoadType(type)) return true;
  // 自行车道只供行人 / 骑行者使用，机动车不可通行
  return includePedestrian && isRoadType(type);
}

// One-way roads derive their axis from neighbouring roads; `flipped` reverses the flow.
function getOneWayAxis(gridData: Tile[][], gridSizeValue: number, x: number, y: number): 'ns' | 'ew' {
  const ns = isRoadTile(gridData, gridSizeValue, x - 1, y) || isRoadTile(gridData, gridSizeValue, x + 1, y);
  const ew = isRoadTile(gridData, gridSizeValue, x, y - 1) || isRoadTile(gridData, gridSizeValue, x, y + 1);
  return ns && !ew ? 'ns' : ew && !ns ? 'ew' : 'ns';
}

export function getOneWayDirection(gridData: Tile[][], gridSizeValue: number, x: number, y: number): CarDirection | null {
  const tile = gridData[y]?.[x];
  if (!tile || tile.building.type !== 'road_oneway') return null;
  const flipped = tile.building.flipped === true;
  return getOneWayAxis(gridData, gridSizeValue, x, y) === 'ns'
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
function canEnterTileFromDirection(gridData: Tile[][], gridSizeValue: number, x: number, y: number, direction: CarDirection): boolean {
  if (x < 0 || y < 0 || x >= gridSizeValue || y >= gridSizeValue) return false;
  const tile = gridData[y]?.[x];
  if (!tile) return false;
  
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
  if (tile.building.type === 'road_oneway') {
    return direction === getOneWayDirection(gridData, gridSizeValue, x, y);
  }
  return isCarRoadType(tile.building.type);
}

// Get available direction options from a tile
const CAR_DIRECTION_STEP: Record<CarDirection, { dx: number; dy: number }> = {
  north: { dx: -1, dy: 0 },
  south: { dx: 1, dy: 0 },
  east: { dx: 0, dy: -1 },
  west: { dx: 0, dy: 1 },
};

export function getDirectionOptions(gridData: Tile[][], gridSizeValue: number, x: number, y: number): CarDirection[] {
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

// Pick next direction for vehicle movement
// On bridges, cars can only go straight (no turning)
// Cars can only enter bridges from valid directions matching the bridge orientation
export function pickNextDirection(
  previousDirection: CarDirection,
  gridData: Tile[][],
  gridSizeValue: number,
  x: number,
  y: number
): CarDirection | null {
  const options = getDirectionOptions(gridData, gridSizeValue, x, y);
  if (options.length === 0) return null;
  
  // Check if current tile is a bridge or vehicle gate - if so, only allow going straight
  const currentTile = gridData[y]?.[x];
  if (currentTile && (currentTile.building.type === 'bridge' || isVehicleGateType(currentTile.building.type))) {
    // On a bridge or inside a gate opening, only continue in the same direction (no turning)
    if (options.includes(previousDirection)) {
      return previousDirection;
    }
    // If we can't continue straight, fall back to normal behavior
  }
  
  // Filter out directions that would enter a bridge from an invalid angle
  // For each direction, check if the target tile can be entered from that direction
  const validOptions = options.filter(dir => {
    const offset = CAR_DIRECTION_STEP[dir];
    const targetX = x + offset.dx;
    const targetY = y + offset.dy;
    return canEnterTileFromDirection(gridData, gridSizeValue, targetX, targetY, dir);
  });
  
  if (validOptions.length === 0) return null;
  
  const incoming = getOppositeDirection(previousDirection);
  const filtered = validOptions.filter(dir => dir !== incoming);
  const pool = filtered.length > 0 ? filtered : validOptions;
  return pool[Math.floor(Math.random() * pool.length)];
}

// PERF: Pre-allocated arrays for findNearestRoadToBuilding BFS
const ROAD_BFS_MAX_SIZE = 4096; // Max tiles to check
const ROAD_BFS_QUEUE_X = new Int16Array(ROAD_BFS_MAX_SIZE);
const ROAD_BFS_QUEUE_Y = new Int16Array(ROAD_BFS_MAX_SIZE);
const ROAD_BFS_QUEUE_DIST = new Int16Array(ROAD_BFS_MAX_SIZE);
const ROAD_BFS_VISITED = new Uint8Array(256 * 256); // Max 256x256 grid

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
  // Check adjacent tiles first (distance 1) - including diagonals
  for (let d = 0; d < 8; d++) {
    const nx = buildingX + ADJ_DX[d];
    const ny = buildingY + ADJ_DY[d];
    if (isRoadTile(gridData, gridSizeValue, nx, ny, includePedestrian)) {
      return { x: nx, y: ny };
    }
  }
  
  // For larger grids or edge cases, use optimized BFS
  const maxIdx = gridSizeValue * gridSizeValue;
  if (maxIdx > ROAD_BFS_VISITED.length) {
    // Fallback to string-based Set for very large grids
    return findNearestRoadLegacy(gridData, gridSizeValue, buildingX, buildingY, includePedestrian);
  }
  
  // Clear visited array for the area we need
  for (let i = 0; i < maxIdx; i++) {
    ROAD_BFS_VISITED[i] = 0;
  }
  
  // BFS using pre-allocated arrays
  let queueHead = 0;
  let queueTail = 1;
  ROAD_BFS_QUEUE_X[0] = buildingX;
  ROAD_BFS_QUEUE_Y[0] = buildingY;
  ROAD_BFS_QUEUE_DIST[0] = 0;
  ROAD_BFS_VISITED[buildingY * gridSizeValue + buildingX] = 1;
  
  while (queueHead < queueTail && queueTail < ROAD_BFS_MAX_SIZE) {
    const cx = ROAD_BFS_QUEUE_X[queueHead];
    const cy = ROAD_BFS_QUEUE_Y[queueHead];
    const dist = ROAD_BFS_QUEUE_DIST[queueHead];
    queueHead++;
    
    if (dist > 20) break; // Max search distance
    
    for (let d = 0; d < 8; d++) {
      const nx = cx + ADJ_DX[d];
      const ny = cy + ADJ_DY[d];
      
      if (nx < 0 || ny < 0 || nx >= gridSizeValue || ny >= gridSizeValue) continue;
      
      const visitedIdx = ny * gridSizeValue + nx;
      if (ROAD_BFS_VISITED[visitedIdx]) continue;
      ROAD_BFS_VISITED[visitedIdx] = 1;
      
      if (isRoadTile(gridData, gridSizeValue, nx, ny, includePedestrian)) {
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

// Legacy fallback for very large grids
function findNearestRoadLegacy(
  gridData: Tile[][],
  gridSizeValue: number,
  buildingX: number,
  buildingY: number,
  includePedestrian = false
): { x: number; y: number } | null {
  const queue: { x: number; y: number; dist: number }[] = [{ x: buildingX, y: buildingY, dist: 0 }];
  const visited = new Set<number>(); // PERF: Use numeric keys
  visited.add(buildingY * gridSizeValue + buildingX);
  
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.dist > 20) break;
    
    for (let d = 0; d < 8; d++) {
      const nx = current.x + ADJ_DX[d];
      const ny = current.y + ADJ_DY[d];
      
      if (nx < 0 || ny < 0 || nx >= gridSizeValue || ny >= gridSizeValue) continue;
      
      const key = ny * gridSizeValue + nx;
      if (visited.has(key)) continue;
      visited.add(key);
      
      if (isRoadTile(gridData, gridSizeValue, nx, ny, includePedestrian)) {
        return { x: nx, y: ny };
      }
      
      queue.push({ x: nx, y: ny, dist: current.dist + 1 });
    }
  }
  
  return null;
}

// 若起点或终点已在道路上，必须走到该格。只有建筑才需要就近寻找接入道路。
// PERF: Uses pre-allocated typed arrays to avoid GC pressure from path copying
export function findPathOnRoads(
  gridData: Tile[][],
  gridSizeValue: number,
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  includePedestrian = false
): { x: number; y: number }[] | null {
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
  
  // PERF: Clear visited array only for the area we need (faster than full clear)
  // Using numeric keys: index = y * gridSize + x
  const maxIdx = gridSizeValue * gridSizeValue;
  if (maxIdx > BFS_VISITED.length) {
    // Fallback to old method for very large grids
    return findPathOnRoadsLegacy(gridData, gridSizeValue, startRoad, targetRoad, includePedestrian);
  }
  
  // Clear visited (only the portion we'll use)
  for (let i = 0; i < maxIdx; i++) {
    BFS_VISITED[i] = 0;
  }
  
  // BFS using pre-allocated arrays
  let queueHead = 0;
  let queueTail = 1;
  BFS_QUEUE_X[0] = startRoad.x;
  BFS_QUEUE_Y[0] = startRoad.y;
  BFS_PARENT_X[0] = -1; // -1 indicates start node
  BFS_PARENT_Y[0] = -1;
  BFS_VISITED[startRoad.y * gridSizeValue + startRoad.x] = 1;
  
  // Direction offsets
  const DX = [-1, 1, 0, 0];
  const DY = [0, 0, -1, 1];
  
  let foundIdx = -1;
  
  while (queueHead < queueTail && queueTail < MAX_PATH_LENGTH) {
    const cx = BFS_QUEUE_X[queueHead];
    const cy = BFS_QUEUE_Y[queueHead];
    const currentIdx = queueHead;
    queueHead++;
    
    // Check if we reached the target road
    if (cx === targetRoad.x && cy === targetRoad.y) {
      foundIdx = currentIdx;
      break;
    }
    
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      
      if (nx < 0 || ny < 0 || nx >= gridSizeValue || ny >= gridSizeValue) continue;
      
      const visitedIdx = ny * gridSizeValue + nx;
      if (BFS_VISITED[visitedIdx]) continue;
      if (!isRoadTile(gridData, gridSizeValue, nx, ny, includePedestrian)) continue;
      
      BFS_VISITED[visitedIdx] = 1;
      BFS_QUEUE_X[queueTail] = nx;
      BFS_QUEUE_Y[queueTail] = ny;
      BFS_PARENT_X[queueTail] = cx;
      BFS_PARENT_Y[queueTail] = cy;
      queueTail++;
    }
  }
  
  if (foundIdx === -1) return null;
  
  // Reconstruct path by walking back through parents
  const pathReverse: { x: number; y: number }[] = [];
  let idx = foundIdx;
  
  // Walk back through the BFS tree to reconstruct path
  while (idx >= 0) {
    pathReverse.push({ x: BFS_QUEUE_X[idx], y: BFS_QUEUE_Y[idx] });
    
    // Find parent index by searching queue
    const px = BFS_PARENT_X[idx];
    const py = BFS_PARENT_Y[idx];
    
    if (px === -1) break; // Reached start
    
    // Search backwards for parent position in queue
    let parentIdx = -1;
    for (let i = idx - 1; i >= 0; i--) {
      if (BFS_QUEUE_X[i] === px && BFS_QUEUE_Y[i] === py) {
        parentIdx = i;
        break;
      }
    }
    idx = parentIdx;
  }
  
  // Reverse to get path from start to target
  return pathReverse.reverse();
}

// Legacy implementation for very large grids (fallback)
function findPathOnRoadsLegacy(
  gridData: Tile[][],
  gridSizeValue: number,
  startRoad: { x: number; y: number },
  targetRoad: { x: number; y: number },
  includePedestrian = false
): { x: number; y: number }[] | null {
  const queue: { x: number; y: number; path: { x: number; y: number }[] }[] = [
    { x: startRoad.x, y: startRoad.y, path: [{ x: startRoad.x, y: startRoad.y }] }
  ];
  const visited = new Set<string>();
  visited.add(`${startRoad.x},${startRoad.y}`);
  
  const directions = [
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
  ];
  
  while (queue.length > 0) {
    const current = queue.shift()!;
    
    if (current.x === targetRoad.x && current.y === targetRoad.y) {
      return current.path;
    }
    
    for (const { dx, dy } of directions) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const key = `${nx},${ny}`;
      
      if (nx < 0 || ny < 0 || nx >= gridSizeValue || ny >= gridSizeValue) continue;
      if (visited.has(key)) continue;
      if (!isRoadTile(gridData, gridSizeValue, nx, ny, includePedestrian)) continue;
      
      visited.add(key);
      queue.push({
        x: nx,
        y: ny,
        path: [...current.path, { x: nx, y: ny }],
      });
    }
  }
  
  return null;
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
  if (tile.building.type === 'road_oneway' && mode !== 'pedestrian') {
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
      if (isTraversableTileForMode(gridData, gridSizeValue, nx, ny, mode)) {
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

// Project VIEW-space grid coordinates onto the screen (pure isometric projection).
// The main renderer iterates the rotated view grid and calls this directly.
export function viewGridToScreen(x: number, y: number, offsetX: number, offsetY: number): { screenX: number; screenY: number } {
  const screenX = (x - y) * (TILE_WIDTH / 2) + offsetX;
  const screenY = (x + y) * (TILE_HEIGHT / 2) + offsetY;
  return { screenX, screenY };
}

// Convert WORLD grid coordinates to screen coordinates (isometric, view-rotation aware).
// Entity systems (vehicles, trains, boats, planes, particles, lighting...) work in world
// coordinates and call this, so their screen positions follow the current view rotation.
export function gridToScreen(x: number, y: number, offsetX: number, offsetY: number): { screenX: number; screenY: number } {
  const rotation = getViewRotation();
  const gridSize = getRotationGridSize();
  if (rotation !== 0 && gridSize > 0) {
    // World -> view rotation around the map centre (see viewRotation.ts).
    const n1 = gridSize - 1;
    let vx: number;
    let vy: number;
    if (rotation === 1) {
      vx = n1 - y;
      vy = x;
    } else if (rotation === 2) {
      vx = n1 - x;
      vy = n1 - y;
    } else {
      vx = y;
      vy = n1 - x;
    }
    return viewGridToScreen(vx, vy, offsetX, offsetY);
  }
  return viewGridToScreen(x, y, offsetX, offsetY);
}

// Convert screen coordinates to WORLD grid coordinates (inverse of gridToScreen).
export function screenToGrid(screenX: number, screenY: number, offsetX: number, offsetY: number): { gridX: number; gridY: number } {
  // Adjust for the fact that tile centers are offset by half a tile from gridToScreen coordinates
  // gridToScreen returns the top-left corner of the bounding box, but the visual center of the
  // diamond tile is at (screenX + TILE_WIDTH/2, screenY + TILE_HEIGHT/2)
  const adjustedX = screenX - offsetX - TILE_WIDTH / 2;
  const adjustedY = screenY - offsetY - TILE_HEIGHT / 2;
  
  const viewX = (adjustedX / (TILE_WIDTH / 2) + adjustedY / (TILE_HEIGHT / 2)) / 2;
  const viewY = (adjustedY / (TILE_HEIGHT / 2) - adjustedX / (TILE_WIDTH / 2)) / 2;
  
  // Round in view space (closest tile center), then map back to world space
  const roundedViewX = Math.round(viewX);
  const roundedViewY = Math.round(viewY);

  const rotation = getViewRotation();
  const gridSize = getRotationGridSize();
  if (rotation !== 0 && gridSize > 0) {
    const world = viewToWorld(roundedViewX, roundedViewY, gridSize, rotation);
    return { gridX: world.x, gridY: world.y };
  }

  return { gridX: roundedViewX, gridY: roundedViewY };
}
