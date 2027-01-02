'use client';

import { useState } from 'react';
import { ArrowLeft, ChevronRight, Layers, LocateFixed, MapPin, MessagesSquare, X } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { citizenClusters, citizenLayer, type CitizenProjection, type LocatedPost } from '@/components/game/citizenMap';
import { formatCoordinates } from '@/components/game/formatCoordinates';
import type { CitizenMapActions } from '@/components/game/useCitizenMap';
import { issueStatus } from '@/games/isocity/feedback/issues';
import { OVERLAY_CONFIG } from '@/components/game/overlays';
import { district } from '@/components/game/panels/citizenLabels';
import type { DistrictView } from '@/games/isocity/feedback/names';
import type { OverlayMode } from '@/components/game/types';

const EN_LAYERS: Record<OverlayMode, string> = {
  none: 'None', power: 'Power', water: 'Water', fire: 'Fire', police: 'Police',
  health: 'Health', education: 'Education', subway: 'Subway', traffic: 'Traffic',
  noise: 'Noise', parking: 'Parking', accessibility: 'Access', transit: 'Transit', landValue: 'Land value',
};
const STATUS = {
  open: ['仍在持续', 'Ongoing'], improving: ['正在改善', 'Improving'],
  resolved: ['已缓解', 'Resolved'], unknown: ['', ''],
};
const action = 'inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium hover:bg-white/10 focus-visible:outline-sky-300';
const tray = 'rounded-xl border border-white/15 bg-slate-950/95 text-white shadow-lg backdrop-blur-md';

interface MapProps {
  project: CitizenProjection;
  controls: CitizenMapActions;
  mobile: boolean;
  viewport: { width: number; height: number };
}

function location(post: LocatedPost, city: DistrictView, english: boolean) {
  const place = post.placeName || district(post.locate, city, english);
  return `${place} (${formatCoordinates(post.locate)})`;
}

export function CitizenMapLayer({ controls, mobile, viewport, project }: MapProps) {
  const { state } = useGame();
  const { post, sites, english: en, back, read, close, center, toggleLayer, temporary } = controls;
  const [picked, setPicked] = useState('');
  const [last, setLast] = useState('');
  const clusters = citizenClusters(sites, project);
  const expanded = picked && clusters.find(c => c.posts.some(p => p.id === picked));
  const current = post ? location(post, state, en) : '';
  const live = post && (state.citizenFeed.find(p => p.id === post.id) ?? state.citizenNotebook?.find(n => n.post.id === post.id)?.post);
  const status = live && live.scope !== 'reference' ? STATUS[issueStatus(state, live)][en ? 1 : 0] : '';
  const layer = post && citizenLayer(post);
  const showLayer = en ? 'Preview layer' : '预览图层';
  const dismiss = en ? 'Exit map preview' : '结束查看';
  const refocus = en ? 'Recenter' : '重新定位';
  const next = en ? 'Next location' : '下一处';
  const goBack = post ? (en ? 'Back to post' : '返回原帖') : (en ? 'Back to feed' : '返回广场');
  const nextSite = () => {
    const index = sites.findIndex(p => p.id === (last || sites[0].id));
    const target = sites[(index + 1) % sites.length];
    setLast(target.id);
    setPicked('');
    center(target);
  };

  return (
    <div data-city-ui="citizen-map" className="pointer-events-none absolute inset-0">
      {clusters.map(({ x, y, posts }) => {
        if (x < -22 || y < -22 || x > viewport.width + 22 || y > viewport.height + 22) return null;
        // Leave the bottom-right touch controls accessible when the map is panned.
        if (mobile && x > viewport.width - 250 && y > viewport.height - Math.min(96, viewport.height / 2 - 1)) return null;
        const lead = posts[0];
        const urgent = posts.some(p => p.priority === 3 || p.emergency);
        const positive = posts.every(p => p.mood === 'happy' || p.mood === 'proud');
        const label = posts.length > 1
          ? (en ? `${posts.length} nearby posts` : `附近 ${posts.length} 条动态`)
          : `${lead.author.name} · ${(en && lead.textEn) || lead.text}`;
        return (
          <button key={lead.id} type="button" aria-label={label} title={label}
            style={{ left: x, top: y }}
            className="pointer-events-auto absolute z-10 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline-white"
            onClick={() => posts.length === 1 ? read(lead.id) : setPicked(lead.id)}>
            <span className={`grid size-8 place-items-center rounded-full border-2 border-white text-sm font-bold text-white shadow-[0_1px_8px_#0009] hover:scale-110 ${urgent ? 'bg-rose-600' : positive ? 'bg-emerald-700' : 'bg-sky-700'}`}>
              {posts.length > 1 ? posts.length : <MessagesSquare size={15} />}
            </span>
          </button>
        );
      })}
      <div className={`absolute left-2 z-30 flex max-h-[85%] flex-col gap-1.5 ${mobile
        ? 'right-2 top-[calc(1.75rem+env(safe-area-inset-top))] [@media(max-height:460px)]:max-w-[46%]'
        : 'top-3 w-[min(400px,calc(100%_-_140px))]'}`}>
        <section aria-label={en ? 'Citizen map' : '市民反馈地图'}
          className={`pointer-events-auto ${tray} flex shrink-0 flex-wrap items-center gap-1 p-1`}>
          <button type="button" className={`${action} bg-sky-400/15 text-sky-200`} onClick={back}>
            <ArrowLeft size={15} />{goBack}
          </button>
          {post ? (
            <>
              {layer && (
                <button type="button" aria-pressed={temporary === layer} className={`${action} aria-pressed:bg-sky-500/25 aria-pressed:text-sky-200`}
                  onClick={toggleLayer} title={showLayer}>
                  <Layers size={14} />{en ? EN_LAYERS[layer] : OVERLAY_CONFIG[layer].label}
                </button>
              )}
              <button type="button" className={`${action} ml-auto`} title={refocus} aria-label={refocus} onClick={() => center(post)}>
                <LocateFixed size={16} />
              </button>
            </>
          ) : (
            <>
              <span className="min-w-0 flex-1 truncate px-1 text-xs">{en ? 'Citizen map' : '反馈地图'} · {sites.length}</span>
              {!!sites.length && <button type="button" className={action} aria-label={next} title={next} onClick={nextSite}>
                <span className="hidden sm:inline">{next}</span><ChevronRight size={16} />
              </button>}
            </>
          )}
          <button type="button" className={action} title={dismiss} aria-label={dismiss} onClick={close}><X size={15} /></button>
          {post ? (
            <div className="flex w-full min-w-0 items-center gap-1.5 px-2 pb-1 text-[11px] text-slate-300 [@media(max-height:460px)]:hidden">
              <MapPin size={13} className="shrink-0 text-sky-300" />
              <span className="truncate" title={current}>
                {post.scope === 'reference' && (en ? 'Reference · ' : '参考地点 · ')}{current} · {post.author.name}
              </span>
              {status && <span className="ml-auto shrink-0 text-sky-200">{status}</span>}
            </div>
          ) : (
            <p className="w-full px-2 pb-1 text-[11px] text-slate-300 [@media(max-height:460px)]:hidden">
              {sites.length
                ? (en ? 'Tap a pin for posts. Numbers group nearby posts.' : '点标记读原帖，数字代表附近的动态条数。')
                : (en ? 'No recent posts with a confirmed location.' : '近期没有可标记的本地动态。')}
            </p>
          )}
        </section>
        {expanded && (
          <section className={`pointer-events-auto min-h-0 overflow-y-auto overscroll-contain ${tray}`}>
            <div className="sticky top-0 flex items-center justify-between bg-slate-950 px-3 text-xs">
              {en ? 'Nearby posts' : '附近动态'} · {expanded.posts.length}
              <button type="button" className={action} onClick={() => setPicked('')} aria-label={en ? 'Close list' : '收起列表'}><X size={14} /></button>
            </div>
            {expanded.posts.map(p => (
              <button key={p.id} type="button" onClick={() => read(p.id)}
                className="block w-full border-t border-white/10 px-3 py-2 text-left text-xs hover:bg-white/10">
                <span className="block truncate text-sky-300">{p.author.name} · {location(p, state, en)}</span>
                <span className="mt-1 line-clamp-2 leading-5">{(en && p.textEn) || p.text}</span>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
