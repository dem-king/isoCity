/** 按游戏整点推进评论。使用与发帖相同的住宅索引，不取用模拟随机数。 */
import { TICKS_PER_DAY, TICK_MINUTES } from '@/games/isocity/config/realism';
import { districtsAt } from '@/games/isocity/districts';
import { composeComment } from '@/games/isocity/feedback/commentText';
import { occupiedHomes } from '@/games/isocity/feedback/detect';
import type { Tile } from '@/games/isocity/types/game';
import { issueStatus } from '@/games/isocity/feedback/issues';
import { favorsTopic, hash01, personaForTile, stableTileKey } from '@/games/isocity/feedback/names';
import {
  COMMENT_LIKE_LIMIT, commentLimit, type CitizenComment, type CitizenFeedView, type CitizenPost,
} from '@/games/isocity/feedback/types';

const HOUR = 60 / TICK_MINUTES;
const WINDOW = TICKS_PER_DAY * 2;
const NEARBY = 10;
type Home = { x: number; y: number; key: string; tile: Tile };
type Evidence = Parameters<typeof composeComment>[1]['evidence'];
type Speaker = { home: Home; role: CitizenComment['role']; evidence?: Evidence };

function keyOf(view: CitizenFeedView, author: CitizenPost['author']) {
  return author.home && stableTileKey(author.home.x, author.home.y, view.citizenGridOffset);
}

function activeHomes(view: CitizenFeedView): Home[] {
  const homes: Home[] = [];
  for (const tile of occupiedHomes(view)) {
    const { x, y } = tile;
    homes.push({ x, y, tile, key: stableTileKey(x, y, view.citizenGridOffset) });
  }
  return homes;
}

/** 只采用已经出发的客运行程，返程以目的住宅识别住户。高架与地面不混用。 */
function journeys(view: CitizenFeedView, post: CitizenPost) {
  const routes = new Map<string, Evidence>();
  if (view.realism?.features?.traffic === false || !(post.topic === 'traffic' || post.topic === 'commute' ||
      post.variant === 'journey' || post.variant === 'trips_transit' || post.variant === 'trips_car')) return routes;
  const site = post.topic === 'traffic' && !post.variant && post.scope === 'site' && post.roadLevel !== undefined
    ? post.locate : undefined;
  for (const trip of view.trips ?? []) {
    if (!trip || trip.freight || trip.destType === 'freight' || !((trip.weight ?? 1) > 0) ||
        !Number.isSafeInteger(trip.departTick) || trip.departTick > view.tick || (trip.arriveTick ?? Infinity) <= view.tick) continue;
    const home = trip.destType === 'home'
      ? stableTileKey(trip.destX, trip.destY, view.citizenGridOffset)
      : stableTileKey(trip.originX, trip.originY, view.citizenGridOffset);
    if (site && trip.mode === 'car' && trip.path?.some(p => p.x === site.x && p.y === site.y && (p.level ?? 0) === post.roadLevel)) {
      routes.set(home, 'sameRoad');
    } else if (trip.mode === 'transit' && !routes.has(home)) routes.set(home, 'transit');
  }
  return routes;
}

function localEvidence(view: CitizenFeedView, post: CitizenPost, home: Home): Evidence {
  const tile = home.tile;
  const features = view.realism?.features;
  if (post.topic === 'power' && features?.utilities !== false && tile.building.powered === false) return 'power';
  if (post.topic === 'water' && features?.utilities !== false && tile.building.watered === false) return 'water';
  if (post.topic === 'pollution' && features?.environment !== false && tile.pollution > 30) return 'pollution';
  if (post.topic === 'noise' && features?.environment !== false && (tile.sim?.noise ?? 0) > 40) return 'noise';
}

function selectSpeaker(
  view: CitizenFeedView, post: CitizenPost, homes: Home[], busy: Set<string>, seed: string,
  parent: CitizenComment | undefined, revisit: boolean,
): Speaker | undefined {
  const original = keyOf(view, post.author);
  const target = parent && keyOf(view, parent.author);
  const site = post.scope === 'site' && post.locate ? post.locate : post.author.home;
  const community = site && districtsAt(view, site.x, site.y).community;
  const used = post.comments ?? [];
  const participants = new Map<string, number>();
  for (const c of used) {
    const key = keyOf(view, c.author);
    if (key) participants.set(key, (participants.get(key) ?? 0) + 1);
  }
  const replyAsAuthor = parent && target !== original && hash01('author:' + seed) < 0.38;
  const routes = !parent && !revisit ? journeys(view, post) : undefined;
  let best: Speaker | undefined;
  let high = -Infinity;
  for (const home of homes) {
    const { key } = home;
    if (key === target || busy.has(key)) continue;
    const prior = participants.get(key) ?? 0;
    const author = key === original;
    if (revisit) {
      if (!prior || author) continue;
    } else if (prior >= 2 || (author && !parent)) continue;
    const distance = site ? Math.abs(site.x - home.x) + Math.abs(site.y - home.y) : Infinity;
    // 同小区的住户更可能参与讨论，实际受影响或经过现场的住户仍有更高权重。
    const sameCommunity = community && districtsAt(view, home.x, home.y).community?.id === community.id;
    const evidence = parent || revisit ? undefined : routes?.get(key) ?? localEvidence(view, post, home);
    const relevance = evidence === 'sameRoad' ? 70 : evidence && evidence !== 'transit' ? 45 : evidence ? 8 : 0;
    const score = hash01(seed + key) * 12 + Math.max(0, NEARBY - distance) * 2 + relevance + (sameCommunity ? 15 : 0) +
      (favorsTopic(key, post.topic) ? 5 : 0) + (author ? replyAsAuthor ? 80 : -25 : 0) - 30 * prior;
    if (score <= high) continue;
    const name = personaForTile(key).name;
    if ((!author && name === post.author.name) || name === parent?.author.name ||
        used.some(c => c.author.name === name && keyOf(view, c.author) !== key)) continue;
    high = score;
    const role = revisit ? 'followUp' : author ? 'author' : evidence === 'sameRoad' ? 'commuter'
      : sameCommunity || distance <= NEARBY ? 'neighbor' : 'resident';
    best = { home, role, evidence };
  }
  return best;
}

function due(view: CitizenFeedView, post: CitizenPost): 'comment' | 'followUp' | undefined {
  const { tick } = view;
  const used = post.comments ?? [];
  const last = used.at(-1)?.tick ?? post.tick;
  const limit = commentLimit(post);
  if (tick <= last || used.length >= limit || post.issue?.retired || !post.author.home) return;
  const since = post.issue?.followUpTick;
  if (since !== undefined && used.length && tick > since && tick - since <= TICKS_PER_DAY &&
      !used.some(c => c.role === 'followUp') && issueStatus(view, post) === 'resolved') return 'followUp';
  if (tick - post.tick > WINDOW || since !== undefined) return;
  // 有待复查指标时为参与过讨论的居民留一席。每篇普通帖可以自然地无人评论。
  const interest = hash01('interest:' + post.id);
  const goal = limit === 15 ? 7 + Math.floor(interest * 9) : Math.floor(interest * 7);
  if (used.length >= Math.min(goal, limit - Number(!!post.issue))) return;
  const hour = (tick % TICKS_PER_DAY) / HOUR;
  if (!post.emergency && hour < 6 && hash01('quiet:' + post.id + tick) < 0.9) return;
  const gap = !used.length || limit === 15 ? 1 : 1 + Math.floor(hash01('gap:' + post.id + used.length) * 3);
  if (tick - last >= gap * HOUR) return 'comment';
}

function nextComment(view: CitizenFeedView, post: CitizenPost, homes: Home[], busy: Set<string>, revisit: boolean) {
  const used = post.comments ?? [];
  const seed = post.id + ':' + view.tick;
  const answered = new Set(used.map(c => c.replyTo));
  const unanswered = used.filter(c => !c.replyTo && !answered.has(c.id));
  const respond = !revisit && used.length && (used.length === 1 || hash01('reply:' + seed) < 0.56);
  const parent = respond ? unanswered.at(-1) ?? used.at(-1) : undefined;
  const speaker = selectSpeaker(view, post, homes, busy, seed, parent, revisit);
  if (!speaker) return;
  const { home, role, evidence } = speaker;
  const line = composeComment(post, { homeKey: home.key, seed, parent, role, evidence, used });
  if (!line) return;
  const { x, y } = home;
  const author = role === 'author' ? post.author : { home: { x, y }, ...personaForTile(home.key, home.tile.building.level) };
  busy.add(home.key);
  const comment: CitizenComment = {
    id: 'c:' + view.tick + ':' + home.key, tick: view.tick, author, role, ...line,
    replyTo: parent?.id, likes: 0, likedBy: [],
  };
  return comment;
}

/** 每小时由一个真实住址对一条旧评论表态。固定抽样，重复运行同一整点不会重复记赞。 */
function likeComment(view: CitizenFeedView, post: CitizenPost, homes: Home[], comments: CitizenComment[]) {
  const seed = post.id + ':heart:' + view.tick;
  if (homes.length < 2 || !comments.length || hash01(seed) > 0.48) return comments;
  const index = Math.floor(hash01(seed + ':which') * comments.length);
  const c = comments[index];
  const liker = homes[Math.floor(hash01(seed + ':who') * homes.length)].key;
  if (c.tick >= view.tick || c.likes >= COMMENT_LIKE_LIMIT || keyOf(view, c.author) === liker || c.likedBy?.includes(liker)) return comments;
  const updated = comments.slice();
  const likedBy = [...(c.likedBy ?? []), liker];
  updated[index] = { ...c, likedBy, likes: likedBy.length };
  return updated;
}

export function advanceCitizenComments(view: CitizenFeedView, posts = view.citizenFeed ?? []): CitizenPost[] {
  if (!Number.isSafeInteger(view.tick) || view.tick % HOUR !== 0 || !posts.length) return posts;
  const busy = new Set<string>();
  for (const post of posts) {
    const last = post.comments?.at(-1);
    const key = last?.tick === view.tick && keyOf(view, last.author);
    if (key) busy.add(key);
  }
  let homes: Home[] | undefined;
  let next = posts;
  for (const [index, post] of posts.entries()) {
    if (post.tick >= view.tick || post.comments?.at(-1)?.tick === view.tick || post.issue?.retired) continue;
    const event = due(view, post);
    const recent = view.tick - post.tick <= WINDOW;
    if (!event && (!recent || !post.comments?.length)) continue;
    homes ??= activeHomes(view);
    if (homes.length < 2) break;
    const used = post.comments ?? [];
    const addition = event && nextComment(view, post, homes, busy, event === 'followUp');
    let comments = recent ? likeComment(view, post, homes, used) : used;
    if (addition) comments = [...comments, addition];
    if (comments === used) continue;
    if (next === posts) next = posts.slice();
    next[index] = { ...post, comments };
  }
  return next;
}
