// Share state utility - compress game state for URL sharing
import { bindFreeBuildings, type FreeBuilding } from '@/games/isocity/freeBuildings';
import { validFreeBuildings } from '@/lib/freeBuildingSave';
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { GameState, Tile, Building, ZoneType, BuildingType, ElevatedLayer } from '@/types/game';
import { BASE_DECOR_DEFINITIONS, EXTRA_DECOR_DEFINITIONS, validFencePaths, type FencePaths } from '@/games/isocity/types/decorations';
import { BASE_LANDMARK_DEFINITIONS } from '@/games/isocity/types/landmarks';
import { CITY_BUILDINGS } from '@/games/isocity/types/cityBuildings';
import { PARKING_DEFINITIONS } from '@/games/isocity/types/parking';
import { TRANSIT_DEFINITIONS } from '@/games/isocity/types/transit';
import { EDUCATION_DEFINITIONS } from '@/games/isocity/types/education';
import { deckLevel, ELEVATED_DIRS, isElevatedRoadKind, type ElevatedCurveSpan } from '@/games/isocity/elevated';
import { levelFromMeters, levelKey, MAX_DECKS, MIN_CLEARANCE_METERS, rampSpan } from '@/games/isocity/roadHeight';
import { reassignFreeRoadTiles } from '@/games/isocity/roadNet/apply';
import type { RoadEdge, RoadNet } from '@/games/isocity/roadNet/types';
import { normalizeRoadName } from '@/games/isocity/roadNames';
import { isWall, sanitizeDistricts, type District } from '@/games/isocity/districts';
import { MAX_TERRAIN_LEVEL, terrainLevel, terrainWaterBodies, type TerrainPreset } from '@/games/isocity/terrain';
import { isRoadType } from '@/lib/roadTypes';
import { BUILDING_STYLE_IDS, normalizeBuildingStyleId } from '@/lib/renderConfig';

// Short key mappings for maximum compression
const ZONE_MAP: Record<ZoneType, number> = { 'none': 0, 'residential': 1, 'commercial': 2, 'industrial': 3 };
const ZONE_REVERSE: Record<number, ZoneType> = { 0: 'none', 1: 'residential', 2: 'commercial', 3: 'industrial' };

// Building types mapped to numbers for compression
const BUILDING_TYPES: BuildingType[] = [
  'empty', 'grass', 'water', 'road', 'bridge', 'rail', 'tree',
  'house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high',
  'shop_small', 'shop_medium', 'office_low', 'office_high', 'mall',
  'factory_small', 'factory_medium', 'factory_large', 'warehouse',
  'police_station', 'fire_station', 'hospital', 'school', 'university',
  'park', 'park_large', 'tennis', 'power_plant', 'water_tower', 'subway_station',
  'rail_station', 'stadium', 'museum', 'airport', 'space_program', 'city_hall', 'amusement_park',
  'basketball_courts', 'playground_small', 'playground_large', 'baseball_field_small',
  'soccer_field_small', 'football_field', 'baseball_stadium', 'community_center',
  'office_building_small', 'swimming_pool', 'skate_park', 'mini_golf_course',
  'bleachers_field', 'go_kart_track', 'amphitheater', 'greenhouse_garden',
  'animal_pens_farm', 'cabin_house', 'campground', 'marina_docks_small', 'pier_large',
  'roller_coaster_small', 'community_garden', 'pond_park', 'park_gate',
  'mountain_lodge', 'mountain_trailhead',
  'satellite_station', 'research_lab', 'data_center', 'nuclear_plant', 'future_city',
  'recycling_center', 'logistics_center', 'industrial_complex', 'chemical_plant', 'eco_factory',
  'sewage_treatment', 'water_treatment', 'water_recycling', 'green_energy_plant', 'desalination_plant',
  'military_base', 'army_barracks', 'tank_factory', 'military_airport', 'shield_dome',
  'prison', 'heavy_factory', 'construction_site', 'aircraft_hangar', 'high_tech_complex',
  'road_oneway', 'pedestrian_path',
  'bike_lane', 'highway', 'avenue', 'cobblestone_road', 'dirt_road', 'road_ramp',
  // v3 分享码的原装饰占 99–179，原地标占 180–203。新目录按批次追加，独立于菜单排序。
  ...BASE_DECOR_DEFINITIONS.map(({ type }) => type),
  ...BASE_LANDMARK_DEFINITIONS.map(({ type }) => type),
  ...EXTRA_DECOR_DEFINITIONS.map(({ type }) => type),
  ...CITY_BUILDINGS.map(({ type }) => type),
  // 停车场目录（追加在末尾，不改变既有分享码中的建筑编号）
  ...PARKING_DEFINITIONS.map(({ type }) => type),
  // 公共交通设施目录（公交站等，继续追加在末尾）
  ...TRANSIT_DEFINITIONS.map(({ type }) => type),
  // 小区内部道路（追加在末尾，不改变既有分享码中的建筑编号）
  'community_road', 'community_path', 'fire_lane', 'garage_ramp',
  // 教育建筑目录（追加在末尾，不改变既有分享码中的建筑编号）
  ...EDUCATION_DEFINITIONS.map(({ type }) => type),
];

const BUILDING_MAP: Record<BuildingType, number> = BUILDING_TYPES.reduce((acc, type, idx) => {
  acc[type] = idx;
  return acc;
}, {} as Record<BuildingType, number>);

const BUILDING_REVERSE: Record<number, BuildingType> = BUILDING_TYPES.reduce((acc, type, idx) => {
  acc[idx] = type;
  return acc;
}, {} as Record<number, BuildingType>);

// Minified tile representation: [zone, buildingType, level, population, jobs, powered, watered, landValue, hasSubway, constructionProgress, abandoned, flipped, hasRailOverlay, styleIndex?, bridgeMeta?, orientation?]
// styleIndex（v3 起，1 起始）对应 BUILDING_STYLE_IDS 下标 + 1；缺省/0 表示原版风格
// bridgeMeta（可选，仅桥）: [orientation(0=ns,1=ew), variant, position(0=start,1=middle,2=end), index, span, trackType(0=road,1=rail), bridgeType(0=small,1=medium,2=large,3=suspension)]
// orientation（可选，1=南北向，2=东西向，仅朝向敏感设施）
type MinBridgeMeta = [number, number, number, number, number, number, number];
type MinDeckCurve = [number, number, number, number, number, number, number, number, number];
// 原版三层和轨交保留数字编码。其余桥面以整数分米保存，低端为地面时省略。
type MinElevatedLayer = number | [flags: number, heightDm: number, baseDm?: number];
type MinUpperRoad = [MinElevatedLayer, MinDeckCurve | 0, string, string];
type MinRoadNames = [string, string, string, string];
type MinTile = [
  number, number, number, number, number, number, number, number, number, number, number, number, number,
  number?, MinBridgeMeta?, number?, number?, MinElevatedLayer?, (string | 0)?, (MinDeckCurve | 0)?, MinRoadNames?,
  FencePaths?, MinUpperRoad[]?, number?, [number, number]?,
];
// 保留原始浮点坐标和边顺序。格角附近舍入会改变栅格化结果，重排边会改变交叉口归属。
type MinRoadNet = {
  i: number;
  n: [string, number, number][];
  e: [string, string, string, number, number, ([number, number] | null)?, string?, string?][];
};
// 写实层紧凑地块指标：[accessibility, noise, developScore]
type MinTileSim = [number, number, number];

// 高度单独成层，避免每个普通草格都为 MinTile 的路网字段补零。null 保留旧地块的微起伏。
// 桥隧格为 [地表高度, 路面高度, 隧道位 | 东西向位 | 桥下有水位]。
type MinTerrainCell = number | null | [number | null, number, number];
interface MinTerrain {
  p?: TerrainPreset;
  s?: number;
  o?: number;
  h: MinTerrainCell[][];
}

function encodeTerrain(state: GameState): MinTerrain | undefined {
  if (!state.terrainPreset && state.terrainSeed === undefined &&
      !state.grid.some(row => row.some(t => t.heightLevel !== undefined || t.terrainSpan))) return;
  return {
    p: state.terrainPreset, s: state.terrainSeed, o: state.citizenGridOffset,
    h: state.grid.map(row => row.map((tile): MinTerrainCell => {
      const height = tile.heightLevel === undefined ? null : terrainLevel(tile);
      if (!tile.terrainSpan) return height;
      const flags = (tile.terrainSpan === 'tunnel' ? 1 : 0) |
        (tile.building.bridgeOrientation === 'ew' ? 2 : 0) | (tile.terrainWater ? 4 : 0);
      return [height, tile.routeHeight ?? 0, flags];
    })),
  };
}

function decodeTerrain(grid: Tile[][], data?: MinTerrain) {
  const preset = data?.p;
  const terrainPreset = preset === 'plain' || preset === 'coast' || preset === 'hills' || preset === 'valley'
    ? preset : undefined;
  if (data) {
    for (const row of grid) for (const tile of row) {
      const cell = data.h?.[tile.y]?.[tile.x];
      const height = Array.isArray(cell) ? cell[0] : cell;
      if (typeof height === 'number' && height >= 0 && height <= MAX_TERRAIN_LEVEL) tile.heightLevel = height;
      if (!Array.isArray(cell) || tile.building.type !== 'road') continue;
      const [, level, flags] = cell;
      if (!Number.isFinite(level) || level < 0 || level > MAX_TERRAIN_LEVEL || !Number.isInteger(flags)) continue;
      tile.terrainSpan = flags & 1 ? 'tunnel' : 'bridge';
      tile.routeHeight = level;
      tile.building.bridgeOrientation = flags & 2 ? 'ew' : 'ns';
      if ((flags & 4) && tile.terrainSpan === 'bridge') tile.terrainWater = true;
    }
  }
  return {
    terrainPreset,
    terrainSeed: Number.isSafeInteger(data?.s) ? data?.s : undefined,
    citizenGridOffset: Number.isSafeInteger(data?.o) ? data?.o : 0,
    waterBodies: terrainWaterBodies(grid, terrainPreset),
  };
}

// Minified state for sharing
interface MinState {
  v: number; // version
  n: string; // cityName
  s: number; // gridSize
  y: number; // year
  m: number; // month
  d: number; // day
  h: number; // hour
  t: number; // taxRate
  $: number; // money
  tk?: number; // 累计 tick（15 分钟/tick，v2 起）
  gv?: number; // gameVersion
  rs?: { i: number; f: number }; // realism: intensity index + feature bitmask
  sm?: (MinTileSim | null)[][]; // 写实层逐地块指标（可选）
  g: MinTile[][]; // grid (minified)
  fb?: FreeBuilding[]; // 独立实体保留原始精度，避免共享边界在加载后重叠。
  rn?: MinRoadNet;
  ds?: District[]; // 每块地只记录与上一格的编号差值，大片连续区域由 LZ 压缩。
  tr?: MinTerrain;
  ac?: { id: string; n: string; dir: string; c: boolean; d: boolean }[]; // adjacentCities
}

function decodeDistricts(data: MinState['ds'], size: number) {
  if (!Array.isArray(data)) return;
  return sanitizeDistricts(data.flatMap(d => {
    if (!Array.isArray(d?.cells)) return [];
    let cell = 0;
    return [{ ...d, cells: d.cells.map(delta => cell += Number.isSafeInteger(delta) ? delta : NaN) }];
  }), size);
}

function minifyTile(tile: Tile): MinTile {
  const result: MinTile = [
    ZONE_MAP[tile.zone],
    BUILDING_MAP[tile.building.type],
    tile.building.level,
    tile.building.population,
    tile.building.jobs,
    tile.building.powered ? 1 : 0,
    tile.building.watered ? 1 : 0,
    tile.landValue,
    tile.hasSubway ? 1 : 0,
    tile.building.constructionProgress ?? 100,
    tile.building.abandoned ? 1 : 0,
    tile.building.flipped ? 1 : 0,
    tile.hasRailOverlay ? 1 : 0,
  ];
  // 建筑风格（v3）：原版不追加，保持默认城市体积不变
  const styleId = normalizeBuildingStyleId(tile.building.style);
  const styleIndex = styleId ? BUILDING_STYLE_IDS.indexOf(styleId) : -1;

  // 桥的轴测元数据（朝向 / 起止位置 / 序号 / 跨度 / 轨道类型）丢失后会被画成
  // 默认南北向的断桥，必须随分享码一起保存。
  if (tile.building.type === 'bridge' && tile.building.bridgeOrientation) {
    result.push(styleIndex >= 0 ? styleIndex + 1 : 0);
    result.push([
      tile.building.bridgeOrientation === 'ew' ? 1 : 0,
      tile.building.bridgeVariant ?? 0,
      tile.building.bridgePosition === 'start' ? 0 : tile.building.bridgePosition === 'end' ? 2 : 1,
      tile.building.bridgeIndex ?? 0,
      tile.building.bridgeSpan ?? 1,
      // 桥面承载类型：0 道路 / 1 普速铁路 / 2 高铁高架
      tile.building.bridgeTrackType === 'hsr' ? 2 : tile.building.bridgeTrackType === 'rail' ? 1 : 0,
      BRIDGE_TYPE_CODES[tile.building.bridgeType ?? 'large'] ?? 2,
    ]);
  } else if (styleIndex >= 0) {
    result.push(styleIndex + 1);
  }
  // 朝向敏感设施（小区大门/道闸等）的方向，1=南北向、2=东西向
  if (tile.building.orientation !== undefined) {
    while (result.length < 15) result.push(0);
    result.push(tile.building.orientation + 1);
  }
  // 高铁专用轨道标记（可选，追加在末尾）：1 = railGrade 'high_speed'
  if (tile.building.type === 'rail' && tile.building.railGrade === 'high_speed') {
    while (result.length < 16) result.push(0);
    result.push(1);
  }
  // 高架层（可选，追加在末尾索引 17）：编码见 encodeElevatedLayer
  if (tile.elevated) {
    while (result.length < 17) result.push(0);
    result.push(encodeElevatedLayer(tile.elevated));
  }
  // 网格路与曲线路相交时，只有原本由曲线认领的格子才应随其拆除。
  if (tile.roadEdgeId || tile.elevated?.curve) {
    while (result.length < 18) result.push(0);
    result.push(tile.roadEdgeId || 0);
    if (tile.elevated?.curve) result.push(encodeDeckCurve(tile.elevated.curve));
  }
  const ground = tile.building.roadNames, deck = tile.elevated?.roadNames;
  if (ground || deck) {
    while (result.length < 20) result.push(0);
    result.push([shortName(ground?.x), shortName(ground?.y), shortName(deck?.x), shortName(deck?.y)]);
  }
  // 保留格内折线的原始坐标，分享后仍能精确吸附到已有端点。
  if (tile.building.fencePaths) {
    while (result.length < 21) result.push(0);
    result.push(tile.building.fencePaths);
  }
  if (tile.upperRoads?.length) {
    while (result.length < 22) result.push(0);
    result.push(tile.upperRoads.map((e): MinUpperRoad => [
      encodeElevatedLayer(e), e.curve ? encodeDeckCurve(e.curve) : 0,
      shortName(e.roadNames?.x), shortName(e.roadNames?.y),
    ]));
  }
  if (tile.building.roadDirection) {
    while (result.length < 23) result.push(0);
    result.push(ELEVATED_DIRS.indexOf(tile.building.roadDirection) + 1);
  }
  if (tile.building.streetAim) {
    while (result.length < 24) result.push(0);
    result.push(tile.building.streetAim);
  }
  return result;
}

function shortName(value: unknown): string {
  return typeof value === 'string' ? normalizeRoadName(value) : '';
}

function shortId(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, 64) : '';
}

function axisNames(x: string, y: string) {
  const a = shortName(x), b = shortName(y);
  return a || b ? { ...(a && { x: a }), ...(b && { y: b }) } : undefined;
}

function encodeRoadNet(net: RoadNet): MinRoadNet {
  return {
    i: net.nextId,
    n: Object.entries(net.nodes).map(([id, n]) => [id, n.x, n.y]),
    e: Object.values(net.edges).map(({ id, a, b, kind, len, curve, cx, cy, reversed, streetId, roadName }) => {
      const code = BUILDING_MAP[kind] * (reversed ? -1 : 1);
      const edge: MinRoadNet['e'][number] = [id, a, b, code, len];
      if (curve === 'quad' && cx !== undefined && cy !== undefined) edge[5] = [cx, cy];
      if (streetId || roadName) edge[6] = shortId(streetId);
      if (roadName) edge[7] = shortName(roadName);
      return edge;
    }),
  };
}

function decodeRoadNet(min: MinRoadNet | undefined, size: number): RoadNet | undefined {
  if (!min || !Number.isSafeInteger(min.i) || min.i < 1) return;
  const net: RoadNet = { v: 1, nodes: {}, edges: {}, nextId: min.i };
  const valid = (value: number) => Number.isFinite(value) && Math.abs(value) <= size * 3;
  for (const [id, x, y] of min.n) {
    if (!/^n\d+$/.test(id) || !valid(x) || !valid(y)) return;
    net.nodes[id] = { x, y };
  }
  for (const [id, a, b, code, len, control, streetId, roadName] of min.e) {
    const kind = BUILDING_REVERSE[Math.abs(code)];
    if (!/^e\d+$/.test(id) || !Object.hasOwn(net.nodes, a) || !Object.hasOwn(net.nodes, b) ||
        !isRoadType(kind) || !Number.isFinite(len) || len <= 0) return;
    const edge: RoadEdge = { id, a, b, kind, len, curve: 'line' };
    if (control) {
      if (!valid(control[0]) || !valid(control[1])) return;
      edge.curve = 'quad';
      [edge.cx, edge.cy] = control;
    }
    if (code < 0) edge.reversed = true;
    const street = shortId(streetId), name = shortName(roadName);
    if (street) edge.streetId = street;
    if (name) edge.roadName = name;
    net.edges[id] = edge;
  }
  return net;
}

// 高架每格只存局部端点和单位切向量。1/4096 格精度保证相邻格同一接缝取值一致。
function encodeDeckCurve({ from, to, a, b }: ElevatedCurveSpan): MinDeckCurve {
  const q = (n: number) => Math.round(n * 4096);
  return [ELEVATED_DIRS.indexOf(from) * 4 + ELEVATED_DIRS.indexOf(to),
    q(a.x), q(a.y), q(a.tx), q(a.ty), q(b.x), q(b.y), q(b.tx), q(b.ty)];
}

function decodeDeckCurve(data: MinDeckCurve): ElevatedCurveSpan | undefined {
  if (data.length !== 9 || !data.every(n => Number.isInteger(n) && Math.abs(n) <= 8192)) return;
  const [code, ax, ay, ux, uy, bx, by, vx, vy] = data;
  if (code < 0 || code >= 16) return;
  return {
    from: ELEVATED_DIRS[code >> 2], to: ELEVATED_DIRS[code & 3],
    a: { x: ax / 4096, y: ay / 4096, tx: ux / 4096, ty: uy / 4096 },
    b: { x: bx / 4096, y: by / 4096, tx: vx / 4096, ty: vy / 4096 },
  };
}

// 高架层紧凑编码：kind(1=road 2=highway 3=avenue 4=rail 5=hsr 6=station 7=hsr station) | ramp(1=up 2=down 3=both)<<3 | axis(1=ew)<<5 | flipped<<6 | high<<7
const ELEVATED_KIND_CODES: Record<string, number> = { road: 1, highway: 2, avenue: 3, rail: 4, station: 6 };
const ELEVATED_KIND_REVERSE: Record<number, 'road' | 'highway' | 'avenue' | 'rail' | 'station'> = {
  1: 'road', 2: 'highway', 3: 'avenue', 4: 'rail', 6: 'station',
};

function encodeElevatedLayer(e: ElevatedLayer): MinElevatedLayer {
  const kind = e.railGrade === 'high_speed'
    ? (e.type === 'station' ? 7 : 5)
    : (ELEVATED_KIND_CODES[e.type] ?? 1);
  const ramp = e.ramp === 'up' ? 1 : e.ramp === 'down' ? 2 : e.ramp === 'both' ? 3 : 0;
  const axis = e.axis === 'ew' ? 1 : 0;
  const flipped = e.flipped === true ? 1 : 0;
  const slope = e.slopeIndex === undefined ? 0 : e.slopeIndex + 1;
  const direction = e.oneWay ? ELEVATED_DIRS.indexOf(e.oneWay.from) * 4 + ELEVATED_DIRS.indexOf(e.oneWay.to) + 1 : 0;
  const flags = kind | (ramp << 3) | (axis << 5) | (flipped << 6) | (e.slopePart === 'high' ? 128 : 0) | (direction << 13);
  const height = deckLevel(e), base = e.baseLevel ?? 0;
  if (Number.isInteger(height) && height <= 3 && Number.isInteger(base)) {
    return flags | ((height - 1) << 8) | (slope << 10) | (base << 18);
  }
  // 高度单列后，原来的高度位和坡段位合用，容纳最长的十格坡道。
  const code = flags | (slope << 8);
  return base ? [code, levelKey(height), levelKey(base)] : [code, levelKey(height)];
}

function decodeElevatedLayer(data: MinElevatedLayer | undefined): ElevatedLayer | undefined {
  if (data === undefined) return;
  const extended = Array.isArray(data);
  const code = extended ? data[0] : data;
  if (!Number.isInteger(code) || code <= 0 || code >= (1 << (extended ? 18 : 20))) return;
  const kind = code % 8;
  if (extended && (kind > 3 || data.length < 2 || data.length > 3 || !data.every(Number.isInteger))) return;
  if (kind === 5) return { type: 'rail', railGrade: 'high_speed' };
  const axis = Math.floor(code / 32) % 2 === 1 ? 'ew' : 'ns';
  if (kind === 7) return { type: 'station', railGrade: 'high_speed', axis };
  const type = ELEVATED_KIND_REVERSE[kind];
  if (!type) return undefined;
  if (type === 'rail') return { type: 'rail' };
  if (type === 'station') return { type: 'station', axis };
  const out: ElevatedLayer = { type };
  let height: number, base: number, index: number;
  if (extended) {
    const [, highDm, lowDm = 0] = data;
    height = levelFromMeters(highDm / 10);
    base = lowDm ? levelFromMeters(lowDm / 10) : 0;
    index = ((code >> 8) & 31) - 1;
    // 拒绝越界数据，防止把损坏的高度自动吸附到另一座桥。
    if (levelKey(height) !== highDm || levelKey(base) !== lowDm) return;
  } else {
    height = 1 + ((code >> 8) & 3);
    base = code >> 18;
    index = ((code >> 10) & 7) - 1;
    if (height > 3) return;
  }
  if (base >= height) return;
  if (height !== 1) out.height = height;
  if (base) out.baseLevel = base;
  const direction = ((code >> 13) & 31) - 1;
  if (direction >= 0) {
    const from = ELEVATED_DIRS[direction >> 2], to = ELEVATED_DIRS[direction & 3];
    if (!from || from === to) return;
    out.oneWay = { from, to };
  }
  const ramp = Math.floor(code / 8) % 4;
  if (ramp !== 3 && (base || index >= 0)) return;
  if (ramp !== 0) {
    out.ramp = ramp === 1 ? 'up' : ramp === 2 ? 'down' : 'both';
    if (ramp === 3) {
      if (index < 0 && !extended && height === 1) out.slopePart = (code & 128) ? 'high' : 'low';
      else {
        const length = rampSpan(height, base);
        if (index < 0 || index >= length) return;
        out.slopeIndex = index;
        out.slopeLength = length;
        if (!index) out.slopePart = 'low';
        else if (index === out.slopeLength - 1) out.slopePart = 'high';
      }
    }
    out.axis = axis;
    out.flipped = Math.floor(code / 64) % 2 === 1 ? true : undefined;
  }
  return out;
}

function expandTile(min: MinTile, x: number, y: number): Tile {
  const building: Building = {
    type: BUILDING_REVERSE[min[1]] ?? 'grass',
    level: min[2],
    population: min[3],
    jobs: min[4],
    powered: min[5] === 1,
    watered: min[6] === 1,
    onFire: false,
    fireProgress: 0,
    age: 0,
    constructionProgress: min[9] ?? 100,
    abandoned: min[10] === 1,
    flipped: min[11] === 1,
  };
  // 建筑风格（v3 起）：第 14 项为 1 起始的风格下标
  const styleSlot = min[13];
  if (typeof styleSlot === 'number' && styleSlot > 0) {
    const styleId = normalizeBuildingStyleId(BUILDING_STYLE_IDS[styleSlot - 1]);
    if (styleId) {
      building.style = styleId;
    }
  }
  // 朝向敏感设施的方向（1=南北向，2=东西向）
  const orientationSlot = min[15];
  if (orientationSlot === 1 || orientationSlot === 2) {
    building.orientation = (orientationSlot - 1) as 0 | 1;
  }
  // 高铁专用轨道（可选末尾标记）
  const railGradeSlot = min[16];
  if (building.type === 'rail' && railGradeSlot === 1) {
    building.railGrade = 'high_speed';
  }
  // 桥的轴测元数据（新分享码携带；旧分享码在 restoreLegacyBridges 中按邻居补全）
  const bridgeMeta = min[14];
  if (building.type === 'bridge' && Array.isArray(bridgeMeta)) {
    building.bridgeOrientation = bridgeMeta[0] === 1 ? 'ew' : 'ns';
    building.bridgeVariant = bridgeMeta[1] ?? 0;
    building.bridgePosition = bridgeMeta[2] === 0 ? 'start' : bridgeMeta[2] === 2 ? 'end' : 'middle';
    building.bridgeIndex = bridgeMeta[3] ?? 0;
    building.bridgeSpan = bridgeMeta[4] ?? 1;
    building.bridgeTrackType = bridgeMeta[5] === 2 ? 'hsr' : bridgeMeta[5] === 1 ? 'rail' : 'road';
    building.bridgeType = BRIDGE_TYPE_BY_CODE[bridgeMeta[6]] ?? (building.bridgeSpan <= 1 ? 'small' : building.bridgeSpan <= 5 ? 'large' : 'suspension');
  }

  const elevated = decodeElevatedLayer(min[17]);
  if (isElevatedRoadKind(elevated) && !elevated.ramp && Array.isArray(min[19])) {
    elevated.curve = decodeDeckCurve(min[19]);
  }
  if (Array.isArray(min[20])) {
    const [gx, gy, ex, ey] = min[20];
    if (isRoadType(building.type) || building.type === 'bridge') building.roadNames = axisNames(gx, gy);
    if (isElevatedRoadKind(elevated)) elevated.roadNames = axisNames(ex, ey);
  }
  const upperRoads: ElevatedLayer[] = [];
  if (Array.isArray(min[22]) && isElevatedRoadKind(elevated) && !elevated.ramp) {
    for (const data of min[22].slice(0, MAX_DECKS - 1)) {
      if (!Array.isArray(data)) continue;
      const e = decodeElevatedLayer(data[0]);
      const previous = deckLevel(upperRoads.at(-1) ?? elevated);
      if (!isElevatedRoadKind(e) || e.ramp || levelKey(deckLevel(e)) - levelKey(previous) < MIN_CLEARANCE_METERS * 10) continue;
      if (Array.isArray(data[1])) e.curve = decodeDeckCurve(data[1]);
      e.roadNames = axisNames(data[2], data[3]);
      upperRoads.push(e);
    }
  }
  if (min[23] && (building.type === 'road_oneway' || building.type === 'road_ramp' || building.type === 'bridge')) {
    building.roadDirection = ELEVATED_DIRS[min[23] - 1];
  }
  const aim = min[24];
  if (Array.isArray(aim) && aim.length === 2 && aim.every(n => Number.isFinite(n) && Math.abs(n) <= 3)) {
    building.streetAim = aim;
  }
  if (min[21] && isWall(building.type) && validFencePaths(min[21])) building.fencePaths = min[21];

  return {
    x,
    y,
    zone: ZONE_REVERSE[min[0]] ?? 'none',
    building,
    landValue: min[7],
    pollution: 0,
    crime: 0,
    traffic: 0,
    hasSubway: min[8] === 1,
    hasRailOverlay: min[12] === 1,
    ...(elevated ? { elevated } : {}),
    ...(upperRoads.length ? { upperRoads } : {}),
  };
}

const BRIDGE_TYPE_CODES: Record<string, number> = { small: 0, medium: 1, large: 2, suspension: 3 };
const BRIDGE_TYPE_BY_CODE = ['small', 'medium', 'large', 'suspension'] as const;

const BRIDGE_VARIANT_COUNT: Record<string, number> = { small: 3, medium: 3, large: 2, suspension: 2 };

/**
 * 旧分享码没有保存桥的轴测元数据（bridgeOrientation / bridgeSpan 等），读档后
 * 所有桥都会退化成“默认南北向、单格跨度”的错误外观（与道路错位、悬索缺失）。
 * 这里按相邻格把连续的桥面重新拼回一座完整的桥：判定走向、起止、序号、跨度、
 * 桥型，以及跨河铁路桥的轨道类型。
 */
function restoreLegacyBridges(grid: Tile[][], gridSize: number): void {
  const bridgeAt = (x: number, y: number): Building | null => {
    if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return null;
    const b = grid[y]?.[x]?.building;
    return b?.type === 'bridge' ? b : null;
  };
  const isLegacy = (b: Building | null): boolean => !!b && !b.bridgeOrientation;
  const visited = new Set<number>();

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (!isLegacy(bridgeAt(x, y)) || visited.has(y * gridSize + x)) continue;

      // 连续同段桥格在两条轴上的长度，较长者即为桥的走向
      const armLength = (dx: number, dy: number): number => {
        let n = 0;
        let cx = x + dx;
        let cy = y + dy;
        while (isLegacy(bridgeAt(cx, cy))) { n++; cx += dx; cy += dy; }
        return n;
      };
      const xLen = 1 + armLength(-1, 0) + armLength(1, 0);
      const yLen = 1 + armLength(0, -1) + armLength(0, 1);
      const orientation: 'ns' | 'ew' = xLen >= yLen ? 'ns' : 'ew';
      const dx = orientation === 'ns' ? 1 : 0;
      const dy = orientation === 'ns' ? 0 : 1;

      // 回到该段起点，沿轴向收集整段桥格（起点 = 视图/世界坐标较小的一端）
      let sx = x;
      let sy = y;
      while (isLegacy(bridgeAt(sx - dx, sy - dy))) { sx -= dx; sy -= dy; }
      const run: Array<{ x: number; y: number }> = [];
      let cx = sx;
      let cy = sy;
      while (isLegacy(bridgeAt(cx, cy))) {
        run.push({ x: cx, y: cy });
        visited.add(cy * gridSize + cx);
        cx += dx;
        cy += dy;
      }

      const span = run.length;
      const touchesHsr = (px: number, py: number): boolean => {
        if (px < 0 || py < 0 || px >= gridSize || py >= gridSize) return false;
        const t = grid[py]?.[px];
        return !!t && t.building.type === 'rail' && t.building.railGrade === 'high_speed';
      };
      const touchesRail = (px: number, py: number): boolean => {
        if (px < 0 || py < 0 || px >= gridSize || py >= gridSize) return false;
        const t = grid[py]?.[px];
        return !!t && ((t.building.type === 'rail' && t.building.railGrade !== 'high_speed') || t.hasRailOverlay === true);
      };
      const trackType: 'road' | 'rail' | 'hsr' =
        touchesHsr(sx - dx, sy - dy) && touchesHsr(cx, cy)
          ? 'hsr'
          : touchesRail(sx - dx, sy - dy) && touchesRail(cx, cy)
            ? 'rail'
            : 'road';
      const bridgeType = span === 1 ? 'small' : span <= 5 ? 'large' : 'suspension';
      const variantSeed = (((run[0].x * 31 + run[0].y * 17) % 100) + 100) % 100;
      const variant = variantSeed % (BRIDGE_VARIANT_COUNT[bridgeType] ?? 1);

      run.forEach((pos, index) => {
        const b = grid[pos.y][pos.x].building;
        b.bridgeOrientation = orientation;
        b.bridgeVariant = variant;
        b.bridgePosition = span === 1 ? 'start' : index === 0 ? 'start' : index === span - 1 ? 'end' : 'middle';
        b.bridgeIndex = index;
        b.bridgeSpan = span;
        b.bridgeTrackType = trackType;
        b.bridgeType = bridgeType;
      });
    }
  }
}

/**
 * Compress game state to URL-safe string
 */
export function compressGameState(state: GameState): string {
  const intensityIdx = state.realism?.intensity === 'casual' ? 0 : state.realism?.intensity === 'hardcore' ? 2 : 1;
  let featureMask = 0;
  if (state.realism?.features) {
    const keys: Array<keyof typeof state.realism.features> = [
      'traffic', 'services', 'environment', 'landValue', 'development', 'satisfaction', 'utilities', 'weather',
    ];
    keys.forEach((key, idx) => {
      if (state.realism.features[key]) featureMask |= (1 << idx);
    });
  }
  const terrain = encodeTerrain(state);
  const minState: MinState = {
    v: terrain ? 4 : 3, // v4 携带可编辑地形，旧城继续使用原有分享格式。
    tr: terrain,
    n: state.cityName,
    s: state.gridSize,
    y: state.year,
    m: state.month,
    d: state.day,
    h: state.hour,
    t: state.taxRate,
    $: state.stats.money,
    tk: state.tick ?? 48,
    gv: state.gameVersion ?? 1,
    rs: { i: intensityIdx, f: featureMask },
    sm: state.grid.map(row => row.map(tile => {
      if (!tile.sim) return null;
      return [
        Math.round(tile.sim.accessibility),
        Math.round(tile.sim.noise),
        Math.round(tile.sim.developScore),
      ] as MinTileSim;
    })),
    g: state.grid.map(row => row.map(tile => minifyTile(tile))),
    fb: state.freeBuildings?.length ? state.freeBuildings : undefined,
    rn: state.roadNet && Object.keys(state.roadNet.edges).length ? encodeRoadNet(state.roadNet) : undefined,
    ds: state.districts?.length ? state.districts.map(d => ({
      ...d, cells: d.cells.map((cell, i) => cell - (d.cells[i - 1] ?? 0)),
    })) : undefined,
  };

  // Include adjacent cities if any are discovered
  if (state.adjacentCities && state.adjacentCities.length > 0) {
    minState.ac = state.adjacentCities.map(city => ({
      id: city.id,
      n: city.name,
      dir: city.direction[0], // just first letter
      c: city.connected,
      d: city.discovered,
    }));
  }

  const json = JSON.stringify(minState);
  return compressToEncodedURIComponent(json);
}

/**
 * Decompress URL string back to partial game state
 * Returns partial state that should be merged with a fresh game state
 */
export function decompressGameState(compressed: string): Partial<GameState> | null {
  try {
    const json = decompressFromEncodedURIComponent(compressed);
    if (!json) return null;

    const min: MinState = JSON.parse(json);
    
    // Version check for future compatibility（v1 旧分享按缺省字段降级解析，v2 起包含写实层字段，v3 起包含建筑风格）
    if (min.v !== 1 && min.v !== 2 && min.v !== 3 && min.v !== 4) {
      console.warn('Unknown share state version:', min.v);
    }

    // Rebuild the grid
    if (!Array.isArray(min.g) || min.g.length !== min.s ||
        min.g.some(row => !Array.isArray(row) || row.length !== min.s) || !validFreeBuildings(min.fb, min.s)) return null;
    const roadNet = decodeRoadNet(min.rn, min.s);
    const grid: Tile[][] = min.g.map((row, y) => 
      row.map((minTile, x) => {
        const tile = expandTile(minTile, x, y);
        const edgeId = minTile[18];
        if (typeof edgeId === 'string' && roadNet && Object.hasOwn(roadNet.edges, edgeId) &&
            isRoadType(tile.building.type)) tile.roadEdgeId = edgeId;
        const sim = min.sm?.[y]?.[x];
        if (sim) {
          tile.sim = {
            accessibility: sim[0],
            noise: sim[1],
            developScore: sim[2],
            landValue: tile.landValue,
            pollution: tile.pollution,
          };
        }
        return tile;
      })
    );
    // 旧分享码缺少桥的轴测元数据，按邻居补全，避免桥画成错向的断桥
    restoreLegacyBridges(grid, min.s);

    const intensity = min.v >= 2 && min.rs
      ? (min.rs.i === 0 ? 'casual' : min.rs.i === 2 ? 'hardcore' : 'realistic')
      : 'realistic';
    const featureKeys = [
      'traffic', 'services', 'environment', 'landValue', 'development', 'satisfaction', 'utilities', 'weather',
    ] as const;
    const features = {
      traffic: true,
      services: true,
      environment: true,
      landValue: true,
      development: true,
      satisfaction: true,
      utilities: true,
      weather: true,
    } as Record<(typeof featureKeys)[number], boolean>;
    if (min.v >= 2 && min.rs) {
      featureKeys.forEach((key, idx) => {
        features[key] = (min.rs!.f & (1 << idx)) !== 0;
      });
    }

    // Rebuild adjacent cities
    const adjacentCities = min.ac?.map(city => ({
      id: city.id,
      name: city.n,
      direction: (city.dir === 'n' ? 'north' : city.dir === 's' ? 'south' : city.dir === 'e' ? 'east' : 'west') as 'north' | 'south' | 'east' | 'west',
      connected: city.c,
      discovered: city.d,
    })) ?? [];

    const terrain = decodeTerrain(grid, min.tr);
    const restoredGrid = roadNet ? reassignFreeRoadTiles(grid, roadNet) : grid;
    bindFreeBuildings(restoredGrid, min.fb);
    return {
      cityName: min.n,
      gridSize: min.s,
      year: min.y,
      month: min.m,
      day: min.d,
      hour: min.h,
      tick: min.tk ?? 48,
      gameVersion: min.gv ?? 0,
      taxRate: min.t,
      effectiveTaxRate: min.t,
      realism: { intensity, features } as GameState['realism'],
      ...terrain,
      // 按路网恢复每格各类车辆的通行方向。旧分享码无向量层时仍使用原网格。
      grid: restoredGrid,
      freeBuildings: min.fb,
      roadNet,
      districts: decodeDistricts(min.ds, min.s),
      adjacentCities,
      stats: {
        money: min.$,
        population: 0, // Will be recalculated
        jobs: 0, // Will be recalculated
        income: 0,
        expenses: 0,
        happiness: 50,
        health: 50,
        education: 50,
        safety: 50,
        environment: 50,
        demand: { residential: 0, commercial: 0, industrial: 0 },
      },
    };
  } catch (e) {
    console.error('Failed to decompress game state:', e);
    return null;
  }
}

/**
 * Create a shareable URL for the current game state
 */
export function createShareUrl(state: GameState): string {
  const compressed = compressGameState(state);
  const baseUrl = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '';
  return `${baseUrl}#s=${compressed}`;
}

/**
 * Extract compressed state from URL hash if present
 */
export function getStateFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  
  const hash = window.location.hash;
  if (!hash || !hash.startsWith('#s=')) return null;
  
  return hash.substring(3); // Remove '#s='
}

/**
 * Copy share URL to clipboard
 */
export async function copyShareUrl(state: GameState): Promise<boolean> {
  try {
    const url = createShareUrl(state);
    await navigator.clipboard.writeText(url);
    return true;
  } catch (e) {
    console.error('Failed to copy share URL:', e);
    return false;
  }
}
