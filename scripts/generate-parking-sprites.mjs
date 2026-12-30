#!/usr/bin/env node
/**
 * 生成停车场精灵图集（5 列 × 6 行，2048×2048，透明底）
 *
 * 输出：public/assets/sprites_parking.png 与 .webp
 * 使用：node scripts/generate-parking-sprites.mjs
 *
 * 单元格内的等距投影与游戏里 1x1 / 2x2 地标一致：
 *  - 地面菱形宽 392、高 196（2:1 等距），中心偏下，给建筑留出高度空间；
 *  - 2x2 素材在定义里 scale=1.0，使菱形正好覆盖 2x2 地块；
 *  - 车位坐标（u, v ∈ [0,size]）与 src/games/isocity/types/parking.ts 中的
 *    可视车位布局一一对应，游戏里停放的车辆会停在画好的车位里。
 */

import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, '..', 'public', 'assets');

const SHEET = 2048;
const COLS = 5;
const ROWS = 6;
const CW = SHEET / COLS; // 409.6
const CH = SHEET / ROWS; // 341.333
const CX = CW / 2; // 204.8
const TOP = 132; // 地面菱形上角 y
const HW = 196; // 地面菱形半宽
const HH = 98; // 地面菱形半高

// ---------------------------------------------------------------------------
// 几何与绘制工具
// ---------------------------------------------------------------------------

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 单个单元格的等距投影工具，u,v ∈ [0, size]，z 为向上像素（单元格坐标）。 */
function makeGeom(size) {
  const k = 1 / size;
  const P = (u, v, z = 0) => [CX + (u - v) * HW * k, TOP + (u + v) * HH * k - z];
  const f = (n) => (Math.round(n * 10) / 10).toString();
  const pts = (arr) => arr.map((p) => `${f(p[0])},${f(p[1])}`).join(' ');
  const poly = (arr, attrs) => `<polygon points="${pts(arr)}" ${attrs}/>`;
  const line = (a, b, attrs) => `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" ${attrs}/>`;
  return { size, k, P, f, pts, poly, line };
}

const CAR_COLORS = [
  '#d97777', '#d4a01f', '#2ba67a', '#4d84c8', '#9a6ac9',
  '#e4e6ea', '#5c6470', '#d98a3f', '#3f9bb0', '#b9c3cc',
];

const DIR_ANGLE = { e: -31, w: 149, n: -149, s: 31 };

/** 在单元格里画一辆等距小汽车（俯视斜放，带阴影与高光）。 */
function car(g, u, v, dir, color, opts = {}) {
  const { z = 0, scale = 1, shadow = true, opacity = 1 } = opts;
  const [x, y] = g.P(u, v, z);
  const L = (58 / g.size) * scale; // 车长
  const W = (29 / g.size) * scale; // 车宽
  const angle = DIR_ANGLE[dir] ?? DIR_ANGLE.e;
  const l = L / 2;
  const w = W / 2;
  const r = Math.max(1.2, w * 0.45);
  return `
  <g transform="translate(${g.f(x)} ${g.f(y)}) rotate(${angle})" opacity="${opacity}">
    ${shadow ? `<ellipse cx="${g.f(l * 0.06)}" cy="${g.f(w * 0.42)}" rx="${g.f(l * 1.08)}" ry="${g.f(w * 0.95)}" fill="rgba(0,0,0,0.32)"/>` : ''}
    <rect x="${g.f(-l)}" y="${g.f(-w)}" width="${g.f(L)}" height="${g.f(W)}" rx="${g.f(r)}" fill="${color}" stroke="rgba(0,0,0,0.28)" stroke-width="${g.f(Math.max(0.6, L * 0.018))}"/>
    <rect x="${g.f(-l * 0.92)}" y="${g.f(-w * 0.68)}" width="${g.f(L * 0.84)}" height="${g.f(W * 0.34)}" rx="${g.f(w * 0.28)}" fill="rgba(255,255,255,0.22)"/>
    <rect x="${g.f(-l * 0.34)}" y="${g.f(-w * 0.72)}" width="${g.f(L * 0.46)}" height="${g.f(W * 0.72)}" rx="${g.f(w * 0.3)}" fill="rgba(22,32,46,0.62)"/>
    <rect x="${g.f(l * 0.18)}" y="${g.f(-w * 0.66)}" width="${g.f(L * 0.2)}" height="${g.f(W * 0.62)}" rx="${g.f(w * 0.25)}" fill="rgba(180,218,240,0.72)"/>
    <rect x="${g.f(-l * 0.98)}" y="${g.f(-w * 0.5)}" width="${g.f(l * 0.14)}" height="${g.f(w * 0.34)}" rx="${g.f(w * 0.1)}" fill="#ffe9a8" opacity="0.9"/>
    <rect x="${g.f(-l * 0.98)}" y="${g.f(w * 0.16)}" width="${g.f(l * 0.14)}" height="${g.f(w * 0.34)}" rx="${g.f(w * 0.1)}" fill="#ffe9a8" opacity="0.9"/>
    <rect x="${g.f(l * 0.3)}" y="${g.f(-w * 1.02)}" width="${g.f(l * 0.3)}" height="${g.f(W * 0.1)}" rx="${g.f(w * 0.1)}" fill="#1d232b"/>
    <rect x="${g.f(l * 0.3)}" y="${g.f(w * 0.92)}" width="${g.f(l * 0.3)}" height="${g.f(W * 0.1)}" rx="${g.f(w * 0.1)}" fill="#1d232b"/>
    <rect x="${g.f(-l * 0.72)}" y="${g.f(-w * 1.02)}" width="${g.f(l * 0.3)}" height="${g.f(W * 0.1)}" rx="${g.f(w * 0.1)}" fill="#1d232b"/>
    <rect x="${g.f(-l * 0.72)}" y="${g.f(w * 0.92)}" width="${g.f(l * 0.3)}" height="${g.f(W * 0.1)}" rx="${g.f(w * 0.1)}" fill="#1d232b"/>
  </g>`;
}

/** 等距立方体：顶面 + 可见的两面侧墙。 */
function box(g, u0, v0, u1, v1, h, colors, opts = {}) {
  const { z0 = 0, stroke = 'rgba(0,0,0,0.18)', sw = 0.8, topImage = '' } = opts;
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
    ${g.poly([A, B, C, D], `fill="${colors.top}" stroke="${stroke}" stroke-width="${sw}"`)}
    ${topImage}`;
}

/** 地面底板：带厚度的等距地块（顶面 + 两条可见侧边）。 */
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

/** 在菱形地表上撒细碎噪点（沥青/草地质感）。 */
function speckles(g, count, colors, seed, opts = {}) {
  const r = rng(seed);
  const s = g.size;
  const { u0 = 0.03, v0 = 0.03, u1 = s - 0.03, v1 = s - 0.03, rMin = 0.8, rMax = 2.2, opacity = 0.5 } = opts;
  let out = '';
  for (let i = 0; i < count; i++) {
    const u = u0 + r() * (u1 - u0);
    const v = v0 + r() * (v1 - v0);
    const [x, y] = g.P(u, v);
    const rad = rMin + r() * (rMax - rMin);
    const c = colors[Math.floor(r() * colors.length)];
    out += `<ellipse cx="${g.f(x)}" cy="${g.f(y)}" rx="${g.f(rad)}" ry="${g.f(rad * 0.55)}" fill="${c}" opacity="${opacity}"/>`;
  }
  return out;
}

/** 贴地矩形（等距平行四边形）。 */
function groundRect(g, u0, v0, u1, v1, fill, opts = {}) {
  const { opacity = 1, rx = 0, stroke = 'none', sw = 0, z = 0 } = opts;
  const p = [g.P(u0, v0, z), g.P(u1, v0, z), g.P(u1, v1, z), g.P(u0, v1, z)];
  return g.poly(p, `fill="${fill}" opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}"${rx ? '' : ''}`);
}

/** 停车位分隔线：vertical = 沿 v 方向的分隔线（u 固定）。 */
function bayLineV(g, u, v0, v1, color = '#ece7d8', sw = 2.6, opacity = 0.86) {
  return g.line(g.P(u, v0), g.P(u, v1), `stroke="${color}" stroke-width="${sw}" opacity="${opacity}" stroke-linecap="round"`);
}
function bayLineU(g, v, u0, u1, color = '#ece7d8', sw = 2.6, opacity = 0.86) {
  return g.line(g.P(u0, v), g.P(u1, v), `stroke="${color}" stroke-width="${sw}" opacity="${opacity}" stroke-linecap="round"`);
}

/** 树：树干 + 两团树冠 + 影子。 */
function tree(g, u, v, scale = 1, hue = 0) {
  const [x, y] = g.P(u, v);
  const k = (g.size === 1 ? 1 : 0.62) * scale;
  const trunkH = 15 * k;
  const crownR = 15 * k;
  const c1 = hue ? '#7fb35a' : '#6da84f';
  const c2 = hue ? '#5d9442' : '#4f8a3d';
  return `
  <g>
    <ellipse cx="${g.f(x + 4 * k)}" cy="${g.f(y + 1)}" rx="${g.f(13 * k)}" ry="${g.f(6 * k)}" fill="rgba(0,0,0,0.26)"/>
    <rect x="${g.f(x - 2.2 * k)}" y="${g.f(y - trunkH)}" width="${g.f(4.4 * k)}" height="${g.f(trunkH)}" rx="${g.f(1.4 * k)}" fill="#6b4f37"/>
    <circle cx="${g.f(x - crownR * 0.42)}" cy="${g.f(y - trunkH - crownR * 0.48)}" r="${g.f(crownR * 0.78)}" fill="${c2}"/>
    <circle cx="${g.f(x + crownR * 0.42)}" cy="${g.f(y - trunkH - crownR * 0.42)}" r="${g.f(crownR * 0.76)}" fill="${c1}"/>
    <circle cx="${g.f(x)}" cy="${g.f(y - trunkH - crownR * 0.95)}" r="${g.f(crownR * 0.8)}" fill="${hue ? '#93c66a' : '#7ab55c'}"/>
    <circle cx="${g.f(x - crownR * 0.25)}" cy="${g.f(y - trunkH - crownR * 1.15)}" r="${g.f(crownR * 0.42)}" fill="rgba(255,255,255,0.14)"/>
  </g>`;
}

/** 路灯：灯杆 + 挑臂 + 灯头 + 影子。 */
function lamp(g, u, v, scale = 1) {
  const [x, y] = g.P(u, v);
  const k = (g.size === 1 ? 1 : 0.66) * scale;
  const h = 54 * k;
  return `
  <g>
    <ellipse cx="${g.f(x + 5 * k)}" cy="${g.f(y + 1)}" rx="${g.f(9 * k)}" ry="${g.f(4 * k)}" fill="rgba(0,0,0,0.22)"/>
    <rect x="${g.f(x - 1.6 * k)}" y="${g.f(y - h)}" width="${g.f(3.2 * k)}" height="${g.f(h)}" rx="${g.f(1.2 * k)}" fill="#5d636b"/>
    <rect x="${g.f(x - 1.6 * k)}" y="${g.f(y - h)}" width="${g.f(1.2 * k)}" height="${g.f(h)}" fill="rgba(255,255,255,0.22)"/>
    <path d="M ${g.f(x)} ${g.f(y - h)} q ${g.f(12 * k)} ${g.f(-4 * k)} ${g.f(17 * k)} ${g.f(1 * k)}" fill="none" stroke="#5d636b" stroke-width="${g.f(2.2 * k)}" stroke-linecap="round"/>
    <rect x="${g.f(x + 12 * k)}" y="${g.f(y - h - 2 * k)}" width="${g.f(12 * k)}" height="${g.f(5 * k)}" rx="${g.f(2 * k)}" fill="#e8edf2" stroke="#8b939c" stroke-width="${g.f(0.8 * k)}"/>
    <ellipse cx="${g.f(x + 18 * k)}" cy="${g.f(y - h + 3 * k)}" rx="${g.f(5 * k)}" ry="${g.f(2 * k)}" fill="#fff6cf" opacity="0.7"/>
  </g>`;
}

/** 字母 P 的立体牌（蓝色方牌 + 白色 P）。 */
function pSign(g, u, v, z, opts = {}) {
  const { label = 'P', bg = '#2f6fc4', fg = '#ffffff', scale = 1, pole = true, sub = '' } = opts;
  const [x, y] = g.P(u, v, z);
  const k = (g.size === 1 ? 1 : 0.68) * scale;
  const bw = 26 * k;
  const bh = 26 * k;
  const px = x + 4 * k;
  const py = y - 46 * k;
  const fontSize = (label.length > 1 ? 12 : 20) * k;
  return `
  <g>
    <ellipse cx="${g.f(x + 5 * k)}" cy="${g.f(y + 1)}" rx="${g.f(8 * k)}" ry="${g.f(3.6 * k)}" fill="rgba(0,0,0,0.25)"/>
    ${pole ? `<rect x="${g.f(x - 1.8 * k)}" y="${g.f(py + bh - 2 * k)}" width="${g.f(3.6 * k)}" height="${g.f(Math.max(4, y - py - bh + 2 * k))}" fill="#596069"/>` : ''}
    <rect x="${g.f(px - bw / 2)}" y="${g.f(py - bh)}" width="${g.f(bw)}" height="${g.f(bh)}" rx="${g.f(3.5 * k)}" fill="${bg}" stroke="rgba(255,255,255,0.85)" stroke-width="${g.f(1.4 * k)}"/>
    <text x="${g.f(px)}" y="${g.f(py - bh / 2 + fontSize * 0.36)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="${g.f(fontSize)}" fill="${fg}">${label}</text>
    ${sub ? `<text x="${g.f(px)}" y="${g.f(py + 4 * k)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${g.f(9 * k)}" fill="#ffffff">${sub}</text>` : ''}
  </g>`;
}

/** 斜向停车标志牌（立于地面，杆顶朝向等距视角）。 */
function arrowMark(g, u, v, dir = 'e', color = '#ece7d8') {
  const [x, y] = g.P(u, v);
  const rot = DIR_ANGLE[dir] ?? 0;
  return `<g transform="translate(${g.f(x)} ${g.f(y)}) rotate(${rot}) scale(1,0.62)" opacity="0.8">
    <path d="M -14 0 H 10 M 3 -6 L 11 0 L 3 6" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
}

// ---------------------------------------------------------------------------
// 各停车场素材
// ---------------------------------------------------------------------------

/** 1. 地面停车场（1x1，6 车位） */
function drawParkingLot() {
  const g = makeGeom(1);
  const s = 1;
  let out = '';
  out += slab(g, { top: '#474c54', left: '#5f646b', right: '#7b8088' }, 10);
  // 沥青渐变
  out += groundRect(g, 0.02, 0.02, 0.98, 0.98, 'url(#asphalt)', { opacity: 0.92 });
  // 内圈路缘
  out += g.poly([g.P(0.06, 0.06), g.P(0.94, 0.06), g.P(0.94, 0.94), g.P(0.06, 0.94)], 'fill="none" stroke="#a7abb0" stroke-width="2.4" opacity="0.5"');
  out += speckles(g, 60, ['#2f343a', '#5d636b', '#3a3f46'], 11, { u0: 0.08, v0: 0.08, u1: 0.92, v1: 0.92, rMin: 0.8, rMax: 1.8, opacity: 0.55 });

  // 两排车位（每排 3 个）：与 parking.ts 的槽位一致
  const us = [0.21, 0.5, 0.79];
  for (const back of [true, false]) {
    const vInner = back ? 0.42 : 0.58;
    const vOuter = back ? 0.09 : 0.91;
    // 分隔线
    for (const uEdge of [0.07, 0.355, 0.645, 0.93]) {
      out += bayLineV(g, uEdge, vOuter, vInner, '#ece7d8', 2.2, 0.82);
    }
    // 封闭端线
    out += bayLineU(g, vOuter, 0.07, 0.93, '#ece7d8', 2.2, 0.82);
  }
  // 通道中心虚线
  for (let i = 0; i < 5; i++) {
    out += g.line(g.P(0.12 + i * 0.17, 0.5), g.P(0.2 + i * 0.17, 0.5), 'stroke="#e2b93b" stroke-width="2" opacity="0.75" stroke-linecap="round"');
  }
  out += arrowMark(g, 0.86, 0.5, 'e');
  // 入口（右下侧）警示桩
  for (const [u, v] of [[0.985, 0.78], [0.985, 0.22]]) {
    const [x, y] = g.P(u, v);
    out += `<rect x="${g.f(x - 2.4)}" y="${g.f(y - 12)}" width="4.8" height="12" rx="1.6" fill="#e2b93b" stroke="rgba(0,0,0,0.3)" stroke-width="0.8"/>`;
    out += `<rect x="${g.f(x - 2.4)}" y="${g.f(y - 8)}" width="4.8" height="3" fill="#2f3338"/>`;
  }
  // 静物：通道里一辆正在寻位的车 + 入口驶入的车
  out += car(g, 0.38, 0.5, 'e', '#3f9bb0', { shadow: true });
  out += car(g, 0.9, 0.62, 'w', '#d4a01f', { shadow: true, scale: 0.96 });
  // 角落绿化与灯杆、P 牌
  out += tree(g, 0.08, 0.08, 0.62, 1);
  out += lamp(g, 0.92, 0.94, 0.72);
  out += pSign(g, 0.94, 0.66, 30, { scale: 0.9 });
  return out;
}

/** 2. 生态停车场（2x2，16 车位） */
function drawEcoLot() {
  const g = makeGeom(2);
  let out = '';
  // 草地底板
  out += slab(g, { top: 'url(#grass)', left: '#5d7d45', right: '#7d9c5b' }, 9);
  out += speckles(g, 120, ['#5d8f46', '#82b260', '#6ea155'], 23, { u0: 0.06, v0: 0.06, u1: 1.94, v1: 1.94, rMin: 1, rMax: 2.6, opacity: 0.55 });

  // 植草砖铺装区（两排车位带 + 通道）
  for (const [v0, v1] of [[0.2, 0.72], [1.28, 1.8]]) {
    out += groundRect(g, 0.14, v0, 1.86, v1, '#5a625c', { opacity: 0.94 });
    // 植草砖网格
    for (let i = 1; i < 8; i++) {
      const u = 0.14 + i * 0.215;
      out += g.line(g.P(u, v0), g.P(u, v1), 'stroke="#6f8a5f" stroke-width="1.2" opacity="0.5"');
    }
    for (const vv of [v0 + 0.17, v0 + 0.35]) {
      out += g.line(g.P(0.14, vv), g.P(1.86, vv), 'stroke="#6f8a5f" stroke-width="1.1" opacity="0.42"');
    }
    // 分隔线 + 端线
    for (let i = 0; i <= 8; i++) {
      const u = 0.14 + i * 0.215;
      out += bayLineV(g, u, v0, v1, '#e9e5d6', 2.2, 0.8);
    }
    out += bayLineU(g, v0, 0.14, 1.86, '#e9e5d6', 2.2, 0.55);
    out += bayLineU(g, v1, 0.14, 1.86, '#e9e5d6', 2.2, 0.55);
  }
  // 中央通道（浅色透水砖）
  out += groundRect(g, 0.14, 0.74, 1.86, 1.26, '#8f8b80', { opacity: 0.9 });
  for (let i = 0; i < 14; i++) {
    const u = 0.18 + i * 0.12;
    out += g.line(g.P(u, 0.75), g.P(u, 1.25), 'stroke="#7a766c" stroke-width="1" opacity="0.5"');
  }
  for (let i = 0; i < 3; i++) {
    const v = 0.86 + i * 0.14;
    out += g.line(g.P(0.15, v), g.P(1.85, v), 'stroke="#7a766c" stroke-width="1" opacity="0.45"');
  }
  // 通道箭头
  out += arrowMark(g, 0.62, 1.0, 'e');
  out += arrowMark(g, 1.4, 1.0, 'w');
  // 入口导流
  out += groundRect(g, 1.86, 0.86, 2.0, 1.14, '#8f8b80', { opacity: 0.9 });
  // 绿化树阵（边缘 + 两排之间的隔离带）
  out += tree(g, 0.1, 0.06, 1.0, 0);
  out += tree(g, 0.55, 0.05, 1.15, 1);
  out += tree(g, 1.05, 0.04, 0.95, 0);
  out += tree(g, 1.55, 0.06, 1.1, 1);
  out += tree(g, 1.93, 1.1, 1.0, 0);
  out += tree(g, 1.94, 1.92, 0.95, 1);
  out += tree(g, 0.07, 1.5, 0.95, 1);
  out += lamp(g, 0.07, 1.02, 0.9);
  out += lamp(g, 1.93, 0.42, 0.9);
  // 静物车（通道行驶）
  out += car(g, 0.95, 1.0, 'e', '#4d84c8');
  out += car(g, 1.62, 0.9, 'w', '#e4e6ea', { scale: 0.96 });
  // P 牌（右下入口）
  out += pSign(g, 1.9, 1.92, 30, { scale: 0.86 });
  return out;
}

/** 3. 多层停车楼（2x2，64 车位，屋顶 6 个可视车位） */
function drawParkingGarage() {
  const g = makeGeom(2);
  let out = '';
  out += slab(g, { top: '#b9b5aa', left: '#8f8b80', right: '#a5a196' }, 9);
  const LV = [0, 38, 76, 114]; // 各层楼板高度
  const u0 = 0.14, v0 = 0.12, u1 = 1.72, v1 = 1.78;

  // 地面层内部（暗色背景）
  out += groundRect(g, u0, v0, u1, v1, '#3d424a', { z: 1 });
  // 地面前排停车与柱子
  out += bayLineU(g, 1.62, u0 + 0.05, u1 - 0.05, '#ece7d8', 2.2, 0.7);
  for (let i = 0; i <= 6; i++) {
    out += bayLineV(g, u0 + 0.06 + i * 0.24, 1.36, 1.62, '#ece7d8', 2, 0.65);
  }
  out += car(g, 0.42, 1.48, 'e', '#d4a01f');
  out += car(g, 0.9, 1.48, 'e', '#5c6470');
  out += car(g, 1.38, 1.48, 'e', '#2ba67a');

  // 逐层绘制（从下到上）：楼板 + 后墙 + 层内车辆 + 立柱 + 护栏
  for (let lv = 1; lv <= 2; lv++) {
    const y = LV[lv];
    // 后墙（左侧面 v=v0 与右侧面 u=u0 内壁）
    out += g.poly([g.P(u0, v0, y), g.P(u1, v0, y), g.P(u1, v0, LV[lv - 1]), g.P(u0, v0, LV[lv - 1])], 'fill="#5a5f68" opacity="0.92"');
    out += g.poly([g.P(u0, v0, y), g.P(u0, v1, y), g.P(u0, v1, LV[lv - 1]), g.P(u0, v0, LV[lv - 1])], 'fill="#474b53" opacity="0.92"');
    // 层内停放的小车（后墙前）
    const isTop = false;
    void isTop;
    out += car(g, 0.42, 0.55, 'w', '#4d84c8', { z: y - 2, scale: 0.94 });
    out += car(g, 0.85, 0.55, 'w', '#e4e6ea', { z: y - 2, scale: 0.94 });
    out += car(g, 1.28, 0.55, 'w', '#d97777', { z: y - 2, scale: 0.94 });
    out += car(g, 0.5, 1.5, 'e', '#9a6ac9', { z: y - 2, scale: 0.94 });
    out += car(g, 0.98, 1.5, 'e', '#d4a01f', { z: y - 2, scale: 0.94 });
    out += car(g, 1.45, 1.5, 'e', '#3f9bb0', { z: y - 2, scale: 0.94 });
    // 楼板（顶面 + 侧沿）
    out += box(g, u0, v0, u1, v1, 5, { top: '#cfcbc0', left: '#9a968c', right: '#b2aea3' }, { z0: y - 5 });
    // 立柱（前排）
    for (let i = 0; i <= 4; i++) {
      const cu = u0 + 0.03 + i * ((u1 - u0 - 0.06) / 4);
      out += box(g, cu - 0.035, v1 - 0.07, cu + 0.035, v1, 5, { top: '#d7d3c9', left: '#a8a49a', right: '#bfbbb0' }, { z0: y });
    }
    // 护栏：前右沿口黄条
    out += g.line(g.P(u0, v1, y + 7), g.P(u1, v1, y + 7), 'stroke="#e6b83c" stroke-width="3.2" stroke-linecap="round"');
    out += g.line(g.P(u1, v0, y + 7), g.P(u1, v1, y + 7), 'stroke="#d9a92f" stroke-width="3.2" stroke-linecap="round"');
    out += g.line(g.P(u0, v1, y + 4), g.P(u1, v1, y + 4), 'stroke="rgba(255,255,255,0.28)" stroke-width="1.4"');
  }

  // 屋顶层（第 3 层屋面）：6 个车位
  const roofY = LV[3];
  out += box(g, u0, v0, u1, v1, 5, { top: '#d3cfc4', left: '#9a968c', right: '#b2aea3' }, { z0: roofY - 5 });
  // 屋顶车位线：两排各 3 个（避开左上角楼梯间）
  for (const [vA, vB] of [[0.34, 0.86], [1.1, 1.62]]) {
    for (let i = 0; i <= 3; i++) {
      const u = 0.44 + i * 0.36;
      out += g.line(g.P(u, vA, roofY), g.P(u, vB, roofY), 'stroke="#f1ede1" stroke-width="2.4" opacity="0.9" stroke-linecap="round"');
    }
    out += g.line(g.P(0.44, vA, roofY), g.P(1.52, vA, roofY), 'stroke="#f1edd8" stroke-width="2.4" opacity="0.7"');
  }
  // 屋顶护栏
  out += g.line(g.P(u0, v1, roofY + 8), g.P(u1, v1, roofY + 8), 'stroke="#e6b83c" stroke-width="3.4" stroke-linecap="round"');
  out += g.line(g.P(u1, v0, roofY + 8), g.P(u1, v1, roofY + 8), 'stroke="#d9a92f" stroke-width="3.4" stroke-linecap="round"');
  for (let i = 0; i <= 6; i++) {
    const uu = u0 + i * ((u1 - u0) / 6);
    out += g.line(g.P(uu, v1, roofY), g.P(uu, v1, roofY + 8), 'stroke="#c99a28" stroke-width="1.8"');
  }
  // 屋顶角部楼梯间 / 电梯机房
  out += box(g, 0.16, 0.16, 0.42, 0.46, 24, { top: '#dedad0', left: '#a8a49a', right: '#c1bdb2' }, { z0: roofY });
  out += box(g, 0.21, 0.21, 0.37, 0.41, 4, { top: '#9aa2ac', left: '#767d86', right: '#8a919a' }, { z0: roofY + 24 });
  // 蓝色标识带（楼体右前立面）
  out += g.poly([g.P(u1, v0 + 0.1, roofY - 10), g.P(u1, v1 - 0.1, roofY - 10), g.P(u1, v1 - 0.1, roofY - 22), g.P(u1, v0 + 0.1, roofY - 22)], 'fill="#3d6db0" opacity="0.92"');

  // 外部匝道（右侧，从地面盘旋上屋顶）：坡道板 + 边梁，不再画整面三角墙
  const ru0 = 1.76, ru1 = 1.97;
  const vA = 1.9, vB = 0.58;
  const zA = 2, zB = roofY - 2;
  const rampPoint = (u, t, dz = 0) => {
    const v = vA + (vB - vA) * t;
    const z = zA + (zB - zA) * t + dz;
    return g.P(u, v, z);
  };
  // 坡道板底面厚度（右侧边梁可见）
  out += g.poly([rampPoint(ru1, 0), rampPoint(ru1, 1), rampPoint(ru1, 1, -9), rampPoint(ru1, 0, -9)], 'fill="#8f8b80" stroke="rgba(0,0,0,0.22)" stroke-width="0.9"');
  // 坡道面
  out += g.poly([rampPoint(ru0, 0), rampPoint(ru1, 0), rampPoint(ru1, 1), rampPoint(ru0, 1)], 'fill="#4c5159" stroke="rgba(0,0,0,0.28)" stroke-width="1"');
  // 坡道两侧黄边线
  out += g.line(rampPoint(ru0 + 0.02, 0.02), rampPoint(ru0 + 0.02, 0.98), 'stroke="#e6b83c" stroke-width="2.4" opacity="0.9"');
  out += g.line(rampPoint(ru1 - 0.02, 0.02), rampPoint(ru1 - 0.02, 0.98), 'stroke="#e6b83c" stroke-width="1.8" opacity="0.75"');
  // 坡道导向箭头（指向上坡方向）
  for (let i = 0; i < 4; i++) {
    const t = 0.12 + i * 0.22;
    const a = rampPoint((ru0 + ru1) / 2, t);
    const b = rampPoint((ru0 + ru1) / 2, t + 0.08);
    const [mx, my] = a;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    out += `<path d="M ${g.f(mx - ux * 5 - uy * 5)} ${g.f(my - uy * 5 + ux * 5)} L ${g.f(mx + ux * 5)} ${g.f(my + uy * 5)} L ${g.f(mx - ux * 5 + uy * 5)} ${g.f(my - uy * 5 - ux * 5)}" fill="none" stroke="#f1ede1" stroke-width="2.2" opacity="0.78" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  // 底层入口门洞（蓝棚 + 立柱）
  out += box(g, 0.9, 1.6, 1.52, 1.98, 7, { top: '#3d6db0', left: '#2f558c', right: '#37619f' }, { z0: 24 });
  out += g.poly([g.P(0.9, 1.98, 24), g.P(1.52, 1.98, 24), g.P(1.52, 1.98, 19), g.P(0.9, 1.98, 19)], 'fill="#274a7d"');
  out += g.line(g.P(0.92, 1.98, 24), g.P(0.92, 1.98, 0), 'stroke="#c9c5bb" stroke-width="3.2"');
  out += g.line(g.P(1.5, 1.98, 24), g.P(1.5, 1.98, 0), 'stroke="#c9c5bb" stroke-width="3.2"');
  // 入口蓝棚上的 P 标识
  const [px, py] = g.P(1.21, 1.99, 31);
  out += `<g><rect x="${g.f(px - 19)}" y="${g.f(py - 30)}" width="38" height="26" rx="4" fill="#2f6fc4" stroke="#ffffff" stroke-width="1.8"/><text x="${g.f(px)}" y="${g.f(py - 10)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="20" fill="#ffffff">P</text></g>`;
  // 驶入入口的车
  out += car(g, 1.21, 1.82, 'w', '#4d84c8', { z: 2, shadow: true });
  return out;
}

/** 4. 地下停车场（2x2，48 车位，地面 4 个访客车位） */
function drawUndergroundLot() {
  const g = makeGeom(2);
  let out = '';
  out += slab(g, { top: 'url(#grass)', left: '#5d7d45', right: '#7d9c5b' }, 9);
  out += speckles(g, 110, ['#5d8f46', '#82b260', '#6ea155'], 37, { u0: 0.06, v0: 0.06, u1: 1.94, v1: 1.94, rMin: 1, rMax: 2.6, opacity: 0.5 });

  // 广场步道（浅色石材）
  out += groundRect(g, 0.1, 0.9, 1.9, 1.22, '#cdc6b4', { opacity: 0.95 });
  out += groundRect(g, 0.92, 0.16, 1.22, 1.9, '#cdc6b4', { opacity: 0.95 });
  for (let i = 0; i < 6; i++) {
    out += g.line(g.P(0.14 + i * 0.3, 0.92), g.P(0.14 + i * 0.3, 1.2), 'stroke="#b3ab97" stroke-width="1" opacity="0.6"');
  }

  // 身后绿化（先画，避免盖住广场建筑）
  out += tree(g, 0.16, 0.16, 1.0);
  out += tree(g, 0.2, 0.62, 0.9, 1);
  out += tree(g, 0.3, 1.02, 1.0, 1);
  out += tree(g, 0.62, 1.0, 0.92);
  out += tree(g, 1.76, 1.05, 0.95, 1);
  out += tree(g, 0.16, 1.72, 0.95);

  // 地下入口坡道（后半部右侧）：洞口 + 下坡 + 挡土墙 + 黄黑警示
  const h0u = 0.98, h1u = 1.62, h0v = 0.2, h1v = 0.86;
  out += g.poly([g.P(h0u, h0v), g.P(h1u, h0v), g.P(h1u, h1v), g.P(h0u, h1v)], 'fill="#2c3036"');
  // 洞内壁
  out += g.poly([g.P(h0u, h0v), g.P(h1u, h0v), g.P(h1u, h0v, -26), g.P(h0u, h0v, -26)], 'fill="#4c515a"');
  out += g.poly([g.P(h0u, h0v), g.P(h0u, h1v), g.P(h0u, h1v, -26), g.P(h0u, h0v, -26)], 'fill="#3a3e45"');
  // 下坡面（从后向前的透视暗坡）
  out += g.poly([g.P(h0u + 0.06, h0v + 0.04), g.P(h1u - 0.06, h0v + 0.04), g.P(h1u - 0.06, h1v - 0.04), g.P(h0u + 0.06, h1v - 0.04)], 'fill="url(#rampDark)"');
  // 坡面上的白色向下箭头（指向洞内）
  for (let i = 0; i < 3; i++) {
    const vv = h0v + 0.18 + i * 0.2;
    const [ax, ay] = g.P((h0u + h1u) / 2, vv);
    out += `<path d="M ${g.f(ax - 7)} ${g.f(ay - 4)} L ${g.f(ax)} ${g.f(ay + 4)} L ${g.f(ax + 7)} ${g.f(ay - 4)}" fill="none" stroke="#f1ede1" stroke-width="2.6" opacity="0.72" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  // 洞口边缘警示带（黄黑相间）
  out += g.line(g.P(h0u, h1v), g.P(h1u, h1v), 'stroke="#e6b83c" stroke-width="4"');
  out += g.line(g.P(h0u, h1v), g.P(h1u, h1v), 'stroke="#2b2e33" stroke-width="4" stroke-dasharray="4 5"');
  out += g.line(g.P(h1u, h0v), g.P(h1u, h1v), 'stroke="#e6b83c" stroke-width="3.4"');
  // 入口雨棚与限高杆（洞口上方）
  out += box(g, h0u - 0.04, h1v - 0.06, h1u + 0.04, h1v + 0.06, 6, { top: '#2f6fc4', left: '#244f92', right: '#2b5da9' }, { z0: 38 });
  out += g.line(g.P(h0u + 0.02, h1v, 38), g.P(h0u + 0.02, h1v, 0), 'stroke="#b9b5aa" stroke-width="3"');
  out += g.line(g.P(h1u - 0.02, h1v, 38), g.P(h1u - 0.02, h1v, 0), 'stroke="#b9b5aa" stroke-width="3"');
  // 限高警示牌（黄底）
  const [hx, hy] = g.P((h0u + h1u) / 2, h1v, 36);
  out += `<rect x="${g.f(hx - 25)}" y="${g.f(hy - 10)}" width="50" height="10" rx="2" fill="#e6b83c" stroke="rgba(0,0,0,0.25)" stroke-width="0.8"/><text x="${g.f(hx)}" y="${g.f(hy - 2.2)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="7.5" fill="#2b2e33">2.2m</text>`;

  // 玻璃出入口亭（楼梯/电梯）
  const gu0 = 0.3, gv0 = 0.26, gu1 = 0.82, gv1 = 0.74;
  out += box(g, gu0, gv0, gu1, gv1, 52, { top: '#93a9bd', left: '#587a99', right: '#7d9ab5' }, {});
  // 玻璃分格与反光
  out += g.line(g.P(gu0 + 0.17, gv1, 0), g.P(gu0 + 0.17, gv1, 52), 'stroke="rgba(255,255,255,0.4)" stroke-width="1.6"');
  out += g.line(g.P(gu0 + 0.34, gv1, 0), g.P(gu0 + 0.34, gv1, 52), 'stroke="rgba(255,255,255,0.4)" stroke-width="1.6"');
  out += g.line(g.P(gu1, gv0 + 0.16, 0), g.P(gu1, gv0 + 0.16, 52), 'stroke="rgba(255,255,255,0.4)" stroke-width="1.6"');
  out += g.line(g.P(gu1, gv0 + 0.32, 0), g.P(gu1, gv0 + 0.32, 52), 'stroke="rgba(255,255,255,0.4)" stroke-width="1.6"');
  out += box(g, gu0 - 0.04, gv0 - 0.04, gu1 + 0.04, gv1 + 0.04, 6, { top: '#e4e0d5', left: '#aaa69c', right: '#c4c0b5' }, { z0: 52 });
  // 入口门
  out += g.poly([g.P(gu0 + 0.3, gv1, 0), g.P(gu0 + 0.48, gv1, 0), g.P(gu0 + 0.48, gv1, 26), g.P(gu0 + 0.3, gv1, 26)], 'fill="#31465c" opacity="0.85"');

  // 长椅
  for (const [bu, bv] of [[0.5, 0.98], [1.42, 0.94]]) {
    const p = g.P(bu, bv);
    out += `<rect x="${g.f(p[0] - 12)}" y="${g.f(p[1] - 5)}" width="24" height="5" rx="1.5" fill="#8a6242" stroke="rgba(0,0,0,0.25)" stroke-width="0.8"/><rect x="${g.f(p[0] - 10)}" y="${g.f(p[1] - 10)}" width="20" height="3" rx="1" fill="#a3774f"/>`;
  }

  // 前右侧地面访客车位（4 个）
  out += groundRect(g, 0.42, 1.52, 1.56, 1.9, '#474c54', { opacity: 0.95 });
  for (let i = 0; i <= 4; i++) {
    const u = 0.42 + i * 0.285;
    out += bayLineV(g, u, 1.52, 1.9, '#ece7d8', 2.2, 0.8);
  }
  out += bayLineU(g, 1.52, 0.42, 1.56, '#ece7d8', 2.2, 0.7);
  out += car(g, 0.55, 1.7, 'w', '#d98a3f', { scale: 0.96 });
  // 灯杆与地下车库蓝色标识
  out += lamp(g, 0.14, 1.9, 0.9);
  out += lamp(g, 1.62, 1.0, 0.9);
  out += pSign(g, 1.93, 1.93, 34, { scale: 0.95, sub: '↓' });
  return out;
}

/** 5. 充电停车场（2x2，12 车位） */
function drawEvLot() {
  const g = makeGeom(2);
  let out = '';
  out += slab(g, { top: '#474c54', left: '#5f646b', right: '#7b8088' }, 9);
  out += groundRect(g, 0.02, 0.02, 1.98, 1.98, 'url(#asphalt)', { opacity: 0.92 });
  out += speckles(g, 100, ['#2f343a', '#5d636b', '#3a3f46'], 51, { u0: 0.06, v0: 0.06, u1: 1.94, v1: 1.94, rMin: 1, rMax: 2.2, opacity: 0.5 });
  // 进出通道分界线
  out += groundRect(g, 0.12, 0.86, 1.88, 1.14, '#3c4149', { opacity: 0.6 });
  // 绿色充电专用车位（两排各 6 个）
  for (const band of [{ v0: 0.34, v1: 0.76, nose: 0.34 }, { v0: 1.24, v1: 1.66, nose: 1.66 }]) {
    out += groundRect(g, 0.14, band.v0, 1.86, band.v1, '#3f5e4e', { opacity: 0.62 });
    for (let i = 0; i <= 6; i++) {
      const u = 0.14 + i * (1.72 / 6);
      out += bayLineV(g, u, band.v0, band.v1, '#e9e5d6', 2.2, 0.82);
    }
    out += bayLineU(g, band.v0, 0.14, 1.86, '#e9e5d6', 2.2, 0.6);
    out += bayLineU(g, band.v1, 0.14, 1.86, '#e9e5d6', 2.2, 0.6);
  }
  // 中央通道箭头与充电桩（每车位一个，位于车位背端）
  out += arrowMark(g, 0.6, 1.0, 'e');
  out += arrowMark(g, 1.4, 1.0, 'w');
  for (let i = 0; i < 6; i++) {
    const u = 0.14 + (i + 0.5) * (1.72 / 6);
    for (const [vPost, front] of [[0.24, true], [1.76, false]]) {
      const [x, y] = g.P(u, vPost);
      const topY = y - 15;
      const body = front ? '#e8eef1' : '#e8eef1';
      out += `<ellipse cx="${g.f(x + 2)}" cy="${g.f(y + 1)}" rx="7" ry="3" fill="rgba(0,0,0,0.28)"/>`;
      out += `<rect x="${g.f(x - 4.5)}" y="${g.f(topY)}" width="9" height="15" rx="2.4" fill="${body}" stroke="rgba(0,0,0,0.28)" stroke-width="0.8"/>`;
      out += `<rect x="${g.f(x - 3)}" y="${g.f(topY + 2.2)}" width="6" height="5" rx="1" fill="#2f9e8f"/>`;
      out += `<circle cx="${g.f(x)}" cy="${g.f(topY + 11)}" r="1.8" fill="#35d0a5"/>`;
      // 充电线弧
      out += `<path d="M ${g.f(x)} ${g.f(topY + 4)} q ${front ? -9 : 9} 6 ${front ? -6 : 6} 15" fill="none" stroke="#22262b" stroke-width="1.4" opacity="0.7"/>`;
    }
  }
  // 角落储能柜 / 配电箱（左下 + 右上）
  out += box(g, 0.24, 1.76, 0.62, 1.94, 16, { top: '#cfd6da', left: '#9aa4ab', right: '#b6bfc5' }, {});
  out += g.line(g.P(0.3, 1.94, 2), g.P(0.3, 1.94, 14), 'stroke="#7c8890" stroke-width="1.2"');
  out += g.line(g.P(0.43, 1.94, 2), g.P(0.43, 1.94, 14), 'stroke="#7c8890" stroke-width="1.2"');
  out += g.line(g.P(0.56, 1.94, 2), g.P(0.56, 1.94, 14), 'stroke="#7c8890" stroke-width="1.2"');
  out += box(g, 0.24, 1.76, 0.62, 1.94, 3, { top: '#8f9aa1', left: '#77838a', right: '#848f96' }, { z0: 16 });
  // 发光 EV 标识牌（入口侧）
  const [sx, sy] = g.P(1.88, 1.88, 44);
  out += `<g>
    <rect x="${g.f(sx - 4)}" y="${g.f(sy - 6)}" width="8" height="52" fill="#596069"/>
    <rect x="${g.f(sx - 26)}" y="${g.f(sy - 40)}" width="52" height="36" rx="6" fill="#123a36" stroke="#35d0a5" stroke-width="2"/>
    <path d="M ${g.f(sx + 5)} ${g.f(sy - 38)} L ${g.f(sx - 10)} ${g.f(sy - 21)} H ${g.f(sx - 1)} L ${g.f(sx - 6)} ${g.f(sy - 7)} L ${g.f(sx + 11)} ${g.f(sy - 25)} H ${g.f(sx + 2)} Z" fill="#5ff0c0"/>
  </g>`;
  // 少量绿化
  out += tree(g, 0.08, 0.09, 1.0, 1);
  out += tree(g, 1.93, 0.1, 0.95, 0);
  out += lamp(g, 1.92, 1.08, 0.9);
  // 通道中行驶的一辆车
  out += car(g, 1.05, 1.0, 'w', '#9a6ac9');
  return out;
}

/** 6. 换乘停车场 P+R（2x2，44 车位，16 个可视车位） */
function drawParkAndRide() {
  const g = makeGeom(2);
  let out = '';
  out += slab(g, { top: '#474c54', left: '#5f646b', right: '#7b8088' }, 9);
  out += groundRect(g, 0.02, 0.02, 1.98, 1.98, 'url(#asphalt)', { opacity: 0.92 });
  out += speckles(g, 100, ['#2f343a', '#5d636b', '#3a3f46'], 67, { u0: 0.06, v0: 0.06, u1: 1.94, v1: 1.94, rMin: 1, rMax: 2.2, opacity: 0.5 });

  // 两排各 8 个车位（车位背端朝外）
  for (const band of [{ v0: 0.36, v1: 0.78 }, { v0: 1.24, v1: 1.66 }]) {
    for (let i = 0; i <= 8; i++) {
      const u = 0.14 + i * 0.215;
      out += bayLineV(g, u, band.v0, band.v1, '#ece7d8', 2.1, 0.8);
    }
    out += bayLineU(g, band.v0, 0.14, 1.86, '#ece7d8', 2.1, 0.58);
    out += bayLineU(g, band.v1, 0.14, 1.86, '#ece7d8', 2.1, 0.58);
  }
  // 中央通道标线（蓝色公交/换乘专用）
  out += groundRect(g, 0.16, 0.98, 1.84, 1.04, '#3d6db0', { opacity: 0.55 });
  out += arrowMark(g, 0.5, 0.9, 'e');
  out += arrowMark(g, 1.52, 1.12, 'w');

  // 后方风雨连廊（沿上边缘）+ 站亭
  const cv0 = 0.1, cv1 = 0.26;
  // 连廊地面
  out += groundRect(g, 0.24, cv0, 1.72, cv1, '#b9b4a4', { opacity: 0.92 });
  // 立柱
  for (let i = 0; i <= 4; i++) {
    const cu = 0.26 + i * 0.36;
    const [x, y] = g.P(cu, cv1 - 0.02);
    out += `<rect x="${g.f(x - 1.6)}" y="${g.f(y - 30)}" width="3.2" height="30" fill="#77818a"/>`;
  }
  // 连廊顶棚（半透明青蓝色）
  out += g.poly([g.P(0.2, cv0, 34), g.P(1.76, cv0, 34), g.P(1.76, cv1 + 0.04, 34), g.P(0.2, cv1 + 0.04, 34)], 'fill="#7fb4c9" opacity="0.86" stroke="#e8f1f5" stroke-width="1.6"');
  out += g.poly([g.P(0.2, cv0, 34), g.P(1.76, cv0, 34), g.P(1.76, cv0, 30), g.P(0.2, cv0, 30)], 'fill="#4f7f93" opacity="0.9"');
  // 连廊玻璃分格
  for (let i = 1; i < 8; i++) {
    const cu = 0.2 + i * 0.195;
    out += g.line(g.P(cu, cv0, 34), g.P(cu, cv1 + 0.04, 34), 'stroke="rgba(255,255,255,0.5)" stroke-width="1.2"');
  }
  // 站亭 / 服务用房（左后角）
  out += box(g, 1.46, 0.3, 1.9, 0.7, 28, { top: '#d8d5cc', left: '#9ea3a8', right: '#b9bec3' }, {});
  out += g.poly([g.P(1.5, 0.7, 6), g.P(1.86, 0.7, 6), g.P(1.86, 0.7, 24), g.P(1.5, 0.7, 24)], 'fill="#48627a" opacity="0.88"');
  out += g.poly([g.P(1.46, 0.3, 28), g.P(1.9, 0.3, 28), g.P(1.9, 0.7, 28), g.P(1.46, 0.7, 28)], 'fill="#3d6db0" opacity="0.9"');
  // 公交站牌
  const [bx, by] = g.P(1.12, 0.22);
  out += `<g><rect x="${g.f(bx - 1.4)}" y="${g.f(by - 32)}" width="2.8" height="32" fill="#5d636b"/><rect x="${g.f(bx - 9)}" y="${g.f(by - 42)}" width="18" height="16" rx="2.5" fill="#2f6fc4" stroke="#fff" stroke-width="1.2"/><rect x="${g.f(bx - 5.5)}" y="${g.f(by - 37)}" width="11" height="2.4" fill="#fff"/><rect x="${g.f(bx - 5.5)}" y="${g.f(by - 32.5)}" width="8" height="2.4" fill="#fff"/></g>`;
  // 自行车棚
  out += box(g, 0.28, 0.32, 0.72, 0.56, 14, { top: '#6f9d6a', left: '#4f7a4c', right: '#5f8c5b' }, {});
  for (let i = 0; i < 4; i++) {
    const [x, y] = g.P(0.34 + i * 0.09, 0.6);
    out += `<circle cx="${g.f(x - 5)}" cy="${g.f(y - 2)}" r="3.4" fill="none" stroke="#22262b" stroke-width="1.4"/><circle cx="${g.f(x + 5)}" cy="${g.f(y - 2)}" r="3.4" fill="none" stroke="#22262b" stroke-width="1.4"/><path d="M ${g.f(x - 5)} ${g.f(y - 2)} L ${g.f(x - 1)} ${g.f(y - 8)} L ${g.f(x + 4)} ${g.f(y - 8)} L ${g.f(x + 5)} ${g.f(y - 2)}" fill="none" stroke="${['#2ba67a', '#d4a01f', '#4d84c8', '#d97777'][i]}" stroke-width="1.6"/>`;
  }
  // 灯杆、绿树
  out += tree(g, 0.08, 0.16, 1.0, 1);
  out += tree(g, 1.94, 1.05, 0.95, 0);
  out += lamp(g, 0.08, 1.9, 0.9);
  out += lamp(g, 1.9, 1.92, 0.9);
  // 静物车
  out += car(g, 0.7, 1.0, 'e', '#2ba67a');
  out += car(g, 1.34, 0.98, 'w', '#d97777', { scale: 0.96 });
  // P+R 标识牌（入口）
  out += pSign(g, 1.78, 1.92, 38, { label: 'P', sub: 'R', scale: 1.05, bg: '#3d6db0' });
  return out;
}

/** 7. 自行车停放点（1x1，36 辆） */
function drawBikeParking() {
  const g = makeGeom(1);
  let out = '';
  out += slab(g, { top: '#8f9a86', left: '#66705e', right: '#7b8672' }, 9);
  // 透水铺装
  out += groundRect(g, 0.03, 0.03, 0.97, 0.97, '#b7bdb2', { opacity: 0.95 });
  out += speckles(g, 40, ['#9aa197', '#c8cdc3', '#8b9488'], 83, { u0: 0.08, v0: 0.08, u1: 0.92, v1: 0.92, rMin: 0.8, rMax: 2, opacity: 0.5 });
  // 绿化边带
  out += groundRect(g, 0.03, 0.38, 0.2, 0.62, '#6f9a55', { opacity: 0.9 });
  out += groundRect(g, 0.8, 0.42, 0.97, 0.6, '#6f9a55', { opacity: 0.9 });
  // 三组停车棚：窄条棚顶靠后，自行车排在棚前，保证车身清晰可见
  for (let r = 0; r < 3; r++) {
    const v0 = 0.16 + r * 0.26;
    const v1 = v0 + 0.06;
    // 棚下地面（浅色）
    out += groundRect(g, 0.26, v0, 0.78, v0 + 0.22, '#cfd4ca', { opacity: 0.85 });
    // 棚顶（绿色窄条）+ 立柱
    for (const cu of [0.29, 0.75]) {
      const [x, y] = g.P(cu, v1);
      out += `<rect x="${g.f(x - 1.4)}" y="${g.f(y - 34)}" width="2.8" height="34" fill="#6e7a72"/>`;
    }
    out += g.poly([g.P(0.25, v0, 34), g.P(0.79, v0, 34), g.P(0.79, v1, 32), g.P(0.25, v1, 32)], 'fill="#5f9a72" opacity="0.94" stroke="#dcebdd" stroke-width="1.6"');
    out += g.poly([g.P(0.25, v0, 34), g.P(0.79, v0, 34), g.P(0.79, v0, 29), g.P(0.25, v0, 29)], 'fill="#3f7355" opacity="0.95"');
    for (let i = 1; i < 6; i++) {
      const uu = 0.25 + i * 0.09;
      out += g.line(g.P(uu, v0, 34), g.P(uu, v1, 32), 'stroke="rgba(255,255,255,0.45)" stroke-width="1.1"');
    }
    // 自行车（每棚 6 辆，停在棚前）
    for (let i = 0; i < 6; i++) {
      const u = 0.32 + i * 0.076;
      const vv = v0 + 0.16;
      const [x, y] = g.P(u, vv);
      const col = ['#2ba67a', '#d4a01f', '#4d84c8', '#d97777', '#9a6ac9', '#3f9bb0'][(i + r * 2) % 6];
      out += `<g><ellipse cx="${g.f(x + 1)}" cy="${g.f(y)}" rx="9" ry="3.2" fill="rgba(0,0,0,0.26)"/>
        <circle cx="${g.f(x - 7)}" cy="${g.f(y - 4)}" r="4.4" fill="none" stroke="#23272c" stroke-width="1.6"/>
        <circle cx="${g.f(x + 7)}" cy="${g.f(y - 4)}" r="4.4" fill="none" stroke="#23272c" stroke-width="1.6"/>
        <path d="M ${g.f(x - 7)} ${g.f(y - 4)} L ${g.f(x - 2)} ${g.f(y - 13)} L ${g.f(x + 5)} ${g.f(y - 13)} L ${g.f(x + 7)} ${g.f(y - 4)}" fill="none" stroke="${col}" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M ${g.f(x - 2)} ${g.f(y - 13)} L ${g.f(x + 1)} ${g.f(y - 4)}" stroke="${col}" stroke-width="1.8"/>
        <rect x="${g.f(x - 5)}" y="${g.f(y - 16.4)}" width="4.4" height="2.2" rx="1.1" fill="#23272c"/>
        <circle cx="${g.f(x + 1)}" cy="${g.f(y - 4)}" r="1.8" fill="#23272c"/>
        </g>`;
    }
  }
  // 入口指示牌（绿色自行车图标牌）
  const [sx, sy] = g.P(0.86, 0.86, 40);
  out += `<g><rect x="${g.f(sx - 2.4)}" y="${g.f(sy - 4)}" width="4.8" height="44" fill="#596069"/>
    <rect x="${g.f(sx - 20)}" y="${g.f(sy - 36)}" width="40" height="30" rx="6" fill="#1f7a53" stroke="#e9f5ee" stroke-width="2"/>
    <circle cx="${g.f(sx - 9)}" cy="${g.f(sy - 19)}" r="6.2" fill="none" stroke="#fff" stroke-width="2"/>
    <circle cx="${g.f(sx + 9)}" cy="${g.f(sy - 19)}" r="6.2" fill="none" stroke="#fff" stroke-width="2"/>
    <path d="M ${g.f(sx - 9)} ${g.f(sy - 19)} L ${g.f(sx - 2)} ${g.f(sy - 29)} L ${g.f(sx + 7)} ${g.f(sy - 29)} L ${g.f(sx + 9)} ${g.f(sy - 19)} M ${g.f(sx - 2)} ${g.f(sy - 29)} L ${g.f(sx + 2)} ${g.f(sy - 19)} L ${g.f(sx - 9)} ${g.f(sy - 19)}" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g>`;
  // 起点小树与灯
  out += tree(g, 0.12, 0.86, 0.58, 1);
  out += lamp(g, 0.5, 0.94, 0.68);
  return out;
}

/** 8. 智能立体车库（1x1，36 车位，入口隐藏车位） */
function drawParkingTower() {
  const g = makeGeom(1);
  let out = '';
  out += slab(g, { top: '#9aa0a6', left: '#6f757c', right: '#868c93' }, 10);
  out += speckles(g, 30, ['#7e858c', '#b3b9bf'], 97, { u0: 0.08, v0: 0.08, u1: 0.92, v1: 0.92, rMin: 0.8, rMax: 1.8, opacity: 0.5 });
  // 入口前地面（深色车道）
  out += groundRect(g, 0.5, 0.74, 0.96, 0.96, '#474c54', { opacity: 0.92 });
  out += arrowMark(g, 0.66, 0.86, 's');

  // 塔体基座
  const u0 = 0.12, v0 = 0.1, u1 = 0.72, v1 = 0.7;
  out += box(g, u0, v0, u1, v1, 8, { top: '#c9cdd2', left: '#8e949b', right: '#a9afb6' }, {});
  // 塔身（钢框架 + 玻璃幕墙，内置层叠车架）
  const levels = 4;
  const lh = 32;
  const baseH = 8;
  const fEnd = u1 - 0.05;
  const gEnd = v1 - 0.05;
  for (let lv = 0; lv < levels; lv++) {
    const y0 = baseH + lv * lh;
    // 内部背墙（暗色，形成进深感）
    out += g.poly([g.P(u0 + 0.05, v0 + 0.05, y0), g.P(fEnd, v0 + 0.05, y0), g.P(fEnd, v0 + 0.05, y0 + lh), g.P(u0 + 0.05, v0 + 0.05, y0 + lh)], 'fill="#333b45"');
    out += g.poly([g.P(u0 + 0.05, v0 + 0.05, y0), g.P(u0 + 0.05, gEnd, y0), g.P(u0 + 0.05, gEnd, y0 + lh), g.P(u0 + 0.05, v0 + 0.05, y0 + lh)], 'fill="#3f4852"');
    // 层内车架上的小车（前后两排）
    out += car(g, 0.27, 0.36, 'w', CAR_COLORS[(lv * 2) % CAR_COLORS.length], { z: y0 + 3, scale: 0.8, shadow: false });
    out += car(g, 0.5, 0.36, 'w', CAR_COLORS[(lv * 2 + 3) % CAR_COLORS.length], { z: y0 + 3, scale: 0.8, shadow: false });
    out += car(g, 0.3, 0.56, 'w', CAR_COLORS[(lv * 2 + 5) % CAR_COLORS.length], { z: y0 + 3, scale: 0.8, shadow: false });
    // 前立面玻璃（右前面 u=fEnd 与左前面 v=gEnd）
    out += g.poly([g.P(fEnd, v0 + 0.05, y0), g.P(fEnd, gEnd, y0), g.P(fEnd, gEnd, y0 + lh), g.P(fEnd, v0 + 0.05, y0 + lh)], 'fill="rgba(150,198,232,0.34)"');
    out += g.poly([g.P(u0 + 0.05, gEnd, y0), g.P(fEnd, gEnd, y0), g.P(fEnd, gEnd, y0 + lh), g.P(u0 + 0.05, gEnd, y0 + lh)], 'fill="rgba(126,176,212,0.28)"');
    // 玻璃幕墙框线（竖梃 + 横档）
    for (let i = 0; i <= 5; i++) {
      const uu = u0 + 0.05 + i * ((fEnd - u0 - 0.05) / 5);
      out += g.line(g.P(uu, gEnd, y0), g.P(uu, gEnd, y0 + lh), 'stroke="rgba(226,238,247,0.7)" stroke-width="1.6"');
    }
    for (let i = 0; i <= 5; i++) {
      const vv = v0 + 0.05 + i * ((gEnd - v0 - 0.05) / 5);
      out += g.line(g.P(fEnd, vv, y0), g.P(fEnd, vv, y0 + lh), 'stroke="rgba(226,238,247,0.62)" stroke-width="1.6"');
    }
    out += g.line(g.P(u0 + 0.05, gEnd, y0 + lh * 0.5), g.P(fEnd, gEnd, y0 + lh * 0.5), 'stroke="rgba(226,238,247,0.35)" stroke-width="1.2"');
    out += g.line(g.P(fEnd, v0 + 0.05, y0 + lh * 0.5), g.P(fEnd, gEnd, y0 + lh * 0.5), 'stroke="rgba(226,238,247,0.35)" stroke-width="1.2"');
    // 玻璃高光
    out += g.poly([g.P(fEnd, v0 + 0.2, y0 + 4), g.P(fEnd, v0 + 0.34, y0 + 4), g.P(fEnd, v0 + 0.26, y0 + lh - 4), g.P(fEnd, v0 + 12, y0 + lh - 4)], 'fill="rgba(255,255,255,0.14)"');
    // 楼板
    out += box(g, u0, v0, u1, v1, 4, { top: '#d5d9dd', left: '#9aa0a7', right: '#b6bcc2' }, { z0: y0 + lh - 4 });
  }
  // 屋顶设备层
  const roofZ = baseH + levels * lh;
  out += box(g, u0, v0, u1, v1, 5, { top: '#dfe3e6', left: '#a3a9b0', right: '#bfc5cb' }, { z0: roofZ });
  out += box(g, 0.26, 0.22, 0.56, 0.52, 10, { top: '#c4cad0', left: '#8e959c', right: '#aab1b8' }, { z0: roofZ + 5 });
  // 中央提升井（贴右前角，玻璃井道）
  const [lx, ly] = g.P(0.8, 0.54, 0);
  const liftH = roofZ - 4;
  out += `<rect x="${g.f(lx - 12)}" y="${g.f(ly - liftH)}" width="24" height="${liftH}" rx="3" fill="#33455a" stroke="#d5dde4" stroke-width="2.2"/>`;
  for (let i = 0; i < 4; i++) {
    out += `<rect x="${g.f(lx - 8.5)}" y="${g.f(ly - liftH + 8 + i * 28)}" width="17" height="20" rx="2" fill="rgba(140,200,235,0.42)" stroke="rgba(230,244,252,0.65)" stroke-width="1.2"/>`;
  }
  // 蓝色顶灯带
  out += `<rect x="${g.f(lx - 16)}" y="${g.f(ly - liftH - 10)}" width="32" height="9" rx="4" fill="#2f6fc4" stroke="rgba(255,255,255,0.6)" stroke-width="1.2"/>`;
  // 入口（底层前侧）
  out += box(g, 0.44, 0.68, 0.74, 0.82, 7, { top: '#3d6db0', left: '#2c528c', right: '#33609f' }, { z0: 0 });
  out += g.poly([g.P(0.46, 0.82, 0), g.P(0.72, 0.82, 0), g.P(0.72, 0.82, 20), g.P(0.46, 0.82, 20)], 'fill="#27394d"');
  out += g.line(g.P(0.46, 0.82, 20), g.P(0.46, 0.82, 0), 'stroke="#c9cfd5" stroke-width="2.6"');
  out += g.line(g.P(0.72, 0.82, 20), g.P(0.72, 0.82, 0), 'stroke="#c9cfd5" stroke-width="2.6"');
  // 入口小 P 牌
  const [px, py] = g.P(0.86, 0.74, 32);
  out += `<g><rect x="${g.f(px - 2)}" y="${g.f(py + 6)}" width="4" height="32" fill="#596069"/><rect x="${g.f(px - 15)}" y="${g.f(py - 22)}" width="30" height="30" rx="6" fill="#2f6fc4" stroke="#ffffff" stroke-width="2"/><text x="${g.f(px)}" y="${g.f(py + 2)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="22" fill="#ffffff">P</text></g>`;
  // 静态小车（等待入库）
  out += car(g, 0.74, 0.92, 'n', '#4d84c8', { scale: 0.9 });
  return out;
}

// ---------------------------------------------------------------------------
// 图集拼装
// ---------------------------------------------------------------------------

const ASSETS = [
  // [row, col, drawFn, name]
  [0, 0, drawParkingLot, 'parking_lot'],
  [0, 1, drawEcoLot, 'parking_lot_eco'],
  [0, 2, drawParkingGarage, 'parking_garage'],
  [0, 3, drawUndergroundLot, 'parking_underground'],
  [0, 4, drawEvLot, 'ev_charging_lot'],
  [1, 0, drawParkAndRide, 'park_and_ride'],
  [1, 1, drawBikeParking, 'bike_parking'],
  [1, 2, drawParkingTower, 'parking_tower'],
];

const DEFS = `
<defs>
  <linearGradient id="asphalt" x1="0" y1="0" x2="0.6" y2="1">
    <stop offset="0%" stop-color="#565c65"/>
    <stop offset="55%" stop-color="#474c54"/>
    <stop offset="100%" stop-color="#3a3f47"/>
  </linearGradient>
  <linearGradient id="grass" x1="0" y1="0" x2="0.7" y2="1">
    <stop offset="0%" stop-color="#86b262"/>
    <stop offset="60%" stop-color="#6f9a52"/>
    <stop offset="100%" stop-color="#5e8746"/>
  </linearGradient>
  <linearGradient id="rampDark" x1="0" y1="0" x2="0.4" y2="1">
    <stop offset="0%" stop-color="#3b4048"/>
    <stop offset="60%" stop-color="#2a2e34"/>
    <stop offset="100%" stop-color="#17191d"/>
  </linearGradient>
</defs>`;

function buildSvg() {
  let cells = '';
  for (const [row, col, drawFn, name] of ASSETS) {
    const inner = drawFn();
    cells += `<g transform="translate(${(col * CW).toFixed(2)} ${(row * CH).toFixed(2)})" data-asset="${name}">${inner}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET}" height="${SHEET}" viewBox="0 0 ${SHEET} ${SHEET}">
${DEFS}
${cells}
</svg>`;
}

async function main() {
  const svg = buildSvg();
  const png = await sharp(Buffer.from(svg), { density: 72 })
    .png({ compressionLevel: 9 })
    .toBuffer();
  const pngPath = path.join(OUT_DIR, 'sprites_parking.png');
  const webpPath = path.join(OUT_DIR, 'sprites_parking.webp');
  await sharp(png).toFile(pngPath);
  await sharp(png).webp({ quality: 90, lossless: false }).toFile(webpPath);
  console.log('generated:', pngPath, webpPath);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
