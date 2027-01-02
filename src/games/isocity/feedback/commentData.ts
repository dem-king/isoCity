/** 历史评论只依赖存档中的快照。住户可能已经搬走，不能用当前网格重建姓名或点赞。 */
import { TICK_MINUTES } from '@/games/isocity/config/realism';
import { isStableTileKey, stableTileKey, validPoint } from '@/games/isocity/feedback/names';
import {
  COMMENT_LIKE_LIMIT, commentLimit, type CitizenComment, type CitizenPost,
} from '@/games/isocity/feedback/types';

const HOUR = 60 / TICK_MINUTES;
const voices = new Set(['helpful', 'skeptical', 'humorous', 'supportive', 'curious']);
const roles = new Set(['neighbor', 'commuter', 'resident', 'author', 'followUp']);
const moods = new Set(['angry', 'annoyed', 'worried', 'happy', 'proud', 'neutral']);
type Author = CitizenPost['author'];

function validString(value: unknown, limit: number): value is string {
  return typeof value === 'string' && value.length <= limit && !!value.trim();
}

function authorSnapshot(raw: Author | undefined, size: number): Author | undefined {
  if (!raw || !validString(raw.name, 64) || typeof raw.job !== 'string' || raw.job.length > 64) return;
  const { name, job, home } = raw;
  if (home === null) return { name, job, home: null };
  const pos = validPoint(home, size);
  if (pos) return { name, job, home: pos };
}

function sameResident(a: Author, b: Author) {
  if (a.home && b.home) return a.home.x === b.home.x && a.home.y === b.home.y;
  // 同一地址在一次裁剪中会同时消失，留下的姓名用于关联历史对话。
  return !a.home && !b.home && a.name === b.name;
}

function likesFor(raw: unknown, author: Author, offset: number): string[] {
  const keys = new Set<string>();
  if (!Array.isArray(raw)) return [];
  const own = author.home && stableTileKey(author.home.x, author.home.y, offset);
  for (const key of raw) {
    if (keys.size >= COMMENT_LIKE_LIMIT) break;
    if (typeof key === 'string' && key !== own && isStableTileKey(key)) keys.add(key);
  }
  return [...keys];
}

/** 按发生时间恢复。只有已通过校验且时间更早的同帖评论才能作父节点。 */
export function normalizeCitizenComments(
  raw: unknown, post: CitizenPost, tick: number, size: number, offset = 0,
): CitizenComment[] | undefined {
  if (!Array.isArray(raw) || !raw.length) return;
  const limit = commentLimit(post);
  const items = (raw as CitizenComment[]).filter(c => c && Number.isSafeInteger(c.tick) &&
    c.tick > post.tick && c.tick <= tick && c.tick % HOUR === 0).sort((a, b) => a.tick - b.tick);
  const comments: CitizenComment[] = [];
  const byId = new Map<string, CitizenComment>();
  for (const c of items) {
    if (comments.length >= limit) break;
    if (!validString(c.id, 256) || byId.has(c.id) || c.id === post.id || comments.at(-1)?.tick === c.tick ||
        !voices.has(c.voice) || !roles.has(c.role) || !moods.has(c.mood) ||
        !validString(c.text, 512) || !validString(c.textEn, 512)) continue;
    if (comments.some(a => a.text === c.text || a.textEn === c.textEn)) continue;
    const author = authorSnapshot(c.author, size);
    if (!author) continue;
    if (c.replyTo !== undefined) {
      const parent = byId.get(c.replyTo);
      if (!parent || parent.tick >= c.tick || sameResident(parent.author, author)) continue;
    }
    if (c.role === 'author') {
      if (!c.replyTo || !sameResident(post.author, author) || post.author.name !== author.name) continue;
    } else if (sameResident(post.author, author)) continue;
    const previous = comments.filter(a => sameResident(a.author, author));
    if (c.role === 'followUp') {
      const at = post.issue?.followUpTick;
      if (at === undefined || c.tick <= at || !previous.length || comments.some(a => a.role === 'followUp')) continue;
    } else if (previous.filter(a => a.role !== 'followUp').length >= 2) continue;
    const likedBy = likesFor(c.likedBy, author, offset);
    const comment: CitizenComment = {
      id: c.id, tick: c.tick, author, mood: c.mood, voice: c.voice, role: c.role, text: c.text, textEn: c.textEn,
      likes: likedBy.length, likedBy, replyTo: c.replyTo,
    };
    byId.set(comment.id, comment);
    comments.push(comment);
  }
  return comments.length ? comments : undefined;
}
