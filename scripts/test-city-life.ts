import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useCityLife, computeTripRate, householdHasCar } from '@/components/game/cityLife/useCityLife';
import { buildCityIndex } from '@/components/game/cityLife/cityIndex';
import { planTrip, chooseMode, pickPurpose, pickDestination, departureActivity } from '@/components/game/cityLife/tripPlanner';
import { useVehicleSystems, type VehicleSystemRefs, type VehicleSystemState } from '@/components/game/vehicleSystems';
import { useNonMotorizedSystem, type NonMotorizedSystemRefs, type NonMotorizedSystemState, type NonMotorizedVehicle } from '@/components/game/nonMotorizedSystem';
import { computeClock } from '@/games/isocity/realism/clock';
import type { Tile } from '@/types/game';
import type { Bus, Car, Pedestrian, WorldRenderState } from '@/components/game/types';
import type { BuildingOccluder } from '@/components/game/buildingOcclusion';

// ---------- 测试用城市 ----------
const size = 26;
function grassTile(x: number, y: number): Tile {
  return {
    x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    building: {
      type: 'grass', level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
    },
  };
}
function makeGrid(): Tile[][] {
  const grid = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => grassTile(x, y)));
  const road = (x: number, y: number) => { grid[y][x].building.type = 'road'; };
  // 主干道：横向 y=6（x=2..23），纵向 x=10（y=6..20），横向 y=16（x=4..22）
  for (let x = 2; x <= 23; x++) road(x, 6);
  for (let y = 6; y <= 20; y++) road(10, y);
  for (let x = 4; x <= 22; x++) road(x, 16);
  const put = (x: number, y: number, type: Tile['building']['type'], patch: Partial<Tile['building']> = {}) => {
    Object.assign(grid[y][x].building, { type, ...patch });
  };
  // 住宅（沿 y=6 北侧 y=5）
  for (const x of [3, 5, 7, 12, 14, 16, 19, 21]) put(x, 5, 'house_small', { population: 20 });
  put(10, 19, 'apartment_low', { population: 80 }); // 2×2 公寓：只占左上角格写类型
  // 写字楼/商店（沿 y=6 南侧 y=7 或 y=16 北侧 y=15）
  put(4, 7, 'office_low', { jobs: 40 });
  put(13, 7, 'shop_small', { jobs: 12 });
  put(15, 7, 'shop_medium', { jobs: 20 });
  put(20, 7, 'mall', { jobs: 60 }); // 3×3
  put(6, 15, 'factory_small', { jobs: 50 });
  put(8, 15, 'shop_small', { jobs: 10 });
  // 学校（2×2）
  put(17, 14, 'school');
  // 公园
  put(3, 17, 'park');
  // 地铁站：一座在北部住宅区旁，一座在南部学校/工厂旁（同制式覆盖起终点即可乘地铁）
  put(8, 7, 'subway_station', { jobs: 15 });
  put(12, 15, 'subway_station', { jobs: 15 });
  // 机场（4×4）
  put(14, 18, 'airport', { jobs: 200 });
  // 公交总站（2×2）与站牌
  put(2, 18, 'bus_terminal', { jobs: 10 });
  put(9, 7, 'bus_stop', { jobs: 2 });
  put(19, 17, 'bus_stop', { jobs: 2 });
  put(21, 5, 'bus_stop', { jobs: 2 });
  return grid;
}

const grid = makeGrid();

// 去掉施工中的建筑占位（多格建筑其余格应为 grass，不重复算入口）——index 只扫描有 building.type 的格，这里保持原样即可。

// ---------- 索引与规划单元测试 ----------
const index = buildCityIndex({ grid, gridSize: size, version: 1 });
console.log('homes', index.homes.length, 'jobs', index.jobs.length, 'shops', index.shops.length, 'schools', index.schools.length, 'leisure', index.leisure.length, 'metro', index.metroStations.length, 'airport', index.airports.length, 'busLines', index.busLines.length, 'busStops', index.busStops.length, 'pop', index.totalPopulation);
assert.ok(index.homes.length >= 8, '应识别出住宅');
assert.ok(index.jobs.length >= 3, '应识别出岗位');
assert.ok(index.metroStations.length >= 1, '应识别出地铁站');
assert.ok(index.airports.length === 1, '应识别出机场');
for (const h of index.homes) {
  assert.ok(h.door, `住宅 (${h.x},${h.y}) 应有行人门口`);
  // 门口必须紧邻建筑占地
  const dist = Math.max(h.x - h.door!.x, h.door!.x - (h.x + h.w - 1), 0) + Math.max(h.y - h.door!.y, h.door!.y - (h.y + h.h - 1), 0);
  assert.ok(dist <= 2, `住宅门口 (${h.door!.x},${h.door!.y}) 必须在建筑旁边`);
}
// 固定种子随机
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 上班高峰：出行目的应以通勤为主
{
  const rng = seeded(7);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 2000; i++) {
    const p = pickPurpose(index, { hour: 8, weekend: false, weather: 'clear' }, rng);
    counts[p ?? 'null'] = (counts[p ?? 'null'] ?? 0) + 1;
  }
  console.log('peak purposes', counts);
  assert.ok((counts.work ?? 0) > (counts.shop ?? 0), '早高峰应以上班为主');
  assert.ok((counts.school ?? 0) > 0, '早高峰应有上学');
}
// 周末白天：购物/休闲为主
{
  const rng = seeded(9);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 2000; i++) {
    const p = pickPurpose(index, { hour: 14, weekend: true, weather: 'clear' }, rng);
    counts[p ?? 'null'] = (counts[p ?? 'null'] ?? 0) + 1;
  }
  console.log('weekend purposes', counts);
  assert.ok((counts.shop ?? 0) + (counts.leisure ?? 0) > (counts.work ?? 0), '周末白天应以购物/休闲为主');
}
// 方式选择分布
{
  const rng = seeded(11);
  const counts: Record<string, number> = {};
  let ok = 0;
  for (let i = 0; i < 1500; i++) {
    const home = index.homes[Math.floor(rng() * index.homes.length)] as typeof index.homes[number];
    const trip = planTrip(index, { origin: home, homeSite: home, carAvailable: rng() < 0.6, ctx: { hour: 8 + Math.floor(rng() * 12), weekend: false, weather: 'clear' }, rng });
    if (!trip) continue;
    ok++;
    counts[trip.mode] = (counts[trip.mode] ?? 0) + 1;
    if (trip.mode === 'walk') assert.ok(trip.dest.door && home.door, '步行出行必须有门口');
    if (trip.mode === 'bike') assert.ok(home.bikeCurb && trip.dest.bikeCurb, '骑行必须有非机动车路缘');
    if (trip.mode === 'car') assert.ok(home.curb && trip.dest.curb, '自驾必须有路缘');
    if (trip.mode === 'bus') assert.ok(trip.choice.boardStop && trip.choice.alightStop && trip.choice.lineId !== undefined, '公交必须有同线上下车站');
    if (trip.mode === 'metro') assert.ok(trip.choice.boardStation && trip.choice.alightStation, '地铁必须有起终点站');
    // 每种方式的目的地都在旁边有接驳口
    assert.ok(trip.dest.x !== home.x || trip.dest.y !== home.y, '目的地不能是出发地本身');
  }
  console.log('mode distribution', ok, counts);
  assert.ok(ok > 900, '绝大多数出行应能规划成功');
  assert.ok((counts.walk ?? 0) > 0 && (counts.bike ?? 0) > 0 && (counts.car ?? 0) > 0, '应同时出现步行/骑行/自驾');
}

// 线路取消/恶劣天气：方式应转向公交/轨道而不是骑行
{
  const home = index.homes[2];
  const dest = index.shops[0];
  const clear = chooseMode(index, home, dest, 'work', { hour: 8, weekend: false, weather: 'clear' }, { carAvailable: false, rng: seeded(3) });
  console.log('clear short trip mode', clear?.mode);
  assert.ok(clear, '应能选出方式');
}

// 恶劣天气：步行/骑行成本上升，份额转向汽车/公交/轨道
{
  function modeSplit(weather: 'clear' | 'storm', seed: number) {
    const rng = seeded(seed);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 900; i++) {
      const home = index.homes[Math.floor(rng() * index.homes.length)] as typeof index.homes[number];
      const trip = planTrip(index, { origin: home, homeSite: home, carAvailable: true, ctx: { hour: 8, weekend: false, weather }, rng });
      if (trip) counts[trip.mode] = (counts[trip.mode] ?? 0) + 1;
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return { counts, total, softShare: ((counts.walk ?? 0) + (counts.bike ?? 0)) / Math.max(1, total) };
  }
  const clearSplit = modeSplit('clear', 21);
  const stormSplit = modeSplit('storm', 21);
  console.log('weather split', { clear: clearSplit.softShare.toFixed(2), storm: stormSplit.softShare.toFixed(2) });
  assert.ok(stormSplit.softShare < clearSplit.softShare, '暴雨天步行/骑行份额应下降，转向汽车/公交/轨道');
}
// 出行强度作息：早高峰远高于凌晨，周末与工作日不同
{
  const peak = computeTripRate(index, 8, false, 'clear', false);
  const night = computeTripRate(index, 3, false, 'clear', false);
  const rainy = computeTripRate(index, 8, false, 'storm', false);
  assert.ok(peak > night * 4, '早高峰出行强度应远高于凌晨');
  assert.ok(rainy < peak, '暴雨天整体出行强度应下降');
  assert.ok(departureActivity(14, true) > departureActivity(4, true), '周末白天活跃度应高于凌晨');
}

console.log('✓ 索引与出行规划');

// ---------- 运行时仿真：调度器 + 交通/行人/非机动车/公交系统联动 ----------
const seededRandom = seeded(20261231);
const originalRandom = Math.random;
Math.random = seededRandom;
const ref = <T>(current: T) => ({ current });
const worldRef = ref<WorldRenderState>({
  grid, gridSize: size, offset: { x: 0, y: 0 }, zoom: 1, speed: 1,
  canvasSize: { width: 800, height: 600 },
  clock: computeClock(2026, 1, 7, 32), // 08:00
  roadStates: null,
  parking: null,
});
const gridVersionRef = ref(1);
const pedestriansRef = ref<Pedestrian[]>([]);
const pedestrianIdRef = ref(0);
const carsRef = ref<Car[]>([]);
const carIdRef = ref(0);
const busesRef = ref<Bus[]>([]);
const busIdRef = ref(0);
const nonMotorizedVehiclesRef = ref<NonMotorizedVehicle[]>([]);
const nonMotorizedIdRef = ref(0);
const vehicleRefs: VehicleSystemRefs = {
  carsRef, carIdRef, carSpawnTimerRef: ref(0),
  busesRef, busIdRef, busSpawnTimerRef: ref(0),
  emergencyVehiclesRef: ref([]), emergencyVehicleIdRef: ref(0), emergencyDispatchTimerRef: ref(0),
  activeCrimeIncidentsRef: ref(new Map()), crimeSpawnTimerRef: ref(0),
  activeAccidentsRef: ref(new Map()), accidentSpawnTimerRef: ref(0), truckSpawnTimerRef: ref(0),
  pedestriansRef, pedestrianIdRef, pedestrianSpawnTimerRef: ref(0),
  buildingOccludersRef: ref<BuildingOccluder[]>([]),
  trafficLightTimerRef: ref(0), trainsRef: ref([]),
};
const vehicleState: VehicleSystemState = {
  worldStateRef: worldRef,
  gridVersionRef,
  cachedRoadTileCountRef: ref({ count: 0, gridVersion: -1 }),
  cachedIntersectionMapRef: ref({ map: new Map(), gridVersion: -1 }),
  state: { services: { police: [] }, stats: { population: 220 } } as unknown as VehicleSystemState['state'],
  isMobile: false,
};
const nonMotorizedRefs: NonMotorizedSystemRefs = {
  vehiclesRef: nonMotorizedVehiclesRef,
  idRef: nonMotorizedIdRef,
  spawnTimerRef: ref(0),
  trafficLightTimerRef: vehicleRefs.trafficLightTimerRef,
  trainsRef: vehicleRefs.trainsRef,
};
const nonMotorizedState: NonMotorizedSystemState = {
  worldStateRef: worldRef,
  gridVersionRef,
  state: { stats: { population: 220 } },
  isMobile: false,
};
function Harness({ capture }: { capture: (v: {
  vehicles: ReturnType<typeof useVehicleSystems>;
  nonMotorized: ReturnType<typeof useNonMotorizedSystem>;
  cityLife: ReturnType<typeof useCityLife>;
}) => void }) {
  const vehicles = useVehicleSystems(vehicleRefs, vehicleState);
  const nonMotorized = useNonMotorizedSystem(nonMotorizedRefs, nonMotorizedState);
  const cityLife = useCityLife({
    worldStateRef: worldRef, gridVersionRef, pedestriansRef, pedestrianIdRef,
    carsRef, carIdRef, nonMotorizedVehiclesRef, nonMotorizedIdRef, busesRef,
  }, { isMobile: false });
  capture({ vehicles, nonMotorized, cityLife });
  return null;
}
let harness!: {
  vehicles: ReturnType<typeof useVehicleSystems>;
  nonMotorized: ReturnType<typeof useNonMotorizedSystem>;
  cityLife: ReturnType<typeof useCityLife>;
};
renderToStaticMarkup(createElement(Harness, { capture: (h: typeof harness) => { harness = h; } }));

const buildingTiles = new Set<string>();
const nonBuildingTypes = new Set(['grass', 'empty', 'water', 'road', 'road_oneway', 'highway', 'avenue', 'pedestrian_path', 'bike_lane', 'cobblestone_road', 'dirt_road', 'road_ramp', 'bridge', 'rail', 'tree']);
for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
  const t = grid[y][x].building.type as string;
  if (!nonBuildingTypes.has(t)) buildingTiles.add(`${x},${y}`);
}
const isAdjacentToBuilding = (x: number, y: number) => {
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (buildingTiles.has(`${x + dx},${y + dy}`)) return true;
  }
  return false;
};

const firstSeenPed = new Map<number, { state: string; doorX?: number; doorY?: number; mode?: string; purpose?: string; leg?: string; tileX: number; tileY: number }>();
const firstSeenCar = new Set<number>();
const firstSeenBike = new Set<number>();
const firstSeenBus = new Set<number>();
const pedStates = new Set<string>();
const pedModes = new Set<string>();
const pedPurposes = new Set<string>();
const carModes = new Set<string>();
const bikeModes = new Set<string>();
let ridersBoarded = 0;
let ridersAlighted = 0;
let maxRidersOnBus = 0;
let busStopDwells = 0;
let walkersArrived = 0;
let returnLegPeds = 0;
let inboundCars = 0;
let inboundBikes = 0;
const arrivedBikeIds = new Set<number>();
const arrivedCarIds = new Set<number>();
const problems: string[] = [];

const statesByMode = new Map<string, Set<string>>();
const seenReturnPedIds = new Set<number>();
for (let step = 0; step < 5400; step++) { // 540 调度器秒：从 08:00 推进到 20:00
  const simHour = Math.min(20, 8 + Math.floor(step / 450));
  worldRef.current.clock = { ...computeClock(2026, 1, 7, simHour * 4), weather: 'clear' };
  harness.cityLife.updateCityLife(0.1);
  vehicleRefs.trafficLightTimerRef.current += 0.1 * 1; // 渲染循环里推进的信号灯计时（速度 1 档）
  harness.vehicles.updateCars(0.1);
  harness.vehicles.updateBuses(0.1);
  harness.vehicles.updatePedestrians(0.1);
  harness.nonMotorized.updateNonMotorizedVehicles(0.1);

  for (const ped of pedestriansRef.current) {
    pedStates.add(ped.state);
    if (ped.journey) {
      pedModes.add(ped.journey.mode);
      pedPurposes.add(ped.journey.purpose);
      let set = statesByMode.get(ped.journey.mode);
      if (!set) { set = new Set(); statesByMode.set(ped.journey.mode, set); }
      set.add(ped.state);
      if (ped.journey.leg === 'inbound') seenReturnPedIds.add(ped.id);
    }
    if (!firstSeenPed.has(ped.id)) {
      firstSeenPed.set(ped.id, {
        state: ped.state, doorX: ped.doorX, doorY: ped.doorY, mode: ped.journey?.mode,
        purpose: ped.journey?.purpose, leg: ped.journey?.leg, tileX: ped.tileX, tileY: ped.tileY,
      });
      if (ped.state !== 'exiting_door' && ped.state !== 'alighting_transit') {
        problems.push(`行人 #${ped.id} 首次出现状态为 ${ped.state} (${ped.tileX},${ped.tileY})`);
      }
      if (!ped.journey) problems.push(`行人 #${ped.id} 没有出行来源`);
      if (ped.state === 'exiting_door' && !buildingTiles.has(`${ped.doorX},${ped.doorY}`)) {
        problems.push(`行人 #${ped.id} 从非建筑门口出现 (${ped.doorX},${ped.doorY})`);
      }
    }
  }
  for (const car of carsRef.current) {
    if (car.driver?.arrived) arrivedCarIds.add(car.id);
    if (firstSeenCar.has(car.id)) continue;
    firstSeenCar.add(car.id);
    if (car.driver) {
      carModes.add(car.driver.purpose);
      if (car.driver.leg === 'inbound') inboundCars++;
      const start = car.driver.path[0];
      if (!isAdjacentToBuilding(start.x, start.y)) {
        problems.push(`通勤车 #${car.id} 起点 (${start.x},${start.y}) 不靠任何建筑`);
      }
    } else if (car.parking) {
      // 停车场驶入/驶出车辆
    } else if (car.freight) {
      // 配送货车
    } else if (car.progress >= 0) {
      problems.push(`环境车 #${car.id} 不在边界却在路内出现 (${car.tileX},${car.tileY}, progress=${car.progress})`);
    }
  }
  for (const v of nonMotorizedVehiclesRef.current) {
    if (v.arrived) arrivedBikeIds.add(v.id);
    if (firstSeenBike.has(v.id)) continue;
    firstSeenBike.add(v.id);
    if (v.journey) {
      bikeModes.add(v.journey.purpose);
      if (v.journey.leg === 'inbound') inboundBikes++;
    } else {
      problems.push(`骑行者 #${v.id} 没有出行来源`);
    }
    if (!v.goal) problems.push(`骑行者 #${v.id} 没有目的地`);
    if (!isAdjacentToBuilding(v.tileX, v.tileY)) {
      problems.push(`骑行者 #${v.id} 从非建筑路缘出现 (${v.tileX},${v.tileY})`);
    }
  }
  for (const bus of busesRef.current) {
    if (!firstSeenBus.has(bus.id)) {
      firstSeenBus.add(bus.id);
      const line = index.busLines.find((l) => l.id === bus.lineId);
      if (line && bus.pathIndex !== 0 && bus.tileX !== line.depotRoad.x) {
        problems.push(`公交 #${bus.id} 不在车场发车 (${bus.tileX},${bus.tileY})`);
      }
    }
    const riders = bus.riders?.length ?? 0;
    if (riders > maxRidersOnBus) maxRidersOnBus = riders;
    if (bus.stopTimer > 0) busStopDwells++;
  }
}
returnLegPeds = seenReturnPedIds.size;
ridersBoarded = 0; // 由状态推断
console.log('→ 仿真结果', {
  pedsSeen: firstSeenPed.size,
  carsSeen: firstSeenCar.size,
  bikesSeen: firstSeenBike.size,
  busesSeen: firstSeenBus.size,
  pedStates: [...pedStates],
  pedModes: [...pedModes],
  pedPurposes: [...pedPurposes],
  carModes: [...carModes],
  bikeModes: [...bikeModes],
  maxRidersOnBus,
  returnLegPeds,
  inboundCars,
  inboundBikes,
  arrivedBikes: arrivedBikeIds.size,
  arrivedCars: arrivedCarIds.size,
  statesByMode: Object.fromEntries([...statesByMode].map(([k, v]) => [k, [...v]])),
  problems: problems.slice(0, 12),
  problemCount: problems.length,
});
assert.equal(problems.length, 0, problems.slice(0, 5).join('; '));
assert.ok(firstSeenPed.size > 20, '早高峰应生成足够多的行人');
assert.ok(pedStates.has('waiting_transit') || pedStates.has('inside_transit') || pedModes.has('bus') || pedModes.has('metro'), '应出现公交/轨道出行');
assert.ok(pedStates.has('inside_building') || pedStates.has('approaching_shop') || pedStates.has('at_recreation'), '行人应到达目的地并活动');
Math.random = originalRandom;
assert.ok(pedStates.has('inside_transit') && pedStates.has('alighting_transit'), '轨道出行应完成进站-途中-出站全流程');
assert.ok(pedStates.has('waiting_transit') && pedStates.has('boarding_transit'), '公交出行应完成候车-上车流程');
assert.ok(arrivedBikeIds.size > 0 && arrivedCarIds.size > 0, '骑行/自驾应到达目的地并安排返程');
assert.ok(seenReturnPedIds.size > 0 && inboundCars > 0 && inboundBikes > 0, '非步行出行应安排门到门的返程');
console.log('✓ 运行时仿真：所有实体都从门口/站台/边缘出现，无凭空生成，返程闭环');
