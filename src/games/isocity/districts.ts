import { freeBuildings } from './freeBuildings';
import type { GameState, TileCoord } from '@/types/game';
import { BUILDING_STATS, type BuildingType } from '@/games/isocity/types/buildings';
import { isFenceType, type FencePaths, type WallTool } from '@/games/isocity/types/decorations';
import { getGateAxis, isPedestrianGateType } from '@/games/isocity/types/orientation';

/** 同一格可同时属于一个手绘城区和一个围墙小区。格号按 y * gridSize + x 升序保存。 */
export type District = {
  id: string;
  kind: 'community' | 'district';
  name: string;
  cells: number[];
};

export type DistrictEdit =
  | { type: 'rename'; id: string; name: string }
  | { type: 'remove'; id: string }
  | { type: 'paint'; id: string; name: string; start: TileCoord; end: TileCoord; erase?: boolean };

export const DISTRICT_NAME_LIMIT = 24;
export function normalizeDistrictName(text: string): string {
  if (typeof text !== 'string') return '';
  return Array.from(text.replace(/[\s\p{Cc}\p{Bidi_Control}]+/gu, ' ').trim()).slice(0, DISTRICT_NAME_LIMIT).join('').trim();
}

function validId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9._:-]{1,96}$/.test(id);
}

function inside(x: number, y: number, size: number) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < size && y < size;
}

export function sanitizeDistricts(raw: unknown, size: number): District[] {
  if (!Array.isArray(raw)) return [];
  const result: District[] = [];
  const ids = new Set<string>();
  const used = { district: new Set<number>(), community: new Set<number>() };
  for (const item of raw) {
    if (!item || !validId(item.id) || ids.has(item.id) || !Array.isArray(item.cells)) continue;
    const { id, kind } = item;
    if (kind !== 'district' && kind !== 'community') continue;
    const name = normalizeDistrictName(item.name);
    if (!name) continue;
    const taken = kind === 'district' ? used.district : used.community;
    const cells: number[] = [];
    for (const cell of item.cells) {
      if (!Number.isSafeInteger(cell) || cell < 0 || cell >= size * size || taken.has(cell)) continue;
      taken.add(cell);
      cells.push(cell);
    }
    if (!cells.length) continue;
    ids.add(id);
    result.push({ id, kind, name, cells: cells.sort((a, b) => a - b) });
  }
  return result;
}

export function resizeDistricts(districts: District[] | undefined, oldSize: number, newSize: number): District[] {
  const offset = (newSize - oldSize) / 2;
  return (districts ?? []).flatMap(d => {
    const cells: number[] = [];
    for (const cell of d.cells) {
      const x = cell % oldSize + offset, y = Math.floor(cell / oldSize) + offset;
      if (inside(x, y, newSize)) cells.push(y * newSize + x);
    }
    return cells.length ? [{ ...d, cells }] : [];
  });
}

// 市民卡片、地块详情等反复查址，索引跟随不可变的分区列表复用，独立于每 tick 更新的 grid。
const indices = new WeakMap<District[], Record<District['kind'], Map<number, District>>>();
function indexFor(districts: District[]) {
  let index = indices.get(districts);
  if (!index) {
    index = { district: new Map(), community: new Map() };
    for (const d of districts) for (const cell of d.cells) index[d.kind].set(cell, d);
    indices.set(districts, index);
  }
  return index;
}

export function districtsAt(
  { districts, gridSize }: Pick<GameState, 'districts' | 'gridSize'>, x: number, y: number,
): { district?: District; community?: District } {
  x = Math.round(x);
  y = Math.round(y);
  if (!districts?.length || !inside(x, y, gridSize)) return {};
  const index = indexFor(districts), cell = y * gridSize + x;
  return { district: index.district.get(cell), community: index.community.get(cell) };
}

export function applyDistrictEdit(state: GameState, edit: DistrictEdit): GameState {
  if (!edit || !validId(edit.id)) return state;
  const { gridSize: size, districts = [] } = state;
  const target = districts.find(d => d.id === edit.id);
  if (edit.type === 'rename') {
    const name = normalizeDistrictName(edit.name);
    if (!target || !name || name === target.name) return state;
    return { ...state, districts: districts.map(d => d === target ? { ...d, name } : d) };
  }
  if (target?.kind === 'community') return state;
  if (edit.type === 'remove') {
    return target ? { ...state, districts: districts.filter(d => d !== target) } : state;
  }
  if (edit.type !== 'paint') return state;
  const { start, end, erase = false } = edit;
  const name = target?.name ?? normalizeDistrictName(edit.name);
  if (!name || typeof erase !== 'boolean' || (erase && !target) ||
      !start || !end || !inside(start.x, start.y, size) || !inside(end.x, end.y, size)) return state;

  const x0 = Math.min(start.x, end.x), x1 = Math.max(start.x, end.x);
  const y0 = Math.min(start.y, end.y), y1 = Math.max(start.y, end.y);
  const painted = new Set(target?.cells);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (erase) painted.delete(y * size + x);
      else painted.add(y * size + x);
    }
  }
  if (painted.size === target?.cells.length) return state;
  const cells = [...painted].sort((a, b) => a - b);
  const next = districts.flatMap(d => {
    if (d === target) return cells.length ? [{ ...d, cells }] : [];
    if (erase || d.kind === 'community') return [d];
    const rest = d.cells.filter(cell => !painted.has(cell));
    if (!rest.length) return [];
    return [rest.length === d.cells.length ? d : { ...d, cells: rest }];
  });
  if (!target) next.push({ id: edit.id, kind: 'district', name, cells });
  return { ...state, districts: next };
}

export function isWall(type: string | undefined): type is WallTool {
  return type === 'community_fence' || isFenceType(type);
}

export function isCommunityFeature(type: BuildingType): boolean {
  return isWall(type) || isPedestrianGateType(type) || BUILDING_STATS[type]?.maxPop > 0;
}

function hasFenceEnd(paths: FencePaths | undefined, x: number, y: number): boolean {
  const at = (p: TileCoord) => Math.abs(p.x - x) < 1e-7 && Math.abs(p.y - y) < 1e-7;
  return !!paths?.some(line => at(line[0]) || at(line[line.length - 1]));
}

/** 格心相距 (dx, dy) 的两堵墙要在共享边上对齐。旧网格墙和门柱只接边中点。 */
function joins(a: FencePaths | undefined, b: FencePaths | undefined, dx: number, dy: number): boolean {
  if (!a) return !b || hasFenceEnd(b, -dx / 2, -dy / 2);
  if (!b) return hasFenceEnd(a, dx / 2, dy / 2);
  const matches = (p: TileCoord) => hasFenceEnd(b, p.x - dx, p.y - dy);
  return a.some(line => matches(line[0]) || matches(line[line.length - 1]));
}

/**
 * 将每格的四个角视为节点，只合并没有墙隔开的相邻角。
 * 这样缺一格墙的转角可以通向外界，门也只在垂直于通行轴的两侧接墙。
 * 角 (0,0) 所在连通分量即墙外，地图边界本身不封口。
 */
function enclosures({ grid, gridSize: size }: GameState): number[][] {
  const stride = size + 1, horizontal = 1, vertical = 2;
  const walls = new Uint8Array(stride * stride);
  // 每个角只记录向左、向上的两条边，另两条由相邻角记录。
  const cuts = new Uint8Array(walls.length), left = 1, up = 2;
  let count = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const b = grid[y]?.[x]?.building;
      if (!b) continue;
      const i = y * stride + x;
      if (isWall(b.type)) walls[i] = horizontal | vertical;
      else if (isPedestrianGateType(b.type)) walls[i] = getGateAxis(b.orientation) === 'ns' ? vertical : horizontal;
      if (!walls[i]) continue;
      count++;
      const paths = b.fencePaths;
      if (x && (walls[i] & walls[i - 1] & horizontal) &&
          joins(grid[y][x - 1].building.fencePaths, paths, 1, 0)) cuts[i + stride] |= up;
      if (y && (walls[i] & walls[i - stride] & vertical) &&
          joins(grid[y - 1][x].building.fencePaths, paths, 0, 1)) cuts[i + 1] |= left;

      // 斜墙恰好穿过格角时，在角上隔开斜线两侧，不占用只擦过的相邻地块。
      if (!paths || !y) continue;
      if (x && hasFenceEnd(paths, -.5, -.5) && hasFenceEnd(grid[y - 1]?.[x - 1]?.building.fencePaths, .5, .5)) {
        cuts[i] |= up;
        cuts[i + 1] |= left;
      }
      if (x + 1 < size && hasFenceEnd(paths, .5, -.5) && hasFenceEnd(grid[y - 1]?.[x + 1]?.building.fencePaths, -.5, .5)) {
        cuts[i + 1] |= up | left;
      }
    }
  }
  if (count < 4) return []; // 四段斜墙即可围住一格。

  const parent = new Int32Array(walls.length);
  function root(i: number) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  function connect(a: number, b: number) {
    const u = root(a), v = root(b);
    parent[Math.max(u, v)] = Math.min(u, v);
  }
  for (let y = 0; y <= size; y++) {
    for (let x = 0; x <= size; x++) {
      const i = y * stride + x;
      parent[i] = i;
      if (x && !(cuts[i] & left)) connect(i, i - 1);
      if (y && !(cuts[i] & up)) connect(i, i - stride);
    }
  }

  const regions = new Map<number, number[]>(), residential = new Set<number>();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * stride + x, region = root(i), tile = grid[y]?.[x];
      if (walls[i]) {
        if (tile?.building.type === 'community_gate_main') {
          // 门两侧连通时，它只是区域内或墙外的一处设施，不能给空地定性。
          const other = root(i + stride + 1);
          if (region !== other) {
            residential.add(region);
            residential.add(other);
          }
        }
        continue;
      }
      if (!region || !tile) continue;
      let cells = regions.get(region);
      if (!cells) {
        cells = [];
        regions.set(region, cells);
      }
      cells.push(y * size + x);
      if (tile.zone === 'residential' || BUILDING_STATS[tile.building.type]?.maxPop > 0) residential.add(region);
    }
  }
  for (const b of freeBuildings(grid)) {
    if (BUILDING_STATS[b.type]?.maxPop > 0) {
      const [x, y] = b.freeLot;
      residential.add(root(Math.round(y) * stride + Math.round(x)));
    }
  }
  return [...regions].filter(([region]) => residential.has(region)).map(([, cells]) => cells);
}

const prefixes = ['海棠', '清河', '锦绣', '梧桐', '云杉', '春晓', '听澜', '玉兰', '桂香', '翠竹', '松风', '朝阳'];
const suffixes = ['花园', '新村', '家园', '雅苑', '里', '小区'];

/** 增减围墙、合并或拆分时，原名优先留给重合格数最多的部分。 */
export function syncCommunities(state: GameState): GameState {
  const previous = state.districts ?? [];
  const regions = enclosures(state);
  const old = previous.filter(d => d.kind === 'community');
  if (!old.length && !regions.length) return state;
  const index = indexFor(previous).community;
  const matches = regions.flatMap(cells => {
    const overlap = new Map<District, number>();
    for (const cell of cells) {
      const d = index.get(cell);
      if (d) overlap.set(d, (overlap.get(d) ?? 0) + 1);
    }
    return [...overlap].map(([d, count]) => ({ d, count, cells }));
  });
  const assigned = new Map<number[], District>(), inherited = new Set<District>();
  let unchanged = 0;
  for (const { cells, d, count } of matches.sort((a, b) => b.count - a.count)) {
    if (assigned.has(cells) || inherited.has(d)) continue;
    const same = count === d.cells.length && count === cells.length;
    if (same) unchanged++;
    assigned.set(cells, same ? d : { ...d, cells });
    inherited.add(d);
  }
  if (unchanged === old.length && unchanged === regions.length) return state;

  const ids = new Set(previous.map(d => d.id)), names = new Set(previous.map(d => d.name));
  const districts = previous.filter(d => d.kind === 'district');
  for (const cells of regions) {
    const existing = assigned.get(cells);
    if (existing) {
      districts.push(existing);
      continue;
    }
    const seed = Math.imul(cells[0] + 1, 2654435761) >>> 0;
    const base = prefixes[seed % prefixes.length] + suffixes[Math.floor(seed / prefixes.length) % suffixes.length];
    let name = base, id = `community-${cells[0]}`;
    for (let i = 2; names.has(name); i++) name = `${base} ${i}期`;
    for (let i = 2; ids.has(id); i++) id = `community-${cells[0]}-${i}`;
    ids.add(id);
    names.add(name);
    districts.push({ kind: 'community', id, name, cells });
  }
  return { ...state, districts };
}
