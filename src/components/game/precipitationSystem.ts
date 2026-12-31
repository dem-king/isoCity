/**
 * 降水粒子系统（IsoCity 天气可见化）
 *
 * 数据层的天气早已影响速度/出行/事故率，但画面上永远只有云——
 * 本模块补上「看得见的天气」：雨滴（细长斜线 + 风偏）、暴雨（密度×强度）、
 * 雪花（慢速漂移圆点）。屏幕空间渲染，绘制在 airCanvas 顶层；
 * 晴天/多云/热浪无粒子，粒子数随 weatherIntensity 缩放。
 */

import { useCallback } from 'react';
import { speedMultiplierFor } from './speedMultiplier';
import type { WorldRenderState } from './types';

export interface PrecipitationParticle {
  /** 屏幕坐标（px） */
  x: number;
  y: number;
  /** 水平漂移 px/s（风偏） */
  vx: number;
  /** 下落速度 px/s */
  vy: number;
  /** 雨滴线长 / 雪花半径 */
  len: number;
  snow: boolean;
}

export interface PrecipitationRefs {
  particlesRef: React.MutableRefObject<PrecipitationParticle[]>;
  spawnAccRef: React.MutableRefObject<number>;
}

export interface PrecipitationSystemState {
  worldStateRef: React.MutableRefObject<WorldRenderState>;
  isMobile: boolean;
}

const WIND_DRIFT_RAIN = 26;
const WIND_DRIFT_STORM = 58;

export function usePrecipitationSystem(
  refs: PrecipitationRefs,
  systemState: PrecipitationSystemState
) {
  const { particlesRef, spawnAccRef } = refs;
  const { worldStateRef, isMobile } = systemState;

  const updatePrecipitation = useCallback((delta: number) => {
    const { clock, canvasSize, speed } = worldStateRef.current;
    const weather = clock?.weather ?? 'clear';
    const speedMult = speedMultiplierFor(speed);

    if (weather !== 'rain' && weather !== 'storm' && weather !== 'snow') {
      if (particlesRef.current.length > 0) particlesRef.current = [];
      spawnAccRef.current = 0;
      return;
    }

    const isSnow = weather === 'snow';
    if (particlesRef.current.length && particlesRef.current[0].snow !== isSnow) {
      particlesRef.current = [];
      spawnAccRef.current = 0;
    }
    if (!speedMult || !canvasSize.width || !canvasSize.height) return;
    const dt = delta * speedMult;
    const intensity = clock?.weatherIntensity ?? 0.5;
    const mobileScale = isMobile ? 0.45 : 1;
    // 目标粒子数：强度 0..1 → 雨 90~350、暴雨更密，雪 60~160（密度随强度上升）
    const target = Math.round(
      (isSnow ? 60 + intensity * 100 : 90 + intensity * 260) * mobileScale
    );

    // 首帧均匀铺满视口，之后从顶端补充。粒子始终向下运动，越界时回收。
    const initial = particlesRef.current.length === 0;
    spawnAccRef.current = initial ? target : Math.min(
      Math.max(0, target - particlesRef.current.length),
      spawnAccRef.current + dt * target * 0.8
    );
    const windDrift = weather === 'storm' ? WIND_DRIFT_STORM : WIND_DRIFT_RAIN;
    while (spawnAccRef.current >= 1) {
      spawnAccRef.current -= 1;
      particlesRef.current.push({
        x: Math.random() * canvasSize.width,
        y: initial ? Math.random() * canvasSize.height : -10 - Math.random() * 24,
        vx: isSnow ? (Math.random() - 0.3) * 16 : windDrift + Math.random() * 14,
        vy: isSnow ? 24 + Math.random() * 20 : 320 + intensity * 170,
        len: isSnow ? 1.2 + Math.random() * 1.4 : 7 + intensity * 9,
        snow: isSnow,
      });
    }

    // 推进与回收：函数式生成新数组（粒子对象不可变更新）
    particlesRef.current = particlesRef.current
      .map((p) => ({
        ...p,
        x: p.x + p.vx * dt,
        y: p.y + p.vy * dt,
      }))
      .filter((p) =>
        p.y < canvasSize.height + 14 && p.x < canvasSize.width + 40 && p.x > -40
      );
  }, [worldStateRef, particlesRef, spawnAccRef, isMobile]);

  const drawPrecipitation = useCallback((ctx: CanvasRenderingContext2D) => {
    const particles = particlesRef.current;
    if (particles.length === 0) return;
    const isSnow = (worldStateRef.current.clock?.weather ?? 'clear') === 'snow';

    ctx.save();
    // 屏幕空间覆盖层：与世界变换解耦
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (isSnow) {
      ctx.fillStyle = 'rgba(240, 246, 255, 0.85)';
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.len, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = 'rgba(173, 200, 235, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (const p of particles) {
        // 雨滴沿速度方向画短斜线
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y + p.len);
      }
      ctx.stroke();
    }
    ctx.restore();
  }, [worldStateRef, particlesRef]);

  return { updatePrecipitation, drawPrecipitation };
}
