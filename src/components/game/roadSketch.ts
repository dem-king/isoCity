import { ELEVATED_ROAD_TOOLS, isElevatedRoadTool, type DeckLevel, type ElevatedRoadTool } from '@/games/isocity/elevated';
import { isWall } from '@/games/isocity/districts';
import type { WallTool } from '@/games/isocity/types/decorations';
import type { FreeRoadDraft, Pt } from '@/games/isocity/roadNet';
import { isRoadType, type RoadBuildingType } from '@/lib/roadTypes';
import type { Tool } from '@/types/game';

export type RoadTool = RoadBuildingType | ElevatedRoadTool;
export type SketchTool = RoadTool | WallTool;
export const ROAD_MODE_KEYS = { free: '4', curve: '5', grid: '6' } as const;
export type RoadMode = keyof typeof ROAD_MODE_KEYS;
export type RoadProfile = 'auto' | 'up' | 'down' | 'deck';

export function isDrawingRoad(tool: Tool): tool is RoadTool {
  return isRoadType(tool) || isElevatedRoadTool(tool);
}

export function roadKind(tool: RoadTool): RoadBuildingType {
  return isElevatedRoadTool(tool) ? ELEVATED_ROAD_TOOLS[tool] : tool;
}

// 工具和手势分别记录，换路种时绝不沿用旧起点。控制点不吸附到附近路口。
export type SketchPoint = Pt & { tapTile?: Pt; deckHeight?: DeckLevel };
export type RoadSketch = { tool: SketchTool; a: SketchPoint; b: SketchPoint } & (
  | { phase: 'drag' | 'bend' }
  | { phase: 'end'; c: Pt }
);

export function roadDraft(sketch: RoadSketch, end = sketch.b): FreeRoadDraft {
  return {
    ...(!isWall(sketch.tool) && { kind: roadKind(sketch.tool) }),
    ax: sketch.a.x, ay: sketch.a.y, bx: end.x, by: end.y,
    ...(sketch.phase === 'end' ? { cx: sketch.c.x, cy: sketch.c.y } : {}),
  };
}

export function isRoadModeKey(key: string) {
  return Object.values(ROAD_MODE_KEYS).some(value => value === key);
}
