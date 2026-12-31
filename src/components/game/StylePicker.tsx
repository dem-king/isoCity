'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { BuildingType, Tool } from '@/types/game';
import { cn } from '@/lib/utils';
import {
  BUILDING_STYLES,
  DEFAULT_BUILDING_STYLE_ID,
  normalizeBuildingStyleId,
} from '@/lib/renderConfig';
import { BuildingThumb } from './BuildingThumb';

/**
 * 建筑风格选择器：按风格目录平铺同一建筑的不同外观。
 *
 * - 侧边栏：切换「新建筑」的画笔风格（buildingType 取代表建筑 house_medium）
 * - 地块信息面板：给选中的单栋建筑换风格（buildingType 取该建筑自身）
 */
export function StylePicker({
  buildingType = 'house_medium',
  selectedStyleId,
  onSelect,
  columns = 4,
  size = 30,
  variant = 'compact',
  className = '',
}: {
  buildingType?: Tool | BuildingType;
  selectedStyleId?: string | null;
  onSelect: (styleId: string) => void;
  columns?: number;
  size?: number;
  variant?: 'compact' | 'large';
  className?: string;
}) {
  const selected = normalizeBuildingStyleId(selectedStyleId) ?? DEFAULT_BUILDING_STYLE_ID;
  const large = variant === 'large';

  return (
    <div
      className={cn('grid', large ? 'gap-2' : 'gap-1', className)}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {BUILDING_STYLES.map((style) => {
        const active = style.id === selected;
        return (
          <button
            key={style.id}
            type="button"
            title={style.name}
            aria-pressed={active}
            onClick={() => onSelect(style.id)}
            className={cn(
              'relative flex flex-col items-center border px-0.5 transition-colors duration-100',
              large ? 'gap-1 rounded-xl py-3 [&_canvas]:bg-transparent' : 'gap-0.5 rounded-md py-1.5',
              active
                ? 'border-primary bg-primary/15 text-sidebar-foreground'
                : large
                  ? 'border-border bg-secondary/70 text-foreground hover:border-primary/60'
                  : 'border-transparent bg-muted/25 text-muted-foreground hover:bg-muted/60 hover:text-foreground'
            )}
          >
            {large && active && (
              <Check size={18} className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-primary-foreground" />
            )}
            <BuildingThumb tool={buildingType as Tool} pack={style} size={size} />
            <span className={cn('w-full truncate text-center', large ? 'text-sm' : 'text-[10px] leading-tight')}>{style.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export default StylePicker;
