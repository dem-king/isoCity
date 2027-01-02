'use client';

import { useState } from 'react';
import { Bookmark, Check, ChevronDown, Ellipsis, EyeOff, Heart, Layers, MapPin, MessageCircle, Plus, Radar } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { citizenLayer, hasCitizenLocation, isCitizenSite } from '@/components/game/citizenMap';
import { formatCoordinates } from '@/components/game/formatCoordinates';
import { CitizenPortrait } from '@/components/game/panels/CitizenArtwork';
import { CitizenComments, MayorReplyChoices } from '@/components/game/panels/CitizenComments';
import { district, formatPostTime, homeKey, jobLabel, REPLIES, TOPICS } from '@/components/game/panels/citizenLabels';
import { toggleCitizenFollow } from '@/components/game/panels/citizenFeedStore';
import { followUpText, issueDetails, issueStatus } from '@/games/isocity/feedback/issues';
import type { CitizenNote } from '@/games/isocity/feedback/notebook';
import type { CitizenPost, CitizenTopic } from '@/games/isocity/feedback/types';

const MOODS = {
  angry: ['生气', 'Angry', 'text-rose-300'], annoyed: ['不满', 'Upset', 'text-amber-300'],
  worried: ['担忧', 'Worried', 'text-orange-300'], happy: ['满意', 'Happy', 'text-teal-300'],
  proud: ['自豪', 'Proud', 'text-emerald-300'], neutral: ['日常', 'Daily', 'text-sky-300'],
};
const STATUS = {
  open: ['待改善', 'Open', 'text-orange-200'], improving: ['改善中', 'Improving', 'text-sky-200'],
  resolved: ['已缓解', 'Resolved', 'text-teal-300'], unknown: ['暂无数据', 'No data', 'text-slate-400'],
};

interface CardProps {
  post: CitizenPost;
  note?: CitizenNote;
  en: boolean;
  status: ReturnType<typeof issueStatus>;
  unread: boolean;
  atLimit: boolean;
  locked: boolean;
  followed: boolean;
  ignored: boolean;
  highlight: boolean;
  commentsOpen: boolean;
  commentLimit?: number;
  revealCommentId?: string;
  onChangeComments: (open: boolean, limit?: number) => void;
  onTopic: (topic: CitizenTopic) => void;
  onProfile?: (post: CitizenPost) => void;
  onIgnore: (topic: CitizenTopic) => void;
  onLocate: (post: CitizenPost, overlay: boolean) => void;
}

const action = 'flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs hover:bg-white/5 hover:text-white disabled:opacity-40 sm:px-2';

export function CitizenPostCard({ post, note, en, status, unread, atLimit, locked, followed, ignored, highlight,
  commentsOpen, commentLimit, onChangeComments, revealCommentId, onTopic, onProfile, onIgnore, onLocate }: CardProps) {
  const { state, interactWithPost } = useGame();
  const { tick, id, gridSize, citizenGridOffset = 0 } = state;
  const [replyTarget, setReplyTarget] = useState<string>();
  const replying = replyTarget === post.id;
  const [expanded, setExpanded] = useState<boolean>();
  const showData = expanded ?? !!note?.tracking;
  const home = homeKey(post, citizenGridOffset);
  const { name, job } = post.author;
  const lang = Number(en);
  const mood = MOODS[post.mood];
  const topic = TOPICS[post.topic][lang];
  const body = (en && post.textEn) || post.text.replace(/\s*#[^\s#]+\s*$/, '');
  const canLocate = !post.issue?.retired && hasCitizenLocation(post, gridSize, state.grid);
  const site = isCitizenSite(post, gridSize, state.grid);
  const followUp = followUpText(post, en);
  const metrics = showData ? issueDetails(state, post, en) : [];
  const profile = en ? 'View profile of ' + name : '查看' + name + '的档案';
  const save = note?.bookmarked ? (en ? 'Unsave' : '取消收藏') : (en ? 'Save' : '收藏');
  const like = note?.liked ? (en ? 'Unlike' : '取消点赞') : (en ? 'Like' : '点赞');
  const track = note?.tracking ? (en ? 'Tracking' : '追踪中') : (en ? 'Track' : '追踪');
  const visit = site ? (en ? 'Locate' : '去现场') : (en ? 'View area' : '看参考点');
  const urgent = post.priority === 3 && status !== 'resolved' && !post.issue?.retired;
  const location = post.placeName || district(post.locate, state, en);
  const address = district(post.author.home, state, en, true);

  return (
    <article data-post-id={post.id} className={`border-b border-white/[.08] px-3.5 pb-2 pt-4 transition-colors last:border-b-0 sm:px-5 ${highlight ? 'bg-sky-400/10 shadow-[inset_3px_0_#7dd3fc]' : 'hover:bg-white/[.02]'}`}>
      <div className="flex items-center gap-2 sm:gap-3">
        <button type="button" aria-label={profile} disabled={!home || !onProfile} onClick={() => onProfile?.(post)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left enabled:hover:text-sky-200 sm:gap-3">
          <CitizenPortrait seed={home ?? name} mood={post.mood} />
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 whitespace-nowrap sm:gap-2">
              <span className="truncate text-sm font-semibold">{name}</span>
              <span className={`text-[11px] ${mood[2]}`}>{mood[lang]}</span>
              {urgent && <span className="flex items-center gap-1 text-[11px] text-rose-300">
                {unread && <i className="size-1.5 rounded-full bg-rose-400" />}{post.emergency ? (en ? 'Urgent' : '紧急') : (en ? 'Key' : '重点')}
              </span>}
            </span>
            <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400 sm:text-xs">
              <span className="truncate" title={address}>{[jobLabel(job, en), district(post.author.home, state, en)].filter(Boolean).join(' · ')}</span>
              <span className="shrink-0">· {formatPostTime(post.tick, tick, en)}</span>
            </span>
          </span>
        </button>
        {home && onProfile && <button type="button" aria-pressed={followed} disabled={!followed && atLimit}
          title={atLimit && !followed ? (en ? 'Following limit reached' : '已关注 60 人，请先管理关注') : undefined}
          className={`flex shrink-0 items-center gap-1 rounded-full px-1 text-xs hover:text-white disabled:opacity-60 sm:px-2 ${followed ? 'text-amber-300' : 'text-sky-300'}`}
          onClick={() => toggleCitizenFollow(id, home)}>
          {followed ? <Check size={14} /> : <Plus size={14} />}
          {followed ? (en ? 'Following' : '已关注') : (en ? 'Follow' : '关注')}
        </button>}
      </div>
      <div className="sm:ml-[52px]">
        <p className="mt-2 break-words text-[14px] leading-[1.7] text-slate-100 sm:text-[15px]">
          {body}{' '}
          <button type="button" onClick={() => onTopic(post.topic)}
            className={`!min-h-0 !min-w-0 text-[13px] hover:underline ${mood[2]}`}>
            {en ? '#' + topic.replaceAll(' ', '') : post.hashtag || '#' + topic}
          </button>
        </p>
        {(canLocate || post.issue || post.scope === 'city') && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs">
            {post.issue && <button type="button" aria-expanded={showData} onClick={() => setExpanded(!showData)}
              className={`flex h-8 items-center gap-1 hover:underline ${STATUS[status][2]}`}>
              {status === 'resolved' && <Check size={13} />}{STATUS[status][lang]}
              <ChevronDown size={13} className={showData ? 'rotate-180' : ''} />
            </button>}
            {post.scope === 'city' && <span className="py-2 text-slate-400">{en ? 'Citywide' : '全市动态'}</span>}
            {canLocate && (
              <>
                <button type="button" className="ml-auto flex h-8 min-w-0 items-center gap-1 text-sky-300 hover:underline"
                  title={`${visit} · ${location} (${formatCoordinates(post.locate)})`} onClick={() => onLocate(post, false)}>
                  <MapPin size={14} /><span className="max-w-[7rem] truncate max-[380px]:max-w-[4rem]">{location}</span>
                  <span>{visit}</span>
                </button>
                {citizenLayer(post) && <button type="button" onClick={() => onLocate(post, true)}
                  title={en ? 'Open map layer' : '打开相关图层'}
                  className="flex h-7 items-center gap-1 rounded-md bg-sky-400/10 px-2 text-sky-200 hover:bg-sky-400/20 max-md:!min-h-9">
                  <Layers size={13} />{en ? 'Layer' : '图层'}
                </button>}
              </>
            )}
          </div>
        )}
        {showData && post.issue && (
          <div className="my-1 rounded-lg bg-black/20 px-3 py-2 text-xs text-slate-300 motion-safe:animate-in motion-safe:fade-in">
            {metrics.length ? (
              <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-1 tabular-nums">
                <span className="text-slate-400">{en ? 'Indicator' : '回访指标'}</span>
                <span className="text-right text-slate-400">{en ? 'Then' : '发帖时'}</span>
                <span className="text-right text-slate-400">{en ? 'Now' : '当前'}</span>
                {metrics.flatMap(row => [<span key={row.label}>{row.label}</span>,
                  <span key={row.label+'-old'} className="text-right">{row.before}</span>,
                  <span key={row.label+'-new'} className="text-right text-sky-200">{row.now}</span>])}
              </div>
            ) : post.issue.retired ? (en ? 'The original site has changed. Checks have stopped.' : '原地点已变更，已停止回访。')
              : (en ? 'Waiting for a valid reading.' : '等待下一次有效的观测。')}
          </div>
        )}
        {note?.reply && <div className="mt-1 break-words rounded-lg bg-sky-300/[.07] px-3 py-2 text-xs leading-5 text-slate-200">
          <span className="mr-2 text-sky-300">{en ? 'Mayor' : '市长回复'}</span>{REPLIES[note.reply][lang]}
        </div>}
        {followUp && post.issue?.followUpTick !== undefined && (
          <div className="mt-1 rounded-lg bg-teal-300/[.07] px-3 py-2 text-xs leading-5 text-slate-200">
            <div className="mb-0.5 flex flex-wrap justify-between gap-1 text-teal-300">
              <span>{name} · {en ? 'Follow-up' : '回访'}</span>
              <span className="text-slate-400">{formatPostTime(post.issue.followUpTick, tick, en)}</span>
            </div>{followUp}
          </div>
        )}
        <div className="mt-1 flex items-center justify-between text-slate-400">
          <button type="button" className={`${action} ${note?.liked ? 'text-rose-300' : ''}`} aria-pressed={!!note?.liked} title={like} aria-label={like}
            disabled={locked} onClick={() => interactWithPost(post, 'liked')}>
            <Heart size={15} className={note?.liked ? 'fill-current motion-safe:animate-in motion-safe:zoom-in' : ''} />{post.likes + Number(!!note?.liked)}
          </button>
          <button type="button" aria-expanded={replying} disabled={locked} onClick={() => setReplyTarget(replying ? undefined : post.id)}
            className={`${action} ${note?.reply || replying ? 'text-sky-300' : ''}`}>
            <MessageCircle size={15} />{en ? 'Reply' : '回复'}
          </button>
          {post.issue && (!post.issue.retired || note?.tracking) && (
            <button type="button" className={`${action} ${note?.tracking ? 'text-teal-300' : ''}`} aria-pressed={!!note?.tracking} disabled={locked}
              onClick={() => { setExpanded(!note?.tracking); interactWithPost(post, 'tracking'); }}>
              <Radar size={16} />{track}
            </button>
          )}
          <button type="button" className={`${action} ${note?.bookmarked ? 'text-amber-300' : ''}`} aria-pressed={!!note?.bookmarked}
            disabled={locked} aria-label={save} title={save} onClick={() => interactWithPost(post, 'bookmarked')}>
            <Bookmark size={15} className={note?.bookmarked ? 'fill-current' : ''} /><span className="hidden sm:inline">{save}</span>
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={action} aria-label={en ? 'More actions' : '更多操作'}><Ellipsis size={17} /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="border-slate-600 bg-slate-800 text-slate-100">
              <DropdownMenuItem className="cursor-pointer gap-2 focus:bg-white/10 focus:text-white" onSelect={() => onIgnore(post.topic)}>
                <EyeOff size={15} />{ignored ? (en ? 'Unhide ' : '恢复话题') : (en ? 'Hide topic ' : '忽略话题')} #{topic}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {replying && <MayorReplyChoices en={en} reply={note?.reply} locked={locked}
          onReply={reply => { interactWithPost(post, reply); setReplyTarget(undefined); }} />}
        <CitizenComments post={post} note={note} en={en} locked={locked} revealCommentId={revealCommentId}
          open={commentsOpen} limit={commentLimit} onChange={(open, limit) => {
            if (!open) setReplyTarget(undefined);
            onChangeComments(open, limit);
          }}
          replyTarget={replyTarget} onSelectReply={setReplyTarget} />
      </div>
    </article>
  );
}
