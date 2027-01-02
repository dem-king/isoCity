/**
 * IsoCity 综合换乘枢纽（公交 ↔ 地铁 / 普速铁路 / 高铁 同台换乘）
 *
 * 现实规则：
 *  - 已开通公交线路的公交总站（车场）与轨道站（地铁站 / 火车站 / 高铁站）紧邻
 *    （两处设施占地之间的曼哈顿间距 ≤ 2 格）时，组成一座综合换乘枢纽；
 *  - 枢纽支持「公交接驳轨道」与「轨道接驳公交」两种联程出行：
 *    出发地靠近公交线路站点 → 乘公交到枢纽 → 换乘轨道到达目的地附近的车站（或反向）；
 *  - 只有已成线的车场、且未废弃/未在施工的轨道站才计入枢纽。
 *
 * 规划只依赖地块布局，结果确定，方便每帧缓存复用。
 */

import type { Tile } from '@/types/game';
import { parcelSizes } from '../types/sports';
import { planBusLines, type BusLine } from './busNetwork';

export type InterchangeRailKind = 'high_speed' | 'rail' | 'metro';

export interface InterchangeStation {
  x: number;
  y: number;
  kind: InterchangeRailKind;
}

export interface InterchangeHub {
  /** 枢纽代表坐标（首个轨道站原点，用于可达性锚点 / 面板） */
  x: number;
  y: number;
  /** 公交总站（车场）原点（2×2） */
  depot: { x: number; y: number };
  /** 与总站同台换乘的轨道站 */
  stations: InterchangeStation[];
  /** 以该总站为车场的公交线路 id */
  lineIds: number[];
}

/** 总站与轨道站占地之间允许的最大间距（曼哈顿格数） */
export const INTERCHANGE_MAX_GAP = 2;

const RAIL_STATION_KINDS: Record<string, { kind: InterchangeRailKind; width: number; height: number }> = {
  grand_rail_terminal: { kind: 'high_speed', ...parcelSizes.grand_rail_terminal },
  rail_station: { kind: 'rail', ...parcelSizes.rail_station },
  subway_station: { kind: 'metro', width: 1, height: 1 },
};

/** 两个轴对齐矩形占地之间的最小曼哈顿间距（重叠/相邻为 0 或 1） */
function footprintGap(ax: number, ay: number, as: number, bx: number, by: number, bw: number, bh: number): number {
  const dx = Math.max(0, Math.max(bx - (ax + as - 1), ax - (bx + bw - 1)));
  const dy = Math.max(0, Math.max(by - (ay + as - 1), ay - (by + bh - 1)));
  return dx + dy;
}

function isUsableStation(tile: Tile): boolean {
  const b = tile.building;
  if (b.abandoned || b.onFire) return false;
  if (b.constructionProgress !== undefined && b.constructionProgress < 100) return false;
  return true;
}

/** 收集公交总站与轨道站同台组成的换乘枢纽（仅统计已开通线路的车场） */
export function findInterchangeHubs(grid: Tile[][], gridSize: number, lines?: BusLine[]): InterchangeHub[] {
  const busLines = lines ?? planBusLines(grid, gridSize);
  if (busLines.length === 0) return [];

  const linesByDepot = new Map<string, BusLine[]>();
  for (const line of busLines) {
    const key = `${line.depot.x},${line.depot.y}`;
    const list = linesByDepot.get(key);
    if (list) list.push(line);
    else linesByDepot.set(key, [line]);
  }

  // 收集所有可运营的轨道站（仅类型原址格；站台其余占地格为 empty）
  const railStations: Array<{ x: number; y: number; kind: InterchangeRailKind; width: number; height: number }> = [];
  for (let y = 0; y < gridSize; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < gridSize; x++) {
      const tile = row[x];
      if (!tile) continue;
      const info = RAIL_STATION_KINDS[tile.building.type];
      if (!info || !isUsableStation(tile)) continue;
      railStations.push({ x, y, ...info });
    }
  }
  if (railStations.length === 0) return [];

  const hubs: InterchangeHub[] = [];
  for (const depotLines of linesByDepot.values()) {
    const depot = depotLines[0].depot;
    const stations: InterchangeStation[] = [];
    for (const st of railStations) {
      if (footprintGap(depot.x, depot.y, 2, st.x, st.y, st.width, st.height) > INTERCHANGE_MAX_GAP) continue;
      stations.push({ x: st.x, y: st.y, kind: st.kind });
    }
    if (stations.length === 0) continue;
    hubs.push({
      x: stations[0].x,
      y: stations[0].y,
      depot: { x: depot.x, y: depot.y },
      stations,
      lineIds: depotLines.map((l) => l.id),
    });
  }
  return hubs;
}

/** 某座枢纽可换乘的轨道制式（去重） */
export function hubTransitKinds(hub: InterchangeHub): InterchangeRailKind[] {
  return Array.from(new Set(hub.stations.map((s) => s.kind)));
}
