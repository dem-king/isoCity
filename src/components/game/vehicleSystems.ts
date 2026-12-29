import React, { useCallback, useRef } from 'react';
import { Bus, Car, CarDirection, EmergencyVehicle, EmergencyVehicleType, Pedestrian, WorldRenderState, TILE_WIDTH, TILE_HEIGHT } from './types';
import { BUS_COLORS, BUS_MIN_POPULATION, BUS_MIN_ZOOM, BUS_SPEED_MAX, BUS_SPEED_MIN, BUS_SPAWN_INTERVAL_MAX, BUS_SPAWN_INTERVAL_MIN, BUS_STOP_DURATION_MAX, BUS_STOP_DURATION_MIN, CAR_COLORS, CAR_MIN_ZOOM, CAR_MIN_ZOOM_MOBILE, DIRECTION_META, MAX_BUSES, MAX_BUSES_MOBILE, PEDESTRIAN_MAX_COUNT, PEDESTRIAN_MAX_COUNT_MOBILE, PEDESTRIAN_MIN_ZOOM, PEDESTRIAN_MIN_ZOOM_MOBILE, PEDESTRIAN_ROAD_TILE_DENSITY, PEDESTRIAN_ROAD_TILE_DENSITY_MOBILE, PEDESTRIAN_SPAWN_BATCH_SIZE, PEDESTRIAN_SPAWN_BATCH_SIZE_MOBILE, PEDESTRIAN_SPAWN_INTERVAL, PEDESTRIAN_SPAWN_INTERVAL_MOBILE, VEHICLE_FAR_ZOOM_THRESHOLD } from './constants';
import { isRoadTile, getDirectionOptions, pickNextDirection, findPathOnRoads, findPathForMode, getDirectionToTile, gridToScreen } from './utils';
import { findBusStops, findStations, findFires, SPORTS_TYPES, ACTIVE_RECREATION_TYPES } from './gridFinders';
import { getPedestrianCandidates } from './pedestrianCandidates';
import { drawPedestrians as drawPedestriansUtil } from './drawPedestrians';
import { BuildingType, Tile } from '@/types/game';
import {
  getTrafficLightState,
  canProceedThroughIntersection,
  TRAFFIC_LIGHT_TIMING,
  countSignalRoadConnections,
} from './trafficSystem';
import { isRailroadCrossing, shouldStopAtCrossing } from './railSystem';
import { isRoadType } from '@/lib/roadTypes';
import { getBuildingSize } from '@/lib/simulation';
import {
  FIRE_SCENE_LINGER_SECONDS,
  FIRE_TRUCK_POWER,
  FIRE_TRUCK_WATER_SECONDS,
  MAX_TRUCKS_PER_STATION,
  clearAllFireSuppression,
  clearTruckFireSuppression,
  fireTruckDemand,
  setTruckFireSuppression,
} from '@/games/isocity/realism/fireCombat';
import { getRandomCrimeType, getCrimeDuration, getCrimeSeverity } from './incidentData';
import {
  CRIME_SEVERITY_RANK,
  MAX_POLICE_CARS_PER_STATION,
  POLICE_CAR_SPEED,
  crimeTimeOfDayFactor,
  isPoliceStationOperational,
  policeSceneSeconds,
  reportCrimeOutcome,
  type CrimeIncident,
} from '@/games/isocity/realism/crimeWatch';
import {
  createPedestrian,
  updatePedestrianState,
  spawnPedestrianAtRecreation,
  spawnPedestrianFromBuilding,
  spawnPedestrianInsideBuilding,
  spawnPedestrianApproachingShop,
  getRandomBeachTile,
  spawnPedestrianAtBeach,
} from './pedestrianSystem';

/** Train type for crossing detection (minimal interface) */
export interface TrainForCrossing {
  tileX: number;
  tileY: number;
  direction: CarDirection;
  progress: number;
  carriages: { tileX: number; tileY: number }[];
}

export interface VehicleSystemRefs {
  carsRef: React.MutableRefObject<Car[]>;
  carIdRef: React.MutableRefObject<number>;
  carSpawnTimerRef: React.MutableRefObject<number>;
  busesRef: React.MutableRefObject<Bus[]>;
  busIdRef: React.MutableRefObject<number>;
  busSpawnTimerRef: React.MutableRefObject<number>;
  emergencyVehiclesRef: React.MutableRefObject<EmergencyVehicle[]>;
  emergencyVehicleIdRef: React.MutableRefObject<number>;
  emergencyDispatchTimerRef: React.MutableRefObject<number>;
  activeCrimeIncidentsRef: React.MutableRefObject<Map<string, CrimeIncident>>;
  crimeSpawnTimerRef: React.MutableRefObject<number>;
  pedestriansRef: React.MutableRefObject<Pedestrian[]>;
  pedestrianIdRef: React.MutableRefObject<number>;
  pedestrianSpawnTimerRef: React.MutableRefObject<number>;
  trafficLightTimerRef: React.MutableRefObject<number>;
  trainsRef: React.MutableRefObject<TrainForCrossing[]>;
}

export interface VehicleSystemState {
  worldStateRef: React.MutableRefObject<WorldRenderState>;
  gridVersionRef: React.MutableRefObject<number>;
  cachedRoadTileCountRef: React.MutableRefObject<{ count: number; gridVersion: number }>;
  // PERF: Pre-computed intersection map to avoid repeated getDirectionOptions() calls per-car per-frame
  cachedIntersectionMapRef: React.MutableRefObject<{ map: Map<number, boolean>; gridVersion: number }>;
  state: {
    services: {
      police: number[][];
    };
    stats: {
      population: number;
    };
  };
  isMobile: boolean;
}

/** 已建成且未废弃的消防局才能出警 */
function isFireStationOperational(building: Tile['building'] | undefined): boolean {
  if (!building || building.abandoned) return false;
  return building.constructionProgress === undefined || building.constructionProgress >= 100;
}

/** 某消防局在编的消防车数量（含出动、现场处置、归队途中） */
function countStationTrucks(vehicles: EmergencyVehicle[], stationX: number, stationY: number): number {
  let count = 0;
  for (const v of vehicles) {
    if (v.type === 'fire_truck' && v.stationX === stationX && v.stationY === stationY) count++;
  }
  return count;
}

/** 已经派往 (x, y) 火场的消防车数量（归队中的不算） */
function countAssignedTrucks(vehicles: EmergencyVehicle[], x: number, y: number): number {
  let count = 0;
  for (const v of vehicles) {
    if (v.type === 'fire_truck' && v.targetX === x && v.targetY === y && v.state !== 'returning') count++;
  }
  return count;
}

/** 某警察局在编的巡逻车数量（含出警、现场处置、归队途中） */
function countStationPoliceCars(vehicles: EmergencyVehicle[], stationX: number, stationY: number): number {
  let count = 0;
  for (const v of vehicles) {
    if (v.type === 'police_car' && v.stationX === stationX && v.stationY === stationY) count++;
  }
  return count;
}

export function useVehicleSystems(
  refs: VehicleSystemRefs,
  systemState: VehicleSystemState
) {
  const {
    carsRef,
    carIdRef,
    carSpawnTimerRef,
    busesRef,
    busIdRef,
    busSpawnTimerRef,
    emergencyVehiclesRef,
    emergencyVehicleIdRef,
    emergencyDispatchTimerRef,
    activeCrimeIncidentsRef,
    crimeSpawnTimerRef,
    pedestriansRef,
    pedestrianIdRef,
    pedestrianSpawnTimerRef,
    trafficLightTimerRef,
    trainsRef,
  } = refs;

  const { worldStateRef, gridVersionRef, cachedRoadTileCountRef, cachedIntersectionMapRef, state, isMobile } = systemState;

  // 机动车道路数量独立缓存（仅机动车道与公路桥）：步行街/自行车道/鹅卵石路不再虚增汽车与公交配额
  const motorRoadCountCacheRef = useRef<{ count: number; gridVersion: number }>({ count: 0, gridVersion: -1 });

  const spawnRandomCar = useCallback(() => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return false;
    
    for (let attempt = 0; attempt < 20; attempt++) {
      const tileX = Math.floor(Math.random() * currentGridSize);
      const tileY = Math.floor(Math.random() * currentGridSize);
      if (!isRoadTile(currentGrid, currentGridSize, tileX, tileY)) continue;
      
      const options = getDirectionOptions(currentGrid, currentGridSize, tileX, tileY);
      if (options.length === 0) continue;
      
      const direction = options[Math.floor(Math.random() * options.length)];
      // Lane offset based on direction for proper right-hand traffic
      // Positive offset = right side of road in direction of travel
      const baseLaneOffset = 4 + Math.random() * 2;
      // North and East get positive offset, South and West get negative
      const laneSign = (direction === 'north' || direction === 'east') ? 1 : -1;
      // Cars have a limited lifespan - shorter on mobile to reduce crowding
      const carMaxAge = isMobile 
        ? 25 + Math.random() * 15   // 25-40 seconds on mobile
        : 45 + Math.random() * 30; // 45-75 seconds on desktop
      
      carsRef.current.push({
        id: carIdRef.current++,
        tileX,
        tileY,
        direction,
        progress: Math.random() * 0.8,
        speed: (0.35 + Math.random() * 0.35) * 0.7,
        age: 0,
        maxAge: carMaxAge,
        color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
        laneOffset: laneSign * baseLaneOffset,
      });
      return true;
    }
    
    return false;
  }, [worldStateRef, carsRef, carIdRef, isMobile]);

  const findBusStopsCallback = useCallback((): { x: number; y: number }[] => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return findBusStops(currentGrid, currentGridSize);
  }, [worldStateRef]);

  const buildBusRoute = useCallback(() => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return null;

    const stops = findBusStopsCallback();
    if (stops.length < 2) return null;

    for (let attempt = 0; attempt < 10; attempt++) {
      const start = stops[Math.floor(Math.random() * stops.length)];
      let end = stops[Math.floor(Math.random() * stops.length)];
      if (start.x === end.x && start.y === end.y) {
        end = stops[(stops.indexOf(start) + 1) % stops.length];
      }

      const path = findPathOnRoads(currentGrid, currentGridSize, start.x, start.y, end.x, end.y);
      if (path && path.length > 0) {
        return { path, stops: [start, end] };
      }
    }

    return null;
  }, [worldStateRef, findBusStopsCallback]);

  const buildBusRouteFrom = useCallback((start: { x: number; y: number }) => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return null;

    const stops = findBusStopsCallback();
    if (stops.length < 2) return null;

    for (let attempt = 0; attempt < 10; attempt++) {
      const end = stops[Math.floor(Math.random() * stops.length)];
      if (end.x === start.x && end.y === start.y) continue;

      const path = findPathOnRoads(currentGrid, currentGridSize, start.x, start.y, end.x, end.y);
      if (path && path.length > 0) {
        return { path, stops: [start, end] };
      }
    }

    return null;
  }, [worldStateRef, findBusStopsCallback]);

  const spawnBus = useCallback(() => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return false;

    const route = buildBusRoute();
    if (!route) return false;

    const startTile = route.path[0];
    let direction: CarDirection = 'south';
    if (route.path.length > 1) {
      const nextTile = route.path[1];
      const dir = getDirectionToTile(startTile.x, startTile.y, nextTile.x, nextTile.y);
      if (dir) direction = dir;
    } else {
      const options = getDirectionOptions(currentGrid, currentGridSize, startTile.x, startTile.y);
      if (options.length > 0) {
        direction = options[Math.floor(Math.random() * options.length)];
      }
    }

    const baseLaneOffset = 6 + Math.random() * 2.5;
    const laneSign = (direction === 'north' || direction === 'east') ? 1 : -1;

    busesRef.current.push({
      id: busIdRef.current++,
      tileX: startTile.x,
      tileY: startTile.y,
      direction,
      progress: 0,
      speed: BUS_SPEED_MIN + Math.random() * (BUS_SPEED_MAX - BUS_SPEED_MIN),
      age: 0,
      maxAge: 160 + Math.random() * 120,
      color: BUS_COLORS[Math.floor(Math.random() * BUS_COLORS.length)],
      laneOffset: laneSign * baseLaneOffset,
      path: route.path,
      pathIndex: 0,
      stopTimer: 0,
      stops: route.stops,
    });

    return true;
  }, [worldStateRef, buildBusRoute, busesRef, busIdRef]);

  const spawnPedestrian = useCallback((candidates = getPedestrianCandidates(worldStateRef.current)) => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    if (!candidates) return false;
    const { residentials, destinations } = candidates;
    
    // Choose spawn type - more variety in pedestrian spawning
    const spawnType = Math.random();
    
    // 10% - Pedestrian at the beach (swimming or on mat)
    if (spawnType < 0.10) {
      const beachTiles = candidates.beaches;
      if (beachTiles.length > 0) {
        const beachInfo = getRandomBeachTile(beachTiles);
        if (beachInfo) {
          const home = residentials[Math.floor(Math.random() * residentials.length)];
          const ped = spawnPedestrianAtBeach(
            pedestrianIdRef.current++,
            beachInfo,
            currentGrid,
            currentGridSize,
            home.x,
            home.y
          );
          
          if (ped) {
            pedestriansRef.current.push(ped);
            return true;
          }
        }
      }
      // If no beach tiles, fall through to other spawn types
    }
    
    // 55% - Normal walking pedestrian heading to a destination
    if (spawnType < 0.65) {
      const home = residentials[Math.floor(Math.random() * residentials.length)];
      
      let dest = destinations[Math.floor(Math.random() * destinations.length)];
      
      // 35% chance to head to school when schools exist - makes student life visible
      const schoolDests = destinations.filter(d => d.type === 'school');
      if (schoolDests.length > 0 && Math.random() < 0.35) {
        dest = schoolDests[Math.floor(Math.random() * schoolDests.length)];
      } else {
        // 35% chance to pick a commercial destination (shop) - boost shopping activity
        const commercialDests = destinations.filter(d => d.type === 'commercial');
        if (Math.random() < 0.35 && commercialDests.length > 0) {
          // Prefer shops over offices for visible shopping
          const { grid: currentGrid } = worldStateRef.current;
          const shopDests = commercialDests.filter(d => {
            const tile = currentGrid[d.y]?.[d.x];
            const buildingType = tile?.building.type;
            return buildingType === 'shop_small' || buildingType === 'shop_medium' || buildingType === 'mall';
          });
          dest = shopDests.length > 0 
            ? shopDests[Math.floor(Math.random() * shopDests.length)]
            : commercialDests[Math.floor(Math.random() * commercialDests.length)];
        }
        // 25% chance to re-roll and specifically pick a sports/active facility if available
        else if (Math.random() < 0.25 && dest.type === 'park') {
          const { grid: currentGrid } = worldStateRef.current;
          const boostedDests = destinations.filter(d => {
            if (d.type !== 'park') return false;
            const tile = currentGrid[d.y]?.[d.x];
            const buildingType = tile?.building.type;
            return buildingType && (SPORTS_TYPES.includes(buildingType) || ACTIVE_RECREATION_TYPES.includes(buildingType));
          });
          if (boostedDests.length > 0) {
            dest = boostedDests[Math.floor(Math.random() * boostedDests.length)];
          }
        }
      }
      
      // 主力通勤行人使用行人模式寻路：能走步行街/自行车道/鹅卵石路，并优先选择慢行道
      const path = findPathForMode(currentGrid, currentGridSize, home.x, home.y, dest.x, dest.y, 'pedestrian');
      if (!path || path.length === 0) {
        return false;
      }
      
      // For shop destinations, start closer to destination so we see arrivals more often
      let startIndex: number;
      if (dest.type === 'commercial' && path.length > 3) {
        // Start in the second half of the path (closer to shop)
        const minStart = Math.floor(path.length * 0.5);
        startIndex = minStart + Math.floor(Math.random() * (path.length - minStart));
      } else {
        startIndex = Math.floor(Math.random() * path.length);
      }
      const startTile = path[startIndex];
      
      let direction: CarDirection = 'south';
      if (startIndex + 1 < path.length) {
        const nextTile = path[startIndex + 1];
        const dir = getDirectionToTile(startTile.x, startTile.y, nextTile.x, nextTile.y);
        if (dir) direction = dir;
      } else if (startIndex > 0) {
        const prevTile = path[startIndex - 1];
        const dir = getDirectionToTile(prevTile.x, prevTile.y, startTile.x, startTile.y);
        if (dir) direction = dir;
      }
      
      const ped = createPedestrian(
        pedestrianIdRef.current++,
        home.x,
        home.y,
        dest.x,
        dest.y,
        dest.type,
        path,
        startIndex,
        direction
      );
      
      pedestriansRef.current.push(ped);
      return true;
    }
    
    // 18% - Pedestrian already at a recreation area
    if (spawnType < 0.83) {
      const recreationAreas = candidates.recreation;
      if (recreationAreas.length === 0) return false;
      
      let area = recreationAreas[Math.floor(Math.random() * recreationAreas.length)];
      
      // 50% chance to re-roll and pick a sports/active facility if available
      if (Math.random() < 0.5) {
        const sportsAreas = recreationAreas.filter(a => 
          SPORTS_TYPES.includes(a.buildingType) || ACTIVE_RECREATION_TYPES.includes(a.buildingType)
        );
        if (sportsAreas.length > 0) {
          area = sportsAreas[Math.floor(Math.random() * sportsAreas.length)];
        }
      }
      const home = residentials[Math.floor(Math.random() * residentials.length)];
      
      const ped = spawnPedestrianAtRecreation(
        pedestrianIdRef.current++,
        area.x,
        area.y,
        currentGrid,
        currentGridSize,
        home.x,
        home.y
      );
      
      if (ped) {
        pedestriansRef.current.push(ped);
        return true;
      }
      return false;
    }
    
    // 5% - Pedestrian already inside a shop/building (shopping, working, etc.)
    if (spawnType < 0.88) {
      const enterableBuildings = candidates.enterable;
      if (enterableBuildings.length === 0) return false;
      
      // Prefer shops/commercial buildings for more visible shopping activity
      const shopBuildings = enterableBuildings.filter(b => 
        b.buildingType === 'shop_small' || b.buildingType === 'shop_medium' || b.buildingType === 'mall'
      );
      const buildingList = shopBuildings.length > 0 && Math.random() < 0.7 ? shopBuildings : enterableBuildings;
      
      const building = buildingList[Math.floor(Math.random() * buildingList.length)];
      const home = residentials[Math.floor(Math.random() * residentials.length)];
      
      const ped = spawnPedestrianInsideBuilding(
        pedestrianIdRef.current++,
        building.x,
        building.y,
        currentGrid,
        currentGridSize,
        home.x,
        home.y
      );
      
      if (ped) {
        pedestriansRef.current.push(ped);
        return true;
      }
      return false;
    }
    
    // 7% - Pedestrian approaching a shop (visible at entrance)
    if (spawnType < 0.95) {
      const enterableBuildings = candidates.enterable;
      const shopBuildings = enterableBuildings.filter(b => 
        b.buildingType === 'shop_small' || b.buildingType === 'shop_medium' || b.buildingType === 'mall'
      );
      
      if (shopBuildings.length === 0) return false;
      
      const shop = shopBuildings[Math.floor(Math.random() * shopBuildings.length)];
      const home = residentials[Math.floor(Math.random() * residentials.length)];
      
      const ped = spawnPedestrianApproachingShop(
        pedestrianIdRef.current++,
        shop.x,
        shop.y,
        currentGrid,
        currentGridSize,
        home.x,
        home.y
      );
      
      if (ped) {
        pedestriansRef.current.push(ped);
        return true;
      }
      return false;
    }
    
    // 5% - Pedestrian exiting from a building
    const enterableBuildings = candidates.enterable;
    if (enterableBuildings.length === 0) return false;
    
    const building = enterableBuildings[Math.floor(Math.random() * enterableBuildings.length)];
    const home = residentials[Math.floor(Math.random() * residentials.length)];
    
    const ped = spawnPedestrianFromBuilding(
      pedestrianIdRef.current++,
      building.x,
      building.y,
      currentGrid,
      currentGridSize,
      home.x,
      home.y
    );
    
    if (ped) {
      pedestriansRef.current.push(ped);
      return true;
    }
    return false;
  }, [worldStateRef, pedestriansRef, pedestrianIdRef]);

  const findStationsCallback = useCallback((type: 'fire_station' | 'police_station'): { x: number; y: number }[] => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return findStations(currentGrid, currentGridSize, type);
  }, [worldStateRef]);

  const findFiresCallback = useCallback((): { x: number; y: number }[] => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return findFires(currentGrid, currentGridSize);
  }, [worldStateRef]);

  const spawnCrimeIncidents = useCallback((delta: number, hour?: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0 || currentSpeed === 0) return;
    
    const speedMultiplier = currentSpeed === 1 ? 1 : currentSpeed === 2 ? 2 : 3;
    crimeSpawnTimerRef.current -= delta * speedMultiplier;
    
    if (crimeSpawnTimerRef.current > 0) return;
    crimeSpawnTimerRef.current = 3 + Math.random() * 2;
    
    const eligibleTiles: { x: number; y: number; policeCoverage: number }[] = [];
    
    for (let y = 0; y < currentGridSize; y++) {
      for (let x = 0; x < currentGridSize; x++) {
        const tile = currentGrid[y][x];
        const isBuilding = tile.building.type !== 'grass' && 
            tile.building.type !== 'water' && 
            !isRoadType(tile.building.type) && 
            tile.building.type !== 'bridge' && 
            tile.building.type !== 'tree' &&
            tile.building.type !== 'empty';
        const hasActivity = tile.building.population > 0 || tile.building.jobs > 0;
        
        if (isBuilding && hasActivity) {
          const policeCoverage = state.services.police[y]?.[x] || 0;
          eligibleTiles.push({ x, y, policeCoverage });
        }
      }
    }
    
    if (eligibleTiles.length === 0) return;
    
    const avgCoverage = eligibleTiles.reduce((sum, t) => sum + t.policeCoverage, 0) / eligibleTiles.length;
    const baseChance = avgCoverage < 20 ? 0.4 : avgCoverage < 40 ? 0.25 : avgCoverage < 60 ? 0.15 : 0.08;
    // 时段修正：深夜案件更频繁，清晨最少
    const spawnChance = Math.min(0.65, baseChance * crimeTimeOfDayFactor(hour ?? 12));
    
    const population = state.stats.population;
    const maxActiveCrimes = Math.max(2, Math.floor(population / 500));
    
    if (activeCrimeIncidentsRef.current.size >= maxActiveCrimes) return;
    
    const crimesToSpawn = Math.random() < 0.3 ? 2 : 1;
    
    for (let i = 0; i < crimesToSpawn; i++) {
      if (activeCrimeIncidentsRef.current.size >= maxActiveCrimes) break;
      if (Math.random() > spawnChance) continue;
      
      const weightedTiles = eligibleTiles.filter(t => {
        const key = `${t.x},${t.y}`;
        if (activeCrimeIncidentsRef.current.has(key)) return false;
        const weight = Math.max(0.1, 1 - t.policeCoverage / 100);
        return Math.random() < weight;
      });
      
      if (weightedTiles.length === 0) continue;
      
      const target = weightedTiles[Math.floor(Math.random() * weightedTiles.length)];
      const key = `${target.x},${target.y}`;
      
      const crimeType = getRandomCrimeType(hour);
      const duration = getCrimeDuration(crimeType);
      
      activeCrimeIncidentsRef.current.set(key, {
        x: target.x,
        y: target.y,
        type: crimeType,
        severity: getCrimeSeverity(crimeType),
        timeRemaining: duration,
        totalTime: duration,
        vehicleId: null,
        dispatchSeconds: 0,
      });
    }
  }, [worldStateRef, crimeSpawnTimerRef, activeCrimeIncidentsRef, state.services.police, state.stats.population]);

  const updateCrimeIncidents = useCallback((delta: number) => {
    const { speed: currentSpeed } = worldStateRef.current;
    if (currentSpeed === 0) return;
    
    const speedMultiplier = currentSpeed === 1 ? 1 : currentSpeed === 2 ? 2 : 3;
    const keysToDelete: string[] = [];
    
    // PERF: Use for...of instead of forEach for Map iteration
    for (const [key, crime] of activeCrimeIncidentsRef.current) {
      // 已派警的案件：嫌疑人逃离倒计时冻结，等警车到场处置
      if (crime.vehicleId !== null) continue;
      
      const newTimeRemaining = crime.timeRemaining - delta * speedMultiplier;
      if (newTimeRemaining <= 0) {
        keysToDelete.push(key);
        // 超时未出警：嫌疑人逃脱，上报模拟层折算治安压力
        reportCrimeOutcome({
          kind: 'escaped',
          crimeType: crime.type,
          x: crime.x,
          y: crime.y,
        });
      } else {
        activeCrimeIncidentsRef.current.set(key, { ...crime, timeRemaining: newTimeRemaining });
      }
    }
    
    // PERF: Use for loop instead of forEach
    for (let i = 0; i < keysToDelete.length; i++) {
      activeCrimeIncidentsRef.current.delete(keysToDelete[i]);
    }
  }, [worldStateRef, activeCrimeIncidentsRef]);

  const dispatchEmergencyVehicle = useCallback((
    type: EmergencyVehicleType,
    stationX: number,
    stationY: number,
    targetX: number,
    targetY: number,
    precomputedPath?: { x: number; y: number }[] | null
  ): number | null => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) return null;

    const path = precomputedPath ?? findPathOnRoads(currentGrid, currentGridSize, stationX, stationY, targetX, targetY);
    if (!path || path.length === 0) return null;

    const startTile = path[0];
    let direction: CarDirection = 'south';
    
    if (path.length >= 2) {
      const nextTile = path[1];
      const dir = getDirectionToTile(startTile.x, startTile.y, nextTile.x, nextTile.y);
      if (dir) direction = dir;
    }

    const vehicleId = emergencyVehicleIdRef.current++;

    emergencyVehiclesRef.current.push({
      id: vehicleId,
      type,
      tileX: startTile.x,
      tileY: startTile.y,
      direction,
      progress: 0,
      speed: type === 'fire_truck' ? 0.8 : POLICE_CAR_SPEED,
      state: 'dispatching',
      stationX,
      stationY,
      targetX,
      targetY,
      path,
      pathIndex: 0,
      respondTime: 0,
      laneOffset: 0,
      flashTimer: 0,
      water: type === 'fire_truck' ? 1 : 0,
    });

    return vehicleId;
  }, [worldStateRef, emergencyVehiclesRef, emergencyVehicleIdRef]);

  const updateEmergencyDispatch = useCallback(() => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0 || currentSpeed === 0) return;

    const vehicles = emergencyVehiclesRef.current;

    // 消防出警：按建筑规模决定需要的消防车数量；选「已建成」且在编车辆未满、路程最近的消防局
    const fires = findFiresCallback();
    if (fires.length > 0) {
      const stations = findStationsCallback('fire_station').filter((station) =>
        isFireStationOperational(currentGrid[station.y]?.[station.x]?.building)
      );

      for (const fire of fires) {
        const tile = currentGrid[fire.y]?.[fire.x];
        if (!tile) continue;

        const demand = fireTruckDemand(getBuildingSize(tile.building.type));
        let need = demand - countAssignedTrucks(vehicles, fire.x, fire.y);

        while (need > 0) {
          let bestStation: { x: number; y: number } | null = null;
          let bestPath: { x: number; y: number }[] | null = null;
          let bestLength = Infinity;

          for (const station of stations) {
            if (countStationTrucks(vehicles, station.x, station.y) >= MAX_TRUCKS_PER_STATION) continue;
            const manhattan = Math.abs(station.x - fire.x) + Math.abs(station.y - fire.y);
            if (manhattan >= bestLength) continue;
            const path = findPathOnRoads(currentGrid, currentGridSize, station.x, station.y, fire.x, fire.y);
            if (!path || path.length === 0) continue;
            if (path.length < bestLength) {
              bestLength = path.length;
              bestStation = station;
              bestPath = path;
            }
          }

          if (!bestStation || !bestPath) break;
          if (dispatchEmergencyVehicle('fire_truck', bestStation.x, bestStation.y, fire.x, fire.y, bestPath) === null) break;
          need -= 1;
        }
      }
    }

    // 治安出警：只接尚未派警的案件；按严重度从高到低、剩余时间从短到长排序（110 优先级）
    const pendingCrimes = Array.from(activeCrimeIncidentsRef.current.entries())
      .filter(([, incident]) => incident.vehicleId === null)
      .sort((a, b) => {
        const rankDiff = CRIME_SEVERITY_RANK[b[1].severity] - CRIME_SEVERITY_RANK[a[1].severity];
        return rankDiff !== 0 ? rankDiff : a[1].timeRemaining - b[1].timeRemaining;
      });
    if (pendingCrimes.length === 0) return;

    // 只有建成、未废弃且在供电的警察局才能接警出车
    const policeStations = findStationsCallback('police_station').filter((station) =>
      isPoliceStationOperational(currentGrid[station.y]?.[station.x]?.building)
    );
    if (policeStations.length === 0) return;

    const maxDispatchPerCheck = Math.max(3, Math.min(6, policeStations.length * 2));
    let dispatched = 0;
    for (const [, crime] of pendingCrimes) {
      if (dispatched >= maxDispatchPerCheck) break;

      // 按路网实际路径长度挑最近且尚有空余巡逻车的警局（曼哈顿距离只用于排序剪枝）
      const candidates = policeStations
        .map((station) => ({
          station,
          manhattan: Math.abs(station.x - crime.x) + Math.abs(station.y - crime.y),
        }))
        .sort((a, b) => a.manhattan - b.manhattan);

      let bestStation: { x: number; y: number } | null = null;
      let bestPath: { x: number; y: number }[] | null = null;
      let bestLength = Infinity;

      for (const { station, manhattan } of candidates) {
        if (manhattan >= bestLength) break; // 路网路径不会短于曼哈顿距离，后面的只会更远
        if (countStationPoliceCars(vehicles, station.x, station.y) >= MAX_POLICE_CARS_PER_STATION) continue;
        const path = findPathOnRoads(currentGrid, currentGridSize, station.x, station.y, crime.x, crime.y);
        if (!path || path.length === 0) continue;
        if (path.length < bestLength) {
          bestLength = path.length;
          bestStation = station;
          bestPath = path;
        }
      }

      if (!bestStation || !bestPath) continue;

      const vehicleId = dispatchEmergencyVehicle('police_car', bestStation.x, bestStation.y, crime.x, crime.y, bestPath);
      if (vehicleId === null) continue;

      crime.vehicleId = vehicleId;
      crime.dispatchSeconds = Math.max(0, bestPath.length - 1) / POLICE_CAR_SPEED;
      dispatched++;
    }
  }, [worldStateRef, emergencyVehiclesRef, findFiresCallback, findStationsCallback, dispatchEmergencyVehicle, activeCrimeIncidentsRef]);

  const updateEmergencyVehicles = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed } = worldStateRef.current;
    if (!currentGrid || currentGridSize <= 0) {
      emergencyVehiclesRef.current = [];
      // 事件随城市重载失效：释放所有已派警的案件，避免嫌疑人倒计时永久冻结
      for (const incident of activeCrimeIncidentsRef.current.values()) {
        incident.vehicleId = null;
      }
      clearAllFireSuppression();
      return;
    }

    const speedMultiplier = currentSpeed === 0 ? 0 : currentSpeed === 1 ? 1 : currentSpeed === 2 ? 2.5 : 4;
    
    emergencyDispatchTimerRef.current -= delta;
    if (emergencyDispatchTimerRef.current <= 0) {
      updateEmergencyDispatch();
      emergencyDispatchTimerRef.current = 1.5;
    }

    const updatedVehicles: EmergencyVehicle[] = [];

    // 警车因断路/越界/道路被拆无法继续任务时：只释放案件（恢复嫌疑人倒计时、等待改派），
    // 不删除案件——现实里警车到不了，案件仍然存在。
    const releaseCrimeIncident = (vehicle: EmergencyVehicle) => {
      if (vehicle.type !== 'police_car') return;
      const incident = activeCrimeIncidentsRef.current.get(`${vehicle.targetX},${vehicle.targetY}`);
      if (incident && incident.vehicleId === vehicle.id) {
        incident.vehicleId = null;
      }
    };

    // 从当前位置找路回消防局/警局；到不了（已在局门口）就返回 false 表示直接收队
    const sendHome = (vehicle: EmergencyVehicle): boolean => {
      const returnPath = findPathOnRoads(
        currentGrid, currentGridSize,
        vehicle.tileX, vehicle.tileY,
        vehicle.stationX, vehicle.stationY
      );

      if (returnPath && returnPath.length >= 2) {
        vehicle.path = returnPath;
        vehicle.pathIndex = 0;
        vehicle.state = 'returning';
        vehicle.progress = 0;
        vehicle.respondTime = 0;

        const nextTile = returnPath[1];
        const dir = getDirectionToTile(vehicle.tileX, vehicle.tileY, nextTile.x, nextTile.y);
        if (dir) vehicle.direction = dir;
        return true;
      }

      return false;
    };
    
    for (const vehicle of [...emergencyVehiclesRef.current]) {
      vehicle.flashTimer += delta * 8;

      // 消防车每帧先撤销上一帧的压制登记；只有仍在喷水的车会在下面重新登记
      if (vehicle.type === 'fire_truck') {
        clearTruckFireSuppression(vehicle.id);
      }
      
      if (vehicle.state === 'responding') {
        if (vehicle.type === 'fire_truck') {
          const targetTile = currentGrid[vehicle.targetY]?.[vehicle.targetX];
          const stillBurning = !!targetTile?.building.onFire;

          if (!stillBurning) {
            // 明火已扑灭：原地确认片刻后归队
            vehicle.respondTime += delta * speedMultiplier;
            if (vehicle.respondTime >= FIRE_SCENE_LINGER_SECONDS) {
              if (sendHome(vehicle)) updatedVehicles.push(vehicle);
              continue;
            }
            updatedVehicles.push(vehicle);
            continue;
          }

          if ((vehicle.water ?? 0) <= 0) {
            // 水罐耗尽：回消防局补水；若火还没灭，调度会在归队后再次派车
            if (sendHome(vehicle)) updatedVehicles.push(vehicle);
            continue;
          }

          // 喷射灭火：消耗水罐，并向模拟层登记压制力
          vehicle.water = Math.max(0, (vehicle.water ?? 0) - (delta * speedMultiplier) / FIRE_TRUCK_WATER_SECONDS);
          setTruckFireSuppression(vehicle.id, vehicle.targetX, vehicle.targetY, FIRE_TRUCK_POWER);
          updatedVehicles.push(vehicle);
          continue;
        }

        if (!isRoadTile(currentGrid, currentGridSize, vehicle.tileX, vehicle.tileY)) {
          releaseCrimeIncident(vehicle);
          continue;
        }
        
        vehicle.respondTime += delta * speedMultiplier;
        const sceneKey = `${vehicle.targetX},${vehicle.targetY}`;
        const incident = activeCrimeIncidentsRef.current.get(sceneKey);
        if (!incident) {
          // 案件已消失（城市重置等）：直接归队
          if (sendHome(vehicle)) updatedVehicles.push(vehicle);
          continue;
        }
        const sceneSeconds = policeSceneSeconds(incident.severity);
        
        if (vehicle.respondTime >= sceneSeconds) {
          // 现场处置完毕：案件破获，上报模拟层
          reportCrimeOutcome({
            kind: 'resolved',
            crimeType: incident.type,
            x: incident.x,
            y: incident.y,
            responseSeconds: (incident.dispatchSeconds ?? 0) + sceneSeconds,
          });
          activeCrimeIncidentsRef.current.delete(sceneKey);
          if (sendHome(vehicle)) updatedVehicles.push(vehicle);
          continue;
        }
        
        updatedVehicles.push(vehicle);
        continue;
      }
      
      if (!isRoadTile(currentGrid, currentGridSize, vehicle.tileX, vehicle.tileY)) {
        releaseCrimeIncident(vehicle);
        continue;
      }
      
      if (vehicle.tileX < 0 || vehicle.tileX >= currentGridSize || 
          vehicle.tileY < 0 || vehicle.tileY >= currentGridSize) {
        releaseCrimeIncident(vehicle);
        continue;
      }

      // 消防车在途时若火已被扑灭或建筑被拆，直接掉头归队
      if (vehicle.type === 'fire_truck' && vehicle.state === 'dispatching') {
        const targetTile = currentGrid[vehicle.targetY]?.[vehicle.targetX];
        if (!targetTile?.building.onFire) {
          if (sendHome(vehicle)) updatedVehicles.push(vehicle);
          continue;
        }
      }
      
      vehicle.progress += vehicle.speed * delta * speedMultiplier;
      
      let shouldRemove = false;
      
      if (vehicle.path.length === 1 && vehicle.state === 'dispatching') {
        vehicle.state = 'responding';
        vehicle.respondTime = 0;
        vehicle.progress = 0;
        updatedVehicles.push(vehicle);
        continue;
      }
      
      while (vehicle.progress >= 1 && vehicle.pathIndex < vehicle.path.length - 1) {
        const upcoming = vehicle.path[vehicle.pathIndex + 1];
        if (!isRoadTile(currentGrid, currentGridSize, upcoming.x, upcoming.y)) {
          shouldRemove = true;
          break;
        }
        vehicle.pathIndex++;
        vehicle.progress -= 1;
        
        const currentTile = vehicle.path[vehicle.pathIndex];
        
        if (currentTile.x < 0 || currentTile.x >= currentGridSize || 
            currentTile.y < 0 || currentTile.y >= currentGridSize) {
          shouldRemove = true;
          break;
        }
        
        vehicle.tileX = currentTile.x;
        vehicle.tileY = currentTile.y;
        
        if (vehicle.pathIndex >= vehicle.path.length - 1) {
          if (vehicle.state === 'dispatching') {
            vehicle.state = 'responding';
            vehicle.respondTime = 0;
            vehicle.progress = 0;
          } else if (vehicle.state === 'returning') {
            shouldRemove = true;
          }
          break;
        }
        
        if (vehicle.pathIndex + 1 < vehicle.path.length) {
          const nextTile = vehicle.path[vehicle.pathIndex + 1];
          const dir = getDirectionToTile(vehicle.tileX, vehicle.tileY, nextTile.x, nextTile.y);
          if (dir) vehicle.direction = dir;
        }
      }
      
      if (shouldRemove) {
        releaseCrimeIncident(vehicle);
        continue;
      }
      
      updatedVehicles.push(vehicle);
    }
    
    emergencyVehiclesRef.current = updatedVehicles;
  }, [worldStateRef, emergencyVehiclesRef, emergencyDispatchTimerRef, updateEmergencyDispatch, activeCrimeIncidentsRef]);

  // Helper to check if a tile is an intersection (3+ connections)
  // PERF: Use cached intersection map to avoid repeated O(n) getDirectionOptions() calls per-car per-frame
  const isIntersection = useCallback((grid: Tile[][], gridSize: number, x: number, y: number): boolean => {
    if (!isRoadTile(grid, gridSize, x, y)) return false;
    
    // Check if cache is valid for current grid version
    const currentVersion = gridVersionRef.current;
    if (cachedIntersectionMapRef.current.gridVersion !== currentVersion) {
      // Rebuild the intersection cache for the entire grid
      const newMap = new Map<number, boolean>();
      for (let cy = 0; cy < gridSize; cy++) {
        for (let cx = 0; cx < gridSize; cx++) {
          if (isRoadTile(grid, gridSize, cx, cy)) {
            const options = getDirectionOptions(grid, gridSize, cx, cy);
            newMap.set(cy * gridSize + cx, options.length >= 3);
          }
        }
      }
      cachedIntersectionMapRef.current = { map: newMap, gridVersion: currentVersion };
    }
    
    // O(1) lookup from cache
    const key = y * gridSize + x;
    return cachedIntersectionMapRef.current.map.get(key) ?? false;
  }, [gridVersionRef, cachedIntersectionMapRef]);

  const updateCars = useCallback((delta: number, roaming = false) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed, zoom: currentZoom } = worldStateRef.current;
    
    // Clear cars if zoomed out too far (use mobile threshold on mobile for better perf)
    // Also use far zoom threshold for desktop when very zoomed out (for large maps)
    const carMinZoom = isMobile ? CAR_MIN_ZOOM_MOBILE : CAR_MIN_ZOOM;
    const effectiveMinZoom = Math.max(carMinZoom, VEHICLE_FAR_ZOOM_THRESHOLD);
    // The 3D camera has its own distance, independent of the last map zoom.
    if (!roaming && currentZoom < effectiveMinZoom) {
      carsRef.current = [];
      return;
    }
    
    // Don't clear cars if grid is temporarily unavailable - just skip update
    if (!currentGrid || currentGridSize <= 0) {
      return;
    }
    
    const speedMultiplier = currentSpeed === 0 ? 0 : currentSpeed === 1 ? 1 : currentSpeed === 2 ? 2.5 : 4;
    
    // Scale car count with motor road tiles only (slow roads like pedestrian/bike paths do not spawn cars)
    const currentGridVersion = gridVersionRef.current;
    let roadTileCount: number;
    if (motorRoadCountCacheRef.current.gridVersion === currentGridVersion) {
      roadTileCount = motorRoadCountCacheRef.current.count;
    } else {
      roadTileCount = 0;
      for (let y = 0; y < currentGridSize; y++) {
        for (let x = 0; x < currentGridSize; x++) {
          if (isRoadTile(currentGrid, currentGridSize, x, y)) {
            roadTileCount++;
          }
        }
      }
      motorRoadCountCacheRef.current = { count: roadTileCount, gridVersion: currentGridVersion };
    }
    
    // Target ~0.5 cars per road tile on desktop, ~0.15 on mobile (for performance)
    // This ensures large maps with more roads get proportionally more cars
    const carDensity = isMobile ? 0.15 : 0.5;
    const targetCars = Math.floor(roadTileCount * carDensity);
    // Cap at 800 for desktop, 60 for mobile - minimum 10/15 for small cities
    const maxCars = isMobile 
      ? Math.min(60, Math.max(10, targetCars))
      : Math.min(800, Math.max(15, targetCars));
    
    carSpawnTimerRef.current -= delta;
    if (carsRef.current.length < maxCars && carSpawnTimerRef.current <= 0) {
      // Spawn cars at a moderate rate - spawn more at once on large maps to catch up faster
      // Mobile: spawn fewer cars at once and slower intervals
      const deficit = maxCars - carsRef.current.length;
      const carsToSpawn = isMobile 
        ? Math.min(1, deficit) 
        : Math.min(deficit > 50 ? 4 : 2, deficit);
      let spawnedCount = 0;
      for (let i = 0; i < carsToSpawn; i++) {
        if (spawnRandomCar()) {
          spawnedCount++;
        }
      }
      // Mobile: slower spawn rate (0.8-1.2s vs 0.3-0.7s on desktop)
      carSpawnTimerRef.current = spawnedCount > 0 
        ? (isMobile ? 0.8 + Math.random() * 0.4 : 0.3 + Math.random() * 0.4) 
        : 0.1;
    }
    
    // Get current traffic light state
    const trafficTime = trafficLightTimerRef.current;
    const lightState = getTrafficLightState(trafficTime);
    
    // Build spatial index of cars by tile for efficient collision detection
    // PERF: Use numeric keys (y * gridSize + x) instead of string keys
    const carsByTile = new Map<number, Car[]>();
    for (const car of carsRef.current) {
      const key = car.tileY * currentGridSize + car.tileX;
      if (!carsByTile.has(key)) carsByTile.set(key, []);
      carsByTile.get(key)!.push(car);
    }
    
    const updatedCars: Car[] = [];
    for (const car of [...carsRef.current]) {
      // Update car age and remove if too old
      car.age += delta * speedMultiplier;
      if (car.age > car.maxAge) {
        continue; // Car has exceeded its lifespan
      }
      
      // 若脚下已变成慢行道（如原路被改铺为鹅卵石/步行街）或非道路，迁移到附近机动车道
      const onRoad = isRoadTile(currentGrid, currentGridSize, car.tileX, car.tileY);
      if (!onRoad) {
        let relocated = false;
        for (let r = 1; r <= 8 && !relocated; r++) {
          for (let dy = -r; dy <= r && !relocated; dy++) {
            for (let dx = -r; dx <= r && !relocated; dx++) {
              if (Math.abs(dx) === r || Math.abs(dy) === r) {
                const nx = car.tileX + dx;
                const ny = car.tileY + dy;
                if (isRoadTile(currentGrid, currentGridSize, nx, ny)) {
                  car.tileX = nx;
                  car.tileY = ny;
                  car.progress = 0.5;
                  const opts = getDirectionOptions(currentGrid, currentGridSize, nx, ny);
                  if (opts.length > 0) {
                    car.direction = opts[Math.floor(Math.random() * opts.length)];
                  }
                  const baseLaneOffset = 4 + Math.random() * 2;
                  const laneSign = (car.direction === 'north' || car.direction === 'east') ? 1 : -1;
                  car.laneOffset = laneSign * baseLaneOffset;
                  relocated = true;
                }
              }
            }
          }
        }
        // 附近没有机动车道时直接回收车辆，绝不让汽车停留在慢行道或草地上
        if (!relocated) continue;
      }
      
      // Check if approaching an intersection with red light
      // Only stop BEFORE entering the intersection, never while inside it
      let shouldStop = false;
      
      const meta = DIRECTION_META[car.direction];
      const nextX = car.tileX + meta.step.x;
      const nextY = car.tileY + meta.step.y;
      const currentIsIntersection = isIntersection(currentGrid, currentGridSize, car.tileX, car.tileY);
      const nextIsIntersection = isIntersection(currentGrid, currentGridSize, nextX, nextY);
      
      // If we're NOT in an intersection and the next tile IS an intersection
      if (!currentIsIntersection && nextIsIntersection) {
        // Check immediately and stop well before the intersection
        if (!canProceedThroughIntersection(car.direction, lightState)) {
          shouldStop = true;
        }
      }
      
      // Check for railroad crossing ahead
      // Stop if approaching a crossing with a train nearby
      if (!shouldStop) {
        const trains = trainsRef.current;
        
        // Check current tile (if we're about to enter a crossing)
        if (isRailroadCrossing(currentGrid, currentGridSize, car.tileX, car.tileY)) {
          // We're on a crossing - check if a train is approaching/occupying it
          if (shouldStopAtCrossing(trains, car.tileX, car.tileY)) {
            // If we're early in crossing, stop immediately
            if (car.progress < 0.3) {
              shouldStop = true;
            }
            // Otherwise, keep moving through to clear the crossing
          }
        }
        
        // Check next tile (approaching a crossing)
        if (!shouldStop && car.progress > 0.5 && isRailroadCrossing(currentGrid, currentGridSize, nextX, nextY)) {
          if (shouldStopAtCrossing(trains, nextX, nextY)) {
            shouldStop = true;
          }
        }
      }
      
      // Check for car ahead - efficient spatial lookup
      // Only check cars going the SAME direction (same lane)
      if (!shouldStop) {
        // Check same tile for car ahead in same lane
        // PERF: Use numeric key lookup
        const sameTileCars = carsByTile.get(car.tileY * currentGridSize + car.tileX) || [];
        for (const other of sameTileCars) {
          if (other.id === car.id) continue;
          // Same direction (same lane) and ahead of us
          if (other.direction === car.direction && other.progress > car.progress) {
            const gap = other.progress - car.progress;
            if (gap < 0.25) {
              shouldStop = true;
              break;
            }
          }
        }
        
        // Check next tile for car in same lane we might hit
        if (!shouldStop && car.progress > 0.7) {
          // PERF: Use numeric key lookup
          const nextTileCars = carsByTile.get(nextY * currentGridSize + nextX) || [];
          for (const other of nextTileCars) {
            // Only stop for cars going same direction (same lane)
            if (other.direction === car.direction && other.progress < 0.3) {
              shouldStop = true;
              break;
            }
          }
        }
      }
      
      if (!shouldStop) {
        car.progress += car.speed * delta * speedMultiplier;
      }
      // When stopped, just don't move - no position changes
      
      let guard = 0;
      while (car.progress >= 1 && guard < 4) {
        guard++;
        const meta = DIRECTION_META[car.direction];
        const newTileX = car.tileX + meta.step.x;
        const newTileY = car.tileY + meta.step.y;
        
        // Check if next tile is a valid road
        if (!isRoadTile(currentGrid, currentGridSize, newTileX, newTileY)) {
          // Can't move forward - turn around on current tile
          const options = getDirectionOptions(currentGrid, currentGridSize, car.tileX, car.tileY);
          if (options.length > 0) {
            // Pick any valid direction (preferring not the one we were going)
            const otherOptions = options.filter(d => d !== car.direction);
            const newDir = otherOptions.length > 0 
              ? otherOptions[Math.floor(Math.random() * otherOptions.length)]
              : options[Math.floor(Math.random() * options.length)];
            car.direction = newDir;
            car.progress = 0.1;
            const baseLaneOffset = 4 + Math.random() * 2;
            const laneSign = (newDir === 'north' || newDir === 'east') ? 1 : -1;
            car.laneOffset = laneSign * baseLaneOffset;
          } else {
            // No options at all - just stop and wait (maybe road will be rebuilt)
            car.progress = 0.5;
          }
          break;
        }
        
        // Move to the new tile
        car.tileX = newTileX;
        car.tileY = newTileY;
        car.progress -= 1;
        
        // Pick next direction
        const nextDirection = pickNextDirection(car.direction, currentGrid, currentGridSize, car.tileX, car.tileY);
        if (nextDirection) {
          if (nextDirection !== car.direction) {
            const baseLaneOffset = 4 + Math.random() * 2;
            const laneSign = (nextDirection === 'north' || nextDirection === 'east') ? 1 : -1;
            car.laneOffset = laneSign * baseLaneOffset;
          }
          car.direction = nextDirection;
        } else {
          // No preferred direction - just pick any valid one
          const options = getDirectionOptions(currentGrid, currentGridSize, car.tileX, car.tileY);
          if (options.length > 0) {
            const newDir = options[Math.floor(Math.random() * options.length)];
            car.direction = newDir;
            const baseLaneOffset = 4 + Math.random() * 2;
            const laneSign = (newDir === 'north' || newDir === 'east') ? 1 : -1;
            car.laneOffset = laneSign * baseLaneOffset;
          }
          // If no options, car will try again next frame (don't kill it)
        }
      }
      
      // Keep the car alive unless it exceeded maxAge (handled at top of loop)
      updatedCars.push(car);
    }
    
    carsRef.current = updatedCars;
  }, [worldStateRef, carsRef, carSpawnTimerRef, spawnRandomCar, trafficLightTimerRef, isIntersection, isMobile, trainsRef, gridVersionRef, motorRoadCountCacheRef]);

  const updateBuses = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed, zoom: currentZoom } = worldStateRef.current;

    if (currentZoom < BUS_MIN_ZOOM) {
      busesRef.current = [];
      return;
    }

    if (!currentGrid || currentGridSize <= 0) {
      busesRef.current = [];
      return;
    }

    if (state.stats.population < BUS_MIN_POPULATION) {
      busesRef.current = [];
      return;
    }

    const speedMultiplier = currentSpeed === 0 ? 0 : currentSpeed === 1 ? 1 : currentSpeed === 2 ? 2.5 : 4;

    const currentGridVersion = gridVersionRef.current;
    let roadTileCount: number;
    if (motorRoadCountCacheRef.current.gridVersion === currentGridVersion) {
      roadTileCount = motorRoadCountCacheRef.current.count;
    } else {
      roadTileCount = 0;
      for (let y = 0; y < currentGridSize; y++) {
        for (let x = 0; x < currentGridSize; x++) {
          if (isRoadTile(currentGrid, currentGridSize, x, y)) {
            roadTileCount++;
          }
        }
      }
      motorRoadCountCacheRef.current = { count: roadTileCount, gridVersion: currentGridVersion };
    }

    const maxBuses = isMobile ? MAX_BUSES_MOBILE : MAX_BUSES;
    const roadFactor = Math.max(1, Math.floor(roadTileCount / 120));
    const populationFactor = Math.min(1, state.stats.population / 4000);
    const targetBuses = Math.min(maxBuses, Math.max(2, Math.floor(roadFactor * (1 + populationFactor * 2))));

    busSpawnTimerRef.current -= delta;
    if (busesRef.current.length < targetBuses && busSpawnTimerRef.current <= 0) {
      if (spawnBus()) {
        busSpawnTimerRef.current = BUS_SPAWN_INTERVAL_MIN + Math.random() * (BUS_SPAWN_INTERVAL_MAX - BUS_SPAWN_INTERVAL_MIN);
      } else {
        busSpawnTimerRef.current = 1.5;
      }
    }

    const trafficTime = trafficLightTimerRef.current;
    const lightState = getTrafficLightState(trafficTime);

    const updatedBuses: Bus[] = [];

    for (const bus of [...busesRef.current]) {
      bus.age += delta * speedMultiplier;
      if (bus.age > bus.maxAge) {
        continue;
      }

      // 保护：道路被改铺为慢行道/拆除导致原线路失效时，立即在附近机动车道重排线路，绝不驶入慢行道
      const upcomingStopTile = bus.pathIndex + 1 < bus.path.length ? bus.path[bus.pathIndex + 1] : null;
      const pathBroken = upcomingStopTile
        ? !isRoadTile(currentGrid, currentGridSize, upcomingStopTile.x, upcomingStopTile.y)
        : false;
      if (!isRoadTile(currentGrid, currentGridSize, bus.tileX, bus.tileY) || pathBroken) {
        const nextRoute = buildBusRouteFrom({ x: bus.tileX, y: bus.tileY });
        if (nextRoute && nextRoute.path.length > 1) {
          const nextStart = nextRoute.path[0];
          bus.tileX = nextStart.x;
          bus.tileY = nextStart.y;
          bus.path = nextRoute.path;
          bus.pathIndex = 0;
          bus.stops = nextRoute.stops;
          bus.progress = 0;
          bus.stopTimer = 0;
          const nextTile = nextRoute.path[1];
          const dir = getDirectionToTile(nextStart.x, nextStart.y, nextTile.x, nextTile.y);
          if (dir) {
            bus.direction = dir;
            const baseLaneOffset = 6 + Math.random() * 2.5;
            const laneSign = (dir === 'north' || dir === 'east') ? 1 : -1;
            bus.laneOffset = laneSign * baseLaneOffset;
          }
        } else {
          continue; // 附近已无机动车道可走，回收该公交
        }
      }

      if (bus.stopTimer > 0) {
        bus.stopTimer -= delta * speedMultiplier;
        updatedBuses.push(bus);
        continue;
      }

      let shouldStop = false;
      const meta = DIRECTION_META[bus.direction];
      const nextX = bus.tileX + meta.step.x;
      const nextY = bus.tileY + meta.step.y;
      const currentIsIntersection = isIntersection(currentGrid, currentGridSize, bus.tileX, bus.tileY);
      const nextIsIntersection = isIntersection(currentGrid, currentGridSize, nextX, nextY);

      if (!currentIsIntersection && nextIsIntersection) {
        if (!canProceedThroughIntersection(bus.direction, lightState)) {
          shouldStop = true;
        }
      }

      if (!shouldStop) {
        if (isRailroadCrossing(currentGrid, currentGridSize, bus.tileX, bus.tileY)) {
          if (shouldStopAtCrossing(trainsRef.current, bus.tileX, bus.tileY) && bus.progress < 0.3) {
            shouldStop = true;
          }
        }
        if (!shouldStop && bus.progress > 0.5 && isRailroadCrossing(currentGrid, currentGridSize, nextX, nextY)) {
          if (shouldStopAtCrossing(trainsRef.current, nextX, nextY)) {
            shouldStop = true;
          }
        }
      }

      if (!shouldStop) {
        bus.progress += bus.speed * delta * speedMultiplier;
      }

      while (bus.progress >= 1 && bus.pathIndex < bus.path.length - 1) {
        bus.pathIndex++;
        bus.progress -= 1;
        const currentTile = bus.path[bus.pathIndex];
        bus.tileX = currentTile.x;
        bus.tileY = currentTile.y;

        if (bus.pathIndex + 1 < bus.path.length) {
          const nextTile = bus.path[bus.pathIndex + 1];
          const dir = getDirectionToTile(bus.tileX, bus.tileY, nextTile.x, nextTile.y);
          if (dir) {
            if (dir !== bus.direction) {
              const baseLaneOffset = 6 + Math.random() * 2.5;
              const laneSign = (dir === 'north' || dir === 'east') ? 1 : -1;
              bus.laneOffset = laneSign * baseLaneOffset;
            }
            bus.direction = dir;
          }
        }
      }

      if (bus.pathIndex >= bus.path.length - 1 && bus.progress >= 1) {
        bus.progress = 0;
        bus.stopTimer = BUS_STOP_DURATION_MIN + Math.random() * (BUS_STOP_DURATION_MAX - BUS_STOP_DURATION_MIN);

        const currentStop = bus.stops[1] ?? { x: bus.tileX, y: bus.tileY };
        const nextRoute = buildBusRouteFrom(currentStop);
        if (!nextRoute) {
          continue;
        }

        const nextStart = nextRoute.path[0];
        bus.tileX = nextStart.x;
        bus.tileY = nextStart.y;
        bus.path = nextRoute.path;
        bus.pathIndex = 0;
        bus.stops = nextRoute.stops;

        if (nextRoute.path.length > 1) {
          const nextTile = nextRoute.path[1];
          const dir = getDirectionToTile(nextStart.x, nextStart.y, nextTile.x, nextTile.y);
          if (dir) {
            bus.direction = dir;
            const baseLaneOffset = 6 + Math.random() * 2.5;
            const laneSign = (dir === 'north' || dir === 'east') ? 1 : -1;
            bus.laneOffset = laneSign * baseLaneOffset;
          }
        }
      }

      updatedBuses.push(bus);
    }

    busesRef.current = updatedBuses;
  }, [worldStateRef, state.stats.population, isMobile, busesRef, busSpawnTimerRef, spawnBus, buildBusRouteFrom, trafficLightTimerRef, trainsRef, gridVersionRef, motorRoadCountCacheRef, isIntersection]);

  const updatePedestrians = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed, zoom: currentZoom } = worldStateRef.current;
    
    // Clear pedestrians if zoomed out too far (use mobile threshold on mobile for better perf)
    // Also use far zoom threshold for desktop when very zoomed out (for large maps)
    const pedestrianMinZoom = isMobile ? PEDESTRIAN_MIN_ZOOM_MOBILE : PEDESTRIAN_MIN_ZOOM;
    const effectiveMinZoom = Math.max(pedestrianMinZoom, VEHICLE_FAR_ZOOM_THRESHOLD);
    if (currentZoom < effectiveMinZoom) {
      pedestriansRef.current = [];
      return;
    }
    
    if (!currentGrid || currentGridSize <= 0) {
      pedestriansRef.current = [];
      return;
    }
    
    const speedMultiplier = currentSpeed === 0 ? 0 : currentSpeed === 1 ? 1 : currentSpeed === 2 ? 2.5 : 4;
    
    // Cache road tile count (expensive to calculate every frame)
    const currentGridVersion = gridVersionRef.current;
    let roadTileCount: number;
    if (cachedRoadTileCountRef.current.gridVersion === currentGridVersion) {
      roadTileCount = cachedRoadTileCountRef.current.count;
    } else {
      roadTileCount = 0;
      for (let y = 0; y < currentGridSize; y++) {
        for (let x = 0; x < currentGridSize; x++) {
          const type = currentGrid[y][x].building.type;
          if (isRoadType(type) || type === 'bridge') {
            roadTileCount++;
          }
        }
      }
      cachedRoadTileCountRef.current = { count: roadTileCount, gridVersion: currentGridVersion };
    }
    
    // Scale pedestrian count with city size (road tiles), with a reasonable cap
    // Mobile: use lower density and max count for performance
    const pedDensity = isMobile ? PEDESTRIAN_ROAD_TILE_DENSITY_MOBILE : PEDESTRIAN_ROAD_TILE_DENSITY;
    const pedMaxCount = isMobile ? PEDESTRIAN_MAX_COUNT_MOBILE : PEDESTRIAN_MAX_COUNT;
    const pedMinCount = isMobile ? 20 : 150;
    const targetPedestrians = roadTileCount * pedDensity;
    const maxPedestrians = Math.min(pedMaxCount, Math.max(pedMinCount, targetPedestrians));
    pedestrianSpawnTimerRef.current -= delta;
    
    if (pedestriansRef.current.length < maxPedestrians && pedestrianSpawnTimerRef.current <= 0) {
      // Spawn pedestrians in batches - smaller batches on mobile
      const batchSize = isMobile ? PEDESTRIAN_SPAWN_BATCH_SIZE_MOBILE : PEDESTRIAN_SPAWN_BATCH_SIZE;
      const spawnBatch = Math.min(batchSize, maxPedestrians - pedestriansRef.current.length);
      const candidates = getPedestrianCandidates(worldStateRef.current);
      if (candidates) {
        for (let i = 0; i < spawnBatch; i++) spawnPedestrian(candidates);
      }
      pedestrianSpawnTimerRef.current = isMobile ? PEDESTRIAN_SPAWN_INTERVAL_MOBILE : PEDESTRIAN_SPAWN_INTERVAL;
    }
    
    // OPTIMIZED: Reuse array instead of spreading
    const allPedestrians = pedestriansRef.current;
    const updatedPedestrians: Pedestrian[] = [];
    
    // Pre-calculate traffic light state once per frame
    const trafficTime = trafficLightTimerRef.current;
    const lightState = getTrafficLightState(trafficTime);
    
    for (let i = 0; i < allPedestrians.length; i++) {
      const ped = allPedestrians[i];
      
      // Use the new state machine for pedestrian updates
      const alive = updatePedestrianState(
        ped,
        delta,
        speedMultiplier,
        currentGrid,
        currentGridSize,
        allPedestrians
      );
      
      if (alive) {
        // OPTIMIZED: Only check traffic lights for walking pedestrians approaching intersections
        // Check when approaching the end of the current tile (before entering intersection)
        if (ped.state === 'walking' && ped.progress > 0.4 && ped.pathIndex + 1 < ped.path.length) {
          // Only 80% respect lights (skip check for some pedestrians)
          if ((ped.id % 5) !== 0) {
            const nextTile = ped.path[ped.pathIndex + 1];
            // Quick intersection check - only count real crossings (parallel partner lanes excluded)
            const roadCount = countSignalRoadConnections(currentGrid, currentGridSize, nextTile.x, nextTile.y);
            
            if (roadCount >= 3 && !canProceedThroughIntersection(ped.direction, lightState)) {
              // Stop at edge of sidewalk (0.5 = middle of tile, near sidewalk edge)
              ped.progress = Math.min(ped.progress, 0.5);
            }
          }
        }
        
        updatedPedestrians.push(ped);
      }
    }
    
    pedestriansRef.current = updatedPedestrians;
  }, [worldStateRef, gridVersionRef, cachedRoadTileCountRef, pedestriansRef, pedestrianSpawnTimerRef, spawnPedestrian, trafficLightTimerRef, isMobile]);

  const drawCars = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Skip drawing cars when zoomed out too far
    const carMinZoom = isMobile ? CAR_MIN_ZOOM_MOBILE : CAR_MIN_ZOOM;
    if (currentZoom < carMinZoom) {
      return;
    }
    
    if (!currentGrid || currentGridSize <= 0 || carsRef.current.length === 0) {
      return;
    }
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    carsRef.current.forEach(car => {
      const { screenX, screenY } = gridToScreen(car.tileX, car.tileY, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[car.direction];
      const carX = centerX + meta.vec.dx * car.progress + meta.normal.nx * car.laneOffset;
      const carY = centerY + meta.vec.dy * car.progress + meta.normal.ny * car.laneOffset;
      
      ctx.save();
      ctx.translate(carX, carY);
      ctx.rotate(meta.angle);

      const scale = 0.5; // 30% smaller than original
      
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.moveTo(-10 * scale, -5 * scale);
      ctx.lineTo(10 * scale, -5 * scale);
      ctx.lineTo(12 * scale, 0);
      ctx.lineTo(10 * scale, 5 * scale);
      ctx.lineTo(-10 * scale, 5 * scale);
      ctx.closePath();
      ctx.fill();
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.fillRect(-4 * scale, -2.8 * scale, 7 * scale, 5.6 * scale);
      
      ctx.fillStyle = '#111827';
      ctx.fillRect(-10 * scale, -4 * scale, 2.4 * scale, 8 * scale);
      
      ctx.restore();
    });
    
    ctx.restore();
  }, [worldStateRef, carsRef, isMobile]);

  const drawBuses = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;

    if (currentZoom < BUS_MIN_ZOOM) {
      return;
    }

    if (!currentGrid || currentGridSize <= 0 || busesRef.current.length === 0) {
      return;
    }

    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);

    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewLeft = -currentOffset.x / currentZoom - TILE_WIDTH;
    const viewTop = -currentOffset.y / currentZoom - TILE_HEIGHT * 2;
    const viewRight = viewWidth - currentOffset.x / currentZoom + TILE_WIDTH;
    const viewBottom = viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 2;

    busesRef.current.forEach(bus => {
      const { screenX, screenY } = gridToScreen(bus.tileX, bus.tileY, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[bus.direction];
      const busX = centerX + meta.vec.dx * bus.progress + meta.normal.nx * bus.laneOffset;
      const busY = centerY + meta.vec.dy * bus.progress + meta.normal.ny * bus.laneOffset;

      if (busX < viewLeft - 60 || busX > viewRight + 60 || busY < viewTop - 80 || busY > viewBottom + 80) {
        return;
      }

      ctx.save();
      ctx.translate(busX, busY);
      ctx.rotate(meta.angle);

      const scale = 0.6;
      const length = 20 * scale;
      const width = 7 * scale;

      ctx.fillStyle = bus.color;
      ctx.fillRect(-length, -width, length * 2, width * 2);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(-length * 0.8, -width * 0.7, length * 1.4, width * 0.9);

      ctx.fillStyle = 'rgba(191, 219, 254, 0.8)';
      for (let i = 0; i < 4; i++) {
        const wx = -length * 0.7 + i * length * 0.45;
        ctx.fillRect(wx, -width * 0.55, length * 0.25, width * 1.1);
      }

      ctx.fillStyle = '#111827';
      ctx.fillRect(-length * 0.95, -width * 0.9, length * 0.1, width * 1.8);

      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(length * 0.85, -width * 0.35, length * 0.1, width * 0.7);

      ctx.restore();
    });

    ctx.restore();
  }, [worldStateRef, busesRef]);

  const drawPedestrians = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    // Skip drawing pedestrians when zoomed out too far
    const pedestrianMinZoom = isMobile ? PEDESTRIAN_MIN_ZOOM_MOBILE : PEDESTRIAN_MIN_ZOOM;
    if (currentZoom < pedestrianMinZoom) {
      return;
    }
    
    if (!currentGrid || currentGridSize <= 0 || pedestriansRef.current.length === 0) {
      return;
    }
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewBounds = {
      viewLeft: -currentOffset.x / currentZoom - TILE_WIDTH,
      viewTop: -currentOffset.y / currentZoom - TILE_HEIGHT * 2,
      viewRight: viewWidth - currentOffset.x / currentZoom + TILE_WIDTH,
      viewBottom: viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 2,
    };
    
    // Pass zoom level for LOD (Level of Detail) rendering
    // Only draw non-recreation pedestrians here (recreation pedestrians are drawn on air canvas)
    drawPedestriansUtil(ctx, pedestriansRef.current, viewBounds, currentZoom, 'non-recreation', (x, y) =>
      x >= 0 && y >= 0 && x < currentGridSize && y < currentGridSize ? currentGrid[y][x].building.type : null
    );
    
    ctx.restore();
  }, [worldStateRef, pedestriansRef, isMobile]);

  // Draw recreation pedestrians on air canvas (above buildings, smooth animation every frame)
  const drawRecreationPedestrians = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    // Skip drawing recreation pedestrians when zoomed out too far
    const pedestrianMinZoom = isMobile ? PEDESTRIAN_MIN_ZOOM_MOBILE : PEDESTRIAN_MIN_ZOOM;
    if (currentZoom < pedestrianMinZoom) {
      return;
    }
    
    if (!currentGrid || currentGridSize <= 0 || pedestriansRef.current.length === 0) {
      return;
    }
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewBounds = {
      viewLeft: -currentOffset.x / currentZoom - TILE_WIDTH,
      viewTop: -currentOffset.y / currentZoom - TILE_HEIGHT * 2,
      viewRight: viewWidth - currentOffset.x / currentZoom + TILE_WIDTH,
      viewBottom: viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 2,
    };
    
    // Draw only recreation pedestrians (at parks, sports facilities, etc.)
    drawPedestriansUtil(ctx, pedestriansRef.current, viewBounds, currentZoom, 'recreation', (x, y) =>
      x >= 0 && y >= 0 && x < currentGridSize && y < currentGridSize ? currentGrid[y][x].building.type : null
    );
    
    ctx.restore();
  }, [worldStateRef, pedestriansRef, isMobile]);

  const drawEmergencyVehicles = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    if (!currentGrid || currentGridSize <= 0 || emergencyVehiclesRef.current.length === 0) {
      return;
    }
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewLeft = -currentOffset.x / currentZoom - TILE_WIDTH;
    const viewTop = -currentOffset.y / currentZoom - TILE_HEIGHT * 2;
    const viewRight = viewWidth - currentOffset.x / currentZoom + TILE_WIDTH;
    const viewBottom = viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 2;
    
    const isVehicleBehindBuilding = (tileX: number, tileY: number): boolean => {
      const vehicleDepth = tileX + tileY;
      
      for (let dy = 0; dy <= 1; dy++) {
        for (let dx = 0; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          
          const checkX = tileX + dx;
          const checkY = tileY + dy;
          
          if (checkX < 0 || checkY < 0 || checkX >= currentGridSize || checkY >= currentGridSize) {
            continue;
          }
          
          const tile = currentGrid[checkY]?.[checkX];
          if (!tile) continue;
          
          const buildingType = tile.building.type;
          const skipTypes: BuildingType[] = ['grass', 'empty', 'water', 'tree'];
          if (skipTypes.includes(buildingType) || isRoadType(buildingType)) {
            continue;
          }
          
          const buildingDepth = checkX + checkY;
          if (buildingDepth > vehicleDepth) {
            return true;
          }
        }
      }
      
      return false;
    };
    
    emergencyVehiclesRef.current.forEach(vehicle => {
      const { screenX, screenY } = gridToScreen(vehicle.tileX, vehicle.tileY, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[vehicle.direction];
      const vehicleX = centerX + meta.vec.dx * vehicle.progress + meta.normal.nx * vehicle.laneOffset;
      const vehicleY = centerY + meta.vec.dy * vehicle.progress + meta.normal.ny * vehicle.laneOffset;
      
      if (vehicleX < viewLeft - 40 || vehicleX > viewRight + 40 || vehicleY < viewTop - 60 || vehicleY > viewBottom + 60) {
        return;
      }
      
      ctx.save();
      ctx.translate(vehicleX, vehicleY);
      ctx.rotate(meta.angle);
      
      const scale = 0.6;
      
      const bodyColor = vehicle.type === 'fire_truck' ? '#dc2626' : '#1e40af';
      
      const length = vehicle.type === 'fire_truck' ? 14 : 11;
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.moveTo(-length * scale, -5 * scale);
      ctx.lineTo(length * scale, -5 * scale);
      ctx.lineTo((length + 2) * scale, 0);
      ctx.lineTo(length * scale, 5 * scale);
      ctx.lineTo(-length * scale, 5 * scale);
      ctx.closePath();
      ctx.fill();
      
      ctx.fillStyle = vehicle.type === 'fire_truck' ? '#fbbf24' : '#ffffff';
      ctx.fillRect(-length * scale * 0.5, -3 * scale, length * scale, 6 * scale * 0.3);
      
      ctx.fillStyle = 'rgba(200, 220, 255, 0.7)';
      ctx.fillRect(-2 * scale, -3 * scale, 5 * scale, 6 * scale);
      
      const flashOn = Math.sin(vehicle.flashTimer) > 0;
      const flashOn2 = Math.sin(vehicle.flashTimer + Math.PI) > 0;
      
      if (vehicle.type === 'fire_truck') {
        ctx.fillStyle = flashOn ? '#ff0000' : '#880000';
        ctx.fillRect(-6 * scale, -7 * scale, 3 * scale, 3 * scale);
        ctx.fillStyle = flashOn2 ? '#ff0000' : '#880000';
        ctx.fillRect(3 * scale, -7 * scale, 3 * scale, 3 * scale);
        
        if (flashOn || flashOn2) {
          ctx.shadowColor = '#ff0000';
          ctx.shadowBlur = 6;
          ctx.fillStyle = 'rgba(255, 0, 0, 0.4)';
          ctx.fillRect(-8 * scale, -8 * scale, 16 * scale, 4 * scale);
          ctx.shadowBlur = 0;
        }
      } else {
        ctx.fillStyle = flashOn ? '#ff0000' : '#880000';
        ctx.fillRect(-5 * scale, -7 * scale, 3 * scale, 3 * scale);
        ctx.fillStyle = flashOn2 ? '#0066ff' : '#003388';
        ctx.fillRect(2 * scale, -7 * scale, 3 * scale, 3 * scale);
        
        if (flashOn || flashOn2) {
          ctx.shadowColor = flashOn ? '#ff0000' : '#0066ff';
          ctx.shadowBlur = 6;
          ctx.fillStyle = flashOn ? 'rgba(255, 0, 0, 0.4)' : 'rgba(0, 100, 255, 0.4)';
          ctx.fillRect(-7 * scale, -8 * scale, 14 * scale, 4 * scale);
          ctx.shadowBlur = 0;
        }
      }
      
      ctx.fillStyle = '#111827';
      ctx.fillRect(-length * scale, -4 * scale, 2 * scale, 8 * scale);
      
      ctx.restore();

      // 消防水柱：现场处置且水罐有余水时，从车顶喷向着火建筑
      if (vehicle.type === 'fire_truck' && vehicle.state === 'responding' && (vehicle.water ?? 0) > 0) {
        const targetTile = currentGrid[vehicle.targetY]?.[vehicle.targetX];
        if (targetTile?.building.onFire) {
          const targetScreen = gridToScreen(vehicle.targetX, vehicle.targetY, 0, 0);
          const tx = targetScreen.screenX + TILE_WIDTH / 2;
          const ty = targetScreen.screenY + TILE_HEIGHT / 2 - 10;
          const sx = vehicleX;
          const sy = vehicleY - 3;
          const ctrlX = (sx + tx) / 2;
          const ctrlY = Math.min(sy, ty) - 20;
          const sprayT = vehicle.flashTimer * 0.5;

          ctx.save();
          // 弧线水带
          ctx.strokeStyle = 'rgba(191, 219, 254, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 2]);
          ctx.lineDashOffset = -sprayT * 8;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(ctrlX, ctrlY, tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);

          // 沿水柱飞行的水珠
          ctx.fillStyle = 'rgba(224, 242, 254, 0.95)';
          for (let i = 0; i < 3; i++) {
            const t = (sprayT * 0.9 + i / 3) % 1;
            const inv = 1 - t;
            const px = inv * inv * sx + 2 * inv * t * ctrlX + t * t * tx;
            const py = inv * inv * sy + 2 * inv * t * ctrlY + t * t * ty;
            ctx.beginPath();
            ctx.arc(px, py, 1.1, 0, Math.PI * 2);
            ctx.fill();
          }

          // 落点水花与水雾
          const splash = 2 + Math.sin(sprayT * 4) * 0.8;
          ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
          ctx.beginPath();
          ctx.arc(tx, ty, splash, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(147, 197, 253, 0.55)';
          ctx.beginPath();
          ctx.arc(tx - 4, ty + 2, splash * 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(tx + 4, ty - 1, splash * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    });
    
    ctx.restore();
  }, [worldStateRef, emergencyVehiclesRef]);

  const incidentAnimTimeRef = useRef(0);

  const drawIncidentIndicators = useCallback((ctx: CanvasRenderingContext2D, delta: number) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    if (!currentGrid || currentGridSize <= 0) return;
    
    incidentAnimTimeRef.current += delta;
    const animTime = incidentAnimTimeRef.current;
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewLeft = -currentOffset.x / currentZoom - TILE_WIDTH * 2;
    const viewTop = -currentOffset.y / currentZoom - TILE_HEIGHT * 4;
    const viewRight = viewWidth - currentOffset.x / currentZoom + TILE_WIDTH * 2;
    const viewBottom = viewHeight - currentOffset.y / currentZoom + TILE_HEIGHT * 4;
    
    // PERF: Use for...of instead of forEach for Map iteration
    for (const crime of activeCrimeIncidentsRef.current.values()) {
      const { screenX, screenY } = gridToScreen(crime.x, crime.y, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      
      if (centerX < viewLeft || centerX > viewRight || centerY < viewTop || centerY > viewBottom) {
        continue;
      }
      
      const pulse = Math.sin(animTime * 4) * 0.3 + 0.7;
      const outerPulse = Math.sin(animTime * 3) * 0.5 + 0.5;
      
      ctx.beginPath();
      ctx.arc(centerX, centerY - 8, 18 + outerPulse * 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(59, 130, 246, ${0.25 * (1 - outerPulse)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      
      const gradient = ctx.createRadialGradient(centerX, centerY - 8, 0, centerX, centerY - 8, 14 * pulse);
      gradient.addColorStop(0, `rgba(59, 130, 246, ${0.5 * pulse})`);
      gradient.addColorStop(0.5, `rgba(59, 130, 246, ${0.2 * pulse})`);
      gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.beginPath();
      ctx.arc(centerX, centerY - 8, 14 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
      
      ctx.save();
      ctx.translate(centerX, centerY - 12);
      
      ctx.fillStyle = `rgba(30, 64, 175, ${0.9 * pulse})`;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, -4);
      ctx.lineTo(6, 2);
      ctx.quadraticCurveTo(0, 8, 0, 8);
      ctx.quadraticCurveTo(0, 8, -6, 2);
      ctx.lineTo(-6, -4);
      ctx.closePath();
      ctx.fill();
      
      ctx.strokeStyle = `rgba(147, 197, 253, ${pulse})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -4, 2, 5);
      ctx.beginPath();
      ctx.arc(0, 4, 1.5, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
    }
    
    for (let y = 0; y < currentGridSize; y++) {
      for (let x = 0; x < currentGridSize; x++) {
        const tile = currentGrid[y][x];
        if (!tile.building.onFire) continue;
        
        const { screenX, screenY } = gridToScreen(x, y, 0, 0);
        const centerX = screenX + TILE_WIDTH / 2;
        const centerY = screenY + TILE_HEIGHT / 2;
        
        if (centerX < viewLeft || centerX > viewRight || centerY < viewTop || centerY > viewBottom) {
          continue;
        }
        
        const pulse = Math.sin(animTime * 6) * 0.3 + 0.7;
        const outerPulse = Math.sin(animTime * 4) * 0.5 + 0.5;
        
        ctx.beginPath();
        ctx.arc(centerX, centerY - 12, 22 + outerPulse * 8, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.3 * (1 - outerPulse)})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.save();
        ctx.translate(centerX, centerY - 15);
        
        ctx.fillStyle = `rgba(220, 38, 38, ${0.9 * pulse})`;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(8, 5);
        ctx.lineTo(-8, 5);
        ctx.closePath();
        ctx.fill();
        
        ctx.strokeStyle = `rgba(252, 165, 165, ${pulse})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.quadraticCurveTo(2.5, 0, 2, 2.5);
        ctx.quadraticCurveTo(0.5, 1.5, 0, 2.5);
        ctx.quadraticCurveTo(-0.5, 1.5, -2, 2.5);
        ctx.quadraticCurveTo(-2.5, 0, 0, -3);
        ctx.fill();
        
        ctx.restore();
      }
    }
    
    ctx.restore();
  }, [worldStateRef, activeCrimeIncidentsRef]);

  return {
    spawnRandomCar,
    spawnPedestrian,
    spawnCrimeIncidents,
    updateCrimeIncidents,
    dispatchEmergencyVehicle,
    updateEmergencyDispatch,
    updateEmergencyVehicles,
    updateCars,
    updateBuses,
    updatePedestrians,
    drawCars,
    drawBuses,
    drawPedestrians,
    drawRecreationPedestrians,
    drawEmergencyVehicles,
    drawIncidentIndicators,
  };
}
