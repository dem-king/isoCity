import { PEDESTRIAN_APPROACH_TIME, PEDESTRIAN_BUILDING_ENTER_TIME } from '../constants';
import type { JourneyPurpose, Pedestrian } from '../types';

/** 人行道至室内的完整时长。 */
export const DOOR_WALK_SECONDS = PEDESTRIAN_APPROACH_TIME + PEDESTRIAN_BUILDING_ENTER_TIME;
const APPROACH = PEDESTRIAN_APPROACH_TIME / DOOR_WALK_SECONDS;
const CROSSING = PEDESTRIAN_BUILDING_ENTER_TIME / DOOR_WALK_SECONDS;

/** 顾客有单独的进店、离店步行状态。员工直接使用完整的进出门时长。 */
export function isCustomer(p: Pedestrian): boolean {
  return p.activity === 'shopping' || p.activity === 'dining';
}

export interface VisitPhase {
  x: number;
  y: number;
  phase: 'enter' | 'inside' | 'exit';
  progress: number;
}

/**
 * 将原始行人状态映射到楼的锚点和连续进度。进门从人行道到室内，出门方向相反。
 * 只在查看建筑或跟随市民时调用，模拟层不需要维护第二份位置或时钟。
 */
export function visitPhase(p: Pedestrian): VisitPhase | null {
  const { destX: x, destY: y } = p;
  const t = Math.max(0, Math.min(1, p.buildingEntryProgress));
  switch (p.state) {
    case 'exiting_door':
      return { x: p.doorX ?? p.homeX, y: p.doorY ?? p.homeY, phase: 'exit', progress: 1 - t };
    case 'approaching_home':
    case 'approaching_shop':
      return { x, y, phase: 'enter', progress: t * APPROACH };
    case 'entering_building':
      return { x, y, phase: 'enter', progress: p.returningHome || isCustomer(p) ? APPROACH + t * CROSSING : t };
    case 'inside_building':
      return { x, y, phase: 'inside', progress: Math.max(0, Math.min(1, p.activityProgress)) };
    case 'exiting_building':
      return { x, y, phase: 'exit', progress: (1 - t) * (isCustomer(p) ? CROSSING : 1) };
    case 'leaving_shop':
      return { x, y, phase: 'exit', progress: CROSSING + t * APPROACH };
    default:
      return null;
  }
}

/** 以模拟秒计，无论从人行道、车站还是停车位到达，均按同一套作息停留。 */
export function staySecondsForPurpose(purpose: JourneyPurpose): number {
  switch (purpose) {
    case 'work': return 100 + Math.random() * 70;
    case 'medical': return 48 + Math.random() * 36;
    case 'school': return 85 + Math.random() * 45;
    case 'shop': return 24 + Math.random() * 26;
    case 'leisure': return 38 + Math.random() * 42;
    case 'tour': return 30 + Math.random() * 36;
    case 'travel': return 30 + Math.random() * 20;
    default: return 20;
  }
}
