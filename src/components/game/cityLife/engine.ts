/**
 * 城市生活调度器（City Life Director）
 *
 * 画面层所有会动的市民都从「真实出处」出发、按「真实方式」出行、在「真实去处」结束：
 *   住宅里的居民 → 按作息/天气决定出行目的（上班/上学/购物/休闲/去机场）
 *   → 引力模型选目的地 → 广义成本选方式（步行 / 自行车 / 汽车 / 公交 / 地铁 / 铁路 / 高铁 / 飞机）
 *   → 从家门口（门口淡入）出发：
 *       · 步行：沿人行道走到目的地门口/公园/学校；
 *       · 骑行：从非机动车路缘淡入，骑到目的地路缘淡出；
 *       · 自驾：从机动车路缘淡入，沿路网开到目的地路缘停靠淡出；
 *       · 公交：走到站牌候车 → 实际上车（挂到那辆公交车上）→ 到站下车 → 步行到目的地；
 *       · 轨道/飞机：走到车站/航站楼进站淡出 → 途中倒计时 → 在目的站出站淡入 → 步行到目的地；
 *   → 到达后停留，非步行出行由调度器按其停留时间安排「返程」（目的地 → 家），返程再选一次方式；
 *   → 去机场乘机的居民单程离开；机场还会定时有进城游客（机场 → 商场/公园 → 回机场）。
 *
 * 本模块不直接绘制，只维护 pedestrians / cars / nonMotorized / buses.riders 这些实体；
 * 任何实体都不会再出现在道路中间。
 */

import {
  CAR_COLORS,
  PEDESTRIAN_APPROACH_TIME,
  PEDESTRIAN_BUILDING_ENTER_TIME,
  PEDESTRIAN_MAX_COUNT,
  PEDESTRIAN_MAX_COUNT_MOBILE,
  PEDESTRIAN_MIN_ZOOM,
  PEDESTRIAN_MIN_ZOOM_MOBILE,
} from '../constants';
import { speedMultiplierFor } from '../speedMultiplier';
import {
  findPathForMode,
  findPathOnRoads,
  getDirectionToTile,
} from '../utils';
import { createPedestrian } from '../pedestrianSystem';
import { hash01 } from '../pedestrianWeather';
import { createCyclist, type NonMotorizedVehicle } from '../nonMotorizedSystem';
import type { NonMotorizedKind } from '@/lib/roadTypes';
import type {
  Bus,
  BusRider,
  Car,
  CarDirection,
  JourneyPurpose,
  Pedestrian,
  PedestrianDestType,
  PedestrianJourney,
  WorldRenderState,
} from '../types';
import { isWeekendOrHoliday } from '@/games/isocity/realism/clock';
import { getPedestrianDestinationType } from '../gridFinders';
import { INDUSTRIAL_BUILDINGS } from '@/games/isocity/types/buildings';
import {
  buildCityIndex,
  findSiteAt,
  type CityIndex,
  type CitySite,
  type TileCoord,
} from './cityIndex';
import {
  departureActivity,
  homeCarShare,
  planTrip,
  tripWeatherFactor,
  type PlannedTrip,
  type TripContext,
} from './tripPlanner';

// ---- 调度参数 ----
const CYCLIST_CAP = 260;
const CYCLIST_CAP_MOBILE = 60;
const DRIVER_CAR_CAP = 110;
const DRIVER_CAR_CAP_MOBILE = 14;
/** 单辆公交最多同时载客（视觉不穿帮即可） */
const BUS_RIDER_CAP = 14;
/** 候车超时（行人 age 秒）：超过则放弃等车改步行 */
const BUS_WAIT_TIMEOUT = 75;
const BUS_BOARD_SECONDS = 0.45;
const STATION_BOARD_SECONDS = 0.9;
const ALIGHT_SECONDS = 0.6;
const RETURN_QUEUE_CAP = 72;

const INDUSTRIAL_SET = new Set<string>(INDUSTRIAL_BUILDINGS);

export interface CityLifeDeps {
  worldStateRef: { current: WorldRenderState };
  gridVersionRef: { current: number };
  pedestriansRef: { current: Pedestrian[] };
  pedestrianIdRef: { current: number };
  carsRef: { current: Car[] };
  carIdRef: { current: number };
  nonMotorizedVehiclesRef: { current: NonMotorizedVehicle[] };
  nonMotorizedIdRef: { current: number };
  busesRef: { current: Bus[] };
  isMobile: boolean;
}

export interface PendingReturn {
  /** 触发时刻（调度器游戏秒） */
  at: number;
  /** 返程出发地（本次去程的目的地建筑） */
  fromX: number;
  fromY: number;
  /** 返程目的地（家） */
  toX: number;
  toY: number;
}

export interface CityLifeRuntime {
  index: CityIndex | null;
  gameTime: number;
  tripAccumulator: number;
  touristAccumulator: number;
  pending: PendingReturn[];
}

export function createCityLifeRuntime(): CityLifeRuntime {
  return {
    index: null,
    gameTime: 0,
    // 首帧即让第一趟出行从家门口出发，不必等配额累积
    tripAccumulator: 1,
    touristAccumulator: 0,
    pending: [],
  };
}

/** 该户当天是否有车（同一户同一天结果稳定，保证去程与返程一致） */
export function householdHasCar(home: CitySite, simDay: number): boolean {
  if (home.type === 'airport') return false; // 游客在城里靠步行/公交/轨道，不自带车
  const h = hash01(home.x * 7349 + home.y * 9151 + 17, simDay + 3);
  return h < homeCarShare(home);
}

/** 在城市停留多久再返程（调度器游戏秒） */
export function staySecondsForPurpose(purpose: JourneyPurpose): number {
  switch (purpose) {
    case 'work': return 100 + Math.random() * 70;
    case 'school': return 85 + Math.random() * 45;
    case 'shop': return 24 + Math.random() * 26;
    case 'leisure': return 38 + Math.random() * 42;
    case 'tour': return 30 + Math.random() * 36;
    case 'travel': return 30 + Math.random() * 20;
    default: return 20;
  }
}

/** 全城出行生成速率（次/调度器秒）：人口 × 作息 × 天气 */
export function computeTripRate(
  index: CityIndex,
  hour: number,
  weekend: boolean,
  weather: TripContext['weather'],
  isMobile: boolean
): number {
  const pop = index.totalPopulation;
  if (pop <= 0) return 0;
  const scale = Math.min(2.6, Math.max(0.25, pop / 800));
  return (isMobile ? 0.55 : 2.0) * scale * departureActivity(hour, weekend) * tripWeatherFactor(weather);
}

export function stepCityLife(deps: CityLifeDeps, runtime: CityLifeRuntime, delta: number): void {
  const {
    worldStateRef,
    gridVersionRef,
    pedestriansRef,
    pedestrianIdRef,
    carsRef,
    carIdRef,
    nonMotorizedVehiclesRef,
    nonMotorizedIdRef,
    busesRef,
    isMobile,
  } = deps;

    const ws = worldStateRef.current;
    const grid = ws.grid;
    const gridSize = ws.gridSize;
    if (!grid || gridSize <= 0) return;
    const speedMultiplier = speedMultiplierFor(ws.speed);
    if (speedMultiplier <= 0) return;

    const dt = delta * speedMultiplier;
    runtime.gameTime += dt;

    // ---- 1) 城市设施索引：网格变化时重建（含公交线路，随路网自动重排） ----
    if (!runtime.index || runtime.index.version !== gridVersionRef.current || runtime.index.gridSize !== gridSize) {
      runtime.index = buildCityIndex({ grid, gridSize, version: gridVersionRef.current });
    }
    const index = runtime.index;

    const clock = ws.clock ?? null;
    const hour = clock?.hour ?? 12;
    const minute = clock?.minute ?? 0;
    const weekend = clock ? isWeekendOrHoliday(clock) : false;
    const weather = clock?.weather ?? 'clear';
    const simDay = Math.floor((clock?.tick ?? 0) / 96);
    const ctx: TripContext = { hour: hour + minute / 60, weekend, weather, isMobile };
    const minPedZoom = isMobile ? PEDESTRIAN_MIN_ZOOM_MOBILE : PEDESTRIAN_MIN_ZOOM;
    const canSpawn = ws.zoom >= minPedZoom;
    const pedCap = isMobile ? PEDESTRIAN_MAX_COUNT_MOBILE : PEDESTRIAN_MAX_COUNT;
    const cyclistCap = isMobile ? CYCLIST_CAP_MOBILE : CYCLIST_CAP;
    const driverCarCap = isMobile ? DRIVER_CAR_CAP_MOBILE : DRIVER_CAR_CAP;
    const peds = pedestriansRef.current;
    const removePedIds = new Set<number>();

    // ---- 2) 同帧内复用的辅助函数 ----
    const scheduleReturn = (fromX: number, fromY: number, toX: number, toY: number, stay: number) => {
      if (runtime.pending.length >= RETURN_QUEUE_CAP) return;
      runtime.pending.push({
        at: runtime.gameTime + Math.max(1, stay),
        fromX, fromY, toX, toY,
      });
    };

    const destinationDoorTile = (destX: number, destY: number): TileCoord => {
      const site = findSiteAt(index, destX, destY);
      return site?.door ?? site?.curb ?? { x: destX, y: destY };
    };

    /** 创建一名从门口出发（或下车后淡入）的行人；path 规划失败返回 null */
    const createDoorPed = (spec: {
      fromDoor: TileCoord;
      toDoor: TileCoord;
      destX: number;
      destY: number;
      destType: PedestrianDestType;
      homeX: number;
      homeY: number;
      journey: PedestrianJourney;
      returningHome: boolean;
      startState: 'exiting_door' | 'alighting_transit';
      doorX: number;
      doorY: number;
    }): Pedestrian | null => {
      const path = findPathForMode(
        grid, gridSize, spec.fromDoor.x, spec.fromDoor.y, spec.toDoor.x, spec.toDoor.y, 'pedestrian'
      );
      if (!path || path.length === 0) return null;
      let direction: CarDirection = 'south';
      if (path.length > 1) {
        direction = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y) ?? direction;
      }
      const ped = createPedestrian(
        pedestrianIdRef.current++,
        spec.homeX, spec.homeY,
        spec.returningHome ? spec.homeX : spec.destX,
        spec.returningHome ? spec.homeY : spec.destY,
        spec.destType,
        path,
        0,
        direction
      );
      ped.tileX = path[0].x;
      ped.tileY = path[0].y;
      ped.pathIndex = 0;
      ped.progress = 0;
      ped.speed = 0.13 + Math.random() * 0.07;
      ped.maxAge = 900 + Math.random() * 300;
      ped.direction = direction;
      ped.state = spec.startState;
      // exiting_door：进度 1→0 淡入（透明度 1-progress）；alighting_transit：进度 0→1 淡入（透明度 progress）
      ped.buildingEntryProgress = spec.startState === 'exiting_door' ? 1 : 0;
      ped.doorX = spec.doorX;
      ped.doorY = spec.doorY;
      ped.returningHome = spec.returningHome;
      ped.journey = spec.journey;
      return ped;
    };

    /** 步行/骑行/汽车/公交/轨道 的出行实体生成（去程与返程共用） */
    const spawnTrip = (
      trip: PlannedTrip,
      leg: 'outbound' | 'inbound',
      opts?: { oneWay?: boolean }
    ): boolean => {
      const { origin, dest, purpose, mode, choice } = trip;
      const inbound = leg === 'inbound';
      const oneWay = opts?.oneWay === true || purpose === 'travel';
      // 非步行去程（或单程去机场）：到达目的地后由调度器安排返程/离开，不步行回家
      const pocketed = mode !== 'walk' || oneWay;
      const destType: PedestrianDestType = purpose === 'home'
        ? 'home'
        : purpose === 'school'
          ? 'school'
          : purpose === 'leisure'
            ? 'park'
            : purpose === 'tour'
              ? (getPedestrianDestinationType(dest.type) ?? 'commercial')
              : purpose === 'work'
                ? (INDUSTRIAL_SET.has(dest.type) ? 'industrial' : 'commercial')
                : 'commercial';

      switch (mode) {
        case 'walk': {
          if (!origin.door || !dest.door) return false;
          if (peds.length >= pedCap) return false;
          const ped = createDoorPed({
            fromDoor: origin.door,
            toDoor: dest.door,
            destX: dest.x,
            destY: dest.y,
            destType,
            homeX: inbound ? dest.x : origin.x,
            homeY: inbound ? dest.y : origin.y,
            journey: {
              mode: 'walk',
              purpose,
              leg,
              walkTo: inbound ? 'home' : 'dest',
              pocketed,
              oneWay,
            },
            returningHome: inbound,
            startState: 'exiting_door',
            doorX: origin.x,
            doorY: origin.y,
          });
          if (!ped) return false;
          peds.push(ped);
          return true;
        }

        case 'bike': {
          if (!origin.bikeCurb || !dest.bikeCurb) return false;
          if (nonMotorizedVehiclesRef.current.length >= cyclistCap) return false;
          const preferred: NonMotorizedKind = Math.random() < 0.62 ? 'bicycle' : 'ebike';
          // 规划骑行路线（分模式最短路：优先自行车道）；首选车型不可达时退回自行车
          let kind: NonMotorizedKind = preferred;
          let path = findPathForMode(grid, gridSize, origin.bikeCurb.x, origin.bikeCurb.y, dest.bikeCurb.x, dest.bikeCurb.y, kind);
          if (!path || path.length < 2) {
            kind = 'bicycle';
            path = findPathForMode(grid, gridSize, origin.bikeCurb.x, origin.bikeCurb.y, dest.bikeCurb.x, dest.bikeCurb.y, kind);
          }
          if (!path || path.length < 2) return false;
          const direction = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y);
          if (!direction) return false;
          const cyclist = createCyclist({
            id: nonMotorizedIdRef.current++,
            kind,
            tileX: path[0].x,
            tileY: path[0].y,
            direction,
            roadType: grid[path[0].y][path[0].x].building.type,
            goal: { x: dest.bikeCurb.x, y: dest.bikeCurb.y },
            path,
            journey: {
              leg,
              purpose,
              destX: dest.x,
              destY: dest.y,
              homeX: origin.x,
              homeY: origin.y,
              oneWay,
            },
          });
          nonMotorizedVehiclesRef.current.push(cyclist);
          return true;
        }

        case 'car': {
          if (!origin.curb || !dest.curb) return false;
          let driverCars = 0;
          for (const c of carsRef.current) if (c.driver) driverCars++;
          if (driverCars >= driverCarCap) return false;
          const path = findPathOnRoads(grid, gridSize, origin.curb.x, origin.curb.y, dest.curb.x, dest.curb.y);
          if (!path || path.length < 2) return false;
          const direction = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y);
          if (!direction) return false;
          const laneSign = direction === 'north' || direction === 'east' ? 1 : -1;
          carsRef.current.push({
            id: carIdRef.current++,
            tileX: path[0].x,
            tileY: path[0].y,
            direction,
            progress: 0,
            speed: 0.32 + Math.random() * 0.3,
            age: 0,
            maxAge: 900,
            color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
            laneOffset: laneSign * (4 + Math.random() * 2),
            fadeIn: 0,
            driver: {
              path,
              pathIndex: 0,
              leg,
              purpose,
              destX: dest.x,
              destY: dest.y,
              homeX: origin.x,
              homeY: origin.y,
              arrived: false,
              oneWay,
            },
          });
          return true;
        }

        case 'bus': {
          const { lineId, boardStop, alightStop } = choice;
          if (lineId === undefined || !boardStop || !alightStop || !origin.door) return false;
          if (peds.length >= pedCap) return false;
          const ped = createDoorPed({
            fromDoor: origin.door,
            toDoor: { x: boardStop.roadX, y: boardStop.roadY },
            destX: dest.x,
            destY: dest.y,
            destType,
            homeX: inbound ? dest.x : origin.x,
            homeY: inbound ? dest.y : origin.y,
            journey: {
              mode: 'bus',
              purpose,
              leg,
              walkTo: 'stop',
              pocketed,
              oneWay,
              lineId,
              boardX: boardStop.roadX,
              boardY: boardStop.roadY,
              alightX: alightStop.roadX,
              alightY: alightStop.roadY,
            },
            returningHome: false, // 走到站台只是中途换乘，不是回家
            startState: 'exiting_door',
            doorX: origin.x,
            doorY: origin.y,
          });
          if (!ped) return false;
          peds.push(ped);
          return true;
        }

        case 'metro':
        case 'rail':
        case 'high_speed': {
          const board = choice.boardStation;
          const alight = choice.alightStation;
          if (!board || !alight || !board.door || !alight.door || !origin.door) return false;
          if (peds.length >= pedCap) return false;
          const stationDist = Math.abs(alight.x - board.x) + Math.abs(alight.y - board.y);
          const ride = mode === 'metro'
            ? Math.max(8, stationDist * 0.22)
            : mode === 'rail'
              ? Math.max(10, stationDist * 0.2)
              : Math.max(12, stationDist * 0.16);
          const ped = createDoorPed({
            fromDoor: origin.door,
            toDoor: board.door,
            destX: dest.x,
            destY: dest.y,
            destType,
            homeX: inbound ? dest.x : origin.x,
            homeY: inbound ? dest.y : origin.y,
            journey: {
              mode,
              purpose,
              leg,
              walkTo: 'station',
              pocketed,
              oneWay,
              boardX: board.x,
              boardY: board.y,
              alightStationX: alight.x,
              alightStationY: alight.y,
              rideSeconds: ride + 2.5, // 含候车时间
            },
            returningHome: false,
            startState: 'exiting_door',
            doorX: origin.x,
            doorY: origin.y,
          });
          if (!ped) return false;
          peds.push(ped);
          return true;
        }

        default:
          return false;
      }
    };

    // ---- 3) 到期的返程：目的地 → 家，重新选方式 ----
    if (runtime.pending.length > 0) {
      const due: PendingReturn[] = [];
      for (let i = runtime.pending.length - 1; i >= 0; i--) {
        if (runtime.pending[i].at <= runtime.gameTime) {
          due.push(runtime.pending[i]);
          runtime.pending.splice(i, 1);
        }
      }
      if (due.length > 0) {
        due.sort((a, b) => a.at - b.at);
        for (const p of due) {
          if (!canSpawn) {
            // 缩放太远时暂缓：放回队列，放大后再出发
            scheduleReturn(p.fromX, p.fromY, p.toX, p.toY, 1);
            continue;
          }
          const from = findSiteAt(index, p.fromX, p.fromY);
          const home = findSiteAt(index, p.toX, p.toY);
          if (!from || !home) continue;
          const carAvailable = householdHasCar(home, simDay);
          const trip = planTrip(index, {
            origin: from,
            dest: home,
            purpose: 'home',
            homeSite: home,
            carAvailable,
            ctx,
          });
          if (trip) spawnTrip(trip, 'inbound');
        }
      }
    }

    // ---- 4) 公交到站下客：把车上乘客放回站台，转成下车行人 ----
    for (const bus of busesRef.current) {
      const riders = bus.riders;
      if (!riders || riders.length === 0 || !(bus.stopTimer > 0)) continue;
      for (let i = riders.length - 1; i >= 0; i--) {
        const rider = riders[i];
        if (Math.abs(bus.tileX - rider.alightX) + Math.abs(bus.tileY - rider.alightY) > 1) continue;
        const destDoor = destinationDoorTile(rider.destX, rider.destY);
        const path = findPathForMode(grid, gridSize, rider.alightX, rider.alightY, destDoor.x, destDoor.y, 'pedestrian');
        if (!path || path.length === 0) {
          riders.splice(i, 1);
          continue;
        }
        if (peds.length >= pedCap + 16) continue; // 极端拥挤时乘客先留在车上，下一站再下
        riders.splice(i, 1);
        let direction: CarDirection = 'south';
        if (path.length > 1) {
          direction = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y) ?? direction;
        }
        const inbound = rider.leg === 'inbound';
        const ped = createPedestrian(
          pedestrianIdRef.current++,
          rider.homeX, rider.homeY,
          inbound ? rider.homeX : rider.destX,
          inbound ? rider.homeY : rider.destY,
          rider.destType,
          path,
          0,
          direction
        );
        ped.tileX = path[0].x;
        ped.tileY = path[0].y;
        ped.pathIndex = 0;
        ped.progress = 0;
        ped.speed = 0.13 + Math.random() * 0.07;
        ped.maxAge = 900 + Math.random() * 300;
        ped.direction = direction;
        ped.state = 'alighting_transit';
        ped.buildingEntryProgress = 0;
        ped.doorX = rider.alightX;
        ped.doorY = rider.alightY;
        ped.returningHome = inbound;
        ped.journey = {
          mode: 'bus',
          purpose: rider.purpose,
          leg: rider.leg,
          walkTo: inbound ? 'home' : 'dest',
          pocketed: rider.pocketed,
          oneWay: rider.oneWay,
        };
        peds.push(ped);
      }
    }

    // ---- 5) 候车 / 上车 / 进站 / 途中 / 到站 的推进 ----
    const lineIds = new Set(index.busLines.map((l) => l.id));
    /** 等车太久或线路取消：放弃公交，直接步行去最终目的地 */
    const giveUpTransitWalk = (ped: Pedestrian, j: PedestrianJourney) => {
      const destDoor = destinationDoorTile(ped.destX, ped.destY);
      const path = findPathForMode(grid, gridSize, ped.tileX, ped.tileY, destDoor.x, destDoor.y, 'pedestrian');
      if (!path || path.length === 0) {
        removePedIds.add(ped.id);
        return;
      }
      ped.path = path;
      ped.pathIndex = 0;
      ped.progress = 0;
      ped.tileX = path[0].x;
      ped.tileY = path[0].y;
      if (path.length > 1) {
        const dir = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y);
        if (dir) ped.direction = dir;
      }
      ped.state = 'walking';
      ped.buildingEntryProgress = 0;
      j.walkTo = j.leg === 'inbound' ? 'home' : 'dest';
      j.pocketed = false; // 改步行后按普通行人回家
      if (j.leg === 'inbound') ped.returningHome = true;
    };

    /** 轨道/机场到站：在目的站淡入，步行去最终目的地 */
    const alightAtStation = (ped: Pedestrian, j: PedestrianJourney): boolean => {
      const destDoor = destinationDoorTile(ped.destX, ped.destY);
      const station = j.alightStationX !== undefined && j.alightStationY !== undefined
        ? findSiteAt(index, j.alightStationX, j.alightStationY)
        : undefined;
      const startDoor = station?.door ?? destDoor;
      const path = findPathForMode(grid, gridSize, startDoor.x, startDoor.y, destDoor.x, destDoor.y, 'pedestrian');
      if (!path || path.length === 0) return false;
      ped.path = path;
      ped.pathIndex = 0;
      ped.progress = 0;
      ped.tileX = path[0].x;
      ped.tileY = path[0].y;
      if (path.length > 1) {
        const dir = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y);
        if (dir) ped.direction = dir;
      }
      ped.doorX = j.alightStationX;
      ped.doorY = j.alightStationY;
      ped.state = 'alighting_transit';
      ped.buildingEntryProgress = 0;
      ped.transitArriveIn = undefined;
      j.walkTo = j.leg === 'inbound' ? 'home' : 'dest';
      if (j.leg === 'inbound') ped.returningHome = true;
      return true;
    };

    for (const ped of peds) {
      const j = ped.journey;
      if (!j) continue;
      switch (ped.state) {
        case 'waiting_transit': {
          const lineAlive = j.lineId !== undefined && lineIds.has(j.lineId);
          if (!lineAlive || ped.age > BUS_WAIT_TIMEOUT) {
            giveUpTransitWalk(ped, j);
            break;
          }
          // 有该线路的公交正在本站停靠 → 开始上车
          if (ped.age > 0.4) {
            const bus = busesRef.current.find((b) =>
              b.lineId === j.lineId && b.stopTimer > 0 &&
              Math.abs(b.tileX - ped.tileX) + Math.abs(b.tileY - ped.tileY) <= 1 &&
              (b.riders?.length ?? 0) < BUS_RIDER_CAP
            );
            if (bus) {
              ped.state = 'boarding_transit';
              ped.buildingEntryProgress = 0;
            }
          }
          break;
        }
        case 'boarding_transit': {
          if (j.walkTo === 'stop') {
            // 公交上车：车门处淡出，挂到那辆公交车的乘客名单上
            ped.buildingEntryProgress += dt / BUS_BOARD_SECONDS;
            if (ped.buildingEntryProgress >= 1) {
              const bus = busesRef.current.find((b) =>
                b.lineId === j.lineId && b.stopTimer > 0 &&
                Math.abs(b.tileX - ped.tileX) + Math.abs(b.tileY - ped.tileY) <= 2
              ) ?? busesRef.current.find((b) => b.lineId === j.lineId);
              if (bus && j.alightX !== undefined && j.alightY !== undefined) {
                if (!bus.riders) bus.riders = [];
                const rider: BusRider = {
                  alightX: j.alightX,
                  alightY: j.alightY,
                  destX: ped.destX,
                  destY: ped.destY,
                  destType: ped.destType,
                  homeX: ped.homeX,
                  homeY: ped.homeY,
                  leg: j.leg,
                  purpose: j.purpose,
                  pocketed: j.pocketed,
                  oneWay: j.oneWay,
                };
                bus.riders.push(rider);
                removePedIds.add(ped.id);
              } else {
                // 车不在了：回到候车（超时后改步行）
                ped.state = 'waiting_transit';
                ped.buildingEntryProgress = 0;
              }
            }
          } else {
            // 轨道站/机场：进站淡出，然后进入途中计时
            ped.buildingEntryProgress += dt / STATION_BOARD_SECONDS;
            if (ped.buildingEntryProgress >= 1) {
              ped.state = 'inside_transit';
              ped.buildingEntryProgress = 1;
              ped.transitArriveIn = j.rideSeconds ?? 8;
              ped.walkOffset = 0;
            }
          }
          break;
        }
        case 'inside_transit': {
          ped.transitArriveIn = (ped.transitArriveIn ?? 0) - dt;
          if (ped.transitArriveIn <= 0) {
            if (!alightAtStation(ped, j)) removePedIds.add(ped.id);
          }
          break;
        }
        case 'alighting_transit': {
          ped.buildingEntryProgress += dt / ALIGHT_SECONDS;
          if (ped.buildingEntryProgress >= 1) {
            ped.buildingEntryProgress = 0;
            ped.state = 'walking';
          }
          break;
        }
        default:
          break;
      }
    }

    // ---- 6) 到达检测：非步行去程到达后，按停留时长安排返程 ----
    for (const ped of peds) {
      const j = ped.journey;
      if (!j || j.leg !== 'outbound' || j.returnScheduled || j.oneWay || !j.pocketed) continue;
      let stay = -1;
      if (ped.state === 'approaching_shop') {
        stay = PEDESTRIAN_APPROACH_TIME + PEDESTRIAN_BUILDING_ENTER_TIME + (ped.activityDuration || 30);
      } else if (ped.state === 'entering_building') {
        stay = PEDESTRIAN_BUILDING_ENTER_TIME * (1 - ped.buildingEntryProgress) + (ped.activityDuration || 30);
      } else if (ped.state === 'inside_building' || ped.state === 'at_recreation') {
        stay = Math.max(1, (1 - ped.activityProgress) * (ped.activityDuration || 30));
      }
      if (stay >= 0) {
        j.returnScheduled = true;
        scheduleReturn(ped.destX, ped.destY, ped.homeX, ped.homeY, stay + 1);
      }
    }
    for (const car of carsRef.current) {
      const drv = car.driver;
      if (!drv || !drv.arrived || drv.returnScheduled || drv.leg !== 'outbound' || drv.oneWay) continue;
      drv.returnScheduled = true;
      scheduleReturn(drv.destX, drv.destY, drv.homeX, drv.homeY, staySecondsForPurpose(drv.purpose));
    }
    for (const v of nonMotorizedVehiclesRef.current) {
      const j = v.journey;
      if (!j || !v.arrived || j.returnScheduled || j.leg !== 'outbound' || j.oneWay) continue;
      j.returnScheduled = true;
      scheduleReturn(j.destX, j.destY, j.homeX, j.homeY, staySecondsForPurpose(j.purpose));
    }

    // ---- 7) 出发：按作息生成居民出行；机场游客进城 ----
    if (canSpawn) {
      const rate = computeTripRate(index, ctx.hour, weekend, weather, isMobile);
      runtime.tripAccumulator = Math.min(3, runtime.tripAccumulator + dt * rate);
      let budget = isMobile ? 1 : 2;
      let attempts = 0;
      while (runtime.tripAccumulator >= 1 && budget > 0 && attempts < 3) {
        runtime.tripAccumulator -= 1;
        attempts++;
        // 按人口加权抽一个出发住宅
        if (index.homes.length === 0) {
          runtime.tripAccumulator = 0;
          break;
        }
        let total = 0;
        for (const h of index.homes) total += h.capacity;
        let r = Math.random() * total;
        let home: CitySite = index.homes[index.homes.length - 1];
        for (const h of index.homes) {
          r -= h.capacity;
          if (r <= 0) {
            home = h;
            break;
          }
        }
        const carAvailable = householdHasCar(home, simDay);
        const trip = planTrip(index, { origin: home, homeSite: home, carAvailable, ctx });
        if (trip && spawnTrip(trip, 'outbound')) {
          budget--;
        }
      }

      // 机场进城游客：到达后逛商场/公园，再返回机场（home = 机场）
      const airports = index.airports.filter((a) => a.door || a.curb);
      if (airports.length > 0 && ctx.hour >= 6 && ctx.hour < 23) {
        runtime.touristAccumulator = Math.min(2, runtime.touristAccumulator +
          dt * (isMobile ? 0.02 : 0.085) * departureActivity(ctx.hour, weekend) * Math.sqrt(airports.length));
        if (runtime.touristAccumulator >= 1 && budget > 0) {
          runtime.touristAccumulator = 0;
          const airport = airports[Math.floor(Math.random() * airports.length)];
          const trip = planTrip(index, {
            origin: airport,
            purpose: 'tour',
            homeSite: airport,
            carAvailable: false, // 游客靠步行/公交/轨道进城
            ctx,
          });
          if (trip && !(trip.dest.x === airport.x && trip.dest.y === airport.y)) {
            spawnTrip(trip, 'outbound');
          }
        }
      }
    }

    // ---- 8) 回收已上车/放弃行程的行人 ----
    if (removePedIds.size > 0) {
      pedestriansRef.current = peds.filter((p) => !removePedIds.has(p.id));
    }
}
