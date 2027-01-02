/**
 * 自由道路向量层（RoadNet）数据结构。
 *
 * 道路几何以「节点 + 边」的向量形式保存（直线 / 二次贝塞尔曲线），坐标单位为格，
 * 整数坐标 (i, j) 对应地块 (i, j) 的几何中心 —— 与等距投影里地块菱形的中心对齐。
 * 边在提交时会被栅格化（4 连通）回写进既有的 Tile 网格，因此寻路、交通、
 * 服务覆盖、存档等既有系统仍然只看 Tile；RoadNet 只额外记录「真实走向」，
 * 供渲染（平滑路面带）与车辆（沿曲线行驶）使用。
 */
import type { RoadBuildingType } from '@/lib/roadTypes';

export type RoadDir = 'north' | 'south' | 'east' | 'west';

export interface RoadNode {
  x: number;
  y: number;
}

export type RoadCurveKind = 'line' | 'quad';

export interface RoadEdge {
  id: string;
  /** 同一次施工的路段共用道路编号；旧路以原边 id 作为道路编号。 */
  streetId?: string;
  roadName?: string;
  /** 起点节点 id */
  a: string;
  /** 终点节点 id */
  b: string;
  kind: RoadBuildingType;
  /** 单行道切换行驶方向，几何与占地不变 */
  reversed?: boolean;
  curve: RoadCurveKind;
  /** 二次贝塞尔控制点（curve === 'quad' 时有效，格心坐标） */
  cx?: number;
  cy?: number;
  /** 弧长（格） */
  len: number;
}

export interface RoadNet {
  v: 1;
  nodes: Record<string, RoadNode>;
  edges: Record<string, RoadEdge>;
  nextId: number;
}

/** 一次自由道路绘制草稿：起点 A → 终点 B，可选二次贝塞尔控制点 C */
export interface FreeRoadDraft {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx?: number;
  cy?: number;
  kind?: RoadBuildingType;
}

/** 边栅格化后在某一块地里的区段 */
export interface RoadSpan {
  x: number;
  y: number;
  /** 沿整条边的弧长区间 */
  s0: number;
  s1: number;
  /** 归一化参数区间 0..1（= s / len） */
  t0: number;
  t1: number;
  /** 进格点（世界格心坐标） */
  ex0: number;
  ey0: number;
  /** 出格点（世界格心坐标） */
  ex1: number;
  ey1: number;
  /** 进入本格时的行进方向（沿边方向） */
  inDir: RoadDir;
  /** 离开本格时的行进方向（沿边方向） */
  outDir: RoadDir;
}

/** 单个地块的自由道路几何（供渲染与车辆取位） */
export interface TileRoadGeom {
  edgeId: string;
  kind: RoadBuildingType;
  reversed?: boolean;
  /** 进格点沿原边的累计弧长，用于跨格对齐标线。 */
  s0?: number;
  /** 世界格心坐标折线：从进格边界到出格边界，弧长均匀采样 */
  pts: number[];
  /** 格内弧长（格） */
  len: number;
  inDir: RoadDir;
  outDir: RoadDir;
}

export type FreeRoadTileGeomMap = Map<string, TileRoadGeom>;

export interface RoadPointSnap {
  x: number;
  y: number;
  /** node = 咬合已有节点；edge = 吸附到已有自由道路边上（提交时在该点打断成路口）；road = 旧网格道路格心 */
  snapped: 'node' | 'edge' | 'road' | 'center' | 'free';
}
