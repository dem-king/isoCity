'use client';

import React from 'react';
import { useGame } from '@/context/GameContext';

/**
 * 天气氛围层（纯视觉，不参与模拟，不拦截鼠标）：
 * 雨/暴雨（斜雨丝 + 路面反光感）、雪（飘雪）、热浪（暖色晕）、多云（灰幕）。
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

  if (weather === 'clear' && !showSpringPetals && !showAutumnLeaves) return null;

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <style>{`
        @keyframes iso-rain-fall {
          from { background-position: 0 0; }
          to { background-position: -60px 340px; }
        }
        @keyframes iso-snow-fall {
          from { background-position: 0 0, 80px 0; }
          to { background-position: 40px 600px, 100px 520px; }
        }
        @keyframes iso-heat-shimmer {
          0%, 100% { opacity: 0.7; }
          50% { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .iso-weather-anim { animation: none !important; }
        }
      `}</style>

      {(weather === 'rain' || weather === 'storm') && (
        <div
          className="absolute inset-0 iso-weather-anim"
          style={{
            backgroundImage:
              'repeating-linear-gradient(108deg, rgba(190, 215, 255, 0) 0px, rgba(190, 215, 255, 0.32) 1px, rgba(190, 215, 255, 0) 2px, rgba(190, 215, 255, 0) 13px)',
            backgroundSize: '160px 170px',
            animation: `iso-rain-fall ${weather === 'storm' ? '0.35s' : '0.65s'} linear infinite`,
            opacity: (weather === 'storm' ? 0.9 : 0.65) * intensity,
          }}
        />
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

      {weather === 'heatwave' && (
        <div
          className="absolute inset-0 iso-weather-anim"
          style={{
            background:
              'radial-gradient(ellipse at 50% 100%, rgba(255, 140, 40, 0.20), rgba(255, 170, 60, 0.05) 55%, transparent 75%)',
            animation: 'iso-heat-shimmer 4s ease-in-out infinite',
          }}
        />
      )}

      {weather === 'cloudy' && (
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(180deg, rgba(90, 102, 120, 0.10), rgba(90, 102, 120, 0.04))' }}
        />
      )}

      {weather === 'storm' && (
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(180deg, rgba(30, 40, 60, 0.18), transparent 60%)' }}
        />
      )}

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
