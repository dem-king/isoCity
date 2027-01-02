import { pitches, parcels } from './sports';
/**
 * IsoCity Game State Types
 */

import { msg } from 'gt-next';
import { Building } from './buildings';
import { DECOR_DEFINITION_LIST, type DecorBuildingType } from './decorations';
import { LANDMARK_DEFINITION_LIST, type LandmarkBuildingType } from './landmarks';
import { ZoneType } from './zones';
import { Stats, Budget, CityEconomy, HistoryPoint } from './economy';
import { ServiceCoverage } from './services';
import type { RoadNet } from '../roadNet/types';
import type { District } from '../districts';
import type { RetailInventory } from '../inventory';
import type {
  DevApplication,
  ParkingState,
  RealismMetrics,
  RealismSettings,
  RealismTelemetry,
  ResidentSatisfaction,
  RoadSegmentState,
  ServiceNode,
  TileSim,
  Trip,
  WorldClock,
  YearbookEntry,
} from './realism';
import type { CitizenPost } from '../feedback/types';
import type { CitizenNotebook } from '@/games/isocity/feedback/notebook';

export type TerrainPreset = 'plain' | 'hills' | 'valley' | 'coast';

export type Tool =
  | 'select' | 'bulldoze' | 'road' | 'road_oneway' | 'pedestrian_path' | 'bike_lane' | 'highway' | 'avenue' | 'cobblestone_road' | 'dirt_road' | 'road_ramp' | 'community_road' | 'community_path' | 'fire_lane' | 'garage_ramp' | 'rail' | 'hsr' | 'subway'
  | 'rail_elevated' | 'hsr_elevated' | 'elevated_highway' | 'elevated_avenue' | 'elevated_road' | 'ramp_up' | 'ramp_down'
  | 'rail_station_elevated' | 'hsr_station_elevated'
  | 'expand_city' | 'shrink_city' | 'tree'
  | 'zone_residential' | 'zone_commercial' | 'zone_industrial' | 'zone_dezone'
  | 'zone_water' | 'zone_land'
  | 'terrain_raise' | 'terrain_lower' | 'terrain_level' | 'terrain_river' | 'terrain_bridge' | 'terrain_tunnel'
  | 'police_station' | 'fire_station' | 'hospital' | 'school' | 'university'
  | 'house_small' | 'house_medium' | 'mansion' | 'apartment_low' | 'apartment_high'
  | 'shop_small' | 'shop_medium' | 'office_low' | 'office_high' | 'mall'
  | 'factory_small' | 'factory_medium' | 'factory_large' | 'warehouse'
  | 'park' | 'park_large' | 'tennis' | 'power_plant' | 'water_tower'
  | 'subway_station' | 'rail_station' | 'stadium' | 'museum' | 'airport'
  | 'space_program' | 'city_hall' | 'amusement_park'
  | 'basketball_courts' | 'playground_small' | 'playground_large'
  | 'baseball_field_small' | 'soccer_field_small' | 'football_field' | 'baseball_stadium'
  | 'community_center' | 'office_building_small' | 'swimming_pool' | 'skate_park'
  | 'mini_golf_course' | 'bleachers_field' | 'go_kart_track' | 'amphitheater'
  | 'greenhouse_garden' | 'animal_pens_farm' | 'cabin_house' | 'campground'
  | 'marina_docks_small' | 'pier_large' | 'roller_coaster_small'
  | 'community_garden' | 'pond_park' | 'park_gate' | 'mountain_lodge' | 'mountain_trailhead'
  | 'satellite_station' | 'research_lab' | 'data_center' | 'nuclear_plant' | 'future_city'
  | 'recycling_center' | 'logistics_center' | 'industrial_complex' | 'chemical_plant' | 'eco_factory'
  | 'sewage_treatment' | 'water_treatment' | 'water_recycling' | 'green_energy_plant' | 'desalination_plant'
  | 'military_base' | 'army_barracks' | 'tank_factory' | 'military_airport' | 'shield_dome'
  | 'prison' | 'heavy_factory' | 'construction_site' | 'aircraft_hangar' | 'high_tech_complex'
  // 摩天大楼与城市地标
  | LandmarkBuildingType
  // 可放置装饰元素
  | DecorBuildingType;

export interface ToolInfo {
  name: string;
  cost: number;
  description: string;
  size?: number;
}

// 装饰元素工具信息由装饰目录统一生成
const DECOR_TOOL_INFO = Object.fromEntries(
  DECOR_DEFINITION_LIST.map((definition) => [
    definition.type,
    {
      name: definition.name,
      cost: definition.cost,
      description: definition.description,
      size: definition.size,
    },
  ])
) as Record<DecorBuildingType, ToolInfo>;

// 摩天大楼/地标的工具信息由地标目录统一生成
const LANDMARK_TOOL_INFO = Object.fromEntries(
  LANDMARK_DEFINITION_LIST.map((definition) => [
    definition.type,
    {
      name: definition.name,
      cost: definition.cost,
      description: definition.description,
      size: definition.size,
    },
  ])
) as Record<LandmarkBuildingType, ToolInfo>;

export const TOOL_INFO: Record<Tool, ToolInfo> = {
  select: { name: msg('Select'), cost: 0, description: msg('Click to view tile info') },
  bulldoze: { name: msg('Bulldoze'), cost: 10, description: msg('Remove buildings and zones') },
  road: { name: msg('Road'), cost: 25, description: msg('Connect your city') },
  road_oneway: { name: msg('单行道'), cost: 35, description: msg('单向通行的道路，再次点击可反向') },
  pedestrian_path: { name: msg('步行街'), cost: 20, description: msg('行人漫步与自行车慢行的铺装步道，禁止机动车与电动车') },
  highway: { name: msg('高速公路'), cost: 120, description: msg('双向四车道快速路，带中央隔离带') },
  avenue: { name: msg('林荫大道'), cost: 80, description: msg('中央带绿化隔离带的宽阔大道') },
  bike_lane: { name: msg('自行车道'), cost: 30, description: msg('绿色专用骑行道，自行车与电动车通行，机动车不可通行') },
  cobblestone_road: { name: msg('鹅卵石路'), cost: 50, description: msg('复古石板慢行街，仅供行人和自行车、电动车通行，适合老城区') },
  dirt_road: { name: msg('泥土路'), cost: 10, description: msg('低成本土路，带车辙印记，可通行') },
  road_ramp: { name: msg('地面匝道'), cost: 40, description: msg('连接地面高速与普通道路，机动车沿绘制方向单向通行') },
  community_road: { name: msg('小区车行道'), cost: 15, description: msg('小区内部宅间窄路，带减速带与窄人行道，限速缓行不设红绿灯，可与小区大门道闸连接') },
  community_path: { name: msg('宅间步道'), cost: 10, description: msg('楼栋之间的花园砖石小径，供行人与自行车慢行，禁止机动车与电动车，两侧带绿化') },
  fire_lane: { name: msg('消防通道'), cost: 20, description: msg('黄色禁停网格的应急通道，供消防车、救护车与私家车低速通行，不设红绿灯') },
  garage_ramp: { name: msg('地库坡道'), cost: 25, description: msg('连接地下车库入口与小区车行道的短坡道，带黄黑警示与防滑槽，仅机动车通行') },
  rail: { name: msg('Rail'), cost: 40, description: msg('Build railway tracks') },
  hsr: { name: msg('高铁轨道'), cost: 120, description: msg('无砟轨道与接触网，仅通行高铁动车组；不可与道路平交，请连接中央火车总站；跨水拖拽自动架设带桥墩的高铁高架桥') },
  rail_elevated: { name: msg('高架铁路'), cost: 80, description: msg('带桥墩的高架普速铁路：可跨过地面道路与水面，与地面铁路同网连通；两端接入地面铁路/车站处自动落坡') },
  hsr_elevated: { name: msg('高架高铁'), cost: 200, description: msg('带桥墩的高架高铁专线：无砟轨道 + 接触网，可跨过地面道路与水面；两端接入高铁站/高铁轨道处自动落坡') },
  elevated_highway: { name: msg('高架高速'), cost: 200, description: msg('可调桥面高度的四车道高速。选择入口或出口，在主线和地面道路之间建造单向匝道') },
  elevated_avenue: { name: msg('高架大道'), cost: 140, description: msg('可调桥面高度，跨越道路和水面，支持弯道、入口和出口匝道') },
  elevated_road: { name: msg('高架道路'), cost: 60, description: msg('主线自动接坡，选择入口或出口可建单向匝道。跨越道路或铁路需留 6 米净空') },
  // 保留旧版单格匝道的造价和操作类型，供旧版联机操作重放。
  ramp_up: { name: msg('上匝道'), cost: 50, description: msg('可选单向入口，放在地面路与高架主线之间的一格空地上') },
  ramp_down: { name: msg('下匝道'), cost: 50, description: msg('可选单向出口，放在高架主线与地面路之间的一格空地上') },
  rail_station_elevated: { name: msg('高架车站'), cost: 360, description: msg('架在高架铁路上方的悬空车站：站台、雨棚与落地楼梯；须紧邻高架普速铁路放置，列车经停上下客') },
  hsr_station_elevated: { name: msg('高架高铁站'), cost: 680, description: msg('高架高铁专线上的悬空车站：宽站台与玻璃雨棚，须紧邻高架高铁轨道放置，动车组经停上下客') },
  subway: { name: msg('Subway'), cost: 50, description: msg('Underground transit') },
  expand_city: { name: msg('Expand City'), cost: 0, description: msg('Add 15 tiles to each edge') },
  shrink_city: { name: msg('Shrink City'), cost: 0, description: msg('Remove 15 tiles from each edge') },
  tree: { name: msg('Tree'), cost: 15, description: msg('Plant trees to improve environment') },
  zone_residential: { name: msg('Residential'), cost: 50, description: msg('Zone for housing') },
  zone_commercial: { name: msg('Commercial'), cost: 50, description: msg('Zone for shops and offices') },
  zone_industrial: { name: msg('Industrial'), cost: 50, description: msg('Zone for factories') },
  zone_dezone: { name: msg('De-zone'), cost: 0, description: msg('Remove zoning') },
  zone_water: { name: msg('Water Terraform'), cost: 50000, description: msg('Terraform land into water') },
  zone_land: { name: msg('Land Terraform'), cost: 50000, description: msg('Terraform water into land') },
  terrain_raise: { name: msg('抬高地面'), cost: 40, description: msg('拖动抬高一层，保留坡上的树木') },
  terrain_lower: { name: msg('降低地面'), cost: 40, description: msg('拖动降低一层，最低到水面高度') },
  terrain_level: { name: msg('平整土地'), cost: 30, description: msg('从目标高度起笔，将沿途地面调到相同高度') },
  terrain_river: { name: msg('开挖河道'), cost: 100, description: msg('拖动开挖连续水道，可与已有湖泊或海湾相连') },
  terrain_bridge: { name: msg('跨谷桥'), cost: 180, description: msg('从山谷一侧直线拖到另一侧，架设公路桥') },
  terrain_tunnel: { name: msg('穿山隧道'), cost: 220, description: msg('从山脚直线拖到山体另一侧，开通公路隧道') },
  police_station: { name: msg('Police'), cost: 500, description: msg('Increase safety'), size: 1 },
  fire_station: { name: msg('Fire Station'), cost: 500, description: msg('Fight fires'), size: 1 },
  hospital: { name: msg('Hospital'), cost: 1000, description: msg('Improve health (2x2)'), size: 2 },
  school: { name: msg('School'), cost: 400, description: msg('学校，100 × 100 米'), size: parcels.school },
  university: { name: msg('University'), cost: 2000, description: msg('大学校园，200 × 200 米'), size: parcels.university },
  // Manually placeable growth buildings (zoning still grows these automatically)
  house_small: { name: msg('小住宅'), cost: 150, description: msg('1x1 住宅，可直接放置'), size: 1 },
  house_medium: { name: msg('中型住宅'), cost: 400, description: msg('1x1 住宅，可直接放置'), size: 1 },
  mansion: { name: msg('豪宅'), cost: 1200, description: msg('2×2 高档住宅，带一个专属车位'), size: 2 },
  apartment_low: { name: msg('低层公寓'), cost: 2500, description: msg('2x2 公寓楼'), size: 2 },
  apartment_high: { name: msg('高层公寓'), cost: 6000, description: msg('2x2 高层公寓楼'), size: 2 },
  shop_small: { name: msg('小商店'), cost: 200, description: msg('1x1 商铺'), size: 1 },
  shop_medium: { name: msg('中型商店'), cost: 600, description: msg('1x1 较大商铺'), size: 1 },
  office_low: { name: msg('低层写字楼'), cost: 1500, description: msg('2x2 办公楼'), size: 2 },
  office_high: { name: msg('高层写字楼'), cost: 4000, description: msg('2x2 高层办公楼'), size: 2 },
  mall: { name: msg('购物中心'), cost: 8000, description: msg('3x3 大型商业中心'), size: 3 },
  factory_small: { name: msg('小工厂'), cost: 300, description: msg('1x1 工厂'), size: 1 },
  factory_medium: { name: msg('中型工厂'), cost: 1200, description: msg('2x2 工厂'), size: 2 },
  factory_large: { name: msg('大型工厂'), cost: 3500, description: msg('3x3 大型工厂'), size: 3 },
  warehouse: { name: msg('仓库'), cost: 800, description: msg('2x2 仓储设施'), size: 2 },
  park: { name: msg('Small Park'), cost: 150, description: msg('Boost happiness and land value (1x1)'), size: 1 },
  park_large: { name: msg('Large Park'), cost: 600, description: msg('Large park (3x3)'), size: 3 },
  tennis: { name: msg('Tennis Court'), cost: 200, description: msg('23.77 × 10.97 米双打网球场'), size: pitches.tennis },
  power_plant: { name: msg('Power Plant'), cost: 3000, description: msg('2x2 火力发电，供电半径 15 格，污染较高（维护 $150/月，计入电力预算）'), size: 2 },
  water_tower: { name: msg('Water Tower'), cost: 1000, description: msg('1x1 水塔，供水半径 12 格，低成本基础供水（维护 $75/月，计入供水预算）'), size: 1 },
  subway_station: { name: msg('Subway Station'), cost: 750, description: msg('Access to subway network'), size: 1 },
  rail_station: { name: msg('Rail Station'), cost: 1000, description: msg('玻璃拱顶火车站，200 米站台，占地 10 × 2 格'), size: parcels.rail_station },
  stadium: { name: msg('Stadium'), cost: 5000, description: msg('城市体育场，105 × 68 米草坪和双层看台'), size: pitches.stadium },
  museum: { name: msg('Museum'), cost: 4000, description: msg('Boosts commercial & residential demand (3x3)'), size: 3 },
  airport: { name: msg('Airport'), cost: 10000, description: msg('民航机场，3000 米跑道，占地 168 × 22 格'), size: parcels.airport },
  space_program: { name: msg('Space Program'), cost: 15000, description: msg('航天中心，200 × 200 米'), size: parcels.space_program },
  city_hall: { name: msg('City Hall'), cost: 6000, description: msg('Boosts all demand types (2x2)'), size: 2 },
  amusement_park: { name: msg('Amusement Park'), cost: 12000, description: msg('主题游乐园，200 × 200 米'), size: parcels.amusement_park },
  basketball_courts: { name: msg('Basketball Courts'), cost: 250, description: msg('两块 28 × 15 米篮球场'), size: pitches.basketball_courts },
  playground_small: { name: msg('Small Playground'), cost: 200, description: msg('Children\'s playground'), size: 1 },
  playground_large: { name: msg('Large Playground'), cost: 350, description: msg('Large playground with more equipment (2x2)'), size: 2 },
  baseball_field_small: { name: msg('Baseball Field'), cost: 800, description: msg('青少年棒球场，垒距 18.29 米'), size: pitches.baseball_field_small },
  soccer_field_small: { name: msg('Soccer Field'), cost: 400, description: msg('36 × 18 米五人制足球场'), size: pitches.soccer_field_small },
  football_field: { name: msg('Football Field'), cost: 1200, description: msg('美式橄榄球场，含两侧达阵区共 120 码'), size: pitches.football_field },
  baseball_stadium: { name: msg('Baseball Stadium'), cost: 6000, description: msg('棒球馆，垒距 27.43 米，配有观众席'), size: pitches.baseball_stadium },
  community_center: { name: msg('Community Center'), cost: 500, description: msg('Local community hub'), size: 1 },
  office_building_small: { name: msg('Small Office'), cost: 600, description: msg('Small office building'), size: 1 },
  swimming_pool: { name: msg('Swimming Pool'), cost: 450, description: msg('25 米八泳道短池'), size: pitches.swimming_pool },
  skate_park: { name: msg('Skate Park'), cost: 300, description: msg('Skateboarding park'), size: 1 },
  mini_golf_course: { name: msg('Mini Golf'), cost: 700, description: msg('九洞迷你高尔夫球场'), size: parcels.mini_golf_course },
  bleachers_field: { name: msg('Bleachers Field'), cost: 350, description: msg('Sports field with seating'), size: 1 },
  go_kart_track: { name: msg('Go-Kart Track'), cost: 1000, description: msg('室外卡丁车赛道，120 × 120 米'), size: parcels.go_kart_track },
  amphitheater: { name: msg('Amphitheater'), cost: 1500, description: msg('Outdoor performance venue (2x2)'), size: 2 },
  greenhouse_garden: { name: msg('Greenhouse Garden'), cost: 800, description: msg('Botanical greenhouse (2x2)'), size: 2 },
  animal_pens_farm: { name: msg('Animal Pens'), cost: 400, description: msg('Petting zoo / farm animals'), size: 1 },
  cabin_house: { name: msg('Cabin House'), cost: 300, description: msg('Rustic cabin retreat'), size: 1 },
  campground: { name: msg('Campground'), cost: 250, description: msg('Outdoor camping area'), size: 1 },
  marina_docks_small: { name: msg('Marina'), cost: 1200, description: msg('Boat docks (2x2, must be placed next to water)'), size: 2 },
  pier_large: { name: msg('Pier'), cost: 600, description: msg('Waterfront pier (must be placed next to water)'), size: 1 },
  roller_coaster_small: { name: msg('Roller Coaster'), cost: 3000, description: msg('小型过山车，80 × 80 米'), size: parcels.roller_coaster_small },
  community_garden: { name: msg('Community Garden'), cost: 200, description: msg('Shared gardening space'), size: 1 },
  pond_park: { name: msg('Pond Park'), cost: 350, description: msg('Park with scenic pond'), size: 1 },
  park_gate: { name: msg('Park Gate'), cost: 150, description: msg('公园牌坊大门，朝向自动对准道路，两侧可与围墙衔接，人车从门洞穿行（快捷键 F 切换朝向）'), size: 1 },
  mountain_lodge: { name: msg('Mountain Lodge'), cost: 1500, description: msg('Nature retreat lodge (2x2)'), size: 2 },
  mountain_trailhead: { name: msg('Trailhead'), cost: 400, description: msg('Hiking trail entrance (3x3)'), size: 3 },
  // Services-2 sprite sheet buildings
  satellite_station: { name: msg('卫星站'), cost: 900, description: msg('1x1 卫星通信站'), size: 1 },
  research_lab: { name: msg('科研中心'), cost: 1800, description: msg('1x1 太阳能科研楼'), size: 1 },
  data_center: { name: msg('数据中心'), cost: 2600, description: msg('1x1 风光互补数据中心'), size: 1 },
  nuclear_plant: { name: msg('核电站'), cost: 9000, description: msg('360 米核电厂区，供电半径 32 格，工业需求 +10（维护 $320/月）'), size: parcels.nuclear_plant },
  future_city: { name: msg('未来都市'), cost: 15000, description: msg('2x2 科幻城区'), size: 2 },
  recycling_center: { name: msg('回收中心'), cost: 900, description: msg('1x1 净化周边污染（半径 8 格），工业需求 +5，提升环境（维护 $50/月）'), size: 1 },
  logistics_center: { name: msg('物流中心'), cost: 1600, description: msg('1x1 物流枢纽，提供岗位，商业需求 +12、工业需求 +16（需通水电满负荷运转）'), size: 1 },
  industrial_complex: { name: msg('工业园'), cost: 4000, description: msg('2x2 综合工业园区'), size: 2 },
  chemical_plant: { name: msg('化工厂'), cost: 4500, description: msg('2x2 化工炼制设施'), size: 2 },
  eco_factory: { name: msg('环保工厂'), cost: 3000, description: msg('2x2 绿色生态工厂'), size: 2 },
  sewage_treatment: { name: msg('污水处理厂'), cost: 1200, description: msg('1x1 强力净化周边污染（半径 9 格），提供半径 10 格环卫健康覆盖（维护 $60/月）'), size: 1 },
  water_treatment: { name: msg('净水厂'), cost: 1400, description: msg('1x1 大型自来水净化厂，供水半径 16 格（维护 $95/月，计入供水预算）'), size: 1 },
  water_recycling: { name: msg('中水厂'), cost: 1100, description: msg('1x1 中水回用，供水半径 10 格并净化周边污染（半径 6 格）（维护 $45/月）'), size: 1 },
  green_energy_plant: { name: msg('清洁能源厂'), cost: 2200, description: msg('1x1 清洁发电，供电半径 11 格，净化空气并提升环境与地价（维护 $80/月）'), size: 1 },
  desalination_plant: { name: msg('海水淡化厂'), cost: 2500, description: msg('1x1 超大供水半径 22 格，必须紧邻水域建造（维护 $140/月，计入供水预算）'), size: 1 },
  military_base: { name: msg('军事基地'), cost: 8000, description: msg('综合基地，140 × 140 米'), size: parcels.military_base },
  army_barracks: { name: msg('军营'), cost: 2500, description: msg('部队营区，100 × 100 米，含宿舍、车库和集结场'), size: parcels.army_barracks },
  tank_factory: { name: msg('坦克工厂'), cost: 7000, description: msg('装甲车辆制造厂，160 × 160 米，含装配车间和试车道'), size: parcels.tank_factory },
  military_airport: { name: msg('军用机场'), cost: 9000, description: msg('军用机场，2400 米跑道，占地 132 × 18 格'), size: parcels.military_airport },
  shield_dome: { name: msg('护盾基地'), cost: 18000, description: msg('2x2 科幻护盾要塞'), size: 2 },
  prison: { name: msg('监狱'), cost: 3500, description: msg('城市监狱，100 × 100 米，设监舍、围墙与活动院'), size: parcels.prison },
  heavy_factory: { name: msg('重型工厂'), cost: 5000, description: msg('1x1 大型重工业厂房'), size: 1 },
  construction_site: { name: msg('建筑工地'), cost: 1200, description: msg('1x1 施工中的工地'), size: 1 },
  aircraft_hangar: { name: msg('飞机库'), cost: 4500, description: msg('1x1 大型机库'), size: 1 },
  high_tech_complex: { name: msg('高科技园区'), cost: 12000, description: msg('2x2 未来科技园区'), size: 2 },
  // 摩天大楼与城市地标
  ...LANDMARK_TOOL_INFO,
  // 装饰元素（水景 / 街道家具 / 景观树木 / 摊位）
  ...DECOR_TOOL_INFO,
};

/** 高架层可承载的机动车道类型，出入口行车方向由 oneWay 记录。 */
export type ElevatedRoadKind = 'road' | 'highway' | 'avenue';

/**
 * 高架层：与地面 building 并存的桥面。
 *  - 高架主线（无 ramp）：车辆在高架层通行，与地面同格道路互不连通（上跨 / 下穿）；
 *  - 坡道：自动缓坡按两端高度差预留整格，手动单向匝道（up/down）占一格；
 *  - 轨道（type='rail'）：高架铁路 / 高铁（railGrade='high_speed'），可跨过地面任意地块；
 *  - 车站（type='station'）：悬空高架车站（普速 / 高铁由 railGrade 区分），占 1 格，
 *    轴向 axis 决定站台朝向，列车沿轨道驶入站台停靠上下客。
 */
export interface ElevatedLayer {
  /** 桥面高度，1 对应 7.2 米。省略按原版一层，坡道按高端存放。 */
  height?: import('../elevated').DeckLevel;
  /** 双向变坡或联络匝道的低端桥面高度，普通接地坡缺省为地面。 */
  baseLevel?: import('../elevated').DeckLevel;
  /** 以本格为中心，分别指向驶入、驶出的相邻格。 */
  oneWay?: { from: import('../elevated').ElevatedDir; to: import('../elevated').ElevatedDir };
  /** 由坡脚到坡顶的连续坡段，编号从零开始。 */
  slopeIndex?: number;
  slopeLength?: number;
  /** 以世界坐标轴区分同一交叉口上的两条街道。 */
  roadNames?: Partial<Record<'x' | 'y', string>>;
  /** 高架道路在本格内的走向，网格道路缺省 */
  curve?: import('../elevated').ElevatedCurveSpan;
  /** 承载类型：道路类型 / 'rail' 轨道 / 'station' 高架车站 */
  type: ElevatedRoadKind | 'rail' | 'station';
  /** 轨道 / 车站制式：'high_speed' 为无砟高铁；缺省为普速铁路 */
  railGrade?: 'high_speed';
  /** 坡道几何由高端方位确定，自动缓坡的单向路权另见 oneWay。 */
  ramp?: 'up' | 'down' | 'both';
  slopePart?: 'low' | 'high';
  /** 匝道轴向：'ns' 沿 x 轴（北↔南）；'ew' 沿 y 轴（东↔西）。车站用它表示站台/轨道的延伸方向 */
  axis?: 'ns' | 'ew';
  /** 匝道高端是否位于轴负方向一端：false=高端在正方向（ns→南、ew→西） */
  flipped?: boolean;
}

export interface Tile {
  x: number;
  y: number;
  /** 地块中心的地表高度，单位为层，缺省为旧版平地。道路、建筑与高架均不覆盖它。 */
  heightLevel?: number;
  terrainSpan?: 'bridge' | 'tunnel';
  /** 跨谷桥或穿山隧道的路面高度，与地表分开保存。 */
  routeHeight?: number;
  /** 跨谷桥下的原有水面，拆桥时恢复。 */
  terrainWater?: boolean;
  zone: ZoneType;
  building: Building;
  landValue: number;
  pollution: number;
  crime: number;
  traffic: number;
  hasSubway: boolean;
  hasRailOverlay?: boolean;
  /** 自由道路（RoadNet）归属的边 id：存在时该格的几何由 RoadNet 曲线决定 */
  roadEdgeId?: string;
  /** RoadNet 回写的通行方向掩码，含与网格路的交叉口。 */
  roadTravel?: number;
  /** 最低高架层（高架道路 / 匝道 / 高架铁路 / 高铁高架） */
  elevated?: ElevatedLayer;
  /** 更高的道路桥面，按层级升序排列。 */
  upperRoads?: ElevatedLayer[];
  /** 写实层逐地块指标（可达性/噪声/开发评分等），由 L2/L3 写入 */
  sim?: TileSim;
}

export interface City {
  id: string;
  name: string;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  economy: CityEconomy;
  color: string;
}

export interface AdjacentCity {
  id: string;
  name: string;
  direction: 'north' | 'south' | 'east' | 'west';
  connected: boolean;
  discovered: boolean;
}

export interface WaterBody {
  id: string;
  name: string;
  type: 'lake' | 'ocean';
  tiles: { x: number; y: number }[];
  centerX: number;
  centerY: number;
}

export interface Notification {
  id: string;
  title: string;
  description: string;
  icon: string;
  timestamp: number;
}

export interface AdvisorMessage {
  name: string;
  icon: string;
  messages: string[];
  priority: 'low' | 'medium' | 'high' | 'critical';
}

export interface GameState {
  id: string;
  /** 世界坐标下的手建实体，独立于道路、自动分区和地形。 */
  freeBuildings?: import('../freeBuildings').FreeBuilding[];
  grid: Tile[][];
  gridSize: number;
  terrainPreset?: TerrainPreset;
  terrainSeed?: number;
  /** 地形笔刷半径，单位为格，范围 0–2。 */
  terrainBrush?: number;
  cityName: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  tick: number;
  speed: 0 | 1 | 2 | 3;
  selectedTool: Tool;
  taxRate: number;
  effectiveTaxRate: number;
  stats: Stats;
  budget: Budget;
  services: ServiceCoverage;
  notifications: Notification[];
  advisorMessages: AdvisorMessage[];
  history: HistoryPoint[];
  activePanel: 'none' | 'budget' | 'statistics' | 'advisors' | 'settings' | 'yearbook' | 'blueprint' | 'citizen';
  disastersEnabled: boolean;
  adjacentCities: AdjacentCity[];
  waterBodies: WaterBody[];
  gameVersion: number;
  cities: City[];
  /** 独立于用地性质的地名层，包含玩家划定的城区和围墙自动识别的小区。 */
  districts?: District[];
  /** 自由道路向量层（节点 + 直线/曲线边）；旧存档缺省视为无 */
  roadNet?: RoadNet;

  // === 写实化改造字段（见 ISOCITY_REALISM_PLAN.md §2） ===
  /** 统一时钟（由 tick 派生，同时持久化天气状态） */
  clock: WorldClock;
  /** 每个路段（车行道路/桥）的流量与速度状态 */
  roadStates: Record<string, RoadSegmentState>;
  /** 沿路等时圈服务节点 */
  serviceNodes: ServiceNode[];
  /** 当前出行实体（聚合人次） */
  trips: Trip[];
  /** 以店铺原点索引的实物库存、进货单和累计营业流水。 */
  inventory?: RetailInventory;
  /** 以住址和户内序号标识的急诊、救护车进度和近期病历。 */
  healthcare?: import('../realism/healthcare').Healthcare;
  /** 开发申请队列（L3 每日更新） */
  devQueue: DevApplication[];
  /** 空间化满意度（按居住地块） */
  satisfaction: ResidentSatisfaction[];
  /** 城市年鉴（每月一条） */
  yearbook: YearbookEntry[];
  /** 写实强度与单项开关 */
  realism: RealismSettings;
  /** 写实层聚合指标（供 UI/年鉴读取） */
  realismMetrics: RealismMetrics;
  /** 本地埋点计数（不上传） */
  telemetry: RealismTelemetry;
  /** 全城停车场状态与停车指标（L1 停车层每 tick 更新） */
  parking: ParkingState;
  /** 市民吐槽流（纯展示层，最新在前，上限 40 条；见 ISOCITY_CITIZEN_FEED_PLAN.md） */
  citizenFeed: CitizenPost[];
  /** 以原始地图为基准，扩缩城不会改变同一住址的身份。 */
  citizenGridOffset?: number;
  /** 本机短期事件记录。冷却不依赖列表和存档保留的帖子数。 */
  citizenFeedHistory?: Record<string, number>;
  /** 仅保存在当前本机存档内的收藏、回应和跟踪记录。 */
  citizenNotebook?: CitizenNotebook;
}

export interface SavedCityMeta {
  id: string;
  cityName: string;
  population: number;
  money: number;
  year: number;
  month: number;
  gridSize: number;
  savedAt: number;
  roomCode?: string;
}
