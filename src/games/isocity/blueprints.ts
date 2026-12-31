/**
 * 蓝图库（ISOCITY_REALISM_PLAN.md §6）
 *
 * - 把选区内满意街区捕获为可复用「印章」：记录每格的用地/建筑/等级/朝向/人口岗位/轨道叠层
 * - 附带等距缩略图（canvas → dataURL）、名称与备注
 * - 多槽持久化到 localStorage；放置时做边界/占用校验，垫在草地/树木（或水域）上
 * - 与撤销栈协同：每次放置蓝图算一次可撤销操作
 */

import type { Building, BuildingType, GameState, Tile, ZoneType } from '@/types/game';

export const BLUEPRINTS_STORAGE_KEY = 'isocity-blueprints-v1';
export const MAX_BLUEPRINT_DIM = 24;
export const MAX_BLUEPRINTS = 24;

export interface BlueprintTile {
  dx: number;
  dy: number;
  zone: ZoneType;
  building: BuildingType;
  level: number;
  flipped?: boolean;
  /** 建筑风格（renderConfig 风格包 id）；缺省为原版 */
  style?: string;
  population: number;
  jobs: number;
  powered?: boolean;
  watered?: boolean;
  hasRailOverlay?: boolean;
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
  height: number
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
      if (isSkippableForBlueprint(b.type)) {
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
        style: b.style,
        population: b.population ?? 0,
        jobs: b.jobs ?? 0,
        powered: b.powered,
        watered: b.watered,
        hasRailOverlay: tile.hasRailOverlay,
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
    thumbnail: renderBlueprintThumbnail(tiles, w, h),
    createdAt: now,
    updatedAt: now,
    sourceCity: input.cityName,
  };
  return { ok: true, slot };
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
  for (let i = 0; i < bp.tiles.length; i++) {
    const bt = bp.tiles[i];
    if (bt.skip) continue;
    const tx = originX + bt.dx;
    const ty = originY + bt.dy;
    const target = state.grid[ty]?.[tx];
    if (!target) {
      conflicts++;
      continue;
    }
    const targetType = target.building.type;
    if (bt.building === 'water') {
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
  return { ok: true, conflicts: 0 };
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

  return {
    ok: true,
    state: {
      ...state,
      grid: newGrid,
      devQueue,
      trips: [],
      roadStates: {},
    },
  };
}

// ---------------------------------------------------------------------------
// 本地多槽持久化
// ---------------------------------------------------------------------------

function sanitizeSlot(raw: unknown): BlueprintSlot | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  const width = Number(r.width);
  const height = Number(r.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return null;
  if (!Array.isArray(r.tiles)) return null;
  const tiles: BlueprintTile[] = [];
  for (const t of r.tiles) {
    if (typeof t !== 'object' || t === null) continue;
    const tt = t as Record<string, unknown>;
    tiles.push({
      dx: Number(tt.dx) || 0,
      dy: Number(tt.dy) || 0,
      zone: (typeof tt.zone === 'string' ? tt.zone : 'none') as ZoneType,
      building: (typeof tt.building === 'string' ? tt.building : 'grass') as BuildingType,
      level: Number(tt.level) || 0,
      flipped: tt.flipped === true ? true : undefined,
      style: typeof tt.style === 'string' && tt.style ? tt.style : undefined,
      population: Number(tt.population) || 0,
      jobs: Number(tt.jobs) || 0,
      powered: tt.powered === true ? true : undefined,
      watered: tt.watered === true ? true : undefined,
      hasRailOverlay: tt.hasRailOverlay === true ? true : undefined,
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
