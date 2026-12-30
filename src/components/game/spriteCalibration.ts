/**
 * 精灵自动吸附校准（Auto-Snap Calibration）
 *
 * 建筑和装饰素材来自多张精灵表，
 * 每个单元格里素材的落地点（底面中心）位置、大小都不一致，靠手写 verticalOffset /
 * horizontalOffset 逐个对齐既费劲又容易错位。
 *
 * 这里改为在运行时读取精灵图像素，自动求出每个单元格的「落地点锚」：
 *   1. 取单元格内面积最大的连通前景（并入与主体横向重叠、被抠图切断的较大碎片）；
 *   2. 按主体轮廓分类求锚：
 *      - 普通建筑：从实际裁剪框内底座的两条前沿推算左右角，取中点；
 *      - 柱状落脚（树干、灯柱、旗杆、尖锥形垂枝）：最底部是一段宽度基本不变的窄柱
 *        → 锚在柱脚中点；
 *      - 跨柱结构（石拱门、小区大门、道闸、车库入口：两根立柱分立、中间镂空）
 *        → 只标记为 'frame'，渲染层保留作者手调的偏移（这类素材要对齐整块路砖 / 门洞）；
 *      - 扁平地块（池塘、花境等宽大于高的地砖类素材）：按菱形地块求心
 *        → 锚在 (包围盒水平中点, 底边上方 0.30×宽度)；
 *      - 其余（喷泉池、花坛、亭子、售货亭、摊车…）：只看主体最下方 30% 的宽度轮廓，
 *        对 w² 做二次拟合，抛物线顶点即底面最宽处（椭圆 / 菱形赤道），锚在那里；
 *        拟合不成立时退回扫描带内最宽的一行。
 *   3. 渲染时把锚点吸附到地块中心（多格建筑为整体占地中心），无需再为每个素材手调偏移。
 *      校准结果按「精灵表 + 单元格」缓存，只在首次用到时扫描一次。
 */

import { getCachedImage, type SpriteSheet } from './imageLoader';
import { HEIGHT_RATIO } from './types';
import type { SpriteCoords } from './buildingSprite';

export type CalibrationMode = 'building' | 'base' | 'foot' | 'frame' | 'island' | 'fallback';

export interface CellCalibration {
  /** 落地点锚（单元格内像素坐标，原点 = 单元格左上角） */
  anchorX: number;
  anchorY: number;
  /** 主体包围盒（单元格内像素坐标） */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  /** 容纳整个建筑底座所需的等距地块宽度，单位为源图像素 */
  footprintWidth?: number;
  /** 锚点求法，便于调试 */
  mode: CalibrationMode;
}

/** 单元格几何（与 renderConfig.buildDecorExtraSheets / calculateSpriteCoords 保持一致） */
export interface CellGeometry {
  cols: number;
  rows: number;
  row: number;
  col: number;
  /** 单元格四周内缩比例（裁掉网格线） */
  insetRatio?: number;
  /** 顶部裁剪比例，负数向上扩展 */
  cropTop?: number;
  /** 底部裁剪比例，负数向下扩展 */
  cropBottom?: number;
}

/** 地图、缩略图与校准共用实际取图框，允许跨行取回伸出单元格的部分。 */
export function getExtraSpriteRect(sheetWidth: number, sheetHeight: number, geometry: CellGeometry): SpriteCoords {
  const { cols, rows, col, row, insetRatio = 0, cropTop = 0, cropBottom = 0 } = geometry;
  const cellW = Math.floor(sheetWidth / cols);
  const cellH = Math.floor(sheetHeight / rows);
  const inset = Math.round(Math.min(cellW, cellH) * insetRatio);
  const sy = Math.max(0, row * cellH + inset + Math.round(cellH * cropTop));
  const bottom = Math.min(sheetHeight, (row + 1) * cellH - inset - Math.round(cellH * cropBottom));
  return { sx: col * cellW + inset, sy, sw: cellW - inset * 2, sh: bottom - sy };
}

export interface AnalyzeOptions {
  /** 扫描时在单元格四周忽略的像素（网格线 / 邻格溢出） */
  insetPx: number;
  /** 渲染时被裁掉的顶部像素 */
  cropTopPx: number;
  /** 渲染时被裁掉的底部像素 */
  cropBottomPx: number;
  /** alpha 大于该值视为前景（传进来的是已抠掉红底的过滤图） */
  alphaThreshold?: number;
  /** 普通建筑底座前沿的斜率，留空时按装饰物轮廓判断。 */
  footprintSlope?: number;
}

const DEFAULT_ALPHA_THRESHOLD = 48;
/** 柱状落脚判定：量脚宽用的底部带（占主体高度比例，限 4~24 行） */
const FOOT_BAND_RATIO = 0.07;
/** 柱状落脚判定：脚底向上连续「窄柱」允许的宽度膨胀（相对底部最大宽） */
const FOOT_COLUMN_GROWTH = 1.25;
/** 窄柱长度 ≥ 该比例：灯柱 / 旗杆 / 棕榈这类细长杆，一定是落脚柱 */
const FOOT_LONG_RUN_RATIO = 0.35;
/** 窄柱长度 ≥ 该比例且足够窄：树干 */
const FOOT_SHORT_RUN_RATIO = 0.15;
/** 「足够窄」：脚宽 ≤ 该比例 × 主体最宽处 */
const FOOT_NARROW_RATIO = 0.45;
/** 扁平地块判定：主体包围盒宽高比 ≥ 该值（池塘 / 花境） */
const ISLAND_ASPECT = 1.45;
/** 菱形地块中心：底边向上 0.30 × 主体宽度（等距菱形高度约为宽度的 0.5 倍，再计入底边厚度） */
const ISLAND_DIAMOND_RATIO = 0.3;
/** 底座轮廓扫描带占主体高度的比例 */
const BASE_BAND_RATIO = 0.3;
/** 拟合顶点最高不超过主体高度的这个比例（防止把树干/垂枝误判为底座赤道） */
const MAX_ANCHOR_LIFT_RATIO = 0.5;
/** 双脚结构检测：落脚谷底距主体底边不超过该比例 × 主体高度 */
const MAX_FOOT_DEPTH_RATIO = 0.45;
/** 双脚结构检测：两个落脚点之间的最小水平间距（相对主体宽度） */
const MIN_FOOT_SPACING_RATIO = 0.2;
/** 双脚结构检测：两脚之间的门洞底边至少比脚底高出的幅度（相对主体高度） */
const FOOT_OPENING_PROMINENCE_RATIO = 0.18;

interface ComponentStat {
  area: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * 纯像素分析：输入为单元格像素（RGBA，宽度 cellW，高度 cellH），返回自动校准锚点。
 * 无 DOM 依赖，可在 Node 测试中直接调用。
 */
export function analyzeCellPixels(
  pixels: Uint8ClampedArray | Uint8Array,
  cellW: number,
  cellH: number,
  options: AnalyzeOptions
): CellCalibration | null {
  const alphaThreshold = options.alphaThreshold ?? DEFAULT_ALPHA_THRESHOLD;
  const inset = Math.max(0, Math.round(options.insetPx));
  const cropTop = Math.max(0, Math.round(options.cropTopPx));
  const cropBottom = Math.max(0, Math.round(options.cropBottomPx));

  const rx0 = inset;
  const ry0 = inset + cropTop;
  const rx1 = cellW - inset;
  const ry1 = cellH - inset - cropBottom;
  const rw = rx1 - rx0;
  const rh = ry1 - ry0;
  if (rw < 4 || rh < 4) return null;

  // 1) 二值前景掩码
  const mask = new Uint8Array(rw * rh);
  let fgCount = 0;
  for (let y = 0; y < rh; y++) {
    const srcAlphaBase = ((y + ry0) * cellW + rx0) * 4 + 3;
    const mBase = y * rw;
    for (let x = 0; x < rw; x++) {
      if (pixels[srcAlphaBase + x * 4] > alphaThreshold) {
        mask[mBase + x] = 1;
        fgCount++;
      }
    }
  }
  if (fgCount < 12) return null;
  // 兜底：几乎整格都是不透明前景，说明拿到的是未抠红底的原图（或整图不透明），
  // 像素分析没有意义，直接放弃校准，交回手调偏移，绝不缓存错误锚点。
  if (fgCount / (rw * rh) > 0.9) return null;

  // 2) 8 连通域标记
  const labels = new Int32Array(rw * rh);
  const stack = new Int32Array(rw * rh);
  const comps: ComponentStat[] = [];
  for (let sy = 0; sy < rh; sy++) {
    for (let sx = 0; sx < rw; sx++) {
      const start = sy * rw + sx;
      if (!mask[start] || labels[start]) continue;
      const id = comps.length + 1;
      let sp = 0;
      stack[sp++] = start;
      labels[start] = id;
      let area = 0;
      let minX = sx;
      let maxX = sx;
      let minY = sy;
      let maxY = sy;
      while (sp > 0) {
        const p = stack[--sp];
        const py = (p / rw) | 0;
        const px = p - py * rw;
        area++;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        const yA = py > 0 ? py - 1 : 0;
        const yB = py < rh - 1 ? py + 1 : rh - 1;
        const xA = px > 0 ? px - 1 : 0;
        const xB = px < rw - 1 ? px + 1 : rw - 1;
        for (let ny = yA; ny <= yB; ny++) {
          const row = ny * rw;
          for (let nx = xA; nx <= xB; nx++) {
            const q = row + nx;
            if (mask[q] && !labels[q]) {
              labels[q] = id;
              stack[sp++] = q;
            }
          }
        }
      }
      comps.push({ area, minX, maxX, minY, maxY });
    }
  }
  if (comps.length === 0) return null;

  // 3) 选主体连通域，并并入与主体横向重叠的较大碎片
  //    （部分素材的红底抠图会把红色招牌 / 柱子切断，只剩小块飘在旁边）
  let mainIdx = 0;
  for (let i = 1; i < comps.length; i++) {
    if (comps[i].area > comps[mainIdx].area) mainIdx = i;
  }
  const main = comps[mainIdx];
  const inGroup = new Uint8Array(comps.length + 1);
  inGroup[mainIdx + 1] = 1;
  const minFragArea = Math.max(24, main.area * 0.2);
  for (let i = 0; i < comps.length; i++) {
    if (i === mainIdx) continue;
    const c = comps[i];
    if (c.area < minFragArea) continue;
    const overlap = Math.min(c.maxX, main.maxX) - Math.max(c.minX, main.minX) + 1;
    const narrower = Math.min(c.maxX - c.minX, main.maxX - main.minX) + 1;
    if (overlap >= narrower * 0.5) inGroup[i + 1] = 1;
  }

  // 4) 主体逐行左右边界
  const rowL = new Int32Array(rh).fill(-1);
  const rowR = new Int32Array(rh).fill(-1);
  let minX = rw;
  let maxX = -1;
  let minY = rh;
  let maxY = -1;
  for (let y = 0; y < rh; y++) {
    const row = y * rw;
    let l = -1;
    let r = -1;
    for (let x = 0; x < rw; x++) {
      if (inGroup[labels[row + x]]) {
        if (l < 0) l = x;
        r = x;
      }
    }
    if (l >= 0) {
      rowL[y] = l;
      rowR[y] = r;
      if (l < minX) minX = l;
      if (r > maxX) maxX = r;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxY < 0) return null;

  const blobW = maxX - minX + 1;
  const blobH = maxY - minY + 1;
  const bbox = {
    minX: minX + rx0,
    minY: minY + ry0,
    maxX: maxX + rx0,
    maxY: maxY + ry0,
  };

  const widthAt = (y: number) => rowR[y] - rowL[y] + 1;
  const centerAt = (y: number) => (rowL[y] + rowR[y]) / 2;

  const toResult = (ax: number, ay: number, mode: CalibrationMode): CellCalibration => ({
    anchorX: Math.min(maxX, Math.max(minX, ax)) + rx0,
    anchorY: Math.min(maxY, Math.max(minY, ay)) + ry0,
    ...bbox,
    mode,
  });

  // 每一列最下方的主体像素。相邻格串入的零散像素不参与定位。
  const colDepth = new Int32Array(blobW).fill(blobH);
  for (let y = maxY; y >= minY; y--) {
    const row = y * rw;
    for (let x = minX; x <= maxX; x++) {
      const i = x - minX;
      if (colDepth[i] === blobH && inGroup[labels[row + x]]) colDepth[i] = maxY - y;
    }
  }

  const slope = options.footprintSlope;
  if (slope && slope > 0) {
    // 左右各取外侧 1/5 底边，沿等距斜率反推角点。中位数能排除台阶和缺角。
    // 长条楼两角不等高，直接从最前端减去半格高度会误判中心。
    const cornerY = (right: boolean) => {
      const estimates: number[] = [];
      for (let i = 0; i < blobW / 5; i++) {
        const depth = colDepth[right ? blobW - 1 - i : i];
        if (depth < blobH) estimates.push(maxY - depth - slope * i);
      }
      estimates.sort((a, b) => a - b);
      return estimates[estimates.length >> 1];
    };
    const left = cornerY(false);
    const right = cornerY(true);
    // 水塔等建筑可能只有支脚着地，外侧轮廓是屋檐，不能让屋檐落在地面上。
    const centerY = Math.max((left + right) / 2, maxY - blobW * slope / 2);
    return {
      ...toResult((minX + maxX) / 2, centerY, 'building'),
      footprintWidth: blobW + Math.abs(left - right) / slope,
    };
  }

  /** 按行宽加权的横向中心；rows 为需要参与统计的行 */
  const weightedCenter = (rows: number[]): number => {
    let wSum = 0;
    let cSum = 0;
    for (const y of rows) {
      if (rowL[y] < 0) continue;
      const w = widthAt(y);
      wSum += w;
      cSum += w * centerAt(y);
    }
    return wSum > 0 ? cSum / wSum : centerAt(maxY);
  };

  // 5) 整体宽度统计
  let globalMaxWidth = 0;
  for (let y = minY; y <= maxY; y++) {
    if (rowL[y] < 0) continue;
    const w = widthAt(y);
    if (w > globalMaxWidth) globalMaxWidth = w;
  }
  if (globalMaxWidth <= 0) return null;

  // 6) 落脚带（最底部若干行）的宽度
  const footRows = Math.min(24, Math.max(4, Math.round(blobH * FOOT_BAND_RATIO)));
  const footWidths: number[] = [];
  for (let k = 0; k < footRows; k++) {
    const y = maxY - k;
    if (y >= minY && rowL[y] >= 0) footWidths.push(widthAt(y));
  }
  if (footWidths.length === 0) return null;
  footWidths.sort((a, b) => a - b);
  const footMedian = footWidths[footWidths.length >> 1];
  const footMax = footWidths[footWidths.length - 1];

  // 6a) 柱状落脚：从底部向上连续「宽度不膨胀」的窄柱
  const columnLimit = footMax * FOOT_COLUMN_GROWTH + 1;
  let columnRun = 0;
  while (columnRun < blobH) {
    const y = maxY - columnRun;
    if (y < minY || rowL[y] < 0 || widthAt(y) > columnLimit) break;
    columnRun++;
  }
  const runRatio = columnRun / blobH;
  const isFoot =
    runRatio >= FOOT_LONG_RUN_RATIO ||
    (runRatio >= FOOT_SHORT_RUN_RATIO && footMedian <= FOOT_NARROW_RATIO * globalMaxWidth);
  // 6a-2) 双脚结构检测（石拱门 / 小区大门 / 道闸 / 车库入口）：
  //   按列统计「每列最低前景距主体底边的距离」，找出彼此分离的落脚谷底。
  //   单脚柱只会在底部形成一处谷；双柱结构会在左右两侧各有一处深谷、中间被门洞隔开。
  //   此时最低处只属于近侧立柱，不能按单脚柱对中，改用整体底边中点定位，
  //   让两根立柱分立于地块中心两侧。
  const feetWindow = Math.max(2, Math.round(blobW * 0.04));
  const feetMargin = Math.max(feetWindow, Math.round(blobW * 0.06));
  const maxFootDepth = blobH * MAX_FOOT_DEPTH_RATIO;
  const minFootSpacing = blobW * MIN_FOOT_SPACING_RATIO;
  const basins: { x: number; depth: number }[] = [];
  for (let i = feetMargin; i <= blobW - 1 - feetMargin; i++) {
    const d = colDepth[i];
    if (d > maxFootDepth) continue;
    let isMin = true;
    for (let j = Math.max(0, i - feetWindow); j <= Math.min(blobW - 1, i + feetWindow); j++) {
      if (j === i) continue;
      const dj = colDepth[j];
      if (dj < d || (dj === d && j < i)) {
        isMin = false;
        break;
      }
    }
    if (isMin) basins.push({ x: i, depth: d });
  }
  // 两个落脚谷底之间必须隔着明显更高的「门洞」（中间列底明显抬高）才算双脚结构，
  // 避免树冠 / 枝条的起伏被误判成第二只脚。
  let hasOpeningPair = false;
  for (let i = 0; i < basins.length && !hasOpeningPair; i++) {
    for (let j = i + 1; j < basins.length; j++) {
      const a = basins[i];
      const b = basins[j];
      if (Math.abs(a.x - b.x) < minFootSpacing) continue;
      const left = Math.min(a.x, b.x);
      const right = Math.max(a.x, b.x);
      let between = 0;
      for (let k = left; k <= right; k++) {
        if (colDepth[k] > between) between = colDepth[k];
      }
      if (between - Math.max(a.depth, b.depth) >= blobH * FOOT_OPENING_PROMINENCE_RATIO) {
        hasOpeningPair = true;
        break;
      }
    }
  }
  if (isFoot && hasOpeningPair) {
    return toResult((minX + maxX) / 2, maxY, 'frame');
  }
  if (isFoot) {
    // 只取柱脚最底下几行求横向中心（树干可能倾斜，取贴地的一截）
    const soleDepth = Math.max(2, Math.min(columnRun, Math.round(blobH * 0.05)));
    const soleRows: number[] = [];
    for (let k = 0; k < soleDepth; k++) soleRows.push(maxY - k);
    return toResult(weightedCenter(soleRows), maxY, 'foot');
  }

  // 6b) 扁平地块：池塘 / 花境这类贴地的菱形地砖，按菱形求心
  if (blobW / blobH >= ISLAND_ASPECT) {
    const centerX = (minX + maxX) / 2;
    const centerY = Math.min(maxY - blobH * 0.2, Math.max(minY + blobH * 0.2, maxY - ISLAND_DIAMOND_RATIO * blobW));
    return toResult(centerX, centerY, 'island');
  }

  // 6c) 曲面 / 菱形底座：只看底部扫描带的轮廓
  const bandTop = Math.max(minY, maxY - Math.ceil(blobH * BASE_BAND_RATIO) + 1);
  const bandRows: number[] = [];
  for (let y = bandTop; y <= maxY; y++) {
    if (rowL[y] >= 0) bandRows.push(y);
  }
  if (bandRows.length === 0) return null;

  // 对 w²(u) 做最小二乘二次拟合（u = 距底部的行数）：
  //   w² = a·v² + b·v + c，v = u - midU
  //   | s0 s1 s2 |   | c |   | t0 |
  //   | s1 s2 s3 | · | b | = | t1 |
  //   | s2 s3 s4 |   | a |   | t2 |
  const n = bandRows.length;
  let midU = 0;
  for (const y of bandRows) midU += maxY - y;
  midU /= n;
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0;
  for (const y of bandRows) {
    const v = (maxY - y) - midU;
    const w = widthAt(y);
    const w2 = w * w;
    const v2 = v * v;
    s0 += 1;
    s1 += v;
    s2 += v2;
    s3 += v2 * v;
    s4 += v2 * v2;
    t0 += w2;
    t1 += v * w2;
    t2 += v2 * w2;
  }
  const det =
    s0 * (s2 * s4 - s3 * s3) -
    s1 * (s1 * s4 - s3 * s2) +
    s2 * (s1 * s3 - s2 * s2);

  let anchorY = -1;
  let mode: CalibrationMode = 'fallback';
  if (Math.abs(det) > 1e-6) {
    const detA = s0 * (s2 * t2 - s3 * t1) - s1 * (s1 * t2 - s3 * t0) + t0 * (s1 * s3 - s2 * s2);
    const detB = s0 * (t1 * s4 - s3 * t2) - t0 * (s1 * s4 - s3 * s2) + s2 * (s1 * t2 - t1 * s2);
    const a = detA / det;
    const b = detB / det;
    // 抛物线开口向下（a < 0）顶点才有意义，即底面宽度在扫描带上方达到最大
    if (a < -1e-8) {
      const vStar = -b / (2 * a);
      const uStar = Math.min(blobH * MAX_ANCHOR_LIFT_RATIO, Math.max(0, vStar + midU));
      anchorY = maxY - uStar;
      mode = 'base';
    }
  }

  if (anchorY < 0) {
    // 退路：取扫描带内最宽的一行
    let bestY = bandRows[0];
    let bestW = -1;
    for (const y of bandRows) {
      const w = widthAt(y);
      if (w > bestW) {
        bestW = w;
        bestY = y;
      }
    }
    anchorY = bestY;
  }

  // 7) 锚点高度附近的横向中心（按行宽加权）
  const tol = Math.max(2, blobH * 0.045);
  const anchorRows = bandRows.filter((y) => Math.abs(y - anchorY) <= tol);
  let anchorX: number;
  if (anchorRows.length > 0) {
    anchorX = weightedCenter(anchorRows);
  } else {
    // 锚点被拟合抬到扫描带上方时，用扫描带最上几行代替
    anchorX = weightedCenter(bandRows.filter((y) => y <= bandTop + tol));
  }
  return toResult(anchorX, anchorY, mode);
}

// ============================================================================
// 浏览器侧：从已缓存精灵图取单元格像素并缓存校准结果
// ============================================================================

const calibrationCache = new Map<string, CellCalibration | null>();
let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

function geometryKey(src: string, geometry: CellGeometry): string {
  return [
    src,
    `${geometry.cols}x${geometry.rows}`,
    `${geometry.row},${geometry.col}`,
    (geometry.insetRatio ?? 0).toFixed(4),
    (geometry.cropTop ?? 0).toFixed(4),
    (geometry.cropBottom ?? 0).toFixed(4),
  ].join('|');
}

/**
 * 取某张精灵表某个单元格的自动校准结果（带缓存）。
 * 依赖已加载的过滤图（`getCachedImage(src, true)`），尚未加载时返回 null 且不缓存。
 */
export function getCellCalibration(src: string, geometry: CellGeometry): CellCalibration | null {
  const key = geometryKey(src, geometry);
  const cached = calibrationCache.get(key);
  if (cached !== undefined) return cached;

  if (typeof document === 'undefined') return null;
  // 只允许用「已抠掉红底」的过滤图做分析。
  // 原图是纯红底合成图，整格像素都不透明，会被当成一个占满单元格的前景块，
  // 算出 (格宽中点, 格底边) 这种假锚点并永久写进缓存 —— 之后过滤图就绪也不会重算，
  // 表现为所有装饰素材整体向上错位（加载时序问题，与浏览器无关）。
  const image = getCachedImage(src, true);
  if (!image) return null;

  const result = calibrateImageCell(image, geometry);
  calibrationCache.set(key, result);
  return result;
}

/** 对给定（已过滤的）图片做单元格校准；不做缓存 */
export function calibrateImageCell(image: SpriteSheet | HTMLImageElement, geometry: CellGeometry): CellCalibration | null {
  if (typeof document === 'undefined') return null;
  const width = 'naturalWidth' in image ? image.naturalWidth || image.width : image.width;
  const height = 'naturalHeight' in image ? image.naturalHeight || image.height : image.height;
  if (!width || !height) return null;

  const { row, col, rows, cols } = geometry;
  if (row < 0 || row >= rows || col < 0 || col >= cols) return null;
  const rect = getExtraSpriteRect(width, height, geometry);
  if (rect.sw < 8 || rect.sh < 8) return null;
  const result = analyzeRegion(image, rect, rect.sw, rect.sh, {
    insetPx: 0, cropTopPx: 0, cropBottomPx: 0,
  });
  if (!result) return null;

  // 装饰锚点以原始单元格左上角为原点，与手填锚点使用相同坐标系。
  const dx = rect.sx - col * Math.floor(width / cols);
  const dy = rect.sy - row * Math.floor(height / rows);
  return {
    ...result,
    anchorX: result.anchorX + dx, anchorY: result.anchorY + dy,
    minX: result.minX + dx, minY: result.minY + dy,
    maxX: result.maxX + dx, maxY: result.maxY + dy,
  };
}

/** 主表和变体的裁剪框可能跨行或不等高，直接分析 drawImage 使用的区域。 */
export function getBuildingCalibration(src: string, rect: SpriteCoords, tree: boolean): CellCalibration | null {
  const { sx, sy, sw, sh } = rect;
  const key = `${src}|building|${sx},${sy},${sw},${sh}|${tree}`;
  const cached = calibrationCache.get(key);
  if (cached !== undefined) return cached;
  const image = getCachedImage(src, true);
  if (!image || sw < 8 || sh < 8 || typeof document === 'undefined') return null;

  // 限制首次扫描的像素数。结果换回相对于裁剪框左上角的源图坐标，各缩放级别共用。
  const w = Math.min(192, Math.round(sw));
  const h = Math.round(sh * w / sw);
  const result = analyzeRegion(image, rect, w, h, {
    insetPx: 0, cropTopPx: 0, cropBottomPx: 0,
    footprintSlope: tree ? undefined : HEIGHT_RATIO,
  });
  const calibration = result && {
    ...result,
    anchorX: (result.anchorX + 0.5) * sw / w,
    anchorY: (result.anchorY + 0.5) * sh / h,
    minX: result.minX * sw / w,
    minY: result.minY * sh / h,
    maxX: (result.maxX + 1) * sw / w - 1,
    maxY: (result.maxY + 1) * sh / h - 1,
    footprintWidth: result.footprintWidth === undefined ? undefined : result.footprintWidth * sw / w,
  };
  calibrationCache.set(key, calibration);
  return calibration;
}

function analyzeRegion(
  image: SpriteSheet | HTMLImageElement, rect: SpriteCoords, cellW: number, cellH: number, options: AnalyzeOptions
): CellCalibration | null {
  try {
    if (!scratchCanvas) {
      scratchCanvas = document.createElement('canvas');
      scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
    }
    if (!scratchCanvas || !scratchCtx) return null;
    if (scratchCanvas.width !== cellW) scratchCanvas.width = cellW;
    if (scratchCanvas.height !== cellH) scratchCanvas.height = cellH;
    scratchCtx.clearRect(0, 0, cellW, cellH);
    scratchCtx.drawImage(image, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, cellW, cellH);
    const imageData = scratchCtx.getImageData(0, 0, cellW, cellH);
    return analyzeCellPixels(imageData.data, cellW, cellH, options);
  } catch {
    return null;
  }
}

/** 清空校准缓存（换图 / 测试用） */
export function clearCalibrationCache(): void {
  calibrationCache.clear();
}
