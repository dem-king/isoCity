import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { usePrecipitationSystem, type PrecipitationParticle } from '@/components/game/precipitationSystem';
import { useVehicleSystems, type VehicleSystemRefs, type VehicleSystemState } from '@/components/game/vehicleSystems';
import { collectBoundaryRoads, findCarExitPath } from '@/components/game/vehicleSystems';
import { createPedestrian } from '@/components/game/pedestrianSystem';
import { TRAFFIC_LIGHT_TIMING } from '@/components/game/trafficSystem';
import { computeClock } from '@/games/isocity/realism/clock';
import { clockForRendering } from '@/components/game/utils';
import { resolveCrimeStatus } from '@/components/game/IncidentTooltip';
import type { CrimeIncident } from '@/games/isocity/realism/crimeWatch';
import { drainAccidentOutcomes, type AccidentIncident } from '@/games/isocity/realism/accidents';
import type { Tile } from '@/types/game';
import type { Car } from '@/components/game/types';
import type { ParkingState } from '@/games/isocity/types/realism';
import type { BuildingOccluder } from '@/components/game/buildingOcclusion';
import {
  advanceParkingCar,
  drawParkingVehicles,
  parkingSlotAbsScreen,
  resetParkingVisuals,
  resolveParkingTransitionPose,
  syncParkingVisuals,
  updateParkingDynamics,
} from '@/components/game/parkingVisual';
import { getParkingSpec } from '@/games/isocity/types/parking';
import { gridToScreen } from '@/components/game/utils';
import { DIRECTION_META } from '@/components/game/constants';
import { TILE_WIDTH, TILE_HEIGHT } from '@/components/game/types';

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
  buildingOccludersRef: ref([]),
  trafficLightTimerRef: ref(0), trainsRef: ref([]),
};
const state: VehicleSystemState = {
  worldStateRef: ref({
    grid, gridSize: size, offset: { x: 0, y: 0 }, zoom: 1, speed: 1,
    canvasSize: { width: 800, height: 600 }, clock: computeClock(2026, 1, 7, 12),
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
assert.deepEqual(drainAccidentOutcomes().map(o => o.kind), ['handled']);
assert.deepEqual(refs.emergencyVehiclesRef.current[0]?.path[0], { x: 5, y: 5 }, '返程从事故格出发');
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

const particlesRef = ref<PrecipitationParticle[]>([]);
const spawnAccRef = ref(0);
type WeatherCallbacks = ReturnType<typeof usePrecipitationSystem>;
function WeatherTest({ capture }: { capture: (callbacks: WeatherCallbacks) => void }) {
  capture(usePrecipitationSystem({ particlesRef, spawnAccRef }, state));
  return null;
}
let weather!: WeatherCallbacks;
renderToStaticMarkup(createElement(WeatherTest, { capture: callbacks => { weather = callbacks; } }));
const world = state.worldStateRef.current;
world.canvasSize = { width: 1920, height: 1080 };
try {
  Math.random = () => 0.95;
  for (const speed of [1, 3] as const) {
    world.speed = speed;
    world.clock = { ...storm, weather: 'snow' };
    weather.updatePrecipitation(1 / 60);
    assert.ok(particlesRef.current.some(p => p.y > 1000), '首帧雪花应能到达画布下部');
    for (let i = 0; i < 300; i++) weather.updatePrecipitation(1 / 60);
    assert.ok(spawnAccRef.current < 1 && particlesRef.current.length <= 150, '达到粒子上限后不积压生成任务');
    world.speed = 0;
    const frozen = structuredClone(particlesRef.current);
    weather.updatePrecipitation(1);
    assert.deepEqual(particlesRef.current, frozen);
    world.clock = clear;
    weather.updatePrecipitation(1);
    assert.equal(particlesRef.current.length, 0, '关闭天气立即清空降水');
  }
} finally {
  Math.random = random;
}
console.log('✓ 雪花跨倍速覆盖全屏、暂停冻结与天气关闭');

// ---- 车辆自然离场：寿命到期驶向地图边缘出城；缩放暂停不清空 ----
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
  worldState.zoom = 1;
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

  // 3) 缩放暂停：缩小到阈值以下只隐藏不销毁，放大回来仍在原位
  refs.carsRef.current = [{
    id: 902, tileX: 4, tileY: 4, direction: 'south', progress: 0.3, speed: 0.5,
    age: 0, maxAge: 100, color: '#ffffff', laneOffset: 5,
  }];
  const walker = {
    ...createPedestrian(70, 0, 4, 9, 4, 'commercial', [{ x: 0, y: 4 }, { x: 1, y: 4 }, { x: 2, y: 4 }, { x: 3, y: 4 }], 0, 'south'),
    progress: 0.3, speed: 0.15,
  };
  refs.pedestriansRef.current = [walker];
  const carsBefore = refs.carsRef.current;
  worldState.zoom = 0.3;
  vehicles.updateCars(0.5);
  vehicles.updatePedestrians(0.5);
  assert.equal(refs.carsRef.current, carsBefore, '缩小视角不能清空车辆数组');
  assert.equal(refs.pedestriansRef.current.length, 1, '缩小视角不能清空行人数组');
  assert.equal(refs.carsRef.current[0].age, 0, '暂停期间车辆不推进');
  assert.equal(walker.age, 0, '暂停期间行人不推进');
  worldState.zoom = 1;
  vehicles.updateCars(0.1);
  vehicles.updatePedestrians(0.1);
  assert.ok(refs.carsRef.current.find(c => c.id === 902)!.age > 0, '放大回来车辆从原位继续行驶');
  assert.ok(walker.age > 0, '放大回来行人从原位继续行走');
}
console.log('✓ 车辆自然离场：寿命到期驶出地图边界、封闭路网淡出、缩放暂停不清空');

// ---- 停车场过渡车：画在建筑层之上，停车场自己不遮挡自己的车 ----
{
  if ((globalThis as { document?: unknown }).document === undefined) {
    Object.defineProperty(globalThis, 'document', {
      value: { createElement: () => ({ getContext: () => null }) },
      configurable: true,
    });
  }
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

  // 停车场绘制假上下文：记录每辆车的绘制姿态（translate/rotate）与擦除调用
  function runVehicles(cars: Car[], occluders: BuildingOccluder[]) {
    const events: string[] = [];
    const drawn: { x: number; y: number; angle: number }[] = [];
    const stack: string[] = [];
    let composite = 'source-over';
    let tx = 0, ty = 0, ta = 0;
    const ctx = {
      imageSmoothingEnabled: false,
      imageSmoothingQuality: 'low',
      save() { stack.push(composite); },
      restore() { composite = stack.pop() ?? 'source-over'; },
      translate(x: number, y: number) { tx = x; ty = y; },
      rotate(a: number) { ta = a; },
      beginPath() {}, rect() {}, clip() { events.push('clip'); },
      drawImage() { drawn.push({ x: tx, y: ty, angle: ta }); events.push('car'); },
      get globalCompositeOperation() { return composite; },
      set globalCompositeOperation(v: string) { composite = v; },
    } as unknown as CanvasRenderingContext2D;
    drawParkingVehicles(ctx, cars, pSize, { occluders });
    return { events, drawn };
  }
  const mkOccluder = (tileX: number, tileY: number, maxTileX: number, maxTileY: number, log: string[]): BuildingOccluder => ({
    tileX, tileY, maxTileX, maxTileY,
    screenMinX: -10000, screenMinY: -10000, screenMaxX: 10000, screenMaxY: 10000,
    draw: (target) => { log.push(`erase:${target.globalCompositeOperation}`); },
  });
  const angleDistance = (a: number, b: number) => {
    let d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  };

  // 1) 只有停车场自身的遮挡记录：不能擦掉自己场内的车
  const hostLog: string[] = [];
  const host = runVehicles(pCars, [mkOccluder(4, 4, 4, 4, hostLog)]);
  assert.ok(host.events.includes('car'), '车内应画在建筑层之上');
  assert.deepEqual(hostLog, [], '停车场不能遮挡自己的车');
  assert.ok(!host.events.includes('clip'), '停车场自身不触发擦除裁剪');

  // 2) 位于停车场前方的其它建筑：车辆仍应被正常遮挡
  const frontLog: string[] = [];
  const front = runVehicles(pCars, [mkOccluder(4, 4, 4, 4, hostLog), mkOccluder(6, 6, 9, 9, frontLog)]);
  assert.ok(frontLog.length >= 1 && frontLog.every(v => v === 'erase:destination-out'), '前方建筑应擦除车辆像素');
  assert.ok(front.events.indexOf('car') < front.events.indexOf('clip'), '先画车再按前景建筑擦除');

  // 3) 位于停车场后方的建筑：不能挡在车前面
  const backLog: string[] = [];
  runVehicles(pCars, [mkOccluder(4, 4, 4, 4, hostLog), mkOccluder(1, 1, 2, 2, backLog)]);
  assert.deepEqual(backLog, [], '后方建筑不能遮挡车辆');

  // 4) 全程丝滑：驶入起点接上路面姿态，终点落在车位，下一帧已停车辆同姿态接管（无空帧）
  const pNow = transition!.parking!;
  const slotSpec = getParkingSpec('parking_lot')!.slots[pNow.slot];
  const slotPos = parkingSlotAbsScreen(4, 4, slotSpec, pSize);
  const endResolved = resolveParkingTransitionPose({ ...transition!, parking: { ...pNow, progress: 1 } }, pSize)!;
  assert.ok(
    Math.hypot(endResolved.pose.x - slotPos.x, endResolved.pose.y - slotPos.y) < 1e-6,
    '驶入动画终点应正好落在车位中心'
  );

  const startResolved = resolveParkingTransitionPose({ ...transition!, parking: { ...pNow, progress: 0 } }, pSize)!;
  const startMeta = DIRECTION_META[transition!.direction];
  const startScr = gridToScreen(transition!.tileX, transition!.tileY, 0, 0);
  const startExpectX = startScr.screenX + TILE_WIDTH / 2 + startMeta.normal.nx * transition!.laneOffset;
  const startExpectY = startScr.screenY + TILE_HEIGHT / 2 + startMeta.normal.ny * transition!.laneOffset;
  assert.ok(
    Math.hypot(startResolved.pose.x - startExpectX, startResolved.pose.y - startExpectY) < 1e-6 &&
    angleDistance(startResolved.pose.angle, startMeta.angle) < 1e-6,
    '驶入动画起点应与抵达入口格时的行驶姿态一致（含车道偏移与车头朝向）'
  );

  // 完成驶入：车位移交 & 过渡车回收；不重绘建筑画布，下一帧就由已停车辆按同一姿态接管
  pNow.progress = 1;
  assert.equal(advanceParkingCar(transition!, 0.05, pgrid, pSize), false, '驶入动画进度到 1 应完成并回收过渡车');
  const parkedFrame = runVehicles([], []);
  assert.ok(
    parkedFrame.drawn.some(p =>
      Math.hypot(p.x - endResolved.pose.x, p.y - endResolved.pose.y) < 1e-6 &&
      angleDistance(p.angle, endResolved.pose.angle) < 1e-6
    ),
    '下一帧已停车辆应与过渡车终点同姿态接管（不闪一下、不跳位）'
  );

  // 5) 驶离同样丝滑：起点接上停放姿态，终点接上路面行驶姿态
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
  const exitStart = resolveParkingTransitionPose({ ...leaving!, parking: { ...leaving!.parking!, progress: 0 } }, pSize)!;
  assert.ok(
    Math.hypot(exitStart.pose.x - slotPos.x, exitStart.pose.y - slotPos.y) < 1e-6 &&
    angleDistance(exitStart.pose.angle, endResolved.pose.angle) < 1e-6,
    '驶出动画起点应正好接上原车位停放姿态'
  );
  const exitEnd = resolveParkingTransitionPose({ ...leaving!, parking: { ...leaving!.parking!, progress: 1 } }, pSize)!;
  leaving!.parking!.progress = 1;
  assert.equal(advanceParkingCar(leaving!, 0.05, pgrid, pSize), true, '驶出结束后车辆应继续作为普通车辆行驶');
  assert.equal(leaving!.parking, undefined);
  const exitMeta = DIRECTION_META[leaving!.direction];
  const exitScr = gridToScreen(leaving!.tileX, leaving!.tileY, 0, 0);
  const exitExpectX = exitScr.screenX + TILE_WIDTH / 2 + exitMeta.vec.dx * leaving!.progress + exitMeta.normal.nx * leaving!.laneOffset;
  const exitExpectY = exitScr.screenY + TILE_HEIGHT / 2 + exitMeta.vec.dy * leaving!.progress + exitMeta.normal.ny * leaving!.laneOffset;
  assert.ok(
    Math.hypot(exitEnd.pose.x - exitExpectX, exitEnd.pose.y - exitExpectY) < 1e-6 &&
    angleDistance(exitEnd.pose.angle, exitMeta.angle) < 1e-6,
    '驶出动画终点应与普通车辆接续姿态一致（不跳位、不换向）'
  );

  resetParkingVisuals();
}
console.log('✓ 停车场车辆：统一画在建筑层之上、过渡与停放/行驶姿态无缝交接（不闪不跳）');
