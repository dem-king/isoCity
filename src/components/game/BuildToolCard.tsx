'use client';

import { depthOf } from '@/games/isocity/types/sports';
import { useBuildMessages } from '@/components/game/useBuildMessages';
import React from 'react';
import { Check, Star } from 'lucide-react';
import { ToolThumb } from '@/components/game/ToolThumb';
import { MAX_FAVORITES, toggleFavoriteTool } from '@/lib/favoriteTools';
import type { SpritePack } from '@/lib/renderConfig';
import { cn } from '@/lib/utils';
import { TOOL_INFO, type Tool } from '@/types/game';

export const CATALOG_CARD_HEIGHT = 118;

interface BuildToolCardProps {
  tool: Tool;
  pack: SpritePack;
  selected: boolean;
  focused?: boolean;
  canAfford: boolean;
  favorite: boolean;
  favoritesFull: boolean;
  onSelect: (tool: Tool) => void;
  compact?: boolean;
  size?: number;
  touch?: boolean;
  badge?: string;
}

/** 图鉴和建造栏共用同一张素材卡。收藏独立于建造，即使暂时买不起也可收藏。 */
export const BuildToolCard = React.memo(function BuildToolCard({
  tool, pack, selected, focused, canAfford, favorite, favoritesFull, onSelect,
  compact = false, size = compact ? 54 : 68, touch = false, badge,
}: BuildToolCardProps) {
  const m = useBuildMessages();
  const info = TOOL_INFO[tool];
  const name = m(info.name);
  const price = info.cost > 0 ? `$${info.cost.toLocaleString()}` : '免费';
  const span = info.size ?? 1;
  const footprint = tool.startsWith('terrain_') || tool.startsWith('zone_') ? '每格' : `${span}×${depthOf(tool,span)}`;
  const title = [name, price, footprint, m(info.description), !canAfford && '资金不足'].filter(Boolean).join(' · ');
  const full = !favorite && favoritesFull;
  const action = full ? `已收藏 ${MAX_FAVORITES} 项，请先取消一项收藏` : favorite ? '取消收藏' : '收藏';

  return (
    <div className="group relative min-w-0" data-tool={tool}>
      <button
        type="button"
        title={title}
        aria-pressed={selected}
        disabled={!canAfford}
        onClick={() => onSelect(tool)}
        style={{ height: touch ? 126 : compact ? size + 46 : CATALOG_CARD_HEIGHT }}
        className={cn(
          'flex w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border border-transparent bg-muted/75 px-1 text-foreground',
          'enabled:hover:border-primary/60 enabled:hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          'disabled:cursor-not-allowed disabled:opacity-65',
          selected && 'border-primary bg-primary/15',
          touch && 'gap-0 rounded-xl border-foreground/10 bg-secondary/85 pt-1 active:bg-primary/15',
          touch && selected && 'border-primary bg-primary/15',
          focused && 'ring-2 ring-primary ring-offset-1 ring-offset-card',
        )}
      >
        {selected && <Check size={14} className="absolute left-1 top-1 rounded bg-primary text-primary-foreground" aria-hidden />}
        {touch && badge && !selected && (
          <span className="absolute left-1 top-1 rounded bg-card/90 px-1 text-[10px] leading-4 text-sky-200">{badge}</span>
        )}
        <ToolThumb tool={tool} pack={pack} size={size} />
        <span className={touch ? 'flex h-8 w-full items-center justify-center px-0.5 text-[13px] font-medium leading-4' : 'w-full truncate text-xs font-medium leading-4'}>
          <span className={touch ? 'line-clamp-2' : 'block truncate'}>{name}</span>
        </span>
        <span className={cn('flex items-center gap-2 text-[11px] leading-[14px] tabular-nums text-foreground/70', !canAfford && 'text-red-400')}>
          <span>{price}</span>
          {!compact && <span>{footprint}</span>}
          {!canAfford && <span className={touch ? 'absolute top-2 rounded bg-card p-1' : 'sr-only'}>资金不足</span>}
        </span>
      </button>
      <button
        type="button"
        title={action}
        aria-label={`${action} · ${name}`}
        aria-pressed={favorite}
        disabled={full}
        onClick={event => {
          event.stopPropagation();
          toggleFavoriteTool(tool);
        }}
        className={cn(
          'absolute right-0.5 top-0.5 flex size-6 items-center justify-center rounded-md text-foreground/50',
          'group-hover:bg-card/90 group-hover:text-foreground enabled:hover:text-amber-400 disabled:cursor-not-allowed disabled:opacity-50',
          'focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          favorite && 'text-amber-400 group-hover:text-amber-400',
          touch && 'right-0 top-0 size-11 items-start justify-end rounded-xl pr-2 pt-2 text-foreground/65 group-hover:bg-transparent',
          touch && favorite && 'text-amber-400',
        )}
      >
        <Star size={touch ? 17 : compact ? 13 : 15} className={favorite ? 'fill-current' : undefined} aria-hidden />
      </button>
    </div>
  );
});
