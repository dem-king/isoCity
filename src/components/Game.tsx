'use client';

import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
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
import { TOOL_INFO } from '@/types/game';
import { ToolThumb } from '@/components/game/ToolThumb';
import { getRecentTools, useRecentTools } from '@/lib/recentTools';

// Import game components
import { OverlayMode } from '@/components/game/types';
import { getOverlayForTool } from '@/components/game/overlays';
import { OverlayModeToggle } from '@/components/game/OverlayModeToggle';
import { Sidebar, FOCUS_BUILD_SEARCH_EVENT } from '@/components/game/Sidebar';
import {
  BudgetPanel,
  StatisticsPanel,
  SettingsPanel,
  AdvisorsPanel,
  YearbookPanel,
  BlueprintPanel,
} from '@/components/game/panels';
import { MiniMap } from '@/components/game/MiniMap';
import { TopBar } from '@/components/game/TopBar';
import { CanvasIsometricGrid, RESET_VIEW_EVENT } from '@/components/game/CanvasIsometricGrid';
import { WeatherOverlay } from '@/components/game/WeatherOverlay';
import { ViewRotateControl } from '@/components/game/ViewRotateControl';
import { ViewRotation, normalizeViewRotation } from '@/components/game/viewRotation';
import { ShortcutsHelp, openShortcutsHelp } from '@/components/game/ShortcutsHelp';
import { KEY_TO_TOOL } from '@/components/game/keyboardShortcuts';

// Persisted camera view rotation (0-3, each step = 90°)
const VIEW_ROTATION_STORAGE_KEY = 'isocity-view-rotation';
// Persisted sidebar collapsed state
const SIDEBAR_COLLAPSED_STORAGE_KEY = 'isocity-sidebar-collapsed';

// Cargo type names for notifications
const CARGO_TYPE_NAMES = [msg('containers'), msg('bulk materials'), msg('oil')];

export default function Game({ onExit }: { onExit?: () => void }) {
  const gt = useGT();
  const m = useMessages();
  const { state, setTool, setActivePanel, addMoney, addNotification, setSpeed, undo, canUndo, undoLabel, redo, canRedo, redoLabel, blueprintStamp, setBlueprintStamp, currentStyle } = useGame();
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('none');
  const [overlayMenuOpen, setOverlayMenuOpen] = useState(false);
  const [miniMapCollapsed, setMiniMapCollapsed] = useState(false);
  const recentTools = useRecentTools();
  const [selectedTile, setSelectedTile] = useState<{ x: number; y: number } | null>(null);
  const [viewRotation, setViewRotation] = useState<ViewRotation>(0);
  const rotateView = useCallback((direction: 1 | -1) => {
    setViewRotation(prev => normalizeViewRotation(prev + direction));
  }, []);
  const [navigationTarget, setNavigationTarget] = useState<{ x: number; y: number } | null>(null);
  const [viewport, setViewport] = useState<{ offset: { x: number; y: number }; zoom: number; canvasSize: { width: number; height: number } } | null>(null);
  const isInitialMount = useRef(true);
  const { isMobileDevice, isSmallScreen } = useMobile();
  const isMobile = isMobileDevice || isSmallScreen;
  const [showShareModal, setShowShareModal] = useState(false);
  const multiplayer = useMultiplayerOptional();

  // 侧边栏折叠状态（本地持久化）
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const sidebarRestoredRef = useRef(false);
  const toggleSidebar = useCallback(() => setSidebarCollapsed(prev => !prev), []);
  useEffect(() => {
    // 延迟到下一帧恢复，避免在 effect 内同步 setState 触发级联渲染
    const rafId = requestAnimationFrame(() => {
      try {
        if (window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1') {
          setSidebarCollapsed(true);
        }
      } catch {
        // localStorage unavailable - keep expanded
      }
      sidebarRestoredRef.current = true;
    });
    return () => cancelAnimationFrame(rafId);
  }, []);
  useEffect(() => {
    if (!sidebarRestoredRef.current) return;
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // ignore persistence failures
    }
  }, [sidebarCollapsed]);
  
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
    isHost,
    playerCount,
    roomCode,
    players,
    broadcastPlace,
    leaveRoom,
  } = useMultiplayerSync();
  
  const { copied: copiedRoomLink, handleCopyRoomLink } = useCopyRoomLink(roomCode, 'coop');
  const initialSelectedToolRef = useRef<Tool | null>(null);
  const previousSelectedToolRef = useRef<Tool | null>(null);
  const hasCapturedInitialTool = useRef(false);
  const currentSelectedToolRef = useRef<Tool>(state.selectedTool);
  
  // Keep currentSelectedToolRef in sync with state
  useEffect(() => {
    currentSelectedToolRef.current = state.selectedTool;
  }, [state.selectedTool]);

  // Restore + persist the camera view rotation.
  // Restore is deferred to the next frame (same pattern as the landing page)
  // and the persist effect waits for it so the default 0° never overwrites a
  // saved orientation before it has been read back.
  const rotationRestoredRef = useRef(false);
  useEffect(() => {
    const restoreRotation = () => {
      try {
        const saved = window.localStorage.getItem(VIEW_ROTATION_STORAGE_KEY);
        if (saved !== null) {
          const parsed = parseInt(saved, 10);
          if (!Number.isNaN(parsed)) {
            setViewRotation(normalizeViewRotation(parsed));
          }
        }
      } catch {
        // localStorage unavailable - keep default view
      }
      rotationRestoredRef.current = true;
    };
    const rafId = requestAnimationFrame(restoreRotation);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (!rotationRestoredRef.current) return;
    try {
      window.localStorage.setItem(VIEW_ROTATION_STORAGE_KEY, String(viewRotation));
    } catch {
      // ignore persistence failures
    }
  }, [viewRotation]);
  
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
    
    // Select tool always resets overlay to none (user is explicitly switching to select)
    if (state.selectedTool === 'select') {
      setTimeout(() => {
        setOverlayMode('none');
      }, 0);
      previousSelectedToolRef.current = state.selectedTool;
      return;
    }
    
    // Subway tool sets overlay when actively selected (not on page load)
    if (state.selectedTool === 'subway' || state.selectedTool === 'subway_station') {
      setTimeout(() => {
        setOverlayMode('subway');
      }, 0);
      previousSelectedToolRef.current = state.selectedTool;
      return;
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
    
    setTimeout(() => {
      setOverlayMode(getOverlayForTool(state.selectedTool));
    }, 0);
  }, [state.selectedTool]);
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in input fields
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      // 有弹窗（面板、搜索、确认框等）打开时，键盘交互交给弹窗自己处理
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"][data-state="open"]')) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
        return;
      }

      // 重做：Ctrl+Shift+Z / Ctrl+Y
      if ((e.ctrlKey || e.metaKey) && ((e.shiftKey && e.key.toLowerCase() === 'z') || (!e.shiftKey && e.key.toLowerCase() === 'y'))) {
        e.preventDefault();
        redo();
        return;
      }

      if (e.key === 'Escape') {
        if (overlayMenuOpen) {
          setOverlayMenuOpen(false);
        } else if (blueprintStamp) {
          setBlueprintStamp(null);
        } else if (overlayMode !== 'none') {
          setOverlayMode('none');
        } else if (selectedTile) {
          setSelectedTile(null);
        } else if (state.selectedTool !== 'select') {
          setTool('select');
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
        rotateView(-1);
      } else if (e.key === 'e' || e.key === 'E') {
        // Rotate camera view clockwise
        e.preventDefault();
        rotateView(1);
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        // Toggle pause/unpause: if paused (speed 0), resume to normal (speed 1)
        // If running, pause (speed 0)
        setSpeed(state.speed === 0 ? 1 : 0);
      } else if (e.key === 'g' || e.key === 'G') {
        // 聚焦侧栏建筑搜索
        e.preventDefault();
        window.dispatchEvent(new Event(FOCUS_BUILD_SEARCH_EVENT));
      } else if (e.key === 'm' || e.key === 'M') {
        // 折叠 / 展开小地图
        e.preventDefault();
        setMiniMapCollapsed(prev => !prev);
      } else if (e.key === 'o' || e.key === 'O') {
        // 打开 / 关闭数据视图面板
        e.preventDefault();
        setOverlayMenuOpen(prev => !prev);
      } else if (e.key === '/') {
        // 全局搜索
        e.preventDefault();
        openCommandMenu();
      } else if (e.key === 'Home') {
        // 复位视角：旋转归零、缩放 1x、地图居中
        e.preventDefault();
        setViewRotation(0);
        window.setTimeout(() => window.dispatchEvent(new Event(RESET_VIEW_EVENT)), 0);
      } else if (e.key === '`') {
        // 轮换最近使用的工具
        e.preventDefault();
        const recents = getRecentTools();
        if (recents.length > 0) {
          const currentIndex = recents.indexOf(state.selectedTool);
          const next = recents[(currentIndex + 1) % recents.length];
          if (next) setTool(next);
        }
      } else {
        // 工具快捷键：1/2/3 道路类，R/C/I 分区，B 推土机
        const hotkeyTool = KEY_TO_TOOL[e.key.toLowerCase()];
        if (hotkeyTool) {
          e.preventDefault();
          setTool(hotkeyTool);
        }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.selectedTool, state.speed, selectedTile, setTool, setSpeed, overlayMode, overlayMenuOpen, rotateView, undo, redo, blueprintStamp, setBlueprintStamp]);

  // 画布右键取消：优先退出当前工具，其次关闭覆盖层 / 取消选中地块
  const handleCanvasCancel = useCallback(() => {
    if (blueprintStamp) {
      setBlueprintStamp(null);
    } else if (state.selectedTool !== 'select') {
      setTool('select');
    } else if (overlayMode !== 'none') {
      setOverlayMode('none');
    } else if (selectedTile) {
      setSelectedTile(null);
    }
  }, [state.selectedTool, overlayMode, selectedTile, setTool, blueprintStamp, setBlueprintStamp]);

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

  // Mobile layout
  if (isMobile) {
    return (
      <TooltipProvider>
        <div className="w-full h-full overflow-hidden bg-background flex flex-col">
          {/* Mobile Top Bar */}
          <MobileTopBar 
            selectedTile={selectedTile && state.selectedTool === 'select' ? state.grid[selectedTile.y]?.[selectedTile.x] ?? null : null}
            onCloseTile={() => setSelectedTile(null)}
            onShare={() => setShowShareModal(true)}
            onExit={onExit}
          />
          
          {/* Share Modal for mobile co-op */}
          {multiplayer && (
            <ShareModal
              open={showShareModal}
              onOpenChange={setShowShareModal}
            />
          )}
          
          {/* Main canvas area - fills remaining space, with padding for top/bottom bars */}
          <div className="flex-1 relative overflow-hidden" style={{ paddingTop: '72px', paddingBottom: '76px' }}>
            <CanvasIsometricGrid 
              overlayMode={overlayMode} 
              selectedTile={selectedTile} 
              setSelectedTile={setSelectedTile}
              isMobile={true}
              onBargeDelivery={handleBargeDelivery}
              viewRotation={viewRotation}
              onRotateView={rotateView}
            />
            <WeatherOverlay />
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

            {/* Mobile view rotation buttons */}
            <div className="absolute right-[calc(0.75rem+env(safe-area-inset-right))] bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-20 flex gap-2">
              <button
                type="button"
                onClick={() => rotateView(-1)}
                className="flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-white/15 bg-slate-950/80 text-[11px] text-white shadow-lg active:scale-95"
                aria-label="向左旋转视角"
              >
                <RotateCcw size={17} />
                左转
              </button>
              <button
                type="button"
                onClick={() => rotateView(1)}
                className="flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-white/15 bg-slate-950/80 text-[11px] text-white shadow-lg active:scale-95"
                aria-label="向右旋转视角"
              >
                <RotateCw size={17} />
                右转
              </button>
            </div>
            
            {/* Multiplayer Players Indicator - Mobile */}
            {isMultiplayer && (
              <div className="absolute top-2 right-2 z-20">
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
            onOpenPanel={(panel) => setActivePanel(panel)}
            overlayMode={overlayMode}
            setOverlayMode={setOverlayMode}
          />
          
          {/* Panels - render as fullscreen modals on mobile */}
          {state.activePanel === 'budget' && <BudgetPanel />}
          {state.activePanel === 'statistics' && <StatisticsPanel />}
          {state.activePanel === 'advisors' && <AdvisorsPanel />}
          {state.activePanel === 'yearbook' && <YearbookPanel />}
          {state.activePanel === 'blueprint' && <BlueprintPanel selectedTile={selectedTile} />}
          {state.activePanel === 'settings' && <SettingsPanel />}
          
          <VinnieDialog open={showVinnieDialog} onOpenChange={setShowVinnieDialog} />
          
          {/* Tip Toast for helping new players */}
          <TipToast
            message={currentTip || ''}
            isVisible={isTipVisible}
            onContinue={onTipContinue}
            onSkipAll={onTipSkipAll}
          />
        </div>
      </TooltipProvider>
    );
  }

  // Desktop layout
  return (
    <TooltipProvider>
      <div className="w-full h-full overflow-hidden bg-background flex">
        <Sidebar onExit={onExit} collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebar} />
        
        <div className={`flex-1 min-w-0 min-h-0 flex flex-col ${sidebarCollapsed ? 'ml-12' : 'ml-56'}`}>
          <TopBar />
          <div className="flex-1 min-h-0 relative overflow-visible">
            <CanvasIsometricGrid 
              overlayMode={overlayMode} 
              selectedTile={selectedTile} 
              setSelectedTile={setSelectedTile}
              navigationTarget={navigationTarget}
              onNavigationComplete={() => setNavigationTarget(null)}
              onViewportChange={setViewport}
              onBargeDelivery={handleBargeDelivery}
              viewRotation={viewRotation}
              onRotateView={rotateView}
              onCancel={handleCanvasCancel}
            />
            <WeatherOverlay />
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

            {/* 底部 Dock：数据视图（左） / 最近使用（中） / 视角 + 小地图（右） */}
            <div className="absolute bottom-4 left-0 right-0 z-50 flex items-end justify-between gap-4 px-4 pointer-events-none">
              <div className="pointer-events-auto">
                <OverlayModeToggle
                  overlayMode={overlayMode}
                  setOverlayMode={setOverlayMode}
                  open={overlayMenuOpen}
                  onOpenChange={setOverlayMenuOpen}
                />
              </div>

              {recentTools.length > 0 && (
                <div className="pointer-events-auto hidden xl:flex items-center gap-1 rounded-xl border border-border/70 bg-card/90 backdrop-blur-md px-2 py-1.5 shadow-lg">
                  <span className="px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">最近</span>
                  {recentTools.slice(0, 8).map((tool) => {
                    const info = TOOL_INFO[tool];
                    if (!info) return null;
                    const isSelected = state.selectedTool === tool;
                    const disabled = info.cost > 0 && state.stats.money < info.cost;
                    return (
                      <button
                        key={tool}
                        type="button"
                        disabled={disabled}
                        onClick={() => setTool(tool)}
                        title={`${m(info.name)} · $${info.cost}`}
                        className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                          isSelected ? 'border-primary bg-primary/15' : 'border-transparent hover:bg-muted/70'
                        } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                      >
                        <ToolThumb tool={tool} pack={currentStyle} size={26} />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-end gap-3 [&>*]:pointer-events-auto">
                <ViewRotateControl viewRotation={viewRotation} onRotate={rotateView} />
                {!miniMapCollapsed && (
                  <MiniMap onNavigate={(x, y) => setNavigationTarget({ x, y })} viewport={viewport} viewRotation={viewRotation} />
                )}
                <button
                  type="button"
                  onClick={() => setMiniMapCollapsed(prev => !prev)}
                  title={miniMapCollapsed ? '展开小地图 (M)' : '折叠小地图 (M)'}
                  className="flex h-10 items-center gap-1.5 rounded-lg border border-border/70 bg-card/90 px-3 text-xs font-medium shadow-lg backdrop-blur-md hover:bg-card transition-colors"
                >
                  <MapIcon className="w-4 h-4 text-primary" />
                  <span className="hidden lg:inline">{miniMapCollapsed ? '地图' : '收起'}</span>
                </button>
              </div>
            </div>
            
            {/* Multiplayer Players Indicator（左上，避开右上角地块信息面板） */}
            {isMultiplayer && (
              <div className="absolute top-4 left-4 z-20">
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
        {state.activePanel === 'yearbook' && <YearbookPanel />}
        {state.activePanel === 'blueprint' && <BlueprintPanel selectedTile={selectedTile} />}
        {state.activePanel === 'settings' && <SettingsPanel />}
        
        <VinnieDialog open={showVinnieDialog} onOpenChange={setShowVinnieDialog} />
        <CommandMenu />
        <ShortcutsHelp />
        
        {/* Tip Toast for helping new players */}
        <TipToast
          message={currentTip || ''}
          isVisible={isTipVisible}
          onContinue={onTipContinue}
          onSkipAll={onTipSkipAll}
        />
      </div>
    </TooltipProvider>
  );
}
