import { buildingsInBounds, buildingTiles, siteTile } from '@/games/isocity/freeBuildings';
import { motorEntrance, parkingEntrance, streetCurb } from '@/games/isocity/transit/frontage';
/**
 * 停车场可视化运行时（"真的开车去停车"）
 *
 * 模拟层（realism/parking.ts）给出每个停车场的占用率；这里把占用率变成可见的
 * 环境车辆行为：
 *   1. 占用率上升 → 在附近路网生成一辆驶向停车场的车，沿 BFS 路径开到入口，
 *      再驶入具体车位并"停好"；
 *   2. 占用率下降 → 已停车辆从车位驶出、回到路面并重新汇入车流；
 *
 * 别墅自带的车位只跟随住户行程，不参与公共停车场的占用率和随机派车。
 */

import { BuildingType, Tile } from '@/types/game';
import type { ParkingState } from '@/games/isocity/types/realism';
import { getParkingSpec, isParkingBuildingType, parkingSiteId, type ParkingSpec } from '@/games/isocity/types/parking';
import { Car, CarDirection } from './types';
import {
  findPathOnRoads,
  getVehicleDirectionOptions,
  getDirectionToTile,
  isRoadTile,
} from './utils';
import { CAR_COLORS } from './constants';
import { LANDMARK_BY_TYPE } from '@/games/isocity/types/landmarks';
import type { PendingReturn } from './cityLife/engine';
import { roadsideLot } from './roadsideLots';
import { hasVillaCar, villaCarAppearance, villaCarsAway } from './villaParking';

/** 车辆从入口驶入车位（或从车位驶出到路面）的动画时长（秒，速度 1 档） */
const PARK_ANIM_SECONDS = 0.9;
/** 驶出动画终点接续普通车辆时的格内进度（与 advanceParkingCar 交接值一致） */
export const EXIT_JOIN_PROGRESS = 0.15;

/** 路面行驶时的车道偏移量（与车辆系统保持同一约定） */
function exitLaneOffset(direction: CarDirection): number {
  return (direction === 'north' || direction === 'east' ? 1 : -1) * (4 + Math.random() * 2);
}

interface SlotRuntime {
  state: 'empty' | 'reserved' | 'occupied';
  color?: string;
  /** 停放车辆的精灵样式种子（与驶入动画最后一帧一致，杜绝交接闪变） */
  seed?: number;
}

interface LotVisual {
  id: string;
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

interface VillaVisual {
  key: string;
  x: number;
  y: number;
  size: 2;
  color: string;
  seed: number;
}

const lots = new Map<string, LotVisual>();
const villas: VillaVisual[] = [];
let pendingReturns: PendingReturn[] = [];
let syncedGridVersion = -1;
let syncedParkingRef: ParkingState | null | undefined = undefined;

/** 重开/读档时清空全部停车场运行时 */
export function resetParkingVisuals(): void {
  lots.clear();
  villas.length = 0;
  pendingReturns = [];
  syncedGridVersion = -1;
  syncedParkingRef = undefined;
}

/** 调度器只传递现有队列的引用。住户在目的地停留时，车位也保持空置。 */
export function syncParkingReturns(pending: PendingReturn[]): void {
  pendingReturns = pending;
}

export function forEachParkedVillaCar(
  grid: Tile[][], cars: Car[],
  visit: (villa: VillaVisual) => void
): void {
  if (!villas.length) return;
  const away = villaCarsAway(cars, pendingReturns);
  for (const villa of villas) {
    const home = siteTile(grid, villa.x, villa.y)?.building;
    if (home && hasVillaCar(home) && !away.has(villa.key)) visit(villa);
  }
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
  const gridChanged = gridVersion !== syncedGridVersion;
  const parkingChanged = parkingState !== syncedParkingRef;
  if (gridChanged) {
    syncedGridVersion = gridVersion;
    // 建筑不再因相邻地块的编辑而迁移。只复用同一地址、同一实体的车位。
    const previous = new Map(lots);
    lots.clear();
    villas.length = 0;
    if (grid && gridSize > 0) {
      for (const tile of buildingTiles(grid, 0, 0, gridSize, gridSize)) {
        const { x, y } = tile;
        const type = tile?.building?.type;
        const villa = type && hasVillaCar(tile.building);
        if (!type || (!villa && !isParkingBuildingType(type))) continue;
        const key = `${x},${y}`;
        const { freeLot } = tile.building;
        if (villa) {
          villas.push({ key, x, y, size: 2, ...villaCarAppearance(x, y, freeLot) });
          continue;
        }
        const spec = getParkingSpec(type);
        if (!spec) continue;
        const id = parkingSiteId(tile.building, x, y);
        const existing = previous.get(key);
        if (existing?.id === id && existing.type === type) {
          lots.set(key, existing);
          continue;
        }
        const slots: SlotRuntime[] = spec.slots.map(() => ({ state: 'empty' }));
        lots.set(key, {
          id, key,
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

  if (gridChanged || parkingChanged) {
    syncedParkingRef = parkingState;
    const stateByKey = new Map(parkingState?.lots.map(lot => [lot.key, lot]));
    for (const lot of lots.values()) {
      const st = stateByKey.get(lot.id);
      if (st?.type === lot.type && st.x === lot.x && st.y === lot.y) {
        lot.ratio = Math.max(0, Math.min(1, st.utilization));
        // 暂停时也能拆路，不让上一模拟步的占用率继续在断路的地块上派车。
        lot.connected = st.connected && !!parkingEntrance(grid, lot.x, lot.y, lot.size);
        lot.operational = st.operational && lot.connected;
      } else {
        // 新建停车场还没跑过停车层：先保持空场，等待下一次 tick 给出占用率
        lot.ratio = 0;
        lot.connected = lot.operational = false;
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
  const gate = motorEntrance(grid, lot.x, lot.y, lot.size);
  if (!gate) return null;
  const cx = Math.round(lot.x), cy = Math.round(lot.y);

  const tryStart = (sx: number, sy: number) => {
    if (sx < 0 || sy < 0 || sx >= gridSize || sy >= gridSize) return null;
    if (!isRoadTile(grid, gridSize, sx, sy)) return null;
    // 至少隔一格开进来，避免车辆出现在停车场入口原地
    if (Math.abs(sx - cx) + Math.abs(sy - cy) < 2) return null;
    // 机动车顺着车道箭头驶来（不逆行、只在路口格转弯）
    const path = findPathOnRoads(grid, gridSize, sx, sy, gate.x, gate.y, false, true);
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

  // 2) 独立住宅与单位从临街侧出发。道路格位于楼背面时不能作为出入口。
  let budget = 6;
  for (const b of buildingsInBounds(grid, cx - 11, cy - 11, cx + 11, cy + 11)) {
    if ((!b.population && !b.jobs) || b.abandoned || b.onFire || b.constructionProgress < 100 || isParkingBuildingType(b.type)) continue;
    const [x, y] = b.freeLot;
    const site = roadsideLot(grid, x, y);
    const curb = site && streetCurb(grid, site, b.type);
    if (!curb) continue;
    const planned = tryStart(curb.x, curb.y);
    if (planned) return planned;
    if (--budget === 0) break;
  }

  // 3) 固定地块附近的路缘。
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

  // 4) 兜底（小城镇只有停车场和一条路）：从附近道路驶入，车辆会短暂淡入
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
  const occupiedDrives = new Set<string>();
  for (const car of carsRef.current) if (car.parking) occupiedDrives.add(car.parking.lotKey);

  for (const lot of lots.values()) {
    const slotCount = lot.slots.length;
    if (slotCount === 0 || !lot.connected) continue;
    // No passing on a single ramp or within the lift shaft.
    if ((lot.type === 'parking_garage' || lot.type === 'parking_underground' || lot.type === 'parking_tower') &&
        occupiedDrives.has(lot.key)) continue;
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
          // 驶入、驶出共用车道口在实际道路上的投影。
          const access = motorEntrance(grid, lot.x, lot.y, lot.size);
          // 驶出车道上路时只选符合车道箭头的驶出方向
          const exitOptions = access ? getVehicleDirectionOptions(grid, gridSize, access.x, access.y) : [];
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
        if (emptyIdx.length > 0 && lot.operational) {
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
              const options = getVehicleDirectionOptions(grid, gridSize, start.x, start.y);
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

export function forEachParkedPublicCar(
  grid: Tile[][], visible: (x: number, y: number) => boolean,
  draw: (x: number, y: number, slot: number, color: string) => void
) {
  for (const lot of lots.values()) {
    if (!lot.connected || siteTile(grid, lot.x, lot.y)?.building.type !== lot.type || !visible(lot.x, lot.y)) continue;
    lot.slots.forEach((s, i) => {
      if (s.state === 'occupied' && s.color && !lot.spec.slots[i].hidden) draw(lot.x, lot.y, i, s.color);
    });
  }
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
  const driver = car.driver;
  if (driver?.villaType) {
    const home = siteTile(grid, driver.homeX, driver.homeY)?.building;
    if (home?.type !== driver.villaType || !hasVillaCar(home)) return false;
    p.progress = Math.min(1, (p.progress ?? 0) + Math.max(0, dt) / PARK_ANIM_SECONDS);
    if (p.progress < 1) return true;
    // 入位后由住宅显示同一辆车。驶出后继续原通勤路线，保留速度、寿命和车型。
    if (p.phase === 'parking') return false;
    car.parking = undefined;
    car.progress = EXIT_JOIN_PROGRESS;
    return true;
  }
  const lot = lots.get(p.lotKey);
  if (!lot || siteTile(grid, lot.x, lot.y)?.building.type !== lot.type) return false;
  // 停车场被拆除/停止运营时，正在驶入的车直接消失并释放预留位
  const access = motorEntrance(grid, lot.x, lot.y, lot.size);
  const roadLost = !access || access.x !== p.accessX || access.y !== p.accessY;
  if (roadLost && p.phase === 'exiting') {
    const cell = lot.slots[p.slot];
    if (cell?.state === 'empty') {
      cell.state = 'occupied';
      cell.color = car.color;
      cell.seed = p.seed;
    }
    return false;
  }
  if ((!lot.operational || roadLost) && p.phase !== 'exiting') {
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
      if (!isRoadTile(grid, gridSize, path[nextIdx].x, path[nextIdx].y)) {
        const reserved = lot.slots[p.slot];
        if (reserved?.state === 'reserved') reserved.state = 'empty';
        return false;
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
  const step = dt / (lot.type === 'parking_garage' ? 16 : lot.type === 'parking_underground' ? 10 : lot.type === 'parking_tower' ? 4 : 3.2);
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
