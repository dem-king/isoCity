import { TICKS_PER_DAY, TICK_MINUTES } from '@/games/isocity/config/realism';
import { siteTile } from '@/games/isocity/freeBuildings';
import type { CitizenPost, CitizenTopic } from '@/games/isocity/feedback/types';
import { areaLabel, namedArea, stableTileKey, type DistrictView } from '@/games/isocity/feedback/names';
import type { MayorReply } from '@/games/isocity/feedback/notebook';
import type { GameState } from '@/games/isocity/types/game';

export const TOPICS = {
  traffic: ['交通', 'Traffic'], parking: ['停车', 'Parking'], power: ['供电', 'Power'],
  water: ['供水', 'Water'], commute: ['通勤', 'Commute'], health: ['医疗', 'Health'],
  education: ['教育', 'Education'], safety: ['治安', 'Safety'], fire: ['消防', 'Fire'],
  noise: ['噪声', 'Noise'], pollution: ['环境', 'Environment'], leisure: ['休闲', 'Leisure'],
  life: ['生活', 'Daily life'], accident: ['事故', 'Accidents'], housing: ['住房', 'Housing'],
  jobs: ['就业', 'Jobs'], weather: ['天气', 'Weather'],
} satisfies Record<CitizenTopic, string[]>;

export const REPLIES = {
  received: ['已收到反馈，谢谢你告诉我。', 'Thanks for letting me know.'],
  checking: ['我会查看附近的设施和服务。', 'I’ll check the facilities and services nearby.'],
  thanks: ['谢谢你为这座城市出主意！', 'Thank you for sharing your ideas for the city!'],
} satisfies Record<MayorReply, string[]>;

const JOBS: Record<string, string> = {
  便利店店员: 'Store clerk', 外卖骑手: 'Delivery rider', 快递员: 'Courier', 保安: 'Guard', 保洁员: 'Cleaner',
  收银员: 'Cashier', 餐馆帮工: 'Kitchen aide', 公司职员: 'Office worker', 小学老师: 'Teacher',
  护士: 'Nurse', 公交司机: 'Bus driver', 厨师: 'Chef', 理发师: 'Barber', 电工: 'Electrician', 店员: 'Shop assistant',
  程序员: 'Developer', 设计师: 'Designer', 医生: 'Doctor', 律师: 'Lawyer', 中学教师: 'Teacher',
  咖啡店店主: 'Café owner', 建筑师: 'Architect', 会计: 'Accountant',
};
const AREAS: Record<string, string> = {
  城东: 'East', 城西: 'West', 城南: 'South', 城北: 'North', 市中心: 'Downtown',
  城西北: 'Northwest', 城西南: 'Southwest', 城东北: 'Northeast', 城东南: 'Southeast',
};

export function jobLabel(job: string, en: boolean) {
  return en ? JOBS[job] ?? job : job;
}

export function district(point: CitizenPost['locate'] | null, city: DistrictView, en: boolean, full = false) {
  if (!point) return '';
  const named = namedArea(city, point, full);
  if (named) return named;
  const label = areaLabel(point.x, point.y, city.gridSize);
  return en ? AREAS[label] ?? label : label;
}

export function formatPostTime(tick: number, now?: number, en = false) {
  tick = Math.max(0, Math.floor(tick));
  const day = Math.floor(tick / TICKS_PER_DAY);
  const ago = now === undefined ? -1 : Math.floor(now / TICKS_PER_DAY) - day;
  const minutes = (tick % TICKS_PER_DAY) * TICK_MINUTES;
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  const label = en
    ? ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : ago > 1 ? `${ago}d ago` : `Day ${day + 1}`
    : ago === 0 ? '今天' : ago === 1 ? '昨天' : ago > 1 ? `${ago}天前` : `第${day + 1}天`;
  return `${label} ${hh}:${mm}`;
}

export function homeKey(post: CitizenPost, offset: number) {
  const p = post.author.home;
  return p && stableTileKey(p.x, p.y, offset);
}

export function matchingComment(p: CitizenPost, search: string, city?: DistrictView) {
  if (!search) return;
  return p.comments?.find(c => [c.author.name, c.text, c.textEn, city && namedArea(city, c.author.home, true)]
    .some(v => v?.toLocaleLowerCase().includes(search)));
}

export function searchMatches(p: CitizenPost, search: string, city: DistrictView) {
  return !search || [p.author.name, p.author.job, jobLabel(p.author.job, true),
    district(p.author.home, city, false, true), district(p.author.home, city, true),
    district(p.locate, city, false, true), district(p.locate, city, true), p.placeName,
    p.text, p.textEn, p.hashtag, ...TOPICS[p.topic]]
    .some(value => value?.toLocaleLowerCase().includes(search));
}

/** 满意度用上次日结调查的住宅人口加权。各话题的发文数量仅用于讨论热度。 */
export function citySentiment(state: Pick<GameState, 'satisfaction' | 'realism' | 'grid'>) {
  if (state.realism?.features?.satisfaction === false) return;
  let weighted = 0;
  let surveyed = 0;
  const counts = [0, 0, 0];
  for (const row of state.satisfaction ?? []) {
    if (!row?.tileKey || typeof row.tileKey !== 'string' || !Number.isFinite(row.score) ||
        row.score < 0 || row.score > 100 || !Number.isFinite(row.population) || row.population <= 0) continue;
    const [x, y] = row.tileKey.split(',').map(Number);
    if (!Number.isFinite(x) || !Number.isFinite(y) || row.tileKey !== `${x},${y}`) continue;
    const building = siteTile(state.grid, x, y)?.building;
    if (!building || building.abandoned || building.constructionProgress < 100 || !(building.population > 0)) continue;
    surveyed += row.population;
    weighted += row.score * row.population;
    counts[row.score >= 75 ? 0 : row.score >= 50 ? 1 : 2] += row.population;
  }
  if (surveyed) return { score: Math.round(weighted / surveyed), counts, surveyed };
}

const modes = {
  car: ['自驾', 'Car'], walk: ['步行', 'Walk'], bike: ['骑行', 'Bike'], transit: ['公共交通', 'Transit'],
  bus: ['公交', 'Bus'], metro: ['地铁', 'Metro'], rail: ['铁路', 'Rail'], high_speed: ['高铁', 'High-speed rail'],
};

/** 模拟层按住宅聚合，不把整栋楼的行程说成个人出行。 */
export function homeStats(state: GameState, post: CitizenPost, en: boolean) {
  const p = post.author.home;
  if (!p) return;
  const b = siteTile(state.grid, p.x, p.y)?.building;
  if (!b || b.abandoned || !(b.population > 0) || b.constructionProgress < 100) return;
  const data = state.realism?.features?.satisfaction !== false
    ? state.satisfaction?.find(r => r?.tileKey === `${p.x},${p.y}`) : undefined;
  const trips = new Map<string, number>();
  if (state.realism?.features?.traffic !== false) {
    for (const trip of state.trips ?? []) {
      if (trip.freight || trip.destType === 'freight' || trip.originX !== p.x || trip.originY !== p.y ||
          trip.departTick > state.tick || (trip.arriveTick ?? Infinity) <= state.tick) continue;
      const label = modes[trip.mode === 'transit' ? trip.transitKind ?? trip.mode : trip.mode]?.[Number(en)];
      if (label && (trip.weight ?? 1) > 0) trips.set(label, (trips.get(label) ?? 0) + (trip.weight ?? 1));
    }
  }
  const mode = [...trips.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return { mode, commute: data && Number.isFinite(data.commuteMin) && data.commuteMin >= 0 ? Math.round(data.commuteMin) : null,
    score: data && Number.isFinite(data.score) && data.score >= 0 && data.score <= 100 ? Math.round(data.score) : null };
}
