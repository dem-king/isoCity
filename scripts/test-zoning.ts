// 离线验证建造与框选，尤其是撤销栈保留的旧地图及未改动区域的引用。
import {depthOf} from '@/games/isocity/types/sports';
import assert from 'node:assert/strict';
import { commitFreeRoad } from '@/games/isocity/roadNet';
import { renameRoad, roadNameChoices } from '@/games/isocity/roadNames';
import { BUILDING_STATS, TOOL_INFO, type BuildingType } from '@/types/game';
import {
  createInitialGameState, getBuildingSize, getServiceUpgradeInfo, placeBuilding, placeSubway, placeZoneArea, removeSubway, simulateTick, upgradeServiceBuilding,
} from '@/lib/simulation';

for (const [type, info] of Object.entries(TOOL_INFO)) {
  if (!Object.hasOwn(BUILDING_STATS, type) || info.size === undefined) continue;
  assert.deepEqual(getBuildingSize(type as BuildingType), { width: info.size, height: depthOf(type,info.size) }, type);
}
console.log('✓ 建造工具标注的尺寸与实际建筑占地一致');

const city = createInitialGameState(32);
city.disastersEnabled = false;
for (const row of city.grid) {
  for (const tile of row) tile.building.type = 'grass';
}
const original = structuredClone(city.grid);
const apartment = placeBuilding(city, 3, 4, 'apartment_high', null, 'test-style');
assert.equal(apartment.grid[4][3].building.style, 'test-style');
assert.equal(apartment.grid[5][4].building.type, 'empty');
assert.deepEqual(city.grid, original, '放置建筑不应修改撤销用的旧地图');
assert.ok(apartment.grid[3] === city.grid[3], '多格建筑不应复制占地范围外的行');
assert.ok(apartment.grid[4][2] === city.grid[4][2], '多格建筑不应复制同一行的其他格子');
assert.equal(placeBuilding(apartment, 4, 5, 'road', null), apartment);
const road = placeBuilding(apartment, 2, 4, 'road', null);
assert.equal(road.grid[4][2].building.type, 'road');
assert.equal(road.grid[4][3], apartment.grid[4][3]);
assert.equal(apartment.grid[4][2].building.type, 'grass');
console.log('✓ 单格、多格建筑仅复制占地范围，原地图和相邻建筑保持不变');

const mixed = structuredClone(road);
mixed.grid[3][2].building.type = 'water';
mixed.grid[5][2].building.type = 'tree';
mixed.grid[3][3].zone = 'residential';
mixed.stats.money = 150;
const beforeZoning = structuredClone(mixed);
const start = { x: 4, y: 5 };
const end = { x: 2, y: 3 };
const zoned = placeZoneArea(mixed, start, end, 'residential', 50);
assert.deepEqual(mixed, beforeZoning);
assert.equal(zoned.stats.money, 0);
assert.equal(zoned.grid[3][2], mixed.grid[3][2], '跳过水面');
assert.equal(zoned.grid[4][3], mixed.grid[4][3], '跳过已有建筑');
assert.equal(zoned.grid[5][4], mixed.grid[5][4], '跳过建筑占位');
assert.equal(zoned.grid[3][3], mixed.grid[3][3], '跳过相同分区');
assert.equal(zoned.grid[4][2].zone, 'residential');
assert.equal(zoned.grid[4][2].building.type, 'road');
assert.equal(zoned.grid[5][2].zone, 'residential');
assert.equal(zoned.grid[5][2].building.type, 'tree');
assert.equal(zoned.grid[3][4].zone, 'residential');
assert.equal(zoned.grid[3][5], mixed.grid[3][5]);
assert.equal(zoned.grid[6], mixed.grid[6]);
assert.equal(placeZoneArea(zoned, end, start, 'residential', 50), zoned);
assert.equal(placeZoneArea(zoned, end, start, 'residential'), zoned);
const limited = placeZoneArea({ ...mixed, stats: { ...mixed.stats, money: 50 } }, start, end, 'commercial', 50);
assert.equal(limited.grid[4][2].zone, 'commercial', '与原来一致，按 x 再 y 顺序扣费');
assert.equal(limited.grid[5][2].zone, 'none');
assert.equal(limited.stats.money, 0);
console.log('✓ 反向框选、有效地块、重复操作和资金限制正确');

// 道路允许带分区标记。取消分区时，格内的路面、车流和路名都要保留。
const withoutZone = placeZoneArea(zoned, start, end, 'none');
assert.deepEqual(withoutZone.grid[4][2], mixed.grid[4][2]);
const curve = commitFreeRoad(city, { ax: 4, ay: 12, cx: 10, cy: 4, bx: 16, by: 12, kind: 'avenue' });
assert.ok(curve.ok);
const target = roadNameChoices(curve.state, 10, 8)[0].target;
const named = renameRoad(curve.state, target, '海棠大道');
const a = { x: 7, y: 7 }, b = { x: 13, y: 10 };
const along = placeZoneArea(named, a, b, 'commercial');
assert.equal(along.grid[8][10].zone, 'commercial');
const restored = placeZoneArea(along, b, a, 'none');
assert.deepEqual(restored.grid[8][10], named.grid[8][10]);
assert.equal(roadNameChoices(restored, 10, 8)[0].name, '海棠大道');
assert.equal(placeBuilding(restored, 10, 8, 'shop_small', null), restored);
assert.equal(placeBuilding(restored, 10, 7, 'shop_small', null).grid[7][10].building.type, 'shop_small');
console.log('✓ 跨路取消分区保留网格路和已命名弯道，路侧能建商店，路面不能被覆盖');

const housing = structuredClone(apartment);
for (let y = 4; y <= 5; y++) {
  for (let x = 3; x <= 4; x++) housing.grid[y][x].zone = 'residential';
}
const cleared = placeZoneArea(housing, start, start, 'none');
for (let y = 4; y <= 5; y++) {
  for (let x = 3; x <= 4; x++) {
    assert.equal(cleared.grid[y][x].zone, 'none');
    assert.equal(cleared.grid[y][x].building.type, 'grass');
    assert.equal(housing.grid[y][x].zone, 'residential');
  }
}
assert.equal(placeZoneArea(apartment, start, start, 'none'), apartment, '无分区的大楼不能被取消分区工具拆除');
assert.equal(placeZoneArea(cleared, end, start, 'none'), cleared);
console.log('✓ 从占位格取消分区会清除整栋分区建筑，保留无分区建筑');

// 联机仍经由单格接口回放整段操作，必须与本地批处理得出一样的地图。
let local = housing;
let replay = housing;
for (const zone of ['commercial', 'industrial', 'none', 'residential'] as const) {
  local = placeZoneArea(local, start, end, zone, zone === 'none' ? 0 : 50);
  for (let x = end.x; x <= start.x; x++) {
    for (let y = end.y; y <= start.y; y++) replay = placeBuilding(replay, x, y, null, zone);
  }
  assert.deepEqual(local, replay);
}
console.log('✓ 本地框选和逐格回放结果一致');

const area = placeZoneArea(city, { x: -1, y: -1 }, { x: 19, y: 19 }, 'industrial', 50);
assert.equal(area.stats.money, city.stats.money, '无限金币下余额不变');
assert.equal(area.grid.filter((row, y) => row !== city.grid[y]).length, 20);
assert.equal(area.grid.flat().filter(tile => tile !== city.grid[tile.y][tile.x]).length, 400);
assert.deepEqual(city.grid, original);
console.log('✓ 20×20 框选只改动 20 行的 400 个地块');

const subway = placeSubway(road, 2, 4);
assert.equal(subway.grid[4][2].hasSubway, true);
assert.equal(road.grid[4][2].hasSubway, false);
assert.equal(subway.grid[4][2].building.type, 'road');
assert.ok(subway.grid[3] === road.grid[3], '铺设地铁不应复制无关行');
assert.equal(placeSubway(subway, 2, 4), subway);
const removed = removeSubway(subway, 2, 4);
assert.ok(removed.grid[4][3] === subway.grid[4][3], '移除地铁不应复制相邻地块');
assert.deepEqual(removed, road);
assert.equal(subway.grid[4][2].hasSubway, true);
const station = placeBuilding(city, 2, 2, 'police_station', null);
station.grid[2][2].building.constructionProgress = 100;
const upgraded = upgradeServiceBuilding(station, 2, 2);
assert.ok(upgraded);
assert.equal(station.grid[2][2].building.level, 1);
assert.equal(upgraded.grid[2][2].building.level, 2);
assert.ok(upgraded.grid[2][3] === station.grid[2][3], '服务升级不应复制相邻地块');
assert.equal(upgraded.services.police[2][2], 100);
assert.deepEqual(city.grid, original);
console.log('✓ 铺设、移除地铁和设施升级仅复制目标地块，设施覆盖同步更新');

// 手机和桌面显示的升级条件应和实际执行结果一致。
const campus = placeBuilding(city, 8, 8, 'school', null);
const school = campus.grid[8][8].building;
const preview = () => getServiceUpgradeInfo(school, campus.stats.money);
assert.equal(getServiceUpgradeInfo(apartment.grid[4][3].building, city.stats.money), null);
assert.equal(preview()?.next?.blockedReason, '施工中');
assert.equal(upgradeServiceBuilding(campus, 8, 8), null);
school.constructionProgress = 100;
school.abandoned = true;
assert.equal(preview()?.next?.blockedReason, '已废弃');
assert.equal(upgradeServiceBuilding(campus, 8, 8), null);
school.abandoned = false;
campus.stats = { ...campus.stats, money: 799 };
assert.equal(preview()?.next?.blockedReason, '资金不足');
assert.equal(upgradeServiceBuilding(campus, 8, 8), null);
campus.stats.money = 800;
assert.deepEqual(preview(), {
  level: 1, range: 11,
  next: { level: 2, range: 13, cost: 800, blockedReason: null },
});
const levelTwo = upgradeServiceBuilding(campus, 8, 8);
assert.ok(levelTwo);
assert.equal(levelTwo.stats.money, 0);
assert.equal(levelTwo.grid[8][8].building.level, 2);
assert.equal(school.level, 1);
campus.stats.money = city.stats.money;
school.level = 4;
const levelFive = upgradeServiceBuilding(campus, 8, 8);
assert.ok(levelFive);
assert.equal(levelFive.stats.money, city.stats.money);
assert.deepEqual(getServiceUpgradeInfo(levelFive.grid[8][8].building, levelFive.stats.money), {
  level: 5, range: 19, next: null,
});
assert.equal(upgradeServiceBuilding(levelFive, 8, 8), null);
console.log('✓ 学校升级预览、施工、废弃、资金不足、无限资金和满级限制');

// 施工独立于日结，水电设施可自行开工，普通建筑等水电到位后才开始。
const water = placeBuilding(city, 2, 2, 'water_tower', null);
const power = placeBuilding(water, 4, 2, 'power_plant', null);
const sites = placeBuilding(power, 3, 5, 'police_station', null);
let buildingCity = sites;
for (let step = 1; step <= 12; step++) {
  buildingCity = simulateTick(buildingCity);
  assert.equal(buildingCity.grid[2][2].building.constructionProgress, Math.min(100, 25 * step));
  assert.equal(buildingCity.grid[2][4].building.constructionProgress, Math.min(100, 12.5 * step));
  const police = buildingCity.grid[5][3].building;
  assert.equal(police.constructionProgress, Math.max(0, step - 8) * 25);
  if (step < 12) assert.equal(police.jobs, 0);
  else assert.ok(police.jobs > 0);
}
assert.equal(sites.grid[2][2].building.constructionProgress, 0);
assert.equal(buildingCity.day, sites.day);
console.log('✓ 水塔、电厂按占地推进，警局通水通电后开工，完工当步提供岗位');

let museumSite = placeBuilding(buildingCity, 6, 2, 'museum', null);
assert.equal(museumSite.grid[2][6].building.type, 'museum');
for (let step = 1; step <= 12; step++) {
  museumSite = simulateTick(museumSite);
  assert.equal(museumSite.grid[2][6].building.constructionProgress === 100, step === 12);
}
console.log('✓ 3×3 博物馆用 12 步完工');

let largeSites = placeBuilding(buildingCity, 6, 2, 'stadium', null);
assert.equal(largeSites.grid[2][6].building.type, 'stadium');
assert.equal(placeBuilding(largeSites, 6, 6, 'roller_coaster_small', null), largeSites);
largeSites = placeBuilding(largeSites, 2, 7, 'roller_coaster_small', null);
assert.equal(largeSites.grid[7][2].building.type, 'roller_coaster_small');
for (let step = 1; step <= 24; step++) {
  largeSites = simulateTick(largeSites);
  assert.equal(largeSites.grid[2][6].building.constructionProgress === 100, step === 24);
  assert.equal(largeSites.grid[7][2].building.constructionProgress === 100, step >= 16);
}
console.log('✓ 6×6 体育场和 4×4 过山车拒绝重叠，分别用 24、16 步完工');

const zonedSite = placeBuilding(buildingCity, 3, 6, 'house_small', null);
zonedSite.grid[6][3].zone = 'residential';
zonedSite.tick = 94;
let housingCity = zonedSite;
for (let step = 1; step <= 4; step++) {
  housingCity = simulateTick(housingCity);
  const house = housingCity.grid[6][3].building;
  assert.equal(house.constructionProgress, step * 25, '分区住宅跨午夜只能推进一次');
  assert.equal(house.age, 0, '施工不增加楼龄');
  if (step < 4) assert.equal(house.population, 0);
  else assert.ok(house.population > 0);
}
assert.equal(housingCity.day, zonedSite.day + 1);
assert.equal(zonedSite.grid[6][3].building.constructionProgress, 0);
console.log('✓ 分区住宅跨午夜不会重复施工，完工即可入住，旧地图保持不变');
