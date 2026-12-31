import assert from 'node:assert/strict';
import { drawPedestrians } from '@/components/game/drawPedestrians';
import type { BuildingOccluder } from '@/components/game/buildingOcclusion';
import { createPedestrian, getPedestrianOpacity, updatePedestrianState } from '@/components/game/pedestrianSystem';
import { activityAllowedInWeather, weatherGearFor } from '@/components/game/pedestrianWeather';
import { setViewRotationState } from '@/components/game/viewRotation';
import type { Pedestrian } from '@/components/game/types';
import type { Weather } from '@/games/isocity/types/realism';
import { DIRECTION_META } from '@/components/game/constants';
import type { Tile } from '@/types/game';

// 在 Node 中记录实际投影、水平翻转和缓存精灵。离屏画布只需提供位图身份。
Object.defineProperty(globalThis, 'document', {
  value: { createElement: () => ({ getContext: () => null }) },
});
const bounds = { viewLeft: -500, viewTop: -500, viewRight: 500, viewBottom: 500 };
function frame(ped: Pedestrian, getTileTypeAt?: (x: number, y: number) => string, weather?: Weather) {
  let x = 0, y = 0, facing = 1;
  const stack: { x: number; y: number; facing: number }[] = [];
  let image: HTMLCanvasElement | undefined;
  let position = { x, y, facing };
  const ctx = {
    save() { stack.push({ x, y, facing }); },
    restore() { ({ x, y, facing } = stack.pop()!); },
    beginPath() {}, moveTo() {}, quadraticCurveTo() {}, stroke() {},
    translate(dx: number, dy: number) { x += dx * facing; y += dy; },
    scale(sx: number) { facing *= sx; },
    drawImage(canvas: HTMLCanvasElement) { image = canvas; position = { x, y, facing }; },
  } as unknown as CanvasRenderingContext2D;
  drawPedestrians(ctx, [ped], bounds, 'all', getTileTypeAt, weather);
  assert.ok(image, '可见行人应绘制精灵');
  return { ...position, image };
}

const path = [{ x: 2, y: 3 }, { x: 3, y: 3 }];
const person: Pedestrian = {
  ...createPedestrian(1, 2, 2, 3, 4, 'commercial', path, 0, 'south'),
  progress: 0.25, walkOffset: 1, sidewalkSide: 'left', hasDog: false,
};
const front = frame(person).image;
const back = frame({ ...person, direction: 'east' }).image;
assert.notEqual(back, front, '向远处走时不能复用正面精灵');
function checkFacing(ped: Pedestrian, next: Pedestrian) {
  const a = frame(ped), b = frame(next);
  assert.equal(a.facing, Math.sign(b.x - a.x), '人物应朝实际移动的左右方向');
  assert.equal(a.image, b.y < a.y ? back : front, '人物正背面应与屏幕纵向位移一致');
}
for (let rotation = 0; rotation < 4; rotation++) {
  setViewRotationState(rotation, 8);
  for (const direction of ['north', 'east', 'south', 'west'] as const) {
    const { step } = DIRECTION_META[direction];
    const ped = { ...person, direction, path: [path[0], { x: 2 + step.x, y: 3 + step.y }] };
    checkFacing(ped, { ...ped, progress: 0.75 });
  }
}
setViewRotationState(0, 8);
console.log('✓ 四个视角下，行人朝向与四个方向的实际位移一致');

const grid = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () =>
  ({ building: { type: 'road' } } as Tile)));
grid[4][3].building.type = 'shop_small';
for (const sidewalkSide of ['left', 'right'] as const) {
  for (const type of ['road', 'pedestrian_gate', 'pedestrian_path', 'bike_lane']) {
    const tileType = (x: number, y: number) => x === 3 && y === 3 ? type : 'road';
    const turning = { ...person, sidewalkSide, path: [...path, { x: 3, y: 2 }], progress: 0.999, speed: 0.15 };
    const before = frame(turning, tileType);
    updatePedestrianState(turning, 0.01, 1, grid, 8, [turning]);
    const after = frame(turning, tileType);
    assert.equal(turning.direction, 'east');
    assert.ok(Math.hypot(after.x - before.x, after.y - before.y) < 1,
      `${type} 转弯不能因人行道偏移突变而跳动，实际水平位移 ${after.x - before.x}`);
    checkFacing(turning, { ...turning, progress: 0.75 });
  }
}
console.log('✓ 道路两侧的行人在转弯时连续移动');

const atEnd = createPedestrian(1, 2, 2, 3, 4, 'commercial', path, 1, 'south');
atEnd.progress = 0.3;
updatePedestrianState(atEnd, 0.01, 1, grid, 8, [atEnd]);
assert.equal(atEnd.state, 'approaching_shop', '生成在终点的人不能沿旧方向再走一格');
const shopper = { ...person, progress: 0.999, speed: 0.15 };
const last = frame(shopper);
updatePedestrianState(shopper, 0.01, 1, grid, 8, [shopper]);
assert.equal(shopper.state, 'approaching_shop');
const first = frame(shopper);
assert.ok(Math.hypot(first.x - last.x, first.y - last.y) < 1, '转向商店时不能多走一格再倒退');
shopper.walkOffset = person.walkOffset;
shopper.activityOffsetX = 2;
shopper.activityOffsetY = 1;
checkFacing(shopper, { ...shopper, buildingEntryProgress: 0.9 });
const leaving: Pedestrian = { ...shopper, state: 'exiting_building', buildingEntryProgress: 0.8 };
const outside = { ...leaving, buildingEntryProgress: 0.2 };
assert.ok(frame(outside).y > frame(leaving).y, '离店时应从屋内走到门外');
assert.ok(getPedestrianOpacity(outside) > getPedestrianOpacity(leaving), '离店时逐步显现');
outside.buildingEntryProgress = 0.001;
let previous = frame(outside);
for (let i = 0; i < 200; i++) {
  assert.ok(updatePedestrianState(outside, 1 / 60, 1, grid, 8, [outside]));
  const current = frame(outside);
  const dx = current.x - previous.x;
  assert.ok(Math.hypot(dx, current.y - previous.y) < 1, '离店后应走回人行道，不能瞬移');
  if (outside.state === 'walking') break;
  if (Math.abs(dx) > 0.01) assert.equal(current.facing, Math.sign(dx), '返回人行道时应面向道路');
  previous = current;
}
assert.equal(outside.state, 'walking');
assert.ok(outside.returningHome);
console.log('✓ 行人从最后一格人行道转向商店，离店时向外走');

for (const activity of ['walking_dog', 'jogging'] as const) {
  const ped: Pedestrian = { ...person, state: 'at_recreation', activity, activityDuration: 100 };
  for (const t of [1, 10, 19, 28]) {
    ped.activityAnimTimer = t;
    updatePedestrianState(ped, 0.01, 1, grid, 8, [ped]);
    const before = frame(ped);
    updatePedestrianState(ped, 0.01, 1, grid, 8, [ped]);
    const after = frame(ped);
    assert.equal(before.facing, Math.sign(after.x - before.x), `${activity} 折返时应随之转身`);
  }
}
console.log('✓ 遛狗与慢跑折返时同步转身');

// ---- 天气反应：装备、赶路、停摆、折返 ----
{
  // 露天活动随天气停摆：雨天全停、雪天只剩遛狗、热浪只剩玩水
  assert.equal(activityAllowedInWeather('picnicking', 'rain'), false);
  assert.equal(activityAllowedInWeather('walking_dog', 'snow'), true);
  assert.equal(activityAllowedInWeather('jogging', 'snow'), false);
  assert.equal(activityAllowedInWeather('swimming', 'heatwave'), true);
  assert.equal(activityAllowedInWeather('playing_basketball', 'heatwave'), false);
  assert.equal(activityAllowedInWeather('shopping', 'storm'), true);

  // 同一行人在雨天/雪天会换装成不同精灵；晴天与多云一致
  let rainDifferent = 0;
  let snowDifferent = 0;
  for (let id = 0; id < 30; id++) {
    const ped = { ...person, id };
    const clearImg = frame(ped, undefined, 'clear').image;
    assert.equal(frame(ped, undefined, 'cloudy').image, clearImg, '晴天与多云装备一致');
    if (frame(ped, undefined, 'rain').image !== clearImg) rainDifferent++;
    if (frame(ped, undefined, 'snow').image !== clearImg) snowDifferent++;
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

// ---- 自然离场：到家走进门淡出、到点收工回家，不在路中间凭空消失 ----
{
  // 8x8 小网格：y=3 一整行道路，(1,2) 是住宅
  const homeGrid = Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) =>
    ({ building: { type: y === 3 ? 'road' : 'grass' } } as unknown as Tile)));
  homeGrid[2][1].building.type = 'house_small';

  // 1) 返程走到家门口：先走到门口（approaching_home），再进门淡出，淡出完毕才回收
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

  let removedOpacity = 1;
  let sawEntering = false;
  for (let i = 0; i < 200 && alive; i++) {
    if (returning.state === 'entering_building') sawEntering = true;
    const opacityBefore = getPedestrianOpacity(returning);
    alive = updatePedestrianState(returning, 0.05, 1, homeGrid, 8, [returning], 'clear');
    if (!alive) removedOpacity = opacityBefore;
  }
  assert.equal(alive, false, '进门后最终应被回收');
  assert.ok(sawEntering, '应经过进门淡出阶段');
  assert.ok(removedOpacity < 0.08, `回收时已完全淡出（透明度 ${removedOpacity.toFixed(3)}）`);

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
console.log('✓ 行人自然离场：到家进门淡出、到点收工回家');

// ---- 建筑遮挡：行人画在建筑层之上后，前景建筑仍须挡住身后的行人 ----
{
  const at = (tx: number, ty: number): Pedestrian => ({
    ...person,
    tileX: tx, tileY: ty, path: [{ x: tx, y: ty }, { x: tx + 1, y: ty }],
    pathIndex: 0, progress: 0.25, direction: 'south', state: 'walking', activity: 'none',
  });
  function run(ped: Pedestrian, occluderBox = { minX: -1000, minY: -1000, maxX: 1000, maxY: 1000 }) {
    const stack: string[] = [];
    let composite = 'source-over';
    const erases: string[] = [];
    const ctx = {
      lineCap: 'butt',
      save() { stack.push(composite); },
      restore() { composite = stack.pop() ?? 'source-over'; },
      translate() {}, scale() {}, rotate() {},
      beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, stroke() {}, fill() {},
      rect() {}, clip() {},
      get globalCompositeOperation() { return composite; },
      set globalCompositeOperation(v: string) { composite = v; },
      drawImage() {},
    } as unknown as CanvasRenderingContext2D;
    // 2x2 建筑，视口占地 (2,2)-(3,3)
    const occluders: BuildingOccluder[] = [{
      tileX: 2, tileY: 2,
      maxTileX: 3, maxTileY: 3,
      screenMinX: occluderBox.minX, screenMinY: occluderBox.minY,
      screenMaxX: occluderBox.maxX, screenMaxY: occluderBox.maxY,
      draw: (target) => { erases.push(target.globalCompositeOperation); },
    }];
    drawPedestrians(ctx, [ped], bounds, 'all', undefined, 'clear', { occluders });
    return erases;
  }

  assert.deepEqual(run(at(1, 2)), ['destination-out'], '站在建筑身后的行人应被前景建筑擦除（保留在建筑层之下）');
  assert.deepEqual(run(at(2, 1)), ['destination-out'], '建筑左后方的行人也应被擦除');
  assert.deepEqual(run(at(4, 2)), [], '站在建筑正面(+x 侧)之前的行人不能被建筑挡住头部');
  assert.deepEqual(run(at(2, 4)), [], '站在建筑正面(+y 侧)之前的行人不能被建筑挡住头部');
  assert.deepEqual(run(at(1, 2), { minX: -1000, minY: -1000, maxX: -900, maxY: -900 }), [],
    '精灵包围盒未覆盖行人时不做擦除');
}
console.log('✓ 建筑遮挡：前方建筑正常遮挡，身后的行人不再被基座切掉头部');
