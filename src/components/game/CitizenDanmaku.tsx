'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Flame, Heart, MessageCircle, Pause, Play, X } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { CitizenPortrait } from '@/components/game/panels/CitizenArtwork';
import { homeKey } from '@/components/game/panels/citizenLabels';
import { useCitizenDanmakuEnabled, useCitizenEnglish, useCitizenFeedStatus } from '@/components/game/panels/citizenFeedStore';
import { chooseHotPost } from '@/games/isocity/feedback/discussion';
import { issueStatus } from '@/games/isocity/feedback/issues';
import type { CitizenPost } from '@/games/isocity/feedback/types';
import styles from './CitizenDanmaku.module.css';

interface DanmakuProps {
  visible: boolean;
  mobile: boolean;
  multiplayer: boolean;
  onRead: (id: string) => void;
}

const INTERVAL = 42_000;

export function CitizenDanmaku({ visible, ...props }: DanmakuProps) {
  const { state } = useGame();
  const { citizenFeed, id, tick } = state;
  const { enabled, ignored, muted } = useCitizenFeedStatus(citizenFeed, id, tick);
  const optedIn = useCitizenDanmakuEnabled();
  const [current, setCurrent] = useState<string>();
  const seen = useRef(new Set<string>());
  const next = useRef(0);
  const available = visible && enabled && optedIn && !muted;
  const post = available && current && citizenFeed.find(p => p.id === current && !ignored.includes(p.topic)
    && p.tick <= tick && !p.issue?.retired && issueStatus(state, p) !== 'resolved');
  if (current && !post) setCurrent(undefined);

  // The timer is independent of simulation speed. A missed window never queues old posts for replay.
  const check = useEffectEvent(() => {
    if (!available || document.hidden) return;
    if (document.querySelector('[data-city-ui="citizen-alert"],[role="dialog"][data-state="open"]')) {
      if (current) setCurrent(undefined);
      return;
    }
    const now = Date.now();
    if (current || now < next.current) return;
    const posts = citizenFeed.filter(p => !p.issue || issueStatus(state, p) !== 'resolved');
    const chosen = chooseHotPost(posts, tick, ignored, seen.current);
    if (!chosen) return;
    // Keep at most the IDs still eligible to appear in this city's feed.
    seen.current = new Set(citizenFeed.filter(p => seen.current.has(p.id)).map(p => p.id));
    seen.current.add(chosen.id);
    next.current = now + INTERVAL;
    setCurrent(chosen.id);
  });

  useEffect(() => {
    if (!available) return;
    const timer = window.setInterval(check, 3000);
    const hide = () => { if (document.hidden) setCurrent(undefined); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [available]);

  if (!post) return null;
  return <FloatingPost key={post.id} {...props} post={post} dismiss={() => setCurrent(undefined)} />;
}

function FloatingPost({ post, mobile, multiplayer, onRead, dismiss }: Omit<DanmakuProps, 'visible'> & {
  post: CitizenPost;
  dismiss: () => void;
}) {
  const { state: { citizenGridOffset = 0 } } = useGame();
  const en = useCitizenEnglish();
  const [paused, setPaused] = useState(false);
  const count = post.comments?.length ?? 0;
  const text = (en && post.textEn) || post.text;
  const read = en ? 'Read discussion' : '查看讨论';
  const pause = paused ? (en ? 'Resume floating post' : '继续弹幕') : (en ? 'Pause floating post' : '暂停弹幕');
  const close = en ? 'Dismiss floating post' : '收起弹幕';
  return (
    <div className={`${styles.lane} absolute z-20 ${mobile
      ? 'inset-x-2 top-[calc(6.25rem+env(safe-area-inset-top))]'
      : multiplayer ? 'left-40 right-40 top-2' : 'left-3 right-40 top-2'}`}>
      <aside data-city-ui="citizen-danmaku" data-post-id={post.id} data-paused={paused}
        aria-label={en ? 'Popular citizen post' : '热门动态弹幕'}
        onAnimationEnd={event => { if (event.target === event.currentTarget) dismiss(); }}
        className={`${styles.post} flex items-center rounded-2xl border border-white/15 bg-slate-950/95 px-1 text-slate-100 shadow-md`}>
        <button type="button" data-danmaku-read="" aria-label={`${read} · ${post.author.name} · ${text}`}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-1.5 py-2 text-left hover:bg-white/5"
          title={text} onClick={() => onRead(post.id)}>
          <span className="shrink-0 [&>svg]:size-7 sm:[&>svg]:size-9">
            <CitizenPortrait seed={homeKey(post, citizenGridOffset) ?? post.author.name} mood={post.mood} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 text-[11px] leading-4">
              <span className="flex shrink-0 items-center gap-0.5 font-semibold text-orange-300">
                <Flame size={13} className="fill-orange-400/25" />{en ? 'Hot' : '热议'}
              </span>
              <span className="truncate text-sky-200">{post.author.name}</span>
              <span className="ml-auto flex shrink-0 items-center gap-1 tabular-nums text-slate-300">
                <span className="mr-1 flex items-center gap-1 max-[365px]:hidden"><Heart size={12} />{post.likes}</span>
                <MessageCircle size={12} />{count}
              </span>
            </span>
            <span className="mt-0.5 line-clamp-2 break-words text-xs leading-[1.5] sm:text-[13px]">{text}</span>
          </span>
        </button>
        <button type="button" data-danmaku-pause="" aria-pressed={paused} aria-label={pause} title={pause}
          className="grid size-9 shrink-0 place-items-center rounded-xl text-sky-200 hover:bg-white/10 aria-pressed:bg-sky-300/15"
          onClick={() => setPaused(!paused)}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>
        <button type="button" data-danmaku-dismiss="" aria-label={close} title={close}
          className="grid size-9 shrink-0 place-items-center rounded-xl text-slate-300 hover:bg-white/10"
          onClick={dismiss}><X size={15} /></button>
      </aside>
    </div>
  );
}
