'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Building2, House, Store, TreePine, Trees, Undo2, Waypoints, X } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { canAffordMoney, formatMoney } from '@/lib/money';
import { TOOL_INFO } from '@/types/game';
import { checkSite, type Site } from './site';
import type { Scene } from './scene';

const tools = [
  ['road', '道路', Waypoints],
  ['house_small', '住宅', House],
  ['shop_small', '商店', Store],
  ['apartment_high', '公寓', Building2],
  ['park', '公园', Trees],
  ['tree', '树木', TreePine],
] as const;
type BuildTool = typeof tools[number][0];

type Props = {
  canvas: React.RefObject<HTMLCanvasElement | null>;
  scene: React.RefObject<Scene | null>;
  onClose: () => void;
};

export function BuildPalette({ scene, canvas, onClose }: Props) {
  const { state, placeAtTile, undo, canUndo } = useGame();
  const [tool, setTool] = useState<BuildTool>(() => tools.find(([id]) => id === state.selectedTool)?.[0] ?? 'house_small');
  const [site, setSite] = useState<Site | null>(null);
  const [notice, setNotice] = useState('点击空地选址');
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const { size = 1, cost } = TOOL_INFO[tool];
  const issue = !canAffordMoney(state.stats.money, cost) ? '资金不足' : site && checkSite(state.grid, site, tool);
  useEffect(() => {
    scene.current?.highlight(site, size, !issue);
  }, [site, size, issue, scene]);
  useEffect(() => {
    const surface = canvas.current, view = scene.current;
    if (!surface || !view) return;
    const cancel = () => { start.current = null; };
    const down = (e: PointerEvent) => {
      start.current = e.button === 0 && e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    };
    const move = (e: PointerEvent) => {
      const from = start.current;
      if (from && (from.id !== e.pointerId || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6)) cancel();
    };
    const up = (e: PointerEvent) => {
      move(e);
      if (!start.current) return;
      cancel();
      const hit = view.pick(e.clientX, e.clientY);
      setSite(hit);
      if (!hit) setNotice('请选择市内地块');
    };
    surface.addEventListener('pointerdown', down);
    surface.addEventListener('pointermove', move);
    surface.addEventListener('pointerup', up);
    surface.addEventListener('pointercancel', cancel);
    return () => {
      surface.removeEventListener('pointerdown', down);
      surface.removeEventListener('pointermove', move);
      surface.removeEventListener('pointerup', up);
      surface.removeEventListener('pointercancel', cancel);
      view.highlight(null, 1, false);
    };
  }, [canvas, scene]);

  const build = () => {
    if (!site || issue) return;
    placeAtTile(site.x, site.y, false, undefined, tool);
    scene.current?.refresh();
    setNotice('已放置，可继续选址');
    setSite(null);
  };
  return (
    <div className="pointer-events-auto max-w-full rounded-2xl bg-slate-950/85 p-1 text-white shadow-xl ring-1 ring-white/15 backdrop-blur-md">
      <div className="flex items-center justify-between gap-1 max-[359px]:gap-0 max-[359px]:[&_button]:min-w-0 max-[359px]:[&_button]:flex-1">
        {tools.map(([id, name, Icon]) => (
          <button type="button" key={id} aria-pressed={tool === id} title={name + ' ' + formatMoney(TOOL_INFO[id].cost)}
            className="flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-xs hover:bg-white/15 aria-pressed:bg-sky-200 aria-pressed:text-slate-950 sm:px-5"
            onClick={() => { setTool(id); setNotice('点击空地选址'); }}>
            <Icon size={17} />{name}
          </button>
        ))}
        <button type="button" onClick={onClose} aria-label="收起建造工具" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-white/15"><X size={17} /></button>
      </div>
      <div className="mt-1 flex items-center justify-between gap-1 border-t border-white/15 pt-1 text-xs">
        <button type="button" disabled={!canUndo} aria-label="撤销上一步" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-white/15 disabled:opacity-40"
          onClick={() => { if (undo()) { scene.current?.refresh(); setSite(null); setNotice('已撤销'); } }}>
          <Undo2 size={16} />
        </button>
        <span aria-live="polite" className={issue ? 'text-rose-300' : 'text-slate-200'}>
          {issue || (site ? `地块 ${site.x}, ${site.y}` : notice)} · {size}×{size}
        </span>
        <button type="button" onClick={build} disabled={!site || !!issue}
          className="h-10 rounded-xl bg-emerald-300 px-3 font-semibold text-slate-950 disabled:bg-white/10 disabled:text-white/65">
          确认建造 {formatMoney(cost)}
        </button>
      </div>
    </div>
  );
}
