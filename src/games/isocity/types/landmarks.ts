/**
 * IsoCity 摩天大楼、城市地标与特色建筑目录
 *
 * 单一数据源：建筑类型字面量、造价、人口/岗位、地价、精灵图集坐标、
 * 缩放与地价光环全部在此声明。types/game、types/buildings、renderConfig、
 * GameContext、Sidebar、MobileToolbar、CommandMenu、simulation 从这里展开。
 *
 * 坐标 row/col 均为 0 起始，图集规格 5 列 × 6 行。
 */

import { msg } from 'gt-next';
import { pitches, parcels, depthOf } from './sports';
import { CITY_BUILDINGS } from './cityBuildings';
import { EDUCATION_DEFINITIONS } from './education';
import { PARKING_DEFINITIONS } from './parking';
import { TRANSIT_DEFINITIONS } from './transit';

export type LandmarkGroup = 'skyscraper' | 'landmark' | 'residential' | 'commercial' | 'industrial'
  | 'agriculture' | 'parks' | 'sports' | 'waterfront' | 'community' | 'research' | 'education' | 'parking' | 'transit';
export type LandmarkSheetId = 'water1' | 'new1' | 'dense' | 'modern' | 'farm' | 'shops' | 'parks' | 'rides' | 'parking' | 'transit' | 'education';
export const AGRICULTURE_KEYWORDS = ['farm', '农场', '农业', '牧场', '农田'];

export interface LandmarkSheetConfig {
  id: LandmarkSheetId;
  /** 精灵图路径（加载器会自动优先尝试同名 .webp） */
  src: string;
  cols: number;
  rows: number;
  /** 非等高图集的行分界线，按原图高度 2048px 标定，含起止边界。 */
  rowEdges?: readonly number[];
}

export const LANDMARK_SHEETS: Record<LandmarkSheetId, LandmarkSheetConfig> = {
  water1: { id: 'water1', src: '/assets/sprites_red_water1.png', cols: 5, rows: 6 },
  new1: { id: 'new1', src: '/assets/sprites_red_water_new_1.png', cols: 5, rows: 6 },
  dense: { id: 'dense', src: '/assets/sprites_red_water_new_dense.png', cols: 5, rows: 6,
    rowEdges: [0, 374, 717, 1057, 1387, 1717, 2048] },
  modern: { id: 'modern', src: '/assets/sprites_red_water_new_modern.png', cols: 5, rows: 6,
    rowEdges: [0, 391, 719, 1074, 1392, 1709, 2048] },
  farm: { id: 'farm', src: '/assets/sprites_red_water_new_farm.png', cols: 5, rows: 6,
    rowEdges: [0, 360, 710, 1072, 1394, 1712, 2048] },
  shops: { id: 'shops', src: '/assets/sprites_red_water_new_shops.png', cols: 5, rows: 6,
    rowEdges: [0, 360, 687, 1024, 1366, 1709, 2048] },
  parks: { id: 'parks', src: '/assets/sprites_red_water_new_parks.png', cols: 5, rows: 6,
    rowEdges: [0, 365, 725, 1060, 1392, 1710, 2048] },
  rides: { id: 'rides', src: '/assets/city/rides_large.png', cols: 5, rows: 6 },
  // 停车场专用图集（scripts/generate-parking-sprites.mjs 生成）
  parking: { id: 'parking', src: '/assets/sprites_parking.png', cols: 5, rows: 6 },
  // 公共交通设施图集（scripts/generate-transit-sprites.mjs 生成）：公交站牌等
  transit: { id: 'transit', src: '/assets/sprites_transit.png', cols: 5, rows: 6 },
  // 教育建筑图集（scripts/build-education-sheet.mjs 拼合）：幼儿园/中小学/职校/图书馆等，4 列 × 2 行
  education: { id: 'education', src: '/assets/sprites_education.png', cols: 4, rows: 2 },
};

export interface LandmarkDefinition {
  /** 建筑/工具类型标识（同时作为存档与蓝图中的 BuildingType 字符串） */
  type: string;
  /** 中文显示名 */
  name: string;
  cost: number;
  description: string;
  /** 摩天楼和地标共用一个菜单，其他建筑按用途归类。 */
  group: LandmarkGroup;
  sheet: LandmarkSheetId;
  /** 精灵单元格行（0 起始） */
  row: number;
  /** 精灵单元格列（0 起始） */
  col: number;
  /** 占地边长（1 = 1x1，2 = 2x2，3 = 3x3） */
  size: number;
  maxPop: number;
  maxJobs: number;
  pollution: number;
  landValue: number;
  /** 地价光环半径（格）与额外加成；不填则无光环 */
  auraRadius?: number;
  auraBonus?: number;
  /**
   * 文化场馆（剧院/影城/科技馆/水族馆/动物园/会堂等）：
   * 行人可走到门口进入参观，且会被公交站覆盖名单收录。
   * 体育场馆/运动公园不在此列，它们走运动/休闲目的地系统。
   */
  culturalVenue?: boolean;
  /**
   * 其他可进入的城市服务/交通/商业地标（百货、车站、港口、环卫枢纽等）：
   * 与 culturalVenue 一样进入行人可进入名单与公交站覆盖名单，
   * 但语义上不属于文化场馆，故单独标记。
   */
  visitorVenue?: boolean;
  /** 精灵缩放乘数（在多格基础倍率与全局 0.8 之上再乘） */
  scale?: number;
  /** 垂直偏移（单位：瓦片高度，正值向下）；通常留空走像素自动锚点校准 */
  verticalOffset?: number;
  horizontalOffset?: number;
}

/**
 * 原有地标在分享码中的顺序固定。新增建筑见 cityBuildings.ts。
 * 2x2 素材初始 scale 取 1.25（基础倍率 2 × 1.25 × 全局 0.8 ≈ 2.0，
 * 与 apartment_high 实际倍率接近）；3x3 球场取 0.7（对齐 stadium）。
 * 上线前以浏览器实际锚点校准为准。
 */
export const BASE_LANDMARK_DEFINITIONS = [
  // ===================== 摩天大楼（10 栋） =====================
  {
    type: 'sky_residence_tower',
    name: msg('玻璃天际公寓'),
    cost: 9000,
    description: msg('2x2 玻璃幕墙摩天公寓，可容纳大量人口'),
    group: 'skyscraper',
    sheet: 'water1',
    row: 0,
    col: 4,
    size: 2,
    maxPop: 400,
    maxJobs: 0,
    pollution: 3,
    landValue: 70,
    scale: 1.25,
  },
  {
    type: 'sky_office_tower',
    name: msg('云端中心写字楼'),
    cost: 8000,
    description: msg('2x2 高层甲级写字楼，提供大量商业岗位'),
    group: 'skyscraper',
    sheet: 'water1',
    row: 1,
    col: 3,
    size: 2,
    maxPop: 0,
    maxJobs: 320,
    pollution: 3,
    landValue: 70,
    scale: 1.25,
  },
  {
    type: 'vertical_garden_tower',
    name: msg('垂直花园公寓塔'),
    cost: 8500,
    description: msg('2x2 退台绿化高层公寓，建筑本身净化空气并提升周边地价'),
    group: 'skyscraper',
    sheet: 'new1',
    row: 0,
    col: 0,
    size: 2,
    maxPop: 360,
    maxJobs: 0,
    pollution: 1,
    landValue: 75,
    auraRadius: 4,
    auraBonus: 6,
    scale: 1.25,
  },
  {
    type: 'finance_tower',
    name: msg('金融中心大厦'),
    cost: 8500,
    description: msg('2x2 现代玻璃金融大厦，城市 CBD 的核心岗位来源'),
    group: 'skyscraper',
    sheet: 'new1',
    row: 0,
    col: 1,
    size: 2,
    maxPop: 0,
    maxJobs: 300,
    pollution: 3,
    landValue: 72,
    scale: 1.25,
  },
  {
    type: 'art_deco_tower',
    name: msg('装饰艺术摩天楼'),
    cost: 12000,
    description: msg('2x2 经典装饰艺术风格地标塔楼，天际线的视觉焦点'),
    group: 'skyscraper',
    sheet: 'dense',
    row: 1,
    col: 3,
    size: 2,
    maxPop: 0,
    maxJobs: 280,
    pollution: 2,
    landValue: 85,
    auraRadius: 5,
    auraBonus: 8,
    scale: 1.2,
  },
  {
    type: 'eco_ring_tower',
    name: msg('环形生态摩天楼'),
    cost: 11000,
    description: msg('2x2 环形空中花园生态塔楼，低密度污染的未来住宅'),
    group: 'skyscraper',
    sheet: 'dense',
    row: 1,
    col: 4,
    size: 2,
    maxPop: 380,
    maxJobs: 0,
    pollution: -2,
    landValue: 82,
    auraRadius: 4,
    auraBonus: 6,
    scale: 1.2,
  },
  {
    type: 'twisted_tower',
    name: msg('流线扭曲高塔'),
    cost: 13000,
    description: msg('2x2 流线型超高层扭曲塔，顶级企业总部地标'),
    group: 'skyscraper',
    sheet: 'modern',
    row: 2,
    col: 1,
    size: 2,
    maxPop: 0,
    maxJobs: 350,
    pollution: 2,
    landValue: 88,
    auraRadius: 5,
    auraBonus: 8,
    scale: 1.2,
  },
  {
    type: 'sky_garden_towers',
    name: msg('空中花园双塔'),
    cost: 12500,
    description: msg('2x2 U 型空中花园双塔综合体，携带大量住宅人口'),
    group: 'skyscraper',
    sheet: 'dense',
    row: 0,
    col: 0,
    size: 2,
    maxPop: 420,
    maxJobs: 0,
    pollution: 2,
    landValue: 84,
    scale: 1.2,
  },
  {
    type: 'vertical_forest_tower',
    name: msg('垂直森林塔'),
    cost: 10500,
    description: msg('2x2 外立面全覆盖绿植的垂直森林住宅，净化周边空气'),
    group: 'skyscraper',
    sheet: 'dense',
    row: 0,
    col: 1,
    size: 2,
    maxPop: 340,
    maxJobs: 0,
    pollution: -3,
    landValue: 80,
    auraRadius: 4,
    auraBonus: 6,
    scale: 1.2,
  },
  {
    type: 'grand_hotel_tower',
    name: msg('帝都酒店大厦'),
    cost: 9500,
    description: msg('2x2 高层酒店，提供大量服务业岗位与游客吸引力'),
    group: 'skyscraper',
    sheet: 'dense',
    row: 3,
    col: 4,
    size: 2,
    maxPop: 0,
    maxJobs: 240,
    pollution: 2,
    landValue: 72,
    scale: 1.2,
  },

  // ===================== 城市地标（8 栋） =====================
  {
    type: 'science_dome',
    name: msg('穹顶科技馆'),
    culturalVenue: true,
    cost: 12000,
    description: msg('2x2 穹顶科技展馆，显著提升周边地价与城市形象'),
    group: 'landmark',
    sheet: 'water1',
    row: 2,
    col: 4,
    size: 2,
    maxPop: 0,
    maxJobs: 120,
    pollution: 0,
    landValue: 85,
    auraRadius: 6,
    auraBonus: 12,
    scale: 1.25,
  },
  {
    type: 'clock_tower_hall',
    name: msg('钟楼会堂'),
    culturalVenue: true,
    cost: 9000,
    description: msg('2x2 带钟楼的经典市政会堂，提升周边地价'),
    group: 'landmark',
    sheet: 'water1',
    row: 3,
    col: 0,
    size: 2,
    maxPop: 0,
    maxJobs: 80,
    pollution: 0,
    landValue: 70,
    auraRadius: 5,
    auraBonus: 8,
    scale: 1.25,
  },
  {
    type: 'grand_theater',
    name: msg('城市大剧院'),
    culturalVenue: true,
    cost: 11000,
    description: msg('2x2 古典穹顶剧院，城市文化地标，拉动周边商业地价'),
    group: 'landmark',
    sheet: 'water1',
    row: 4,
    col: 0,
    size: 2,
    maxPop: 0,
    maxJobs: 100,
    pollution: 0,
    landValue: 80,
    auraRadius: 5,
    auraBonus: 10,
    scale: 1.25,
  },
  {
    type: 'aquarium_house',
    name: msg('海洋水族馆'),
    culturalVenue: true,
    cost: 12000,
    description: msg('2x2 巨型幕墙水族馆，热门文旅地标'),
    group: 'landmark',
    sheet: 'water1',
    row: 4,
    col: 3,
    size: 2,
    maxPop: 0,
    maxJobs: 90,
    pollution: 0,
    landValue: 82,
    auraRadius: 5,
    auraBonus: 10,
    scale: 1.25,
  },
  {
    type: 'city_zoo',
    name: msg('城市动物园'),
    culturalVenue: true,
    cost: 10000,
    description: msg('4 公顷城市动物园与亲子绿地，轻微净化环境'),
    group: 'landmark',
    sheet: 'water1',
    row: 4,
    col: 2,
    size: parcels.city_zoo,
    maxPop: 0,
    maxJobs: 70,
    pollution: -2,
    landValue: 70,
    auraRadius: 4,
    auraBonus: 8,
    scale: 1.25,
  },
  {
    type: 'star_cinema',
    name: msg('星光影城'),
    culturalVenue: true,
    cost: 7000,
    description: msg('2x2 现代电影院与娱乐综合体'),
    group: 'landmark',
    sheet: 'water1',
    row: 4,
    col: 1,
    size: 2,
    maxPop: 0,
    maxJobs: 80,
    pollution: 1,
    landValue: 60,
    scale: 1.25,
  },
  {
    type: 'modern_football_stadium',
    name: msg('现代足球场'),
    cost: 14000,
    description: msg('105 × 68 米专业足球场，承办赛事，强力提振周边地价'),
    group: 'landmark',
    sheet: 'new1',
    row: 2,
    col: 3,
    size: pitches.modern_football_stadium,
    maxPop: 0,
    maxJobs: 120,
    pollution: 3,
    landValue: 75,
    auraRadius: 6,
    auraBonus: 10,
    scale: 0.72,
  },
  {
    type: 'central_sports_park',
    name: msg('中央运动公园'),
    cost: 5000,
    description: msg('3x3 含湖泊、36 米五人制足球场与健身步道的中央公园，净化空气'),
    group: 'landmark',
    sheet: 'new1',
    row: 1,
    col: 1,
    size: 3,
    maxPop: 0,
    maxJobs: 20,
    pollution: -5,
    landValue: 55,
    auraRadius: 4,
    auraBonus: 8,
    scale: 1.25,
  },

  // ===================== 第二批：城市服务与交通地标（6 栋，均来自 water1 底段） =====================
  {
    type: 'city_courthouse',
    name: msg('城市法院'),
    culturalVenue: true,
    cost: 8500,
    description: msg('2x2 古典柱廊法院，城市法治地标，提供公共岗位并提升周边地价'),
    group: 'landmark',
    sheet: 'water1',
    row: 3,
    col: 1,
    size: 2,
    maxPop: 0,
    maxJobs: 90,
    pollution: 0,
    landValue: 72,
    auraRadius: 5,
    auraBonus: 8,
    scale: 1.25,
  },
  {
    type: 'grand_department_store',
    name: msg('老牌百货公司'),
    visitorVenue: true,
    cost: 7500,
    description: msg('2x2 城市旗舰百货，密集商业岗位与消费人流'),
    group: 'landmark',
    sheet: 'water1',
    row: 1,
    col: 1,
    size: 2,
    maxPop: 0,
    maxJobs: 160,
    pollution: 1,
    landValue: 68,
    auraRadius: 4,
    auraBonus: 6,
    scale: 1.25,
  },
  {
    type: 'container_port',
    name: msg('集装箱港口'),
    visitorVenue: true,
    cost: 12000,
    description: msg('200 米岸线集装箱货运码头，须紧邻水域；远洋集装箱船会靠泊卸货，带来更高贸易收入'),
    group: 'transit',
    sheet: 'water1',
    row: 5,
    col: 0,
    size: parcels.container_port,
    maxPop: 0,
    maxJobs: 180,
    pollution: 6,
    landValue: 40,
    scale: 1.25,
  },
  {
    type: 'grand_rail_terminal',
    name: msg('中央火车总站'),
    visitorVenue: true,
    cost: 11000,
    description: msg('240 米站台高铁站房，高铁动车组在此始发终到；需用「高铁轨道」连接另一座高铁站后开行动车组交路（跨水自动架设高铁高架桥）；紧邻公交总站可组成换乘枢纽'),
    group: 'transit',
    sheet: 'water1',
    row: 5,
    col: 1,
    size: parcels.grand_rail_terminal,
    maxPop: 0,
    maxJobs: 150,
    pollution: 2,
    landValue: 70,
    auraRadius: 5,
    auraBonus: 7,
    scale: 1.25,
  },
  {
    type: 'bus_terminal',
    name: msg('公交总站'),
    visitorVenue: true,
    cost: 5000,
    description: msg('2x2 公交总站（车场），须临机动车道；与 2 个以上接路「公交站」连通后自动开通公交环线并配车运行；紧邻轨道站可组成换乘枢纽'),
    group: 'transit',
    sheet: 'water1',
    row: 5,
    col: 2,
    size: 2,
    maxPop: 0,
    maxJobs: 70,
    pollution: 1,
    landValue: 55,
    auraRadius: 4,
    auraBonus: 5,
    scale: 1.25,
  },
  {
    type: 'waste_transfer_station',
    name: msg('垃圾分拣转运中心'),
    visitorVenue: true,
    cost: 3500,
    description: msg('2x2 垃圾分拣与转运枢纽，提供环卫岗位（有少量污染）'),
    group: 'landmark',
    sheet: 'water1',
    row: 5,
    col: 3,
    size: 2,
    maxPop: 0,
    maxJobs: 60,
    pollution: 4,
    landValue: 20,
    scale: 1.25,
  },
] as const satisfies readonly LandmarkDefinition[];

export const LANDMARK_DEFINITIONS = [
  ...BASE_LANDMARK_DEFINITIONS,
  ...CITY_BUILDINGS,
  ...PARKING_DEFINITIONS,
  ...TRANSIT_DEFINITIONS,
  ...EDUCATION_DEFINITIONS,
] as const;

export type LandmarkBuildingType = (typeof LANDMARK_DEFINITIONS)[number]['type'];

/** 带完整类型标注的定义列表，便于其他模块访问可选字段 */
export const LANDMARK_DEFINITION_LIST: readonly LandmarkDefinition[] = LANDMARK_DEFINITIONS;

export const LANDMARK_BY_TYPE: Record<LandmarkBuildingType, LandmarkDefinition> = Object.fromEntries(
  LANDMARK_DEFINITION_LIST.map((definition) => [definition.type, definition])
) as Record<LandmarkBuildingType, LandmarkDefinition>;

/** 侧边栏/命令菜单使用的有序工具列表（摩天楼在前） */
export const LANDMARK_TOOL_TYPES: LandmarkBuildingType[] = LANDMARK_DEFINITION_LIST.map(
  (definition) => definition.type as LandmarkBuildingType
);

export function getLandmarkCategory(type: LandmarkBuildingType) {
  const { group } = LANDMARK_BY_TYPE[type];
  return group === 'landmark' || group === 'skyscraper' ? 'landmarks' : group;
}

export function getLandmarkToolsByCategory(category: ReturnType<typeof getLandmarkCategory>) {
  return LANDMARK_TOOL_TYPES.filter(type => getLandmarkCategory(type) === category);
}

// 居住与就业按建筑用途判定。农家小院和住宅塔也能生成通勤行人。
export const LANDMARK_HOMES = LANDMARK_TOOL_TYPES.filter(type => LANDMARK_BY_TYPE[type].maxPop > 0);
export const LANDMARK_WORKPLACES = LANDMARK_TOOL_TYPES.filter(type => {
  const { group, maxJobs } = LANDMARK_BY_TYPE[type];
  return maxJobs > 0 && (group === 'industrial' || group === 'agriculture' || group === 'research');
});
export const LANDMARK_RECREATION = [
  ...getLandmarkToolsByCategory('parks'), ...getLandmarkToolsByCategory('sports'),
  'dune_beach', 'weathered_pier',
  // 公共图书馆：社会教育/文化休闲目的地（行人可进入阅读）
  'public_library',
] as const;

/** 供 toolBuildingMap 展开：工具类型与放置的建筑类型一致 */
export const LANDMARK_TOOL_BUILDING_MAP: Record<LandmarkBuildingType, LandmarkBuildingType> = Object.fromEntries(
  LANDMARK_DEFINITION_LIST.map((definition) => [definition.type, definition.type as LandmarkBuildingType])
) as Record<LandmarkBuildingType, LandmarkBuildingType>;

/** 供 simulation BUILDING_SIZES 展开 */
export const LANDMARK_BUILDING_SIZES: Record<LandmarkBuildingType, { width: number; height: number }> = Object.fromEntries(
  LANDMARK_DEFINITION_LIST.map((definition) => [
    definition.type,
    { width: definition.size, height: depthOf(definition.type, definition.size) },
  ])
) as Record<LandmarkBuildingType, { width: number; height: number }>;

/** 供 simulation LAND_VALUE_AURA 展开 */
export const LANDMARK_AURA_TABLE: Partial<Record<LandmarkBuildingType, { radius: number; bonus: number }>> = Object.fromEntries(
  LANDMARK_DEFINITION_LIST
    .filter((definition) => definition.auraRadius !== undefined)
    .map((definition) => [
      definition.type,
      { radius: definition.auraRadius as number, bonus: definition.auraBonus ?? 0 },
    ])
) as Partial<Record<LandmarkBuildingType, { radius: number; bonus: number }>>;

export function isLandmarkBuildingType(type: string): type is LandmarkBuildingType {
  return type in LANDMARK_BY_TYPE;
}

/**
 * 文化场馆类地标（剧院/影城/科技馆/水族馆/动物园/钟楼会堂）。
 * 供行人系统（可进入参观）与公交覆盖名单展开使用。
 */
export const LANDMARK_CULTURAL_TYPES: LandmarkBuildingType[] = LANDMARK_DEFINITION_LIST
  .filter((definition) => definition.culturalVenue === true)
  .map((definition) => definition.type as LandmarkBuildingType);

/**
 * 所有允许行人进入、并纳入公交站覆盖的地标：
 * 文化场馆（culturalVenue）+ 交通/商业/市政访客场所（visitorVenue）。
 * 供 gridFinders 的 BUS_STOP_TYPES / ENTERABLE_BUILDING_TYPES 与
 * pedestrianSystem 的 ENTERABLE_BUILDINGS 统一展开。
 */
export const LANDMARK_VISITOR_TYPES: LandmarkBuildingType[] = LANDMARK_DEFINITION_LIST
  .filter((definition) => definition.culturalVenue === true || definition.visitorVenue === true)
  .map((definition) => definition.type as LandmarkBuildingType);
