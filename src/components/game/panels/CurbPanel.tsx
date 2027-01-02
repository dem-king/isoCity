'use client';

import { useEffect, useState, type RefObject } from 'react';
import { curbStats } from '@/components/game/cityLife/curbParking';
import type { CityLifeRuntime } from '@/components/game/cityLife/engine';

interface CurbPanelProps {
  runtimeRef: RefObject<CityLifeRuntime>;
  x: number;
  y: number;
}

const RADIUS = 5;
type Stats = ReturnType<typeof curbStats>;
type Snapshot = { x: number; y: number; nearby: Stats; city: Stats };

function unchanged(a: Stats, b: Stats) {
  return a.capacity === b.capacity && a.occupied === b.occupied && a.cars === b.cars &&
    a.bikes === b.bikes && a.waiting === b.waiting && a.rerouting === b.rerouting && a.diversions === b.diversions;
}

export function CurbPanel({ runtimeRef, x, y }: CurbPanelProps) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  useEffect(() => {
    let previous: Snapshot | null = null;
    const update = () => {
      const runtime = runtimeRef.current;
      if (!runtime.index) {
        previous = null;
        setSnapshot(null);
        return;
      }
      const nearby = curbStats(runtime, x, y, RADIUS);
      const city = curbStats(runtime);
      if (previous && unchanged(previous.nearby, nearby) && unchanged(previous.city, city)) return;
      previous = { x, y, nearby, city };
      setSnapshot(previous);
    };
    const first = window.requestAnimationFrame(update);
    const interval = window.setInterval(update, 500);
    return () => {
      window.cancelAnimationFrame(first);
      window.clearInterval(interval);
    };
  }, [runtimeRef, x, y]);

  if (!snapshot || snapshot.x !== x || snapshot.y !== y) return null;
  const { nearby, city } = snapshot;
  const free = nearby.capacity - nearby.occupied;
  const usage = nearby.capacity ? nearby.occupied / nearby.capacity : 0;
  const color = free === 0 ? 'text-amber-300' : 'text-emerald-400';
  return (
    <section aria-label="路边停车" className="space-y-1.5 rounded-md border border-sky-400/25 bg-sky-500/10 p-2.5 text-xs tabular-nums" data-city-ui>
      <div className="flex items-center justify-between gap-2 font-medium">
        <span className="text-sky-200">路边停车 · {RADIUS} 格内</span>
        <span className={color}>{!nearby.capacity ? '无路边车位' : free ? `空余 ${free} 位` : '已满'}</span>
      </div>
      {nearby.capacity > 0 && (
        <>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">汽车 {nearby.cars} · 非机动车 {nearby.bikes}</span>
            <span className="font-mono">{nearby.occupied} / {nearby.capacity} 位</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-background/60">
            <div className={`h-full transition-[width] ${usage >= .9 ? 'bg-amber-500' : 'bg-sky-400'}`}
              style={{ width: `${usage * 100}%` }} />
          </div>
        </>
      )}
      <div className="flex justify-between gap-2">
        <span className="text-muted-foreground">全城路边占用</span>
        <span className="font-mono">{city.occupied} / {city.capacity} 位</span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-muted-foreground">全城寻位</span>
        <span className={city.waiting ? 'text-amber-300' : undefined}>等待 {city.waiting} 辆 · 改道 {city.rerouting} 辆</span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-muted-foreground">本局累计改道</span>
        <span className="font-mono">{city.diversions} 次</span>
      </div>
    </section>
  );
}
