// Share state utility - compress game state for URL sharing
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { GameState, Tile, Building, ZoneType, BuildingType } from '@/types/game';
import { BASE_DECOR_DEFINITIONS, EXTRA_DECOR_DEFINITIONS } from '@/games/isocity/types/decorations';
import { BASE_LANDMARK_DEFINITIONS } from '@/games/isocity/types/landmarks';
import { CITY_BUILDINGS } from '@/games/isocity/types/cityBuildings';
import { PARKING_DEFINITIONS } from '@/games/isocity/types/parking';
import { TRANSIT_DEFINITIONS } from '@/games/isocity/types/transit';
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
type MinTile = [number, number, number, number, number, number, number, number, number, number, number, number, number, number?, MinBridgeMeta?, number?, number?];
// 写实层紧凑地块指标：[accessibility, noise, developScore]
type MinTileSim = [number, number, number];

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
  ac?: { id: string; n: string; dir: string; c: boolean; d: boolean }[]; // adjacentCities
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
  return result;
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
  const minState: MinState = {
    v: 3, // version for future compatibility（v2：写实化字段；v3：逐栋建筑风格）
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
    if (min.v !== 1 && min.v !== 2 && min.v !== 3) {
      console.warn('Unknown share state version:', min.v);
    }

    // Rebuild the grid
    const grid: Tile[][] = min.g.map((row, y) => 
      row.map((minTile, x) => {
        const tile = expandTile(minTile, x, y);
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
      grid,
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
