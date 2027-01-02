import { TICK_MINUTES } from '@/games/isocity/config/realism';
import { normalizeCitizenFeed, shiftCitizenFeed } from '@/games/isocity/feedback';
import { advanceCitizenComments } from '@/games/isocity/feedback/comments';
import { advanceCitizenIssues } from '@/games/isocity/feedback/issues';
import type { CitizenPost } from '@/games/isocity/feedback/types';
import type { GameState } from '@/games/isocity/types/game';

export type MayorReply = 'received' | 'checking' | 'thanks';
export interface CitizenCommentAction {
  commentId: string;
  liked?: boolean;
  reply?: MayorReply;
  replyTick?: number;
}
export interface CitizenNote {
  post: CitizenPost;
  liked?: boolean;
  bookmarked?: boolean;
  tracking?: boolean;
  reply?: MayorReply;
  replyTick?: number;
  commentActions?: CitizenCommentAction[];
}
export type CitizenNotebook = CitizenNote[];
type CommentAction = 'liked' | MayorReply | 'withdraw';
export type MayorAction = 'bookmarked' | 'tracking' | CommentAction | { commentId: string; action: CommentAction };
export const NOTEBOOK_LIMIT = 80;

function kept(note: CitizenNote) {
  return !!(note.tracking || note.reply || note.bookmarked || note.commentActions?.some(a => a.reply));
}

export function notebookFull(notes: CitizenNotebook) {
  return notes.length >= NOTEBOOK_LIMIT && notes.every(kept);
}

function validReply(reply: unknown): reply is MayorReply {
  return reply === 'received' || reply === 'checking' || reply === 'thanks';
}

/** 只修改新建的笔记副本。市长的点赞和留言不写入居民评论，也不覆盖原帖上的操作。 */
function updateComment(note: CitizenNote, commentId: string, action: CommentAction, tick: number) {
  const comment = note.post.comments?.find(c => c.id === commentId);
  if (!comment || comment.tick <= note.post.tick || comment.tick > tick) return false;
  const actions = note.commentActions ?? [];
  const previous = actions.find(a => a.commentId === commentId);
  const updated: CitizenCommentAction = { ...previous, commentId };
  if (action === 'liked') {
    updated.liked = !updated.liked;
  } else if (action === 'withdraw' && previous?.reply) {
    delete updated.reply;
    delete updated.replyTick;
  } else if (validReply(action)) {
    updated.reply = action;
    updated.replyTick = tick;
  } else return false;
  const next = actions.filter(a => a !== previous);
  if (updated.liked || updated.reply) next.unshift(updated);
  if (next.length) note.commentActions = next;
  else delete note.commentActions;
  return true;
}

/** 仅点赞的记录最先淘汰。收藏、追踪和市长留言必须由玩家主动移除。 */
export function applyMayorAction(state: GameState, post: CitizenPost, action: MayorAction): GameState {
  const notes = state.citizenNotebook ?? [];
  if (post.tick > state.tick) return state;
  const previous = notes.find(n => n.post.id === post.id);
  if (!previous && notebookFull(notes)) return state;
  const latest = state.citizenFeed.find(p => p.id === post.id) ?? previous?.post ?? post;
  if (action === 'tracking' && !previous?.tracking && (!latest.issue || latest.issue.retired)) return state;
  if (action === 'withdraw' && !previous?.reply) return state;
  const note: CitizenNote = { ...previous, post: latest };
  if (typeof action === 'object') {
    if (!action || !updateComment(note, action.commentId, action.action, state.tick)) return state;
  } else if (action === 'liked' || action === 'tracking' || action === 'bookmarked') {
    note[action] = !note[action];
  } else if (action === 'withdraw') {
    delete note.reply;
    delete note.replyTick;
  } else if (validReply(action)) {
    note.reply = action;
    note.replyTick = state.tick;
  } else return state;
  const next = notes.filter(n => n !== previous);
  if (next.length >= NOTEBOOK_LIMIT) next.splice(next.findLastIndex(n => !kept(n)), 1);
  if (note.liked || note.commentActions?.length || kept(note)) next.unshift(note);
  return { ...state, citizenNotebook: next };
}

function normalizeCommentActions(raw: unknown, post: CitizenPost, tick: number): CitizenCommentAction[] | undefined {
  if (!Array.isArray(raw) || !post.comments?.length) return;
  const pending = new Map(post.comments.map(c => [c.id, c.tick]));
  const actions: CitizenCommentAction[] = [];
  for (const a of raw) {
    if (!pending.size) break;
    const written = pending.get(a?.commentId);
    if (written === undefined) continue;
    const action: CitizenCommentAction = { commentId: a.commentId };
    if (a.liked === true) action.liked = true;
    if (validReply(a.reply) && Number.isSafeInteger(a.replyTick) && a.replyTick >= written && a.replyTick <= tick) {
      action.reply = a.reply;
      action.replyTick = a.replyTick;
    }
    if (!action.liked && !action.reply) continue;
    pending.delete(action.commentId);
    actions.push(action);
  }
  return actions.length ? actions : undefined;
}

export function normalizeCitizenNotebook(raw: unknown, tick = Infinity, gridSize = Infinity, offset = 0): CitizenNotebook {
  if (!Array.isArray(raw)) return [];
  const notes: CitizenNotebook = [];
  const used = new Set<string>();
  for (const n of raw) {
    if (notes.length === NOTEBOOK_LIMIT) break;
    if (!n?.post || used.has(n.post.id)) continue;
    const [post] = normalizeCitizenFeed([n.post], tick, gridSize, 1, offset);
    if (!post) continue;
    const note: CitizenNote = { post, liked: n.liked === true, bookmarked: n.bookmarked === true, tracking: n.tracking === true && !!post.issue };
    if (validReply(n.reply) &&
        Number.isSafeInteger(n.replyTick) && n.replyTick >= post.tick && n.replyTick <= tick) {
      note.reply = n.reply;
      note.replyTick = n.replyTick;
    }
    note.commentActions = normalizeCommentActions(n.commentActions, post, tick);
    if (!kept(note) && !note.liked && !note.commentActions?.length) continue;
    used.add(post.id);
    notes.push(note);
  }
  return notes;
}

export function resizeCitizenNotebook(state: GameState, size: number): CitizenNotebook | undefined {
  const notes = state.citizenNotebook;
  if (!notes?.length) return notes;
  const moved = shiftCitizenFeed(notes.map(n => n.post), (size - state.gridSize) / 2, size);
  return notes.map((n, i) => ({ ...n, post: moved[i] }));
}

/** 已移出最近动态的原帖也要继续回访。仍在列表里的帖子复用同一轮观测，避免重复计时。 */
export function updateCitizenNotebook(state: GameState, residentKeys?: string[]): GameState {
  const notes = state.citizenNotebook;
  if (!notes?.length || state.tick % (60 / TICK_MINUTES) !== 0) return state;
  const current = new Map(state.citizenFeed.map(p => [p.id, p]));
  const archive = notes.filter(n => kept(n) && !current.has(n.post.id)).map(n => n.post);
  if (archive.length) {
    const view = { ...state, residentKeys, citizenFeed: archive };
    const checked = advanceCitizenIssues(view);
    // 同一位市民每个整点只发言一次。在最新列表刚发过言的住户也要占用本轮名额。
    const spoken = state.citizenFeed.filter(p => p.comments?.at(-1)?.tick === state.tick);
    const updated = advanceCitizenComments(view, [...spoken, ...checked]);
    for (const post of updated) current.set(post.id, post);
  }
  let changed = false;
  const next = notes.map(note => {
    const post = current.get(note.post.id);
    if (!post || post === note.post) return note;
    changed = true;
    return { ...note, post };
  });
  return changed ? { ...state, citizenNotebook: next } : state;
}
