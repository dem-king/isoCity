'use client';

import { useBuildMessages } from '@/components/game/useBuildMessages';
import React from 'react';
import { BuildingType, Tool, TOOL_INFO } from '@/types/game';
import { SpritePack } from '@/lib/renderConfig';
import { BuildingThumb } from './BuildingThumb';
import { TERRAIN_ICONS } from './TerrainControls';
import { isDrawingRoad } from './roadSketch';
import { hasBuildingSprite } from './buildingSprite';
import { isFenceType } from '@/games/isocity/types/decorations';
import { Building2, Eraser, Factory, House, LandPlot, TrainFront, TrainFrontTunnel, TramFront, Trees, Waves } from 'lucide-react';

const SYMBOLS = {
  zone_residential: [House, 'text-emerald-500'], zone_commercial: [Building2, 'text-blue-500'],
  zone_industrial: [Factory, 'text-amber-500'], zone_dezone: [Eraser, 'text-muted-foreground'],
  zone_water: [Waves, 'text-sky-500'], zone_land: [LandPlot, 'text-green-500'],
  subway: [TrainFrontTunnel, 'text-violet-400'], rail: [TrainFront, 'text-sky-500'],
  hsr: [TramFront, 'text-amber-500'], rail_elevated: [TrainFront, 'text-sky-500'],
  hsr_elevated: [TramFront, 'text-amber-500'], rail_station_elevated: [TrainFront, 'text-sky-500'],
  hsr_station_elevated: [TramFront, 'text-amber-500'], tree: [Trees, 'text-green-500'],
} as const;

export const ToolThumb = React.memo(function ToolThumb({
  tool,
  pack,
  size = 28,
}: {
  tool: Tool;
  pack: SpritePack;
  size?: number;
}) {
  const m = useBuildMessages();
  const info = TOOL_INFO[tool];
  if (tool in TERRAIN_ICONS) {
    const Icon = TERRAIN_ICONS[tool as keyof typeof TERRAIN_ICONS];
    return <Icon size={Math.min(42, size)} strokeWidth={1.6} aria-hidden="true"
      className={tool === 'terrain_river' ? 'text-sky-400' : 'text-emerald-400'} />;
  }

  if (isFenceType(tool) || isDrawingRoad(tool) || hasBuildingSprite(tool as BuildingType, pack)) {
    return <BuildingThumb tool={tool} pack={pack} size={size} />;
  }

  if (tool in SYMBOLS) {
    const [Icon, color] = SYMBOLS[tool as keyof typeof SYMBOLS];
    return (
      <span aria-hidden className={`relative flex shrink-0 items-center justify-center ${color}`} style={{ width: size, height: size }}>
        <Icon size={size * 0.66} strokeWidth={1.6} />
        {tool.endsWith('_elevated') && <span className="absolute inset-x-[15%] bottom-[8%] h-[8%] border-x-2 border-t-2 border-current" />}
      </span>
    );
  }

  const label = info ? m(info.name) : tool;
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
