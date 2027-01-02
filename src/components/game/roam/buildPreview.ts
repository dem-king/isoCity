import { siteTile } from '@/games/isocity/freeBuildings';
import { freeLotTouchesCell, makeLot, type BuildingLot } from '@/games/isocity/freeLots';
import { validateBlueprintPlacement, type BlueprintSlot } from '@/games/isocity/blueprints';
import { isWall } from '@/games/isocity/districts';
import { deckLevel, ELEVATED_DIR_STEP, hasRampPair, isElevatedRoadTool, rampHighDirection, rampIndex, rampLength,
  type DeckLevel, type RoadAccess, type RoadLevel } from '@/games/isocity/elevated';
import { planElevatedRoad } from '@/games/isocity/elevatedRoadPlan';
import { edgeEndpoints, rasterizeCurve, type Pt } from '@/games/isocity/roadNet';
import { terrainLevel } from '@/games/isocity/terrain';
import { isTerrainApproach } from '@/games/isocity/terrainBuild';
import { parkingEntrance } from '@/games/isocity/transit/frontage';
import { isParkingBuildingType } from '@/games/isocity/types/parking';
import { canAffordMoney } from '@/lib/money';
import { isCarRoadType, isRoadType } from '@/lib/roadTypes';
import { getBuildingSize, isElevatedTool, matchesTrackType, placeBuilding, placeSubway, placeZoneArea } from '@/lib/simulation';
import { TOOL_INFO, type BuildingType, type GameState } from '@/types/game';
import { createBuildingOriginFinder } from '../buildingHelpers';
import type { DistrictMap } from '../districtMap';
import { sketchAnchor } from '../elevatedSketch';
import { isDrawingRoad, roadKind } from '../roadSketch';
import { roadSelection } from '../roadSelection';
import { ROAD_HALF_WIDTH } from '../streetDimensions';
import { toolForTile, type SamplePoint } from '../toolSampling';
import { buildStraightPath, trackPreview, type TrackDrag } from '../trackDrag';
import type { useRoadSketch } from '../useRoadSketch';
import type { useTerrainStroke } from '../useTerrainStroke';
import type { EditorPreview } from './editorLayer';
import { buildingBrushDraft } from './buildingBrush';
import { planBuildingSite, type BuildingPoint } from './buildingSite';
import { bindEntranceRoads } from '../entrances';
import { supportsFreeLot, roadsideLot, buildingLot } from '../roadsideLots';

type PreviewInput = {
  state: GameState;
  hover: (SamplePoint & BuildingPoint) | null;
  selectedTile: SamplePoint | null;
  districtMap?: DistrictMap | null;
  pickingTool: boolean;
  blueprintStamp: BlueprintSlot | null;
  road: Pick<ReturnType<typeof useRoadSketch>, 'active' | 'preview' | 'invalid' | 'sketch' | 'elevated'> & {
    fenceCells?: Pt[] | null;
    keepDeck?: boolean;
    height?: DeckLevel;
    startHeight?: DeckLevel;
    access?: RoadAccess;
  };
  terrain: Pick<ReturnType<typeof useTerrainStroke>, 'active' | 'preview' | 'invalid'>;
  drag: TrackDrag | null;
  linear: boolean;
  zoning: boolean;
  brush: BuildingPoint[];
};

const zones = {
  zone_residential: ['residential', 0x43e098],
  zone_commercial: ['commercial', 0x5ca7ff],
  zone_industrial: ['industrial', 0xffb345],
  zone_dezone: ['none', 0xff9867],
} as const;

function rect(a: Pt, b: Pt) {
  const tiles: Pt[] = [];
  for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) {
    for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) tiles.push({ x, y });
  }
  return tiles;
}

function footprint(p: Pt, type: BuildingType, grid?: GameState['grid']) {
  if (grid && siteTile(grid, p.x, p.y)?.building.freeLot) return [p];
  const { width, height } = getBuildingSize(type, grid, p.x, p.y);
  return rect(p, { x: p.x + width - 1, y: p.y + height - 1 });
}

function previewLots(state: GameState, origins: Iterable<Pt>) {
  bindEntranceRoads(state.grid, state.roadNet);
  const lots: BuildingLot[] = [];
  for (const { x, y } of origins) {
    const lot = roadsideLot(state.grid, x, y) ?? buildingLot(state.grid, x, y);
    if (lot) lots.push(lot);
  }
  return lots.length ? lots : undefined;
}

// 不在悬停时调用会复制整座城市的 bulldozeTile。只沿目标建筑、道路边或桥隧展开。
function removal(state: GameState, path: Pt[]): EditorPreview {
  const { grid, roadNet, gridSize } = state;
  const cells = new Map<string, Pt>();
  const add = ({ x, y }: Pt) => cells.set(`${x},${y}`, { x, y });
  const findOrigin = createBuildingOriginFinder(grid,gridSize);
  let cost = 0, level: RoadLevel = 0;
  for (const { x, y } of path) {
    const tile = siteTile(grid, x, y);
    if (!tile || cells.has(`${x},${y}`)) continue;
    const type = tile.building.type;
    if (!tile.elevated && (type === 'water' || (type === 'grass' && tile.zone === 'none'))) continue;
    cost += TOOL_INFO.bulldoze.cost;
    add(tile);
    if (tile.building.freeLot) continue;
    if (tile.elevated) {
      const top = tile.upperRoads?.at(-1) ?? tile.elevated;
      level = deckLevel(top);
      if (hasRampPair(grid, x, y)) {
        const { dx, dy } = ELEVATED_DIR_STEP[rampHighDirection(top)];
        for (let i = 0; i < rampLength(top); i++) {
          const offset = i - rampIndex(top);
          add({ x: x + dx * offset, y: y + dy * offset });
        }
      }
      continue;
    }
    const edge = tile.roadEdgeId && roadNet?.edges[tile.roadEdgeId];
    if (edge && roadNet) {
      const ends = edgeEndpoints(roadNet, edge);
      if (ends) for (const p of rasterizeCurve(ends.a, ends.b, ends.ctrl).spans) {
        if (grid[p.y]?.[p.x]?.roadEdgeId === edge.id) add(p);
      }
    } else if (tile.terrainSpan || type === 'bridge' || isCarRoadType(type)) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const axis = dx ? 'ns' : 'ew';
        if ((tile.terrainSpan || type === 'bridge') && tile.building.bridgeOrientation !== axis) continue;
        for (let tx = x + dx, ty = y + dy; ; tx += dx, ty += dy) {
          const next = grid[ty]?.[tx];
          if (!next || next.building.bridgeOrientation !== axis || (!next.terrainSpan && next.building.type !== 'bridge')) break;
          add(next);
        }
      }
    } else if (type === 'empty') {
      const owner = findOrigin(x, y);
      if (owner) footprint({x:owner.originX,y:owner.originY},owner.buildingType,grid).forEach(add);
    } else footprint(tile, type, grid).forEach(add);
  }
  return {
    tiles: cells.size ? [...cells.values()] : path, valid: cells.size > 0 && canAffordMoney(state.stats.money, cost),
    lots: previewLots(state, cells.values()), level, removal: true, color: 0xff865f,
  };
}

function track(state: GameState, tiles: Pt[]): EditorPreview {
  const { selectedTool: tool, grid, stats } = state;
  if (isElevatedRoadTool(tool)) {
    return { tiles, valid: planElevatedRoad(grid, tiles, tool, stats.money).ok, level: 1, color: 0x56dfff };
  }
  const elevated = isElevatedTool(tool);
  const status = tool === 'subway' ? null : trackPreview(grid, tiles, tool);
  let cost = 0;
  const valid = tiles.every(({ x, y }, i) => {
    const tile = grid[y]?.[x];
    if (!tile || status?.[i] === 'invalid') return false;
    if (status?.[i] === 'valid') return true; // 自动架桥，不按地面格收费。
    if (tool === 'subway') {
      if (tile.hasSubway) return true;
      if (placeSubway(state, x, y) === state) return false;
    } else if (elevated) {
      if (tile.elevated?.type === 'rail' && (tool === 'rail_elevated' || tool === 'hsr_elevated')) return true;
    } else {
      const type = tile.building.type;
      if (isRoadType(tool) && isRoadType(type)) return true;
      if (tool === 'rail' && tile.hasRailOverlay) return true;
      if ((tool === 'hsr' || tool === 'rail') && matchesTrackType(tile, tool)) return true;
      if (type === tool) return true;
      if (placeBuilding(state, x, y, tool === 'hsr' ? 'rail' : tool as BuildingType, null) === state) return false;
    }
    cost += TOOL_INFO[tool].cost;
    return true;
  });
  return { tiles, valid: valid && canAffordMoney(stats.money, cost), level: elevated ? 1 : 0,
    color: elevated || status?.includes('valid') ? 0x56dfff : undefined };
}

/** 输入和输出均为世界格坐标，按路径绘制的道路和围栏保留小数。 */
export function buildPreview({
  state, hover, selectedTile, districtMap, pickingTool, blueprintStamp, road, terrain, drag, linear, zoning, brush,
}: PreviewInput): EditorPreview | null {
  const { grid, selectedTool: tool, stats } = state;
  if (road.active) {
    const elevated = isElevatedRoadTool(tool);
    const level = elevated ? road.elevated?.path[0]?.height ?? road.height ?? 1 : 0;
    const fence = isWall(tool);
    const radius = elevated && road.access && road.access !== 'both' ? ROAD_HALF_WIDTH.road_ramp
      : isDrawingRoad(tool) ? ROAD_HALF_WIDTH[roadKind(tool)] : .12;
    const start = road.sketch?.a ?? hover;
    const end = road.sketch?.b;
    const first = road.elevated?.path[0];
    const startLevel = first?.startHeight ?? start?.deckHeight ?? road.startHeight ?? level;
    const target = (p: Pt, height: DeckLevel) => sketchAnchor(grid[p.y]?.[p.x], height, road.access ?? 'both', road.keepDeck);
    const route = road.preview;
    if (elevated && route) {
      const points = [{ x: route.ax, y: route.ay }, { x: route.bx, y: route.by }];
      const plan = road.elevated?.plan;
      const levels = points.map((p, i) => {
        const step = plan?.ok && plan.steps[i === 0 ? 0 : plan.steps.length - 1];
        if (step) return step.kind === 'build' ? deckLevel(step.layer) : step.kind === 'existing' ? step.level : 0;
        return target(p, i === 0 ? startLevel : level).level;
      });
      const handles = { points, levels, radius: Math.min(radius, .26) };
      if (road.elevated?.plan.ok) return {
        tiles: road.elevated.path, valid: !road.invalid, level, deckPlan: road.elevated.plan, handles,
      };
      // 无效路线只画草稿，端点圆心仍贴住可接入的地面路或桥面。
      return { curve: route, tiles: [], handles, valid: false, level: levels[0] === levels[1] ? levels[0] : 0 };
    }
    if (route) return { curve: route, tiles: road.fenceCells ?? [], valid: !road.invalid, level, fence };
    if (!start) return null;
    const points = end && (start.x !== end.x || start.y !== end.y) ? [start, end] : [start];
    const anchor = elevated && target(start, startLevel);
    const levels = anchor ? [anchor.level, 0 as const] : undefined;
    return { tiles: [], handles: { points, radius, ...(levels && { levels }) }, valid: true,
      color: anchor && anchor.attached ? 0x43efbc : 0x72e1ff, level, fence };
  }
  if (terrain.active) {
    const plan = terrain.preview;
    if (!plan) return null;
    return { tiles: plan.changes?.length ? plan.changes : plan.path, valid: !terrain.invalid,
      color: tool === 'terrain_lower' ? 0xffbe66 : tool === 'terrain_river' || !plan.changes ? 0x72e1ff : undefined };
  }
  const active = drag?.tool === tool ? drag : null;
  const at: PreviewInput['hover'] = hover ?? active?.end ?? brush[0] ?? (tool === 'select' && !districtMap && !pickingTool && !blueprintStamp
    ? selectedTile : null);
  if (!at) return null;
  const tile = siteTile(grid, at.x, at.y);
  if (!tile) return null;
  if (districtMap) {
    if (districtMap.mode === 'inspect') return null;
    return { tiles: active ? rect(active.start, active.end) : [at], valid: true,
      color: districtMap.mode === 'erase' ? 0xff8791 : 0xd7faff };
  }
  if (blueprintStamp) {
    const tiles = blueprintStamp.tiles.filter(t => !t.skip).map(({ dx, dy }) => ({ x: at.x + dx, y: at.y + dy }));
    const lots = (blueprintStamp.freeBuildings ?? []).map(({ freeLot: [x, y, yaw], type }) =>
      makeLot(at.x + x, at.y + y, getBuildingSize(type).width, [at.x + x, at.y + y, yaw]));
    return { tiles, lots: lots.length ? lots : undefined, valid: validateBlueprintPlacement(state, blueprintStamp, at.x, at.y).ok, color: 0x60ceff };
  }
  if (pickingTool) {
    const elevated = !!at.elevated;
    const sample = toolForTile(tile, elevated, at.deckHeight);
    return {
      tiles: elevated ? [at] : footprint(at, tile.building.type, state.grid),
      level: elevated ? at.deckHeight ?? deckLevel(tile.upperRoads?.at(-1) ?? tile.elevated) : 0,
      lots: elevated ? undefined : previewLots(state, [at]),
      valid: !!sample && canAffordMoney(stats.money, TOOL_INFO[sample].cost),
      color: 0x5eead4,
    };
  }
  if (tool === 'select') {
    const elevated = !!tile.elevated && ((hover ?? selectedTile)?.elevated ?? true);
    return {
      tiles: elevated ? [at] : footprint(at, tile.building.type, state.grid),
      level: elevated ? (hover ?? selectedTile)?.deckHeight ?? deckLevel(tile.upperRoads?.at(-1) ?? tile.elevated) : 0,
      lots: elevated ? undefined : previewLots(state, [at]),
      valid: true, selection: true, road: selectedTile && !hover && !tile.building.freeLot ? roadSelection(state, selectedTile) : undefined,
    };
  }
  if (zoning && Object.hasOwn(zones, tool)) {
    const [zone, color] = zones[tool as keyof typeof zones];
    const start = active?.start ?? at, end = active?.end ?? at;
    // 用实际的不可变分区操作计算跳过的障碍、预算截断和整栋取消分区的范围。
    const next = placeZoneArea(state, start, end, zone, TOOL_INFO[tool].cost);
    if (next === state) return { tiles: rect(start, end), valid: false };
    const tiles: Pt[] = [];
    for (let y = 0; y < grid.length; y++) if (next.grid[y] !== grid[y]) {
      for (let x = 0; x < grid.length; x++) if (next.grid[y][x] !== grid[y][x]) tiles.push({ x, y });
    }
    return { tiles, valid: true, color };
  }
  if (linear || isElevatedTool(tool)) {
    return track(state, active ? buildStraightPath(active.start, active.end, active.axis) : [at]);
  }
  const path = brush.length ? brush : [at];
  if (tool === 'bulldoze') return removal(state, path);
  if (tool === 'tree' || tool === 'zone_water' || tool === 'zone_land') {
    const tiles = path.filter(({ x, y }) => {
      const t = grid[y]?.[x];
      if (!t) return false;
      if (tool === 'zone_land') return t.building.type === 'water';
      if (tool === 'tree') return t.building.type !== 'tree' && placeBuilding(state, x, y, tool, null) !== state;
      return !t.building.freeLot && !freeLotTouchesCell(grid, x, y) && t.building.type !== 'water' && t.building.type !== 'bridge' && !t.elevated?.ramp &&
        !t.terrainSpan && !isTerrainApproach(grid, x, y) && terrainLevel(t) === 0;
    });
    return { tiles: tiles.length ? tiles : path, valid: tiles.length > 0 && canAffordMoney(stats.money, tiles.length * TOOL_INFO[tool].cost),
      color: tool === 'zone_water' ? 0x57c6ff : undefined };
  }
  if (tool === 'expand_city' || tool === 'shrink_city') return null;
  // placeBuilding 只复制受影响的行与地块，同时覆盖临水、公交接入、坡度和占地校验。
  const type = tool as BuildingType;
  if (brush.length > 1) {
    const { origins, draft } = buildingBrushDraft(state, brush);
    if (origins.length) {
      return { lots: previewLots(draft, origins), tiles: origins.flatMap(p => footprint(p, type, draft.grid)), valid: true };
    }
  }
  const { draft, origin, rejected, reason } = planBuildingSite(state, brush.at(-1) ?? at);
  const affordable = canAffordMoney(stats.money, TOOL_INFO[tool].cost);
  const valid = draft !== state && affordable;
  const lots = draft !== state ? previewLots(draft, [origin]) : rejected ? [rejected] : undefined;
  let siteHint: string | undefined;
  if (supportsFreeLot(type)) {
    const { width, height } = getBuildingSize(type);
    if (!affordable) siteHint = '资金不足';
    else if (!valid) siteHint = `${reason ? reason + '，' : '此处'}放不下 ${width}×${height} 地块`;
    else if (isParkingBuildingType(type)) {
      const connected = parkingEntrance(draft.grid, origin.x, origin.y, width);
      siteHint = type === 'bike_parking'
        ? connected ? '车棚入口已接路' : '可先建造，需补接骑行道路'
        : connected ? '车场入口已接机动车道' : '可先建造，需补接机动车道';
    } else if (lots) {
      const degrees = (Math.round(lots[0].yaw * 180 / Math.PI) + 360) % 360;
      siteHint = hover?.yaw === undefined && roadsideLot(draft.grid, origin.x, origin.y) ? `沿街对齐 · ${degrees}°` : '自由放置';
    }
  }
  return { tiles: origin.freeLot || rejected ? [] : footprint(origin, type), valid, lots, siteHint };
}
