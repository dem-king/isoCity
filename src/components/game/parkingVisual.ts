/**
 * 停车场可视化运行时（"真的开车去停车"）
 *
 * 模拟层（realism/parking.ts）给出每个停车场的占用率；这里把占用率变成可见的
 * 环境车辆行为：
 *   1. 占用率上升 → 在附近路网生成一辆驶向停车场的车，沿 BFS 路径开到入口，
 *      再驶入具体车位并"停好"；
 *   2. 占用率下降 → 已停车辆从车位驶出、回到路面并重新汇入车流；
 *   3. 已停车辆与驶入/驶出车位的过渡车统一画在建筑层之上的 air 画布（由 drawParkingVehicles 绘制）：
 *      同用水位/车位姿态与精灵种子，交接时无空帧、无换形；停车场自身不遮挡自己的车，
 *      位于停车场前方的其它建筑通过遮挡表正常遮挡。
 *
 * 该模块是单例运行时存储：vehicleSystems 负责同步与推进，CanvasIsometricGrid
 * 负责在绘制停车场建筑时调用 drawParkedCarsOnLot()。
 */

import { BuildingType, Tile } from '@/types/game';
import type { ParkingState } from '@/games/isocity/types/realism';
import { getParkingSpec, isParkingBuildingType, type ParkingSpec, type ParkingSlotSpec } from '@/games/isocity/types/parking';
import { TILE_WIDTH, TILE_HEIGHT, Car, CarDirection } from './types';
import {
  findPathOnRoads,
  getDirectionOptions,
  getDirectionToTile,
  gridToScreen,
  isRoadTile,
} from './utils';
import {
  getViewRotation,
  rotateDirection,
  worldToView,
  worldToViewOrigin,
  type ViewRotation,
} from './viewRotation';
import { CAR_COLORS, DIRECTION_META } from './constants';
import { LANDMARK_BY_TYPE } from '@/games/isocity/types/landmarks';
import { drawCarSprite } from './sprites/vehicleSprites';
import { eraseForegroundOccluders, type BuildingOccluder } from './buildingOcclusion';

/** 车辆从入口驶入车位（或从车位驶出到路面）的动画时长（秒，速度 1 档） */
const PARK_ANIM_SECONDS = 0.9;
/** 驶出动画终点接续普通车辆时的格内进度（与 advanceParkingCar 交接值一致） */
const EXIT_JOIN_PROGRESS = 0.15;

/** 路面行驶时的车道偏移量（与车辆系统保持同一约定） */
function exitLaneOffset(direction: CarDirection): number {
  return (direction === 'north' || direction === 'east' ? 1 : -1) * (4 + Math.random() * 2);
}

const BASE_ANGLES: Record<CarDirection, number> = {
  north: Math.atan2(-TILE_HEIGHT / 2, -TILE_WIDTH / 2),
  east: Math.atan2(-TILE_HEIGHT / 2, TILE_WIDTH / 2),
  south: Math.atan2(TILE_HEIGHT / 2, TILE_WIDTH / 2),
  west: Math.atan2(TILE_HEIGHT / 2, -TILE_WIDTH / 2),
};

const SLOT_DIR_TO_CARDINAL: Record<'n' | 's' | 'e' | 'w', CarDirection> = {
  n: 'north',
  s: 'south',
  e: 'east',
  w: 'west',
};

function directionAngle(dir: 'n' | 's' | 'e' | 'w', rotation: ViewRotation): number {
  return BASE_ANGLES[rotateDirection(SLOT_DIR_TO_CARDINAL[dir], rotation)];
}

interface SlotRuntime {
  state: 'empty' | 'reserved' | 'occupied';
  color?: string;
  /** 停放车辆的精灵样式种子（与驶入动画最后一帧一致，杜绝交接闪变） */
  seed?: number;
}

interface LotVisual {
  key: string;
  x: number;
  y: number;
  type: BuildingType;
  size: number;
  spec: ParkingSpec;
  connected: boolean;
  operational: boolean;
  /** 模拟占用率 0..1 */
  ratio: number;
  slots: SlotRuntime[];
  spawnTimer: number;
  leaveTimer: number;
}

const lots = new Map<string, LotVisual>();
let syncedGridVersion = -1;
let syncedParkingRef: ParkingState | null | undefined = undefined;

/** 重开/读档时清空全部停车场运行时 */
export function resetParkingVisuals(): void {
  lots.clear();
  syncedGridVersion = -1;
  syncedParkingRef = undefined;
}

// 停放车辆直接由渲染层每帧从运行时车位状态读取（不再通知建筑画布重绘），
// 因此车位占用变化的当帧就能无缝接上过渡动画的最后一帧。

/**
 * 同步停车场列表与模拟占用率。
 *  - 网格版本变化时重扫停车场格子（新建/拆除/移动），保留仍在的停车场已停车辆；
 *  - 模拟停车状态引用变化时刷新各场占用率与运营状态。
 */
export function syncParkingVisuals(
  grid: Tile[][],
  gridSize: number,
  gridVersion: number,
  parking: ParkingState | null | undefined
): void {
  const parkingState = parking ?? null;
  if (gridVersion !== syncedGridVersion) {
    syncedGridVersion = gridVersion;
    const seen = new Set<string>();
    if (grid && gridSize > 0) {
      for (let y = 0; y < gridSize; y++) {
        const row = grid[y];
        if (!row) continue;
        for (let x = 0; x < gridSize; x++) {
          const tile = row[x];
          const type = tile?.building?.type;
          if (!type || !isParkingBuildingType(type)) continue;
          const spec = getParkingSpec(type);
          if (!spec) continue;
          const key = `${x},${y}`;
          seen.add(key);
          const existing = lots.get(key);
          if (existing && existing.type === type) {
            existing.spec = spec;
            continue;
          }
          const slots: SlotRuntime[] = spec.slots.map(() => ({ state: 'empty' }));
          lots.set(key, {
            key,
            x,
            y,
            type,
            size: LANDMARK_BY_TYPE[type]?.size ?? 1,
            spec,
            connected: true,
            operational: true,
            ratio: 0,
            slots,
            spawnTimer: Math.random() * 0.6,
            leaveTimer: Math.random() * 0.6,
          });
        }
      }
    }
    for (const key of [...lots.keys()]) {
      if (!seen.has(key)) lots.delete(key);
    }
  }

  if (parkingState !== syncedParkingRef) {
    syncedParkingRef = parkingState;
    const stateByKey = new Map<string, { utilization: number; operational: boolean; connected: boolean }>();
    if (parkingState?.lots) {
      for (const lot of parkingState.lots) {
        stateByKey.set(lot.key, {
          utilization: lot.utilization,
          operational: lot.operational,
          connected: lot.connected,
        });
      }
    }
    for (const [key, lot] of lots) {
      const st = stateByKey.get(key);
      if (st) {
        lot.ratio = Math.max(0, Math.min(1, st.utilization));
        lot.operational = st.operational;
        lot.connected = st.connected;
      } else {
        // 新建停车场还没跑过停车层：先保持空场，等待下一次 tick 给出占用率
        lot.ratio = 0;
      }
    }
  }
}

/** 释放所有"正在驶入"车辆的预留车位（清空车辆列表时调用，避免车位被永久占用） */
export function releaseParkingReservations(): void {
  for (const lot of lots.values()) {
    for (const slot of lot.slots) {
      if (slot.state === 'reserved') slot.state = 'empty';
    }
  }
}

/** 当前位于该车位、等待驶离的车辆数（不用额外结构：预留位即正在驶入） */
function countOccupied(lot: LotVisual): number {
  let n = 0;
  for (const slot of lot.slots) if (slot.state === 'occupied') n++;
  return n;
}
function countReserved(lot: LotVisual): number {
  let n = 0;
  for (const slot of lot.slots) if (slot.state === 'reserved') n++;
  return n;
}

/** 在停车场周边挑一个合适的路网起点并规划到停车场的路径 */
/** 车辆到达/驶入时从哪个「有来源的地方」出发：地图边缘（外来车）或附近建筑门口路缘（居民/访客车） */
function planArrivalPath(
  grid: Tile[][],
  gridSize: number,
  lot: LotVisual
): { path: Array<{ x: number; y: number }>; accessX: number; accessY: number } | null {
  if (!grid || gridSize <= 0) return null;
  const cx = lot.x;
  const cy = lot.y;

  const tryStart = (sx: number, sy: number) => {
    if (sx < 0 || sy < 0 || sx >= gridSize || sy >= gridSize) return null;
    if (!isRoadTile(grid, gridSize, sx, sy)) return null;
    // 至少隔一格开进来，避免车辆出现在停车场入口原地
    if (Math.abs(sx - cx) + Math.abs(sy - cy) < 2) return null;
    const path = findPathOnRoads(grid, gridSize, sx, sy, cx, cy);
    if (!path || path.length < 2) return null;
    const access = path[path.length - 1];
    return { path, accessX: access.x, accessY: access.y };
  };

  // 1) 一半概率是外来车：从地图边缘道路一路开进停车场（不凭空出现在城中）
  if (Math.random() < 0.5) {
    const boundary: { x: number; y: number }[] = [];
    const seen = new Set<number>();
    const push = (x: number, y: number) => {
      const key = y * gridSize + x;
      if (seen.has(key) || !isRoadTile(grid, gridSize, x, y)) return;
      seen.add(key);
      boundary.push({ x, y });
    };
    for (let i = 0; i < gridSize; i++) {
      push(i, 0);
      push(i, gridSize - 1);
      push(0, i);
      push(gridSize - 1, i);
    }
    for (let attempt = 0; attempt < 6 && boundary.length > 0; attempt++) {
      const start = boundary[Math.floor(Math.random() * boundary.length)];
      const planned = tryStart(start.x, start.y);
      if (planned && planned.path.length <= 75) return planned;
    }
  }

  // 2) 附近建筑门口路缘：居民/访客从楼下或单位门口开车过来（起点紧邻建筑，不是空地）
  for (let attempt = 0; attempt < 14; attempt++) {
    const radius = 3 + Math.floor(Math.random() * 9);
    const sx = Math.round(cx + (Math.random() * 2 - 1) * radius);
    const sy = Math.round(cy + (Math.random() * 2 - 1) * radius);
    if (sx < 0 || sy < 0 || sx >= gridSize || sy >= gridSize) continue;
    if (sx === cx && sy === cy) continue;
    let nearBuilding = false;
    for (let dy = -1; dy <= 1 && !nearBuilding; dy++) {
      for (let dx = -1; dx <= 1 && !nearBuilding; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = sx + dx;
        const ny = sy + dy;
        if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
        const type = grid[ny][nx]?.building?.type;
        if (!type) continue;
        if (type === 'grass' || type === 'empty' || type === 'water' || type === 'tree') continue;
        if (isRoadTile(grid, gridSize, nx, ny, true)) continue;
        nearBuilding = true;
      }
    }
    if (!nearBuilding) continue;
    const planned = tryStart(sx, sy);
    if (planned) return planned;
  }

  // 3) 兜底（小城镇只有停车场和一条路）：从附近道路驶入，车辆会短暂淡入
  for (let attempt = 0; attempt < 10; attempt++) {
    const radius = 3 + Math.floor(Math.random() * 8);
    const sx = Math.round(cx + (Math.random() * 2 - 1) * radius);
    const sy = Math.round(cy + (Math.random() * 2 - 1) * radius);
    const planned = tryStart(sx, sy);
    if (planned) return planned;
  }
  return null;
}

/**
 * 推进停车场可视化：按占用率生成驶入车辆、让多余车辆驶离。
 * 需要在环境车辆更新循环之后调用（会向 carsRef 追加车辆）。
 */
export function updateParkingDynamics(
  delta: number,
  speedMultiplier: number,
  carsRef: { current: Car[] },
  grid: Tile[][],
  gridSize: number,
  nextCarId: () => number
): void {
  if (speedMultiplier <= 0 || lots.size === 0) return;
  if (!grid || gridSize <= 0) return;
  const dt = delta * speedMultiplier;

  for (const lot of lots.values()) {
    const slotCount = lot.slots.length;
    if (slotCount === 0) continue;
    const desired = Math.round(lot.ratio * slotCount);
    const occupied = countOccupied(lot);
    const reserved = countReserved(lot);

    // ---- 驶离：模拟占用率下降，多余车辆从车位驶出 ----
    if (occupied > desired) {
      lot.leaveTimer -= dt;
      if (lot.leaveTimer <= 0) {
        const occupiedIdx: number[] = [];
        for (let i = 0; i < slotCount; i++) if (lot.slots[i].state === 'occupied') occupiedIdx.push(i);
        if (occupiedIdx.length > 0) {
          const slotIdx = occupiedIdx[Math.floor(Math.random() * occupiedIdx.length)];
          const slot = lot.slots[slotIdx];
          const color = slot.color ?? CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
          // 找一个相邻可通行的车位入口格（优先车位所在格周边道路，退而求其次用停车场附近道路）
          const access = findAccessTileForExit(grid, gridSize, lot);
          const exitOptions = access ? getDirectionOptions(grid, gridSize, access.x, access.y) : [];
          if (access && exitOptions.length > 0) {
            // 驶出去向与车道偏移在出发时定好：驶出动画终点直接接上路面行驶姿态，交接不跳变
            const dir = exitOptions[Math.floor(Math.random() * exitOptions.length)];
            const seed = slot.seed ?? slotIdx * 7 + lot.x + lot.y;
            carsRef.current.push({
              id: nextCarId(),
              tileX: access.x,
              tileY: access.y,
              direction: dir,
              progress: 0,
              speed: 0.4,
              age: 0,
              maxAge: 30,
              color,
              laneOffset: exitLaneOffset(dir),
              parking: {
                lotKey: lot.key,
                slot: slotIdx,
                phase: 'exiting',
                progress: 0,
                accessX: access.x,
                accessY: access.y,
                seed,
              },
            });
            slot.state = 'empty';
            slot.color = undefined;
            slot.seed = undefined;
          }
          // 没有可汇入的道路就不发车，车位保持占用，稍后再试
        }
        lot.leaveTimer = 0.8 + Math.random() * 0.6;
      }
    } else {
      lot.leaveTimer = Math.min(lot.leaveTimer, 0.2);
    }

    // ---- 驶入：模拟占用率上升，派一辆车开进来停到空位 ----
    if (desired > occupied + reserved) {
      lot.spawnTimer -= dt;
      if (lot.spawnTimer <= 0) {
        const emptyIdx: number[] = [];
        for (let i = 0; i < slotCount; i++) if (lot.slots[i].state === 'empty') emptyIdx.push(i);
        let spawned = false;
        if (emptyIdx.length > 0 && lot.operational !== false) {
          const slotIdx = emptyIdx[Math.floor(Math.random() * emptyIdx.length)];
          const planned = planArrivalPath(grid, gridSize, lot);
          if (planned) {
            const { path, accessX, accessY } = planned;
            const start = path[0];
            // 从地图边缘驶入的车一路开进来不需要淡入；从建筑门口路缘/兜底道路出现的车短暂淡入
            const startsAtBoundary =
              start.x === 0 || start.y === 0 || start.x === gridSize - 1 || start.y === gridSize - 1;
            const fadeInArrival = !startsAtBoundary;
            let direction: CarDirection = 'south';
            if (path.length > 1) {
              const d = getDirectionToTile(start.x, start.y, path[1].x, path[1].y);
              if (d) direction = d;
            } else {
              const options = getDirectionOptions(grid, gridSize, start.x, start.y);
              if (options.length > 0) direction = options[Math.floor(Math.random() * options.length)];
            }
            const color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
            const laneSign = direction === 'north' || direction === 'east' ? 1 : -1;
            carsRef.current.push({
              id: nextCarId(),
              tileX: start.x,
              tileY: start.y,
              direction,
              progress: 0,
              speed: 0.6 + Math.random() * 0.12,
              age: 0,
              maxAge: 90,
              color,
              laneOffset: laneSign * 3,
              parking: {
                lotKey: lot.key,
                slot: slotIdx,
                phase: path.length > 1 ? 'toLot' : 'parking',
                path,
                pathIndex: 0,
                progress: 0,
                accessX,
                accessY,
              },
              // 从建筑门口路缘/边缘驶入的车短暂淡入；已在路上的车辆不受影响
              fadeIn: fadeInArrival ? 0 : undefined,
            });
            lot.slots[slotIdx].state = 'reserved';
            spawned = true;
          }
        }
        lot.spawnTimer = spawned ? 0.55 + Math.random() * 0.7 : 2.2;
      }
    } else {
      lot.spawnTimer = Math.min(lot.spawnTimer, 0.25);
    }
  }
}

/** 为驶离车辆找一个可汇入的路面格（停车场 8 邻域优先，其次 3 格内最近道路） */
function findAccessTileForExit(grid: Tile[][], gridSize: number, lot: LotVisual): { x: number; y: number } | null {
  const s = Math.max(1, lot.size);
  for (let r = 1; r <= 3; r++) {
    let found: { x: number; y: number } | null = null;
    for (let dy = -r; dy <= s - 1 + r; dy++) {
      for (let dx = -r; dx <= s - 1 + r; dx++) {
        const onEdge = dy === -r || dy === s - 1 + r || dx === -r || dx === s - 1 + r;
        if (!onEdge) continue;
        const nx = lot.x + dx;
        const ny = lot.y + dy;
        if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
        if (!isRoadTile(grid, gridSize, nx, ny)) continue;
        if (!found || Math.random() < 0.4) found = { x: nx, y: ny };
      }
    }
    if (found) return found;
  }
  return null;
}

/**
 * 推进一辆带 parking 状态的车：
 *  - toLot：沿路径驶向停车场入口；
 *  - parking：从入口驶入车位，完成后变成已停车辆（从车辆列表移除）；
 *  - exiting：从车位驶出到路面，完成后恢复为普通环境车辆。
 * 返回 false 表示该车应从车辆列表移除。
 */
export function advanceParkingCar(car: Car, dt: number, grid: Tile[][], gridSize: number): boolean {
  const p = car.parking;
  if (!p) return true;
  const lot = lots.get(p.lotKey);
  if (!lot) return false;
  // 停车场被拆除/停止运营时，正在驶入的车直接消失并释放预留位
  if (!lot.operational && p.phase !== 'exiting') {
    const reserved = lot.slots[p.slot];
    if (reserved && reserved.state === 'reserved') reserved.state = 'empty';
    return false;
  }

  if (p.phase === 'toLot') {
    // 从建筑门口淡入的车辆：0.4 秒内变为不透明，避免凭空出现
    if (car.fadeIn !== undefined && car.fadeIn < 1) {
      car.fadeIn = Math.min(1, car.fadeIn + dt * 2.5);
    }
    const path = p.path;
    if (!path || path.length === 0) {
      p.phase = 'parking';
      p.progress = 0;
      return true;
    }
    if (path.length === 1) {
      car.tileX = path[0].x;
      car.tileY = path[0].y;
      car.progress = 0;
      p.phase = 'parking';
      p.progress = 0;
      return true;
    }
    car.progress += car.speed * dt;
    let guard = 0;
    while (car.progress >= 1 && guard++ < 8) {
      const idx = p.pathIndex ?? 0;
      const nextIdx = idx + 1;
      if (nextIdx >= path.length) {
        car.progress = 0;
        p.phase = 'parking';
        p.progress = 0;
        return true;
      }
      car.tileX = path[nextIdx].x;
      car.tileY = path[nextIdx].y;
      p.pathIndex = nextIdx;
      car.progress -= 1;
      if (nextIdx >= path.length - 1) {
        // 抵达入口格，开始驶入车位
        car.progress = 0;
        p.phase = 'parking';
        p.progress = 0;
        return true;
      }
      const dir = getDirectionToTile(car.tileX, car.tileY, path[nextIdx + 1].x, path[nextIdx + 1].y);
      if (dir) car.direction = dir;
    }
    return true;
  }

  // 驶入车位 / 驶出车位 动画进度
  const step = dt / PARK_ANIM_SECONDS;
  p.progress = Math.min(1, (p.progress ?? 0) + Math.max(0, step));

  if (p.phase === 'parking') {
    if (p.progress >= 1) {
      const slot = lot.slots[p.slot];
      if (slot && slot.state === 'reserved') {
        slot.state = 'occupied';
        slot.color = car.color;
        // 记住这辆车的精灵种子：下一帧停放车辆沿用同一姿态与外观，交接不闪动
        slot.seed = p.seed ?? car.id;
      }
      return false;
    }
    return true;
  }

  // exiting：到达路面后恢复为普通车辆。方向与车道偏移在出发时已定好（见 updateParkingDynamics），
  // 驶出动画终点就是按它算的行驶姿态，这里原样交接，避免终点瞬间换向/移位。
  if (p.progress >= 1) {
    const ax = p.accessX ?? car.tileX;
    const ay = p.accessY ?? car.tileY;
    car.parking = undefined;
    car.tileX = ax;
    car.tileY = ay;
    car.progress = EXIT_JOIN_PROGRESS;
    car.speed = 0.35 + Math.random() * 0.25;
    car.age = 0;
    car.maxAge = 22 + Math.random() * 16;
    return true;
  }
  return true;
}

// ---------------------------------------------------------------------------
// 屏幕坐标与绘制
// ---------------------------------------------------------------------------

function viewPointToScreen(vx: number, vy: number): { x: number; y: number } {
  return { x: (vx - vy) * (TILE_WIDTH / 2), y: (vx + vy) * (TILE_HEIGHT / 2) };
}

/** 车位中心在屏幕上的绝对坐标（与 gridToScreen 同一坐标系，不含平移与缩放） */
export function parkingSlotAbsScreen(
  lotX: number,
  lotY: number,
  slot: ParkingSlotSpec,
  gridSize: number,
  rotation: ViewRotation = getViewRotation()
): { x: number; y: number } {
  // 世界连续坐标 (lotX + u, lotY + v) 映射到视图后转为屏幕坐标
  const view = worldToView(lotX + slot.u - 0.5, lotY + slot.v - 0.5, gridSize, rotation);
  const scr = viewPointToScreen(view.x, view.y);
  return { x: scr.x + TILE_WIDTH / 2, y: scr.y + TILE_HEIGHT / 2 - (slot.z ?? 0) };
}

export interface ParkingPose {
  x: number;
  y: number;
  angle: number;
}

/** 车在路面上行驶时的姿态（与 drawCars 里普通车辆的画法完全一致） */
function drivePose(car: Car, progress: number): ParkingPose {
  const { screenX, screenY } = gridToScreen(car.tileX, car.tileY, 0, 0);
  const centerX = screenX + TILE_WIDTH / 2;
  const centerY = screenY + TILE_HEIGHT / 2;
  const meta = DIRECTION_META[car.direction];
  return {
    x: centerX + meta.vec.dx * progress + meta.normal.nx * car.laneOffset,
    y: centerY + meta.vec.dy * progress + meta.normal.ny * car.laneOffset,
    angle: meta.angle,
  };
}

/** 角度插值走最短弧，避免转向时绕远路 */
function lerpAngle(from: number, to: number, t: number): number {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return from + delta * t;
}

/**
 * 计算驶入/驶出车位的过渡车当前姿态（绝对视口坐标）；非过渡阶段返回 null。
 *  - 驶入：从「抵达入口格时的行驶姿态（含车道偏移与车头朝向）」平滑过渡到车位姿态；
 *  - 驶离：从车位姿态平滑过渡到「驶出后普通车辆的行驶姿态」。
 * 两端与路面车辆/停放车辆完全对齐，交接帧不跳位、不转头。
 */
export function resolveParkingTransitionPose(
  car: Car,
  gridSize: number
): { lot: LotVisual; pose: ParkingPose; seed: number } | null {
  const p = car.parking;
  if (!p || (p.phase !== 'parking' && p.phase !== 'exiting')) return null;
  const lot = lots.get(p.lotKey);
  if (!lot) return null;
  const slot = lot.spec.slots[p.slot];
  if (!slot) return null;
  const rotation = getViewRotation();
  const slotPos = parkingSlotAbsScreen(lot.x, lot.y, slot, gridSize, rotation);
  const slotPose: ParkingPose = { x: slotPos.x, y: slotPos.y, angle: directionAngle(slot.dir, rotation) };
  const raw = Math.max(0, Math.min(1, p.progress ?? 0));
  const t = raw * raw * (3 - 2 * raw); // smoothstep
  const seed = p.seed ?? car.id;

  if (p.phase === 'parking') {
    const from = drivePose(car, 0);
    return {
      lot,
      seed,
      pose: {
        x: from.x + (slotPose.x - from.x) * t,
        y: from.y + (slotPose.y - from.y) * t,
        angle: lerpAngle(from.angle, slotPose.angle, t),
      },
    };
  }

  const to = drivePose(car, EXIT_JOIN_PROGRESS);
  return {
    lot,
    seed,
    pose: {
      x: slotPose.x + (to.x - slotPose.x) * t,
      y: slotPose.y + (to.y - slotPose.y) * t,
      angle: lerpAngle(slotPose.angle, to.angle, t),
    },
  };
}

export interface ParkingDrawOptions {
  /** 建筑遮挡表：位于停车场前方的其它建筑会把车辆擦掉，还原正常遮挡 */
  occluders?: BuildingOccluder[];
  /** 建筑画布是否开启图像平滑（擦除时保持一致，避免边缘残影） */
  occlusionSmoothing?: boolean;
  /** 视口裁剪范围（视口像素，与 drawPedestrians 的 viewBounds 同坐标系） */
  viewBounds?: { viewLeft: number; viewTop: number; viewRight: number; viewBottom: number };
}

interface ParkingVehicleItem {
  pose: ParkingPose;
  color: string;
  seed: number;
  /** 淡入透明度（门口驶入的车辆 < 1） */
  alpha: number;
  /** 车辆所在停车场的视口原点格：遮挡擦除时跳过它自己（停车场是车所在的地面） */
  hostTile: { x: number; y: number };
}

/**
 * 在建筑层之上的画布（air canvas）绘制停车场的全部车辆：已停车辆 + 驶入/驶出车位的过渡车。
 *
 * 统一在同一处、同一帧数据源里绘制，是为了让「过渡动画 → 已停放」的交接零空帧：
 * 过渡车最后一帧与已停车辆使用同一车位姿态、同一精灵种子；车位占用状态当帧生效，
 * 下一帧立即由已停车辆接管，不需要等建筑画布重绘。
 */
export function drawParkingVehicles(
  ctx: CanvasRenderingContext2D,
  cars: Car[],
  gridSize: number,
  options?: ParkingDrawOptions
): void {
  const occluders = options?.occluders;
  const smoothing = options?.occlusionSmoothing ?? false;
  const bounds = options?.viewBounds;
  const rotation = getViewRotation();
  const items: ParkingVehicleItem[] = [];

  const push = (pose: ParkingPose, color: string, seed: number, lot: LotVisual, alpha = 1) => {
    if (
      bounds &&
      (pose.x < bounds.viewLeft - 30 || pose.x > bounds.viewRight + 30 ||
        pose.y < bounds.viewTop - 40 || pose.y > bounds.viewBottom + 40)
    ) {
      return;
    }
    items.push({
      pose,
      color,
      seed,
      alpha,
      hostTile: worldToViewOrigin(lot.x, lot.y, lot.size, lot.size, gridSize, rotation),
    });
  };

  // 已停车辆：姿态与种子和驶入动画最后一帧完全一致
  for (const lot of lots.values()) {
    for (let i = 0; i < lot.slots.length; i++) {
      const runtime = lot.slots[i];
      if (runtime.state !== 'occupied' || !runtime.color) continue;
      const slot = lot.spec.slots[i];
      if (!slot || slot.hidden) continue;
      const abs = parkingSlotAbsScreen(lot.x, lot.y, slot, gridSize, rotation);
      push(
        { x: abs.x, y: abs.y, angle: directionAngle(slot.dir, rotation) },
        runtime.color,
        runtime.seed ?? (i * 7 + lot.x + lot.y),
        lot
      );
    }
  }

  // 正在驶入 / 驶出车位的过渡车
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    const resolved = resolveParkingTransitionPose(car, gridSize);
    if (!resolved) continue;
    push(resolved.pose, car.color, resolved.seed, resolved.lot, car.fadeIn ?? 1);
  }

  // 越靠近镜头（屏幕纵坐标越大）越后画，近车的遮挡擦除不会误伤远处的车
  items.sort((a, b) => a.pose.y - b.pose.y);

  for (let i = 0; i < items.length; i++) {
    const { pose, color, seed, alpha, hostTile } = items[i];
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.angle);
    if (alpha < 1) ctx.globalAlpha = alpha;
    drawCarSprite(ctx, color, seed);
    ctx.restore();
    if (occluders && occluders.length > 0) {
      eraseForegroundOccluders(ctx, pose.x, pose.y, occluders, smoothing, hostTile);
    }
  }
}
