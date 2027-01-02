'use client';

import { useMemo } from 'react';
import { ArrowLeft, ChevronDown, MapPinned, Radio, TrendingUp } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { CitizenPortrait } from '@/components/game/panels/CitizenArtwork';
import { citySentiment, district, homeStats, jobLabel, TOPICS } from '@/components/game/panels/citizenLabels';
import { personalityForTile } from '@/games/isocity/feedback/names';
import type { CitizenPost, CitizenTopic } from '@/games/isocity/feedback/types';

interface OverviewProps {
  topics: Map<CitizenTopic, number>;
  counts: { open: number; resolved: number };
  en: boolean;
  expanded: boolean;
  onToggle: () => void;
  onTopic: (topic: CitizenTopic) => void;
  onShowMap: () => void;
  onResolved: () => void;
  onOpen: () => void;
}

export function CitizenOverview({ topics, counts, en, expanded, onToggle, onTopic, onShowMap, onResolved, onOpen }: OverviewProps) {
  const { state } = useGame();
  const { grid, satisfaction, realism } = state;
  const poll = useMemo(() => citySentiment({ grid, satisfaction, realism }), [grid, satisfaction, realism]);
  const ranked = [...topics].sort((a, b) => b[1] - a[1]);
  const colors = ['bg-teal-300', 'bg-sky-400', 'bg-orange-300'];
  const labels = en ? ['75–100', '50–74', 'Below 50'] : ['75 分以上', '50–74 分', '不足 50 分'];
  return (
    <section className="shrink-0 border-b border-white/10 bg-[#1c2a3c] text-xs">
      <div className="flex items-center justify-between gap-1 px-3 sm:px-5">
        <button type="button" onClick={onToggle} aria-expanded={expanded}
          className="flex h-10 items-center gap-1.5 whitespace-nowrap text-slate-200 hover:text-white">
          <Radio size={16} className="text-teal-300" />
          {en ? 'City pulse' : '民意概览'}
          {poll && <span className="font-semibold tabular-nums text-teal-300">{poll.score}{en ? '/100' : ' 分'}</span>}
          <ChevronDown size={14} className={`text-slate-400 transition-transform motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`} />
        </button>
        <button type="button" className="hidden items-center gap-1 hover:text-white min-[410px]:flex" onClick={onOpen}>
          <span className="text-slate-400">{en ? 'Open' : '待改善'}</span><b className="text-orange-300">{counts.open}</b>
        </button>
        <button type="button" className="hidden items-center gap-1 hover:text-white min-[540px]:flex" onClick={onResolved}>
          <span className="text-slate-400">{en ? 'Resolved' : '已缓解'}</span><b className="text-teal-300">{counts.resolved}</b>
        </button>
        <button type="button" onClick={onShowMap} className="flex h-10 items-center gap-1.5 text-sky-300 hover:text-white">
          <MapPinned size={15} />{en ? 'Feedback map' : '反馈地图'}
        </button>
      </div>
      {expanded && (
        <div className="max-h-[min(310px,38dvh)] overflow-auto overscroll-contain px-3 pb-3 motion-safe:animate-in motion-safe:fade-in sm:px-5 [@media(max-height:500px)]:max-h-[24dvh]">
          {poll ? (
            <div className="rounded-lg bg-slate-950/25 p-3">
              <div className="flex justify-between gap-2 text-slate-300">
                <span>{en ? 'Resident satisfaction' : '全城居住满意度'}</span>
                <span className="text-slate-400">{en ? 'Daily sample' : '日结样本'} · {poll.surveyed.toLocaleString()}{en ? '' : ' 人'}</span>
              </div>
              <div className="my-2 flex h-2 overflow-hidden rounded-full" aria-hidden>
                {poll.counts.map((n, i) => <span key={i} style={{width: n / poll.surveyed * 100 + '%'}} className={colors[i]} />)}
              </div>
              <div className="flex flex-wrap justify-between gap-1.5 text-[11px] text-slate-300">
                {poll.counts.map((n, i) => <span key={i} className="flex items-center gap-1">
                  <i className={`size-1.5 rounded-full ${colors[i]}`} />{labels[i]} · {n.toLocaleString()}
                </span>)}
              </div>
            </div>
          ) : <p className="py-2 text-slate-300">{state.realism?.features?.satisfaction === false
            ? (en ? 'Satisfaction is disabled in Settings.' : '设置中已关闭满意度统计。')
            : (en ? 'Waiting for the first daily residential survey.' : '居民入住并完成首次日结后显示满意度。')}</p>}
          <div className="flex min-h-9 items-center gap-2 text-slate-300">
            <TrendingUp className="text-sky-300" size={15} />{en ? 'Trending' : '讨论热度'}
            <button type="button" onClick={onOpen} className="ml-auto text-orange-200">{en ? 'Open' : '待改善'} {counts.open}</button>
            <button type="button" onClick={onResolved} className="text-teal-200">{en ? 'Resolved' : '已缓解'} {counts.resolved}</button>
          </div>
          {ranked.slice(0, 3).map(([topic, n]) => (
            <button type="button" key={topic} onClick={() => onTopic(topic)}
              className="flex h-8 !min-h-8 w-full items-center gap-3 text-left text-slate-300 hover:text-white">
              <span className="w-24">{TOPICS[topic][Number(en)]}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <span className="block h-full rounded-full bg-sky-300/80" style={{width: n / ranked[0][1] * 100 + '%'}} />
              </span>
              <span className="w-16 text-right tabular-nums">{n}{en ? ' entries' : ' 次发言'}</span>
            </button>
          ))}
          <p className="mt-1 text-[11px] leading-5 text-slate-400">{en
            ? 'Activity counts recent posts and citizen comments. Satisfaction is weighted by residents surveyed.'
            : '热度按近期帖子和市民评论总数计算，满意度按日结调查的住宅人口加权。'}</p>
        </div>
      )}
    </section>
  );
}

export function CitizenProfile({ en, person, home, back, follow, followed, atLimit }: {
  en: boolean; person: CitizenPost; home: string; back: () => void; follow: () => void; followed: boolean; atLimit: boolean;
}) {
  const { state } = useGame();
  const details = homeStats(state, person, en);
  const address = district(person.author.home, state, en, true);
  return (
    <section className="border-b border-white/10 bg-gradient-to-br from-sky-900/35 to-slate-900/20 px-4 pb-4 sm:px-5">
      <button type="button" onClick={back} className="flex h-10 items-center gap-1.5 text-xs text-sky-300 hover:text-white">
        <ArrowLeft size={15} />{en ? 'Back to posts' : '返回动态'}
      </button>
      <div className="flex items-center gap-3">
        <div className="mr-1 scale-110"><CitizenPortrait seed={home} mood={person.mood} /></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h3 className="font-semibold">{person.author.name}</h3>
            <span className="text-xs text-teal-300">{personalityForTile(home, en)}</span>
          </div>
          <div className="text-xs text-slate-400">{jobLabel(person.author.job, en)}</div>
          {address && <div className="mt-1 break-words text-xs text-slate-200">
            <span className="mr-1.5 text-slate-400">{en ? 'Home' : '住址'}</span>{address}
          </div>}
        </div>
        <button type="button" onClick={follow} disabled={!followed && atLimit} className="rounded-full bg-sky-300/10 px-3 py-1.5 text-xs text-sky-200 disabled:opacity-60">
          {followed ? (en ? 'Unfollow' : '取消关注') : (en ? 'Follow' : '关注')}
        </button>
      </div>
      {details ? (
        <>
          <dl className="mt-4 grid grid-cols-3 divide-x divide-slate-700 text-center text-xs text-slate-400">
            {[[en ? 'Trips now' : '当前出行', details.mode ?? '—'],
              [en ? 'Commute' : '预计通勤', details.commute === null ? '—' : details.commute + (en ? ' min' : ' 分钟')],
              [en ? 'Satisfaction' : '居住满意度', details.score === null ? '—' : details.score + (en ? '/100' : ' 分')]]
              .map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="mt-1 font-medium text-slate-100">{v}</dd></div>)}
          </dl>
          <p className="mt-3 text-[11px] text-slate-400">{en ? 'Based on trips from this home and the latest daily survey.' : '出行取这栋住宅当前人次最多的方式，通勤与满意度来自最近一次日结。'}</p>
        </>
      ) : <p className="mt-3 text-xs text-slate-400">{en ? 'This address has no current data.' : '原住址暂无可用数据。'}</p>}
      <h4 className="mt-3 text-xs font-medium text-sky-200">{en ? 'Recent posts' : '近期动态'}</h4>
    </section>
  );
}
