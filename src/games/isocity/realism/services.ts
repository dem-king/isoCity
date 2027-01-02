import { activeBuildingTiles, freeBuildings } from '../freeBuildings';
/**
 * L2 环境与设施层（ISOCITY_REALISM_PLAN.md §3.3 / §3.6）
 *
 * - 沿路等时圈：从服务点出发在路网上做 Dijkstra（成本 = 通行分钟），取代欧氏距离覆盖
 * - 服务容量 η 与响应时间：P_extinguish 由 ETA、黄金时间、衰减窗口与 η 决定
 * - 噪声场：交通流量噪声 + 工业/设施噪声源扩散
 * - 风场平流：污染随主风向（西南→东北）输送
 * - 水电供需：总量供需比不足时按片区确定性轮流限电/限水
 */

import type { ActiveRows } from './activeRows';
import type { BuildingType } from '../types/buildings';
import type { ServiceCoverage, Tile, ZoneType } from '@/types/game';
import type {
  ServiceNode,
  ServiceNodeType,
  Weather,
  WorldClock,
} from '../types/realism';
import { ROAD_TYPE_META, isCarRoadType } from '@/lib/roadTypes';
import type { RealismConfig } from '../config/realism';
import { EDUCATION_BUILDING_TYPES, getEducationProfile } from '../types/education';
import {
  buildRoadGraph,
  dijkstraMinutes,
  layeredFlatOf,
  nearestRoadNode,
  type RoadGraph,
} from './roadGraph';

export interface ServiceLayerResult {
  nodes: ServiceNode[];
}

export interface EnvironmentLayerResult {
  noise: Float32Array;
  pollutionDelta: Float32Array;
  /** 当前风向向量（用于 UI/调试） */
  windX: number;
  windY: number;
}

export interface UtilityRationResult {
  powerRatio: number;
  waterRatio: number;
  powerShortage: boolean;
  waterShortage: boolean;
}

const SERVICE_TYPE_BY_BUILDING: Partial<Record<BuildingType, ServiceNodeType>> = {
  police_station: 'police',
  fire_station: 'fire',
  hospital: 'health',
  sewage_treatment: 'health',
  school: 'education',
  university: 'education',
};
// 幼儿园/中小学/职校/特殊教育/国际学校/公共图书馆同样是教育服务节点
for (const type of EDUCATION_BUILDING_TYPES) {
  SERVICE_TYPE_BY_BUILDING[type as BuildingType] = 'education';
}

const POWER_SOURCE_SET = new Set<string>(['power_plant', 'nuclear_plant', 'green_energy_plant']);
const WATER_SOURCE_SET = new Set<string>(['water_tower', 'water_treatment', 'water_recycling', 'desalination_plant']);

function isOperational(tile: Tile): boolean {
  const b = tile.building;
  if (b.abandoned) return false;
  if (b.constructionProgress !== undefined && b.constructionProgress < 100) return false;
  return true;
}

/** 路权图（应急/服务）：机动车道 + 匝道 + 桥，不含高速主路 */
function buildServiceGraph(
  grid: Tile[][],
  size: number,
  roadStates: Record<string, { speed: number }> | undefined,
  weatherFactor: number,
  rows?: ActiveRows
): RoadGraph {
  return buildRoadGraph(grid, size, roadStates as never, weatherFactor, 'service', rows);
}

/**
 * 计算服务节点的沿路等时圈、容量 load 与 η。
 * 只考虑警局/消防/医院/环卫/学校/大学。
 */
export function computeServiceNodes(
  grid: Tile[][],
  size: number,
  roadStates: Record<string, { speed: number }> | undefined,
  clock: WorldClock,
  config: RealismConfig,
  rows?: ActiveRows
): ServiceNode[] {
  const weatherFactor = config.features.weather ? config.weatherSpeedFactor[clock.weather] : 1;
  const graph = buildServiceGraph(grid, size, roadStates, weatherFactor, rows);
  const nodes: ServiceNode[] = [];

  for (const tile of activeBuildingTiles(grid, rows)) {
    const x = Math.round(tile.x), y = Math.round(tile.y);
    const type = SERVICE_TYPE_BY_BUILDING[tile.building.type as BuildingType];
    if (!type) continue;
    if (!isOperational(tile)) continue;

    const level = Math.max(1, tile.building.level || 1);
    // 教育建筑按学段区分服务容量与可接受通学时间（幼儿园服务圈小、高中/大学服务圈大）
    const educationProfile = getEducationProfile(tile.building.type);
    const baseCap = educationProfile?.serviceCapacity ?? config.serviceCapacityByType[type] ?? 0;
    const capacity = Math.round(baseCap * (1 + 0.25 * (level - 1)));
    const maxEta = educationProfile?.maxEtaMinutes ?? config.serviceMaxEtaByType[type] ?? 15;
    const node: ServiceNode = {
      x,
      y,
      type,
      capacity,
      load: 0,
      etaCache: new Map<string, number>(),
      validUntilTick: clock.tick + config.serviceCacheTicks,
      eta: capacity <= 0 ? 0 : 1,
      level,
      id: `${type}:${tile.x},${tile.y}`,
    };

    if (capacity > 0 && graph.count > 0) {
      const sourceNode = nearestRoadNode(graph, x, y, 8);
      if (sourceNode >= 0) {
        const res = dijkstraMinutes(graph, sourceNode, maxEta * 1.6);
        const etaCache = node.etaCache as Map<string, number>;
        const distByFlat = res.dist;

        // 路段节点 ETA
        for (let i = 0; i < res.reached.length; i++) {
          const nodeId = res.reached[i];
          const flat = graph.flatOf[nodeId];
          const d = distByFlat[layeredFlatOf(graph, nodeId)];
          if (d > maxEta * 1.6) continue;
          const tx = flat % size;
          const ty = (flat / size) | 0;
          etaCache.set(`${tx},${ty}`, Math.round(d * 10) / 10);
        }

        // 只访问可达道路周围的八邻格。接驳点不能继续中转，也不能覆盖道路自身的 ETA。
        const additions = new Map<number, number>();
        for (const nodeId of res.reached) {
          const flat = graph.flatOf[nodeId];
          const rx = flat % size, ry = Math.floor(flat / size);
          const roadEta = etaCache.get(`${rx},${ry}`);
          if (roadEta === undefined || roadEta + 0.5 > maxEta * 1.6) continue;
          const eta = Math.round((roadEta + 0.5) * 10) / 10;
          for (let ny = Math.max(0, ry - 1); ny <= Math.min(size - 1, ry + 1); ny++) {
            for (let nx = Math.max(0, rx - 1); nx <= Math.min(size - 1, rx + 1); nx++) {
              const target = ny * size + nx;
              if (distByFlat[target] <= maxEta * 1.6) continue;
              const neighbor = grid[ny]?.[nx];
              if (!neighbor || neighbor.building.type === 'water') continue;
              if (eta < (additions.get(target) ?? Infinity)) additions.set(target, eta);
            }
          }
        }
        for (const [flat, eta] of additions) {
          etaCache.set(`${flat % size},${Math.floor(flat / size)}`, eta);
        }
      }
    }

    nodes.push(node);
  }

  // 同类型多个服务点按「最近 ETA」分配服务人口（避免重叠等时圈重复计数），
  // 新增同类服务点会分担 load，从而让周边 η 回升（§8 测试 4）。
  const bestByType = new Map<ServiceNodeType, Map<string, { idx: number; eta: number }>>();
  for (let idx = 0; idx < nodes.length; idx++) {
    const n = nodes[idx];
    const maxEta = config.serviceMaxEtaByType[n.type] ?? 15;
    const cache = n.etaCache;
    if (!cache || maxEta <= 0) continue;
    let bestMap = bestByType.get(n.type);
    if (!bestMap) {
      bestMap = new Map();
      bestByType.set(n.type, bestMap);
    }
    for (const [key, eta] of cache) {
      if (eta > maxEta) continue;
      const prev = bestMap.get(key);
      if (!prev || eta < prev.eta) bestMap.set(key, { idx, eta });
    }
  }
  const residents = new Map<number, number>();
  for (const b of freeBuildings(grid)) {
    if (!b.population) continue;
    const key = Math.round(b.freeLot[1]) * size + Math.round(b.freeLot[0]);
    residents.set(key, (residents.get(key) ?? 0) + b.population);
  }
  for (const bestMap of bestByType.values()) {
    for (const [key, rec] of bestMap) {
      const comma = key.indexOf(',');
      const tx = parseInt(key.slice(0, comma), 10);
      const ty = parseInt(key.slice(comma + 1), 10);
      const pop = (grid[ty]?.[tx]?.building.population ?? 0) + (residents.get(ty * size + tx) ?? 0);
      if (pop > 0) {
        // 热浪健康压力：中暑就诊激增，医院有效负载 ×1.15（η 下降→覆盖满意度下滑）
        const surge = config.features.weather && clock.weather === 'heatwave' && nodes[rec.idx].type === 'health' ? 1.15 : 1;
        nodes[rec.idx].load += pop * surge;
      }
    }
  }
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    n.eta = n.capacity <= 0 ? 0 : Math.min(1, n.capacity / Math.max(1, n.load));
  }

  return nodes;
}

/**
 * 用沿路等时圈覆盖矩阵替换欧氏覆盖结果（写回 services.police/fire/health/education）。
 * 若节点尚未生成（首 tick），矩阵保持原值由调用方决定。
 */
export function rebuildServiceCoverage(
  services: ServiceCoverage,
  nodes: ServiceNode[],
  size: number,
  config: RealismConfig
): void {
  const matrices: Record<string, number[][]> = {
    police: services.police,
    fire: services.fire,
    health: services.health,
    education: services.education,
  };
  for (const m of Object.values(matrices)) {
    for (let y = 0; y < size; y++) {
      const row = m[y];
      if (!row) continue;
      row.fill(0);
    }
  }
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.type === 'power' || node.type === 'water') continue;
    const matrix = matrices[node.type];
    if (!matrix) continue;
    const maxEta = config.serviceMaxEtaByType[node.type] ?? 15;
    if (maxEta <= 0) continue;
    const cache = node.etaCache;
    if (!cache) continue;
    const iter = cache instanceof Map ? cache.entries() : Object.entries(cache);
    for (const entry of iter) {
      const key = entry[0] as string;
      const eta = Number(entry[1]);
      if (!Number.isFinite(eta) || eta > maxEta) continue;
      const comma = key.indexOf(',');
      const tx = parseInt(key.slice(0, comma), 10);
      const ty = parseInt(key.slice(comma + 1), 10);
      if (!(tx >= 0 && tx < size && ty >= 0 && ty < size)) continue;
      const value = Math.max(1, Math.round(100 * (1 - eta / maxEta)));
      if (value > matrix[ty][tx]) matrix[ty][tx] = value;
    }
    // 服务建筑自身视为满覆盖
    if (node.y >= 0 && node.y < size && node.x >= 0 && node.x < size) {
      matrix[node.y][node.x] = 100;
    }
  }
}

export interface FireResponseInput {
  x: number;
  y: number;
  watered: boolean;
}

/**
 * 消防响应概率（§3.3）：
 * T_respond = ETA(incident) + T_dispatch；P = clamp(1 - (T_respond - T_golden)/T_decay, 0, 1) × η × waterFactor
 */
export function computeFireExtinguishChance(
  nodes: ServiceNode[],
  input: FireResponseInput,
  config: RealismConfig
): { chance: number; responseMin: number; eta: number; found: boolean } {
  let bestEta = Infinity;
  let bestNode: ServiceNode | null = null;
  const key = `${input.x},${input.y}`;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.type !== 'fire') continue;
    const cache = node.etaCache;
    if (!cache) continue;
    let eta: number | undefined;
    if (cache instanceof Map) eta = cache.get(key);
    else if (typeof cache === 'object') eta = (cache as unknown as Record<string, number>)[key];
    if (eta !== undefined && eta < bestEta) {
      bestEta = eta;
      bestNode = node;
    }
  }
  if (!bestNode || !Number.isFinite(bestEta)) {
    return { chance: 0, responseMin: Infinity, eta: 0, found: false };
  }
  const dispatchMin = Math.max(0, config.fireGoldenMinutes * 0.25);
  const responseMin = bestEta + dispatchMin;
  const eta = bestNode.capacity <= 0 ? 0 : bestNode.eta ?? Math.min(1, bestNode.capacity / Math.max(1, bestNode.load));
  const raw = Math.max(0, Math.min(1, 1 - (responseMin - config.fireGoldenMinutes) / Math.max(1, config.fireDecayMinutes)));
  const waterFactor = input.watered ? 1 : 0.5;
  return {
    chance: Math.max(0, Math.min(1, raw * eta * waterFactor)),
    responseMin,
    eta,
    found: true,
  };
}

// 风向：与云层一致的西南→东北（CLOUD_WIND_ANGLE = -π/4）
const WIND_ANGLE = -Math.PI / 4;
const WIND_DX = Math.cos(WIND_ANGLE);
const WIND_DY = Math.sin(WIND_ANGLE);

/** 当前风向单位向量（供火灾蔓延等环境模拟使用；与云层飘移方向一致） */
export function windVector(): { x: number; y: number } {
  return { x: WIND_DX, y: WIND_DY };
}

let noiseRaw = new Float32Array(0);
let noisePrev = new Float32Array(0);
let noiseMatrix = new Float32Array(0);
let windDelta = new Float32Array(0);

/**
 * L2 环境层：噪声场 + 污染风向平流。
 * 返回的 noise / pollutionDelta 均为 flat 索引数组，由 simulateTick 写回地块。
 */
export function runEnvironmentLayer(
  grid: Tile[][],
  size: number,
  roadStates: Record<string, { noise?: number }> | undefined,
  clock: WorldClock,
  config: RealismConfig
): EnvironmentLayerResult {
  const total = size * size;
  if (noiseRaw.length < total) {
    noiseRaw = new Float32Array(total);
    noisePrev = new Float32Array(total);
    noiseMatrix = new Float32Array(total);
    windDelta = new Float32Array(total);
  }
  noiseRaw.fill(0, 0, total);
  windDelta.fill(0, 0, total);

  // ---------- 噪声源 ----------
  for (const tile of activeBuildingTiles(grid)) {
    const x = Math.round(tile.x), y = Math.round(tile.y);
    const flat = y * size + x;
    const type = tile.building.type;
    if (isCarRoadType(type) || type === 'bridge') {
      const st = roadStates?.[`${x},${y}`];
      const base = st?.noise ?? 6;
      noiseRaw[flat] = Math.min(100, base);
    } else {
      const strength = config.buildingNoise[type] ?? 0;
      if (strength > 0 && isOperational(tile)) {
        noiseRaw[flat] += strength;
        // 噪声源向外扩散（半径 2）
        for (let dy = -2; dy <= 2; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= size) continue;
          for (let dx = -2; dx <= 2; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            if (nx < 0 || nx >= size) continue;
            const d = Math.abs(dx) + Math.abs(dy);
            if (d > 2) continue;
            noiseRaw[ny * size + nx] += (strength * 0.3) / (1 + d);
          }
        }
      }
    }
  }

  // ---------- 噪声扩散平滑 ----------
  const k = Math.max(0, Math.min(1, config.noiseDiffusion));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const flat = y * size + x;
      let sum = 0;
      let n = 0;
      if (x > 0) { sum += noiseRaw[flat - 1]; n++; }
      if (x < size - 1) { sum += noiseRaw[flat + 1]; n++; }
      if (y > 0) { sum += noiseRaw[flat - size]; n++; }
      if (y < size - 1) { sum += noiseRaw[flat + size]; n++; }
      const avg = n > 0 ? sum / n : noiseRaw[flat];
      const value = noiseRaw[flat] * (1 - k) + avg * k;
      noisePrev[flat] = Math.max(0, Math.min(100, value));
    }
  }
  for (let i = 0; i < total; i++) {
    noiseMatrix[i] = Math.max(0, Math.min(100, noisePrev[i]));
  }

  // ---------- 污染风场平流 ----------
  const stormBoost = config.features.weather && clock.weather === 'storm' ? 1.6 : 1;
  const driftRate = config.windDriftRate * stormBoost;
  if (driftRate > 0) {
    for (let y = 0; y < size; y++) {
      const row = grid[y];
      if (!row) continue;
      for (let x = 0; x < size; x++) {
        const tile = row[x];
        if (!tile || tile.building.type === 'water') continue;
        const p = tile.pollution;
        if (p <= 0.15) continue;
        const carry = p * driftRate;
        if (carry <= 0.001) continue;

        // 主风向（x+, y-）优先，其次主轴分量
        let tx = x + (WIND_DX >= 0 ? 1 : -1);
        let ty = y + (WIND_DY >= 0 ? 1 : -1);
        if (tx < 0 || tx >= size || ty < 0 || ty >= size || grid[ty][tx]?.building.type === 'water') {
          tx = x + (WIND_DX >= 0 ? 1 : -1);
          ty = y;
        }
        if (tx < 0 || tx >= size || ty < 0 || ty >= size || grid[ty][tx]?.building.type === 'water') {
          tx = x;
          ty = y + (WIND_DY >= 0 ? 1 : -1);
        }
        if (tx < 0 || tx >= size || ty < 0 || ty >= size || grid[ty][tx]?.building.type === 'water') {
          continue;
        }
        const targetFlat = ty * size + tx;
        windDelta[y * size + x] -= carry;
        windDelta[targetFlat] += carry;
      }
    }
  }

  return {
    noise: noiseMatrix,
    pollutionDelta: windDelta,
    windX: WIND_DX,
    windY: WIND_DY,
  };
}

function hashTile(x: number, y: number, slot: number, salt: number): number {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (slot | 0) * 2147483647 + salt * 971;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

/**
 * 水电总量供需与轮流限电/限水（§3.6）。
 * 直接改写 services.power / services.water 布尔矩阵（当 tick 的覆盖结果）。
 */
export function applyUtilityRationing(
  grid: Tile[][],
  size: number,
  services: ServiceCoverage,
  clock: WorldClock,
  config: RealismConfig,
  rows?: ActiveRows
): UtilityRationResult {
  let population = 0;
  let jobs = 0;
  let powerSupply = 0;
  let waterSupply = 0;

  for (const tile of activeBuildingTiles(grid, rows)) {
    const b = tile.building;
    if (b.population > 0) population += b.population;
    if (b.jobs > 0) jobs += b.jobs;
    if (isOperational(tile)) {
      if (POWER_SOURCE_SET.has(b.type)) {
        powerSupply += (config.powerSupply[b.type] ?? 0) * (1 + 0.15 * (Math.max(1, b.level) - 1));
      }
      if (WATER_SOURCE_SET.has(b.type)) {
        waterSupply += (config.waterSupply[b.type] ?? 0) * (1 + 0.15 * (Math.max(1, b.level) - 1));
      }
    }
  }

  const heatFactor =
    config.features.weather && clock.weather === 'heatwave' ? config.heatwavePowerFactor : 1;
  const powerDemand = (population * config.powerDemandPerPop + jobs * config.powerDemandPerJob) * heatFactor;
  const waterDemand = population * config.waterDemandPerPop + jobs * config.waterDemandPerJob;
  const powerRatio = powerDemand <= 0 ? 1 : Math.max(0, Math.min(1, powerSupply / powerDemand));
  const waterRatio = waterDemand <= 0 ? 1 : Math.max(0, Math.min(1, waterSupply / waterDemand));

  const slot = Math.floor(clock.tick / Math.max(1, config.rationSlotTicks));

  if (powerRatio < 0.999) {
    for (let y = 0; y < size; y++) {
      const row = services.power[y];
      if (!row) continue;
      for (let x = 0; x < size; x++) {
        if (row[x] && hashTile(x, y, slot, 11) >= powerRatio) row[x] = false;
      }
    }
  }
  if (waterRatio < 0.999) {
    for (let y = 0; y < size; y++) {
      const row = services.water[y];
      if (!row) continue;
      for (let x = 0; x < size; x++) {
        if (row[x] && hashTile(x, y, slot, 29) >= waterRatio) row[x] = false;
      }
    }
  }

  return {
    powerRatio,
    waterRatio,
    powerShortage: powerRatio < 0.999,
    waterShortage: waterRatio < 0.999,
  };
}

/** 供 UI 读取：根据天气返回图层色调（工具函数） */
export function weatherVisualTint(weather: Weather): string | null {
  switch (weather) {
    case 'rain':
    case 'storm':
      return 'rgba(65, 105, 160, 0.10)';
    case 'snow':
      return 'rgba(220, 235, 250, 0.12)';
    case 'heatwave':
      return 'rgba(255, 140, 50, 0.08)';
    case 'cloudy':
      return 'rgba(120, 130, 145, 0.06)';
    default:
      return null;
  }
}

/** 仅用于类型导出，避免未使用告警 */
export type { ZoneType };
export { ROAD_TYPE_META };
