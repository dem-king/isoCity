import assert from 'node:assert/strict';
import { createPedestrian, updatePedestrianState } from '@/components/game/pedestrianSystem';
import { interiorPose } from '@/components/game/entrances';
import { activityAllowedInWeather, weatherGearFor } from '@/components/game/pedestrianWeather';
import type { Pedestrian } from '@/components/game/types';
import type { Tile } from '@/types/game';
const path = [{ x: 2, y: 3 }, { x: 3, y: 3 }];
const person: Pedestrian = {
  ...createPedestrian(1, 2, 2, 3, 4, 'commercial', path, 0, 'south'),
  progress: 0.25, walkOffset: 1, sidewalkSide: 'left', hasDog: false,
};

// ---- 天气反应：装备、赶路、停摆、折返 ----
{
  // 露天活动随天气停摆：雨天全停、雪天只剩遛狗、热浪只剩玩水
  assert.equal(activityAllowedInWeather('picnicking', 'rain'), false);
  assert.equal(activityAllowedInWeather('walking_dog', 'snow'), true);
  assert.equal(activityAllowedInWeather('jogging', 'snow'), false);
  assert.equal(activityAllowedInWeather('swimming', 'heatwave'), true);
  assert.equal(activityAllowedInWeather('playing_basketball', 'heatwave'), false);
  assert.equal(activityAllowedInWeather('shopping', 'storm'), true);

  let rainDifferent = 0;
  let snowDifferent = 0;
  for (let id = 0; id < 30; id++) {
    const clear = weatherGearFor(id, 'clear');
    assert.equal(weatherGearFor(id, 'cloudy'), clear);
    if (weatherGearFor(id, 'rain') !== clear) rainDifferent++;
    if (weatherGearFor(id, 'snow') !== clear) snowDifferent++;
  }
  assert.ok(rainDifferent >= 18, `雨天应有八成左右的行人换装，实际 ${rainDifferent}/30`);
  assert.ok(snowDifferent >= 16, `雪天应有七成左右的行人戴冬帽，实际 ${snowDifferent}/30`);
  assert.equal(weatherGearFor(5, 'clear'), 'none');
  assert.equal(weatherGearFor(5, 'rain'), weatherGearFor(5, 'rain'), '同一行人装备稳定不闪烁');

  // 专用小网格：y=3 一整行道路，(5,3) 是公园
  const weatherGrid = Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) =>
    ({ building: { type: y === 3 ? 'road' : 'grass' } } as unknown as Tile)));
  weatherGrid[3][5].building.type = 'park';
  const home = { x: 1, y: 3 };
  const toParkPath = [{ x: 1, y: 3 }, { x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 }];

  // 半路折返：去公园途中下雨，掉头回家且不跳格
  const toPark = createPedestrian(21, home.x, home.y, 5, 3, 'park', toParkPath, 1, 'south');
  toPark.progress = 0.4;
  updatePedestrianState(toPark, 0.016, 1, weatherGrid, 8, [toPark], 'rain');
  assert.ok(toPark.returningHome && toPark.state === 'walking' && toPark.activity === 'none');
  assert.ok(Math.abs(toPark.progress - 0.4) < 1e-9, '折返时保留当前格内进度，避免视觉跳变');
  assert.deepEqual(toPark.path[toPark.path.length - 1], home, '折返后终点应是家');

  // 到达公园时正在下雨：白跑一趟，直接回家
  const arrives = createPedestrian(22, home.x, home.y, 5, 3, 'park', toParkPath, 4, 'south');
  arrives.progress = 0.99;
  updatePedestrianState(arrives, 0.5, 1, weatherGrid, 8, [arrives], 'rain');
  assert.ok(arrives.returningHome && arrives.state === 'walking' && arrives.activity === 'none');

  // 天气突变：正在野餐的人被雨打断，起身回家
  const picnicker: Pedestrian = {
    ...person, state: 'at_recreation', activity: 'picnicking', destX: 5, destY: 3, tileX: 5, tileY: 3, activityDuration: 100,
  };
  updatePedestrianState(picnicker, 0.016, 1, weatherGrid, 8, [picnicker], 'rain');
  assert.ok(picnicker.returningHome && picnicker.state === 'walking' && picnicker.activity === 'none');

  // 下雪天遛狗照常进行，慢跑则被叫停
  const dogWalker: Pedestrian = {
    ...person, state: 'at_recreation', activity: 'walking_dog', destX: 5, destY: 3, tileX: 5, tileY: 3, activityDuration: 100,
  };
  updatePedestrianState(dogWalker, 0.016, 1, weatherGrid, 8, [dogWalker], 'snow');
  assert.equal(dogWalker.state, 'at_recreation', '下雪天可以遛狗');
  const jogger: Pedestrian = { ...dogWalker, activity: 'jogging' };
  updatePedestrianState(jogger, 0.016, 1, weatherGrid, 8, [jogger], 'snow');
  assert.ok(jogger.returningHome && jogger.state === 'walking', '下雪天不能慢跑');

  // 暴雨来临，海边泳客立刻上岸回家
  const swimmer: Pedestrian = {
    ...person, state: 'at_beach', activity: 'beach_swimming', destX: 1, destY: 3, tileX: 2, tileY: 3,
    activityDuration: 100, hasBeachMat: true, beachEdge: 'west',
  };
  updatePedestrianState(swimmer, 0.016, 1, weatherGrid, 8, [swimmer], 'storm');
  assert.ok(swimmer.returningHome && swimmer.state === 'walking' && swimmer.beachEdge === null);

  // 雨雪天赶路更快
  const mkWalker = () => {
    const ped = createPedestrian(23, home.x, home.y, 7, 3, 'commercial', toParkPath, 1, 'south');
    ped.progress = 0.1;
    ped.speed = 0.15;
    return ped;
  };
  const clearWalker = mkWalker();
  const rainWalker = mkWalker();
  updatePedestrianState(clearWalker, 0.1, 1, weatherGrid, 8, [clearWalker], 'clear');
  updatePedestrianState(rainWalker, 0.1, 1, weatherGrid, 8, [rainWalker], 'rain');
  assert.ok(rainWalker.progress > clearWalker.progress, '雨天行人应加快脚步');
}
console.log('✓ 天气反应：换装、赶路、户外活动停摆、半路折返');

// ---- 自然离场：到家走进门、到点收工回家，不在路中间凭空消失 ----
{
  // 8x8 小网格：y=3 一整行道路，(1,2) 是住宅
  const homeGrid = Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) =>
    ({ building: { type: y === 3 ? 'road' : 'grass' } } as unknown as Tile)));
  homeGrid[2][1].building.type = 'house_small';

  // 1) 返程走到家门口：先走到门口（approaching_home），跨过门槛才回收
  const returning = createPedestrian(31, 1, 2, 5, 3, 'home', [{ x: 3, y: 3 }, { x: 2, y: 3 }, { x: 1, y: 3 }], 0, 'south');
  returning.returningHome = true;
  returning.progress = 0.99;
  returning.speed = 0.15;
  let alive = true;
  let reachedDoor = false;
  for (let i = 0; i < 100 && alive && !reachedDoor; i++) {
    alive = updatePedestrianState(returning, 0.2, 1, homeGrid, 8, [returning], 'clear');
    if (returning.state === 'approaching_home') reachedDoor = true;
  }
  assert.ok(alive, '走到路口时不能直接删除行人');
  assert.ok(reachedDoor, '返程到家应先进入「走向家门」状态');
  assert.deepEqual([returning.destX, returning.destY], [1, 2], '进家门动画应指向住宅格');
  assert.equal(returning.buildingEntryProgress, 0);

  let sawEntering = false;
  for (let i = 0; i < 200 && alive; i++) {
    if (returning.state === 'entering_building') sawEntering = true;
    const pose = interiorPose(returning, homeGrid);
    alive = updatePedestrianState(returning, 0.05, 1, homeGrid, 8, [returning], 'clear');
    if (!alive) assert.ok(pose?.inside && pose.entrance.kind === 'home', '回收前应已跨过住宅门槛');
  }
  assert.equal(alive, false, '进门后最终应被回收');
  assert.ok(sawEntering, '应经过进门阶段');

  // 2) 超过寿命仍在路上：改道回家而不是原地消失
  const late = createPedestrian(32, 1, 2, 5, 3, 'commercial', [{ x: 1, y: 3 }, { x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }], 1, 'south');
  late.age = late.maxAge + 1;
  late.progress = 0.2;
  alive = updatePedestrianState(late, 0.016, 1, homeGrid, 8, [late], 'clear');
  assert.ok(alive, '超过寿命不能在原地直接删除');
  assert.ok(late.returningHome && late.state === 'walking', '超过寿命应立刻改道回家');
  assert.deepEqual(late.path[late.path.length - 1], { x: 1, y: 3 }, '返程终点应是家最近的人行道');

  // 3) 超过寿命还在户外活动：收拾东西回家，而不是原地消失
  const latePicnicker: Pedestrian = {
    ...person, state: 'at_recreation', activity: 'picnicking', destX: 5, destY: 3, tileX: 5, tileY: 3,
    activityDuration: 100, age: 9999,
  };
  alive = updatePedestrianState(latePicnicker, 0.016, 1, homeGrid, 8, [latePicnicker], 'clear');
  assert.ok(alive && latePicnicker.returningHome && latePicnicker.state === 'walking', '到点收工应起身回家');

  // 4) 家被拆掉：找不到家才回收（兜底），不在门口干等
  homeGrid[2][1].building.type = 'grass';
  const homeless = createPedestrian(33, 1, 2, 5, 3, 'home', [{ x: 2, y: 3 }, { x: 1, y: 3 }], 1, 'south');
  homeless.returningHome = true;
  homeless.progress = 0.99;
  alive = true;
  for (let i = 0; i < 5 && alive; i++) {
    alive = updatePedestrianState(homeless, 0.2, 1, homeGrid, 8, [homeless], 'clear');
  }
  assert.equal(alive, false, '家不在了应回收该行人');
}
console.log('✓ 行人自然离场：进入住宅后回收、到点收工回家');
