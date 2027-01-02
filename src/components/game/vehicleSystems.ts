import { buildingTiles, siteTile } from '@/games/isocity/freeBuildings';
import { isCargoDock } from './roam/assetPacks/transport/quay';
import { advanceDepot, enterDepot } from './roam/assetPacks/transport/depot';
import { hasIndustrialDoor, isDispatchSite } from './roam/assetPacks/industrial/bay';
import { arriveFreight, planDelivery, updateFreight } from './roam/assetPacks/industrial/freight';
import { occupiesLane } from './roam/assetPacks/industrial/motion';
import { advanceRescue, ambulanceAvailable, startRescue, hospitalOperational, emergencyEntrance } from './cityLife/rescue';
import { speedMultiplierFor } from './speedMultiplier';
import { stopCurbSearch } from './cityLife/curbParking';
import { advanceRoadProgress, getFreeStraightExit, pickFreeTileDirection, pickFreeTileExit, resolveFreeRoadTraversal, resolveRouteTraversal } from './freeRoadVehiclePath';
import { freeSignalJunctions, gridSignalJunction, signalDirection, type SignalJunction } from './signalJunctions';
import { allowsRoadStep } from '@/games/isocity/roadNet/travel';
import { roadPositionKey } from '@/games/isocity/elevatedTravel';
import React, { useCallback, useRef } from 'react';
import { Bus, Car, CarDirection, EmergencyVehicle, EmergencyVehicleType, Pedestrian, WorldRenderState } from './types';
import { BUS_SPEED_MAX, BUS_SPEED_MIN, BUS_SPAWN_INTERVAL_MAX, BUS_SPAWN_INTERVAL_MIN, BUS_STOP_DURATION_MAX, BUS_STOP_DURATION_MIN, CAR_COLORS, DIRECTION_META, MAX_BUSES, MAX_BUSES_MOBILE } from './constants';
import { isRoadTile, findDrivingPath, findPathOnRoads, getDirectionToTile, getOppositeDirection, isMotorRoadAtLevel, canVehicleEnterCell, levelAfterLeavingTile, pickNextDirectionAtLevel, getVehicleDirectionOptionsAtLevel } from './utils';
import { findStations, findFires } from './gridFinders';
import { busLineSignature, busFleetSizes, busDemandFactor, planBusLines, type BusLine } from '@/games/isocity/transit/busNetwork';
import { isElevatedRoadJunction } from './elevatedRoadTraversal';
import { Tile } from '@/types/game';
import {
  getTrafficLightState,
  canProceedThroughIntersection,
  countSignalRoadConnections,
  getLaneFlowInfo,
} from './trafficSystem';
import { isRailroadCrossing, shouldStopAtCrossing } from './railSystem';
import { isRoadType } from '@/lib/roadTypes';
import { getBuildingSize } from '@/lib/simulation';
import {
  FIRE_SCENE_LINGER_SECONDS,
  FIRE_TRUCK_POWER,
  FIRE_TRUCK_WATER_SECONDS,
  MAX_TRUCKS_PER_STATION,
  clearAllFireSuppression,
  clearTruckFireSuppression,
  fireTruckDemand,
  setTruckFireSuppression,
} from '@/games/isocity/realism/fireCombat';
import { getRandomCrimeType, getCrimeDuration, getCrimeSeverity } from './incidentData';
import {
  advanceParkingCar,
  syncParkingVisuals,
  updateParkingDynamics,
} from './parkingVisual';
import {
  CRIME_SEVERITY_RANK,
  MAX_POLICE_CARS_PER_STATION,
  POLICE_CAR_SPEED,
  crimeActivityBias,
  crimeTimeOfDayFactor,
  isPoliceStationOperational,
  policeSceneSeconds,
  reportCrimeOutcome,
  type CrimeIncident,
} from '@/games/isocity/realism/crimeWatch';
import {
  ambientVehicleFactor,
  segmentSpeedRatio,
} from '@/games/isocity/realism/ambient';
import { isWeekendOrHoliday } from '@/games/isocity/realism/clock';
import { COMMERCIAL_BUILDINGS, INDUSTRIAL_BUILDINGS } from '@/games/isocity/types/buildings';
import {
  ACCIDENT_SELF_CLEAR_SECONDS,
  AMBULANCE_SPEED,
  MAX_ACTIVE_ACCIDENTS,
  accidentSpawnChance,
  pickAccidentSeverity,
  reportAccidentOutcome,
  type AccidentIncident,
} from '@/games/isocity/realism/accidents';
import { updatePedestrianState } from './pedestrianSystem';
import type { Weather } from '@/games/isocity/types/realism';
import { hasVillaCar, villaCarAppearance } from './villaParking';

/** Train type for crossing detection (minimal interface) */
export interface TrainForCrossing {
  tileX: number;
  tileY: number;
  direction: CarDirection;
  progress: number;
  carriages: { tileX: number; tileY: number }[];
}

/** 商业建筑集合：商业区在营业时段人流集中，发案活动度更高 */
const COMMERCIAL_SET = new Set<string>(COMMERCIAL_BUILDINGS);
const INDUSTRIAL_SET = new Set<string>(INDUSTRIAL_BUILDINGS);

// ---- 货运配送卡车（仓库 → 商业/工业，数据层 OD 的画面演出）----
const TRUCK_SPEED_MIN = 0.24;
const TRUCK_SPEED_MAX = 0.34;
const MAX_DELIVERY_TRUCKS = 6;
const TRUCK_COLORS = ['#4a90d9', '#d97b4a', '#4aa86b', '#c9c9c9', '#8a6fb8', '#d9c14a'];

// ---- 车辆自然离场：寿命到期 → 驶向地图边缘出城；路网不通边界时短暂淡出 ----
/** 找不到出城路时，车辆淡出所需秒数 */
export const CAR_FADE_OUT_SECONDS = 0.8;
/** 配送货车到店卸货：停靠并淡出的时长（秒） */
const TRUCK_UNLOAD_FADE_SECONDS = 0.9;
/** 出城车辆在边界格上滑出多远后回收（格内进度，0.5 即越过格边） */
const CAR_EXIT_PROGRESS = 0.6;

/**
 * 转向后更新车道偏移：高架层保持原有偏移大小（只按新方向重取符号），
 * 避免弯道 / 岔路换向时横向跳动；地面沿用随机 4~6px。
 */
function resetLaneOffsetForTurn(car: Car, dir: CarDirection): void {
  const laneSign = (dir === 'north' || dir === 'east') ? 1 : -1;
  const baseLaneOffset = car.level ? Math.abs(car.laneOffset) : 4 + Math.random() * 2;
  car.laneOffset = laneSign * baseLaneOffset;
}

/**
 * 高架岔路预判：驶向下一格前，若下一格是高架主线三/四向岔路格（且车辆离格后位于高架层），
 * 提前按当前路网与来向选定出口方向并记在 car.elevatedTurn 上。
 * 绘制弧线与进格后的转向都复用该结果，避免到格心才随机转向造成瞬间 90° 拐弯。
 */
function syncElevatedTurnPlan(
  car: Car,
  grid: Tile[][],
  gridSize: number,
  roadNet: WorldRenderState['roadNet']
): void {
  const level = car.level ?? 0;
  const currentTile = grid[car.tileY]?.[car.tileX];
  if (level === 0 && !currentTile?.elevated) {
    if (car.elevatedTurn) car.elevatedTurn = undefined;
    return;
  }
  const plan = car.elevatedTurn;
  const step = DIRECTION_META[car.direction].step;
  const nextX = car.tileX + step.x;
  const nextY = car.tileY + step.y;
  const exitLayer = levelAfterLeavingTile(grid, gridSize, car.tileX, car.tileY, level);
  if (!exitLayer || !isElevatedRoadJunction(grid, gridSize, nextX, nextY, exitLayer)) {
    if (plan) car.elevatedTurn = undefined;
    return;
  }
  if (plan && plan.x === nextX && plan.y === nextY && plan.entryDir === car.direction) return;
  const route = car.driver ?? car.freight ?? car.exit;
  const after = route?.path[route.pathIndex + 2];
  const exitDir = after ? getDirectionToTile(nextX, nextY, after.x, after.y)
    : pickNextDirectionAtLevel(car.direction, grid, gridSize, nextX, nextY, exitLayer, roadNet);
  if (exitDir) {
    car.elevatedTurn = { x: nextX, y: nextY, entryDir: car.direction, exitDir };
  } else if (plan) {
    car.elevatedTurn = undefined;
  }
}

/** 从 (x, y) 沿 direction 走一步是否会驶出地图 */export function isOutwardStep(direction: CarDirection, x: number, y: number, gridSize: number): boolean {
  const step = DIRECTION_META[direction].step;
  const nx = x + step.x;
  const ny = y + step.y;
  return nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize;
}

/** 在边界格上挑一个朝地图外的方向（带箭头的车道只顺箭头方向驶出，不逆行出城） */
function pickOutwardDirection(
  x: number,
  y: number,
  gridSize: number,
  grid?: Tile[][],
  preferred?: CarDirection
): CarDirection | null {
  const dirs: CarDirection[] = ['north', 'south', 'east', 'west'];
  const outward = dirs.filter(d => isOutwardStep(d, x, y, gridSize));
  if (outward.length === 0) return null;
  if (grid) {
    const flowDir = getLaneFlowInfo(grid, gridSize, x, y).dir;
    if (flowDir) {
      if (outward.includes(flowDir)) return flowDir;
      // 顺行方向朝城内（入口侧车道）：不逆向出城，只在非逆行方向里选
      const reverse = getOppositeDirection(flowDir);
      const allowed = outward.filter(d => d !== reverse);
      if (allowed.length === 0) return null;
      return allowed[Math.floor(Math.random() * allowed.length)];
    }
  }
  if (preferred && outward.includes(preferred)) return preferred;
  return outward[Math.floor(Math.random() * outward.length)];
}

/** 边界道路格是否是合法的出城口：带箭头的车道必须顺行方向朝城外 */
function isExitBoundaryTile(grid: Tile[][], gridSize: number, x: number, y: number): boolean {
  const flow = getLaneFlowInfo(grid, gridSize, x, y);
  return !flow.dir || isOutwardStep(flow.dir, x, y, gridSize);
}

/** 地图边缘的机动车道格（车辆进出城的口子，去重） */
export function collectBoundaryRoads(grid: Tile[][], gridSize: number): { x: number; y: number }[] {
  const seen = new Set<number>();
  const roads: { x: number; y: number }[] = [];
  const push = (x: number, y: number) => {
    const key = y * gridSize + x;
    if (seen.has(key)) return;
    seen.add(key);
    if (isRoadTile(grid, gridSize, x, y)) roads.push({ x, y });
  };
  for (let i = 0; i < gridSize; i++) {
    push(i, 0);
    push(i, gridSize - 1);
    push(0, i);
    push(gridSize - 1, i);
  }
  return roads;
}

/**
 * 为寿命到期的车辆规划一条去地图边缘的出城路线：
 * 取最近的几个边界道路格逐个寻路，返回第一条走得通的路；路网不通边界时返回 null。
 */
export function findCarExitPath(
  grid: Tile[][],
  gridSize: number,
  fromX: number,
  fromY: number
): { x: number; y: number }[] | null {
  // 只把“顺行方向朝城外”的边界格当出城口（入口侧车道不能逆向出城）
  const boundary = collectBoundaryRoads(grid, gridSize)
    .filter(t => isExitBoundaryTile(grid, gridSize, t.x, t.y));
  if (boundary.length === 0) return null;
  boundary.sort(
    (a, b) =>
      Math.abs(a.x - fromX) + Math.abs(a.y - fromY) - (Math.abs(b.x - fromX) + Math.abs(b.y - fromY))
  );
  const attempts = Math.min(boundary.length, 5);
  for (let i = 0; i < attempts; i++) {
    const target = boundary[i];
    // 机动车寻路遵守车道箭头（顺行、不逆行），不会为了出城开到对向车道
    const path = findDrivingPath(grid, gridSize, fromX, fromY, target.x, target.y);
    if (path && path.length > 0) {
      const last = path[path.length - 1];
      if (last.x === target.x && last.y === target.y) return path;
    }
  }
  return null;
}

/**
 * 出城车辆到达路线中的某一格（或刚开始出城）时，按路线调整车头方向；
 * 到达路线终点（边界格）后改为朝地图外行驶。
 */
function applyExitDirection(car: Car, x: number, y: number, gridSize: number, grid: Tile[][]): void {
  const exit = car.exit;
  if (!exit) return;
  let idx = exit.pathIndex;
  if (idx < exit.path.length && exit.path[idx].x === x && exit.path[idx].y === y) {
    // 已在路线当前格（从上一格规划的情形）
  } else if (idx + 1 < exit.path.length && exit.path[idx + 1].x === x && exit.path[idx + 1].y === y) {
    idx += 1;
  } else {
    return; // 不在路线上：保持现状
  }
  exit.pathIndex = idx;
  const nextDir = idx >= exit.path.length - 1
    ? pickOutwardDirection(x, y, gridSize, grid, car.direction)
    : getDirectionToTile(x, y, exit.path[idx + 1].x, exit.path[idx + 1].y);
  if (nextDir && nextDir !== car.direction) {
    car.direction = nextDir;
    const baseLaneOffset = 4 + Math.random() * 2;
    const laneSign = (nextDir === 'north' || nextDir === 'east') ? 1 : -1;
    car.laneOffset = laneSign * baseLaneOffset;
  }
}

export interface VehicleSystemRefs {
  carsRef: React.MutableRefObject<Car[]>;
  carIdRef: React.MutableRefObject<number>;
  carSpawnTimerRef: React.MutableRefObject<number>;
  busesRef: React.MutableRefObject<Bus[]>;
  busIdRef: React.MutableRefObject<number>;
  busSpawnTimerRef: React.MutableRefObject<number>;
  emergencyVehiclesRef: React.MutableRefObject<EmergencyVehicle[]>;
  emergencyVehicleIdRef: React.MutableRefObject<number>;
  emergencyDispatchTimerRef: React.MutableRefObject<number>;
  activeCrimeIncidentsRef: React.MutableRefObject<Map<string, CrimeIncident>>;
  crimeSpawnTimerRef: React.MutableRefObject<number>;
  activeAccidentsRef: React.MutableRefObject<Map<string, AccidentIncident>>;
  accidentSpawnTimerRef: React.MutableRefObject<number>;
  truckSpawnTimerRef: React.MutableRefObject<number>;
  pedestriansRef: React.MutableRefObject<Pedestrian[]>;
  pedestrianIdRef: React.MutableRefObject<number>;
  pedestrianSpawnTimerRef: React.MutableRefObject<number>;
  trafficLightTimerRef: React.MutableRefObject<number>;
  trainsRef: React.MutableRefObject<TrainForCrossing[]>;
}

export interface VehicleSystemState {
  worldStateRef: React.MutableRefObject<WorldRenderState>;
  gridVersionRef: React.MutableRefObject<number>;
  cachedRoadTileCountRef: React.MutableRefObject<{ count: number; gridVersion: number }>;
  cachedIntersectionMapRef: React.MutableRefObject<{
    map: Map<number, SignalJunction[] | null>;
    gridVersion: number;
  }>;
  state: {
    services: {
      police: number[][];
    };
    stats: {
      population: number;
    };
  };
  isMobile: boolean;
}

/** 已建成且未废弃的消防局才能出警 */
function isFireStationOperational(building: Tile['building'] | undefined): boolean {
  if (!building || building.abandoned) return false;
  return building.constructionProgress === undefined || building.constructionProgress >= 100;
}

/** 按站点和车型统计在编车辆，含出动、现场处置和归队途中。 */
function countStationVehicles(vehicles: EmergencyVehicle[], type: EmergencyVehicleType, stationX: number, stationY: number): number {
  let count = 0;
  for (const v of vehicles) {
    if (v.type === type && v.stationX === stationX && v.stationY === stationY) count++;
  }
  return count;
}

/** 已经派往 (x, y) 火场的消防车数量（归队中的不算） */
function countAssignedTrucks(vehicles: EmergencyVehicle[], x: number, y: number): number {
  let count = 0;
  for (const v of vehicles) {
    if (v.type === 'fire_truck' && v.targetX === x && v.targetY === y && v.state !== 'returning') count++;
  }
  return count;
}

/**
 * 警车 / 消防车 / 救护车寻路：优先按车道箭头顺行；
 * 只有路网确实不存在顺行路线时才退回普通路网寻路，保证出警 / 救援不会因为隔离带或单行道而无法出动。
 */
function findEmergencyPath(
  grid: Tile[][],
  gridSize: number,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): { x: number; y: number }[] | null {
  return findPathOnRoads(grid, gridSize, fromX, fromY, toX, toY, false, true)
    ?? findPathOnRoads(grid, gridSize, fromX, fromY, toX, toY);
}

// 医院可有多个出入口。只从紧贴占地的道路发车，不能跨过空地或选择孤立的道路。
function ambulancePath(
  grid: Tile[][], size: number, hospitalX: number, hospitalY: number, targetX: number, targetY: number
): EmergencyVehicle['path'] | null {
  const hospital = siteTile(grid, hospitalX, hospitalY)?.building;
  if (hospital?.type !== 'hospital' || !isRoadTile(grid, size, targetX, targetY)) return null;
  if (hospital.freeLot) {
    const entrance = emergencyEntrance(grid, { x: hospitalX, y: hospitalY }, true);
    return entrance ? findEmergencyPath(grid, size, entrance.access.x, entrance.access.y, targetX, targetY) : null;
  }
  const { width, height } = getBuildingSize('hospital');
  let best: EmergencyVehicle['path'] | null = null;
  for (let y = hospitalY - 1; y <= hospitalY + height; y++) {
    for (let x = hospitalX - 1; x <= hospitalX + width; x++) {
      const outsideX = x < hospitalX || x >= hospitalX + width;
      const outsideY = y < hospitalY || y >= hospitalY + height;
      if (outsideX === outsideY || !isRoadTile(grid, size, x, y)) continue;
      if (best && Math.abs(x - targetX) + Math.abs(y - targetY) + 1 >= best.length) continue;
      const path = findEmergencyPath(grid, size, x, y, targetX, targetY);
      if (path && (!best || path.length < best.length)) best = path;
    }
  }
  if (!best) return null;
  // Emergency dispatch precedes the city index refresh after road edits.
  const entrance = emergencyEntrance(grid, { x: hospitalX, y: hospitalY }, true);
  if (!entrance) return null;
  const { x, y } = entrance.access;
  // A secondary exit may shorten dispatch, but the road must also lead
  // back to the receiving door. Isolated hospital frontages are common.
  if ((x !== best[0].x || y !== best[0].y) &&
      !findEmergencyPath(grid, size, targetX, targetY, x, y)) return null;
  return best;
}

export function useVehicleSystems(
  refs: VehicleSystemRefs,
  systemState: VehicleSystemState
) {
  const {
    carsRef,
    carIdRef,
    carSpawnTimerRef,
    busesRef,
    busIdRef,
    busSpawnTimerRef,
    emergencyVehiclesRef,
    emergencyVehicleIdRef,
    emergencyDispatchTimerRef,
    activeCrimeIncidentsRef,
    crimeSpawnTimerRef,
    activeAccidentsRef,
    accidentSpawnTimerRef,
    truckSpawnTimerRef,
    pedestriansRef,
    trafficLightTimerRef,
    trainsRef,
  } = refs;

  const { worldStateRef, gridVersionRef, cachedIntersectionMapRef, state, isMobile } = systemState;
  void state;

  // 机动车道路数量独立缓存（仅机动车道与公路桥）：步行街/自行车道/鹅卵石路不再虚增汽车配额
  const motorRoadCountCacheRef = useRef<{ count: number; gridVersion: number }>({ count: 0, gridVersion: -1 });
  // 公交线路规划缓存：按路网版本重算，同版本复用
  const busLinesCacheRef = useRef<{ gridVersion: number; signature: string; lines: BusLine[] }>({
    gridVersion: -1,
    signature: '',
    lines: [],
  });
  const appliedBusLineSignatureRef = useRef('');

  /**
   * 过境车流（城际/外部来车）：只从地图边缘的道路驶入，开满寿命后由出城逻辑驶离地图。
   * 城内居民的自驾出行由城市生活调度器（cityLife/useCityLife）从家门口路缘生成，
   * 这里不再在路网内部随机放车。
   */
  const spawnRandomCar = useCallback(() => {
    const { grid: currentGrid, gridSize: currentGridSize, roadNet } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return false;
    // Cars have a limited lifespan - shorter on mobile to reduce crowding
    const carMaxAge = isMobile 
      ? 25 + Math.random() * 15   // 25-40 seconds on mobile
      : 45 + Math.random() * 30; // 45-75 seconds on desktop

    const boundary = collectBoundaryRoads(currentGrid, currentGridSize);
    for (let attempt = 0; attempt < 8 && boundary.length > 0; attempt++) {
      const tile = boundary[Math.floor(Math.random() * boundary.length)];
      // 机动车顺行方向：带箭头的车道只能沿箭头驶入，不会从出口车道逆向进城
      const options = getVehicleDirectionOptionsAtLevel(currentGrid, currentGridSize, tile.x, tile.y, 0, undefined, roadNet)
        .filter(d => !isOutwardStep(d, tile.x, tile.y, currentGridSize));
      if (options.length === 0) continue;
      const direction = options[Math.floor(Math.random() * options.length)];
      const baseLaneOffset = 4 + Math.random() * 2;
      const laneSign = (direction === 'north' || direction === 'east') ? 1 : -1;
      carsRef.current.push({
        id: carIdRef.current++,
        tileX: tile.x,
        tileY: tile.y,
        direction,
        progress: -0.35, // 从地图边缘外驶入
        speed: (0.35 + Math.random() * 0.35) * 0.7,
        age: 0,
        maxAge: carMaxAge,
        color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
        laneOffset: laneSign * baseLaneOffset,
      });
      return true;
    }
    return false;
  }, [worldStateRef, carsRef, carIdRef, isMobile]);

  /** 配送货车：出库、沿路网配送、到站装卸、返仓 */
  const spawnDeliveryTruck = useCallback((): boolean => {
    const { grid: currentGrid, gridSize: currentGridSize, clock } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return false;
    // 配送时段（数据层 5-11/13-17 生成，画面放宽演出窗口）
    const hour = clock?.hour ?? 12;
    if (hour < 5 || hour >= 19) return false;

    const depots: { x: number; y: number }[] = [];
    const shops: { x: number; y: number }[] = [];
    const industrial: { x: number; y: number }[] = [];
    for (const tile of buildingTiles(currentGrid)) {
      const { x, y } = tile;
      const type = tile.building.type;
      if (isDispatchSite(type) || isCargoDock(type)) depots.push({ x, y });
      else if (COMMERCIAL_SET.has(type)) shops.push({ x, y });
      else if (INDUSTRIAL_SET.has(type) || hasIndustrialDoor(type)) industrial.push({ x, y });
    }
    if (depots.length === 0 || (shops.length === 0 && industrial.length === 0)) return false;

    // Bound the routing work per dispatch. Try another pair when a bay is reserved.
    const lists = Math.random() < .6 ? [shops, industrial] : [industrial, shops];
    const start = Math.floor(Math.random() * depots.length);
    let freight: ReturnType<typeof planDelivery>;
    for (const list of lists) {
      const first = Math.floor(Math.random() * list.length);
      for (let i = 0; i < Math.min(4, list.length * depots.length); i++) {
        const depot = depots[(start + i) % depots.length];
        const dest = list[(first + Math.floor(i / depots.length)) % list.length];
        freight = planDelivery(currentGrid, carsRef.current, depot, dest);
        if (freight) break;
      }
      if (freight) break;
    }
    if (!freight) return false;
    const { path } = freight;

    const dir = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y) ?? 'south';
    const laneSign = (dir === 'north' || dir === 'east') ? 1 : -1;
    carsRef.current.push({
      id: carIdRef.current++,
      tileX: path[0].x,
      tileY: path[0].y,
      direction: dir,
      progress: 0,
      speed: TRUCK_SPEED_MIN + Math.random() * (TRUCK_SPEED_MAX - TRUCK_SPEED_MIN),
      age: 0,
      maxAge: 150 + (path.length + freight.run.back.length) * 9,
      color: TRUCK_COLORS[Math.floor(Math.random() * TRUCK_COLORS.length)],
      laneOffset: laneSign * (4 + Math.random() * 2),
      freight,
    });
    return true;
  }, [worldStateRef, carsRef, carIdRef]);

  /** 取得当前路网下的公交线路（按路网版本缓存，同版本不重复规划） */
  const getBusLines = useCallback((): BusLine[] => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return [];
    const cache = busLinesCacheRef.current;
    if (cache.gridVersion === gridVersionRef.current) return cache.lines;
    const lines = planBusLines(currentGrid, currentGridSize);
    cache.gridVersion = gridVersionRef.current;
    cache.signature = busLineSignature(lines);
    cache.lines = lines;
    return lines;
  }, [worldStateRef, gridVersionRef]);

  /**
   * 在指定线路的某个路径下标处投入一辆公交车（绑定 lineId，沿固定环线循环）。
   * dir=1 沿 `line.path` 正向环线行驶；dir=-1 沿 `line.reversePath` 对向环线行驶（双向对开）。
   */
  const spawnBusOnLine = useCallback((line: BusLine, startIndex?: number, dir: 1 | -1 = 1): Bus | null => {
    const forward = dir !== -1 || !line.reversePath || !line.reverseStopPathIndices;
    const path = forward ? line.path : line.reversePath!;
    const stopPathIndices = forward ? line.stopPathIndices : line.reverseStopPathIndices!;
    if (!path || path.length < 3) return null;
    const cycle = path.length - 1; // 首尾同一格（车场），有效循环长度
    // 默认从车场（下标 0）发车：公交从总站驶出，不再在线路中段凭空出现
    const startIdx = startIndex !== undefined
      ? ((startIndex % cycle) + cycle) % cycle
      : 0;
    const startTile = path[startIdx];
    const nextTile = path[Math.min(path.length - 1, startIdx + 1)];
    let direction: CarDirection = 'south';
    const d = getDirectionToTile(startTile.x, startTile.y, nextTile.x, nextTile.y);
    if (d) direction = d;

    const baseLaneOffset = 6 + Math.random() * 2.5;
    const laneSign = (direction === 'north' || direction === 'east') ? 1 : -1;

    return {
      id: busIdRef.current++,
      tileX: startTile.x,
      tileY: startTile.y,
      direction,
      progress: 0,
      speed: BUS_SPEED_MIN + Math.random() * (BUS_SPEED_MAX - BUS_SPEED_MIN),
      age: 0,
      maxAge: Number.POSITIVE_INFINITY,
      color: line.color,
      laneOffset: laneSign * baseLaneOffset,
      path,
      pathIndex: startIdx,
      stopTimer: 0,
      stops: line.stops.map((s) => ({ x: s.roadX, y: s.roadY })),
      lineId: line.id,
      lineName: line.name,
      stopPathIndices,
      riders: [],
      dir: forward ? 1 : -1,
    };
  }, [busIdRef]);



  const findStationsCallback = useCallback((type: 'fire_station' | 'police_station' | 'hospital'): { x: number; y: number }[] => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return findStations(currentGrid, currentGridSize, type);
  }, [worldStateRef]);

  const findFiresCallback = useCallback((): { x: number; y: number }[] => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return findFires(currentGrid, currentGridSize);
  }, [worldStateRef]);

  const spawnCrimeIncidents = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed, clock } = worldStateRef.current;
    const hour = clock?.hour ?? 12;
    if (!currentGrid || currentGridSize <= 0 || currentSpeed === 0) return;
    
    const speedMultiplier = speedMultiplierFor(currentSpeed);
    crimeSpawnTimerRef.current -= delta * speedMultiplier;
    
    if (crimeSpawnTimerRef.current > 0) return;
    crimeSpawnTimerRef.current = 3 + Math.random() * 2;
    
    const eligibleTiles: { x: number; y: number; policeCoverage: number; activityBias: number }[] = [];

    for (const tile of buildingTiles(currentGrid)) {
      const { x, y } = tile;
      const isBuilding = tile.building.type !== 'grass' &&
          tile.building.type !== 'water' &&
          !isRoadType(tile.building.type) &&
          tile.building.type !== 'bridge' &&
          tile.building.type !== 'tree' &&
          tile.building.type !== 'empty';
      const hasActivity = tile.building.population > 0 || tile.building.jobs > 0;

      if (isBuilding && hasActivity) {
        const policeCoverage = state.services.police[Math.round(y)]?.[Math.round(x)] || 0;
        // 人流活动度：犯罪跟着人和机会走（住宅深夜/商业营业时段/办公白天各自高危）
        const activityBias = crimeActivityBias(
          tile.building.population,
          tile.building.jobs,
          COMMERCIAL_SET.has(tile.building.type),
          hour
        );
        eligibleTiles.push({ x, y, policeCoverage, activityBias });
      }
    }
    
    if (eligibleTiles.length === 0) return;
    
    const avgCoverage = eligibleTiles.reduce((sum, t) => sum + t.policeCoverage, 0) / eligibleTiles.length;
    const baseChance = avgCoverage < 20 ? 0.4 : avgCoverage < 40 ? 0.25 : avgCoverage < 60 ? 0.15 : 0.08;
    // 时段修正：深夜案件更频繁，清晨最少
    const spawnChance = Math.min(0.65, baseChance * crimeTimeOfDayFactor(hour));
    
    const population = state.stats.population;
    const maxActiveCrimes = Math.max(2, Math.floor(population / 500));
    
    if (activeCrimeIncidentsRef.current.size >= maxActiveCrimes) return;
    
    const crimesToSpawn = Math.random() < 0.3 ? 2 : 1;
    
    for (let i = 0; i < crimesToSpawn; i++) {
      if (activeCrimeIncidentsRef.current.size >= maxActiveCrimes) break;
      if (Math.random() > spawnChance) continue;
      
      const weightedTiles = eligibleTiles.filter(t => {
        const key = `${t.x},${t.y}`;
        if (activeCrimeIncidentsRef.current.has(key)) return false;
        // 治安覆盖低 + 当前人流活动高的地块发案概率最高
        const weight = Math.min(1, Math.max(0.05, (1 - t.policeCoverage / 100) * t.activityBias));
        return Math.random() < weight;
      });
      
      if (weightedTiles.length === 0) continue;
      
      const target = weightedTiles[Math.floor(Math.random() * weightedTiles.length)];
      const key = `${target.x},${target.y}`;
      
      const crimeType = getRandomCrimeType(hour);
      const duration = getCrimeDuration(crimeType);
      
      activeCrimeIncidentsRef.current.set(key, {
        x: target.x,
        y: target.y,
        type: crimeType,
        severity: getCrimeSeverity(crimeType),
        timeRemaining: duration,
        totalTime: duration,
        vehicleId: null,
        dispatchSeconds: 0,
      });
    }
  }, [worldStateRef, crimeSpawnTimerRef, activeCrimeIncidentsRef, state.services.police, state.stats.population]);

  const updateCrimeIncidents = useCallback((delta: number) => {
    const { speed: currentSpeed } = worldStateRef.current;
    if (currentSpeed === 0) return;
    
    const speedMultiplier = speedMultiplierFor(currentSpeed);
    const keysToDelete: string[] = [];
    
    // PERF: Use for...of instead of forEach for Map iteration
    for (const [key, crime] of activeCrimeIncidentsRef.current) {
      // 已派警的案件：嫌疑人逃离倒计时冻结，等警车到场处置
      if (crime.vehicleId !== null) continue;
      
      const newTimeRemaining = crime.timeRemaining - delta * speedMultiplier;
      if (newTimeRemaining <= 0) {
        keysToDelete.push(key);
        // 超时未出警：嫌疑人逃脱，上报模拟层折算治安压力
        reportCrimeOutcome({
          kind: 'escaped',
          crimeType: crime.type,
          x: crime.x,
          y: crime.y,
        });
      } else {
        activeCrimeIncidentsRef.current.set(key, { ...crime, timeRemaining: newTimeRemaining });
      }
    }
    
    // PERF: Use for loop instead of forEach
    for (let i = 0; i < keysToDelete.length; i++) {
      activeCrimeIncidentsRef.current.delete(keysToDelete[i]);
    }
  }, [worldStateRef, activeCrimeIncidentsRef]);

  // ==========================================================================
  // 交通事故（120 急救）：车流量 × 时段 × 雨雪共同决定事故率
  // ==========================================================================

  const spawnAccidentIncidents = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed, roadStates, clock } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0 || currentSpeed === 0) return;
    if (activeAccidentsRef.current.size >= MAX_ACTIVE_ACCIDENTS) return;

    const speedMultiplier = speedMultiplierFor(currentSpeed);
    accidentSpawnTimerRef.current -= delta * speedMultiplier;
    if (accidentSpawnTimerRef.current > 0) return;
    accidentSpawnTimerRef.current = 4 + Math.random() * 3;

    // 全城平均拥堵比（flow/capacity）：数据层 BPR 越挤越容易追尾
    let ratioSum = 0;
    let ratioCount = 0;
    for (const st of Object.values(roadStates ?? {})) {
      if (st.capacity > 0) {
        ratioSum += st.flow / st.capacity;
        ratioCount++;
      }
    }
    const congestionRatio = ratioCount > 0 ? ratioSum / ratioCount : 0.5;

    const weather = clock?.weather ?? 'clear';
    const chance = accidentSpawnChance(clock?.hour ?? 12, weather, congestionRatio);
    if (Math.random() > chance) return;

    // 在机动车道上挑事故点：车流量大的路段权重更高
    interface RoadCandidate { x: number; y: number; ratio: number }
    const roadTiles: RoadCandidate[] = [];
    for (let y = 0; y < currentGridSize; y++) {
      for (let x = 0; x < currentGridSize; x++) {
        if (!isRoadTile(currentGrid, currentGridSize, x, y)) continue;
        const st = roadStates?.[`${x},${y}`];
        const ratio = st && st.capacity > 0 ? st.flow / st.capacity : 0.2;
        if (activeAccidentsRef.current.has(`${x},${y}`)) continue;
        roadTiles.push({ x, y, ratio });
      }
    }
    if (roadTiles.length === 0) return;

    let totalRatio = 0;
    for (const t of roadTiles) totalRatio += 0.2 + t.ratio;
    let r = Math.random() * totalRatio;
    let target = roadTiles[roadTiles.length - 1];
    for (const t of roadTiles) {
      r -= 0.2 + t.ratio;
      if (r <= 0) { target = t; break; }
    }

    const severity = pickAccidentSeverity(congestionRatio, Math.random);
    const totalTime = ACCIDENT_SELF_CLEAR_SECONDS + Math.random() * 25;
    activeAccidentsRef.current.set(`${target.x},${target.y}`, {
      x: target.x,
      y: target.y,
      severity,
      timeRemaining: totalTime,
      totalTime,
      vehicleId: null,
      dispatchSeconds: 0,
    });
  }, [worldStateRef, accidentSpawnTimerRef, activeAccidentsRef]);

  const updateAccidentIncidents = useCallback((delta: number) => {
    const { speed: currentSpeed } = worldStateRef.current;
    if (currentSpeed === 0) return;

    const speedMultiplier = speedMultiplierFor(currentSpeed);
    for (const [key, acc] of activeAccidentsRef.current) {
      // 已派救护车：自清倒计时冻结，等待现场处置
      if (acc.vehicleId !== null) continue;
      const next = acc.timeRemaining - delta * speedMultiplier;
      if (next <= 0) {
        // 轻微剐蹭：当事人自行挪车，事故现场撤除（无人送医，冲击更大）
        reportAccidentOutcome({ kind: 'self_cleared', severity: acc.severity, x: acc.x, y: acc.y });
        activeAccidentsRef.current.delete(key);
      } else {
        activeAccidentsRef.current.set(key, { ...acc, timeRemaining: next });
      }
    }
  }, [worldStateRef, activeAccidentsRef]);

  const dispatchEmergencyVehicle = useCallback((
    type: EmergencyVehicleType,
    stationX: number,
    stationY: number,
    targetX: number,
    targetY: number,
    precomputedPath?: { x: number; y: number }[] | null
  ): number | null => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return null;

    const path = precomputedPath ?? (type === 'ambulance'
      ? ambulancePath(currentGrid, currentGridSize, stationX, stationY, targetX, targetY)
      : findEmergencyPath(currentGrid, currentGridSize, stationX, stationY, targetX, targetY));
    if (!path || path.length === 0) return null;

    const startTile = path[0];
    let direction: CarDirection = 'south';
    
    if (path.length >= 2) {
      const nextTile = path[1];
      const dir = getDirectionToTile(startTile.x, startTile.y, nextTile.x, nextTile.y);
      if (dir) direction = dir;
    }

    const vehicleId = emergencyVehicleIdRef.current++;
    const hospital = type === 'ambulance' && emergencyEntrance(currentGrid, { x: stationX, y: stationY });
    const fromBay = !!hospital && !!hospital.forecourt?.emergency &&
      startTile.x === hospital.access.x && startTile.y === hospital.access.y;

    emergencyVehiclesRef.current.push({
      id: vehicleId,
      type,
      tileX: startTile.x,
      tileY: startTile.y,
      direction,
      progress: 0,
      speed: type === 'fire_truck' ? 0.8 : type === 'ambulance' ? AMBULANCE_SPEED : POLICE_CAR_SPEED,
      state: 'dispatching',
      stationX,
      stationY,
      targetX,
      targetY,
      path,
      pathIndex: 0,
      respondTime: 0,
      laneOffset: 0,
      flashTimer: 0,
      water: type === 'fire_truck' ? 1 : 0,
      rescue: type === 'ambulance' ? startRescue({ x: stationX, y: stationY },
        activeAccidentsRef.current.get(`${targetX},${targetY}`)?.severity ?? 'minor', undefined, fromBay) : undefined,
    });

    return vehicleId;
  }, [worldStateRef, emergencyVehiclesRef, emergencyVehicleIdRef, activeAccidentsRef]);

  const updateEmergencyDispatch = useCallback(() => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0 || currentSpeed === 0) return;

    const vehicles = emergencyVehiclesRef.current;

    // 消防出警：按建筑规模决定需要的消防车数量；选「已建成」且在编车辆未满、路程最近的消防局
    const fires = findFiresCallback();
    if (fires.length > 0) {
      const stations = findStationsCallback('fire_station').filter((station) =>
        isFireStationOperational(siteTile(currentGrid, station.x, station.y)?.building)
      );

      for (const fire of fires) {
        const tile = siteTile(currentGrid, fire.x, fire.y);
        if (!tile) continue;

        const demand = fireTruckDemand(getBuildingSize(tile.building.type, currentGrid, fire.x, fire.y));
        let need = demand - countAssignedTrucks(vehicles, fire.x, fire.y);

        while (need > 0) {
          let bestStation: { x: number; y: number } | null = null;
          let bestPath: { x: number; y: number }[] | null = null;
          let bestLength = Infinity;

          for (const station of stations) {
            if (countStationVehicles(vehicles, 'fire_truck', station.x, station.y) >= MAX_TRUCKS_PER_STATION) continue;
            const manhattan = Math.abs(station.x - fire.x) + Math.abs(station.y - fire.y);
            if (manhattan >= bestLength) continue;
            const path = findEmergencyPath(currentGrid, currentGridSize, station.x, station.y, fire.x, fire.y);
            if (!path || path.length === 0) continue;
            if (path.length < bestLength) {
              bestLength = path.length;
              bestStation = station;
              bestPath = path;
            }
          }

          if (!bestStation || !bestPath) break;
          if (dispatchEmergencyVehicle('fire_truck', bestStation.x, bestStation.y, fire.x, fire.y, bestPath) === null) break;
          need -= 1;
        }
      }
    }

    // 120 急救出车：把救护车派往事故现场（按路网实际路径选最近且有空余救护车的医院）
    const pendingAccidents = Array.from(activeAccidentsRef.current.entries())
      .filter(([, acc]) => acc.vehicleId === null)
      .sort((a, b) => a[1].timeRemaining - b[1].timeRemaining);
    if (pendingAccidents.length > 0) {
      const hospitals = findStationsCallback('hospital').filter((hospital) =>
        hospitalOperational(currentGrid, hospital)
      );

      for (const [, acc] of pendingAccidents) {
        if (!isRoadTile(currentGrid, currentGridSize, acc.x, acc.y)) continue;
        let bestStation: { x: number; y: number } | null = null;
        let bestPath: { x: number; y: number }[] | null = null;
        let bestLength = Infinity;

        for (const hospital of hospitals) {
          if (!ambulanceAvailable(vehicles, hospital)) continue;
          const path = ambulancePath(currentGrid, currentGridSize, hospital.x, hospital.y, acc.x, acc.y);
          if (!path || path.length === 0) continue;
          if (path.length < bestLength) {
            bestLength = path.length;
            bestStation = hospital;
            bestPath = path;
          }
        }

        if (!bestStation || !bestPath) continue;
        const vehicleId = dispatchEmergencyVehicle('ambulance', bestStation.x, bestStation.y, acc.x, acc.y, bestPath);
        if (vehicleId === null) continue;
        acc.vehicleId = vehicleId;
        acc.dispatchSeconds = Math.max(0, bestPath.length - 1) / AMBULANCE_SPEED;
      }
    }

    // 治安出警：只接尚未派警的案件；按严重度从高到低、剩余时间从短到长排序（110 优先级）
    const pendingCrimes = Array.from(activeCrimeIncidentsRef.current.entries())
      .filter(([, incident]) => incident.vehicleId === null)
      .sort((a, b) => {
        const rankDiff = CRIME_SEVERITY_RANK[b[1].severity] - CRIME_SEVERITY_RANK[a[1].severity];
        return rankDiff !== 0 ? rankDiff : a[1].timeRemaining - b[1].timeRemaining;
      });
    if (pendingCrimes.length === 0) return;

    // 只有建成、未废弃且在供电的警察局才能接警出车
    const policeStations = findStationsCallback('police_station').filter((station) =>
      isPoliceStationOperational(siteTile(currentGrid, station.x, station.y)?.building)
    );
    if (policeStations.length === 0) return;

    const maxDispatchPerCheck = Math.max(3, Math.min(6, policeStations.length * 2));
    let dispatched = 0;
    for (const [, crime] of pendingCrimes) {
      if (dispatched >= maxDispatchPerCheck) break;

      // 按路网实际路径长度挑最近且尚有空余巡逻车的警局（曼哈顿距离只用于排序剪枝）
      const candidates = policeStations
        .map((station) => ({
          station,
          manhattan: Math.abs(station.x - crime.x) + Math.abs(station.y - crime.y),
        }))
        .sort((a, b) => a.manhattan - b.manhattan);

      let bestStation: { x: number; y: number } | null = null;
      let bestPath: { x: number; y: number }[] | null = null;
      let bestLength = Infinity;

      for (const { station, manhattan } of candidates) {
        if (manhattan >= bestLength) break; // 路网路径不会短于曼哈顿距离，后面的只会更远
        if (countStationVehicles(vehicles, 'police_car', station.x, station.y) >= MAX_POLICE_CARS_PER_STATION) continue;
        const path = findEmergencyPath(currentGrid, currentGridSize, station.x, station.y, crime.x, crime.y);
        if (!path || path.length === 0) continue;
        if (path.length < bestLength) {
          bestLength = path.length;
          bestStation = station;
          bestPath = path;
        }
      }

      if (!bestStation || !bestPath) continue;

      const vehicleId = dispatchEmergencyVehicle('police_car', bestStation.x, bestStation.y, crime.x, crime.y, bestPath);
      if (vehicleId === null) continue;

      crime.vehicleId = vehicleId;
      crime.dispatchSeconds = Math.max(0, bestPath.length - 1) / POLICE_CAR_SPEED;
      dispatched++;
    }
  }, [worldStateRef, emergencyVehiclesRef, findFiresCallback, findStationsCallback, dispatchEmergencyVehicle, activeCrimeIncidentsRef, activeAccidentsRef]);

  const updateEmergencyVehicles = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) {
      emergencyVehiclesRef.current = [];
      // 事件随城市重载失效：释放所有已派警的案件与已派车的事故，避免倒计时永久冻结
      for (const incident of activeCrimeIncidentsRef.current.values()) {
        incident.vehicleId = null;
      }
      for (const acc of activeAccidentsRef.current.values()) {
        acc.vehicleId = null;
      }
      clearAllFireSuppression();
      return;
    }

    if (!currentSpeed) return;
    const speedMultiplier = speedMultiplierFor(currentSpeed);

    emergencyDispatchTimerRef.current -= delta;
    if (emergencyDispatchTimerRef.current <= 0) {
      updateEmergencyDispatch();
      emergencyDispatchTimerRef.current = 1.5;
    }

    const updatedVehicles: EmergencyVehicle[] = [];

    // 警车因断路/越界/道路被拆无法继续任务时：只释放案件（恢复嫌疑人倒计时、等待改派），
    // 不删除案件——现实里警车到不了，案件仍然存在。救护车同理释放事故。
    const releaseCrimeIncident = (vehicle: EmergencyVehicle) => {
      if (vehicle.type !== 'police_car') return;
      const incident = activeCrimeIncidentsRef.current.get(`${vehicle.targetX},${vehicle.targetY}`);
      if (incident && incident.vehicleId === vehicle.id) {
        incident.vehicleId = null;
      }
    };

    // 按当前路网归队。若已在门口或站点不可达，直接收队。
    const sendHome = (vehicle: EmergencyVehicle): boolean => {
      const returnPath = findEmergencyPath(currentGrid, currentGridSize, vehicle.tileX, vehicle.tileY, vehicle.stationX, vehicle.stationY);

      if (returnPath && returnPath.length >= 2) {
        vehicle.path = returnPath;
        vehicle.pathIndex = 0;
        vehicle.state = 'returning';
        vehicle.progress = 0;
        vehicle.respondTime = 0;

        const nextTile = returnPath[1];
        const dir = getDirectionToTile(vehicle.tileX, vehicle.tileY, nextTile.x, nextTile.y);
        if (dir) vehicle.direction = dir;
        return true;
      }

      return false;
    };
    
    for (const vehicle of [...emergencyVehiclesRef.current]) {
      vehicle.flashTimer += delta * 8;
      if (vehicle.type === 'ambulance') {
        if (advanceRescue(vehicle, worldStateRef.current, delta * speedMultiplier,
          activeAccidentsRef.current, emergencyVehiclesRef.current)) updatedVehicles.push(vehicle);
        continue;
      }

      // 消防车每帧先撤销上一帧的压制登记；只有仍在喷水的车会在下面重新登记
      if (vehicle.type === 'fire_truck') {
        clearTruckFireSuppression(vehicle.id);
      }
      
      if (vehicle.state === 'responding') {
        if (vehicle.type === 'fire_truck') {
          const targetTile = siteTile(currentGrid, vehicle.targetX, vehicle.targetY);
          const stillBurning = !!targetTile?.building.onFire;

          if (!stillBurning) {
            // 明火已扑灭：原地确认片刻后归队
            vehicle.respondTime += delta * speedMultiplier;
            if (vehicle.respondTime >= FIRE_SCENE_LINGER_SECONDS) {
              if (sendHome(vehicle)) updatedVehicles.push(vehicle);
              continue;
            }
            updatedVehicles.push(vehicle);
            continue;
          }

          if ((vehicle.water ?? 0) <= 0) {
            // 水罐耗尽：回消防局补水；若火还没灭，调度会在归队后再次派车
            if (sendHome(vehicle)) updatedVehicles.push(vehicle);
            continue;
          }

          // 喷射灭火：消耗水罐，并向模拟层登记压制力
          vehicle.water = Math.max(0, (vehicle.water ?? 0) - (delta * speedMultiplier) / FIRE_TRUCK_WATER_SECONDS);
          setTruckFireSuppression(vehicle.id, vehicle.targetX, vehicle.targetY, FIRE_TRUCK_POWER);
          updatedVehicles.push(vehicle);
          continue;
        }

        if (!isRoadTile(currentGrid, currentGridSize, vehicle.tileX, vehicle.tileY)) {
          releaseCrimeIncident(vehicle);
          continue;
        }
        
        vehicle.respondTime += delta * speedMultiplier;
        const sceneKey = `${vehicle.targetX},${vehicle.targetY}`;
        const incident = activeCrimeIncidentsRef.current.get(sceneKey);
        if (!incident) {
          // 案件已消失（城市重置等）：直接归队
          if (sendHome(vehicle)) updatedVehicles.push(vehicle);
          continue;
        }
        const sceneSeconds = policeSceneSeconds(incident.severity);
        
        if (vehicle.respondTime >= sceneSeconds) {
          // 现场处置完毕：案件破获，上报模拟层
          reportCrimeOutcome({
            kind: 'resolved',
            crimeType: incident.type,
            x: incident.x,
            y: incident.y,
            responseSeconds: (incident.dispatchSeconds ?? 0) + sceneSeconds,
          });
          activeCrimeIncidentsRef.current.delete(sceneKey);
          if (sendHome(vehicle)) updatedVehicles.push(vehicle);
          continue;
        }
        
        updatedVehicles.push(vehicle);
        continue;
      }
      
      if (!isRoadTile(currentGrid, currentGridSize, vehicle.tileX, vehicle.tileY)) {
        releaseCrimeIncident(vehicle);
        continue;
      }

      if (vehicle.tileX < 0 || vehicle.tileX >= currentGridSize ||
          vehicle.tileY < 0 || vehicle.tileY >= currentGridSize) {
        releaseCrimeIncident(vehicle);
        continue;
      }

      // 消防车在途时若火已被扑灭或建筑被拆，直接掉头归队
      if (vehicle.type === 'fire_truck' && vehicle.state === 'dispatching') {
        const targetTile = siteTile(currentGrid, vehicle.targetX, vehicle.targetY);
        if (!targetTile?.building.onFire) {
          if (sendHome(vehicle)) updatedVehicles.push(vehicle);
          continue;
        }
      }
      
      const traversal = resolveRouteTraversal(worldStateRef.current.roadNet, currentGrid, vehicle);
      vehicle.progress = advanceRoadProgress(vehicle.progress, vehicle.speed * delta * speedMultiplier, traversal);
      
      let shouldRemove = false;
      
      if (vehicle.path.length === 1 && vehicle.state === 'dispatching') {
        vehicle.state = 'responding';
        vehicle.respondTime = 0;
        vehicle.progress = 0;
        updatedVehicles.push(vehicle);
        continue;
      }
      
      while (vehicle.progress >= 1 && vehicle.pathIndex < vehicle.path.length - 1) {
        const upcoming = vehicle.path[vehicle.pathIndex + 1];
        if (!isRoadTile(currentGrid, currentGridSize, upcoming.x, upcoming.y)) {
          shouldRemove = true;
          break;
        }
        vehicle.pathIndex++;
        vehicle.progress -= 1;
        
        const currentTile = vehicle.path[vehicle.pathIndex];
        
        if (currentTile.x < 0 || currentTile.x >= currentGridSize || 
            currentTile.y < 0 || currentTile.y >= currentGridSize) {
          shouldRemove = true;
          break;
        }
        
        vehicle.tileX = currentTile.x;
        vehicle.tileY = currentTile.y;
        
        if (vehicle.pathIndex >= vehicle.path.length - 1) {
          if (vehicle.state === 'dispatching') {
            vehicle.state = 'responding';
            vehicle.respondTime = 0;
            vehicle.progress = 0;
          } else if (vehicle.state === 'returning') {
            shouldRemove = true;
          }
          break;
        }
        
        if (vehicle.pathIndex + 1 < vehicle.path.length) {
          const nextTile = vehicle.path[vehicle.pathIndex + 1];
          const dir = getDirectionToTile(vehicle.tileX, vehicle.tileY, nextTile.x, nextTile.y);
          if (dir) vehicle.direction = dir;
        }
      }
      
      if (shouldRemove) {
        releaseCrimeIncident(vehicle);
        continue;
      }

      updatedVehicles.push(vehicle);
    }

    emergencyVehiclesRef.current = updatedVehicles;
  }, [worldStateRef, emergencyVehiclesRef, emergencyDispatchTimerRef, updateEmergencyDispatch, activeCrimeIncidentsRef, activeAccidentsRef]);

  // Inspect only tiles reached by traffic. Cars and buses use the same
  // junction geometry and phases as the 3D lights, including one-way entries.
  const signalsAt = useCallback((x: number, y: number): SignalJunction[] | null => {
    const { grid, gridSize, roadNet } = worldStateRef.current;
    if (!isRoadTile(grid, gridSize, x, y)) return null;
    const cache = cachedIntersectionMapRef.current;
    if (cache.gridVersion !== gridVersionRef.current) {
      cache.map.clear();
      cache.gridVersion = gridVersionRef.current;
    }
    const key = y * gridSize + x;
    const cached = cache.map.get(key);
    if (cached !== undefined) return cached;
    let result: SignalJunction[] | null = null;
    if (roadNet && grid[y][x].roadEdgeId) {
      const nodes = freeSignalJunctions(roadNet, grid, x, y);
      if (nodes.length) result = nodes;
    } else {
      const node = gridSignalJunction(grid, roadNet, x, y);
      if (node) result = [node];
    }
    cache.map.set(key, result);
    return result;
  }, [gridVersionRef, cachedIntersectionMapRef, worldStateRef]);

  const updateCars = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed, roadNet: currentRoadNet } = worldStateRef.current;

    // 同步停车场列表与模拟占用率（网格/停车状态未变时是 O(1) 引用比较）
    syncParkingVisuals(
      currentGrid,
      currentGridSize,
      gridVersionRef.current,
      worldStateRef.current.parking ?? null
    );
    
    // Don't clear cars if grid is temporarily unavailable - just skip update
    if (!currentGrid || currentGridSize <= 0) {
      return;
    }
    
    const speedMultiplier = speedMultiplierFor(currentSpeed);
    
    // Scale car count with motor road tiles only (slow roads like pedestrian/bike paths do not spawn cars)
    const currentGridVersion = gridVersionRef.current;
    let roadTileCount: number;
    if (motorRoadCountCacheRef.current.gridVersion === currentGridVersion) {
      roadTileCount = motorRoadCountCacheRef.current.count;
    } else {
      roadTileCount = 0;
      for (let y = 0; y < currentGridSize; y++) {
        for (let x = 0; x < currentGridSize; x++) {
          if (isRoadTile(currentGrid, currentGridSize, x, y)) {
            roadTileCount++;
          }
        }
      }
      motorRoadCountCacheRef.current = { count: roadTileCount, gridVersion: currentGridVersion };
    }
    
    // 过境车流（城际/外部来车）目标：只统计不带 driver/parking/freight 的纯过境车辆。
    // 居民自驾、停车场进出、配送货车都是有来源的车辆，由各自系统生成，不计入过境配额。
    const carDensity = isMobile ? 0.15 : 0.5;
    const targetCars = Math.floor(roadTileCount * carDensity);
    const baseMaxCars = isMobile
      ? Math.min(60, Math.max(10, targetCars))
      : Math.min(800, Math.max(15, targetCars));
    const trafficClock = worldStateRef.current.clock ?? null;
    const trafficWeekend = trafficClock ? isWeekendOrHoliday(trafficClock) : false;
    const ambient = ambientVehicleFactor(trafficClock?.hour ?? 12, trafficWeekend, trafficClock?.weather ?? 'clear');
    // 过境车流只承担约三成观感车流，其余尽量由居民自驾/停车/配送等「有真实出行目的」的车辆填充
    const throughTarget = Math.max(isMobile ? 2 : 5, Math.floor(baseMaxCars * ambient * 0.3));
    let throughCount = 0;
    for (const c of carsRef.current) {
      if (!c.driver && !c.parking && !c.freight) throughCount++;
    }

    carSpawnTimerRef.current -= delta * speedMultiplier;
    if (throughCount < throughTarget && carSpawnTimerRef.current <= 0) {
      const deficit = throughTarget - throughCount;
      const carsToSpawn = isMobile ? Math.min(1, deficit) : Math.min(deficit > 40 ? 4 : 2, deficit);
      for (let i = 0; i < carsToSpawn; i++) spawnRandomCar();
      carSpawnTimerRef.current = isMobile ? 0.8 + Math.random() * 0.4 : 0.3 + Math.random() * 0.4;
    }

    // 货运配送卡车：按时段与仓库数量生成（数据层货运 OD 的画面演出）
    truckSpawnTimerRef.current -= delta * speedMultiplier;
    if (speedMultiplier > 0 && truckSpawnTimerRef.current <= 0) {
      truckSpawnTimerRef.current = 3.5 + Math.random() * 3;
      let truckCount = 0;
      for (const c of carsRef.current) if (c.freight) truckCount++;
      if (truckCount < MAX_DELIVERY_TRUCKS) spawnDeliveryTruck();
    }
    
    // Get current traffic light state
    const trafficTime = trafficLightTimerRef.current;
    const lightState = getTrafficLightState(trafficTime);
    
    // Build spatial index of cars by tile for efficient collision detection
    // PERF: Use numeric keys (y * gridSize + x) instead of string keys
    const carsByTile = new Map<number, Car[]>();
    for (const car of carsRef.current) {
      const run = car.freight?.run;
      if (run && !occupiesLane(run)) continue;
      // 按层隔离：高架车与地面车互不阻挡
      const key = roadPositionKey(currentGridSize, car.tileX, car.tileY, car.level ?? 0);
      if (!carsByTile.has(key)) carsByTile.set(key, []);
      carsByTile.get(key)!.push(car);
    }
    
    const updatedCars: Car[] = [];
    for (const car of [...carsRef.current]) {
      if (car.driver?.villaType) {
        const { homeX, homeY, villaType } = car.driver;
        const home = siteTile(currentGrid, homeX, homeY)?.building;
        if (home?.type !== villaType || !hasVillaCar(home)) continue;
      }
      if (car.freight?.run) {
        const lane = carsByTile.get(roadPositionKey(currentGridSize, car.tileX, car.tileY, car.level ?? 0));
        const result = updateFreight(car, currentGrid, delta * speedMultiplier, lane);
        if (result === 'done') continue;
        if (result === 'hold') { updatedCars.push(car); continue; }
      }
      // 尚未找到路缘的住户留在车上，由调度器按模拟时钟重试。
      if (car.curbSearch?.state === 'waiting' && isRoadTile(currentGrid, currentGridSize, car.tileX, car.tileY)) {
        updatedCars.push(car);
        continue;
      }
      // 停车场相关车辆：沿路径驶向停车场 / 进出车位动画，使用独立的推进逻辑
      if (car.parking) {
        if (speedMultiplier > 0) car.waitingFor = undefined;
        const enteringBay = car.parking.phase === 'parking' && (car.parking.progress ?? 0) < 1;
        if (advanceParkingCar(car, delta * speedMultiplier, currentGrid, currentGridSize)) {
          updatedCars.push(car);
        } else if (enteringBay && car.driver?.journeyId != null && car.driver.arrived && !car.driver.returnScheduled &&
            car.parking?.phase === 'parking' && car.parking.progress === 1) {
          // 车位动画落定后，在同帧交由 cityLife 接回进家门的住户。
          updatedCars.push(car);
        }
        continue;
      }
      // 到店卸货的配送货车：原地停靠并淡出，随后离场（不瞬间消失）
      if (car.unloadTimer !== undefined) {
        if (speedMultiplier > 0) car.waitingFor = undefined;
        car.unloadTimer -= delta * speedMultiplier;
        if (car.unloadTimer <= 0) continue;
        updatedCars.push(car);
        continue;
      }
      // Update car age
      car.age += delta * speedMultiplier;

      // 路网内部出生的车短暂淡入（从地图边缘驶入的车没有这一步）
      if (car.fadeIn !== undefined && car.fadeIn < 1) {
        const backing = car.departingFrom?.bay?.forecourt && !car.departingFrom.revoked;
        const rate = backing ? 1 / 2.6 : car.departingFrom ? 1.25 : 2.5;
        car.fadeIn = Math.min(1, car.fadeIn + delta * speedMultiplier * rate);
        // 校园和医院先倒出入口，再开始消耗返程路段。否则并道时会跳过第一格。
        if (backing && car.fadeIn < 1) {
          updatedCars.push(car);
          continue;
        }
        if (car.fadeIn === 1) car.departingFrom = undefined;
      }

      // 寿命到期：不再原地删除——先规划去地图边缘的出城路线驶离；
      // 路网不通边界时短暂淡出，避免在路中间凭空消失。
      if (car.freight) {
        if (car.age > car.maxAge) continue; // 异常滞留兜底
      } else if (car.driver) {
        // 居民自驾：正常到达目的地会停靠淡出；超时兜底同样淡出回收
        if (car.age > car.maxAge && car.fadeOut === undefined) car.fadeOut = CAR_FADE_OUT_SECONDS;
      } else if (car.age > car.maxAge && !car.exit && car.fadeOut === undefined) {
        // 先让车把当前这一格开完：优先从下一格开始规划出城路线，避免在格中突然掉头
        const step = DIRECTION_META[car.direction].step;
        const aheadX = car.tileX + step.x;
        const aheadY = car.tileY + step.y;
        const exitPlanLayer = car.level ?? 0;
        // 高架层车辆没有地面出城路径：到期后走下方 fadeOut 淡出回收
        const onGround = exitPlanLayer === 0 && !currentGrid[car.tileY]?.[car.tileX]?.elevated?.ramp;
        const aheadIsRoad = onGround && isRoadTile(currentGrid, currentGridSize, aheadX, aheadY);
        let exitPath = aheadIsRoad ? findCarExitPath(currentGrid, currentGridSize, aheadX, aheadY) : null;
        const startsAtAhead = exitPath !== null;
        if (!exitPath && onGround) {
          exitPath = findCarExitPath(currentGrid, currentGridSize, car.tileX, car.tileY);
        }
        if (exitPath) {
          car.exit = { path: exitPath, pathIndex: 0 };
          if (!startsAtAhead) {
            // 需要从当前格掉头：对齐车头方向（与原掉头逻辑一致，回到格内起点）
            const dirBefore = car.direction;
            applyExitDirection(car, car.tileX, car.tileY, currentGridSize, currentGrid);
            if (car.direction !== dirBefore) car.progress = Math.min(car.progress, 0.1);
          }
        } else {
          car.fadeOut = CAR_FADE_OUT_SECONDS;
        }
      }
      if (car.fadeOut !== undefined) {
        car.fadeOut -= delta * speedMultiplier;
        if (car.fadeOut <= 0) continue; // 淡出结束，回收
      }
      
      // 若脚下已变成慢行道（如原路被改铺为鹅卵石/步行街）或非道路，迁移到附近机动车道
      const carLayer = car.level ?? 0;
      const onRoad = isMotorRoadAtLevel(currentGrid, currentGridSize, car.tileX, car.tileY, carLayer);
      if (!onRoad) {
        if (car.freight?.run) continue;
        let relocated = false;
        for (let r = 1; r <= 8 && !relocated; r++) {
          for (let dy = -r; dy <= r && !relocated; dy++) {
            for (let dx = -r; dx <= r && !relocated; dx++) {
              if (Math.abs(dx) === r || Math.abs(dy) === r) {
                const nx = car.tileX + dx;
                const ny = car.tileY + dy;
                if (isMotorRoadAtLevel(currentGrid, currentGridSize, nx, ny, carLayer)) {
                  car.tileX = nx;
                  car.tileY = ny;
                  car.progress = 0.5;
                  const opts = getVehicleDirectionOptionsAtLevel(currentGrid, currentGridSize, nx, ny, carLayer, undefined, currentRoadNet);
                  if (opts.length > 0) {
                    car.direction = opts[Math.floor(Math.random() * opts.length)];
                  }
                  const baseLaneOffset = 4 + Math.random() * 2;
                  const laneSign = (car.direction === 'north' || car.direction === 'east') ? 1 : -1;
                  car.laneOffset = laneSign * baseLaneOffset;
                  relocated = true;
                }
              }
            }
          }
        }
        // 附近没有机动车道时直接回收车辆，绝不让汽车停留在慢行道或草地上
        if (!relocated) continue;
        if (car.driver && car.curbSearch && !carLayer) {
          stopCurbSearch({ mode: 'car', car });
          car.unloadTimer = TRUCK_UNLOAD_FADE_SECONDS;
          updatedCars.push(car);
          continue;
        }
        // 居民自驾脚下道路被拆改：通勤路线作废，短暂淡出回收
        if (car.driver) {
          car.driver = undefined;
          car.fadeOut = CAR_FADE_OUT_SECONDS;
        }
      }
      
      // Check if approaching an intersection with red light
      // Only stop BEFORE entering the intersection, never while inside it
      let waitingFor: Car['waitingFor'];
      
      const meta = DIRECTION_META[car.direction];
      const nextX = car.tileX + meta.step.x;
      const nextY = car.tileY + meta.step.y;
      // 高架层不受下方地面红绿灯影响。
      const nextLayer = levelAfterLeavingTile(currentGrid, currentGridSize, car.tileX, car.tileY, carLayer);
      const ahead = nextLayer === 0 && signalsAt(nextX, nextY);
      if (ahead && (carLayer !== 0 || !signalsAt(car.tileX, car.tileY)) &&
          !canProceedThroughIntersection(signalDirection(ahead, currentRoadNet, car), lightState)) {
        waitingFor = 'signal';
      }

      // Check for railroad crossing ahead（仅地面层会与铁路平交）
      // Stop if approaching a crossing with a train nearby
      if (!waitingFor && (carLayer === 0 || nextLayer === 0)) {
        const trains = trainsRef.current;
        
        // Check current tile (if we're about to enter a crossing)
        if (carLayer === 0 && isRailroadCrossing(currentGrid, currentGridSize, car.tileX, car.tileY)) {
          // We're on a crossing - check if a train is approaching/occupying it
          if (shouldStopAtCrossing(trains, car.tileX, car.tileY)) {
            // If we're early in crossing, stop immediately
            if (car.progress < 0.3) {
              waitingFor = 'rail';
            }
            // Otherwise, keep moving through to clear the crossing
          }
        }
        
        // Check next tile (approaching a crossing)
        if (!waitingFor && nextLayer === 0 && car.progress > 0.5 && isRailroadCrossing(currentGrid, currentGridSize, nextX, nextY)) {
          if (shouldStopAtCrossing(trains, nextX, nextY)) {
            waitingFor = 'rail';
          }
        }
      }
      
      // Check for car ahead - efficient spatial lookup
      // Only check cars going the SAME direction (same lane)
      if (!waitingFor) {
        // Check same tile for car ahead in same lane
        // PERF: Use numeric key lookup（按层隔离）
        const sameTileCars = carsByTile.get(roadPositionKey(currentGridSize, car.tileX, car.tileY, carLayer)) || [];
        for (const other of sameTileCars) {
          if (other.id === car.id) continue;
          // Same direction (same lane) and ahead of us
          if (other.direction === car.direction && other.progress > car.progress) {
            const gap = other.progress - car.progress;
            if (gap < 0.25) {
              waitingFor = 'traffic';
              break;
            }
          }
        }
        
        // Check next tile for car in same lane we might hit
        if (!waitingFor && car.progress > 0.7) {
          // PERF: Use numeric key lookup
          const nextTileCars = carsByTile.get(roadPositionKey(currentGridSize, nextX, nextY, nextLayer)) || [];
          for (const other of nextTileCars) {
            // Only stop for cars going same direction (same lane)
            if (other.direction === car.direction && other.progress < 0.3) {
              waitingFor = 'traffic';
              break;
            }
          }
        }
      }
      
      if (speedMultiplier > 0) car.waitingFor = waitingFor;
      if (!waitingFor) {
        // 只读取车辆所在层的路段拥堵，避免上下层互相限速。
        const congestion = segmentSpeedRatio(worldStateRef.current.roadStates, car.tileX, car.tileY, 0.3, carLayer);
        // 自由道路：格内沿曲线走，路径越长 progress 推进越慢，保持世界速度一致
        const trav = carLayer === 0 && currentRoadNet
          ? resolveFreeRoadTraversal(currentRoadNet, currentGrid, car.tileX, car.tileY, car.entryDir, car.direction)
          : null;
        car.progress = advanceRoadProgress(car.progress, car.speed * congestion * delta * speedMultiplier, trav);
      }
      // When stopped, just don't move - no position changes

      // 出城车辆已滑出地图边界（到达边界格后朝城外开过格边）：自然离场
      if (car.exit) {
        const exitLast = car.exit.path[car.exit.path.length - 1];
        if (exitLast.x === car.tileX && exitLast.y === car.tileY && car.progress >= CAR_EXIT_PROGRESS) {
          continue;
        }
      }

      let truckArrived = false;
      let guard = 0;
      while (car.progress >= 1 && guard < 4) {
        guard++;
        const meta = DIRECTION_META[car.direction];
        const newTileX = car.tileX + meta.step.x;
        const newTileY = car.tileY + meta.step.y;
        // 驶离整段匝道的末格后，切换到对端层。
        const hereLayer = car.level ?? 0;
        const exitLayer = levelAfterLeavingTile(currentGrid, currentGridSize, car.tileX, car.tileY, hereLayer);
        
        // Check if next tile is a valid road at the exit layer（门道还须沿门洞通道轴向驶入，横穿门柱视为此路不通）
        if (!canVehicleEnterCell(currentGrid, currentGridSize, newTileX, newTileY, car.direction, exitLayer)) {
          if (car.freight?.run) {
            // 道路已拆除，禁止配送车随机转向后继续沿失效的路线计数。
            car.progress = .5;
            car.unloadTimer = TRUCK_UNLOAD_FADE_SECONDS;
            break;
          }
          // 出城途中前路被拆改：不再找路，短暂淡出后回收
          if (car.exit) {
            car.exit = undefined;
            car.fadeOut = CAR_FADE_OUT_SECONDS;
            car.progress = 0.5;
            break;
          }
          if (car.driver && car.curbSearch && !hereLayer) {
            stopCurbSearch({ mode: 'car', car });
            truckArrived = true;
            break;
          }
          // 居民自驾途中前路被拆改：通勤路线作废，短暂淡出后回收
          if (car.driver) {
            car.driver = undefined;
            car.fadeOut = CAR_FADE_OUT_SECONDS;
            car.progress = 0.5;
            break;
          }
          // Can't move forward - turn around on current tile（只在路口格 / 双向路上允许掉头，带箭头车道不逆行）
          const options = getVehicleDirectionOptionsAtLevel(currentGrid, currentGridSize, car.tileX, car.tileY, hereLayer, undefined, currentRoadNet);
          if (options.length > 0) {
            // Pick any valid direction (preferring not the one we were going)
            const otherOptions = options.filter(d => d !== car.direction);
            const newDir = otherOptions.length > 0 
              ? otherOptions[Math.floor(Math.random() * otherOptions.length)]
              : options[Math.floor(Math.random() * options.length)];
            car.direction = newDir;
            car.progress = 0.1;
            resetLaneOffsetForTurn(car, newDir);
          } else {
            // No options at all - just stop and wait (maybe road will be rebuilt)
            car.progress = 0.5;
          }
          break;
        }
        
        // Move to the new tile（离开匝道时在此完成层切换）
        car.tileX = newTileX;
        car.tileY = newTileY;
        car.progress -= 1;
        car.level = exitLayer;
        // 记录进格方向：自由道路按「进格方向 → 出格方向」匹配格内曲线
        car.entryDir = car.direction;

        // 出城车辆：沿固定路线驶向边界格，到达边界后改朝城外行驶
        if (car.exit) {
          applyExitDirection(car, car.tileX, car.tileY, currentGridSize, currentGrid);
          continue;
        }

        // 货运卡车沿固定路径行驶，到终点交给装卸和返仓流程
        if (car.freight) {
          car.freight.pathIndex = Math.min(car.freight.pathIndex + 1, car.freight.path.length - 1);
          if (car.freight.pathIndex >= car.freight.path.length - 1) {
            if (car.freight.run) arriveFreight(car);
            else truckArrived = true;
            break;
          }
          const nextPathTile = car.freight.path[car.freight.pathIndex + 1];
          const pathDir = getDirectionToTile(car.tileX, car.tileY, nextPathTile.x, nextPathTile.y);
          if (pathDir) car.direction = pathDir;
          continue;
        }

        // 居民自驾沿固定路线行驶：按路径取下一格，到达目的地门口后停靠淡出（下车进门）
        if (car.driver) {
          const drv = car.driver;
          drv.pathIndex = Math.min(drv.pathIndex + 1, drv.path.length - 1);
          if (drv.pathIndex >= drv.path.length - 1) {
            drv.arrived = true;
            car.progress = 0;
            if (drv.leg === 'inbound' && drv.villaType) {
              car.parking = {
                lotKey: `${drv.homeX},${drv.homeY}`, slot: 0, phase: 'parking', progress: 0,
                seed: villaCarAppearance(drv.homeX, drv.homeY, siteTile(currentGrid, drv.homeX, drv.homeY)?.building.freeLot).seed,
              };
            } else {
              truckArrived = true; // 到达目的地门口：停靠淡出
            }
            break;
          }
          const nextPathTile = drv.path[drv.pathIndex + 1];
          const pathDir = getDirectionToTile(car.tileX, car.tileY, nextPathTile.x, nextPathTile.y);
          if (pathDir && pathDir !== car.direction) {
            car.direction = pathDir;
            resetLaneOffsetForTurn(car, pathDir);
          }
          continue;
        }

        // 自由道路格：格内沿曲线行进；路口格（多条边交汇）在直行与各转向分支里选一个能开进去的
        // （直行权重更高，转向各等权；无路可走时原地掉头沿来路反向驶回）
        if ((car.level ?? 0) === 0 && currentRoadNet && currentGrid[car.tileY]?.[car.tileX]?.roadEdgeId) {
          const ownerEdgeId = currentGrid[car.tileY][car.tileX].roadEdgeId;
          const chosen = pickFreeTileDirection(
            currentRoadNet,
            currentGrid,
            currentGridSize,
            car.tileX,
            car.tileY,
            car.direction as CarDirection,
            ownerEdgeId,
            0
          );
          if (chosen) {
            if (chosen !== car.direction) {
              // 路口转向：换到新方向对应的右侧车道偏移（不改变大小，仅重新随机取 4~6px）
              const baseLaneOffset = 4 + Math.random() * 2;
              const laneSign = (chosen === 'north' || chosen === 'east') ? 1 : -1;
              car.laneOffset = laneSign * baseLaneOffset;
            }
            car.direction = chosen;
          } else {
            // 单行尽头不能逆行，车辆在终点淡出。双向路则原地掉头。
            const reverse = getOppositeDirection(car.direction);
            if (!allowsRoadStep(currentGrid[newTileY][newTileX], currentGrid[newTileY - meta.step.y][newTileX - meta.step.x], reverse)) {
              car.fadeOut ??= CAR_FADE_OUT_SECONDS;
              car.progress = 0;
              break;
            }
            const straightExit = getFreeStraightExit(
              currentRoadNet,
              car.tileX,
              car.tileY,
              car.direction as CarDirection,
              ownerEdgeId
            ) ?? (car.direction as CarDirection);
            car.entryDir = getOppositeDirection(straightExit);
            car.direction = reverse;
          }
          continue;
        }

        // Pick next direction（按当前所在层：高架层只走高架同层与下匝道，匝道内强制直行）
        // 高架岔路优先沿用进格前预判好的出口方向（与绘制弧线保持一致）
        const plannedTurn = car.elevatedTurn;
        let nextDirection: CarDirection | null = null;
        if (
          car.level &&
          plannedTurn &&
          plannedTurn.x === car.tileX &&
          plannedTurn.y === car.tileY &&
          plannedTurn.entryDir === car.entryDir
        ) {
          const options = getVehicleDirectionOptionsAtLevel(currentGrid, currentGridSize, car.tileX, car.tileY, car.level ?? 0, undefined, currentRoadNet);
          if (options.includes(plannedTurn.exitDir)) nextDirection = plannedTurn.exitDir;
        }
        if (!nextDirection) {
          nextDirection = pickNextDirectionAtLevel(car.direction, currentGrid, currentGridSize, car.tileX, car.tileY, car.level ?? 0, currentRoadNet);
        }
        car.elevatedTurn = undefined;
        if (nextDirection) {
          if (nextDirection !== car.direction) {
            resetLaneOffsetForTurn(car, nextDirection);
          }
          car.direction = nextDirection;
        } else {
          // No preferred direction - just pick any lane-legal one
          const options = getVehicleDirectionOptionsAtLevel(currentGrid, currentGridSize, car.tileX, car.tileY, car.level ?? 0, undefined, currentRoadNet);
          if (options.length > 0) {
            const newDir = options[Math.floor(Math.random() * options.length)];
            car.direction = newDir;
            resetLaneOffsetForTurn(car, newDir);
          }
          // If no options, car will try again next frame (don't kill it)
        }
        // 新格若临近下一个高架岔路格，立即重新预判（支持连续岔路 / 同帧连续跨格）
        syncElevatedTurnPlan(car, currentGrid, currentGridSize, currentRoadNet);
      }
      
      // 持续预判前方高架岔路出口：进入岔路半格前就锁定方向，绘制与转向共用
      syncElevatedTurnPlan(car, currentGrid, currentGridSize, currentRoadNet);

      // 路缘下客及没有往返任务的旧车辆沿用短停淡出
      if (truckArrived) {
        car.unloadTimer = TRUCK_UNLOAD_FADE_SECONDS;
        updatedCars.push(car);
        continue;
      }

      // Keep the car alive unless it exceeded maxAge (handled at top of loop)
      updatedCars.push(car);
    }
    
    carsRef.current = updatedCars;

    // 停车场可视化：占用率上升时派车驶入并停好，下降时让车辆驶离（在车辆推进之后追加）
    updateParkingDynamics(delta, speedMultiplier, carsRef, currentGrid, currentGridSize, () => carIdRef.current++);
  }, [worldStateRef, carsRef, carIdRef, carSpawnTimerRef, spawnRandomCar, spawnDeliveryTruck, truckSpawnTimerRef, trafficLightTimerRef, signalsAt, isMobile, trainsRef, gridVersionRef, motorRoadCountCacheRef]);

  const updateBuses = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed, roadNet: currentRoadNet } = worldStateRef.current;

    if (!currentGrid || currentGridSize <= 0) {
      busesRef.current = [];
      return;
    }

    const speedMultiplier = speedMultiplierFor(currentSpeed);

    // 按路网规划固定公交线路（总站串联站牌的闭合环线）。没有线路就不发车。
    const lines = getBusLines();
    const signature = busLinesCacheRef.current.signature;
    if (lines.length === 0) {
      busesRef.current = [];
      appliedBusLineSignatureRef.current = signature;
      return;
    }
    // 线路因拆改道路/站点发生变化时，回收旧车，由调度按新线路重新发车
    if (appliedBusLineSignatureRef.current !== signature) {
      busesRef.current = [];
      appliedBusLineSignatureRef.current = signature;
    }

    // 配车：每条线路按长度配 1–4 辆（约每 22 格 1 辆 × 时段需求系数，高峰加密/深夜减班），
    // 总上限 MAX_BUSES / 移动端更低；有对向环线的线路按方向对半分车（双向对开）
    const maxBuses = isMobile ? MAX_BUSES_MOBILE : MAX_BUSES;
    const trafficHour = worldStateRef.current.clock?.hour ?? 12;
    const fleetSizes = busFleetSizes(lines, maxBuses, busDemandFactor(trafficHour));
    interface DirTarget { line: BusLine; dir: 1 | -1; target: number }
    const dirTargets: DirTarget[] = [];
    for (let i = 0; i < lines.length; i++) {
      const fleet = fleetSizes[i];
      if (fleet <= 0) continue;
      const line = lines[i];
      const canReverse = !!line.reversePath && !!line.reverseStopPathIndices;
      const fwd = canReverse ? Math.ceil(fleet / 2) : fleet;
      const rev = canReverse ? fleet - fwd : 0;
      if (fwd > 0) dirTargets.push({ line, dir: 1, target: fwd });
      if (rev > 0) dirTargets.push({ line, dir: -1, target: rev });
    }

    const countByDir = new Map<string, number>();
    const dirKey = (lineId: number, dir: 1 | -1) => `${lineId}:${dir}`;
    for (const bus of busesRef.current) {
      if (bus.lineId === undefined) continue;
      const k = dirKey(bus.lineId, bus.dir === -1 ? -1 : 1);
      countByDir.set(k, (countByDir.get(k) ?? 0) + 1);
    }

    // 发车调度：每条线每个方向未满编时，定时投放一辆（按间隔错峰）
    busSpawnTimerRef.current -= delta * speedMultiplier;
    if (busSpawnTimerRef.current <= 0) {
      const deficient = dirTargets.filter((t) => (countByDir.get(dirKey(t.line.id, t.dir)) ?? 0) < t.target);
      if (deficient.length > 0) {
        // 优先补齐缺口最大的（线路, 方向）
        deficient.sort((a, b) => {
          const ra = (countByDir.get(dirKey(a.line.id, a.dir)) ?? 0) / Math.max(1, a.target);
          const rb = (countByDir.get(dirKey(b.line.id, b.dir)) ?? 0) / Math.max(1, b.target);
          return ra - rb || a.line.id - b.line.id || b.dir - a.dir;
        });
        const target = deficient[0];
        const bus = spawnBusOnLine(target.line, undefined, target.dir);
        if (bus) {
          // 车队错峰发车：同一线路同一方向的后续车辆先在车场等待，按发车间隔依次驶出，
          // 避免多辆车同时涌上线路「串车」，也让沿途候车的乘客更快等到车。
          const already = countByDir.get(dirKey(target.line.id, target.dir)) ?? 0;
          if (already > 0 && target.target > 1) {
            const cycleSeconds = target.line.length / ((BUS_SPEED_MIN + BUS_SPEED_MAX) / 2);
            bus.stopTimer = (already * cycleSeconds) / target.target;
          }
          if (enterDepot(bus, busesRef.current, target.line.depot, true, bus.stopTimer)) busesRef.current.push(bus);
        }
        busSpawnTimerRef.current = deficient.length > 1
          ? 0.9
          : BUS_SPAWN_INTERVAL_MIN + Math.random() * (BUS_SPAWN_INTERVAL_MAX - BUS_SPAWN_INTERVAL_MIN);
      } else {
        busSpawnTimerRef.current = 1.5;
      }
    }

    const trafficTime = trafficLightTimerRef.current;
    const lightState = getTrafficLightState(trafficTime);
    const lineById = new Map(lines.map((l) => [l.id, l]));
    const updatedBuses: Bus[] = [];

    for (const bus of [...busesRef.current]) {
      const line = bus.lineId !== undefined ? lineById.get(bus.lineId) : undefined;
      if (!line) continue; // 线路取消：回收车辆

      // 保护：固定线路前方道路被拆改时，该车退出运营（线路签名变化会触发整体重排）
      const path = bus.path;
      const upcomingTile = bus.pathIndex + 1 < path.length ? path[bus.pathIndex + 1] : null;
      if (upcomingTile && !isRoadTile(currentGrid, currentGridSize, upcomingTile.x, upcomingTile.y)) {
        continue;
      }
      if (!isRoadTile(currentGrid, currentGridSize, bus.tileX, bus.tileY)) {
        continue;
      }

      bus.age += delta * speedMultiplier;
      if (bus.age > bus.maxAge) {
        continue;
      }

      if (advanceDepot(bus, delta * speedMultiplier)) {
        updatedBuses.push(bus);
        continue;
      }
      if (bus.stopTimer > 0) {
        if (speedMultiplier > 0) bus.waitingFor = undefined;
        bus.stopTimer -= delta * speedMultiplier;
        updatedBuses.push(bus);
        continue;
      }

      let waitingFor: Bus['waitingFor'];
      const meta = DIRECTION_META[bus.direction];
      const nextX = bus.tileX + meta.step.x;
      const nextY = bus.tileY + meta.step.y;
      const ahead = signalsAt(nextX, nextY);
      if (ahead && !signalsAt(bus.tileX, bus.tileY) &&
          !canProceedThroughIntersection(signalDirection(ahead, currentRoadNet, bus), lightState)) {
        waitingFor = 'signal';
      }

      if (!waitingFor) {
        if (isRailroadCrossing(currentGrid, currentGridSize, bus.tileX, bus.tileY)) {
          if (shouldStopAtCrossing(trainsRef.current, bus.tileX, bus.tileY) && bus.progress < 0.3) {
            waitingFor = 'rail';
          }
        }
        if (!waitingFor && bus.progress > 0.5 && isRailroadCrossing(currentGrid, currentGridSize, nextX, nextY)) {
          if (shouldStopAtCrossing(trainsRef.current, nextX, nextY)) {
            waitingFor = 'rail';
          }
        }
      }

      if (speedMultiplier > 0) bus.waitingFor = waitingFor;
      if (!waitingFor && upcomingTile) {
        // 自由道路格内沿曲线走：按路径长度换算 progress 增速
        const busTrav = currentRoadNet && currentGrid
          ? resolveFreeRoadTraversal(currentRoadNet, currentGrid, bus.tileX, bus.tileY, bus.entryDir, bus.direction)
          : null;
        bus.progress = advanceRoadProgress(bus.progress, bus.speed * delta * speedMultiplier, busTrav);
      }

      // 沿固定环线推进：进入站牌所在格自动停靠；回到车场后短暂休整再发下一圈
      while (bus.progress >= 1 && bus.pathIndex < path.length - 1) {
        bus.pathIndex++;
        bus.progress -= 1;
        const currentTile = path[bus.pathIndex];
        bus.tileX = currentTile.x;
        bus.tileY = currentTile.y;
        bus.entryDir = bus.direction;

        if (bus.pathIndex + 1 < path.length) {
          const nextTile = path[bus.pathIndex + 1];
          let dir = getDirectionToTile(bus.tileX, bus.tileY, nextTile.x, nextTile.y);
          // 自由道路：下一路径格正好在曲线出格方向时，按曲线出格方向出格
          if (currentRoadNet && currentGrid[bus.tileY]?.[bus.tileX]?.roadEdgeId && bus.entryDir) {
            const pick = pickFreeTileExit(
              currentRoadNet,
              bus.tileX,
              bus.tileY,
              bus.entryDir,
              currentGrid[bus.tileY][bus.tileX].roadEdgeId
            );
            if (pick) {
              const freeExit = pick.exitDir;
              const st = DIRECTION_META[freeExit].step;
              if (nextTile.x === bus.tileX + st.x && nextTile.y === bus.tileY + st.y) dir = freeExit;
            }
          }
          if (dir) {
            if (dir !== bus.direction) {
              const baseLaneOffset = 6 + Math.random() * 2.5;
              const laneSign = (dir === 'north' || dir === 'east') ? 1 : -1;
              bus.laneOffset = laneSign * baseLaneOffset;
            }
            bus.direction = dir;
          }
        }

        // 到站停靠（站牌所在路径下标）
        if (bus.stopPathIndices && bus.stopPathIndices.includes(bus.pathIndex)) {
          bus.progress = 0;
          bus.stopTimer = BUS_STOP_DURATION_MIN + Math.random() * (BUS_STOP_DURATION_MAX - BUS_STOP_DURATION_MIN);
          break;
        }
      }

      if (bus.pathIndex >= path.length - 1) {
        bus.progress = 0;
        if (!enterDepot(bus, busesRef.current, line.depot, false, 2.2 + Math.random() * 2)) {
          updatedBuses.push(bus);
          continue;
        }
        const depotTile = path[0];
        const firstTile = path[1] ?? depotTile;
        bus.tileX = depotTile.x;
        bus.tileY = depotTile.y;
        const dir = getDirectionToTile(depotTile.x, depotTile.y, firstTile.x, firstTile.y);
        if (dir) {
          bus.direction = dir;
          const baseLaneOffset = 6 + Math.random() * 2.5;
          const laneSign = (dir === 'north' || dir === 'east') ? 1 : -1;
          bus.laneOffset = laneSign * baseLaneOffset;
        }

      }

      updatedBuses.push(bus);
    }

    busesRef.current = updatedBuses;
  }, [worldStateRef, isMobile, busesRef, busSpawnTimerRef, spawnBusOnLine, getBusLines, trafficLightTimerRef, trainsRef, signalsAt]);


  const updatePedestrians = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed } = worldStateRef.current;
    
    if (!currentGrid || currentGridSize <= 0) {
      pedestriansRef.current = [];
      return;
    }
    
    const speedMultiplier = speedMultiplierFor(currentSpeed);
    
    // 行人的出生已全部交由城市生活调度器（cityLife/useCityLife）按真实出行生成：
    // 居民从自家门口出门、步行到工作/购物/学校/休闲目的地或去站台候车；这里只负责按状态机推进。
    const pedWeather: Weather = worldStateRef.current.clock?.weather ?? 'clear';
    
    // OPTIMIZED: Reuse array instead of spreading
    const allPedestrians = pedestriansRef.current;
    const updatedPedestrians: Pedestrian[] = [];
    
    // Pre-calculate traffic light state once per frame
    const trafficTime = trafficLightTimerRef.current;
    const lightState = getTrafficLightState(trafficTime);
    const pedestrianStopLine = 0.5;
    
    for (let i = 0; i < allPedestrians.length; i++) {
      const ped = allPedestrians[i];
      const previousProgress = ped.progress;
      
      // Use the new state machine for pedestrian updates
      const alive = updatePedestrianState(
        ped,
        delta,
        speedMultiplier,
        currentGrid,
        currentGridSize,
        allPedestrians,
        pedWeather,
        worldStateRef.current.roadNet,
        worldStateRef.current.checkout
      );
      
      if (!alive) {
        // 步道中途被拆除等原因使行程终止时，下一次调度一并释放停放车辆。
        if (ped.vehicleHandoff && ped.journey) ped.journey.returnScheduled = false;
        continue;
      }

      // 仅拦住本帧抵达停止线或正在等灯的行人，变灯时已过线的人继续通行。
      if (speedMultiplier > 0) ped.waitingFor = undefined;
      if (ped.state === 'walking' && previousProgress <= pedestrianStopLine && ped.progress >= pedestrianStopLine &&
          ped.id % 5 !== 0 && !canProceedThroughIntersection(ped.direction, lightState)) {
        const nextTile = ped.path[ped.pathIndex + 1];
        if (nextTile && countSignalRoadConnections(currentGrid, currentGridSize, nextTile.x, nextTile.y) >= 3) {
          ped.progress = pedestrianStopLine;
          ped.walkOffset = 0; // 站立帧
          if (speedMultiplier > 0) ped.waitingFor = 'signal';
        }
      }
      updatedPedestrians.push(ped);
    }
    
    pedestriansRef.current = updatedPedestrians;
  }, [worldStateRef, pedestriansRef, trafficLightTimerRef]);

  return {
    spawnCrimeIncidents,
    updateCrimeIncidents,
    spawnAccidentIncidents,
    updateAccidentIncidents,
    dispatchEmergencyVehicle,
    updateEmergencyDispatch,
    updateEmergencyVehicles,
    updateCars,
    updateBuses,
    updatePedestrians,
  };
}
