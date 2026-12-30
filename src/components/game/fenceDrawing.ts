/**
 * 围栏与围墙绘制（程序化、自动拼接）
 *
 * 围栏/围墙没有精灵表：每种材质都在地块中心立一根柱/墩，并朝四邻有连接的方向伸出
 * 半段臂（中心 → 边中点）。相邻围栏各画各的半段，在共享边中点严丝合缝地接上，
 * 因此任意摆放都能自动得到直段、转角、丁字口、十字口、端头与独立柱：
 *
 *   - 直线（对边相连）：墙体/绿篱/板材/玻璃画成一整段，不在中间留墩；
 *   - 转角（相邻两边相连）：两臂在中心交汇，中心立转角柱/墙墩；
 *   - 端头（仅一边相连）：一臂 + 中心端柱；
 *   - 独立一格：只有一根柱/墩。
 *
 * 连接关系在视图网格里判定（所以 90° 旋转视角下自动成立），但门道格要看世界朝向：
 * 只有从门柱一侧（垂直于通道轴）接近时才接入，避免围栏顺着马路横在路面上。
 */

import { TILE_WIDTH, TILE_HEIGHT } from './types';
import type { Tile } from '@/types/game';
import { isFenceType } from '@/games/isocity/types/decorations';
import {
  getGateAxis,
  isPedestrianGateType,
  isVehicleGateType,
} from '@/games/isocity/types/orientation';
import type { ViewRotation } from './viewRotation';

// ============================================================================
// 连接关系
// ============================================================================

/** 视图空间的四邻连接（nx = 左上，px = 右下，ny = 右上，py = 左下） */
export interface FenceConnections {
  nx: boolean;
  px: boolean;
  ny: boolean;
  py: boolean;
}

export const FENCE_CONNECTION_NONE: FenceConnections = { nx: false, px: false, ny: false, py: false };

const CONNECTION_DIRS: Array<{ key: keyof FenceConnections; vx: number; vy: number }> = [
  { key: 'nx', vx: -1, vy: 0 },
  { key: 'px', vx: 1, vy: 0 },
  { key: 'ny', vx: 0, vy: -1 },
  { key: 'py', vx: 0, vy: 1 },
];

/**
 * 计算某个视图格上的围栏与四邻的连接关系。
 * 邻居是任意围栏/围墙，或可通行门道（大门/道闸/人行门禁/车库入口/公园大门）的侧面时视为相连。
 */
export function computeFenceConnections(
  grid: Tile[][],
  gridSize: number,
  tx: number,
  ty: number,
  rotation: ViewRotation = 0
): FenceConnections {
  const conn: FenceConnections = { nx: false, px: false, ny: false, py: false };
  for (const { key, vx, vy } of CONNECTION_DIRS) {
    const nx = tx + vx;
    const ny = ty + vy;
    if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
    const building = grid[ny]?.[nx]?.building;
    if (!building) continue;

    if (isFenceType(building.type)) {
      conn[key] = true;
      continue;
    }

    if (isVehicleGateType(building.type) || isPedestrianGateType(building.type)) {
      // 视图步进对应的世界轴向：偶数旋转视图 x = 世界 x（ns），奇数旋转两轴互换
      const worldAxis = vx !== 0
        ? (rotation % 2 === 0 ? 'ns' : 'ew')
        : (rotation % 2 === 0 ? 'ew' : 'ns');
      // 只有垂直于门道通道轴（从门柱一侧）接近才衔接
      if (getGateAxis(building.orientation) !== worldAxis) {
        conn[key] = true;
      }
    }
  }
  return conn;
}

/**
 * 公园大门是三格宽画作：门洞居中，左右两格由画作自带的花坛/绿篱侧翼覆盖。
 * 落在这两格（大门门柱一侧的邻格）上的围墙/围栏不再单独绘制，避免与侧翼画作叠图；
 * 更外侧的围墙仍按四邻连接照常画到侧翼端头。
 */
export function isParkGateWingTile(
  grid: Tile[][],
  gridSize: number,
  tx: number,
  ty: number,
  rotation: ViewRotation = 0
): boolean {
  for (const { vx, vy } of CONNECTION_DIRS) {
    const nx = tx + vx;
    const ny = ty + vy;
    if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
    const building = grid[ny]?.[nx]?.building;
    if (building?.type !== 'park_gate') continue;
    // 视图步进对应的世界轴向：偶数旋转视图 x = 世界 x（ns），奇数旋转两轴互换
    const worldAxis = vx !== 0
      ? (rotation % 2 === 0 ? 'ns' : 'ew')
      : (rotation % 2 === 0 ? 'ew' : 'ns');
    // 垂直于通道轴（从门柱一侧）的邻格才是侧翼格
    if (getGateAxis(building.orientation) !== worldAxis) return true;
  }
  return false;
}

/**
 * 围栏臂原本会一路伸到邻格中心；邻格是门道时，把该方向的臂截断在门柱基座处，
 * 这样围墙既与门柱接上，又不会横穿门洞。
 *
 * 数值 = 收头位置占「中心 → 邻格中心」距离的比例（1 = 邻格中心，0 = 本格中心），
 * 按各类门道精灵里柱基到门中心的比例标定：
 *  - 小区大门 / 地下车库入口：柱基约在 0.4 格处 → 从邻格算 1 - 0.4 = 0.6 格；
 *  - 车辆道闸：两机箱间距略窄（约 0.84 格）→ 0.59；
 *  - 人行门禁：两立柱间距约 0.77 格 → 0.62；
 *  - 公园大门：侧翼格上的围墙整格让位给门楼画作（见 isParkGateWingTile），无需收头。
 */
const GATE_ARM_STOP: Record<string, number> = {
  community_gate_main: 0.61,
  parking_barrier: 0.59,
  pedestrian_gate: 0.62,
  garage_entrance: 0.61,
};

/** 各方向围栏臂的收头比例（仅记录需要收头的方向） */
export interface FenceGateClips {
  nx?: number;
  px?: number;
  ny?: number;
  py?: number;
}

export function computeFenceGateClips(
  grid: Tile[][],
  gridSize: number,
  tx: number,
  ty: number,
  conn: FenceConnections
): FenceGateClips {
  const clips: FenceGateClips = {};
  for (const { key, vx, vy } of CONNECTION_DIRS) {
    if (!conn[key]) continue;
    const nx = tx + vx;
    const ny = ty + vy;
    if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;
    const type = grid[ny]?.[nx]?.building?.type;
    const stop = type ? GATE_ARM_STOP[type] : undefined;
    if (stop !== undefined) clips[key] = stop;
  }
  return clips;
}

// ============================================================================
// 布局几何
// ============================================================================

type FenceMaterialKind =
  | 'iron' | 'picket' | 'rail' | 'bamboo' | 'hedge'
  | 'brick' | 'stone' | 'plaster' | 'chainlink' | 'glass' | 'hoarding' | 'balustrade';

const FENCE_KIND: Record<string, FenceMaterialKind> = {
  fence_iron: 'iron',
  fence_picket: 'picket',
  fence_rail: 'rail',
  fence_bamboo: 'bamboo',
  hedge_wall: 'hedge',
  wall_brick: 'brick',
  wall_stone: 'stone',
  wall_plaster: 'plaster',
  fence_chainlink: 'chainlink',
  fence_glass: 'glass',
  hoarding_construction: 'hoarding',
  balustrade_stone: 'balustrade',
};

/** 对边相连时画成一整段（墙、绿篱、板材、玻璃），不在中间留柱墩 */
const SPAN_KINDS = new Set<FenceMaterialKind>(['hedge', 'brick', 'stone', 'plaster', 'glass', 'hoarding']);

const HALF_W = TILE_WIDTH / 2;
const HALF_H = TILE_HEIGHT / 2;

interface FenceArm {
  key: keyof FenceConnections;
  /** 边中点（屏幕坐标） */
  ex: number;
  ey: number;
  /** 沿视图 x 轴（左上↔右下）的臂受光较暗，对应地块“左面” */
  left: boolean;
  /** 朝屏幕前方（右下/左下），需要压在中心柱之后绘制 */
  front: boolean;
}

interface FenceSegment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  left: boolean;
  /** 屏幕水平跨度（始终 > 0） */
  dx: number;
  /** 是否整段贯通（两侧都接） */
  full: boolean;
}

interface FenceGeo {
  cx: number;
  cy: number;
  seed: number;
  /** 是否绘制砖缝、网格等精细纹理 */
  detail: boolean;
}

interface FenceLayout {
  geo: FenceGeo;
  kind: FenceMaterialKind;
  arms: FenceArm[];
  backArms: FenceArm[];
  frontArms: FenceArm[];
  segments: FenceSegment[];
  straight: boolean;
  degree: number;
}

function buildArm(key: keyof FenceConnections, cx: number, cy: number, vx: number, vy: number): FenceArm {
  // 视图邻居 (vx, vy) 的等距屏幕偏移 = ((vx - vy) * 半宽, (vx + vy) * 半高)，
  // 即中心 → 两格共享边中点的向量
  return {
    key,
    ex: cx + (vx - vy) * HALF_W,
    ey: cy + (vx + vy) * HALF_H,
    left: vx !== 0,
    front: vx > 0 || vy > 0,
  };
}

function armSegment(arm: FenceArm, cx: number, cy: number): FenceSegment {
  return {
    x0: cx,
    y0: cy,
    x1: arm.ex,
    y1: arm.ey,
    left: arm.left,
    dx: Math.abs(arm.ex - cx),
    full: false,
  };
}

function buildLayout(
  screenX: number,
  screenY: number,
  conn: FenceConnections,
  kind: FenceMaterialKind,
  seed: number,
  detail: boolean
): FenceLayout {
  const cx = screenX + HALF_W;
  const cy = screenY + HALF_H;
  const arms: FenceArm[] = [];
  if (conn.nx) arms.push(buildArm('nx', cx, cy, -1, 0));
  if (conn.ny) arms.push(buildArm('ny', cx, cy, 0, -1));
  if (conn.px) arms.push(buildArm('px', cx, cy, 1, 0));
  if (conn.py) arms.push(buildArm('py', cx, cy, 0, 1));

  const backArms = arms.filter((arm) => !arm.front);
  const frontArms = arms.filter((arm) => arm.front);
  const hasSpanX = conn.nx && conn.px;
  const hasSpanY = conn.ny && conn.py;
  // 只有“恰好一条直线”（两条对边、没有多余臂）才整段贯通；
  // 丁字口/十字口仍按 中心墩 + 各臂 绘制，否则会丢掉垂直方向的臂和中心墩。
  const straight = arms.length === 2 && (hasSpanX || hasSpanY);

  let segments: FenceSegment[] = [];
  if (SPAN_KINDS.has(kind) && straight) {
    const startArm = hasSpanX ? arms.find((a) => a.key === 'nx') : arms.find((a) => a.key === 'ny');
    const endArm = hasSpanX ? arms.find((a) => a.key === 'px') : arms.find((a) => a.key === 'py');
    if (startArm && endArm) {
      segments = [{
        x0: startArm.ex,
        y0: startArm.ey,
        x1: endArm.ex,
        y1: endArm.ey,
        left: startArm.left,
        dx: Math.abs(endArm.ex - startArm.ex),
        full: true,
      }];
    }
  } else {
    segments = arms.map((arm) => armSegment(arm, cx, cy));
  }

  return {
    geo: { cx, cy, seed, detail },
    kind,
    arms,
    backArms,
    frontArms,
    segments,
    straight,
    degree: arms.length,
  };
}

// ============================================================================
// 基础绘制工具
// ============================================================================

/** 确定性伪随机（同一地块每帧纹理一致） */
function rand(seed: number, n: number): number {
  let x = Math.imul(seed + n * 131, 0x9e3779b1) ^ 0x85ebca6b;
  x ^= x >>> 15;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
}

/** 线段上参数 u（0 = 起点，1 = 终点）处的点，向上抬升 lift 像素 */
function segPoint(seg: FenceSegment, u: number, lift = 0): [number, number] {
  return [seg.x0 + (seg.x1 - seg.x0) * u, seg.y0 + (seg.y1 - seg.y0) * u - lift];
}

function quadPath(
  ctx: CanvasRenderingContext2D,
  seg: FenceSegment,
  u0: number,
  u1: number,
  lift0: number,
  lift1: number
): void {
  const [ax, ay] = segPoint(seg, u0, lift0);
  const [bx, by] = segPoint(seg, u1, lift0);
  const [cx, cy] = segPoint(seg, u1, lift1);
  const [dx, dy] = segPoint(seg, u0, lift1);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(cx, cy);
  ctx.lineTo(dx, dy);
  ctx.closePath();
}

function fillQuad(
  ctx: CanvasRenderingContext2D,
  seg: FenceSegment,
  u0: number,
  u1: number,
  lift0: number,
  lift1: number,
  fill: string
): void {
  quadPath(ctx, seg, u0, u1, lift0, lift1);
  ctx.fillStyle = fill;
  ctx.fill();
}

function clipQuad(
  ctx: CanvasRenderingContext2D,
  seg: FenceSegment,
  u0: number,
  u1: number,
  lift0: number,
  lift1: number
): void {
  quadPath(ctx, seg, u0, u1, lift0, lift1);
  ctx.clip();
}

function line(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  lift: number,
  width: number,
  color: string,
  cap: CanvasLineCap = 'round'
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = cap;
  ctx.beginPath();
  ctx.moveTo(x0, y0 - lift);
  ctx.lineTo(x1, y1 - lift);
  ctx.stroke();
}

/** 沿某条臂（中心 → 边中点）在抬升 lift 处画一条线 */
function armLine(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  arm: FenceArm,
  lift: number,
  width: number,
  color: string,
  cap: CanvasLineCap = 'round'
): void {
  line(ctx, cx, cy, arm.ex, arm.ey, lift, width, color, cap);
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 臂/直段的地面接触阴影（统一往右下偏移一点） */
function drawFenceShadow(ctx: CanvasRenderingContext2D, layout: FenceLayout, shadowWidth: number): void {
  const { cx, cy } = layout.geo;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.20)';
  ctx.lineWidth = shadowWidth;
  if (layout.segments.length > 0) {
    for (const seg of layout.segments) {
      ctx.beginPath();
      ctx.moveTo(seg.x0 + 2, seg.y0 + 3);
      ctx.lineTo(seg.x1 + 2, seg.y1 + 3);
      ctx.stroke();
    }
  }
  // 中心柱墩的接触阴影
  ellipse(ctx, cx + 2, cy + 3, 6.5, 3.2, 'rgba(15, 23, 42, 0.22)');
  ctx.restore();
}

// ============================================================================
// 中心柱 / 柱墩
// ============================================================================

interface BrickTones {
  left: string;
  right: string;
  mortar: string;
  capLeft: string;
  capRight: string;
  capShade: string;
  ball: string;
}

const IRON_PIER_TONES: BrickTones = {
  left: '#9a4a37',
  right: '#bf5f48',
  mortar: 'rgba(255, 226, 205, 0.24)',
  capLeft: '#c9c5c0',
  capRight: '#eceae7',
  capShade: 'rgba(70, 55, 45, 0.35)',
  ball: '#cbd5e1',
};

const BRICK_PIER_TONES: BrickTones = {
  left: '#9f4a35',
  right: '#bd5f47',
  mortar: 'rgba(255, 228, 208, 0.26)',
  capLeft: '#d3c9bc',
  capRight: '#f0e8dc',
  capShade: 'rgba(60, 30, 20, 0.38)',
  ball: '#d6d3d1',
};

/** 砖砌方柱：砖面 + 压顶石板 + 柱头球饰 */
function drawBrickPier(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  tones: BrickTones,
  detail: boolean
): void {
  const half = w / 2;
  // 石基座
  ctx.fillStyle = '#8f8a82';
  ctx.fillRect(cx - half - 1.2, cy - 2.2, w + 2.4, 2.6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(cx - half - 1.2, cy - 2.2, w + 2.4, 0.7);

  // 砖柱左右两面
  ctx.fillStyle = tones.left;
  ctx.fillRect(cx - half, cy - h, half, h - 1.8);
  ctx.fillStyle = tones.right;
  ctx.fillRect(cx, cy - h, half, h - 1.8);

  if (detail) {
    // 砖缝
    ctx.strokeStyle = tones.mortar;
    ctx.lineWidth = 0.6;
    let row = 0;
    for (let y = cy - 5.4; y > cy - h + 1; y -= 3.4, row++) {
      ctx.beginPath();
      ctx.moveTo(cx - half, y);
      ctx.lineTo(cx + half, y);
      ctx.stroke();
      // 竖缝（错缝）
      const jointX = cx + (row % 2 === 0 ? -half / 2 : half / 2);
      ctx.beginPath();
      ctx.moveTo(jointX, y);
      ctx.lineTo(jointX, Math.max(y - 3.4, cy - h + 0.6));
      ctx.stroke();
    }
    // 右侧受光面提亮
    ctx.fillStyle = 'rgba(255, 240, 225, 0.12)';
    ctx.fillRect(cx, cy - h, half, h - 1.8);
  }

  // 压顶石板
  ctx.fillStyle = tones.capLeft;
  ctx.fillRect(cx - half - 1.6, cy - h - 2.6, half + 1.6, 2.8);
  ctx.fillStyle = tones.capRight;
  ctx.fillRect(cx, cy - h - 2.6, half + 1.6, 2.8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(cx - half - 1.6, cy - h - 2.6, w + 3.2, 0.7);
  ctx.fillStyle = tones.capShade;
  ctx.fillRect(cx - half - 1.6, cy - h + 0.2, w + 3.2, 0.7);

  // 柱头球饰
  dot(ctx, cx, cy - h - 4.6, 2.0, tones.ball);
  dot(ctx, cx + 0.6, cy - h - 5.2, 0.8, 'rgba(255, 255, 255, 0.65)');
}

// ============================================================================
// 材质一：铁艺围栏（砖柱 + 黑色矛尖栏杆）
// ============================================================================

function drawIronArm(ctx: CanvasRenderingContext2D, layout: FenceLayout, arm: FenceArm): void {
  const { cx, cy } = layout.geo;
  const { left } = arm;
  // 上下横杆
  armLine(ctx, cx, cy, arm, 2.8, 1.6, left ? '#111827' : '#1f2937');
  armLine(ctx, cx, cy, arm, 10.2, 1.8, left ? '#0f172a' : '#1e293b');
  armLine(ctx, cx, cy, arm, 10.9, 0.6, left ? 'rgba(100,116,139,0.55)' : 'rgba(148,163,184,0.7)');

  // 竖向矛尖栏杆（7 等分，含边中点，与邻格对齐）
  for (let k = 1; k <= 7; k++) {
    const t = k / 7;
    const px = cx + (arm.ex - cx) * t;
    const py = cy + (arm.ey - cy) * t;
    ctx.fillStyle = left ? '#1e293b' : '#334155';
    ctx.fillRect(px - 0.55, py - 12.2, 1.1, 11.4);
    ctx.fillStyle = left ? 'rgba(148,163,184,0.45)' : 'rgba(203,213,225,0.6)';
    ctx.fillRect(px - 0.55, py - 11.6, 0.45, 9.8);
    // 矛尖
    ctx.fillStyle = left ? '#0f172a' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(px, py - 15.2);
    ctx.lineTo(px + 1.35, py - 12.2);
    ctx.lineTo(px - 1.35, py - 12.2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawIronFence(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy, detail } = layout.geo;
  drawFenceShadow(ctx, layout, 5);
  for (const arm of layout.backArms) drawIronArm(ctx, layout, arm);
  drawBrickPier(ctx, cx, cy, 7, 17, IRON_PIER_TONES, detail);
  for (const arm of layout.frontArms) drawIronArm(ctx, layout, arm);
}

// ============================================================================
// 材质二：白色木栅栏
// ============================================================================

function drawPicketArm(ctx: CanvasRenderingContext2D, layout: FenceLayout, arm: FenceArm): void {
  const { cx, cy } = layout.geo;
  const { left } = arm;
  // 后方两道横档
  armLine(ctx, cx, cy, arm, 3.2, 1.5, left ? '#b3bec7' : '#d3dbe1');
  armLine(ctx, cx, cy, arm, 8.2, 1.5, left ? '#b3bec7' : '#d3dbe1');

  // 尖桩（6 等分，含边中点）
  const w = 2.4;
  const h = 11.4;
  const tip = 2.2;
  for (let k = 1; k <= 6; k++) {
    const t = k / 6;
    const px = cx + (arm.ex - cx) * t;
    const py = cy + (arm.ey - cy) * t;
    ctx.fillStyle = left ? '#e0e7eb' : '#f8fbfc';
    ctx.beginPath();
    ctx.moveTo(px - w / 2, py);
    ctx.lineTo(px - w / 2, py - h + tip);
    ctx.lineTo(px, py - h);
    ctx.lineTo(px + w / 2, py - h + tip);
    ctx.lineTo(px + w / 2, py);
    ctx.closePath();
    ctx.fill();
    // 侧边暗线 + 底脚阴影
    ctx.fillStyle = left ? 'rgba(100, 116, 139, 0.35)' : 'rgba(148, 163, 184, 0.38)';
    ctx.fillRect(px - w / 2, py - h + tip, 0.55, h - tip);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fillRect(px - w / 2, py - 0.8, w, 0.8);
  }
}

function drawPicketFence(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy } = layout.geo;
  drawFenceShadow(ctx, layout, 4.5);
  for (const arm of layout.backArms) drawPicketArm(ctx, layout, arm);

  // 中心方柱 + 尖顶柱帽
  const w = 4.6;
  const h = 14.2;
  ctx.fillStyle = '#c9d3da';
  ctx.fillRect(cx - w / 2, cy - h, w / 2, h);
  ctx.fillStyle = '#f1f5f8';
  ctx.fillRect(cx, cy - h, w / 2, h);
  ctx.fillStyle = '#dbe3e8';
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 - 0.9, cy - h);
  ctx.lineTo(cx, cy - h - 3.2);
  ctx.lineTo(cx, cy - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx + w / 2 + 0.9, cy - h);
  ctx.lineTo(cx, cy - h - 3.2);
  ctx.lineTo(cx, cy - h);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, cx, cy + 0.2, 3.6, 1.6, 'rgba(15, 23, 42, 0.20)');

  for (const arm of layout.frontArms) drawPicketArm(ctx, layout, arm);
}

// ============================================================================
// 材质三：原木围栏（双横杆）
// ============================================================================

function drawRailArm(ctx: CanvasRenderingContext2D, layout: FenceLayout, arm: FenceArm): void {
  const { cx, cy } = layout.geo;
  const { left } = arm;
  // 两道原木横杆：底色 + 顶部高光 + 底部暗边
  for (const lift of [4.2, 10.2]) {
    armLine(ctx, cx, cy, arm, lift, 2.8, left ? '#8f5f3a' : '#b07a4c');
    armLine(ctx, cx, cy, arm, lift + 0.85, 0.8, left ? '#b9855a' : '#d6a574');
    armLine(ctx, cx, cy, arm, lift - 0.95, 0.8, left ? '#6b4326' : '#85552f');
  }
}

function drawRailFence(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy } = layout.geo;
  drawFenceShadow(ctx, layout, 5);
  for (const arm of layout.backArms) drawRailArm(ctx, layout, arm);

  // 中心原木桩（圆柱 + 年轮顶面）
  const w = 5;
  const h = 15.4;
  ctx.fillStyle = '#7d5232';
  ctx.fillRect(cx - w / 2, cy - h, w / 2, h);
  ctx.fillStyle = '#a6703f';
  ctx.fillRect(cx, cy - h, w / 2, h);
  ctx.fillStyle = 'rgba(60, 35, 15, 0.35)';
  ctx.fillRect(cx - w / 2, cy - h + 2, 0.6, h - 2);
  ctx.fillRect(cx - 0.5, cy - h + 2, 0.6, h - 2);
  ctx.fillRect(cx + 1.4, cy - h + 3, 0.5, h - 4);
  ellipse(ctx, cx, cy - h, w / 2, 1.5, '#c99766');
  ellipse(ctx, cx, cy - h, w / 4, 0.75, '#a97545');
  ellipse(ctx, cx, cy + 0.2, 3.8, 1.7, 'rgba(15, 23, 42, 0.22)');

  for (const arm of layout.frontArms) drawRailArm(ctx, layout, arm);
}

// ============================================================================
// 材质四：竹篱笆
// ============================================================================

function drawBambooArm(ctx: CanvasRenderingContext2D, layout: FenceLayout, arm: FenceArm): void {
  const { cx, cy, detail } = layout.geo;
  const { left } = arm;
  // 竖向竹片（6 等分）
  const w = 2.2;
  const h = 12.4;
  for (let k = 1; k <= 6; k++) {
    const t = k / 6;
    const px = cx + (arm.ex - cx) * t;
    const py = cy + (arm.ey - cy) * t;
    ctx.fillStyle = left ? '#b3a04a' : '#d9c86a';
    ctx.fillRect(px - w / 2, py - h, w, h);
    ctx.fillStyle = left ? 'rgba(80, 65, 20, 0.32)' : 'rgba(120, 100, 35, 0.28)';
    ctx.fillRect(px + w / 2 - 0.5, py - h, 0.5, h);
    if (detail) {
      ctx.fillStyle = 'rgba(90, 75, 25, 0.5)';
      ctx.fillRect(px - w / 2, py - 4.2, w, 0.8);
      ctx.fillRect(px - w / 2, py - 8.6, w, 0.8);
    }
    ellipse(ctx, px, py - h, w / 2, 0.6, '#ecdf90');
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fillRect(px - w / 2, py - 0.7, w, 0.7);
  }
  // 横向绑篾（压在竹片前面）
  for (const lift of [3.4, 9.4]) {
    armLine(ctx, cx, cy, arm, lift, 1.9, left ? '#8a7632' : '#a8923f');
    armLine(ctx, cx, cy, arm, lift + 0.55, 0.55, left ? '#b09a45' : '#cbb45c');
  }
}

function drawBambooFence(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy, detail } = layout.geo;
  drawFenceShadow(ctx, layout, 4.5);
  for (const arm of layout.backArms) drawBambooArm(ctx, layout, arm);

  // 中心竹桩
  const w = 4.4;
  const h = 15.4;
  ctx.fillStyle = '#a08c3c';
  ctx.fillRect(cx - w / 2, cy - h, w / 2, h);
  ctx.fillStyle = '#cdb85a';
  ctx.fillRect(cx, cy - h, w / 2, h);
  if (detail) {
    ctx.fillStyle = 'rgba(70, 58, 18, 0.55)';
    for (const lift of [4, 8, 12]) {
      ctx.fillRect(cx - w / 2, cy - lift, w, 0.9);
    }
  }
  ellipse(ctx, cx, cy - h, w / 2, 1.2, '#e6d77e');
  ellipse(ctx, cx, cy - h, w / 4, 0.6, '#bfa94c');
  ellipse(ctx, cx, cy + 0.2, 3.6, 1.6, 'rgba(15, 23, 42, 0.22)');

  for (const arm of layout.frontArms) drawBambooArm(ctx, layout, arm);
}

// ============================================================================
// 材质五：绿篱围墙
// ============================================================================

const HEDGE_TONES = {
  left: {
    face: '#356b3a',
    clumps: ['#2f5d34', '#3f7a42', '#488a4a', '#33653a'],
    top: '#58974f',
    topLight: '#74b868',
    bump: ['#63a65a', '#7cbd6e', '#55924f'],
    speck: 'rgba(170, 216, 145, 0.55)',
  },
  right: {
    face: '#3f7a42',
    clumps: ['#356b3a', '#488a4a', '#52994f', '#3b7440'],
    top: '#6aad60',
    topLight: '#88c87a',
    bump: ['#75b96a', '#90cf80', '#67a95e'],
    speck: 'rgba(205, 238, 175, 0.65)',
  },
};

/** 修剪齐整的高绿篱：立面 + 顶部受光面 + 斑驳叶团，转角处用一簇圆润灌木收口 */
function drawHedgeFence(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy, seed, detail } = layout.geo;
  const H = 12.4;
  const topH = 2.8;
  drawFenceShadow(ctx, layout, 10);

  for (const seg of layout.segments) {
    const tones = seg.left ? HEDGE_TONES.left : HEDGE_TONES.right;

    // 立面
    fillQuad(ctx, seg, 0, 1, 0, H, tones.face);

    ctx.save();
    clipQuad(ctx, seg, 0, 1, 0, H + topH);
    if (detail) {
      // 立面叶团斑驳（下部偏暗、上部偏亮）
      const count = Math.max(4, Math.round(seg.dx / 2.6));
      for (let i = 0; i < count; i++) {
        const u = (i + rand(seed + i * 11, seg.left ? 1 : 2)) / count;
        const lift = 1.2 + rand(seed + i * 17, 3) * (H - 2);
        const r = 1.1 + rand(seed + i * 23, 4) * 1.5;
        const [px, py] = segPoint(seg, u, lift);
        dot(ctx, px, py, r, tones.clumps[Math.floor(rand(seed + i * 29, 5) * tones.clumps.length)]);
        if (lift > H * 0.55 && rand(seed + i * 31, 6) > 0.55) {
          dot(ctx, px + r * 0.3, py - r * 0.4, r * 0.42, tones.speck);
        }
      }
      // 修剪留下的竖向切面
      ctx.strokeStyle = 'rgba(15, 45, 20, 0.16)';
      ctx.lineWidth = 0.7;
      const facets = Math.max(2, Math.round(seg.dx / 8));
      for (let i = 1; i < facets; i++) {
        const [fx, fy] = segPoint(seg, i / facets, 2.2);
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx, fy - (H - 2.6));
        ctx.stroke();
      }
      // 零星小花
      for (let i = 0; i < 2; i++) {
        const u = 0.15 + rand(seed + i * 43, 7) * 0.7;
        const [fx, fy] = segPoint(seg, u, H - 1.2 - rand(seed + i * 47, 8) * 4);
        dot(ctx, fx, fy, 0.8, i === 0 ? '#f7e6a3' : '#f4b8c8');
      }
    }
    // 底部环境遮蔽
    fillQuad(ctx, seg, 0, 1, 0, 1.4, 'rgba(10, 30, 15, 0.28)');
    fillQuad(ctx, seg, 0, 1, 1.4, 2.6, 'rgba(10, 30, 15, 0.12)');
    ctx.restore();

    // 顶部受光面
    fillQuad(ctx, seg, 0, 1, H, H + topH, tones.top);
    fillQuad(ctx, seg, 0, 1, H + topH - 0.7, H + topH, tones.topLight);
    fillQuad(ctx, seg, 0, 1, H, H + 0.6, 'rgba(12, 36, 18, 0.30)');
    // 顶面起伏的小叶簇
    const bumps = Math.max(3, Math.round(seg.dx / 4.2));
    for (let i = 0; i < bumps; i++) {
      const u = (i + 0.5) / bumps;
      const [bx, by] = segPoint(seg, u, H + topH - 0.3 + rand(seed + i * 13, 9) * 0.9);
      const r = 1.4 + rand(seed + i * 19, 10) * 0.8;
      dot(ctx, bx, by, r, tones.bump[i % tones.bump.length]);
      if (detail) {
        dot(ctx, bx + r * 0.3, by - r * 0.35, r * 0.4, tones.speck);
      }
    }
  }

  // 中心灌木团（让直段与转角都带一点自然起伏，同时盖住拼缝）
  const centerDark = layout.straight ? '#356b3a' : '#2f5d34';
  dot(ctx, cx, cy - H + 0.6, 5.4, centerDark);
  dot(ctx, cx - 1.2, cy - H - 0.4, 4.4, '#3f7a42');
  dot(ctx, cx + 1.2, cy - H - 1.6, 3.8, '#55924f');
  dot(ctx, cx + 1.6, cy - H - 2.8, 2.8, '#74b868');
  if (detail) {
    dot(ctx, cx + 2.2, cy - H - 3.6, 0.9, 'rgba(205, 238, 175, 0.7)');
    dot(ctx, cx - 2.4, cy - H - 1.2, 0.8, 'rgba(205, 238, 175, 0.45)');
  }
}

// ============================================================================
// 材质六：红砖围墙
// ============================================================================

function drawBrickWallSegment(ctx: CanvasRenderingContext2D, layout: FenceLayout, seg: FenceSegment): void {
  const { detail } = layout.geo;
  const h = 16;
  const capH = 3.2;
  const face = seg.left ? '#9f4a35' : '#bd5f47';

  // 墙面
  fillQuad(ctx, seg, 0, 1, 0, h, face);

  if (detail) {
    ctx.save();
    clipQuad(ctx, seg, 0, 1, 0, h);
    // 砖块明暗变化
    const course = 3.9;
    const brickW = 7;
    const rows = Math.ceil(h / course);
    for (let row = 0; row < rows; row++) {
      const lift0 = 0.6 + row * course;
      const offset = (row % 2) * (brickW / 2);
      for (let bx = -brickW + offset; bx < seg.dx + brickW; bx += brickW) {
        const tone = rand(layout.geo.seed + row * 31, Math.round(bx + 200));
        if (tone > 0.62) {
          const u0 = Math.max(0, bx / seg.dx);
          const u1 = Math.min(1, (bx + brickW) / seg.dx);
          if (u1 > u0) {
            fillQuad(ctx, seg, u0, u1, lift0, Math.min(h, lift0 + course), tone > 0.82 ? 'rgba(255, 200, 155, 0.12)' : 'rgba(60, 20, 10, 0.10)');
          }
        }
      }
      // 水平灰缝
      ctx.strokeStyle = 'rgba(255, 228, 208, 0.26)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(seg.x0, segPoint(seg, 0, lift0)[1]);
      ctx.lineTo(seg.x1, segPoint(seg, 1, lift0)[1]);
      ctx.stroke();
      // 竖向灰缝
      ctx.strokeStyle = 'rgba(70, 25, 15, 0.34)';
      for (let bx = offset + brickW * 0.5; bx < seg.dx; bx += brickW) {
        const u = bx / seg.dx;
        const [jx, jy] = segPoint(seg, u, lift0);
        ctx.beginPath();
        ctx.moveTo(jx, jy);
        ctx.lineTo(jx, jy - course);
        ctx.stroke();
      }
    }
    // 底部环境遮蔽
    fillQuad(ctx, seg, 0, 1, 0, 1.2, 'rgba(30, 10, 5, 0.20)');
    fillQuad(ctx, seg, 0, 1, 1.2, 2.4, 'rgba(30, 10, 5, 0.10)');
    ctx.restore();
  }

  // 混凝土压顶（略微挑出墙面）
  const overhang = 1.6 / seg.dx;
  fillQuad(ctx, seg, -overhang, 1 + overhang, h, h + capH, seg.left ? '#d3c9bc' : '#f0e8dc');
  fillQuad(ctx, seg, -overhang, 1 + overhang, h + capH - 0.8, h + capH, 'rgba(255, 255, 255, 0.55)');
  fillQuad(ctx, seg, -overhang, 1 + overhang, h, h + 0.8, 'rgba(60, 30, 20, 0.42)');
  if (detail) {
    ctx.strokeStyle = 'rgba(90, 70, 55, 0.35)';
    ctx.lineWidth = 0.6;
    const joints = Math.max(1, Math.round(seg.dx / 13));
    for (let i = 1; i < joints; i++) {
      const [jx, jy] = segPoint(seg, i / joints, h);
      ctx.beginPath();
      ctx.moveTo(jx, jy);
      ctx.lineTo(jx, jy - capH);
      ctx.stroke();
    }
  }
}

function drawBrickWall(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy, detail } = layout.geo;
  drawFenceShadow(ctx, layout, 8);
  for (const seg of layout.segments) drawBrickWallSegment(ctx, layout, seg);
  if (!layout.straight) {
    // 转角/端头/丁字/十字/独立：中心砖墩
    drawBrickPier(ctx, cx, cy, 8.4, 18.2, BRICK_PIER_TONES, detail);
  }
}

// ============================================================================
// 材质七：石砌围墙
// ============================================================================

const STONE_BLOCKS = {
  left: ['#9a968d', '#8b877f', '#a39e94', '#928e85', '#88847c'],
  right: ['#bcb7ac', '#b1aca1', '#c6c1b6', '#b8b3a8', '#c0bbb0'],
};

function drawStoneWallSegment(ctx: CanvasRenderingContext2D, layout: FenceLayout, seg: FenceSegment): void {
  const { detail, seed } = layout.geo;
  const h = 14;
  const capH = 3.4;

  // 底色即石缝
  fillQuad(ctx, seg, 0, 1, 0, h, seg.left ? '#5f5b54' : '#7b766c');

  if (detail) {
    const palette = seg.left ? STONE_BLOCKS.left : STONE_BLOCKS.right;
    // 三层错缝毛石
    const courses = [
      { lift0: 0.3, lift1: 4.7, widths: [8, 10, 7, 9, 6] },
      { lift0: 5.1, lift1: 9.4, widths: [10, 7, 9, 8, 8] },
      { lift0: 9.8, lift1: h - 0.4, widths: [7, 9, 8, 6, 10] },
    ];
    courses.forEach((course, row) => {
      let cursor = -Math.round(rand(seed + row * 17, 1) * 6);
      let idx = 0;
      while (cursor < seg.dx) {
        const w = course.widths[(idx + row) % course.widths.length];
        const u0 = Math.max(0, (cursor + 0.4) / seg.dx);
        const u1 = Math.min(1, (cursor + w - 0.4) / seg.dx);
        if (u1 > u0) {
          const toneIndex = Math.floor(rand(seed + row * 53, idx + 11) * palette.length);
          fillQuad(ctx, seg, u0, u1, course.lift0, course.lift1, palette[toneIndex]);
          // 顶面高光 / 底面暗边
          fillQuad(ctx, seg, u0, u1, course.lift1 - 0.7, course.lift1, 'rgba(255, 255, 255, 0.16)');
          fillQuad(ctx, seg, u0, u1, course.lift0, course.lift0 + 0.7, 'rgba(30, 28, 24, 0.22)');
        }
        cursor += w;
        idx++;
      }
    });
    // 墙脚苔痕
    for (let i = 0; i < 3; i++) {
      const u = 0.15 + rand(seed + i * 23, 5) * 0.7;
      const [mx, my] = segPoint(seg, u, 1.4 + rand(seed + i * 29, 6) * 2.2);
      ellipse(ctx, mx, my, 2.6 + rand(seed + i, 7) * 1.6, 1.3, 'rgba(96, 125, 70, 0.32)');
    }
    fillQuad(ctx, seg, 0, 1, 0, 1.2, 'rgba(20, 18, 14, 0.22)');
  }

  // 压顶石
  const overhang = 1.8 / seg.dx;
  fillQuad(ctx, seg, -overhang, 1 + overhang, h, h + capH, seg.left ? '#d3cfc5' : '#eae6dc');
  fillQuad(ctx, seg, -overhang, 1 + overhang, h + capH - 0.8, h + capH, 'rgba(255, 255, 255, 0.55)');
  fillQuad(ctx, seg, -overhang, 1 + overhang, h, h + 0.8, 'rgba(40, 35, 30, 0.40)');
  if (detail) {
    ctx.strokeStyle = 'rgba(80, 72, 60, 0.38)';
    ctx.lineWidth = 0.65;
    const joints = Math.max(1, Math.round(seg.dx / 10.5));
    for (let i = 1; i < joints; i++) {
      const [jx, jy] = segPoint(seg, i / joints, h);
      ctx.beginPath();
      ctx.moveTo(jx, jy);
      ctx.lineTo(jx, jy - capH);
      ctx.stroke();
    }
  }
}

function drawStonePier(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy, detail, seed } = layout.geo;
  const w = 9.2;
  const h = 16.4;
  const half = w / 2;
  // 柱身：左右两面，各叠 3 层石块
  const rows = [
    { lift0: 0, lift1: 5.2 },
    { lift0: 5.6, lift1: 10.6 },
    { lift0: 11, lift1: h - 0.4 },
  ];
  ctx.fillStyle = '#5f5b54';
  ctx.fillRect(cx - half, cy - h, w, h);
  ctx.fillStyle = '#7b766c';
  ctx.fillRect(cx, cy - h, half, h);
  rows.forEach((row, i) => {
    const leftPalette = STONE_BLOCKS.left;
    const rightPalette = STONE_BLOCKS.right;
    const li = Math.floor(rand(seed + i * 41, 1) * leftPalette.length);
    const ri = Math.floor(rand(seed + i * 41, 2) * rightPalette.length);
    ctx.fillStyle = leftPalette[li];
    ctx.fillRect(cx - half + 0.5, cy - row.lift1 + 0.5, half - 0.8, row.lift1 - row.lift0 - 0.8);
    ctx.fillStyle = rightPalette[ri];
    ctx.fillRect(cx + 0.3, cy - row.lift1 + 0.5, half - 0.8, row.lift1 - row.lift0 - 0.8);
    if (detail) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(cx - half + 0.5, cy - row.lift1 + 0.5, w - 1.3, 0.7);
    }
  });
  // 压顶石
  ctx.fillStyle = '#cfcbc1';
  ctx.fillRect(cx - half - 1.6, cy - h - 2.8, half + 1.6, 3);
  ctx.fillStyle = '#efebe1';
  ctx.fillRect(cx, cy - h - 2.8, half + 1.6, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fillRect(cx - half - 1.6, cy - h - 2.8, w + 3.2, 0.7);
  ctx.fillStyle = 'rgba(40, 35, 30, 0.42)';
  ctx.fillRect(cx - half - 1.6, cy - h + 0.2, w + 3.2, 0.7);
  ellipse(ctx, cx, cy + 0.2, 6.4, 2.6, 'rgba(15, 23, 42, 0.22)');
}

function drawStoneWall(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  drawFenceShadow(ctx, layout, 8);
  for (const seg of layout.segments) drawStoneWallSegment(ctx, layout, seg);
  if (!layout.straight) drawStonePier(ctx, layout);
}

// ============================================================================
// 材质八：粉墙黛瓦
// ============================================================================

function drawPlasterWallSegment(ctx: CanvasRenderingContext2D, layout: FenceLayout, seg: FenceSegment): void {
  const { detail, seed } = layout.geo;
  const h = 15;
  const capH = 4.0;

  // 白粉墙
  fillQuad(ctx, seg, 0, 1, 0, h, seg.left ? '#e3ded2' : '#f5f2e9');

  if (detail) {
    // 墙面水渍与斑驳
    for (let i = 0; i < 2; i++) {
      const u = 0.2 + rand(seed + i * 37, 1) * 0.6;
      const wu = 0.06 + rand(seed + i * 37, 2) * 0.05;
      fillQuad(ctx, seg, u - wu, u + wu, 2.8, 2.8 + 4 + rand(seed + i, 3) * 4, 'rgba(120, 110, 95, 0.10)');
    }
    // 墙脚返潮
    fillQuad(ctx, seg, 0, 1, 2.6, 4.2, 'rgba(110, 105, 95, 0.12)');
    fillQuad(ctx, seg, 0, 1, 2.6, 3.2, 'rgba(110, 105, 95, 0.12)');
  }
  // 石勒脚
  fillQuad(ctx, seg, 0, 1, 0, 2.6, seg.left ? '#9aa0a6' : '#bcc2c8');
  fillQuad(ctx, seg, 0, 1, 2.1, 2.6, 'rgba(255, 255, 255, 0.35)');
  fillQuad(ctx, seg, 0, 1, 0, 0.9, 'rgba(30, 35, 40, 0.22)');

  // 青瓦压顶（略微出檐）
  const overhang = 2.4 / seg.dx;
  fillQuad(ctx, seg, -overhang, 1 + overhang, h, h + capH, seg.left ? '#3d444e' : '#4a525d');
  // 瓦垄分隔
  if (detail) {
    ctx.save();
    clipQuad(ctx, seg, -overhang, 1 + overhang, h, h + capH);
    ctx.strokeStyle = 'rgba(15, 20, 26, 0.45)';
    ctx.lineWidth = 0.7;
    const step = 3.6;
    const count = Math.ceil(seg.dx / step);
    for (let i = 0; i <= count; i++) {
      const [tx, ty] = segPoint(seg, (i * step) / seg.dx, h);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx, ty - capH);
      ctx.stroke();
      // 瓦当（檐口圆点）
      dot(ctx, tx, ty + 0.3, 1.15, seg.left ? '#5b6470' : '#6f7986');
      dot(ctx, tx - 0.3, ty + 0.1, 0.4, 'rgba(255, 255, 255, 0.35)');
    }
    ctx.restore();
  }
  // 檐口阴影与屋脊
  fillQuad(ctx, seg, -overhang, 1 + overhang, h, h + 0.8, 'rgba(15, 20, 26, 0.5)');
  fillQuad(ctx, seg, -overhang, 1 + overhang, h + capH - 0.7, h + capH, 'rgba(255, 255, 255, 0.14)');
  line(ctx, seg.x0 - 1, seg.y0, seg.x1 + 1, seg.y1, h + capH + 0.5, 1.5, seg.left ? '#2a3038' : '#353c46', 'butt');
  line(ctx, seg.x0 - 1, seg.y0, seg.x1 + 1, seg.y1, h + capH + 1.1, 0.5, 'rgba(255, 255, 255, 0.18)', 'butt');
}

function drawPlasterWall(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy, detail } = layout.geo;
  drawFenceShadow(ctx, layout, 8);
  for (const seg of layout.segments) drawPlasterWallSegment(ctx, layout, seg);
  if (!layout.straight) {
    // 转角/端头白色墙墩 + 黛瓦小帽
    const w = 8.6;
    const h = 17.2;
    const half = w / 2;
    ctx.fillStyle = '#e3ded2';
    ctx.fillRect(cx - half, cy - h, half, h);
    ctx.fillStyle = '#f5f2e9';
    ctx.fillRect(cx, cy - h, half, h);
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(cx - half, cy - 2.6, half, 2.6);
    ctx.fillStyle = '#bcc2c8';
    ctx.fillRect(cx, cy - 2.6, half, 2.6);
    ctx.fillStyle = '#3d444e';
    ctx.fillRect(cx - half - 1.8, cy - h - 3, half + 1.8, 3.2);
    ctx.fillStyle = '#4a525d';
    ctx.fillRect(cx, cy - h - 3, half + 1.8, 3.2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(cx - half - 1.8, cy - h - 3, w + 3.6, 0.7);
    ctx.fillStyle = 'rgba(15, 20, 26, 0.5)';
    ctx.fillRect(cx - half - 1.8, cy - h + 0.2, w + 3.6, 0.8);
    if (detail) {
      ctx.fillStyle = 'rgba(15, 20, 26, 0.45)';
      for (let tx = cx - half - 1; tx <= cx + half + 1; tx += 3.4) {
        ctx.fillRect(tx, cy - h - 2.6, 0.7, 2.4);
      }
    }
    line(ctx, cx - half - 2, cy, cx + half + 2, cy, h + 3.6, 1.5, '#2a3038', 'butt');
    ellipse(ctx, cx, cy + 0.2, 6, 2.5, 'rgba(15, 23, 42, 0.22)');
  }
}

// ============================================================================
// 材质九：铁丝网围栏
// ============================================================================

function drawChainLinkArm(ctx: CanvasRenderingContext2D, layout: FenceLayout, arm: FenceArm): void {
  const { cx, cy, detail } = layout.geo;
  const { left } = arm;
  const seg = armSegment(arm, cx, cy);
  const bottom = 1.5;
  const top = 13.2;

  // 菱形铁丝网（裁剪在上下横杆之间）
  if (detail) {
    ctx.save();
    clipQuad(ctx, seg, 0, 1, bottom, top);
    ctx.strokeStyle = left ? 'rgba(148, 163, 184, 0.62)' : 'rgba(226, 232, 240, 0.66)';
    ctx.lineWidth = 0.55;
    const h = top - bottom;
    const skew = 5.5;
    for (let x = seg.x0 - h; x < seg.x1 + h; x += 2.8) {
      // 两组斜线交织成菱形网眼
      ctx.beginPath();
      ctx.moveTo(x, seg.y0 - bottom);
      ctx.lineTo(x + skew * 2, seg.y1 - top);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, seg.y0 - top);
      ctx.lineTo(x + skew * 2, seg.y1 - bottom);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 上下横杆
  armLine(ctx, cx, cy, arm, top, 1.5, left ? '#8a97a5' : '#c3ced9');
  armLine(ctx, cx, cy, arm, bottom, 1.2, left ? '#7c8894' : '#aab6c2');
}

function drawChainLinkFence(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy } = layout.geo;
  drawFenceShadow(ctx, layout, 4);
  for (const arm of layout.backArms) drawChainLinkArm(ctx, layout, arm);

  // 中心镀锌立柱 + 混凝土墩
  const w = 3.2;
  const h = 15.6;
  ctx.fillStyle = '#7c8894';
  ctx.fillRect(cx - w / 2, cy - h, w / 2, h - 2);
  ctx.fillStyle = '#b3bfca';
  ctx.fillRect(cx, cy - h, w / 2, h - 2);
  ellipse(ctx, cx, cy - h, w / 2 + 0.2, 0.9, '#e2e8f0');
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(cx - 3, cy - 2.2, 3, 2.4);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(cx, cy - 2.2, 3, 2.4);
  ellipse(ctx, cx, cy + 0.3, 4, 1.7, 'rgba(15, 23, 42, 0.2)');

  for (const arm of layout.frontArms) drawChainLinkArm(ctx, layout, arm);
}

// ============================================================================
// 材质十：玻璃护栏
// ============================================================================

function drawGlassSegment(ctx: CanvasRenderingContext2D, layout: FenceLayout, seg: FenceSegment): void {
  const { left } = seg;
  const bottom = 1.8;
  const top = 11.2;
  // 玻璃面板
  fillQuad(ctx, seg, 0, 1, bottom, top, left ? 'rgba(125, 211, 252, 0.30)' : 'rgba(186, 230, 253, 0.38)');
  // 斜向反光条
  fillQuad(ctx, seg, 0.22, 0.3, bottom, top, 'rgba(255, 255, 255, 0.34)');
  fillQuad(ctx, seg, 0.56, 0.6, bottom, top, 'rgba(255, 255, 255, 0.22)');
  // 上沿高光与下沿暗边
  fillQuad(ctx, seg, 0, 1, top - 0.7, top, 'rgba(255, 255, 255, 0.82)');
  fillQuad(ctx, seg, 0, 1, bottom, bottom + 0.9, 'rgba(8, 47, 73, 0.28)');
  // 底部金属槽
  fillQuad(ctx, seg, 0, 1, 0.4, bottom, left ? '#8b98a6' : '#c3ced9');
  fillQuad(ctx, seg, 0, 1, bottom - 0.5, bottom, 'rgba(255, 255, 255, 0.4)');
  // 顶部扶手
  fillQuad(ctx, seg, 0, 1, top + 0.4, top + 2.2, left ? '#b8c4d0' : '#e6ecf2');
  fillQuad(ctx, seg, 0, 1, top + 0.4, top + 0.9, 'rgba(71, 85, 105, 0.5)');
  fillQuad(ctx, seg, 0, 1, top + 1.9, top + 2.2, 'rgba(255, 255, 255, 0.7)');
}

function drawGlassFence(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy } = layout.geo;
  drawFenceShadow(ctx, layout, 5);
  for (const seg of layout.segments) drawGlassSegment(ctx, layout, seg);

  // 中心钢立柱
  const w = 3.2;
  const h = 13.4;
  ctx.fillStyle = '#64748b';
  ctx.fillRect(cx - w / 2, cy - h, w / 2, h);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(cx, cy - h, w / 2, h);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(cx - w / 2 - 0.6, cy - h - 1.2, w + 1.2, 1.4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillRect(cx - w / 2 - 0.6, cy - h - 1.2, w + 1.2, 0.45);
  ellipse(ctx, cx, cy + 0.2, 3.4, 1.5, 'rgba(15, 23, 42, 0.2)');
}

// ============================================================================
// 材质十一：施工围挡（蓝色彩钢波纹板）
// ============================================================================

function drawHoardingSegment(ctx: CanvasRenderingContext2D, layout: FenceLayout, seg: FenceSegment): void {
  const { detail, seed } = layout.geo;
  const bottom = 0.8;
  const top = 16.4;
  const { left } = seg;

  // 蓝色板面
  fillQuad(ctx, seg, 0, 1, bottom, top, left ? '#2563eb' : '#3b82f6');

  if (detail) {
    ctx.save();
    clipQuad(ctx, seg, 0, 1, bottom, top);
    // 竖向波纹
    const step = 2.4;
    let i = 0;
    for (let x = seg.x0 - (seg.x0 % step); x < seg.x1 + step; x += step, i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.15)' : 'rgba(15, 23, 42, 0.20)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x, seg.y0 + 4);
      ctx.lineTo(x, seg.y1 - 20);
      ctx.stroke();
    }
    // 板面轻微竖向渐变（上亮下暗）
    fillQuad(ctx, seg, 0, 1, bottom, bottom + 3.2, 'rgba(15, 23, 42, 0.16)');
    fillQuad(ctx, seg, 0, 1, top - 4.5, top, 'rgba(255, 255, 255, 0.08)');
    // 少量泥点
    for (let k = 0; k < 3; k++) {
      const u = rand(seed + k * 19, 8);
      const [mx, my] = segPoint(seg, u, bottom + 0.6 + rand(seed + k * 23, 9) * 1.8);
      ellipse(ctx, mx, my, 1.8, 0.9, 'rgba(80, 60, 40, 0.25)');
    }
    ctx.restore();
  }

  // 白色上压边 + 红色腰线 + 白色踢脚
  fillQuad(ctx, seg, 0, 1, top - 2.8, top, left ? '#eef2f7' : '#ffffff');
  fillQuad(ctx, seg, 0, 1, top - 2.8, top - 2.2, 'rgba(15, 23, 42, 0.22)');
  fillQuad(ctx, seg, 0, 1, top - 3.6, top - 2.8, left ? '#d92d20' : '#f04438');
  fillQuad(ctx, seg, 0, 1, bottom, bottom + 1.5, left ? '#dbe3ec' : '#f8fafc');
  fillQuad(ctx, seg, 0, 1, bottom + 1.5, bottom + 2.0, 'rgba(15, 23, 42, 0.22)');
}

function drawHoardingFence(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy } = layout.geo;
  drawFenceShadow(ctx, layout, 9);
  for (const seg of layout.segments) drawHoardingSegment(ctx, layout, seg);

  // 中心钢立柱（压在板面前）
  const w = 4.4;
  const h = 18.2;
  ctx.fillStyle = '#c3ccd6';
  ctx.fillRect(cx - w / 2, cy - h, w / 2, h);
  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(cx, cy - h, w / 2, h);
  ctx.fillStyle = 'rgba(71, 85, 105, 0.55)';
  ctx.fillRect(cx - w / 2, cy - h, 0.6, h);
  ctx.fillRect(cx + w / 2 - 0.6, cy - h, 0.6, h);
  // 柱脚警示色与底板
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(cx - w / 2, cy - 4.2, w / 2, 2.2);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(cx, cy - 4.2, w / 2, 2.2);
  ctx.fillStyle = '#8e9aa8';
  ctx.fillRect(cx - w / 2 - 1.2, cy - 2, w + 2.4, 2.2);
  ellipse(ctx, cx, cy + 0.2, 4.2, 1.8, 'rgba(15, 23, 42, 0.22)');
}

// ============================================================================
// 材质十二：汉白玉栏杆
// ============================================================================

function drawBalustradeArm(ctx: CanvasRenderingContext2D, layout: FenceLayout, arm: FenceArm): void {
  const { cx, cy, detail } = layout.geo;
  const { left } = arm;
  // 地栿（底栏）
  armLine(ctx, cx, cy, arm, 2.4, 2.3, left ? '#cfcbc3' : '#efebe3');
  armLine(ctx, cx, cy, arm, 3.1, 0.6, 'rgba(255, 255, 255, 0.45)');

  // 栏板望柱之间的宝瓶状栏柱（6 等分）
  for (let k = 1; k <= 6; k++) {
    const t = k / 6;
    const px = cx + (arm.ex - cx) * t;
    const py = cy + (arm.ey - cy) * t;
    ctx.fillStyle = left ? '#d9d5cd' : '#f7f4ee';
    ctx.fillRect(px - 1.1, py - 10, 2.2, 6.8);
    // 中部瓶腹
    ctx.beginPath();
    ctx.ellipse(px, py - 6.6, 1.55, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // 暗边
    ctx.fillStyle = 'rgba(90, 85, 75, 0.30)';
    ctx.fillRect(px + 0.7, py - 10, 0.45, 6.8);
  }

  // 寻杖扶手
  armLine(ctx, cx, cy, arm, 10.7, 2.6, left ? '#d2cec6' : '#f2eee7');
  armLine(ctx, cx, cy, arm, 11.6, 0.6, 'rgba(255, 255, 255, 0.65)');
  armLine(ctx, cx, cy, arm, 9.55, 0.65, 'rgba(90, 85, 75, 0.34)');
  if (detail) {
    // 扶手接头小凹槽
    const [jx, jy] = [arm.ex, arm.ey];
    ctx.fillStyle = 'rgba(90, 85, 75, 0.3)';
    ctx.fillRect(jx - 0.35, jy - 11.6, 0.7, 2.6);
  }
}

function drawBalustradeFence(ctx: CanvasRenderingContext2D, layout: FenceLayout): void {
  const { cx, cy, detail } = layout.geo;
  drawFenceShadow(ctx, layout, 5);
  for (const arm of layout.backArms) drawBalustradeArm(ctx, layout, arm);

  // 中心望柱
  const w = 5.6;
  const h = 15.6;
  ctx.fillStyle = '#b4b0a8';
  ctx.fillRect(cx - w / 2 - 1, cy - 2.2, w / 2 + 1, 2.4);
  ctx.fillStyle = '#d2cec6';
  ctx.fillRect(cx, cy - 2.2, w / 2 + 1, 2.4);
  ctx.fillStyle = '#d5d1c9';
  ctx.fillRect(cx - w / 2, cy - h, w / 2, h - 2);
  ctx.fillStyle = '#f3efe8';
  ctx.fillRect(cx, cy - h, w / 2, h - 2);
  if (detail) {
    ctx.fillStyle = 'rgba(90, 85, 75, 0.22)';
    ctx.fillRect(cx - w / 2, cy - h + 4.2, w, 0.6);
    ctx.fillRect(cx - w / 2, cy - h + 8.8, w, 0.6);
  }
  // 柱帽与莲苞柱头
  ctx.fillStyle = '#e6e2da';
  ctx.fillRect(cx - w / 2 - 0.9, cy - h - 1.8, w / 2 + 0.9, 2);
  ctx.fillStyle = '#fbf9f5';
  ctx.fillRect(cx, cy - h - 1.8, w / 2 + 0.9, 2);
  dot(ctx, cx, cy - h - 3.9, 2.1, '#dcd8d0');
  dot(ctx, cx + 0.6, cy - h - 4.5, 1.3, '#fbf9f5');
  dot(ctx, cx + 0.9, cy - h - 4.9, 0.5, 'rgba(255, 255, 255, 0.8)');

  for (const arm of layout.frontArms) drawBalustradeArm(ctx, layout, arm);
}

// ============================================================================
// 入口
// ============================================================================

export interface FenceDrawOptions {
  /** 是否绘制砖缝、铁丝网等精细纹理（默认开启；极小缩放可关闭以省性能） */
  detail?: boolean;
  /** 需要在大门/道闸柱基处截断的方向及收头比例（见 computeFenceGateClips） */
  gateClips?: FenceGateClips;
}

/**
 * 绘制一格围栏/围墙（含投影、柱墩与朝连接方向伸出的臂）。
 * @param screenX 该格等距菱形左上角（屏幕坐标）
 * @param screenY 该格等距菱形左上角（屏幕坐标）
 */
export function drawFenceTile(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  type: string,
  conn: FenceConnections,
  options: FenceDrawOptions = {}
): void {
  const kind = FENCE_KIND[type];
  if (!kind) return;

  const seed = Math.round(screenX * 13 + screenY * 7 + screenX * screenY * 0.01);
  const layout = buildLayout(screenX, screenY, conn, kind, seed, options.detail !== false);

  // 邻格是门道时，把伸向门的臂裁到门柱基座处（比例见 GATE_ARM_STOP）
  const clips = options.gateClips;
  const needsClip = !!clips && CONNECTION_DIRS.some(({ key }) => clips[key] !== undefined);
  if (needsClip) {
    ctx.save();
    const cx = screenX + HALF_W;
    const cy = screenY + HALF_H;
    const far = (HALF_W + HALF_H) * 8;
    for (const { key, vx, vy } of CONNECTION_DIRS) {
      const stopFactor = clips![key];
      if (stopFactor === undefined) continue;
      const ax = (vx - vy) * HALF_W;
      const ay = (vx + vy) * HALF_H;
      const len = Math.hypot(ax, ay);
      const ux = ax / len;
      const uy = ay / len;
      const nx = -uy;
      const ny = ux;
      const stop = len * stopFactor;
      // 保留截断线靠围栏一侧的半平面
      ctx.beginPath();
      ctx.moveTo(cx + ux * stop - nx * far, cy + uy * stop - ny * far);
      ctx.lineTo(cx + ux * (stop - far) - nx * far, cy + uy * (stop - far) - ny * far);
      ctx.lineTo(cx + ux * (stop - far) + nx * far, cy + uy * (stop - far) + ny * far);
      ctx.lineTo(cx + ux * stop + nx * far, cy + uy * stop + ny * far);
      ctx.closePath();
      ctx.clip();
    }
  }

  switch (kind) {
    case 'iron':
      drawIronFence(ctx, layout);
      break;
    case 'picket':
      drawPicketFence(ctx, layout);
      break;
    case 'rail':
      drawRailFence(ctx, layout);
      break;
    case 'bamboo':
      drawBambooFence(ctx, layout);
      break;
    case 'hedge':
      drawHedgeFence(ctx, layout);
      break;
    case 'brick':
      drawBrickWall(ctx, layout);
      break;
    case 'stone':
      drawStoneWall(ctx, layout);
      break;
    case 'plaster':
      drawPlasterWall(ctx, layout);
      break;
    case 'chainlink':
      drawChainLinkFence(ctx, layout);
      break;
    case 'glass':
      drawGlassFence(ctx, layout);
      break;
    case 'hoarding':
      drawHoardingFence(ctx, layout);
      break;
    case 'balustrade':
      drawBalustradeFence(ctx, layout);
      break;
  }

  if (needsClip) ctx.restore();
}
