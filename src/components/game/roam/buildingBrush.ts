import { isWall } from '@/games/isocity/districts';
import { BUILDING_STATS, TOOL_INFO, type BuildingType, type GameState, type Tool } from '@/games/isocity/types';
import { canAffordMoney, spendMoney } from '@/lib/money';
import { isRoadType } from '@/lib/roadTypes';
import { getBuildingSize } from '@/lib/buildingSize';
import { sitePoses } from '../roadsideLots';
import { planBuildingSite, type BuildingOrigin, type BuildingPoint } from './buildingSite';

// 道路、轨道、围栏和普通树木使用各自的绘制手势。
export function isBrushBuilding(tool: Tool): tool is Tool & BuildingType {
  return Object.hasOwn(BUILDING_STATS, tool) && !isRoadType(tool) && !isWall(tool) && tool !== 'rail' && tool !== 'tree';
}

/** 补上快速拖动跳过的格子。折返时保留第一次经过的顺序，离开地图后从新落点继续。 */
export function appendBrushSegment(cells: Map<number, BuildingPoint>, size: number, previous: BuildingPoint | null, end: BuildingPoint) {
  const start = previous ?? end;
  const dx = end.x - start.x, dy = end.y - start.y;
  const count = Math.max(1, Math.abs(dx), Math.abs(dy));
  const before = cells.size;
  for (let i = 1; i <= count; i++) {
    const x = start.x + Math.round(dx * i / count);
    const y = start.y + Math.round(dy * i / count);
    const key = y * size + x;
    if (!cells.has(key)) cells.set(key, { x, y });
  }
  return cells.size !== before;
}

/** 沿上一个地块的局部坐标量间距。拖过斜街时，相邻中心即使同在一格也要分别落笔。 */
export function extendLotBrush(
  state: GameState, cells: Map<number, BuildingPoint>, previous: BuildingPoint | null, end: BuildingPoint & Required<Pick<BuildingPoint, 'aim'>>,
) {
  const type = state.selectedTool as BuildingType;
  const width = getBuildingSize(type).width;
  function add(p: typeof end) {
    // 仅用于折返去重，保留原始小数坐标。
    const key = Math.round(p.aim.y * 1000) * (state.gridSize * 1000 + 1) + Math.round(p.aim.x * 1000);
    if (!cells.has(key)) cells.set(key, p);
  }
  if (!previous?.aim) {
    add(end);
    return end;
  }
  let last = previous;
  while (last.aim) {
    const { x, y } = last.aim;
    const dx = end.aim.x - x, dy = end.aim.y - y;
    if (Math.hypot(dx, dy) < width - 1e-6) break;
    const angle = end.yaw ?? sitePoses(state.grid, state.roadNet, type, x, y).next().value?.[2] ?? 0;
    const c = Math.cos(angle), s = Math.sin(angle);
    const distance = Math.max(Math.abs(dx * c - dy * s), Math.abs(dx * s + dy * c));
    if (distance < width - 1e-6) break;
    const aim = { x: x + dx * width / distance, y: y + dy * width / distance };
    const point = { x: Math.round(aim.x), y: Math.round(aim.y), aim, yaw: end.yaw };
    add(point);
    last = point;
  }
  return last;
}

/** 在临时网格上依次校验，避免多格建筑重叠。预览和提交只使用预算内可建的原点。 */
export function buildingBrushDraft(state: GameState, path: Iterable<BuildingPoint>) {
  const tool = state.selectedTool;
  if (!isBrushBuilding(tool)) return { origins: [], draft: state };
  const cost = TOOL_INFO[tool].cost;
  let money = state.stats.money;
  let draft = state;
  const origins: BuildingOrigin[] = [];
  for (const point of path) {
    if (!canAffordMoney(money, cost)) break;
    const { draft: next, origin } = planBuildingSite(draft, point);
    if (next === draft) continue;
    draft = next;
    money = spendMoney(money, cost);
    origins.push(origin);
  }
  return { origins, draft };
}

export function planBuildingBrush(state: GameState, path: Iterable<BuildingPoint>): BuildingOrigin[] {
  return buildingBrushDraft(state, path).origins;
}
