'use client';
import { siteTile } from '@/games/isocity/freeBuildings';

import { useEffect, useMemo, useState, type RefObject } from 'react';
import { Flame, ShieldAlert, TriangleAlert } from 'lucide-react';
import type { AccidentIncident } from '@/games/isocity/realism/accidents';
import type { CrimeIncident } from '@/games/isocity/realism/crimeWatch';
import { buildingLot } from '../roadsideLots';
import { formatCoordinates } from '../formatCoordinates';
import { getBuildingSize } from '@/lib/simulation';
import type { GameState } from '@/types/game';
import { findFires } from '../gridFinders';
import { IncidentTooltip } from '../IncidentTooltip';
import type { EmergencyVehicle } from '../types';
import type { CameraFootprint, Scene } from './scene';

export interface IncidentSources {
  incidentsRef: RefObject<Map<string, CrimeIncident>>;
  accidentsRef: RefObject<Map<string, AccidentIncident>>;
  vehiclesRef: RefObject<EmergencyVehicle[]>;
}

interface Props extends IncidentSources {
  scene: Pick<Scene, 'project'>;
  view: CameraFootprint | null;
  state: GameState;
  viewport: { width: number; height: number };
  mobile: boolean;
}

const badges = {
  fire: [Flame, '火灾', 'bg-red-700 text-orange-100'],
  crime: [ShieldAlert, '治安案件', 'bg-blue-700 text-blue-50'],
  accident: [TriangleAlert, '交通事故', 'bg-amber-400 text-slate-950'],
} as const;
type Incident = { x: number; y: number; type: keyof typeof badges; serious?: boolean };
type Marker = Incident & { key: string; left: number; top: number };

// 只同步事件增减。案件倒计时、车辆到场进度由打开的提示独立读取。
function useLiveIncidents({ incidentsRef, accidentsRef }: IncidentSources) {
  const [events, setEvents] = useState<Incident[]>([]);
  useEffect(() => {
    let last: Incident[] = [];
    function sync() {
      const crimes = incidentsRef.current, accidents = accidentsRef.current;
      if (last.length === crimes.size + accidents.size && last.every(({ x, y, type }) =>
        (type === 'crime' ? crimes : accidents).has(x + ',' + y))) return;
      last = [
        ...Array.from(crimes.values(), ({ x, y }): Incident => ({ x, y, type: 'crime' })),
        ...Array.from(accidents.values(), ({ x, y, severity }): Incident => ({ x, y, type: 'accident', serious: severity === 'serious' })),
      ];
      setEvents(last);
    }
    const frame = requestAnimationFrame(sync);
    const timer = window.setInterval(sync, 300);
    return () => { cancelAnimationFrame(frame); window.clearInterval(timer); };
  }, [incidentsRef, accidentsRef]);
  return events;
}

// 与地名共用场景投影。标识始终位于建筑前方，近邻标识错层排列，缩远时优先保留火警。
export function projectIncidents(
  events: Incident[], grid: GameState['grid'], project: Scene['project'], viewport: Props['viewport'], mobile: boolean,
) {
  const markers: Marker[] = [];
  const gap = mobile ? 44 : 30;
  for (const event of events) {
    const { x, y, type } = event;
    const tile = siteTile(grid, x, y);
    if (!tile) continue;
    const { width, height } = getBuildingSize(tile.building.type, grid, x, y);
    const lot = buildingLot(grid, x, y);
    const point = project({ x: lot?.cx ?? x + (width - 1) / 2, y: lot?.cz ?? y + (height - 1) / 2 });
    if (point.x < 0 || point.x > viewport.width || point.y < 0 || point.y > viewport.height) continue;
    const left = Math.max(gap / 2, Math.min(viewport.width - gap / 2, point.x));
    const base = Math.max(gap / 2, point.y - gap / 2);
    const top = [base, base - gap, base + gap].find(t => t >= gap / 2 && t <= viewport.height - gap / 2 &&
      !markers.some(m => Math.abs(m.left - left) < gap && Math.abs(m.top - t) < gap));
    if (top !== undefined) markers.push({ ...event, key: type + ':' + x + ',' + y, left, top });
  }
  return markers;
}

export function IncidentMarkers3D(props: Props) {
  const { scene, view, state, viewport, mobile, incidentsRef, vehiclesRef } = props;
  const { grid, gridSize, speed } = state;
  const live = useLiveIncidents(props);
  const fires = useMemo(() => findFires(grid, gridSize).map(p => ({ ...p, type: 'fire' as const })), [grid, gridSize]);
  const markers = useMemo(() => view ? projectIncidents([...fires, ...live], grid, scene.project, viewport, mobile) : [],
    [view, fires, live, grid, scene, viewport, mobile]);
  const [open, setOpen] = useState<string | null>(null);
  const active = markers.find(m => m.key === open);
  if (open && !active) setOpen(null);
  if (!markers.length) return null;
  return (
    <div data-city-ui="incidents-3d" className="pointer-events-none absolute inset-0 z-10 select-none">
      {markers.map(({ key, x, y, left, top, type, serious }) => {
        const [Icon, title, color] = badges[type];
        return (
          <button key={key} type="button" aria-label={(serious ? '严重' : '') + title + ' (' + formatCoordinates({ x, y }) + ')'}
            aria-expanded={key === open} style={{ left, top }}
            className={'pointer-events-auto absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline-white ' +
              (mobile ? 'size-11' : 'size-7')}
            onPointerEnter={e => { if (e.pointerType === 'mouse') setOpen(key); }}
            onPointerLeave={e => { if (e.pointerType === 'mouse') setOpen(null); }}
            onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setOpen(key); }}
            onBlur={() => setOpen(null)}
            onClick={e => { e.currentTarget.focus({ preventScroll: true }); setOpen(key); }}
            onKeyDown={e => { if (e.key === 'Escape') setOpen(null); }}>
            <span className={'grid size-6 place-items-center rounded-full shadow-md ring-1 ring-white/90 ' + color}>
              <Icon size={16} aria-hidden />
            </span>
          </button>
        );
      })}
      {active && <div role="tooltip" className="absolute w-[240px] max-w-[calc(100%-1rem)]"
        style={{ left: Math.max(8, Math.min(active.left - 120, viewport.width - 248)),
          ...(active.top >= viewport.height / 2 ? { bottom: viewport.height - active.top + 18 } : { top: active.top + 18 }) }}>
        {active.type === 'accident'
          ? <div className="rounded-md bg-slate-950/90 p-2 text-center text-xs text-amber-200 shadow-lg">
            {active.serious ? '严重交通事故' : '轻微交通事故'} ({formatCoordinates(active)})
          </div>
          : <IncidentTooltip key={active.key} incident={{ x: active.x, y: active.y, type: active.type }}
            incidentsRef={incidentsRef} vehiclesRef={vehiclesRef} grid={grid} gridSize={gridSize} gameSpeed={speed} />}
      </div>}
    </div>
  );
}
