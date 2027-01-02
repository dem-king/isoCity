'use client';

import React, { useCallback, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Eraser, Eye, EyeOff, House, MapPinned, PencilLine, Plus,
  ScanLine, SquareDashedMousePointer, Trash2, X } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { districtsAt, isWall, DISTRICT_NAME_LIMIT, normalizeDistrictName, type District } from '@/games/isocity/districts';
import { freeBuildings, siteTile } from '@/games/isocity/freeBuildings';
import { isPedestrianGateType } from '@/games/isocity/types/orientation';
import type { GameState } from '@/types/game';
import { districtCenter, districtColor, type DistrictMap, type DistrictMode, type DistrictPoint } from './districtMap';

function tileAreas(state: GameState, x: number, y: number) {
  const { district, community } = districtsAt(state, x, y);
  const type = siteTile(state.grid, x, y)?.building.type;
  const found = new Set<District>();
  if (district) found.add(district);
  if (community) found.add(community);
  // Inspect either side of a shared wall without assigning its tile to either home.
  if (isWall(type) || isPedestrianGateType(type)) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const area = districtsAt(state, x + dx, y + dy).community;
      if (area) found.add(area);
    }
  }
  return [...found];
}

type Session = { city: string; size: number; id?: string; mode: DistrictMode };
export function useDistrictPlanner() {
  const { state, editDistrict, blueprintStamp } = useGame();
  const [session, setSession] = useState<Session | null>(null);
  const [showNames, setShowNames] = useState(true);
  const close = useCallback(() => setSession(null), []);
  const select = (id?: string, mode: DistrictMode = 'inspect') =>
    setSession({ city: state.id, size: state.gridSize, mode, id });
  if (session && (state.id !== session.city || state.gridSize !== session.size ||
      state.activePanel !== 'none' || state.selectedTool !== 'select' || blueprintStamp)) close();

  const area = session?.id ? state.districts?.find(d => d.id === session.id) : undefined;
  const mode = session && (!session.id || area) ? session.mode : 'inspect';
  const map: DistrictMap | null = session && {
    selected: area?.id, mode,
    inspect({ x, y }, label) {
      if (label) return select(label);
      const matches = tileAreas(state, x, y);
      const current = matches.findIndex(d => d.id === area?.id);
      // 小区优先，再次点击同一处可切换到上级城区。
      select(matches[current > 0 ? current - 1 : matches.length - 1]?.id);
    },
    paint(start, end) {
      if (mode === 'create') {
        const id = 'district-' + (crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'));
        const names = new Set(state.districts?.map(d => d.name));
        let n = 1;
        while (names.has(`第${n}区`)) n++;
        editDistrict({ type: 'paint', start, end, id, name: `第${n}区` });
        select(id);
      } else if (area?.kind === 'district' && mode !== 'inspect') {
        editDistrict({ type: 'paint', start, end, id: area.id, name: area.name, erase: mode === 'erase' });
      }
    },
  };
  return { map, area, select, close, showNames, setShowNames };
}
type Planner = ReturnType<typeof useDistrictPlanner>;

function AreaName({ area }: { area: District }) {
  const { editDistrict } = useGame();
  const [draft, setDraft] = useState<string | null>(null);
  const label = area.kind === 'community' ? '小区' : '城区';
  const Icon = area.kind === 'community' ? House : MapPinned;
  if (draft === null) return (
    <button type="button" className="flex min-h-9 w-full items-center gap-2 text-left text-xs" onClick={() => setDraft(area.name)}>
      <Icon className="shrink-0" size={15} style={{ color: districtColor(area) }} />
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 flex-1 break-all text-sm font-semibold">{area.name}</span>
      <span className="flex shrink-0 items-center gap-1 text-primary"><PencilLine size={13} />改名</span>
    </button>
  );
  const name = normalizeDistrictName(draft);
  return (
    <form className="flex items-center gap-1.5" onSubmit={event => {
      event.preventDefault();
      if (!name) return;
      editDistrict({ type: 'rename', id: area.id, name });
      setDraft(null);
    }}>
      <input autoFocus aria-label={label + '名称'} placeholder={label + '名称'} maxLength={DISTRICT_NAME_LIMIT}
        value={draft} onChange={event => setDraft(event.target.value)} onFocus={event => event.currentTarget.select()}
        onKeyDown={event => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) setDraft(null); }}
        className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background/70 px-2 text-base outline-none focus:border-primary sm:text-sm" />
      <button type="submit" disabled={!name} className="flex h-9 items-center gap-1 rounded-md bg-primary px-2 text-xs text-primary-foreground disabled:opacity-40">
        <Check size={14} />保存
      </button>
      <button type="button" aria-label="取消改名" onClick={() => setDraft(null)} className="grid size-8 place-items-center"><X size={15} /></button>
    </form>
  );
}

export function DistrictAddress({ x, y }: DistrictPoint) {
  const { state } = useGame();
  const areas = tileAreas(state, x, y);
  if (!areas.length) return null;
  return (
    <div className="col-span-full divide-y divide-border rounded-lg border border-border/70 bg-muted/40 px-2">
      {areas.map(area => <div key={area.id + area.name} className="py-1"><AreaName area={area} /></div>)}
    </div>
  );
}

const action = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border px-2 text-xs font-medium hover:bg-muted aria-pressed:border-sky-300/60 aria-pressed:bg-sky-400/15 aria-pressed:text-sky-200';
const icon = 'grid size-8 shrink-0 place-items-center rounded-lg text-slate-300 hover:bg-muted hover:text-white';

function AreaDetail({ area, planner }: { area: District; planner: Planner }) {
  const { state, editDistrict } = useGame();
  const [confirm, setConfirm] = useState(false);
  let residents = 0, jobs = 0;
  for (const cell of area.cells) {
    const b = state.grid[Math.floor(cell / state.gridSize)][cell % state.gridSize].building;
    residents += b.population;
    jobs += b.jobs;
  }
  for (const b of freeBuildings(state.grid)) {
    const [x, y] = b.freeLot;
    if (districtsAt(state, x, y)[area.kind]?.id !== area.id) continue;
    residents += b.population;
    jobs += b.jobs;
  }
  const mode = planner.map?.mode;
  return <>
    <AreaName key={area.name} area={area} />
    <dl className="grid grid-cols-3 divide-x divide-white/10 rounded-lg bg-black/20 py-2 text-center">
      {([['居民', residents], ['岗位', jobs], ['地块', area.cells.length]] as const).map(([label, count]) => (
        <div key={label} className="flex flex-col-reverse gap-0.5">
          <dt className="text-[11px] text-slate-400">{label}</dt>
          <dd className="text-sm font-bold tabular-nums">{count.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
    {area.kind === 'community' ? (
      <p className="text-xs leading-5 text-slate-300">边界跟随围墙。拆出缺口会解散小区，撤销拆除可恢复原名。</p>
    ) : confirm ? (
      <div className="flex flex-wrap items-center gap-2">
        <p className="w-full text-xs text-slate-200">移除城区名称和边界？建筑和小区会保留。</p>
        <button type="button" className={action} onClick={() => setConfirm(false)}>取消</button>
        <button type="button" className={action + ' text-rose-300'} onClick={() => {
          editDistrict({ type: 'remove', id: area.id });
          planner.select();
        }}>确认移除</button>
      </div>
    ) : (
      <div className="flex gap-2">
        {(['add', 'erase'] as const).map(tool => (
          <button type="button" key={tool} className={action + ' flex-1'} aria-pressed={mode === tool}
            onClick={() => planner.select(area.id, mode === tool ? 'inspect' : tool)}>
            {tool === 'add' ? <><SquareDashedMousePointer size={15} />扩画</> : <><Eraser size={15} />擦除</>}
          </button>
        ))}
        <button type="button" aria-label="移除城区" title="移除城区" className={icon + ' self-center hover:text-rose-300'}
          onClick={() => { planner.select(area.id); setConfirm(true); }}><Trash2 size={15} /></button>
      </div>
    )}
  </>;
}

export function DistrictPanel({ planner, onLocate, mobile }: {
  planner: Planner; onLocate: (point: DistrictPoint) => void; mobile: boolean;
}) {
  const { state } = useGame();
  const { map, area, select, close, showNames, setShowNames } = planner;
  if (!map) return null;
  const drawing = map.mode !== 'inspect';
  const districts = state.districts?.filter(d => d.kind === 'district') ?? [];
  const communities = state.districts?.filter(d => d.kind === 'community') ?? [];
  const position = mobile
    ? 'inset-x-2 top-[calc(var(--mobile-top)+6px)] max-h-[min(39dvh,310px)] mx-auto w-auto max-w-[360px] landscape:inset-x-auto landscape:left-2 landscape:w-[272px] landscape:max-h-[calc(100%-var(--mobile-top)-var(--mobile-controls-bottom,7rem)-16px)]'
    : 'left-4 top-4 w-[292px] max-h-[calc(100%-7rem)]';
  return (
    <section data-city-ui="districts" aria-label="城区与小区"
      className={`absolute z-30 flex flex-col gap-2 overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur-md ${position}`}>
      <header className="flex items-center gap-1">
        {area || drawing ?
          <button type="button" className={icon} aria-label="返回区域列表" onClick={() => select()}><ArrowLeft size={17} /></button>
          : <MapPinned size={18} className="mx-1 text-sky-300" />}
        <h2 className="flex-1 text-sm font-semibold">{map.mode === 'create' ? '新建城区' : '城区与小区'}</h2>
        <button type="button" className={icon} aria-pressed={showNames} aria-label="普通地图显示地名"
          title={showNames ? '在普通地图隐藏地名' : '在普通地图显示地名'} onClick={() => setShowNames(!showNames)}>
          {showNames ? <Eye size={16} /> : <EyeOff size={16} />}
        </button>
        <button type="button" className={icon} aria-label="关闭城区与小区" onClick={close}><X size={17} /></button>
      </header>
      {area ? <AreaDetail key={area.id} area={area} planner={planner} /> : !drawing && <>
        <button type="button" className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-sky-300 text-sm font-semibold text-slate-950 hover:bg-sky-200"
          onClick={() => select(undefined, 'create')}><Plus size={16} />新建城区</button>
        <div className="space-y-3">
          {([['城区', districts], ['小区', communities]] as const).map(([label, items]) => (
            <div key={label}>
              <h3 className="mb-1 flex items-center gap-2 text-xs font-medium text-slate-300">
                {label}<span className="tabular-nums text-slate-400">{items.length}</span>
                <span className="h-px flex-1 bg-white/10" />
                <span className="text-[11px] text-slate-400">{label === '城区' ? '手动划定' : '围墙识别'}</span>
              </h3>
              {!items.length && <p className="text-xs leading-5 text-slate-400">{label === '城区'
                ? '拖动框选城区，现有建筑和用地保持不变。'
                : '用围墙围住住宅或住宅用地，转角要连上。出入口可用小区大门。'}</p>}
              {items.map(item => (
                <button key={item.id} type="button" title={item.name} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-1.5 text-left text-sm hover:bg-white/10"
                  onClick={() => { select(item.id); onLocate(districtCenter(item.cells, state.gridSize)); }}>
                  <span className="size-2.5 shrink-0 rounded-sm" style={{ background: districtColor(item) }} />
                  <span className="flex-1 truncate">{item.name}</span>
                  <span className="text-xs tabular-nums text-slate-400">{item.cells.length} 格</span>
                  <ChevronRight className="text-slate-400" size={14} />
                </button>
              ))}
            </div>
          ))}
        </div>
      </>}
      {drawing && <div className="flex items-center gap-2 rounded-lg bg-sky-300/10 px-2.5 py-2 text-xs leading-5 text-sky-100">
        <ScanLine size={18} className="shrink-0 text-sky-300" />
        <p>{map.mode === 'erase' ? '拖动框选，移出当前城区。' : '拖动框选，重叠地块将划入此区。'}{mobile ? '双指平移地图。' : '右键拖动可平移。'}</p>
        <button type="button" className={action + ' shrink-0'} onClick={() => select(area?.id)}>{area ? '完成' : '取消'}</button>
      </div>}
    </section>
  );
}
