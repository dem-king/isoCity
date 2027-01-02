/**
 * Traffic System - Sophisticated road network with traffic lights and merged roads
 * Handles avenue/highway detection, and traffic light state
 */

import { Tile } from '@/types/game';
import { getOneWayAxis, isCarRoadType, isRoadBridgeTrack } from '@/lib/roadTypes';
import { isVehicleGateType } from '@/games/isocity/types/orientation';
import { connectsRampToGround } from '@/games/isocity/elevated';
import { CarDirection } from './types';
import {
  OPPOSITE_DIRECTION,
} from './constants';

// ============================================================================
// Types
// ============================================================================

/** Traffic light state */
export type TrafficLightState = 'green_ns' | 'yellow_ns' | 'green_ew' | 'yellow_ew';

/** Road type based on adjacent road analysis */
export type RoadType = 'single' | 'avenue' | 'highway';

/** Direction of a merged road segment */
export type RoadOrientation = 'ns' | 'ew' | 'intersection';

/** Merged road info for a tile */
export interface MergedRoadInfo {
  type: RoadType;
  orientation: RoadOrientation;
  laneCount: number; // 1-4 depending on merge
  hasMedian: boolean;
  medianType: 'none' | 'line' | 'plants' | 'barrier';
  // Position within merged road (0 = leftmost/top, increasing to right/bottom)
  positionInMerge: number;
  mergeWidth: number; // Total tiles in this merged section
  // Which side of the road this tile represents (for proper lane directions)
  side: 'left' | 'right' | 'center' | 'single';
  oneWay?: boolean;
  oneWayDirection?: CarDirection;
  /**
   * 四个方向上哪些邻居是同一平行车道的“并排伙伴”（同类型、同走向的相邻车道）。
   * 伙伴边路面相连，但不是路口开口：不计入红绿灯 / 斑马线 / 车辆路口的连通数。
   */
  parallelPartners: { north: boolean; east: boolean; south: boolean; west: boolean };
}

/** 没有并排伙伴时的共享常量 */
const NO_PARTNERS = { north: false, east: false, south: false, west: false } as const;

/** 引擎盖下的车道走向与并排伙伴信息 */
export interface RoadLaneInfo {
  /** 该格所在车道的走向（按同类型连续路段的长度判断，长边即行进方向） */
  axis: 'ns' | 'ew';
  partners: { north: boolean; east: boolean; south: boolean; west: boolean };
}

/** Traffic light at an intersection */
export interface TrafficLight {
  tileX: number;
  tileY: number;
  state: TrafficLightState;
  timer: number;
  isIntersection: boolean;
  // Which directions have roads
  hasNorth: boolean;
  hasEast: boolean;
  hasSouth: boolean;
  hasWest: boolean;
}

// ============================================================================
// Constants
// ============================================================================

/** Traffic light timing (in seconds) */
export const TRAFFIC_LIGHT_TIMING = {
  GREEN_DURATION: 3.0,    // Time for green light (faster cycle)
  YELLOW_DURATION: 0.8,   // Time for yellow light
  TOTAL_CYCLE: 7.6,       // Full cycle time (2 green + 2 yellow)
};

// Road Analysis Functions
// ============================================================================

/**
 * Check if a tile is a road or road bridge (not rail bridge)
 */
function isRoad(grid: Tile[][], gridSize: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  const tile = grid[y][x];
  const type = tile.building.type;
  // Road bridges are valid, rail / high-speed viaduct bridges are not
  if (type === 'bridge') {
    return isRoadBridgeTrack(tile.building.bridgeTrackType);
  }
  return isCarRoadType(type);
}

/**
 * Get adjacent road info for a tile (all motor road types connect to each other).
 */
export function getAdjacentRoads(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number
): { north: boolean; east: boolean; south: boolean; west: boolean } {
  return {
    north: isRoad(grid, gridSize, x - 1, y) || connectsRampToGround(grid[y]?.[x - 1], 'north'),
    east: isRoad(grid, gridSize, x, y - 1) || connectsRampToGround(grid[y - 1]?.[x], 'east'),
    south: isRoad(grid, gridSize, x + 1, y) || connectsRampToGround(grid[y]?.[x + 1], 'south'),
    west: isRoad(grid, gridSize, x, y + 1) || connectsRampToGround(grid[y + 1]?.[x], 'west'),
  };
}

/**
 * 分析一格机动车道的车道走向与并排伙伴。
 *
 * 走向由同类型道路的局部结构决定：
 *  1. 先数四个方向紧邻的同类道路格数：南北多 → ns，东西多 → ew；
 *  2. 两侧一样多（2 宽道路中段、十字/丁字路口等）时，看四个邻居谁的走向更明确，投票；
 *  3. 仍然平票时比较同类道路的连续长度，较长的一边为行进方向（相等取 ns）。
 * 并排伙伴 = 垂直于走向的相邻格，且同类型、走向相同。
 * 这样两排并排的普通道路会互相成为伙伴，而垂直接入的横街不会被当成伙伴。
 */
export function analyzeRoadLanes(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number
): RoadLaneInfo | null {
  // 自由路占格只保证寻路连通，不代表一排沿网格轴行驶的车道。
  if (!isRoad(grid, gridSize, x, y) || grid[y][x].roadEdgeId) return null;
  const selfType = grid[y][x].building.type;

  const isSame = (px: number, py: number): boolean => {
    if (px < 0 || py < 0 || px >= gridSize || py >= gridSize) return false;
    return !grid[py][px].roadEdgeId && grid[py][px].building.type === selfType;
  };

  const axisOf = (px: number, py: number): 'ns' | 'ew' => {
    const ns =
      (isSame(px - 1, py) ? 1 : 0) +
      (isSame(px + 1, py) ? 1 : 0);
    const ew =
      (isSame(px, py - 1) ? 1 : 0) +
      (isSame(px, py + 1) ? 1 : 0);
    if (ns > ew) return 'ns';
    if (ew > ns) return 'ew';

    // 平票：看四个邻居各自更偏哪条轴
    let votesNS = 0;
    let votesEW = 0;
    const neighbors: Array<[number, number]> = [
      [px - 1, py],
      [px + 1, py],
      [px, py - 1],
      [px, py + 1],
    ];
    for (let i = 0; i < neighbors.length; i++) {
      const nx = neighbors[i][0];
      const ny = neighbors[i][1];
      if (!isSame(nx, ny)) continue;
      const nNs =
        (isSame(nx - 1, ny) ? 1 : 0) +
        (isSame(nx + 1, ny) ? 1 : 0);
      const nEw =
        (isSame(nx, ny - 1) ? 1 : 0) +
        (isSame(nx, ny + 1) ? 1 : 0);
      if (nNs > nEw) votesNS++;
      else if (nEw > nNs) votesEW++;
    }
    if (votesNS > votesEW) return 'ns';
    if (votesEW > votesNS) return 'ew';

    // 仍然平票：比较连续路段长度
    let runNS = 1;
    for (let k = 1; isSame(px - k, py); k++) runNS++;
    for (let k = 1; isSame(px + k, py); k++) runNS++;
    let runEW = 1;
    for (let k = 1; isSame(px, py - k); k++) runEW++;
    for (let k = 1; isSame(px, py + k); k++) runEW++;
    return runNS >= runEW ? 'ns' : 'ew';
  };

  const axis = axisOf(x, y);
  const isPartner = (px: number, py: number): boolean =>
    isSame(px, py) && axisOf(px, py) === axis;

  const partners = axis === 'ns'
    ? { north: false, south: false, east: isPartner(x, y - 1), west: isPartner(x, y + 1) }
    : { north: isPartner(x - 1, y), south: isPartner(x + 1, y), east: false, west: false };

  return { axis, partners };
}

/**
 * Check if a tile is part of a parallel road group (potential avenue/highway)
 * Returns info about the merged road configuration.
 *
 * 普通道路（road）并排铺设时自动合并成更宽的道路：
 *  - 2~3 排 → avenue（林荫大道：双黄线 / 绿化隔离带）
 *  - 4 排及以上 → highway（高速公路）
 * 其余机动车道类型（单行道 / 林荫大道 / 高速公路 / 鹅卵石路 / 泥土路 / 匝道）
 * 仍按单格宽度绘制，但同类型并排紧贴时同样视为伙伴车道，不会生成路口。
 */
export function analyzeMergedRoad(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number
): MergedRoadInfo {
  const lanes = analyzeRoadLanes(grid, gridSize, x, y);
  if (!lanes) {
    return {
      type: 'single',
      orientation: 'intersection',
      laneCount: 1,
      hasMedian: false,
      medianType: 'none',
      positionInMerge: 0,
      mergeWidth: 1,
      side: 'single',
      parallelPartners: NO_PARTNERS,
    };
  }

  const selfType = grid[y][x].building.type;
  const adj = getAdjacentRoads(grid, gridSize, x, y);
  const partners = lanes.partners;

  // One-way roads are always treated as isolated single segments.
  const direction = grid[y][x].building.roadDirection;
  if (selfType === 'road_oneway' || direction) {
    const orientation = getOneWayAxis(grid, gridSize, x, y) ?? 'ew';
    const flipped = grid[y][x].building.flipped === true;
    return {
      type: 'single',
      orientation,
      laneCount: 1,
      hasMedian: false,
      medianType: 'none',
      positionInMerge: 0,
      mergeWidth: 1,
      side: 'single',
      oneWay: true,
      oneWayDirection: direction ?? (flipped
        ? (orientation === 'ns' ? 'south' : 'west')
        : (orientation === 'ns' ? 'north' : 'east')),
      parallelPartners: partners,
    };
  }

  // 仅普通道路（road）参与平行道路自动合并；显式的新道路类型使用自身固定样式
  if (selfType !== 'road') {
    const hasNS = adj.north || adj.south;
    const hasEW = (adj.east && !partners.east) || (adj.west && !partners.west);
    const orientation = hasNS && hasEW ? 'intersection' : hasNS ? 'ns' : hasEW ? 'ew' : 'ns';
    return {
      type: 'single',
      orientation,
      laneCount: 1,
      hasMedian: false,
      medianType: 'none',
      positionInMerge: 0,
      mergeWidth: 1,
      side: 'single',
      parallelPartners: partners,
    };
  }

  // ---- 普通道路：沿车道走向统计两侧连续并排的伙伴车道 ----
  const axis = lanes.axis;
  const isBandMate = (px: number, py: number): boolean => {
    if (px < 0 || py < 0 || px >= gridSize || py >= gridSize) return false;
    if (grid[py][px].building.type !== 'road') return false;
    const info = analyzeRoadLanes(grid, gridSize, px, py);
    return !!info && info.axis === axis;
  };

  let eastCount = 0;
  let westCount = 0;
  let northCount = 0;
  let southCount = 0;
  if (axis === 'ns') {
    for (let k = 1; k <= 3; k++) { if (!isBandMate(x, y - k)) break; eastCount++; }
    for (let k = 1; k <= 3; k++) { if (!isBandMate(x, y + k)) break; westCount++; }
  } else {
    for (let k = 1; k <= 3; k++) { if (!isBandMate(x - k, y)) break; northCount++; }
    for (let k = 1; k <= 3; k++) { if (!isBandMate(x + k, y)) break; southCount++; }
  }

  const parallelCount = eastCount + westCount + northCount + southCount + 1;

  if (parallelCount < 2) {
    // 单格宽普通道路（含 1 格宽的十字 / T 字 / 拐角）：保持单路渲染
    const hasNS = adj.north || adj.south;
    const hasEW = adj.east || adj.west;
    const orientation: RoadOrientation = hasNS && hasEW ? 'intersection' : axis;
    return {
      type: 'single',
      orientation,
      laneCount: 1,
      hasMedian: false,
      medianType: 'none',
      positionInMerge: 0,
      mergeWidth: 1,
      side: 'single',
      parallelPartners: NO_PARTNERS,
    };
  }

  // positionInMerge 从东（NS）/ 北（EW）侧起算为 0
  const positionInMerge = axis === 'ns' ? eastCount : northCount;
  let side: 'left' | 'right' | 'center' | 'single' = 'center';
  if (positionInMerge === 0) {
    side = axis === 'ns' ? 'right' : 'left';
  } else if (positionInMerge === parallelCount - 1) {
    side = axis === 'ns' ? 'left' : 'right';
  }

  const roadType: RoadType = parallelCount >= 4 ? 'highway' : 'avenue';
  return {
    type: roadType,
    orientation: axis,
    laneCount: Math.min(parallelCount * 2, 6),
    hasMedian: true,
    medianType: parallelCount >= 3 ? 'plants' : 'line',
    positionInMerge,
    mergeWidth: parallelCount,
    side,
    parallelPartners: partners,
  };
}

/**
 * 统计一格作为“信号灯路口”的机动车连接数：
 * 只数真正接上的机动车道邻居，并排除并排的伙伴车道（同一条宽路的两半）。
 */
export function countSignalRoadConnections(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number
): number {
  if (!isRoad(grid, gridSize, x, y)) return 0;
  const lanes = analyzeRoadLanes(grid, gridSize, x, y);
  const partners = lanes ? lanes.partners : NO_PARTNERS;
  const adj = getAdjacentRoads(grid, gridSize, x, y);
  let count = 0;
  if (!partners.north && adj.north) count++;
  if (!partners.east && adj.east) count++;
  if (!partners.south && adj.south) count++;
  if (!partners.west && adj.west) count++;
  return count;
}

/**
 * Determine if an intersection should have traffic lights
 * Traffic lights are placed at 3+ way intersections
 */
export function shouldHaveTrafficLight(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number
): boolean {
  // 3+ 条真正相交的机动车道（不含并排的伙伴车道）
  return countSignalRoadConnections(grid, gridSize, x, y) >= 3;
}

/**
 * Calculate traffic light state based on time
 */
export function getTrafficLightState(time: number): TrafficLightState {
  const cycleTime = time % TRAFFIC_LIGHT_TIMING.TOTAL_CYCLE;
  
  if (cycleTime < TRAFFIC_LIGHT_TIMING.GREEN_DURATION) {
    return 'green_ns'; // North-South green
  } else if (cycleTime < TRAFFIC_LIGHT_TIMING.GREEN_DURATION + TRAFFIC_LIGHT_TIMING.YELLOW_DURATION) {
    return 'yellow_ns'; // North-South yellow
  } else if (cycleTime < TRAFFIC_LIGHT_TIMING.GREEN_DURATION * 2 + TRAFFIC_LIGHT_TIMING.YELLOW_DURATION) {
    return 'green_ew'; // East-West green
  } else {
    return 'yellow_ew'; // East-West yellow
  }
}

/**
 * Check if a vehicle can proceed through an intersection
 */
export function canProceedThroughIntersection(
  direction: CarDirection,
  lightState: TrafficLightState
): boolean {
  // North and South directions can go on green_ns or yellow_ns
  if (direction === 'north' || direction === 'south') {
    return lightState === 'green_ns' || lightState === 'yellow_ns';
  }
  // East and West directions can go on green_ew or yellow_ew
  return lightState === 'green_ew' || lightState === 'yellow_ew';
}

/**
 * Get the expected traffic flow direction for a road tile based on its position in a merged road.
 *
 * 与路面箭头使用同一份结果：靠右行驶，每一格车道只允许一个行进方向：
 *  - NS 路：东侧（positionInMerge 小）向北，西侧向南；
 *  - EW 路：北侧（positionInMerge 小）向西，南侧向东；
 *  - 偶数宽度：隔离带画在正中间两格的分界线上，两半各自单向；
 *  - 奇数宽度：隔离带画在正中间那一格的中线上，正中一格横跨隔离带，两个方向共用（双向）；
 *  - 单行道永远只有单方向。
 */
export function getTrafficFlowDirection(
  mergeInfo: MergedRoadInfo
): CarDirection[] {
  if (mergeInfo.oneWay && mergeInfo.oneWayDirection) return [mergeInfo.oneWayDirection];

  if (mergeInfo.type === 'single' || mergeInfo.orientation === 'intersection') {
    // Single roads are bidirectional
    if (mergeInfo.orientation === 'ns') return ['north', 'south'];
    if (mergeInfo.orientation === 'ew') return ['east', 'west'];
    return ['north', 'south', 'east', 'west'];
  }

  const width = Math.max(1, mergeInfo.mergeWidth);
  const pos = mergeInfo.positionInMerge;
  const half = Math.floor(width / 2);
  const first: CarDirection = mergeInfo.orientation === 'ns' ? 'north' : 'west';
  const second: CarDirection = mergeInfo.orientation === 'ns' ? 'south' : 'east';
  if (width < 2) return [first, second];
  // 奇数宽度正中格横跨中央分隔带：双向共用
  if (width % 2 === 1 && pos === half) return [first, second];
  return [pos < half ? first : second];
}

// ============================================================================
// Lane Flow Rules（靠右行驶 + 按路面箭头行驶）
// ============================================================================

/** 一条车道的通行方向约束 */
export interface LaneFlowInfo {
  /**
   * 该格强制行进方向（单行道、并排合并出的林荫大道 / 高速公路某一侧车道，与路面箭头一致）。
   * null 表示不限制方向：普通单格双向路、桥梁、车行门道、奇数宽道路正中横跨隔离带的那一格。
   */
  dir: CarDirection | null;
  /** 该格是否有横街开口（路口格）：带方向的车道只允许在路口格转弯、并线或掉头 */
  junction: boolean;
}

const FREE_LANE_FLOW: LaneFlowInfo = { dir: null, junction: false };

/** 单次寻路 / 单帧更新内复用的车道方向查询（按格缓存，避免反复分析并排道路） */
export interface LaneFlowLookup {
  at(x: number, y: number): LaneFlowInfo;
}

/** 路边车行门道（小区大门 / 道闸 / 地库入口等）：可在门口右进右出，视作路口开口 */
function isDrivewayAt(grid: Tile[][], gridSize: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  return isVehicleGateType(grid[y]?.[x]?.building?.type);
}

/** 横街开口：垂直于车道走向的两侧是否有“并排伙伴”以外的机动车道（或路边车行门道）接入 */
function hasCrossOpening(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  axis: 'ns' | 'ew',
  partners: MergedRoadInfo['parallelPartners']
): boolean {
  const adj = getAdjacentRoads(grid, gridSize, x, y);
  return axis === 'ns'
    ? (adj.east && !partners.east) || (adj.west && !partners.west) || isDrivewayAt(grid, gridSize, x, y - 1) || isDrivewayAt(grid, gridSize, x, y + 1)
    : (adj.north && !partners.north) || (adj.south && !partners.south) || isDrivewayAt(grid, gridSize, x - 1, y) || isDrivewayAt(grid, gridSize, x + 1, y);
}

/** 计算单格的车道通行约束（不做缓存，逐格调用请用 createLaneFlowLookup） */
export function getLaneFlowInfo(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number
): LaneFlowInfo {
  if (!grid || x < 0 || y < 0 || x >= gridSize || y >= gridSize) return FREE_LANE_FLOW;
  const type = grid[y]?.[x]?.building?.type;
  // 只有普通道路（并排自动合并）与单行道受路面箭头约束；桥梁 / 门道 / 其他显式道路类型保持原有双向通行
  if (type !== 'road' && type !== 'road_oneway' && !grid[y]?.[x]?.building?.roadDirection) return FREE_LANE_FLOW;

  const merge = analyzeMergedRoad(grid, gridSize, x, y);
  const axis: 'ns' | 'ew' = merge.orientation === 'ew' ? 'ew' : 'ns';
  if (merge.oneWay && merge.oneWayDirection) {
    return {
      dir: merge.oneWayDirection,
      junction: hasCrossOpening(grid, gridSize, x, y, axis, merge.parallelPartners),
    };
  }
  if (merge.type === 'single') return FREE_LANE_FLOW;
  const flow = getTrafficFlowDirection(merge);
  if (flow.length !== 1) return FREE_LANE_FLOW;
  return {
    dir: flow[0],
    junction: hasCrossOpening(grid, gridSize, x, y, axis, merge.parallelPartners),
  };
}

/** 按格缓存的单次查询（寻路 / 车辆逐格更新时复用，路网变化后需重新创建） */
export function createLaneFlowLookup(grid: Tile[][], gridSize: number): LaneFlowLookup {
  const memo = new Map<number, LaneFlowInfo>();
  return {
    at(x: number, y: number): LaneFlowInfo {
      if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return FREE_LANE_FLOW;
      const key = y * gridSize + x;
      let info = memo.get(key);
      if (!info) {
        info = getLaneFlowInfo(grid, gridSize, x, y);
        memo.set(key, info);
      }
      return info;
    },
  };
}

/**
 * 机动车在相邻两格之间移动是否符合车道规则（靠右行驶 + 按路面箭头行驶）：
 *  - 带方向的车道只能顺着箭头直行，反向（逆行）一律禁止；
 *  - 垂直方向只允许在路口格（有横街开口）转弯、并线或掉头，路段中间不得横穿中央线；
 *  - 目标格可通行性（道路 / 桥 / 门道 / 单行道入口）由调用方另行判断。
 */
export function allowsLaneMove(from: LaneFlowInfo, dir: CarDirection, to: LaneFlowInfo): boolean {
  if (from.dir && dir !== from.dir) {
    if (dir === OPPOSITE_DIRECTION[from.dir]) {
      if (!from.junction) return false; // 路段中间禁止掉头逆行
    } else if (!from.junction) {
      return false; // 路段中间禁止横穿到对向车道 / 拐出车道
    }
  }
  if (to.dir) {
    if (dir === to.dir) return true;
    if (dir === OPPOSITE_DIRECTION[to.dir]) return false; // 禁止逆向驶入对向车道
    if (!to.junction) return false; // 只能从路口格并入或横穿
  }
  return true;
}
