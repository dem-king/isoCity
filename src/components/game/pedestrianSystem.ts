import { siteTile } from '@/games/isocity/freeBuildings';
import { startCounter, stepCounter } from './roam/assetPacks/streets/residents';
import { transportVisits } from './roam/assetPacks/transport/access';
/**
 * Dynamic Pedestrian System
 * 
 * Manages pedestrian behaviors including:
 * - Walking to destinations
 * - Entering and exiting buildings
 * - Participating in recreational activities
 * - Socializing with other pedestrians
 * - Varying activities based on building type
 */

import { Tile, BuildingType } from '@/types/game';
import type { RoadNet } from '@/games/isocity/roadNet/types';
import { isRetail, requestedSku, type Checkout } from '@/games/isocity/inventory';
import { homeLiftSeconds } from './roam/elevator';
import { advanceRoadProgress, resolveRouteTraversal } from './freeRoadVehiclePath';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';
import { getLandmarkToolsByCategory, LANDMARK_RECREATION, LANDMARK_VISITOR_TYPES } from '@/games/isocity/types/landmarks';
import { SCHOOL_BUILDING_TYPES, isSchoolBuildingType } from '@/games/isocity/types/education';
import { getPedestrianDestinationType } from './gridFinders';
import { departureSide, entranceAccess, entranceKind } from './entrances';
import { DOOR_WALK_SECONDS, isCustomer, staySecondsForPurpose } from './cityLife/visit';
import {
  Pedestrian,
  PedestrianActivity,
  PedestrianDestType,
  CarDirection,
} from './types';
import {
  PEDESTRIAN_SKIN_COLORS,
  PEDESTRIAN_SHIRT_COLORS,
  PEDESTRIAN_PANTS_COLORS,
  PEDESTRIAN_HAT_COLORS,
  PEDESTRIAN_BUILDING_ENTER_TIME,
  PEDESTRIAN_APPROACH_TIME,
  PEDESTRIAN_MIN_ACTIVITY_TIME,
  PEDESTRIAN_MAX_ACTIVITY_TIME,
  PEDESTRIAN_BUILDING_MIN_TIME,
  PEDESTRIAN_BUILDING_MAX_TIME,
  PEDESTRIAN_SOCIAL_CHANCE,
  PEDESTRIAN_SOCIAL_DURATION,
  PEDESTRIAN_DOG_CHANCE,
  PEDESTRIAN_BAG_CHANCE,
  PEDESTRIAN_HAT_CHANCE,
  PEDESTRIAN_IDLE_CHANCE,
  PEDESTRIAN_BEACH_MIN_TIME,
  PEDESTRIAN_BEACH_MAX_TIME,
  PEDESTRIAN_BEACH_SWIM_CHANCE,
  PEDESTRIAN_MAT_COLORS,
} from './constants';
import {
  isTraversableTileForMode,
  findPathForMode,
  getDirectionToTile,
  findNearestTileForMode,
} from './utils';
import type { Weather } from '@/games/isocity/types/realism';
import {
  activityAllowedInWeather,
  beachAllowedInWeather,
  isWetWeather,
  pedestrianWeatherSpeedFactor,
  pickWeatherSuitableActivity,
  shouldAbandonOutdoorTrip,
} from './pedestrianWeather';
import { extraActivities, leaveVenue, reserveVisit, startVisit, visitTicket } from './roam/assetPacks/recreation/schedule';

// Pedestrians walk on pedestrian paths, bike lanes, cobblestone streets and regular sidewalks,
// preferring slow roads via weighted pathfinding, and avoiding highways / ramps.
const isRoadTile = (grid: Tile[][], size: number, x: number, y: number) =>
  isTraversableTileForMode(grid, size, x, y, 'pedestrian');
const findPathOnRoads = (
  grid: Tile[][],
  size: number,
  startX: number,
  startY: number,
  targetX: number,
  targetY: number
) => findPathForMode(grid, size, startX, startY, targetX, targetY, 'pedestrian');
const findNearestRoadToBuilding = (
  grid: Tile[][],
  size: number,
  x: number,
  y: number
) => findNearestTileForMode(grid, size, x, y, 'pedestrian');

// 可作为休闲目的地的装饰元素（水景、滨水设施与景观树木）
const DECOR_RECREATION_BUILDINGS: BuildingType[] = [
  ...getDecorToolsByCategory('water'),
  ...getDecorToolsByCategory('waterfront'),
  ...getDecorToolsByCategory('nature'),
  // 小区里的休闲设施（不含门禁/道闸/围墙等通行构筑物）
  'community_plot', 'fitness_equipment', 'kids_slide', 'community_pavilion', 'pet_corner', 'half_basketball',
  'parcel_station', 'parcel_lockers',
];

// Building types that are recreational (pedestrians do activities here)
const RECREATION_BUILDINGS: BuildingType[] = [
  ...Object.keys(extraActivities) as BuildingType[],
  'park', 'park_large', 'tennis', 'basketball_courts', 'playground_small',
  'playground_large', 'baseball_field_small', 'soccer_field_small',
  'football_field', 'baseball_stadium', 'swimming_pool', 'skate_park',
  'mini_golf_course', 'bleachers_field', 'community_garden', 'pond_park',
  'amphitheater', 'community_center', 'campground', 'marina_docks_small',
  'pier_large', 'amusement_park', 'stadium', 'museum',
  ...DECOR_RECREATION_BUILDINGS,
  ...LANDMARK_RECREATION,
];

// Buildings pedestrians can enter and spend time inside
const ENTERABLE_BUILDINGS: BuildingType[] = [
  'shop_small', 'shop_medium', 'office_low', 'office_high', 'mall',
  ...(SCHOOL_BUILDING_TYPES as BuildingType[]), 'hospital', 'museum', 'community_center',
  'factory_small', 'factory_medium', 'factory_large', 'warehouse',
  'police_station', 'fire_station', 'city_hall', 'rail_station',
  'subway_station', 'mountain_lodge',
  // 机场航站楼：乘机出行/进城游客进出港
  'airport',
  // 文化场馆与访客类地标：行人可进入参观/办事并逗留一段时间
  ...LANDMARK_VISITOR_TYPES,
];

// Shop buildings where pedestrians visibly approach and shop
const SHOP_BUILDINGS: BuildingType[] = [
  'shop_small', 'shop_medium', 'mall',
  ...getLandmarkToolsByCategory('commercial').filter(type => type !== 'glass_office' && type !== 'pool_resort'),
  'farmers_market', ...getDecorToolsByCategory('vendor'),
];

// Map building types to possible activities
// IMPORTANT: Sports activities (basketball, tennis, soccer, baseball) should ONLY
// appear at their dedicated facilities, not at regular parks
const BUILDING_ACTIVITIES: Partial<Record<BuildingType, PedestrianActivity[]>> = {
  // Sports - ONLY at dedicated facilities
  'basketball_courts': ['playing_basketball', 'watching_game'],
  'tennis': ['playing_tennis', 'watching_game'],
  'soccer_field_small': ['playing_soccer', 'watching_game'],
  'baseball_field_small': ['playing_baseball', 'watching_game'],
  'football_field': ['playing_soccer', 'watching_game'],
  'baseball_stadium': ['watching_game', 'sitting_bench'],
  'stadium': ['watching_game', 'sitting_bench'],
  'bleachers_field': ['watching_game', 'sitting_bench'],
  
  // Recreation facilities
  'swimming_pool': ['swimming'],
  'skate_park': ['skateboarding', 'watching_game'],
  'playground_small': ['playground'],
  'playground_large': ['playground', 'sitting_bench'],
  
  // Parks and relaxation - NO ball sports here
  'park': ['sitting_bench', 'picnicking', 'walking_dog'],
  'park_large': ['sitting_bench', 'picnicking', 'walking_dog'],
  'community_garden': ['sitting_bench', 'picnicking'],
  'pond_park': ['sitting_bench', 'picnicking', 'walking_dog'],
  'dune_beach': ['picnicking', 'walking_dog'],
  'weathered_pier': ['sitting_bench'],
  'campground': ['sitting_bench', 'picnicking'],
  'amphitheater': ['watching_game', 'sitting_bench'],
  
  // Waterfront
  'marina_docks_small': ['sitting_bench', 'walking_dog'],
  'pier_large': ['sitting_bench', 'walking_dog'],
  
  // Indoor activities (for when exiting)
  'shop_small': ['shopping'],
  'shop_medium': ['shopping'],
  'mall': ['shopping'],
  'office_low': ['working'],
  'office_high': ['working'],
  'office_building_small': ['working'],
  'factory_small': ['working'],
  'factory_medium': ['working'],
  'factory_large': ['working'],
  'warehouse': ['working'],
  'school': ['studying'],
  'university': ['studying'],
  'museum': ['watching_game', 'sitting_bench'],
  'community_center': ['sitting_bench', 'watching_game'],
};

// 装饰类休闲目的地（喷泉/池塘/花境/特色树等）：散步、小坐、野餐
for (const decorType of DECOR_RECREATION_BUILDINGS) {
  BUILDING_ACTIVITIES[decorType] = ['sitting_bench', 'picnicking', 'walking_dog'];
}

Object.assign(BUILDING_ACTIVITIES, extraActivities);

// 新增学校类建筑同样以学习为主；公共图书馆是安静阅读/自习的社会教育场所
for (const schoolType of SCHOOL_BUILDING_TYPES) {
  BUILDING_ACTIVITIES[schoolType as BuildingType] = ['studying'];
}
BUILDING_ACTIVITIES.public_library = ['studying'];

// 小区设施按真实用途分配行为，让居民"玩"得对味
const COMMUNITY_ACTIVITIES: Partial<Record<BuildingType, PedestrianActivity[]>> = {
  fitness_equipment: ['jogging'],
  kids_slide: ['playground'],
  half_basketball: ['playing_basketball'],
  pet_corner: ['walking_dog'],
  community_pavilion: ['sitting_bench'],
  community_plot: ['picnicking'],
  parcel_station: ['shopping'],
  parcel_lockers: ['shopping'],
};
for (const [type, activities] of Object.entries(COMMUNITY_ACTIVITIES)) {
  if (activities) BUILDING_ACTIVITIES[type as BuildingType] = activities;
}

// Activities that require the pedestrian to have a ball
const BALL_ACTIVITIES: PedestrianActivity[] = [
  'playing_basketball', 'playing_tennis', 'playing_soccer', 'playing_baseball'
];

/**
 * Get a random activity for a building type
 */
export function getActivityForBuilding(buildingType: BuildingType): PedestrianActivity {
  const activities = BUILDING_ACTIVITIES[buildingType];
  if (activities && activities.length > 0) {
    return activities[Math.floor(Math.random() * activities.length)];
  }
  return 'none';
}

/**
 * 按当前天气挑一个该建筑还能进行的活动；全都不合适时返回 null。
 * 例如雨天的公园（长椅/野餐/遛狗全部停摆）返回 null，泳池在热浪天仍返回 swimming。
 */
export function getWeatherSuitableActivity(
  buildingType: BuildingType,
  weather: Weather
): PedestrianActivity | null {
  return pickWeatherSuitableActivity(BUILDING_ACTIVITIES[buildingType], weather);
}

/**
 * Check if a building type is recreational
 */
export function isRecreationalBuilding(buildingType: BuildingType): boolean {
  return RECREATION_BUILDINGS.includes(buildingType);
}

/**
 * Check if a building type can be entered by pedestrians
 */
export function canPedestrianEnterBuilding(buildingType: BuildingType): boolean {
  return ENTERABLE_BUILDINGS.includes(buildingType);
}

/**
 * Check if a building type is a shop (visible approach/shopping)
 */
export function isShopBuilding(buildingType: BuildingType): boolean {
  return isRetail(buildingType) || SHOP_BUILDINGS.includes(buildingType);
}

/**
 * Generate random activity position offset within a tile
 * Spread pedestrians out within the tile bounds
 */
export function getRandomActivityOffset(): { x: number; y: number } {
  // Random offset to spread pedestrians within tile (stays inside diamond)
  return {
    x: (Math.random() - 0.5) * 20,
    y: (Math.random() - 0.5) * 10,
  };
}

/**
 * Create a new pedestrian with full properties
 */
export function createPedestrian(
  id: number,
  homeX: number,
  homeY: number,
  destX: number,
  destY: number,
  destType: PedestrianDestType,
  path: { x: number; y: number }[],
  startIndex: number,
  direction: CarDirection
): Pedestrian {
  const hasDog = destType === 'park' && Math.random() < PEDESTRIAN_DOG_CHANCE;
  const hasBag = destType === 'school' ||
    ((destType === 'commercial' || destType === 'industrial') && Math.random() < PEDESTRIAN_BAG_CHANCE);
  const hasHat = Math.random() < PEDESTRIAN_HAT_CHANCE;
  
  const startTile = path[startIndex];
  
  return {
    id,
    tileX: startTile.x,
    tileY: startTile.y,
    direction,
    progress: Math.random(),
    speed: 0.12 + Math.random() * 0.08,
    age: 0,
    maxAge: 120 + Math.random() * 180, // 2-5 minutes lifespan
    skinColor: PEDESTRIAN_SKIN_COLORS[Math.floor(Math.random() * PEDESTRIAN_SKIN_COLORS.length)],
    shirtColor: PEDESTRIAN_SHIRT_COLORS[Math.floor(Math.random() * PEDESTRIAN_SHIRT_COLORS.length)],
    pantsColor: PEDESTRIAN_PANTS_COLORS[Math.floor(Math.random() * PEDESTRIAN_PANTS_COLORS.length)],
    hasHat,
    hatColor: hasHat ? PEDESTRIAN_HAT_COLORS[Math.floor(Math.random() * PEDESTRIAN_HAT_COLORS.length)] : '#000000',
    walkOffset: Math.random() * Math.PI * 2,
    sidewalkSide: Math.random() < 0.5 ? 'left' : 'right',
    destType,
    homeX,
    homeY,
    destX,
    destY,
    returningHome: false,
    path,
    pathIndex: startIndex,
    // New behavioral properties
    state: 'walking',
    activity: 'none',
    activityProgress: 0,
    activityDuration: 0,
    buildingEntryProgress: 0,
    socialTarget: null,
    activityOffsetX: 0,
    activityOffsetY: 0,
    activityAnimTimer: Math.random() * Math.PI * 2,
    hasBall: false,
    hasDog,
    hasBag,
    // Beach properties
    hasBeachMat: false,
    matColor: PEDESTRIAN_MAT_COLORS[Math.floor(Math.random() * PEDESTRIAN_MAT_COLORS.length)],
    beachTileX: -1,
    beachTileY: -1,
    beachEdge: null,
  };
}

/**
 * 让行人从 (fromX, fromY) 立刻动身回家：重置活动状态并改走返程路径。
 * keepProgress=true 用于半路折返：保留当前格内进度，视觉上不掉头跳变。
 * 找不到返程路径时只标记 returningHome，下一帧由 walking 状态自然回收。
 */
export function sendPedestrianHome(
  ped: Pedestrian,
  grid: Tile[][],
  gridSize: number,
  fromX: number,
  fromY: number,
  keepProgress = false
): boolean {
  ped.hasBall = false;
  ped.hasBeachMat = false;
  ped.beachEdge = null;
  ped.socialTarget = null;
  ped.activity = 'none';
  ped.activityOffsetX = 0;
  ped.activityOffsetY = 0;

  const arriving = ped.direction;
  const outdoor = ped.state === 'at_recreation' && visitTicket(ped);
  if (setWalkHome(ped, grid, gridSize, fromX, fromY, keepProgress)) {
    if (outdoor) leaveVenue(ped, arriving);
    return true;
  }

  // 无路可走：把路径收成当前格，下一帧 updateWalkingState 会判定到家并回收
  ped.path = [{ x: ped.tileX, y: ped.tileY }];
  ped.pathIndex = 0;
  ped.state = 'walking';
  ped.returningHome = true;
  return false;
}

/** 离店前就规划好返程，让出门动画末端与下一段人行道的方向、位置一致。 */
function setWalkHome(
  ped: Pedestrian,
  grid: Tile[][],
  gridSize: number,
  fromX: number,
  fromY: number,
  keepProgress = false
): boolean {
  const homeType = siteTile(grid, ped.homeX, ped.homeY)?.building.type;
  const home = homeType && entranceKind(homeType)
    ? entranceAccess(grid, ped.homeX, ped.homeY)
    : { x: ped.homeX, y: ped.homeY };
  if (!home) return false;
  const returnPath = findPathOnRoads(grid, gridSize, fromX, fromY, home.x, home.y);
  if (returnPath && returnPath.length > 0) {
    ped.path = returnPath;
    ped.pathIndex = 0;
    ped.progress = keepProgress ? Math.min(Math.max(ped.progress, 0), 0.9) : 0;
    ped.tileX = returnPath[0].x;
    ped.tileY = returnPath[0].y;
    ped.state = 'walking';
    ped.returningHome = true;
    if (ped.journey) {
      ped.journey.leg = 'inbound';
      ped.journey.walkTo = 'home';
    }
    if (returnPath.length > 1) {
      const nextTile = returnPath[1];
      const dir = getDirectionToTile(returnPath[0].x, returnPath[0].y, nextTile.x, nextTile.y);
      if (dir) ped.direction = dir;
    }
    return true;
  }

  return false;
}

/**
 * 返程走到路的尽头（家附近）：从人行道走到家门口 → 进门淡出 → 回收。
 * 家被拆掉、或人已经不在家附近（例如无路可走被兜底回收）时返回 false 直接移除。
 */
export function beginHomeEntry(ped: Pedestrian, grid: Tile[][], gridSize: number): boolean {
  const homeTile = siteTile(grid, ped.homeX, ped.homeY);
  const homeType = homeTile?.building.type;
  if (!homeType || homeType === 'grass' || homeType === 'empty') {
    return false;
  }
  if (entranceKind(homeType)) {
    const door = entranceAccess(grid, ped.homeX, ped.homeY);
    if (!door) return false;
    // 路网可能在途中被编辑，不能从旧路口直接插值穿过邻居。
    if (ped.tileX !== door.x || ped.tileY !== door.y) {
      return setWalkHome(ped, grid, gridSize, ped.tileX, ped.tileY);
    }
  } else if (Math.abs(ped.tileX - ped.homeX) + Math.abs(ped.tileY - ped.homeY) > 6) {
    return false;
  }
  ped.state = 'approaching_home';
  ped.activity = 'none';
  ped.socialTarget = null;
  ped.activityOffsetX = 0;
  ped.activityOffsetY = 0;
  // 绘制层用 dest 作为「门」的位置：走到家门口再进门淡出
  ped.destX = ped.homeX;
  ped.destY = ped.homeY;
  ped.buildingEntryProgress = 0;
  return true;
}

/**
 * 从人行道走向自家门口（与进店动线一致），走到门口后切入 entering_building 淡出。
 */
function updateHomeApproach(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  weather: Weather
): boolean {
  ped.walkOffset += delta * 6;
  ped.buildingEntryProgress +=
    delta * speedMultiplier * pedestrianWeatherSpeedFactor(weather) / PEDESTRIAN_APPROACH_TIME;
  if (ped.buildingEntryProgress >= 1) {
    ped.state = 'entering_building';
    ped.buildingEntryProgress = 0;
  }
  return true;
}

/**
 * Determine what should happen when pedestrian arrives at destination
 */
export function handleArrivalAtDestination(
  ped: Pedestrian,
  grid: Tile[][],
  gridSize: number,
  weather: Weather = 'clear'
): void {
  const tile = siteTile(grid, ped.destX, ped.destY);
  if (!tile) return;
  
  const buildingType = tile.building.type;
  if (transportVisits.has(buildingType)) {
    ped.state = 'at_recreation';
    ped.activity = buildingType === 'airport' || buildingType === 'bus_terminal' ? 'working' : 'sitting_bench';
    ped.activityDuration = buildingType === 'airport' ? 150 : 24;
    ped.activityProgress = ped.buildingEntryProgress = 0;
    if (buildingType === 'waterfront_cafe') startVisit(ped, buildingType);
    ped.sailed = false;
    return;
  }
  const kind = entranceKind(buildingType);
  if (ped.journey && kind === 'civic') {
    const { purpose } = ped.journey;
    const pupil = purpose === 'school';
    ped.activity = purpose === 'work' ? 'working' : pupil || buildingType === 'public_library'
      ? 'studying' : 'sitting_bench';
    if (pupil) ped.hasBag = true;
    ped.state = 'entering_building';
    ped.buildingEntryProgress = 0;
    ped.activityProgress = 0;
    ped.activityDuration = staySecondsForPurpose(purpose);
    return;
  }
  // 露天摊位、农夫市集和百货没有独立室内模型，也要在原地完成停留和结账。
  if (ped.journey && ((kind && kind !== 'home') || isRetail(buildingType))) {
    const work = ped.journey.purpose === 'work' || kind === 'office';
    ped.activity = work ? 'working' : kind === 'restaurant' ? 'dining' : 'shopping';
    ped.state = isCustomer(ped) ? 'approaching_shop' : 'entering_building';
    ped.buildingEntryProgress = 0;
    ped.activityProgress = 0;
    ped.activityDuration = staySecondsForPurpose(ped.journey.purpose);
    startCounter(ped, tile.building);
    ped.activityOffsetX = 0;
    ped.activityOffsetY = 0;
    return;
  }

  // Ambient pupils without a directed trip can still use the outdoor grounds.
  if (ped.destType === 'school' && isSchoolBuildingType(buildingType)) {
    if (isWetWeather(weather)) {
      // 雨雪天不在操场逗留：学生直接进教学楼，等雨停的时段过去再回家
      ped.state = 'entering_building';
      ped.buildingEntryProgress = 0;
      ped.activity = 'studying';
      ped.activityDuration = PEDESTRIAN_BUILDING_MIN_TIME +
        Math.random() * (PEDESTRIAN_BUILDING_MAX_TIME - PEDESTRIAN_BUILDING_MIN_TIME);
      ped.hasBag = true; // backpack
      return;
    }
    ped.state = 'at_recreation';
    ped.activity = 'studying';
    ped.activityProgress = 0;
    // School day lasts a while so a cluster of students builds up
    ped.activityDuration = (PEDESTRIAN_MIN_ACTIVITY_TIME + PEDESTRIAN_MAX_ACTIVITY_TIME) * 0.5;
    const offset = getRandomActivityOffset();
    ped.activityOffsetX = offset.x;
    ped.activityOffsetY = offset.y;
    ped.hasBag = true; // backpack
    return;
  }
  
  // Check if this is a recreational area
  if (isRecreationalBuilding(buildingType)) {
    // 按天气筛选活动：雨雪天球场/野餐/游乐设施停摆，热浪天只剩泳池和沙滩
    const activity = getWeatherSuitableActivity(buildingType, weather);
    if (!activity) {
      if (canPedestrianEnterBuilding(buildingType)) {
        // 博物馆、社区中心这类能进楼的场所：改成进馆避雨/避暑
        ped.state = 'entering_building';
        ped.buildingEntryProgress = 0;
        ped.activity = getActivityForBuilding(buildingType);
        ped.activityDuration = PEDESTRIAN_BUILDING_MIN_TIME +
          Math.random() * (PEDESTRIAN_BUILDING_MAX_TIME - PEDESTRIAN_BUILDING_MIN_TIME);
        return;
      }
      // 露天公园/球场：白跑一趟，直接转身回家
      sendPedestrianHome(ped, grid, gridSize, ped.destX, ped.destY);
      return;
    }
    // Start a recreational activity
    ped.state = 'at_recreation';
    ped.activity = activity;
    ped.activityProgress = 0;
    ped.activityDuration = PEDESTRIAN_MIN_ACTIVITY_TIME + 
      Math.random() * (PEDESTRIAN_MAX_ACTIVITY_TIME - PEDESTRIAN_MIN_ACTIVITY_TIME);
    
    startVisit(ped, buildingType);
    // Set up position within the activity area
    const offset = getRandomActivityOffset();
    ped.activityOffsetX = offset.x;
    ped.activityOffsetY = offset.y;
    
    // Give them a ball if doing ball sports
    if (BALL_ACTIVITIES.includes(activity)) {
      ped.hasBall = true;
    }
  }
  // Check if this is a shop - use visible approaching state
  else if (isShopBuilding(buildingType)) {
    // Start approaching the shop entrance (visible queuing)
    ped.state = 'approaching_shop';
    ped.buildingEntryProgress = 0;
    ped.activityDuration = PEDESTRIAN_BUILDING_MIN_TIME + 
      Math.random() * (PEDESTRIAN_BUILDING_MAX_TIME - PEDESTRIAN_BUILDING_MIN_TIME);
    
    // Position at the shop entrance
    const offset = getRandomActivityOffset();
    ped.activityOffsetX = offset.x * 0.5; // Smaller offset to stay near entrance
    ped.activityOffsetY = offset.y * 0.3;
    
    // Set activity to shopping
    ped.activity = 'shopping';
  }
  // Check if this is an enterable building (non-shop)
  else if (canPedestrianEnterBuilding(buildingType)) {
    // Start entering the building
    ped.state = 'entering_building';
    ped.buildingEntryProgress = 0;
    ped.activityDuration = PEDESTRIAN_BUILDING_MIN_TIME + 
      Math.random() * (PEDESTRIAN_BUILDING_MAX_TIME - PEDESTRIAN_BUILDING_MIN_TIME);
    
    // Set activity based on building type
    ped.activity = getActivityForBuilding(buildingType);
  }
  // Otherwise just turn around and go home
  else {
    sendPedestrianHome(ped, grid, gridSize, ped.tileX, ped.tileY);
  }
}

/**
 * Update a pedestrian's state machine
 */
export function updatePedestrianState(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  grid: Tile[][],
  gridSize: number,
  allPedestrians: Pedestrian[],
  weather: Weather = 'clear',
  roadNet?: RoadNet,
  checkout?: Checkout
): boolean {
  if (speedMultiplier <= 0) return true;
  // Update age：超过 maxAge 不再原地删除，而是「收工回家」——各状态会改道回家，
  // 走到家门口进门淡出后才回收，路上不会再凭空消失。
  ped.age += delta;
  
  // Update activity animation timer
  ped.activityAnimTimer += delta * 4;
  if (ped.state === 'approaching_shop' || ped.state === 'entering_building') {
    stepCounter(ped, grid, allPedestrians, delta * speedMultiplier);
  }
  
  switch (ped.state) {
    case 'walking':
      return updateWalkingState(ped, delta, speedMultiplier, grid, gridSize, allPedestrians, weather, roadNet);

    case 'exiting_door':
      return updateExitingDoorState(ped, delta, speedMultiplier, weather, grid);

    case 'waiting_transit':
    case 'boarding_transit':
    case 'inside_transit':
    case 'alighting_transit':
      if (ped.vehicleHandoff && (ped.state === 'boarding_transit' || ped.state === 'alighting_transit')) {
        ped.walkOffset += delta * 10 * speedMultiplier;
      }
      // 候车、上下车与乘车途中由城市生活调度器逐帧推进（见 cityLife/useCityLife）
      return true;
    
    case 'approaching_shop':
    case 'leaving_shop':
      return updateShopWalk(ped, delta, speedMultiplier, weather);

    case 'approaching_home':
      return updateHomeApproach(ped, delta, speedMultiplier, weather);
    
    case 'entering_building':
      return updateEnteringBuildingState(ped, delta, speedMultiplier, allPedestrians, grid);
    
    case 'inside_building':
      return updateInsideBuildingState(ped, delta, speedMultiplier, grid, gridSize, allPedestrians, checkout);
    
    case 'exiting_building':
      return updateExitingBuildingState(ped, delta, speedMultiplier, grid, gridSize, weather);
    
    case 'at_recreation':
      if (!reserveVisit(ped, siteTile(grid, ped.destX, ped.destY)?.building, allPedestrians)) {
        if (ped.journey?.pocketed) return false;
        return sendPedestrianHome(ped, grid, gridSize, ped.tileX, ped.tileY);
      }
      return updateRecreationState(ped, delta, speedMultiplier, grid, gridSize, weather);
    
    case 'at_beach':
      return updateBeachState(ped, delta, speedMultiplier, grid, gridSize, weather);
    
    case 'idle':
      return updateIdleState(ped, delta, speedMultiplier, weather);
    
    case 'socializing':
      return updateSocializingState(ped, delta, speedMultiplier, allPedestrians, weather);
    
    default:
      return true;
  }
}

/**
 * 步行到达路径终点：按出行计划决定下一步：
 *  - 回家 → 走到家门口进门淡出；
 *  - 去公交站 → 在站台站定候车（等车/上车由调度器接管）；
 *  - 去轨道站/机场 → 进站淡出（调度器推进 boarding_transit → inside_transit）；
 *  - 到最终目的地 → 交由目的地行为处理（进店/进楼/在公园活动）。
 */
function handleWalkPathEnd(
  ped: Pedestrian,
  grid: Tile[][],
  gridSize: number,
  weather: Weather
): boolean {
  ped.progress = 0;
  if (ped.returningHome) return beginHomeEntry(ped, grid, gridSize);
  const walkTo = ped.journey?.walkTo;
  if (walkTo === 'vehicle') {
    ped.state = 'boarding_transit';
    ped.buildingEntryProgress = 0;
    return true;
  }
  if (walkTo === 'stop') {
    ped.state = 'waiting_transit';
    ped.accessTime = 0;
    const t = { x: ped.tileX, y: ped.tileY };
    ped.path = [t, { x: t.x, y: t.y }];
    ped.pathIndex = 0;
    ped.progress = 0;
    ped.walkOffset = 0;
    return true;
  }
  if (walkTo === 'station') {
    // 进站候车：在站台/站厅站定等待真实列车到站（调度器匹配到停靠列车后再上车）
    ped.state = 'waiting_transit';
    ped.accessTime = 0;
    const t = { x: ped.tileX, y: ped.tileY };
    ped.path = [t, { x: t.x, y: t.y }];
    ped.pathIndex = 0;
    ped.progress = 0;
    ped.walkOffset = 0;
    return true;
  }
  const type = siteTile(grid, ped.destX, ped.destY)?.building.type;
  if (ped.journey && type && entranceKind(type)) {
    const door = entranceAccess(grid, ped.destX, ped.destY);
    if (!door) return sendPedestrianHome(ped, grid, gridSize, ped.tileX, ped.tileY);
    if (door.x !== ped.tileX || door.y !== ped.tileY) {
      const path = findPathOnRoads(grid, gridSize, ped.tileX, ped.tileY, door.x, door.y);
      if (!path || path.length < 2) return sendPedestrianHome(ped, grid, gridSize, ped.tileX, ped.tileY);
      ped.path = path;
      ped.pathIndex = 0;
      ped.direction = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y) ?? ped.direction;
      return true;
    }
  }
  handleArrivalAtDestination(ped, grid, gridSize, weather);
  return true;
}

/**
 * 从门口走出来：buildingEntryProgress 由 1 → 0（透明度 0 → 1），
 * 走到门口外后回到 walking 状态，沿出门前就规划好的步行路径继续走。
 */
function updateExitingDoorState(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  weather: Weather,
  grid: Tile[][]
): boolean {
  ped.walkOffset += delta * 6;
  const x = ped.doorX ?? ped.homeX, y = ped.doorY ?? ped.homeY;
  const building = siteTile(grid, x, y)?.building;
  const door = x === ped.homeX && y === ped.homeY && building;
  const lift = door ? homeLiftSeconds(door.type) : 0;
  const duration = building?.type === 'airport' ? 10 : DOOR_WALK_SECONDS + lift;
  const usingLift = (1 - ped.buildingEntryProgress) * duration < lift;
  ped.buildingEntryProgress = Math.max(
    0,
    ped.buildingEntryProgress -
      delta * speedMultiplier * (usingLift ? 1 : pedestrianWeatherSpeedFactor(weather)) / duration
  );
  if (ped.buildingEntryProgress <= 0) {
    ped.buildingEntryProgress = 0;
    if (ped.path.length === 0) return false;
    ped.tileX = ped.path[0].x;
    ped.tileY = ped.path[0].y;
    ped.pathIndex = 0;
    ped.progress = 0;
    if (ped.path.length > 1) {
      const dir = getDirectionToTile(ped.path[0].x, ped.path[0].y, ped.path[1].x, ped.path[1].y);
      if (dir) ped.direction = dir;
    }
    ped.state = 'walking';
  }
  return true;
}

/**
 * Update walking state - the main movement logic
 * Optimized: reduced social/idle checks, simplified logic
 */
function updateWalkingState(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  grid: Tile[][],
  gridSize: number,
  allPedestrians: Pedestrian[],
  weather: Weather,
  roadNet?: RoadNet
): boolean {
  // 行人可能直接生成在路径终点，那里已经没有下一段可走。
  if (ped.pathIndex >= ped.path.length - 1) {
    return handleWalkPathEnd(ped, grid, gridSize, weather);
  }

  // 天气突变：正要去露天公园/海滩的行人半路折返（能进楼避雨的目的地除外）
  if (!ped.returningHome) {
    const destTile = siteTile(grid, ped.destX, ped.destY);
    const destAllowsShelter = destTile ? canPedestrianEnterBuilding(destTile.building.type) : false;
    if (shouldAbandonOutdoorTrip(ped.destType, weather, destAllowsShelter)) {
      sendPedestrianHome(ped, grid, gridSize, ped.tileX, ped.tileY, true);
      return true;
    }
    // 到点收工：超过 maxAge 立刻改道回家（而不是在路中间凭空消失）
    if (ped.age > ped.maxAge) {
      sendPedestrianHome(ped, grid, gridSize, ped.tileX, ped.tileY, true);
      return true;
    }
  }

  // Update walk animation
  ped.walkOffset += delta * 8;
  
  // Only check social/idle occasionally (based on pedestrian ID for distribution)
  // This spreads the checks across frames instead of all at once
  // 雨雪天没人站在路边闲聊或发呆，只有好天气才触发
  const checkFrame = !isWetWeather(weather) && (ped.id + Math.floor(ped.age * 10)) % 60 === 0;
  
  if (checkFrame) {
    // Check if we should stop to socialize (very rare)
    if (Math.random() < PEDESTRIAN_SOCIAL_CHANCE) {
      const nearbyPed = findNearbyPedestrianFast(ped, allPedestrians);
      if (nearbyPed) {
        // Set up socializing state for both pedestrians
        ped.state = 'socializing';
        ped.socialTarget = nearbyPed.id;
        ped.activityDuration = PEDESTRIAN_SOCIAL_DURATION;
        ped.activityProgress = 0;
        nearbyPed.state = 'socializing';
        nearbyPed.socialTarget = ped.id;
        nearbyPed.activityDuration = PEDESTRIAN_SOCIAL_DURATION;
        nearbyPed.activityProgress = 0;
        
        // Offset pedestrians so they face each other and don't overlap
        // Use activity offsets to position them on opposite sides
        const offsetDistance = 8; // pixels apart
        ped.activityOffsetX = -offsetDistance;
        ped.activityOffsetY = 0;
        nearbyPed.activityOffsetX = offsetDistance;
        nearbyPed.activityOffsetY = 0;
        
        return true;
      }
    }
    
    // Random chance to idle briefly (very rare)
    if (Math.random() < PEDESTRIAN_IDLE_CHANCE) {
      ped.state = 'idle';
      ped.activityDuration = 1 + Math.random() * 2;
      ped.activityProgress = 0;
      return true;
    }
  }
  
  // Check if on road (skip if we recently checked - once per tile is enough)
  if (ped.progress < 0.1 && !isRoadTile(grid, gridSize, ped.tileX, ped.tileY)) {
    // 脚下道路被拆/改铺：先就近换到 3 格内的人行道继续走，实在没有路再回收
    const relocated = relocateToNearbyWalkable(ped, grid, gridSize, 3);
    if (!relocated) return false;
  }
  
  // Move along path（雨雪天加快脚步，热浪天放慢）
  const distance = ped.speed * delta * speedMultiplier * pedestrianWeatherSpeedFactor(weather);
  ped.progress = advanceRoadProgress(ped.progress, distance, resolveRouteTraversal(roadNet, grid, ped));
  
  // Handle path progression
  while (ped.progress >= 1 && ped.pathIndex < ped.path.length - 1) {
    ped.pathIndex++;
    ped.progress -= 1;
    
    const currentTile = ped.path[ped.pathIndex];
    if (currentTile.x < 0 || currentTile.x >= gridSize ||
        currentTile.y < 0 || currentTile.y >= gridSize) {
      return false;
    }
    
    ped.tileX = currentTile.x;
    ped.tileY = currentTile.y;
    
    // Check if reached end of path
    if (ped.pathIndex >= ped.path.length - 1) {
      return handleWalkPathEnd(ped, grid, gridSize, weather);
    }
    
    // Update direction
    if (ped.pathIndex + 1 < ped.path.length) {
      const nextTile = ped.path[ped.pathIndex + 1];
      const dir = getDirectionToTile(ped.tileX, ped.tileY, nextTile.x, nextTile.y);
      if (dir) ped.direction = dir;
    }
  }
  
  return true;
}

/**
 * 脚下人行道消失时就近改走别的路：在 radius 格内找最近的可步行格，重新规划去原目的地/回家的路。
 */
function relocateToNearbyWalkable(
  ped: Pedestrian,
  grid: Tile[][],
  gridSize: number,
  radius: number
): boolean {
  for (let r = 1; r <= radius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = ped.tileX + dx;
        const ny = ped.tileY + dy;
        if (!isRoadTile(grid, gridSize, nx, ny)) continue;
        ped.tileX = nx;
        ped.tileY = ny;
        ped.progress = 0;
        if (ped.returningHome) {
          sendPedestrianHome(ped, grid, gridSize, nx, ny);
        } else {
          const path = findPathOnRoads(grid, gridSize, nx, ny, ped.destX, ped.destY);
          if (path && path.length > 0) {
            ped.path = path;
            ped.pathIndex = 0;
            if (path.length > 1) {
              const dir = getDirectionToTile(path[0].x, path[0].y, path[1].x, path[1].y);
              if (dir) ped.direction = dir;
            }
          } else {
            sendPedestrianHome(ped, grid, gridSize, nx, ny);
          }
        }
        return true;
      }
    }
  }
  return false;
}

/**
 * Walk between the sidewalk and shop door in either direction.
 */
function updateShopWalk(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  weather: Weather
): boolean {
  // Animate walking motion
  ped.walkOffset += delta * 6; // Walking animation speed
  
  ped.buildingEntryProgress += delta * speedMultiplier * pedestrianWeatherSpeedFactor(weather) / PEDESTRIAN_APPROACH_TIME;
  
  if (ped.buildingEntryProgress >= 1) {
    if (ped.state === 'leaving_shop') {
      ped.activity = 'none';
      ped.state = 'walking';
    } else {
      ped.state = 'entering_building';
    }
    ped.buildingEntryProgress = 0;
  }
  
  return true;
}

/** 仅跨过门槛时查询一次。同楼其他市民提前离开，不改变已经分配的座位。 */
function freeVisitSlot(ped: Pedestrian, allPedestrians: Pedestrian[]): number {
  const taken = new Set<number>();
  for (const other of allPedestrians) {
    if (other !== ped && other.state === 'inside_building' && other.destX === ped.destX &&
        other.destY === ped.destY && other.visitSlot != null) {
      taken.add(other.visitSlot);
    }
  }
  let slot = 0;
  while (taken.has(slot)) slot++;
  return slot;
}

function shoppingRequest(ped: Pedestrian) {
  return { x: ped.destX, y: ped.destY, customerId: String(ped.journey?.journeyId ?? ped.id) };
}

function updateEnteringBuildingState(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  allPedestrians: Pedestrian[],
  grid: Tile[][]
): boolean {
  ped.walkOffset += delta * 6;
  const home = ped.returningHome && siteTile(grid, ped.destX, ped.destY)?.building;
  const duration = (ped.returningHome || isCustomer(ped) || !ped.journey
    ? PEDESTRIAN_BUILDING_ENTER_TIME : DOOR_WALK_SECONDS) + (home ? homeLiftSeconds(home.type) : 0);
  ped.buildingEntryProgress += delta * speedMultiplier / duration;
  
  if (ped.buildingEntryProgress >= 1) {
    ped.buildingEntryProgress = 1;
    // 走到住宅室内才结束本次出行。
    if (ped.returningHome) return false;
    ped.state = 'inside_building';
    ped.visitSlot = freeVisitSlot(ped, allPedestrians);
    ped.activityProgress = 0;
    if (isCustomer(ped)) {
      ped.requestedSku = requestedSku(grid, shoppingRequest(ped));
      ped.receipt = undefined;
      if (ped.requestedSku && ped.activity === 'shopping') ped.hasBag = false;
    }
  }
  
  return true;
}

/**
 * Update inside building state
 */
function updateInsideBuildingState(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  grid: Tile[][],
  gridSize: number,
  allPedestrians: Pedestrian[],
  checkout?: Checkout
): boolean {
  const counter = stepCounter(ped, grid, allPedestrians, delta * speedMultiplier);
  // 仍使用原行程的停留进度，排队期间不启动订单或返程计时。
  if (ped.age > ped.maxAge || counter?.closed) {
    ped.activityProgress = 1;
  } else {
    if (counter && !counter.employee && counter.position > 0) return true;
    ped.activityProgress += delta * speedMultiplier / ped.activityDuration;
  }
  
  // 同一人在柜台停留多帧、等待换乘或跨过整段动画时也只提交一次。
  if (!counter?.closed && isCustomer(ped) && ped.journey?.purpose !== 'work' && ped.age <= ped.maxAge &&
      ped.activityProgress >= 0.73 && ped.receipt === undefined && checkout) {
    const request = shoppingRequest(ped);
    ped.requestedSku ??= requestedSku(grid, request);
    if (ped.requestedSku) {
      ped.receipt = checkout({ ...request, sku: ped.requestedSku });
      if (ped.activity === 'shopping') ped.hasBag = !!ped.receipt;
    }
  }
  if (ped.activityProgress >= 1) {
    ped.activityProgress = 1;
    if (ped.journey?.oneWay) {
      ped.visitSlot = undefined;
      return false;
    }
    if (ped.activity === 'shopping' && !counter && !checkout) ped.hasBag = true;
    // 公交、轨道客仍在室内，下一帧由调度器原子地接回出门状态。
    if (ped.journey?.pocketed) return true;
    ped.visitSlot = undefined;
    // 停留期间玩家可能改变临街面。离店从当前门外重新寻路，不能穿过后墙回到旧路口。
    const type = siteTile(grid, ped.destX, ped.destY)?.building.type;
    const start = type && entranceKind(type)
      ? entranceAccess(grid, ped.destX, ped.destY)
      : { x: ped.tileX, y: ped.tileY };
    if (!start || !setWalkHome(ped, grid, gridSize, start.x, start.y)) return false;
    ped.sidewalkSide = departureSide(grid, ped.destX, ped.destY, ped.path) ?? ped.sidewalkSide;
    ped.state = 'exiting_building';
    ped.buildingEntryProgress = 1;
  }
  
  return true;
}

/**
 * Update exiting building state
 */
function updateExitingBuildingState(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  grid: Tile[][],
  gridSize: number,
  weather: Weather
): boolean {
  ped.walkOffset += delta * 6;
  const duration = isCustomer(ped) || !ped.journey ? PEDESTRIAN_BUILDING_ENTER_TIME : DOOR_WALK_SECONDS;
  ped.buildingEntryProgress -= delta * speedMultiplier * pedestrianWeatherSpeedFactor(weather) / duration;
  
  if (ped.buildingEntryProgress <= 0) {
    ped.buildingEntryProgress = 0;
    // 从离店状态恢复时，补算尚未规划的返程。
    if (!ped.returningHome && !setWalkHome(ped, grid, gridSize, ped.tileX, ped.tileY)) return false;
    ped.state = isCustomer(ped) ? 'leaving_shop' : 'walking';
    if (ped.state === 'walking') ped.activity = 'none';
  }
  
  return true;
}

/**
 * Update recreation state
 */
function updateRecreationState(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  grid: Tile[][],
  gridSize: number,
  weather: Weather
): boolean {
  if (ped.cruise) return true;
  const venue = siteTile(grid, ped.destX, ped.destY)?.building.type;
  const transit = venue && transportVisits.has(venue);
  // 天气突变：正在进行的户外活动已不合适（下雨/下雪/热浪），提前收工回家；
  // 校门口逗留的学生也会在雨雪天直接回家，而不是继续站在操场上。
  // 到点收工（age > maxAge）同理：收拾东西回家。
  if (ped.age > ped.maxAge ||
      (!transit && !activityAllowedInWeather(ped.activity, weather)) ||
      (ped.activity === 'studying' && isWetWeather(weather))) {
    if (ped.vehicleHandoff && ped.journey?.returnScheduled) {
      ped.activityProgress = 1;
      return true;
    }
    if (visitTicket(ped)) return sendPedestrianHome(ped, grid, gridSize, ped.tileX, ped.tileY);
    sendPedestrianHome(ped, grid, gridSize, ped.destX, ped.destY);
    return true;
  }

  ped.activityProgress += delta * speedMultiplier / ped.activityDuration;
  
  // 活动轨迹与朝向由绘制层根据同一个 activityAnimTimer 计算。
  if (ped.activity === 'jogging') {
    ped.walkOffset += delta * 10;
  } else if (ped.activity === 'walking_dog') {
    ped.walkOffset += delta * 4;
  }
  
  if (ped.activityProgress >= 1) {
    if (transit && ped.journey?.oneWay) return false;
    // The parking reservation holds this exact pedestrian until the next
    // director tick picks up the return walk. Never respawn a second driver.
    if (ped.vehicleHandoff && ped.journey?.returnScheduled) {
      ped.activityProgress = 1;
      return true;
    }
    // 非步行出行（开车/公交/轨道…）到户外休闲地：活动结束由调度器安排返程，不步行回家
    if (ped.journey?.pocketed) return false;
    // Rejoin the same sidewalk used for the last leg of this visit.
    if (transit || visitTicket(ped)) return sendPedestrianHome(ped, grid, gridSize, ped.tileX, ped.tileY);
    // Done with activity, head home
    ped.hasBall = false;
    ped.activity = 'none';
    
    const returnPath = findPathOnRoads(grid, gridSize, ped.destX, ped.destY, ped.homeX, ped.homeY);
    if (returnPath && returnPath.length > 0) {
      ped.path = returnPath;
      ped.pathIndex = 0;
      ped.progress = 0;
      ped.tileX = returnPath[0].x;
      ped.tileY = returnPath[0].y;
      ped.state = 'walking';
      ped.returningHome = true;
      
      if (returnPath.length > 1) {
        const nextTile = returnPath[1];
        const dir = getDirectionToTile(returnPath[0].x, returnPath[0].y, nextTile.x, nextTile.y);
        if (dir) ped.direction = dir;
      }
    } else {
      return false;
    }
  }
  
  return true;
}

/**
 * Update beach state (swimming or lying on mat)
 */
function updateBeachState(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  grid: Tile[][],
  gridSize: number,
  weather: Weather
): boolean {
  // 变天（下雨/暴雨/下雪）：泳客和日光浴的人立刻收拾东西回家；到点收工同理
  if (ped.age > ped.maxAge || !activityAllowedInWeather(ped.activity, weather)) {
    sendPedestrianHome(ped, grid, gridSize, ped.destX, ped.destY);
    return true;
  }

  ped.activityProgress += delta * speedMultiplier / ped.activityDuration;
  
  // Animate based on activity
  if (ped.activity === 'beach_swimming') {
    // Swimmers bob and move in the water
    ped.walkOffset += delta * 3;
    // Gentle movement in the water, staying near the shore
    const swimRadius = 6;
    ped.activityOffsetX += (Math.sin(ped.activityAnimTimer * 0.3) * 0.1 - ped.activityOffsetX * 0.02) * delta * 10;
    ped.activityOffsetY += (Math.cos(ped.activityAnimTimer * 0.2) * 0.05 - ped.activityOffsetY * 0.02) * delta * 10;
    // Clamp to stay in reasonable area
    ped.activityOffsetX = Math.max(-swimRadius, Math.min(swimRadius, ped.activityOffsetX));
    ped.activityOffsetY = Math.max(-swimRadius * 0.5, Math.min(swimRadius * 0.5, ped.activityOffsetY));
  } else if (ped.activity === 'lying_on_mat') {
    // Person on mat barely moves - occasional shift
    if (Math.random() < 0.001) {
      ped.activityOffsetX += (Math.random() - 0.5) * 0.5;
      ped.activityOffsetY += (Math.random() - 0.5) * 0.25;
    }
  }
  
  if (ped.activityProgress >= 1) {
    // Done at beach, head home
    ped.activity = 'none';
    ped.hasBeachMat = false;
    ped.beachEdge = null;
    
    const returnPath = findPathOnRoads(grid, gridSize, ped.destX, ped.destY, ped.homeX, ped.homeY);
    if (returnPath && returnPath.length > 0) {
      ped.path = returnPath;
      ped.pathIndex = 0;
      ped.progress = 0;
      ped.tileX = returnPath[0].x;
      ped.tileY = returnPath[0].y;
      ped.state = 'walking';
      ped.returningHome = true;
      
      if (returnPath.length > 1) {
        const nextTile = returnPath[1];
        const dir = getDirectionToTile(returnPath[0].x, returnPath[0].y, nextTile.x, nextTile.y);
        if (dir) ped.direction = dir;
      }
    } else {
      return false;
    }
  }
  
  return true;
}

/**
 * Update idle state
 */
function updateIdleState(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  weather: Weather
): boolean {
  // 下雨下雪没人站在路边发呆，立刻继续赶路；到点收工也不再逗留
  if (isWetWeather(weather) || ped.age > ped.maxAge) {
    ped.activityProgress = 1;
  } else {
    ped.activityProgress += delta * speedMultiplier / ped.activityDuration;
  }
  
  if (ped.activityProgress >= 1) {
    ped.state = 'walking';
    ped.activityProgress = 0;
  }
  
  return true;
}

/**
 * Update socializing state
 */
function updateSocializingState(
  ped: Pedestrian,
  delta: number,
  speedMultiplier: number,
  allPedestrians: Pedestrian[],
  weather: Weather
): boolean {
  // 雨雪天不站在路边聊天：立刻散场（会走下面的正常收尾分支，顺便通知同伴）；到点收工同理
  if (isWetWeather(weather) || ped.age > ped.maxAge) {
    ped.activityProgress = 1;
  } else {
    ped.activityProgress += delta * speedMultiplier / ped.activityDuration;
  }
  
  // Check if partner is still socializing
  if (ped.socialTarget !== null) {
    const partner = allPedestrians.find(p => p.id === ped.socialTarget);
    if (!partner) {
      // Partner no longer exists, stop socializing
      ped.state = 'walking';
      ped.socialTarget = null;
      ped.activityProgress = 0;
      ped.activityOffsetX = 0;
      ped.activityOffsetY = 0;
      return true;
    }
    
    // If partner is no longer socializing with us (they may have just finished),
    // we should also finish but don't abruptly disappear - complete our transition
    if (partner.state !== 'socializing' || partner.socialTarget !== ped.id) {
      ped.state = 'walking';
      ped.socialTarget = null;
      ped.activityProgress = 0;
      ped.activityOffsetX = 0;
      ped.activityOffsetY = 0;
      return true;
    }
  }
  
  if (ped.activityProgress >= 1) {
    // Finished socializing - also signal partner to finish
    if (ped.socialTarget !== null) {
      const partner = allPedestrians.find(p => p.id === ped.socialTarget);
      if (partner && partner.state === 'socializing') {
        // Set partner's progress to complete so they finish on next update
        partner.activityProgress = 1;
      }
    }
    
    ped.state = 'walking';
    ped.socialTarget = null;
    ped.activityProgress = 0;
    ped.activityOffsetX = 0;
    ped.activityOffsetY = 0;
  }
  
  return true;
}

/**
 * Find a nearby pedestrian for socializing - optimized version
 * Only checks a limited number of pedestrians to avoid O(n²) behavior
 * Prefers adjacent tile matches to avoid same-position overlapping
 */
function findNearbyPedestrianFast(
  ped: Pedestrian,
  allPedestrians: Pedestrian[]
): Pedestrian | null {
  // Only check up to 20 pedestrians to avoid performance issues
  const checkLimit = Math.min(20, allPedestrians.length);
  const startIdx = ped.id % Math.max(1, allPedestrians.length - checkLimit);
  
  let sameTileMatch: Pedestrian | null = null;
  
  for (let i = 0; i < checkLimit; i++) {
    const idx = (startIdx + i) % allPedestrians.length;
    const other = allPedestrians[idx];
    
    if (other.id === ped.id) continue;
    if (other.state !== 'walking') continue;
    if (other.socialTarget !== null) continue;
    
    // Quick distance check - same tile or adjacent
    const dist = Math.abs(other.tileX - ped.tileX) + Math.abs(other.tileY - ped.tileY);
    
    if (dist === 1) {
      // Adjacent tile - prefer this to avoid overlap issues
      return other;
    } else if (dist === 0 && !sameTileMatch) {
      // Same tile - only use if no adjacent tile match found
      // Also check they're not on the same sidewalk side to reduce overlap
      if (other.sidewalkSide !== ped.sidewalkSide) {
        sameTileMatch = other;
      }
    }
  }
  
  return sameTileMatch;
}

/**
 * Spawn a pedestrian inside a shop/enterable building
 * They will be partway through their shopping/activity time
 */
export function spawnPedestrianInsideBuilding(
  id: number,
  buildingX: number,
  buildingY: number,
  grid: Tile[][],
  gridSize: number,
  homeX: number,
  homeY: number
): Pedestrian | null {
  const tile = siteTile(grid, buildingX, buildingY);
  if (!tile) return null;
  
  // Verify this is an enterable building
  if (!canPedestrianEnterBuilding(tile.building.type)) return null;
  
  // Find nearest road to spawn on when they exit
  const roadTile = findNearestRoadToBuilding(grid, gridSize, buildingX, buildingY);
  if (!roadTile) return null;
  
  // Find path home (for when they're done)
  const path = findPathOnRoads(grid, gridSize, roadTile.x, roadTile.y, homeX, homeY);
  if (!path || path.length === 0) return null;
  
  const ped = createPedestrian(
    id,
    homeX,
    homeY,
    buildingX,
    buildingY,
    getPedestrianDestinationType(tile.building.type) ?? 'home',
    path,
    0,
    'south'
  );
  
  // Start already inside the building
  ped.state = 'inside_building';
  ped.buildingEntryProgress = 1; // Fully inside
  ped.activity = getActivityForBuilding(tile.building.type);
  ped.activityProgress = Math.random() * 0.6; // Already partway through
  ped.activityDuration = PEDESTRIAN_BUILDING_MIN_TIME +
    Math.random() * (PEDESTRIAN_BUILDING_MAX_TIME - PEDESTRIAN_BUILDING_MIN_TIME);
  
  // Position at the building (for when they exit)
  ped.tileX = roadTile.x;
  ped.tileY = roadTile.y;
  
  return ped;
}

/**
 * Spawn a pedestrian approaching a shop (visible at entrance)
 */
export function spawnPedestrianApproachingShop(
  id: number,
  shopX: number,
  shopY: number,
  grid: Tile[][],
  gridSize: number,
  homeX: number,
  homeY: number
): Pedestrian | null {
  const tile = siteTile(grid, shopX, shopY);
  if (!tile) return null;
  
  // Verify this is a shop building
  if (!isShopBuilding(tile.building.type)) return null;
  
  // Find nearest road
  const roadTile = findNearestRoadToBuilding(grid, gridSize, shopX, shopY);
  if (!roadTile) return null;
  
  // Find path home (for when they're done)
  const path = findPathOnRoads(grid, gridSize, roadTile.x, roadTile.y, homeX, homeY);
  if (!path || path.length === 0) return null;
  
  const ped = createPedestrian(
    id,
    homeX,
    homeY,
    shopX,
    shopY,
    'commercial',
    path,
    0,
    'south'
  );
  
  // Start at approaching shop state
  ped.state = 'approaching_shop';
  ped.buildingEntryProgress = Math.random() * 0.8; // Partway through approach
  ped.activity = 'shopping';
  ped.activityDuration = PEDESTRIAN_BUILDING_MIN_TIME +
    Math.random() * (PEDESTRIAN_BUILDING_MAX_TIME - PEDESTRIAN_BUILDING_MIN_TIME);
  
  // Random offset at entrance
  const offset = getRandomActivityOffset();
  ped.activityOffsetX = offset.x * 0.5;
  ped.activityOffsetY = offset.y * 0.3;
  
  // Position at the ROAD near the shop (for walking animation from road to shop)
  ped.tileX = roadTile.x;
  ped.tileY = roadTile.y;
  
  return ped;
}

/**
 * Spawn a pedestrian that exits from a building
 */
export function spawnPedestrianFromBuilding(
  id: number,
  buildingX: number,
  buildingY: number,
  grid: Tile[][],
  gridSize: number,
  homeX: number,
  homeY: number
): Pedestrian | null {
  // Find nearest road to spawn on
  const roadTile = findNearestRoadToBuilding(grid, gridSize, buildingX, buildingY);
  if (!roadTile) return null;
  
  // Find path home
  const path = findPathOnRoads(grid, gridSize, roadTile.x, roadTile.y, homeX, homeY);
  if (!path || path.length === 0) return null;
  
  // Determine direction
  let direction: CarDirection = 'south';
  if (path.length > 1) {
    const nextTile = path[1];
    const dir = getDirectionToTile(roadTile.x, roadTile.y, nextTile.x, nextTile.y);
    if (dir) direction = dir;
  }
  
  const ped = createPedestrian(
    id,
    homeX,
    homeY,
    buildingX, // dest becomes where they came from
    buildingY,
    'home', // heading home
    path,
    0,
    direction
  );
  
  // Start in exiting state
  ped.state = 'exiting_building';
  ped.buildingEntryProgress = 1;
  ped.returningHome = true;
  
  return ped;
}

/**
 * Spawn a pedestrian at a recreational area already doing an activity
 */
export function spawnPedestrianAtRecreation(
  id: number,
  areaX: number,
  areaY: number,
  grid: Tile[][],
  gridSize: number,
  homeX: number,
  homeY: number,
  weather: Weather = 'clear'
): Pedestrian | null {
  const tile = siteTile(grid, areaX, areaY);
  if (!tile) return null;

  // 当前天气下这个场地没有能进行的活动（雨天的公园、雨天的球场…），不生成
  const activity = getWeatherSuitableActivity(tile.building.type, weather);
  if (!activity) return null;
  
  // Find a road near the recreation area for eventual path home
  const roadTile = findNearestRoadToBuilding(grid, gridSize, areaX, areaY);
  if (!roadTile) return null;
  
  // Find path home (for when they're done)
  const path = findPathOnRoads(grid, gridSize, roadTile.x, roadTile.y, homeX, homeY);
  if (!path || path.length === 0) return null;
  
  const ped = createPedestrian(
    id,
    homeX,
    homeY,
    areaX,
    areaY,
    'park',
    path,
    0,
    'south'
  );
  
  // Start already at recreation
  ped.state = 'at_recreation';
  ped.activity = activity;
  ped.activityProgress = Math.random() * 0.5; // Already partway through
  ped.activityDuration = PEDESTRIAN_MIN_ACTIVITY_TIME +
    Math.random() * (PEDESTRIAN_MAX_ACTIVITY_TIME - PEDESTRIAN_MIN_ACTIVITY_TIME);
  
  const offset = getRandomActivityOffset();
  ped.activityOffsetX = offset.x;
  ped.activityOffsetY = offset.y;
  
  if (BALL_ACTIVITIES.includes(activity)) {
    ped.hasBall = true;
  }
  
  startVisit(ped, tile.building.type);
  ped.tileX = roadTile.x;
  ped.tileY = roadTile.y;
  
  return ped;
}

// ============================================================================
// Beach/Swimming Functions
// ============================================================================

/**
 * Beach tile info with edge direction
 */
export type BeachTileInfo = {
  waterX: number;      // Water tile X
  waterY: number;      // Water tile Y
  landX: number;       // Adjacent land tile X
  landY: number;       // Adjacent land tile Y
  edge: 'north' | 'east' | 'south' | 'west'; // Which edge of water tile faces land
};

/**
 * Find all beach tiles (water tiles with adjacent land, excluding marinas/piers)
 */
export function findBeachTiles(
  grid: Tile[][],
  gridSize: number
): BeachTileInfo[] {
  const beachTiles: BeachTileInfo[] = [];
  
  // Marina/pier building types to exclude
  const marinaPierTypes: BuildingType[] = ['marina_docks_small', 'pier_large'];
  
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const tile = grid[y]?.[x];
      if (!tile || tile.building.type !== 'water') continue;
      
      // Check each adjacent tile for land
      const adjacentChecks: { dx: number; dy: number; edge: 'north' | 'east' | 'south' | 'west' }[] = [
        { dx: -1, dy: 0, edge: 'north' },
        { dx: 0, dy: -1, edge: 'east' },
        { dx: 1, dy: 0, edge: 'south' },
        { dx: 0, dy: 1, edge: 'west' },
      ];
      
      for (const check of adjacentChecks) {
        const adjX = x + check.dx;
        const adjY = y + check.dy;
        
        // Check bounds
        if (adjX < 0 || adjX >= gridSize || adjY < 0 || adjY >= gridSize) continue;
        
        const adjTile = grid[adjY]?.[adjX];
        if (!adjTile) continue;
        
        // Is it land (not water) and not a marina/pier?
        if (adjTile.building.type !== 'water' && 
            !marinaPierTypes.includes(adjTile.building.type)) {
          beachTiles.push({
            waterX: x,
            waterY: y,
            landX: adjX,
            landY: adjY,
            edge: check.edge,
          });
        }
      }
    }
  }
  
  return beachTiles;
}

/**
 * Get a random beach tile from the list
 */
export function getRandomBeachTile(beachTiles: BeachTileInfo[]): BeachTileInfo | null {
  if (beachTiles.length === 0) return null;
  return beachTiles[Math.floor(Math.random() * beachTiles.length)];
}

/**
 * Spawn a pedestrian at the beach already swimming or on a mat
 */
export function spawnPedestrianAtBeach(
  id: number,
  beachInfo: BeachTileInfo,
  grid: Tile[][],
  gridSize: number,
  homeX: number,
  homeY: number,
  weather: Weather = 'clear'
): Pedestrian | null {
  // 雨雪天海滩关闭，不生成新的泳客/日光浴游客
  if (!beachAllowedInWeather(weather)) return null;

  // Find a road near the land tile adjacent to beach for path home
  const roadTile = findNearestRoadToBuilding(grid, gridSize, beachInfo.landX, beachInfo.landY);
  if (!roadTile) return null;
  
  // Find path home (for when they're done)
  const path = findPathOnRoads(grid, gridSize, roadTile.x, roadTile.y, homeX, homeY);
  if (!path || path.length === 0) return null;
  
  const ped = createPedestrian(
    id,
    homeX,
    homeY,
    beachInfo.landX,  // Destination is the land tile they'll return to
    beachInfo.landY,
    'beach',
    path,
    0,
    'south'
  );
  
  // Decide activity: swimming or lying on mat
  const isSwimming = Math.random() < PEDESTRIAN_BEACH_SWIM_CHANCE;
  
  ped.state = 'at_beach';
  ped.activity = isSwimming ? 'beach_swimming' : 'lying_on_mat';
  ped.activityProgress = Math.random() * 0.3; // Already partway through
  ped.activityDuration = PEDESTRIAN_BEACH_MIN_TIME +
    Math.random() * (PEDESTRIAN_BEACH_MAX_TIME - PEDESTRIAN_BEACH_MIN_TIME);
  
  // Store beach tile info
  ped.beachTileX = beachInfo.waterX;
  ped.beachTileY = beachInfo.waterY;
  ped.beachEdge = beachInfo.edge;
  
  // Position based on activity
  if (isSwimming) {
    // Swimmers are in the water, slightly away from shore
    // Random position within the water tile but biased toward the beach edge
    const offset = getRandomActivityOffset();
    ped.activityOffsetX = offset.x * 0.5; // Reduced randomness
    ped.activityOffsetY = offset.y * 0.5;
  } else {
    // Mat users are on the beach (on land tile)
    ped.hasBeachMat = true;
    // Position on the beach edge
    const offset = getRandomActivityOffset();
    ped.activityOffsetX = offset.x * 0.8;
    ped.activityOffsetY = offset.y * 0.4;
  }
  
  // Position at the beach water tile for swimmers, land tile for mat users
  if (isSwimming) {
    ped.tileX = beachInfo.waterX;
    ped.tileY = beachInfo.waterY;
  } else {
    ped.tileX = beachInfo.landX;
    ped.tileY = beachInfo.landY;
  }
  
  return ped;
}

/**
 * Check if a pedestrian is a beach-goer (for filtering in draw calls)
 */
export function isBeachPedestrian(ped: Pedestrian): boolean {
  return ped.state === 'at_beach';
}
