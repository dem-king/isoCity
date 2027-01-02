import type { Pt } from '@/games/isocity/roadNet';
import { makeLot, type BuildingLot } from '@/games/isocity/freeLots';
import { getBuildingSize, placeBuilding } from '@/lib/simulation';
import type { Building, BuildingType, GameState } from '@/types/game';
import { bindEntranceRoads } from '../entrances';
import { freeLotPlacementError, roadsideLotAt, sitePoses, supportsFreeLot } from '../roadsideLots';

/** 未指定 yaw 时优先贴路，指定角度时中心点和正面完全由玩家控制。 */
export type BuildingPoint = Pt & { aim?: Pt; yaw?: number };
export type BuildingOrigin = Pt & Pick<Building, 'freeLot'>;
type Site = { origin: BuildingOrigin; draft: GameState; rejected?: BuildingLot; reason?: string };

export function planBuildingSite(state: GameState, at: BuildingPoint): Site {
  const { grid, roadNet } = state;
  const type = state.selectedTool as BuildingType;
  const origin = { x: at.x, y: at.y };
  const invalid = { origin, draft: state };
  if (!at.aim || !supportsFreeLot(type)) {
    if (!grid[at.y]?.[at.x]) return invalid;
    return { origin, draft: placeBuilding(state, at.x, at.y, type, null) };
  }

  // 命中的模型原点与指针可能分属不同地形格，手建只用指针的世界坐标。
  const { x, y } = at.aim;
  if (!Number.isFinite(x) || !Number.isFinite(y) || (at.yaw !== undefined && !Number.isFinite(at.yaw))) return invalid;
  if (!grid[Math.round(y)]?.[Math.round(x)]) return { ...invalid, reason: '超出城市边界' };
  bindEntranceRoads(grid, roadNet);
  const size = getBuildingSize(type).width;
  const rejected = makeLot(x, y, size, [x, y, at.yaw ?? 0]);
  if (roadsideLotAt(grid, x, y)) return { ...invalid, rejected, reason: '与相邻地块重叠' };
  for (const freeLot of sitePoses(grid, roadNet, type, x, y, at.yaw)) {
    const draft = placeBuilding(state, freeLot[0], freeLot[1], type, null, undefined, undefined, undefined, freeLot);
    if (draft === state) continue;
    bindEntranceRoads(draft.grid, roadNet);
    return { origin: { x: freeLot[0], y: freeLot[1], freeLot }, draft };
  }
  return { ...invalid, rejected, reason: freeLotPlacementError(grid, roadNet, type, [x, y, rejected.yaw]) };
}
