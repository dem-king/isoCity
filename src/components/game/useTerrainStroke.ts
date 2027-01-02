'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { isTerrainTool, planTerrainEdit, terrainLevel } from '@/games/isocity/terrain';
import { isTerrainRouteTool, planTerrainRoute } from '@/games/isocity/terrainRoutes';
import { useGame } from '@/context/GameContext';
import type { GameState, Tool } from '@/types/game';
import { buildStraightPath, type RoadPathPoint as Point } from './trackDrag';

interface Stroke { tool: Tool; city: string; path: Point[] }

function planStroke(state: GameState, path: Point[]) {
  const tool = state.selectedTool;
  const start = path[0];
  const altitude = terrainLevel(state.grid[start.y][start.x]);
  if (isTerrainRouteTool(tool)) {
    const plan = planTerrainRoute(state, tool, path);
    const prompt = path.length === 1;
    return {
      valid: plan.ok, prompt, path, cost: plan.cost, reason: plan.reason,
      distance: path.length, altitude, end: plan.endHeight,
      description: prompt ? `从 ${altitude} 层起笔，沿网格直线拖动` : plan.reason,
      changes: null,
    };
  }
  const plan = planTerrainEdit(state, tool, path);
  const prompt = !plan.valid && path.length === 1 && tool === 'terrain_level' && plan.reason?.startsWith('从目标高度');
  return {
    ...plan, path, altitude, prompt, end: altitude, distance: plan.changes.length,
    description: prompt ? `以 ${altitude} 层为基准拖动` : plan.reason,
  };
}

/** No world mutations during a stroke. Mouse and touch share a single release
 * operation, including cancellation on pinch, UI capture, or tool changes. */
export function useTerrainStroke(hover: Point | null, disabled: boolean) {
  const { state, applyTerrainPath, addNotification } = useGame();
  const { selectedTool, id } = state;
  const active = !disabled && (isTerrainTool(selectedTool) || isTerrainRouteTool(selectedTool));
  const pending = useRef<Stroke | null>(null);
  const [stroke, setStroke] = useState<Stroke | null>(null);
  const begin = useCallback((start: Point) => {
    const next = { city: id, tool: selectedTool, path: [start] };
    pending.current = next;
    setStroke(next);
  }, [id, selectedTool]);

  const extend = useCallback((end: Point) => {
    const current = pending.current;
    if (!current || current.tool !== selectedTool || current.city !== id) return;
    const tail = current.path[current.path.length - 1];
    if (tail.x === end.x && tail.y === end.y) return current;
    const path = isTerrainRouteTool(selectedTool)
      ? buildStraightPath(current.path[0], end, null)
      : [...current.path, end];
    const next = { ...current, path };
    pending.current = next;
    setStroke(next);
    return next;
  }, [id, selectedTool]);

  const cancel = useCallback(() => {
    pending.current = null;
    setStroke(null);
  }, []);

  const release = useCallback((end: Point | null) => {
    if (!pending.current) return false;
    const final = active && end ? extend(end) : null;
    cancel();
    if (final) {
      const plan = planStroke(state, final.path);
      if (plan.valid) applyTerrainPath(final.path);
      else if (!plan.prompt && plan.reason) addNotification('无法施工', plan.reason, 'road');
    }
    return true;
  }, [active, applyTerrainPath, addNotification, state, cancel, extend]);

  const preview = useMemo(() => {
    if (!active) return null;
    const path = stroke?.tool === selectedTool && stroke.city === id ? stroke.path : hover ? [hover] : [];
    if (!path.length || !state.grid[path[0].y]?.[path[0].x]) return null;
    return planStroke(state, path);
  }, [active, hover, stroke, id, selectedTool, state]);
  const detail = preview ? preview.description ??
    `${preview.altitude} 层 · ${preview.distance} 格 · $${preview.cost.toLocaleString()}` : null;
  return { active, begin, extend, cancel, release, preview, detail, invalid: !!preview && !preview.valid && !preview.prompt };
}
