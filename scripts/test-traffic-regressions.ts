import assert from 'node:assert/strict';
import { resolveRealismConfig, TICK_MINUTES } from '@/games/isocity/config/realism';
import { computeClock } from '@/games/isocity/realism/clock';
import { runTrafficLayer } from '@/games/isocity/realism/traffic';
import type { Trip } from '@/games/isocity/types/realism';
import { createInitialGameState } from '@/lib/simulation';

// 独立三格路，无其他出行。仅改变道路，直接核对到达人数、车流和路径。
const state = createInitialGameState(50, '返程回归');
const config = resolveRealismConfig();
const size = 12;
const sample = state.grid[0][0];
state.gridSize = size;
state.grid = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => ({
  ...sample, x, y, zone: 'none',
  building: { ...sample.building, type: 'grass', population: 0, jobs: 0 },
})));
const grid = state.grid;
const path = [3, 4, 5].map(x => ({ x, y: 4 }));
for (const { x, y } of path) grid[y][x].building.type = 'road';
const outbound: Trip = {
  id: 1, mode: 'car', originX: 3, originY: 3, destX: 5, destY: 3, destType: 'job',
  departTick: 32, path, pathIndex: 0, weight: 1,
};
function run(trip: Trip, tick: number) {
  return runTrafficLayer({ ...state, trips: [trip] }, grid, computeClock(2026, 1, 7, tick), config);
}

const arrival = run(outbound, 33);
assert.equal(arrival.avgArrivedCommuteMin, TICK_MINUTES);
const [home] = arrival.trips;
assert.equal(home.destType, 'home');
assert.equal(run(home, home.departTick - 1).roadStates['5,4'].flow, 0);
const departure = run(home, home.departTick);
assert.equal(departure.arrivedWeight, 0, '出发当步不能结算返程到达');
assert.equal(departure.roadStates['5,4'].flow, Math.round(100 / config.carOccupancy) / 100);
assert.equal(departure.roadStates['4,4'].flow, 0);
const returned = run(departure.trips[0], home.departTick + 1);
assert.equal(returned.avgArrivedCommuteMin, arrival.avgArrivedCommuteMin);
assert.equal(returned.trips.length, 0, '返程不再生成下一程');

// 旧存档中已预约的返程可能携带反转的去程路径。
const savedReturn = { ...home, path: [...path].reverse(), pathIndex: 0 };
const freight = run({ ...outbound, destType: 'freight', freight: true, weight: config.carOccupancy }, 33);
const [truck] = freight.trips;
assert.equal(truck.departTick, 35);
assert.equal(freight.arrivedWeight, 0);
grid[4][4].building.type = 'grass';
for (const trip of [home, savedReturn, truck]) {
  const blocked = run(trip, trip.departTick);
  assert.equal(blocked.arrivedWeight, 0, '断路不能结算到达');
  assert.equal(blocked.trips.length, 0, '无绕行路径时取消车辆行程');
  assert.equal(blocked.roadStates['5,4'].flow, 0);
}
assert.equal(run(outbound, 33).arrivedWeight, 0, '已在途的车不能穿过断路');

const bypass = [5, 4, 3].map(x => ({ x, y: 5 }));
for (const { x, y } of bypass) grid[y][x].building.type = 'road';
for (const trip of [savedReturn, truck]) {
  const rerouted = run(trip, trip.departTick);
  assert.deepEqual(rerouted.trips[0].path, [path[2], ...bypass, path[0]]);
  const finished = run(rerouted.trips[0], trip.departTick + 1);
  assert.ok(finished.roadStates['4,5'].flow > 0);
  assert.equal(finished.arrivedWeight, trip.freight ? 0 : 1);
  assert.equal(finished.trips.length, 0);
}
const enRoute = run(outbound, 33);
assert.ok(enRoute.roadStates['4,5'].flow > 0, '在途断路也要重新寻路');
assert.equal(enRoute.arrivedWeight, 1);
console.log('✓ 返程计时、断路取消、在途改道、旧存档和货运回程');
