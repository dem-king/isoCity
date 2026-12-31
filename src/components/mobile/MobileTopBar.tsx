'use client';

import React, { useState, useCallback } from 'react';
import { msg, useMessages } from 'gt-next';
import { useGame } from '@/context/GameContext';
import type { Tile, Tool } from '@/types/game';
import { getServiceUpgradeInfo } from '@/lib/simulation';
import { getPackForBuilding } from '@/lib/renderConfig';
import { BuildingThumb } from '@/components/game/BuildingThumb';
import { buildingName, zoneName, popShort, moneyShort } from '@/lib/zh';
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
import { Check, ChevronsUp, Users } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
  exitToMainMenu: msg('Exit to Main Menu'),
  exitDialogTitle: msg('Exit to Main Menu'),
  exitDialogDescription: msg('Would you like to save your city before exiting?'),
  exitWithoutSaving: msg('Exit Without Saving'),
  saveAndExit: msg('Save & Exit'),
  zone: msg('Zone'),
};

// Sun/Moon icon for time of day
function TimeOfDayIcon({ hour }: { hour: number }) {
  const isNight = hour < 6 || hour >= 20;
  const isDawn = hour >= 6 && hour < 8;
  const isDusk = hour >= 18 && hour < 20;

  if (isNight) {
    return (
      <svg className="w-3 h-3 text-blue-300" viewBox="0 0 24 24" fill="currentColor">
        <path d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
      </svg>
    );
  } else if (isDawn || isDusk) {
    return (
      <svg className="w-3 h-3 text-orange-400" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM7.5 12a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0z" />
      </svg>
    );
  } else {
    return (
      <svg className="w-3 h-3 text-yellow-400" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM7.5 12a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0z" />
      </svg>
    );
  }
}

function DemandBar({ label, demand, color }: { label: string; demand: number; color: string }) {
  const percentage = Math.min(100, Math.abs(demand));
  const isPositive = demand >= 0;

  return (
    <div className="flex items-center gap-1">
      <span className={`text-[10px] font-semibold ${color}`}>{label}</span>
      <div className="w-5 min-[375px]:w-8 h-1.5 bg-secondary rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${isPositive ? color.replace('text-', 'bg-') : 'bg-red-500'}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function TileSummary({ tile, onClose }: { tile: Tile; onClose: () => void }) {
  const { state, upgradeServiceBuilding } = useGame();
  const m = useMessages();
  const { building, zone, pollution } = tile;
  const name = building.type === 'empty'
    ? (zone === 'none' ? m(UI_LABELS.emptyLot) : zoneName(zone))
    : buildingName(building.type);
  const upgrade = getServiceUpgradeInfo(building, state.stats.money);
  const next = upgrade?.next;

  return (
    <section
      data-city-ui="tile-info-panel"
      aria-label="地块信息"
      className="col-span-full grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-y-1 border-t border-sidebar-border/50 bg-secondary/40 py-1.5 pl-3 pr-1 min-[540px]:grid-cols-[auto_1fr_auto_auto]"
    >
      <div className="flex min-w-0 items-center gap-2 pr-1 min-[540px]:pr-4">
        {upgrade && (
          <div className="hidden shrink-0 min-[360px]:flex [&_canvas]:bg-transparent" aria-hidden="true">
            <BuildingThumb tool={building.type as Tool} pack={getPackForBuilding(building)} size={44} />
          </div>
        )}
        <div className="min-w-0" aria-live="polite">
          <div className="flex items-center gap-2">
            {zone !== 'none' && (
              <span className={`h-2 w-2 shrink-0 rounded-full ${
                zone === 'residential' ? 'bg-green-500' : zone === 'commercial' ? 'bg-blue-500' : 'bg-amber-500'
              }`} />
            )}
            <span className="text-sm font-semibold">{name}</span>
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
          className="h-11 min-w-24 flex-col rounded-lg bg-blue-300 px-2 font-semibold leading-4 text-slate-950 hover:bg-blue-200 disabled:bg-secondary disabled:text-slate-300 disabled:opacity-100"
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
    </section>
  );
}

export function MobileTopBar({
  selectedTile,
  onCloseTile,
  onShare,
  onExit,
}: { 
  selectedTile: Tile | null;
  onCloseTile: () => void;
  onShare?: () => void;
  onExit?: () => void;
}) {
  const { state, setSpeed, setTaxRate, saveCity } = useGame();
  const { stats, year, month, speed, taxRate, cityName } = state;
  const [showDetails, setShowDetails] = useState(false);
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showTaxSlider, setShowTaxSlider] = useState(false);
  const m = useMessages();

  const handleSaveAndExit = useCallback(() => {
    saveCity();
    setShowExitDialog(false);
    onExit?.();
  }, [saveCity, onExit]);

  const handleExitWithoutSaving = useCallback(() => {
    setShowExitDialog(false);
    onExit?.();
  }, [onExit]);

  const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

  return (
    <>
      {/* Main Top Bar */}
      <Card className="fixed top-0 left-0 right-0 z-40 rounded-none border-x-0 border-t-0 bg-card/95 backdrop-blur-sm safe-area-top safe-area-left safe-area-right min-[768px]:grid min-[768px]:grid-cols-2">
        <div className="flex items-center justify-between px-1.5 py-0.5 min-[360px]:px-3">
          {/* Left: City name, date, Pop/Funds stats */}
          <button
            className="mr-auto flex min-h-11 min-w-0 items-center gap-1.5 whitespace-nowrap text-left active:opacity-70 min-[375px]:gap-3"
            onClick={() => setShowDetails(!showDetails)}
          >
            <div className="flex min-w-0 max-w-20 flex-col">
              <span className="truncate text-xs font-semibold text-foreground">{cityName}</span>
              <span className="truncate font-mono text-[10px] text-muted-foreground">
                {year}年{monthNames[month - 1]}
              </span>
            </div>
            <div className="flex flex-col items-start">
              <span className="text-xs font-mono font-semibold text-foreground">
                {popShort(stats.population)}
              </span>
              <span className="text-[9px] text-muted-foreground">{m(UI_LABELS.pop)}</span>
            </div>
            <div className="flex flex-col items-start">
              <span className={`text-xs font-mono font-semibold ${stats.money < 0 ? 'text-red-500' : stats.money < 1000 ? 'text-amber-500' : 'text-green-500'}`}>
                {moneyShort(stats.money)}
              </span>
              <span className="text-[9px] text-muted-foreground">{m(UI_LABELS.funds)}</span>
            </div>
          </button>

          {/* Speed controls and exit button */}
          <div className="flex items-center gap-1">
            <div className="flex items-center gap-0 bg-secondary rounded-sm h-6 overflow-hidden p-0 m-0">
              <button
                onClick={() => setSpeed(0)}
                className={`h-6 w-6 min-w-6 p-0 m-0 flex items-center justify-center rounded-none ${
                  speed === 0 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent/20'
                }`}
                title="暂停"
              >
                <PauseIcon size={12} />
              </button>
              <button
                onClick={() => setSpeed(1)}
                className={`h-6 w-6 min-w-6 p-0 m-0 flex items-center justify-center rounded-none ${
                  speed === 1 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent/20'
                }`}
                title="正常速度"
              >
                <PlayIcon size={12} />
              </button>
              <button
                onClick={() => setSpeed(2)}
                className={`h-6 w-6 min-w-6 p-0 m-0 flex items-center justify-center rounded-none ${
                  speed === 2 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent/20'
                }`}
                title="2 倍速"
              >
                <div className="flex items-center -space-x-[5px]">
                  <PlayIcon size={12} />
                  <PlayIcon size={12} />
                </div>
              </button>
              <button
                onClick={() => setSpeed(3)}
                className={`h-6 w-6 min-w-6 p-0 m-0 flex items-center justify-center rounded-none ${
                  speed === 3 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent/20'
                }`}
                title="3 倍速"
              >
                <div className="flex items-center -space-x-[7px]">
                  <PlayIcon size={12} />
                  <PlayIcon size={12} />
                  <PlayIcon size={12} />
                </div>
              </button>
            </div>

            {/* Language selector, Share, and Exit button group */}
            <div className="flex items-center -space-x-0.5">
              {onShare && (
                <button
                  onClick={onShare}
                  className="h-6 w-4 p-0 m-0 flex items-center justify-center text-muted-foreground hover:text-foreground"
                  title="邀请玩家"
                >
                  <Users className="w-3 h-3" />
                </button>
              )}

              {onExit && (
                <button
                  onClick={() => setShowExitDialog(true)}
                  className="h-6 w-4 p-0 m-0 flex items-center justify-center text-muted-foreground hover:text-foreground"
                  title="退出到主菜单"
                >
                  <svg 
                    className="w-3 h-3 -scale-x-100" 
                    fill="none" 
                    viewBox="0 0 24 24" 
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                </button>
              )}
            </div>
          </div>

        </div>

        {/* Demand indicators row */}
        <div className="flex items-center justify-between border-t border-sidebar-border/50 bg-secondary/30 px-3 min-[768px]:border-l min-[768px]:border-t-0">
          <div className="flex items-center gap-2" role="group" aria-label="分区需求">
            <DemandBar label="住宅" demand={stats.demand.residential} color="text-green-500" />
            <DemandBar label="商业" demand={stats.demand.commercial} color="text-blue-500" />
            <DemandBar label="工业" demand={stats.demand.industrial} color="text-amber-500" />
          </div>

          <button
            className="flex items-center gap-1 active:opacity-70"
            onClick={() => {
              const newShowTaxSlider = !showTaxSlider;
              setShowTaxSlider(newShowTaxSlider);
              if (newShowTaxSlider && selectedTile) {
                onCloseTile();
              }
            }}
          >
            <span className="text-[9px] text-muted-foreground">{m(UI_LABELS.tax)}</span>
            <span className="text-[10px] font-mono text-foreground">{taxRate}%</span>
          </button>

          <div className="flex items-center gap-1">
            <span className={`text-[10px] font-mono ${stats.income - stats.expenses >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {stats.income - stats.expenses >= 0 ? '+' : ''}${(stats.income - stats.expenses).toLocaleString()}/月
            </span>
          </div>
        </div>

        {/* Tax Slider Row */}
        {showTaxSlider && !selectedTile && (
          <div className="col-span-full border-t border-sidebar-border/50 bg-secondary/30 px-3 py-0.5 flex items-center gap-2 text-[10px]">
            <span className="text-muted-foreground whitespace-nowrap">{m(UI_LABELS.taxRate)}</span>
            <Slider
              value={[taxRate]}
              onValueChange={(value) => setTaxRate(value[0])}
              min={0}
              max={100}
              step={1}
              className="flex-1"
            />
            <span className="font-mono text-foreground w-8 text-right shrink-0">{taxRate}%</span>
            <button 
              onClick={() => setShowTaxSlider(false)} 
              className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              <CloseIcon size={12} />
            </button>
          </div>
        )}

        {selectedTile && !showDetails && <TileSummary tile={selectedTile} onClose={onCloseTile} />}
      </Card>

      {/* Expanded Details Panel */}
      {showDetails && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm pt-[72px]"
          onClick={() => setShowDetails(false)}
        >
          <Card
            className="mx-2 mt-2 rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Stats grid */}
            <div className="p-4 grid grid-cols-5 gap-3">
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
                <span className="text-sm text-muted-foreground">{m(UI_LABELS.weeklyNet)}</span>
                <span className={`text-sm font-mono ${stats.income - stats.expenses >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  ${Math.floor((stats.income - stats.expenses) / 4).toLocaleString()}
                </span>
              </div>
            </div>

            <Separator />

            {/* Tax slider */}
            <div className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">{m(UI_LABELS.taxRate)}</span>
                <span className="text-sm font-mono text-foreground">{taxRate}%</span>
              </div>
              <Slider
                value={[taxRate]}
                onValueChange={(value) => setTaxRate(value[0])}
                min={0}
                max={100}
                step={1}
                className="w-full"
              />
              <div className="flex justify-between mt-1 text-[10px] text-muted-foreground">
                <span>0%</span>
                <span>100%</span>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Exit confirmation dialog */}
      <Dialog open={showExitDialog} onOpenChange={setShowExitDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{m(UI_LABELS.exitDialogTitle)}</DialogTitle>
            <DialogDescription>
              {m(UI_LABELS.exitDialogDescription)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={handleExitWithoutSaving}
              className="w-full sm:w-auto"
            >
              {m(UI_LABELS.exitWithoutSaving)}
            </Button>
            <Button
              onClick={handleSaveAndExit}
              className="w-full sm:w-auto"
            >
              {m(UI_LABELS.saveAndExit)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
      <span className="text-[9px] text-muted-foreground">{label}</span>
    </div>
  );
}

export default MobileTopBar;
