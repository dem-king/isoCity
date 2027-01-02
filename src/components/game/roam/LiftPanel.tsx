'use client';

import { useEffect, useState } from 'react';
import { ArrowDownUp } from 'lucide-react';
import type { Scene } from './scene';
import { liftLabels, type LiftDisplay } from './manualLift';
import { cameraInputBlocked } from './freeInput';

export function LiftPanel({ scene, mobile }: { scene: Scene; mobile: boolean }) {
  const [panel, setPanel] = useState<LiftDisplay | null>(null);
  useEffect(() => {
    let last: LiftDisplay | null = null;
    const sync = () => {
      const current = scene.liftPanel();
      if (current?.phase === last?.phase && current?.floor === last?.floor && current?.target === last?.target &&
          current?.floors === last?.floors && current?.ready === last?.ready) return;
      last = current;
      setPanel(current);
    };
    // These keys are also available while the pointer is locked to the canvas.
    const handle = (event: KeyboardEvent) => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.repeat || cameraInputBlocked(event.target)) return;
      const p = scene.liftPanel();
      if (!p?.ready || p.phase) return;
      const next = event.key === 'PageUp' ? p.floor + 1 : event.key === 'PageDown' ? p.floor - 1 :
        event.key === '[' ? 0 : event.key === ']' ? p.floors - 1 : -1;
      if (scene.callLift(next)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const timer = window.setInterval(sync, 100);
    window.addEventListener('keydown', handle, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', handle, true);
    };
  }, [scene]);
  if (!panel) return null;
  const { floor, floors, ready, target, phase } = panel;
  return (
    <section aria-label="电梯" data-city-ui="lift-panel"
      className={'absolute z-[45] max-h-[50dvh] w-60 max-w-[90vw] overflow-auto rounded-2xl border border-white/15 bg-slate-950/90 p-3 text-xs text-white shadow-xl backdrop-blur-md ' +
        (mobile ? 'left-3 top-[calc(var(--mobile-canvas-inset,8px)+6rem)]' : 'right-4 top-1/2 -translate-y-1/2')}>
      <div role="status" className="flex items-center gap-2 font-medium">
        <ArrowDownUp size={16} className="text-sky-300" />
        <span className="text-lg tabular-nums">{floor + 1}F</span>
        {phase && target != null ? <>{liftLabels[phase]} · 前往 {target + 1}F</> :
          ready ? '请选择楼层' : '靠近电梯门选层'}
      </div>
      {!phase && ready && <>
        <div className="mt-2 grid grid-cols-5 gap-1">
          {Array.from({ length: floors }, (_, i) =>
            <button type="button" key={i} aria-label={'前往' + (i + 1) + '楼'} disabled={i === floor}
              className="h-10 rounded-lg bg-white/10 text-sm font-medium tabular-nums hover:bg-white/20 disabled:bg-sky-200 disabled:text-slate-900"
              onClick={event => { scene.callLift(i); event.currentTarget.blur(); }}>
              {i + 1}
            </button>)}
        </div>
        {!mobile && <div className="mt-2 text-[11px] text-slate-300">PgUp / PgDn 逐层 · [ 首层 · ] 顶层</div>}
      </>}
      {!phase && !ready && floor > 0 && <p className="mt-1 text-slate-300">乘电梯回到 1F 可离开大楼</p>}
    </section>
  );
}
