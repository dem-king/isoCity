'use client';

import { useBuildMessages } from '@/components/game/useBuildMessages';
import React, { useEffect, useRef, useState } from 'react';
import { msg } from 'gt-next';
import { Keyboard, LogOut, MapPinned, MessageCircle, Palette, Scaling, Search, Users } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useMultiplayerOptional } from '@/context/MultiplayerContext';
import { StylePicker } from '@/components/game/StylePicker';
import { useCitizenEnglish, useCitizenFeedEnabled } from '@/components/game/panels/citizenFeedStore';
import { openShortcutsHelp } from '@/components/game/ShortcutsHelp';
import { ShareModal } from '@/components/multiplayer/ShareModal';
import { openCommandMenu } from '@/components/ui/CommandMenu';
import { CityExitDialog } from '@/components/game/CityExitDialog';
import { BudgetIcon, ChartIcon, AdvisorIcon, SettingsIcon, TrophyIcon, MuseumIcon } from '@/components/ui/Icons';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TOOL_INFO } from '@/types/game';

const UI_LABELS = {
  budget: msg('Budget'),
  statistics: msg('Statistics'),
  advisors: msg('Advisors'),
  settings: msg('Settings'),
  yearbook: msg('年鉴'),
  blueprint: msg('蓝图'),
  citizen: msg('市民广场'),
  citizenShort: msg('市民'),
};

function RailButton({ icon, label, title = label, active, onClick }: {
  icon: React.ReactNode;
  label: string;
  title?: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-label={title} aria-pressed={active} title={title} onClick={onClick}
      className="flex min-h-9 w-full flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 text-[10px] leading-3 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-pressed:bg-primary/15 aria-pressed:text-primary focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
      {icon}
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}

// 只保留城市管理入口。切换建造分类不再改变画布宽度和镜头位置。
export const Sidebar = React.memo(function Sidebar({ onExit, planning, onDistricts }: { onExit?: () => void; planning: boolean; onDistricts: () => void }) {
  const { state, setActivePanel, expandCity, shrinkCity, currentStyle, setCurrentStyle } = useGame();
  const citizenFeedEnabled = useCitizenFeedEnabled();
  const citizenEnglish = useCitizenEnglish();
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [menu, setMenu] = useState<'style' | 'resize' | null>(null);
  const multiplayer = useMultiplayerOptional();
  const hasShownShareModalRef = useRef(false);
  // Auto-show share modal when first connecting as host (not guest)
  // Guests have initialState set (received from host), hosts don't
  useEffect(() => {
    const isHost = multiplayer?.connectionState === 'connected' && multiplayer?.roomCode && !multiplayer?.initialState;
    if (isHost && !hasShownShareModalRef.current) {
      hasShownShareModalRef.current = true;
      // Defer to the next tick: opening a dialog synchronously from an effect
      // triggers a cascading render on mount.
      const timer = window.setTimeout(() => setShowShareModal(true), 0);
      return () => window.clearTimeout(timer);
    }
  }, [multiplayer?.connectionState, multiplayer?.roomCode, multiplayer?.initialState]);

  const m = useBuildMessages();

  const expandCityActions = [
    {
      key: 'expand_city',
      name: TOOL_INFO['expand_city'].name,
      description: state.terrainPreset
        ? '四边各扩 15 格，沿用原有地形，原城不变'
        : '四边各扩 15 格，外围自动生成山丘和水岸，原城不变',
      onClick: expandCity,
    },
    {
      key: 'shrink_city',
      name: TOOL_INFO['shrink_city'].name,
      description: '从城市四边各收缩 15 格',
      onClick: shrinkCity,
    },
  ];

  const panelButtons = [
    { panel: 'budget' as const, icon: <BudgetIcon size={16} />, labelKey: 'budget' as const },
    { panel: 'statistics' as const, icon: <ChartIcon size={16} />, labelKey: 'statistics' as const },
    { panel: 'advisors' as const, icon: <AdvisorIcon size={16} />, labelKey: 'advisors' as const },
    { panel: 'citizen' as const, icon: <MessageCircle size={16} />, labelKey: 'citizen' as const },
    { panel: 'yearbook' as const, icon: <TrophyIcon size={16} />, labelKey: 'yearbook' as const },
    { panel: 'blueprint' as const, icon: <MuseumIcon size={16} />, labelKey: 'blueprint' as const },
    { panel: 'settings' as const, icon: <SettingsIcon size={16} />, labelKey: 'settings' as const },
  ].filter(({ panel }) => panel !== 'citizen' || citizenFeedEnabled);

  return (
    <aside aria-label="城市管理" className="z-40 flex h-full w-12 shrink-0 flex-col gap-1 overflow-y-auto border-r border-sidebar-border bg-sidebar px-1 py-2 [scrollbar-width:none]">
      <RailButton icon={<Search size={16} />} label="搜索" title="全局搜索 (Ctrl+K)" onClick={openCommandMenu} />
      <RailButton icon={<Palette size={16} />} label="风格" title="新建筑风格" onClick={() => setMenu('style')} />
      <RailButton icon={<MapPinned size={16} />} label="城区" title="城区与小区" active={planning} onClick={onDistricts} />
      <RailButton icon={<Scaling size={16} />} label="扩建" title="调整城市范围" onClick={() => setMenu('resize')} />
      {multiplayer && <RailButton icon={<Users size={16} />} label="邀请" title="邀请玩家" onClick={() => setShowShareModal(true)} />}
      <div className="mt-auto flex flex-col gap-1 border-y border-sidebar-border py-2">
        {panelButtons.map(({ panel, icon, labelKey }) => (
          <RailButton key={panel} icon={icon} active={state.activePanel === panel}
            title={panel === 'citizen' && citizenEnglish ? 'City Square' : String(m(UI_LABELS[labelKey]))}
            label={panel === 'citizen' && citizenEnglish ? 'Feed' : String(m(panel === 'citizen' ? UI_LABELS.citizenShort : UI_LABELS[labelKey]))}
            onClick={() => setActivePanel(state.activePanel === panel ? 'none' : panel)} />
        ))}
      </div>
      <RailButton icon={<Keyboard size={16} />} label="快捷键" title="快捷键 (?)" onClick={openShortcutsHelp} />
      {onExit && <RailButton icon={<LogOut size={16} />} label="退出" title="退出到主菜单" onClick={() => setShowExitDialog(true)} />}

      <Dialog open={menu !== null} onOpenChange={open => { if (!open) setMenu(null); }}>
        <DialogContent className="max-w-md bg-sidebar">
          <DialogHeader>
            <DialogTitle>{menu === 'style' ? '新建筑风格' : '调整城市范围'}</DialogTitle>
            <DialogDescription>
              {menu === 'style' ? '只影响接下来放置的建筑。已有建筑可在地块详情里单独更换风格。'
                : '扩建会增加四周的可用地块。缩小时将移除四周边缘的地形和建筑。'}
            </DialogDescription>
          </DialogHeader>
          {menu === 'style' ? (
            <StylePicker buildingType="house_medium" selectedStyleId={currentStyle.id} columns={3} size={48} variant="large"
              onSelect={id => { setCurrentStyle(id); setMenu(null); }} />
          ) : menu === 'resize' && (
            <div className="grid gap-2">
              {expandCityActions.map(action => (
                <button key={action.key} type="button" disabled={action.key === 'shrink_city' && state.gridSize < 50}
                  onClick={() => { action.onClick(); setMenu(null); }}
                  className="rounded-lg border border-border p-3 text-left enabled:hover:bg-muted disabled:opacity-40">
                  <span className="block text-sm font-medium">{m(action.name)}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{action.description}</span>
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
      {showExitDialog && onExit && <CityExitDialog onCancel={() => setShowExitDialog(false)} onExit={onExit} />}

      {multiplayer && (
        <ShareModal
          open={showShareModal}
          onOpenChange={setShowShareModal}
        />
      )}
    </aside>
  );
});

export default Sidebar;
