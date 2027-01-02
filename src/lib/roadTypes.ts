/**
 * 道路类型注册表 —— 所有道路（含林荫大道、高速公路、匝道、自行车道、
 * 鹅卵石路、泥土路、步行街，以及小区内部道路）的统一元数据与连通规则。
 *
 * 渲染、交通、模拟、小地图、分享序列化都从这里读取，避免各处散落硬编码。
 */

import type { BuildingType } from '@/games/isocity/types/buildings';
import type { Tile, Tool } from '@/games/isocity/types/game';
import { getGateAxis, isPedestrianGateType, isVehicleGateType, type DecorOrientation } from '@/games/isocity/types/orientation';

export type RoadBuildingType =
  | 'road'
  | 'road_oneway'
  | 'highway'
  | 'avenue'
  | 'cobblestone_road'
  | 'dirt_road'
  | 'bike_lane'
  | 'road_ramp'
  | 'pedestrian_path'
  // 小区内部道路
  | 'community_road'
  | 'community_path'
  | 'fire_lane'
  | 'garage_ramp';

/** 所有道路类建筑类型（包含步行街与小区内部道路） */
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
  'community_road',
  'community_path',
  'fire_lane',
  'garage_ramp',
];

/** 侧边栏 / 工具栏中城市道路工具的建议排列顺序 */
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

/** 小区内部道路工具（与小区大门、围墙、小区设施配套使用） */
export const COMMUNITY_ROAD_TOOL_ORDER: RoadBuildingType[] = [
  'community_road',
  'community_path',
  'fire_lane',
  'garage_ramp',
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
    // 匝道 = 单向单车道 + 硬路肩，宽度约为高速全宽的一半（几何由 drawRampTile 按此比例绘制）
    baseColor: '#3c4046',
    baseStroke: '#2a2d31',
    laneWidthRatio: 0.2,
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
  community_road: {
    // 小区宅间车行道：窄幅沥青 + 减速带 + 窄人行道，限速缓行、不设信号灯
    baseColor: '#56764d',
    baseStroke: '#3d5638',
    laneWidthRatio: 0.115,
    motor: true,
    bike: true,
    sidewalk: true,
    surfaceDetail: false,
    streetLamps: true,
    crosswalks: false,
    trafficLights: false,
    merges: false,
    minimapColor: '#7d8b7a',
    freeSpeed: 6,
    capacity: 12,
  },
  community_path: {
    // 宅间步道：透水砖花园小径，行人/自行车慢行，禁机动车与电动车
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
    minimapColor: '#dfb99e',
    freeSpeed: 2.5,
    capacity: 10,
  },
  fire_lane: {
    // 消防通道：黄色禁停网格，机动车低速通行，应急车辆优先
    baseColor: '#4a4d50',
    baseStroke: '#34373b',
    laneWidthRatio: 0.125,
    motor: true,
    bike: true,
    sidewalk: false,
    surfaceDetail: false,
    streetLamps: false,
    crosswalks: false,
    trafficLights: false,
    merges: false,
    minimapColor: '#d9a441',
    freeSpeed: 7,
    capacity: 14,
  },
  garage_ramp: {
    // 地下车库出入口坡道：黄黑警示边与防滑槽，仅机动车通行
    baseColor: '#43474c',
    baseStroke: '#2e3237',
    laneWidthRatio: 0.12,
    motor: true,
    bike: false,
    sidewalk: false,
    surfaceDetail: false,
    streetLamps: false,
    crosswalks: false,
    trafficLights: false,
    merges: false,
    minimapColor: '#8a97a8',
    freeSpeed: 4,
    capacity: 8,
  },
};

/** 是否为道路类建筑（含步行街） */
export function isRoadType(type: BuildingType | string | null | undefined): type is RoadBuildingType {
  return typeof type === 'string' && ROAD_TYPE_SET.has(type);
}

/** 桥面是否可通行汽车：仅公路桥可以，普速铁路桥与高铁高架桥均不可 */
export function isRoadBridgeTrack(trackType: string | null | undefined): boolean {
  return trackType !== 'rail' && trackType !== 'hsr';
}

/** 是否允许机动车通行 / 作为车行道路接入 */
export function isCarRoadType(type: BuildingType | string | null | undefined): boolean {
  return isRoadType(type) && ROAD_TYPE_META[type].motor;
}

/** 单行道沿相邻网格道路延伸；只有两端都没有网格道路时，才用自由路的占格推断走向。 */
export function getOneWayAxis(
  grid: Tile[][], size: number, x: number, y: number, includeGates = false
): 'ns' | 'ew' | null {
  const direction = grid[y]?.[x]?.building.roadDirection;
  if (direction) return direction === 'south' || direction === 'north' ? 'ns' : 'ew';
  const priority = (gx: number, gy: number): number => {
    if (gx < 0 || gy < 0 || gx >= size || gy >= size) return 0;
    const tile = grid[gy]?.[gx];
    if (!tile) return 0;
    const { type, bridgeTrackType } = tile.building;
    if (type === 'bridge') return isRoadBridgeTrack(bridgeTrackType) ? 2 : 0;
    if (includeGates && isVehicleGateType(type)) return 2;
    if (!isCarRoadType(type)) return 0;
    return tile.roadEdgeId ? 1 : 2;
  };
  const ns = Math.max(priority(x - 1, y), priority(x + 1, y));
  const ew = Math.max(priority(x, y - 1), priority(x, y + 1));
  if (!ns && !ew) return null;
  return ew > ns ? 'ew' : 'ns';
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
  return (
    type === 'bike_lane' ||
    type === 'pedestrian_path' ||
    type === 'cobblestone_road' ||
    type === 'community_path'
  );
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

/** 电动车可通行：与自行车一致，但步行街与宅间步道禁止电动车进入 */
export function isEBikeAllowedType(type: BuildingType | string | null | undefined): boolean {
  if (type === 'pedestrian_path' || type === 'community_path') return false;
  return isBikeAllowedType(type);
}

export function isNonMotorizedAllowedType(
  type: BuildingType | string | null | undefined,
  kind: NonMotorizedKind
): boolean {
  return kind === 'bicycle' ? isBikeAllowedType(type) : isEBikeAllowedType(type);
}

/** 行人可通行的道路类地块：所有普通道路与慢行道均可，高速公路、匝道与地库坡道除外 */
export function isPedestrianWalkableType(type: BuildingType | string | null | undefined): boolean {
  return isRoadType(type) && type !== 'highway' && type !== 'road_ramp' && type !== 'garage_ramp';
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

/** 是否属于路网地块（任意道路 + 桥 + 可通行门道） */
function isRoadLikeType(type: BuildingType | string | null | undefined): boolean {
  return !!type && (isRoadType(type) || type === 'bridge' || isVehicleGateType(type) || isPedestrianGateType(type));
}

/**
 * 判断两个相邻地块类型上是否兼容（会绘制连接路面，并在交叉处形成路口）。
 * 注意：这里只做类型兼容判断；考虑周围道路走向的完整判定请用 connectsToRoad。
 * 规则保持简单直观：
 *  - 所有道路类型（含普通路、单行道、林荫大道、高速公路、匝道、自行车道、
 *    泥土路、鹅卵石路、步行街及小区内部道路）互相兼容；
 *  - 桥梁与所有道路兼容。
 */
export function areRoadsConnected(
  a: BuildingType | string | null | undefined,
  b: BuildingType | string | null | undefined
): boolean {
  if (!isRoadLikeType(a) || !isRoadLikeType(b)) return false;
  // 纯人行门禁只与慢行道/门禁衔接，不并入机动车道（避免机动车从人行闸机穿行）
  const aPedOnly = isPedestrianGateType(a) && !isVehicleGateType(a);
  const bPedOnly = isPedestrianGateType(b) && !isVehicleGateType(b);
  if (aPedOnly && !(isSlowRoadType(b) || bPedOnly)) return false;
  if (bPedOnly && !(isSlowRoadType(a) || aPedOnly)) return false;
  return true;
}

/**
 * 完整连通判定：相邻的两格是否真的“接上”（画连接路面、算作路口）。
 *
 * 核心规则：慢行道（自行车道 / 步行街 / 宅间步道）贴着机动车道**并排经过**时不算接上，
 * 只有收头、拐角或垂直穿越才算。否则沿着一条路再铺一条自行车道，
 * 每一格都会变成三岔路口，整条路长满红绿灯和斑马线。
 *
 * 判定方法：一快一慢或两条慢行道相邻时，沿垂直于相邻方向的轴看两格的两侧
 * （相邻方向为东西向 → 看南北两侧；相邻方向为南北向 → 看东西两侧）：
 *  - 两条慢行道：只要任意一格在两侧都有慢行道延续，就说明它正夹在并排的车道中间，
 *    不接入；两格都只在其中一侧有延续（直行的同一条车道、2 格宽的并排车道各自内部，
 *    或一南一北错开的台阶式拐弯）才真正接上。
 *  - 一快一慢：慢行道在某一侧有慢行道延续，且快车道在**同一侧**也延续 → 正并排经过，
 *    不接入；快车道没有在同一侧延续（收头 / 拐走）→ 正常接上。
 * 只看“慢行道在垂直轴上还有没有延续”会把台阶弯（一截朝北、一截朝南）误判成并排经过，
 * 导致拐角处两格都不画连接臂、路面断开，所以必须比较延续发生在哪一侧。
 */
export function connectsToRoad(
  selfType: BuildingType | string,
  selfX: number,
  selfY: number,
  dir: RoadDirection,
  getTypeAt: BuildingTypeLookup,
  getOrientationAt?: (x: number, y: number) => DecorOrientation | undefined
): boolean {
  const off = ROAD_DIRECTION_OFFSETS[dir];
  const nx = selfX + off.dx;
  const ny = selfY + off.dy;
  const neighborType = getTypeAt(nx, ny);
  if (!areRoadsConnected(selfType, neighborType)) return false;

  // 门道只沿自身通道轴向接路，垂直方向不画连接臂（门是卡在路上的，不是十字路口）
  if (getOrientationAt) {
    const selfOrient = getOrientationAt(selfX, selfY);
    if (selfOrient !== undefined) {
      const axis = getGateAxis(selfOrient);
      if (axis === 'ns' && (dir === 'east' || dir === 'west')) return false;
      if (axis === 'ew' && (dir === 'north' || dir === 'south')) return false;
    }
    const neighborOrient = getOrientationAt(nx, ny);
    if (neighborOrient !== undefined) {
      const axis = getGateAxis(neighborOrient);
      const reverse = dir === 'north' ? 'south' : dir === 'south' ? 'north' : dir === 'east' ? 'west' : 'east';
      if (axis === 'ns' && (reverse === 'east' || reverse === 'west')) return false;
      if (axis === 'ew' && (reverse === 'north' || reverse === 'south')) return false;
    }
  }

  const selfSlow = isSlowRoadType(selfType);
  const neighborSlow = isSlowRoadType(neighborType);
  if (!selfSlow && !neighborSlow) return true; // 机动车道之间：保持原有行为

  // 相邻方向为东西向（dir 为 east/west）时，垂直轴是 x 轴；南北向时是 y 轴
  const sidesAlongX = dir === 'east' || dir === 'west';
  const sideNeighborType = (x: number, y: number, side: -1 | 1): BuildingType | string | null | undefined =>
    sidesAlongX ? getTypeAt(x + side, y) : getTypeAt(x, y + side);
  const countSlowSides = (x: number, y: number): number =>
    Number(isSlowRoadType(sideNeighborType(x, y, -1))) +
    Number(isSlowRoadType(sideNeighborType(x, y, 1)));

  if (selfSlow && neighborSlow) {
    const selfSlowSides = countSlowSides(selfX, selfY);
    const neighborSlowSides = countSlowSides(nx, ny);
    if (selfSlowSides > 0 && neighborSlowSides > 0) {
      // 两侧都有延续的一格 = 正夹在并排车道中间，不接入；
      // 两格都只单侧延续 = 同一条车道（含台阶弯、2 格宽绿道的各自车道），接上
      return selfSlowSides === 1 && neighborSlowSides === 1;
    }
    return true;
  }

  // 一快一慢：只看慢行道延续的那一侧，快车道是否也在同一侧继续延伸
  const slowX = selfSlow ? selfX : nx;
  const slowY = selfSlow ? selfY : ny;
  const fastX = selfSlow ? nx : selfX;
  const fastY = selfSlow ? ny : selfY;
  for (const side of [-1, 1] as const) {
    if (
      isSlowRoadType(sideNeighborType(slowX, slowY, side)) &&
      isRoadLikeType(sideNeighborType(fastX, fastY, side))
    ) {
      return false;
    }
  }
  return true;
}
