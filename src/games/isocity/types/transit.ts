/**
 * IsoCity 公共交通设施目录（站牌等）
 *
 * 精灵图集：/assets/sprites_transit.png（5 列 × 6 行，2048×2048），
 * 由 scripts/generate-transit-sprites.mjs 生成（SVG → sharp）。
 * 与停车场地标相同，通过 LANDMARK_DEFINITIONS 追加到末尾，不改变既有分享码编号。
 */

import { msg } from 'gt-next';
import type { LandmarkDefinition } from './landmarks';

export const TRANSIT_DEFINITIONS = [
  {
    type: 'bus_stop',
    name: msg('公交站'),
    cost: 320,
    description: msg('1×1 公交站牌与候车亭，须紧邻机动车道；与公交总站同路网连通后自动开通公交线路'),
    group: 'transit',
    sheet: 'transit',
    row: 0,
    col: 0,
    size: 1,
    maxPop: 0,
    maxJobs: 2,
    pollution: 0,
    landValue: 10,
    scale: 1.0,
  },
] as const satisfies readonly LandmarkDefinition[];

export type TransitFacilityType = (typeof TRANSIT_DEFINITIONS)[number]['type'];

/** 公交站：真正的公交停靠站点（不同于作为车场的公交总站） */
export const BUS_STOP_TYPE = 'bus_stop';
