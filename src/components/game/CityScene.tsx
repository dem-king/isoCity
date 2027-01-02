'use client';

import { siteTile } from '@/games/isocity/freeBuildings';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { T, Var } from 'gt-next';
import { Pipette, RefreshCw } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useMultiplayerOptional } from '@/context/MultiplayerContext';
import { TOOL_INFO, type BuildingType, type Tool } from '@/types/game';
import { getBuildingSize, requiresWaterAdjacency, getWaterAdjacency } from '@/lib/simulation';
import { isRoadType } from '@/lib/roadTypes';
import { isElevatedRoadTool } from '@/games/isocity/elevated';
import { isTerrainApproach, terrainBuildError, terrainToolKind } from '@/games/isocity/terrainBuild';
import { planElevatedRoad } from '@/games/isocity/elevatedRoadPlan';
import { isOrientedDecorType, ORIENTATION_LABELS } from '@/games/isocity/types/orientation';
import { isWall } from '@/games/isocity/districts';
import type { OverlayMode } from './types';
import { useCityTraffic } from './useCityTraffic';
import { useBuildMessages } from './useBuildMessages';
import { useTerrainStroke } from './useTerrainStroke';
import { sampledRoadAccess, toolForTile, type SamplePoint } from './toolSampling';
import { createBuildingOriginFinder } from './buildingHelpers';
import { buildStraightPath, surfaceTrackType, type RoadPathPoint, type TrackAxis, type TrackDrag } from './trackDrag';
import { roadOptions } from './roadSelection';
import type { DistrictMap } from './districtMap';
import type { CitizenTarget } from './citizenMap';
import { RoamView } from './roam/RoamView';
import type { CameraFootprint } from './roam/scene';
import type { CameraMode } from './roam/freeCamera';
import { getBuildingStylePack, supportsBuildingStyle } from '@/lib/renderConfig';
import { canAffordMoney } from '@/lib/money';
import { mobileFootprint, mobilePlacementError } from './mobilePlacement';
import { buildingLot, supportsFreeLot } from './roadsideLots';
import { LotControls } from './LotControls';
import { planBuildingSite, type BuildingOrigin, type BuildingPoint } from './roam/buildingSite';
import { describeElevatedPlan, sketchAnchor } from './elevatedSketch';
import { RoadConstructionBar } from './RoadConstructionBar';
import { useRoadSketch } from './useRoadSketch';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { TileInfoPanel } from '@/components/game/panels';
import { CurrentToolPill } from '@/components/game/CurrentToolPill';
import type { CitizenMapActions } from '@/components/game/useCitizenMap';

export interface CitySceneProps {
  overlayMode: OverlayMode;
  selectedTile: SamplePoint | null;
  setSelectedTile: (tile: SamplePoint | null) => void;
  onLocateTile?: (x: number, y: number) => void;
  onChangeOverlay?: (mode: OverlayMode) => void;
  isMobile?: boolean;
  navigationTarget?: CitizenTarget | null;
  citizenMap?: CitizenMapActions | null;
  districtMap?: DistrictMap | null;
  showDistrictNames?: boolean;
  onNavigationComplete?: () => void;
  onViewportChange?: (view: CameraFootprint) => void;
  watchAmbulanceRef?: React.RefObject<((id: number) => void) | null>;
  rotate3DRef?: React.RefObject<((direction: 1 | -1) => void) | null>;
  onBargeDelivery?: (cargoValue: number, cargoType: number) => void;
  /** 桌面端右键单击取消（退出当前工具 / 关闭覆盖层 / 取消选中） */
  onCancel?: () => void;
  pickingTool?: boolean;
  onPickingToolChange?: (active: boolean) => void;
  onPickTool?: (tool: Tool) => void;
  onPlacementPendingChange?: (pending: boolean) => void;
}

/** 使用直线拖动铺设的线性工具（所有道路类型 + 铁路 + 高铁轨道 + 地铁 + 围栏/围墙） */
function isLinearTrackTool(tool: Tool): boolean {
  return isElevatedRoadTool(tool) || surfaceTrackType(tool) !== null || tool === 'subway' || isWall(tool);
}

export function CityScene(props: CitySceneProps) {
  const { isStateReady, state } = useGame();
  if (!isStateReady || !state.gridSize) return (
    <div role="status" className="grid h-full place-items-center bg-slate-950 text-sm text-slate-200">正在加载城市…</div>
  );
  return <CityView key={state.id} {...props} />;
}

function CityView({
  overlayMode, selectedTile, setSelectedTile, onLocateTile, onChangeOverlay, isMobile = false,
  navigationTarget, citizenMap, districtMap, showDistrictNames = true, onNavigationComplete, onViewportChange,
  onBargeDelivery, rotate3DRef, watchAmbulanceRef, onCancel, pickingTool = false, onPickingToolChange,
  onPickTool, onPlacementPendingChange,
}: CitySceneProps) {
  const { state, latestStateRef, placeAtTile: placeToolAtTile, finishTrackDrag, connectToCity, checkAndDiscoverCities,
    currentStyle, visualHour, dayNightMode, duskLock, setTool, blueprintStamp, addNotification,
    placementOrientation, setPlacementOrientation, togglePlacementOrientation, setSpeed } = useGame();
  const multiplayer = useMultiplayerOptional();
  const { grid: worldGrid, gridSize, selectedTool, adjacentCities, gameVersion } = state;
  const [failure, setFailure] = useState<string | null>(null);
  const pausedSpeed = useRef<typeof state.speed>(0);
  const shared = multiplayer?.connectionState === 'connected';
  // A tick already in flight can publish its snapshot after a WebGL failure.
  useLayoutEffect(() => {
    if (failure && !shared && state.speed) {
      pausedSpeed.current ||= state.speed;
      setSpeed(0);
    }
  }, [failure, shared, state.speed, setSpeed]);
  const [cameraMode, setCameraMode] = useState<CameraMode>('build');
  const exploring = cameraMode !== 'build';
  const m = useBuildMessages();
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ width: 1200, height: 800 });
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const resize = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (width && height) setViewportSize({ width, height });
    });
    resize.observe(container);
    return () => resize.disconnect();
  }, []);

  // City expansions add an equal margin on all four sides. The camera moves with the grid.
  const previousSize = useRef(gridSize);
  useLayoutEffect(() => {
    const delta = (gridSize - previousSize.current) / 2;
    previousSize.current = gridSize;
    if (delta && selectedTile) {
      const x = selectedTile.x + delta, y = selectedTile.y + delta;
      setSelectedTile(siteTile(worldGrid, x, y) ? { ...selectedTile, x, y } : null);
    }
  }, [gridSize, selectedTile, setSelectedTile, worldGrid]);

  const sceneHour = dayNightMode === 'auto' && !duskLock
    ? visualHour + (state.clock?.minute ?? 0) / 60 : visualHour;
  // 取同款只临时覆盖本次画笔，不能改变用户偏好的新建筑风格。
  const [pickedStyle, setPickedStyle] = useState<{ city: string; tool: Tool; style: string; base: string } | null>(null);
  if (pickedStyle && (pickedStyle.city !== state.id || pickedStyle.tool !== selectedTool || pickedStyle.base !== currentStyle.id)) {
    setPickedStyle(null);
  }
  const placeAtTile = useCallback((x: number, y: number, freeLot?: BuildingOrigin['freeLot']) => {
    placeToolAtTile(x, y, false, pickedStyle?.style, undefined, undefined, undefined, freeLot);
  }, [placeToolAtTile, pickedStyle]);
  const planning = !!districtMap;
  const [pointerTile, setHoveredTile] = useState<SamplePoint | null>(null);
  // Keep the mobile ghost fixed to the selected lot while the camera moves or the pointer enters the confirmation bar.
  const freePlacement = !pickingTool && !planning && !blueprintStamp && supportsFreeLot(selectedTool as BuildingType);
  const [rotation, setRotation] = useState<{ tool: Tool; degrees?: number }>({ tool: selectedTool });
  if (rotation.tool !== selectedTool) setRotation({ tool: selectedTool });
  const degrees = freePlacement && rotation.tool === selectedTool ? rotation.degrees : undefined;
  const placementYaw = degrees === undefined ? undefined : degrees * Math.PI / 180;
  // 指针离开画布去点击旋转按钮时，仍从最近一次有效的沿街角度开始微调。
  const lastFacing = useRef<{ tool: Tool; angle: number } | null>(null);
  const currentAngle = () => degrees ?? (lastFacing.current?.tool === selectedTool ? lastFacing.current.angle : 0);
  const setAngle = (angle?: number) => setRotation({ tool: selectedTool, degrees: angle === undefined ? undefined : (angle + 360) % 360 });
  const lotControls = freePlacement ? {
    degrees, setAngle, toggleSnap: () => setAngle(degrees === undefined ? currentAngle() : undefined),
    rotate: (step: number) => setAngle(currentAngle() + step),
  } : undefined;
  const footprint = isMobile && !blueprintStamp && !pickingTool
    ? freePlacement ? getBuildingSize(selectedTool as BuildingType) : mobileFootprint(selectedTool) : null;
  const previewKey = footprint ? `${state.id}/${gameVersion}/${gridSize}/${selectedTool}` : undefined;
  const [pendingSite, setSite] = useState<(BuildingPoint & { key: string }) | null>(null);
  const site = useMemo(() => pendingSite && { ...pendingSite, yaw: placementYaw }, [pendingSite, placementYaw]);
  const [siteHint, setSiteText] = useState<string | null>(null);
  const [siteValid, setSiteValid] = useState(true);
  const setSiteHint = useCallback((text: string | null, valid: boolean, yaw?: number) => {
    if (text && valid && yaw !== undefined) lastFacing.current = { tool: selectedTool, angle: Math.round(yaw * 180 / Math.PI) };
    else if (lastFacing.current?.tool !== selectedTool) lastFacing.current = null;
    setSiteText(text);
    setSiteValid(!text || valid);
  }, [selectedTool]);
  if (site && (site.key !== previewKey || state.activePanel !== 'none')) setSite(null);
  // 避免选址时把上一笔已完成的施工当成预览撤销。
  const pendingPlacement = !!site;
  useLayoutEffect(() => onPlacementPendingChange?.(pendingPlacement), [onPlacementPendingChange, pendingPlacement]);
  const hoveredTile: SamplePoint | null = previewKey ? site : pointerTile;
  const planned = site && site.key === previewKey ? planBuildingSite(state, site) : null;
  const siteError = planned ? planned.reason ?? mobilePlacementError(worldGrid, planned.origin, selectedTool, state.stats.money)
    ?? (planned.draft === state ? '此处没有足够的空地' : null) : null;

  const [drag, setDrag] = useState<TrackDrag | null>(null);
  const [cityConnectionDialog, setCityConnectionDialog] = useState<{ direction: 'north' | 'south' | 'east' | 'west' } | null>(null);
  // Only zoning tools show the grid/rectangle selection visualization
  const showsDragGrid = ['zone_residential', 'zone_commercial', 'zone_industrial', 'zone_dezone'].includes(selectedTool);

  // Roads, bulldoze, and other tools support drag-to-place but don't show the grid
  const discoverRoadConnections = useCallback(() => {
    setTimeout(() => {
      checkAndDiscoverCities(city => setCityConnectionDialog({ direction: city.direction }));
    }, 50);
  }, [checkAndDiscoverCities]);
  const road = useRoadSketch(!!blueprintStamp, discoverRoadConnections);

  const { active: drawingRoad, sketch, invalid: invalidRoad, setAccess } = road;
  const terrain = useTerrainStroke(hoveredTile, !!blueprintStamp);
  const { active: sculpting, detail: terrainDetail, invalid: terrainInvalid } = terrain;
  const terrainHint = useMemo(() => {
    if (!hoveredTile || sculpting || drawingRoad || selectedTool === 'select' || selectedTool === 'bulldoze' ||
        selectedTool === 'zone_dezone' || selectedTool === 'zone_water' || selectedTool === 'zone_land' || selectedTool === 'subway') return null;
    const { width, height } = getBuildingSize(selectedTool as BuildingType);
    return terrainBuildError(worldGrid, hoveredTile.x, hoveredTile.y, width, height, terrainToolKind(selectedTool));
  }, [selectedTool, hoveredTile, worldGrid, sculpting, drawingRoad]);

  const elevatedDraft = useMemo(() => {
    if (drawingRoad) return road.elevated;

    if (!isElevatedRoadTool(selectedTool) || !drag) return null;
    const path = buildStraightPath(drag.start, drag.end, drag.axis);
    return { path, plan: planElevatedRoad(worldGrid, path, selectedTool, state.stats.money) };
  }, [drawingRoad, road.elevated, selectedTool, drag, worldGrid, state.stats.money]);
  const elevatedPlan = elevatedDraft?.plan;
  const elevatedDetail = elevatedDraft ? describeElevatedPlan(elevatedDraft.plan, elevatedDraft.path, worldGrid,
    road.elevated?.path[0]?.height ?? road.height, road.access, road.keepDeck) : undefined;
  const anchorPoint = isElevatedRoadTool(selectedTool) ? sketch?.a ?? hoveredTile : null;
  const anchor = anchorPoint ? sketchAnchor(worldGrid[anchorPoint.y]?.[anchorPoint.x], anchorPoint.deckHeight ?? road.startHeight, road.access, road.keepDeck) : null;
  // Picking works in world coordinates and needs no full-grid metadata.
  const findBuildingOrigin = useMemo(
    () => createBuildingOriginFinder(worldGrid, gridSize),
    [worldGrid, gridSize]
  );

  const inspecting = selectedTool === 'select' && !planning && !blueprintStamp && !pickingTool && !previewKey;
  const selectionPointer = useRef<{ x: number; y: number } | null>(null);
  const inspectTile = useCallback((point: SamplePoint | null, pointer?: { clientX: number; clientY: number }) => {
    const same = point && point.x === selectedTile?.x && point.y === selectedTile.y &&
      !!point.elevated === !!selectedTile.elevated && point.deckHeight === selectedTile.deckHeight &&
      point.roadKey === selectedTile.roadKey;
    selectionPointer.current = !same && point && pointer && !isMobile
      ? { x: pointer.clientX, y: pointer.clientY } : null;
    setSelectedTile(same ? null : point);
  }, [selectedTile, setSelectedTile, isMobile]);

  // 仅在新开的面板挡住点击位置时移动镜头。拖动、切换标签、模拟刷新都保留视角。
  useLayoutEffect(() => {
    const pointer = selectionPointer.current;
    selectionPointer.current = null;
    const container = containerRef.current;
    if (!pointer || !selectedTile || !container || !onLocateTile) return;
    const panel = container.querySelector<HTMLElement>('[data-city-ui="tile-info-panel"]');
    if (!panel) return;
    const bounds = container.getBoundingClientRect();
    if (pointer.x < bounds.left + panel.offsetLeft - 16 ||
        pointer.y > bounds.top + panel.offsetTop + panel.offsetHeight + 16) return;
    const { x, y, elevated } = selectedTile;
    const target = siteTile(worldGrid, x, y);
    if (!target) return;
    const size = getBuildingSize(target.building.type, worldGrid, x, y);
    const lot = elevated ? undefined : buildingLot(worldGrid, x, y);
    onLocateTile(elevated ? x : lot?.cx ?? x + (size.width - 1) / 2, elevated ? y : lot?.cz ?? y + (size.height - 1) / 2);
  }, [selectedTile, worldGrid, onLocateTile]);

  const toolAtSample = useCallback((point: SamplePoint) => {
    const tile = siteTile(worldGrid, point.x, point.y);
    if (!tile) return null;
    if (overlayMode === 'subway' && tile.hasSubway && tile.building.type !== 'subway_station') return 'subway';
    if (point.roadKey && !point.elevated && !tile.terrainSpan && isRoadType(tile.building.type)) {
      return roadOptions({ grid: worldGrid, roadNet: state.roadNet }, point).selected?.kind ?? tile.building.type;
    }
    return toolForTile(tile, point.elevated, point.deckHeight);
  }, [worldGrid, overlayMode, state.roadNet]);

  const sampleTool = pickingTool && hoveredTile ? toolAtSample(hoveredTile) : null;
  const sampleInfo = sampleTool && TOOL_INFO[sampleTool];
  const sampleTooExpensive = sampleInfo && !canAffordMoney(state.stats.money, sampleInfo.cost);
  const [sampleNotice, setSampleNotice] = useState<{ text: string } | null>(null);
  if (sampleNotice && (!pickingTool || !isMobile)) setSampleNotice(null);
  useEffect(() => {
    if (!sampleNotice) return;
    const timer = window.setTimeout(() => setSampleNotice(null), 2000);
    return () => window.clearTimeout(timer);
  }, [sampleNotice]);

  const attemptSample = useCallback((point: SamplePoint) => {
    const tool = toolAtSample(point);
    if (!tool || !canAffordMoney(state.stats.money, TOOL_INFO[tool].cost)) {
      if (isMobile) {
        setSampleNotice({ text: tool
          ? `资金不足，建造需要 $${TOOL_INFO[tool].cost.toLocaleString()}`
          : '这里没有可选素材，请点建筑、道路或树木' });
      } else setHoveredTile(point);
      if (!pickingTool) onPickingToolChange?.(true);
      return;
    }
    const tile = siteTile(worldGrid, point.x, point.y)!;
    if (isElevatedRoadTool(tool)) setAccess(sampledRoadAccess(tile, point.deckHeight));
    const { building } = tile;
    const style = getBuildingStylePack(building.style).id;
    setPickedStyle(supportsBuildingStyle(tool) && style !== currentStyle.id
      ? { city: state.id, tool, style, base: currentStyle.id } : null);
    if (isOrientedDecorType(tool)) setPlacementOrientation(building.orientation);
    setHoveredTile(null);
    onPickTool?.(tool);
  }, [toolAtSample, worldGrid, state.stats.money, state.id, currentStyle.id, setAccess, setPlacementOrientation, onPickTool, pickingTool, onPickingToolChange, isMobile]);

  const canFollow = !planning && selectedTool === 'select' && !blueprintStamp && !citizenMap && !pickingTool;

  const beginFollow = useCallback(() => {
    if (selectedTool !== 'select') setTool('select');
    setSelectedTile(null);
    setHoveredTile(null);
  }, [selectedTool, setTool, setSelectedTile]);
  const { follow, fleet, runtimeRef, trafficTime, incidents } = useCityTraffic(
    isMobile, sceneHour, canFollow, beginFollow, onBargeDelivery
  );
  const { select } = follow;
  const watchAmbulance = useCallback((id: number) => {
    select({ kind: 'ambulance', id }, 'chase');
  }, [select]);
  React.useImperativeHandle(watchAmbulanceRef, () => watchAmbulance, [watchAmbulance]);

  const [postMarker, setPostMarker] = useState<(CitizenTarget & { cityId: string; gridSize: number }) | null>(null);
  useEffect(() => {
    if (!postMarker) return;
    const timer = window.setTimeout(() => setPostMarker(null), 3000);
    return () => window.clearTimeout(timer);
  }, [postMarker]);

  const commitTrackDrag = useCallback((start: RoadPathPoint, end: RoadPathPoint, axis: TrackAxis) => {
    const path = buildStraightPath(start, end, axis);
    if (isElevatedRoadTool(selectedTool)) {
      const plan = planElevatedRoad(worldGrid, path, selectedTool, state.stats.money);
      if (plan.ok) finishTrackDrag(path, selectedTool);
      else addNotification('无法架设高架', plan.reason, 'road');
      return;
    }
    if (selectedTool === 'rail_elevated' || selectedTool === 'hsr_elevated' || selectedTool === 'subway') {
      for (const point of path) placeAtTile(point.x, point.y);
      return;
    }
    let hasLand = false;
    let hasWater = false;
    for (const { x, y } of path) {
      const tile = worldGrid[y]?.[x];
      if (!tile) continue;
      if (tile.building.type === 'water') {
        hasWater = true;
        continue;
      }
      hasLand = true;
      placeAtTile(x, y);
    }

    // Keep water in the ordered path so the simulation can join the two approaches.
    const trackType = surfaceTrackType(selectedTool);
    if (trackType && hasLand) {
      if (hasWater) finishTrackDrag(path, trackType);
      discoverRoadConnections();
    }
  }, [placeAtTile, selectedTool, finishTrackDrag, discoverRoadConnections, worldGrid, state.stats.money, addNotification]);

  return (
    <div ref={containerRef} className="overflow-hidden relative w-full h-full touch-none" onContextMenu={e => e.preventDefault()}>
      {failure ? (
        <div role="alert" data-city-ui="scene-error" className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-slate-950 px-6 text-center text-sm text-slate-200">
          <h2 className="text-lg font-semibold text-white">无法显示 3D 城市</h2>
          <p>{failure}</p>
          <button type="button" className="mt-2 flex min-h-11 items-center gap-2 rounded-xl bg-sky-200 px-4 font-medium text-slate-950 hover:bg-sky-100"
            onClick={() => setFailure(null)}><RefreshCw size={16} />重新加载 3D 场景</button>
        </div>
      ) : (
        <RoamView follow={follow} mobile={isMobile} fleet={fleet} incidents={incidents}
          cameraMode={cameraMode} setCameraMode={setCameraMode}
          hour={sceneHour} overlay={overlayMode} rotate3DRef={rotate3DRef}
          onFailure={message => {
            follow.stop();
            setSite(null);
            setCameraMode('build');
            setFailure(message);
          }}
          trafficTime={trafficTime} onView={view => {
            // Resume only after the replacement scene has drawn its first frame.
            if (pausedSpeed.current) {
              if (!state.speed && !shared) setSpeed(pausedSpeed.current);
              pausedSpeed.current = 0;
            }
            onViewportChange?.(view);
          }}
          viewport={viewportSize} citizenMap={citizenMap} marker={postMarker}
          showDistrictNames={showDistrictNames && !pickingTool && !blueprintStamp}
          navigationTarget={navigationTarget} onNavigate={target => {
            setPostMarker(target.highlight ? { ...target, cityId: state.id, gridSize } : null);
            onNavigationComplete?.();
          }}
          editor={{
            road, terrain, selectedTile, setSelectedTile: inspectTile, hoveredTile, setHoveredTile,
            previewKey, site, setSite, setSiteHint, pickingTool, attemptSample, onPickingToolChange, onCancel,
            placementYaw, toggleSnap: lotControls?.toggleSnap, rotateLot: lotControls?.rotate,
            districtMap, canFollow, findBuildingOrigin, placeAtTile, commitTrackDrag,
            linear: isLinearTrackTool(selectedTool) || selectedTool === 'rail_elevated' || selectedTool === 'hsr_elevated',
            zoning: showsDragGrid,
            setDrag,
          }}
        />
      )}
      {isMobile && !exploring && lotControls && (
        <div data-city-ui="lot-controls" style={{ top: site ? 'calc(var(--mobile-canvas-inset, 28px) + 56px)' : 'var(--mobile-canvas-inset, 28px)' }}
          className="absolute left-1/2 z-40 -translate-x-1/2 rounded-full border border-white/15 bg-slate-950/95 px-1 text-white shadow-lg">
          <LotControls {...lotControls} />
        </div>
      )}
      {site && footprint && (
        <div data-city-ui="mobile-placement" style={{ top: 'var(--mobile-canvas-inset, 28px)' }}
          className="absolute inset-x-2 z-40 mx-auto flex max-w-sm items-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/95 py-1 pl-3 pr-1 text-white shadow-lg">
          <div className="min-w-0 flex-1 text-xs" role="status">
            <div className="flex items-center gap-1 font-medium">
              <span className="truncate">{m(TOOL_INFO[selectedTool].name)}</span>
              <span className="shrink-0 text-slate-300">{footprint.width}×{footprint.height}</span>
            </div>
            <div className={siteError ? 'text-amber-300' : 'text-slate-300'}>
              {siteError ?? `$${TOOL_INFO[selectedTool].cost.toLocaleString()} · ${siteHint ?? '轻点别处重选'}`}
            </div>
          </div>
          <button type="button" className="h-11 shrink-0 rounded-xl px-2 text-sm active:bg-white/10" onClick={() => setSite(null)}>取消选址</button>
          <button type="button" disabled={!!siteError}
            className="h-11 shrink-0 rounded-xl bg-emerald-400 px-3 text-sm font-semibold text-slate-950 active:bg-emerald-300 disabled:bg-slate-700 disabled:text-slate-400"
            onClick={() => {
              const latest = latestStateRef.current;
              if (!planned || latest.id !== state.id || latest.gameVersion !== gameVersion ||
                  latest.gridSize !== gridSize || latest.selectedTool !== selectedTool) return;
              const { origin, draft } = planBuildingSite(latest, site);
              if (draft === latest || origin.x !== planned.origin.x || origin.y !== planned.origin.y ||
                  origin.freeLot?.some((n, i) => n !== planned.origin.freeLot?.[i]) ||
                  mobilePlacementError(latest.grid, origin, selectedTool, latest.stats.money)) return;
              placeAtTile(origin.x, origin.y, origin.freeLot);
              setSite(null);
            }}>确认建造</button>
        </div>
      )}
      {pickingTool && isMobile && sampleNotice && (
        <div role="status" className="pointer-events-none absolute inset-x-3 top-[38%] z-40 text-center">
          <span className="inline-block rounded-xl bg-slate-950/90 px-3 py-2 text-sm text-white shadow-lg">{sampleNotice.text}</span>
        </div>
      )}
      {pickingTool && !isMobile && (
        <div data-city-ui="pick-tool" role="status" className="absolute left-1/2 top-3 z-40 flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-border/70 bg-card/95 py-1 pl-3 pr-1.5 text-xs text-foreground shadow-lg backdrop-blur-md">
          <Pipette className="size-3.5 text-primary" />
          <strong className="font-medium">取同款</strong>
          <span className={sampleTooExpensive ? 'text-red-500' : 'text-muted-foreground'}>
            {sampleInfo
              ? <>{m(sampleInfo.name)} · ${sampleInfo.cost.toLocaleString()} · {sampleTooExpensive ? '资金不足' : '点击选取'}</>
              : hoveredTile ? '这里没有可选素材，请移到建筑、道路或树木上' : '点击地图上的建筑、道路或树木'}
          </span>
          <button type="button" onClick={() => onPickingToolChange?.(false)} className="cursor-pointer rounded-full border bg-muted/50 px-2 py-1 text-[11px] hover:bg-muted">
            取消 Esc
          </button>
        </div>
      )}
      {inspecting && selectedTile && siteTile(worldGrid, selectedTile.x, selectedTile.y) && !isMobile && (
        <TileInfoPanel
          key={`${selectedTile.x},${selectedTile.y}`}
          point={selectedTile}
          onSelectRoad={setSelectedTile}
          onLocate={onLocateTile}
          onWatchAmbulance={canFollow ? watchAmbulance : undefined}
          runtimeRef={runtimeRef}
          tile={siteTile(worldGrid, selectedTile.x, selectedTile.y)!}
          parkingOverlay={overlayMode === 'parking'}
          onToggleParking={onChangeOverlay && (() => onChangeOverlay(overlayMode === 'parking' ? 'none' : 'parking'))}
          onPickTool={onPickTool && toolAtSample(selectedTile) ? () => attemptSample(selectedTile) : undefined}
          onClose={() => setSelectedTile(null)}
        />
      )}

      {/* City Connection Dialog */}
      {cityConnectionDialog && (() => {
        // Find a discovered but not connected city in this direction
        const city = adjacentCities.find(c => c.direction === cityConnectionDialog.direction && c.discovered && !c.connected);
        if (!city) return null;

        return (
          <Dialog open={true} onOpenChange={() => {
            setCityConnectionDialog(null);
          }}>
            <DialogContent
              className="max-w-[400px]"
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <DialogHeader>
                <T>
                  <DialogTitle>City Discovered!</DialogTitle>
                </T>
                <T>
                  <DialogDescription>
                    Your road has reached the <Var>{cityConnectionDialog.direction}</Var> border! You&apos;ve discovered <Var>{city.name}</Var>.
                  </DialogDescription>
                </T>
              </DialogHeader>
              <div className="flex flex-col gap-4 mt-4">
                <T>
                  <div className="text-sm text-muted-foreground">
                    Connecting to <Var>{city.name}</Var> will establish a trade route, providing:
                    <ul className="mt-2 space-y-1 list-disc list-inside">
                      <li>$5,000 one-time bonus</li>
                      <li>$200/month additional income</li>
                    </ul>
                  </div>
                </T>
                <div className="flex gap-2 justify-end">
                  <T>
                    <Button
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCityConnectionDialog(null);
                      }}
                    >
                      Maybe Later
                    </Button>
                  </T>
                  <T>
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        connectToCity(city.id);
                        setCityConnectionDialog(null);
                      }}
                    >
                      Connect to <Var>{city.name}</Var>
                    </Button>
                  </T>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      {!exploring && road.tool && (
        <RoadConstructionBar
          tool={road.tool}
          mode={road.mode}
          onMode={road.setMode}
          height={road.height}
          onHeight={road.setHeight}
          heightStep={road.heightStep}
          onHeightStep={road.setHeightStep}
          startHeight={anchor?.level || road.startHeight}
          onStartHeight={road.setStartHeight}
          access={road.access}
          onAccess={setAccess}
          profile={road.profile}
          onProfile={road.setProfile}
          groundStart={!!sketch && anchor?.attached && !anchor.level}
          anchor={anchor?.attached ? anchor.label : undefined}
          phase={sketch?.phase}
          onBack={road.back}
          detail={elevatedDetail ?? road.detail}
          invalid={invalidRoad || elevatedPlan?.ok === false}
          mobile={isMobile}
        />
      )}

      {!exploring && !road.tool && !isMobile && !blueprintStamp && selectedTool !== 'select' && TOOL_INFO[selectedTool] && (() => {
        // 画布顶部只保留一条「当前工具」提示条（CurrentToolPill），这里只补充悬停 / 拖拽产生的动态信息，
        // 不再单独渲染第二条，避免与 CurrentToolPill 叠在同一位置互相遮挡。
        const buildingType = (selectedTool as string) as BuildingType;
        const isWaterfrontTool = requiresWaterAdjacency(buildingType);
        let isWaterfrontPlacementInvalid = false;

        if (isWaterfrontTool && hoveredTile) {
          const size = getBuildingSize(buildingType);
          const waterCheck = getWaterAdjacency(worldGrid, hoveredTile.x, hoveredTile.y, size.width, size.height, gridSize);
          isWaterfrontPlacementInvalid = !waterCheck.hasWater;
        }

        let detail: string | null = null;
        if (sculpting) {
          detail = terrainDetail;
        } else if (siteHint) {
          detail = siteHint;
        } else if (terrainHint) {
          detail = terrainHint;
        } else if (hoveredTile && selectedTool === 'bulldoze' && (worldGrid[hoveredTile.y]?.[hoveredTile.x]?.terrainSpan ||
          isTerrainApproach(worldGrid, hoveredTile.x, hoveredTile.y))) {
          detail = '将拆除整段桥隧，保留原地形';
        } else if (drag && showsDragGrid) {
          const areaWidth = Math.abs(drag.end.x - drag.start.x) + 1;
          const areaHeight = Math.abs(drag.end.y - drag.start.y) + 1;
          const totalCost = TOOL_INFO[selectedTool].cost * areaWidth * areaHeight;
          detail = `框选 ${areaWidth}×${areaHeight}${totalCost > 0 ? ` · $${totalCost.toLocaleString()}` : ''}`;
        } else if (isWaterfrontPlacementInvalid) {
          detail = '必须紧邻水域';
        } else if (hoveredTile) {
          detail = `位于 (${hoveredTile.x}, ${hoveredTile.y})`;
        }

        return (
          <div className="pointer-events-none absolute top-3 left-1/2 z-40 w-max max-w-[calc(100%-2rem)] -translate-x-1/2">
            <CurrentToolPill
              detail={detail}
              lotControls={lotControls}
              styleId={pickedStyle?.style}
              invalid={terrainInvalid || (siteHint ? !siteValid : !!terrainHint) || isWaterfrontPlacementInvalid}
              orientation={isOrientedDecorType(buildingType) ? {
                label: placementOrientation === undefined ? '自动对齐' : ORIENTATION_LABELS[placementOrientation],
                onToggle: togglePlacementOrientation,
              } : null}
            />
          </div>
        );
      })()}

      {isMobile && terrainDetail && (
        <div role="status" className={`pointer-events-none absolute left-1/2 top-[var(--mobile-canvas-inset,8px)] z-40 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs text-white shadow-lg ${terrainInvalid ? 'bg-red-900/95' : 'bg-slate-950/85'}`}>
          {terrainDetail}
        </div>
      )}
    </div>
  );
}
