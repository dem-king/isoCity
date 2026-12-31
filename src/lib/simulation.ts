// Simulation engine for IsoCity

import {
  GameState,
  Tile,
  Building,
  BuildingType,
  ZoneType,
  Stats,
  Budget,
  ServiceCoverage,
  AdvisorMessage,
  HistoryPoint,
  Notification,
  AdjacentCity,
  WaterBody,
  BridgeType,
  BridgeOrientation,
  BUILDING_STATS,
  RESIDENTIAL_BUILDINGS,
  COMMERCIAL_BUILDINGS,
  INDUSTRIAL_BUILDINGS,
  TOOL_INFO,
} from '@/types/game';
import { generateCityName, generateWaterName } from './names';
import { INFINITE_MONEY, canAffordMoney, receiveMoney, spendMoney } from './money';
import { isMobile } from 'react-device-detect';
import { isCarRoadType, isRoadType, isRoadBridgeTrack, isSlowRoadType, ROAD_BUILDING_TYPES } from './roadTypes';
import {
  START_YEAR,
  TICK_MINUTES,
  TICKS_PER_DAY,
  GAME_VERSION,
  resolveRealismConfig,
  type RealismConfig,
} from '@/games/isocity/config/realism';
import { computeClock, isWeekendOrHoliday } from '@/games/isocity/realism/clock';
import { runTrafficLayer } from '@/games/isocity/realism/traffic';
import { runParkingLayer } from '@/games/isocity/realism/parking';
import {
  applyUtilityRationing,
  computeFireExtinguishChance,
  computeServiceNodes,
  rebuildServiceCoverage,
  runEnvironmentLayer,
  windVector,
} from '@/games/isocity/realism/services';
import { computeSatisfaction, computeUrbanLayer } from '@/games/isocity/realism/urban';
import {
  FIRE_GROWTH_PER_TICK,
  fireCombatEffectiveness,
  fireToughness,
  getFireSuppressionAt,
  randomFireIgniteChance,
} from '@/games/isocity/realism/fireCombat';
import {
  CRIME_PRESSURE_HAPPINESS_FACTOR,
  CRIME_PRESSURE_SAFETY_FACTOR,
  applyCrimeOutcomes,
  dailyCrimePressureDecay,
  drainCrimeOutcomes,
} from '@/games/isocity/realism/crimeWatch';
import {
  ACCIDENT_PRESSURE_HAPPINESS_FACTOR,
  applyAccidentOutcomes,
  dailyAccidentPressureDecay,
  drainAccidentOutcomes,
} from '@/games/isocity/realism/accidents';
import {
  createDefaultMetrics,
  createDefaultTelemetry,
  createInitialRealismFields,
} from '@/games/isocity/realism/state';
import type { DevApplication, TileCoord, Weather, YearbookEntry } from '@/games/isocity/types/realism';

export { START_YEAR };
import {
  DECOR_BY_TYPE,
  DECOR_BUILDING_TYPES,
  DECOR_DEFINITION_LIST,
  DECOR_GREEN_TYPES,
  DECOR_JOB_TYPES,
  DECOR_LAND_VALUE_TYPES,
  isDecorBuildingType,
} from '@/games/isocity/types/decorations';
import { getLandmarkToolsByCategory, LANDMARK_BUILDING_SIZES, LANDMARK_AURA_TABLE } from '@/games/isocity/types/landmarks';
import { getParkingSpec, isParkingBuildingType } from '@/games/isocity/types/parking';
import { CITY_BUILDINGS } from '@/games/isocity/types/cityBuildings';
import { isOrientedDecorType, isPedestrianGateType, isVehicleGateType, type DecorOrientation } from '@/games/isocity/types/orientation';

// Default grid size for new games
export const DEFAULT_GRID_SIZE = isMobile ? 50 : 70;

// Check if a factory_small at this position would render as a farm
// This matches the deterministic logic in Game.tsx for farm variant selection
function isFarmBuilding(x: number, y: number, buildingType: string): boolean {
  if (buildingType !== 'factory_small') return false;
  // Same seed calculation as in Game.tsx rendering
  const seed = (x * 31 + y * 17) % 100;
  // ~50% chance to be a farm variant (when seed < 50)
  return seed < 50;
}

// Check if a building is a "starter" type that can operate without utilities
// This includes all factory_small (farms AND small factories), small houses, and small shops
// All starter buildings represent small-scale, self-sufficient operations that don't need
// municipal power/water infrastructure to begin operating
function isStarterBuilding(x: number, y: number, buildingType: string): boolean {
  if (buildingType === 'house_small' || buildingType === 'shop_small') return true;
  // ALL factory_small are starters - they can spawn without utilities
  // Some will render as farms (~50%), others as small factories
  // Both represent small-scale operations that can function off-grid
  if (buildingType === 'factory_small') return true;
  return false;
}

const GREEN_CITY_BUILDINGS = new Set<BuildingType>(
  CITY_BUILDINGS.filter(building => building.pollution < 0).map(building => building.type)
);

const GREEN_POLLUTION_REDUCERS = new Set<BuildingType>([
  ...GREEN_CITY_BUILDINGS,
  'tree',
  'park',
  'park_large',
  'tennis',
  'basketball_courts',
  'playground_small',
  'playground_large',
  'baseball_field_small',
  'soccer_field_small',
  'football_field',
  'swimming_pool',
  'skate_park',
  'mini_golf_course',
  'bleachers_field',
  'amphitheater',
  'greenhouse_garden',
  'community_garden',
  'pond_park',
  'park_gate',
  'campground',
  'mountain_trailhead',
  // 绿化/水景类装饰元素
  ...DECOR_BUILDING_TYPES.filter((type) => DECOR_GREEN_TYPES.has(type)),
]);

// Municipal eco / sanitation buildings that actively clean pollution in a radius around them
export const MUNICIPAL_CLEANUP_CONFIG: Partial<Record<BuildingType, { radius: number; strength: number }>> = {
  sewage_treatment: { radius: 9, strength: 16 },
  recycling_center: { radius: 8, strength: 10 },
  water_recycling: { radius: 6, strength: 5 },
  green_energy_plant: { radius: 5, strength: 4 },
};

// Civic / utility buildings that push nearby land value up or down over time
const LAND_VALUE_AURA: Partial<Record<BuildingType, { radius: number; bonus: number }>> = {
  park: { radius: 3, bonus: 8 },
  park_large: { radius: 5, bonus: 14 },
  recycling_center: { radius: 7, bonus: 8 },
  sewage_treatment: { radius: 7, bonus: 7 },
  water_recycling: { radius: 6, bonus: 6 },
  green_energy_plant: { radius: 7, bonus: 10 },
  power_plant: { radius: 6, bonus: -10 },
  nuclear_plant: { radius: 7, bonus: -5 },
  // 摩天楼/地标目录声明的地价光环（科技馆/大剧院/体育场等）
  ...LANDMARK_AURA_TABLE,
};

function isBuildingOperational(building: Building): boolean {
  return !building.abandoned &&
    (building.constructionProgress === undefined || building.constructionProgress >= 100);
}

function getPollutionCleanupProfile(buildingType: BuildingType): { radius: number; strength: number } | null {
  const municipal = MUNICIPAL_CLEANUP_CONFIG[buildingType];
  if (municipal) return municipal;

  if (!GREEN_POLLUTION_REDUCERS.has(buildingType)) return null;

  const pollution = BUILDING_STATS[buildingType]?.pollution ?? 0;
  if (pollution >= 0) return null;

  if (buildingType === 'tree') {
    return { radius: 2, strength: 2 };
  }

  const footprint = getBuildingSize(buildingType);
  const largestDimension = Math.max(footprint.width, footprint.height);
  const radius = Math.max(2, largestDimension);
  const strength = Math.max(2, Math.min(8, Math.round(Math.abs(pollution) * 0.35)));

  return { radius, strength };
}

// Perlin-like noise for terrain generation (exported for reuse in other games)
function noise2D(x: number, y: number, seed: number = 42): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, seed: number): number {
  const corners = (noise2D(x - 1, y - 1, seed) + noise2D(x + 1, y - 1, seed) +
    noise2D(x - 1, y + 1, seed) + noise2D(x + 1, y + 1, seed)) / 16;
  const sides = (noise2D(x - 1, y, seed) + noise2D(x + 1, y, seed) +
    noise2D(x, y - 1, seed) + noise2D(x, y + 1, seed)) / 8;
  const center = noise2D(x, y, seed) / 4;
  return corners + sides + center;
}

function interpolatedNoise(x: number, y: number, seed: number): number {
  const intX = Math.floor(x);
  const fracX = x - intX;
  const intY = Math.floor(y);
  const fracY = y - intY;

  const v1 = smoothNoise(intX, intY, seed);
  const v2 = smoothNoise(intX + 1, intY, seed);
  const v3 = smoothNoise(intX, intY + 1, seed);
  const v4 = smoothNoise(intX + 1, intY + 1, seed);

  const i1 = v1 * (1 - fracX) + v2 * fracX;
  const i2 = v3 * (1 - fracX) + v4 * fracX;

  return i1 * (1 - fracY) + i2 * fracY;
}

export function perlinNoise(x: number, y: number, seed: number, octaves: number = 4): number {
  let total = 0;
  let frequency = 0.05;
  let amplitude = 1;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    total += interpolatedNoise(x * frequency, y * frequency, seed + i * 100) * amplitude;
    maxValue += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }

  return total / maxValue;
}

// Generate 2-3 large, round lakes and return water bodies
function generateLakes(grid: Tile[][], size: number, seed: number): WaterBody[] {
  // Use noise to find potential lake centers - look for low points
  const lakeNoise = (x: number, y: number) => perlinNoise(x, y, seed + 1000, 3);
  
  // Find lake seed points (local minimums in noise)
  const lakeCenters: { x: number; y: number; noise: number }[] = [];
  const minDistFromEdge = Math.max(8, Math.floor(size * 0.15)); // Keep lakes away from ocean edges
  const minDistBetweenLakes = Math.max(size * 0.2, 10); // Adaptive but ensure minimum separation
  
  // Collect all potential lake centers with adaptive threshold
  // Start with a lenient threshold and tighten if we find too many
  let threshold = 0.5;
  let attempts = 0;
  const maxAttempts = 3;
  
  while (lakeCenters.length < 2 && attempts < maxAttempts) {
    lakeCenters.length = 0; // Reset for this attempt
    
    for (let y = minDistFromEdge; y < size - minDistFromEdge; y++) {
      for (let x = minDistFromEdge; x < size - minDistFromEdge; x++) {
        const noiseVal = lakeNoise(x, y);
        
        // Check if this is a good lake center (low noise value)
        if (noiseVal < threshold) {
          // Check distance from other lake centers
          let tooClose = false;
          for (const center of lakeCenters) {
            const dist = Math.sqrt((x - center.x) ** 2 + (y - center.y) ** 2);
            if (dist < minDistBetweenLakes) {
              tooClose = true;
              break;
            }
          }
          
          if (!tooClose) {
            lakeCenters.push({ x, y, noise: noiseVal });
          }
        }
      }
    }
    
    // If we found enough centers, break
    if (lakeCenters.length >= 2) break;
    
    // Otherwise, relax the threshold for next attempt
    threshold += 0.1;
    attempts++;
  }
  
  // If still no centers found, force create at least 2 lakes at strategic positions
  if (lakeCenters.length === 0) {
    // Place lakes at strategic positions, ensuring they're far enough from edges
    const safeZone = minDistFromEdge + 5; // Extra buffer for lake growth
    const quarterSize = Math.max(safeZone, Math.floor(size / 4));
    const threeQuarterSize = Math.min(size - safeZone, Math.floor(size * 3 / 4));
    lakeCenters.push(
      { x: quarterSize, y: quarterSize, noise: 0 },
      { x: threeQuarterSize, y: threeQuarterSize, noise: 0 }
    );
  } else if (lakeCenters.length === 1) {
    // If only one center found, add another at a safe distance
    const existing = lakeCenters[0];
    const safeZone = minDistFromEdge + 5;
    const quarterSize = Math.max(safeZone, Math.floor(size / 4));
    const threeQuarterSize = Math.min(size - safeZone, Math.floor(size * 3 / 4));
    let newX = existing.x > size / 2 ? quarterSize : threeQuarterSize;
    let newY = existing.y > size / 2 ? quarterSize : threeQuarterSize;
    lakeCenters.push({ x: newX, y: newY, noise: 0 });
  }
  
  // Sort by noise value (lowest first) and pick 2-3 best candidates
  lakeCenters.sort((a, b) => a.noise - b.noise);
  const numLakes = 2 + Math.floor(Math.random() * 2); // 2 or 3 lakes
  const selectedCenters = lakeCenters.slice(0, Math.min(numLakes, lakeCenters.length));
  
  const waterBodies: WaterBody[] = [];
  const usedLakeNames = new Set<string>();
  
  // Grow lakes from each center using radial expansion for rounder shapes
  for (const center of selectedCenters) {
    // Target size: 40-80 tiles for bigger lakes
    const targetSize = 40 + Math.floor(Math.random() * 41);
    const lakeTiles: { x: number; y: number }[] = [{ x: center.x, y: center.y }];
    const candidates: { x: number; y: number; dist: number; noise: number }[] = [];
    
    // Add initial neighbors as candidates
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dx, dy] of directions) {
      const nx = center.x + dx;
      const ny = center.y + dy;
      if (nx >= minDistFromEdge && nx < size - minDistFromEdge && 
          ny >= minDistFromEdge && ny < size - minDistFromEdge) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        const noise = lakeNoise(nx, ny);
        candidates.push({ x: nx, y: ny, dist, noise });
      }
    }
    
    // Grow lake by adding adjacent tiles, prioritizing:
    // 1. Closer to center (for rounder shape)
    // 2. Lower noise values (for organic shape)
    while (lakeTiles.length < targetSize && candidates.length > 0) {
      // Sort by distance from center first, then noise
      candidates.sort((a, b) => {
        if (Math.abs(a.dist - b.dist) < 0.5) {
          return a.noise - b.noise; // If similar distance, prefer lower noise
        }
        return a.dist - b.dist; // Prefer closer tiles for rounder shape
      });
      
      // Pick from top candidates (closest/lowest noise)
      const pickIndex = Math.floor(Math.random() * Math.min(5, candidates.length));
      const picked = candidates.splice(pickIndex, 1)[0];
      
      // Check if already in lake
      if (lakeTiles.some(t => t.x === picked.x && t.y === picked.y)) continue;
      
      // Check if tile is valid (not already water from another lake)
      if (grid[picked.y][picked.x].building.type === 'water') continue;
      
      lakeTiles.push({ x: picked.x, y: picked.y });
      
      // Add new neighbors as candidates
      for (const [dx, dy] of directions) {
        const nx = picked.x + dx;
        const ny = picked.y + dy;
        if (nx >= minDistFromEdge && nx < size - minDistFromEdge && 
            ny >= minDistFromEdge && ny < size - minDistFromEdge &&
            !lakeTiles.some(t => t.x === nx && t.y === ny) &&
            !candidates.some(c => c.x === nx && c.y === ny)) {
          const dist = Math.sqrt((nx - center.x) ** 2 + (ny - center.y) ** 2);
          const noise = lakeNoise(nx, ny);
          candidates.push({ x: nx, y: ny, dist, noise });
        }
      }
    }
    
    // Apply lake tiles to grid
    for (const tile of lakeTiles) {
      grid[tile.y][tile.x].building = createBuilding('water');
      grid[tile.y][tile.x].landValue = 60; // Water increases nearby land value
    }
    
    // Calculate center for labeling
    const avgX = lakeTiles.reduce((sum, t) => sum + t.x, 0) / lakeTiles.length;
    const avgY = lakeTiles.reduce((sum, t) => sum + t.y, 0) / lakeTiles.length;
    
    // Assign a random name to this lake
    let lakeName = generateWaterName('lake');
    while (usedLakeNames.has(lakeName)) {
      lakeName = generateWaterName('lake');
    }
    usedLakeNames.add(lakeName);
    
    // Add to water bodies list
    waterBodies.push({
      id: `lake-${waterBodies.length}`,
      name: lakeName,
      type: 'lake',
      tiles: lakeTiles,
      centerX: Math.round(avgX),
      centerY: Math.round(avgY),
    });
  }
  
  return waterBodies;
}

// Generate ocean connections on map edges (sometimes) with organic coastlines
function generateOceans(grid: Tile[][], size: number, seed: number): WaterBody[] {
  const waterBodies: WaterBody[] = [];
  const oceanChance = 0.4; // 40% chance per edge
  
  // Use noise for coastline variation
  const coastNoise = (x: number, y: number) => perlinNoise(x, y, seed + 2000, 3);
  
  // Check each edge independently
  const edges: Array<{ side: 'north' | 'east' | 'south' | 'west'; tiles: { x: number; y: number }[] }> = [];
  
  // Ocean parameters
  const baseDepth = Math.max(4, Math.floor(size * 0.12));
  const depthVariation = Math.max(4, Math.floor(size * 0.08));
  const maxDepth = Math.floor(size * 0.18);
  
  // Helper to generate organic ocean section along an edge
  const generateOceanEdge = (
    isHorizontal: boolean,
    edgePosition: number, // 0 for north/west, size-1 for south/east
    inwardDirection: 1 | -1 // 1 = increasing coord, -1 = decreasing coord
  ): { x: number; y: number }[] => {
    const tiles: { x: number; y: number }[] = [];
    
    // Randomize the span of the ocean (40-80% of edge, not full length)
    const spanStart = Math.floor(size * (0.05 + Math.random() * 0.25));
    const spanEnd = Math.floor(size * (0.7 + Math.random() * 0.25));
    
    for (let i = spanStart; i < spanEnd; i++) {
      // Use noise to determine depth at this position, with fade at edges
      const edgeFade = Math.min(
        (i - spanStart) / 5,
        (spanEnd - i) / 5,
        1
      );
      
      // Layer two noise frequencies for more interesting coastline
      // Higher frequency noise for fine detail, lower for broad shape
      const coarseNoise = coastNoise(
        isHorizontal ? i * 0.08 : edgePosition * 0.08,
        isHorizontal ? edgePosition * 0.08 : i * 0.08
      );
      const fineNoise = coastNoise(
        isHorizontal ? i * 0.25 : edgePosition * 0.25 + 500,
        isHorizontal ? edgePosition * 0.25 + 500 : i * 0.25
      );
      const noiseVal = coarseNoise * 0.6 + fineNoise * 0.4;
      
      // Depth varies based on noise and fades at the ends
      const rawDepth = baseDepth + (noiseVal - 0.5) * depthVariation * 2.5;
      const localDepth = Math.max(1, Math.min(Math.floor(rawDepth * edgeFade), maxDepth));
      
      // Place water tiles from edge inward
      for (let d = 0; d < localDepth; d++) {
        const x = isHorizontal ? i : (inwardDirection === 1 ? d : size - 1 - d);
        const y = isHorizontal ? (inwardDirection === 1 ? d : size - 1 - d) : i;
        
        if (x >= 0 && x < size && y >= 0 && y < size && grid[y][x].building.type !== 'water') {
          grid[y][x].building = createBuilding('water');
          grid[y][x].landValue = 60;
          tiles.push({ x, y });
        }
      }
    }
    
    return tiles;
  };
  
  // North edge (top, y=0, extends downward)
  if (Math.random() < oceanChance) {
    const tiles = generateOceanEdge(true, 0, 1);
    if (tiles.length > 0) {
      edges.push({ side: 'north', tiles });
    }
  }
  
  // South edge (bottom, y=size-1, extends upward)
  if (Math.random() < oceanChance) {
    const tiles = generateOceanEdge(true, size - 1, -1);
    if (tiles.length > 0) {
      edges.push({ side: 'south', tiles });
    }
  }
  
  // East edge (right, x=size-1, extends leftward)
  if (Math.random() < oceanChance) {
    const tiles = generateOceanEdge(false, size - 1, -1);
    if (tiles.length > 0) {
      edges.push({ side: 'east', tiles });
    }
  }
  
  // West edge (left, x=0, extends rightward)
  if (Math.random() < oceanChance) {
    const tiles = generateOceanEdge(false, 0, 1);
    if (tiles.length > 0) {
      edges.push({ side: 'west', tiles });
    }
  }
  
  // Create water body entries for oceans
  const usedOceanNames = new Set<string>();
  for (const edge of edges) {
    if (edge.tiles.length > 0) {
      const avgX = edge.tiles.reduce((sum, t) => sum + t.x, 0) / edge.tiles.length;
      const avgY = edge.tiles.reduce((sum, t) => sum + t.y, 0) / edge.tiles.length;
      
      let oceanName = generateWaterName('ocean');
      while (usedOceanNames.has(oceanName)) {
        oceanName = generateWaterName('ocean');
      }
      usedOceanNames.add(oceanName);
      
      waterBodies.push({
        id: `ocean-${edge.side}-${waterBodies.length}`,
        name: oceanName,
        type: 'ocean',
        tiles: edge.tiles,
        centerX: Math.round(avgX),
        centerY: Math.round(avgY),
      });
    }
  }
  
  return waterBodies;
}

// Generate adjacent cities - always create one for each direction (undiscovered until road reaches edge)
function generateAdjacentCities(): AdjacentCity[] {
  const cities: AdjacentCity[] = [];
  const directions: Array<'north' | 'south' | 'east' | 'west'> = ['north', 'south', 'east', 'west'];
  const usedNames = new Set<string>();
  
  for (const direction of directions) {
    let name: string;
    do {
      name = generateCityName();
    } while (usedNames.has(name));
    usedNames.add(name);
    
    cities.push({
      id: `city-${direction}`,
      name,
      direction,
      connected: false,
      discovered: false, // Cities are discovered when a road reaches their edge
    });
  }
  
  return cities;
}

// Check if there's a road tile at any edge of the map in a given direction
export function hasRoadAtEdge(grid: Tile[][], gridSize: number, direction: 'north' | 'south' | 'east' | 'west'): boolean {
  switch (direction) {
    case 'north':
      // Check top edge (y = 0)
      for (let x = 0; x < gridSize; x++) {
        const type = grid[0][x].building.type;
        if (isCarRoadType(type) || type === 'bridge') return true;
      }
      return false;
    case 'south':
      // Check bottom edge (y = gridSize - 1)
      for (let x = 0; x < gridSize; x++) {
        const type = grid[gridSize - 1][x].building.type;
        if (isCarRoadType(type) || type === 'bridge') return true;
      }
      return false;
    case 'east':
      // Check right edge (x = gridSize - 1)
      for (let y = 0; y < gridSize; y++) {
        const type = grid[y][gridSize - 1].building.type;
        if (isCarRoadType(type) || type === 'bridge') return true;
      }
      return false;
    case 'west':
      // Check left edge (x = 0)
      for (let y = 0; y < gridSize; y++) {
        const type = grid[y][0].building.type;
        if (isCarRoadType(type) || type === 'bridge') return true;
      }
      return false;
  }
}

// Check all edges and return cities that can be connected (have roads reaching them)
// Returns: { newlyDiscovered: cities just discovered, connectableExisting: already discovered but not connected }
export function checkForDiscoverableCities(
  grid: Tile[][],
  gridSize: number,
  adjacentCities: AdjacentCity[]
): AdjacentCity[] {
  const citiesToShow: AdjacentCity[] = [];
  
  for (const city of adjacentCities) {
    if (!city.connected && hasRoadAtEdge(grid, gridSize, city.direction)) {
      // Include both undiscovered cities (they'll be discovered) and discovered-but-unconnected cities
      if (!city.discovered) {
        // This is a new discovery
        citiesToShow.push(city);
      }
      // Note: We only return undiscovered cities here. For already-discovered cities,
      // the UI can show them in a different way (e.g., a persistent indicator)
    }
  }
  
  return citiesToShow;
}

// Check for cities that are discovered, have roads at their edge, but are not yet connected
// This can be used to remind players they can connect to a city
export function getConnectableCities(
  grid: Tile[][],
  gridSize: number,
  adjacentCities: AdjacentCity[]
): AdjacentCity[] {
  const connectable: AdjacentCity[] = [];
  
  for (const city of adjacentCities) {
    if (city.discovered && !city.connected && hasRoadAtEdge(grid, gridSize, city.direction)) {
      connectable.push(city);
    }
  }
  
  return connectable;
}

// Generate terrain - grass with scattered trees, lakes, and oceans
function generateTerrain(size: number): { grid: Tile[][]; waterBodies: WaterBody[] } {
  const grid: Tile[][] = [];
  const seed = Math.random() * 1000;

  // First pass: create base terrain with grass
  for (let y = 0; y < size; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < size; x++) {
      row.push(createTile(x, y, 'grass'));
    }
    grid.push(row);
  }
  
  // Second pass: add lakes (small contiguous water regions)
  const lakeBodies = generateLakes(grid, size, seed);
  
  // Third pass: add oceans on edges (sometimes)
  const oceanBodies = generateOceans(grid, size, seed);
  
  // Combine all water bodies
  const waterBodies = [...lakeBodies, ...oceanBodies];
  
  // Fourth pass: add scattered trees (avoiding water)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (grid[y][x].building.type === 'water') continue; // Don't place trees on water
      
      const treeNoise = perlinNoise(x * 2, y * 2, seed + 500, 2);
      const isTree = treeNoise > 0.72 && Math.random() > 0.65;
      
      // Also add some trees near water for visual appeal
      const nearWater = isNearWater(grid, x, y, size);
      const isTreeNearWater = nearWater && Math.random() > 0.7;

      if (isTree || isTreeNearWater) {
        grid[y][x].building = createBuilding('tree');
      }
    }
  }

  return { grid, waterBodies };
}

// Check if a tile is near water
function isNearWater(grid: Tile[][], x: number, y: number, size: number): boolean {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
        if (grid[ny][nx].building.type === 'water') {
          return true;
        }
      }
    }
  }
  return false;
}

// Building types that require water adjacency
// 含滨水设施装饰：栈桥/浮码头/泊位/灯塔/亲水石阶/救生塔/天鹅船
const WATERFRONT_BUILDINGS: BuildingType[] = [
  'marina_docks_small', 'pier_large', 'desalination_plant', 'container_port',
  'pier_wood', 'dock_floating', 'sailboat_mooring', 'speedboat_jetty',
  'lighthouse', 'water_steps', 'lifeguard_tower', 'swan_pedal_boat',
  ...getLandmarkToolsByCategory('waterfront'),
];

// Check if a building type requires water adjacency
export function requiresWaterAdjacency(buildingType: BuildingType): boolean {
  return WATERFRONT_BUILDINGS.includes(buildingType);
}

// Check if a building footprint is adjacent to water (for multi-tile buildings, any edge touching water counts)
// Returns whether water is found and if the sprite should be flipped to face it
// In isometric view, sprites can only be normal or horizontally mirrored
export function getWaterAdjacency(
  grid: Tile[][],
  x: number,
  y: number,
  width: number,
  height: number,
  gridSize: number
): { hasWater: boolean; shouldFlip: boolean } {
  // In isometric view (looking from SE toward NW):
  // - The default sprite faces toward the "front" (south-east in world coords)
  // - To face the opposite direction, we flip horizontally
  
  // Check all four edges and track which sides have water
  let waterOnSouthOrEast = false; // "Front" sides - no flip needed
  let waterOnNorthOrWest = false; // "Back" sides - flip needed
  
  // Check south edge (y + height) - front-right in isometric view
  for (let dx = 0; dx < width; dx++) {
    const checkX = x + dx;
    const checkY = y + height;
    if (checkY < gridSize && grid[checkY]?.[checkX]?.building.type === 'water') {
      waterOnSouthOrEast = true;
      break;
    }
  }
  
  // Check east edge (x + width) - front-left in isometric view
  if (!waterOnSouthOrEast) {
    for (let dy = 0; dy < height; dy++) {
      const checkX = x + width;
      const checkY = y + dy;
      if (checkX < gridSize && grid[checkY]?.[checkX]?.building.type === 'water') {
        waterOnSouthOrEast = true;
        break;
      }
    }
  }
  
  // Check north edge (y - 1) - back-left in isometric view
  for (let dx = 0; dx < width; dx++) {
    const checkX = x + dx;
    const checkY = y - 1;
    if (checkY >= 0 && grid[checkY]?.[checkX]?.building.type === 'water') {
      waterOnNorthOrWest = true;
      break;
    }
  }
  
  // Check west edge (x - 1) - back-right in isometric view
  if (!waterOnNorthOrWest) {
    for (let dy = 0; dy < height; dy++) {
      const checkX = x - 1;
      const checkY = y + dy;
      if (checkX >= 0 && grid[checkY]?.[checkX]?.building.type === 'water') {
        waterOnNorthOrWest = true;
        break;
      }
    }
  }
  
  const hasWater = waterOnSouthOrEast || waterOnNorthOrWest;
  // Only flip if water is on the back sides and NOT on the front sides
  const shouldFlip = hasWater && waterOnNorthOrWest && !waterOnSouthOrEast;
  
  return { hasWater, shouldFlip };
}

// Check if a building footprint is adjacent to roads and determine flip direction
// Similar to getWaterAdjacency but for roads - makes buildings face the road
export function getRoadAdjacency(
  grid: Tile[][],
  x: number,
  y: number,
  width: number,
  height: number,
  gridSize: number
): { hasRoad: boolean; shouldFlip: boolean } {
  // In isometric view (looking from SE toward NW):
  // - The default sprite faces toward the "front" (south-east in world coords)
  // - To face the opposite direction, we flip horizontally
  
  // Check all four edges and track which sides have roads
  let roadOnSouthOrEast = false; // "Front" sides - no flip needed
  let roadOnNorthOrWest = false; // "Back" sides - flip needed
  
  // Check south edge (y + height) - front-right in isometric view
  for (let dx = 0; dx < width; dx++) {
    const checkX = x + dx;
    const checkY = y + height;
    const checkType = grid[checkY]?.[checkX]?.building.type;
    if (checkY < gridSize && (isCarRoadType(checkType) || checkType === 'bridge')) {
      roadOnSouthOrEast = true;
      break;
    }
  }
  
  // Check east edge (x + width) - front-left in isometric view
  if (!roadOnSouthOrEast) {
    for (let dy = 0; dy < height; dy++) {
      const checkX = x + width;
      const checkY = y + dy;
      const checkType = grid[checkY]?.[checkX]?.building.type;
      if (checkX < gridSize && (isCarRoadType(checkType) || checkType === 'bridge')) {
        roadOnSouthOrEast = true;
        break;
      }
    }
  }
  
  // Check north edge (y - 1) - back-left in isometric view
  for (let dx = 0; dx < width; dx++) {
    const checkX = x + dx;
    const checkY = y - 1;
    const checkType = grid[checkY]?.[checkX]?.building.type;
    if (checkY >= 0 && (isCarRoadType(checkType) || checkType === 'bridge')) {
      roadOnNorthOrWest = true;
      break;
    }
  }
  
  // Check west edge (x - 1) - back-right in isometric view
  if (!roadOnNorthOrWest) {
    for (let dy = 0; dy < height; dy++) {
      const checkX = x - 1;
      const checkY = y + dy;
      const checkType = grid[checkY]?.[checkX]?.building.type;
      if (checkX >= 0 && (isCarRoadType(checkType) || checkType === 'bridge')) {
        roadOnNorthOrWest = true;
        break;
      }
    }
  }
  
  const hasRoad = roadOnSouthOrEast || roadOnNorthOrWest;
  // Only flip if road is on the back sides and NOT on the front sides
  const shouldFlip = hasRoad && roadOnNorthOrWest && !roadOnSouthOrEast;
  
  return { hasRoad, shouldFlip };
}

function createTile(x: number, y: number, buildingType: BuildingType = 'grass'): Tile {
  return {
    x,
    y,
    zone: 'none',
    building: createBuilding(buildingType),
    landValue: 50,
    pollution: 0,
    crime: 0,
    traffic: 0,
    hasSubway: false,
  };
}

// Building types that don't require construction (already complete when placed)
const NO_CONSTRUCTION_TYPES: BuildingType[] = [
  'grass',
  'empty',
  'water',
  'bridge',
  'tree',
  ...ROAD_BUILDING_TYPES,
  // 装饰元素放置后立即完成
  ...DECOR_BUILDING_TYPES,
];

function createBuilding(type: BuildingType): Building {
  // Buildings that don't require construction start at 100% complete
  const constructionProgress = NO_CONSTRUCTION_TYPES.includes(type) ? 100 : 0;
  
  return {
    type,
    level: type === 'grass' || type === 'empty' || type === 'water' || isRoadType(type) ? 0 : 1,
    population: 0,
    jobs: 0,
    powered: false,
    watered: false,
    onFire: false,
    fireProgress: 0,
    age: 0,
    constructionProgress,
    abandoned: false,
  };
}

// ============================================================================
// Bridge Detection and Creation
// ============================================================================

/** Maximum width of water a bridge can span */
export const MAX_BRIDGE_SPAN = 10;

/** Bridge type thresholds based on span width */
const BRIDGE_TYPE_THRESHOLDS = {
  large: 5,    // 1-5 tiles = truss bridge
  suspension: 10, // 6-10 tiles = suspension bridge
} as const;

/** Get the appropriate bridge type for a given span */
function getBridgeTypeForSpan(span: number): BridgeType {
  // 1-tile bridges are simple bridges without trusses
  if (span === 1) return 'small';
  if (span <= BRIDGE_TYPE_THRESHOLDS.large) return 'large';
  return 'suspension';
}

/** Number of variants per bridge type */
const BRIDGE_VARIANTS: Record<BridgeType, number> = {
  small: 3,
  medium: 3,
  large: 2,
  suspension: 2,
};

/** Generate a deterministic variant based on position */
function getBridgeVariant(x: number, y: number, bridgeType: BridgeType): number {
  const seed = (x * 31 + y * 17) % 100;
  return seed % BRIDGE_VARIANTS[bridgeType];
}

/** 桥面承载类型：道路 / 普速铁路 / 高铁高架（无砟轨道 + 桥墩） */
type BridgeCarrier = 'road' | 'rail' | 'hsr';

/** Create a bridge building with all metadata */
function createBridgeBuilding(
  bridgeType: BridgeType,
  orientation: BridgeOrientation,
  variant: number,
  position: 'start' | 'middle' | 'end',
  index: number,
  span: number,
  trackType: BridgeCarrier = 'road'
): Building {
  return {
    type: 'bridge',
    level: 0,
    population: 0,
    jobs: 0,
    powered: true,
    watered: true,
    onFire: false,
    fireProgress: 0,
    age: 0,
    constructionProgress: 100,
    abandoned: false,
    bridgeType,
    bridgeOrientation: orientation,
    bridgeVariant: variant,
    bridgePosition: position,
    bridgeIndex: index,
    bridgeSpan: span,
    bridgeTrackType: trackType,
  };
}

/** Check if a tile at position is water */
function isWaterTile(grid: Tile[][], gridSize: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  return grid[y][x].building.type === 'water';
}

export { isCarRoadType } from './roadTypes';

/** 是否为可铺设 / 可覆盖的道路类地块（含自行车道、步行街） */
export function isPathTile(type: BuildingType): boolean {
  return isRoadType(type);
}

function isRoadOrBridgeTile(grid: Tile[][], gridSize: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return false;
  const type = grid[y][x].building.type;
  return isCarRoadType(type) || type === 'bridge' || isVehicleGateType(type);
}

/** 根据相邻道路走向推断门道朝向（0=南北沿x轴，1=东西沿y轴） */
export function inferGateOrientation(grid: Tile[][], x: number, y: number, gridSize: number): DecorOrientation {
  // 包含慢行道（步行街/自行车道/鹅卵石路），人行门禁常放在这些路上
  const roadAt = (gx: number, gy: number) => {
    if (gx < 0 || gy < 0 || gx >= gridSize || gy >= gridSize) return false;
    const t = grid[gy][gx].building.type;
    return isRoadType(t) || t === 'bridge' || isVehicleGateType(t) || isPedestrianGateType(t);
  };
  let ns = 0;
  let ew = 0;
  for (const dist of [1, 2]) {
    const weight = dist === 1 ? 3 : 1;
    if (roadAt(x - dist, y) || roadAt(x + dist, y)) ns += weight;
    if (roadAt(x, y - dist) || roadAt(x, y + dist)) ew += weight;
  }
  return ew > ns ? 1 : 0;
}

/**
 * 判断地块是否属于指定桥面承载类型：
 *  - road：所有机动车道
 *  - rail：普通铁路（不含高铁轨道）
 *  - hsr：高铁专用轨道（railGrade='high_speed'），只与高铁轨道对接成桥
 */
export function matchesTrackType(tile: Tile, trackType: BridgeCarrier): boolean {
  const b = tile.building;
  if (trackType === 'rail') return b.type === 'rail' && b.railGrade !== 'high_speed';
  if (trackType === 'hsr') return b.type === 'rail' && b.railGrade === 'high_speed';
  return isCarRoadType(b.type);
}

/** Bridge opportunity data */
interface BridgeOpportunity {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  orientation: BridgeOrientation;
  span: number;
  bridgeType: BridgeType;
  waterTiles: { x: number; y: number }[];
  trackType: BridgeCarrier; // What the bridge carries
}

/** Scan for a bridge opportunity in a specific direction */
function scanForBridgeInDirection(
  grid: Tile[][],
  gridSize: number,
  startX: number,
  startY: number,
  dx: number,
  dy: number,
  orientation: BridgeOrientation,
  trackType: BridgeCarrier
): BridgeOpportunity | null {
  const waterTiles: { x: number; y: number }[] = [];
  let x = startX + dx;
  let y = startY + dy;
  
  // Count consecutive water tiles
  while (x >= 0 && x < gridSize && y >= 0 && y < gridSize) {
    const tile = grid[y][x];
    
    if (tile.building.type === 'water') {
      waterTiles.push({ x, y });
      
      // Check if we've exceeded max bridge span
      if (waterTiles.length > MAX_BRIDGE_SPAN) {
        return null; // Too wide to bridge
      }
    } else if (matchesTrackType(tile, trackType)) {
      // Found the same track type on the other side - valid bridge opportunity!
      // Note: We only connect to the same track type, NOT to bridges
      // This prevents creating spurious bridges when placing tracks near existing bridges
      if (waterTiles.length > 0) {
        const span = waterTiles.length;
        const bridgeType = getBridgeTypeForSpan(span);
        
        return {
          startX,
          startY,
          endX: x,
          endY: y,
          orientation,
          span,
          bridgeType,
          waterTiles,
          trackType,
        };
      }
      return null;
    } else if (tile.building.type === 'bridge') {
      // Found a bridge - don't create another bridge connecting to it
      return null;
    } else {
      // Found land that's not the same track type - no bridge possible in this direction
      break;
    }
    
    x += dx;
    y += dy;
  }
  
  return null;
}

/** Detect if placing a road or rail creates a bridge opportunity from this tile */
function detectBridgeOpportunity(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number,
  trackType: BridgeCarrier
): BridgeOpportunity | null {
  const tile = grid[y]?.[x];
  if (!tile) return null;
  
  // Only check from the specified track type tiles, not bridges
  // Bridges should only be created when dragging across water to another tile of the same type
  if (!matchesTrackType(tile, trackType)) {
    return null;
  }
  
  // Check each direction for water followed by same track type
  // North (x-1, y stays same in grid coords)
  const northOpp = scanForBridgeInDirection(grid, gridSize, x, y, -1, 0, 'ns', trackType);
  if (northOpp) return northOpp;
  
  // South (x+1, y stays same)
  const southOpp = scanForBridgeInDirection(grid, gridSize, x, y, 1, 0, 'ns', trackType);
  if (southOpp) return southOpp;
  
  // East (x stays, y-1)
  const eastOpp = scanForBridgeInDirection(grid, gridSize, x, y, 0, -1, 'ew', trackType);
  if (eastOpp) return eastOpp;
  
  // West (x stays, y+1)
  const westOpp = scanForBridgeInDirection(grid, gridSize, x, y, 0, 1, 'ew', trackType);
  if (westOpp) return westOpp;
  
  return null;
}

/** Build bridges by converting water tiles to bridge tiles */
function buildBridges(
  grid: Tile[][],
  opportunity: BridgeOpportunity
): void {
  const variant = getBridgeVariant(
    opportunity.waterTiles[0].x,
    opportunity.waterTiles[0].y,
    opportunity.bridgeType
  );
  
  // Sort waterTiles consistently to ensure same result regardless of scan direction
  // For NS orientation (bridges going NW-SE on screen): sort by x first (grid row), then by y
  // For EW orientation (bridges going NE-SW on screen): sort by y first (grid column), then by x
  // This ensures 'start' is always at the NW/NE end and 'end' at the SE/SW end
  const sortedTiles = [...opportunity.waterTiles].sort((a, b) => {
    if (opportunity.orientation === 'ns') {
      // NS bridges: sort by x first (lower x = more NW on screen)
      return a.x !== b.x ? a.x - b.x : a.y - b.y;
    } else {
      // EW bridges: sort by y first (lower y = more NE on screen)
      return a.y !== b.y ? a.y - b.y : a.x - b.x;
    }
  });
  
  const span = sortedTiles.length;
  sortedTiles.forEach((pos, index) => {
    let position: 'start' | 'middle' | 'end';
    if (index === 0) {
      position = 'start';
    } else if (index === sortedTiles.length - 1) {
      position = 'end';
    } else {
      position = 'middle';
    }
    
    grid[pos.y][pos.x].building = createBridgeBuilding(
      opportunity.bridgeType,
      opportunity.orientation,
      variant,
      position,
      index,
      span,
      opportunity.trackType
    );
    // Keep the tile as having no zone
    grid[pos.y][pos.x].zone = 'none';
  });
}

/** Check and create bridges after road or rail placement */
function checkAndCreateBridges(
  grid: Tile[][],
  gridSize: number,
  placedX: number,
  placedY: number,
  trackType: BridgeCarrier
): void {
  // Check for bridge opportunities from the placed tile
  const opportunity = detectBridgeOpportunity(grid, gridSize, placedX, placedY, trackType);
  if (opportunity) {
    buildBridges(grid, opportunity);
  }
}

/**
 * Create bridges along a road or rail drag path.
 * This is called after a road/rail drag operation completes to create bridges
 * for any valid water crossings in the path.
 * 
 * IMPORTANT: Bridges are only created if the drag path actually crosses water.
 * This prevents auto-creating bridges when placing individual tiles on
 * opposite sides of water.
 * 
 * @param state - Current game state
 * @param pathTiles - Array of {x, y} coordinates that were part of the drag
 * @param trackType - 桥面承载类型：'road' 道路桥 / 'rail' 普铁桥 / 'hsr' 高铁高架桥
 * @returns Updated game state with bridges created
 */
export function createBridgesOnPath(
  state: GameState,
  pathTiles: { x: number; y: number }[],
  trackType: BridgeCarrier = 'road'
): GameState {
  if (pathTiles.length === 0) return state;
  
  // Check if the drag path includes any water tiles
  // This ensures bridges are only created when actually dragging ACROSS water
  const hasWaterInPath = pathTiles.some(tile => {
    const t = state.grid[tile.y]?.[tile.x];
    return t && t.building.type === 'water';
  });
  
  // If no water tiles were crossed, don't create any bridges
  if (!hasWaterInPath) {
    return state;
  }
  
  const newGrid = state.grid.map(row => row.map(t => ({ ...t, building: { ...t.building } })));
  
  // Check each tile of the specified track type in the path for bridge opportunities
  for (const tile of pathTiles) {
    // Only check from actual track type tiles (not water or other types)
    const placedTile = newGrid[tile.y]?.[tile.x];
    if (placedTile && matchesTrackType(placedTile, trackType)) {
      checkAndCreateBridges(newGrid, state.gridSize, tile.x, tile.y, trackType);
    }
  }
  
  return { ...state, grid: newGrid };
}

function createInitialBudget(): Budget {
  return {
    police: { name: '治安', funding: 100, cost: 0 },
    fire: { name: '消防', funding: 100, cost: 0 },
    health: { name: '医疗', funding: 100, cost: 0 },
    education: { name: '教育', funding: 100, cost: 0 },
    transportation: { name: '交通', funding: 100, cost: 0 },
    parks: { name: '公园环卫', funding: 100, cost: 0 },
    power: { name: '电力', funding: 100, cost: 0 },
    water: { name: '供水', funding: 100, cost: 0 },
  };
}

function createInitialStats(): Stats {
  return {
    population: 0,
    jobs: 0,
    money: INFINITE_MONEY, // 无限金币
    income: 0,
    expenses: 0,
    happiness: 50,
    health: 50,
    education: 50,
    safety: 50,
    environment: 75,
    demand: {
      residential: 50,
      commercial: 30,
      industrial: 40,
    },
  };
}

// PERF: Optimized service coverage grid creation
// Uses typed arrays internally for faster operations
function createServiceCoverage(size: number): ServiceCoverage {
  // Pre-allocate arrays with correct size to avoid resizing
  const createGrid = () => {
    const grid: number[][] = new Array(size);
    for (let y = 0; y < size; y++) {
      grid[y] = new Array(size).fill(0);
    }
    return grid;
  };
  
  const createBoolGrid = () => {
    const grid: boolean[][] = new Array(size);
    for (let y = 0; y < size; y++) {
      grid[y] = new Array(size).fill(false);
    }
    return grid;
  };

  return {
    police: createGrid(),
    fire: createGrid(),
    health: createGrid(),
    education: createGrid(),
    power: createBoolGrid(),
    water: createBoolGrid(),
  };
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

export function createInitialGameState(size: number = DEFAULT_GRID_SIZE, cityName: string = '新城市'): GameState {
  const { grid, waterBodies } = generateTerrain(size);
  const adjacentCities = generateAdjacentCities();
  
  // Create a default city covering the entire map
  const defaultCity: import('@/types/game').City = {
    id: generateUUID(),
    name: cityName,
    bounds: {
      minX: 0,
      minY: 0,
      maxX: size - 1,
      maxY: size - 1,
    },
    economy: {
      population: 0,
      jobs: 0,
      income: 0,
      expenses: 0,
      happiness: 50,
      lastCalculated: 0,
    },
    color: '#3b82f6',
  };

  return {
    id: generateUUID(),
    grid,
    gridSize: size,
    cityName,
    year: START_YEAR,
    month: 1,
    day: 1,
    hour: 12, // Start at noon (tick 48 = 12:00)
    tick: 48,
    speed: 1,
    selectedTool: 'select',
    taxRate: 9,
    effectiveTaxRate: 9, // Start matching taxRate
    stats: createInitialStats(),
    budget: createInitialBudget(),
    services: createServiceCoverage(size),
    notifications: [],
    advisorMessages: [],
    history: [],
    activePanel: 'none',
    disastersEnabled: true,
    adjacentCities,
    waterBodies,
    gameVersion: GAME_VERSION,
    cities: [defaultCity],
    ...createInitialRealismFields(),
  };
}

// Service building configuration - defined once, reused across calls
// Exported so overlay rendering can access radii
const withRange = <R extends number, T extends Record<string, unknown>>(
  range: R,
  extra: T
): { range: R; rangeSquared: number } & T => ({
  range,
  rangeSquared: range * range,
  ...extra,
});

type CoverageServiceType = 'police' | 'fire' | 'health' | 'education' | 'power' | 'water';

export const SERVICE_CONFIG: Record<string, { range: number; rangeSquared: number; type: CoverageServiceType }> = {
  police_station: withRange(13, { type: 'police' as const }),
  fire_station: withRange(18, { type: 'fire' as const }),
  hospital: withRange(24, { type: 'health' as const }),
  school: withRange(11, { type: 'education' as const }),
  university: withRange(19, { type: 'education' as const }),
  // Power sources
  power_plant: withRange(15, { type: 'power' as const }),
  nuclear_plant: withRange(32, { type: 'power' as const }),
  green_energy_plant: withRange(11, { type: 'power' as const }),
  // Water sources
  water_tower: withRange(12, { type: 'water' as const }),
  water_treatment: withRange(16, { type: 'water' as const }),
  water_recycling: withRange(10, { type: 'water' as const }),
  desalination_plant: withRange(22, { type: 'water' as const }),
  // Sanitation also protects public health
  sewage_treatment: withRange(10, { type: 'health' as const }),
};

// Power / water producing buildings
export const POWER_SOURCE_TYPES: ReadonlySet<BuildingType> = new Set<BuildingType>([
  'power_plant', 'nuclear_plant', 'green_energy_plant',
]);

export const WATER_SOURCE_TYPES: ReadonlySet<BuildingType> = new Set<BuildingType>([
  'water_tower', 'water_treatment', 'water_recycling', 'desalination_plant',
]);

// Infrastructure that can finish construction even before grid power/water reaches it
// (otherwise the very first power plant or water tower could never be built)
export const SELF_CONSTRUCTING_UTILITY_TYPES: ReadonlySet<BuildingType> = new Set<BuildingType>([
  ...POWER_SOURCE_TYPES,
  ...WATER_SOURCE_TYPES,
  'sewage_treatment',
  'recycling_center',
]);

// Building types that provide services
export const SERVICE_BUILDING_TYPES: ReadonlySet<BuildingType> = new Set<BuildingType>(
  Object.keys(SERVICE_CONFIG) as BuildingType[]
);

// Completed buildings share the same staffing rules. Decor jobs are assigned on placement.
function computeBuildingWorkforce(
  type: BuildingType,
  level: number,
  powered: boolean,
  watered: boolean
): { population: number; jobs: number } {
  if (type === 'empty' || type === 'grass' || type === 'water' || type === 'tree' ||
      type === 'bridge' || isPathTile(type) || isRoadType(type) || isDecorBuildingType(type)) {
    return { population: 0, jobs: 0 };
  }

  const stats = BUILDING_STATS[type];
  if (!stats || (stats.maxPop <= 0 && stats.maxJobs <= 0)) {
    return { population: 0, jobs: 0 };
  }

  // Power/water sources run their own utilities; other civic buildings staff up with grid access
  const isUtilitySource = POWER_SOURCE_TYPES.has(type) || WATER_SOURCE_TYPES.has(type);
  const efficiency = isUtilitySource ? 1 : ((powered ? 0.5 : 0) + (watered ? 0.5 : 0));
  const effectiveLevel = Math.max(1, level);

  return {
    population: stats.maxPop > 0 ? Math.floor(stats.maxPop * effectiveLevel * efficiency * 0.8) : 0,
    jobs: stats.maxJobs > 0 ? Math.floor(stats.maxJobs * effectiveLevel * efficiency * 0.8) : 0,
  };
}

/**
 * 渐进逼近目标人数（迁入/招工/流失）：每步向目标逼近 rate 比例，
 * 单步增量小于取整误差（0.5）时贴合目标，避免在 ±0.5 处卡死。
 */
export function approachCount(current: number, target: number, rate: number): number {
  const gap = target - current;
  const step = Math.round(Math.abs(gap) * rate);
  return step === 0 ? target : current + Math.sign(gap) * step;
}

// Short, human-readable effect summary for a building type (used in TileInfoPanel)
export function getBuildingEffectSummary(type: BuildingType, level: number = 1): string[] {
  const lines: string[] = [];
  const serviceConfig = SERVICE_CONFIG[type];
  if (serviceConfig) {
    const range = getServiceRange(serviceConfig.range, Math.max(1, level));
    const labelMap: Record<CoverageServiceType, string> = {
      power: '供电覆盖半径',
      water: '供水覆盖半径',
      health: '医疗/环卫覆盖半径',
      police: '治安覆盖半径',
      fire: '消防覆盖半径',
      education: '教育覆盖半径',
    };
    lines.push(`${labelMap[serviceConfig.type]} ${range} 格`);
  }

  const cleanup = MUNICIPAL_CLEANUP_CONFIG[type];
  if (cleanup) {
    lines.push(`净化周边污染半径 ${cleanup.radius} 格`);
  }

  switch (type) {
    case 'nuclear_plant':
      lines.push('工业需求 +10（全城最多 +20）');
      break;
    case 'logistics_center':
      lines.push('商业需求 +12（最多 +36）、工业需求 +16（最多 +48）');
      lines.push('提供物流岗位与税收');
      break;
    case 'recycling_center':
      lines.push('工业需求 +5（全城最多 +15）、提升环境评分');
      break;
    case 'water_recycling':
      lines.push('中水回用，兼具供水与生态净化');
      break;
    case 'green_energy_plant':
      lines.push('清洁电力，改善周边环境评分与地价');
      break;
    case 'desalination_plant':
      lines.push('必须紧邻水域建造，超大范围供水');
      break;
    case 'sewage_treatment':
      lines.push('改善卫生与健康水平、抑制污染地价损失');
      break;
    default:
      break;
  }

  // 公共交通设施：真实运营规则说明
  if (type === 'bus_stop') {
    lines.push('公交站牌：须紧邻机动车道；与公交总站连通后自动开通环线，公交车到站停靠');
    lines.push('起终点都在同一条线路站点 3 格内可改乘公交；所在线路车场紧邻轨道站时可在枢纽换乘轨道');
  } else if (type === 'bus_terminal') {
    lines.push('公交总站（车场）：须临机动车道；自动串联周边 2–6 个公交站开行环线，并按线路长度配车');
    lines.push('与轨道站（地铁站/火车站/高铁站）间距 ≤2 格时组成综合换乘枢纽，支持公交 ↔ 轨道联程出行');
  } else if (type === 'grand_rail_terminal') {
    lines.push('高铁站：用「高铁轨道」连接另一座高铁站后开行站间动车组，中途停靠高铁站；高铁跨水自动架设带桥墩的高架桥');
    lines.push('7 格内覆盖居民/岗位，长途通勤更快；也可作为 P+R 换乘停车场的目标站');
    lines.push('与接路公交总站间距 ≤2 格时组成综合换乘枢纽，公交 ↔ 高铁可同台换乘');
  } else if (type === 'rail_station') {
    lines.push('火车站：与接路公交总站间距 ≤2 格时组成综合换乘枢纽，可公交 ↔ 普铁联程换乘');
  } else if (type === 'subway_station') {
    lines.push('地铁站：与接路公交总站间距 ≤2 格时组成综合换乘枢纽，可公交 ↔ 地铁联程换乘');
  } else if (type === 'container_port') {
    lines.push('须紧邻与外海连通的水域；远洋集装箱船会靠泊卸货，单次贸易收入约为普通码头的 2.4 倍');
  }

  // 停车场：车位数、运营条件与特性说明
  if (isParkingBuildingType(type)) {
    const spec = getParkingSpec(type);
    if (spec) {
      if (spec.kind === 'bike') {
        lines.push(`可停放约 ${spec.capacity} 辆自行车，提升周边骑行出行吸引力`);
      } else {
        lines.push(`提供 ${spec.capacity} 个公共停车位（服务半径 5 格）`);
        if (spec.kind === 'parkAndRide') lines.push('紧邻地铁/火车站时，可让附近居民停车换乘轨道进城');
        if (spec.kind === 'ev') lines.push('充电车位：需通电运营，提升周边地价与满意度');
        if (spec.kind === 'garage' || spec.kind === 'underground' || spec.kind === 'tower') {
          lines.push('需接入道路并通电运营；占地小、车位密度高');
        }
        if (spec.kind === 'eco') lines.push('透水铺装与树阵：净化环境并提升地价');
      }
    }
  }

  const stats = BUILDING_STATS[type];
  if (stats && type !== 'empty' && type !== 'grass' && type !== 'water' && type !== 'tree' &&
      !isRoadType(type) && !isPathTile(type) && !isDecorBuildingType(type) &&
      (stats.maxJobs > 0 || stats.maxPop > 0)) {
    const workforce = computeBuildingWorkforce(type, level, true, true);
    if (workforce.population > 0) lines.push(`可容纳居民（约 ${workforce.population} 人）`);
    if (workforce.jobs > 0 && !lines.some(l => l.includes('岗位'))) {
      lines.push(`提供就业岗位（当前约 ${workforce.jobs} 个）`);
    }
  }

  return lines;
}

// Service building upgrade constants
export const SERVICE_MAX_LEVEL = 5;
export const SERVICE_RANGE_INCREASE_PER_LEVEL = 0.2; // 20% per level (Level 1: 100%, Level 5: 180%)
export const SERVICE_UPGRADE_COST_BASE = 2; // Cost = baseCost * (2 ^ currentLevel)

export function getServiceRange(baseRange: number, level: number) {
  return Math.floor(baseRange * (1 + (level - 1) * SERVICE_RANGE_INCREASE_PER_LEVEL));
}

// Keep the upgrade shown in both inspectors in sync with what the city can actually buy.
export function getServiceUpgradeInfo(building: Building, money: number) {
  const { type, level } = building;
  if (!SERVICE_BUILDING_TYPES.has(type)) return null;
  const baseCost = TOOL_INFO[type as keyof typeof TOOL_INFO]?.cost;
  if (!baseCost) return null;

  const baseRange = SERVICE_CONFIG[type].range;
  const range = getServiceRange(baseRange, level);
  if (level >= SERVICE_MAX_LEVEL) return { level, range, next: null };

  const cost = baseCost * SERVICE_UPGRADE_COST_BASE ** level;
  const blockedReason = (building.constructionProgress ?? 100) < 100 ? '施工中'
    : building.abandoned ? '已废弃'
    : !canAffordMoney(money, cost) ? '资金不足'
    : null;
  return {
    level, range,
    next: { level: level + 1, range: getServiceRange(baseRange, level + 1), cost, blockedReason },
  };
}

// Calculate service coverage from service buildings - optimized version
function calculateServiceCoverage(grid: Tile[][], size: number, utilitiesOnly = false): ServiceCoverage {
  const services = createServiceCoverage(size);
  
  // First pass: collect all service building positions (much faster than checking every tile)
  const serviceBuildings: Array<{ x: number; y: number; type: BuildingType; level: number }> = [];
  
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tile = grid[y][x];
      const buildingType = tile.building.type;
      
      // Quick check if this is a service building
      if (!SERVICE_BUILDING_TYPES.has(buildingType)) continue;
      
      // Skip buildings under construction
      if (tile.building.constructionProgress !== undefined && tile.building.constructionProgress < 100) {
        continue;
      }
      
      // Skip abandoned buildings
      if (tile.building.abandoned) {
        continue;
      }
      
      serviceBuildings.push({ x, y, type: buildingType, level: tile.building.level });
    }
  }
  
  // Second pass: apply coverage for each service building
  for (const building of serviceBuildings) {
    const { x, y, type, level } = building;
    const config = SERVICE_CONFIG[type as keyof typeof SERVICE_CONFIG];
    if (!config) continue;
    if (utilitiesOnly && config.type !== 'power' && config.type !== 'water') continue;
    
    // Calculate effective range based on building level
    // Level 1: 100%, Level 2: 120%, Level 3: 140%, Level 4: 160%, Level 5: 180%
    const range = getServiceRange(config.range, level);
    const rangeSquared = range * range;
    
    // Calculate bounds to avoid checking tiles outside the grid
    const minY = Math.max(0, y - range);
    const maxY = Math.min(size - 1, y + range);
    const minX = Math.max(0, x - range);
    const maxX = Math.min(size - 1, x + range);
    
    // Handle power and water (boolean coverage)
    if (config.type === 'power') {
      for (let ny = minY; ny <= maxY; ny++) {
        for (let nx = minX; nx <= maxX; nx++) {
          const dx = nx - x;
          const dy = ny - y;
          // Use squared distance comparison (avoid Math.sqrt)
          if (dx * dx + dy * dy <= rangeSquared) {
            services.power[ny][nx] = true;
          }
        }
      }
    } else if (config.type === 'water') {
      for (let ny = minY; ny <= maxY; ny++) {
        for (let nx = minX; nx <= maxX; nx++) {
          const dx = nx - x;
          const dy = ny - y;
          if (dx * dx + dy * dy <= rangeSquared) {
            services.water[ny][nx] = true;
          }
        }
      }
    } else {
      // Handle percentage-based coverage (police, fire, health, education)
      const serviceType = config.type;
      const currentCoverage = services[serviceType] as number[][];
      
      for (let ny = minY; ny <= maxY; ny++) {
        for (let nx = minX; nx <= maxX; nx++) {
          const dx = nx - x;
          const dy = ny - y;
          const distSquared = dx * dx + dy * dy;
          
          if (distSquared <= rangeSquared) {
            // Only compute sqrt when we need the actual distance for coverage falloff
            const distance = Math.sqrt(distSquared);
            const coverage = Math.max(0, (1 - distance / range) * 100);
            currentCoverage[ny][nx] = Math.min(100, currentCoverage[ny][nx] + coverage);
          }
        }
      }
    }
  }

  return services;
}

// Upgrade a service building by increasing its level (increases coverage range)
// Returns updated state if successful, null if upgrade fails
export function upgradeServiceBuilding(state: GameState, x: number, y: number): GameState | null {
  const tile = state.grid[y]?.[x];
  if (!tile) return null;
  const next = getServiceUpgradeInfo(tile.building, state.stats.money)?.next;
  if (!next || next.blockedReason) return null;
  
  // Create updated state with upgraded building
  const { grid: newGrid, editTile } = createGridEdit(state.grid);
  const upgradedBuilding = editTile(x, y).building;
  upgradedBuilding.level = next.level;
  if (newGrid[y][x].zone === 'none' && isBuildingOperational(upgradedBuilding)) {
    const workforce = computeBuildingWorkforce(upgradedBuilding.type, upgradedBuilding.level, upgradedBuilding.powered, upgradedBuilding.watered);
    upgradedBuilding.jobs = workforce.jobs;
    upgradedBuilding.population = workforce.population;
  }
  
  // Deduct money (无限金币模式下不变)
  const newStats = {
    ...state.stats,
    money: spendMoney(state.stats.money, next.cost),
  };
  
  // Recalculate service coverage with new level
  const services = calculateServiceCoverage(newGrid, state.gridSize);
  
  return {
    ...state,
    grid: newGrid,
    stats: newStats,
    services,
  };
}

// Check if a multi-tile building can be SPAWNED at the given position
// This is stricter than canPlaceMultiTileBuilding - it doesn't allow 'empty' tiles
// because those are placeholders for existing multi-tile buildings
function canSpawnMultiTileBuilding(
  grid: Tile[][],
  x: number,
  y: number,
  width: number,
  height: number,
  zone: ZoneType,
  gridSize: number
): boolean {
  if (x + width > gridSize || y + height > gridSize) {
    return false;
  }
  
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const tile = grid[y + dy]?.[x + dx];
      if (!tile) return false;
      // Must be in the same zone
      if (tile.zone !== zone) return false;
      // Can only spawn on grass or trees
      // NOT 'empty' - those are placeholders for existing multi-tile buildings
      if (tile.building.type !== 'grass' && tile.building.type !== 'tree') {
        return false;
      }
    }
  }
  
  return true;
}

// PERF: Pre-allocated arrays for hasRoadAccess BFS to avoid GC pressure
// Queue stores [x, y, dist] tuples as flat array (3 values per entry)
const roadAccessQueue = new Int16Array(3 * 256); // Max 256 tiles to check (8*8*4 directions)
const roadAccessVisited = new Uint8Array(128 * 128); // Max 128x128 grid, reused between calls

// Check if a tile has road access by looking for a path through the same zone
// within a limited distance. This allows large contiguous zones to develop even
// when only the perimeter touches a road.
function hasRoadAccess(
  grid: Tile[][],
  x: number,
  y: number,
  size: number,
  maxDistance: number = 8,
  allowSlowRoads: boolean = false
): boolean {
  const startZone = grid[y][x].zone;
  if (startZone === 'none') {
    return false;
  }

  // PERF: Use typed array for visited flags instead of Set<string>
  // Clear only the area we'll actually use (maxDistance radius)
  const minClearX = Math.max(0, x - maxDistance);
  const maxClearX = Math.min(size - 1, x + maxDistance);
  const minClearY = Math.max(0, y - maxDistance);
  const maxClearY = Math.min(size - 1, y + maxDistance);
  for (let cy = minClearY; cy <= maxClearY; cy++) {
    for (let cx = minClearX; cx <= maxClearX; cx++) {
      roadAccessVisited[cy * size + cx] = 0;
    }
  }

  // BFS using flat queue array [x0, y0, dist0, x1, y1, dist1, ...]
  let queueHead = 0;
  let queueTail = 3;
  roadAccessQueue[0] = x;
  roadAccessQueue[1] = y;
  roadAccessQueue[2] = 0;
  roadAccessVisited[y * size + x] = 1;

  while (queueHead < queueTail) {
    const cx = roadAccessQueue[queueHead];
    const cy = roadAccessQueue[queueHead + 1];
    const dist = roadAccessQueue[queueHead + 2];
    queueHead += 3;
    
    if (dist >= maxDistance) {
      continue;
    }

    // Check all 4 directions: [-1,0], [1,0], [0,-1], [0,1]
    const neighbors = [
      [cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]
    ];
    
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;

      const idx = ny * size + nx;
      if (roadAccessVisited[idx]) continue;
      roadAccessVisited[idx] = 1;

      const neighbor = grid[ny][nx];

      if (isCarRoadType(neighbor.building.type) || neighbor.building.type === 'bridge') {
        return true;
      }
      if (allowSlowRoads && isSlowRoadType(neighbor.building.type)) {
        return true;
      }

      const isPassableZone = neighbor.zone === startZone && neighbor.building.type !== 'water';
      if (isPassableZone && queueTail < roadAccessQueue.length - 3) {
        roadAccessQueue[queueTail] = nx;
        roadAccessQueue[queueTail + 1] = ny;
        roadAccessQueue[queueTail + 2] = dist + 1;
        queueTail += 3;
      }
    }
  }

  return false;
}

// Evolve buildings based on conditions, reserving footprints as density increases
function evolveBuilding(grid: Tile[][], x: number, y: number, services: ServiceCoverage, demand?: { residential: number; commercial: number; industrial: number }): Building {
  const tile = grid[y][x];
  const building = tile.building;
  const zone = tile.zone;

  // Only evolve zoned tiles with real buildings
  if (zone === 'none' || building.type === 'grass' || building.type === 'water' || isPathTile(building.type) || building.type === 'bridge') {
    return building;
  }

  // Placeholder tiles from multi-tile footprints stay inert but track utilities
  if (building.type === 'empty') {
    building.powered = services.power[y][x];
    building.watered = services.water[y][x];
    building.population = 0;
    building.jobs = 0;
    return building;
  }

  building.powered = services.power[y][x];
  building.watered = services.water[y][x];

  const hasPower = building.powered;
  const hasWater = building.watered;
  const landValue = tile.landValue;
  
  // Starter buildings (farms, house_small, shop_small) don't require power/water
  const isStarter = isStarterBuilding(x, y, building.type);

  if (!isStarter && (!hasPower || !hasWater)) {
    return building;
  }

  // Get zone demand for abandonment/recovery logic
  const zoneDemandValue = demand ? (
    zone === 'residential' ? demand.residential :
    zone === 'commercial' ? demand.commercial :
    zone === 'industrial' ? demand.industrial : 0
  ) : 0;

  // === ABANDONMENT MECHANIC ===
  // Buildings can become abandoned when demand is very negative (oversupply)
  // Abandoned buildings produce nothing but can recover when demand returns
  
  if (building.abandoned) {
    // Abandoned building - check for recovery
    // When demand is positive, abandoned buildings have a chance to be cleared
    // The cleared land (zoned grass) can then be redeveloped
    if (zoneDemandValue > 10) {
      // Higher demand = higher chance of clearing abandoned building
      // At demand 30, ~3% chance per tick; at demand 60, ~8% chance
      const clearingChance = Math.min(0.12, (zoneDemandValue - 10) / 600);
      if (Math.random() < clearingChance) {
        // Clear the abandoned building - revert to zoned grass
        // This allows natural redevelopment when demand recovers
        // For multi-tile buildings, clear the entire footprint to avoid orphaned 'empty' tiles
        const size = getBuildingSize(building.type);
        if (size.width > 1 || size.height > 1) {
          // Clear all tiles in the footprint
          for (let dy = 0; dy < size.height; dy++) {
            for (let dx = 0; dx < size.width; dx++) {
              const clearTile = grid[y + dy]?.[x + dx];
              if (clearTile) {
                const clearedBuilding = createBuilding('grass');
                clearedBuilding.powered = services.power[y + dy]?.[x + dx] ?? false;
                clearedBuilding.watered = services.water[y + dy]?.[x + dx] ?? false;
                clearTile.building = clearedBuilding;
              }
            }
          }
        }
        // Return grass for the origin tile
        const clearedBuilding = createBuilding('grass');
        clearedBuilding.powered = building.powered;
        clearedBuilding.watered = building.watered;
        return clearedBuilding;
      }
    }
    
    // Abandoned buildings produce nothing
    building.population = 0;
    building.jobs = 0;
    // Abandoned buildings still age but much slower
    building.age = (building.age || 0) + 0.1;
    return building;
  }
  
  // Check if building should become abandoned (oversupply situation)
  // Only happens when demand is significantly negative and building has been around a while
  // Abandonment is gradual - even at worst conditions, only ~2-3% of buildings abandon per tick
  if (zoneDemandValue < -20 && building.age > 30) {
    // Worse demand = higher chance of abandonment, but capped low for gradual effect
    // At demand -40, ~0.5% chance per tick; at demand -100, ~2% chance
    const abandonmentChance = Math.min(0.02, Math.abs(zoneDemandValue + 20) / 4000);

    // Buildings without power/water are slightly more likely to be abandoned (except starter buildings)
    const utilityPenalty = isStarter ? 0 : ((!hasPower ? 0.005 : 0) + (!hasWater ? 0.005 : 0));

    // Lower-level buildings are slightly more likely to be abandoned
    const levelPenalty = building.level <= 2 ? 0.003 : 0;

    if (Math.random() < abandonmentChance + utilityPenalty + levelPenalty) {
      building.abandoned = true;
      building.population = 0;
      building.jobs = 0;
      return building;
    }
  }

  building.age = (building.age || 0) + 1;

  // Determine target building based on zone and conditions
  const buildingList = zone === 'residential' ? RESIDENTIAL_BUILDINGS :
    zone === 'commercial' ? COMMERCIAL_BUILDINGS :
    zone === 'industrial' ? INDUSTRIAL_BUILDINGS : [];

  // Calculate level based on land value, services, and demand
  const serviceCoverage = (
    services.police[y][x] +
    services.fire[y][x] +
    services.health[y][x] +
    services.education[y][x]
  ) / 4;

  // Get zone demand to factor into level calculation
  const zoneDemandForLevel = demand ? (
    zone === 'residential' ? demand.residential :
    zone === 'commercial' ? demand.commercial :
    zone === 'industrial' ? demand.industrial : 0
  ) : 0;
  
  // High demand increases target level, encouraging densification
  // At demand 60, adds ~0.5 level; at demand 100, adds ~1 level
  const demandLevelBoost = Math.max(0, (zoneDemandForLevel - 30) / 70) * 0.7;

  const targetLevel = Math.min(5, Math.max(1, Math.floor(
    (landValue / 24) + (serviceCoverage / 28) + (building.age / 60) + demandLevelBoost
  )));

  const targetIndex = Math.min(buildingList.length - 1, targetLevel - 1);
  const targetType = buildingList[targetIndex];
  let anchorX = x;
  let anchorY = y;

  // Calculate consolidation probability based on demand
  // Base probability is low to make consolidation gradual
  let consolidationChance = 0.08;
  let allowBuildingConsolidation = false;
  
  // Check if this is a small/medium density building that could consolidate
  const isSmallResidential = zone === 'residential' && 
    (building.type === 'house_small' || building.type === 'house_medium');
  const isSmallCommercial = zone === 'commercial' && 
    (building.type === 'shop_small' || building.type === 'shop_medium');
  const isSmallIndustrial = zone === 'industrial' && 
    building.type === 'factory_small';
  
  // Get relevant demand for this zone
  const zoneDemand = demand ? (
    zone === 'residential' ? demand.residential :
    zone === 'commercial' ? demand.commercial :
    zone === 'industrial' ? demand.industrial : 0
  ) : 0;
  
  if (zoneDemand > 30) {
    if (isSmallResidential || isSmallCommercial || isSmallIndustrial) {
      // Gradual boost based on demand: at demand 60 adds ~10%, at demand 100 adds ~23%
      const demandBoost = Math.min(0.25, (zoneDemand - 30) / 300);
      consolidationChance += demandBoost;
      
      // At very high demand (> 70), allow consolidating existing small buildings
      // but keep the probability increase modest
      if (zoneDemand > 70) {
        consolidationChance += 0.05;
        // Allow consolidating existing small buildings (not just empty land)
        // This enables developed areas to densify
        allowBuildingConsolidation = true;
      }
    }
  }

  // Attempt to upgrade footprint/density when the tile is mature enough
  // Keep consistent age requirement to prevent sudden mass consolidation
  // Consolidation ALWAYS requires utilities (power and water) - no farm exemption
  // because consolidation upgrades buildings to larger types that need utilities
  const ageRequirement = 12;
  const hasUtilitiesForConsolidation = hasPower && hasWater;
  if (hasUtilitiesForConsolidation && building.age > ageRequirement && (targetLevel > building.level || targetType !== building.type) && Math.random() < consolidationChance) {
    const size = getBuildingSize(targetType);
    const footprint = findFootprintIncludingTile(grid, x, y, size.width, size.height, zone, grid.length, allowBuildingConsolidation);

    if (footprint) {
      const anchor = applyBuildingFootprint(grid, footprint.originX, footprint.originY, targetType, zone, targetLevel, services, building.style);
      anchor.level = targetLevel;
      anchorX = footprint.originX;
      anchorY = footprint.originY;
    } else if (targetLevel > building.level) {
      // If we can't merge lots, still allow incremental level gain
      building.level = Math.min(targetLevel, building.level + 1);
    }
  }

  // Always refresh stats on the anchor tile
  const anchorTile = grid[anchorY][anchorX];
  const anchorBuilding = anchorTile.building;
  anchorBuilding.powered = services.power[anchorY][anchorX];
  anchorBuilding.watered = services.water[anchorY][anchorX];
  anchorBuilding.level = Math.max(anchorBuilding.level, Math.min(targetLevel, anchorBuilding.level + 1));

  // 合并地块会新建工地，只有已经完工的建筑才提供人口和岗位。
  if (isBuildingOperational(anchorBuilding)) {
    const workforce = computeBuildingWorkforce(
      anchorBuilding.type, anchorBuilding.level, anchorBuilding.powered, anchorBuilding.watered
    );
    // 渐进迁入（日结大步长）：新建/升级后约 2-3 天住满/招满，而非瞬间满员
    anchorBuilding.population = approachCount(anchorBuilding.population, workforce.population, 0.4);
    anchorBuilding.jobs = approachCount(anchorBuilding.jobs, workforce.jobs, 0.4);
  }

  return grid[y][x].building;
}

// Calculate city stats
// effectiveTaxRate is the lagged tax rate used for demand calculations
// crimePressure: 未破治安案件累积的治安压力（0~100），会直接拉低治安评分
function calculateStats(
  grid: Tile[][],
  size: number,
  budget: Budget,
  taxRate: number,
  effectiveTaxRate: number,
  services: ServiceCoverage,
  crimePressure = 0
): Stats {
  let population = 0;
  let jobs = 0;
  let totalPollution = 0;
  let agingMaintenance = 0;
  let treeCount = 0;
  let waterCount = 0;
  let parkCount = 0;
  let subwayTiles = 0;
  let subwayStations = 0;
  let railTiles = 0;
  let railStations = 0;
  
  // Special buildings that affect demand
  let hasAirport = false;
  let hasCityHall = false;
  let hasSpaceProgram = false;
  let stadiumCount = 0;
  let museumCount = 0;
  let hasAmusementPark = false;
  let logisticsCount = 0;
  let recyclingCount = 0;
  let nuclearCount = 0;
  let ecoBuildingCount = 0;

  // Count everything
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tile = grid[y][x];
      const building = tile.building;

      // Apply subway commercial boost to jobs (tiles with subway get 15% boost to commercial jobs)
      let jobsFromTile = building.jobs;
      if (tile.hasSubway && tile.zone === 'commercial') {
        jobsFromTile = Math.floor(jobsFromTile * 1.15);
      }
      
      population += building.population;
      jobs += jobsFromTile;
      totalPollution += tile.pollution;
      // 楼龄维护附加费：有人的建筑随楼龄上涨（电气/管道老化），封顶 8/月/栋
      if (building.population > 0 || building.jobs > 0) {
        agingMaintenance += Math.min(8, 0.5 + (building.age || 0) * 0.03);
      }
      if (tile.hasSubway) subwayTiles++;
      if (building.type === 'rail' || tile.hasRailOverlay) railTiles++;
      if (building.type === 'grass' || building.type === 'empty') continue;
      if (building.type === 'tree') { treeCount++; continue; }
      if (building.type === 'water') { waterCount++; continue; }
      if (building.type === 'park' || building.type === 'park_large') parkCount++;
      if (building.type === 'tennis') parkCount++; // Tennis courts count as parks
      if (DECOR_GREEN_TYPES.has(building.type) || GREEN_CITY_BUILDINGS.has(building.type)) parkCount++;
      if (building.type === 'subway_station') subwayStations++;
      if (building.type === 'rail_station') railStations++;
      
      // Track special buildings (only count if construction is complete)
      if (building.constructionProgress === undefined || building.constructionProgress >= 100) {
        if (building.type === 'airport') hasAirport = true;
        if (building.type === 'city_hall') hasCityHall = true;
        if (building.type === 'space_program') hasSpaceProgram = true;
        if (building.type === 'stadium') stadiumCount++;
        if (building.type === 'museum') museumCount++;
        if (building.type === 'amusement_park') hasAmusementPark = true;
        if (!building.abandoned) {
          if (building.type === 'logistics_center') logisticsCount++;
          if (building.type === 'recycling_center') recyclingCount++;
          if (building.type === 'nuclear_plant') nuclearCount++;
          if (building.type === 'recycling_center' || building.type === 'water_recycling' ||
              building.type === 'green_energy_plant' || building.type === 'sewage_treatment') {
            ecoBuildingCount++;
          }
        }
      }
    }
  }

  // Calculate demand - subway network boosts commercial demand
  // Tax rate affects demand as BOTH a multiplier and additive modifier:
  // - Multiplier: At 100% tax, demand is reduced to 0 regardless of other factors
  // - Additive: Small bonus/penalty around the base rate for fine-tuning
  // Base tax rate is 9%, so we calculate relative to that
  // Uses effectiveTaxRate (lagged) so changes don't impact demand immediately
  
  // Tax multiplier: 1.0 at 0% tax, ~1.0 at 9% tax, 0.0 at 100% tax
  // This ensures high taxes dramatically reduce demand regardless of other factors
  const taxMultiplier = Math.max(0, 1 - (effectiveTaxRate - 9) / 91);
  
  // Small additive modifier for fine-tuning around base rate
  // At 9% tax: 0. At 0% tax: +18. At 20% tax: -22
  const taxAdditiveModifier = (9 - effectiveTaxRate) * 2;
  
  const subwayBonus = Math.min(20, subwayTiles * 0.5 + subwayStations * 3);
  
  // Rail network bonuses - affects commercial (passenger rail, accessibility) and industrial (freight transport)
  // Rail stations have bigger impact than raw track count since they represent actual service
  // Industrial gets a stronger bonus as freight rail is critical for factories/warehouses
  const railCommercialBonus = Math.min(12, railTiles * 0.15 + railStations * 4);
  const railIndustrialBonus = Math.min(18, railTiles * 0.25 + railStations * 6);
  
  // Special building bonuses
  // Airport: Major boost to commercial (business travel) and industrial (cargo/logistics)
  const airportCommercialBonus = hasAirport ? 15 : 0;
  const airportIndustrialBonus = hasAirport ? 10 : 0;
  
  // City Hall: Modest boost to all demand (legitimacy, attracts businesses and residents)
  const cityHallResidentialBonus = hasCityHall ? 8 : 0;
  const cityHallCommercialBonus = hasCityHall ? 10 : 0;
  const cityHallIndustrialBonus = hasCityHall ? 5 : 0;
  
  // Space Program: Big boost to industrial (high-tech sector), modest boost to residential (prestige)
  const spaceProgramResidentialBonus = hasSpaceProgram ? 10 : 0;
  const spaceProgramIndustrialBonus = hasSpaceProgram ? 20 : 0;
  
  // Stadium: Boost to commercial (entertainment, visitors, sports bars)
  const stadiumCommercialBonus = Math.min(20, stadiumCount * 12);
  
  // Museum: Boost to commercial (tourism) and residential (culture/quality of life)
  const museumCommercialBonus = Math.min(15, museumCount * 8);
  const museumResidentialBonus = Math.min(10, museumCount * 5);
  
  // Amusement Park: Big boost to commercial (tourism, entertainment)
  const amusementParkCommercialBonus = hasAmusementPark ? 18 : 0;
  
  // Calculate base demands from economic factors
  const baseResidentialDemand = (jobs - population * 0.7) / 18;
  const baseCommercialDemand = (population * 0.3 - jobs * 0.3) / 4 + subwayBonus;
  const baseIndustrialDemand = (population * 0.35 - jobs * 0.3) / 2.0;
  
  // Municipal utility & economic bonuses
  // Logistics centers: distribution hubs boost commercial trade and industrial freight demand
  const logisticsCommercialBonus = Math.min(36, logisticsCount * 12);
  const logisticsIndustrialBonus = Math.min(48, logisticsCount * 16);
  // Recycling centers supply cheaper raw materials to industry
  const recyclingIndustrialBonus = Math.min(15, recyclingCount * 5);
  // Nuclear plants provide abundant baseload energy attractive to heavy industry
  const nuclearIndustrialBonus = Math.min(20, nuclearCount * 10);

  // Add special building bonuses to base demands
  const residentialWithBonuses = baseResidentialDemand + cityHallResidentialBonus + spaceProgramResidentialBonus + museumResidentialBonus;
  const commercialWithBonuses = baseCommercialDemand + airportCommercialBonus + cityHallCommercialBonus + stadiumCommercialBonus + museumCommercialBonus + amusementParkCommercialBonus + railCommercialBonus + logisticsCommercialBonus;
  const industrialWithBonuses = baseIndustrialDemand + airportIndustrialBonus + cityHallIndustrialBonus + spaceProgramIndustrialBonus + railIndustrialBonus + logisticsIndustrialBonus + recyclingIndustrialBonus + nuclearIndustrialBonus;
  
  // Apply tax effect: multiply by tax factor, then add small modifier
  // The multiplier ensures high taxes crush demand; the additive fine-tunes at normal rates
  const residentialDemand = Math.min(100, Math.max(-100, residentialWithBonuses * taxMultiplier + taxAdditiveModifier));
  const commercialDemand = Math.min(100, Math.max(-100, commercialWithBonuses * taxMultiplier + taxAdditiveModifier * 0.8));
  const industrialDemand = Math.min(100, Math.max(-100, industrialWithBonuses * taxMultiplier + taxAdditiveModifier * 0.5));

  // Calculate income and expenses
  const income = Math.floor(population * taxRate * 0.1 + jobs * taxRate * 0.05);

  let expenses = 0;
  expenses += Math.floor(budget.police.cost * budget.police.funding / 100);
  expenses += Math.floor(budget.fire.cost * budget.fire.funding / 100);
  expenses += Math.floor(budget.health.cost * budget.health.funding / 100);
  expenses += Math.floor(budget.education.cost * budget.education.funding / 100);
  expenses += Math.floor(budget.transportation.cost * budget.transportation.funding / 100);
  expenses += Math.floor(budget.parks.cost * budget.parks.funding / 100);
  expenses += Math.floor(budget.power.cost * budget.power.funding / 100);
  expenses += Math.floor(budget.water.cost * budget.water.funding / 100);
  // 楼龄维护附加费：老建筑更花钱（电气/管道翻新），直接计入市政支出
  expenses += Math.floor(agingMaintenance);

  // Calculate ratings
  const avgPoliceCoverage = calculateAverageCoverage(services.police);
  const avgFireCoverage = calculateAverageCoverage(services.fire);
  const avgHealthCoverage = calculateAverageCoverage(services.health);
  const avgEducationCoverage = calculateAverageCoverage(services.education);

  const meanPollution = totalPollution / (size * size);
  // 治安评分 = 警力/消防覆盖 − 未破案件带来的治安压力（案件没人管会实打实拉低「治安」）
  const safety = Math.max(0, Math.min(100, avgPoliceCoverage * 0.7 + avgFireCoverage * 0.3 - crimePressure * CRIME_PRESSURE_SAFETY_FACTOR));
  const health = Math.min(100, Math.max(0, avgHealthCoverage * 0.8 + Math.max(0, 100 - meanPollution * 2.5) * 0.2));
  const education = Math.min(100, avgEducationCoverage);

  const greenRatio = (treeCount + waterCount + parkCount) / (size * size);
  const ecoBonus = Math.min(12, ecoBuildingCount * 2);
  const environment = Math.min(100, Math.max(0, greenRatio * 200 - meanPollution * 2 + ecoBonus + 50));

  const jobSatisfaction = jobs >= population ? 100 : (jobs / (population || 1)) * 100;
  const happiness = Math.min(100, Math.max(0, (
    safety * 0.15 +
    health * 0.2 +
    education * 0.15 +
    environment * 0.15 +
    jobSatisfaction * 0.2 +
    (100 - taxRate * 3) * 0.15
  )));

  return {
    population,
    jobs,
    money: 0, // Will be updated from previous state
    income,
    expenses,
    happiness,
    health,
    education,
    safety,
    environment,
    demand: {
      residential: residentialDemand,
      commercial: commercialDemand,
      industrial: industrialDemand,
    },
  };
}

function calculateAverageCoverage(coverage: number[][]): number {
  let total = 0;
  let count = 0;
  for (const row of coverage) {
    for (const value of row) {
      total += value;
      count++;
    }
  }
  return count > 0 ? total / count : 0;
}

// PERF: Update budget costs based on buildings - single pass through grid
function updateBudgetCosts(grid: Tile[][], budget: Budget): Budget {
  let policeCount = 0;
  let fireCount = 0;
  let hospitalCount = 0;
  let schoolCount = 0;
  let universityCount = 0;
  let parkCount = 0;
  let powerCostSum = 0;
  let waterCostSum = 0;
  let recyclingCount = 0;
  let roadCount = 0;
  let subwayTileCount = 0;
  let subwayStationCount = 0;

  // PERF: Single pass through grid instead of two separate loops
  for (const row of grid) {
    for (const tile of row) {
      // Count subway tiles
      if (tile.hasSubway) subwayTileCount++;
      const type = tile.building.type;
      if (type === 'grass' || type === 'water' || type === 'tree' || type === 'empty') continue;
      
      // Count all road-like tiles (including new road types) for transport upkeep
      if (isRoadType(type)) roadCount++;

      // Count building types using switch for jump table optimization
      switch (type) {
        case 'police_station': policeCount++; break;
        case 'fire_station': fireCount++; break;
        case 'hospital': hospitalCount++; break;
        case 'school': schoolCount++; break;
        case 'university': universityCount++; break;
        case 'park': parkCount++; break;
        case 'park_large': parkCount++; break;
        case 'tennis': parkCount++; break;
        case 'power_plant': powerCostSum += 150; break;
        case 'nuclear_plant': powerCostSum += 320; break;
        case 'green_energy_plant': powerCostSum += 80; break;
        case 'water_tower': waterCostSum += 75; break;
        case 'water_treatment': waterCostSum += 95; break;
        case 'water_recycling': waterCostSum += 45; break;
        case 'desalination_plant': waterCostSum += 140; break;
        case 'sewage_treatment': waterCostSum += 60; break;
        case 'recycling_center': recyclingCount++; break;
        case 'subway_station': subwayStationCount++; break;
      }
    }
  }

  // Autosave can still be reading the last tick's budget.
  return {
    ...budget,
    police: { ...budget.police, cost: policeCount * 50 },
    fire: { ...budget.fire, cost: fireCount * 50 },
    health: { ...budget.health, cost: hospitalCount * 100 },
    education: { ...budget.education, cost: schoolCount * 30 + universityCount * 100 },
    transportation: { ...budget.transportation, cost: roadCount * 2 + subwayTileCount * 3 + subwayStationCount * 25 },
    parks: { ...budget.parks, cost: parkCount * 10 + recyclingCount * 50 },
    power: { ...budget.power, cost: powerCostSum },
    water: { ...budget.water, cost: waterCostSum },
  };
}

// PERF: Generate advisor messages - single pass through grid for all building counts
function generateAdvisorMessages(
  stats: Stats,
  services: ServiceCoverage,
  grid: Tile[][],
  parking?: GameState['parking']
): AdvisorMessage[] {
  const messages: AdvisorMessage[] = [];

  // PERF: Single pass through grid to collect all building stats
  let unpoweredBuildings = 0;
  let unwateredBuildings = 0;
  let abandonedBuildings = 0;
  let abandonedResidential = 0;
  let abandonedCommercial = 0;
  let abandonedIndustrial = 0;
  
  for (const row of grid) {
    for (const tile of row) {
      // Only count zoned buildings (not grass)
      if (tile.zone !== 'none' && tile.building.type !== 'grass') {
        if (!tile.building.powered) unpoweredBuildings++;
        if (!tile.building.watered) unwateredBuildings++;
      }
      
      // Count abandoned buildings
      if (tile.building.abandoned) {
        abandonedBuildings++;
        if (tile.zone === 'residential') abandonedResidential++;
        else if (tile.zone === 'commercial') abandonedCommercial++;
        else if (tile.zone === 'industrial') abandonedIndustrial++;
      }
    }
  }

  // Power advisor
  if (unpoweredBuildings > 0) {
    messages.push({
      name: '电力顾问',
      icon: 'power',
      messages: [`${unpoweredBuildings} 栋建筑缺电，多建发电厂、核电站或清洁能源厂！`],
      priority: unpoweredBuildings > 10 ? 'high' : 'medium',
    });
  }

  // Water advisor
  if (unwateredBuildings > 0) {
    messages.push({
      name: '供水顾问',
      icon: 'water',
      messages: [`${unwateredBuildings} 栋建筑缺水，多建水塔、净水厂、中水厂，或临水建海水淡化厂！`],
      priority: unwateredBuildings > 10 ? 'high' : 'medium',
    });
  }

  // 停车顾问：公共车位缺口（需求含时段曲线，满足率 < 75% 时提醒）
  if (parking && parking.totalDemand > 10 && parking.satisfactionRate < 0.75) {
    const pct = Math.round(parking.satisfactionRate * 100);
    const gap = Math.round(parking.overflow);
    messages.push({
      name: '停车顾问',
      icon: 'parking',
      messages: [
        parking.satisfactionRate < 0.4
          ? `公共车位严重不足（满足率 ${pct}%，约 ${gap} 个车位缺口）：车辆占道违停、绕行寻位并拉低满意度。请在写字楼/商场/公寓 5 格内补建停车楼、立体车库或地下停车场，并确保紧邻道路、通电运营。`
          : `公共车位偏紧（满足率 ${pct}%，约 ${gap} 个车位缺口）：高峰时段容易满位。可在「数据视图 → 停车」图层查看缺口（绿=充足，红=紧缺），就近补建停车场或换乘停车场。`,
      ],
      priority: parking.satisfactionRate < 0.4 ? 'high' : 'medium',
    });
  }

  // Finance advisor
  const netIncome = stats.income - stats.expenses;
  if (netIncome < 0) {
    messages.push({
      name: '财政顾问',
      icon: 'cash',
      messages: [`城市每月赤字 $${Math.abs(netIncome)}，考虑提高税率或削减服务开支。`],
      priority: netIncome < -500 ? 'critical' : 'high',
    });
  }

  // Safety advisor
  if (stats.safety < 40) {
    messages.push({
      name: '治安顾问',
      icon: 'shield',
      messages: ['犯罪率正在上升，多建警察局保护市民。'],
      priority: stats.safety < 20 ? 'critical' : 'high',
    });
  }

  // Health advisor
  if (stats.health < 50) {
    messages.push({
      name: '医疗顾问',
      icon: 'hospital',
      messages: ['医疗服务不足，多建医院改善市民健康。'],
      priority: stats.health < 30 ? 'high' : 'medium',
    });
  }

  // Education advisor
  if (stats.education < 50) {
    messages.push({
      name: '教育顾问',
      icon: 'education',
      messages: ['教育水平偏低，多建学校和大学。'],
      priority: stats.education < 30 ? 'high' : 'medium',
    });
  }

  // Environment advisor
  if (stats.environment < 40) {
    messages.push({
      name: '环境顾问',
      icon: 'environment',
      messages: ['污染偏高，建污水处理厂、回收中心，并多植树、建公园改善环境。'],
      priority: stats.environment < 20 ? 'high' : 'medium',
    });
  }

  // Jobs advisor
  const jobRatio = stats.jobs / (stats.population || 1);
  if (stats.population > 100 && jobRatio < 0.8) {
    messages.push({
      name: '就业顾问',
      icon: 'jobs',
      messages: ['失业率偏高，多规划商业区和工业区。'],
      priority: jobRatio < 0.5 ? 'high' : 'medium',
    });
  }

  // Abandonment advisor (data already collected above)
  if (abandonedBuildings > 0) {
    const details: string[] = [];
    if (abandonedResidential > 0) details.push(`住宅 ${abandonedResidential} 栋`);
    if (abandonedCommercial > 0) details.push(`商业 ${abandonedCommercial} 栋`);
    if (abandonedIndustrial > 0) details.push(`工业 ${abandonedIndustrial} 栋`);
    
    messages.push({
      name: '城市规划顾问',
      icon: 'planning',
      messages: [
        `你的城市有 ${abandonedBuildings} 栋建筑废弃（${details.join('、')}）。`,
        '供给过剩导致建筑空置。',
        '通过发展城市提高需求，或等待自然再开发。'
      ],
      priority: abandonedBuildings > 10 ? 'high' : abandonedBuildings > 5 ? 'medium' : 'low',
    });
  }

  return messages;
}


// Reusable scratch buffers for pollution diffusion and land value auras (avoids per-tick GC)
let pollutionDiffusionScratch = new Float64Array(0);
let landValueAuraScratch = new Float64Array(0);

const WEATHER_HAPPINESS_PENALTY: Partial<Record<Weather, number>> = {
  heatwave: 2,
  storm: 1.5,
  snow: 1,
};

// Main simulation tick
export function simulateTick(state: GameState): GameState {
  // Optimized: shallow clone rows, deep clone tiles only when modified
  const size = state.gridSize;
  const realismConfig = resolveRealismConfig(state.realism);

  // ---------- 统一时钟（§1.1）：1 tick = 15 分钟；old 每日节奏下沉到 L3（tick % 96 === 0） ----------
  const nextTick = (state.tick ?? 0) + 1;
  const isDayTick = nextTick % TICKS_PER_DAY === 0;
  let newYear = state.year;
  let newMonth = state.month;
  let newDay = state.day;
  if (isDayTick) {
    newDay++;
    if (newDay > 30) {
      newDay = 1;
      newMonth++;
    }
    if (newMonth > 12) {
      newMonth = 1;
      newYear++;
    }
  }
  const clock = computeClock(newYear, newMonth, newDay, nextTick, state.clock?.weather);
  const weatherSpeedFactor = realismConfig.features.weather
    ? realismConfig.weatherSpeedFactor[clock.weather]
    : 1;

  // 有路网覆盖时只计算水电半径，避免重算即将被覆盖的四张服务矩阵。
  const useRoadCoverage = realismConfig.features.services &&
    Array.isArray(state.serviceNodes) && state.serviceNodes.length > 0;
  const services = calculateServiceCoverage(state.grid, size, useRoadCoverage);
  if (useRoadCoverage) {
    rebuildServiceCoverage(services, state.serviceNodes, size, realismConfig);
  }

  // 水电总量供需 + 轮流限电/限水（§3.6）
  const utilityResult = realismConfig.features.utilities
    ? applyUtilityRationing(state.grid, size, services, clock, realismConfig)
    : { powerRatio: 1, waterRatio: 1, powerShortage: false, waterShortage: false };

  const prevMetrics = {
    ...createDefaultMetrics(),
    ...(state.realismMetrics ?? {}),
  };
  const telemetry = {
    ...createDefaultTelemetry(),
    ...(state.telemetry ?? {}),
  };
  if (utilityResult.powerShortage || utilityResult.waterShortage) telemetry.power_shortage += 1;
  let monthIncidents = prevMetrics.monthIncidents;
  let monthResponseMinutes = prevMetrics.monthResponseMinutes;
  let monthResponseCount = prevMetrics.monthResponseCount;
  let fireResponsesThisTick = 0;

  // 治安案件结算：canvas 车辆系统上报的「破获 / 嫌疑人逃脱」在这里折算成治安压力与月度统计
  let monthCrimes = prevMetrics.monthCrimes;
  let monthCrimesResolved = prevMetrics.monthCrimesResolved;
  let monthCrimesEscaped = prevMetrics.monthCrimesEscaped;
  let monthCrimeResponseSec = prevMetrics.monthCrimeResponseSec;
  let crimePressure = prevMetrics.crimePressure;
  const crimeOutcomes = drainCrimeOutcomes();
  if (crimeOutcomes.length > 0) {
    const applied = applyCrimeOutcomes(crimeOutcomes, crimePressure);
    crimePressure = applied.pressure;
    monthCrimes += crimeOutcomes.length;
    monthCrimesResolved += applied.resolved;
    monthCrimesEscaped += applied.escaped;
    monthCrimeResponseSec += applied.responseSeconds;
  }

  // 事故结算：救护车处置 / 轻微自清上报，折算成事故压力与月度统计（与治安同构）
  let monthAccidents = prevMetrics.monthAccidents;
  let monthAccidentsHandled = prevMetrics.monthAccidentsHandled;
  let monthAmbulanceSeconds = prevMetrics.monthAmbulanceSeconds;
  let monthAmbulanceCount = prevMetrics.monthAmbulanceCount;
  // 只衰减上日积压的压力，午夜刚结算的事故也应计入本次幸福度。
  let accidentPressure = isDayTick
    ? Math.max(0, prevMetrics.accidentPressure - dailyAccidentPressureDecay())
    : prevMetrics.accidentPressure;
  const accidentOutcomes = drainAccidentOutcomes();
  if (accidentOutcomes.length > 0) {
    const applied = applyAccidentOutcomes(accidentOutcomes, accidentPressure);
    accidentPressure = applied.pressure;
    monthAccidents += applied.total;
    monthAccidentsHandled += applied.handled;
    monthAmbulanceSeconds += applied.responseSeconds;
    monthAmbulanceCount += applied.responseCount;
  }

  const { grid: newGrid, editTile: getModifiableTile } = createGridEdit(state.grid);
  // 日结会更新所有陆地，且建筑升级/合并会直接写入相邻占地。提前隔离这次的整张快照。
  if (isDayTick) {
    for (let y = 0; y < size; y++) {
      newGrid[y] = state.grid[y].map(tile => ({ ...tile, building: { ...tile.building } }));
    }
  }

  // Process all tiles
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const originalTile = state.grid[y][x];
      const originalBuilding = originalTile.building;
      
      // Fast path: skip tiles that definitely won't change
      // Water tiles are completely static
      if (originalBuilding.type === 'water') {
        continue;
      }
      
      // Check what updates this tile needs
      const newPowered = services.power[y][x];
      const newWatered = services.water[y][x];
      const needsPowerWaterUpdate = originalBuilding.powered !== newPowered ||
                                    originalBuilding.watered !== newWatered;
      
      // PERF: Roads and bridges are static unless bulldozed - skip if no utility update needed
      if ((isRoadType(originalBuilding.type) || originalBuilding.type === 'bridge') && !needsPowerWaterUpdate) {
        continue;
      }

      // 日结以外，污染由整点环境层单独写入。孤立占位和失效的人口/岗位仍需清理。
      if (!isDayTick && !needsPowerWaterUpdate && !originalBuilding.onFire &&
          (originalBuilding.constructionProgress ?? 100) >= 100) {
        const type = originalBuilding.type;
        if (type !== 'empty' && originalTile.zone !== 'none') continue;
        if (originalBuilding.population === 0 && originalBuilding.jobs === 0 &&
            (type === 'grass' || type === 'tree' ||
             (type === 'empty' && findBuildingOrigin(newGrid, x, y, size)))) continue;
      }
      
      // Unzoned grass/trees with no pollution change - skip
      if (originalTile.zone === 'none' && 
          (originalBuilding.type === 'grass' || originalBuilding.type === 'tree') &&
          !needsPowerWaterUpdate &&
          originalTile.pollution < 0.01 &&
          (BUILDING_STATS[originalBuilding.type]?.pollution || 0) === 0) {
        continue;
      }
      
      // PERF: Completed service/park buildings with no state changes can skip heavy processing
      // They only need utility updates and pollution decay
      const isCompletedServiceBuilding = originalTile.zone === 'none' && 
          originalBuilding.constructionProgress === 100 &&
          !originalBuilding.onFire &&
          originalBuilding.type !== 'grass' && 
          originalBuilding.type !== 'tree' &&
          originalBuilding.type !== 'empty';
      if (isCompletedServiceBuilding && !needsPowerWaterUpdate && (!isDayTick || originalTile.pollution < 0.01)) {
        if (isDecorBuildingType(originalBuilding.type)) {
          continue;
        }
        const expected = originalBuilding.abandoned
          ? { population: 0, jobs: 0 }
          : computeBuildingWorkforce(originalBuilding.type, originalBuilding.level, newPowered, newWatered);
        if (originalBuilding.jobs === expected.jobs && originalBuilding.population === expected.population) {
          continue;
        }
      }
      
      // Get modifiable tile for this position
      const tile = getModifiableTile(x, y);
      
      // Update utilities
      tile.building.powered = newPowered;
      tile.building.watered = newWatered;

      // Cleanup orphaned 'empty' tiles
      if (tile.building.type === 'empty') {
        const origin = findBuildingOrigin(newGrid, x, y, size);
        if (!origin) {
          tile.building = createBuilding('grass');
          tile.building.powered = newPowered;
          tile.building.watered = newWatered;
        }
      }

      // 每步只施工一次。即使在午夜完工，也等到下次日结才参与升级与废弃。
      const progress = tile.building.constructionProgress ?? 100;
      const underConstruction = progress < 100;
      if (underConstruction) {
        const type = tile.building.type;
        const selfConstructing = tile.zone === 'none'
          ? SELF_CONSTRUCTING_UTILITY_TYPES.has(type)
          : isStarterBuilding(x, y, type);
        if (selfConstructing || (newPowered && newWatered)) {
          tile.building.constructionProgress = Math.min(100, progress + getConstructionSpeed(type));
        }
      } else if (isDayTick && tile.zone !== 'none' && tile.building.type !== 'grass') {
        newGrid[y][x].building = evolveBuilding(newGrid, x, y, services, state.stats.demand);
      }

      // 分区建筑也在完工当步更新人口和岗位。
      if ((tile.zone === 'none' || underConstruction) && !isDecorBuildingType(tile.building.type)) {
        if (isBuildingOperational(tile.building)) {
          const workforce = computeBuildingWorkforce(
            tile.building.type,
            tile.building.level,
            tile.building.powered,
            tile.building.watered
          );
          // 渐进迁入/招工：新建筑人口岗位在约一天内逐步到位；
          // 断水断电时目标下降，居民与企业也随之逐步流失
          tile.building.jobs = approachCount(tile.building.jobs, workforce.jobs, 0.05);
          tile.building.population = approachCount(tile.building.population, workforce.population, 0.035);
        } else if (tile.building.jobs !== 0 || tile.building.population !== 0) {
          tile.building.jobs = 0;
          tile.building.population = 0;
        }
      }

      // Update pollution from buildings（L3 每日排放一次）
      if (isDayTick) {
        const buildingStats = BUILDING_STATS[tile.building.type];
        tile.pollution = Math.max(0, tile.pollution * 0.95 + (buildingStats?.pollution || 0));
      }

      // Fire simulation（实时灭火模型）：每 tick 连续燃烧；真实到场的消防车登记压制力后削减火势
      if (state.disastersEnabled && tile.building.onFire) {
        const progress = tile.building.fireProgress ?? 0;
        const suppression = getFireSuppressionAt(x, y);
        let nextProgress = progress + FIRE_GROWTH_PER_TICK;

        if (suppression > 0) {
          const toughness = fireToughness(getBuildingSize(tile.building.type));
          const effective = suppression * fireCombatEffectiveness(progress) / toughness;
          nextProgress = progress + FIRE_GROWTH_PER_TICK - effective;

          if (nextProgress <= 0) {
            // 消防车把明火扑灭
            tile.building.onFire = false;
            tile.building.fireProgress = 0;
            if (realismConfig.features.services) {
              const resp = computeFireExtinguishChance(
                state.serviceNodes ?? [],
                { x, y, watered: tile.building.watered },
                realismConfig
              );
              if (Number.isFinite(resp.responseMin) && resp.responseMin > 0) {
                monthResponseMinutes += resp.responseMin;
                monthResponseCount += 1;
                fireResponsesThisTick += 1;
              }
            }
          }
        }

        if (tile.building.onFire) {
          if (nextProgress >= 100) {
            tile.building = createBuilding('grass');
            tile.zone = 'none';
          } else {
            tile.building.fireProgress = Math.max(0, nextProgress);
          }
        }
      }

      // Fire spread to adjacent buildings
      // Check if any neighboring tile is on fire and spread with a chance reduced by fire coverage
      if (isDayTick && state.disastersEnabled && !tile.building.onFire &&
          tile.building.type !== 'grass' && tile.building.type !== 'water' &&
          !isRoadType(tile.building.type) && tile.building.type !== 'tree' &&
          tile.building.type !== 'empty' && tile.building.type !== 'bridge' &&
          tile.building.type !== 'rail') {
        // Check 4 adjacent tiles for fires（蔓延概率按风向加权：顺风 ×2 / 侧向 ×1 / 逆风 ×0.4）
        const wind = windVector();
        const adjacentOffsets = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        let adjacentFireWeight = 0;

        for (const [dx, dy] of adjacentOffsets) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
            if (newGrid[ny][nx].building.onFire) {
              // dx/dy 从本格指向火源，蔓延方向从火源指向本格。
              const alongWind = -(dx * wind.x + dy * wind.y);
              adjacentFireWeight += alongWind > 0.3 ? 2 : alongWind < -0.3 ? 0.4 : 1;
            }
          }
        }

        if (adjacentFireWeight > 0) {
          // Base spread chance per weighted adjacent fire: 0.5% per tick
          // Fire coverage significantly reduces spread chance
          const fireCoverage = services.fire[y][x];
          const coverageReduction = fireCoverage / 100; // 0-1 based on coverage (100% coverage = 1)
          const baseSpreadChance = 0.005 * adjacentFireWeight;
          const spreadChance = baseSpreadChance * (1 - coverageReduction * 0.95); // Fire coverage can reduce spread by up to 95%

          if (Math.random() < spreadChance) {
            tile.building.onFire = true;
            tile.building.fireProgress = 0;
          }
        }
      }

      // Random fire start（每日一次判定；分类起火率：建筑类型 × 季节 × 楼龄）
      if (isDayTick && state.disastersEnabled && !tile.building.onFire &&
          tile.building.type !== 'grass' && tile.building.type !== 'water' &&
          !isRoadType(tile.building.type) && tile.building.type !== 'tree' &&
          tile.building.type !== 'empty' &&
          Math.random() < randomFireIgniteChance(tile.building.type, tile.building.age || 0, clock.season)) {
        tile.building.onFire = true;
        tile.building.fireProgress = 0;
        monthIncidents += 1;
      }
    }
  }

  // ===== L3 每日环境/地价基础更新（旧逐日逻辑；每小时风场平流在 L2 处理） =====
  if (isDayTick) {
  // Green amenities and municipal sanitation facilities clean up nearby pollution.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isBuildingOperational(newGrid[y][x].building)) continue;
      const buildingType = newGrid[y][x].building.type;
      const cleanupProfile = getPollutionCleanupProfile(buildingType);
      if (!cleanupProfile) continue;

      const footprint = getBuildingSize(buildingType);
      const minX = Math.max(0, x - cleanupProfile.radius);
      const maxX = Math.min(size - 1, x + footprint.width - 1 + cleanupProfile.radius);
      const minY = Math.max(0, y - cleanupProfile.radius);
      const maxY = Math.min(size - 1, y + footprint.height - 1 + cleanupProfile.radius);

      for (let targetY = minY; targetY <= maxY; targetY++) {
        for (let targetX = minX; targetX <= maxX; targetX++) {
          const dx =
            targetX < x ? x - targetX :
            targetX > x + footprint.width - 1 ? targetX - (x + footprint.width - 1) :
            0;
          const dy =
            targetY < y ? y - targetY :
            targetY > y + footprint.height - 1 ? targetY - (y + footprint.height - 1) :
            0;
          const distance = dx + dy;

          if (distance > cleanupProfile.radius) continue;

          const cleanupAmount = cleanupProfile.strength * (1 - distance / (cleanupProfile.radius + 1));
          if (cleanupAmount <= 0) continue;

          const targetTile = getModifiableTile(targetX, targetY);
          targetTile.pollution = Math.max(0, targetTile.pollution - cleanupAmount);
        }
      }
    }
  }

  // Civic & utility land value auras (parks / clean tech raise land value, power plants depress it)
  const totalCells = size * size;
  if (pollutionDiffusionScratch.length < totalCells) {
    pollutionDiffusionScratch = new Float64Array(totalCells);
  }
  if (landValueAuraScratch.length < totalCells) {
    landValueAuraScratch = new Float64Array(totalCells);
  }
  landValueAuraScratch.fill(0, 0, totalCells);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const building = newGrid[y][x].building;
      if (!isBuildingOperational(building)) continue;
      const aura = LAND_VALUE_AURA[building.type];
      if (!aura) continue;

      const footprint = getBuildingSize(building.type);
      const maxFootX = x + footprint.width - 1;
      const maxFootY = y + footprint.height - 1;
      const minX = Math.max(0, x - aura.radius);
      const maxX = Math.min(size - 1, maxFootX + aura.radius);
      const minY = Math.max(0, y - aura.radius);
      const maxY = Math.min(size - 1, maxFootY + aura.radius);
      const radiusSq = aura.radius * aura.radius;

      for (let ty = minY; ty <= maxY; ty++) {
        for (let tx = minX; tx <= maxX; tx++) {
          const dx = tx < x ? x - tx : tx > maxFootX ? tx - maxFootX : 0;
          const dy = ty < y ? y - ty : ty > maxFootY ? ty - maxFootY : 0;
          if (dx * dx + dy * dy > radiusSq) continue;
          landValueAuraScratch[ty * size + tx] += aura.bonus;
        }
      }
    }
  }

  // Mass-conserving pollution diffusion (4% shared with each non-water orthogonal neighbor).
  // This turns isolated factory point-sources into real plumes that sanitation facilities can clean.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      if (newGrid[y][x].building.type === 'water') {
        pollutionDiffusionScratch[idx] = 0;
        continue;
      }

      const selfP = newGrid[y][x].pollution;
      let neighborSum = 0;
      let validNeighbors = 0;

      if (x > 0 && newGrid[y][x - 1].building.type !== 'water') {
        neighborSum += newGrid[y][x - 1].pollution;
        validNeighbors++;
      }
      if (x < size - 1 && newGrid[y][x + 1].building.type !== 'water') {
        neighborSum += newGrid[y][x + 1].pollution;
        validNeighbors++;
      }
      if (y > 0 && newGrid[y - 1][x].building.type !== 'water') {
        neighborSum += newGrid[y - 1][x].pollution;
        validNeighbors++;
      }
      if (y < size - 1 && newGrid[y + 1][x].building.type !== 'water') {
        neighborSum += newGrid[y + 1][x].pollution;
        validNeighbors++;
      }

      pollutionDiffusionScratch[idx] = selfP * (1 - 0.04 * validNeighbors) + neighborSum * 0.04;
    }
  }

  // Apply diffused pollution and gradually adjust land value toward environmental conditions
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const currentTile = newGrid[y][x];

      if (currentTile.building.type === 'water') {
        if (currentTile.pollution > 0) {
          getModifiableTile(x, y).pollution = 0;
        }
        continue;
      }

      const nextPollution = pollutionDiffusionScratch[idx];
      const serviceAvg = (
        services.police[y][x] + services.fire[y][x] +
        services.health[y][x] + services.education[y][x]
      ) * 0.25;
      const auraBonus = Math.max(-18, Math.min(22, landValueAuraScratch[idx]));
      const targetLandValue = Math.max(10, Math.min(90,
        50 - Math.min(32, nextPollution * 1.1) + serviceAvg * 0.1 + auraBonus
      ));
      const nextLandValue = Math.round(currentTile.landValue + (targetLandValue - currentTile.landValue) * 0.08);

      if (Math.abs(currentTile.pollution - nextPollution) > 0.05 || nextLandValue !== currentTile.landValue) {
        const mutableTile = getModifiableTile(x, y);
        mutableTile.pollution = Math.max(0, nextPollution);
        mutableTile.landValue = nextLandValue;
      }
    }
  }

  // 装饰元素对周边地价产生温和加成（逐步提升，有上限）
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const buildingType = newGrid[y][x].building.type;
      if (!DECOR_LAND_VALUE_TYPES.has(buildingType) || !isDecorBuildingType(buildingType)) continue;

      const definition = DECOR_BY_TYPE[buildingType];
      const landValueBonus = BUILDING_STATS[buildingType]?.landValue ?? 0;
      if (landValueBonus <= 0) continue;

      const footprint = getBuildingSize(buildingType);
      const radius = definition.category === 'street' || definition.category === 'fence' ? 1 : 2;
      const targetLandValue = Math.min(90, 50 + landValueBonus);
      const minX = Math.max(0, x - radius);
      const maxX = Math.min(size - 1, x + footprint.width - 1 + radius);
      const minY = Math.max(0, y - radius);
      const maxY = Math.min(size - 1, y + footprint.height - 1 + radius);

      for (let targetY = minY; targetY <= maxY; targetY++) {
        for (let targetX = minX; targetX <= maxX; targetX++) {
          const dx =
            targetX < x ? x - targetX :
            targetX > x + footprint.width - 1 ? targetX - (x + footprint.width - 1) :
            0;
          const dy =
            targetY < y ? y - targetY :
            targetY > y + footprint.height - 1 ? targetY - (y + footprint.height - 1) :
            0;
          const distance = dx + dy;
          if (distance > radius) continue;

          const currentTile = newGrid[targetY][targetX];
          if (currentTile.building.type === 'water') continue;
          if (currentTile.landValue >= targetLandValue) continue;

          const boost = 0.25 * (1 - distance / (radius + 1));
          if (boost <= 0) continue;
          const targetTile = getModifiableTile(targetX, targetY);
          targetTile.landValue = Math.min(targetLandValue, targetTile.landValue + boost);
        }
      }
    }
  }

  } // end isDayTick (legacy daily environment / land value diffusion)

  // Update budget costs
  const newBudget = updateBudgetCosts(newGrid, state.budget);

  // Gradually move effectiveTaxRate toward taxRate
  // This creates a lagging effect so tax changes don't immediately impact demand
  // Rate of change: 3% of difference per tick, so large changes take ~50-80 ticks (~2-3 game days)
  const taxRateDiff = state.taxRate - state.effectiveTaxRate;
  // 1 tick = 15 分钟：税率滞后按日收敛，避免 96 倍速下的瞬变
  const newEffectiveTaxRate = isDayTick
    ? state.effectiveTaxRate + taxRateDiff * 0.1
    : state.effectiveTaxRate;

  // Calculate stats (using lagged effectiveTaxRate for demand calculations)
  const newStats = calculateStats(newGrid, size, newBudget, state.taxRate, newEffectiveTaxRate, services, crimePressure);
  newStats.money = INFINITE_MONEY; // 无限金币：资金恒定为无限

  // Smooth demand to prevent flickering in large cities
  // Rate of change: 12% of difference per tick, so changes stabilize in ~20-30 ticks (~1 game day)
  // This is faster than tax rate smoothing (3%) to stay responsive, but slow enough to eliminate flicker
  const prevDemand = state.stats.demand;
  if (prevDemand) {
    const smoothingFactor = 0.12;
    newStats.demand.residential = prevDemand.residential + (newStats.demand.residential - prevDemand.residential) * smoothingFactor;
    newStats.demand.commercial = prevDemand.commercial + (newStats.demand.commercial - prevDemand.commercial) * smoothingFactor;
    newStats.demand.industrial = prevDemand.industrial + (newStats.demand.industrial - prevDemand.industrial) * smoothingFactor;
  }

  // ============================================================
  // 写实化分层调度（ISOCITY_REALISM_PLAN.md §1.2 / §1.3）
  // ============================================================

  // ---------- L1 停车层（每 tick）：车位供给 / 占用率 / 寻位时间 / P+R 覆盖 ----------
  // 先于交通层运行：目的地停车寻位时间与换乘覆盖会进入出行方式选择
  const parkingResult = runParkingLayer(state, newGrid, size, clock, realismConfig);
  const newParkingState = parkingResult.state;

  // ---------- L1 交通（每 tick）：推进旧 trip → 到达 → 生成新 trip → 新 flow/speed ----------
  const trafficResult = runTrafficLayer(state, newGrid, clock, realismConfig, parkingResult);
  const newRoadStates = realismConfig.features.traffic ? trafficResult.roadStates : {};
  const newTrips = realismConfig.features.traffic ? trafficResult.trips : [];
  telemetry.trip_generated += trafficResult.generatedGroups;
  telemetry.congestion_overflow += trafficResult.overflowCount;
  telemetry.incident_response_time += fireResponsesThisTick;

  // 交通层关闭时清理旧的拥堵着色
  if (!realismConfig.features.traffic) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const tile = newGrid[y]?.[x];
        if (tile && tile.traffic !== 0 && (isCarRoadType(tile.building.type) || tile.building.type === 'bridge')) {
          getModifiableTile(x, y).traffic = 0;
        }
      }
    }
  }

  // 把停车压力写回建筑地块（供「停车压力」图层与检查器读取；无需求/非停车场不写入）
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const flat = y * size + x;
      const rawStress = parkingResult.stress[flat];
      if (rawStress < 0) continue;
      const rounded = Math.round(rawStress * 100) / 100;
      const baseTile = newGrid[y]?.[x];
      if (!baseTile) continue;
      const prevStress = baseTile.sim?.parkingStress;
      if (prevStress !== undefined && Math.abs(prevStress - rounded) < 0.01) continue;
      const tile = getModifiableTile(x, y);
      const prevSim = tile.sim;
      tile.sim = {
        accessibility: prevSim?.accessibility ?? 0,
        landValue: prevSim?.landValue ?? tile.landValue,
        noise: prevSim?.noise ?? 0,
        pollution: prevSim?.pollution ?? tile.pollution,
        developScore: prevSim?.developScore ?? 0,
        parkingStress: rounded,
      };
    }
  }

  // 把拥堵比写回道路地块（供图层与检查器读取）
  for (const key of Object.keys(newRoadStates)) {
    const comma = key.indexOf(',');
    const rx = parseInt(key.slice(0, comma), 10);
    const ry = parseInt(key.slice(comma + 1), 10);
    if (!(rx >= 0 && rx < size && ry >= 0 && ry < size)) continue;
    const st = newRoadStates[key];
    const traffic = st.capacity > 0 ? Math.min(2, st.flow / st.capacity) : 0;
    if (newGrid[ry][rx].traffic !== traffic) getModifiableTile(rx, ry).traffic = traffic;
  }

  // ---------- L2 环境与设施（每 4 tick = 1 小时） ----------
  let newServiceNodes = Array.isArray(state.serviceNodes) ? state.serviceNodes : [];
  if (clock.tick % 4 === 0) {
    if (realismConfig.features.services) {
      newServiceNodes = computeServiceNodes(newGrid, size, newRoadStates, clock, realismConfig);
      rebuildServiceCoverage(services, newServiceNodes, size, realismConfig);
      for (const node of newServiceNodes) {
        if ((node.eta ?? 1) < 0.999) telemetry.service_overload += 1;
      }
    } else {
      newServiceNodes = [];
    }

    if (realismConfig.features.environment) {
      const env = runEnvironmentLayer(newGrid, size, newRoadStates, clock, realismConfig);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const flat = y * size + x;
          const baseTile = newGrid[y][x];
          if (!baseTile || baseTile.building.type === 'water') continue;
          const nextNoise = Math.max(0, Math.min(100, Math.round(env.noise[flat])));
          const delta = env.pollutionDelta[flat];
          const curNoise = baseTile.sim?.noise ?? -1;
          const nextPollution = Math.max(0, Math.min(100, baseTile.pollution + delta));
          if (nextNoise === curNoise && Math.abs(delta) < 0.01) continue;
          const tile = getModifiableTile(x, y);
          tile.pollution = nextPollution;
          const prevSim = tile.sim;
          tile.sim = {
            accessibility: prevSim?.accessibility ?? 0,
            landValue: tile.landValue,
            noise: nextNoise,
            pollution: nextPollution,
            developScore: prevSim?.developScore ?? 0,
          };
        }
      }
    }
  }

  // 治安压力每日自然回落：治安覆盖率越高，市民安全感恢复越快
  if (isDayTick && crimePressure > 0) {
    crimePressure = Math.max(0, crimePressure - dailyCrimePressureDecay(calculateAverageCoverage(services.police)));
  }

  // 公共交通日均客流：本 tick 到达客流 × 96 折算为日客流估计，再随 tick 指数平滑，避免单 tick 抖动
  const prevRidership = prevMetrics.transitDailyRidership ?? { bus: 0, metro: 0, rail: 0, high_speed: 0 };
  const smoothRidership = (kind: keyof typeof prevRidership): number => {
    const perTick = trafficResult.arrivedByKind[kind] ?? 0;
    const target = Math.min(9_999_999, perTick * TICKS_PER_DAY);
    const prev = prevRidership[kind] ?? 0;
    return Math.round(prev + (target - prev) * 0.08);
  };
  const transitDailyRidership = {
    bus: smoothRidership('bus'),
    metro: smoothRidership('metro'),
    rail: smoothRidership('rail'),
    high_speed: smoothRidership('high_speed'),
  };

  // 聚合指标
  const metrics = {
    ...prevMetrics,
    peakCongestion: Math.round(trafficResult.peakCongestion * 1000) / 1000,
    powerRatio: Math.round(utilityResult.powerRatio * 1000) / 1000,
    waterRatio: Math.round(utilityResult.waterRatio * 1000) / 1000,
    lastTripCount: newTrips.length,
    avgCommuteMin:
      trafficResult.avgArrivedCommuteMin !== null
        ? Math.round((prevMetrics.avgCommuteMin * 0.8 + trafficResult.avgArrivedCommuteMin * 0.2) * 10) / 10
        : prevMetrics.avgCommuteMin,
    monthIncidents,
    monthResponseMinutes,
    monthResponseCount,
    monthCrimes,
    monthCrimesResolved,
    monthCrimesEscaped,
    monthCrimeResponseSec: Math.round(monthCrimeResponseSec * 10) / 10,
    crimePressure: Math.round(crimePressure * 10) / 10,
    monthAccidents,
    monthAccidentsHandled,
    monthAmbulanceSeconds,
    monthAmbulanceCount,
    accidentPressure: Math.round(accidentPressure * 10) / 10,
    parkingSatisfactionRate: newParkingState.satisfactionRate,
    parkingDemand: newParkingState.totalDemand,
    parkingCapacity: newParkingState.totalCapacity,
    parkingOccupied: newParkingState.totalOccupied,
    parkingOverflow: newParkingState.overflow,
    parkingSearchMinutes: newParkingState.avgSearchMinutes,
    transitDailyRidership,
  };

  // ---------- L3 土地与经济（每日） ----------
  let newDevQueue: DevApplication[] = Array.isArray(state.devQueue) ? state.devQueue : [];
  let newSatisfaction = Array.isArray(state.satisfaction) ? state.satisfaction : [];
  let newYearbook: YearbookEntry[] = Array.isArray(state.yearbook) ? state.yearbook : [];

  if (isDayTick) {
    const urban = computeUrbanLayer(state, newGrid, size, services, newRoadStates, realismConfig);

    let accSum = 0;
    let accCount = 0;
    let noiseSum = 0;
    let noiseCount = 0;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const flat = y * size + x;
        const baseTile = newGrid[y][x];
        if (!baseTile || baseTile.building.type === 'water') continue;
        const tile = getModifiableTile(x, y);
        const nextLand = Math.max(
          realismConfig.landValueMin,
          Math.min(realismConfig.landValueMax, Math.round(urban.landValues[flat]))
        );
        tile.landValue = nextLand;
        const prevSim = tile.sim;
        tile.sim = {
          accessibility: Math.round(urban.accessibilities[flat]),
          landValue: nextLand,
          noise: prevSim?.noise ?? 0,
          pollution: tile.pollution,
          developScore: Math.round(urban.developScores[flat]),
        };
        if (tile.building.type !== 'water') {
          accSum += urban.accessibilities[flat];
          accCount++;
          noiseSum += prevSim?.noise ?? 0;
          noiseCount++;
        }
      }
    }
    metrics.avgAccessibility = accCount > 0 ? Math.round((accSum / accCount) * 10) / 10 : 0;
    metrics.avgNoise = noiseCount > 0 ? Math.round((noiseSum / noiseCount) * 10) / 10 : 0;

    // 开发申请队列（§3.4）：按 S_i 排序、每日批准上限 K_day
    if (realismConfig.features.development) {
      newDevQueue = processDevelopmentQueue(
        newGrid,
        size,
        services,
        urban.developScores,
        clock,
        realismConfig,
        telemetry
      );
    } else {
      newDevQueue = [];
    }

    // 空间化满意度（§3.5）
    if (realismConfig.features.satisfaction) {
      const sat = computeSatisfaction(newGrid, size, services, newServiceNodes, metrics, realismConfig);
      newSatisfaction = sat.list;
      if (sat.totalPopulation > 0) {
        newStats.happiness = Math.round(sat.citySatisfaction);
      }
      telemetry.satisfaction_snapshot += 1;
    } else {
      newSatisfaction = [];
    }

    // 周结入账（保留旧语义；无限金币下余额不变）
    if (newDay % 7 === 0) {
      newStats.money = receiveMoney(newStats.money, Math.floor((newStats.income - newStats.expenses) / 4));
    }

    if (metrics.lastMonthPopulation === 0) {
      metrics.lastMonthPopulation = newStats.population;
    }
  }

  // 空间满意度只替换基础值。普通步、日结与年鉴共用一次扣分结果。
  const weatherPenalty = realismConfig.features.weather ? (WEATHER_HAPPINESS_PENALTY[clock.weather] ?? 0) : 0;
  newStats.happiness = Math.max(0, Math.min(100,
    newStats.happiness - weatherPenalty
    - crimePressure * CRIME_PRESSURE_HAPPINESS_FACTOR
    - accidentPressure * ACCIDENT_PRESSURE_HAPPINESS_FACTOR
  ));

  // 月度年鉴（L4：每月首日）
  if (isDayTick && newDay === 1) {
    let polSum = 0;
    let polCount = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const tile = newGrid[y][x];
        if (!tile || tile.building.type === 'water') continue;
        polSum += tile.pollution;
        polCount++;
      }
    }
    const meanPollution = polCount > 0 ? polSum / polCount : 0;
    const airQuality = Math.max(0, Math.min(100, Math.round(100 - meanPollution * 1.8)));
    const prevMonth = newMonth === 1 ? 12 : newMonth - 1;
    const prevYear = newMonth === 1 ? newYear - 1 : newYear;
    const popNow = newStats.population;
    const lastPop = metrics.lastMonthPopulation;
    const delta = popNow - lastPop;
    const entry: YearbookEntry = {
      year: prevYear,
      month: prevMonth,
      avgCommuteMin: metrics.avgCommuteMin,
      airQuality,
      incidents: metrics.monthIncidents,
      avgResponseMin:
        metrics.monthResponseCount > 0
          ? Math.round((metrics.monthResponseMinutes / metrics.monthResponseCount) * 10) / 10
          : 0,
      inMigration: Math.max(0, delta),
      outMigration: Math.max(0, -delta),
      population: popNow,
      peakCongestion: metrics.peakCongestion,
      satisfaction: Math.round(newStats.happiness),
      powerRatio: metrics.powerRatio,
      waterRatio: metrics.waterRatio,
      crimes: metrics.monthCrimes,
      crimesResolved: metrics.monthCrimesResolved,
      accidents: metrics.monthAccidents,
      accidentsHandled: metrics.monthAccidentsHandled,
      avgAmbulanceSeconds: metrics.monthAmbulanceCount > 0
        ? metrics.monthAmbulanceSeconds / metrics.monthAmbulanceCount
        : undefined,
    };
    newYearbook = [...newYearbook, entry];
    while (newYearbook.length > 120) newYearbook.shift();
    metrics.lastMonthPopulation = popNow;
    metrics.monthIncidents = 0;
    metrics.monthResponseMinutes = 0;
    metrics.monthResponseCount = 0;
    metrics.monthCrimes = 0;
    metrics.monthCrimesResolved = 0;
    metrics.monthAccidents = 0;
    metrics.monthAccidentsHandled = 0;
    metrics.monthAmbulanceSeconds = 0;
    metrics.monthAmbulanceCount = 0;
    metrics.monthCrimesEscaped = 0;
    metrics.monthCrimeResponseSec = 0;
  }
  newStats.money = INFINITE_MONEY;

  // Generate advisor messages
  const advisorMessages = generateAdvisorMessages(newStats, services, newGrid, newParkingState);

  // Keep existing notifications
  const newNotifications = [...state.notifications];
  while (newNotifications.length > 10) {
    newNotifications.pop();
  }

  // Update history quarterly（季度采样：每季首日）
  const history = [...state.history];
  if (isDayTick && newDay === 1 && newMonth % 3 === 0) {
    history.push({
      year: newYear,
      month: newMonth,
      population: newStats.population,
      money: newStats.money,
      happiness: newStats.happiness,
    });
    while (history.length > 100) {
      history.shift();
    }
  }

  return {
    ...state,
    grid: newGrid,
    year: newYear,
    month: newMonth,
    day: newDay,
    hour: clock.hour,
    tick: nextTick,
    effectiveTaxRate: newEffectiveTaxRate,
    stats: newStats,
    budget: newBudget,
    services,
    advisorMessages,
    notifications: newNotifications,
    history,
    // 写实层
    clock,
    roadStates: newRoadStates,
    serviceNodes: newServiceNodes,
    trips: newTrips,
    devQueue: newDevQueue,
    satisfaction: newSatisfaction,
    yearbook: newYearbook,
    realismMetrics: metrics,
    telemetry,
    parking: newParkingState,
  };
}

/**
 * L3 开发申请队列（§3.4）
 * 每天按 S_i 降序为分区空地生成申请，检查路网/水电/占地准入条件，
 * 前 K_day 个可行的申请落地建造；其余保留排队或标记拒绝原因（供地块检查器展示）。
 * 队列上限 devQueueLimit，按评分淘汰末位。
 */
function processDevelopmentQueue(
  grid: Tile[][],
  size: number,
  services: ServiceCoverage,
  developScores: Float32Array,
  clock: GameState['clock'],
  config: RealismConfig,
  telemetry: GameState['telemetry']
): DevApplication[] {
  void clock;
  interface Candidate {
    x: number;
    y: number;
    zone: ZoneType;
    building: BuildingType;
    score: number;
  }
  const candidates: Candidate[] = [];
  for (let y = 0; y < size; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < size; x++) {
      const tile = row[x];
      if (!tile || tile.zone === 'none') continue;
      const type = tile.building.type;
      if (type !== 'grass' && type !== 'tree') continue;
      const zone = tile.zone;
      const list = zone === 'residential' ? RESIDENTIAL_BUILDINGS :
        zone === 'commercial' ? COMMERCIAL_BUILDINGS : INDUSTRIAL_BUILDINGS;
      const building = list[0];
      if (!building) continue;
      candidates.push({
        x,
        y,
        zone,
        building,
        score: developScores[y * size + x] ?? 0,
      });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const limit = Math.max(0, Math.min(config.devQueueLimit, candidates.length));
  const apps: DevApplication[] = [];
  let approved = 0;
  const approvalsPerDay = Math.max(0, config.devApprovalsPerDay);

  for (let i = 0; i < limit; i++) {
    const c = candidates[i];
    const blockers: string[] = [];

    if (!hasRoadAccess(grid, c.x, c.y, size, 8, c.zone !== 'industrial')) {
      blockers.push('没有道路连接');
    } else {
      const starter = isStarterBuilding(c.x, c.y, c.building);
      if (!starter && !services.power[c.y][c.x]) blockers.push('没有电力');
      if (!starter && !services.water[c.y][c.x]) blockers.push('没有供水');
      const sz = getBuildingSize(c.building);
      if (!canSpawnMultiTileBuilding(grid, c.x, c.y, sz.width, sz.height, c.zone, size)) {
        blockers.push('占地被阻挡');
      }
    }

    if (blockers.length > 0) {
      apps.push({
        tileX: c.x,
        tileY: c.y,
        zone: c.zone,
        building: c.building,
        score: Math.round(c.score),
        status: 'rejected',
        rejectReason: blockers.join('；'),
      });
      telemetry.dev_rejected += 1;
      continue;
    }

    if (c.score <= config.devMinScore) {
      apps.push({
        tileX: c.x,
        tileY: c.y,
        zone: c.zone,
        building: c.building,
        score: Math.round(c.score),
        status: 'rejected',
        rejectReason: '预期收益不足',
      });
      telemetry.dev_rejected += 1;
      continue;
    }

    if (approved >= approvalsPerDay) {
      apps.push({
        tileX: c.x,
        tileY: c.y,
        zone: c.zone,
        building: c.building,
        score: Math.round(c.score),
        status: 'queued',
      });
      continue;
    }

    // 批准后从 0 开工，下一步开始累计施工进度。
    applyBuildingFootprint(grid, c.x, c.y, c.building, c.zone, 1, services);
    apps.push({
      tileX: c.x,
      tileY: c.y,
      zone: c.zone,
      building: c.building,
      score: Math.round(c.score),
      status: 'built',
    });
    approved += 1;
    telemetry.dev_approved += 1;
    // 新地块覆盖范围内可能包含队列后面的申请点；后续循环会通过 canSpawn 检测并拒绝
  }

  return apps;
}

// Building sizes for multi-tile buildings (width x height)
const BUILDING_SIZES: Partial<Record<BuildingType, { width: number; height: number }>> = {
  power_plant: { width: 2, height: 2 },
  hospital: { width: 2, height: 2 },
  school: { width: 2, height: 2 },
  stadium: { width: 3, height: 3 },
  museum: { width: 3, height: 3 },
  university: { width: 3, height: 3 },
  airport: { width: 4, height: 4 },
  space_program: { width: 3, height: 3 },
  park_large: { width: 3, height: 3 },
  mansion: { width: 2, height: 2 },
  apartment_low: { width: 2, height: 2 },
  apartment_high: { width: 2, height: 2 },
  office_low: { width: 2, height: 2 },
  office_high: { width: 2, height: 2 },
  mall: { width: 3, height: 3 },
  // Industrial buildings - small is 1x1, medium is 2x2, large is 3x3
  factory_medium: { width: 2, height: 2 },
  factory_large: { width: 3, height: 3 },
  warehouse: { width: 2, height: 2 },
  city_hall: { width: 2, height: 2 },
  amusement_park: { width: 4, height: 4 },
  // Parks (new sprite sheet)
  playground_large: { width: 2, height: 2 },
  baseball_field_small: { width: 2, height: 2 },
  football_field: { width: 2, height: 2 },
  baseball_stadium: { width: 3, height: 3 },
  mini_golf_course: { width: 2, height: 2 },
  go_kart_track: { width: 2, height: 2 },
  amphitheater: { width: 2, height: 2 },
  greenhouse_garden: { width: 2, height: 2 },
  marina_docks_small: { width: 2, height: 2 },
  roller_coaster_small: { width: 2, height: 2 },
  mountain_lodge: { width: 2, height: 2 },
  mountain_trailhead: { width: 3, height: 3 },
  // Transportation
  rail_station: { width: 2, height: 2 },
  // Services-2 sheet buildings with 2x2 footprints
  nuclear_plant: { width: 2, height: 2 },
  future_city: { width: 2, height: 2 },
  industrial_complex: { width: 2, height: 2 },
  chemical_plant: { width: 2, height: 2 },
  eco_factory: { width: 2, height: 2 },
  military_base: { width: 2, height: 2 },
  army_barracks: { width: 2, height: 2 },
  tank_factory: { width: 2, height: 2 },
  military_airport: { width: 2, height: 2 },
  shield_dome: { width: 2, height: 2 },
  high_tech_complex: { width: 2, height: 2 },
  // 装饰元素中的多格类型（如 2x2 音乐喷泉）
  ...Object.fromEntries(
    DECOR_DEFINITION_LIST
      .filter((definition) => definition.size > 1)
      .map((definition) => [definition.type, { width: definition.size, height: definition.size }])
  ) as Partial<Record<BuildingType, { width: number; height: number }>>,
  // 摩天大楼、地标、农田和各类可独立建造的设施。
  ...LANDMARK_BUILDING_SIZES,
};

// Get the size of a building (how many tiles it spans)
export function getBuildingSize(buildingType: BuildingType): { width: number; height: number } {
  return BUILDING_SIZES[buildingType] || { width: 1, height: 1 };
}

// 每步的施工百分比。单格需要 4 步，工期按占地面积的平方根增长。
function getConstructionSpeed(buildingType: BuildingType): number {
  const { width, height } = getBuildingSize(buildingType);
  const steps = Math.ceil(4 * Math.sqrt(width * height));
  // 向上保留两位小数，避免 3×3 建筑第 12 步停在 99.999…%。
  return Math.ceil(10000 / steps) / 100;
}

// Check if a multi-tile building can be placed at the given position
function canPlaceMultiTileBuilding(
  grid: Tile[][],
  x: number,
  y: number,
  width: number,
  height: number,
  gridSize: number
): boolean {
  // Check bounds
  if (x + width > gridSize || y + height > gridSize) {
    return false;
  }

  // Check all tiles are available (grass or tree only - not water, roads, or existing buildings)
  // NOTE: 'empty' tiles are placeholders from multi-tile buildings, so we can't build on them
  // without first bulldozing the entire parent building
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const tile = grid[y + dy]?.[x + dx];
      if (!tile) return false;
      // Can only build on grass or trees - roads must be bulldozed first
      if (tile.building.type !== 'grass' && tile.building.type !== 'tree') {
        return false;
      }
    }
  }

  return true;
}

// Footprint helpers for organic growth and merging
// IMPORTANT: Only allow consolidation of truly empty land (grass, tree).
// Do NOT include 'empty' tiles - those are placeholders for existing multi-tile buildings!
// Including 'empty' would allow buildings to overlap with each other during evolution.
const MERGEABLE_TILE_TYPES = new Set<BuildingType>(['grass', 'tree']);

// Small buildings that can be consolidated into larger ones when demand is high
const CONSOLIDATABLE_BUILDINGS: Record<ZoneType, Set<BuildingType>> = {
  residential: new Set(['house_small', 'house_medium']),
  commercial: new Set(['shop_small', 'shop_medium']),
  industrial: new Set(['factory_small']),
  none: new Set(),
};

function isMergeableZoneTile(
  tile: Tile, 
  zone: ZoneType, 
  excludeTile?: { x: number; y: number },
  allowBuildingConsolidation?: boolean
): boolean {
  // The tile being upgraded is always considered mergeable (it's the source of the evolution)
  if (excludeTile && tile.x === excludeTile.x && tile.y === excludeTile.y) {
    return tile.zone === zone && !tile.building.onFire && 
           tile.building.type !== 'water' && !isPathTile(tile.building.type);
  }
  
  if (tile.zone !== zone) return false;
  if (tile.building.onFire) return false;
  if (tile.building.type === 'water' || isPathTile(tile.building.type) || tile.building.type === 'bridge') return false;
  
  // Always allow merging grass and trees - truly unoccupied tiles
  if (MERGEABLE_TILE_TYPES.has(tile.building.type)) {
    return true;
  }
  
  // When demand is high, allow consolidating small buildings into larger ones
  // This enables developed areas to densify without requiring empty land
  if (allowBuildingConsolidation && CONSOLIDATABLE_BUILDINGS[zone]?.has(tile.building.type)) {
    return true;
  }
  
  // 'empty' tiles are placeholders for multi-tile buildings and must NOT be merged
  return false;
}

function footprintAvailable(
  grid: Tile[][],
  originX: number,
  originY: number,
  width: number,
  height: number,
  zone: ZoneType,
  gridSize: number,
  excludeTile?: { x: number; y: number },
  allowBuildingConsolidation?: boolean
): boolean {
  if (originX < 0 || originY < 0 || originX + width > gridSize || originY + height > gridSize) {
    return false;
  }

  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const tile = grid[originY + dy][originX + dx];
      if (!isMergeableZoneTile(tile, zone, excludeTile, allowBuildingConsolidation)) {
        return false;
      }
    }
  }
  return true;
}

function scoreFootprint(grid: Tile[][], originX: number, originY: number, width: number, height: number, gridSize: number): number {
  // Prefer footprints that touch roads for access
  let roadScore = 0;
  const offsets = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const gx = originX + dx;
      const gy = originY + dy;
      for (const [ox, oy] of offsets) {
        const nx = gx + ox;
        const ny = gy + oy;
        if (nx >= 0 && ny >= 0 && nx < gridSize && ny < gridSize) {
          const adjacentType = grid[ny][nx].building.type;
          if (isCarRoadType(adjacentType) || adjacentType === 'bridge') {
            roadScore++;
          }
        }
      }
    }
  }

  // Smaller footprints and more road contacts rank higher
  return roadScore - width * height * 0.25;
}

function findFootprintIncludingTile(
  grid: Tile[][],
  x: number,
  y: number,
  width: number,
  height: number,
  zone: ZoneType,
  gridSize: number,
  allowBuildingConsolidation?: boolean
): { originX: number; originY: number } | null {
  const candidates: { originX: number; originY: number; score: number }[] = [];
  // The tile at (x, y) is the one being upgraded, so it should be excluded from the "can't merge existing buildings" check
  const excludeTile = { x, y };

  for (let oy = y - (height - 1); oy <= y; oy++) {
    for (let ox = x - (width - 1); ox <= x; ox++) {
      if (!footprintAvailable(grid, ox, oy, width, height, zone, gridSize, excludeTile, allowBuildingConsolidation)) continue;
      if (x < ox || x >= ox + width || y < oy || y >= oy + height) continue;

      const score = scoreFootprint(grid, ox, oy, width, height, gridSize);
      candidates.push({ originX: ox, originY: oy, score });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return { originX: candidates[0].originX, originY: candidates[0].originY };
}

function applyBuildingFootprint(
  grid: Tile[][],
  originX: number,
  originY: number,
  buildingType: BuildingType,
  zone: ZoneType,
  level: number,
  services?: ServiceCoverage,
  style?: string
): Building {
  const size = getBuildingSize(buildingType);
  const stats = BUILDING_STATS[buildingType] || { maxPop: 0, maxJobs: 0, pollution: 0, landValue: 0 };

  for (let dy = 0; dy < size.height; dy++) {
    for (let dx = 0; dx < size.width; dx++) {
      const cell = grid[originY + dy][originX + dx];
      if (dx === 0 && dy === 0) {
        cell.building = createBuilding(buildingType);
        if (style) {
          cell.building.style = style;
        }
        cell.building.level = level;
        cell.building.age = 0;
        if (services) {
          cell.building.powered = services.power[originY + dy][originX + dx];
          cell.building.watered = services.water[originY + dy][originX + dx];
        }
      } else {
        cell.building = createBuilding('empty');
        cell.building.level = 0;
      }
      cell.zone = zone;
      cell.pollution = dx === 0 && dy === 0 ? stats.pollution : 0;
    }
  }

  return grid[originY][originX].building;
}

// 每个操作只复制一次外层数组，首次写入时再复制对应行和地块。旧地图由撤销栈保留。
function createGridEdit(original: Tile[][]) {
  const grid = original.slice();
  function editTile(x: number, y: number): Tile {
    if (grid[y] === original[y]) grid[y] = original[y].slice();
    const tile = grid[y][x];
    if (tile === original[y][x]) {
      grid[y][x] = { ...tile, building: { ...tile.building } };
    }
    return grid[y][x];
  }
  return { grid, editTile };
}

// 一次框选共享同一份可写地图。保持原先先 x 后 y 的处理顺序，资金不足时结果也一致。
export function placeZoneArea(
  state: GameState,
  start: TileCoord,
  end: TileCoord,
  zone: ZoneType,
  costPerTile = 0
): GameState {
  const { grid, editTile } = createGridEdit(state.grid);
  const minX = Math.max(0, Math.min(start.x, end.x));
  const maxX = Math.min(state.gridSize - 1, Math.max(start.x, end.x));
  const minY = Math.max(0, Math.min(start.y, end.y));
  const maxY = Math.min(state.gridSize - 1, Math.max(start.y, end.y));
  let money = state.stats.money;
  let changed = false;

  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      if (costPerTile > 0 && !canAffordMoney(money, costPerTile)) break;
      const tile = grid[y]?.[x];
      if (!tile || tile.zone === zone || tile.building.type === 'water') continue;

      if (zone === 'none') {
        // 选中任意占位格都要清除整栋分区建筑，哪怕其余部分在框选范围外。
        const origin = findBuildingOrigin(grid, x, y, state.gridSize);
        const left = origin?.originX ?? x;
        const top = origin?.originY ?? y;
        const size = origin ? getBuildingSize(origin.buildingType) : { width: 1, height: 1 };
        for (let cy = top; cy < top + size.height && cy < state.gridSize; cy++) {
          for (let cx = left; cx < left + size.width && cx < state.gridSize; cx++) {
            const cleared = editTile(cx, cy);
            cleared.building = createBuilding('grass');
            cleared.zone = 'none';
          }
        }
      } else {
        const type = tile.building.type;
        if (type !== 'grass' && type !== 'tree' && !isPathTile(type)) continue;
        editTile(x, y).zone = zone;
      }
      changed = true;
      if (costPerTile > 0) money = spendMoney(money, costPerTile);
    }
  }
  if (!changed) return state;
  const stats = money === state.stats.money ? state.stats : { ...state.stats, money };
  return { ...state, grid, stats };
}

// Place a building or zone
export function placeBuilding(
  state: GameState,
  x: number,
  y: number,
  buildingType: BuildingType | null,
  zone: ZoneType | null,
  styleId?: string,
  orientation?: DecorOrientation
): GameState {
  const tile = state.grid[y]?.[x];
  if (!tile) return state;

  // 高铁轨道工具（hsr）：以 type='rail' 落位，但打上 railGrade='high_speed' 标记
  const placingHsr = buildingType === 'rail' && state.selectedTool === 'hsr';
  const existingIsHsrRail = tile.building.type === 'rail' && tile.building.railGrade === 'high_speed';

  // Can't build on water
  if (tile.building.type === 'water') return state;

  // 不同道路相遇时不覆盖已有路面：保留原道路类型，新道路在相邻地块自动与其连通。
  // 如需更换道路类型，请先拆除再铺设。
  if (
    buildingType &&
    isRoadType(buildingType) &&
    isRoadType(tile.building.type) &&
    tile.building.type !== buildingType
  ) {
    return state;
  }

  // 普通机动车道不能直接压在高铁轨道上（高铁不设平交道口，需先拆除高铁轨道）
  if (buildingType && isCarRoadType(buildingType) && existingIsHsrRail) {
    return state;
  }

  // Can't place roads on existing buildings (only allow on grass, tree, rail, or existing roads - rail+road creates combined tile)
  // Note: different road types are already handled above; same-type roads are ignored by the caller
  // Note: 'empty' tiles are part of multi-tile building footprints, so roads can't be placed there either
  if (buildingType && isPathTile(buildingType)) {
    const allowed = tile.building.type === 'grass' || tile.building.type === 'tree' ||
      tile.building.type === 'rail' || isPathTile(tile.building.type);
    if (!allowed) {
      return state; // Can't place a path on an existing building
    }
  }

  // Can't place rail on existing buildings (only allow on grass, tree, existing rail, or road - rail+road creates combined tile)
  if (buildingType === 'rail') {
    if (placingHsr) {
      // 高铁专线：只铺在草地/树/已有高铁轨道上；不能与普通铁路混铺，也不设平交道口
      const allowedHsr = tile.building.type === 'grass' || tile.building.type === 'tree' || existingIsHsrRail;
      if (!allowedHsr) return state;
    } else {
      // 普通铁路：不能铺在高铁轨道或已有高铁站上（高铁站只通高铁）
      if (existingIsHsrRail || isHsrStationFootprint(state.grid, x, y, state.gridSize)) return state;
      const allowed = tile.building.type === 'grass' || tile.building.type === 'tree' ||
        tile.building.type === 'rail' || isCarRoadType(tile.building.type);
      if (!allowed) {
        return state; // Can't place rail on existing building
      }
    }
  }

  // Roads, bridges, and rail can be combined, but other buildings require clearing first.
  // 门道例外：可直接替换路段，成为可通行的大门（人车从门下穿过）。
  if (buildingType && !isPathTile(buildingType) && !isVehicleGateType(buildingType) && !isPedestrianGateType(buildingType) &&
      buildingType !== 'rail' && (isPathTile(tile.building.type) || tile.building.type === 'bridge')) {
    return state;
  }
  if (buildingType && !isPathTile(buildingType) && buildingType !== 'rail' && tile.building.type === 'rail') {
    return state;
  }

  // Placing classic rail on a road that already carries a rail overlay changes nothing
  if (buildingType === 'rail' && !placingHsr && tile.hasRailOverlay) {
    return state;
  }
  // Placing HSR on an existing HSR tile changes nothing
  if (placingHsr && existingIsHsrRail) {
    return state;
  }

  if (zone !== null) {
    const point = { x, y };
    return placeZoneArea(state, point, point, zone);
  }

  const { grid: newGrid, editTile } = createGridEdit(state.grid);
  if (buildingType) {
    const size = getBuildingSize(buildingType);
    
    // Check water adjacency requirement for waterfront buildings (marina, pier)
    let shouldFlip = false;
    if (requiresWaterAdjacency(buildingType)) {
      const waterCheck = getWaterAdjacency(newGrid, x, y, size.width, size.height, state.gridSize);
      if (!waterCheck.hasWater) {
        return state; // Waterfront buildings must be placed next to water
      }
      shouldFlip = waterCheck.shouldFlip;
    }

    // 公交站牌必须紧邻可通车的机动车道（含公路桥、车行大门），否则无法落位
    if (buildingType === 'bus_stop' && !hasAdjacentCarRoad(state.grid, state.gridSize, x, y)) {
      return state;
    }
    
    if (size.width > 1 || size.height > 1) {
      // Multi-tile building - check if we can place it
      if (!canPlaceMultiTileBuilding(newGrid, x, y, size.width, size.height, state.gridSize)) {
        return state; // Can't place here
      }
      for (let dy = 0; dy < size.height; dy++) {
        for (let dx = 0; dx < size.width; dx++) editTile(x + dx, y + dy);
      }
      applyBuildingFootprint(newGrid, x, y, buildingType, 'none', 1, undefined, styleId);
      // Set flip for waterfront buildings to face the water
      if (shouldFlip) {
        newGrid[y][x].building.flipped = true;
      }
    } else {
      // Single tile building - check if tile is available
      // Can't place on water, existing buildings, or 'empty' tiles (part of multi-tile buildings)
      // Note: grass/tree/rail/path tiles are accepted here; different road types were already
      // rejected above (keeping the existing road), and non-road buildings are blocked earlier
      const allowed = tile.building.type === 'grass' || tile.building.type === 'tree' ||
        tile.building.type === 'rail' || isPathTile(tile.building.type);
      if (!allowed) {
        return state; // Can't place on existing building or part of multi-tile building
      }
      
      editTile(x, y);
      // Handle combined rail+road tiles (applies to every motor road type, so
      // highways / avenues / ramps can cross rail at grade with an overlay,
      // instead of one overwriting the other and breaking the crossing)
      if (buildingType === 'rail' && isCarRoadType(tile.building.type)) {
        // Placing rail on a road: keep the road surface, overlay rail tracks
        newGrid[y][x].hasRailOverlay = true;
        // Don't change the building type - it stays as the original road type
      } else if (isCarRoadType(buildingType) && tile.building.type === 'rail') {
        // Placing a motor road on rail: convert to that road type with rail overlay
        newGrid[y][x].building = createBuilding(buildingType);
        newGrid[y][x].hasRailOverlay = true;
        newGrid[y][x].zone = 'none';
      } else if (buildingType === 'rail' && tile.hasRailOverlay) {
        // Already has rail overlay, do nothing
      } else if (isCarRoadType(buildingType) && tile.hasRailOverlay) {
        // Already has road with rail overlay, do nothing
      } else {
        // Normal placement
        newGrid[y][x].building = createBuilding(buildingType);
        if (buildingType === 'rail' && placingHsr) {
          newGrid[y][x].building.railGrade = 'high_speed';
        }
        newGrid[y][x].zone = 'none';
        // Clear rail overlay if placing non-combined building
        if (!isCarRoadType(buildingType)) {
          newGrid[y][x].hasRailOverlay = false;
        }
      }
      // Set flip for waterfront buildings to face the water
      if (shouldFlip) {
        newGrid[y][x].building.flipped = true;
      }
    }
    
    // 朝向敏感设施：优先使用显式朝向，否则按相邻道路自动对齐
    if (buildingType && isOrientedDecorType(buildingType) && newGrid[y][x].building.type === buildingType) {
      newGrid[y][x].building.orientation = orientation ?? inferGateOrientation(newGrid, x, y, state.gridSize);
    }

    // 新建筑套用当前画笔风格（仅当落位后该格确实变成了目标建筑）
    if (styleId && newGrid[y][x].building.type === buildingType) {
      newGrid[y][x].building.style = styleId;
    }

    // 装饰摊位提供少量就业岗位（非分区建筑不会走 evolveBuilding 的岗位计算）
    if (isDecorBuildingType(buildingType) && DECOR_JOB_TYPES.has(buildingType)) {
      const decorJobs = BUILDING_STATS[buildingType]?.maxJobs ?? 0;
      if (decorJobs > 0) {
        newGrid[y][x].building.jobs = decorJobs;
      }
    }

    // NOTE: Bridge creation is handled separately during drag operations across water
    // We do NOT auto-create bridges here because placing individual road tiles on opposite
    // sides of water should not automatically create a bridge - only explicit dragging should
  }

  return { ...state, grid: newGrid };
}

/** 某个地块是否落在 2×2 高铁站（grand_rail_terminal）的占地范围内 */
function isHsrStationFootprint(grid: Tile[][], x: number, y: number, gridSize: number): boolean {
  for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]] as const) {
    const ox = x + dx;
    const oy = y + dy;
    if (ox < 0 || oy < 0 || ox >= gridSize || oy >= gridSize) continue;
    const t = grid[oy]?.[ox]?.building.type;
    if (t === 'grand_rail_terminal') return true;
  }
  return false;
}

/** 公交站牌落位校验：四邻至少有一格可通车道路（机动车道 / 公路桥 / 车行大门） */
function hasAdjacentCarRoad(grid: Tile[][], gridSize: number, x: number, y: number): boolean {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
    const b = grid[ny]?.[nx]?.building;
    if (!b) continue;
    if (b.type === 'bridge') {
      if (isRoadBridgeTrack(b.bridgeTrackType)) return true;
      continue;
    }
    if (isCarRoadType(b.type) || isVehicleGateType(b.type)) return true;
  }
  return false;
}

// Find the origin tile of a multi-tile building that contains the given tile
// Returns null if the tile is not part of a multi-tile building
function findBuildingOrigin(
  grid: Tile[][],
  x: number,
  y: number,
  gridSize: number
): { originX: number; originY: number; buildingType: BuildingType } | null {
  const tile = grid[y]?.[x];
  if (!tile) return null;
  
  // If this tile has an actual building (not empty), check if it's multi-tile
  if (tile.building.type !== 'empty' && tile.building.type !== 'grass' && 
      tile.building.type !== 'water' && !isRoadType(tile.building.type) && 
      tile.building.type !== 'bridge' && tile.building.type !== 'rail' && tile.building.type !== 'tree') {
    const size = getBuildingSize(tile.building.type);
    if (size.width > 1 || size.height > 1) {
      return { originX: x, originY: y, buildingType: tile.building.type };
    }
    return null; // Single-tile building
  }
  
  // If this is an 'empty' tile, it might be part of a multi-tile building
  // Search nearby tiles to find the origin
  if (tile.building.type === 'empty') {
    // Check up to 4 tiles away (max building size is 4x4)
    const maxSize = 4;
    for (let dy = 0; dy < maxSize; dy++) {
      for (let dx = 0; dx < maxSize; dx++) {
        const checkX = x - dx;
        const checkY = y - dy;
        if (checkX >= 0 && checkY >= 0 && checkX < gridSize && checkY < gridSize) {
          const checkTile = grid[checkY][checkX];
          if (checkTile.building.type !== 'empty' && 
              checkTile.building.type !== 'grass' &&
              checkTile.building.type !== 'water' &&
              !isRoadType(checkTile.building.type) &&
              checkTile.building.type !== 'bridge' &&
              checkTile.building.type !== 'rail' &&
              checkTile.building.type !== 'tree') {
            const size = getBuildingSize(checkTile.building.type);
            // Check if this building's footprint includes our original tile
            if (x >= checkX && x < checkX + size.width &&
                y >= checkY && y < checkY + size.height) {
              return { originX: checkX, originY: checkY, buildingType: checkTile.building.type };
            }
          }
        }
      }
    }
  }
  
  return null;
}

/**
 * Find all bridge tiles that are part of the same bridge as the tile at (x, y).
 * Bridges are connected along their orientation axis (ns or ew).
 */
function findConnectedBridgeTiles(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number
): { x: number; y: number }[] {
  const tile = grid[y]?.[x];
  if (!tile || tile.building.type !== 'bridge') return [];
  
  const orientation = tile.building.bridgeOrientation || 'ns';
  const bridgeTiles: { x: number; y: number }[] = [{ x, y }];
  
  // Direction vectors based on orientation
  // NS bridges run along the x-axis (grid rows)
  // EW bridges run along the y-axis (grid columns)
  const dx = orientation === 'ns' ? 1 : 0;
  const dy = orientation === 'ns' ? 0 : 1;
  
  // Scan in positive direction
  let cx = x + dx;
  let cy = y + dy;
  while (cx >= 0 && cx < gridSize && cy >= 0 && cy < gridSize) {
    const t = grid[cy][cx];
    if (t.building.type === 'bridge' && t.building.bridgeOrientation === orientation) {
      bridgeTiles.push({ x: cx, y: cy });
      cx += dx;
      cy += dy;
    } else {
      break;
    }
  }
  
  // Scan in negative direction
  cx = x - dx;
  cy = y - dy;
  while (cx >= 0 && cx < gridSize && cy >= 0 && cy < gridSize) {
    const t = grid[cy][cx];
    if (t.building.type === 'bridge' && t.building.bridgeOrientation === orientation) {
      bridgeTiles.push({ x: cx, y: cy });
      cx -= dx;
      cy -= dy;
    } else {
      break;
    }
  }
  
  return bridgeTiles;
}

/**
 * Check if a road tile at (x, y) is adjacent to a bridge start/end tile.
 * If so, return all the bridge tiles that should be deleted.
 */
function findAdjacentBridgeTiles(
  grid: Tile[][],
  gridSize: number,
  x: number,
  y: number
): { x: number; y: number }[] {
  const directions = [
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
  ];
  
  for (const { dx, dy } of directions) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize) {
      const neighbor = grid[ny][nx];
      if (neighbor.building.type === 'bridge') {
        const position = neighbor.building.bridgePosition;
        // Check if this bridge tile is a start or end connected to our road
        if (position === 'start' || position === 'end') {
          return findConnectedBridgeTiles(grid, gridSize, nx, ny);
        }
      }
    }
  }
  
  return [];
}

// Bulldoze a tile (or entire multi-tile building if applicable)
export function bulldozeTile(state: GameState, x: number, y: number): GameState {
  const tile = state.grid[y]?.[x];
  if (!tile) return state;
  if (tile.building.type === 'water') return state;

  const newGrid = state.grid.map(row => row.map(t => ({ ...t, building: { ...t.building } })));
  
  // Special handling for bridges - delete the entire bridge and restore water
  if (tile.building.type === 'bridge') {
    const bridgeTiles = findConnectedBridgeTiles(newGrid, state.gridSize, x, y);
    for (const bt of bridgeTiles) {
      newGrid[bt.y][bt.x].building = createBuilding('water');
      newGrid[bt.y][bt.x].zone = 'none';
      newGrid[bt.y][bt.x].hasRailOverlay = false;
    }
    return { ...state, grid: newGrid };
  }
  
  // Special handling for roads - check if adjacent to a bridge start/end
  if (isCarRoadType(tile.building.type)) {
    const adjacentBridgeTiles = findAdjacentBridgeTiles(newGrid, state.gridSize, x, y);
    if (adjacentBridgeTiles.length > 0) {
      // Delete the road first
      newGrid[y][x].building = createBuilding('grass');
      newGrid[y][x].zone = 'none';
      newGrid[y][x].hasRailOverlay = false;
      // Then delete all connected bridge tiles
      for (const bt of adjacentBridgeTiles) {
        newGrid[bt.y][bt.x].building = createBuilding('water');
        newGrid[bt.y][bt.x].zone = 'none';
        newGrid[bt.y][bt.x].hasRailOverlay = false;
      }
      return { ...state, grid: newGrid };
    }
  }
  
  // Check if this tile is part of a multi-tile building
  const origin = findBuildingOrigin(newGrid, x, y, state.gridSize);
  
  if (origin) {
    // Bulldoze the entire multi-tile building
    const size = getBuildingSize(origin.buildingType);
    for (let dy = 0; dy < size.height; dy++) {
      for (let dx = 0; dx < size.width; dx++) {
        const clearX = origin.originX + dx;
        const clearY = origin.originY + dy;
        if (clearX < state.gridSize && clearY < state.gridSize) {
          newGrid[clearY][clearX].building = createBuilding('grass');
          newGrid[clearY][clearX].zone = 'none';
          newGrid[clearY][clearX].hasRailOverlay = false; // Clear rail overlay
          // Don't remove subway when bulldozing surface buildings
        }
      }
    }
  } else {
    // Single tile bulldoze
    newGrid[y][x].building = createBuilding('grass');
    newGrid[y][x].zone = 'none';
    newGrid[y][x].hasRailOverlay = false; // Clear rail overlay
    // Don't remove subway when bulldozing surface buildings
  }

  return { ...state, grid: newGrid };
}

// Place a subway line underground (doesn't affect surface buildings)
export function placeSubway(state: GameState, x: number, y: number): GameState {
  const tile = state.grid[y]?.[x];
  if (!tile) return state;
  
  // Can't place subway under water
  if (tile.building.type === 'water') return state;
  
  // Already has subway
  if (tile.hasSubway) return state;

  const { grid: newGrid, editTile } = createGridEdit(state.grid);
  editTile(x, y).hasSubway = true;

  return { ...state, grid: newGrid };
}

// Remove subway from a tile
export function removeSubway(state: GameState, x: number, y: number): GameState {
  const tile = state.grid[y]?.[x];
  if (!tile) return state;
  
  // No subway to remove
  if (!tile.hasSubway) return state;

  const { grid: newGrid, editTile } = createGridEdit(state.grid);
  editTile(x, y).hasSubway = false;

  return { ...state, grid: newGrid };
}

// Terraform a tile into water
export function placeWaterTerraform(state: GameState, x: number, y: number): GameState {
  const tile = state.grid[y]?.[x];
  if (!tile) return state;
  
  // Already water - do nothing
  if (tile.building.type === 'water') return state;
  
  // Don't allow terraforming bridges - would break them
  if (tile.building.type === 'bridge') return state;

  const newGrid = state.grid.map(row => row.map(t => ({ ...t, building: { ...t.building } })));
  
  // Check if this tile is part of a multi-tile building
  const origin = findBuildingOrigin(newGrid, x, y, state.gridSize);
  
  if (origin) {
    // Clear the entire multi-tile building first, then place water on this tile
    const size = getBuildingSize(origin.buildingType);
    for (let dy = 0; dy < size.height; dy++) {
      for (let dx = 0; dx < size.width; dx++) {
        const clearX = origin.originX + dx;
        const clearY = origin.originY + dy;
        if (clearX < state.gridSize && clearY < state.gridSize) {
          newGrid[clearY][clearX].building = createBuilding('grass');
          newGrid[clearY][clearX].zone = 'none';
        }
      }
    }
  }
  
  // Now place water on the target tile
  newGrid[y][x].building = createBuilding('water');
  newGrid[y][x].zone = 'none';
  newGrid[y][x].hasSubway = false; // Remove any subway under water

  return { ...state, grid: newGrid };
}

// Terraform a tile into land (grass)
export function placeLandTerraform(state: GameState, x: number, y: number): GameState {
  const tile = state.grid[y]?.[x];
  if (!tile) return state;
  
  // Only works on water tiles
  if (tile.building.type !== 'water') return state;

  const newGrid = state.grid.map(row => row.map(t => ({ ...t, building: { ...t.building } })));
  
  // Convert water to grass
  newGrid[y][x].building = createBuilding('grass');
  newGrid[y][x].zone = 'none';

  return { ...state, grid: newGrid };
}

// Generate a random advanced city state with developed zones, infrastructure, and buildings
export function generateRandomAdvancedCity(size: number = DEFAULT_GRID_SIZE, cityName: string = 'Metropolis'): GameState {
  // Start with a base state (terrain generation)
  const baseState = createInitialGameState(size, cityName);
  const grid = baseState.grid;
  
  // Helper to check if a region is clear (no water)
  const isRegionClear = (x: number, y: number, w: number, h: number): boolean => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const tile = grid[y + dy]?.[x + dx];
        if (!tile || tile.building.type === 'water') return false;
      }
    }
    return true;
  };
  
  // Helper to place a road
  const placeRoad = (x: number, y: number): void => {
    const tile = grid[y]?.[x];
    if (tile && tile.building.type !== 'water') {
      tile.building = createAdvancedBuilding('road');
      tile.zone = 'none';
    }
  };
  
  // Helper to create a completed building
  function createAdvancedBuilding(type: BuildingType): Building {
    return {
      type,
      level: type === 'grass' || type === 'empty' || type === 'water' || isCarRoadType(type) || type === 'bridge' ? 0 : Math.floor(Math.random() * 3) + 3,
      population: 0,
      jobs: 0,
      powered: true,
      watered: true,
      onFire: false,
      fireProgress: 0,
      age: Math.floor(Math.random() * 100) + 50,
      constructionProgress: 100, // Fully built
      abandoned: false,
    };
  }
  
  // Helper to place a zone with developed building
  const placeZonedBuilding = (x: number, y: number, zone: ZoneType, buildingType: BuildingType): void => {
    const tile = grid[y]?.[x];
    if (tile && tile.building.type !== 'water' && !isPathTile(tile.building.type)) {
      tile.zone = zone;
      tile.building = createAdvancedBuilding(buildingType);
      tile.building.level = Math.floor(Math.random() * 3) + 3;
      const stats = BUILDING_STATS[buildingType];
      if (stats) {
        tile.building.population = Math.floor(stats.maxPop * tile.building.level * 0.7);
        tile.building.jobs = Math.floor(stats.maxJobs * tile.building.level * 0.7);
      }
    }
  };
  
  // Helper to place a multi-tile building
  const placeMultiTileBuilding = (x: number, y: number, type: BuildingType, zone: ZoneType = 'none'): boolean => {
    const buildingSize = getBuildingSize(type);
    if (!isRegionClear(x, y, buildingSize.width, buildingSize.height)) return false;
    if (x + buildingSize.width > size || y + buildingSize.height > size) return false;
    
    // Check for roads in the way
    for (let dy = 0; dy < buildingSize.height; dy++) {
      for (let dx = 0; dx < buildingSize.width; dx++) {
        const tileType = grid[y + dy][x + dx].building.type;
        if (isCarRoadType(tileType) || tileType === 'bridge') return false;
      }
    }
    
    // Place the building
    for (let dy = 0; dy < buildingSize.height; dy++) {
      for (let dx = 0; dx < buildingSize.width; dx++) {
        const tile = grid[y + dy][x + dx];
        tile.zone = zone;
        if (dx === 0 && dy === 0) {
          tile.building = createAdvancedBuilding(type);
          const stats = BUILDING_STATS[type];
          if (stats) {
            tile.building.population = Math.floor(stats.maxPop * tile.building.level * 0.8);
            tile.building.jobs = Math.floor(stats.maxJobs * tile.building.level * 0.8);
          }
        } else {
          tile.building = createAdvancedBuilding('empty');
          tile.building.level = 0;
        }
      }
    }
    return true;
  };
  
  // Define city center (roughly middle of map, avoiding edges)
  const centerX = Math.floor(size / 2);
  const centerY = Math.floor(size / 2);
  const cityRadius = Math.floor(size * 0.35);
  
  // Create main road grid - major arteries
  const roadSpacing = 6 + Math.floor(Math.random() * 3); // 6-8 tile spacing
  
  // Main horizontal roads
  for (let roadY = centerY - cityRadius; roadY <= centerY + cityRadius; roadY += roadSpacing) {
    if (roadY < 2 || roadY >= size - 2) continue;
    for (let x = Math.max(2, centerX - cityRadius); x <= Math.min(size - 3, centerX + cityRadius); x++) {
      placeRoad(x, roadY);
    }
  }
  
  // Main vertical roads
  for (let roadX = centerX - cityRadius; roadX <= centerX + cityRadius; roadX += roadSpacing) {
    if (roadX < 2 || roadX >= size - 2) continue;
    for (let y = Math.max(2, centerY - cityRadius); y <= Math.min(size - 3, centerY + cityRadius); y++) {
      placeRoad(roadX, y);
    }
  }
  
  // Add some diagonal/curved roads for interest (ring road)
  const ringRadius = cityRadius - 5;
  for (let angle = 0; angle < Math.PI * 2; angle += 0.08) {
    const rx = Math.round(centerX + Math.cos(angle) * ringRadius);
    const ry = Math.round(centerY + Math.sin(angle) * ringRadius);
    if (rx >= 2 && rx < size - 2 && ry >= 2 && ry < size - 2) {
      placeRoad(rx, ry);
    }
  }
  
  // Place service buildings first (they need good placement)
  const serviceBuildings: Array<{ type: BuildingType; count: number }> = [
    { type: 'power_plant', count: 4 + Math.floor(Math.random() * 3) },
    { type: 'water_tower', count: 8 + Math.floor(Math.random() * 4) },
    { type: 'police_station', count: 6 + Math.floor(Math.random() * 4) },
    { type: 'fire_station', count: 6 + Math.floor(Math.random() * 4) },
    { type: 'hospital', count: 3 + Math.floor(Math.random() * 2) },
    { type: 'school', count: 5 + Math.floor(Math.random() * 3) },
    { type: 'university', count: 2 + Math.floor(Math.random() * 2) },
  ];
  
  for (const service of serviceBuildings) {
    let placed = 0;
    let attempts = 0;
    while (placed < service.count && attempts < 500) {
      const x = centerX - cityRadius + Math.floor(Math.random() * cityRadius * 2);
      const y = centerY - cityRadius + Math.floor(Math.random() * cityRadius * 2);
      if (placeMultiTileBuilding(x, y, service.type)) {
        placed++;
      }
      attempts++;
    }
  }
  
  // Place special/landmark buildings
  const specialBuildings: BuildingType[] = [
    'city_hall', 'stadium', 'museum', 'airport', 'space_program', 'amusement_park',
    'baseball_stadium', 'amphitheater', 'community_center'
  ];
  
  for (const building of specialBuildings) {
    let attempts = 0;
    while (attempts < 200) {
      const x = centerX - cityRadius + Math.floor(Math.random() * cityRadius * 2);
      const y = centerY - cityRadius + Math.floor(Math.random() * cityRadius * 2);
      if (placeMultiTileBuilding(x, y, building)) break;
      attempts++;
    }
  }
  
  // Place parks and recreation throughout
  const parkBuildings: BuildingType[] = [
    'park', 'park_large', 'tennis', 'basketball_courts', 'playground_small', 
    'playground_large', 'swimming_pool', 'skate_park', 'community_garden', 'pond_park'
  ];
  
  for (let i = 0; i < 25 + Math.floor(Math.random() * 15); i++) {
    const parkType = parkBuildings[Math.floor(Math.random() * parkBuildings.length)];
    let attempts = 0;
    while (attempts < 100) {
      const x = centerX - cityRadius + Math.floor(Math.random() * cityRadius * 2);
      const y = centerY - cityRadius + Math.floor(Math.random() * cityRadius * 2);
      if (placeMultiTileBuilding(x, y, parkType)) break;
      attempts++;
    }
  }
  
  // Zone and develop remaining grass tiles within city radius
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tile = grid[y][x];
      if (tile.building.type !== 'grass' && tile.building.type !== 'tree') continue;
      
      // Check distance from center
      const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
      if (dist > cityRadius) continue;
      
      // Skip tiles not near roads
      let nearRoad = false;
      for (let dy = -2; dy <= 2 && !nearRoad; dy++) {
        for (let dx = -2; dx <= 2 && !nearRoad; dx++) {
          const checkTile = grid[y + dy]?.[x + dx];
          const tileType = checkTile?.building.type;
          if (isCarRoadType(tileType) || tileType === 'bridge') nearRoad = true;
        }
      }
      if (!nearRoad) continue;
      
      // Determine zone based on distance from center and some randomness
      const normalizedDist = dist / cityRadius;
      let zone: ZoneType;
      let buildingType: BuildingType;
      
      const rand = Math.random();
      
      if (normalizedDist < 0.3) {
        // Downtown - mostly commercial with some high-density residential
        if (rand < 0.6) {
          zone = 'commercial';
          const commercialTypes: BuildingType[] = ['shop_small', 'shop_medium', 'office_low', 'office_high', 'mall'];
          buildingType = commercialTypes[Math.floor(Math.random() * commercialTypes.length)];
        } else {
          zone = 'residential';
          const residentialTypes: BuildingType[] = ['apartment_low', 'apartment_high'];
          buildingType = residentialTypes[Math.floor(Math.random() * residentialTypes.length)];
        }
      } else if (normalizedDist < 0.6) {
        // Mid-city - mixed use
        if (rand < 0.5) {
          zone = 'residential';
          const residentialTypes: BuildingType[] = ['house_medium', 'mansion', 'apartment_low'];
          buildingType = residentialTypes[Math.floor(Math.random() * residentialTypes.length)];
        } else if (rand < 0.8) {
          zone = 'commercial';
          const commercialTypes: BuildingType[] = ['shop_small', 'shop_medium', 'office_low'];
          buildingType = commercialTypes[Math.floor(Math.random() * commercialTypes.length)];
        } else {
          zone = 'industrial';
          buildingType = 'factory_small';
        }
      } else {
        // Outer areas - more residential and industrial
        if (rand < 0.5) {
          zone = 'residential';
          const residentialTypes: BuildingType[] = ['house_small', 'house_medium'];
          buildingType = residentialTypes[Math.floor(Math.random() * residentialTypes.length)];
        } else if (rand < 0.7) {
          zone = 'industrial';
          const industrialTypes: BuildingType[] = ['factory_small', 'factory_medium', 'warehouse'];
          buildingType = industrialTypes[Math.floor(Math.random() * industrialTypes.length)];
        } else {
          zone = 'commercial';
          buildingType = 'shop_small';
        }
      }
      
      // Handle multi-tile buildings
      const bSize = getBuildingSize(buildingType);
      if (bSize.width > 1 || bSize.height > 1) {
        placeMultiTileBuilding(x, y, buildingType, zone);
      } else {
        placeZonedBuilding(x, y, zone, buildingType);
      }
    }
  }
  
  // Add some trees in remaining grass areas
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tile = grid[y][x];
      if (tile.building.type === 'grass' && Math.random() < 0.15) {
        tile.building = createAdvancedBuilding('tree');
      }
    }
  }
  
  // Add subway network in the city center
  for (let y = centerY - Math.floor(cityRadius * 0.6); y <= centerY + Math.floor(cityRadius * 0.6); y++) {
    for (let x = centerX - Math.floor(cityRadius * 0.6); x <= centerX + Math.floor(cityRadius * 0.6); x++) {
      const tile = grid[y]?.[x];
      if (tile && tile.building.type !== 'water') {
        // Place subway along main roads
        const onMainRoad = (x % roadSpacing === centerX % roadSpacing) || (y % roadSpacing === centerY % roadSpacing);
        if (onMainRoad && Math.random() < 0.7) {
          tile.hasSubway = true;
        }
      }
    }
  }
  
  // Place subway stations at key intersections
  const subwayStationSpacing = roadSpacing * 2;
  for (let y = centerY - cityRadius; y <= centerY + cityRadius; y += subwayStationSpacing) {
    for (let x = centerX - cityRadius; x <= centerX + cityRadius; x += subwayStationSpacing) {
      const tile = grid[y]?.[x];
      if (tile && tile.building.type === 'grass' && tile.zone === 'none') {
        tile.building = createAdvancedBuilding('subway_station');
        tile.hasSubway = true;
      }
    }
  }
  
  // Calculate services and stats
  const services = calculateServiceCoverage(grid, size);
  
  // Set power and water for all buildings
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      grid[y][x].building.powered = services.power[y][x];
      grid[y][x].building.watered = services.water[y][x];
    }
  }
  
  // Calculate initial stats
  let totalPopulation = 0;
  let totalJobs = 0;
  
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const building = grid[y][x].building;
      totalPopulation += building.population;
      totalJobs += building.jobs;
    }
  }
  
  // Create the final state
  const randomYear = START_YEAR + Math.floor(Math.random() * 50);
  const randomMonth = Math.floor(Math.random() * 12) + 1;
  const randomDay = Math.floor(Math.random() * 28) + 1;
  const randomClock = computeClock(randomYear, randomMonth, randomDay, 48);

  return {
    ...baseState,
    grid,
    cityName,
    year: randomYear,
    month: randomMonth,
    day: randomDay,
    hour: 12,
    tick: 48,
    clock: randomClock,
    roadStates: {},
    serviceNodes: [],
    trips: [],
    devQueue: [],
    satisfaction: [],
    yearbook: [],
    speed: 1,
    selectedTool: 'select',
    taxRate: 7 + Math.floor(Math.random() * 4), // 7-10%
    effectiveTaxRate: 8,
    stats: {
      population: totalPopulation,
      jobs: totalJobs,
      money: INFINITE_MONEY, // 无限金币
      income: Math.floor(totalPopulation * 0.8 + totalJobs * 0.4),
      expenses: Math.floor((totalPopulation + totalJobs) * 0.3),
      happiness: 65 + Math.floor(Math.random() * 20),
      health: 60 + Math.floor(Math.random() * 25),
      education: 55 + Math.floor(Math.random() * 30),
      safety: 60 + Math.floor(Math.random() * 25),
      environment: 50 + Math.floor(Math.random() * 30),
      demand: {
        residential: 20 + Math.floor(Math.random() * 40),
        commercial: 15 + Math.floor(Math.random() * 35),
        industrial: 10 + Math.floor(Math.random() * 30),
      },
    },
    services,
    notifications: [],
    advisorMessages: [],
    history: [],
    activePanel: 'none',
    disastersEnabled: true,
  };
}

// Diagnostic function to explain why a zoned tile isn't developing a building
export interface DevelopmentBlocker {
  reason: string;
  details: string;
}

export function getDevelopmentBlockers(
  state: GameState,
  x: number,
  y: number
): DevelopmentBlocker[] {
  const blockers: DevelopmentBlocker[] = [];
  const tile = state.grid[y]?.[x];
  
  if (!tile) {
    blockers.push({ reason: '无效地块', details: `坐标 (${x}, ${y}) 的地块不存在` });
    return blockers;
  }
  
  // Only analyze zoned tiles
  if (tile.zone === 'none') {
    blockers.push({ reason: '未规划分区', details: '该地块尚未指定分区' });
    return blockers;
  }
  
  // If it already has a building, no blockers
  if (tile.building.type !== 'grass' && tile.building.type !== 'tree') {
    // It's already developed or is a placeholder for a multi-tile building
    return blockers;
  }
  
  // Check road access
  const roadAccess = hasRoadAccess(state.grid, x, y, state.gridSize, 8, tile.zone !== 'industrial');
  if (!roadAccess) {
    blockers.push({
      reason: '没有道路连接',
      details: tile.zone === 'industrial'
        ? '工业地块必须在机动车道 8 格范围内（且沿同分区地块连通）'
        : '地块必须在道路或慢行道 8 格范围内（且沿同分区地块连通）'
    });
  }
  
  // Check if multi-tile building can spawn here
  const buildingList = tile.zone === 'residential' ? RESIDENTIAL_BUILDINGS :
    tile.zone === 'commercial' ? COMMERCIAL_BUILDINGS : INDUSTRIAL_BUILDINGS;
  const candidate = buildingList[0];
  
  // Starter buildings (house_small, shop_small, factory_small) don't require power/water
  // They represent small-scale, self-sufficient operations
  const wouldBeStarter = isStarterBuilding(x, y, candidate);
  
  // Check power (not required for starter buildings)
  const hasPower = state.services.power[y][x];
  if (!hasPower && !wouldBeStarter) {
    blockers.push({
      reason: '没有电力',
      details: '在附近建发电厂、核电站或清洁能源厂提供电力'
    });
  }

  // Check water (not required for starter buildings)
  const hasWater = state.services.water[y][x];
  if (!hasWater && !wouldBeStarter) {
    blockers.push({
      reason: '没有供水',
      details: '在附近建水塔、净水厂、中水厂，或临水建海水淡化厂提供自来水'
    });
  }
  const candidateSize = getBuildingSize(candidate);
  
  if (candidateSize.width > 1 || candidateSize.height > 1) {
    // Check if the footprint is available
    if (!canSpawnMultiTileBuilding(state.grid, x, y, candidateSize.width, candidateSize.height, tile.zone, state.gridSize)) {
      // Find out specifically why
      const footprintBlockers: string[] = [];
      
      if (x + candidateSize.width > state.gridSize || y + candidateSize.height > state.gridSize) {
        footprintBlockers.push('离地图边缘太近');
      }
      
      for (let dy = 0; dy < candidateSize.height && footprintBlockers.length < 3; dy++) {
        for (let dx = 0; dx < candidateSize.width && footprintBlockers.length < 3; dx++) {
          const checkTile = state.grid[y + dy]?.[x + dx];
          if (!checkTile) {
            footprintBlockers.push(`地块 (${x + dx}, ${y + dy}) 超出地图范围`);
          } else if (checkTile.zone !== tile.zone) {
            footprintBlockers.push(`地块 (${x + dx}, ${y + dy}) 分区不同：${checkTile.zone}`);
          } else if (checkTile.building.type !== 'grass' && checkTile.building.type !== 'tree') {
            footprintBlockers.push(`地块 (${x + dx}, ${y + dy}) 已被占用：${checkTile.building.type}`);
          }
        }
      }
      
      blockers.push({
        reason: '占地被阻挡',
        details: `${candidate} 需要 ${candidateSize.width}x${candidateSize.height} 格。问题：${footprintBlockers.join('；')}`
      });
    }
  }
  
  // If no blockers found, it's just waiting for RNG
  const hasUtilities = hasPower && hasWater;
  if (blockers.length === 0 && roadAccess && (hasUtilities || wouldBeStarter)) {
    blockers.push({
      reason: '等待开发',
      details: wouldBeStarter && !hasUtilities 
        ? '基础建筑无需水电也能在此生成！（每次判定 5% 概率）' 
        : '所有条件已满足！建筑很快就会生成（每次判定 5% 概率）'
    });
  }
  
  return blockers;
}

/**
 * Expand the grid by adding tiles on all sides.
 * The expansion is intelligent:
 * - Land edges extend as land (not forced to water)
 * - Water/ocean edges extend as water
 * - Water bodies extend naturally based on proximity
 * - New land areas get grass with scattered trees
 * 
 * @param currentGrid The existing grid
 * @param currentSize The current grid size
 * @param expansion How many tiles to add on EACH side (total new size = currentSize + 2*expansion)
 * @returns New expanded grid
 */
export function expandGrid(
  currentGrid: Tile[][],
  currentSize: number,
  expansion: number = 15
): { grid: Tile[][]; newSize: number } {
  const newSize = currentSize + expansion * 2;
  const grid: Tile[][] = [];
  
  // Helper to check if position is water in the old grid
  const isOldWater = (oldX: number, oldY: number): boolean => {
    if (oldX < 0 || oldY < 0 || oldX >= currentSize || oldY >= currentSize) return false;
    return currentGrid[oldY][oldX].building.type === 'water';
  };
  
  // Helper to check if position is land (not water) in the old grid
  const isOldLand = (oldX: number, oldY: number): boolean => {
    if (oldX < 0 || oldY < 0 || oldX >= currentSize || oldY >= currentSize) return false;
    return currentGrid[oldY][oldX].building.type !== 'water';
  };
  
  // Find the closest edge tile type from the original grid
  // Returns: 'water' | 'land' | 'mixed' depending on what was at the nearest edge
  const getClosestEdgeType = (newX: number, newY: number): 'water' | 'land' | 'mixed' => {
    const oldX = newX - expansion;
    const oldY = newY - expansion;
    
    // Determine which edge(s) we're extending from
    let waterCount = 0;
    let landCount = 0;
    
    // Check a strip along the nearest original edge
    if (oldX < 0) {
      // Left of original grid - check left edge (x=0) of original
      const startY = Math.max(0, oldY - 3);
      const endY = Math.min(currentSize - 1, oldY + 3);
      for (let y = startY; y <= endY; y++) {
        if (isOldWater(0, y)) waterCount++;
        else landCount++;
      }
    } else if (oldX >= currentSize) {
      // Right of original grid - check right edge (x=currentSize-1)
      const startY = Math.max(0, oldY - 3);
      const endY = Math.min(currentSize - 1, oldY + 3);
      for (let y = startY; y <= endY; y++) {
        if (isOldWater(currentSize - 1, y)) waterCount++;
        else landCount++;
      }
    }
    
    if (oldY < 0) {
      // Above original grid - check top edge (y=0)
      const startX = Math.max(0, oldX - 3);
      const endX = Math.min(currentSize - 1, oldX + 3);
      for (let x = startX; x <= endX; x++) {
        if (isOldWater(x, 0)) waterCount++;
        else landCount++;
      }
    } else if (oldY >= currentSize) {
      // Below original grid - check bottom edge (y=currentSize-1)
      const startX = Math.max(0, oldX - 3);
      const endX = Math.min(currentSize - 1, oldX + 3);
      for (let x = startX; x <= endX; x++) {
        if (isOldWater(x, currentSize - 1)) waterCount++;
        else landCount++;
      }
    }
    
    // Corner case: check both edges
    if ((oldX < 0 || oldX >= currentSize) && (oldY < 0 || oldY >= currentSize)) {
      // In a corner - check the corner tile
      const cornerX = oldX < 0 ? 0 : currentSize - 1;
      const cornerY = oldY < 0 ? 0 : currentSize - 1;
      if (isOldWater(cornerX, cornerY)) waterCount += 2;
      else landCount += 2;
    }
    
    if (waterCount === 0 && landCount === 0) return 'mixed';
    if (waterCount > landCount * 2) return 'water';
    if (landCount > waterCount * 2) return 'land';
    return 'mixed';
  };
  
  // Helper to get distance from the original grid boundary (how far into expansion zone)
  const getDistanceFromOriginalBoundary = (newX: number, newY: number): number => {
    const oldX = newX - expansion;
    const oldY = newY - expansion;
    
    // Calculate distance to nearest edge of original grid
    let distToOriginal = 0;
    if (oldX < 0) distToOriginal = Math.max(distToOriginal, -oldX);
    if (oldY < 0) distToOriginal = Math.max(distToOriginal, -oldY);
    if (oldX >= currentSize) distToOriginal = Math.max(distToOriginal, oldX - currentSize + 1);
    if (oldY >= currentSize) distToOriginal = Math.max(distToOriginal, oldY - currentSize + 1);
    
    // For corners, use the max of both distances
    return distToOriginal;
  };
  
  // Helper to find water percentage along the nearest original edge
  // Also returns whether this appears to be a "sea" (large contiguous water along edge)
  const getEdgeWaterInfo = (newX: number, newY: number, sampleRadius: number = 10): { density: number; isSea: boolean } => {
    const oldX = newX - expansion;
    const oldY = newY - expansion;
    
    let waterCount = 0;
    let totalCount = 0;
    let consecutiveWater = 0;
    let maxConsecutive = 0;
    
    // Sample along the nearest edge(s) of the original grid
    if (oldX < 0) {
      // Left of grid - sample left edge (x=0)
      consecutiveWater = 0;
      for (let dy = -sampleRadius; dy <= sampleRadius; dy++) {
        const sampleY = Math.max(0, Math.min(currentSize - 1, oldY + dy));
        if (isOldWater(0, sampleY)) {
          waterCount++;
          consecutiveWater++;
          maxConsecutive = Math.max(maxConsecutive, consecutiveWater);
        } else {
          consecutiveWater = 0;
        }
        totalCount++;
      }
    }
    if (oldX >= currentSize) {
      // Right of grid - sample right edge
      consecutiveWater = 0;
      for (let dy = -sampleRadius; dy <= sampleRadius; dy++) {
        const sampleY = Math.max(0, Math.min(currentSize - 1, oldY + dy));
        if (isOldWater(currentSize - 1, sampleY)) {
          waterCount++;
          consecutiveWater++;
          maxConsecutive = Math.max(maxConsecutive, consecutiveWater);
        } else {
          consecutiveWater = 0;
        }
        totalCount++;
      }
    }
    if (oldY < 0) {
      // Above grid - sample top edge
      consecutiveWater = 0;
      for (let dx = -sampleRadius; dx <= sampleRadius; dx++) {
        const sampleX = Math.max(0, Math.min(currentSize - 1, oldX + dx));
        if (isOldWater(sampleX, 0)) {
          waterCount++;
          consecutiveWater++;
          maxConsecutive = Math.max(maxConsecutive, consecutiveWater);
        } else {
          consecutiveWater = 0;
        }
        totalCount++;
      }
    }
    if (oldY >= currentSize) {
      // Below grid - sample bottom edge
      consecutiveWater = 0;
      for (let dx = -sampleRadius; dx <= sampleRadius; dx++) {
        const sampleX = Math.max(0, Math.min(currentSize - 1, oldX + dx));
        if (isOldWater(sampleX, currentSize - 1)) {
          waterCount++;
          consecutiveWater++;
          maxConsecutive = Math.max(maxConsecutive, consecutiveWater);
        } else {
          consecutiveWater = 0;
        }
        totalCount++;
      }
    }
    
    const density = totalCount > 0 ? waterCount / totalCount : 0;
    // A "sea" has high density AND long consecutive water stretches (not just scattered water)
    const isSea = density > 0.7 && maxConsecutive >= sampleRadius;
    
    return { density, isSea };
  };
  
  // Generate a random seed for this expansion (consistent within one expansion call)
  const expansionSeed = Date.now() % 100000;
  
  // First pass: determine terrain type for each new tile
  for (let y = 0; y < newSize; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < newSize; x++) {
      const oldX = x - expansion;
      const oldY = y - expansion;
      
      // Check if this position was in the old grid
      const wasInOldGrid = oldX >= 0 && oldY >= 0 && oldX < currentSize && oldY < currentSize;
      
      if (wasInOldGrid) {
        // Copy the old tile with updated coordinates
        const oldTile = currentGrid[oldY][oldX];
        row.push({
          ...oldTile,
          x,
          y,
          // Deep copy building to avoid reference issues
          building: { ...oldTile.building },
        });
      } else {
        // New tile - taper OUTWARD from original grid
        const distFromBoundary = getDistanceFromOriginalBoundary(x, y);
        const { density: edgeWaterDensity, isSea } = getEdgeWaterInfo(x, y);
        
        // Use Perlin noise for organic coastline shapes
        const coastNoise = perlinNoise(x * 0.12, y * 0.12, expansionSeed, 3);
        
        let isWater = false;
        
        if (isSea) {
          // This is a SEA - extend all the way to the new map edge with organic coastline
          // Only add slight variation at the very edges for natural look
          const distFromNewEdge = Math.min(x, y, newSize - 1 - x, newSize - 1 - y);
          
          if (distFromNewEdge <= 2) {
            // At the very edge of new map - keep as water with slight variation
            isWater = coastNoise > 0.2;
          } else {
            // Interior - full water
            isWater = true;
          }
        } else if (edgeWaterDensity > 0.3) {
          // Regular water body (lake or small bay) - taper outward
          // Water probability is HIGH near boundary and DECREASES as we go outward
          const maxExpansionDist = expansion * (0.5 + coastNoise * 0.3 + edgeWaterDensity * 0.4);
          
          // Probability = 1 at boundary, tapers to 0 at maxExpansionDist
          const taperRatio = distFromBoundary / maxExpansionDist;
          const waterProb = Math.max(0, 1 - Math.pow(taperRatio, 1.3)) * edgeWaterDensity;
          
          // Add some noise for organic edges
          const noiseThreshold = 0.12 + coastNoise * 0.18;
          isWater = waterProb > noiseThreshold;
        }
        
        if (isWater) {
          row.push(createTile(x, y, 'water'));
        } else {
          // Grass or tree
          const treeProbability = 0.12;
          const treeNoise = perlinNoise(x * 0.3, y * 0.3, expansionSeed + 500, 2);
          
          if (treeNoise < treeProbability) {
            row.push(createTile(x, y, 'tree'));
          } else {
            row.push(createTile(x, y, 'grass'));
          }
        }
      }
    }
    grid.push(row);
  }
  
  // Helper to count water neighbors in a given radius
  const countWaterNeighbors = (cx: number, cy: number, radius: number = 1): number => {
    let count = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && ny >= 0 && nx < newSize && ny < newSize) {
          if (grid[ny][nx].building.type === 'water') count++;
        }
      }
    }
    return count;
  };
  
  // Helper to check if a tile is in the expansion zone
  const isExpansionTile = (x: number, y: number): boolean => {
    const oldX = x - expansion;
    const oldY = y - expansion;
    return oldX < 0 || oldY < 0 || oldX >= currentSize || oldY >= currentSize;
  };
  
  // Smoothing passes: Use cellular automata rules to create smooth coastlines
  // Run multiple iterations to smooth out jagged edges
  for (let iteration = 0; iteration < 4; iteration++) {
    const changes: { x: number; y: number; toWater: boolean }[] = [];
    
    for (let y = 0; y < newSize; y++) {
      for (let x = 0; x < newSize; x++) {
        if (!isExpansionTile(x, y)) continue;
        
        const isWater = grid[y][x].building.type === 'water';
        const neighbors = countWaterNeighbors(x, y, 1);
        const extendedNeighbors = countWaterNeighbors(x, y, 2);
        
        if (isWater) {
          // Remove isolated water tiles (less than 2 neighbors) or peninsulas (1-2 neighbors surrounded by land)
          if (neighbors <= 1) {
            changes.push({ x, y, toWater: false });
          }
        } else {
          // Fill in bays and smooth concave coastlines (5+ neighbors means surrounded by water)
          if (neighbors >= 5) {
            changes.push({ x, y, toWater: true });
          }
          // Also fill tiles that are nearly surrounded (4 neighbors and many extended)
          else if (neighbors >= 4 && extendedNeighbors >= 16) {
            changes.push({ x, y, toWater: true });
          }
        }
      }
    }
    
    // Apply changes
    for (const change of changes) {
      if (change.toWater) {
        grid[change.y][change.x].building = createBuilding('water');
      } else {
        const treeNoise = perlinNoise(change.x * 0.3, change.y * 0.3, expansionSeed + 1000, 2);
        grid[change.y][change.x].building = createBuilding(treeNoise < 0.15 ? 'tree' : 'grass');
      }
    }
  }
  
  // Final smoothing pass: Remove any remaining single-tile peninsulas or isolated water
  for (let y = 0; y < newSize; y++) {
    for (let x = 0; x < newSize; x++) {
      if (!isExpansionTile(x, y)) continue;
      
      const isWater = grid[y][x].building.type === 'water';
      const neighbors = countWaterNeighbors(x, y, 1);
      
      if (isWater && neighbors <= 1) {
        const treeNoise = perlinNoise(x * 0.3, y * 0.3, expansionSeed + 2000, 2);
        grid[y][x].building = createBuilding(treeNoise < 0.15 ? 'tree' : 'grass');
      } else if (!isWater && neighbors >= 6) {
        grid[y][x].building = createBuilding('water');
      }
    }
  }
  
  // Sixth pass: Generate NEW lakes in expanded land areas
  // Create a mix of big lakes and small ponds
  const lakeNoise = (lx: number, ly: number) => perlinNoise(lx, ly, expansionSeed + 3000, 3);
  const minDistFromEdge = 2;
  const minDistBetweenBigLakes = Math.max(expansion * 0.25, 4);
  const minDistBetweenSmallLakes = Math.max(expansion * 0.15, 3);
  
  // Find potential lake centers for BIG lakes
  const bigLakeCenters: { x: number; y: number; noise: number }[] = [];
  
  for (let y = minDistFromEdge; y < newSize - minDistFromEdge; y++) {
    for (let x = minDistFromEdge; x < newSize - minDistFromEdge; x++) {
      if (!isExpansionTile(x, y)) continue;
      if (grid[y][x].building.type === 'water') continue;
      
      const noiseVal = lakeNoise(x, y);
      
      // Low noise = good for big lakes
      if (noiseVal < 0.35) {
        let tooClose = false;
        for (const center of bigLakeCenters) {
          const dist = Math.sqrt((x - center.x) ** 2 + (y - center.y) ** 2);
          if (dist < minDistBetweenBigLakes) {
            tooClose = true;
            break;
          }
        }
        
        if (!tooClose) {
          bigLakeCenters.push({ x, y, noise: noiseVal });
        }
      }
    }
  }
  
  // Pick 4-8 big lakes
  bigLakeCenters.sort((a, b) => a.noise - b.noise);
  const numBigLakes = Math.min(bigLakeCenters.length, 4 + Math.floor(Math.random() * 5));
  const selectedBigLakeCenters = bigLakeCenters.slice(0, numBigLakes);
  
  // Find potential centers for SMALL ponds (different noise range)
  const smallLakeCenters: { x: number; y: number; noise: number }[] = [];
  const pondNoise = (px: number, py: number) => perlinNoise(px, py, expansionSeed + 4000, 2);
  
  for (let y = minDistFromEdge; y < newSize - minDistFromEdge; y++) {
    for (let x = minDistFromEdge; x < newSize - minDistFromEdge; x++) {
      if (!isExpansionTile(x, y)) continue;
      if (grid[y][x].building.type === 'water') continue;
      
      const noiseVal = pondNoise(x, y);
      
      // Different noise range for small ponds
      if (noiseVal < 0.45) {
        // Check distance from big lakes
        let tooCloseToBig = false;
        for (const center of selectedBigLakeCenters) {
          const dist = Math.sqrt((x - center.x) ** 2 + (y - center.y) ** 2);
          if (dist < minDistBetweenBigLakes) {
            tooCloseToBig = true;
            break;
          }
        }
        if (tooCloseToBig) continue;
        
        // Check distance from other small lakes
        let tooClose = false;
        for (const center of smallLakeCenters) {
          const dist = Math.sqrt((x - center.x) ** 2 + (y - center.y) ** 2);
          if (dist < minDistBetweenSmallLakes) {
            tooClose = true;
            break;
          }
        }
        
        if (!tooClose) {
          smallLakeCenters.push({ x, y, noise: noiseVal });
        }
      }
    }
  }
  
  // Pick 10-20 small ponds
  smallLakeCenters.sort((a, b) => a.noise - b.noise);
  const numSmallLakes = Math.min(smallLakeCenters.length, 10 + Math.floor(Math.random() * 11));
  const selectedSmallLakeCenters = smallLakeCenters.slice(0, numSmallLakes);
  
  // Combine all lake centers with size info
  const allLakeCenters: { x: number; y: number; noise: number; isBig: boolean }[] = [
    ...selectedBigLakeCenters.map(c => ({ ...c, isBig: true })),
    ...selectedSmallLakeCenters.map(c => ({ ...c, isBig: false })),
  ];
  
  // Grow each lake using flood-fill
  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
  
  for (const center of allLakeCenters) {
    // Big lakes: 25-70 tiles, Small ponds: 4-15 tiles
    const targetSize = center.isBig 
      ? 25 + Math.floor(Math.random() * 46)
      : 4 + Math.floor(Math.random() * 12);
    const lakeTiles: { x: number; y: number }[] = [{ x: center.x, y: center.y }];
    const candidates: { x: number; y: number; dist: number; noise: number }[] = [];
    
    for (const [dx, dy] of directions) {
      const nx = center.x + dx;
      const ny = center.y + dy;
      if (nx >= 1 && nx < newSize - 1 &&
          ny >= 1 && ny < newSize - 1 &&
          grid[ny][nx].building.type !== 'water') {
        const dist = Math.sqrt(dx * dx + dy * dy);
        const noise = lakeNoise(nx, ny);
        candidates.push({ x: nx, y: ny, dist, noise });
      }
    }
    
    while (lakeTiles.length < targetSize && candidates.length > 0) {
      candidates.sort((a, b) => {
        if (Math.abs(a.dist - b.dist) < 0.5) {
          return a.noise - b.noise;
        }
        return a.dist - b.dist;
      });
      
      const pickIndex = Math.floor(Math.random() * Math.min(5, candidates.length));
      const picked = candidates.splice(pickIndex, 1)[0];
      
      if (lakeTiles.some(t => t.x === picked.x && t.y === picked.y)) continue;
      if (grid[picked.y][picked.x].building.type === 'water') continue;
      
      lakeTiles.push({ x: picked.x, y: picked.y });
      
      for (const [dx, dy] of directions) {
        const nx = picked.x + dx;
        const ny = picked.y + dy;
        if (nx >= 1 && nx < newSize - 1 &&
            ny >= 1 && ny < newSize - 1 &&
            grid[ny][nx].building.type !== 'water' &&
            !lakeTiles.some(t => t.x === nx && t.y === ny) &&
            !candidates.some(c => c.x === nx && c.y === ny)) {
          const dist = Math.sqrt((nx - center.x) ** 2 + (ny - center.y) ** 2);
          const noise = lakeNoise(nx, ny);
          candidates.push({ x: nx, y: ny, dist, noise });
        }
      }
    }
    
    // Apply lake tiles to grid
    for (const tile of lakeTiles) {
      grid[tile.y][tile.x].building = createBuilding('water');
      grid[tile.y][tile.x].landValue = 60;
    }
  }
  
  // Seventh pass: Generate rivers in expansion zones
  // Rivers flow from lakes or map edges toward other water bodies
  const riverChance = 0.4; // 40% chance to generate rivers
  if (Math.random() < riverChance) {
    const numRivers = 1 + Math.floor(Math.random() * 3); // 1-3 rivers
    
    for (let r = 0; r < numRivers; r++) {
      // Find a starting point: either from a new lake or from expansion edge
      let startX = 0, startY = 0;
      let endX = 0, endY = 0;
      let foundStart = false;
      
      // Try to start from a lake in expansion zone
      for (let attempts = 0; attempts < 50 && !foundStart; attempts++) {
        const testX = minDistFromEdge + Math.floor(Math.random() * (newSize - 2 * minDistFromEdge));
        const testY = minDistFromEdge + Math.floor(Math.random() * (newSize - 2 * minDistFromEdge));
        
        if (isExpansionTile(testX, testY) && grid[testY][testX].building.type === 'water') {
          // Check if this is edge of a water body
          let hasLandNeighbor = false;
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nx = testX + dx;
            const ny = testY + dy;
            if (nx >= 0 && ny >= 0 && nx < newSize && ny < newSize &&
                grid[ny][nx].building.type !== 'water') {
              hasLandNeighbor = true;
              startX = nx;
              startY = ny;
              break;
            }
          }
          if (hasLandNeighbor) {
            foundStart = true;
          }
        }
      }
      
      // If no lake edge found, start from expansion boundary
      if (!foundStart) {
        const edge = Math.floor(Math.random() * 4);
        switch (edge) {
          case 0: // Top
            startX = minDistFromEdge + Math.floor(Math.random() * (newSize - 2 * minDistFromEdge));
            startY = minDistFromEdge;
            break;
          case 1: // Bottom
            startX = minDistFromEdge + Math.floor(Math.random() * (newSize - 2 * minDistFromEdge));
            startY = newSize - minDistFromEdge - 1;
            break;
          case 2: // Left
            startX = minDistFromEdge;
            startY = minDistFromEdge + Math.floor(Math.random() * (newSize - 2 * minDistFromEdge));
            break;
          case 3: // Right
            startX = newSize - minDistFromEdge - 1;
            startY = minDistFromEdge + Math.floor(Math.random() * (newSize - 2 * minDistFromEdge));
            break;
        }
        if (!isExpansionTile(startX, startY)) continue;
        foundStart = true;
      }
      
      if (!foundStart) continue;
      
      // Find end point: another water body or opposite edge
      endX = newSize / 2 + (Math.random() - 0.5) * newSize * 0.6;
      endY = newSize / 2 + (Math.random() - 0.5) * newSize * 0.6;
      
      // Draw river using random walk biased toward end point
      let curX = startX;
      let curY = startY;
      const riverLength = 15 + Math.floor(Math.random() * 25); // 15-40 tiles
      const riverWidth = 1 + Math.floor(Math.random() * 2); // 1-2 tiles wide
      
      for (let step = 0; step < riverLength; step++) {
        // Place water at current position (and width)
        for (let w = 0; w < riverWidth; w++) {
          const wx = curX + (w % 2);
          const wy = curY + Math.floor(w / 2);
          if (wx >= 0 && wy >= 0 && wx < newSize && wy < newSize && isExpansionTile(wx, wy)) {
            grid[wy][wx].building = createBuilding('water');
          }
        }
        
        // Move toward end with some randomness (Perlin noise for organic curves)
        const riverNoise = perlinNoise(curX * 0.2, curY * 0.2, expansionSeed + 5000 + r * 100, 2);
        const angle = Math.atan2(endY - curY, endX - curX) + (riverNoise - 0.5) * Math.PI * 0.8;
        
        const nextX = Math.round(curX + Math.cos(angle));
        const nextY = Math.round(curY + Math.sin(angle));
        
        // Stop if we hit existing water or go out of bounds
        if (nextX < 1 || nextY < 1 || nextX >= newSize - 1 || nextY >= newSize - 1) break;
        if (!isExpansionTile(nextX, nextY)) break;
        if (grid[nextY][nextX].building.type === 'water' && step > 5) break; // Connect to water
        
        curX = nextX;
        curY = nextY;
      }
    }
  }
  
  return { grid, newSize };
}

/**
 * Shrink the grid by removing tiles from all sides.
 * The shrink deletes the outer tiles on each edge.
 * 
 * @param currentGrid The existing grid
 * @param currentSize The current grid size
 * @param shrinkAmount How many tiles to remove from EACH side (total reduction = currentSize - 2*shrinkAmount)
 * @returns New shrunken grid, or null if grid would be too small
 */
export function shrinkGrid(
  currentGrid: Tile[][],
  currentSize: number,
  shrinkAmount: number = 15
): { grid: Tile[][]; newSize: number } | null {
  const newSize = currentSize - shrinkAmount * 2;
  
  // Don't allow shrinking below a minimum size
  if (newSize < 20) {
    return null;
  }
  
  const grid: Tile[][] = [];
  
  // Copy tiles from the interior of the old grid
  for (let y = 0; y < newSize; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < newSize; x++) {
      const oldX = x + shrinkAmount;
      const oldY = y + shrinkAmount;
      const oldTile = currentGrid[oldY][oldX];
      
      // Copy tile with updated coordinates
      row.push({
        ...oldTile,
        x,
        y,
        building: { ...oldTile.building },
      });
    }
    grid.push(row);
  }
  
  return { grid, newSize };
}
