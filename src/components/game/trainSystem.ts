/**
 * Train System - Manages train spawning, movement, and rendering
 * Supports multi-carriage trains (passenger and freight)
 */

import { Tile } from '@/types/game';
import { Train, TrainCarriage, CarriageType, TrainType, CarDirection, TILE_WIDTH, TILE_HEIGHT, TrainSmokeParticle } from './types';
import {
  DIRECTION_META,
  OPPOSITE_DIRECTION,
  TRAIN_SMOKE_PARTICLE_MAX_AGE,
  TRAIN_SMOKE_SPAWN_INTERVAL,
  TRAIN_SMOKE_SPAWN_INTERVAL_MOBILE,
  TRAIN_SMOKE_DRIFT_SPEED,
  TRAIN_SMOKE_RISE_SPEED,
  TRAIN_SMOKE_BASE_OPACITY,
  TRAIN_SMOKE_PARTICLE_SIZE_MIN,
  TRAIN_SMOKE_PARTICLE_SIZE_MAX,
  TRAIN_SMOKE_PARTICLE_GROWTH,
  TRAIN_SMOKE_MAX_PARTICLES,
  TRAIN_SMOKE_MAX_PARTICLES_MOBILE,
} from './constants';
import {
  isRailTile,
  isRailStationTile,
  getRailDirectionOptions,
  getAdjacentRail,
  getTrackType,
  getTrackSide,
  findRailStations,
  countRailTiles,
  findPathOnRails,
  LOCOMOTIVE_COLORS,
  FREIGHT_COLORS,
  PASSENGER_COLORS,
  TRACK_SEPARATION_RATIO,
  TrackType,
  type RailNetwork,
} from './railSystem';
import { gridToScreen } from './utils';
import {
  drawLocomotiveHeadlight,
  drawTrainCarSprite,
  LOCOMOTIVE_STACK_X,
} from './sprites/trainSprites';

// ============================================================================
// Curve Interpolation Helpers
// ============================================================================

/** Isometric axis directions (normalized) */
const ISO_NS = { x: 0.894427, y: 0.447214 };
const ISO_EW = { x: -0.894427, y: 0.447214 };

/** Get curve endpoints and control point for a curve track type */
function getCurveGeometry(
  trackType: TrackType,
  screenX: number,
  screenY: number
): { 
  from: { x: number; y: number }; 
  to: { x: number; y: number }; 
  control: { x: number; y: number }; 
} | null {
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  const cx = screenX + w / 2;
  const cy = screenY + h / 2;

  // Edge midpoints (tile corners in isometric view)
  const northEdge = { x: screenX + w * 0.25, y: screenY + h * 0.25 };
  const eastEdge = { x: screenX + w * 0.75, y: screenY + h * 0.25 };
  const southEdge = { x: screenX + w * 0.75, y: screenY + h * 0.75 };
  const westEdge = { x: screenX + w * 0.25, y: screenY + h * 0.75 };
  const center = { x: cx, y: cy };

  switch (trackType) {
    case 'curve_ne':
      return { from: northEdge, to: eastEdge, control: center };
    case 'curve_nw':
      return { from: northEdge, to: westEdge, control: center };
    case 'curve_se':
      return { from: southEdge, to: eastEdge, control: center };
    case 'curve_sw':
      return { from: southEdge, to: westEdge, control: center };
    default:
      return null;
  }
}

/** 
 * Determine curve traversal info based on the exit direction (where train is heading).
 * The carriage.direction is the EXIT direction - where the train will leave the tile.
 * We compute the entry direction based on which edges the curve connects.
 */
function getCurveTraversalDirection(
  trackType: TrackType,
  exitDirection: CarDirection
): { entryT: number; exitT: number; entryDirection: CarDirection } | null {
  // exitDirection = where the train is HEADING (the direction stored in carriage.direction)
  // entryDirection = where the train CAME FROM (the opposite edge of the curve)
  
  switch (trackType) {
    case 'curve_ne':
      // Curve connects north and east edges
      // If heading north, entered from east; if heading east, entered from north
      if (exitDirection === 'north') return { entryT: 1, exitT: 0, entryDirection: 'west' }; // Came from east edge (was heading west before turn)
      if (exitDirection === 'east') return { entryT: 0, exitT: 1, entryDirection: 'south' }; // Came from north edge (was heading south before turn)
      break;
    case 'curve_nw':
      // Curve connects north and west edges
      if (exitDirection === 'north') return { entryT: 1, exitT: 0, entryDirection: 'east' }; // Came from west edge (was heading east before turn)
      if (exitDirection === 'west') return { entryT: 0, exitT: 1, entryDirection: 'south' }; // Came from north edge (was heading south before turn)
      break;
    case 'curve_se':
      // Curve connects south and east edges
      if (exitDirection === 'south') return { entryT: 1, exitT: 0, entryDirection: 'west' }; // Came from east edge (was heading west before turn)
      if (exitDirection === 'east') return { entryT: 0, exitT: 1, entryDirection: 'north' }; // Came from south edge (was heading north before turn)
      break;
    case 'curve_sw':
      // Curve connects south and west edges
      if (exitDirection === 'south') return { entryT: 1, exitT: 0, entryDirection: 'east' }; // Came from west edge (was heading east before turn)
      if (exitDirection === 'west') return { entryT: 0, exitT: 1, entryDirection: 'north' }; // Came from south edge (was heading north before turn)
      break;
  }
  return null;
}

/** Calculate position and angle on a quadratic bezier curve */
function bezierPositionAndAngle(
  from: { x: number; y: number },
  control: { x: number; y: number },
  to: { x: number; y: number },
  t: number,
  reverseDirection: boolean = false
): { x: number; y: number; angle: number } {
  const u = 1 - t;
  
  // Position on bezier curve
  const x = u * u * from.x + 2 * u * t * control.x + t * t * to.x;
  const y = u * u * from.y + 2 * u * t * control.y + t * t * to.y;
  
  // Derivative (tangent direction) at t
  let dx = 2 * u * (control.x - from.x) + 2 * t * (to.x - control.x);
  let dy = 2 * u * (control.y - from.y) + 2 * t * (to.y - control.y);
  
  // If traversing the curve in reverse (from high t to low t), flip the tangent
  if (reverseDirection) {
    dx = -dx;
    dy = -dy;
  }
  
  // Angle from tangent
  const angle = Math.atan2(dy, dx);
  
  return { x, y, angle };
}

// ============================================================================
// Constants
// ============================================================================

/** Minimum rail tiles required to spawn trains */
export const MIN_RAIL_TILES_FOR_TRAINS = 6;

/** Maximum trains per rail network size */
export const TRAINS_PER_RAIL_TILES = 6; // 1 train per 6 rail tiles
export const TRAINS_PER_RAIL_TILES_MOBILE = 12; // 1 train per 12 rail tiles on mobile

/** Maximum trains in the city */
export const MAX_TRAINS = 35;
export const MAX_TRAINS_MOBILE = 8; // Fewer trains on mobile for performance

/** Train spawn interval in seconds */
export const TRAIN_SPAWN_INTERVAL = 1.5;
export const TRAIN_SPAWN_INTERVAL_MOBILE = 4.0; // Slower spawning on mobile

/** Station stop duration in seconds */
export const STATION_STOP_DURATION = 2.0;

/** Train maximum age in seconds */
export const TRAIN_MAX_AGE = 120;

/** Safe following distance in tile units (triggers slowdown) */
const SAFE_FOLLOWING_DISTANCE = 0.8;

/** Minimum speed when slowing for train ahead (never fully stop to prevent deadlocks) */
const MIN_FOLLOWING_SPEED = 0.3;

/** Carriage count for train types */
export const TRAIN_CARRIAGE_COUNTS = {
  passenger: { min: 5, max: 8 },
  freight: { min: 6, max: 10 },
};

/** Carriage spacing (in tile progress units) - spacing between carriages */
export const CARRIAGE_SPACING = 0.28;

// ============================================================================
// High-Speed Rail (EMU) Constants
// ============================================================================

/** 高铁线路最少轨道格数（低于此值不动车） */
export const MIN_HSR_TRACK_TILES = 4;
/** 高铁动车组最大数量 */
export const MAX_HSR_TRAINS = 12;
export const MAX_HSR_TRAINS_MOBILE = 4;
/** 每多少格高铁轨道配置 1 列动车组 */
export const HSR_TRAINS_PER_TILES = 10;
/** 动车组发车间隔（秒） */
export const HSR_SPAWN_INTERVAL = 2.6;
export const HSR_SPAWN_INTERVAL_MOBILE = 5.0;
/** 中间站停站时间（秒） */
export const HSR_STATION_DWELL = 2.5;
/** 终点站停站（清客/折返准备）后退出运营（秒） */
export const HSR_TERMINAL_DWELL = 4.0;
/** 动车组最大在途时间（秒） */
export const HSR_TRAIN_MAX_AGE = 180;
/** 动车组车厢编组（含首尾流线型头车） */
export const HSR_CARRIAGE_COUNTS = { min: 6, max: 8 };
/** 动车组涂装：车身白，色带取自这里 */
export const HSR_LIVERY_COLORS = ['#1d5fbf', '#c0392b', '#0f7b6c', '#b7791f', '#6b46c1'];

// ============================================================================
// Train Creation Functions
// ============================================================================

/**
 * Create a new passenger train with carriages
 */
function createPassengerTrain(
  id: number,
  tileX: number,
  tileY: number,
  direction: CarDirection
): Train {
  const numCarriages = TRAIN_CARRIAGE_COUNTS.passenger.min + 
    Math.floor(Math.random() * (TRAIN_CARRIAGE_COUNTS.passenger.max - TRAIN_CARRIAGE_COUNTS.passenger.min + 1));
  
  const locomotiveColor = LOCOMOTIVE_COLORS[Math.floor(Math.random() * LOCOMOTIVE_COLORS.length)];
  const passengerColor = PASSENGER_COLORS[Math.floor(Math.random() * PASSENGER_COLORS.length)];
  
  const carriages: TrainCarriage[] = [];
  
  // Locomotive
  carriages.push({
    type: 'locomotive',
    color: locomotiveColor,
    tileX,
    tileY,
    progress: 0,
    direction,
  });
  
  // Passenger cars
  for (let i = 1; i < numCarriages - 1; i++) {
    carriages.push({
      type: 'passenger',
      color: passengerColor,
      tileX,
      tileY,
      progress: -i * CARRIAGE_SPACING,
      direction,
    });
  }
  
  // Caboose/end car
  if (numCarriages > 1) {
    carriages.push({
      type: 'caboose',
      color: locomotiveColor,
      tileX,
      tileY,
      progress: -(numCarriages - 1) * CARRIAGE_SPACING,
      direction,
    });
  }
  
  return {
    id,
    type: 'passenger',
    carriages,
    tileX,
    tileY,
    direction,
    progress: 0,
    speed: 0.45 + Math.random() * 0.15, // Faster speed
    path: [{ x: tileX, y: tileY }],
    pathIndex: 0,
    age: 0,
    maxAge: TRAIN_MAX_AGE + Math.random() * 30,
    color: locomotiveColor,
    atStation: false,
    stationWaitTimer: 0,
    smokeParticles: [], // Passenger trains don't emit smoke (electric)
    smokeSpawnTimer: 0,
  };
}

/**
 * Create a new freight train with carriages
 */
function createFreightTrain(
  id: number,
  tileX: number,
  tileY: number,
  direction: CarDirection
): Train {
  const numCarriages = TRAIN_CARRIAGE_COUNTS.freight.min + 
    Math.floor(Math.random() * (TRAIN_CARRIAGE_COUNTS.freight.max - TRAIN_CARRIAGE_COUNTS.freight.min + 1));
  
  const locomotiveColor = LOCOMOTIVE_COLORS[Math.floor(Math.random() * LOCOMOTIVE_COLORS.length)];
  
  const carriages: TrainCarriage[] = [];
  
  // Locomotive
  carriages.push({
    type: 'locomotive',
    color: locomotiveColor,
    tileX,
    tileY,
    progress: 0,
    direction,
  });
  
  // Freight cars (random types)
  const freightTypes: CarriageType[] = ['freight_box', 'freight_tank', 'freight_flat'];
  for (let i = 1; i < numCarriages - 1; i++) {
    const freightType = freightTypes[Math.floor(Math.random() * freightTypes.length)];
    const freightColor = FREIGHT_COLORS[Math.floor(Math.random() * FREIGHT_COLORS.length)];
    carriages.push({
      type: freightType,
      color: freightColor,
      tileX,
      tileY,
      progress: -i * CARRIAGE_SPACING,
      direction,
    });
  }
  
  // Caboose
  if (numCarriages > 1) {
    carriages.push({
      type: 'caboose',
      color: '#8B0000', // Traditional red caboose
      tileX,
      tileY,
      progress: -(numCarriages - 1) * CARRIAGE_SPACING,
      direction,
    });
  }
  
  return {
    id,
    type: 'freight',
    carriages,
    tileX,
    tileY,
    direction,
    progress: 0,
    speed: 0.35 + Math.random() * 0.1, // Faster speed
    path: [{ x: tileX, y: tileY }],
    pathIndex: 0,
    age: 0,
    maxAge: TRAIN_MAX_AGE + Math.random() * 40,
    color: locomotiveColor,
    atStation: false,
    stationWaitTimer: 0,
    smokeParticles: [],
    smokeSpawnTimer: 0,
  };
}

// ============================================================================
// Train Spawning
// ============================================================================

/**
 * Spawn a new train on the rail network
 */
export function spawnTrain(
  grid: Tile[][],
  gridSize: number,
  trainIdRef: { current: number }
): Train | null {
  // Find all rail tiles
  const railTileCount = countRailTiles(grid, gridSize);
  if (railTileCount < MIN_RAIL_TILES_FOR_TRAINS) return null;
  
  // Find stations to spawn from
  const stations = findRailStations(grid, gridSize);
  
  // Try to spawn from a station if available
  let spawnX: number;
  let spawnY: number;
  let direction: CarDirection;
  
  if (stations.length > 0 && Math.random() < 0.7) {
    // Spawn from a station
    const station = stations[Math.floor(Math.random() * stations.length)];
    // Find adjacent rail tile to the station
    const adjacentRail = findAdjacentRailToStation(grid, gridSize, station.x, station.y);
    if (!adjacentRail) return null;
    
    spawnX = adjacentRail.x;
    spawnY = adjacentRail.y;
    direction = adjacentRail.direction;
  } else {
    // Spawn from random rail tile
    const railTile = findRandomRailTile(grid, gridSize);
    if (!railTile) return null;
    
    spawnX = railTile.x;
    spawnY = railTile.y;
    
    const options = getRailDirectionOptions(grid, gridSize, spawnX, spawnY);
    if (options.length === 0) return null;
    direction = options[Math.floor(Math.random() * options.length)];
  }
  
  // Create train (50/50 passenger/freight)
  const trainType: TrainType = Math.random() < 0.5 ? 'passenger' : 'freight';
  const train = trainType === 'passenger'
    ? createPassengerTrain(trainIdRef.current++, spawnX, spawnY, direction)
    : createFreightTrain(trainIdRef.current++, spawnX, spawnY, direction);
  
  return train;
}

/**
 * Create a high-speed EMU train that follows a station-to-station route.
 * 编组：流线型头车 + 若干车厢（含 1 节受电弓车）+ 尾车。
 */
function createHighSpeedTrain(
  id: number,
  startX: number,
  startY: number,
  direction: CarDirection,
  route: { x: number; y: number }[]
): Train {
  const numCarriages = HSR_CARRIAGE_COUNTS.min +
    Math.floor(Math.random() * (HSR_CARRIAGE_COUNTS.max - HSR_CARRIAGE_COUNTS.min + 1));
  const livery = HSR_LIVERY_COLORS[Math.floor(Math.random() * HSR_LIVERY_COLORS.length)];

  const carriages: TrainCarriage[] = [];
  carriages.push({
    type: 'emu_nose',
    color: livery,
    tileX: startX,
    tileY: startY,
    progress: 0,
    direction,
  });
  for (let i = 1; i < numCarriages - 1; i++) {
    carriages.push({
      type: i === 1 ? 'emu_pantograph' : 'emu_coach',
      color: livery,
      tileX: startX,
      tileY: startY,
      progress: -i * CARRIAGE_SPACING,
      direction,
    });
  }
  if (numCarriages > 1) {
    carriages.push({
      type: 'emu_nose',
      color: livery,
      tileX: startX,
      tileY: startY,
      progress: -(numCarriages - 1) * CARRIAGE_SPACING,
      direction,
    });
  }

  return {
    id,
    type: 'high_speed',
    carriages,
    tileX: startX,
    tileY: startY,
    direction,
    progress: 0,
    speed: 0.95 + Math.random() * 0.2,
    path: [{ x: startX, y: startY }],
    pathIndex: 0,
    age: 0,
    maxAge: HSR_TRAIN_MAX_AGE,
    color: livery,
    atStation: false,
    stationWaitTimer: 0,
    smokeParticles: [],
    smokeSpawnTimer: 0,
    route,
    routeIndex: 0,
  };
}

/**
 * Spawn a high-speed train between two HSR stations (grand_rail_terminal).
 * 至少需要 2 座高铁站与一段连通的高铁轨道；找不到可达站对时返回 null。
 */
export function spawnHighSpeedTrain(
  grid: Tile[][],
  gridSize: number,
  trainIdRef: { current: number }
): Train | null {
  const hsrTiles = countRailTiles(grid, gridSize, 'high_speed');
  if (hsrTiles < MIN_HSR_TRACK_TILES) return null;

  const stations = findRailStations(grid, gridSize, 'high_speed');
  if (stations.length < 2) return null;

  for (let attempt = 0; attempt < 8; attempt++) {
    const from = stations[Math.floor(Math.random() * stations.length)];
    let to = stations[Math.floor(Math.random() * stations.length)];
    if (to.x === from.x && to.y === from.y) {
      to = stations[(stations.indexOf(from) + 1) % stations.length];
    }
    if (to.x === from.x && to.y === from.y) continue;

    const route = findPathOnRails(grid, gridSize, from.x, from.y, to.x, to.y, 'high_speed');
    if (!route || route.length < 3) continue;
    const dir = getDirectionToTile(route[0].x, route[0].y, route[1].x, route[1].y);
    if (!dir) continue;

    return createHighSpeedTrain(trainIdRef.current++, route[0].x, route[0].y, dir, route);
  }

  return null;
}

/**
 * Find adjacent rail tile to a station
 */
function findAdjacentRailToStation(
  grid: Tile[][],
  gridSize: number,
  stationX: number,
  stationY: number
): { x: number; y: number; direction: CarDirection } | null {
  const directions: { dx: number; dy: number; dir: CarDirection }[] = [
    { dx: -1, dy: 0, dir: 'south' },  // Rail to north, train heads south
    { dx: 0, dy: -1, dir: 'west' },   // Rail to east, train heads west
    { dx: 1, dy: 0, dir: 'north' },   // Rail to south, train heads north
    { dx: 0, dy: 1, dir: 'east' },    // Rail to west, train heads east
  ];
  
  // Check for rail_station which is 2x2, so check around the building
  for (const { dx, dy, dir } of directions) {
    const nx = stationX + dx;
    const ny = stationY + dy;
    if (isRailTile(grid, gridSize, nx, ny)) {
      return { x: nx, y: ny, direction: dir };
    }
  }
  
  // Also check diagonals for 2x2 building
  const diagonals = [
    { dx: -1, dy: -1 }, { dx: -1, dy: 1 },
    { dx: 1, dy: -1 }, { dx: 1, dy: 1 },
    { dx: 2, dy: 0 }, { dx: 0, dy: 2 },
    { dx: -2, dy: 0 }, { dx: 0, dy: -2 },
  ];
  
  for (const { dx, dy } of diagonals) {
    const nx = stationX + dx;
    const ny = stationY + dy;
    if (isRailTile(grid, gridSize, nx, ny)) {
      const options = getRailDirectionOptions(grid, gridSize, nx, ny);
      if (options.length > 0) {
        return { x: nx, y: ny, direction: options[Math.floor(Math.random() * options.length)] };
      }
    }
  }
  
  return null;
}

/**
 * Find a random rail tile for spawning
 */
function findRandomRailTile(
  grid: Tile[][],
  gridSize: number
): { x: number; y: number } | null {
  const railTiles: { x: number; y: number }[] = [];
  
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (isRailTile(grid, gridSize, x, y)) {
        // Prefer tiles with multiple connections (not dead ends)
        const options = getRailDirectionOptions(grid, gridSize, x, y);
        if (options.length >= 2) {
          railTiles.push({ x, y });
        }
      }
    }
  }
  
  if (railTiles.length === 0) {
    // Fall back to any rail tile
    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        if (isRailTile(grid, gridSize, x, y)) {
          railTiles.push({ x, y });
        }
      }
    }
  }
  
  if (railTiles.length === 0) return null;
  return railTiles[Math.floor(Math.random() * railTiles.length)];
}

// ============================================================================
// Train Collision Detection
// ============================================================================

/**
 * Calculate effective position of a train's front (locomotive) in continuous tile coordinates
 */
function getTrainFrontPosition(train: Train): { x: number; y: number } {
  const meta = DIRECTION_META[train.direction];
  // Position is tile + progress in direction of travel
  return {
    x: train.tileX + meta.step.x * train.progress,
    y: train.tileY + meta.step.y * train.progress,
  };
}

/**
 * Calculate effective position of a train's rear (last carriage) in continuous tile coordinates
 */
function getTrainRearPosition(train: Train): { x: number; y: number } {
  const lastCarriage = train.carriages[train.carriages.length - 1];
  if (!lastCarriage) return getTrainFrontPosition(train);
  
  const meta = DIRECTION_META[lastCarriage.direction];
  return {
    x: lastCarriage.tileX + meta.step.x * lastCarriage.progress,
    y: lastCarriage.tileY + meta.step.y * lastCarriage.progress,
  };
}

/**
 * Calculate distance from train1's front to train2's rear along the track
 * Returns positive value if train2 is ahead of train1
 * Returns Infinity if trains are not on same track or different directions
 * Note: Trains going opposite directions use separate parallel tracks, so no collision check needed
 */
function getDistanceToTrainAhead(
  train1: Train, 
  train2: Train,
  _grid: Tile[][],
  _gridSize: number
): number {
  // Quick rejection - if trains are far apart, no need to check
  const tileDist = Math.abs(train1.tileX - train2.tileX) + Math.abs(train1.tileY - train2.tileY);
  if (tileDist > 3) return Infinity;
  
  // Only check trains going in the SAME direction (opposite directions use separate tracks)
  if (train1.direction !== train2.direction) {
    return Infinity;
  }
  
  // Same direction - check if train2 is ahead of train1
  const front1 = getTrainFrontPosition(train1);
  const rear2 = getTrainRearPosition(train2);
  
  // Get direction of travel
  const meta = DIRECTION_META[train1.direction];
  
  // Calculate signed distance along direction of travel
  // Positive means train2 is ahead, negative means behind
  const alongTrack = (rear2.x - front1.x) * meta.step.x + (rear2.y - front1.y) * meta.step.y;
  
  // If train2 is behind us, return Infinity (not blocking)
  if (alongTrack < -0.3) return Infinity;
  
  // Check if they're on the same track (not just parallel)
  // Perpendicular distance should be very small for same track
  const perpDist = Math.abs((rear2.x - front1.x) * meta.step.y - (rear2.y - front1.y) * meta.step.x);
  if (perpDist > 0.5) return Infinity; // On different parallel tracks
  
  return alongTrack;
}

/**
 * Calculate speed multiplier based on distance to train ahead
 * Returns 1.0 for full speed, lower values to slow down
 * Never returns 0 to prevent deadlocks - trains always maintain minimum speed
 */
function calculateFollowingSpeedMultiplier(distanceAhead: number): number {
  if (distanceAhead >= SAFE_FOLLOWING_DISTANCE) {
    return 1.0; // Full speed - safe distance
  }
  
  if (distanceAhead <= 0.1) {
    return MIN_FOLLOWING_SPEED; // Very close but never fully stop
  }
  
  // Linear interpolation between min speed and full speed
  const t = distanceAhead / SAFE_FOLLOWING_DISTANCE;
  return MIN_FOLLOWING_SPEED + t * (1.0 - MIN_FOLLOWING_SPEED);
}

// ============================================================================
// Train Movement
// ============================================================================

/**
 * Pick next direction for train based on track geometry
 * Trains can only turn at curve tiles - at junctions they must go straight
 */
function pickNextDirection(
  previousDirection: CarDirection,
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number
): CarDirection | null {
  const options = getRailDirectionOptions(grid, gridSize, x, y);
  if (options.length === 0) return null;
  
  // Get the track type to determine valid movement
  const connections = getAdjacentRail(grid, gridSize, x, y);
  const trackType = getTrackType(connections);
  
  // Don't reverse direction (prefer continuing forward or turning)
  const incoming = OPPOSITE_DIRECTION[previousDirection];
  const filtered = options.filter(dir => dir !== incoming);
  
  // If we can only go back, do so
  if (filtered.length === 0) {
    return incoming;
  }
  
  // Handle based on track type
  switch (trackType) {
    // Straight tracks - must continue in same direction
    case 'straight_ns':
    case 'straight_ew':
      // Continue straight
      if (filtered.includes(previousDirection)) {
        return previousDirection;
      }
      // If can't continue straight (shouldn't happen on straights), pick any valid
      return filtered[0];
    
    // Curve tiles - must turn (only 2 connections, neither is straight through)
    case 'curve_ne':
    case 'curve_nw':
    case 'curve_se':
    case 'curve_sw':
      // At curves, take the only available direction (the turn)
      return filtered[0];
    
    // T-junctions - trains must go straight through, no turning
    case 'junction_t_n':
    case 'junction_t_e':
    case 'junction_t_s':
    case 'junction_t_w':
      // Must continue straight if possible
      if (filtered.includes(previousDirection)) {
        return previousDirection;
      }
      // If entering from the branch of the T, must turn onto the main line
      // Pick the direction that's NOT the incoming direction and NOT the branch
      // For T-junctions, there are 3 connections; 2 are the "through" line
      return filtered[0];
    
    // Cross intersection - must go straight through
    case 'junction_cross':
      // Must continue straight
      if (filtered.includes(previousDirection)) {
        return previousDirection;
      }
      // If somehow can't go straight, pick any
      return filtered[0];
    
    // Terminus - must reverse
    case 'terminus_n':
    case 'terminus_e':
    case 'terminus_s':
    case 'terminus_w':
      return incoming;
    
    // Single/isolated - shouldn't happen but handle it
    case 'single':
    default:
      return filtered[0] || incoming;
  }
}

/**
 * Get direction from one tile to the next
 */
function getDirectionToTile(fromX: number, fromY: number, toX: number, toY: number): CarDirection | null {
  const dx = toX - fromX;
  const dy = toY - fromY;
  
  if (dx === -1 && dy === 0) return 'north';
  if (dx === 1 && dy === 0) return 'south';
  if (dx === 0 && dy === -1) return 'east';
  if (dx === 0 && dy === 1) return 'west';
  
  return null;
}

/**
 * Update a high-speed EMU train following its station-to-station route.
 * 到中间高铁站自动停靠；抵达终点站停靠后退出运营（由调度重新发车）。
 */
function updateHighSpeedTrain(
  train: Train,
  delta: number,
  speedMultiplier: number,
  grid: Tile[][],
  gridSize: number
): boolean {
  const route = train.route;
  if (!route || route.length < 2) return false;

  train.age += delta * speedMultiplier;
  if (train.age > train.maxAge) return false;

  // Station dwell (intermediate stop or terminal layover)
  if (train.atStation) {
    train.stationWaitTimer -= delta * speedMultiplier;
    if (train.stationWaitTimer > 0) return true;
    train.atStation = false;
    if ((train.routeIndex ?? 0) >= route.length - 1) {
      return false; // Terminal: leave service after layover
    }
  }

  const stillOnNetwork =
    isRailTile(grid, gridSize, train.tileX, train.tileY, 'high_speed') ||
    isRailStationTile(grid, gridSize, train.tileX, train.tileY, 'high_speed');
  if (!stillOnNetwork) return false;

  train.progress += train.speed * delta * speedMultiplier;

  let guard = 0;
  while (train.progress >= 1 && guard++ < 4) {
    const idx = train.routeIndex ?? 0;
    const nextTile = route[idx + 1];
    if (!nextTile) {
      train.progress = 0;
      train.atStation = true;
      train.stationWaitTimer = HSR_TERMINAL_DWELL;
      break;
    }

    const nextOnNetwork =
      isRailTile(grid, gridSize, nextTile.x, nextTile.y, 'high_speed') ||
      isRailStationTile(grid, gridSize, nextTile.x, nextTile.y, 'high_speed');
    if (!nextOnNetwork) return false; // 线路被拆改，列车退出运营

    const prevX = train.tileX;
    const prevY = train.tileY;
    const dir = getDirectionToTile(prevX, prevY, nextTile.x, nextTile.y);
    train.tileX = nextTile.x;
    train.tileY = nextTile.y;
    train.progress -= 1;
    train.routeIndex = idx + 1;
    if (dir) train.direction = dir;

    // Path history for carriage following
    train.path.push({ x: nextTile.x, y: nextTile.y });
    train.pathIndex++;
    if (train.path.length > 80) {
      train.path.shift();
      train.pathIndex--;
    }

    const enteringStation = isRailStationTile(grid, gridSize, nextTile.x, nextTile.y, 'high_speed');
    const leftStation = isRailStationTile(grid, gridSize, prevX, prevY, 'high_speed');
    const hasFurther = train.routeIndex < route.length - 1;
    if (!hasFurther) {
      train.atStation = true;
      train.stationWaitTimer = HSR_TERMINAL_DWELL;
      break;
    }
    if (enteringStation && !leftStation) {
      train.atStation = true;
      train.stationWaitTimer = HSR_STATION_DWELL;
      break;
    }
  }

  if (train.progress < 0) train.progress = 0;

  updateCarriagePositions(train, grid, gridSize);
  return true;
}

/**
 * Update a single train's position and state
 * @param allTrains - All trains in the system for collision detection
 * @param isMobile - Whether running on mobile (affects smoke particle count)
 */
export function updateTrain(
  train: Train,
  delta: number,
  speedMultiplier: number,
  grid: Tile[][],
  gridSize: number,
  allTrains: Train[] = [],
  isMobile: boolean = false
): boolean {
  if (train.type === 'high_speed') {
    return updateHighSpeedTrain(train, delta, speedMultiplier, grid, gridSize);
  }

  // Update age
  train.age += delta * speedMultiplier;
  if (train.age > train.maxAge) {
    return false; // Train expired
  }
  
  // Handle station stop
  if (train.atStation) {
    train.stationWaitTimer -= delta * speedMultiplier;
    if (train.stationWaitTimer <= 0) {
      train.atStation = false;
    }
    return true;
  }
  
  // Check if current tile is still valid
  if (!isRailTile(grid, gridSize, train.tileX, train.tileY) &&
      !isRailStationTile(grid, gridSize, train.tileX, train.tileY)) {
    return false; // Track was removed
  }
  
  // Check for trains ahead and calculate speed reduction
  let collisionSpeedMultiplier = 1.0;
  for (const otherTrain of allTrains) {
    if (otherTrain.id === train.id) continue; // Skip self
    
    const distance = getDistanceToTrainAhead(train, otherTrain, grid, gridSize);
    const speedMult = calculateFollowingSpeedMultiplier(distance);
    collisionSpeedMultiplier = Math.min(collisionSpeedMultiplier, speedMult);
    
    // Early exit if we need to stop
    if (collisionSpeedMultiplier === 0) break;
  }
  
  // Update progress with collision-adjusted speed
  train.progress += train.speed * delta * speedMultiplier * collisionSpeedMultiplier;
  
  // Move to next tile when progress >= 1
  while (train.progress >= 1) {
    const meta = DIRECTION_META[train.direction];
    const newTileX = train.tileX + meta.step.x;
    const newTileY = train.tileY + meta.step.y;
    
    // Check if next tile is valid rail
    if (!isRailTile(grid, gridSize, newTileX, newTileY) &&
        !isRailStationTile(grid, gridSize, newTileX, newTileY)) {
      // Try to find alternative direction
      const altDir = pickNextDirection(train.direction, grid, gridSize, train.tileX, train.tileY);
      if (!altDir) {
        // Dead end - reverse direction
        train.direction = OPPOSITE_DIRECTION[train.direction];
        train.progress = 0.5;
        break;
      }
      train.direction = altDir;
      train.progress = 0.1;
      break;
    }
    
    // Move to new tile
    train.tileX = newTileX;
    train.tileY = newTileY;
    train.progress -= 1;
    
    // Check for station stop
    if (isRailStationTile(grid, gridSize, newTileX, newTileY) && train.type === 'passenger') {
      train.atStation = true;
      train.stationWaitTimer = STATION_STOP_DURATION;
    }
    
    // Pick next direction
    const nextDir = pickNextDirection(train.direction, grid, gridSize, train.tileX, train.tileY);
    if (nextDir) {
      train.direction = nextDir;
    }
    
    // Update path
    train.path.push({ x: newTileX, y: newTileY });
    train.pathIndex++;
    
    // Keep path limited to avoid memory issues
    // Need enough history for longest possible train (10 carriages * 0.28 spacing = 2.8 tiles back)
    // Plus buffer for smooth transitions, so keep 80 tiles of history
    if (train.path.length > 80) {
      train.path.shift();
      train.pathIndex--;
    }
  }
  
  // Update carriage positions (follow the locomotive with delay)
  updateCarriagePositions(train, grid, gridSize);
  
  // Update smoke particles for freight trains
  updateTrainSmoke(train, delta, speedMultiplier, grid, gridSize, isMobile);
  
  return true;
}

/**
 * Update positions of all carriages to follow the locomotive
 */
function updateCarriagePositions(
  train: Train,
  grid: Tile[][],
  gridSize: number
): void {
  // For newly spawned trains, start carriages behind the locomotive at the spawn point
  // They will gradually spread out as the train moves
  const spawnTile = train.path[0];
  
  for (let i = 0; i < train.carriages.length; i++) {
    const carriage = train.carriages[i];
    
    if (i === 0) {
      // Locomotive follows the train position directly
      carriage.tileX = train.tileX;
      carriage.tileY = train.tileY;
      carriage.progress = train.progress;
      carriage.direction = train.direction;
    } else {
      // Other carriages follow with offset
      const targetProgress = train.progress - i * CARRIAGE_SPACING;
      
      // Calculate which tile this carriage should be on
      let carriageTileX = train.tileX;
      let carriageTileY = train.tileY;
      let carriageProgress = targetProgress;
      let carriageDirection = train.direction;
      
      // Walk back along the path to find carriage position
      let pathIdx = train.pathIndex;
      let foundValidPosition = false;
      
      while (carriageProgress < 0 && pathIdx > 0) {
        pathIdx--;
        carriageProgress += 1;
        
        if (pathIdx >= 0 && pathIdx < train.path.length) {
          const prevTile = train.path[pathIdx];
          carriageTileX = prevTile.x;
          carriageTileY = prevTile.y;
          foundValidPosition = true;
          
          // Determine direction from this tile to next
          if (pathIdx + 1 < train.path.length) {
            const nextTile = train.path[pathIdx + 1];
            const dir = getDirectionToTile(prevTile.x, prevTile.y, nextTile.x, nextTile.y);
            if (dir) carriageDirection = dir;
          }
        }
      }
      
      // If we couldn't find enough path history (new train), stack carriages at spawn point
      // with increasing progress offset to simulate "arriving" from off-map
      if (!foundValidPosition && carriageProgress < 0) {
        carriageTileX = spawnTile.x;
        carriageTileY = spawnTile.y;
        // Keep them just behind the spawn with negative progress clamped to 0
        carriageProgress = 0;
      }
      
      // Clamp progress to valid range
      carriageProgress = Math.max(0, Math.min(0.99, carriageProgress));
      
      carriage.tileX = carriageTileX;
      carriage.tileY = carriageTileY;
      carriage.progress = carriageProgress;
      carriage.direction = carriageDirection;
    }
  }
}

/**
 * Update smoke particles for freight train locomotives
 * Returns the screen position of the locomotive's smokestack for particle spawning
 */
function getLocomotiveSmokestackPosition(
  train: Train,
  _grid: Tile[][],
  _gridSize: number
): { x: number; y: number; angle: number } | null {
  const locomotive = train.carriages[0];
  if (!locomotive || locomotive.type !== 'locomotive') return null;
  
  const { screenX, screenY } = gridToScreen(locomotive.tileX, locomotive.tileY, 0, 0);
  
  // Calculate track offset (same logic as drawCarriage)
  const trackSide = getTrackSide(locomotive.direction);
  const trackOffset = TILE_WIDTH * TRACK_SEPARATION_RATIO / 2;
  const offsetMultiplier = trackSide === 0 ? 1 : -1;
  
  const centerX = screenX + TILE_WIDTH / 2;
  const centerY = screenY + TILE_HEIGHT / 2;
  const meta = DIRECTION_META[locomotive.direction];
  
  // Get perpendicular offset (same as straight track logic in drawCarriage)
  let perpX = 0, perpY = 0;
  let correctedMultiplier = offsetMultiplier;
  
  if (locomotive.direction === 'north' || locomotive.direction === 'south') {
    perpX = ISO_EW.x;
    perpY = ISO_EW.y;
    correctedMultiplier = -offsetMultiplier;
  } else {
    perpX = ISO_NS.x;
    perpY = ISO_NS.y;
  }
  
  const offsetX = perpX * trackOffset * correctedMultiplier;
  const offsetY = perpY * trackOffset * correctedMultiplier;
  
  const locoX = centerX + meta.vec.dx * locomotive.progress + offsetX;
  const locoY = centerY + meta.vec.dy * locomotive.progress + offsetY;
  
  // Position smokestack at front of locomotive (offset forward in direction of travel)
  const stackOffsetX = Math.cos(meta.angle) * LOCOMOTIVE_STACK_X;
  const stackOffsetY = Math.sin(meta.angle) * LOCOMOTIVE_STACK_X;
  
  return {
    x: locoX + stackOffsetX,
    y: locoY + stackOffsetY - 8, // Raise it above the locomotive body
    angle: meta.angle,
  };
}

/**
 * Update smoke particles for a freight train
 */
function updateTrainSmoke(
  train: Train,
  delta: number,
  speedMultiplier: number,
  grid: Tile[][],
  gridSize: number,
  isMobile: boolean
): void {
  // Only freight trains emit smoke
  if (train.type !== 'freight') {
    train.smokeParticles = [];
    return;
  }
  
  // Don't emit smoke while stopped at station
  if (train.atStation) {
    // Still update existing particles
    updateExistingSmoke(train, delta, speedMultiplier);
    return;
  }
  
  const maxParticles = isMobile ? TRAIN_SMOKE_MAX_PARTICLES_MOBILE : TRAIN_SMOKE_MAX_PARTICLES;
  const spawnInterval = isMobile ? TRAIN_SMOKE_SPAWN_INTERVAL_MOBILE : TRAIN_SMOKE_SPAWN_INTERVAL;
  
  // Get smokestack position
  const stackPos = getLocomotiveSmokestackPosition(train, grid, gridSize);
  if (!stackPos) {
    updateExistingSmoke(train, delta, speedMultiplier);
    return;
  }
  
  // Spawn new smoke particles
  train.smokeSpawnTimer += delta * speedMultiplier;
  
  while (train.smokeSpawnTimer >= spawnInterval && train.smokeParticles.length < maxParticles) {
    train.smokeSpawnTimer -= spawnInterval;
    
    // Spawn with some randomness around the stack
    const spawnX = stackPos.x + (Math.random() - 0.5) * 4;
    const spawnY = stackPos.y + (Math.random() - 0.5) * 2;
    
    // Initial velocity: mostly upward with slight drift in train direction
    const driftAngle = stackPos.angle + (Math.random() - 0.5) * 0.8;
    const vx = Math.cos(driftAngle) * TRAIN_SMOKE_DRIFT_SPEED * 0.3 + (Math.random() - 0.5) * TRAIN_SMOKE_DRIFT_SPEED * 0.5;
    const vy = -TRAIN_SMOKE_RISE_SPEED * (0.7 + Math.random() * 0.6);
    
    // Random particle properties
    const size = TRAIN_SMOKE_PARTICLE_SIZE_MIN + Math.random() * (TRAIN_SMOKE_PARTICLE_SIZE_MAX - TRAIN_SMOKE_PARTICLE_SIZE_MIN);
    const maxAge = TRAIN_SMOKE_PARTICLE_MAX_AGE * (0.6 + Math.random() * 0.8);
    
    train.smokeParticles.push({
      x: spawnX,
      y: spawnY,
      vx,
      vy,
      age: 0,
      maxAge,
      size,
      opacity: TRAIN_SMOKE_BASE_OPACITY * (0.7 + Math.random() * 0.6),
    });
  }
  
  // Reset spawn timer if at max particles
  if (train.smokeParticles.length >= maxParticles) {
    train.smokeSpawnTimer = 0;
  }
  
  // Update existing particles
  updateExistingSmoke(train, delta, speedMultiplier);
}

/**
 * Update existing smoke particles (movement, aging, culling)
 */
function updateExistingSmoke(
  train: Train,
  delta: number,
  speedMultiplier: number
): void {
  const adjustedDelta = delta * speedMultiplier;
  
  train.smokeParticles = train.smokeParticles.filter(particle => {
    particle.age += adjustedDelta;
    
    if (particle.age >= particle.maxAge) {
      return false; // Remove old particles
    }
    
    // Update position
    particle.x += particle.vx * adjustedDelta;
    particle.y += particle.vy * adjustedDelta;
    
    // Apply drag (slow down horizontal drift)
    particle.vx *= 0.98;
    
    // Slow down vertical rise as particle ages
    particle.vy *= 0.995;
    
    // Grow particle size over time (puff expands)
    particle.size += TRAIN_SMOKE_PARTICLE_GROWTH * adjustedDelta;
    
    return true;
  });
}

// ============================================================================
// Train Drawing
// ============================================================================

/**
 * Draw a single train carriage on the correct track based on direction
 * Handles curve interpolation for smooth movement on curved tracks
 */
function drawCarriage(
  ctx: CanvasRenderingContext2D,
  carriage: TrainCarriage,
  zoom: number,
  grid: Tile[][],
  gridSize: number,
  visualHour: number,
  trainId: number,
  isMobile: boolean = false,
  isHighSpeed: boolean = false
): void {
  const { screenX, screenY } = gridToScreen(carriage.tileX, carriage.tileY, 0, 0);
  
  // Get track type for this tile to check if we're on a curve
  let trackType: TrackType = 'straight_ns';
  if (carriage.tileX >= 0 && carriage.tileX < gridSize && 
      carriage.tileY >= 0 && carriage.tileY < gridSize) {
    const network: RailNetwork = isHighSpeed ? 'high_speed' : 'standard';
    const connections = getAdjacentRail(grid, gridSize, carriage.tileX, carriage.tileY, network);
    trackType = getTrackType(connections);
  }
  
  // Calculate track offset based on direction
  const trackSide = getTrackSide(carriage.direction);
  const trackOffset = TILE_WIDTH * TRACK_SEPARATION_RATIO / 2;
  const offsetMultiplier = trackSide === 0 ? 1 : -1;
  
  let carX: number, carY: number, carAngle: number;
  
  // Check if we're on a curve and should interpolate
  const curveGeometry = getCurveGeometry(trackType, screenX, screenY);
  const curveTraversal = curveGeometry ? getCurveTraversalDirection(trackType, carriage.direction) : null;
  
  if (curveGeometry && curveTraversal) {
    // We're on a curve - interpolate position and angle along the bezier
    const { from, to, control } = curveGeometry;
    const { entryT, exitT, entryDirection } = curveTraversal;
    const exitDirection = carriage.direction;
    
    // Map progress (0-1) to curve parameter t
    const t = entryT + (exitT - entryT) * carriage.progress;
    
    // Check if we're traversing the curve in reverse (from high t to low t)
    const isReverse = exitT < entryT;
    
    // Get position and angle on the curve
    const bezierResult = bezierPositionAndAngle(from, control, to, t, isReverse);
    
    // Get perpendiculars and multipliers for entry and exit directions
    // For right-hand traffic, trains should be on the RIGHT side relative to direction of travel
    // EW tracks: east-bound on SOUTH side, west-bound on NORTH side
    // NS tracks: north-bound on EAST side, south-bound on WEST side
    //
    // The track side must be consistent so trains stay on inner/outer through curves:
    // - West-bound (north side of EW) turning north should stay outer → east side of NS
    // - East-bound (south side of EW) turning south should stay outer → west side of NS
    const getOffsetForDirection = (dir: CarDirection) => {
      const trackSide = getTrackSide(dir);
      const baseMultiplier = trackSide === 0 ? 1 : -1;
      
      if (dir === 'north' || dir === 'south') {
        // NS tracks: flip the multiplier so north-bound is on EAST side, south-bound on WEST
        // This maintains inner/outer consistency through curves
        return { perp: ISO_EW, multiplier: -baseMultiplier };
      } else {
        // EW tracks: east-bound on SOUTH side, west-bound on NORTH side
        return { perp: ISO_NS, multiplier: baseMultiplier };
      }
    };
    
    const entryOffset = getOffsetForDirection(entryDirection);
    const exitOffset = getOffsetForDirection(exitDirection);
    
    // Compute entry and exit offset vectors
    const entryOffsetX = entryOffset.perp.x * entryOffset.multiplier;
    const entryOffsetY = entryOffset.perp.y * entryOffset.multiplier;
    const exitOffsetX = exitOffset.perp.x * exitOffset.multiplier;
    const exitOffsetY = exitOffset.perp.y * exitOffset.multiplier;
    
    // Use smooth interpolation (ease in/out) instead of linear
    // This keeps the train closer to the correct track at entry/exit
    // and smoothly transitions through the middle
    const smoothProgress = carriage.progress * carriage.progress * (3 - 2 * carriage.progress);
    
    // Interpolate offset vectors with smooth blending
    const offsetX = entryOffsetX + (exitOffsetX - entryOffsetX) * smoothProgress;
    const offsetY = entryOffsetY + (exitOffsetY - entryOffsetY) * smoothProgress;
    
    // Normalize the interpolated offset to maintain constant distance from center
    const offsetLen = Math.hypot(offsetX, offsetY);
    const normalizedOffsetX = offsetLen > 0 ? offsetX / offsetLen : 0;
    const normalizedOffsetY = offsetLen > 0 ? offsetY / offsetLen : 0;
    
    // Apply track offset
    carX = bezierResult.x + normalizedOffsetX * trackOffset;
    carY = bezierResult.y + normalizedOffsetY * trackOffset;
    carAngle = bezierResult.angle;
  } else {
    // Straight track or unknown - use linear interpolation
    const centerX = screenX + TILE_WIDTH / 2;
    const centerY = screenY + TILE_HEIGHT / 2;
    const meta = DIRECTION_META[carriage.direction];
    
    // Get perpendicular direction and multiplier for offset
    // Must match the curve logic for consistent track assignment:
    // - NS tracks: north-bound on EAST side, south-bound on WEST side
    // - EW tracks: east-bound on SOUTH side, west-bound on NORTH side
    let perpX = 0, perpY = 0;
    let correctedMultiplier = offsetMultiplier;
    
    if (carriage.direction === 'north' || carriage.direction === 'south') {
      perpX = ISO_EW.x;
      perpY = ISO_EW.y;
      // Flip multiplier for NS tracks to maintain inner/outer consistency with curves
      correctedMultiplier = -offsetMultiplier;
    } else {
      perpX = ISO_NS.x;
      perpY = ISO_NS.y;
    }
    
    const offsetX = perpX * trackOffset * correctedMultiplier;
    const offsetY = perpY * trackOffset * correctedMultiplier;
    
    carX = centerX + meta.vec.dx * carriage.progress + offsetX;
    carY = centerY + meta.vec.dy * carriage.progress + offsetY;
    carAngle = meta.angle;
  }
  
  ctx.save();
  ctx.translate(carX, carY);
  ctx.rotate(carAngle);

  // 缩小视图时整体略缩（与旧版 0.65 → 0.55 的比例一致），精灵本体按 0.65 基准烘焙
  const sizeRatio = zoom >= 0.8 ? 1 : 0.55 / 0.65;
  if (sizeRatio !== 1) ctx.scale(sizeRatio, sizeRatio);

  drawTrainCarSprite(ctx, carriage.type, carriage.color);
  if (carriage.type === 'locomotive') {
    drawLocomotiveHeadlight(ctx, visualHour, trainId, isMobile);
  }

  ctx.restore();
}

/**
 * Draw all trains
 */
export function drawTrains(
  ctx: CanvasRenderingContext2D,
  trains: Train[],
  offset: { x: number; y: number },
  zoom: number,
  canvasSize: { width: number; height: number },
  grid: Tile[][],
  gridSize: number,
  visualHour: number,
  isMobile: boolean = false
): void {
  const dpr = window.devicePixelRatio || 1;
  
  ctx.save();
  ctx.scale(dpr * zoom, dpr * zoom);
  ctx.translate(offset.x / zoom, offset.y / zoom);
  
  // Calculate viewport bounds for culling
  const viewWidth = canvasSize.width / (dpr * zoom);
  const viewHeight = canvasSize.height / (dpr * zoom);
  const viewLeft = -offset.x / zoom - TILE_WIDTH * 2;
  const viewTop = -offset.y / zoom - TILE_HEIGHT * 4;
  const viewRight = viewWidth - offset.x / zoom + TILE_WIDTH * 2;
  const viewBottom = viewHeight - offset.y / zoom + TILE_HEIGHT * 4;
  
  // Sort trains by depth for proper rendering order
  const sortedTrains = [...trains].sort((a, b) => {
    const depthA = a.tileX + a.tileY;
    const depthB = b.tileX + b.tileY;
    return depthA - depthB;
  });
  
  for (const train of sortedTrains) {
    // Draw carriages from back to front
    for (let i = train.carriages.length - 1; i >= 0; i--) {
      const carriage = train.carriages[i];
      
      // Viewport culling
      const { screenX, screenY } = gridToScreen(carriage.tileX, carriage.tileY, 0, 0);
      if (screenX < viewLeft || screenX > viewRight || 
          screenY < viewTop || screenY > viewBottom) {
        continue;
      }
      
      drawCarriage(ctx, carriage, zoom, grid, gridSize, visualHour, train.id, isMobile, train.type === 'high_speed');
    }
    
    // Draw smoke particles for freight trains (after carriages so they appear above)
    if (train.type === 'freight' && train.smokeParticles.length > 0) {
      drawTrainSmoke(ctx, train, viewLeft, viewRight, viewTop, viewBottom);
    }
  }
  
  ctx.restore();
}

/**
 * Draw smoke particles for a freight train
 */
function drawTrainSmoke(
  ctx: CanvasRenderingContext2D,
  train: Train,
  viewLeft: number,
  viewRight: number,
  viewTop: number,
  viewBottom: number
): void {
  for (const particle of train.smokeParticles) {
    // Viewport culling for particles
    if (particle.x < viewLeft - 50 || particle.x > viewRight + 50 || 
        particle.y < viewTop - 100 || particle.y > viewBottom + 50) {
      continue;
    }
    
    // Calculate age-based opacity (quick fade in, slow fade out)
    const ageRatio = particle.age / particle.maxAge;
    let ageOpacity: number;
    if (ageRatio < 0.15) {
      // Quick fade in
      ageOpacity = ageRatio / 0.15;
    } else {
      // Slow fade out
      ageOpacity = 1 - ((ageRatio - 0.15) / 0.85);
    }
    
    const finalOpacity = particle.opacity * ageOpacity;
    if (finalOpacity <= 0.01) continue;
    
    // Draw compact smoke puff - dark gray core
    ctx.fillStyle = `rgba(40, 40, 45, ${finalOpacity})`;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    
    // Subtle lighter center highlight
    if (particle.size > 2) {
      ctx.fillStyle = `rgba(70, 70, 80, ${finalOpacity * 0.5})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y - particle.size * 0.2, particle.size * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

