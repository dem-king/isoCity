/**
 * Non-Motorized Vehicle System - 自行车与电动车系统
 *
 * 规则总览（与 roadTypes.ts 的三层通行权保持一致）：
 * - 自行车：自行车道（主场）> 鹅卵石路 / 普通道路右侧 / 泥土路；步行街仅自行车慢速骑行；高速与匝道禁行。
 * - 电动车：与自行车相同，但步行街禁止电动车进入。
 * - 在普通机动车道上贴最右侧骑行（laneOffset 避开汽车主车道），双向按行进方向分道不迎面撞车。
 * - 接近机动车信号灯路口看红绿灯；铁路道口让行；同车道防追尾；优先汇入相邻自行车道。
 * - 纯 Canvas 矢量绘制（无需外部贴图），低缩放自动降级 LOD。
 */

import React, { useCallback, useRef } from 'react';
import { Tile } from '@/types/game';
import { isCarRoadType, type NonMotorizedKind } from '@/lib/roadTypes';
import { TILE_WIDTH, TILE_HEIGHT, CarDirection, WorldRenderState } from './types';
import { DIRECTION_META } from './constants';
import {
  gridToScreen,
  isTraversableTileForMode,
  canEnterTileForMode,
  getDirectionOptions,
  getDirectionOptionsForMode,
} from './utils';
import { getTrafficLightState, canProceedThroughIntersection } from './trafficSystem';
import { isRailroadCrossing, shouldStopAtCrossing } from './railSystem';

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
  bikeLaneCells: number[];
  otherSlowCells: number[];
  rideableCells: number[];
  intersections: Set<number>;
}

const NON_MOTORIZED_MIN_ZOOM = 0.45;
const NON_MOTORIZED_MIN_ZOOM_MOBILE = 0.55;
const SIMPLE_LOD_ZOOM = 0.65;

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

const OPPOSITE_DIR: Record<CarDirection, CarDirection> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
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
  if (roadType === 'bike_lane') return sign * 1.0;
  if (roadType === 'pedestrian_path') return sign * 3.6;
  if (roadType === 'cobblestone_road') return sign * 3.1;
  return sign * 8.8;
}

function getRoadSpeedFactor(roadType: string): number {
  if (roadType === 'pedestrian_path') return 0.62; // 步行街慢骑礼让行人
  if (roadType === 'bike_lane') return 1.15;       // 专用绿道骑得更畅快
  if (roadType === 'dirt_road') return 0.85;
  if (roadType === 'cobblestone_road') return 0.92;
  return 0.9;
}

/** 骑行转向决策：桥上只直行，优先汇入相邻自行车道，避免原地掉头 */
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

  // 当前不在自行车道上时，65% 概率主动拐进相邻自行车道
  if (curType !== 'bike_lane' && pool.length > 1) {
    const offsets: Record<CarDirection, { dx: number; dy: number }> = {
      north: { dx: -1, dy: 0 },
      south: { dx: 1, dy: 0 },
      east: { dx: 0, dy: -1 },
      west: { dx: 0, dy: 1 },
    };
    const bikeDirs = pool.filter(dir => {
      const off = offsets[dir];
      const nx = v.tileX + off.dx;
      const ny = v.tileY + off.dy;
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

// ============================================================================
// Canvas Vector Drawing
// ============================================================================

function drawSimpleNonMotorized(ctx: CanvasRenderingContext2D, v: NonMotorizedVehicle): void {
  ctx.fillStyle = v.kind === 'bicycle' ? v.color : '#334155';
  ctx.beginPath();
  ctx.ellipse(0, 0, 4.2, 2.0, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = v.shirtColor;
  ctx.beginPath();
  ctx.arc(-0.2, 0, 2.0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBicycle(ctx: CanvasRenderingContext2D, v: NonMotorizedVehicle, simpleLod: boolean): void {
  if (simpleLod) {
    drawSimpleNonMotorized(ctx, v);
    return;
  }

  // 前后车轮（空心圆环，俯视微缩比例下辨识度极高）
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.arc(-3.4, 0, 1.65, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(3.4, 0, 1.65, 0, Math.PI * 2);
  ctx.stroke();

  // 彩色车架连杆
  ctx.strokeStyle = v.color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.3, 0);
  ctx.lineTo(3.2, 0);
  ctx.stroke();

  // 车把横杠（自行车标志性特征）
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(2.4, -2.2, 0.85, 4.4);

  // 骑行者身体（上衣色椭圆）
  ctx.fillStyle = v.shirtColor;
  ctx.beginPath();
  ctx.ellipse(-0.4, 0, 1.85, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 头部：戴头盔显示亮色头盔，否则显示发色头顶
  ctx.fillStyle = v.helmetColor ?? '#4a3728';
  ctx.beginPath();
  ctx.arc(0.25, 0, 1.32, 0, Math.PI * 2);
  ctx.fill();
}

function drawEBike(ctx: CanvasRenderingContext2D, v: NonMotorizedVehicle, simpleLod: boolean): void {
  if (simpleLod) {
    drawSimpleNonMotorized(ctx, v);
    return;
  }

  // 踏板车身主体（圆润外壳）
  ctx.fillStyle = v.color;
  ctx.beginPath();
  ctx.roundRect(-4.6, -2.1, 9.2, 4.2, 1.6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // 车头踏板浅色区与黑色车把柱
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.beginPath();
  ctx.roundRect(1.3, -1.55, 2.2, 3.1, 0.5);
  ctx.fill();

  ctx.fillStyle = '#1f2937';
  ctx.fillRect(3.5, -1.9, 1.0, 3.8);

  // 后座外卖箱 / 储物箱（黄蓝配色生活气息）
  if (v.hasBox) {
    ctx.fillStyle = v.boxColor;
    ctx.beginPath();
    ctx.roundRect(-6.9, -2.05, 3.2, 4.1, 0.55);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 0.45;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fillRect(-5.85, -1.2, 0.65, 2.4);
  }

  // 骑手身体
  ctx.fillStyle = v.shirtColor;
  ctx.beginPath();
  ctx.ellipse(-0.6, 0, 1.9, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 亮色头盔圆头
  ctx.fillStyle = v.helmetColor ?? '#ffffff';
  ctx.beginPath();
  ctx.arc(0.35, 0, 1.55, 0, Math.PI * 2);
  ctx.fill();
}

// ============================================================================
// Hook
// ============================================================================

export function useNonMotorizedSystem(refs: NonMotorizedSystemRefs, systemState: NonMotorizedSystemState) {
  const { vehiclesRef, idRef, spawnTimerRef, trafficLightTimerRef, trainsRef } = refs;
  const { worldStateRef, gridVersionRef, state, isMobile } = systemState;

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
      bikeLaneCells: [],
      otherSlowCells: [],
      rideableCells: [],
      intersections: new Set<number>(),
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const type = grid[y][x].building.type;
        const key = y * size + x;

        if (type === 'bike_lane') {
          next.bikeLaneCells.push(key);
          next.rideableCells.push(key);
        } else {
          const canBike = isTraversableTileForMode(grid, size, x, y, 'bicycle');
          if (canBike) {
            next.rideableCells.push(key);
            if (type === 'pedestrian_path' || type === 'cobblestone_road') {
              next.otherSlowCells.push(key);
            }
          }
        }

        // 机动车信号灯路口：与汽车完全同口径（机动车道格且机动车可行方向 >= 3）
        if (isCarRoadType(type) && getDirectionOptions(grid, size, x, y).length >= 3) {
          next.intersections.add(key);
        }
      }
    }

    networkCacheRef.current = next;
    return next;
  }, [gridVersionRef]);

  const spawnOne = useCallback((): boolean => {
    const { grid, gridSize } = worldStateRef.current;
    if (!grid || gridSize <= 0) return false;

    const cache = getNetworkCache(grid, gridSize);
    const kind: NonMotorizedKind = Math.random() < 0.62 ? 'bicycle' : 'ebike';

    // 选择优先出生池：60% 优先自行车道，25% 优先其他慢行道（鹅卵石/步行街），15% 普通路随机
    const r = Math.random();
    let pools: number[][];
    if (r < 0.6) {
      pools = [cache.bikeLaneCells, cache.otherSlowCells, cache.rideableCells];
    } else if (r < 0.85) {
      pools = [cache.otherSlowCells, cache.bikeLaneCells, cache.rideableCells];
    } else {
      pools = [cache.rideableCells];
    }

    // 简单同格计数避免过度堆叠
    const counts = new Map<number, number>();
    for (const v of vehiclesRef.current) {
      const key = v.tileY * gridSize + v.tileX;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    for (const pool of pools) {
      if (pool.length === 0) continue;
      for (let attempt = 0; attempt < 12; attempt++) {
        const key = pool[Math.floor(Math.random() * pool.length)];
        const tileX = key % gridSize;
        const tileY = Math.floor(key / gridSize);
        if (!isTraversableTileForMode(grid, gridSize, tileX, tileY, kind)) continue;
        if ((counts.get(key) ?? 0) >= 3) continue;

        const options = getDirectionOptionsForMode(grid, gridSize, tileX, tileY, kind);
        if (options.length === 0) continue;

        const direction = pickRandom(options);
        const roadType = grid[tileY][tileX].building.type;
        const baseSpeed = kind === 'bicycle'
          ? 0.34 + Math.random() * 0.14
          : 0.5 + Math.random() * 0.18;
        const laneOffset = getTargetLaneOffset(direction, roadType);

        const helmetColor = kind === 'ebike'
          ? pickRandom(HELMET_COLORS)
          : (Math.random() < 0.3 ? pickRandom(HELMET_COLORS) : null);

        vehiclesRef.current.push({
          id: idRef.current++,
          kind,
          tileX,
          tileY,
          direction,
          progress: Math.random() * 0.85,
          speed: baseSpeed,
          age: 0,
          maxAge: isMobile ? 30 + Math.random() * 20 : 55 + Math.random() * 40,
          color: kind === 'bicycle' ? pickRandom(BIKE_FRAME_COLORS) : pickRandom(EBIKE_BODY_COLORS),
          shirtColor: pickRandom(RIDER_SHIRT_COLORS),
          helmetColor,
          hasBox: kind === 'ebike' && Math.random() < 0.32,
          boxColor: pickRandom(DELIVERY_BOX_COLORS),
          laneOffset,
        });
        return true;
      }
    }
    return false;
  }, [worldStateRef, vehiclesRef, idRef, isMobile, getNetworkCache]);

  const updateNonMotorizedVehicles = useCallback((delta: number) => {
    const { grid, gridSize, speed: currentSpeed, zoom: currentZoom } = worldStateRef.current;
    const minZoom = isMobile ? NON_MOTORIZED_MIN_ZOOM_MOBILE : NON_MOTORIZED_MIN_ZOOM;
    // 缩得太小时跳过更新但保留实例，放大后立即恢复，无需重新刷车
    if (currentZoom < minZoom) return;
    if (!grid || gridSize <= 0) return;

    const speedMultiplier = currentSpeed === 0 ? 0 : currentSpeed === 1 ? 1 : currentSpeed === 2 ? 2.5 : 4;
    const cache = getNetworkCache(grid, gridSize);

    // 生成与补员
    if (speedMultiplier > 0) {
      const popFactor = Math.max(0.35, Math.min(1.5, state.stats.population / 900));
      const raw = cache.bikeLaneCells.length * 1.5
        + cache.otherSlowCells.length * 0.55
        + cache.rideableCells.length * 0.06;
      const targetCount = isMobile
        ? Math.min(70, Math.round(raw * popFactor * 0.32))
        : Math.min(280, Math.round(raw * popFactor));

      spawnTimerRef.current -= delta;
      if (vehiclesRef.current.length < targetCount && spawnTimerRef.current <= 0) {
        const deficit = targetCount - vehiclesRef.current.length;
        const toSpawn = Math.min(deficit, isMobile ? 2 : deficit > 40 ? 5 : 3);
        let spawned = 0;
        for (let i = 0; i < toSpawn; i++) {
          if (spawnOne()) spawned++;
        }
        spawnTimerRef.current = spawned > 0 ? (isMobile ? 0.45 : 0.18) : 0.4;
      }
    }

    if (vehiclesRef.current.length === 0) return;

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
      if (speedMultiplier > 0) v.age += delta * speedMultiplier;
      if (v.age > v.maxAge) continue;

      // 脚下地块已不再允许该种非机动车（例如玩家改铺或拆除）：尝试附近重定位，失败则回收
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
                relocated = true;
              }
            }
          }
        }
        if (!relocated) continue;
      }

      if (speedMultiplier > 0) {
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
          const effSpeed = v.speed * getRoadSpeedFactor(curType);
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

          const newType = grid[v.tileY][v.tileX].building.type;
          const nextDir = pickNextDirectionForCyclist(grid, gridSize, v, newType);
          if (nextDir) {
            v.direction = nextDir;
          }
        }
      }

      // 横向车道偏移平滑过渡（拐弯换道时丝滑平移，不瞬移）
      const targetOffset = getTargetLaneOffset(v.direction, grid[v.tileY][v.tileX].building.type);
      v.laneOffset += (targetOffset - v.laneOffset) * Math.min(1, delta * 8);

      updated.push(v);
    }

    vehiclesRef.current = updated;
  }, [worldStateRef, vehiclesRef, spawnTimerRef, trafficLightTimerRef, trainsRef, state.stats.population, isMobile, getNetworkCache, spawnOne]);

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

    const simpleLod = currentZoom < SIMPLE_LOD_ZOOM;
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

    for (const item of visible) {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.angle);
      if (item.v.kind === 'bicycle') {
        drawBicycle(ctx, item.v, simpleLod);
      } else {
        drawEBike(ctx, item.v, simpleLod);
      }
      ctx.restore();
    }

    ctx.restore();
  }, [worldStateRef, vehiclesRef, isMobile]);

  return {
    updateNonMotorizedVehicles,
    drawNonMotorizedVehicles,
  };
}
