import assert from 'node:assert/strict';
import { lockOn } from '@/components/game/follow/targets';
import { interiorPose } from '@/components/game/entrances';
import { villaCarsAway } from '@/components/game/villaParking';
import { vehicleVisitFixture as setup } from './vehicle-visit-fixture';

function visit(mode: 'car' | 'bike' | 'villa', blockParking = false) {
  const { deps, runtime, grid, tick, first } = setup(mode);
  const look = first.kind === 'car' ? first.entity.driver!.appearance : first.entity.journey!.appearance;
  assert.ok(look);
  let walkedIn = false, shopped = false, collected = false, returned = false, home = false, done = false;
  let visitorId: number | undefined;
  for (let frame = 0; frame < 4500; frame++) {
    const actor = tick();
    if (!actor) { done = true; break; }
    if (actor.kind === 'ped') {
      const p = actor.entity;
      assert.equal(p.shirtColor, look.shirtColor);
      assert.equal(p.skinColor, look.skinColor);
      if (p.returningHome) {
        if (!blockParking) {
          assert.ok(returned);
          assert.equal(p.vehicleHandoff?.mode, first.kind);
          if (mode === 'villa') {
            assert.ok(p.vehicleHandoff.mode === 'car' && p.vehicleHandoff.car.parking?.progress === 1);
            assert.ok(!villaCarsAway(deps.carsRef.current, runtime.pending).has('2,3'));
          }
        }
        assert.ok(p.hasBag);
        if (interiorPose(p, grid)?.inside) home = true;
        continue;
      }
      visitorId ??= p.id;
      assert.equal(p.id, visitorId);
      assert.equal(runtime.pending.length, 1);
      assert.equal(runtime.pending[0].parked, p.vehicleHandoff);
      assert.equal(runtime.pending[0].visitor, p);
      if (mode === 'villa') assert.ok(villaCarsAway(deps.carsRef.current, runtime.pending).has('2,3'));
      if (p.state === 'alighting_transit') {
        assert.equal(p.tileX, 19);
        assert.deepEqual(p.path, [{ x: 19, y: 5 }, { x: 20, y: 5 }]);
        walkedIn = true;
      }
      if (p.state === 'inside_building' && !shopped && interiorPose(p, grid)?.activity === 'checkout') {
        assert.ok(walkedIn);
        shopped = true;
        if (blockParking) {
          // 原机动车位改成步道。行人仍能走回家，不能把车挪去相邻道路返程。
          grid[5][19].building.type = 'pedestrian_path';
          deps.gridVersionRef.current++;
        }
      }
      if (p.state === 'boarding_transit') {
        assert.ok(shopped && p.hasBag);
        assert.equal(p.journey?.walkTo, 'vehicle');
        assert.equal(p.tileX, 19);
        collected = true;
      }
    } else if (actor.kind === 'car' || actor.kind === 'bike') {
      if (!walkedIn) continue;
      assert.equal(actor.kind, first.kind);
      assert.equal(actor.entity.color, first.entity.color);
      assert.equal(runtime.pending.length, 0);
      const back = actor.kind === 'car' ? actor.entity.driver : actor.entity.journey;
      assert.ok(collected && back?.leg === 'inbound');
      assert.deepEqual(back.appearance, { ...look, hasBag: true });
      if (!returned) {
        assert.equal(actor.entity.tileX, 19);
        assert.equal(actor.entity.departingFrom?.mode, first.kind);
      }
      if (actor.entity.fadeIn === 1) assert.equal(actor.entity.departingFrom, undefined);
      if (actor.kind === 'bike' && first.kind === 'bike') {
        for (const key of ['kind', 'helmetColor', 'hasBox', 'boxColor', 'shirtColor'] as const) {
          assert.equal(actor.entity[key], first.entity[key]);
        }
      }
      returned = true;
    }
  }
  assert.ok(walkedIn && shopped && home && done, '同一人必须经过门槛到店结账、返家进屋后才结束');
  assert.equal(returned, !blockParking);
  assert.equal(runtime.pending.length, 0);
}

const original = Math.random;
try {
  Math.random = () => .85;
  visit('car');
  visit('villa');
  visit('bike');
  visit('car', true);
  {
    const { grid, deps, runtime, first, tick } = setup('car');
    for (const [x, y] of [[20, 3], [20, 5], [19, 4], [21, 4]]) grid[y][x].building.type = 'house_small';
    deps.gridVersionRef.current++;
    let waited = false;
    let drivingBack = false;
    for (let frame = 0; frame < 1800; frame++) {
      const current = tick();
      if (runtime.pending.length) {
        waited = true;
        assert.equal(runtime.pending[0].parked, undefined);
        assert.equal(runtime.pending[0].journeyId, lockOn(first).journeyId);
      }
      assert.notEqual(current?.kind, 'ped', '入口被封时不能穿过邻居进入店铺');
      if (current?.kind === 'car' && current.entity.driver?.leg === 'inbound') {
        drivingBack = true;
        assert.equal(current.entity.color, first.entity.color);
        break;
      }
    }
    assert.ok(waited && drivingBack, '无入口建筑按原时钟等待，仍然开原车返回');
  }
  {
    const { first, runtime, tick } = setup('bike');
    first.entity.maxAge = 0;
    for (let i = 0; i < 10; i++) tick();
    assert.equal(runtime.pending.length, 0, '途中超时的骑行者不能从没到过的店里返程');
  }
  Math.random = () => .55;
  visit('bike');
} finally {
  Math.random = original;
}
console.log('✓ 自驾、别墅停车、自行车与电动车全程跟随，结账取原车、返家进门、车位禁行改步行');
