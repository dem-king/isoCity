import assert from 'node:assert/strict';
import { createInitialGameState, simulateTick } from '@/lib/simulation';
import { hash01 } from '@/games/isocity/feedback/names';
import { migrateCitySave } from '@/lib/citySaveMigration';
import { restoreCare, syncCare } from '@/components/game/cityLife/medicalDispatch';
import { advanceHealth, healthBurden, RESIDENTIAL_TYPES, medicalStatus, patientHealth, recoveryUntil, reportIllness,
  residentAt, treatmentSeconds, type Healthcare, type HealthView } from '@/games/isocity/realism/healthcare';
import { normalizeHealthcare, resizeHealthcare } from '@/games/isocity/realism/healthcareSave';
import type { Tile } from '@/types/game';
import { computeClock } from '@/games/isocity/realism/clock';
import { drainAccidentOutcomes } from '@/games/isocity/realism/accidents';
import { buildCityIndex } from '@/components/game/cityLife/cityIndex';
import { createCityLifeRuntime } from '@/components/game/cityLife/engine';
import { advanceRescue, ambulanceAvailable, dispatchHome, DOCK_SECONDS } from '@/components/game/cityLife/rescue';
import { ambulanceMotion } from '@/components/game/roam/ambulance';
import { actorPose } from '@/components/game/roam/actors3d';
import { buildingEntrance, invalidateEntrances } from '@/components/game/entrances';
import { actorsOf, lockOn, resolveActor, type Fleet } from '@/components/game/follow/targets';
import type { EmergencyVehicle, WorldRenderState } from '@/components/game/types';

function setup() {
  const size = 16;
  const grid = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x): Tile => ({
    x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    building: {
      type: y === 7 ? 'road' : 'grass', level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
    },
  })));
  const place = (x: number, type: 'hospital' | 'apartment_low') => {
    for (const [i,j] of [[x+1,5],[x,6],[x+1,6]]) grid[j][i].building.type = 'empty';
    Object.assign(grid[5][x].building, { type, population: type === 'hospital' ? 0 : 20 });
  };
  place(2, 'hospital');
  place(7, 'apartment_low');
  const world: WorldRenderState = { grid, gridSize: size, speed: 1,
    clock: computeClock(2026,1,7,12) };
  const runtime = createCityLifeRuntime();
  const index = () => runtime.index = buildCityIndex({grid, gridSize: size, version: 1});
  index();
  const fleet: EmergencyVehicle[] = [], serial = { current: 13 };
  const call = () => dispatchHome(grid, runtime.index, fleet, serial, { x: 8, y: 6 });
  const tick = (v: EmergencyVehicle, dt: number) => advanceRescue(v, world, dt, new Map(), fleet);
  return { grid, runtime, call, fleet, tick, place, index };
}

{
  const { grid, call, fleet, tick } = setup();
  assert.equal(fleet.length, 0);
  call();
  assert.equal(fleet.length, 1);
  const v = fleet[0];
  const empty = { current: [] };
  const refs: Fleet = { ambulance: { current: fleet }, car: empty, ped: empty, train: empty, bike: empty, bus: empty };
  const actor = actorsOf(refs)[0], lock = lockOn(actor);
  assert.equal(actor.kind, 'ambulance');
  assert.equal(typeof call(), 'string', '同一医院不得重复派车');
  assert.deepEqual(v.path.map(p => p.x), [3,4,5,6,7]);
  const saved = structuredClone(v);
  tick(v, 0);
  assert.deepEqual(v, saved);
  let picked = false, delivered = false, crossed = false, transferred = false;
  const e = buildingEntrance(grid, 2, 5)!;
  const bay = e.forecourt!.emergency!;
  assert.ok(Math.abs(bay.x - e.forecourt!.centre.x) > .15);
  const parked = ambulanceMotion(v, grid).van;
  assert.equal(parked.x, bay.x);
  assert.equal(parked.z, bay.z);
  let prev = parked;
  for (let frame = 0; frame < 3600; frame++) {
    if (!tick(v, 1/30)) break;
    const m = ambulanceMotion(v, grid);
    const p = actorPose(actor, grid);
    assert.ok(Math.hypot(m.van.x-prev.x, m.van.z-prev.z) < .07, '救护车不能在道路与院内之间跳跃');
    prev = m.van;
    assert.deepEqual(p, m.focus);
    assert.ok(Number.isFinite(p.x+p.z+p.lift+p.dx+p.dz));
    assert.equal(resolveActor(actorsOf(refs), lock)?.entity, v);
    if (v.state === 'responding' && p.interior?.open === 1 && m.patient === m.team && m.team) {
      assert.equal(p.interior.entrance.type, 'apartment_low');
      picked = true;
    }
    if (v.state === 'returning') {
      assert.ok(picked && m.aboard && !m.patient);
      transferred = true;
    }
    if (v.state === 'admitting' && v.respondTime > DOCK_SECONDS) {
      assert.equal(m.van.x, bay.x);
      assert.equal(m.van.z, bay.z);
      if (p.interior?.open === 1 && p.interior.inside) crossed = true;
    }
    if (v.state === 'treating') {
      assert.ok(p.interior?.inside && p.interior.entrance === e && m.team && m.team === m.patient);
      delivered = true;
    }
  }
  assert.ok(picked && transferred && crossed && delivered && v.respondTime >= treatmentSeconds(v.rescue!.severity));
  assert.deepEqual(drainAccidentOutcomes(), [], '居民呼救不得计入事故');
  console.log('✓ 住户呼救、同车跟随、住宅门口接人、装载、急诊倒车、开门和室内治疗');
}

{
  const { grid, call, tick, fleet, place, index } = setup();
  grid[7][5].building.type = 'grass';
  assert.equal(typeof call(), 'string');
  assert.equal(fleet.length, 0);
  grid[7][5].building.type = 'road';
  grid[5][7].building.population = 0;
  assert.equal(typeof call(), 'string');
  grid[5][7].building.population = 10;
  place(13, 'hospital');
  index();
  const v = call();
  assert.ok(typeof v !== 'string');
  assert.equal(v.stationX, 2);
  assert.equal(typeof call(), 'string', '同一地址已有任务，不能再叫第二辆车');
  tick(v, 10);
  tick(v, v.rescue!.pickupSeconds);
  assert.equal(v.state, 'returning');
  grid[5][2].building.powered = false;
  grid[7][10].building.type = 'grass';
  tick(v, .1);
  assert.equal(v.state, 'awaiting_route');
  tick(v, 4);
  assert.equal(v.state, 'awaiting_route');
  assert.ok(ambulanceMotion(v, grid).aboard);
  grid[7][10].building.type = 'road';
  invalidateEntrances(grid);
  tick(v, 3);
  assert.equal(v.rescue!.hospital.x, 13);
  assert.equal(ambulanceAvailable(fleet, {x: 13, y: 5}), false, '接诊医院需保留转送车位');
  assert.equal(v.path[0].x, 7);
  tick(v, 10);
  tick(v, v.rescue!.admissionSeconds);
  assert.equal(v.state, 'treating');
  assert.equal(tick(v, treatmentSeconds(v.rescue!.severity)), false);
  assert.deepEqual(drainAccidentOutcomes(), []);
  console.log('✓ 无路、空屋、重复呼叫、回程医院停电、等待通路与转送其他医院');
}

{
  // A junction is not a suitable driveway. Transfer from the actual curb.
  const { grid, call, tick, index } = setup();
  grid[8][3].building.type = 'road';
  index();
  const e = buildingEntrance(grid, 2, 5)!;
  assert.ok(!e.forecourt);
  const v = call();
  assert.ok(typeof v !== 'string');
  tick(v, 10);
  tick(v, v.rescue!.pickupSeconds);
  tick(v, 10);
  assert.equal(v.state, 'admitting');
  const curb = ambulanceMotion(v, grid).van;
  tick(v, v.rescue!.admissionSeconds);
  const inside = ambulanceMotion(v, grid);
  assert.deepEqual(inside.van, curb);
  assert.ok(inside.focus.interior?.inside && inside.patient === inside.team);
  console.log('✓ 路口医院没有可用院内车位时从路缘送入急诊');
}

{
  const { grid, fleet, runtime, index, tick } = setup();
  const view: HealthView = { grid, tick: 100 };
  const submit = (slot: number) => {
    const reply = reportIllness(view, grid[5][7], slot);
    assert.ok(typeof reply !== 'string');
    view.healthcare = reply;
  };
  const serial = { current: 15 };
  const sync = (force = true) => {
    view.healthcare = syncCare(view, runtime, fleet, serial, new Map(), force);
    return view.healthcare!;
  };
  submit(1);
  const c = view.healthcare!.cases[0];
  assert.equal(typeof reportIllness(view, grid[5][7], 1), 'string', '同一人不能重复发病');
  assert.equal(typeof reportIllness(view, grid[5][7], 20), 'string', '不得超出本楼人口');
  grid[5][2].building.powered = false;
  index();
  assert.ok(sync().cases[0].reason);
  assert.equal(fleet.length, 0);
  assert.equal(runtime.unavailable.get('7,5'), 1);
  view.tick += 10;
  assert.ok(patientHealth(c, view.tick) < patientHealth(c, c.onset));
  assert.ok(healthBurden(view.healthcare, view.tick, 20) > 0);
  grid[5][2].building.powered = true;
  index();
  runtime.gameTime += 3;
  const enRoute = sync(false);
  assert.equal(enRoute.cases[0].person.id, c.person.id);
  assert.equal(enRoute.cases[0].vehicle?.state, 'dispatching');
  const v = fleet[0];
  tick(v, 12);
  assert.equal(sync(false).cases[0].vehicle?.state, 'responding');
  assert.equal(enRoute.cases[0].vehicle?.state, 'dispatching', '存档不能跟随可变车辆一起变化');
  tick(v, v.rescue!.pickupSeconds);
  tick(v, 1.77);
  view.tick++;
  const loaded = sync(false);
  assert.equal(loaded.cases[0].pickedUp, view.tick);
  assert.equal(loaded.cases[0].vehicle?.state, 'returning');
  const original = createInitialGameState(32, '医疗', 'plain');
  for (const row of grid) for (const t of row) original.grid[t.y][t.x] = t;
  const save = JSON.stringify({ ...original, tick: view.tick, healthcare: loaded });
  const recovered = migrateCitySave(JSON.parse(save));
  const restored = recovered.healthcare!;
  assert.equal(recovered.grid[5][7].building.type, c.home!.type);
  assert.equal(recovered.grid[5][2].building.type, 'hospital');
  assert.equal(residentAt(recovered.grid[5][7], c.person.slot)?.id, c.person.id);
  assert.equal(restored.cases[0].person.id, c.person.id);
  const resized = resizeHealthcare(restored, 15, 46);
  assert.equal(resized.cases[0].vehicle!.tileX, v.tileX + 15);
  assert.equal(resized.cases[0].vehicle!.rescue!.home!.x, 22);
  assert.equal(residentAt({ ...grid[5][7], x: 22, y: 20 }, 1, 15)?.id, c.person.id);
  const bad = structuredClone(restored);
  bad.cases[0].vehicle!.path = [];
  assert.equal(normalizeHealthcare(bad, 16, view.tick)?.cases[0].vehicle, undefined);
  const location = ambulanceMotion(v, grid).van;
  fleet.length = 0;
  serial.current = 0;
  for (let i=0; i<2; i++) restoreCare(restored, fleet, serial, new Map());
  assert.equal(fleet.length, 1, '反复恢复不得重复生成车辆');
  const resumed = fleet[0];
  assert.ok(serial.current > resumed.id);
  assert.deepEqual(ambulanceMotion(resumed, grid).van, location);
  view.healthcare = restored;
  tick(resumed, 8);
  assert.equal(sync().cases[0].vehicle?.state, 'admitting');
  assert.equal(sync().cases[0].admitted, undefined);
  tick(resumed, resumed.rescue!.admissionSeconds);
  assert.equal(sync().cases[0].admitted, view.tick);
  const freshFleet: EmergencyVehicle[] = [];
  const reloaded = syncCare(view, createCityLifeRuntime(), freshFleet, { current: 0 }, new Map())!;
  assert.equal(reloaded.completed, 0, '恢复画布前不可把治疗中的患者结算为出院');
  assert.equal(freshFleet[0].state, 'treating');
  assert.equal(freshFleet[0].rescue?.patient?.id, c.id);
  const admittedHealth = patientHealth(view.healthcare.cases[0], view.tick);
  assert.ok(tick(resumed, treatmentSeconds(c.severity) - 1));
  assert.ok(patientHealth(sync().cases[0], view.tick) > admittedHealth);
  assert.ok(!tick(resumed, 1));
  fleet.pop();
  view.tick += 7;
  const discharged = sync();
  assert.equal(discharged.completed, 1);
  assert.equal(sync().completed, 1);
  const record = discharged.cases[0];
  assert.equal(medicalStatus(record, view.tick), '出院休养');
  assert.equal(typeof reportIllness(view, grid[5][7], 1), 'string');
  view.tick = recoveryUntil(record);
  assert.equal(medicalStatus(record, view.tick), '已康复');
  assert.equal(patientHealth(record, view.tick), 100);
  assert.equal(healthBurden(discharged, view.tick, 20), 0);
  sync();
  assert.equal(runtime.unavailable.size, 0);
  submit(1);
  assert.equal(view.healthcare.cases[0].person.id, c.person.id);
  assert.notEqual(view.healthcare.cases[0].id, c.id);
  console.log('✓ 具名住户、断电排队、自动重派、送医中存读档、扩城、出院休养和复诊');
}

{
  const { grid, runtime, fleet, place, index } = setup();
  place(10, 'apartment_low');
  index();
  const view: HealthView = { grid, tick: 100 };
  for (const x of [10, 7]) {
    const result = reportIllness(view, grid[5][x], 0);
    assert.ok(typeof result !== 'string');
    view.healthcare = result;
    result.cases[0].severity = x === 10 ? 'serious' : 'minor';
  }
  const next = syncCare(view, runtime, fleet, { current: 0 }, new Map(), true)!;
  assert.equal(fleet.length, 1);
  assert.equal(fleet[0].rescue?.home?.x, 10, '先接较远的重症患者');
  assert.ok(next.cases.find(c => c.home?.x === 7)?.reason);
  let sample: Healthcare | undefined;
  for (let tick = 24; tick < 24000 && !sample; tick += 24) {
    sample = advanceHealth({ grid, tick }, [], '测试');
    assert.deepEqual(sample, advanceHealth({ grid, tick }, [], '测试'));
  }
  assert.ok(sample?.cases[0].home);
  console.log('✓ 恶化等待、重症优先、自动发病可复现');
}


{
  const { grid, runtime, fleet, index } = setup();
  const tile = grid[5][7];
  tile.building.type = 'sky_residence_tower';
  index();
  const view: HealthView = { grid, tick: 100 };
  const id = { current: 12 };
  const sync = () => view.healthcare = syncCare(view, runtime, fleet, id, new Map());
  sync();
  const call = reportIllness(view, tile, 3);
  assert.ok(typeof call !== 'string');
  view.healthcare = call;
  const book = sync();
  assert.equal(fleet.length, 1, '新的住宅呼叫应立即处理，无须等待重试计时器');
  assert.equal(sync(), book, '同一模拟步内避免重复生成快照');
  const v = fleet[0];
  const { tick } = view;
  const world = { grid, speed: 1 } as WorldRenderState;
  assert.ok(advanceRescue(v, world, 12, new Map(), fleet));
  assert.equal(v.state, 'responding');
  const p = ambulanceMotion(v, grid).patient!;
  assert.ok(p.x >= 6.5 && p.x <= 8.5 && p.z > 6.5 && p.z < 7, '在住宅塔临街的人行道接人');
  assert.equal(sync()?.cases[0].vehicle?.state, 'responding');
  assert.equal(view.tick, tick);
  for (const type of RESIDENTIAL_TYPES) {
    tile.building.type = type;
    assert.ok(residentAt(tile, 0), type);
  }
  console.log('✓ 新呼叫即时派车，住宅塔在临街人行道接人，同一帧不重复写入');
}

{
  const city = createInitialGameState(32, '医疗模拟', 'plain', 12);
  city.disastersEnabled = false;
  city.tick = 71;
  let seed = 0;
  do city.id = 'clinic-' + seed++; while (hash01(city.id + '/illness/72') > .02);
  const { grid } = setup();
  for (const row of grid) for (const t of row) city.grid[t.y][t.x] = t;
  city.grid[5][7].building.population = 100;
  city.grid[9][6].building.type = 'power_plant';
  city.grid[9][9].building.type = 'water_tower';
  const next = simulateTick(city);
  assert.equal(next.tick, 72);
  assert.equal(next.healthcare?.cases.length, 1);
  const c = next.healthcare!.cases[0];
  assert.deepEqual(c.home, { x: 7, y: 5, type: 'apartment_low' });
  assert.equal(c.onset, next.tick);
  assert.ok(!city.healthcare, '不能修改上一步的城市');
  const base = simulateTick({ ...next, healthcare: undefined });
  const result = simulateTick(next);
  const burden = healthBurden(result.healthcare, result.tick, result.stats.population);
  assert.ok(burden > 0);
  assert.equal(result.stats.health, base.stats.health - burden);
  const rt = createCityLifeRuntime(), fleet: EmergencyVehicle[] = [];
  rt.index = buildCityIndex({grid: result.grid, gridSize: result.gridSize, version: 1});
  const dispatched = syncCare(result, rt, fleet, { current: 1 }, new Map());
  assert.equal(dispatched!.cases[0].vehicle?.rescue?.patient?.person.id, c.person.id);
  assert.equal(rt.unavailable.get('7,5'), 1);
  console.log('✓ 城市模拟步触发自然发病、健康指标变化、出行扣减及实际派车');
}

{
  for (const reachable of [true, false]) {
    const { grid, runtime, fleet, index } = setup();
    if (!reachable) grid[7][9].building.type = 'grass';
    index();
    const view: HealthView = { grid, tick: 40 };
    const reported = reportIllness(view, grid[5][7], 1);
    assert.ok(typeof reported !== 'string');
    view.healthcare = reported;
    const incidents = new Map([['11,7', { x: 11, y: 7, severity: 'serious' as const, vehicleId: null,
      timeRemaining: 25, totalTime: 40, dispatchSeconds: 0 }]]);
    const result = syncCare(view, runtime, fleet, { current: 1 }, incidents)!;
    assert.equal(fleet.length, reachable ? 0 : 1);
    if (reachable) assert.match(result.cases[0].reason!, /交通事故优先/);
  }
  console.log('✓ 仅可达的交通事故优先派车，孤立路网不会占用其他地区的救护车');
}
