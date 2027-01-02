'use client';

import React, { useState } from 'react';
import { msg, useMessages } from 'gt-next';
import { CityExitDialog } from '@/components/game/CityExitDialog';
import { useGame } from '@/context/GameContext';
import { siteTile } from '@/games/isocity/freeBuildings';
import { TOOL_INFO, type Tool } from '@/types/game';
import { toolForTile, type SamplePoint } from '@/components/game/toolSampling';
import { roadOptions } from '@/components/game/roadSelection';
import { useBuildMessages } from '@/components/game/useBuildMessages';
import { getServiceUpgradeInfo } from '@/lib/simulation';
import { getPackForBuilding } from '@/lib/renderConfig';
import { DistrictAddress } from '@/components/game/DistrictPanel';
import { RoadNameEditor } from '@/components/game/RoadNameEditor';
import { BuildingThumb } from '@/components/game/BuildingThumb';
import { MedicalPanel } from '@/components/game/panels/MedicalPanel';
import { StockPanel } from '@/components/game/panels/StockPanel';
import { CitizenFeedButton } from '@/components/game/panels/CitizenFeedPanel';
import { buildingName, zoneName, popShort, moneyShort, dateZh } from '@/lib/zh';
import { formatMoney } from '@/lib/money';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Separator } from '@/components/ui/separator';
import {
  PlayIcon,
  PauseIcon,
  HappyIcon,
  HealthIcon,
  EducationIcon,
  SafetyIcon,
  EnvironmentIcon,
  CloseIcon,
} from '@/components/ui/Icons';
import { Check, ChevronDown, ChevronsUp, LogOut, Users } from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

// Translatable UI labels
const UI_LABELS = {
  pop: msg('Pop'),
  funds: msg('Funds'),
  tax: msg('Tax'),
  taxRate: msg('Tax Rate'),
  emptyLot: msg('Empty Lot'),
  jobs: msg('Jobs'),
  hasPower: msg('Has power'),
  noPower: msg('No power'),
  hasWater: msg('Has water'),
  noWater: msg('No water'),
  happiness: msg('Happiness'),
  health: msg('Health'),
  education: msg('Education'),
  safety: msg('Safety'),
  environment: msg('Environ'),
  population: msg('Population'),
  monthlyIncome: msg('Monthly Income'),
  monthlyExpenses: msg('Monthly Expenses'),
  weeklyNet: msg('Weekly Net'),
};

// Keep dialogs clear of both the notch and the home indicator, even on a short landscape screen.
const mobileDialog = 'left-[calc(var(--safe-area-inset-left)+0.5rem)] right-[calc(var(--safe-area-inset-right)+0.5rem)] z-[100] max-h-[calc(100dvh-2*max(var(--safe-area-inset-top),var(--safe-area-inset-bottom))-1rem)] bg-card';

const demands = [
  { key: 'residential', label: '住宅', text: 'text-green-500', fill: 'bg-green-500' },
  { key: 'commercial', label: '商业', text: 'text-blue-500', fill: 'bg-blue-500' },
  { key: 'industrial', label: '工业', text: 'text-amber-500', fill: 'bg-amber-500' },
] as const;

function DemandBars({ detailed = false }: { detailed?: boolean }) {
  const { state: { stats } } = useGame();
  return (
    <span className="flex items-center justify-between gap-2 min-[375px]:gap-3" role="group" aria-label="分区需求">
      {demands.map(({ key, label, text, fill }) => {
        const value = Math.round(stats.demand[key]);
        const signed = value > 0 ? `+${value}` : value;
        return (
          <span key={key} className="flex flex-col gap-1" aria-label={`${label}需求 ${signed}`}>
            <span className={`flex items-baseline gap-1 text-[11px] font-semibold ${text}`}>
              {label}
              {detailed && <span className="font-mono text-foreground">{signed}</span>}
            </span>
            <span className="h-1.5 min-w-7 overflow-hidden rounded-full bg-muted-foreground/20 min-[375px]:min-w-9">
              <span className={`block h-full rounded-full ${value < 0 ? 'bg-red-500' : fill}`}
                style={{ width: `${Math.min(100, Math.abs(value))}%` }} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

function TileSummary({ point, onSelectRoad, onClose, watch }: {
  point: SamplePoint; onSelectRoad: (next: SamplePoint) => void; onClose: () => void; watch?: (id: number) => void;
}) {
  const { state, upgradeServiceBuilding } = useGame();
  const m = useMessages();
  const toolLabel = useBuildMessages();
  const tile = siteTile(state.grid, point.x, point.y);
  if (!tile) return null;
  const { building, zone, pollution } = tile;
  const deck = tile.elevated && (point.elevated ?? true) && toolForTile(tile, true, point.deckHeight);
  const roads = building.freeLot ? null : roadOptions(state, point);
  const name = deck ? toolLabel(TOOL_INFO[deck].name) : building.type === 'empty'
    ? (zone === 'none' ? m(UI_LABELS.emptyLot) : zoneName(zone))
    : buildingName(roads?.selected?.kind ?? building.type);
  const upgrade = getServiceUpgradeInfo(building, state.stats.money);
  const next = upgrade?.next;

  return (
    <section
      data-city-ui="tile-info-panel"
      aria-label="地块信息"
      className="grid max-h-[50dvh] grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-y-1 overflow-y-auto overscroll-contain border-t border-sidebar-border/50 bg-secondary/40 py-1 pl-2 pr-1 min-[540px]:grid-cols-[minmax(0,auto)_1fr_auto_auto]"
    >
      <div className="flex min-w-0 items-center gap-2 pr-1 min-[540px]:pr-4">
        {upgrade && (
          <div className="hidden shrink-0 min-[360px]:flex [&_canvas]:bg-transparent" aria-hidden="true">
            <BuildingThumb tool={building.type as Tool} pack={getPackForBuilding(building)} size={44} />
          </div>
        )}
        <div className="min-w-0" aria-live="polite">
          <div className="flex items-center gap-1">
            {zone !== 'none' && (
              <span className={`h-2 w-2 shrink-0 rounded-full ${
                zone === 'residential' ? 'bg-green-500' : zone === 'commercial' ? 'bg-blue-500' : 'bg-amber-500'
              }`} />
            )}
            <span className="break-words text-sm font-semibold">{name}</span>
            {upgrade && (
              <Badge className="shrink-0 rounded-md bg-blue-400/15 px-1.5 py-0 text-[11px] text-blue-200 hover:bg-blue-400/15">
                {upgrade.level} 级
              </Badge>
            )}
          </div>
          {upgrade && (
            <div className="mt-1 text-xs tabular-nums text-slate-300">
              基础半径 {upgrade.range}
              {next && <span className="text-emerald-300"> → {next.range}</span>} 格
            </div>
          )}
        </div>
      </div>
      {next ? (
        <Button
          type="button"
          size="sm"
          className="h-11 min-w-24 flex-col gap-0 rounded-lg bg-blue-300 px-2 font-semibold leading-4 text-slate-950 hover:bg-blue-200 disabled:bg-secondary disabled:text-slate-300 disabled:opacity-100"
          disabled={!!next.blockedReason}
          onClick={() => upgradeServiceBuilding(tile.x, tile.y)}
        >
          <span className="flex items-center gap-0.5">
            <ChevronsUp size={16} aria-hidden="true" />
            升级到 {next.level} 级
          </span>
          <span className="text-[11px] tabular-nums">
            {next.blockedReason && <span className="mr-1 text-amber-300">{next.blockedReason}</span>}
            ${next.cost.toLocaleString()}
          </span>
        </Button>
      ) : upgrade && (
        <span className="flex items-center gap-1 text-xs font-medium text-emerald-300">
          <Check size={16} />已满级
        </span>
      )}
      <Button
        type="button"
        aria-label="关闭地块信息"
        variant="ghost"
        size="icon"
        className={`col-start-3 row-start-1 h-11 w-11 rounded-lg text-slate-300 min-[540px]:col-start-4 ${!upgrade ? 'row-span-2 min-[540px]:row-span-1' : ''}`}
        onClick={onClose}
      >
        <CloseIcon size={16} />
      </Button>
      <div className={`row-start-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 pr-2 text-[11px] tabular-nums text-slate-300 min-[375px]:gap-x-3 min-[540px]:col-span-1 min-[540px]:col-start-2 min-[540px]:row-start-1 ${
        upgrade ? 'col-span-3' : 'col-span-2'
      }`}>
        {building.population > 0 && <span>人口 {building.population}</span>}
        {building.jobs > 0 && <span>岗位 {building.jobs}</span>}
        <span className={building.powered ? 'text-yellow-300' : 'text-slate-400'}>
          {building.powered ? m(UI_LABELS.hasPower) : m(UI_LABELS.noPower)}
        </span>
        <span className={building.watered ? 'text-cyan-300' : 'text-slate-400'}>
          {building.watered ? m(UI_LABELS.hasWater) : m(UI_LABELS.noWater)}
        </span>
        <span>地价 {tile.landValue}</span>
        {pollution > 0 && (
          <span className={pollution > 50 ? 'text-red-400' : pollution > 25 ? 'text-amber-400' : 'text-green-400'}>
            污染 {Math.round(pollution)}%
          </span>
        )}
      </div>
      <div className="col-span-full max-h-[min(28dvh,11rem)] overflow-y-auto overscroll-contain empty:hidden [&_button]:min-h-11 [&_button]:min-w-11 [&_input]:h-11 [&_input]:text-base">
        {(building.population > 0 || building.type === 'hospital') && <MedicalPanel key={tile.x + ',' + tile.y} tile={tile} watch={watch}/>}
        <StockPanel state={state} x={tile.x} y={tile.y} compact />
        <DistrictAddress x={tile.x} y={tile.y} />
        {roads && <RoadNameEditor point={point} options={roads} onSelect={onSelectRoad} />}
      </div>
    </section>
  );
}

export function MobileTopBar({
  selectedTile,
  onSelectRoad,
  onCloseTile,
  onWatchAmbulance,
  onShare,
  onExit,
}: {
  selectedTile: SamplePoint | null;
  onSelectRoad: (next: SamplePoint) => void;
  onCloseTile: () => void;
  onWatchAmbulance?: (id: number) => void;
  onShare?: () => void;
  onExit?: () => void;
}) {
  const { state, setSpeed, setTaxRate } = useGame();
  const { stats, year, month, speed, taxRate, cityName } = state;
  const [showDetails, setShowDetails] = useState(false);
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [resumeSpeed, setResumeSpeed] = useState<1 | 2 | 3>(1);
  const currentSpeed = speed || resumeSpeed;
  const nextSpeed = currentSpeed === 3 ? 1 : currentSpeed === 2 ? 3 : 2;
  const monthlyNet = stats.income - stats.expenses;
  const date = dateZh(year, month);
  const m = useMessages();

  return (
    <>
      <Card data-mobile-topbar className="fixed inset-x-0 top-0 z-40 rounded-none border-x-0 border-t-0 bg-card/95 backdrop-blur-sm safe-area-top safe-area-left safe-area-right">
        <div className="flex flex-col landscape:flex-row">
          <div className="flex h-11 min-w-0 items-center pl-2 pr-1 landscape:flex-1 landscape:pr-0 min-[375px]:pl-3">
            <button type="button" aria-haspopup="dialog" aria-expanded={showDetails}
              aria-label={`${cityName}，${date}，人口 ${stats.population}，资金 ${formatMoney(stats.money)}，查看城市详情`}
              className="flex h-11 min-w-0 flex-1 items-center gap-1.5 whitespace-nowrap pr-1 text-left [container-type:inline-size] active:opacity-70 min-[375px]:gap-3"
              onClick={() => setShowDetails(true)}>
              <span className="flex min-w-0 max-w-36 flex-col">
                <span className="flex items-center gap-0.5 text-xs font-semibold">
                  <span className="truncate">{cityName}</span>
                  <ChevronDown size={13} className="shrink-0 text-muted-foreground" />
                </span>
                <span className="truncate text-[10px] tabular-nums text-muted-foreground">{date}</span>
              </span>
              {/* Space varies with the invite/exit controls, not just screen width. */}
              <span className="flex shrink-0 flex-col [@container(min-width:190px)]:flex-row [@container(min-width:190px)]:items-center [@container(min-width:190px)]:gap-3">
                <span className="flex items-baseline gap-1 [@container(min-width:190px)]:flex-col-reverse [@container(min-width:190px)]:gap-0">
                  <span className="text-[10px] text-muted-foreground">{m(UI_LABELS.pop)}</span>
                  <span className="font-mono text-[11px] font-semibold [@container(min-width:190px)]:text-xs">{popShort(stats.population)}</span>
                </span>
                <span className="flex flex-col">
                  <span className={`font-mono text-xs font-semibold ${stats.money < 0 ? 'text-red-500' : stats.money < 1000 ? 'text-amber-500' : 'text-green-500'}`}>
                    {moneyShort(stats.money)}
                  </span>
                  <span className="hidden text-[10px] text-muted-foreground [@container(min-width:190px)]:inline">{m(UI_LABELS.funds)}</span>
                </span>
              </span>
            </button>
            <div className="flex shrink-0 items-center" role="group" aria-label="模拟速度">
              <button type="button" aria-label={speed === 0 ? `继续，${resumeSpeed} 倍速` : '暂停'}
                className="grid h-11 w-11 place-items-center active:opacity-70"
                onClick={() => {
                  if (speed === 0) setSpeed(resumeSpeed);
                  else {
                    setResumeSpeed(speed);
                    setSpeed(0);
                  }
                }}>
                <span className={`grid h-8 w-10 place-items-center rounded-lg ${speed === 0 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground'}`}>
                  {speed === 0 ? <PlayIcon size={20} /> : <PauseIcon size={20} />}
                </span>
              </button>
              <button type="button" aria-label={`当前 ${currentSpeed} 倍速，切换到 ${nextSpeed} 倍速`}
                className="grid h-11 w-11 place-items-center active:opacity-70"
                onClick={() => speed === 0 ? setResumeSpeed(nextSpeed) : setSpeed(nextSpeed)}>
                <span className="grid h-8 w-10 place-items-center rounded-lg bg-secondary font-mono text-sm font-semibold text-foreground">
                  {currentSpeed}×
                </span>
              </button>
            </div>
            {onShare && (
              <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={onShare} aria-label="邀请玩家">
                <Users size={18} />
              </Button>
            )}
            {onExit && (
              <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={() => setShowExitDialog(true)} aria-label="退出到主菜单">
                <LogOut size={18} />
              </Button>
            )}
          </div>

          {/* In short landscape layouts the city details dialog also contains demand, tax and income. */}
          <div className="flex h-11 shrink-0 items-center border-t border-sidebar-border/50 bg-secondary/30 pl-2 pr-1 landscape:border-t-0 landscape:bg-transparent landscape:pl-0 min-[375px]:pl-3">
            <button type="button" aria-haspopup="dialog" aria-label={`查看分区需求和收支，调整税率，当前 ${taxRate}%`}
              className="flex h-11 flex-1 items-center justify-between gap-1.5 pr-1 text-left active:opacity-70 landscape:max-md:hidden landscape:gap-4 landscape:pl-2"
              onClick={() => setShowDetails(true)}>
              <DemandBars />
              <span className="flex flex-col text-[11px] leading-4">
                <span className="text-muted-foreground">{m(UI_LABELS.tax)}</span>
                <span className="font-mono">{taxRate}%</span>
              </span>
              <span className={`font-mono text-[11px] font-semibold ${monthlyNet >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {monthlyNet >= 0 ? '+' : ''}{moneyShort(monthlyNet)}/月
              </span>
            </button>
            <div className="[&_button]:h-11 [&_button]:w-11">
              <CitizenFeedButton compact />
            </div>
          </div>
        </div>

        {selectedTile && <TileSummary point={selectedTile} onSelectRoad={onSelectRoad} onClose={onCloseTile} watch={onWatchAmbulance} />}
      </Card>

      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent data-fullscreen className={`${mobileDialog} flex flex-col gap-0 overflow-hidden rounded-xl p-0`}>
          <header className="flex shrink-0 items-center justify-between gap-2 border-b pl-4 pr-1">
            <DialogTitle className="min-w-0 truncate text-base">{cityName} · 城市详情</DialogTitle>
            <DialogDescription className="sr-only">查看城市状态、分区需求和财政，调整税率</DialogDescription>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="关闭城市详情">
                <CloseIcon size={18} />
              </Button>
            </DialogClose>
          </header>
          <div className="min-h-0 overflow-y-auto overscroll-contain">
            <div className="space-y-3 px-4 py-3">
              <div className="flex justify-between gap-2 text-sm">
                <span>{date}</span>
                <span className="font-mono">{formatMoney(stats.money)}</span>
              </div>
              <DemandBars detailed />
              <div className="flex items-center justify-between gap-3">
                <span className="shrink-0 text-sm text-muted-foreground">{m(UI_LABELS.taxRate)}</span>
                <Slider value={[taxRate]} onValueChange={([value]) => setTaxRate(value)}
                  aria-label="税率" min={0} max={100} step={1} className="h-11 flex-1" />
                <span className="w-10 text-right font-mono text-sm">{taxRate}%</span>
              </div>
            </div>
            <Separator />
            <div className="grid grid-cols-5 gap-1 px-2 py-4">
              <StatItem
                icon={<HappyIcon size={16} />}
                label={String(m(UI_LABELS.happiness))}
                value={stats.happiness}
                color={stats.happiness >= 70 ? 'text-green-500' : stats.happiness >= 40 ? 'text-amber-500' : 'text-red-500'}
              />
              <StatItem
                icon={<HealthIcon size={16} />}
                label={String(m(UI_LABELS.health))}
                value={stats.health}
                color={stats.health >= 70 ? 'text-green-500' : stats.health >= 40 ? 'text-amber-500' : 'text-red-500'}
              />
              <StatItem
                icon={<EducationIcon size={16} />}
                label={String(m(UI_LABELS.education))}
                value={stats.education}
                color={stats.education >= 70 ? 'text-green-500' : stats.education >= 40 ? 'text-amber-500' : 'text-red-500'}
              />
              <StatItem
                icon={<SafetyIcon size={16} />}
                label={String(m(UI_LABELS.safety))}
                value={stats.safety}
                color={stats.safety >= 70 ? 'text-green-500' : stats.safety >= 40 ? 'text-amber-500' : 'text-red-500'}
              />
              <StatItem
                icon={<EnvironmentIcon size={16} />}
                label={String(m(UI_LABELS.environment))}
                value={stats.environment}
                color={stats.environment >= 70 ? 'text-green-500' : stats.environment >= 40 ? 'text-amber-500' : 'text-red-500'}
              />
            </div>

            <Separator />

            {/* Detailed finances */}
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{m(UI_LABELS.population)}</span>
                <span className="text-sm font-mono text-foreground">{stats.population.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{m(UI_LABELS.jobs)}</span>
                <span className="text-sm font-mono text-foreground">{stats.jobs.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{m(UI_LABELS.monthlyIncome)}</span>
                <span className="text-sm font-mono text-green-400">${stats.income.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{m(UI_LABELS.monthlyExpenses)}</span>
                <span className="text-sm font-mono text-red-400">${stats.expenses.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">每月净收入</span>
                <span className={`font-mono text-sm ${monthlyNet >= 0 ? 'text-green-400' : 'text-red-400'}`}>{formatMoney(monthlyNet)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{m(UI_LABELS.weeklyNet)}</span>
                <span className={`text-sm font-mono ${monthlyNet >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  ${Math.floor(monthlyNet / 4).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {showExitDialog && onExit && <CityExitDialog onCancel={() => setShowExitDialog(false)} onExit={onExit} />}
    </>
  );
}

function StatItem({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-muted-foreground">{icon}</span>
      <span className={`text-sm font-mono font-semibold ${color}`}>{Math.round(value)}%</span>
      <span className="text-[10px] text-muted-foreground">{label}</span>
    </div>
  );
}

export default MobileTopBar;
