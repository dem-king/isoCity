'use client';

import React from 'react';
import { BuildingType, Tool } from '@/types/game';
import {
  BUILDING_STYLES,
  DEFAULT_BUILDING_STYLE_ID,
  normalizeBuildingStyleId,
} from '@/lib/renderConfig';
import { BuildingThumb } from './BuildingThumb';

/**
 * 建筑风格选择器：把全部风格（原版 / 魔法学院 / 中国风 / 古典 / 启蒙 / 工业 / 中世纪）
 * 的同一建筑素材一次性平铺展示，点选即可。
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
  className = '',
}: {
  buildingType?: Tool | BuildingType;
  selectedStyleId?: string | null;
  onSelect: (styleId: string) => void;
  columns?: number;
  size?: number;
  className?: string;
}) {
  const selected = normalizeBuildingStyleId(selectedStyleId) ?? DEFAULT_BUILDING_STYLE_ID;

  return (
    <div
      className={`grid gap-1 ${className}`}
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
            className={`flex flex-col items-center gap-0.5 rounded-md border px-0.5 py-1.5 transition-colors duration-100 ${
              active
                ? 'border-primary bg-primary/15 text-sidebar-foreground'
                : 'border-transparent bg-muted/25 text-muted-foreground hover:bg-muted/60 hover:text-foreground'
            }`}
          >
            <BuildingThumb tool={buildingType as Tool} pack={style} size={size} />
            <span className="w-full truncate text-center text-[10px] leading-tight">{style.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export default StylePicker;
