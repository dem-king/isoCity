/**
 * 道路类型注册表 —— 所有道路（含新增的林荫大道、高速公路、匝道、自行车道、
 * 鹅卵石路、泥土路、步行街）的统一元数据与连通规则。
 *
 * 渲染、交通、模拟、小地图、分享序列化都从这里读取，避免各处散落硬编码。
 */

import type { BuildingType } from '@/games/isocity/types/buildings';
import type { Tool } from '@/games/isocity/types/game';

export type RoadBuildingType =
  | 'road'
  | 'road_oneway'
  | 'highway'
  | 'avenue'
  | 'cobblestone_road'
  | 'dirt_road'
  | 'bike_lane'
  | 'road_ramp'
  | 'pedestrian_path';

/** 所有道路类建筑类型（包含步行街） */
export const ROAD_BUILDING_TYPES: readonly RoadBuildingType[] = [
  'road',
  'road_oneway',
  'highway',
  'avenue',
  'cobblestone_road',
  'dirt_road',
  'bike_lane',
  'road_ramp',
  'pedestrian_path',
];

/** 侧边栏 / 工具栏中道路工具的建议排列顺序 */
export const ROAD_TOOL_ORDER: RoadBuildingType[] = [
  'road',
  'road_oneway',
  'avenue',
  'highway',
  'road_ramp',
  'cobblestone_road',
  'dirt_road',
  'bike_lane',
  'pedestrian_path',
];

const ROAD_TYPE_SET = new Set<string>(ROAD_BUILDING_TYPES);

export interface RoadTypeMeta {
  /** 底图菱形颜色（路面边缘露出的底色） */
  baseColor: string;
  /** 底图菱形描边 */
  baseStroke: string;
  /** 路面宽度占地块宽度的比例 */
  laneWidthRatio: number;
  /** 机动车可通行（同时决定建筑是否把该路视为车行道路） */
  motor: boolean;
  /** 自行车可通行（电动车额外受步行街禁行限制，见 isEBikeAllowedType） */
  bike: boolean;
  /** 是否绘制人行道 / 路缘 */
  sidewalk: boolean;
  /** 是否叠加沥青颗粒、补丁、井盖等细节 */
  surfaceDetail: boolean;
  /** 是否绘制路灯 */
  streetLamps: boolean;
  /** 是否绘制斑马线 */
  crosswalks: boolean;
  /** 路口是否绘制红绿灯 */
  trafficLights: boolean;
  /** 是否参与平行道路自动合并（仅普通道路） */
  merges: boolean;
  /** 小地图颜色 */
  minimapColor: string;
  /** 自由流速度 v_free（格/tick，写实交通 BPR 与 ETA 使用） */
  freeSpeed: number;
  /** 通行能力 q_cap（等效车辆/tick） */
  capacity: number;
}

export const ROAD_TYPE_META: Record<RoadBuildingType, RoadTypeMeta> = {
  road: {
    baseColor: '#46484c',
    baseStroke: '#333333',
    laneWidthRatio: 0.14,
    motor: true,
    bike: true,
    sidewalk: true,
    surfaceDetail: true,
    streetLamps: true,
    crosswalks: true,
    trafficLights: true,
    merges: true,
    minimapColor: '#6b7280',
    freeSpeed: 10,
    capacity: 20,
  },
  road_oneway: {
    baseColor: '#46484c',
    baseStroke: '#333333',
    laneWidthRatio: 0.11,
    motor: true,
    bike: true,
    sidewalk: true,
    surfaceDetail: true,
    streetLamps: true,
    crosswalks: true,
    trafficLights: true,
    merges: false,
    minimapColor: '#8b95a5',
    freeSpeed: 9,
    capacity: 16,
  },
  highway: {
    baseColor: '#2c2f34',
    baseStroke: '#1c1f23',
    // 路面几乎铺满整个地块菱形，只留一圈窄窄的深色路缘，避免两侧大片空白
    laneWidthRatio: 0.44,
    motor: true,
    bike: false,
    sidewalk: false,
    surfaceDetail: false,
    streetLamps: true,
    crosswalks: false,
    trafficLights: false,
    merges: false,
    minimapColor: '#374151',
    freeSpeed: 18,
    capacity: 60,
  },
  avenue: {
    baseColor: '#474b50',
    baseStroke: '#32363a',
    laneWidthRatio: 0.18,
    motor: true,
    bike: true,
    sidewalk: true,
    surfaceDetail: true,
    streetLamps: true,
    crosswalks: true,
    trafficLights: true,
    merges: false,
    minimapColor: '#7c8698',
    freeSpeed: 13,
    capacity: 32,
  },
  cobblestone_road: {
    // 直接铺在草地上的慢行景观街，不通机动车
    baseColor: '#56764d',
    baseStroke: '#3d5638',
    laneWidthRatio: 0.13,
    motor: false,
    bike: true,
    sidewalk: true,
    surfaceDetail: false,
    streetLamps: true,
    crosswalks: false,
    trafficLights: false,
    merges: false,
    minimapColor: '#a1887f',
    freeSpeed: 3,
    capacity: 8,
  },
  dirt_road: {
    baseColor: '#56764d',
    baseStroke: '#3d5638',
    laneWidthRatio: 0.115,
    motor: true,
    bike: true,
    sidewalk: false,
    surfaceDetail: false,
    streetLamps: false,
    crosswalks: false,
    trafficLights: false,
    merges: false,
    minimapColor: '#b08968',
    freeSpeed: 6,
    capacity: 8,
  },
  bike_lane: {
    baseColor: '#56764d',
    baseStroke: '#3d5638',
    laneWidthRatio: 0.105,
    motor: false,
    bike: true,
    sidewalk: false,
    surfaceDetail: false,
    streetLamps: false,
    crosswalks: false,
    trafficLights: false,
    merges: false,
    minimapColor: '#4ade80',
    freeSpeed: 4,
    capacity: 10,
  },
  road_ramp: {
    baseColor: '#3c3f44',
    baseStroke: '#2a2d31',
    laneWidthRatio: 0.15,
    motor: true,
    bike: false,
    sidewalk: false,
    surfaceDetail: false,
    streetLamps: false,
    crosswalks: false,
    trafficLights: false,
    merges: false,
    minimapColor: '#94a3b8',
    freeSpeed: 14,
    capacity: 28,
  },
  pedestrian_path: {
    // 铺装步道同样直接坐落在草地上
    baseColor: '#56764d',
    baseStroke: '#3d5638',
    laneWidthRatio: 0.18,
    motor: false,
    bike: true,
    sidewalk: false,
    surfaceDetail: false,
    streetLamps: false,
    crosswalks: false,
    trafficLights: false,
    merges: false,
    minimapColor: '#d6c9a8',
    freeSpeed: 2.5,
    capacity: 12,
  },
};

/** 是否为道路类建筑（含步行街） */
export function isRoadType(type: BuildingType | string | null | undefined): type is RoadBuildingType {
  return typeof type === 'string' && ROAD_TYPE_SET.has(type);
}

/** 是否允许机动车通行 / 作为车行道路接入 */
export function isCarRoadType(type: BuildingType | string | null | undefined): boolean {
  return isRoadType(type) && ROAD_TYPE_META[type].motor;
}

/** 是否为道路绘制工具（用于拖动铺路逻辑） */
export function isRoadTool(tool: Tool | string | null | undefined): boolean {
  return typeof tool === 'string' && ROAD_TYPE_SET.has(tool);
}

/**
 * 是否为慢行道（非机动车专用）：自行车道、步行街、鹅卵石路。
 * 慢行道可以贴着机动车道并排走，但并排经过时不接入机动车道，也不会生成路口。
 */
export function isSlowRoadType(type: BuildingType | string | null | undefined): boolean {
  return type === 'bike_lane' || type === 'pedestrian_path' || type === 'cobblestone_road';
}

export type NonMotorizedKind = 'bicycle' | 'ebike';

/**
 * 自行车可通行的地块类型（不含桥的轨道类型判断，桥由调用方确认非 rail）。
 * 包含自行车道、步行街、鹅卵石路、普通/单行/林荫大道/泥土路；高速公路与匝道禁行。
 */
export function isBikeAllowedType(type: BuildingType | string | null | undefined): boolean {
  if (type === 'bridge') return true;
  return isRoadType(type) && ROAD_TYPE_META[type].bike;
}

/** 电动车可通行：与自行车一致，但步行街禁止电动车进入 */
export function isEBikeAllowedType(type: BuildingType | string | null | undefined): boolean {
  if (type === 'pedestrian_path') return false;
  return isBikeAllowedType(type);
}

export function isNonMotorizedAllowedType(
  type: BuildingType | string | null | undefined,
  kind: NonMotorizedKind
): boolean {
  return kind === 'bicycle' ? isBikeAllowedType(type) : isEBikeAllowedType(type);
}

/** 行人可通行的道路类地块：所有普通道路与慢行道均可，高速公路与匝道除外 */
export function isPedestrianWalkableType(type: BuildingType | string | null | undefined): boolean {
  return isRoadType(type) && type !== 'highway' && type !== 'road_ramp';
}

/** 道路四个方向（与等距网格的四个相邻格对应） */
export type RoadDirection = 'north' | 'east' | 'south' | 'west';

export const ROAD_DIRECTION_OFFSETS: Record<RoadDirection, { dx: number; dy: number }> = {
  north: { dx: -1, dy: 0 },
  east: { dx: 0, dy: -1 },
  south: { dx: 1, dy: 0 },
  west: { dx: 0, dy: 1 },
};

/** 按坐标取建筑类型（越界返回 null） */
export type BuildingTypeLookup = (gridX: number, gridY: number) => BuildingType | string | null | undefined;

/** 是否属于路网地块（任意道路 + 桥） */
function isRoadLikeType(type: BuildingType | string | null | undefined): boolean {
  return !!type && (isRoadType(type) || type === 'bridge');
}

/**
 * 判断两个相邻地块类型上是否兼容（会绘制连接路面，并在交叉处形成路口）。
 * 注意：这里只做类型兼容判断；考虑周围道路走向的完整判定请用 connectsToRoad。
 * 规则保持简单直观：
 *  - 所有道路类型（含普通路、单行道、林荫大道、高速公路、匝道、自行车道、
 *    泥土路、鹅卵石路、步行街）互相兼容；
 *  - 桥梁与所有道路兼容。
 */
export function areRoadsConnected(
  a: BuildingType | string | null | undefined,
  b: BuildingType | string | null | undefined
): boolean {
  return isRoadLikeType(a) && isRoadLikeType(b);
}

/**
 * 完整连通判定：相邻的两格是否真的“接上”（画连接路面、算作路口）。
 *
 * 核心规则：慢行道（自行车道 / 步行街）贴着机动车道**并排经过**时不算接上，
 * 只有收头、拐角或垂直穿越才算。否则沿着一条路再铺一条自行车道，
 * 每一格都会变成三岔路口，整条路长满红绿灯和斑马线。
 *
 * 判定方法：一快一慢相邻时，看慢行道在垂直于相邻方向的轴上是否还有慢行道延续
 * （相邻方向为东西向 → 看南北两侧；相邻方向为南北向 → 看东西两侧）：
 *  - 有 → 慢行道正沿着那个方向从旁边经过，不接入；
 *  - 没有 → 慢行道在这一格收头 / 孤立支路，正常接入。
 * 两条慢行道相邻时，只有双方都在垂直方向延续才算并排经过。
 */
export function connectsToRoad(
  selfType: BuildingType | string,
  selfX: number,
  selfY: number,
  dir: RoadDirection,
  getTypeAt: BuildingTypeLookup
): boolean {
  const off = ROAD_DIRECTION_OFFSETS[dir];
  const nx = selfX + off.dx;
  const ny = selfY + off.dy;
  const neighborType = getTypeAt(nx, ny);
  if (!areRoadsConnected(selfType, neighborType)) return false;

  const selfSlow = isSlowRoadType(selfType);
  const neighborSlow = isSlowRoadType(neighborType);
  if (!selfSlow && !neighborSlow) return true; // 机动车道之间：保持原有行为

  const adjacencyIsHorizontal = dir === 'east' || dir === 'west';
  const hasSlowSide = (x: number, y: number): boolean =>
    adjacencyIsHorizontal
      ? isSlowRoadType(getTypeAt(x - 1, y)) || isSlowRoadType(getTypeAt(x + 1, y))
      : isSlowRoadType(getTypeAt(x, y - 1)) || isSlowRoadType(getTypeAt(x, y + 1));

  if (selfSlow && neighborSlow) {
    return !(hasSlowSide(selfX, selfY) && hasSlowSide(nx, ny));
  }

  // 一快一慢：只看慢行道那一格是否在垂直方向上继续延伸
  const slowX = selfSlow ? selfX : nx;
  const slowY = selfSlow ? selfY : ny;
  return !hasSlowSide(slowX, slowY);
}
