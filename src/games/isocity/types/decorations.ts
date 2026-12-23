/**
 * IsoCity 可放置装饰元素目录
 *
 * 所有小型景观/街道家具/特色树木/摊位都集中在这里定义，
 * 供类型联合、属性表、工具表、渲染精灵映射、侧边栏分类和搜索菜单统一读取。
 *
 * 精灵素材复用 public/assets/coaster/ 下的等距精灵图（5x6 / 6x6 网格，红底抠图）。
 */

import { msg } from 'gt-next';

export type DecorCategory = 'water' | 'street' | 'nature' | 'vendor';

export type DecorSheetId = 'fountains' | 'furniture' | 'trees' | 'food' | 'shops';

export interface DecorSheetConfig {
  id: DecorSheetId;
  /** 精灵图路径（.png，加载器会自动优先尝试同名 .webp） */
  src: string;
  cols: number;
  rows: number;
  /** 单元格四周内缩比例（用于裁掉精灵图自带的浅色网格线） */
  insetRatio?: number;
}

export const DECOR_SHEETS: Record<DecorSheetId, DecorSheetConfig> = {
  fountains: { id: 'fountains', src: '/assets/coaster/fountains.png', cols: 5, rows: 6 },
  furniture: { id: 'furniture', src: '/assets/coaster/path_furniture.png', cols: 5, rows: 6, insetRatio: 0.015 },
  trees: { id: 'trees', src: '/assets/coaster/trees.png', cols: 6, rows: 6 },
  food: { id: 'food', src: '/assets/coaster/food.png', cols: 5, rows: 6, insetRatio: 0.01 },
  shops: { id: 'shops', src: '/assets/coaster/shops.png', cols: 5, rows: 6 },
};

export interface DecorDefinition {
  /** 建筑/工具类型标识 */
  type: string;
  /** 显示名称（中文） */
  name: string;
  cost: number;
  description: string;
  category: DecorCategory;
  /** 所在精灵表 */
  sheet: DecorSheetId;
  /** 精灵表单元格（0 起始） */
  row: number;
  col: number;
  /** 占地尺寸（1 = 1x1，2 = 2x2） */
  size: 1 | 2;
  /** 提供的少量就业岗位 */
  maxJobs?: number;
  /** 污染增量（负数为净化） */
  pollution?: number;
  /** 地价加成（用于周边地价光环） */
  landValue?: number;
  /** 是否属于绿化/水景（计入环境评分并净化周边污染） */
  green?: boolean;
  /** 精灵缩放（在全局 0.8 基础上再乘） */
  scale: number;
  /** 精灵垂直偏移（单位：瓦片高度，正值向下） */
  verticalOffset: number;
  /** 精灵水平偏移（单位：瓦片宽度，正值向右；格子内画偏时用于对正） */
  horizontalOffset?: number;
  /** 裁剪单元格顶部比例（裁掉上一行溢出的碎片） */
  cropTop?: number;
  /** 裁剪单元格底部比例（裁掉下一行溢出的碎片） */
  cropBottom?: number;
}

export const DECOR_CATEGORY_ORDER: DecorCategory[] = ['water', 'street', 'nature', 'vendor'];

export const DECOR_DEFINITIONS = [
  // ===== 水景与喷泉 =====
  {
    type: 'fountain_plaza',
    name: msg('广场喷泉'),
    cost: 300,
    description: msg('小型广场喷泉，美化周边环境'),
    category: 'water',
    sheet: 'fountains',
    row: 0,
    col: 0,
    size: 1,
    pollution: -4,
    landValue: 18,
    green: true,
    scale: 1.0,
    verticalOffset: -0.19,
  },
  {
    type: 'fountain_tiered',
    name: msg('层叠喷泉'),
    cost: 500,
    description: msg('多层叠水喷泉，提升地价与环境'),
    category: 'water',
    sheet: 'fountains',
    row: 1,
    col: 0,
    size: 1,
    pollution: -5,
    landValue: 22,
    green: true,
    scale: 0.95,
    verticalOffset: -0.17,
  },
  {
    type: 'fountain_angel',
    name: msg('天使雕像喷泉'),
    cost: 700,
    description: msg('带天使雕像的景观喷泉'),
    category: 'water',
    sheet: 'fountains',
    row: 0,
    col: 2,
    size: 1,
    pollution: -4,
    landValue: 28,
    green: true,
    scale: 1.0,
    verticalOffset: 0.15,
    horizontalOffset: 0.06,
  },
  {
    type: 'fountain_dolphin',
    name: msg('海豚喷泉'),
    cost: 650,
    description: msg('海豚雕塑喷泉，活泼灵动'),
    category: 'water',
    sheet: 'fountains',
    row: 0,
    col: 3,
    size: 1,
    pollution: -4,
    landValue: 26,
    green: true,
    scale: 1.0,
    verticalOffset: 0.04,
  },
  {
    type: 'fountain_lotus',
    name: msg('莲花喷泉'),
    cost: 550,
    description: msg('莲花造型喷泉，雅致清新'),
    category: 'water',
    sheet: 'fountains',
    row: 1,
    col: 3,
    size: 1,
    pollution: -5,
    landValue: 24,
    green: true,
    scale: 0.95,
    verticalOffset: 0.075,
  },
  {
    type: 'pond_koi',
    name: msg('锦鲤池'),
    cost: 400,
    description: msg('饲养锦鲤的景观池塘'),
    category: 'water',
    sheet: 'fountains',
    row: 3,
    col: 0,
    size: 1,
    pollution: -6,
    landValue: 16,
    green: true,
    scale: 1.08,
    verticalOffset: 0.035,
  },
  {
    type: 'pond_lily',
    name: msg('睡莲池'),
    cost: 350,
    description: msg('开满睡莲的静谧池塘'),
    category: 'water',
    sheet: 'fountains',
    row: 3,
    col: 3,
    size: 1,
    pollution: -6,
    landValue: 14,
    green: true,
    scale: 1.08,
    verticalOffset: 0.035,
  },
  {
    type: 'waterfall_rock',
    name: msg('假山瀑布'),
    cost: 800,
    description: msg('假山叠瀑，带热带绿植'),
    category: 'water',
    sheet: 'fountains',
    row: 2,
    col: 3,
    size: 1,
    pollution: -8,
    landValue: 24,
    green: true,
    scale: 1.0,
    verticalOffset: -0.03,
  },
  {
    type: 'fountain_musical',
    name: msg('音乐喷泉'),
    cost: 2500,
    description: msg('2x2 大型音乐喷泉广场'),
    category: 'water',
    sheet: 'fountains',
    row: 5,
    col: 4,
    size: 2,
    pollution: -12,
    landValue: 50,
    green: true,
    scale: 1.0,
    verticalOffset: 0.01,
  },

  // ===== 街道家具 =====
  {
    type: 'bench_park',
    name: msg('公园长椅'),
    cost: 80,
    description: msg('供市民休憩的木质长椅'),
    category: 'street',
    sheet: 'furniture',
    row: 0,
    col: 0,
    size: 1,
    pollution: -1,
    landValue: 6,
    green: true,
    scale: 0.85,
    verticalOffset: -0.11,
  },
  {
    type: 'lamp_vintage',
    name: msg('复古路灯'),
    cost: 120,
    description: msg('欧式复古路灯，点亮街区'),
    category: 'street',
    sheet: 'furniture',
    row: 1,
    col: 0,
    size: 1,
    pollution: -1,
    landValue: 8,
    scale: 0.9,
    verticalOffset: -0.165,
    horizontalOffset: 0.01,
  },
  {
    type: 'planter_flowers',
    name: msg('欧式花坛'),
    cost: 100,
    description: msg('盛满鲜花的欧式石雕花坛'),
    category: 'street',
    sheet: 'furniture',
    row: 3,
    col: 0,
    size: 1,
    pollution: -2,
    landValue: 8,
    green: true,
    scale: 0.9,
    verticalOffset: -0.12,
    horizontalOffset: 0.01,
  },
  {
    type: 'planter_tower',
    name: msg('多层花塔'),
    cost: 200,
    description: msg('三层叠放的鲜花花塔'),
    category: 'street',
    sheet: 'furniture',
    row: 3,
    col: 4,
    size: 1,
    pollution: -3,
    landValue: 12,
    green: true,
    scale: 0.9,
    verticalOffset: -0.105,
    horizontalOffset: -0.015,
  },
  {
    type: 'signpost',
    name: msg('指路牌'),
    cost: 60,
    description: msg('木质多向指路牌'),
    category: 'street',
    sheet: 'furniture',
    row: 4,
    col: 0,
    size: 1,
    landValue: 4,
    scale: 0.9,
    verticalOffset: -0.145,
    horizontalOffset: 0.03,
  },
  {
    type: 'stone_arch',
    name: msg('石拱门'),
    cost: 250,
    description: msg('古典石雕拱门，适合作为入口'),
    category: 'street',
    sheet: 'furniture',
    row: 5,
    col: 3,
    size: 1,
    pollution: -1,
    landValue: 12,
    scale: 0.9,
    verticalOffset: -0.13,
  },

  // ===== 景观树木 =====
  {
    type: 'tree_cherry',
    name: msg('樱花树'),
    cost: 180,
    description: msg('盛开的樱花树，春季限定美景'),
    category: 'nature',
    sheet: 'trees',
    row: 3,
    col: 0,
    size: 1,
    pollution: -4,
    landValue: 10,
    green: true,
    scale: 1.0,
    verticalOffset: -0.13,
  },
  {
    type: 'tree_palm',
    name: msg('棕榈树'),
    cost: 180,
    description: msg('热带风情的棕榈树'),
    category: 'nature',
    sheet: 'trees',
    row: 2,
    col: 0,
    size: 1,
    pollution: -3,
    landValue: 8,
    green: true,
    scale: 1.0,
    verticalOffset: -0.165,
  },
  {
    type: 'tree_willow',
    name: msg('垂柳'),
    cost: 160,
    description: msg('枝条低垂的垂柳，适合水边'),
    category: 'nature',
    sheet: 'trees',
    row: 0,
    col: 4,
    size: 1,
    pollution: -4,
    landValue: 8,
    green: true,
    scale: 1.0,
    verticalOffset: -0.125,
  },
  {
    type: 'tree_pine',
    name: msg('松树'),
    cost: 120,
    description: msg('四季常青的松树'),
    category: 'nature',
    sheet: 'trees',
    row: 1,
    col: 0,
    size: 1,
    pollution: -4,
    landValue: 6,
    green: true,
    scale: 1.0,
    verticalOffset: -0.165,
    horizontalOffset: 0.01,
  },
  {
    type: 'hedge_block',
    name: msg('绿篱'),
    cost: 90,
    description: msg('修剪整齐的方形绿篱'),
    category: 'nature',
    sheet: 'trees',
    row: 4,
    col: 0,
    size: 1,
    pollution: -3,
    landValue: 6,
    green: true,
    scale: 0.95,
    verticalOffset: -0.125,
  },
  {
    type: 'flower_bed',
    name: msg('花境'),
    cost: 110,
    description: msg('色彩缤纷的混合花境'),
    category: 'nature',
    sheet: 'trees',
    row: 5,
    col: 0,
    size: 1,
    pollution: -3,
    landValue: 8,
    green: true,
    scale: 1.08,
    verticalOffset: 0.035,
  },
  {
    type: 'topiary_spiral',
    name: msg('造型灌木'),
    cost: 220,
    description: msg('螺旋造型的园艺灌木'),
    category: 'nature',
    sheet: 'trees',
    row: 4,
    col: 3,
    size: 1,
    pollution: -2,
    landValue: 10,
    green: true,
    scale: 1.0,
    verticalOffset: -0.16,
  },
  {
    type: 'tree_jacaranda',
    name: msg('蓝花楹'),
    cost: 200,
    description: msg('紫花盛开的蓝花楹'),
    category: 'nature',
    sheet: 'trees',
    row: 3,
    col: 3,
    size: 1,
    pollution: -4,
    landValue: 10,
    green: true,
    scale: 1.0,
    verticalOffset: -0.135,
  },

  // ===== 小吃摊与售货亭 =====
  {
    type: 'food_icecream',
    name: msg('冰淇淋车'),
    cost: 400,
    description: msg('售卖冰淇淋的流动餐车'),
    category: 'vendor',
    sheet: 'food',
    row: 1,
    col: 0,
    size: 1,
    maxJobs: 6,
    pollution: 1,
    landValue: 4,
    scale: 0.85,
    verticalOffset: -0.145,
    horizontalOffset: -0.11,
    cropTop: 0.08,
    cropBottom: 0.01,
  },
  {
    type: 'food_coffee',
    name: msg('咖啡车'),
    cost: 500,
    description: msg('现磨咖啡与热饮餐车'),
    category: 'vendor',
    sheet: 'food',
    row: 2,
    col: 3,
    size: 1,
    maxJobs: 8,
    pollution: 1,
    landValue: 6,
    scale: 0.9,
    verticalOffset: -0.15,
    horizontalOffset: 0.06,
    cropTop: 0.02,
    cropBottom: 0.02,
  },
  {
    type: 'food_lemonade',
    name: msg('柠檬水摊'),
    cost: 350,
    description: msg('清爽的柠檬水小摊'),
    category: 'vendor',
    sheet: 'food',
    row: 2,
    col: 1,
    size: 1,
    maxJobs: 5,
    landValue: 4,
    scale: 0.9,
    verticalOffset: -0.16,
    horizontalOffset: -0.06,
    cropTop: 0.02,
    cropBottom: 0.03,
  },
  {
    type: 'food_taco',
    name: msg('塔可小吃车'),
    cost: 450,
    description: msg('墨西哥塔可卷饼餐车'),
    category: 'vendor',
    sheet: 'food',
    row: 4,
    col: 0,
    size: 1,
    maxJobs: 7,
    pollution: 1,
    landValue: 5,
    scale: 0.9,
    verticalOffset: -0.02,
    horizontalOffset: -0.12,
    cropBottom: 0.03,
  },
  {
    type: 'food_sushi',
    name: msg('寿司餐车'),
    cost: 550,
    description: msg('现做寿司与饭团餐车'),
    category: 'vendor',
    sheet: 'food',
    row: 4,
    col: 2,
    size: 1,
    maxJobs: 9,
    pollution: 1,
    landValue: 6,
    scale: 0.9,
    verticalOffset: -0.095,
    cropBottom: 0.10,
  },
  {
    type: 'food_tropical',
    name: msg('热带草棚小吃亭'),
    cost: 600,
    description: msg('茅草屋顶的热带风味小吃亭'),
    category: 'vendor',
    sheet: 'food',
    row: 5,
    col: 4,
    size: 1,
    maxJobs: 8,
    pollution: 1,
    landValue: 5,
    scale: 0.9,
    verticalOffset: -0.075,
    horizontalOffset: 0.115,
    cropBottom: 0.02,
  },
  {
    type: 'kiosk_souvenir',
    name: msg('纪念品亭'),
    cost: 800,
    description: msg('出售城市纪念品的小亭'),
    category: 'vendor',
    sheet: 'shops',
    row: 0,
    col: 0,
    size: 1,
    maxJobs: 12,
    pollution: 1,
    landValue: 6,
    scale: 0.85,
    verticalOffset: -0.16,
  },
  {
    type: 'kiosk_ticket',
    name: msg('售票亭'),
    cost: 600,
    description: msg('公园与景点售票亭'),
    category: 'vendor',
    sheet: 'shops',
    row: 0,
    col: 3,
    size: 1,
    maxJobs: 6,
    landValue: 4,
    scale: 0.85,
    verticalOffset: -0.16,
  },
  {
    type: 'kiosk_restroom',
    name: msg('公共厕所'),
    cost: 700,
    description: msg('便民公共卫生间'),
    category: 'vendor',
    sheet: 'shops',
    row: 5,
    col: 0,
    size: 1,
    maxJobs: 3,
    landValue: 2,
    scale: 0.85,
    verticalOffset: -0.105,
  },
  {
    type: 'kiosk_atm',
    name: msg('自动取款机'),
    cost: 500,
    description: msg('街头自助取款机'),
    category: 'vendor',
    sheet: 'shops',
    row: 5,
    col: 4,
    size: 1,
    maxJobs: 2,
    landValue: 5,
    scale: 0.85,
    verticalOffset: -0.105,
  },
  {
    type: 'kiosk_photo',
    name: msg('拍照亭'),
    cost: 500,
    description: msg('复古拍照亭，留下纪念'),
    category: 'vendor',
    sheet: 'shops',
    row: 4,
    col: 2,
    size: 1,
    maxJobs: 5,
    landValue: 5,
    scale: 0.85,
    verticalOffset: -0.115,
  },
] as const satisfies readonly DecorDefinition[];

export type DecorBuildingType = (typeof DECOR_DEFINITIONS)[number]['type'];

/** 带完整类型标注的装饰定义列表，便于其他模块访问可选字段 */
export const DECOR_DEFINITION_LIST: readonly DecorDefinition[] = DECOR_DEFINITIONS;

export const DECOR_BY_TYPE: Record<DecorBuildingType, DecorDefinition> = Object.fromEntries(
  DECOR_DEFINITION_LIST.map((definition) => [definition.type, definition])
) as Record<DecorBuildingType, DecorDefinition>;

/** 所有装饰类型列表 */
export const DECOR_BUILDING_TYPES: DecorBuildingType[] = DECOR_DEFINITION_LIST.map(
  (definition) => definition.type as DecorBuildingType
);

/** 供 toolBuildingMap 展开使用的映射 */
export const DECOR_TOOL_BUILDING_MAP: Record<DecorBuildingType, DecorBuildingType> = Object.fromEntries(
  DECOR_DEFINITION_LIST.map((definition) => [definition.type, definition.type])
) as Record<DecorBuildingType, DecorBuildingType>;

/** 绿化/水景类装饰（计入环境评分并净化周边污染） */
export const DECOR_GREEN_TYPES = new Set<string>(
  DECOR_DEFINITION_LIST.filter((definition) => definition.green).map((definition) => definition.type)
);

/** 可提供就业岗位的装饰类型 */
export const DECOR_JOB_TYPES = new Set<string>(
  DECOR_DEFINITION_LIST.filter((definition) => (definition.maxJobs ?? 0) > 0).map((definition) => definition.type)
);

/** 可提升周边地价的装饰类型 */
export const DECOR_LAND_VALUE_TYPES = new Set<string>(
  DECOR_DEFINITION_LIST.filter((definition) => (definition.landValue ?? 0) > 0).map((definition) => definition.type)
);

export function isDecorBuildingType(type: string): type is DecorBuildingType {
  return type in DECOR_BY_TYPE;
}

export function getDecorDefinitionsByCategory(category: DecorCategory): DecorDefinition[] {
  return DECOR_DEFINITION_LIST.filter((definition) => definition.category === category);
}

export function getDecorToolsByCategory(category: DecorCategory): DecorBuildingType[] {
  return DECOR_DEFINITION_LIST
    .filter((definition) => definition.category === category)
    .map((definition) => definition.type as DecorBuildingType);
}
