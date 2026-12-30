#!/usr/bin/env node
/**
 * 生成公共交通设施精灵图集（5 列 × 6 行，2048×2048，透明底）
 *
 * 输出：public/assets/sprites_transit.png 与 .webp
 * 使用：node scripts/generate-transit-sprites.mjs
 *
 * 目前包含：
 *  - row 0, col 0：bus_stop 公交站（1×1 候车亭 + 站牌）
 * 单元格几何与 generate-parking-sprites.mjs 的 1×1 地标保持一致（菱形半宽 196、半高 98、顶部 y=132）。
 */

import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, '..', 'public', 'assets');

const SHEET = 2048;
const COLS = 5;
const ROWS = 6;
const CW = SHEET / COLS;
const CH = SHEET / ROWS;
const CX = CW / 2;
const TOP = 132;
const HW = 196;
const HH = 98;

function makeGeom(size) {
  const k = 1 / size;
  const P = (u, v, z = 0) => [CX + (u - v) * HW * k, TOP + (u + v) * HH * k - z];
  const f = (n) => (Math.round(n * 10) / 10).toString();
  const poly = (arr, attrs) => `<polygon points="${arr.map((p) => `${f(p[0])},${f(p[1])}`).join(' ')}" ${attrs}/>`;
  const line = (a, b, attrs) => `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" ${attrs}/>`;
  return { size, k, P, f, poly, line };
}

function box(g, u0, v0, u1, v1, h, colors, opts = {}) {
  const { z0 = 0, stroke = 'rgba(0,0,0,0.18)', sw = 0.8 } = opts;
  const A = g.P(u0, v0, z0 + h);
  const B = g.P(u1, v0, z0 + h);
  const C = g.P(u1, v1, z0 + h);
  const D = g.P(u0, v1, z0 + h);
  const C0 = g.P(u1, v1, z0);
  const D0 = g.P(u0, v1, z0);
  const B0 = g.P(u1, v0, z0);
  return `
    ${g.poly([D, C, C0, D0], `fill="${colors.left}" stroke="${stroke}" stroke-width="${sw}"`)}
    ${g.poly([C, B, B0, C0], `fill="${colors.right}" stroke="${stroke}" stroke-width="${sw}"`)}
    ${g.poly([A, B, C, D], `fill="${colors.top}" stroke="${stroke}" stroke-width="${sw}"`)}`;
}

function slab(g, colors, thickness = 9, stroke = 'rgba(0,0,0,0.28)') {
  const s = g.size;
  const T = g.P(0, 0);
  const R = g.P(s, 0);
  const B = g.P(s, s);
  const L = g.P(0, s);
  const dn = (p, t) => [p[0], p[1] + t];
  return `
    ${g.poly([L, B, dn(B, thickness), dn(L, thickness)], `fill="${colors.sideLeft ?? colors.left ?? '#6d6f72'}" stroke="${stroke}" stroke-width="1"`)}
    ${g.poly([B, R, dn(R, thickness), dn(B, thickness)], `fill="${colors.sideRight ?? colors.right ?? '#8a8c8f'}" stroke="${stroke}" stroke-width="1"`)}
    ${g.poly([T, R, B, L], `fill="${colors.top}" stroke="${stroke}" stroke-width="1"`)}`;
}

function groundRect(g, u0, v0, u1, v1, fill, opts = {}) {
  const { opacity = 1, stroke = 'none', sw = 0, z = 0 } = opts;
  const p = [g.P(u0, v0, z), g.P(u1, v0, z), g.P(u1, v1, z), g.P(u0, v1, z)];
  return g.poly(p, `fill="${fill}" opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}"`);
}

/**
 * 公交站（1×1）：铺装候车亭 + 蓝色站牌。
 * 布局：候车亭靠后（低 u / 低 v 一侧），站牌立在人行道靠前侧，方便玩家一眼识别。
 */
function drawBusStop() {
  const g = makeGeom(1);
  let out = '';

  // 人行道铺装平台
  out += slab(g, { top: '#cfd3d8', left: '#9aa1a9', right: '#b3b9c0' }, 7);
  out += groundRect(g, 0.05, 0.05, 0.95, 0.95, '#d8dce1', { opacity: 0.92 });
  // 铺装分缝
  for (let i = 1; i < 4; i++) {
    const t = 0.05 + i * 0.225;
    out += g.line(g.P(t, 0.06), g.P(t, 0.94), 'stroke="rgba(110,120,132,0.35)" stroke-width="1.2"');
    out += g.line(g.P(0.06, t), g.P(0.94, t), 'stroke="rgba(110,120,132,0.35)" stroke-width="1.2"');
  }
  // 靠路缘一侧的黄色盲道砖
  for (let i = 0; i < 8; i++) {
    const v0 = 0.12 + i * 0.1;
    out += groundRect(g, 0.84, v0, 0.93, v0 + 0.075, '#e2bf4a', { opacity: 0.92 });
  }

  // 候车亭：后板 + 侧板玻璃
  const glassBack = 'fill="rgba(150,198,232,0.42)" stroke="rgba(232,242,251,0.9)" stroke-width="1.8"';
  const glassSide = 'fill="rgba(120,170,210,0.34)" stroke="rgba(232,242,251,0.85)" stroke-width="1.8"';
  out += g.poly([g.P(0.26, 0.18, 6), g.P(0.64, 0.18, 6), g.P(0.64, 0.18, 70), g.P(0.26, 0.18, 70)], glassBack);
  out += g.poly([g.P(0.26, 0.18, 6), g.P(0.26, 0.46, 6), g.P(0.26, 0.46, 70), g.P(0.26, 0.18, 70)], glassSide);
  out += g.line(g.P(0.45, 0.18, 6), g.P(0.45, 0.18, 70), 'stroke="#eef3f8" stroke-width="2.2"');

  // 立柱
  for (const [u, v] of [[0.26, 0.46], [0.64, 0.46], [0.26, 0.18], [0.64, 0.18]]) {
    const [x, y] = g.P(u, v);
    out += `<rect x="${g.f(x - 2.3)}" y="${g.f(y - 70)}" width="4.6" height="70" fill="#58616e"/>`;
  }
  // 候车长椅
  out += box(g, 0.31, 0.27, 0.57, 0.37, 6, { top: '#c79b63', left: '#8f6a3f', right: '#aa804f' }, { z0: 19 });
  out += box(g, 0.31, 0.36, 0.57, 0.39, 14, { top: '#b98a55', left: '#7f5c36', right: '#9a7346' }, { z0: 19 });

  // 顶棚（带蓝色饰条）
  out += box(g, 0.22, 0.12, 0.7, 0.5, 7, { top: '#e9edf2', left: '#98a2af', right: '#bfc7d1' }, { z0: 76, stroke: 'rgba(30,40,55,0.35)' });
  out += g.line(g.P(0.24, 0.31, 83.5), g.P(0.68, 0.31, 83.5), 'stroke="#2563eb" stroke-width="4.5" opacity="0.85"');

  // 站牌：立杆 + 圆形公交标志 + 时刻表牌
  const [sx, sy] = g.P(0.82, 0.78);
  out += `<ellipse cx="${g.f(sx + 4)}" cy="${g.f(sy + 1)}" rx="9" ry="4" fill="rgba(0,0,0,0.22)"/>`;
  out += `<rect x="${g.f(sx - 2.2)}" y="${g.f(sy - 92)}" width="4.4" height="92" fill="#58616e"/>`;
  out += `<rect x="${g.f(sx - 2.2)}" y="${g.f(sy - 92)}" width="1.6" height="92" fill="rgba(255,255,255,0.25)"/>`;
  // 圆形标志牌
  out += `<circle cx="${g.f(sx)}" cy="${g.f(sy - 110)}" r="16" fill="#1d5fbf" stroke="#ffffff" stroke-width="3"/>`;
  out += `<rect x="${g.f(sx - 8)}" y="${g.f(sy - 116)}" width="16" height="11" rx="3" fill="#ffffff"/>`;
  out += `<rect x="${g.f(sx - 7)}" y="${g.f(sy - 113.5)}" width="4.5" height="3.6" fill="#1d5fbf"/>`;
  out += `<rect x="${g.f(sx + 2)}" y="${g.f(sy - 113.5)}" width="4.5" height="3.6" fill="#1d5fbf"/>`;
  out += `<circle cx="${g.f(sx - 5)}" cy="${g.f(sy - 103.6)}" r="2" fill="#1d5fbf"/>`;
  out += `<circle cx="${g.f(sx + 5)}" cy="${g.f(sy - 103.6)}" r="2" fill="#1d5fbf"/>`;
  // 线路时刻表牌
  out += `<rect x="${g.f(sx - 12)}" y="${g.f(sy - 88)}" width="24" height="13" rx="2.5" fill="#f4f6f9" stroke="#94a3b8" stroke-width="1.2"/>`;
  out += `<line x1="${g.f(sx - 7)}" y1="${g.f(sy - 84)}" x2="${g.f(sx + 7)}" y2="${g.f(sy - 84)}" stroke="#334155" stroke-width="1.7"/>`;
  out += `<line x1="${g.f(sx - 7)}" y1="${g.f(sy - 80)}" x2="${g.f(sx + 3)}" y2="${g.f(sy - 80)}" stroke="#94a3b8" stroke-width="1.4"/>`;

  return out;
}

const ASSETS = [
  [0, 0, drawBusStop, 'bus_stop'],
];

function buildSvg() {
  let cells = '';
  for (const [row, col, drawFn, name] of ASSETS) {
    cells += `<g transform="translate(${(col * CW).toFixed(2)} ${(row * CH).toFixed(2)})" data-asset="${name}">${drawFn()}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET}" height="${SHEET}" viewBox="0 0 ${SHEET} ${SHEET}">${cells}</svg>`;
}

async function main() {
  const svg = buildSvg();
  const png = await sharp(Buffer.from(svg), { density: 72 }).png({ compressionLevel: 9 }).toBuffer();
  const pngPath = path.join(OUT_DIR, 'sprites_transit.png');
  const webpPath = path.join(OUT_DIR, 'sprites_transit.webp');
  await sharp(png).toFile(pngPath);
  await sharp(png).webp({ quality: 90, lossless: false }).toFile(webpPath);
  // 缩略预览，便于人工检查（不参与游戏）
  await sharp(png)
    .extract({ left: 0, top: 0, width: Math.round(CW), height: Math.round(CH) })
    .resize(360, 300)
    .png()
    .toFile(path.join(OUT_DIR, '..', '..', '.workbuddy', 'tmp', 'bus_stop_preview.png'));
  console.log('generated:', pngPath, webpPath);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
