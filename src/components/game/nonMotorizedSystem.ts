/**
 * Non-Motorized Vehicle System - 自行车与电动车系统
 *
 * 规则总览（与 roadTypes.ts 的三层通行权保持一致）：
 * - 自行车：自行车道（主场）> 鹅卵石路 / 普通道路右侧 / 泥土路；步行街仅自行车慢速骑行；高速与匝道禁行。
 * - 电动车：与自行车相同，但步行街禁止电动车进入。
 * - 在普通机动车道上贴最右侧骑行（laneOffset 避开汽车主车道），双向按行进方向分道不迎面撞车。
 * - 接近机动车信号灯路口看红绿灯；铁路道口让行；同车道防追尾；优先汇入相邻自行车道。
 * - 骑行者由城市生活调度器（cityLife/useCityLife）按真实出行生成：从住宅/店铺门口的非机动车路缘
 *   淡入出发，按目的地贪心择向骑行，到达目的地路缘后淡出回收；本系统不再随机生成骑行者。
 * - 纯 Canvas 矢量绘制（无需外部贴图），低缩放自动降级 LOD。
 */

import { speedMultiplierFor } from './speedMultiplier';
import React, { useCallback, useRef } from 'react';
import { Tile } from '@/types/game';
import { isCarRoadType, type NonMotorizedKind } from '@/lib/roadTypes';
import { TILE_WIDTH, TILE_HEIGHT, CarDirection, WorldRenderState } from './types';
import type { JourneyPurpose } from './types';
import { DIRECTION_META } from './constants';
import {
  gridToScreen,
  isTraversableTileForMode,
  canEnterTileForMode,
  getDirectionOptions,
  getDirectionOptionsForMode,
  getDirectionToTile,
} from './utils';
import { getTrafficLightState, canProceedThroughIntersection } from './trafficSystem';
import { isRailroadCrossing, shouldStopAtCrossing } from './railSystem';
import { isPedestrianGateType, isVehicleGateType } from '@/games/isocity/types/orientation';
import { drawBikeSprite } from './sprites/vehicleSprites';
import { cyclistWeatherSpeedFactor } from '@/games/isocity/realism/ambient';
import { hash01 } from './pedestrianWeather';
import type { Weather } from '@/games/isocity/types/realism';

// ============================================================================
// Types & Constants
// ============================================================================

export interface NonMotorizedVehicle {
  id: number;
  kind: NonMotorizedKind;
  tileX: number;
  tileY: number;
  direction: CarDirection;
  progress: number;
  speed: number; // 基础速度（格 / 秒）
  age: number;
  maxAge: number;
  color: string;
  shirtColor: string;
  helmetColor: string | null; // 自行车部分佩戴，电动车必有头盔
  hasBox: boolean;            // 电动车后座外卖/储物箱
  boxColor: string;
  laneOffset: number;         // 当前横向偏移（平滑插值）
  /** 目的地路缘格（居民骑行出行）：骑到即到达，不再随机漫游 */
  goal?: { x: number; y: number };
  /** 骑行路线（分模式寻路，优先自行车道）；路径失效时退回按 goal 贪心择向 */
  path?: { x: number; y: number }[];
  pathIndex?: number;
  /** 是否已到达目的地（或放弃行程），开始淡出 */
  arrived?: boolean;
  /** 从家门口出发的淡入进度 0..1 */
  fadeIn?: number;
  /** 到达/兜底回收前的淡出剩余秒数（≤0 回收） */
  fadeOut?: number;
  /** 骑行出行来源（调度器据此安排返程） */
  journey?: {
    leg: 'outbound' | 'inbound';
    purpose: JourneyPurpose;
    destX: number;
    destY: number;
    homeX: number;
    homeY: number;
    returnScheduled?: boolean;
    oneWay?: boolean;
  };
}

interface TrainLike {
  tileX: number;
  tileY: number;
  direction: CarDirection;
  progress: number;
  carriages: { tileX: number; tileY: number }[];
}

export interface NonMotorizedSystemRefs {
  vehiclesRef: React.MutableRefObject<NonMotorizedVehicle[]>;
  idRef: React.MutableRefObject<number>;
  spawnTimerRef: React.MutableRefObject<number>;
  trafficLightTimerRef: React.MutableRefObject<number>;
  trainsRef: React.MutableRefObject<TrainLike[]>;
}

export interface NonMotorizedSystemState {
  worldStateRef: React.MutableRefObject<WorldRenderState>;
  gridVersionRef: React.MutableRefObject<number>;
  state: {
    stats: {
      population: number;
    };
  };
  isMobile: boolean;
}

interface NetworkCache {
  gridVersion: number;
  gridSize: number;
  intersections: Set<number>;
}

const NON_MOTORIZED_MIN_ZOOM = 0.45;
const NON_MOTORIZED_MIN_ZOOM_MOBILE = 0.55;
/** 骑行者到达/放弃后的淡出时长（秒） */
export const CYCLIST_FADE_OUT_SECONDS = 0.65;

const BIKE_FRAME_COLORS = [
  '#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#e11d48',
];
const EBIKE_BODY_COLORS = [
  '#f8fafc', '#cbd5e1', '#60a5fa', '#f472b6', '#34d399', '#facc15', '#a78bfa', '#94a3b8',
];
const RIDER_SHIRT_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#ffffff', '#1f2937', '#0ea5e9',
];
const HELMET_COLORS = ['#ffffff', '#facc15', '#ef4444', '#3b82f6', '#f8fafc', '#111827'];
const DELIVERY_BOX_COLORS = ['#fbbf24', '#fbbf24', '#2563eb', '#f97316']; // 黄 / 蓝 外卖箱为主
/** 雨披颜色：雨天骑行者披在身上的彩色雨披 */
const PONCHO_COLORS = ['#f2c230', '#2f6fb5', '#d94f3d', '#3f9d6b', '#8a6fc0', '#e9edf2'];

const OPPOSITE_DIR: Record<CarDirection, CarDirection> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

/** 方向 → 相邻格偏移（与寻路/绘制一致的等距坐标约定） */
const DIRECTION_STEP: Record<CarDirection, { dx: number; dy: number }> = {
  north: { dx: -1, dy: 0 },
  east: { dx: 0, dy: -1 },
  south: { dx: 1, dy: 0 },
  west: { dx: 0, dy: 1 },
};

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function laneSignForDirection(direction: CarDirection): number {
  return direction === 'north' || direction === 'east' ? 1 : -1;
}

/**
 * 按道路类型和行进方向计算目标横向偏移（normal 正方向为行进右手侧；sign 保证双向分道）：
 * - 自行车道：中心略偏右 ±1.0（绿道半宽 3.36，行人贴边 ±2.4，互不干扰）
 * - 步行街：贴外侧 ±3.6 慢骑（行人走中间 ±1.8，步行街半宽 5.76）
 * - 鹅卵石路：靠外侧 ±3.1（行人 ±1.8，半宽 4.16）
 * - 普通机动车道 / 泥土路 / 桥：贴最右 ±8.8（汽车主车道在 ±4~6）
 */
function getTargetLaneOffset(direction: CarDirection, roadType: string): number {
  const sign = laneSignForDirection(direction);
  // 门道格：收拢到门洞中线附近穿行，避免贴着门柱被挡住
  if (isVehicleGateType(roadType) || isPedestrianGateType(roadType)) return sign * 1.8;
  if (roadType === 'bike_lane') return sign * 1.0;
  if (roadType === 'pedestrian_path') return sign * 3.6;
  if (roadType === 'cobblestone_road' || roadType === 'community_path') return sign * 3.1;
  if (roadType === 'community_road') return sign * 6.5;
  if (roadType === 'fire_lane') return sign * 7.2;
  return sign * 8.8;
}

function getRoadSpeedFactor(roadType: string): number {
  if (roadType === 'pedestrian_path') return 0.62; // 步行街慢骑礼让行人
  if (roadType === 'community_path') return 0.7;   // 宅间步道慢骑礼让
  if (roadType === 'bike_lane') return 1.15;       // 专用绿道骑得更畅快
  if (roadType === 'dirt_road') return 0.85;
  if (roadType === 'cobblestone_road') return 0.92;
  if (roadType === 'community_road') return 0.78;  // 小区限速缓行
  return 0.9;
}

/** 骑行转向决策：桥上只直行；有目的地时按「更接近目的地」贪心择向，优先汇入自行车道，避免原地掉头 */
function pickNextDirectionForCyclist(
  grid: Tile[][],
  size: number,
  v: NonMotorizedVehicle,
  curType: string
): CarDirection | null {
  const mode = v.kind;
  const options = getDirectionOptionsForMode(grid, size, v.tileX, v.tileY, mode);
  if (options.length === 0) return null;

  if (curType === 'bridge') {
    // getDirectionOptionsForMode 已将桥上选项过滤为桥轴方向，桥上优先直行不拐弯
    if (options.includes(v.direction)) return v.direction;
    return options[0];
  }

  const incoming = OPPOSITE_DIR[v.direction];
  const nonReverse = options.filter(d => d !== incoming);
  const pool = nonReverse.length > 0 ? nonReverse : options;

  // 有路线：沿规划好的路线走下一格（优先自行车道、避开禁区/逆行）
  if (v.path && v.pathIndex !== undefined) {
    const next = v.path[v.pathIndex + 1];
    if (next && Math.abs(next.x - v.tileX) + Math.abs(next.y - v.tileY) === 1) {
      const dir = getDirectionToTile(v.tileX, v.tileY, next.x, next.y);
      if (dir && options.includes(dir)) return dir;
    }
    // 路线失效（道路被拆改/改向）：清掉路线，退回贪心
    v.path = undefined;
    v.pathIndex = undefined;
  }

  // 有出行目的地：82% 走最接近目的地的可行方向（贪心），骑到路缘即到达淡出
  if (v.goal) {
    let bestDir: CarDirection = pool[0];
    let bestDist = Infinity;
    for (const d of pool) {
      const step = DIRECTION_STEP[d];
      const nd = Math.abs(v.tileX + step.dx - v.goal.x) + Math.abs(v.tileY + step.dy - v.goal.y);
      if (nd < bestDist) {
        bestDist = nd;
        bestDir = d;
      }
    }
    if (Math.random() < 0.82) return bestDir;
    return pickRandom(pool);
  }

  // 当前不在自行车道上时，65% 概率主动拐进相邻自行车道
  if (curType !== 'bike_lane' && pool.length > 1) {
    const bikeDirs = pool.filter(dir => {
      const step = DIRECTION_STEP[dir];
      const nx = v.tileX + step.dx;
      const ny = v.tileY + step.dy;
      return nx >= 0 && ny >= 0 && nx < size && ny < size && grid[ny][nx].building.type === 'bike_lane';
    });
    if (bikeDirs.length > 0 && Math.random() < 0.65) {
      return pickRandom(bikeDirs);
    }
  }

  if (pool.includes(v.direction) && Math.random() < 0.62) {
    return v.direction;
  }
  return pickRandom(pool);
}

export interface CyclistSpec {
  id: number;
  kind: NonMotorizedKind;
  /** 出发路缘格（家门口/目的地门口） */
  tileX: number;
  tileY: number;
  direction: CarDirection;
  roadType: string;
  goal?: { x: number; y: number };
  /** 规划好的骑行路线（含起点与终点路缘格） */
  path?: { x: number; y: number }[];
  journey?: NonMotorizedVehicle['journey'];
}

/**
 * 创建一名骑行者（居民骑行上班/购物/回家）：
 * 从出发建筑门口的非机动车路缘出发并短暂淡入（fadeIn=0），不再凭空满不透明出现。
 */
export function createCyclist(spec: CyclistSpec): NonMotorizedVehicle {
  const { kind } = spec;
  const baseSpeed = kind === 'bicycle' ? 0.34 + Math.random() * 0.14 : 0.5 + Math.random() * 0.18;
  const helmetColor = kind === 'ebike'
    ? pickRandom(HELMET_COLORS)
    : (Math.random() < 0.3 ? pickRandom(HELMET_COLORS) : null);
  return {
    id: spec.id,
    kind,
    tileX: spec.tileX,
    tileY: spec.tileY,
    direction: spec.direction,
    progress: 0,
    speed: baseSpeed,
    age: 0,
    maxAge: 420 + Math.random() * 180,
    color: kind === 'bicycle' ? pickRandom(BIKE_FRAME_COLORS) : pickRandom(EBIKE_BODY_COLORS),
    shirtColor: pickRandom(RIDER_SHIRT_COLORS),
    helmetColor,
    hasBox: kind === 'ebike' && Math.random() < 0.32,
    boxColor: pickRandom(DELIVERY_BOX_COLORS),
    laneOffset: getTargetLaneOffset(spec.direction, spec.roadType),
    goal: spec.goal,
    path: spec.path,
    pathIndex: spec.path ? 0 : undefined,
    fadeIn: 0,
    journey: spec.journey,
  };
}

/** 供调度器/测试使用：骑行横向偏移计算 */
export function cyclistLaneOffset(direction: CarDirection, roadType: string): number {
  return getTargetLaneOffset(direction, roadType);
}

// ============================================================================
// Hook
// ============================================================================

export function useNonMotorizedSystem(refs: NonMotorizedSystemRefs, systemState: NonMotorizedSystemState) {
  const { vehiclesRef, trafficLightTimerRef, trainsRef } = refs;
  const { worldStateRef, gridVersionRef, isMobile } = systemState;

  const networkCacheRef = useRef<NetworkCache | null>(null);

  const getNetworkCache = useCallback((grid: Tile[][], size: number): NetworkCache => {
    const gv = gridVersionRef.current;
    const cached = networkCacheRef.current;
    if (cached && cached.gridVersion === gv && cached.gridSize === size) {
      return cached;
    }

    const next: NetworkCache = {
      gridVersion: gv,
      gridSize: size,
      intersections: new Set<number>(),
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const type = grid[y][x].building.type;
        const key = y * size + x;
        // 机动车信号灯路口：与汽车完全同口径（机动车道格且机动车可行方向 >= 3）
        if (isCarRoadType(type) && getDirectionOptions(grid, size, x, y).length >= 3) {
          next.intersections.add(key);
        }
      }
    }

    networkCacheRef.current = next;
    return next;
  }, [gridVersionRef]);

  const updateNonMotorizedVehicles = useCallback((delta: number) => {
    const { grid, gridSize, speed: currentSpeed, zoom: currentZoom } = worldStateRef.current;
    const minZoom = isMobile ? NON_MOTORIZED_MIN_ZOOM_MOBILE : NON_MOTORIZED_MIN_ZOOM;
    // 缩得太小时跳过更新但保留实例，放大后立即恢复
    if (currentZoom < minZoom) return;
    if (!grid || gridSize <= 0) return;
    if (vehiclesRef.current.length === 0) return;

    const speedMultiplier = speedMultiplierFor(currentSpeed);
    if (speedMultiplier <= 0) return; // 暂停时所有骑行者原地不动

    const cache = getNetworkCache(grid, gridSize);
    const weather: Weather = worldStateRef.current.clock?.weather ?? 'clear';
    const weatherSpeed = cyclistWeatherSpeedFactor(weather);

    const lightState = getTrafficLightState(trafficLightTimerRef.current);

    // 空间索引用于同车道防追尾
    const byTile = new Map<number, NonMotorizedVehicle[]>();
    for (const v of vehiclesRef.current) {
      const key = v.tileY * gridSize + v.tileX;
      let list = byTile.get(key);
      if (!list) {
        list = [];
        byTile.set(key, list);
      }
      list.push(v);
    }

    const updated: NonMotorizedVehicle[] = [];
    for (const prev of vehiclesRef.current) {
      // 使用帧初快照的浅拷贝更新：既符合不可变数据规范，也避免同帧遍历顺序影响防追尾判断
      const v: NonMotorizedVehicle = { ...prev };
      v.age += delta * speedMultiplier;

      // 门口淡入 / 到达淡出
      if (v.fadeIn !== undefined && v.fadeIn < 1) {
        v.fadeIn = Math.min(1, v.fadeIn + delta * speedMultiplier * 2.2);
      }
      if (v.fadeOut !== undefined) {
        v.fadeOut -= delta * speedMultiplier;
        if (v.fadeOut <= 0) continue;
      }
      // 兜底：长时间未到达目的地（如路被拆断）→ 淡出回收，不在路中瞬间消失
      if (v.age > v.maxAge && v.fadeOut === undefined) {
        v.arrived = true;
        v.fadeOut = CYCLIST_FADE_OUT_SECONDS;
      }

      // 脚下地块已不再允许该种非机动车（例如玩家改铺或拆除）：尝试附近重定位，失败则淡出回收
      if (!isTraversableTileForMode(grid, gridSize, v.tileX, v.tileY, v.kind)) {
        let relocated = false;
        for (let radius = 1; radius <= 4 && !relocated; radius++) {
          for (let dy = -radius; dy <= radius && !relocated; dy++) {
            for (let dx = -radius; dx <= radius && !relocated; dx++) {
              const nx = v.tileX + dx;
              const ny = v.tileY + dy;
              if (isTraversableTileForMode(grid, gridSize, nx, ny, v.kind)) {
                v.tileX = nx;
                v.tileY = ny;
                v.progress = 0.5;
                const opts = getDirectionOptionsForMode(grid, gridSize, nx, ny, v.kind);
                if (opts.length > 0) v.direction = pickRandom(opts);
                v.laneOffset = getTargetLaneOffset(v.direction, grid[ny][nx].building.type);
                // 被挪到别处后原路线作废，改为按目的地贪心（或淡出）
                if (v.path) {
                  v.path = undefined;
                  v.pathIndex = undefined;
                }
                relocated = true;
              }
            }
          }
        }
        if (!relocated) {
          if (v.fadeOut === undefined) {
            v.arrived = true;
            v.fadeOut = CYCLIST_FADE_OUT_SECONDS;
          }
          updated.push(v);
          continue;
        }
      }

      {
        const curType = grid[v.tileY][v.tileX].building.type;
        const stepMeta = DIRECTION_META[v.direction];
        const nextX = v.tileX + stepMeta.step.x;
        const nextY = v.tileY + stepMeta.step.y;
        const nextInBounds = nextX >= 0 && nextY >= 0 && nextX < gridSize && nextY < gridSize;

        let shouldStop = false;

        // 1. 机动车信号灯路口（含从慢行道驶入路口前看灯）
        const currentIsIntersection = cache.intersections.has(v.tileY * gridSize + v.tileX);
        const nextIsIntersection = nextInBounds && cache.intersections.has(nextY * gridSize + nextX);
        if (!currentIsIntersection && nextIsIntersection) {
          if (!canProceedThroughIntersection(v.direction, lightState)) {
            shouldStop = true;
          }
        }

        // 2. 铁路道口让行
        if (!shouldStop && trainsRef.current.length > 0) {
          if (isRailroadCrossing(grid, gridSize, v.tileX, v.tileY)) {
            if (shouldStopAtCrossing(trainsRef.current, v.tileX, v.tileY) && v.progress < 0.3) {
              shouldStop = true;
            }
          }
          if (!shouldStop && v.progress > 0.5 && nextInBounds && isRailroadCrossing(grid, gridSize, nextX, nextY)) {
            if (shouldStopAtCrossing(trainsRef.current, nextX, nextY)) {
              shouldStop = true;
            }
          }
        }

        // 3. 同车道前车避让（自行车与电动车都检查）
        if (!shouldStop) {
          const sameTile = byTile.get(v.tileY * gridSize + v.tileX);
          if (sameTile) {
            for (const other of sameTile) {
              if (other.id === v.id || other.direction !== v.direction) continue;
              if (other.progress > v.progress && other.progress - v.progress < 0.24) {
                shouldStop = true;
                break;
              }
            }
          }
          if (!shouldStop && v.progress > 0.72 && nextInBounds) {
            const nextTileVehicles = byTile.get(nextY * gridSize + nextX);
            if (nextTileVehicles) {
              for (const other of nextTileVehicles) {
                if (other.id !== v.id && other.direction === v.direction && other.progress < 0.28) {
                  shouldStop = true;
                  break;
                }
              }
            }
          }
        }

        if (!shouldStop) {
          const effSpeed = v.speed * getRoadSpeedFactor(curType) * weatherSpeed;
          v.progress += effSpeed * delta * speedMultiplier;
        }

        let guard = 0;
        while (v.progress >= 1 && guard < 4) {
          guard++;
          const meta = DIRECTION_META[v.direction];
          const nx = v.tileX + meta.step.x;
          const ny = v.tileY + meta.step.y;

          // 前方格不允许进入：在当前格重新选向
          if (!canEnterTileForMode(grid, gridSize, nx, ny, v.direction, v.kind)) {
            const options = getDirectionOptionsForMode(grid, gridSize, v.tileX, v.tileY, v.kind);
            if (options.length > 0) {
              const others = options.filter(d => d !== v.direction);
              const newDir = others.length > 0 ? pickRandom(others) : pickRandom(options);
              v.direction = newDir;
              v.progress = 0.12;
            } else {
              v.progress = 0.5;
            }
            break;
          }

          v.tileX = nx;
          v.tileY = ny;
          v.progress -= 1;

          // 沿规划路线推进一格
          if (v.path && v.pathIndex !== undefined) {
            v.pathIndex = Math.min(v.pathIndex + 1, v.path.length - 1);
          }

          const newType = grid[v.tileY][v.tileX].building.type;
          const nextDir = pickNextDirectionForCyclist(grid, gridSize, v, newType);
          if (nextDir) {
            v.direction = nextDir;
          }

          // 抵达目的地路缘：到达并开始淡出（真正在目的地「下车进门」，不是路中消失）
          if (v.goal && !v.arrived && v.tileX === v.goal.x && v.tileY === v.goal.y) {
            v.arrived = true;
            v.fadeOut = CYCLIST_FADE_OUT_SECONDS;
          }
        }
      }

      // 横向车道偏移平滑过渡（拐弯换道时丝滑平移，不瞬移）
      const targetOffset = getTargetLaneOffset(v.direction, grid[v.tileY][v.tileX].building.type);
      v.laneOffset += (targetOffset - v.laneOffset) * Math.min(1, delta * 8);

      updated.push(v);
    }

    vehiclesRef.current = updated;
  }, [worldStateRef, vehiclesRef, trafficLightTimerRef, trainsRef, isMobile, getNetworkCache]);

  const drawNonMotorizedVehicles = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid, gridSize } = worldStateRef.current;
    const minZoom = isMobile ? NON_MOTORIZED_MIN_ZOOM_MOBILE : NON_MOTORIZED_MIN_ZOOM;
    if (currentZoom < minZoom) return;
    if (!grid || gridSize <= 0 || vehiclesRef.current.length === 0) return;

    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;

    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);

    const viewLeft = -currentOffset.x / currentZoom - TILE_WIDTH;
    const viewTop = -currentOffset.y / currentZoom - TILE_HEIGHT * 2;
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewRight = viewLeft + viewWidth + TILE_WIDTH * 2;
    const viewBottom = viewTop + viewHeight + TILE_HEIGHT * 3;

    const visible: { v: NonMotorizedVehicle; x: number; y: number; angle: number }[] = [];

    for (const v of vehiclesRef.current) {
      const { screenX, screenY } = gridToScreen(v.tileX, v.tileY, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[v.direction];
      const px = centerX + meta.vec.dx * v.progress + meta.normal.nx * v.laneOffset;
      const py = centerY + meta.vec.dy * v.progress + meta.normal.ny * v.laneOffset;

      if (px < viewLeft - 30 || px > viewRight + 30 || py < viewTop - 30 || py > viewBottom + 30) {
        continue;
      }
      visible.push({ v, x: px, y: py, angle: meta.angle });
    }

    // 按屏幕纵向排序，前后遮挡关系更自然
    visible.sort((a, b) => a.y - b.y);

    // 雨/暴雨天：多数骑行者披上雨披（按车辆 id 稳定分配，不逐帧闪烁）
    const weather: Weather = worldStateRef.current.clock?.weather ?? 'clear';
    const rainPoncho = weather === 'rain' || weather === 'storm';
    const ponchoChance = weather === 'storm' ? 0.8 : 0.68;

    for (const item of visible) {
      const poncho = rainPoncho && hash01(item.v.id, 53) < ponchoChance
        ? PONCHO_COLORS[Math.abs(Math.round(item.v.id)) % PONCHO_COLORS.length]
        : null;
      const alpha = Math.min(
        item.v.fadeIn ?? 1,
        item.v.fadeOut !== undefined ? Math.max(0, Math.min(1, item.v.fadeOut / CYCLIST_FADE_OUT_SECONDS)) : 1
      );
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.angle);
      if (alpha < 1) ctx.globalAlpha = alpha;
      drawBikeSprite(ctx, item.v.kind, item.v.id, poncho);
      ctx.restore();
    }

    ctx.restore();
  }, [worldStateRef, vehiclesRef, isMobile]);

  return {
    updateNonMotorizedVehicles,
    drawNonMotorizedVehicles,
  };
}
