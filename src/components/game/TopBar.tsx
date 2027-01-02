'use client';

import React, { useState } from 'react';
import { msg, useMessages } from 'gt-next';
import { useGame } from '@/context/GameContext';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CitizenFeedButton } from '@/components/game/panels/CitizenFeedPanel';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MoreHorizontal, Undo2, Redo2, Pause } from 'lucide-react';
import {
  PlayIcon,
  HappyIcon,
  HealthIcon,
  EducationIcon,
  SafetyIcon,
  EnvironmentIcon,
} from '@/components/ui/Icons';
import { formatMoney } from '@/lib/money';
import { WEEKDAY_NAMES, WEATHER_ICONS, WEATHER_NAMES, SEASON_NAMES, formatClockTime } from '@/games/isocity/realism/clock';

// Translatable UI labels
const UI_LABELS = {
  population: msg('Population'),
  jobs: msg('Jobs'),
  funds: msg('Funds'),
  monthly: msg('Monthly'),
  tax: msg('Tax'),
  happiness: msg('Happiness'),
  health: msg('Health'),
  education: msg('Education'),
  safety: msg('Safety'),
  environment: msg('Environment'),
};

// ============================================================================
// TIME OF DAY ICON
// ============================================================================

interface TimeOfDayIconProps {
  hour: number;
}

export const TimeOfDayIcon = ({ hour }: TimeOfDayIconProps) => {
  const isNight = hour < 6 || hour >= 20;
  const isDawn = hour >= 6 && hour < 8;
  const isDusk = hour >= 18 && hour < 20;

  if (isNight) {
    return (
      <svg className="w-4 h-4 text-blue-300" viewBox="0 0 24 24" fill="currentColor">
        <path d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
      </svg>
    );
  } else if (isDawn || isDusk) {
    return (
      <svg className="w-4 h-4 text-orange-400" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM7.5 12a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM18.894 6.166a.75.75 0 00-1.06-1.06l-1.591 1.59a.75.75 0 101.06 1.061l1.591-1.59zM21.75 12a.75.75 0 01-.75.75h-2.25a.75.75 0 010-1.5H21a.75.75 0 01.75.75zM17.834 18.894a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 10-1.061 1.06l1.59 1.591zM12 18a.75.75 0 01.75.75V21a.75.75 0 01-1.5 0v-2.25A.75.75 0 0112 18zM7.758 17.303a.75.75 0 00-1.061-1.06l-1.591 1.59a.75.75 0 001.06 1.061l1.591-1.59zM6 12a.75.75 0 01-.75.75H3a.75.75 0 010-1.5h2.25A.75.75 0 016 12zM6.697 7.757a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 00-1.061 1.06l1.59 1.591z" />
      </svg>
    );
  } else {
    return (
      <svg className="w-4 h-4 text-yellow-400" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM7.5 12a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM18.894 6.166a.75.75 0 00-1.06-1.06l-1.591 1.59a.75.75 0 101.06 1.061l1.591-1.59zM21.75 12a.75.75 0 01-.75.75h-2.25a.75.75 0 010-1.5H21a.75.75 0 01.75.75zM17.834 18.894a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 10-1.061 1.06l1.59 1.591zM12 18a.75.75 0 01.75.75V21a.75.75 0 01-1.5 0v-2.25A.75.75 0 0112 18zM7.758 17.303a.75.75 0 00-1.061-1.06l-1.591 1.59a.75.75 0 001.06 1.061l1.591-1.59zM6 12a.75.75 0 01-.75.75H3a.75.75 0 010-1.5h2.25A.75.75 0 016 12zM6.697 7.757a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 00-1.061 1.06l1.59 1.591z" />
      </svg>
    );
  }
};

// ============================================================================
// STAT BADGE
// ============================================================================

interface StatBadgeProps {
  value: string;
  label: string;
  variant?: 'default' | 'success' | 'warning' | 'destructive';
}

export function StatBadge({ value, label, variant = 'default' }: StatBadgeProps) {
  const colorClass = variant === 'success' ? 'text-green-500' :
                     variant === 'warning' ? 'text-amber-500' :
                     variant === 'destructive' ? 'text-red-500' : 'text-foreground';

  return (
    <div className="flex flex-col items-start min-w-[56px] xl:min-w-[64px]">
      <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-0.5">{label}</div>
      <div className={`text-sm font-mono tabular-nums font-semibold ${colorClass}`}>{value}</div>
    </div>
  );
}

// ============================================================================
// DEMAND INDICATOR
// ============================================================================

interface DemandIndicatorProps {
  label: string;
  demand: number;
  color: string;
  showValue?: boolean;
}

/** 需求数值的带符号显示：+26 / -8 / 0 */
export function formatDemandValue(demand: number): string {
  const rounded = Math.round(demand);
  return rounded > 0 ? `+${rounded}` : `${rounded}`;
}

/** 需求解读：正值=有需求可继续划区，负值=供过于求 */
export function describeDemand(name: string, demand: number): string {
  const rounded = Math.round(demand);
  if (rounded > 10) return `${name}需求 +${rounded}：需求旺盛，可以继续划${name}区`;
  if (rounded > 0) return `${name}需求 +${rounded}：需求一般，少量补充即可`;
  if (rounded === 0) return `${name}需求 0：供需基本平衡`;
  if (rounded > -20) return `${name}需求 ${rounded}：需求不足，暂时不用再划${name}区`;
  return `${name}需求 ${rounded}：供过于求，新建建筑容易空心化`;
}

export function DemandIndicator({ label, demand, color, showValue = false }: DemandIndicatorProps) {
  const height = Math.min(50, Math.abs(demand) / 2);
  const isPositive = demand >= 0;

  return (
    <div className="flex flex-col items-center gap-1">
      <span className={`text-[10px] font-semibold leading-none whitespace-nowrap ${color}`}>{label}</span>
      <div className="w-3 h-8 bg-secondary relative rounded-sm overflow-hidden">
        <div className="absolute left-0 right-0 top-1/2 h-px bg-border" />
        <div
          className={`absolute left-0 right-0 ${color.replace('text-', 'bg-')}`}
          style={{
            height: `${height}%`,
            top: isPositive ? `${50 - height}%` : '50%',
          }}
        />
      </div>
      {showValue && (
        <span className="text-[10px] font-mono tabular-nums leading-none text-muted-foreground">
          {formatDemandValue(demand)}
        </span>
      )}
    </div>
  );
}

// 顶栏三项需求的统一定义：中文简称 + 对应颜色 + 数据键
const DEMAND_ITEMS = [
  { key: 'residential', label: '住宅', color: 'text-green-500' },
  { key: 'commercial', label: '商业', color: 'text-blue-500' },
  { key: 'industrial', label: '工业', color: 'text-amber-500' },
] as const;

// ============================================================================
// MINI STAT (for StatsPanel / 更多菜单)
// ============================================================================

interface MiniStatProps {
  icon: React.ReactNode;
  label: string;
  value: number;
}

export function MiniStat({ icon, label, value }: MiniStatProps) {
  const color = value >= 70 ? 'text-green-500' : value >= 40 ? 'text-amber-500' : 'text-red-500';
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-mono ${color}`}>{Math.round(value)}%</span>
    </div>
  );
}

// ============================================================================
// STATS PANEL（保留导出；桌面端改为收进「更多」菜单，减少常驻占位）
// ============================================================================

export const StatsPanel = React.memo(function StatsPanel() {
  const { state } = useGame();
  const { stats } = state;
  const m = useMessages();

  return (
    <div className="h-7 bg-secondary/50 border-b border-border flex items-center justify-center gap-4 lg:gap-8 text-[11px]">
      <MiniStat icon={<HappyIcon size={12} />} label={String(m(UI_LABELS.happiness))} value={stats.happiness} />
      <MiniStat icon={<HealthIcon size={12} />} label={String(m(UI_LABELS.health))} value={stats.health} />
      <MiniStat icon={<EducationIcon size={12} />} label={String(m(UI_LABELS.education))} value={stats.education} />
      <MiniStat icon={<SafetyIcon size={12} />} label={String(m(UI_LABELS.safety))} value={stats.safety} />
      <MiniStat icon={<EnvironmentIcon size={12} />} label={String(m(UI_LABELS.environment))} value={stats.environment} />
    </div>
  );
});

// ============================================================================
// TOP BAR（瘦身版：城市/时间/速度 + 核心经济指标 + 需求/税率浮层 + 更多菜单）
// ============================================================================

export const TopBar = React.memo(function TopBar() {
  const {
    state,
    setSpeed,
    setTaxRate,
    visualHour,
    jumpToNextMorning,
    duskLock,
    toggleDuskLock,
    undo,
    canUndo,
    undoLabel,
    redo,
    canRedo,
    redoLabel,
  } = useGame();
  const { stats, year, month, day, speed, taxRate, cityName } = state;
  const m = useMessages();
  const clock = state.clock;
  const [rciOpen, setRciOpen] = useState(false);

  const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
  const formattedDate = `${year}年${month}月${day}日`;
  const timeLabel = clock ? formatClockTime(clock) : `${String(state.hour ?? 12).padStart(2, '0')}:00`;
  const weekdayLabel = clock ? WEEKDAY_NAMES[clock.dayOfWeek] : '';
  const seasonLabel = clock ? SEASON_NAMES[clock.season] : '';
  const weatherLabel = clock ? WEATHER_NAMES[clock.weather] : '';
  const weatherIcon = clock ? WEATHER_ICONS[clock.weather] : '';
  const monthlyBalance = stats.income - stats.expenses;
  const isPaused = speed === 0;

  return (
    <div className="shrink-0 bg-card border-b border-border flex flex-wrap items-center gap-x-2 px-3 xl:px-4">
      {/* 左：城市 + 时间 + 速度 + 撤销 */}
      <div className="flex h-14 shrink-0 items-center gap-2 xl:gap-4">
        <div>
          <div className="flex items-center gap-2 [contain:inline-size]">
            <h1 className="text-foreground font-semibold text-sm truncate">{cityName}</h1>
            {isPaused && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-500">
                <Pause className="w-2.5 h-2.5" />
                已暂停
              </span>
            )}
          </div>
          {/* 为年月、时分和天气预留固定宽度，避免时钟更新时推移右侧按钮。 */}
          <div className="flex items-center gap-2 whitespace-nowrap text-muted-foreground text-xs tabular-nums">
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="w-[6em]">{year}年{monthNames[month - 1]}</span>
              </TooltipTrigger>
              <TooltipContent>
                <p>{formattedDate}</p>
              </TooltipContent>
            </Tooltip>
            <TimeOfDayIcon hour={visualHour} />
            <span className="w-[5ch] [font-family:Consolas,ui-monospace,monospace] text-foreground/90">{timeLabel}</span>
            {weekdayLabel && <span className="text-muted-foreground/80 hidden xl:inline">{weekdayLabel}</span>}
            {clock && (
              <span className="w-4 text-center" title={`${seasonLabel} · ${weatherLabel}`}>
                {weatherIcon}
                <span className="sr-only">{weatherLabel}</span>
              </span>
            )}
            {duskLock && <span className="text-amber-400/90 text-[10px] hidden xl:inline">黄昏锁定</span>}
          </div>
        </div>

        <div className="flex items-center gap-0.5 bg-secondary rounded-md p-0.5">
          {[0, 1, 2, 3].map(s => (
            <Button
              key={s}
              onClick={() => setSpeed(s as 0 | 1 | 2 | 3)}
              variant={speed === s ? 'default' : 'ghost'}
              size="icon-sm"
              className="h-8 w-8 p-0 m-0"
              title={
                s === 0 ? '暂停 (空格 / P)' :
                s === 1 ? '正常速度' :
                s === 2 ? '快速' : '极速'
              }
              aria-label={s === 0 ? '暂停' : s === 1 ? '正常速度' : s === 2 ? '快速' : '极速'}
            >
              {s === 0 ? <Pause className="w-3.5 h-3.5" /> :
               s === 1 ? <PlayIcon size={12} /> :
               s === 2 ? (
                 <div className="flex items-center -space-x-[5px]">
                   <PlayIcon size={12} />
                   <PlayIcon size={12} />
                 </div>
               ) : (
                 <div className="flex items-center -space-x-[7px]">
                   <PlayIcon size={12} />
                   <PlayIcon size={12} />
                   <PlayIcon size={12} />
                 </div>
               )}
            </Button>
          ))}
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-8 w-8 text-muted-foreground"
              onClick={() => undo()}
              disabled={!canUndo}
              aria-label="撤销"
            >
              <Undo2 className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{canUndo && undoLabel ? `撤销：${undoLabel} (Ctrl+Z)` : '没有可撤销的操作'}</p>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-8 w-8 text-muted-foreground"
              onClick={() => redo()}
              disabled={!canRedo}
              aria-label="重做"
            >
              <Redo2 className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{canRedo && redoLabel ? `重做：${redoLabel} (Ctrl+Shift+Z)` : '没有可重做的操作'}</p>
          </TooltipContent>
        </Tooltip>
      </div>

      {/* 右：核心指标 + 需求/税率浮层 + 更多 */}
      <div className="ml-auto flex h-14 items-center gap-2 xl:gap-4">
        <StatBadge value={stats.population.toLocaleString()} label={String(m(UI_LABELS.population))} />
        <div className="hidden lg:block">
          <StatBadge value={stats.jobs.toLocaleString()} label={String(m(UI_LABELS.jobs))} />
        </div>
        <StatBadge
          value={formatMoney(stats.money)}
          label={String(m(UI_LABELS.funds))}
          variant={stats.money < 0 ? 'destructive' : stats.money < 1000 ? 'warning' : 'success'}
        />
        <div className="hidden md:block">
          <StatBadge
            value={`$${monthlyBalance.toLocaleString()}`}
            label={String(m(UI_LABELS.monthly))}
            variant={monthlyBalance >= 0 ? 'success' : 'destructive'}
          />
        </div>

        {/* RCI 需求 + 税率浮层 */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setRciOpen(v => !v)}
            title="分区需求与税率"
            aria-expanded={rciOpen}
            aria-label={`分区需求：${DEMAND_ITEMS.map(item => `${item.label} ${formatDemandValue(stats.demand[item.key])}`).join('，')}`}
            className={`flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors ${
              rciOpen ? 'bg-secondary' : 'hover:bg-secondary/70'
            }`}
          >
            {DEMAND_ITEMS.map(item => (
              <Tooltip key={item.key}>
                <TooltipTrigger asChild>
                  <span className="cursor-help">
                    <DemandIndicator label={item.label} demand={stats.demand[item.key]} color={item.color} />
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{describeDemand(item.label, stats.demand[item.key])}</p>
                </TooltipContent>
              </Tooltip>
            ))}
          </button>

          {rciOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setRciOpen(false)} aria-hidden="true" />
              <div className="absolute right-0 top-full mt-2 z-50 w-64 rounded-xl border border-border/70 bg-card/95 backdrop-blur-md p-3 shadow-2xl">
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  分区需求（RCI）
                </div>
                <div className="mb-2 flex justify-around">
                  {DEMAND_ITEMS.map(item => (
                    <DemandIndicator
                      key={item.key}
                      label={item.label}
                      demand={stats.demand[item.key]}
                      color={item.color}
                      showValue
                    />
                  ))}
                </div>
                <p className="mb-3 text-[10px] leading-relaxed text-muted-foreground/80">
                  向上（正值）说明还有需求，可以继续划对应分区；向下（负值）说明供过于求，新建建筑容易空心化。
                </p>
                <div className="border-t border-border/50 pt-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{m(UI_LABELS.tax)}</span>
                    <span className="font-mono tabular-nums text-foreground">{taxRate}%</span>
                  </div>
                  <Slider
                    value={[taxRate]}
                    onValueChange={(value) => setTaxRate(value[0])}
                    min={0}
                    max={100}
                    step={1}
                    className="w-full"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-muted-foreground/70">
                    <span>低税 · 吸引力高</span>
                    <span>高税 · 收入多</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* 市民广场：未读红点入口 */}
        <CitizenFeedButton />

        {/* 更多：低频功能 + 城市状况 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="h-8 w-8 text-muted-foreground" title="更多" aria-label="更多">
              <MoreHorizontal className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground">
              城市状况
            </DropdownMenuLabel>
            <div className="grid grid-cols-1 gap-1.5 px-2 pb-2 text-xs">
              <MiniStat icon={<HappyIcon size={12} />} label={String(m(UI_LABELS.happiness))} value={stats.happiness} />
              <MiniStat icon={<HealthIcon size={12} />} label={String(m(UI_LABELS.health))} value={stats.health} />
              <MiniStat icon={<EducationIcon size={12} />} label={String(m(UI_LABELS.education))} value={stats.education} />
              <MiniStat icon={<SafetyIcon size={12} />} label={String(m(UI_LABELS.safety))} value={stats.safety} />
              <MiniStat icon={<EnvironmentIcon size={12} />} label={String(m(UI_LABELS.environment))} value={stats.environment} />
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground">
              编辑与时间
            </DropdownMenuLabel>
            <DropdownMenuItem
              onSelect={() => undo()}
              disabled={!canUndo}
              className="text-xs cursor-pointer"
            >
              撤销{canUndo && undoLabel ? `：${undoLabel}` : ''}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => redo()}
              disabled={!canRedo}
              className="text-xs cursor-pointer"
            >
              重做{canRedo && redoLabel ? `：${redoLabel}` : ''}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => jumpToNextMorning()} className="text-xs cursor-pointer">
              次日清晨（06:00）
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => toggleDuskLock()} className="text-xs cursor-pointer">
              {duskLock ? '✓ 锁黄昏（18:00）' : '锁黄昏（18:00）'}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5 text-[10px] leading-relaxed text-muted-foreground/70">
              空格 暂停 · 右键拖动 平移 · Q/E 旋转 · 滚轮 缩放
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
});
