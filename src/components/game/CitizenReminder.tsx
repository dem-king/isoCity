'use client';

import { useEffect, useRef, useState } from 'react';
import { MapPin, MessagesSquare, X } from 'lucide-react';
import type { CitizenPost } from '@/games/isocity/feedback/types';
import { useGame } from '@/context/GameContext';
import { useCitizenEnglish, useCitizenFeedStatus, useCitizenReminderMode } from '@/components/game/panels/citizenFeedStore';
import { chooseCitizenReminder, hasCitizenLocation } from '@/components/game/citizenMap';

interface ReminderProps {
  mobile: boolean;
  visible: boolean;
  onLocate: (post: CitizenPost) => void;
  onRead: (id: string) => void;
}

export function CitizenReminder(props: ReminderProps) {
  const { state: { tick, id, citizenFeed } } = useGame();
  const mode = useCitizenReminderMode();
  const { muted, ignored, readTick } = useCitizenFeedStatus(citizenFeed, id, tick);
  const nextAllowed = useRef(0);
  if (!props.visible || muted || mode === 'badge') return null;
  const incoming = chooseCitizenReminder(citizenFeed, mode, ignored, tick, readTick);
  return <Banner key={id} {...props} incoming={incoming} nextAllowed={nextAllowed} />;
}

function Banner({ mobile, onLocate, onRead, incoming, nextAllowed }: ReminderProps & {
  incoming?: CitizenPost;
  nextAllowed: { current: number };
}) {
  const { state: { tick, gridSize, citizenFeed, grid } } = useGame();
  const en = useCitizenEnglish();
  const [shown, setShown] = useState<CitizenPost>();
  const [held, setHeld] = useState(false);
  const previous = useRef(tick);

  // Only surface newly simulated events. Never replay a save, backlog, or posts missed while building.
  useEffect(() => {
    const advanced = tick === previous.current + 1;
    previous.current = tick;
    if (!advanced || !incoming || shown || document.hidden || Date.now() < nextAllowed.current) return;
    const frame = requestAnimationFrame(() => {
      nextAllowed.current = Date.now() + 30_000;
      setShown(incoming);
    });
    return () => cancelAnimationFrame(frame);
  }, [incoming, tick, shown, nextAllowed]);

  useEffect(() => {
    if (!shown || held) return;
    const timer = window.setTimeout(() => setShown(undefined), 8000);
    return () => window.clearTimeout(timer);
  }, [shown, held]);

  if (!shown || !citizenFeed.some(p => p.id === shown.id)) return null;
  const title = shown.emergency ? (en ? 'Urgent' : '重大动态') : (en ? 'Featured' : '精选动态');
  const view = en ? 'Read post' : '读原帖';
  const visit = shown.scope === 'reference' ? (en ? 'View area' : '看参考点') : (en ? 'Locate' : '去现场');
  return (
    <aside aria-label={title} data-city-ui="citizen-alert"
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
      className={`absolute z-30 flex items-center gap-1 rounded-xl border border-white/15 bg-slate-950/95 p-1.5 text-xs text-white shadow-xl ${mobile
        ? 'inset-x-2 top-[calc(6.5rem+env(safe-area-inset-top))]'
        : 'right-40 top-3 w-[min(380px,calc(100%_-_180px))]'}`}>
      <button type="button" className="min-w-0 flex-1 rounded-lg px-2 py-1 text-left hover:bg-white/10"
        onClick={() => onRead(shown.id)} title={view}>
        <span className={`flex items-center gap-1.5 font-medium ${shown.emergency ? 'text-rose-300' : 'text-sky-300'}`}>
          <MessagesSquare size={14} />{title}<span className="truncate text-slate-300">{shown.author.name}</span>
          <span className="ml-auto shrink-0">{view}</span>
        </span>
        <span role="status" className="mt-1 line-clamp-2 break-words leading-5">{(en && shown.textEn) || shown.text}</span>
      </button>
      {hasCitizenLocation(shown, gridSize, grid) && (
        <button type="button" className="flex shrink-0 flex-col items-center gap-1 rounded-lg px-2 py-1 text-sky-300 hover:bg-sky-400/15"
          onClick={() => onLocate(shown)}><MapPin size={16} />{visit}</button>
      )}
      <button type="button" aria-label={en ? 'Dismiss' : '关闭提醒'} className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-white/10"
        onClick={() => { setHeld(false); setShown(undefined); }}><X size={15} /></button>
    </aside>
  );
}
