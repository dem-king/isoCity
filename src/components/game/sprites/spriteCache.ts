/**
 * 高分辨率预渲染精灵缓存
 *
 * 动态元素（行人、车辆、火车）的画法统一改为：首次需要时在离屏 canvas 上
 * 以 4 倍超采样精细绘制（描边 + 明暗 + 分部件 + 投影），缓存成位图；
 * 运行时每帧只做一次 drawImage，既提升细节与真实感，也减少逐帧 path 调用。
 */

/** 预渲染超采样倍数：高分屏 + 缩放放大时依然保持清晰 */
export const SPRITE_SUPERSAMPLE = 4;

export interface CachedSprite {
  canvas: HTMLCanvasElement;
  /** 逻辑尺寸（zoom=1 时的像素），drawImage 时按该尺寸还原 */
  width: number;
  height: number;
}

const spriteCache = new Map<string, CachedSprite>();

/**
 * 获取（或首次烘焙）一张以本地原点为中心的精灵。
 * paint 回调在逻辑坐标系里绘制，原点 (0,0) 位于画布中心。
 */
export function getSprite(
  key: string,
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void
): CachedSprite {
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const ss = SPRITE_SUPERSAMPLE;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * ss);
  canvas.height = Math.ceil(height * ss);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(ss, ss);
    ctx.translate(width / 2, height / 2);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    paint(ctx);
  }

  const sprite: CachedSprite = { canvas, width, height };
  spriteCache.set(key, sprite);
  return sprite;
}

/** 在调用方已完成 translate/rotate 的坐标系里，以原点为中心绘制精灵 */
export function drawSprite(ctx: CanvasRenderingContext2D, sprite: CachedSprite): void {
  // 动画画布为像素风关闭了平滑；精灵是 4 倍超采样烘焙后缩回逻辑尺寸，
  // 缩小时必须开启平滑，否则会出现锯齿/马赛克
  const prevSmoothing = ctx.imageSmoothingEnabled;
  if (!prevSmoothing) ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sprite.canvas, -sprite.width / 2, -sprite.height / 2, sprite.width, sprite.height);
  if (!prevSmoothing) ctx.imageSmoothingEnabled = prevSmoothing;
}

/** 解析 #rgb / #rrggbb / rgb(r,g,b) 颜色为 0-255 三元组 */
function parseColor(color: string): [number, number, number] {
  const c = color.trim();
  if (c.startsWith('rgb')) {
    const match = c.match(/\d+(\.\d+)?/g);
    if (match && match.length >= 3) {
      return [Number(match[0]), Number(match[1]), Number(match[2])];
    }
    return [128, 128, 128];
  }
  const hex = c.replace('#', '');
  const full = hex.length === 3 ? hex.split('').map(ch => ch + ch).join('') : hex;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [128, 128, 128];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/** 明暗调整：amount>0 向白色提亮，amount<0 向黑色压暗（范围 -1..1） */
export function shadeColor(color: string, amount: number): string {
  const [r, g, b] = parseColor(color);
  const target = amount >= 0 ? 255 : 0;
  const t = Math.min(1, Math.abs(amount));
  const mix = (v: number) => Math.round(v + (target - v) * t);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

/** 颜色转带透明度的 rgba 字符串 */
export function withAlpha(color: string, alpha: number): string {
  const [r, g, b] = parseColor(color);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
