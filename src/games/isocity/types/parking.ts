/**
 * IsoCity 停车场建筑目录（素材 / 容量 / 可视车位布局）
 *
 * 8 种停车场：
 *  - 地面停车场（1×1）、生态停车场（2×2）、多层停车楼（2×2）、地下停车场（2×2）
 *  - 充电停车场（2×2）、换乘停车场 P+R（2×2）、自行车停放点（1×1）、智能立体车库（1×1）
 *
 * 精灵图集：/assets/sprites_parking.png（5 列 × 6 行，2048×2048），
 * 由 scripts/generate-parking-sprites.mjs 生成；每个单元格的菱形地块与
 * 1×1 / 2×2 地标一致（2×2 素材 scale=1.0，使铺装正好落在 2×2 地块上）。
 *
 * 可视车位坐标（u, v）：以地块左上角为原点、单位为格（0..size），
 * 与图集里画好的车位线一一对应；游戏里模拟停放的车辆就停在这些位置。
 */

import type { Building } from '@/types/game';
import { msg } from 'gt-next';
import type { LandmarkDefinition } from './landmarks';

/** 每栋别墅有一个专属车位，独立于公共停车场目录。 */
export type VillaType = 'terrace_villa' | 'pool_villa' | 'mansion';

export function isVilla(type: string): type is VillaType {
  return type === 'terrace_villa' || type === 'pool_villa' || type === 'mansion';
}

/** 独立停车场扩城后仍保留同一实体编号，固定设施沿用格坐标。 */
export function parkingSiteId(building: Building, x: number, y: number) {
  return building.freeLot && 'id' in building ? `building:${building.id}` : `${x},${y}`;
}

export type ParkingKind =
  | 'surface'
  | 'eco'
  | 'garage'
  | 'underground'
  | 'ev'
  | 'parkAndRide'
  | 'bike'
  | 'tower';

export interface ParkingSlotSpec {
  /** 车位中心（世界坐标，单位：格，0..size） */
  u: number;
  v: number;
  /** 车头朝向（与 CarDirection 一致） */
  dir: 'n' | 's' | 'e' | 'w';
  /** 车辆绘制向上偏移（屏幕像素，zoom=1；用于停车楼屋顶车位） */
  z?: number;
  /** 隐藏车位：车辆驶入后不再绘制（立体车库内部、地下车库坡道） */
  hidden?: boolean;
}

export interface ParkingSpec {
  type: string;
  kind: ParkingKind;
  /** 小汽车车位数（自行车停放点为自行车数） */
  capacity: number;
  /** 是否需要通电才能运营（充电桩 / 停车楼照明 / 升降机） */
  needsPower: boolean;
  /** 可视车位布局 */
  slots: readonly ParkingSlotSpec[];
}

/** 生成一排车位的中心 u 坐标（等距排布）。 */
function rowU(start: number, end: number, count: number): number[] {
  const out: number[] = [];
  const step = (end - start) / count;
  for (let i = 0; i < count; i++) out.push(Math.round((start + step * (i + 0.5)) * 10000) / 10000);
  return out;
}

const ECO_ROW_U = rowU(0.14, 1.86, 8);
const EV_ROW_U = rowU(0.14, 1.86, 6);
const ROOF_GARAGE_U = rowU(0.44, 1.52, 3);
const UNDERGROUND_U = rowU(0.42, 1.56, 4);

/** 可视车位总数（用于计算可视停放车辆的填充比例） */
export function getVisualSlotCount(spec: ParkingSpec): number {
  let count = 0;
  for (const slot of spec.slots) {
    if (!slot.hidden) count++;
  }
  return count;
}

export const PARKING_SPECS = {
  parking_lot: {
    type: 'parking_lot',
    kind: 'surface',
    capacity: 6,
    needsPower: false,
    slots: [
      ...[0.21, 0.5, 0.79].map((u): ParkingSlotSpec => ({ u, v: 0.26, dir: 'w' })),
      ...[0.21, 0.5, 0.79].map((u): ParkingSlotSpec => ({ u, v: 0.74, dir: 'e' })),
    ],
  },
  parking_lot_eco: {
    type: 'parking_lot_eco',
    kind: 'eco',
    capacity: 16,
    needsPower: false,
    slots: [
      ...ECO_ROW_U.map((u): ParkingSlotSpec => ({ u, v: 0.46, dir: 'w' })),
      ...ECO_ROW_U.map((u): ParkingSlotSpec => ({ u, v: 1.54, dir: 'e' })),
    ],
  },
  parking_garage: {
    type: 'parking_garage',
    kind: 'garage',
    capacity: 64,
    needsPower: true,
    slots: [
      ...ROOF_GARAGE_U.map((u): ParkingSlotSpec => ({ u, v: 0.6, dir: 'w', z: 34 })),
      ...ROOF_GARAGE_U.map((u): ParkingSlotSpec => ({ u, v: 1.36, dir: 'e', z: 34 })),
    ],
  },
  parking_underground: {
    type: 'parking_underground',
    kind: 'underground',
    capacity: 48,
    needsPower: true,
    slots: UNDERGROUND_U.map((u): ParkingSlotSpec => ({ u, v: 1.71, dir: 'w' })),
  },
  ev_charging_lot: {
    type: 'ev_charging_lot',
    kind: 'ev',
    capacity: 12,
    needsPower: true,
    slots: [
      ...EV_ROW_U.map((u): ParkingSlotSpec => ({ u, v: 0.55, dir: 'e' })),
      ...EV_ROW_U.map((u): ParkingSlotSpec => ({ u, v: 1.45, dir: 'w' })),
    ],
  },
  park_and_ride: {
    type: 'park_and_ride',
    kind: 'parkAndRide',
    capacity: 44,
    needsPower: false,
    slots: [
      ...ECO_ROW_U.map((u): ParkingSlotSpec => ({ u, v: 0.57, dir: 'w' })),
      ...ECO_ROW_U.map((u): ParkingSlotSpec => ({ u, v: 1.45, dir: 'e' })),
    ],
  },
  bike_parking: {
    type: 'bike_parking',
    kind: 'bike',
    capacity: 36,
    needsPower: false,
    slots: [],
  },
  parking_tower: {
    type: 'parking_tower',
    kind: 'tower',
    capacity: 36,
    needsPower: true,
    slots: [
      { u: 0.6, v: 0.86, dir: 's', hidden: true },
      { u: 0.6, v: 0.86, dir: 's', hidden: true },
      { u: 0.6, v: 0.86, dir: 's', hidden: true },
    ],
  },
} as const satisfies Record<string, ParkingSpec>;

export type ParkingBuildingType = keyof typeof PARKING_SPECS;

export const PARKING_BUILDING_TYPES = Object.keys(PARKING_SPECS) as ParkingBuildingType[];

const PARKING_TYPE_SET: ReadonlySet<string> = new Set(PARKING_BUILDING_TYPES);

export function isParkingBuildingType(type: string): type is ParkingBuildingType {
  return PARKING_TYPE_SET.has(type);
}

export function isCarParkingType(type: string): boolean {
  return isParkingBuildingType(type) && PARKING_SPECS[type].kind !== 'bike';
}

export function getParkingSpec(type: string): ParkingSpec | undefined {
  return PARKING_TYPE_SET.has(type) ? (PARKING_SPECS[type as ParkingBuildingType] as ParkingSpec) : undefined;
}

/** 车位数（小汽车停车位；自行车停放点为自行车数） */
export function getParkingCapacity(type: string): number {
  return getParkingSpec(type)?.capacity ?? 0;
}

/** 停车场类型的中文短名（用于信息面板/提示） */
export const PARKING_KIND_LABELS: Record<ParkingKind, string> = {
  surface: '地面停车场',
  eco: '生态停车场',
  garage: '多层停车楼',
  underground: '地下停车场',
  ev: '充电停车场',
  parkAndRide: '换乘停车场',
  bike: '自行车停放点',
  tower: '智能立体车库',
};

/**
 * 停车场建筑定义（由 landmarks.ts 追加到 LANDMARK_DEFINITIONS 末尾）。
 * 统一 scale=1.0：2×2 素材铺装正好对齐 2×2 地块，1×1 素材对齐 1×1 地块。
 */
export const PARKING_DEFINITIONS: readonly LandmarkDefinition[] = [
  {
    type: 'parking_lot',
    name: msg('地面停车场'),
    cost: 600,
    description: msg('1×1 露天停车场，提供 6 个车位。造价低、见效快，需紧邻道路才能进出；高峰易满位。'),
    group: 'parking',
    sheet: 'parking',
    row: 0,
    col: 0,
    size: 1,
    maxPop: 0,
    maxJobs: 2,
    pollution: 1,
    landValue: -2,
    scale: 1,
  },
  {
    type: 'parking_lot_eco',
    name: msg('生态停车场'),
    cost: 2600,
    description: msg('2×2 植草砖与树阵停车场，提供 16 个车位；透水铺装净化周边环境并提升地价。'),
    group: 'parking',
    sheet: 'parking',
    row: 0,
    col: 1,
    size: 2,
    maxPop: 0,
    maxJobs: 4,
    pollution: -6,
    landValue: 12,
    auraRadius: 3,
    auraBonus: 3,
    scale: 1,
  },
  {
    type: 'parking_garage',
    name: msg('多层停车楼'),
    cost: 5200,
    description: msg('2×2 三层敞开式停车楼，提供 64 个车位，占地小容量大；需通电运营，屋顶也可停放。'),
    group: 'parking',
    sheet: 'parking',
    row: 0,
    col: 2,
    size: 2,
    maxPop: 0,
    maxJobs: 10,
    pollution: 2,
    landValue: 0,
    scale: 1,
  },
  {
    type: 'parking_underground',
    name: msg('地下停车场'),
    cost: 6400,
    description: msg('2×2 地面广场 + 地下车库，提供 48 个车位；保留绿地与活动空间，需通电运营。'),
    group: 'parking',
    sheet: 'parking',
    row: 0,
    col: 3,
    size: 2,
    maxPop: 0,
    maxJobs: 8,
    pollution: -4,
    landValue: 10,
    auraRadius: 3,
    auraBonus: 3,
    scale: 1,
  },
  {
    type: 'ev_charging_lot',
    name: msg('充电停车场'),
    cost: 3600,
    description: msg('2×2 带充电桩的绿色车位停车场，提供 12 个车位；需通电运营，提升周边地价与居民满意度。'),
    group: 'parking',
    sheet: 'parking',
    row: 0,
    col: 4,
    size: 2,
    maxPop: 0,
    maxJobs: 4,
    pollution: -2,
    landValue: 8,
    auraRadius: 2,
    auraBonus: 2,
    scale: 1,
  },
  {
    type: 'park_and_ride',
    name: msg('换乘停车场（P+R）'),
    cost: 3400,
    description: msg('2×2 换乘停车场，提供 44 个车位；紧邻地铁/火车站时，附近居民可开车到此换乘轨道进城，减少市中心车流。'),
    group: 'parking',
    sheet: 'parking',
    row: 1,
    col: 0,
    size: 2,
    maxPop: 0,
    maxJobs: 6,
    pollution: 1,
    landValue: 4,
    scale: 1,
  },
  {
    type: 'bike_parking',
    name: msg('自行车停放点'),
    cost: 180,
    description: msg('1×1 带棚自行车停放点，可停放 36 辆自行车；提升周边骑行出行吸引力，减少短途开车。'),
    group: 'parking',
    sheet: 'parking',
    row: 1,
    col: 1,
    size: 1,
    maxPop: 0,
    maxJobs: 1,
    pollution: -1,
    landValue: 3,
    scale: 1,
  },
  {
    type: 'parking_tower',
    name: msg('智能立体车库'),
    cost: 4800,
    description: msg('1×1 全自动升降立体车库，仅占一格提供 36 个车位；造价高、需通电运营，适合寸土寸金的市中心。'),
    group: 'parking',
    sheet: 'parking',
    row: 1,
    col: 2,
    size: 1,
    maxPop: 0,
    maxJobs: 6,
    pollution: 0,
    landValue: 3,
    scale: 1,
  },
];
