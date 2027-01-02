import assert from 'node:assert/strict';
import './test-vehicle-visits';
import './test-civic-visits';
import type { BuildingType, Tile } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import { buildCityIndex } from '@/components/game/cityLife/cityIndex';
import { chooseMode } from '@/components/game/cityLife/tripPlanner';
import { createCityLifeRuntime, stepCityLife, type CityLifeDeps } from '@/components/game/cityLife/engine';
import { visitPhase } from '@/components/game/cityLife/visit';
import { buildingEntrance, interiorPose, type PortalPoint } from '@/components/game/entrances';
import { createPedestrian, updatePedestrianState } from '@/components/game/pedestrianSystem';
import { followSubject, selectable } from '@/components/game/follow/targets';
import { roadPose } from '@/components/game/roam/trafficPose';
import type { Pedestrian, TravelerAppearance } from '@/components/game/types';

const size = 10;
const ref = <T>(current: T) => ({ current });
const step = .05;

function roadGrid(size: number): Tile[][] {
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x): Tile => ({
    x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    building: {
      type: y === 5 ? 'road' : 'grass', level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
    },
  })));
}

/** 足够近的两个门口，必定步行。道路沿门前铺满，避免把对角线误认作入口。 */
function street(type: BuildingType): CityLifeDeps {
  const grid = roadGrid(size);
  Object.assign(grid[4][2].building, { type: 'house_small', population: 3 });
  Object.assign(grid[5 - getBuildingSize(type).height][4].building, { type, jobs: 12 });
  return {
    worldStateRef: ref({ grid, gridSize: size, speed: 1,
      roadStates: null, parking: null }),
    gridVersionRef: ref(1), pedestriansRef: ref([]), pedestrianIdRef: ref(1), carsRef: ref([]), carIdRef: ref(1),
    nonMotorizedVehiclesRef: ref([]), nonMotorizedIdRef: ref(1), busesRef: ref([]), trainsRef: ref([]), isMobile: false,
  };
}

function appearance(p: Pedestrian): TravelerAppearance {
  const { skinColor, shirtColor, pantsColor, hasHat, hatColor, hasBag, hasDog } = p;
  return { skinColor, shirtColor, pantsColor, hasHat, hatColor, hasBag, hasDog };
}

function run(type: BuildingType, expected: string[], transfer = false) {
  const deps = street(type);
  const runtime = createCityLifeRuntime();
  const grid = deps.worldStateRef.current.grid;
  if (transfer) {
    runtime.tripAccumulator = 0;
    runtime.nextJourneyId = 2;
    deps.busesRef.current.push({
      id: 8, tileX: 3, tileY: 5, direction: 'south', progress: 0, speed: .1, age: 0, maxAge: 999,
      color: '#ffffff', laneOffset: 4, path: [{ x: 3, y: 5 }], pathIndex: 0, stopTimer: 2, stops: [],
      riders: [{
        journeyId: 1, alightX: 3, alightY: 5, destX: 4, destY: 5 - getBuildingSize(type).height,
        destType: 'commercial', homeX: 2, homeY: 4, leg: 'outbound',
        purpose: type === 'hospital' ? 'medical' : 'shop', pocketed: true,
      }],
    });
  }
  stepCityLife(deps, runtime, step);
  const first = deps.pedestriansRef.current[0];
  assert.ok(first?.journey);
  assert.equal(first.state, transfer ? 'alighting_transit' : 'exiting_door');
  const initialLook = appearance(first);
  const home = buildingEntrance(grid, 2, 4)!;
  const site = runtime.index!.jobs[0];
  const place = buildingEntrance(grid, site.x, site.y)!;
  assert.deepEqual(runtime.index!.homes[0].door, home.access);
  assert.deepEqual(site.door, place.access);
  assert.equal(runtime.index!.shops.length, place.kind === 'office' || place.civic ? 0 : 1);
  const stages: string[] = [];
  const actions = new Set<string>();
  const rides = new Set<string>();
  const opened = new Set<string>();
  let prev: PortalPoint | undefined;
  let progress = 0;
  let checkedPause = false;
  let checkedPending = false;
  let finished = false;
  for (let frame = 0; frame < 6000; frame++) {
    const peds = deps.pedestriansRef.current;
    assert.equal(peds.length, 1, '一趟出行的每一帧必须恰好有一个人');
    const ped = peds[0];
    if (!transfer) assert.equal(ped, first);
    assert.equal(ped.journey?.journeyId, 1);
    assert.equal(ped.shirtColor, initialLook.shirtColor);
    const visit = visitPhase(ped);
    const road = roadPose(ped, grid, undefined, 'ped');
    const pose = interiorPose(ped, grid, road);
    const current = pose ?? road;
    if (prev) {
      const gap = Math.hypot(current.x - prev.x, current.z - prev.z, current.lift - prev.lift);
      assert.ok(gap < .04, `${type} ${ped.state} 出现位置跳变 ${gap}`);
    } else if (!transfer) {
      assert.ok(pose?.inside);
      assert.ok(Math.hypot(pose.x - home.inside.x, pose.z - home.inside.z) < 1e-6);
    }
    prev = current;
    if (visit) {
      assert.ok(pose);
      const key = pose.entrance.kind + '/' + visit.phase;
      if (stages.at(-1) !== key) { stages.push(key); progress = 0; }
      assert.ok(visit.progress >= progress && visit.progress <= 1, '同一段进度不可倒退或越界');
      progress = visit.progress;
      if (pose.open > .95) opened.add(key);
      if (visit.phase === 'inside') {
        assert.equal(ped.visitSlot, 0);
        assert.ok(pose.inside);
        const visitor = { kind: 'ped' as const, id: ped.id, entity: ped };
        assert.equal(selectable(visitor), false, '不能从室外隔墙点选室内市民');
        assert.equal(followSubject(visitor, grid), visitor, '已跟随的市民进门后仍可继续跟随');
        if (pose.elevator?.phase === 'riding') {
          assert.ok(!pose.moving && !pose.seated);
          rides.add(pose.elevator.toFloor > pose.elevator.fromFloor ? 'up' : 'down');
        }
        if (!pose.moving && !pose.elevator) actions.add(pose.activity);
        if (!checkedPause && progress > .25) {
          assert.ok(updatePedestrianState(ped, 4, 0, grid, size, peds));
          assert.equal(ped.activityProgress, progress);
          checkedPause = true;
        }
        if (transfer && !checkedPending && progress > .5) {
          assert.equal(runtime.pending[0].visitor, ped);
          runtime.gameTime = runtime.pending[0].at + 2;
          checkedPending = true;
        }
      }
    }
    if (!updatePedestrianState(ped, step, 1, grid, size, peds)) {
      assert.ok(pose?.inside && pose.entrance.kind === 'home', '回到住宅内才结束出行');
      assert.equal(ped.journey?.leg, 'inbound');
      assert.equal(ped.journey?.walkTo, 'home');
      assert.deepEqual(appearance(ped), { ...initialLook,
        hasBag: expected.includes('checkout') || expected.includes('study') || initialLook.hasBag });
      finished = true;
      break;
    }
    runtime.tripAccumulator = 0;
    stepCityLife(deps, runtime, step);
  }
  const venue = place.kind;
  const sequence = [...(transfer ? [] : ['home/exit']), venue + '/enter', venue + '/inside', venue + '/exit', 'home/enter'];
  assert.deepEqual(stages, sequence);
  assert.deepEqual([...opened], sequence.filter(s => !s.endsWith('/inside')));
  assert.deepEqual([...actions], expected);
  if (place.kind === 'office') assert.deepEqual([...rides], ['up', 'down']);
  assert.ok(finished && checkedPause);
  assert.equal(checkedPending, transfer);
  assert.equal(runtime.pending.length, 0);
  assert.equal(deps.carsRef.current.length + deps.nonMotorizedVehiclesRef.current.length, 0);
}

const random = Math.random;
try {
  Math.random = () => .96;
  run('shop_small', ['browse', 'queue', 'checkout']);
  run('corner_bistro', ['dine']);
  run('office_low', ['work']);
  run('finance_tower', ['work']);
  run('shop_small', ['browse', 'queue', 'checkout'], true);
  run('primary_school', ['study']);
  run('hospital', ['register', 'waiting']);
  run('hospital', ['register', 'waiting'], true);
  run('public_library', ['read']);
  Math.random = () => .2;
  run('shop_small', ['work']);
} finally {
  Math.random = random;
}
console.log('✓ 住宅出发、购物排队结账、餐厅就餐、办公室与店员工作、换乘后同一身份离店回家');

{
  const grid = street('shop_small').worldStateRef.current.grid;
  for (const [x, y] of [[4, 3], [3, 4], [5, 4], [4, 5]]) grid[y][x].building.type = 'house_small';
  const index = buildCityIndex({ grid, gridSize: size, version: 1 });
  assert.equal(index.shops[0].door, null);
  assert.equal(buildingEntrance(grid, 4, 4), null);
}
console.log('✓ 建筑四周被挡住时不能从对角线路口穿墙进入');

{
  const grid = street('shop_small').worldStateRef.current.grid;
  grid[4][3].building.type = 'shop_small';
  const people: Pedestrian[] = [];
  const enter = (x: number) => {
    const p = createPedestrian(people.length + 1, 2, 4, x, 4, 'commercial', [{ x, y: 5 }], 0, 'south');
    people.push(p);
    p.state = 'entering_building';
    p.activity = 'shopping';
    p.activityDuration = 10;
    assert.ok(updatePedestrianState(p, 2, 1, grid, size, people));
    return p;
  };
  const a = enter(4);
  const b = enter(4);
  assert.deepEqual([a.visitSlot, b.visitSlot, enter(3).visitSlot], [0, 1, 0]);
  a.activityProgress = b.activityProgress = .25;
  const first = interiorPose(a, grid)!;
  const second = interiorPose(b, grid)!;
  assert.ok(Math.hypot(first.x - second.x, first.z - second.z) > .04, '同时浏览时，不能重叠在同一位置');
  assert.ok(updatePedestrianState(a, 10, 1, grid, size, people));
  assert.equal(a.visitSlot, undefined);
  assert.ok(updatePedestrianState(b, 1, 1, grid, size, people));
  assert.deepEqual([b.visitSlot, enter(4).visitSlot, enter(4).visitSlot], [1, 0, 2]);
  assert.deepEqual(interiorPose(b, grid), second);
}
console.log('✓ 同楼访客座位固定，离店后优先复用最小空号，不影响其他楼');

// 两条平行街相距仅 3 格；即使站牌、车站和楼门都在接驳半径内，也必须真能走过去。
for (const mode of ['bus', 'metro', 'feeder'] as const) {
  const gridSize = 35;
  const grid = roadGrid(gridSize);
  const put = (x: number, y: number, type: BuildingType, population = 0, jobs = 0) =>
    Object.assign(grid[y][x].building, { type, population, jobs });
  put(3, 4, 'house_small', 3);
  put(30, 9, 'shop_small', 0, 10);
  for (let x = 0; x < gridSize; x++) put(x, 8, 'road');
  const crossing = mode === 'feeder' ? 16 : 30;
  if (mode !== 'metro') {
    put(0, 3, 'bus_terminal');
    put(4, 4, 'bus_stop');
    put(crossing, 4, 'bus_stop');
  }
  if (mode !== 'bus') {
    const x0 = mode === 'feeder' ? 16 : 5;
    const y = mode === 'feeder' ? 9 : 4;
    put(x0, y, 'subway_station');
    put(29, y, 'subway_station');
    for (let x = x0 + 1; x < 29; x++) grid[y][x].hasSubway = true;
  }
  const choose = (version: number) => {
    const index = buildCityIndex({ grid, gridSize, version });
    assert.equal(index.busLines.length, mode === 'metro' ? 0 : 1);
    assert.equal(index.railLines.length, mode === 'bus' ? 0 : 1);
    return chooseMode(index, index.homes[0], index.shops[0], 'shop',
      { hour: 12, weekend: false, weather: 'clear' }, { carAvailable: false, bikeAvailable: false, rng: () => .5 });
  };
  assert.equal(choose(1), null, mode + ' 缺少步行接驳时不能安排乘车');
  put(crossing, 6, 'road');
  put(crossing, 7, 'road');
  const connected = choose(2);
  assert.equal(connected?.mode, mode === 'bus' ? 'bus' : 'metro');
  assert.equal(!!connected?.feeder, mode === 'feeder');
  put(crossing, 7, 'grass');
  assert.equal(choose(3), null, mode + ' 路网变化后旧的可达结果应失效');
}
console.log('✓ 公交下车、地铁出站、公交换乘地铁的步行线路必须连通，修路后可恢复');
