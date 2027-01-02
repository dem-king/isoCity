'use client';

import { useEffect, useState } from 'react';
import { DoorOpen } from 'lucide-react';
import type { Scene } from '../../scene';
import type { DestinationPrompt } from './destinations';

export function DestinationPanel({ scene, mobile }: { scene: Scene; mobile: boolean }) {
  const [hint, setHint] = useState<DestinationPrompt>();
  useEffect(() => {
    let last: DestinationPrompt | undefined;
    const sync = () => {
      const next = scene.destination();
      if (next?.action === last?.action && next?.info === last?.info) return;
      last = next;
      setHint(next);
    };
    const timer = window.setInterval(sync, 100);
    return () => window.clearInterval(timer);
  }, [scene]);
  if (!hint) return null;
  return (
    <section data-city-ui="transport-destination" aria-label="步行目的地"
      className={'pointer-events-none absolute left-1/2 z-[45] flex w-max max-w-[88vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/15 bg-slate-950/90 p-2 text-sm text-white shadow-xl ' +
        (mobile ? 'top-[calc(var(--mobile-canvas-inset,8px)+6.25rem)]' : 'bottom-[16%]')}>
      <span className="px-2 text-xs text-slate-200" role="status">{hint.info}</span>
      {hint.action && <button type="button" className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-xl bg-teal-200 px-3 font-semibold text-slate-950 hover:bg-teal-100"
        onClick={event => { scene.useDestination(); event.currentTarget.blur(); }}>
        <DoorOpen size={16} />{hint.action}
        {!mobile && <kbd className="rounded border border-black/25 px-1 text-xs">E</kbd>}
      </button>}
    </section>
  );
}
