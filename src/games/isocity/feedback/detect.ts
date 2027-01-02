/**
 * 市民吐槽 · 检测层（住宅、全城和生活事件）
 *
 * 只读 CitizenFeedView（simulateTick 传入的当前值切片），把写实层的数字翻译成「候选事件」。
 * 每个候选自带 verify() 事实校验：生成文案前会再读一次来源数据，对不上就丢弃（防「胡说」）。
 */

import type { ResidentSatisfaction } from '@/games/isocity/types/realism';
import type { Tile } from '@/games/isocity/types/game';
import { activeBuildingTiles, siteTile } from '@/games/isocity/freeBuildings';
import { isDeckLevel } from '@/games/isocity/roadHeight';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '@/games/isocity/config/realism';
import { BUILDING_STATS } from '@/games/isocity/types/buildings';
import type { CitizenCandidate, CitizenFeedView, CitizenMood, CitizenTopic } from '@/games/isocity/feedback/types';
import {
  detectIncidents, detectNeighborhoodTrip, detectNeighborhoodVenues, streetName,
} from '@/games/isocity/feedback/events';
import { hash01, stableTileKey } from '@/games/isocity/feedback/names';

/** 公园 / 休闲类建筑（用于正面话题「家门口的公园」） */
export const PARK_TYPES: ReadonlySet<string> = new Set([
  'park', 'park_large', 'tennis', 'basketball_courts',
  'playground_small', 'playground_large', 'swimming_pool', 'skate_park',
  'community_garden', 'pond_park', 'soccer_field_small', 'baseball_field_small',
  'football_field', 'baseball_stadium', 'bleachers_field', 'mini_golf_course',
  'amphitheater', 'campground', 'greenhouse_garden', 'marina_docks_small',
  'pier_large', 'mountain_lodge', 'mountain_trailhead',
]);

interface ResTile {
  x: number;
  y: number;
  tile: Tile;
  population: number;
  sat?: ResidentSatisfaction;
}

function parseTileKey(key: string): { x: number; y: number } | null {
  if (typeof key !== 'string') return null;
  const comma = key.indexOf(',');
  if (comma < 1 || comma >= key.length - 1) return null;
  const level = key.indexOf(',', comma + 1);
  const x = Number(key.slice(0, comma));
  const y = Number(key.slice(comma + 1, level === -1 ? undefined : level));
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0) return null;
  return { x, y };
}

function pickByHash<T>(list: T[], seed: string): T {
  const idx = Math.floor(hash01(seed) * list.length) % list.length;
  return list[idx];
}

function satAt(view: CitizenFeedView, x: number, y: number): ResidentSatisfaction | undefined {
  const key = `${x},${y}`;
  return (view.satisfaction ?? []).find((s) => s?.tileKey === key);
}

// ============================================================================
// P1 辅助函数
// ============================================================================

interface DetectCtx {
  view: CitizenFeedView;
  resTiles: ResTile[];
  out: CitizenCandidate[];
  busiestRoad?: Position;
}

/** 人口最多的居住地块（最常被当作「发帖人」） */
function largestRes(resTiles: ResTile[]): ResTile {
  let best = resTiles[0];
  for (const r of resTiles) {
    if (r.population > best.population) best = r;
  }
  return best;
}

/** 离 (x,y) 最近的居住地块（曼哈顿距离）；超过 maxDist 视为没有 */
function nearestRes(resTiles: ResTile[], x: number, y: number, maxDist = Infinity): ResTile | null {
  let best: ResTile | null = null;
  let bestDist = Infinity;
  for (const r of resTiles) {
    const d = Math.abs(r.x - x) + Math.abs(r.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best && bestDist <= maxDist ? best : null;
}

/** 非货运出行按人次的模式分担（0..1）；总权重过小时返回 null */
function tripShares(view: CitizenFeedView): { total: number; car: number; transit: number; active: number } | null {
  const trips = view.trips ?? [];
  if (!trips.length) return null;
  let total = 0;
  let car = 0;
  let transit = 0;
  let active = 0;
  for (const t of trips) {
    if (!t || t.freight || t.destType === 'freight') continue;
    const w = t.weight ?? 1;
    if (!Number.isFinite(w) || w <= 0) continue;
    total += w;
    if (t.mode === 'car') car += w;
    else if (t.mode === 'transit') transit += w;
    else if (t.mode === 'walk' || t.mode === 'bike') active += w;
  }
  if (!(total > 0)) return null;
  return { total, car: car / total, transit: transit / total, active: active / total };
}

/** P1-1 就业失衡：岗位与总人口之比，只反映岗位密度，不推算失业人数 */
function detectJobs(ctx: DetectCtx): void {
  const { view, resTiles, out } = ctx;
  const stats = view.stats;
  if (!stats) return;
  const pop = stats.population ?? 0;
  const jobs = stats.jobs ?? 0;
  if (pop < 60) return;
  const ratio = jobs / pop;
  const host = largestRes(resTiles);
  const locate = { x: host.x, y: host.y };
  const home = { x: host.x, y: host.y };
  if (ratio < 0.5) {
    out.push({
      key: `jobs:short:${stableTileKey(host.x, host.y, view.citizenGridOffset)}`,
      topic: 'jobs',
      mood: 'worried',
      priority: 2,
      weight: 56 + Math.min(20, (0.5 - ratio) * 40),
      locate,
      home,
      hashtag: '#找工作',
      variant: 'jobs_shortage',
      params: { n: Math.max(1, Math.round(pop - jobs)), pct: Math.round(ratio * 100) },
      verify: (v) => v.stats?.population === pop && v.stats.jobs === jobs,
    });
  } else if (ratio > 1.8 && jobs >= 20) {
    out.push({
      key: `jobs:boom:${stableTileKey(host.x, host.y, view.citizenGridOffset)}`,
      topic: 'jobs',
      mood: 'worried',
      priority: 1,
      weight: 46,
      locate,
      home,
      hashtag: '#招工难',
      variant: 'jobs_booming',
      params: { n: Math.max(1, Math.round(jobs - pop)) },
      verify: (v) => v.stats?.population === pop && v.stats.jobs === jobs,
    });
  }
}

/** P1-2 治安案件：本月有案件且压力偏高或数量偏多 */
function detectCrime(ctx: DetectCtx): void {
  const { view, resTiles, out } = ctx;
  const m = view.realismMetrics;
  if (!m) return;
  const pressure = m.crimePressure ?? 0;
  const crimes = m.monthCrimes ?? 0;
  if (!(crimes >= 1 && (pressure >= 25 || crimes >= 3))) return;
  const host = pickByHash(resTiles, `crime:${Math.floor(view.tick / TICKS_PER_DAY)}`);
  out.push({
    key: `crime:${stableTileKey(host.x, host.y, view.citizenGridOffset)}`,
    topic: 'safety',
    mood: pressure >= 50 ? 'angry' : 'worried',
    priority: pressure >= 50 ? 3 : 2,
    weight: 60 + Math.min(22, pressure * 0.3 + crimes),
    locate: { x: host.x, y: host.y },
    home: { x: host.x, y: host.y },
    hashtag: '#治安',
    variant: 'crime_recent',
    params: { n: Math.max(1, Math.round(crimes)) },
    verify: (v) => {
      const mm = v.realismMetrics;
      if (!mm) return false;
      const c = mm.monthCrimes ?? 0;
      return c === crimes && (mm.crimePressure ?? 0) === pressure;
    },
  });
}

/** P1-3 交通事故：本月事故数偏高（或有事故且压力高） */
function detectAccident(ctx: DetectCtx): void {
  const { view, resTiles, out } = ctx;
  const m = view.realismMetrics;
  if (!m) return;
  const acc = m.monthAccidents ?? 0;
  const pressure = m.accidentPressure ?? 0;
  if (!(acc >= 3 || (acc >= 1 && pressure >= 20))) return;
  const host = pickByHash(resTiles, `accident:${Math.floor(view.tick / TICKS_PER_DAY)}`);
  const road = ctx.busiestRoad;
  const locate = road ?? { x: host.x, y: host.y };
  out.push({
    key: `accident:${stableTileKey(locate.x, locate.y, view.citizenGridOffset)}`,
    topic: 'accident', scope: road ? 'reference' : 'city',
    mood: 'worried',
    priority: acc >= 5 ? 3 : 2,
    weight: 62 + Math.min(20, acc * 2 + pressure * 0.2),
    locate,
    home: { x: host.x, y: host.y },
    hashtag: '#交通事故',
    params: { n: Math.max(1, Math.round(acc)) },
    verify: (v) => {
      const mm = v.realismMetrics;
      if (!mm) return false;
      const a = mm.monthAccidents ?? 0;
      return a === acc && (mm.accidentPressure ?? 0) === pressure;
    },
  });
}

/** P1-4 天气：热浪 / 暴雨 / 下雪，带上全城平均通勤时长 */
function detectWeather(ctx: DetectCtx): void {
  const { view, resTiles, out } = ctx;
  if (view.realism?.features?.weather === false) return;
  const weather = view.clock?.weather;
  if (weather !== 'heatwave' && weather !== 'storm' && weather !== 'snow') return;
  const host = pickByHash(resTiles, `weather:${weather}`);
  const average = view.realismMetrics?.avgCommuteMin ?? 0;
  const commuteMin = Math.round(average);
  const withCommute = average >= 5;
  const variant = `weather_${weather}${withCommute ? '' : '_plain'}`;
  const meta =
    weather === 'heatwave' ? { hashtag: '#热浪', mood: 'annoyed' as const, weight: 54, priority: 2 as const } :
    weather === 'storm' ? { hashtag: '#暴雨', mood: 'annoyed' as const, weight: 55, priority: 2 as const } :
    { hashtag: '#下雪', mood: 'worried' as const, weight: 52, priority: 1 as const };
  out.push({
    key: `weather:${weather}:${stableTileKey(host.x, host.y, view.citizenGridOffset)}`,
    topic: 'weather',
    mood: meta.mood,
    priority: meta.priority,
    weight: meta.weight,
    locate: { x: host.x, y: host.y },
    home: { x: host.x, y: host.y },
    hashtag: meta.hashtag,
    variant,
    params: { min: commuteMin },
    verify: (v) => v.realism?.features?.weather !== false && v.clock?.weather === weather &&
      (v.realismMetrics?.avgCommuteMin ?? 0) === average,
  });
}

/** P1-5 出行方式：私家车占比过高（吐槽堵车）或公交 / 慢行占比高（点赞绿色出行） */
function detectTripModes(ctx: DetectCtx): void {
  const { view, resTiles, out } = ctx;
  if (view.realism?.features?.traffic === false) return;
  const shares = tripShares(view);
  if (!shares || shares.total < 10) return;
  // 全城统计优先由有对应出行记录的住户分享，返程或仅有商业出发时才用常住人口最多的住宅。
  const origin = view.trips.find(t => t && !t.freight && t.destType !== 'freight' && (t.weight ?? 1) > 0 &&
    (shares.car >= 0.65 ? t.mode === 'car' : shares.transit >= 0.5 ? t.mode === 'transit' :
      t.mode === 'walk' || t.mode === 'bike') && residentCount(view, { x: t.originX, y: t.originY }) > 0);
  const host = origin ? { x: origin.originX, y: origin.originY } : largestRes(resTiles);
  const home = { x: host.x, y: host.y };
  const road = ctx.busiestRoad;
  const car = shares.car;
  const transit = shares.transit;
  const active = shares.active;

  if (car >= 0.65) {
    out.push({
      key: `trips:car:${stableTileKey(host.x, host.y, view.citizenGridOffset)}`,
      topic: 'traffic',
      mood: 'annoyed',
      priority: 2,
      weight: 58 + Math.min(16, (car - 0.65) * 40),
      locate: road ?? home,
      home,
      hashtag: '#堵车',
      variant: 'trips_car', scope: road ? 'reference' : 'city',
      params: { pct: Math.round(car * 100) },
      verify: (v) => {
        const r = tripShares(v);
        return !!r && r.total === shares.total && r.car === car;
      },
    });
  } else if (transit >= 0.5) {
    out.push({
      key: `trips:transit:${stableTileKey(host.x, host.y, view.citizenGridOffset)}`,
      topic: 'commute',
      mood: 'happy',
      priority: 1,
      weight: 44,
      locate: home,
      home,
      hashtag: '#绿色出行',
      variant: 'trips_transit',
      params: { pct: Math.round(transit * 100) },
      verify: (v) => {
        const r = tripShares(v);
        return !!r && r.total === shares.total && r.car < 0.65 && r.transit === transit;
      },
    });
  } else if (active >= 0.4) {
    out.push({
      key: `trips:active:${stableTileKey(host.x, host.y, view.citizenGridOffset)}`,
      topic: 'life',
      mood: 'happy',
      priority: 1,
      weight: 43,
      locate: home,
      home,
      hashtag: '#慢行城市',
      variant: 'trips_active',
      params: { pct: Math.round(active * 100) },
      verify: (v) => {
        const r = tripShares(v);
        return !!r && r.total === shares.total && r.car < 0.65 && r.transit < 0.5 && r.active === active;
      },
    });
  }
}

/** P1-6 月同比：yearbook 相邻两月对比（只在每月头 3 天发布，25 天冷却） */
function detectMonthly(ctx: DetectCtx): void {
  const { view, resTiles, out } = ctx;
  const yb = view.yearbook ?? [];
  if (view.day < 1 || view.day > 3 || yb.length < 2) return;
  const last = yb[yb.length - 1];
  const prev = yb[yb.length - 2];
  if (!last || !prev || (last.year - prev.year) * 12 + last.month - prev.month !== 1) return;
  const host = largestRes(resTiles);
  const monthTag = `${last.year}-${last.month}`;

  const { inMigration, outMigration } = last;
  const popNet = (inMigration ?? 0) - (outMigration ?? 0);
  const satDelta = (last.satisfaction ?? 0) - (prev.satisfaction ?? 0);
  const commuteDelta = (last.avgCommuteMin ?? 0) - (prev.avgCommuteMin ?? 0);

  interface MonthlyOpt {
    kind: 'monthly_life' | 'monthly_commute' | 'monthly_pop' | 'monthly_out';
    score: number;
    topic: CitizenTopic;
    mood: CitizenMood;
    hashtag: string;
    params: Record<string, number>;
  }
  const opts: MonthlyOpt[] = [];
  if (last.satisfaction !== undefined && prev.satisfaction !== undefined && satDelta >= 5) {
    opts.push({ kind: 'monthly_life', score: satDelta / 5, topic: 'life', mood: 'happy', hashtag: '#月底盘点', params: { delta: Math.round(satDelta) } });
  }
  if (Number.isFinite(prev.avgCommuteMin) && commuteDelta >= 5) {
    opts.push({ kind: 'monthly_commute', score: commuteDelta / 5, topic: 'commute', mood: 'annoyed', hashtag: '#通勤', params: { diff: Math.round(commuteDelta) } });
  }
  if (popNet >= 20) {
    opts.push({ kind: 'monthly_pop', score: popNet / 50, topic: 'life', mood: 'happy', hashtag: '#新邻居', params: { n: Math.round(last.inMigration ?? 0) } });
  } else if (popNet <= -20) {
    opts.push({ kind: 'monthly_out', score: -popNet / 50, topic: 'life', mood: 'worried', hashtag: '#舍不得', params: { n: Math.round(last.outMigration ?? 0) } });
  }
  if (opts.length === 0) return;
  opts.sort((a, b) => (b.score - a.score) || a.kind.localeCompare(b.kind));
  const pick = opts[0];

  out.push({
    key: `monthly:${monthTag}:${pick.kind}`,
    topic: pick.topic,
    mood: pick.mood,
    priority: 2,
    weight: 52,
    locate: { x: host.x, y: host.y },
    home: { x: host.x, y: host.y },
    hashtag: pick.hashtag,
    variant: pick.kind,
    params: pick.params,
    cooldownTicks: TICKS_PER_DAY * 25,
    verify: (v) => {
      const arr = v.yearbook ?? [];
      if (v.day < 1 || v.day > 3 || arr.length < 2) return false;
      const l = arr[arr.length - 1];
      const p = arr[arr.length - 2];
      if (!l || !p || `${l.year}-${l.month}` !== monthTag) return false;
      if ((l.year - p.year) * 12 + l.month - p.month !== 1) return false;
      switch (pick.kind) {
        case 'monthly_life':
          return l.satisfaction !== undefined && p.satisfaction !== undefined && l.satisfaction - p.satisfaction === satDelta;
        case 'monthly_commute':
          return l.avgCommuteMin - p.avgCommuteMin === commuteDelta;
        case 'monthly_pop':
        case 'monthly_out':
          return l.inMigration === inMigration && l.outMigration === outMigration;
      }
    },
  });
}

type BuildLifeKind = 'new_shop' | 'new_home' | 'new_factory';

function classifyBuildLife(type: string | undefined): BuildLifeKind | null {
  if (typeof type !== 'string') return null;
  if (type === 'mall' || type.startsWith('shop_') || type.startsWith('office_')) return 'new_shop';
  if (type === 'mansion' || type.startsWith('house_') || type.startsWith('apartment_')) return 'new_home';
  if (type === 'warehouse' || type.startsWith('factory_')) return 'new_factory';
  return null;
}

/** P1-7 生活流：当天开发队列里刚获批动工的住宅 / 商业 / 工业项目（每类最多 1 条，按哈希抽签限流） */
function detectNewBuildings(ctx: DetectCtx): void {
  const { view, resTiles, out } = ctx;
  if (view.realism?.features?.development === false) return;
  const built = (view.devQueue ?? []).filter((a) => a && a.status === 'built');
  if (built.length === 0) return;
  const seen = new Set<BuildLifeKind>();
  const dayBucket = Math.floor(view.tick / TICKS_PER_DAY);
  let added = 0;
  for (const app of built) {
    if (added >= 2) break;
    const kind = classifyBuildLife(app.building);
    if (!kind || seen.has(kind)) continue;
    const { tileX, tileY, building } = app;
    // 确定性抽签：约 55% 的新项目会「被市民看见」，避免快速扩张期每天刷屏
    if (hash01(`buildpost:${kind}:${stableTileKey(app.tileX, app.tileY, view.citizenGridOffset)}:${dayBucket}`) > 0.55) continue;
    const host = nearestRes(resTiles, app.tileX, app.tileY);
    if (!host) continue;
    const zone = kind === 'new_home' ? 'residential' : kind === 'new_shop' ? 'commercial' : 'industrial';
    if (view.grid[tileY]?.[tileX]?.building?.type !== building || view.grid[tileY][tileX].zone !== zone) continue;
    seen.add(kind);
    added++;
    out.push({
      key: `build:${kind}:${stableTileKey(app.tileX, app.tileY, view.citizenGridOffset)}`,
      topic: kind === 'new_home' ? 'housing' : kind === 'new_factory' ? 'jobs' : 'life',
      mood: kind === 'new_factory' ? 'neutral' : 'happy',
      priority: 1,
      weight: kind === 'new_shop' ? 44 : kind === 'new_home' ? 43 : 38,
      locate: { x: app.tileX, y: app.tileY },
      home: { x: host.x, y: host.y },
      hashtag: kind === 'new_shop' ? '#商业项目开工' : kind === 'new_home' ? '#新盘开工' : '#新厂开工',
      variant: kind,
      params: {},
      cooldownTicks: TICKS_PER_MONTH,
      verify: (v) => {
        const t = v.grid[tileY]?.[tileX];
        return !!t && t.zone === zone && !t.building?.abandoned && t.building?.type === building &&
          v.devQueue.some((a) => a?.status === 'built' && a.tileX === tileX && a.tileY === tileY && a.building === building);
      },
    });
  }
}

/** P1-8 正反馈细化：医疗 / 教育 / 治安 / 环境分项 ≥ 80 时夸一句（每天最多 1 条） */
function detectServicePraise(ctx: DetectCtx): void {
  const { view, resTiles, out } = ctx;
  const st = view.stats;
  if (!st) return;
  const options: Array<{ variant: string; field: 'health' | 'education' | 'safety' | 'environment'; hashtag: string; topic: CitizenTopic; threshold: number }> = [
    { variant: 'praise_health', field: 'health', hashtag: '#医疗', topic: 'health', threshold: 80 },
    { variant: 'praise_education', field: 'education', hashtag: '#教育', topic: 'education', threshold: 80 },
    { variant: 'praise_safety', field: 'safety', hashtag: '#平安城市', topic: 'safety', threshold: 80 },
    { variant: 'praise_environment', field: 'environment', hashtag: '#好环境', topic: 'pollution', threshold: 85 },
  ];
  const qualified = options.filter((o) => (st[o.field] ?? 0) >= o.threshold);
  if (qualified.length === 0) return;
  const pick = pickByHash(qualified, `praise:${Math.floor(view.tick / TICKS_PER_DAY)}`);
  const value = st[pick.field];
  // 全城好评尽量由本地服务较好的居民发布，正文只描述全城指标。
  const localScore = (r: ResTile) => {
    if (pick.field === 'environment') return 100 - r.tile.pollution;
    return coverage(view, pick.field === 'safety' ? 'police' : pick.field, r) ?? 0;
  };
  const best = resTiles.reduce((a, b) => localScore(b) > localScore(a) ? b : a);
  out.push({
    key: `praise:${pick.field}:${stableTileKey(best.x, best.y, view.citizenGridOffset)}`,
    topic: pick.topic,
    mood: 'proud',
    priority: 1,
    weight: 42,
    locate: { x: best.x, y: best.y },
    home: { x: best.x, y: best.y },
    hashtag: pick.hashtag,
    variant: pick.variant,
    params: { score: Math.round(value) },
    verify: (v) => v.stats?.[pick.field] === value,
  });
}

type Position = { x: number; y: number };

function inhabited({ building: b }: Tile) {
  if (!b || b.onFire || b.abandoned || (b.constructionProgress ?? 100) < 100 || !(b.population > 0)) return false;
  // 地标住宅和林间小屋也有常住人口，不能只依靠住宅分区判断。
  return BUILDING_STATS[b.type]?.maxPop > 0;
}

export function residentCount(view: CitizenFeedView, { x, y }: Position): number {
  const tile = siteTile(view.grid, x, y);
  return tile && inhabited(tile) ? tile.building.population : 0;
}

/** 发帖和评论共用整点索引。归档回访或独立调用没有索引时遍历两层建筑。 */
export function* occupiedHomes(view: CitizenFeedView, keys: Iterable<string> | undefined = view.residentKeys) {
  if (!keys) {
    for (const tile of activeBuildingTiles(view.grid)) if (inhabited(tile)) yield tile;
    return;
  }
  for (const key of keys) {
    const pos = parseTileKey(key);
    if (!pos) continue;
    const tile = siteTile(view.grid, pos.x, pos.y);
    if (tile && inhabited(tile)) yield tile;
  }
}

/** 满意度只在午夜更新。每个整点都要核对当前住宅，防止拆房后旧快照继续发言。 */
function currentResidents(view: CitizenFeedView): ResTile[] {
  const scores = new Map<string, ResidentSatisfaction>();
  if (view.realism?.features?.satisfaction !== false) {
    for (const sat of view.satisfaction ?? []) {
      if (sat?.population > 0) scores.set(sat.tileKey, sat);
    }
  }
  const residents: ResTile[] = [];
  const keys = view.residentKeys ?? (scores.size ? scores.keys() : undefined);
  for (const tile of occupiedHomes(view, keys)) {
    const { x, y } = tile;
    residents.push({ x, y, tile, population: tile.building.population, sat: scores.get(`${x},${y}`) });
  }
  return residents;
}

function detectUtilities({ view, resTiles, out }: DetectCtx, topic: 'power' | 'water'): void {
  const power = topic === 'power';
  const field = power ? 'powered' : 'watered';
  const metric = power ? 'powerRatio' : 'waterRatio';
  const shortage = ({ tile }: ResTile) => tile.building[field] === false;
  const affected = resTiles.filter(shortage);
  const n = affected.length;
  const ratio = view.realismMetrics?.[metric];
  if (!n && !(ratio < 0.95 && view.realism?.features?.utilities !== false)) return;

  // 总量不足但所有住宅仍在供给时，只陈述城市供需比，不声称居民家中停水停电。
  const { x, y } = n ? pickByHash(affected, `${topic}:${view.tick}`) : largestRes(resTiles);
  const pct = Math.round(ratio * 1000) / 10;
  const affectedResidents = affected.reduce((sum, r) => sum + r.population, 0);
  const cityShortage = view.realism?.features?.utilities !== false && ratio < 0.5;
  const widespread = affectedResidents >= 100 && affectedResidents >= view.stats.population * 0.25;
  const emergency = cityShortage || widespread;
  out.push({
    key: `${topic}:${stableTileKey(x, y, view.citizenGridOffset)}`,
    topic,
    mood: n ? 'angry' : 'worried',
    priority: emergency || ((n >= 5 || affectedResidents >= 100) && canHighlight(view, topic)) ? 3 : 2,
    emergency, scope: n ? 'site' : 'city',
    weight: (power ? 64 : 62) + Math.min(24, n ? n * 2 : (1 - ratio) * 24),
    locate: { x, y },
    home: { x, y },
    hashtag: n ? (power ? '#停电' : '#停水') : (power ? '#供电不足' : '#供水不足'),
    variant: n ? undefined : `${topic}_shortage`,
    params: n ? { n, affected: affectedResidents } : { pct },
    verify(v) {
      if (!n) return v.realism?.features?.utilities !== false && v.realismMetrics?.[metric] === ratio;
      if (siteTile(v.grid, x, y)?.building?.[field] !== false) return false;
      let count = 0;
      let people = 0;
      for (const r of resTiles) {
        const tile = siteTile(v.grid, r.x, r.y);
        if (tile && inhabited(tile) && tile.building[field] === false) { count++; people += tile.building.population; }
      }
      return count === n && people === affectedResidents && v.realismMetrics?.[metric] === ratio;
    },
  });
}

// 持续性问题仍可发普通帖，同类重点提醒至少间隔三个游戏日。升级为突发不受此限制。
function canHighlight(view: CitizenFeedView, topic: 'parking' | 'traffic' | 'power' | 'water') {
  return !view.citizenFeed?.some(p => p.topic === topic && p.priority === 3 && p.tick > view.tick - 3 * TICKS_PER_DAY);
}

function detectParking({ view, resTiles, out }: DetectCtx): void {
  const stress = (r: ResTile) => r.tile.sim?.parkingStress ?? 0;
  const host = resTiles.reduce((best, r) => stress(r) > stress(best) ? r : best);
  const localStress = stress(host);
  const { x, y } = host;
  const { parkingSatisfactionRate: rate, parkingOverflow: gap, parkingSearchMinutes: min } = view.realismMetrics;
  const city = rate < 0.75;
  if (!city && !(localStress > 0.5)) return;
  const ratioOnly = city && (!(gap > 0) || !(min > 0));
  const severity = city ? 1 - rate : localStress;
  out.push({
    key: `parking:${stableTileKey(x, y, view.citizenGridOffset)}`,
    topic: 'parking', scope: city ? 'reference' : 'site',
    mood: severity > 0.6 ? 'angry' : 'annoyed',
    priority: rate < 0.3 && gap >= 50 && min >= 10 && canHighlight(view, 'parking') ? 3 : 2,
    weight: 55 + Math.round(severity * 16),
    locate: { x, y },
    home: { x, y },
    hashtag: '#停车难',
    variant: !city ? 'parking_local' : ratioOnly ? 'parking_ratio' : undefined,
    params: city ? {
      rate: Math.round(rate * 1000) / 10, gap: Math.ceil(gap), min: Math.ceil(min),
      affected: view.realismMetrics.parkingDemand || host.population,
    } : { affected: host.population },
    verify(v) {
      if ((siteTile(v.grid, x, y)?.sim?.parkingStress ?? 0) !== localStress) return false;
      if (!city) return localStress > 0.5;
      const m = v.realismMetrics;
      return m.parkingSatisfactionRate === rate && m.parkingOverflow === gap && m.parkingSearchMinutes === min;
    },
  });
}

function detectTraffic(ctx: DetectCtx): void {
  const { view, resTiles, out } = ctx;
  if (view.realism?.features?.traffic === false) return;
  let highestFlowRatio = 0;
  let roads = 0;
  let severe = 0;
  let worst: { key: string; pos: Position; ratio: number; speedRatio: number; score: number } | undefined;
  for (const [key, st] of Object.entries(view.roadStates ?? {})) {
    if (!st || !(st.capacity > 0) || !(st.freeSpeed > 0)) continue;
    roads++;
    const ratio = st.flow / st.capacity;
    const speedRatio = st.speed / st.freeSpeed;
    if (ratio >= 2 && speedRatio < 0.35) severe++;
    const congested = ratio > 1.2 || speedRatio < 0.5;
    if (!congested && ratio <= highestFlowRatio) continue;
    const pos = parseTileKey(key);
    if (!pos || !view.grid[pos.y]?.[pos.x]) continue;
    if (ratio > highestFlowRatio) {
      highestFlowRatio = ratio;
      ctx.busiestRoad = pos;
    }
    if (!congested) continue;
    const score = ratio + Math.max(0, 1 - speedRatio);
    if (!worst || score > worst.score) worst = { key, pos, ratio, speedRatio, score };
  }
  if (!worst) return;
  const { key, pos, ratio, speedRatio } = worst;
  const host = nearestRes(resTiles, pos.x, pos.y)!;
  const level = Number(key.split(',')[2]);
  const roadLevel = isDeckLevel(level) ? level : 0;
  out.push({
    key: `traffic:${stableTileKey(pos.x, pos.y, view.citizenGridOffset)}`,
    topic: 'traffic',
    roadLevel,
    placeName: streetName(view, pos, roadLevel),
    mood: 'annoyed',
    // 单一路口高峰属于本地拥堵，只有多处严重堵塞才升级为路网重点问题。
    priority: severe >= 3 && severe >= roads * 0.05 && canHighlight(view, 'traffic') ? 3 : 2,
    weight: 54 + Math.min(18, Math.max(0, ratio - 1) * 10 + (speedRatio < 0.5 ? 4 : 0)),
    locate: pos,
    home: { x: host.x, y: host.y },
    hashtag: '#堵车',
    params: { ratioPct: Math.round(ratio * 100), affected: view.roadStates[key].flow },
    verify(v) {
      const st = v.roadStates?.[key];
      return !!st && st.capacity > 0 && st.freeSpeed > 0 &&
        st.flow / st.capacity === ratio && st.speed / st.freeSpeed === speedRatio;
    },
  });
}

const SERVICE_FIELDS = [
  { field: 'health', topic: 'health', hashtag: '#看病难' },
  { field: 'education', topic: 'education', hashtag: '#上学难' },
  { field: 'police', topic: 'safety', hashtag: '#治安' },
  { field: 'fire', topic: 'fire', hashtag: '#消防' },
] as const;

function coverage(view: CitizenFeedView, field: typeof SERVICE_FIELDS[number]['field'], { x, y }: Position) {
  return view.services?.[field]?.[Math.round(y)]?.[Math.round(x)];
}

function detectServices({ view, resTiles, out }: DetectCtx): void {
  // 只在确实缺少该服务的住户中挑选。多项服务同时缺失时，尽量听到不同街坊的声音。
  const chosen = new Set<ResTile>();
  const day = Math.floor(view.tick / TICKS_PER_DAY);
  for (const { field, topic, hashtag } of SERVICE_FIELDS) {
    let host: ResTile | undefined;
    let affected = 0;
    const start = Math.floor(hash01(`service:${field}:${day}`) * resTiles.length);
    for (let i = 0; i < resTiles.length; i++) {
      const r = resTiles[(start + i) % resTiles.length];
      if (coverage(view, field, r) !== 0) continue;
      affected += r.population;
      if (!host || (chosen.has(host) && !chosen.has(r)) ||
        (chosen.has(host) === chosen.has(r) && (r.sat?.serviceScore ?? 100) < (host.sat?.serviceScore ?? 100))) host = r;
    }
    if (!host) continue;
    chosen.add(host);
    const { x, y } = host;
    out.push({
      key: `service:${field}:${stableTileKey(x, y, view.citizenGridOffset)}`,
      topic, mood: 'worried', priority: 2,
      weight: 58 + Math.max(0, 30 - (host.sat?.serviceScore ?? 30)) / 2,
      locate: { x, y }, home: { x, y }, hashtag, params: { affected },
      verify: (v) => coverage(v, field, { x, y }) === 0,
    });
  }

  // 有覆盖但综合评分依然低时，仅报告分数，不能断言当地无设施。
  let worst: ResTile | undefined;
  for (const r of resTiles) {
    if (!r.sat || !(r.sat.serviceScore < (worst?.sat?.serviceScore ?? 30))) continue;
    if (SERVICE_FIELDS.every(({ field }) => coverage(view, field, r) > 0)) worst = r;
  }
  if (!worst?.sat) return;
  const { x, y } = worst;
  const score = worst.sat.serviceScore;
  const weakest = SERVICE_FIELDS.reduce((a, b) => coverage(view, a.field, { x, y }) <= coverage(view, b.field, { x, y }) ? a : b);
  out.push({
    key: `service:low:${stableTileKey(x, y, view.citizenGridOffset)}`,
    topic: weakest.topic, mood: 'worried', priority: 2, weight: 58 + (30 - score) / 2,
    locate: { x, y }, home: { x, y }, hashtag: '#公共服务', variant: 'services_low',
    params: { score, affected: worst.population },
    verify: (v) => satAt(v, x, y)?.serviceScore === score,
  });
}

function detectHomeScores({ view, resTiles, out }: DetectCtx): void {
  let commuter: ResTile | undefined;
  let happy: ResTile | undefined;
  let noisy: ResTile | undefined;
  let dirty: ResTile | undefined;
  const noise = (r: ResTile) => r.tile.sim?.noise ?? 0;
  const pollution = (r: ResTile) => r.tile.pollution;
  for (const r of resTiles) {
    if (r.sat && r.sat.commuteMin > (commuter?.sat?.commuteMin ?? 30)) commuter = r;
    if (r.sat && r.sat.score >= 75 && r.sat.score > (happy?.sat?.score ?? 0)) happy = r;
    if (view.realism?.features?.environment !== false && noise(r) > (noisy ? noise(noisy) : 40)) noisy = r;
    if (pollution(r) > (dirty ? pollution(dirty) : 30)) dirty = r;
  }
  if (commuter?.sat) {
    const { x, y } = commuter;
    const min = commuter.sat.commuteMin;
    out.push({
      key: `commute:${stableTileKey(x, y, view.citizenGridOffset)}`,
      topic: 'commute', mood: 'annoyed', priority: 2, weight: 50 + Math.min(28, min - 30),
      locate: { x, y }, home: { x, y }, hashtag: '#通勤',
      params: { min: Math.round(min), affected: commuter.population },
      verify: (v) => satAt(v, x, y)?.commuteMin === min,
    });
  }
  if (noisy) {
    const { x, y } = noisy;
    const n = noise(noisy);
    out.push({
      key: `noise:${stableTileKey(x, y, view.citizenGridOffset)}`,
      topic: 'noise', mood: 'annoyed', priority: 2, weight: 45 + Math.min(20, n / 3),
      locate: { x, y }, home: { x, y }, hashtag: '#好吵',
      params: { n: Math.round(n), affected: noisy.population },
      verify: (v) => siteTile(v.grid, x, y)?.sim?.noise === n,
    });
  }
  if (dirty) {
    const { x, y } = dirty;
    const n = pollution(dirty);
    out.push({
      key: `pollution:${stableTileKey(x, y, view.citizenGridOffset)}`,
      topic: 'pollution', mood: 'worried', priority: 2, weight: 48 + Math.min(20, n / 2.5),
      locate: { x, y }, home: { x, y }, hashtag: '#空气差',
      params: { n: Math.round(n), affected: dirty.population },
      verify: (v) => siteTile(v.grid, x, y)?.pollution === n,
    });
  }
  if (happy?.sat) {
    const { x, y } = happy;
    const score = happy.sat.score;
    out.push({
      key: `life:${stableTileKey(x, y, view.citizenGridOffset)}`,
      topic: 'life', mood: 'happy', priority: 1, weight: 40 + Math.min(16, (score - 75) * 0.4),
      locate: { x, y }, home: { x, y }, hashtag: '#宜居',
      params: { score, affected: happy.population },
      verify: (v) => satAt(v, x, y)?.score === score,
    });
  }
}

function amenityType(view: CitizenFeedView, { x, y }: Position) {
  const b = siteTile(view.grid, x, y)?.building;
  if (!b || b.onFire || b.abandoned || (b.constructionProgress ?? 100) < 100) return;
  if (b.type === 'hospital' || PARK_TYPES.has(b.type)) return b.type;
}

/** 单独调用检测器时可不传模拟层的整点索引。 */
function findAmenities(view: CitizenFeedView): NonNullable<CitizenFeedView['amenities']> {
  const result: Position[] = [];
  for (const { x, y, building } of activeBuildingTiles(view.grid)) {
    if (building.type === 'hospital' || PARK_TYPES.has(building.type)) result.push({ x, y });
  }
  return result;
}

function detectAmenities({ view, resTiles, out }: DetectCtx): void {
  const amenities = view.amenities ?? findAmenities(view);
  const day = Math.floor(view.tick / TICKS_PER_DAY);
  for (const hospital of [false, true]) {
    let chosen: typeof amenities[number] | undefined;
    let seed = -1;
    for (const pos of amenities) {
      const type = amenityType(view, pos);
      if (!type || (type === 'hospital') !== hospital) continue;
      const key = stableTileKey(pos.x, pos.y, view.citizenGridOffset);
      const score = (pos.justCompleted ? 1 : 0) + hash01(`amenity:${day}:${key}`);
      if (score > seed) { chosen = pos; seed = score; }
    }
    if (!chosen) continue;
    const { x, y, justCompleted } = chosen;
    const type = amenityType(view, chosen);
    const park = type === 'park' || type === 'park_large' || type === 'pond_park';
    const host = nearestRes(resTiles, x, y, justCompleted ? Infinity : 10);
    if (!host) continue;
    const topic = hospital ? 'health' : 'leisure';
    const variant = hospital ? (justCompleted ? 'hospital_new' : 'hospital_open')
      : park ? (justCompleted ? 'park_new' : undefined) : 'recreation';
    const hashtag = hospital ? (justCompleted ? '#医院落成' : '#医疗设施') : park ? (justCompleted ? '#新公园' : '#家门口的公园') : '#休闲好去处';
    out.push({
      key: `${topic}:${stableTileKey(x, y, view.citizenGridOffset)}`,
      topic, mood: 'happy', priority: justCompleted ? 2 : 1, weight: justCompleted ? 61 : 36,
      locate: { x, y }, home: { x: host.x, y: host.y }, hashtag, variant,
      params: { affected: host.population },
      verify: (v) => amenityType(v, { x, y }) === type &&
        (!justCompleted || !!v.amenities?.some((p) => p.x === x && p.y === y && p.justCompleted)),
    });
  }
}

function detectRoutine(ctx: DetectCtx) {
  const { view, resTiles, out } = ctx;
  detectParking(ctx);
  detectTraffic(ctx);
  detectServices(ctx);
  detectHomeScores(ctx);
  detectAmenities(ctx);
  detectNeighborhoodVenues(view, resTiles, out);
  detectNeighborhoodTrip(view, resTiles, out);
  detectJobs(ctx);
  detectCrime(ctx);
  detectAccident(ctx);
  detectWeather(ctx);
  detectTripModes(ctx);
  detectMonthly(ctx);
  detectNewBuildings(ctx);
  detectServicePraise(ctx);
}

export function collectCitizenCandidates(view: CitizenFeedView, emergencyOnly = false): CitizenCandidate[] {
  const out: CitizenCandidate[] = [];
  if (!Array.isArray(view.grid) || !Number.isFinite(view.gridSize) || view.gridSize <= 0) return out;
  const resTiles = currentResidents(view);
  if (!resTiles.length) return out;
  const ctx = { view, resTiles, out };
  detectIncidents(view, resTiles, out);
  detectUtilities(ctx, 'power');
  detectUtilities(ctx, 'water');
  // 无常规名额的整点只查突发，不遍历道路、行程、设施和服务覆盖。
  if (!emergencyOnly) detectRoutine(ctx);
  const candidates = emergencyOnly ? out.filter(c => c.emergency) : out;
  // 居住资格对所有话题都适用，包括全城统计与定位到道路、工地的事件。
  for (const candidate of candidates) {
    if (!candidate.scope) {
      const citywide = /^(?:jobs_|crime_recent|weather_|trips_|monthly_|praise_)/.test(candidate.variant ?? '');
      candidate.scope = citywide ? 'city' : 'site';
    }
    const verify = candidate.verify;
    candidate.verify = (v) => residentCount(v, candidate.home) > 0 && verify(v);
  }
  return candidates;
}
