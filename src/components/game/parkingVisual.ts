/**
 * 停车场可视化运行时（"真的开车去停车"）
 *
 * 模拟层（realism/parking.ts）给出每个停车场的占用率；这里把占用率变成可见的
 * 环境车辆行为：
 *   1. 占用率上升 → 在附近路网生成一辆驶向停车场的车，沿 BFS 路径开到入口，
 *      再驶入具体车位并"停好"；
 *   2. 占用率下降 → 已停车辆从车位驶出、回到路面并重新汇入车流；
 *   3. 停好的车辆由建筑画布在停车场精灵之上绘制（与建筑同一深度层，会被前方建筑正确遮挡）；
 *      驶入/驶出过程中的过渡动画由车辆画布绘制。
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
  isRoadTile,
} from './utils';
import {
  getViewRotation,
  rotateDirection,
  worldToView,
  type ViewRotation,
} from './viewRotation';
import { CAR_COLORS } from './constants';
import { LANDMARK_BY_TYPE } from '@/games/isocity/types/landmarks';
import { drawCarSprite } from './sprites/vehicleSprites';

/** 车辆从入口驶入车位（或从车位驶出到路面）的动画时长（秒，速度 1 档） */
const PARK_ANIM_SECONDS = 0.9;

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

// ---------------------------------------------------------------------------
// 车位状态变化通知：停好 / 驶离车辆时通知渲染层重绘建筑画布（停好的车画在建筑层上）
// ---------------------------------------------------------------------------

type ParkingChangeListener = () => void;
const parkingListeners = new Set<ParkingChangeListener>();

export function subscribeParkingChanges(listener: ParkingChangeListener): () => void {
  parkingListeners.add(listener);
  return () => {
    parkingListeners.delete(listener);
  };
}

function notifyParkingChanged(): void {
  parkingListeners.forEach((listener) => listener());
}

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
function planArrivalPath(
  grid: Tile[][],
  gridSize: number,
  lot: LotVisual
): { path: Array<{ x: number; y: number }>; accessX: number; accessY: number } | null {
  if (!grid || gridSize <= 0) return null;
  const cx = lot.x;
  const cy = lot.y;
  for (let attempt = 0; attempt < 10; attempt++) {
    const radius = 3 + Math.floor(Math.random() * 8);
    const sx = Math.round(cx + (Math.random() * 2 - 1) * radius);
    const sy = Math.round(cy + (Math.random() * 2 - 1) * radius);
    if (sx < 0 || sy < 0 || sx >= gridSize || sy >= gridSize) continue;
    if (!isRoadTile(grid, gridSize, sx, sy)) continue;
    const path = findPathOnRoads(grid, gridSize, sx, sy, cx, cy);
    if (!path || path.length === 0) continue;
    // 至少要从一格之外开进来，避免车辆凭空出现在入口
    if (path.length < 2 && attempt < 8) continue;
    const access = path[path.length - 1];
    return { path, accessX: access.x, accessY: access.y };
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
          slot.state = 'empty';
          slot.color = undefined;
          notifyParkingChanged();
          if (access) {
            const dir = getDirectionToTile(access.x, access.y, lot.x, lot.y) ?? 'south';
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
              laneOffset: 0,
              parking: {
                lotKey: lot.key,
                slot: slotIdx,
                phase: 'exiting',
                progress: 0,
                accessX: access.x,
                accessY: access.y,
              },
            });
          }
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
        notifyParkingChanged();
      }
      return false;
    }
    return true;
  }

  // exiting：到达路面后恢复为普通车辆
  if (p.progress >= 1) {
    const ax = p.accessX ?? car.tileX;
    const ay = p.accessY ?? car.tileY;
    const options = getDirectionOptions(grid, gridSize, ax, ay);
    if (options.length === 0) return false;
    const dir = options[Math.floor(Math.random() * options.length)];
    car.parking = undefined;
    car.tileX = ax;
    car.tileY = ay;
    car.direction = dir;
    car.progress = 0.15;
    car.speed = 0.35 + Math.random() * 0.25;
    car.age = 0;
    car.maxAge = 22 + Math.random() * 16;
    car.laneOffset = (dir === 'north' || dir === 'east' ? 1 : -1) * (4 + Math.random() * 2);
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

/**
 * 在建筑画布上绘制某停车场的已停车辆（由 CanvasIsometricGrid.drawBuilding 调用）。
 * 传入视图原点格的屏幕坐标（zoom=1 世界像素），内部按当前视角旋转换算各车位偏移。
 */
export function drawParkedCarsOnLot(
  ctx: CanvasRenderingContext2D,
  worldX: number,
  worldY: number,
  baseX: number,
  baseY: number,
  viewTileX: number,
  viewTileY: number,
  gridSize: number,
  rotation: ViewRotation,
  zoom: number
): void {
  if (zoom < 0.32) return;
  const lot = lots.get(`${worldX},${worldY}`);
  if (!lot) return;
  // 视图原点格左上角的绝对屏幕坐标（baseX/baseY 为视图原点格在 zoom=1 下的屏幕坐标）
  const origin = viewPointToScreen(viewTileX, viewTileY);
  for (let i = 0; i < lot.slots.length; i++) {
    const runtime = lot.slots[i];
    if (runtime.state !== 'occupied' || !runtime.color) continue;
    const slot = lot.spec.slots[i];
    if (!slot || slot.hidden) continue;
    const abs = parkingSlotAbsScreen(lot.x, lot.y, slot, gridSize, rotation);
    const px = baseX + (abs.x - origin.x);
    const py = baseY + (abs.y - origin.y);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(directionAngle(slot.dir, rotation));
    drawCarSprite(ctx, runtime.color, i * 7 + lot.x + lot.y);
    ctx.restore();
  }
}

/**
 * 绘制"正在驶入车位 / 正在驶出车位"的过渡车辆（由 drawCars 调用）。
 * ctx 已应用与普通车辆相同的平移与缩放，因此这里返回的是绝对屏幕坐标（zoom=1）。
 */
export function drawParkingTransitionCar(
  ctx: CanvasRenderingContext2D,
  car: Car,
  gridSize: number
): void {
  const p = car.parking;
  if (!p || (p.phase !== 'parking' && p.phase !== 'exiting')) return;
  const lot = lots.get(p.lotKey);
  if (!lot) return;
  const slot = lot.spec.slots[p.slot];
  if (!slot) return;
  const rotation = getViewRotation();
  const slotPos = parkingSlotAbsScreen(lot.x, lot.y, slot, gridSize, rotation);
  const ax = (p.accessX ?? car.tileX) + 0.5;
  const ay = (p.accessY ?? car.tileY) + 0.5;
  const accessView = worldToView(ax - 0.5, ay - 0.5, gridSize, rotation);
  const accessScr = viewPointToScreen(accessView.x, accessView.y);
  const accessPos = { x: accessScr.x + TILE_WIDTH / 2, y: accessScr.y + TILE_HEIGHT / 2 };

  const raw = Math.max(0, Math.min(1, p.progress ?? 0));
  const t = raw * raw * (3 - 2 * raw); // smoothstep
  const lerp = p.phase === 'parking' ? t : 1 - t;
  const x = accessPos.x + (slotPos.x - accessPos.x) * lerp;
  const y = accessPos.y + (slotPos.y - accessPos.y) * lerp;
  const angle = directionAngle(slot.dir, rotation);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  drawCarSprite(ctx, car.color, car.id);
  ctx.restore();
}
