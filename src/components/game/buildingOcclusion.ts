/**
 * 建筑遮挡擦除
 *
 * 建筑层（buildings canvas）整体叠在主画布之上，而行人、进出车位的车辆等动态实体画在
 * 最上层（air canvas）。为了保留「建筑在实体前方时正常挡住实体」，建筑层每次重绘都会
 * 记录每栋精灵建筑的占位信息（BuildingOccluder）；实体画完后按占位把确实位于实体前方
 * 的建筑精灵以 destination-out 重放一遍，露出下方建筑层，等价于建筑压在实体上。
 */

import { TILE_WIDTH, TILE_HEIGHT } from './types';

/** 一栋已绘制建筑的遮挡信息 */
export interface BuildingOccluder {
  /** 建筑在视口网格里的原点格（用于识别建筑自身，例如停车场不遮挡自己场内的车） */
  tileX: number;
  tileY: number;
  /** 视口网格坐标下的占地右下界（含），实体两轴都不超过它时才可能被该建筑挡住 */
  maxTileX: number;
  maxTileY: number;
  /** 建筑精灵在视口坐标下的包围盒 */
  screenMinX: number;
  screenMinY: number;
  screenMaxX: number;
  screenMaxY: number;
  /** 以当前合成模式重放建筑精灵（擦除时调用方已设好裁剪与 destination-out） */
  draw: (ctx: CanvasRenderingContext2D) => void;
}

/** 实体精灵相对锚点的保守包围盒（视口像素）：覆盖打伞/戴帽行人、牵引狗与旋转后的车辆 */
const OCCLUDED_BOUNDS = { left: 16, right: 16, top: 26, bottom: 12 };

/**
 * 按建筑占地深度擦除被前景建筑挡住的实体像素。
 *
 * @param screenX / screenY 实体锚点在视口坐标（zoom=1 屏幕像素）下的位置
 * @param skipTile 跳过该视口原点格的建筑（实体位于该建筑表面时，例如停车场里的车）
 */
export function eraseForegroundOccluders(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  occluders: BuildingOccluder[],
  smoothing = false,
  skipTile?: { x: number; y: number } | null
): void {
  // 锚点屏幕坐标 → 视口网格坐标（建筑占地按视口网格记录）
  const nx = (screenX - TILE_WIDTH / 2) / (TILE_WIDTH / 2);
  const ny = (screenY - TILE_HEIGHT / 2) / (TILE_HEIGHT / 2);
  const vx = (nx + ny) / 2;
  const vy = (ny - nx) / 2;

  let clipping = false;
  for (let i = 0; i < occluders.length; i++) {
    const o = occluders[i];
    // 实体在建筑正面/侧面之前，建筑不可能挡住它
    if (vx > o.maxTileX + 0.001 || vy > o.maxTileY + 0.001) continue;
    if (skipTile && o.tileX === skipTile.x && o.tileY === skipTile.y) continue;
    if (
      screenX + OCCLUDED_BOUNDS.right < o.screenMinX ||
      screenX - OCCLUDED_BOUNDS.left > o.screenMaxX ||
      screenY + OCCLUDED_BOUNDS.bottom < o.screenMinY ||
      screenY - OCCLUDED_BOUNDS.top > o.screenMaxY
    ) {
      continue;
    }
    if (!clipping) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(
        screenX - OCCLUDED_BOUNDS.left,
        screenY - OCCLUDED_BOUNDS.top,
        OCCLUDED_BOUNDS.left + OCCLUDED_BOUNDS.right,
        OCCLUDED_BOUNDS.top + OCCLUDED_BOUNDS.bottom
      );
      ctx.clip();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.imageSmoothingEnabled = smoothing;
      ctx.imageSmoothingQuality = 'medium';
      clipping = true;
    }
    o.draw(ctx);
  }
  if (clipping) ctx.restore();
}
