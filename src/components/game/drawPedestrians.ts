/**
 * Pedestrian drawing utilities
 * Renders pedestrians with dynamic activities and states
 * OPTIMIZED for performance with LOD (Level of Detail)
 */

import { Pedestrian, TILE_WIDTH, TILE_HEIGHT } from './types';
import { DIRECTION_META } from './constants';
import { getDirectionToTile, gridToScreen } from './utils';
import { getPedestrianOpacity, getVisiblePedestrians } from './pedestrianSystem';
import { isPedestrianGateType, isVehicleGateType } from '@/games/isocity/types/orientation';
import { eraseForegroundOccluders, type BuildingOccluder } from './buildingOcclusion';
import type { Weather } from '@/games/isocity/types/realism';
import {
  drawActivityPedestrianSprite,
  drawDogSprite,
  drawPedestrianSprite,
  pedestrianLookFor,
  PICNIC_BLANKET_COUNT,
  type PedestrianLook,
  type PedestrianPose,
} from './sprites/pedestrianSprites';

/**
 * Get Y offset to keep pedestrians visually on the sidewalk based on direction and side
 * In isometric view, the sidewalk position varies based on which way they're walking
 * and which side of the road they're on
 */
function getSidewalkYOffset(direction: 'north' | 'south' | 'east' | 'west', sidewalkSide: 'left' | 'right'): number {
  // Offsets tuned for isometric view to keep pedestrians on sidewalk
  // Negative = move up on screen, Positive = move down on screen
  if (direction === 'north') {
    return sidewalkSide === 'left' ? -2 : -6;
  } else if (direction === 'south') {
    return sidewalkSide === 'left' ? 2 : 6;
  } else if (direction === 'east') {
    return sidewalkSide === 'left' ? -6 : -2;
  } else { // west
    return sidewalkSide === 'left' ? 6 : 2;
  }
}

/**
 * 按当前所在道路类型计算行人的横向法向偏移与屏幕纵向微调。
 * 普通机动车道：±10px 走在两侧人行道；慢行道：收窄偏移走在铺装路面内，并与骑行者错开。
 */
function getPedestrianLateralOffsets(
  direction: 'north' | 'south' | 'east' | 'west',
  sidewalkSide: 'left' | 'right',
  roadType: string | null | undefined
): { offset: number; yOffset: number } {
  if (roadType === 'pedestrian_path' || roadType === 'cobblestone_road' || roadType === 'community_path') {
    // 行人走中间偏两侧，外侧留给自行车贴边慢骑
    return { offset: sidewalkSide === 'left' ? -1.8 : 1.8, yOffset: 0 };
  }
  if (roadType === 'bike_lane' || isVehicleGateType(roadType) || isPedestrianGateType(roadType)) {
    // 绿道和门洞较窄，行人收拢到中线附近。
    return { offset: sidewalkSide === 'left' ? -2.4 : 2.4, yOffset: 0 };
  }
  return {
    offset: sidewalkSide === 'left' ? -10 : 10,
    yOffset: getSidewalkYOffset(direction, sidewalkSide),
  };
}

// 每个路径点只有一个人行道位置。转弯时取前后两段的中点，避免换方向时横跳。
function sidewalkOffset(
  ped: Pedestrian,
  roadType: string | null | undefined,
  adjacentDirection?: Pedestrian['direction'] | null
) {
  const normal = DIRECTION_META[ped.direction].normal;
  const { offset, yOffset } = getPedestrianLateralOffsets(ped.direction, ped.sidewalkSide, roadType);
  const x = normal.nx * offset;
  const y = normal.ny * offset + yOffset;
  if (!adjacentDirection || adjacentDirection === ped.direction) return { x, y };

  const otherNormal = DIRECTION_META[adjacentDirection].normal;
  const other = getPedestrianLateralOffsets(adjacentDirection, ped.sidewalkSide, roadType);
  return {
    x: (x + otherNormal.nx * other.offset) / 2,
    y: (y + otherNormal.ny * other.offset + other.yOffset) / 2,
  };
}

/**
 * Filter mode for drawing pedestrians
 * - 'all': Draw all visible pedestrians
 * - 'recreation': Pedestrians at recreation, beach, or shops (drawn on top of buildings)
 * - 'non-recreation': Walking pedestrians not at destinations (drawn below buildings)
 */
export type PedestrianFilterMode = 'all' | 'recreation' | 'non-recreation';

/** 由步态相位挑选走路帧（两个迈步帧 + 中间站立帧） */
function walkPoseFor(stride: number): PedestrianPose {
  if (stride > 0.3) return 'walkA';
  if (stride < -0.3) return 'walkB';
  return 'stand';
}

/** 遛狗行人：牵引绳 + 狗精灵 + 人物精灵 */
function drawWalkingDog(
  ctx: CanvasRenderingContext2D,
  ped: Pedestrian,
  look: ReturnType<typeof pedestrianLookFor>,
  pose: PedestrianPose,
  facingAway: boolean
): void {
  const dogBob = Math.abs(Math.sin(ped.walkOffset)) * 0.15;
  const dogY = (facingAway ? -2.8 : 1.05) + dogBob;
  // 牵引绳：从右手连到狗的项圈
  ctx.strokeStyle = '#4a3524';
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.moveTo(1.5, -1.15);
  ctx.quadraticCurveTo(3.8, dogY * 0.5, 7.4, dogY - 0.2);
  ctx.stroke();
  // 狗在行人的右前方，随脚步轻微起伏
  ctx.save();
  ctx.translate(5.6, dogY);
  drawDogSprite(ctx, ped.id);
  ctx.restore();
  drawPedestrianSprite(ctx, look, pose, facingAway);
}

/** 行人精灵绘制：按活动 / 状态选择姿态、活动精灵与道具 */
function drawSpritePedestrianBody(
  ctx: CanvasRenderingContext2D,
  ped: Pedestrian,
  look: PedestrianLook,
  facingAway: boolean
): void {
  const stride = Math.sin(ped.walkOffset);
  const t = ped.activityAnimTimer;

  // ---- 特殊活动（专属精灵 + 关键帧动画）----

  if (ped.activity === 'playing_basketball') {
    // 运球：球在低位与手边两帧间切换，身体随拍球上下起伏
    const bounce = Math.abs(Math.sin(t * 1.5));
    ctx.translate(0, -bounce * 0.7);
    drawActivityPedestrianSprite(ctx, Math.sin(t * 3) >= 0 ? 'basketballB' : 'basketballA', look);
    return;
  }

  if (ped.activity === 'playing_tennis') {
    // 准备 / 挥拍两帧，挥拍时轻微起跳
    const swing = Math.sin(t * 1.6);
    ctx.translate(0, -Math.abs(swing) * 0.25);
    drawActivityPedestrianSprite(ctx, swing > 0.15 ? 'tennisSwing' : 'tennisReady', look);
    return;
  }

  if (ped.activity === 'playing_soccer') {
    // 带球跑动 / 起脚射门（射门帧带足球）
    const run = Math.abs(Math.sin(t * 2.5));
    ctx.translate(0, -run * 0.55);
    drawActivityPedestrianSprite(ctx, Math.sin(t * 2) > 0.35 ? 'soccerKick' : 'soccerRun', look);
    return;
  }

  if (ped.activity === 'playing_baseball') {
    // 持棒准备 / 挥棒两帧
    const swing = Math.sin(t * 1.6);
    drawActivityPedestrianSprite(ctx, swing > 0.2 ? 'baseballSwing' : 'baseballStance', look);
    return;
  }

  if (ped.activity === 'swimming') {
    // 泳池游泳：左右划臂交替 + 水面上下浮动
    const bob = Math.sin(t) * 0.4;
    ctx.translate(0, bob);
    drawActivityPedestrianSprite(ctx, Math.sin(t * 2) >= 0 ? 'swimA' : 'swimB', look);
    return;
  }

  if (ped.activity === 'beach_swimming') {
    // 海面游泳：左右划臂 + 随海浪起伏漂移
    const bob = Math.sin(t * 1.2) * 0.55;
    const wave = Math.sin(t * 0.8) * 0.35;
    ctx.translate(wave, bob);
    drawActivityPedestrianSprite(ctx, Math.sin(t * 1.8) >= 0 ? 'beachSwimA' : 'beachSwimB', look);
    return;
  }

  if (ped.activity === 'lying_on_mat') {
    // 沙滩巾日光浴：按海岸朝向旋转沙滩巾，随呼吸轻微起伏
    const breathe = Math.sin(t * 0.3) * 0.22;
    let matAngle = 0;
    switch (ped.beachEdge) {
      case 'north':
        matAngle = Math.PI / 4;
        break;
      case 'east':
        matAngle = -Math.PI / 4;
        break;
      case 'south':
        matAngle = Math.PI / 4;
        break;
      case 'west':
        matAngle = -Math.PI / 4;
        break;
    }
    ctx.rotate(matAngle);
    ctx.translate(0, breathe);
    drawActivityPedestrianSprite(
      ctx,
      ped.id % 2 === 0 ? 'beachMatFaceDown' : 'beachMatFaceUp',
      look,
      { matColor: ped.matColor }
    );
    return;
  }

  if (ped.activity === 'skateboarding') {
    // 滑板：随滑行左右摆动
    const ride = Math.sin(t * 1.5);
    ctx.translate(ride * 0.45, -Math.abs(ride) * 0.3);
    drawActivityPedestrianSprite(ctx, 'skateboard', look);
    return;
  }

  if (ped.activity === 'sitting_bench') {
    // 长椅小憩：轻微呼吸起伏
    const breathe = Math.sin(t * 0.5) * 0.18;
    ctx.translate(0, breathe);
    drawActivityPedestrianSprite(ctx, 'benchSit', look);
    return;
  }

  if (ped.activity === 'picnicking') {
    // 野餐：格纹毯样式按行人 id 稳定分配
    const breathe = Math.sin(t * 0.4) * 0.15;
    ctx.translate(0, breathe);
    drawActivityPedestrianSprite(ctx, 'picnic', look, {
      blanketIndex: Math.abs(Math.round(ped.id)) % PICNIC_BLANKET_COUNT,
    });
    return;
  }

  if (ped.activity === 'playground') {
    // 荡秋千：绕顶部悬挂点（本地 0,-10）左右摆动
    const swing = Math.sin(t * 1.5);
    ctx.translate(0, -10);
    ctx.rotate(swing * 0.2);
    ctx.translate(0, 10);
    drawActivityPedestrianSprite(ctx, 'playground', look);
    return;
  }

  // ---- 街道行人 ----

  if (ped.activity === 'jogging') {
    const runWave = Math.sin(ped.walkOffset * 2);
    const bounce = Math.abs(runWave) * 0.5;
    ctx.translate(0, -bounce);
    drawPedestrianSprite(ctx, look, runWave >= 0 ? 'runA' : 'runB', facingAway);
    return;
  }

  if (ped.activity === 'walking_dog') {
    drawWalkingDog(ctx, ped, look, walkPoseFor(stride), facingAway);
    return;
  }

  if (ped.activity === 'studying') {
    const breathe = Math.sin(ped.activityAnimTimer * 1.2) * 0.18;
    ctx.translate(0, breathe);
    drawPedestrianSprite(ctx, look, 'stand');
    return;
  }

  if (ped.activity === 'watching_game') {
    const cheer = Math.sin(ped.activityAnimTimer * 2) > 0.65;
    drawPedestrianSprite(ctx, look, cheer ? 'cheer' : 'stand');
    return;
  }

  if (ped.state === 'socializing') {
    const nod = Math.sin(ped.activityAnimTimer * 1.2) * 0.15;
    ctx.translate(0, nod);
    drawPedestrianSprite(ctx, look, 'stand');
    // 对话气泡（小圆点）
    if (Math.sin(ped.activityAnimTimer * 2.5) > 0) {
      ctx.fillStyle = '#8a94a3';
      ctx.beginPath();
      ctx.arc(2.3, -7.5, 0.55, 0, Math.PI * 2);
      ctx.arc(3.3, -8.2, 0.42, 0, Math.PI * 2);
      ctx.arc(4.1, -8.7, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (ped.activity === 'shopping' && ped.state !== 'at_recreation') {
    drawPedestrianSprite(ctx, look, walkPoseFor(stride), facingAway);
    return;
  }

  if (ped.state === 'idle' || ped.state === 'entering_building' || ped.state === 'exiting_building' ||
      ped.state === 'at_recreation' || ped.state === 'waiting_transit' || ped.state === 'boarding_transit' ||
      ped.state === 'alighting_transit' || ped.state === 'exiting_door') {
    const breathe = Math.sin(ped.activityAnimTimer * 0.6) * 0.18;
    ctx.translate(0, breathe);
    drawPedestrianSprite(ctx, look, 'stand', facingAway);
    return;
  }

  // 默认：沿人行道行走（部分去公园的行人随身带狗）
  if (ped.hasDog) {
    drawWalkingDog(ctx, ped, look, walkPoseFor(stride), facingAway);
    return;
  }
  const bob = Math.abs(stride) * 0.22;
  ctx.translate(0, -bob);
  drawPedestrianSprite(ctx, look, walkPoseFor(stride), facingAway);
}

/** 热浪天手摇扇只在这些「站着/走着」的状态下出现（水里、垫子上、球场上不画） */
function showsHandFan(ped: Pedestrian): boolean {
  switch (ped.state) {
    case 'walking':
    case 'idle':
    case 'socializing':
    case 'approaching_shop':
    case 'leaving_shop':
    case 'approaching_home':
    case 'entering_building':
    case 'exiting_building':
    case 'exiting_door':
    case 'waiting_transit':
    case 'boarding_transit':
    case 'alighting_transit':
      return true;
    case 'at_recreation':
      return ped.activity === 'studying' || ped.activity === 'watching_game';
    default:
      return false;
  }
}

/** 手摇扇：握在右手位置的小蒲扇，随 activityAnimTimer 左右摆动 */
export function drawHandFan(ctx: CanvasRenderingContext2D, look: PedestrianLook, wave: number): void {
  ctx.save();
  ctx.translate(1.55, -1.35);
  ctx.rotate(-0.95 + wave * 0.5);
  ctx.fillStyle = look.gearColor;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 0.22;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 1.85, -0.52, 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 扇骨
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.3)';
  ctx.lineWidth = 0.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(1.72, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(1.55, -0.62);
  ctx.moveTo(0, 0);
  ctx.lineTo(1.55, 0.62);
  ctx.stroke();
  ctx.restore();
}

/** 按当前天气选装备与外观，再画人物本体；热浪天给站/走的行人补一把摇动的扇子 */
function drawSpritePedestrian(
  ctx: CanvasRenderingContext2D,
  ped: Pedestrian,
  facingAway: boolean,
  weather: Weather
): void {
  const look = pedestrianLookFor(ped, weather);
  ctx.save();
  drawSpritePedestrianBody(ctx, ped, look, facingAway);
  ctx.restore();
  if (look.gear === 'fan' && showsHandFan(ped)) {
    drawHandFan(ctx, look, Math.sin(ped.activityAnimTimer * 2.2));
  }
}

/** 行人绘制可选参数：传入建筑遮挡表时，被前景建筑挡住的行人像素会被擦除 */
export interface PedestrianDrawOptions {
  /** 建筑遮挡表；提供时擦除被前景建筑覆盖的行人像素，避免后方建筑的基座切掉行人头部 */
  occluders?: BuildingOccluder[];
  /** 建筑画布是否开启图像平滑（擦除时保持一致，避免边缘残影） */
  occlusionSmoothing?: boolean;
}

/**
 * Draw pedestrians with dynamic activities and states
 * Uses LOD (Level of Detail) for performance
 * 
 * @param filterMode - Controls which pedestrians to draw:
 *   - 'all': All visible pedestrians (default)
 *   - 'recreation': Pedestrians at activities (recreation, beach, shops) - draw on buildings canvas
 *   - 'non-recreation': Walking pedestrians not at destinations - draw on cars canvas
 */
export function drawPedestrians(
  ctx: CanvasRenderingContext2D,
  pedestrians: Pedestrian[],
  viewBounds: { viewLeft: number; viewTop: number; viewRight: number; viewBottom: number },
  filterMode: PedestrianFilterMode = 'all',
  getTileTypeAt?: (x: number, y: number) => string | null | undefined,
  weather: Weather = 'clear',
  options?: PedestrianDrawOptions
): void {
  // Get only visible pedestrians (not inside buildings)
  let visiblePedestrians = getVisiblePedestrians(pedestrians);
  
  // Apply filter mode
  if (filterMode === 'recreation') {
    // Include recreation, beach, AND shop activities (drawn on top of buildings)
    visiblePedestrians = visiblePedestrians.filter(ped => 
      ped.state === 'at_recreation' || 
      ped.state === 'at_beach' ||
      ped.state === 'approaching_shop' || ped.state === 'leaving_shop' ||
      ped.state === 'approaching_home' ||
      (ped.activity === 'shopping' && (ped.state === 'entering_building' || ped.state === 'exiting_building'))
    );
  } else if (filterMode === 'non-recreation') {
    // Walking pedestrians (drawn below buildings)
    visiblePedestrians = visiblePedestrians.filter(ped => 
      ped.state !== 'at_recreation' && 
      ped.state !== 'at_beach' &&
      ped.state !== 'approaching_shop' && ped.state !== 'leaving_shop' &&
      ped.state !== 'approaching_home' &&
      !(ped.activity === 'shopping' && (ped.state === 'entering_building' || ped.state === 'exiting_building'))
    );
  }
  
  if (visiblePedestrians.length === 0) return;

  // Pre-set common styles to reduce state changes
  ctx.lineCap = 'round';

  // 先算好所有可见行人的位置与遮挡信息，再按近远顺序绘制
  const items: { ped: Pedestrian; pedX: number; pedY: number; dx: number; dy: number; opacity: number }[] = [];

  for (let i = 0; i < visiblePedestrians.length; i++) {
    const ped = visiblePedestrians[i];
    // Calculate position based on state
    let pedX: number;
    let pedY: number;
    // 始终以屏幕上的运动方向决定朝向，不改变寻路使用的世界方向。
    let dx = 0;
    let dy = 0;
    
    if (ped.state === 'at_recreation') {
      // At recreation area - position at destination with offset
      const { screenX, screenY } = gridToScreen(ped.destX, ped.destY, 0, 0);
      pedX = screenX + TILE_WIDTH / 2;
      pedY = screenY + TILE_HEIGHT / 2;
      if (ped.activity === 'jogging' || ped.activity === 'walking_dog') {
        // 活动轨迹与朝向共用相位，按曲线切线在折返点转身。
        const jogging = ped.activity === 'jogging';
        const radius = jogging ? 15 : 10;
        const phaseX = ped.activityAnimTimer * (jogging ? 0.5 : 0.2);
        const phaseY = ped.activityAnimTimer * (jogging ? 0.3 : 0.15);
        pedX += Math.sin(phaseX) * radius;
        pedY += Math.cos(phaseY) * radius * 0.6;
        dx = Math.cos(phaseX);
        dy = -Math.sin(phaseY);
      } else {
        pedX += ped.activityOffsetX;
        pedY += ped.activityOffsetY;
      }
    } else if (ped.state === 'at_beach') {
      // At beach - position depends on activity (swimming in water, mat on land)
      if (ped.activity === 'beach_swimming') {
        // Swimmers are in the water tile, centered with small random offset
        const { screenX, screenY } = gridToScreen(ped.beachTileX, ped.beachTileY, 0, 0);
        pedX = screenX + TILE_WIDTH / 2 + ped.activityOffsetX * 0.5;
        pedY = screenY + TILE_HEIGHT / 2 + ped.activityOffsetY * 0.5;
      } else {
        // Mat users are on the land tile (beach), stay centered on their tile
        const { screenX, screenY } = gridToScreen(ped.tileX, ped.tileY, 0, 0);
        pedX = screenX + TILE_WIDTH / 2 + ped.activityOffsetX * 0.3;
        pedY = screenY + TILE_HEIGHT / 2 + ped.activityOffsetY * 0.3;
      }
    } else if (ped.state === 'approaching_shop' || ped.state === 'leaving_shop' || ped.state === 'approaching_home') {
      const { screenX: roadX, screenY: roadY } = gridToScreen(ped.tileX, ped.tileY, 0, 0);
      const { screenX: shopX, screenY: shopY } = gridToScreen(ped.destX, ped.destY, 0, 0);
      // 到达时 tileX/Y 已经是最后一格道路，直接从这里转向店门。
      const offset = sidewalkOffset(ped, getTileTypeAt?.(ped.tileX, ped.tileY));
      const startX = roadX + TILE_WIDTH / 2 + offset.x;
      const startY = roadY + TILE_HEIGHT / 2 + offset.y;
      dx = shopX + TILE_WIDTH / 2 + ped.activityOffsetX - startX;
      dy = shopY + TILE_HEIGHT / 2 + 8 + ped.activityOffsetY - startY;
      const leaving = ped.state === 'leaving_shop';
      const progress = leaving ? 1 - ped.buildingEntryProgress : ped.buildingEntryProgress;
      pedX = startX + dx * progress;
      pedY = startY + dy * progress;
      if (leaving) {
        dx = -dx;
        dy = -dy;
      }
    } else if (
      ped.state === 'exiting_door' ||
      ped.state === 'alighting_transit' ||
      (ped.state === 'boarding_transit' && ped.journey?.walkTo === 'station')
    ) {
      // 从家门/店门走出、进出轨道站房：站在门（站房）地块中心淡入淡出
      const { screenX, screenY } = gridToScreen(ped.doorX ?? ped.destX, ped.doorY ?? ped.destY, 0, 0);
      pedX = screenX + TILE_WIDTH / 2;
      pedY = screenY + TILE_HEIGHT / 2;
    } else if (ped.state === 'entering_building' || ped.state === 'exiting_building') {
      // At building entrance - position depends on if shopping
      const { screenX, screenY } = gridToScreen(ped.destX, ped.destY, 0, 0);
      if (ped.activity === 'shopping') {
        // 进门时深度从 0 增至 1，出门时状态机已经在递减。
        const outward = ped.state === 'exiting_building' ? 1 : -1;
        dx = outward * ped.activityOffsetX;
        dy = outward * (13 + ped.activityOffsetY);
        pedX = screenX + TILE_WIDTH / 2 + ped.activityOffsetX * (1 - ped.buildingEntryProgress);
        pedY = screenY + TILE_HEIGHT / 2 - 5 + (13 + ped.activityOffsetY) * (1 - ped.buildingEntryProgress);
      } else {
        pedX = screenX + TILE_WIDTH / 2;
        pedY = screenY + TILE_HEIGHT / 2;
      }
    } else {
      // 行走、驻足和聊天共享同一段人行道，进出门洞时也沿两端的实际宽度过渡。
      const { screenX, screenY } = gridToScreen(ped.tileX, ped.tileY, 0, 0);
      const prev = ped.path[ped.pathIndex - 1];
      const next = ped.path[ped.pathIndex + 1];
      const after = ped.path[ped.pathIndex + 2];
      const start = sidewalkOffset(ped, getTileTypeAt?.(ped.tileX, ped.tileY),
        prev && getDirectionToTile(prev.x, prev.y, ped.tileX, ped.tileY));
      const end = next ? sidewalkOffset(ped, getTileTypeAt?.(next.x, next.y),
        after && getDirectionToTile(next.x, next.y, after.x, after.y)) : start;
      const { vec } = DIRECTION_META[ped.direction];
      dx = vec.dx + end.x - start.x;
      dy = vec.dy + end.y - start.y;
      pedX = screenX + TILE_WIDTH / 2 + start.x + dx * ped.progress;
      pedY = screenY + TILE_HEIGHT / 2 + start.y + dy * ped.progress;
      if (ped.state === 'socializing') {
        pedX += ped.activityOffsetX;
        pedY += ped.activityOffsetY;
        dx = -ped.activityOffsetX;
        dy = 0;
      }
    }

    // Viewport culling - be generous to avoid cutting off activities
    if (
      pedX < viewBounds.viewLeft - 50 ||
      pedX > viewBounds.viewRight + 50 ||
      pedY < viewBounds.viewTop - 60 ||
      pedY > viewBounds.viewBottom + 60
    ) {
      continue;
    }


    // Get opacity for enter/exit animations
    const opacity = getPedestrianOpacity(ped);
    if (opacity <= 0) continue;

    items.push({ ped, pedX, pedY, dx, dy, opacity });
  }

  // 等距视角下屏幕纵坐标越大越靠近镜头：先画远处再画近处，
  // 近处行人的遮挡擦除就不会误伤更远的行人。
  items.sort((a, b) => a.pedY - b.pedY);

  const occluders = options?.occluders;
  const smoothing = options?.occlusionSmoothing ?? false;

  for (let i = 0; i < items.length; i++) {
    const { ped, pedX, pedY, dx, dy, opacity } = items[i];

    ctx.save();
    ctx.translate(pedX, pedY);
    if (opacity < 1) ctx.globalAlpha = opacity;

    // 正面和背面各缓存一套，向左走时连同狗和牵引绳一起水平翻转。
    if (dx < 0) ctx.scale(-1, 1);
    drawSpritePedestrian(ctx, ped, dy < 0, weather);

    ctx.restore();

    if (occluders && occluders.length > 0) {
      eraseForegroundOccluders(ctx, pedX, pedY, occluders, smoothing);
    }
  }
}
