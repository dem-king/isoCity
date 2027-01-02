/**
 * 蓝图库（ISOCITY_REALISM_PLAN.md §6）
 *
 * - 把选区内满意街区捕获为可复用「印章」：记录每格的用地/建筑/等级/朝向/人口岗位/轨道叠层
 * - 附带等距缩略图（canvas → dataURL）、名称与备注
 * - 多槽持久化到 localStorage；放置时做边界/占用校验，垫在草地/树木（或水域）上
 * - 与撤销栈协同：每次放置蓝图算一次可撤销操作
 */

import type { Building, BuildingType, ElevatedLayer, GameState, Tile, ZoneType } from '@/types/game';
import { isWall } from './districts';
import { lotCells, lotRadius, makeLot, nearbyFixedLots, type FreeLot } from './freeLots';
import { bindFreeBuildings, freeBuildings, nextBuildingId, type FreeBuilding } from './freeBuildings';
import { validFreeBuildings } from '@/lib/freeBuildingSave';
import { canPlaceFreeLot, lotPoint } from '@/components/game/roadsideLots';
import {
  deckLevel, ELEVATED_DIR_STEP, ELEVATED_DIRS, hasRampPair, isElevatedRoadKind, rampHighDirection, rampIndex,
  rampLength, type ElevatedCurveKnot, type ElevatedDir,
} from './elevated';
import { isDeckLevel, levelKey, MAX_DECKS, MIN_CLEARANCE_METERS, rampSpan } from './roadHeight';
import { normalizeRoadName } from './roadNames';
import { validFencePaths, type FencePaths } from './types/decorations';
import { isOrientedDecorType } from './types/orientation';
import { isParcel, MAX_LOT_SIDE } from './types/sports';
import { getBuildingSize } from '@/lib/buildingSize';
import { terrainBuildError, terrainToolKind } from './terrainBuild';
import { terrainLevel, terrainWaterBodies } from './terrain';
import { edgeEndpoints, rasterizeCurve, reassignFreeRoadTiles } from '@/games/isocity/roadNet';

export const BLUEPRINTS_STORAGE_KEY = 'isocity-blueprints-v1';
export const MAX_BLUEPRINT_DIM = MAX_LOT_SIDE;
export const MAX_BLUEPRINTS = 24;

export interface BlueprintTile {
  dx: number;
  dy: number;
  zone: ZoneType;
  building: BuildingType;
  level: number;
  flipped?: boolean;
  orientation?: Building['orientation'];
  fencePaths?: FencePaths;
  /** 建筑风格（renderConfig 风格包 id）；缺省为原版 */
  style?: string;
  population: number;
  jobs: number;
  powered?: boolean;
  watered?: boolean;
  hasRailOverlay?: boolean;
  /** 高架层（高架道路 / 匝道 / 高架轨道） */
  elevated?: ElevatedLayer;
  upperRoads?: ElevatedLayer[];
  roadDirection?: Building['roadDirection'];
  /** 不可复制的格（桥等），放置时跳过且不参与占用校验 */
  skip?: boolean;
}

export interface BlueprintSlot {
  id: string;
  name: string;
  note: string;
  width: number;
  height: number;
  tiles: BlueprintTile[];
  /** 地块中心相对蓝图左上角的格心，朝向不变。每次落章重新分配实体 ID。 */
  freeBuildings?: FreeBuilding[];
  /** 等距缩略图 dataURL；SSR/失败时为空串 */
  thumbnail: string;
  createdAt: number;
  updatedAt: number;
  sourceCity?: string;
}

export interface CaptureBlueprintInput {
  grid: Tile[][];
  gridSize: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
  name: string;
  note?: string;
  cityName?: string;
}

export type CaptureBlueprintResult =
  | { ok: true; slot: BlueprintSlot }
  | { ok: false; reason: string };

export type PasteBlueprintResult =
  | { ok: true; state: GameState }
  | { ok: false; state: GameState; reason: string };

function createId(): string {
  return `bp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// 格心相对坐标无需随印章平移。深拷贝以隔离原城、蓝图槽和各次落章。
function copyFencePaths(paths: FencePaths): FencePaths {
  return paths.map(path => path.map(({ x, y }) => ({ x, y })));
}

function translateLot([cx, cz, yaw]: FreeLot, dx: number, dy: number): FreeLot {
  return [cx + dx, cz + dy, yaw];
}

function footprint(b: FreeBuilding) {
  return makeLot(b.freeLot[0], b.freeLot[1], getBuildingSize(b.type).width, b.freeLot);
}

/** 创建一枚「已完工」的印章建筑（保留等级/朝向/人口岗位，便于落位后立刻可读） */
function createStampedBuilding(
  type: BuildingType,
  level: number,
  opts?: {
    flipped?: boolean;
    population?: number;
    jobs?: number;
    powered?: boolean;
    watered?: boolean;
    style?: string;
  }
): Building {
  return {
    type,
    level,
    population: opts?.population ?? 0,
    jobs: opts?.jobs ?? 0,
    powered: opts?.powered ?? false,
    watered: opts?.watered ?? false,
    onFire: false,
    fireProgress: 0,
    age: 0,
    constructionProgress: 100,
    abandoned: false,
    flipped: opts?.flipped,
    ...(opts?.style ? { style: opts.style } : {}),
  };
}

/** 蓝图不能把桥直接盖到用户城市里（桥有跨度/朝向等上下文），捕获时跳过 */
function isSkippableForBlueprint(type: BuildingType): boolean {
  return type === 'bridge';
}

// ---------------------------------------------------------------------------
// 缩略图
// ---------------------------------------------------------------------------

const ROAD_COLORS: Partial<Record<BuildingType, string>> = {
  road: '#94a3b8',
  road_oneway: '#cbd5e1',
  avenue: '#e2e8f0',
  highway: '#64748b',
  road_ramp: '#7c8798',
  dirt_road: '#a3815c',
  cobblestone_road: '#b3a394',
  pedestrian_path: '#f5d78e',
  bike_lane: '#5eead4',
  community_road: '#a3b1a0',
  community_path: '#dfb99e',
  fire_lane: '#facc15',
  garage_ramp: '#94a3b8',
  rail: '#a78bfa',
};

const SERVICE_COLORS: Partial<Record<BuildingType, string>> = {
  police_station: '#60a5fa',
  fire_station: '#f87171',
  hospital: '#f472b6',
  school: '#c084fc',
  university: '#a855f7',
  power_plant: '#fbbf24',
  nuclear_plant: '#facc15',
  water_tower: '#38bdf8',
  water_treatment: '#0ea5e9',
  sewage_treatment: '#fb923c',
  recycling_center: '#4ade80',
  green_energy_plant: '#86efac',
  desalination_plant: '#67e8f9',
  logistics_center: '#fdba74',
  subway_station: '#fde047',
  rail_station: '#c4b5fd',
};

function tileThumbnailColor(tile: Pick<BlueprintTile, 'building' | 'zone' | 'skip'>): string {
  if (tile.skip) return '#334155';
  const b = tile.building;
  if (ROAD_COLORS[b]) return ROAD_COLORS[b] as string;
  if (SERVICE_COLORS[b]) return SERVICE_COLORS[b] as string;
  if (b === 'water') return '#1d4ed8';
  if (b === 'tree') return '#16803c';
  if (b === 'grass' || b === 'empty') {
    if (tile.zone === 'residential') return '#14532d';
    if (tile.zone === 'commercial') return '#0c4a6e';
    if (tile.zone === 'industrial') return '#78350f';
    return '#1e3a2f';
  }
  // 按分区类别给建筑上色（住宅绿 / 商业蓝 / 工业橙）
  if (b.startsWith('house') || b.startsWith('mansion') || b.startsWith('apartment') || b === 'cabin_house') {
    return '#4ade80';
  }
  if (
    b.startsWith('shop') || b.startsWith('office') || b === 'mall' || b.startsWith('high_tech') ||
    b.startsWith('research') || b.startsWith('data_center') || b === 'future_city'
  ) {
    return '#38bdf8';
  }
  if (
    b.startsWith('factory') || b === 'warehouse' || b === 'industrial_complex' || b === 'chemical_plant' ||
    b === 'eco_factory' || b === 'heavy_factory' || b === 'tank_factory' || b === 'aircraft_hangar'
  ) {
    return '#f59e0b';
  }
  if (b === 'construction_site') return '#d97706';
  // 公园 / 装饰 / 其他市政
  if (tile.zone === 'residential') return '#22c55e';
  if (tile.zone === 'commercial') return '#0ea5e9';
  if (tile.zone === 'industrial') return '#f59e0b';
  return '#a3e635';
}

/** 生成等距缩略图 dataURL（浏览器环境）；失败返回空串 */
export function renderBlueprintThumbnail(
  tiles: Array<Pick<BlueprintTile, 'dx' | 'dy' | 'building' | 'zone' | 'skip'>>,
  width: number,
  height: number,
  buildings: readonly FreeBuilding[] = []
): string {
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // 背景：深色渐变
    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#111827');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const span = Math.max(1, width + height);
    const cellW = Math.max(4, Math.min(26, (canvas.width - 20) / span));
    const cellH = cellW / 2;
    const originX = canvas.width / 2;
    const originY = (canvas.height - (width + height) * cellH) / 2 + cellH;

    // 按 y 递增（远→近）绘制，保证遮挡正确
    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) {
        const tile = tiles[dy * width + dx];
        if (!tile) continue;
        const cx = originX + (dx - dy) * (cellW / 2);
        const cy = originY + (dx + dy) * (cellH / 2);
        const color = tileThumbnailColor(tile);
        ctx.beginPath();
        ctx.moveTo(cx, cy - cellH / 2);
        ctx.lineTo(cx + cellW / 2, cy);
        ctx.lineTo(cx, cy + cellH / 2);
        ctx.lineTo(cx - cellW / 2, cy);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.55)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }
    for (const b of buildings) {
      const lot = footprint(b);
      const r = lot.size / 2;
      ctx.beginPath();
      for (const [u, v] of [[-r, -r], [r, -r], [r, r], [-r, r]]) {
        const { x, z } = lotPoint(lot, u, v);
        ctx.lineTo(originX + (x - z) * cellW / 2, originY + (x + z) * cellH / 2);
      }
      ctx.closePath();
      ctx.fillStyle = tileThumbnailColor({ building: b.type, zone: 'none' });
      ctx.fill();
      ctx.stroke();
    }
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// 捕获 / 放置
// ---------------------------------------------------------------------------

export function captureBlueprint(input: CaptureBlueprintInput): CaptureBlueprintResult {
  const { grid, gridSize, originX, originY, width, height } = input;
  if (!Number.isFinite(originX) || !Number.isFinite(originY) || !Number.isFinite(width) || !Number.isFinite(height)) {
    return { ok: false, reason: '选区参数无效' };
  }
  const ox = Math.floor(originX);
  const oy = Math.floor(originY);
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (w < 1 || h < 1) return { ok: false, reason: '选区宽高至少为 1 格' };
  if (w > MAX_BLUEPRINT_DIM || h > MAX_BLUEPRINT_DIM) {
    return { ok: false, reason: `单选区最大 ${MAX_BLUEPRINT_DIM}×${MAX_BLUEPRINT_DIM} 格` };
  }
  if (ox < 0 || oy < 0 || ox + w > gridSize || oy + h > gridSize) {
    return { ok: false, reason: `选区超出地图范围（地图 ${gridSize}×${gridSize}）` };
  }

  // 选区边界沿格边。只圈到旋转后的一角时也要提示用户扩选。
  const inside = (x: number, y: number) => x >= ox && x < ox + w && y >= oy && y < oy + h;
  const buildings: FreeBuilding[] = [];
  for (const b of freeBuildings(grid)) {
    const lot = footprint(b);
    const r = lotRadius(lot);
    if (lot.cx + r < ox - .5 || lot.cz + r < oy - .5 || lot.cx - r > ox + w - .5 || lot.cz - r > oy + h - .5) continue;
    const selected = inside(Math.round(lot.cx), Math.round(lot.cz));
    for (const { x, y } of lotCells(lot)) {
      if (inside(x, y) !== selected) return { ok: false, reason: '请将整个建筑一起选入蓝图' };
    }
    if (selected) buildings.push({
      ...createStampedBuilding(b.type, b.level, b), id: b.id, freeLot: translateLot(b.freeLot, -ox, -oy),
    });
  }

  const tiles: BlueprintTile[] = [];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const tile = grid[oy + dy]?.[ox + dx];
      if (!tile) {
        tiles.push({
          dx, dy, zone: 'none', building: 'grass', level: 0, population: 0, jobs: 0, skip: true,
        });
        continue;
      }
      const b = tile.building;
      if (isParcel(b.type)) {
        const { width, height } = getBuildingSize(b.type, grid, ox + dx, oy + dy);
        if (dx + width > w || dy + height > h) return { ok:false, reason:'请将整个建筑一起选入蓝图' };
      }
      if (tile.elevated?.ramp === 'both') {
        const step = ELEVATED_DIR_STEP[rampHighDirection(tile.elevated)];
        const outside = (offset: number) => dx + step.dx * offset < 0 || dx + step.dx * offset >= w ||
          dy + step.dy * offset < 0 || dy + step.dy * offset >= h;
        const index = rampIndex(tile.elevated);
        if (outside(-index) || outside(rampLength(tile.elevated) - index - 1) || !hasRampPair(grid, ox + dx, oy + dy)) {
          return { ok: false, reason: '请将整段坡道一起选入蓝图' };
        }
      }
      if (tile.terrainSpan || isSkippableForBlueprint(b.type)) {
        tiles.push({
          dx, dy, zone: tile.zone, building: 'grass', level: 0, population: 0, jobs: 0, skip: true,
        });
        continue;
      }
      tiles.push({
        dx,
        dy,
        zone: tile.zone,
        building: b.type,
        level: b.level ?? 0,
        flipped: b.flipped,
        roadDirection: b.roadDirection,
        orientation: b.orientation,
        fencePaths: b.fencePaths && copyFencePaths(b.fencePaths),
        style: b.style,
        population: b.population ?? 0,
        jobs: b.jobs ?? 0,
        powered: b.powered,
        watered: b.watered,
        hasRailOverlay: tile.hasRailOverlay,
        elevated: tile.elevated ? structuredClone(tile.elevated) : undefined,
        upperRoads: tile.upperRoads && structuredClone(tile.upperRoads),
      });
    }
  }

  const now = Date.now();
  const name = (input.name || '').trim() || `蓝图 ${new Date(now).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
  const slot: BlueprintSlot = {
    id: createId(),
    name,
    note: (input.note || '').trim(),
    width: w,
    height: h,
    tiles,
    freeBuildings: buildings.length ? buildings : undefined,
    thumbnail: renderBlueprintThumbnail(tiles, w, h, buildings),
    createdAt: now,
    updatedAt: now,
    sourceCity: input.cityName,
  };
  return { ok: true, slot };
}

// 自由道路落章时会转成普通道路。先试放印章中的道路和普通建筑，
// 再按实际位置逐栋检查自由建筑，防止路面或同一印章内的邻楼穿过地块。
function freeLotError(state: GameState, bp: BlueprintSlot, ox: number, oy: number) {
  if (!validFreeBuildings(bp.freeBuildings, bp.width, bp.height)) return '蓝图中的建筑位置或朝向无效';
  if (!bp.freeBuildings?.length) return;
  const grid = state.grid.slice();
  bindFreeBuildings(grid, state.freeBuildings);
  for (let y = oy; y < oy + bp.height; y++) grid[y] = grid[y].slice();
  for (const t of bp.tiles) {
    if (t.skip) continue;
    const x = ox + t.dx, y = oy + t.dy;
    grid[y][x] = { ...grid[y][x], building: createStampedBuilding(t.building, t.level),
      zone: t.zone, elevated: t.elevated, hasRailOverlay: t.hasRailOverlay };
  }
  for (const b of bp.freeBuildings) {
    if (!canPlaceFreeLot(grid, state.roadNet, b.type, translateLot(b.freeLot, ox, oy))) {
      return '自由建筑与道路、地形或其他建筑冲突';
    }
  }
}

/** 判断蓝图落到 (originX, originY) 是否与现有城市冲突；返回可覆盖的冲突格数 */
export function validateBlueprintPlacement(
  state: GameState,
  bp: BlueprintSlot,
  originX: number,
  originY: number
): { ok: boolean; reason?: string; conflicts?: number } {
  const size = state.gridSize;
  if (originX < 0 || originY < 0 || originX + bp.width > size || originY + bp.height > size) {
    return { ok: false, reason: `蓝图 ${bp.width}×${bp.height} 超出地图范围（${size}×${size}）` };
  }
  let conflicts = 0;
  // 整个印章只扫描一次附近的自由地块，避免对每个目标格逐一查找邻楼。
  const covered = new Set<number>();
  const cx = originX + (bp.width - 1) / 2, cz = originY + (bp.height - 1) / 2;
  for (const lot of nearbyFixedLots(state.grid, cx, cz, Math.max(bp.width, bp.height) / 2)) {
    for (const { x, y } of lotCells(lot)) covered.add(y * size + x);
  }
  const occupied = bp.tiles.some(t => isParcel(t.building))
    ? new Set(bp.tiles.filter(t => t.building === 'empty' && !t.skip).map(t => t.dy * bp.width + t.dx)) : null;
  for (let i = 0; i < bp.tiles.length; i++) {
    const bt = bp.tiles[i];
    if (bt.skip) continue;
    if (bt.dx < 0 || bt.dy < 0 || bt.dx >= bp.width || bt.dy >= bp.height) {
      return { ok: false, reason: '蓝图中的地块坐标无效' };
    }
    if (bt.fencePaths !== undefined && (!isWall(bt.building) || !validFencePaths(bt.fencePaths))) {
      return { ok: false, reason: '蓝图中的围栏路径无效' };
    }
    const tx = originX + bt.dx;
    const ty = originY + bt.dy;
    const target = state.grid[ty]?.[tx];
    const plainGrass = bt.building === 'grass' && bt.zone === 'none' && !bt.elevated && !bt.hasRailOverlay;
    if (!target || target.elevated || (!plainGrass && covered.has(ty * size + tx))) {
      conflicts++;
      continue;
    }
    const targetType = target.building.type;
    if (bt.building !== 'empty' && !plainGrass) {
      const { width, height } = getBuildingSize(bt.building);
      if (occupied && isParcel(bt.building)) {
        if (bt.dx + width > bp.width || bt.dy + height > bp.height) return { ok:false, reason:'蓝图缺少建筑占地' };
        for (let y = 0; y < height; y++) for (let x = y ? 0 : 1; x < width; x++) {
          if (!occupied.has((bt.dy + y) * bp.width + bt.dx + x)) return { ok:false, reason:'蓝图缺少建筑占地' };
        }
      }
      const kind = bt.elevated ? 'elevated' : terrainToolKind(bt.building);
      const error = terrainBuildError(state.grid, tx, ty, width, height, kind);
      if (error) return { ok: false, reason: error };
    }
    if (bt.building === 'water') {
      if (terrainLevel(target) > 0) return { ok: false, reason: '水面只能放在零高度地块上' };
      if (!(targetType === 'grass' || targetType === 'tree' || targetType === 'water')) conflicts++;
    } else if (!(targetType === 'grass' || targetType === 'tree')) {
      conflicts++;
    }
  }
  if (conflicts > 0) {
    return {
      ok: false,
      conflicts,
      reason: `目标区域有 ${conflicts} 格被占用（蓝图只能盖在草地/树木上，水域格可覆盖草地/树木/水面）`,
    };
  }
  const error = freeLotError(state, bp, originX, originY);
  return error ? { ok: false, reason: error } : { ok: true, conflicts: 0 };
}

/** 把蓝图印章盖到城市上；不修改原 state，返回新 state */
export function applyBlueprintToState(
  state: GameState,
  bp: BlueprintSlot,
  originX: number,
  originY: number
): PasteBlueprintResult {
  const ox = Math.floor(originX);
  const oy = Math.floor(originY);
  const validation = validateBlueprintPlacement(state, bp, ox, oy);
  if (!validation.ok) {
    return { ok: false, state, reason: validation.reason ?? '无法放置蓝图' };
  }

  const newGrid: Tile[][] = state.grid.slice();
  const clonedRows = new Set<number>();

  // 自由道路：印章覆盖到的自由道路边整条移除（蓝图把自由道路压平为普通网格道路，避免残留曲线压在建筑上）
  let netAfter = state.roadNet;
  if (netAfter) {
    const doomed = new Set<string>();
    for (const edge of Object.values(netAfter.edges)) {
      const ends = edgeEndpoints(netAfter, edge);
      if (!ends) continue;
      const { spans } = rasterizeCurve(ends.a, ends.b, ends.ctrl);
      if (spans.some((sp) => sp.x >= ox && sp.x < ox + bp.width && sp.y >= oy && sp.y < oy + bp.height)) {
        doomed.add(edge.id);
      }
    }
    if (doomed.size > 0) {
      const edges: typeof netAfter.edges = {};
      for (const [id, e] of Object.entries(netAfter.edges)) {
        if (!doomed.has(id)) edges[id] = e;
      }
      const used = new Set<string>();
      for (const e of Object.values(edges)) {
        used.add(e.a);
        used.add(e.b);
      }
      const nodes: typeof netAfter.nodes = {};
      for (const [id, n] of Object.entries(netAfter.nodes)) {
        if (used.has(id)) nodes[id] = n;
      }
      netAfter = { ...netAfter, edges, nodes };
    }
  }

  for (let i = 0; i < bp.tiles.length; i++) {
    const bt = bp.tiles[i];
    if (bt.skip) continue;
    const tx = ox + bt.dx;
    const ty = oy + bt.dy;
    if (!clonedRows.has(ty)) {
      newGrid[ty] = state.grid[ty].map((tile) => ({ ...tile, building: { ...tile.building } }));
      clonedRows.add(ty);
    }
    const target = newGrid[ty][tx];
    delete target.roadTravel;
    delete target.roadEdgeId; // 蓝图印章把自由道路压平为普通网格道路

    target.elevated = bt.elevated && structuredClone(bt.elevated);
    target.upperRoads = bt.upperRoads && structuredClone(bt.upperRoads);
    if (bt.building === 'water') {
      target.zone = 'none';
      target.building = createStampedBuilding('water', 0);
      target.hasSubway = false;
      target.hasRailOverlay = false;
      target.pollution = 0;
      target.traffic = 0;
      target.landValue = 10;
      target.sim = undefined;
      continue;
    }

    const isPlaceholder = bt.building === 'empty';
    const level = bt.level || (isPlaceholder || bt.building === 'grass' || bt.building === 'tree' ? 0 : 1);
    target.zone = bt.zone;
    target.building = createStampedBuilding(bt.building, level, {
      flipped: bt.flipped,
      style: isPlaceholder ? undefined : bt.style,
      population: isPlaceholder ? 0 : bt.population ?? 0,
      jobs: isPlaceholder ? 0 : bt.jobs ?? 0,
      powered: bt.powered,
      watered: bt.watered,
    });
    if (bt.roadDirection) target.building.roadDirection = bt.roadDirection;
    if (bt.orientation !== undefined) target.building.orientation = bt.orientation;
    if (bt.fencePaths) target.building.fencePaths = copyFencePaths(bt.fencePaths);
    target.hasRailOverlay = bt.hasRailOverlay;
    target.pollution = 0;
    target.traffic = 0;
    target.sim = undefined;
  }

  // 清理落入印章区域的旧开发申请，避免当天对已盖章的格重复审批
  const maxX = ox + bp.width;
  const maxY = oy + bp.height;
  const devQueue = (state.devQueue ?? []).filter(
    (app) => !(app.tileX >= ox && app.tileX < maxX && app.tileY >= oy && app.tileY < maxY)
  );

  // 被移除的自由道路：其地块（含印章区域外的格子）退回草地；印章写入的格子没有 roadEdgeId，不受影响
  const finalGrid = netAfter !== state.roadNet ? reassignFreeRoadTiles(newGrid, netAfter) : newGrid;
  let buildings = state.freeBuildings;
  if (bp.freeBuildings?.length) {
    const first = nextBuildingId(buildings ?? []);
    buildings = [...(buildings ?? []), ...bp.freeBuildings.map((b, i) => ({
      ...b, id: first + i, freeLot: translateLot(b.freeLot, ox, oy),
    }))];
  }
  bindFreeBuildings(finalGrid, buildings);

  return {
    ok: true,
    state: {
      ...state,
      grid: finalGrid,
      freeBuildings: buildings,
      waterBodies: bp.tiles.some(t => !t.skip && t.building === 'water')
        ? terrainWaterBodies(finalGrid, state.terrainPreset, state.waterBodies) : state.waterBodies,
      roadNet: netAfter,
      devQueue,
      trips: [],
      roadStates: {},
    },
  };
}

// ---------------------------------------------------------------------------
// 本地多槽持久化
// ---------------------------------------------------------------------------

function validDir(value: unknown): value is ElevatedDir {
  return ELEVATED_DIRS.some(dir => dir === value);
}

function validDeckKnot(value: unknown): value is ElevatedCurveKnot {
  if (!value || typeof value !== 'object') return false;
  const { x, y, tx, ty } = value as ElevatedCurveKnot;
  return [x, y, tx, ty].every(n => Number.isFinite(n) && Math.abs(n) <= 2);
}

function sanitizeBlueprintElevated(raw: unknown): ElevatedLayer | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  const type = r.type;
  if (type !== 'road' && type !== 'highway' && type !== 'avenue' && type !== 'rail' && type !== 'station') return undefined;
  const out: ElevatedLayer = { type };
  if (type === 'rail') {
    if (r.railGrade === 'high_speed') out.railGrade = 'high_speed';
    return out;
  }
  if (type === 'station') {
    if (r.railGrade === 'high_speed') out.railGrade = 'high_speed';
    out.axis = r.axis === 'ew' ? 'ew' : 'ns';
    return out;
  }
  if (r.height !== undefined) {
    if (!isDeckLevel(r.height)) return;
    out.height = r.height;
  }
  if (r.baseLevel !== undefined && r.baseLevel !== 0) {
    if (r.ramp !== 'both' || !isDeckLevel(r.baseLevel) || r.baseLevel >= deckLevel(out)) return;
    out.baseLevel = r.baseLevel;
  }
  const names = r.roadNames as ElevatedLayer['roadNames'];
  const x = typeof names?.x === 'string' && normalizeRoadName(names.x);
  const y = typeof names?.y === 'string' && normalizeRoadName(names.y);
  if (x || y) out.roadNames = { ...(x && { x }), ...(y && { y }) };
  const direction = r.oneWay as ElevatedLayer['oneWay'];
  if (validDir(direction?.from) && validDir(direction?.to) && direction.from !== direction.to) {
    out.oneWay = { from: direction.from, to: direction.to };
  }
  const curve = r.curve as ElevatedLayer['curve'];
  if (!r.ramp && validDir(curve?.from) && validDir(curve?.to) && validDeckKnot(curve.a) && validDeckKnot(curve.b)) {
    out.curve = { from: curve.from, to: curve.to, a: curve.a, b: curve.b };
  }
  if (r.ramp === 'up' || r.ramp === 'down' || r.ramp === 'both') {
    if (r.ramp === 'both') {
      const length = rampSpan(deckLevel(out), out.baseLevel);
      if (r.slopeIndex === undefined && !out.baseLevel && deckLevel(out) === 1 &&
          (r.slopePart === 'low' || r.slopePart === 'high')) {
        out.slopePart = r.slopePart;
      } else {
        const i = r.slopeIndex;
        if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= length || r.slopeLength !== length) return;
        out.slopeIndex = i;
        out.slopeLength = length;
        if (!i) out.slopePart = 'low';
        else if (i === length - 1) out.slopePart = 'high';
      }
    }
    out.ramp = r.ramp;
    out.axis = r.axis === 'ew' ? 'ew' : 'ns';
    if (r.flipped === true) out.flipped = true;
  }
  return out;
}

function sanitizeSlot(raw: unknown): BlueprintSlot | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  const width = Number(r.width);
  const height = Number(r.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return null;
  if (!Array.isArray(r.tiles) || !validFreeBuildings(r.freeBuildings, width, height)) return null;
  const tiles: BlueprintTile[] = [];
  for (const t of r.tiles) {
    if (typeof t !== 'object' || t === null) continue;
    const tt = t as Record<string, unknown>;
    const building = (typeof tt.building === 'string' ? tt.building : 'grass') as BuildingType;
    const elevated = sanitizeBlueprintElevated(tt.elevated);
    const upperRoads: ElevatedLayer[] = [];
    if (isElevatedRoadKind(elevated) && !elevated.ramp && Array.isArray(tt.upperRoads)) {
      for (const raw of tt.upperRoads.slice(0, MAX_DECKS - 1)) {
        const e = sanitizeBlueprintElevated(raw);
        const previous = deckLevel(upperRoads.at(-1) ?? elevated);
        if (isElevatedRoadKind(e) && !e.ramp && levelKey(deckLevel(e)) - levelKey(previous) >= MIN_CLEARANCE_METERS * 10) {
          upperRoads.push(e);
        }
      }
    }
    tiles.push({
      dx: Number(tt.dx) || 0,
      dy: Number(tt.dy) || 0,
      zone: (typeof tt.zone === 'string' ? tt.zone : 'none') as ZoneType,
      building,
      level: Number(tt.level) || 0,
      flipped: tt.flipped === true ? true : undefined,
      orientation: isOrientedDecorType(building) && (tt.orientation === 0 || tt.orientation === 1) ? tt.orientation : undefined,
      fencePaths: isWall(building) && validFencePaths(tt.fencePaths) ? tt.fencePaths : undefined,
      style: typeof tt.style === 'string' && tt.style ? tt.style : undefined,
      population: Number(tt.population) || 0,
      jobs: Number(tt.jobs) || 0,
      powered: tt.powered === true ? true : undefined,
      watered: tt.watered === true ? true : undefined,
      hasRailOverlay: tt.hasRailOverlay === true ? true : undefined,
      elevated,
      upperRoads: upperRoads.length ? upperRoads : undefined,
      roadDirection: (building === 'road_ramp' || building === 'road_oneway') && validDir(tt.roadDirection) ? tt.roadDirection : undefined,
      skip: tt.skip === true ? true : undefined,
    });
  }
  return {
    id: r.id,
    name: r.name,
    note: typeof r.note === 'string' ? r.note : '',
    width,
    height,
    tiles,
    freeBuildings: r.freeBuildings,
    thumbnail: typeof r.thumbnail === 'string' ? r.thumbnail : '',
    createdAt: Number(r.createdAt) || Date.now(),
    updatedAt: Number(r.updatedAt) || Date.now(),
    sourceCity: typeof r.sourceCity === 'string' ? r.sourceCity : undefined,
  };
}

export function loadBlueprints(): BlueprintSlot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BLUEPRINTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const slots: BlueprintSlot[] = [];
    for (const item of parsed) {
      const slot = sanitizeSlot(item);
      if (slot) slots.push(slot);
    }
    return slots.slice(0, MAX_BLUEPRINTS);
  } catch {
    return [];
  }
}

export function saveBlueprints(slots: BlueprintSlot[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(BLUEPRINTS_STORAGE_KEY, JSON.stringify(slots.slice(0, MAX_BLUEPRINTS)));
    return true;
  } catch {
    return false;
  }
}

export function addBlueprint(slot: BlueprintSlot): BlueprintSlot[] {
  const next = [slot, ...loadBlueprints()].slice(0, MAX_BLUEPRINTS);
  saveBlueprints(next);
  return next;
}

export function updateBlueprintMeta(id: string, patch: Partial<Pick<BlueprintSlot, 'name' | 'note'>>): BlueprintSlot[] {
  const next = loadBlueprints().map((bp) =>
    bp.id === id ? { ...bp, ...patch, updatedAt: Date.now() } : bp
  );
  saveBlueprints(next);
  return next;
}

export function removeBlueprint(id: string): BlueprintSlot[] {
  const next = loadBlueprints().filter((bp) => bp.id !== id);
  saveBlueprints(next);
  return next;
}

export function getBlueprintById(id: string): BlueprintSlot | null {
  return loadBlueprints().find((bp) => bp.id === id) ?? null;
}
