import assert from 'node:assert/strict';
import './test-ambulance';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useVehicleSystems, type VehicleSystemRefs, type VehicleSystemState } from '@/components/game/vehicleSystems';
import { collectBoundaryRoads, findCarExitPath } from '@/components/game/vehicleSystems';
import { createPedestrian } from '@/components/game/pedestrianSystem';
import { TRAFFIC_LIGHT_TIMING } from '@/components/game/trafficSystem';
import { computeClock } from '@/games/isocity/realism/clock';
import { clockForRendering } from '@/components/game/utils';
import { resolveCrimeStatus } from '@/components/game/IncidentTooltip';
import type { CrimeIncident } from '@/games/isocity/realism/crimeWatch';
import { drainAccidentOutcomes, type AccidentIncident } from '@/games/isocity/realism/accidents';
import type { GameState, Tile } from '@/types/game';
import { commitFreeRoad, makeGrassBuilding } from '@/games/isocity/roadNet';
import type { Car } from '@/components/game/types';
import type { ParkingState } from '@/games/isocity/types/realism';
import {
  advanceParkingCar,
  forEachParkedPublicCar,
  forEachParkedVillaCar,
  resetParkingVisuals,
  syncParkingReturns,
  syncParkingVisuals,
  updateParkingDynamics,
} from '@/components/game/parkingVisual';
import { trafficPose } from '@/components/game/roam/actors3d';
import { roadPose } from '@/components/game/roam/trafficPose';
import { parkedCar } from '@/components/game/roam/assetPacks/transport/driving';
import { villaDriveway } from '@/components/game/roam/buildings';
import { villaCarAppearance, villaCurb } from '@/components/game/villaParking';

// 直接运行画布使用的调度、行驶和事故结算回调，避免只测寻路函数而漏掉现场判定。
const size = 10;
const grid = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x): Tile => ({
  x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
  building: {
    type: 'grass', level: 1, population: 0, jobs: 0, powered: true, watered: true,
    onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
  },
})));
const ref = <T>(current: T) => ({ current });
const refs: VehicleSystemRefs = {
  carsRef: ref([]), carIdRef: ref(0), carSpawnTimerRef: ref(0),
  busesRef: ref([]), busIdRef: ref(0), busSpawnTimerRef: ref(0),
  emergencyVehiclesRef: ref([]), emergencyVehicleIdRef: ref(0), emergencyDispatchTimerRef: ref(0),
  activeCrimeIncidentsRef: ref(new Map()), crimeSpawnTimerRef: ref(0),
  activeAccidentsRef: ref(new Map()), accidentSpawnTimerRef: ref(0), truckSpawnTimerRef: ref(0),
  pedestriansRef: ref([]), pedestrianIdRef: ref(0), pedestrianSpawnTimerRef: ref(0),
  trafficLightTimerRef: ref(0), trainsRef: ref([]),
};
const state: VehicleSystemState = {
  worldStateRef: ref({
    grid, gridSize: size, speed: 1,
    clock: computeClock(2026, 1, 7, 12),
  }),
  gridVersionRef: ref(0), cachedRoadTileCountRef: ref({ count: 0, gridVersion: -1 }),
  cachedIntersectionMapRef: ref({ map: new Map(), gridVersion: -1 }),
  state: { services: { police: [] }, stats: { population: 10 } }, isMobile: false,
};
type VehicleCallbacks = ReturnType<typeof useVehicleSystems>;
function VehicleTest({ capture }: { capture: (callbacks: VehicleCallbacks) => void }) {
  capture(useVehicleSystems(refs, state));
  return null;
}
let vehicles!: VehicleCallbacks;
renderToStaticMarkup(createElement(VehicleTest, { capture: callbacks => { vehicles = callbacks; } }));

const storm = { ...computeClock(2026, 1, 7, 12), weather: 'storm' as const, weatherIntensity: 0.9 };
const clear = clockForRendering(storm, false);
assert.deepEqual([clear.hour, clear.weather, clear.weatherIntensity], [3, 'clear', 0], '禁用天气保留真实时间并清除降水');
assert.equal(clockForRendering(storm, true).weather, 'storm', '切换天气不得污染原时钟');
state.worldStateRef.current.clock = clear;
grid[4][4].building.type = 'road';
grid[3][5].building.type = 'house_small';
grid[3][5].building.population = 10;
const random = Math.random;
try {
  // 默认拥堵比 0.5 时，凌晨事故概率 0.0162，中午 0.036。
  Math.random = () => 0.025;
  vehicles.spawnAccidentIncidents(1);
  assert.equal(refs.activeAccidentsRef.current.size, 0, '事故采用凌晨模拟时间');
  Math.random = () => 0.45;
  vehicles.spawnCrimeIncidents(1);
  assert.equal(refs.activeCrimeIncidentsRef.current.size, 1, '治安采用凌晨模拟时间');
} finally {
  Math.random = random;
}
const crime: CrimeIncident = refs.activeCrimeIncidentsRef.current.get('5,3')!;
vehicles.dispatchEmergencyVehicle('police_car', 0, 0, 5, 3, Array.from({ length: 6 }, (_, x) => ({ x, y: 4 })));
const police = refs.emergencyVehiclesRef.current.pop()!;
assert.match(resolveCrimeStatus(crime, police, true, 0).text, /暂停/, '暂停时不显示虚假到场时间');
assert.match(resolveCrimeStatus(crime, police, true, 1).text, /6 秒后到场/);
assert.match(resolveCrimeStatus(crime, police, true, 2).text, /3 秒后到场/);
refs.activeCrimeIncidentsRef.current.clear();
console.log('✓ 真实模拟时钟、天气开关与暂停警车提示');

grid[2][3].building.type = 'hospital';
for (const [x, y] of [[4, 2], [3, 3], [4, 3]]) grid[y][x].building.type = 'empty';
grid[4][4].building.type = 'road';
grid[5][5].building.type = 'road';
const accident: AccidentIncident = {
  x: 5, y: 5, severity: 'minor', timeRemaining: 40, totalTime: 40, vehicleId: null, dispatchSeconds: 0,
};
refs.activeAccidentsRef.current.set('5,5', accident);
grid[4][4].building.type = 'grass';
vehicles.updateEmergencyDispatch();
assert.equal(accident.vehicleId, null, '医院未接入道路不能在别处凭空出车');
grid[4][4].building.type = 'road';
vehicles.updateEmergencyDispatch();
assert.equal(accident.vehicleId, null, '医院门口与事故路仅对角相邻时不能派车');
grid[4][4].building.type = 'grass';
grid[5][5].building.type = 'grass';
grid[2][2].building.type = 'road';
grid[2][1].building.type = 'road';
grid[2][0].building.type = 'road';
refs.activeAccidentsRef.current.clear();
const farAccident: AccidentIncident = { ...accident, x: 0, y: 2 };
refs.activeAccidentsRef.current.set('0,2', farAccident);
vehicles.updateEmergencyDispatch();
assert.notEqual(farAccident.vehicleId, null);
grid[2][0].building.type = 'grass';
vehicles.updateEmergencyVehicles(0.1);
assert.equal(farAccident.vehicleId, null, '途中拆除目标道路应立即释放任务');
refs.activeAccidentsRef.current.clear();
refs.activeAccidentsRef.current.set('5,5', accident);
grid[4][4].building.type = 'road';
grid[5][5].building.type = 'road';
grid[2][1].building.type = 'grass';
grid[5][4].building.type = 'road';
// 另一处医院入口 (2, 2) 未连通，仍须选中可达事故格的入口。
vehicles.updateEmergencyDispatch();
assert.deepEqual(refs.emergencyVehiclesRef.current[0]?.path, [{ x: 4, y: 4 }, { x: 4, y: 5 }, { x: 5, y: 5 }]);
grid[5][4].building.type = 'grass';
vehicles.updateEmergencyVehicles(2);
assert.equal(accident.vehicleId, null, '中途拆路应释放任务');
assert.deepEqual(drainAccidentOutcomes(), []);
grid[5][4].building.type = 'road';
vehicles.updateEmergencyDispatch();
vehicles.updateEmergencyVehicles(3);
assert.equal(refs.emergencyVehiclesRef.current[0]?.state, 'responding');
grid[5][5].building.type = 'grass';
vehicles.updateEmergencyVehicles(10);
assert.deepEqual(drainAccidentOutcomes(), [], '撤去事故路不能结算成功救援');
vehicles.updateEmergencyDispatch();
assert.equal(accident.vehicleId, null, '事故格被拆后不得将相邻的道路当成现场');
grid[5][5].building.type = 'road';
vehicles.updateEmergencyDispatch();
vehicles.updateEmergencyVehicles(3);
vehicles.updateEmergencyVehicles(10);
const ambulance = refs.emergencyVehiclesRef.current[0]!;
assert.deepEqual(ambulance.path[0], { x: 5, y: 5 }, '返程从事故格出发');
assert.equal(ambulance.state, 'returning');
const beforePause = structuredClone(ambulance);
state.worldStateRef.current.speed = 0;
vehicles.updateEmergencyVehicles(5);
assert.deepEqual(ambulance, beforePause);
state.worldStateRef.current.speed = 1;
assert.deepEqual(drainAccidentOutcomes(), [], '伤员已接上车，尚未送达急诊');
assert.equal(refs.activeAccidentsRef.current.size, 0);
vehicles.updateEmergencyVehicles(5);
assert.equal(ambulance.state, 'admitting');
assert.deepEqual(drainAccidentOutcomes(), [], '到医院路口还不能结算');
vehicles.updateEmergencyVehicles(ambulance.rescue!.admissionSeconds);
assert.equal(ambulance.state, 'treating');
assert.deepEqual(drainAccidentOutcomes().map(o => o.kind), ['handled']);
vehicles.updateEmergencyVehicles(15);
assert.deepEqual(refs.emergencyVehiclesRef.current, []);
assert.deepEqual(drainAccidentOutcomes(), [], '治疗结束不得重复上报');
console.log('✓ 救护车精确抵达、断路释放、现场复核与返程');

// 东向行人经过十字路口，红灯只拦住尚未过线且遵守信号的行人。
const path = [8, 7, 6].map(y => ({ x: 7, y }));
for (const { x, y } of path) grid[y][x].building.type = 'road';
grid[7][6].building.type = grid[7][8].building.type = 'road';
const walker = (id: number, progress: number) => ({
  ...createPedestrian(id, 7, 9, 7, 5, 'school', path, 0, 'east'),
  progress, speed: 0.2,
});
const crossing = walker(1, 0.8);
const waiting = walker(2, 0.49);
const ignoringSignal = walker(5, 0.49);
refs.pedestriansRef.current = [crossing, waiting, ignoringSignal];
refs.pedestrianSpawnTimerRef.current = 10;
refs.trafficLightTimerRef.current = 0;
vehicles.updatePedestrians(0.1);
assert.ok(crossing.progress > 0.8, '已过线的行人遇到红灯要继续走，不能被拉回停止线');
assert.ok(ignoringSignal.progress > 0.5, '保留不遵守信号的行人行为');
assert.equal(waiting.progress, 0.5, '尚未过线的行人在红灯处停下');
vehicles.updatePedestrians(0.1);
assert.equal(waiting.progress, 0.5);
assert.equal(waiting.walkOffset, 0, '等红灯时保持站立，不原地踏步');
assert.equal(waiting.age, 0.2, '等灯期间仍更新行人年龄');
refs.trafficLightTimerRef.current = TRAFFIC_LIGHT_TIMING.GREEN_DURATION + TRAFFIC_LIGHT_TIMING.YELLOW_DURATION;
vehicles.updatePedestrians(0.1);
assert.ok(waiting.progress > 0.5 && waiting.walkOffset > 0, '绿灯后恢复行走');
console.log('✓ 行人红灯停步、过线放行与绿灯起步');

// ---- 车辆自然离场：寿命到期驶向地图边缘出城；车辆与行人持续推进 ----
{
  const worldState = state.worldStateRef.current;
  // 重置路网：y=4 一整行道路（两端接地图边界），y=7 的 x=3..6 是封闭小路（不通边界）
  for (const row of grid) for (const tile of row) tile.building.type = 'grass';
  for (let x = 0; x < size; x++) grid[4][x].building.type = 'road';
  for (let x = 3; x <= 6; x++) grid[7][x].building.type = 'road';
  state.gridVersionRef.current += 1;
  refs.carsRef.current = [];
  refs.pedestriansRef.current = [];
  refs.carSpawnTimerRef.current = 999;
  refs.pedestrianSpawnTimerRef.current = 999;
  refs.truckSpawnTimerRef.current = 999;
  worldState.speed = 1;
  worldState.clock = computeClock(2026, 1, 7, 12);

  const boundary = collectBoundaryRoads(grid, size);
  assert.equal(boundary.length, 2, '只有接触地图边缘的道路格算作出入口');
  const exitPath = findCarExitPath(grid, size, 4, 4);
  assert.ok(exitPath && exitPath[0].x === 4 && exitPath[0].y === 4, '出城路线应从车辆所在格出发');
  const exitEnd = exitPath[exitPath.length - 1];
  assert.ok(exitEnd.x === 0 || exitEnd.x === size - 1, '出城路线终点应在地图边缘');
  assert.equal(findCarExitPath(grid, size, 4, 7), null, '封闭路网找不到出城路线');

  // 1) 寿命到期的车：先驶向边界，到边界朝城外开，滑出地图才回收；中途不消失
  refs.carsRef.current.push({
    id: 900, tileX: 4, tileY: 4, direction: 'south', progress: 0.2, speed: 0.5,
    age: 0, maxAge: 1, color: '#ffffff', laneOffset: 5,
  });
  let lastSeen: { tileX: number; tileY: number; progress: number; age: number; exiting: boolean } | null = null;
  let vanished = false;
  for (let i = 0; i < 400 && !vanished; i++) {
    vehicles.updateCars(0.1);
    const current = refs.carsRef.current.find(c => c.id === 900);
    if (current) {
      lastSeen = { tileX: current.tileX, tileY: current.tileY, progress: current.progress, age: current.age, exiting: !!current.exit };
      if (!current.exit) {
        assert.ok(current.age <= current.maxAge + 0.2, '寿命到期后应转入出城路线，而不是继续随机行驶');
      }
    } else {
      vanished = true;
    }
  }
  assert.ok(vanished, '车辆最终应驶出地图离场');
  assert.ok(lastSeen && lastSeen.exiting, '离场前应处于出城路线');
  const leftAtBoundary = lastSeen.tileX === 0 || lastSeen.tileX === size - 1;
  assert.ok(leftAtBoundary && lastSeen.progress >= 0.55, `车辆应在边界格滑出地图后才回收，实际最后位置 ${JSON.stringify(lastSeen)}`);

  // 2) 封闭路网里寿命到期的车：短暂淡出而不是瞬间消失
  refs.carsRef.current = [{
    id: 901, tileX: 4, tileY: 7, direction: 'south', progress: 0.2, speed: 0.5,
    age: 0, maxAge: 0.5, color: '#ffffff', laneOffset: 5,
  }];
  let seenAfterExpiry = false;
  let fadeFrames = 0;
  let trappedGone = false;
  for (let i = 0; i < 60 && !trappedGone; i++) {
    vehicles.updateCars(0.1);
    const current = refs.carsRef.current.find(c => c.id === 901);
    if (current) {
      if (current.age > current.maxAge) {
        seenAfterExpiry = true;
        if (current.fadeOut !== undefined) fadeFrames++;
      }
    } else {
      trappedGone = true;
    }
  }
  assert.ok(trappedGone, '封闭路网的车最终会回收');
  assert.ok(seenAfterExpiry, '寿命到期的车不能当帧直接删除，应先淡出');
  assert.ok(fadeFrames >= 6, `淡出应持续约 0.8 秒，实际 ${fadeFrames} 帧`);

  // 3) 相机独立于交通时钟，车辆与行人始终按游戏速度推进
  refs.carsRef.current = [{
    id: 902, tileX: 4, tileY: 4, direction: 'south', progress: 0.3, speed: 0.5,
    age: 0, maxAge: 100, color: '#ffffff', laneOffset: 5,
  }];
  const walker = {
    ...createPedestrian(70, 0, 4, 9, 4, 'commercial', [{ x: 0, y: 4 }, { x: 1, y: 4 }, { x: 2, y: 4 }, { x: 3, y: 4 }], 0, 'south'),
    progress: 0.3, speed: 0.15,
  };
  refs.pedestriansRef.current = [walker];
  vehicles.updateCars(0.5);
  vehicles.updatePedestrians(0.5);
  const car = refs.carsRef.current.find(c => c.id === 902);
  assert.ok(car && car.age > 0, '车辆按游戏速度推进');
  assert.ok(walker.age > 0, '行人按游戏速度推进');
}
console.log('✓ 车辆自然离场：寿命到期驶出地图边界、封闭路网淡出、车辆与行人持续推进');

// 停车场车辆的行驶、入位、停放与驶出使用同一组三维坐标。
{
  resetParkingVisuals();
  const pSize = 10;
  const pgrid: Tile[][] = Array.from({ length: pSize }, (_, y) => Array.from({ length: pSize }, (_, x): Tile => ({
    x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    building: {
      type: 'grass', level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
    },
  })));
  for (let x = 1; x <= 8; x++) pgrid[5][x].building.type = 'road';
  pgrid[4][4].building.type = 'parking_lot';
  const parkingState = {
    lots: [{ key: '4,4', x: 4, y: 4, type: 'parking_lot', kind: 'surface', size: 1, capacity: 6, occupied: 6, utilization: 1, operational: true, connected: true }],
    totalCapacity: 6, totalOccupied: 6, totalDemand: 6, served: 6, overflow: 0, satisfactionRate: 1,
  } as unknown as ParkingState;
  syncParkingVisuals(pgrid, pSize, 1, parkingState);

  const pCars: Car[] = [];
  let pNextId = 1;
  let transition: Car | undefined;
  for (let i = 0; i < 300 && !transition; i++) {
    updateParkingDynamics(0.1, 1, { current: pCars }, pgrid, pSize, () => pNextId++);
    for (let j = pCars.length - 1; j >= 0; j--) {
      const c = pCars[j];
      if (!c.parking) continue;
      if (!advanceParkingCar(c, 0.1, pgrid, pSize)) {
        pCars.splice(j, 1);
      } else if (c.parking.phase === 'parking') {
        transition = c;
      }
    }
  }
  assert.ok(transition, '应有一辆车进入驶入车位的过渡阶段');

  const samePose = (a: ReturnType<typeof trafficPose>, b: ReturnType<typeof trafficPose>) => {
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z, a.lift - b.lift) < 1e-6, '车辆位置要连续');
    assert.ok(Math.hypot(a.dx - b.dx, a.dz - b.dz) < 1e-6, '车头朝向要连续');
  };
  const entry = transition.parking!;
  entry.progress = 0;
  samePose(trafficPose(transition, pgrid), roadPose(transition, pgrid));
  entry.progress = 1;
  const bay = parkedCar(pgrid, 4, 4, entry.slot)!;
  samePose(trafficPose(transition, pgrid), bay);
  assert.equal(advanceParkingCar(transition, 0.05, pgrid, pSize), false, '驶入动画进度到 1 应回收过渡车');
  pCars.splice(pCars.indexOf(transition), 1);
  const parkedColors = new Map<number, string>();
  forEachParkedPublicCar(pgrid, () => true, (_x, _y, slot, color) => parkedColors.set(slot, color));
  assert.equal(parkedColors.get(entry.slot), transition.color, '停放车辆继承原车位和外观');

  syncParkingVisuals(pgrid, pSize, 1, {
    ...parkingState,
    lots: [{ ...parkingState.lots[0], occupied: 0, utilization: 0 }],
  } as ParkingState);
  let leaving: Car | undefined;
  for (let i = 0; i < 80 && !leaving; i++) {
    updateParkingDynamics(0.1, 1, { current: pCars }, pgrid, pSize, () => pNextId++);
    leaving = pCars.find(c => c.parking?.phase === 'exiting');
  }
  assert.ok(leaving, '占用率下降后应有一辆车从车位驶出');
  const departure = leaving.parking!;
  departure.progress = 0;
  samePose(trafficPose(leaving, pgrid), parkedCar(pgrid, 4, 4, departure.slot)!);
  departure.progress = 1;
  const exitEnd = trafficPose(leaving, pgrid);
  assert.equal(advanceParkingCar(leaving, 0.05, pgrid, pSize), true, '驶出结束后车辆应继续行驶');
  assert.equal(leaving.parking, undefined);
  samePose(exitEnd, roadPose(leaving, pgrid));

  resetParkingVisuals();
  // 住户车辆只占自家车位，不依赖公共停车场的使用率。
  pgrid[4][4].building.type = 'empty';
  const villa = pgrid[3][4].building;
  const villaType = 'pool_villa';
  villa.type = villaType;
  pgrid[5][5].terrainSpan = 'tunnel';
  assert.deepEqual(villaCurb(pgrid, 4, 3), { x: 4, y: 5 }, '车道避开隧道，连接相邻地面道路');
  pgrid[5][4].terrainSpan = 'bridge';
  assert.equal(villaCurb(pgrid, 4, 3), undefined, '桥跨和隧道都不能作为车位出入口');
  delete pgrid[5][5].terrainSpan;
  delete pgrid[5][4].terrainSpan;
  state.worldStateRef.current.grid = pgrid;
  const renderHome = (cars: Car[] = []) => {
    syncParkingVisuals(pgrid, pSize, ++state.gridVersionRef.current, null);
    const visible: string[] = [];
    forEachParkedVillaCar(pgrid, cars, v => visible.push(v.color));
    return visible;
  };
  assert.equal(renderHome().length, 0, '空房没有车');
  villa.population = 1;
  villa.constructionProgress = 99;
  assert.equal(renderHome().length, 0, '未竣工没有车');
  villa.constructionProgress = 100;
  villa.abandoned = true;
  assert.equal(renderHome().length, 0, '废弃住宅没有车');
  villa.abandoned = false;
  const parked = renderHome();
  assert.deepEqual(parked, [villaCarAppearance(4, 3).color]);
  syncParkingReturns([{ fromX: 8, fromY: 6, toX: 4, toY: 3, at: 100, villaType }]);
  assert.equal(renderHome().length, 0, '车在目的地停留时，车位空置');
  syncParkingReturns([]);
  const { color, seed } = villaCarAppearance(4, 3);
  const resident: Car = {
    id: 920, tileX: 6, tileY: 5, progress: 0.98, direction: 'north',
    speed: 0.5, maxAge: 900, age: 2, color, laneOffset: 4,
    driver: {
      path: [{ x: 6, y: 5 }, { x: 5, y: 5 }], pathIndex: 0, leg: 'inbound', purpose: 'home',
      homeX: 4, homeY: 3, destX: 4, destY: 3, villaType, arrived: false,
    },
  };
  refs.carsRef.current = [resident];
  assert.equal(renderHome([resident]).length, 0, '返程时不能同时显示停放车辆');
  vehicles.updateCars(0.1);
  assert.equal(resident.parking?.phase, 'parking');
  assert.equal(resident.parking?.seed, seed);
  assert.equal(resident.unloadTimer, undefined);
  assert.equal(renderHome([resident]).length, 0, '驶入时只绘制过渡车');
  samePose(trafficPose({ ...resident, parking: { ...resident.parking!, progress: 1 } }, pgrid),
    villaDriveway(pgrid, 4, 3));
  vehicles.updateCars(1);
  assert.ok(!refs.carsRef.current.includes(resident));
  assert.deepEqual(renderHome(), parked, '驶入结束立即停在原车位');
  resident.parking = { phase: 'exiting', progress: 0, lotKey: '4,3', slot: 0, seed };
  resident.driver!.leg = 'outbound';
  resident.driver!.arrived = false;
  assert.equal(advanceParkingCar(resident, 1, pgrid, pSize), true);
  assert.equal(resident.parking, undefined);
  assert.equal(resident.maxAge, 900, '驶出车位后保留通勤路线与行驶时限');
  villa.population = 0;
  assert.equal(renderHome().length, 0, '住户迁空后不留下车辆');
  resetParkingVisuals();
}
console.log('✓ 公共车位与别墅车位的 3D 位置、朝向及车辆交接');

// Two intersecting roads share the same approach tile and exit direction.
// Only the arrival edge distinguishes the cars at the signal.
{
  const gridSize = 17;
  const empty = Array.from({ length: gridSize }, (_, y) => Array.from({ length: gridSize },
    (_, x) => ({ x, y, building: makeGrassBuilding() } as Tile)));
  const a = commitFreeRoad({ grid: empty, gridSize } as GameState, { ax: 5, ay: 4, bx: 11, by: 12 });
  assert.ok(a.ok);
  const b = commitFreeRoad(a.state, { ax: 11, ay: 4, bx: 5, by: 12 });
  assert.ok(b.ok);
  Object.assign(state.worldStateRef.current, { grid: b.state.grid, roadNet: b.state.roadNet, gridSize, speed: 1 });
  state.gridVersionRef.current++;
  refs.carSpawnTimerRef.current = refs.truckSpawnTimerRef.current = 999;
  for (const [time, stopped] of [[0, 'south'], [TRAFFIC_LIGHT_TIMING.TOTAL_CYCLE / 2, 'north']] as const) {
    refs.trafficLightTimerRef.current = time;
    for (const entryDir of ['north', 'south'] as const) {
      const car: Car = {
        id: 1, tileX: 8, tileY: 7, direction: 'west', entryDir, speed: .5, progress: .2,
        age: 0, maxAge: 100, color: '#ffffff', laneOffset: 4,
      };
      refs.carsRef.current = [car];
      vehicles.updateCars(.05);
      assert.equal(car.waitingFor === 'signal', entryDir === stopped);
      assert.equal(car.progress > .2, entryDir !== stopped);
    }
  }
}
console.log('✓ 斜交路口两条道路共用进格方向时，车辆按各自的信号灯交替通行');
