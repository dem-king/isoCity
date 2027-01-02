import assert from 'node:assert/strict';
import { vehicleVisitFixture } from './vehicle-visit-fixture';
import { createCityLifeRuntime, stepCityLife } from '@/components/game/cityLife/engine';
import { curbStats } from '@/components/game/cityLife/curbParking';
import { parkedPose } from '@/components/game/roam/curbPose';
import { getOneWayDirection } from '@/components/game/utils';
import type { Car } from '@/components/game/types';

function competition() {
  const { grid, deps, runtime, first } = vehicleVisitFixture('car');
  const cyclist = vehicleVisitFixture('bike').first;
  assert.ok(first.kind === 'car' && cyclist.kind === 'bike');
  const template = first.entity, bike = cyclist.entity;
  deps.carsRef.current = [];
  const step = (dt = .1) => {
    runtime.tripAccumulator = 0;
    stepCityLife(deps, runtime, dt);
  };
  const arrive = (id: number, x = 19) => {
    const car = structuredClone(template);
    car.id = id;
    car.driver!.journeyId = id;
    car.driver!.path = [{ x: x - 1, y: 5 }, { x, y: 5 }];
    car.tileX = x;
    car.tileY = 5;
    car.driver!.arrived = true;
    car.driver!.pathIndex = 1;
    car.unloadTimer = .65;
    deps.carsRef.current.push(car);
    return car;
  };
  const arriveBike = (id: number) => {
    const v = structuredClone(bike);
    v.journeyId = id;
    v.id = id;
    v.journey!.homeX = 2;
    v.direction = 'north';
    v.goal = { x: 19, y: 5 };
    v.tileX = 19;
    v.tileY = 5;
    v.arrived = true;
    v.fadeOut = .65;
    deps.nonMotorizedVehiclesRef.current.push(v);
    return v;
  };
  return { grid, deps, runtime, arrive, arriveBike, step };
}

function reachTarget(car: Car) {
  const driver = car.driver!;
  const end = driver.path.at(-1)!;
  car.tileX = end.x;
  car.tileY = end.y;
  driver.pathIndex = driver.path.length - 1;
  driver.arrived = true;
  car.unloadTimer = .65;
}

function sharedBays() {
  const { runtime, grid, arrive, arriveBike, step, deps } = competition();
  // 两个不同家庭、相反方向、两类车在同一帧抵达同一路段。
  grid[4][4].building = { ...grid[4][2].building };
  deps.gridVersionRef.current++;
  arrive(10);
  const bike = arriveBike(11);
  bike.journey!.homeX = 4;
  step();
  assert.deepEqual(curbStats(runtime, 19, 5), {
    capacity: 2, occupied: 2, cars: 1, bikes: 1, waiting: 0, rerouting: 0, diversions: 0,
  });
  const [a, b] = runtime.pending.map(p => p.parked!);
  assert.notEqual(a.bay!.key, b.bay!.key);
  const pa = parkedPose(a, grid), pb = parkedPose(b, grid);
  assert.ok(Math.hypot(pa.x - pb.x, pa.z - pb.z) > .2, '两方向不能把同一物理位置算成两个车位');
  for (const v of [a, b]) {
    const p = parkedPose(v, grid);
    assert.deepEqual([p.x, p.z], [v.bay!.cx, v.bay!.cy]);
  }
  const seeker = arrive(12);
  step();
  const search = seeker.curbSearch;
  assert.ok(search?.state === 'rerouting' && search.target.x === 20);
  assert.equal(curbStats(runtime).occupied, 2, '途中不能提前霸占车位');
  assert.equal(seeker.driver!.arrived, false);
  assert.equal(seeker.unloadTimer, undefined);
  assert.deepEqual(seeker.driver!.path, [{ x: 19, y: 5 }, { x: 20, y: 5 }]);
  // 两位新客先抵达，原车到场后必须再次寻位。
  arrive(13, 20);
  arrive(14, 20);
  step();
  reachTarget(seeker);
  step();
  assert.equal(curbStats(runtime).occupied, 4);
  assert.equal(curbStats(runtime).diversions, 2);
  assert.equal(seeker.driver!.journeyId, 12);
  assert.notEqual(seeker.driver!.path.at(-1)!.x, 20);
  reachTarget(seeker);
  step();
  const actual = runtime.pending.find(p => p.journeyId === 12)!;
  assert.ok(actual.parked?.mode === 'car' && actual.parked.car === seeker);
  assert.equal(actual.parked.bay!.x, seeker.tileX);
  assert.deepEqual(actual.visitor!.path[0], { x: seeker.tileX, y: 5 });
  assert.deepEqual(actual.visitor!.path.at(-1), { x: 20, y: 5 });
  assert.equal(curbStats(runtime).occupied, 5);
  assert.equal(curbStats(runtime).rerouting, 0);
  assert.equal(curbStats(createCityLifeRuntime()).occupied, 0, '独立城市和重载无共享车位');
  grid[4][20].building.type = 'grass';
  deps.gridVersionRef.current++;
  step();
  assert.equal(curbStats(runtime).occupied, 0, '拆楼撤销所有到访车辆');
  assert.equal(runtime.pending.length, 0);
  assert.equal(deps.pedestriansRef.current.length, 5, '原访客仍从当前位置回家');
  assert.ok(deps.pedestriansRef.current.every(p => p.returningHome && !p.vehicleHandoff));
}

function waitForBay() {
  const { runtime, grid, deps, arrive, arriveBike, step } = competition();
  for (let x = 15; x < grid.length; x++) if (x !== 19) grid[5][x].building.type = 'fire_lane';
  deps.gridVersionRef.current++;
  arrive(1);
  arrive(2);
  const bike = arriveBike(3);
  step();
  assert.equal(bike.curbSearch?.state, 'waiting');
  assert.equal(curbStats(runtime, 19, 5, 1).capacity, 2);
  assert.equal(curbStats(runtime).waiting, 1);
  const start = runtime.gameTime;
  deps.worldStateRef.current.speed = 0;
  step(40);
  assert.equal(runtime.gameTime, start);
  assert.equal(curbStats(runtime).waiting, 1);
  deps.worldStateRef.current.speed = 3;
  const leaving = runtime.pending[0].visitor!;
  leaving.returningHome = true;
  step(.5);
  assert.equal(curbStats(runtime).waiting, 0);
  assert.equal(curbStats(runtime, 19, 5).bikes, 1);
  assert.equal(curbStats(runtime).occupied, 2);
  const replacement = runtime.pending.find(p => p.journeyId === 3)!;
  assert.equal(replacement.parked?.mode, 'bike');
  grid[5][19].building.type = 'pedestrian_path';
  deps.gridVersionRef.current++;
  step();
  assert.equal(curbStats(runtime).occupied, 0, '改铺道路立即撤销无效车位');
  assert.equal(curbStats(runtime, 19, 5).capacity, 0);
}

function rebuiltBay() {
  const { runtime, grid, arrive, step, deps } = competition();
  arrive(4);
  step();
  const old = runtime.pending[0];
  const ped = old.visitor!;
  ped.state = 'inside_building';
  ped.activityProgress = .25;
  grid[5][19].building.type = 'grass';
  deps.gridVersionRef.current++;
  step();
  assert.equal(curbStats(runtime).occupied, 0);
  assert.ok(old.parked!.revoked);
  grid[5][19].building.type = 'road';
  deps.gridVersionRef.current++;
  arrive(5);
  step();
  const next = runtime.pending[1];
  assert.equal(next.parked!.bay!.key, old.parked!.bay!.key);
  ped.activityProgress = 1;
  step();
  assert.equal(runtime.pending.length, 1, '拆路前的访客改为步行，不能再开走旧车');
  assert.equal(runtime.curbs.occupied.get(next.parked!.bay!.key), next.parked);
}

function oneWayAndDemolition() {
  const { runtime, grid, arrive, step, deps } = competition();
  for (let x = 18; x < grid.length; x++) {
    grid[5][x].building.type = 'road_oneway';
    grid[5][x].building.flipped = false;
  }
  deps.gridVersionRef.current++;
  assert.equal(getOneWayDirection(grid, grid.length, 19, 5), 'north');
  arrive(6);
  arrive(7);
  step();
  const seeker = arrive(8);
  seeker.direction = 'north';
  step();
  assert.equal(seeker.curbSearch?.state, 'rerouting');
  assert.equal(seeker.driver!.path[1].x, 18, '较近的店门口要逆行才能到，必须选择顺行路段');
  grid[5][18].building.type = 'fire_lane';
  deps.gridVersionRef.current++;
  step();
  assert.equal(seeker.driver!.journeyId, 8);
  const next = seeker.curbSearch;
  assert.ok(next?.state === 'rerouting' && next.target.x < 18);
  assert.equal(curbStats(runtime, 18, 5).capacity, 0);
}

function noBay(mode: 'car' | 'bike') {
  const { grid, deps, runtime, tick, first } = vehicleVisitFixture(mode);
  for (const cell of grid[5]) cell.building.type = 'fire_lane';
  deps.gridVersionRef.current++;
  let outbound = false, inbound = false, home = false;
  for (let frame = 0; frame < 3000; frame++) {
    const actor = tick();
    assert.equal(curbStats(runtime).occupied, 0);
    if (!actor) break;
    if (actor.kind === 'ped') {
      assert.ok(actor.entity.returningHome && actor.entity.vehicleHandoff?.dropOff);
      home = true;
      continue;
    }
    if (actor.kind !== 'car' && actor.kind !== 'bike') continue;
    assert.equal(actor.entity.id, first.entity.id);
    const leg = actor.kind === 'car' ? actor.entity.driver!.leg : actor.entity.journey!.leg;
    if (actor.entity.curbSearch?.state === 'waiting') {
      assert.equal(actor.entity.fadeOut, undefined);
      if (actor.kind === 'car') assert.equal(actor.entity.unloadTimer, undefined);
      if (leg === 'outbound') outbound = true; else inbound = true;
    }
  }
  assert.ok(outbound && inbound && home, '无位时先等待，超时后原车沿合法路返家下客');
  assert.equal(runtime.pending.length, 0);
}

function curbsideRetail(mode: 'car' | 'bike') {
  const { grid, deps, runtime, tick, first } = vehicleVisitFixture(mode);
  grid[4][20].building.type = 'food_coffee';
  deps.gridVersionRef.current++;
  let sold = 0, collected = false, returned = false;
  deps.worldStateRef.current.checkout = request => {
    assert.ok(request.x === 20 && request.y === 4 && request.sku);
    sold++;
    return { requestedSku: request.sku, sku: request.sku, price: 15, substituted: false, tick: 1 };
  };
  for (let frame = 0; frame < 3000; frame++) {
    const actor = tick();
    if (!actor) break;
    if (actor.kind === 'ped' && actor.entity.state === 'boarding_transit') {
      assert.equal(sold, 1, '取车前完成结账');
      assert.equal(curbStats(runtime).occupied, 1);
      collected = true;
    } else if (collected && (actor.kind === 'car' || actor.kind === 'bike')) {
      assert.equal(actor.entity.color, first.entity.color);
      returned = true;
    }
  }
  assert.ok(collected && returned && sold === 1, '无室内模型的商户也要沿步道到店结账、原车返家');
}

function fullTrip(mode: 'car' | 'bike' | 'villa') {
  const { grid, deps, runtime, tick, first } = vehicleVisitFixture(mode);
  // 入口及相邻段禁停。只能沿合法道路改道到下一格，再走回店里。
  grid[5][19].building.type = grid[5][20].building.type = 'fire_lane';
  deps.gridVersionRef.current++;
  let diverted = false, shopped = false, collected = false, released = false, home = false;
  let key = '';
  for (let frame = 0; frame < 4500; frame++) {
    const actor = tick();
    if (!actor) break;
    if (actor.kind === 'ped') {
      const p = actor.entity;
      if (p.returningHome) {
        home = true;
        if (mode === 'villa') assert.equal(curbStats(runtime).occupied, 0);
        continue;
      }
      const bay = p.vehicleHandoff!.bay!;
      assert.ok(diverted);
      assert.equal(bay.x, 21);
      key ||= bay.key;
      assert.equal(key, bay.key);
      if (p.state === 'alighting_transit') {
        assert.deepEqual(p.path, [{ x: 21, y: 5 }, { x: 20, y: 5 }]);
      }
      if (p.state === 'inside_building') shopped = true;
      if (p.state === 'boarding_transit') {
        assert.ok(shopped && p.tileX === 21);
        collected = true;
      }
      assert.equal(curbStats(runtime).occupied, 1);
    } else if (actor.kind === 'car' || actor.kind === 'bike') {
      if (actor.entity.curbSearch?.state === 'rerouting') {
        assert.equal(actor.entity.id, first.entity.id);
        diverted = true;
      }
      if (!collected) continue;
      assert.equal(actor.entity.color, first.entity.color);
      if (actor.entity.departingFrom) {
        assert.equal(actor.entity.departingFrom.bay?.key, key);
        assert.equal(curbStats(runtime).occupied, 1, '并道期间不得把原位分给后来车辆');
      } else {
        // 骑行系统在调度器之后更新。本帧并道结束，下一调度帧可重新分配。
        if (released || actor.kind === 'car') assert.equal(curbStats(runtime).occupied, 0);
        released = true;
      }
    }
  }
  tick();
  assert.ok(diverted && shopped && collected && released && home);
  assert.equal(curbStats(runtime).occupied, 0);
  assert.equal(curbStats(runtime).diversions, 1);
}

const saved = Math.random;
try {
  Math.random = () => .85;
  sharedBays();
  waitForBay();
  rebuiltBay();
  oneWayAndDemolition();
  noBay('car');
  noBay('bike');
  curbsideRetail('car');
  curbsideRetail('bike');
  for (const mode of ['car', 'bike', 'villa'] as const) fullTrip(mode);
} finally {
  Math.random = saved;
}
console.log('✓ 全城路缘竞争、先到先停、改道及抢位重试、下车取车、冻结时钟、拆路拆楼和重载');
