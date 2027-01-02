// Game-specific types for rendering and animation

import { CardinalDirection } from '@/core/types';
import type { VillaType } from './villaParking';
import type { Receipt, SkuId } from '@/games/isocity/inventory';
import type { NonMotorizedVehicle } from './nonMotorizedSystem';
import type { CurbBay, CurbSearch } from './cityLife/curbParking';

// Isometric tile dimensions
export const TILE_WIDTH = 64;
export const HEIGHT_RATIO = 0.60;
export const TILE_HEIGHT = TILE_WIDTH * HEIGHT_RATIO;

// Car/Vehicle types - alias CardinalDirection for backward compatibility
export type CarDirection = CardinalDirection;

/** 当前实际阻止前进的原因。停站、进出建筑、停车等由各实体自身的状态表示。 */
export type TrafficWait = 'signal' | 'rail' | 'traffic';

/** 停车场相关环境车辆的状态（驶入 / 驶入车位动画 / 驶离车位） */
export type CarParkingPhase = 'toLot' | 'parking' | 'exiting';

export type CarParkingState = {
  /** 目标停车场（世界原点 `x,y`） */
  lotKey: string;
  /** 目标车位在 ParkingSpec.slots 中的下标 */
  slot: number;
  phase: CarParkingPhase;
  /** toLot：从出发格到停车场入口的路径 */
  path?: { x: number; y: number }[];
  pathIndex?: number;
  /** parking / exiting：车位进出动画进度 0..1 */
  progress?: number;
  /** 停车场入口（路径终点）道路格 */
  accessX?: number;
  accessY?: number;
  /** 精灵样式种子：进车位时记入车位、驶离时带回车上，保证过渡车与停放车外观一致不闪变 */
  seed?: number;
};

export type Car = {
  id: number;
  /** 取车后，按 fadeIn 从刚才的路边车位并入车道。 */
  departingFrom?: ParkedVehicle;
  curbSearch?: CurbSearch;
  waitingFor?: TrafficWait;
  tileX: number;
  tileY: number;
  direction: CarDirection;
  progress: number;
  speed: number;
  age: number;
  maxAge: number;
  color: string;
  laneOffset: number;
  /** 若存在：这辆车正在驶向 / 驶入 / 驶出停车场 */
  parking?: CarParkingState;
  /** 配送货车沿道路行驶，装卸与返仓沿用同一实体。 */
  freight?: {
    run?: import('./roam/assetPacks/industrial/motion').FreightRun;
    path: { x: number; y: number }[];
    pathIndex: number;
  };
  /** 居民通勤自驾：从家门口路缘沿固定路线驶向目的地门口，到达后停靠淡出 */
  driver?: CarDriverTrip;
  /** 寿命到期后驶向地图边界出城的路线：到边界格后朝城外开，滑出地图即回收 */
  exit?: {
    path: { x: number; y: number }[];
    pathIndex: number;
  };
  /** 找不到出城路时的淡出剩余秒数（≤0 回收），避免在路中间凭空消失 */
  fadeOut?: number;
  /** 在路网内部出生时的淡入进度 0..1（从地图边缘驶入的车不需要） */
  fadeIn?: number;
  /** 配送货车到店卸货的停靠淡出剩余秒数（≤0 回收） */
  unloadTimer?: number;
  /** 0/缺省 = 地面；高架记录实际高度（每单位 7.2 米），坡道按入口高度记录。 */
  level?: import('@/games/isocity/elevated').RoadLevel;
  /** 驶入当前格时的行进方向（自由道路按「进格方向 → 出格方向」匹配格内曲线） */
  entryDir?: CarDirection;
  /** 高架岔路预判：接近并进入三/四向岔路格前提前选定的出口方向（与 entryDir 一起驱动格内弧线） */
  elevatedTurn?: {
    /** 目标岔路格坐标 */
    x: number;
    y: number;
    /** 驶入该岔路格前的行进方向 */
    entryDir: CarDirection;
    /** 进入岔路格后的出口方向 */
    exitDir: CarDirection;
  };
};

/** 出行方式（含轨道制式与航空） */
export type JourneyMode = 'walk' | 'bike' | 'car' | 'bus' | 'metro' | 'rail' | 'high_speed' | 'plane';
/** 出行目的包括上班、就诊、上学、购物、休闲、乘机、游客进城和回家。 */
export type JourneyPurpose = 'work' | 'medical' | 'school' | 'shop' | 'leisure' | 'travel' | 'tour' | 'home';

/** 居民自驾通勤：固定路径 + 出发地/目的地（用于到达后安排返程） */
export type CarDriverTrip = {
  journeyId?: number;
  appearance?: TravelerAppearance;
  /** 住户自带车位的住宅类型，结合 homeX/Y 识别原车位。 */
  villaType?: VillaType;
  path: { x: number; y: number }[];
  pathIndex: number;
  leg: 'outbound' | 'inbound';
  purpose: JourneyPurpose;
  /** 目的地/出发点建筑地块 */
  destX: number;
  destY: number;
  homeX: number;
  homeY: number;
  /** 已到达目的地门口（开始停靠淡出） */
  arrived: boolean;
  returnScheduled?: boolean;
  oneWay?: boolean;
};

/** 公交接驳轨道换乘：乘公交到站后下车步行进站，换乘指定轨道线路继续行程 */
export type BusRailTransfer = {
  /** 换乘的轨道制式（地铁 / 普铁 / 高铁）与线路 id */
  mode: 'metro' | 'rail' | 'high_speed';
  lineId: number;
  /** 换乘上车站：站房原点坐标（与列车 stopX/stopY 对应） */
  boardStationX: number;
  boardStationY: number;
  /** 站房门口：下公交后步行的目标（进站候车） */
  stationDoorX: number;
  stationDoorY: number;
  /** 轨道下车站：站房原点坐标 */
  alightStationX: number;
  alightStationY: number;
};

/** 换乘和返程时只保留外观，不保留已结束的步行状态和路径。 */
export type TravelerAppearance = Pick<Pedestrian,
  'skinColor' | 'shirtColor' | 'pantsColor' | 'hasHat' | 'hatColor' | 'hasBag' | 'hasDog'>;

/** 抵达后移出行驶队列的原车，行人与返程预约共享同一引用。 */
export type ParkedVehicle = ({ mode: 'car'; car: Car } | { mode: 'bike'; bike: NonMotorizedVehicle }) & {
  /** 车位固定在道路坐标系中，两向到达的车辆竞争同一个格位。 */
  bay?: CurbBay;
  /** 拆路后停止绘制并释放车位，已在店内的访客仍须完成活动。 */
  revoked?: boolean;
  /** 返家找不到车位时只下客，不生成停放中的车。 */
  dropOff?: boolean;
  /** Permanent for this stop, relative to the arriving vehicle. */
  side?: 'left' | 'right';
};

/** 公交车上已上车的乘客（下车后转成行人继续步行到最终目的地；带 transfer 的乘客下车后换乘轨道） */
export type BusRider = {
  journeyId?: number;
  appearance?: TravelerAppearance;
  /** 下车站所在道路格 */
  alightX: number;
  alightY: number;
  /** 最终目的地（建筑地块与行人目的地分类） */
  destX: number;
  destY: number;
  destType: PedestrianDestType;
  homeX: number;
  homeY: number;
  leg: 'outbound' | 'inbound';
  purpose: JourneyPurpose;
  pocketed?: boolean;
  oneWay?: boolean;
  /** 公交接驳轨道：在本站下车后进站换乘轨道 */
  transfer?: BusRailTransfer;
};

export type Bus = {
  depotVisit?: { x: number; y: number; bay: number; elapsed: number; wait: number; arrival: CarDirection };
  id: number;
  waitingFor?: TrafficWait;
  tileX: number;
  tileY: number;
  direction: CarDirection;
  progress: number;
  speed: number;
  age: number;
  maxAge: number;
  color: string;
  laneOffset: number;
  /** 固定环线路径（path[0] = path[last] = 车场出入口道路格），公交循环行驶 */
  path: { x: number; y: number }[];
  pathIndex: number;
  stopTimer: number;
  stops: { x: number; y: number }[];
  /** 所属公交线路 id 与名称（如「1路」） */
  lineId?: number;
  lineName?: string;
  /** 路径中需要停靠的站牌下标（升序） */
  stopPathIndices?: number[];
  /** 车上乘客（上车/下车由城市生活调度器维护） */
  riders?: BusRider[];
  /** 驶入当前格时的行进方向（自由道路按「进格方向 → 出格方向」匹配格内曲线） */
  entryDir?: CarDirection;
  /** 复线运行方向：1 沿线路正序，-1 沿反序（双向对开） */
  dir?: 1 | -1;
};

// Airplane types for airport animation
export type AirplaneState = 'flying' | 'landing' | 'taking_off' | 'taxiing';

// Plane model types from the sprite sheet
export type PlaneType = '737' | '777' | '747' | 'a380' | 'g650' | 'seaplane';

export type Airplane = {
  departure?: boolean;
  elapsed?: number;
  id: number;
  // Route position (fixed isometric coordinates)
  x: number;
  y: number;
  // Flight direction in radians
  angle: number;
  // Current state
  state: AirplaneState;
  // Speed (pixels per second in screen space)
  speed: number;
  // Altitude (0 = ground, 1 = cruising altitude) - affects scale and shadow
  altitude: number;
  // Target altitude for transitions
  targetAltitude: number;
  // Airport tile coordinates (for landing/takeoff reference)
  airportX: number;
  airportY: number;
  // Time until despawn (for flying planes)
  lifeTime: number;
  // Plane color/style (legacy, for fallback rendering)
  color: string;
  // Plane model type from sprite sheet
  planeType: PlaneType;
  /** One-way travellers transferred from this terminal during boarding. */
  passengers?: Pedestrian[];
};

// Seaplane types for bay/water operations
export type SeaplaneState = 'taxiing_water' | 'taxiing_to_dock' | 'docked' | 'taking_off' | 'flying' | 'landing' | 'splashdown';

export type Seaplane = {
  id: number;
  // Route position (fixed isometric coordinates)
  x: number;
  y: number;
  // Flight/movement direction in radians
  angle: number;
  // Target angle for smooth turning (on water)
  targetAngle: number;
  // Current state
  state: SeaplaneState;
  // Speed (pixels per second in screen space)
  speed: number;
  // Altitude (0 = on water, 1 = cruising altitude)
  altitude: number;
  // Target altitude for transitions
  targetAltitude: number;
  // Bay tile coordinates (home bay for landing reference)
  bayTileX: number;
  bayTileY: number;
  // Bay screen position (center of bay)
  bayScreenX: number;
  bayScreenY: number;
  // Time until state change
  lifeTime: number;
  // Time spent taxiing on water before takeoff
  taxiTime: number;
  // Seaplane color/style
  color: string;
  // Dock target (marina/pier) - null if no dock in bay
  dockTileX: number | null;
  dockTileY: number | null;
  dockScreenX: number | null;
  dockScreenY: number | null;
  // Time spent docked
  dockTime: number;
  // Number of flights completed (for cycle tracking)
  flightCount: number;
};

// Helicopter types for hospital/airport transport
export type HelicopterState = 'flying' | 'hovering' | 'landing' | 'taking_off';

export type Helicopter = {
  id: number;
  // Route position (fixed isometric coordinates)
  x: number;
  y: number;
  // Flight direction in radians
  angle: number;
  // Current state
  state: HelicopterState;
  // Speed (pixels per second in screen space)
  speed: number;
  // Altitude (0 = ground, 0.5 = cruising for helicopters)
  altitude: number;
  // Target altitude for transitions
  targetAltitude: number;
  // Origin heliport (hospital, airport, police, or mall) tile coordinates
  originX: number;
  originY: number;
  originType: 'hospital' | 'airport' | 'police' | 'mall';
  // Destination heliport tile coordinates
  destX: number;
  destY: number;
  destType: 'hospital' | 'airport' | 'police' | 'mall';
  // Destination screen position
  destScreenX: number;
  destScreenY: number;
  // Rotor animation angle
  rotorAngle: number;
  // Helicopter color/style
  color: string;
  // Searchlight properties (active at night)
  searchlightAngle: number; // Current angle of the searchlight sweep (radians)
  searchlightSweepSpeed: number; // How fast the light sweeps (radians per second)
  searchlightSweepRange: number; // Max angle deviation from center (radians)
  searchlightBaseAngle: number; // Base direction of the searchlight sweep
};

// Emergency vehicle types
export type EmergencyVehicleType = 'fire_truck' | 'police_car' | 'ambulance';
export type EmergencyVehicleState = 'dispatching' | 'responding' | 'returning' | 'awaiting_route' | 'admitting' | 'treating';

export type EmergencyVehicle = {
  id: number;
  type: EmergencyVehicleType;
  tileX: number;
  tileY: number;
  direction: CarDirection;
  progress: number;
  speed: number;
  state: EmergencyVehicleState;
  rescue?: import('./cityLife/rescue').Rescue;
  stationX: number;
  stationY: number;
  targetX: number;
  targetY: number;
  path: { x: number; y: number }[];
  pathIndex: number;
  respondTime: number; // Time spent at the scene
  laneOffset: number;
  flashTimer: number; // For emergency light animation
  water: number; // Fire trucks: remaining water tank (0..1); 0 for police cars
};

// Pedestrian types, destinations, and behaviors
export type PedestrianDestType = 'school' | 'commercial' | 'industrial' | 'park' | 'beach' | 'home';

// Pedestrian behavioral states
export type PedestrianState =
  | 'walking'           // Walking along a path
  | 'approaching_shop'  // Walking up to a shop entrance (visible at door)
  | 'leaving_shop'      // Walking from the door back to the sidewalk
  | 'approaching_home'  // 返程到家附近：从人行道走向家门，随后进门淡出
  | 'entering_building' // Entering a building (walking through door)
  | 'inside_building'   // Inside a building
  | 'exiting_building'  // Exiting a building (walking out of door)
  | 'at_recreation'     // At a recreational area doing an activity
  | 'at_beach'          // At the beach (swimming or on mat)
  | 'idle'              // Standing still, waiting
  | 'socializing'       // Chatting with other pedestrians
  // ---- 城市生活出行（调度器驱动）----
  | 'exiting_door'      // 从出发地门口走出来（淡入，随后沿路径步行）
  | 'waiting_transit'   // 在公交站台候车
  | 'boarding_transit'  // 上车 / 进站（淡出，调度器推进）
  | 'inside_transit'    // 在轨道/机场途中（不可见，调度器倒计时）
  | 'alighting_transit'; // 到站下车出站（淡入，调度器推进）

/** 行人出行计划：记录这条腿的来源、方式与后续步行/换乘安排 */
export interface PedestrianJourney {
  /** 贯穿出门、换乘、停留和返程，同次出行在不同实体之间共享。 */
  journeyId?: number;
  mode: JourneyMode;
  purpose: JourneyPurpose;
  leg: 'outbound' | 'inbound';
  /** 当前步行段的终点类型：公交站候车 / 轨道站进站 / 最终目的地 / 回家 */
  walkTo: 'stop' | 'station' | 'dest' | 'home' | 'vehicle';
  /** 非步行去程：到达目的地后由调度器安排返程（不步行回家） */
  pocketed?: boolean;
  returnScheduled?: boolean;
  /** 单程出行（去机场乘机离开），不安排返程 */
  oneWay?: boolean;
  /** 公交线路 id */
  lineId?: number;
  /** 公交下车站所在道路格（下车淡入位置） */
  alightX?: number;
  alightY?: number;
  /** 候车/进站的建筑（轨道站/机场站房）或站牌地块（淡出位置） */
  boardX?: number;
  boardY?: number;
  /** 轨道出行：下车站的站房地块（淡入位置）与乘车游戏秒数 */
  alightStationX?: number;
  alightStationY?: number;
  rideSeconds?: number;
  /** 公交接驳轨道：当前是接驳公交段，到站下车后按此换乘轨道 */
  transfer?: BusRailTransfer;
}

// Activities pedestrians can do at recreation areas
export type PedestrianActivity =
  | 'none'
  | 'playing_basketball'
  | 'playing_tennis'
  | 'playing_soccer'
  | 'playing_baseball'
  | 'swimming'
  | 'beach_swimming'
  | 'lying_on_mat'
  | 'skateboarding'
  | 'sitting_bench'
  | 'picnicking'
  | 'walking_dog'
  | 'jogging'
  | 'playground'
  | 'watching_game'
  | 'shopping'
  | 'dining'
  | 'working'
  | 'studying';

// Recreation area types with their associated activities
export type RecreationAreaType =
  | 'basketball_court'
  | 'tennis_court'
  | 'soccer_field'
  | 'baseball_field'
  | 'swimming_pool'
  | 'skate_park'
  | 'park_bench'
  | 'playground'
  | 'stadium_seating'
  | 'generic_park';

export type Pedestrian = {
  /** Real elapsed time at the station, independent of the preceding walk. */
  accessTime?: number;
  shelter?: { x: number; y: number };
  stopDoor?: Pick<Bus, 'tileX' | 'tileY' | 'direction' | 'progress' | 'id'>;
  trainDoor?: Pick<Train, 'tileX' | 'tileY' | 'direction' | 'progress' | 'id'>;
  cruise?: { boatId: number; x: number; z: number; dx: number; dz: number; lift: number; walking: boolean };
  sailed?: boolean;
  id: number;
  waitingFor?: TrafficWait;
  tileX: number;
  tileY: number;
  direction: CarDirection;
  progress: number;
  speed: number;
  age: number;
  maxAge: number;
  skinColor: string;
  shirtColor: string;
  pantsColor: string;        // NEW: pants/shorts color
  hasHat: boolean;           // NEW: wearing a hat
  hatColor: string;          // NEW: hat color
  walkOffset: number;        // For walking animation
  sidewalkSide: 'left' | 'right';
  destType: PedestrianDestType;
  homeX: number;
  homeY: number;
  destX: number;
  destY: number;
  returningHome: boolean;
  path: { x: number; y: number }[];
  pathIndex: number;
  // NEW: Dynamic behavior properties
  state: PedestrianState;
  activity: PedestrianActivity;
  activityProgress: number;  // 0-1 progress through current activity
  activityDuration: number;  // How long to stay at current activity (seconds)
  /** 同楼内访客的固定序号，离开后可复用。 */
  visitSlot?: number;
  buildingEntryProgress: number; // 0-1 for enter/exit animations
  socialTarget: number | null;   // ID of pedestrian we're socializing with
  // Position offset within activity area (for varied positioning)
  activityOffsetX: number;
  activityOffsetY: number;
  // Animation state for activities
  activityAnimTimer: number;
  // Items the pedestrian might have
  hasBall: boolean;          // Carrying a ball
  hasDog: boolean;           // Walking a dog
  hasBag: boolean;           // Shopping bag or briefcase
  requestedSku?: SkuId;
  /** undefined 尚未结账，null 未买到；仅在一次到店期间使用。 */
  receipt?: Receipt | null;
  // Beach-specific properties
  hasBeachMat: boolean;      // Has a beach mat
  matColor: string;          // Color of the beach mat
  beachTileX: number;        // Beach water tile X (for swimming position)
  beachTileY: number;        // Beach water tile Y (for swimming position)
  beachEdge: 'north' | 'east' | 'south' | 'west' | null; // Which edge of water tile is beach
  // 城市生活出行（可选：旧随机行人/测试构造的行人不需要）
  journey?: PedestrianJourney;
  /** 来自私车或骑行的步行段。上下车时 buildingEntryProgress 从 0 走到 1。 */
  vehicleHandoff?: ParkedVehicle;
  /** 出楼 / 进站 / 下站淡入淡出所站的建筑（门）地块 */
  doorX?: number;
  doorY?: number;
  /** inside_transit 状态：距到站下车的剩余游戏秒数（调度器倒计时） */
  transitArriveIn?: number;
};

// Boat types for water navigation
export type BoatState = 'sailing' | 'docked' | 'arriving' | 'departing' | 'touring';

export type TourWaypoint = {
  screenX: number;
  screenY: number;
  tileX: number;
  tileY: number;
};

export type Boat = {
  cruise?: import('./roam/assetPacks/transport/cruise').Cruise;
  id: number;
  // Route position (fixed isometric coordinates)
  x: number;
  y: number;
  // Movement direction in radians
  angle: number;
  // Target angle for smooth turning
  targetAngle: number;
  // Current state
  state: BoatState;
  // Speed (pixels per second in screen space)
  speed: number;
  // Origin marina/pier tile coordinates (home dock)
  originX: number;
  originY: number;
  // Destination marina/pier tile coordinates
  destX: number;
  destY: number;
  // Screen position of destination
  destScreenX: number;
  destScreenY: number;
  // Lifetime/age tracking
  age: number;
  // Boat color/style
  color: string;
  // Boat size variant (0 = small, 1 = medium)
  sizeVariant: number;
  // Tour waypoints - points to visit during tour before returning to dock
  tourWaypoints: TourWaypoint[];
  // Current waypoint index in tour
  tourWaypointIndex: number;
  // Home dock screen position (for return trip)
  homeScreenX: number;
  homeScreenY: number;
};

// Barge types for ocean cargo transport
export type BargeState = 'approaching' | 'docking' | 'docked' | 'departing' | 'leaving';

export type Barge = {
  berth?: import('./portTraffic').Berth;
  id: number;
  // Route position (fixed isometric coordinates)
  x: number;
  y: number;
  // Movement direction in radians
  angle: number;
  // Target angle for smooth turning
  targetAngle: number;
  // Current state
  state: BargeState;
  // Speed (pixels per second in screen space) - slower than boats
  speed: number;
  // Spawn edge of the map ('north' | 'south' | 'east' | 'west')
  spawnEdge: 'north' | 'south' | 'east' | 'west';
  // Spawn point (screen coordinates)
  spawnScreenX: number;
  spawnScreenY: number;
  // Target marina tile coordinates
  targetMarinaX: number;
  targetMarinaY: number;
  // Screen position of target marina
  targetScreenX: number;
  targetScreenY: number;
  // Lifetime/age tracking
  age: number;
  // Barge color/style
  color: string;
  // Cargo type for visual variety (0 = containers, 1 = bulk, 2 = tanker)
  cargoType: number;
  // Economic value delivered when docked
  cargoValue: number;
  // Time spent docked (for loading/unloading)
  dockTime: number;
  // Max dock time before departing
  maxDockTime: number;
};

// Direction metadata - re-export from core
export type { DirectionMeta } from '@/core/types/grid';

// World render state
export type WorldRenderState = {
  checkout?: import('@/games/isocity/inventory').Checkout;
  grid: import('@/types/game').Tile[][];
  gridSize: number;
  speed: number;
  /** 最新停车状态（模拟层每 tick 更新，供停车场可视化同步占用率） */
  parking?: import('@/games/isocity/types/realism').ParkingState | null;
  /** 统一时钟（模拟层每 tick 更新，供画面层按时段调制车流/人流与事件节律） */
  clock?: import('@/games/isocity/types/realism').WorldClock | null;
  /** 最新路况（模拟层每 tick 更新：画面车辆速度随拥堵系数变化） */
  roadStates?: Record<string, import('@/games/isocity/types/realism').RoadSegmentState> | null;
  /** 自由道路向量层（与 grid 同步更新，供车辆沿曲线取位） */
  roadNet?: import('@/games/isocity/roadNet/types').RoadNet;
};

// Overlay modes for visualization
export type OverlayMode =
  | 'none' | 'power' | 'water' | 'fire' | 'police' | 'health' | 'education' | 'subway'
  // 写实图层（ISOCITY_REALISM_PLAN.md §6）
  | 'traffic' | 'landValue' | 'noise' | 'accessibility' | 'parking' | 'transit';

// ============================================================================
// Train Types
// ============================================================================

/** Train carriage type */
export type CarriageType = 'locomotive' | 'passenger' | 'freight_box' | 'freight_tank' | 'freight_flat' | 'caboose'
  | 'emu_nose' | 'emu_coach' | 'emu_pantograph' | 'metro_head' | 'metro_coach';

/** Train type (passenger / freight / high-speed EMU / metro) */
export type TrainType = 'passenger' | 'freight' | 'high_speed' | 'metro';

/** 列车上已上车的乘客（到目的站后下车转成行人） */
export type TrainRider = {
  journeyId?: number;
  appearance?: TravelerAppearance;
  mode: 'metro' | 'rail' | 'high_speed';
  /** 下车站（cityIndex 站房左上角坐标，与站点 CitySite.x/y 一致） */
  alightStationX: number;
  alightStationY: number;
  /** 最终目的地（建筑地块与行人目的地分类） */
  destX: number;
  destY: number;
  destType: PedestrianDestType;
  homeX: number;
  homeY: number;
  leg: 'outbound' | 'inbound';
  purpose: JourneyPurpose;
  pocketed?: boolean;
  oneWay?: boolean;
};

/** Individual train carriage */
export type TrainCarriage = {
  type: CarriageType;
  color: string;
  // Position tracking for smooth multi-carriage movement
  tileX: number;
  tileY: number;
  progress: number;
  direction: CarDirection;
};

/** Complete train with multiple carriages */
export type Train = {
  id: number;
  type: TrainType;
  carriages: TrainCarriage[];
  // Lead locomotive position
  tileX: number;
  tileY: number;
  direction: CarDirection;
  progress: number;
  speed: number;
  // Path for the train
  path: { x: number; y: number }[];
  pathIndex: number;
  // Lifecycle
  age: number;
  maxAge: number;
  // Visual
  color: string;
  // Station stops
  atStation: boolean;
  stationWaitTimer: number;
  /** 高铁动车组站间交路（依次经过的地块，含起终点站占地）；到终点站停靠后退出服务 */
  route?: { x: number; y: number }[];
  routeIndex?: number;
  /** 所属轨道线路（来自 transit/railLines.ts） */
  lineId?: number;
  lineKind?: 'rail' | 'high_speed' | 'metro';
  /** 线路停靠站（pathIndex 为 line.path 中的停靠下标；停靠站含站房左上角坐标与是否终点折返） */
  routeStops?: Array<{ pathIndex: number; stationX: number; stationY: number; terminal: boolean }>;
  /** 当前停靠站（站房左上角坐标，停站期间有效） */
  stopX?: number;
  stopY?: number;
  /** 车上乘客（上车/下车由城市生活调度器维护） */
  riders?: TrainRider[];
};
