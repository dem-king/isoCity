'use client';

import { useEffect, useState } from 'react';
import { Ambulance, Bike, BusFront, CarFront, ChevronDown, ChevronRight, Crosshair, Eye, Film, Footprints, Orbit, Play, RotateCcw, Shuffle, TrainFront, X } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { EmergencyList } from '../panels/MedicalPanel';
import { patientHealth, treatmentSeconds } from '@/games/isocity/realism/healthcare';
import { describe } from './details';
import { sameActor, selectable, type ActorKind, type FollowMode } from './targets';
import type { FollowControls } from './useFollow';

const kinds = {
  ped: ['行人', Footprints], car: ['汽车', CarFront], bike: ['骑行', Bike],
  bus: ['公交', BusFront], train: ['列车', TrainFront], ambulance: ['救护车', Ambulance],
} as const;
const order = Object.keys(kinds) as ActorKind[];
const views = [
  ['chase', '第三人称', Orbit], ['eyes', '第一人称', Eye], ['auto', '电影', Film],
] as const;
const shell = 'pointer-events-auto w-[22.5rem] max-w-full rounded-2xl bg-slate-950/90 p-2 text-white shadow-xl ring-1 ring-white/15 backdrop-blur-md';
const icon = 'grid size-9 shrink-0 place-items-center rounded-xl text-slate-200 transition-colors hover:bg-white/15 focus-visible:outline-teal-300';

interface Props {
  follow: FollowControls;
  center: () => { x: number; y: number };
  onView: (mode: FollowMode) => void;
  reset: () => void;
}

export function FollowPanel({ follow, center, onView, reset }: Props) {
  const { state, setSpeed } = useGame();
  const { lock, mode, read, menu, setMenu, choose, stop } = follow;
  const [snapshot, setSnapshot] = useState(read);
  useEffect(() => {
    const update = () => setSnapshot(read());
    const frame = requestAnimationFrame(update);
    const interval = window.setInterval(update, 300);
    return () => { cancelAnimationFrame(frame); window.clearInterval(interval); };
  }, [lock, read, menu]);

  if (menu || !lock) {
    const available = snapshot.actors.filter(selectable);
    const queued = state.healthcare?.cases.some(c => c.discharged == null && !c.vehicle);
    return (
      <section data-city-ui="follow-picker" aria-label="选择跟随目标" className={shell + ' max-h-[75dvh] overflow-y-auto overscroll-contain'}>
        <div className="flex items-center gap-2 pl-2">
          <Crosshair size={16} className="text-teal-300" />
          <span className="mr-auto text-sm font-semibold">选择跟随目标</span>
          <button type="button" className={icon} aria-label="收起选择" onClick={() => setMenu(false)}><X size={16} /></button>
        </div>
        <div className="mt-1 grid grid-cols-6 gap-1 max-[375px]:grid-cols-3">
          {order.map(kind => {
            const [label, Icon] = kinds[kind];
            const count = available.filter(a => a.kind === kind).length;
            return <button key={kind} type="button" disabled={!count}
              aria-label={'跟随' + label} title={count ? '跟随' + label : '暂无' + label}
              onClick={() => choose(center(), kind)}
              className="flex flex-col items-center gap-1.5 rounded-xl bg-slate-800/90 py-3 text-xs hover:bg-teal-800/80 focus-visible:outline-teal-300 disabled:opacity-40">
              <Icon size={20} className="text-teal-200" />
              <span>{label} <span className="font-mono text-[10px] text-slate-300">{count}</span></span>
            </button>;
          })}
        </div>
        <button type="button" disabled={!state.speed} onClick={() => {
          if (follow.callAmbulance(center())) onView('chase');
        }} className="mt-2 flex w-full items-center gap-2 rounded-xl bg-rose-400/15 px-3 py-2.5 text-xs font-medium text-rose-100 hover:bg-rose-400/25 disabled:opacity-50">
          <Ambulance size={16} aria-hidden />{queued ? '调度待救居民' : '模拟居民呼救'}
          <span className="ml-auto text-slate-300">{state.speed ? '跟随救护车接诊' : '请先恢复游戏'}</span>
          <ChevronRight size={14} aria-hidden />
        </button>
        <EmergencyList watch={id => { if (follow.select({ kind: 'ambulance', id }, 'chase')) onView('chase'); }}/>
        <div className="mt-2 flex items-center justify-between gap-2 px-1 text-xs leading-5 text-slate-300">
          <span>{available.length ? '也可以直接点选街上的行人或车辆' : state.speed ? '暂无出行。住宅和商店接通道路后会有居民出门。' : '游戏已暂停，恢复后等待居民出门。'}</span>
          {!state.speed ? <button className="flex h-9 shrink-0 items-center gap-1 rounded-xl bg-white/10 px-2" onClick={() => setSpeed(1)}><Play size={13} />继续</button> :
            available.length > 0 && <button className="flex h-9 shrink-0 items-center gap-1 rounded-xl bg-teal-200 px-2 font-semibold text-slate-950 hover:bg-teal-100"
              onClick={() => {
                const a = available[Math.floor(Math.random() * available.length)];
                if (follow.select(a, 'auto')) onView('auto');
              }}><Shuffle size={14} />随机漫游</button>}
        </div>
      </section>
    );
  }
  const { name, status, color, route, activity, id } = describe(lock, snapshot, state);
  const kind = snapshot.actor?.kind ?? lock.kind;
  const Icon = kinds[kind][1];
  const rescue = snapshot.actor?.kind === 'ambulance' ? snapshot.actor.entity : undefined;
  const patient = rescue?.rescue?.patient;
  const record = patient && state.healthcare?.cases.find(c => c.id === patient.id);
  const next = snapshot.actors.some(a => a.kind === lock.kind && selectable(a) && !sameActor(a, snapshot.actor ?? lock));
  const summary = [status, route].filter(Boolean).join(' · ');
  return (
    <section className={shell} data-city-ui="follow" aria-label="跟随镜头">
      <div className="flex items-center gap-1">
        <button type="button" aria-label="切换跟随目标" title={summary} onClick={() => setMenu(true)}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-xl py-1 pl-1 text-left hover:bg-white/10">
          <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-teal-300/15 text-teal-200">
            <Icon size={21}/><span className="absolute bottom-1 right-1 size-2 rounded-full ring-1 ring-white/60" style={{ backgroundColor: color }} />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <span className="truncate">{name}</span><span className="font-mono text-[11px] font-normal text-teal-200">#{id}</span>
              {activity && !record && <span className="shrink-0 text-xs font-normal text-slate-300">{activity}</span>}
              <ChevronDown size={13} className="shrink-0" />
            </span>
            <span className="mt-0.5 block break-words text-balance text-xs leading-4 text-slate-300">{summary}</span>
          </span>
        </button>
        <button type="button" className={icon} onClick={reset} title="回正镜头" aria-label="回正镜头"><RotateCcw size={16} /></button>
        <button type="button" disabled={!next} className={icon + ' disabled:opacity-30'} aria-label="下一个目标" title="换一个同类目标" onClick={() => choose(center(), lock.kind)}><ChevronRight size={19} /></button>
        <button type="button" className={icon} aria-label="停止跟随" title="停止跟随 (Esc)" onClick={stop}><X size={17} /></button>
      </div>
      {record && rescue && <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-white/5 px-2 py-1.5 text-xs">
        <span className="mr-auto text-slate-100">{activity}</span>
        <span className="text-teal-200">健康 {patientHealth(record, state.tick)}/100</span>
        {rescue.state === 'treating' && <span className="flex items-center gap-1 text-slate-300">
          <progress aria-label="治疗进度" value={rescue.respondTime} max={treatmentSeconds(record.severity)}
            className="h-1 w-12 overflow-hidden rounded-full accent-teal-300"/>
          {Math.min(100, Math.floor(100 * rescue.respondTime / treatmentSeconds(record.severity)))}%
        </span>}
        {!state.speed && <button type="button" className="ml-auto flex shrink-0 items-center gap-1 rounded-lg bg-teal-200 px-2 py-2 font-semibold text-slate-950"
          onClick={() => setSpeed(1)}><Play size={13}/>继续救援</button>}
      </div>}
      <div className="mt-1.5 flex gap-1 rounded-xl bg-black/25 p-0.5" role="group" aria-label="跟随视角">
        {views.map(([key, title, View]) => <button key={key} type="button" aria-pressed={mode === key}
          onClick={() => onView(key)}
          title={key === 'auto' ? '自动运镜，定时切换目标' : title}
          className="flex h-10 flex-auto items-center justify-center gap-1 rounded-[10px] px-1 text-xs font-medium text-slate-200 hover:bg-white/10 aria-pressed:bg-teal-200 aria-pressed:text-slate-950">
          <View size={15} className="max-[360px]:hidden" />{title}
        </button>)}
      </div>
    </section>
  );
}
