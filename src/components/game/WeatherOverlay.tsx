'use client';

import React from 'react';
import { useGame } from '@/context/GameContext';

const RAIN_HEIGHT = 384;

// 固定种子，在模块加载时生成可平铺的雨丝。时钟刷新时不重新随机，服务端和浏览器结果一致。
function makeRainTexture(width: number, count: number, minLength: number): string {
  let seed = width;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let drops = '';
  for (let i = 0; i < count; i++) {
    const x = Math.floor(random() * width);
    const length = minLength + Math.floor(random() * minLength);
    const y = Math.floor(random() * (RAIN_HEIGHT - length));
    const opacity = (0.18 + random() * 0.32).toFixed(2);
    drops += `<rect x="${x}" y="${y}" width="1" height="${length}" opacity="${opacity}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${RAIN_HEIGHT}">
    <linearGradient id="tail" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#c1d9ee" stop-opacity="0"/>
      <stop offset="1" stop-color="#deefff"/>
    </linearGradient>
    <g fill="url(#tail)">${drops}</g>
  </svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const RAIN_LAYERS = [
  { rain: makeRainTexture(512, 32, 5), storm: makeRainTexture(512, 58, 6), duration: 1.04 },
  { rain: makeRainTexture(677, 19, 9), storm: makeRainTexture(677, 36, 11), duration: 0.71 },
];

/**
 * 天气氛围层（纯视觉，不参与模拟，不拦截鼠标）：
 * 雨/暴雨（远近两层短雨丝）、雪（飘雪）、热浪（暖色晕）、多云（灰幕）。
 */
export const WeatherOverlay = React.memo(function WeatherOverlay({
  className = '',
}: {
  className?: string;
}) {
  const { state } = useGame();
  const weather = state.clock?.weather;
  const season = state.clock?.season;
  if (!weather) return null;
  const intensity = Math.max(0.25, Math.min(1, state.clock?.weatherIntensity ?? 0.5));
  const clearOrCloudy = weather === 'clear' || weather === 'cloudy';
  const showSpringPetals = clearOrCloudy && season === 'spring';
  const showAutumnLeaves = clearOrCloudy && season === 'autumn';

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <style>{`
        @keyframes iso-rain-fall {
          from { transform: translateY(0); }
          to { transform: translateY(${RAIN_HEIGHT}px); }
        }
        @keyframes iso-snow-fall {
          from { background-position: 0 0, 80px 0; }
          to { background-position: 40px 600px, 100px 520px; }
        }
        @keyframes iso-heat-shimmer {
          0%, 100% { opacity: 0.7; }
          50% { opacity: 1; }
        }
        .iso-weather-tint { transition: opacity 1.8s linear; }
        @media (prefers-reduced-motion: reduce) {
          .iso-weather-anim { animation: none !important; }
          .iso-weather-tint { transition: none; }
        }
      `}</style>

      {(weather === 'rain' || weather === 'storm') && (
        <div
          className="absolute inset-y-0"
          style={{
            left: '-16vh',
            right: '-16vh',
            transform: weather === 'storm' ? 'skewX(-17deg)' : 'skewX(-9deg)',
          }}
        >
          {/* 倾斜外层使雨丝与运动同向，内层每次只平移一张纹理的高度，循环时无跳变。 */}
          {RAIN_LAYERS.map(layer => (
            <div
              key={layer.duration}
              className="absolute inset-x-0 bottom-0 iso-weather-anim"
              style={{
                top: -RAIN_HEIGHT,
                backgroundImage: layer[weather],
                animation: `iso-rain-fall ${layer.duration * (weather === 'storm' ? 0.72 : 1)}s linear infinite`,
                opacity: intensity,
              }}
            />
          ))}
        </div>
      )}

      {weather === 'snow' && (
        <div
          className="absolute inset-0 iso-weather-anim"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(255,255,255,0.85) 1.2px, rgba(255,255,255,0) 1.6px), radial-gradient(circle, rgba(235,245,255,0.7) 2px, rgba(235,245,255,0) 2.4px)',
            backgroundSize: '70px 70px, 130px 130px',
            animation: 'iso-snow-fall 9s linear infinite',
            opacity: 0.85 * intensity,
          }}
        />
      )}

      {/* 转晴时也保留色层，让上一种天气自然淡出。热浪闪动只控制内层。 */}
      <div className="absolute inset-0 iso-weather-tint" style={{ opacity: weather === 'heatwave' ? 1 : 0 }}>
        <div
          className="absolute inset-0 iso-weather-anim"
          style={{
            background:
              'radial-gradient(ellipse at 50% 100%, rgba(255, 140, 40, 0.20), rgba(255, 170, 60, 0.05) 55%, transparent 75%)',
            animation: 'iso-heat-shimmer 4s ease-in-out infinite',
            animationPlayState: weather === 'heatwave' ? 'running' : 'paused',
          }}
        />
      </div>

      <div
        className="absolute inset-0 iso-weather-tint"
        style={{
          background: 'linear-gradient(180deg, rgba(90, 102, 120, 0.10), rgba(90, 102, 120, 0.04))',
          opacity: weather === 'cloudy' ? 1 : 0,
        }}
      />

      <div
        className="absolute inset-0 iso-weather-tint"
        style={{
          background: 'linear-gradient(180deg, rgba(30, 40, 60, 0.18), transparent 60%)',
          opacity: weather === 'storm' ? 1 : 0,
        }}
      />

      {showSpringPetals && (
        <div
          className="absolute inset-0 iso-weather-anim"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(255, 190, 210, 0.75) 1.4px, rgba(255, 190, 210, 0) 2px), radial-gradient(circle, rgba(255, 225, 235, 0.6) 1px, rgba(255, 225, 235, 0) 1.6px)',
            backgroundSize: '110px 110px, 190px 190px',
            animation: 'iso-snow-fall 14s linear infinite',
            opacity: 0.32,
          }}
        />
      )}

      {showAutumnLeaves && (
        <div
          className="absolute inset-0 iso-weather-anim"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(217, 119, 6, 0.65) 2px, rgba(217, 119, 6, 0) 2.6px), radial-gradient(circle, rgba(180, 83, 9, 0.5) 1.6px, rgba(180, 83, 9, 0) 2.2px)',
            backgroundSize: '130px 130px, 230px 230px',
            animation: 'iso-snow-fall 17s linear infinite',
            opacity: 0.28,
          }}
        />
      )}
    </div>
  );
});
