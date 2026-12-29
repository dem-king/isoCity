'use client';

import React, { useEffect, useRef } from 'react';
import { TILE_WIDTH, TILE_HEIGHT } from './types';
import { drawFenceTile } from './fenceDrawing';

/**
 * 围栏/围墙工具缩略图：在等距小地块上用与地图相同的绘制逻辑画一段贯通的围栏，
 * 让侧栏、移动端菜单与「最近使用」里的图标和落地效果保持一致。
 */
export const FenceThumb = React.memo(function FenceThumb({
  type,
  size = 36,
}: {
  type: string;
  size?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    canvas.width = Math.max(1, Math.round(size * dpr));
    canvas.height = Math.max(1, Math.round(size * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const scale = size / TILE_WIDTH;
    const cx = size / 2;
    const cy = size * 0.58;
    const hw = (TILE_WIDTH / 2) * scale;
    const hh = (TILE_HEIGHT / 2) * scale;

    // 缩略草地地块（等距菱形）
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    ctx.fillStyle = '#56764d';
    ctx.fill();
    ctx.strokeStyle = 'rgba(61, 86, 56, 0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 沿地块对角线贯通的一段围栏（左上 ↔ 右下）
    ctx.save();
    ctx.translate(cx - (TILE_WIDTH / 2) * scale, cy - (TILE_HEIGHT / 2) * scale);
    ctx.scale(scale, scale);
    drawFenceTile(ctx, 0, 0, type, { nx: true, px: true, ny: false, py: false });
    ctx.restore();
  }, [type, size]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="shrink-0"
      style={{ width: size, height: size }}
    />
  );
});

export default FenceThumb;
