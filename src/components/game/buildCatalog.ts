import { msg } from 'gt-next';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';
import { TOOL_INFO, type Tool } from '@/games/isocity/types/game';
import { AGRICULTURE_KEYWORDS, getLandmarkToolsByCategory } from '@/games/isocity/types/landmarks';
import { COMMUNITY_ROAD_TOOL_ORDER, ROAD_TOOL_ORDER } from '@/lib/roadTypes';

export type BuildGroupKey = 'roads' | 'zones' | 'buildings' | 'services' | 'transit' | 'landscape' | 'terrain';

export interface BuildSection {
  key: string;
  label: string;
  tools: Tool[];
}

export interface BuildGroup {
  key: BuildGroupKey;
  label: string;
  /** 第一项可直接选素材，余项用于查看细分品种。 */
  sections: BuildSection[];
  /** 图鉴和搜索只保留每种素材首次出现的位置。 */
  tools: Tool[];
}

function group(key: BuildGroupKey, label: string, sections: BuildSection[]): BuildGroup {
  return { key, label, sections, tools: [...new Set(sections.flatMap(section => section.tools))] };
}

export const STARTER_TOOLS: Tool[] = ['road', 'avenue', 'zone_residential', 'zone_commercial', 'zone_industrial', 'power_plant', 'water_tower', 'park'];
export const TERRAIN_TOOLS: Tool[] = [
  'terrain_raise', 'terrain_lower', 'terrain_level', 'terrain_river', 'terrain_bridge', 'terrain_tunnel',
];

export const BUILD_GROUPS: BuildGroup[] = [
  group('roads', msg('道路'), [
    { key: 'paving', label: msg('常用道路'), tools: [
      'road', 'avenue', 'highway', 'road_oneway', 'pedestrian_path', 'bike_lane', 'elevated_road', 'road_ramp',
    ] },
    { key: 'roads', label: msg('地面道路'), tools: ROAD_TOOL_ORDER },
    { key: 'communityRoads', label: msg('小区道路'), tools: COMMUNITY_ROAD_TOOL_ORDER },
    { key: 'elevated', label: msg('高架与匝道'), tools: ['elevated_road', 'elevated_avenue', 'elevated_highway'] },
    { key: 'tracks', label: msg('轨道'), tools: [
      'rail', 'hsr', 'subway', 'rail_elevated', 'hsr_elevated', 'rail_station_elevated', 'hsr_station_elevated',
    ] },
  ]),
  group('zones', msg('分区'), [
    { key: 'zoning', label: msg('分区规划'), tools: [
      'zone_residential', 'zone_commercial', 'zone_industrial', 'zone_dezone', 'zone_water', 'zone_land',
    ] },
  ]),
  group('buildings', msg('建筑'), [
    { key: 'block', label: msg('街区搭配'), tools: [
      'house_small', 'house_medium', 'mansion', 'apartment_low', 'shop_small', 'office_low', 'factory_small', 'warehouse',
    ] },
    { key: 'residential', label: msg('住宅'), tools: [
      'house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high', ...getLandmarkToolsByCategory('residential'),
    ] },
    { key: 'commercial', label: msg('商业'), tools: [
      'shop_small', 'shop_medium', 'office_low', 'office_high', 'mall', ...getLandmarkToolsByCategory('commercial'),
    ] },
    { key: 'industrial', label: msg('工业'), tools: [
      'factory_small', 'factory_medium', 'factory_large', 'warehouse', 'industrial_complex', 'chemical_plant',
      'eco_factory', 'heavy_factory', 'construction_site', 'aircraft_hangar', ...getLandmarkToolsByCategory('industrial'),
    ] },
    { key: 'agriculture', label: msg('农田与牧场'), tools: getLandmarkToolsByCategory('agriculture') },
    { key: 'research', label: msg('科研'), tools: [
      'satellite_station', 'research_lab', 'data_center', 'future_city', 'high_tech_complex', ...getLandmarkToolsByCategory('research'),
    ] },
    { key: 'military', label: msg('军事'), tools: [
      'military_base', 'army_barracks', 'tank_factory', 'military_airport', 'shield_dome',
    ] },
    { key: 'special', label: msg('特色建筑'), tools: [
      'stadium', 'museum', 'airport', 'space_program', 'city_hall', 'amusement_park', 'prison',
    ] },
    { key: 'landmarks', label: msg('摩天楼与地标'), tools: getLandmarkToolsByCategory('landmarks') },
  ]),
  group('services', msg('市政'), [
    { key: 'essentials', label: msg('基础配套'), tools: [
      'power_plant', 'water_tower', 'police_station', 'fire_station', 'hospital', 'school', 'university', 'recycling_center',
    ] },
    { key: 'services', label: msg('公共服务'), tools: ['police_station', 'fire_station', 'hospital'] },
    { key: 'utilities', label: msg('市政服务'), tools: [
      'power_plant', 'water_tower', 'nuclear_plant', 'recycling_center', 'logistics_center',
      'sewage_treatment', 'water_treatment', 'water_recycling', 'green_energy_plant', 'desalination_plant',
    ] },
    { key: 'education', label: msg('学校与教育'), tools: ['school', 'university', ...getLandmarkToolsByCategory('education')] },
    { key: 'community', label: msg('社区设施'), tools: [
      'community_center', 'animal_pens_farm', 'office_building_small', ...getLandmarkToolsByCategory('community'),
    ] },
    { key: 'sports', label: msg('体育设施'), tools: [
      'basketball_courts', 'soccer_field_small', 'baseball_field_small', 'football_field', 'baseball_stadium',
      'swimming_pool', 'skate_park', 'bleachers_field', ...getLandmarkToolsByCategory('sports'),
    ] },
  ]),
  group('transit', msg('交通'), [
    { key: 'hubs', label: msg('交通配套'), tools: [
      'bus_stop', 'bus_terminal', 'subway_station', 'rail_station', 'grand_rail_terminal', 'parking_lot', 'parking_garage', 'container_port',
    ] },
    { key: 'transit', label: msg('公共交通'), tools: [...getLandmarkToolsByCategory('transit'), 'rail_station', 'subway_station'] },
    { key: 'parking', label: msg('停车场'), tools: getLandmarkToolsByCategory('parking') },
  ]),
  group('landscape', msg('景观'), [
    { key: 'streetscape', label: msg('街景搭配'), tools: [
      'tree_cherry', 'lamp_vintage', 'food_coffee', 'bench_park', 'planter_flowers', 'fountain_plaza', 'tree_jacaranda', 'food_icecream',
    ] },
    { key: 'decor_nature', label: msg('树木'), tools: getDecorToolsByCategory('nature') },
    { key: 'decor_street', label: msg('街道家具'), tools: getDecorToolsByCategory('street') },
    { key: 'decor_vendor', label: msg('摊位'), tools: getDecorToolsByCategory('vendor') },
    { key: 'decor_water', label: msg('水景'), tools: getDecorToolsByCategory('water') },
    { key: 'decor_waterfront', label: msg('滨水设施'), tools: getDecorToolsByCategory('waterfront') },
    { key: 'decor_community', label: msg('小区设施'), tools: getDecorToolsByCategory('community') },
    { key: 'decor_fence', label: msg('围栏围墙'), tools: getDecorToolsByCategory('fence') },
    { key: 'parks', label: msg('公园'), tools: [
      'tree', 'park', 'park_large', 'tennis', 'playground_small', 'playground_large', 'community_garden',
      'pond_park', 'park_gate', 'greenhouse_garden', 'mini_golf_course', 'go_kart_track', 'amphitheater',
      'roller_coaster_small', 'campground', 'cabin_house', 'mountain_lodge', 'mountain_trailhead',
      ...getLandmarkToolsByCategory('parks'),
    ] },
    { key: 'waterfront', label: msg('滨水区'), tools: ['marina_docks_small', 'pier_large', ...getLandmarkToolsByCategory('waterfront')] },
  ]),
  group('terrain', msg('地形'), [
    { key: 'terrain', label: msg('地形与桥隧'), tools: TERRAIN_TOOLS },
  ]),
];

export const BUILD_TOOLS = BUILD_GROUPS.flatMap(group => group.tools);
const buildToolIds = new Set<string>(BUILD_TOOLS);

/** 收藏和最近记录只接受当前目录里的素材，避免旧存档的工具重新出现在快捷栏。 */
export function isBuildTool(value: unknown): value is Tool {
  return typeof value === 'string' && buildToolIds.has(value);
}

// 旧工具有些使用英文源名。保留中文名称和常用叫法，避免切换语言后搜不到。
const TOOL_ALIASES: Partial<Record<Tool, string>> = {
  road: '道路 普通道路 马路 公路', rail: '铁路 普速铁路 铁轨 火车轨道 railway', hsr: '高铁 动车 highspeed',
  subway: '地铁 地铁线路 metro', subway_station: '地铁站 metrostation', rail_station: '火车站 车站 railwaystation',
  grand_rail_terminal: '高铁站 火车总站 动车站 hsr highspeed', bus_stop: '公交站牌 巴士站 公车站',
  bus_terminal: '巴士总站 公交枢纽 depot', container_port: '港口 货运码头 cargo ship',
  zone_residential: '住宅区 居民区 居住区', zone_commercial: '商业区 商业用地', zone_industrial: '工业区 工业用地',
  zone_dezone: '取消分区 清除分区 撤销分区 remove clear', zone_water: '水域 水面 挖湖 lake ocean',
  zone_land: '陆地 填海 填土 grass fill', terrain_level: '整平 平地', terrain_tunnel: '隧道 山洞',
  tree: '树木 普通树 种树', tree_cherry: '樱花 樱树 sakura', tree_jacaranda: '紫树',
  bench_park: '长凳 座椅', lamp_vintage: '路灯 街灯', food_coffee: '咖啡摊 咖啡店',
  police_station: '警察局 警局 派出所 治安', fire_station: '消防局 消防站 消防队', hospital: '医院 医疗',
  elevated_highway: '高速出口 高速入口 高速匝道 高速出入口 立交 立交桥 互通 多层高架 自定义高度 上桥 下桥 interchange offramp onramp',
  elevated_road: '立交 立交桥 多层高架 自定义高度 上桥 下桥', elevated_avenue: '立交 立交桥 多层高架 自定义高度 上桥 下桥',
  school: '学校', university: '大学', park: '公园 小公园 小型公园', park_large: '大公园 大型公园', tennis: '网球场',
  power_plant: '发电厂 火力发电厂 电厂 供电', water_tower: '水塔 供水', stadium: '体育场 体育馆',
  museum: '博物馆', airport: '机场 民航机场 航空', space_program: '航天中心 太空计划 火箭',
  city_hall: '市政厅 市政府', amusement_park: '游乐园 主题乐园', basketball_courts: '篮球场',
  playground_small: '小型游乐场 儿童游乐场', playground_large: '大型游乐场', baseball_field_small: '棒球场',
  soccer_field_small: '足球场', football_field: '橄榄球场', baseball_stadium: '棒球馆', community_center: '社区中心',
  office_building_small: '小型办公楼', swimming_pool: '游泳池', skate_park: '滑板公园', mini_golf_course: '迷你高尔夫球场',
  bleachers_field: '看台球场', go_kart_track: '卡丁车赛道', amphitheater: '露天剧场', greenhouse_garden: '温室花园',
  animal_pens_farm: '动物围栏', cabin_house: '木屋', campground: '露营地', marina_docks_small: '游艇码头',
  pier_large: '栈桥 码头', roller_coaster_small: '过山车', community_garden: '社区花园', pond_park: '池塘公园',
  park_gate: '公园大门 牌坊', mountain_lodge: '山间小屋 山庄', mountain_trailhead: '登山步道入口',
};

const SECTION_ALIASES: Record<string, string> = {
  roads: '交通 基础设施 infrastructure', communityRoads: '小区内部道路', tracks: '轨道交通',
  elevated: '上匝道 下匝道 高架入口 高架出口 ramp_up ramp_down',
  residential: '住房 房屋 房子 home', commercial: '商铺', industrial: '工厂', agriculture: AGRICULTURE_KEYWORDS.join(' '),
  education: '学区 学位 上学', utilities: '公用设施 水电 utility infrastructure', parking: '车位 车库 garage carpark',
  landmarks: '摩天大楼 高楼 skyscraper tower', parks: '绿地 green recreation', sports: 'recreation',
  decor_nature: '景观树木 绿化 植物 装饰', decor_street: '街景 街道设施 装饰', decor_vendor: '小吃与摊位 餐车 售货亭 装饰',
  decor_water: '水景喷泉 池塘 装饰', decor_waterfront: '装饰 滨水', decor_community: '社区 小区 装饰',
  decor_fence: '篱笆 护栏 栅栏 围挡 装饰 wall enclosure', terrain: '地形改造 terraform',
};

const normalize = (text: string) => String(text).toLowerCase().replace(/[\s_-]+/g, '');
const aliases = (text?: string) => text ? text.split(' ').map(normalize) : [];

// 切换语言时由调用方提供最新译文，静态名称和别名只需处理一次。
const searchEntries = BUILD_TOOLS.map(tool => ({
  tool,
  info: TOOL_INFO[tool],
  sourceName: normalize(TOOL_INFO[tool].name),
  synonyms: [normalize(tool), ...aliases(TOOL_ALIASES[tool])],
}));

/** 同级匹配保留目录顺序。完整名称优先，说明文字中顺带提到的工具排在最后。 */
export function searchBuildTools(query: string, translate: (message: string) => string = String): Tool[] {
  const q = normalize(query);
  if (!q) return BUILD_TOOLS;

  const categoryHits = new Set<Tool>();
  const matches = (label: string) => normalize(translate(label)).includes(q) || normalize(label).includes(q);
  for (const group of BUILD_GROUPS) {
    const wholeGroup = matches(group.label) || group.key.includes(q);
    for (const section of group.sections) {
      if (wholeGroup || matches(section.label) || normalize(section.key).includes(q) ||
          aliases(SECTION_ALIASES[section.key]).some(word => word.includes(q))) {
        section.tools.forEach(tool => categoryHits.add(tool));
      }
    }
  }

  const exact: Tool[] = [];
  const prefixes: Tool[] = [];
  const names: Tool[] = [];
  const keywords: Tool[] = [];
  const categories: Tool[] = [];
  const details: Tool[] = [];
  for (const { tool, info, sourceName, synonyms } of searchEntries) {
    const name = normalize(translate(info.name));
    if (name === q || sourceName === q || synonyms.includes(q)) exact.push(tool);
    // 单字如「树」优先保留搭配顺序，多字如「咖啡」先展示名字以该词开头的素材。
    else if (q.length > 1 && (name.startsWith(q) || sourceName.startsWith(q))) prefixes.push(tool);
    else if (name.includes(q) || sourceName.includes(q)) names.push(tool);
    else if (synonyms.some(word => word.includes(q))) keywords.push(tool);
    else if (categoryHits.has(tool)) categories.push(tool);
    else if (matches(info.description)) details.push(tool);
  }
  return [...exact, ...prefixes, ...names, ...keywords, ...categories, ...details];
}
