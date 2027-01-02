#!/usr/bin/env node
/**
 * 将 AI 生成的 8 张等距校园建筑单图拼成游戏用的教育建筑图集。
 *
 * 用法：node scripts/build-education-sheet.mjs <源图目录>
 * 源图文件名：kindergarten.png / primary_school.png / middle_school.png / high_school.png /
 *            vocational_school.png / public_library.png / special_education_school.png / international_school.png
 * 输出：public/assets/sprites_education.png（1600×800，4 列 × 2 行）与同名 .webp
 *
 * 处理步骤：
 *  1. 去掉孤立的生成噪点后求紧致包围盒；
 *  2. 把靠近纯红的像素推离红色（游戏加载图集时会把与 (255,0,0) 距离 ≤155 的像素当作红底抠除）；
 *  3. 等比缩放放入 400×400 单元格，底部居中，留出透明边距；
 *  4. 4 列 × 2 行拼接，导出 PNG 与 WebP（保留透明通道）。
 */
import sharp from 'sharp';
import { mkdir } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

const CELL = 400;
const COLS = 4;
const ROWS = 2;
const PAD = 14;
const ORDER = [
  'kindergarten', 'primary_school', 'middle_school', 'high_school',
  'vocational_school', 'public_library', 'special_education_school', 'international_school',
];

const RED_KILL_SQ = 155 * 155;
const SAFE_DIST_SQ = 178 * 178;

/** 像素与纯红的距离不足时，向安全色（降红、提蓝绿）推，避免被游戏红底过滤抠掉 */
function pushAwayFromRed(data) {
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    let r = data[i], g = data[i + 1], b = data[i + 2];
    const distSq = (255 - r) ** 2 + g * g + b * b;
    if (distSq >= SAFE_DIST_SQ) continue;
    for (let step = 0; step < 8 && ((255 - r) ** 2 + g * g + b * b) < SAFE_DIST_SQ; step++) {
      r = Math.max(0, r - 14);
      g = Math.min(255, g + 10);
      b = Math.min(255, b + 16);
    }
    data[i] = r; data[i + 1] = g; data[i + 2] = b;
  }
}

function robustBBox(data, W, H) {
  const rowCnt = new Int32Array(H);
  const colCnt = new Int32Array(W);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (data[(y * W + x) * 4 + 3] > 10) { rowCnt[y]++; colCnt[x]++; }
    }
  }
  let top = 0, bottom = H - 1, left = 0, right = W - 1;
  while (top < H && rowCnt[top] < 4) top++;
  while (bottom > top && rowCnt[bottom] < 4) bottom--;
  while (left < W && colCnt[left] < 4) left++;
  while (right > left && colCnt[right] < 4) right--;
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

async function buildCell(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  pushAwayFromRed(data);
  const box = robustBBox(data, info.width, info.height);
  const cropped = await sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .extract({ left: box.left, top: box.top, width: box.width, height: box.height })
    .resize({
      width: CELL - PAD * 2,
      height: CELL - PAD * 2,
      fit: 'inside',
      withoutEnlargement: false,
    })
    .png()
    .toBuffer({ resolveWithObject: true });
  const { data: resized, info: rinfo } = await sharp(cropped.data).raw().toBuffer({ resolveWithObject: true });
  return { data: resized, width: rinfo.width, height: rinfo.height };
}

async function main() {
  const srcDir = process.argv[2];
  if (!srcDir) {
    console.error('用法: node scripts/build-education-sheet.mjs <源图目录>');
    process.exit(1);
  }
  const outDir = path.join(ROOT, 'public', 'assets');
  await mkdir(outDir, { recursive: true });

  const sheet = Buffer.alloc(COLS * CELL * ROWS * CELL * 4); // RGBA 透明底
  const sheetW = COLS * CELL;
  for (let idx = 0; idx < ORDER.length; idx++) {
    const name = ORDER[idx];
    const cell = await buildCell(path.join(srcDir, `${name}.png`));
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    const offsetX = col * CELL + Math.floor((CELL - cell.width) / 2);
    const offsetY = row * CELL + (CELL - PAD - cell.height);
    for (let y = 0; y < cell.height; y++) {
      const dst = ((offsetY + y) * sheetW + offsetX) * 4;
      const src = y * cell.width * 4;
      Buffer.from(cell.data.buffer, cell.data.byteOffset + src, cell.width * 4)
        .copy(sheet, dst, 0, cell.width * 4);
    }
    console.log(`✓ ${name.padEnd(24)} cell [${row},${col}]  尺寸 ${cell.width}×${cell.height}`);
  }

  const pngPath = path.join(outDir, 'sprites_education.png');
  const webpPath = path.join(outDir, 'sprites_education.webp');
  await sharp(sheet, { raw: { width: sheetW, height: ROWS * CELL, channels: 4 } }).png().toFile(pngPath);
  await sharp(pngPath).webp({ quality: 86, alphaQuality: 100, lossless: false }).toFile(webpPath);
  console.log(`已输出 ${path.relative(ROOT, pngPath)} 与 ${path.relative(ROOT, webpPath)}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
