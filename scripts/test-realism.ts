// 写实化改造自测脚本（esbuild 打包后在 Node 中运行）：
// node_modules/.bin/esbuild scripts/test-realism.ts --bundle --platform=node --format=cjs --alias:@=./src --outfile=scripts/.tmp-realism-test.cjs && node scripts/.tmp-realism-test.cjs
import './test-traffic-regressions';
import './test-vehicle-regressions';
import type { Trip } from '@/games/isocity/types/realism';
import { createInitialGameState, simulateTick, START_YEAR } from '@/lib/simulation';
import { INFINITE_MONEY } from '@/lib/money';
import { resolveRealismConfig, departureProbability, TICKS_PER_DAY, TICK_MINUTES } from '@/games/isocity/config/realism';
import { computeClock, advanceCalendarByTicks, isWeekendOrHoliday } from '@/games/isocity/realism/clock';
import { bprSpeed, runTrafficLayer } from '@/games/isocity/realism/traffic';
import { computeServiceNodes, rebuildServiceCoverage, applyUtilityRationing } from '@/games/isocity/realism/services';
import { computeUrbanLayer, computeSatisfaction, collectAccessibilityAnchors, accessibilityAt } from '@/games/isocity/realism/urban';
import { migrateGameState } from '@/games/isocity/realism/state';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { captureBlueprint, applyBlueprintToState, validateBlueprintPlacement, addBlueprint, loadBlueprints, removeBlueprint, updateBlueprintMeta, saveBlueprints, BLUEPRINTS_STORAGE_KEY } from '@/games/isocity/blueprints';
import { bindFreeBuildings, freeBuildings, siteTile } from '@/games/isocity/freeBuildings';
import {
  runParkingLayer,
  buildingParkingDemand,
  jobParkingProfile,
  shopParkingProfile,
  homeParkingProfile,
  residentialSelfShare,
  normalizeParkingState,
  createInitialParkingState,
} from '@/games/isocity/realism/parking';
import { PARKING_BUILDING_TYPES, PARKING_SPECS, getParkingCapacity } from '@/games/isocity/types/parking';
import { LANDMARK_DEFINITIONS } from '@/games/isocity/types/landmarks';
import {
  applyCrimeOutcomes,
  clearCrimeOutcomes,
  crimeActivityBias,
  crimeTimeOfDayFactor,
  drainCrimeOutcomes,
  isPoliceStationOperational,
  policeSceneSeconds,
  reportCrimeOutcome,
} from '@/games/isocity/realism/crimeWatch';
import {
  ambientPedestrianFactor,
  ambientVehicleFactor,
  segmentSpeedRatio,
} from '@/games/isocity/realism/ambient';
import {
  accidentSceneSeconds,
  accidentSpawnChance,
  applyAccidentOutcomes,
  drainAccidentOutcomes,
  reportAccidentOutcome,
  clearAccidentOutcomes,
} from '@/games/isocity/realism/accidents';
import { randomFireIgniteChance } from '@/games/isocity/realism/fireCombat';
import { windVector } from '@/games/isocity/realism/services';
import { speedMultiplierFor } from '@/components/game/speedMultiplier';
import { approachCount } from '@/lib/simulation';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean, extra?: unknown) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.log(`  ✗ ${name}`, extra ?? '');
  }
}
function approx(a: number, b: number, eps = 0.01) {
  return Math.abs(a - b) <= eps;
}

function makeTile(type: string, extra: any = {}) {
  return {
    x: 0, y: 0, zone: 'none',
    building: {
      type, level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 10, constructionProgress: 100, abandoned: false,
    },
    landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    ...extra,
  };
}

function makeGrid(size: number, filler = 'grass') {
  const grid: any[] = [];
  for (let y = 0; y < size; y++) {
    const row: any[] = [];
    for (let x = 0; x < size; x++) {
      const t = makeTile(filler);
      t.x = x; t.y = y;
      row.push(t);
    }
    grid.push(row);
  }
  return grid;
}

console.log('1) 时钟与日历');
{
  const { speedIntervalMs } = resolveRealismConfig();
  for (const speed of [1, 2, 3] as const) {
    const daySeconds = speedIntervalMs[speed] * TICKS_PER_DAY / 1000;
    const expected = 192 / (2 ** (speed - 1));
    check(`速度 ${speed} 档每昼夜 ${expected} 秒`, daySeconds === expected, daySeconds);
  }
  const s0 = createInitialGameState(50, 'ClockTown');
  check('初始正午 12:00（tick=48）', s0.hour === 12 && s0.clock.minute === 0 && s0.tick === 48);
  let s = s0;
  for (let i = 0; i < TICKS_PER_DAY; i++) s = simulateTick(s);
  check('运行 96 tick 后日期 +1 日', s.day === 2 && s.month === 1);
  check('运行 96 tick 后 hour 回到 12', s.hour === 12 && s.clock.hour === 12);
  check('资金不变量 stats.money === INFINITE_MONEY', s.stats.money === INFINITE_MONEY);
  // 跨月 / 跨年
  const adv = advanceCalendarByTicks(2026, 12, 30, 48, 96);
  check('跨年推进：2026-12-30 +1 日 → 2027-01-01', adv.year === 2027 && adv.month === 1 && adv.day === 1);
  const cW = computeClock(2027, 1, 1, 96, 'clear');
  check('时钟派生：冬季/整点 0:00', cW.season === 'winter' && cW.hour === 0 && cW.minute === 0);
  const cDay = computeClock(2026, 7, 1, 60, 'clear');
  check('时钟派生：夏季 15:00', cDay.season === 'summer' && cDay.hour === 15);
}

console.log('2) 作息曲线与 OD');
{
  const peak = departureProbability(8, 'weekday');
  const night = departureProbability(3, 'weekday');
  const evening = departureProbability(18, 'weekday');
  check('工作日 7–9 与 17–19 出行显著高于 2–5', peak > night * 5 && evening > night * 5, { peak, evening, night });
  check('周末曲线与工作日不同', departureProbability(8, 'weekend') !== departureProbability(8, 'weekday'));
  const weekday = computeClock(2026, 1, 7, 32, 'clear'); // 2026-01-07 周三 8:00
  const saturday = computeClock(2026, 1, 10, 32, 'clear'); // 周六
  check('工作日/周末判定', !isWeekendOrHoliday(weekday) && isWeekendOrHoliday(saturday), { weekday: weekday.dayOfWeek, sat: saturday.dayOfWeek });
}

console.log('3) BPR 拥堵公式');
{
  const cfg = resolveRealismConfig({ intensity: 'realistic' });
  const v1 = bprSpeed(1.0, 20, 20, cfg);
  const v2 = bprSpeed(1.0, 30, 20, cfg);
  check('q=q_cap → 0.87 v_free', approx(v1, 1 / 1.15, 0.002), v1);
  check('q=1.5q_cap → 0.57 v_free', approx(v2, 1 / (1 + 0.15 * 1.5 ** 4), 0.002), v2);
  const vCap = bprSpeed(10, 9999, 20, cfg);
  check('流量超 2.5×q_cap 时速度 ≥ 0.15 v_free', vCap >= 10 * 0.15 - 1e-9, vCap);
}

console.log('4) 沿路等时圈 / 水域隔断 / 容量 η');
{
  const size = 12;
  const grid = makeGrid(size);
  // 河道 x=6（除桥位）
  for (let y = 0; y < size; y++) grid[y][6] = makeTile('water');
  // 横向道路 y=1
  for (let x = 0; x < size; x++) if (x !== 6) grid[1][x] = makeTile('road');
  // 消防站 (2,0)，住宅 (3,0) 同侧；住宅 (8,0) 对岸
  grid[0][2] = makeTile('fire_station');
  grid[0][3] = makeTile('house_small', { building: { ...makeTile('house_small').building, population: 12000 } });
  grid[0][8] = makeTile('house_small', { building: { ...makeTile('house_small').building, population: 300 } });
  const cfg = resolveRealismConfig();
  const clock = computeClock(2026, 1, 5, 48);
  const nodesNoBridge = computeServiceNodes(grid, size, {}, clock, cfg);
  const fire = nodesNoBridge[0];
  check('无桥时对岸住宅未被覆盖（covered=false）', !(fire.etaCache as Map<string, number>).has('8,0'), [...(fire.etaCache as Map<string, number>).keys()]);
  // 断路上住宅覆盖
  check('同侧住宅在等时圈内', (fire.etaCache as Map<string, number>).has('3,0'));
  // 容量 η：cap=8000, load=12000 → 0.667
  check('容量 η = min(1, 8000/12000) = 0.667', approx(fire.eta ?? 0, 8000 / 12000, 0.002), { eta: fire.eta, load: fire.load, cap: fire.capacity });

  // 补桥
  grid[1][6] = makeTile('bridge');
  const nodesBridge = computeServiceNodes(grid, size, {}, clock, cfg);
  const fire2 = nodesBridge[0];
  check('补桥后对岸住宅 covered=true', (fire2.etaCache as Map<string, number>).has('8,0'));

  // 新增同类服务点后 η 回升
  grid[0][9] = makeTile('fire_station');
  const nodesTwo = computeServiceNodes(grid, size, {}, clock, cfg);
  const fireNear = nodesTwo.find((n) => n.x === 9);
  check('新增消防站后其 η 回升', (fireNear?.eta ?? 0) > (fire2.eta ?? 0) - 1e-9 && (fireNear?.load ?? 1) < (fire2.load ?? 0), { nearLoad: fireNear?.load, oldLoad: fire2.load });

  // 覆盖矩阵：水域隔断时 (8,0) 的 fire 覆盖为 0，补桥后 > 0
  const services = {
    police: Array.from({ length: size }, () => Array(size).fill(0)),
    fire: Array.from({ length: size }, () => Array(size).fill(0)),
    health: Array.from({ length: size }, () => Array(size).fill(0)),
    education: Array.from({ length: size }, () => Array(size).fill(0)),
    power: Array.from({ length: size }, () => Array(size).fill(false)),
    water: Array.from({ length: size }, () => Array(size).fill(false)),
  };
  rebuildServiceCoverage(services as any, nodesNoBridge, size, cfg);
  const before = services.fire[0][8];
  rebuildServiceCoverage(services as any, nodesBridge, size, cfg);
  const after = services.fire[0][8];
  check('覆盖矩阵：隔断 0 → 补桥 >0', before === 0 && after > 0, { before, after });
}

console.log('5) 地价分化与满意度');
{
  const size = 20;
  const grid = makeGrid(size);
  // 中心就业集群 (10,10) jobs=200；两条道路
  grid[10][10] = makeTile('office_high', { building: { ...makeTile('office_high').building, jobs: 200 } });
  grid[10][11] = makeTile('mall', { building: { ...makeTile('mall').building, jobs: 260 } });
  grid[8][10] = makeTile('factory_medium', { building: { ...makeTile('factory_medium').building, jobs: 90, pollution: 40 } });
  grid[8][10].pollution = 40;
  const state: any = createInitialGameState(50, 'Land');
  // 扩大 state 以适配 grid：直接替换 grid/gridSize
  state.gridSize = size;
  state.grid = grid;
  const cfg = resolveRealismConfig();
  const services: any = {
    police: Array.from({ length: size }, () => Array(size).fill(50)),
    fire: Array.from({ length: size }, () => Array(size).fill(50)),
    health: Array.from({ length: size }, () => Array(size).fill(50)),
    education: Array.from({ length: size }, () => Array(size).fill(50)),
    power: Array.from({ length: size }, () => Array(size).fill(true)),
    water: Array.from({ length: size }, () => Array(size).fill(true)),
  };
  // 迭代 8 天让地价向目标收敛
  let lastUrban: any;
  for (let d = 0; d < 8; d++) {
    lastUrban = computeUrbanLayer(state, grid, size, services, {}, cfg);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const flat = y * size + x;
      state.grid[y][x].landValue = lastUrban.landValues[flat];
      grid[y][x].landValue = lastUrban.landValues[flat];
    }
  }
  const centerA = lastUrban.accessibilities[10 * size + 10];
  const farA = lastUrban.accessibilities[1 * size + 1];
  check('中心可达性 > 远郊', centerA > farA + 10, { centerA, farA });
  check('中心地价高于远郊', lastUrban.landValues[10 * size + 10] > lastUrban.landValues[1 * size + 1] + 5, { center: lastUrban.landValues[10 * size + 10], far: lastUrban.landValues[1 * size + 1] });
  // 公园/环境加分：减少污染提升地价
  const anchorList = collectAccessibilityAnchors(grid, size);
  check('可达性函数与层内一致', approx(accessibilityAt(10, 10, anchorList, cfg.accessibilityTau, cfg.minutesPerTileCar), centerA, 0.05));

  // 满意度：仅按居住人口加权，空地/水域不参与
  grid[5][5] = makeTile('house_small', { building: { ...makeTile('house_small').building, population: 100 } });
  grid[5][5].sim = { accessibility: 80, landValue: 70, noise: 10, pollution: 0, developScore: 0 };
  grid[5][6] = makeTile('house_small', { building: { ...makeTile('house_small').building, population: 300 } });
  grid[5][6].sim = { accessibility: 20, landValue: 40, noise: 40, pollution: 20, developScore: 0 };
  const nodes: any[] = [{ x: 5, y: 5, type: 'health', capacity: 100, load: 100, eta: 0.8, etaCache: new Map(), validUntilTick: 0 }];
  const metrics: any = { ...createInitialGameState(50, 'x').realismMetrics, peakCongestion: 0.2 };
  const sat1 = computeSatisfaction(grid, size, services, nodes, metrics, cfg);
  // 增加一块空地（水域）不应改变结果
  grid[15][15] = makeTile('water');
  const sat2 = computeSatisfaction(grid, size, services, nodes, metrics, cfg);
  check('满意度按人口加权', approx(sat1.citySatisfaction, sat2.citySatisfaction, 0.001) && sat1.list.length === 2, { n: sat1.list.length, score: sat1.citySatisfaction });
  const weighted = (sat1.list[0].score * 100 + sat1.list[1].score * 300) / 400;
  check('加权公式正确', approx(sat1.citySatisfaction, weighted, 0.001));
}

console.log('6) 水电供需与轮流限电');
{
  const size = 10;
  const grid = makeGrid(size);
  grid[1][1] = makeTile('house_small', { building: { ...makeTile('house_small').building, population: 20000 } });
  const services: any = {
    police: Array.from({ length: size }, () => Array(size).fill(0)),
    fire: Array.from({ length: size }, () => Array(size).fill(0)),
    health: Array.from({ length: size }, () => Array(size).fill(0)),
    education: Array.from({ length: size }, () => Array(size).fill(0)),
    power: Array.from({ length: size }, () => Array(size).fill(true)),
    water: Array.from({ length: size }, () => Array(size).fill(true)),
  };
  const cfg = resolveRealismConfig();
  const clock = computeClock(2026, 1, 5, 48);
  const r0 = applyUtilityRationing(grid, size, services as any, clock, cfg);
  check('无电源时供电比 0 且全部未通电', r0.powerRatio === 0 && services.power[1][1] === false, r0);
  // 加一座电厂：8000 / (20000*0.55=11000) ≈ 0.727
  grid[2][2] = makeTile('power_plant');
  grid[3][2] = makeTile('water_tower');
  const services2: any = JSON.parse(JSON.stringify(services));
  services2.power = Array.from({ length: size }, () => Array(size).fill(true));
  const r1 = applyUtilityRationing(grid, size, services2 as any, clock, cfg);
  check('一座电厂覆盖不足：ratio ≈ 8000/11000', approx(r1.powerRatio, 8000 / 11000, 0.01), r1);
  // 水电独立：水塔 8000 / (20000*0.45=9000)=0.889
  check('水供需比独立计算', approx(r1.waterRatio, 8000 / 9000, 0.01), r1);
}

console.log('7) 存档迁移与分享');
{
  const oldSave: any = {
    id: 'old', grid: makeGrid(8), gridSize: 8, cityName: 'Old', year: 2026, month: 3, day: 10,
    hour: 12, tick: 5, speed: 1, selectedTool: 'select', taxRate: 9, effectiveTaxRate: 9,
    stats: { population: 0, jobs: 0, money: 123, income: 0, expenses: 0, happiness: 50, health: 50, education: 50, safety: 50, environment: 50, demand: { residential: 0, commercial: 0, industrial: 0 } },
    budget: { police: { name: 'p', funding: 100, cost: 0 }, fire: { name: 'f', funding: 100, cost: 0 }, health: { name: 'h', funding: 100, cost: 0 }, education: { name: 'e', funding: 100, cost: 0 }, transportation: { name: 't', funding: 100, cost: 0 }, parks: { name: 'k', funding: 100, cost: 0 }, power: { name: 'w', funding: 100, cost: 0 }, water: { name: 'a', funding: 100, cost: 0 } },
    services: { police: [], fire: [], health: [], education: [], power: [], water: [] },
    notifications: [], advisorMessages: [], history: [], activePanel: 'none', disastersEnabled: true,
    adjacentCities: [], waterBodies: [], gameVersion: 0, cities: [],
  };
  const migrated: any = migrateGameState(oldSave);
  check('旧 tick=5 日 → 新 tick=5*96+48 且正午', migrated.tick === 5 * TICKS_PER_DAY + 48 && migrated.hour === 12 && migrated.clock.hour === 12);
  check('日期保持 2026-03-10', migrated.year === 2026 && migrated.month === 3 && migrated.day === 10);
  check('新字段齐全', migrated.roadStates && Array.isArray(migrated.serviceNodes) && Array.isArray(migrated.trips) && Array.isArray(migrated.devQueue) && Array.isArray(migrated.satisfaction) && Array.isArray(migrated.yearbook));
  check('迁移后资金无限', migrated.stats.money === INFINITE_MONEY);
  check('迁移后 gameVersion = 1', migrated.gameVersion === 1);

  // 分享压缩
  const initial = createInitialGameState(50, 'ShareTown');
  initial.day = 2; initial.tick = 100;
  initial.clock = computeClock(initial.year, initial.month, initial.day, initial.tick);
  const compressed = compressGameState(initial);
  const partial: any = decompressGameState(compressed);
  check('分享码解出 tick/day/realism', partial.tick === 100 && partial.day === 2 && partial.realism && partial.realism.intensity === 'realistic');
  check('旧分享码 v1 可降级解析', (() => {
    try {
      const oldCompressed = JSON.stringify({ v: 1, n: 'OldShare', s: 4, y: 2026, m: 1, d: 2, h: 12, t: 9, $: INFINITE_MONEY, g: Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => [0, 1, 0, 0, 0, 0, 0, 50, 0, 100, 0, 0, 0])) });
      // 用 lz-string 压缩以模拟真实旧链接
      const { compressToEncodedURIComponent } = require('lz-string');
      const p = decompressGameState(compressToEncodedURIComponent(oldCompressed));
      return !!p && p.tick === 48 && p.gridSize === 4 && p.realism !== undefined;
    } catch (e) { console.error(e); return false; }
  })());
}

console.log('8) 真实 tick：交通层生成 trip 并反馈拥堵');
{
  const size = 16;
  const grid = makeGrid(size);
  for (let x = 0; x < size; x++) grid[4][x] = makeTile('road');
  for (let x = 0; x < size; x++) grid[8][x] = makeTile('road');
  for (let y = 0; y < size; y++) { grid[y][0] = makeTile('road'); grid[y][15] = makeTile('road'); }
  // 住宅 + 岗位
  for (let i = 0; i < 8; i++) {
    grid[3][2 + i] = makeTile('house_small', { building: { ...makeTile('house_small').building, population: 60 } });
    grid[9][2 + i] = makeTile('office_high', { building: { ...makeTile('office_high').building, jobs: 80 } });
  }
  const state: any = createInitialGameState(50, 'Traffic');
  state.gridSize = size; state.grid = grid;
  state.clock = computeClock(2026, 1, 7, 32); state.tick = 32; // 周三 8:00
  state.hour = 8;
  state.stats.population = 480; state.stats.jobs = 640;
  const cfg = resolveRealismConfig();
  const clock = computeClock(2026, 1, 7, 33);
  const res = runTrafficLayer(state, grid, clock, cfg);
  check('早高峰生成出行', res.generatedGroups > 0 && res.trips.length > 0, { groups: res.generatedGroups, trips: res.trips.length });
  const carTrips = res.trips.filter((t) => t.mode === 'car');
  check('存在自驾出行与路径', carTrips.length > 0 && carTrips.some((t) => t.path && t.path.length > 1), { carTrips: carTrips.length });
  const keys = Object.keys(res.roadStates);
  check('roadStates 写入路段流量/速度/噪声', keys.length > 0 && keys.every((k) => res.roadStates[k].speed > 0 && res.roadStates[k].speed <= res.roadStates[k].freeSpeed + 1e-6), keys.slice(0, 3));
  // 推进若干 tick，应产生到达 / 通勤时间
  let cur: any = { ...state, trips: res.trips, roadStates: res.roadStates };
  let arrived = 0;
  for (let i = 0; i < 6; i++) {
    const c2 = computeClock(2026, 1, 7, 34 + i);
    const r2 = runTrafficLayer(cur, grid, c2, cfg);
    if (r2.avgArrivedCommuteMin !== null) arrived++;
    cur = { ...cur, trips: r2.trips, roadStates: r2.roadStates };
  }
  check('多 tick 推进出现到达通勤统计', arrived > 0, { arrived });
  // 封主干道：把 y=4 中间某段变 water? 改为断头路 (移走部分 road) → 新 trip 应绕行或改方式
  for (let x = 6; x <= 9; x++) grid[4][x] = makeTile('grass');
  const rBlocked = runTrafficLayer(cur, grid, computeClock(2026, 1, 7, 40), cfg);
  check('封路后在途车辆不穿越拆除的路段', Object.keys(rBlocked.roadStates).length > 0 &&
    rBlocked.trips.every(t => t.mode !== 'car' || t.departTick > 40 ||
      t.path?.slice(Math.floor(t.pathIndex ?? 0)).every(p => grid[p.y][p.x].building.type === 'road')));
}

console.log('8b) 出行链闭环：返程行程与夜间目的地分布');
{
  const size = 16;
  const grid = makeGrid(size);
  for (let x = 0; x < size; x++) grid[4][x] = makeTile('road');
  for (let x = 0; x < size; x++) grid[8][x] = makeTile('road');
  for (let y = 0; y < size; y++) { grid[y][0] = makeTile('road'); grid[y][15] = makeTile('road'); }
  for (let i = 0; i < 8; i++) {
    grid[3][2 + i] = makeTile('house_small', { building: { ...makeTile('house_small').building, population: 60 } });
    grid[9][2 + i] = makeTile('office_high', { building: { ...makeTile('office_high').building, jobs: 80 } });
  }
  const cfg = resolveRealismConfig();
  const mkBase = (tick: number): any => {
    const s: any = createInitialGameState(50, 'Loop');
    s.gridSize = size; s.grid = grid;
    s.clock = computeClock(2026, 1, 7, tick); s.tick = tick;
    s.stats.population = 480; s.stats.jobs = 640;
    return s;
  };

  // 早高峰出发 → 到达后调度「回家」返程 → 返程最终到达（从行程表消失）
  let cur: any = { ...mkBase(33), trips: [], roadStates: {} };
  let returnId: number | null = null;
  let maxTrips = 0;
  for (let tick = 33; tick < 33 + 140; tick++) {
    const c2 = computeClock(2026, 1, 7, tick);
    const r = runTrafficLayer(cur, grid, c2, cfg);
    cur = { ...cur, trips: r.trips, roadStates: r.roadStates };
    maxTrips = Math.max(maxTrips, r.trips.length);
    if (returnId === null) {
      const home = r.trips.find((t) => t.destType === 'home');
      if (home) returnId = home.id;
    }
  }
  check('出现 destType=home 的返程行程', returnId !== null, { maxTrips });
  check('返程行程最终到达（行程表中消失；本规模无截断）', returnId !== null && !(cur.trips as Trip[]).some((t) => t.id === returnId), { tripsLeft: cur.trips.length });
  check('140 tick 内行程规模有界（闭环不无限增殖）', maxTrips <= cfg.maxActiveTrips, { maxTrips, cap: cfg.maxActiveTrips });

  // 深夜（凌晨 2-5 点，周四）绝无上学出行
  let nightSchool = 0;
  let nightCur: any = { ...mkBase(10), trips: [], roadStates: {} };
  for (let tick = 10; tick < 24; tick++) {
    const c2 = computeClock(2026, 1, 8, tick); // 周四凌晨
    const r = runTrafficLayer(nightCur, grid, c2, cfg);
    nightCur = { ...nightCur, trips: r.trips, roadStates: r.roadStates };
    nightSchool += r.trips.filter((t) => t.destType === 'school').length;
  }
  check('深夜生成的出行中没有上学目的地', nightSchool === 0, { nightSchool });
}

console.log('8c) 事故模型 / 治安活动度 / 环境活跃度');
{
  check('事故概率：暴雨 > 晴天', accidentSpawnChance(8, 'storm', 1) > accidentSpawnChance(8, 'clear', 1));
  check('事故概率：早高峰 > 深夜', accidentSpawnChance(8, 'clear', 1) > accidentSpawnChance(3, 'clear', 0.2));
  check('事故概率：拥堵放大事故率', accidentSpawnChance(8, 'clear', 2) > accidentSpawnChance(8, 'clear', 0.2));
  check('事故处置时长：严重 > 轻微', accidentSceneSeconds('serious') > accidentSceneSeconds('minor'));
  check('治安活动度：商业白天高危、深夜低危', crimeActivityBias(0, 100, true, 12) > crimeActivityBias(0, 100, true, 2) * 3, { day: crimeActivityBias(0, 100, true, 12), night: crimeActivityBias(0, 100, true, 2) });
  check('治安活动度：住宅深夜高危', crimeActivityBias(80, 0, false, 23) >= 1.4);
  check('治安活动度：办公深夜几乎不发案', crimeActivityBias(0, 100, false, 2) <= 0.3);
  check('环境活跃度：凌晨远低于早高峰', ambientVehicleFactor(3, false, 'clear') < ambientVehicleFactor(8, false, 'clear') * 0.25);
  check('环境活跃度：暴雨行人骤减', ambientPedestrianFactor(12, false, 'storm') < ambientPedestrianFactor(12, false, 'clear') * 0.2);
  check('拥堵系数：无数据为 1、深度拥堵下限 0.3', segmentSpeedRatio(null, 1, 1) === 1 && segmentSpeedRatio({ '1,1': { speed: 0.1, freeSpeed: 1 } } as any, 1, 1) === 0.3);
}

console.log('8d) 速度倍率统一 / 渐进迁入 / 事故结算');
{
  check('速度倍率表：0/1/2/3 → 0/1/2/4（与模拟层 speedIntervalMs 对齐）',
    speedMultiplierFor(0) === 0 && speedMultiplierFor(1) === 1 && speedMultiplierFor(2) === 2 && speedMultiplierFor(3) === 4);
  check('渐进迁入：逐步逼近且最终贴合（不卡在取整边界）', (() => {
    // 200 步后必须精确贴合 100（不卡死）
    let pop = 0;
    for (let i = 0; i < 200; i++) pop = approachCount(pop, 100, 0.035);
    // 前 30 步应处于渐进过程（>0 且未满员）
    let p2 = 0;
    for (let i = 0; i < 30; i++) p2 = approachCount(p2, 100, 0.035);
    return pop === 100 && p2 > 0 && p2 < 100;
  })());
  check('渐进迁入：目标下降（断电）时逐步流失', (() => {
    let pop = 100;
    for (let i = 0; i < 60; i++) pop = approachCount(pop, 20, 0.035);
    return pop === 20;
  })());
  // 事故结算登记表
  clearAccidentOutcomes();
  reportAccidentOutcome({ kind: 'handled', severity: 'serious', x: 1, y: 2, responseSeconds: 12 });
  reportAccidentOutcome({ kind: 'self_cleared', severity: 'minor', x: 3, y: 4 });
  const drained = drainAccidentOutcomes();
  check('事故结算：上报 → drain 取出全部', drained.length === 2 && drainAccidentOutcomes().length === 0);
  const applied = applyAccidentOutcomes(drained, 0);
  const appliedAgain = applyAccidentOutcomes([{ kind: 'self_cleared', severity: 'serious', x: 0, y: 0 }], 0);
  check('事故压力：处置 < 未送医（同等严重度）',
    applied.pressure < appliedAgain.pressure && applied.handled > 0 && applied.total === 3,
    { handled: applied.pressure, self: appliedAgain.pressure });
  check('事故压力有上限', applyAccidentOutcomes([{ kind: 'self_cleared', severity: 'serious', x: 0, y: 0 }], 99.9).pressure <= 100);
}

console.log('8e) 货运 / 分类起火率 / 风向 / 热浪医疗 / 拥车率');
{
  check('分类起火率：化工厂 > 住宅', randomFireIgniteChance('chemical_plant', 10, 'summer') > randomFireIgniteChance('house_small', 10, 'summer') * 4);
  check('分类起火率：冬季住宅 > 夏季住宅', randomFireIgniteChance('house_small', 10, 'winter') > randomFireIgniteChance('house_small', 10, 'summer'));
  check('分类起火率：老楼 > 新楼（线路老化）', randomFireIgniteChance('house_small', 300, 'summer') > randomFireIgniteChance('house_small', 5, 'summer'));
  const wv = windVector();
  check('风向向量：单位长度（火灾蔓延加权基准）', Math.abs(Math.hypot(wv.x, wv.y) - 1) < 1e-6, { x: wv.x, y: wv.y });
  // 热浪医疗负载（道路网连接医院与住宅，等时圈沿路计算）
  {
    const size = 10;
    const grid = makeGrid(size);
    grid[4][4] = makeTile('hospital');
    grid[2][2] = makeTile('house_small', { building: { ...makeTile('house_small').building, population: 500 } });
    for (let x = 0; x < size; x++) if (x !== 4) grid[4][x] = makeTile('road');
    for (let y = 0; y < size; y++) if (y !== 2) grid[y][2] = makeTile('road');
    const cfg = resolveRealismConfig();
    const heatClock = { ...computeClock(2026, 7, 15, 48), weather: 'heatwave' as const };
    const heat = computeServiceNodes(grid, size, {}, heatClock, cfg); // 热浪
    const health = heat.find((n) => n.type === 'health');
    check('热浪医疗负载：医院 η 下降（负载×1.15）', !!health && Math.abs((health.load ?? 0) - 500 * 1.15) < 1, { load: health?.load });
    const normal = computeServiceNodes(grid, size, {}, { ...computeClock(2026, 7, 15, 48), weather: 'clear' as const }, cfg);
    const health2 = normal.find((n) => n.type === 'health');
    check('非热浪时医疗负载正常', !!health2 && Math.abs((health2.load ?? 0) - 500) < 1, { load: health2?.load });
  }
}

console.log('8f) 货运 OD：仓库 → 商业/工业配送行程');
{
  const size = 16;
  const grid = makeGrid(size);
  for (let x = 0; x < size; x++) grid[4][x] = makeTile('road');
  for (let x = 0; x < size; x++) grid[8][x] = makeTile('road');
  for (let y = 0; y < size; y++) { grid[y][0] = makeTile('road'); grid[y][15] = makeTile('road'); }
  // 住宅 + 仓库 + 商业 + 工业
  for (let i = 0; i < 6; i++) {
    grid[3][2 + i] = makeTile('house_small', { building: { ...makeTile('house_small').building, population: 60 } });
    grid[9][2 + i] = makeTile('shop_small', { building: { ...makeTile('shop_small').building, jobs: 40 } });
    grid[11][6] = makeTile('warehouse', { building: { ...makeTile('warehouse').building, jobs: 60 } });
    grid[12][9] = makeTile('factory_medium', { building: { ...makeTile('factory_medium').building, jobs: 80 } });
  }
  const cfg = resolveRealismConfig();
  // 上午 9 点（配送时段）：多 tick 生成应出现 freight 行程
  let cur: any = null;
  let freightTrips = 0;
  for (let tick = 36; tick < 44; tick++) {
    const base: any = createInitialGameState(50, 'Freight');
    base.gridSize = size; base.grid = grid;
    base.clock = computeClock(2026, 1, 7, tick); base.tick = tick;
    base.stats.population = 360; base.stats.jobs = 500;
    const carry = cur ? { trips: cur.trips, roadStates: cur.roadStates } : { trips: [], roadStates: {} };
    const r = runTrafficLayer({ ...base, ...carry } as any, grid, computeClock(2026, 1, 7, tick), cfg);
    cur = r;
    freightTrips += (r.trips as Trip[]).filter((t) => t.destType === 'freight' && t.freight === true).length;
  }
  check('配送时段出现 freight 行程（weight = carOccupancy，1 车 = 1 台车）',
    freightTrips > 0 && (cur.trips as Trip[]).filter((t) => t.freight).every((t) => Math.abs((t.weight ?? 0) - cfg.carOccupancy) < 1e-9),
    { freightTrips });
  // 深夜 2 点：不应生成货运
  let nightFreight = 0;
  for (let tick = 8; tick < 16; tick++) {
    const base: any = createInitialGameState(50, 'Freight');
    base.gridSize = size; base.grid = grid;
    base.clock = computeClock(2026, 1, 7, tick); base.tick = tick;
    base.stats.population = 360; base.stats.jobs = 500;
    const r = runTrafficLayer({ ...base, trips: [], roadStates: {} } as any, grid, computeClock(2026, 1, 7, tick), cfg);
    nightFreight += r.trips.filter((t) => t.destType === 'freight').length;
  }
  check('深夜不生成货运行程', nightFreight === 0, { nightFreight });
}

console.log('8f) 断供、火势、事故结算与天气开关');
{
  function makeCity(tick: number) {
    const city = createInitialGameState(50, '回归验证');
    city.gridSize = 12;
    city.grid = makeGrid(city.gridSize);
    city.tick = tick;
    city.year = 2026;
    city.month = 1;
    city.day = 30;
    city.clock = computeClock(city.year, city.month, city.day, tick);
    city.disastersEnabled = false;
    city.grid[5][5].zone = 'residential';
    Object.assign(city.grid[5][5].building, { type: 'house_medium', population: 12 });
    city.grid[4][5].building.type = 'road';
    return city;
  }
  let city = makeCity(48);
  Object.assign(city.grid[7][7].building, { type: 'hospital', jobs: 25 });
  for (let i = 0; i < 200; i++) city = simulateTick(city);
  check('医院断水断电后岗位归零，不停在 10', city.grid[7][7].building.jobs === 0, city.stats.jobs);

  const windCity = makeCity(95);
  windCity.disastersEnabled = true;
  for (const x of [4, 5, 6]) {
    windCity.grid[5][x].zone = 'residential';
    Object.assign(windCity.grid[5][x].building, { type: 'house_small', population: 3, onFire: x === 5 });
  }
  const originalRandom = Math.random;
  try {
    Math.random = () => 0.005; // 介于逆风和顺风两种蔓延概率之间
    const result = simulateTick(windCity);
    check('风向 x 分量为正时火势只向右侧住宅蔓延',
      result.grid[5][6].building.onFire && !result.grid[5][4].building.onFire);
  } finally {
    Math.random = originalRandom;
  }
  const end = makeCity(95);
  const normal = simulateTick(structuredClone(end));
  end.realismMetrics.accidentPressure = 100;
  const stressed = simulateTick(end);
  check('日结后的空间满意度保留事故压力扣分，月度年鉴与最终幸福度一致',
    stressed.stats.happiness < normal.stats.happiness - 7 &&
    stressed.yearbook[0].satisfaction === Math.round(stressed.stats.happiness));

  const weatherCity = makeCity(54);
  weatherCity.realism.features.weather = false;
  weatherCity.clock.weather = 'heatwave';
  const disabled = simulateTick(structuredClone(weatherCity));
  weatherCity.clock.weather = 'clear';
  const clear = simulateTick(structuredClone(weatherCity));
  check('天气关闭后前一帧的热浪不影响幸福度', approx(disabled.stats.happiness, clear.stats.happiness));
  weatherCity.realism.features.weather = true;
  weatherCity.clock.weather = 'heatwave';
  const updated = simulateTick(weatherCity);
  check('天气开启后使用当步多云，旧热浪不扣分', updated.clock.weather === 'cloudy' &&
    approx(updated.stats.happiness, clear.stats.happiness));

  clearAccidentOutcomes();
  reportAccidentOutcome({ kind: 'handled', severity: 'serious', x: 5, y: 4, responseSeconds: 18 });
  const saved = simulateTick(makeCity(94));
  reportAccidentOutcome({ kind: 'handled', severity: 'minor', x: 5, y: 4, responseSeconds: 10 });
  reportAccidentOutcome({ kind: 'self_cleared', severity: 'minor', x: 5, y: 4 });
  const monthly = simulateTick(migrateGameState(JSON.parse(JSON.stringify(saved))));
  const entry = monthly.yearbook[0];
  check('跨存档交通事故按严重度加权，救护耗时按实际处置次数平均，独立于火灾',
    entry.accidents === 4 && entry.accidentsHandled === 3 && entry.avgAmbulanceSeconds === 14 &&
    entry.incidents === 0 && entry.avgResponseMin === 0, entry);
  check('月初重置交通事故与救护耗时', monthly.realismMetrics.monthAccidents === 0 &&
    monthly.realismMetrics.monthAmbulanceSeconds === 0 && monthly.realismMetrics.monthAmbulanceCount === 0);
}

console.log('9) 城市级烟测：random city 240 tick 性能与不变量');
{
  const { generateRandomAdvancedCity } = require('@/lib/simulation');
  let s: any = generateRandomAdvancedCity(30, 'AutoCity');
  const t0 = Date.now();
  let maxTickMs = 0;
  for (let i = 0; i < 240; i++) {
    const a = Date.now();
    s = simulateTick(s);
    const d = Date.now() - a;
    if (d > maxTickMs) maxTickMs = d;
    if (s.stats.money !== INFINITE_MONEY) { check('资金不变量', false); break; }
  }
  const elapsed = Date.now() - t0;
  console.log(`  · 240 tick 用时 ${elapsed}ms，单 tick 最大 ${maxTickMs}ms，道路段 ${Object.keys(s.roadStates || {}).length}，trips ${s.trips?.length ?? 0}，服务节点 ${s.serviceNodes?.length ?? 0}，开发队列 ${s.devQueue?.length ?? 0}，满意度条目 ${s.satisfaction?.length ?? 0}`);
  check('240 tick 后资金仍为无限', s.stats.money === INFINITE_MONEY);
  check('tick 正确累计', s.tick >= 48 + 240 - 1);
  check('服务节点/道路状态存在', (s.serviceNodes?.length ?? 0) > 0 && Object.keys(s.roadStates || {}).length > 0);
  check('性能：单 tick 最大耗时 < 1500ms', maxTickMs < 1500, maxTickMs);
}

console.log('10) 端到端：分区住宅经 L3 开发队列落地建造');
{
  const size = 20;
  const grid = makeGrid(size);
  for (let x = 0; x < size; x++) grid[5][x] = makeTile('road');
  grid[0][0] = makeTile('power_plant');
  grid[0][1] = makeTile('water_tower');
  // 住宅分区（临路）与商业分区
  for (let x = 2; x <= 10; x++) {
    grid[4][x].zone = 'residential';
    grid[6][x].zone = 'commercial';
  }
  const state: any = createInitialGameState(50, 'DevTown');
  state.gridSize = size;
  state.grid = grid;
  state.tick = 90; // 下一 tick=91，再 5 tick 到 96（日切）
  state.clock = computeClock(2026, 1, 1, 90);
  state.services = {
    police: Array.from({ length: size }, () => Array(size).fill(0)),
    fire: Array.from({ length: size }, () => Array(size).fill(0)),
    health: Array.from({ length: size }, () => Array(size).fill(0)),
    education: Array.from({ length: size }, () => Array(size).fill(0)),
    power: Array.from({ length: size }, () => Array(size).fill(false)),
    water: Array.from({ length: size }, () => Array(size).fill(false)),
  };
  let s: any = state;
  for (let i = 0; i < 6; i++) s = simulateTick(s);
  const built = s.devQueue.filter((d: any) => d.status === 'built').length;
  const queued = s.devQueue.filter((d: any) => d.status === 'queued').length;
  const rejected = s.devQueue.filter((d: any) => d.status === 'rejected').length;
  let buildings = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const b = s.grid[y][x].building.type;
    if (b === 'house_small' || b === 'shop_small') buildings++;
  }
  console.log(`  · devQueue: built=${built} queued=${queued} rejected=${rejected}，实际新建筑=${buildings}`);
  check('每日批准队列产生实际建筑', buildings > 0 && built > 0 && built <= 20, { built, buildings });
  check('日切后 tick 与日历同步', s.tick === 96 && s.day === 2 && s.clock.hour === 0);
}

console.log('11) 蓝图库：捕获 / 印章放置 / 占用校验 / 本地多槽');
{
  const size = 20;
  const src = makeGrid(size);
  for (let x = 1; x <= 8; x++) src[2][x] = makeTile('road');
  src[1][3] = makeTile('house_small', { zone: 'residential', building: { ...makeTile('house_small').building, level: 3, population: 42, jobs: 0 } });
  src[1][4] = makeTile('shop_small', { zone: 'commercial', building: { ...makeTile('shop_small').building, level: 2, jobs: 17 } });
  src[4][6] = makeTile('park', { zone: 'none' });
  src[5][6] = makeTile('water');
  src[6][6] = makeTile('bridge');
  const paths = [[{ x: -.5, y: .22 }, { x: 0, y: .13 }, { x: .5, y: 0 }]];
  src[3][3] = makeTile('fence_iron');
  src[3][3].building.fencePaths = paths;
  src[3][4] = makeTile('community_gate_main');
  src[3][4].building.orientation = 1;
  bindFreeBuildings(src, [{ ...makeTile('parking_lot_eco').building, id: 21, freeLot: [4.0625, 4.9375, Math.PI / 4] }]);
  src[3][8].elevated = { type: 'avenue' };
  src[4][8].elevated = { type: 'avenue', ramp: 'both', slopePart: 'high', axis: 'ew', flipped: true };
  src[5][8].elevated = { type: 'avenue', ramp: 'both', slopePart: 'low', axis: 'ew', flipped: true };
  src[6][8] = makeTile('road');
  // 选区：x=2..8, y=1..6 → 7×6
  const res = captureBlueprint({ grid: src, gridSize: size, originX: 2, originY: 1, width: 7, height: 6, name: '测试街区', note: '3级住宅+商店', cityName: 'SrcTown' });
  check('捕获蓝图成功且尺寸正确', res.ok && res.slot.width === 7 && res.slot.height === 6 && res.slot.tiles.length === 42, !res.ok ? res.reason : res.slot.tiles?.length);
  if (res.ok) {
    const bp = res.slot;
    const parking = bp.freeBuildings?.[0];
    const relative = [2.0625, 3.9375, Math.PI / 4];
    check('蓝图独立记录停车场的精确位置和朝向', JSON.stringify(parking?.freeLot) === JSON.stringify(relative)
      && !bp.tiles.some(t => t.building === 'parking_lot_eco'));
    for (const x of [3, 4]) {
      check('蓝图不能只选自由建筑的' + (x === 3 ? '边缘' : '中心'),
        !captureBlueprint({ grid: src, gridSize: size, originX: x, originY: 5, width: 1, height: 1, name: '半个停车场' }).ok);
    }
    const houseTile = bp.tiles.find((t) => t.dx === 1 && t.dy === 0); // src (3,1)
    check('蓝图保留建筑等级/人口/分区', !!houseTile && houseTile.building === 'house_small' && houseTile.level === 3 && houseTile.population === 42 && houseTile.zone === 'residential', houseTile);
    const bridgeTile = bp.tiles.find((t) => t.dx === 4 && t.dy === 5); // src (6,6)
    check('桥梁格被标记 skip 不复制', !!bridgeTile && bridgeTile.skip === true);
    check('蓝图选区不能截断双向坡道', !captureBlueprint({ grid: src, gridSize: size, originX: 8, originY: 3, width: 1, height: 2, name: '半坡' }).ok);
    check('越界选区被拒绝', !captureBlueprint({ grid: src, gridSize: size, originX: 18, originY: 18, width: 5, height: 5, name: 'x' }).ok);

    // 放到空白城市
    const dstState: any = createInitialGameState(50, 'DstTown');
    dstState.gridSize = size;
    dstState.grid = makeGrid(size);
    dstState.freeBuildings = [{ ...makeTile('house_small').building, id: 38, freeLot: [1, 1, 0] }];
    bindFreeBuildings(dstState.grid, dstState.freeBuildings);
    dstState.devQueue = [{ tileX: 6, tileY: 6, zone: 'residential', building: 'house_small', score: 10, status: 'queued' }];
    const pasted = applyBlueprintToState(dstState, bp, 5, 5);
    check('空白地可放置蓝图', pasted.ok, !pasted.ok ? pasted.reason : '');
    if (pasted.ok) {
      const g2 = pasted.state.grid;
      const placed = freeBuildings(g2)[1];
      check('自由停车场随蓝图平移，不占用地形格',
        JSON.stringify(placed?.freeLot) === JSON.stringify([7.0625, 8.9375, Math.PI / 4]) &&
        placed.freeLot !== parking?.freeLot && g2[9][7].building.type === 'grass');
      check('落章分配新编号，保留原城市和目标中已有实体', placed?.id === 39 && freeBuildings(g2)[0].id === 38 &&
        siteTile(g2, 7.0625, 8.9375)?.building === placed && freeBuildings(dstState.grid).length === 1);
      const again = applyBlueprintToState(pasted.state, bp, 12, 5);
      check('重复粘贴保持各次副本独立并分配唯一编号', again.ok && freeBuildings(again.state.grid)[2]?.id === 40 &&
        freeBuildings(again.state.grid)[2].freeLot !== placed?.freeLot && freeBuildings(g2).length === 2);
      const stamp = { ...bp, width: 1, height: 1, tiles: [{ ...bp.tiles.find(t => t.building === 'road')!, dx: 0, dy: 0 }] };
      check('落章不能压住已建停车场边缘', !validateBlueprintPlacement(pasted.state, { ...stamp, freeBuildings: undefined }, 7, 8).ok);
      const clipped: typeof bp = { ...bp, freeBuildings: [{ ...parking!, freeLot: [2, 5, Math.PI / 4] }] };
      check('拒绝越过蓝图边界的旋转建筑', !validateBlueprintPlacement(dstState, clipped, 5, 5).ok);
      const blocked: typeof bp = { ...bp, tiles: bp.tiles.map(t => t.dx === 2 && t.dy === 3 ? { ...t, building: 'road' } : t) };
      check('落章后普通道路不能穿过自由建筑', !validateBlueprintPlacement(dstState, blocked, 5, 5).ok);
      check('蓝图平移后保留围栏折线和大门方向', JSON.stringify(g2[7][6].building.fencePaths) === JSON.stringify(paths)
        && g2[7][7].building.orientation === 1 && g2[7][6].building.fencePaths !== paths);
      const badFence = { ...bp, tiles: bp.tiles.map(t => t.fencePaths ? { ...t, fencePaths: [[]] } : t) };
      check('蓝图拒绝空围栏折线', !validateBlueprintPlacement(dstState, badFence, 5, 5).ok);
      check('蓝图还原双向坡道两段', g2[8][11].elevated?.slopePart === 'high' && g2[9][11].elevated?.slopePart === 'low');
      check('蓝图不可覆盖已有高架', !validateBlueprintPlacement(pasted.state, { ...bp, width: 1, height: 1, tiles: [bp.tiles[0]] }, 11, 8).ok);
      const roadPasted = bp.tiles.find((t) => t.building === 'road');
      if (roadPasted) {
        check('道路被复制', g2[5 + roadPasted.dy][5 + roadPasted.dx].building.type === bp.tiles.find(t=>t.dx===roadPasted.dx&&t.dy===roadPasted.dy)!.building);
      }
      const hh = g2[5][6]; // 5+1,5+0
      check('住宅连同等级人口落下', hh.building.type === 'house_small' && hh.building.level === 3 && hh.building.population === 42 && hh.zone === 'residential');
      const sh = g2[5][7];
      check('商店落下', sh.building.type === 'shop_small' && sh.building.jobs === 17);
      const waterTile = bp.tiles.find((t) => t.building === 'water');
      check('水域蓝图覆盖草地/水面', !!waterTile && g2[5 + waterTile.dy][5 + waterTile.dx].building.type === 'water');
      check('印章区域内的旧开发申请被清理', pasted.state.devQueue.length === 0);
      // skip 格保持目标原状（原为 grass）
      const skipSource = bp.tiles.find((t) => t.skip);
      if (skipSource) check('skip 格保持目标原样', g2[5 + skipSource.dy][5 + skipSource.dx].building.type === 'grass');
    }

    // 占用冲突
    const occupied: any = createInitialGameState(50, 'OccTown');
    occupied.gridSize = size;
    occupied.grid = makeGrid(size);
    occupied.grid[5][5] = makeTile('road');
    const conflict = applyBlueprintToState(occupied, bp, 5, 5);
    check('目标格被占用时拒绝放置并给出原因', !conflict.ok && !!conflict.reason && conflict.reason.includes('占用'), conflict.ok ? 'ok' : conflict.reason);

    // 边界
    check('超界放置被拒绝', !validateBlueprintPlacement(occupied, bp, size - 2, 0).ok);
  }

  // 本地多槽存储（mock localStorage）
  const store: Record<string, string> = {};
  const prevWindow = (globalThis as any).window;
  (globalThis as any).window = {
    localStorage: {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => { store[k] = String(v); },
      removeItem: (k: string) => { delete store[k]; },
    },
  };
  try {
    check('空库读取为空数组', loadBlueprints().length === 0);
    if (res.ok) {
      const bp2 = { ...res.slot, id: 'bp-test-1', thumbnail: '' };
      let list = addBlueprint(bp2);
      check('写入蓝图槽并持久化', list.length === 1 && loadBlueprints().length === 1 && !!store[BLUEPRINTS_STORAGE_KEY]);
      const saved = loadBlueprints()[0].tiles;
      check('蓝图存盘保留停车场偏移与朝向', JSON.stringify(loadBlueprints()[0].freeBuildings?.[0]?.freeLot)
        === JSON.stringify([2.0625, 3.9375, Math.PI / 4]));
      check('蓝图存盘保留自由围栏和门朝向', JSON.stringify(saved.find(t => t.building === 'fence_iron')?.fencePaths) === JSON.stringify(paths)
        && saved.find(t => t.building === 'community_gate_main')?.orientation === 1);
      const slopes = saved.filter(t => t.elevated?.ramp === 'both');
      check('蓝图存盘保留双向坡道坡向和分段', slopes.length === 2 &&
        slopes[0].elevated?.slopePart === 'high' && slopes[1].elevated?.slopePart === 'low' &&
        slopes.every(t => t.elevated?.axis === 'ew' && t.elevated.flipped));
      list = updateBlueprintMeta('bp-test-1', { name: '改名街区', note: '新备注' });
      check('更新名称与备注', loadBlueprints()[0].name === '改名街区' && loadBlueprints()[0].note === '新备注');
      const many = [0, 1, 2, 3].map((i) => ({ ...bp2, id: `bp-${i}`, name: `街区${i}` }));
      saveBlueprints(many);
      check('多槽保存', loadBlueprints().length === 4);
      list = removeBlueprint('bp-0');
      check('删除指定槽', loadBlueprints().length === 3 && !loadBlueprints().some((b) => b.id === 'bp-0'));
    }
  } finally {
    (globalThis as any).window = prevWindow;
  }
}

console.log('12) 治安写实：案件结算与治安压力');
{
  // 时段系数：深夜 > 傍晚 > 白天 > 清晨
  check(
    '时段系数：深夜 > 傍晚 > 白天 > 清晨',
    crimeTimeOfDayFactor(1) > crimeTimeOfDayFactor(20) &&
      crimeTimeOfDayFactor(20) > crimeTimeOfDayFactor(12) &&
      crimeTimeOfDayFactor(12) > crimeTimeOfDayFactor(6)
  );

  // 严重度：现场处置更久
  check(
    '现场处置时长随严重度递增',
    policeSceneSeconds('critical') > policeSceneSeconds('high') &&
      policeSceneSeconds('high') > policeSceneSeconds('medium') &&
      policeSceneSeconds('medium') > policeSceneSeconds('low')
  );

  // 逃脱推高压力、破获缓解压力
  clearCrimeOutcomes();
  reportCrimeOutcome({ kind: 'escaped', crimeType: 'assault', x: 1, y: 1 });
  reportCrimeOutcome({ kind: 'resolved', crimeType: 'shoplifting', x: 2, y: 2, responseSeconds: 12 });
  const drained = drainCrimeOutcomes();
  check('结算队列 drain 后清空', drained.length === 2 && drainCrimeOutcomes().length === 0);
  const applied = applyCrimeOutcomes(drained, 0);
  check(
    '逃脱推高压力、破获计入破案数与响应耗时',
    applied.pressure > 0 && applied.resolved === 1 && applied.escaped === 1 && approx(applied.responseSeconds, 12, 0.001),
    applied
  );

  // simulateTick 消费结算：逃脱案件写入 metrics，并拉低 stats.safety
  const makeCrimeTown = () => {
    const grid = makeGrid(30);
    grid[15][15] = makeTile('police_station');
    grid[15][16] = makeTile('fire_station');
    const s: any = createInitialGameState(30, 'CrimeTown');
    s.grid = grid;
    s.gridSize = 30;
    return s;
  };
  clearCrimeOutcomes();
  const control: any = simulateTick(makeCrimeTown());
  check('无案件时治安压力为 0 且有安全分基线', control.realismMetrics.crimePressure === 0 && control.stats.safety > 0, {
    safety: control.stats.safety,
    pressure: control.realismMetrics.crimePressure,
  });
  reportCrimeOutcome({ kind: 'escaped', crimeType: 'shooting', x: 5, y: 5 });
  const after: any = simulateTick(makeCrimeTown());
  check(
    '逃脱案件写入 metrics 并拉低 stats.safety',
    after.realismMetrics.monthCrimes === 1 &&
      after.realismMetrics.monthCrimesEscaped === 1 &&
      after.realismMetrics.crimePressure > 0 &&
      after.stats.safety < control.stats.safety,
    {
      before: control.stats.safety,
      after: after.stats.safety,
      pressure: after.realismMetrics.crimePressure,
      crimes: after.realismMetrics.monthCrimes,
    }
  );

  // 警局运转判定：建成、未废弃且通电
  const opStation = makeTile('police_station').building;
  check('已建成通电警局可出警', isPoliceStationOperational(opStation));
  check(
    '未通电/未完工/废弃警局不出警',
    !isPoliceStationOperational({ ...opStation, powered: false }) &&
      !isPoliceStationOperational({ ...opStation, constructionProgress: 50 }) &&
      !isPoliceStationOperational({ ...opStation, abandoned: true }) &&
      !isPoliceStationOperational(undefined)
  );
  clearCrimeOutcomes();
}

console.log('13) 停车写实：需求、供给、占用与换乘');
{
  const cfg = resolveRealismConfig();
  // ---- 时段曲线与需求公式 ----
  check('岗位停车高峰在上午 9 点、凌晨 3 点最低', jobParkingProfile(9) === 1 && jobParkingProfile(9) > jobParkingProfile(3) + 0.5);
  check('商业访客停车午后高峰', shopParkingProfile(14) >= 0.99 && shopParkingProfile(14) > shopParkingProfile(6));
  check('居民夜间停车明显高于白天', homeParkingProfile(2) > homeParkingProfile(12) + 0.4);
  check(
    '低密度住宅自有车位多、高层公寓缺口大',
    residentialSelfShare(10) > residentialSelfShare(100) &&
      residentialSelfShare(100) > residentialSelfShare(300) &&
      approx(residentialSelfShare(300), 0.24)
  );
  const officeDay = buildingParkingDemand('office_high', 0, 200, 9, false, cfg);
  const officeNight = buildingParkingDemand('office_high', 0, 200, 3, false, cfg);
  check('岗位停车需求早高峰远高于凌晨', officeDay.publicDemand > 40 && officeNight.publicDemand < 8, { day: officeDay.publicDemand, night: officeNight.publicDemand });
  const aptNight = buildingParkingDemand('apartment_high', 260, 0, 2, false, cfg);
  const houseNight = buildingParkingDemand('house_small', 10, 0, 2, false, cfg);
  check('高层公寓夜间公共停车缺口大，小住宅基本自有车位', aptNight.publicDemand > 40 && houseNight.publicDemand < 1.5, { apt: aptNight.publicDemand, house: houseNight.publicDemand });

  // ---- 目录一致性 ----
  const parkingDefs = LANDMARK_DEFINITIONS.filter((d: any) => d.group === 'parking');
  check(
    '停车场目录共 8 种且全部定义容量',
    parkingDefs.length === 8 && PARKING_BUILDING_TYPES.length === 8 && PARKING_BUILDING_TYPES.every((t) => getParkingCapacity(t) > 0)
  );
  check('停车场统一走 parking 图集，2×2 素材 scale=1 对齐地块', parkingDefs.every((d: any) => d.sheet === 'parking' && (d.size !== 2 || d.scale === 1)));
  const visualSlotCount = PARKING_BUILDING_TYPES.reduce((n, t) => n + PARKING_SPECS[t].slots.filter((slot) => !slot.hidden).length, 0);
  check('可视车位布局覆盖地面与屋顶车位', visualSlotCount >= 60 && PARKING_SPECS.parking_tower.slots.every((slot) => slot.hidden), visualSlotCount);

  // ---- 场景构造 ----
  const size = 20;
  const makeScene = () => {
    const grid = makeGrid(size);
    for (let x = 4; x < 16; x++) grid[9][x] = makeTile('road');
    grid[7][8] = makeTile('office_high', { building: { ...makeTile('office_high').building, jobs: 220 } });
    grid[11][10] = makeTile('apartment_high', { building: { ...makeTile('apartment_high').building, population: 260 } });
    return grid;
  };
  const makeParkedTile = (type: string, extra: any = {}) => {
    const t = makeTile(type, extra);
    t.building.powered = true;
    t.building.watered = true;
    return t;
  };
  const town: any = createInitialGameState(size, 'ParkTown');
  town.grid = makeScene();
  town.gridSize = size;
  const clock9 = computeClock(2026, 1, 5, 0);
  clock9.hour = 9;
  clock9.dayOfWeek = 1;
  const baseSearch = cfg.modeChoice.carParkingMinutes;

  // 专属车位仅服务自家，住户不参与公共车位分配，周围建筑也不能借用。
  const homes = makeGrid(size);
  for (const [i, type] of ['terrace_villa', 'pool_villa', 'mansion'].entries()) {
    const home = makeParkedTile(type);
    home.building.population = 4;
    homes[5][i * 2] = home;
  }
  const villas = runParkingLayer(town, homes, size, { ...clock9, hour: 2 }, cfg);
  check('入住别墅自带车和专属车位，不增加公共车位供需',
    villas.state.totalCapacity === 0 && villas.state.lots.length === 0 &&
    villas.state.totalDemand === 0 && villas.state.overflow === 0 &&
    [0, 2, 4].every(x => villas.homeCarShareByFlat[5 * size + x] === 1));

  // ---- 场景一：没有停车场 ----
  const none = runParkingLayer(town, town.grid, size, clock9, cfg);
  check(
    '无停车场：满足率 0、需求全部溢出为违停/巡游',
    none.state.totalCapacity === 0 && none.state.satisfactionRate === 0 && none.state.totalDemand > 50 && approx(none.state.overflow, none.state.totalDemand, 0.05),
    { d: none.state.totalDemand, o: none.state.overflow }
  );
  check('无停车场：寻位时间显著上升', none.state.avgSearchMinutes > baseSearch + 4, none.state.avgSearchMinutes);
  const officeFlat = 7 * size + 8;
  check('需求建筑地块写入停车压力（1=完全无车位）', approx(none.stress[officeFlat], 1, 0.01) && approx(none.coverageByFlat[officeFlat], 0, 0.01));

  // ---- 场景二：建一座立体车库 + 一座地面停车场 ----
  const grid2 = makeScene().map((row: any[]) => row.map((t: any) => ({ ...t, building: { ...t.building } })));
  grid2[8][10] = makeParkedTile('parking_tower');
  grid2[8][12] = makeParkedTile('parking_lot');
  let step = runParkingLayer(town, grid2, size, clock9, cfg);
  const tower = step.state.lots.find((l) => l.key === '10,8');
  check(
    '接路的立体车库 + 地面停车场投入运营并计入车位',
    !!tower && tower.operational && tower.connected && tower.capacity === 36 && step.state.totalCapacity === 42,
    { cap: step.state.totalCapacity, lots: step.state.lots.length }
  );
  check(
    '建停车场后满足率提升、溢出与寻位时间下降',
    step.state.satisfactionRate > 0.2 && step.state.overflow < none.state.overflow - 20 && step.state.avgSearchMinutes < none.state.avgSearchMinutes,
    { sat: step.state.satisfactionRate, over: step.state.overflow, search: step.state.avgSearchMinutes }
  );
  check('停车场所在格写入占用率（供停车图层着色）', (step.stress[8 * size + 10] ?? -1) > 0, step.stress[8 * size + 10]);

  // 占用率随 tick 平滑上升
  let occTown = town;
  let occSnap = step;
  for (let i = 0; i < 8; i++) {
    occTown = { ...occTown, parking: occSnap.state };
    occSnap = runParkingLayer(occTown, grid2, size, clock9, cfg);
  }
  const towerAfter = occSnap.state.lots.find((l) => l.key === '10,8')!;
  check(
    '占用率随 tick 平滑上升并接近需求、不超过容量',
    towerAfter.occupied > tower!.occupied && towerAfter.occupied > 10 && towerAfter.utilization <= 1 && towerAfter.occupied <= towerAfter.capacity,
    { first: tower!.occupied, after: towerAfter.occupied }
  );
  check('累计周转随进出增长', towerAfter.turnover > tower!.turnover);

  // ---- 未接路的停车场不运营 ----
  const grid3 = makeScene();
  grid3[1][1] = makeParkedTile('parking_lot');
  const disconnected = runParkingLayer(town, grid3, size, clock9, cfg);
  const offLot = disconnected.state.lots.find((l) => l.key === '1,1')!;
  check('未接路的停车场不运营、不计入车位供给', !!offLot && !offLot.connected && !offLot.operational && disconnected.state.totalCapacity === 0 && offLot.occupied === 0);

  // ---- 未通电的充电停车场不运营 ----
  const grid4 = makeScene();
  grid4[7][12] = makeParkedTile('ev_charging_lot');
  grid4[7][12].building.powered = false;
  grid4[7][13] = makeTile('empty');
  grid4[8][12] = makeTile('empty');
  grid4[8][13] = makeTile('empty');
  const noPower = runParkingLayer(town, grid4, size, clock9, cfg);
  const evLot = noPower.state.lots.find((l) => l.key === '12,7')!;
  check('充电停车场未通电时不运营', !!evLot && evLot.connected && !evLot.operational && noPower.state.totalCapacity === 0);
  grid4[7][12].building.powered = true;
  const poweredEv = runParkingLayer(town, grid4, size, clock9, cfg);
  const evLotOn = poweredEv.state.lots.find((l) => l.key === '12,7')!;
  check('充电停车场通电后投入运营', evLotOn.operational && poweredEv.state.totalCapacity === 12, { cap: poweredEv.state.totalCapacity });

  // ---- 换乘停车场（P+R）：靠近轨道站才生效 ----
  const grid5 = makeGrid(size);
  for (let x = 4; x < 16; x++) grid5[9][x] = makeTile('road');
  grid5[8][9] = makeParkedTile('subway_station');
  grid5[8][11] = makeParkedTile('park_and_ride');
  grid5[8][12] = makeTile('empty');
  grid5[7][11] = makeTile('empty');
  grid5[7][12] = makeTile('empty');
  grid5[10][10] = makeTile('apartment_high', { building: { ...makeTile('apartment_high').building, population: 260 } });
  const prTown: any = { ...town, grid: grid5 };
  const prOn = runParkingLayer(prTown, grid5, size, clock9, cfg);
  check(
    'P+R 紧邻地铁站时生效：覆盖附近居民并拦截换乘需求',
    prOn.parkAndRideByFlat[10 * size + 10] === 1 && prOn.state.parkAndRideTrips > 0,
    { flag: prOn.parkAndRideByFlat[10 * size + 10], trips: prOn.state.parkAndRideTrips }
  );
  const grid6 = grid5.map((row: any[]) => row.map((t: any) => ({ ...t, building: { ...t.building } })));
  grid6[8][9] = makeTile('grass');
  const prOff = runParkingLayer(prTown, grid6, size, clock9, cfg);
  check('没有轨道站时 P+R 不生效', prOff.parkAndRideByFlat[10 * size + 10] === 0 && prOff.state.parkAndRideTrips === 0);

  // ---- 自行车停放点 ----
  const grid7 = makeScene();
  grid7[8][10] = makeParkedTile('bike_parking');
  const bikeRes = runParkingLayer(town, grid7, size, clock9, cfg);
  check(
    '自行车停放点提供容量并覆盖周边骑行目的地',
    bikeRes.state.bikeCapacity === 36 && bikeRes.bikeParkingByFlat[11 * size + 10] === 1 && bikeRes.state.totalCapacity === 0,
    { bike: bikeRes.state.bikeCapacity, covered: bikeRes.bikeParkingByFlat[11 * size + 10] }
  );

  // ---- 满意度：停车不足扣分 ----
  const satServices: any = {
    police: Array.from({ length: size }, () => Array(size).fill(60)),
    fire: Array.from({ length: size }, () => Array(size).fill(60)),
    health: Array.from({ length: size }, () => Array(size).fill(60)),
    education: Array.from({ length: size }, () => Array(size).fill(60)),
    power: Array.from({ length: size }, () => Array(size).fill(true)),
    water: Array.from({ length: size }, () => Array(size).fill(true)),
  };
  const satGrid = makeGrid(size);
  satGrid[5][5] = makeTile('house_small', { building: { ...makeTile('house_small').building, population: 100 } });
  satGrid[5][5].sim = { accessibility: 80, landValue: 70, noise: 10, pollution: 0, developScore: 0 };
  const satNodes: any[] = [{ x: 5, y: 5, type: 'health', capacity: 100, load: 100, eta: 0.9, etaCache: new Map(), validUntilTick: 0 }];
  const satBase: any = { ...createInitialGameState(size, 'sat').realismMetrics, peakCongestion: 0.2 };
  const satGood = computeSatisfaction(satGrid, size, satServices, satNodes, { ...satBase, parkingSatisfactionRate: 1 }, cfg);
  const satBad = computeSatisfaction(satGrid, size, satServices, satNodes, { ...satBase, parkingSatisfactionRate: 0 }, cfg);
  check('停车满足率下降会拉低居住满意度', satGood.list[0].score - satBad.list[0].score >= cfg.parking.satisfactionPenalty - 0.2, { good: satGood.list[0].score, bad: satBad.list[0].score });

  // ---- simulateTick 集成：状态写回、指标与地块压力 ----
  const simTown: any = createInitialGameState(30, 'SimParkTown');
  const simGrid = makeGrid(30);
  for (let x = 6; x < 24; x++) simGrid[15][x] = makeTile('road');
  simGrid[13][10] = makeTile('office_high', { building: { ...makeTile('office_high').building, jobs: 200, constructionProgress: 100, powered: true, watered: true } });
  simGrid[17][12] = makeTile('apartment_high', { building: { ...makeTile('apartment_high').building, population: 200, constructionProgress: 100, powered: true, watered: true } });
  simGrid[14][14] = makeParkedTile('parking_garage');
  simGrid[14][15] = makeTile('empty');
  simGrid[15][14] = makeTile('empty');
  simGrid[15][15] = makeTile('empty');
  simGrid[10][10] = makeTile('power_plant');
  simGrid[10][11] = makeTile('empty');
  simGrid[11][10] = makeTile('empty');
  simGrid[11][11] = makeTile('empty');
  simGrid[10][16] = makeTile('water_tower');
  simGrid[16][20] = makeTile('water_tower');
  simTown.grid = simGrid;
  simTown.gridSize = 30;
  const simAfter: any = simulateTick(simTown);
  check(
    'simulateTick 产出停车场状态与停车指标',
    !!simAfter.parking && Array.isArray(simAfter.parking.lots) &&
      simAfter.parking.lots.length === 1 && simAfter.parking.lots[0].type === 'parking_garage' &&
      typeof simAfter.realismMetrics.parkingSatisfactionRate === 'number' &&
      simAfter.realismMetrics.parkingCapacity >= 0 &&
      typeof simAfter.realismMetrics.parkingSearchMinutes === 'number',
    { lots: simAfter.parking?.lots?.length, m: simAfter.realismMetrics.parkingSatisfactionRate }
  );
  check('simulateTick 把停车压力写回建筑地块 sim', typeof simAfter.grid[13][10].sim?.parkingStress === 'number');

  // ---- 存档迁移与清洗 ----
  const initialParking = createInitialParkingState();
  check('初始停车状态：无需求时满足率为 1', initialParking.satisfactionRate === 1 && initialParking.lots.length === 0);
  const normalizedGarbage = normalizeParkingState({ lots: [{ type: 'not_a_lot', x: 1, y: 2 }, { type: 'parking_lot', x: 3, y: 4, capacity: 6, occupied: 99, key: '3,4' }], satisfactionRate: 9 });
  check(
    '停车状态清洗：丢弃非法条目、占用率夹逼到容量',
    normalizedGarbage.lots.length === 1 && normalizedGarbage.lots[0].occupied === 6 && normalizedGarbage.lots[0].utilization === 1 && normalizedGarbage.satisfactionRate === 1
  );
  const migratedOld: any = migrateGameState({ grid: makeGrid(8), gridSize: 8, stats: { money: 1, population: 0 } } as any);
  check('旧存档迁移补齐 parking 字段', !!migratedOld.parking && Array.isArray(migratedOld.parking.lots) && migratedOld.parking.satisfactionRate === 1);
}

console.log(`\n结果：${pass} 通过，${fail} 失败`);
if (fail > 0) process.exit(1);
