/**
 * Pedestrian drawing utilities
 * Renders pedestrians with dynamic activities and states
 * OPTIMIZED for performance with LOD (Level of Detail)
 */

import { Pedestrian, TILE_WIDTH, TILE_HEIGHT } from './types';
import { DIRECTION_META } from './constants';
import { gridToScreen } from './utils';
import { getPedestrianOpacity, getVisiblePedestrians } from './pedestrianSystem';
import { isPedestrianGateType, isVehicleGateType } from '@/games/isocity/types/orientation';
import {
  drawActivityPedestrianSprite,
  drawDogSprite,
  drawPedestrianSprite,
  pedestrianLookFor,
  PICNIC_BLANKET_COUNT,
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
  if (roadType === 'pedestrian_path' || roadType === 'cobblestone_road') {
    // 行人走中间偏两侧，外侧留给自行车贴边慢骑
    return { offset: sidewalkSide === 'left' ? -1.8 : 1.8, yOffset: 0 };
  }
  if (roadType === 'bike_lane') {
    // 绿道较窄：行人贴边行走，把中间留给自行车和电动车
    return { offset: sidewalkSide === 'left' ? -2.4 : 2.4, yOffset: 0 };
  }
  return {
    offset: sidewalkSide === 'left' ? -10 : 10,
    yOffset: getSidewalkYOffset(direction, sidewalkSide),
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
  pose: PedestrianPose
): void {
  // 牵引绳：从右手连到狗的项圈
  ctx.strokeStyle = '#4a3524';
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.moveTo(1.5, -1.15);
  ctx.quadraticCurveTo(3.8, -0.3, 7.4, 0.85);
  ctx.stroke();
  // 狗在行人的右前方，随脚步轻微起伏
  const dogBob = Math.abs(Math.sin(ped.walkOffset)) * 0.3;
  ctx.save();
  ctx.translate(5.6, 1.05 + dogBob * 0.5);
  drawDogSprite(ctx, ped.id);
  ctx.restore();
  drawPedestrianSprite(ctx, look, pose);
}

/** 行人精灵绘制：按活动 / 状态选择姿态、活动精灵与道具 */
function drawSpritePedestrian(ctx: CanvasRenderingContext2D, ped: Pedestrian): void {
  const look = pedestrianLookFor(ped);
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
    drawPedestrianSprite(ctx, look, runWave >= 0 ? 'runA' : 'runB');
    return;
  }

  if (ped.activity === 'walking_dog') {
    drawWalkingDog(ctx, ped, look, walkPoseFor(stride));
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

  if (ped.state === 'idle' || ped.state === 'entering_building' || ped.state === 'exiting_building' || ped.state === 'at_recreation') {
    const breathe = Math.sin(ped.activityAnimTimer * 0.6) * 0.18;
    ctx.translate(0, breathe);
    drawPedestrianSprite(ctx, look, 'stand');
    return;
  }

  if (ped.state === 'approaching_shop') {
    drawPedestrianSprite(ctx, look, walkPoseFor(stride));
    return;
  }

  // 默认：沿人行道行走（部分去公园的行人随身带狗）
  if (ped.hasDog) {
    drawWalkingDog(ctx, ped, look, walkPoseFor(stride));
    return;
  }
  const bob = Math.abs(stride) * 0.22;
  ctx.translate(0, -bob);
  drawPedestrianSprite(ctx, look, walkPoseFor(stride));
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
  getTileTypeAt?: (x: number, y: number) => string | null | undefined
): void {
  const getOffsetsForPed = (ped: Pedestrian): { offset: number; yOffset: number } => {
    const type = getTileTypeAt ? getTileTypeAt(ped.tileX, ped.tileY) : undefined;
    const base = getPedestrianLateralOffsets(ped.direction, ped.sidewalkSide, type);
    if (!getTileTypeAt) return base;
    // 门道格：行人从人行道收拢到门洞中线穿行，进出相邻格时按进度平滑过渡
    const meta = DIRECTION_META[ped.direction];
    const isGateAt = (x: number, y: number) => {
      const t = getTileTypeAt(x, y);
      return isVehicleGateType(t) || isPedestrianGateType(t);
    };
    const RAMP = 0.25;
    let blend = 0;
    if (isGateAt(ped.tileX, ped.tileY)) {
      blend = Math.max(blend, 1 - Math.min(ped.progress, 1 - ped.progress) / RAMP);
    }
    if (ped.progress > 1 - RAMP && isGateAt(ped.tileX + meta.step.x, ped.tileY + meta.step.y)) {
      blend = Math.max(blend, 1 - (1 - ped.progress) / RAMP);
    }
    if (ped.progress < RAMP && isGateAt(ped.tileX - meta.step.x, ped.tileY - meta.step.y)) {
      blend = Math.max(blend, 1 - ped.progress / RAMP);
    }
    if (blend <= 0) return base;
    const t = Math.min(1, blend);
    const sign = ped.sidewalkSide === 'left' ? -1 : 1;
    return { offset: base.offset * (1 - t) + sign * 2.4 * t, yOffset: base.yOffset * (1 - t) };
  };
  // Get only visible pedestrians (not inside buildings)
  let visiblePedestrians = getVisiblePedestrians(pedestrians);
  
  // Apply filter mode
  if (filterMode === 'recreation') {
    // Include recreation, beach, AND shop activities (drawn on top of buildings)
    visiblePedestrians = visiblePedestrians.filter(ped => 
      ped.state === 'at_recreation' || 
      ped.state === 'at_beach' ||
      ped.state === 'approaching_shop' ||
      (ped.activity === 'shopping' && (ped.state === 'entering_building' || ped.state === 'exiting_building'))
    );
  } else if (filterMode === 'non-recreation') {
    // Walking pedestrians (drawn below buildings)
    visiblePedestrians = visiblePedestrians.filter(ped => 
      ped.state !== 'at_recreation' && 
      ped.state !== 'at_beach' &&
      ped.state !== 'approaching_shop' &&
      !(ped.activity === 'shopping' && (ped.state === 'entering_building' || ped.state === 'exiting_building'))
    );
  }
  
  if (visiblePedestrians.length === 0) return;

  // Pre-set common styles to reduce state changes
  ctx.lineCap = 'round';

  for (let i = 0; i < visiblePedestrians.length; i++) {
    const ped = visiblePedestrians[i];
    // Calculate position based on state
    let pedX: number;
    let pedY: number;
    
    if (ped.state === 'at_recreation') {
      // At recreation area - position at destination with offset
      const { screenX, screenY } = gridToScreen(ped.destX, ped.destY, 0, 0);
      pedX = screenX + TILE_WIDTH / 2 + ped.activityOffsetX;
      pedY = screenY + TILE_HEIGHT / 2 + ped.activityOffsetY;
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
    } else if (ped.state === 'approaching_shop') {
      // Approaching shop - walk FROM sidewalk position TO shop entrance
      // Start from the pedestrian's actual sidewalk position (where they were walking)
      const { screenX: roadX, screenY: roadY } = gridToScreen(ped.tileX, ped.tileY, 0, 0);
      const { screenX: shopX, screenY: shopY } = gridToScreen(ped.destX, ped.destY, 0, 0);
      
      // Calculate the starting position on the sidewalk (same as walking calculation)
      const roadCenterX = roadX + TILE_WIDTH / 2;
      const roadCenterY = roadY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[ped.direction];
      const { offset: sidewalkOffset, yOffset } = getOffsetsForPed(ped);
      
      // Starting position is at the edge of the road tile (progress=1) on the sidewalk
      const startX = roadCenterX + meta.vec.dx + meta.normal.nx * sidewalkOffset;
      const startY = roadCenterY + meta.vec.dy + meta.normal.ny * sidewalkOffset + yOffset;
      
      // Shop entrance is at the center-front of the shop tile
      const shopEntranceX = shopX + TILE_WIDTH / 2;
      const shopEntranceY = shopY + TILE_HEIGHT / 2 + 8; // Slightly in front of shop
      
      // Progress 0 = at sidewalk, progress 1 = at shop entrance
      const progress = ped.buildingEntryProgress;
      
      pedX = startX + (shopEntranceX - startX) * progress + ped.activityOffsetX * progress;
      pedY = startY + (shopEntranceY - startY) * progress + ped.activityOffsetY * progress;
    } else if (ped.state === 'entering_building' || ped.state === 'exiting_building') {
      // At building entrance - position depends on if shopping
      const { screenX, screenY } = gridToScreen(ped.destX, ped.destY, 0, 0);
      if (ped.activity === 'shopping') {
        // Shoppers walk into/out of the door
        const doorProgress = ped.state === 'entering_building' 
          ? ped.buildingEntryProgress 
          : 1 - ped.buildingEntryProgress;
        // At entrance (progress 0) to inside building (progress 1)
        pedX = screenX + TILE_WIDTH / 2 + ped.activityOffsetX * (1 - doorProgress);
        // Move up into the building as they enter
        pedY = screenY + TILE_HEIGHT / 2 + 8 * (1 - doorProgress) - doorProgress * 5;
      } else {
        pedX = screenX + TILE_WIDTH / 2;
        pedY = screenY + TILE_HEIGHT / 2;
      }
    } else if (ped.state === 'socializing') {
      // Socializing - standing still with offset to face conversation partner
      const { screenX, screenY } = gridToScreen(ped.tileX, ped.tileY, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[ped.direction];
      const { offset: sidewalkOffset, yOffset } = getOffsetsForPed(ped);
      pedX = centerX + meta.vec.dx * ped.progress + meta.normal.nx * sidewalkOffset + ped.activityOffsetX;
      pedY = centerY + meta.vec.dy * ped.progress + meta.normal.ny * sidewalkOffset + ped.activityOffsetY + yOffset;
    } else if (ped.state === 'idle') {
      // Standing still at current position
      const { screenX, screenY } = gridToScreen(ped.tileX, ped.tileY, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[ped.direction];
      const { offset: sidewalkOffset, yOffset } = getOffsetsForPed(ped);
      pedX = centerX + meta.vec.dx * ped.progress + meta.normal.nx * sidewalkOffset;
      pedY = centerY + meta.vec.dy * ped.progress + meta.normal.ny * sidewalkOffset + yOffset;
    } else {
      // Walking - normal position calculation
      const { screenX, screenY } = gridToScreen(ped.tileX, ped.tileY, 0, 0);
      const centerX = screenX + TILE_WIDTH / 2;
      const centerY = screenY + TILE_HEIGHT / 2;
      const meta = DIRECTION_META[ped.direction];
      const { offset: sidewalkOffset, yOffset } = getOffsetsForPed(ped);
      pedX = centerX + meta.vec.dx * ped.progress + meta.normal.nx * sidewalkOffset;
      pedY = centerY + meta.vec.dy * ped.progress + meta.normal.ny * sidewalkOffset + yOffset;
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

    ctx.save();
    ctx.translate(pedX, pedY);
    if (opacity < 1) ctx.globalAlpha = opacity;

    // 所有行人（街道行走、社交、购物与各类活动）统一用预渲染精细精灵绘制
    drawSpritePedestrian(ctx, ped);

    ctx.restore();
  }
}
