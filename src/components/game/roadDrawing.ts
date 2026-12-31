/**
 * Road Drawing System - Renders isometric roads with lane markings, sidewalks, and traffic features
 * Extracted from CanvasIsometricGrid for better maintainability
 *
 * 所有道路类型（普通路、单行道、林荫大道、高速公路、匝道、鹅卵石路、泥土路、
 * 自行车道、步行街，以及小区车行道 / 宅间步道 / 消防通道 / 地库坡道）都在这里
 * 统一绘制：共享同一套等距道路几何，按类型叠加各自的路面颜色、车道线、绿化带、
 * 车辙、石板缝、减速带、禁停网格、坡道防滑槽等装饰。
 */

import { TILE_WIDTH, TILE_HEIGHT } from './types';
import {
  TRAFFIC_LIGHT_MIN_ZOOM,
  DIRECTION_ARROWS_MIN_ZOOM,
  MEDIAN_PLANTS_MIN_ZOOM,
  LANE_MARKINGS_MIN_ZOOM,
  SIDEWALK_MIN_ZOOM,
  SIDEWALK_MIN_ZOOM_MOBILE,
} from './constants';
import {
  analyzeMergedRoad,
  getTrafficLightState,
  drawTrafficLight,
  getTrafficFlowDirection,
  drawCrosswalks,
  drawRoadArrow,
} from './trafficSystem';
import { drawRoadSurfaceDetails, drawRoadStreetLamps, drawRoadGreenery, RoadAdjacency4 } from './roadDetail';
import { BuildingType, Tile } from '@/types/game';
import type { DecorOrientation } from '@/games/isocity/types/orientation';
import { getRoadColors } from '@/lib/roadTheme';
import {
  connectsToRoad,
  isCarRoadType,
  isRoadType,
  ROAD_DIRECTION_OFFSETS,
  ROAD_TYPE_META,
  type RoadBuildingType,
  type RoadDirection,
} from '@/lib/roadTypes';

// ============================================================================
// Types
// ============================================================================

/** Result of analyzing merged road configuration */
export type MergedRoadInfo = ReturnType<typeof analyzeMergedRoad>;

/** Options for road drawing that come from component state */
export interface RoadDrawingOptions {
  /** Function to check if a tile has a road/bridge */
  hasRoad: (gridX: number, gridY: number) => boolean;
  /** Function to get cached merge analysis for a tile */
  getMergeInfo: (gridX: number, gridY: number) => MergedRoadInfo;
  /** Is the app in mobile mode */
  isMobile: boolean;
  /** Is the user currently panning */
  isPanning: boolean;
  /** Is the user currently pinch-zooming */
  isPinchZooming: boolean;
  /** Current traffic light timer value */
  trafficLightTimer: number;
  /** Optional: get the building type at a grid coordinate (for road compatibility checks) */
  getRoadTypeAt?: (gridX: number, gridY: number) => BuildingType | null;
  /** Optional: get the orientation of an oriented gate at a grid coordinate */
  getOrientationAt?: (gridX: number, gridY: number) => DecorOrientation | undefined;
}

// ============================================================================
// Isometric axis helpers (用于沿道路方向绘制装饰)
// ============================================================================

interface RoadAxis {
  /** 沿道路轴向的单位向量（ns: 指向南 / 东南，ew: 指向东 / 东北） */
  ux: number;
  uy: number;
  /** 垂直道路轴向的单位向量 */
  nx: number;
  ny: number;
}

function getRoadAxis(orientation: 'ns' | 'ew'): RoadAxis {
  const hw = TILE_WIDTH * 0.25;
  const hh = TILE_HEIGHT * 0.25;
  const vx = hw;
  const vy = orientation === 'ns' ? hh : -hh;
  const len = Math.hypot(vx, vy);
  const ux = vx / len;
  const uy = vy / len;
  return { ux, uy, nx: -uy, ny: ux };
}

/** 中心到地块边缘中点的屏幕距离 */
const ROAD_AXIS_HALF_LEN = Math.hypot(TILE_WIDTH * 0.25, TILE_HEIGHT * 0.25);

/**
 * 等距地块边界相对“过边中点垂线”的倾斜系数。
 * 相邻地块共享的边界是从角点斜切过边中点的，所以路面臂如果只画到边中点，
 * 会在菱形斜边一侧留下楔形缺口（彩色路面、步行街、鹅卵石路最明显）。
 * 多伸出 EDGE_SLANT * 半宽 才能盖满自己地块内的整个路面截面。
 */
const EDGE_SLANT =
  Math.abs(TILE_WIDTH * TILE_WIDTH - TILE_HEIGHT * TILE_HEIGHT) / (2 * TILE_WIDTH * TILE_HEIGHT);

/** 路面臂超出边中点的安全余量（像素），避免抗锯齿留下细缝 */
const ARM_OVERHANG_MARGIN = 1.5;

/** 路面臂超出边中点的长度（路面与装饰共用） */
function getArmReach(halfWidth: number): number {
  return ROAD_AXIS_HALF_LEN + EDGE_SLANT * halfWidth + ARM_OVERHANG_MARGIN;
}

/** 计算路面臂相对 (edge - center) 向量的延伸系数，保证盖满地块斜边处的路面 */
function getArmReachFactor(halfWidth: number): number {
  return getArmReach(halfWidth) / ROAD_AXIS_HALF_LEN;
}

/**
 * 把绘制范围裁剪到略微外扩的地块菱形内。
 * 路面臂会越过边中点盖住楔形边角，裁剪后只会稍微压到相邻地块 0.75px，
 * 不会把颜色涂到相邻的不同材质道路或草地上，同时消除地块之间的抗锯齿细缝。
 */
function clipToTileDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, grow = 0.75): void {
  const cx = x + TILE_WIDTH / 2;
  const cy = y + TILE_HEIGHT / 2;
  ctx.beginPath();
  ctx.moveTo(cx, y - grow);
  ctx.lineTo(x + TILE_WIDTH + grow, cy);
  ctx.lineTo(cx, y + TILE_HEIGHT + grow);
  ctx.lineTo(x - grow, cy);
  ctx.closePath();
  ctx.clip();
}

/** 确定性伪随机 [0,1)，用于道路纹理，保证每帧一致 */
function hash01(x: number, y: number, salt: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453123;
  return v - Math.floor(v);
}

/**
 * 填充道路中心连接处：等宽圆角 + 外侧斜接补角。
 * 替代原先过大的 45° 菱形，避免彩色路面（泥土、鹅卵石、自行车道等）
 * 在每个地块中心向外凸出形成锯齿。
 * arms 需按角度顺时针排序（东、南、西、北）。
 */
function fillRoadCenterJoin(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  half: number,
  arms: Array<{ ux: number; uy: number }>
): void {
  if (arms.length === 0) {
    // 孤立地块：绘制一个与地块比例一致的小型铺装方块
    const rx = half * 2.1;
    const ry = rx * (TILE_HEIGHT / TILE_WIDTH);
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // 中心圆角（半径等于路面半宽，与直线路段等宽）
  ctx.beginPath();
  ctx.arc(cx, cy, half, 0, Math.PI * 2);
  ctx.fill();

  if (arms.length < 2) return;

  // 相邻路口外侧斜接补角
  for (let i = 0; i < arms.length; i++) {
    const a = arms[i];
    const b = arms[(i + 1) % arms.length];
    const cross = a.ux * b.uy - a.uy * b.ux;
    if (Math.abs(cross) < 0.05) continue; // 直线对向无需补角

    const na = { x: -a.uy, y: a.ux };
    const nb = { x: -b.uy, y: b.ux };
    const s = cross > 0 ? 1 : -1;
    const m1 = { x: na.x * s, y: na.y * s };
    const m2 = { x: -nb.x * s, y: -nb.y * s };
    const dot = m1.x * m2.x + m1.y * m2.y;
    const denom = 1 + dot;
    if (denom <= 0.0001) continue;

    const ox = (half / denom) * (m1.x + m2.x);
    const oy = (half / denom) * (m1.y + m2.y);

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + m1.x * half, cy + m1.y * half);
    ctx.lineTo(cx + ox, cy + oy);
    ctx.lineTo(cx + m2.x * half, cy + m2.y * half);
    ctx.closePath();
    ctx.fill();
  }
}

// ============================================================================
// 步行街绘制
// ============================================================================

/** Draw a pedestrian-only paved promenade that connects to every neighbouring road type. */
function drawPedestrianPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  gridX: number,
  gridY: number,
  currentZoom: number,
  getRoadTypeAt?: (gridX: number, gridY: number) => BuildingType | null,
  getOrientationAt?: (gridX: number, gridY: number) => DecorOrientation | undefined
): void {
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const surface = '#d2c5a9';
  const borderStone = 'rgba(160, 142, 114, 0.55)';
  const joint = 'rgba(118, 102, 78, 0.34)';
  const edgeLine = 'rgba(112, 96, 72, 0.35)';
  const roadW = w * ROAD_TYPE_META.pedestrian_path.laneWidthRatio;
  const half = roadW / 2;
  // 与其它道路统一：步行街与任何道路/桥梁相邻都连通，交叉处自然形成路口
  const armFactor = getArmReachFactor(half);
  const detailReach = getArmReach(half);

  // 步行街与任何道路相邻都兼容，但紧贴在平行道路旁边时不并入（避免每格都变成路口）
  const isConnected = (dir: RoadDirection): boolean => {
    if (!getRoadTypeAt) return false;
    return connectsToRoad('pedestrian_path', gridX, gridY, dir, getRoadTypeAt, getOrientationAt);
  };
  const north = isConnected('north');
  const east = isConnected('east');
  const south = isConnected('south');
  const west = isConnected('west');

  const edges = {
    north: { x: x + w * 0.25, y: y + h * 0.25 },
    east: { x: x + w * 0.75, y: y + h * 0.25 },
    south: { x: x + w * 0.75, y: y + h * 0.75 },
    west: { x: x + w * 0.25, y: y + h * 0.75 },
  };

  interface PedArm { ux: number; uy: number; dx: number; dy: number; len: number; }
  const makeArm = (edge: { x: number; y: number }): PedArm => {
    const dx = edge.x - cx;
    const dy = edge.y - cy;
    const len = Math.hypot(dx, dy);
    return { ux: dx / len, uy: dy / len, dx, dy, len };
  };

  // 按角度顺时针排序（东、南、西、北），用于中心连接
  const arms: PedArm[] = [];
  if (east) arms.push(makeArm(edges.east));
  if (south) arms.push(makeArm(edges.south));
  if (west) arms.push(makeArm(edges.west));
  if (north) arms.push(makeArm(edges.north));

  // 路面臂会越过边中点补满斜边缺口，这里裁剪到本地块范围，避免涂到邻格
  ctx.save();
  clipToTileDiamond(ctx, x, y);
  ctx.fillStyle = surface;

  if (arms.length === 0) {
    // 孤立地块：小型铺装广场
    const rx = half * 2.15;
    const ry = rx * (h / w);
    const drawPlaza = () => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.lineTo(cx + rx, cy);
      ctx.lineTo(cx, cy + ry);
      ctx.lineTo(cx - rx, cy);
      ctx.closePath();
    };
    drawPlaza();
    ctx.fill();

    if (currentZoom >= LANE_MARKINGS_MIN_ZOOM) {
      ctx.save();
      drawPlaza();
      ctx.clip();
      ctx.strokeStyle = joint;
      ctx.lineWidth = 0.55;
      // 内圈菱形 + 十字分缝
      const k = 0.55;
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry * k);
      ctx.lineTo(cx + rx * k, cy);
      ctx.lineTo(cx, cy + ry * k);
      ctx.lineTo(cx - rx * k, cy);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.85, cy);
      ctx.lineTo(cx + rx * 0.85, cy);
      ctx.moveTo(cx, cy - ry * 0.85);
      ctx.lineTo(cx, cy + ry * 0.85);
      ctx.stroke();
      ctx.restore();

      // 外框边线
      ctx.strokeStyle = borderStone;
      ctx.lineWidth = 1;
      drawPlaza();
      ctx.stroke();
    }
    ctx.restore();
    // 路边绿化（孤立广场四周）
    drawRoadGreenery(ctx, {
      x, y, gridX, gridY, zoom: currentZoom, buildingType: 'pedestrian_path',
      adj: { north, east, south, west },
    });
    return;
  }

  // 连通路面：各方向臂 + 圆角中心连接
  const drawArm = (arm: PedArm) => {
    const nx = -arm.uy;
    const ny = arm.ux;
    const stopX = cx + arm.dx * armFactor;
    const stopY = cy + arm.dy * armFactor;
    ctx.beginPath();
    ctx.moveTo(cx + nx * half, cy + ny * half);
    ctx.lineTo(stopX + nx * half, stopY + ny * half);
    ctx.lineTo(stopX - nx * half, stopY - ny * half);
    ctx.lineTo(cx - nx * half, cy - ny * half);
    ctx.closePath();
    ctx.fill();
  };
  for (const arm of arms) drawArm(arm);
  fillRoadCenterJoin(ctx, cx, cy, half, arms.map((a) => ({ ux: a.ux, uy: a.uy })));

  if (currentZoom >= LANE_MARKINGS_MIN_ZOOM) {
    // 镶边石 + 错缝铺装
    ctx.save();
    for (const arm of arms) {
      const nx = -arm.uy;
      const ny = arm.ux;
      const reach = detailReach;
      const p = (a: number, c: number) => ({
        x: cx + arm.ux * a + nx * c,
        y: cy + arm.uy * a + ny * c,
      });
      const quad = (a0: number, a1: number, c0: number, c1: number) => {
        const p1 = p(a0, c0);
        const p2 = p(a1, c0);
        const p3 = p(a1, c1);
        const p4 = p(a0, c1);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.closePath();
      };

      // 两侧镶边石
      ctx.fillStyle = borderStone;
      quad(0, reach, -half, -half + 0.95);
      ctx.fill();
      quad(0, reach, half - 0.95, half);
      ctx.fill();

      // 外侧细线
      ctx.strokeStyle = edgeLine;
      ctx.lineWidth = 0.55;
      for (const c of [-half, half]) {
        const p1 = p(0, c);
        const p2 = p(reach, c);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      // 错缝铺装石缝
      ctx.strokeStyle = joint;
      ctx.lineWidth = 0.5;
      const innerHalf = half - 0.95;
      const step = 4.2;
      for (let a = step; a <= reach; a += step) {
        const p1 = p(a, -innerHalf);
        const p2 = p(a, innerHalf);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      let row = 0;
      for (let a = 0; a < reach; a += step) {
        const a1 = Math.min(reach, a + step);
        const shift = (row % 2 === 0 ? -1 : 1) * innerHalf * 0.36;
        const p1 = p(a, shift);
        const p2 = p(a1, shift);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        row++;
      }
    }
    ctx.restore();
  }
  ctx.restore();

  // 路边绿化：步道两侧的树、灌木、花丛、草簇
  drawRoadGreenery(ctx, {
    x, y, gridX, gridY, zoom: currentZoom, buildingType: 'pedestrian_path',
    adj: { north, east, south, west },
  });
}

// ============================================================================
// 高速公路绘制
// ============================================================================

type HighwayArmKey = 'east' | 'south' | 'west' | 'north';

/** 顺时针顺序（屏幕坐标），用于识别相邻转向臂 */
const HIGHWAY_ARM_CYCLE: HighwayArmKey[] = ['east', 'south', 'west', 'north'];

/** 每条臂所属的道路轴向（north/south → ns，east/west → ew） */
const HIGHWAY_ARM_ORIENTATION: Record<HighwayArmKey, 'ns' | 'ew'> = {
  north: 'ns',
  south: 'ns',
  east: 'ew',
  west: 'ew',
};

/** 指向地块边界中点的单位向量（与 getRoadAxis 保持一致） */
function getHighwayArmVector(key: HighwayArmKey): { ux: number; uy: number } {
  const ns = getRoadAxis('ns'); // 指向南
  const ew = getRoadAxis('ew'); // 指向东
  switch (key) {
    case 'south':
      return { ux: ns.ux, uy: ns.uy };
    case 'north':
      return { ux: -ns.ux, uy: -ns.uy };
    case 'east':
      return { ux: ew.ux, uy: ew.uy };
    default:
      return { ux: -ew.ux, uy: -ew.uy };
  }
}

function isOppositeHighwayArm(a: HighwayArmKey, b: HighwayArmKey): boolean {
  return (
    (a === 'north' && b === 'south') ||
    (a === 'south' && b === 'north') ||
    (a === 'east' && b === 'west') ||
    (a === 'west' && b === 'east')
  );
}

interface HighwayRampOpening {
  orientation: 'ns' | 'ew';
  /** 开口所在横向侧：+1 为 c>0 侧（ns 轴的 west 侧 / ew 轴的 south 侧），-1 为另一侧 */
  side: 1 | -1;
}

interface HighwayDecorationOptions {
  ctx: CanvasRenderingContext2D;
  cx: number;
  cy: number;
  gridX: number;
  gridY: number;
  zoom: number;
  roadW: number;
  north: boolean;
  east: boolean;
  south: boolean;
  west: boolean;
  /** 侧面接入的匝道开口（高速直行段） */
  rampOpenings?: HighwayRampOpening[];
  /** 端头接入的匝道方向：隔离带在端头前收口，让高速路面自然并入匝道喇叭口 */
  endRampArms?: HighwayArmKey[];
}

/**
 * 高速公路标线（直道 + 弯道 + 路口），全部相对路面半宽计算，
 * 直道与弯道的车道宽度、隔离带、路缘线完全一致。
 */
function drawHighwayDecorations(opts: HighwayDecorationOptions): void {
  const { ctx, cx, cy, zoom, roadW, north, east, south, west, rampOpenings, endRampArms } = opts;
  if (zoom < LANE_MARKINGS_MIN_ZOOM) return;

  const colors = getRoadColors();
  const half = roadW / 2;
  const shoulderW = Math.min(2.6, half * 0.22);
  const edgeC = half - shoulderW - 0.65;
  const medianHalf = Math.max(1.05, Math.min(1.35, half * 0.095));
  const dashC = medianHalf + (edgeC - medianHalf) * 0.5;
  const reach = getArmReach(half);

  const armPresent: Record<HighwayArmKey, boolean> = { north, east, south, west };
  const activeArms = HIGHWAY_ARM_CYCLE.filter((key) => armPresent[key]);
  if (activeArms.length === 0) return;

  const SHOULDER_FILL = 'rgba(255, 255, 255, 0.055)';
  const EDGE_LINE = 'rgba(255, 255, 255, 0.86)';
  const DASH_LINE = 'rgba(255, 255, 255, 0.58)';
  const MEDIAN_OUTLINE = 'rgba(38, 42, 48, 0.78)';
  const MEDIAN_HIGHLIGHT = 'rgba(255, 255, 255, 0.35)';
  const DASH_PATTERN = [4.2, 3.2];

  ctx.save();

  // ------------------------------------------------------------------
  // 直道（或路口的贯通方向）
  // ------------------------------------------------------------------
  const drawStraightSpan = (orientation: 'ns' | 'ew', aStart: number, aEnd: number): void => {
    const axis = getRoadAxis(orientation);
    const pt = (a: number, c: number) => ({
      x: cx + axis.ux * a + axis.nx * c,
      y: cy + axis.uy * a + axis.ny * c,
    });
    const quad = (a0: number, a1: number, c0: number, c1: number) => {
      const p1 = pt(a0, c0);
      const p2 = pt(a1, c0);
      const p3 = pt(a1, c1);
      const p4 = pt(a0, c1);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
    };
    const along = (a0: number, a1: number, c: number) => {
      const p1 = pt(a0, c);
      const p2 = pt(a1, c);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    };

    // 侧面匝道开口：对应半幅的路肩带与路缘线在开口处断开，让匝道喇叭口接进来
    const spanOpenings = (rampOpenings ?? []).filter((o) => o.orientation === orientation);
    const openingHalf = RAMP_SIDE_HALF;
    const drawShoulderBand = (side: 1 | -1): void => {
      const c0 = side === 1 ? half - shoulderW : -half;
      const c1 = side === 1 ? half : -(half - shoulderW);
      if (!spanOpenings.some((o) => o.side === side)) {
        quad(aStart, aEnd, c0, c1);
        ctx.fill();
        return;
      }
      if (aStart < -openingHalf) {
        quad(aStart, Math.min(aEnd, -openingHalf), c0, c1);
        ctx.fill();
      }
      if (aEnd > openingHalf) {
        quad(Math.max(aStart, openingHalf), aEnd, c0, c1);
        ctx.fill();
      }
    };
    const drawEdgeLine = (c: number): void => {
      const side: 1 | -1 = c > 0 ? 1 : -1;
      if (!spanOpenings.some((o) => o.side === side)) {
        along(aStart, aEnd, c);
        return;
      }
      // 开口两端的边线断口做斜切倒角，看起来像导流鼻端而不是被直直切断
      const chamfer = 2.8;
      const chamferEnd = (a: number, out: 1 | -1) => {
        const p1 = pt(a, c);
        const p2 = pt(a + out * chamfer, c - side * chamfer);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      };
      if (aStart < -openingHalf) {
        along(aStart, Math.min(aEnd, -openingHalf), c);
        chamferEnd(-openingHalf, -1);
      }
      if (aEnd > openingHalf) {
        along(Math.max(aStart, openingHalf), aEnd, c);
        chamferEnd(openingHalf, 1);
      }
    };

    // 路肩浅色带（铺满两侧）
    ctx.fillStyle = SHOULDER_FILL;
    drawShoulderBand(-1);
    drawShoulderBand(1);

    // 中央混凝土隔离带（端头接匝道时提前收口，留出全宽路面并入匝道喇叭口）
    let medStart = aStart;
    let medEnd = aEnd;
    const medianTrim = half * 0.42;
    const trimLimit = ROAD_AXIS_HALF_LEN - medianTrim;
    if (orientation === 'ns') {
      if (endRampArms?.includes('north')) medStart = Math.max(medStart, -trimLimit);
      if (endRampArms?.includes('south')) medEnd = Math.min(medEnd, trimLimit);
    } else {
      if (endRampArms?.includes('west')) medStart = Math.max(medStart, -trimLimit);
      if (endRampArms?.includes('east')) medEnd = Math.min(medEnd, trimLimit);
    }
    if (medEnd > medStart) {
      ctx.fillStyle = colors.MEDIAN_CONCRETE;
      quad(medStart, medEnd, -medianHalf, medianHalf);
      ctx.fill();
      const roundEnds: number[] = [];
      if (medStart > aStart + 0.01) roundEnds.push(medStart);
      if (medEnd < aEnd - 0.01) roundEnds.push(medEnd);
      for (const aEndPos of roundEnds) {
        const p = pt(aEndPos, 0);
        ctx.beginPath();
        ctx.arc(p.x, p.y, medianHalf, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = MEDIAN_OUTLINE;
      ctx.lineWidth = 0.5;
      quad(medStart, medEnd, -medianHalf, medianHalf);
      ctx.stroke();
      for (const aEndPos of roundEnds) {
        const p = pt(aEndPos, 0);
        ctx.beginPath();
        ctx.arc(p.x, p.y, medianHalf, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = MEDIAN_HIGHLIGHT;
      ctx.lineWidth = 0.5;
      ctx.lineCap = 'butt';
      along(medStart, medEnd, -medianHalf * 0.28);
    }

    // 两侧路缘白色实线
    ctx.strokeStyle = EDGE_LINE;
    ctx.lineWidth = 0.95;
    ctx.lineCap = 'butt';
    drawEdgeLine(-edgeC);
    drawEdgeLine(edgeC);

    // 双向四车道：每侧一条虚线分隔
    const period = DASH_PATTERN[0] + DASH_PATTERN[1];
    const gStart = cx * axis.ux + cy * axis.uy + aStart;
    ctx.strokeStyle = DASH_LINE;
    ctx.lineWidth = 0.7;
    ctx.setLineDash(DASH_PATTERN);
    // 对齐全局相位，让相邻地块的虚线跨过接缝仍然连续
    ctx.lineDashOffset = ((gStart % period) + period) % period;
    along(aStart, aEnd, -dashC);
    along(aStart, aEnd, dashC);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  };

  // ------------------------------------------------------------------
  // 弯道：两条相邻臂之间用三次贝塞尔曲线连接
  // 每条标线在共享地块边缘处与相邻直道标线端点重合、切线方向一致，
  // 因此跨地块接缝处不会出现错位或折角；各偏移量等距嵌套，形成同心弯道。
  // ------------------------------------------------------------------
  const drawBend = (armA: HighwayArmKey, armB: HighwayArmKey): void => {
    const uA = getHighwayArmVector(armA);
    const uB = getHighwayArmVector(armB);
    const axisA = getRoadAxis(HIGHWAY_ARM_ORIENTATION[armA]);
    const axisB = getRoadAxis(HIGHWAY_ARM_ORIENTATION[armB]);
    const nA = { x: axisA.nx, y: axisA.ny };
    const nB = { x: axisB.nx, y: axisB.ny };

    // 弯道内侧方向（两臂的角平分方向）
    let inX = uA.ux + uB.ux;
    let inY = uA.uy + uB.uy;
    const inLen = Math.hypot(inX, inY) || 1;
    inX /= inLen;
    inY /= inLen;

    // 直道标线的横向偏移符号：使正值始终指向弯道内侧
    const sA = nA.x * inX + nA.y * inY >= 0 ? 1 : -1;
    const sB = nB.x * inX + nB.y * inY >= 0 ? 1 : -1;

    // 控制点回拉长度：弯道中段间距与直道一致（约 1.13 倍路面半宽）
    const k = half * 0.5;
    const SEGMENTS = 20;

    // 中心到地块菱形边缘的垂直距离
    const edgeDist = (TILE_HEIGHT / 2) / Math.hypot(1, TILE_HEIGHT / TILE_WIDTH);

    /**
     * 求第 c 条标线（横向偏移 c，沿直道坐标系的轴法线 n）与前方地块边缘的交点。
     * 地块边缘在屏幕空间里相对车道方向是斜的，所以沿臂距离随 c 线性变化，
     * 只有取这个交点才能与相邻地块的直道标线严丝合缝。
     */
    const edgePoint = (
      axis: RoadAxis,
      u: { ux: number; uy: number },
      c: number
    ): { x: number; y: number } => {
      const n = { x: axis.nx, y: axis.ny };
      // 该臂所朝向的地块边缘外法线（单位向量）
      const m = {
        x: Math.sign(u.ux) * Math.abs(u.uy),
        y: Math.sign(u.uy) * Math.abs(u.ux),
      };
      const mu = m.x * u.ux + m.y * u.uy;
      const mn = m.x * n.x + m.y * n.y;
      const aEdge = (edgeDist - c * mn) / mu;
      return { x: cx + aEdge * u.ux + c * n.x, y: cy + aEdge * u.uy + c * n.y };
    };

    /** 生成弯道内偏移 c（c>0 内侧，c<0 外侧）的平行曲线采样点 */
    const curveFor = (c: number): Array<{ x: number; y: number }> => {
      const cA = c * sA;
      const cB = c * sB;
      const p0 = edgePoint(axisA, uA, cA);
      const p3 = edgePoint(axisB, uB, cB);
      const p1 = { x: p0.x - uA.ux * k, y: p0.y - uA.uy * k };
      const p2 = { x: p3.x - uB.ux * k, y: p3.y - uB.uy * k };

      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i <= SEGMENTS; i++) {
        const t = i / SEGMENTS;
        const mt = 1 - t;
        const b0 = mt * mt * mt;
        const b1 = 3 * mt * mt * t;
        const b2 = 3 * mt * t * t;
        const b3 = t * t * t;
        pts.push({
          x: b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x,
          y: b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y,
        });
      }
      return pts;
    };

    const traceCurve = (pts: Array<{ x: number; y: number }>) => {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
    };

    const strokeCurve = (c: number, color: string, width: number, dash?: number[]): void => {
      traceCurve(curveFor(c));
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'butt';
      if (dash) ctx.setLineDash(dash);
      ctx.stroke();
      if (dash) ctx.setLineDash([]);
    };

    const fillBand = (c0: number, c1: number, color: string): void => {
      const a = curveFor(c0);
      const b = curveFor(c1);
      ctx.beginPath();
      for (let i = 0; i < a.length; i++) {
        if (i === 0) ctx.moveTo(a[i].x, a[i].y);
        else ctx.lineTo(a[i].x, a[i].y);
      }
      for (let i = b.length - 1; i >= 0; i--) {
        ctx.lineTo(b[i].x, b[i].y);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    // 沿弯道连续的路肩
    fillBand(-half, -(half - shoulderW), SHOULDER_FILL);
    fillBand(half - shoulderW, half, SHOULDER_FILL);

    // 沿弯道连续的混凝土隔离带
    fillBand(-medianHalf, medianHalf, colors.MEDIAN_CONCRETE);
    strokeCurve(-medianHalf, MEDIAN_OUTLINE, 0.5);
    strokeCurve(medianHalf, MEDIAN_OUTLINE, 0.5);
    strokeCurve(-medianHalf * 0.28, MEDIAN_HIGHLIGHT, 0.5);

    // 路缘白色实线
    strokeCurve(-edgeC, EDGE_LINE, 0.95);
    strokeCurve(edgeC, EDGE_LINE, 0.95);

    // 同向车道虚线（沿曲线弯曲）
    strokeCurve(-dashC, DASH_LINE, 0.7, DASH_PATTERN);
    strokeCurve(dashC, DASH_LINE, 0.7, DASH_PATTERN);
  };

  // 两条相邻臂 → 弯道
  if (activeArms.length === 2 && !isOppositeHighwayArm(activeArms[0], activeArms[1])) {
    drawBend(activeArms[0], activeArms[1]);
    ctx.restore();
    return;
  }

  if (activeArms.length >= 3) {
    // 三岔 / 四岔：贯通方向画到边界；四岔时横向在纵向主干前截止，
    // 避免两组隔离带与车道线在中心交叉成一团。
    const hasNS = north && south;
    const hasEW = east && west;
    if (hasNS) drawStraightSpan('ns', -reach, reach);
    if (hasEW) {
      if (hasNS) {
        const gap = half * 1.12;
        drawStraightSpan('ew', -reach, -gap);
        drawStraightSpan('ew', gap, reach);
      } else {
        drawStraightSpan('ew', -reach, reach);
      }
    }
    ctx.restore();
    return;
  }

  // 对向直道
  if (north && south) drawStraightSpan('ns', -reach, reach);
  if (east && west) drawStraightSpan('ew', -reach, reach);

  // 断头路（单臂）：只画到中心附近圆头处
  if (activeArms.length === 1) {
    const arm = activeArms[0];
    const orientation = HIGHWAY_ARM_ORIENTATION[arm];
    const positive = arm === 'south' || arm === 'east';
    const tip = half * 0.45;
    drawStraightSpan(orientation, positive ? -tip : -reach, positive ? reach : tip);
  }

  ctx.restore();
}

// ============================================================================
// 特殊路面装饰（沿等距道路轴向绘制）
// ============================================================================

interface RoadDecorationOptions {
  ctx: CanvasRenderingContext2D;
  cx: number;
  cy: number;
  gridX: number;
  gridY: number;
  zoom: number;
  roadW: number;
  buildingType: RoadBuildingType;
  north: boolean;
  east: boolean;
  south: boolean;
  west: boolean;
}

function drawRoadTypeDecorations(opts: RoadDecorationOptions): void {
  const {
    ctx, cx, cy, gridX, gridY, zoom, roadW, buildingType,
    north, east, south, west,
  } = opts;

  if (zoom < LANE_MARKINGS_MIN_ZOOM) return;

  const hasNS = north || south;
  const hasEW = east || west;
  // 拐角与路口保持简洁，由通用标线处理
  if (hasNS && hasEW) return;

  const orientation: 'ns' | 'ew' = hasEW && !hasNS ? 'ew' : 'ns';
  const axis = getRoadAxis(orientation);
  const half = roadW / 2;
  // 与路面臂保持同样延伸，否则装饰会在接缝处比路面短一截
  const reach = getArmReach(half);

  // 装饰只覆盖实际连通的路面（断头路只画到中心附近，不溢出到草地/底图）
  const centerPad = roadW * 0.85;
  let aStart = -centerPad;
  let aEnd = centerPad;
  if (orientation === 'ns') {
    if (north) aStart = -reach;
    if (south) aEnd = reach;
  } else {
    if (west) aStart = -reach;
    if (east) aEnd = reach;
  }

  const pt = (a: number, c: number) => ({
    x: cx + axis.ux * a + axis.nx * c,
    y: cy + axis.uy * a + axis.ny * c,
  });
  const quad = (a0: number, a1: number, c0: number, c1: number) => {
    const p1 = pt(a0, c0);
    const p2 = pt(a1, c0);
    const p3 = pt(a1, c1);
    const p4 = pt(a0, c1);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
  };
  const along = (a0: number, a1: number, c: number) => {
    const p1 = pt(a0, c);
    const p2 = pt(a1, c);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  };
  const across = (a: number, c0: number, c1: number) => {
    const p1 = pt(a, c0);
    const p2 = pt(a, c1);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  };

  const colors = getRoadColors();
  ctx.save();

  if (buildingType === 'avenue') {
    // 中央绿化带
    const medianHalf = 1.9;
    ctx.fillStyle = '#3e6d37';
    quad(aStart, aEnd, -medianHalf, medianHalf);
    ctx.fill();
    ctx.strokeStyle = 'rgba(26, 48, 22, 0.85)';
    ctx.lineWidth = 0.5;
    quad(aStart, aEnd, -medianHalf, medianHalf);
    ctx.stroke();

    // 绿化带上的灌木 / 小树冠（确定性分布）
    const span = aEnd - aStart;
    const canopyR = Math.min(1.9, roadW * 0.17);
    for (let i = 0; i < 4; i++) {
      const a = aStart + span * (0.14 + i * 0.24) + (hash01(gridX, gridY, i + 5) - 0.5) * 2;
      const p = pt(a, 0);
      // 阴影
      ctx.fillStyle = 'rgba(24, 44, 20, 0.35)';
      ctx.beginPath();
      ctx.arc(p.x + 0.5, p.y - 0.4, canopyR, 0, Math.PI * 2);
      ctx.fill();
      // 树冠
      ctx.fillStyle = i % 2 === 0 ? '#5a9149' : '#4c8140';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 0.9, canopyR, 0, Math.PI * 2);
      ctx.fill();
      // 高光
      ctx.fillStyle = 'rgba(140, 190, 110, 0.55)';
      ctx.beginPath();
      ctx.arc(p.x - canopyR * 0.3, p.y - 0.9 - canopyR * 0.3, canopyR * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    // 绿化带两侧黄线 + 路缘白线
    ctx.strokeStyle = colors.CENTER_LINE;
    ctx.lineWidth = 0.7;
    along(aStart, aEnd, -(medianHalf + 0.65));
    along(aStart, aEnd, medianHalf + 0.65);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 0.75;
    along(aStart, aEnd, -(half - 0.75));
    along(aStart, aEnd, half - 0.75);
  } else if (buildingType === 'bike_lane') {
    // 深色细描边 + 白色实线边线
    ctx.strokeStyle = 'rgba(24, 52, 40, 0.45)';
    ctx.lineWidth = 0.8;
    along(aStart, aEnd, -half);
    along(aStart, aEnd, half);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 0.65;
    along(aStart, aEnd, -(half - 0.75));
    along(aStart, aEnd, half - 0.75);

    // 自行车图标 / 方向箭头交替（沿道路方向旋转）
    if (zoom >= DIRECTION_ARROWS_MIN_ZOOM) {
      const angle = Math.atan2(axis.uy, axis.ux);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 0.7;
      ctx.lineCap = 'round';
      if ((gridX + gridY) % 2 === 0) {
        const s = Math.min(1.65, roadW * 0.27);
        ctx.beginPath();
        ctx.arc(-s, 0, s * 0.82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s, 0, s * 0.82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s, 0);
        ctx.lineTo(-s * 0.25, -s * 0.9);
        ctx.lineTo(s * 0.55, -s * 0.9);
        ctx.lineTo(s, 0);
        ctx.moveTo(-s * 0.25, -s * 0.9);
        ctx.lineTo(s * 0.1, 0);
        ctx.lineTo(-s, 0);
        ctx.stroke();
      } else {
        // 骑行方向双箭头
        const s = Math.min(1.9, roadW * 0.3);
        for (const off of [-s * 0.85, s * 0.85]) {
          ctx.beginPath();
          ctx.moveTo(off - s * 0.55, -s * 0.55);
          ctx.lineTo(off + s * 0.4, 0);
          ctx.lineTo(off - s * 0.55, s * 0.55);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  } else if (buildingType === 'cobblestone_road') {
    // 错缝石板路面：每块石头轻微明暗差异 + 细接缝 + 两侧路缘石
    const span = aEnd - aStart;
    const curbW = 1.15;
    const innerHalf = half - curbW;
    const rows = Math.max(3, Math.round(span / 3.2));
    const rowH = span / rows;
    const cols = 2;

    for (let i = 0; i < rows; i++) {
      const a0 = aStart + i * rowH;
      const a1 = a0 + rowH;
      const shift = (i % 2 === 0 ? -0.5 : 0.5) * (innerHalf * 2 / cols) * 0.5;
      for (let c = 0; c < cols; c++) {
        const c0 = -innerHalf + (innerHalf * 2 * c) / cols + shift;
        const c1 = c0 + (innerHalf * 2) / cols;
        const cc0 = Math.max(-innerHalf, c0);
        const cc1 = Math.min(innerHalf, c1);
        if (cc1 - cc0 < 0.4) continue;
        const shade = hash01(gridX * 17 + i, gridY * 11 + c, 9);
        ctx.fillStyle = shade > 0.5
          ? `rgba(255, 246, 228, ${(shade - 0.5) * 0.22})`
          : `rgba(46, 38, 28, ${(0.5 - shade) * 0.22})`;
        quad(a0 + 0.3, a1 - 0.3, cc0 + 0.25, cc1 - 0.25);
        ctx.fill();
      }
    }

    // 石板接缝
    ctx.strokeStyle = 'rgba(58, 48, 36, 0.4)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= rows; i++) {
      across(aStart + i * rowH, -innerHalf, innerHalf);
    }
    for (let i = 0; i < rows; i++) {
      const a0 = aStart + i * rowH;
      const a1 = a0 + rowH;
      const shift = (i % 2 === 0 ? -0.5 : 0.5) * (innerHalf * 2 / cols) * 0.5;
      for (let c = 1; c < cols; c++) {
        const pos = -innerHalf + (innerHalf * 2 * c) / cols + shift;
        if (pos > -innerHalf + 0.5 && pos < innerHalf - 0.5) {
          along(a0, a1, pos);
        }
      }
    }

    // 两侧路缘石
    ctx.fillStyle = 'rgba(208, 197, 178, 0.55)';
    quad(aStart, aEnd, -half, -half + curbW);
    ctx.fill();
    quad(aStart, aEnd, half - curbW, half);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 44, 34, 0.42)';
    ctx.lineWidth = 0.5;
    along(aStart, aEnd, -half);
    along(aStart, aEnd, half);
    along(aStart, aEnd, -innerHalf);
    along(aStart, aEnd, innerHalf);
  } else if (buildingType === 'dirt_road') {
    const span = aEnd - aStart;

    // 柔和车辙
    ctx.fillStyle = 'rgba(84, 62, 36, 0.42)';
    quad(aStart, aEnd, -half * 0.68, -half * 0.26);
    ctx.fill();
    quad(aStart, aEnd, half * 0.26, half * 0.68);
    ctx.fill();
    // 中央微亮土脊
    ctx.fillStyle = 'rgba(226, 200, 156, 0.22)';
    quad(aStart, aEnd, -half * 0.14, half * 0.14);
    ctx.fill();

    // 边缘柔和暗线
    ctx.strokeStyle = 'rgba(96, 74, 44, 0.42)';
    ctx.lineWidth = 0.6;
    along(aStart, aEnd, -half);
    along(aStart, aEnd, half);

    // 碎石与土粒
    for (let i = 0; i < 9; i++) {
      const a = aStart + hash01(gridX, gridY, i * 3 + 1) * span;
      const c = (hash01(gridX, gridY, i * 3 + 2) * 2 - 1) * half * 0.72;
      const p = pt(a, c);
      const light = i % 2 === 0;
      ctx.fillStyle = light ? 'rgba(224, 200, 160, 0.4)' : 'rgba(88, 64, 36, 0.32)';
      const r = 0.5 + hash01(gridX, gridY, i * 3 + 3) * 0.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 路缘草簇：让土路自然过渡到草地
    const tuftCount = Math.max(2, Math.round(span / 6.5));
    ctx.strokeStyle = 'rgba(96, 134, 78, 0.8)';
    ctx.lineWidth = 0.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < tuftCount; i++) {
      const a = aStart + span * ((i + 0.5) / tuftCount) + (hash01(gridX, gridY, i + 31) - 0.5) * 2.4;
      const side = i % 2 === 0 ? -1 : 1;
      const c = side * (half + 0.6 + hash01(gridX, gridY, i + 47) * 0.6);
      const p = pt(a, c);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 0.9, p.y - 1.7);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 0.2, p.y - 2.1);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 1.0, p.y - 1.5);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  } else if (buildingType === 'community_road') {
    // 小区宅间车行道：浅色边线 + 中央细虚线 + 黄黑减速带（限速缓行）
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = 0.7;
    along(aStart, aEnd, -(half - 0.75));
    along(aStart, aEnd, half - 0.75);

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.48)';
    ctx.lineWidth = 0.5;
    ctx.setLineDash([2, 3.2]);
    along(aStart, aEnd, 0);
    ctx.setLineDash([]);

    if (aEnd - aStart > roadW * 1.4) {
      const bandHalf = half - 0.9;
      const bumpA = (aStart + aEnd) / 2;
      const bumpW = 1.8;
      const stripes = 6;
      for (let i = 0; i < stripes; i++) {
        const c0 = -bandHalf + (2 * bandHalf * i) / stripes;
        const c1 = -bandHalf + (2 * bandHalf * (i + 1)) / stripes;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.9)' : 'rgba(32, 35, 40, 0.9)';
        quad(bumpA - bumpW / 2, bumpA + bumpW / 2, c0, c1);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 0.45;
      across(bumpA - bumpW / 2, -bandHalf, bandHalf);
    }
  } else if (buildingType === 'community_path') {
    // 宅间步道：砖红色透水砖错缝铺装 + 浅石镶边，两侧由 drawRoadGreenery 补绿化
    const curbW = 0.85;
    const innerHalf = Math.max(0.5, half - curbW);
    ctx.fillStyle = 'rgba(232, 217, 194, 0.72)';
    quad(aStart, aEnd, -half, -innerHalf);
    ctx.fill();
    quad(aStart, aEnd, innerHalf, half);
    ctx.fill();

    ctx.strokeStyle = 'rgba(118, 94, 72, 0.45)';
    ctx.lineWidth = 0.55;
    along(aStart, aEnd, -half);
    along(aStart, aEnd, half);
    along(aStart, aEnd, -innerHalf);
    along(aStart, aEnd, innerHalf);

    const rows = Math.max(2, Math.round((aEnd - aStart) / 3.1));
    const rowH = (aEnd - aStart) / rows;
    ctx.strokeStyle = 'rgba(116, 84, 62, 0.38)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= rows; i++) {
      across(aStart + i * rowH, -innerHalf, innerHalf);
    }
    for (let i = 0; i < rows; i++) {
      const a0 = aStart + i * rowH;
      along(a0, a0 + rowH, i % 2 === 0 ? -innerHalf * 0.34 : innerHalf * 0.34);
    }
  } else if (buildingType === 'fire_lane') {
    // 消防通道：两侧黄色实线 + 中央黄色禁停网格 + 警示菱形标识
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.lineWidth = 0.85;
    along(aStart, aEnd, -(half - 0.65));
    along(aStart, aEnd, half - 0.65);

    const inner = Math.max(0.8, half - 1.05);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.46)';
    ctx.lineWidth = 0.5;
    const diagSpan = inner * 2;
    for (let a0 = aStart - diagSpan; a0 <= aEnd; a0 += 3.6) {
      const a1 = a0 + diagSpan;
      const s1 = Math.max(aStart, a0);
      const e1 = Math.min(aEnd, a1);
      if (e1 > s1) {
        const p1 = pt(s1, -inner + (s1 - a0));
        const p2 = pt(e1, -inner + (e1 - a0));
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      const s2 = Math.max(aStart, a0);
      const e2 = Math.min(aEnd, a1);
      if (e2 > s2) {
        const p1 = pt(s2, inner - (s2 - a0));
        const p2 = pt(e2, inner - (e2 - a0));
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }

    if (zoom >= DIRECTION_ARROWS_MIN_ZOOM && aEnd - aStart > roadW * 1.2) {
      const cxMark = (aStart + aEnd) / 2;
      const r = Math.min(2.1, half * 0.55);
      const diamond = (a: number, c: number, rad: number) => {
        const p1 = pt(a - rad, c);
        const p2 = pt(a, c + rad * 0.72);
        const p3 = pt(a + rad, c);
        const p4 = pt(a, c - rad * 0.72);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.closePath();
      };
      ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
      diamond(cxMark, 0, r);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40, 32, 12, 0.75)';
      ctx.lineWidth = 0.5;
      diamond(cxMark, 0, r);
      ctx.stroke();
      const barTop = pt(cxMark - r * 0.35, 0);
      const barBottom = pt(cxMark + r * 0.28, 0);
      ctx.strokeStyle = '#26241e';
      ctx.lineWidth = 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(barTop.x, barTop.y);
      ctx.lineTo(barBottom.x, barBottom.y);
      ctx.stroke();
      const dot = pt(cxMark + r * 0.55, 0);
      ctx.fillStyle = '#26241e';
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineCap = 'butt';
    }
  } else if (buildingType === 'garage_ramp') {
    // 地库坡道：两侧黄黑警示边带 + 横向防滑槽 + 白色单向导向箭头
    const warnW = Math.min(1.55, half * 0.42);
    const segments = Math.max(3, Math.round((aEnd - aStart) / 2.4));
    const segLen = (aEnd - aStart) / segments;
    for (let i = 0; i < segments; i++) {
      const a0 = aStart + i * segLen;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.92)' : 'rgba(30, 33, 38, 0.92)';
      quad(a0, a0 + segLen, -half, -half + warnW);
      ctx.fill();
      quad(a0, a0 + segLen, half - warnW, half);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(16, 18, 22, 0.48)';
    ctx.lineWidth = 0.7;
    for (let a = aStart + 1.6; a < aEnd - 0.6; a += 2.8) {
      across(a, -half + warnW, half - warnW);
    }
    if (zoom >= DIRECTION_ARROWS_MIN_ZOOM) {
      const tip = pt(2.8, 0);
      const base = pt(-2.2, 0);
      const wing = half * 0.52;
      const w1 = pt(-0.6, wing);
      const w2 = pt(-0.6, -wing);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.moveTo(w1.x, w1.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(w2.x, w2.y);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }

  ctx.restore();
}

// ============================================================================
// 匝道绘制（高速出入口 / 合流过渡段）
// ============================================================================

/** 匝道路面全宽：约为高速全宽的一半，比普通道路宽（单向单车道 + 硬路肩） */
const RAMP_WIDTH = TILE_WIDTH * ROAD_TYPE_META.road_ramp.laneWidthRatio;
const RAMP_HALF = RAMP_WIDTH / 2;
/** 匝道侧面接入高速时，在边缘展宽成喇叭口后的半宽（与高速侧边开口宽度一致） */
const RAMP_SIDE_HALF = RAMP_HALF * 1.3;
/** 普通道路半宽（匝道接入普通路 / 桥 / 门道时收窄到的宽度） */
const NORMAL_ROAD_HALF = (TILE_WIDTH * ROAD_TYPE_META.road.laneWidthRatio) / 2;
/** 高速公路半宽（匝道接在高速端头时展宽到高速全宽） */
const HIGHWAY_HALF = (TILE_WIDTH * ROAD_TYPE_META.highway.laneWidthRatio) / 2;
/** 匝道绘制向外延伸的长度（超出地块的部分由菱形裁剪裁掉，保证接缝处宽度到位） */
const RAMP_REACH = ROAD_AXIS_HALF_LEN + 10;

const RAMP_ASPHALT = '#3c4046';
const HIGHWAY_ASPHALT = '#33363b';

const RAMP_DIRECTIONS: RoadDirection[] = ['north', 'east', 'south', 'west'];

type RampPortKind = 'highway-side' | 'highway-end' | 'ramp' | 'road';

interface RampArmSpec {
  dir: RoadDirection;
  ux: number;
  uy: number;
  nx: number;
  ny: number;
  kind: RampPortKind;
  /** 边界处端口半宽（居中） */
  half: number;
}

/** 查询高速邻居的主轴（南北 / 东西），用于区分匝道接在端头还是侧面 */
function getHighwayAxisAt(
  hx: number,
  hy: number,
  getRoadTypeAt: (x: number, y: number) => BuildingType | null,
  getOrientationAt?: (x: number, y: number) => DecorOrientation | undefined
): 'ns' | 'ew' | null {
  const connected = (dx: number, dy: number, dir: RoadDirection): boolean => {
    const t = getRoadTypeAt(hx + dx, hy + dy);
    if (!t || !(isRoadType(t) || t === 'bridge')) return false;
    return connectsToRoad('highway', hx, hy, dir, getRoadTypeAt, getOrientationAt);
  };
  const ns = connected(-1, 0, 'north') || connected(1, 0, 'south');
  const ew = connected(0, -1, 'east') || connected(0, 1, 'west');
  if (ns && !ew) return 'ns';
  if (ew && !ns) return 'ew';
  return null;
}

/** 匝道沿臂方向的半宽：中心为匝道基础半宽，接近边界时平滑过渡到端口半宽 */
function rampBandHalf(arm: RampArmSpec, a: number): number {
  const t = Math.max(0, Math.min(1, a / ROAD_AXIS_HALF_LEN));
  const s = t * t * (3 - 2 * t);
  return RAMP_HALF + (arm.half - RAMP_HALF) * s;
}

/**
 * 绘制一格匝道：
 * - 路面比普通道路宽、比高速窄（单向单车道 + 硬路肩），不再画中央虚线和双向箭头；
 * - 靠近高速端按接入方式渐变：端头接入展宽到高速全宽，侧面接入展宽成喇叭口并画导流斜纹；
 * - 靠近普通道路端平滑收窄到普通路宽，与普通路自然衔接；
 * - 直行段画单向导向箭头，指向高速一侧。
 */
function drawRampTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  gridX: number,
  gridY: number,
  zoom: number,
  options: RoadDrawingOptions
): void {
  const { hasRoad, getRoadTypeAt, getOrientationAt } = options;
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  const cx = x + w / 2;
  const cy = y + h / 2;

  ctx.save();
  clipToTileDiamond(ctx, x, y);

  // 解析各方向连通臂及其端口宽度
  const arms: RampArmSpec[] = [];
  if (getRoadTypeAt) {
    for (const dir of RAMP_DIRECTIONS) {
      const off = ROAD_DIRECTION_OFFSETS[dir];
      const nx = gridX + off.dx;
      const ny = gridY + off.dy;
      if (!hasRoad(nx, ny)) continue;
      if (!connectsToRoad('road_ramp', gridX, gridY, dir, getRoadTypeAt, getOrientationAt)) continue;
      const neighborType = getRoadTypeAt(nx, ny);
      let kind: RampPortKind = 'road';
      let half = NORMAL_ROAD_HALF;
      if (neighborType === 'highway') {
        const armOrientation: 'ns' | 'ew' = dir === 'north' || dir === 'south' ? 'ns' : 'ew';
        const highwayAxis = getHighwayAxisAt(nx, ny, getRoadTypeAt, getOrientationAt);
        if (highwayAxis === armOrientation) {
          kind = 'highway-end';
          half = HIGHWAY_HALF;
        } else {
          kind = 'highway-side';
          half = RAMP_SIDE_HALF;
        }
      } else if (neighborType === 'road_ramp') {
        kind = 'ramp';
        half = RAMP_HALF;
      }
      const vec = getHighwayArmVector(dir as HighwayArmKey);
      arms.push({ dir, ux: vec.ux, uy: vec.uy, nx: -vec.uy, ny: vec.ux, kind, half });
    }
  }

  const pt = (arm: RampArmSpec, a: number, c: number) => ({
    x: cx + arm.ux * a + arm.nx * c,
    y: cy + arm.uy * a + arm.ny * c,
  });

  // 孤立匝道：一小段圆头沥青块
  if (arms.length === 0) {
    ctx.fillStyle = RAMP_ASPHALT;
    ctx.beginPath();
    ctx.arc(cx, cy, RAMP_HALF, 0, Math.PI * 2);
    ctx.fill();
    if (zoom >= LANE_MARKINGS_MIN_ZOOM) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.arc(cx, cy, RAMP_HALF - 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // ---- 路面：每条臂一条宽度渐变的带 + 中心圆角 ----
  const BAND_STEPS = 16;
  for (const arm of arms) {
    ctx.beginPath();
    for (let i = 0; i <= BAND_STEPS; i++) {
      const a = (i / BAND_STEPS) * RAMP_REACH;
      const p = pt(arm, a, rampBandHalf(arm, a));
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    for (let i = BAND_STEPS; i >= 0; i--) {
      const a = (i / BAND_STEPS) * RAMP_REACH;
      const p = pt(arm, a, -rampBandHalf(arm, a));
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();

    if (arm.kind === 'highway-side' || arm.kind === 'highway-end') {
      // 靠近高速一侧渐变为高速深色沥青，让接缝处颜色连续
      const p0 = pt(arm, 0, 0);
      const p1 = pt(arm, ROAD_AXIS_HALF_LEN, 0);
      const grad = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
      grad.addColorStop(0, RAMP_ASPHALT);
      grad.addColorStop(0.5, '#393d43');
      grad.addColorStop(1, HIGHWAY_ASPHALT);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = RAMP_ASPHALT;
    }
    ctx.fill();
  }
  ctx.fillStyle = RAMP_ASPHALT;
  ctx.beginPath();
  ctx.arc(cx, cy, RAMP_HALF, 0, Math.PI * 2);
  ctx.fill();

  if (zoom >= LANE_MARKINGS_MIN_ZOOM) {
    const inset = 0.85;

    // ---- 两侧白色实线边线（随路面宽度渐变） ----
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 0.95;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    const EDGE_STEPS = 18;
    for (const arm of arms) {
      // 拐弯时边线从中心起笔，两条臂的边线在圆角处自然交汇；直行时连续贯通
      const aStart = 0;
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= EDGE_STEPS; i++) {
          const a = (i / EDGE_STEPS) * RAMP_REACH;
          if (a < aStart) continue;
          const p = pt(arm, a, side * (rampBandHalf(arm, a) - inset));
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        }
        ctx.stroke();
      }
    }

    // ---- 导流带：端口展宽出来的三角区画斜纹 ----
    for (const arm of arms) {
      if (arm.half <= RAMP_HALF + 0.3) continue;
      const goreStart = ROAD_AXIS_HALF_LEN * 0.42;
      const GORE_STEPS = 14;
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= GORE_STEPS; i++) {
          const a = goreStart + ((RAMP_REACH - goreStart) * i) / GORE_STEPS;
          const p = pt(arm, a, side * (rampBandHalf(arm, a) - inset));
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        }
        const pBack = pt(arm, RAMP_REACH, side * (RAMP_HALF - inset));
        ctx.lineTo(pBack.x, pBack.y);
        const pStart = pt(arm, goreStart, side * (RAMP_HALF - inset));
        ctx.lineTo(pStart.x, pStart.y);
        ctx.closePath();

        ctx.save();
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1.1;
        ctx.lineCap = 'butt';
        const stripeStep = 3.1;
        const stripeCount = Math.ceil((RAMP_REACH - goreStart + 16) / stripeStep);
        for (let k = -3; k <= stripeCount; k++) {
          const a0 = goreStart + k * stripeStep;
          const p1 = pt(arm, a0, side * (RAMP_HALF - 5));
          const p2 = pt(arm, a0 + 13, side * (arm.half + 5));
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        ctx.restore();

        // 导流带与主车道之间的分界线（原路缘线的延续）
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 0.9;
        const s1 = pt(arm, goreStart, side * (RAMP_HALF - inset));
        const s2 = pt(arm, RAMP_REACH, side * (RAMP_HALF - inset));
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.stroke();
      }
    }

    // ---- 单向导向箭头（仅直行段） ----
    if (zoom >= DIRECTION_ARROWS_MIN_ZOOM) {
      const nsArms = arms.filter((a) => a.dir === 'north' || a.dir === 'south');
      const ewArms = arms.filter((a) => a.dir === 'east' || a.dir === 'west');
      let orientation: 'ns' | 'ew' | null = null;
      if (nsArms.length === 2 && ewArms.length === 0) orientation = 'ns';
      else if (ewArms.length === 2 && nsArms.length === 0) orientation = 'ew';
      if (orientation) {
        const axis = getRoadAxis(orientation);
        const highwayArms = arms.filter((a) => a.kind === 'highway-side' || a.kind === 'highway-end');
        // 只有一个高速端时，箭头统一指向高速（入口方向）；否则按正向
        let flowDir: RoadDirection = orientation === 'ns' ? 'south' : 'east';
        if (highwayArms.length === 1) flowDir = highwayArms[0].dir;
        const positive = flowDir === 'south' || flowDir === 'east';
        const sign = positive ? 1 : -1;
        const hasHighwayAtPositive = highwayArms.some((a) => a.dir === 'south' || a.dir === 'east');
        const hasHighwayAtNegative = highwayArms.some((a) => a.dir === 'north' || a.dir === 'west');
        let positions: number[];
        if (hasHighwayAtPositive && !hasHighwayAtNegative) {
          // 导流带在正方向一侧，箭头放在另一半
          positions = [-ROAD_AXIS_HALF_LEN * 0.55, -ROAD_AXIS_HALF_LEN * 0.1];
        } else if (hasHighwayAtNegative && !hasHighwayAtPositive) {
          positions = [ROAD_AXIS_HALF_LEN * 0.55, ROAD_AXIS_HALF_LEN * 0.1];
        } else {
          positions = [-ROAD_AXIS_HALF_LEN * 0.45, ROAD_AXIS_HALF_LEN * 0.45];
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const wing = 3.3;
        for (const aPos of positions) {
          const baseA = aPos - sign * 1.1;
          const tipA = aPos + sign * 2.4;
          const tip = { x: cx + axis.ux * tipA, y: cy + axis.uy * tipA };
          const b1 = { x: cx + axis.ux * baseA + axis.nx * wing, y: cy + axis.uy * baseA + axis.ny * wing };
          const b2 = { x: cx + axis.ux * baseA - axis.nx * wing, y: cy + axis.uy * baseA - axis.ny * wing };
          ctx.beginPath();
          ctx.moveTo(b1.x, b1.y);
          ctx.lineTo(tip.x, tip.y);
          ctx.lineTo(b2.x, b2.y);
          ctx.stroke();
        }
      }
    }
  }

  ctx.restore();
}

// ============================================================================
// Road Drawing
// ============================================================================

/**
 * Draw a sophisticated road tile with merged avenues/highways, traffic lights, and proper lane directions
 */
export function drawRoad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  gridX: number,
  gridY: number,
  currentZoom: number,
  options: RoadDrawingOptions,
  buildingType: BuildingType = 'road'
): void {
  const { hasRoad, getMergeInfo, isMobile, isPanning, isPinchZooming, trafficLightTimer, getRoadTypeAt, getOrientationAt } = options;

  if (buildingType === 'pedestrian_path') {
    drawPedestrianPath(ctx, x, y, gridX, gridY, currentZoom, getRoadTypeAt, getOrientationAt);
    return;
  }

  if (buildingType === 'road_ramp') {
    drawRampTile(ctx, x, y, gridX, gridY, currentZoom, options);
    return;
  }

  const meta = ROAD_TYPE_META[isRoadType(buildingType) ? buildingType : 'road'];

  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  const cx = x + w / 2;
  const cy = y + h / 2;

  // Check RAW adjacency (any road tile at all — for sidewalk/outline)
  const rawNorth = hasRoad(gridX - 1, gridY);  // top-left edge
  const rawEast = hasRoad(gridX, gridY - 1);   // top-right edge
  const rawSouth = hasRoad(gridX + 1, gridY);  // bottom-right edge
  const rawWest = hasRoad(gridX, gridY + 1);   // bottom-left edge

  // 高速不把侧面匝道当作普通路口方向：匝道由匝道地块自己绘制渐变接入段，
  // 高速保持直行并在侧面开口（见 highwayRampOpenings）；
  // 位于高速主轴延长线上的「端头匝道」则保留路面臂，与匝道全宽喇叭口衔接。
  const isRampAt = (gx: number, gy: number): boolean =>
    !!getRoadTypeAt && getRoadTypeAt(gx, gy) === 'road_ramp';
  let highwayAxis: 'ns' | 'ew' | null = null;
  if (buildingType === 'highway') {
    const nsAny = rawNorth || rawSouth;
    const ewAny = rawEast || rawWest;
    if (nsAny && !ewAny) highwayAxis = 'ns';
    else if (ewAny && !nsAny) highwayAxis = 'ew';
  }
  const isRampNeighbor = (gx: number, gy: number, dir: RoadDirection): boolean => {
    if (buildingType !== 'highway' || !isRampAt(gx, gy)) return false;
    const onAxis =
      (highwayAxis === 'ns' && (dir === 'north' || dir === 'south')) ||
      (highwayAxis === 'ew' && (dir === 'east' || dir === 'west'));
    return !onAxis;
  };

  // Check CONNECTED adjacency (真正接上的相邻道路 — 用于路面臂、路口几何)。
  // 两条路并排紧贴经过时不算接上（connectsToRoad 内部判定），
  // 只有收头、拐角或垂直穿越才算接入。
  let north = rawNorth, east = rawEast, south = rawSouth, west = rawWest;
  if (getRoadTypeAt) {
    north = rawNorth && !isRampNeighbor(gridX - 1, gridY, 'north') && connectsToRoad(buildingType, gridX, gridY, 'north', getRoadTypeAt, getOrientationAt);
    east = rawEast && !isRampNeighbor(gridX, gridY - 1, 'east') && connectsToRoad(buildingType, gridX, gridY, 'east', getRoadTypeAt, getOrientationAt);
    south = rawSouth && !isRampNeighbor(gridX + 1, gridY, 'south') && connectsToRoad(buildingType, gridX, gridY, 'south', getRoadTypeAt, getOrientationAt);
    west = rawWest && !isRampNeighbor(gridX, gridY + 1, 'west') && connectsToRoad(buildingType, gridX, gridY, 'west', getRoadTypeAt, getOrientationAt);
  }

  // 人行道 / 路缘判定：匝道邻居同样视为有路，不在匝道口画人行道
  const edgeNorth = north || isRampNeighbor(gridX - 1, gridY, 'north');
  const edgeEast = east || isRampNeighbor(gridX, gridY - 1, 'east');
  const edgeSouth = south || isRampNeighbor(gridX + 1, gridY, 'south');
  const edgeWest = west || isRampNeighbor(gridX, gridY + 1, 'west');

  // Analyze if this road is part of a merged avenue/highway (CACHED for performance)
  const mergeInfo = getMergeInfo(gridX, gridY);
  const partnerDirs = mergeInfo.parallelPartners;

  // 信号灯 / 斑马线只认机动车道之间真正相交的 3+ 连接：
  // 自行车道、步行街（即使垂直接入）、并排的伙伴车道（同一条宽路的两半）都不算路口开口。
  const isMotorRoadAt = (gx: number, gy: number): boolean => {
    const t = getRoadTypeAt ? getRoadTypeAt(gx, gy) : null;
    return t === 'bridge' || isCarRoadType(t);
  };
  const isMotorConnectionAt = (gx: number, gy: number, dir: RoadDirection): boolean => {
    if (!getRoadTypeAt || !isMotorRoadAt(gx, gy)) return false;
    const t = getRoadTypeAt(gx, gy);
    if (t === 'road_ramp') return false; // 匝道口不算信号路口方向
    return !!t && connectsToRoad(t, gx, gy, dir, getRoadTypeAt, getOrientationAt);
  };
  const motorNorth = north && isMotorRoadAt(gridX - 1, gridY) && !isRampAt(gridX - 1, gridY) && !partnerDirs.north;
  const motorEast = east && isMotorRoadAt(gridX, gridY - 1) && !isRampAt(gridX, gridY - 1) && !partnerDirs.east;
  const motorSouth = south && isMotorRoadAt(gridX + 1, gridY) && !isRampAt(gridX + 1, gridY) && !partnerDirs.south;
  const motorWest = west && isMotorRoadAt(gridX, gridY + 1) && !isRampAt(gridX, gridY + 1) && !partnerDirs.west;
  const isSignalizedIntersection =
    Number(motorNorth) + Number(motorEast) + Number(motorSouth) + Number(motorWest) >= 3;
  const isSignalizedIntersectionAt = (gx: number, gy: number): boolean => {
    if (!isMotorRoadAt(gx, gy)) return false;
    const p = getMergeInfo(gx, gy).parallelPartners;
    const motorCount =
      Number(!p.north && isMotorConnectionAt(gx - 1, gy, 'north')) +
      Number(!p.east && isMotorConnectionAt(gx, gy - 1, 'east')) +
      Number(!p.south && isMotorConnectionAt(gx + 1, gy, 'south')) +
      Number(!p.west && isMotorConnectionAt(gx, gy + 1, 'west'));
    return motorCount >= 3;
  };

  // 仅普通道路（road）参与平行道路自动合并；显式的新道路类型使用自身固定样式
  const isMergedHighway = buildingType === 'road' && mergeInfo.type === 'highway';
  const isMergedAvenue = buildingType === 'road' && mergeInfo.type === 'avenue';

  // Calculate base road width based on road type
  // Using narrower widths to ensure sidewalks remain visible on tile edges
  const laneWidthRatio = mergeInfo.oneWay ? 0.11 :
                        isMergedHighway ? 0.16 :
                        isMergedAvenue ? 0.15 :
                        meta.laneWidthRatio;
  const roadW = w * laneWidthRatio;

  // Sidewalk configuration
  const sidewalkWidth = w * 0.08;
  const sidewalkColor = getRoadColors().SIDEWALK;
  const curbColor = getRoadColors().CURB;

  // 路面臂越过边中点的延伸系数：补满地块菱形斜边处的楔形缺口，让相邻地块无缝衔接
  const armFactor = getArmReachFactor(roadW / 2);

  // Calculate edge midpoints
  const northEdgeX = x + w * 0.25;
  const northEdgeY = y + h * 0.25;
  const eastEdgeX = x + w * 0.75;
  const eastEdgeY = y + h * 0.25;
  const southEdgeX = x + w * 0.75;
  const southEdgeY = y + h * 0.75;
  const westEdgeX = x + w * 0.25;
  const westEdgeY = y + h * 0.75;

  // Direction vectors
  const northDx = (northEdgeX - cx) / Math.hypot(northEdgeX - cx, northEdgeY - cy);
  const northDy = (northEdgeY - cy) / Math.hypot(northEdgeX - cx, northEdgeY - cy);
  const eastDx = (eastEdgeX - cx) / Math.hypot(eastEdgeX - cx, eastEdgeY - cy);
  const eastDy = (eastEdgeY - cy) / Math.hypot(eastEdgeX - cx, eastEdgeY - cy);
  const southDx = (southEdgeX - cx) / Math.hypot(southEdgeX - cx, southEdgeY - cy);
  const southDy = (southEdgeY - cy) / Math.hypot(southEdgeX - cx, southEdgeY - cy);
  const westDx = (westEdgeX - cx) / Math.hypot(westEdgeX - cx, westEdgeY - cy);
  const westDy = (westEdgeY - cy) / Math.hypot(westEdgeX - cx, westEdgeY - cy);

  const getPerp = (dx: number, dy: number) => ({ nx: -dy, ny: dx });

  // Diamond corners
  const topCorner = { x: x + w / 2, y: y };
  const rightCorner = { x: x + w, y: y + h / 2 };
  const bottomCorner = { x: x + w / 2, y: y + h };
  const leftCorner = { x: x, y: y + h / 2 };

  // 把路面、装饰、标线裁剪到本地块菱形（略微外扩）：
  // 路面臂可以越过边中点盖住斜边缺口，同时不会涂到相邻的其它材质道路/草地；
  // 反向延伸的邻格路面也会盖住接缝，消除抗锯齿细缝。红绿灯/路灯在恢复裁剪后再画。
  ctx.save();
  clipToTileDiamond(ctx, x, y);

  // ============================================
  // DRAW SIDEWALKS (only on outer edges of merged roads)
  // ============================================
  // Use mobile-specific zoom threshold (lower = visible when more zoomed out)
  const sidewalkMinZoom = isMobile ? SIDEWALK_MIN_ZOOM_MOBILE : SIDEWALK_MIN_ZOOM;
  const showSidewalks = meta.sidewalk && currentZoom >= sidewalkMinZoom;

  const isOuterEdge = (edgeDir: 'north' | 'east' | 'south' | 'west') => {
    // For merged roads, only draw sidewalks on the outermost tiles
    if (mergeInfo.type === 'single') return true;

    if (mergeInfo.orientation === 'ns') {
      // NS roads: sidewalks on east/west edges of outermost tiles
      if (edgeDir === 'east') return mergeInfo.side === 'right';
      if (edgeDir === 'west') return mergeInfo.side === 'left';
      return true; // north/south always have sidewalks if no road
    }
    if (mergeInfo.orientation === 'ew') {
      // EW roads: sidewalks on north/south edges of outermost tiles
      if (edgeDir === 'north') return mergeInfo.side === 'left';
      if (edgeDir === 'south') return mergeInfo.side === 'right';
      return true;
    }
    return true;
  };

  const drawSidewalkEdge = (
    startX: number, startY: number,
    endX: number, endY: number,
    inwardDx: number, inwardDy: number,
    shortenStart: boolean = false,
    shortenEnd: boolean = false
  ) => {
    const swWidth = sidewalkWidth;
    const shortenDist = swWidth * 0.707;

    const edgeDx = endX - startX;
    const edgeDy = endY - startY;
    const edgeLen = Math.hypot(edgeDx, edgeDy);
    const edgeDirX = edgeDx / edgeLen;
    const edgeDirY = edgeDy / edgeLen;

    let actualStartX = startX, actualStartY = startY;
    let actualEndX = endX, actualEndY = endY;

    if (shortenStart && edgeLen > shortenDist * 2) {
      actualStartX = startX + edgeDirX * shortenDist;
      actualStartY = startY + edgeDirY * shortenDist;
    }
    if (shortenEnd && edgeLen > shortenDist * 2) {
      actualEndX = endX - edgeDirX * shortenDist;
      actualEndY = endY - edgeDirY * shortenDist;
    }

    ctx.strokeStyle = curbColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(actualStartX, actualStartY);
    ctx.lineTo(actualEndX, actualEndY);
    ctx.stroke();

    ctx.fillStyle = sidewalkColor;
    ctx.beginPath();
    ctx.moveTo(actualStartX, actualStartY);
    ctx.lineTo(actualEndX, actualEndY);
    ctx.lineTo(actualEndX + inwardDx * swWidth, actualEndY + inwardDy * swWidth);
    ctx.lineTo(actualStartX + inwardDx * swWidth, actualStartY + inwardDy * swWidth);
    ctx.closePath();
    ctx.fill();
  };

  // Draw sidewalks on edges without roads (only on outer edges for merged roads)
  if (showSidewalks && !edgeNorth && isOuterEdge('north')) {
    drawSidewalkEdge(leftCorner.x, leftCorner.y, topCorner.x, topCorner.y, 0.707, 0.707, !edgeWest && isOuterEdge('west'), !edgeEast && isOuterEdge('east'));
  }
  if (showSidewalks && !edgeEast && isOuterEdge('east')) {
    drawSidewalkEdge(topCorner.x, topCorner.y, rightCorner.x, rightCorner.y, -0.707, 0.707, !edgeNorth && isOuterEdge('north'), !edgeSouth && isOuterEdge('south'));
  }
  if (showSidewalks && !edgeSouth && isOuterEdge('south')) {
    drawSidewalkEdge(rightCorner.x, rightCorner.y, bottomCorner.x, bottomCorner.y, -0.707, -0.707, !edgeEast && isOuterEdge('east'), !edgeWest && isOuterEdge('west'));
  }
  if (showSidewalks && !edgeWest && isOuterEdge('west')) {
    drawSidewalkEdge(bottomCorner.x, bottomCorner.y, leftCorner.x, leftCorner.y, 0.707, -0.707, !edgeSouth && isOuterEdge('south'), !edgeNorth && isOuterEdge('north'));
  }

  // Corner sidewalk pieces
  const swWidth = sidewalkWidth;
  const shortenDist = swWidth * 0.707;
  ctx.fillStyle = sidewalkColor;

  const getShortenedInnerEndpoint = (cornerX: number, cornerY: number, otherCornerX: number, otherCornerY: number, inwardDx: number, inwardDy: number) => {
    const edgeDx = cornerX - otherCornerX;
    const edgeDy = cornerY - otherCornerY;
    const edgeLen = Math.hypot(edgeDx, edgeDy);
    const edgeDirX = edgeDx / edgeLen;
    const edgeDirY = edgeDy / edgeLen;
    const shortenedOuterX = cornerX - edgeDirX * shortenDist;
    const shortenedOuterY = cornerY - edgeDirY * shortenDist;
    return { x: shortenedOuterX + inwardDx * swWidth, y: shortenedOuterY + inwardDy * swWidth };
  };

  // Draw corner pieces only for outer edges (when zoomed in enough)
  if (showSidewalks && !edgeNorth && !edgeEast && isOuterEdge('north') && isOuterEdge('east')) {
    const northInner = getShortenedInnerEndpoint(topCorner.x, topCorner.y, leftCorner.x, leftCorner.y, 0.707, 0.707);
    const eastInner = getShortenedInnerEndpoint(topCorner.x, topCorner.y, rightCorner.x, rightCorner.y, -0.707, 0.707);
    ctx.beginPath();
    ctx.moveTo(topCorner.x, topCorner.y);
    ctx.lineTo(northInner.x, northInner.y);
    ctx.lineTo(eastInner.x, eastInner.y);
    ctx.closePath();
    ctx.fill();
  }
  if (showSidewalks && !edgeEast && !edgeSouth && isOuterEdge('east') && isOuterEdge('south')) {
    const eastInner = getShortenedInnerEndpoint(rightCorner.x, rightCorner.y, topCorner.x, topCorner.y, -0.707, 0.707);
    const southInner = getShortenedInnerEndpoint(rightCorner.x, rightCorner.y, bottomCorner.x, bottomCorner.y, -0.707, -0.707);
    ctx.beginPath();
    ctx.moveTo(rightCorner.x, rightCorner.y);
    ctx.lineTo(eastInner.x, eastInner.y);
    ctx.lineTo(southInner.x, southInner.y);
    ctx.closePath();
    ctx.fill();
  }
  if (showSidewalks && !edgeSouth && !edgeWest && isOuterEdge('south') && isOuterEdge('west')) {
    const southInner = getShortenedInnerEndpoint(bottomCorner.x, bottomCorner.y, rightCorner.x, rightCorner.y, -0.707, -0.707);
    const westInner = getShortenedInnerEndpoint(bottomCorner.x, bottomCorner.y, leftCorner.x, leftCorner.y, 0.707, -0.707);
    ctx.beginPath();
    ctx.moveTo(bottomCorner.x, bottomCorner.y);
    ctx.lineTo(southInner.x, southInner.y);
    ctx.lineTo(westInner.x, westInner.y);
    ctx.closePath();
    ctx.fill();
  }
  if (showSidewalks && !edgeWest && !edgeNorth && isOuterEdge('west') && isOuterEdge('north')) {
    const westInner = getShortenedInnerEndpoint(leftCorner.x, leftCorner.y, bottomCorner.x, bottomCorner.y, 0.707, -0.707);
    const northInner = getShortenedInnerEndpoint(leftCorner.x, leftCorner.y, topCorner.x, topCorner.y, 0.707, 0.707);
    ctx.beginPath();
    ctx.moveTo(leftCorner.x, leftCorner.y);
    ctx.lineTo(westInner.x, westInner.y);
    ctx.lineTo(northInner.x, northInner.y);
    ctx.closePath();
    ctx.fill();
  }

  // ============================================
  // DRAW ROAD SURFACE
  // ============================================
  // 各类型路面颜色（普通道路/单行道/匝道跟随路面材质主题）
  let surfaceColor: string;
  if (isMergedHighway || buildingType === 'highway') {
    surfaceColor = isMergedHighway ? '#3d3d3d' : '#33363b';
  } else if (isMergedAvenue) {
    surfaceColor = '#454545';
  } else if (buildingType === 'avenue') {
    surfaceColor = '#4c5157';
  } else if (buildingType === 'bike_lane') {
    surfaceColor = '#3f8a63';
  } else if (buildingType === 'cobblestone_road') {
    surfaceColor = '#918779';
  } else if (buildingType === 'dirt_road') {
    surfaceColor = '#a0865f';
  } else if (buildingType === 'community_road') {
    surfaceColor = '#555b5e';
  } else if (buildingType === 'community_path') {
    surfaceColor = '#c9a383';
  } else if (buildingType === 'fire_lane') {
    surfaceColor = '#484c50';
  } else if (buildingType === 'garage_ramp') {
    surfaceColor = '#3f4348';
  } else {
    surfaceColor = getRoadColors().ASPHALT;
  }

  ctx.fillStyle = surfaceColor;

  // 端头接入的匝道（位于高速主轴延长线上）：隔离带在端头前收口
  const highwayEndRamps: HighwayArmKey[] = [];
  if (buildingType === 'highway' && getRoadTypeAt) {
    const collectEndRamp = (dir: RoadDirection, gx: number, gy: number): void => {
      if (isRampAt(gx, gy) && !isRampNeighbor(gx, gy, dir)) highwayEndRamps.push(dir as HighwayArmKey);
    };
    collectEndRamp('north', gridX - 1, gridY);
    collectEndRamp('east', gridX, gridY - 1);
    collectEndRamp('south', gridX + 1, gridY);
    collectEndRamp('west', gridX, gridY + 1);
  }

  // 高速直行段侧面有匝道接入时，在对应半幅开口（边线 / 路肩断开，由匝道喇叭口接入）
  const highwayRampOpenings: Array<{ orientation: 'ns' | 'ew'; side: 1 | -1 }> = [];
  if (buildingType === 'highway' && getRoadTypeAt) {
    const rampConnected = (dx: number, dy: number, dir: RoadDirection): boolean => {
      const nx = gridX + dx;
      const ny = gridY + dy;
      if (!isRampNeighbor(nx, ny, dir)) return false;
      return connectsToRoad('highway', gridX, gridY, dir, getRoadTypeAt, getOrientationAt);
    };
    if (north && south && !east && !west) {
      if (rampConnected(0, 1, 'west')) highwayRampOpenings.push({ orientation: 'ns', side: 1 });
      if (rampConnected(0, -1, 'east')) highwayRampOpenings.push({ orientation: 'ns', side: -1 });
    } else if (east && west && !north && !south) {
      if (rampConnected(1, 0, 'south')) highwayRampOpenings.push({ orientation: 'ew', side: 1 });
      if (rampConnected(-1, 0, 'north')) highwayRampOpenings.push({ orientation: 'ew', side: -1 });
    }
  }

  // Draw road segments
  if (north) {
    const stopX = cx + (northEdgeX - cx) * armFactor;
    const stopY = cy + (northEdgeY - cy) * armFactor;
    const perp = getPerp(northDx, northDy);
    const halfWidth = roadW * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + perp.nx * halfWidth, cy + perp.ny * halfWidth);
    ctx.lineTo(stopX + perp.nx * halfWidth, stopY + perp.ny * halfWidth);
    ctx.lineTo(stopX - perp.nx * halfWidth, stopY - perp.ny * halfWidth);
    ctx.lineTo(cx - perp.nx * halfWidth, cy - perp.ny * halfWidth);
    ctx.closePath();
    ctx.fill();
  }

  if (east) {
    const stopX = cx + (eastEdgeX - cx) * armFactor;
    const stopY = cy + (eastEdgeY - cy) * armFactor;
    const perp = getPerp(eastDx, eastDy);
    const halfWidth = roadW * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + perp.nx * halfWidth, cy + perp.ny * halfWidth);
    ctx.lineTo(stopX + perp.nx * halfWidth, stopY + perp.ny * halfWidth);
    ctx.lineTo(stopX - perp.nx * halfWidth, stopY - perp.ny * halfWidth);
    ctx.lineTo(cx - perp.nx * halfWidth, cy - perp.ny * halfWidth);
    ctx.closePath();
    ctx.fill();
  }

  if (south) {
    const stopX = cx + (southEdgeX - cx) * armFactor;
    const stopY = cy + (southEdgeY - cy) * armFactor;
    const perp = getPerp(southDx, southDy);
    const halfWidth = roadW * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + perp.nx * halfWidth, cy + perp.ny * halfWidth);
    ctx.lineTo(stopX + perp.nx * halfWidth, stopY + perp.ny * halfWidth);
    ctx.lineTo(stopX - perp.nx * halfWidth, stopY - perp.ny * halfWidth);
    ctx.lineTo(cx - perp.nx * halfWidth, cy - perp.ny * halfWidth);
    ctx.closePath();
    ctx.fill();
  }

  if (west) {
    const stopX = cx + (westEdgeX - cx) * armFactor;
    const stopY = cy + (westEdgeY - cy) * armFactor;
    const perp = getPerp(westDx, westDy);
    const halfWidth = roadW * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + perp.nx * halfWidth, cy + perp.ny * halfWidth);
    ctx.lineTo(stopX + perp.nx * halfWidth, stopY + perp.ny * halfWidth);
    ctx.lineTo(stopX - perp.nx * halfWidth, stopY - perp.ny * halfWidth);
    ctx.lineTo(cx - perp.nx * halfWidth, cy - perp.ny * halfWidth);
    ctx.closePath();
    ctx.fill();
  }

  // Center intersection：圆角 + 外侧斜接，边缘平滑无锯齿
  const armDirs: Array<{ ux: number; uy: number }> = [];
  if (east) armDirs.push({ ux: eastDx, uy: eastDy });
  if (south) armDirs.push({ ux: southDx, uy: southDy });
  if (west) armDirs.push({ ux: westDx, uy: westDy });
  if (north) armDirs.push({ ux: northDx, uy: northDy });
  fillRoadCenterJoin(ctx, cx, cy, roadW / 2, armDirs);

  // Procedural surface detail (grain / patches / manholes / cracks).
  // Placed on the freshly-filled asphalt but BEFORE lane markings so all
  // existing lines, arrows, crosswalks and signals paint on top and stay crisp.
  if (meta.surfaceDetail) {
    drawRoadSurfaceDetails(ctx, {
      x, y, gridX, gridY, zoom: currentZoom, roadW,
      adj: { north, east, south, west } as RoadAdjacency4,
    });
  }

  // 特殊路面装饰（沿等距道路轴向）
  if (buildingType === 'highway') {
    drawHighwayDecorations({
      ctx, cx, cy, gridX, gridY,
      zoom: currentZoom,
      roadW,
      // 并排的伙伴车道不算路口开口，保持直道标线
      north: north && !partnerDirs.north,
      east: east && !partnerDirs.east,
      south: south && !partnerDirs.south,
      west: west && !partnerDirs.west,
      rampOpenings: highwayRampOpenings,
      endRampArms: highwayEndRamps,
    });
  } else if (buildingType !== 'road' && buildingType !== 'road_oneway') {
    drawRoadTypeDecorations({
      ctx, cx, cy, gridX, gridY,
      zoom: currentZoom,
      roadW,
      buildingType: isRoadType(buildingType) ? buildingType : 'road',
      // 并排的伙伴车道不算路口开口：显式类型（林荫大道 / 高速公路等）并排时
      // 仍按一条直线道路绘制自身标线，而不是被当成拐角跳过装饰。
      north: north && !partnerDirs.north,
      east: east && !partnerDirs.east,
      south: south && !partnerDirs.south,
      west: west && !partnerDirs.west,
    });
  }

  // Interior sidewalk corners - small isometric diamonds at corners where two roads actually meet.
  // 并排的伙伴车道不算拐角：宽路中段不画这些小块，否则分界线上会冒出一串多余的浅灰方块。
  if (showSidewalks) {
    ctx.fillStyle = sidewalkColor;
    const cs = swWidth * 0.8;
    const cornerN = north && !partnerDirs.north;
    const cornerE = east && !partnerDirs.east;
    const cornerS = south && !partnerDirs.south;
    const cornerW = west && !partnerDirs.west;
    const isFourWay = cornerN && cornerE && cornerS && cornerW;

    // Top corner - draw if north AND east both have roads
    if (cornerN && cornerE) {
      ctx.beginPath();
      ctx.moveTo(topCorner.x, topCorner.y);
      ctx.lineTo(topCorner.x - cs, topCorner.y + cs * 0.5);
      ctx.lineTo(topCorner.x, topCorner.y + cs);
      ctx.lineTo(topCorner.x + cs, topCorner.y + cs * 0.5);
      ctx.closePath();
      ctx.fill();
    }

    // Right corner - draw if east AND south both have roads
    if (cornerE && cornerS) {
      ctx.beginPath();
      ctx.moveTo(rightCorner.x, rightCorner.y);
      if (isFourWay) {
        // At 4-way intersections, use rotated shape (tall/narrow)
        ctx.lineTo(rightCorner.x - cs * 0.625, rightCorner.y - cs * 1.25);
        ctx.lineTo(rightCorner.x - cs * 1.25, rightCorner.y);
        ctx.lineTo(rightCorner.x - cs * 0.625, rightCorner.y + cs * 1.25);
      } else {
        // At T-intersections/corners, use flat shape
        ctx.lineTo(rightCorner.x - cs, rightCorner.y - cs * 0.5);
        ctx.lineTo(rightCorner.x - cs * 2, rightCorner.y);
        ctx.lineTo(rightCorner.x - cs, rightCorner.y + cs * 0.5);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Bottom corner - draw if south AND west both have roads
    if (cornerS && cornerW) {
      ctx.beginPath();
      ctx.moveTo(bottomCorner.x, bottomCorner.y);
      ctx.lineTo(bottomCorner.x + cs, bottomCorner.y - cs * 0.5);
      ctx.lineTo(bottomCorner.x, bottomCorner.y - cs);
      ctx.lineTo(bottomCorner.x - cs, bottomCorner.y - cs * 0.5);
      ctx.closePath();
      ctx.fill();
    }

    // Left corner - draw if west AND north both have roads
    if (cornerW && cornerN) {
      ctx.beginPath();
      ctx.moveTo(leftCorner.x, leftCorner.y);
      if (isFourWay) {
        // At 4-way intersections, use rotated shape (tall/narrow)
        ctx.lineTo(leftCorner.x + cs * 0.625, leftCorner.y - cs * 1.25);
        ctx.lineTo(leftCorner.x + cs * 1.25, leftCorner.y);
        ctx.lineTo(leftCorner.x + cs * 0.625, leftCorner.y + cs * 1.25);
      } else {
        // At T-intersections/corners, use flat shape
        ctx.lineTo(leftCorner.x + cs, leftCorner.y - cs * 0.5);
        ctx.lineTo(leftCorner.x + cs * 2, leftCorner.y);
        ctx.lineTo(leftCorner.x + cs, leftCorner.y + cs * 0.5);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // ============================================
  // DRAW LANE MARKINGS AND MEDIANS
  // ============================================
  if (currentZoom >= LANE_MARKINGS_MIN_ZOOM) {
    const connectionCount = Number(north) + Number(east) + Number(south) + Number(west);
    const isIntersection = connectionCount >= 3;

    // For merged roads, draw white lane divider lines instead of yellow center
    if (mergeInfo.type !== 'single' && mergeInfo.side === 'center') {
      // Center tiles of merged roads get white lane dividers
      ctx.strokeStyle = getRoadColors().LANE_MARKING;
      ctx.lineWidth = 0.6;
      ctx.setLineDash([2, 3]);

      if (mergeInfo.orientation === 'ns' && (north || south)) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        if (north) ctx.lineTo(northEdgeX, northEdgeY);
        ctx.moveTo(cx, cy);
        if (south) ctx.lineTo(southEdgeX, southEdgeY);
        ctx.stroke();
      } else if (mergeInfo.orientation === 'ew' && (east || west)) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        if (east) ctx.lineTo(eastEdgeX, eastEdgeY);
        ctx.moveTo(cx, cy);
        if (west) ctx.lineTo(westEdgeX, westEdgeY);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Draw median between opposing traffic.
    // 偶数宽度（2 / 4 排）：隔离带在中间两格的分界线上，由分界线东/北侧那一格向内收半个带宽绘制；
    // 奇数宽度（3 排）：隔离带就在正中间那一格的中线上。
    if (mergeInfo.hasMedian && mergeInfo.mergeWidth >= 2) {
      const mergeWidth = mergeInfo.mergeWidth;
      const isEvenWidth = mergeWidth % 2 === 0;
      const medianPos = isEvenWidth ? mergeWidth / 2 - 1 : (mergeWidth - 1) / 2;

      if (mergeInfo.positionInMerge === medianPos) {
        // 等距投影的轴向基向量：s 沿车道行进方向，w 指向并排车道的另一侧（pos 增大方向）
        const D = Math.hypot(TILE_WIDTH / 4, TILE_HEIGHT / 4);
        const isNS = mergeInfo.orientation === 'ns';
        const sX = TILE_WIDTH / 4 / D;
        const sY = ((isNS ? 1 : -1) * TILE_HEIGHT) / 4 / D;
        const wX = isNS ? -sX : sX;
        const wY = TILE_HEIGHT / 4 / D;
        /** a: 沿车道方向的偏移；c: 从本格中心向 pos 增大一侧的横向偏移 */
        const pt = (a: number, c: number) => ({
          x: cx + sX * a + wX * c,
          y: cy + sY * a + wY * c,
        });

        const MEDIAN_HALF = 2.6;
        const cCenter = isEvenWidth ? D - MEDIAN_HALF : 0;

        if (mergeInfo.medianType === 'plants' && currentZoom >= MEDIAN_PLANTS_MIN_ZOOM) {
          // 绿化隔离带：混凝土基座 + 成排灌木
          ctx.fillStyle = getRoadColors().MEDIAN_CONCRETE;
          ctx.strokeStyle = getRoadColors().CURB;
          ctx.lineWidth = 0.8;
          const q1 = pt(-D, cCenter - MEDIAN_HALF);
          const q2 = pt(D, cCenter - MEDIAN_HALF);
          const q3 = pt(D, cCenter + MEDIAN_HALF);
          const q4 = pt(-D, cCenter + MEDIAN_HALF);
          ctx.beginPath();
          ctx.moveTo(q1.x, q1.y);
          ctx.lineTo(q2.x, q2.y);
          ctx.lineTo(q3.x, q3.y);
          ctx.lineTo(q4.x, q4.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = getRoadColors().MEDIAN_PLANTS;
          const plantSpacing = 9;
          const numPlants = Math.max(2, Math.floor((2 * D) / plantSpacing));
          for (let i = 1; i < numPlants; i++) {
            const p = pt(-D + (2 * D) * (i / numPlants), cCenter);
            ctx.beginPath();
            ctx.arc(p.x, p.y - 1.2, 2.1, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // 双黄线：两条与车道平行的黄线夹出中央分隔带
          ctx.strokeStyle = getRoadColors().CENTER_LINE;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([]);
          const lineOffsets = [cCenter - 1.5, cCenter + 1.5];
          for (const lateral of lineOffsets) {
            const l1 = pt(-D, lateral);
            const l2 = pt(D, lateral);
            ctx.beginPath();
            ctx.moveTo(l1.x, l1.y);
            ctx.lineTo(l2.x, l2.y);
            ctx.stroke();
          }
        }
      }
    }

    // Draw yellow center dashes for non-intersection roads only
    // 仅单格宽的普通道路（road）使用通用黄色中心虚线；合并宽路与其它道路类型由各自的装饰处理
    if (!isIntersection && !mergeInfo.oneWay && mergeInfo.type === 'single' && buildingType === 'road') {
      ctx.strokeStyle = getRoadColors().CENTER_LINE;
      ctx.lineWidth = 0.8;
      ctx.setLineDash([1.5, 2]);
      ctx.lineCap = 'round';

      // Line stops before sidewalk markers if approaching intersection, otherwise extends
      const markingOverlap = 8;
      const markingStartOffset = 0;
      const stopBeforeCrosswalk = 0.58; // Stop at 58% toward edge - just before sidewalk corner markers

      if (north) {
        const adjIsIntersection = isSignalizedIntersectionAt(gridX - 1, gridY);
        if (adjIsIntersection) {
          // Stop before crosswalk
          const stopX = cx + (northEdgeX - cx) * stopBeforeCrosswalk;
          const stopY = cy + (northEdgeY - cy) * stopBeforeCrosswalk;
          ctx.beginPath();
          ctx.moveTo(cx + northDx * markingStartOffset, cy + northDy * markingStartOffset);
          ctx.lineTo(stopX, stopY);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(cx + northDx * markingStartOffset, cy + northDy * markingStartOffset);
          ctx.lineTo(northEdgeX + northDx * markingOverlap, northEdgeY + northDy * markingOverlap);
          ctx.stroke();
        }
      }
      if (east) {
        const adjIsIntersection = isSignalizedIntersectionAt(gridX, gridY - 1);
        if (adjIsIntersection) {
          const stopX = cx + (eastEdgeX - cx) * stopBeforeCrosswalk;
          const stopY = cy + (eastEdgeY - cy) * stopBeforeCrosswalk;
          ctx.beginPath();
          ctx.moveTo(cx + eastDx * markingStartOffset, cy + eastDy * markingStartOffset);
          ctx.lineTo(stopX, stopY);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(cx + eastDx * markingStartOffset, cy + eastDy * markingStartOffset);
          ctx.lineTo(eastEdgeX + eastDx * markingOverlap, eastEdgeY + eastDy * markingOverlap);
          ctx.stroke();
        }
      }
      if (south) {
        const adjIsIntersection = isSignalizedIntersectionAt(gridX + 1, gridY);
        if (adjIsIntersection) {
          const stopX = cx + (southEdgeX - cx) * stopBeforeCrosswalk;
          const stopY = cy + (southEdgeY - cy) * stopBeforeCrosswalk;
          ctx.beginPath();
          ctx.moveTo(cx + southDx * markingStartOffset, cy + southDy * markingStartOffset);
          ctx.lineTo(stopX, stopY);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(cx + southDx * markingStartOffset, cy + southDy * markingStartOffset);
          ctx.lineTo(southEdgeX + southDx * markingOverlap, southEdgeY + southDy * markingOverlap);
          ctx.stroke();
        }
      }
      if (west) {
        const adjIsIntersection = isSignalizedIntersectionAt(gridX, gridY + 1);
        if (adjIsIntersection) {
          const stopX = cx + (westEdgeX - cx) * stopBeforeCrosswalk;
          const stopY = cy + (westEdgeY - cy) * stopBeforeCrosswalk;
          ctx.beginPath();
          ctx.moveTo(cx + westDx * markingStartOffset, cy + westDy * markingStartOffset);
          ctx.lineTo(stopX, stopY);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(cx + westDx * markingStartOffset, cy + westDy * markingStartOffset);
          ctx.lineTo(westEdgeX + westDx * markingOverlap, westEdgeY + westDy * markingOverlap);
          ctx.stroke();
        }
      }

      ctx.setLineDash([]);
      ctx.lineCap = 'butt';
    }

    // Draw directional arrows for merged roads
    if ((mergeInfo.type !== 'single' || mergeInfo.oneWay) && currentZoom >= DIRECTION_ARROWS_MIN_ZOOM && (mergeInfo.side !== 'center' || mergeInfo.oneWay)) {
      const flowDirs = getTrafficFlowDirection(mergeInfo);
      if (flowDirs.length === 1) {
        drawRoadArrow(ctx, cx, cy, flowDirs[0], currentZoom);
      }
    }

    // ============================================
    // DRAW CROSSWALKS (on tiles adjacent to real intersections with traffic lights)
    // ============================================
    if (meta.crosswalks) {
      drawCrosswalks({
        ctx,
        x,
        y,
        gridX,
        gridY,
        zoom: currentZoom,
        roadW,
        adj: { north, east, south, west },
        isSignalizedIntersectionAt,
      });
    }
  }

  // 解除本地块裁剪：红绿灯与路灯是竖直物体，需要画出地块范围
  ctx.restore();

  // ============================================
  // DRAW TRAFFIC LIGHTS AT INTERSECTIONS
  // ============================================
  if (currentZoom >= LANE_MARKINGS_MIN_ZOOM) {
    // PERF: Skip traffic lights during mobile panning/zooming for better performance
    const skipTrafficLights = isMobile && (isPanning || isPinchZooming);
    if (isSignalizedIntersection && meta.trafficLights && currentZoom >= TRAFFIC_LIGHT_MIN_ZOOM && !skipTrafficLights) {
      const lightState = getTrafficLightState(trafficLightTimer);

      // Draw traffic lights at corners where motor roads meet
      // Position them at the corners of the intersection
      if (motorNorth && motorWest) {
        drawTrafficLight(ctx, x, y, lightState, 'nw', currentZoom);
      }
      if (motorNorth && motorEast) {
        drawTrafficLight(ctx, x, y, lightState, 'ne', currentZoom);
      }
      if (motorSouth && motorWest) {
        drawTrafficLight(ctx, x, y, lightState, 'sw', currentZoom);
      }
      if (motorSouth && motorEast) {
        drawTrafficLight(ctx, x, y, lightState, 'se', currentZoom);
      }
    }
  }

  // Street lamps last: they are vertical objects and must sit above the flat
  // road surface, markings and signals. Internally gated by zoom + low road
  // connectivity so they never collide with intersection traffic lights.
  if (meta.streetLamps) {
    drawRoadStreetLamps(ctx, {
      x, y, gridX, gridY, zoom: currentZoom, roadW,
      adj: { north, east, south, west } as RoadAdjacency4,
    });
  }

  // 路边绿化：草底道路（鹅卵石路、泥土路、自行车道等）空闲角落的树、灌木、花丛、草簇
  drawRoadGreenery(ctx, {
    x, y, gridX, gridY, zoom: currentZoom, buildingType,
    adj: { north, east, south, west },
  });
}

// ============================================================================
// Road Merge Analysis Cache Helper
// ============================================================================

/**
 * Create a cached merge info getter with proper invalidation
 */
export function createMergeInfoCache(
  grid: Tile[][],
  gridSize: number,
  cacheRef: React.MutableRefObject<Map<string, MergedRoadInfo>>,
  cacheVersionRef: React.MutableRefObject<number>,
  gridVersionRef: React.MutableRefObject<number>
): (gx: number, gy: number) => MergedRoadInfo {
  return (gx: number, gy: number): MergedRoadInfo => {
    const currentVersion = gridVersionRef.current;
    if (cacheVersionRef.current !== currentVersion) {
      cacheRef.current.clear();
      cacheVersionRef.current = currentVersion;
    }

    const key = `${gx},${gy}`;
    let info = cacheRef.current.get(key);
    if (!info) {
      info = analyzeMergedRoad(grid, gridSize, gx, gy);
      cacheRef.current.set(key, info);
    }
    return info;
  };
}
