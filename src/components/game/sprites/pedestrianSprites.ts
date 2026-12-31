/**
 * 行人 / 宠物狗精灵
 *
 * 行人按「外观 + 姿态」预渲染：外观由 Pedestrian 的颜色与配饰决定（肤色、上衣、裤装、
 * 发型、帽子、书包 / 购物袋），姿态包含站立、两个走路帧、两个跑步帧与欢呼。
 * 画风对齐建筑贴图：深色描边 + 受光/背光明暗 + 投影，人物为无脸剪影式细节。
 */

import type { Pedestrian } from '../types';
import type { Weather } from '@/games/isocity/types/realism';
import { weatherGearFor, type PedestrianWeatherGear } from '../pedestrianWeather';
import { getSprite, drawSprite, shadeColor, type CachedSprite } from './spriteCache';

export type PedestrianPose = 'stand' | 'walkA' | 'walkB' | 'runA' | 'runB' | 'cheer';

const OUTLINE = 'rgba(15, 23, 42, 0.62)';
const OUTLINE_SOFT = 'rgba(15, 23, 42, 0.42)';

const HAIR_PALETTE = ['#241812', '#3b2a1e', '#5a3a22', '#7a4a2a', '#c9a15f', '#8a8f96', '#1b1b1d', '#9c3b22'];
const BAG_COLORS = ['#c94f45', '#3f6fa8', '#c9a25c'];
const DOG_PALETTE = ['#b8763e', '#7c5233', '#d9b382', '#6f747c', '#c9a35e'];

// ---- 天气装备配色（按行人 id 稳定分配）----
const UMBRELLA_COLORS = ['#c0392b', '#2c5f9e', '#e0a526', '#2f7d5b', '#6b4fa0', '#2b3440', '#dfe4ea'];
const PARASOL_COLORS = ['#f6e7c1', '#f2b6c6', '#bfe3f2', '#e6efd5', '#fdf6ec'];
const RAINCOAT_COLORS = ['#e0a526', '#2c7fb8', '#d94f3d', '#3f9d6b', '#7a5ab5', '#e8e3d8'];
const WINTER_HAT_COLORS = ['#b3382c', '#2f5c9e', '#2f7d5b', '#d4783a', '#7a6bb5', '#e8e6e1', '#3b4252'];
const SCARF_COLORS = ['#c94f45', '#d9b44a', '#4a7fb5', '#5a9c6b', '#e8e6e1', '#c26a8e', '#7a6bb5'];
const FAN_COLORS = ['#f3e3c3', '#e9c46a', '#f4a261', '#e76f51'];

const PERSON_SPRITE_WIDTH = 16;
const PERSON_SPRITE_HEIGHT = 18;
/** 打伞/遮阳伞时需要更高的画布，给头顶的伞面留出空间 */
const BROLLY_SPRITE_WIDTH = 18;
const BROLLY_SPRITE_HEIGHT = 24;
/** 毛线帽 + 绒球比普通头顶略高 */
const WINTER_HAT_SPRITE_HEIGHT = 22;
const DOG_SPRITE_WIDTH = 12;
const DOG_SPRITE_HEIGHT = 8;

export interface PedestrianLook {
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
  /** 0 短发 1 侧分 2 长发 3 马尾 4 发髻 5 灰白短发 */
  hairVariant: number;
  hasHat: boolean;
  hatColor: string;
  bag: 'none' | 'backpack' | 'shopper';
  bagColor: string;
  /** 当前天气下的随身装备（雨伞 / 雨衣 / 冬帽 / 遮阳伞 / 扇子） */
  gear: PedestrianWeatherGear;
  gearColor: string;
  /** 第二配色（围巾） */
  gearColor2: string;
}

function pickGearColor(gear: PedestrianWeatherGear, seed: number): string {
  switch (gear) {
    case 'umbrella':
      return UMBRELLA_COLORS[seed % UMBRELLA_COLORS.length];
    case 'parasol':
      return PARASOL_COLORS[seed % PARASOL_COLORS.length];
    case 'raincoat':
      return RAINCOAT_COLORS[seed % RAINCOAT_COLORS.length];
    case 'winter_hat':
      return WINTER_HAT_COLORS[seed % WINTER_HAT_COLORS.length];
    case 'fan':
      return FAN_COLORS[seed % FAN_COLORS.length];
    default:
      return '#000000';
  }
}

/** 从 Pedestrian 数据推导出稳定的外观配置（id 相同则发型/配饰颜色一致，不会闪烁） */
export function pedestrianLookFor(ped: Pedestrian, weather: Weather = 'clear'): PedestrianLook {
  const seed = Math.abs(Math.round(ped.id));
  let bag: PedestrianLook['bag'] = 'none';
  if (ped.destType === 'school') bag = 'backpack';
  else if (ped.hasBag) bag = 'shopper';
  const gear = weatherGearFor(seed, weather);
  return {
    skin: ped.skinColor,
    shirt: ped.shirtColor,
    pants: ped.pantsColor,
    hair: HAIR_PALETTE[(seed * 5 + 3) % HAIR_PALETTE.length],
    hairVariant: seed % 6,
    hasHat: ped.hasHat,
    hatColor: ped.hatColor,
    bag,
    bagColor: BAG_COLORS[seed % BAG_COLORS.length],
    gear,
    gearColor: pickGearColor(gear, seed),
    gearColor2: SCARF_COLORS[(seed + 2) % SCARF_COLORS.length],
  };
}

// ============================================================================
// 姿态骨架
// ============================================================================

interface ArmPose {
  elbowX: number;
  elbowY: number;
  handX: number;
  handY: number;
}

interface LegPose {
  footX: number;
  /** 抬脚量：脚底相对地面的上移距离 */
  lift: number;
}

interface PoseSpec {
  bodyDy: number;
  leftLeg: LegPose;
  rightLeg: LegPose;
  leftArm: ArmPose;
  rightArm: ArmPose;
}

const POSE_RIGS: Record<PedestrianPose, PoseSpec> = {
  stand: {
    bodyDy: 0,
    leftLeg: { footX: -0.72, lift: 0 },
    rightLeg: { footX: 0.72, lift: 0 },
    leftArm: { elbowX: -1.56, elbowY: -2.55, handX: -1.42, handY: -1.2 },
    rightArm: { elbowX: 1.56, elbowY: -2.55, handX: 1.42, handY: -1.2 },
  },
  walkA: {
    bodyDy: -0.08,
    leftLeg: { footX: -1.18, lift: 0 },
    rightLeg: { footX: 0.95, lift: 0.55 },
    leftArm: { elbowX: -1.64, elbowY: -2.5, handX: -1.58, handY: -0.95 },
    rightArm: { elbowX: 1.6, elbowY: -2.68, handX: 1.38, handY: -1.45 },
  },
  walkB: {
    bodyDy: -0.08,
    leftLeg: { footX: -0.95, lift: 0.55 },
    rightLeg: { footX: 1.18, lift: 0 },
    leftArm: { elbowX: -1.6, elbowY: -2.68, handX: -1.38, handY: -1.45 },
    rightArm: { elbowX: 1.64, elbowY: -2.5, handX: 1.58, handY: -0.95 },
  },
  runA: {
    bodyDy: -0.22,
    leftLeg: { footX: -1.42, lift: 0 },
    rightLeg: { footX: 0.85, lift: 1.0 },
    leftArm: { elbowX: -1.95, elbowY: -2.6, handX: -1.15, handY: -2.25 },
    rightArm: { elbowX: 1.9, elbowY: -2.78, handX: 1.2, handY: -1.85 },
  },
  runB: {
    bodyDy: -0.22,
    leftLeg: { footX: -0.85, lift: 1.0 },
    rightLeg: { footX: 1.42, lift: 0 },
    leftArm: { elbowX: -1.9, elbowY: -2.78, handX: -1.2, handY: -1.85 },
    rightArm: { elbowX: 1.95, elbowY: -2.6, handX: 1.15, handY: -2.25 },
  },
  cheer: {
    bodyDy: -0.12,
    leftLeg: { footX: -0.74, lift: 0 },
    rightLeg: { footX: 0.74, lift: 0 },
    leftArm: { elbowX: -1.82, elbowY: -4.7, handX: -2.15, handY: -6.35 },
    rightArm: { elbowX: 1.82, elbowY: -4.7, handX: 2.15, handY: -6.35 },
  },
};

// ============================================================================
// 身体部件
// ============================================================================

function drawLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  footX: number,
  footY: number,
  pantsColor: string,
  side: number,
  toeLength = 0
): void {
  const topHalf = 0.52;
  const bottomHalf = 0.44;
  const hipY = -0.95;

  const legGradient = ctx.createLinearGradient(hipX - topHalf, 0, hipX + topHalf, 0);
  legGradient.addColorStop(0, shadeColor(pantsColor, side < 0 ? 0.14 : -0.02));
  legGradient.addColorStop(1, shadeColor(pantsColor, side < 0 ? -0.06 : -0.2));
  ctx.fillStyle = legGradient;
  ctx.beginPath();
  ctx.moveTo(hipX - topHalf, hipY);
  ctx.lineTo(footX - bottomHalf, footY - 0.22);
  ctx.quadraticCurveTo(footX - bottomHalf, footY, footX - bottomHalf + 0.2, footY);
  ctx.lineTo(footX + bottomHalf - 0.2, footY);
  ctx.quadraticCurveTo(footX + bottomHalf, footY, footX + bottomHalf, footY - 0.22);
  ctx.lineTo(hipX + topHalf, hipY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.34;
  ctx.stroke();

  // 鞋
  ctx.fillStyle = '#1b222c';
  ctx.beginPath();
  ctx.roundRect(footX - 0.6, footY - 0.26, 1.2 + toeLength, 0.62, 0.28);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.28;
  ctx.stroke();
}

function drawTorso(ctx: CanvasRenderingContext2D, look: PedestrianLook, dy: number): void {
  const y0 = -4.15 + dy;
  const y1 = -0.82 + dy;
  const shoulderHalf = 1.24;
  const waistHalf = 1.04;

  const gradient = ctx.createLinearGradient(-shoulderHalf, 0, shoulderHalf, 0);
  gradient.addColorStop(0, shadeColor(look.shirt, 0.28));
  gradient.addColorStop(0.52, look.shirt);
  gradient.addColorStop(1, shadeColor(look.shirt, -0.28));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(-shoulderHalf + 0.34, y0 + 0.12);
  ctx.quadraticCurveTo(0, y0 - 0.44, shoulderHalf - 0.34, y0 + 0.12);
  ctx.quadraticCurveTo(shoulderHalf + 0.2, y0 + 0.7, shoulderHalf - 0.12, y0 + 1.55);
  ctx.lineTo(waistHalf, y1);
  ctx.quadraticCurveTo(0, y1 + 0.32, -waistHalf, y1);
  ctx.lineTo(-shoulderHalf + 0.12, y0 + 1.55);
  ctx.quadraticCurveTo(-shoulderHalf - 0.2, y0 + 0.7, -shoulderHalf + 0.34, y0 + 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.38;
  ctx.stroke();

  // 衣摆阴影线
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.lineWidth = 0.34;
  ctx.beginPath();
  ctx.moveTo(-waistHalf + 0.28, y1 - 0.2);
  ctx.lineTo(waistHalf - 0.28, y1 - 0.2);
  ctx.stroke();
}

function drawArm(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  shoulderX: number,
  shoulderY: number,
  arm: ArmPose,
  side: number,
  dy: number,
  longSleeves = false
): void {
  const elbowY = arm.elbowY + dy;
  const handY = arm.handY + dy;

  // 短袖（上半段，衣服颜色略暗于躯干受光面）
  ctx.strokeStyle = shadeColor(look.shirt, side > 0 ? -0.18 : 0.12);
  ctx.lineWidth = 0.92;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.quadraticCurveTo(
    (shoulderX + arm.elbowX) / 2 + side * 0.18,
    (shoulderY + elbowY) / 2,
    arm.elbowX,
    elbowY
  );
  ctx.stroke();

  // 前臂：雨衣是长袖（同衣色），其余为肤色
  ctx.strokeStyle = longSleeves
    ? shadeColor(look.shirt, side > 0 ? -0.26 : 0.02)
    : shadeColor(look.skin, side > 0 ? -0.1 : 0.04);
  ctx.lineWidth = longSleeves ? 0.82 : 0.72;
  ctx.beginPath();
  ctx.moveTo(arm.elbowX, elbowY);
  ctx.lineTo(arm.handX, handY);
  ctx.stroke();

  // 手
  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.arc(arm.handX, handY, 0.46, 0, Math.PI * 2);
  ctx.fill();
}

function drawShoppingBag(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number
): void {
  const gradient = ctx.createLinearGradient(x, y, x + 1.15, y + 1.4);
  gradient.addColorStop(0, shadeColor(color, 0.2));
  gradient.addColorStop(1, shadeColor(color, -0.22));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.roundRect(x - 0.52, y, 1.1, 1.42, 0.24);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();
  // 提手
  ctx.strokeStyle = shadeColor(color, -0.35);
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  ctx.arc(x + 0.03, y + 0.08, 0.34, Math.PI, Math.PI * 2);
  ctx.stroke();
}

function drawHair(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  cy: number,
  r: number
): void {
  const hair = look.hair;
  const capY = cy - 0.16;

  // 发帽（覆盖头顶）
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, capY, r + 0.1, Math.PI * 0.98, Math.PI * 2.02);
  ctx.closePath();
  ctx.fill();
  // 发际线描边
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  ctx.arc(0, capY, r + 0.1, Math.PI * 0.98, Math.PI * 2.02);
  ctx.stroke();

  switch (look.hairVariant) {
    case 1: {
      // 侧分刘海
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.moveTo(-r - 0.05, cy - 0.45);
      ctx.quadraticCurveTo(-0.2, cy - 1.25, r + 0.08, cy - 0.15);
      ctx.lineTo(r - 0.1, cy + 0.5);
      ctx.quadraticCurveTo(0.1, cy - 0.5, -r + 0.1, cy - 0.05);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 2: {
      // 长发（后层已在头部之前绘制），补两侧鬓发
      ctx.fillRect(-r - 0.16, cy - 0.2, 0.45, 1.5);
      ctx.fillRect(r - 0.29, cy - 0.2, 0.45, 1.5);
      break;
    }
    case 3: {
      // 马尾垂在一侧
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.ellipse(-r - 0.18, cy + 0.55, 0.62, 1.15, 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OUTLINE_SOFT;
      ctx.lineWidth = 0.28;
      ctx.stroke();
      break;
    }
    case 4: {
      // 发髻
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(0, cy - r - 0.28, 0.72, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default:
      break;
  }

  // 发丝高光
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  ctx.arc(-0.3, capY - 0.1, r - 0.35, Math.PI * 1.1, Math.PI * 1.65);
  ctx.stroke();
}

function drawHat(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  cy: number,
  r: number,
  facingAway?: boolean
): void {
  // 帽檐
  ctx.fillStyle = shadeColor(look.hatColor, -0.26);
  ctx.beginPath();
  ctx.ellipse(facingAway === undefined ? 0 : 0.55, cy - (facingAway ? 0.65 : 0.34), r + 0.5, 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.28;
  ctx.stroke();

  // 帽冠
  const crownGradient = ctx.createLinearGradient(-r, cy - r - 0.5, r, cy);
  crownGradient.addColorStop(0, shadeColor(look.hatColor, 0.24));
  crownGradient.addColorStop(1, shadeColor(look.hatColor, -0.14));
  ctx.fillStyle = crownGradient;
  ctx.beginPath();
  ctx.arc(0, cy - 0.14, r + 0.04, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();

  // 帽檐下露出的鬓发
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.roundRect(-r - 0.02, cy + 0.05, 0.42, 0.95, 0.2);
  ctx.roundRect(r - 0.4, cy + 0.05, 0.42, 0.95, 0.2);
  ctx.fill();
}

// ============================================================================
// 天气装备（雨伞 / 雨衣 / 冬帽围巾 / 遮阳伞 / 扇子）
// ============================================================================

/** 雨衣兜帽前层：帽口弧线 + 前伸帽舌，只露脸、盖住头发 */
function drawRainHoodFront(ctx: CanvasRenderingContext2D, look: PedestrianLook, cy: number, r: number): void {
  const color = look.gearColor;
  const grad = ctx.createLinearGradient(-r, cy - r - 0.5, r, cy);
  grad.addColorStop(0, shadeColor(color, 0.3));
  grad.addColorStop(0.6, color);
  grad.addColorStop(1, shadeColor(color, -0.18));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, cy, r + 0.58, Math.PI, Math.PI * 2);
  ctx.lineTo(r + 0.1, cy - 0.12);
  ctx.quadraticCurveTo(0, cy - 0.98, -r - 0.1, cy - 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.34;
  ctx.stroke();
  // 前伸帽舌
  ctx.fillStyle = shadeColor(color, -0.3);
  ctx.beginPath();
  ctx.ellipse(r + 0.18, cy - 0.55, 0.95, 0.32, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.26;
  ctx.stroke();
  // 受光高光
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 0.28;
  ctx.beginPath();
  ctx.arc(-0.2, cy, r + 0.28, Math.PI * 1.12, Math.PI * 1.5);
  ctx.stroke();
}

/** 毛线帽 + 绒球（雪天）：罩住头顶、压在眉线以上，两侧带护耳 */
function drawWinterHat(ctx: CanvasRenderingContext2D, look: PedestrianLook, cy: number, r: number): void {
  const color = look.gearColor;
  const grad = ctx.createLinearGradient(-r, cy - r - 0.6, r, cy);
  grad.addColorStop(0, shadeColor(color, 0.28));
  grad.addColorStop(1, shadeColor(color, -0.2));
  // 帽身
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, cy - 0.55, r + 0.14, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.34;
  ctx.stroke();
  // 折边
  ctx.fillStyle = shadeColor(color, -0.22);
  ctx.beginPath();
  ctx.roundRect(-r - 0.24, cy - 0.82, (r + 0.24) * 2, 0.68, 0.34);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();
  // 针织纹
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 0.22;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 0.72, cy - 0.7);
    ctx.lineTo(i * 0.72, cy - 0.28);
    ctx.stroke();
  }
  // 护耳（贴在两侧，不遮住后脑的头发）
  ctx.fillStyle = shadeColor(color, -0.14);
  ctx.beginPath();
  ctx.roundRect(-r - 0.26, cy - 0.55, 0.5, 0.95, 0.26);
  ctx.roundRect(r - 0.24, cy - 0.55, 0.5, 0.95, 0.26);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.26;
  ctx.stroke();
  // 绒球
  ctx.fillStyle = shadeColor(color, 0.55);
  ctx.beginPath();
  ctx.arc(0, cy - r - 0.94, 0.56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.26;
  ctx.stroke();
}

/** 围巾：绕颈一圈 + 垂在胸前的一端（雪天） */
function drawScarf(ctx: CanvasRenderingContext2D, look: PedestrianLook, dy: number): void {
  const color = look.gearColor2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-1.12, -4.5 + dy, 2.24, 0.9, 0.42);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();
  // 垂在胸前的一端
  ctx.beginPath();
  ctx.roundRect(0.42, -4.05 + dy, 0.72, 1.85, 0.3);
  ctx.fill();
  ctx.stroke();
  // 条纹
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 0.24;
  ctx.beginPath();
  ctx.moveTo(0.5, -3.55 + dy);
  ctx.lineTo(1.08, -3.55 + dy);
  ctx.moveTo(0.5, -3.05 + dy);
  ctx.lineTo(1.08, -3.05 + dy);
  ctx.stroke();
}

/** 雨衣下摆：盖住腰胯，衣身更长更挺括 */
function drawRainCoatHem(ctx: CanvasRenderingContext2D, look: PedestrianLook, dy: number): void {
  const grad = ctx.createLinearGradient(-1.4, 0, 1.4, 0);
  grad.addColorStop(0, shadeColor(look.shirt, 0.24));
  grad.addColorStop(0.55, look.shirt);
  grad.addColorStop(1, shadeColor(look.shirt, -0.26));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-1.08, -1.2 + dy);
  ctx.lineTo(1.08, -1.2 + dy);
  ctx.quadraticCurveTo(1.46, -0.72 + dy, 1.3, -0.18 + dy);
  ctx.quadraticCurveTo(0, 0.12 + dy, -1.3, -0.18 + dy);
  ctx.quadraticCurveTo(-1.46, -0.72 + dy, -1.08, -1.2 + dy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();
  // 前襟纽扣线
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 0.26;
  ctx.beginPath();
  ctx.moveTo(0.32, -1.0 + dy);
  ctx.lineTo(0.32, -0.1 + dy);
  ctx.stroke();
}

/** 雨伞 / 遮阳伞：左手举伞，伞面撑在头顶上方，带波浪伞沿与伞骨高光 */
function drawBrolly(ctx: CanvasRenderingContext2D, look: PedestrianLook, dy: number): void {
  const isParasol = look.gear === 'parasol';
  const color = look.gearColor;
  const cx = 0.3;
  const cy = (isParasol ? -7.3 : -7.45) + dy;
  const r = isParasol ? 3.1 : 3.3;
  const handX = -1.5;
  const handY = -1.15 + dy;

  // 中棒（从左手斜向上到伞顶）
  ctx.strokeStyle = '#3d4654';
  ctx.lineWidth = 0.34;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(cx, cy - r * 0.86);
  ctx.stroke();
  // 弯钩手柄
  ctx.strokeStyle = '#2b323c';
  ctx.lineWidth = 0.42;
  ctx.beginPath();
  ctx.arc(handX + 0.14, handY + 0.34, 0.34, Math.PI * 0.1, Math.PI * 1.05);
  ctx.stroke();
  // 伞尖
  ctx.strokeStyle = '#3d4654';
  ctx.lineWidth = 0.34;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.96);
  ctx.lineTo(cx, cy - r * 1.12);
  ctx.stroke();

  // 伞面（半穹顶 + 四段波浪伞沿）
  const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy);
  grad.addColorStop(0, shadeColor(color, 0.34));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, shadeColor(color, -0.26));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + 0.12);
  ctx.quadraticCurveTo(cx - r * 0.92, cy - r * 0.92, cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.92, cy - r * 0.92, cx + r, cy + 0.12);
  const panels = 4;
  const w = (2 * r) / panels;
  for (let i = 0; i < panels; i++) {
    const x0 = cx + r - i * w;
    ctx.quadraticCurveTo(x0 - w * 0.5, cy + 0.72, x0 - w, cy + 0.12);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();

  // 伞骨分缝
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.lineWidth = 0.24;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.98);
  ctx.lineTo(cx, cy + 0.12);
  ctx.moveTo(cx, cy - r * 0.98);
  ctx.quadraticCurveTo(cx - r * 0.34, cy - r * 0.5, cx - r * 0.5, cy + 0.1);
  ctx.moveTo(cx, cy - r * 0.98);
  ctx.quadraticCurveTo(cx + r * 0.34, cy - r * 0.5, cx + r * 0.5, cy + 0.1);
  ctx.stroke();
  // 受光高光
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  ctx.arc(cx - 0.2, cy + 0.1, r * 0.72, Math.PI * 1.12, Math.PI * 1.42);
  ctx.stroke();
}

function drawHead(ctx: CanvasRenderingContext2D, look: PedestrianLook, dy: number, facingAway?: boolean): void {
  const cy = -5.95 + dy;
  const r = 1.55;
  const hooded = look.gear === 'raincoat';

  // 兜帽后层 / 长发后层（衬在脸后面，垂到肩部）
  if (hooded) {
    const hoodGradient = ctx.createLinearGradient(-r - 0.6, cy - r, r + 0.6, cy + r);
    hoodGradient.addColorStop(0, shadeColor(look.gearColor, 0.12));
    hoodGradient.addColorStop(1, shadeColor(look.gearColor, -0.24));
    ctx.fillStyle = hoodGradient;
    ctx.beginPath();
    ctx.ellipse(0, cy + 0.12, r + 0.62, r + 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.36;
    ctx.stroke();
  } else if (!look.hasHat && look.hairVariant === 2) {
    ctx.fillStyle = shadeColor(look.hair, -0.12);
    ctx.beginPath();
    if (facingAway === false) {
      // 朝向镜头时长发落在后肩，露出正面的衣服和背带。
      ctx.roundRect(-r - 0.4, cy - 0.55, 1.15, 3.65, 0.55);
    } else {
      ctx.roundRect(-r - 0.22, cy - 0.55, (r + 0.22) * 2, r + 3.35, 0.9);
    }
    ctx.fill();
    ctx.strokeStyle = OUTLINE_SOFT;
    ctx.lineWidth = 0.32;
    ctx.stroke();
  }

  // 脖子
  ctx.fillStyle = shadeColor(look.skin, -0.16);
  ctx.beginPath();
  ctx.roundRect(-0.5, cy + 1.05, 1.0, 1.0, 0.3);
  ctx.fill();

  // 脸
  const faceGradient = ctx.createLinearGradient(-r, cy - r, r, cy + r);
  faceGradient.addColorStop(0, shadeColor(look.skin, 0.14));
  faceGradient.addColorStop(1, shadeColor(look.skin, -0.16));
  ctx.fillStyle = faceGradient;
  ctx.beginPath();
  ctx.arc(0, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();

  // 街道精灵以向右为基准。正面露出右脸，背面只在右侧留出一小段耳际。
  if (facingAway !== undefined && !hooded) {
    ctx.fillStyle = look.hair;
    ctx.beginPath();
    ctx.arc(0, cy, r, facingAway ? 0.38 : 2.1, Math.PI * 1.1);
    ctx.lineTo(facingAway ? 1.35 : -0.6, cy - 0.55);
    ctx.closePath();
    ctx.fill();
  }

  if (hooded) drawRainHoodFront(ctx, look, cy, r);
  else if (look.gear === 'winter_hat') drawWinterHat(ctx, look, cy, r);
  else if (look.hasHat) drawHat(ctx, look, cy, r, facingAway);
  else drawHair(ctx, look, cy, r);
}

// ============================================================================
// 人物整体
// ============================================================================

function paintPerson(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  pose: PedestrianPose,
  facingAway: boolean
): void {
  const rig = POSE_RIGS[pose];
  const dy = rig.bodyDy;
  // 雨衣：躯干与袖子整体换成雨衣颜色，兜帽盖住原来的帽子/发型
  const coatLook: PedestrianLook = look.gear === 'raincoat'
    ? { ...look, shirt: look.gearColor, hasHat: false }
    : look;
  const brolly = look.gear === 'umbrella' || look.gear === 'parasol';

  // 地面投影
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 1.72, 2.55, 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // 鞋尖朝前，随整个人物一起水平翻转。
  drawLeg(ctx, 0.62, rig.rightLeg.footX, 1.55 - rig.rightLeg.lift, look.pants, 1, 0.38);
  drawLeg(ctx, -0.62, rig.leftLeg.footX, 1.55 - rig.leftLeg.lift, look.pants, -1, 0.38);

  // 背向镜头时书包在躯干上层，面向镜头时只露出边缘和肩带。
  if (facingAway) drawTorso(ctx, coatLook, dy);
  if (facingAway && coatLook.gear === 'raincoat') drawRainCoatHem(ctx, coatLook, dy);
  if (look.bag === 'backpack') {
    const packGradient = ctx.createLinearGradient(0, -4.5 + dy, 0, -1.1 + dy);
    packGradient.addColorStop(0, shadeColor(look.bagColor, 0.16));
    packGradient.addColorStop(1, shadeColor(look.bagColor, -0.24));
    ctx.fillStyle = packGradient;
    ctx.beginPath();
    ctx.roundRect(-1.66, -4.48 + dy, 3.32, 3.4, 0.85);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.36;
    ctx.stroke();
  }

  if (!facingAway) drawTorso(ctx, coatLook, dy);
  if (!facingAway && coatLook.gear === 'raincoat') drawRainCoatHem(ctx, coatLook, dy);
  if (look.bag === 'backpack' && !facingAway) {
    ctx.strokeStyle = shadeColor(look.bagColor, -0.32);
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(-0.82, -4.05 + dy);
    ctx.quadraticCurveTo(-0.72, -2.7 + dy, -0.55, -1.25 + dy);
    ctx.moveTo(0.82, -4.05 + dy);
    ctx.quadraticCurveTo(0.72, -2.7 + dy, 0.55, -1.25 + dy);
    ctx.stroke();
  }

  // 手臂（雨衣为长袖）
  const longSleeves = coatLook.gear === 'raincoat';
  drawArm(ctx, coatLook, -1.2, -3.78 + dy, rig.leftArm, -1, dy, longSleeves);
  drawArm(ctx, coatLook, 1.2, -3.78 + dy, rig.rightArm, 1, dy, longSleeves);

  // 手提购物袋
  if (look.bag === 'shopper' && pose !== 'cheer') {
    const hand = rig.rightArm;
    drawShoppingBag(ctx, look.bagColor, hand.handX + 0.1, hand.handY + dy + 0.22);
  }

  // 围巾（雪天，压在衣领上、头部之前）
  if (look.gear === 'winter_hat') drawScarf(ctx, look, dy);

  // 头部略向前探，水平翻转时发型、帽子和身体一起转向。
  ctx.translate(0.24, 0);
  drawHead(ctx, coatLook, dy, facingAway);
  ctx.translate(-0.24, 0);

  // 雨伞 / 遮阳伞：举在头顶，伞柄落在左手位置
  if (brolly) drawBrolly(ctx, look, dy);
}

export function drawPedestrianSprite(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  pose: PedestrianPose,
  facingAway = false
): void {
  const brolly = look.gear === 'umbrella' || look.gear === 'parasol';
  const gearKey = look.gear === 'none' ? '-' : `${look.gear}:${look.gearColor}:${look.gearColor2}`;
  const key = `ped|${facingAway ? 'back' : 'front'}|${pose}|${look.skin}|${look.shirt}|${look.pants}|${look.hair}|${look.hairVariant}|${look.hasHat ? look.hatColor : '-'}|${look.bag}|${look.bag === 'none' ? '-' : look.bagColor}|${gearKey}`;
  // 打伞需要更高的画布给伞面留空间；毛线帽的绒球也要高一点
  const spriteWidth = brolly ? BROLLY_SPRITE_WIDTH : PERSON_SPRITE_WIDTH;
  const spriteHeight = brolly
    ? BROLLY_SPRITE_HEIGHT
    : look.gear === 'winter_hat' ? WINTER_HAT_SPRITE_HEIGHT : PERSON_SPRITE_HEIGHT;
  const sprite: CachedSprite = getSprite(key, spriteWidth, spriteHeight, (c) =>
    paintPerson(c, look, pose, facingAway)
  );
  drawSprite(ctx, sprite);
}

// ============================================================================
// 宠物狗
// ============================================================================

function paintDog(ctx: CanvasRenderingContext2D, color: string): void {
  // 投影
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 1.85, 3.7, 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // 尾巴
  ctx.strokeStyle = shadeColor(color, -0.1);
  ctx.lineWidth = 0.78;
  ctx.beginPath();
  ctx.moveTo(-2.85, -0.35);
  ctx.quadraticCurveTo(-3.75, -0.85, -3.85, -2.0);
  ctx.stroke();

  // 四肢
  ctx.fillStyle = shadeColor(color, -0.24);
  ctx.beginPath();
  ctx.roundRect(-2.35, 0.75, 0.82, 1.42, 0.35);
  ctx.roundRect(-1.2, 0.8, 0.82, 1.35, 0.35);
  ctx.roundRect(0.55, 0.8, 0.82, 1.35, 0.35);
  ctx.roundRect(1.55, 0.75, 0.82, 1.42, 0.35);
  ctx.fill();

  // 身体
  const bodyGradient = ctx.createLinearGradient(0, -1.25, 0, 1.15);
  bodyGradient.addColorStop(0, shadeColor(color, 0.26));
  bodyGradient.addColorStop(0.55, color);
  bodyGradient.addColorStop(1, shadeColor(color, -0.24));
  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  ctx.roundRect(-2.95, -1.2, 5.1, 2.25, 1.1);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();

  // 项圈
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(1.95, -0.95);
  ctx.lineTo(2.05, 0.65);
  ctx.stroke();

  // 头
  const headGradient = ctx.createLinearGradient(2.2, -2.2, 3.6, 0.5);
  headGradient.addColorStop(0, shadeColor(color, 0.3));
  headGradient.addColorStop(1, shadeColor(color, -0.12));
  ctx.fillStyle = headGradient;
  ctx.beginPath();
  ctx.arc(2.72, -0.85, 1.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();

  // 耳朵
  ctx.fillStyle = shadeColor(color, -0.28);
  ctx.beginPath();
  ctx.ellipse(2.18, -1.62, 0.48, 0.78, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(3.28, -1.62, 0.42, 0.72, 0.45, 0, Math.PI * 2);
  ctx.fill();

  // 口鼻
  ctx.fillStyle = shadeColor(color, -0.36);
  ctx.beginPath();
  ctx.roundRect(3.15, -0.78, 1.28, 0.92, 0.42);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(4.18, -0.5, 0.26, 0, Math.PI * 2);
  ctx.fill();

  // 眼睛
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(2.95, -1.12, 0.22, 0, Math.PI * 2);
  ctx.fill();
}

export function drawDogSprite(ctx: CanvasRenderingContext2D, seed: number): void {
  const color = DOG_PALETTE[Math.abs(Math.round(seed)) % DOG_PALETTE.length];
  const sprite = getSprite(`dog|${color}`, DOG_SPRITE_WIDTH, DOG_SPRITE_HEIGHT, (c) =>
    paintDog(c, color)
  );
  drawSprite(ctx, sprite);
}

// ============================================================================
// 特殊活动精灵：篮球 / 网球 / 足球 / 棒球 / 滑板 / 长椅 / 野餐 / 秋千 /
// 泳池游泳 / 海边游泳 / 沙滩巾日光浴
// 与街道行人同一画风（描边 + 明暗 + 投影），每项活动带专属道具与关键帧。
// ============================================================================

export type ActivitySpriteKind =
  | 'basketballA' | 'basketballB'
  | 'tennisReady' | 'tennisSwing'
  | 'soccerRun' | 'soccerKick'
  | 'baseballStance' | 'baseballSwing'
  | 'skateboard'
  | 'benchSit'
  | 'picnic'
  | 'swimA' | 'swimB'
  | 'beachSwimA' | 'beachSwimB'
  | 'playground'
  | 'beachMatFaceDown' | 'beachMatFaceUp';

export interface ActivitySpriteExtras {
  /** 沙滩巾颜色（仅 beachMat* 使用） */
  matColor?: string;
  /** 野餐毯样式下标（仅 picnic 使用） */
  blanketIndex?: number;
}

const ACTIVITY_SPRITE_SIZE: Record<ActivitySpriteKind, [number, number]> = {
  basketballA: [16, 20],
  basketballB: [16, 20],
  tennisReady: [24, 22],
  tennisSwing: [24, 22],
  soccerRun: [18, 18],
  soccerKick: [20, 18],
  baseballStance: [22, 22],
  baseballSwing: [24, 22],
  skateboard: [20, 18],
  benchSit: [26, 18],
  picnic: [28, 20],
  swimA: [18, 14],
  swimB: [18, 14],
  beachSwimA: [18, 14],
  beachSwimB: [18, 14],
  playground: [16, 22],
  beachMatFaceDown: [30, 18],
  beachMatFaceUp: [30, 18],
};

// 柔和的粉彩野餐毯配色
const PICNIC_BLANKET_COLORS = [
  { main: '#d4a5a5', accent: '#f5e6e6' }, // 烟粉
  { main: '#a5c4d4', accent: '#e6f0f5' }, // 雾蓝
  { main: '#b5d4a5', accent: '#e6f5e6' }, // 鼠尾草绿
  { main: '#d4cfa5', accent: '#f5f3e6' }, // 芥末黄
  { main: '#c4a5d4', accent: '#f0e6f5' }, // 薰衣草紫
  { main: '#d4b5a5', accent: '#f5ece6' }, // 暖米色
];
export const PICNIC_BLANKET_COUNT = PICNIC_BLANKET_COLORS.length;

// ----------------------------------------------------------------------------
// 通用小部件
// ----------------------------------------------------------------------------

function drawSoftShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.24
): void {
  ctx.fillStyle = `rgba(15, 23, 42, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 裸露/短袖手臂：肩 → 肘 → 手，可选短袖袖口 */
function drawSkinArm(
  ctx: CanvasRenderingContext2D,
  arm: ArmPose,
  skin: string,
  side: number,
  dy: number,
  sleeveColor?: string
): void {
  const shoulderX = side * 1.2;
  const shoulderY = -3.72 + dy;
  const elbowY = arm.elbowY + dy;
  const handY = arm.handY + dy;

  if (sleeveColor) {
    ctx.strokeStyle = shadeColor(sleeveColor, side > 0 ? -0.18 : 0.12);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(
      shoulderX + (arm.elbowX - shoulderX) * 0.45,
      shoulderY + (elbowY - shoulderY) * 0.45
    );
    ctx.stroke();
  }

  ctx.strokeStyle = shadeColor(skin, side > 0 ? -0.1 : 0.05);
  ctx.lineWidth = 0.82;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.quadraticCurveTo(
    (shoulderX + arm.elbowX) / 2 + side * 0.1,
    (shoulderY + elbowY) / 2,
    arm.elbowX,
    elbowY
  );
  ctx.lineTo(arm.handX, handY);
  ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(arm.handX, handY, 0.47, 0, Math.PI * 2);
  ctx.fill();
}

/** 裸露小腿（短裤/短裙搭配）：肤色腿 + 球袜 + 运动鞋 */
function drawSkinLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  footX: number,
  footY: number,
  skinColor: string,
  side: number,
  sockColor = '#f4f6f8',
  shoeColor = '#f4f6f8'
): void {
  const topHalf = 0.46;
  const bottomHalf = 0.34;
  const hipY = -0.85;

  const grad = ctx.createLinearGradient(hipX - topHalf, 0, hipX + topHalf, 0);
  grad.addColorStop(0, shadeColor(skinColor, side < 0 ? 0.12 : 0));
  grad.addColorStop(1, shadeColor(skinColor, side < 0 ? -0.08 : -0.22));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(hipX - topHalf, hipY);
  ctx.lineTo(footX - bottomHalf, footY - 0.35);
  ctx.lineTo(footX + bottomHalf, footY - 0.35);
  ctx.lineTo(hipX + topHalf, hipY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();

  // 球袜
  ctx.fillStyle = sockColor;
  ctx.beginPath();
  ctx.roundRect(footX - bottomHalf - 0.05, footY - 0.85, bottomHalf * 2 + 0.1, 0.46, 0.16);
  ctx.fill();

  // 运动鞋
  ctx.fillStyle = shoeColor;
  ctx.beginPath();
  ctx.roundRect(footX - 0.58, footY - 0.3, 1.16, 0.62, 0.28);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.26;
  ctx.stroke();
}

function drawBasketball(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.2, x, y, r * 1.1);
  grad.addColorStop(0, '#f59a52');
  grad.addColorStop(0.65, '#e0712a');
  grad.addColorStop(1, '#b55318');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 30, 8, 0.65)';
  ctx.lineWidth = 0.3;
  ctx.stroke();

  // 球缝
  ctx.strokeStyle = 'rgba(60, 30, 8, 0.55)';
  ctx.lineWidth = 0.26;
  ctx.beginPath();
  ctx.arc(x, y, r, -0.15, Math.PI + 0.15);
  ctx.moveTo(x - r, y);
  ctx.lineTo(x + r, y);
  ctx.stroke();
}

function drawSoccerBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r * 1.05);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.75, '#e7ebf0');
  grad.addColorStop(1, '#c3ccd6');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)';
  ctx.lineWidth = 0.28;
  ctx.stroke();

  // 黑色五边形斑块
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 遮阳帽（网球） */
function drawVisor(ctx: CanvasRenderingContext2D, color: string, cy: number, r: number): void {
  const grad = ctx.createLinearGradient(-r, cy - r, r, cy);
  grad.addColorStop(0, shadeColor(color, 0.2));
  grad.addColorStop(1, shadeColor(color, -0.12));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, cy - 0.12, r + 0.06, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.3;
  ctx.stroke();

  ctx.fillStyle = shadeColor(color, -0.18);
  ctx.beginPath();
  ctx.ellipse(0, cy - 0.05, r + 0.42, 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.26;
  ctx.stroke();
}

/** 棒球帽（帽檐偏向一侧，形成朝向感） */
function drawBallCap(ctx: CanvasRenderingContext2D, color: string, cx: number, cy: number, r: number): void {
  const grad = ctx.createLinearGradient(cx - r, cy - r - 0.4, cx + r, cy);
  grad.addColorStop(0, shadeColor(color, 0.24));
  grad.addColorStop(1, shadeColor(color, -0.18));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy - 0.12, r + 0.06, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();

  ctx.fillStyle = shadeColor(color, -0.28);
  ctx.beginPath();
  ctx.ellipse(cx + 0.55, cy - 0.1, r + 0.14, 0.5, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.24;
  ctx.stroke();
}

function drawTennisRacket(
  ctx: CanvasRenderingContext2D,
  handX: number,
  handY: number,
  angle: number
): void {
  const handleLen = 2.5;
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);

  // 拍柄
  ctx.strokeStyle = '#3d4652';
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(handleLen, 0);
  ctx.stroke();

  // 拍框
  const frameX = handleLen + 1.2;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(frameX, 0, 1.28, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2f7d4f';
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // 拍线
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.62)';
  ctx.lineWidth = 0.22;
  ctx.beginPath();
  ctx.moveTo(frameX - 0.55, -1.1);
  ctx.lineTo(frameX - 0.55, 1.1);
  ctx.moveTo(frameX + 0.55, -1.1);
  ctx.lineTo(frameX + 0.55, 1.1);
  ctx.moveTo(frameX - 1.05, 0);
  ctx.lineTo(frameX + 1.05, 0);
  ctx.stroke();

  ctx.restore();
}

function drawBaseballBat(
  ctx: CanvasRenderingContext2D,
  handX: number,
  handY: number,
  angle: number,
  length = 3.35
): void {
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);

  // 握柄
  ctx.strokeStyle = '#5c4630';
  ctx.lineWidth = 0.52;
  ctx.beginPath();
  ctx.moveTo(-0.12, 0);
  ctx.lineTo(length * 0.42, 0);
  ctx.stroke();

  // 木色棒身
  ctx.strokeStyle = '#c9965a';
  ctx.lineWidth = 0.92;
  ctx.beginPath();
  ctx.moveTo(length * 0.32, 0);
  ctx.lineTo(length, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 60, 30, 0.45)';
  ctx.lineWidth = 0.26;
  ctx.beginPath();
  ctx.moveTo(length * 0.35, -0.36);
  ctx.lineTo(length, -0.36);
  ctx.stroke();

  // 握把末端圆头
  ctx.fillStyle = '#5c4630';
  ctx.beginPath();
  ctx.arc(0, 0, 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ----------------------------------------------------------------------------
// 球类运动
// ----------------------------------------------------------------------------

/**
 * 篮球：球衣 + 短裤 + 球鞋，两帧运球（球在低位 / 提到手边）
 */
function paintBasketballPlayer(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  ballUp: boolean
): void {
  const dy = -0.12;
  drawSoftShadow(ctx, 0, 1.7, 2.8, 1.15);

  // 运动短裤
  const shortsGrad = ctx.createLinearGradient(-1.32, 0, 1.32, 0);
  shortsGrad.addColorStop(0, shadeColor(look.pants, 0.16));
  shortsGrad.addColorStop(1, shadeColor(look.pants, -0.24));
  ctx.fillStyle = shortsGrad;
  ctx.beginPath();
  ctx.roundRect(-1.32, -1.35, 2.64, 1.85, 0.5);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();

  // 双腿（肤色）+ 球鞋
  for (const side of [-1, 1] as const) {
    const hipX = side * 0.65;
    const footX = side * 1.04;
    const footY = 1.52;
    const legGrad = ctx.createLinearGradient(hipX - 0.44, 0, hipX + 0.44, 0);
    legGrad.addColorStop(0, shadeColor(look.skin, side < 0 ? 0.1 : 0));
    legGrad.addColorStop(1, shadeColor(look.skin, side < 0 ? -0.06 : -0.2));
    ctx.fillStyle = legGrad;
    ctx.beginPath();
    ctx.moveTo(hipX - 0.44, -0.85);
    ctx.lineTo(footX - 0.34, footY - 0.35);
    ctx.lineTo(footX + 0.34, footY - 0.35);
    ctx.lineTo(hipX + 0.44, -0.85);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.32;
    ctx.stroke();

    // 球鞋
    ctx.fillStyle = '#f4f6f8';
    ctx.beginPath();
    ctx.roundRect(footX - 0.58, footY - 0.26, 1.16, 0.64, 0.28);
    ctx.fill();
    ctx.strokeStyle = OUTLINE_SOFT;
    ctx.lineWidth = 0.28;
    ctx.stroke();
    // 鞋底撞色
    ctx.fillStyle = shadeColor(look.pants, -0.2);
    ctx.beginPath();
    ctx.roundRect(footX - 0.58, footY + 0.24, 1.16, 0.2, 0.1);
    ctx.fill();
  }

  // 球衣躯干
  drawTorso(ctx, look, dy);
  // 背心领口
  ctx.fillStyle = shadeColor(look.skin, -0.06);
  ctx.beginPath();
  ctx.moveTo(-0.42, -4.27 + dy);
  ctx.lineTo(0, -3.55 + dy);
  ctx.lineTo(0.42, -4.27 + dy);
  ctx.closePath();
  ctx.fill();

  // 双臂：左臂护球，右臂运球
  drawSkinArm(ctx, { elbowX: -1.72, elbowY: -2.55, handX: -1.42, handY: -1.15 }, look.skin, -1, dy);
  const rightArm = ballUp
    ? { elbowX: 1.86, elbowY: -2.85, handX: 2.52, handY: -2.05 }
    : { elbowX: 1.88, elbowY: -2.95, handX: 2.48, handY: -0.95 };
  drawSkinArm(ctx, rightArm, look.skin, 1, dy);

  // 头
  drawHead(ctx, look, dy);

  // 篮球
  drawBasketball(ctx, 2.92, ballUp ? -2.3 : 0.62, 1.5);
}

/**
 * 网球：白色遮阳帽 + 短裙 + 球拍，两帧（准备 / 挥拍）
 */
function paintTennisPlayer(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  swing: boolean
): void {
  const dy = -0.08;
  drawSoftShadow(ctx, 0, 1.7, 2.65, 1.05);

  // 双腿（白袜白鞋）
  drawSkinLeg(ctx, -0.62, -0.95, 1.5, look.skin, -1, '#f4f6f8', '#f4f6f8');
  drawSkinLeg(ctx, 0.62, 0.95, 1.5, look.skin, 1, '#f4f6f8', '#f4f6f8');

  // 白色网球裙
  const skirtGrad = ctx.createLinearGradient(0, -1.45, 0, 0.2);
  skirtGrad.addColorStop(0, '#ffffff');
  skirtGrad.addColorStop(1, '#cfd6dd');
  ctx.fillStyle = skirtGrad;
  ctx.beginPath();
  ctx.moveTo(-1.12, -1.4);
  ctx.lineTo(1.12, -1.4);
  ctx.lineTo(1.72, 0.05);
  ctx.quadraticCurveTo(0, 0.42, -1.72, 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.lineWidth = 0.28;
  ctx.beginPath();
  ctx.moveTo(-0.55, -1.2);
  ctx.lineTo(-0.7, 0.18);
  ctx.moveTo(0.55, -1.2);
  ctx.lineTo(0.7, 0.18);
  ctx.stroke();

  // 球衣躯干
  drawTorso(ctx, look, dy);

  // 双臂 + 球拍
  if (swing) {
    drawSkinArm(ctx, { elbowX: -1.68, elbowY: -2.6, handX: -1.55, handY: -1.15 }, look.skin, -1, dy, look.shirt);
    drawSkinArm(ctx, { elbowX: 1.95, elbowY: -3.55, handX: 2.6, handY: -4.25 }, look.skin, 1, dy, look.shirt);
    drawTennisRacket(ctx, 2.62, -4.3 + dy, -0.72);
  } else {
    drawSkinArm(ctx, { elbowX: -1.66, elbowY: -2.55, handX: -1.5, handY: -1.15 }, look.skin, -1, dy, look.shirt);
    drawSkinArm(ctx, { elbowX: 1.82, elbowY: -2.72, handX: 2.32, handY: -1.95 }, look.skin, 1, dy, look.shirt);
    drawTennisRacket(ctx, 2.34, -1.98 + dy, -0.78);
  }

  // 头 + 白色遮阳帽
  drawHead(ctx, look, dy);
  drawVisor(ctx, '#ffffff', -5.95 + dy, 1.55);
}

/**
 * 足球：球衣 + 短裤 + 球袜，两帧（带球跑动 / 起脚射门带足球）
 */
function paintSoccerPlayer(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  kick: boolean
): void {
  const dy = kick ? -0.06 : -0.22;
  drawSoftShadow(ctx, 0, 1.7, 2.75, 1.1);

  // 运动短裤
  const shortsGrad = ctx.createLinearGradient(-1.28, 0, 1.28, 0);
  shortsGrad.addColorStop(0, shadeColor(look.pants, 0.16));
  shortsGrad.addColorStop(1, shadeColor(look.pants, -0.24));
  ctx.fillStyle = shortsGrad;
  ctx.beginPath();
  ctx.roundRect(-1.28, -1.35, 2.56, 1.7, 0.45);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();

  if (kick) {
    // 支撑腿
    drawSkinLeg(ctx, -0.62, -0.82, 1.52, look.skin, -1, '#f4f6f8', '#232a35');
    // 踢球腿（两段折线摆腿）
    ctx.strokeStyle = shadeColor(look.skin, -0.04);
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(0.62, -0.72 + dy);
    ctx.lineTo(1.72, -0.12 + dy);
    ctx.lineTo(2.42, 0.82 + dy);
    ctx.stroke();
    // 球袜与球鞋
    ctx.fillStyle = '#f4f6f8';
    ctx.beginPath();
    ctx.arc(2.3, 0.62 + dy, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#232a35';
    ctx.beginPath();
    ctx.ellipse(2.72, 1.08 + dy, 0.62, 0.44, 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 支撑腿
    drawSkinLeg(ctx, -0.62, -0.98, 1.5, look.skin, -1, '#f4f6f8', '#232a35');
    // 抬起的右腿（跑动迈步）
    ctx.strokeStyle = shadeColor(look.skin, -0.06);
    ctx.lineWidth = 0.92;
    ctx.beginPath();
    ctx.moveTo(0.62, -0.7 + dy);
    ctx.quadraticCurveTo(0.95, -0.1 + dy, 0.85, 0.55);
    ctx.stroke();
    ctx.fillStyle = '#f4f6f8';
    ctx.beginPath();
    ctx.arc(0.84, 0.42, 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#232a35';
    ctx.beginPath();
    ctx.roundRect(0.28, 0.52, 1.2, 0.6, 0.28);
    ctx.fill();
  }

  // 球衣躯干
  drawTorso(ctx, look, dy);

  // 摆动的双臂
  const leftArm = kick
    ? { elbowX: -1.7, elbowY: -2.6, handX: -1.85, handY: -1.15 }
    : { elbowX: -1.66, elbowY: -2.5, handX: -1.62, handY: -0.95 };
  const rightArm = kick
    ? { elbowX: 1.72, elbowY: -2.82, handX: 1.38, handY: -1.6 }
    : { elbowX: 1.64, elbowY: -2.74, handX: 1.36, handY: -1.45 };
  drawSkinArm(ctx, leftArm, look.skin, -1, dy, look.shirt);
  drawSkinArm(ctx, rightArm, look.skin, 1, dy, look.shirt);

  // 头
  drawHead(ctx, look, dy);

  // 足球（射门帧）
  if (kick) drawSoccerBall(ctx, 3.0, 1.22, 1.15);
}

/**
 * 棒球：白色细条纹球衣 + 球帽 + 木质球棒，两帧（准备 / 挥棒）
 */
function paintBaseballPlayer(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  swing: boolean
): void {
  const dy = -0.05;
  drawSoftShadow(ctx, 0, 1.72, 2.7, 1.1);

  // 长裤
  drawLeg(ctx, 0.62, 0.85, 1.55, look.pants, 1);
  drawLeg(ctx, -0.62, -0.85, 1.55, look.pants, -1);

  // 白色球衣
  const uniformLook: PedestrianLook = { ...look, shirt: '#f2f4f6' };
  drawTorso(ctx, uniformLook, dy);
  // 球衣细条纹
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
  ctx.lineWidth = 0.22;
  ctx.beginPath();
  for (const sx of [-0.75, -0.35, 0.05, 0.45, 0.85]) {
    ctx.moveTo(sx, -3.95 + dy);
    ctx.lineTo(sx * 0.9, -1.0 + dy);
  }
  ctx.stroke();
  // 腰带
  ctx.fillStyle = '#2b3440';
  ctx.beginPath();
  ctx.roundRect(-1.02, -1.18 + dy, 2.04, 0.4, 0.16);
  ctx.fill();

  // 双臂持棒
  if (swing) {
    drawSkinArm(ctx, { elbowX: 1.55, elbowY: -3.85, handX: 2.3, handY: -3.35 }, look.skin, -1, dy, '#f2f4f6');
    drawSkinArm(ctx, { elbowX: 1.78, elbowY: -3.2, handX: 2.42, handY: -3.42 }, look.skin, 1, dy, '#f2f4f6');
  } else {
    drawSkinArm(ctx, { elbowX: -0.35, elbowY: -4.05, handX: 1.02, handY: -3.82 }, look.skin, -1, dy, '#f2f4f6');
    drawSkinArm(ctx, { elbowX: 1.78, elbowY: -3.55, handX: 1.28, handY: -3.86 }, look.skin, 1, dy, '#f2f4f6');
  }

  // 头 + 棒球帽（取球迷衫色）
  drawHead(ctx, look, dy);
  drawBallCap(ctx, look.shirt, 0, -5.95 + dy, 1.55);

  // 球棒最后绘制，保证在头部 / 帽檐前方清晰可见
  if (swing) {
    drawBaseballBat(ctx, 2.46, -3.42 + dy, -0.32, 3.55);
  } else {
    drawBaseballBat(ctx, 1.16, -3.84 + dy, -1.16, 3.55);
  }
}

/**
 * 滑板：侧身站在滑板上，双臂平举保持平衡，戴深色头盔
 */
function paintSkateboarder(ctx: CanvasRenderingContext2D, look: PedestrianLook): void {
  const dy = -0.55;
  drawSoftShadow(ctx, 0.3, 3.5, 5.4, 1.6, 0.22);

  // 滑板板面
  const deckGrad = ctx.createLinearGradient(0, 2.0, 0, 3.55);
  deckGrad.addColorStop(0, '#c9965f');
  deckGrad.addColorStop(1, '#8d5c33');
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.roundRect(-4.7, 2.1, 9.4, 1.35, 0.62);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();

  // 支架与轮子
  ctx.fillStyle = '#2b3440';
  ctx.beginPath();
  ctx.roundRect(-3.3, 3.25, 1.5, 0.55, 0.2);
  ctx.roundRect(1.8, 3.25, 1.5, 0.55, 0.2);
  ctx.fill();
  ctx.fillStyle = '#f2d15c';
  ctx.beginPath();
  ctx.arc(-2.55, 4.1, 0.62, 0, Math.PI * 2);
  ctx.arc(2.55, 4.1, 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.24;
  ctx.stroke();

  // 弯曲的双腿（踩在板上）
  ctx.strokeStyle = shadeColor(look.pants, 0.06);
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(-0.6, -0.6 + dy);
  ctx.quadraticCurveTo(-1.75, -0.2 + dy, -1.35, 1.05);
  ctx.lineTo(-1.2, 1.95);
  ctx.moveTo(0.6, -0.6 + dy);
  ctx.quadraticCurveTo(1.75, -0.2 + dy, 1.35, 1.05);
  ctx.lineTo(1.2, 1.95);
  ctx.stroke();

  // 板鞋
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.roundRect(-1.95, 1.75, 1.7, 0.72, 0.32);
  ctx.roundRect(0.25, 1.75, 1.7, 0.72, 0.32);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.26;
  ctx.stroke();

  // 躯干
  drawTorso(ctx, look, dy);

  // 平举的双臂
  drawSkinArm(ctx, { elbowX: -2.0, elbowY: -2.55, handX: -2.95, handY: -2.2 }, look.skin, -1, dy, look.shirt);
  drawSkinArm(ctx, { elbowX: 2.0, elbowY: -2.55, handX: 2.95, handY: -2.2 }, look.skin, 1, dy, look.shirt);

  // 头 + 头盔
  drawHead(ctx, look, dy);
  const cy = -5.95 + dy;
  const r = 1.55;
  const helmetGrad = ctx.createLinearGradient(-r, cy - r, r, cy + r);
  helmetGrad.addColorStop(0, '#4b5666');
  helmetGrad.addColorStop(1, '#222a35');
  ctx.fillStyle = helmetGrad;
  ctx.beginPath();
  ctx.arc(0, cy - 0.1, r + 0.07, Math.PI * 0.95, Math.PI * 2.05);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-0.45, cy - 0.55, 0.55, 0.28, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

// ----------------------------------------------------------------------------
// 公园休闲
// ----------------------------------------------------------------------------

/**
 * 坐在公园长椅上：木条靠背 + 座板 + 金属扶手，双腿自然下垂
 */
function paintBenchSitter(ctx: CanvasRenderingContext2D, look: PedestrianLook): void {
  drawSoftShadow(ctx, 0.3, 4.55, 8.3, 1.45, 0.2);

  // 长椅靠背
  const backGrad = ctx.createLinearGradient(0, -2.0, 0, -0.6);
  backGrad.addColorStop(0, '#c08f58');
  backGrad.addColorStop(1, '#8f6136');
  ctx.fillStyle = backGrad;
  ctx.beginPath();
  ctx.roundRect(-5.95, -2.0, 11.9, 1.3, 0.42);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.38;
  ctx.stroke();
  // 靠背竖条纹理
  ctx.strokeStyle = 'rgba(74, 52, 28, 0.38)';
  ctx.lineWidth = 0.28;
  ctx.beginPath();
  for (let x = -4.6; x <= 4.6; x += 1.15) {
    ctx.moveTo(x, -1.82);
    ctx.lineTo(x, -0.86);
  }
  ctx.stroke();

  // 金属椅架（两侧扶手与椅脚）
  for (const side of [-1, 1] as const) {
    ctx.fillStyle = '#39424f';
    ctx.beginPath();
    ctx.roundRect(side * 5.45 - 0.42, -1.7, 0.84, 6.0, 0.3);
    ctx.fill();
    ctx.strokeStyle = OUTLINE_SOFT;
    ctx.lineWidth = 0.26;
    ctx.stroke();
    // 扶手横杆
    ctx.fillStyle = '#39424f';
    ctx.beginPath();
    ctx.roundRect(side * 5.45 - 0.6, -0.95, 1.35, 0.58, 0.28);
    ctx.fill();
  }

  // 座板
  const seatGrad = ctx.createLinearGradient(0, 0.85, 0, 2.3);
  seatGrad.addColorStop(0, '#b98450');
  seatGrad.addColorStop(1, '#8a5a2e');
  ctx.fillStyle = seatGrad;
  ctx.beginPath();
  ctx.roundRect(-6.2, 0.85, 12.4, 1.45, 0.45);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.4;
  ctx.stroke();
  // 座板木缝
  ctx.strokeStyle = 'rgba(74, 52, 28, 0.4)';
  ctx.lineWidth = 0.28;
  ctx.beginPath();
  ctx.moveTo(-5.8, 1.58);
  ctx.lineTo(5.8, 1.58);
  ctx.stroke();

  // 坐着的人
  const dy = 1.55;
  // 大腿（压在座板前缘）
  const thighGrad = ctx.createLinearGradient(-1.25, 1.1, 1.25, 2.4);
  thighGrad.addColorStop(0, shadeColor(look.pants, 0.14));
  thighGrad.addColorStop(1, shadeColor(look.pants, -0.2));
  ctx.fillStyle = thighGrad;
  ctx.beginPath();
  ctx.roundRect(-1.25, 1.15, 2.5, 1.15, 0.52);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.34;
  ctx.stroke();

  // 小腿与鞋
  for (const side of [-1, 1] as const) {
    ctx.strokeStyle = shadeColor(look.pants, side < 0 ? 0.06 : -0.14);
    ctx.lineWidth = 0.92;
    ctx.beginPath();
    ctx.moveTo(side * 0.68, 1.95);
    ctx.lineTo(side * 0.74, 3.55);
    ctx.stroke();
    ctx.fillStyle = '#1b222c';
    ctx.beginPath();
    ctx.roundRect(side * 0.74 - 0.58, 3.5, 1.16, 0.62, 0.28);
    ctx.fill();
    ctx.strokeStyle = OUTLINE_SOFT;
    ctx.lineWidth = 0.26;
    ctx.stroke();
  }

  // 躯干与头
  drawTorso(ctx, look, dy);
  // 双手搭在腿上
  drawArm(ctx, look, -1.16, -3.78 + dy, { elbowX: -1.62, elbowY: -2.75, handX: -1.02, handY: -1.32 }, -1, dy);
  drawArm(ctx, look, 1.16, -3.78 + dy, { elbowX: 1.62, elbowY: -2.75, handX: 1.02, handY: -1.32 }, 1, dy);
  drawHead(ctx, look, dy);
}

/**
 * 野餐：格纹野餐毯 + 盘腿坐着的人 + 藤编野餐篮
 */
function paintPicnicker(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  blanketIndex: number
): void {
  const blanket = PICNIC_BLANKET_COLORS[blanketIndex % PICNIC_BLANKET_COLORS.length];
  const bx = -10.6;
  const by = -1.4;
  const bw = 21.2;
  const bh = 10.6;

  // 投影
  drawSoftShadow(ctx, 0.6, 5.3, 11.2, 4.4, 0.18);

  // 野餐毯
  const bg = ctx.createLinearGradient(0, by, 0, by + bh);
  bg.addColorStop(0, shadeColor(blanket.main, 0.12));
  bg.addColorStop(1, shadeColor(blanket.main, -0.14));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 1.1);
  ctx.fill();

  // 格纹
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 1.1);
  ctx.clip();
  ctx.fillStyle = blanket.accent;
  ctx.globalAlpha = 0.55;
  const cols = 3;
  const rows = 2;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if ((c + r) % 2 === 0) {
        ctx.fillRect(bx + (c * bw) / cols, by + (r * bh) / rows, bw / cols, bh / rows);
      }
    }
  }
  ctx.restore();

  ctx.strokeStyle = shadeColor(blanket.main, -0.34);
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 1.1);
  ctx.stroke();

  // 野餐篮
  const basketGrad = ctx.createLinearGradient(0, 1.9, 0, 4.9);
  basketGrad.addColorStop(0, '#c79a5f');
  basketGrad.addColorStop(1, '#8a5f33');
  ctx.fillStyle = basketGrad;
  ctx.beginPath();
  ctx.roundRect(5.4, 1.9, 4.4, 3.0, 0.55);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();
  // 篮盖
  ctx.fillStyle = shadeColor('#c79a5f', 0.18);
  ctx.beginPath();
  ctx.roundRect(5.25, 1.45, 4.7, 1.0, 0.42);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();
  // 提手
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 0.38;
  ctx.beginPath();
  ctx.arc(7.6, 1.5, 1.35, Math.PI, Math.PI * 2);
  ctx.stroke();
  // 编织纹
  ctx.strokeStyle = 'rgba(74, 52, 28, 0.4)';
  ctx.lineWidth = 0.26;
  ctx.beginPath();
  ctx.moveTo(5.8, 3.0);
  ctx.lineTo(9.4, 3.0);
  ctx.moveTo(5.8, 3.8);
  ctx.lineTo(9.4, 3.8);
  ctx.stroke();
  // 旁边的小餐盘
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.ellipse(4.5, 3.6, 0.85, 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.24;
  ctx.stroke();

  // 盘腿坐着的人
  ctx.save();
  ctx.translate(-1.7, 0);
  const dy = 0.5;
  drawSoftShadow(ctx, 0, 2.35, 3.0, 1.35, 0.14);
  // 交叉盘腿
  ctx.strokeStyle = shadeColor(look.pants, -0.1);
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-1.15, 1.05);
  ctx.quadraticCurveTo(0.2, 2.6, 1.75, 2.75);
  ctx.moveTo(1.15, 1.05);
  ctx.quadraticCurveTo(-0.2, 2.6, -1.75, 2.75);
  ctx.stroke();
  // 脚
  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.arc(1.95, 2.82, 0.46, 0, Math.PI * 2);
  ctx.arc(-1.95, 2.82, 0.46, 0, Math.PI * 2);
  ctx.fill();
  // 躯干
  drawTorso(ctx, look, dy);
  // 手放在腿上
  drawArm(ctx, look, -1.16, -3.78 + dy, { elbowX: -1.64, elbowY: -2.7, handX: -1.0, handY: -1.45 }, -1, dy);
  drawArm(ctx, look, 1.16, -3.78 + dy, { elbowX: 1.64, elbowY: -2.7, handX: 1.0, handY: -1.45 }, 1, dy);
  // 头
  drawHead(ctx, look, dy);
  ctx.restore();
}

/**
 * 荡秋千的小孩：麻绳 + 木座板 + 双手抓绳的小人；本地枢轴在 (0, -10)，
 * 由调用方按摆动相位绕枢轴旋转。
 */
function paintPlaygroundKid(ctx: CanvasRenderingContext2D, look: PedestrianLook): void {
  const pivotY = -10;

  // 地面投影
  drawSoftShadow(ctx, 0, 7.2, 2.6, 1.0, 0.18);

  // 秋千绳（从顶部悬挂点向下张开）
  ctx.strokeStyle = '#6b7280';
  ctx.lineWidth = 0.42;
  ctx.beginPath();
  ctx.moveTo(-0.7, pivotY);
  ctx.lineTo(-1.6, 1.7);
  ctx.moveTo(0.7, pivotY);
  ctx.lineTo(1.6, 1.7);
  ctx.stroke();

  // 座板
  const seatGrad = ctx.createLinearGradient(0, 1.2, 0, 2.15);
  seatGrad.addColorStop(0, '#b98450');
  seatGrad.addColorStop(1, '#8a5a2e');
  ctx.fillStyle = seatGrad;
  ctx.beginPath();
  ctx.roundRect(-2.15, 1.25, 4.3, 0.9, 0.35);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();

  // 悬垂的小腿与童鞋
  ctx.strokeStyle = shadeColor(look.pants, 0.04);
  ctx.lineWidth = 0.82;
  ctx.beginPath();
  ctx.moveTo(-0.55, 1.15);
  ctx.quadraticCurveTo(-1.15, 1.9, -0.75, 2.55);
  ctx.moveTo(0.55, 1.15);
  ctx.quadraticCurveTo(1.15, 1.9, 0.75, 2.55);
  ctx.stroke();
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.roundRect(-1.2, 2.45, 0.95, 0.55, 0.26);
  ctx.roundRect(0.25, 2.45, 0.95, 0.55, 0.26);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.24;
  ctx.stroke();

  // 躯干（略缩小的童装）
  const dy = 1.5;
  drawTorso(ctx, look, dy);

  // 双手上举抓绳（手的位置贴着绳索）
  for (const side of [-1, 1] as const) {
    const ropeX = 0.7 + 0.9 * (-3.95 + 10) / 11.7;
    ctx.strokeStyle = shadeColor(look.shirt, side > 0 ? -0.18 : 0.12);
    ctx.lineWidth = 0.78;
    ctx.beginPath();
    ctx.moveTo(side * 1.12, -3.5 + dy);
    ctx.lineTo(side * (ropeX + 0.05), -3.15);
    ctx.stroke();
    ctx.strokeStyle = shadeColor(look.skin, -0.05);
    ctx.lineWidth = 0.68;
    ctx.beginPath();
    ctx.moveTo(side * (ropeX + 0.05), -3.15);
    ctx.lineTo(side * ropeX, -3.95);
    ctx.stroke();
    ctx.fillStyle = look.skin;
    ctx.beginPath();
    ctx.arc(side * ropeX, -3.98, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 头（童身比例略大）
  drawHead(ctx, look, 2.35);
}

// ----------------------------------------------------------------------------
// 水上活动
// ----------------------------------------------------------------------------

/** 泳池游泳：泳帽 + 泳镜 + 两帧交替划水（只有头和手臂露出水面） */
function paintPoolSwimmer(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  leftUp: boolean
): void {
  // 水面涟漪
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 1.55, 5.4, 2.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(59, 130, 246, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 1.35, 4.3, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 泳衣肩部（露出水面的一小截）
  ctx.fillStyle = shadeColor(look.shirt, -0.05);
  ctx.beginPath();
  ctx.roundRect(-1.75, -0.35, 3.5, 1.5, 0.7);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.34;
  ctx.stroke();

  // 划水手臂
  for (const side of [-1, 1] as const) {
    const isUp = side < 0 ? leftUp : !leftUp;
    if (isUp) {
      // 出水划臂
      ctx.strokeStyle = shadeColor(look.skin, 0.04);
      ctx.lineWidth = 0.88;
      ctx.beginPath();
      ctx.moveTo(side * 1.5, 0.15);
      ctx.quadraticCurveTo(side * 3.1, -1.35, side * 4.15, 0.55);
      ctx.stroke();
      ctx.fillStyle = look.skin;
      ctx.beginPath();
      ctx.arc(side * 4.25, 0.7, 0.46, 0, Math.PI * 2);
      ctx.fill();
      // 入水水花
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(side * 4.2, 1.35, 0.8, 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 水下恢复的手臂（半透明）
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = look.skin;
      ctx.lineWidth = 0.82;
      ctx.beginPath();
      ctx.moveTo(side * 1.45, 0.5);
      ctx.lineTo(side * 2.7, 1.15);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 头部
  const cy = -1.5;
  const r = 1.55;
  const faceGrad = ctx.createLinearGradient(-r, cy - r, r, cy + r);
  faceGrad.addColorStop(0, shadeColor(look.skin, 0.14));
  faceGrad.addColorStop(1, shadeColor(look.skin, -0.16));
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(0, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();

  // 泳帽（取上衣色）
  const capGrad = ctx.createLinearGradient(-r, cy - r - 0.3, r, cy);
  capGrad.addColorStop(0, shadeColor(look.shirt, 0.28));
  capGrad.addColorStop(1, shadeColor(look.shirt, -0.16));
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.arc(0, cy - 0.12, r + 0.07, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.34;
  ctx.stroke();

  // 泳镜
  ctx.fillStyle = '#243040';
  ctx.beginPath();
  ctx.roundRect(-1.28, cy - 0.05, 1.12, 0.7, 0.3);
  ctx.roundRect(0.16, cy - 0.05, 1.12, 0.7, 0.3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.roundRect(-1.1, cy + 0.05, 0.42, 0.24, 0.12);
  ctx.roundRect(0.34, cy + 0.05, 0.42, 0.24, 0.12);
  ctx.fill();
  // 绑带
  ctx.strokeStyle = '#243040';
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  ctx.moveTo(-1.3, cy + 0.3);
  ctx.lineTo(-r, cy + 0.2);
  ctx.moveTo(1.3, cy + 0.3);
  ctx.lineTo(r, cy + 0.2);
  ctx.stroke();
}

/** 海边游泳：湿发 + 更宽的海面波纹 + 两帧自由泳划臂 */
function paintBeachSwimmer(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  leftUp: boolean
): void {
  // 水面涟漪
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 1.55, 5.9, 2.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(30, 100, 180, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 1.3, 4.9, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 划水手臂
  for (const side of [-1, 1] as const) {
    const isUp = side < 0 ? leftUp : !leftUp;
    if (isUp) {
      ctx.strokeStyle = shadeColor(look.skin, 0.04);
      ctx.lineWidth = 0.92;
      ctx.beginPath();
      ctx.moveTo(side * 1.5, 0.1);
      ctx.quadraticCurveTo(side * 3.2, -1.45, side * 4.25, 0.5);
      ctx.stroke();
      ctx.fillStyle = look.skin;
      ctx.beginPath();
      ctx.arc(side * 4.35, 0.66, 0.48, 0, Math.PI * 2);
      ctx.fill();
      // 拍水水花
      ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.beginPath();
      ctx.ellipse(side * 4.3, 1.35, 0.85, 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = look.skin;
      ctx.lineWidth = 0.82;
      ctx.beginPath();
      ctx.moveTo(side * 1.45, 0.45);
      ctx.lineTo(side * 2.75, 1.1);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 头部 + 湿发
  const cy = -1.1;
  const r = 1.55;
  const faceGrad = ctx.createLinearGradient(-r, cy - r, r, cy + r);
  faceGrad.addColorStop(0, shadeColor(look.skin, 0.14));
  faceGrad.addColorStop(1, shadeColor(look.skin, -0.16));
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(0, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();

  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.arc(0, cy - 0.14, r + 0.06, Math.PI * 0.96, Math.PI * 2.04);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.32;
  ctx.stroke();
  // 湿发高光
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 0.32;
  ctx.beginPath();
  ctx.arc(-0.35, cy - 0.25, r - 0.45, Math.PI * 1.1, Math.PI * 1.6);
  ctx.stroke();
}

/** 沙滩巾日光浴：条纹沙滩巾 + 躺卧的人（趴/仰两版，头朝 -x 脚朝 +x） */
function paintBeachMat(
  ctx: CanvasRenderingContext2D,
  look: PedestrianLook,
  matColor: string,
  faceDown: boolean
): void {
  // 投影
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0.4, 1.1, 11.6, 5.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 沙滩巾
  const matGrad = ctx.createLinearGradient(0, -5.2, 0, 5.2);
  matGrad.addColorStop(0, shadeColor(matColor, 0.2));
  matGrad.addColorStop(0.5, matColor);
  matGrad.addColorStop(1, shadeColor(matColor, -0.16));
  ctx.fillStyle = matGrad;
  ctx.beginPath();
  ctx.roundRect(-11, -5.2, 22, 10.4, 0.85);
  ctx.fill();
  // 两端条纹
  ctx.fillStyle = shadeColor(matColor, -0.24);
  for (const sx of [-7.6, -5.6, 5.6, 7.6]) {
    ctx.fillRect(sx - 0.55, -4.85, 1.1, 9.7);
  }
  ctx.strokeStyle = shadeColor(matColor, -0.36);
  ctx.lineWidth = 0.42;
  ctx.beginPath();
  ctx.roundRect(-11, -5.2, 22, 10.4, 0.85);
  ctx.stroke();

  // 双腿
  ctx.strokeStyle = shadeColor(look.pants, 0.04);
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(1.2, -0.78);
  ctx.lineTo(6.3, -0.92);
  ctx.moveTo(1.2, 0.78);
  ctx.lineTo(6.3, 0.92);
  ctx.stroke();
  // 赤脚
  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.ellipse(6.85, -1.0, 0.62, 0.42, -0.2, 0, Math.PI * 2);
  ctx.ellipse(6.85, 1.0, 0.62, 0.42, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE_SOFT;
  ctx.lineWidth = 0.26;
  ctx.stroke();

  // 躯干（横向）
  const torsoGrad = ctx.createLinearGradient(0, -1.65, 0, 1.65);
  torsoGrad.addColorStop(0, shadeColor(look.shirt, 0.26));
  torsoGrad.addColorStop(0.5, look.shirt);
  torsoGrad.addColorStop(1, shadeColor(look.shirt, -0.26));
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.roundRect(-2.6, -1.55, 4.3, 3.1, 1.3);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.38;
  ctx.stroke();
  // 衣摆线
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  ctx.moveTo(1.15, -1.3);
  ctx.lineTo(1.15, 1.3);
  ctx.stroke();

  // 手臂
  if (faceDown) {
    // 双臂向头顶方向伸展
    ctx.strokeStyle = shadeColor(look.skin, -0.04);
    ctx.lineWidth = 0.82;
    ctx.beginPath();
    ctx.moveTo(-2.25, -1.15);
    ctx.lineTo(-5.35, -1.5);
    ctx.moveTo(-2.25, 1.15);
    ctx.lineTo(-5.35, 1.5);
    ctx.stroke();
    ctx.fillStyle = look.skin;
    ctx.beginPath();
    ctx.arc(-5.6, -1.55, 0.46, 0, Math.PI * 2);
    ctx.arc(-5.6, 1.55, 0.46, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 双臂放松地放在身体两侧
    ctx.strokeStyle = shadeColor(look.skin, -0.02);
    ctx.lineWidth = 0.82;
    ctx.beginPath();
    ctx.moveTo(-2.1, -1.45);
    ctx.lineTo(0.7, -2.0);
    ctx.moveTo(-2.1, 1.45);
    ctx.lineTo(0.7, 2.0);
    ctx.stroke();
    ctx.fillStyle = look.skin;
    ctx.beginPath();
    ctx.arc(0.95, -2.05, 0.46, 0, Math.PI * 2);
    ctx.arc(0.95, 2.05, 0.46, 0, Math.PI * 2);
    ctx.fill();
  }

  // 头部
  const hx = -4.45;
  const headGrad = ctx.createLinearGradient(hx - 1.6, -1.6, hx + 1.6, 1.6);
  headGrad.addColorStop(0, shadeColor(look.skin, 0.14));
  headGrad.addColorStop(1, shadeColor(look.skin, -0.16));
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(hx, 0, 1.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.36;
  ctx.stroke();

  if (faceDown) {
    // 趴着：后脑勺被头发覆盖
    ctx.fillStyle = look.hair;
    ctx.beginPath();
    ctx.arc(hx, 0, 1.68, 0.35, Math.PI * 2 + 0.25);
    ctx.fill();
    ctx.strokeStyle = OUTLINE_SOFT;
    ctx.lineWidth = 0.3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.arc(hx + 0.15, -0.15, 1.1, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();
  } else {
    // 仰躺：头发贴在脑后，露出闭眼的脸
    ctx.fillStyle = look.hair;
    ctx.beginPath();
    ctx.arc(hx - 0.25, 0, 1.58, Math.PI * 0.5, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();
    // 闭眼
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.62)';
    ctx.lineWidth = 0.34;
    ctx.beginPath();
    ctx.arc(hx + 0.55, -0.62, 0.42, 0.25, Math.PI - 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hx + 0.55, 0.62, 0.42, 0.25, Math.PI - 0.25);
    ctx.stroke();
  }
}

// ----------------------------------------------------------------------------
// 统一出口
// ----------------------------------------------------------------------------

export function drawActivityPedestrianSprite(
  ctx: CanvasRenderingContext2D,
  kind: ActivitySpriteKind,
  look: PedestrianLook,
  extras?: ActivitySpriteExtras
): void {
  const lookKey = `${look.skin}|${look.shirt}|${look.pants}|${look.hair}|${look.hairVariant}|${look.hasHat ? look.hatColor : '-'}`;
  const extraKey = `${extras?.matColor ?? ''}|${extras?.blanketIndex ?? ''}`;
  const key = `act|${kind}|${lookKey}|${extraKey}`;
  const [w, h] = ACTIVITY_SPRITE_SIZE[kind];

  const sprite: CachedSprite = getSprite(key, w, h, (c) => {
    switch (kind) {
      case 'basketballA':
        paintBasketballPlayer(c, look, false);
        break;
      case 'basketballB':
        paintBasketballPlayer(c, look, true);
        break;
      case 'tennisReady':
        paintTennisPlayer(c, look, false);
        break;
      case 'tennisSwing':
        paintTennisPlayer(c, look, true);
        break;
      case 'soccerRun':
        paintSoccerPlayer(c, look, false);
        break;
      case 'soccerKick':
        paintSoccerPlayer(c, look, true);
        break;
      case 'baseballStance':
        paintBaseballPlayer(c, look, false);
        break;
      case 'baseballSwing':
        paintBaseballPlayer(c, look, true);
        break;
      case 'skateboard':
        paintSkateboarder(c, look);
        break;
      case 'benchSit':
        paintBenchSitter(c, look);
        break;
      case 'picnic':
        paintPicnicker(c, look, Math.abs(Math.round(extras?.blanketIndex ?? 0)));
        break;
      case 'swimA':
        paintPoolSwimmer(c, look, true);
        break;
      case 'swimB':
        paintPoolSwimmer(c, look, false);
        break;
      case 'beachSwimA':
        paintBeachSwimmer(c, look, true);
        break;
      case 'beachSwimB':
        paintBeachSwimmer(c, look, false);
        break;
      case 'playground':
        paintPlaygroundKid(c, look);
        break;
      case 'beachMatFaceDown':
        paintBeachMat(c, look, extras?.matColor ?? '#e8a0a0', true);
        break;
      case 'beachMatFaceUp':
        paintBeachMat(c, look, extras?.matColor ?? '#e8a0a0', false);
        break;
    }
  });
  drawSprite(ctx, sprite);
}
