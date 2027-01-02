import { buildingTiles } from '@/games/isocity/freeBuildings';
import { streetSeats } from './roam/assetPacks/recreation/schedule';
import { parcels } from '@/games/isocity/types/sports';
/**
 * Grid finder utilities for searching the game grid for specific building types
 * 
 * PERFORMANCE: Uses Set instead of Array for O(1) building type lookups
 */

import { BuildingType, Tile } from '@/types/game';
import { TourWaypoint, TILE_WIDTH, TILE_HEIGHT, PedestrianDestType, type WorldRenderState } from './types';
import { SEAPLANE_MIN_BAY_SIZE } from './constants';
import { gridToScreen, screenToGrid } from './utils';
import { isRoadType } from '@/lib/roadTypes';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';
import {
  getLandmarkToolsByCategory, LANDMARK_HOMES, LANDMARK_RECREATION, LANDMARK_VISITOR_TYPES, LANDMARK_WORKPLACES,
} from '@/games/isocity/types/landmarks';
import { SCHOOL_BUILDING_TYPES } from '@/games/isocity/types/education';

// 可作为休闲目的地的装饰元素（水景与景观树木）
const DECOR_RECREATION_TYPES: BuildingType[] = [
  ...getDecorToolsByCategory('water'),
  ...getDecorToolsByCategory('waterfront'),
  ...getDecorToolsByCategory('nature'),
  // 小区里的休闲设施（不含门禁/道闸/围墙等通行构筑物）
  'community_plot', 'fitness_equipment', 'kids_slide', 'community_pavilion', 'pet_corner', 'half_basketball',
  'parcel_station', 'parcel_lockers',
];

// PERF: Building type Sets for O(1) lookup instead of O(n) array.includes()
const RESIDENTIAL_BUILDING_TYPES = new Set<BuildingType>([
  'house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high', ...LANDMARK_HOMES,
]);

// 学校类教育建筑（幼儿园/小学/初中/高中/职校/特教/国际学校 + 原有学校/大学）
const SCHOOL_TYPES = new Set<BuildingType>(SCHOOL_BUILDING_TYPES as BuildingType[]);

const COMMERCIAL_TYPES = new Set<BuildingType>([
  'shop_small', 'shop_medium', 'office_low', 'office_high', 'mall', ...getLandmarkToolsByCategory('commercial'),
  'farmers_market', ...getDecorToolsByCategory('vendor'),
]);

const INDUSTRIAL_TYPES = new Set<BuildingType>([
  'factory_small', 'factory_medium', 'factory_large', 'warehouse', ...LANDMARK_WORKPLACES, 'cargo_wharf',
]);

const BUS_STOP_TYPES = new Set<BuildingType>([
  ...SCHOOL_TYPES, 'hospital', 'mall', 'office_low', 'office_high',
  'city_hall', 'museum', 'stadium', 'rail_station', 'subway_station', 'airport',
  'community_center', 'park', 'park_large', 'park_gate',
  // 文化类地标与交通/商业/市政访客地标（剧院/车站/港口/百货等）享受公交站覆盖
  ...LANDMARK_VISITOR_TYPES,
]);

// 休闲目的地：公园大门是通行构筑物（行人穿门而过），不算作停留休闲的公园
const PARK_TYPES = new Set<BuildingType>([
  ...streetSeats,
  'park', 'park_large', 'tennis', 'basketball_courts', 'playground_small',
  'playground_large', 'baseball_field_small', 'soccer_field_small',
  'football_field', 'baseball_stadium', 'community_center', 'swimming_pool',
  'youth_center', 'mill_arts_center', 'museum', 'city_hall',
  'skate_park', 'mini_golf_course', 'bleachers_field', 'go_kart_track',
  'amphitheater', 'greenhouse_garden', 'animal_pens_farm', 'cabin_house',
  'campground', 'marina_docks_small', 'pier_large', 'roller_coaster_small',
  'community_garden', 'pond_park', 'mountain_lodge', 'mountain_trailhead',
  'modern_football_stadium', 'central_sports_park', 'observation_tower',
  ...DECOR_RECREATION_TYPES, ...LANDMARK_RECREATION,
]);

// Sports facilities where pedestrians play sports
export const SPORTS_TYPES: BuildingType[] = [
  'basketball_courts', 'tennis', 'soccer_field_small', 'baseball_field_small',
  'football_field', 'baseball_stadium', 'stadium', 'swimming_pool', 'skate_park',
  'modern_football_stadium', 'central_sports_park', 'bleachers_field',
  'half_basketball', ...getLandmarkToolsByCategory('sports'),
];

// Recreation areas where pedestrians relax
export const RELAXATION_TYPES: BuildingType[] = [
  'park', 'park_large', 'community_garden', 'pond_park', 'greenhouse_garden',
  'amphitheater', 'campground', 'marina_docks_small', 'pier_large', 'lighthouse', 'bus_terminal',
  ...DECOR_RECREATION_TYPES, 'woodland_pond', 'dune_beach', 'weathered_pier',
];

// Active recreation (not sitting)
export const ACTIVE_RECREATION_TYPES: BuildingType[] = [
  'playground_small', 'playground_large', 'mini_golf_course', 'go_kart_track',
  'roller_coaster_small', 'amusement_park', 'mountain_trailhead',
  'fitness_equipment', 'kids_slide', 'half_basketball',
  'carnival_park', 'ferris_wheel', 'log_flume', 'river_rapids', 'observation_tower',
];

// Enterable buildings (pedestrians go inside)
const ENTERABLE_BUILDING_TYPES: BuildingType[] = [
  'shop_small', 'shop_medium', 'office_low', 'office_high', 'mall',
  ...SCHOOL_TYPES, 'hospital', 'museum', 'community_center',
  'factory_small', 'factory_medium', 'factory_large', 'warehouse',
  'police_station', 'fire_station', 'city_hall', 'rail_station',
  'subway_station', 'mountain_lodge',
  // 文化场馆与访客类地标：行人可走到门口进入
  ...LANDMARK_VISITOR_TYPES,
];

// Recreation area types for more specific destination finding
export type RecreationType = 'sports' | 'relaxation' | 'active' | 'general';

export interface RecreationDestination {
  x: number;
  y: number;
  type: RecreationType;
  buildingType: BuildingType;
}

export interface HeliportInfo {
  x: number;
  y: number;
  type: 'hospital' | 'airport' | 'police' | 'mall';
  size: number;
}

export interface DockInfo {
  x: number;
  y: number;
  type: 'marina' | 'pier' | 'port';
}

export interface PedestrianDestination {
  x: number;
  y: number;
  type: PedestrianDestType;
}

/**
 * Find all residential buildings in the grid
 */
export function findResidentialBuildings(
  grid: Tile[][],
  gridSize: number
): { x: number; y: number }[] {
  if (!grid || gridSize <= 0) return [];

  const residentials: { x: number; y: number }[] = [];
  for (const tile of buildingTiles(grid, 0, 0, gridSize, gridSize)) {
    const { x, y } = tile;
    if (RESIDENTIAL_BUILDING_TYPES.has(tile.building.type)) {
      residentials.push({ x, y });
    }
  }
  return residentials;
}

/** 从建筑里走出来的行人和从街上出发的行人，对同一地点使用相同的目的地分类。 */
export function getPedestrianDestinationType(type: BuildingType): PedestrianDestType | undefined {
  if (SCHOOL_TYPES.has(type)) return 'school';
  if (COMMERCIAL_TYPES.has(type)) return 'commercial';
  if (INDUSTRIAL_TYPES.has(type)) return 'industrial';
  if (PARK_TYPES.has(type)) return 'park';
}

export function findPedestrianDestinations(
  grid: Tile[][],
  gridSize: number
): PedestrianDestination[] {
  if (!grid || gridSize <= 0) return [];

  const destinations: PedestrianDestination[] = [];
  for (const tile of buildingTiles(grid, 0, 0, gridSize, gridSize)) {
    const { x, y } = tile;
    const type = getPedestrianDestinationType(tile.building.type);
    if (type) destinations.push({ x, y, type });
  }
  return destinations;
}

/**
 * Find recreation areas with specific type classification
 */
export function findRecreationAreas(
  grid: Tile[][],
  gridSize: number
): RecreationDestination[] {
  if (!grid || gridSize <= 0) return [];

  const destinations: RecreationDestination[] = [];
  for (const tile of buildingTiles(grid, 0, 0, gridSize, gridSize)) {
    const { x, y } = tile;
    const buildingType = tile.building.type;

    if (SPORTS_TYPES.includes(buildingType)) {
      destinations.push({ x, y, type: 'sports', buildingType });
    } else if (RELAXATION_TYPES.includes(buildingType)) {
      destinations.push({ x, y, type: 'relaxation', buildingType });
    } else if (ACTIVE_RECREATION_TYPES.includes(buildingType)) {
      destinations.push({ x, y, type: 'active', buildingType });
    } else if (PARK_TYPES.has(buildingType)) {
      destinations.push({ x, y, type: 'general', buildingType });
    }
  }
  return destinations;
}

/**
 * Find enterable buildings (shops, offices, etc.)
 */
export function findEnterableBuildings(
  grid: Tile[][],
  gridSize: number
): { x: number; y: number; buildingType: BuildingType }[] {
  if (!grid || gridSize <= 0) return [];

  const buildings: { x: number; y: number; buildingType: BuildingType }[] = [];
  for (const tile of buildingTiles(grid, 0, 0, gridSize, gridSize)) {
    const { x, y } = tile;
    const buildingType = tile.building.type;

    // Only include active buildings (powered, not abandoned, construction complete)
    if (
      ENTERABLE_BUILDING_TYPES.includes(buildingType) &&
      tile.building.constructionProgress >= 100 &&
      !tile.building.abandoned
    ) {
      buildings.push({ x, y, buildingType });
    }
  }
  return buildings;
}

/**
 * Check if a building type is a sports facility
 */
export function isSportsFacility(buildingType: BuildingType): boolean {
  return SPORTS_TYPES.includes(buildingType);
}

/**
 * Check if a building type is a relaxation area
 */
export function isRelaxationArea(buildingType: BuildingType): boolean {
  return RELAXATION_TYPES.includes(buildingType);
}

/**
 * Check if a building type is enterable
 */
export function isEnterableBuilding(buildingType: BuildingType): boolean {
  return ENTERABLE_BUILDING_TYPES.includes(buildingType);
}

/**
 * Check if a building type is a park/recreation area
 */
export function isRecreationArea(buildingType: BuildingType): boolean {
  return PARK_TYPES.has(buildingType);
}

/**
 * Find all stations of a specific type (fire, police or hospital)
 */
export function findStations(
  grid: Tile[][],
  gridSize: number,
  type: 'fire_station' | 'police_station' | 'hospital'
): { x: number; y: number }[] {
  if (!grid || gridSize <= 0) return [];

  const stations: { x: number; y: number }[] = [];
  for (const tile of buildingTiles(grid, 0, 0, gridSize, gridSize)) {
    const { x, y } = tile;
    if (tile.building.type === type) {
      stations.push({ x, y });
    }
  }
  return stations;
}

/**
 * Find transit hubs used as bus stops.
 */
export function findBusStops(
  grid: Tile[][],
  gridSize: number
): { x: number; y: number }[] {
  if (!grid || gridSize <= 0) return [];

  const stops: { x: number; y: number }[] = [];
  for (const tile of buildingTiles(grid, 0, 0, gridSize, gridSize)) {
    const { x, y } = tile;
    if (BUS_STOP_TYPES.has(tile.building.type)) {
      stops.push({ x, y });
    }
  }
  return stops;
}

/**
 * Find all active fires in the grid
 */
export function findFires(
  grid: Tile[][],
  gridSize: number
): { x: number; y: number }[] {
  if (!grid || gridSize <= 0) return [];

  const fires: { x: number; y: number }[] = [];
  for (const tile of buildingTiles(grid, 0, 0, gridSize, gridSize)) {
    const { x, y } = tile;
    if (tile.building.onFire) {
      fires.push({ x, y });
    }
  }
  return fires;
}

/**
 * Find all airports in the city
 */
export function findAirports(
  grid: Tile[][],
  gridSize: number
): { x: number; y: number }[] {
  if (!grid || gridSize <= 0) return [];

  const airports: { x: number; y: number }[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (grid[y][x].building.type === 'airport') {
        airports.push({ x, y });
      }
    }
  }
  return airports;
}

/**
 * Find all heliports (hospitals, airports, police stations, and non-dense malls) in the city
 */
export function findHeliports(
  grid: Tile[][],
  gridSize: number
): HeliportInfo[] {
  if (!grid || gridSize <= 0) return [];

  const heliports: HeliportInfo[] = [];
  for (const { x, y, building } of buildingTiles(grid, 0, 0, gridSize, gridSize)) {
    const buildingType = building.type;
    // helipad 会把固定格原点偏移到屋顶中心。独立建筑已经是中心坐标。
    if (buildingType === 'hospital') {
      heliports.push({ x, y, type: 'hospital', size: building.freeLot ? 1 : 2 });
    } else if (buildingType === 'airport') {
      heliports.push({ x, y, type: 'airport', size: parcels.airport });
    } else if (buildingType === 'police_station') {
      heliports.push({ x, y, type: 'police', size: 1 });
    } else if (buildingType === 'mall') {
      // Only malls using the basic commercial sprite (not dense variants) can have heliports
      // Dense variants are selected when seed < 50, so we want seed >= 50 (non-dense)
      const seed = (Math.round(x) * 31 + Math.round(y) * 17) % 100;
      if (seed >= 50) {
        heliports.push({ x, y, type: 'mall', size: building.freeLot ? 1 : 3 });
      }
    }
  }
  return heliports;
}

/**
 * Find all marinas and piers in the city (boat spawn/destination points)
 */
export function findMarinasAndPiers(
  grid: Tile[][],
  gridSize: number
): DockInfo[] {
  if (!grid || gridSize <= 0) return [];

  const docks: DockInfo[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const buildingType = grid[y][x].building.type;
      if (buildingType === 'marina_docks_small') {
        docks.push({ x, y, type: 'marina' });
      } else if (buildingType === 'pier_large') {
        docks.push({ x, y, type: 'pier' });
      }
    }
  }
  return docks;
}

/**
 * Find marinas that are connected to ocean water (for barge docking)
 * A marina is ocean-connected if it's adjacent to water that touches the map edge
 * Note: Marina is a 2x2 building, so we check all tiles around the entire footprint
 */
export function findOceanConnectedMarinas(
  grid: Tile[][],
  gridSize: number
): DockInfo[] {
  if (!grid || gridSize <= 0) return [];

  // First, find all water tiles that are connected to the edge (ocean water)
  const oceanWaterTiles = new Set<string>();
  const visited = new Set<string>();
  const queue: { x: number; y: number }[] = [];

  // Start BFS from all edge water tiles
  for (let i = 0; i < gridSize; i++) {
    // Check all four edges
    const edgeTiles = [
      { x: 0, y: i },           // West edge
      { x: gridSize - 1, y: i }, // East edge
      { x: i, y: 0 },           // North edge
      { x: i, y: gridSize - 1 }, // South edge
    ];
    
    for (const tile of edgeTiles) {
      if (grid[tile.y][tile.x].building.type === 'water') {
        const key = `${tile.x},${tile.y}`;
        if (!visited.has(key)) {
          queue.push(tile);
          visited.add(key);
        }
      }
    }
  }

  // BFS to find all water connected to edges
  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  while (queue.length > 0) {
    const { x, y } = queue.shift()!;
    oceanWaterTiles.add(`${x},${y}`);

    for (const [dx, dy] of directions) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      
      if (nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize && !visited.has(key)) {
        if (grid[ny][nx].building.type === 'water') {
          visited.add(key);
          queue.push({ x: nx, y: ny });
        }
      }
    }
  }

  // Now find marinas adjacent to ocean water
  // Marina is 2x2, so we need to check around the entire footprint
  const oceanMarinas: DockInfo[] = [];

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const buildingType = grid[y][x].building.type;
      const isMarina = buildingType === 'marina_docks_small';
      const isPort = buildingType === 'container_port';
      if (isMarina || isPort) {
        let foundOceanWater = false;
        const perimeterPositions=shoreCells(x,y,isPort?parcels.container_port:2);
        for (const pos of perimeterPositions) {
          if (oceanWaterTiles.has(`${pos.nx},${pos.ny}`)) {
            foundOceanWater = true;
            break;
          }
        }
        
        if (foundOceanWater) {
          oceanMarinas.push({ x, y, type: isPort ? 'port' : 'marina' });
        }
      }
    }
  }

  return oceanMarinas;
}

export interface OceanSpawnPoint {
  x: number;
  y: number;
  screenX: number;
  screenY: number;
  edge: 'north' | 'south' | 'east' | 'west';
}

/**
 * Find spawn points for barges along ocean edges
 * Returns water tiles at map edges that are part of connected ocean bodies
 */
export function findOceanSpawnPoints(
  grid: Tile[][],
  gridSize: number
): OceanSpawnPoint[] {
  if (!grid || gridSize <= 0) return [];

  const spawnPoints: OceanSpawnPoint[] = [];

  // Check each edge for water tiles
  for (let i = 0; i < gridSize; i++) {
    // West edge (x=0)
    if (grid[i][0].building.type === 'water') {
      const { screenX, screenY } = gridToScreen(0, i, 0, 0);
      spawnPoints.push({
        x: 0,
        y: i,
        screenX: screenX + TILE_WIDTH / 2,
        screenY: screenY + TILE_HEIGHT / 2,
        edge: 'west'
      });
    }
    
    // East edge (x=gridSize-1)
    if (grid[i][gridSize - 1].building.type === 'water') {
      const { screenX, screenY } = gridToScreen(gridSize - 1, i, 0, 0);
      spawnPoints.push({
        x: gridSize - 1,
        y: i,
        screenX: screenX + TILE_WIDTH / 2,
        screenY: screenY + TILE_HEIGHT / 2,
        edge: 'east'
      });
    }
    
    // North edge (y=0)
    if (grid[0][i].building.type === 'water') {
      const { screenX, screenY } = gridToScreen(i, 0, 0, 0);
      spawnPoints.push({
        x: i,
        y: 0,
        screenX: screenX + TILE_WIDTH / 2,
        screenY: screenY + TILE_HEIGHT / 2,
        edge: 'north'
      });
    }
    
    // South edge (y=gridSize-1)
    if (grid[gridSize - 1][i].building.type === 'water') {
      const { screenX, screenY } = gridToScreen(i, gridSize - 1, 0, 0);
      spawnPoints.push({
        x: i,
        y: gridSize - 1,
        screenX: screenX + TILE_WIDTH / 2,
        screenY: screenY + TILE_HEIGHT / 2,
        edge: 'south'
      });
    }
  }

  return spawnPoints;
}

/**
 * Find water tile adjacent to a marina/pier for boat positioning
 */
export function findAdjacentWaterTile(
  grid: Tile[][],
  gridSize: number,
  dockX: number,
  dockY: number
): { x: number; y: number } | null {
  if (!grid || gridSize <= 0) return null;

  // Check adjacent tiles for water (8 directions)
  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dx, dy] of directions) {
    const nx = dockX + dx;
    const ny = dockY + dy;
    if (nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize) {
      if (grid[ny][nx].building.type === 'water') {
        return { x: nx, y: ny };
      }
    }
  }
  return null;
}

/**
 * Find water tile adjacent to a 2x2 marina for barge docking
 * Checks all tiles around the 2x2 footprint, not just the origin
 */
export function findAdjacentWaterTileForMarina(
  grid: Tile[][],
  gridSize: number,
  marinaX: number,
  marinaY: number
): { x: number; y: number } | null {
  if (!grid || gridSize <= 0) return null;

  const side=grid[marinaY]?.[marinaX]?.building.type==='container_port'?parcels.container_port:2;
  const perimeterPositions = [
    ...shoreCells(marinaX,marinaY,side)
  ];

  for (const pos of perimeterPositions) {
    if (pos.nx >= 0 && pos.nx < gridSize && pos.ny >= 0 && pos.ny < gridSize) {
      if (grid[pos.ny][pos.nx].building.type === 'water') {
        return { x: pos.nx, y: pos.ny };
      }
    }
  }

  return null;
}

/**
 * Check if a screen position is over water
 */
export function isOverWater(
  grid: Tile[][],
  gridSize: number,
  screenX: number,
  screenY: number
): boolean {
  if (!grid || gridSize <= 0) return false;

  // Docks, spawn points and waypoints are projected at tile centres.
  const { gridX: tileX, gridY: tileY } = screenToGrid(screenX, screenY, 0, 0);

  if (tileX < 0 || tileX >= gridSize || tileY < 0 || tileY >= gridSize) {
    return false;
  }

  return grid[tileY][tileX].building.type === 'water';
}

/**
 * Find all connected water tiles from a starting water tile using BFS
 */
export function findConnectedWaterTiles(
  grid: Tile[][],
  gridSize: number,
  startTileX: number,
  startTileY: number,
  maxTiles: number = 200
): { x: number; y: number }[] {
  if (!grid || gridSize <= 0) return [];

  const visited = new Set<string>();
  const waterTiles: { x: number; y: number }[] = [];
  const queue: { x: number; y: number }[] = [{ x: startTileX, y: startTileY }];

  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]]; // 4-directional for cleaner water bodies

  while (queue.length > 0 && waterTiles.length < maxTiles) {
    const { x, y } = queue.shift()!;
    const key = `${x},${y}`;

    if (visited.has(key)) continue;
    visited.add(key);

    if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) continue;
    if (grid[y][x].building.type !== 'water') continue;

    waterTiles.push({ x, y });

    for (const [dx, dy] of directions) {
      const nx = x + dx;
      const ny = y + dy;
      if (!visited.has(`${nx},${ny}`)) {
        queue.push({ x: nx, y: ny });
      }
    }
  }

  return waterTiles;
}

/**
 * Generate random tour waypoints within a body of water
 */
export function generateTourWaypoints(
  grid: Tile[][],
  gridSize: number,
  startTileX: number,
  startTileY: number
): TourWaypoint[] {
  // Find all water tiles connected to the starting point
  const waterTiles = findConnectedWaterTiles(grid, gridSize, startTileX, startTileY);

  if (waterTiles.length < 3) return []; // Too small for a tour

  // Determine number of waypoints based on body of water size (2-6 waypoints)
  const numWaypoints = Math.min(6, Math.max(2, Math.floor(waterTiles.length / 10)));

  // Spread waypoints across the water body
  const waypoints: TourWaypoint[] = [];
  const usedIndices = new Set<number>();

  // Sort water tiles by distance from center to get outer tiles first
  const centerX = waterTiles.reduce((sum, t) => sum + t.x, 0) / waterTiles.length;
  const centerY = waterTiles.reduce((sum, t) => sum + t.y, 0) / waterTiles.length;

  const tilesWithDist = waterTiles.map((tile, idx) => ({
    ...tile,
    idx,
    distFromCenter: Math.hypot(tile.x - centerX, tile.y - centerY)
  }));

  // Sort by distance from center (outer tiles first), but add randomness
  tilesWithDist.sort((a, b) => (b.distFromCenter - a.distFromCenter) + (Math.random() - 0.5) * 3);

  for (let i = 0; i < numWaypoints && i < tilesWithDist.length; i++) {
    const tile = tilesWithDist[i];

    // Check that this waypoint is reasonably far from previous ones
    let tooClose = false;
    for (const wp of waypoints) {
      const dist = Math.hypot(tile.x - wp.tileX, tile.y - wp.tileY);
      if (dist < 3) {
        tooClose = true;
        break;
      }
    }

    if (!tooClose) {
      const { screenX, screenY } = gridToScreen(tile.x, tile.y, 0, 0);
      waypoints.push({
        screenX: screenX + TILE_WIDTH / 2,
        screenY: screenY + TILE_HEIGHT / 2,
        tileX: tile.x,
        tileY: tile.y
      });
      usedIndices.add(tile.idx);
    }
  }

  // If we didn't get enough waypoints, add some random ones
  while (waypoints.length < numWaypoints && waypoints.length < waterTiles.length) {
    const randomIdx = Math.floor(Math.random() * waterTiles.length);
    if (!usedIndices.has(randomIdx)) {
      const tile = waterTiles[randomIdx];
      const { screenX, screenY } = gridToScreen(tile.x, tile.y, 0, 0);
      waypoints.push({
        screenX: screenX + TILE_WIDTH / 2,
        screenY: screenY + TILE_HEIGHT / 2,
        tileX: tile.x,
        tileY: tile.y
      });
      usedIndices.add(randomIdx);
    }
  }

  return waypoints;
}

/**
 * Bay information for seaplane operations
 */
export interface BayInfo {
  centerX: number; // Tile X of approximate center
  centerY: number; // Tile Y of approximate center
  screenX: number; // Screen X coordinate of center
  screenY: number; // Screen Y coordinate of center
  size: number; // Number of water tiles in the bay
  waterTiles: { x: number; y: number }[]; // All water tiles in this bay
}

/**
 * Find all water bodies (both inland lakes and ocean-connected bays) suitable for seaplane operations
 * Includes both inland water bodies and large ocean-connected areas
 */
export function findBays(
  grid: Tile[][],
  gridSize: number,
  minSize: number = 15
): BayInfo[] {
  if (!grid || gridSize <= 0) return [];

  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const visitedAll = new Set<string>();
  const bays: BayInfo[] = [];

  // Find ALL connected water bodies (both inland and ocean-connected)
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const key = `${x},${y}`;
      
      // Skip if already visited or not water
      if (visitedAll.has(key) || grid[y][x].building.type !== 'water') {
        continue;
      }

      // BFS to find this water body
      const bayTiles: { x: number; y: number }[] = [];
      const bayQueue: { x: number; y: number }[] = [{ x, y }];
      visitedAll.add(key);

      while (bayQueue.length > 0) {
        const tile = bayQueue.shift()!;
        bayTiles.push(tile);

        for (const [dx, dy] of directions) {
          const nx = tile.x + dx;
          const ny = tile.y + dy;
          const nkey = `${nx},${ny}`;
          
          if (nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize && !visitedAll.has(nkey)) {
            if (grid[ny][nx].building.type === 'water') {
              visitedAll.add(nkey);
              bayQueue.push({ x: nx, y: ny });
            }
          }
        }
      }

      // Only add if bay is large enough
      if (bayTiles.length >= minSize) {
        // Calculate geometric center of bay
        const geometricCenterX = bayTiles.reduce((sum, t) => sum + t.x, 0) / bayTiles.length;
        const geometricCenterY = bayTiles.reduce((sum, t) => sum + t.y, 0) / bayTiles.length;
        
        // Find the actual water tile closest to the geometric center
        // This ensures the center is always a valid water tile (not land in the middle of a bay)
        let closestTile = bayTiles[0];
        let closestDist = Infinity;
        for (const tile of bayTiles) {
          const dist = Math.hypot(tile.x - geometricCenterX, tile.y - geometricCenterY);
          if (dist < closestDist) {
            closestDist = dist;
            closestTile = tile;
          }
        }
        
        // Convert to screen coordinates using the actual water tile
        const { screenX, screenY } = gridToScreen(closestTile.x, closestTile.y, 0, 0);
        
        bays.push({
          centerX: closestTile.x,
          centerY: closestTile.y,
          screenX: screenX + TILE_WIDTH / 2,
          screenY: screenY + TILE_HEIGHT / 2,
          size: bayTiles.length,
          waterTiles: bayTiles,
        });
      }
    }
  }

  return bays;
}

type WaterWorld = Pick<WorldRenderState, 'grid' | 'gridSize'>;

function collectWaterFeatures(world: WaterWorld) {
  const { grid, gridSize } = world;
  const docks = findMarinasAndPiers(grid, gridSize);
  const spawnPoints = findOceanSpawnPoints(grid, gridSize);
  const oceanMarinas = spawnPoints.length ? findOceanConnectedMarinas(grid, gridSize) : [];
  let bays: BayInfo[] | undefined;
  return {
    docks, spawnPoints, oceanMarinas,
    get bays() {
      return bays ??= findBays(world.grid, gridSize, SEAPLANE_MIN_BAY_SIZE);
    },
  };
}

// The three animation systems share one world. Keep the last shape only,
// so switching cities or unmounting a canvas cannot retain a history of maps.
const waterCache = new WeakMap<WaterWorld, {
  grid: Tile[][];
  shape: Uint8Array;
  features: ReturnType<typeof collectWaterFeatures>;
}>();

export function getWaterFeatures(world: WaterWorld) {
  const { grid, gridSize } = world;
  const cached = waterCache.get(world);
  const size = gridSize * gridSize;
  if (cached?.grid === grid && cached.shape.length === size) return cached.features;

  // Simulation publishes a new grid even when only population or traffic
  // changed. Compare exactly the tile kinds that determine water routes.
  const shape = cached?.shape.length === size ? cached.shape : new Uint8Array(size);
  let changed = shape !== cached?.shape;
  for (let y = 0; y < gridSize; y++) {
    const row = grid[y];
    for (let x = 0; x < gridSize; x++) {
      const type = row[x].building.type;
      const kind = type === 'water' ? 1
        : type === 'marina_docks_small' ? 2
        : type === 'pier_large' ? 3
        : type === 'container_port' ? 4 : 0;
      const index = y * gridSize + x;
      if (shape[index] !== kind) {
        shape[index] = kind;
        changed = true;
      }
    }
  }
  const features = cached && !changed ? cached.features : collectWaterFeatures(world);
  waterCache.set(world, { grid, shape, features });
  return features;
}

/**
 * Get a random water tile from a bay for seaplane positioning
 */
export function getRandomBayTile(bay: BayInfo): { x: number; y: number; screenX: number; screenY: number } {
  const tile = bay.waterTiles[Math.floor(Math.random() * bay.waterTiles.length)];
  const { screenX, screenY } = gridToScreen(tile.x, tile.y, 0, 0);
  return {
    x: tile.x,
    y: tile.y,
    screenX: screenX + TILE_WIDTH / 2,
    screenY: screenY + TILE_HEIGHT / 2,
  };
}

/**
 * Calculate total population from the grid (with caching support)
 */
export function calculateTotalPopulation(
  grid: Tile[][],
  gridSize: number
): number {
  if (!grid || gridSize <= 0) return 0;

  let total = 0;
  for (const tile of buildingTiles(grid, 0, 0, gridSize, gridSize)) total += tile.building.population || 0;
  return total;
}

/**
 * Count road tiles in the grid (with caching support)
 */
export function countRoadTiles(
  grid: Tile[][],
  gridSize: number
): number {
  if (!grid || gridSize <= 0) return 0;

  let count = 0;
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const type = grid[y][x].building.type;
      if (isRoadType(type) || type === 'bridge') {
        count++;
      }
    }
  }
  return count;
}

function shoreCells(x:number,y:number,n:number) {
  const edge=[];
  for(let i=0;i<n;i++) {
    const j=i%2?n-1-Math.floor(i/2):Math.floor(i/2);
    edge.push({nx:x-1,ny:y+j},{nx:x+n,ny:y+j},{nx:x+j,ny:y-1},{nx:x+j,ny:y+n});
  }
  if(n>2) edge.reverse();
  for(const a of [-1,n]) for(const b of [-1,n]) edge.push({nx:x+a,ny:y+b});
  return edge;
}
