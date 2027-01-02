'use client';

import { siteTile } from '@/games/isocity/freeBuildings';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Building2, ChevronDown, Clock3, Crosshair, Grid2X2, Layers3, LoaderCircle, Moon, Mountain, Orbit, Sun, Sunset } from 'lucide-react';
import { buildingName } from '@/lib/zh';
import { getBuildingSize } from '@/lib/simulation';
import { isOrientedDecorType } from '@/games/isocity/types/orientation';
import { useGame } from '@/context/GameContext';
import { FollowPanel } from '../follow/FollowPanel';
import { WEATHER_NAMES } from '@/games/isocity/realism/clock';
import type { Weather } from '@/games/isocity/types/realism';
import { weatherForView } from './weatherFrame';
import type { FollowControls } from '../follow/useFollow';
import type { CitizenTarget } from '../citizenMap';
import type { CitizenMapActions } from '../useCitizenMap';
import type { OverlayMode } from '../types';
import type { AirWaterFleet } from './airWater3d';
import { cityFocus } from './camera';
import { IncidentMarkers3D, type IncidentSources } from './IncidentMarkers3D';
import type { CameraFootprint, Scene, Snapshot } from './scene';
import { DestinationPanel } from './assetPacks/transport/DestinationPanel';
import { LiftPanel } from './LiftPanel';
import { CityLabels3D } from './CityLabels3D';
import { CameraHelp, CameraModes, TouchMotion } from './CameraModes';
import type { CameraMode } from './freeCamera';
import { cameraInputBlocked, type LookState } from './freeInput';
import { useEditor3D, type CityEditor } from './useEditor3D';

const views = [
  ['build', '建造', Grid2X2],
  ['district', '街区', Building2],
  ['skyline', '天际线', Mountain],
  ['aerial', '俯瞰', Layers3],
] as const;
const times = [
  ['auto', '实时', Clock3],
  [12, '白天', Sun],
  [18.5, '黄昏', Sunset],
  [22, '夜晚', Moon],
] as const;
const glass = 'rounded-xl border border-white/15 bg-slate-950/85 text-white shadow-lg backdrop-blur-md';
const button = 'flex h-11 items-center justify-center gap-1.5 rounded-xl px-2.5 text-sm font-medium hover:bg-white/15 focus-visible:outline-sky-300 sm:h-10 sm:px-3';
type Props = {
  incidents: IncidentSources;
  cameraMode: CameraMode;
  setCameraMode: (mode: CameraMode) => void;
  follow: FollowControls;
  mobile: boolean;
  hour: number;
  trafficTime: RefObject<number>;
  fleet: AirWaterFleet;
  overlay: OverlayMode;
  editor: CityEditor;
  onFailure: (message: string) => void;
  onView?: (view: CameraFootprint) => void;
  rotate3DRef?: RefObject<((direction: 1 | -1) => void) | null>;
  viewport: { width: number; height: number };
  citizenMap?: CitizenMapActions | null;
  marker?: (CitizenTarget & { cityId: string; gridSize: number }) | null;
  showDistrictNames: boolean;
  navigationTarget?: CitizenTarget | null;
  onNavigate: (target: CitizenTarget) => void;
};

export function RoamView({ incidents, cameraMode, setCameraMode, follow, mobile, hour, trafficTime, fleet, overlay, editor, onFailure, onView,
  rotate3DRef, viewport, citizenMap, marker, showDistrictNames, navigationTarget, onNavigate }: Props) {
  const { state, togglePlacementOrientation, blueprintStamp } = useGame();
  const { frame, lock, menu, setMenu, mode, setMode, stop } = follow;
  const [initial] = useState(() => ({ ...cityFocus(state.grid), zoom: 1, rotation: 0 as const }));
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const [view, setView] = useState<CameraFootprint | null>(null);
  const [time, setTime] = useState<typeof times[number][0]>('auto');
  const [preview, setPreview] = useState<Weather | 'auto'>('auto');
  const [options, setOptions] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [indoors, setIndoors] = useState(false);
  const [look, setLook] = useState<LookState>('drag');
  const [noLanding, setNoLanding] = useState(false);
  const exploring = cameraMode !== 'build';
  if (!lock && immersive) setImmersive(false);
  const controls = useEditor3D(scene, editor, follow, exploring);
  const { districtMap, selectedTile, canFollow } = editor;
  const hint = canFollow && !mobile && !lock && !menu && !exploring && controls.hint;
  const hinted = hint && siteTile(state.grid, hint.point.x, hint.point.y)?.building.type;
  const hintedSize = hint && hinted && getBuildingSize(hinted, state.grid, hint.point.x, hint.point.y);
  const mapAction = !!districtMap || !!citizenMap || editor.pickingTool || !!blueprintStamp;
  const weatherEnabled = state.realism?.features?.weather !== false;
  const weather = weatherForView(state.clock, weatherEnabled, time === 'auto', preview);
  const previewLabel = weatherEnabled && preview !== 'auto' ? WEATHER_NAMES[preview] : null;
  const showRoadNames = !lock && !exploring && overlay === 'none';
  const readSnapshot = useEffectEvent((): Snapshot => ({
    state, overlay, districts: districtMap, hour: time === 'auto' ? hour : time, weather, trafficTime: trafficTime.current,
  }));
  const report = useEffectEvent((next: CameraFootprint) => {
    controls.clearHint();
    onView?.(next);
    if (!view || citizenMap || state.districts?.length || districtMap || showRoadNames || canFollow) setView(next);
  });
  const reportFailure = useEffectEvent(onFailure);

  useEffect(() => {
    let closed = false;
    let active: Scene | undefined;
    function fail() {
      if (!closed) reportFailure('3D 场景渲染中断，请重新加载场景。');
    }
    // Keep a single renderer and animation loop through edits, saves and undo.
    import('./scene').then(({ createScene }) => {
      if (closed || !canvas.current) return;
      if (!canvas.current.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' })) {
        reportFailure('未能启用 WebGL 2。请确认浏览器支持 WebGL 2，并已开启硬件加速。');
        return;
      }
      active = createScene(canvas.current, initial, () => readSnapshot(), mobile, fail, frame, fleet,
        next => report(next), setIndoors, setCameraMode, setLook);
      setCameraMode('build');
      setScene(active);
    }).catch(error => {
      console.error('无法加载 3D 城市', error);
      if (!closed) reportFailure('3D 场景加载失败，请检查网络连接后重试。');
    });
    return () => {
      closed = true;
      active?.dispose();
    };
  }, [initial, frame, mobile, fleet, setCameraMode]);

  useLayoutEffect(() => {
    if (!scene || !rotate3DRef) return;
    rotate3DRef.current = scene.rotate;
    return () => { rotate3DRef.current = null; };
  }, [scene, rotate3DRef]);

  const complete = useEffectEvent(onNavigate);
  useEffect(() => {
    if (!scene || !navigationTarget) return;
    stop();
    scene.navigate(navigationTarget);
    complete(navigationTarget);
  }, [scene, navigationTarget, stop]);

  useLayoutEffect(() => {
    if (mapAction) scene?.setCameraMode('build', { immediate: true });
  }, [scene, mapAction]);

  function changeCamera(next: CameraMode) {
    if (!scene) return;
    setOptions(false);
    setNoLanding(false);
    const tile = next === 'walk' && state.selectedTool === 'select' ? selectedTile ?? undefined : undefined;
    if (!scene.setCameraMode(next, { tile })) {
      setNoLanding(true);
      return;
    }
    if (next !== 'build') {
      controls.abort();
      stop();
      editor.setSite(null);
      editor.setSelectedTile(null);
    }
    canvas.current?.focus({ preventScroll: true });
  }

  const keyDown = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
        cameraInputBlocked(e.target)) return;
    const key = e.key.toLowerCase();
    if (scene?.exploring) return;
    if (key === 'escape' && options) setOptions(false);
    else if (key === 'escape' && controls.cancel()) { /* Consume only the innermost action. */ }
    else if (key === 't' && !mobile && !e.shiftKey) controls.sample();
    else if (key === 'f' && editor.toggleSnap) editor.toggleSnap();
    else if (editor.rotateLot && (e.code === 'BracketLeft' || e.code === 'BracketRight')) {
      editor.rotateLot((e.code === 'BracketLeft' ? -1 : 1) * (e.shiftKey ? 1 : 15));
    }
    else if (key === 'f' && isOrientedDecorType(state.selectedTool)) togglePlacementOrientation();
    else if (lock && key === 'h') setImmersive(v => !v);
    else if (lock && key === 'c') setMode(mode === 'chase' ? 'eyes' : 'chase');
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const handle = (event: KeyboardEvent) => keyDown(event);
    window.addEventListener('keydown', handle, true);
    return () => window.removeEventListener('keydown', handle, true);
  }, []);

  const dock = mobile ? (exploring ? 'top-[var(--mobile-canvas-inset,8px)] right-3'
    : 'bottom-[calc(var(--mobile-controls-bottom,7rem)-var(--mobile-base,0px)+3.25rem)] right-3')
    : selectedTile && state.selectedTool === 'select' ? 'top-4 right-[calc(var(--tile-panel-width)+2rem)]'
      : canFollow || exploring ? 'top-4 right-4' : 'top-24 right-4';
  const compact = mobile || viewport.width < 1020 || (!canFollow && !exploring) || !!selectedTile;
  return (
    <>
      <canvas ref={canvas} tabIndex={0} aria-label="城市三维视图"
        className={'absolute inset-0 h-full w-full touch-none outline-none ' +
          (!exploring && (controls.editing || editor.pickingTool) ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing')}
        {...(exploring ? {} : controls.bindings)}
        onPointerDown={e => {
          if (options) setOptions(false);
          if (noLanding) setNoLanding(false);
          if (exploring || scene?.exploring) return;
          if (immersive) { setImmersive(false); return; }
          controls.bindings.onPointerDown(e);
        }}
      />
      {hint && hinted && hintedSize && (
        <div role="tooltip" className={glass + ' pointer-events-none absolute z-10 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap px-3 py-1.5 text-xs'}
          style={{ left: Math.max(100, Math.min(viewport.width - 100, hint.left)), top: hint.top < 48 ? hint.top + 16 : hint.top - 42 }}>
          <span className="max-w-32 truncate font-medium">{buildingName(hinted)}</span>
          <span className="tabular-nums text-sky-200">{hintedSize.width} × {hintedSize.height}</span>
        </div>
      )}
      {scene ? <CityLabels3D scene={scene} view={view} state={state} viewport={viewport} mobile={mobile}
        citizenMap={citizenMap} marker={marker} districts={districtMap}
        showRoadNames={showRoadNames}
        showDistrictNames={showDistrictNames && !lock && !exploring && overlay === 'none'} /> :
        <div role="status" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-slate-950 text-sm text-slate-200">
          <LoaderCircle className="animate-spin text-sky-300" />正在生成城市景观…
        </div>}
      {scene && canFollow && !lock && !menu && !exploring && (
        <IncidentMarkers3D {...incidents} scene={scene} view={view} state={state} viewport={viewport} mobile={mobile} />
      )}
      {follow.notice && <div role="status" className="pointer-events-none absolute inset-x-0 top-1/4 z-30 text-center">
        <span className={glass + ' px-4 py-2 text-sm'}>{follow.notice}</span></div>}
      {noLanding && <div role="status" className={glass + ' pointer-events-none absolute left-1/2 top-1/3 z-30 -translate-x-1/2 p-3 text-sm'}>没有可供步行的陆地或道路</div>}
      {scene && cameraMode === 'walk' && <><LiftPanel scene={scene} mobile={mobile} /><DestinationPanel scene={scene} mobile={mobile} /></>}
      {scene && exploring && mobile && <TouchMotion scene={scene} fly={cameraMode === 'fly'} />}
      {scene && !districtMap && !immersive && (!exploring && (lock || menu) ?
        <div data-city-ui="follow-3d" className={'absolute z-[51] flex justify-end ' +
          (mobile ? 'top-[calc(var(--mobile-top)+0.5rem)] inset-x-3' : 'right-4 top-4 max-w-[calc(100%-2rem)]')}>
          <FollowPanel follow={follow} center={scene.location} reset={scene.resetFollowView}
            onView={next => {
              setMode(next);
              canvas.current?.focus();
            }} />
        </div> : (exploring || !mobile || canFollow) &&
        <div data-city-ui="camera-3d" data-mode={cameraMode} className={'absolute z-[41] ' + dock}>
          <div className={glass + ' flex items-center divide-x divide-white/15'}>
            {!mapAction && <CameraModes mode={cameraMode} compact={compact} onChange={changeCamera} />}
            {!exploring && <button type="button" className={button} aria-expanded={options} aria-label="镜头和光照"
              title={previewLabel ? `正在预览${previewLabel}，点击更改镜头和天气` : '镜头、光照和天气'}
              onClick={() => setOptions(v => !v)}>
              {(!compact || !previewLabel) && <Orbit size={17} className="text-sky-200" />}
              {previewLabel ? <span className="whitespace-nowrap text-sky-200">
                {compact ? <span className="block text-[10px] leading-3">预览</span> : '预览 · '}{previewLabel}
              </span> : !compact && '镜头'}
              <ChevronDown size={13} />
            </button>}
            {!exploring && canFollow && <button type="button" className={button} aria-label="跟随行人、车辆和列车"
              onClick={() => { setOptions(false); editor.setSelectedTile(null); setMenu(true); }}>
              <Crosshair size={16} className="text-teal-200" />{!compact && '跟随'}
            </button>}
          </div>
          {exploring && <CameraHelp mode={cameraMode} mobile={mobile} look={look} indoors={indoors} lock={scene.lockPointer} />}
          {options && <div className={glass + ' absolute grid w-[15rem] gap-2 p-2 text-xs ' +
            (mobile ? 'bottom-full right-0 mb-2 max-h-[50dvh] overflow-y-auto' : 'right-0 top-full mt-2')}>
            <div className="grid grid-cols-2 gap-1" role="group" aria-label="镜头位置">
              {views.map(([key, name, Icon]) => (
                <button type="button" key={key} className={button + ' bg-white/5'} onClick={() => {
                  scene.preset(key); setOptions(false); canvas.current?.focus();
                }}><Icon size={16} className="text-sky-200" />{name}</button>
              ))}
            </div>
            <div className="grid grid-cols-4 border-t border-white/15 pt-2" role="group" aria-label="预览光照，不改变游戏时间">
              {times.map(([value, name, Icon]) => (
                <button type="button" key={name} title={name + '光照'} aria-pressed={time === value}
                  className="flex flex-col items-center gap-1 rounded-lg py-1 hover:bg-white/10 aria-pressed:bg-sky-200 aria-pressed:text-slate-950"
                  onClick={() => setTime(value)}><Icon size={15} />{name}</button>
              ))}
            </div>
            {weatherEnabled && <label className="flex items-center justify-between gap-2 border-t border-white/15 pt-2">
              <span>天气预览</span>
              <select aria-label="天气预览" value={preview}
                onChange={event => setPreview(event.target.value as Weather | 'auto')}
                className="h-10 min-w-28 rounded-lg border border-white/15 bg-slate-800 px-2 text-sm focus-visible:outline-sky-300 sm:h-9">
                <option value="auto">{time === 'auto' ? '跟随城市' : '仅光照'}</option>
                {Object.entries(WEATHER_NAMES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
              </select>
            </label>}
            <p className="text-center text-[11px] text-slate-300">{weatherEnabled && preview !== 'auto' ? '天气预览仅改变画面，不影响城市模拟' :
              mobile ? '单指平移 · 双指旋转或缩放' : 'WASD 平移 · 右键旋转和俯仰 · 滚轮缩放'}</p>
          </div>}
        </div>)}
    </>
  );
}
