/**
 * 车辆精灵：小汽车 / 公交 / 警车 / 消防车 / 自行车 / 电动车
 *
 * 所有精灵都在本地坐标系预渲染：+x 为车头方向、y 为车身横向，
 * 与 DIRECTION_META.angle 的旋转约定保持一致，调用方 translate + rotate 后直接绘制。
 * 画风对齐建筑贴图：深色描边 + 双色调明暗 + 玻璃反光 + 烘焙投影。
 */

import type { EmergencyVehicleType } from '../types';
import { getSprite, drawSprite, shadeColor, withAlpha, type CachedSprite } from './spriteCache';

const INK = 'rgba(15, 23, 42, 0.72)';
const GLASS_LIGHT = '#d3e5f4';
const GLASS_MID = '#98b9d3';
const GLASS_DARK = '#5f84a4';

// ============================================================================
// 通用绘制片段
// ============================================================================

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  offsetY: number,
  rx: number,
  ry: number
): void {
  ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
  ctx.beginPath();
  ctx.ellipse(offsetX, offsetY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 四个车轮：位于车身下层，仅从车身两侧露出轮胎 */
function drawWheels(
  ctx: CanvasRenderingContext2D,
  wheelXs: number[],
  halfWidth: number,
  wheelW: number,
  wheelH: number,
  protrude: number
): void {
  for (const wx of wheelXs) {
    for (const side of [-1, 1]) {
      const y = side > 0
        ? halfWidth - (wheelH - protrude)
        : -halfWidth - protrude;
      ctx.fillStyle = '#141920';
      ctx.beginPath();
      ctx.roundRect(wx - wheelW / 2, y, wheelW, wheelH, wheelH * 0.45);
      ctx.fill();
    }
  }
}

function createGlassGradient(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, GLASS_LIGHT);
  g.addColorStop(0.45, GLASS_MID);
  g.addColorStop(1, GLASS_DARK);
  return g;
}

/** 玻璃上的斜向反光条（调用前需已 clip 到玻璃区域） */
function drawGlassStreak(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  bottom: number
): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.beginPath();
  ctx.moveTo(x + 0.9, top);
  ctx.lineTo(x + 2.6, top);
  ctx.lineTo(x - 0.4, bottom);
  ctx.lineTo(x - 2.1, bottom);
  ctx.closePath();
  ctx.fill();
}

/** 车体垂直方向明暗渐变（上亮下暗，模拟受光面） */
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

/** 车头大灯与车尾灯（左右对称） */
function drawVehicleLights(
  ctx: CanvasRenderingContext2D,
  halfLength: number,
  halfWidth: number,
  quarterOffset: number
): void {
  const q = quarterOffset;
  for (const side of [-1, 1]) {
    // 前大灯（暖白）
    ctx.fillStyle = '#fff6cf';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.roundRect(
      halfLength - q,
      side > 0 ? halfWidth - 1.5 : -halfWidth + 0.56,
      0.95,
      0.94,
      0.32
    );
    ctx.fill();
    ctx.stroke();
    // 尾灯（红）
    ctx.fillStyle = '#e0474c';
    ctx.beginPath();
    ctx.roundRect(
      -halfLength + 0.14,
      side > 0 ? halfWidth - 1.42 : -halfWidth + 0.58,
      0.64,
      0.84,
      0.26
    );
    ctx.fill();
  }
}

// ============================================================================
// 小汽车（行驶车辆与停车场共用）
// ============================================================================

interface CarStyleSpec {
  length: number;
  width: number;
  radius: number;
  /** 座舱（玻璃区域）后/前边界（本地 x 坐标） */
  cabinRear: number;
  cabinFront: number;
  /** 车顶相对座舱的前后内缩量 */
  roofInsetRear: number;
  roofInsetFront: number;
  rails?: boolean;
}

const CAR_STYLE_SPECS: CarStyleSpec[] = [
  {
    // 三厢轿车
    length: 13.6, width: 5.9, radius: 1.5,
    cabinRear: -3.5, cabinFront: 1.7,
    roofInsetRear: 1.1, roofInsetFront: 1.7,
  },
  {
    // 两厢小车
    length: 12.4, width: 5.7, radius: 1.5,
    cabinRear: -4.6, cabinFront: 1.5,
    roofInsetRear: 0.9, roofInsetFront: 1.6,
  },
  {
    // SUV
    length: 14.0, width: 6.4, radius: 1.3,
    cabinRear: -4.5, cabinFront: 1.8,
    roofInsetRear: 1.0, roofInsetFront: 1.7,
    rails: true,
  },
  {
    // 厢式车
    length: 14.4, width: 6.3, radius: 1.1,
    cabinRear: -5.6, cabinFront: 3.0,
    roofInsetRear: 0.7, roofInsetFront: 1.5,
  },
];

const CAR_SPRITE_WIDTH = 21;
const CAR_SPRITE_HEIGHT = 13;

function carStyleIndex(seed: number): number {
  const n = Math.abs(Math.round(seed));
  return n % CAR_STYLE_SPECS.length;
}

function paintCar(ctx: CanvasRenderingContext2D, color: string, spec: CarStyleSpec): void {
  const BL = spec.length;
  const BW = spec.width;
  const half = BW / 2;

  // 1) 地面投影
  drawGroundShadow(ctx, 0.5, 1.15, BL * 0.56, half + 1.4);

  // 2) 车轮（压在车身下方，仅两侧露出）
  drawWheels(ctx, [BL * 0.29, -BL * 0.3], half, 2.7, 1.45, 0.85);

  // 3) 车身主体
  ctx.fillStyle = createBodyGradient(ctx, color, half);
  ctx.beginPath();
  ctx.roundRect(-BL / 2, -half, BL, BW, spec.radius);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.55;
  ctx.stroke();

  // 顶侧高光条
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 0.42;
  ctx.beginPath();
  ctx.moveTo(-BL / 2 + 1.3, -half + 0.34);
  ctx.lineTo(BL / 2 - 1.3, -half + 0.34);
  ctx.stroke();

  // 4) 引擎盖 / 后备箱受光面
  const hoodStart = spec.cabinFront + 0.55;
  const hoodEnd = BL / 2 - 0.7;
  if (hoodEnd - hoodStart > 0.9) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
    ctx.beginPath();
    ctx.roundRect(hoodStart, -(half - 0.62), hoodEnd - hoodStart, (half - 0.62) * 2, 0.85);
    ctx.fill();
  }
  const trunkStart = -BL / 2 + 0.6;
  const trunkEnd = spec.cabinRear - 0.55;
  if (trunkEnd - trunkStart > 0.9) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.roundRect(trunkStart, -(half - 0.62), trunkEnd - trunkStart, (half - 0.62) * 2, 0.85);
    ctx.fill();
  }

  // 5) 玻璃座舱（挡风玻璃 / 侧窗 / 后窗）
  const glassRear = spec.cabinRear - 0.15;
  const glassFront = spec.cabinFront + 0.35;
  const glassW = glassFront - glassRear;
  const glassHalf = half - 0.5;
  ctx.fillStyle = createGlassGradient(ctx, glassRear, -glassHalf, glassFront, glassHalf);
  ctx.beginPath();
  ctx.roundRect(glassRear, -glassHalf, glassW, glassHalf * 2, 1.2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.42;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(glassRear, -glassHalf, glassW, glassHalf * 2, 1.2);
  ctx.clip();
  drawGlassStreak(ctx, glassRear + 0.6, -glassHalf, glassHalf);
  ctx.restore();

  // 6) 车顶（覆盖玻璃中部，四周留出的玻璃即各向车窗）
  const roofRear = spec.cabinRear + spec.roofInsetRear;
  const roofFront = spec.cabinFront - spec.roofInsetFront;
  const roofHalf = glassHalf - 0.72;
  if (roofFront - roofRear > 0.5) {
    const roofGradient = ctx.createLinearGradient(0, -roofHalf, 0, roofHalf);
    roofGradient.addColorStop(0, shadeColor(color, 0.22));
    roofGradient.addColorStop(1, shadeColor(color, -0.1));
    ctx.fillStyle = roofGradient;
    ctx.beginPath();
    ctx.roundRect(roofRear, -roofHalf, roofFront - roofRear, roofHalf * 2, 0.8);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.38;
    ctx.stroke();

    if (spec.rails) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 0.36;
      const railY = roofHalf - 0.38;
      ctx.beginPath();
      ctx.moveTo(roofRear + 0.55, -railY);
      ctx.lineTo(roofFront - 0.55, -railY);
      ctx.moveTo(roofRear + 0.55, railY);
      ctx.lineTo(roofFront - 0.55, railY);
      ctx.stroke();
    }
  }

  // 7) 后视镜
  for (const side of [-1, 1]) {
    ctx.fillStyle = shadeColor(color, -0.34);
    ctx.beginPath();
    ctx.roundRect(spec.cabinFront + 0.15, side > 0 ? half + 0.08 : -half - 0.78, 1.05, 0.7, 0.3);
    ctx.fill();
  }

  // 8) 车灯
  drawVehicleLights(ctx, BL / 2, half, 1.05);
}

export function drawCarSprite(
  ctx: CanvasRenderingContext2D,
  color: string,
  styleSeed: number
): void {
  const styleIdx = carStyleIndex(styleSeed);
  const sprite = getSprite(`car|${styleIdx}|${color}`, CAR_SPRITE_WIDTH, CAR_SPRITE_HEIGHT, (c) =>
    paintCar(c, color, CAR_STYLE_SPECS[styleIdx])
  );
  drawSprite(ctx, sprite);
}

// ============================================================================
// 公交车
// ============================================================================

function paintBus(ctx: CanvasRenderingContext2D, color: string): void {
  const HL = 13.2;
  const HW = 4.5;

  // 投影与车轮
  drawGroundShadow(ctx, 0.6, 1.5, HL * 1.07, HW + 2.1);
  drawWheels(ctx, [HL * 0.58, -HL * 0.56], HW, 3.1, 1.7, 0.95);

  // 车身
  ctx.fillStyle = createBodyGradient(ctx, color, HW);
  ctx.beginPath();
  ctx.roundRect(-HL, -HW, HL * 2, HW * 2, 1.9);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.62;
  ctx.stroke();

  // 玻璃窗带（绕座舱一圈）
  const glassRear = -HL + 0.75;
  const glassFront = HL - 0.85;
  const glassHalf = HW - 0.52;
  ctx.fillStyle = createGlassGradient(ctx, glassRear, -glassHalf, glassFront, glassHalf);
  ctx.beginPath();
  ctx.roundRect(glassRear, -glassHalf, glassFront - glassRear, glassHalf * 2, 1.3);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.42;
  ctx.stroke();

  // 玻璃反光
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(glassRear, -glassHalf, glassFront - glassRear, glassHalf * 2, 1.3);
  ctx.clip();
  drawGlassStreak(ctx, glassRear + 1.2, -glassHalf, glassHalf);
  drawGlassStreak(ctx, glassFront - 2.2, -glassHalf, glassHalf);
  ctx.restore();

  // 车顶（压在玻璃中部，两侧露出侧窗带，前后露出挡风/后窗）
  const roofRear = -HL + 1.2;
  const roofFront = HL - 2.55;
  const roofHalf = glassHalf - 0.95;
  const roofGradient = ctx.createLinearGradient(0, -roofHalf, 0, roofHalf);
  roofGradient.addColorStop(0, shadeColor(color, 0.22));
  roofGradient.addColorStop(1, shadeColor(color, -0.06));
  ctx.fillStyle = roofGradient;
  ctx.beginPath();
  ctx.roundRect(roofRear, -roofHalf, roofFront - roofRear, roofHalf * 2, 1.15);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.44;
  ctx.stroke();

  // 侧窗立柱（把两侧玻璃带分隔成一排车窗）
  ctx.fillStyle = shadeColor(color, -0.06);
  for (let x = roofRear + 1.2; x < roofFront - 0.4; x += 2.35) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(
        x - 0.26,
        side > 0 ? roofHalf : -glassHalf,
        0.52,
        glassHalf - roofHalf,
        0.12
      );
      ctx.fill();
    }
  }

  // 车顶空调机组
  ctx.fillStyle = '#e9edf2';
  ctx.beginPath();
  ctx.roundRect(-2.4, -roofHalf + 0.55, 4.9, (roofHalf - 0.55) * 2, 0.7);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.36;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
  ctx.lineWidth = 0.36;
  ctx.beginPath();
  ctx.moveTo(-1.7, -0.55);
  ctx.lineTo(1.5, -0.55);
  ctx.moveTo(-1.7, 0);
  ctx.lineTo(1.5, 0);
  ctx.moveTo(-1.7, 0.55);
  ctx.lineTo(1.5, 0.55);
  ctx.stroke();

  // 车头线路牌（黑底琥珀字）
  ctx.fillStyle = '#141b24';
  ctx.beginPath();
  ctx.roundRect(roofFront - 0.4, -1.75, 1.85, 3.5, 0.45);
  ctx.fill();
  ctx.fillStyle = '#f5b83d';
  ctx.beginPath();
  ctx.roundRect(roofFront + 0.02, -1.05, 1.0, 0.52, 0.2);
  ctx.roundRect(roofFront + 0.02, 0.45, 0.7, 0.52, 0.2);
  ctx.fill();

  // 后视镜
  for (const side of [-1, 1]) {
    ctx.fillStyle = shadeColor(color, -0.36);
    ctx.beginPath();
    ctx.roundRect(HL - 2.85, side > 0 ? HW + 0.06 : -HW - 0.72, 0.95, 0.66, 0.28);
    ctx.fill();
  }

  // 车灯
  drawVehicleLights(ctx, HL, HW, 1.02);
}

export function drawBusSprite(ctx: CanvasRenderingContext2D, color: string): void {
  const sprite = getSprite(`bus|${color}`, 34, 18, (c) => paintBus(c, color));
  drawSprite(ctx, sprite);
}

// ============================================================================
// 警车与消防车
// ============================================================================

interface EmergencySpec {
  width: number;
  height: number;
  lamps: { x: number; y: number; color: string }[];
}

const EMERGENCY_SPECS: Record<EmergencyVehicleType, EmergencySpec> = {
  police_car: {
    width: 21,
    height: 13,
    lamps: [
      { x: -1.3, y: -1.05, color: '#ff3b3b' },
      { x: -1.3, y: 1.05, color: '#3b82ff' },
    ],
  },
  fire_truck: {
    width: 28,
    height: 16,
    lamps: [
      { x: 5.82, y: -1.12, color: '#ff3b3b' },
      { x: 5.82, y: 1.12, color: '#ff6a3b' },
    ],
  },
  ambulance: {
    width: 24,
    height: 14,
    lamps: [
      { x: 3.6, y: -1.05, color: '#ff3b3b' },
      { x: 3.6, y: 1.05, color: '#ff9f3b' },
    ],
  },
};

function paintPoliceCar(ctx: CanvasRenderingContext2D): void {
  const BL = 13.6;
  const half = 5.9 / 2;
  const bodyColor = '#eef2f5';

  drawGroundShadow(ctx, 0.5, 1.15, BL * 0.56, half + 1.4);
  drawWheels(ctx, [BL * 0.29, -BL * 0.3], half, 2.7, 1.45, 0.85);

  // 白色车身
  ctx.fillStyle = createBodyGradient(ctx, bodyColor, half);
  ctx.beginPath();
  ctx.roundRect(-BL / 2, -half, BL, 5.9, 1.5);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.55;
  ctx.stroke();

  // 警用蓝色侧条与引擎盖条纹
  ctx.fillStyle = '#1e4f9c';
  ctx.beginPath();
  ctx.roundRect(-BL / 2 + 0.9, half - 0.92, BL - 3.4, 0.62, 0.28);
  ctx.roundRect(-BL / 2 + 0.9, -half + 0.3, BL - 3.4, 0.62, 0.28);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(2.5, -0.72, BL / 2 - 0.75 - 2.5, 1.44, 0.3);
  ctx.fill();

  // 玻璃座舱
  const glassRear = -3.65;
  const glassFront = 2.05;
  const glassHalf = half - 0.5;
  ctx.fillStyle = createGlassGradient(ctx, glassRear, -glassHalf, glassFront, glassHalf);
  ctx.beginPath();
  ctx.roundRect(glassRear, -glassHalf, glassFront - glassRear, glassHalf * 2, 1.2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.42;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(glassRear, -glassHalf, glassFront - glassRear, glassHalf * 2, 1.2);
  ctx.clip();
  drawGlassStreak(ctx, glassRear + 0.8, -glassHalf, glassHalf);
  ctx.restore();

  // 白色车顶
  const roofRear = -2.4;
  const roofFront = 0.0;
  const roofHalf = glassHalf - 0.72;
  const roofGradient = ctx.createLinearGradient(0, -roofHalf, 0, roofHalf);
  roofGradient.addColorStop(0, '#ffffff');
  roofGradient.addColorStop(1, '#cfd6dd');
  ctx.fillStyle = roofGradient;
  ctx.beginPath();
  ctx.roundRect(roofRear, -roofHalf, roofFront - roofRear, roofHalf * 2, 0.8);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.38;
  ctx.stroke();

  // 车顶警灯条（灯罩静态绘制，闪烁光晕由 drawEmergencyVehicleSprite 动态叠加）
  ctx.fillStyle = '#1b2430';
  ctx.beginPath();
  ctx.roundRect(-1.82, -2.25, 1.02, 4.5, 0.5);
  ctx.fill();
  ctx.fillStyle = '#b22c2c';
  ctx.beginPath();
  ctx.roundRect(-1.66, -2.0, 0.7, 1.82, 0.3);
  ctx.fill();
  ctx.fillStyle = '#2556c2';
  ctx.beginPath();
  ctx.roundRect(-1.66, 0.18, 0.7, 1.82, 0.3);
  ctx.fill();

  // 后视镜
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2f3844';
    ctx.beginPath();
    ctx.roundRect(1.85, side > 0 ? half + 0.08 : -half - 0.78, 1.05, 0.7, 0.3);
    ctx.fill();
  }

  // 前防撞杠
  ctx.fillStyle = '#212a35';
  ctx.beginPath();
  ctx.roundRect(BL / 2 - 0.06, -1.95, 0.52, 3.9, 0.22);
  ctx.fill();

  drawVehicleLights(ctx, BL / 2, half, 1.05);
}

/**
 * 厢式配送货车精灵（货运演出：仓库 → 商业/工业）。
 * 调用方已完成 translate + rotate（车头朝 +x）。
 */
export function drawTruckSprite(ctx: CanvasRenderingContext2D, color: string): void {
  const BL = 12.4;
  const half = 3.0;

  drawGroundShadow(ctx, 0.5, 1.15, BL * 0.55, half + 1.3);
  drawWheels(ctx, [BL * 0.32, -BL * 0.3], half, 2.5, 1.4, 0.8);

  // 货箱（后 2/3）
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-BL / 2, -half + 0.15, BL * 0.62, (half - 0.15) * 2, 0.7);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.5;
  ctx.stroke();
  // 货箱门缝
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  ctx.moveTo(-BL / 2 + BL * 0.2, -half + 0.5);
  ctx.lineTo(-BL / 2 + BL * 0.2, half - 0.5);
  ctx.stroke();

  // 驾驶室（前 1/3）
  ctx.fillStyle = '#e8ecf1';
  ctx.beginPath();
  ctx.roundRect(-BL / 2 + BL * 0.64, -half + 0.3, BL * 0.33, (half - 0.3) * 2, 0.85);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // 挡风玻璃
  const glassX = -BL / 2 + BL * 0.78;
  ctx.fillStyle = createGlassGradient(ctx, glassX, -half + 0.55, glassX + 1.1, half - 0.55);
  ctx.beginPath();
  ctx.roundRect(glassX, -half + 0.55, 1.15, (half - 0.55) * 2, 0.45);
  ctx.fill();

  // 车灯
  drawVehicleLights(ctx, BL / 2, half, 0.9);
}

function paintAmbulance(ctx: CanvasRenderingContext2D): void {
  const BL = 15.6;
  const half = 3.1;
  const bodyColor = '#f4f6f8';

  drawGroundShadow(ctx, 0.5, 1.25, BL * 0.56, half + 1.7);
  drawWheels(ctx, [BL * 0.28, -BL * 0.22], half, 2.8, 1.55, 0.9);

  // 白色厢式车身
  ctx.fillStyle = createBodyGradient(ctx, bodyColor, half);
  ctx.beginPath();
  ctx.roundRect(-BL / 2, -half, BL, half * 2, 1.05);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.55;
  ctx.stroke();

  // 红色腰线（急救涂装）
  ctx.fillStyle = '#d63a2e';
  ctx.beginPath();
  ctx.roundRect(-BL / 2 + 0.6, half - 1.0, BL - 3.0, 0.62, 0.26);
  ctx.roundRect(-BL / 2 + 0.6, -half + 0.4, BL - 3.0, 0.62, 0.26);
  ctx.fill();

  // 后部医疗舱顶盖 + 红十字
  const boxRear = -BL / 2 + 0.65;
  const boxFront = 2.5;
  ctx.fillStyle = createBodyGradient(ctx, shadeColor(bodyColor, 0.14), half - 0.68);
  ctx.beginPath();
  ctx.roundRect(boxRear, -(half - 0.68), boxFront - boxRear, (half - 0.68) * 2, 0.85);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.4;
  ctx.stroke();
  ctx.fillStyle = '#d63a2e';
  ctx.beginPath();
  ctx.roundRect(-1.05, -1.1, 2.1, 2.2, 0.32);
  ctx.roundRect(-1.6, -0.55, 3.2, 1.1, 0.32);
  ctx.fill();

  // 车顶警灯条（红 + 橙）
  ctx.fillStyle = '#1b2430';
  ctx.beginPath();
  ctx.roundRect(3.15, -2.2, 0.9, 4.4, 0.5);
  ctx.fill();
  ctx.fillStyle = '#b22c2c';
  ctx.beginPath();
  ctx.roundRect(3.3, -1.95, 0.62, 1.75, 0.3);
  ctx.fill();
  ctx.fillStyle = '#c96a1e';
  ctx.beginPath();
  ctx.roundRect(3.3, 0.2, 0.62, 1.75, 0.3);
  ctx.fill();

  // 驾驶室顶盖
  ctx.fillStyle = createBodyGradient(ctx, shadeColor(bodyColor, 0.18), 2.5);
  ctx.beginPath();
  ctx.roundRect(4.35, -2.5, 2.6, 5.0, 0.7);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.4;
  ctx.stroke();

  // 前挡风玻璃
  ctx.fillStyle = createGlassGradient(ctx, 6.35, -2.75, 7.6, 2.75);
  ctx.beginPath();
  ctx.roundRect(6.35, -2.75, 1.25, 5.5, 0.6);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.4;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(6.35, -2.75, 1.25, 5.5, 0.6);
  ctx.clip();
  drawGlassStreak(ctx, 6.75, -2.75, 2.75);
  ctx.restore();

  // 后视镜
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2f3844';
    ctx.beginPath();
    ctx.roundRect(6.6, side > 0 ? half + 0.02 : -half - 0.7, 0.9, 0.65, 0.26);
    ctx.fill();
  }

  // 前保险杠
  ctx.fillStyle = '#2f3a46';
  ctx.beginPath();
  ctx.roundRect(BL / 2 - 0.5, -2.75, 0.58, 5.5, 0.28);
  ctx.fill();

  drawVehicleLights(ctx, BL / 2, half, 1.05);
}

function paintFireTruck(ctx: CanvasRenderingContext2D): void {
  const BL = 17.6;
  const half = 3.5;
  const bodyColor = '#d63a2e';

  drawGroundShadow(ctx, 0.6, 1.35, BL * 0.58, half + 2.0);
  drawWheels(ctx, [BL * 0.28, -BL * 0.24], half, 3.0, 1.7, 1.0);

  // 红色车身
  ctx.fillStyle = createBodyGradient(ctx, bodyColor, half);
  ctx.beginPath();
  ctx.roundRect(-BL / 2, -half, BL, half * 2, 1.15);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.6;
  ctx.stroke();

  // 白色腰线
  ctx.fillStyle = 'rgba(244, 246, 248, 0.92)';
  ctx.beginPath();
  ctx.roundRect(-BL / 2 + 0.7, half - 1.05, 9.9, 0.6, 0.25);
  ctx.roundRect(-BL / 2 + 0.7, -half + 0.45, 9.9, 0.6, 0.25);
  ctx.fill();

  // 后部器材舱顶盖
  ctx.fillStyle = createBodyGradient(ctx, shadeColor(bodyColor, 0.16), half - 0.65);
  ctx.beginPath();
  ctx.roundRect(-BL / 2 + 0.65, -(half - 0.65), 10.15, (half - 0.65) * 2, 0.9);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.42;
  ctx.stroke();

  // 车顶云梯（两根银色梯梁 + 横档）
  ctx.strokeStyle = '#dbe2e9';
  ctx.lineWidth = 0.56;
  ctx.beginPath();
  ctx.moveTo(-7.55, -0.95);
  ctx.lineTo(1.35, -0.95);
  ctx.moveTo(-7.55, 0.95);
  ctx.lineTo(1.35, 0.95);
  ctx.stroke();
  ctx.strokeStyle = '#c1cad4';
  ctx.lineWidth = 0.42;
  ctx.beginPath();
  for (let x = -7.3; x <= 1.2; x += 0.95) {
    ctx.moveTo(x, -0.95);
    ctx.lineTo(x, 0.95);
  }
  ctx.stroke();

  // 驾驶室顶盖
  ctx.fillStyle = createBodyGradient(ctx, shadeColor(bodyColor, 0.2), 2.6);
  ctx.beginPath();
  ctx.roundRect(2.35, -2.6, 4.15, 5.2, 0.8);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.42;
  ctx.stroke();

  // 车顶警灯条（双红）
  ctx.fillStyle = '#1b2430';
  ctx.beginPath();
  ctx.roundRect(5.35, -2.3, 0.95, 4.6, 0.5);
  ctx.fill();
  ctx.fillStyle = '#b22c2c';
  ctx.beginPath();
  ctx.roundRect(5.5, -2.05, 0.65, 1.85, 0.3);
  ctx.roundRect(5.5, 0.2, 0.65, 1.85, 0.3);
  ctx.fill();

  // 前挡风玻璃
  ctx.fillStyle = createGlassGradient(ctx, 6.65, -2.95, 8.3, 2.95);
  ctx.beginPath();
  ctx.roundRect(6.65, -2.95, 1.65, 5.9, 0.75);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.42;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(6.65, -2.95, 1.65, 5.9, 0.75);
  ctx.clip();
  drawGlassStreak(ctx, 7.15, -2.95, 2.95);
  ctx.restore();

  // 后视镜
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2f3844';
    ctx.beginPath();
    ctx.roundRect(7.05, side > 0 ? half + 0.05 : -half - 0.72, 0.95, 0.67, 0.28);
    ctx.fill();
  }

  // 前保险杠
  ctx.fillStyle = '#2f3a46';
  ctx.beginPath();
  ctx.roundRect(BL / 2 - 0.55, -2.95, 0.62, 5.9, 0.3);
  ctx.fill();

  // 车灯
  for (const side of [-1, 1]) {
    // 前大灯
    ctx.fillStyle = '#fff6cf';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
    ctx.lineWidth = 0.28;
    ctx.beginPath();
    ctx.roundRect(BL / 2 - 1.05, side > 0 ? half - 1.5 : -half + 0.55, 0.9, 0.95, 0.3);
    ctx.fill();
    ctx.stroke();
    // 尾灯
    ctx.fillStyle = '#e0474c';
    ctx.beginPath();
    ctx.roundRect(-BL / 2 + 0.12, side > 0 ? half - 1.42 : -half + 0.56, 0.58, 0.86, 0.24);
    ctx.fill();
  }
}

function drawLampGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = withAlpha(color, 0.5);
  ctx.beginPath();
  ctx.arc(x, y, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = withAlpha(color, 0.85);
  ctx.beginPath();
  ctx.arc(x, y, 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制警车 / 消防车精灵，并按当前闪烁相位叠加警灯光晕。
 * 调用方已完成 translate + rotate。
 */
export function drawEmergencyVehicleSprite(
  ctx: CanvasRenderingContext2D,
  type: EmergencyVehicleType,
  flashOn: boolean,
  flashOn2: boolean
): void {
  const spec = EMERGENCY_SPECS[type];
  const sprite: CachedSprite = getSprite(`emergency|${type}`, spec.width, spec.height, (c) => {
    if (type === 'fire_truck') paintFireTruck(c);
    else if (type === 'ambulance') paintAmbulance(c);
    else paintPoliceCar(c);
  });
  drawSprite(ctx, sprite);

  if (flashOn) drawLampGlow(ctx, spec.lamps[0].x, spec.lamps[0].y, spec.lamps[0].color);
  if (flashOn2) drawLampGlow(ctx, spec.lamps[1].x, spec.lamps[1].y, spec.lamps[1].color);
}

// ============================================================================
// 自行车 / 电动车
// ============================================================================

interface BikeLook {
  frame: string;
  shirt: string;
  pants: string;
  hair: string;
  helmet: string | null;
  skin: string;
}

interface EBikeLook {
  body: string;
  shirt: string;
  pants: string;
  helmet: string;
  skin: string;
  hasBox: boolean;
  box: string;
}

const BIKE_LOOKS: BikeLook[] = [
  { frame: '#c0392b', shirt: '#e8e6e1', pants: '#2b323c', hair: '#241812', helmet: '#f4f4f4', skin: '#e8b98e' },
  { frame: '#1d4ed8', shirt: '#4a7fb5', pants: '#3d4654', hair: '#1a1a1a', helmet: null, skin: '#e8b98e' },
  { frame: '#2f8f5b', shirt: '#d4783a', pants: '#5b6470', hair: '#5a3a22', helmet: '#facc15', skin: '#d9a06b' },
  { frame: '#d9772b', shirt: '#33383f', pants: '#31456b', hair: '#3b2a1e', helmet: null, skin: '#b97a4a' },
  { frame: '#6d4fc1', shirt: '#c94f45', pants: '#2b323c', hair: '#7a4a2a', helmet: '#7dd3fc', skin: '#f0c49a' },
  { frame: '#0f8a8f', shirt: '#f0ede6', pants: '#6b4a33', hair: '#241812', helmet: null, skin: '#8d5a34' },
  { frame: '#475569', shirt: '#5a9c6b', pants: '#3d4654', hair: '#1b1b1d', helmet: '#ef4444', skin: '#e0ac69' },
  { frame: '#e0b219', shirt: '#2b323c', pants: '#4d5a3a', hair: '#5a3a22', helmet: '#ffffff', skin: '#f0c49a' },
];

const EBIKE_LOOKS: EBikeLook[] = [
  { body: '#f1f4f7', shirt: '#33383f', pants: '#2b323c', helmet: '#facc15', skin: '#e8b98e', hasBox: true, box: '#f2b63c' },
  { body: '#8fa8c8', shirt: '#4a7fb5', pants: '#3d4654', helmet: '#f4f4f4', skin: '#d9a06b', hasBox: false, box: '#f2b63c' },
  { body: '#d9d2e8', shirt: '#c94f45', pants: '#5b6470', helmet: '#f472b6', skin: '#f0c49a', hasBox: true, box: '#2563eb' },
  { body: '#bfd8c6', shirt: '#f0ede6', pants: '#31456b', helmet: '#ffffff', skin: '#8d5a34', hasBox: false, box: '#f2b63c' },
  { body: '#f5d7a8', shirt: '#2f7d5b', pants: '#4d5a3a', helmet: '#22c55e', skin: '#e0ac69', hasBox: true, box: '#f2b63c' },
  { body: '#c9d2db', shirt: '#7a6bb5', pants: '#2b323c', helmet: '#3b82f6', skin: '#b97a4a', hasBox: false, box: '#2563eb' },
  { body: '#ffffff', shirt: '#d4783a', pants: '#3d4654', helmet: '#ef4444', skin: '#f0c49a', hasBox: true, box: '#f2b63c' },
  { body: '#94a3b8', shirt: '#33383f', pants: '#5b6470', helmet: '#111827', skin: '#c68642', hasBox: false, box: '#f2b63c' },
];

/**
 * 俯视车轮：轮胎是竖直立着的圆盘，从正上方只能看到贴地的一段窄胎面。
 * 因此不再画成完整的圆（那是侧视图的轮子，俯视下会像整辆车横躺在地上），
 * 只画前/后各一段窄条，并在胎顶加受光高光表现轮胎的圆弧截面。
 */
function drawTireStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  length: number,
  width: number
): void {
  const r = width / 2;
  ctx.fillStyle = '#1c2430';
  ctx.beginPath();
  ctx.roundRect(x, -r, length, width, r);
  ctx.fill();
  // 胎顶受光面（上侧亮、下侧暗，与车身明暗方向一致）
  ctx.fillStyle = '#3a4757';
  ctx.beginPath();
  ctx.roundRect(x + r * 0.55, -r + width * 0.2, length - r * 1.1, width * 0.3, width * 0.15);
  ctx.fill();
  // 贴地背光边
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.beginPath();
  ctx.roundRect(x + r * 0.55, r - width * 0.3, length - r * 1.1, width * 0.24, width * 0.12);
  ctx.fill();
}

/** 俯视车把：横跨车身的深色横把 + 两端把套高光 + 中央立管卡箍 */
function drawHandlebar(
  ctx: CanvasRenderingContext2D,
  x: number,
  halfWidth: number,
  thickness: number
): void {
  ctx.fillStyle = '#1f2733';
  ctx.beginPath();
  ctx.roundRect(x, -halfWidth, thickness, halfWidth * 2, thickness / 2);
  ctx.fill();
  // 把套高光（两端）
  ctx.fillStyle = '#3d4a5c';
  ctx.beginPath();
  ctx.roundRect(x + thickness * 0.22, -halfWidth + 0.14, thickness * 0.34, 0.8, 0.16);
  ctx.roundRect(x + thickness * 0.22, halfWidth - 0.94, thickness * 0.34, 0.8, 0.16);
  ctx.fill();
  // 中央立管卡箍
  ctx.fillStyle = '#2b3644';
  ctx.beginPath();
  ctx.roundRect(x - 0.14, -0.6, thickness + 0.28, 1.2, 0.34);
  ctx.fill();
}

/** 俯视骑手头部：只露出盔顶 / 发顶，带通风槽与受光高光 */
function drawRiderHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  look: { helmet: string | null; hair: string; skin: string }
): void {
  const r = 1.16;
  ctx.fillStyle = look.helmet
    ? createBodyGradient(ctx, look.helmet, r)
    : createBodyGradient(ctx, look.hair, r);
  ctx.beginPath();
  ctx.arc(x, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.62)';
  ctx.lineWidth = 0.36;
  ctx.stroke();
  if (look.helmet) {
    // 头盔通风槽
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 0.26;
    ctx.beginPath();
    ctx.moveTo(x - 0.38, -0.5);
    ctx.lineTo(x + 0.36, -0.4);
    ctx.moveTo(x - 0.38, 0.5);
    ctx.lineTo(x + 0.36, 0.4);
    ctx.stroke();
  } else {
    // 没戴头盔：前额露出一小截皮肤
    ctx.fillStyle = look.skin;
    ctx.beginPath();
    ctx.ellipse(x + r * 0.68, 0, r * 0.27, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 顶部高光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x - 0.14, -0.44, 0.48, 0.24, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

/** 俯视骑手躯干：肩背的椭圆轮廓（上亮下暗 + 肩部受光） */
function drawRiderTorso(
  ctx: CanvasRenderingContext2D,
  x: number,
  shirt: string,
  rx = 1.95,
  ry = 1.74
): void {
  ctx.fillStyle = createBodyGradient(ctx, shirt, ry);
  ctx.beginPath();
  ctx.ellipse(x, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.62)';
  ctx.lineWidth = 0.38;
  ctx.stroke();
  // 肩背受光面
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(x + 0.1, -0.5, rx * 0.6, ry * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 俯视骑手手臂：肩 → 肘（衣袖）→ 手（小臂肤色），双手握住车把两端 */
function drawRiderArms(
  ctx: CanvasRenderingContext2D,
  shoulderX: number,
  elbowX: number,
  handX: number,
  look: { shirt: string; skin: string }
): void {
  // 上臂（衣袖）
  ctx.strokeStyle = shadeColor(look.shirt, -0.14);
  ctx.lineWidth = 0.86;
  ctx.beginPath();
  ctx.moveTo(shoulderX, -1.18);
  ctx.lineTo(elbowX, -1.72);
  ctx.moveTo(shoulderX, 1.18);
  ctx.lineTo(elbowX, 1.72);
  ctx.stroke();
  // 小臂（皮肤）
  ctx.strokeStyle = shadeColor(look.skin, -0.04);
  ctx.lineWidth = 0.72;
  ctx.beginPath();
  ctx.moveTo(elbowX, -1.72);
  ctx.lineTo(handX, -1.98);
  ctx.moveTo(elbowX, 1.72);
  ctx.lineTo(handX, 1.98);
  ctx.stroke();
  // 握把的手
  for (const side of [-1, 1]) {
    ctx.fillStyle = shadeColor(look.skin, 0.02);
    ctx.beginPath();
    ctx.arc(handX + 0.08, side * 1.98, 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.lineWidth = 0.24;
    ctx.stroke();
  }
}

/** 骑行雨披：俯视下罩住骑手肩背、双臂，下摆被风向后吹起盖过车尾（雨天/暴雨） */
function drawRiderPoncho(
  ctx: CanvasRenderingContext2D,
  color: string,
  headX: number,
  tailX: number
): void {
  const frontX = headX + 2.35;
  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(frontX, -1.05);
    ctx.quadraticCurveTo(frontX + 0.5, 0, frontX, 1.05);
    ctx.quadraticCurveTo(frontX - 0.05, 2.4, headX + 0.55, 2.6);
    ctx.quadraticCurveTo(headX - 1.75, 2.6, headX - 3.05, 1.68);
    ctx.quadraticCurveTo(tailX + 0.55, 1.12, tailX, 0);
    ctx.quadraticCurveTo(tailX + 0.55, -1.12, headX - 3.05, -1.68);
    ctx.quadraticCurveTo(headX - 1.75, -2.6, headX + 0.55, -2.6);
    ctx.quadraticCurveTo(frontX - 0.05, -2.4, frontX, -1.05);
    ctx.closePath();
  };

  tracePath();
  ctx.fillStyle = createBodyGradient(ctx, color, 2.6);
  ctx.fill();

  // 雨披褶皱与反光条（裁剪在雨披轮廓内）
  ctx.save();
  tracePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 0.32;
  ctx.beginPath();
  ctx.moveTo(headX - 1.0, 0);
  ctx.quadraticCurveTo(headX - 2.3, 0.16, tailX + 0.6, 0);
  ctx.moveTo(headX - 1.15, -1.2);
  ctx.quadraticCurveTo(headX - 2.15, -1.05, tailX + 0.95, -0.5);
  ctx.moveTo(headX - 1.15, 1.2);
  ctx.quadraticCurveTo(headX - 2.15, 1.05, tailX + 0.95, 0.5);
  ctx.stroke();
  // 背部反光条（V 形）
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 0.42;
  ctx.beginPath();
  ctx.moveTo(headX - 2.6, -1.45);
  ctx.lineTo(headX - 1.9, 0);
  ctx.lineTo(headX - 2.6, 1.45);
  ctx.stroke();
  ctx.restore();

  tracePath();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.62)';
  ctx.lineWidth = 0.4;
  ctx.stroke();

  // 兜帽（罩住头部，俯视只看到帽顶）
  ctx.fillStyle = createBodyGradient(ctx, color, 1.62);
  ctx.beginPath();
  ctx.arc(headX, 0, 1.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // 帽顶高光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.beginPath();
  ctx.ellipse(headX - 0.18, -0.55, 0.66, 0.34, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function paintBike(ctx: CanvasRenderingContext2D, look: BikeLook, poncho: string | null = null): void {
  // 1) 地面投影
  drawGroundShadow(ctx, 0.35, 0.95, 5.5, 2.35);

  // 2) 前后车轮：俯视只露出车把前方 / 车座后方贴地的一小段胎面
  drawTireStrip(ctx, 3.55, 1.8, 1.15);
  drawTireStrip(ctx, -5.4, 1.85, 1.15);

  // 3) 车架（彩色主梁）：后上叉 + 下管，露在骑手身体前后两端
  ctx.strokeStyle = look.frame;
  ctx.lineWidth = 0.95;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4.35, 0);
  ctx.lineTo(-2.55, 0);
  ctx.moveTo(0.35, 0);
  ctx.lineTo(3.95, 0);
  ctx.stroke();
  // 前叉立管（连接车把）
  ctx.strokeStyle = '#2f3947';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(2.55, 0);
  ctx.lineTo(3.3, 0);
  ctx.stroke();

  // 4) 车座（臀部后方露出一截）
  ctx.fillStyle = '#232a35';
  ctx.beginPath();
  ctx.roundRect(-3.55, -0.7, 1.85, 1.4, 0.6);
  ctx.fill();

  // 5) 车把横杠（位于骑手前方）
  drawHandlebar(ctx, 2.1, 2.25, 0.9);

  // 6) 骑手双腿（一前一后的踩踏姿态，膝盖从躯干两侧探出）
  ctx.strokeStyle = shadeColor(look.pants, -0.06);
  ctx.lineWidth = 0.94;
  ctx.beginPath();
  ctx.moveTo(-1.25, -0.85);
  ctx.quadraticCurveTo(-0.1, -1.58, 0.72, -1.44);
  ctx.moveTo(-1.25, 0.85);
  ctx.quadraticCurveTo(-0.35, 1.5, 0.32, 1.46);
  ctx.stroke();

  // 7) 骑手躯干（俯视肩背轮廓）
  drawRiderTorso(ctx, -0.8, look.shirt);

  // 8) 手臂伸向车把
  drawRiderArms(ctx, 0.15, 1.55, 2.55, look);

  // 9) 头部 / 头盔
  drawRiderHead(ctx, 0.5, look);

  // 10) 雨天雨披
  if (poncho) drawRiderPoncho(ctx, poncho, 0.5, -5.0);
}

function paintEBike(ctx: CanvasRenderingContext2D, look: EBikeLook, poncho: string | null = null): void {
  // 1) 地面投影
  drawGroundShadow(ctx, 0.3, 1.0, 6.3, 2.45);

  // 2) 后轮（带货箱时被箱子挡住）/ 前轮（探出前挡板）
  if (!look.hasBox) drawTireStrip(ctx, -5.75, 1.85, 1.2);
  drawTireStrip(ctx, 3.45, 1.95, 1.2);

  // 3) 后座外卖 / 储物箱（俯视只看到箱盖）
  if (look.hasBox) {
    ctx.fillStyle = createBodyGradient(ctx, look.box, 1.82);
    ctx.beginPath();
    ctx.roundRect(-6.85, -1.82, 2.5, 3.64, 0.55);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.62)';
    ctx.lineWidth = 0.4;
    ctx.stroke();
    // 箱盖内沿
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.roundRect(-6.6, -1.58, 2.0, 3.16, 0.36);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 0.3;
    ctx.stroke();
    // 箱盖标签
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.roundRect(-5.88, -0.95, 0.62, 1.9, 0.18);
    ctx.fill();
  }

  // 4) 踏板车车身（俯视外壳，尾部在车座后方、车头在前挡板下）
  ctx.fillStyle = createBodyGradient(ctx, look.body, 1.62);
  ctx.beginPath();
  ctx.roundRect(-4.35, -1.62, 7.55, 3.24, 1.35);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.68)';
  ctx.lineWidth = 0.42;
  ctx.stroke();

  // 踏板饰板（骑手脚踏区）
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.beginPath();
  ctx.roundRect(-1.5, -1.12, 2.85, 2.24, 0.52);
  ctx.fill();

  // 5) 前挡板（车头罩）
  ctx.fillStyle = shadeColor(look.body, -0.08);
  ctx.beginPath();
  ctx.roundRect(1.8, -1.78, 1.65, 3.56, 0.8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 0.34;
  ctx.stroke();

  // 6) 车把立管与横把
  drawHandlebar(ctx, 2.5, 2.3, 0.9);

  // 前大灯（车头最前端露出一点暖白灯罩）
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath();
  ctx.ellipse(3.44, 0, 0.3, 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 0.24;
  ctx.stroke();

  // 7) 骑手双腿：膝盖在踏板两侧，双脚踩在踏板上
  ctx.strokeStyle = shadeColor(look.pants, -0.06);
  ctx.lineWidth = 0.94;
  ctx.beginPath();
  ctx.moveTo(-1.35, -0.82);
  ctx.quadraticCurveTo(-0.45, -1.42, 0.22, -1.3);
  ctx.moveTo(-1.35, 0.82);
  ctx.quadraticCurveTo(-0.55, 1.42, 0.1, 1.32);
  ctx.stroke();
  // 鞋（踩在踏板上）
  ctx.fillStyle = '#1f2733';
  ctx.beginPath();
  ctx.ellipse(1.12, -0.78, 0.56, 0.4, 0, 0, Math.PI * 2);
  ctx.ellipse(1.12, 0.78, 0.56, 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 8) 骑手躯干（俯视肩背轮廓）
  drawRiderTorso(ctx, -1.1, look.shirt);

  // 9) 手臂伸向车把
  drawRiderArms(ctx, -0.05, 1.3, 2.95, look);

  // 10) 头部与头盔
  drawRiderHead(ctx, 0.15, { helmet: look.helmet, hair: '#241812', skin: look.skin });

  // 11) 雨天雨披
  if (poncho) drawRiderPoncho(ctx, poncho, 0.15, -5.3);
}

/** 绘制自行车 / 电动车精灵；seed 决定稳定的外观组合（颜色、是否带货箱等）；poncho 为雨披颜色 */
export function drawBikeSprite(
  ctx: CanvasRenderingContext2D,
  kind: 'bicycle' | 'ebike',
  seed: number,
  poncho: string | null = null
): void {
  const n = Math.abs(Math.round(seed));
  if (kind === 'bicycle') {
    const lookIdx = n % BIKE_LOOKS.length;
    const look = BIKE_LOOKS[lookIdx];
    const sprite = getSprite(`bike|${lookIdx}|${poncho ?? '-'}`, 14, 10, (c) => paintBike(c, look, poncho));
    drawSprite(ctx, sprite);
  } else {
    const lookIdx = n % EBIKE_LOOKS.length;
    const look = EBIKE_LOOKS[lookIdx];
    const sprite = getSprite(`ebike|${lookIdx}|${poncho ?? '-'}`, 16, 10, (c) => paintEBike(c, look, poncho));
    drawSprite(ctx, sprite);
  }
}
