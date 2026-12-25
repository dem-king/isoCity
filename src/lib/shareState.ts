// Share state utility - compress game state for URL sharing
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { GameState, Tile, Building, ZoneType, BuildingType } from '@/types/game';
import { DECOR_BUILDING_TYPES } from '@/games/isocity/types/decorations';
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
  // 装饰元素
  ...DECOR_BUILDING_TYPES,
];

const BUILDING_MAP: Record<BuildingType, number> = BUILDING_TYPES.reduce((acc, type, idx) => {
  acc[type] = idx;
  return acc;
}, {} as Record<BuildingType, number>);

const BUILDING_REVERSE: Record<number, BuildingType> = BUILDING_TYPES.reduce((acc, type, idx) => {
  acc[idx] = type;
  return acc;
}, {} as Record<number, BuildingType>);

// Minified tile representation: [zone, buildingType, level, population, jobs, powered, watered, landValue, hasSubway, constructionProgress, abandoned, flipped, hasRailOverlay, styleIndex?]
// styleIndex（v3 起，1 起始）对应 BUILDING_STYLE_IDS 下标 + 1；缺省/0 表示原版风格
type MinTile = [number, number, number, number, number, number, number, number, number, number, number, number, number, number?];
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
  if (styleId) {
    const styleIndex = BUILDING_STYLE_IDS.indexOf(styleId);
    if (styleIndex >= 0) {
      result.push(styleIndex + 1);
    }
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
