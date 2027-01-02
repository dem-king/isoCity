/**
 * IsoCity Building Types
 */

import { DECOR_DEFINITION_LIST, type DecorBuildingType, type FencePaths } from './decorations';
import { LANDMARK_DEFINITION_LIST, type LandmarkBuildingType } from './landmarks';
import type { DecorOrientation } from './orientation';

export type BuildingType =
  | 'empty' | 'grass' | 'water' | 'road' | 'road_oneway' | 'pedestrian_path' | 'bike_lane' | 'highway' | 'avenue' | 'cobblestone_road' | 'dirt_road' | 'road_ramp' | 'bridge' | 'rail' | 'tree'
  // 小区内部道路
  | 'community_road' | 'community_path' | 'fire_lane' | 'garage_ramp'
  // Residential
  | 'house_small' | 'house_medium' | 'mansion' | 'apartment_low' | 'apartment_high'
  // Commercial
  | 'shop_small' | 'shop_medium' | 'office_low' | 'office_high' | 'mall'
  // Industrial
  | 'factory_small' | 'factory_medium' | 'factory_large' | 'warehouse'
  // Services
  | 'police_station' | 'fire_station' | 'hospital' | 'school' | 'university'
  | 'park' | 'park_large' | 'tennis'
  // Utilities
  | 'power_plant' | 'water_tower'
  // Transportation
  | 'subway_station' | 'rail_station'
  // Special
  | 'stadium' | 'museum' | 'airport' | 'space_program' | 'city_hall' | 'amusement_park'
  // Parks (new sprite sheet)
  | 'basketball_courts' | 'playground_small' | 'playground_large'
  | 'baseball_field_small' | 'soccer_field_small' | 'football_field' | 'baseball_stadium'
  | 'community_center' | 'office_building_small' | 'swimming_pool' | 'skate_park'
  | 'mini_golf_course' | 'bleachers_field' | 'go_kart_track' | 'amphitheater'
  | 'greenhouse_garden' | 'animal_pens_farm' | 'cabin_house' | 'campground'
  | 'marina_docks_small' | 'pier_large' | 'roller_coaster_small'
  | 'community_garden' | 'pond_park' | 'park_gate' | 'mountain_lodge' | 'mountain_trailhead'
  // Services-2 sprite sheet (research / utility / industrial / military)
  | 'satellite_station' | 'research_lab' | 'data_center' | 'nuclear_plant' | 'future_city'
  | 'recycling_center' | 'logistics_center' | 'industrial_complex' | 'chemical_plant' | 'eco_factory'
  | 'sewage_treatment' | 'water_treatment' | 'water_recycling' | 'green_energy_plant' | 'desalination_plant'
  | 'military_base' | 'army_barracks' | 'tank_factory' | 'military_airport' | 'shield_dome'
  | 'prison' | 'heavy_factory' | 'construction_site' | 'aircraft_hangar' | 'high_tech_complex'
  // 摩天大楼与城市地标（独立精选包，素材来自 dense/modern/water1/new1 图集）
  | LandmarkBuildingType
  // 可放置装饰元素（水景 / 街道家具 / 景观树木 / 摊位）
  | DecorBuildingType;

export type BridgeType = 'small' | 'medium' | 'large' | 'suspension';
export type BridgeOrientation = 'ns' | 'ew';
/** 桥面承载类型：道路 / 普速铁路 / 高铁高架（无砟轨道 + 桥墩） */
export type BridgeTrackType = 'road' | 'rail' | 'hsr';

export interface Building {
  /** 自由围栏在本格内的折线，以格心为原点。缺省时沿用按格自动拼接。 */
  fencePaths?: FencePaths;
  /** 手动选址点相对逻辑地块中心的偏移。扩城、读档后仍可沿同一条街投影。 */
  streetAim?: [number, number];
  /** 手建地块的世界中心 X、Z 和正面朝向（弧度）。与地形格无关。 */
  freeLot?: [number, number, number];
  /** 以世界坐标轴区分同一交叉口上的两条街道。 */
  roadNames?: Partial<Record<'x' | 'y', string>>;
  type: BuildingType;
  level: number;
  population: number;
  jobs: number;
  powered: boolean;
  watered: boolean;
  onFire: boolean;
  fireProgress: number;
  age: number;
  constructionProgress: number;
  abandoned: boolean;
  flipped?: boolean;
  /** 直线跨水的单行道及地面匝道，桥面与引道共用绘制方向。 */
  roadDirection?: 'north' | 'south' | 'east' | 'west';
  /** 朝向敏感设施的方向：0=南北向，1=东西向；缺省时自动按相邻道路推断 */
  orientation?: DecorOrientation;
  /** 轨道等级（仅 type='rail' 有效）：缺省为普通铁路；'high_speed' 为无砟高铁专用轨道 */
  railGrade?: 'high_speed';
  /** 建筑外观风格（renderConfig 风格包 id）；缺省为原版 */
  style?: string;
  cityId?: string;
  bridgeType?: BridgeType;
  bridgeOrientation?: BridgeOrientation;
  bridgeVariant?: number;
  bridgePosition?: 'start' | 'middle' | 'end';
  bridgeIndex?: number;
  bridgeSpan?: number;
  bridgeTrackType?: BridgeTrackType;
}

export const RESIDENTIAL_BUILDINGS: BuildingType[] = ['house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high'];
export const COMMERCIAL_BUILDINGS: BuildingType[] = ['shop_small', 'shop_medium', 'office_low', 'office_high', 'mall'];
export const INDUSTRIAL_BUILDINGS: BuildingType[] = ['factory_small', 'factory_medium', 'warehouse', 'factory_large', 'factory_large'];

// 装饰元素属性由装饰目录统一生成
const DECOR_BUILDING_STATS = Object.fromEntries(
  DECOR_DEFINITION_LIST.map((definition) => [
    definition.type,
    {
      maxPop: 0,
      maxJobs: definition.maxJobs ?? 0,
      pollution: definition.pollution ?? 0,
      landValue: definition.landValue ?? 0,
    },
  ])
) as Record<DecorBuildingType, { maxPop: number; maxJobs: number; pollution: number; landValue: number }>;

// 摩天大楼/地标属性由地标目录统一生成
const LANDMARK_BUILDING_STATS = Object.fromEntries(
  LANDMARK_DEFINITION_LIST.map((definition) => [
    definition.type,
    {
      maxPop: definition.maxPop,
      maxJobs: definition.maxJobs,
      pollution: definition.pollution,
      landValue: definition.landValue,
    },
  ])
) as Record<LandmarkBuildingType, { maxPop: number; maxJobs: number; pollution: number; landValue: number }>;

export const BUILDING_STATS: Record<BuildingType, { maxPop: number; maxJobs: number; pollution: number; landValue: number }> = {
  empty: { maxPop: 0, maxJobs: 0, pollution: 0, landValue: 0 },
  grass: { maxPop: 0, maxJobs: 0, pollution: 0, landValue: 0 },
  water: { maxPop: 0, maxJobs: 0, pollution: 0, landValue: 5 },
  road: { maxPop: 0, maxJobs: 0, pollution: 2, landValue: 0 },
  road_oneway: { maxPop: 0, maxJobs: 0, pollution: 2, landValue: 0 },
  pedestrian_path: { maxPop: 0, maxJobs: 0, pollution: -3, landValue: 6 },
  bike_lane: { maxPop: 0, maxJobs: 0, pollution: -2, landValue: 4 },
  highway: { maxPop: 0, maxJobs: 0, pollution: 8, landValue: -4 },
  avenue: { maxPop: 0, maxJobs: 0, pollution: 1, landValue: 5 },
  cobblestone_road: { maxPop: 0, maxJobs: 0, pollution: -1, landValue: 6 },
  dirt_road: { maxPop: 0, maxJobs: 0, pollution: 3, landValue: -2 },
  road_ramp: { maxPop: 0, maxJobs: 0, pollution: 4, landValue: -1 },
  community_road: { maxPop: 0, maxJobs: 0, pollution: 0, landValue: 4 },
  community_path: { maxPop: 0, maxJobs: 0, pollution: -3, landValue: 8 },
  fire_lane: { maxPop: 0, maxJobs: 0, pollution: 1, landValue: 1 },
  garage_ramp: { maxPop: 0, maxJobs: 0, pollution: 1, landValue: 0 },
  bridge: { maxPop: 0, maxJobs: 0, pollution: 1, landValue: 5 },
  rail: { maxPop: 0, maxJobs: 0, pollution: 1, landValue: -2 },
  tree: { maxPop: 0, maxJobs: 0, pollution: -5, landValue: 2 },
  house_small: { maxPop: 6, maxJobs: 0, pollution: 0, landValue: 10 },
  house_medium: { maxPop: 14, maxJobs: 0, pollution: 0, landValue: 22 },
  mansion: { maxPop: 18, maxJobs: 0, pollution: 0, landValue: 60 },
  apartment_low: { maxPop: 120, maxJobs: 0, pollution: 2, landValue: 40 },
  apartment_high: { maxPop: 260, maxJobs: 0, pollution: 3, landValue: 55 },
  shop_small: { maxPop: 0, maxJobs: 10, pollution: 1, landValue: 16 },
  shop_medium: { maxPop: 0, maxJobs: 28, pollution: 2, landValue: 26 },
  office_low: { maxPop: 0, maxJobs: 90, pollution: 2, landValue: 40 },
  office_high: { maxPop: 0, maxJobs: 210, pollution: 3, landValue: 55 },
  mall: { maxPop: 0, maxJobs: 260, pollution: 6, landValue: 70 },
  factory_small: { maxPop: 0, maxJobs: 40, pollution: 15, landValue: -5 },
  factory_medium: { maxPop: 0, maxJobs: 90, pollution: 28, landValue: -10 },
  factory_large: { maxPop: 0, maxJobs: 180, pollution: 55, landValue: -18 },
  warehouse: { maxPop: 0, maxJobs: 60, pollution: 18, landValue: -6 },
  police_station: { maxPop: 0, maxJobs: 20, pollution: 0, landValue: 15 },
  fire_station: { maxPop: 0, maxJobs: 20, pollution: 0, landValue: 10 },
  hospital: { maxPop: 0, maxJobs: 80, pollution: 0, landValue: 25 },
  school: { maxPop: 0, maxJobs: 25, pollution: 0, landValue: 15 },
  university: { maxPop: 0, maxJobs: 100, pollution: 0, landValue: 35 },
  park: { maxPop: 0, maxJobs: 2, pollution: -10, landValue: 20 },
  park_large: { maxPop: 0, maxJobs: 6, pollution: -25, landValue: 50 },
  tennis: { maxPop: 0, maxJobs: 1, pollution: -5, landValue: 15 },
  power_plant: { maxPop: 0, maxJobs: 30, pollution: 30, landValue: -20 },
  water_tower: { maxPop: 0, maxJobs: 5, pollution: 0, landValue: 5 },
  stadium: { maxPop: 0, maxJobs: 50, pollution: 5, landValue: 40 },
  museum: { maxPop: 0, maxJobs: 40, pollution: 0, landValue: 45 },
  airport: { maxPop: 0, maxJobs: 200, pollution: 20, landValue: 50 },
  space_program: { maxPop: 0, maxJobs: 150, pollution: 5, landValue: 80 },
  subway_station: { maxPop: 0, maxJobs: 15, pollution: 0, landValue: 25 },
  rail_station: { maxPop: 0, maxJobs: 25, pollution: 2, landValue: 20 },
  city_hall: { maxPop: 0, maxJobs: 60, pollution: 0, landValue: 50 },
  amusement_park: { maxPop: 0, maxJobs: 100, pollution: 8, landValue: 60 },
  basketball_courts: { maxPop: 0, maxJobs: 2, pollution: -3, landValue: 12 },
  playground_small: { maxPop: 0, maxJobs: 1, pollution: -5, landValue: 15 },
  playground_large: { maxPop: 0, maxJobs: 2, pollution: -8, landValue: 18 },
  baseball_field_small: { maxPop: 0, maxJobs: 4, pollution: -10, landValue: 25 },
  soccer_field_small: { maxPop: 0, maxJobs: 2, pollution: -5, landValue: 15 },
  football_field: { maxPop: 0, maxJobs: 8, pollution: -8, landValue: 30 },
  baseball_stadium: { maxPop: 0, maxJobs: 60, pollution: 5, landValue: 45 },
  community_center: { maxPop: 0, maxJobs: 10, pollution: 0, landValue: 20 },
  office_building_small: { maxPop: 0, maxJobs: 25, pollution: 1, landValue: 22 },
  swimming_pool: { maxPop: 0, maxJobs: 5, pollution: -5, landValue: 18 },
  skate_park: { maxPop: 0, maxJobs: 2, pollution: -3, landValue: 12 },
  mini_golf_course: { maxPop: 0, maxJobs: 6, pollution: -8, landValue: 22 },
  bleachers_field: { maxPop: 0, maxJobs: 3, pollution: -5, landValue: 15 },
  go_kart_track: { maxPop: 0, maxJobs: 10, pollution: 5, landValue: 20 },
  amphitheater: { maxPop: 0, maxJobs: 15, pollution: -5, landValue: 35 },
  greenhouse_garden: { maxPop: 0, maxJobs: 8, pollution: -15, landValue: 28 },
  animal_pens_farm: { maxPop: 0, maxJobs: 4, pollution: 2, landValue: 10 },
  cabin_house: { maxPop: 4, maxJobs: 0, pollution: -3, landValue: 15 },
  campground: { maxPop: 0, maxJobs: 3, pollution: -8, landValue: 12 },
  marina_docks_small: { maxPop: 0, maxJobs: 8, pollution: 2, landValue: 25 },
  pier_large: { maxPop: 0, maxJobs: 12, pollution: 1, landValue: 30 },
  roller_coaster_small: { maxPop: 0, maxJobs: 20, pollution: 3, landValue: 40 },
  community_garden: { maxPop: 0, maxJobs: 2, pollution: -12, landValue: 18 },
  pond_park: { maxPop: 0, maxJobs: 2, pollution: -15, landValue: 22 },
  park_gate: { maxPop: 0, maxJobs: 1, pollution: -2, landValue: 8 },
  mountain_lodge: { maxPop: 0, maxJobs: 15, pollution: -5, landValue: 35 },
  mountain_trailhead: { maxPop: 0, maxJobs: 2, pollution: -10, landValue: 15 },
  satellite_station: { maxPop: 0, maxJobs: 30, pollution: 0, landValue: 25 },
  research_lab: { maxPop: 0, maxJobs: 70, pollution: 0, landValue: 40 },
  data_center: { maxPop: 0, maxJobs: 90, pollution: 2, landValue: 45 },
  nuclear_plant: { maxPop: 0, maxJobs: 120, pollution: 12, landValue: -5 },
  future_city: { maxPop: 0, maxJobs: 180, pollution: 2, landValue: 90 },
  recycling_center: { maxPop: 0, maxJobs: 35, pollution: -8, landValue: 15 },
  logistics_center: { maxPop: 0, maxJobs: 80, pollution: 8, landValue: 10 },
  industrial_complex: { maxPop: 0, maxJobs: 140, pollution: 25, landValue: -8 },
  chemical_plant: { maxPop: 0, maxJobs: 110, pollution: 45, landValue: -20 },
  eco_factory: { maxPop: 0, maxJobs: 95, pollution: 5, landValue: 20 },
  sewage_treatment: { maxPop: 0, maxJobs: 25, pollution: 4, landValue: -5 },
  water_treatment: { maxPop: 0, maxJobs: 25, pollution: 0, landValue: 15 },
  water_recycling: { maxPop: 0, maxJobs: 20, pollution: -5, landValue: 18 },
  green_energy_plant: { maxPop: 0, maxJobs: 60, pollution: -15, landValue: 30 },
  desalination_plant: { maxPop: 0, maxJobs: 55, pollution: 5, landValue: 20 },
  military_base: { maxPop: 0, maxJobs: 120, pollution: 5, landValue: 10 },
  army_barracks: { maxPop: 0, maxJobs: 60, pollution: 2, landValue: 5 },
  tank_factory: { maxPop: 0, maxJobs: 150, pollution: 30, landValue: -12 },
  military_airport: { maxPop: 0, maxJobs: 140, pollution: 15, landValue: 15 },
  shield_dome: { maxPop: 0, maxJobs: 100, pollution: 0, landValue: 70 },
  prison: { maxPop: 0, maxJobs: 80, pollution: 5, landValue: -10 },
  heavy_factory: { maxPop: 0, maxJobs: 160, pollution: 40, landValue: -15 },
  construction_site: { maxPop: 0, maxJobs: 40, pollution: 12, landValue: -5 },
  aircraft_hangar: { maxPop: 0, maxJobs: 90, pollution: 10, landValue: 15 },
  high_tech_complex: { maxPop: 0, maxJobs: 200, pollution: 0, landValue: 85 },
  ...DECOR_BUILDING_STATS,
  ...LANDMARK_BUILDING_STATS,
};
