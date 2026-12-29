'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Building2, Clock3, Hammer, Layers3, LoaderCircle, Moon, Mountain, Orbit, Pause, Play, Sun, Sunset } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { WeatherOverlay } from '../WeatherOverlay';
import { BuildPalette } from './BuildPalette';
import type { Car } from '../types';
import type { RoamCamera } from './camera';
import type { Scene } from './scene';

const views = [
  ['skyline', '天际线', Mountain],
  ['district', '街区', Building2],
  ['aerial', '俯瞰', Layers3],
] as const;
const times = [
  ['auto', '实时', Clock3],
  [12, '白天', Sun],
  [18.5, '黄昏', Sunset],
  [22, '夜晚', Moon],
] as const;

type Props = {
  initial: RoamCamera;
  cars: React.RefObject<Car[]>;
  mobile: boolean;
  hour: number;
  onClose: (view?: RoamCamera) => void;
};

export function RoamView({ initial, cars, mobile, hour, onClose }: Props) {
  const { state, setSpeed } = useGame();
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [time, setTime] = useState<typeof times[number][0]>('auto');
  const [building, setBuilding] = useState(false);
  const weather = state.clock?.weather;
  const overcast = time !== 'auto' ? 0 : weather === 'storm' ? 0.9 : weather === 'rain' ? 0.7
    : weather === 'cloudy' || weather === 'snow' ? 0.45 : 0;
  const snapshot = useRef({ grid: state.grid, speed: state.speed, hour, overcast });
  useEffect(() => {
    snapshot.current = { grid: state.grid, speed: state.speed, hour: time === 'auto' ? hour : time, overcast };
  }, [state.grid, state.speed, time, hour, overcast]);

  useEffect(() => {
    let closed = false;
    const fail = () => { if (!closed) setStatus('failed'); };
    // Load WebGL only when the player opens this view. The build camera remains mounted.
    import('./scene').then(({ createScene }) => {
      if (closed || !canvas.current) return;
      scene.current = createScene(canvas.current, initial, () => snapshot.current, () => cars.current, mobile, fail);
      setStatus('ready');
    }).catch(error => {
      console.error('无法加载 3D 城市', error);
      fail();
    });
    return () => {
      closed = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [initial, cars, mobile]);

  const leave = () => onClose(status === 'ready' ? scene.current?.location() : undefined);
  const resumeSpeed = useRef<1 | 2 | 3>(state.speed || 1);
  const toggleSpeed = () => {
    if (state.speed) resumeSpeed.current = state.speed;
    setSpeed(state.speed ? 0 : resumeSpeed.current);
  };
  const glass = 'flex items-center rounded-2xl bg-slate-950/75 text-white shadow-lg ring-1 ring-white/15 backdrop-blur-md';
  const button = 'flex items-center justify-center gap-1.5 rounded-xl px-3 h-10 text-sm font-medium hover:bg-white/15 focus-visible:outline-sky-300';
  return (
    <Dialog open onOpenChange={open => { if (!open) leave(); }}>
      <DialogContent
        data-fullscreen=""
        className="inset-0 z-[150] block max-w-none translate-y-0 overflow-hidden rounded-none border-0 bg-slate-900 p-0"
        onKeyDown={e => {
          if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key.toLowerCase() === 'v') { e.stopPropagation(); leave(); }
          if (e.code === 'Space' && e.target === canvas.current) { e.preventDefault(); toggleSpeed(); }
        }}
        onOpenAutoFocus={e => { e.preventDefault(); canvas.current?.focus(); }}
      >
        <canvas
          ref={canvas}
          tabIndex={0}
          aria-label="城市三维视图"
          onPointerDown={e => e.currentTarget.focus()}
          className="absolute inset-0 h-full w-full cursor-grab touch-none outline-none active:cursor-grabbing"
        />
        {time === 'auto' && <WeatherOverlay />}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/25 to-transparent" />
        <div className="absolute inset-x-3 top-[calc(1rem+env(safe-area-inset-top))] flex flex-wrap items-start justify-between gap-2 sm:inset-x-5">
          <div className={glass + ' p-1'}>
            <button type="button" className={button + ' max-sm:px-2'} onClick={leave} title="回到此处建造 (V / Esc)">
              <ArrowLeft size={17} /> 返回地图
            </button>
            <DialogTitle className="hidden max-w-48 truncate border-l border-white/20 px-4 text-sm sm:block">{state.cityName}</DialogTitle>
            <button type="button" className={button + ' max-sm:px-1.5'} onClick={toggleSpeed} aria-label={state.speed ? '暂停游戏' : '继续游戏'}>
              {state.speed ? <Pause size={15} /> : <Play size={15} />}
              <span className="font-mono text-xs">{String(state.hour).padStart(2, '0')}:{String(state.clock?.minute ?? 0).padStart(2, '0')}</span>
            </button>
          </div>
          <div className={glass + ' p-1'} role="group" aria-label="预览光照，不改变游戏时间">
            {times.map(([value, name, Icon]) => (
              <button type="button" key={name} title={name + '光照'} aria-label={name + '光照'} aria-pressed={time === value}
                className={button + ' max-sm:px-2 aria-pressed:bg-sky-200 aria-pressed:text-slate-950'}
                onClick={() => setTime(value)}>
                <Icon size={16} /><span className="hidden sm:inline">{name}</span>
              </button>
            ))}
          </div>
        </div>
        {status !== 'ready' && (
          <div role="status" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-slate-950/90 px-6 text-center text-sm text-slate-200">
            {status === 'failed' ? <p>无法启动 3D 视图，请检查浏览器是否支持 WebGL 2 和硬件加速。</p>
              : <><LoaderCircle className="animate-spin text-sky-300" /><span>正在生成城市景观…</span></>}
            <button className={button + ' bg-white/10'} onClick={leave}>返回建造</button>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-gradient-to-t from-black/45 to-transparent px-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-12">
          {building && status === 'ready' ? <BuildPalette scene={scene} canvas={canvas} onClose={() => setBuilding(false)} /> : (
            <div className={glass + ' pointer-events-auto p-1'} role="group" aria-label="镜头和建造">
              {views.map(([key, name, Icon]) => (
                <button type="button" key={key} className={button + ' max-sm:px-1.5'} onClick={() => scene.current?.preset(key)}>
                  <Icon size={16} className="text-sky-200" />{name}
                </button>
              ))}
              <button type="button" className={button + ' bg-sky-200/15 text-sky-100 max-sm:px-2'}
                onClick={() => { scene.current?.preset('build'); setBuilding(true); }}>
                <Hammer size={16} />建造
              </button>
            </div>
          )}
          <DialogDescription className={building ? 'sr-only' : 'flex items-center gap-2 rounded-full bg-slate-950/55 px-3 py-1.5 text-center text-xs text-white drop-shadow'}>
            <Orbit size={15} />{mobile ? '单指平移 · 双指滑动转向、俯仰 · 捏合缩放' : '左键拖动平移 · 右键拖动旋转和俯仰 · 滚轮缩放 · WASD 移动 · Q / E 转向 · Home 复位'}
          </DialogDescription>
        </div>
      </DialogContent>
    </Dialog>
  );
}
