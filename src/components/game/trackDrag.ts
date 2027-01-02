import { isCarRoadType, isRoadTool, isRoadType, isSlowRoadType } from '@/lib/roadTypes';
import { copyWorldGrid } from '@/games/isocity/freeBuildings';
import { createBridgesOnPath, matchesTrackType, findBridgeSpans, canPlaceElevatedToolOnTile, inferRampOrientation, isElevatedTool, placeBuilding } from '@/lib/simulation';
import { TOOL_INFO, type GameState, type Tile, type Tool } from '@/types/game';
import { tileOfCoord, type FreeRoadDraft } from '@/games/isocity/roadNet';
import { hasRoadTravel, isDirectedRoad } from '@/games/isocity/roadNet/travel';
import { planElevatedRoad } from '@/games/isocity/elevatedRoadPlan';
import { terrainBuildError } from '@/games/isocity/terrainBuild';
import { ELEVATED_DIR_STEP, ELEVATED_OPPOSITE, hasGroundClearance, isElevatedRoadTool, type ElevatedDir } from '@/games/isocity/elevated';

export type RoadPathPoint = { x: number; y: number };
export type TrackAxis = 'h' | 'v' | null;
export type TrackDrag = {
  tool: Tool;
  start: RoadPathPoint;
  end: RoadPathPoint;
  axis: TrackAxis;
};

export function surfaceTrackType(tool: Tool) {
  if (isRoadTool(tool)) return 'road';
  return tool === 'rail' || tool === 'hsr' ? tool : null;
}

// 起步时容易滑入相邻格，拖出两格再锁定方向。短拖在松开时按主轴补线。
export function snapTrackEnd(start: RoadPathPoint, end: RoadPathPoint, axis: TrackAxis) {
  const dx = Math.abs(end.x - start.x);
  const dy = Math.abs(end.y - start.y);
  if (!axis && Math.max(dx, dy) >= 2) axis = dx >= dy ? 'h' : 'v';
  return {
    axis,
    end: { x: axis === 'v' ? start.x : end.x, y: axis === 'h' ? start.y : end.y },
  };
}

/** Include every tile in order, even when a fast drag skips several touch events. */
export function buildStraightPath(start: RoadPathPoint, end: RoadPathPoint, axis: TrackAxis): RoadPathPoint[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const horizontal = axis ? axis === 'h' : Math.abs(dx) >= Math.abs(dy);
  const length = Math.abs(horizontal ? dx : dy);
  const stepX = horizontal ? Math.sign(dx) : 0;
  const stepY = horizontal ? 0 : Math.sign(dy);
  return Array.from({ length: length + 1 }, (_, i) => ({
    x: start.x + stepX * i,
    y: start.y + stepY * i,
  }));
}

/** 仅在直线横跨水面时对齐桥面。陆地、斜线和曲线仍按原始坐标绘制。 */
export function planRoadBridge(state: GameState, draft: FreeRoadDraft) {
  const { grid } = state;
  const { kind = 'road', ax, ay, bx, by } = draft;
  if (!isCarRoadType(kind) || draft.cx !== undefined || draft.cy !== undefined) return null;
  const a = { x: tileOfCoord(ax), y: tileOfCoord(ay) };
  const b = { x: tileOfCoord(bx), y: tileOfCoord(by) };
  if ((a.x !== b.x && a.y !== b.y) || !grid[a.y]?.[a.x] || !grid[b.y]?.[b.x]) return null;
  const path = buildStraightPath(a, b, null);
  if (!path.some(({ x, y }) => grid[y][x].building.type === 'water')) return null;
  const status = trackPreview(grid, path, kind);
  if (!status.includes('valid') || status.includes('invalid')) return null;
  const approaches = path.filter(({ x, y }, i) => status[i] === 'land' && !isRoadType(grid[y][x].building.type));
  const context = state.selectedTool === kind ? state : { ...state, selectedTool: kind };
  if (approaches.some(({ x, y }) => placeBuilding(context, x, y, kind, null) === context)) return null;
  const norm: FreeRoadDraft = { kind, ax: a.x, ay: a.y, bx: b.x, by: b.y };
  return {
    ok: true as const, path, approaches, cost: approaches.length * TOOL_INFO[kind].cost,
    len: path.length - 1, norm,
  };
}

function directBridge(state: GameState, path: RoadPathPoint[], direction: ElevatedDir): GameState {
  const grid = copyWorldGrid(state.grid);
  for (const { x, y } of path) {
    if (grid[y] === state.grid[y]) grid[y] = grid[y].slice();
    const tile = grid[y][x];
    const building = { ...tile.building, roadDirection: direction };
    if (building.type === 'road_oneway') building.flipped = direction === 'south' || direction === 'west';
    grid[y][x] = { ...tile, building };
  }
  return { ...state, grid };
}

/** 引道、桥面和通行方向在同一份快照中提交，远程重放只取绘制时的路种。 */
export function commitRoadBridge(state: GameState, draft: FreeRoadDraft) {
  const plan = planRoadBridge(state, draft);
  if (!plan) return null;
  const { kind = 'road' } = draft;
  let next: GameState = { ...state, selectedTool: kind };
  for (const { x, y } of plan.approaches) {
    const placed = placeBuilding(next, x, y, kind, null);
    if (placed === next) return { ok: false as const, reason: '桥头没有可用的引道' };
    next = placed;
  }
  next = createBridgesOnPath(next, plan.path, 'road');
  const spans = plan.path.filter(({ x, y }) => state.grid[y][x].building.type === 'water');
  if (spans.some(({ x, y }) => next.grid[y][x].building.type !== 'bridge')) {
    return { ok: false as const, reason: '桥梁需要连接两岸道路' };
  }
  if (isDirectedRoad(kind)) {
    const [a, b] = plan.path;
    next = directBridge(next, [...plan.approaches, ...spans],
      a.x < b.x ? 'south' : a.x > b.x ? 'north' : a.y < b.y ? 'west' : 'east');
  }
  return { ok: true as const, state: { ...next, selectedTool: state.selectedTool }, cost: plan.cost, label: '架设道路桥' };
}

export function reverseRoadBridge(state: GameState, x: number, y: number) {
  const direction = state.grid[y]?.[x]?.building.roadDirection;
  if (!direction) return state;
  const path = [{ x, y }];
  const { dx, dy } = ELEVATED_DIR_STEP[direction];
  for (const sign of [-1, 1]) {
    for (let i = sign; ; i += sign) {
      const px = x + dx * i, py = y + dy * i;
      if (state.grid[py]?.[px]?.building.roadDirection !== direction) break;
      path.push({ x: px, y: py });
    }
  }
  return directBridge(state, path, ELEVATED_OPPOSITE[direction]);
}

/** Inside the drag we can lay a new approach. Outside it only an existing track counts. */
export function trackPreview(grid: Tile[][], path: RoadPathPoint[], tool: Tool) {
  if (isElevatedRoadTool(tool)) {
    const plan = planElevatedRoad(grid, path, tool);
    return path.map((_, i) => !plan.ok ? 'invalid' : plan.steps[i].kind === 'build' ? 'valid' : 'land');
  }
  if (tool === 'ramp_up' || tool === 'ramp_down') {
    return path.map(({ x, y }) => canPlaceElevatedToolOnTile(grid[y]?.[x], tool, grid)
      && inferRampOrientation(grid, grid.length, x, y) ? 'land' : 'invalid');
  }
  if (isElevatedTool(tool)) {
    return path.map(({ x, y }) => {
      const tile = grid[y]?.[x];
      if (!tile) return 'invalid';
      if (canPlaceElevatedToolOnTile(tile, tool, grid)) return 'land';
      const e = tile.elevated;
      if (e) {
        if (tool === 'rail_elevated' || tool === 'hsr_elevated') {
          if (e.type === 'rail' && (e.railGrade === 'high_speed') === (tool === 'hsr_elevated')) return 'land';
        }
      }
      return 'invalid';
    });
  }
  const trackType = surfaceTrackType(tool);
  const status: ('land' | 'valid' | 'invalid')[] = path.map(({ x, y }) => {
    const tile = grid[y]?.[x];
    if (!tile || tile.building.type === 'water' || !hasGroundClearance(tile) ||
        terrainBuildError(grid, x, y, 1, 1, 'road')) return 'invalid';
    // 架桥不会覆盖旧路。纯慢行道不能接通机动车，已有混合路口仍允许通过。
    if (isCarRoadType(tool) && isSlowRoadType(tile.building.type) && !hasRoadTravel(tile, 'motor')) return 'invalid';
    return 'land';
  });
  if (!trackType || isSlowRoadType(tool) || !status.includes('land')) return status;

  const spans = findBridgeSpans(grid, path, trackType, (tile, index) => {
    if (status[index] === 'invalid') return false;
    const { type, railGrade } = tile.building;
    return matchesTrackType(tile, trackType) || type === 'grass' || type === 'tree' ||
      (trackType === 'road' && type === 'rail' && railGrade !== 'high_speed');
  });
  for (const { start, end } of spans) status.fill('valid', start, end);
  return status;
}
