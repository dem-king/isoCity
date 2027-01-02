// 市民吐槽（Citizen Feed）自测脚本（esbuild 打包后在 Node 中运行）：
// node_modules/.bin/esbuild scripts/test-citizen-feed.ts --bundle --platform=node --format=cjs --alias:@=./src --outfile=scripts/.tmp-citizen-feed-test.cjs && node scripts/.tmp-citizen-feed-test.cjs
import './test-citizen-facts';
import { countCitizenAlerts, getCitizenFollows, toggleCitizenFollow } from '@/components/game/panels/citizenFeedStore';
import { bulldozeTile, createInitialGameState, simulateTick } from '@/lib/simulation';
import { computeClock } from '@/games/isocity/realism/clock';
import { reportCrimeOutcome } from '@/games/isocity/realism/crimeWatch';
import { reportAccidentOutcome } from '@/games/isocity/realism/accidents';
import { migrateGameState } from '@/games/isocity/realism/state';
import {
  advanceCitizenFeed,
  dailyPostHours,
  CITIZEN_EMERGENCY_CAP,
  normalizeCitizenFeed,
  normalizeFeedHistory,
  recordFeedEvents,
  resizeCitizenData,
  collectCitizenCandidates,
  composePost,
  CITIZEN_FEED_MAX,
  CITIZEN_DAILY_CAP,
  CITIZEN_OPENING_WINDOW,
  isPositiveMood,
  type CitizenFeedView,
  type CitizenPost,
} from '@/games/isocity/feedback';
import type { ResidentSatisfaction, RealismMetrics, RoadSegmentState } from '@/games/isocity/types/realism';
import { hash01, stableTileKey } from '@/games/isocity/feedback/names';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean, extra?: unknown) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.log(`  ✗ ${name}`, extra ?? '');
  }
}

function makeTile(type: string, extra: any = {}) {
  return {
    x: 0, y: 0, zone: 'none',
    building: {
      type, level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 10, constructionProgress: 100, abandoned: false,
    },
    landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    ...extra,
  };
}

function makeGrid(size: number) {
  const grid: any[] = [];
  for (let y = 0; y < size; y++) {
    const row: any[] = [];
    for (let x = 0; x < size; x++) {
      const t = makeTile('grass');
      t.x = x; t.y = y;
      row.push(t);
    }
    grid.push(row);
  }
  return grid;
}

const SIZE = 20;
const BASE = createInitialGameState(SIZE, 'FeedTest');

function view(patch: Partial<CitizenFeedView> = {}): CitizenFeedView {
  return {
    grid: BASE.grid,
    gridSize: SIZE,
    satisfaction: [],
    realismMetrics: BASE.realismMetrics,
    roadStates: {},
    services: BASE.services,
    tick: 96,
    citizenFeed: [],
    // P1 切片：默认「无事件」状态
    clock: { ...BASE.clock, weather: 'clear' },
    trips: [],
    devQueue: [],
    yearbook: [],
    stats: BASE.stats,
    day: 1,
    ...patch,
  };
}

function metrics(patch: Partial<RealismMetrics>): RealismMetrics {
  return { ...BASE.realismMetrics, ...patch };
}

function coveredServices() {
  const services = structuredClone(BASE.services);
  for (const field of ['health', 'education', 'police', 'fire'] as const) {
    for (const row of services[field]) row.fill(90);
  }
  return services;
}

function saturation(tileKey: string, patch: Partial<ResidentSatisfaction> = {}): ResidentSatisfaction {
  return { tileKey, population: 30, commuteMin: 12, serviceScore: 90, envScore: 85, housingScore: 85, score: 80, ...patch };
}

function seg(flow: number, capacity: number, speed: number, freeSpeed: number): RoadSegmentState {
  return { flow, capacity, speed, freeSpeed, noise: 50 };
}

function assertPostShape(p: CitizenPost): boolean {
  return typeof p.id === 'string' && p.id.length > 0 &&
    typeof p.tick === 'number' &&
    !!p.author && typeof p.author.name === 'string' && p.author.name.length > 0 &&
    typeof p.author.job === 'string' &&
    typeof p.mood === 'string' && typeof p.topic === 'string' &&
    typeof p.text === 'string' && p.text.length > 0 &&
    !!p.textEn && !/[{}]/.test(p.text + p.textEn) &&
    typeof p.hashtag === 'string' && p.hashtag.startsWith('#') &&
    typeof p.likes === 'number' && p.likes >= 1 &&
    (p.scope === 'city' ? !p.locate : !!p.locate && Number.isFinite(p.locate.x) && Number.isFinite(p.locate.y)) &&
    (p.priority === 1 || p.priority === 2 || p.priority === 3);
}

// 一座「问题城市」：停电/停水/停车难/堵车/通勤远/缺服务/噪声/污染 全都有，外加一个宜居地块和一座公园
function problemCity(): CitizenFeedView {
  const grid: any = makeGrid(SIZE);
  const put = (x: number, y: number, type: string, extra: any = {}) => {
    grid[y][x] = { ...makeTile(type, extra), x, y };
  };
  put(2, 2, 'house_small', {
    zone: 'residential', pollution: 40,
    sim: { noise: 55, parkingStress: 0.9 },
    building: { ...makeTile('house_small').building, level: 2, population: 30, powered: false, watered: false },
  });
  put(6, 2, 'house_small', {
    zone: 'residential', pollution: 0,
    sim: { noise: 5, parkingStress: 0.1 },
    building: { ...makeTile('house_small').building, level: 2, population: 30, powered: true, watered: true },
  });
  put(5, 3, 'park', { building: { ...makeTile('park').building, level: 1 } });

  return view({
    grid,
    satisfaction: [
      saturation('2,2', { population: 30, commuteMin: 45, serviceScore: 10, envScore: 20, housingScore: 40, score: 35 }),
      saturation('6,2', { population: 30, commuteMin: 10, serviceScore: 90, envScore: 90, housingScore: 90, score: 92 }),
    ],
    realismMetrics: metrics({
      parkingDemand: 50,
      parkingSatisfactionRate: 0.5,
      parkingOverflow: 20,
      parkingSearchMinutes: 6,
    }),
    roadStates: { '3,4': seg(200, 100, 8, 20) },
    services: BASE.services,
  });
}

console.log('1) 初始状态与存档迁移');
{
  const s0 = createInitialGameState(16, 'InitTown');
  check('初始 state 自带空 citizenFeed', Array.isArray(s0.citizenFeed) && s0.citizenFeed.length === 0);

  const clone: any = JSON.parse(JSON.stringify(s0));
  delete clone.citizenFeed;
  const migrated = migrateGameState(clone);
  check('旧存档缺字段 → 迁移补 []', Array.isArray(migrated.citizenFeed) && migrated.citizenFeed.length === 0);

  const dirty = migrateGameState({
    ...clone,
    tick: 96,
    citizenFeed: [
      { id: 'bad1' },
      { id: 'ok', tick: 96, topic: 'traffic', mood: 'angry', text: '好堵', author: { name: '张三', job: '职员', home: { x: 1, y: 1 } }, hashtag: '#堵车', likes: 3, locate: { x: 1, y: 1 }, priority: 2 },
      { id: 'bad2', tick: 10, topic: 'not_a_topic', mood: 'angry', text: 'x' },
    ],
  } as any);
  check('存档清洗：保留合法条目、丢弃脏条目', dirty.citizenFeed.length === 1 && dirty.citizenFeed[0].id === 'ok');

  const sample = dirty.citizenFeed[0];
  const clean = normalizeCitizenFeed([
    sample, sample, { ...sample, id: 'future', tick: 200 }, { ...sample, id: 'negative', tick: -1 },
    { ...sample, id: 'invalid', tick: 96.5 }, { ...sample, id: 'empty', text: ' ' },
    { ...sample, id: 'bad-fields', tick: 100, likes: -12, mood: 'unknown', priority: 8,
      locate: { x: 16, y: 1 }, author: { home: { x: 2, y: 0.5 } } },
  ], 100, 16);
  check('存档移除重复、未来、非法 tick 与空正文，并按时间倒排',
    clean.map(p => p.id).join(',') === 'bad-fields,ok');
  check('坏坐标不可定位或关注，非法心情、点赞数和优先级安全回退',
    !clean[0].locate && clean[0].author.home === null && clean[0].likes === 0 &&
    clean[0].mood === 'neutral' && clean[0].priority === 2);
  const recent = normalizeFeedHistory({
    'open:park:1,2': 4001 - CITIZEN_OPENING_WINDOW, 'open:park:2,3': 4000 - CITIZEN_OPENING_WINDOW,
    'build:new_shop:3,4': 1,
    'monthly:2026-5': 4001, 'monthly:2026-4': 3999.5, 'bogus': 3950,
  }, 4000);
  check('清理伪造、过期的事件记录，只保留有效期内设施完工事件',
    Object.keys(recent).join(',') === 'open:park:1,2');

  const garbage = normalizeCitizenFeed('not-an-array');
  check('normalizeCitizenFeed 非数组 → []', Array.isArray(garbage) && garbage.length === 0);
}

console.log('2) 无居民 / 非整点不生成');
{
  const quiet = view({ tick: 96 });
  const outQuiet = advanceCitizenFeed(quiet);
  check('没有居民时不会凭空产生发言', outQuiet.length === 0);

  const atNonHour = view({ tick: 97 });
  check('非整点 tick（%4 !== 0）直接返回原数组引用', advanceCitizenFeed(atNonHour) === atNonHour.citizenFeed);

  const candidates = collectCitizenCandidates(quiet);
  check('无居民时候选为空', candidates.length === 0);
}

console.log('3) 检测层 & 事实校验 verify()');
{
  const city = problemCity();
  const cands = collectCitizenCandidates(city);
  const topics = new Set<string>(cands.map((c) => c.topic));
  const expected = ['power', 'water', 'parking', 'traffic', 'commute', 'noise', 'pollution', 'life', 'leisure'];
  check(
    `问题城市应命中 ${expected.length} 类话题`,
    expected.every((t) => topics.has(t)) && [...topics].some((t) => ['health', 'education', 'safety'].includes(t)),
    [...topics],
  );
  check('候选全部通过自身 verify()', cands.every((c) => c.verify(city)));
  check('每个候选都带可定位坐标与住宅坐标', cands.every((c) => Number.isFinite(c.locate.x) && Number.isFinite(c.home.x)));

  // 篡改事实后 verify() 必须拒绝
  const powerCand = cands.find((c) => c.topic === 'power')!;
  const fixed: any = { ...city, grid: city.grid.map((row) => row.map((t) => ({ ...t, building: { ...t.building } }))) };
  fixed.grid[2][2].building.powered = true;
  check('事实变化后 verify() 返回 false（防胡说）', powerCand.verify(city) === true && powerCand.verify(fixed) === false);

  const trafficCand = cands.find((c) => c.topic === 'traffic')!;
  check('拥堵消失后交通候选 verify() 返回 false', trafficCand.verify({ ...city, roadStates: { '3,4': seg(50, 100, 20, 20) } }) === false);
}

console.log('4) 生成：分时段发布、字段完整、正负配比');
{
  const city = problemCity();
  const slots = dailyPostHours(1);
  check('常规动态不在午夜批量发出', !advanceCitizenFeed(city).length);
  check('早中晚共六段，每天确定性错开一小时以内',
    slots.length === 6 && slots.every((h, i) => Math.abs(h - (6 + i * 3)) <= 1) &&
    slots.join() === dailyPostHours(1).join() && slots.join() !== dailyPostHours(2).join());
  const firstAt = 96 + slots[0] * 4;
  const first = advanceCitizenFeed({ ...city, tick: firstAt });
  check('首个常规时段只生成一条', first.length === 1 && first[0].tick === firstAt);
  check('中英文文案均完整、无槽位', first.length === 1 && first.every(assertPostShape));
  const twice = advanceCitizenFeed({ ...problemCity(), tick: firstAt });
  check('确定性：相同输入两次生成结果完全一致', JSON.stringify(twice) === JSON.stringify(first));
  const second = advanceCitizenFeed({ ...city, tick: 96 + slots[1] * 4, citizenFeed: first });
  const third = advanceCitizenFeed({ ...city, tick: 96 + slots[2] * 4, citizenFeed: second });
  check('每时段最多新增一条，最新在前', second.length === 2 && third.length === 3 &&
    third[0].tick > third[1].tick && third[1].tick > third[2].tick);
  check('有足量候选时前三条含一条好评', third.some(p => isPositiveMood(p.mood)));
  const skipped = advanceCitizenFeed({ ...city, tick: firstAt + 1, citizenFeed: first });
  check('非整点不生成（返回原数组）', skipped === first);
}

console.log('5) 每日上限与同话题每日上限');
{
  let feed: CitizenPost[] = [];
  const baseCity = problemCity();
  for (let t = 96; t < 192; t += 4) {
    feed = advanceCitizenFeed({ ...baseCity, tick: t, citizenFeed: feed });
  }
  const day1 = feed.filter((p) => Math.floor(p.tick / 96) === 1);
  check('单日全城不超过 6 条', day1.length <= CITIZEN_DAILY_CAP && day1.length >= 3, day1.length);
  const before = (hour: number) => day1.filter(p => p.tick < 96 + hour * 4).length;
  check('为早晚时段保留名额，7 点前最多 4 条、16 点前最多 5 条，傍晚后满 6 条',
    before(7) <= 4 && before(16) <= 5 && day1.length === 6 && day1.some(p => p.tick >= 160),
    day1.map(p => p.tick));
  const byTopic: Record<string, number> = {};
  for (const p of day1) byTopic[p.topic] = (byTopic[p.topic] || 0) + 1;
  check('同话题单日不超过 2 条', Object.values(byTopic).every((n) => n <= 2), byTopic);
  check('有足量候选时每日正反馈至少 30%', day1.length === 6 && day1.filter(p => isPositiveMood(p.mood)).length >= 2, day1.map(p => p.topic));
}

console.log('6) 冷却：同话题 + 同地块 2 个游戏日内不重复');
{
  const grid: any = makeGrid(SIZE);
  grid[2][2] = {
    ...makeTile('house_small', {
      zone: 'residential',
      building: { ...makeTile('house_small').building, population: 30, powered: false },
    }),
    x: 2, y: 2,
  };
  const single = view({
    grid,
    services: coveredServices(),
    satisfaction: [saturation('2,2', { commuteMin: 10, serviceScore: 90, score: 40 })],
  });
  const at = (t: number, feed: CitizenPost[]) => advanceCitizenFeed({ ...single, tick: t, citizenFeed: feed });

  let feed = at(128, []);
  check('单话题城市：首日生成 1 条停电帖', feed.length === 1 && feed[0].topic === 'power', feed.map((p) => p.topic));

  for (let t = 132; t < 192; t += 4) feed = at(t, feed);
  check('当日冷却：同话题同地块不重复刷屏', feed.length === 1);

  feed = at(224, feed);
  check('次日（+96 tick）冷却仍生效', feed.length === 1);

  feed = at(320, feed);
  check('满 2 个游戏日（+192 tick）后可再次发言', feed.length === 2 && feed[0].tick === 320 && feed[0].topic === 'power');

  // 同一段文案 96 tick 内不重复
  feed = [];
  for (let t = 96; t < 96 * 6; t += 4) {
    feed = at(t, feed);
  }
  let dupNear = false;
  for (let i = 1; i < feed.length; i++) {
    for (let j = i + 1; j < feed.length; j++) {
      if (feed[i].text === feed[j].text && Math.abs(feed[i].tick - feed[j].tick) < 96) dupNear = true;
    }
  }
  check('同文案 96 tick 内不重复', !dupNear);
}

console.log('7) 长期运行：上限 40 条 & 多日节流 & 文本无模板残留');
{
  const baseCity = problemCity();
  let feed: CitizenPost[] = [];
  const duration = 96 * 16;
  for (let t = 96; t < 96 + duration; t += 4) {
    feed = advanceCitizenFeed({ ...baseCity, tick: t, citizenFeed: feed });
  }
  check('超过 40 条时只保留最新 40 条', feed.length === CITIZEN_FEED_MAX && feed.every(p => p.tick > 96), feed.length);
  check('长跑后每条字段仍完整', feed.every(assertPostShape));
  check('长跑后时间倒序（最新在前）', feed.every((p, i) => i === 0 || feed[i - 1].tick >= p.tick));

  const perDay: Record<number, number> = {};
  for (const p of feed) {
    const b = Math.floor(p.tick / 96);
    perDay[b] = (perDay[b] || 0) + 1;
  }
  check('每日条数均不超过 6', Object.values(perDay).every((n) => n <= CITIZEN_DAILY_CAP), perDay);

  let dupNear = false;
  for (let i = 0; i < feed.length; i++) {
    for (let j = i + 1; j < feed.length; j++) {
      if (feed[i].text === feed[j].text && Math.abs(feed[i].tick - feed[j].tick) < 96) dupNear = true;
    }
  }
  check('多日运行：同文案 96 tick 内不重复', !dupNear);
}

console.log('8) 模板槽位全填充：每个话题、每种模板');
{
  const city = problemCity();
  const cands = collectCitizenCandidates(city);
  let bad = 0;
  for (const c of cands) {
    for (let tick = 96; tick < 96 * 30; tick += 96) {
      const p = composePost(city, tick, c);
      if (!p.textEn || /[{}]/.test(p.text + p.textEn)) bad++;
    }
  }
  check('所有候选在多天里挑到的模板都没有残留 {slot}', bad === 0, bad);
}

console.log('9) 集成：simulateTick 跑一座真实小镇 3 天');
{
  const size = 30;
  const grid: any = makeGrid(size);
  for (let x = 2; x <= 27; x++) grid[15][x] = { ...makeTile('road'), x, y: 15 };
  grid[12][2] = { ...makeTile('power_plant'), x: 2, y: 12 };
  grid[18][2] = { ...makeTile('water_tower'), x: 2, y: 18 };
  for (let x = 4; x <= 24; x++) {
    grid[14][x] = {
      ...makeTile('house_small', {
        zone: 'residential',
        building: { ...makeTile('house_small').building, level: 2, population: 24, constructionProgress: 100, powered: true, watered: true },
      }),
      x, y: 14,
    };
    if (x % 3 === 0) grid[16][x] = {
      ...makeTile('shop_small', {
        zone: 'commercial',
        building: { ...makeTile('shop_small').building, level: 2, jobs: 18, constructionProgress: 100, powered: true, watered: true },
      }),
      x, y: 16,
    };
  }
  grid[13][14] = { ...makeTile('park'), x: 14, y: 13 };
  grid[13][10] = { ...makeTile('coal_power_plant'), x: 10, y: 13 };

  const st: any = createInitialGameState(size, '反馈集成城');
  st.gridSize = size;
  st.grid = grid;
  st.tick = 90;
  st.clock = computeClock(2026, 1, 1, 90);

  let incidentTown = structuredClone(st);
  incidentTown.tick = 80;
  incidentTown.clock = computeClock(2026, 1, 1, 80);
  incidentTown.districts = [{ id: 'river', kind: 'district', name: '沿江区', cells: [15 * size + 9, 15 * size + 10] }];
  reportCrimeOutcome({ kind: 'escaped', crimeType: 'armed_robbery', x: 10, y: 15 });
  reportAccidentOutcome({ kind: 'handled', severity: 'serious', x: 9, y: 15 });
  for (let i = 0; i < 8; i++) incidentTown = simulateTick(incidentTown);
  check('集成：非整点的事故和案件结算，在后两个整点分别按现场发布', ['crime_escaped', 'crash_handled'].every((variant, i) =>
    incidentTown.citizenFeed.some((p: CitizenPost) => p.variant === variant && p.emergency &&
      p.locate?.x === 10 - i && p.locate.y === 15 && (p.tick === 84 || p.tick === 88))));
  check('集成：模拟推进后中英文现场动态均采用分区名', incidentTown.citizenFeed.some((p: CitizenPost) =>
    p.variant === 'crash_handled' && p.text.includes('沿江区') && p.textEn?.includes('沿江区')));

  let s: any = st;
  let dayStart = st;
  for (let i = 0; i < 6; i++) dayStart = simulateTick(dayStart);
  check('日结后仍有当前停车压力值', dayStart.grid[14].some((t: typeof BASE.grid[0][0]) => t.sim?.parkingStress !== undefined));
  let empty = dayStart;
  for (let x = 4; x <= 24; x++) empty = bulldozeTile(empty, x, 14);
  for (let i = 0; i < 48; i++) empty = simulateTick(empty);
  check('拆空住宅后不再从过期快照发帖', empty.stats.population === 0 && empty.citizenFeed.length === dayStart.citizenFeed.length &&
    empty.citizenFeed.every((p: CitizenPost) => p.tick <= 96));
  let noScores = structuredClone(st);
  noScores.realism.features.satisfaction = false;
  for (let i = 0; i < 48; i++) noScores = simulateTick(noScores);
  check('关闭满意度仍有其他真实反馈', !noScores.satisfaction.length && noScores.citizenFeed.length > 0);
  for (let i = 0; i < 96 * 3; i++) s = simulateTick(s);

  const feed: CitizenPost[] = s.citizenFeed ?? [];
  check('集成：运行 3 天后 citizenFeed 有内容', feed.length > 0, feed.length);
  check('集成：滚动上限 40 条', feed.length <= CITIZEN_FEED_MAX);
  check('集成：每条都字段完整、文案无 {slot}', feed.every((p) => assertPostShape(p)));
  check('集成：最新在前（按 tick 倒序）', feed.every((p: CitizenPost, i: number) => i === 0 || feed[i - 1].tick >= p.tick));
  check('集成：普通动态每天 ≤ 6 条，突发另计每天 ≤ 2 条', [0, 1, 2, 3].every(day => {
    const daily = feed.filter(p => Math.floor(p.tick / 96) === day);
    return daily.filter(p => !p.emergency).length <= CITIZEN_DAILY_CAP &&
      daily.filter(p => p.emergency).length <= CITIZEN_EMERGENCY_CAP;
  }));
  check('集成：至少有一条能定位到具体地块', feed.some((p) => !!p.locate));
  console.log(`  · 集成城 3 天共 ${feed.length} 条市民发言：` +
    feed.slice(0, 5).map((p) => `[${p.mood}] ${p.author.name}（${p.author.job}）：${p.text}`).join(' | '));
}

// ============================================================================
// P1：就业 / 案件 / 事故 / 天气 / 出行方式 / 月同比 / 生活流 / 正反馈细化
// ============================================================================

function p1View(extra: Partial<CitizenFeedView> = {}): CitizenFeedView {
  return { ...problemCity(), ...extra };
}

const p1Views: CitizenFeedView[] = [];
function track(v: CitizenFeedView): CitizenFeedView {
  p1Views.push(v);
  return v;
}

function makeTrip(id: number, mode: 'car' | 'transit' | 'walk' | 'bike', weight: number): any {
  return { id, originX: 2, originY: 2, destX: 6, destY: 2, destType: 'job', mode, departTick: 10, weight };
}

const YB_POP: any[] = [
  { year: 2026, month: 1, avgCommuteMin: 20, airQuality: 80, incidents: 0, avgResponseMin: 0, inMigration: 10, outMigration: 5, population: 500, satisfaction: 70 },
  { year: 2026, month: 2, avgCommuteMin: 30, airQuality: 80, incidents: 0, avgResponseMin: 0, inMigration: 160, outMigration: 10, population: 650, satisfaction: 72 },
];
const YB_COMMUTE: any[] = [
  { year: 2026, month: 3, avgCommuteMin: 20, airQuality: 80, incidents: 0, avgResponseMin: 0, inMigration: 5, outMigration: 5, population: 500, satisfaction: 70 },
  { year: 2026, month: 4, avgCommuteMin: 33, airQuality: 80, incidents: 0, avgResponseMin: 0, inMigration: 5, outMigration: 5, population: 500, satisfaction: 70 },
];
const YB_LIFE: any[] = [
  { year: 2026, month: 5, avgCommuteMin: 25, airQuality: 80, incidents: 0, avgResponseMin: 0, inMigration: 5, outMigration: 5, population: 500, satisfaction: 70 },
  { year: 2026, month: 6, avgCommuteMin: 25, airQuality: 80, incidents: 0, avgResponseMin: 0, inMigration: 5, outMigration: 5, population: 500, satisfaction: 82 },
];
const YB_OUT: any[] = [
  { year: 2026, month: 7, avgCommuteMin: 25, airQuality: 80, incidents: 0, avgResponseMin: 0, inMigration: 5, outMigration: 2, population: 520, satisfaction: 70 },
  { year: 2026, month: 8, avgCommuteMin: 25, airQuality: 80, incidents: 0, avgResponseMin: 0, inMigration: 2, outMigration: 40, population: 482, satisfaction: 70 },
];

console.log('10) P1 话题：就业 / 治安案件 / 事故 / 天气 / 出行方式');
{
  // 就业失衡
  const jobCity = track(p1View({ stats: { ...BASE.stats, population: 500, jobs: 120 } }));
  const jobCands = collectCitizenCandidates(jobCity).filter((c) => c.variant === 'jobs_shortage');
  check('岗位不足（岗位率 24%）→ jobs_shortage 候选', jobCands.length === 1 && jobCands[0].params.n === 380 && jobCands[0].params.pct === 24 && jobCands[0].verify(jobCity), jobCands[0]?.params);
  check('岗位不足 verify：岗位补足后拒绝', jobCands.length === 1 && !jobCands[0].verify({ ...jobCity, stats: { ...jobCity.stats, jobs: 450 } }));
  const boomCity = track(p1View({ stats: { ...BASE.stats, population: 100, jobs: 300 } }));
  const boomCand = collectCitizenCandidates(boomCity).find((c) => c.variant === 'jobs_booming');
  check('岗位过剩（岗位/人口 = 3.0）→ jobs_booming 候选', !!boomCand && boomCand.hashtag === '#招工难' && boomCand.params.n === 200 && boomCand.verify(boomCity));
  check('人口太少（<60）不谈就业', collectCitizenCandidates(p1View({ stats: { ...BASE.stats, population: 30, jobs: 10 } })).every((c) => c.topic !== 'jobs'));

  // 治安案件
  const crimeCity = track(p1View({ realismMetrics: metrics({ crimePressure: 40, monthCrimes: 5 }) }));
  const crimeCand = collectCitizenCandidates(crimeCity).find((c) => c.variant === 'crime_recent');
  check('本月 5 起案件 → crime_recent 候选（#治安）', !!crimeCand && crimeCand.topic === 'safety' && crimeCand.params.n === 5 && crimeCand.verify(crimeCity));
  check('治安案件 verify：案件清零后拒绝', !!crimeCand && !crimeCand.verify({ ...crimeCity, realismMetrics: metrics({ crimePressure: 0, monthCrimes: 0 }) }));
  check('案件为 0 不触发治安吐槽', collectCitizenCandidates(p1View({ realismMetrics: metrics({ crimePressure: 60, monthCrimes: 0 }) })).every((c) => c.variant !== 'crime_recent'));

  // 交通事故
  const accCity = track(p1View({ realismMetrics: metrics({ monthAccidents: 4, accidentPressure: 10 }) }));
  const accCand = collectCitizenCandidates(accCity).find((c) => c.topic === 'accident');
  check('本月 4 起事故 → accident 候选（定位到最忙路段 3,4，带起数）', !!accCand && accCand.locate.x === 3 && accCand.locate.y === 4 && accCand.params.n === 4 && accCand.verify(accCity));
  check('事故 verify：事故清零后拒绝', !!accCand && !accCand.verify({ ...accCity, realismMetrics: metrics({ monthAccidents: 0, accidentPressure: 0 }) }));

  // 天气（6 种变体：3 种天气 × 是否有通勤数据）
  const weatherViews: CitizenFeedView[] = [];
  for (const w of ['heatwave', 'storm', 'snow'] as const) {
    for (const min of [22, 0]) {
      weatherViews.push(track(p1View({ clock: { ...BASE.clock, weather: w }, realismMetrics: metrics({ avgCommuteMin: min }) })));
    }
  }
  const wVariants = weatherViews.map((v) => collectCitizenCandidates(v).find((c) => c.topic === 'weather')?.variant);
  check('天气变体齐全：heatwave/storm/snow × 有/无通勤数据', JSON.stringify(wVariants) === JSON.stringify([
    'weather_heatwave', 'weather_heatwave_plain', 'weather_storm', 'weather_storm_plain', 'weather_snow', 'weather_snow_plain',
  ]), wVariants);
  const heatCand = collectCitizenCandidates(weatherViews[0]).find((c) => c.topic === 'weather');
  check('热浪候选：params.min = 平均通勤 22、annoyed、#热浪', !!heatCand && heatCand.params.min === 22 && heatCand.mood === 'annoyed' && heatCand.hashtag === '#热浪');
  check('天气 verify：转晴后拒绝', !!heatCand && !heatCand.verify({ ...weatherViews[0], clock: { ...BASE.clock, weather: 'clear' } }));
  check('晴天不生成天气候选', collectCitizenCandidates(p1View({ clock: { ...BASE.clock, weather: 'clear' } })).every((c) => c.topic !== 'weather'));

  // 出行方式
  const carCity = track(p1View({ trips: [makeTrip(1, 'car', 90), makeTrip(2, 'transit', 10)] }));
  const carCand = collectCitizenCandidates(carCity).find((c) => c.variant === 'trips_car');
  check('私家车占 90% → trips_car 候选（#堵车，pct=90）', !!carCand && carCand.topic === 'traffic' && carCand.params.pct === 90 && carCand.verify(carCity));
  check('出行 verify：改为公交为主后 trips_car 被拒绝', !!carCand && !carCand.verify({ ...carCity, trips: [makeTrip(1, 'car', 20), makeTrip(2, 'transit', 80)] }));
  const transitCity = track(p1View({ trips: [makeTrip(1, 'car', 20), makeTrip(2, 'transit', 70), makeTrip(3, 'walk', 10)] }));
  const transitCand = collectCitizenCandidates(transitCity).find((c) => c.variant === 'trips_transit');
  check('公交占 70% → trips_transit 候选（happy、#绿色出行）', !!transitCand && transitCand.mood === 'happy' && transitCand.params.pct === 70 && transitCand.verify(transitCity));
  const activeCity = track(p1View({ trips: [makeTrip(1, 'car', 20), makeTrip(2, 'transit', 20), makeTrip(3, 'walk', 40), makeTrip(4, 'bike', 20)] }));
  const activeCand = collectCitizenCandidates(activeCity).find((c) => c.variant === 'trips_active');
  check('步行+骑行占 60% → trips_active 候选（#慢行城市）', !!activeCand && activeCand.mood === 'happy' && activeCand.params.pct === 60 && activeCand.verify(activeCity));
  check('出行样本太少（<10 人次）不评价', collectCitizenCandidates(p1View({ trips: [makeTrip(1, 'car', 5)] })).every((c) => !c.variant?.startsWith('trips_')));
}

console.log('11) P1 月同比（yearbook 相邻两月）');
{
  const popCity = track(p1View({ yearbook: YB_POP, day: 1 }));
  const popCand = collectCitizenCandidates(popCity).filter((c) => c.variant?.startsWith('monthly_'));
  check('月报只产 1 条，选最显著的变化（人口净增 150 → monthly_pop）', popCand.length === 1 && popCand[0].variant === 'monthly_pop' && popCand[0].params.n === 160 && popCand[0].verify(popCity), popCand.map((c) => c.variant));
  check('月报冷却为 25 个游戏日', popCand[0]?.cooldownTicks === 96 * 25);

  const commuteCity = track(p1View({ yearbook: YB_COMMUTE, day: 2 }));
  const commuteCand = collectCitizenCandidates(commuteCity).find((c) => c.variant === 'monthly_commute');
  check('通勤比前一个月多 13 分钟 → monthly_commute（diff=13）', !!commuteCand && commuteCand.params.diff === 13 && commuteCand.topic === 'commute' && commuteCand.verify(commuteCity));

  const lifeCity = track(p1View({ yearbook: YB_LIFE, day: 1 }));
  const lifeCand = collectCitizenCandidates(lifeCity).find((c) => c.variant === 'monthly_life');
  check('满意度比前一个月高 12 分 → monthly_life（delta=12、happy）', !!lifeCand && lifeCand.params.delta === 12 && lifeCand.mood === 'happy' && lifeCand.verify(lifeCity));

  const outCity = track(p1View({ yearbook: YB_OUT, day: 1 }));
  const outCand = collectCitizenCandidates(outCity).find((c) => c.variant === 'monthly_out');
  check('人口净流出 38 → monthly_out（n=40、#舍不得）', !!outCand && outCand.params.n === 40 && outCand.hashtag === '#舍不得' && outCand.verify(outCity));

  check('非月初（day=15）不生成月报', collectCitizenCandidates(p1View({ yearbook: YB_POP, day: 15 })).every((c) => !c.variant?.startsWith('monthly_')));
  check('只有 1 条年鉴时不生成月报', collectCitizenCandidates(p1View({ yearbook: YB_POP.slice(0, 1), day: 1 })).every((c) => !c.variant?.startsWith('monthly_')));

  // 25 天冷却：月初发了月报后，3 天后同话题同地块不重复
  const tinyGrid: any = makeGrid(SIZE);
  tinyGrid[2][2] = { ...makeTile('house_small', { zone: 'residential', building: { ...makeTile('house_small').building, population: 30 } }), x: 2, y: 2 };
  const monthlyView = (tick: number, day: number, feed: CitizenPost[]): CitizenFeedView => ({
    ...view({ grid: tinyGrid, services: coveredServices(), satisfaction: [saturation('2,2', { score: 60, commuteMin: 10 })], yearbook: YB_POP, day, tick, citizenFeed: feed }),
  });
  let mfeed = advanceCitizenFeed(monthlyView(128, 1, []));
  check('月初生成 1 条月报（#新邻居）', mfeed.length === 1 && mfeed[0].hashtag === '#新邻居' && mfeed[0].topic === 'life', mfeed.map((p) => p.hashtag));
  mfeed = advanceCitizenFeed(monthlyView(320, 3, mfeed));
  check('月报 25 天冷却：3 天后再评估不重复发', mfeed.length === 1, mfeed.length);

  const history = recordFeedEvents({}, mfeed, 128);
  const moved = monthlyView(224, 2, []);
  moved.grid[2][6] = { ...moved.grid[2][2], x: 6, building: { ...moved.grid[2][2].building, population: 50 } };
  moved.satisfaction.push(saturation('6,2', { population: 50, score: 60 }));
  const withoutHistory = advanceCitizenFeed(moved);
  check('次日换发帖住宅，月报保持全城范围且不冒充现场',
    withoutHistory[0]?.author.home?.x === 6 && withoutHistory[0].scope === 'city' && !withoutHistory[0].locate);
  check('同月换了发帖住宅也不重复月报',
    advanceCitizenFeed({ ...moved, citizenFeed: mfeed }).length === 1);
  check('月报正文已裁剪，读回事件记录仍不重复',
    advanceCitizenFeed({ ...moved, citizenFeedHistory: normalizeFeedHistory(history, moved.tick) }).length === 0);
  const other = { ...mfeed[0], id: '96:life:2,2', variant: undefined, text: '住得很舒服 #宜居', hashtag: '#宜居', templateId: 'other' };
  const afterOrdinary = advanceCitizenFeed(monthlyView(320, 3, [other]));
  check('普通宜居帖不占用月报的 25 天冷却', afterOrdinary[0]?.variant === 'monthly_pop');

  const overlap = monthlyView(128, 1, []);
  overlap.satisfaction[0].score = 86;
  overlap.trips = [makeTrip(1, 'walk', 100)];
  // 月报、慢行和宜居来自同一住宅，但拥有不同的事件标识。
  const competing = collectCitizenCandidates(overlap).filter(c => c.topic === 'life');
  const batch = advanceCitizenFeed(overlap);
  check('同一整点 3 条不同来源的同话题候选只发 1 条',
    competing.length === 3 && batch.length === 1 && batch[0].topic === 'life');
  check('同一整点重复调用不再发帖', advanceCitizenFeed({ ...overlap, citizenFeed: batch }) === batch);
}

console.log('12) P1 生活流：商业项目开工 / 新盘开工 / 新厂开工');
{
  function pickBuildTile(kind: string): { x: number; y: number } {
    for (let y = 1; y < SIZE - 1; y++) {
      for (let x = 1; x < SIZE - 1; x++) {
        if (x === 2 && y === 2) continue;
        if (hash01(`buildpost:${kind}:${x},${y}:1`) <= 0.55) return { x, y };
      }
    }
    return { x: 1, y: 1 };
  }
  function buildCityFor(kind: 'new_shop' | 'new_home' | 'new_factory', zone: string, btype: string) {
    const pos = pickBuildTile(kind);
    const g: any = makeGrid(SIZE);
    g[2][2] = { ...makeTile('house_small', { zone: 'residential', building: { ...makeTile('house_small').building, population: 30 } }), x: 2, y: 2 };
    g[pos.y][pos.x] = { ...makeTile(btype, { zone, building: { ...makeTile(btype).building, constructionProgress: 0 } }), x: pos.x, y: pos.y };
    const city = track(view({
      grid: g,
      satisfaction: [saturation('2,2', { score: 60, commuteMin: 10 })],
      devQueue: [{ tileX: pos.x, tileY: pos.y, zone, building: btype, score: 80, status: 'built' }] as any,
      tick: 96,
    }));
    return { city, pos };
  }

  const shop = buildCityFor('new_shop', 'commercial', 'shop_small');
  const shopCand = collectCitizenCandidates(shop.city).find((c) => c.variant === 'new_shop');
  check('当天获批的商业项目 → new_shop 候选（happy、#商业项目开工、定位到工地）', !!shopCand && shopCand.topic === 'life' && shopCand.mood === 'happy' && shopCand.hashtag === '#商业项目开工' && shopCand.locate.x === shop.pos.x && shopCand.verify(shop.city));
  const opening = { ...shop.city, services: coveredServices(), tick: 128 };
  const original = advanceCitizenFeed(opening);
  const history = recordFeedEvents({}, original, opening.tick);
  // 另选两个哈希抽签命中的日期，确保不发帖只能由冷却导致。
  const selectedDay = (start: number) => Array.from({ length: 16 }, (_, i) => start + i)
    .find(day => advanceCitizenFeed({ ...opening, tick: day * 96 + 32 })[0]?.variant === 'new_shop')!;
  const early = selectedDay(10) * 96 + 32;
  const late = selectedDay(31) * 96 + 32;
  const replay = (tick: number) => advanceCitizenFeed({
    ...opening, tick, citizenFeed: [], citizenFeedHistory: normalizeFeedHistory(history, tick),
  });
  check('开工正文滚出列表后，同地块同类项目 30 天内仍冷却',
    original[0]?.variant === 'new_shop' && Number.isFinite(early) && replay(early).length === 0);
  check('30 天后开工冷却结束，允许同地块新项目发帖',
    Number.isFinite(late) && replay(late)[0]?.variant === 'new_shop');

  const competing = structuredClone(opening);
  competing.yearbook = YB_POP;
  competing.grid[18][18] = {
    ...competing.grid[2][2], x: 18, y: 18, building: { ...competing.grid[2][2].building, population: 10 },
  };
  competing.satisfaction.push(saturation('18,18', { score: 90, population: 10 }));
  const places = collectCitizenCandidates(competing)
    .filter(c => c.topic === 'life').map(c => stableTileKey(c.locate.x, c.locate.y));
  let published: CitizenPost[] = [];
  for (let tick = 128; tick < 192; tick += 4) {
    published = advanceCitizenFeed({ ...competing, tick, citizenFeed: published });
  }
  check('三个生活话题来源在不同时段竞争，仍执行每日两条上限',
    new Set(places).size === 3 && published.filter(p => p.topic === 'life').length === 2);

  const mutated = shop.city.grid.map((row) => row.map((t) => ({ ...t })));
  mutated[shop.pos.y][shop.pos.x].zone = 'none';
  check('新店 verify：地块被改回空地后拒绝', !!shopCand && !shopCand.verify({ ...shop.city, grid: mutated }));

  const home = buildCityFor('new_home', 'residential', 'house_small');
  const homeCand = collectCitizenCandidates(home.city).find((c) => c.variant === 'new_home');
  check('当天获批的新住宅 → new_home 候选（housing、#新盘开工）', !!homeCand && homeCand.topic === 'housing' && homeCand.hashtag === '#新盘开工' && homeCand.verify(home.city));

  const factory = buildCityFor('new_factory', 'industrial', 'factory_small');
  const factoryCand = collectCitizenCandidates(factory.city).find((c) => c.variant === 'new_factory');
  check('当天获批的新工厂 → new_factory 候选（neutral、#新厂开工）', !!factoryCand && factoryCand.mood === 'neutral' && factoryCand.hashtag === '#新厂开工' && factoryCand.verify(factory.city));

  check('没有 built 项目时不产生活流候选', collectCitizenCandidates(view({ devQueue: [{ tileX: 5, tileY: 5, zone: 'commercial', building: 'shop_small', score: 10, status: 'queued' }] as any })).every((c) => !c.key.startsWith('build:')));
}

console.log('13) P1 正反馈细化：医疗 / 教育 / 治安 / 环境好评');
{
  const mk = (field: 'health' | 'education' | 'safety' | 'environment', value: number) =>
    track(p1View({ stats: { ...BASE.stats, [field]: value } }));
  const cases: Array<['health' | 'education' | 'safety' | 'environment', number, string, string]> = [
    ['health', 90, 'praise_health', '#医疗'],
    ['education', 90, 'praise_education', '#教育'],
    ['safety', 90, 'praise_safety', '#平安城市'],
    ['environment', 90, 'praise_environment', '#好环境'],
  ];
  for (const [field, value, variant, hashtag] of cases) {
    const city = mk(field, value);
    const cands = collectCitizenCandidates(city).filter((c) => c.variant?.startsWith('praise_'));
    check(`${field} ≥ 阈值 → ${variant}（proud、${hashtag}）`, cands.length === 1 && cands[0].variant === variant && cands[0].mood === 'proud' && cands[0].hashtag === hashtag && cands[0].verify(city));
    check(`${variant} verify：分项跌回 40 后拒绝`, cands.length === 1 && !cands[0].verify({ ...city, stats: { ...BASE.stats, [field]: 40 } }));
  }
  check('分项都不达标时无好评候选', collectCitizenCandidates(p1View({ stats: { ...BASE.stats, health: 60, education: 60, safety: 60, environment: 60 } })).every((c) => !c.variant?.startsWith('praise_')));
}

console.log('14) P1 模板槽位全填充 + 全变体覆盖 + verify 全通过');
{
  let bad = 0;
  let verifyBad = 0;
  let total = 0;
  const seenVariants = new Set<string>();
  const seenTopics = new Set<string>();
  for (const v of p1Views) {
    for (const c of collectCitizenCandidates(v)) {
      total++;
      seenTopics.add(c.topic);
      if (c.variant) seenVariants.add(c.variant);
      if (!c.verify(v)) verifyBad++;
      for (let tick = 96; tick < 96 * 30; tick += 96) {
        const p = composePost(v, tick, c);
        if (!p.textEn || /[{}]/.test(p.text + p.textEn)) bad++;
      }
    }
  }
  const expectedVariants = [
    'weather_heatwave', 'weather_heatwave_plain', 'weather_storm', 'weather_storm_plain', 'weather_snow', 'weather_snow_plain',
    'jobs_shortage', 'jobs_booming', 'crime_recent', 'trips_car', 'trips_transit', 'trips_active',
    'monthly_commute', 'monthly_life', 'monthly_pop', 'monthly_out',
    'new_shop', 'new_home', 'new_factory',
    'praise_health', 'praise_education', 'praise_safety', 'praise_environment',
  ];
  const missing = expectedVariants.filter((k) => !seenVariants.has(k));
  check('P1 23 个文案变体全部被触发覆盖', missing.length === 0 && total > 0, missing);
  check('P1 所有候选在来源状态上 verify() 均通过', verifyBad === 0, verifyBad);
  check('P1 所有候选 × 30 天模板都没有残留 {slot}', bad === 0, bad);
  check('P1 覆盖事故 / 就业 / 住房 / 天气 / 交通安全话题', ['accident', 'jobs', 'housing', 'weather', 'safety'].every((t) => seenTopics.has(t)), [...seenTopics]);
}

console.log('15) 跨日模板去重、地图调整与本地偏好');
{
  const city = problemCity();
  const home = city.grid[2][6];
  const single = view({
    tick: 224, grid: city.grid, amenities: [], services: coveredServices(),
    satisfaction: [saturation('6,2', { commuteMin: 35, score: 55 })],
    devQueue: [{ tileX: 2, tileY: 2, zone: 'residential', building: 'house_small', score: 20, status: 'queued' }],
  });
  const commute = collectCitizenCandidates(single).find(c => c.topic === 'commute')!;
  const next = composePost(single, single.tick, commute);
  const old = composePost(single, single.tick, { ...commute, params: { ...commute.params, min: 45 } });
  // 不同地点、不同时间和槽位数值，只有填槽前的模板相同。
  const earlier = { ...old, tick: 132, id: '132:commute:2,2', locate: { x: 2, y: 2 } };
  const restored = normalizeCitizenFeed([earlier], single.tick, SIZE);
  check('不同数字保留相同模板标识，存档读回仍可跨日去重',
    !!next.templateId && next.templateId === restored[0].templateId && next.text !== old.text &&
    advanceCitizenFeed({ ...single, citizenFeed: restored }).length === 1);
  check('满 24 小时可复用模板，坐标不同不受两日冷却影响',
    advanceCitizenFeed({ ...single, citizenFeed: [{ ...earlier, tick: 128 }] }).length === 2);

  const roads = { '3,4': seg(50, 100, 18, 20), '3,4,1': seg(150, 100, 5, 20) };
  const enlarged = resizeCitizenData({ ...single, roadStates: roads, citizenFeed: [next] }, SIZE + 10);
  check('扩图保留地面与高架两层路况，避免旧帖误报拥堵已缓解',
    enlarged.roadStates['8,9']?.flow === 50 && enlarged.roadStates['8,9,1']?.flow === 150 && !enlarged.roadStates['3,4']);
  const enlargedGrid = makeGrid(SIZE + 10);
  enlargedGrid[7][11] = { ...home, x: 11, y: 7 };
  const larger = { ...single, ...enlarged, gridSize: SIZE + 10, grid: enlargedGrid };
  const shifted = enlarged.citizenFeed[0];
  const newHome = shifted.author.home!;
  const afterMove = collectCitizenCandidates(larger).find(c => c.topic === 'commute')!;
  const regenerated = composePost(larger, larger.tick, afterMove);
  check('扩图同步移动历史定位、作者住址、满意度与开发申请',
    shifted.locate?.x === 11 && shifted.locate.y === 7 && newHome.x === 11 && newHome.y === 7 &&
    enlarged.satisfaction[0].tileKey === '11,7' && enlarged.devQueue[0].tileX === 7 && enlarged.devQueue[0].tileY === 7);
  check('扩图后关注键、姓名、职业和模板种子保持稳定',
    stableTileKey(newHome.x, newHome.y, enlarged.citizenGridOffset) === '6,2' &&
    regenerated.author.name === next.author.name && regenerated.author.job === next.author.job &&
    regenerated.templateId === next.templateId && regenerated.id === next.id);
  const original = resizeCitizenData(larger, SIZE);
  check('缩回原尺寸能恢复原定位且不修改原帖', original.citizenGridOffset === 0 &&
    original.citizenFeed[0].locate?.x === 6 && original.citizenFeed[0].locate?.y === 2 && next.locate?.x === 6);
  const cropped = resizeCitizenData(larger, SIZE - 6);
  check('缩图越界后保留历史正文，移除定位、关注入口和失效来源',
    cropped.citizenFeed[0].text === next.text && !cropped.citizenFeed[0].locate &&
    cropped.citizenFeed[0].author.home === null && !cropped.satisfaction.length && !cropped.devQueue.length);

  const key = stableTileKey(newHome.x, newHome.y, enlarged.citizenGridOffset);
  check('关注按城市隔离，另一城同坐标不自动关注',
    toggleCitizenFollow('town-a', key) && getCitizenFollows('town-a').includes('6,2') && !getCitizenFollows('town-b').length);
  toggleCitizenFollow('town-b', key);
  toggleCitizenFollow('town-a', key);
  check('取消关注不影响另一座城市，拒绝无效坐标',
    !getCitizenFollows('town-a').length && getCitizenFollows('town-b').includes(key) && !toggleCitizenFollow('town-b', 'bad'));
  const freeKey = stableTileKey(1.91, 2.125);
  check('自由住宅可关注，扩城后仍能取消关注且不接受重复格式的住址',
    toggleCitizenFollow('town-a', freeKey) && getCitizenFollows('town-a').includes(freeKey) &&
    !toggleCitizenFollow('town-a', '1.910,2.125') && !toggleCitizenFollow('town-a', stableTileKey(17.91, 18.125, 16)) &&
    !getCitizenFollows('town-a').length);
  for (let i = 1; i < 60; i++) toggleCitizenFollow('town-b', `${i},0`);
  check('关注上限 60 位，超限不挤掉旧关注',
    !toggleCitizenFollow('town-b', '60,0') && getCitizenFollows('town-b').length === 60 && getCitizenFollows('town-b').includes(key));
  const alerts: CitizenPost[] = [
    { ...next, tick: 96, priority: 3 }, { ...next, tick: 100, priority: 2 },
    { ...next, tick: 104, priority: 1 }, { ...next, tick: 108, priority: 3 },
  ];
  check('红点仅统计上次阅读之后的高优先级帖子',
    countCitizenAlerts(alerts, 95) === 2 && countCitizenAlerts(alerts, 96) === 1 && countCitizenAlerts(alerts, 108) === 0);
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
if (fail > 0) process.exit(1);
