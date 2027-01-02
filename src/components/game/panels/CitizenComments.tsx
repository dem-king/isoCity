'use client';

import { useId, useState } from 'react';
import { Check, ChevronDown, CornerDownRight, Flame, Heart, MessagesSquare, Reply } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { CitizenPortrait } from '@/components/game/panels/CitizenArtwork';
import { formatPostTime, REPLIES } from '@/components/game/panels/citizenLabels';
import { namedArea, personaForTile, stableTileKey } from '@/games/isocity/feedback/names';
import { isHotPost } from '@/games/isocity/feedback/discussion';
import type { CitizenNote, MayorReply } from '@/games/isocity/feedback/notebook';
import type { CitizenComment, CitizenPost } from '@/games/isocity/feedback/types';

const ROLES = {
  neighbor: ['邻里', 'Neighbor', 'bg-sky-400/10 text-sky-200'],
  commuter: ['同路人', 'Commuter', 'bg-indigo-400/15 text-indigo-200'],
  resident: ['市民', 'Resident', 'bg-slate-400/10 text-slate-300'],
  author: ['原作者', 'Author', 'bg-amber-400/10 text-amber-200'],
  followUp: ['回访', 'Follow-up', 'bg-teal-400/10 text-teal-200'],
};
const PAGE_SIZE = 3;

interface ReplyChoicesProps {
  en: boolean;
  locked: boolean;
  name?: string;
  reply?: MayorReply;
  onReply: (reply: MayorReply | 'withdraw') => void;
}

export function MayorReplyChoices({ en, locked, name, reply, onReply }: ReplyChoicesProps) {
  return (
    <div className="mb-2 rounded-lg bg-slate-950/45 p-2 text-left text-xs leading-5 text-slate-200">
      {name && <p className="break-words px-2 text-sky-300">{en ? 'Reply to ' : '回复 '}@{name}</p>}
      <p className="px-2 py-1 text-[11px] text-slate-400">
        {en ? 'Replies stay on this device and do not affect city services.' : '回复仅记录在本机，不改变城市服务。'}
      </p>
      {(Object.keys(REPLIES) as MayorReply[]).map(option => (
        <button type="button" key={option} data-reply-option={option} aria-pressed={reply === option} disabled={locked}
          className="flex w-full items-center gap-1 rounded-md px-2 py-2 text-left hover:bg-white/10 disabled:opacity-40 aria-pressed:bg-sky-400/10 aria-pressed:text-sky-200"
          onClick={() => onReply(option)}>
          {reply === option && <Check size={14} className="shrink-0" />}{REPLIES[option][Number(en)]}
        </button>
      ))}
      {reply && <button type="button" data-reply-option="withdraw" className="px-2 py-2 text-rose-300 hover:underline"
        onClick={() => onReply('withdraw')}>{en ? 'Withdraw reply' : '撤回回复'}</button>}
    </div>
  );
}

interface CommentsProps {
  post: CitizenPost;
  note?: CitizenNote;
  en: boolean;
  locked: boolean;
  open: boolean;
  limit?: number;
  revealCommentId?: string;
  onChange: (open: boolean, limit?: number) => void;
  replyTarget?: string;
  onSelectReply: (id?: string) => void;
}

function portraitSeed({ author }: CitizenComment, offset: number) {
  return author.home ? stableTileKey(author.home.x, author.home.y, offset) : author.name;
}

export function CitizenComments(props: CommentsProps) {
  const { post, en, open, onChange, note } = props;
  const { state: { citizenGridOffset = 0 } } = useGame();
  const id = useId();
  const comments = post.comments ?? [];
  const count = comments.length;
  const label = en
    ? `${open ? 'Hide' : 'Show'} discussion (${count} ${count === 1 ? 'comment' : 'comments'})`
    : `${open ? '收起' : '展开'}讨论（${count} 条评论）`;
  const replied = note?.commentActions?.some(action => action.reply);
  return (
    <div className="mb-1 mt-1 rounded-xl bg-slate-950/30">
      <button type="button" data-comments-toggle="" aria-expanded={open} aria-label={label}
        aria-controls={open ? id : undefined} onClick={() => onChange(!open)}
        className="flex min-h-10 w-full items-center gap-2 rounded-xl px-2.5 text-xs text-sky-200 hover:bg-sky-300/5 aria-expanded:text-sky-300">
        <MessagesSquare size={15} />
        <span className="font-medium tabular-nums">{en ? 'Discussion' : '讨论'} · {count}</span>
        {isHotPost(post) && <span className="flex items-center gap-0.5 text-[11px] text-orange-300">
          <Flame size={13} className="fill-orange-400/25" />{en ? 'Hot' : '热议'}
        </span>}
        {replied && <span className="text-[11px] text-teal-300">{en ? 'Replied' : '已回复'}</span>}
        <span className="ml-auto flex -space-x-1.5" aria-hidden="true">
          {comments.slice(0, 3).map(c => (
            <span key={c.id} className="rounded-full ring-2 ring-[#141b26] max-[365px]:[&:nth-child(n+2)]:hidden [&>svg]:size-5">
              <CitizenPortrait seed={portraitSeed(c, citizenGridOffset)} mood={c.mood} />
            </span>
          ))}
        </span>
        <ChevronDown size={15} className={open ? 'rotate-180' : ''} />
      </button>
      {open && <div id={id} className="border-t border-white/[.06] px-2.5">
        <Thread key={props.revealCommentId} {...props} comments={comments} />
      </div>}
    </div>
  );
}

function Thread({ comments, post, note, en, locked, replyTarget, onSelectReply, revealCommentId, limit: savedLimit, onChange }: CommentsProps & { comments: CitizenComment[] }) {
  const { state, interactWithPost } = useGame();
  const { tick, citizenGridOffset = 0 } = state;
  const actions = new Map(note?.commentActions?.map(a => [a.commentId, a]));
  // 展开时看得到自己回复过的评论。其余新评论等玩家主动加载，点赞不会重新排序。
  const [initialLimit] = useState(() => Math.max(Math.min(PAGE_SIZE, comments.length),
    1 + comments.findLastIndex(c => c.id === revealCommentId || !!actions.get(c.id)?.reply)));
  const limit = Math.max(initialLimit, savedLimit ?? 0);
  const remaining = comments.length - limit;
  const authors = new Map(comments.map(c => [c.id, c.author.name]));
  const lang = Number(en);
  if (!comments.length) return <p className="py-3 text-center text-xs text-slate-400">{en ? 'No comments yet.' : '还没有市民评论。'}</p>;
  return (
    <>
      <ol aria-label={en ? 'Citizen comments' : '市民评论'} className="divide-y divide-white/[.06]">
        {comments.slice(0, limit).map(c => {
          const action = actions.get(c.id);
          const previous = c.replyTo && authors.get(c.replyTo);
          const role = ROLES[c.role];
          const target = c.author.name;
          const address = namedArea(state, c.author.home, true);
          const replying = replyTarget === c.id;
          const like = action?.liked ? (en ? 'Unlike comment' : '取消评论点赞') : (en ? 'Like comment' : '点赞评论');
          const reply = action?.reply ? (en ? 'Edit reply' : '修改评论回复') : (en ? 'Reply to comment' : '回复评论');
          const supporters = c.likedBy?.slice(0, 3).map(key => personaForTile(key).name).join(en ? ', ' : '、');
          return (
            <li key={c.id} data-comment-id={c.id} data-reply-to={c.replyTo} data-comment-match={revealCommentId === c.id || undefined}
              className={`pt-3 ${revealCommentId === c.id ? 'rounded-md bg-sky-400/[.08] ring-2 ring-sky-300/15' : ''}`}>
              <div className={previous ? 'ml-3 border-l-2 border-sky-300/20 pl-2 sm:ml-5 sm:pl-3' : ''}>
                <div className="flex items-start gap-2">
                  <span className="shrink-0 [&>svg]:size-7">
                    <CitizenPortrait seed={portraitSeed(c, citizenGridOffset)} mood={c.mood} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-h-6 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="truncate text-[13px] font-semibold text-slate-100">{target}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] ${role[2]}`}>{role[lang]}</span>
                      {address && <span className="truncate text-[11px] text-slate-400" title={address}>{address}</span>}
                      <span className="ml-auto text-[11px] text-slate-400">{formatPostTime(c.tick, tick, en)}</span>
                    </div>
                    <p className="mt-1 break-words text-[13px] leading-[1.65] text-slate-200">
                      {previous && <span className="mr-1.5 text-sky-300">
                        <CornerDownRight className="mr-1 inline" size={12} />@{previous}
                      </span>}
                      {(en && c.textEn) || c.text}
                    </p>
                    {action?.reply && <div data-mayor-reply={action.reply}
                      className="mt-2 break-words rounded-lg bg-sky-400/[.08] px-2 py-1.5 text-xs leading-5 text-slate-200">
                      <p className="flex flex-wrap justify-between gap-x-1 text-[11px] text-sky-300">
                        <span>{en ? 'Mayor' : '市长回复'} @{target}</span>
                        {action.replyTick !== undefined && <span className="text-slate-400">{formatPostTime(action.replyTick, tick, en)}</span>}
                      </p>
                      {REPLIES[action.reply][lang]}
                    </div>}
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <button type="button" data-comment-like="" aria-label={like} aria-pressed={!!action?.liked}
                        title={supporters ? (en ? 'Liked by ' : '点赞市民 · ') + supporters : like}
                        className="flex h-9 items-center gap-1.5 rounded px-1 tabular-nums hover:text-white disabled:opacity-40 aria-pressed:text-rose-300"
                        disabled={locked} onClick={() => interactWithPost(post, { commentId: c.id, action: 'liked' })}>
                        <Heart size={14} className={action?.liked ? 'fill-current' : ''} />{c.likes + Number(!!action?.liked)}
                      </button>
                      <button type="button" data-comment-reply="" aria-label={reply} aria-expanded={replying} disabled={locked}
                        className="flex h-9 items-center gap-1 rounded px-1 hover:text-sky-200 disabled:opacity-40 aria-expanded:text-sky-300"
                        onClick={() => onSelectReply(replying ? undefined : c.id)}>
                        <Reply size={14} />{action?.reply ? (en ? 'Edit' : '修改') : (en ? 'Reply' : '回复')}
                      </button>
                    </div>
                  </div>
                </div>
                {replying && <MayorReplyChoices name={target} reply={action?.reply} locked={locked} en={en}
                  onReply={value => {
                    interactWithPost(post, { commentId: c.id, action: value });
                    onSelectReply(undefined);
                  }} />}
              </div>
            </li>
          );
        })}
      </ol>
      {remaining > 0 && <button type="button" data-more-comments=""
        className="flex min-h-10 w-full items-center justify-center gap-1 border-t border-white/[.06] text-xs text-sky-300 hover:text-sky-100"
        onClick={() => onChange(true, Math.min(limit + PAGE_SIZE, comments.length))}>
        {limit === 0 ? (en ? 'Show new comments' : '查看新评论')
          : en ? `Show more (${remaining} left)` : `展开更多评论（还剩 ${remaining} 条）`}<ChevronDown size={14} />
      </button>}
    </>
  );
}
