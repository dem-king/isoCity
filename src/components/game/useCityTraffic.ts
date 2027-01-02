'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useGame } from '@/context/GameContext';
import type { Tile } from '@/types/game';
import { bindEntranceRoads } from './entrances';
import { useTrafficLoop } from './useTrafficLoop';
import { useFollow } from './follow/useFollow';
import { clockForRendering } from './utils';
import { speedMultiplierFor } from './speedMultiplier';
import type { Car, Bus, Train, Airplane, Helicopter, Seaplane, EmergencyVehicle, Boat, Barge, Pedestrian, WorldRenderState } from './types';
import { stepTrainSystem, createTrainSystemCache, trainDemandFactor, type TrainSystemCache } from './trainSystem';
import { useVehicleSystems, VehicleSystemRefs, VehicleSystemState } from '@/components/game/vehicleSystems';
import { useNonMotorizedSystem, NonMotorizedSystemRefs, NonMotorizedSystemState, NonMotorizedVehicle } from '@/components/game/nonMotorizedSystem';
import { callNear, restoreCare, syncCare } from './cityLife/medicalDispatch';
import { useCityLife } from '@/components/game/cityLife/useCityLife';
import { resetParkingVisuals } from '@/components/game/parkingVisual';
import { useAircraftSystems, AircraftSystemRefs, AircraftSystemState } from '@/components/game/aircraftSystems';
import { useBargeSystem, BargeSystemRefs, BargeSystemState } from '@/components/game/bargeSystem';
import { useBoatSystem, BoatSystemRefs, BoatSystemState } from '@/components/game/boatSystem';
import { useSeaplaneSystem, SeaplaneSystemRefs, SeaplaneSystemState } from '@/components/game/seaplaneSystem';
import { clearAllFireSuppression } from '@/games/isocity/realism/fireCombat';
import { clearCrimeOutcomes, type CrimeIncident } from '@/games/isocity/realism/crimeWatch';
import { clearAccidentOutcomes, type AccidentIncident } from '@/games/isocity/realism/accidents';

// The simulation owns the fleet. Camera changes and WebGL retries only replace the scene.
export function useCityTraffic(isMobile: boolean, sceneHour: number, canFollow: boolean, onSelect: () => void,
  onBargeDelivery?: (cargoValue: number, cargoType: number) => void) {
  const { state, checkout, commitCare, latestStateRef } = useGame();
  const { grid: worldGrid, gridSize, speed, gameVersion } = state;
  const carsRef = useRef<Car[]>([]);
  const carIdRef = useRef(0);
  const carSpawnTimerRef = useRef(0);
  const busesRef = useRef<Bus[]>([]);
  const busIdRef = useRef(0);
  const busSpawnTimerRef = useRef(0);
  const emergencyVehiclesRef = useRef<EmergencyVehicle[]>([]);
  const emergencyVehicleIdRef = useRef(0);
  const emergencyDispatchTimerRef = useRef(0);
  const activeCrimeIncidentsRef = useRef<Map<string, CrimeIncident>>(new Map()); // Persistent crime incidents (含派警状态)
  const crimeSpawnTimerRef = useRef(0); // Timer for spawning new crime incidents
  const activeAccidentsRef = useRef<Map<string, AccidentIncident>>(new Map()); // 交通事故现场（含派车状态）
  const accidentSpawnTimerRef = useRef(0); // Timer for spawning new accidents
  const truckSpawnTimerRef = useRef(0); // 配送货车生成计时器

  // Pedestrian system refs
  const pedestriansRef = useRef<Pedestrian[]>([]);
  const pedestrianIdRef = useRef(0);
  const pedestrianSpawnTimerRef = useRef(0);

  // Airplane system refs
  const airplanesRef = useRef<Airplane[]>([]);
  const airplaneIdRef = useRef(0);
  const airplaneSpawnTimerRef = useRef(0);

  // Helicopter system refs
  const helicoptersRef = useRef<Helicopter[]>([]);
  const helicopterIdRef = useRef(0);
  const helicopterSpawnTimerRef = useRef(0);

  // Seaplane system refs
  const seaplanesRef = useRef<Seaplane[]>([]);
  const seaplaneIdRef = useRef(0);
  const seaplaneSpawnTimerRef = useRef(0);

  // Boat system refs
  const boatsRef = useRef<Boat[]>([]);
  const boatIdRef = useRef(0);
  const boatSpawnTimerRef = useRef(0);

  // Barge system refs (ocean cargo ships)
  const bargesRef = useRef<Barge[]>([]);
  const bargeIdRef = useRef(0);
  const bargeSpawnTimerRef = useRef(0);

  // Train system refs
  const trainsRef = useRef<Train[]>([]);
  const trainIdRef = useRef(0);
  /** 轨道线路规划缓存 + 补车计时（stepTrainSystem 维护） */
  const trainSystemCacheRef = useRef<TrainSystemCache>(createTrainSystemCache());

  // Non-motorized vehicle system refs (bicycles & e-bikes)
  const nonMotorizedVehiclesRef = useRef<NonMotorizedVehicle[]>([]);
  const nonMotorizedIdRef = useRef(0);
  const nonMotorizedSpawnTimerRef = useRef(0);

  // Traffic light system timer (cumulative time for cycling through states)
  const trafficLightTimerRef = useRef(0);

  // Performance: Cache expensive grid calculations
  const cachedRoadTileCountRef = useRef<{ count: number; gridVersion: number }>({ count: 0, gridVersion: -1 });
  const cachedPopulationRef = useRef<{ count: number; gridVersion: number }>({ count: 0, gridVersion: -1 });
  // PERF: Cache intersection status per-tile to avoid repeated getDirectionOptions() calls
  const cachedIntersectionMapRef = useRef<VehicleSystemState['cachedIntersectionMapRef']['current']>({ map: new Map(), gridVersion: -1 });
  const gridVersionRef = useRef(0);

  const worldStateRef = useRef<WorldRenderState>({ checkout, grid: worldGrid, gridSize, speed, roadNet: state.roadNet });
  // 城市生活调度器：居民从家门口出发、按方式（步行/骑行/自驾/公交/轨道/飞机）去上班/购物/上学/休闲/去机场
  const { updateCityLife, resetCityLife, runtimeRef } = useCityLife(
    {
      worldStateRef,
      gridVersionRef,
      pedestriansRef,
      pedestrianIdRef,
      carsRef,
      carIdRef,
      nonMotorizedVehiclesRef,
      nonMotorizedIdRef,
      busesRef,
      trainsRef,
    },
    { isMobile }
  );

  const requestAmbulance = useCallback((near: { x: number; y: number }) => {
    const current = latestStateRef.current;
    if (!current.speed) return '请先恢复游戏';
    const healthcare = callNear(current, runtimeRef.current, near);
    if (typeof healthcare === 'string') return healthcare;
    const fleet = emergencyVehiclesRef.current;
    const next = syncCare({ ...current, healthcare }, runtimeRef.current, fleet,
      emergencyVehicleIdRef, activeAccidentsRef.current, true)!;
    commitCare(next);
    const assigned = next.cases.find(c => c.vehicle && !current.healthcare?.cases.some(p => p.id === c.id && p.vehicle));
    return fleet.find(v => assigned && v.rescue?.patient?.id === assigned.id) ??
      next.cases.find(c => c.discharged == null && !c.vehicle)?.reason ?? '呼叫已登记，等待派车';
  }, [latestStateRef, runtimeRef, commitCare]);

  const fleet = useMemo(() => ({
    ambulance: emergencyVehiclesRef,
    car: carsRef, ped: pedestriansRef, bus: busesRef, bike: nonMotorizedVehiclesRef, train: trainsRef,
  }), []);
  const fleet3d = useMemo(() => ({ airplanesRef, helicoptersRef, seaplanesRef, boatsRef, bargesRef }), []);

  const follow = useFollow({
    fleet, requestAmbulance, runtime: runtimeRef, world: worldStateRef,
    enabled: canFollow, cityId: state.id, version: gameVersion, onSelect,
  });

  // Use extracted vehicle systems
  const vehicleSystemRefs: VehicleSystemRefs = {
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
    activeAccidentsRef,
    accidentSpawnTimerRef,
    truckSpawnTimerRef,
    pedestriansRef,
    pedestrianIdRef,
    pedestrianSpawnTimerRef,
    trafficLightTimerRef,
    trainsRef,
  };

  const vehicleSystemState: VehicleSystemState = {
    worldStateRef,
    gridVersionRef,
    cachedRoadTileCountRef,
    cachedIntersectionMapRef,
    state: {
      services: state.services,
      stats: state.stats,
    },
    isMobile,
  };

  const {
    spawnCrimeIncidents,
    updateCrimeIncidents,
    spawnAccidentIncidents,
    updateAccidentIncidents,
    updateEmergencyVehicles,
    updateCars,
    updateBuses,
    updatePedestrians,
  } = useVehicleSystems(vehicleSystemRefs, vehicleSystemState);
  // Non-motorized system (bicycles & e-bikes on bike lanes, slow streets and road shoulders)
  const nonMotorizedSystemRefs: NonMotorizedSystemRefs = {
    vehiclesRef: nonMotorizedVehiclesRef,
    idRef: nonMotorizedIdRef,
    spawnTimerRef: nonMotorizedSpawnTimerRef,
    trafficLightTimerRef,
    trainsRef,
  };
  const nonMotorizedSystemState: NonMotorizedSystemState = {
    worldStateRef,
    gridVersionRef,

  };
  const { updateNonMotorizedVehicles } = useNonMotorizedSystem(nonMotorizedSystemRefs, nonMotorizedSystemState);
  // Use extracted aircraft systems
  const aircraftSystemRefs: AircraftSystemRefs = {
    airplanesRef, pedestriansRef,
    airplaneIdRef,
    airplaneSpawnTimerRef,
    helicoptersRef,
    helicopterIdRef,
    helicopterSpawnTimerRef,
  };

  const aircraftSystemState: AircraftSystemState = {
    worldStateRef,
    gridVersionRef,
    cachedPopulationRef,
  };

  const {
    updateAirplanes,
    updateHelicopters,
  } = useAircraftSystems(aircraftSystemRefs, aircraftSystemState);

  // Use extracted seaplane system
  const seaplaneSystemRefs: SeaplaneSystemRefs = {
    seaplanesRef,
    seaplaneIdRef,
    seaplaneSpawnTimerRef,
  };

  const seaplaneSystemState: SeaplaneSystemState = {
    isMobile,
    worldStateRef,
    gridVersionRef,
    cachedPopulationRef,
  };

  const {
    updateSeaplanes,
  } = useSeaplaneSystem(seaplaneSystemRefs, seaplaneSystemState);

  // Use extracted barge system
  const bargeSystemRefs: BargeSystemRefs = {
    bargesRef,
    bargeIdRef,
    bargeSpawnTimerRef,
  };

  const bargeSystemState: BargeSystemState = {
    worldStateRef,
    isMobile,
    onBargeDelivery,
  };

  const {
    updateBarges,
  } = useBargeSystem(bargeSystemRefs, bargeSystemState);

  // Use extracted boat system
  const boatSystemRefs: BoatSystemRefs = {
    pedestriansRef,
    boatsRef,
    boatIdRef,
    boatSpawnTimerRef,
  };

  const boatSystemState: BoatSystemState = {
    worldStateRef,
    isMobile,
  };

  const {
    updateBoats,
  } = useBoatSystem(boatSystemRefs, boatSystemState);

  // Invalidate route caches once per snapshot, even when React and the frame loop see the same tick.
  const syncGrid = useCallback((grid: Tile[][], size: number, roads: WorldRenderState['roadNet']) => {
    const world = worldStateRef.current;
    if (gridVersionRef.current && world.grid === grid && world.gridSize === size && world.roadNet === roads) return;
    bindEntranceRoads(grid, roads, world.grid);
    world.grid = grid;
    world.gridSize = size;
    world.roadNet = roads;
    gridVersionRef.current++;
  }, []);
  useEffect(() => {
    syncGrid(worldGrid, gridSize, state.roadNet);
  }, [worldGrid, gridSize, state.roadNet, syncGrid]);
  useEffect(() => { worldStateRef.current.checkout = checkout; }, [checkout]);

  useEffect(() => {
    let animFrameId: number;
    let lastClock: typeof latestStateRef.current.clock | undefined;
    let lastWeatherEnabled: boolean | undefined;

    const syncFromRef = () => {
      animFrameId = requestAnimationFrame(syncFromRef);

      // Only update if latestStateRef has newer data
      const latest = latestStateRef.current;
      if (latest) syncGrid(latest.grid, latest.gridSize, latest.roadNet);
      // 停车状态每 tick 更新一次，交给停车场可视化同步占用率
      if (latest && latest.parking !== worldStateRef.current.parking) {
        worldStateRef.current.parking = latest.parking ?? null;
      }
      // 时钟与路况每 tick 更新：画面层按时段调制车流/人流，车辆速度响应拥堵
      const weatherEnabled = latest?.realism?.features?.weather !== false;
      if (latest && (latest.clock !== lastClock || weatherEnabled !== lastWeatherEnabled)) {
        lastClock = latest.clock;
        lastWeatherEnabled = weatherEnabled;
        worldStateRef.current.clock = lastClock ? clockForRendering(lastClock, weatherEnabled) : null;
      }
      if (latest && latest.roadStates !== worldStateRef.current.roadStates) {
        worldStateRef.current.roadStates = latest.roadStates ?? null;
      }
    };

    animFrameId = requestAnimationFrame(syncFromRef);
    return () => cancelAnimationFrame(animFrameId);
  }, [latestStateRef, syncGrid]);

  useEffect(() => {
    worldStateRef.current.speed = speed;
  }, [speed]);

  // Clear all vehicles/entities when game version changes (new game, load state, etc.)
  useEffect(() => {
    // Clear parking visuals (parked cars live in a module-level runtime store)
    resetParkingVisuals();
    resetCityLife(); // 清空城市生活调度器的待返程队列与设施索引
    // Clear all vehicle refs
    carsRef.current = [];
    carIdRef.current = 0;
    carSpawnTimerRef.current = 0;
    emergencyVehiclesRef.current = [];
    emergencyVehicleIdRef.current = 0;
    emergencyDispatchTimerRef.current = 0;
    clearAllFireSuppression();
    clearCrimeOutcomes();
    clearAccidentOutcomes();
    activeCrimeIncidentsRef.current.clear();
    crimeSpawnTimerRef.current = 0;
    activeAccidentsRef.current.clear();
    restoreCare(latestStateRef.current.healthcare, emergencyVehiclesRef.current, emergencyVehicleIdRef, activeAccidentsRef.current);
    accidentSpawnTimerRef.current = 0;

    // Clear pedestrians
    pedestriansRef.current = [];
    pedestrianIdRef.current = 0;
    pedestrianSpawnTimerRef.current = 0;

    // Clear non-motorized vehicles
    nonMotorizedVehiclesRef.current = [];
    nonMotorizedIdRef.current = 0;
    nonMotorizedSpawnTimerRef.current = 0;

    // Clear aircraft
    airplanesRef.current = [];
    airplaneIdRef.current = 0;
    airplaneSpawnTimerRef.current = 0;
    helicoptersRef.current = [];
    helicopterIdRef.current = 0;
    helicopterSpawnTimerRef.current = 0;
    seaplanesRef.current = [];
    seaplaneIdRef.current = 0;
    seaplaneSpawnTimerRef.current = 0;

    // Clear boats
    boatsRef.current = [];
    boatIdRef.current = 0;
    boatSpawnTimerRef.current = 0;

    // Clear barges
    bargesRef.current = [];
    bargeIdRef.current = 0;
    bargeSpawnTimerRef.current = 0;

    // Clear trains
    trainsRef.current = [];
    trainIdRef.current = 0;
    trainSystemCacheRef.current = createTrainSystemCache();

    // Reset traffic light timer
    trafficLightTimerRef.current = 0;
  }, [state.id, gameVersion, resetCityLife, latestStateRef]);
  // Update trains - 按轨道线路循环运行：线路校验 → 推进在途列车 → 按线路配车补车
  const updateTrains = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed } = worldStateRef.current;

    if (!currentGrid || currentGridSize <= 0 || currentSpeed === 0) {
      return;
    }

    const speedMultiplier = speedMultiplierFor(currentSpeed);
    // 早/晚高峰加密班次、深夜减班（配车数随时段需求系数变化）
    const demandFactor = trainDemandFactor(sceneHour);
    trainsRef.current = stepTrainSystem(
      trainsRef.current,
      currentGrid,
      currentGridSize,
      delta,
      speedMultiplier,
      trainIdRef,
      trainSystemCacheRef.current,
      { isMobile, version: gridVersionRef.current, demandFactor }
    );
  }, [isMobile, sceneHour]);

  useTrafficLoop({
    mobile: isMobile, following: !!follow.lock, paused: speed === 0,
    updateIncidents(delta) {
      spawnCrimeIncidents(delta);
      updateCrimeIncidents(delta);
      spawnAccidentIncidents(delta);
      updateAccidentIncidents(delta);
      updateEmergencyVehicles(delta);
      const current = latestStateRef.current;
      const healthcare = syncCare(current, runtimeRef.current, emergencyVehiclesRef.current,
        emergencyVehicleIdRef, activeAccidentsRef.current);
      if (healthcare && healthcare !== current.healthcare) commitCare(healthcare);
    },
    updateCars, updateBuses, updateCityLife, updatePedestrians, updateNonMotorizedVehicles,
    updateAirplanes, updateHelicopters, updateSeaplanes, updateBoats, updateBarges, updateTrains,
    updateSignals(delta) {
      trafficLightTimerRef.current += delta * speedMultiplierFor(worldStateRef.current.speed);
    },
  });

  return { follow, fleet: fleet3d, runtimeRef, trafficTime: trafficLightTimerRef,
    incidents: { incidentsRef: activeCrimeIncidentsRef, vehiclesRef: emergencyVehiclesRef, accidentsRef: activeAccidentsRef } };
}
