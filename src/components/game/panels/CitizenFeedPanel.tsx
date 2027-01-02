'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, BellOff, ChevronDown, MessageCircle, MessagesSquare, Search, X } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { isPositiveMood, type CitizenPost, type CitizenTopic } from '@/games/isocity/feedback';
import { personaForTile } from '@/games/isocity/feedback/names';
import { issueStatus } from '@/games/isocity/feedback/issues';
import { discussionHeat, isHotPost } from '@/games/isocity/feedback/discussion';
import { notebookFull, NOTEBOOK_LIMIT } from '@/games/isocity/feedback/notebook';
import { SquareSkyline } from '@/components/game/panels/CitizenArtwork';
import { CitizenOverview, CitizenProfile } from '@/components/game/panels/CitizenInsights';
import { CitizenPostCard } from '@/components/game/panels/CitizenPostCard';
import { homeKey, matchingComment, searchMatches, TOPICS } from '@/components/game/panels/citizenLabels';
import { useCitizenEnglish, setCitizenEnglish, useCitizenFeedStatus, markCitizenFeedRead, markFollowUpsRead,
  setCitizenFeedMuted, toggleCitizenFollow, toggleIgnoredTopic } from '@/components/game/panels/citizenFeedStore';

export { formatPostTime } from '@/components/game/panels/citizenLabels';

const TABS = {
  all: ['全部', 'All'], important: ['重点', 'Key'], issues: ['待改善', 'Open'], life: ['生活', 'Life'], mine: ['我的', 'Mine'],
};
const MINE = {
  tracking: ['追踪', 'Tracking'], bookmarked: ['收藏', 'Saved'], reply: ['回复', 'Replies'],
  liked: ['点赞', 'Likes'], follow: ['关注', 'Following'], ignored: ['忽略', 'Hidden'],
};
const MOODS = { hot: ['热议', 'Hot posts'], neg: ['吐槽', 'Concerns'], pos: ['表扬', 'Praise'], resolved: ['已缓解', 'Resolved'] };
type Tab = keyof typeof TABS;
type Mine = keyof typeof MINE;
type Filter = CitizenTopic | keyof typeof MOODS | '';
type Position = { top: number; anchor?: string; distance?: number };
type Reading = {
  tab: Tab; mine: Mine; filter: Filter; query: string; expanded: boolean;
  profile?: CitizenPost; beforeProfile?: Position;
  discussions: Map<string, { open: boolean; limit?: number }>;
};
const INITIAL: Reading = {
  tab: 'all', mine: 'tracking', filter: '', query: '', expanded: false, profile: undefined, beforeProfile: undefined,
  discussions: new Map(),
};

type SavedReading = { reading: Reading; position: Position; snapshot: CitizenPost[] };
interface CitizenFeedPanelProps {
  open: boolean;
  focusId?: string;
  onLocate: (post: CitizenPost, overlay: boolean) => void;
  onShowMap: () => void;
}

export function CitizenFeedPanel(props: CitizenFeedPanelProps) {
  const { state } = useGame();
  return <FeedSession key={state.id + ':' + state.gridSize} {...props} />;
}

// 地图预览时只保留阅读状态。关闭对话框后，下一次从最新动态开始。
function FeedSession({ open, ...props }: CitizenFeedPanelProps) {
  const [saved, save] = useState<SavedReading>();
  return open ? <FeedContents {...props} saved={props.focusId ? undefined : saved} save={save} /> : null;
}

function position(el: HTMLDivElement | null, anchor?: string): Position {
  const target = el && anchor && Array.from(el.querySelectorAll<HTMLElement>('article')).find(a => a.dataset.postId === anchor);
  const top = el?.scrollTop ?? 0;
  return { top, anchor, distance: target ? target.offsetTop - top : 0 };
}

function FeedContents({ onLocate, onShowMap, focusId, saved, save }: Omit<CitizenFeedPanelProps, 'open'> & {
  saved?: SavedReading; save: (value?: SavedReading) => void;
}) {
  const { state, setActivePanel } = useGame();
  const { cityName, id, tick, citizenGridOffset: offset = 0, citizenFeed: latest = [], citizenNotebook: notes = [] } = state;
  const en = useCitizenEnglish();
  const lang = Number(en);
  const { muted, followed, ignored, atLimit, readTick, followUpTick } = useCitizenFeedStatus(latest, id, tick);
  const [reading, setReading] = useState<Reading>(() => saved?.reading ??
    (focusId ? { ...INITIAL, discussions: new Map([[focusId, { open: true }]]) } : INITIAL));
  const { tab, mine, query, filter, expanded, profile } = reading;
  const [restore, setRestore] = useState<Position | undefined>(focusId ? { anchor: focusId, top: 0 } : saved?.position);
  const [hiddenTopic, setHiddenTopic] = useState<CitizenTopic>();
  const [readAtOpen] = useState(readTick);
  const [snapshot, setSnapshot] = useState(saved?.snapshot ?? latest);
  const list = useRef<HTMLDivElement | null>(null);
  const bindList = useCallback((el: HTMLDivElement | null) => {
    list.current = el;
    if (!el) return;
    if (!restore) {
      // 只在切换筛选或输入搜索词时定位。新回复、点赞等实时更新不打断阅读。
      if (query.trim() || (tab === 'mine' && (mine === 'reply' || mine === 'liked'))) {
        const match = el.querySelector<HTMLElement>('article:first-of-type [data-comment-match]');
        if (match) el.scrollTop = Math.max(0, match.offsetTop + match.offsetHeight + 20 - el.clientHeight);
      }
      return;
    }
    const target = Array.from(el.querySelectorAll<HTMLElement>('article')).find(a => a.dataset.postId === restore.anchor);
    el.scrollTop = target ? target.offsetTop - (restore.distance ?? 0) : restore.top;
  }, [restore, query, tab, mine]);
  const newest = snapshot[0]?.tick;
  if (newest !== undefined && newest > tick) setSnapshot(latest);
  useEffect(() => {
    if (newest !== undefined && newest <= tick && newest > readTick) markCitizenFeedRead(id, newest);
  }, [id, newest, readTick, tick]);

  function change(patch: Partial<Reading>, back?: Position) {
    const resetThreads = patch.query !== undefined || patch.mine !== undefined || patch.filter !== undefined;
    setReading({ ...reading, discussions: resetThreads ? new Map() : reading.discussions, ...patch });
    setRestore(back);
    if (!back && list.current) list.current.scrollTop = 0;
  }
  function selectTab(next: Tab, category: Filter = '') {
    change({ ...INITIAL, tab: next, filter: category, mine });
  }
  function remember(post?: CitizenPost) {
    save({ reading, position: position(list.current, post?.id), snapshot });
  }
  function ignore(topic: CitizenTopic) {
    toggleIgnoredTopic(id, topic);
    setHiddenTopic(ignored.includes(topic) ? undefined : topic);
  }
  function byTopic(topic: CitizenTopic) {
    selectTab('all', topic);
  }

  // 阅读中仅刷新现有卡片的观测值。新动态等玩家点击提示后插入。
  const live = new Map([...notes.map(n => n.post), ...latest].map(p => [p.id, p]));
  const posts = snapshot.map(p => live.get(p.id) ?? p);
  const notebook = new Map(notes.map(n => [n.post.id, n]));
  const combined = [...new Map([...notes.map(n => n.post), ...posts].map(p => [p.id, p])).values()].sort((a, b) => b.tick - a.tick);
  const following = new Set(followed);
  const isFollowed = (p: CitizenPost) => following.has(homeKey(p, offset) ?? '');
  const profileKey = profile && homeKey(profile, offset);
  const full = notebookFull(notes);
  const statuses = new Map<string, ReturnType<typeof issueStatus>>();
  function status(p: CitizenPost) {
    const value = statuses.get(p.id) ?? issueStatus(state, p);
    statuses.set(p.id, value);
    return value;
  }
  const important = (p: CitizenPost) => p.priority === 3 && !p.issue?.retired && status(p) !== 'resolved';
  const open = (p: CitizenPost) => status(p) === 'open' || status(p) === 'improving';
  const show = (p: CitizenPost) => !ignored.includes(p.topic);
  const recent = posts.filter(show);
  const counts = { open: recent.filter(open).length, resolved: recent.filter(p => status(p) === 'resolved').length };
  const urgent = recent.filter(important).length;
  const topics = new Map<CitizenTopic, number>();
  for (const p of recent) topics.set(p.topic, (topics.get(p.topic) ?? 0) + discussionHeat(p));
  const search = query.trim().toLocaleLowerCase();
  const reveal = new Map<string, string>();
  function matches(p: CitizenPost) {
    if (profileKey) return homeKey(p, offset) === profileKey && (show(p) || p.id === profile?.id);
    if (tab === 'mine') {
      if (mine === 'ignored') return false;
      const note = notebook.get(p.id);
      if (mine === 'follow') {
        if (!isFollowed(p) || !show(p)) return false;
      } else {
        const action = mine === 'liked' || mine === 'reply' ? note?.commentActions?.find(a => a[mine]) : undefined;
        if (action) reveal.set(p.id, action.commentId);
        if (!note?.[mine] && !action) return false;
      }
    } else {
      if (!show(p)) return false;
      if (tab === 'important' && !important(p)) return false;
      if (tab === 'issues' && !open(p)) return false;
      if (tab === 'life' && !isPositiveMood(p.mood) && p.mood !== 'neutral') return false;
    }
    const category = !filter || (filter === 'hot' ? isHotPost(p) : filter === 'resolved' ? status(p) === 'resolved'
      : filter === 'neg' ? p.mood !== 'neutral' && !isPositiveMood(p.mood)
      : filter === 'pos' ? isPositiveMood(p.mood) : p.topic === filter);
    if (!category) return false;
    if (searchMatches(p, search, state)) return true;
    const match = matchingComment(p, search, state);
    if (match) reveal.set(p.id, match.id);
    return !!match;
  }
  const source = tab === 'mine' || profile ? combined : posts;
  const visible = source.filter(p => matches(p) || (p.id === restore?.anchor && show(p)));
  const pending = latest.filter(p => p.tick > (newest ?? -1) && matches(p)).length;
  const managing = tab === 'mine' && mine === 'ignored';
  const toggleLabel = muted ? (en ? 'Unmute alerts' : '恢复重点动态提醒') : (en ? 'Mute alerts' : '静音重点动态提醒');
  const searchLabel = en ? 'Search people, places, posts or comments' : '搜索市民、地点、动态或评论';
  const topicOptions = new Set([...topics.keys(), ...source.filter(show).map(p => p.topic)]);
  if (filter && !Object.hasOwn(MOODS, filter)) topicOptions.add(filter as CitizenTopic);
  const noPosts = !posts.length && !notebook.size;
  const newReplies = notes.filter(n => n.tracking && show(n.post) && (n.post.issue?.followUpTick ?? -1) > followUpTick);
  const lastReply = Math.max(-1, ...newReplies.map(n => n.post.issue?.followUpTick ?? -1));
  useEffect(() => {
    if (tab === 'mine' && mine === 'tracking' && !filter && !search && !profile && lastReply >= 0) {
      markFollowUpsRead(id, lastReply);
    }
  }, [tab, mine, filter, search, profile, id, lastReply]);

  return (
    <Dialog open onOpenChange={open => { if (!open) { save(); setActivePanel('none'); } }}>
      <DialogContent data-fullscreen="true" lang={en ? 'en' : 'zh-CN'}
        className="inset-x-2 flex h-[min(782px,calc(100dvh_-_20px))] max-w-[584px] flex-col gap-0 overflow-hidden rounded-2xl border-slate-600/70 bg-[#141b26] p-0 text-slate-100 shadow-2xl motion-reduce:!animate-none">
        <header className="relative flex shrink-0 items-center justify-between overflow-hidden bg-gradient-to-r from-[#203751] to-[#1a283c] px-3 py-3 sm:px-5 sm:py-4 [@media(max-height:500px)]:py-0">
          <SquareSkyline />
          <div className="relative min-w-0">
            <DialogTitle className="flex items-center gap-2 whitespace-nowrap text-[18px] font-semibold tracking-wide max-[375px]:text-base">
              <MessagesSquare size={19} className="shrink-0 text-sky-300" />{en ? 'City Square' : '市民广场'}
            </DialogTitle>
            <DialogDescription className="mt-1 flex max-w-[146px] gap-1.5 text-xs text-slate-300 sm:max-w-[205px] [@media(max-height:500px)]:sr-only">
              <span className="max-w-28 truncate">{cityName}</span>
              <span className="shrink-0">· {recent.length}{en ? ' posts' : ' 条动态'}</span>
            </DialogDescription>
          </div>
          <div className="relative flex shrink-0 items-center sm:gap-1">
            <button type="button" className="size-8 rounded-full text-xs font-medium text-slate-200 hover:bg-white/10"
              onClick={() => setCitizenEnglish(!en)} aria-label={en ? '切换到中文' : 'Switch to English'}>{en ? '中' : 'EN'}</button>
            <button type="button" className="grid size-8 place-items-center rounded-full text-slate-200 hover:bg-white/10"
              onClick={() => setCitizenFeedMuted(!muted)} title={toggleLabel} aria-label={toggleLabel} aria-pressed={muted}>
              {muted ? <BellOff size={17} className="text-amber-300" /> : <Bell size={17} />}
            </button>
            <DialogClose asChild>
              <button type="button" aria-label={en ? 'Close City Square' : '关闭市民广场'} className="grid size-8 place-items-center rounded-full text-slate-200 hover:bg-white/10">
                <X size={20} />
              </button>
            </DialogClose>
          </div>
        </header>
        {!profile && <>
          <CitizenOverview topics={topics} counts={counts} en={en} expanded={expanded}
            onToggle={() => setReading({ ...reading, expanded: !expanded })} onTopic={byTopic}
            onShowMap={() => { remember(); onShowMap(); }}
            onResolved={() => selectTab('all', 'resolved')} onOpen={() => selectTab('issues')} />
          <div className="flex shrink-0 border-b border-white/10 px-2 sm:px-4" role="group" aria-label={en ? 'Feed filters' : '动态筛选'}>
            {(Object.keys(TABS) as Tab[]).map(key => {
              const count = key === 'important' ? urgent : key === 'mine' ? newReplies.length : 0;
              return (
                <button key={key} type="button" aria-pressed={tab === key} onClick={() => {
                  if (key === 'mine' && newReplies.length) change({ ...INITIAL, tab: key });
                  else selectTab(key);
                }}
                  className={`relative flex h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap text-[13px] transition-colors hover:text-white sm:text-sm [@media(max-height:500px)]:!min-h-8 [@media(max-height:500px)]:h-8 ${tab === key ? 'font-semibold text-sky-300 after:absolute after:inset-x-1/4 after:bottom-0 after:h-0.5 after:bg-sky-300' : 'text-slate-400'}`}>
                  {TABS[key][lang]}{count > 0 && <span className={`text-[11px] tabular-nums ${key === 'important' ? 'text-rose-300' : 'text-teal-300'}`}>{count}</span>}
                </button>
              );
            })}
          </div>
          {tab === 'mine' && <div className="flex shrink-0 gap-1 overflow-x-auto px-2 pt-2 sm:px-4" role="group" aria-label={en ? 'My activity' : '我的互动'}>
            {(Object.keys(MINE) as Mine[]).map(key => (
              <button type="button" key={key} aria-pressed={mine === key} onClick={() => change({ mine: key, filter: '', query: '' })}
                className="h-8 !min-h-9 flex-1 whitespace-nowrap rounded-lg px-1 text-xs text-slate-300 hover:bg-white/5 aria-pressed:bg-sky-300/15 aria-pressed:text-sky-200">
                {MINE[key][lang]}
              </button>
            ))}
          </div>}
          {!managing && <div className="flex shrink-0 items-center gap-2 border-b border-white/[.07] px-3 py-2 sm:px-5 [@media(max-height:500px)]:py-1">
            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/10 bg-black/15 px-2.5 text-slate-400 focus-within:border-sky-400">
              <Search size={15} className="shrink-0" />
              <input type="search" value={query} onChange={e => change({ query: e.target.value })}
                aria-label={searchLabel} placeholder={en ? 'Posts & replies' : '搜动态和评论'}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-slate-100 outline-none placeholder:text-slate-400" />
            </label>
            <label className="relative">
              <select className="h-9 max-w-32 cursor-pointer appearance-none rounded-lg border border-white/10 bg-[#202b3c] pl-3 pr-7 text-[13px] text-slate-200 focus-visible:outline-sky-300"
                aria-label={en ? 'Filter by topic' : '按话题筛选'} value={filter} onChange={e => change({ filter: e.target.value as Filter })}>
                <option value="">{en ? 'All topics' : '全部话题'}</option>
                <optgroup label={en ? 'Mood and status' : '情绪和状态'}>
                  {(Object.keys(MOODS) as (keyof typeof MOODS)[]).map(k => <option key={k} value={k}>{MOODS[k][lang]}</option>)}
                </optgroup>
                <optgroup label={en ? 'Topics' : '话题'}>
                  {Array.from(topicOptions, key => <option key={key} value={key}>{TOPICS[key][lang]}</option>)}
                </optgroup>
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </label>
          </div>}
        </>}
        {pending > 0 && <button type="button" className="shrink-0 bg-sky-400/15 py-2 text-xs font-medium text-sky-200 hover:bg-sky-400/25"
          onClick={() => { setSnapshot(latest); change({}); }}>{en ? `↑ Show ${pending} new posts` : `↑ 查看 ${pending} 条新动态`}</button>}
        {hiddenTopic && <div role="status" className="flex shrink-0 items-center justify-between bg-sky-300/10 px-4 text-xs text-sky-200">
          <span>{en ? 'Hidden' : '已忽略'} #{TOPICS[hiddenTopic][lang]}</span>
          <button type="button" className="h-8" onClick={() => ignore(hiddenTopic)}>{en ? 'Undo' : '撤销'}</button>
        </div>}
        <div ref={bindList} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label={en ? 'Citizen posts' : '市民动态'}>
          {profile && profileKey && <CitizenProfile person={profile} home={profileKey} en={en}
            back={() => change({ profile: undefined }, reading.beforeProfile)}
            follow={() => toggleCitizenFollow(id, profileKey)} followed={following.has(profileKey)} atLimit={atLimit} />}
          {!profile && tab === 'mine' && (
            <section className="border-b border-white/10 px-4 py-2.5 text-xs leading-5 text-slate-400">
              {managing ? <>
                {en ? 'Hidden topics do not appear in the feed, map or alerts. Tap to restore.' : '已忽略的话题不出现在动态、地图和提醒里。点击话题即可恢复。'}
                <div className="mt-2 flex flex-wrap gap-2">
                  {ignored.length ? ignored.map(t => <button type="button" key={t} onClick={() => ignore(t)}
                    className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-slate-200 hover:bg-white/15">{TOPICS[t][lang]}<X size={12} /></button>)
                    : <p>{en ? 'No topics hidden.' : '还没有忽略的话题。'}</p>}
                </div>
              </> : mine === 'follow' ? <details>
                <summary className="cursor-pointer">{en ? 'Manage follows' : '管理关注'} · {followed.length}/60</summary>
                <div className="mt-2 flex flex-wrap gap-2">
                  {followed.map(key => {
                    const name = personaForTile(key).name;
                    return <button key={key} type="button" aria-label={en ? 'Unfollow ' + name : '取消关注' + name}
                      onClick={() => toggleCitizenFollow(id, key)}
                      className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-slate-200 hover:bg-white/15">{name}<X size={12} /></button>;
                  })}
                </div>
              </details> : <p>{en ? 'Local activity' : '本机互动'} · {notebook.size}/{NOTEBOOK_LIMIT}　{mine === 'tracking'
                ? (en ? 'Two good readings confirm recovery.' : '连续两次观测达标后，市民会回来报喜。')
                : (en ? 'Like-only records expire first.' : '空间不足时优先清理仅点赞的记录。')}</p>}
            </section>
          )}
          {full && <p className="px-4 py-2 text-xs text-amber-300">{en ? 'Local activity is full. Remove a saved interaction under Mine.' : '互动记录已满，请在「我的」中移除一条记录。'}</p>}
          {!visible.length && !managing && <div className="flex min-h-[65%] flex-col items-center justify-center gap-3 px-6 py-6 text-center">
            <MessageCircle size={36} className="text-sky-300/70" />
            <p className="font-medium">{noPosts ? (en ? 'No posts yet' : '还没有市民发声') :
              (en ? 'No matching posts' : '没有符合条件的动态')}</p>
            <p className="max-w-[300px] text-sm leading-6 text-slate-400">{noPosts
              ? (en ? 'Residents post throughout the day once they move in.' : '有居民入住后，街坊们会在早晨到夜晚陆续分享近况。')
              : tab === 'mine' && !filter && !search ? (en ? 'Use the actions on a post to keep it here.' : '可以在动态下方互动，或在市民名字旁点关注。')
              : (en ? 'Try another filter or review hidden topics under Mine.' : '试试其他筛选条件，或在「我的」里恢复已忽略的话题。')}</p>
            {!noPosts && <Button variant="outline" size="sm" onClick={() => selectTab('all')}>{en ? 'All posts' : '查看全部动态'}</Button>}
          </div>}
          {visible.map(p => {
            const discussion = reading.discussions.get(p.id);
            return <CitizenPostCard key={p.id} post={p} note={notebook.get(p.id)} status={status(p)} followed={isFollowed(p)}
              commentsOpen={discussion?.open ?? reveal.has(p.id)} commentLimit={discussion?.limit} revealCommentId={reveal.get(p.id)}
              onChangeComments={(open, limit) => setReading(prev => ({
                ...prev, discussions: new Map(prev.discussions).set(p.id, { open, limit }),
              }))}
              en={en} unread={p.tick > readAtOpen} atLimit={atLimit} locked={full && !notebook.has(p.id)}
              ignored={ignored.includes(p.topic)} highlight={restore?.anchor === p.id} onIgnore={ignore} onTopic={byTopic}
              onProfile={profile ? undefined : person => change({ profile: person, beforeProfile: position(list.current, person.id) })}
              onLocate={(post, overlay) => { remember(post); onLocate(post, overlay); }} />;
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CitizenFeedButton({ compact, onOpen }: { compact?: boolean; onOpen?: () => void }) {
  const { state, setActivePanel } = useGame();
  const en = useCitizenEnglish();
  const posts = (state.citizenFeed ?? []).filter(p => !p.issue?.retired && (p.priority !== 3 || issueStatus(state, p) !== 'resolved'));
  const { unread, muted, enabled } = useCitizenFeedStatus(posts, state.id, state.tick);
  if (!enabled) return null;
  const showBadge = unread > 0 && !muted;
  const label = (en ? 'City Square' : '市民广场') + (showBadge ? en ? ` (${unread} new alerts)` : `（${unread} 条新重点动态）` : '');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" title={label} aria-label={label}
          className={`relative shrink-0 ${compact ? 'h-7 w-7 text-slate-300' : 'h-8 w-8 text-muted-foreground'}`}
          onClick={() => { onOpen?.(); setActivePanel('citizen'); }}>
          <MessagesSquare size={compact ? 16 : 17} />
          {showBadge && (
            <span className={`absolute flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white ${compact ? 'right-0 top-0' : '-right-1 -top-1'}`}>
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
