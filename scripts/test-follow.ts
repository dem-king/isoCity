import assert from 'node:assert/strict';
import './test-follow-actors';
import './test-follow-camera';
import './test-follow-indoor';
import './test-follow-vehicle';
import { followResolution, followSeconds } from '@/components/game/follow/motion';
import { createPedestrian } from '@/components/game/pedestrianSystem';
import { createCyclist } from '@/components/game/nonMotorizedSystem';
import { describe } from '@/components/game/follow/details';
import { createInitialGameState } from '@/lib/simulation';
import type { Bus, Car, Train } from '@/components/game/types';
import {
  actorsOf, chooseActor, indoors, lockOn, resolveActor, sameActor, selectable, worldPoint, type Fleet,
} from '@/components/game/follow/targets';

const path = [{ x: 8, y: 7 }, { x: 9, y: 7 }, { x: 10, y: 7 }];
const walk = (id: number, journeyId: number) => {
  const p = createPedestrian(id, 8, 6, 10, 6, 'school', path, 0, 'south');
  p.journey = { mode: 'bus', purpose: 'school', leg: 'outbound', walkTo: 'stop', journeyId };
  return p;
};
const car: Car = {
  id: 0, tileX: 9, tileY: 7, direction: 'south', progress: 0.4,
  age: 0, maxAge: 100, speed: 0.5, color: '#cf2151', laneOffset: 4,
};
const bus: Bus = { ...car, stopTimer: 1, stops: [], path, pathIndex: 0, riders: [] };
const rail: Train = {
  ...car, type: 'metro', carriages: [], path, pathIndex: 0, atStation: false, stationWaitTimer: 0,
   riders: [],
};
const fleet: Fleet = {
  ped: { current: [walk(0, 7), walk(1, 8)] }, car: { current: [car] },
  bus: { current: [bus] }, train: { current: [rail] }, bike: { current: [] },
};
const rider = {
  journeyId: 7, homeX: 8, homeY: 6, destX: 10, destY: 6,
  destType: 'school', leg: 'outbound', purpose: 'school',
} as const;
const person = lockOn(actorsOf(fleet).find(a => a.kind === 'ped')!);
const service = lockOn(actorsOf(fleet).find(a => a.kind === 'bus')!);
const who = () => resolveActor(actorsOf(fleet), person);
const city = createInitialGameState(16, '行程');
city.grid[6][8].building.type = 'house_small';
city.grid[6][10].building.type = 'school';
city.districts = [
  { id: 'a', kind: 'community', name: '湖畔花园', cells: [104] },
  { id: 'b', kind: 'district', name: '滨湖区', cells: [104, 105, 106] },
];
const route = () => describe(person, {
  actor: who(), pending: undefined, grid: city.grid, actors: actorsOf(fleet), mode: 'chase', speed: 1, time: 0,
}, city).route;
assert.equal(route(), '湖畔花园 · 小住宅 → 滨湖区 · 学校');
assert.equal(person.journeyId, 7);
assert.equal(who()?.kind, 'ped');
fleet.ped.current.shift();
bus.riders = [{ ...rider, alightX: 9, alightY: 7 }];
assert.equal(who()?.kind, 'bus');
assert.equal(route(), '湖畔花园 · 小住宅 → 滨湖区 · 学校', '换乘后仍然指向原住址');
bus.riders = [];
rail.riders = [{ ...rider, mode: 'metro', alightStationX: 9, alightStationY: 7 }];
assert.equal(who()?.kind, 'train');
assert.equal(resolveActor(actorsOf(fleet), service)?.entity, bus, '直接选择公交时继续跟车');
rail.riders = [];
const alighted = walk(92, 7);
fleet.ped.current.push(alighted);
assert.equal(who()?.id, 92);
alighted.state = 'inside_building';
assert.ok(indoors(who()!) && !selectable(who()!));
assert.deepEqual(worldPoint(who()), { x: 10, y: 6 });
fleet.ped.current.pop();
assert.equal(who(), null, '不能跟到同地址的其他人');
assert.deepEqual(worldPoint(null, { journeyId: 7, fromX: 10, fromY: 6, toX: 8, toY: 6, at: 30 }), { x: 10, y: 6 });
fleet.bike.current.push(createCyclist({ ...car, journeyId: 7, kind: 'bicycle', roadType: 'road', path }));
assert.equal(who()?.kind, 'bike');
fleet.bike.current = [];
car.driver = { ...rider, leg: 'inbound', path, pathIndex: 0, arrived: false };
assert.equal(who()?.kind, 'car');
assert.equal(route(), '湖畔花园 · 小住宅', '返回小区');
assert.deepEqual(worldPoint(who()), { x: 9.4, y: 7 });
console.log('✓ 步行、公交、轨道、下车、进楼、等待返程、骑车和自驾使用同一行程编号');

const nearest = { x: 9, y: 7 };
const carKey = { kind: 'car' as const, id: car.id };
assert.ok(sameActor(chooseActor(actorsOf(fleet), nearest, 'car')!, carKey));
const longerTrip = walk(93, 9);
longerTrip.path = [...path, { x: 11, y: 7 }, { x: 12, y: 7 }];
longerTrip.tileX = 12;
fleet.ped.current.push(longerTrip);
const byCategory = chooseActor(actorsOf(fleet), nearest, 'ped')!;
assert.equal(byCategory.id, 93, '优先选择有一段路可走的行人');
assert.equal(chooseActor(actorsOf(fleet), nearest, 'ped', lockOn(byCategory))?.id, 1, '仍可切换到快到家的行人');
car.driver.arrived = true;
assert.equal(chooseActor(actorsOf(fleet), nearest, 'car'), null);
console.log('✓ 按出行方式选择和切换跟随目标，排除已抵达的车辆');

assert.equal(followSeconds(2000), 0.06);
assert.equal(followSeconds(-1), 0);
const resolution = followResolution(1.75);
assert.equal(resolution(0.5, true), 1.75, '单次加载卡顿不降低分辨率');
for (let i = 0; i < 40; i++) resolution(1 / 30, true);
assert.equal(resolution(0, true), 1.5);
for (let i = 0; i < 200; i++) resolution(1 / 30, true);
assert.equal(resolution(0, true), 1);
for (let i = 0; i < 540; i++) resolution(1 / 60, true);
assert.equal(resolution(0, true), 1.25);
assert.equal(resolution(1 / 60, false), 1.75);
const slow = followResolution(1);
for (let i = 0; i < 10; i++) slow(.18, true);
assert.equal(slow(0, true), .75, '持续低帧率时减少三维画面像素');
for (let i = 0; i < 30; i++) slow(.15, true);
assert.equal(slow(0, true), .67);
for (let i = 0; i < 100; i++) slow(1 / 30, true);
assert.equal(slow(0, true), .67, '仍然掉帧时不反复拉高分辨率');
assert.equal(slow(0, false), 1);
console.log('✓ 地图逐帧跟随、30/60/120 Hz 速度一致、长帧限制和高分屏自适应');
