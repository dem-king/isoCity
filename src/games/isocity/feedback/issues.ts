/** 市民问题的原始读数、连续复查和回访。只记录已经发布的帖子，不触发模拟或另占发帖名额。 */
import { TICKS_PER_DAY, TICK_MINUTES } from '@/games/isocity/config/realism';
import { elevatedPassage } from '@/games/isocity/elevatedTravel';
import { roadTileKey } from '@/games/isocity/realism/roadGraph';
import type { CitizenFeedView, CitizenPost } from '@/games/isocity/feedback/types';
import { hasRoadTravel } from '@/games/isocity/roadNet/travel';
import { siteTile } from '@/games/isocity/freeBuildings';
import { hashString } from '@/games/isocity/feedback/names';
import { BUILDING_STATS, type BuildingType } from '@/games/isocity/types/buildings';
import { isVehicleGateType } from '@/games/isocity/types/orientation';
import { isCarRoadType } from '@/lib/roadTypes';

const HOUR = 60 / TICK_MINUTES;

type Reading = { value: number; speedRatio?: number; parkingOverflow?: number; parkingSearchMinutes?: number };
type Kind = keyof typeof indicators;
type Detail = { label: string; before: string; now: string };
type Status = 'open' | 'improving' | 'resolved' | 'unknown';

export interface CitizenIssue {
  kind: Kind;
  before: Reading;
  /** 上一次正式复查。非整点的基础服务覆盖不能替代整点沿路覆盖。 */
  checkedTick: number;
  now?: Reading;
  healthySince?: number;
  /** 回访属于原作者。复发后保留第一次回访的日期，但重新判定现状。 */
  followUpTick?: number;
  homeType: BuildingType;
  homeAge: number;
  siteType?: BuildingType;
  siteAge?: number;
  retired?: boolean;
}

// 依次为中文指标名、英文指标名、中文回访、英文回访。
const indicators = {
  power: ['住宅供电', 'Home power', '我家那会儿已经来电了。', 'The power was back at home when I checked.'],
  water: ['住宅供水', 'Home water', '回来看过了，家里又有水了。', 'Water was running again when I checked.'],
  power_shortage: ['全城供电满足率', 'City power supply', '上次看数据，全城供电缺口已经缩小了。', 'The citywide power shortfall had narrowed when I checked.'],
  water_shortage: ['全城供水满足率', 'City water supply', '上次看数据，全城供水缺口已经缩小了。', 'The citywide water shortfall had narrowed when I checked.'],
  parking: ['全城停车满足率', 'City parking demand met', '又看了下全城数据，停车需求满足率上来了。', 'More of the city’s parking demand was being met when I checked.'],
  parking_local: ['住宅停车压力', 'Local parking stress', '我家附近那阵子停车压力小了。', 'Parking pressure near home had eased when I checked.'],
  traffic: ['路段流量 / 容量', 'Flow / capacity', '回去看了两次，那段路都比之前通畅。', 'Traffic on that stretch had eased on both checks.'],
  health: ['医疗覆盖', 'Healthcare coverage', '回访时，我家这边有医疗服务覆盖了。', 'Our home had healthcare coverage when I checked.'],
  education: ['教育覆盖', 'School coverage', '回访时，我家这边有学校覆盖了。', 'Our home had school coverage when I checked.'],
  safety: ['警务覆盖', 'Police coverage', '回访时，我家这边有警务覆盖了。', 'Our home had police coverage when I checked.'],
  fire: ['消防覆盖', 'Fire service coverage', '回访时，我家这边有消防覆盖了。', 'Our home had fire service coverage when I checked.'],
  fire_active: ['现场火情', 'Fire at site', '我再去看的时候，那栋楼已经没有明火了。', 'I saw no flames at the building when I checked again.'],
  services_low: ['公共服务评分', 'Public service score', '这两天，我家附近的公共服务评分上来了。', 'Our local service score was up on both days I checked.'],
  commute: ['通勤时间', 'Commute', '回访那两天，通勤时间都短了。', 'My commute was shorter on both days I checked.'],
  noise: ['住宅噪声', 'Noise at home', '我家那阵子安静多了。', 'It was quieter at home when I checked.'],
  pollution: ['住宅污染', 'Pollution at home', '回访时，我家附近的污染指数降了。', 'Pollution near home had fallen when I checked.'],
} as const;

function kindFor(post: CitizenPost): Kind | undefined {
  if (post.mood !== 'angry' && post.mood !== 'annoyed' && post.mood !== 'worried') return;
  const { topic, variant, scope } = post;
  if (topic === 'parking' && (!variant || variant === 'parking_ratio') && scope !== 'site') return 'parking';
  if (topic === 'power' && variant === 'power_shortage' && scope === 'city') return variant;
  if (topic === 'water' && variant === 'water_shortage' && scope === 'city') return variant;
  if (scope !== 'site') return;
  if (topic === 'fire' && variant === 'fire_active') return variant;
  if (topic === 'traffic' && !variant && post.roadLevel !== undefined) return topic;
  if (topic === 'parking' && variant === 'parking_local') return variant;
  if (topic === 'fire' || topic === 'health' || topic === 'education' || topic === 'safety') {
    return variant === 'services_low' ? variant : !variant ? topic : undefined;
  }
  if (!variant && (topic === 'noise' || topic === 'pollution' || topic === 'commute' ||
      topic === 'power' || topic === 'water')) return topic;
}

function cadence(kind: Kind) {
  return kind === 'commute' || kind === 'services_low' ? TICKS_PER_DAY : HOUR;
}

/** 与检测器保持相同的单位和阈值。严重度为 0 表示已不再满足发帖条件。 */
function severity(kind: Kind, { value, speedRatio }: Reading) {
  switch (kind) {
    case 'power': case 'water': return 1 - value;
    case 'fire_active': return value;
    case 'power_shortage': case 'water_shortage': return Math.max(0, 0.95 - value);
    case 'parking': return Math.max(0, 0.75 - value);
    case 'parking_local': return Math.max(0, value - 0.5);
    case 'traffic': return Math.max(0, value - 1.2) + Math.max(0, 0.5 - speedRatio!);
    case 'commute': case 'pollution': return Math.max(0, value - 30);
    case 'noise': return Math.max(0, value - 40);
    case 'services_low': return Math.max(0, 30 - value);
    default: return value > 0 ? 0 : 1;
  }
}

function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function reading(kind: Kind, value: unknown, extra?: Partial<Reading>): Reading | undefined {
  if (!nonnegative(value)) return;
  if (kind === 'traffic') return nonnegative(extra?.speedRatio) ? { value, speedRatio: extra.speedRatio } : undefined;
  if (kind === 'power' || kind === 'water' || kind === 'fire_active') {
    if (value !== 0 && value !== 1) return;
  } else if (kind === 'parking' || kind === 'parking_local' || kind.endsWith('_shortage')) {
    if (value > 1) return;
  } else if (kind !== 'commute' && value > 100) return;
  const result: Reading = { value };
  if (kind === 'parking') {
    if (nonnegative(extra?.parkingOverflow)) result.parkingOverflow = extra.parkingOverflow;
    if (nonnegative(extra?.parkingSearchMinutes)) result.parkingSearchMinutes = extra.parkingSearchMinutes;
  }
  return result;
}

function roadExists(view: CitizenFeedView, post: CitizenPost) {
  if (!post.locate) return false;
  const { x, y } = post.locate;
  const tile = view.grid[y]?.[x];
  if (!tile?.building) return false;
  if (post.roadLevel || tile.elevated?.ramp) return !!elevatedPassage(view.grid, x, y, post.roadLevel ?? 0);
  const type = tile.building.type;
  return type === 'bridge' || isCarRoadType(type) || isVehicleGateType(type) || hasRoadTravel(tile, 'motor');
}

/** 坐标不代表同一住户。原址被拆、楼龄回退或原层道路已消失后，不能用新建筑的读数回访。 */
function identity(view: CitizenFeedView, post: CitizenPost, kind: Kind) {
  const pos = post.author.home;
  if (!pos) return;
  const home = siteTile(view.grid, pos.x, pos.y)?.building;
  const prior = post.issue;
  if (!home || !(BUILDING_STATS[home.type]?.maxPop > 0) || !(home.population > 0) ||
      home.abandoned || home.onFire || (home.constructionProgress ?? 100) < 100 || !nonnegative(home.age) ||
      (prior && (prior.homeType !== home.type || home.age < prior.homeAge))) return;
  const author = { homeType: home.type, homeAge: home.age };
  if (kind === 'traffic') return roadExists(view, post) ? author : undefined;
  if (kind === 'fire_active') {
    const site = post.locate && siteTile(view.grid, post.locate.x, post.locate.y)?.building;
    if (!site || site.abandoned || !nonnegative(site.age) || site.type === 'grass' || site.type === 'empty' ||
        (prior && (prior.siteType !== site.type || site.age < prior.siteAge!))) return;
    return { ...author, siteType: site.type, siteAge: site.age };
  }
  if (post.scope === 'site' && (post.locate?.x !== pos.x || post.locate?.y !== pos.y)) return;
  return author;
}

function read(view: CitizenFeedView, post: CitizenPost, kind: Kind): Reading | undefined {
  const { x, y } = post.author.home!;
  const tile = siteTile(view.grid, x, y);
  if (!tile) return;
  const features = view.realism?.features;
  const m = view.realismMetrics;
  switch (kind) {
    case 'power': case 'water': {
      if (features?.utilities === false) return;
      const supplied = kind === 'power' ? tile.building.powered : tile.building.watered;
      return typeof supplied === 'boolean' ? { value: Number(supplied) } : undefined;
    }
    case 'power_shortage': case 'water_shortage':
      if (features?.utilities === false) return;
      return reading(kind, kind === 'power_shortage' ? m?.powerRatio : m?.waterRatio);
    case 'parking':
      return nonnegative(m?.parkingDemand) && m.parkingDemand > 0 ? reading(kind, m.parkingSatisfactionRate, m) : undefined;
    case 'parking_local': return reading(kind, tile.sim?.parkingStress);
    case 'noise': case 'pollution':
      if (features?.environment === false) return;
      return reading(kind, kind === 'noise' ? tile.sim?.noise : tile.pollution);
    case 'traffic': {
      if (features?.traffic === false) return;
      const p = post.locate!;
      const road = view.roadStates?.[roadTileKey(p.x, p.y, post.roadLevel)];
      if (!road || !nonnegative(road.capacity) || !road.capacity || !nonnegative(road.freeSpeed) ||
          !road.freeSpeed || !nonnegative(road.flow) || !nonnegative(road.speed)) return;
      return reading(kind, road.flow / road.capacity, { speedRatio: road.speed / road.freeSpeed });
    }
    case 'fire_active': {
      const burning = siteTile(view.grid, post.locate!.x, post.locate!.y)?.building.onFire;
      return typeof burning === 'boolean' ? { value: Number(burning) } : undefined;
    }
    case 'commute': case 'services_low': {
      if (features?.satisfaction === false || features?.[kind === 'commute' ? 'traffic' : 'services'] === false) return;
      const key = x + ',' + y;
      const sat = view.satisfaction?.find(s => s?.tileKey === key && s.population > 0);
      return reading(kind, kind === 'commute' ? sat?.commuteMin : sat?.serviceScore);
    }
    default:
      if (features?.services === false) return;
      return reading(kind, view.services?.[kind === 'safety' ? 'police' : kind]?.[Math.round(y)]?.[Math.round(x)]);
  }
}

export function initCitizenIssue(view: CitizenFeedView, post: CitizenPost): CitizenIssue | undefined {
  const kind = kindFor(post);
  if (!kind || view.tick !== post.tick || view.tick % HOUR !== 0) return;
  const site = identity(view, post, kind);
  if (!site) return;
  const before = read(view, post, kind);
  if (!before || !severity(kind, before)) return;
  return { kind, before, now: before, checkedTick: post.tick, ...site };
}

/** 连续两个有效读数才确认。缺读数、跨过一个观测周期或问题复发，均重新计时。 */
export function advanceCitizenIssues(view: CitizenFeedView): CitizenPost[] {
  const posts = view.citizenFeed ?? [];
  const { tick } = view;
  if (!Number.isSafeInteger(tick) || tick % HOUR !== 0) return posts;
  let next = posts;
  for (const [index, post] of posts.entries()) {
    const old = post.issue;
    if (!old || old.retired || tick <= old.checkedTick || old.kind !== kindFor(post)) continue;
    const site = identity(view, post, old.kind);
    const interval = cadence(old.kind);
    const now = site && read(view, post, old.kind);
    if (now && tick % interval !== 0) continue;
    if (!now && site && !old.now) continue;
    const healthySince = now && !severity(old.kind, now)
      ? tick - old.checkedTick === interval && old.healthySince !== undefined ? old.healthySince : tick
      : undefined;
    const confirmed = healthySince !== undefined && tick - healthySince >= interval;
    const issue: CitizenIssue = {
      ...old, ...site, checkedTick: tick, now, healthySince,
      followUpTick: old.followUpTick ?? (confirmed ? tick : undefined),
      retired: !site || undefined,
    };
    if (next === posts) next = posts.slice();
    next[index] = { ...post, issue };
  }
  return next;
}

function current(view: CitizenFeedView, post: CitizenPost) {
  const issue = post.issue;
  if (!issue?.now || issue.retired || issue.kind !== kindFor(post) || view.tick < issue.checkedTick) return;
  const interval = cadence(issue.kind);
  if (issue.checkedTick < view.tick - view.tick % interval || !identity(view, post, issue.kind)) return;
  const live = read(view, post, issue.kind);
  if (!live) return;
  // 服务层只在整点按路网重算，其余时刻的临时半径覆盖不能证明改善。
  const service = ['health', 'education', 'safety', 'fire'].includes(issue.kind);
  return { ...issue, now: service ? issue.now : live };
}

export function issueStatus(view: CitizenFeedView, post: CitizenPost): Status {
  const issue = current(view, post);
  if (!issue) return 'unknown';
  const score = severity(issue.kind, issue.now);
  if (!score && issue.healthySince !== undefined && issue.checkedTick - issue.healthySince >= cadence(issue.kind)) {
    return 'resolved';
  }
  return score < severity(issue.kind, issue.before) ? 'improving' : 'open';
}

function percent(v: number) {
  return Math.round(v * 1000) / 10 + '%';
}

function format(kind: Kind, v: number, en: boolean): string {
  if (kind === 'power' || kind === 'water') return en ? (v ? 'On' : 'Off') : (v ? '正常' : '中断');
  if (kind === 'fire_active') return en ? (v ? 'Burning' : 'No flames') : (v ? '起火' : '无明火');
  if (kind === 'traffic' || kind === 'parking' || kind === 'parking_local' || kind.endsWith('_shortage')) return percent(v);
  if (kind === 'commute') return Math.round(v * 10) / 10 + (en ? ' min' : ' 分钟');
  return Math.round(v * 10) / 10 + '/100';
}

export function issueDetails(view: CitizenFeedView, post: CitizenPost, en = false): Detail[] {
  const issue = current(view, post);
  if (!issue) return [];
  const { kind, before, now } = issue;
  const rows: Detail[] = [{
    label: indicators[kind][en ? 1 : 0],
    before: format(kind, before.value, en), now: format(kind, now.value, en),
  }];
  if (kind === 'traffic') rows.push({
    label: en ? 'Speed / free-flow speed' : '车速 / 畅通车速',
    before: percent(before.speedRatio!), now: percent(now.speedRatio!),
  });
  if (kind === 'parking') {
    if (before.parkingOverflow && now.parkingOverflow !== undefined) rows.push({
      label: en ? 'Parking shortfall' : '公共车位缺口',
      before: String(Math.ceil(before.parkingOverflow)), now: String(Math.ceil(now.parkingOverflow)),
    });
    if (before.parkingSearchMinutes && now.parkingSearchMinutes !== undefined) rows.push({
      label: en ? 'Parking search time' : '平均寻位时间',
      before: format('commute', before.parkingSearchMinutes, en), now: format('commute', now.parkingSearchMinutes, en),
    });
  }
  return rows;
}

// 只引用首次确认时已经成立的事实。旧回访不能随当前读数或语言切换改口。
const replies: Partial<Record<Kind, [string, string][]>> = {
  traffic: [
    ['跟街坊们说一声，那段路后来没那么堵了。', 'An update for my neighbors. Traffic eased up on that stretch.'],
    ['后来又看了看，车流顺多了，总算松了口气。', 'What a relief. Traffic was moving more freely when I checked back.'],
    ['上次提到的堵点，后来车子能顺畅通过了。', 'Cars were moving again at the bottleneck I mentioned.'],
  ],
  power: [['给大家报个信，家里的电后来恢复了。', 'An update from home. Our power came back.']],
  water: [['拧开水龙头，水又来了，放心多了。', 'Water was coming out of the tap again. What a relief.']],
  education: [['刚查过，我家也在学校的服务范围里了。', 'I checked again. Our home was in the school service area.']],
  health: [['回来报个信，我家也有医疗服务覆盖了。', 'An update from home. Healthcare services reached our address.']],
  parking: [['上次说的停车难，后来全城车位供需比有好转。', 'The citywide balance of parking supply and demand improved.']],
};

export function followUpText(post: CitizenPost, en = false): string | undefined {
  const issue = post.issue;
  if (issue?.followUpTick === undefined || issue.kind !== kindFor(post)) return;
  const variants = replies[issue.kind];
  const index = variants ? hashString(post.id) % (variants.length + 1) : 0;
  return variants?.[index]?.[Number(en)] ?? indicators[issue.kind][en ? 3 : 2];
}

/** 不从旧正文反推数据，也不接受未来时间、无效基线、单次观测即确认的回访。 */
export function normalizeCitizenIssue(raw: unknown, tick = Infinity, postTick = 0): CitizenIssue | undefined {
  if (!raw || typeof raw !== 'object') return;
  const i = raw as CitizenIssue;
  const { kind, homeType, homeAge, siteType, siteAge, checkedTick, healthySince, followUpTick } = i;
  if (typeof kind !== 'string' || !Object.hasOwn(indicators, kind) ||
      typeof homeType !== 'string' || !(BUILDING_STATS[homeType]?.maxPop > 0) || !nonnegative(homeAge)) return;
  const before = reading(kind, i.before?.value, i.before);
  const now = reading(kind, i.now?.value, i.now);
  if (!before || !severity(kind, before) || (i.now !== undefined && !now)) return;
  const interval = cadence(kind);
  if (!Number.isSafeInteger(checkedTick) || checkedTick % HOUR || checkedTick < postTick || checkedTick > tick) return;
  if (healthySince !== undefined && (!Number.isSafeInteger(healthySince) || healthySince % interval ||
      healthySince <= postTick || healthySince > checkedTick || checkedTick % interval || !now || severity(kind, now))) return;
  if ((now && !severity(kind, now) && healthySince === undefined) || (i.retired === true && now)) return;
  if (followUpTick !== undefined && (!Number.isSafeInteger(followUpTick) || followUpTick % interval ||
      followUpTick <= postTick + interval || followUpTick > checkedTick)) return;
  if (followUpTick === checkedTick && healthySince !== checkedTick - interval) return;
  if (healthySince !== undefined && checkedTick - healthySince >= interval &&
      (followUpTick === undefined || followUpTick > healthySince + interval)) return;
  const issue: CitizenIssue = { kind, before, now, homeType, homeAge, checkedTick, healthySince, followUpTick };
  if (kind === 'fire_active') {
    if (typeof siteType !== 'string' || !Object.hasOwn(BUILDING_STATS, siteType) || !nonnegative(siteAge)) return;
    issue.siteType = siteType;
    issue.siteAge = siteAge;
  }
  if (i.retired === true) issue.retired = true;
  return issue;
}
