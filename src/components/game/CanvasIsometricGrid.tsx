'use client';

import React, { useRef, useState, useCallback, useEffect, useLayoutEffect, useMemo } from 'react';
import { useMessages, T, Var, useGT } from 'gt-next';
import { Orbit } from 'lucide-react';
import { RoamView } from './roam/RoamView';
import { cameraTarget, centerOn, cityFocus, type RoamCamera } from './roam/camera';
import { useGame } from '@/context/GameContext';
import { TOOL_INFO, Tile, BuildingType, AdjacentCity, Tool } from '@/types/game';
import { getBuildingSize, getRoadAdjacency, requiresWaterAdjacency, getWaterAdjacency, inferGateOrientation } from '@/lib/simulation';
import { getBuildingStylePack } from '@/lib/renderConfig';
import { drawBuildingSprite, hasBuildingSprite } from '@/components/game/buildingSprite';
import { forEachVisibleTile, visibleSpritePaths } from '@/components/game/visibleTiles';

// Import shadcn components
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

// Import extracted game components, types, and utilities
import {
  TILE_WIDTH,
  TILE_HEIGHT,
  KEY_PAN_SPEED,
  Car,
  Bus,
  Airplane,
  Helicopter,
  Seaplane,
  EmergencyVehicle,
  Boat,
  Barge,
  TourWaypoint,
  FactorySmog,
  OverlayMode,
  Pedestrian,
  Firework,
  Cloud,
  WorldRenderState,
} from '@/components/game/types';
import {
  SKIP_SMALL_ELEMENTS_ZOOM_THRESHOLD,
  ZOOM_MIN,
  ZOOM_MAX,
  AIRPLANE_SPRITE_SRC,
  AIRPLANE_SPRITE_ALT_SRC,
  WATER_MATERIAL_PATHS,
  getActiveWaterPath,
  TRAIN_MIN_ZOOM,
} from '@/components/game/constants';
import {
  gridToScreen,
  viewGridToScreen,
} from '@/components/game/utils';
import {
  ViewRotation,
  buildViewGrid,
  getViewBuildingSize,
  setViewRotationState,
  viewToWorld,
  viewToWorldOrigin,
  worldToView,
  worldToViewOrigin,
} from '@/components/game/viewRotation';
import {
  syncTerrain,
  GRASS_STROKE,
  isNaturalTile,
  getElevationPx,
  getNaturalGrassColor,
  hasRelief,
  screenToGridElevated,
  drawTileSkirt,
  drawTerrainSpeckles,
  drawLandscapeBackdrop,
  drawTerrainShadows,
  drawAtmosphericFog,
} from '@/components/game/terrain';
import {
  drawGreenBaseTile,
  drawGreyBaseTile,
  drawFoundationPlot,
} from '@/components/game/drawing';
import {
  getOverlayFillStyle,
  OVERLAY_TO_BUILDING_TYPES,
  OVERLAY_CIRCLE_COLORS,
  OVERLAY_CIRCLE_FILL_COLORS,
  OVERLAY_HIGHLIGHT_COLORS,
} from '@/components/game/overlays';
import { SERVICE_CONFIG, SERVICE_RANGE_INCREASE_PER_LEVEL } from '@/lib/simulation';
import { drawPlaceholderBuilding } from '@/components/game/placeholders';
import { loadImage, preloadMapSheets, onImageLoaded, getCachedImage } from '@/components/game/imageLoader';
import { TileInfoPanel } from '@/components/game/panels';
import { buildingName, zoneName } from '@/lib/zh';
import {
  findMarinasAndPiers,
  findAdjacentWaterTile,
  isOverWater,
  generateTourWaypoints,
} from '@/components/game/gridFinders';
import { drawAirplanes as drawAirplanesUtil, drawHelicopters as drawHelicoptersUtil, drawSeaplanes as drawSeaplanesUtil } from '@/components/game/drawAircraft';
import { useVehicleSystems, VehicleSystemRefs, VehicleSystemState } from '@/components/game/vehicleSystems';
import { useNonMotorizedSystem, NonMotorizedSystemRefs, NonMotorizedSystemState, NonMotorizedVehicle } from '@/components/game/nonMotorizedSystem';
import { ALL_PARK_TYPES, createBuildingOriginFinder, createTileMetadataLookup } from '@/components/game/buildingHelpers';
import { drawLotGround } from '@/components/game/landscapeGround';
import { drawParkedCarsOnLot, resetParkingVisuals, subscribeParkingChanges } from '@/components/game/parkingVisual';
import { isParkingBuildingType } from '@/games/isocity/types/parking';
import { planBusLines } from '@/games/isocity/transit/busNetwork';
import { findInterchangeHubs } from '@/games/isocity/transit/interchange';
import { useAircraftSystems, AircraftSystemRefs, AircraftSystemState } from '@/components/game/aircraftSystems';
import { useBargeSystem, BargeSystemRefs, BargeSystemState } from '@/components/game/bargeSystem';
import { useBoatSystem, BoatSystemRefs, BoatSystemState } from '@/components/game/boatSystem';
import { useSeaplaneSystem, SeaplaneSystemRefs, SeaplaneSystemState } from '@/components/game/seaplaneSystem';
import { useEffectsSystems, EffectsSystemRefs, EffectsSystemState } from '@/components/game/effectsSystems';
import { useConstructionEffects, ConstructionSite } from '@/components/game/constructionEffects';
import {
  analyzeMergedRoad,
} from '@/components/game/trafficSystem';
import { drawRoad, RoadDrawingOptions } from '@/components/game/roadDrawing';
import { isRoadType, isRoadTool, isSlowRoadType, ROAD_TYPE_META } from '@/lib/roadTypes';
import { clearAllFireSuppression } from '@/games/isocity/realism/fireCombat';
import { clearCrimeOutcomes, type CrimeIncident } from '@/games/isocity/realism/crimeWatch';
import { IncidentTooltip } from '@/components/game/IncidentTooltip';
import {
  isOrientedDecorType,
  isPedestrianGateType,
  isVehicleGateType,
  ORIENTATION_LABELS,
} from '@/games/isocity/types/orientation';
import {
  drawBridgeTile,
  drawSuspensionBridgeTowers,
  drawSuspensionBridgeOverlay,
} from '@/components/game/bridgeDrawing';
import { CrimeType } from '@/components/game/incidentData';
import {
  drawRailTrack,
  drawRailTracksOnly,
  drawHighSpeedRailTrack,
  countRailTiles,
  findRailroadCrossings,
  drawRailroadCrossing,
  getCrossingStateForTile,
  GATE_ANIMATION_SPEED,
} from '@/components/game/railSystem';
import {
  spawnTrain,
  spawnHighSpeedTrain,
  updateTrain,
  drawTrains,
  MIN_RAIL_TILES_FOR_TRAINS,
  MAX_TRAINS,
  MAX_TRAINS_MOBILE,
  TRAIN_SPAWN_INTERVAL,
  TRAIN_SPAWN_INTERVAL_MOBILE,
  TRAINS_PER_RAIL_TILES,
  TRAINS_PER_RAIL_TILES_MOBILE,
  MIN_HSR_TRACK_TILES,
  MAX_HSR_TRAINS,
  MAX_HSR_TRAINS_MOBILE,
  HSR_TRAINS_PER_TILES,
  HSR_SPAWN_INTERVAL,
  HSR_SPAWN_INTERVAL_MOBILE,
} from '@/components/game/trainSystem';
import { Train } from '@/components/game/types';
import { drawWaterSurface } from './waterSurface';
import { useLightingSystem } from '@/components/game/lightingSystem';
import { isFenceType } from '@/games/isocity/types/decorations';
import { computeFenceConnections, computeFenceGateClips, drawFenceTile, isParkGateWingTile } from '@/components/game/fenceDrawing';

// Props interface for CanvasIsometricGrid
export interface CanvasIsometricGridProps {
  overlayMode: OverlayMode;
  selectedTile: { x: number; y: number } | null;
  setSelectedTile: (tile: { x: number; y: number } | null) => void;
  isMobile?: boolean;
  navigationTarget?: { x: number; y: number } | null;
  onNavigationComplete?: () => void;
  onViewportChange?: (viewport: { offset: { x: number; y: number }; zoom: number; canvasSize: { width: number; height: number } }) => void;
  onBargeDelivery?: (cargoValue: number, cargoType: number) => void;
  /** Current camera view rotation (0 = default, 1..3 = 90° clockwise steps) */
  viewRotation?: ViewRotation;
  /** Rotate the camera view by ±90° (from keyboard / buttons) */
  onRotateView?: (direction: 1 | -1) => void;
  /** 桌面端右键单击取消（退出当前工具 / 关闭覆盖层 / 取消选中） */
  onCancel?: () => void;
}

type RoadPathPoint = { x: number; y: number };

/** 使用直线拖动铺设的线性工具（所有道路类型 + 铁路 + 高铁轨道 + 地铁 + 围栏/围墙） */
function isLinearTrackTool(tool: Tool): boolean {
  return isRoadTool(tool) || tool === 'rail' || tool === 'hsr' || tool === 'subway' || isFenceType(tool);
}

/**
 * Build an ordered straight path from start to end (original drag behaviour).
 * axis locks the drag to a single row ('h') or column ('v'); when it is null the
 * dominant movement axis is used. Adjacent points are always 4-neighbours and
 * the path never bends around a corner.
 */
function buildStraightPath(start: RoadPathPoint, end: RoadPathPoint, axis: 'h' | 'v' | null): RoadPathPoint[] {
  const path: RoadPathPoint[] = [{ x: start.x, y: start.y }];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const direction = axis ?? (Math.abs(dx) >= Math.abs(dy) ? 'h' : 'v');

  if (direction === 'h') {
    if (dx === 0) return path;
    const step = dx > 0 ? 1 : -1;
    for (let x = start.x + step; ; x += step) {
      path.push({ x, y: start.y });
      if (x === end.x) break;
    }
  } else {
    if (dy === 0) return path;
    const step = dy > 0 ? 1 : -1;
    for (let y = start.y + step; ; y += step) {
      path.push({ x: start.x, y });
      if (y === end.y) break;
    }
  }

  return path;
}

// Canvas-based Isometric Grid - HIGH PERFORMANCE
/** 外部（Home 键）请求复位视角时派发的全局事件 */
export const RESET_VIEW_EVENT = 'isocity:reset-view';
const FIRST_FRAME_TIMEOUT_MS = 4500;

/**
 * 浮在画布上的交互层（地块信息面板、工具提示条等）统一带 data-city-ui 标记。
 * 画布容器的鼠标/触摸/滚轮事件会监听在包裹这些浮层的父节点上，
 * 若不排除，点击面板里的按钮会被当成“点到了下面的地块”，
 * 导致选中的地块被改写、按钮的 click 失效。
 */
function isCityUiTarget(target: EventTarget | null): boolean {
  return typeof Element !== 'undefined' && target instanceof Element && !!target.closest('[data-city-ui]');
}

export function CanvasIsometricGrid({ overlayMode, selectedTile, setSelectedTile, isMobile = false, navigationTarget, onNavigationComplete, onViewportChange, onBargeDelivery, viewRotation = 0, onRotateView, onCancel }: CanvasIsometricGridProps) {
  const { state, isStateReady, latestStateRef, placeAtTile, zoneArea, finishTrackDrag, connectToCity, checkAndDiscoverCities, currentStyle, visualHour, tickIntervalMs, dayNightMode, duskLock, setTool, blueprintStamp, stampBlueprintAt, beginUndoTransaction, endUndoTransaction, addNotification, placementOrientation, togglePlacementOrientation } = useGame();
  const sceneHour = dayNightMode === 'auto' && !duskLock
    ? visualHour + (state.clock?.minute ?? 0) / 60 : visualHour;
  const toggleOrientationRef = useRef(togglePlacementOrientation);
  useEffect(() => {
    toggleOrientationRef.current = togglePlacementOrientation;
  }, [togglePlacementOrientation]);
  const { grid: worldGrid, gridSize, selectedTool, speed, adjacentCities, waterBodies, gameVersion } = state;
  const [roam, setRoam] = useState<RoamCamera | null>(null);

  // Keep the module-level rotation state in sync BEFORE anything below runs
  // (coordinate helpers such as gridToScreen / DIRECTION_META read it).
  setViewRotationState(viewRotation, gridSize);

  // Rotated view of the city used by the renderer (identity when rotation is 0).
  // All drawing code works in view space; simulation keeps using world coords.
  const viewGrid = useMemo(
    () => roam ? worldGrid : buildViewGrid(worldGrid, gridSize, viewRotation),
    [roam, worldGrid, gridSize, viewRotation]
  );
  
  // PERF: Use latestStateRef for real-time grid access in animation loops
  // This avoids waiting for React state sync which is throttled for performance
  const m = useMessages();
  const gt = useGT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoverCanvasRef = useRef<HTMLCanvasElement>(null); // PERF: Separate canvas for hover/selection highlights
  const carsCanvasRef = useRef<HTMLCanvasElement>(null);
  const buildingsCanvasRef = useRef<HTMLCanvasElement>(null); // Buildings rendered on top of cars/trains
  const airCanvasRef = useRef<HTMLCanvasElement>(null); // Aircraft + fireworks rendered above buildings
  const lightingCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const renderPendingRef = useRef<number | null>(null); // PERF: Track pending render frame
  const lastMainRenderTimeRef = useRef<number>(0); // PERF: Throttle main renders at high speed
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const isPanningRef = useRef(false); // Ref for animation loop to check panning state
  const isPinchZoomingRef = useRef(false); // Ref for animation loop to check pinch zoom state
  const zoomRef = useRef(isMobile ? 0.6 : 1); // Ref for animation loop to check zoom level
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const panCandidateRef = useRef<{ startX: number; startY: number; gridX: number; gridY: number } | null>(null);
  // 右键拖动：平移视角；未拖动直接松开 = 取消当前工具；Shift+右键拖动 = 旋转视角
  const rightDragRef = useRef<{
    startX: number;
    startY: number;
    dragStartX: number;
    dragStartY: number;
    mode: 'pending' | 'pan' | 'rotate';
    lastRotateX: number;
    rotated: boolean;
  } | null>(null);
  // 滚轮缩放平滑动画：每帧向目标缩放值插值，并让鼠标下的世界坐标保持不动
  const wheelZoomRef = useRef<{
    currentZoom: number;
    currentOffset: { x: number; y: number };
    targetZoom: number;
    anchorWorldX: number;
    anchorWorldY: number;
    mouseX: number;
    mouseY: number;
    rafId: number | null;
  } | null>(null);
  const [hoveredTile, setHoveredTile] = useState<{ x: number; y: number } | null>(null);
  // 悬停已有建筑 300ms 后显示的信息卡（仅选择模式）
  const [hoveredBuilding, setHoveredBuilding] = useState<{
    x: number;
    y: number;
    type: BuildingType;
    screenX: number;
    screenY: number;
  } | null>(null);
  const pointerClientRef = useRef({ x: 0, y: 0 });
  const [hoveredIncident, setHoveredIncident] = useState<{
    x: number;
    y: number;
    type: 'fire' | 'crime';
    crimeType?: CrimeType;
    screenX: number;
    screenY: number;
  } | null>(null);
  const [zoom, setZoom] = useState(isMobile ? 0.6 : 1);
  const carsRef = useRef<Car[]>([]);
  const carIdRef = useRef(0);
  const carSpawnTimerRef = useRef(0);
  const busesRef = useRef<Bus[]>([]);
  const busIdRef = useRef(0);
  const busSpawnTimerRef = useRef(0);
  const emergencyVehiclesRef = useRef<EmergencyVehicle[]>([]);
  const emergencyVehicleIdRef = useRef(0);
  const emergencyDispatchTimerRef = useRef(0);
  const activeCrimeIncidentsRef = useRef<Map<string, CrimeIncident>>(new Map()); // Persistent crime incidents (含派警状态)
  const crimeSpawnTimerRef = useRef(0); // Timer for spawning new crime incidents
  
  // Pedestrian system refs
  const pedestriansRef = useRef<Pedestrian[]>([]);
  const pedestrianIdRef = useRef(0);
  const pedestrianSpawnTimerRef = useRef(0);
  
  // Touch gesture state for mobile
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const initialPinchDistanceRef = useRef<number | null>(null);
  const initialZoomRef = useRef<number>(zoom);
  const lastTouchCenterRef = useRef<{ x: number; y: number } | null>(null);
  
  // Airplane system refs
  const airplanesRef = useRef<Airplane[]>([]);
  const airplaneIdRef = useRef(0);
  const airplaneSpawnTimerRef = useRef(0);

  // Helicopter system refs
  const helicoptersRef = useRef<Helicopter[]>([]);
  const helicopterIdRef = useRef(0);
  const helicopterSpawnTimerRef = useRef(0);

  // Seaplane system refs
  const seaplanesRef = useRef<Seaplane[]>([]);
  const seaplaneIdRef = useRef(0);
  const seaplaneSpawnTimerRef = useRef(0);

  // Boat system refs
  const boatsRef = useRef<Boat[]>([]);
  const boatIdRef = useRef(0);
  const boatSpawnTimerRef = useRef(0);

  // Barge system refs (ocean cargo ships)
  const bargesRef = useRef<Barge[]>([]);
  const bargeIdRef = useRef(0);
  const bargeSpawnTimerRef = useRef(0);

  // Train system refs
  const trainsRef = useRef<Train[]>([]);
  const trainIdRef = useRef(0);
  const trainSpawnTimerRef = useRef(0);
  const hsrSpawnTimerRef = useRef(0);

  // Navigation light flash timer for planes/helicopters/boats at night
  const navLightFlashTimerRef = useRef(0);

  // Railroad crossing state
  const crossingFlashTimerRef = useRef(0);
  const crossingGateAnglesRef = useRef<Map<number, number>>(new Map()); // key = y * gridSize + x, value = angle (0=open, 90=closed)
  const crossingPositionsRef = useRef<{x: number, y: number}[]>([]); // Cached crossing positions for O(1) iteration

  // Firework system refs
  const fireworksRef = useRef<Firework[]>([]);
  const fireworkIdRef = useRef(0);
  const fireworkSpawnTimerRef = useRef(0);
  const fireworkShowActiveRef = useRef(false);
  const fireworkShowStartTimeRef = useRef(0);
  const fireworkLastHourRef = useRef(-1); // Track hour changes to detect night transitions

  // Factory smog system refs
  const factorySmogRef = useRef<FactorySmog[]>([]);
  const smogLastGridVersionRef = useRef(-1); // Track when to rebuild factory list

  // Construction site overlay (animated cranes / piling rigs / progress badges)
  const constructionSitesRef = useRef<ConstructionSite[]>([]);
  const constructionAnimTimeRef = useRef(0);
  const constructionLastScanRef = useRef(0);

  // Cloud system refs
  const cloudsRef = useRef<Cloud[]>([]);
  const cloudIdRef = useRef(0);
  const cloudSpawnTimerRef = useRef(0);

  // Non-motorized vehicle system refs (bicycles & e-bikes)
  const nonMotorizedVehiclesRef = useRef<NonMotorizedVehicle[]>([]);
  const nonMotorizedIdRef = useRef(0);
  const nonMotorizedSpawnTimerRef = useRef(0);

  // Traffic light system timer (cumulative time for cycling through states)
  const trafficLightTimerRef = useRef(0);

  // Performance: Cache expensive grid calculations
  const cachedRoadTileCountRef = useRef<{ count: number; gridVersion: number }>({ count: 0, gridVersion: -1 });
  const cachedPopulationRef = useRef<{ count: number; gridVersion: number }>({ count: 0, gridVersion: -1 });
  // PERF: Cache intersection status per-tile to avoid repeated getDirectionOptions() calls
  const cachedIntersectionMapRef = useRef<{ map: Map<number, boolean>; gridVersion: number }>({ map: new Map(), gridVersion: -1 });
  const gridVersionRef = useRef(0);
  
  // Performance: Cache road merge analysis (expensive calculation done per-road-tile)
  const roadAnalysisCacheRef = useRef<Map<number, ReturnType<typeof analyzeMergedRoad>>>(new Map());
  const roadAnalysisCacheVersionRef = useRef(-1);

  // PERF: Render queue arrays cached across frames to reduce GC pressure
  // These are cleared at the start of each render frame with .length = 0
  type BuildingDrawItem = { screenX: number; screenY: number; tile: Tile; depth: number };
  type OverlayDrawItem = { screenX: number; screenY: number; tile: Tile };
  const renderQueuesRef = useRef({
    buildingQueue: [] as BuildingDrawItem[],
    waterQueue: [] as BuildingDrawItem[],
    roadQueue: [] as BuildingDrawItem[],
    bridgeQueue: [] as BuildingDrawItem[],
    railQueue: [] as BuildingDrawItem[],
    baseTileQueue: [] as BuildingDrawItem[],
    landscapeQueue: [] as BuildingDrawItem[],
    overlayQueue: [] as OverlayDrawItem[],
  });

  const worldStateRef = useRef<WorldRenderState>({
    grid: worldGrid,
    gridSize,
    offset,
    zoom,
    speed,
    canvasSize: { width: 1200, height: 800 },
  });
  const [roadDrawDirection, setRoadDrawDirection] = useState<'h' | 'v' | null>(null);
  const placedRoadTilesRef = useRef<Set<string>>(new Set());
  const [preparedCity, setPreparedCity] = useState<string | null>(null);
  const imagesLoaded = isStateReady && preparedCity === state.id;
  const [paintedCity, setPaintedCity] = useState<string | null>(null);
  const loadingRef = useRef<HTMLDivElement>(null);
  // Counter to trigger re-renders when new images become available
  const [imageLoadVersion, setImageLoadVersion] = useState(0);
  // 停车场有车辆停好/驶离时触发建筑画布重绘（节流合并，避免每辆车都整屏重绘）
  const [parkingVersion, setParkingVersion] = useState(0);
  const [canvasSize, setCanvasSize] = useState({ width: 1200, height: 800 });
  const [viewportSize, setViewportSize] = useState({ width: 1200, height: 800 });
  const cancelWheelZoom = useCallback(() => {
    const animation = wheelZoomRef.current;
    if (animation?.rafId != null) cancelAnimationFrame(animation.rafId);
    wheelZoomRef.current = null;
  }, []);
  const openRoam = useCallback(() => {
    cancelWheelZoom();
    const target = cameraTarget(offset, zoom, viewportSize, gridSize, viewRotation);
    const bound = (v: number) => Math.min(gridSize - 1, Math.max(0, v));
    setRoam({ x: bound(target.x), y: bound(target.y), zoom, rotation: viewRotation });
    setHoveredTile(null);
    setHoveredBuilding(null);
    setHoveredIncident(null);
  }, [offset, zoom, viewportSize, gridSize, viewRotation, cancelWheelZoom]);

  const closeRoam = (target?: RoamCamera) => {
    if (target) {
      const nextZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, target.zoom));
      // The build view snaps to the nearest cardinal orientation around the same point.
      const turn = (target.rotation - viewRotation + 4) % 4;
      if (turn) onRotateView?.(turn === 3 ? -1 : 1);
      if (turn === 2) onRotateView?.(1);
      setZoom(nextZoom);
      // The projection effect applies the turn, including this change of focus.
      setOffset(centerOn(target, nextZoom, viewportSize, gridSize, viewRotation));
    }
    setRoam(null);
  };
  useEffect(() => {
    const keyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'v' || roam || e.altKey || e.ctrlKey || e.metaKey || e.repeat ||
          (e.target as HTMLElement)?.closest?.('input, textarea, [contenteditable="true"]') ||
          document.querySelector('[role="dialog"][data-state="open"]')) return;
      e.preventDefault();
      openRoam();
    };
    window.addEventListener('keydown', keyDown);
    return () => window.removeEventListener('keydown', keyDown);
  }, [openRoam, roam]);
  const [dragStartTile, setDragStartTile] = useState<{ x: number; y: number } | null>(null);
  const [dragEndTile, setDragEndTile] = useState<{ x: number; y: number } | null>(null);
  const [cityConnectionDialog, setCityConnectionDialog] = useState<{ direction: 'north' | 'south' | 'east' | 'west' } | null>(null);
  const keysPressedRef = useRef<Set<string>>(new Set());

  // Only zoning tools show the grid/rectangle selection visualization
  // Note: zone_water uses supportsDragPlace behavior (place on click/drag) instead of rectangle selection
  const showsDragGrid = ['zone_residential', 'zone_commercial', 'zone_industrial', 'zone_dezone'].includes(selectedTool);
  
  // Roads, bulldoze, and other tools support drag-to-place but don't show the grid
  const supportsDragPlace = selectedTool !== 'select';

  const PAN_DRAG_THRESHOLD = 6;

  // Picking works in world coordinates and needs no full-grid metadata.
  const findBuildingOrigin = useMemo(
    () => createBuildingOriginFinder(worldGrid, gridSize),
    [worldGrid, gridSize]
  );

  // View-space footprint size (width/height swap for 90°/270° views)
  const getViewBuildingSizeBound = useCallback(
    (type: BuildingType) => getViewBuildingSize(type, viewRotation),
    [viewRotation]
  );
  const getTileMetadata = useMemo(
    () => createTileMetadataLookup(roam ? null : viewGrid, gridSize, getViewBuildingSizeBound),
    [roam, viewGrid, gridSize, getViewBuildingSizeBound]
  );

  // Use extracted vehicle systems
  const vehicleSystemRefs: VehicleSystemRefs = {
    carsRef,
    carIdRef,
    carSpawnTimerRef,
    busesRef,
    busIdRef,
    busSpawnTimerRef,
    emergencyVehiclesRef,
    emergencyVehicleIdRef,
    emergencyDispatchTimerRef,
    activeCrimeIncidentsRef,
    crimeSpawnTimerRef,
    pedestriansRef,
    pedestrianIdRef,
    pedestrianSpawnTimerRef,
    trafficLightTimerRef,
    trainsRef,
  };

  const vehicleSystemState: VehicleSystemState = {
    worldStateRef,
    gridVersionRef,
    cachedRoadTileCountRef,
    cachedIntersectionMapRef,
    state: {
      services: state.services,
      stats: state.stats,
    },
    isMobile,
  };

  const {
    spawnRandomCar,
    spawnPedestrian,
    spawnCrimeIncidents,
    updateCrimeIncidents,
    dispatchEmergencyVehicle,
    updateEmergencyDispatch,
    updateEmergencyVehicles,
    updateCars,
    updateBuses,
    updatePedestrians,
    drawCars,
    drawBuses,
    drawPedestrians,
    drawRecreationPedestrians,
    drawEmergencyVehicles,
    drawIncidentIndicators,
  } = useVehicleSystems(vehicleSystemRefs, vehicleSystemState);

  // Non-motorized system (bicycles & e-bikes on bike lanes, slow streets and road shoulders)
  const nonMotorizedSystemRefs: NonMotorizedSystemRefs = {
    vehiclesRef: nonMotorizedVehiclesRef,
    idRef: nonMotorizedIdRef,
    spawnTimerRef: nonMotorizedSpawnTimerRef,
    trafficLightTimerRef,
    trainsRef,
  };
  const nonMotorizedSystemState: NonMotorizedSystemState = {
    worldStateRef,
    gridVersionRef,
    state: {
      stats: { population: state.stats.population },
    },
    isMobile,
  };
  const { updateNonMotorizedVehicles, drawNonMotorizedVehicles } = useNonMotorizedSystem(
    nonMotorizedSystemRefs,
    nonMotorizedSystemState
  );

  // Use extracted aircraft systems
  const aircraftSystemRefs: AircraftSystemRefs = {
    airplanesRef,
    airplaneIdRef,
    airplaneSpawnTimerRef,
    helicoptersRef,
    helicopterIdRef,
    helicopterSpawnTimerRef,
  };

  const aircraftSystemState: AircraftSystemState = {
    worldStateRef,
    gridVersionRef,
    cachedPopulationRef,
    isMobile,
  };

  const {
    updateAirplanes,
    updateHelicopters,
  } = useAircraftSystems(aircraftSystemRefs, aircraftSystemState);

  // Use extracted seaplane system
  const seaplaneSystemRefs: SeaplaneSystemRefs = {
    seaplanesRef,
    seaplaneIdRef,
    seaplaneSpawnTimerRef,
  };

  const seaplaneSystemState: SeaplaneSystemState = {
    worldStateRef,
    gridVersionRef,
    cachedPopulationRef,
    isMobile,
  };

  const {
    updateSeaplanes,
  } = useSeaplaneSystem(seaplaneSystemRefs, seaplaneSystemState);

  // Use extracted barge system
  const bargeSystemRefs: BargeSystemRefs = {
    bargesRef,
    bargeIdRef,
    bargeSpawnTimerRef,
  };

  const bargeSystemState: BargeSystemState = {
    worldStateRef,
    isMobile,
    visualHour,
    onBargeDelivery,
  };

  const {
    updateBarges,
    drawBarges,
  } = useBargeSystem(bargeSystemRefs, bargeSystemState);

  // Use extracted boat system
  const boatSystemRefs: BoatSystemRefs = {
    boatsRef,
    boatIdRef,
    boatSpawnTimerRef,
  };

  const boatSystemState: BoatSystemState = {
    worldStateRef,
    isMobile,
    visualHour,
  };

  const {
    updateBoats,
    drawBoats,
  } = useBoatSystem(boatSystemRefs, boatSystemState);

  // Use extracted effects systems (fireworks and smog)
  const effectsSystemRefs: EffectsSystemRefs = {
    fireworksRef,
    fireworkIdRef,
    fireworkSpawnTimerRef,
    fireworkShowActiveRef,
    fireworkShowStartTimeRef,
    fireworkLastHourRef,
    factorySmogRef,
    smogLastGridVersionRef,
    cloudsRef,
    cloudIdRef,
    cloudSpawnTimerRef,
  };

  const effectsSystemState: EffectsSystemState = {
    worldStateRef,
    gridVersionRef,
    isMobile,
  };

  const {
    updateFireworks,
    drawFireworks,
    updateSmog,
    drawSmog,
    updateClouds,
    drawClouds,
  } = useEffectsSystems(effectsSystemRefs, effectsSystemState);

  // Animated activity on buildings that are still under construction
  const { updateConstructionEffects, drawConstructionEffects } = useConstructionEffects(
    {
      sitesRef: constructionSitesRef,
      animTimeRef: constructionAnimTimeRef,
      lastScanRef: constructionLastScanRef,
    },
    { worldStateRef, isMobile }
  );
  
  // 停车场停放状态变化（车辆停好 / 驶离）→ 节流重绘，保证建筑层上的停放车辆及时刷新
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeParkingChanges(() => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        setParkingVersion((v) => v + 1);
      }, 300);
    });
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, []);

  // PERF: Sync worldStateRef from latestStateRef (real-time) instead of React state (throttled)
  // This runs on every animation frame via the render loop, not on React state changes
  useEffect(() => {
    // Initial sync from React state
    worldStateRef.current.grid = worldGrid;
    worldStateRef.current.gridSize = gridSize;
    gridVersionRef.current++;
    crossingPositionsRef.current = findRailroadCrossings(worldGrid, gridSize);
  }, [worldGrid, gridSize]);
  
  // PERF: Continuously sync from latestStateRef for real-time grid updates
  // This allows canvas to see simulation changes before React state syncs
  useEffect(() => {
    let animFrameId: number;
    let lastGridVersion = 0;
    
    const syncFromRef = () => {
      animFrameId = requestAnimationFrame(syncFromRef);
      
      // Only update if latestStateRef has newer data
      const latest = latestStateRef.current;
      if (latest && latest.grid !== worldStateRef.current.grid) {
        worldStateRef.current.grid = latest.grid;
        worldStateRef.current.gridSize = latest.gridSize;
        // Only recalculate crossings if grid actually changed
        const newVersion = gridVersionRef.current + 1;
        if (newVersion !== lastGridVersion) {
          lastGridVersion = newVersion;
          gridVersionRef.current = newVersion;
          crossingPositionsRef.current = findRailroadCrossings(latest.grid, latest.gridSize);
        }
      }
      // 停车状态每 tick 更新一次，交给停车场可视化同步占用率
      if (latest && latest.parking !== worldStateRef.current.parking) {
        worldStateRef.current.parking = latest.parking ?? null;
      }
    };
    
    animFrameId = requestAnimationFrame(syncFromRef);
    return () => cancelAnimationFrame(animFrameId);
  }, [latestStateRef]);

  useEffect(() => {
    worldStateRef.current.offset = offset;
  }, [offset]);

  useEffect(() => {
    worldStateRef.current.zoom = zoom;
  }, [zoom]);

  useEffect(() => {
    worldStateRef.current.speed = speed;
  }, [speed]);

  useEffect(() => {
    worldStateRef.current.canvasSize = canvasSize;
  }, [canvasSize]);

  // Clear all vehicles/entities when game version changes (new game, load state, etc.)
  useEffect(() => {
    // Clear parking visuals (parked cars live in a module-level runtime store)
    resetParkingVisuals();
    // Clear all vehicle refs
    carsRef.current = [];
    carIdRef.current = 0;
    carSpawnTimerRef.current = 0;
    emergencyVehiclesRef.current = [];
    emergencyVehicleIdRef.current = 0;
    emergencyDispatchTimerRef.current = 0;
    clearAllFireSuppression();
    clearCrimeOutcomes();
    activeCrimeIncidentsRef.current.clear();
    crimeSpawnTimerRef.current = 0;
    
    // Clear pedestrians
    pedestriansRef.current = [];
    pedestrianIdRef.current = 0;
    pedestrianSpawnTimerRef.current = 0;

    // Clear non-motorized vehicles
    nonMotorizedVehiclesRef.current = [];
    nonMotorizedIdRef.current = 0;
    nonMotorizedSpawnTimerRef.current = 0;
    
    // Clear aircraft
    airplanesRef.current = [];
    airplaneIdRef.current = 0;
    airplaneSpawnTimerRef.current = 0;
    helicoptersRef.current = [];
    helicopterIdRef.current = 0;
    helicopterSpawnTimerRef.current = 0;
    seaplanesRef.current = [];
    seaplaneIdRef.current = 0;
    seaplaneSpawnTimerRef.current = 0;

    // Clear boats
    boatsRef.current = [];
    boatIdRef.current = 0;
    boatSpawnTimerRef.current = 0;
    
    // Clear barges
    bargesRef.current = [];
    bargeIdRef.current = 0;
    bargeSpawnTimerRef.current = 0;
    
    // Clear trains
    trainsRef.current = [];
    trainIdRef.current = 0;
    trainSpawnTimerRef.current = 0;
    hsrSpawnTimerRef.current = 0;
    
    // Clear fireworks
    fireworksRef.current = [];
    fireworkIdRef.current = 0;
    fireworkSpawnTimerRef.current = 0;
    fireworkShowActiveRef.current = false;
    
    // Clear factory smog
    factorySmogRef.current = [];
    smogLastGridVersionRef.current = -1;
    
    // Clear clouds
    cloudsRef.current = [];
    cloudIdRef.current = 0;
    cloudSpawnTimerRef.current = 0;
    
    // Reset traffic light timer
    trafficLightTimerRef.current = 0;
  }, [gameVersion]);

  // Rotating or resizing should keep the same world location under the crosshair.
  // Game version also changes on undo, so only frame the town on first load / city switch.
  const projection = useRef<{ id: typeof state.id; rotation: ViewRotation; size: typeof viewportSize; gridSize: number } | null>(null);
  useLayoutEffect(() => {
    if (!isStateReady || !gridSize) return;
    const prev = projection.current;
    if (prev && prev.id === state.id && prev.rotation === viewRotation && prev.size === viewportSize && prev.gridSize === gridSize) return;
    projection.current = { id: state.id, rotation: viewRotation, size: viewportSize, gridSize };
    cancelWheelZoom();
    if (!prev || prev.id !== state.id) {
      // Commit the measured camera before paint, or the first frame flashes the edge of the map.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOffset(centerOn(cityFocus(worldGrid), zoom, viewportSize, gridSize, viewRotation));
      if (prev) setSelectedTile(null);
      return;
    }
    // City expansions add an equal margin on all four sides.
    const delta = (gridSize - prev.gridSize) / 2;
    if (delta && selectedTile) {
      const x = selectedTile.x + delta, y = selectedTile.y + delta;
      setSelectedTile(worldGrid[y]?.[x] ? { x, y } : null);
    }
    setOffset(old => {
      const { x, y } = cameraTarget(old, zoom, prev.size, prev.gridSize, prev.rotation);
      return centerOn({ x: x + delta, y: y + delta }, zoom, viewportSize, gridSize, viewRotation);
    });
  }, [isStateReady, state.id, worldGrid, zoom, gridSize, viewportSize, viewRotation, cancelWheelZoom, selectedTile, setSelectedTile]);

  // View rotation changed: invalidate view-dependent caches and drop animated
  // entities that store SCREEN-space positions (they respawn within seconds in
  // the new orientation). Grid-space entities (cars, pedestrians, trains) are
  // re-projected automatically by the rotation-aware coordinate helpers.
  const previousRotationRef = useRef(viewRotation);
  useEffect(() => {
    if (previousRotationRef.current === viewRotation) return;
    previousRotationRef.current = viewRotation;

    gridVersionRef.current++;
    roadAnalysisCacheVersionRef.current = -1;

    boatsRef.current = [];
    bargesRef.current = [];
    seaplanesRef.current = [];
    airplanesRef.current = [];
    helicoptersRef.current = [];
    fireworksRef.current = [];
    factorySmogRef.current = [];
    smogLastGridVersionRef.current = -1;
  }, [viewRotation]);

  // Sync isPanning state to ref for animation loop access
  useEffect(() => {
    isPanningRef.current = isPanning;
  }, [isPanning]);
  
  // Sync zoom state to ref for animation loop access
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // Notify parent of viewport changes for minimap
  useEffect(() => {
    onViewportChange?.({ offset, zoom, canvasSize: viewportSize });
  }, [offset, zoom, viewportSize, onViewportChange]);

  // Keyboard controls: WASD/arrows pan, +/- zoom, hold Space + drag pan, tap Space pause
  useEffect(() => {
    if (roam) return;
    const pressed = keysPressedRef.current;
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return !!el?.closest('input, textarea, select, [contenteditable="true"]');
    };
    const isDialogOpen = () => !!document.querySelector('[role="dialog"][data-state="open"]');

    // 以画布中心为锚点缩放，并限制在地图边界内
    const zoomByFactor = (factor: number) => {
      const { zoom: currentZoom, offset: currentOffset, gridSize: n } = worldStateRef.current;
      const cs = viewportSize;
      const newZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, currentZoom * factor));
      if (newZoom === currentZoom) return;

      const centerX = cs.width / 2;
      const centerY = cs.height / 2;
      const worldX = (centerX - currentOffset.x) / currentZoom;
      const worldY = (centerY - currentOffset.y) / currentZoom;

      const padding = 100;
      const mapLeft = -(n - 1) * TILE_WIDTH / 2;
      const mapRight = (n - 1) * TILE_WIDTH / 2;
      const mapTop = 0;
      const mapBottom = (n - 1) * TILE_HEIGHT;
      const minOffsetX = padding - mapRight * newZoom;
      const maxOffsetX = cs.width - padding - mapLeft * newZoom;
      const minOffsetY = padding - mapBottom * newZoom;
      const maxOffsetY = cs.height - padding - mapTop * newZoom;

      const nextX = Math.max(minOffsetX, Math.min(maxOffsetX, centerX - worldX * newZoom));
      const nextY = Math.max(minOffsetY, Math.min(maxOffsetY, centerY - worldY * newZoom));

      setOffset({ x: nextX, y: nextY });
      setZoom(newZoom);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || isDialogOpen()) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key)) {
        pressed.add(key);
        e.preventDefault();
      } else if (key === '+' || key === '=' || key === '-' || key === '_') {
        e.preventDefault();
        zoomByFactor(key === '+' || key === '=' ? 1.2 : 1 / 1.2);
      } else if (key === 'f' && isOrientedDecorType(latestStateRef.current.selectedTool)) {
        e.preventDefault();
        toggleOrientationRef.current();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      pressed.delete(key);
    };

    // 窗口失焦时清空按键状态，避免按键“卡住”
    const handleBlur = () => {
      pressed.clear();
    };

    let animationFrameId = 0;
    let lastTime = performance.now();

    const tick = (time: number) => {
      animationFrameId = requestAnimationFrame(tick);
      const delta = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;
      if (!pressed.size) return;

      let dx = 0;
      let dy = 0;
      if (pressed.has('w') || pressed.has('arrowup')) dy += KEY_PAN_SPEED * delta;
      if (pressed.has('s') || pressed.has('arrowdown')) dy -= KEY_PAN_SPEED * delta;
      if (pressed.has('a') || pressed.has('arrowleft')) dx += KEY_PAN_SPEED * delta;
      if (pressed.has('d') || pressed.has('arrowright')) dx -= KEY_PAN_SPEED * delta;

      if (dx !== 0 || dy !== 0) {
        const { zoom: currentZoom, gridSize: n } = worldStateRef.current;
        const cs = viewportSize;
        // Calculate bounds inline
        const padding = 100;
        const mapLeft = -(n - 1) * TILE_WIDTH / 2;
        const mapRight = (n - 1) * TILE_WIDTH / 2;
        const mapTop = 0;
        const mapBottom = (n - 1) * TILE_HEIGHT;
        const minOffsetX = padding - mapRight * currentZoom;
        const maxOffsetX = cs.width - padding - mapLeft * currentZoom;
        const minOffsetY = padding - mapBottom * currentZoom;
        const maxOffsetY = cs.height - padding - mapTop * currentZoom;
        
        setOffset(prev => ({
          x: Math.max(minOffsetX, Math.min(maxOffsetX, prev.x + dx)),
          y: Math.max(minOffsetY, Math.min(maxOffsetY, prev.y + dy)),
        }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    animationFrameId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      cancelAnimationFrame(animationFrameId);
      pressed.clear();
    };
  }, [roam, viewportSize, latestStateRef]);

  // Find marinas and piers (uses imported utility)
  const findMarinasAndPiersCallback = useCallback(() => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return findMarinasAndPiers(currentGrid, currentGridSize);
  }, []);

  // Find adjacent water tile (uses imported utility)
  const findAdjacentWaterTileCallback = useCallback((dockX: number, dockY: number) => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return findAdjacentWaterTile(currentGrid, currentGridSize, dockX, dockY);
  }, []);

  // Check if screen position is over water (uses imported utility)
  const isOverWaterCallback = useCallback((screenX: number, screenY: number): boolean => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return isOverWater(currentGrid, currentGridSize, screenX, screenY);
  }, []);

  // Generate tour waypoints (uses imported utility)
  const generateTourWaypointsCallback = useCallback((startTileX: number, startTileY: number): TourWaypoint[] => {
    const { grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    return generateTourWaypoints(currentGrid, currentGridSize, startTileX, startTileY);
  }, []);

  // Draw airplanes with contrails (uses extracted utility)
  const drawAirplanes = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    // Early exit if no airplanes
    if (!currentGrid || currentGridSize <= 0 || airplanesRef.current.length === 0) {
      return;
    }
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewBounds = {
      viewLeft: -currentOffset.x / currentZoom - 200,
      viewTop: -currentOffset.y / currentZoom - 200,
      viewRight: viewWidth - currentOffset.x / currentZoom + 200,
      viewBottom: viewHeight - currentOffset.y / currentZoom + 200,
    };
    
    // Use extracted utility function for drawing
    drawAirplanesUtil(ctx, airplanesRef.current, viewBounds, visualHour, navLightFlashTimerRef.current, isMobile);
    
    ctx.restore();
  }, [visualHour, isMobile]);

  // Draw helicopters with rotor wash (uses extracted utility)
  const drawHelicopters = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    
    // Early exit if no helicopters
    if (!currentGrid || currentGridSize <= 0 || helicoptersRef.current.length === 0) {
      return;
    }
    
    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);
    
    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewBounds = {
      viewLeft: -currentOffset.x / currentZoom - 100,
      viewTop: -currentOffset.y / currentZoom - 100,
      viewRight: viewWidth - currentOffset.x / currentZoom + 100,
      viewBottom: viewHeight - currentOffset.y / currentZoom + 100,
    };
    
    // Use extracted utility function for drawing
    drawHelicoptersUtil(ctx, helicoptersRef.current, viewBounds, visualHour, navLightFlashTimerRef.current, isMobile, currentZoom);
    
    ctx.restore();
  }, [visualHour, isMobile]);

  // Draw seaplanes with wakes and contrails (uses extracted utility)
  const drawSeaplanes = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize } = worldStateRef.current;
    const canvas = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;

    // Early exit if no seaplanes
    if (!currentGrid || currentGridSize <= 0 || seaplanesRef.current.length === 0) {
      return;
    }

    ctx.save();
    ctx.scale(dpr * currentZoom, dpr * currentZoom);
    ctx.translate(currentOffset.x / currentZoom, currentOffset.y / currentZoom);

    const viewWidth = canvas.width / (dpr * currentZoom);
    const viewHeight = canvas.height / (dpr * currentZoom);
    const viewBounds = {
      viewLeft: -currentOffset.x / currentZoom - 200,
      viewTop: -currentOffset.y / currentZoom - 200,
      viewRight: viewWidth - currentOffset.x / currentZoom + 200,
      viewBottom: viewHeight - currentOffset.y / currentZoom + 200,
    };

    // Use extracted utility function for drawing
    drawSeaplanesUtil(ctx, seaplanesRef.current, viewBounds, visualHour, navLightFlashTimerRef.current, isMobile);

    ctx.restore();
  }, [visualHour, isMobile]);

  // Boats are now handled by useBoatSystem hook (see above)

  // Update trains - spawn, move, and manage lifecycle
  const updateTrains = useCallback((delta: number) => {
    const { grid: currentGrid, gridSize: currentGridSize, speed: currentSpeed } = worldStateRef.current;

    if (!currentGrid || currentGridSize <= 0 || currentSpeed === 0) {
      return;
    }

    // 普速铁路与高铁专线各自独立成网：分别统计轨道格数、各自调度
    const railTileCount = countRailTiles(currentGrid, currentGridSize, 'standard');
    const hsrTileCount = countRailTiles(currentGrid, currentGridSize, 'high_speed');

    const speedMultiplier = currentSpeed === 1 ? 1 : currentSpeed === 2 ? 2 : 3;
    const spawnInterval = isMobile ? TRAIN_SPAWN_INTERVAL_MOBILE : TRAIN_SPAWN_INTERVAL;
    const hsrSpawnInterval = isMobile ? HSR_SPAWN_INTERVAL_MOBILE : HSR_SPAWN_INTERVAL;

    let classicCount = 0;
    let hsrCount = 0;
    for (const train of trainsRef.current) {
      if (train.type === 'high_speed') hsrCount++;
      else classicCount++;
    }

    // 普速列车调度（至少 MIN_RAIL_TILES_FOR_TRAINS 格普通轨道）
    trainSpawnTimerRef.current -= delta;
    if (trainSpawnTimerRef.current <= 0) {
      if (railTileCount >= MIN_RAIL_TILES_FOR_TRAINS) {
        const maxTrainsLimit = isMobile ? MAX_TRAINS_MOBILE : MAX_TRAINS;
        const trainsPerTile = isMobile ? TRAINS_PER_RAIL_TILES_MOBILE : TRAINS_PER_RAIL_TILES;
        const maxClassic = Math.min(maxTrainsLimit, Math.ceil(railTileCount / trainsPerTile));
        if (classicCount < maxClassic) {
          const newTrain = spawnTrain(currentGrid, currentGridSize, trainIdRef);
          if (newTrain) {
            trainsRef.current.push(newTrain);
            classicCount++;
          }
        }
      }
      trainSpawnTimerRef.current = spawnInterval;
    }

    // 高铁动车组调度：需要 2 座以上高铁站（中央火车总站）且站间有高铁轨道连通
    hsrSpawnTimerRef.current -= delta;
    if (hsrSpawnTimerRef.current <= 0) {
      if (hsrTileCount >= MIN_HSR_TRACK_TILES) {
        const maxHsrLimit = isMobile ? MAX_HSR_TRAINS_MOBILE : MAX_HSR_TRAINS;
        const maxHsr = Math.min(maxHsrLimit, Math.ceil(hsrTileCount / HSR_TRAINS_PER_TILES));
        if (hsrCount < maxHsr) {
          const emu = spawnHighSpeedTrain(currentGrid, currentGridSize, trainIdRef);
          if (emu) {
            trainsRef.current.push(emu);
            hsrCount++;
          }
        }
      }
      hsrSpawnTimerRef.current = hsrSpawnInterval;
    }

    // Update existing trains (pass all trains for collision detection)
    const allTrains = trainsRef.current;
    trainsRef.current = trainsRef.current.filter(train =>
      updateTrain(train, delta, speedMultiplier, currentGrid, currentGridSize, allTrains, isMobile)
    );
  }, [isMobile]);

  // Draw trains on the rail network
  const drawTrainsCallback = useCallback((ctx: CanvasRenderingContext2D) => {
    const { offset: currentOffset, zoom: currentZoom, grid: currentGrid, gridSize: currentGridSize, canvasSize: size } = worldStateRef.current;

    if (!currentGrid || currentGridSize <= 0 || trainsRef.current.length === 0) {
      return;
    }
    
    // Skip drawing trains when very zoomed out (for large map performance)
    if (currentZoom < TRAIN_MIN_ZOOM) {
      return;
    }

    drawTrains(ctx, trainsRef.current, currentOffset, currentZoom, size, currentGrid, currentGridSize, visualHour, isMobile);
  }, [visualHour, isMobile]);

  // Fireworks and smog are now handled by useEffectsSystems hook (see above)



  // 水面和飞机用原图。建筑只在透明图集可用后重绘，不为每次原图下载重画全城。
  useEffect(() => {
    // 预加载全部可选水面材质与两套飞机涂装，切换时即时可用
    Object.values(WATER_MATERIAL_PATHS).forEach((path) => loadImage(path).catch(console.error));
    loadImage(AIRPLANE_SPRITE_SRC).catch(console.error);
    loadImage(AIRPLANE_SPRITE_ALT_SRC).catch(console.error);
  }, []);

  useEffect(() => {
    if (!imagesLoaded) return;
    return onImageLoaded((src, filtered) => {
      if (filtered || (Object.values(WATER_MATERIAL_PATHS) as string[]).includes(src)) {
        setImageLoadVersion(v => v + 1);
      }
    });
  }, [imagesLoaded]);

  // 只等首屏可见建筑。摄像机和存档恢复后再取样，避免预加载默认空城或错误的旋转方向。
  useEffect(() => {
    if (!isStateReady || imagesLoaded) return;
    let active = true;
    const frame = requestAnimationFrame(() => {
      const paths = visibleSpritePaths(viewGrid, { ...viewportSize, offset, zoom }, viewRotation);
      void preloadMapSheets(paths).then(() => {
        if (active) setPreparedCity(state.id);
      });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [isStateReady, imagesLoaded, state.id, viewGrid, viewportSize, offset, zoom, viewRotation]);

  // 网络异常时仍可进城。单独计时，模拟更新和窗口缩放不会反复延长等待。
  useEffect(() => {
    if (!isStateReady || imagesLoaded) return;
    const timer = setTimeout(() => setPreparedCity(state.id), FIRST_FRAME_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isStateReady, imagesLoaded, state.id]);
  
  // Building helper functions moved to buildingHelpers.ts
  
  // Update canvas size on resize with high-DPI support
  // 同时监听容器尺寸变化（侧边栏折叠、窗口缩放等），保证画布始终铺满容器
  useEffect(() => {
    let lastWidth = -1;
    let lastHeight = -1;

    const updateSize = () => {
      if (containerRef.current && canvasRef.current) {
        const dpr = window.devicePixelRatio || 1;
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const nextWidth = Math.round(rect.width * dpr);
        const nextHeight = Math.round(rect.height * dpr);
        if (nextWidth === lastWidth && nextHeight === lastHeight) return;
        lastWidth = nextWidth;
        lastHeight = nextHeight;

        // Set display size
        canvasRef.current.style.width = `${rect.width}px`;
        canvasRef.current.style.height = `${rect.height}px`;
        if (hoverCanvasRef.current) {
          hoverCanvasRef.current.style.width = `${rect.width}px`;
          hoverCanvasRef.current.style.height = `${rect.height}px`;
        }
        if (carsCanvasRef.current) {
          carsCanvasRef.current.style.width = `${rect.width}px`;
          carsCanvasRef.current.style.height = `${rect.height}px`;
        }
        if (buildingsCanvasRef.current) {
          buildingsCanvasRef.current.style.width = `${rect.width}px`;
          buildingsCanvasRef.current.style.height = `${rect.height}px`;
        }
        if (airCanvasRef.current) {
          airCanvasRef.current.style.width = `${rect.width}px`;
          airCanvasRef.current.style.height = `${rect.height}px`;
        }
        if (lightingCanvasRef.current) {
          lightingCanvasRef.current.style.width = `${rect.width}px`;
          lightingCanvasRef.current.style.height = `${rect.height}px`;
        }
        
        // Camera offsets are in CSS pixels. The backing store alone is scaled for DPI.
        setViewportSize({ width: rect.width, height: rect.height });
        setCanvasSize({ width: nextWidth, height: nextHeight });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => updateSize())
      : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }
    return () => {
      window.removeEventListener('resize', updateSize);
      resizeObserver?.disconnect();
    };
  }, []);
  
  // Main render function - PERF: Uses requestAnimationFrame throttling to batch multiple state updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imagesLoaded || roam) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // PERF: Cancel any pending render to avoid duplicate work
    if (renderPendingRef.current !== null) {
      cancelAnimationFrame(renderPendingRef.current);
    }
    
    // PERF: Defer render to next animation frame - batches multiple state updates into one render
    renderPendingRef.current = requestAnimationFrame(() => {
      renderPendingRef.current = null;

      // VIEW-SPACE RENDERING:
      // The whole draw pass below runs against the rotated view grid, so every
      // tile/building/road/rail/overlay is positioned in view coordinates.
      const grid = viewGrid;
      // Building footprints swap width/height in 90°/270° views.
      const getBuildingSize = getViewBuildingSizeBound;
      
      // PERF: Throttle main renders at 3x speed to reduce dropped frames
      // At high speed, we can skip some renders since simulation ticks are frequent
      const currentSpeed = worldStateRef.current.speed;
      const now = performance.now();
      const timeSinceLastRender = now - lastMainRenderTimeRef.current;
      const minRenderInterval = currentSpeed === 3 ? 50 : 0; // Skip renders within 50ms at 3x speed
      
      if (timeSinceLastRender < minRenderInterval) {
        return; // Skip this render, next tick will trigger a new one
      }
      lastMainRenderTimeRef.current = now;
      
      const dpr = window.devicePixelRatio || 1;

      ctx.imageSmoothingEnabled = true;

      // PERF: Terrain cache is rebuilt only when the grid reference changes.
      // Terrain belongs to the land, so it is always built from WORLD coordinates.
      syncTerrain(worldGrid, gridSize);

      // Landscape backdrop replaces the flat gradient (sky, hills, haze, stars)
      drawLandscapeBackdrop(ctx, canvas.width, canvas.height, visualHour, offset, {
        gridSize,
        zoom,
        dpr,
      });

      ctx.save();
      // Scale for device pixel ratio first, then apply zoom
      ctx.scale(dpr * zoom, dpr * zoom);
      ctx.translate(offset.x / zoom, offset.y / zoom);
    
    // PERF: Use cached render queue arrays to avoid GC pressure
    // Clear arrays by setting length = 0 (much faster than recreating)
    const queues = renderQueuesRef.current;
    queues.buildingQueue.length = 0;
    queues.waterQueue.length = 0;
    queues.roadQueue.length = 0;
    queues.bridgeQueue.length = 0;
    queues.railQueue.length = 0;
    queues.baseTileQueue.length = 0;
    queues.landscapeQueue.length = 0;
    queues.overlayQueue.length = 0;

    const buildingQueue = queues.buildingQueue;
    const waterQueue = queues.waterQueue;
    const roadQueue = queues.roadQueue;
    const bridgeQueue = queues.bridgeQueue;
    const railQueue = queues.railQueue;
    const baseTileQueue = queues.baseTileQueue;
    const landscapeQueue = queues.landscapeQueue;
    const overlayQueue = queues.overlayQueue;
    
    // PERF: Insertion sort for nearly-sorted arrays (O(n) vs O(n log n) for .sort())
    // Since tiles are iterated in diagonal order, queues are already nearly sorted
    function insertionSortByDepth<T extends { depth: number }>(arr: T[]): void {
      for (let i = 1; i < arr.length; i++) {
        const current = arr[i];
        let j = i - 1;
        // Only move elements that are strictly greater (maintains stability)
        while (j >= 0 && arr[j].depth > current.depth) {
          arr[j + 1] = arr[j];
          j--;
        }
        arr[j + 1] = current;
      }
    }
    
    // Helper function to check if a tile has a road or bridge
    // 所有道路类型（含步行街）都视为路网的一部分；具体是否真正接上（并排经过 vs 收头/交叉）
    // 由 roadDrawing 里的 connectsToRoad 结合周围道路走向再判定。
    function hasRoad(gridX: number, gridY: number): boolean {
      if (gridX < 0 || gridX >= gridSize || gridY < 0 || gridY >= gridSize) return false;
      const type = grid[gridY][gridX].building.type;
      return isRoadType(type) || type === 'bridge' || isVehicleGateType(type) || isPedestrianGateType(type);
    }
    
    // Do not outline the outer edge, bridge spans or water underneath piers.
    function isLand(x: number, y: number) {
      const tile = grid[y]?.[x];
      if (!tile) return false;
      const type = tile.building.type;
      if (type === 'water' || type === 'bridge' || type === 'marina_docks_small' || type === 'pier_large') return false;
      if (type === 'empty') {
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            if (grid[y - dy]?.[x - dx]?.building.type === 'marina_docks_small') return false;
          }
        }
      }
      return true;
    }

    // Helper to get cached road merge analysis (invalidates when grid changes)
    function getCachedMergeInfo(gx: number, gy: number): ReturnType<typeof analyzeMergedRoad> {
      const currentVersion = gridVersionRef.current;
      if (roadAnalysisCacheVersionRef.current !== currentVersion) {
        roadAnalysisCacheRef.current.clear();
        roadAnalysisCacheVersionRef.current = currentVersion;
      }
      
      const key = gy * gridSize + gx;
      let info = roadAnalysisCacheRef.current.get(key);
      if (!info) {
        info = analyzeMergedRoad(grid, gridSize, gx, gy);
        roadAnalysisCacheRef.current.set(key, info);
      }
      return info;
    }

    // 门洞路面沿用通道两端相邻道路的材质，保证车道线与材质无缝贯通
    const getGateRoadSurface = (gx: number, gy: number): BuildingType => {
      const gateType = grid[gy]?.[gx]?.building?.type;
      const orient = grid[gy]?.[gx]?.building?.orientation;
      // 朝向是世界空间语义（0 = 通道沿世界 x 轴），网格是视图空间；
      // 视角奇数次 90° 旋转会交换两条轴，通道在视图里的轴向要跟着翻转。
      const alongX = (orient !== 1) !== (viewRotation % 2 === 1);
      const candidates: [number, number][] = alongX
        ? [[gx - 1, gy], [gx + 1, gy]]
        : [[gx, gy - 1], [gx, gy + 1]];
      // 人行门禁只继承慢行道铺装（步行街/自行车道/鹅卵石路），否则用步行街铺装
      if (isPedestrianGateType(gateType) && !isVehicleGateType(gateType)) {
        for (const [nx, ny] of candidates) {
          if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
          const t = grid[ny]?.[nx]?.building?.type;
          if (isRoadType(t) && isSlowRoadType(t)) return t;
        }
        return 'pedestrian_path';
      }
      for (const [nx, ny] of candidates) {
        if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
        const t = grid[ny]?.[nx]?.building?.type;
        if (isRoadType(t)) return t;
      }
      return 'road';
    };

    // Create road drawing options for the extracted drawRoad function
    const roadDrawingOptions: RoadDrawingOptions = {
      hasRoad,
      getMergeInfo: getCachedMergeInfo,
      isMobile,
      isPanning: isPanningRef.current,
      isPinchZooming: isPinchZoomingRef.current,
      trafficLightTimer: trafficLightTimerRef.current,
      getRoadTypeAt: (gx: number, gy: number) => {
        if (gx < 0 || gy < 0 || gx >= gridSize || gy >= gridSize) return null;
        const type = grid[gy]?.[gx]?.building?.type ?? null;
        // 门道作为路面通道参与道路衔接，材质沿通道轴继承相邻道路
        if (isVehicleGateType(type) || isPedestrianGateType(type)) return getGateRoadSurface(gx, gy);
        return type;
      },
      getOrientationAt: (gx: number, gy: number) => {
        if (gx < 0 || gy < 0 || gx >= gridSize || gy >= gridSize) return undefined;
        const orient = grid[gy]?.[gx]?.building?.orientation;
        if (orient === undefined) return undefined;
        // 世界朝向换算成视图朝向：视角奇数次 90° 旋转交换通道的两条轴
        return (viewRotation % 2 === 1 ? (orient === 0 ? 1 : 0) : orient) as 0 | 1;
      },
    };
    
    
    // Let a raised meadow meet a level planting bed without exposing a dark vertical seam.
    function lawnEdge(x: number, y: number, color: string) {
      if (x >= gridSize || y >= gridSize) return;
      const ground = getTileMetadata(x, y)?.groundMaterial;
      if (ground === 'planting' || ground === 'garden' || ground === 'grass' ||
          ground === 'soil' || ground === 'furniture') return color;
    }

    function traceTile(ctx: CanvasRenderingContext2D, x: number, y: number) {
      ctx.beginPath();
      ctx.moveTo(x + TILE_WIDTH / 2, y);
      ctx.lineTo(x + TILE_WIDTH, y + TILE_HEIGHT / 2);
      ctx.lineTo(x + TILE_WIDTH / 2, y + TILE_HEIGHT);
      ctx.lineTo(x, y + TILE_HEIGHT / 2);
      ctx.closePath();
    }

    // Draw isometric tile base
    function drawIsometricTile(ctx: CanvasRenderingContext2D, x: number, y: number, tile: Tile, highlight: boolean, currentZoom: number, skipGreenBase: boolean) {
      // Determine tile colors (top face and shading)
      let topColor = '#56764d'; // grass (muted, matches the natural terrain palette)
      let strokeColor = '#3d5638';

      // Terrain relief: natural tiles are lifted a few pixels above the base plane.
      // Developed tiles stay flat so sprites/vehicles remain perfectly aligned.
      const natural = isNaturalTile(tile);
      const lift = getElevationPx(tile.x, tile.y);
      const drawY = y - lift;

      const tileRenderMetadata = getTileMetadata(tile.x, tile.y);
      const isPark = tileRenderMetadata?.isPartOfParkBuilding || ALL_PARK_TYPES.has(tile.building.type);
      
      if (tile.building.type === 'water') {
        topColor = '#2b6a86';
        strokeColor = '#1f4457';
      } else if (tile.building.type === 'bridge') {
        topColor = '#46484c';
        strokeColor = '#333';
      } else if (isRoadType(tile.building.type)) {
        const roadMeta = ROAD_TYPE_META[tile.building.type];
        topColor = roadMeta.baseColor;
        strokeColor = roadMeta.baseStroke;
      } else if (isPark) {
        topColor = '#56764d';
        strokeColor = '#3d5638';
      } else if (natural) {
        // Deterministic natural color variation breaks up the flat green plane
        topColor = getNaturalGrassColor(tile.x, tile.y);
        strokeColor = '#3d5638';
      } else if (tile.zone === 'residential') {
        if (tile.building.type !== 'grass' && tile.building.type !== 'empty') {
          topColor = '#44704a';
        } else {
          topColor = '#3c6140';
        }
        strokeColor = '#7cae7f';
      } else if (tile.zone === 'commercial') {
        if (tile.building.type !== 'grass' && tile.building.type !== 'empty') {
          topColor = '#44637a';
        } else {
          topColor = '#3a5568';
        }
        strokeColor = '#7aa2c4';
      } else if (tile.zone === 'industrial') {
        if (tile.building.type !== 'grass' && tile.building.type !== 'empty') {
          topColor = '#77624a';
        } else {
          topColor = '#665440';
        }
        strokeColor = '#c9a35a';
      }
      
      // Skip drawing green base for tiles adjacent to water (will be drawn later over water)
      // Also skip bridge tiles - they will have water drawn underneath them in the road queue
      const shouldSkipDrawing = (skipGreenBase && (tile.building.type === 'grass' || tile.building.type === 'empty')) ||
                                tile.building.type === 'bridge';
      
      // Draw the isometric diamond (top face)
      if (!shouldSkipDrawing) {
        // Side faces first so the top face covers their inner seams
        if (lift > 0) drawTileSkirt(ctx, x, y, lift,
          lawnEdge(tile.x, tile.y + 1, topColor), lawnEdge(tile.x + 1, tile.y, topColor));

        ctx.fillStyle = topColor;
        traceTile(ctx, x, drawY);
        ctx.fill();

        // Hide seams in the meadow without losing the placement grid while building.
        if (natural && (selectedTool === 'select' || currentZoom < 0.6)) {
          ctx.strokeStyle = topColor;
          ctx.lineWidth = 1 / (dpr * currentZoom);
          ctx.stroke();
        } else if (currentZoom >= 0.6) {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }

        if (natural) {
          drawTerrainSpeckles(ctx, x, drawY, tile.x, tile.y, currentZoom);
        }

        // Draw zone border with dashed line (hide when zoomed out, only on grass/empty tiles - not on roads or buildings)
        if (tile.zone !== 'none' && 
            currentZoom >= 0.95 &&
            (tile.building.type === 'grass' || tile.building.type === 'empty')) {
          ctx.strokeStyle = tile.zone === 'residential' ? '#7cae7f' : 
                            tile.zone === 'commercial' ? '#7aa2c4' : '#c9a35a';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 2]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      
      // Highlight on hover/select (always draw, even if base was skipped)
      if (highlight) {
        // Draw a semi-transparent fill for better visibility
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        traceTile(ctx, x, drawY);
        ctx.fill();
        
        // Draw white border
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    
    // Draw building sprite
    function drawBuilding(ctx: CanvasRenderingContext2D, x: number, y: number, tile: Tile) {
      const buildingType = tile.building.type;
      const w = TILE_WIDTH;
      const h = TILE_HEIGHT;
      
      // Handle roads separately with adjacency
      if (isRoadType(buildingType)) {
        drawRoad(ctx, x, y, tile.x, tile.y, zoom, roadDrawingOptions, buildingType);
        return;
      }

      // 可通行门道的路面在道路队列绘制，门体精灵在建筑队列里按深度叠加绘制
      
      // Handle bridges with special rendering
      if (buildingType === 'bridge') {
        drawBridgeTile(ctx, x, y, tile.building, tile.x, tile.y, zoom);
        return;
      }
      
      if (buildingType === 'marina_docks_small' || buildingType === 'pier_large') {
        const { width, height } = getBuildingSize(buildingType);
        const footprint = [];
        for (let dx = 0; dx < width; dx++) {
          for (let dy = 0; dy < height; dy++) {
            const cell = grid[tile.y + dy]?.[tile.x + dx];
            if (cell) footprint.push({ tile: cell, ...viewGridToScreen(cell.x, cell.y, 0, 0) });
          }
        }
        drawWaterSurface(ctx, footprint, () => false, getCachedImage(getActiveWaterPath()), sceneHour, zoom);
      }

      // 围栏/围墙：程序化绘制，按四邻连接自动拼接（直段、转角、丁字口、十字口、端头、独立柱）
      if (isFenceType(buildingType)) {
        // 公园大门左右两格由三格宽画作自带的花坛/绿篱侧翼覆盖，围墙不再叠画
        if (isParkGateWingTile(grid, gridSize, tile.x, tile.y, viewRotation)) return;
        const fenceConnections = computeFenceConnections(grid, gridSize, tile.x, tile.y, viewRotation);
        const gateClips = computeFenceGateClips(grid, gridSize, tile.x, tile.y, fenceConnections);
        drawFenceTile(ctx, x, y, buildingType, fenceConnections, { detail: zoom >= 0.45, gateClips });
        return;
      }

      // Check if this building type has a sprite anywhere in the active pack
      // (main sheet, parks, stations, services, infrastructure, variants, decor sheets)
      // 每栋建筑按自己的风格包取图（缺省原版）
      const activePack = getBuildingStylePack(tile.building.style);
      const hasTileSprite = hasBuildingSprite(buildingType, activePack);
      
      if (hasTileSprite) {
        // ===== TILE RENDERER PATH =====
        // Handles both single-tile and multi-tile buildings using extracted sprite utilities

        // Check if building is under construction (constructionProgress < 100)
        const isUnderConstruction = tile.building.constructionProgress !== undefined &&
                                     tile.building.constructionProgress < 100;

        // Construction has two phases:
        // Phase 1 (0-40%): Foundation/dirt plot phase - just show a dirt mound
        // Phase 2 (40-100%): Construction scaffolding phase - show construction sprite
        const constructionProgress = tile.building.constructionProgress ?? 100;
        const isFoundationPhase = isUnderConstruction && constructionProgress < 40;

        // If in foundation phase, draw the foundation plot and skip sprite rendering
        if (isFoundationPhase) {
          // Get building size to handle multi-tile foundations
          const buildingSize = getBuildingSize(buildingType);

          // For multi-tile buildings, we only draw the foundation from the origin tile
          if (buildingSize.width > 1 || buildingSize.height > 1) {
            // Draw foundation plots for each tile in the footprint
            for (let dy = 0; dy < buildingSize.height; dy++) {
              for (let dx = 0; dx < buildingSize.width; dx++) {
                const plotX = x + (dx - dy) * (w / 2);
                const plotY = y + (dx + dy) * (h / 2);
                drawFoundationPlot(ctx, plotX, plotY, w, h, zoom);
              }
            }
          } else {
            // Single-tile building - just draw one foundation
            drawFoundationPlot(ctx, x, y, w, h, zoom);
          }
          return;
        }

        // 旋转后多格建筑会迁移到新的占地起点，选图仍需使用原来的世界起点。
        const { width, height } = getBuildingSize(buildingType);
        const world = viewToWorldOrigin(tile.x, tile.y, width, height, gridSize, viewRotation);
        if (!drawBuildingSprite(ctx, tile.building, world, x, y, activePack, viewRotation, getTileMetadata(tile.x, tile.y))) {
          // Sprite sheet not loaded yet - draw placeholder building
          drawPlaceholderBuilding(ctx, x, y, buildingType, w, h);
        } else if (isParkingBuildingType(buildingType) && !isUnderConstruction && !tile.building.abandoned) {
          // 已建成的停车场：在精灵之上绘制真实停放的车辆（与建筑同一深度层）
          drawParkedCarsOnLot(ctx, world.x, world.y, x, y, tile.x, tile.y, gridSize, viewRotation, zoom);
        }
      }
      
      // Draw fire effect
      if (tile.building.onFire) {
        const fireX = x + w / 2;
        const fireY = y - 10;
        
        ctx.fillStyle = 'rgba(255, 100, 0, 0.5)';
        ctx.beginPath();
        ctx.ellipse(fireX, fireY, 18, 25, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = 'rgba(255, 200, 0, 0.8)';
        ctx.beginPath();
        ctx.ellipse(fireX, fireY + 5, 10, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = 'rgba(255, 255, 200, 0.9)';
        ctx.beginPath();
        ctx.ellipse(fireX, fireY + 8, 5, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    
    // Drag selection rectangle in VIEW coordinates (90° rotations keep it axis-aligned)
    let dragViewMinX = 0;
    let dragViewMaxX = -1;
    let dragViewMinY = 0;
    let dragViewMaxY = -1;
    if (showsDragGrid && dragStartTile && dragEndTile) {
      const a = worldToView(dragStartTile.x, dragStartTile.y, gridSize, viewRotation);
      const b = worldToView(dragEndTile.x, dragEndTile.y, gridSize, viewRotation);
      dragViewMinX = Math.min(a.x, b.x);
      dragViewMaxX = Math.max(a.x, b.x);
      dragViewMinY = Math.min(a.y, b.y);
      dragViewMaxY = Math.max(a.y, b.y);
    }

    // Draw tiles in isometric order (back to front)
    forEachVisibleTile(grid, { width: canvas.width / dpr, height: canvas.height / dpr, offset, zoom },
      (tile, x, y, screenX, screenY) => {
        
        // PERF: Hover and selection highlights are now rendered on a separate canvas layer
        // Only keep drag rect and subway station highlights in main render (these change infrequently)
        
        // Check if tile is in drag selection rectangle (only show for zoning tools)
        const isInDragRect = showsDragGrid && dragStartTile && dragEndTile &&
          x >= dragViewMinX && x <= dragViewMaxX &&
          y >= dragViewMinY && y <= dragViewMaxY;

        // PERF: Use pre-computed tile metadata (O(1) lookup instead of expensive per-tile calculations)
        const tileMetadata = getTileMetadata(x, y);
        const needsGreyBase = tileMetadata?.needsGreyBase ?? false;
        const needsGreenBaseOverWater = tileMetadata?.needsGreenBaseOverWater ?? false;
        const needsGreenBaseForPark = tileMetadata?.needsGreenBaseForPark ?? false;
        
        // 地表按完整占地绘制一次，避免先画的区划线或灰色接缝从透明部分透出。
        const landscaped = tileMetadata && tileMetadata.groundMaterial !== 'standard';
        const isSubwayStationHighlight = overlayMode === 'subway' && tile.building.type === 'subway_station';
        if (!landscaped) {
          drawIsometricTile(ctx, screenX, screenY, tile, !!(isInDragRect || isSubwayStationHighlight), zoom, needsGreenBaseOverWater || needsGreenBaseForPark);
        }
        
        // 门道格本身铺路面（roadQueue Pass 1），不能再叠灰色建筑地基，否则会盖住沥青与车道线
        if (needsGreyBase && !isVehicleGateType(tile.building.type) && !isPedestrianGateType(tile.building.type)) {
          baseTileQueue.push({ screenX, screenY, tile, depth: x + y });
        }
        
        if (landscaped || needsGreenBaseOverWater || needsGreenBaseForPark) {
          landscapeQueue.push({ screenX, screenY, tile, depth: x + y });
        }
        
        // Separate water tiles into their own queue (drawn after base tiles, below other buildings)
        if (tile.building.type === 'water') {
          const size = getBuildingSize(tile.building.type);
          const depth = x + y + size.width + size.height - 2;
          waterQueue.push({ screenX, screenY, tile, depth });
        }
        // Roads and gate passages go to their own queue (drawn above water)
        else if (isRoadType(tile.building.type) || isVehicleGateType(tile.building.type) || isPedestrianGateType(tile.building.type)) {
          const depth = x + y;
          roadQueue.push({ screenX, screenY, tile, depth });
          // 门道本体也放入建筑队列按深度绘制，保证与周边建筑遮挡关系正确
          if (isVehicleGateType(tile.building.type) || isPedestrianGateType(tile.building.type)) {
            const size = getBuildingSize(tile.building.type);
            buildingQueue.push({ screenX, screenY, tile, depth: x + y + size.width + size.height - 2 });
          }
        }
        // Bridges go to a separate queue (drawn after roads to cover centerlines)
        else if (tile.building.type === 'bridge') {
          const depth = x + y;
          bridgeQueue.push({ screenX, screenY, tile, depth });
        }
        // Rail tiles - drawn after roads, above water
        else if (tile.building.type === 'rail') {
          const depth = x + y;
          railQueue.push({ screenX, screenY, tile, depth });
        }
        // Other buildings go to regular building queue
        else {
          const isBuilding = tile.building.type !== 'grass' && tile.building.type !== 'empty';
          if (isBuilding) {
            const size = getBuildingSize(tile.building.type);
            const depth = x + y + size.width + size.height - 2;
            buildingQueue.push({ screenX, screenY, tile, depth });
          }
        }
        
        // For subway overlay, show ALL non-water tiles (valid placement areas + existing subway)
        // For other overlays, show buildings only
        const showOverlay =
          overlayMode !== 'none' &&
          (overlayMode === 'subway'
            ? tile.building.type !== 'water'  // For subway mode, show all non-water tiles
            : overlayMode === 'transit'
              ? (tile.building.type === 'rail' || tile.building.type === 'bus_stop' ||
                 tile.building.type === 'bus_terminal' || tile.building.type === 'grand_rail_terminal' ||
                 (tile.building.type === 'bridge' && tile.building.bridgeTrackType === 'hsr'))
              : overlayMode === 'traffic'
                ? (isRoadType(tile.building.type) || tile.building.type === 'bridge')
                : overlayMode === 'landValue' || overlayMode === 'noise' || overlayMode === 'accessibility'
                  ? tile.building.type !== 'water'
                  : (tile.building.type !== 'grass' &&
                     tile.building.type !== 'water' &&
                     !isRoadType(tile.building.type)));
        if (showOverlay) {
          overlayQueue.push({ screenX, screenY, tile });
        }
      });
    
    // Paint the lake as one continuous surface, including the spans below bridges.
    for (const bridge of bridgeQueue) waterQueue.push(bridge);
    drawWaterSurface(ctx, waterQueue, isLand, getCachedImage(getActiveWaterPath()), sceneHour, zoom);

    // PERF: Pre-compute tile dimensions once outside loops
    const tileWidth = TILE_WIDTH;
    const tileHeight = TILE_HEIGHT;
    const halfTileWidth = tileWidth / 2;
    const halfTileHeight = tileHeight / 2;
    
    // 入队时已按对角线递增。先补岸边、绿地和铺装，再投影，最后铺道路和桥面。
    for (const { tile, screenX, screenY } of landscapeQueue) {
      const meta = getTileMetadata(tile.x, tile.y);
      const naturalBank = isNaturalTile(tile);
      if (meta && (meta.groundMaterial !== 'standard' || naturalBank)) {
        const world = viewToWorld(tile.x, tile.y, gridSize, viewRotation);
        drawLotGround(ctx, screenX, screenY, tile, naturalBank ? 'grass' : meta.groundMaterial,
          meta.groundEdges, world.x, world.y, zoom);
        if (naturalBank && selectedTool !== 'select' && zoom >= 0.6) {
          traceTile(ctx, screenX, screenY);
          ctx.strokeStyle = GRASS_STROKE;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      } else {
        drawGreenBaseTile(ctx, screenX, screenY, tile, selectedTool === 'select' && tile.zone === 'none' ? 0 : zoom);
      }
    }
    drawTerrainShadows(ctx, buildingQueue, sceneHour, zoom, isMobile);
    
    // Draw roads (above water, needs full redraw including base tile)
    insertionSortByDepth(roadQueue);
    // Pass 1: 先铺完所有道路地块的底图，避免按深度逐个绘制时后一块的底图
    // 擦掉前一块延伸过界的路面，导致彩色路面在接缝处出现缺口。
    for (let i = 0; i < roadQueue.length; i++) {
      const { tile, screenX, screenY } = roadQueue[i];
      // Draw road base tile first (use the road type's own base colour so
      // grass-side roads like bike lanes / dirt roads have no dark border)
      const gateSurface = (isVehicleGateType(tile.building.type) || isPedestrianGateType(tile.building.type))
        ? getGateRoadSurface(tile.x, tile.y)
        : null;
      const roadMeta = isRoadType(tile.building.type)
        ? ROAD_TYPE_META[tile.building.type]
        : gateSurface && isRoadType(gateSurface)
          ? ROAD_TYPE_META[gateSurface]
          : null;
      ctx.fillStyle = roadMeta?.baseColor ?? '#46484c';
      ctx.beginPath();
      ctx.moveTo(screenX + halfTileWidth, screenY);
      ctx.lineTo(screenX + tileWidth, screenY + halfTileHeight);
      ctx.lineTo(screenX + halfTileWidth, screenY + tileHeight);
      ctx.lineTo(screenX, screenY + halfTileHeight);
      ctx.closePath();
      ctx.fill();
    }
    // Pass 2: 再绘制路面本体（各 drawRoad 内部会裁剪到自身地块范围）
    // PERF: Use for loop instead of forEach
    for (let i = 0; i < roadQueue.length; i++) {
      const { tile, screenX, screenY } = roadQueue[i];

      // 门道格铺路面（门体精灵在建筑队列按深度叠加）
      if (isVehicleGateType(tile.building.type) || isPedestrianGateType(tile.building.type)) {
        drawRoad(ctx, screenX, screenY, tile.x, tile.y, zoom, roadDrawingOptions, getGateRoadSurface(tile.x, tile.y));
      } else {
        // Draw road markings and sidewalks
        drawBuilding(ctx, screenX, screenY, tile);
      }
      
      // If this road has a rail overlay, draw just the rail tracks (ties and rails, no ballast)
      // Crossing signals/gates are drawn later (after rail tiles) to avoid z-order issues
      if (tile.hasRailOverlay) {
        drawRailTracksOnly(ctx, screenX, screenY, tile.x, tile.y, grid, gridSize, zoom);
      }
    }
    
    // Draw bridges AFTER roads to ensure bridge decks cover road centerlines
    insertionSortByDepth(bridgeQueue);
    for (let i = 0; i < bridgeQueue.length; i++) {
      const { tile, screenX, screenY } = bridgeQueue[i];
      
      // Draw bridge structure
      drawBuilding(ctx, screenX, screenY, tile);
    }
    
    // Draw rail tracks (above water, similar to roads)
    insertionSortByDepth(railQueue);
    // PERF: Use for loop instead of forEach
    for (let i = 0; i < railQueue.length; i++) {
      const { tile, screenX, screenY } = railQueue[i];
      const isHsr = tile.building.railGrade === 'high_speed';

      // Base diamond: gravel bed for classic rail, concrete apron for high-speed slab track
      ctx.fillStyle = isHsr ? '#8f96a0' : '#5B6345';
      ctx.beginPath();
      ctx.moveTo(screenX + halfTileWidth, screenY);
      ctx.lineTo(screenX + tileWidth, screenY + halfTileHeight);
      ctx.lineTo(screenX + halfTileWidth, screenY + tileHeight);
      ctx.lineTo(screenX, screenY + halfTileHeight);
      ctx.closePath();
      ctx.fill();

      // Draw edge shading for depth
      ctx.strokeStyle = isHsr ? '#6f7782' : '#4B5335';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(screenX + halfTileWidth, screenY + tileHeight);
      ctx.lineTo(screenX, screenY + halfTileHeight);
      ctx.lineTo(screenX + halfTileWidth, screenY);
      ctx.stroke();

      // Draw the rail tracks (network-specific style)
      if (isHsr) {
        drawHighSpeedRailTrack(ctx, screenX, screenY, tile.x, tile.y, grid, gridSize, zoom);
      } else {
        drawRailTrack(ctx, screenX, screenY, tile.x, tile.y, grid, gridSize, zoom);
      }
    }
    
    // Draw gray building base tiles (after rail, before crossings)
    insertionSortByDepth(baseTileQueue);
    // PERF: Use for loop instead of forEach
    for (let i = 0; i < baseTileQueue.length; i++) {
      const { tile, screenX, screenY } = baseTileQueue[i];
      drawGreyBaseTile(ctx, screenX, screenY, tile, zoom);
    }
    
    // Draw suspension bridge towers AGAIN on main canvas after base tiles
    // Draw suspension bridge FRONT towers on main canvas after base tiles
    // Only the front tower is drawn here (back tower was drawn before deck in drawBridgeTile)
    for (let i = 0; i < bridgeQueue.length; i++) {
      const { tile, screenX, screenY } = bridgeQueue[i];
      if (tile.building.bridgeType === 'suspension') {
        drawSuspensionBridgeTowers(ctx, screenX, screenY, tile.building, zoom);
      }
    }
    
    // Draw railroad crossing signals and gates AFTER base tiles to ensure they appear on top
    // PERF: Build a Set of crossing keys for O(1) lookup instead of calling isRailroadCrossing
    const crossingKeySet = new Set<number>();
    const cachedCrossings = crossingPositionsRef.current;
    for (let i = 0; i < cachedCrossings.length; i++) {
      const { x, y } = cachedCrossings[i];
      // Crossings are stored in WORLD coords; key the set by VIEW position
      const v = worldToView(x, y, gridSize, viewRotation);
      crossingKeySet.add(v.y * gridSize + v.x);
    }
    
    // PERF: Pre-compute constants used in loop
    const currentTrains = trainsRef.current;
    const currentFlashTimer = crossingFlashTimerRef.current;
    const gateAnglesMap = crossingGateAnglesRef.current;
    
    // Only iterate roads with rail overlay that are crossings
    // PERF: Use for loop instead of forEach
    for (let i = 0; i < roadQueue.length; i++) {
      const { tile, screenX, screenY } = roadQueue[i];
      if (tile.hasRailOverlay) {
        // PERF: Use numeric key and Set lookup instead of isRailroadCrossing call
        const viewCrossingKey = tile.y * gridSize + tile.x;
        if (crossingKeySet.has(viewCrossingKey)) {
          // Gate angles and train state live in WORLD coordinates
          const tileWorld = viewToWorld(tile.x, tile.y, gridSize, viewRotation);
          const crossingKey = tileWorld.y * gridSize + tileWorld.x;
          const gateAngle = gateAnglesMap.get(crossingKey) ?? 0;
          const crossingState = getCrossingStateForTile(currentTrains, tileWorld.x, tileWorld.y);
          const isActive = crossingState !== 'open';
          
          drawRailroadCrossing(
            ctx,
            screenX,
            screenY,
            tile.x,
            tile.y,
            grid,
            gridSize,
            zoom,
            currentFlashTimer,
            gateAngle,
            isActive
          );
        }
      }
    }
    
    // Render buildings on the buildings canvas (on top of cars/trains)
    const buildingsCanvas = buildingsCanvasRef.current;
    if (buildingsCanvas) {
      // The JSX width/height already track the DPI-scaled size. Assigning them here
      // would discard the backing buffer on every redraw.
      const buildingsCtx = buildingsCanvas.getContext('2d');
      if (buildingsCtx) {
        // Clear buildings canvas
        buildingsCtx.setTransform(1, 0, 0, 1, 0, 0);
        buildingsCtx.clearRect(0, 0, buildingsCanvas.width, buildingsCanvas.height);
        
        // Apply same transform as main canvas
        buildingsCtx.scale(dpr, dpr);
        buildingsCtx.translate(offset.x, offset.y);
        buildingsCtx.scale(zoom, zoom);
        
        // Filter large sprite sheets when downsampling, keeping native pixel edges at close zoom.
        buildingsCtx.imageSmoothingEnabled = zoom * dpr < 2;
        buildingsCtx.imageSmoothingQuality = 'medium';
        
        // Draw buildings on the buildings canvas
        // PERF: Use for loop instead of forEach
        for (let i = 0; i < buildingQueue.length; i++) {
          const { tile, screenX, screenY } = buildingQueue[i];
          drawBuilding(buildingsCtx, screenX, screenY, tile);
        }
        
        // Draw suspension bridge towers ON TOP of buildings
        // These need to appear above nearby buildings for proper visual layering
        for (let i = 0; i < bridgeQueue.length; i++) {
          const { tile, screenX, screenY } = bridgeQueue[i];
          if (tile.building.bridgeType === 'suspension') {
            drawSuspensionBridgeTowers(buildingsCtx, screenX, screenY, tile.building, zoom);
          }
        }
        
        // Draw suspension bridge cables ON TOP of towers
        for (let i = 0; i < bridgeQueue.length; i++) {
          const { tile, screenX, screenY } = bridgeQueue[i];
          if (tile.building.bridgeType === 'suspension') {
            drawSuspensionBridgeOverlay(buildingsCtx, screenX, screenY, tile.building, zoom);
          }
        }
        
        // NOTE: Recreation pedestrians are now drawn in the animation loop on the air canvas
        // so their animations are smooth (the buildings canvas only updates when grid changes)
        
        // Draw overlays on the buildings canvas so they appear ON TOP of buildings
        // (The buildings canvas is layered above the main canvas, so overlays must be drawn here)
        // PERF: Use for loop instead of forEach
        for (let i = 0; i < overlayQueue.length; i++) {
          const { tile, screenX, screenY } = overlayQueue[i];
          // Get service coverage for this tile (service maps are WORLD indexed)
          const overlayWorld = viewToWorld(tile.x, tile.y, gridSize, viewRotation);
          const coverage = {
            fire: state.services.fire[overlayWorld.y][overlayWorld.x],
            police: state.services.police[overlayWorld.y][overlayWorld.x],
            health: state.services.health[overlayWorld.y][overlayWorld.x],
            education: state.services.education[overlayWorld.y][overlayWorld.x],
          };
          
          const fillStyle = getOverlayFillStyle(overlayMode, tile, coverage);
          // Only draw if there's actually a color to show
          if (fillStyle !== 'rgba(0, 0, 0, 0)') {
            buildingsCtx.fillStyle = fillStyle;
            buildingsCtx.beginPath();
            buildingsCtx.moveTo(screenX + halfTileWidth, screenY);
            buildingsCtx.lineTo(screenX + tileWidth, screenY + halfTileHeight);
            buildingsCtx.lineTo(screenX + halfTileWidth, screenY + tileHeight);
            buildingsCtx.lineTo(screenX, screenY + halfTileHeight);
            buildingsCtx.closePath();
            buildingsCtx.fill();
          }
        }

        // 「线路」图层：公交环线着色折线 + 站牌/车场标记（世界坐标 → 视图 → 屏幕）
        if (overlayMode === 'transit') {
          const busLines = planBusLines(worldGrid, gridSize);
          if (busLines.length > 0) {
            const tileCenter = (wx: number, wy: number) => {
              const v = worldToView(wx, wy, gridSize, viewRotation);
              const s = viewGridToScreen(v.x, v.y, 0, 0);
              return { x: s.screenX + halfTileWidth, y: s.screenY + halfTileHeight };
            };
            buildingsCtx.lineJoin = 'round';
            buildingsCtx.lineCap = 'round';
            for (const line of busLines) {
              // 环线折线：沿道路逐格连接中心点
              buildingsCtx.beginPath();
              for (let i = 0; i < line.path.length; i++) {
                const c = tileCenter(line.path[i].x, line.path[i].y);
                if (i === 0) buildingsCtx.moveTo(c.x, c.y);
                else buildingsCtx.lineTo(c.x, c.y);
              }
              buildingsCtx.strokeStyle = line.color;
              buildingsCtx.lineWidth = 4 / zoom;
              buildingsCtx.stroke();
              // 停靠站牌：线路色圆点 + 白边
              for (const stop of line.stops) {
                const c = tileCenter(stop.x, stop.y);
                buildingsCtx.beginPath();
                buildingsCtx.arc(c.x, c.y, 5.5 / zoom, 0, Math.PI * 2);
                buildingsCtx.fillStyle = line.color;
                buildingsCtx.fill();
                buildingsCtx.lineWidth = 1.6 / zoom;
                buildingsCtx.strokeStyle = '#ffffff';
                buildingsCtx.stroke();
              }
              // 车场（2×2 公交总站）：占地中心绘制白边方块
              const base = tileCenter(line.depot.x, line.depot.y);
              const dcx = base.x;
              const dcy = base.y + halfTileHeight;
              const r = 6.5 / zoom;
              buildingsCtx.fillStyle = line.color;
              buildingsCtx.strokeStyle = '#ffffff';
              buildingsCtx.lineWidth = 1.6 / zoom;
              buildingsCtx.beginPath();
              buildingsCtx.rect(dcx - r, dcy - r, r * 2, r * 2);
              buildingsCtx.fill();
              buildingsCtx.stroke();
            }

            // 综合换乘枢纽：车场 ↔ 轨道站虚线连接 + 「换」字徽标
            const hubs = findInterchangeHubs(worldGrid, gridSize, busLines);
            for (const hub of hubs) {
              const depotBase = tileCenter(hub.depot.x, hub.depot.y);
              const depotPt = { x: depotBase.x, y: depotBase.y + halfTileHeight };
              for (const st of hub.stations) {
                const stBase = tileCenter(st.x, st.y);
                const stPt = { x: stBase.x, y: stBase.y + (st.kind === 'metro' ? 0 : halfTileHeight) };
                // 同台换乘虚线连接
                buildingsCtx.setLineDash([4 / zoom, 3 / zoom]);
                buildingsCtx.strokeStyle = '#f59e0b';
                buildingsCtx.lineWidth = 2 / zoom;
                buildingsCtx.beginPath();
                buildingsCtx.moveTo(depotPt.x, depotPt.y);
                buildingsCtx.lineTo(stPt.x, stPt.y);
                buildingsCtx.stroke();
                buildingsCtx.setLineDash([]);
                // 「换」徽标
                const mx = (depotPt.x + stPt.x) / 2;
                const my = (depotPt.y + stPt.y) / 2;
                const br = 8.5 / zoom;
                buildingsCtx.beginPath();
                buildingsCtx.arc(mx, my, br, 0, Math.PI * 2);
                buildingsCtx.fillStyle = '#f59e0b';
                buildingsCtx.fill();
                buildingsCtx.lineWidth = 1.8 / zoom;
                buildingsCtx.strokeStyle = '#ffffff';
                buildingsCtx.stroke();
                buildingsCtx.fillStyle = '#ffffff';
                buildingsCtx.font = `bold ${Math.round(10.5 / zoom)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
                buildingsCtx.textAlign = 'center';
                buildingsCtx.textBaseline = 'middle';
                buildingsCtx.fillText('换', mx, my + 0.5);
              }
            }
          }
        }
        
        // Draw service radius circles and building highlights for the active overlay
        if (overlayMode !== 'none' && overlayMode !== 'subway' && OVERLAY_TO_BUILDING_TYPES[overlayMode].length > 0) {
          const serviceBuildingTypes = OVERLAY_TO_BUILDING_TYPES[overlayMode];
          const circleColor = OVERLAY_CIRCLE_COLORS[overlayMode];
          const circleFillColor = OVERLAY_CIRCLE_FILL_COLORS[overlayMode];
          const highlightColor = OVERLAY_HIGHLIGHT_COLORS[overlayMode];
          
          // Find all service buildings of this type and draw their radii
          for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
              const tile = grid[y][x];
              if (!serviceBuildingTypes.includes(tile.building.type)) continue;
              
              // Skip buildings under construction
              if (tile.building.constructionProgress !== undefined && tile.building.constructionProgress < 100) continue;
              
              // Skip abandoned buildings (they don't provide coverage in simulation)
              if (tile.building.abandoned) continue;
              
              // Get service config for this building type
              const config = SERVICE_CONFIG[tile.building.type as keyof typeof SERVICE_CONFIG];
              if (!config || !('range' in config)) continue;
              
              // Calculate effective range based on building level (linear increase per level)
              // Level 1: 100%, Level 2: 120%, Level 3: 140%, Level 4: 160%, Level 5: 180%
              const baseRange = config.range;
              const effectiveRange = baseRange * (1 + (tile.building.level - 1) * SERVICE_RANGE_INCREASE_PER_LEVEL);
              const range = Math.floor(effectiveRange);
              
              // NOTE: For multi-tile service buildings (e.g. 2x2 hospital, 3x3 university),
              // coverage is computed from the building's anchor tile (top-left of footprint)
              // in the simulation. We center the radius on that same tile to keep the
              // overlay consistent with actual service coverage.
              const { screenX: bldgScreenX, screenY: bldgScreenY } = viewGridToScreen(x, y, 0, 0);
              const centerX = bldgScreenX + halfTileWidth;
              const centerY = bldgScreenY + halfTileHeight;
              
              // Draw isometric ellipse for the radius
              // In isometric view, a circle becomes an ellipse
              // The radius in tiles needs to be converted to screen pixels
              const radiusX = range * halfTileWidth;
              const radiusY = range * halfTileHeight;
              
              buildingsCtx.strokeStyle = circleColor;
              buildingsCtx.lineWidth = 2 / zoom; // Keep line width consistent at different zoom levels
              buildingsCtx.beginPath();
              buildingsCtx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
              buildingsCtx.stroke();
              
              // Draw a subtle filled ellipse for better visibility
              buildingsCtx.fillStyle = circleFillColor;
              buildingsCtx.fill();
              
              // Draw highlight glow around the service building
              buildingsCtx.strokeStyle = highlightColor;
              buildingsCtx.lineWidth = 3 / zoom;
              buildingsCtx.beginPath();
              buildingsCtx.moveTo(bldgScreenX + halfTileWidth, bldgScreenY);
              buildingsCtx.lineTo(bldgScreenX + tileWidth, bldgScreenY + halfTileHeight);
              buildingsCtx.lineTo(bldgScreenX + halfTileWidth, bldgScreenY + tileHeight);
              buildingsCtx.lineTo(bldgScreenX, bldgScreenY + halfTileHeight);
              buildingsCtx.closePath();
              buildingsCtx.stroke();
              
              // Draw a dot at the building center
              buildingsCtx.fillStyle = highlightColor;
              buildingsCtx.beginPath();
              buildingsCtx.arc(centerX, centerY, 4 / zoom, 0, Math.PI * 2);
              buildingsCtx.fill();
            }
          }
        }
        
        buildingsCtx.setTransform(1, 0, 0, 1, 0, 0);
      }
    }
    
    // Draw water body names (after everything else so they're on top)
    if (waterBodies && waterBodies.length > 0) {
      ctx.save();
      ctx.font = `${Math.max(10, 12 / zoom)}px sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.lineWidth = 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      // Use same viewport calculation as main rendering (accounting for DPR)
      const viewWidth = canvasSize.width / (dpr * zoom);
      const viewHeight = canvasSize.height / (dpr * zoom);
      const viewLeft = -offset.x / zoom - TILE_WIDTH;
      const viewTop = -offset.y / zoom - TILE_HEIGHT * 2;
      const viewRight = viewWidth - offset.x / zoom + TILE_WIDTH;
      const viewBottom = viewHeight - offset.y / zoom + TILE_HEIGHT * 2;
      
      for (const waterBody of waterBodies) {
        if (waterBody.tiles.length === 0) continue;
        
        // Convert grid coordinates to screen coordinates (context is already translated)
        const { screenX, screenY } = gridToScreen(waterBody.centerX, waterBody.centerY, 0, 0);
        
        // Only draw if visible on screen (with some padding for text)
        if (screenX >= viewLeft - 100 && screenX <= viewRight + 100 &&
            screenY >= viewTop - 50 && screenY <= viewBottom + 50) {
          // Draw text with outline for better visibility, centered on tile
          ctx.strokeText(waterBody.name, screenX + TILE_WIDTH / 2, screenY + TILE_HEIGHT / 2);
          ctx.fillText(waterBody.name, screenX + TILE_WIDTH / 2, screenY + TILE_HEIGHT / 2);
        }
      }
      
      ctx.restore();
    }

    // Atmospheric edge fog: dissolves the map border into the horizon colour
    drawAtmosphericFog(ctx, gridSize, visualHour, zoom);

    ctx.restore();
    if (loadingRef.current) setPaintedCity(state.id);
    }); // End requestAnimationFrame callback
    
    // PERF: Cleanup - cancel pending render on unmount or deps change
    return () => {
      if (renderPendingRef.current !== null) {
        cancelAnimationFrame(renderPendingRef.current);
        renderPendingRef.current = null;
      }
    };
  // PERF: hoveredTile and selectedTile removed from deps - now rendered on separate hover canvas layer
  }, [worldGrid, viewGrid, viewRotation, gridSize, offset, zoom, overlayMode, imagesLoaded, imageLoadVersion, parkingVersion, canvasSize, dragStartTile, dragEndTile, state.id, state.services, currentStyle, waterBodies, getTileMetadata, getViewBuildingSizeBound, showsDragGrid, selectedTool, isMobile, visualHour, sceneHour, roam]);
  
  // PERF: Lightweight hover/selection overlay - renders ONLY tile highlights
  // This runs frequently (on mouse move) but is extremely fast since it only draws simple shapes
  useEffect(() => {
    const canvas = hoverCanvasRef.current;
    if (!canvas || roam) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const dpr = window.devicePixelRatio || 1;
    
    // Clear the hover canvas
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Apply transform (same as main canvas)
    ctx.scale(dpr, dpr);
    ctx.translate(offset.x, offset.y);
    ctx.scale(zoom, zoom);
    
    // Helper to draw highlight diamond (follows terrain relief)
    const drawHighlight = (
      screenX: number,
      screenY: number,
      color: string = 'rgba(255, 255, 255, 0.25)',
      strokeColor: string = '#ffffff',
      gridX?: number,
      gridY?: number
    ) => {
      const w = TILE_WIDTH;
      const h = TILE_HEIGHT;
      // gridX/gridY are WORLD coords; terrain relief is looked up in VIEW space
      const lift = (() => {
        if (gridX === undefined || gridY === undefined) return 0;
        const v = worldToView(gridX, gridY, gridSize, viewRotation);
        return hasRelief(v.x, v.y) ? getElevationPx(v.x, v.y) : 0;
      })();
      const dy = screenY - lift;

      // Draw semi-transparent fill
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(screenX + w / 2, dy);
      ctx.lineTo(screenX + w, dy + h / 2);
      ctx.lineTo(screenX + w / 2, dy + h);
      ctx.lineTo(screenX, dy + h / 2);
      ctx.closePath();
      ctx.fill();
      
      // Draw border
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    };
    
    // Draw hovered tile highlight + building ghost preview
    if (hoveredTile && hoveredTile.x >= 0 && hoveredTile.x < gridSize && hoveredTile.y >= 0 && hoveredTile.y < gridSize) {
      // Check if selectedTool is a building type (not a non-building tool)
      const nonBuildingTools: Tool[] = ['select', 'bulldoze', 'rail', 'hsr', 'subway', 'tree', 'zone_residential', 'zone_commercial', 'zone_industrial', 'zone_dezone', 'zone_water', 'zone_land'];
      const isBuildingTool = selectedTool && !isRoadTool(selectedTool) && !nonBuildingTools.includes(selectedTool);

      if (isBuildingTool) {
        const buildingType = selectedTool as BuildingType;
        const buildingSize = getBuildingSize(buildingType);
        const toolCost = TOOL_INFO[selectedTool]?.cost ?? 0;
        const affordable = toolCost <= 0 || state.stats.money >= toolCost;

        // 近似合法性：footprint 全在地图内，且不是水面 / 已有建筑 / 多格建筑占位格
        let footprintValid = affordable;
        const isSingleTileBuilding = buildingSize.width === 1 && buildingSize.height === 1;
        for (let dx = 0; dx < buildingSize.width; dx++) {
          for (let dy = 0; dy < buildingSize.height; dy++) {
            const tx = hoveredTile.x + dx;
            const ty = hoveredTile.y + dy;
            const tile = worldGrid[ty]?.[tx];
            if (!tile) {
              footprintValid = false;
              continue;
            }
            const t = tile.building.type;
            const isOpen = isSingleTileBuilding
              ? t === 'grass' || t === 'tree' || t === 'rail' || isRoadType(t)
              : t === 'grass' || t === 'tree';
            if (!isOpen) footprintValid = false;
          }
        }

        const fillColor = footprintValid ? 'rgba(34, 197, 94, 0.32)' : 'rgba(239, 68, 68, 0.32)';
        const strokeColor = footprintValid ? '#22c55e' : '#ef4444';

        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (let dx = 0; dx < buildingSize.width; dx++) {
          for (let dy = 0; dy < buildingSize.height; dy++) {
            const tx = hoveredTile.x + dx;
            const ty = hoveredTile.y + dy;
            if (tx >= 0 && tx < gridSize && ty >= 0 && ty < gridSize) {
              const { screenX, screenY } = gridToScreen(tx, ty, 0, 0);
              // 建成后整片占地都会整平，预览地基也应在同一平面上。
              drawHighlight(screenX, screenY, fillColor, strokeColor);
              minX = Math.min(minX, screenX);
              maxX = Math.max(maxX, screenX + TILE_WIDTH);
              minY = Math.min(minY, screenY);
              maxY = Math.max(maxY, screenY + TILE_HEIGHT);
            }
          }
        }

        // 真实建筑精灵半透明预览（精灵图还没加载出来时退回等距体块示意）
        const drawGhostSprite = (): boolean => {
          const activePack = currentStyle;
          if (!hasBuildingSprite(buildingType, activePack)) return false;
          const viewPos = worldToViewOrigin(
            hoveredTile.x, hoveredTile.y, buildingSize.width, buildingSize.height, gridSize, viewRotation
          );
          const { screenX, screenY } = viewGridToScreen(viewPos.x, viewPos.y, 0, 0);
          const { width, height } = getViewBuildingSize(buildingType, viewRotation);
          // 与正式建筑的地块元数据一致，公园不根据道路改变朝向。
          const road = ALL_PARK_TYPES.has(buildingType) ? null
            : getRoadAdjacency(viewGrid, viewPos.x, viewPos.y, width, height, gridSize);
          // 预览朝向与正式落位一致：自动模式按周围道路走向推断，放下去之前就能看出门洞是否对准道路。
          const ghostOrientation = placementOrientation ?? (isOrientedDecorType(buildingType)
            ? inferGateOrientation(worldGrid, hoveredTile.x, hoveredTile.y, gridSize)
            : undefined);
          const ghostBuilding = {
            type: buildingType,
            level: 1,
            constructionProgress: 100,
            abandoned: false,
            style: activePack.id,
            orientation: ghostOrientation,
          };
          ctx.save();
          ctx.globalAlpha = footprintValid ? 0.62 : 0.28;
          const drawn = drawBuildingSprite(ctx, ghostBuilding, hoveredTile, screenX, screenY, activePack, viewRotation, road && {
            hasAdjacentRoad: road.hasRoad, shouldFlipForRoad: road.shouldFlip,
          });
          ctx.restore();
          return drawn;
        };
        // 围栏/围墙幽灵：直接用同一套绘制逻辑半透明画出（含与现有围栏/门道的自动衔接）
        const drawGhostFence = (): boolean => {
          if (!isFenceType(buildingType)) return false;
          const viewPos = worldToView(hoveredTile.x, hoveredTile.y, gridSize, viewRotation);
          const ghostConn = computeFenceConnections(viewGrid, gridSize, viewPos.x, viewPos.y, viewRotation);
          const ghostGateClips = computeFenceGateClips(viewGrid, gridSize, viewPos.x, viewPos.y, ghostConn);
          const origin = gridToScreen(hoveredTile.x, hoveredTile.y, 0, 0);
          ctx.save();
          ctx.globalAlpha = footprintValid ? 0.78 : 0.32;
          drawFenceTile(ctx, origin.screenX, origin.screenY, buildingType, ghostConn, { detail: zoom >= 0.45, gateClips: ghostGateClips });
          ctx.restore();
          return true;
        };
        const spriteDrawn = Number.isFinite(minX) ? (drawGhostFence() || drawGhostSprite()) : false;

        // 等距"体块"幽灵预览（精灵图不可用时的占位）+ 费用气泡
        if (Number.isFinite(minX)) {
          const cx = (minX + maxX) / 2;
          const cy = (minY + maxY) / 2;
          const halfW = (maxX - minX) / 2;
          const halfH = (maxY - minY) / 2;
          const prismH = 16 + 8 * Math.max(buildingSize.width, buildingSize.height);

          if (!spriteDrawn) {
          ctx.save();
          // 左侧面
          ctx.beginPath();
          ctx.moveTo(cx - halfW, cy - prismH);
          ctx.lineTo(cx, cy + halfH - prismH);
          ctx.lineTo(cx, cy + halfH);
          ctx.lineTo(cx - halfW, cy);
          ctx.closePath();
          ctx.fillStyle = footprintValid ? 'rgba(56, 189, 148, 0.26)' : 'rgba(239, 68, 68, 0.24)';
          ctx.fill();
          // 右侧面
          ctx.beginPath();
          ctx.moveTo(cx, cy + halfH - prismH);
          ctx.lineTo(cx + halfW, cy - prismH);
          ctx.lineTo(cx + halfW, cy);
          ctx.lineTo(cx, cy + halfH);
          ctx.closePath();
          ctx.fillStyle = footprintValid ? 'rgba(56, 189, 148, 0.16)' : 'rgba(239, 68, 68, 0.15)';
          ctx.fill();
          // 顶面
          ctx.beginPath();
          ctx.moveTo(cx, cy - halfH - prismH);
          ctx.lineTo(cx + halfW, cy - prismH);
          ctx.lineTo(cx, cy + halfH - prismH);
          ctx.lineTo(cx - halfW, cy - prismH);
          ctx.closePath();
          ctx.fillStyle = footprintValid ? 'rgba(255, 255, 255, 0.30)' : 'rgba(248, 113, 113, 0.30)';
          ctx.fill();
          ctx.strokeStyle = footprintValid ? 'rgba(255, 255, 255, 0.85)' : 'rgba(254, 202, 202, 0.9)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          // 底部两条棱线
          ctx.beginPath();
          ctx.moveTo(cx - halfW, cy - halfH);
          ctx.lineTo(cx, cy + halfH);
          ctx.lineTo(cx + halfW, cy - halfH);
          ctx.stroke();
          ctx.restore();
          }

          // 费用气泡（屏幕像素坐标绘制，避免随缩放变小）
          const label = !affordable ? '资金不足' : toolCost > 0 ? `-$${toolCost.toLocaleString()}` : '';
          if (label) {
            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const bubbleX = offset.x + cx * zoom;
            const bubbleY = offset.y + (cy - halfH - prismH) * zoom - 10;
            ctx.font = '600 12px ui-sans-serif, system-ui, sans-serif';
            const textW = ctx.measureText(label).width;
            const bw = textW + 14;
            const bh = 20;
            const bx = bubbleX - bw / 2;
            const by = bubbleY - bh;
            ctx.fillStyle = footprintValid && affordable ? 'rgba(6, 78, 59, 0.94)' : 'rgba(127, 29, 29, 0.94)';
            ctx.beginPath();
            const r = 6;
            ctx.moveTo(bx + r, by);
            ctx.lineTo(bx + bw - r, by);
            ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
            ctx.lineTo(bx + bw, by + bh - r);
            ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
            ctx.lineTo(bx + r, by + bh);
            ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
            ctx.lineTo(bx, by + r);
            ctx.quadraticCurveTo(bx, by, bx + r, by);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, bubbleX, by + bh / 2 + 0.5);
            ctx.restore();
          }
        }
      } else {
        // Single tile highlight for non-building tools
        const { screenX, screenY } = gridToScreen(hoveredTile.x, hoveredTile.y, 0, 0);
        drawHighlight(screenX, screenY, undefined, undefined, hoveredTile.x, hoveredTile.y);
      }
    }
    
    // Draw selected tile highlight (including multi-tile buildings)
    if (selectedTile && selectedTile.x >= 0 && selectedTile.x < gridSize && selectedTile.y >= 0 && selectedTile.y < gridSize) {
      const selectedOrigin = worldGrid[selectedTile.y]?.[selectedTile.x];
      if (selectedOrigin) {
        const selectedSize = getBuildingSize(selectedOrigin.building.type);
        // Draw highlight for each tile in the building footprint
        for (let dx = 0; dx < selectedSize.width; dx++) {
          for (let dy = 0; dy < selectedSize.height; dy++) {
            const tx = selectedTile.x + dx;
            const ty = selectedTile.y + dy;
            if (tx >= 0 && tx < gridSize && ty >= 0 && ty < gridSize) {
              const { screenX, screenY } = gridToScreen(tx, ty, 0, 0);
              drawHighlight(screenX, screenY, 'rgba(100, 200, 255, 0.3)', '#60a5fa', tx, ty);
            }
          }
        }
      }
    }
    
    // Draw road/rail/subway drag preview with bridge validity indication
    if (isDragging && isLinearTrackTool(selectedTool) && dragStartTile && dragEndTile) {
      // Use the same straight-line path that is placed during the drag / committed on mouse up
      const pathTiles = buildStraightPath(dragStartTile, dragEndTile, roadDrawDirection)
        .filter(p => p.x >= 0 && p.x < gridSize && p.y >= 0 && p.y < gridSize);

      const isWaterAt = (p: { x: number; y: number }) => worldGrid[p.y]?.[p.x]?.building.type === 'water';
      const isSubway = selectedTool === 'subway';

      // Analyze the path for bridge validity
      // A valid bridge: water tiles bounded by land/road on both ends of the path
      // An invalid partial crossing: water tiles that don't form a complete bridge
      const analyzePathForBridges = () => {
        const result: Map<string, 'valid' | 'invalid' | 'land'> = new Map();

        // Check the grid tile just outside the path at an endpoint (if it exists)
        const hasLandOutsidePath = (edge: { x: number; y: number }, neighborInPath: { x: number; y: number } | undefined) => {
          if (!neighborInPath) return false;
          // Direction pointing away from the path
          const checkX = edge.x + (edge.x - neighborInPath.x);
          const checkY = edge.y + (edge.y - neighborInPath.y);
          if (checkX < 0 || checkY < 0 || checkX >= gridSize || checkY >= gridSize) return false;
          return worldGrid[checkY][checkX].building.type !== 'water';
        };

        // Find water segments along the ordered path and check if they're valid bridges
        let i = 0;
        while (i < pathTiles.length) {
          const tile = pathTiles[i];

          if (!isWaterAt(tile)) {
            // Land tile
            result.set(`${tile.x},${tile.y}`, 'land');
            i++;
            continue;
          }

          // Found water - find the extent of this water segment
          const waterStart = i;
          while (i < pathTiles.length && isWaterAt(pathTiles[i])) {
            i++;
          }
          const waterEnd = i - 1;
          const waterLength = waterEnd - waterStart + 1;

          // Check if this water segment is bounded by land on both sides
          const hasLandBefore = waterStart > 0 && !isWaterAt(pathTiles[waterStart - 1]);
          const hasLandAfter = waterEnd < pathTiles.length - 1 && !isWaterAt(pathTiles[waterEnd + 1]);

          // Also check existing land/road adjacent to the start/end of the path
          let hasExistingLandBefore = false;
          let hasExistingLandAfter = false;

          if (waterStart === 0 && pathTiles.length > 1) {
            hasExistingLandBefore = hasLandOutsidePath(pathTiles[0], pathTiles[1]);
          }
          if (waterEnd === pathTiles.length - 1 && pathTiles.length > 1) {
            hasExistingLandAfter = hasLandOutsidePath(pathTiles[pathTiles.length - 1], pathTiles[pathTiles.length - 2]);
          }

          const isValidBridge = !isSubway &&
                                (hasLandBefore || hasExistingLandBefore) &&
                                (hasLandAfter || hasExistingLandAfter) &&
                                waterLength <= 10; // Max bridge span（高铁跨水生成带桥墩的高架桥）

          // Mark all water tiles in this segment
          for (let j = waterStart; j <= waterEnd; j++) {
            const waterTile = pathTiles[j];
            result.set(`${waterTile.x},${waterTile.y}`, isValidBridge ? 'valid' : 'invalid');
          }
        }

        return result;
      };

      const bridgeAnalysis = analyzePathForBridges();

      // Draw preview for each tile in the path
      for (const tile of pathTiles) {
        const { screenX, screenY } = gridToScreen(tile.x, tile.y, 0, 0);
        const key = `${tile.x},${tile.y}`;
        const status = bridgeAnalysis.get(key) || 'land';

        if (status === 'valid') {
          // Valid bridge - show blue/cyan placeholder
          drawHighlight(screenX, screenY, 'rgba(59, 130, 246, 0.5)', '#3b82f6');
        } else if (status === 'invalid') {
          // Invalid water crossing - show red
          drawHighlight(screenX, screenY, 'rgba(239, 68, 68, 0.5)', '#ef4444');
        } else {
          // 已有其他类型的道路：不覆盖原路面，新道路会在此处与其连通
          const existingType = worldGrid[tile.y]?.[tile.x]?.building.type;
          const isExistingOtherRoad = isRoadTool(selectedTool) && isRoadType(existingType) && existingType !== selectedTool;
          if (isExistingOtherRoad) {
            drawHighlight(screenX, screenY, 'rgba(34, 197, 94, 0.35)', '#22c55e');
          } else {
            // Land tiles are committed on mouse up - show planned path
            drawHighlight(screenX, screenY, 'rgba(255, 255, 255, 0.35)', '#ffffff');
          }
        }
      }
    }
    
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, [hoveredTile, selectedTile, selectedTool, offset, zoom, gridSize, worldGrid, viewGrid, isDragging, dragStartTile, dragEndTile, roadDrawDirection, viewRotation, state.stats.money, currentStyle, imageLoadVersion, placementOrientation, roam]);

  // 悬停已有建筑 300ms 后显示轻量信息卡（仅选择模式、非拖动时）
  useEffect(() => {
    if (isMobile || selectedTool !== 'select' || !hoveredTile || isDragging || isPanning) return;
    const tile = worldGrid[hoveredTile.y]?.[hoveredTile.x];
    const type = tile?.building.type;
    if (!tile || !type) return;
    if (type === 'grass' || type === 'water' || type === 'empty' || type === 'tree' || type === 'rail' || isRoadType(type)) return;
    const timer = window.setTimeout(() => {
      setHoveredBuilding({
        x: hoveredTile.x,
        y: hoveredTile.y,
        type,
        screenX: pointerClientRef.current.x,
        screenY: pointerClientRef.current.y,
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [hoveredTile, selectedTool, worldGrid, isDragging, isPanning, isMobile]);
  
  // Animate decorative car traffic AND emergency vehicles on top of the base canvas
  useEffect(() => {
    const canvas = carsCanvasRef.current;
    const airCanvas = airCanvasRef.current;
    if (!canvas || !airCanvas) return;
    const ctx = canvas.getContext('2d');
    const airCtx = airCanvas.getContext('2d');
    if (!ctx || !airCtx) return;
    
    ctx.imageSmoothingEnabled = false;
    airCtx.imageSmoothingEnabled = false;
    
    const clearAirCanvas = () => {
      airCtx.setTransform(1, 0, 0, 1, 0, 0);
      airCtx.clearRect(0, 0, airCanvas.width, airCanvas.height);
    };
    
    let animationFrameId: number;
    let lastTime = performance.now();
    let lastRenderTime = 0;
    
    // Target 30fps on mobile (33ms per frame), 60fps on desktop (16ms per frame)
    const targetFrameTime = isMobile ? 33 : 16;
    
    const render = (time: number) => {
      animationFrameId = requestAnimationFrame(render);
      
      // Frame rate limiting for mobile - skip frames to maintain target FPS
      const timeSinceLastRender = time - lastRenderTime;
      if (isMobile && timeSinceLastRender < targetFrameTime) {
        return; // Skip this frame on mobile to reduce CPU load
      }
      
      const delta = Math.min((time - lastTime) / 1000, 0.3);
      lastTime = time;
      lastRenderTime = time;
      
      // PERF: Skip ALL vehicle/entity updates during mobile panning/zooming (not just drawing)
      // This provides a massive performance boost for big cities on mobile
      const skipMobileUpdates = isMobile && (isPanningRef.current || isPinchZoomingRef.current);
      
      if (delta > 0 && !skipMobileUpdates) {
        updateCars(delta, !!roam);
        updateBuses(delta);
        spawnCrimeIncidents(delta, visualHour); // Spawn new crime incidents (时段影响发案率与类型)
        updateCrimeIncidents(delta); // Update/decay crime incidents
        updateEmergencyVehicles(delta); // Update emergency vehicles!
        // 漫游期间暂停隐藏的 2D 动画。货船结算、列车道口和应急调度仍驱动游戏状态。
        if (!roam) {
          updatePedestrians(delta);
          updateNonMotorizedVehicles(delta);
          updateAirplanes(delta);
          updateHelicopters(delta);
          updateSeaplanes(delta);
          updateBoats(delta);
        }
        updateBarges(delta);
        updateTrains(delta);
        if (!roam) {
          updateFireworks(delta, visualHour);
          updateSmog(delta);
          updateClouds(delta, visualHour);
          updateConstructionEffects(delta);
        }
        navLightFlashTimerRef.current += delta * 3; // Update nav light flash timer
        trafficLightTimerRef.current += delta; // Update traffic light cycle timer
        crossingFlashTimerRef.current += delta; // Update crossing flash timer
        
        // Update railroad crossing gate angles based on train proximity
        // PERF: Use cached crossing positions instead of O(n²) grid scan
        const trains = trainsRef.current;
        const gateAngles = crossingGateAnglesRef.current;
        // PERF: Access speed via worldStateRef to avoid animation restart on speed change
        const currentSpeed = worldStateRef.current.speed;
        const gateSpeedMult = currentSpeed === 0 ? 0 : currentSpeed === 1 ? 1 : currentSpeed === 2 ? 2.5 : 4;
        const crossings = crossingPositionsRef.current;
        const currentGridSize = worldStateRef.current.gridSize;
        
        // Iterate only over known crossings (O(k) where k = number of crossings)
        for (let i = 0; i < crossings.length; i++) {
          const { x: gx, y: gy } = crossings[i];
          // PERF: Use numeric key instead of string concatenation
          const key = gy * currentGridSize + gx;
          const currentAngle = gateAngles.get(key) ?? 0;
          const crossingState = getCrossingStateForTile(trains, gx, gy);
          
          // Determine target angle based on state
          const targetAngle = crossingState === 'open' ? 0 : 90;
          
          // Animate gate toward target
          if (currentAngle !== targetAngle) {
            const angleDelta = GATE_ANIMATION_SPEED * delta * gateSpeedMult;
            if (currentAngle < targetAngle) {
              gateAngles.set(key, Math.min(targetAngle, currentAngle + angleDelta));
            } else {
              gateAngles.set(key, Math.max(targetAngle, currentAngle - angleDelta));
            }
          }
        }
      }
      // Keep game events and live traffic running while only the 3D view is visible.
      if (roam) return;
      // PERF: Skip drawing animated elements during mobile panning/zooming for better performance
      const skipAnimatedElements = isMobile && (isPanningRef.current || isPinchZoomingRef.current);
      // PERF: Skip small elements (boats, helis, smog) on desktop when panning while very zoomed out
      const skipSmallElements = !isMobile && isPanningRef.current && zoomRef.current < SKIP_SMALL_ELEMENTS_ZOOM_THRESHOLD;
      
      if (skipAnimatedElements) {
        // Clear the canvases but don't draw anything - hides all animated elements while panning/zooming
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        clearAirCanvas();
      } else {
        drawCars(ctx);
        drawNonMotorizedVehicles(ctx); // Draw bicycles & e-bikes (below buildings, alongside cars)
        drawBuses(ctx);
        if (!skipSmallElements) {
          drawBoats(ctx); // Draw boats on water (skip when panning zoomed out on desktop)
        }
        drawBarges(ctx); // Draw ocean barges (larger, keep visible)
        drawTrainsCallback(ctx); // Draw trains on rail network
        if (!skipSmallElements) {
          drawSmog(ctx); // Draw factory smog (skip when panning zoomed out on desktop)
        }
        drawPedestrians(ctx); // Draw walking pedestrians (below buildings)
        drawEmergencyVehicles(ctx); // Draw emergency vehicles!
        clearAirCanvas();
        
        // Animated construction sites (piling rigs, cranes, dust, progress badges)
        drawConstructionEffects(airCtx);

        // Draw incident indicators on air canvas (above buildings so tooltips are visible)
        drawIncidentIndicators(airCtx, delta); // Draw fire/crime incident indicators!
        
        // Draw recreation pedestrians on air canvas (above parks, not other buildings)
        drawRecreationPedestrians(airCtx); // Draw recreation pedestrians (at parks, benches, etc.)
        
        if (!skipSmallElements) {
          drawHelicopters(airCtx); // Draw helicopters (skip when panning zoomed out on desktop)
          drawSeaplanes(airCtx); // Draw seaplanes (skip when panning zoomed out on desktop)
        }
        drawClouds(airCtx, visualHour); // Draw atmospheric clouds (above helicopters)
        drawAirplanes(airCtx); // Draw airplanes above clouds
        drawFireworks(airCtx); // Draw fireworks above everything (nighttime only)
      }
    };
    
    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  // PERF: Removed grid, gridSize, speed from deps - they're accessed via worldStateRef to avoid restarting animation on every tick
  }, [canvasSize.width, canvasSize.height, updateCars, updateBuses, drawCars, drawBuses, spawnCrimeIncidents, updateCrimeIncidents, updateEmergencyVehicles, drawEmergencyVehicles, updatePedestrians, drawPedestrians, drawRecreationPedestrians, updateNonMotorizedVehicles, drawNonMotorizedVehicles, updateAirplanes, drawAirplanes, updateHelicopters, drawHelicopters, updateSeaplanes, drawSeaplanes, updateBoats, drawBoats, updateBarges, drawBarges, updateTrains, drawTrainsCallback, drawIncidentIndicators, updateFireworks, drawFireworks, updateSmog, drawSmog, updateClouds, drawClouds, updateConstructionEffects, drawConstructionEffects, visualHour, isMobile, roam]);
  
  // Day/Night cycle lighting rendering - extracted to useLightingSystem hook
  const lightingStyle = useLightingSystem({
    canvasRef: lightingCanvasRef,
    grid: worldGrid,
    visualHour: sceneHour,
    tickIntervalMs,
    offset,
    zoom,
    canvasWidth: roam ? 0 : canvasSize.width,
    canvasHeight: canvasSize.height,
    isMobile,
    isPanning,
    viewRotation,
  });
  
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // 点击浮层面板（如地块信息面板）不触发画布的地块选择 / 拖动
    if (isCityUiTarget(e.target)) return;
    if (e.button === 2) {
      // 右键：拖动 = 平移视角；Shift+右键拖动 = 旋转视角；未拖动直接松开 = 取消当前工具
      rightDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        dragStartX: e.clientX - offset.x,
        dragStartY: e.clientY - offset.y,
        mode: e.shiftKey ? 'rotate' : 'pending',
        lastRotateX: e.clientX,
        rotated: false,
      };
      e.preventDefault();
      return;
    }
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      // 中键 / Alt+左键：拖动平移视角
      setIsPanning(true);
      setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
      panCandidateRef.current = null;
      e.preventDefault();
      return;
    }
    
    if (e.button === 0) {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        const mouseX = (e.clientX - rect.left) / zoom;
        const mouseY = (e.clientY - rect.top) / zoom;
        const { gridX, gridY } = screenToGridElevated(mouseX, mouseY, offset.x / zoom, offset.y / zoom);

        const isInsideGrid = gridX >= 0 && gridX < gridSize && gridY >= 0 && gridY < gridSize;
        if (!isInsideGrid) {
          setIsPanning(true);
          setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
          panCandidateRef.current = null;
          return;
        }

        if (blueprintStamp) {
          // 蓝图印章模式：点击地块作为蓝图左上角
          const res = stampBlueprintAt(blueprintStamp, gridX, gridY);
          if (!res.ok) {
            addNotification('无法放置蓝图', res.reason ?? '目标区域被占用', 'blueprint');
          }
          return;
        }

        if (selectedTool === 'select') {
          // Select on release so a drag can start on any building, road, or field.
          panCandidateRef.current = { startX: e.clientX, startY: e.clientY, gridX, gridY };
        } else if (showsDragGrid) {
          panCandidateRef.current = null;
          beginUndoTransaction('划定分区');
          // Start drag rectangle selection for zoning tools
          setDragStartTile({ x: gridX, y: gridY });
          setDragEndTile({ x: gridX, y: gridY });
          setIsDragging(true);
        } else if (supportsDragPlace) {
          panCandidateRef.current = null;
          // 整次拖动（含连续笔刷）合并为一步撤销
          beginUndoTransaction('城市编辑');
          // For roads, bulldoze, and other tools, start drag-to-place
          setDragStartTile({ x: gridX, y: gridY });
          setDragEndTile({ x: gridX, y: gridY });
          setIsDragging(true);
          // Reset road drawing state for new drag
          setRoadDrawDirection(null);
          placedRoadTilesRef.current.clear();
          // Place immediately on first click
          placeAtTile(gridX, gridY);
          // Track initial tile for roads, rail, and subways
          if (isLinearTrackTool(selectedTool)) {
            placedRoadTilesRef.current.add(`${gridX},${gridY}`);
          }
        }
      }
    }
  }, [offset, gridSize, selectedTool, placeAtTile, zoom, showsDragGrid, supportsDragPlace, blueprintStamp, stampBlueprintAt, beginUndoTransaction, addNotification]);
  
  // Calculate camera bounds based on grid size
  const getMapBounds = useCallback((currentZoom: number, canvasW: number, canvasH: number) => {
    const n = gridSize;
    const padding = 100; // Allow some over-scroll
    
    // Map bounds in world coordinates
    const mapLeft = -(n - 1) * TILE_WIDTH / 2;
    const mapRight = (n - 1) * TILE_WIDTH / 2;
    const mapTop = 0;
    const mapBottom = (n - 1) * TILE_HEIGHT;
    
    const minOffsetX = padding - mapRight * currentZoom;
    const maxOffsetX = canvasW - padding - mapLeft * currentZoom;
    const minOffsetY = padding - mapBottom * currentZoom;
    const maxOffsetY = canvasH - padding - mapTop * currentZoom;
    
    return { minOffsetX, maxOffsetX, minOffsetY, maxOffsetY };
  }, [gridSize]);
  
  // Camera geometry and DOM coordinates share the same CSS-pixel viewport.
  const clampOffset = useCallback((newOffset: { x: number; y: number }, currentZoom: number) => {
    const bounds = getMapBounds(currentZoom, viewportSize.width, viewportSize.height);
    return {
      x: Math.max(bounds.minOffsetX, Math.min(bounds.maxOffsetX, newOffset.x)),
      y: Math.max(bounds.minOffsetY, Math.min(bounds.maxOffsetY, newOffset.y)),
    };
  }, [getMapBounds, viewportSize]);

  // Handle minimap navigation - center the view on the target tile
  useEffect(() => {
    if (!navigationTarget) return;
    cancelWheelZoom();
    const centered = centerOn(navigationTarget, zoom, viewportSize, gridSize, viewRotation);
    setOffset(clampOffset(centered, zoom)); // eslint-disable-line react-hooks/set-state-in-effect
    onNavigationComplete?.();
  }, [navigationTarget, zoom, viewportSize, gridSize, viewRotation, clampOffset, onNavigationComplete, cancelWheelZoom]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    pointerClientRef.current = { x: e.clientX, y: e.clientY };
    const rightDrag = rightDragRef.current;
    if (rightDrag) {
      // 按住 Shift 右键：旋转视角（每 56px 一步 90°）
      if (rightDrag.mode === 'pending' && e.shiftKey) {
        rightDrag.mode = 'rotate';
        rightDrag.lastRotateX = e.clientX;
      }
      if (rightDrag.mode === 'pending') {
        const movedX = e.clientX - rightDrag.startX;
        const movedY = e.clientY - rightDrag.startY;
        if (movedX * movedX + movedY * movedY >= PAN_DRAG_THRESHOLD * PAN_DRAG_THRESHOLD) {
          rightDrag.mode = 'pan';
          setIsPanning(true);
        }
      }
      if (rightDrag.mode === 'pan') {
        const newOffset = {
          x: e.clientX - rightDrag.dragStartX,
          y: e.clientY - rightDrag.dragStartY,
        };
        setOffset(clampOffset(newOffset, zoom));
        return;
      }
      if (rightDrag.mode === 'rotate') {
        const ROTATE_DRAG_STEP = 56; // px of horizontal drag per 90° step
        const dx = e.clientX - rightDrag.lastRotateX;
        if (Math.abs(dx) >= ROTATE_DRAG_STEP) {
          // Drag the ground to the right -> city spins clockwise (view steps +1)
          onRotateView?.(dx > 0 ? 1 : -1);
          rightDrag.lastRotateX = e.clientX;
          rightDrag.rotated = true;
        }
      }
      return;
    }

    if (!isPanning && panCandidateRef.current) {
      const { startX, startY } = panCandidateRef.current;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) >= PAN_DRAG_THRESHOLD || Math.abs(dy) >= PAN_DRAG_THRESHOLD) {
        setIsPanning(true);
        setDragStart({ x: startX - offset.x, y: startY - offset.y });
        panCandidateRef.current = null;
        const newOffset = {
          x: e.clientX - (startX - offset.x),
          y: e.clientY - (startY - offset.y),
        };
        setOffset(clampOffset(newOffset, zoom));
        return;
      }
    }

    if (isPanning) {
      const newOffset = {
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      };
      setOffset(clampOffset(newOffset, zoom));
      return;
    }

    // 指针悬停在浮层面板上时不做地块悬停判定（避免面板底下出现高亮/信息卡）
    if (isCityUiTarget(e.target)) {
      setHoveredTile(prev => (prev === null ? prev : null));
      return;
    }
    
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      const mouseX = (e.clientX - rect.left) / zoom;
      const mouseY = (e.clientY - rect.top) / zoom;
      const { gridX, gridY } = screenToGridElevated(mouseX, mouseY, offset.x / zoom, offset.y / zoom);
      
      if (gridX >= 0 && gridX < gridSize && gridY >= 0 && gridY < gridSize) {
        // Only update hovered tile if it actually changed to avoid unnecessary re-renders
        setHoveredTile(prev => (prev?.x === gridX && prev?.y === gridY) ? prev : { x: gridX, y: gridY });
        
        // Check for fire or crime incidents at this tile for tooltip display
        const tile = worldGrid[gridY]?.[gridX];
        const crimeKey = `${gridX},${gridY}`;
        const crimeIncident = activeCrimeIncidentsRef.current.get(crimeKey);
        
        if (tile?.building.onFire) {
          // Fire incident
          setHoveredIncident({
            x: gridX,
            y: gridY,
            type: 'fire',
            screenX: e.clientX,
            screenY: e.clientY,
          });
        } else if (crimeIncident) {
          // Crime incident
          setHoveredIncident({
            x: gridX,
            y: gridY,
            type: 'crime',
            crimeType: crimeIncident.type,
            screenX: e.clientX,
            screenY: e.clientY,
          });
        } else {
          // No incident at this tile
          setHoveredIncident(null);
        }
        
        // Update drag rectangle end point for zoning tools
        if (isDragging && showsDragGrid && dragStartTile) {
          setDragEndTile({ x: gridX, y: gridY });
        }
        // For roads, rail, subways and fences/walls, use straight-line snapping (no bending / turning)
        else if (isDragging && isLinearTrackTool(selectedTool) && dragStartTile) {
          const dx = Math.abs(gridX - dragStartTile.x);
          const dy = Math.abs(gridY - dragStartTile.y);
          const moved = Math.max(dx, dy);

          // 方向锁定要等拖出 2 格再拍板：从已有围栏/道路端点垂直向外拖时，
          // 起步的半格抖动很容易先跨进旁边一格，过早锁定会把线锁到错误的轴上。
          let direction = roadDrawDirection;
          if (!direction && moved >= 2) {
            // Lock to the axis with more movement, or horizontal if equal
            direction = dx >= dy ? 'h' : 'v';
            setRoadDrawDirection(direction);
          }

          if (!direction) {
            // 还没锁定方向：只跟随光标（短拖在松开时按主轴补线），不落子
            setDragEndTile(prev => (prev?.x === gridX && prev?.y === gridY) ? prev : { x: gridX, y: gridY });
          } else {
            // Calculate target position along the locked axis
            let targetX = gridX;
            let targetY = gridY;
            if (direction === 'h') {
              targetY = dragStartTile.y; // Lock to horizontal
            } else {
              targetX = dragStartTile.x; // Lock to vertical
            }

            setDragEndTile(prev => (prev?.x === targetX && prev?.y === targetY) ? prev : { x: targetX, y: targetY });

            // Place all tiles from start to target in a straight line.
            // Skip water tiles - they'll be handled on mouse up for bridge creation.
            const lineTiles = buildStraightPath(dragStartTile, { x: targetX, y: targetY }, direction);
            for (const tile of lineTiles) {
              const key = `${tile.x},${tile.y}`;
              if (placedRoadTilesRef.current.has(key)) continue;
              placedRoadTilesRef.current.add(key);

              const gridTile = worldGrid[tile.y]?.[tile.x];
              if (!gridTile || gridTile.building.type === 'water') continue;
              placeAtTile(tile.x, tile.y);
            }
          }
        }
        // For other drag-to-place tools, place continuously
        else if (isDragging && supportsDragPlace && dragStartTile) {
          placeAtTile(gridX, gridY);
        }
      } else {
        setHoveredTile(null);
        setHoveredIncident(null);
        setHoveredBuilding(null);
      }
    }
  }, [isPanning, dragStart, offset, zoom, gridSize, isDragging, showsDragGrid, dragStartTile, selectedTool, supportsDragPlace, placeAtTile, clampOffset, worldGrid, onRotateView, roadDrawDirection]);
  
  const handleMouseUp = useCallback((e?: React.MouseEvent) => {
    // 右键：拖动过（平移 / 旋转）就只结束拖动；没拖动直接松开 = 取消当前工具 / 关闭覆盖层 / 取消选中
    const rightDrag = rightDragRef.current;
    if (rightDrag) {
      rightDragRef.current = null;
      panCandidateRef.current = null;
      const wasDragging = rightDrag.mode === 'pan' || rightDrag.rotated;
      if (!wasDragging && e) {
        const dx = e.clientX - rightDrag.startX;
        const dy = e.clientY - rightDrag.startY;
        if (dx * dx + dy * dy <= PAN_DRAG_THRESHOLD * PAN_DRAG_THRESHOLD) {
          onCancel?.();
        }
      }
      setIsPanning(false);
      return;
    }
    if (e && panCandidateRef.current && !isPanning && selectedTool === 'select') {
      const { gridX, gridY } = panCandidateRef.current;
      panCandidateRef.current = null;
      const origin = findBuildingOrigin(gridX, gridY);
      if (origin) {
        setSelectedTile({ x: origin.originX, y: origin.originY });
      } else {
        setSelectedTile({ x: gridX, y: gridY });
      }
    } else {
      panCandidateRef.current = null;
    }
    // Fill the drag rectangle when mouse is released (only for zoning tools)
    if (isDragging && dragStartTile && dragEndTile && showsDragGrid) {
      zoneArea(dragStartTile, dragEndTile, selectedTool);
    }
    
    // Commit the straight-line drag for roads, rail, and subways (tiles are normally
    // already placed while dragging; this catches any remaining ones and builds bridges)
    if (isDragging && isLinearTrackTool(selectedTool) && dragStartTile && dragEndTile) {
      // Use the same straight-line path that was shown in the drag preview
      const pathTiles = buildStraightPath(dragStartTile, dragEndTile, roadDrawDirection)
        .filter(p => p.x >= 0 && p.x < gridSize && p.y >= 0 && p.y < gridSize);

      // Place every land tile along the path (water tiles are handled as bridges below)
      for (const tile of pathTiles) {
        const key = `${tile.x},${tile.y}`;
        if (placedRoadTilesRef.current.has(key)) continue;
        placedRoadTilesRef.current.add(key);

        const gridTile = worldGrid[tile.y]?.[tile.x];
        if (!gridTile || gridTile.building.type === 'water') continue;
        placeAtTile(tile.x, tile.y);
      }

      if (isRoadTool(selectedTool) || selectedTool === 'rail' || selectedTool === 'hsr') {
        // Create bridges for valid water crossings in the drag path（高铁跨水生成带桥墩的高架桥）
        finishTrackDrag(pathTiles, selectedTool === 'hsr' ? 'hsr' : selectedTool === 'rail' ? 'rail' : 'road');

        // Use setTimeout to allow state to update first, then check for discoverable cities
        setTimeout(() => {
          checkAndDiscoverCities((discoveredCity) => {
            // Show dialog for the newly discovered city
            setCityConnectionDialog({ direction: discoveredCity.direction });
          });
        }, 50);
      }
    }
    
    // 提交本次拖拽/点击的撤销事务（若期间没有任何实际改动则自动丢弃）
    endUndoTransaction();

    // Shift 单击：单次放置后自动回到选择工具
    const isSingleTileClick = dragStartTile && dragEndTile &&
      dragStartTile.x === dragEndTile.x && dragStartTile.y === dragEndTile.y;
    if (e?.shiftKey && selectedTool !== 'select' && isSingleTileClick) {
      setTool('select');
    }

    // Clear drag state
    setIsDragging(false);
    setDragStartTile(null);
    setDragEndTile(null);
    setIsPanning(false);
    setRoadDrawDirection(null);
    placedRoadTilesRef.current.clear();
    
    // Clear hovered tile when mouse leaves
    if (!containerRef.current) {
      setHoveredTile(null);
    }
  }, [isDragging, showsDragGrid, dragStartTile, placeAtTile, zoneArea, finishTrackDrag, selectedTool, dragEndTile, checkAndDiscoverCities, findBuildingOrigin, setSelectedTile, isPanning, roadDrawDirection, worldGrid, gridSize, onCancel, endUndoTransaction, setTool]);
  
  const handleWheel = useCallback((e: React.WheelEvent) => {
    // 面板内部滚动（如地块信息面板的长列表）不应缩放地图
    if (isCityUiTarget(e.target)) return;
    e.preventDefault();

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    // Mouse position relative to canvas (in screen pixels)
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // deltaMode 归一化：0=像素，1=行，2=页；触控板捏合（ctrlKey）给更大的缩放系数
    const rawDelta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    const intensity = e.ctrlKey ? 0.012 : 0.0016;

    const previous = wheelZoomRef.current;
    const currentZoom = previous?.currentZoom ?? zoom;
    const currentOffset = previous?.currentOffset ?? offset;
    const target = (previous?.targetZoom ?? zoom) * Math.exp(-rawDelta * intensity);
    const targetZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, target));

    // Re-anchor the running animation under the pointer without restarting its frame.
    wheelZoomRef.current = {
      currentZoom, currentOffset, targetZoom, mouseX, mouseY,
      anchorWorldX: (mouseX - currentOffset.x) / currentZoom,
      anchorWorldY: (mouseY - currentOffset.y) / currentZoom,
      rafId: previous?.rafId ?? null,
    };
    if (previous?.rafId != null) return;
    if (Math.abs(targetZoom - currentZoom) < 0.001) {
      wheelZoomRef.current = null;
      return;
    }

    const step = () => {
      const state = wheelZoomRef.current;
      if (!state) return;
      const nextZoomRaw = state.currentZoom + (state.targetZoom - state.currentZoom) * 0.3;
      const done = Math.abs(state.targetZoom - nextZoomRaw) < 0.0015;
      const nextZoom = done ? state.targetZoom : nextZoomRaw;
      const nextOffset = clampOffset({
        x: state.mouseX - state.anchorWorldX * nextZoom,
        y: state.mouseY - state.anchorWorldY * nextZoom,
      }, nextZoom);
      setZoom(nextZoom);
      setOffset(nextOffset);
      wheelZoomRef.current = done ? null : {
        ...state, currentZoom: nextZoom, currentOffset: nextOffset, rafId: requestAnimationFrame(step),
      };
    };
    wheelZoomRef.current = { ...wheelZoomRef.current, rafId: requestAnimationFrame(step) };
  }, [zoom, offset, clampOffset]);

  useEffect(() => cancelWheelZoom, [cancelWheelZoom]);

  // Home 键 / 外部请求：视角复位（缩放 1x、地图居中）
  useEffect(() => {
    const handleResetView = () => {
      const n = worldStateRef.current.gridSize || gridSize;
      const targetZoom = 1;
      const centered = centerOn({ x: (n - 1) / 2, y: (n - 1) / 2 }, targetZoom, viewportSize, n, 0);
      cancelWheelZoom();
      setZoom(targetZoom);
      setOffset(clampOffset(centered, targetZoom));
      // 视角跳变后旧的悬停位置已失效，避免残留幽灵/信息卡
      setHoveredTile(null);
      setHoveredBuilding(null);
    };
    window.addEventListener(RESET_VIEW_EVENT, handleResetView);
    return () => window.removeEventListener(RESET_VIEW_EVENT, handleResetView);
  }, [gridSize, viewportSize, clampOffset, cancelWheelZoom]);

  // Touch handlers for mobile
  const getTouchDistance = useCallback((touch1: React.Touch, touch2: React.Touch) => {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }, []);

  const getTouchCenter = useCallback((touch1: React.Touch, touch2: React.Touch) => {
    return {
      x: (touch1.clientX + touch2.clientX) / 2,
      y: (touch1.clientY + touch2.clientY) / 2,
    };
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (isCityUiTarget(e.target)) return;
    if (e.touches.length === 1) {
      // Single touch - could be pan or tap
      const touch = e.touches[0];
      touchStartRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
      setDragStart({ x: touch.clientX - offset.x, y: touch.clientY - offset.y });
      setIsPanning(true);
      isPinchZoomingRef.current = false;
    } else if (e.touches.length === 2) {
      // Two finger touch - pinch to zoom
      const distance = getTouchDistance(e.touches[0], e.touches[1]);
      touchStartRef.current = null;
      initialPinchDistanceRef.current = distance;
      initialZoomRef.current = zoom;
      lastTouchCenterRef.current = getTouchCenter(e.touches[0], e.touches[1]);
      setIsPanning(false);
      isPinchZoomingRef.current = true;
    }
  }, [offset, zoom, getTouchDistance, getTouchCenter]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();

    if (e.touches.length === 1 && isPanning && !initialPinchDistanceRef.current) {
      // Single touch pan
      const touch = e.touches[0];
      const newOffset = {
        x: touch.clientX - dragStart.x,
        y: touch.clientY - dragStart.y,
      };
      setOffset(clampOffset(newOffset, zoom));
    } else if (e.touches.length === 2 && initialPinchDistanceRef.current !== null) {
      // Pinch to zoom
      const currentDistance = getTouchDistance(e.touches[0], e.touches[1]);
      const scale = currentDistance / Math.max(1, initialPinchDistanceRef.current);
      const newZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, initialZoomRef.current * scale));

      const currentCenter = getTouchCenter(e.touches[0], e.touches[1]);
      const rect = containerRef.current?.getBoundingClientRect();
      
      if (rect && lastTouchCenterRef.current) {
        // Project the point under the previous midpoint onto the current one,
        // so translating and pinching simultaneously doesn't double-count motion.
        const worldX = (lastTouchCenterRef.current.x - rect.left - offset.x) / zoom;
        const worldY = (lastTouchCenterRef.current.y - rect.top - offset.y) / zoom;
        setOffset(clampOffset({
          x: currentCenter.x - rect.left - worldX * newZoom,
          y: currentCenter.y - rect.top - worldY * newZoom,
        }, newZoom));
        setZoom(newZoom);
        lastTouchCenterRef.current = currentCenter;
      }
    }
  }, [isPanning, dragStart, zoom, offset, clampOffset, getTouchDistance, getTouchCenter]);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    const touchStart = touchStartRef.current;
    
    if (e.touches.length === 0 || e.type === 'touchcancel') {
      // A cancellation (e.g. OS gesture) must never be treated as a tap.
      if (e.type === 'touchend' && touchStart && e.changedTouches.length === 1) {
        const touch = e.changedTouches[0];
        const deltaX = Math.abs(touch.clientX - touchStart.x);
        const deltaY = Math.abs(touch.clientY - touchStart.y);
        const deltaTime = Date.now() - touchStart.time;

        // Detect tap (short duration, minimal movement)
        if (deltaTime < 300 && deltaX < 10 && deltaY < 10) {
          const rect = containerRef.current?.getBoundingClientRect();
          if (rect) {
            const mouseX = (touch.clientX - rect.left) / zoom;
            const mouseY = (touch.clientY - rect.top) / zoom;
            const { gridX, gridY } = screenToGridElevated(mouseX, mouseY, offset.x / zoom, offset.y / zoom);

            if (gridX >= 0 && gridX < gridSize && gridY >= 0 && gridY < gridSize) {
              if (blueprintStamp) {
                const res = stampBlueprintAt(blueprintStamp, gridX, gridY);
                if (!res.ok) {
                  addNotification('无法放置蓝图', res.reason ?? '目标区域被占用', 'blueprint');
                }
              } else if (selectedTool === 'select') {
                const origin = findBuildingOrigin(gridX, gridY);
                if (origin) {
                  setSelectedTile({ x: origin.originX, y: origin.originY });
                } else {
                  setSelectedTile({ x: gridX, y: gridY });
                }
              } else {
                placeAtTile(gridX, gridY);
              }
            }
          }
        }
      }

      // Reset all touch state
      setIsPanning(false);
      setIsDragging(false);
      isPinchZoomingRef.current = false;
      touchStartRef.current = null;
      initialPinchDistanceRef.current = null;
      lastTouchCenterRef.current = null;
    } else if (e.touches.length === 1) {
      // Went from 2 touches to 1 - reset to pan mode
      const touch = e.touches[0];
      setDragStart({ x: touch.clientX - offset.x, y: touch.clientY - offset.y });
      setIsPanning(true);
      isPinchZoomingRef.current = false;
      initialPinchDistanceRef.current = null;
      lastTouchCenterRef.current = null;
    }
  }, [zoom, offset, gridSize, selectedTool, placeAtTile, setSelectedTile, findBuildingOrigin, blueprintStamp, stampBlueprintAt, addNotification]);
  
  return (
    <>
    <div
      ref={containerRef}
      className="overflow-hidden relative w-full h-full touch-none"
      style={{ 
        cursor: isPanning
          ? 'grabbing'
          : isDragging || selectedTool !== 'select'
            ? 'crosshair'
            : 'default',
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => {
        rightDragRef.current = null;
        setHoveredTile(null);
        setHoveredIncident(null);
        handleMouseUp();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <canvas
        ref={canvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        className="absolute top-0 left-0"
      />
      {/* PERF: Separate canvas for hover/selection highlights - avoids full redraw on mouse move */}
      <canvas
        ref={hoverCanvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        className="absolute top-0 left-0 pointer-events-none"
      />
      <canvas
        ref={carsCanvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        className="absolute top-0 left-0 pointer-events-none"
      />
      <canvas
        ref={buildingsCanvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        className="absolute top-0 left-0 pointer-events-none"
      />
      <canvas
        ref={airCanvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        className="absolute top-0 left-0 pointer-events-none"
      />
      <canvas
        ref={lightingCanvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        style={lightingStyle}
        className="absolute top-0 left-0 pointer-events-none"
      />
      {paintedCity !== state.id && (
        <div ref={loadingRef} data-city-ui role="status" className="absolute inset-0 z-10 flex items-center justify-center gap-3 bg-[#060a11] text-sm tracking-widest text-white/70">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300/80" />
          正在加载城市…
        </div>
      )}
      
      {selectedTile && worldGrid[selectedTile.y]?.[selectedTile.x] && selectedTool === 'select' && !isMobile && (
        <TileInfoPanel
          tile={worldGrid[selectedTile.y][selectedTile.x]}
          services={state.services}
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
            setDragStartTile(null);
            setDragEndTile(null);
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
                        setDragStartTile(null);
                        setDragEndTile(null);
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
                        setDragStartTile(null);
                        setDragEndTile(null);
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
      
      {!isMobile && selectedTool !== 'select' && TOOL_INFO[selectedTool] && (() => {
        // Check if this is a waterfront building tool and if placement is valid
        const buildingType = (selectedTool as string) as BuildingType;
        const isWaterfrontTool = requiresWaterAdjacency(buildingType);
        let isWaterfrontPlacementInvalid = false;
        
        if (isWaterfrontTool && hoveredTile) {
          const size = getBuildingSize(buildingType);
          const waterCheck = getWaterAdjacency(worldGrid, hoveredTile.x, hoveredTile.y, size.width, size.height, gridSize);
          isWaterfrontPlacementInvalid = !waterCheck.hasWater;
        }

        const toolName = m(TOOL_INFO[selectedTool].name);

        return (
          <div
            data-city-ui="tool-hint"
            className={`absolute top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-md text-xs shadow-sm ${
              isWaterfrontPlacementInvalid
              ? 'border bg-destructive/90 border-destructive-foreground/30 text-destructive-foreground'
              : 'border bg-card/90 border-border text-foreground'
          }`}
          >
            <span>
              {isDragging && dragStartTile && dragEndTile && showsDragGrid ? (
                <>
                  {(() => {
                    const areaWidth = Math.abs(dragEndTile.x - dragStartTile.x) + 1;
                    const areaHeight = Math.abs(dragEndTile.y - dragStartTile.y) + 1;
                    const totalCost = TOOL_INFO[selectedTool].cost * areaWidth * areaHeight;
                    return (
                      <>
                        {gt('{toolName} - {width}x{height} area', { toolName, width: areaWidth, height: areaHeight })}
                        {TOOL_INFO[selectedTool].cost > 0 && ` - $${totalCost}`}
                      </>
                    );
                  })()}
                </>
              ) : isWaterfrontPlacementInvalid ? (
                <>
                  {gt('{toolName} must be placed next to water', { toolName })}
                </>
              ) : hoveredTile ? (
                <>
                  {gt('{toolName} at ({x}, {y})', { toolName, x: hoveredTile.x, y: hoveredTile.y })}
                  {TOOL_INFO[selectedTool].cost > 0 && ` - $${TOOL_INFO[selectedTool].cost}`}
                  {isFenceType(buildingType)
                    ? ' - 拖动拉直线，转角自动衔接'
                    : <>
                        {showsDragGrid && gt(' - Drag to zone area')}
                        {supportsDragPlace && !showsDragGrid && gt(' - Drag to place')}
                      </>}
                </>
              ) : (
                <>
                  {toolName}
                  {TOOL_INFO[selectedTool].cost > 0 && ` - $${TOOL_INFO[selectedTool].cost}`}
                  {isFenceType(buildingType)
                    ? ' - 拖动拉直线，自动围合区域'
                    : (showsDragGrid ? ' - 拖动框选区域' : ' - 点击或拖动放置')}
                </>
              )}
            </span>
            {isOrientedDecorType(buildingType) && (
              <button
                type="button"
                onClick={togglePlacementOrientation}
                className="rounded px-1.5 py-0.5 text-[11px] font-medium bg-primary/15 text-primary hover:bg-primary/25 transition-colors"
                title="切换放置朝向（快捷键 F）"
              >
                朝向：{placementOrientation === undefined ? '自动对齐道路' : ORIENTATION_LABELS[placementOrientation]}
              </button>
            )}
            <span className="opacity-40">|</span>
            <span className="opacity-70 hidden md:inline">右键单击取消 · Shift 单击单次放置</span>
            <button
              type="button"
              onClick={() => onCancel?.()}
              className="ml-1 rounded px-1.5 py-0.5 text-[11px] font-medium opacity-80 hover:opacity-100 hover:bg-foreground/10 transition-colors"
              title="取消当前工具 (Esc)"
            >
              取消
            </button>
          </div>
        );
      })()}
      
      {/* 悬停建筑信息卡（选择模式，300ms 延迟） */}
      {hoveredBuilding && hoveredTile && hoveredBuilding.x === hoveredTile.x && hoveredBuilding.y === hoveredTile.y &&
        selectedTool === 'select' && !isDragging && !isPanning && (() => {
          // 状态里的悬停建筑可能已被撤销/拆除/替换：以当前网格为准，避免显示过期卡片
          const tile = worldGrid[hoveredBuilding.y]?.[hoveredBuilding.x];
          if (!tile || tile.building.type !== hoveredBuilding.type) return null;
          const info = TOOL_INFO[hoveredBuilding.type as Tool];
          const size = getBuildingSize(hoveredBuilding.type);
          const cardWidth = 216;
          const pad = 16;
          const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1920;
          const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 1080;
          const left = hoveredBuilding.screenX + pad + cardWidth > viewportWidth - pad
            ? hoveredBuilding.screenX - cardWidth - pad
            : hoveredBuilding.screenX + pad;
          const top = Math.min(hoveredBuilding.screenY + 14, viewportHeight - 110);
          return (
            <div className="fixed pointer-events-none z-[95]" style={{ left, top }}>
              <div className="w-[216px] rounded-lg border border-border bg-card/95 backdrop-blur-md px-3 py-2 shadow-xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-foreground">{buildingName(hoveredBuilding.type)}</span>
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                    {hoveredBuilding.x}, {hoveredBuilding.y}
                  </span>
                </div>
                {info?.description && (
                  <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{m(info.description)}</p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground/80">
                  <span>占地 {size.width}×{size.height}</span>
                  {tile && tile.zone !== 'none' && <span>分区：{zoneName(tile.zone)}</span>}
                  <span className="text-muted-foreground/60">左键查看详情</span>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Incident Tooltip - shows when hovering over fire or crime (crime status refreshes live) */}
      {hoveredIncident && (
        <IncidentTooltip
          incident={hoveredIncident}
          incidentsRef={activeCrimeIncidentsRef}
          vehiclesRef={emergencyVehiclesRef}
          grid={worldGrid}
          gridSize={gridSize}
          gameSpeed={speed}
        />
      )}
    </div>
      <button
        type="button"
        onClick={openRoam}
        className={`absolute z-20 flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 px-3 text-sm font-medium text-white shadow-lg backdrop-blur-md transition-colors hover:bg-slate-800 ${isMobile ? 'bottom-[calc(6.5rem+env(safe-area-inset-bottom))] right-28' : selectedTile && selectedTool === 'select' ? 'top-4 right-80' : 'top-4 right-4'}`}
        title="进入 3D 自由漫游 (V)"
      >
        <Orbit size={17} className="text-sky-300" />3D 漫游
        {!isMobile && <kbd className="rounded border border-white/20 px-1 text-[10px] text-slate-300">V</kbd>}
      </button>
    {roam && <RoamView initial={roam} cars={carsRef} mobile={isMobile} hour={sceneHour} onClose={closeRoam} />}
    </>
  );
}
