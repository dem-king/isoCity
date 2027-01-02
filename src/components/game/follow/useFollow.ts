'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { CityLifeRuntime } from '../cityLife/engine';
import type { EmergencyVehicle, WorldRenderState } from '../types';
import {
  actorsOf, chooseActor, followSubject, indoors, lockOn, resolveActor, sameActor, selectable,
  type ActorKey, type ActorKind, type Fleet, type FollowFrame, type FollowMode, type Lock,
} from './targets';

type Point = { x: number; y: number };
type Options = {
  fleet: Fleet;
  requestAmbulance?: (center: Point) => EmergencyVehicle | string;
  runtime: RefObject<CityLifeRuntime>;
  world: RefObject<WorldRenderState>;
  enabled: boolean;
  cityId: string;
  version: number | undefined;
  onSelect: () => void;
};

export function useFollow({ fleet, requestAmbulance, runtime, world, enabled, cityId, version, onSelect }: Options) {
  const [lock, setLock] = useState<Lock | null>(null);
  const [mode, setMode] = useState<FollowMode>('chase');
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState('');
  const current = useRef({ lock, mode });
  useLayoutEffect(() => { current.current = { lock, mode }; }, [lock, mode]);

  const stop = useCallback(() => {
    setLock(null);
    setMenu(false);
    setNotice('');
    setMode('chase');
  }, []);
  // The simulation reuses local ids after loading, undo and city switches.
  const scope = cityId + '/' + version;
  const [previousScope, setScope] = useState(scope);
  if (scope !== previousScope) setScope(scope);
  if ((lock || menu) && (scope !== previousScope || !enabled)) stop();
  const select = useCallback((key: ActorKey, nextMode?: FollowMode) => {
    const actor = actorsOf(fleet).find(a => sameActor(a, key));
    if (!actor || indoors(actor)) return false;
    onSelect();
    setLock(lockOn(actor));
    // A manual selection ends automatic switching but preserves first-person view.
    setMode(nextMode ?? (current.current.mode === 'auto' ? 'chase' : current.current.mode));
    setMenu(false);
    setNotice('');
    return true;
  }, [fleet, onSelect]);

  const callAmbulance = useCallback((center: Point) => {
    const result = requestAmbulance?.(center);
    if (!result || typeof result === 'string') {
      setNotice(result ?? '暂时无法呼救');
      return false;
    }
    return select({ kind: 'ambulance', id: result.id }, 'chase');
  }, [requestAmbulance, select]);

  // Read the live refs, including board/alight changes, without mounting a new WebGL scene.
  const read = useCallback(() => {
    const actors = actorsOf(fleet);
    const { lock, mode } = current.current;
    const actor = lock && resolveActor(actors, lock);
    const pending = lock?.journeyId == null ? undefined :
      runtime.current.pending.find(p => p.journeyId === lock.journeyId);
    return { actors, actor, mode, pending, grid: world.current.grid, speed: world.current.speed, time: runtime.current.gameTime };
  }, [fleet, runtime, world]);

  const frame = useCallback((): FollowFrame => {
    const { actors, actor, mode, grid } = read();
    return { actors, subject: followSubject(actor, grid), mode };
  }, [read]);

  const choose = useCallback((center: Point, kind?: ActorKind, nextMode?: FollowMode) => {
    const actor = chooseActor(actorsOf(fleet), center, kind, current.current.lock ?? undefined);
    if (actor) return select(actor, nextMode);
    setNotice('暂时没有可跟随的目标');
    return false;
  }, [fleet, select]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!lock) return;
    let elapsed = 0;
    const timer = window.setInterval(() => {
      const { actors, actor, pending } = read();
      const ended = !actor && !pending;
      if (mode === 'auto' && world.current.speed && !document.hidden) {
        elapsed += 250;
        if (!followSubject(actor, world.current.grid) || elapsed >= 22000) {
          const available = actors.filter(a => selectable(a) && !sameActor(a, actor ?? lock));
          // Give each mode of transport a chance, even in a city full of pedestrians.
          const kinds = [...new Set(available.map(a => a.kind))];
          const kind = kinds[Math.floor(Math.random() * kinds.length)];
          const pool = available.filter(a => a.kind === kind);
          if (pool.length) {
            setLock(lockOn(pool[Math.floor(Math.random() * pool.length)]));
            return;
          }
        }
      }
      if (ended) {
        stop();
        setNotice('本次行程已结束');
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [lock, mode, read, world, stop]);

  return { lock, mode, setMode, menu, setMenu, notice, stop, select, choose, callAmbulance, read, frame };
}

export type FollowControls = ReturnType<typeof useFollow>;
