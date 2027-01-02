/** 市民广场的事实口径回归。由 test-citizen-feed.ts 一并执行。 */
import assert from 'node:assert/strict';
import { createInitialGameState } from '@/lib/simulation';
import { bindFreeBuildings, type FreeBuilding } from '@/games/isocity/freeBuildings';
import { advanceCitizenComments } from '@/games/isocity/feedback/comments';
import { advanceCitizenIssues, initCitizenIssue } from '@/games/isocity/feedback/issues';
import { INCIDENT_WINDOW, recordIncidentResults, streetName } from '@/games/isocity/feedback/events';
import { hash01, personalityForTile, stableTileKey } from '@/games/isocity/feedback/names';
import {
  advanceCitizenFeed, collectCitizenCandidates, composePost, normalizeCitizenFeed, normalizeFeedHistory, resizeCitizenData,
  type CitizenCandidate, type CitizenFeedView,
} from '@/games/isocity/feedback';

function town(): CitizenFeedView {
  const state = createInitialGameState(16, '市民广场事实校验');
  const home = state.grid[2][2];
  home.zone = 'residential';
  Object.assign(home.building, {
    type: 'apartment_low', constructionProgress: 100, level: 2, population: 30,
    powered: true, watered: true, abandoned: false, onFire: false,
  });
  home.pollution = 0;
  home.sim = { noise: 0, parkingStress: 0, accessibility: 50, landValue: 50, pollution: 0, developScore: 0 };
  for (const field of ['health', 'education', 'police', 'fire'] as const) {
    state.services[field][2][2] = 90;
  }
  state.satisfaction = [{
    tileKey: '2,2', population: 30, score: 60, serviceScore: 90, commuteMin: 12, envScore: 80, housingScore: 70,
  }];
  Object.assign(state.stats, { health: 50, education: 50, safety: 50, environment: 50, population: 30, jobs: 20 });
  return { ...state, tick: 96, day: 1, residentKeys: ['2,2'], amenities: [] };
}

function candidate(city: CitizenFeedView, id: string): CitizenCandidate {
  const found = collectCitizenCandidates(city).find(c => (c.variant ?? c.topic) === id);
  assert.ok(found, `应触发 ${id}`);
  assert.ok(found.verify(city), `${id} 应通过自身校验`);
  return found;
}

function texts(city: CitizenFeedView, c: CitizenCandidate): string[] {
  return Array.from({ length: 64 }, (_, i) => composePost(city, city.tick + 4 * i, c).text);
}

{
  const city = town();
  const ground = city.grid[2][2];
  const home: FreeBuilding = { ...ground.building, id: 1, freeLot: [1.91, 2.125, .27], powered: false, parkingStress: .85 };
  const park: FreeBuilding = { ...home, id: 2, freeLot: [4.25, 2.125, .27], type: 'park', population: 0 };
  const shop: FreeBuilding = { ...park, id: 3, freeLot: [6.25, 2.125, .27], type: 'shop_small', jobs: 5, powered: true };
  const fire: FreeBuilding = { ...shop, id: 4, freeLot: [8.25, 2.125, .27], onFire: true, fireProgress: 50 };
  bindFreeBuildings(city.grid, [home, park, shop, fire]);
  ground.zone = 'none';
  Object.assign(ground.building, { type: 'grass', population: 0 });
  ground.pollution = 50;
  ground.sim!.noise = 70;
  city.services.health[2][2] = 0;
  city.satisfaction[0].tileKey = '1.91,2.125';
  city.residentKeys = [city.satisfaction[0].tileKey];
  city.amenities = [{ x: 4.25, y: 2.125, justCompleted: true }, { x: 6.25, y: 2.125, justCompleted: true }];
  city.trips = [{ id: 1, originX: 1.91, originY: 2.125, destX: 6.25, destY: 2.125,
    destType: 'shop', mode: 'walk', departTick: 95, arriveTick: 99 }];
  assert.deepEqual(candidate(city, 'park_new').locate, { x: 4.25, y: 2.125 });
  assert.deepEqual(candidate(city, 'shop_open').locate, candidate(city, 'journey').locate);
  assert.deepEqual(normalizeFeedHistory({ 'open:park:4.25,2.125': 92 }, 96), { 'open:park:4.25,2.125': 92 });
  const events = ['power', 'parking_local', 'health', 'pollution', 'noise', 'fire_active'].map(id => candidate(city, id));
  city.citizenFeed = events.map(c => {
    const post = composePost(city, city.tick, c);
    assert.deepEqual(post.author.home, { x: 1.91, y: 2.125 });
    const issue = initCitizenIssue(city, post);
    assert.ok(issue, c.key);
    return { ...post, issue };
  });
  const neighbor: FreeBuilding = { ...home, id: 5, freeLot: [1.79, 4.75, .27] };
  bindFreeBuildings(city.grid, [home, park, shop, fire, neighbor]);
  city.tick += 4;
  const [thread] = advanceCitizenComments({ ...city, residentKeys: undefined }, city.citizenFeed.slice(-1));
  assert.deepEqual(thread.comments?.[0].author.home, { x: 1.79, y: 4.75 });
  thread.comments![0].likedBy = ['1.91,2.125'];
  const [loaded] = normalizeCitizenFeed([thread], city.tick, city.gridSize);
  assert.deepEqual(loaded.comments?.[0].likedBy, ['1.91,2.125']);
  assert.deepEqual(loaded.locate, { x: 8.25, y: 2.125 });
  const larger = resizeCitizenData({ ...city, citizenFeed: [loaded] }, 48);
  const moved = larger.citizenFeed[0].author.home!;
  assert.equal(stableTileKey(moved.x, moved.y, larger.citizenGridOffset), '1.91,2.125');
  assert.equal(larger.satisfaction[0].tileKey, `${moved.x},${moved.y}`);

  home.powered = true;
  home.parkingStress = .3;
  city.services.health[2][2] = 90;
  ground.pollution = ground.sim!.noise = 0;
  fire.onFire = false;
  assert.ok(events.every(c => !c.verify(city)), '读数恢复后旧事件失效');
  city.citizenFeed = advanceCitizenIssues(city);
  city.tick += 4;
  city.citizenFeed = advanceCitizenIssues(city);
  assert.ok(city.citizenFeed.every(p => p.issue?.followUpTick === city.tick), '连续两次正常后回访');
  bindFreeBuildings(city.grid, [park, shop, fire, neighbor]);
  city.tick += 4;
  assert.ok(advanceCitizenIssues(city).every(p => p.issue?.retired), '原住宅拆除后停止回访');
}

{
  const city = town();
  const home = city.grid[2][2];
  home.sim!.parkingStress = 0.6;
  const local = candidate(city, 'parking_local');
  assert.ok(texts(city, local).every(t => !t.includes('全城')), '局部停车压力不能推断全城缺口');
  home.sim!.parkingStress = 0.5;
  assert.ok(!local.verify(city), '停车压力下降后不再发表旧文案');
  Object.assign(city.realismMetrics, {
    parkingDemand: 4, parkingSatisfactionRate: 0.5, parkingOverflow: 2, parkingSearchMinutes: 7,
  });
  const parking = candidate(city, 'parking');
  city.realismMetrics.parkingSearchMinutes = 10;
  assert.ok(!parking.verify(city), '满足率仍低，寻位分钟数变化后旧文案失效');
  city.realismMetrics.powerRatio = 0.9;
  city.realismMetrics.waterRatio = 0.8;
  for (const field of ['power', 'water'] as const) {
    const shortage = candidate(city, `${field}_shortage`);
    assert.ok(texts(city, shortage).every(t => t.includes('供') && !/停电|停水/.test(t)), '供需比不能证明住宅停供');
    city.realismMetrics[`${field}Ratio`] = 0.7;
    assert.ok(!shortage.verify(city), '仍缺水电但引用的比例变化，原文案失效');
  }
  home.building.powered = false;
  const outage = candidate(city, 'power');
  const likes = composePost(city, city.tick, outage).likes;
  home.building.population = 5;
  const fewer = composePost(city, city.tick, candidate(city, 'power')).likes;
  assert.ok(fewer < likes && fewer <= 5, '受影响人口减少时点赞数也减少');
}

{
  const city = town();
  city.services.fire[2][2] = 0;
  const fire = candidate(city, 'fire');
  city.services.fire[2][2] = 80;
  assert.ok(!fire.verify(city), '高综合评分不掩盖消防盲区，覆盖恢复后拒绝旧候选');
  city.satisfaction[0].serviceScore = 20;
  const weak = candidate(city, 'services_low');
  assert.ok(texts(city, weak).every(t => t.includes('20') && !t.includes('覆盖是零')), '低分不等于零覆盖');
  city.services.health[2][2] = 0;
  city.stats.health = 90;
  candidate(city, 'health');
  const praise = candidate(city, 'praise_health');
  assert.ok(texts(city, praise).every(t => t.includes('全城') && t.includes('90')), '好评使用全城评分，不声称本地覆盖');
  city.stats.health = 85;
  assert.ok(!praise.verify(city), '仍达标时也要拒绝过期分数');
}

{
  const city = town();
  const place = city.grid[2][4].building;
  Object.assign(place, { type: 'park', constructionProgress: 90, abandoned: false, onFire: false });
  city.amenities = [{ x: 4, y: 2 }];
  assert.ok(!collectCitizenCandidates(city).some(c => c.topic === 'leisure'), '施工中的公园不能获赞');
  place.constructionProgress = 100;
  const park = candidate(city, 'leisure');
  assert.ok(texts(city, park).every(t => !t.includes('新')), '已有公园不能反复宣传新建');
  city.amenities[0].justCompleted = true;
  candidate(city, 'park_new');
  place.type = 'tennis';
  const recreation = candidate(city, 'recreation');
  assert.ok(texts(city, recreation).every(t => !t.includes('公园')), '球场不能写成公园');
  place.type = 'hospital';
  const hospital = candidate(city, 'hospital_new');
  city.amenities[0].justCompleted = false;
  assert.ok(!hospital.verify(city), '开业时间已过则不用刚完工文案');
  assert.equal(candidate(city, 'hospital_open').hashtag, '#医疗设施');
  place.abandoned = true;
  assert.ok(!collectCitizenCandidates(city).some(c => c.variant?.startsWith('hospital_')), '废弃医院不能获赞');
}

{
  const city = town();
  city.grid[4][3].building.type = 'road';
  city.roadStates['3,4'] = { flow: 200, capacity: 100, speed: 8, freeSpeed: 20, noise: 50 };
  const traffic = candidate(city, 'traffic');
  assert.deepEqual(traffic.home, { x: 2, y: 2 }, '堵车帖由居民发出');
  assert.deepEqual(traffic.locate, { x: 3, y: 4 }, '堵车帖定位到路段');
  city.districts = [
    { id: 'a', kind: 'district', name: '滨湖区', cells: [34] },
    { id: 'b', kind: 'community', name: '湖畔$&花园', cells: [34] },
    { id: 'c', kind: 'district', name: '沿江区', cells: [67] },
  ];
  assert.ok(texts(city, traffic).every(t => t.includes('沿江区') && !t.includes('湖畔')), '路况写现场所在区');
  assert.ok(composePost(city, city.tick, traffic).textEn?.includes('沿江区'));
  city.stats.population = 10000;
  assert.ok(composePost(city, city.tick, traffic).likes <= 200, '局部堵车帖的点赞规模由路段流量决定');
  city.roadStates['3,4'].flow = 180;
  assert.ok(!traffic.verify(city), '仍拥堵但流量变动时拒绝原文案');
  city.satisfaction[0].commuteMin = 31;
  const commute = candidate(city, 'commute');
  assert.ok(texts(city, commute).some(t => t.includes('湖畔$&花园')), '通勤写住址的小区名，按原文保留特殊字符');
  assert.ok(texts(city, commute).every(t => t.includes('31') && !t.includes('小时')), '不臆测往返时长');
  city.satisfaction[0].commuteMin = 45;
  assert.ok(!commute.verify(city), '通勤仍长但引用分钟数变化，原文案失效');
  city.trips = [{ id: 1, mode: 'walk', weight: 20, departTick: 95, originX: 2, originY: 2, destX: 4, destY: 2, destType: 'shop' }];
  const active = candidate(city, 'trips_active');
  assert.ok(texts(city, active).every(t => !t.includes('上班') && !t.includes('都在骑')), '慢行人次不等于骑车通勤人数');
  city.realismMetrics.monthAccidents = 4;
  const accident = candidate(city, 'accident');
  assert.ok(texts(city, accident).every(t => !/路口|昨晚|起车祸/.test(t)), '事故加权值不能推断事故地点、时间、起数');
  city.realismMetrics.monthAccidents = 5;
  assert.ok(!accident.verify(city), '事故加权值变化后旧候选失效');
  city.clock.weather = 'snow';
  city.realismMetrics.avgCommuteMin = 4.9;
  candidate(city, 'weather_snow_plain');
  city.realismMetrics.avgCommuteMin = 25;
  const weather = candidate(city, 'weather_snow');
  assert.ok(texts(city, weather).every(t => t.includes('平均') && t.includes('25')), '天气话题引用全城平均通勤');
  city.realismMetrics.avgCommuteMin = 35;
  assert.ok(!weather.verify(city), '天气未变也要复核通勤时长');
  city.realism!.features.weather = false;
  assert.ok(!collectCitizenCandidates(city).some(c => c.topic === 'weather'), '关闭天气后不发布天气消息');
  city.grid[2][2].building.type = 'grass';
  assert.ok(!active.verify(city), '住宅拆除使全城事件的发帖人也随之失效');
}

{
  const city = town();
  const entry = {
    year: 2026, month: 10, avgCommuteMin: 20, airQuality: 70, incidents: 0, avgResponseMin: 0,
    inMigration: 0, outMigration: 0, population: 30, satisfaction: 60,
  };
  city.yearbook = [entry, { ...entry, month: 12, satisfaction: 75 }];
  assert.ok(!collectCitizenCandidates(city).some(c => c.variant?.startsWith('monthly_')), '缺月时不作相邻月份对比');
  city.yearbook[0].month = 11;
  const monthly = candidate(city, 'monthly_life');
  const report = composePost(city, city.tick, monthly);
  assert.equal(report.scope, 'city');
  assert.equal(report.locate, undefined, '全城统计没有现场定位');
  city.yearbook[1].satisfaction = 80;
  assert.ok(!monthly.verify(city), '满意度仍提高但涨幅变化后拒绝旧月报');

  city.stats.population = 100;
  const jobs = candidate(city, 'jobs_shortage');
  city.stats.jobs = 25;
  assert.ok(!jobs.verify(city), '岗位仍不足但数量变化后拒绝旧数值');
  assert.ok(texts(city, jobs).every(t => !/失业|人找工作|劳动力/.test(t)), '岗位密度不代表失业人数');
  city.realismMetrics.monthCrimes = 4;
  const crime = candidate(city, 'crime_recent');
  city.realismMetrics.monthCrimes = 5;
  assert.ok(!crime.verify(city), '全城案件数量变化后拒绝旧数值');
  assert.ok(texts(city, crime).every(t => t.includes('全城')), '案件总量不推断案发地点');
}

{
  const city = town();
  for (const x of [2, 3, 4, 5]) {
    if (x !== 2) {
      city.grid[2][x].building = { ...city.grid[2][2].building };
      city.residentKeys!.push(`${x},2`);
    }
    for (const field of ['health', 'education', 'police', 'fire'] as const) city.services[field][2][x] = 0;
  }
  const hosts = collectCitizenCandidates(city).filter(c => c.key.startsWith('service:')).map(c => c.home.x);
  assert.equal(new Set(hosts).size, 4, '多项服务同时缺失，优先由不同的受影响居民发言');
}

{
  const city = town();
  city.stats.population = 1000;
  Object.assign(city.grid[2][2].building, { powered: false, population: 120 });
  const outage = candidate(city, 'power');
  assert.equal(outage.priority, 3);
  city.citizenFeed = [composePost(city, city.tick, outage)];
  city.tick += 4;
  assert.equal(candidate(city, 'power').priority, 2, '持续停供避免重复重点提醒');
  city.realismMetrics.powerRatio = 0.2;
  assert.equal(advanceCitizenFeed(city)[0].emergency, true, '区域停电升级到全城危机，跳过普通提醒冷却');
}

{
  const city = town();
  for (const field of ['power', 'water'] as const) {
    city.grid[2][2].building[field === 'water' ? 'watered' : 'powered'] = false;
    city.realismMetrics[`${field}Ratio`] = 0.2;
    const shortage = candidate(city, field);
    assert.ok(shortage.priority === 3 && shortage.emergency, '严重全城短缺不可因只有一栋住宅断供而降低优先级');
  }
  const incident = advanceCitizenFeed(city)[0];
  assert.ok(incident.issue && incident.emergency, '午夜允许突发事件，并保留追踪读数');
  Object.defineProperty(city, 'roadStates', { get() { throw new Error('无常规名额时不应扫描普通路况'); } });
  assert.equal(advanceCitizenFeed(city)[0].id, incident.id, '只查突发时仍保留真实重大短缺');
  const loaded = normalizeCitizenFeed([incident, { ...incident, id: 'legacy', tick: 20 }], city.tick, city.gridSize, 1);
  assert.equal(loaded.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(loaded[0].issue)), incident.issue);
  assert.equal(loaded[0].textEn, incident.textEn);
  assert.ok(loaded[0].emergency);
  const dirty = normalizeCitizenFeed([{ ...incident, priority: 1, scope: 'city', roadLevel: 3 }])[0];
  assert.ok(!dirty.emergency && !dirty.locate && dirty.roadLevel === undefined);
  assert.equal(personalityForTile('2,2'), personalityForTile(stableTileKey(17, 17, 15)));
  assert.match(personalityForTile('2,2', true), /[A-Za-z]+/);
}

{
  const city = town();
  const tile = city.grid[1][3];
  tile.building.type = 'road';
  tile.building.roadNames = { x: '河畔路' };
  tile.elevated = { type: 'avenue', roadNames: { y: '环城高架' } };
  const road = { flow: 180, capacity: 100, speed: 9, freeSpeed: 20, noise: 50 };
  city.roadStates = { '3,1': road };
  const ground = candidate(city, 'traffic');
  city.districts = [{ id: 'd', kind: 'district', name: '新城区', cells: [19] }];
  assert.ok(texts(city, ground).every(t => t.includes('河畔路')), '有路名时优先使用路名');
  assert.equal(ground.priority, 2, '单点高峰拥堵不发全城重点提醒');
  assert.equal(ground.roadLevel, 0, '地面 y=1 不等于高架');
  assert.equal(ground.placeName, '河畔路');
  assert.equal(streetName(city, tile), undefined, '没有楼层信息的事故不猜测所在道路');
  city.roadStates = { '3,1,1': road };
  const elevated = composePost(city, city.tick, candidate(city, 'traffic'));
  assert.equal(elevated.roadLevel, 1);
  assert.equal(elevated.placeName, '环城高架');
  assert.equal(normalizeCitizenFeed([elevated])[0].roadLevel, 1);
  tile.elevated.roadNames!.x = '东向高架';
  assert.equal(streetName(city, tile, 1), undefined, '十字路口不猜路名');
}

{
  const city = town();
  for (const x of [3, 4, 5]) {
    city.grid[1][x].building.type = 'road';
    city.roadStates[`${x},1`] = { flow: 250, capacity: 100, speed: 5, freeSpeed: 20, noise: 80 };
  }
  Object.assign(city.realismMetrics, { parkingSatisfactionRate: 0.1, parkingOverflow: 70, parkingSearchMinutes: 12 });
  for (const topic of ['traffic', 'parking']) {
    city.tick = 96;
    city.citizenFeed = [];
    const urgent = candidate(city, topic);
    assert.equal(urgent.priority, 3, '多处严重堵塞或公共车位严重短缺可升为重点');
    city.citizenFeed = [composePost(city, city.tick, urgent)];
    city.tick += 192;
    assert.equal(candidate(city, topic).priority, 2, '持续性问题在提醒冷却期内降级');
    city.tick += 96;
    assert.equal(candidate(city, topic).priority, 3);
  }
  city.realismMetrics.parkingOverflow = 2;
  assert.equal(candidate(city, 'parking').priority, 2, '少量停车缺口不触发全城重点提醒');
}

{
  const city = town();
  city.citizenFeedHistory = recordIncidentResults({},
    [{ kind: 'escaped', crimeType: 'armed_robbery', x: 6, y: 5 }],
    [{ kind: 'handled', severity: 'serious', x: 3, y: 4 }], 95, 0);
  const accident = candidate(city, 'crash_handled');
  const escape = candidate(city, 'crime_escaped');
  assert.ok(accident.emergency && escape.emergency);
  assert.deepEqual(escape.locate, { x: 6, y: 5 });
  assert.match(composePost(city, city.tick, escape).textEn!, /got away/);
  assert.ok(texts(city, accident).every(t => t.includes('处置')));
  city.citizenGridOffset = 2;
  assert.deepEqual(candidate(city, 'crash_handled').locate, { x: 5, y: 6 }, '即时事故未发出前扩城也保持现场坐标');
  city.tick = 95 + INCIDENT_WINDOW;
  assert.ok(!accident.verify(city));
  assert.deepEqual(normalizeFeedHistory(city.citizenFeedHistory, city.tick), {}, '过期事件清理');
  city.citizenFeedHistory = recordIncidentResults({},
    [{ kind: 'resolved', crimeType: 'armed_robbery', x: 6, y: 5 }],
    [{ kind: 'self_cleared', severity: 'minor', x: 3, y: 4 }], city.tick, 2);
  const cleared = candidate(city, 'crash_cleared');
  assert.ok(!cleared.emergency && !candidate(city, 'crime_resolved').emergency);
  assert.ok(texts(city, cleared).every(t => !/送医|救护|处置/.test(t)));
  assert.match(composePost(city, city.tick, candidate(city, 'crime_resolved')).textEn!, /solved/);
}

{
  const city = town();
  const first = { x: 3, y: 2 };
  const second = { x: 4, y: 5 };
  city.activeFires = [first, second];
  for (const { x, y } of city.activeFires) {
    Object.assign(city.grid[y][x].building, { type: 'shop_small', onFire: true, fireProgress: 10 * x });
  }
  const fire = candidate(city, 'fire_active');
  assert.deepEqual(fire.locate, second, '多起火情只选燃烧进度最高的一处');
  const old = composePost(city, 96, fire);
  city.grid[5][4].building.onFire = false;
  assert.ok(!fire.verify(city), '火已扑灭时拒绝旧候选');
  city.stats.health = 90;
  const regular = Array.from({ length: 6 }, (_, index) => ({
    ...old, id: 'regular-' + index, tick: 96 + index * 4, topic: 'noise' as const, variant: undefined, emergency: false,
  }));
  city.tick = 148;
  city.citizenFeed = regular.slice(0, 2);
  assert.equal(advanceCitizenFeed(city)[0].variant, 'fire_active', '真实火情优先于第三条好评保留名额');
  city.citizenFeed = regular;
  city.citizenFeed = advanceCitizenFeed(city);
  assert.equal(city.citizenFeed.length, 7, '常规名额用完后仍然播报火情');
  assert.deepEqual(city.citizenFeed[0].locate, first);
  city.grid[5][4].building.onFire = true;
  city.tick += 4;
  city.citizenFeed = advanceCitizenFeed(city);
  assert.equal(city.citizenFeed.length, 7, '当天不同地点的同类突发也不刷屏');
  city.citizenFeedHistory = recordIncidentResults({},
    [{ kind: 'escaped', crimeType: 'armed_robbery', x: 6, y: 5 }],
    [{ kind: 'handled', severity: 'serious', x: 3, y: 4 }], city.tick, 0);
  for (let i = 0; i < 2; i++) {
    city.tick += 4;
    city.citizenFeed = advanceCitizenFeed(city);
  }
  assert.equal(city.citizenFeed.filter(p => p.emergency).length, 2, '每天突发最多两条');
}

{
  const city = town();
  const day = Array.from({ length: 60 }, (_, i) => i + 1).find(d => hash01('night:' + d) < 0.2)!;
  city.tick = day * 96 + 4;
  const landmark = city.grid[3][5].building;
  Object.assign(landmark, { type: 'museum', constructionProgress: 100, powered: true });
  city.amenities = [{ x: 5, y: 3 }];
  const post = advanceCitizenFeed(city)[0];
  assert.equal(post.variant, 'landmark_night');
  assert.match(post.textEn!, /night/);
  landmark.powered = false;
  assert.equal(advanceCitizenFeed(city).length, 0, '停电地标和普通日常动态不在深夜发出');
  city.grid[2][2].sim!.noise = 55;
  assert.equal(advanceCitizenFeed(city)[0].topic, 'noise', '偶发的深夜时段可播真实噪声');
}

{
  const city = town();
  const facility = city.grid[3][5].building;
  Object.assign(facility, { type: 'school', constructionProgress: 100, powered: true, watered: true, jobs: 10 });
  city.amenities = [{ x: 5, y: 3, justCompleted: true }];
  const school = candidate(city, 'school_open');
  const trip = {
    id: 1, originX: 2, originY: 2, destX: 5, destY: 3, destType: 'school' as const,
    mode: 'transit' as const, departTick: 95, arriveTick: 99, weight: 3,
  };
  for (const [transitKind, zh, en] of [
    ['bus', '公交', 'bus'], ['metro', '地铁', 'metro'], ['rail', '火车', 'train'], ['high_speed', '高铁', 'high-speed train'],
  ] as const) {
    city.trips = [{ ...trip, transitKind }];
    const journey = candidate(city, 'journey');
    const post = composePost(city, city.tick, journey);
    assert.deepEqual(post.author.home, { x: 2, y: 2 });
    assert.deepEqual(post.locate, { x: 5, y: 3 });
    assert.ok(post.text.includes(zh) && post.text.includes('上学') && post.textEn?.includes(en) && post.textEn.includes('school'));
  }
  for (const change of [{ freight: true }, { originX: 5, originY: 3 }, { arriveTick: 96 }, { departTick: 92 }]) {
    city.trips = [{ ...trip, ...change }];
    assert.ok(!collectCitizenCandidates(city).some(c => c.variant === 'journey'));
  }
  city.trips = [trip];
  facility.type = 'shop_medium';
  assert.ok(!school.verify(city) && !collectCitizenCandidates(city).some(c => c.variant === 'journey'),
    '目的地池替换到商铺时，不再声称居民去上学');
  const open = candidate(city, 'shop_open');
  for (const change of [{ powered: false }, { watered: false }, { jobs: 0 }, { constructionProgress: 80 }]) {
    const original = { ...facility };
    Object.assign(facility, change);
    assert.ok(!open.verify(city) && !collectCitizenCandidates(city).some(c => c.variant === 'shop_open'));
    Object.assign(facility, original);
  }
  city.amenities[0].justCompleted = false;
  assert.ok(!open.verify(city));
  for (const [type, variant] of [
    ['shop_medium', 'visit_shop'], ['grand_department_store', 'visit_shop'], ['school', 'visit_school'],
    ['public_library', 'visit_library'], ['museum', 'visit_landmark'], ['sky_residence_tower', 'visit_landmark'],
  ] as const) {
    facility.type = type;
    const visit = candidate(city, variant);
    for (let i = 0; i < 32; i++) {
      const post = composePost(city, city.tick + 4 * i, visit);
      assert.ok(post.textEn && !/\{\w+\}|\[object Object\]|undefined/.test(post.text + post.textEn));
    }
  }
}

console.log('  ✓ 市民广场事实校验通过（水电、停车、服务、通勤、地点、事件、出行、开业及双语文案）');
