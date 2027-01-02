import { siteTile } from '@/games/isocity/freeBuildings';
import { stationSeconds } from '../roam/assetPacks/transport/access';
/**
 * 城市生活调度器（City Life Director）
 *
 * 画面层所有会动的市民都从「真实出处」出发、按「真实方式」出行、在「真实去处」结束：
 *   住宅里的居民 → 按作息/天气决定出行目的（上班/上学/购物/休闲/去机场）
 *   → 引力模型选目的地 → 广义成本选方式（步行 / 自行车 / 汽车 / 公交 / 地铁 / 铁路 / 高铁 / 飞机）
 *   → 从家门口（门口淡入）出发：
 *       · 步行：沿人行道走到目的地门口/公园/学校；
 *       · 骑行/自驾：路缘下车 → 步行进楼 → 原地取车 → 骑车或开车返家 → 步行进门；
 *       · 公交：走到站牌候车 → 实际上车（挂到那辆公交车上）→ 到站下车 → 步行到目的地；
 *       · 轨道（地铁 / 铁路 / 高铁）：走到车站候车 → 等真实列车停靠 → 上车（挂到那列车上）→
 *         到目的站随车下客 → 步行到目的地；
 *   → 到达后停留，非步行出行按停留时间安排返程，开走别墅私家车的住户原车返家；
 *   → 去机场乘机的居民单程离开；机场还会定时有进城游客（机场 → 商场/公园 → 回机场）。
 *
 * 本模块不直接绘制，只维护 pedestrians / cars / nonMotorized / buses.riders 这些实体；
 * 任何实体都不会再出现在道路中间。
 */

import {
  CAR_COLORS,
  PEDESTRIAN_MAX_COUNT,
  PEDESTRIAN_MAX_COUNT_MOBILE,
} from '../constants';
import { speedMultiplierFor } from '../speedMultiplier';
import {
  findPathForMode,
  findDrivingPath,
  getDirectionToTile,
  isTraversableTileForMode,
} from '../utils';
import { createPedestrian, sendPedestrianHome } from '../pedestrianSystem';
import { fullCounter, transferCounter } from '../roam/assetPacks/streets/residents';
import { DOOR_WALK_SECONDS, staySecondsForPurpose } from './visit';
import { createCurbs, indexCurbs, releaseCurb, syncCurbs, type Curbs } from './curbParking';
import { checkCurbRoute, resolveCurb } from './curbRoute';
import {
  arrivalSeconds, disembark, parkedTile, validParking, vehicleTraveler, walkToVehicle, VEHICLE_HANDOFF_SECONDS,
} from './vehicleVisit';
import { hash01 } from '../pedestrianWeather';
import { hasVillaCar, isVilla, villaCarAppearance, villaCarsAway, type VillaType } from '../villaParking';
import { createCyclist, type NonMotorizedVehicle } from '../nonMotorizedSystem';
import type { NonMotorizedKind } from '@/lib/roadTypes';
import type {
  Bus,
  BusRider,
  Car,
  CarDirection,
  EmergencyVehicle,
  JourneyPurpose,
  ParkedVehicle,
  Pedestrian,
  PedestrianDestType,
  PedestrianJourney,
  Train,
  TrainRider,
  TravelerAppearance,
  WorldRenderState,
} from '../types';
import { isWeekendOrHoliday } from '@/games/isocity/realism/clock';
import { getPedestrianDestinationType } from '../gridFinders';
import { departureSide } from '../entrances';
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

export { staySecondsForPurpose } from './visit';

// ---- 调度参数 ----
const CYCLIST_CAP = 260;
const CYCLIST_CAP_MOBILE = 60;
const DRIVER_CAR_CAP = 110;
const DRIVER_CAR_CAP_MOBILE = 14;
/** 单辆公交最多同时载客（视觉不穿帮即可） */
const BUS_RIDER_CAP = 14;
/** 单列轨道列车最多同时载客 */
const TRAIN_RIDER_CAP = 120;
/** 候车超时（行人 age 秒）：超过则放弃等车改步行 */
const BUS_WAIT_TIMEOUT = 75;
/** 轨道候车超时：列车班次比公交稀疏（车程 + 停站一圈可能 1~2 分钟），等待上限更宽 */
const TRAIN_WAIT_TIMEOUT = 180;
const BUS_BOARD_SECONDS = 0.45;
const STATION_BOARD_SECONDS = 0.9;
const ALIGHT_SECONDS = 0.6;
const RETURN_QUEUE_CAP = 72;

type RailJourneyMode = 'metro' | 'rail' | 'high_speed';

function isRailJourneyMode(mode: string): mode is RailJourneyMode {
  return mode === 'metro' || mode === 'rail' || mode === 'high_speed';
}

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
  /** 轨道列车列表（由 trainSystem 维护；乘客上下车挂到真实车次上） */
  trainsRef: { current: Train[] };
  isMobile: boolean;
}

export interface PendingReturn {
  journeyId?: number;
  appearance?: TravelerAppearance;
  /** 换乘后入楼的原行人。室内活动结束前不会移除，不创建第二个计时器。 */
  visitor?: Pedestrian;
  /** 车位由这名访客占用，走回车旁上车后才释放。 */
  parked?: ParkedVehicle;
  carColor?: string;
  bike?: Pick<NonMotorizedVehicle, 'kind' | 'color' | 'shirtColor' | 'helmetColor' | 'hasBox' | 'boxColor'>;
  /** 触发时刻（调度器游戏秒）。有真实访客时仅作预计时间，实际由访客的进度控制。 */
  at: number;
  /** 返程出发地（本次去程的目的地建筑） */
  fromX: number;
  fromY: number;
  /** 返程目的地（家） */
  toX: number;
  toY: number;
  /** 仅自驾去程携带，停留期间车仍在外，返程需开回原车位。 */
  villaType?: VillaType;
}

export interface CityLifeRuntime {
  curbs: Curbs;
  nextJourneyId: number;
  index: CityIndex | null;
  gameTime: number;
  /** 当前无法正常出行的病人按住址汇总，不影响同楼其他住户。 */
  unavailable: Map<string, number>;
  medicalBook?: import('@/games/isocity/realism/healthcare').Healthcare;
  medicalFleet: Map<number, { live: EmergencyVehicle; saved: EmergencyVehicle }>;
  medicalTick: number;
  retryMedical: number;
  tripAccumulator: number;
  touristAccumulator: number;
  pending: PendingReturn[];
}

export function createCityLifeRuntime(): CityLifeRuntime {
  return {
    curbs: createCurbs(),
    nextJourneyId: 1,
    index: null,
    gameTime: 0,
    unavailable: new Map(),
    medicalFleet: new Map(),
    medicalTick: -1,
    retryMedical: 0,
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

function appearanceOf(ped: Pedestrian): TravelerAppearance {
  const { skinColor, shirtColor, pantsColor, hasHat, hatColor, hasBag, hasDog } = ped;
  return { skinColor, shirtColor, pantsColor, hasHat, hatColor, hasBag, hasDog };
}

export function stepCityLife(
  deps: CityLifeDeps, runtime: CityLifeRuntime, delta: number
): void {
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
    trainsRef,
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
    const removePedIds = new Set<number>();

    // ---- 1) 城市设施索引：网格变化时重建（含公交线路，随路网自动重排） ----
    const previousIndex = runtime.index;
    if (!runtime.index || runtime.index.version !== gridVersionRef.current || runtime.index.gridSize !== gridSize) {
      runtime.index = buildCityIndex({ grid, gridSize, version: gridVersionRef.current });
      indexCurbs(runtime.curbs, ws, runtime.index);
      // 迁空或拆换后，旧住户的返程不能继续占住这个地址的车位。
      runtime.pending = runtime.pending.filter(p => {
        if (!p.villaType) return true;
        const home = siteTile(grid, p.toX, p.toY)?.building;
        const valid = home?.type === p.villaType && hasVillaCar(home);
        if (!valid && p.visitor) {
          p.visitor.vehicleHandoff = undefined;
          removePedIds.add(p.visitor.id);
        }
        return valid;
      });
    }
    const index = runtime.index;
    syncCurbs(runtime.curbs, deps, index !== previousIndex);

    const clock = ws.clock ?? null;
    const hour = clock?.hour ?? 12;
    const minute = clock?.minute ?? 0;
    const weekend = clock ? isWeekendOrHoliday(clock) : false;
    const weather = clock?.weather ?? 'clear';
    const simDay = Math.floor((clock?.tick ?? 0) / 96);
    const ctx: TripContext = { hour: hour + minute / 60, weekend, weather, isMobile };
    const pedCap = isMobile ? PEDESTRIAN_MAX_COUNT_MOBILE : PEDESTRIAN_MAX_COUNT;
    const cyclistCap = isMobile ? CYCLIST_CAP_MOBILE : CYCLIST_CAP;
    const driverCarCap = isMobile ? DRIVER_CAR_CAP_MOBILE : DRIVER_CAR_CAP;
    const peds = pedestriansRef.current;

    // ---- 2) 同帧内复用的辅助函数 ----
    const driverLimitReached = () => {
      let count = 0;
      for (const car of carsRef.current) if (car.driver && ++count >= driverCarCap) return true;
      return false;
    };
    // 去程在途的私家车预留一个返程名额，到站后转换为正式记录。
    const returnQueueFull = () => {
      let count = 0;
      // 持有真实行人的停留已经受行人上限约束，不能挤掉别墅住户预留的车位。
      for (const p of runtime.pending) if (p.villaType || !p.parked) count++;
      for (const { driver } of carsRef.current) {
        if (driver?.villaType && driver.leg === 'outbound' && !driver.returnScheduled) count++;
      }
      return count >= RETURN_QUEUE_CAP;
    };
    const scheduleReturn = (trip: Omit<PendingReturn, 'at'>, stay: number) => {
      if (!trip.parked && returnQueueFull()) return false;
      runtime.pending.push({
        at: runtime.gameTime + Math.max(1, stay),
        ...trip,
      });
      return true;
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
      if (spec.startState === 'exiting_door') {
        ped.sidewalkSide = departureSide(grid, spec.doorX, spec.doorY, path) ?? ped.sidewalkSide;
      }
      ped.returningHome = spec.returningHome;
      ped.journey = spec.journey;
      return ped;
    };

    /** 步行/骑行/汽车/公交/轨道 的出行实体生成（去程与返程共用） */
    const spawnTrip = (
      trip: PlannedTrip,
      leg: 'outbound' | 'inbound',
      returning?: PendingReturn
    ): boolean => {
      const { origin, dest, purpose, mode, choice } = trip;
      const inbound = leg === 'inbound';
      const oneWay = purpose === 'travel';
      if (!inbound && fullCounter(dest, purpose === 'work', peds)) return false;
      // 只对成功出发的新行程分配编号。返程的交通方式可能与去程不同。
      const journeyId = () => returning?.journeyId ?? runtime.nextJourneyId++;
      const addPed = (ped: Pedestrian | null) => {
        if (!ped?.journey) return false;
        ped.journey.journeyId = journeyId();
        if (returning?.visitor) {
          // 同一帧切换到返程段，保留衣着及结账后拿到的购物袋，不重复占用行人名额。
          Object.assign(ped, appearanceOf(returning.visitor));
          transferCounter(returning.visitor, ped);
          returning.visitor.visitSlot = undefined;
          removePedIds.add(returning.visitor.id);
        } else if (returning?.appearance) Object.assign(ped, returning.appearance);
        if (returning?.bike) ped.shirtColor = returning.bike.shirtColor;
        peds.push(ped);
        return true;
      };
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
          if (!returning?.visitor && peds.length >= pedCap) return false;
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
          return addPed(ped);
        }

        case 'bike': {
          if (!origin.bikeCurb || !dest.bikeCurb) return false;
          if (nonMotorizedVehiclesRef.current.length >= cyclistCap) return false;
          const preferred: NonMotorizedKind = returning?.bike?.kind ?? (Math.random() < 0.62 ? 'bicycle' : 'ebike');
          // 规划骑行路线（分模式最短路：优先自行车道）；首选车型不可达时退回自行车
          let kind: NonMotorizedKind = preferred;
          const a = origin.bikeCurb, b = dest.bikeCurb;
          const cyclePath = (mode: NonMotorizedKind) =>
            isTraversableTileForMode(grid, gridSize, a.x, a.y, mode) &&
            isTraversableTileForMode(grid, gridSize, b.x, b.y, mode)
              ? findPathForMode(grid, gridSize, a.x, a.y, b.x, b.y, mode) : null;
          let path = cyclePath(kind);
          if (!returning?.bike && kind !== 'bicycle' && (!path || path.length < 2)) {
            kind = 'bicycle';
            path = cyclePath(kind);
          }
          if (!path || path.length < 2) return false;
          const direction = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y);
          if (!direction) return false;
          const id = journeyId();
          const cyclist = createCyclist({
            id: nonMotorizedIdRef.current++,
            journeyId: id,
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
              homeX: inbound ? dest.x : origin.x,
              homeY: inbound ? dest.y : origin.y,
              oneWay,
            },
          });
          if (returning?.bike?.kind === kind) Object.assign(cyclist, returning.bike);
          if (returning?.appearance) cyclist.shirtColor = returning.appearance.shirtColor;
          cyclist.journey!.appearance = returning?.appearance ?? vehicleTraveler(id, cyclist.shirtColor);
          cyclist.departingFrom = returning?.parked;
          nonMotorizedVehiclesRef.current.push(cyclist);
          return true;
        }

        case 'car': {
          if (!origin.curb || !dest.curb || driverLimitReached()) return false;
          const home = inbound ? dest : origin;
          const villaType = isVilla(home.type) ? home.type : undefined;
          // 居民自驾沿路网顺行：按车道箭头行驶，不逆行
          const path = findDrivingPath(grid, gridSize, origin.curb.x, origin.curb.y, dest.curb.x, dest.curb.y);
          if (!path || path.length < 2) return false;
          // 单行路可能只通去程，确认能开回来再驶离车位。
          if (villaType && !inbound && !findDrivingPath(grid, gridSize, dest.curb.x, dest.curb.y, origin.curb.x, origin.curb.y)) return false;
          const direction = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y);
          if (!direction) return false;
          const laneSign = direction === 'north' || direction === 'east' ? 1 : -1;
          const privateCar = villaType && villaCarAppearance(home.x, home.y, siteTile(grid, home.x, home.y)?.building.freeLot);
          const id = journeyId();
          carsRef.current.push({
            id: carIdRef.current++,
            tileX: path[0].x,
            tileY: path[0].y,
            direction,
            progress: 0,
            speed: 0.32 + Math.random() * 0.3,
            age: 0,
            maxAge: 900,
            color: privateCar?.color ?? returning?.carColor ?? CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
            laneOffset: laneSign * (4 + Math.random() * 2),
            departingFrom: returning?.parked,
            ...(privateCar && !inbound ? {
              parking: { lotKey: `${home.x},${home.y}`, slot: 0, phase: 'exiting', progress: 0, seed: privateCar.seed },
            } : { fadeIn: 0 }),
            driver: {
              journeyId: id,
              appearance: returning?.appearance ?? vehicleTraveler(id),
              path,
              pathIndex: 0,
              leg,
              purpose,
              destX: dest.x,
              destY: dest.y,
              homeX: home.x,
              homeY: home.y,
              villaType,
              arrived: false,
              oneWay,
            },
          });
          return true;
        }

        case 'bus': {
          const { lineId, boardStop, alightStop } = choice;
          if (lineId === undefined || !boardStop || !alightStop || !origin.door) return false;
          if (!returning?.visitor && peds.length >= pedCap) return false;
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
          return addPed(ped);
        }

        case 'metro':
        case 'rail':
        case 'high_speed': {
          const board = choice.boardStation;
          const alight = choice.alightStation;
          if (choice.lineId === undefined) return false;
          if (!board || !alight || !board.door || !alight.door || !origin.door) return false;
          if (!returning?.visitor && peds.length >= pedCap) return false;
          const feeder = choice.feeder;
          if (feeder) {
            // 接驳公交：先走到公交站牌候车，乘公交到轨道站旁的站牌，下车后步行进站换乘轨道
            const ped = createDoorPed({
              fromDoor: origin.door,
              toDoor: { x: feeder.boardStop.roadX, y: feeder.boardStop.roadY },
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
                lineId: feeder.lineId,
                boardX: feeder.boardStop.roadX,
                boardY: feeder.boardStop.roadY,
                alightX: feeder.alightStop.roadX,
                alightY: feeder.alightStop.roadY,
                transfer: {
                  mode,
                  lineId: choice.lineId,
                  boardStationX: board.x,
                  boardStationY: board.y,
                  stationDoorX: board.door.x,
                  stationDoorY: board.door.y,
                  alightStationX: alight.x,
                  alightStationY: alight.y,
                },
              },
              returningHome: false, // 接驳段只是中途换乘
              startState: 'exiting_door',
              doorX: origin.x,
              doorY: origin.y,
            });
            return addPed(ped);
          }
          // 走到上车站候车：只有当真实列车在该站停靠时才上车（见下方 waiting_transit / boarding_transit）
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
              lineId: choice.lineId,
              boardX: board.x,
              boardY: board.y,
              alightStationX: alight.x,
              alightStationY: alight.y,
            },
            returningHome: false,
            startState: 'exiting_door',
            doorX: origin.x,
            doorY: origin.y,
          });
          return addPed(ped);
        }

        default:
          return false;
      }
    };

    // 路缘被拆或返程禁行，放弃取车，保留原行人从当前位置步行返家。
    const abandonPickup = (ped: Pedestrian) => {
      releaseCurb(runtime.curbs, ped.vehicleHandoff);
      ped.vehicleHandoff = undefined;
      if (ped.journey) {
        ped.journey.pocketed = false;
        ped.journey.returnScheduled = false;
        ped.journey.mode = 'walk';
      }
      if (ped.state !== 'inside_building' &&
          !sendPedestrianHome(ped, grid, gridSize, ped.tileX, ped.tileY)) removePedIds.add(ped.id);
    };

    // ---- 3) 到期的返程：目的地 → 家 ----
    if (runtime.pending.length > 0) {
      // 户外活动因天气或超时中断时，原行人会直接步行回家。
      // 先按行程编号撤销预约，避免同一帧到期时又生成一趟返程。
      for (const ped of peds) {
        const j = ped.journey;
        if (!ped.returningHome || !j?.returnScheduled || j.journeyId == null) continue;
        const i = runtime.pending.findIndex(p => p.journeyId === j.journeyId);
        if (i !== -1) runtime.pending.splice(i, 1);
        j.returnScheduled = false;
        releaseCurb(runtime.curbs, ped.vehicleHandoff);
        ped.vehicleHandoff = undefined;
      }
      const due: PendingReturn[] = [];
      for (let i = runtime.pending.length - 1; i >= 0; i--) {
        const trip = runtime.pending[i];
        const { visitor, parked, at } = trip;
        if (visitor && parked) {
          if (!visitor.journey?.returnScheduled ||
              (parked.bay && !parked.revoked && runtime.curbs.occupied.get(parked.bay.key) !== parked)) {
            runtime.pending.splice(i, 1);
            continue;
          }
          if (index !== previousIndex) {
            const home = findSiteAt(index, trip.toX, trip.toY);
            const dest = findSiteAt(index, trip.fromX, trip.fromY);
            const lostHome = !home || home.role !== 'home';
            const lostDest = !dest?.door || dest.type !== (previousIndex && findSiteAt(previousIndex, trip.fromX, trip.fromY)?.type);
            if (lostHome || lostDest || (parked.revoked && visitor.state !== 'inside_building')) {
              if (!lostHome) {
                if (lostDest && visitor.state === 'inside_building') visitor.state = 'walking';
                abandonPickup(visitor);
              } else {
                releaseCurb(runtime.curbs, parked);
                removePedIds.add(visitor.id);
              }
              runtime.pending.splice(i, 1);
              continue;
            }
          }
          if (visitor.state === 'inside_building' || visitor.state === 'at_recreation') {
            if (visitor.activityProgress < 1) {
              trip.at = runtime.gameTime + (1 - visitor.activityProgress) * visitor.activityDuration;
              continue;
            }
            const site = findSiteAt(index, trip.fromX, trip.fromY);
            if (!site || !walkToVehicle(grid, parked, site, visitor)) {
              abandonPickup(visitor);
              runtime.pending.splice(i, 1);
            }
            continue;
          }
          if (visitor.state !== 'boarding_transit') continue;
          visitor.buildingEntryProgress = Math.min(1, visitor.buildingEntryProgress + dt / VEHICLE_HANDOFF_SECONDS);
          if (visitor.buildingEntryProgress < 1) continue;
          if (parked.mode === 'car' ? driverLimitReached() : nonMotorizedVehiclesRef.current.length >= cyclistCap) continue;
          due.push(trip);
          runtime.pending.splice(i, 1);
          continue;
        }
        // 只有行人真正走回门内才接续返程。
        if (visitor ? visitor.activityProgress >= 1 : at <= runtime.gameTime) {
          due.push(runtime.pending[i]);
          runtime.pending.splice(i, 1);
        }
      }
      if (due.length > 0) {
        due.sort((a, b) => a.at - b.at);
        for (const p of due) {
          if (((p.villaType || p.parked?.mode === 'car') && driverLimitReached()) ||
              (p.parked?.mode === 'bike' && nonMotorizedVehiclesRef.current.length >= cyclistCap)) {
            // 无空余车辆配额时保留原车，稍后再出发。
            p.at = runtime.gameTime + 1;
            runtime.pending.push(p);
            continue;
          }
          const from = findSiteAt(index, p.fromX, p.fromY);
          const home = findSiteAt(index, p.toX, p.toY);
          if (!from || !home) {
            if (p.visitor && p.parked && home) abandonPickup(p.visitor);
            else if (p.visitor) removePedIds.add(p.visitor.id);
            continue;
          }
          if (p.parked && p.visitor) {
            const { mode } = p.parked;
            const curb = parkedTile(p.parked);
            const origin = mode === 'car' ? { ...from, curb } : { ...from, bikeCurb: curb };
            p.appearance = appearanceOf(p.visitor);
            if (validParking(grid, p.parked) && curb.x === p.visitor.tileX && curb.y === p.visitor.tileY &&
                spawnTrip({ origin, dest: home, purpose: 'home', mode, choice: { mode } }, 'inbound', p)) {
              removePedIds.add(p.visitor.id);
            } else {
              abandonPickup(p.visitor);
            }
            continue;
          }
          if (p.villaType) {
            if (home.type === p.villaType) {
              spawnTrip({ origin: from, dest: home, purpose: 'home', mode: 'car', choice: { mode: 'car' } }, 'inbound', p);
            }
            continue;
          }
          // 尚无开放室内的建筑继续按计时返程。原车仍留在目的地，不改换另一辆车。
          if (p.bike || (p.carColor && !isVilla(home.type))) {
            const mode = p.bike ? 'bike' : 'car';
            spawnTrip({ origin: from, dest: home, purpose: 'home', mode, choice: { mode } }, 'inbound', p);
            continue;
          }
          const carAvailable = !p.visitor && !isVilla(home.type) && householdHasCar(home, simDay);
          const trip = planTrip(index, {
            origin: from,
            dest: home,
            purpose: 'home',
            homeSite: home,
            carAvailable,
            bikeAvailable: !p.visitor,
            ctx,
          });
          if (trip && spawnTrip(trip, 'inbound', p)) continue;
          // 线路中止或车站拆除时让原行人自己步行回家。
          if (p.visitor?.journey) {
            p.visitor.journey.pocketed = false;
            p.visitor.journey.returnScheduled = false;
          }
        }
      }
    }

    // 车辆换成步行实体时，原车仅留作车位数据，不再参与路上移动和碰撞。
    const startVisit = (vehicle: ParkedVehicle, trip: Omit<PendingReturn, 'at'>, inbound: boolean) => {
      const site = findSiteAt(index, trip.fromX, trip.fromY);
      const decision = resolveCurb(runtime, grid, vehicle, site, peds.length >= pedCap + 16);
      if (!site || decision !== 'park') return decision;
      const ped = disembark(grid, vehicle, site, pedestrianIdRef.current);
      if (!ped) return 'timer';
      if (vehicle.bay) runtime.curbs.occupied.set(vehicle.bay.key, vehicle);
      pedestrianIdRef.current++;
      peds.push(ped);
      if (!inbound) {
        const toDoor = arrivalSeconds(vehicle) + (ped.path.length - 1) / ped.speed + DOOR_WALK_SECONDS;
        scheduleReturn({ ...trip, visitor: ped, parked: vehicle }, toDoor);
      }
      return 'park';
    };
    for (let i = carsRef.current.length - 1; i >= 0; i--) {
      const car = carsRef.current[i];
      const drv = car.driver;
      if (index !== previousIndex && drv && car.curbSearch) checkCurbRoute(runtime, grid, { mode: 'car', car });
      if (!drv || (!drv.arrived && car.curbSearch?.state !== 'waiting') || drv.returnScheduled || drv.oneWay) continue;
      if (car.parking?.phase === 'parking' && (car.parking.progress ?? 0) < 1) continue;
      const trip = {
        fromX: drv.destX, fromY: drv.destY, toX: drv.homeX, toY: drv.homeY,
        journeyId: drv.journeyId, villaType: drv.villaType, carColor: car.color, appearance: drv.appearance,
      };
      const arrival = drv.path.at(-1);
      const decision = arrival?.x === car.tileX && arrival.y === car.tileY
        ? startVisit({ mode: 'car', car }, trip, drv.leg === 'inbound') : 'timer';
      if (car.curbSearch?.state === 'waiting') car.unloadTimer = undefined;
      if (decision === 'driving') continue;
      drv.returnScheduled = true;
      if (decision === 'park') {
        carsRef.current.splice(i, 1);
      } else {
        if (!car.parking && !car.unloadTimer && arrival?.x === car.tileX && arrival.y === car.tileY) car.unloadTimer = .9;
        if (drv.leg === 'outbound') scheduleReturn(trip, staySecondsForPurpose(drv.purpose));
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
        const transfer = rider.transfer;
        // 接驳换乘：下车后走向轨道站房门口进站（而不是最终目的地）
        const walkTarget = transfer ? { x: transfer.stationDoorX, y: transfer.stationDoorY } : destDoor;
        const path = findPathForMode(grid, gridSize, rider.alightX, rider.alightY, walkTarget.x, walkTarget.y, 'pedestrian');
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
        ped.stopDoor = { id: bus.id, tileX: bus.tileX, tileY: bus.tileY, direction: bus.direction, progress: bus.progress };
        ped.doorX = rider.alightX;
        ped.doorY = rider.alightY;
        ped.returningHome = transfer ? false : inbound; // 换乘继续行程，不算回家
        if (rider.appearance) Object.assign(ped, rider.appearance);
        ped.journey = transfer
          ? {
              journeyId: rider.journeyId,
              mode: transfer.mode,
              purpose: rider.purpose,
              leg: rider.leg,
              walkTo: 'station',
              pocketed: rider.pocketed,
              oneWay: rider.oneWay,
              lineId: transfer.lineId,
              boardX: transfer.boardStationX,
              boardY: transfer.boardStationY,
              alightStationX: transfer.alightStationX,
              alightStationY: transfer.alightStationY,
            }
          : {
              journeyId: rider.journeyId,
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

    // ---- 4b) 轨道列车到站下客：列车在站停靠时，把到站乘客放回站台，转成下车行人 ----
    const trains = trainsRef?.current ?? [];
    for (const train of trains) {
      const riders = train.riders;
      if (!riders || riders.length === 0) continue;
      if (!train.atStation || !(train.stationWaitTimer > 0)) continue;
      if (train.stopX === undefined || train.stopY === undefined) continue;
      for (let i = riders.length - 1; i >= 0; i--) {
        const rider = riders[i];
        if (rider.alightStationX !== train.stopX || rider.alightStationY !== train.stopY) continue;
        const station = findSiteAt(index, rider.alightStationX, rider.alightStationY);
        const destDoor = destinationDoorTile(rider.destX, rider.destY);
        const startDoor = station?.door ?? destDoor;
        const path = findPathForMode(grid, gridSize, startDoor.x, startDoor.y, destDoor.x, destDoor.y, 'pedestrian');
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
        ped.doorX = rider.alightStationX;
        ped.doorY = rider.alightStationY;
        ped.trainDoor = { id: train.id, tileX: train.tileX, tileY: train.tileY, direction: train.direction, progress: train.progress };
        ped.returningHome = inbound;
        if (rider.appearance) Object.assign(ped, rider.appearance);
        ped.journey = {
          journeyId: rider.journeyId,
          mode: rider.mode,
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
    /** 在某线路、某站正停靠（车门打开）的列车，且还有载客余量 */
    const findTrainAtStop = (
      lineId: number | undefined,
      stationX: number | undefined,
      stationY: number | undefined
    ): Train | undefined => {
      if (lineId === undefined || stationX === undefined || stationY === undefined) return undefined;
      return trains.find(
        (t) =>
          t.lineId === lineId &&
          t.atStation &&
          t.stationWaitTimer > 0 &&
          t.stopX === stationX &&
          t.stopY === stationY &&
          (t.riders?.length ?? 0) < TRAIN_RIDER_CAP
      );
    };
    /** 等车太久或线路取消：放弃公交，直接步行去最终目的地 */
    const giveUpTransitWalk = (ped: Pedestrian, j: PedestrianJourney) => {
      ped.accessTime = ped.shelter = ped.stopDoor = ped.trainDoor = undefined;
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

    /** 公交车沿其当前行驶方向还要经过多少个停靠站才到下车格（不在该线路上为 Infinity） */
    const busStepsToAlight = (bus: Bus, alightX: number | undefined, alightY: number | undefined): number => {
      if (alightX === undefined || alightY === undefined) return Number.POSITIVE_INFINITY;
      const indices = bus.stopPathIndices ?? [];
      const path = bus.path;
      for (const idx of indices) {
        const t = path[idx];
        if (!t) continue;
        if (Math.abs(t.x - alightX) + Math.abs(t.y - alightY) <= 1) {
          return idx >= bus.pathIndex ? idx - bus.pathIndex : (path.length - 1 - bus.pathIndex) + idx;
        }
      }
      return Number.POSITIVE_INFINITY;
    };
    /**
     * 在本站停靠、还有余位、且沿当前行驶方向会经过下车站的公交（双向对开时优先最少站数到达的那辆）。
     * 满载或方向不顺的车不接本乘客。
     */
    const findBusAtStop = (
      lineId: number | undefined,
      x: number,
      y: number,
      alightX: number | undefined,
      alightY: number | undefined,
      range: number
    ): Bus | undefined => {
      if (lineId === undefined) return undefined;
      let best: Bus | undefined;
      let bestSteps = Number.POSITIVE_INFINITY;
      for (const b of busesRef.current) {
        if (b.lineId !== lineId || !(b.stopTimer > 0)) continue;
        if (Math.abs(b.tileX - x) + Math.abs(b.tileY - y) > range) continue;
        if ((b.riders?.length ?? 0) >= BUS_RIDER_CAP) continue; // 满载不停
        const steps = busStepsToAlight(b, alightX, alightY);
        if (steps < bestSteps) {
          bestSteps = steps;
          best = b;
        }
      }
      return best;
    };

    for (const ped of peds) {
      const j = ped.journey;
      if (!j) continue;
      switch (ped.state) {
        case 'waiting_transit': {
          ped.accessTime = (ped.accessTime ?? 0) + dt;
          // 轨道候车：等所属线路的列车在本站停靠后再上车
          if (isRailJourneyMode(j.mode)) {
            const lineAlive =
              j.lineId !== undefined && index.railLines.some((l) => l.id === j.lineId && l.kind === j.mode);
            if (!lineAlive || ped.accessTime > TRAIN_WAIT_TIMEOUT) {
              giveUpTransitWalk(ped, j);
              break;
            }
            const station = grid[j.boardY ?? -1]?.[j.boardX ?? -1];
            if (ped.accessTime >= Math.max(.4, stationSeconds(station))) {
              const train = findTrainAtStop(j.lineId, j.boardX, j.boardY);
              if (train && train.stationWaitTimer >= STATION_BOARD_SECONDS - dt) {
                ped.trainDoor = { id: train.id, tileX: train.tileX, tileY: train.tileY, direction: train.direction, progress: train.progress };
                ped.state = 'boarding_transit';
                ped.buildingEntryProgress = 0;
              }
            }
            break;
          }
          if (!ped.shelter && j.lineId !== undefined) {
            const lineId = j.lineId;
            const stop = index.busStops.find(s => s.roadX === ped.tileX && s.roadY === ped.tileY &&
              s.lineIds.includes(lineId));
            if (stop) ped.shelter = { x: stop.x, y: stop.y };
          }
          const lineAlive = j.lineId !== undefined && lineIds.has(j.lineId);
          if (!lineAlive || ped.accessTime > BUS_WAIT_TIMEOUT) {
            giveUpTransitWalk(ped, j);
            break;
          }
          // 有该线路的公交正在本站停靠（方向对、未满载）→ 开始上车
          if (ped.accessTime >= (ped.shelter ? 1.6 : .4)) {
            const bus = findBusAtStop(j.lineId, ped.tileX, ped.tileY, j.alightX, j.alightY, 1);
            if (bus && bus.stopTimer >= BUS_BOARD_SECONDS - dt) {
              ped.stopDoor = { id: bus.id, tileX: bus.tileX, tileY: bus.tileY, direction: bus.direction, progress: bus.progress };
              ped.state = 'boarding_transit';
              ped.buildingEntryProgress = 0;
            }
          }
          break;
        }
        case 'boarding_transit': {
          if (j.walkTo === 'vehicle') break; // 由车位预约推进，不能再走公共交通的上车分支。
          if (isRailJourneyMode(j.mode)) {
            // 轨道上车：站台淡出后挂到那列停靠列车的乘客名单上
            ped.buildingEntryProgress += dt / STATION_BOARD_SECONDS;
            if (ped.buildingEntryProgress >= 1) {
              const train = findTrainAtStop(j.lineId, j.boardX, j.boardY);
              if (train && (!ped.trainDoor || train.id === ped.trainDoor.id) && j.alightStationX !== undefined && j.alightStationY !== undefined) {
                if (!train.riders) train.riders = [];
                const rider: TrainRider = {
                  journeyId: j.journeyId,
                  appearance: appearanceOf(ped),
                  mode: j.mode,
                  alightStationX: j.alightStationX,
                  alightStationY: j.alightStationY,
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
                train.riders.push(rider);
                removePedIds.add(ped.id);
              } else {
                // 车已发车：回到候车（超时后改步行）
                ped.state = 'waiting_transit';
                ped.buildingEntryProgress = 0;
              }
            }
            break;
          }
          if (j.walkTo === 'stop') {
            // 公交上车：车门处淡出，挂到那辆公交车的乘客名单上（须仍停站、方向对、未满载）
            ped.buildingEntryProgress += dt / BUS_BOARD_SECONDS;
            if (ped.buildingEntryProgress >= 1) {
              const bus = findBusAtStop(j.lineId, ped.tileX, ped.tileY, j.alightX, j.alightY, 2);
              if (bus && (!ped.stopDoor || bus.id === ped.stopDoor.id) && j.alightX !== undefined && j.alightY !== undefined) {
                if (!bus.riders) bus.riders = [];
                const rider: BusRider = {
                  journeyId: j.journeyId,
                  appearance: appearanceOf(ped),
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
                  transfer: j.transfer,
                };
                bus.riders.push(rider);
                removePedIds.add(ped.id);
              } else {
                // 车不在了/已满载/方向不对：回到候车（超时后改步行）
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
          if (ped.vehicleHandoff && ped.age === 0) break;
          const out = ped.trainDoor && stationSeconds(grid[ped.doorY ?? -1]?.[ped.doorX ?? -1]);
          ped.buildingEntryProgress += dt / (ped.vehicleHandoff ? arrivalSeconds(ped.vehicleHandoff) : out || ALIGHT_SECONDS);
          if (ped.buildingEntryProgress >= 1) {
            ped.buildingEntryProgress = 0;
            ped.trainDoor = ped.stopDoor = undefined;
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
      if (ped.cruise || ped.returningHome || !j || j.leg !== 'outbound' || j.returnScheduled || j.oneWay || !j.pocketed) continue;
      if (ped.state !== 'inside_building' && ped.state !== 'at_recreation') continue;
      // A cruise can outlast the nominal visit. Reserve the return only once ashore.
      if (!ped.sailed && ped.activityProgress < .67 &&
          ['marina_docks_small', 'pier_large'].includes(siteTile(grid, ped.destX, ped.destY)?.building.type ?? 'empty')) continue;
      const indoors = ped.state === 'inside_building';
      const stay = (1 - ped.activityProgress) * (ped.activityDuration || 30);
      j.returnScheduled = scheduleReturn({
        fromX: ped.destX, fromY: ped.destY, toX: ped.homeX, toY: ped.homeY,
        journeyId: j.journeyId, appearance: appearanceOf(ped),
        visitor: indoors ? ped : undefined,
      }, indoors ? stay : stay + 1);
      if (!j.returnScheduled) j.pocketed = false;
    }
    for (let i = nonMotorizedVehiclesRef.current.length - 1; i >= 0; i--) {
      const v = nonMotorizedVehiclesRef.current[i];
      const j = v.journey;
      if (index !== previousIndex && j && v.curbSearch) checkCurbRoute(runtime, grid, { mode: 'bike', bike: v });
      if (!j || (!v.arrived && v.curbSearch?.state !== 'waiting') || j.returnScheduled || j.oneWay) continue;
      if (v.goal?.x !== v.tileX || v.goal.y !== v.tileY) {
        j.returnScheduled = true;
        continue;
      }
      const { kind, color, shirtColor, helmetColor, hasBox, boxColor } = v;
      const trip = {
        fromX: j.destX, fromY: j.destY, toX: j.homeX, toY: j.homeY, journeyId: v.journeyId,
        bike: { kind, color, shirtColor, helmetColor, hasBox, boxColor }, appearance: j.appearance,
      };
      const decision = startVisit({ mode: 'bike', bike: v }, trip, j.leg === 'inbound');
      if (v.curbSearch?.state === 'waiting') v.fadeOut = undefined;
      if (decision === 'driving') continue;
      j.returnScheduled = true;
      if (decision === 'park') {
        nonMotorizedVehiclesRef.current.splice(i, 1);
      } else {
        v.fadeOut ??= .65;
        if (j.leg === 'outbound') scheduleReturn(trip, staySecondsForPurpose(j.purpose));
      }
    }

    // ---- 7) 出发：按作息生成居民出行；机场游客进城 ----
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
      const available = (h: CitySite) => runtime.unavailable.size ?
        Math.max(0, h.capacity - (runtime.unavailable.get(h.x + ',' + h.y) ?? 0)) : h.capacity;
      for (const h of index.homes) total += available(h);
      if (!total) break;
      let r = Math.random() * total;
      let home: CitySite = index.homes[index.homes.length - 1];
      for (const h of index.homes) {
        r -= available(h);
        if (r < 0) {
          home = h;
          break;
        }
      }
      const carAvailable = isVilla(home.type)
        ? !returnQueueFull() && !villaCarsAway(carsRef.current, runtime.pending).has(`${home.x},${home.y}`)
        : householdHasCar(home, simDay);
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

    // ---- 8) 回收已上车/放弃行程的行人 ----
    if (removePedIds.size > 0) {
      pedestriansRef.current = peds.filter((p) => !removePedIds.has(p.id));
    }
}
