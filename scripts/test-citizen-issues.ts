/** npm run test:citizen-issues */
import assert from 'node:assert/strict';
import { createInitialGameState, simulateTick } from '@/lib/simulation';
import { computeClock } from '@/games/isocity/realism/clock';
import {
  advanceCitizenFeed, collectCitizenCandidates, composePost, normalizeCitizenFeed,
  CITIZEN_DAILY_CAP, CITIZEN_EMERGENCY_CAP,
  type CitizenPost, type CitizenTopic,
} from '@/games/isocity/feedback';
import {
  advanceCitizenIssues, followUpText, initCitizenIssue, issueDetails, issueStatus, normalizeCitizenIssue,
} from '@/games/isocity/feedback/issues';
import { applyMayorAction, updateCitizenNotebook } from '@/games/isocity/feedback/notebook';
import type { GameState } from '@/games/isocity/types/game';

const home = { x: 2, y: 3 };
const site = { x: 3, y: 3 };
const firstTick = 144;

function at(v: GameState, tick: number) {
  v.tick = tick;
  v.clock = computeClock(2026, 1, 1, tick);
}

function city() {
  const v = createInitialGameState(16, '回访');
  at(v, firstTick);
  const tile = v.grid[home.y][home.x];
  Object.assign(tile.building, {
    type: 'house_small', age: 12, population: 16, powered: false, watered: false,
    onFire: false, abandoned: false, constructionProgress: 100,
  });
  tile.zone = 'residential';
  tile.pollution = 55;
  tile.sim = { noise: 60, pollution: 55, landValue: 25, accessibility: 0, developScore: 0, parkingStress: 0.9 };
  v.satisfaction = [{
    tileKey: '2,3', population: 16, serviceScore: 18, score: 40, commuteMin: 43, envScore: 20, housingScore: 50,
  }];
  Object.assign(v.realismMetrics, {
    parkingDemand: 40, parkingSatisfactionRate: 0.5, powerRatio: 0.5, waterRatio: 0.62,
  });
  return v;
}

function report(v: GameState, topic: CitizenTopic, options: Partial<CitizenPost> = {}) {
  const post: CitizenPost = {
    topic, mood: 'worried', author: { name: '王明', job: '医生', home }, scope: 'site', locate: home,
    tick: v.tick, id: v.tick + ':' + topic, text: '市民反馈', likes: 7, hashtag: '#关注', priority: 2, ...options,
  };
  post.issue = initCitizenIssue(v, post);
  assert.ok(post.issue, topic + ' ' + (post.variant ?? ''));
  v.citizenFeed.push(post);
  return post;
}

function advance(v: GameState, tick: number) {
  at(v, tick);
  v.citizenFeed = advanceCitizenIssues(v);
  return v.citizenFeed.map(p => issueStatus(v, p));
}

{
  const v = city();
  v.realismMetrics.powerRatio = 0.3;
  const published = advanceCitizenFeed(v);
  assert.equal(published.length, 1);
  assert.equal(published[0].issue?.kind, 'power');
  assert.equal(published[0].issue?.before.value, 0);
  v.grid[1][3].building.type = 'road';
  v.roadStates['3,1'] = { flow: 15, capacity: 10, speed: 4, freeSpeed: 10, noise: 40 };
  const source = collectCitizenCandidates(v).find(c => c.topic === 'traffic' && !c.variant);
  assert.ok(source);
  const road = composePost(v, v.tick, source);
  assert.equal(road.roadLevel, 0);
  assert.equal(initCitizenIssue(v, road)?.kind, 'traffic');
  v.citizenFeed = published;
  Object.assign(v.grid[5][4].building, { type: 'power_plant', constructionProgress: 100, abandoned: false });
  let live = applyMayorAction(v, published[0], 'tracking');
  for (let i = 0; i < 8; i++) live = simulateTick(live);
  const updated = live.citizenFeed.find(p => p.id === published[0].id);
  assert.ok(updated);
  assert.equal(issueStatus(live, updated), 'resolved');
  assert.equal(updated.issue?.followUpTick, firstTick + 8);
  assert.equal(live.citizenNotebook?.[0].post, updated);
  console.log('✓ 检测和组稿区分地面与高架，真实模拟建电厂后回访同步到追踪列表');
}

{
  const v = city();
  const original = report(v, 'power');
  const copy = structuredClone(original);
  assert.equal(issueStatus(v, original), 'open');
  v.grid[3][2].building.powered = true;
  assert.deepEqual(advance(v, 148), ['improving']);
  const first = v.citizenFeed;
  assert.equal(advanceCitizenIssues(v), first);
  assert.equal(followUpText(first[0]), undefined);
  assert.deepEqual(issueDetails(v, first[0]), [{ label: '住宅供电', before: '中断', now: '正常' }]);
  assert.equal(issueDetails(v, first[0], true)[0].now, 'On');
  v.grid[3][2].building.powered = false;
  assert.deepEqual(advance(v, 152), ['open']);
  v.grid[3][2].building.powered = true;
  assert.deepEqual(advance(v, 156), ['improving']);
  assert.deepEqual(advance(v, 160), ['resolved']);
  const confirmed = v.citizenFeed[0];
  assert.equal(confirmed.author, original.author);
  assert.deepEqual(original, copy);
  assert.equal(confirmed.issue?.followUpTick, 160);
  assert.ok(followUpText(confirmed)?.includes('电'));
  assert.ok(followUpText(confirmed, true)?.includes('power'));
  v.citizenFeed = normalizeCitizenFeed(JSON.parse(JSON.stringify(v.citizenFeed)), v.tick, v.gridSize);
  assert.equal(issueStatus(v, v.citizenFeed[0]), 'resolved');
  v.grid[3][2].building.powered = false;
  assert.deepEqual(advance(v, 164), ['open']);
  v.grid[3][2].building.powered = true;
  assert.deepEqual(advance(v, 168), ['improving']);
  assert.deepEqual(advance(v, 172), ['resolved']);
  assert.equal(v.citizenFeed[0].issue?.followUpTick, 160);
  console.log('✓ 复查幂等，反复需重新计时，历史回访保留一次，原帖与作者不变');
}

{
  const v = city();
  report(v, 'water');
  report(v, 'power', { variant: 'power_shortage', scope: 'city', locate: undefined });
  report(v, 'water', { variant: 'water_shortage', scope: 'city', locate: undefined });
  v.grid[3][2].building.watered = true;
  v.realismMetrics.waterRatio = 0.95;
  v.realismMetrics.powerRatio = 0.93;
  assert.deepEqual(advance(v, 148), ['improving', 'improving', 'improving']);
  assert.deepEqual(advance(v, 152), ['resolved', 'improving', 'resolved']);
  assert.equal(issueDetails(v, v.citizenFeed[2])[0].before, '62%');
  at(v, 172);
  assert.equal(issueStatus(v, v.citizenFeed[0]), 'unknown');
  assert.deepEqual(issueDetails(v, v.citizenFeed[0]), []);
  assert.deepEqual(advance(v, 172), ['improving', 'improving', 'improving']);
  v.realism.features.utilities = false;
  v.realismMetrics.powerRatio = 1;
  assert.deepEqual(advance(v, 176), ['unknown', 'unknown', 'unknown']);
  v.realism.features.utilities = true;
  assert.deepEqual(advance(v, 180), ['improving', 'improving', 'improving']);
  assert.deepEqual(advance(v, 184), ['resolved', 'resolved', 'resolved']);
  console.log('✓ 城市供需比与住宅水电分开判断，跨时跳过复查、功能关闭均不会确认恢复');
}

{
  const v = city();
  v.realismMetrics.parkingOverflow = 20;
  v.realismMetrics.parkingSearchMinutes = 11;
  report(v, 'parking', { scope: 'reference' });
  report(v, 'parking', { variant: 'parking_local' });
  v.realismMetrics.parkingSatisfactionRate = 0.78;
  v.realismMetrics.parkingOverflow = 9;
  v.realismMetrics.parkingSearchMinutes = 6;
  v.grid[3][2].sim!.parkingStress = 0.47;
  assert.deepEqual(advance(v, 148), ['improving', 'improving']);
  const [restored] = normalizeCitizenFeed([v.citizenFeed[0]], v.tick, v.gridSize);
  assert.deepEqual(issueDetails(v, restored).map(r => [r.before, r.now]),
    [['50%', '78%'], ['20', '9'], ['11 分钟', '6 分钟']]);
  v.realismMetrics.parkingDemand = 0;
  delete v.grid[3][2].sim!.parkingStress;
  assert.deepEqual(advance(v, 152), ['unknown', 'unknown']);
  assert.equal(followUpText(v.citizenFeed[0]), undefined);
  v.realismMetrics.parkingDemand = 5;
  v.grid[3][2].sim!.parkingStress = 0.93;
  assert.deepEqual(advance(v, 156), ['improving', 'open']);
  assert.deepEqual(advance(v, 160), ['resolved', 'open']);
  assert.equal(issueDetails(v, v.citizenFeed[1])[0].now, '93%');
  console.log('✓ 全城与住宅停车分开追踪，无需求、缺压力数据均不算改善');
}

{
  const v = city();
  v.grid[3][3].building.type = 'road';
  v.grid[3][3].elevated = { type: 'road' };
  const heavy = { flow: 15, capacity: 10, speed: 3, freeSpeed: 10, noise: 10 };
  const free = { ...heavy, flow: 3, speed: 9 };
  v.roadStates = { '3,3': heavy, '3,3,1': heavy };
  report(v, 'traffic', { locate: site, roadLevel: 0 });
  report(v, 'traffic', { locate: site, roadLevel: 1 });
  v.roadStates['3,3'] = free;
  assert.deepEqual(advance(v, 148), ['improving', 'open']);
  assert.deepEqual(advance(v, 152), ['resolved', 'open']);
  assert.deepEqual(issueDetails(v, v.citizenFeed[0]).map(r => [r.before, r.now]), [['150%', '30%'], ['30%', '90%']]);
  v.roadStates['3,3,1'] = { ...free, speed: 4 };
  assert.deepEqual(advance(v, 156), ['resolved', 'improving']);
  assert.deepEqual(advance(v, 160), ['resolved', 'improving']);
  delete v.roadStates['3,3,1'];
  assert.deepEqual(advance(v, 164), ['resolved', 'unknown']);
  v.roadStates['3,3,1'] = free;
  assert.deepEqual(advance(v, 168), ['resolved', 'improving']);
  delete v.grid[3][3].elevated;
  assert.deepEqual(advance(v, 172), ['resolved', 'unknown']);
  assert.equal(followUpText(v.citizenFeed[1]), undefined);
  console.log('✓ 高架和地面分别按流量和速度确认，拆路后不能沿用旧路况');
}

{
  const v = city();
  for (const topic of ['health', 'education', 'safety', 'fire', 'noise', 'pollution'] as const) report(v, topic);
  for (const field of ['health', 'education', 'police', 'fire'] as const) v.services[field][3][2] = 50;
  v.grid[3][2].sim!.noise = 40;
  v.grid[3][2].pollution = 29;
  at(v, 145);
  assert.equal(issueStatus(v, v.citizenFeed[0]), 'open');
  assert.deepEqual(advance(v, 148), Array(6).fill('improving'));
  assert.deepEqual(advance(v, 152), Array(6).fill('resolved'));
  v.realism.features.environment = false;
  v.realism.features.services = false;
  assert.deepEqual(advance(v, 156), Array(6).fill('unknown'));
  console.log('✓ 四项公共服务按整点覆盖复查，环境层缺失时不误报');
}

{
  const v = city();
  report(v, 'commute');
  report(v, 'health', { variant: 'services_low' });
  assert.deepEqual(advance(v, 148), ['open', 'open']);
  v.satisfaction[0].serviceScore = 38;
  v.satisfaction[0].commuteMin = 29;
  assert.deepEqual(advance(v, 192), ['improving', 'improving']);
  assert.deepEqual(advance(v, 196), ['improving', 'improving']);
  assert.deepEqual(advance(v, 284), ['improving', 'improving']);
  assert.deepEqual(advance(v, 288), ['resolved', 'resolved']);
  assert.equal(v.citizenFeed[0].issue?.followUpTick, 288);
  console.log('✓ 满意度快照一天只算一次，通勤与综合服务要等两次午夜更新');
}

{
  const v = city();
  const target = v.grid[3][3].building;
  Object.assign(target, { type: 'shop_small', onFire: true, age: 20, abandoned: false });
  report(v, 'fire', { variant: 'fire_active', locate: site });
  report(v, 'water');
  target.onFire = false;
  v.grid[3][2].building.watered = true;
  assert.deepEqual(advance(v, 148), ['improving', 'improving']);
  target.type = 'grass';
  v.grid[3][2].building.age = 0;
  assert.deepEqual(advance(v, 152), ['unknown', 'unknown']);
  v.grid[3][2].building.age = 14;
  target.type = 'shop_small';
  assert.deepEqual(advance(v, 156), ['unknown', 'unknown']);
  assert.ok(v.citizenFeed.every(p => !followUpText(p)));
  const fire = city();
  Object.assign(fire.grid[3][3].building, { type: 'shop_small', onFire: true, age: 20, abandoned: false });
  report(fire, 'fire', { variant: 'fire_active', locate: site });
  fire.grid[3][3].building.onFire = false;
  advance(fire, 148);
  assert.deepEqual(advance(fire, 152), ['resolved']);
  console.log('✓ 火灾扑灭才可回访，烧毁、住户拆迁或原址重建均停止追踪');
}

{
  const v = city();
  const post = report(v, 'power');
  const legacy = { ...post, issue: undefined };
  assert.equal(issueStatus(v, legacy), 'unknown');
  assert.deepEqual(issueDetails(v, legacy), []);
  assert.equal(initCitizenIssue(v, { ...legacy, mood: 'happy' }), undefined);
  assert.equal(initCitizenIssue(v, { ...legacy, topic: 'traffic', variant: 'trips_car' }), undefined);
  assert.equal(initCitizenIssue(v, { ...legacy, topic: 'safety', variant: 'crime_recent' }), undefined);
  for (const patch of [
    { before: { value: 1 } }, { checkedTick: 156 }, { followUpTick: 148, checkedTick: 148 },
    { checkedTick: 152, followUpTick: 152 }, { checkedTick: 152, now: { value: 1 } },
    { kind: 'constructor' }, { healthySince: 144 }, { checkedTick: 100 }, { homeAge: -1 },
    { now: { value: NaN } }, { before: { value: '0' } },
  ]) assert.equal(normalizeCitizenIssue({ ...post.issue, ...patch }, 152, post.tick), undefined);
  console.log('✓ 旧帖、正面或非定位事件不补造基线，损坏与未来观测数据被拒绝');
}

{
  const v = city();
  const original = report(v, 'water');
  for (let i = 1; i < CITIZEN_DAILY_CAP + CITIZEN_EMERGENCY_CAP; i++) {
    v.citizenFeed.push({
      ...original, id: 'item-' + i, tick: v.tick - 4 * i, issue: undefined, emergency: i >= CITIZEN_DAILY_CAP,
    });
  }
  v.grid[3][2].building.watered = true;
  for (const tick of [148, 152]) {
    at(v, tick);
    v.citizenFeed = advanceCitizenFeed(v);
  }
  assert.equal(v.citizenFeed.length, CITIZEN_DAILY_CAP + CITIZEN_EMERGENCY_CAP);
  assert.equal(v.citizenFeed[0].issue?.followUpTick, 152);

  const archive = city();
  const note = report(archive, 'water');
  const tracked = applyMayorAction(archive, note, 'tracking');
  tracked.citizenFeed = [];
  tracked.grid[3][2].building.watered = true;
  at(tracked, 148);
  const once = updateCitizenNotebook(tracked);
  at(once, 152);
  const twice = updateCitizenNotebook(once);
  assert.equal(twice.citizenFeed.length, 0);
  assert.equal(twice.citizenNotebook?.[0].post.issue?.followUpTick, 152);
  console.log('✓ 当日名额已满和原帖已移出列表时，追踪与回访仍持续且不增加帖子');
}
