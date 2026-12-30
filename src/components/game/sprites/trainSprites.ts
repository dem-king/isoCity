/**
 * 轨道车辆精灵：普速机车 / 客车 / 棚车 / 罐车 / 平板车 / 守车 / 高铁动车组
 *
 * 本地坐标系：+x 为列车前进方向，y 为车身横向（与 DIRECTION_META.angle 旋转约定一致）。
 * 视觉长度按 CARRIAGE_SPACING 对应的屏幕间距收紧，避免相邻车厢细节互相覆盖。
 */

import type { CarriageType } from '../types';
import { getSprite, drawSprite, shadeColor } from './spriteCache';

const INK = 'rgba(15, 23, 42, 0.7)';
const SPRITE_W = 26;
const SPRITE_H = 13;
/** 车体半宽（比旧版略宽，容纳轮胎/裙板等细节） */
const HALF_W = 2.95;

/** 机车车头灯本地 x 坐标（+x 为前进方向），供夜间灯光叠加层对齐 */
export const LOCOMOTIVE_LIGHT_X = 5.5;
/** 机车烟囱本地 x 坐标，供货车烟雾粒子起点对齐 */
export const LOCOMOTIVE_STACK_X = 3.9;

// ============================================================================
// 通用片段
// ============================================================================

function drawTrainShadow(ctx: CanvasRenderingContext2D, rx: number, ry: number): void {
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0.5, 1.2, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCouplers(ctx: CanvasRenderingContext2D, halfLen: number): void {
  ctx.fillStyle = '#1f2937';
  for (const x of [halfLen - 0.35, -halfLen - 0.15]) {
    ctx.beginPath();
    ctx.roundRect(x, -0.55, 0.5, 1.1, 0.2);
    ctx.fill();
  }
}

function drawBogies(ctx: CanvasRenderingContext2D, halfLen: number): void {
  const bx = Math.max(1.5, halfLen - 1.9);
  for (const x of [bx, -bx]) {
    for (const side of [-1, 1]) {
      const y = side > 0 ? HALF_W - 0.45 : -HALF_W - 0.85;
      ctx.fillStyle = '#141a21';
      ctx.beginPath();
      ctx.roundRect(x - 1.25, y, 2.5, 1.3, 0.55);
      ctx.fill();
      // 轴心高光（只画在露出车体的部分）
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      const hubY = side > 0 ? HALF_W + 0.35 : -HALF_W - 0.35;
      ctx.beginPath();
      ctx.arc(x - 0.55, hubY, 0.28, 0, Math.PI * 2);
      ctx.arc(x + 0.55, hubY, 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function createBodyGradient(
  ctx: CanvasRenderingContext2D,
  color: string,
  halfWidth: number
): CanvasGradient {
  const g = ctx.createLinearGradient(0, -halfWidth, 0, halfWidth);
  g.addColorStop(0, shadeColor(color, 0.26));
  g.addColorStop(0.44, color);
  g.addColorStop(1, shadeColor(color, -0.3));
  return g;
}

function createGlassGradient(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#d7e9f7');
  g.addColorStop(0.45, '#98b9d3');
  g.addColorStop(1, '#5f84a4');
  return g;
}

function drawGlassStreakAt(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  bottom: number
): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.moveTo(x + 0.85, top);
  ctx.lineTo(x + 2.2, top);
  ctx.lineTo(x - 0.3, bottom);
  ctx.lineTo(x - 1.65, bottom);
  ctx.closePath();
  ctx.fill();
}

// ============================================================================
// 普速机车
// ============================================================================

function paintLocomotive(ctx: CanvasRenderingContext2D, color: string): void {
  const HL = 6.4;
  drawTrainShadow(ctx, HL + 1.0, HALF_W + 1.5);
  drawCouplers(ctx, HL);
  drawBogies(ctx, HL);

  // 车体：尾部圆角、车头收窄成流线鼻
  ctx.fillStyle = createBodyGradient(ctx, color, HALF_W);
  ctx.beginPath();
  ctx.moveTo(-HL + 1.2, -HALF_W);
  ctx.lineTo(HL - 2.6, -HALF_W);
  ctx.quadraticCurveTo(HL - 1.3, -HALF_W, HL - 0.45, -HALF_W * 0.55);
  ctx.quadraticCurveTo(HL + 0.05, 0, HL - 0.45, HALF_W * 0.55);
  ctx.quadraticCurveTo(HL - 1.3, HALF_W, HL - 2.6, HALF_W);
  ctx.lineTo(-HL + 1.2, HALF_W);
  ctx.quadraticCurveTo(-HL, HALF_W, -HL, HALF_W - 1.2);
  ctx.lineTo(-HL, -HALF_W + 1.2);
  ctx.quadraticCurveTo(-HL, -HALF_W, -HL + 1.2, -HALF_W);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.52;
  ctx.stroke();

  // 长机罩顶面
  const hoodX0 = -HL + 3.35;
  const hoodX1 = HL - 2.9;
  const hoodHalf = HALF_W - 0.85;
  const hoodGradient = ctx.createLinearGradient(0, -hoodHalf, 0, hoodHalf);
  hoodGradient.addColorStop(0, shadeColor(color, 0.3));
  hoodGradient.addColorStop(1, shadeColor(color, -0.02));
  ctx.fillStyle = hoodGradient;
  ctx.beginPath();
  ctx.roundRect(hoodX0, -hoodHalf, hoodX1 - hoodX0, hoodHalf * 2, 0.75);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.4)';
  ctx.lineWidth = 0.36;
  ctx.stroke();

  // 机罩散热格栅
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.lineWidth = 0.38;
  ctx.beginPath();
  for (let x = hoodX0 + 0.75; x < hoodX1 - 0.4; x += 1.05) {
    ctx.moveTo(x, -hoodHalf + 0.5);
    ctx.lineTo(x, hoodHalf - 0.5);
  }
  ctx.stroke();

  // 驾驶室顶盖
  const cabX0 = -HL + 0.55;
  const cabW = 2.8;
  const cabHalf = HALF_W - 0.55;
  const cabGradient = ctx.createLinearGradient(0, -cabHalf, 0, cabHalf);
  cabGradient.addColorStop(0, shadeColor(color, 0.22));
  cabGradient.addColorStop(1, shadeColor(color, -0.08));
  ctx.fillStyle = cabGradient;
  ctx.beginPath();
  ctx.roundRect(cabX0, -cabHalf, cabW, cabHalf * 2, 0.75);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.4;
  ctx.stroke();
  // 驾驶室侧窗
  for (const side of [-1, 1]) {
    ctx.fillStyle = createGlassGradient(ctx, cabX0 + 0.4, -1, cabX0 + cabW - 0.4, 1);
    ctx.beginPath();
    ctx.roundRect(
      cabX0 + 0.45,
      side > 0 ? cabHalf - 1.05 : -cabHalf + 0.55,
      cabW - 0.9,
      0.5,
      0.2
    );
    ctx.fill();
  }

  // 车头防撞警示条（琥珀 / 深色相间）
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath();
  ctx.roundRect(HL - 2.85, -HALF_W + 0.55, 0.78, (HALF_W - 0.55) * 2, 0.18);
  ctx.fill();
  ctx.fillStyle = '#2b3440';
  for (let y = -HALF_W + 0.75; y < HALF_W - 0.9; y += 1.15) {
    ctx.beginPath();
    ctx.roundRect(HL - 2.79, y, 0.66, 0.5, 0.1);
    ctx.fill();
  }

  // 烟囱（与烟雾粒子起点对齐）
  ctx.fillStyle = '#2b333e';
  ctx.beginPath();
  ctx.roundRect(LOCOMOTIVE_STACK_X - 0.4, -0.78, 0.8, 1.56, 0.35);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 0.3;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.roundRect(LOCOMOTIVE_STACK_X - 0.25, -0.6, 0.22, 1.2, 0.11);
  ctx.fill();

  // 两侧扶手栏杆
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  ctx.moveTo(-HL + 1.4, HALF_W - 0.34);
  ctx.lineTo(hoodX1 + 0.5, HALF_W - 0.34);
  ctx.moveTo(-HL + 1.4, -HALF_W + 0.34);
  ctx.lineTo(hoodX1 + 0.5, -HALF_W + 0.34);
  ctx.stroke();
}

// ============================================================================
// 普速客车
// ============================================================================

function paintPassengerCar(ctx: CanvasRenderingContext2D, color: string): void {
  const HL = 4.7;
  drawTrainShadow(ctx, HL + 1.0, HALF_W + 1.4);
  drawCouplers(ctx, HL);
  drawBogies(ctx, HL);

  // 车身
  ctx.fillStyle = createBodyGradient(ctx, color, HALF_W);
  ctx.beginPath();
  ctx.roundRect(-HL, -HALF_W, HL * 2, HALF_W * 2, 1.25);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // 玻璃窗带
  const gRear = -HL + 0.85;
  const gFront = HL - 0.85;
  const gHalf = HALF_W - 0.55;
  ctx.fillStyle = createGlassGradient(ctx, gRear, -gHalf, gFront, gHalf);
  ctx.beginPath();
  ctx.roundRect(gRear, -gHalf, gFront - gRear, gHalf * 2, 1.0);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.38;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(gRear, -gHalf, gFront - gRear, gHalf * 2, 1.0);
  ctx.clip();
  drawGlassStreakAt(ctx, gRear + 0.9, -gHalf, gHalf);
  drawGlassStreakAt(ctx, gRear + 2.6, -gHalf, gHalf);
  ctx.restore();

  // 车顶
  const rRear = -HL + 1.35;
  const rFront = HL - 1.35;
  const rHalf = HALF_W - 1.42;
  const roofGradient = ctx.createLinearGradient(0, -rHalf, 0, rHalf);
  roofGradient.addColorStop(0, shadeColor(color, 0.24));
  roofGradient.addColorStop(1, shadeColor(color, -0.04));
  ctx.fillStyle = roofGradient;
  ctx.beginPath();
  ctx.roundRect(rRear, -rHalf, rFront - rRear, rHalf * 2, 0.85);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.38;
  ctx.stroke();

  // 顶面中线与两端通风器
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 0.32;
  ctx.beginPath();
  ctx.moveTo(rRear + 0.6, 0);
  ctx.lineTo(rFront - 0.6, 0);
  ctx.stroke();
  ctx.fillStyle = shadeColor(color, 0.32);
  for (const vx of [rRear + 0.55, rFront - 1.03]) {
    ctx.beginPath();
    ctx.roundRect(vx, -0.55, 0.48, 1.1, 0.2);
    ctx.fill();
  }

  // 侧窗立柱：把两侧玻璃带切成一排车窗
  ctx.fillStyle = shadeColor(color, -0.05);
  for (let x = rRear + 1.7; x < rFront - 0.9; x += 1.55) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(x - 0.21, side > 0 ? rHalf : -gHalf, 0.42, gHalf - rHalf, 0.1);
      ctx.fill();
    }
  }

  // 腰线高光
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 0.32;
  ctx.beginPath();
  ctx.moveTo(-HL + 0.75, HALF_W - 0.28);
  ctx.lineTo(HL - 0.75, HALF_W - 0.28);
  ctx.moveTo(-HL + 0.75, -HALF_W + 0.28);
  ctx.lineTo(HL - 0.75, -HALF_W + 0.28);
  ctx.stroke();
}

// ============================================================================
// 棚车（货车）
// ============================================================================

function paintBoxCar(ctx: CanvasRenderingContext2D, color: string): void {
  const HL = 4.9;
  drawTrainShadow(ctx, HL + 1.0, HALF_W + 1.4);
  drawCouplers(ctx, HL);
  drawBogies(ctx, HL);

  // 车身
  ctx.fillStyle = createBodyGradient(ctx, color, HALF_W);
  ctx.beginPath();
  ctx.roundRect(-HL, -HALF_W, HL * 2, HALF_W * 2, 0.9);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // 顶板（波纹板条）
  const roofHalf = HALF_W - 0.62;
  const roofGradient = ctx.createLinearGradient(0, -roofHalf, 0, roofHalf);
  roofGradient.addColorStop(0, shadeColor(color, 0.24));
  roofGradient.addColorStop(1, shadeColor(color, 0.02));
  ctx.fillStyle = roofGradient;
  ctx.beginPath();
  ctx.roundRect(-HL + 0.5, -roofHalf, HL * 2 - 1.0, roofHalf * 2, 0.5);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.38;
  ctx.stroke();

  ctx.strokeStyle = shadeColor(color, -0.26);
  ctx.lineWidth = 0.38;
  ctx.beginPath();
  for (let x = -HL + 1.35; x <= HL - 1.3; x += 1.0) {
    ctx.moveTo(x, -roofHalf + 0.35);
    ctx.lineTo(x, roofHalf - 0.35);
  }
  ctx.stroke();

  // 中部推拉门
  const doorHalf = HALF_W - 0.72;
  const doorGradient = ctx.createLinearGradient(0, -doorHalf, 0, doorHalf);
  doorGradient.addColorStop(0, shadeColor(color, 0.08));
  doorGradient.addColorStop(1, shadeColor(color, -0.18));
  ctx.fillStyle = doorGradient;
  ctx.beginPath();
  ctx.roundRect(-1.75, -doorHalf, 3.5, doorHalf * 2, 0.4);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.42;
  ctx.stroke();
  // 门缝与锁杆
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 0.34;
  ctx.beginPath();
  ctx.moveTo(-1.2, -doorHalf + 0.3);
  ctx.lineTo(-1.2, doorHalf - 0.3);
  ctx.moveTo(1.2, -doorHalf + 0.3);
  ctx.lineTo(1.2, doorHalf - 0.3);
  ctx.stroke();

  // 侧边底梁高光
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 0.32;
  ctx.beginPath();
  ctx.moveTo(-HL + 0.6, HALF_W - 0.26);
  ctx.lineTo(HL - 0.6, HALF_W - 0.26);
  ctx.moveTo(-HL + 0.6, -HALF_W + 0.26);
  ctx.lineTo(HL - 0.6, -HALF_W + 0.26);
  ctx.stroke();
}

// ============================================================================
// 罐车（货车）
// ============================================================================

function paintTankCar(ctx: CanvasRenderingContext2D, color: string): void {
  const HL = 4.9;
  drawTrainShadow(ctx, HL + 0.9, HALF_W + 1.6);
  drawCouplers(ctx, HL);

  // 底架
  ctx.fillStyle = '#2b333d';
  ctx.beginPath();
  ctx.roundRect(-HL + 0.15, -(HALF_W * 0.72), (HL - 0.15) * 2, HALF_W * 1.44, 0.7);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.4;
  ctx.stroke();

  drawBogies(ctx, HL);

  // 罐体
  const RT = HALF_W - 0.15;
  const tankGradient = ctx.createLinearGradient(0, -RT, 0, RT);
  tankGradient.addColorStop(0, shadeColor(color, 0.34));
  tankGradient.addColorStop(0.3, shadeColor(color, 0.1));
  tankGradient.addColorStop(0.72, color);
  tankGradient.addColorStop(1, shadeColor(color, -0.32));
  ctx.fillStyle = tankGradient;
  ctx.beginPath();
  ctx.roundRect(-HL + 0.25, -RT, (HL - 0.25) * 2, RT * 2, RT);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // 罐体高光条
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.roundRect(-HL + 1.15, -RT + 0.45, HL * 2 - 2.3, 0.55, 0.28);
  ctx.fill();

  // 加固箍带
  ctx.fillStyle = shadeColor(color, -0.3);
  for (const bx of [-HL * 0.38, HL * 0.38]) {
    ctx.beginPath();
    ctx.roundRect(bx - 0.26, -RT + 0.1, 0.52, RT * 2 - 0.2, 0.2);
    ctx.fill();
  }

  // 顶部人孔盖
  ctx.fillStyle = shadeColor(color, 0.22);
  ctx.beginPath();
  ctx.arc(0, 0, 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.36;
  ctx.stroke();
  ctx.fillStyle = shadeColor(color, 0.38);
  ctx.beginPath();
  ctx.arc(0, 0, 0.45, 0, Math.PI * 2);
  ctx.fill();
}

// ============================================================================
// 平板车（货车）
// ============================================================================

function paintFlatCar(ctx: CanvasRenderingContext2D, color: string): void {
  const HL = 4.9;
  drawTrainShadow(ctx, HL + 1.0, HALF_W + 1.4);
  drawCouplers(ctx, HL);
  drawBogies(ctx, HL);

  // 木质底板
  const deckHalf = HALF_W - 0.72;
  const deckGradient = ctx.createLinearGradient(0, -deckHalf, 0, deckHalf);
  deckGradient.addColorStop(0, '#c99c66');
  deckGradient.addColorStop(0.5, '#b18756');
  deckGradient.addColorStop(1, '#8d6a41');
  ctx.fillStyle = deckGradient;
  ctx.beginPath();
  ctx.roundRect(-HL + 0.15, -deckHalf, (HL - 0.15) * 2, deckHalf * 2, 0.45);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.45;
  ctx.stroke();
  // 木板缝
  ctx.strokeStyle = 'rgba(74, 52, 28, 0.4)';
  ctx.lineWidth = 0.32;
  ctx.beginPath();
  for (let x = -HL + 1.4; x < HL - 1.0; x += 1.25) {
    ctx.moveTo(x, -deckHalf + 0.25);
    ctx.lineTo(x, deckHalf - 0.25);
  }
  ctx.stroke();
  // 钢制侧梁
  ctx.fillStyle = '#55606d';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(
      -HL + 0.35,
      side > 0 ? deckHalf + 0.06 : -HALF_W + 0.08,
      HL * 2 - 0.7,
      0.42,
      0.18
    );
    ctx.fill();
  }

  // 货物：大木箱
  const crateGradient = ctx.createLinearGradient(0, -1.7, 0, 1.7);
  crateGradient.addColorStop(0, '#c08c52');
  crateGradient.addColorStop(1, '#7f5a30');
  ctx.fillStyle = crateGradient;
  ctx.beginPath();
  ctx.roundRect(-3.75, -1.75, 3.1, 3.5, 0.42);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(54, 36, 18, 0.55)';
  ctx.lineWidth = 0.38;
  ctx.beginPath();
  ctx.moveTo(-2.2, -1.75);
  ctx.lineTo(-2.2, 1.75);
  ctx.moveTo(-3.75, 0);
  ctx.lineTo(-0.65, 0);
  ctx.stroke();

  // 货物：彩色篷布箱
  const tarpGradient = ctx.createLinearGradient(0, -1.35, 0, 1.35);
  tarpGradient.addColorStop(0, shadeColor(color, 0.26));
  tarpGradient.addColorStop(1, shadeColor(color, -0.26));
  ctx.fillStyle = tarpGradient;
  ctx.beginPath();
  ctx.roundRect(-0.15, -1.4, 2.7, 2.8, 0.5);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 0.34;
  ctx.beginPath();
  ctx.moveTo(1.2, -1.4);
  ctx.lineTo(1.2, 1.4);
  ctx.stroke();

  // 端部小货箱
  ctx.fillStyle = '#8b949e';
  ctx.beginPath();
  ctx.roundRect(3.05, -1.05, 1.35, 2.1, 0.32);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.34;
  ctx.stroke();
}

// ============================================================================
// 守车
// ============================================================================

function paintCaboose(ctx: CanvasRenderingContext2D, color: string): void {
  const HL = 4.5;
  drawTrainShadow(ctx, HL + 1.0, HALF_W + 1.4);
  drawCouplers(ctx, HL);
  drawBogies(ctx, HL);

  // 尾端平台与扶手
  ctx.fillStyle = '#5a4632';
  ctx.beginPath();
  ctx.roundRect(-HL - 0.05, -(HALF_W - 0.75), 1.05, (HALF_W - 0.75) * 2, 0.3);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.34;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
  ctx.lineWidth = 0.32;
  ctx.beginPath();
  ctx.moveTo(-HL + 0.15, -(HALF_W - 1.15));
  ctx.lineTo(-HL + 0.15, HALF_W - 1.15);
  ctx.moveTo(-HL + 0.55, -(HALF_W - 1.15));
  ctx.lineTo(-HL + 0.55, HALF_W - 1.15);
  ctx.stroke();

  // 车身
  const bodyX0 = -HL + 0.85;
  const bodyW = HL * 2 - 1.0;
  ctx.fillStyle = createBodyGradient(ctx, color, HALF_W);
  ctx.beginPath();
  ctx.roundRect(bodyX0, -HALF_W, bodyW, HALF_W * 2, 1.0);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // 侧窗玻璃带
  const gHalf = HALF_W - 0.62;
  ctx.fillStyle = createGlassGradient(ctx, bodyX0 + 0.4, -gHalf, bodyX0 + bodyW - 0.4, gHalf);
  ctx.beginPath();
  ctx.roundRect(bodyX0 + 0.4, -gHalf, bodyW - 0.8, gHalf * 2, 0.85);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.35;
  ctx.stroke();

  // 瞭望塔（车顶凸起 + 两端观景窗）
  const cupX0 = -1.9;
  const cupX1 = 1.9;
  const cupHalf = HALF_W - 1.18;
  const cupGradient = ctx.createLinearGradient(0, -cupHalf, 0, cupHalf);
  cupGradient.addColorStop(0, shadeColor(color, 0.28));
  cupGradient.addColorStop(1, shadeColor(color, 0.02));
  ctx.fillStyle = cupGradient;
  ctx.beginPath();
  ctx.roundRect(cupX0, -cupHalf, cupX1 - cupX0, cupHalf * 2, 0.55);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.4;
  ctx.stroke();
  ctx.fillStyle = createGlassGradient(ctx, cupX0 + 0.15, -0.95, cupX0 + 0.95, 0.95);
  ctx.beginPath();
  ctx.roundRect(cupX0 + 0.15, -0.92, 0.72, 1.84, 0.28);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cupX1 - 0.87, -0.92, 0.72, 1.84, 0.28);
  ctx.fill();
  // 取暖炉小烟囱
  ctx.fillStyle = '#2b333e';
  ctx.beginPath();
  ctx.arc(2.55, 1.05, 0.42, 0, Math.PI * 2);
  ctx.fill();
}

// ============================================================================
// 高铁动车组（白色车体 + 涂装色带 + 蓝色车窗带）
// ============================================================================

function paintEmuCar(
  ctx: CanvasRenderingContext2D,
  livery: string,
  mode: 'nose' | 'coach' | 'pantograph'
): void {
  const isNose = mode === 'nose';
  const HL = isNose ? 5.7 : 5.0;
  drawTrainShadow(ctx, HL + 0.9, HALF_W + 1.35);
  drawCouplers(ctx, HL);
  drawBogies(ctx, HL);

  // 白色车体
  const bodyGradient = ctx.createLinearGradient(0, -HALF_W, 0, HALF_W);
  bodyGradient.addColorStop(0, '#ffffff');
  bodyGradient.addColorStop(0.45, '#eef2f6');
  bodyGradient.addColorStop(1, '#bcc7d3');
  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  if (isNose) {
    ctx.moveTo(-HL + 1.0, -HALF_W);
    ctx.lineTo(HL - 2.3, -HALF_W);
    ctx.quadraticCurveTo(HL - 1.05, -HALF_W * 0.94, HL - 0.2, -HALF_W * 0.4);
    ctx.quadraticCurveTo(HL + 0.08, 0, HL - 0.2, HALF_W * 0.4);
    ctx.quadraticCurveTo(HL - 1.05, HALF_W * 0.94, HL - 2.3, HALF_W);
    ctx.lineTo(-HL + 1.0, HALF_W);
    ctx.quadraticCurveTo(-HL, HALF_W, -HL, HALF_W - 1.0);
    ctx.lineTo(-HL, -HALF_W + 1.0);
    ctx.quadraticCurveTo(-HL, -HALF_W, -HL + 1.0, -HALF_W);
  } else {
    ctx.roundRect(-HL, -HALF_W, HL * 2, HALF_W * 2, 1.1);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // 两侧涂装色带
  const stripeHalf = HALF_W - 0.82;
  const stripeStart = -HL + 0.6;
  const stripeEnd = isNose ? HL - 2.45 : HL - 0.55;
  ctx.fillStyle = livery;
  ctx.beginPath();
  ctx.roundRect(stripeStart, stripeHalf - 0.28, stripeEnd - stripeStart, 0.56, 0.24);
  ctx.roundRect(stripeStart, -stripeHalf - 0.28, stripeEnd - stripeStart, 0.56, 0.24);
  ctx.fill();

  // 蓝色车窗带
  const gRear = -HL + 0.95;
  const gFront = isNose ? HL - 2.75 : HL - 0.85;
  const gHalf = HALF_W - 1.28;
  const glassGrad = ctx.createLinearGradient(gRear, -gHalf, gFront, gHalf);
  glassGrad.addColorStop(0, '#5b88b3');
  glassGrad.addColorStop(0.5, '#2f5c88');
  glassGrad.addColorStop(1, '#1c3c5e');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.roundRect(gRear, -gHalf, gFront - gRear, gHalf * 2, 0.7);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.34;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(gRear, -gHalf, gFront - gRear, gHalf * 2, 0.7);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(gRear + 1.4, -gHalf);
  ctx.lineTo(gRear + 2.7, -gHalf);
  ctx.lineTo(gRear + 0.2, gHalf);
  ctx.lineTo(gRear - 1.1, gHalf);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 车顶灰带 + 设备箱
  const rRear = -HL + 0.95;
  const rFront = isNose ? HL - 4.0 : HL - 0.95;
  const rHalf = HALF_W - 1.72;
  if (rFront - rRear > 0.6) {
    const roofGrad = ctx.createLinearGradient(0, -rHalf, 0, rHalf);
    roofGrad.addColorStop(0, '#e2e7ed');
    roofGrad.addColorStop(1, '#aeb9c5');
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.roundRect(rRear, -rHalf, rFront - rRear, rHalf * 2, 0.55);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.34;
    ctx.stroke();
    ctx.fillStyle = '#8d99a7';
    const eqW = Math.min(1.6, (rFront - rRear) * 0.35);
    ctx.beginPath();
    ctx.roundRect(rRear + 0.45, -rHalf + 0.28, eqW, (rHalf - 0.28) * 2, 0.26);
    ctx.fill();
  }

  if (isNose) {
    // 驾驶舱风挡
    const cockpitGrad = ctx.createLinearGradient(HL - 2.5, -1.4, HL - 1.1, 1.4);
    cockpitGrad.addColorStop(0, '#5b88b3');
    cockpitGrad.addColorStop(1, '#1c3c5e');
    ctx.fillStyle = cockpitGrad;
    ctx.beginPath();
    ctx.ellipse(HL - 1.85, 0, 0.95, HALF_W * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.36;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.ellipse(HL - 2.05, -0.55, 0.28, 0.5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // 头灯
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#fff3bf';
      ctx.beginPath();
      ctx.arc(HL - 0.75, side * 1.15, 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.26;
      ctx.stroke();
    }
  }

  if (mode === 'pantograph') {
    // 车顶受电弓（菱形弓架 + 弓头）
    const px = 0.4;
    ctx.strokeStyle = '#39485a';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(px - 1.35, -rHalf + 0.35);
    ctx.lineTo(px, 0);
    ctx.lineTo(px - 1.35, rHalf - 0.35);
    ctx.moveTo(px + 1.35, -rHalf + 0.35);
    ctx.lineTo(px, 0);
    ctx.lineTo(px + 1.35, rHalf - 0.35);
    ctx.moveTo(px - 0.95, 0);
    ctx.lineTo(px + 0.95, 0);
    ctx.stroke();
    ctx.strokeStyle = '#556577';
    ctx.lineWidth = 0.62;
    ctx.beginPath();
    ctx.moveTo(px - 0.35, -rHalf + 0.45);
    ctx.lineTo(px + 0.35, rHalf - 0.35);
    ctx.stroke();
  }
}

// ============================================================================
// 对外接口
// ============================================================================

export function drawTrainCarSprite(
  ctx: CanvasRenderingContext2D,
  type: CarriageType,
  color: string
): void {
  const sprite = getSprite(`train|${type}|${color}`, SPRITE_W, SPRITE_H, (c) => {
    switch (type) {
      case 'locomotive':
        paintLocomotive(c, color);
        break;
      case 'passenger':
        paintPassengerCar(c, color);
        break;
      case 'freight_box':
        paintBoxCar(c, color);
        break;
      case 'freight_tank':
        paintTankCar(c, color);
        break;
      case 'freight_flat':
        paintFlatCar(c, color);
        break;
      case 'caboose':
        paintCaboose(c, color);
        break;
      case 'emu_nose':
        paintEmuCar(c, color, 'nose');
        break;
      case 'emu_pantograph':
        paintEmuCar(c, color, 'pantograph');
        break;
      case 'emu_coach':
      default:
        paintEmuCar(c, color, 'coach');
        break;
    }
  });
  drawSprite(ctx, sprite);
}

function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

/**
 * 机车车头灯叠加层：夜间绘制多层光晕与前照光束（带按车 id 的随机变化），
 * 白天仅仅是一盏小黄灯。调用方已完成 translate + rotate + 缩放。
 */
export function drawLocomotiveHeadlight(
  ctx: CanvasRenderingContext2D,
  visualHour: number,
  trainId: number,
  isMobile: boolean
): void {
  const isNight = visualHour >= 20 || visualHour < 5;
  const lx = LOCOMOTIVE_LIGHT_X;

  if (!isNight) {
    ctx.fillStyle = '#fff3bf';
    ctx.beginPath();
    ctx.arc(lx, 0, 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 0.28;
    ctx.stroke();
    return;
  }

  const glowMultiplier = 0.75 + seededRandom(trainId) * 0.5;
  const beamLengthMultiplier = 0.85 + seededRandom(trainId * 2) * 0.5;
  const beamWidthMultiplier = 0.75 + seededRandom(trainId * 3) * 0.45;
  const opacityMultiplier = 0.45 + seededRandom(trainId * 4) * 0.25;

  ctx.save();
  if (isMobile) {
    // 移动端：跳过昂贵的 shadowBlur，用两层亮斑替代
    ctx.fillStyle = '#ffffcc';
    ctx.beginPath();
    ctx.arc(lx, 0, 1.4 * glowMultiplier, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lx, 0, 0.7 * glowMultiplier, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // 多层光晕
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 30 * glowMultiplier;
  ctx.fillStyle = '#ffffcc';
  ctx.beginPath();
  ctx.arc(lx, 0, 1.0 * glowMultiplier, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 22 * glowMultiplier;
  ctx.fillStyle = '#ffffaa';
  ctx.beginPath();
  ctx.arc(lx, 0, 0.78 * glowMultiplier, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 12 * glowMultiplier;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(lx, 0, 0.55 * glowMultiplier, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(lx, 0, 0.34 * glowMultiplier, 0, Math.PI * 2);
  ctx.fill();

  // 前照光束
  ctx.globalAlpha = 0.5 * opacityMultiplier;
  ctx.fillStyle = '#ffffcc';
  ctx.beginPath();
  ctx.moveTo(lx, -0.75 * beamWidthMultiplier);
  ctx.lineTo(lx + 12 * beamLengthMultiplier, -2.4 * beamWidthMultiplier);
  ctx.lineTo(lx + 12 * beamLengthMultiplier, 2.4 * beamWidthMultiplier);
  ctx.lineTo(lx, 0.75 * beamWidthMultiplier);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 0.3 * opacityMultiplier;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(lx, -0.45 * beamWidthMultiplier);
  ctx.lineTo(lx + 9.2 * beamLengthMultiplier, -1.5 * beamWidthMultiplier);
  ctx.lineTo(lx + 9.2 * beamLengthMultiplier, 1.5 * beamWidthMultiplier);
  ctx.lineTo(lx, 0.45 * beamWidthMultiplier);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.restore();
}
