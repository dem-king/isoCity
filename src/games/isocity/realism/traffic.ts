/**
 * L1 交通层（ISOCITY_REALISM_PLAN.md §3.1 / §3.2）
 *
 * 单 tick 流程：先按上一 tick 的 roadStates.speed 推进现有 trip → 结算到达
 * → 生成本 tick 新 trip（作息曲线 + 引力分配 + 方式选择）→ 计算新 flow 与 BPR 速度写入 roadStates。
 */

import type { BuildingType } from '../types/buildings';
import type { Tile, ZoneType } from '@/types/game';
import type { DestType, RoadSegmentState, Trip, TripMode, WorldClock } from '../types/realism';
import type { GameState } from '../types/game';
import { COMMERCIAL_BUILDINGS } from '../types/buildings';
import { isCarRoadType, isRoadType, ROAD_TYPE_META } from '@/lib/roadTypes';
import { isVehicleGateType } from '../types/orientation';
import {
  departureProbability,
  type RealismConfig,
} from '../config/realism';
import { isWeekendOrHoliday } from './clock';
import {
  BRIDGE_FREE_SPEED,
  buildRoadGraph,
  findRoadPath,
  nearestRoadNode,
  pathNodesToCoords,
  type RoadGraph,
} from './roadGraph';

export interface TrafficLayerResult {
  trips: Trip[];
  roadStates: Record<string, RoadSegmentState>;
  avgArrivedCommuteMin: number | null;
  arrivedWeight: number;
  generatedTrips: number;
  generatedGroups: number;
  peakCongestion: number;
  overflowCount: number;
}

interface Anchor {
  x: number;
  y: number;
  capacity: number;
}

const COMMERCIAL_SET = new Set<string>(COMMERCIAL_BUILDINGS);

const PARK_TYPES = new Set<string>([
  'park', 'park_large', 'tennis', 'basketball_courts', 'playground_small', 'playground_large',
  'baseball_field_small', 'soccer_field_small', 'football_field', 'baseball_stadium',
  'community_center', 'swimming_pool', 'skate_park', 'mini_golf_course', 'bleachers_field',
  'go_kart_track', 'amphitheater', 'greenhouse_garden', 'animal_pens_farm', 'cabin_house',
  'campground', 'marina_docks_small', 'pier_large', 'roller_coaster_small', 'community_garden',
  'pond_park', 'park_gate', 'mountain_lodge', 'mountain_trailhead', 'plaza', 'fountain',
  // 小区休闲设施也会吸引居民驾车/步行前往
  'community_plot', 'fitness_equipment', 'kids_slide', 'community_pavilion',
  'pet_corner', 'half_basketball', 'parcel_station', 'parcel_lockers',
]);

function isOperational(tile: Tile): boolean {
  const b = tile.building;
  if (b.abandoned) return false;
  if (b.constructionProgress !== undefined && b.constructionProgress < 100) return false;
  if (b.onFire) return false;
  return true;
}

/** mulberry32 —— 确定性伪随机，保证同 tick 同输入可复现 */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function speedAtTile(
  grid: Tile[][],
  roadStates: Record<string, RoadSegmentState> | undefined,
  x: number,
  y: number,
  weatherFactor: number
): number {
  const st = roadStates?.[`${x},${y}`];
  if (st && st.speed > 0) return st.speed;
  const type = grid[y]?.[x]?.building.type;
  if (type === 'bridge') return BRIDGE_FREE_SPEED * weatherFactor;
  if (isVehicleGateType(type)) return 3.0 * weatherFactor;
  if (type && isCarRoadType(type) && isRoadType(type)) return ROAD_TYPE_META[type].freeSpeed * weatherFactor;
  return 6 * weatherFactor;
}

function pickDestType(hour: number, weekend: boolean, rng: () => number): DestType {
  let weights: Array<[DestType, number]>;
  if (weekend) {
    if (hour >= 9 && hour <= 19) {
      weights = [['shop', 0.44], ['park', 0.38], ['job', 0.16], ['school', 0.02]];
    } else {
      weights = [['shop', 0.42], ['job', 0.22], ['park', 0.3], ['school', 0.06]];
    }
  } else if (hour >= 6 && hour <= 9) {
    weights = [['job', 0.66], ['school', 0.23], ['shop', 0.06], ['park', 0.05]];
  } else if (hour >= 10 && hour <= 15) {
    weights = [['shop', 0.42], ['job', 0.2], ['park', 0.24], ['school', 0.14]];
  } else if (hour >= 16 && hour <= 19) {
    weights = [['shop', 0.44], ['job', 0.2], ['park', 0.3], ['school', 0.06]];
  } else {
    weights = [['shop', 0.4], ['job', 0.25], ['park', 0.3], ['school', 0.05]];
  }
  let r = rng();
  for (const [type, w] of weights) {
    if (r < w) return type;
    r -= w;
  }
  return weights[weights.length - 1][0];
}

function pickGravityDestination(
  anchors: Anchor[],
  originX: number,
  originY: number,
  config: RealismConfig,
  rng: () => number
): Anchor | null {
  if (anchors.length === 0) return null;
  let total = 0;
  const weights = new Array<number>(anchors.length);
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const dist = Math.abs(a.x - originX) + Math.abs(a.y - originY);
    const c = Math.max(0.75, dist * config.minutesPerTileCar);
    const w = Math.pow(Math.max(1, a.capacity), config.gravityGamma) / Math.pow(c, config.gravityDelta);
    weights[i] = w;
    total += w;
  }
  if (total <= 0) return null;
  // 最多检查 64 个候选做截断采样，避免极端情况下遍历过长
  let r = rng() * total;
  for (let i = 0; i < anchors.length; i++) {
    r -= weights[i];
    if (r <= 0) return anchors[i];
  }
  return anchors[anchors.length - 1];
}

interface DestinationLists {
  jobs: Anchor[];
  shops: Anchor[];
  schools: Anchor[];
  parks: Anchor[];
  transitStops: Anchor[];
}

function collectCityAnchors(grid: Tile[][], size: number): {
  homes: Array<{ x: number; y: number; pop: number; zone: ZoneType }>;
  dests: DestinationLists;
  totalPop: number;
} {
  const homes: Array<{ x: number; y: number; pop: number; zone: ZoneType }> = [];
  const jobs: Anchor[] = [];
  const shops: Anchor[] = [];
  const schools: Anchor[] = [];
  const parks: Anchor[] = [];
  const transitStops: Anchor[] = [];
  let totalPop = 0;

  for (let y = 0; y < size; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < size; x++) {
      const tile = row[x];
      if (!tile) continue;
      const b = tile.building;
      const type = b.type as BuildingType;
      if (!isOperational(tile)) continue;
      if (b.population > 0) {
        homes.push({ x, y, pop: b.population, zone: tile.zone });
        totalPop += b.population;
      }
      if (b.jobs > 0) {
        jobs.push({ x, y, capacity: b.jobs });
        if (COMMERCIAL_SET.has(type)) {
          shops.push({ x, y, capacity: b.jobs });
        }
      }
      if (type === 'school') {
        schools.push({ x, y, capacity: Math.round(160 * Math.pow(1.5, Math.max(0, b.level - 1))) });
      } else if (type === 'university') {
        schools.push({ x, y, capacity: Math.round(260 * Math.pow(1.5, Math.max(0, b.level - 1))) });
      }
      if (PARK_TYPES.has(type)) {
        parks.push({ x, y, capacity: 40 + 10 * (b.level || 1) });
      }
      if (type === 'subway_station' || type === 'rail_station') {
        transitStops.push({ x, y, capacity: 1 });
      }
    }
  }

  return { homes, dests: { jobs, shops, schools, parks, transitStops }, totalPop };
}

function nearTransit(stops: Anchor[], x: number, y: number, radius: number): boolean {
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    if (Math.abs(s.x - x) + Math.abs(s.y - y) <= radius) return true;
  }
  return false;
}

interface ModeCost {
  mode: TripMode;
  utility: number;
  cost: number;
}

function chooseMode(
  originX: number,
  originY: number,
  destX: number,
  destY: number,
  transitStops: Anchor[],
  config: RealismConfig
): ModeCost {
  const mc = config.modeChoice;
  const dist = Math.abs(destX - originX) + Math.abs(destY - originY);
  const options: ModeCost[] = [];

  if (dist <= mc.maxWalkTiles) {
    const cost = dist * mc.speed.walk;
    options.push({ mode: 'walk', cost, utility: -mc.beta.walk * cost + mc.alpha.walk });
  }
  if (dist <= mc.maxBikeTiles) {
    const cost = dist * mc.speed.bike;
    options.push({ mode: 'bike', cost, utility: -mc.beta.bike * cost + mc.alpha.bike });
  }
  const transitAccessible =
    transitStops.length > 0 &&
    nearTransit(transitStops, originX, originY, mc.transitAccessTiles) &&
    nearTransit(transitStops, destX, destY, mc.transitAccessTiles);
  if (transitAccessible) {
    const cost = dist * mc.speed.transit + mc.transitWaitMinutes + mc.transitTransferMinutes;
    options.push({ mode: 'transit', cost, utility: -mc.beta.transit * cost + mc.alpha.transit });
  }
  {
    const cost = dist * mc.speed.car + mc.carParkingMinutes;
    options.push({ mode: 'car', cost, utility: -mc.beta.car * cost + mc.alpha.car });
  }

  let best = options[0];
  for (let i = 1; i < options.length; i++) {
    if (options[i].utility > best.utility) best = options[i];
  }
  return best;
}

/** BPR 形态路段速度：v = v_free / (1 + α·(q/q_cap)^β)，夹逼到 [minSpeedRatio·v_free, v_free] */
export function bprSpeed(freeSpeed: number, flow: number, capacity: number, config: RealismConfig): number {
  const q = Math.max(0, Math.min(flow, capacity * config.roadLoadCapMultiplier));
  const ratio = capacity > 0 ? q / capacity : 0;
  const raw = freeSpeed / (1 + config.bprAlpha * Math.pow(ratio, config.bprBeta));
  const minSpeed = freeSpeed * config.minSpeedRatio;
  return Math.max(minSpeed, Math.min(freeSpeed, raw));
}

function trimActiveTrips(trips: Trip[], maxActive: number): Trip[] {
  if (trips.length <= maxActive) return trips;
  // 保留最新出发的出行（按 departTick 降序截断）
  trips.sort((a, b) => b.departTick - a.departTick);
  trips.length = maxActive;
  return trips;
}

/**
 * 执行 L1 交通层。
 * 注意：不修改 grid（只读取），返回新的 trips 与 roadStates 由 simulateTick 写回。
 */
export function runTrafficLayer(
  state: GameState,
  grid: Tile[][],
  clock: WorldClock,
  config: RealismConfig
): TrafficLayerResult {
  const size = state.gridSize;
  const total = size * size;
  const emptyResult: TrafficLayerResult = {
    trips: [],
    roadStates: {},
    avgArrivedCommuteMin: null,
    arrivedWeight: 0,
    generatedTrips: 0,
    generatedGroups: 0,
    peakCongestion: 0,
    overflowCount: 0,
  };

  if (!config.features.traffic) {
    return emptyResult;
  }

  const weatherFactor = config.features.weather ? config.weatherSpeedFactor[clock.weather] : 1;
  const prevGraph: RoadGraph = buildRoadGraph(grid, size, state.roadStates, weatherFactor, 'traffic');
  if (prevGraph.count === 0) {
    return emptyResult;
  }

  const flow = new Float32Array(total);
  const rng = createRng((clock.tick * 2654435761 + size * 97 + 13) >>> 0);
  const nextTrips: Trip[] = [];
  let arrivedCommuteWeighted = 0;
  let arrivedWeight = 0;

  // ---------- 1) 推进现有 trip ----------
  const existing = state.trips ?? [];
  for (let i = 0; i < existing.length; i++) {
    const t = existing[i];
    const age = clock.tick - t.departTick;
    if (age > 96 * 2) continue; // 超过 2 天未到达视为失效，避免泄漏

    if (t.mode === 'car' && t.path && t.path.length > 0) {
      const pathLen = t.path.length;
      if (pathLen <= 1) {
        arrivedCommuteWeighted += Math.min(240, Math.max(0, age * 15)) * (t.weight ?? 1);
        arrivedWeight += t.weight ?? 1;
        continue;
      }
      let idx = t.pathIndex ?? 0;
      const curTile = t.path[Math.min(pathLen - 1, Math.max(0, Math.floor(idx)))];
      const speed = speedAtTile(grid, state.roadStates, curTile.x, curTile.y, weatherFactor);
      const vehicles = (t.weight ?? 1) / config.carOccupancy;
      let remain = speed;
      let tileIdx = Math.floor(idx);
      const frac = idx - tileIdx;
      let guard = 0;

      // 先结算当前所在路段
      flow[curTile.y * size + curTile.x] += vehicles;
      while (remain > 0 && tileIdx < pathLen - 1 && guard++ < 256) {
        const segRemain = 1 - (tileIdx === Math.floor(idx) ? frac : 0);
        const step = Math.min(remain, segRemain);
        idx += step;
        remain -= step;
        if (idx >= tileIdx + 1 - 1e-6) {
          idx = tileIdx + 1;
          tileIdx++;
          if (tileIdx >= pathLen - 1) break;
          const nt = t.path[tileIdx];
          flow[nt.y * size + nt.x] += vehicles;
        }
      }

      if (idx >= pathLen - 1 - 1e-6) {
        const commute = Math.min(240, Math.max(0, age * 15));
        arrivedCommuteWeighted += commute * (t.weight ?? 1);
        arrivedWeight += t.weight ?? 1;
      } else {
        nextTrips.push({ ...t, pathIndex: idx });
      }
    } else {
      const arriveAt = t.arriveTick ?? t.departTick + 1;
      if (clock.tick >= arriveAt) {
        const commute = Math.min(240, Math.max(0, age * 15));
        arrivedCommuteWeighted += commute * (t.weight ?? 1);
        arrivedWeight += t.weight ?? 1;
      } else {
        nextTrips.push(t);
      }
    }
  }

  // ---------- 2) 生成新 trip ----------
  const city = collectCityAnchors(grid, size);
  const { homes, dests, totalPop } = city;
  let generatedGroups = 0;

  if (homes.length > 0 && totalPop > 0) {
    const weekend = isWeekendOrHoliday(clock);
    const pDepart = departureProbability(clock.hour, weekend ? 'weekend' : 'weekday');
    const weatherTrip = config.features.weather ? config.weatherTripFactor[clock.weather] : 1;
    const pTrip = pDepart * weatherTrip;
    const aggWeight = Math.max(1, Math.min(60, Math.ceil(totalPop / Math.max(1, config.tripAggregationDivisor))));
    const maxNew = Math.min(config.maxNewTripsPerTick, Math.max(0, config.maxActiveTrips - nextTrips.length));

    let seq = 0;
    for (let i = 0; i < homes.length && generatedGroups < maxNew; i++) {
      const home = homes[i];
      const expected = (home.pop * pTrip) / aggWeight;
      if (expected <= 0) continue;
      let count = Math.floor(expected);
      if (rng() < expected - count) count++;
      for (let c = 0; c < count && generatedGroups < maxNew; c++) {
        const destType = pickDestType(clock.hour, weekend, rng);
        let list =
          destType === 'job' ? dests.jobs :
          destType === 'shop' ? dests.shops :
          destType === 'school' ? dests.schools :
          destType === 'park' ? dests.parks : dests.jobs;
        if (list.length === 0) {
          // 目的地缺失时按 就业→商业→学校→公园 回退
          list = dests.jobs.length > 0 ? dests.jobs
            : dests.shops.length > 0 ? dests.shops
            : dests.schools.length > 0 ? dests.schools
            : dests.parks;
        }
        if (list.length === 0) continue;
        const dest = pickGravityDestination(list, home.x, home.y, config, rng);
        if (!dest) continue;

        const modeCost = chooseMode(home.x, home.y, dest.x, dest.y, dests.transitStops, config);
        const dist = Math.abs(dest.x - home.x) + Math.abs(dest.y - home.y);
        let mode: TripMode = modeCost.mode;
        let pathCoords: Array<{ x: number; y: number }> | undefined;
        let arriveTick: number | undefined;
        let durationTicks = Math.max(1, Math.ceil(modeCost.cost / 15));

        if (mode === 'car') {
          const originNode = nearestRoadNode(prevGraph, home.x, home.y, 8);
          const destNode = nearestRoadNode(prevGraph, dest.x, dest.y, 8);
          const route = originNode >= 0 && destNode >= 0
            ? findRoadPath(prevGraph, originNode, destNode)
            : null;
          if (route) {
            pathCoords = pathNodesToCoords(prevGraph, route.path);
            // 新生成的自驾出行本 tick 从起点路段进入路网
            if (pathCoords.length > 0) {
              const startTile = pathCoords[0];
              flow[startTile.y * size + startTile.x] += aggWeight / config.carOccupancy;
            }
          } else {
            // 无路可达：回退到自行车/步行（视距离）
            if (dist <= config.modeChoice.maxBikeTiles) {
              mode = 'bike';
              durationTicks = Math.max(1, Math.ceil((dist * config.modeChoice.speed.bike) / 15));
            } else if (dist <= config.modeChoice.maxBikeTiles * 1.6) {
              mode = 'bike';
              durationTicks = Math.max(1, Math.ceil((dist * config.modeChoice.speed.bike) / 15));
            } else {
              continue;
            }
          }
        }
        if (mode !== 'car') {
          durationTicks = Math.max(1, durationTicks);
          arriveTick = clock.tick + durationTicks;
        }

        nextTrips.push({
          id: clock.tick * 1000 + seq,
          originX: home.x,
          originY: home.y,
          destX: dest.x,
          destY: dest.y,
          destType,
          mode,
          departTick: clock.tick,
          path: pathCoords,
          pathIndex: 0,
          weight: aggWeight,
          arriveTick,
        });
        seq++;
        generatedGroups++;
      }
    }
  }

  trimActiveTrips(nextTrips, config.maxActiveTrips);

  // ---------- 3) 计算新 roadStates（BPR） ----------
  const roadStates: Record<string, RoadSegmentState> = {};
  let peakCongestion = 0;
  let overflowCount = 0;
  for (let i = 0; i < prevGraph.count; i++) {
    const flat = prevGraph.flatOf[i];
    const x = flat % size;
    const y = (flat / size) | 0;
    const cap = prevGraph.capacity[i];
    const free = prevGraph.freeSpeed[i];
    let f = flow[flat];
    if (!Number.isFinite(f) || f < 0) f = 0;
    const hardCap = cap * config.roadLoadCapMultiplier;
    if (f > hardCap) {
      overflowCount++;
      f = hardCap;
    }
    const ratio = cap > 0 ? f / cap : 0;
    const speed = bprSpeed(free, f, cap, config);
    if (ratio > peakCongestion) peakCongestion = ratio;
    roadStates[`${x},${y}`] = {
      flow: Math.round(f * 100) / 100,
      capacity: cap,
      speed: Math.round(speed * 1000) / 1000,
      freeSpeed: free,
      noise: Math.min(100, Math.round(5 + ratio * 60)),
    };
  }

  return {
    trips: nextTrips,
    roadStates,
    avgArrivedCommuteMin: arrivedWeight > 0 ? arrivedCommuteWeighted / arrivedWeight : null,
    arrivedWeight,
    generatedTrips: nextTrips.length,
    generatedGroups,
    peakCongestion,
    overflowCount,
  };
}
