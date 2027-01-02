'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { isWall } from '@/games/isocity/districts';
import { planFreeFence, snapFencePoint } from '@/games/isocity/freeFence';
import { isElevatedRoadTool, type DeckLevel, type RoadAccess } from '@/games/isocity/elevated';
import { levelFromMeters, levelMeters } from '@/games/isocity/roadHeight';
import { planElevatedRoad } from '@/games/isocity/elevatedRoadPlan';
import { snapFreeRoadPoint, tileOfCoord, validateFreeRoadDraft, type Pt } from '@/games/isocity/roadNet';
import { canAffordMoney } from '@/lib/money';
import { isDrawingRoad, roadDraft, ROAD_MODE_KEYS, type RoadMode, type RoadProfile, type RoadSketch, type SketchPoint } from './roadSketch';
import { sketchAnchor, sketchElevatedPath, snapElevatedPoint } from './elevatedSketch';
import { planRoadBridge } from './trackDrag';

export function useRoadSketch(disabled: boolean, onBuilt: () => void) {
  const { state, placeAtTile, placeFreeRoad, placeFreeFence, finishTrackDrag, addNotification } = useGame();
  const { selectedTool, grid, gridSize, roadNet, stats } = state;
  const tool = !disabled && (isDrawingRoad(selectedTool) || isWall(selectedTool)) ? selectedTool : null;
  const [roadMode, setRoadMode] = useState<RoadMode>('free');
  const [height, setHeight] = useState<DeckLevel>(1);
  const [heightStep, setHeightStep] = useState(1);
  const [customStart, setStartHeight] = useState<DeckLevel>(1);
  const [profile, setProfile] = useState<RoadProfile>('auto');
  const [access, setAccess] = useState<RoadAccess>('both');
  const [fenceMode, setFenceMode] = useState<RoadMode>('free');
  const fence = isWall(selectedTool);
  const mode = fence ? fenceMode : roadMode;
  const setMode = fence ? setFenceMode : setRoadMode;
  const [sketch, setSketch] = useState<RoadSketch | null>(null);
  const current = useRef<RoadSketch | null>(null);
  // One finger can move and lift before the next React render.
  const update = useCallback((next: RoadSketch | null) => {
    current.current = next;
    setSketch(next);
  }, []);
  // 先点起点再用快捷键调高时，保持已选起点。也可在触屏上预先填好两端。
  const keepDeck = access === 'both' && profile !== 'auto';
  const variable = keepDeck && profile === 'deck';
  const selectedStart = variable ? customStart : keepDeck && profile === 'up' ? 0 : height;
  const selectedEnd = keepDeck && profile === 'down' ? 0 : height;
  const startHeight = sketch?.a.deckHeight ?? selectedStart;
  const changeProfile = (next: RoadProfile) => {
    if (profile === next) return;
    if (next === 'deck') setStartHeight(height);
    setProfile(next);
  };
  // 网格模式走原来的逐格放置、轴向拖动和自动拼接。
  const active = tool !== null && mode !== 'grid';
  if (sketch && (!active || sketch.tool !== tool || (sketch.phase === 'drag') !== (mode === 'free'))) {
    setSketch(null);
  }
  useLayoutEffect(() => { current.current = sketch; }, [sketch]);

  useEffect(() => {
    if (!tool) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey ||
          (event.target as HTMLElement)?.closest?.('input:not([type="range"]):not([type="checkbox"]), select, textarea, [contenteditable="true"]') ||
          document.querySelector('[role="dialog"][data-state="open"]')) return;
      if (isElevatedRoadTool(tool) && access === 'both' && (event.key === 'PageUp' || event.key === 'PageDown')) {
        event.preventDefault();
        const delta = (event.key === 'PageUp' ? 1 : -1) * (event.shiftKey ? .1 : heightStep);
        setHeight(h => levelFromMeters(levelMeters(h) + delta));
        return;
      }
      if (event.repeat) return;
      const next = (Object.keys(ROAD_MODE_KEYS) as RoadMode[]).find(id => ROAD_MODE_KEYS[id] === event.key);
      if (next && (next !== 'grid' || fence)) {
        event.preventDefault();
        setMode(next);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tool, fence, access, setMode, heightStep]);

  const back = useCallback(() => {
    const s = current.current;
    update(s?.phase === 'end' ? { tool: s.tool, a: s.a, b: s.c, phase: 'bend' } : null);
  }, [update]);

  const snap = useCallback((point: Pt, tile: Pt, hitLevel?: DeckLevel): SketchPoint => {
    if (current.current?.phase === 'bend') return point;
    if (isWall(selectedTool)) return { ...snapFencePoint(grid, point), tapTile: tile };
    if (isElevatedRoadTool(selectedTool)) {
      const target = hitLevel || (current.current ? selectedEnd : startHeight);
      const p = snapElevatedPoint(grid, roadNet, point, tile, target, access, keepDeck);
      const anchor = sketchAnchor(grid[p.y]?.[p.x], target, access, keepDeck);
      return { ...p, tapTile: tile, deckHeight: anchor.attached && anchor.level ? anchor.level : undefined };
    }
    const { x, y } = snapFreeRoadPoint(grid, gridSize, roadNet, point.x, point.y);
    return { x, y };
  }, [grid, gridSize, roadNet, selectedTool, selectedEnd, startHeight, access, keepDeck]);

  const elevatedPath = useCallback((s: RoadSketch, end: SketchPoint) =>
    sketchElevatedPath(grid, roadDraft(s, end), selectedEnd, access, keepDeck,
      selectedStart, s.a.deckHeight, end.deckHeight),
  [grid, selectedEnd, selectedStart, access, keepDeck]);

  const commit = useCallback((s: RoadSketch, end: SketchPoint) => {
    if (s.tool !== tool) return;
    const draft = roadDraft(s, end);
    if (isWall(tool)) {
      const result = placeFreeFence({ ...draft, kind: tool });
      if (!result.ok) {
        addNotification('无法修筑围栏', result.reason ?? '位置无效', 'building');
        return;
      }
    } else if (isElevatedRoadTool(tool)) {
      const path = elevatedPath(s, end);
      const plan = planElevatedRoad(grid, path, tool, stats.money);
      if (!plan.ok) {
        // 曲线保留前两点并直接在工具栏解释原因，移动终点即可重试。
        if (s.phase === 'end') update({ ...s, b: end });
        else addNotification('无法架设高架', plan.reason, 'road');
        return;
      }
      finishTrackDrag(path, tool);
      if (access === 'both') {
        // 下一段默认从刚建好的桥头接着画。
        const nextHeight = end.deckHeight ?? height;
        setStartHeight(nextHeight);
        setHeight(nextHeight);
      }
      onBuilt();
    } else {
      const result = placeFreeRoad(draft);
      if (!result.ok) {
        addNotification('无法铺设道路', result.reason ?? '位置无效', 'road');
        return;
      }
      onBuilt();
    }
    update(null);
  }, [tool, access, height, elevatedPath, grid, stats.money, finishTrackDrag, placeFreeRoad, placeFreeFence, addNotification, onBuilt, update]);

  const click = useCallback((point: SketchPoint) => {
    if (!tool || mode === 'grid') return;
    const s = current.current;
    if (mode === 'free' || !s || s.tool !== tool) {
      update({ tool, phase: mode === 'free' ? 'drag' : 'bend', a: point, b: point });
    } else if (s.phase === 'bend') {
      update({ ...s, phase: 'end', c: point, b: point });
    } else if (s.phase === 'end') {
      commit(s, point);
    }
  }, [tool, mode, commit, update]);

  const move = useCallback((point: SketchPoint) => {
    const s = current.current;
    if (s && (s.b.x !== point.x || s.b.y !== point.y || s.b.deckHeight !== point.deckHeight)) update({ ...s, b: point });
  }, [update]);

  const release = useCallback((end: SketchPoint | null) => {
    const s = current.current;
    if (s?.phase !== 'drag') return;
    update(null);
    if (!end || s.tool !== tool) return;
    if (Math.hypot(end.x - s.a.x, end.y - s.a.y) >= 0.3) {
      commit(s, end);
    } else if (isElevatedRoadTool(tool) && s.a === s.b && access === 'both') {
      const path = [{ ...(end.tapTile ?? end), height }];
      if (planElevatedRoad(grid, path, tool, stats.money).ok) finishTrackDrag(path, tool);
    } else if (isWall(tool) && s.a === s.b && end.tapTile) {
      placeAtTile(end.tapTile.x, end.tapTile.y);
    } else if (tool === 'road_oneway' && s.a === s.b) {
      // 只允许点按已有单行道换向，空地上的点按不铺路。
      const x = tileOfCoord(end.x), y = tileOfCoord(end.y);
      if (grid[y]?.[x]?.building.type === 'road_oneway') placeAtTile(x, y);
    }
  }, [tool, height, access, grid, stats.money, finishTrackDrag, commit, placeAtTile, update]);

  // A control point only sets the tangent. It can sit on water or an occupied lot.
  const draft = useMemo(() => {
    if (!sketch || sketch.phase === 'bend' || sketch.tool !== tool ||
        (sketch.phase === 'end' && sketch.b === sketch.c) ||
        (sketch.phase === 'drag' && sketch.b === sketch.a)) return null;
    return roadDraft(sketch);
  }, [sketch, tool]);
  const check = useMemo(() => {
    if (!draft || isElevatedRoadTool(selectedTool)) return null;
    if (isWall(selectedTool)) return planFreeFence(state, { ...draft, kind: selectedTool });
    return planRoadBridge(state, draft) ?? validateFreeRoadDraft(state, draft);
  }, [state, draft, selectedTool]);
  const elevated = useMemo(() => {
    if (!draft || !sketch || !isElevatedRoadTool(selectedTool)) return null;
    const path = elevatedPath(sketch, sketch.b);
    return { path, plan: planElevatedRoad(grid, path, selectedTool, stats.money) };
  }, [draft, sketch, selectedTool, grid, stats.money, elevatedPath]);
  const insufficient = check?.ok && !canAffordMoney(stats.money, check.cost);
  const invalid = check?.ok === false || !!insufficient || elevated?.plan.ok === false;
  const detail = !check ? undefined : !check.ok ? check.reason : insufficient ? '资金不足'
    : `长度 ${check.len.toFixed(1)} 格${'added' in check ? ` · 新建 ${check.added} 格` : ''} · 合计 $${check.cost.toLocaleString()}`;

  return { active, tool, mode, setMode, height, setHeight, heightStep, setHeightStep, startHeight, setStartHeight, access, setAccess, keepDeck, profile, setProfile: changeProfile,
    sketch, snap, click, move, back, release, elevated, invalid, detail,
    fenceCells: check?.ok && 'cells' in check ? check.cells : null,
    preview: check?.ok && 'norm' in check ? check.norm : draft };
}
