'use client';

import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, Plus, Grid2X2, MoveUpRight, Spline, Undo2, X } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { TOOL_INFO } from '@/types/game';
import { isElevatedRoadTool, type DeckLevel, type RoadAccess } from '@/games/isocity/elevated';
import { levelFromMeters, levelMeters, MAX_DECK_METERS, MIN_DECK_METERS, rampSpan } from '@/games/isocity/roadHeight';
import { isWall } from '@/games/isocity/districts';
import { ORIENTATION_LABELS } from '@/games/isocity/types/orientation';
import { ROAD_MODE_KEYS, type RoadMode, type RoadProfile, type RoadSketch, type SketchTool } from './roadSketch';
import { useBuildMessages } from './useBuildMessages';
import { ToolThumb } from './ToolThumb';

const modes = [
  { id: 'free', label: '自由', icon: MoveUpRight, help: '向任意方向拖动，松开铺设直线' },
  { id: 'curve', label: '曲线', icon: Spline, help: '依次选起点、控制点和终点' },
  { id: 'grid', label: '网格', icon: Grid2X2, help: '点按放置一格，拖动沿网格铺设' },
] as const;

const accessOptions = [
  { id: 'both', label: '主线', icon: MoveUpRight, help: '双向通行，异层跨越，同层相接' },
  { id: 'entrance', label: '入口', icon: ArrowUpRight, help: '地面 → 高架，单向驶入' },
  { id: 'link', label: '联络', icon: Spline, help: '连接不同高度的两条高架，沿绘制方向通行' },
  { id: 'exit', label: '出口', icon: ArrowDownRight, help: '高架 → 地面，单向驶出' },
] as const;

const profiles = [
  { id: 'auto', label: '自动落坡', help: '空地两端接地，中间架桥' },
  { id: 'up', label: '上桥', help: '从地面起坡，终点保留桥面' },
  { id: 'down', label: '下桥', help: '从桥面起建，终点落到地面' },
  { id: 'deck', label: '自定两端', help: '在空地保留桥面，起点和终点可以不同高' },
] as const;

interface Props {
  profile: RoadProfile;
  onProfile: (value: RoadProfile) => void;
  anchor?: string;
  groundStart?: boolean;
  height: DeckLevel;
  startHeight: DeckLevel;
  onStartHeight: (value: DeckLevel) => void;
  heightStep: number;
  onHeightStep: (meters: number) => void;
  onHeight: (height: DeckLevel) => void;
  access: RoadAccess;
  onAccess: (access: RoadAccess) => void;
  tool: SketchTool;
  mode: RoadMode;
  onMode: (mode: RoadMode) => void;
  phase?: RoadSketch['phase'];
  onBack: () => void;
  detail?: string;
  invalid: boolean;
  mobile: boolean;
}

function MeterField({ label, level, onChange, locked, mobile }: {
  label: string; level: DeckLevel; onChange: (height: DeckLevel) => void; locked?: boolean; mobile: boolean;
}) {
  // 允许输入小数点或临时清空。合法值即时预览，失焦后统一到 0.1 米。
  const [edit, setEdit] = React.useState<string>();
  return (
    <label className="flex shrink-0 items-center gap-1 whitespace-nowrap text-muted-foreground">
      {label}
      <input type="number" inputMode="decimal" min={MIN_DECK_METERS} max={MAX_DECK_METERS} step={0.1}
        aria-label={label + '高度（米）'} value={edit ?? levelMeters(level)} disabled={locked}
        onFocus={e => e.currentTarget.select()}
        onChange={e => {
          const value = e.currentTarget.valueAsNumber;
          setEdit(e.currentTarget.value);
          if (value >= MIN_DECK_METERS && value <= MAX_DECK_METERS) onChange(levelFromMeters(value));
        }}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        onBlur={e => {
          const value = e.currentTarget.valueAsNumber;
          if (Number.isFinite(value) && edit !== undefined) onChange(levelFromMeters(value));
          setEdit(undefined);
        }}
        className={`w-[3.1rem] appearance-none rounded-md border border-border bg-background text-center font-medium tabular-nums text-foreground focus:border-primary disabled:opacity-70 [&::-webkit-inner-spin-button]:appearance-none ${mobile ? 'h-9 text-base' : 'h-8 text-sm'}`} />
      米
    </label>
  );
}

function HeightControls({ height, onHeight, profile, heightStep, onHeightStep, mobile }: Props) {
  const meters = levelMeters(height);
  const adjust = (delta: number) => onHeight(levelFromMeters(meters + delta));
  const button = `inline-flex shrink-0 items-center justify-center rounded-md bg-muted text-foreground hover:bg-primary/15 disabled:opacity-30 ${mobile ? 'size-9' : 'size-8'}`;
  return (
    <div role="group" aria-label="桥面高度" className="mt-1 flex items-center gap-1 px-1">
      <MeterField label={profile === 'deck' ? '终点' : '桥面'} level={height} onChange={onHeight} mobile={mobile} />
      <button type="button" className={button} title="降低桥面（PageDown）" aria-label="降低桥面" aria-keyshortcuts="PageDown"
        disabled={meters <= MIN_DECK_METERS} onClick={() => adjust(-heightStep)}><Minus size={15} /></button>
      <input type="range" min={MIN_DECK_METERS} max={MAX_DECK_METERS} step={0.1} value={meters}
        aria-label="调节高度" aria-valuetext={meters + ' 米'} title="拖动调整高度，按住 Shift 加 PageUp 或 PageDown 微调 0.1 米"
        onChange={e => onHeight(levelFromMeters(e.currentTarget.valueAsNumber))}
        className="h-8 min-w-0 flex-1 cursor-pointer touch-none accent-primary" />
      <button type="button" className={button} title="升高桥面（PageUp）" aria-label="升高桥面" aria-keyshortcuts="PageUp"
        disabled={meters >= MAX_DECK_METERS} onClick={() => adjust(heightStep)}><Plus size={15} /></button>
      <label className="flex shrink-0 items-center gap-1 whitespace-nowrap text-muted-foreground">
        {!mobile && '步长'}
        <select aria-label="高度调节步长" title="每次点击 − / + 或按 PageUp / PageDown 调整的高度"
          className={`rounded-md border border-border bg-background px-1 text-foreground ${mobile ? 'h-9' : 'h-8'}`}
          value={heightStep} onChange={e => { onHeightStep(Number(e.target.value)); e.target.blur(); }}>
          {[0.1, 1, 5, 7.2].map(n => <option key={n} value={n}>{mobile && '±'}{n} 米</option>)}
        </select>
      </label>
    </div>
  );
}

export function RoadConstructionBar(props: Props) {
  const { tool, mode, onMode, height, onHeight, startHeight, onStartHeight, access, onAccess, profile, onProfile, anchor, groundStart, phase, onBack, detail, invalid, mobile } = props;
  const { currentStyle, setTool, placementOrientation, togglePlacementOrientation } = useGame();
  const m = useBuildMessages();
  const info = TOOL_INFO[tool];
  const fence = isWall(tool);
  const exit = fence ? '退出围栏建造' : '退出铺路';
  const elevated = isElevatedRoadTool(tool);
  const directional = tool === 'road_oneway' || tool === 'road_ramp';
  const hint = elevated && mode === 'curve'
    ? phase === 'end' ? invalid ? '③ 移动终点重试' : '③ 点终点建造'
      : phase === 'bend' ? '② 点击设置弯度' : '① 点起点，再定弯度和终点'
    : elevated ? phase === 'drag' ? '松开建造' : '按住拖动，松开建造'
    : mode === 'curve'
    ? phase === 'end' ? '③ 选终点，确认铺设' : phase === 'bend' ? '② 选控制点，调整弧度' : '① 选起点 → 控制点 → 终点'
    : mode === 'grid' ? '点按放置一格，拖动沿网格铺设'
    : fence ? '向任意方向拖动，靠近端点自动连接' : '向任意方向拖动，松开铺设';
  const optionClass = (selected: boolean) => `inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 font-medium transition-colors ${mobile ? 'h-10' : 'h-8'} ${selected ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-background/70 hover:text-foreground'}`;
  const note = fence && !mobile ? '围住住宅后自动识别小区'
    : elevated && access === 'link' ? '连接两条不同层的主线，沿绘制方向通行'
    : elevated && access === 'both' && profile === 'up' ? `地面 → 桥面 · 起点留 ${rampSpan(height)} 格缓坡`
    : elevated && access === 'both' && profile === 'down' ? `桥面 → 地面 · 终点留 ${rampSpan(startHeight)} 格缓坡`
    : elevated && access === 'both' ? profile === 'deck'
      ? startHeight === height ? '空地保留桥面 · 两端高度可分别设置'
        : `高差 ${Number(Math.abs(levelMeters(height) - levelMeters(startHeight)).toFixed(1))} 米 · 预留 ${rampSpan(height, startHeight)} 格缓坡`
      : `空地两端各留 ${rampSpan(height)} 格缓坡`
    : elevated ? `${access === 'entrance' ? '地面 → 高架' : '高架 → 地面'} · 一端接主线，另一端接地` : directional ? '沿绘制方向通行' : '';
  return (
    <div data-city-ui="road-construction" className={`absolute left-1/2 z-40 ${elevated ? mobile ? 'w-[96%]' : 'w-[476px]' : 'w-max'} max-w-[96%] -translate-x-1/2 cursor-default rounded-xl border border-border bg-card/95 p-1.5 text-xs text-foreground shadow-lg backdrop-blur-md ${mobile ? 'top-[var(--mobile-canvas-inset,8px)]' : 'top-3'}`}>
      <div className="flex items-center justify-between gap-1">
        {!mobile && (
          <span className="flex items-center gap-1.5 whitespace-nowrap pl-1 pr-2 font-medium">
            <ToolThumb tool={tool} pack={currentStyle} size={26} />
            {m(info.name)}
            <span className="text-[11px] tabular-nums text-muted-foreground">${info.cost}/格</span>
          </span>
        )}
        <div role="group" aria-label={fence ? '围栏绘制方式' : '道路绘制方式'} className="flex flex-1 items-center gap-0.5 rounded-lg bg-muted/75 p-0.5">
          {modes.filter(({ id }) => fence || id !== 'grid').map(({ id, label, icon: Icon, help }) => (
            <button type="button" key={id} onClick={() => onMode(id)} aria-pressed={mode === id}
              aria-keyshortcuts={ROAD_MODE_KEYS[id]} title={`${help}（${ROAD_MODE_KEYS[id]}）`}
              className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 font-medium transition-colors ${mobile ? 'h-11' : 'h-8'} ${mode === id ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-background/70 hover:text-foreground'}`}>
              <Icon size={15} aria-hidden />{label}
              {!mobile && <kbd aria-hidden className="ml-0.5 hidden font-mono text-[10px] opacity-70 lg:inline">{ROAD_MODE_KEYS[id]}</kbd>}
            </button>
          ))}
        </div>
        {mode === 'curve' && (
          <button type="button" title="撤回上一个点" aria-label="撤回上一个点" disabled={!phase} onClick={onBack}
            className={`inline-flex ${mobile ? 'size-11' : 'size-8'} items-center justify-center rounded-md hover:bg-muted disabled:opacity-30`}><Undo2 size={16} /></button>
        )}
        {mode === 'grid' && tool === 'community_fence' && (
          <button type="button" title={mobile ? '切换放置朝向' : '切换放置朝向（F）'} onClick={togglePlacementOrientation}
            className={`whitespace-nowrap rounded-md text-primary hover:bg-muted ${mobile ? 'h-11 min-w-11 px-1' : 'h-8 px-2'}`}>
            {placementOrientation === undefined ? (mobile ? '自动' : '自动对齐') : ORIENTATION_LABELS[placementOrientation]}
          </button>
        )}
        <button type="button" title={mobile ? exit : `${exit}（Esc / 右键）`} aria-label={exit} onClick={() => setTool('select')}
          className={`inline-flex ${mobile ? 'size-11' : 'size-8'} items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground`}><X size={17} /></button>
      </div>
      {elevated && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
          <div role="group" aria-label="主线与匝道" className="flex flex-auto items-center gap-0.5 rounded-lg bg-muted/75 p-0.5">
            {accessOptions.map(({ id, label, icon: Icon, help }) => (
              <button type="button" key={id} onClick={() => onAccess(id)} aria-pressed={access === id}
                title={help} className={optionClass(access === id)}>
                {!mobile && <Icon size={14} aria-hidden />}{label}
              </button>
            ))}
          </div>
          {access === 'both' && !mobile && <div role="group" aria-label="常用高度" className="flex gap-0.5 rounded-lg bg-muted/75 p-0.5">
            {[1, 2, 3].map(h => (
              <button type="button" key={h} onClick={() => onHeight(h)} aria-pressed={height === h}
                className={optionClass(height === h)}>{levelMeters(h)} 米</button>
            ))}
          </div>}
        </div>
      )}
      {elevated && access === 'both' && <>
        <div role="group" aria-label="空地接坡方式" className="mt-1 flex gap-0.5 rounded-lg bg-muted/75 p-0.5">
          {profiles.map(({ id, label, help }) => (
            <button type="button" key={id} onClick={() => onProfile(id)} aria-pressed={profile === id}
              title={help} className={optionClass(profile === id)}>{label}</button>
          ))}
        </div>
        <HeightControls {...props} />
        {profile === 'deck' && !groundStart && <div className="mt-1 flex items-center gap-2 px-1">
          <MeterField label="起点" level={startHeight} onChange={onStartHeight} mobile={mobile} locked={!!phase && !!anchor} />
          <button type="button" className="min-h-8 rounded-md bg-muted px-2 hover:bg-primary/15"
            title="将两端设为同一高度" onClick={() => { if (phase && anchor) onHeight(startHeight); else onStartHeight(height); }}>两端同高</button>
          <span className="ml-auto text-[11px] text-muted-foreground">{mobile ? '点桥面可吸附' : '点已有桥面时自动匹配高度'}</span>
        </div>}
      </>}
      {elevated && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 px-1 text-[11px] text-muted-foreground">
          <span>{hint}</span>
          {anchor ? <span className="font-medium text-emerald-500">{phase ? '起点' : '已吸附'} · {anchor}</span>
            : access === 'both' && !mobile && <span>PgUp / PgDn 调高 · Shift 微调</span>}
          {!detail && <span>{note}</span>}
        </div>
      )}
      <div role="status" className="mt-1 flex flex-wrap items-center justify-center gap-x-2 px-2 pb-0.5 text-[11px] text-muted-foreground empty:hidden">
        {!elevated && (!detail || mode === 'curve' && !invalid) && <span>{hint}</span>}
        {detail ? <span className={invalid ? 'text-center font-medium text-red-400' : 'font-medium tabular-nums text-foreground'}>{detail}</span>
          : !elevated && note && <span>{note}</span>}
      </div>
    </div>
  );
}
