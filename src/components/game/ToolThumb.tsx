'use client';

import React from 'react';
import { useMessages } from 'gt-next';
import { BuildingType, Tool, TOOL_INFO } from '@/types/game';
import { SpritePack } from '@/lib/renderConfig';
import { BuildingThumb } from './BuildingThumb';
import { isRoadTool } from '@/lib/roadTypes';
import { hasBuildingSprite } from './buildingSprite';
import { isFenceType } from '@/games/isocity/types/decorations';

/**
 * 工具缩略图：有精灵图的建筑 / 道路走 BuildingThumb；
 * 分区、地形等没有精灵图的工具用一个文字徽标兜底，避免出现空白方块。
 */
export const ToolThumb = React.memo(function ToolThumb({
  tool,
  pack,
  size = 28,
}: {
  tool: Tool;
  pack: SpritePack;
  size?: number;
}) {
  const m = useMessages();
  const info = TOOL_INFO[tool];

  if (isFenceType(tool) || isRoadTool(tool) || hasBuildingSprite(tool as BuildingType, pack)) {
    return <BuildingThumb tool={tool} pack={pack} size={size} />;
  }

  const label = info ? String(m(info.name)) : tool;
  const initial = Array.from(label).slice(0, 1).join('') || '?';

  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-md bg-muted/60 text-[11px] font-semibold text-muted-foreground"
      style={{ width: size, height: size }}
    >
      {initial}
    </span>
  );
});

export default ToolThumb;
