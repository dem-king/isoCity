/**
 * L3 土地与经济层（ISOCITY_REALISM_PLAN.md §3.4 / §3.5）
 *
 * A_i = Σ_k w_k × exp(−C(i,k) / τ)
 * L_i = clamp(L_base + a·A_i + b·E_i + c·F_i − d·N_i, 10, 100)
 * S_i = L_i × F_i − (C_build + C_op)
 * Sat_i = w_c·(100 − commute) + w_s·service + w_e·env + w_h·housing − w_n·noise
 */

import type { BuildingType } from '../types/buildings';
import type { Tile } from '@/types/game';
import type { ServiceCoverage } from '@/types/game';
import type {
  RealismMetrics,
  ResidentSatisfaction,
  RoadSegmentState,
  ServiceNode,
  WorldClock,
} from '../types/realism';
import type { GameState } from '../types/game';
import { buildingTiles } from '../freeBuildings';
import { COMMERCIAL_BUILDINGS } from '../types/buildings';
import { isCarRoadType } from '@/lib/roadTypes';
import { terrainBuildError } from '../terrainBuild';
import type { RealismConfig } from '../config/realism';
import { planBusLines } from '../transit/busNetwork';
import { findInterchangeHubs } from '../transit/interchange';
import { getEducationProfile } from '../types/education';

export interface UrbanLayerResult {
  /** flat 索引 -> 新地价（0..100），用于写回 tile.landValue */
  landValues: Float32Array;
  /** flat 索引 -> 可达性 0..100 */
  accessibilities: Float32Array;
  /** flat 索引 -> 开发评分 S_i */
  developScores: Float32Array;
  /** flat 索引 -> 容积率上限 F_i（仅诊断/调试） */
  floorCaps: Float32Array;
}

interface WeightedAnchor {
  x: number;
  y: number;
  weight: number;
  /** 该类锚点对可达性的衰减尺度（分钟），与全局 τ 相乘 */
  tauScale: number;
}

const COMMERCIAL_SET = new Set<string>(COMMERCIAL_BUILDINGS);

const PARK_WEIGHTS: Record<string, number> = {
  park: 6,
  park_large: 12,
  tennis: 3,
  basketball_courts: 3,
  playground_small: 3,
  playground_large: 5,
  baseball_field_small: 4,
  soccer_field_small: 3,
  football_field: 5,
  baseball_stadium: 8,
  community_center: 5,
  swimming_pool: 4,
  skate_park: 3,
  mini_golf_course: 4,
  bleachers_field: 3,
  go_kart_track: 5,
  amphitheater: 7,
  greenhouse_garden: 6,
  animal_pens_farm: 3,
  cabin_house: 2,
  campground: 3,
  marina_docks_small: 4,
  pier_large: 5,
  roller_coaster_small: 8,
  community_garden: 4,
  pond_park: 6,
  park_gate: 2,
  mountain_lodge: 6,
  mountain_trailhead: 4,
};

function isOperational(tile: Tile): boolean {
  const b = tile.building;
  if (b.abandoned) return false;
  if (b.constructionProgress !== undefined && b.constructionProgress < 100) return false;
  return true;
}

/** 收集可达性锚点：就业/商业/学校/轨道站点/公园（公交站点仅统计已成线的站牌与车场） */
export function collectAccessibilityAnchors(grid: Tile[][], size: number): WeightedAnchor[] {
  const anchors: WeightedAnchor[] = [];
  // 已成线的公交站牌与车场才提供可达性，未连通道路的站牌不计
  const busLines = planBusLines(grid, size);
  const servedBusStops = new Set<string>();
  const servedBusDepots = new Set<string>();
  for (const line of busLines) {
    servedBusDepots.add(`${line.depot.x},${line.depot.y}`);
    for (const s of line.stops) servedBusStops.add(`${s.x},${s.y}`);
  }
  for (const tile of buildingTiles(grid, 0, 0, size, size)) {
    const x = Math.round(tile.x), y = Math.round(tile.y);
    if (!isOperational(tile)) continue;
    const b = tile.building;
    const type = b.type as BuildingType;
    if (b.jobs > 0) {
      anchors.push({ x, y, weight: b.jobs * 0.3, tauScale: 1 });
      if (COMMERCIAL_SET.has(type)) {
        anchors.push({ x, y, weight: b.jobs * 0.15, tauScale: 1.15 });
      }
    }
    // 教育建筑（学校/大学/幼儿园/中小学/职校/图书馆等）是社区可达性的重要锚点，
    // 权重与作用半径来自教育档案：大学 > 高中 > 初中 > 小学 > 幼儿园
    const educationProfile = getEducationProfile(type);
    if (educationProfile) {
      anchors.push({
        x, y,
        weight: educationProfile.accessWeight * Math.max(1, b.level),
        tauScale: educationProfile.stage === 'higher' ? 1.2 : 1.1,
      });
    }
    if (type === 'subway_station') {
      anchors.push({ x, y, weight: 16, tauScale: 0.9 });
    } else if (type === 'rail_station') {
      anchors.push({ x, y, weight: 10, tauScale: 1.0 });
    } else if (type === 'grand_rail_terminal') {
      // 高铁站：城市级门户枢纽，显著提升周边可达性
      anchors.push({ x, y, weight: 20, tauScale: 0.82 });
    } else if (type === 'bus_terminal' && servedBusDepots.has(`${x},${y}`)) {
      anchors.push({ x, y, weight: 8, tauScale: 1.05 });
    } else if (type === 'bus_stop' && servedBusStops.has(`${x},${y}`)) {
      anchors.push({ x, y, weight: 5, tauScale: 1.15 });
    }
    const parkW = PARK_WEIGHTS[type];
    if (parkW) {
      anchors.push({ x, y, weight: parkW, tauScale: 1.3 });
    }
  }
  // 综合换乘枢纽（公交总站 ↔ 轨道站同台）：作为枢纽级锚点额外提升周边可达性
  for (const hub of findInterchangeHubs(grid, size, busLines)) {
    anchors.push({ x: hub.x, y: hub.y, weight: 12, tauScale: 0.9 });
  }
  return anchors;
}

// Manhattan decay factors into q^|dx| × q^|dy|. For each distinct radius,
// two sweeps per axis sum every source, including those across water. Keep
// double precision until the final Float32 values are written to the layer.
function accessibilityField(anchors: WeightedAnchor[], size: number, tau: number, minutes: number) {
  const values = new Float64Array(size * size);
  if (!anchors.length) return values;
  const byScale = new Map<number, WeightedAnchor[]>();
  for (const anchor of anchors) {
    const group = byScale.get(anchor.tauScale);
    if (group) group.push(anchor);
    else byScale.set(anchor.tauScale, [anchor]);
  }
  const field = new Float64Array(values.length);
  const prefix = new Float64Array(size);
  function sweep(start: number, stride: number, q: number) {
    let carry = 0;
    for (let i = 0, index = start; i < size; i++, index += stride) {
      prefix[i] = carry;
      carry = (carry + field[index]) * q;
    }
    carry = 0;
    for (let i = size - 1, index = start + i * stride; i >= 0; i--, index -= stride) {
      const current = field[index];
      field[index] = current + prefix[i] + carry;
      carry = (carry + current) * q;
    }
  }
  for (const [scale, group] of byScale) {
    const q = Math.exp(-minutes / (tau * scale));
    field.fill(0);
    for (const anchor of group) field[anchor.y * size + anchor.x] += anchor.weight;
    for (let y = 0; y < size; y++) sweep(y * size, 1, q);
    for (let x = 0; x < size; x++) sweep(x, size, q);
    for (let i = 0; i < values.length; i++) values[i] += field[i];
  }
  return values;
}

function floorCapForTile(zone: string, accessibility: number): number {
  if (zone === 'residential') {
    return Math.max(2, Math.min(5, 2 + Math.floor(accessibility / 45)));
  }
  if (zone === 'commercial') {
    return Math.max(3, Math.min(6, 3 + Math.floor(accessibility / 35)));
  }
  if (zone === 'industrial') return 2;
  return 1;
}

/**
 * 计算 L3 地价 / 可达性 / 开发评分。
 * 不修改 grid；返回数组由 simulateTick 写回（地价做逐日平滑）。
 */
export function computeUrbanLayer(
  state: GameState,
  grid: Tile[][],
  size: number,
  services: ServiceCoverage,
  roadStates: Record<string, RoadSegmentState> | undefined,
  config: RealismConfig
): UrbanLayerResult {
  const total = size * size;
  const landValues = new Float32Array(total);
  const accessibilities = new Float32Array(total);
  const developScores = new Float32Array(total);
  const floorCaps = new Float32Array(total);
  const tau = Math.max(1, config.accessibilityTau);
  const minPerTile = Math.max(0.1, config.minutesPerTileCar);
  const access = accessibilityField(collectAccessibilityAnchors(grid, size), size, tau, minPerTile);

  for (let y = 0; y < size; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < size; x++) {
      const tile = row[x];
      if (!tile) continue;
      const flat = y * size + x;
      const prev = state.grid[y]?.[x];

      if (tile.building.type === 'water') {
        landValues[flat] = prev?.landValue ?? tile.landValue ?? 5;
        accessibilities[flat] = 0;
        developScores[flat] = 0;
        floorCaps[flat] = 0;
        continue;
      }

      // ---------- 可达性 A_i ----------
      const A = Math.max(0, Math.min(100, access[flat]));
      accessibilities[flat] = A;

      // ---------- 环境 E_i（0..100，越高环境越好） ----------
      const pollution = tile.pollution ?? 0;
      const E = Math.max(0, Math.min(100, 100 - pollution * 1.05));

      // ---------- 容积率上限 F_i ----------
      // 编辑或加载过的分区可能已不满足坡度限制，不给不可开发的空地分配容积率。
      const terrainBlocked = (tile.building.type === 'grass' || tile.building.type === 'tree') &&
        tile.zone !== 'none' && terrainBuildError(grid, x, y);
      const F = terrainBlocked ? 0 : floorCapForTile(tile.zone, A);
      floorCaps[flat] = F;

      // ---------- 噪声 N_i ----------
      const noise = tile.sim?.noise ?? (
        isCarRoadType(tile.building.type) || tile.building.type === 'bridge'
          ? (roadStates?.[`${x},${y}`]?.noise ?? 0)
          : 0
      );

      // ---------- 地价 L_i ----------
      let L: number;
      if (config.features.landValue) {
        L = config.landValueBase
          + config.landValueA * A
          + config.landValueB * E
          + config.landValueC * F
          - config.landValueD * noise;
        L = Math.max(config.landValueMin, Math.min(config.landValueMax, L));
        const prevLand = prev?.landValue ?? tile.landValue ?? 50;
        const nextLand = prevLand + (L - prevLand) * config.landValueLerp;
        landValues[flat] = Math.max(config.landValueMin, Math.min(config.landValueMax, nextLand));
      } else {
        L = prev?.landValue ?? tile.landValue ?? 50;
        landValues[flat] = tile.landValue;
      }

      // ---------- 开发评分 S_i = L × F − (C_build + C_op) ----------
      const zoneKey = tile.zone === 'residential' || tile.zone === 'commercial' || tile.zone === 'industrial'
        ? tile.zone
        : null;
      const buildCost = zoneKey
        ? config.devCostByZone[zoneKey]
        : 0;
      const opCost = zoneKey ? config.devCostByZone[zoneKey] * 0.35 : 0;
      developScores[flat] = L * F - (buildCost + opCost);
    }
  }

  // 保留 services 参数以免未来按服务覆盖微调地价时签名变化；当前地价仅通过 A/E/F/N 计算
  void services;

  return { landValues, accessibilities, developScores, floorCaps };
}

export interface SatisfactionResult {
  list: ResidentSatisfaction[];
  citySatisfaction: number;
  totalPopulation: number;
}

/** 空间化满意度：仅统计有居住人口的地块，空地/水域不参与平均 */
export function computeSatisfaction(
  grid: Tile[][],
  size: number,
  services: ServiceCoverage,
  nodes: ServiceNode[],
  metrics: RealismMetrics,
  config: RealismConfig
): SatisfactionResult {
  const list: ResidentSatisfaction[] = [];
  let totalPop = 0;
  let weightedSum = 0;
  const w = config.satisfactionWeights;

  // 服务节点平均 η（体现容量对满意度的约束）
  let etaSum = 0;
  let etaCount = 0;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.type === 'power' || n.type === 'water') continue;
    if (typeof n.eta === 'number') {
      etaSum += n.eta;
      etaCount++;
    }
  }
  const avgEta = etaCount > 0 ? etaSum / etaCount : 0;
  const etaFactor = nodes.length > 0 ? 0.5 + 0.5 * avgEta : 1;

  for (const tile of buildingTiles(grid, 0, 0, size, size)) {
    const x = Math.round(tile.x), y = Math.round(tile.y);
    const pop = tile.building.population;
    if (!(pop > 0) || tile.building.abandoned) continue;

    const accessibility = tile.sim?.accessibility ?? 50;
    const commuteMin = Math.max(
      3,
      Math.min(120, 8 + (100 - accessibility) * 0.28 + Math.min(1.5, metrics.peakCongestion) * 10)
    );

    const cov = (
      (services.police[y]?.[x] ?? 0) +
      (services.fire[y]?.[x] ?? 0) +
      (services.health[y]?.[x] ?? 0) +
      (services.education[y]?.[x] ?? 0)
    ) / 4;
    const serviceScore = Math.max(0, Math.min(100, cov * etaFactor));

    const pollution = tile.pollution ?? 0;
    const envScore = Math.max(0, Math.min(100, 100 - pollution * 1.1));

    const landValue = tile.landValue ?? 50;
    const housingScore = Math.max(
      0,
      Math.min(100, landValue * 0.75 + Math.max(1, tile.building.level) * 5)
    );

    const noise = tile.sim?.noise ?? 0;

    // 停车压力：公共车位越不足（违停/巡游寻位越多），居住满意度扣分越多
    const parkingRate = typeof metrics.parkingSatisfactionRate === 'number'
      ? Math.max(0, Math.min(1, metrics.parkingSatisfactionRate))
      : 1;
    const parkingPenalty = (1 - parkingRate) * (config.parking?.satisfactionPenalty ?? 0);

    const raw =
      w.commute * (100 - Math.min(100, commuteMin)) +
      w.service * serviceScore +
      w.environment * envScore +
      w.housing * housingScore -
      w.noise * noise -
      parkingPenalty;
    const score = Math.max(0, Math.min(100, raw));
    const roundedScore = Math.round(score * 10) / 10;

    list.push({
      tileKey: `${tile.x},${tile.y}`,
      population: pop,
      commuteMin: Math.round(commuteMin * 10) / 10,
      serviceScore: Math.round(serviceScore * 10) / 10,
      envScore: Math.round(envScore * 10) / 10,
      housingScore: Math.round(housingScore * 10) / 10,
      score: roundedScore,
    });
    totalPop += pop;
    weightedSum += roundedScore * pop;
  }

  return {
    list,
    citySatisfaction: totalPop > 0 ? weightedSum / totalPop : 0,
    totalPopulation: totalPop,
  };
}

/** 供测试/调试：计算单个地块的可达性（与层内公式一致） */
export function accessibilityAt(
  x: number,
  y: number,
  anchors: WeightedAnchor[],
  tau: number,
  minPerTile: number
): number {
  let raw = 0;
  for (const anchor of anchors) {
    const dist = Math.abs(anchor.x - x) + Math.abs(anchor.y - y);
    const c = dist * minPerTile;
    raw += anchor.weight * Math.exp(-c / (tau * anchor.tauScale));
  }
  return Math.max(0, Math.min(100, raw));
}

void (undefined as unknown as WorldClock);
