import { speedMultiplierFor } from './speedMultiplier';
import React, { useCallback, useRef } from 'react';
import { Bus, Car, CarDirection, EmergencyVehicle, EmergencyVehicleType, Pedestrian, WorldRenderState, TILE_WIDTH, TILE_HEIGHT } from './types';
import { BUS_MIN_ZOOM, BUS_SPEED_MAX, BUS_SPEED_MIN, BUS_SPAWN_INTERVAL_MAX, BUS_SPAWN_INTERVAL_MIN, BUS_STOP_DURATION_MAX, BUS_STOP_DURATION_MIN, CAR_COLORS, CAR_MIN_ZOOM, CAR_MIN_ZOOM_MOBILE, DIRECTION_META, MAX_BUSES, MAX_BUSES_MOBILE, PEDESTRIAN_MIN_ZOOM, PEDESTRIAN_MIN_ZOOM_MOBILE, VEHICLE_FAR_ZOOM_THRESHOLD } from './constants';
import { isRoadTile, getDirectionOptions, pickNextDirection, findPathOnRoads, findPathForMode, getDirectionToTile, gridToScreen, blocksVehicleGateEntry, getGateLaneFactor } from './utils';
import { findStations, findFires, SPORTS_TYPES, ACTIVE_RECREATION_TYPES } from './gridFinders';
import { busLineSignature, busFleetSizes, planBusLines, type BusLine } from '@/games/isocity/transit/busNetwork';
import { drawPedestrians as drawPedestriansUtil } from './drawPedestrians';
import type { BuildingOccluder } from './buildingOcclusion';
import { BuildingType, Tile } from '@/types/game';
import {
  getTrafficLightState,
  canProceedThroughIntersection,
  TRAFFIC_LIGHT_TIMING,
  countSignalRoadConnections,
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
  drawParkingVehicles,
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
  MAX_AMBULANCES_PER_HOSPITAL,
  accidentSceneSeconds,
  accidentSpawnChance,
  pickAccidentSeverity,
  reportAccidentOutcome,
  type AccidentIncident,
} from '@/games/isocity/realism/accidents';
import { updatePedestrianState } from './pedestrianSystem';
import type { Weather } from '@/games/isocity/types/realism';
import { drawBusSprite, drawCarSprite, drawTruckSprite, drawEmergencyVehicleSprite } from './sprites/vehicleSprites';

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

/** 从 (x, y) 沿 direction 走一步是否会驶出地图 */
export function isOutwardStep(direction: CarDirection, x: number, y: number, gridSize: number): boolean {
  const step = DIRECTION_META[direction].step;
  const nx = x + step.x;
  const ny = y + step.y;
  return nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize;
}

/** 在边界格上挑一个朝地图外的方向 */
function pickOutwardDirection(x: number, y: number, gridSize: number): CarDirection | null {
  const dirs: CarDirection[] = ['north', 'south', 'east', 'west'];
  const outward = dirs.filter(d => isOutwardStep(d, x, y, gridSize));
  if (outward.length === 0) return null;
  return outward[Math.floor(Math.random() * outward.length)];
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
  const boundary = collectBoundaryRoads(grid, gridSize);
  if (boundary.length === 0) return null;
  boundary.sort(
    (a, b) =>
      Math.abs(a.x - fromX) + Math.abs(a.y - fromY) - (Math.abs(b.x - fromX) + Math.abs(b.y - fromY))
  );
  const attempts = Math.min(boundary.length, 5);
  for (let i = 0; i < attempts; i++) {
    const target = boundary[i];
    const path = findPathOnRoads(grid, gridSize, fromX, fromY, target.x, target.y);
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
function applyExitDirection(car: Car, x: number, y: number, gridSize: number): void {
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
    ? pickOutwardDirection(x, y, gridSize)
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
  /** 建筑层每次重绘时记录的精灵遮挡表，供行人/进场车辆正确参与前后遮挡 */
  buildingOccludersRef: React.MutableRefObject<BuildingOccluder[]>;
  trafficLightTimerRef: React.MutableRefObject<number>;
  trainsRef: React.MutableRefObject<TrainForCrossing[]>;
}

export interface VehicleSystemState {
  worldStateRef: React.MutableRefObject<WorldRenderState>;
  gridVersionRef: React.MutableRefObject<number>;
  cachedRoadTileCountRef: React.MutableRefObject<{ count: number; gridVersion: number }>;
  // PERF: Pre-computed intersection map to avoid repeated getDirectionOptions() calls per-car per-frame
  cachedIntersectionMapRef: React.MutableRefObject<{ map: Map<number, boolean>; gridVersion: number }>;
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

/** 已建成、未废弃且通电的医院才能派出救护车 */
function isHospitalOperational(building: Tile['building'] | undefined): boolean {
  if (!building || building.abandoned) return false;
  if (building.constructionProgress !== undefined && building.constructionProgress < 100) return false;
  if (building.powered === false) return false;
  return true;
}

// 医院可有多个出入口。只从紧贴占地的道路发车，不能跨过空地或选择孤立的道路。
function ambulancePath(
  grid: Tile[][], size: number, hospitalX: number, hospitalY: number, targetX: number, targetY: number
): EmergencyVehicle['path'] | null {
  if (grid[hospitalY]?.[hospitalX]?.building.type !== 'hospital' || !isRoadTile(grid, size, targetX, targetY)) return null;
  const { width, height } = getBuildingSize('hospital');
  let best: EmergencyVehicle['path'] | null = null;
  for (let y = hospitalY - 1; y <= hospitalY + height; y++) {
    for (let x = hospitalX - 1; x <= hospitalX + width; x++) {
      const outsideX = x < hospitalX || x >= hospitalX + width;
      const outsideY = y < hospitalY || y >= hospitalY + height;
      if (outsideX === outsideY || !isRoadTile(grid, size, x, y)) continue;
      if (best && Math.abs(x - targetX) + Math.abs(y - targetY) + 1 >= best.length) continue;
      const path = findPathOnRoads(grid, size, x, y, targetX, targetY);
      if (path && (!best || path.length < best.length)) best = path;
    }
  }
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
    buildingOccludersRef,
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
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return false;
    // Cars have a limited lifespan - shorter on mobile to reduce crowding
    const carMaxAge = isMobile 
      ? 25 + Math.random() * 15   // 25-40 seconds on mobile
      : 45 + Math.random() * 30; // 45-75 seconds on desktop

    const boundary = collectBoundaryRoads(currentGrid, currentGridSize);
    for (let attempt = 0; attempt < 8 && boundary.length > 0; attempt++) {
      const tile = boundary[Math.floor(Math.random() * boundary.length)];
      const options = getDirectionOptions(currentGrid, currentGridSize, tile.x, tile.y)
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

  /** 配送货车：从仓库/物流中心沿路网驶向商业（补货）或工业（原料），到达即卸货消失 */
  const spawnDeliveryTruck = useCallback((): boolean => {
    const { grid: currentGrid, gridSize: currentGridSize, clock } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return false;
    // 配送时段（数据层 5-11/13-17 生成，画面放宽演出窗口）
    const hour = clock?.hour ?? 12;
    if (hour < 5 || hour >= 19) return false;

    const depots: { x: number; y: number }[] = [];
    const shops: { x: number; y: number }[] = [];
    const industrial: { x: number; y: number }[] = [];
    for (let y = 0; y < currentGridSize; y++) {
      for (let x = 0; x < currentGridSize; x++) {
        const type = currentGrid[y][x]?.building.type;
        if (type === 'warehouse' || type === 'logistics_center') depots.push({ x, y });
        else if (COMMERCIAL_SET.has(type)) shops.push({ x, y });
        else if (INDUSTRIAL_SET.has(type)) industrial.push({ x, y });
      }
    }
    if (depots.length === 0 || (shops.length === 0 && industrial.length === 0)) return false;

    const depot = depots[Math.floor(Math.random() * depots.length)];
    const pool = Math.random() < 0.6 ? shops : industrial;
    const list = pool.length > 0 ? pool : (shops.length > 0 ? shops : industrial);
    const dest = list[Math.floor(Math.random() * list.length)];
    const path = findPathOnRoads(currentGrid, currentGridSize, depot.x, depot.y, dest.x, dest.y);
    if (!path || path.length < 2) return false;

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
      maxAge: 150, // 兜底：异常滞留时自然淘汰
      color: TRUCK_COLORS[Math.floor(Math.random() * TRUCK_COLORS.length)],
      laneOffset: laneSign * (4 + Math.random() * 2),
      freight: { path, pathIndex: 0 },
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

  /** 在指定线路的某个路径下标处投入一辆公交车（绑定 lineId，沿固定环线循环） */
  const spawnBusOnLine = useCallback((line: BusLine, startIndex?: number): Bus | null => {
    if (!line.path || line.path.length < 3) return null;
    const cycle = line.path.length - 1; // 首尾同一格（车场），有效循环长度
    // 默认从车场（下标 0）发车：公交从总站驶出，不再在线路中段凭空出现
    const startIdx = startIndex !== undefined
      ? ((startIndex % cycle) + cycle) % cycle
      : 0;
    const startTile = line.path[startIdx];
    const nextTile = line.path[Math.min(line.path.length - 1, startIdx + 1)];
    let direction: CarDirection = 'south';
    const dir = getDirectionToTile(startTile.x, startTile.y, nextTile.x, nextTile.y);
    if (dir) direction = dir;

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
      path: line.path,
      pathIndex: startIdx,
      stopTimer: 0,
      stops: line.stops.map((s) => ({ x: s.roadX, y: s.roadY })),
      lineId: line.id,
      lineName: line.name,
      stopPathIndices: line.stopPathIndices,
      riders: [],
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

    for (let y = 0; y < currentGridSize; y++) {
      for (let x = 0; x < currentGridSize; x++) {
        const tile = currentGrid[y][x];
        const isBuilding = tile.building.type !== 'grass' &&
            tile.building.type !== 'water' &&
            !isRoadType(tile.building.type) &&
            tile.building.type !== 'bridge' &&
            tile.building.type !== 'tree' &&
            tile.building.type !== 'empty';
        const hasActivity = tile.building.population > 0 || tile.building.jobs > 0;

        if (isBuilding && hasActivity) {
          const policeCoverage = state.services.police[y]?.[x] || 0;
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
      : findPathOnRoads(currentGrid, currentGridSize, stationX, stationY, targetX, targetY));
    if (!path || path.length === 0) return null;

    const startTile = path[0];
    let direction: CarDirection = 'south';
    
    if (path.length >= 2) {
      const nextTile = path[1];
      const dir = getDirectionToTile(startTile.x, startTile.y, nextTile.x, nextTile.y);
      if (dir) direction = dir;
    }

    const vehicleId = emergencyVehicleIdRef.current++;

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
    });

    return vehicleId;
  }, [worldStateRef, emergencyVehiclesRef, emergencyVehicleIdRef]);

  const updateEmergencyDispatch = useCallback(() => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0 || currentSpeed === 0) return;

    const vehicles = emergencyVehiclesRef.current;

    // 消防出警：按建筑规模决定需要的消防车数量；选「已建成」且在编车辆未满、路程最近的消防局
    const fires = findFiresCallback();
    if (fires.length > 0) {
      const stations = findStationsCallback('fire_station').filter((station) =>
        isFireStationOperational(currentGrid[station.y]?.[station.x]?.building)
      );

      for (const fire of fires) {
        const tile = currentGrid[fire.y]?.[fire.x];
        if (!tile) continue;

        const demand = fireTruckDemand(getBuildingSize(tile.building.type));
        let need = demand - countAssignedTrucks(vehicles, fire.x, fire.y);

        while (need > 0) {
          let bestStation: { x: number; y: number } | null = null;
          let bestPath: { x: number; y: number }[] | null = null;
          let bestLength = Infinity;

          for (const station of stations) {
            if (countStationVehicles(vehicles, 'fire_truck', station.x, station.y) >= MAX_TRUCKS_PER_STATION) continue;
            const manhattan = Math.abs(station.x - fire.x) + Math.abs(station.y - fire.y);
            if (manhattan >= bestLength) continue;
            const path = findPathOnRoads(currentGrid, currentGridSize, station.x, station.y, fire.x, fire.y);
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
        isHospitalOperational(currentGrid[hospital.y]?.[hospital.x]?.building)
      );

      for (const [, acc] of pendingAccidents) {
        if (!isRoadTile(currentGrid, currentGridSize, acc.x, acc.y)) continue;
        let bestStation: { x: number; y: number } | null = null;
        let bestPath: { x: number; y: number }[] | null = null;
        let bestLength = Infinity;

        for (const hospital of hospitals) {
          if (countStationVehicles(vehicles, 'ambulance', hospital.x, hospital.y) >= MAX_AMBULANCES_PER_HOSPITAL) continue;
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
      isPoliceStationOperational(currentGrid[station.y]?.[station.x]?.building)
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
        const path = findPathOnRoads(currentGrid, currentGridSize, station.x, station.y, crime.x, crime.y);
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

    const releaseAccidentIncident = (vehicle: EmergencyVehicle) => {
      if (vehicle.type !== 'ambulance') return;
      const acc = activeAccidentsRef.current.get(`${vehicle.targetX},${vehicle.targetY}`);
      if (acc && acc.vehicleId === vehicle.id) {
        acc.vehicleId = null;
      }
    };

    // 按当前路网归队。若已在门口或站点不可达，直接收队。
    const sendHome = (vehicle: EmergencyVehicle): boolean => {
      const returnPath = vehicle.type === 'ambulance'
        ? ambulancePath(currentGrid, currentGridSize, vehicle.stationX, vehicle.stationY, vehicle.tileX, vehicle.tileY)?.reverse()
        : findPathOnRoads(currentGrid, currentGridSize, vehicle.tileX, vehicle.tileY, vehicle.stationX, vehicle.stationY);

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

      // 消防车每帧先撤销上一帧的压制登记；只有仍在喷水的车会在下面重新登记
      if (vehicle.type === 'fire_truck') {
        clearTruckFireSuppression(vehicle.id);
      }
      
      if (vehicle.state === 'responding') {
        if (vehicle.type === 'fire_truck') {
          const targetTile = currentGrid[vehicle.targetY]?.[vehicle.targetX];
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

        if (vehicle.type === 'ambulance') {
          if (vehicle.tileX !== vehicle.targetX || vehicle.tileY !== vehicle.targetY ||
              !isRoadTile(currentGrid, currentGridSize, vehicle.tileX, vehicle.tileY)) {
            releaseAccidentIncident(vehicle);
            continue;
          }

          vehicle.respondTime += delta * speedMultiplier;
          const sceneKey = `${vehicle.targetX},${vehicle.targetY}`;
          const acc = activeAccidentsRef.current.get(sceneKey);
          if (!acc || acc.vehicleId !== vehicle.id) {
            // 事故已自行撤除（轻微剐蹭挪车）：直接归队
            if (sendHome(vehicle)) updatedVehicles.push(vehicle);
            continue;
          }

          if (vehicle.respondTime >= accidentSceneSeconds(acc.severity)) {
            // 现场处置完毕：伤员送医，事故现场撤除，上报模拟层结算
            reportAccidentOutcome({
              kind: 'handled',
              severity: acc.severity,
              x: acc.x,
              y: acc.y,
              responseSeconds: (acc.dispatchSeconds ?? 0) + vehicle.respondTime,
            });
            activeAccidentsRef.current.delete(sceneKey);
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
        releaseAccidentIncident(vehicle);
        continue;
      }

      if (vehicle.tileX < 0 || vehicle.tileX >= currentGridSize ||
          vehicle.tileY < 0 || vehicle.tileY >= currentGridSize) {
        releaseCrimeIncident(vehicle);
        releaseAccidentIncident(vehicle);
        continue;
      }

      // 途中拆掉事故道路时立即解除绑定，恢复自清倒计时。
      if (vehicle.type === 'ambulance' && vehicle.state === 'dispatching' &&
          !isRoadTile(currentGrid, currentGridSize, vehicle.targetX, vehicle.targetY)) {
        releaseAccidentIncident(vehicle);
        if (sendHome(vehicle)) updatedVehicles.push(vehicle);
        continue;
      }

      // 消防车在途时若火已被扑灭或建筑被拆，直接掉头归队
      if (vehicle.type === 'fire_truck' && vehicle.state === 'dispatching') {
        const targetTile = currentGrid[vehicle.targetY]?.[vehicle.targetX];
        if (!targetTile?.building.onFire) {
          if (sendHome(vehicle)) updatedVehicles.push(vehicle);
          continue;
        }
      }
      
      vehicle.progress += vehicle.speed * delta * speedMultiplier;
      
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
        releaseAccidentIncident(vehicle);
        continue;
      }

      updatedVehicles.push(vehicle);
    }

    emergencyVehiclesRef.current = updatedVehicles;
  }, [worldStateRef, emergencyVehiclesRef, emergencyDispatchTimerRef, updateEmergencyDispatch, activeCrimeIncidentsRef, activeAccidentsRef]);

  // Helper to check if a tile is an intersection (3+ connections)
  // PERF: Use cached intersection map to avoid repeated O(n) getDirectionOptions() calls per-car per-frame
  const isIntersection = useCallback((grid: Tile[][], gridSize: number, x: number, y: number): boolean => {
    if (!isRoadTile(grid, gridSize, x, y)) return false;
    
    // Check if cache is valid for current grid version
    const currentVersion = gridVersionRef.current;
    if (cachedIntersectionMapRef.current.gridVersion !== currentVersion) {
      // Rebuild the intersection cache for the entire grid
      const newMap = new Map<number, boolean>();
      for (let cy = 0; cy < gridSize; cy++) {
        for (let cx = 0; cx < gridSize; cx++) {
          if (isRoadTile(grid, gridSize, cx, cy)) {
            const options = getDirectionOptions(grid, gridSize, cx, cy);
            newMap.set(cy * gridSize + cx, options.length >= 3);
          }
        }
      }
      cachedIntersectionMapRef.current = { map: newMap, gridVersion: currentVersion };
    }
    
    // O(1) lookup from cache
    const key = y * gridSize + x;
    return cachedIntersectionMapRef.current.map.get(key) ?? false;
  }, [gridVersionRef, cachedIntersectionMapRef]);

  const updateCars = useCallback((delta: number, roaming = false) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed, zoom: currentZoom } = worldStateRef.current;

    // 同步停车场列表与模拟占用率（网格/停车状态未变时是 O(1) 引用比较）
    syncParkingVisuals(
      currentGrid,
      currentGridSize,
      gridVersionRef.current,
      worldStateRef.current.parking ?? null
    );
    
    // Clear cars if zoomed out too far (use mobile threshold on mobile for better perf)
    // Also use far zoom threshold for desktop when very zoomed out (for large maps)
    const carMinZoom = isMobile ? CAR_MIN_ZOOM_MOBILE : CAR_MIN_ZOOM;
    const effectiveMinZoom = Math.max(carMinZoom, VEHICLE_FAR_ZOOM_THRESHOLD);
    // The 3D camera has its own distance, independent of the last map zoom.
    // 缩得太小时只暂停推进（车辆隐藏、保留原位），放大回来不会整批消失又重新刷出来
    if (!roaming && currentZoom < effectiveMinZoom) {
      return;
    }
    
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
    // 路网观感车流约一半由过境车承担，其余由居民自驾/停车/配送填充
    const throughTarget = Math.max(isMobile ? 2 : 5, Math.floor(baseMaxCars * ambient * 0.5));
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
    if (truckSpawnTimerRef.current <= 0) {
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
      const key = car.tileY * currentGridSize + car.tileX;
      if (!carsByTile.has(key)) carsByTile.set(key, []);
      carsByTile.get(key)!.push(car);
    }
    
    const updatedCars: Car[] = [];
    for (const car of [...carsRef.current]) {
      // 停车场相关车辆：沿路径驶向停车场 / 进出车位动画，使用独立的推进逻辑
      if (car.parking) {
        if (advanceParkingCar(car, delta * speedMultiplier, currentGrid, currentGridSize)) {
          updatedCars.push(car);
        }
        continue;
      }
      // 到店卸货的配送货车：原地停靠并淡出，随后离场（不瞬间消失）
      if (car.unloadTimer !== undefined) {
        car.unloadTimer -= delta * speedMultiplier;
        if (car.unloadTimer <= 0) continue;
        updatedCars.push(car);
        continue;
      }
      // Update car age
      car.age += delta * speedMultiplier;

      // 路网内部出生的车短暂淡入（从地图边缘驶入的车没有这一步）
      if (car.fadeIn !== undefined && car.fadeIn < 1) {
        car.fadeIn = Math.min(1, car.fadeIn + delta * speedMultiplier * 2.5);
      }

      // 寿命到期：不再原地删除——先规划去地图边缘的出城路线驶离；
      // 路网不通边界时短暂淡出，避免在路中间凭空消失。
      if (car.freight) {
        if (car.age > car.maxAge) continue; // 配送卡车兜底回收（正常到达目的地即卸货离场）
      } else if (car.driver) {
        // 居民自驾：正常到达目的地会停靠淡出；超时兜底同样淡出回收
        if (car.age > car.maxAge && car.fadeOut === undefined) car.fadeOut = CAR_FADE_OUT_SECONDS;
      } else if (car.age > car.maxAge && !car.exit && car.fadeOut === undefined) {
        // 先让车把当前这一格开完：优先从下一格开始规划出城路线，避免在格中突然掉头
        const step = DIRECTION_META[car.direction].step;
        const aheadX = car.tileX + step.x;
        const aheadY = car.tileY + step.y;
        const aheadIsRoad = isRoadTile(currentGrid, currentGridSize, aheadX, aheadY);
        let exitPath = aheadIsRoad ? findCarExitPath(currentGrid, currentGridSize, aheadX, aheadY) : null;
        const startsAtAhead = exitPath !== null;
        if (!exitPath) {
          exitPath = findCarExitPath(currentGrid, currentGridSize, car.tileX, car.tileY);
        }
        if (exitPath) {
          car.exit = { path: exitPath, pathIndex: 0 };
          if (!startsAtAhead) {
            // 需要从当前格掉头：对齐车头方向（与原掉头逻辑一致，回到格内起点）
            const dirBefore = car.direction;
            applyExitDirection(car, car.tileX, car.tileY, currentGridSize);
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
      const onRoad = isRoadTile(currentGrid, currentGridSize, car.tileX, car.tileY);
      if (!onRoad) {
        let relocated = false;
        for (let r = 1; r <= 8 && !relocated; r++) {
          for (let dy = -r; dy <= r && !relocated; dy++) {
            for (let dx = -r; dx <= r && !relocated; dx++) {
              if (Math.abs(dx) === r || Math.abs(dy) === r) {
                const nx = car.tileX + dx;
                const ny = car.tileY + dy;
                if (isRoadTile(currentGrid, currentGridSize, nx, ny)) {
                  car.tileX = nx;
                  car.tileY = ny;
                  car.progress = 0.5;
                  const opts = getDirectionOptions(currentGrid, currentGridSize, nx, ny);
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
        // 居民自驾脚下道路被拆改：通勤路线作废，短暂淡出回收
        if (car.driver) {
          car.driver = undefined;
          car.fadeOut = CAR_FADE_OUT_SECONDS;
        }
      }
      
      // Check if approaching an intersection with red light
      // Only stop BEFORE entering the intersection, never while inside it
      let shouldStop = false;
      
      const meta = DIRECTION_META[car.direction];
      const nextX = car.tileX + meta.step.x;
      const nextY = car.tileY + meta.step.y;
      const currentIsIntersection = isIntersection(currentGrid, currentGridSize, car.tileX, car.tileY);
      const nextIsIntersection = isIntersection(currentGrid, currentGridSize, nextX, nextY);
      
      // If we're NOT in an intersection and the next tile IS an intersection
      if (!currentIsIntersection && nextIsIntersection) {
        // Check immediately and stop well before the intersection
        if (!canProceedThroughIntersection(car.direction, lightState)) {
          shouldStop = true;
        }
      }
      
      // Check for railroad crossing ahead
      // Stop if approaching a crossing with a train nearby
      if (!shouldStop) {
        const trains = trainsRef.current;
        
        // Check current tile (if we're about to enter a crossing)
        if (isRailroadCrossing(currentGrid, currentGridSize, car.tileX, car.tileY)) {
          // We're on a crossing - check if a train is approaching/occupying it
          if (shouldStopAtCrossing(trains, car.tileX, car.tileY)) {
            // If we're early in crossing, stop immediately
            if (car.progress < 0.3) {
              shouldStop = true;
            }
            // Otherwise, keep moving through to clear the crossing
          }
        }
        
        // Check next tile (approaching a crossing)
        if (!shouldStop && car.progress > 0.5 && isRailroadCrossing(currentGrid, currentGridSize, nextX, nextY)) {
          if (shouldStopAtCrossing(trains, nextX, nextY)) {
            shouldStop = true;
          }
        }
      }
      
      // Check for car ahead - efficient spatial lookup
      // Only check cars going the SAME direction (same lane)
      if (!shouldStop) {
        // Check same tile for car ahead in same lane
        // PERF: Use numeric key lookup
        const sameTileCars = carsByTile.get(car.tileY * currentGridSize + car.tileX) || [];
        for (const other of sameTileCars) {
          if (other.id === car.id) continue;
          // Same direction (same lane) and ahead of us
          if (other.direction === car.direction && other.progress > car.progress) {
            const gap = other.progress - car.progress;
            if (gap < 0.25) {
              shouldStop = true;
              break;
            }
          }
        }
        
        // Check next tile for car in same lane we might hit
        if (!shouldStop && car.progress > 0.7) {
          // PERF: Use numeric key lookup
          const nextTileCars = carsByTile.get(nextY * currentGridSize + nextX) || [];
          for (const other of nextTileCars) {
            // Only stop for cars going same direction (same lane)
            if (other.direction === car.direction && other.progress < 0.3) {
              shouldStop = true;
              break;
            }
          }
        }
      }
      
      if (!shouldStop) {
        // 车速响应数据层 BPR 拥堵：路段实际速度越低，画面推进越慢（0.3~1 夹逼）
        const congestion = segmentSpeedRatio(worldStateRef.current.roadStates, car.tileX, car.tileY);
        car.progress += car.speed * congestion * delta * speedMultiplier;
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
        
        // Check if next tile is a valid road（门道还须沿门洞通道轴向驶入，横穿门柱视为此路不通）
        if (!isRoadTile(currentGrid, currentGridSize, newTileX, newTileY) ||
            blocksVehicleGateEntry(currentGrid, currentGridSize, newTileX, newTileY, car.direction)) {
          // 出城途中前路被拆改：不再找路，短暂淡出后回收
          if (car.exit) {
            car.exit = undefined;
            car.fadeOut = CAR_FADE_OUT_SECONDS;
            car.progress = 0.5;
            break;
          }
          // 居民自驾途中前路被拆改：通勤路线作废，短暂淡出后回收
          if (car.driver) {
            car.driver = undefined;
            car.fadeOut = CAR_FADE_OUT_SECONDS;
            car.progress = 0.5;
            break;
          }
          // Can't move forward - turn around on current tile
          const options = getDirectionOptions(currentGrid, currentGridSize, car.tileX, car.tileY);
          if (options.length > 0) {
            // Pick any valid direction (preferring not the one we were going)
            const otherOptions = options.filter(d => d !== car.direction);
            const newDir = otherOptions.length > 0 
              ? otherOptions[Math.floor(Math.random() * otherOptions.length)]
              : options[Math.floor(Math.random() * options.length)];
            car.direction = newDir;
            car.progress = 0.1;
            const baseLaneOffset = 4 + Math.random() * 2;
            const laneSign = (newDir === 'north' || newDir === 'east') ? 1 : -1;
            car.laneOffset = laneSign * baseLaneOffset;
          } else {
            // No options at all - just stop and wait (maybe road will be rebuilt)
            car.progress = 0.5;
          }
          break;
        }
        
        // Move to the new tile
        car.tileX = newTileX;
        car.tileY = newTileY;
        car.progress -= 1;

        // 出城车辆：沿固定路线驶向边界格，到达边界后改朝城外行驶
        if (car.exit) {
          applyExitDirection(car, car.tileX, car.tileY, currentGridSize);
          continue;
        }

        // 货运卡车沿固定路径行驶：按路径取向下格，到终点卸货消失
        if (car.freight) {
          car.freight.pathIndex = Math.min(car.freight.pathIndex + 1, car.freight.path.length - 1);
          if (car.freight.pathIndex >= car.freight.path.length - 1) {
            truckArrived = true; // 到达目的地（卸货），车辆退出画面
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
            truckArrived = true; // 到达目的地门口：停靠淡出
            break;
          }
          const nextPathTile = drv.path[drv.pathIndex + 1];
          const pathDir = getDirectionToTile(car.tileX, car.tileY, nextPathTile.x, nextPathTile.y);
          if (pathDir && pathDir !== car.direction) {
            car.direction = pathDir;
            const baseLaneOffset = 4 + Math.random() * 2;
            const laneSign = (pathDir === 'north' || pathDir === 'east') ? 1 : -1;
            car.laneOffset = laneSign * baseLaneOffset;
          }
          continue;
        }

        // Pick next direction
        const nextDirection = pickNextDirection(car.direction, currentGrid, currentGridSize, car.tileX, car.tileY);
        if (nextDirection) {
          if (nextDirection !== car.direction) {
            const baseLaneOffset = 4 + Math.random() * 2;
            const laneSign = (nextDirection === 'north' || nextDirection === 'east') ? 1 : -1;
            car.laneOffset = laneSign * baseLaneOffset;
          }
          car.direction = nextDirection;
        } else {
          // No preferred direction - just pick any valid one
          const options = getDirectionOptions(currentGrid, currentGridSize, car.tileX, car.tileY);
          if (options.length > 0) {
            const newDir = options[Math.floor(Math.random() * options.length)];
            car.direction = newDir;
            const baseLaneOffset = 4 + Math.random() * 2;
            const laneSign = (newDir === 'north' || newDir === 'east') ? 1 : -1;
            car.laneOffset = laneSign * baseLaneOffset;
          }
          // If no options, car will try again next frame (don't kill it)
        }
      }
      
      // 到达目的地的货车：到店卸货，原地停靠淡出后离场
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
  }, [worldStateRef, carsRef, carIdRef, carSpawnTimerRef, spawnRandomCar, spawnDeliveryTruck, truckSpawnTimerRef, trafficLightTimerRef, isIntersection, isMobile, trainsRef, gridVersionRef, motorRoadCountCacheRef]);

  const updateBuses = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed, zoom: currentZoom } = worldStateRef.current;

    // 缩得太小时暂停推进并隐藏（不销毁车辆）：放大回来公交仍在原线路原位
    if (currentZoom < BUS_MIN_ZOOM) {
      return;
    }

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

    // 配车：每条线路按长度配 1–3 辆（约每 22 格 1 辆），总上限 MAX_BUSES / 移动端更低
    const maxBuses = isMobile ? MAX_BUSES_MOBILE : MAX_BUSES;
    const fleetSizes = busFleetSizes(lines, maxBuses);
    const targetByLine = new Map<number, number>();
    for (let i = 0; i < lines.length; i++) {
      if (fleetSizes[i] > 0) targetByLine.set(lines[i].id, fleetSizes[i]);
    }

    const countByLine = new Map<number, number>();
    for (const bus of busesRef.current) {
      if (bus.lineId === undefined) continue;
      countByLine.set(bus.lineId, (countByLine.get(bus.lineId) ?? 0) + 1);
    }

    // 发车调度：每条线未满编时，定时投放一辆（按间隔错峰）
    busSpawnTimerRef.current -= delta * speedMultiplier;
    if (busSpawnTimerRef.current <= 0) {
      const deficient = lines.filter((line) => (countByLine.get(line.id) ?? 0) < (targetByLine.get(line.id) ?? 0));
      if (deficient.length > 0) {
        // 优先补齐缺口最大的线路（配车完成度最低）
        deficient.sort((a, b) => {
          const ra = (countByLine.get(a.id) ?? 0) / Math.max(1, targetByLine.get(a.id) ?? 1);
          const rb = (countByLine.get(b.id) ?? 0) / Math.max(1, targetByLine.get(b.id) ?? 1);
          return ra - rb || a.id - b.id;
        });
        const line = deficient[0];
        const bus = spawnBusOnLine(line);
        if (bus) {
          // 车队错峰发车：同一条线路的后续车辆先在车场等待，按发车间隔依次驶出，
          // 避免多辆车同时涌上线路「串车」，也让沿途候车的乘客更快等到车。
          const fleet = targetByLine.get(line.id) ?? 1;
          const already = countByLine.get(line.id) ?? 0;
          if (already > 0 && fleet > 1) {
            const cycleSeconds = line.length / ((BUS_SPEED_MIN + BUS_SPEED_MAX) / 2);
            bus.stopTimer = (already * cycleSeconds) / fleet;
          }
          busesRef.current.push(bus);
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
      if (!upcomingTile || !isRoadTile(currentGrid, currentGridSize, upcomingTile.x, upcomingTile.y)) {
        continue;
      }
      if (!isRoadTile(currentGrid, currentGridSize, bus.tileX, bus.tileY)) {
        continue;
      }

      bus.age += delta * speedMultiplier;
      if (bus.age > bus.maxAge) {
        continue;
      }

      if (bus.stopTimer > 0) {
        bus.stopTimer -= delta * speedMultiplier;
        updatedBuses.push(bus);
        continue;
      }

      let shouldStop = false;
      const meta = DIRECTION_META[bus.direction];
      const nextX = bus.tileX + meta.step.x;
      const nextY = bus.tileY + meta.step.y;
      const currentIsIntersection = isIntersection(currentGrid, currentGridSize, bus.tileX, bus.tileY);
      const nextIsIntersection = isIntersection(currentGrid, currentGridSize, nextX, nextY);

      if (!currentIsIntersection && nextIsIntersection) {
        if (!canProceedThroughIntersection(bus.direction, lightState)) {
          shouldStop = true;
        }
      }

      if (!shouldStop) {
        if (isRailroadCrossing(currentGrid, currentGridSize, bus.tileX, bus.tileY)) {
          if (shouldStopAtCrossing(trainsRef.current, bus.tileX, bus.tileY) && bus.progress < 0.3) {
            shouldStop = true;
          }
        }
        if (!shouldStop && bus.progress > 0.5 && isRailroadCrossing(currentGrid, currentGridSize, nextX, nextY)) {
          if (shouldStopAtCrossing(trainsRef.current, nextX, nextY)) {
            shouldStop = true;
          }
        }
      }

      if (!shouldStop) {
        bus.progress += bus.speed * delta * speedMultiplier;
      }

      // 沿固定环线推进：进入站牌所在格自动停靠；回到车场后短暂休整再发下一圈
      while (bus.progress >= 1 && bus.pathIndex < path.length - 1) {
        bus.pathIndex++;
        bus.progress -= 1;
        const currentTile = path[bus.pathIndex];
        bus.tileX = currentTile.x;
        bus.tileY = currentTile.y;

        if (bus.pathIndex + 1 < path.length) {
          const nextTile = path[bus.pathIndex + 1];
          const dir = getDirectionToTile(bus.tileX, bus.tileY, nextTile.x, nextTile.y);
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

      if (bus.pathIndex >= path.length - 1 && bus.progress >= 1) {
        // 回到车场：循环到路径起点并短暂停靠（发车间隔/休整）
        bus.pathIndex = 0;
        bus.progress = 0;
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
        bus.stopTimer = 2.2 + Math.random() * 2.0;
      }

      updatedBuses.push(bus);
    }

    busesRef.current = updatedBuses;
  }, [worldStateRef, isMobile, busesRef, busSpawnTimerRef, spawnBusOnLine, getBusLines, trafficLightTimerRef, trainsRef, isIntersection]);


  const updatePedestrians = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed, zoom: currentZoom } = worldStateRef.current;
    
    // Clear pedestrians if zoomed out too far (use mobile threshold on mobile for better perf)
    // Also use far zoom threshold for desktop when very zoomed out (for large maps)
    const pedestrianMinZoom = isMobile ? PEDESTRIAN_MIN_ZOOM_MOBILE : PEDESTRIAN_MIN_ZOOM;
    const effectiveMinZoom = Math.max(pedestrianMinZoom, VEHICLE_FAR_ZOOM_THRESHOLD);
    // 缩得太小时只暂停推进（行人隐藏、保留原位），放大回来不会整批消失又重新刷出来
    if (currentZoom < effectiveMinZoom) {
      return;
    }
    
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
        pedWeather
      );
      
      if (!alive) continue;

      // 仅拦住本帧抵达停止线或正在等灯的行人，变灯时已过线的人继续通行。
      if (ped.state === 'walking' && previousProgress <= pedestrianStopLine && ped.progress >= pedestrianStopLine &&
          ped.id % 5 !== 0 && !canProceedThroughIntersection(ped.direction, lightState)) {
        const nextTile = ped.path[ped.pathIndex + 1];
        if (nextTile && countSignalRoadConnections(currentGrid, currentGridSize, nextTile.x, nextTile.y) >= 3) {
          ped.progress = pedestrianStopLine;
          ped.walkOffset = 0; // 站立帧
        }
      }
      updatedPedestrians.push(ped);
    }
    
    pedestriansRef.current = updatedPedestrians;
  }, [worldStateRef, pedestriansRef, trafficLightTimerRef, isMobile]);

  const drawCars = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Skip drawing cars when zoomed out too far
    const carMinZoom = isMobile ? CAR_MIN_ZOOM_MOBILE : CAR_MIN_ZOOM;
    if (currentZoom < carMinZoom) {
      return;
    }
    
    if (!currentGrid || currentGridSize <= 0 || carsRef.current.length === 0) {
      return;
    }
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    carsRef.current.forEach(car => {
      // 正在驶入 / 驶出车位的过渡动画车辆画在建筑层之上（见 drawParkingTransitions），
      // 否则会被停车场自身的建筑精灵盖住，看起来像"钻到地下再出现在车位里"
      if (car.parking && (car.parking.phase === 'parking' || car.parking.phase === 'exiting')) {
        return;
      }
      const { screenX, screenY } = gridToScreen(car.tileX, car.tileY, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[car.direction];
      // 穿门时把车道偏移收拢到门洞中线，避免车辆被门柱/围墙挡住
      const gateLaneFactor = currentGrid && currentGridSize > 0
        ? getGateLaneFactor(currentGrid, currentGridSize, car.tileX, car.tileY, car.progress, meta.step.x, meta.step.y)
        : 1;
      const laneOffset = car.laneOffset * gateLaneFactor;
      const carX = centerX + meta.vec.dx * car.progress + meta.normal.nx * laneOffset;
      const carY = centerY + meta.vec.dy * car.progress + meta.normal.ny * laneOffset;
      
      ctx.save();
      ctx.translate(carX, carY);
      ctx.rotate(meta.angle);
      // 出生淡入 / 找不到出城路时的淡出 / 货车卸货淡出
      const carAlpha = Math.min(
        car.fadeIn ?? 1,
        car.fadeOut !== undefined ? Math.max(0, car.fadeOut / CAR_FADE_OUT_SECONDS) : 1,
        car.unloadTimer !== undefined ? Math.max(0, car.unloadTimer / TRUCK_UNLOAD_FADE_SECONDS) : 1
      );
      if (carAlpha < 1) ctx.globalAlpha = carAlpha;
      if (car.freight) {
        drawTruckSprite(ctx, car.color);
      } else {
        drawCarSprite(ctx, car.color, car.id);
      }
      ctx.restore();
    });

    ctx.restore();
  }, [worldStateRef, carsRef, isMobile]);

  const drawBuses = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;

    if (currentZoom < BUS_MIN_ZOOM) {
      return;
    }

    if (!currentGrid || currentGridSize <= 0 || busesRef.current.length === 0) {
      return;
    }

    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);

    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewLeft = -currentOffset.x / currentZoom - TILE_WIDTH;
    const viewTop = -currentOffset.y / currentZoom - TILE_HEIGHT * 2;
    const viewRight = viewWidth - currentOffset.x / currentZoom + TILE_WIDTH;
    const viewBottom = viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 2;

    busesRef.current.forEach(bus => {
      const { screenX, screenY } = gridToScreen(bus.tileX, bus.tileY, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[bus.direction];
      const gateLaneFactor = currentGrid && currentGridSize > 0
        ? getGateLaneFactor(currentGrid, currentGridSize, bus.tileX, bus.tileY, bus.progress, meta.step.x, meta.step.y)
        : 1;
      const busLaneOffset = bus.laneOffset * gateLaneFactor;
      const busX = centerX + meta.vec.dx * bus.progress + meta.normal.nx * busLaneOffset;
      const busY = centerY + meta.vec.dy * bus.progress + meta.normal.ny * busLaneOffset;

      if (busX < viewLeft - 60 || busX > viewRight + 60 || busY < viewTop - 80 || busY > viewBottom + 80) {
        return;
      }

      ctx.save();
      ctx.translate(busX, busY);
      ctx.rotate(meta.angle);
      drawBusSprite(ctx, bus.color);
      ctx.restore();
    });

    ctx.restore();
  }, [worldStateRef, busesRef]);

  const drawPedestrians = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    // Skip drawing pedestrians when zoomed out too far
    const pedestrianMinZoom = isMobile ? PEDESTRIAN_MIN_ZOOM_MOBILE : PEDESTRIAN_MIN_ZOOM;
    if (currentZoom < pedestrianMinZoom) {
      return;
    }
    
    if (!currentGrid || currentGridSize <= 0 || pedestriansRef.current.length === 0) {
      return;
    }
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewBounds = {
      viewLeft: -currentOffset.x / currentZoom - TILE_WIDTH,
      viewTop: -currentOffset.y / currentZoom - TILE_HEIGHT * 2,
      viewRight: viewWidth - currentOffset.x / currentZoom + TILE_WIDTH,
      viewBottom: viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 2,
    };
    
    // 行人画在建筑层之上，由建筑遮挡表把真正位于前方的建筑重新压回行人上面
    drawPedestriansUtil(ctx, pedestriansRef.current, viewBounds, 'non-recreation', (x, y) =>
      x >= 0 && y >= 0 && x < currentGridSize && y < currentGridSize ? currentGrid[y][x].building.type : null,
      worldStateRef.current.clock?.weather ?? 'clear',
      {
        occluders: buildingOccludersRef.current,
        occlusionSmoothing: currentZoom * dpr < 2,
      }
    );
    
    ctx.restore();
  }, [worldStateRef, pedestriansRef, buildingOccludersRef, isMobile]);

  // 停车场车辆（已停 + 进出车位的过渡车）统一画在建筑层之上的 air 画布：
  // 车身压在停车场精灵之上，位于停车场前方的其它建筑仍按遮挡表擦除。
  const drawParkingTransitions = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    const carMinZoom = isMobile ? CAR_MIN_ZOOM_MOBILE : CAR_MIN_ZOOM;
    if (currentZoom < carMinZoom) return;
    if (currentGridSize <= 0) return;

    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewBounds = {
      viewLeft: -currentOffset.x / currentZoom - TILE_WIDTH,
      viewTop: -currentOffset.y / currentZoom - TILE_HEIGHT * 2,
      viewRight: viewWidth - currentOffset.x / currentZoom + TILE_WIDTH,
      viewBottom: viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 2,
    };

    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    drawParkingVehicles(ctx, carsRef.current, currentGridSize, {
      occluders: buildingOccludersRef.current,
      occlusionSmoothing: currentZoom * dpr < 2,
      viewBounds,
    });
    ctx.restore();
  }, [worldStateRef, carsRef, buildingOccludersRef, isMobile]);

  // Draw recreation pedestrians on air canvas (above buildings, smooth animation every frame)
  const drawRecreationPedestrians = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    // Skip drawing recreation pedestrians when zoomed out too far
    const pedestrianMinZoom = isMobile ? PEDESTRIAN_MIN_ZOOM_MOBILE : PEDESTRIAN_MIN_ZOOM;
    if (currentZoom < pedestrianMinZoom) {
      return;
    }
    
    if (!currentGrid || currentGridSize <= 0 || pedestriansRef.current.length === 0) {
      return;
    }
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewBounds = {
      viewLeft: -currentOffset.x / currentZoom - TILE_WIDTH,
      viewTop: -currentOffset.y / currentZoom - TILE_HEIGHT * 2,
      viewRight: viewWidth - currentOffset.x / currentZoom + TILE_WIDTH,
      viewBottom: viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 2,
    };
    
    // Draw only recreation pedestrians (at parks, sports facilities, etc.)
    drawPedestriansUtil(ctx, pedestriansRef.current, viewBounds, 'recreation', (x, y) =>
      x >= 0 && y >= 0 && x < currentGridSize && y < currentGridSize ? currentGrid[y][x].building.type : null,
      worldStateRef.current.clock?.weather ?? 'clear'
    );
    
    ctx.restore();
  }, [worldStateRef, pedestriansRef, isMobile]);

  const drawEmergencyVehicles = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    if (!currentGrid || currentGridSize <= 0 || emergencyVehiclesRef.current.length === 0) {
      return;
    }
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewLeft = -currentOffset.x / currentZoom - TILE_WIDTH;
    const viewTop = -currentOffset.y / currentZoom - TILE_HEIGHT * 2;
    const viewRight = viewWidth - currentOffset.x / currentZoom + TILE_WIDTH;
    const viewBottom = viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 2;
    
    const isVehicleBehindBuilding = (tileX: number, tileY: number): boolean => {
      const vehicleDepth = tileX + tileY;
      
      for (let dy = 0; dy <= 1; dy++) {
        for (let dx = 0; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          
          const checkX = tileX + dx;
          const checkY = tileY + dy;
          
          if (checkX < 0 || checkY < 0 || checkX >= currentGridSize || checkY >= currentGridSize) {
            continue;
          }
          
          const tile = currentGrid[checkY]?.[checkX];
          if (!tile) continue;
          
          const buildingType = tile.building.type;
          const skipTypes: BuildingType[] = ['grass', 'empty', 'water', 'tree'];
          if (skipTypes.includes(buildingType) || isRoadType(buildingType)) {
            continue;
          }
          
          const buildingDepth = checkX + checkY;
          if (buildingDepth > vehicleDepth) {
            return true;
          }
        }
      }
      
      return false;
    };
    
    emergencyVehiclesRef.current.forEach(vehicle => {
      const { screenX, screenY } = gridToScreen(vehicle.tileX, vehicle.tileY, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[vehicle.direction];
      const gateLaneFactor = currentGrid && currentGridSize > 0
        ? getGateLaneFactor(currentGrid, currentGridSize, vehicle.tileX, vehicle.tileY, vehicle.progress, meta.step.x, meta.step.y)
        : 1;
      const emergencyLaneOffset = vehicle.laneOffset * gateLaneFactor;
      const vehicleX = centerX + meta.vec.dx * vehicle.progress + meta.normal.nx * emergencyLaneOffset;
      const vehicleY = centerY + meta.vec.dy * vehicle.progress + meta.normal.ny * emergencyLaneOffset;
      
      if (vehicleX < viewLeft - 40 || vehicleX > viewRight + 40 || vehicleY < viewTop - 60 || vehicleY > viewBottom + 60) {
        return;
      }
      
      ctx.save();
      ctx.translate(vehicleX, vehicleY);
      ctx.rotate(meta.angle);

      const flashOn = Math.sin(vehicle.flashTimer) > 0;
      const flashOn2 = Math.sin(vehicle.flashTimer + Math.PI) > 0;
      drawEmergencyVehicleSprite(ctx, vehicle.type, flashOn, flashOn2);

      ctx.restore();

      // 消防水柱：现场处置且水罐有余水时，从车顶喷向着火建筑
      if (vehicle.type === 'fire_truck' && vehicle.state === 'responding' && (vehicle.water ?? 0) > 0) {
        const targetTile = currentGrid[vehicle.targetY]?.[vehicle.targetX];
        if (targetTile?.building.onFire) {
          const targetScreen = gridToScreen(vehicle.targetX, vehicle.targetY, 0, 0);
          const tx = targetScreen.screenX + TILE_WIDTH / 2;
          const ty = targetScreen.screenY + TILE_HEIGHT / 2 - 10;
          const sx = vehicleX;
          const sy = vehicleY - 3;
          const ctrlX = (sx + tx) / 2;
          const ctrlY = Math.min(sy, ty) - 20;
          const sprayT = vehicle.flashTimer * 0.5;

          ctx.save();
          // 弧线水带
          ctx.strokeStyle = 'rgba(191, 219, 254, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 2]);
          ctx.lineDashOffset = -sprayT * 8;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(ctrlX, ctrlY, tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);

          // 沿水柱飞行的水珠
          ctx.fillStyle = 'rgba(224, 242, 254, 0.95)';
          for (let i = 0; i < 3; i++) {
            const t = (sprayT * 0.9 + i / 3) % 1;
            const inv = 1 - t;
            const px = inv * inv * sx + 2 * inv * t * ctrlX + t * t * tx;
            const py = inv * inv * sy + 2 * inv * t * ctrlY + t * t * ty;
            ctx.beginPath();
            ctx.arc(px, py, 1.1, 0, Math.PI * 2);
            ctx.fill();
          }

          // 落点水花与水雾
          const splash = 2 + Math.sin(sprayT * 4) * 0.8;
          ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
          ctx.beginPath();
          ctx.arc(tx, ty, splash, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(147, 197, 253, 0.55)';
          ctx.beginPath();
          ctx.arc(tx - 4, ty + 2, splash * 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(tx + 4, ty - 1, splash * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    });
    
    ctx.restore();
  }, [worldStateRef, emergencyVehiclesRef]);

  const incidentAnimTimeRef = useRef(0);

  const drawIncidentIndicators = useCallback((ctx: CanvasRenderingContext2D, delta: number) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    if (!currentGrid || currentGridSize <= 0) return;
    
    incidentAnimTimeRef.current += delta;
    const animTime = incidentAnimTimeRef.current;
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewLeft = -currentOffset.x / currentZoom - TILE_WIDTH * 2;
    const viewTop = -currentOffset.y / currentZoom - TILE_HEIGHT * 4;
    const viewRight = viewWidth - currentOffset.x / currentZoom + TILE_WIDTH * 2;
    const viewBottom = viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 4;
    
    // PERF: Use for...of instead of forEach for Map iteration
    for (const crime of activeCrimeIncidentsRef.current.values()) {
      const { screenX, screenY } = gridToScreen(crime.x, crime.y, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      
      if (centerX < viewLeft || centerX > viewRight || centerY < viewTop || centerY > viewBottom) {
        continue;
      }
      
      const pulse = Math.sin(animTime * 4) * 0.3 + 0.7;
      const outerPulse = Math.sin(animTime * 3) * 0.5 + 0.5;
      
      ctx.beginPath();
      ctx.arc(centerX, centerY - 8, 18 + outerPulse * 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(59, 130, 246, ${0.25 * (1 - outerPulse)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      
      const gradient = ctx.createRadialGradient(centerX, centerY - 8, 0, centerX, centerY - 8, 14 * pulse);
      gradient.addColorStop(0, `rgba(59, 130, 246, ${0.5 * pulse})`);
      gradient.addColorStop(0.5, `rgba(59, 130, 246, ${0.2 * pulse})`);
      gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.beginPath();
      ctx.arc(centerX, centerY - 8, 14 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
      
      ctx.save();
      ctx.translate(centerX, centerY - 12);
      
      ctx.fillStyle = `rgba(30, 64, 175, ${0.9 * pulse})`;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, -4);
      ctx.lineTo(6, 2);
      ctx.quadraticCurveTo(0, 8, 0, 8);
      ctx.quadraticCurveTo(0, 8, -6, 2);
      ctx.lineTo(-6, -4);
      ctx.closePath();
      ctx.fill();
      
      ctx.strokeStyle = `rgba(147, 197, 253, ${pulse})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -4, 2, 5);
      ctx.beginPath();
      ctx.arc(0, 4, 1.5, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
    }
    
    for (let y = 0; y < currentGridSize; y++) {
      for (let x = 0; x < currentGridSize; x++) {
        const tile = currentGrid[y][x];
        if (!tile.building.onFire) continue;
        
        const { screenX, screenY } = gridToScreen(x, y, 0, 0);
        const centerX = screenX + TILE_WIDTH / 2;
        const centerY = screenY + TILE_HEIGHT / 2;
        
        if (centerX < viewLeft || centerX > viewRight || centerY < viewTop || centerY > viewBottom) {
          continue;
        }
        
        const pulse = Math.sin(animTime * 6) * 0.3 + 0.7;
        const outerPulse = Math.sin(animTime * 4) * 0.5 + 0.5;
        
        ctx.beginPath();
        ctx.arc(centerX, centerY - 12, 22 + outerPulse * 8, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.3 * (1 - outerPulse)})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.save();
        ctx.translate(centerX, centerY - 15);
        
        ctx.fillStyle = `rgba(220, 38, 38, ${0.9 * pulse})`;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(8, 5);
        ctx.lineTo(-8, 5);
        ctx.closePath();
        ctx.fill();
        
        ctx.strokeStyle = `rgba(252, 165, 165, ${pulse})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.quadraticCurveTo(2.5, 0, 2, 2.5);
        ctx.quadraticCurveTo(0.5, 1.5, 0, 2.5);
        ctx.quadraticCurveTo(-0.5, 1.5, -2, 2.5);
        ctx.quadraticCurveTo(-2.5, 0, 0, -3);
        ctx.fill();
        
        ctx.restore();
      }
    }
    
    ctx.restore();
  }, [worldStateRef, activeCrimeIncidentsRef]);

  /** 事故现场警示标记：闪烁的橙色警示圈 + 双闪光点，严重事故加红色感叹号 */
  const drawAccidentScenes = useCallback((ctx: CanvasRenderingContext2D) => {
    if (activeAccidentsRef.current.size === 0) return;
    const { offset: currentOffset, zoom: currentZoom } = worldStateRef.current;
    const dpr = window.devicePixelRatio || 1;

    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);

    const now = performance.now() / 1000;
    for (const acc of activeAccidentsRef.current.values()) {
      const { screenX, screenY } = gridToScreen(acc.x, acc.y, 0, 0);
      const cx = screenX + TILE_WIDTH / 2;
      const cy = screenY + TILE_HEIGHT / 2;
      const pulse = 0.5 + 0.5 * Math.sin(now * 6);

      // 事故警示圈
      ctx.strokeStyle = `rgba(255, 176, 32, ${0.35 + 0.4 * pulse})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, TILE_WIDTH * 0.42, TILE_HEIGHT * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 双闪光点（事故车辆的双闪）
      ctx.fillStyle = `rgba(255, 214, 102, ${0.45 + 0.5 * pulse})`;
      ctx.beginPath();
      ctx.arc(cx - TILE_WIDTH * 0.14, cy - TILE_HEIGHT * 0.1, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + TILE_WIDTH * 0.14, cy + TILE_HEIGHT * 0.1, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // 严重事故标记
      if (acc.severity === 'serious') {
        ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
        ctx.font = 'bold 7px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', cx, cy - TILE_HEIGHT * 0.42 - 2);
      }
    }
    ctx.restore();
  }, [worldStateRef, activeAccidentsRef]);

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
    drawCars,
    drawParkingTransitions,
    drawBuses,
    drawPedestrians,
    drawRecreationPedestrians,
    drawEmergencyVehicles,
    drawAccidentScenes,
    drawIncidentIndicators,
  };
}
