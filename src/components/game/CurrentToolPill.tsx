'use client';

import { depthOf } from '@/games/isocity/types/sports';
import { useBuildMessages } from '@/components/game/useBuildMessages';
import React from 'react';
import { useGame } from '@/context/GameContext';
import { getBuildingStylePack } from '@/lib/renderConfig';
import { TOOL_INFO, type Tool } from '@/types/game';
import { ToolThumb } from './ToolThumb';
import { isTerrainTool } from '@/games/isocity/terrain';
import { isBrushBuilding } from './roam/buildingBrush';
import { TerrainBrushPicker } from './TerrainControls';
import { LotControls, type LotControlsProps } from './LotControls';
import { MousePointer2 } from 'lucide-react';

/** 当前工具的操作提示（只描述主操作，取消方式统一在末尾） */
function getPlacementHint(tool: Tool): string {
  if (tool === 'terrain_level') return '从目标高度起笔拖动';
  if (tool === 'terrain_bridge' || tool === 'terrain_tunnel') return '直线拖动，两端高差不超过一层';
  if (isTerrainTool(tool)) return '沿地表拖动';
  if (tool === 'bulldoze') return '左键拆除';
  if (tool.startsWith('zone_')) return '拖拽划定';
  if (tool === 'rail' || tool === 'hsr' || tool === 'subway' ||
      tool === 'rail_elevated' || tool === 'hsr_elevated') {
    return '拖拽铺设';
  }
  return isBrushBuilding(tool) ? '单击放置或拖动连续建造' : '左键放置';
}

export interface CurrentToolPillProps {
  /** 取同款时本次画笔使用的风格。 */
  styleId?: string;
  lotControls?: LotControlsProps;
  /** 悬停 / 拖拽时的动态信息，如「位于 (12, 34)」「框选 3×4 · $120」 */
  detail?: string | null;
  /** 当前悬停位置不可放置（如亲水建筑没挨着水）时整条高亮提示 */
  invalid?: boolean;
  /** 可换向装饰物的朝向切换按钮 */
  orientation?: { label: string; onToggle: () => void } | null;
}

/**
 * 画布顶部居中的「当前工具」提示条（画布顶部只保留这一条：位置信息 / 拖拽面积 / 朝向切换都并在里面）。
 * 显示工具、占地与单价，并提供一键「返回选择」。
 */
export const CurrentToolPill = React.memo(function CurrentToolPill({ detail, invalid = false, orientation, styleId, lotControls }: CurrentToolPillProps) {
  const { state, setTool, currentStyle } = useGame();
  const m = useBuildMessages();
  const tool = state.selectedTool;
  const info = TOOL_INFO[tool];

  if (tool === 'select' || !info) return null;

  const canAfford = info.cost <= 0 || state.stats.money >= info.cost;

  return (
    <div
      role="status"
      data-city-ui="tool-hint"
      className={`pointer-events-auto flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border py-1 pl-2 pr-1.5 text-xs shadow-lg backdrop-blur-md ${
        invalid
          ? 'border-destructive-foreground/30 bg-destructive/90 text-destructive-foreground'
          : 'border-border/70 bg-card/95 text-foreground'
      }`}
    >
      <ToolThumb tool={tool} pack={styleId ? getBuildingStylePack(styleId) : currentStyle} size={22} />
      <span className="shrink-0 whitespace-nowrap font-medium">{m(info.name)}</span>
      {info.size && info.size > 1 && <span className="shrink-0 text-[11px] tabular-nums text-foreground/75">{info.size}×{depthOf(tool,info.size)}</span>}
      {isTerrainTool(tool) && <TerrainBrushPicker />}
      {info.cost > 0 && !tool.startsWith('terrain_') && (
        <span className={`font-mono text-[11px] ${canAfford ? (invalid ? 'opacity-80' : 'text-muted-foreground') : 'text-red-400'}`}>
          ${info.cost.toLocaleString()}
        </span>
      )}
      {detail && (
        <span
          className={`min-w-0 rounded-xl px-1.5 py-0.5 text-center text-[11px] tabular-nums ${
            invalid
              ? 'bg-destructive-foreground/15 font-medium'
              : 'bg-muted/60 text-muted-foreground'
          }`}
        >
          {detail}
        </span>
      )}
      {lotControls && <LotControls {...lotControls} />}
      {!lotControls && !invalid && !(detail && tool.startsWith('terrain_')) && (
        <span className="hidden whitespace-nowrap text-[10px] text-muted-foreground lg:inline">
          {getPlacementHint(tool)}{!tool.startsWith('terrain_') && ' · Shift 单击只放一次'} · 右键 / Esc 取消
        </span>
      )}
      {orientation && (
        <button
          type="button"
          onClick={orientation.onToggle}
          title="切换放置朝向（快捷键 F）"
          className="shrink-0 rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary/25"
        >
          朝向：{orientation.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => setTool('select')}
        title="返回选择工具 (Esc / 右键)"
        className={`ml-0.5 flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
          invalid
            ? 'border-destructive-foreground/30 bg-destructive-foreground/10 hover:bg-destructive-foreground/20'
            : 'border-border bg-muted/50 text-foreground hover:bg-muted'
        }`}
      >
        <MousePointer2 className="h-3 w-3" />
        返回选择
      </button>
    </div>
  );
});

export default CurrentToolPill;
