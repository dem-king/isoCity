// Consolidated GameContext for the SimCity-like game
'use client';

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, useRef } from 'react';
import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import { serializeAndCompressAsync } from '@/lib/saveWorkerManager';
import { simulateTick, START_YEAR } from '@/lib/simulation';
import { INFINITE_MONEY, canAffordMoney, receiveMoney, spendMoney } from '@/lib/money';
import {
  Budget,
  BuildingType,
  GameState,
  SavedCityMeta,
  Tool,
  TOOL_INFO,
  ZoneType,
} from '@/types/game';
import { DECOR_TOOL_BUILDING_MAP, isFenceType } from '@/games/isocity/types/decorations';
import { LANDMARK_TOOL_BUILDING_MAP } from '@/games/isocity/types/landmarks';
import { isOrientedDecorType, type DecorOrientation } from '@/games/isocity/types/orientation';
import {
  bulldozeTile,
  createInitialGameState,
  DEFAULT_GRID_SIZE,
  expandGrid,
  shrinkGrid,
  placeBuilding,
  placeZoneArea,
  placeSubway,
  placeWaterTerraform,
  placeLandTerraform,
  checkForDiscoverableCities,
  generateRandomAdvancedCity,
  createBridgesOnPath,
  upgradeServiceBuilding,
} from '@/lib/simulation';
import {
  SPRITE_PACKS,
  DEFAULT_BUILDING_STYLE_ID,
  getBuildingStylePack,
  normalizeBuildingStyleId,
  supportsBuildingStyle,
  SpritePack,
} from '@/lib/renderConfig';
import { RoadMaterial, setActiveRoadMaterial } from '@/lib/roadTheme';
import { migrateGameState } from '@/games/isocity/realism/state';
import { advanceCalendarByTicks, computeClock } from '@/games/isocity/realism/clock';
import { resolveRealismConfig, TICKS_PER_DAY } from '@/games/isocity/config/realism';
import type {
  RealismFeatureSwitches,
  RealismIntensity,
  TileCoord,
} from '@/games/isocity/types/realism';
import { applyBlueprintToState, type BlueprintSlot } from '@/games/isocity/blueprints';
import { addRecentTool } from '@/lib/recentTools';
import { saveGet, saveRemove, saveSet } from '@/lib/saveStorage';

const STORAGE_KEY = 'isocity-game-state';
const SAVED_CITY_STORAGE_KEY = 'isocity-saved-city'; // For restoring after viewing shared city
const SAVED_CITIES_INDEX_KEY = 'isocity-saved-cities-index'; // Index of all saved cities
const SAVED_CITY_PREFIX = 'isocity-city-'; // Prefix for individual saved city states
const BUILDING_STYLE_STORAGE_KEY = 'isocity-building-style';
const LEGACY_SPRITE_PACK_STORAGE_KEY = 'isocity-sprite-pack';
const DAY_NIGHT_MODE_STORAGE_KEY = 'isocity-day-night-mode';
const ROAD_MATERIAL_STORAGE_KEY = 'isocity-road-material';

export type DayNightMode = 'auto' | 'day' | 'night';

// Info about a saved city (for restore functionality)
export type SavedCityInfo = {
  cityName: string;
  population: number;
  money: number;
  savedAt: number;
} | null;

type GameContextValue = {
  state: GameState;
  // PERF: Ref to latest state for real-time access without React re-renders
  // Canvas should use this instead of state.grid for smooth updates
  latestStateRef: React.RefObject<GameState>;
  setTool: (tool: Tool) => void;
  setSpeed: (speed: 0 | 1 | 2 | 3) => void;
  setTaxRate: (rate: number) => void;
  setActivePanel: (panel: GameState['activePanel']) => void;
  setBudgetFunding: (key: keyof Budget, funding: number) => void;
  upgradeServiceBuilding: (x: number, y: number) => boolean; // Returns true if upgrade succeeded
  placeAtTile: (x: number, y: number, isRemote?: boolean, styleOverride?: string, toolOverride?: Tool) => void;
  zoneArea: (start: TileCoord, end: TileCoord, tool: Tool) => void;
  setPlaceCallback: (callback: ((args: { x: number; y: number; tool: Tool; style?: string }) => void) | null) => void;
  finishTrackDrag: (pathTiles: { x: number; y: number }[], trackType: 'road' | 'rail' | 'hsr', isRemote?: boolean) => void; // Create bridges after road/rail drag
  setBridgeCallback: (callback: ((args: { pathTiles: { x: number; y: number }[]; trackType: 'road' | 'rail' | 'hsr' }) => void) | null) => void;
  connectToCity: (cityId: string) => void;
  discoverCity: (cityId: string) => void;
  checkAndDiscoverCities: (onDiscover?: (city: { id: string; direction: 'north' | 'south' | 'east' | 'west'; name: string }) => void) => void;
  setDisastersEnabled: (enabled: boolean) => void;
  newGame: (name?: string, size?: number) => void;
  loadState: (stateString: string) => boolean;
  exportState: () => string;
  generateRandomCity: () => void;
  expandCity: () => void;
  shrinkCity: () => boolean;
  hasExistingGame: boolean;
  isStateReady: boolean; // True when initial state loading is complete
  isSaving: boolean;
  addMoney: (amount: number) => void;
  addNotification: (title: string, description: string, icon: string) => void;
  // 建筑风格（逐栋自由选择，不再全局切换主题）
  currentStyle: SpritePack;
  buildingStyles: SpritePack[];
  setCurrentStyle: (styleId: string) => void;
  setBuildingStyle: (x: number, y: number, styleId: string) => void;
  // 朝向敏感设施（小区大门/道闸等）的放置朝向与单栋调整
  placementOrientation: DecorOrientation | undefined;
  setPlacementOrientation: (orientation: DecorOrientation | undefined) => void;
  togglePlacementOrientation: () => void;
  setBuildingOrientation: (x: number, y: number, orientation: DecorOrientation) => void;
  // Day/night mode override
  dayNightMode: DayNightMode;
  setDayNightMode: (mode: DayNightMode) => void;
  // Road surface material preference
  roadMaterial: RoadMaterial;
  setRoadMaterial: (material: RoadMaterial) => void;
  visualHour: number; // The hour to use for rendering (respects day/night mode override)
  tickIntervalMs: number;
  // 写实强度与单项开关
  setRealismIntensity: (intensity: RealismIntensity) => void;
  setRealismFeature: (feature: keyof RealismFeatureSwitches, enabled: boolean) => void;
  // 时间快捷：跳到次日清晨 06:00 / 锁在黄昏 18:00
  jumpToNextMorning: () => void;
  duskLock: boolean;
  toggleDuskLock: () => void;
  // 撤销栈（Ctrl+Z）：放置/拆除/分区/刷子/升级/蓝图印章
  undo: () => boolean;
  canUndo: boolean;
  undoLabel: string | null;
  // 重做栈（Ctrl+Shift+Z / Ctrl+Y）
  redo: () => boolean;
  canRedo: boolean;
  redoLabel: string | null;
  beginUndoTransaction: (label: string) => void;
  endUndoTransaction: () => void;
  // 蓝图库印章
  blueprintStamp: BlueprintSlot | null;
  setBlueprintStamp: (bp: BlueprintSlot | null) => void;
  stampBlueprintAt: (bp: BlueprintSlot, x: number, y: number) => { ok: boolean; reason?: string };
  // Save/restore city for shared links
  saveCurrentCityForRestore: () => void;
  restoreSavedCity: () => boolean;
  getSavedCityInfo: () => SavedCityInfo;
  clearSavedCity: () => void;
  // Multi-city save system
  savedCities: SavedCityMeta[];
  saveCity: () => void;
  loadSavedCity: (cityId: string) => boolean;
  deleteSavedCity: (cityId: string) => void;
  renameSavedCity: (cityId: string, newName: string) => void;
};

const GameContext = createContext<GameContextValue | null>(null);

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

// Keep the render-to-ref sync before paint on the client, but avoid SSR warnings.
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const toolBuildingMap: Partial<Record<Tool, BuildingType>> = {
  road: 'road',
  road_oneway: 'road_oneway',
  pedestrian_path: 'pedestrian_path',
  highway: 'highway',
  avenue: 'avenue',
  bike_lane: 'bike_lane',
  cobblestone_road: 'cobblestone_road',
  dirt_road: 'dirt_road',
  road_ramp: 'road_ramp',
  community_road: 'community_road',
  community_path: 'community_path',
  fire_lane: 'fire_lane',
  garage_ramp: 'garage_ramp',
  rail: 'rail',
  hsr: 'rail',
  rail_station: 'rail_station',
  tree: 'tree',
  police_station: 'police_station',
  fire_station: 'fire_station',
  hospital: 'hospital',
  school: 'school',
  university: 'university',
  // Manually placeable growth buildings
  house_small: 'house_small',
  house_medium: 'house_medium',
  mansion: 'mansion',
  apartment_low: 'apartment_low',
  apartment_high: 'apartment_high',
  shop_small: 'shop_small',
  shop_medium: 'shop_medium',
  office_low: 'office_low',
  office_high: 'office_high',
  mall: 'mall',
  factory_small: 'factory_small',
  factory_medium: 'factory_medium',
  factory_large: 'factory_large',
  warehouse: 'warehouse',
  // Services-2 sheet buildings
  satellite_station: 'satellite_station',
  research_lab: 'research_lab',
  data_center: 'data_center',
  nuclear_plant: 'nuclear_plant',
  future_city: 'future_city',
  recycling_center: 'recycling_center',
  logistics_center: 'logistics_center',
  industrial_complex: 'industrial_complex',
  chemical_plant: 'chemical_plant',
  eco_factory: 'eco_factory',
  sewage_treatment: 'sewage_treatment',
  water_treatment: 'water_treatment',
  water_recycling: 'water_recycling',
  green_energy_plant: 'green_energy_plant',
  desalination_plant: 'desalination_plant',
  military_base: 'military_base',
  army_barracks: 'army_barracks',
  tank_factory: 'tank_factory',
  military_airport: 'military_airport',
  shield_dome: 'shield_dome',
  prison: 'prison',
  heavy_factory: 'heavy_factory',
  construction_site: 'construction_site',
  aircraft_hangar: 'aircraft_hangar',
  high_tech_complex: 'high_tech_complex',
  park: 'park',
  park_large: 'park_large',
  tennis: 'tennis',
  power_plant: 'power_plant',
  water_tower: 'water_tower',
  subway_station: 'subway_station',
  stadium: 'stadium',
  museum: 'museum',
  airport: 'airport',
  space_program: 'space_program',
  city_hall: 'city_hall',
  amusement_park: 'amusement_park',
  // New parks
  basketball_courts: 'basketball_courts',
  playground_small: 'playground_small',
  playground_large: 'playground_large',
  baseball_field_small: 'baseball_field_small',
  soccer_field_small: 'soccer_field_small',
  football_field: 'football_field',
  baseball_stadium: 'baseball_stadium',
  community_center: 'community_center',
  office_building_small: 'office_building_small',
  swimming_pool: 'swimming_pool',
  skate_park: 'skate_park',
  mini_golf_course: 'mini_golf_course',
  bleachers_field: 'bleachers_field',
  go_kart_track: 'go_kart_track',
  amphitheater: 'amphitheater',
  greenhouse_garden: 'greenhouse_garden',
  animal_pens_farm: 'animal_pens_farm',
  cabin_house: 'cabin_house',
  campground: 'campground',
  marina_docks_small: 'marina_docks_small',
  pier_large: 'pier_large',
  roller_coaster_small: 'roller_coaster_small',
  community_garden: 'community_garden',
  pond_park: 'pond_park',
  park_gate: 'park_gate',
  mountain_lodge: 'mountain_lodge',
  mountain_trailhead: 'mountain_trailhead',
  // 摩天大楼与城市地标
  ...LANDMARK_TOOL_BUILDING_MAP,
  // 装饰元素（水景 / 街道家具 / 景观树木 / 摊位）
  ...DECOR_TOOL_BUILDING_MAP,
};

const toolZoneMap: Partial<Record<Tool, ZoneType>> = {
  zone_residential: 'residential',
  zone_commercial: 'commercial',
  zone_industrial: 'industrial',
  zone_dezone: 'none',
};

/** 撤销栈里展示的动作名称 */
const TOOL_ACTION_LABEL: Partial<Record<Tool, string>> = {
  bulldoze: '拆除',
  road: '铺设道路',
  road_oneway: '铺设单行道',
  pedestrian_path: '铺设步行街',
  bike_lane: '铺设自行车道',
  highway: '铺设高速公路',
  avenue: '铺设林荫大道',
  cobblestone_road: '铺设鹅卵石路',
  dirt_road: '铺设泥土路',
  road_ramp: '铺设匝道',
  community_road: '铺设小区车行道',
  community_path: '铺设宅间步道',
  fire_lane: '铺设消防通道',
  garage_ramp: '铺设地库坡道',
  rail: '铺设铁路',
  hsr: '铺设高铁轨道',
  subway: '铺设地铁',
  tree: '种植树木',
  zone_residential: '划定住宅区',
  zone_commercial: '划定商业区',
  zone_industrial: '划定工业区',
  zone_dezone: '取消分区',
  zone_water: '填海造陆',
  zone_land: '填湖造地',
};

// Load game state from localStorage
// Supports both compressed (lz-string) and uncompressed (legacy) formats
function loadGameState(): GameState | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = saveGet(STORAGE_KEY);
    if (saved) {
      // Try to decompress first (new format)
      // If it fails or returns null/garbage, fall back to parsing as plain JSON (legacy format)
      let jsonString = decompressFromUTF16(saved);
      
      // Check if decompression returned valid-looking JSON (should start with '{')
      // lz-string can return garbage strings when given invalid input
      if (!jsonString || !jsonString.startsWith('{')) {
        // Check if the saved string itself looks like JSON (legacy uncompressed format)
        if (saved.startsWith('{')) {
          jsonString = saved;
        } else {
          // Data is corrupted - clear it and return null
          console.error('Corrupted save data detected, clearing...');
          saveRemove(STORAGE_KEY);
          return null;
        }
      }
      
      const parsed = JSON.parse(jsonString);
      // Validate it has essential properties
      if (parsed && 
          parsed.grid && 
          Array.isArray(parsed.grid) &&
          parsed.gridSize && 
          typeof parsed.gridSize === 'number' &&
          parsed.stats &&
          parsed.stats.money !== undefined &&
          parsed.stats.population !== undefined) {
        // Migrate park_medium to park_large
        if (parsed.grid) {
          for (let y = 0; y < parsed.grid.length; y++) {
            for (let x = 0; x < parsed.grid[y].length; x++) {
              if (parsed.grid[y][x]?.building?.type === 'park_medium') {
                parsed.grid[y][x].building.type = 'park_large';
              }
            }
          }
        }
        // Migrate selectedTool if it's park_medium
        if (parsed.selectedTool === 'park_medium') {
          parsed.selectedTool = 'park_large';
        }
        // Ensure adjacentCities and waterBodies exist for backward compatibility
        if (!parsed.adjacentCities) {
          parsed.adjacentCities = [];
        }
        // Migrate adjacentCities to have 'discovered' property
        for (const city of parsed.adjacentCities) {
          if (city.discovered === undefined) {
            // Old cities that exist are implicitly discovered (they were visible in the old system)
            city.discovered = true;
          }
        }
        if (!parsed.waterBodies) {
          parsed.waterBodies = [];
        }
        // Ensure cities exists for multi-city support
        if (!parsed.cities) {
          // Create a default city covering the entire map
          parsed.cities = [{
            id: parsed.id || 'default-city',
            name: parsed.cityName || 'City',
            bounds: {
              minX: 0,
              minY: 0,
              maxX: (parsed.gridSize || 50) - 1,
              maxY: (parsed.gridSize || 50) - 1,
            },
            economy: {
              population: parsed.stats?.population || 0,
              jobs: parsed.stats?.jobs || 0,
              income: parsed.stats?.income || 0,
              expenses: parsed.stats?.expenses || 0,
              happiness: parsed.stats?.happiness || 50,
              lastCalculated: 0,
            },
            color: '#3b82f6',
          }];
        }
        // Ensure hour exists for day/night cycle
        if (parsed.hour === undefined) {
          parsed.hour = 12; // Default to noon
        }
        // Ensure effectiveTaxRate exists for lagging tax effect
        if (parsed.effectiveTaxRate === undefined) {
          parsed.effectiveTaxRate = parsed.taxRate ?? 9; // Start at current tax rate
        }
        // Migrate constructionProgress for existing buildings (they're already built)
        if (parsed.grid) {
          for (let y = 0; y < parsed.grid.length; y++) {
            for (let x = 0; x < parsed.grid[y].length; x++) {
              if (parsed.grid[y][x]?.building && parsed.grid[y][x].building.constructionProgress === undefined) {
                parsed.grid[y][x].building.constructionProgress = 100; // Existing buildings are complete
              }
              // Migrate abandoned property for existing buildings (they're not abandoned)
              if (parsed.grid[y][x]?.building && parsed.grid[y][x].building.abandoned === undefined) {
                parsed.grid[y][x].building.abandoned = false;
              }
            }
          }
        }
        // Ensure gameVersion exists for backward compatibility
        if (parsed.gameVersion === undefined) {
          parsed.gameVersion = 0;
        }
        // Migrate to include UUID if missing
        if (!parsed.id) {
          parsed.id = generateUUID();
        }
        // 无限金币：旧存档读入时把资金固定为无限
        parsed.stats.money = INFINITE_MONEY;
        // 起始年份迁移：旧存档早于 START_YEAR 的统一推进到起始年份
        if (typeof parsed.year !== 'number' || parsed.year < START_YEAR) {
          parsed.year = START_YEAR;
        }
        return migrateGameState(parsed) as GameState;
      } else {
        saveRemove(STORAGE_KEY);
      }
    }
  } catch (e) {
    console.error('Failed to load game state:', e);
    // Clear corrupted data
    try {
      saveRemove(STORAGE_KEY);
    } catch (clearError) {
      console.error('Failed to clear corrupted game state:', clearError);
    }
  }
  return null;
}

// Optimize game state for saving by removing unnecessary/transient data
function optimizeStateForSave(state: GameState): GameState {
  // Create a shallow copy to avoid mutating the original
  const optimized = { ...state };
  
  // Clear notifications (they're transient)
  optimized.notifications = [];
  
  // Clear advisor messages (they're regenerated each tick)
  optimized.advisorMessages = [];
  
  // Limit history to last 50 entries (instead of 100)
  if (optimized.history && optimized.history.length > 50) {
    optimized.history = optimized.history.slice(-50);
  }
  
  return optimized;
}

// Try to free up localStorage space by clearing old/unused data
function tryFreeLocalStorageSpace(): void {
  try {
    // Clear any old saved city restore data
    saveRemove(SAVED_CITY_STORAGE_KEY);
    
    // Clear sprite test data if any
    localStorage.removeItem('isocity_sprite_test');
    
    // Clear any other temporary keys
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('isocity_temp_')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  } catch (e) {
    console.error('Failed to free localStorage space:', e);
  }
}

// An older autosave can finish after switching or clearing the current city.
let currentSaveRevision = 0;

async function saveGameStateAsync(state: GameState): Promise<void> {
  if (typeof window === 'undefined') return;
  
  // Validate state before saving
  if (!state || !state.grid || !state.gridSize || !state.stats) {
    console.error('Invalid game state, cannot save', { state, hasGrid: !!state?.grid, hasGridSize: !!state?.gridSize, hasStats: !!state?.stats });
    return;
  }
  
  try {
    const revision = ++currentSaveRevision;
    const optimizedState = optimizeStateForSave(state);
    const compressed = await serializeAndCompressAsync(optimizedState, { chunkGrid: true });
    if (revision !== currentSaveRevision) return;
    
    // Check size limit
    if (compressed.length > 5 * 1024 * 1024) {
      console.error('Compressed game state too large to save:', compressed.length, 'chars');
      return;
    }
    
    // Write only the latest snapshot to localStorage and the sync queue.
    try {
      saveSet(STORAGE_KEY, compressed);
    } catch (quotaError) {
      if (quotaError instanceof DOMException && (quotaError.code === 22 || quotaError.code === 1014)) {
        console.warn('localStorage quota exceeded, trying to free space...');
        tryFreeLocalStorageSpace();
        try {
          saveSet(STORAGE_KEY, compressed);
        } catch {
          console.error('localStorage still full after cleanup');
        }
      }
    }
  } catch (e) {
    console.error('Failed to save game state:', e);
  }
}

// Wrapper that takes a callback for compatibility with existing code
function saveGameState(state: GameState, callback?: () => void): void {
  saveGameStateAsync(state).finally(() => {
    callback?.();
  });
}

// Clear saved game state
function clearGameState(): void {
  if (typeof window === 'undefined') return;
  currentSaveRevision++;
  try {
    saveRemove(STORAGE_KEY);
  } catch (e) {
    console.error('Failed to clear game state:', e);
  }
}

// Load current brush style id from localStorage (旧主题偏好迁移为默认画笔风格)
function loadBuildingStyleId(): string {
  if (typeof window === 'undefined') return DEFAULT_BUILDING_STYLE_ID;
  try {
    const saved = localStorage.getItem(BUILDING_STYLE_STORAGE_KEY)
      ?? localStorage.getItem(LEGACY_SPRITE_PACK_STORAGE_KEY);
    if (saved && SPRITE_PACKS.some(p => p.id === saved)) {
      return saved;
    }
  } catch (e) {
    console.error('Failed to load building style preference:', e);
  }
  return DEFAULT_BUILDING_STYLE_ID;
}

// Save current brush style id to localStorage
function saveBuildingStyleId(styleId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BUILDING_STYLE_STORAGE_KEY, styleId);
  } catch (e) {
    console.error('Failed to save building style preference:', e);
  }
}

// Load day/night mode from localStorage
function loadDayNightMode(): DayNightMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const saved = localStorage.getItem(DAY_NIGHT_MODE_STORAGE_KEY);
    if (saved === 'auto' || saved === 'day' || saved === 'night') {
      return saved;
    }
  } catch (e) {
    console.error('Failed to load day/night mode preference:', e);
  }
  return 'auto';
}

// Save day/night mode to localStorage
function saveDayNightMode(mode: DayNightMode): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DAY_NIGHT_MODE_STORAGE_KEY, mode);
  } catch (e) {
    console.error('Failed to save day/night mode preference:', e);
  }
}

function loadRoadMaterial(): RoadMaterial {
  if (typeof window === 'undefined') return 'asphalt';
  try {
    const saved = localStorage.getItem(ROAD_MATERIAL_STORAGE_KEY);
    if (saved === 'asphalt' || saved === 'concrete' || saved === 'brick') return saved;
  } catch (e) {
    console.error('Failed to load road material preference:', e);
  }
  return 'asphalt';
}

function saveRoadMaterial(material: RoadMaterial): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ROAD_MATERIAL_STORAGE_KEY, material);
  } catch (e) {
    console.error('Failed to save road material preference:', e);
  }
}

// Save current city for later restoration (when viewing shared cities)
function saveCityForRestore(state: GameState): void {
  if (typeof window === 'undefined') return;
  try {
    const savedData = {
      state: state,
      info: {
        cityName: state.cityName,
        population: state.stats.population,
        money: state.stats.money,
        savedAt: Date.now(),
      },
    };
    const compressed = compressToUTF16(JSON.stringify(savedData));
    saveSet(SAVED_CITY_STORAGE_KEY, compressed);
  } catch (e) {
    console.error('Failed to save city for restore:', e);
  }
}

// Helper to decompress saved city data (supports both compressed and legacy formats)
function decompressSavedCity(saved: string): { state?: GameState; info?: SavedCityInfo } | null {
  // Try to decompress first (new format)
  let jsonString = decompressFromUTF16(saved);
  if (!jsonString) {
    // Legacy uncompressed format
    jsonString = saved;
  }
  try {
    const parsed = JSON.parse(jsonString);
    // 无限金币：备份存档中的资金信息同样固定为无限
    if (parsed?.info) {
      parsed.info.money = INFINITE_MONEY;
    }
    if (parsed?.state?.stats) {
      parsed.state.stats.money = INFINITE_MONEY;
    }
    return parsed;
  } catch {
    return null;
  }
}

// Load saved city info (just metadata, not full state)
function loadSavedCityInfo(): SavedCityInfo {
  if (typeof window === 'undefined') return null;
  try {
    const saved = saveGet(SAVED_CITY_STORAGE_KEY);
    if (saved) {
      const parsed = decompressSavedCity(saved);
      if (parsed?.info) {
        return parsed.info as SavedCityInfo;
      }
    }
  } catch (e) {
    console.error('Failed to load saved city info:', e);
  }
  return null;
}

// Load full saved city state
function loadSavedCityState(): GameState | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = saveGet(SAVED_CITY_STORAGE_KEY);
    if (saved) {
      const parsed = decompressSavedCity(saved);
      if (parsed?.state && parsed.state.grid && parsed.state.gridSize && parsed.state.stats) {
        parsed.state.stats.money = INFINITE_MONEY; // 无限金币
        return parsed.state as GameState;
      }
    }
  } catch (e) {
    console.error('Failed to load saved city state:', e);
  }
  return null;
}

// Clear saved city
function clearSavedCityStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    saveRemove(SAVED_CITY_STORAGE_KEY);
  } catch (e) {
    console.error('Failed to clear saved city:', e);
  }
}

// Generate a UUID v4
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for older environments
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Load saved cities index from localStorage
function loadSavedCitiesIndex(): SavedCityMeta[] {
  if (typeof window === 'undefined') return [];
  try {
    const saved = saveGet(SAVED_CITIES_INDEX_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        // 无限金币：旧索引里的资金统一显示为无限
        return (parsed as SavedCityMeta[]).map(city => ({ ...city, money: INFINITE_MONEY }));
      }
    }
  } catch (e) {
    console.error('Failed to load saved cities index:', e);
  }
  return [];
}

// Save saved cities index to localStorage
function saveSavedCitiesIndex(cities: SavedCityMeta[]): void {
  if (typeof window === 'undefined') return;
  try {
    saveSet(SAVED_CITIES_INDEX_KEY, JSON.stringify(cities));
  } catch (e) {
    console.error('Failed to save cities index:', e);
  }
}

// Save a city state to localStorage with compression
// PERF: Uses Web Worker for BOTH serialization and compression - no main thread blocking!
async function saveCityStateAsync(cityId: string, state: GameState): Promise<void> {
  if (typeof window === 'undefined') return;
  
  try {
    // Both JSON.stringify and compression happen in the worker
    const compressed = await serializeAndCompressAsync(state);
    
    if (compressed.length > 5 * 1024 * 1024) {
      console.error('Compressed city state too large to save');
      return;
    }
    
    saveSet(SAVED_CITY_PREFIX + cityId, compressed);
  } catch (e) {
    if (e instanceof DOMException && (e.code === 22 || e.code === 1014)) {
      console.error('localStorage quota exceeded');
    } else {
      console.error('Failed to save city state:', e);
    }
  }
}

// Wrapper for compatibility
function saveCityState(cityId: string, state: GameState): void {
  saveCityStateAsync(cityId, state);
}

// Load a saved city state from localStorage (supports compressed and legacy formats)
function loadCityState(cityId: string): GameState | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = saveGet(SAVED_CITY_PREFIX + cityId);
    if (saved) {
      // Try to decompress first (new format)
      // lz-string can return garbage when given invalid input, so check for valid JSON start
      let jsonString = decompressFromUTF16(saved);
      
      // Check if decompression returned valid-looking JSON
      if (!jsonString || !jsonString.startsWith('{')) {
        // Check if saved string itself is JSON (legacy uncompressed format)
        if (saved.startsWith('{')) {
          jsonString = saved;
        } else {
          // Data is corrupted
          console.error('Corrupted city save data for:', cityId);
          return null;
        }
      }
      
      const parsed = JSON.parse(jsonString);
      if (parsed && parsed.grid && parsed.gridSize && parsed.stats) {
        parsed.stats.money = INFINITE_MONEY; // 无限金币
        return migrateGameState(parsed) as GameState;
      }
    }
  } catch (e) {
    console.error('Failed to load city state:', e);
  }
  return null;
}

// Delete a saved city from localStorage
function deleteCityState(cityId: string): void {
  if (typeof window === 'undefined') return;
  try {
    saveRemove(SAVED_CITY_PREFIX + cityId);
  } catch (e) {
    console.error('Failed to delete city state:', e);
  }
}

export function GameProvider({ children, startFresh = false }: { children: React.ReactNode; startFresh?: boolean }) {
  // Start with a default state, we'll load from localStorage after mount (unless startFresh is true)
  const [state, setState] = useState<GameState>(() => createInitialGameState(DEFAULT_GRID_SIZE, '我的城市'));
  
  const [hasExistingGame, setHasExistingGame] = useState(false);
  const [isStateReady, setIsStateReady] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextSaveRef = useRef(false);
  const hasLoadedRef = useRef(false);
  
  // Callback for multiplayer action broadcast
  const placeCallbackRef = useRef<((args: { x: number; y: number; tool: Tool; style?: string }) => void) | null>(null);
  const bridgeCallbackRef = useRef<((args: { pathTiles: { x: number; y: number }[]; trackType: 'road' | 'rail' | 'hsr' }) => void) | null>(null);
  
  // 当前画笔风格（新放置的建筑用它；每个建筑自身也可单独换风格）
  const [currentStyleId, setCurrentStyleId] = useState<string>(DEFAULT_BUILDING_STYLE_ID);
  const currentStyleIdRef = useRef<string>(DEFAULT_BUILDING_STYLE_ID);
  const currentStyle = useMemo(() => getBuildingStylePack(currentStyleId), [currentStyleId]);

  // 朝向敏感设施的放置朝向：undefined = 自动按相邻道路对齐
  const [placementOrientation, setPlacementOrientationState] = useState<DecorOrientation | undefined>(undefined);
  const placementOrientationRef = useRef<DecorOrientation | undefined>(undefined);
  
  // Day/night mode state
  const [dayNightMode, setDayNightModeState] = useState<DayNightMode>('auto');
  const [duskLock, setDuskLock] = useState(false);
  const [blueprintStamp, setBlueprintStamp] = useState<BlueprintSlot | null>(null);

  // Road surface material
  const [roadMaterial, setRoadMaterialState] = useState<RoadMaterial>('asphalt');
  
  // Saved cities state for multi-city save system
  const [savedCities, setSavedCities] = useState<SavedCityMeta[]>([]);
  
  // Load game state and style preference from localStorage on mount (client-side only)
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;

      // 恢复上次使用的画笔风格
      const savedStyleId = loadBuildingStyleId();
      currentStyleIdRef.current = savedStyleId;
      setCurrentStyleId(savedStyleId);

      // Load day/night mode preference
      setDayNightModeState(loadDayNightMode());

      // Load road material preference
      const material = loadRoadMaterial();
      setActiveRoadMaterial(material);
      setRoadMaterialState(material);

      // Load saved cities index
      setSavedCities(loadSavedCitiesIndex());

      // Load game state (unless startFresh is true - used for co-op to start with a new city)
      if (!startFresh) {
        const saved = loadGameState();
        if (saved) {
          skipNextSaveRef.current = true; // Set skip flag BEFORE updating state
          setState(saved);
          setHasExistingGame(true);
        } else {
          setHasExistingGame(false);
        }
      } else {
        setHasExistingGame(false);
      }
      // Mark as loaded - the skipNextSaveRef will handle skipping the first save
      hasLoadedRef.current = true;
      // Mark state as ready - consumers should wait for this before using state
      setIsStateReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [startFresh]);
  
  // Track the state that needs to be saved
  const lastSaveTimeRef = useRef<number>(0);
  const saveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  // Update the state to save whenever state changes
  // PERF: Just mark that state has changed - defer expensive deep copy to actual save time
  const stateChangedRef = useRef(false);
  const latestStateRef = useRef(state);

  // ---------- 撤销栈（保留最近 30 步，结构性共享旧 grid 引用，成本仅一个指针） ----------
  interface UndoEntry {
    label: string;
    grid: GameState['grid'];
    stats?: GameState['stats'];
    services?: GameState['services'];
  }
  interface UndoTransaction {
    label: string;
    grid: GameState['grid'];
    stats: GameState['stats'];
    services: GameState['services'];
    dirty: boolean;
  }
  const undoStackRef = useRef<UndoEntry[]>([]);
  const redoStackRef = useRef<UndoEntry[]>([]);
  const undoTransactionRef = useRef<UndoTransaction | null>(null);
  const [undoMeta, setUndoMeta] = useState<{
    canUndo: boolean;
    label: string | null;
    canRedo: boolean;
    redoLabel: string | null;
  }>({
    canUndo: false,
    label: null,
    canRedo: false,
    redoLabel: null,
  });
  const undoMetaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 撤销栈在 setState updater 内变动，元信息用 setTimeout(0) 延后同步到 React state，
  // 避免在渲染阶段触发同组件 setState。
  const scheduleUndoMetaSync = useCallback(() => {
    if (undoMetaTimerRef.current !== null) return;
    undoMetaTimerRef.current = setTimeout(() => {
      undoMetaTimerRef.current = null;
      const stack = undoStackRef.current;
      const redoStack = redoStackRef.current;
      setUndoMeta({
        canUndo: stack.length > 0,
        label: stack.length > 0 ? stack[stack.length - 1].label : null,
        canRedo: redoStack.length > 0,
        redoLabel: redoStack.length > 0 ? redoStack[redoStack.length - 1].label : null,
      });
    }, 0);
  }, []);

  /** 在状态即将变化前记录撤销快照（可在 setState updater 内调用，带 StrictMode 去重） */
  const recordUndoSnapshot = useCallback((prev: GameState, label: string) => {
    const tx = undoTransactionRef.current;
    if (tx) {
      if (!tx.dirty) {
        tx.dirty = true;
        tx.grid = prev.grid;
        tx.stats = prev.stats;
        tx.services = prev.services;
        if (label) tx.label = label;
      }
      return;
    }
    const stack = undoStackRef.current;
    const top = stack[stack.length - 1];
    // StrictMode 开发模式下 updater 可能被调用两次：同一 prev.grid 不重复入栈
    if (top && top.grid === prev.grid) return;
    stack.push({ label, grid: prev.grid, stats: prev.stats, services: prev.services });
    while (stack.length > 30) stack.shift();
    // 新操作会切断"重做"分支
    redoStackRef.current = [];
    scheduleUndoMetaSync();
  }, [scheduleUndoMetaSync]);

  const beginUndoTransaction = useCallback((label: string) => {
    if (undoTransactionRef.current) return;
    const cur = latestStateRef.current;
    undoTransactionRef.current = {
      label,
      grid: cur.grid,
      stats: cur.stats,
      services: cur.services,
      dirty: false,
    };
  }, []);

  const endUndoTransaction = useCallback(() => {
    const tx = undoTransactionRef.current;
    if (!tx) return;
    // 同一事件里排队的 setState updater 会在事件返回后才执行；延后一拍再提交，
    // 保证本次拖拽/框选的所有 placeAtTile 都已通过 recordUndoSnapshot 标记过 dirty。
    setTimeout(() => {
      if (undoTransactionRef.current !== tx) return;
      undoTransactionRef.current = null;
      if (!tx.dirty) return;
      const stack = undoStackRef.current;
      stack.push({ label: tx.label, grid: tx.grid, stats: tx.stats, services: tx.services });
      while (stack.length > 30) stack.shift();
      // 新操作会切断"重做"分支
      redoStackRef.current = [];
      scheduleUndoMetaSync();
    }, 0);
  }, [scheduleUndoMetaSync]);

  const undo = useCallback((): boolean => {
    const stack = undoStackRef.current;
    const entry = stack.pop();
    if (!entry) return false;
    undoTransactionRef.current = null;
    // 把"当前状态"压入重做栈，以便重做回到撤销前
    const current = latestStateRef.current;
    const redoStack = redoStackRef.current;
    redoStack.push({
      label: entry.label,
      grid: current.grid,
      stats: current.stats,
      services: current.services,
    });
    while (redoStack.length > 30) redoStack.shift();
    setState((prev) => ({
      ...prev,
      grid: entry.grid,
      stats: entry.stats ?? prev.stats,
      services: entry.services ?? prev.services,
      trips: [],
      roadStates: {},
      devQueue: [],
      gameVersion: (prev.gameVersion ?? 0) + 1,
    }));
    scheduleUndoMetaSync();
    return true;
  }, [scheduleUndoMetaSync]);

  const redo = useCallback((): boolean => {
    const redoStack = redoStackRef.current;
    const entry = redoStack.pop();
    if (!entry) return false;
    undoTransactionRef.current = null;
    // 把"当前状态"压回撤销栈，重做之后仍可撤销
    const current = latestStateRef.current;
    const undoStack = undoStackRef.current;
    undoStack.push({
      label: entry.label,
      grid: current.grid,
      stats: current.stats,
      services: current.services,
    });
    while (undoStack.length > 30) undoStack.shift();
    setState((prev) => ({
      ...prev,
      grid: entry.grid,
      stats: entry.stats ?? prev.stats,
      services: entry.services ?? prev.services,
      trips: [],
      roadStates: {},
      devQueue: [],
      gameVersion: (prev.gameVersion ?? 0) + 1,
    }));
    scheduleUndoMetaSync();
    return true;
  }, [scheduleUndoMetaSync]);
  useIsomorphicLayoutEffect(() => {
    latestStateRef.current = state;
  }, [state]);
  
  useEffect(() => {
    if (!hasLoadedRef.current) {
      return;
    }
    
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      lastSaveTimeRef.current = Date.now();
      return;
    }
    
    // PERF: Just mark that state changed instead of expensive deep copy every time
    stateChangedRef.current = true;
  }, [state]);
  
  // PERF: Track if a save is in progress to avoid overlapping saves
  const saveInProgressRef = useRef(false);
  
  // Separate effect that actually performs saves on an interval
  useEffect(() => {
    // Wait for initial load - just check once after a short delay
    const checkLoadedTimeout = setTimeout(() => {
      if (!hasLoadedRef.current) {
        return;
      }
      
      // Clear any existing save interval
      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current);
      }
      
      // Set up interval to save every 5 seconds
      // PERF: Save operation is broken into chunks internally to avoid blocking
      saveIntervalRef.current = setInterval(() => {
        // Don't save if we just loaded
        if (skipNextSaveRef.current) {
          skipNextSaveRef.current = false;
          return;
        }
        
        // Don't save if a save is already in progress
        if (saveInProgressRef.current) {
          return;
        }
        
        // Don't save if state hasn't changed
        if (!stateChangedRef.current) {
          return;
        }
        
        // Mark save as in progress
        saveInProgressRef.current = true;
        stateChangedRef.current = false;
        setIsSaving(true);
        
        // Serialize the immutable snapshot in slices and compress in the worker.
        saveGameState(latestStateRef.current, () => {
          lastSaveTimeRef.current = Date.now();
          setHasExistingGame(true);
          setIsSaving(false);
          saveInProgressRef.current = false;
        });
      }, 5000); // Save every 5 seconds
    }, 200); // Wait 200ms for initial load
    
    return () => {
      clearTimeout(checkLoadedTimeout);
      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current);
      }
    };
  }, []);

  // 最快档每秒仅两步，时钟、天气和画面可逐步同步，不再合并多个时刻。
  const tickIntervalMs = useMemo(() => {
    if (state.speed === 0) return 0;
    return resolveRealismConfig(state.realism).speedIntervalMs[state.speed];
  }, [state.realism, state.speed]);

  useEffect(() => {
    if (!tickIntervalMs) return;
    const timer = setInterval(() => {
      const newState = simulateTick(latestStateRef.current);
      latestStateRef.current = newState;
      stateChangedRef.current = true;
      setState(newState);
    }, tickIntervalMs);
    return () => clearInterval(timer);
  }, [tickIntervalMs]);

  const setTool = useCallback((tool: Tool) => {
    addRecentTool(tool);
    setState((prev) => ({ ...prev, selectedTool: tool, activePanel: 'none' }));
  }, []);

  const setSpeed = useCallback((speed: 0 | 1 | 2 | 3) => {
    setState((prev) => ({ ...prev, speed }));
  }, []);

  const setTaxRate = useCallback((rate: number) => {
    setState((prev) => ({ ...prev, taxRate: clamp(rate, 0, 100) }));
  }, []);

  const setActivePanel = useCallback(
    (panel: GameState['activePanel']) => {
      setState((prev) => ({ ...prev, activePanel: panel }));
    },
    [],
  );

  const setBudgetFunding = useCallback(
    (key: keyof Budget, funding: number) => {
      const clamped = clamp(funding, 0, 100);
      setState((prev) => ({
        ...prev,
        budget: {
          ...prev.budget,
          [key]: { ...prev.budget[key], funding: clamped },
        },
      }));
    },
    [],
  );

  const zoneArea = useCallback((start: TileCoord, end: TileCoord, tool: Tool) => {
    const zone = toolZoneMap[tool];
    if (!zone) return;
    setState((prev) => {
      const next = placeZoneArea(prev, start, end, zone, TOOL_INFO[tool].cost);
      if (next !== prev) recordUndoSnapshot(prev, TOOL_ACTION_LABEL[tool] ?? '划定分区');
      return next;
    });

    // 联机仍按原顺序交给已有的 placeBatch 缓冲，避免在 React updater 内重复广播。
    const broadcast = placeCallbackRef.current;
    if (!broadcast) return;
    const style = normalizeBuildingStyleId(currentStyleIdRef.current);
    for (let x = Math.min(start.x, end.x); x <= Math.max(start.x, end.x); x++) {
      for (let y = Math.min(start.y, end.y); y <= Math.max(start.y, end.y); y++) {
        broadcast({ x, y, tool, style });
      }
    }
  }, [recordUndoSnapshot]);

  const placeAtTile = useCallback((x: number, y: number, isRemote = false, styleOverride?: string, toolOverride?: Tool) => {
    // For multiplayer broadcast, we need to capture the tool synchronously
    // before React batches the setState. We read from the latest state ref.
    // The 3D palette can place a building without changing the map's active tool.
    const currentTool = toolOverride ?? latestStateRef.current.selectedTool;
    const capturedStyleId = normalizeBuildingStyleId(styleOverride ?? currentStyleIdRef.current);
    
    setState((prev) => {
      const tool = toolOverride ?? prev.selectedTool;
      if (tool === 'select') return prev;

      const info = TOOL_INFO[tool];
      const tile = prev.grid[y]?.[x];

      if (!tile) return prev;

      const commit = (nextState: GameState, overrideLabel?: string): GameState => {
        if (nextState === prev) return prev;
        if (!isRemote) recordUndoSnapshot(prev, overrideLabel ?? TOOL_ACTION_LABEL[tool] ?? (isFenceType(tool) ? '修筑围栏' : '城市编辑'));
        return nextState;
      };

      // Clicking an existing one-way road with the same tool flips its direction for free.
      const isOneWayToggle = tool === 'road_oneway' && tile.building.type === 'road_oneway';
      const cost = isOneWayToggle ? 0 : (info?.cost ?? 0);

      if (isOneWayToggle) {
        const newGrid = prev.grid.map(row => row.map(t => ({
          ...t,
          building: { ...t.building },
        })));
        newGrid[y][x].building.flipped = !newGrid[y][x].building.flipped;
        return commit({ ...prev, grid: newGrid }, '切换单行道方向');
      }

      if (cost > 0 && !canAffordMoney(prev.stats.money, cost)) return prev;

      // Prevent wasted spend if nothing would change
      if (tool === 'bulldoze' && tile.building.type === 'grass' && tile.zone === 'none') {
        return prev;
      }

      const building = toolBuildingMap[tool];
      const zone = toolZoneMap[tool];

      if (zone && tile.zone === zone) return prev;
      if (building && tile.building.type === building) return prev;
      
      // Handle subway tool separately (underground placement)
      if (tool === 'subway') {
        // Can't place subway under water
        if (tile.building.type === 'water') return prev;
        // Already has subway
        if (tile.hasSubway) return prev;
        
        const nextState = placeSubway(prev, x, y);
        if (nextState === prev) return prev;
        
        return commit({
          ...nextState,
          stats: { ...nextState.stats, money: spendMoney(nextState.stats.money, cost) },
        }, '铺设地铁');
      }
      
      // Handle water terraform tool separately
      if (tool === 'zone_water') {
        // Already water - do nothing
        if (tile.building.type === 'water') return prev;
        // Don't allow terraforming bridges - would break them
        if (tile.building.type === 'bridge') return prev;
        
        const nextState = placeWaterTerraform(prev, x, y);
        if (nextState === prev) return prev;
        
        return commit({
          ...nextState,
          stats: { ...nextState.stats, money: spendMoney(nextState.stats.money, cost) },
        }, '填海造陆');
      }
      
      // Handle land terraform tool separately
      if (tool === 'zone_land') {
        // Only works on water
        if (tile.building.type !== 'water') return prev;
        
        const nextState = placeLandTerraform(prev, x, y);
        if (nextState === prev) return prev;
        
        return commit({
          ...nextState,
          stats: { ...nextState.stats, money: spendMoney(nextState.stats.money, cost) },
        }, '填湖造地');
      }

      let nextState: GameState;

      if (tool === 'bulldoze') {
        nextState = bulldozeTile(prev, x, y);
      } else if (zone) {
        nextState = placeBuilding(prev, x, y, null, zone);
      } else if (building) {
        // 以实际使用的工具为准（联机/3D 面板可用 toolOverride 落位，例如 hsr 与 rail 同用 building='rail'）
        const placeState = tool === prev.selectedTool ? prev : { ...prev, selectedTool: tool };
        nextState = placeBuilding(placeState, x, y, building, null, capturedStyleId, placementOrientationRef.current);
      } else {
        return prev;
      }

      if (nextState === prev) return prev;

      if (cost > 0) {
        nextState = {
          ...nextState,
          stats: { ...nextState.stats, money: spendMoney(nextState.stats.money, cost) },
        };
      }

      return commit(nextState);
    });
    
    // Broadcast to multiplayer if this is a local action (not remote)
    // We use the tool captured before setState since React 18 batches async
    if (!isRemote && currentTool !== 'select' && placeCallbackRef.current) {
      placeCallbackRef.current({ x, y, tool: currentTool, style: capturedStyleId });
    }
  }, [recordUndoSnapshot]);

  const upgradeServiceBuildingHandler = useCallback((x: number, y: number) => {
    let upgradeSucceeded = false;
    setState((prev) => {
      const upgradedState = upgradeServiceBuilding(prev, x, y);
      if (upgradedState) {
        upgradeSucceeded = true;
        recordUndoSnapshot(prev, '升级服务建筑');
        return upgradedState;
      }
      return prev;
    });
    return upgradeSucceeded;
  }, [recordUndoSnapshot]);

  // Called after a road/rail drag operation to create bridges for water crossings
  const finishTrackDrag = useCallback((pathTiles: { x: number; y: number }[], trackType: 'road' | 'rail' | 'hsr', isRemote = false) => {
    setState((prev) => {
      const nextState = createBridgesOnPath(prev, pathTiles, trackType);
      if (nextState !== prev && !isRemote) {
        recordUndoSnapshot(
          prev,
          trackType === 'hsr' ? '架设高铁高架桥' : trackType === 'rail' ? '架设铁路桥' : '架设道路桥'
        );
      }
      return nextState;
    });
    
    // Broadcast to multiplayer if this is a local action (not remote)
    if (!isRemote && bridgeCallbackRef.current) {
      bridgeCallbackRef.current({ pathTiles, trackType });
    }
  }, [recordUndoSnapshot]);

  // 蓝图印章：把蓝图盖到点击位置（左上角对齐）；失败返回原因，不修改状态
  const stampBlueprintAt = useCallback((bp: BlueprintSlot, x: number, y: number): { ok: boolean; reason?: string } => {
    const preview = applyBlueprintToState(latestStateRef.current, bp, x, y);
    if (!preview.ok) {
      return { ok: false, reason: preview.reason };
    }
    setState((prev) => {
      const result = applyBlueprintToState(prev, bp, x, y);
      if (!result.ok) return prev;
      recordUndoSnapshot(prev, `放置蓝图「${bp.name}」`);
      return {
        ...result.state,
        gameVersion: (prev.gameVersion ?? 0) + 1,
      };
    });
    return { ok: true };
  }, [recordUndoSnapshot]);

  const connectToCity = useCallback((cityId: string) => {
    setState((prev) => {
      const city = prev.adjacentCities.find(c => c.id === cityId);
      if (!city || city.connected) return prev;

      // Mark city as connected (and discovered if not already) and add trade income
      const updatedCities = prev.adjacentCities.map(c =>
        c.id === cityId ? { ...c, connected: true, discovered: true } : c
      );

      // Add trade income bonus (one-time bonus + monthly income)
      const tradeBonus = 5000;
      const tradeIncome = 200; // Monthly income from trade

      return {
        ...prev,
        adjacentCities: updatedCities,
        stats: {
          ...prev.stats,
          money: receiveMoney(prev.stats.money, tradeBonus),
          income: prev.stats.income + tradeIncome,
        },
        notifications: [
          {
            id: `city-connect-${Date.now()}`,
            title: '城市已连接！',
            description: `已与 ${city.name} 建立贸易路线：一次性奖励 $${tradeBonus}，每月新增收入 $${tradeIncome}。`,
            icon: 'road',
            timestamp: Date.now(),
          },
          ...prev.notifications.slice(0, 9), // Keep only 10 most recent
        ],
      };
    });
  }, []);

  const discoverCity = useCallback((cityId: string) => {
    setState((prev) => {
      const city = prev.adjacentCities.find(c => c.id === cityId);
      if (!city || city.discovered) return prev;

      // Mark city as discovered
      const updatedCities = prev.adjacentCities.map(c =>
        c.id === cityId ? { ...c, discovered: true } : c
      );

      return {
        ...prev,
        adjacentCities: updatedCities,
        notifications: [
          {
            id: `city-discover-${Date.now()}`,
            title: '发现新城市！',
            description: `你的道路已延伸到${{ north: '北', south: '南', east: '东', west: '西' }[city.direction] ?? city.direction}侧边界！现在可以连接到 ${city.name}。`,
            icon: 'road',
            timestamp: Date.now(),
          },
          ...prev.notifications.slice(0, 9), // Keep only 10 most recent
        ],
      };
    });
  }, []);

  // Check for cities that should be discovered based on roads reaching edges
  // Calls onDiscover callback with city info if a new city was discovered
  const checkAndDiscoverCities = useCallback((onDiscover?: (city: { id: string; direction: 'north' | 'south' | 'east' | 'west'; name: string }) => void): void => {
    setState((prev) => {
      const newlyDiscovered = checkForDiscoverableCities(prev.grid, prev.gridSize, prev.adjacentCities);
      
      if (newlyDiscovered.length === 0) return prev;
      
      // Discover the first city found
      const cityToDiscover = newlyDiscovered[0];
      
      const updatedCities = prev.adjacentCities.map(c =>
        c.id === cityToDiscover.id ? { ...c, discovered: true } : c
      );
      
      // Call the callback after state update is scheduled
      if (onDiscover) {
        setTimeout(() => {
          onDiscover({
            id: cityToDiscover.id,
            direction: cityToDiscover.direction,
            name: cityToDiscover.name,
          });
        }, 0);
      }
      
      return {
        ...prev,
        adjacentCities: updatedCities,
      };
    });
  }, []);

  const setDisastersEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({ ...prev, disastersEnabled: enabled }));
  }, []);

  // ---------- 写实强度与单项开关 ----------
  const setRealismIntensity = useCallback((intensity: RealismIntensity) => {
    setState((prev) => ({
      ...prev,
      realism: {
        intensity,
        features: { ...(prev.realism?.features ?? {}) },
      },
    }));
  }, []);

  const setRealismFeature = useCallback(
    (feature: keyof RealismFeatureSwitches, enabled: boolean) => {
      setState((prev) => ({
        ...prev,
        realism: {
          intensity: prev.realism?.intensity ?? 'realistic',
          features: {
            ...(prev.realism?.features ?? {}),
            [feature]: enabled,
          } as RealismFeatureSwitches,
        },
      }));
    },
    []
  );

  // 跳到次日清晨 06:00（不破坏真实时钟，只推进时间并同步日历）
  const jumpToNextMorning = useCallback(() => {
    setState((prev) => {
      const inDay = ((prev.tick % TICKS_PER_DAY) + TICKS_PER_DAY) % TICKS_PER_DAY;
      const morningTick = 6 * 4; // 06:00
      const delta = inDay < morningTick ? morningTick - inDay : TICKS_PER_DAY - inDay + morningTick;
      const adv = advanceCalendarByTicks(prev.year, prev.month, prev.day, prev.tick, delta);
      const clock = computeClock(adv.year, adv.month, adv.day, adv.tick, prev.clock?.weather);
      return {
        ...prev,
        ...adv,
        hour: clock.hour,
        clock,
        trips: [],
      };
    });
  }, []);

  const toggleDuskLock = useCallback(() => {
    setDuskLock((prev) => !prev);
  }, []);
  
  const setPlaceCallback = useCallback((callback: ((args: { x: number; y: number; tool: Tool; style?: string }) => void) | null) => {
    placeCallbackRef.current = callback;
  }, []);

  const setBridgeCallback = useCallback((callback: ((args: { pathTiles: { x: number; y: number }[]; trackType: 'road' | 'rail' | 'hsr' }) => void) | null) => {
    bridgeCallbackRef.current = callback;
  }, []);

  // 切换「新建筑」使用的画笔风格
  const setCurrentStyle = useCallback((styleId: string) => {
    const normalized = normalizeBuildingStyleId(styleId) ?? DEFAULT_BUILDING_STYLE_ID;
    currentStyleIdRef.current = normalized;
    setCurrentStyleId(normalized);
    saveBuildingStyleId(normalized);
  }, []);

  // 修改某一栋已有建筑的风格（单栋换肤，可撤销）
  const setBuildingStyle = useCallback((x: number, y: number, styleId: string) => {
    setState((prev) => {
      const tile = prev.grid[y]?.[x];
      if (!tile) return prev;
      const buildingType = tile.building.type;
      if (!supportsBuildingStyle(buildingType)) return prev;
      const normalized = normalizeBuildingStyleId(styleId);
      const current = normalizeBuildingStyleId(tile.building.style);
      if (current === normalized) return prev;

      recordUndoSnapshot(prev, '更换建筑风格');
      const newGrid = prev.grid.map((row, rowIndex) => {
        if (rowIndex !== y) return row;
        return row.map((t, colIndex) => {
          if (colIndex !== x) return t;
          const building = { ...t.building };
          if (normalized) {
            building.style = normalized;
          } else {
            delete building.style;
          }
          return { ...t, building };
        });
      });
      return {
        ...prev,
        grid: newGrid,
        gameVersion: (prev.gameVersion ?? 0) + 1,
      };
    });
  }, [recordUndoSnapshot]);

  // 切换放置朝向画笔（undefined=自动对齐道路 ↔ 南北向 ↔ 东西向）
  const setPlacementOrientation = useCallback((orientation: DecorOrientation | undefined) => {
    placementOrientationRef.current = orientation;
    setPlacementOrientationState(orientation);
  }, []);

  const togglePlacementOrientation = useCallback(() => {
    const next: DecorOrientation = placementOrientationRef.current === 0 ? 1 : 0;
    placementOrientationRef.current = next;
    setPlacementOrientationState(next);
  }, []);

  // 修改单栋朝向敏感设施的朝向（可撤销）
  const setBuildingOrientation = useCallback((x: number, y: number, orientation: DecorOrientation) => {
    setState((prev) => {
      const tile = prev.grid[y]?.[x];
      if (!tile || !isOrientedDecorType(tile.building.type)) return prev;
      if (tile.building.orientation === orientation) return prev;

      recordUndoSnapshot(prev, '调整设施朝向');
      const newGrid = prev.grid.map((row, rowIndex) => {
        if (rowIndex !== y) return row;
        return row.map((t, colIndex) => {
          if (colIndex !== x) return t;
          return { ...t, building: { ...t.building, orientation } };
        });
      });
      return {
        ...prev,
        grid: newGrid,
        gameVersion: (prev.gameVersion ?? 0) + 1,
      };
    });
  }, [recordUndoSnapshot]);

  const setDayNightMode = useCallback((mode: DayNightMode) => {
    setDayNightModeState(mode);
    saveDayNightMode(mode);
  }, []);

  const setRoadMaterial = useCallback((material: RoadMaterial) => {
    setRoadMaterialState(material);
    setActiveRoadMaterial(material);
    saveRoadMaterial(material);
  }, []);

  // Compute the visual hour based on the day/night mode override
  // This doesn't affect time progression, just the rendering
  const visualHour = duskLock
    ? 18 // 锁在黄昏（仅视觉锁定，不改变 simulation 时钟）
    : dayNightMode === 'auto'
      ? state.hour
      : dayNightMode === 'day'
        ? 12  // Noon - full daylight
        : 22; // Night time

  const newGame = useCallback((name?: string, size?: number) => {
    clearGameState(); // Clear saved state when starting fresh
    undoStackRef.current = [];
    redoStackRef.current = [];
    undoTransactionRef.current = null;
    setUndoMeta({ canUndo: false, label: null, canRedo: false, redoLabel: null });
    setBlueprintStamp(null);
    const fresh = createInitialGameState(size ?? DEFAULT_GRID_SIZE, name || '我的城市');
    // Increment gameVersion from current state to ensure vehicles/entities are cleared
    setState((prev) => ({
      ...fresh,
      gameVersion: (prev.gameVersion ?? 0) + 1,
    }));
  }, []);

  const loadState = useCallback((stateString: string): boolean => {
    try {
      const parsed = JSON.parse(stateString);
      // Validate it has essential properties
      if (parsed && 
          parsed.grid && 
          Array.isArray(parsed.grid) &&
          parsed.gridSize && 
          typeof parsed.gridSize === 'number' &&
          parsed.stats &&
          parsed.stats.money !== undefined &&
          parsed.stats.population !== undefined) {
        // 无限金币：导入 / 多人同步的状态同样固定为无限
        parsed.stats.money = INFINITE_MONEY;
        // Ensure new fields exist for backward compatibility
        if (!parsed.adjacentCities) {
          parsed.adjacentCities = [];
        }
        // Migrate adjacentCities to have 'discovered' property
        for (const city of parsed.adjacentCities) {
          if (city.discovered === undefined) {
            // Old cities that exist are implicitly discovered (they were visible in the old system)
            city.discovered = true;
          }
        }
        if (!parsed.waterBodies) {
          parsed.waterBodies = [];
        }
        // Ensure cities exists for multi-city support
        if (!parsed.cities) {
          parsed.cities = [{
            id: parsed.id || 'default-city',
            name: parsed.cityName || 'City',
            bounds: {
              minX: 0,
              minY: 0,
              maxX: (parsed.gridSize || 50) - 1,
              maxY: (parsed.gridSize || 50) - 1,
            },
            economy: {
              population: parsed.stats?.population || 0,
              jobs: parsed.stats?.jobs || 0,
              income: parsed.stats?.income || 0,
              expenses: parsed.stats?.expenses || 0,
              happiness: parsed.stats?.happiness || 50,
              lastCalculated: 0,
            },
            color: '#3b82f6',
          }];
        }
        // Ensure effectiveTaxRate exists for lagging tax effect
        if (parsed.effectiveTaxRate === undefined) {
          parsed.effectiveTaxRate = parsed.taxRate ?? 9;
        }
        // Migrate constructionProgress for existing buildings (they're already built)
        if (parsed.grid) {
          for (let y = 0; y < parsed.grid.length; y++) {
            for (let x = 0; x < parsed.grid[y].length; x++) {
              if (parsed.grid[y][x]?.building && parsed.grid[y][x].building.constructionProgress === undefined) {
                parsed.grid[y][x].building.constructionProgress = 100; // Existing buildings are complete
              }
              // Migrate abandoned property for existing buildings (they're not abandoned)
              if (parsed.grid[y][x]?.building && parsed.grid[y][x].building.abandoned === undefined) {
                parsed.grid[y][x].building.abandoned = false;
              }
            }
          }
        }
        const migrated = migrateGameState(parsed) as GameState;
        undoStackRef.current = [];
        redoStackRef.current = [];
        undoTransactionRef.current = null;
        setUndoMeta({ canUndo: false, label: null, canRedo: false, redoLabel: null });
        setBlueprintStamp(null);
        // Increment gameVersion to clear vehicles/entities when loading a new state
        setState((prev) => ({
          ...migrated,
          gameVersion: (prev.gameVersion ?? 0) + 1,
        }));
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const exportState = useCallback((): string => {
    return JSON.stringify(state);
  }, [state]);

  const generateRandomCity = useCallback(() => {
    clearGameState(); // Clear saved state when generating a new city
    const randomCity = generateRandomAdvancedCity(DEFAULT_GRID_SIZE);
    // Increment gameVersion to ensure vehicles/entities are cleared
    setState((prev) => ({
      ...randomCity,
      gameVersion: (prev.gameVersion ?? 0) + 1,
    }));
  }, []);

  // Expand the city grid by 15 tiles on each side (30x30 total increase)
  const expandCity = useCallback(() => {
    setState((prev) => {
      const { grid: newGrid, newSize } = expandGrid(prev.grid, prev.gridSize, 15);
      
      // Create new service grids with expanded size (all initialized to 0)
      const createServiceGrid = (): number[][] => {
        const grid: number[][] = [];
        for (let y = 0; y < newSize; y++) {
          grid.push(new Array(newSize).fill(0));
        }
        return grid;
      };
      
      // Create new boolean grids with expanded size (all initialized to false)
      const createBoolGrid = (): boolean[][] => {
        const grid: boolean[][] = [];
        for (let y = 0; y < newSize; y++) {
          grid.push(new Array(newSize).fill(false));
        }
        return grid;
      };
      
      // Copy old service values to new positions (offset by 15)
      const expandServiceGrid = (oldGrid: number[][]): number[][] => {
        const newServiceGrid = createServiceGrid();
        const offset = 15;
        // Safely iterate through the old grid
        if (oldGrid && Array.isArray(oldGrid)) {
          for (let y = 0; y < prev.gridSize; y++) {
            const row = oldGrid[y];
            if (row && Array.isArray(row)) {
              for (let x = 0; x < prev.gridSize; x++) {
                const value = row[x];
                if (typeof value === 'number') {
                  newServiceGrid[y + offset][x + offset] = value;
                }
              }
            }
          }
        }
        return newServiceGrid;
      };
      
      // Copy old boolean grid values to new positions (offset by 15)
      const expandBoolGrid = (oldGrid: boolean[][]): boolean[][] => {
        const newBoolGrid = createBoolGrid();
        const offset = 15;
        if (oldGrid && Array.isArray(oldGrid)) {
          for (let y = 0; y < prev.gridSize; y++) {
            const row = oldGrid[y];
            if (row && Array.isArray(row)) {
              for (let x = 0; x < prev.gridSize; x++) {
                const value = row[x];
                if (typeof value === 'boolean') {
                  newBoolGrid[y + offset][x + offset] = value;
                }
              }
            }
          }
        }
        return newBoolGrid;
      };
      
      return {
        ...prev,
        grid: newGrid,
        gridSize: newSize,
        // Expand all service grids
        services: {
          power: expandBoolGrid(prev.services.power),
          water: expandBoolGrid(prev.services.water),
          fire: expandServiceGrid(prev.services.fire),
          police: expandServiceGrid(prev.services.police),
          health: expandServiceGrid(prev.services.health),
          education: expandServiceGrid(prev.services.education),
        },
        // Update bounds
        bounds: {
          minX: 0,
          minY: 0,
          maxX: newSize - 1,
          maxY: newSize - 1,
        },
        // Increment game version to reset vehicles/entities
        gameVersion: (prev.gameVersion ?? 0) + 1,
      };
    });
  }, []);

  // Shrink the city grid by 15 tiles on each side (30x30 total reduction)
  const shrinkCity = useCallback((): boolean => {
    let success = false;
    setState((prev) => {
      const result = shrinkGrid(prev.grid, prev.gridSize, 15);
      
      // If shrink failed (grid too small), return previous state unchanged
      if (!result) {
        return prev;
      }
      
      success = true;
      const { grid: newGrid, newSize } = result;
      
      // Create new service grids with shrunken size
      const createServiceGrid = (): number[][] => {
        const grid: number[][] = [];
        for (let y = 0; y < newSize; y++) {
          grid.push(new Array(newSize).fill(0));
        }
        return grid;
      };
      
      // Create new boolean grids with shrunken size
      const createBoolGrid = (): boolean[][] => {
        const grid: boolean[][] = [];
        for (let y = 0; y < newSize; y++) {
          grid.push(new Array(newSize).fill(false));
        }
        return grid;
      };
      
      // Copy old service values from interior positions (offset by 15)
      const shrinkServiceGrid = (oldGrid: number[][]): number[][] => {
        const newServiceGrid = createServiceGrid();
        const offset = 15;
        // Safely iterate through the new grid
        if (oldGrid && Array.isArray(oldGrid)) {
          for (let y = 0; y < newSize; y++) {
            const oldRow = oldGrid[y + offset];
            if (oldRow && Array.isArray(oldRow)) {
              for (let x = 0; x < newSize; x++) {
                const value = oldRow[x + offset];
                if (typeof value === 'number') {
                  newServiceGrid[y][x] = value;
                }
              }
            }
          }
        }
        return newServiceGrid;
      };
      
      // Copy old boolean grid values from interior positions (offset by 15)
      const shrinkBoolGrid = (oldGrid: boolean[][]): boolean[][] => {
        const newBoolGrid = createBoolGrid();
        const offset = 15;
        if (oldGrid && Array.isArray(oldGrid)) {
          for (let y = 0; y < newSize; y++) {
            const oldRow = oldGrid[y + offset];
            if (oldRow && Array.isArray(oldRow)) {
              for (let x = 0; x < newSize; x++) {
                const value = oldRow[x + offset];
                if (typeof value === 'boolean') {
                  newBoolGrid[y][x] = value;
                }
              }
            }
          }
        }
        return newBoolGrid;
      };
      
      return {
        ...prev,
        grid: newGrid,
        gridSize: newSize,
        // Shrink all service grids
        services: {
          power: shrinkBoolGrid(prev.services.power),
          water: shrinkBoolGrid(prev.services.water),
          fire: shrinkServiceGrid(prev.services.fire),
          police: shrinkServiceGrid(prev.services.police),
          health: shrinkServiceGrid(prev.services.health),
          education: shrinkServiceGrid(prev.services.education),
        },
        // Update bounds
        bounds: {
          minX: 0,
          minY: 0,
          maxX: newSize - 1,
          maxY: newSize - 1,
        },
        // Increment game version to reset vehicles/entities
        gameVersion: (prev.gameVersion ?? 0) + 1,
      };
    });
    return success;
  }, []);

  const addMoney = useCallback((amount: number) => {
    setState((prev) => ({
      ...prev,
      stats: {
        ...prev.stats,
        money: receiveMoney(prev.stats.money, amount),
      },
    }));
  }, []);

  const addNotification = useCallback((title: string, description: string, icon: string) => {
    setState((prev) => {
      const newNotifications = [
        {
          id: `cheat-${Date.now()}-${Math.random()}`,
          title,
          description,
          icon,
          timestamp: Date.now(),
        },
        ...prev.notifications,
      ];
      // Keep only recent notifications
      while (newNotifications.length > 10) {
        newNotifications.pop();
      }
      return {
        ...prev,
        notifications: newNotifications,
      };
    });
  }, []);

  // Save current city for restore (when viewing shared cities)
  const saveCurrentCityForRestore = useCallback(() => {
    saveCityForRestore(state);
  }, [state]);

  // Restore saved city
  const restoreSavedCity = useCallback((): boolean => {
    const savedState = loadSavedCityState();
    if (savedState) {
      skipNextSaveRef.current = true;
      setState(savedState);
      clearSavedCityStorage();
      return true;
    }
    return false;
  }, []);

  // Get saved city info
  const getSavedCityInfo = useCallback((): SavedCityInfo => {
    return loadSavedCityInfo();
  }, []);

  // Clear saved city
  const clearSavedCity = useCallback(() => {
    clearSavedCityStorage();
  }, []);

  // Save current city to the multi-save system
  const saveCity = useCallback(() => {
    const cityMeta: SavedCityMeta = {
      id: state.id,
      cityName: state.cityName,
      population: state.stats.population,
      money: state.stats.money,
      year: state.year,
      month: state.month,
      gridSize: state.gridSize,
      savedAt: Date.now(),
    };
    
    // Save the city state
    saveCityState(state.id, state);
    
    // Update the index
    setSavedCities((prev) => {
      // Check if this city already exists in the list
      const existingIndex = prev.findIndex((c) => c.id === state.id);
      let newCities: SavedCityMeta[];
      
      if (existingIndex >= 0) {
        // Update existing entry
        newCities = [...prev];
        newCities[existingIndex] = cityMeta;
      } else {
        // Add new entry
        newCities = [...prev, cityMeta];
      }
      
      // Sort by savedAt descending (most recent first)
      newCities.sort((a, b) => b.savedAt - a.savedAt);
      
      // Persist to localStorage
      saveSavedCitiesIndex(newCities);
      
      return newCities;
    });
  }, [state]);

  // Load a saved city from the multi-save system
  const loadSavedCity = useCallback((cityId: string): boolean => {
    const cityState = loadCityState(cityId);
    if (!cityState) return false;
    
    // Ensure the loaded state has an ID
    if (!cityState.id) {
      cityState.id = cityId;
    }
    
    // Perform migrations for backward compatibility
    if (!cityState.adjacentCities) {
      cityState.adjacentCities = [];
    }
    for (const city of cityState.adjacentCities) {
      if (city.discovered === undefined) {
        city.discovered = true;
      }
    }
    if (!cityState.waterBodies) {
      cityState.waterBodies = [];
    }
    // Ensure cities exists for multi-city support
    if (!cityState.cities) {
      cityState.cities = [{
        id: cityState.id || 'default-city',
        name: cityState.cityName || 'City',
        bounds: {
          minX: 0,
          minY: 0,
          maxX: (cityState.gridSize || 50) - 1,
          maxY: (cityState.gridSize || 50) - 1,
        },
        economy: {
          population: cityState.stats?.population || 0,
          jobs: cityState.stats?.jobs || 0,
          income: cityState.stats?.income || 0,
          expenses: cityState.stats?.expenses || 0,
          happiness: cityState.stats?.happiness || 50,
          lastCalculated: 0,
        },
        color: '#3b82f6',
      }];
    }
    if (cityState.effectiveTaxRate === undefined) {
      cityState.effectiveTaxRate = cityState.taxRate ?? 9;
    }
    if (cityState.grid) {
      for (let y = 0; y < cityState.grid.length; y++) {
        for (let x = 0; x < cityState.grid[y].length; x++) {
          if (cityState.grid[y][x]?.building && cityState.grid[y][x].building.constructionProgress === undefined) {
            cityState.grid[y][x].building.constructionProgress = 100;
          }
          if (cityState.grid[y][x]?.building && cityState.grid[y][x].building.abandoned === undefined) {
            cityState.grid[y][x].building.abandoned = false;
          }
        }
      }
    }
    
    const migratedCity = migrateGameState(cityState) as GameState;
    skipNextSaveRef.current = true;
    setState((prev) => ({
      ...migratedCity,
      gameVersion: (prev.gameVersion ?? 0) + 1,
    }));
    
    // Also update the current game in local storage
    saveGameState(cityState);
    
    return true;
  }, []);

  // Delete a saved city from the multi-save system
  const deleteSavedCity = useCallback((cityId: string) => {
    // Delete the city state
    deleteCityState(cityId);
    
    // Update the index
    setSavedCities((prev) => {
      const newCities = prev.filter((c) => c.id !== cityId);
      saveSavedCitiesIndex(newCities);
      return newCities;
    });
  }, []);

  // Rename a saved city
  const renameSavedCity = useCallback((cityId: string, newName: string) => {
    // Load the city state, update the name, and save it back
    const cityState = loadCityState(cityId);
    if (cityState) {
      cityState.cityName = newName;
      saveCityState(cityId, cityState);
    }
    
    // Update the index
    setSavedCities((prev) => {
      const newCities = prev.map((c) =>
        c.id === cityId ? { ...c, cityName: newName } : c
      );
      saveSavedCitiesIndex(newCities);
      return newCities;
    });
    
    // If the current game is the one being renamed, update its state too
    if (state.id === cityId) {
      setState((prev) => ({ ...prev, cityName: newName }));
    }
  }, [state.id]);

  const value: GameContextValue = {
    state,
    latestStateRef,
    setTool,
    setSpeed,
    setTaxRate,
    setActivePanel,
    setBudgetFunding,
    placeAtTile,
    zoneArea,
    upgradeServiceBuilding: upgradeServiceBuildingHandler,
    setPlaceCallback,
    finishTrackDrag,
    setBridgeCallback,
    connectToCity,
    discoverCity,
    checkAndDiscoverCities,
    setDisastersEnabled,
    newGame,
    loadState,
    exportState,
    generateRandomCity,
    expandCity,
    shrinkCity,
    hasExistingGame,
    isStateReady,
    isSaving,
    addMoney,
    addNotification,
    // 建筑风格（逐栋自由选择）
    buildingStyles: SPRITE_PACKS,
    currentStyle,
    setCurrentStyle,
    setBuildingStyle,
    placementOrientation,
    setPlacementOrientation,
    togglePlacementOrientation,
    setBuildingOrientation,
    // Day/night mode override
    dayNightMode,
    setDayNightMode,
    roadMaterial,
    setRoadMaterial,
    visualHour,
    tickIntervalMs,
    setRealismIntensity,
    setRealismFeature,
    jumpToNextMorning,
    duskLock,
    toggleDuskLock,
    undo,
    canUndo: undoMeta.canUndo,
    undoLabel: undoMeta.label,
    redo,
    canRedo: undoMeta.canRedo,
    redoLabel: undoMeta.redoLabel,
    beginUndoTransaction,
    endUndoTransaction,
    blueprintStamp,
    setBlueprintStamp,
    stampBlueprintAt,
    // Save/restore city for shared links
    saveCurrentCityForRestore,
    restoreSavedCity,
    getSavedCityInfo,
    clearSavedCity,
    // Multi-city save system
    savedCities,
    saveCity,
    loadSavedCity,
    deleteSavedCity,
    renameSavedCity,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return ctx;
}
