'use client';

import { useRef, type PointerEvent } from 'react';
import { ArrowDown, ArrowUp, Footprints, Hammer, MousePointer2, Move, Navigation } from 'lucide-react';
import type { CameraMode } from './freeCamera';
import type { LookState } from './freeInput';
import type { Scene } from './scene';

const modes = [
  ['build', '建造', Hammer],
  ['fly', '自由飞行', Navigation],
  ['walk', '自由步行', Footprints],
] as const;

export function CameraModes({ mode, compact, onChange }: {
  mode: CameraMode; compact: boolean; onChange: (mode: CameraMode) => void;
}) {
  return (
    <div role="group" aria-label="3D 镜头模式" className="flex items-center gap-0.5 p-1">
      {modes.map(([key, name, Icon]) => (
        <button type="button" key={key} aria-pressed={mode === key} aria-label={name}
          title={key === 'build' && mode !== 'build' ? '返回建造 (Esc)'
            : key === 'walk' && mode === 'build' ? '从所选地块或画面中心附近开始步行' : name}
          className="flex h-11 min-w-11 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1.5 text-sm font-medium hover:bg-white/15 focus-visible:outline-sky-300 aria-pressed:bg-sky-200 aria-pressed:text-slate-950 sm:h-9 sm:px-2"
          onClick={() => onChange(key)}>
          {!compact && <Icon size={15} />}{compact ? name.slice(-2) : name}
        </button>
      ))}
    </div>
  );
}

export function CameraHelp({ mode, mobile, look, indoors, lock }: {
  mode: CameraMode; mobile: boolean; look: LookState; indoors: boolean; lock: () => void;
}) {
  const hint = mode === 'fly' ? (mobile ? '右侧升降' : '空格上升 · Ctrl 或 X 下降')
    : indoors ? '室内 · 留意出口和楼层提示' : '靠近入口步行或按提示进入';
  return (
    <div className="absolute right-0 top-full mt-1.5 flex w-max max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-2 text-xs leading-5 text-slate-100 shadow-lg backdrop-blur-md">
      <div role="status">
        {mobile ? <>左侧移动 · 拖动画面环视 · {hint}</> : <>
          WASD 移动 · Shift 加速 · {hint}<br />
          {look === 'locked' ? '移动鼠标环视' : look === 'unavailable' ? '无法锁定，请拖动环视' : '按住左键或触控板拖动环视'}
          <span className="text-sky-200"> · Esc 返回建造</span>
        </>}
      </div>
      {!mobile && look === 'drag' && <button type="button" onClick={lock}
        className="flex h-9 items-center gap-1 rounded-lg bg-white/10 px-2 hover:bg-white/20">
        <MousePointer2 size={14} />锁定鼠标
      </button>}
    </div>
  );
}

export function TouchMotion({ scene, fly }: { scene: Scene; fly: boolean }) {
  const knob = useRef<HTMLSpanElement>(null);
  const active = useRef<number | null>(null);
  function steer(e: PointerEvent<HTMLButtonElement>) {
    if (active.current !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2, y = e.clientY - rect.top - rect.height / 2;
    const scale = Math.max(32, Math.hypot(x, y));
    scene.steer(x / scale, -y / scale);
    if (knob.current) knob.current.style.transform = `translate(${x / scale * 30}px,${y / scale * 30}px)`;
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    if (active.current !== e.pointerId) return;
    active.current = null;
    scene.steer(0, 0);
    if (knob.current) knob.current.style.transform = '';
  }
  return (
    <div data-city-ui="touch-motion" className="pointer-events-none absolute inset-x-4 bottom-[calc(var(--mobile-controls-bottom,7rem)-var(--mobile-base,0px)+3.25rem)] z-[41] flex items-end justify-between select-none">
      <button type="button" aria-label="拖动摇杆移动" className="pointer-events-auto grid size-24 touch-none place-items-center rounded-full border border-white/35 bg-slate-950/50"
        onPointerDown={e => {
          if (active.current !== null && e.currentTarget.hasPointerCapture(active.current)) return;
          e.preventDefault();
          active.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          steer(e);
        }} onPointerMove={steer} onLostPointerCapture={release} onPointerCancel={release} onPointerUp={release}>
        <span ref={knob} className="grid size-10 place-items-center rounded-full bg-sky-200 text-slate-950"><Move size={20} /></span>
      </button>
      {fly && <div className="pointer-events-auto grid gap-1">
        {[1, -1].map(up => <button key={up} type="button" aria-label={up === 1 ? '上升' : '下降'}
          className="grid size-11 touch-none place-items-center rounded-full border border-white/35 bg-slate-950/70 text-white active:bg-sky-700"
          onPointerDown={e => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            scene.lift(up, true);
          }}
          onPointerUp={() => scene.lift(up, false)} onPointerCancel={() => scene.lift(up, false)}
          onLostPointerCapture={() => scene.lift(up, false)}>
          {up === 1 ? <ArrowUp /> : <ArrowDown />}
        </button>)}
      </div>}
    </div>
  );
}
