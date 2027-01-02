// Consolidated GameContext for the SimCity-like game
'use client';

import { bindFreeBuildings, copyWorldGrid, freeBuildingAt, siteTile, withFreeBuildings } from '@/games/isocity/freeBuildings';
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, useRef } from 'react';
import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import { serializeAndCompressAsync } from '@/lib/saveWorkerManager';
import { ensureCitySaveId } from '@/lib/citySaveSnapshot';
import { migrateCitySave } from '@/lib/citySaveMigration';
import { commitRoadBridge, planRoadBridge, reverseRoadBridge } from '@/components/game/trackDrag';
import { isElevatedRoadTool, type ElevatedRoadTool } from '@/games/isocity/elevated';
import type { FreeFenceDraft } from '@/games/isocity/freeFence';
import { simulateTick } from '@/lib/simulation';
import { INFINITE_MONEY, canAffordMoney, receiveMoney, spendMoney } from '@/lib/money';
import {
  Budget,
  BridgeTrackType,
  BuildingType,
  GameState,
  SavedCityMeta,
  Tool,
  TOOL_INFO,
  TerrainPreset,
  ZoneType,
} from '@/types/game';
import { DECOR_TOOL_BUILDING_MAP, isFenceType } from '@/games/isocity/types/decorations';
import { LANDMARK_TOOL_BUILDING_MAP } from '@/games/isocity/types/landmarks';
import { isOrientedDecorType, type DecorOrientation } from '@/games/isocity/types/orientation';
import {
  bulldozeTile,
  commitFreeFence,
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
  buildElevatedRoad,
  upgradeServiceBuilding,
  isElevatedTool,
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
import { reportIllness, type Healthcare } from '@/games/isocity/realism/healthcare';
import { purchase, reconcileInventory, undoInventory, type Checkout } from '@/games/isocity/inventory';
import { resizeCitizenData, type CitizenPost } from '@/games/isocity/feedback';
import { resizeCityData } from '@/games/isocity/resizeCityData';
import { applyMayorAction, resizeCitizenNotebook, type MayorAction } from '@/games/isocity/feedback/notebook';
import { advanceCalendarByTicks, computeClock } from '@/games/isocity/realism/clock';
import { resolveRealismConfig, TICKS_PER_DAY } from '@/games/isocity/config/realism';
import type {
  RealismFeatureSwitches,
  RealismIntensity,
  TileCoord,
} from '@/games/isocity/types/realism';
import { applyBlueprintToState, type BlueprintSlot } from '@/games/isocity/blueprints';
import {
  commitFreeRoad,
  reverseOneWayRoad,
  validateFreeRoadDraft,
  cropRoadNetState,
  shiftRoadNet,
  type FreeRoadDraft,
} from '@/games/isocity/roadNet';
import { normalizeRoadName, renameRoad, type RoadNameTarget } from '@/games/isocity/roadNames';
import { applyDistrictEdit, isCommunityFeature, syncCommunities, type DistrictEdit } from '@/games/isocity/districts';
import type { Placement, RoadAction } from '@/lib/multiplayer/types';
import { useMultiplayerOptional } from '@/context/MultiplayerContext';
import { applyTerrainEdit, isTerrainTool, terrainWaterBodies } from '@/games/isocity/terrain';
import { applyTerrainRoute, isTerrainRouteTool } from '@/games/isocity/terrainRoutes';
import { addRecentTool } from '@/lib/recentTools';
import { importCitySave, prepareCitySave, readLocalCitizenFeed, saveGet, saveRemove, saveSet } from '@/lib/saveStorage';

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

type TrackType = BridgeTrackType | ElevatedRoadTool;
type TrackCallback = (args: { pathTiles: TileCoord[]; trackType: TrackType }) => void;
type PlaceCallback = (args: Placement) => void;

type GameContextValue = {
  state: GameState;
  // PERF: Ref to latest state for real-time access without React re-renders
  // Canvas should use this instead of state.grid for smooth updates
  latestStateRef: React.RefObject<GameState>;
  checkout: Checkout;
  commitCare: (next: Healthcare) => void;
  requestCare: (x: number, y: number, slot: number) => string | undefined;
  setTool: (tool: Tool) => void;
  setTerrainBrush: (radius: number) => void;
  applyTerrainPath: (path: TileCoord[], remote?: Extract<RoadAction, { type: 'terrain' }>) => void;
  resizeTerrain: (remote: Extract<RoadAction, { type: 'terrainResize' }>) => void;
  setSpeed: (speed: 0 | 1 | 2 | 3) => void;
  setTaxRate: (rate: number) => void;
  setActivePanel: (panel: GameState['activePanel']) => void;
  interactWithPost: (post: CitizenPost, action: MayorAction) => void;
  setBudgetFunding: (key: keyof Budget, funding: number) => void;
  upgradeServiceBuilding: (x: number, y: number) => boolean; // Returns true if upgrade succeeded
  placeAtTile: (x: number, y: number, isRemote?: boolean, styleOverride?: string, toolOverride?: Tool, orientationOverride?: DecorOrientation, streetAim?: Placement['streetAim'], freeLot?: Placement['freeLot']) => void;
  setRoadName: (target: RoadNameTarget, name: string, isRemote?: boolean) => void;
  editDistrict: (edit: DistrictEdit, isRemote?: boolean) => void;
  setRoadCallback: (callback: ((action: RoadAction) => void) | null) => void;
  placeFreeRoad: (draft: FreeRoadDraft, isRemote?: boolean) => { ok: boolean; reason?: string };
  placeFreeFence: (draft: FreeFenceDraft, isRemote?: boolean) => { ok: boolean; reason?: string };
  zoneArea: (start: TileCoord, end: TileCoord, tool: Tool) => void;
  setPlaceCallback: (callback: PlaceCallback | null) => void;
  finishTrackDrag: (pathTiles: TileCoord[], trackType: TrackType, isRemote?: boolean) => void; // Create bridges after road/rail drag
  setBridgeCallback: (callback: TrackCallback | null) => void;
  connectToCity: (cityId: string) => void;
  discoverCity: (cityId: string) => void;
  checkAndDiscoverCities: (onDiscover?: (city: { id: string; direction: 'north' | 'south' | 'east' | 'west'; name: string }) => void) => void;
  setDisastersEnabled: (enabled: boolean) => void;
  newGame: (name?: string, size?: number, preset?: TerrainPreset) => void;
  loadState: (stateString: string) => boolean;
  importCity: (city: GameState) => Promise<void>;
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
  setBuildingOrientation: (x: number, y: number, orientation: DecorOrientation, isRemote?: boolean) => void;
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
  saveCity: (options?: { forExit?: boolean }) => Promise<boolean>;
  loadSavedCity: (cityId: string) => boolean;
  deleteSavedCity: (cityId: string) => void;
  renameSavedCity: (cityId: string, newName: string) => void;
};

const GameContext = createContext<GameContextValue | null>(null);

type UndoEntry = Pick<GameState, 'grid' | 'freeBuildings' | 'waterBodies' | 'roadNet' | 'districts' | 'stats' | 'services' | 'inventory'> & {
  label: string;
  districtsOnly: boolean;
};

function undoEntry(state: GameState, label: string, districtsOnly = false): UndoEntry {
  const { grid, waterBodies, roadNet, districts, stats, services, inventory } = state;
  return { label, grid, freeBuildings: state.freeBuildings, waterBodies, roadNet, districts, stats, services, inventory, districtsOnly };
}

function restoreEntry(state: GameState, entry: UndoEntry): GameState {
  // 撤销地名和范围不影响已推进的模拟，也不清除在途行程。
  if (entry.districtsOnly) return syncCommunities({ ...state, districts: entry.districts });
  const { grid, waterBodies, roadNet, districts, stats, services } = entry;
  return {
    ...state, grid, freeBuildings: entry.freeBuildings, waterBodies, roadNet, districts, stats, services,
    inventory: undoInventory(state.inventory, entry.inventory, grid),
    trips: [], roadStates: {}, devQueue: [], gameVersion: (state.gameVersion ?? 0) + 1,
  };
}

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
  // 高架层工具：building 仅用于通过「是否可放置」的前置判断，实际落位由 placeBuilding 内的 placeElevated 处理
  rail_elevated: 'rail',
  hsr_elevated: 'rail',
  elevated_highway: 'highway',
  elevated_avenue: 'avenue',
  elevated_road: 'road',
  ramp_up: 'road_ramp',
  ramp_down: 'road_ramp',
  rail_station_elevated: 'rail_station',
  hsr_station_elevated: 'grand_rail_terminal',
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
  road_ramp: '铺设地面匝道',
  community_road: '铺设小区车行道',
  community_path: '铺设宅间步道',
  fire_lane: '铺设消防通道',
  garage_ramp: '铺设地库坡道',
  rail: '铺设铁路',
  hsr: '铺设高铁轨道',
  rail_elevated: '架设高架铁路',
  hsr_elevated: '架设高架高铁',
  elevated_highway: '架设高架高速',
  elevated_avenue: '架设高架大道',
  elevated_road: '架设高架道路',
  ramp_up: '架设上匝道',
  ramp_down: '架设下匝道',
  rail_station_elevated: '架设高架车站',
  hsr_station_elevated: '架设高架高铁站',
  subway: '铺设地铁',
  tree: '种植树木',
  zone_residential: '划定住宅区',
  zone_commercial: '划定商业区',
  zone_industrial: '划定工业区',
  zone_dezone: '取消分区',
  zone_water: '开挖水域',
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
        readLocalCitizenFeed(STORAGE_KEY, parsed);
        return migrateCitySave(parsed);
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
    const save = prepareCitySave(optimizeStateForSave(state));
    const compressed = await serializeAndCompressAsync(save.snapshot, { chunkGrid: true });
    if (revision !== currentSaveRevision) return;
    
    // Check size limit
    if (compressed.length > 5 * 1024 * 1024) {
      console.error('Compressed game state too large to save:', compressed.length, 'chars');
      return;
    }
    
    // Write only the latest snapshot to localStorage and the sync queue.
    try {
      save.write(STORAGE_KEY, compressed);
    } catch (quotaError) {
      if (quotaError instanceof DOMException && (quotaError.code === 22 || quotaError.code === 1014)) {
        console.warn('localStorage quota exceeded, trying to free space...');
        tryFreeLocalStorageSpace();
        try {
          save.write(STORAGE_KEY, compressed);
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
    const save = prepareCitySave(state);
    const savedData = {
      state: save.snapshot,
      info: {
        cityName: state.cityName,
        population: state.stats.population,
        money: state.stats.money,
        savedAt: Date.now(),
      },
    };
    const compressed = compressToUTF16(JSON.stringify(savedData));
    save.write(SAVED_CITY_STORAGE_KEY, compressed);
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
        ensureCitySaveId(parsed.state);
        readLocalCitizenFeed(SAVED_CITY_STORAGE_KEY, parsed.state);
        return migrateGameState(parsed.state) as GameState;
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
async function saveCityState(cityId: string, state: GameState, forExit = false): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const save = prepareCitySave(state);
    const compressed = await serializeAndCompressAsync(save.snapshot, { chunkGrid: true });
    if (compressed.length > 5 * 1024 * 1024) return false;
    if (!save.write(SAVED_CITY_PREFIX + cityId, compressed)) return false;
    if (forExit) {
      // The lobby reads the autosave immediately. Don't let an older background
      // compression finish later and replace this explicit save.
      currentSaveRevision++;
      save.write(STORAGE_KEY, compressed);
    }
    return true;
  } catch (e) {
    console.error('Failed to save city state:', e);
    return false;
  }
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
        ensureCitySaveId(parsed, cityId);
        readLocalCitizenFeed(SAVED_CITY_PREFIX + cityId, parsed);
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

export function GameProvider({ children, startFresh = false, initialCity }: {
  children: React.ReactNode; startFresh?: boolean; initialCity?: GameState;
}) {
  // Start with a default state, we'll load from localStorage after mount (unless startFresh is true)
  const [state, setState] = useState<GameState>(() => initialCity
    ? syncCommunities(initialCity) : createInitialGameState(DEFAULT_GRID_SIZE, '我的城市', 'hills'));
  bindFreeBuildings(state.grid, state.freeBuildings);
  const multiplayer = useMultiplayerOptional();
  // 撤销会恢复整张网格，不能用一人的本地快照覆盖其他在线玩家的施工。
  const sharedEditing = (multiplayer?.players.length ?? 0) > 1;
  
  const [hasExistingGame, setHasExistingGame] = useState(false);
  const [isStateReady, setIsStateReady] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextSaveRef = useRef(false);
  const hasLoadedRef = useRef(false);
  
  // Callback for multiplayer action broadcast
  const placeCallbackRef = useRef<PlaceCallback | null>(null);
  const roadCallbackRef = useRef<((action: RoadAction) => void) | null>(null);
  const bridgeCallbackRef = useRef<TrackCallback | null>(null);
  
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

  const commitCare = useCallback((healthcare: Healthcare) => {
    const current = latestStateRef.current;
    if (healthcare === current.healthcare) return;
    latestStateRef.current = { ...current, healthcare };
    stateChangedRef.current = true;
    setState(prev => prev.id === current.id && prev.gameVersion === current.gameVersion &&
      prev.healthcare === current.healthcare ? { ...prev, healthcare } : prev);
  }, []);

  const requestCare = useCallback((x: number, y: number, slot: number) => {
    const current = latestStateRef.current;
    const tile = siteTile(current.grid, x, y);
    if (!tile) return '住址已变更';
    const result = reportIllness(current, tile, slot);
    if (typeof result === 'string') return result;
    commitCare(result);
  }, [commitCare]);

  // 同一帧的后续顾客必须立即看到前一笔扣减。React 批处理期间只合并库存字段，
  // 不覆盖排队中的地图编辑、暂停等操作。
  const checkout = useCallback<Checkout>((request) => {
    const current = latestStateRef.current;
    const { inventory, receipt } = purchase(current, request);
    if (inventory !== current.inventory) {
      latestStateRef.current = { ...current, inventory };
      stateChangedRef.current = true;
      setState(prev => prev.id === current.id && prev.inventory === current.inventory
        ? { ...prev, inventory } : prev);
    }
    return receipt;
  }, []);

  // ---------- 撤销栈（保留最近 30 步，结构性共享旧 grid 引用，成本仅一个指针） ----------
  interface UndoTransaction extends UndoEntry {
    dirty: boolean;
    refreshCommunities?: boolean;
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

  const clearUndoHistory = useCallback(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    undoTransactionRef.current = null;
    scheduleUndoMetaSync();
  }, [scheduleUndoMetaSync]);

  // 撤销快照仅适用于同一城市、同一坐标系。扩缩地图后旧网格已失效。
  useIsomorphicLayoutEffect(clearUndoHistory, [state.id, state.gridSize, sharedEditing, clearUndoHistory]);

  /** 在状态即将变化前记录撤销快照（可在 setState updater 内调用，带 StrictMode 去重） */
  const recordUndoSnapshot = useCallback((prev: GameState, label: string, districtsOnly = false) => {
    if (sharedEditing) return;
    const tx = undoTransactionRef.current;
    if (tx) {
      if (!tx.dirty) {
        tx.dirty = true;
        Object.assign(tx, undoEntry(prev, label || tx.label, districtsOnly));
      }
      return;
    }
    const stack = undoStackRef.current;
    const top = stack[stack.length - 1];
    // StrictMode 下同一快照不重复入栈。仅地名改变时仍共享原网格。
    if (top && top.grid === prev.grid && top.roadNet === prev.roadNet && top.districts === prev.districts) return;
    stack.push(undoEntry(prev, label, districtsOnly));
    while (stack.length > 30) stack.shift();
    // 新操作会切断"重做"分支
    redoStackRef.current = [];
    scheduleUndoMetaSync();
  }, [scheduleUndoMetaSync, sharedEditing]);

  const beginUndoTransaction = useCallback((label: string) => {
    if (undoTransactionRef.current) return;
    undoTransactionRef.current = { ...undoEntry(latestStateRef.current, label), dirty: false };
  }, []);

  const endUndoTransaction = useCallback(() => {
    const tx = undoTransactionRef.current;
    if (!tx) return;
    // React 按顺序执行更新。等一整笔的围墙都放完才识别一次，避免每格都扫描地图。
    if (tx.refreshCommunities) setState(syncCommunities);
    // 同一事件里排队的 setState updater 会在事件返回后才执行；延后一拍再提交，
    // 保证本次拖拽/框选的所有 placeAtTile 都已通过 recordUndoSnapshot 标记过 dirty。
    setTimeout(() => {
      if (undoTransactionRef.current !== tx) return;
      undoTransactionRef.current = null;
      if (!tx.dirty) return;
      const stack = undoStackRef.current;
      stack.push(tx);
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
    redoStack.push(undoEntry(current, entry.label, entry.districtsOnly));
    while (redoStack.length > 30) redoStack.shift();
    setState(prev => restoreEntry(prev, entry));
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
    undoStack.push(undoEntry(current, entry.label, entry.districtsOnly));
    while (undoStack.length > 30) undoStack.shift();
    setState(prev => restoreEntry(prev, entry));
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

  const setTerrainBrush = useCallback((radius: number) => {
    setState(prev => ({ ...prev, terrainBrush: clamp(Math.round(radius), 0, 2) }));
  }, []);

  // 一笔一次提交。联机重放沿用发起人的笔刷，不改变本地玩家当前工具。
  const applyTerrainPath = useCallback((path: TileCoord[], remote?: Extract<RoadAction, { type: 'terrain' }>) => {
    const snapshot = latestStateRef.current;
    if (remote && remote.gridSize !== snapshot.gridSize) return;
    const tool = remote?.tool ?? snapshot.selectedTool;
    const brush = remote?.brush ?? snapshot.terrainBrush ?? 0;
    if (!Array.isArray(path) || !path.length || path.length > snapshot.gridSize ** 2 ||
        !Number.isInteger(brush) || brush < 0 || brush > 2 ||
        !path.every(p => p && Number.isInteger(p.x) && Number.isInteger(p.y) && snapshot.grid[p.y]?.[p.x])) return;
    if (!isTerrainTool(tool) && !isTerrainRouteTool(tool)) return;
    const edit = (prev: GameState) => {
      if (prev.id !== snapshot.id || prev.gridSize !== snapshot.gridSize) return prev;
      if (isTerrainRouteTool(tool)) return applyTerrainRoute(prev, tool, path);
      const source = brush === (prev.terrainBrush ?? 0) ? prev : { ...prev, terrainBrush: brush };
      const next = applyTerrainEdit(source, tool, path);
      if (source === next) return prev;
      return source === prev ? next : { ...next, terrainBrush: prev.terrainBrush };
    };
    const candidate = !remote ? edit(snapshot) : null;
    if (candidate === snapshot) return;
    setState(prev => {
      const next = prev === snapshot && candidate ? candidate : edit(prev);
      if (next !== prev && !remote) recordUndoSnapshot(prev,
        tool === 'terrain_bridge' ? '架设跨谷桥' : tool === 'terrain_tunnel' ? '开凿隧道' : '编辑地形');
      return next !== prev && prev.districts?.length ? syncCommunities(next) : next;
    });
    if (!remote) roadCallbackRef.current?.({ type: 'terrain', path, tool, brush, gridSize: snapshot.gridSize });
  }, [recordUndoSnapshot]);

  const setSpeed = useCallback((speed: 0 | 1 | 2 | 3) => {
    setState((prev) => ({ ...prev, speed }));
  }, []);

  const setTaxRate = useCallback((rate: number) => {
    setState((prev) => ({ ...prev, taxRate: clamp(rate, 0, 100) }));
  }, []);

  const interactWithPost = useCallback((post: CitizenPost, action: MayorAction) => {
    setState(prev => applyMayorAction(prev, post, action));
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
      if (next === prev) return prev;
      recordUndoSnapshot(prev, TOOL_ACTION_LABEL[tool] ?? '划定分区');
      return syncCommunities(next);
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

  const pendingRemoteScan = useRef(false);
  const placeAtTile = useCallback((
    x: number, y: number, isRemote = false, styleOverride?: string, toolOverride?: Tool,
    orientationOverride?: DecorOrientation, streetAim?: Placement['streetAim'], freeLot?: Placement['freeLot'],
  ) => {
    // For multiplayer broadcast, we need to capture the tool synchronously
    // before React batches the setState. We read from the latest state ref.
    // The 3D palette can place a building without changing the map's active tool.
    const snapshot = latestStateRef.current;
    const currentTool = toolOverride ?? snapshot.selectedTool;
    const capturedStyleId = normalizeBuildingStyleId(styleOverride ?? currentStyleIdRef.current);
    // 门柱方向影响围墙是否闭合，联机回放不能使用本地玩家当前画笔。
    const orientation = isRemote ? orientationOverride : placementOrientationRef.current;
    if (orientation !== undefined && orientation !== 0 && orientation !== 1) return;
    const buildingType = toolBuildingMap[currentTool];
    const deferRefresh = isRemote || !!undoTransactionRef.current;
    // 普通建筑也可能覆盖最后一格住宅用地，多格建筑还可能跨越选中格。
    const refresh = currentTool === 'bulldoze' || currentTool === 'zone_water' || !!toolZoneMap[currentTool] ||
      (buildingType && (isCommunityFeature(buildingType) || snapshot.districts?.some(d => d.kind === 'community')));
    if (refresh && !isRemote && undoTransactionRef.current) undoTransactionRef.current.refreshCommunities = true;
    
    setState((prev) => {
      const tool = toolOverride ?? prev.selectedTool;
      if (tool === 'select') return prev;

      const info = TOOL_INFO[tool];
      const tile = freeLot ? prev.grid[Math.round(freeLot[1])]?.[Math.round(freeLot[0])]
        : tool === 'bulldoze' ? siteTile(prev.grid, x, y) : prev.grid[y]?.[x];

      if (!tile) return prev;

      const commit = (nextState: GameState, overrideLabel?: string): GameState => {
        if (nextState === prev) return prev;
        if (!isRemote) recordUndoSnapshot(prev, overrideLabel ?? TOOL_ACTION_LABEL[tool] ?? (isFenceType(tool) ? '修筑围栏' : '城市编辑'));
        return refresh && !deferRefresh ? syncCommunities(nextState) : nextState;
      };

      // Clicking an existing one-way road with the same tool flips its direction for free.
      const isOneWayToggle = tool === 'road_oneway' && tile.building.type === 'road_oneway';
      const cost = isOneWayToggle ? 0 : (info?.cost ?? 0);

      if (isOneWayToggle) {
        if (tile.building.roadDirection) return commit(reverseRoadBridge(prev, x, y), '切换单行道方向');
        if (tile.roadEdgeId) return commit(reverseOneWayRoad(prev, tile.roadEdgeId), '切换单行道方向');
        const newGrid = prev.grid.map(row => row.map(t => ({
          ...t,
          building: { ...t.building },
        })));
        newGrid[y][x].building.flipped = !newGrid[y][x].building.flipped;
        return commit({ ...prev, grid: copyWorldGrid(prev.grid, newGrid) }, '切换单行道方向');
      }

      if (cost > 0 && !canAffordMoney(prev.stats.money, cost)) return prev;

      // Prevent wasted spend if nothing would change
      if (tool === 'bulldoze' && tile.building.type === 'grass' && tile.zone === 'none' && !tile.elevated) {
        return prev;
      }

      const building = toolBuildingMap[tool];
      const zone = toolZoneMap[tool];

      if (zone && tile.zone === zone) return prev;
      // 高架层工具与地面建筑并存（例如高架路架在普通道路上方），不能按「地面已是同类建筑」提前判空
      if (building && !freeLot && !isElevatedTool(tool) && tile.building.type === building) return prev;
      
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
        });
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
        });
      }

      let nextState: GameState;

      if (tool === 'bulldoze') {
        nextState = bulldozeTile(prev, x, y);
      } else if (zone) {
        nextState = placeBuilding(prev, x, y, null, zone);
      } else if (building) {
        // 以实际使用的工具为准（联机/3D 面板可用 toolOverride 落位，例如 hsr 与 rail 同用 building='rail'）
        const placeState = tool === prev.selectedTool ? prev : { ...prev, selectedTool: tool };
        const placed = placeBuilding(placeState, x, y, building, null, capturedStyleId, orientation, streetAim, freeLot);
        if (placed === placeState) return prev;
        nextState = isRemote && placeState !== prev ? { ...placed, selectedTool: prev.selectedTool } : placed;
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
    
    // 联机 placeBatch 一次可带上百格，同批回放结束后只识别一次。
    if (isRemote && refresh && !pendingRemoteScan.current) {
      pendingRemoteScan.current = true;
      queueMicrotask(() => {
        pendingRemoteScan.current = false;
        setState(syncCommunities);
      });
    }

    // Broadcast to multiplayer if this is a local action (not remote)
    // We use the tool captured before setState since React 18 batches async
    if (!isRemote && currentTool !== 'select' && placeCallbackRef.current) {
      placeCallbackRef.current({ x, y, tool: currentTool, style: capturedStyleId, orientation, streetAim, freeLot });
    }
  }, [recordUndoSnapshot]);

  // 铺设自由道路（直线 / 二次贝塞尔曲线）：同步校验 → 记撤销快照 → 提交 RoadNet + 回写 Tile
  const placeFreeRoad = useCallback((draft: FreeRoadDraft, isRemote = false): { ok: boolean; reason?: string } => {
    const cur = latestStateRef.current;
    const check = planRoadBridge(cur, draft) ?? validateFreeRoadDraft(cur, draft);
    if (!check.ok) {
      return { ok: false, reason: check.reason };
    }
    if (check.cost > 0 && !canAffordMoney(cur.stats.money, check.cost)) {
      return { ok: false, reason: '资金不足' };
    }
    setState((prev) => {
      const result = commitRoadBridge(prev, draft) ?? commitFreeRoad(prev, draft);
      if (!result.ok) return prev;
      if (result.cost > 0 && !canAffordMoney(prev.stats.money, result.cost)) return prev;
      if (!isRemote) recordUndoSnapshot(prev, result.label);
      // The canvas picks up the new grid and roadNet together. Keep active
      // trips running across construction, as for ordinary grid road edits.
      const next = {
        ...result.state,
        stats: {
          ...result.state.stats,
          money: spendMoney(result.state.stats.money, result.cost),
        },
      };
      return prev.districts?.length ? syncCommunities(next) : next;
    });
    if (!isRemote) roadCallbackRef.current?.({ type: 'drawRoad', draft: check.norm });
    return { ok: true };
  }, [recordUndoSnapshot]);

  const placeFreeFence = useCallback((draft: FreeFenceDraft, isRemote = false) => {
    const cur = latestStateRef.current;
    const candidate = commitFreeFence(cur, draft);
    if (!candidate.ok) return candidate;
    setState(prev => {
      if (prev.id !== cur.id || prev.gridSize !== cur.gridSize) return prev;
      const result = prev === cur ? candidate : commitFreeFence(prev, draft);
      if (!result.ok) return prev;
      if (!isRemote) recordUndoSnapshot(prev, '修筑围栏');
      return result.state;
    });
    if (!isRemote) roadCallbackRef.current?.({ type: 'drawFence', draft, gridSize: cur.gridSize });
    return { ok: true };
  }, [recordUndoSnapshot]);

  const setRoadName = useCallback((target: RoadNameTarget, name: string, isRemote = false) => {
    setState(prev => {
      const next = renameRoad(prev, target, name);
      if (next !== prev && !isRemote) recordUndoSnapshot(prev, '修改道路名称');
      return next;
    });
    if (!isRemote) roadCallbackRef.current?.({ type: 'nameRoad', target, name: normalizeRoadName(name) });
  }, [recordUndoSnapshot]);

  const editDistrict = useCallback((edit: DistrictEdit, isRemote = false) => {
    setState(prev => {
      const next = applyDistrictEdit(prev, edit);
      if (next !== prev && !isRemote) {
        const label = edit.type === 'rename' ? '修改地名' : edit.type === 'remove' ? '删除城区' : '划定城区';
        recordUndoSnapshot(prev, label, true);
      }
      return next;
    });
    if (!isRemote) roadCallbackRef.current?.({ type: 'editDistrict', edit, gridSize: latestStateRef.current.gridSize });
  }, [recordUndoSnapshot]);

  const setRoadCallback = useCallback((callback: ((action: RoadAction) => void) | null) => {
    roadCallbackRef.current = callback;
  }, []);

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

  // 桥梁和高架按整条路径提交，联机也只重放一次。
  const finishTrackDrag = useCallback((pathTiles: TileCoord[], trackType: TrackType, isRemote = false) => {
    setState((prev) => {
      const nextState = isElevatedRoadTool(trackType)
        ? buildElevatedRoad(prev, pathTiles, trackType)
        : createBridgesOnPath(prev, pathTiles, trackType);
      if (nextState !== prev && !isRemote) {
        recordUndoSnapshot(
          prev,
          isElevatedRoadTool(trackType) ? TOOL_ACTION_LABEL[trackType] ?? '架设高架道路' :
          trackType === 'hsr' ? '架设高铁高架桥' : trackType === 'rail' ? '架设铁路桥' : '架设道路桥'
        );
      }
      return nextState !== prev && prev.districts?.length ? syncCommunities(nextState) : nextState;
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
      return syncCommunities({
        ...result.state,
        gameVersion: (prev.gameVersion ?? 0) + 1,
      });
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
        inventory: reconcileInventory(prev.inventory, prev.grid, []),
      };
    });
  }, []);

  const toggleDuskLock = useCallback(() => {
    setDuskLock((prev) => !prev);
  }, []);
  
  const setPlaceCallback = useCallback((callback: PlaceCallback | null) => {
    placeCallbackRef.current = callback;
  }, []);

  const setBridgeCallback = useCallback((callback: TrackCallback | null) => {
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
      const tile = siteTile(prev.grid, x, y);
      if (!tile) return prev;
      const buildingType = tile.building.type;
      if (!supportsBuildingStyle(buildingType)) return prev;
      const normalized = normalizeBuildingStyleId(styleId);
      const current = normalizeBuildingStyleId(tile.building.style);
      if (current === normalized) return prev;

      recordUndoSnapshot(prev, '更换建筑风格');
      const entity = freeBuildingAt(prev.grid, x, y);
      if (entity && prev.freeBuildings) {
        const buildings = prev.freeBuildings.map(b => b.id === entity.id ? { ...b, style: normalized || undefined } : b);
        return withFreeBuildings({ ...prev, gameVersion: prev.gameVersion + 1 }, buildings);
      }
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
        grid: copyWorldGrid(prev.grid, newGrid),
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
  const setBuildingOrientation = useCallback((x: number, y: number, orientation: DecorOrientation, isRemote = false) => {
    if (orientation !== 0 && orientation !== 1) return;
    setState((prev) => {
      const tile = prev.grid[y]?.[x];
      if (!tile || tile.building.fencePaths || !isOrientedDecorType(tile.building.type)) return prev;
      if (tile.building.orientation === orientation) return prev;

      if (!isRemote) recordUndoSnapshot(prev, '调整设施朝向');
      const newGrid = prev.grid.map((row, rowIndex) => {
        if (rowIndex !== y) return row;
        return row.map((t, colIndex) => {
          if (colIndex !== x) return t;
          return { ...t, building: { ...t.building, orientation } };
        });
      });
      return syncCommunities({
        ...prev,
        grid: copyWorldGrid(prev.grid, newGrid),
        gameVersion: (prev.gameVersion ?? 0) + 1,
      });
    });
    if (!isRemote) roadCallbackRef.current?.({
      type: 'orientBuilding', x, y, orientation, gridSize: latestStateRef.current.gridSize,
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

  const newGame = useCallback((name?: string, size?: number, preset: TerrainPreset = 'hills') => {
    clearGameState(); // Clear saved state when starting fresh
    undoStackRef.current = [];
    redoStackRef.current = [];
    undoTransactionRef.current = null;
    setUndoMeta({ canUndo: false, label: null, canRedo: false, redoLabel: null });
    setBlueprintStamp(null);
    const fresh = createInitialGameState(size ?? DEFAULT_GRID_SIZE, name || '我的城市', preset);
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
        // 导入无 ID 的早期存档时立即补齐，首次自动存档就能匹配这座城市的本机记录。
        ensureCitySaveId(parsed);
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

  const importCity = useCallback(async (city: GameState) => {
    setSavedCities(await importCitySave(city));
  }, []);

  const generateRandomCity = useCallback(() => {
    clearGameState(); // Clear saved state when generating a new city
    const randomCity = generateRandomAdvancedCity(DEFAULT_GRID_SIZE, undefined, latestStateRef.current.terrainPreset ?? 'hills');
    // Increment gameVersion to ensure vehicles/entities are cleared
    setState((prev) => ({
      ...randomCity,
      gameVersion: (prev.gameVersion ?? 0) + 1,
    }));
  }, []);

  // Expand the city grid by 15 tiles on each side (30x30 total increase)
  const expandGridOnce = useCallback((city: string, size: number) => {
    setState((prev) => {
      if (prev.id !== city || prev.gridSize !== size) return prev;
      const { grid: newGrid, newSize, terrainSeed, freeBuildings } = expandGrid(prev.grid, prev.gridSize, 15, prev);
      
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
      
      return syncCommunities({
        ...prev,
        grid: newGrid,
        freeBuildings,
        gridSize: newSize,
        terrainSeed,
        waterBodies: terrainWaterBodies(newGrid, prev.terrainPreset, prev.waterBodies, 15),
        roadNet: shiftRoadNet(prev.roadNet, 15, 15),
        ...resizeCityData(prev, newSize),
        ...resizeCitizenData(prev, newSize),
        citizenNotebook: resizeCitizenNotebook(prev, newSize),
        // Expand all service grids
        services: {
          power: expandBoolGrid(prev.services.power),
          water: expandBoolGrid(prev.services.water),
          fire: expandServiceGrid(prev.services.fire),
          police: expandServiceGrid(prev.services.police),
          health: expandServiceGrid(prev.services.health),
          education: expandServiceGrid(prev.services.education),
        },
        // Increment game version to reset vehicles/entities
        gameVersion: (prev.gameVersion ?? 0) + 1,
      });
    });
  }, []);

  // Shrink the city grid by 15 tiles on each side (30x30 total reduction)
  const shrinkGridOnce = useCallback((city: string, size: number) => {
    setState((prev) => {
      if (prev.id !== city || prev.gridSize !== size) return prev;
      const result = shrinkGrid(prev.grid, prev.gridSize, 15);
      
      // If shrink failed (grid too small), return previous state unchanged
      if (!result) {
        return prev;
      }
      
      const { grid: newGrid, newSize, freeBuildings } = result;
      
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
      
      const cropped = cropRoadNetState({
        ...prev,
        grid: newGrid,
        freeBuildings,
        gridSize: newSize,
      }, newSize, 15);
      return syncCommunities({
        ...cropped,
        waterBodies: terrainWaterBodies(cropped.grid, prev.terrainPreset, prev.waterBodies, -15),
        ...resizeCityData(prev, newSize),
        ...resizeCitizenData(prev, newSize),
        citizenNotebook: resizeCitizenNotebook(prev, newSize),
        // Shrink all service grids
        services: {
          power: shrinkBoolGrid(prev.services.power),
          water: shrinkBoolGrid(prev.services.water),
          fire: shrinkServiceGrid(prev.services.fire),
          police: shrinkServiceGrid(prev.services.police),
          health: shrinkServiceGrid(prev.services.health),
          education: shrinkServiceGrid(prev.services.education),
        },
        // Increment game version to reset vehicles/entities
        gameVersion: (prev.gameVersion ?? 0) + 1,
      });
    });
  }, []);

  // 只发送原坐标系和固定的扩缩方向。相同种子可在各端重建外圈，重发不会重复扩图。
  const resizeCity = useCallback((delta: 30 | -30, remote?: Extract<RoadAction, { type: 'terrainResize' }>) => {
    const { id: city, gridSize } = latestStateRef.current;
    if (remote && (remote.city !== city || remote.gridSize !== gridSize)) return false;
    if ((delta !== 30 && delta !== -30) || gridSize + delta < 20) return false;
    if (delta === 30) expandGridOnce(city, gridSize);
    else shrinkGridOnce(city, gridSize);
    if (!remote) roadCallbackRef.current?.({ type: 'terrainResize', city, gridSize, delta });
    return true;
  }, [expandGridOnce, shrinkGridOnce]);
  const expandCity = useCallback(() => resizeCity(30), [resizeCity]);
  const shrinkCity = useCallback(() => resizeCity(-30), [resizeCity]);
  const resizeTerrain = useCallback((action: Extract<RoadAction, { type: 'terrainResize' }>) =>
    resizeCity(action.delta, action), [resizeCity]);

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
      clearUndoHistory();
      skipNextSaveRef.current = true;
      setState(savedState);
      clearSavedCityStorage();
      return true;
    }
    return false;
  }, [clearUndoHistory]);

  // Get saved city info
  const getSavedCityInfo = useCallback((): SavedCityInfo => {
    return loadSavedCityInfo();
  }, []);

  // Clear saved city
  const clearSavedCity = useCallback(() => {
    clearSavedCityStorage();
  }, []);

  // Save current city to the multi-save system
  const saveCity = useCallback(async (options?: { forExit?: boolean }) => {
    const city = latestStateRef.current;
    if (!await saveCityState(city.id, city, options?.forExit)) return false;

    const cities = loadSavedCitiesIndex();
    const meta: SavedCityMeta = {
      id: city.id,
      cityName: city.cityName,
      population: city.stats.population,
      money: city.stats.money,
      year: city.year,
      month: city.month,
      gridSize: city.gridSize,
      savedAt: Date.now(),
      roomCode: cities.find(c => c.id === city.id)?.roomCode,
    };
    const updated = [meta, ...cities.filter(c => c.id !== city.id)];
    try {
      saveSet(SAVED_CITIES_INDEX_KEY, JSON.stringify(updated));
      setSavedCities(updated);
      return true;
    } catch (e) {
      console.error('Failed to save cities index:', e);
      return false;
    }
  }, []);

  // Load a saved city from the multi-save system
  const loadSavedCity = useCallback((cityId: string): boolean => {
    const cityState = loadCityState(cityId);
    if (!cityState) return false;
    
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
    clearUndoHistory();
    skipNextSaveRef.current = true;
    setState((prev) => ({
      ...migratedCity,
      gameVersion: (prev.gameVersion ?? 0) + 1,
    }));
    
    // Also update the current game in local storage
    saveGameState(cityState);
    
    return true;
  }, [clearUndoHistory]);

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
    checkout,
    commitCare,
    requestCare,
    setTool,
    setTerrainBrush,
    applyTerrainPath,
    resizeTerrain,
    setSpeed,
    setTaxRate,
    setActivePanel,
    interactWithPost,
    setBudgetFunding,
    placeAtTile,
    placeFreeRoad,
    placeFreeFence,
    setRoadCallback,
    setRoadName,
    editDistrict,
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
    importCity,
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
