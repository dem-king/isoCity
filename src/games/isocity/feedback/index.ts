/** 市民广场只读模拟结果，整点发帖，每日有总量、话题及地点限制。 */
import { TICKS_PER_DAY, TICKS_PER_MONTH, TICK_MINUTES } from '@/games/isocity/config/realism';
import { isDeckLevel } from '@/games/isocity/roadHeight';
import type { CitizenCandidate, CitizenMood, CitizenPost, CitizenTopic, CitizenFeedView } from '@/games/isocity/feedback/types';
import { collectCitizenCandidates } from '@/games/isocity/feedback/detect';
import { composePost } from '@/games/isocity/feedback/compose';
import { advanceCitizenComments } from '@/games/isocity/feedback/comments';
import { advanceCitizenIssues, initCitizenIssue, normalizeCitizenIssue } from '@/games/isocity/feedback/issues';
import { normalizeCitizenComments } from '@/games/isocity/feedback/commentData';
import { INCIDENT_KEY, INCIDENT_WINDOW } from '@/games/isocity/feedback/events';
import { hash01, stableTileKey, isStableTileKey, validPoint, favorsTopic } from '@/games/isocity/feedback/names';

export type { CitizenPost, CitizenMood, CitizenTopic, CitizenFeedView, CitizenCandidate, CitizenComment } from '@/games/isocity/feedback/types';
export { collectCitizenCandidates, PARK_TYPES } from '@/games/isocity/feedback/detect';
export { composePost } from '@/games/isocity/feedback/compose';

export const CITIZEN_FEED_MAX = 40;
export const CITIZEN_DAILY_CAP = 6;
export const CITIZEN_EMERGENCY_CAP = 2;
export const CITIZEN_TOPIC_DAILY_CAP = 2;
export const CITIZEN_PLACE_COOLDOWN_TICKS = TICKS_PER_DAY * 2;
export const CITIZEN_TEXT_DEDUPE_TICKS = TICKS_PER_DAY;
// 当天没有空余名额时，刚建成的设施仍可在下一轮参与评选。
export const CITIZEN_OPENING_WINDOW = TICKS_PER_DAY;
const HOUR = 60 / TICK_MINUTES;

export function isPositiveMood(mood: CitizenMood): boolean {
  return mood === 'happy' || mood === 'proud';
}

export function canPublishAt(tick: number, posts: CitizenPost[]): boolean {
  return Number.isSafeInteger(tick) && tick > 0 && tick % HOUR === 0 && !posts.some(p => p.tick === tick);
}

/** 早起、上班、午休、下午、傍晚和睡前各一个时段。缺少合适话题时名额可顺延。 */
export function dailyPostHours(day: number): number[] {
  return [6, 9, 12, 15, 18, 21].map(h => h - 1 + Math.floor(hash01(`slot:${day}:${h}`) * 3));
}

function preference(c: CitizenCandidate, hour: number, view: CitizenFeedView): number {
  const peak = c.peakHours;
  const commute = hour >= 6 && hour < 10 || hour >= 16 && hour < 20;
  const timely = peak ? hour >= peak[0] && hour <= peak[1] :
    c.topic === 'commute' || c.topic === 'traffic' ? commute :
    c.topic === 'education' ? hour < 10 || hour === 15 :
    c.topic === 'noise' ? hour >= 20 || hour < 6 :
    c.topic === 'leisure' ? hour >= 14 || view.clock.isHoliday || view.clock.dayOfWeek >= 5 :
    c.topic === 'weather' ? hour <= 9 || hour >= 16 :
    c.topic === 'parking' ? hour >= 17 : false;
  const affinity = favorsTopic(stableTileKey(c.home.x, c.home.y, view.citizenGridOffset), c.topic);
  const recent = (view.citizenFeed ?? []).slice(0, 5);
  const repeated = recent.some(p => p.topic === c.topic);
  const sameAuthor = recent.slice(0, 2).some(p => p.author.home?.x === c.home.x && p.author.home.y === c.home.y);
  return c.weight + (timely ? 22 : 0) + (affinity ? 6 : 0) - (repeated ? 25 : 0) - (sameAuthor ? 12 : 0)
    + hash01(`${c.key}:${view.tick}`) * 8;
}

// 月报按统计月份去重。开工按项目类别和原始地块去重，独立于普通话题冷却。
function eventKey(key: string, locate: CitizenPost['locate'], offset = 0): string | undefined {
  if (key.startsWith('monthly:')) return key.split(':', 2).join(':');
  if (key.startsWith('build:') && locate) {
    return `build:${key.split(':')[1]}:${stableTileKey(locate.x, locate.y, offset)}`;
  }
}

function postEvent(post: CitizenPost, offset?: number) {
  return eventKey(post.id.slice(post.id.indexOf(':') + 1), post.locate, offset);
}

/** 仅保留尚未过期的开工、月报、事故、案件和设施完工时间。 */
export function normalizeFeedHistory(raw: unknown, tick: number): Record<string, number> {
  const clean: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
  for (const [key, at] of Object.entries(raw)) {
    if (!Number.isSafeInteger(at) || at < 0 || at > tick) continue;
    if (INCIDENT_KEY.test(key)) {
      if (tick - at < INCIDENT_WINDOW) clean[key] = at;
      continue;
    }
    const site = key.match(/^(?:build|open):[a-z_]+:(.+)$/);
    if (!/^monthly:\d+-\d{1,2}$/.test(key) && !(site && isStableTileKey(site[1]))) continue;
    if (tick - at < (key.startsWith('open:') ? CITIZEN_OPENING_WINDOW : TICKS_PER_MONTH)) clean[key] = at;
  }
  return clean;
}

export function recordFeedEvents(history: Record<string, number>, posts: CitizenPost[], tick: number, offset?: number) {
  const next = normalizeFeedHistory(history, tick);
  for (const p of posts) {
    if (p.tick !== tick) break;
    const event = postEvent(p, offset);
    if (event) next[event] = tick;
  }
  return next;
}

export function advanceCitizenFeed(view: CitizenFeedView): CitizenPost[] {
  const { tick, citizenGridOffset: offset } = view;
  const previous = Array.isArray(view.citizenFeed) ? view.citizenFeed : [];
  if (!canPublishAt(tick, previous)) return previous;
  // 旧帖状态必须独立推进，不能因当天的发布额度用完而中断。
  const existing = advanceCitizenComments(view, advanceCitizenIssues(view));
  const day = Math.floor(tick / TICKS_PER_DAY);
  const hour = Math.floor((tick % TICKS_PER_DAY) / HOUR);
  const today = existing.filter(p => p.tick >= day * TICKS_PER_DAY);
  const regular = today.filter(p => !p.emergency);
  const urgent = today.filter(p => p.emergency);
  const slots = dailyPostHours(day).filter(h => hour >= h).length;
  const night = !slots && !regular.length && hour === 1 && hash01(`night:${day}`) < 0.2;
  const ordinaryAllowed = night || (regular.length < slots && regular.length < CITIZEN_DAILY_CAP);
  if (!ordinaryAllowed && urgent.length >= CITIZEN_EMERGENCY_CAP) return existing;

  const candidates = collectCitizenCandidates(view, !ordinaryAllowed);
  const eligible: { post: CitizenPost; score: number }[] = [];
  for (const c of candidates) {
    if (c.emergency) {
      // 同一天同类突发只报一次，独立限量，普通帖不消耗突发额度。
      if (urgent.length >= CITIZEN_EMERGENCY_CAP || urgent.some(p => p.topic === c.topic)) continue;
    } else {
      if (night && c.topic !== 'noise' && c.variant !== 'landmark_night') continue;
      if (today.filter(p => p.topic === c.topic).length >= CITIZEN_TOPIC_DAILY_CAP) continue;
      if (c.variant?.startsWith('praise_') && today.some(p => p.variant?.startsWith('praise_'))) continue;
      if (c.variant?.startsWith('new_')) {
        const builds = today.filter(p => p.variant?.startsWith('new_'));
        if (builds.length >= 2 || builds.some(p => p.variant === c.variant)) continue;
      }
    }
    const event = eventKey(c.key, c.locate, offset);
    if (event) {
      const after = tick - (c.cooldownTicks ?? CITIZEN_PLACE_COOLDOWN_TICKS);
      if ((view.citizenFeedHistory?.[event] ?? -Infinity) > after ||
          existing.some(p => p.tick > after && postEvent(p, offset) === event)) continue;
    }
    if (!c.verify(view)) continue;
    const post = composePost(view, tick, c);
    const conflict = existing.some(p => {
      if (post.topic !== p.topic) return false;
      // 升级为真正的突发时，不能被早先的普通服务抱怨压住。
      if (post.emergency && !p.emergency) return false;
      if (p.tick > tick - CITIZEN_TEXT_DEDUPE_TICKS && (post.text === p.text ||
          (post.templateId && p.templateId === post.templateId))) return true;
      if (p.tick <= tick - CITIZEN_PLACE_COOLDOWN_TICKS) return false;
      if (post.scope === 'city') return p.scope === 'city' && p.variant === post.variant;
      return p.locate && post.locate && p.locate.x === post.locate.x && p.locate.y === post.locate.y &&
        (p.roadLevel ?? 0) === (post.roadLevel ?? 0);
    });
    if (!conflict) eligible.push({ post, score: preference(c, hour, view) });
  }
  eligible.sort((a, b) => Number(!!b.post.emergency) - Number(!!a.post.emergency)
    || b.post.priority - a.post.priority || b.score - a.score);
  const first = eligible[0]?.post;
  if (!first) return existing;
  // 先处理突发，普通话题在第三、六个名额前凑足正反馈。没有真实好评时不硬凑。
  const usePositive = !first.emergency && regular.filter(p => isPositiveMood(p.mood)).length <
    Math.floor((regular.length + 1) / 3);
  const selected = (usePositive && eligible.find(({ post }) => isPositiveMood(post.mood))?.post) || first;
  const issue = initCitizenIssue(view, selected);
  return [issue ? { ...selected, issue } : selected, ...existing].slice(0, CITIZEN_FEED_MAX);
}

const VALID_MOODS: ReadonlySet<string> = new Set<CitizenMood>(['angry', 'annoyed', 'worried', 'happy', 'proud', 'neutral']);
const VALID_TOPICS: ReadonlySet<string> = new Set<CitizenTopic>([
  'traffic', 'parking', 'power', 'water', 'commute', 'health', 'education', 'safety', 'fire',
  'noise', 'pollution', 'leisure', 'life', 'accident', 'housing', 'jobs', 'weather',
]);

/** 保留历史，即便缩图裁掉了原地块也不再允许跳转到错误的位置。 */
export function shiftCitizenFeed(posts: CitizenPost[], delta: number, size: number): CitizenPost[] {
  const shift = (p: CitizenPost['locate'] | null) => p ? validPoint({ x: p.x + delta, y: p.y + delta }, size) : undefined;
  return posts.map(p => ({
    ...p, locate: shift(p.locate), author: { ...p.author, home: shift(p.author.home) ?? null },
    // 评论和点赞 ID 使用稳定坐标，只有可定位的住宅坐标需要平移。
    comments: p.comments?.map(c => ({ ...c, author: { ...c.author, home: shift(c.author.home) ?? null } })),
  }));
}

/** 日结快照在下一个午夜才会重算，和历史定位一起迁移，防止把旧数据套到别的住宅上。 */
export function resizeCitizenData(state: CitizenFeedView, size: number) {
  const delta = (size - state.gridSize) / 2;
  // 暂停中扩缩城也要能查看拥堵现状，保留同一坐标上独立的地面和高架路况。
  const roadStates: CitizenFeedView['roadStates'] = {};
  for (const [key, road] of Object.entries(state.roadStates ?? {})) {
    const [x, y, level] = key.split(',').map(Number);
    const p = validPoint({ x: x + delta, y: y + delta }, size);
    if (p && Number.isInteger(p.x) && Number.isInteger(p.y)) roadStates[`${p.x},${p.y}${level === 1 ? ',1' : ''}`] = road;
  }
  return {
    roadStates,
    citizenGridOffset: (state.citizenGridOffset ?? 0) + delta,
    citizenFeed: shiftCitizenFeed(state.citizenFeed ?? [], delta, size),
    satisfaction: (state.satisfaction ?? []).flatMap(s => {
      const [x, y] = String(s?.tileKey).split(',').map(Number);
      const p = validPoint({ x: x + delta, y: y + delta }, size);
      return p ? [{ ...s, tileKey: `${p.x},${p.y}` }] : [];
    }),
    devQueue: (state.devQueue ?? []).flatMap(app => {
      const p = validPoint({ x: app?.tileX + delta, y: app?.tileY + delta }, size);
      return p && Number.isInteger(p.x) && Number.isInteger(p.y) ? [{ ...app, tileX: p.x, tileY: p.y }] : [];
    }),
  };
}

export function normalizeCitizenFeed(raw: unknown, tick = Infinity, size = Infinity, limit = CITIZEN_FEED_MAX, offset = 0): CitizenPost[] {
  if (!Array.isArray(raw)) return [];
  const out: CitizenPost[] = [];
  const ids = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Partial<CitizenPost>;
    if (typeof p.id !== 'string' || !p.id || ids.has(p.id) || typeof p.text !== 'string' || !p.text.trim()) continue;
    if (typeof p.tick !== 'number' || !Number.isSafeInteger(p.tick) || p.tick < 0 || p.tick > tick) continue;
    if (typeof p.topic !== 'string' || !VALID_TOPICS.has(p.topic)) continue;
    ids.add(p.id);
    const authorName = typeof p.author?.name === 'string' ? p.author.name.trim() : '';
    const post: CitizenPost = {
      id: p.id,
      tick: p.tick,
      author: {
        name: authorName || '市民',
        job: typeof p.author?.job === 'string' ? p.author.job : '',
        home: authorName ? validPoint(p.author?.home, size) ?? null : null,
      },
      mood: p.mood && VALID_MOODS.has(p.mood) ? p.mood : 'neutral',
      topic: p.topic,
      text: p.text,
      textEn: typeof p.textEn === 'string' ? p.textEn.slice(0, 512) : undefined,
      issue: normalizeCitizenIssue(p.issue, tick, p.tick),
      scope: p.scope === 'site' || p.scope === 'reference' || p.scope === 'city' ? p.scope : undefined,
      emergency: p.emergency === true && p.priority === 3 ? true : undefined,
      placeName: typeof p.placeName === 'string' ? p.placeName.trim().slice(0, 64) : undefined,
      roadLevel: p.scope !== 'city' && (p.roadLevel === 0 || isDeckLevel(p.roadLevel))
        ? p.roadLevel : undefined,
      hashtag: typeof p.hashtag === 'string' ? p.hashtag : '',
      likes: typeof p.likes === 'number' && Number.isFinite(p.likes) ? Math.max(0, Math.round(p.likes)) : 0,
      locate: p.scope === 'city' ? undefined : validPoint(p.locate, size),
      priority: p.priority === 1 || p.priority === 2 || p.priority === 3 ? p.priority : 2,
      templateId: typeof p.templateId === 'string' ? p.templateId : undefined,
      variant: typeof p.variant === 'string' ? p.variant : undefined,
    };
    post.comments = normalizeCitizenComments(p.comments, post, tick, size, offset);
    out.push(post);
  }
  return out.sort((a, b) => b.tick - a.tick).slice(0, Math.max(0, limit));
}
