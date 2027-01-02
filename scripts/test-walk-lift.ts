import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState, getBuildingSize } from '@/lib/simulation';
import { createFreeCamera } from '@/components/game/roam/freeCamera';
import { buildingEntrance } from '@/components/game/entrances';
import { elevatorPlan, floorEntrance } from '@/components/game/roam/elevator';

const types = ['office_high', 'office_low', 'finance_tower', 'glass_office', 'mall', 'neighborhood_mall',
  'apartment_low', 'brick_apartments', 'apartment_high'] as const;
const state = createInitialGameState(16, '步行搭梯', 'plain', 38);
const x = 6, y = 6;
for (const row of state.grid) for (const tile of row) {
  Object.assign(tile, { heightLevel: 1, terrainWater: false, zone: 'none' });
  Object.assign(tile.building, { type: 'grass', constructionProgress: 100, abandoned: false, powered: true });
}

for (const type of types) for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
  const city = { ...state, grid: structuredClone(state.grid) };
  const { width, height } = getBuildingSize(type);
  for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) {
    city.grid[y + j][x + i].building.type = i || j ? 'empty' : type;
  }
  city.grid[y][x].building.flipped = dx + dz < 0;
  city.grid[y + (dz > 0 ? height : dz)][x + (dx > 0 ? width : dx)].building.type = 'road';
  const base = buildingEntrance(city.grid, x, y)!;
  const top = elevatorPlan(base)!.floors - 1;
  const camera = new THREE.PerspectiveCamera();
  const free = createFreeCamera(camera, new THREE.Vector3(x, 0, y), true);
  assert.ok(free.enter('walk', city, { x, y }));
  function walk(forward = 0, frames = 1) {
    for (let i = 0; i < frames; i++) free.update(city, { forward, right: 0, up: 0, fast: false }, 1 / 30);
  }
  assert.equal(free.callLift(top), false);
  walk(1, 230);
  assert.ok(free.liftPanel()?.ready, type + ' 从人行道步行至候梯区');
  assert.equal(free.callLift(-1), false);
  assert.equal(free.callLift(top + 1), false);
  function ride(to: number) {
    assert.ok(free.callLift(to), type + ' 选层');
    assert.equal(free.callLift(to), false);
    const phases = new Set();
    for (let i = 0; i < 430; i++) {
      if (i === 34) city.grid = structuredClone(city.grid);
      const old = camera.position.clone();
      walk(0);
      assert.ok(old.distanceTo(camera.position) < .053, '镜头应连续');
      const p = free.liftPanel();
      if (!p?.phase) break;
      phases.add(p.phase);
    }
    assert.ok(phases.has('boarding') && phases.has('riding') && phases.has('leaving'));
    assert.equal(free.liftPanel()?.floor, to, type + ' 到站');
    walk(0, 12);
    assert.ok(Math.abs(camera.position.y - floorEntrance(base, to).threshold.lift - .082) < .00001);
  }
  ride(top);
  walk(1, 220);
  assert.equal(free.liftPanel()?.floor, top, type + ' 上层不能穿过窗户到街道');
  walk(-1, 240);
  assert.ok(free.liftPanel()?.ready, type + ' 从房间走回候梯区');
  ride(0);
  walk(1, 240);
  assert.ok(!free.visit?.inside, type + ' 首层走出建筑');
  free.leave();
  assert.equal(free.liftPanel(), null);
  free.enter('walk', city, { x, y });
  walk(1, 230);
  assert.ok(free.callLift(top));
  walk(0, 114);
  city.grid = structuredClone(state.grid);
  walk(0);
  assert.equal(free.liftPanel(), null, '撤除建筑应结束乘梯');
}
console.log('✓ 9 种建筑 × 4 朝向，门口步行、选层、乘梯、顶层防穿墙、下楼出门和拆除');

