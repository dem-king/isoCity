/**
 * Train System - 按「轨道线路」循环运行的列车系统
 *
 * 列车不再在轨道上随机游走：
 *  - 线路来自 transit/railLines.ts 的规划结果（普铁 / 高铁 / 地铁各自的环线或往返线）；
 *  - 每列车属于一条线路（lineId），沿线路的循环路径 route 按站序行驶；
 *  - 到 pathIndex 命中 routeStops 的站区自动停靠（终点站折返停站更久），乘客由城市生活调度器
 *    安排「候车 → 上车 → 到站下车」；
 *  - 普铁为客货混跑（同一线路上客车 / 货车交替发车），高铁为动车组，地铁为独立的地下制式；
 *  - 配车数随线路长度与时段需求系数（早晚高峰加密、深夜减班）变化，班次按站序错峰发车。
 */

import type { Tile } from '@/types/game';
import { ROAD_DIRECTION_OFFSETS } from '@/lib/roadTypes';
import { alongRoute, spacing } from './rollingStock';
import type { Train, TrainCarriage, CarriageType, TrainType, CarDirection } from './types';
import {
  isRailTile,
  isRailStationTile,
  countRailTiles,
  LOCOMOTIVE_COLORS,
  FREIGHT_COLORS,
  PASSENGER_COLORS,
  type RailNetwork,
} from './railSystem';
import {
  planRailLines,
  railLineFleet,
  type RailLine,
  type RailLineKind,
  type RailPlan,
} from '@/games/isocity/transit/railLines';

// ============================================================================
// Constants
// ============================================================================

/** Minimum rail tiles required to spawn trains */
export const MIN_RAIL_TILES_FOR_TRAINS = 6;

/** 每多少格普铁轨道配 1 列车（兼容旧导出，配车实际按 railLineFleet） */
export const TRAINS_PER_RAIL_TILES = 22;
export const TRAINS_PER_RAIL_TILES_MOBILE = 44;

/** Maximum trains in the city */
export const MAX_TRAINS = 35;
export const MAX_TRAINS_MOBILE = 8; // Fewer trains on mobile for performance

/** 补车间隔（秒，桌面 / 移动） */
export const TRAIN_SPAWN_INTERVAL = 1.5;
export const TRAIN_SPAWN_INTERVAL_MOBILE = 4.0;

/** Station stop duration in seconds */
export const STATION_STOP_DURATION = 2.0;
/** 普铁终点站折返停站（秒） */
export const RAIL_TERMINAL_DWELL = 3.2;
/** 货车中间站停站 / 终点站停站（秒） */
export const FREIGHT_STATION_DWELL = 1.2;
export const FREIGHT_TERMINAL_DWELL = 2.0;

/** Train maximum age in seconds（线路列车持续循环运行，仅作统计字段保留） */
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


// ============================================================================
// High-Speed Rail (EMU) Constants
// ============================================================================

/** 高铁线路最少轨道格数（低于此值不动车） */
export const MIN_HSR_TRACK_TILES = 4;
/** 高铁动车组最大数量 */
export const MAX_HSR_TRAINS = 12;
export const MAX_HSR_TRAINS_MOBILE = 4;
/** 每多少格高铁轨道配置 1 列动车组（兼容旧导出） */
export const HSR_TRAINS_PER_TILES = 10;
/** 动车组发车间隔（秒） */
export const HSR_SPAWN_INTERVAL = 2.6;
export const HSR_SPAWN_INTERVAL_MOBILE = 5.0;
/** 中间站停站时间（秒） */
export const HSR_STATION_DWELL = 2.5;
/** 终点站折返停站（清客 / 换向，秒） */
export const HSR_TERMINAL_DWELL = 4.0;
/** 动车组最大在途时间（秒，统计字段） */
export const HSR_TRAIN_MAX_AGE = 180;
/** 动车组车厢编组（含首尾流线型头车） */
export const HSR_CARRIAGE_COUNTS = { min: 6, max: 8 };
/** 动车组涂装：车身白，色带取自这里 */
export const HSR_LIVERY_COLORS = ['#1d5fbf', '#c0392b', '#0f7b6c', '#b7791f', '#6b46c1'];

// ============================================================================
// Metro Constants
// ============================================================================

/** 地铁列车最大数量 */
export const MAX_METRO_TRAINS = 12;
export const MAX_METRO_TRAINS_MOBILE = 4;
/** 地铁中间站停站 / 终点站折返停站（秒） */
export const METRO_STATION_DWELL = 1.1;
export const METRO_TERMINAL_DWELL = 2.0;
/** 地铁编组 */
export const METRO_CARRIAGE_COUNTS = { min: 4, max: 6 };

// ============================================================================
// Train System Cache & Demand
// ============================================================================

/** 列车系统缓存：网格版本对应的轨道线路规划 + 补车计时器 */
export interface TrainSystemCache {
  version: number;
  plan: RailPlan | null;
  spawnTimer: number;
}

export function createTrainSystemCache(): TrainSystemCache {
  return { version: -1, plan: null, spawnTimer: 0 };
}

/**
 * 时段需求系数：早晚高峰加密班次，深夜减班（列车配车数 = 基础配车 × 该系数）。
 */
export function trainDemandFactor(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if ((h >= 7 && h < 9) || (h >= 17 && h < 19)) return 1.3;
  if (h >= 22 || h < 5) return 0.6;
  if ((h >= 5 && h < 7) || (h >= 11 && h < 14)) return 0.9;
  return 1.0;
}

// ============================================================================
// Helpers
// ============================================================================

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

function getLineKind(train: Train): RailLineKind {
  return train.lineKind ?? (train.type === 'high_speed' ? 'high_speed' : train.type === 'metro' ? 'metro' : 'rail');
}

/** 该地块对某制式列车是否仍是可通行/可停靠的地块 */
function isTrainTileValid(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  kind: RailLineKind
): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  if (kind === 'metro') {
    const tile = grid[y]?.[x];
    return !!tile && (tile.hasSubway === true || tile.building?.type === 'subway_station');
  }
  const network: RailNetwork = kind === 'high_speed' ? 'high_speed' : 'standard';
  return isRailTile(grid, gridSize, x, y, network) || isRailStationTile(grid, gridSize, x, y, network);
}

/** 停站时长：按制式、客/货、是否终点折返站决定 */
function dwellSecondsFor(train: Train, kind: RailLineKind, terminal: boolean): number {
  if (kind === 'high_speed') return terminal ? HSR_TERMINAL_DWELL : HSR_STATION_DWELL;
  if (kind === 'metro') return terminal ? METRO_TERMINAL_DWELL : METRO_STATION_DWELL;
  if (train.type === 'freight') return terminal ? FREIGHT_TERMINAL_DWELL : FREIGHT_STATION_DWELL;
  return terminal ? RAIL_TERMINAL_DWELL : STATION_STOP_DURATION;
}

// ============================================================================
// Train Creation Functions
// ============================================================================

function buildPassengerCarriages(
  startX: number,
  startY: number,
  direction: CarDirection
): { carriages: TrainCarriage[]; color: string } {
  const numCarriages =
    TRAIN_CARRIAGE_COUNTS.passenger.min +
    Math.floor(Math.random() * (TRAIN_CARRIAGE_COUNTS.passenger.max - TRAIN_CARRIAGE_COUNTS.passenger.min + 1));

  const locomotiveColor = LOCOMOTIVE_COLORS[Math.floor(Math.random() * LOCOMOTIVE_COLORS.length)];
  const passengerColor = PASSENGER_COLORS[Math.floor(Math.random() * PASSENGER_COLORS.length)];

  const carriages: TrainCarriage[] = [];
  carriages.push({ type: 'locomotive', color: locomotiveColor, tileX: startX, tileY: startY, progress: 0, direction });
  for (let i = 1; i < numCarriages - 1; i++) {
    carriages.push({
      type: 'passenger',
      color: passengerColor,
      tileX: startX,
      tileY: startY,
      progress: -i * spacing('passenger'),
      direction,
    });
  }
  if (numCarriages > 1) {
    carriages.push({
      type: 'caboose',
      color: locomotiveColor,
      tileX: startX,
      tileY: startY,
      progress: -(numCarriages - 1) * spacing('passenger'),
      direction,
    });
  }
  return { carriages, color: locomotiveColor };
}

function buildFreightCarriages(
  startX: number,
  startY: number,
  direction: CarDirection
): { carriages: TrainCarriage[]; color: string } {
  const numCarriages =
    TRAIN_CARRIAGE_COUNTS.freight.min +
    Math.floor(Math.random() * (TRAIN_CARRIAGE_COUNTS.freight.max - TRAIN_CARRIAGE_COUNTS.freight.min + 1));

  const locomotiveColor = LOCOMOTIVE_COLORS[Math.floor(Math.random() * LOCOMOTIVE_COLORS.length)];
  const carriages: TrainCarriage[] = [];
  carriages.push({ type: 'locomotive', color: locomotiveColor, tileX: startX, tileY: startY, progress: 0, direction });

  const freightTypes: CarriageType[] = ['freight_box', 'freight_tank', 'freight_flat'];
  for (let i = 1; i < numCarriages - 1; i++) {
    const freightType = freightTypes[Math.floor(Math.random() * freightTypes.length)];
    const freightColor = FREIGHT_COLORS[Math.floor(Math.random() * FREIGHT_COLORS.length)];
    carriages.push({
      type: freightType,
      color: freightColor,
      tileX: startX,
      tileY: startY,
      progress: -i * spacing('freight'),
      direction,
    });
  }
  if (numCarriages > 1) {
    carriages.push({
      type: 'caboose',
      color: '#8B0000',
      tileX: startX,
      tileY: startY,
      progress: -(numCarriages - 1) * spacing('freight'),
      direction,
    });
  }
  return { carriages, color: locomotiveColor };
}

function buildHsrCarriages(
  startX: number,
  startY: number,
  direction: CarDirection,
  livery: string
): TrainCarriage[] {
  const numCarriages =
    HSR_CARRIAGE_COUNTS.min +
    Math.floor(Math.random() * (HSR_CARRIAGE_COUNTS.max - HSR_CARRIAGE_COUNTS.min + 1));
  const carriages: TrainCarriage[] = [];
  carriages.push({ type: 'emu_nose', color: livery, tileX: startX, tileY: startY, progress: 0, direction });
  for (let i = 1; i < numCarriages - 1; i++) {
    carriages.push({
      type: i === 1 ? 'emu_pantograph' : 'emu_coach',
      color: livery,
      tileX: startX,
      tileY: startY,
      progress: -i * spacing('high_speed'),
      direction,
    });
  }
  if (numCarriages > 1) {
    carriages.push({
      type: 'emu_nose',
      color: livery,
      tileX: startX,
      tileY: startY,
      progress: -(numCarriages - 1) * spacing('high_speed'),
      direction,
    });
  }
  return carriages;
}

function buildMetroCarriages(
  startX: number,
  startY: number,
  direction: CarDirection,
  livery: string
): TrainCarriage[] {
  const numCarriages =
    METRO_CARRIAGE_COUNTS.min +
    Math.floor(Math.random() * (METRO_CARRIAGE_COUNTS.max - METRO_CARRIAGE_COUNTS.min + 1));
  const carriages: TrainCarriage[] = [];
  for (let i = 0; i < numCarriages; i++) {
    const type: CarriageType = i === 0 || i === numCarriages - 1 ? 'metro_head' : 'metro_coach';
    carriages.push({
      type,
      color: livery,
      tileX: startX,
      tileY: startY,
      progress: -i * spacing('metro'),
      direction,
    });
  }
  return carriages;
}

/**
 * 在某条线路的某个停靠站生成一列车：车头对正线路前进方向，初始处于停站状态（错峰发车）。
 */
function createLineTrain(id: number, line: RailLine, trainType: TrainType, stopIndex: number): Train {
  const L = line.path.length;
  const stops = line.stops;
  const stop = stops[((stopIndex % stops.length) + stops.length) % stops.length];
  const startIdx = stop.pathIndex;
  const start = line.path[startIdx];
  const next = line.path[(startIdx + 1) % L];
  const direction = getDirectionToTile(start.x, start.y, next.x, next.y) ?? 'south';

  let carriages: TrainCarriage[];
  let color: string;
  let speed: number;
  if (trainType === 'high_speed') {
    color = line.color || HSR_LIVERY_COLORS[0];
    carriages = buildHsrCarriages(start.x, start.y, direction, color);
    speed = 0.95 + Math.random() * 0.2;
  } else if (trainType === 'metro') {
    color = line.color;
    carriages = buildMetroCarriages(start.x, start.y, direction, color);
    speed = 0.62 + Math.random() * 0.1;
  } else if (trainType === 'freight') {
    const built = buildFreightCarriages(start.x, start.y, direction);
    carriages = built.carriages;
    color = built.color;
    speed = 0.35 + Math.random() * 0.1;
  } else {
    const built = buildPassengerCarriages(start.x, start.y, direction);
    carriages = built.carriages;
    color = built.color;
    speed = 0.45 + Math.random() * 0.15;
  }

  // Fit the usable line and the platform by changing the consist, never the car length.
  const limit=Math.max(1,Math.floor(Math.min(new Set(line.path.map(p=>p.x+','+p.y)).size,
    trainType==='high_speed'?12:trainType==='metro'?6:10)/spacing(trainType)));
  if(carriages.length>limit) carriages.splice(Math.max(1,limit-1),carriages.length-limit);
  const train: Train = {
    id,
    type: trainType,
    carriages,
    tileX: start.x,
    tileY: start.y,
    direction,
    progress: 0,
    speed,
    path: [{ x: start.x, y: start.y }],
    pathIndex: 0,
    age: 0,
    maxAge: Infinity,
    color,
    atStation: true,
    stationWaitTimer: Math.random() * 1.2,
    route: line.path,
    routeIndex: startIdx,
    lineId: line.id,
    lineKind: line.kind,
    routeStops: line.stops.map((s) => ({
      pathIndex: s.pathIndex,
      stationX: s.stationX,
      stationY: s.stationY,
      terminal: s.terminal,
    })),
    stopX: stop.stationX,
    stopY: stop.stationY,
  };
  // 车厢按编组排到车头后方（沿循环路径回溯）
  updateCarriagePositions(train);
  return train;
}

/** 在指定线路上生成一列车（供调度器 / 测试使用） */
export function spawnTrainOnLine(
  line: RailLine,
  trainIdRef: { current: number },
  options: { trainType?: TrainType; stopIndex?: number } = {}
): Train {
  const stops = Math.max(1, line.stops.length);
  const stopIndex = options.stopIndex ?? Math.floor(Math.random() * stops);
  let trainType: TrainType = options.trainType ?? (line.kind === 'metro' ? 'metro' : line.kind === 'high_speed' ? 'high_speed' : 'passenger');
  if (line.kind === 'high_speed') trainType = 'high_speed';
  if (line.kind === 'metro') trainType = 'metro';
  return createLineTrain(trainIdRef.current++, line, trainType, stopIndex);
}

// ============================================================================
// Train Spawning（普铁 / 高铁 / 地铁）
// ============================================================================

/**
 * Spawn a new train on a standard rail line (passenger or freight alternating).
 */
export function spawnTrain(
  grid: Tile[][],
  gridSize: number,
  trainIdRef: { current: number }
): Train | null {
  if (countRailTiles(grid, gridSize, 'standard') < MIN_RAIL_TILES_FOR_TRAINS) return null;
  const plan = planRailLines(grid, gridSize);
  const lines = plan.lines.filter((line) => line.kind === 'rail');
  if (lines.length === 0) return null;

  const line = lines[Math.floor(Math.random() * lines.length)];
  const stopIndex = Math.floor(Math.random() * line.stops.length);
  const trainType: TrainType = Math.random() < 0.5 ? 'passenger' : 'freight';
  return createLineTrain(trainIdRef.current++, line, trainType, stopIndex);
}

/**
 * Spawn a high-speed EMU on a high_speed line (between grand rail terminals).
 */
export function spawnHighSpeedTrain(
  grid: Tile[][],
  gridSize: number,
  trainIdRef: { current: number }
): Train | null {
  const hsrTiles = countRailTiles(grid, gridSize, 'high_speed');
  if (hsrTiles < MIN_HSR_TRACK_TILES) return null;

  const plan = planRailLines(grid, gridSize);
  const lines = plan.lines.filter((line) => line.kind === 'high_speed');
  if (lines.length === 0) return null;

  const line = lines[Math.floor(Math.random() * lines.length)];
  const stopIndex = Math.floor(Math.random() * line.stops.length);
  return createLineTrain(trainIdRef.current++, line, 'high_speed', stopIndex);
}

/**
 * Spawn a metro train on a metro line (subway_station connected by hasSubway tunnels).
 */
export function spawnMetroTrain(
  grid: Tile[][],
  gridSize: number,
  trainIdRef: { current: number }
): Train | null {
  const plan = planRailLines(grid, gridSize);
  const lines = plan.lines.filter((line) => line.kind === 'metro');
  if (lines.length === 0) return null;

  const line = lines[Math.floor(Math.random() * lines.length)];
  const stopIndex = Math.floor(Math.random() * line.stops.length);
  return createLineTrain(trainIdRef.current++, line, 'metro', stopIndex);
}

// ============================================================================
// Train Collision Detection
// ============================================================================

function getTrainFrontPosition(train: Train): { x: number; y: number } {
  const { dx, dy } = ROAD_DIRECTION_OFFSETS[train.direction];
  return {
    x: train.tileX + dx * train.progress,
    y: train.tileY + dy * train.progress,
  };
}

function getTrainRearPosition(train: Train): { x: number; y: number } {
  const lastCarriage = train.carriages[train.carriages.length - 1];
  if (!lastCarriage) return getTrainFrontPosition(train);

  const { dx, dy } = ROAD_DIRECTION_OFFSETS[lastCarriage.direction];
  return {
    x: lastCarriage.tileX + dx * lastCarriage.progress,
    y: lastCarriage.tileY + dy * lastCarriage.progress,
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
  const tileDist = Math.abs(train1.tileX - train2.tileX) + Math.abs(train1.tileY - train2.tileY);
  if (tileDist > 3) return Infinity;

  if (train1.direction !== train2.direction) {
    return Infinity;
  }

  const front1 = getTrainFrontPosition(train1);
  const rear2 = getTrainRearPosition(train2);
  const { dx, dy } = ROAD_DIRECTION_OFFSETS[train1.direction];

  const alongTrack = (rear2.x - front1.x) * dx + (rear2.y - front1.y) * dy;
  if (alongTrack < -0.3) return Infinity;

  const perpDist = Math.abs((rear2.x - front1.x) * dy - (rear2.y - front1.y) * dx);
  if (perpDist > 0.5) return Infinity;

  return alongTrack;
}

/**
 * Calculate speed multiplier based on distance to train ahead
 * Returns 1.0 for full speed, lower values to slow down (never 0 to prevent deadlocks)
 */
function calculateFollowingSpeedMultiplier(distanceAhead: number): number {
  if (distanceAhead >= SAFE_FOLLOWING_DISTANCE) return 1.0;
  if (distanceAhead <= 0.1) return MIN_FOLLOWING_SPEED;
  const t = distanceAhead / SAFE_FOLLOWING_DISTANCE;
  return MIN_FOLLOWING_SPEED + t * (1.0 - MIN_FOLLOWING_SPEED);
}

// ============================================================================
// Train Movement
// ============================================================================

/**
 * Update positions of all carriages to follow the locomotive along the cyclic route.
 * 以编组中点对齐停车位置，按车型和车钩长度排列。
 */
function updateCarriagePositions(train: Train): void {
  const route = train.route;
  if (!route || route.length < 2) return;
  const L = route.length;


  for (let i = 0; i < train.carriages.length; i++) {
    const carriage = train.carriages[i];
    let pos = alongRoute(train,i);
    pos = ((pos % L) + L) % L;
    let idx = Math.floor(pos);
    if (idx >= L) idx = L - 1;
    const frac = pos - idx;
    let tile = route[idx];
    let next = route[(idx + 1) % L];
    // At a terminus, continue the straight platform under the rear cars.
    // Folding the consist around a reversing route would stack cars in pairs.
    const raw=alongRoute(train,i);
    const center=(train.routeIndex??0)+train.progress;
    for(const stop of train.routeStops??[]) {
      if(!stop.terminal || !train.lineKind || !train.routeStops || train.routeStops.length<2) continue;
      const anchor=stop.pathIndex+Math.round((center-stop.pathIndex)/L)*L;
      const dir=center>=anchor?1:-1;
      if((raw-anchor)*dir>=0) continue;
      const tip=route[stop.pathIndex],adj=route[(stop.pathIndex+dir+L)%L];
      const dx=(adj.x-tip.x)*dir,dy=(adj.y-tip.y)*dir;
      tile={x:tip.x+dx*Math.floor(raw-anchor),y:tip.y+dy*Math.floor(raw-anchor)};
      next={x:tile.x+dx,y:tile.y+dy};
      break;
    }

    carriage.tileX = tile.x;
    carriage.tileY = tile.y;
    carriage.progress = Math.min(0.9999, Math.max(0, frac));
    const dir = getDirectionToTile(tile.x, tile.y, next.x, next.y);
    carriage.direction = dir ?? train.direction;
  }
}

/**
 * Update a single train's position and state (following its line route).
 * @param allTrains - All trains in the system for collision detection
 */
export function updateTrain(
  train: Train,
  delta: number,
  speedMultiplier: number,
  grid: Tile[][],
  gridSize: number,
  allTrains: Train[] = []
): boolean {
  const route = train.route;
  if (!route || route.length < 2 || train.routeIndex === undefined) {
    return false; // 旧版随机游走列车 / 无线路车次：退出运营
  }
  const kind = getLineKind(train);
  const L = route.length;

  // 生命周期统计（线路列车持续循环，不再按 age 退场）
  train.age += delta * speedMultiplier;

  // 停站：倒计时结束后发车
  if (train.atStation) {
    train.stationWaitTimer -= delta * speedMultiplier;
    if (train.stationWaitTimer > 0) return true;
    train.atStation = false;
    train.stopX = undefined;
    train.stopY = undefined;
  }

  // 当前地块仍可通行？（轨道/车站被拆除则退出运营）
  if (!isTrainTileValid(grid, gridSize, train.tileX, train.tileY, kind)) {
    return false;
  }

  // 同向跟车减速
  let collisionSpeedMultiplier = 1.0;
  for (const otherTrain of allTrains) {
    if (otherTrain.id === train.id) continue;
    const distance = getDistanceToTrainAhead(train, otherTrain, grid, gridSize);
    const speedMult = calculateFollowingSpeedMultiplier(distance);
    collisionSpeedMultiplier = Math.min(collisionSpeedMultiplier, speedMult);
  }

  train.progress += train.speed * delta * speedMultiplier * collisionSpeedMultiplier;

  let routeIdx = train.routeIndex ?? 0;
  let guard = 0;
  while (train.progress >= 1 && guard++ < 8) {
    const nextIdx = (routeIdx + 1) % L;
    const nextTile = route[nextIdx];
    if (!isTrainTileValid(grid, gridSize, nextTile.x, nextTile.y, kind)) {
      return false; // 线路被拆改，列车退出运营
    }

    train.tileX = nextTile.x;
    train.tileY = nextTile.y;
    train.progress -= 1;
    routeIdx = nextIdx;
    train.routeIndex = nextIdx;

    // 历史路径（兼容调试 / 旧字段）
    train.path.push({ x: nextTile.x, y: nextTile.y });
    train.pathIndex = train.path.length - 1;
    if (train.path.length > 80) {
      train.path.shift();
      train.pathIndex--;
    }

    // 进入新格后把朝向切换为「离开本格的方向」（与轨道取位 / 弯道绘制语义一致）
    const after = route[(nextIdx + 1) % L];
    const exitDir = getDirectionToTile(nextTile.x, nextTile.y, after.x, after.y);
    if (exitDir) train.direction = exitDir;

    // 到站停靠
    const stop = train.routeStops?.find((s) => s.pathIndex === nextIdx);
    if (stop) {
      train.atStation = true;
      train.stationWaitTimer = dwellSecondsFor(train, kind, stop.terminal);
      train.stopX = stop.stationX;
      train.stopY = stop.stationY;
      train.progress = 0;
      break;
    }
  }

  if (train.progress < 0) train.progress = 0;

  updateCarriagePositions(train);
  return true;
}

// ============================================================================
// Fleet Step（按线路调度：线路校验 → 推进 → 补车）
// ============================================================================

export interface StepTrainOptions {
  isMobile?: boolean;
  /** 时段需求系数（见 trainDemandFactor） */
  demandFactor?: number;
  /** 网格版本号：与 cache.version 不同会重新规划轨道线路 */
  version?: number;
}

/**
 * 推进整个列车系统一帧：校验线路拓扑 → 更新在途列车 → 按线路配车补车（班次错峰）。
 * 返回下一帧的列车列表（可能移除已失效线路的车次并加入新车次）。
 */
export function stepTrainSystem(
  trains: Train[],
  grid: Tile[][],
  gridSize: number,
  delta: number,
  speedMultiplier: number,
  trainIdRef: { current: number },
  cache: TrainSystemCache | null,
  options: StepTrainOptions = {}
): Train[] {
  const isMobile = options.isMobile ?? false;
  const demandFactor = options.demandFactor ?? 1;

  // 1) 轨道线路（按网格版本缓存）
  let plan: RailPlan;
  if (cache && options.version !== undefined) {
    if (cache.version !== options.version || !cache.plan) {
      cache.version = options.version;
      cache.plan = planRailLines(grid, gridSize);
      cache.spawnTimer = 0;
    }
    plan = cache.plan;
  } else {
    plan = planRailLines(grid, gridSize);
  }
  const lineById = new Map<number, RailLine>();
  for (const line of plan.lines) lineById.set(line.id, line);

  // 2) 线路被删除 / 改线（长度或制式变化）→ 车次退出运营
  let fleet = trains.filter((train) => {
    if (train.lineId === undefined) return false;
    const line = lineById.get(train.lineId);
    if (!line) return false;
    if (train.lineKind !== line.kind) return false;
    if (!train.route || train.route.length !== line.path.length) return false;
    return true;
  });

  // 3) 推进在途列车
  const allTrains = fleet;
  fleet = fleet.filter((train) => updateTrain(train, delta, speedMultiplier, grid, gridSize, allTrains));

  // 4) 按线路配车补车（限流：每个补车周期最多发 1 列）
  const spawnInterval = isMobile ? TRAIN_SPAWN_INTERVAL_MOBILE : TRAIN_SPAWN_INTERVAL;
  if (cache) {
    cache.spawnTimer -= delta * speedMultiplier;
    if (cache.spawnTimer > 0) return fleet;
    cache.spawnTimer = spawnInterval;
  }
  if (plan.lines.length === 0) return fleet;

  let railCount = 0;
  let hsrCount = 0;
  let metroCount = 0;
  const lineUsage = new Map<number, number>();
  const linePassenger = new Map<number, number>();
  const lineFreight = new Map<number, number>();
  for (const train of fleet) {
    const kind = getLineKind(train);
    if (kind === 'rail') railCount++;
    else if (kind === 'high_speed') hsrCount++;
    else metroCount++;
    const id = train.lineId!;
    lineUsage.set(id, (lineUsage.get(id) ?? 0) + 1);
    if (train.type === 'passenger') linePassenger.set(id, (linePassenger.get(id) ?? 0) + 1);
    else if (train.type === 'freight') lineFreight.set(id, (lineFreight.get(id) ?? 0) + 1);
  }

  const railCap = isMobile ? MAX_TRAINS_MOBILE : MAX_TRAINS;
  const hsrCap = isMobile ? MAX_HSR_TRAINS_MOBILE : MAX_HSR_TRAINS;
  const metroCap = isMobile ? MAX_METRO_TRAINS_MOBILE : MAX_METRO_TRAINS;

  // 找到缺口率最大（缺额 / 目标）的线路补 1 列
  let bestLine: RailLine | null = null;
  let bestDeficit = 0;
  for (const line of plan.lines) {
    const target = railLineFleet(line, demandFactor);
    const have = lineUsage.get(line.id) ?? 0;
    if (have >= target) continue;
    if (line.kind === 'rail' && railCount >= railCap) continue;
    if (line.kind === 'high_speed' && hsrCount >= hsrCap) continue;
    if (line.kind === 'metro' && metroCount >= metroCap) continue;
    const deficit = (target - have) / Math.max(1, target);
    if (deficit > bestDeficit) {
      bestDeficit = deficit;
      bestLine = line;
    }
  }

  if (bestLine) {
    const line = bestLine;
    const have = lineUsage.get(line.id) ?? 0;
    let trainType: TrainType;
    if (line.kind === 'metro') trainType = 'metro';
    else if (line.kind === 'high_speed') trainType = 'high_speed';
    else {
      // 普铁客货混跑：首车必为客车（保证线路有客运服务），之后客货交替
      const p = linePassenger.get(line.id) ?? 0;
      const f = lineFreight.get(line.id) ?? 0;
      trainType = p <= f ? 'passenger' : 'freight';
    }
    const stopIndex = have % Math.max(1, line.stops.length);
    const train = createLineTrain(trainIdRef.current++, line, trainType, stopIndex);
    fleet.push(train);
  }

  return fleet;
}
