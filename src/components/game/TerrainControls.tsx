'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine, ArrowRight, ArrowUpFromLine, Check, Construction, Dices, LandPlot, MapPin, Mountain,
  MountainSnow, MoveHorizontal, Trees, Waves, X, type LucideIcon,
} from 'lucide-react';
import type { GameState, TerrainPreset } from '@/types/game';
import { useGame } from '@/context/GameContext';
import { createInitialGameState, DEFAULT_GRID_SIZE } from '@/lib/simulation';
import { citySites, cornerHeight, terrainLevel } from '@/games/isocity/terrain';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

export { TERRAIN_TOOLS } from './buildCatalog';
export const TERRAIN_ICONS = {
  terrain_raise: ArrowUpFromLine, terrain_lower: ArrowDownToLine, terrain_level: MoveHorizontal,
  terrain_river: Waves, terrain_bridge: Construction, terrain_tunnel: MountainSnow,
};

const PRESETS = {
  plain: { name: '平原', icon: LandPlot, hint: '开阔平地与湖泊，适合大规模开发' },
  hills: { name: '丘陵', icon: Trees, hint: '中心留有大片平地，林间缓坡适合建山居' },
  valley: { name: '山谷', icon: Mountain, hint: '沿河谷发展城区，用桥梁和隧道连接山间聚落' },
  coast: { name: '滨海', icon: Waves, hint: '背山面海，沿天然海湾规划滨水城区' },
} satisfies Record<TerrainPreset, { name: string; icon: LucideIcon; hint: string }>;

export function TerrainPresetPicker({ value, onChange, light = false }: {
  value: TerrainPreset;
  onChange: (p: TerrainPreset) => void;
  light?: boolean;
}) {
  return (
    <div role="group" aria-label="地图地形" className="space-y-2">
      <div className="grid grid-cols-4 gap-1.5">
        {(Object.keys(PRESETS) as TerrainPreset[]).map(id => {
          const { name, icon: Icon } = PRESETS[id];
          return (
            <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}
              className={light
                ? 'flex items-center justify-center gap-1 rounded-xl border border-[#d6e5f6] bg-white py-3 text-sm font-semibold text-[#456180] transition-colors hover:bg-sky-50 aria-pressed:border-[#1769ef] aria-pressed:bg-blue-50 aria-pressed:text-[#105bd5] aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-[#1769ef]'
                : 'flex items-center justify-center gap-1 rounded-md border border-current/20 px-1 py-2.5 text-sm transition-colors hover:bg-white/10 aria-pressed:border-emerald-400/70 aria-pressed:bg-emerald-400/15 aria-pressed:text-emerald-400'}>
              {light ? <Icon size={17} aria-hidden /> : id === value && <Check size={14} />}
              {name}
            </button>
          );
        })}
      </div>
      <p className="text-xs leading-relaxed opacity-75" aria-live="polite">{PRESETS[value].hint}</p>
    </div>
  );
}

export function TerrainBrushPicker() {
  const { state, setTerrainBrush } = useGame();
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-muted/75 p-0.5 text-foreground" role="group" aria-label="笔刷大小">
      {[0, 1, 2].map(r => (
        <button key={r} type="button" aria-pressed={(state.terrainBrush ?? 0) === r}
          onClick={() => setTerrainBrush(r)}
          className="rounded-full px-2 py-1 text-[11px] font-medium tabular-nums hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground max-sm:min-h-9">
          {r * 2 + 1} 格
        </button>
      ))}
    </div>
  );
}

// 直接采样将要开局的网格。换图、预览与开始建造之间不重新抽取种子。
function TerrainPreview({ city }: { city: GameState }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const { grid, gridSize: n } = city;
    const w = 470 / n, h = w * 0.53;
    const project = (x: number, y: number, z: number) => [500 + (x - y) * w, 94 + (x + y) * h - z * Math.min(7.3, w)];
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.lineJoin = 'round';
    const face = (points: number[][], color: string) => {
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = color;
      ctx.lineWidth = 1.05;
      ctx.stroke();
      ctx.fill();
    };
    // 预览每边最多画 100 段。保留最后一个边界点，山脊与接缝仍取实际顶点高度。
    const steps = Math.min(100, n);
    const coord = Array.from({ length: steps + 1 }, (_, i) => Math.round(i * n / steps));
    const corners = coord.map(y => coord.map(x => project(x, y, cornerHeight(grid, x, y))));
    for (let j = 0; j < steps; j++) for (let i = 0; i < steps; i++) {
      const x = coord[i], y = coord[j], right = coord[i + 1], bottom = coord[j + 1];
      const t = grid[y][x], z = terrainLevel(t);
      const a = corners[j][i], b = corners[j][i + 1], c = corners[j + 1][i + 1], d = corners[j + 1][i];
      if (right === n) face([b, c, project(right, bottom, -10), project(right, y, -10)], '#5c7995');
      if (bottom === n) face([d, c, project(right, bottom, -10), project(x, bottom, -10)], '#98b3c3');
      const variation = 2 * Math.sin(x * 1.3 + y) + 2 * Math.sin(y * .24 + x * .49);
      const light = Math.max(-18, Math.min(18, (d[1] - b[1]) * 1.3)) + variation;
      const color = t.building.type === 'water' ? `hsl(196 83% ${56 + variation}%)` :
        z >= 9 ? `hsl(197 39% ${85 + light * .65}%)` :
        z >= 6 ? `hsl(172 18% ${55 + light}%)` :
        `hsl(${91 + z * 5} 48% ${65 - 2 * z + light}%)`;
      face([a, b, c, d], color);
      if (t.building.type === 'tree') {
        const [px, py] = project(x + .5, y + .5, z);
        const top = py - w * (1.1 + ((x * 7 + y * 31) % 5) * .17);
        face([[px, top], [px - w * .42, py], [px, py + 1]], '#378d5c');
        face([[px, top], [px + w * .42, py], [px, py + 1]], '#16634e');
      }
    }
    const sites = citySites(n);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 32px sans-serif';
    for (const [site, label] of [[sites.airport, '机场'], [sites.port, '港口'], [sites.campus, '园区']] as const) {
      const { x, y, w, h } = site;
      const [cx, cy] = project(x + w / 2, y + h / 2, 0);
      ctx.beginPath();
      for (const [px, py] of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) {
        const [sx, sy] = project(px, py, 0);
        ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#103466';
      ctx.beginPath();
      ctx.roundRect(cx - 48, cy - 62, 96, 50, 16);
      ctx.fill();
      face([[cx - 10, cy - 13], [cx, cy], [cx + 10, cy - 13]], '#103466');
      ctx.fillStyle = '#fff';
      ctx.fillText(label, cx, cy - 26);
    }
    ctx.restore();
  }, [city]);
  return <canvas ref={ref} width={1000} height={640} className="mx-auto w-full max-w-[460px] drop-shadow-[0_8px_6px_rgba(27,98,173,0.2)]"
    role="img" aria-label={`${PRESETS[city.terrainPreset ?? 'hills'].name}地形预览，标注了机场、港口与园区的建议选址`} />;
}

export function NewTerrainDialog({ onCancel, onStart }: { onCancel: () => void; onStart: (state: GameState) => void }) {
  const [city, setCity] = useState(() => createInitialGameState(DEFAULT_GRID_SIZE, '我的城市', 'hills'));
  const [name, setName] = useState('');
  const preset = city.terrainPreset ?? 'hills';
  const roll = (p: TerrainPreset) => setCity(createInitialGameState(DEFAULT_GRID_SIZE, '我的城市', p));
  function submit() {
    const cityName = name.trim() || city.cityName;
    onStart({ ...city, cityName, cities: city.cities.map(c => ({ ...c, name: cityName })) });
  }
  return (
    <Dialog open onOpenChange={open => { if (!open) onCancel(); }}>
      <DialogContent className="!mx-auto !my-0 max-h-[92dvh] max-w-[540px] gap-4 overflow-y-auto overscroll-contain rounded-[26px] border-white bg-white p-4 text-[#103466] shadow-[0_24px_92px_rgba(7,42,90,0.25)] sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <DialogTitle className="text-xl font-bold tracking-normal sm:text-2xl">选择城市地形</DialogTitle>
            <DialogDescription className="mt-1 text-xs leading-relaxed text-[#53708e]">{city.gridSize} × {city.gridSize} 格 · 每格 20 米 · 可向四周扩建</DialogDescription>
          </div>
          <DialogClose aria-label="关闭" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#eff6ff] text-[#446487] transition-colors hover:bg-blue-100 hover:text-[#1769ef]">
            <X size={20} />
          </DialogClose>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#d6eeff] to-[#eff9ff] pb-3 pt-5 sm:pt-1">
          <TerrainPreview city={city} />
          <span className="absolute left-3 top-2.5 flex items-center gap-1 text-xs font-medium text-[#365e86]">
            <MapPin size={14} aria-hidden />建议选址 · 用途不限
          </span>
          <button type="button" onClick={() => roll(preset)} className="absolute bottom-1.5 right-1.5 flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#105bd5] shadow-sm transition-colors hover:bg-blue-50 sm:bottom-3 sm:right-3">
            <Dices size={16} aria-hidden />换一张
          </button>
        </div>
        <TerrainPresetPicker light value={preset} onChange={p => { if (p !== preset) roll(p); }}/>
        <form className="flex items-end gap-2 border-t border-[#e1ebf6] pt-4 sm:gap-3" onSubmit={e => { e.preventDefault(); submit(); }}>
          <label className="min-w-0 flex-1 text-sm font-semibold">
            城市名称
            <input value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder="我的城市"
              className="mt-2 block h-12 w-full rounded-xl border border-[#cbdff3] bg-[#f6faff] px-3 text-base font-normal placeholder:text-[#617f9d] focus:border-[#1769ef] focus:outline-none focus:ring-2 focus:ring-blue-100" />
          </label>
          <button type="submit" className="flex h-12 shrink-0 items-center gap-2 rounded-xl bg-[#1769ef] px-4 text-sm font-bold text-white shadow-[0_3px_0_#0f4cbc] transition-colors hover:bg-[#105bd5] sm:px-6 sm:text-base">
            开始建造<ArrowRight size={18} aria-hidden />
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
