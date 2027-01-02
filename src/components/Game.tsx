'use client';

import React, { useRef, useState, useCallback, useEffect, useEffectEvent } from 'react';
import { useGame } from '@/context/GameContext';
import { Tool } from '@/types/game';
import { useMobile } from '@/hooks/useMobile';
import { MobileToolbar } from '@/components/mobile/MobileToolbar';
import { MobileTopBar } from '@/components/mobile/MobileTopBar';
import { msg, useMessages, useGT } from 'gt-next';

// Import shadcn components
import { TooltipProvider } from '@/components/ui/tooltip';
import { useCheatCodes } from '@/hooks/useCheatCodes';
import { VinnieDialog } from '@/components/VinnieDialog';
import { CommandMenu, openCommandMenu } from '@/components/ui/CommandMenu';
import { TipToast } from '@/components/ui/TipToast';
import { useTipSystem } from '@/hooks/useTipSystem';
import { useMultiplayerSync } from '@/hooks/useMultiplayerSync';
import { useCopyRoomLink } from '@/hooks/useCopyRoomLink';
import { useMultiplayerOptional } from '@/context/MultiplayerContext';
import { ShareModal } from '@/components/multiplayer/ShareModal';
import { Copy, Check, RotateCcw, RotateCw, Map as MapIcon } from 'lucide-react';
import { createRecentToolCycler } from '@/lib/recentTools';

// Import game components
import { OverlayMode } from '@/components/game/types';
import { getOverlayForTool } from '@/components/game/overlays';
import { OverlayModeToggle } from '@/components/game/OverlayModeToggle';
import { DistrictPanel, useDistrictPlanner } from '@/components/game/DistrictPanel';
import { Sidebar } from '@/components/game/Sidebar';
import { BuildDock, useDockPreference, type DockGroup } from '@/components/game/BuildDock';
import { BuildCatalogDialog } from '@/components/game/BuildCatalogDialog';
import {
  BudgetPanel,
  StatisticsPanel,
  SettingsPanel,
  AdvisorsPanel,
  YearbookPanel,
  BlueprintPanel,
  CitizenFeedPanel,
} from '@/components/game/panels';
import { useCitizenMap } from '@/components/game/useCitizenMap';
import { CitizenReminder } from '@/components/game/CitizenReminder';
import { CitizenDanmaku } from '@/components/game/CitizenDanmaku';
import { MiniMap } from '@/components/game/MiniMap';
import type { CameraFootprint } from '@/components/game/roam/scene';
import { TopBar } from '@/components/game/TopBar';
import { CityScene, type CitySceneProps } from '@/components/game/CityScene';
import { ViewRotateControl } from '@/components/game/ViewRotateControl';
import { ShortcutsHelp, openShortcutsHelp } from '@/components/game/ShortcutsHelp';
import { KEY_TO_TOOL } from '@/components/game/keyboardShortcuts';
import mobileStyles from '@/components/mobile/MobileBuild.module.css';

// Cargo type names for notifications
const CARGO_TYPE_NAMES = [msg('containers'), msg('bulk materials'), msg('oil')];

type ViewportListener = (viewport: CameraFootprint) => void;

// Keep frequent camera reports local to the map and compass. Moving in 3D
// should not re-render Game, its construction panels or the simulation.
function MapControls({ ref, showMiniMap, toggleMiniMap, onNavigate, onRotate }: {
  ref: React.Ref<ViewportListener>;
  showMiniMap: boolean;
  toggleMiniMap: () => void;
  onNavigate: (x: number, y: number) => void;
  onRotate: (direction: 1 | -1) => void;
}) {
  const [viewport, setViewport] = useState<CameraFootprint | null>(null);
  React.useImperativeHandle(ref, () => setViewport, []);
  return (
    <div className="relative flex flex-col items-end gap-1.5 justify-self-end lg:flex-row lg:items-center [&>*]:pointer-events-auto">
      {showMiniMap && (
        <div className="absolute bottom-full right-0 mb-2">
          <MiniMap onNavigate={onNavigate} viewport={viewport} />
        </div>
      )}
      <ViewRotateControl cameraAngle={viewport?.angle} onRotate={onRotate} />
      <button type="button" onClick={toggleMiniMap} aria-expanded={showMiniMap}
        aria-label="小地图" title={showMiniMap ? '折叠小地图 (M)' : '展开小地图 (M)'}
        className="flex size-10 items-center justify-center rounded-xl border border-border/70 bg-card/95 shadow-lg hover:bg-muted">
        <MapIcon className={showMiniMap ? 'size-4 text-primary' : 'size-4'} />
      </button>
    </div>
  );
}

export default function Game({ onExit }: { onExit?: () => void }) {
  const gt = useGT();
  const m = useMessages();
  const { state, setTool, setActivePanel, addMoney, addNotification, setSpeed, undo, redo, blueprintStamp, setBlueprintStamp } = useGame();
  const [savedOverlay, setOverlayMode] = useState<OverlayMode>('none');
  const [overlayMenuOpen, setOverlayMenuOpen] = useState(false);
  const [miniMapCollapsed, setMiniMapCollapsed] = useState(false);
  const [buildGroup, setBuildGroup] = useState<DockGroup | null>(null);
  const [pinned, togglePin] = useDockPreference('pinned');
  const [cycleRecentTool] = useState(createRecentToolCycler);
  const [catalog, setCatalog] = useState<{ group?: string; section?: string } | null>(null);
  const [pickingTool, setPickingTool] = useState(false);
  const [placementPending, setPlacementPending] = useState(false);
  const [selectedTile, setSelectedTile] = useState<CitySceneProps['selectedTile']>(null);
  const [navigationTarget, setNavigationTarget] = useState<CitySceneProps['navigationTarget']>(null);
  const [selectionCity, setSelectionCity] = useState(state.id);
  if (selectionCity !== state.id) {
    setSelectionCity(state.id);
    setSelectedTile(null);
    setNavigationTarget(null);
  }
  const onNavigationComplete = useCallback(() => setNavigationTarget(null), []);
  const citizen = useCitizenMap(setNavigationTarget, setSelectedTile);
  const planner = useDistrictPlanner();
  const { close: closeDistricts } = planner;
  const planning = !!planner.map;
  const keepOverlayOnSelect = useEffectEvent(() => !!citizen.map || pickingTool);
  const overlayMode = citizen.map?.temporary ?? savedOverlay;
  const closeCitizenMap = citizen.map?.close;
  const chooseOverlay = (mode: OverlayMode) => {
    closeDistricts();
    citizen.releaseLayer();
    setOverlayMode(mode);
  };
  const mapControls = useRef<ViewportListener | null>(null);
  const reportViewport = useCallback((next: CameraFootprint) => mapControls.current?.(next), []);
  const navigateMap = useCallback((x: number, y: number) => setNavigationTarget({ x, y }), []);
  const watchAmbulanceRef = useRef<((id: number) => void) | null>(null);
  const rotate3DRef = useRef<((direction: 1 | -1) => void) | null>(null);
  const turnCamera = useCallback((direction: 1 | -1) => {
    rotate3DRef.current?.(direction);
  }, []);
  const isInitialMount = useRef(true);
  const { isMobileDevice, isSmallScreen, isTouchDevice, screenWidth, screenHeight } = useMobile();
  // Keep the same canvas (and its live trips and camera) on phones rotated to landscape.
  const isMobile = isMobileDevice || isSmallScreen || (isTouchDevice && screenHeight < 540 && screenWidth < 1024);
  const [showShareModal, setShowShareModal] = useState(false);
  const multiplayer = useMultiplayerOptional();

  // 选择工具、取同款和盖蓝图互斥。切换工具不会关闭已固定的素材栏。
  const chooseTool = useCallback((tool: Tool) => {
    closeDistricts();
    setPickingTool(false);
    setBlueprintStamp(null);
    setSelectedTile(null);
    if (!pinned || tool === 'select' || tool === 'bulldoze') setBuildGroup(null);
    setTool(tool);
  }, [closeDistricts, setBlueprintStamp, setTool, pinned]);

  const openDistricts = () => {
    closeCitizenMap?.();
    chooseTool('select');
    setOverlayMenuOpen(false);
    setOverlayMode('none');
    planner.select();
  };

  const changePickingTool = useCallback((active: boolean) => {
    if (active) {
      closeDistricts();
      closeCitizenMap?.();
      setOverlayMenuOpen(false);
      setBlueprintStamp(null);
      setSelectedTile(null);
      if (!pinned) setBuildGroup(null);
      setTool('select');
    }
    setPickingTool(active);
  }, [closeDistricts, closeCitizenMap, pinned, setBlueprintStamp, setTool]);

  const showCatalog = useCallback((group?: string, section?: string) => {
    setPickingTool(false);
    setOverlayMenuOpen(false);
    closeDistricts();
    setCatalog({ group, section });
  }, [closeDistricts]);

  // 小屏下建造时暂时让出地图位置，关闭面板后恢复玩家原来的偏好。
  const compactMap = screenWidth < 1280;
  const showMiniMap = !miniMapCollapsed && !(compactMap && buildGroup) && !selectedTile;
  const toggleMiniMap = useCallback(() => {
    if (compactMap && buildGroup) setBuildGroup(null);
    setSelectedTile(null);
    setMiniMapCollapsed(showMiniMap);
  }, [buildGroup, compactMap, showMiniMap]);

  // Cheat code system
  const {
    triggeredCheat,
    showVinnieDialog,
    setShowVinnieDialog,
    clearTriggeredCheat,
  } = useCheatCodes();
  
  // Tip system for helping new players
  const {
    currentTip,
    isVisible: isTipVisible,
    onContinue: onTipContinue,
    onSkipAll: onTipSkipAll,
  } = useTipSystem(state);
  
  // Multiplayer sync
  const {
    isMultiplayer,
    roomCode,
    players,
    leaveRoom,
  } = useMultiplayerSync();

  // The launcher keeps its multiplayer provider mounted when returning to the city list.
  const handleExit = useCallback(() => {
    if (roomCode) leaveRoom();
    onExit?.();
  }, [roomCode, leaveRoom, onExit]);
  
  const { copied: copiedRoomLink, handleCopyRoomLink } = useCopyRoomLink(roomCode, 'coop');
  const initialSelectedToolRef = useRef<Tool | null>(null);
  const previousSelectedToolRef = useRef<Tool | null>(null);
  const hasCapturedInitialTool = useRef(false);
  const currentSelectedToolRef = useRef<Tool>(state.selectedTool);
  
  // Keep currentSelectedToolRef in sync with state
  useEffect(() => {
    currentSelectedToolRef.current = state.selectedTool;
  }, [state.selectedTool]);

  // Track the initial selectedTool after localStorage loads (with a small delay to allow state to load)
  useEffect(() => {
    if (!hasCapturedInitialTool.current) {
      // Use a timeout to ensure localStorage state has loaded
      const timeoutId = setTimeout(() => {
        initialSelectedToolRef.current = currentSelectedToolRef.current;
        previousSelectedToolRef.current = currentSelectedToolRef.current;
        hasCapturedInitialTool.current = true;
      }, 100);
      return () => clearTimeout(timeoutId);
    }
  }, []); // Only run once on mount
  
  // Auto-set overlay when selecting utility tools (but not on initial page load)
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    
    // Visiting a post and sampling both switch to select. Keep the current layer, especially underground tracks.
    if (state.selectedTool === 'select') {
      previousSelectedToolRef.current = state.selectedTool;
      if (keepOverlayOnSelect()) return;
      const timer = setTimeout(() => setOverlayMode('none'), 0);
      return () => clearTimeout(timer);
    }
    
    // Subway tool sets overlay when actively selected (not on page load)
    if (state.selectedTool === 'subway' || state.selectedTool === 'subway_station') {
      previousSelectedToolRef.current = state.selectedTool;
      const timer = setTimeout(() => setOverlayMode('subway'), 0);
      return () => clearTimeout(timer);
    }
    
    // Don't auto-set overlay until we've captured the initial tool
    if (!hasCapturedInitialTool.current) {
      return;
    }
    
    // Don't auto-set overlay if this matches the initial tool from localStorage
    if (initialSelectedToolRef.current !== null && 
        initialSelectedToolRef.current === state.selectedTool) {
      return;
    }
    
    // Don't auto-set overlay if tool hasn't changed
    if (previousSelectedToolRef.current === state.selectedTool) {
      return;
    }
    
    // Update previous tool reference
    previousSelectedToolRef.current = state.selectedTool;
    
    const timer = setTimeout(() => setOverlayMode(getOverlayForTool(state.selectedTool)), 0);
    return () => clearTimeout(timer);
  }, [state.selectedTool]);
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in input fields
      const target = e.target as HTMLElement;
      if (e.defaultPrevented || e.isComposing || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable) {
        return;
      }

      // 有弹窗（面板、搜索、确认框等）打开时，键盘交互交给弹窗自己处理
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"][data-state="open"]')) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (!isMobile || !placementPending) undo();
        return;
      }

      // 重做：Ctrl+Shift+Z / Ctrl+Y
      if ((e.ctrlKey || e.metaKey) && ((e.shiftKey && e.key.toLowerCase() === 'z') || (!e.shiftKey && e.key.toLowerCase() === 'y'))) {
        e.preventDefault();
        if (!isMobile || !placementPending) redo();
        return;
      }

      if (e.key === 'Escape') {
        if (overlayMenuOpen) {
          setOverlayMenuOpen(false);
        } else if (planning) {
          closeDistricts();
        } else if (pickingTool) {
          setPickingTool(false);
        } else if (closeCitizenMap) {
          closeCitizenMap();
        } else if (blueprintStamp) {
          setBlueprintStamp(null);
        } else if (state.selectedTool !== 'select') {
          // 先退出当前工具（与右键一致）；选中服务建筑时自动打开的数据覆盖层会随工具一起复位
          setTool('select');
        } else if (buildGroup) {
          setBuildGroup(null);
        } else if (selectedTile) {
          setSelectedTile(null);
        } else if (overlayMode !== 'none') {
          setOverlayMode('none');
        }
        return;
      }

      // 单键快捷键不响应 Ctrl / Alt / Meta 组合键，避免与浏览器快捷键冲突
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (e.key === '?' || (e.code === 'Slash' && e.shiftKey) || e.key === 'F1') {
        e.preventDefault();
        openShortcutsHelp();
      } else if (e.code === 'Space' || e.key === ' ') {
        // 空格：只负责暂停 / 继续（按下立即生效，不再兼任平移）
        e.preventDefault();
        if (!e.repeat) setSpeed(state.speed === 0 ? 1 : 0);
      } else if (e.key === 'q' || e.key === 'Q') {
        // Rotate camera view counter-clockwise
        e.preventDefault();
        turnCamera(-1);
      } else if (e.key === 'e' || e.key === 'E') {
        // Rotate camera view clockwise
        e.preventDefault();
        turnCamera(1);
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        // Toggle pause/unpause: if paused (speed 0), resume to normal (speed 1)
        // If running, pause (speed 0)
        setSpeed(state.speed === 0 ? 1 : 0);
      } else if (e.key === 'g' || e.key === 'G') {
        if (isMobile || e.repeat) return;
        e.preventDefault();
        showCatalog();
      } else if (e.key === 'm' || e.key === 'M') {
        // 折叠 / 展开小地图
        e.preventDefault();
        toggleMiniMap();
      } else if (e.key === 'o' || e.key === 'O') {
        // 打开 / 关闭数据视图面板
        e.preventDefault();
        setOverlayMenuOpen(prev => !prev);
      } else if (e.key === '/') {
        // 全局搜索
        e.preventDefault();
        openCommandMenu();
      } else if (e.key === '`') {
        // 轮换最近使用的工具
        e.preventDefault();
        const next = cycleRecentTool(state.selectedTool);
        if (next) chooseTool(next);
      } else {
        // 工具快捷键：1/2/3 道路类，R/C/I 分区，B 推土机
        const hotkeyTool = KEY_TO_TOOL[e.key.toLowerCase()];
        if (hotkeyTool) {
          e.preventDefault();
          chooseTool(hotkeyTool);
        }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.selectedTool, state.speed, selectedTile, setTool, setSpeed, overlayMode, overlayMenuOpen, turnCamera, undo, redo, blueprintStamp, setBlueprintStamp, closeCitizenMap, planning, closeDistricts, buildGroup, pickingTool, cycleRecentTool, chooseTool, isMobile, placementPending, showCatalog, toggleMiniMap]);

  // 画布右键取消：优先退出当前工具，再关闭地块详情，保留正在查看的图层
  const handleCanvasCancel = useCallback(() => {
    if (planning) {
      closeDistricts();
    } else if (closeCitizenMap) {
      closeCitizenMap();
    } else if (blueprintStamp) {
      setBlueprintStamp(null);
    } else if (state.selectedTool !== 'select') {
      setTool('select');
    } else if (buildGroup) {
      setBuildGroup(null);
    } else if (selectedTile) {
      setSelectedTile(null);
    } else if (overlayMode !== 'none') {
      setOverlayMode('none');
    }
  }, [state.selectedTool, overlayMode, selectedTile, setTool, blueprintStamp, setBlueprintStamp, closeCitizenMap, planning, closeDistricts, buildGroup]);

  // Handle cheat code triggers
  useEffect(() => {
    if (!triggeredCheat) return;

    switch (triggeredCheat.type) {
      case 'konami':
        addMoney(triggeredCheat.amount);
        addNotification(
          gt('Retro Cheat Activated!'),
          gt('Your accountants are confused but not complaining. You received $50,000!'),
          'trophy'
        );
        clearTriggeredCheat();
        break;

      case 'motherlode':
        addMoney(triggeredCheat.amount);
        addNotification(
          gt('Motherlode!'),
          gt('Your treasury just got a lot heavier. You received $1,000,000!'),
          'trophy'
        );
        clearTriggeredCheat();
        break;

      case 'vinnie':
        // Vinnie dialog is handled by VinnieDialog component
        clearTriggeredCheat();
        break;
    }
  }, [triggeredCheat, addMoney, addNotification, clearTriggeredCheat, gt]);
  
  // Track barge deliveries to show occasional notifications
  const bargeDeliveryCountRef = useRef(0);
  
  // Handle barge cargo delivery - adds money to the city treasury
  const handleBargeDelivery = useCallback((cargoValue: number, cargoType: number) => {
    addMoney(cargoValue);
    bargeDeliveryCountRef.current++;

    // Show a notification every 5 deliveries to avoid spam
    if (bargeDeliveryCountRef.current % 5 === 1) {
      const cargoName = CARGO_TYPE_NAMES[cargoType] || msg('cargo');
      addNotification(
        gt('Cargo Delivered'),
        gt('A shipment of {cargoName} has arrived at the marina. +${cargoValue} trade revenue.', { cargoName: m(cargoName), cargoValue }),
        'ship'
      );
    }
  }, [addMoney, addNotification, gt, m]);

  const citizenFeedPanel = citizen.enabled && (
    <CitizenFeedPanel
      open={state.activePanel === 'citizen'}
      onLocate={citizen.locate}
      onShowMap={citizen.showMap}
      focusId={citizen.focusId}
    />
  );
  const canShowCitizenPosts = !planning && citizen.enabled && !citizen.map && state.activePanel === 'none'
    && state.selectedTool === 'select' && !selectedTile && !blueprintStamp && !isTipVisible
    && !buildGroup && !pickingTool && !catalog && !overlayMenuOpen && !showShareModal && !showVinnieDialog;
  const citizenReminder = (
    <>
      <CitizenReminder mobile={isMobile} onRead={citizen.read} onLocate={post => citizen.locate(post, true, true)}
        visible={canShowCitizenPosts} />
      <CitizenDanmaku key={state.id} mobile={isMobile} multiplayer={isMultiplayer}
        onRead={citizen.read} visible={canShowCitizenPosts} />
    </>
  );

  // The camera stays put when the shelf or tile summary opens. Only floating controls move.
  const mobileShell = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const shell = mobileShell.current;
    if (!isMobile || !shell) return;
    const top = shell.querySelector<HTMLElement>('[data-mobile-topbar]');
    const bottom = shell.querySelector<HTMLElement>('[data-mobile-toolbar]');
    if (!top || !bottom) return;
    const align = () => {
      shell.style.setProperty('--mobile-top', top.offsetHeight + 'px');
      shell.style.setProperty('--mobile-controls-bottom', (bottom.offsetHeight + 8) + 'px');
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(top);
    observer.observe(bottom);
    return () => observer.disconnect();
  }, [isMobile]);

  const tipToast = !planning && state.activePanel === 'none' && !citizen.map && !catalog && !pickingTool &&
    !buildGroup && !blueprintStamp && state.selectedTool === 'select' && !selectedTile && (
    <TipToast
      message={currentTip || ''}
      isVisible={isTipVisible}
      onContinue={onTipContinue}
      onSkipAll={onTipSkipAll}
    />
  );

  // Mobile layout
  if (isMobile) {
    return (
      <TooltipProvider>
        <div ref={mobileShell} className={mobileStyles.shell}>
          {/* Mobile Top Bar */}
          <MobileTopBar 
            selectedTile={state.selectedTool === 'select' ? selectedTile : null}
            onSelectRoad={setSelectedTile}
            onCloseTile={() => setSelectedTile(null)}
            onWatchAmbulance={id => watchAmbulanceRef.current?.(id)}
            onShare={() => setShowShareModal(true)}
            onExit={onExit && handleExit}
          />
          
          {/* Share Modal for mobile co-op */}
          {multiplayer && (
            <ShareModal
              open={showShareModal}
              onOpenChange={setShowShareModal}
            />
          )}
          
          {/* Main canvas area - fills remaining space, with padding for top/bottom bars */}
          <div className={mobileStyles.map}>
            <CityScene
              overlayMode={overlayMode} 
              selectedTile={selectedTile} 
              setSelectedTile={setSelectedTile}
              isMobile={true}
              watchAmbulanceRef={watchAmbulanceRef}
              onPlacementPendingChange={setPlacementPending}
              pickingTool={pickingTool}
              onPickingToolChange={changePickingTool}
              onPickTool={chooseTool}
              onCancel={handleCanvasCancel}
              districtMap={planner.map}
              showDistrictNames={planner.showNames}
              citizenMap={citizen.map}
              navigationTarget={navigationTarget}
              onNavigationComplete={onNavigationComplete}
              onBargeDelivery={handleBargeDelivery}
              rotate3DRef={rotate3DRef}
            />
            {citizenReminder}
            {planning && <DistrictPanel planner={planner} onLocate={setNavigationTarget} mobile={isMobile} />}
            {/* Mobile view rotation buttons */}
            <div className="absolute right-[calc(0.75rem+env(safe-area-inset-right))] bottom-[var(--mobile-controls-bottom,7rem)] z-20 flex gap-2">
              <button
                type="button"
                onClick={() => turnCamera(-1)}
                className="flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-white/15 bg-slate-950/80 text-[11px] text-white shadow-lg active:scale-95"
                aria-label="向左旋转视角"
              >
                <RotateCcw size={17} />
                左转
              </button>
              <button
                type="button"
                onClick={() => turnCamera(1)}
                className="flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-white/15 bg-slate-950/80 text-[11px] text-white shadow-lg active:scale-95"
                aria-label="向右旋转视角"
              >
                <RotateCw size={17} />
                右转
              </button>
            </div>
            
            {/* Multiplayer Players Indicator - Mobile */}
            {!planning && isMultiplayer && state.selectedTool === 'select' && !pickingTool && !selectedTile && (
              <div className="absolute left-2 top-[calc(var(--mobile-top)+0.5rem)] z-20">
                <div className="bg-slate-900/90 border border-slate-700 rounded-lg px-2 py-1.5 shadow-lg">
                  <div className="flex items-center gap-1.5 text-xs text-white">
                    {roomCode && (
                      <>
                        <span className="font-mono tracking-wider">{roomCode}</span>
                        <button
                          onClick={handleCopyRoomLink}
                          className="p-0.5 hover:bg-white/10 rounded transition-colors"
                          title="复制邀请链接"
                        >
                          {copiedRoomLink ? (
                            <Check className="w-3 h-3 text-green-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-400" />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                  {players.length > 0 && (
                    <div className="mt-1 space-y-0.5">
                      {players.map((player) => (
                        <div key={player.id} className="flex items-center gap-1 text-[10px] text-slate-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                          {player.name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          
          {/* Mobile Bottom Toolbar */}
          <MobileToolbar
            onDistricts={openDistricts}
            picking={pickingTool}
            placementPending={placementPending}
            onPick={changePickingTool}
            onSelect={chooseTool}
            onOpenPanel={(panel) => setActivePanel(panel)}
            overlayMode={overlayMode}
            setOverlayMode={chooseOverlay}
          />
          
          {/* Panels - render as fullscreen modals on mobile */}
          {state.activePanel === 'budget' && <BudgetPanel />}
          {state.activePanel === 'statistics' && <StatisticsPanel />}
          {state.activePanel === 'advisors' && <AdvisorsPanel />}
          {citizenFeedPanel}
          {state.activePanel === 'yearbook' && <YearbookPanel />}
          {state.activePanel === 'blueprint' && <BlueprintPanel selectedTile={selectedTile} />}
          {state.activePanel === 'settings' && <SettingsPanel />}
          
          <VinnieDialog open={showVinnieDialog} onOpenChange={setShowVinnieDialog} />
          
          {tipToast}
        </div>
      </TooltipProvider>
    );
  }

  // Desktop layout
  return (
    <TooltipProvider>
      <div className="w-full h-full overflow-hidden bg-background flex">
        <Sidebar planning={planning} onDistricts={planning ? closeDistricts : openDistricts} onExit={onExit && handleExit} />
        
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
          <TopBar />
          <div className="flex-1 min-h-0 relative overflow-visible [--tile-panel-width:clamp(19rem,24vw,21rem)]">
            <CityScene
              overlayMode={overlayMode} 
              selectedTile={selectedTile} 
              setSelectedTile={setSelectedTile}
              districtMap={planner.map}
              showDistrictNames={planner.showNames}
              citizenMap={citizen.map}
              navigationTarget={navigationTarget}
              onNavigationComplete={onNavigationComplete}
              onLocateTile={navigateMap}
              onChangeOverlay={chooseOverlay}
              onViewportChange={reportViewport}
              onBargeDelivery={handleBargeDelivery}
              rotate3DRef={rotate3DRef}
              onCancel={handleCanvasCancel}
              pickingTool={pickingTool}
              onPickingToolChange={changePickingTool}
              onPickTool={chooseTool}
            />
            {citizenReminder}
            {planning && <DistrictPanel planner={planner} onLocate={setNavigationTarget} mobile={isMobile} />}
            {blueprintStamp && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 pointer-events-auto max-w-[92vw] rounded-full border border-primary/40 bg-card/95 backdrop-blur-md px-4 py-1.5 text-xs shadow-lg flex items-center gap-3">
                <span className="truncate">
                  蓝图印章：<span className="font-medium">{blueprintStamp.name}</span>
                  <span className="text-muted-foreground">（{blueprintStamp.width}×{blueprintStamp.height}，点击地块作为左上角 · 右键 / Esc 取消）</span>
                </span>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground shrink-0"
                  onClick={() => setBlueprintStamp(null)}
                >
                  取消
                </button>
              </div>
            )}

            {/* 两侧给数据视图、视角和小地图留位。中间面板开合不改变画布尺寸。 */}
            <div className="pointer-events-none absolute inset-x-3 bottom-3 z-40 grid grid-cols-[44px_minmax(0,1fr)_44px] items-end gap-2 lg:grid-cols-[minmax(0,1fr)_min(880px,calc(100%_-_19rem))_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_min(880px,calc(100%_-_22rem))_minmax(0,1fr)]">
              <div className="pointer-events-auto relative z-10 justify-self-start">
                <OverlayModeToggle
                  overlayMode={overlayMode}
                  setOverlayMode={chooseOverlay}
                  open={overlayMenuOpen}
                  onOpenChange={setOverlayMenuOpen}
                />
              </div>

              <BuildDock
                onDistricts={openDistricts}
                group={buildGroup}
                pinned={pinned}
                togglePin={togglePin}
                onGroup={group => {
                  if (group) {
                    closeDistricts();
                    setSelectedTile(null);
                    setPickingTool(false);
                  }
                  setBuildGroup(group);
                }}
                onSelect={chooseTool}
                picking={pickingTool}
                onPick={changePickingTool}
                onCatalog={showCatalog}
              />

              <MapControls ref={mapControls} showMiniMap={showMiniMap} toggleMiniMap={toggleMiniMap}
                onNavigate={navigateMap} onRotate={turnCamera} />
            </div>

            {/* Multiplayer Players Indicator（左上，避开右上角地块信息面板） */}
            {!planning && isMultiplayer && (
              <div className={`absolute z-20 left-4 ${citizen.map ? 'top-28' : 'top-4'}`}>
                <div className="bg-slate-900/90 border border-slate-700 rounded-lg px-3 py-2 shadow-lg min-w-[120px]">
                  <div className="flex items-center gap-2 text-sm text-white">
                    {roomCode && (
                      <>
                        <span className="font-mono font-medium tracking-wider">{roomCode}</span>
                        <button
                          onClick={handleCopyRoomLink}
                          className="p-1 hover:bg-white/10 rounded transition-colors"
                          title="复制邀请链接"
                        >
                          {copiedRoomLink ? (
                            <Check className="w-3.5 h-3.5 text-green-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-slate-400 hover:text-white" />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                  {players.length > 0 && (
                    <div className="mt-1.5 space-y-0.5">
                      {players.map((player) => (
                        <div key={player.id} className="flex items-center gap-1.5 text-xs text-slate-400">
                          <span className="w-2 h-2 rounded-full bg-green-500" />
                          {player.name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        
        {state.activePanel === 'budget' && <BudgetPanel />}
        {state.activePanel === 'statistics' && <StatisticsPanel />}
        {state.activePanel === 'advisors' && <AdvisorsPanel />}
        {citizenFeedPanel}
        {state.activePanel === 'yearbook' && <YearbookPanel />}
        {state.activePanel === 'blueprint' && <BlueprintPanel selectedTile={selectedTile} />}
        {state.activePanel === 'settings' && <SettingsPanel />}
        
        <VinnieDialog open={showVinnieDialog} onOpenChange={setShowVinnieDialog} />
        <CommandMenu onSelectTool={chooseTool} />
        <BuildCatalogDialog
          open={catalog !== null}
          initialGroup={catalog?.group}
          initialSection={catalog?.section}
          onSelect={chooseTool}
          onOpenChange={open => { if (!open) setCatalog(null); }}
        />
        <ShortcutsHelp />
        
        {tipToast}
      </div>
    </TooltipProvider>
  );
}
