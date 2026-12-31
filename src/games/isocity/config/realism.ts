/**
 * 写实化调参面（ISOCITY_REALISM_PLAN.md §4）
 *
 * 规则代码只读这里的配置；「轻松 / 写实 / 硬核」只是预设覆盖表，不改写规则文本。
 * 注意：所有未标注「给定」的系数均为 设计建议·待调参，不是实测数据。
 */

import type {
  RealismFeatureSwitches,
  RealismIntensity,
  RealismSettings,
  Season,
  ServiceNodeType,
  TransitKind,
  TripMode,
  Weather,
} from '../types/realism';

export const TICK_MINUTES = 15;
export const TICKS_PER_DAY = 96; // 24 * 60 / 15
export const TICKS_PER_MONTH = 2880; // 96 * 30
export const TICKS_PER_YEAR = 34560; // 2880 * 12
export const START_YEAR = 2026;
export const GAME_VERSION = 1;

export interface ModeChoiceParams {
  /** 各方式时间价值系数 β */
  beta: Record<TripMode, number>;
  /** 各方式常数效用 α（含自驾停车成本折算） */
  alpha: Record<TripMode, number>;
  /** 步行 / 自行车最大直达距离（格） */
  maxWalkTiles: number;
  maxBikeTiles: number;
  /** 广义成本中的每格时间（分钟/格，含感知拥堵/换乘折算） */
  speed: Record<TripMode, number>;
  /** 公交/轨道等待与换乘惩罚（分钟） */
  transitWaitMinutes: number;
  transitTransferMinutes: number;
  /** 候车设施覆盖半径（格） */
  transitAccessTiles: number;
  /**
   * 分制式公交/轨道参数：公交、地铁、普速铁路、高铁的速度（分钟/格）、候车时间、
   * 换乘/进出站附加时间与覆盖半径各不相同——短途公交更灵活，长途高铁更快。
   */
  transitModes: Record<TransitKind, TransitModeParams>;
  /** 自驾停车附加时间（分钟） */
  carParkingMinutes: number;
}

/** 单种公共交通制式的广义成本参数 */
export interface TransitModeParams {
  /** 每格行驶时间（分钟/格） */
  speed: number;
  /** 平均候车时间（分钟） */
  waitMinutes: number;
  /** 换乘/进出站附加时间（分钟） */
  transferMinutes: number;
  /** 站点覆盖半径（格） */
  accessTiles: number;
}

export interface ParkingConfig {
  /** 停车场服务半径（格，曼哈顿距离；越大覆盖越广、衰减越长） */
  catchmentRadius: number;
  /** 每 tick 占用率向目标值收敛的最大比例（÷ 车位容量） */
  occupancyLerp: number;
  /** 岗位停车需求：每个岗位折算的车位当量 */
  jobCarShare: number;
  /** 商业访客停车需求：每个商业岗位折算的车位当量 */
  shopVisitorCarShare: number;
  /** 居民夜间停车需求：每人折算的车位当量（扣自有车位前） */
  residentCarShare: number;
  /** 车位完全不足时的额外寻位时间（分钟） */
  searchStressMinutes: number;
  /** 换乘停车场（P+R）对出发点的覆盖半径（格） */
  parkAndRideRadius: number;
  /** 自行车停放点对目的地的覆盖半径（格） */
  bikeParkRadius: number;
  /** 目的地有自行车停放点时骑行节省的广义时间（分钟） */
  bikeTimeSavingMinutes: number;
  /** 换乘停车场停车 + 换乘的附加时间（分钟） */
  parkAndRideMinutes: number;
  /** 停车满足率不足时对居民满意度的最大扣分（0..100 分制） */
  satisfactionPenalty: number;
}

export interface RealismConfig {
  // ---------- §1/§4 核心可调项 ----------
  bprAlpha: number;
  bprBeta: number;
  roadLoadCapMultiplier: number;
  minSpeedRatio: number;
  gravityGamma: number;
  gravityDelta: number;
  /** 可达性衰减时间常数（分钟） */
  accessibilityTau: number;
  landValueBase: number;
  landValueMin: number;
  landValueMax: number;
  devApprovalsPerDay: number;
  fireGoldenMinutes: number;
  fireDecayMinutes: number;
  serviceCapacityByType: Record<ServiceNodeType, number>;
  /** 各服务类型的最大响应/覆盖 ETA（分钟） */
  serviceMaxEtaByType: Record<ServiceNodeType, number>;
  speedIntervalMs: Record<1 | 2 | 3, number>;

  // ---------- 交通 ----------
  /** 每 tick 聚合人次 = 人口 / 该除数（至少 1） */
  tripAggregationDivisor: number;
  maxActiveTrips: number;
  maxNewTripsPerTick: number;
  /** 车辆平均载客（人/车），用于折算等效车流 */
  carOccupancy: number;
  modeChoice: ModeChoiceParams;
  /** 每格平均通勤时间（分钟）估算：用于引力模型 C(i,j) */
  minutesPerTileCar: number;

  // ---------- 停车 ----------
  parking: ParkingConfig;

  // ---------- 环境 ----------
  /** 每小时风场扩散带走比例 */
  windDriftRate: number;
  /** 每小时噪声平滑/扩散系数 */
  noiseDiffusion: number;
  /** 工业/交通噪声源强度表 */
  buildingNoise: Record<string, number>;

  // ---------- 地价/开发 ----------
  landValueA: number;
  landValueB: number;
  landValueC: number;
  landValueD: number;
  /** 各类用地的开发成本（建造 + 运营，抽象单位） */
  devCostByZone: { residential: number; commercial: number; industrial: number };
  /** 开发评分最低可接受门槛 */
  devMinScore: number;
  devQueueLimit: number;
  /** 每日地价向目标值收敛比例 */
  landValueLerp: number;

  // ---------- 满意度 ----------
  satisfactionWeights: {
    commute: number;
    service: number;
    environment: number;
    housing: number;
    noise: number;
  };
  /** 等时圈缓存有效期（tick，覆盖 4 tick 的整点刷新） */
  serviceCacheTicks: number;

  // ---------- 水电供需 ----------
  powerSupply: Record<string, number>;
  waterSupply: Record<string, number>;
  powerDemandPerPop: number;
  powerDemandPerJob: number;
  waterDemandPerPop: number;
  waterDemandPerJob: number;
  /** 限电轮换粒度的 hash 槽周期（tick） */
  rationSlotTicks: number;
  heatwavePowerFactor: number;

  // ---------- 天气/作息 ----------
  weatherSpeedFactor: Record<Weather, number>;
  weatherTripFactor: Record<Weather, number>;
  weatherIntensity: Record<Weather, number>;
  /** weatherFeature=false 时全部回落到的系数 */
  intensity: RealismIntensity;
  features: RealismFeatureSwitches;
}

export const DEFAULT_REALISM_FEATURES: RealismFeatureSwitches = {
  traffic: true,
  services: true,
  environment: true,
  landValue: true,
  development: true,
  satisfaction: true,
  utilities: true,
  weather: true,
};

export const DEFAULT_REALISM_SETTINGS: RealismSettings = {
  intensity: 'realistic',
  features: { ...DEFAULT_REALISM_FEATURES },
};

const BASE_CONFIG: RealismConfig = {
  bprAlpha: 0.15,
  bprBeta: 4,
  roadLoadCapMultiplier: 2.5,
  minSpeedRatio: 0.15,
  gravityGamma: 1.0,
  gravityDelta: 2.0,
  accessibilityTau: 20,
  landValueBase: 30,
  landValueMin: 10,
  landValueMax: 100,
  devApprovalsPerDay: 12,
  fireGoldenMinutes: 8,
  fireDecayMinutes: 20,
  serviceCapacityByType: {
    police: 12000,
    fire: 8000,
    health: 10000,
    education: 6000,
    power: 0,
    water: 0,
  },
  serviceMaxEtaByType: {
    police: 15,
    fire: 12,
    health: 20,
    education: 20,
    power: 0,
    water: 0,
  },
  // 每个游戏日仍为 96 tick，三个档位分别用时 192、96、48 秒。
  speedIntervalMs: { 1: 2000, 2: 1000, 3: 500 },

  tripAggregationDivisor: 110,
  // 出行链闭环（去程+返程）后活跃行程约为原来的 2 倍，上限相应放宽
  maxActiveTrips: 420,
  maxNewTripsPerTick: 32,
  carOccupancy: 1.3,
  modeChoice: {
    beta: { walk: 1.0, bike: 1.0, transit: 1.0, car: 1.0 },
    alpha: { walk: 0.3, bike: 0.5, transit: 1.0, car: 0.0 },
    maxWalkTiles: 4,
    maxBikeTiles: 12,
    speed: { walk: 6.0, bike: 2.4, transit: 0.9, car: 1.8 },
    transitWaitMinutes: 8,
    transitTransferMinutes: 4,
    transitAccessTiles: 5,
    transitModes: {
      bus: { speed: 1.45, waitMinutes: 7, transferMinutes: 2, accessTiles: 3 },
      metro: { speed: 0.9, waitMinutes: 6, transferMinutes: 3, accessTiles: 5 },
      rail: { speed: 1.05, waitMinutes: 11, transferMinutes: 4, accessTiles: 5 },
      high_speed: { speed: 0.34, waitMinutes: 16, transferMinutes: 4, accessTiles: 7 },
    },
    carParkingMinutes: 2.5,
  },
  minutesPerTileCar: 1.5,

  parking: {
    catchmentRadius: 5,
    occupancyLerp: 0.22,
    jobCarShare: 0.3,
    shopVisitorCarShare: 0.5,
    residentCarShare: 0.26,
    searchStressMinutes: 10,
    parkAndRideRadius: 3,
    bikeParkRadius: 3,
    bikeTimeSavingMinutes: 1.5,
    parkAndRideMinutes: 3,
    satisfactionPenalty: 8,
  },

  windDriftRate: 0.025,
  noiseDiffusion: 0.45,
  buildingNoise: {
    highway: 45,
    road: 22,
    road_oneway: 20,
    avenue: 26,
    road_ramp: 28,
    dirt_road: 12,
    cobblestone_road: 6,
    pedestrian_path: 4,
    bike_lane: 4,
    community_road: 9,
    community_path: 2,
    fire_lane: 11,
    garage_ramp: 14,
    factory_small: 26,
    factory_medium: 36,
    factory_large: 50,
    warehouse: 30,
    industrial_complex: 44,
    chemical_plant: 55,
    heavy_factory: 58,
    airport: 52,
    military_airport: 46,
    construction_site: 40,
    amusement_park: 30,
    stadium: 34,
    baseball_stadium: 30,
    go_kart_track: 32,
    nuclear_plant: 28,
    power_plant: 36,
    tank_factory: 42,
    aircraft_hangar: 30,
    logistics_center: 30,
    data_center: 22,
    rail_station: 26,
  },

  landValueA: 0.4,
  landValueB: 0.2,
  landValueC: 0,
  landValueD: 0.1,
  devCostByZone: { residential: 55, commercial: 80, industrial: 65 },
  devMinScore: 0,
  devQueueLimit: 200,
  landValueLerp: 0.35,

  satisfactionWeights: {
    commute: 0.25,
    service: 0.25,
    environment: 0.2,
    housing: 0.2,
    noise: 0.1,
  },
  serviceCacheTicks: 4,

  powerSupply: {
    power_plant: 8000,
    nuclear_plant: 30000,
    green_energy_plant: 4500,
  },
  waterSupply: {
    water_tower: 8000,
    water_treatment: 18000,
    water_recycling: 7000,
    desalination_plant: 26000,
  },
  powerDemandPerPop: 0.55,
  powerDemandPerJob: 0.35,
  waterDemandPerPop: 0.45,
  waterDemandPerJob: 0.25,
  rationSlotTicks: 8,
  heatwavePowerFactor: 1.18,

  weatherSpeedFactor: {
    clear: 1,
    cloudy: 0.97,
    rain: 0.88,
    storm: 0.75,
    snow: 0.68,
    heatwave: 0.94,
  },
  weatherTripFactor: {
    clear: 1,
    cloudy: 1,
    rain: 0.9,
    storm: 0.72,
    snow: 0.78,
    heatwave: 0.88,
  },
  weatherIntensity: {
    clear: 0,
    cloudy: 0.2,
    rain: 0.55,
    storm: 0.9,
    snow: 0.65,
    heatwave: 0.8,
  },
  intensity: 'realistic',
  features: { ...DEFAULT_REALISM_FEATURES },
};

const PRESET_OVERRIDES: Record<
  RealismIntensity,
  Partial<
    Pick<
      RealismConfig,
      | 'bprAlpha'
      | 'bprBeta'
      | 'roadLoadCapMultiplier'
      | 'minSpeedRatio'
      | 'devApprovalsPerDay'
      | 'fireGoldenMinutes'
      | 'fireDecayMinutes'
      | 'serviceCapacityByType'
      | 'weatherSpeedFactor'
      | 'weatherTripFactor'
      | 'landValueLerp'
      | 'maxActiveTrips'
      | 'heatwavePowerFactor'
    >
  >
> = {
  // 轻松：放宽拥堵与容量系数，响应更快
  casual: {
    bprAlpha: 0.08,
    bprBeta: 2.5,
    roadLoadCapMultiplier: 3.5,
    minSpeedRatio: 0.25,
    devApprovalsPerDay: 20,
    fireGoldenMinutes: 10,
    fireDecayMinutes: 28,
    serviceCapacityByType: {
      police: 16000,
      fire: 11000,
      health: 14000,
      education: 8500,
      power: 0,
      water: 0,
    },
    weatherSpeedFactor: {
      clear: 1,
      cloudy: 0.98,
      rain: 0.93,
      storm: 0.85,
      snow: 0.8,
      heatwave: 0.97,
    },
    weatherTripFactor: {
      clear: 1,
      cloudy: 1,
      rain: 0.95,
      storm: 0.85,
      snow: 0.88,
      heatwave: 0.94,
    },
    landValueLerp: 0.45,
    maxActiveTrips: 300,
    heatwavePowerFactor: 1.1,
  },
  realistic: {},
  // 硬核：收紧响应时间与容量，限电影响更明显
  hardcore: {
    bprAlpha: 0.25,
    bprBeta: 4.5,
    roadLoadCapMultiplier: 2.0,
    minSpeedRatio: 0.1,
    devApprovalsPerDay: 8,
    fireGoldenMinutes: 6,
    fireDecayMinutes: 15,
    serviceCapacityByType: {
      police: 9000,
      fire: 6000,
      health: 7500,
      education: 4500,
      power: 0,
      water: 0,
    },
    weatherSpeedFactor: {
      clear: 1,
      cloudy: 0.95,
      rain: 0.82,
      storm: 0.66,
      snow: 0.58,
      heatwave: 0.9,
    },
    weatherTripFactor: {
      clear: 1,
      cloudy: 1,
      rain: 0.86,
      storm: 0.64,
      snow: 0.7,
      heatwave: 0.82,
    },
    landValueLerp: 0.28,
    maxActiveTrips: 520,
    heatwavePowerFactor: 1.25,
  },
};

/** 返回一份只读配置副本（预设合并单项开关），规则代码逐 tick 读取 */
export function resolveRealismConfig(settings?: Partial<RealismSettings> | null): RealismConfig {
  const intensity: RealismIntensity = settings?.intensity ?? 'realistic';
  const preset = PRESET_OVERRIDES[intensity] ?? {};
  const features = { ...DEFAULT_REALISM_FEATURES, ...(settings?.features ?? {}) };
  const merged: RealismConfig = {
    ...BASE_CONFIG,
    ...preset,
    serviceCapacityByType: {
      ...BASE_CONFIG.serviceCapacityByType,
      ...(preset.serviceCapacityByType ?? {}),
    },
    serviceMaxEtaByType: { ...BASE_CONFIG.serviceMaxEtaByType },
    weatherSpeedFactor: {
      ...BASE_CONFIG.weatherSpeedFactor,
      ...(preset.weatherSpeedFactor ?? {}),
    },
    weatherTripFactor: {
      ...BASE_CONFIG.weatherTripFactor,
      ...(preset.weatherTripFactor ?? {}),
    },
    modeChoice: {
      ...BASE_CONFIG.modeChoice,
      beta: { ...BASE_CONFIG.modeChoice.beta },
      alpha: { ...BASE_CONFIG.modeChoice.alpha },
      speed: { ...BASE_CONFIG.modeChoice.speed },
      transitModes: {
        bus: { ...BASE_CONFIG.modeChoice.transitModes.bus },
        metro: { ...BASE_CONFIG.modeChoice.transitModes.metro },
        rail: { ...BASE_CONFIG.modeChoice.transitModes.rail },
        high_speed: { ...BASE_CONFIG.modeChoice.transitModes.high_speed },
      },
    },
    buildingNoise: { ...BASE_CONFIG.buildingNoise },
    parking: { ...BASE_CONFIG.parking },
    devCostByZone: { ...BASE_CONFIG.devCostByZone },
    satisfactionWeights: { ...BASE_CONFIG.satisfactionWeights },
    powerSupply: { ...BASE_CONFIG.powerSupply },
    waterSupply: { ...BASE_CONFIG.waterSupply },
    // 单项开关关闭时，features 中为 false；配置仍保留数值方便调试
    features: {
      ...features,
      // 天气开关同时约束天气对交通的乘子（实际生效处读取 features.weather）
    },
    intensity,
  };
  return merged;
}

/** 季节映射：3–5 春、6–8 夏、9–11 秋、12–2 冬 */
export function seasonFromMonth(month: number): Season {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

/**
 * 每 tick 分时段出行概率 p_depart(hour, dayType)
 * 工作日 7–9 通勤高、12–13 午间中、17–19 返程高；周末 10–18 平缓。
 * 设计建议·待调参。
 */
const WEEKDAY_DEPART = [
  0.012, 0.008, 0.006, 0.005, 0.006, 0.015,
  0.06, 0.16, 0.25, 0.13, 0.07, 0.07,
  0.11, 0.09, 0.065, 0.06, 0.075, 0.15,
  0.25, 0.17, 0.10, 0.055, 0.03, 0.015,
];

const WEEKEND_DEPART = [
  0.02, 0.012, 0.008, 0.006, 0.006, 0.008,
  0.015, 0.025, 0.035, 0.06, 0.09, 0.11,
  0.12, 0.12, 0.115, 0.11, 0.10, 0.095,
  0.085, 0.075, 0.07, 0.06, 0.045, 0.03,
];

export function departureProbability(hour: number, dayType: 'weekday' | 'weekend'): number {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  return dayType === 'weekday' ? WEEKDAY_DEPART[h] : WEEKEND_DEPART[h];
}
