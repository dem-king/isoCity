'use client';

import { freeBuildingAt, siteTile } from '@/games/isocity/freeBuildings';
import { useCallback, useEffectEvent, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { useGame } from '@/context/GameContext';
import { isRoadType } from '@/lib/roadTypes';
import { isElevatedRoadTool } from '@/games/isocity/elevated';
import type { Pt } from '@/games/isocity/roadNet';
import type { FollowControls } from '../follow/useFollow';
import type { DistrictMap } from '../districtMap';
import type { SamplePoint } from '../toolSampling';
import { pickRoad } from '../roadSelection';
import type { useRoadSketch } from '../useRoadSketch';
import type { useTerrainStroke } from '../useTerrainStroke';
import { snapTrackEnd, type TrackAxis, type TrackDrag } from '../trackDrag';
import { buildPreview } from './buildPreview';
import { appendBrushSegment, extendLotBrush, isBrushBuilding, planBuildingBrush } from './buildingBrush';
import { planBuildingSite, type BuildingOrigin, type BuildingPoint } from './buildingSite';
import { supportsFreeLot } from '../roadsideLots';
import type { EditorHit } from './editorLayer';
import type { Scene } from './scene';

type Site = BuildingPoint & { key: string };
export type CityEditor = {
  road: ReturnType<typeof useRoadSketch>;
  terrain: ReturnType<typeof useTerrainStroke>;
  canFollow: boolean;
  zoning: boolean;
  linear: boolean;
  pickingTool: boolean;
  districtMap?: DistrictMap | null;
  previewKey?: string;
  placementYaw?: number;
  toggleSnap?: () => void;
  rotateLot?: (degrees: number) => void;
  setSiteHint: (text: string | null, valid: boolean, yaw?: number) => void;
  site: Site | null;
  setSite: (site: Site | null) => void;
  selectedTile: SamplePoint | null;
  setSelectedTile: (tile: SamplePoint | null, pointer?: { clientX: number; clientY: number }) => void;
  hoveredTile: SamplePoint | null;
  setHoveredTile: (tile: SamplePoint | null) => void;
  onPickingToolChange?: (active: boolean) => void;
  attemptSample: (tile: SamplePoint) => void;
  findBuildingOrigin: (x: number, y: number) => { originX: number; originY: number } | null;
  placeAtTile: (x: number, y: number, freeLot?: BuildingOrigin['freeLot']) => void;
  commitTrackDrag: (start: Pt, end: Pt, axis: TrackAxis) => void;
  setDrag: (drag: TrackDrag | null) => void;
  onCancel?: () => void;
};

type Pointer = PointerEvent<HTMLCanvasElement>;
type Gesture = {
  id: number;
  button: number;
  x: number;
  y: number;
  moved: boolean;
  start: Pt | null;
  drag: TrackDrag | null;
  brush: Map<number, BuildingPoint>;
  buildingBrush: boolean;
  lastCell: BuildingPoint | null;
};
const tile = ({ x, y }: Pt) => ({ x, y });

/** The scene produces world hits only. All writes use the simulation actions and undo history. */
export function useEditor3D(scene: Scene | null, editor: CityEditor, follow: FollowControls, exploring: boolean) {
  const { state, beginUndoTransaction, endUndoTransaction, zoneArea, addNotification,
    blueprintStamp, stampBlueprintAt, setTool } = useGame();
  const { selectedTool: tool, gridSize, gameVersion, id } = state;
  const { pickingTool, road, terrain, selectedTile, setSelectedTile, hoveredTile, setHoveredTile,
    previewKey, setSiteHint, districtMap, linear, zoning, placementYaw } = editor;
  const painting = !!districtMap && districtMap.mode !== 'inspect';
  const editing = painting || (!pickingTool && !previewKey && !blueprintStamp && tool !== 'select');
  const brushing = ['bulldoze', 'tree', 'zone_land', 'zone_water'].includes(tool);
  const gesture = useRef<Gesture | null>(null);
  const position = useRef<{ x: number; y: number } | null>(null);
  const hoverTimer = useRef<number | null>(null);
  const [hint, setHint] = useState<{ point: Pt; left: number; top: number } | null>(null);
  const [drag, setDrag] = useState<TrackDrag | null>(null);
  const [brush, setBrush] = useState<BuildingPoint[]>([]);
  const building = !pickingTool && !districtMap && !blueprintStamp && isBrushBuilding(tool) && supportsFreeLot(tool);
  // 道路和围栏用落笔时相同的吸附规则，共享的 hoveredTile 仍是整数格。
  const sketchHit = useRef<EditorHit | null>(null);

  useLayoutEffect(() => { scene?.setEditing(editing); }, [scene, editing]);
  // The tool hooks return fresh handlers on every render. Rebuild geometry
  // only for a changed preview, never just because the minimap has moved.
  const { active: roadActive, preview: curve, invalid: roadInvalid, sketch, elevated, fenceCells, height, startHeight, access, keepDeck, snap } = road;
  const { active: sculpting, preview: stroke, invalid: terrainInvalid } = terrain;
  const updatePreview = useCallback(() => {
    if (!scene) return;
    const hit = sketchHit.current;
    const hover = roadActive && !sketch && hoveredTile && hit ? snap(hit.point, tile(hit), hit.level)
      : building && !previewKey && hit && hoveredTile ? { ...hoveredTile, aim: hit.point, yaw: placementYaw } : hoveredTile;
    const preview = exploring || follow.lock ? null : buildPreview({ state, hover, selectedTile,
      districtMap, pickingTool, blueprintStamp, drag, linear, zoning, brush,
      road: { active: roadActive, preview: curve, invalid: roadInvalid, sketch, elevated, fenceCells, height, startHeight, access, keepDeck },
      terrain: { active: sculpting, preview: stroke, invalid: terrainInvalid },
    });
    scene.preview(preview);
    setSiteHint(preview?.siteHint ?? null, preview?.valid ?? true, preview?.lots?.[0]?.yaw);
  }, [scene, state, hoveredTile, snap, selectedTile, districtMap, pickingTool, blueprintStamp, building, previewKey, setSiteHint, placementYaw,
    roadActive, curve, roadInvalid, sketch, elevated, fenceCells, height, startHeight, access, keepDeck, sculpting, stroke, terrainInvalid,
    drag, linear, zoning, brush, follow.lock, exploring]);
  useLayoutEffect(updatePreview, [updatePreview]);

  // 等指针停住再对建筑实例做一次拾取，与选中框和施工预览分开。
  function clearHint() {
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
    if (hint) setHint(null);
  }
  function queueHint(e: Pointer) {
    if (!scene || !editor.canFollow || follow.lock || follow.menu || e.pointerType !== 'mouse') return;
    const { clientX, clientY, currentTarget } = e;
    hoverTimer.current = window.setTimeout(() => {
      hoverTimer.current = null;
      const hit = scene.pick(clientX, clientY);
      if (!hit || hit.level) return;
      const point = resolve(hit);
      if (point.x === selectedTile?.x && point.y === selectedTile.y) return;
      const type = siteTile(state.grid, point.x, point.y)?.building.type;
      if (!type || type === 'grass' || type === 'water' || type === 'empty' || type === 'tree' ||
          type === 'rail' || type === 'bridge' || isRoadType(type)) return;
      const rect = currentTarget.getBoundingClientRect();
      setHint({ point, left: clientX - rect.left, top: clientY - rect.top });
    }, 260);
  }
  function clearGesture() {
    const current = gesture.current;
    gesture.current = null;
    if (current?.drag) { setDrag(null); editor.setDrag(null); }
    if (current?.brush.size) setBrush([]);
  }
  function abort() {
    clearHint();
    clearGesture();
    road.release(null);
    terrain.cancel();
    sketchHit.current = null;
    setHoveredTile(null);
    position.current = null;
  }
  const abortPending = useEffectEvent(abort);
  // A second finger, a tool change or an interrupted release must never build.
  useLayoutEffect(() => {
    const cancel = () => abortPending();
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('blur', cancel);
      cancel();
    };
  }, [tool, id, gridSize, gameVersion, road.mode, districtMap?.mode, pickingTool, blueprintStamp, previewKey]);

  function resolve(hit: EditorHit): SamplePoint {
    const origin = !hit.level && editor.findBuildingOrigin(hit.x, hit.y);
    if (hit.level) return { ...tile(hit), elevated: true, deckHeight: hit.level };
    return origin ? { x: origin.originX, y: origin.originY, elevated: false } : { ...tile(hit), elevated: false };
  }
  function pick(e: Pointer) {
    const front = !districtMap && !blueprintStamp &&
      (pickingTool || tool === 'select' || tool === 'bulldoze' || isElevatedRoadTool(tool));
    return scene?.pick(e.clientX, e.clientY, !front) ?? null;
  }
  function point(hit: EditorHit) {
    return pickingTool || (!districtMap && !blueprintStamp && (tool === 'select' || tool === 'bulldoze'))
      ? resolve(hit) : tile(hit);
  }
  function hover(hit: EditorHit | null) {
    if (previewKey) return;
    if (road.active || building) sketchHit.current = hit;
    // Selection owns its highlight. A stale pointer tile would keep it after Esc.
    const next: SamplePoint | null = tool === 'select' && !districtMap && !pickingTool && !blueprintStamp
      ? null : hit && (road.active && isElevatedRoadTool(tool) && !road.sketch ? snapped(hit) : point(hit));
    if (next?.x !== hoveredTile?.x || next?.y !== hoveredTile?.y || !!next?.elevated !== !!hoveredTile?.elevated ||
        next?.deckHeight !== hoveredTile?.deckHeight) {
      setHoveredTile(next);
    } else if ((road.active && !road.sketch || building) && !gesture.current && hit) {
      // 格内移动时只刷新三维预览，不触发整个地图组件重渲染。
      updatePreview();
    }
  }
  function snapped(hit: EditorHit) {
    return road.snap(hit.point, tile(hit), hit.level);
  }
  function sample() {
    if (gesture.current || blueprintStamp || districtMap || road.sketch) return;
    const p = position.current;
    const hit = p && scene?.pick(p.x, p.y);
    if (hit) editor.attemptSample(resolve(hit));
    else editor.onPickingToolChange?.(true);
  }
  function cancel() {
    if (gesture.current) abort();
    else if (road.sketch) road.back();
    else if (editor.site) editor.setSite(null);
    else if (pickingTool) editor.onPickingToolChange?.(false);
    else if (follow.menu || follow.lock) follow.stop();
    else return false;
    return true;
  }
  // Native pointer capture is shared with OrbitControls. Only commit on a
  // release above the actual WebGL surface, never underneath floating panels.
  function extend(g: Gesture, hit: EditorHit) {
    if (!g.start || !editing) return;
    const p = tile(point(hit));
    if (terrain.active) terrain.extend(p);
    else if (road.active) road.move(snapped(hit));
    else if (painting || zoning || linear) {
      const snappedEnd = linear && !painting
        ? snapTrackEnd(g.start, p, g.drag?.axis ?? null) : { end: p, axis: null };
      if (g.drag && g.drag.end.x === snappedEnd.end.x && g.drag.end.y === snappedEnd.end.y) return;
      g.drag = { tool, start: g.start, ...snappedEnd };
      setDrag(g.drag);
      editor.setDrag(g.drag);
    } else if (building && g.buildingBrush) {
      const before = g.brush.size;
      g.lastCell = extendLotBrush(state, g.brush, g.lastCell, { ...p, aim: hit.point, yaw: placementYaw });
      if (g.brush.size !== before) setBrush([...g.brush.values()]);
    } else if (brushing || g.buildingBrush) {
      const entity = tool === 'bulldoze' && freeBuildingAt(state.grid, p.x, p.y);
      if (entity) {
        if (!g.brush.has(-entity.id)) {
          g.brush.set(-entity.id, p);
          setBrush([...g.brush.values()]);
        }
      } else if (appendBrushSegment(g.brush, gridSize, g.lastCell, p)) setBrush([...g.brush.values()]);
      if (g.buildingBrush) g.lastCell = p;
    }
  }
  function onPointerDown(e: Pointer) {
    clearHint();
    e.currentTarget.focus({ preventScroll: true });
    if (!scene || !e.isPrimary || gesture.current) { abort(); return; }
    if (e.button !== 0 && e.button !== 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const hit = e.button === 0 && editing ? pick(e) : null;
    const start = hit && tile(point(hit));
    const g: Gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, button: e.button, moved: false,
      start, drag: null, brush: new Map(), lastCell: null,
      buildingBrush: !!start && !districtMap && e.pointerType !== 'touch' && isBrushBuilding(tool) };
    gesture.current = g;
    if (!hit || !start) return;
    hover(hit);
    if (terrain.active) terrain.begin(start);
    else if (road.active && road.mode === 'free') road.click(snapped(hit));
    else if (!road.active) extend(g, hit);
  }
  function moved(g: Gesture, e: Pointer) {
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) >= 6) g.moved = true;
    return g.moved;
  }
  function onPointerMove(e: Pointer) {
    clearHint();
    position.current = { x: e.clientX, y: e.clientY };
    const g = gesture.current;
    if (!e.isPrimary || (g && (g.id !== e.pointerId || !moved(g, e) || g.button !== 0 || !editing))) return;
    if (!g && e.buttons) return;
    if (!g && tool === 'select' && !districtMap && !blueprintStamp && !pickingTool) {
      queueHint(e);
      return;
    }
    const hit = g?.buildingBrush && document.elementFromPoint(e.clientX, e.clientY) !== e.currentTarget ? null : pick(e);
    if (!hit && g) g.lastCell = null;
    hover(hit);
    if (hit && g) extend(g, hit);
    else if (hit && road.sketch) road.move(snapped(hit));
  }
  function onPointerUp(e: Pointer) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const tap = !moved(g, e);
    if (!scene || document.elementFromPoint(e.clientX, e.clientY) !== e.currentTarget || g.button !== e.button) {
      abort();
      return;
    }
    if (g.button === 2) {
      clearGesture();
      if (tap && !cancel()) editor.onCancel?.();
      return;
    }
    if (!editing && !tap) { clearGesture(); return; }
    if (editor.canFollow && !e.shiftKey) {
      const key = scene.pickActor(e.clientX, e.clientY);
      if (key && follow.select(key)) { clearGesture(); return; }
    }
    const hit = pick(e);
    if (!hit || (editing && !g.start)) { abort(); return; }
    if (editing && !tap && !road.active) extend(g, hit);
    const target = point(hit);
    const p = tile(target);
    clearGesture();
    hover(e.pointerType === 'touch' ? null : hit);
    if (pickingTool) editor.attemptSample(resolve(hit));
    else if (districtMap) {
      if (painting && g.start) districtMap.paint(g.start, p);
      else districtMap.inspect(p);
    } else if (previewKey) editor.setSite({ key: previewKey, ...p, aim: hit.point, yaw: placementYaw });
    else if (blueprintStamp) {
      const result = stampBlueprintAt(blueprintStamp, p.x, p.y);
      if (!result.ok) addNotification('无法放置蓝图', result.reason ?? '目标区域被占用', 'blueprint');
    } else if (tool === 'select') {
      if (follow.lock || follow.menu) follow.stop();
      setSelectedTile(freeBuildingAt(state.grid, p.x, p.y) ? target : pickRoad(state, target, hit.point), e);
    } else if (road.active) {
      if (road.mode === 'free') road.release(snapped(hit));
      else road.click(snapped(hit));
    } else {
      if (terrain.active) terrain.release(p);
      else if (zoning && g.start) zoneArea(g.start, p, tool);
      else {
        beginUndoTransaction('城市编辑');
        try {
          if (linear && g.drag) editor.commitTrackDrag(g.drag.start, g.drag.end, g.drag.axis);
          else if (brushing) for (const cell of g.brush.values()) editor.placeAtTile(cell.x, cell.y);
          else if (g.buildingBrush && !tap) {
            for (const cell of planBuildingBrush(state, g.brush.values())) editor.placeAtTile(cell.x, cell.y, cell.freeLot);
          } else if (building) {
            const { origin, draft } = planBuildingSite(state, { ...p, aim: hit.point, yaw: placementYaw });
            if (draft !== state) editor.placeAtTile(origin.x, origin.y, origin.freeLot);
          } else editor.placeAtTile(p.x, p.y);
        } finally { endUndoTransaction(); }
      }
      if (tap && e.shiftKey) setTool('select');
    }
  }
  function onPointerLeave() {
    clearHint();
    position.current = null;
    if (!gesture.current) { setHoveredTile(null); sketchHit.current = null; }
  }
  function onLostPointerCapture(e: Pointer) {
    if (gesture.current?.id === e.pointerId) abort();
  }
  return { editing, cancel, sample, abort, hint, clearHint, bindings: {
    onPointerDown, onPointerMove, onPointerUp, onPointerCancel: abort, onPointerLeave, onLostPointerCapture,
  } };
}
