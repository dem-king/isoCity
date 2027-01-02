import { stationOwner } from '@/games/isocity/types/sports';
import type { Tile } from '@/types/game';
import type { CarDirection } from './types';
import { isCarRoadType } from '@/lib/roadTypes';
import { isElevatedRailLayer, isElevatedStation } from '@/games/isocity/elevated';

// ============================================================================
// Types
// ============================================================================

/** Rail track connection pattern */
export type RailConnection = {
  north: boolean;
  east: boolean;
  south: boolean;
  west: boolean;
};

/** Locomotive colors (various liveries) */
export const LOCOMOTIVE_COLORS = [
  '#1e40af', // Blue
  '#dc2626', // Red
  '#059669', // Green
  '#7c3aed', // Purple
  '#ea580c', // Orange
  '#0891b2', // Cyan
];

/** Freight car colors */
export const FREIGHT_COLORS = [
  '#8B4513', // Brown
  '#696969', // Gray
  '#2F4F4F', // Dark slate
  '#8B0000', // Dark red
  '#006400', // Dark green
  '#4682B4', // Steel blue
];

/** Passenger car colors */
export const PASSENGER_COLORS = [
  '#C0C0C0', // Silver
  '#1e40af', // Blue
  '#059669', // Green
  '#7c3aed', // Purple
];

// ============================================================================
// Rail Analysis Functions
// ============================================================================

/**
 * 是否为“道路 + 铁路叠加”的平交道口地块（任意机动车道类型：普通路、林荫大道、
 * 高速公路、单行道、鹅卵石路、泥土路、匝道均可叠加铁路）。
 */
function isRoadWithRailOverlay(tile: Tile): boolean {
  return tile.hasRailOverlay === true && isCarRoadType(tile.building.type);
}

/** 轨道网络等级：普通铁路（有砟、可平交、客货混跑）/ 高铁专线（无砟、接触网、动车组） */
export type RailNetwork = 'standard' | 'high_speed';

/** 普通铁路车站（2×2）：可连接普通铁路、停靠普速列车 */
export const CLASSIC_RAIL_STATION_TYPES: ReadonlySet<string> = new Set(['rail_station']);
/** 高铁车站（2×2）：中央火车总站等，只能连接高铁轨道、停靠动车组 */
export const HIGH_SPEED_RAIL_STATION_TYPES: ReadonlySet<string> = new Set(['grand_rail_terminal']);

export function stationTypesForNetwork(network: RailNetwork = 'standard'): ReadonlySet<string> {
  return network === 'high_speed' ? HIGH_SPEED_RAIL_STATION_TYPES : CLASSIC_RAIL_STATION_TYPES;
}

/** 是否为高铁专用轨道地块（地面 type='rail' 且 railGrade='high_speed'） */
export function isHighSpeedRailTile(tile: Tile): boolean {
  return tile.building.type === 'rail' && tile.building.railGrade === 'high_speed';
}

/** 是否为地面（非 elevated 层）同制式轨道或车站：高架轨道在这些格边上落坡衔接 */
export function isGroundRailAt(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  network: RailNetwork = 'standard'
): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  const tile = grid[y][x];
  // 同制式的高架轨道 / 高架车站：在「高架高程」衔接，不算地面落坡端
  if (isElevatedRailLayer(tile.elevated, network) || isElevatedStation(tile.elevated, network)) return false;
  if (isGroundRailStationTile(grid, gridSize, x, y, network)) return true;
  if (network === 'high_speed') {
    return (tile.building.type === 'rail' && tile.building.railGrade === 'high_speed') ||
      (tile.building.type === 'bridge' && tile.building.bridgeTrackType === 'hsr');
  }
  if (tile.building.type === 'rail' && tile.building.railGrade !== 'high_speed') return true;
  return isRoadWithRailOverlay(tile) ||
    (tile.building.type === 'bridge' && tile.building.bridgeTrackType === 'rail');
}

/**
 * Check if a tile is a rail track for the given network.
 *  - standard: 普通铁路地块、道路+铁路平交叠层、普铁桥、高架普通铁路（不含高铁）
 *  - high_speed: 高铁专用轨道、高铁高架桥、高架高铁（不设平交道口）
 */
export function isRailTile(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  network: RailNetwork = 'standard'
): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  const tile = grid[y][x];
  const e = tile.elevated;
  if (e?.type === 'rail') {
    return network === 'high_speed' ? e.railGrade === 'high_speed' : e.railGrade !== 'high_speed';
  }
  if (network === 'high_speed') {
    return isHighSpeedRailTile(tile) ||
           (tile.building.type === 'bridge' && tile.building.bridgeTrackType === 'hsr');
  }
  if (tile.building.type === 'rail') return tile.building.railGrade !== 'high_speed';
  return isRoadWithRailOverlay(tile) ||
         (tile.building.type === 'bridge' && tile.building.bridgeTrackType === 'rail');
}

/** 是否为高铁高架桥地块（跨水高架：无砟轨道 + 桥墩） */
export function isHighSpeedViaductTile(tile: Tile): boolean {
  return tile.building.type === 'bridge' && tile.building.bridgeTrackType === 'hsr';
}

function isGroundRailStationTile(grid:Tile[][],gridSize:number,x:number,y:number,network:RailNetwork='standard') {
  if (x<0||y<0||x>=gridSize||y>=gridSize) return false;
  const type=network==='high_speed'?'grand_rail_terminal':'rail_station';
  return !!stationOwner(grid,x,y,type);
}

/**
 * Check if a tile is a rail station tile (ground 2x2 station OR an elevated station layer)
 * of the given network. 高架车站占 1 格（elevated.type='station'），与地面车站同样参与
 * 列车寻路、停靠与线路统计。
 */
export function isRailStationTile(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  network: RailNetwork = 'standard'
): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  const tile = grid[y][x];
  if (!tile?.building) return false;
  if (isElevatedStation(tile.elevated, network)) return true;
  return isGroundRailStationTile(grid, gridSize, x, y, network);
}

/**
 * Check if a tile has rail (track, road overlay, rail bridge, OR part of a rail station) of the network
 */
function hasRailAtPosition(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  network: RailNetwork = 'standard'
): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  return isRailTile(grid, gridSize, x, y, network) ||
         isRailStationTile(grid, gridSize, x, y, network);
}

/**
 * Get adjacent rail connections for a tile (network-aware)
 */
export function getAdjacentRail(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  network: RailNetwork = 'standard'
): RailConnection {
  return {
    north: hasRailAtPosition(grid, gridSize, x - 1, y, network),
    east: hasRailAtPosition(grid, gridSize, x, y - 1, network),
    south: hasRailAtPosition(grid, gridSize, x + 1, y, network),
    west: hasRailAtPosition(grid, gridSize, x, y + 1, network),
  };
}

// ============================================================================
// Railroad Crossing Types and Detection
// ============================================================================

/** Railroad crossing state */
export type CrossingState = 'open' | 'warning' | 'closed';

/** Detection radius for triggering crossing warning */
export const CROSSING_WARNING_DISTANCE = 3; // tiles

/**
 * Check if a tile has road at position (for crossing detection)
 */
function hasRoadAtPosition(grid: Tile[][], gridSize: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  return isCarRoadType(grid[y][x].building.type);
}

/**
 * Get road direction at a tile (NS, EW, or intersection)
 */
function getRoadDirection(grid: Tile[][], gridSize: number, x: number, y: number): 'ns' | 'ew' | 'intersection' | 'none' {
  if (!hasRoadAtPosition(grid, gridSize, x, y)) return 'none';
  
  const hasNorth = hasRoadAtPosition(grid, gridSize, x - 1, y);
  const hasSouth = hasRoadAtPosition(grid, gridSize, x + 1, y);
  const hasEast = hasRoadAtPosition(grid, gridSize, x, y - 1);
  const hasWest = hasRoadAtPosition(grid, gridSize, x, y + 1);
  
  const hasNS = hasNorth || hasSouth;
  const hasEW = hasEast || hasWest;
  
  if (hasNS && hasEW) return 'intersection';
  if (hasNS) return 'ns';
  if (hasEW) return 'ew';
  return 'none'; // Isolated road tile
}

/**
 * Check if a tile is a railroad crossing (road with rail overlay where rail crosses road perpendicularly)
 * Returns false if rail runs parallel to road direction
 */
export function isRailroadCrossing(grid: Tile[][], gridSize: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  const tile = grid[y][x];
  
  // Must be a motor road with rail overlay (any road type, incl. highway / avenue / ramp)
  if (!isRoadWithRailOverlay(tile)) return false;
  
  // Get road and rail directions
  const roadDir = getRoadDirection(grid, gridSize, x, y);
  const railConnections = getAdjacentRail(grid, gridSize, x, y);
  
  const railHasNS = railConnections.north || railConnections.south;
  const railHasEW = railConnections.east || railConnections.west;
  
  // If road is an intersection, always consider it a crossing
  if (roadDir === 'intersection') return true;
  
  // If rail crosses in both directions, it's a crossing
  if (railHasNS && railHasEW) return true;
  
  // Check if rail is perpendicular to road
  // Road runs NS -> rail should run EW for a crossing
  // Road runs EW -> rail should run NS for a crossing
  if (roadDir === 'ns' && railHasEW && !railHasNS) return true;
  if (roadDir === 'ew' && railHasNS && !railHasEW) return true;
  
  // Rail runs parallel to road - not a perpendicular crossing
  return false;
}

// ============================================================================
// Train Pathfinding Functions
// ============================================================================

/**
 * Get available direction options from a rail tile
 * Recognizes both pure rail tiles AND road tiles with rail overlay
 */
export function getRailDirectionOptions(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  network: RailNetwork = 'standard'
): CarDirection[] {
  const options: CarDirection[] = [];
  if (hasRailAtPosition(grid, gridSize, x - 1, y, network)) options.push('north');
  if (hasRailAtPosition(grid, gridSize, x, y - 1, network)) options.push('east');
  if (hasRailAtPosition(grid, gridSize, x + 1, y, network)) options.push('south');
  if (hasRailAtPosition(grid, gridSize, x, y + 1, network)) options.push('west');
  return options;
}

/**
 * Find all rail stations in the grid for a network（普通站或高铁站）
 */
export function findRailStations(
  grid: Tile[][],
  gridSize: number,
  network: RailNetwork = 'standard'
): { x: number; y: number }[] {
  const stations: { x: number; y: number }[] = [];
  const types = stationTypesForNetwork(network);

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const tile = grid[y][x];
      if (types.has(tile.building.type) || isElevatedStation(tile.elevated, network)) {
        stations.push({ x, y });
      }
    }
  }

  return stations;
}

/**
 * Count rail tiles in the grid for a network.
 * 普通铁路：轨道 + 道路叠层平交 + 铁路桥；高铁：仅高铁专用轨道（不含车站占地）。
 */
export function countRailTiles(
  grid: Tile[][],
  gridSize: number,
  network: RailNetwork = 'standard'
): number {
  let count = 0;

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (isRailTile(grid, gridSize, x, y, network)) count++;
    }
  }

  return count;
}

/**
 * Check if a train is approaching or at a specific tile
 * Used for railroad crossing activation
 * @param trains - Array of all active trains
 * @param tileX - Target tile X coordinate
 * @param tileY - Target tile Y coordinate
 * @param warningDistance - How many tiles away to trigger warning
 * @returns Object with isApproaching flag and distance to nearest train
 */
export function isTrainApproachingTile(
  trains: { 
    type?: string;
    tileX: number; 
    tileY: number; 
    direction: CarDirection; 
    progress: number;
    carriages: { tileX: number; tileY: number }[];
  }[],
  tileX: number,
  tileY: number,
  warningDistance: number = CROSSING_WARNING_DISTANCE
): { isApproaching: boolean; distance: number; isOccupied: boolean } {
  let minDistance = Infinity;
  let isOccupied = false;
  
  for (const train of trains) {
    // 地铁在地下管网行驶，不与地面道路平交，不触发道口
    if (train.type === 'metro') continue;
    // Check locomotive position
    const locoDist = Math.abs(train.tileX - tileX) + Math.abs(train.tileY - tileY);
    
    // Check if train is directly on the crossing
    if (train.tileX === tileX && train.tileY === tileY) {
      isOccupied = true;
      minDistance = 0;
    }
    
    // Check all carriages
    for (const carriage of train.carriages) {
      if (carriage.tileX === tileX && carriage.tileY === tileY) {
        isOccupied = true;
        minDistance = 0;
      }
    }
    
    // Calculate effective distance considering direction
    // A train approaching the crossing is more important than one moving away
    const dirMeta: Record<CarDirection, { dx: number; dy: number }> = {
      north: { dx: -1, dy: 0 },
      east: { dx: 0, dy: -1 },
      south: { dx: 1, dy: 0 },
      west: { dx: 0, dy: 1 },
    };
    
    const dir = dirMeta[train.direction];
    
    // Project train's path to see if it will reach the crossing
    // Check if the crossing is generally in the direction the train is heading
    const toTargetX = tileX - train.tileX;
    const toTargetY = tileY - train.tileY;
    
    // Dot product to see if target is ahead of train
    const dotProduct = toTargetX * dir.dx + toTargetY * dir.dy;
    
    if (dotProduct > 0) {
      // Target is ahead of train - this train is approaching
      // Calculate distance accounting for progress
      const effectiveDistance = locoDist - train.progress;
      minDistance = Math.min(minDistance, Math.max(0, effectiveDistance));
    }
  }
  
  return {
    isApproaching: minDistance <= warningDistance,
    distance: minDistance,
    isOccupied,
  };
}

/**
 * Get the crossing state based on train proximity
 */
export function getCrossingStateForTile(
  trains: { 
    tileX: number; 
    tileY: number; 
    direction: CarDirection; 
    progress: number;
    carriages: { tileX: number; tileY: number }[];
  }[],
  tileX: number,
  tileY: number
): CrossingState {
  const { isApproaching, isOccupied, distance } = isTrainApproachingTile(trains, tileX, tileY);
  
  if (isOccupied) return 'closed';
  if (isApproaching && distance <= 1) return 'closed';
  if (isApproaching) return 'warning';
  return 'open';
}

/**
 * Check if a vehicle should stop at a railroad crossing
 * @param trains - Array of all active trains
 * @param crossingX - Crossing tile X coordinate
 * @param crossingY - Crossing tile Y coordinate
 * @returns true if vehicles should stop
 */
export function shouldStopAtCrossing(
  trains: { 
    tileX: number; 
    tileY: number; 
    direction: CarDirection; 
    progress: number;
    carriages: { tileX: number; tileY: number }[];
  }[],
  crossingX: number,
  crossingY: number
): boolean {
  const state = getCrossingStateForTile(trains, crossingX, crossingY);
  return state === 'closed' || state === 'warning';
}

/**
 * Find path on rail network between two points
 */
export function findPathOnRails(
  grid: Tile[][],
  gridSize: number,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  network: RailNetwork = 'standard'
): { x: number; y: number }[] | null {
  // BFS pathfinding on rail network
  const queue: { x: number; y: number; path: { x: number; y: number }[] }[] = [
    { x: startX, y: startY, path: [{ x: startX, y: startY }] }
  ];
  const visited = new Set<string>();
  visited.add(`${startX},${startY}`);

  const directions = [
    { dx: -1, dy: 0 },  // north
    { dx: 0, dy: -1 },  // east
    { dx: 1, dy: 0 },   // south
    { dx: 0, dy: 1 },   // west
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;

    if (current.x === endX && current.y === endY) {
      return current.path;
    }

    for (const { dx, dy } of directions) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const key = `${nx},${ny}`;

      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
      if (visited.has(key)) continue;
      if (!isRailTile(grid, gridSize, nx, ny, network) && !isRailStationTile(grid, gridSize, nx, ny, network)) continue;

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
