// 中文显示辅助：建筑、分区与金额/人口缩写。

import { isInfiniteMoney } from './money';
import { DECOR_DEFINITION_LIST } from '@/games/isocity/types/decorations';
import { LANDMARK_DEFINITION_LIST } from '@/games/isocity/types/landmarks';

export const BUILDING_NAMES: Record<string, string> = {
  empty: '空地',
  grass: '草地',
  water: '水域',
  road: '道路',
  road_oneway: '单行道',
  pedestrian_path: '步行街',
  bike_lane: '自行车道',
  highway: '高速公路',
  avenue: '林荫大道',
  cobblestone_road: '鹅卵石路',
  dirt_road: '泥土路',
  road_ramp: '地面匝道',
  community_road: '小区车行道',
  community_path: '宅间步道',
  fire_lane: '消防通道',
  garage_ramp: '地库坡道',
  bridge: '桥梁',
  rail: '铁路',
  tree: '树木',
  house_small: '小住宅',
  house_medium: '中型住宅',
  mansion: '豪宅',
  apartment_low: '低层公寓',
  apartment_high: '高层公寓',
  shop_small: '小商店',
  shop_medium: '中型商店',
  office_low: '低层写字楼',
  office_high: '高层写字楼',
  mall: '购物中心',
  factory_small: '小工厂',
  factory_medium: '中型工厂',
  factory_large: '大型工厂',
  warehouse: '仓库',
  police_station: '警察局',
  fire_station: '消防局',
  hospital: '医院',
  school: '学校',
  university: '大学',
  park: '小公园',
  park_large: '大公园',
  tennis: '网球场',
  power_plant: '发电厂',
  water_tower: '水塔',
  subway_station: '地铁站',
  rail_station: '火车站',
  stadium: '体育场',
  museum: '博物馆',
  airport: '机场',
  space_program: '航天中心',
  city_hall: '市政厅',
  amusement_park: '游乐园',
  basketball_courts: '篮球场',
  playground_small: '小游乐场',
  playground_large: '大游乐场',
  baseball_field_small: '棒球场',
  soccer_field_small: '足球场',
  football_field: '橄榄球场',
  baseball_stadium: '棒球体育馆',
  community_center: '社区中心',
  office_building_small: '小型办公楼',
  swimming_pool: '游泳池',
  skate_park: '滑板公园',
  mini_golf_course: '迷你高尔夫',
  bleachers_field: '看台球场',
  go_kart_track: '卡丁车赛道',
  amphitheater: '露天剧场',
  greenhouse_garden: '温室花园',
  animal_pens_farm: '动物农场',
  cabin_house: '小木屋',
  campground: '露营地',
  marina_docks_small: '游艇码头',
  pier_large: '长栈桥',
  roller_coaster_small: '过山车',
  community_garden: '社区花园',
  pond_park: '池塘公园',
  park_gate: '公园大门',
  mountain_lodge: '山林小屋',
  mountain_trailhead: '登山步道口',
  satellite_station: '卫星站',
  research_lab: '科研中心',
  data_center: '数据中心',
  nuclear_plant: '核电站',
  future_city: '未来都市',
  recycling_center: '回收中心',
  logistics_center: '物流中心',
  industrial_complex: '工业园',
  chemical_plant: '化工厂',
  eco_factory: '环保工厂',
  sewage_treatment: '污水处理厂',
  water_treatment: '净水厂',
  water_recycling: '中水厂',
  green_energy_plant: '清洁能源厂',
  desalination_plant: '海水淡化厂',
  military_base: '军事基地',
  army_barracks: '军营',
  tank_factory: '坦克工厂',
  military_airport: '军用机场',
  shield_dome: '护盾基地',
  prison: '监狱',
  heavy_factory: '重型工厂',
  construction_site: '建筑工地',
  aircraft_hangar: '飞机库',
  high_tech_complex: '高科技园区',
  // 装饰元素
  ...Object.fromEntries(DECOR_DEFINITION_LIST.map((definition) => [definition.type, definition.name])),
  // 摩天大楼与城市地标
  ...Object.fromEntries(LANDMARK_DEFINITION_LIST.map((definition) => [definition.type, definition.name])),
};

export const ZONE_NAMES: Record<string, string> = {
  none: '未规划',
  residential: '住宅区',
  commercial: '商业区',
  industrial: '工业区',
  empty: '空置',
};

export function buildingName(type: string): string {
  return BUILDING_NAMES[type] ?? type.replace(/_/g, ' ');
}

export function zoneName(zone: string): string {
  return ZONE_NAMES[zone] ?? zone;
}

/** 金额缩写：$1.2万 / $3.4亿（纯数字也经过千分位）；无限金币显示 $∞。 */
export function moneyShort(n: number): string {
  if (isInfiniteMoney(n)) return '$∞';
  const sign = n < 0 ? '-' : '';
  const v = Math.abs(n);
  if (v >= 1e8) return `${sign}$${(v / 1e8).toFixed(1)}亿`;
  if (v >= 1e4) return `${sign}$${(v / 1e4).toFixed(1)}万`;
  return `${sign}$${Math.round(v).toLocaleString()}`;
}

/** 人口缩写：1.2万 / 3.4亿 */
export function popShort(n: number): string {
  if (n >= 1e8) return `${(n / 1e8).toFixed(1)}亿`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(1)}万`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}千`;
  return String(n);
}

export const MONTH_NAMES_ZH = [
  '1月', '2月', '3月', '4月', '5月', '6月',
  '7月', '8月', '9月', '10月', '11月', '12月',
];

export function dateZh(year: number, month: number, day?: number): string {
  return day === undefined ? `${year}年${month}月` : `${year}年${month}月${day}日`;
}
