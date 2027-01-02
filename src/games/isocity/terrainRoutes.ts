import { copyWorldGrid } from './freeBuildings';
import { freeLotTouchesCell } from './freeLots';
import { canAffordMoney, spendMoney } from '@/lib/money';
import { TOOL_INFO, type GameState, type Tile } from '@/types/game';
import { makeRoadBuilding } from './roadNet/apply';
import { terrainLevel } from './terrain';
import type { TileCoord } from './types/realism';

export type TerrainRouteTool = 'terrain_bridge' | 'terrain_tunnel';
export interface TerrainRoutePlan {
  ok: boolean;
  reason?: string;
  cost: number;
  height: number;
  endHeight: number;
  path: TileCoord[];
}

export function isTerrainRouteTool(tool: string): tool is TerrainRouteTool {
  return tool === 'terrain_bridge' || tool === 'terrain_tunnel';
}

/** 路面与两端地面齐平，山体及谷底保留原高度。允许只传两个端点，也允许完整的直线路径。 */
export function planTerrainRoute(
  state: GameState, tool: TerrainRouteTool, points: readonly TileCoord[],
): TerrainRoutePlan {
  const { grid } = state;
  const start = points[0], end = points[points.length - 1];
  const path: TileCoord[] = [];
  let cost = 0;
  let height = 0, endHeight = 0;
  const fail = (reason: string): TerrainRoutePlan => ({ ok: false, reason, cost, height, endHeight, path });
  if (!isTerrainRouteTool(tool) || !start || !end || points.length > grid.length ||
      !points.every(p => p && Number.isInteger(p.x) && Number.isInteger(p.y) && grid[p.y]?.[p.x])) {
    return fail('请在地图内选择两端');
  }
  const dx = Math.sign(end.x - start.x), dy = Math.sign(end.y - start.y);
  if (dx && dy) return fail('桥隧需要沿网格直线铺设');
  const distance = Math.abs(end.x - start.x) + Math.abs(end.y - start.y);
  height = terrainLevel(grid[start.y][start.x]);
  endHeight = terrainLevel(grid[end.y][end.x]);
  for (let i = 0; i <= distance; i++) path.push({ x: start.x + i * dx, y: start.y + i * dy });
  if (distance < 2) return fail('请拖过至少一格山谷或山体');
  if (points.length !== 2 && (path.length !== points.length ||
      path.some((p, i) => p.x !== points[i]?.x || p.y !== points[i]?.y))) return fail('请保持路径连续');
  const bridge = tool === 'terrain_bridge';
  if (Math.abs(endHeight - height) > 1) return fail('两端高差不能超过一层，请调整终点或先平整土地');
  for (let i = 0; i <= distance; i++) {
    const { x, y } = path[i];
    const tile = grid[y][x];
    const type = tile.building.type;
    const endpoint = i === 0 || i === distance;
    if (tile.elevated || tile.terrainSpan || tile.hasRailOverlay || tile.roadEdgeId || tile.roadTravel !== undefined ||
        (!endpoint && !bridge && tile.hasSubway)) return fail('线路与现有交通设施冲突');
    if (endpoint && type === 'road') continue;
    if (freeLotTouchesCell(grid, x, y)) return fail('线路与建筑地块重叠');
    if (type !== 'grass' && type !== 'tree' && !(bridge && !endpoint && type === 'water')) {
      return fail(endpoint ? '两端需选择陆地或普通道路' : '线路被建筑或设施占用，请先清理');
    }
    if (!endpoint) {
      const surface = terrainLevel(tile);
      const deck = ((distance - i) * height + i * endHeight) / distance;
      if (bridge && surface >= deck) {
        return fail(type === 'water'
          ? '桥面需高于水面，平地过河可直接拖动普通道路架桥'
          : '桥面需高于沿途地面，请选择山谷两侧的高地');
      }
      if (!bridge && surface <= deck) return fail('隧道中段需完全穿过山体，请从山脚开始拖动');
    }
    cost += TOOL_INFO[tool].cost;
  }
  if (!canAffordMoney(state.stats.money, cost)) return fail('资金不足');
  return { ok: true, cost, height, endHeight, path };
}

export function applyTerrainRoute(
  state: GameState, tool: TerrainRouteTool, path: readonly TileCoord[],
): GameState {
  const plan = planTerrainRoute(state, tool, path);
  if (!plan.ok) return state;
  const grid = copyWorldGrid(state.grid);
  const axis = plan.path[0].x === plan.path[1].x ? 'ew' : 'ns';
  for (const [i, { x, y }] of plan.path.entries()) {
    const old = grid[y][x];
    if (old.building.type === 'road') continue;
    if (grid[y] === state.grid[y]) grid[y] = grid[y].slice();
    const tile: Tile = { ...old, zone: 'none', building: makeRoadBuilding('road') };
    if (i !== 0 && i !== plan.path.length - 1) {
      tile.terrainSpan = tool === 'terrain_bridge' ? 'bridge' : 'tunnel';
      const distance = plan.path.length - 1;
      tile.routeHeight = ((distance - i) * plan.height + i * plan.endHeight) / distance;
      if (old.building.type === 'water') tile.terrainWater = true;
      tile.building.bridgeOrientation = axis;
    }
    grid[y][x] = tile;
  }
  return { ...state, grid, stats: { ...state.stats, money: spendMoney(state.stats.money, plan.cost) } };
}

/** 从跨中或引道沿桥隧轴线拆除，不波及并排的其他线路。调用方传入已复制的网格。 */
export function clearTerrainSpan(grid: Tile[][], x: number, y: number): void {
  const clear = (tile: Tile) => {
    tile.building = { ...makeRoadBuilding('road'), type: tile.terrainWater ? 'water' : 'grass' };
    delete tile.terrainSpan;
    delete tile.routeHeight;
    delete tile.terrainWater;
  };
  const origin = grid[y][x];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const axis = dx ? 'ns' : 'ew';
    if (origin.terrainSpan && origin.building.bridgeOrientation !== axis) continue;
    for (let tx = x + dx, ty = y + dy; ; tx += dx, ty += dy) {
      const tile = grid[ty]?.[tx];
      if (!tile?.terrainSpan || tile.building.bridgeOrientation !== axis) break;
      clear(tile);
    }
  }
  if (origin.terrainSpan) clear(origin);
}
