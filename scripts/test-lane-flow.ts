import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { GameState, Tile } from '@/types/game';
import { commitFreeRoad } from '@/games/isocity/roadNet';
import type { Car, CarDirection } from '@/components/game/types';
import { ROAD_DIRECTION_OFFSETS } from '@/lib/roadTypes';
import {
  analyzeMergedRoad,
  getTrafficFlowDirection,
  getLaneFlowInfo,
  allowsLaneMove,
  createLaneFlowLookup,
} from '@/components/game/trafficSystem';
import {
  getDirectionOptions,
  getOneWayDirection,
  getVehicleDirectionOptions,
  pickNextDirection,
  findPathOnRoads,
  getDirectionToTile,
} from '@/components/game/utils';
import {
  useVehicleSystems,
  findCarExitPath,
  type VehicleSystemRefs,
  type VehicleSystemState,
} from '@/components/game/vehicleSystems';
import { planBusLines, findRoadPath } from '@/games/isocity/transit/busNetwork';
import { computeClock } from '@/games/isocity/realism/clock';
import { useCityLife } from '@/components/game/cityLife/useCityLife';
import type { Bus, Pedestrian } from '@/components/game/types';
import type { NonMotorizedVehicle } from '@/components/game/nonMotorizedSystem';

// ---------- 工具 ----------
function grassTile(x: number, y: number): Tile {
  return {
    x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    building: {
      type: 'grass', level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
    },
  };
}
function makeGrid(size: number): Tile[][] {
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => grassTile(x, y)));
}
function setType(grid: Tile[][], x: number, y: number, type: Tile['building']['type'], extra: Partial<Tile['building']> = {}) {
  Object.assign(grid[y][x].building, { type, ...extra });
}
function flowDirsAt(grid: Tile[][], size: number, x: number, y: number): CarDirection[] {
  return getTrafficFlowDirection(analyzeMergedRoad(grid, size, x, y));
}
/** 校验一段路径每一步都符合车道规则（仅机动车） */
function assertPathObeysLaneRules(grid: Tile[][], size: number, path: { x: number; y: number }[], label: string) {
  const lookup = createLaneFlowLookup(grid, size);
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i];
    const b = path[i + 1];
    const dir = getDirectionToTile(a.x, a.y, b.x, b.y);
    assert.ok(dir, `${label}: 路径第 ${i} 步不相邻 (${a.x},${a.y})→(${b.x},${b.y})`);
    assert.ok(
      allowsLaneMove(lookup.at(a.x, a.y), dir, lookup.at(b.x, b.y)),
      `${label}: 路径第 ${i} 步 (${a.x},${a.y})→(${b.x},${b.y}) 方向 ${dir} 违反车道规则`
    );
  }
}

// ============================================================================
// 1) 并排道路的车道方向与路面箭头一致
// ============================================================================
{
  const size = 16;
  // 双排南北向（沿 x 轴）大道：y=8 东侧车道向北，y=9 西侧车道向南
  const g = makeGrid(size);
  for (let x = 2; x <= 13; x++) { setType(g, x, 8, 'road'); setType(g, x, 9, 'road'); }
  assert.deepEqual(flowDirsAt(g, size, 8, 8), ['north'], 'NS 双排大道东侧（上排）车道应向北');
  assert.deepEqual(flowDirsAt(g, size, 8, 9), ['south'], 'NS 双排大道西侧（下排）车道应向南');
  assert.deepEqual(getLaneFlowInfo(g, size, 8, 8), { dir: 'north', junction: false });
  assert.deepEqual(getLaneFlowInfo(g, size, 8, 9), { dir: 'south', junction: false });
  assert.deepEqual(getVehicleDirectionOptions(g, size, 8, 8), ['north'], '路段中间只能顺着箭头向北');
  assert.deepEqual(getVehicleDirectionOptions(g, size, 8, 9), ['south'], '路段中间只能顺着箭头向南');
  // 几何连通不变（含并排伙伴车道，仍用于判定路口 / 信号灯），只是车辆选项会剔除逆行与横穿
  assert.deepEqual(getDirectionOptions(g, size, 8, 8).sort(), ['north', 'south', 'west'].sort(), '几何连通保持原样');
  for (let i = 0; i < 20; i++) {
    assert.equal(pickNextDirection('north', g, size, 8, 8), 'north', '双排大道上随机选向也只能顺箭头');
    assert.equal(pickNextDirection('south', g, size, 8, 9), 'south');
  }
  // 路段中间横穿中央双黄线（从东侧车道拐到西侧车道）应被禁止
  const lookup = createLaneFlowLookup(g, size);
  assert.equal(allowsLaneMove(lookup.at(8, 8), 'west', lookup.at(8, 9)), false, '路段中间不得横穿到对向车道');
  assert.equal(allowsLaneMove(lookup.at(8, 8), 'south', lookup.at(9, 8)), false, '不得沿车道逆行');
  assert.equal(allowsLaneMove(lookup.at(8, 9), 'north', lookup.at(7, 9)), false, '不得沿车道逆行');

  // 双排东西向（沿 y 轴）大道：x=8 北侧向西，x=9 南侧向东
  const g2 = makeGrid(size);
  for (let y = 2; y <= 13; y++) { setType(g2, 8, y, 'road'); setType(g2, 9, y, 'road'); }
  assert.deepEqual(flowDirsAt(g2, size, 8, 8), ['west'], 'EW 双排大道北侧（左列）车道应向西');
  assert.deepEqual(flowDirsAt(g2, size, 9, 8), ['east'], 'EW 双排大道南侧（右列）车道应向东');

  // 单格普通道路保持双向
  const g3 = makeGrid(size);
  for (let x = 2; x <= 13; x++) setType(g3, x, 5, 'road');
  assert.equal(getLaneFlowInfo(g3, size, 8, 5).dir, null, '单格普通道路不限制方向');
  assert.deepEqual(getVehicleDirectionOptions(g3, size, 8, 5).sort(), ['north', 'south'].sort());

  // 三排：正中一格横跨中央隔离带，两个方向共用；两侧单向
  const g4 = makeGrid(size);
  for (let x = 2; x <= 13; x++) for (let y = 7; y <= 9; y++) setType(g4, x, y, 'road');
  assert.deepEqual(flowDirsAt(g4, size, 8, 7), ['north']);
  assert.deepEqual(flowDirsAt(g4, size, 8, 8), ['north', 'south'], '三排正中格双向共用');
  assert.equal(getLaneFlowInfo(g4, size, 8, 8).dir, null);
  assert.deepEqual(flowDirsAt(g4, size, 8, 9), ['south']);

  // 四排：隔离带在中间两格分界线上，两半各自单向（内侧车道也有箭头）
  const g5 = makeGrid(size);
  for (let x = 2; x <= 13; x++) for (let y = 6; y <= 9; y++) setType(g5, x, y, 'road');
  assert.deepEqual(flowDirsAt(g5, size, 8, 6), ['north']);
  assert.deepEqual(flowDirsAt(g5, size, 8, 7), ['north'], '四排内侧车道也应单向北');
  assert.deepEqual(flowDirsAt(g5, size, 8, 8), ['south'], '四排内侧车道也应单向南');
  assert.deepEqual(flowDirsAt(g5, size, 8, 9), ['south']);
  assert.deepEqual(getVehicleDirectionOptions(g5, size, 8, 7), ['north']);
  assert.deepEqual(getVehicleDirectionOptions(g5, size, 8, 8), ['south']);

  // 单行道：一段沿 y 轴的单行道，默认向东，全部 flipped 后向西；车辆只能顺行
  const g6 = makeGrid(size);
  for (let y = 2; y <= 13; y++) setType(g6, 5, y, 'road_oneway');
  assert.equal(getLaneFlowInfo(g6, size, 5, 8).dir, 'east');
  assert.deepEqual(getVehicleDirectionOptions(g6, size, 5, 8), ['east'], '单行道只能顺行（向东）');
  assert.deepEqual(flowDirsAt(g6, size, 5, 8), ['east']);
  const g7 = makeGrid(size);
  for (let y = 2; y <= 13; y++) setType(g7, 5, y, 'road_oneway', { flipped: true });
  assert.equal(getLaneFlowInfo(g7, size, 5, 8).dir, 'west');
  assert.deepEqual(getVehicleDirectionOptions(g7, size, 5, 8), ['west'], '翻转后的单行道向西');
  assert.deepEqual(flowDirsAt(g7, size, 5, 8), ['west']);
}

// 自由路贴近网格路时，栅格占位不能改变网格路的并道或单行方向。
{
  const size = 20;
  const grid = makeGrid(size);
  for (let y = 2; y <= 17; y++) setType(grid, 8, y, 'road');
  const result = commitFreeRoad({ grid, gridSize: size } as GameState, { ax: 6, ay: 3, bx: 8, by: 15 });
  assert.ok(result.ok);
  const roads = result.state.grid;
  assert.ok(roads[8][7].roadEdgeId);
  for (const x of [7, 8]) {
    const info = analyzeMergedRoad(roads, size, x, 8);
    assert.equal(info.type, 'single', '自由路与普通道路不应合并成大道');
    assert.equal(Object.values(info.parallelPartners).some(Boolean), false);
    assert.equal(getLaneFlowInfo(roads, size, x, 8).dir, null);
  }

  for (const flipped of [false, true]) {
    const oneWay = makeGrid(size);
    for (let y = 2; y <= 17; y++) setType(oneWay, 8, y, 'road_oneway', { flipped });
    const joined = commitFreeRoad({ grid: oneWay, gridSize: size } as GameState, { ax: 3, ay: 8, bx: 8, by: 8 });
    assert.ok(joined.ok);
    const dir = flipped ? 'west' : 'east';
    const g = joined.state.grid;
    assert.equal(getOneWayDirection(g, size, 8, 8), dir, '自由支路不能改变单行道轴向');
    assert.deepEqual(getVehicleDirectionOptions(g, size, 8, flipped ? 7 : 9), [dir], '单行道不能在接入点前一格中断');
    assert.equal(getLaneFlowInfo(g, size, 8, 8).dir, dir, '路口箭头应与单行道一致');
  }
}

// ============================================================================
// 2) 路口格可转弯 / 并线，路段中间不可
// ============================================================================
{
  const size = 20;
  const g = makeGrid(size);
  // 双排大道 y=8,9（x=1..18）+ 两条横街 x=5、x=14（y=4..13），十字相交
  for (let x = 1; x <= 18; x++) { setType(g, x, 8, 'road'); setType(g, x, 9, 'road'); }
  for (const cx of [5, 14]) for (let y = 4; y <= 13; y++) setType(g, cx, y, 'road');

  const north = getLaneFlowInfo(g, size, 5, 8);
  const south = getLaneFlowInfo(g, size, 5, 9);
  assert.deepEqual(north, { dir: 'north', junction: true }, '大道东侧车道与横街相交处是路口格');
  assert.deepEqual(south, { dir: 'south', junction: true }, '大道西侧车道与横街相交处是路口格');
  assert.equal(getLaneFlowInfo(g, size, 10, 8).junction, false, '路段中间不是路口格');

  // 北向车在四向路口格：可直行（北）、右转进横街（东）、左转横穿中央线（西）；不可掉头逆行（南）
  assert.deepEqual(
    getVehicleDirectionOptions(g, size, 5, 8).sort(),
    ['east', 'north', 'west'].sort(),
    '四向路口格允许直行、右转与左转横穿'
  );
  for (let i = 0; i < 30; i++) {
    const d = pickNextDirection('north', g, size, 5, 8);
    assert.ok(d === 'north' || d === 'east' || d === 'west', `路口格下一步不得逆行，实际 ${d}`);
  }
  // 横街西行到路口：可并入北向车道（右转），不可继续横穿到对向车道（未连通的横街侧）
  assert.ok(getVehicleDirectionOptions(g, size, 5, 7).includes('west'), '横街车可驶入大道路口格');
  assert.equal(getVehicleDirectionOptions(g, size, 5, 7).includes('east'), true, '横街本身双向');
  // 路口格内：横街车从东（5,7）驶入（5,8）后，可并入北向车道，不可逆行向南
  const lookup = createLaneFlowLookup(g, size);
  assert.equal(allowsLaneMove(lookup.at(5, 7), 'west', lookup.at(5, 8)), true, '横街车可驶入大道路口格');
  assert.equal(allowsLaneMove(lookup.at(5, 8), 'north', lookup.at(4, 8)), true, '路口格内可并入北向车道');
  assert.equal(allowsLaneMove(lookup.at(5, 8), 'south', lookup.at(6, 8)), false, '不得沿对向车道逆行');
  // 全十字路口：可横穿两条车道（5,7 → 5,8 → 5,9 → 5,10）
  assert.equal(allowsLaneMove(lookup.at(5, 8), 'west', lookup.at(5, 9)), true, '四向路口可横穿中央线');
  assert.equal(allowsLaneMove(lookup.at(5, 9), 'west', lookup.at(5, 10)), true, '可横穿进对侧横街');
  // 路口格掉头：横街车驶入（5,9）后可掉头经（5,8）回北向车道
  assert.equal(allowsLaneMove(lookup.at(5, 9), 'north', lookup.at(5, 8)), true, '路口格允许掉头并入对向车道');
  // 路段中间（非路口格）既不能掉头也不能横穿
  assert.equal(allowsLaneMove(lookup.at(10, 8), 'south', lookup.at(11, 8)), false, '路段中间不得掉头');
  assert.equal(allowsLaneMove(lookup.at(10, 8), 'west', lookup.at(10, 9)), false, '路段中间不得横穿');

  // 路边车行门道（地库入口）：车道格视作有开口，可右转驶入；驶出后可右转并入车道
  setType(g, 7, 7, 'garage_entrance', { orientation: 1 });
  setType(g, 7, 6, 'road'); // 门道后面的小区路（门道不是死胡同，才允许驶入）
  assert.equal(getLaneFlowInfo(g, size, 7, 8).junction, true, '门道旁的车道格应可右转进出');
  assert.deepEqual(getVehicleDirectionOptions(g, size, 7, 8).sort(), ['east', 'north'].sort(), '门道口只能直行或右转，不能左转横穿');
  const gateLookup = createLaneFlowLookup(g, size);
  assert.equal(allowsLaneMove(gateLookup.at(7, 7), 'west', gateLookup.at(7, 8)), true, '门道驶出可并入同向车道');
  assert.equal(allowsLaneMove(gateLookup.at(7, 7), 'west', gateLookup.at(7, 9)), false, '门道驶出不能直接横穿到对向车道');
}

// ============================================================================
// 3) 机动车寻路遵守车道规则（居民自驾 / 货车 / 出城 / 停车都走这里）
// ============================================================================
{
  const size = 20;
  const g = makeGrid(size);
  // 大道横贯地图（两端接地图边界，可出城 / 进城）；两条横街 x=5、x=14 与大道十字相交
  for (let x = 0; x < size; x++) { setType(g, x, 8, 'road'); setType(g, x, 9, 'road'); }
  for (const cx of [5, 14]) for (let y = 4; y <= 13; y++) setType(g, cx, y, 'road');

  // 几何寻路（行人 / 旧行为）会沿西侧车道直接向北逆行
  const geo = findPathOnRoads(g, size, 12, 9, 8, 8);
  assert.ok(geo && geo.length > 0);
  // 机动车寻路：西侧车道只能向南，必须到路口（14,9）掉头后走东侧车道向北
  const car = findPathOnRoads(g, size, 12, 9, 8, 8, false, true);
  assert.ok(car, '机动车应能经路口绕行到达对侧车道');
  assert.deepEqual(car![1], { x: 13, y: 9 }, '西侧车道先顺行向南');
  assert.deepEqual(car![car!.length - 1], { x: 8, y: 8 });
  assertPathObeysLaneRules(g, size, car!, '居民自驾寻路');

  // 目标就在同侧车道北边：不能直上，必须绕路口掉头回来
  const around = findPathOnRoads(g, size, 12, 9, 8, 9, false, true);
  assert.ok(around && around.length > 2, '同侧逆向目标应绕路口掉头');
  assertPathObeysLaneRules(g, size, around!, '同侧逆向目标');
  assert.deepEqual(around![around!.length - 1], { x: 8, y: 9 });

  // 出城路线：只从顺行朝城外的边界格出城，全程不逆行
  const exit = findCarExitPath(g, size, 12, 8);
  assert.ok(exit, '应有出城路线');
  assertPathObeysLaneRules(g, size, exit!, '出城路线');
  const exitEnd = exit![exit!.length - 1];
  const endFlow = getLaneFlowInfo(g, size, exitEnd.x, exitEnd.y).dir;
  const outwardDirs: CarDirection[] = (['north', 'south', 'east', 'west'] as CarDirection[])
    .filter(d => {
      const step = ROAD_DIRECTION_OFFSETS[d];
      const nx = exitEnd.x + step.dx;
      const ny = exitEnd.y + step.dy;
      return nx < 0 || ny < 0 || nx >= size || ny >= size;
    });
  assert.ok(endFlow === null || outwardDirs.includes(endFlow), '出城终点格应顺行朝城外');

  // 单行道上机动车只能顺行；行人寻路（不带 laneFlow）不受单行道限制
  const one = makeGrid(size);
  for (let x = 2; x <= 15; x++) setType(one, x, 5, 'road_oneway');
  assert.equal(findPathOnRoads(one, size, 6, 5, 12, 5, false, true), null, '单行道上不可逆行（默认向北）');
  const forward = findPathOnRoads(one, size, 12, 5, 6, 5, false, true);
  assert.ok(forward && forward.length === 7, '单行道上顺行可达');
}

// ============================================================================
// 4) 真实车辆更新循环：过境车、居民车、货车全程不逆行
// ============================================================================
{
  const size = 20;
  const g = makeGrid(size);
  for (let x = 0; x < size; x++) { setType(g, x, 8, 'road'); setType(g, x, 9, 'road'); }
  for (const cx of [5, 14]) for (let y = 4; y <= 13; y++) setType(g, cx, y, 'road');

  const ref = <T>(current: T) => ({ current });
  const refs: VehicleSystemRefs = {
    carsRef: ref<Car[]>([]), carIdRef: ref(0), carSpawnTimerRef: ref(0),
    busesRef: ref([]), busIdRef: ref(0), busSpawnTimerRef: ref(0),
    emergencyVehiclesRef: ref([]), emergencyVehicleIdRef: ref(0), emergencyDispatchTimerRef: ref(0),
    activeCrimeIncidentsRef: ref(new Map()), crimeSpawnTimerRef: ref(0),
    activeAccidentsRef: ref(new Map()), accidentSpawnTimerRef: ref(0), truckSpawnTimerRef: ref(999),
    pedestriansRef: ref([]), pedestrianIdRef: ref(0), pedestrianSpawnTimerRef: ref(999),
    trafficLightTimerRef: ref(0), trainsRef: ref([]),
  };
  const state: VehicleSystemState = {
    worldStateRef: ref({
      grid: g, gridSize: size, speed: 1,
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
  renderToStaticMarkup(createElement(VehicleTest, { capture: (cb: VehicleCallbacks) => { vehicles = cb; } }));

  // 固定随机种子，保证测试可复现
  const random = Math.random;
  let seed = 20261231;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const seenIds = new Set<number>();
  const turnedToCrossStreet = new Set<string>();
  let violations = 0;
  let framesWithCars = 0;
  let junctionTurnFrames = 0;
  const opposite: Record<CarDirection, CarDirection> = { north: 'south', south: 'north', east: 'west', west: 'east' };
  try {
    for (let frame = 0; frame < 1800; frame++) {
      vehicles.updateCars(0.1);
      refs.trafficLightTimerRef.current += 0.1;
      if (refs.carsRef.current.length > 0) framesWithCars++;
      for (const car of refs.carsRef.current) {
        seenIds.add(car.id);
        if (car.tileX === 5 || car.tileX === 14) {
          if (car.tileY < 8 || car.tileY > 9) turnedToCrossStreet.add(`${car.id}`);
        }
        const flow = getLaneFlowInfo(g, size, car.tileX, car.tileY);
        if (!flow.dir) continue;
        if (!flow.junction) {
          // 路段中间：车头必须与车道箭头一致
          if (car.direction !== flow.dir) violations++;
        } else if (car.direction === opposite[flow.dir]) {
          // 路口格：允许转弯 / 并线 / 掉头，但不能长时间骑在逆行方向上
          junctionTurnFrames++;
          if (car.progress > 0.5) violations++;
        }
      }
    }
  } finally {
    Math.random = random;
  }
  assert.ok(framesWithCars > 100, '车辆更新循环应持续有车流');
  assert.ok(seenIds.size >= 8, `应有多辆过境车生成，实际 ${seenIds.size}`);
  assert.equal(violations, 0, '过境车全程不得沿箭头逆行（路段中间车头必须与箭头一致）');
  assert.ok(turnedToCrossStreet.size > 0, '应有车辆在路口转入横街');
  console.log(`  · 车道规则仿真：${seenIds.size} 辆车、${framesWithCars} 帧有车流、路口转弯 ${junctionTurnFrames} 次，0 次逆行`);

  // 出城车辆：到终点后朝城外驶出并自然离场
  for (const car of refs.carsRef.current) {
    const flow = getLaneFlowInfo(g, size, car.tileX, car.tileY);
    if (flow.dir && !flow.junction) assert.equal(car.direction, flow.dir, '离场前车头仍需与箭头一致');
  }
}

// ============================================================================
// 5) 公交线路：规划出的环线每一步都符合车道规则
// ============================================================================
{
  const size = 20;
  const g = makeGrid(size);
  for (let x = 0; x < size; x++) { setType(g, x, 8, 'road'); setType(g, x, 9, 'road'); }
  for (const cx of [5, 14]) for (let y = 4; y <= 13; y++) setType(g, cx, y, 'road');
  // 总站（2×2）与两个站牌都落在西侧南行车道下游，环线可全程顺行
  setType(g, 8, 11, 'bus_terminal'); setType(g, 9, 11, 'bus_terminal');
  setType(g, 8, 12, 'bus_terminal'); setType(g, 9, 12, 'bus_terminal');
  setType(g, 9, 10, 'bus_stop');
  setType(g, 13, 10, 'bus_stop');

  const lines = planBusLines(g, size);
  assert.ok(lines.length >= 1, '双排大道 + 路口小镇应能规划出公交线');
  for (const line of lines) {
    assertPathObeysLaneRules(g, size, line.path, `公交线路 ${line.name}`);
    const last = line.path[line.path.length - 1];
    assert.deepEqual(last, line.path[0], '线路应闭合回总站');
  }
  // findRoadPath 不会为公交规划逆行路线
  assert.equal(findRoadPath(g, size, 2, 8, 8, 8), null, '北行车道只能继续向北，不可逆行向南去 x=8');
  const north = findRoadPath(g, size, 8, 8, 2, 8);
  assert.ok(north && north.length === 7, '北行车道顺行可达');
  assertPathObeysLaneRules(g, size, north!, 'findRoadPath 北行');
  const south = findRoadPath(g, size, 8, 9, 12, 9);
  assert.ok(south && south.length === 5, '南行车道顺行可达');
  assertPathObeysLaneRules(g, size, south!, 'findRoadPath 南行');
}

// ============================================================================
// 6) 居民自驾（城市生活调度）：双排大道沿线居民照常出行，且全程不逆行
// ============================================================================
{
  const size = 20;
  const g = makeGrid(size);
  for (let x = 0; x < size; x++) { setType(g, x, 8, 'road'); setType(g, x, 9, 'road'); }
  for (const cx of [5, 14]) for (let y = 3; y <= 14; y++) setType(g, cx, y, 'road');
  // 住宅在大道东侧（北行车道一侧），岗位在西侧（南行车道一侧），都需要经路口顺行到达
  for (const x of [7, 8, 9, 10, 11, 12, 13]) setType(g, x, 7, 'house_small', { population: 20 });
  for (const x of [6, 8, 9, 11, 12, 13]) setType(g, x, 10, x % 2 === 0 ? 'office_low' : 'shop_small', { jobs: 40 });

  const ref = <T>(current: T) => ({ current });
  const worldRef = ref({
    grid: g, gridSize: size, speed: 1,
    clock: computeClock(2026, 1, 7, 32), // 工作日 08:00
    roadStates: null, parking: null,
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
  const trafficLightTimerRef = ref(0);
  const vehicleRefs: VehicleSystemRefs = {
    carsRef, carIdRef, carSpawnTimerRef: ref(999),
    busesRef, busIdRef, busSpawnTimerRef: ref(999),
    emergencyVehiclesRef: ref([]), emergencyVehicleIdRef: ref(0), emergencyDispatchTimerRef: ref(999),
    activeCrimeIncidentsRef: ref(new Map()), crimeSpawnTimerRef: ref(999),
    activeAccidentsRef: ref(new Map()), accidentSpawnTimerRef: ref(999), truckSpawnTimerRef: ref(999),
    pedestriansRef, pedestrianIdRef, pedestrianSpawnTimerRef: ref(999),
    trafficLightTimerRef, trainsRef: ref([]),
  };
  const worldStateRef = worldRef as unknown as VehicleSystemState['worldStateRef'];
  const vehicleState: VehicleSystemState = {
    worldStateRef,
    gridVersionRef,
    cachedRoadTileCountRef: ref({ count: 0, gridVersion: -1 }),
    cachedIntersectionMapRef: ref({ map: new Map(), gridVersion: -1 }),
    state: { services: { police: [] }, stats: { population: 140 } },
    isMobile: false,
  };
  type CityLifeCallbacks = ReturnType<typeof useCityLife>;
  type VehicleCallbacks = ReturnType<typeof useVehicleSystems>;
  function Harness({ capture }: { capture: (v: { cityLife: CityLifeCallbacks; vehicles: VehicleCallbacks }) => void }) {
    const cityLife = useCityLife({
      worldStateRef,
      gridVersionRef: gridVersionRef as never,
      pedestriansRef: pedestriansRef as never,
      pedestrianIdRef: pedestrianIdRef as never,
      carsRef: carsRef as never,
      carIdRef: carIdRef as never,
      nonMotorizedVehiclesRef: nonMotorizedVehiclesRef as never,
      nonMotorizedIdRef: nonMotorizedIdRef as never,
      busesRef: busesRef as never,
      trainsRef: vehicleRefs.trainsRef as never,
    }, { isMobile: false });
    const vehicles = useVehicleSystems(vehicleRefs, vehicleState);
    capture({ cityLife, vehicles });
    return null;
  }
  let harness!: { cityLife: CityLifeCallbacks; vehicles: VehicleCallbacks };
  renderToStaticMarkup(createElement(Harness, { capture: (h: typeof harness) => { harness = h; } }));

  const random = Math.random;
  let seed = 777;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const driverIds = new Set<number>();
  const arrivedDriverIds = new Set<number>();
  const opposite: Record<CarDirection, CarDirection> = { north: 'south', south: 'north', east: 'west', west: 'east' };
  let violations = 0;
  let maxProgress = 0;
  try {
    for (let step = 0; step < 4500; step++) {
      const simHour = Math.min(20, 8 + Math.floor(step / 450));
      worldRef.current.clock = computeClock(2026, 1, 7, simHour * 4);
      harness.cityLife.updateCityLife(0.1);
      trafficLightTimerRef.current += 0.1;
      harness.vehicles.updateCars(0.1);
      for (const car of carsRef.current) {
        if (!car.driver) continue;
        driverIds.add(car.id);
        if (car.driver.arrived) arrivedDriverIds.add(car.id);
        maxProgress = Math.max(maxProgress, car.progress);
        const flow = getLaneFlowInfo(g, size, car.tileX, car.tileY);
        if (!flow.dir) continue;
        if (!flow.junction) {
          if (car.direction !== flow.dir) violations++;
        } else if (car.direction === opposite[flow.dir] && car.progress > 0.5) {
          violations++;
        }
      }
    }
  } finally {
    Math.random = random;
  }
  assert.ok(driverIds.size >= 3, `大道沿线居民应能自驾出行，实际 ${driverIds.size} 辆`);
  assert.ok(arrivedDriverIds.size >= 1, '应有居民自驾到达目的地');
  assert.equal(violations, 0, '居民自驾全程不得沿箭头逆行');
  console.log(`  · 居民自驾：${driverIds.size} 辆出发、${arrivedDriverIds.size} 辆到达，0 次逆行`);
}

console.log('✓ 车道规则：箭头与车流一致、禁止逆行、路口转弯并线、出城与公交全程顺行');
