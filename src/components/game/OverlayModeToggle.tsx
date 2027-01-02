'use client';

import React from 'react';
import { msg } from 'gt-next';
import { useMessages } from 'gt-next';
import { Layers, X } from 'lucide-react';
import {
  CloseIcon,
  PowerIcon,
  WaterIcon,
  FireIcon,
  SafetyIcon,
  HealthIcon,
  EducationIcon,
  SubwayIcon,
  RoadIcon,
  BudgetIcon,
  EnvironmentIcon,
  JobsIcon,
} from '@/components/ui/Icons';
import { OverlayMode } from './types';
import { OVERLAY_CONFIG } from './overlays';

// ============================================================================
// Types
// ============================================================================

export interface OverlayModeToggleProps {
  overlayMode: OverlayMode;
  setOverlayMode: (mode: OverlayMode) => void;
  /** 弹出面板是否展开（由 Game 层控制，便于支持 O 快捷键） */
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// ============================================================================
// Icon Mapping
// ============================================================================

/** Map overlay modes to their icons */
const OVERLAY_ICONS: Record<OverlayMode, React.ReactNode> = {
  none: <CloseIcon size={14} />,
  power: <PowerIcon size={14} />,
  water: <WaterIcon size={14} />,
  fire: <FireIcon size={14} />,
  police: <SafetyIcon size={14} />,
  health: <HealthIcon size={14} />,
  education: <EducationIcon size={14} />,
  subway: <SubwayIcon size={14} />,
  traffic: <RoadIcon size={14} />,
  landValue: <BudgetIcon size={14} />,
  noise: <EnvironmentIcon size={14} />,
  accessibility: <JobsIcon size={14} />,
  parking: <span className="text-[11px] font-black leading-none">P</span>,
  transit: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5.5" cy="18.5" r="2.2" />
      <circle cx="18.5" cy="5.5" r="2.2" />
      <path d="M7.5 17.2c4.6-.8 7.6-3.6 9.2-9.2" />
      <path d="M3 7h4.5M16.5 17H21" />
    </svg>
  ),
};

// ============================================================================
// Translatable Labels
// ============================================================================

const VIEW_OVERLAY_LABEL = msg('View Overlay');

// ============================================================================
// Component
// ============================================================================

/**
 * 数据视图（覆盖层）选择器。
 * 原来是一整条 12 个图标的常驻卡片，现在收成一个按钮 + 弹出网格，
 * 不再常驻遮挡画布；按钮上直接显示当前激活的视图。
 */
export const OverlayModeToggle = React.memo(function OverlayModeToggle({
  overlayMode,
  setOverlayMode,
  open,
  onOpenChange,
}: OverlayModeToggleProps) {
  const m = useMessages();
  const activeConfig = overlayMode !== 'none' ? OVERLAY_CONFIG[overlayMode] : null;
  const modes = Object.keys(OVERLAY_CONFIG) as OverlayMode[];

  return (
    <div className="relative">
      {open && (
        <>
          {/* 点击外部关闭 */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => onOpenChange(false)}
            aria-hidden="true"
          />
          <div className="absolute bottom-full left-0 mb-2 z-50 w-[320px] rounded-xl border border-border/70 bg-card/95 backdrop-blur-md shadow-2xl p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground font-semibold">
                {m(VIEW_OVERLAY_LABEL)} · 数据视图
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="关闭 (Esc)"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1">
              {modes.map((mode) => {
                const config = OVERLAY_CONFIG[mode];
                const isActive = overlayMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setOverlayMode(mode);
                      onOpenChange(false);
                    }}
                    title={config.title}
                    className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-foreground hover:bg-muted/70'
                    }`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-background/20">
                      {OVERLAY_ICONS[mode]}
                    </span>
                    <span className="flex-1 truncate">{config.label}</span>
                    {isActive && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
              按 <kbd className="rounded border border-border bg-muted px-1 font-mono">O</kbd> 开关此面板 ·{' '}
              <kbd className="rounded border border-border bg-muted px-1 font-mono">Esc</kbd> / 右键退出当前视图
            </div>
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label="数据视图"
        title={activeConfig ? `数据视图 · ${activeConfig.label} (O)` : '数据视图 (O)'}
        aria-expanded={open}
        className={`flex items-center gap-1.5 rounded-xl border px-2 h-10 max-lg:w-10 max-lg:justify-center text-xs font-medium shadow-lg backdrop-blur-md transition-colors ${
          activeConfig
            ? 'border-primary/60 bg-card/95 text-foreground'
            : 'border-border/70 bg-card/90 text-foreground hover:bg-card'
        }`}
      >
        <Layers className="w-4 h-4 text-primary" />
        <span className="hidden lg:inline">{activeConfig ? activeConfig.label : '数据视图'}</span>
        <svg
          className={`hidden lg:block w-3.5 h-3.5 opacity-60 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
    </div>
  );
});
