/**
 * IsoCity 写实化模拟类型（见 ISOCITY_REALISM_PLAN.md §2）
 *
 * 时间基准：1 tick = 15 分钟（TICK_MINUTES），96 tick = 1 日，2880 tick = 1 月（30 日），
 * 34560 tick = 1 年（360 日）。GameState.tick 是累计 tick，是唯一权威时间。
 */

import type { BuildingType } from './buildings';
import type { ZoneType } from './zones';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Weather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'heatwave';
export type TripMode = 'walk' | 'bike' | 'transit' | 'car';
/** 公共交通制式：公交 / 地铁 / 普速铁路 / 高铁 */
export type TransitKind = 'bus' | 'metro' | 'rail' | 'high_speed';
export type DestType = 'job' | 'shop' | 'school' | 'park' | 'home' | 'freight';
export type ServiceNodeType = 'police' | 'fire' | 'health' | 'education' | 'power' | 'water';
export type RealismIntensity = 'casual' | 'realistic' | 'hardcore';

export interface TileCoord {
  x: number;
  y: number;
  /** 所在路网高度（每单位 7.2 米）。缺省 0 为地面，坡道按入口高度记录。 */
  level?: import('../elevated').RoadLevel;
}

export interface WorldClock {
  /** 累计 tick，1 tick = 15 分钟（唯一权威时间） */
  tick: number;
  /** 0..23，派生，不单独存档 */
  hour: number;
  /** 0/15/30/45，派生 */
  minute: 0 | 15 | 30 | 45;
  /** 0 = 周一 … 6 = 周日 */
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  season: Season;
  isHoliday: boolean;
  weather: Weather;
  /** 0..1 天气强度 */
  weatherIntensity: number;
}

export interface RoadSegmentState {
  /** 本 tick 等效车辆数 */
  flow: number;
  /** q_cap，由道路等级给出 */
  capacity: number;
  /** 本 tick 实际速度（格/tick） */
  speed: number;
  /** v_free，由道路等级给出（已含天气修正） */
  freeSpeed: number;
  /** 0..100 */
  noise: number;
}

export interface ServiceNode {
  x: number;
  y: number;
  type: ServiceNodeType;
  /** 服务容量（人·日） */
  capacity: number;
  /** 当前等时圈内服务人口 */
  load: number;
  /** tileKey -> 通行时间(min)，按路权计算（运行时 Map，可重建） */
  etaCache?: Map<string, number>;
  /** 缓存失效标记 tick */
  validUntilTick: number;
  /** 负载率 η = min(1, capacity / max(1, load)) */
  eta?: number;
  level?: number;
  id?: string;
}

export interface Trip {
  id: number;
  originX: number;
  originY: number;
  destX: number;
  destY: number;
  destType: DestType;
  mode: TripMode;
  departTick: number;
  /** 自驾路径（地块坐标序列） */
  path?: TileCoord[];
  /** 已推进的路径进度（单位：格，浮点） */
  pathIndex?: number;
  /** 聚合人次（成群建模，减少实体数量） */
  weight?: number;
  /** 非自驾/固定时长出行的到达 tick */
  arriveTick?: number;
  /** 目的地停车寻位附加时间（分钟，仅自驾；由停车层按车位覆盖写入） */
  parkingSearchMinutes?: number;
  /** 公共交通出行实际选用的制式（仅 mode='transit'；用于分制式客流统计） */
  transitKind?: TransitKind;
  /** 货运配送行程（weight = 车次；不计入通勤统计，返程同样携带此标记） */
  freight?: boolean;
}

export interface TileSim {
  /** 可达性 0..100 */
  accessibility: number;
  /** 地价 10..100 */
  landValue: number;
  /** 噪声 0..100 */
  noise: number;
  /** 污染（沿用 Tile.pollution 的副本） */
  pollution: number;
  /** 预期开发收益，供开发队列排序 */
  developScore: number;
  /** 停车压力 0..1（1 = 周边公共车位完全不足）；由停车层写入 */
  parkingStress?: number;
}

export interface DevApplication {
  tileX: number;
  tileY: number;
  zone: ZoneType;
  building: BuildingType;
  score: number;
  status: 'queued' | 'approved' | 'rejected' | 'built';
  rejectReason?: string;
}

export interface ResidentSatisfaction {
  tileKey: string;
  population: number;
  commuteMin: number;
  serviceScore: number;
  envScore: number;
  housingScore: number;
  /** 0..100 */
  score: number;
}

export interface YearbookEntry {
  year: number;
  month: number;
  avgCommuteMin: number;
  airQuality: number;
  incidents: number;
  avgResponseMin: number;
  inMigration: number;
  outMigration: number;
  population: number;
  /** 可选扩展：当月峰值拥堵与满意度，供年鉴图表展示 */
  peakCongestion?: number;
  satisfaction?: number;
  powerRatio?: number;
  waterRatio?: number;
  /** 当月治安案件总数与破获数（旧存档年鉴无此字段） */
  crimes?: number;
  crimesResolved?: number;
  /** 当月事故（按严重度加权）与已送医处置数（旧存档年鉴无此字段） */
  accidents?: number;
  accidentsHandled?: number;
  /** 救护车从出车到现场处置完毕的平均游戏秒数，无样本或旧存档时缺省 */
  avgAmbulanceSeconds?: number;
}

export interface RealismFeatureSwitches {
  /** L1 交通（OD/模式分担/BPR 拥堵反馈） */
  traffic: boolean;
  /** L2 沿路等时圈与容量 */
  services: boolean;
  /** L2 环境（噪声/风场扩散） */
  environment: boolean;
  /** L3 可达性/地价 */
  landValue: boolean;
  /** L3 开发申请队列（替代随机增长） */
  development: boolean;
  /** L3 空间化满意度 */
  satisfaction: boolean;
  /** L2 水电总量供需与轮流限电 */
  utilities: boolean;
  /** 天气对速度/需求的影响 */
  weather: boolean;
}

export interface RealismSettings {
  intensity: RealismIntensity;
  features: RealismFeatureSwitches;
}

export interface RealismMetrics {
  avgCommuteMin: number;
  peakCongestion: number;
  avgAccessibility: number;
  avgNoise: number;
  powerRatio: number;
  waterRatio: number;
  lastTripCount: number;
  /** 当月统计（用于年鉴） */
  monthIncidents: number;
  monthResponseMinutes: number;
  monthResponseCount: number;
  /** 当月治安案件：总数 / 破获 / 嫌疑人逃脱 / 破案总耗时（游戏秒） */
  monthCrimes: number;
  monthCrimesResolved: number;
  monthCrimesEscaped: number;
  monthCrimeResponseSec: number;
  /** 治安压力 0~100：未破案件推高，破案与每日自然回落 */
  crimePressure: number;
  /** 当月事故（按严重度加权）与已送医处置数 */
  monthAccidents: number;
  monthAccidentsHandled: number;
  /** 救护车处置总耗时与实际计时次数，不按伤情加权 */
  monthAmbulanceSeconds: number;
  monthAmbulanceCount: number;
  /** 事故压力 0~100：无人送医的事故推高，每日自然回落 */
  accidentPressure: number;
  lastMonthPopulation: number;
  monthInMigration: number;
  monthOutMigration: number;
  /** 停车满足率 0..1 */
  parkingSatisfactionRate: number;
  /** 公共停车需求（车位当量） */
  parkingDemand: number;
  /** 正常运营的小汽车车位总数 */
  parkingCapacity: number;
  /** 当前停放车辆数（车位当量） */
  parkingOccupied: number;
  /** 未满足的停车需求（车位当量，违停/巡游） */
  parkingOverflow: number;
  /** 全城平均寻位时间（分钟） */
  parkingSearchMinutes: number;
  /** 公共交通日均客流估算（人次/日，按制式；由到达客流指数平滑得到） */
  transitDailyRidership: Record<TransitKind, number>;
}

// ---------------------------------------------------------------------------
// 停车场（写实停车系统）
// ---------------------------------------------------------------------------

export type ParkingKindId =
  | 'surface'
  | 'eco'
  | 'garage'
  | 'underground'
  | 'ev'
  | 'parkAndRide'
  | 'bike'
  | 'tower';

/** 单个停车场的运行状态（由 L1 停车层每 tick 更新，随存档持久化） */
export interface ParkingLotState {
  /** 独立停车场按实体编号标识，固定停车场按格坐标标识。 */
  key: string;
  /** 独立停车场的 x/y 为地块中心，yaw 为朝向弧度。固定停车场用左上格。 */
  yaw?: number;
  x: number;
  y: number;
  type: BuildingType;
  kind: ParkingKindId;
  /** 占地边长（格） */
  size: number;
  /** 车位总数（自行车停放点为自行车数） */
  capacity: number;
  /** 当前占用（车位，保留 1 位小数） */
  occupied: number;
  /** 本 tick 需求（车位当量，按比例分配后的目标占用） */
  demand: number;
  /** 利用率 0..1 */
  utilization: number;
  /** 车道口是否接入可通行的道路，自行车棚允许慢行道 */
  connected: boolean;
  /** 是否正常运营（建成、未废弃、接路，且通电/充电/升降机要求满足） */
  operational: boolean;
  /** 累计周转（辆次） */
  turnover: number;
  /** 本 tick 满位溢出（车位当量） */
  overflow: number;
}

/** 全城停车状态与汇总指标 */
export interface ParkingState {
  lots: ParkingLotState[];
  /** 正常运营的小汽车车位总数 */
  totalCapacity: number;
  /** 当前停放车辆数（车位当量） */
  totalOccupied: number;
  /** 公共停车需求（车位当量；不含住宅/单位自有车位） */
  totalDemand: number;
  /** 被停车场满足的需求（车位当量） */
  served: number;
  /** 未满足的停车需求（车位当量）= 违停/巡游寻位 */
  overflow: number;
  /** 停车满足率 0..1（= served / totalDemand；无需求时为 1） */
  satisfactionRate: number;
  /** 全城平均寻位时间（分钟） */
  avgSearchMinutes: number;
  /** 换乘停车场（P+R）本 tick 服务的换乘停车需求（人次） */
  parkAndRideTrips: number;
  /** 自行车停放点总容量（辆） */
  bikeCapacity: number;
  /** 最近一次更新的 tick */
  updatedTick: number;
}

/** 本地标注埋点计数器（不上传，仅本地观察） */
export interface RealismTelemetry {
  trip_generated: number;
  road_congestion_peak: number;
  dev_approved: number;
  dev_rejected: number;
  service_overload: number;
  incident_response_time: number;
  power_shortage: number;
  satisfaction_snapshot: number;
  congestion_overflow: number;
}
