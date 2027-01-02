import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getBuildingSize } from '@/lib/simulation';
import type { BuildingType, Tile } from '@/types/game';
import { createCityLifeRuntime, stepCityLife, type CityLifeDeps } from '@/components/game/cityLife/engine';
import { useVehicleSystems, type VehicleSystemRefs } from '@/components/game/vehicleSystems';
import { useNonMotorizedSystem } from '@/components/game/nonMotorizedSystem';
import { actorsOf, lockOn, resolveActor } from '@/components/game/follow/targets';

const ref = <T>(current: T) => ({ current });
const size = 23;


/** 与游戏循环相同，用真实车辆、骑行和行人系统交接，只关闭背景车流。 */
export function vehicleVisitFixture(mode: 'car' | 'bike' | 'villa', dt = .1, destination: BuildingType = 'shop_small') {
  const grid = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x): Tile => ({
    x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    building: {
      type: y === 5 ? 'road' : 'grass', level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
    },
  })));
  // 第 0 天 (4,4) 的住户无车，(2,4) 有车。
  const villa = mode === 'villa';
  Object.assign(grid[villa ? 3 : 4][mode === 'bike' ? 4 : 2].building,
    { type: villa ? 'pool_villa' : 'house_small', population: 3 });
  const { width, height } = getBuildingSize(destination);
  const x = Math.min(20, size - width - 1);
  // Wider campuses must fit on the far side of the same access road.
  const y = height > 5 ? 6 : 5 - height;
  for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) {
    grid[j][i].building.type = 'empty';
  }
  Object.assign(grid[y][x].building, { type: destination, jobs: 10 });
  const deps: CityLifeDeps = {
    worldStateRef: ref({ grid, gridSize: size, speed: 1,
      roadStates: null, parking: null }),
    gridVersionRef: ref(1), pedestriansRef: ref([]), pedestrianIdRef: ref(1), carsRef: ref([]), carIdRef: ref(1),
    nonMotorizedVehiclesRef: ref([]), nonMotorizedIdRef: ref(1), busesRef: ref([]), trainsRef: ref([]), isMobile: false,
  };
  const refs: VehicleSystemRefs = {
    ...deps, carSpawnTimerRef: ref(1e6), busIdRef: ref(1), busSpawnTimerRef: ref(1e6),
    emergencyVehiclesRef: ref([]), emergencyVehicleIdRef: ref(0), emergencyDispatchTimerRef: ref(0),
    activeCrimeIncidentsRef: ref(new Map()), crimeSpawnTimerRef: ref(0),
    activeAccidentsRef: ref(new Map()), accidentSpawnTimerRef: ref(0), truckSpawnTimerRef: ref(1e6),
    pedestrianSpawnTimerRef: ref(0), 
    trafficLightTimerRef: ref(0),
  };
  const state = { ...deps, cachedRoadTileCountRef: ref({ count: 0, gridVersion: -1 }),
    cachedIntersectionMapRef: ref({ map: new Map(), gridVersion: -1 }),
    state: { services: { police: [] }, stats: { population: 3 } } };
  type Systems = { cars: ReturnType<typeof useVehicleSystems>; bikes: ReturnType<typeof useNonMotorizedSystem> };
  function Harness({ capture }: { capture: (systems: Systems) => void }) {
    const cars = useVehicleSystems(refs, state);
    const bikes = useNonMotorizedSystem({ vehiclesRef: deps.nonMotorizedVehiclesRef, idRef: deps.nonMotorizedIdRef,
      spawnTimerRef: ref(0), trafficLightTimerRef: refs.trafficLightTimerRef, trainsRef: refs.trainsRef }, state);
    capture({ cars, bikes });
    return null;
  }
  let systems!: Systems;
  renderToStaticMarkup(createElement(Harness, { capture: (v: Systems) => { systems = v; } }));
  const { cars, bikes } = systems;
  const runtime = createCityLifeRuntime();
  const fleet = { car: deps.carsRef, bike: deps.nonMotorizedVehiclesRef, ped: deps.pedestriansRef,
    bus: deps.busesRef, train: deps.trainsRef };
  stepCityLife(deps, runtime, dt);
  const first = actorsOf(fleet)[0];
  assert.ok(first.kind === 'car' || first.kind === 'bike');
  assert.equal(first.kind, mode === 'bike' ? 'bike' : 'car');
  const lock = lockOn(first);
  const tick = () => {
    runtime.tripAccumulator = 0;
    cars.updateCars(dt);
    stepCityLife(deps, runtime, dt);
    cars.updatePedestrians(dt);
    bikes.updateNonMotorizedVehicles(dt);
    const actors = actorsOf(fleet);
    assert.ok(actors.length <= 1, '同一人不能同时在车上与路边');
    const actor = resolveActor(actors, lock);
    assert.equal(actor, actors[0] ?? null, '跟随不能丢失原行程编号');
    return actor;
  };
  return { deps, runtime, grid, tick, first };
}
