'use client';

import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { msg } from 'gt-next';
import {
  BookOpen, Check, ChevronDown, CircleOff, LandPlot, Landmark, Layers, Map, Palette, ParkingSquare,
  X, MessageCircle, Car, Route, Bus, Volume2, ChartNoAxesCombined, Undo2, Redo2,
} from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { TOOL_INFO } from '@/types/game';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StylePicker } from '@/components/game/StylePicker';
import { useBuildMessages } from '@/components/game/useBuildMessages';
import { useCitizenEnglish, useCitizenFeedEnabled } from '@/components/game/panels/citizenFeedStore';
import type { OverlayMode } from '@/components/game/types';
import {
  SubwayIcon, PowerIcon, WaterIcon, BudgetIcon, ChartIcon,
  AdvisorIcon, TrophyIcon, SettingsIcon, FireIcon, HealthIcon, EducationIcon, SafetyIcon,
} from '@/components/ui/Icons';

const panels = [
  { id: 'budget', label: msg('Budget'), icon: BudgetIcon },
  { id: 'statistics', label: msg('Statistics'), icon: ChartIcon },
  { id: 'advisors', label: msg('Advisors'), icon: AdvisorIcon },
  { id: 'citizen', label: msg('市民广场'), icon: MessageCircle },
  { id: 'yearbook', label: msg('年鉴'), icon: BookOpen },
  { id: 'blueprint', label: msg('蓝图'), icon: Map },
  { id: 'settings', label: msg('Settings'), icon: SettingsIcon },
] as const;

const overlays = [
  { id: 'none', label: msg('None'), icon: CircleOff },
  { id: 'power', label: msg('Power'), icon: PowerIcon },
  { id: 'water', label: msg('Water'), icon: WaterIcon },
  { id: 'fire', label: msg('Fire'), icon: FireIcon },
  { id: 'police', label: msg('Police'), icon: SafetyIcon },
  { id: 'health', label: msg('Health'), icon: HealthIcon },
  { id: 'education', label: msg('Education'), icon: EducationIcon },
  { id: 'subway', label: msg('Subway'), icon: SubwayIcon },
  { id: 'traffic', label: msg('拥堵'), english: 'Traffic', icon: Car },
  { id: 'parking', label: msg('停车'), english: 'Parking', icon: ParkingSquare },
  { id: 'noise', label: msg('噪声'), english: 'Noise', icon: Volume2 },
  { id: 'accessibility', label: msg('可达性'), english: 'Access', icon: Route },
  { id: 'transit', label: msg('公共交通'), english: 'Transit', icon: Bus },
  { id: 'landValue', label: msg('地价'), english: 'Land value', icon: ChartNoAxesCombined },
] as const;

export interface CityMenuProps {
  placementPending: boolean;
  onOpenPanel: (panel: typeof panels[number]['id']) => void;
  overlayMode?: OverlayMode;
  setOverlayMode?: (mode: OverlayMode) => void;
}

const menuTabs = [
  { id: 'management', label: '管理', icon: Landmark },
  { id: 'styles', label: '风格', icon: Palette },
  { id: 'overlays', label: '覆盖', icon: Layers },
];

export function MobileCityMenu({ onOpenPanel, overlayMode, setOverlayMode, onClose, placementPending }:
  CityMenuProps & { onClose: () => void }) {
  const { state, expandCity, shrinkCity, currentStyle, setCurrentStyle, undo, redo, canUndo, canRedo } = useGame();
  const citizenFeedEnabled = useCitizenFeedEnabled();
  const citizenEnglish = useCitizenEnglish();
  const m = useBuildMessages();
  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-sm" />
        <Dialog.Content
          data-fullscreen
          aria-describedby={undefined}
          onOpenAutoFocus={event => event.preventDefault()}
          className="fixed inset-x-0 bottom-0 z-[10000] mx-auto h-[min(76dvh,600px)] max-h-[calc(100dvh-var(--safe-area-inset-top)-8px)] max-w-5xl overflow-hidden rounded-t-2xl border-t border-sidebar-border bg-card shadow-lg safe-area-bottom safe-area-left safe-area-right landscape:h-[96dvh] motion-safe:animate-in motion-safe:slide-in-from-bottom-8 motion-safe:duration-150"
        >
          <Dialog.Title className="sr-only">城市工具与管理</Dialog.Title>
          <Tabs defaultValue="management" className="flex h-full flex-col">
            <div className="flex shrink-0 items-center gap-1 border-b border-border p-2">
              <TabsList aria-label="工具菜单" className="h-auto min-w-0 flex-1 gap-1 bg-transparent p-0">
                {menuTabs.map(({ id, label, icon: Icon }) => (
                  (id !== 'overlays' || setOverlayMode) && (
                    <TabsTrigger
                      key={id}
                      value={id}
                      className="h-11 min-w-0 flex-1 gap-1 rounded-lg px-0 text-slate-300 data-[state=active]:bg-primary/20 data-[state=active]:font-semibold data-[state=active]:text-blue-300"
                    >
                      <Icon size={17} />
                      {label}
                    </TabsTrigger>
                  )
                ))}
              </TabsList>
              <Dialog.Close asChild>
                <Button size="icon" variant="ghost" aria-label="关闭城市菜单" className="h-11 w-11 shrink-0 rounded-full text-slate-300">
                  <X size={22} />
                </Button>
              </Dialog.Close>
            </div>

            <TabsContent value="styles" className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
              <h2 className="mb-1 font-semibold">新建筑风格</h2>
              <p className="mb-4 text-sm text-slate-300">仅用于新建的建筑，同一座城市可以混搭多种风格。</p>
              <StylePicker
                selectedStyleId={currentStyle.id}
                onSelect={setCurrentStyle}
                columns={3}
                size={68}
                variant="large"
              />
            </TabsContent>

            {setOverlayMode && (
              <TabsContent value="overlays" className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
                <h2 className="mb-3 font-semibold">{m(msg('View Overlays'))}</h2>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {overlays.map(({ id, label, icon: Icon, ...entry }) => (
                    <Button
                      key={id}
                      variant={overlayMode === id ? 'default' : 'secondary'}
                      aria-pressed={overlayMode === id}
                      className="h-16 gap-2 rounded-xl"
                      onClick={() => { setOverlayMode(id); onClose(); }}
                    >
                      <Icon size={20} />
                      {citizenEnglish && 'english' in entry ? entry.english : m(label)}
                      {overlayMode === id && <Check size={16} />}
                    </Button>
                  ))}
                </div>
              </TabsContent>
            )}

            <TabsContent value="management" className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
              <h2 className="mb-3 font-semibold">{m(msg('City Management'))}</h2>
              <div className="grid grid-cols-3 gap-2">
                {panels.filter(({ id }) => id !== 'citizen' || citizenFeedEnabled).map(({ id, label, icon: Icon }) => (
                  <Button
                    key={id}
                    variant="secondary"
                    className="h-20 flex-col gap-2 rounded-xl px-1"
                    onClick={() => { onOpenPanel(id); onClose(); }}
                  >
                    <Icon size={22} className="text-blue-300" />
                    {id === 'citizen' && citizenEnglish ? 'City Square' : m(label)}
                  </Button>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button variant="secondary" className="h-12 gap-2 rounded-lg" disabled={placementPending || !canUndo} onClick={() => { undo(); onClose(); }}>
                  <Undo2 size={17} />撤销
                </Button>
                <Button variant="secondary" className="h-12 gap-2 rounded-lg" disabled={placementPending || !canRedo} onClick={() => { redo(); onClose(); }}>
                  <Redo2 size={17} />重做
                </Button>
              </div>
              <details className="group mt-4 border-t border-border">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-medium">
                  <LandPlot size={18} />
                  {m(msg('Expand City'))}
                  <ChevronDown size={18} className="ml-auto group-open:rotate-180" />
                </summary>
                <p className="mb-2 text-xs leading-relaxed text-muted-foreground">
                  {state.terrainPreset
                    ? '扩建时四边各增加 15 格，沿用原有地形，原城不变。'
                    : '扩建时四边各增加 15 格，外围自动生成山丘和水岸，原城不变。'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" className="h-12 rounded-lg" onClick={() => { expandCity(); onClose(); }}>
                    {m(TOOL_INFO.expand_city.name)}
                  </Button>
                  <Button variant="secondary" className="h-12 rounded-lg" disabled={state.gridSize < 50} onClick={() => { shrinkCity(); onClose(); }}>
                    {m(TOOL_INFO.shrink_city.name)}
                  </Button>
                </div>
              </details>
            </TabsContent>
          </Tabs>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
