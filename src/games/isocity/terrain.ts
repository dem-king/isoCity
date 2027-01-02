import { copyWorldGrid } from './freeBuildings';
import { freeLotTouchesCell } from './freeLots';
import { TOOL_INFO, type GameState, type TerrainPreset, type Tile, type Tool, type WaterBody } from '@/types/game';
import { lotDepth, parcels } from './types/sports';
import { canAffordMoney, spendMoney } from '@/lib/money';

export type { TerrainPreset };
// 每格 20 米。坐标始终相对于初始地图，扩城后只加上平移量。
export const INITIAL_CITY_SIDE = 200;

export function citySites(size: number) {
  const port = parcels.container_port;
  return {
    airport: { x: Math.floor((size - parcels.airport) / 2), y: 6, w: parcels.airport, h: lotDepth.airport },
    campus: { x: Math.round(size * .61), y: Math.round(size * .38), w: 28, h: 26 },
    port: { x: Math.round(size * .72), y: size - port - 22, w: port, h: port },
  };
}

const initialSites = citySites(INITIAL_CITY_SIDE);
function distanceToSite(x: number, y: number, site: { x: number; y: number; w: number; h: number }) {
  return Math.max(0, site.x - x, x - site.x - site.w + 1, site.y - y, y - site.y - site.h + 1);
}

export const MAX_TERRAIN_LEVEL = 12;
export const TERRAIN_STEP_PX = 12;
// 高架桥面高出地面 24px，在漫游模型中对应 0.354 个格宽。
export const TERRAIN_STEP_3D = TERRAIN_STEP_PX / 24 * 0.354;

const clamp = (n: number, max = 1) => Math.min(max, Math.max(0, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function ramp(lo: number, hi: number, value: number) {
  const t = clamp((value - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}

export function terrainLevel(tile?: Tile): number {
  const level = tile?.heightLevel;
  return level && Number.isFinite(level) ? clamp(level, MAX_TERRAIN_LEVEL) : 0;
}

export function routeLevel(tile?: Tile): number {
  const level = tile?.routeHeight;
  return level !== undefined && Number.isFinite(level) ? clamp(level, MAX_TERRAIN_LEVEL) : terrainLevel(tile);
}

function isWater(tile?: Tile): boolean {
  return !!tile && (tile.building.type === 'water' || tile.building.type === 'bridge' || !!tile.terrainWater);
}

/** 以整数为格中心的世界坐标。在地图最外侧半格沿用边缘高度。 */
export function groundHeight(grid: Tile[][], x: number, y: number): number {
  if (!grid.length) return 0;
  x = clamp(x, grid.length - 1);
  y = clamp(y, grid.length - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const a = terrainLevel(grid[y0]?.[x0]);
  if (x === x0 && y === y0) return a;
  const b = terrainLevel(grid[y0]?.[x0 + 1]);
  const c = terrainLevel(grid[y0 + 1]?.[x0]);
  const d = terrainLevel(grid[y0 + 1]?.[x0 + 1]);
  return mix(mix(a, b, x - x0), mix(c, d, x - x0), y - y0);
}

/** (x,y) 是格子 (x,y) 左上角的整数格点。共用一个水岸顶点，避免岸边出现缝隙。 */
export function cornerHeight(grid: Tile[][], x: number, y: number): number {
  if (isWater(grid[y - 1]?.[x - 1]) || isWater(grid[y - 1]?.[x]) ||
      isWater(grid[y]?.[x - 1]) || isWater(grid[y]?.[x])) return 0;
  return groundHeight(grid, x - 0.5, y - 0.5);
}

// 有符号整数世界坐标允许向四周扩图。每层噪声独立取样，无须重放随机序列。
function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number, seed: number) {
  const i = Math.floor(x), j = Math.floor(y);
  const u = ramp(0, 1, x - i), v = ramp(0, 1, y - j);
  return mix(mix(hash(i, j, seed), hash(i + 1, j, seed), u),
    mix(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), u), v);
}

export interface TerrainSample {
  heightLevel: number;
  water: boolean;
  tree: boolean;
}

/** 新城、预览与扩图共用相同的采样器。size 固定为初始地图边长。 */
export function sampleTerrain(preset: TerrainPreset, seed: number, size: number, x: number, y: number): TerrainSample {
  const u = (x + 0.5) * 2 / size - 1, v = (y + 0.5) * 2 / size - 1;
  const sites = size === INITIAL_CITY_SIDE ? initialSites : size > INITIAL_CITY_SIDE ? citySites(size) : undefined;
  const phase = hash(1, 0, seed) * Math.PI * 2;
  const broad = noise(3.2 * u, 3.2 * v, seed);
  const detail = noise(8.5 * u, 8.5 * v, seed + 1);
  const warp = 0.22 * (broad - 0.5) + 0.07 * (detail - 0.5);
  let height = 0;
  let shore: number; // 到水边的近似距离，水面为非正值。
  if (preset === 'valley') {
    // 宽缓的河谷向两侧过渡到起伏的分水岭，中心留给第一片街区。
    let river = -0.30 + 0.092 * Math.sin(v * 4 + phase) + 0.039 * Math.sin(v * 7.3 + phase);
    let radius = Math.max(1.7 / size, 0.049 + 0.018 * (detail - 0.5));
    if (sites) {
      // 北段从跑道西侧绕行，南段回到原来的河谷。弯道处仍有连续水面。
      const bend = ramp(sites.airport.y + sites.airport.h + 3, size * .47, y);
      river = mix((14 + Math.sin(v * 6 + phase) * 2) / size - 1, river, bend);
      radius = mix(6 / size, radius, bend);
    }
    shore = Math.abs(u - river) - radius;
    const ridge = Math.abs(u + 0.076 * Math.sin(v * 5 + phase) + warp);
    const crest = Math.pow(Math.cos(4.5 * v + phase + 1.8 * u + warp), 2);
    height = (6 + 4.5 * crest + 2.4 * (broad - 0.5) + 1.8 * (detail - 0.5)) *
      ramp(0.51, 0.91, ridge) * (1 - ramp(0.96, 1.47, ridge));
  } else if (preset === 'coast') {
    // 海岸线与沿海山脉错开，海湾后留出一片连续可建设的冲积平原。
    shore = 0.54 + 0.15 * Math.sin(4 * u + phase) + 0.095 * Math.sin(7 * u - phase) + warp - v;
    const ridge = -v + 0.14 * Math.sin(4 * u + phase) + warp + 0.20 * Math.abs(u);
    height = (6.2 + 5.2 * Math.pow(Math.cos(u * 4.6 + phase + warp), 2) + 2.1 * (detail - 0.5)) *
      ramp(0.34, 0.93, ridge) * (1 - ramp(1, 1.5, ridge));
  } else {
    const lakeX = -0.52 + 0.14 * Math.cos(phase), lakeY = 0.34 + 0.16 * Math.sin(phase);
    shore = Math.hypot((u - lakeX) * 0.78, v - lakeY) - 0.17 + warp * 0.45;
    if (preset === 'hills') {
      // 分开的圆丘，中间留出相通的山口，外围随着扩图继续生长。
      const a = Math.sin(6.1 * (u + warp * 0.67) + phase);
      const b = Math.cos(5.9 * (v + warp * 0.65) - phase);
      const hummock = 0.48 * a + 0.43 * b + 0.35 * (broad - 0.5);
      height = ramp(0.16, 0.90, hummock) * (6.4 + (detail - 0.5) * 1.6) *
        ramp(0.26, 0.48, Math.hypot(u, v));
    }
  }
  let clearing = 1;
  if (sites) {
    // 整地只影响地形采样，不锁定用途。平地四周留出接路空间，山坡逐渐过渡。
    const { airport, campus, port } = sites;
    const distance = Math.min(distanceToSite(x, y, airport), distanceToSite(x, y, campus),
      distanceToSite(x, y, port));
    // Let both runway approaches clear the ridge before it rises again.
    const approach = Math.max(0, Math.abs(y - airport.y - 6) - 5);
    const beyond = Math.max(0, airport.x - x, x - airport.x - airport.w + 1);
    height *= ramp(2, 19, distance) * ramp(0, 15, approach + Math.max(0, beyond - 27) * .28);
    clearing = ramp(1, 6, distance);
    // 码头南面留直岸、回转水域和通向外海的航道。扩城后海湾沿原位置继续延伸。
    const offset = Math.abs(x - port.x - (port.w - 1) / 2);
    const across = Math.max(0, offset - port.w / 2 - 2);
    const along = y - port.y - port.h + .5;
    if (preset === 'coast') {
      shore = mix(-along * 2 / size, shore, ramp(0, 27, across));
    } else {
      const bay = Math.max(-along, across * 1.65 - 7 - Math.max(0, along) * .32 + warp * 26);
      shore = Math.min(shore, bay * 2 / size);
    }
  }
  // 近水留低岸，远处山麓逐渐过渡。四分之一层精度能保留平滑山线和紧凑分享码。
  const heightLevel = Math.round(clamp(height * ramp(0.03, 0.19, shore), MAX_TERRAIN_LEVEL) * 4) / 4;
  const water = shore <= 0;
  const grove = noise(5 * u, 5 * v, seed + 3);
  const forest = (0.03 + 0.34 * ramp(0, 2, heightLevel) + 0.17 * (1 - ramp(0, 0.11, shore))) *
    (0.18 + 1.38 * grove) * (1 - ramp(5.5, 9.5, heightLevel));
  const tree = !water && hash(x, y, seed + 5) < forest * clearing;
  return { heightLevel, water, tree };
}

function populate(tile: Tile, sample: TerrainSample) {
  const type = sample.water ? 'water' : sample.tree ? 'tree' : 'grass';
  tile.heightLevel = sample.heightLevel;
  tile.building = { ...tile.building, type, level: sample.tree ? 1 : 0 };
}

/** 仅在新建城市时调用，玩家编辑过的城市始终按存档里的实际高度读取。 */
export function applyTerrainPreset(grid: Tile[][], preset: TerrainPreset, seed: number): Tile[][] {
  for (const row of grid) for (const tile of row) {
    populate(tile, sampleTerrain(preset, seed, grid.length, tile.x, tile.y));
  }
  return grid;
}

/** 没有预设的旧城。山脊和河谷由世界坐标决定，扩图只揭开下一段景观。 */
function extendLegacyTerrain(grid: Tile[][], seed: number, expansion: number, offset: number) {
  const lo = expansion, hi = grid.length - 1 - expansion;
  const inside = (p: number) => Math.min(hi, Math.max(lo, p));
  const mid = (grid.length - 1) / 2;
  const angle = hash(0, 0, seed) * Math.PI;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const phase = hash(1, 0, seed) * Math.PI * 2;

  function landscape(x: number, y: number) {
    const wx = x - offset, wy = y - offset;
    const broad = noise(wx / 18, wy / 18, seed + 1);
    const detail = noise(wx / 6, wy / 6, seed + 2);
    const warp = (broad - .5) * 8 + (detail - .5) * 2;
    const u = (x - mid) * cos + (y - mid) * sin;
    const v = (y - mid) * cos - (x - mid) * sin;

    // 河道在谷底蜿蜒，低洼处形成湖湾。水岸距离为负表示水面。
    const river = Math.abs(u - 5 * Math.sin(v / 12 + phase) - warp) - 1.4;
    const basin = (noise(wx / 22, wy / 22, seed + 3) - .24) * 26 + detail - .5;
    const shore = Math.min(river, basin, 6);
    const crest = .52 * Math.cos((u + warp) / 6 + phase) +
      .48 * Math.cos((v - warp) / 5.3 - phase) + .48 * (broad - .5);
    const hills = 6.75 * ramp(.56, .94, noise(wx / 13, wy / 13, seed + 6));
    const ridge = Math.max(hills, ramp(.01, 1, crest) * (9 + 3 * detail));
    return { shore, ridge };
  }

  const quantize = (level: number) => Math.round(clamp(level, MAX_TERRAIN_LEVEL) * 4) / 4;
  // 天然边界直接接续同一条山脊或河道，只有旧地块和玩家改造过的边界需要过渡。
  const naturalEdges = new Map<Tile, boolean>();
  function isNaturalEdge(edge: Tile) {
    if (edge.heightLevel === undefined || !['grass', 'tree', 'water'].includes(edge.building.type)) return false;
    const known = naturalEdges.get(edge);
    if (known !== undefined) return known;
    const { shore, ridge } = landscape(edge.x, edge.y);
    const matches = isWater(edge) === (shore <= 0) && edge.heightLevel === quantize(ridge * ramp(0, 4, shore));
    naturalEdges.set(edge, matches);
    return matches;
  }

  for (const row of grid) for (const tile of row) {
    const { x, y } = tile;
    const ex = inside(x), ey = inside(y);
    if (x === ex && y === ey) continue;
    const edge = grid[ey][ex];
    const d = Math.max(Math.abs(x - ex), Math.abs(y - ey));
    const wx = x - offset, wy = y - offset;
    const { shore: rawShore, ridge } = landscape(x, y);
    let shore = rawShore;
    let heightLevel = quantize(ridge * ramp(0, 4, shore));
    let water = shore <= 0;
    if (d < 15 && !isNaturalEdge(edge)) {
      const wet = isWater(edge);
      const edgeLevel = terrainLevel(edge);
      // 沿旧边界测量至岸线的距离，让宽阔水面比窄水口延伸得更远。
      const horizontal = Math.abs(y - ey) >= Math.abs(x - ex);
      let width = 1;
      while (width < 9) {
        const dx = horizontal ? width : 0, dy = horizontal ? 0 : width;
        if (isWater(grid[inside(ey - dy)][inside(ex - dx)]) !== wet ||
            isWater(grid[inside(ey + dy)][inside(ex + dx)]) !== wet) break;
        width++;
      }
      const reach = wet ? 6 + width : 6;
      shore = mix(wet ? -width : Math.min(width, 3), shore, ramp(1, reach, d));
      water = shore <= 0 && (wet || edgeLevel <= d - 1);
      const level = mix(edgeLevel, ridge * ramp(0, 4, shore), ramp(1, 10, d));
      heightLevel = water ? 0 : d === 1 ? edgeLevel : quantize(level);
    }
    const density = (.04 + .45 * ramp(0, 3, heightLevel) + .14 * (1 - ramp(0, 3, shore))) *
      (.25 + 1.25 * noise(wx / 8, wy / 8, seed + 4)) * (1 - ramp(5, 9, heightLevel));
    populate(tile, { heightLevel, water, tree: !water && hash(wx, wy, seed + 5) < density });
  }
  return grid;
}

/** 原地图已整体平移，绝不重新计算内圈已有地块，包括原有的造地、河道与道路。 */
export function extendTerrain(grid: Tile[][], preset: TerrainPreset | undefined, seed: number,
  expansion: number, offset = expansion): Tile[][] {
  if (!preset) return extendLegacyTerrain(grid, seed, expansion, offset);
  const size = grid.length - 2 * offset;
  if (size <= 0) return grid;
  for (const row of grid) for (const tile of row) {
    const { x, y } = tile;
    if (x >= expansion && y >= expansion && x < grid.length - expansion && y < grid.length - expansion) continue;
    populate(tile, sampleTerrain(preset, seed, size, x - offset, y - offset));
  }
  return grid;
}

type Cell = { x: number; y: number };
const NEIGHBORS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

/** 每个相连的水面只有一个标签。弯曲的河道取最靠近质心的实际水格，桥下也保持连通。 */
export function terrainWaterBodies(grid: Tile[][], preset?: TerrainPreset, previous: WaterBody[] = [], offset = 0): WaterBody[] {
  const size = grid.length;
  const seen = new Uint8Array(size * size);
  const old = new Map<number, WaterBody>();
  for (const body of previous) {
    const x = Math.round(body.centerX) + offset, y = Math.round(body.centerY) + offset;
    if (grid[y]?.[x]) old.set(y * size + x, body);
  }
  const bodies: WaterBody[] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (seen[y * size + x] || !isWater(grid[y][x])) continue;
    const tiles = [{ x, y }];
    seen[y * size + x] = 1;
    let sumX = 0, sumY = 0, edge = false, original: WaterBody | undefined;
    for (let i = 0; i < tiles.length; i++) {
      const current = tiles[i];
      sumX += current.x;
      sumY += current.y;
      original ??= old.get(current.y * size + current.x);
      if (current.x === 0 || current.y === 0 || current.x === size - 1 || current.y === size - 1) edge = true;
      for (const [dx, dy] of NEIGHBORS) {
        const nx = current.x + dx, ny = current.y + dy, key = ny * size + nx;
        if (seen[key] || !isWater(grid[ny]?.[nx])) continue;
        seen[key] = 1;
        tiles.push({ x: nx, y: ny });
      }
    }
    const cx = sumX / tiles.length, cy = sumY / tiles.length;
    let center = tiles[0], distance = Infinity;
    for (const tile of tiles) {
      const d = (tile.x - cx) ** 2 + (tile.y - cy) ** 2;
      if (d < distance) {
        center = tile;
        distance = d;
      }
    }
    const outlet = size >= INITIAL_CITY_SIDE && tiles.some(t => t.y === size - 1 && t.x > size / 2);
    const sea = edge && (preset === 'coast' || (preset && outlet)) && tiles.length >= size * 2;
    const river = edge && preset === 'valley';
    const name = sea ? '青岚湾' : river ? '清溪河' : ['镜湖', '月牙湖', '碧水湖'][bodies.length] ?? '湖泊 ' + (bodies.length + 1);
    bodies.push({
      id: 'water-' + x + '-' + y, name: tiles.length < 8 ? '' : original?.name || name,
      type: sea || original?.type === 'ocean' ? 'ocean' : 'lake', tiles,
      centerX: center.x, centerY: center.y,
    });
  }
  return bodies;
}

export type TerrainTool = 'terrain_raise' | 'terrain_lower' | 'terrain_level' | 'terrain_river';
export function isTerrainTool(tool: string): tool is TerrainTool {
  return tool === 'terrain_raise' || tool === 'terrain_lower' || tool === 'terrain_level' || tool === 'terrain_river';
}

export interface TerrainEditPlan {
  valid: boolean;
  reason?: string;
  cost: number;
  changes: (Cell & { heightLevel: number; water: boolean })[];
}

function protectedTile(tile: Tile): boolean {
  const type = tile.building.type;
  return !!(tile.zone !== 'none' || tile.elevated || tile.terrainSpan || tile.roadEdgeId ||
    tile.roadTravel !== undefined || tile.hasRailOverlay || tile.hasSubway ||
    (type !== 'grass' && type !== 'tree' && type !== 'water'));
}

/** 连续取样，补齐拖动事件之间跳过的格子。河道即使在对角线方向也要四邻连通。 */
function strokeCells(size: number, path: readonly Cell[], radius: number, river: boolean): Set<number> {
  const cells = new Set<number>();
  const stamp = (x: number, y: number) => {
    for (let ty = Math.max(0, y - radius); ty <= Math.min(size - 1, y + radius); ty++) {
      for (let tx = Math.max(0, x - radius); tx <= Math.min(size - 1, x + radius); tx++) {
        cells.add(ty * size + tx);
      }
    }
  };
  let { x, y } = path[0];
  stamp(x, y);
  for (let i = 1; i < path.length; i++) {
    const startX = x, startY = y;
    const dx = path[i].x - x, dy = path[i].y - y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let j = 1; j <= steps; j++) {
      const nextX = startX + Math.round(j * dx / steps);
      const nextY = startY + Math.round(j * dy / steps);
      if (river && nextX !== x && nextY !== y) stamp(dx > 0 ? nextX : x, dx > 0 ? y : nextY);
      stamp(nextX, nextY);
      x = nextX;
      y = nextY;
    }
  }
  return cells;
}

/** 预览、落笔与联机回放使用同一份判定，一次拖动不会对重叠地块重复计费。 */
export function planTerrainEdit(state: GameState, tool: Tool, path: readonly Cell[]): TerrainEditPlan {
  const { grid, gridSize: size } = state;
  const changes: TerrainEditPlan['changes'] = [];
  let cost = 0;
  const fail = (reason: string): TerrainEditPlan => ({ valid: false, reason, changes, cost });
  if (!isTerrainTool(tool) || !path.length || path.length > size * size ||
      !path.every(p => p && Number.isInteger(p.x) && Number.isInteger(p.y) && grid[p.y]?.[p.x])) {
    return fail('请在地图内选择地块');
  }
  const radius = clamp(Math.round(state.terrainBrush || 0), 2);
  const target = terrainLevel(grid[path[0].y][path[0].x]);
  const water = tool === 'terrain_river';
  for (const key of strokeCells(size, path, radius, water)) {
    const x = key % size, y = Math.floor(key / size);
    const tile = grid[y][x];
    if (protectedTile(tile) || freeLotTouchesCell(grid, x, y)) return fail('请避开建筑、已规划用地和交通设施');
    if (isWater(tile)) {
      if (water) continue;
      return fail('水面需先填为陆地');
    }
    const current = terrainLevel(tile);
    const heightLevel = water ? 0 : tool === 'terrain_level' ? target :
      clamp(current + (tool === 'terrain_raise' ? 1 : -1), MAX_TERRAIN_LEVEL);
    if (!water && current === heightLevel) continue;
    for (const [dx, dy] of NEIGHBORS) {
      const neighbor = grid[y + dy]?.[x + dx];
      if (!neighbor || !protectedTile(neighbor)) continue;
      const adjacent = terrainLevel(neighbor);
      if (Math.abs(heightLevel - adjacent) > Math.max(1, Math.abs(current - adjacent))) {
        return fail('地面高差过大，请避开相邻建筑和交通设施');
      }
    }
    changes.push({ x, y, heightLevel, water });
    cost += TOOL_INFO[tool].cost * Math.max(1, Math.ceil(Math.abs(heightLevel - current)));
  }
  if (!changes.length) {
    if (water) return fail('此处已是水面');
    if (tool === 'terrain_level') return fail('从目标高度拖向需要平整的土地');
    return fail(tool === 'terrain_raise' ? '已达到最高地面' : '已到水面高度');
  }
  if (!canAffordMoney(state.stats.money, cost)) return fail('资金不足');
  return { valid: true, cost, changes };
}

export function applyTerrainEdit(state: GameState, tool: Tool, path: readonly Cell[]): GameState {
  const plan = planTerrainEdit(state, tool, path);
  if (!plan.valid) return state;
  const grid = copyWorldGrid(state.grid);
  for (const { x, y, heightLevel, water } of plan.changes) {
    if (grid[y] === state.grid[y]) grid[y] = grid[y].slice();
    const tile = { ...grid[y][x], heightLevel };
    if (water) tile.building = { ...tile.building, type: 'water', level: 0, powered: false, watered: false };
    grid[y][x] = tile;
  }
  return {
    ...state, grid, stats: { ...state.stats, money: spendMoney(state.stats.money, plan.cost) },
    waterBodies: tool === 'terrain_river' ? terrainWaterBodies(grid, state.terrainPreset, state.waterBodies) : state.waterBodies,
  };
}
