'use client';

import { useState } from 'react';
import { Ambulance, HeartPulse, ChevronLeft, ChevronRight } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import type { Tile } from '@/types/game';
import { TICK_MINUTES, TICKS_PER_DAY } from '@/games/isocity/config/realism';
import { activeAt, diagnoses, medicalStatus, patientHealth, recoveryUntil, residentAt,
  type MedicalCase } from '@/games/isocity/realism/healthcare';
import { ambulanceAvailable, emergencyEntrance } from '../cityLife/rescue';
import { formatCoordinates } from '../formatCoordinates';

type Watch = (vehicleId: number) => void;

function caseTimeline(c: MedicalCase, now: number) {
  const events = [['呼救', c.onset], ['出车', c.dispatched], ['接走', c.pickedUp],
    ['入院', c.admitted], ['出院', c.discharged]] as const;
  const times = new Map<number, string[]>();
  for (const [label, at] of events) if (at != null) {
    const labels = times.get(at) ?? [];
    labels.push(label);
    times.set(at, labels);
  }
  return Array.from(times, ([at, labels]) => {
    const days = Math.floor(now / TICKS_PER_DAY) - Math.floor(at / TICKS_PER_DAY);
    const minutes = (at % TICKS_PER_DAY) * TICK_MINUTES;
    const day = !days ? '' : days === 1 ? '昨日 ' : days + ' 天前 ';
    const clock = [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, '0')).join(':');
    return <span key={at} className="inline-flex items-center gap-1">
      <time className="tabular-nums text-slate-400">{day}{clock}</time>{labels.join('、')}
    </span>;
  });
}

function CaseRow({ c, tick, watch }: { c: MedicalCase; tick: number; watch?: Watch }) {
  const age = c.person.age;
  const status = medicalStatus(c, tick);
  return <details className="group rounded-lg bg-white/[.055] text-xs">
    <summary className="flex cursor-pointer list-none items-center gap-1.5 px-2 py-2">
      <ChevronRight className="shrink-0 text-slate-400 group-open:rotate-90" size={13}/>
      <span className="truncate text-slate-100">{c.person.name}</span>
      <span className="text-slate-300">{diagnoses[c.diagnosis]}</span>
      <span className={'ml-auto shrink-0 ' + (c.discharged != null ? 'text-emerald-300' : 'text-amber-200')}>{status}</span>
    </summary>
    <div className="space-y-1.5 px-3 pb-3 leading-5 text-slate-300">
      <p>病历 #{c.id} {age > 0 && ' · ' + age + ' 岁'} · {c.severity === 'serious' ? '重症' : '急症'} · 健康 {patientHealth(c,tick)}/100</p>
      <p>{c.home ? '住宅 ' + formatCoordinates(c.home) : '事故现场'}
        {c.hospital && ' → 医院 ' + formatCoordinates(c.hospital)}</p>
      <p className="flex flex-wrap gap-x-3">{caseTimeline(c, tick)}</p>
      {c.reason && <p className="text-amber-200">{c.reason}，条件恢复后自动重试</p>}
      {c.discharged != null && recoveryUntil(c) > tick && <p>还需休养 {Math.ceil((recoveryUntil(c)-tick)*TICK_MINUTES/60)} 小时</p>}
      {watch && c.vehicle && <button type="button" className="rounded-lg bg-teal-200 px-3 py-1 font-medium text-slate-950"
        onClick={() => watch(c.vehicle!.id)}>跟随救护车</button>}
    </div>
  </details>;
}

export function EmergencyList({ watch }: { watch: Watch }) {
  const { state: { healthcare, tick } } = useGame();
  if (!healthcare?.cases.length) return null;
  const ongoing = healthcare.cases.filter(c => c.discharged == null);
  const waiting = ongoing.filter(c => !c.vehicle).length;
  const recent = healthcare.cases.filter(c => c.discharged != null).slice(0, 3);
  return <div className="mt-2 space-y-1 text-xs">
    <div className="flex justify-between px-1 text-slate-300">
      <span>急救中 {ongoing.length - waiting} · 待派车 {waiting}</span>
      <span>已完成 {healthcare.completed}</span>
    </div>
    <div className="max-h-44 space-y-1 overflow-y-auto overscroll-contain">
      {[...ongoing, ...recent].map(c => <CaseRow key={c.id} c={c} tick={tick} watch={watch}/>)}
    </div>
  </div>;
}

export function MedicalPanel({ tile, watch }: { tile: Tile; watch?: Watch }) {
  const { state, requestCare } = useGame();
  const [selected, select] = useState<number | null>(null);
  const [message, notify] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const { x, y, building: b } = tile;
  const { healthcare, tick } = state;
  const clinic = b.type === 'hospital';
  const occupants = Math.floor(b.population);
  const atHome = clinic ? [] : activeAt(healthcare, x, y, tick);
  const slot = Math.min(occupants - 1, selected ?? atHome[0]?.person.slot ?? 0);
  const person = !clinic && residentAt(tile, slot, state.citizenGridOffset);
  if (!clinic && !person) return null;
  const cases = (healthcare?.cases ?? []).filter(c => clinic ?
    c.hospital?.x === x && c.hospital.y === y || c.vehicle?.stationX === x && c.vehicle.stationY === y :
    person && c.person.id === person.id && c.home?.type === b.type);
  const active = cases.find(c => recoveryUntil(c) > tick);
  const fleet = clinic ? cases.flatMap(c => c.vehicle ?? []) : [];
  const status = clinic ? !emergencyEntrance(state.grid, tile) ? '请检查供电、道路与运营状态' :
    ambulanceAvailable(fleet, tile) ? '救护车待命' : '急救任务中' : '';
  const browse = (i: number) => { select(i); notify(''); setBrowsing(false); };
  return <section className="space-y-2 rounded-xl border border-teal-200/15 bg-teal-300/[.045] p-3 text-xs">
    <div className="flex items-center gap-2">
      <HeartPulse size={15} className="text-teal-200"/>
      <h4 className="font-medium text-slate-100">{clinic ? '急诊与救护车' : '居民健康档案'}</h4>
      <span className="ml-auto text-slate-300">{clinic ? status : '救治或休养 ' + atHome.length + ' 人'}</span>
    </div>
    {clinic ? <p className="text-slate-300">当前接诊 {cases.filter(c => c.vehicle?.state === 'treating').length} 人 · 近期出院 {cases.filter(c => c.discharged != null).length} 人</p> :
      person && <>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="上一位住户" className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-30"
            disabled={!slot} onClick={() => browse(slot-1)}><ChevronLeft size={14}/></button>
          <button type="button" className="min-w-0 flex-1 rounded-lg bg-white/5 py-1.5 hover:bg-white/10"
            aria-label="选择住户" aria-expanded={browsing} onClick={() => setBrowsing(!browsing)}>
            <span className="font-medium">{person.name} · {person.age} 岁</span>
            <span className="ml-2 text-slate-400">{slot+1}/{occupants} ▾</span>
          </button>
          <button type="button" aria-label="下一位住户" className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-30"
            disabled={slot+1 >= occupants} onClick={() => browse(slot+1)}><ChevronRight size={14}/></button>
        </div>
        {browsing && <div className="max-h-40 overflow-y-auto overscroll-contain rounded-lg bg-slate-950/40 p-1">
          {Array.from({ length: occupants }, (_, i) => {
            const resident = residentAt(tile, i, state.citizenGridOffset);
            const record = atHome.find(c => c.person.slot === i);
            return resident && <button type="button" key={i} onClick={() => browse(i)} aria-pressed={i === slot}
              className="flex w-full gap-2 rounded-md p-2 hover:bg-white/10 aria-pressed:bg-teal-300/10">
              <span className="text-slate-400">{i + 1}</span>{resident.name} · {resident.age} 岁
              {record && <span className="ml-auto text-amber-200">{medicalStatus(record, tick)}</span>}
            </button>;
          })}
        </div>}
        <div className="flex items-center justify-between gap-2">
          <span className={active ? 'text-amber-200' : 'text-teal-200'}>健康 {active ? patientHealth(active,tick) : 100}/100</span>
          {active ? <span>{medicalStatus(active, tick)}</span> :
            <button type="button" disabled={b.onFire} className="flex items-center gap-1 rounded-lg bg-rose-400/15 px-2.5 py-2 text-rose-100 hover:bg-rose-400/25"
              onClick={() => { browse(slot); notify(requestCare(x, y, slot) ?? ''); }}><Ambulance size={14}/>模拟急症并呼救</button>}
        </div>
        {message && <p role="status" className="text-amber-200">{message}</p>}
        {active?.reason && <p className="text-amber-200">{active.reason}，将自动重试</p>}
      </>}
    {!state.speed && cases.some(c => c.discharged == null) && <p className="text-amber-200">游戏已暂停，恢复后继续救援</p>}
    {cases.length > 0 && <div className="max-h-48 space-y-1 overflow-y-auto overscroll-contain">
      {cases.map(c => <CaseRow key={c.id} c={c} tick={tick} watch={watch}/>)}
    </div>}
  </section>;
}
