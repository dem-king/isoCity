'use client';

import React, { useEffect, useState } from 'react';
import { BuildingType, Tool } from '@/types/game';
import { SpritePack } from '@/lib/renderConfig';
import { loadSpriteImage } from './imageLoader';
import { isRoadTool, type RoadBuildingType } from '@/lib/roadTypes';

/** 道路工具的等距缩略图（无精灵图，按类型绘制专属配色与标线） */
const ROAD_GLYPH_PALETTE: Record<RoadBuildingType, { base: string; band: string }> = {
  road: { base: '#46484c', band: '#5a5d63' },
  road_oneway: { base: '#46484c', band: '#5a5d63' },
  highway: { base: '#2c2f34', band: '#4a4e55' },
  avenue: { base: '#474b50', band: '#5d636a' },
  road_ramp: { base: '#3c3f44', band: '#565a61' },
  cobblestone_road: { base: '#56764d', band: '#a39a8b' },
  dirt_road: { base: '#56764d', band: '#a0865f' },
  bike_lane: { base: '#56764d', band: '#3f8a63' },
  pedestrian_path: { base: '#56764d', band: '#d2c5a9' },
};

function RoadToolGlyph({ tool, size }: { tool: RoadBuildingType; size: number }) {
  const { base, band } = ROAD_GLYPH_PALETTE[tool];
  return (
    <svg aria-hidden="true" className="shrink-0" width={size} height={size} viewBox="0 0 36 36">
      <polygon points="18,5 33,16 18,27 3,16" fill={base} stroke="rgba(0,0,0,0.35)" strokeWidth="0.8" />
      <polygon points="7.5,13 28.5,13 28.5,19 7.5,19" fill={band} />
      {tool === 'road' && (
        <line x1="10" y1="16" x2="26" y2="16" stroke="#fbbf24" strokeWidth="1" strokeDasharray="2 2" />
      )}
      {tool === 'road_oneway' && (
        <>
          <line x1="9" y1="16" x2="25" y2="16" stroke="rgba(255,255,255,0.75)" strokeWidth="1" />
          <path d="M21 13.8 L25.5 16 L21 18.2" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {tool === 'highway' && (
        <>
          <line x1="9" y1="16" x2="27" y2="16" stroke="#cbd5e1" strokeWidth="1.4" />
          <line x1="9" y1="14.4" x2="27" y2="14.4" stroke="rgba(255,255,255,0.6)" strokeWidth="0.6" strokeDasharray="2 2" />
          <line x1="9" y1="17.6" x2="27" y2="17.6" stroke="rgba(255,255,255,0.6)" strokeWidth="0.6" strokeDasharray="2 2" />
        </>
      )}
      {tool === 'avenue' && (
        <>
          <line x1="9" y1="16" x2="27" y2="16" stroke="#4d8a42" strokeWidth="1.8" />
          <circle cx="13" cy="16" r="0.9" fill="#6aa65a" />
          <circle cx="18" cy="16" r="0.9" fill="#6aa65a" />
          <circle cx="23" cy="16" r="0.9" fill="#6aa65a" />
        </>
      )}
      {tool === 'road_ramp' && (
        <>
          <line x1="9" y1="16" x2="27" y2="16" stroke="rgba(255,255,255,0.7)" strokeWidth="0.8" strokeDasharray="2 2" />
          <path d="M15 14.4 L18.5 16 L15 17.6 M20 14.4 L23.5 16 L20 17.6" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {tool === 'cobblestone_road' && (
        <>
          <path d="M11 13 V19 M15 13 V19 M19 13 V19 M23 13 V19" stroke="rgba(60,42,26,0.45)" strokeWidth="0.7" />
          <line x1="8" y1="16" x2="28" y2="16" stroke="rgba(60,42,26,0.35)" strokeWidth="0.6" />
        </>
      )}
      {tool === 'dirt_road' && (
        <>
          <line x1="8" y1="14.6" x2="28" y2="14.6" stroke="rgba(78,54,28,0.6)" strokeWidth="1" />
          <line x1="8" y1="17.4" x2="28" y2="17.4" stroke="rgba(78,54,28,0.6)" strokeWidth="1" />
        </>
      )}
      {tool === 'bike_lane' && (
        <>
          <circle cx="14.6" cy="16" r="1.7" fill="none" stroke="#fff" strokeWidth="0.8" />
          <circle cx="21.4" cy="16" r="1.7" fill="none" stroke="#fff" strokeWidth="0.8" />
          <path d="M14.6 16 L17.4 13.6 L20.4 13.6 L21.4 16 M17.4 13.6 L18.4 16 L14.6 16" fill="none" stroke="#fff" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {tool === 'pedestrian_path' && (
        <>
          <path d="M12 13 V19 M18 13 V19 M24 13 V19" stroke="rgba(120,102,78,0.5)" strokeWidth="0.7" />
          <circle cx="15" cy="16" r="0.8" fill="rgba(120,102,78,0.6)" />
          <circle cx="21" cy="16" r="0.8" fill="rgba(120,102,78,0.6)" />
        </>
      )}
    </svg>
  );
}

interface ThumbSource {
  src: string;
  cols: number;
  rows: number;
  col: number;
  row: number;
}

/**
 * Resolve a stable thumbnail cell for a tool using the currently selected sprite pack.
 * Construction/abandoned/dense variants are intentionally ignored so the icon always
 * matches the base building artwork.
 */
function resolveThumbSource(tool: Tool, pack: SpritePack): ThumbSource | null {
  const type = tool as BuildingType;

  const parkCell = pack.parksBuildings?.[type];
  if (parkCell && pack.parksSrc) {
    return {
      src: pack.parksSrc,
      cols: pack.parksCols ?? 5,
      rows: pack.parksRows ?? 6,
      col: parkCell.col,
      row: parkCell.row,
    };
  }

  // Services-2 / infrastructure variants (research, utility, industry, military)
  const infraCell = pack.infrastructureVariants?.[type]?.[0];
  if (infraCell && pack.infrastructureSrc) {
    return {
      src: pack.infrastructureSrc,
      cols: pack.infrastructureCols ?? 5,
      rows: pack.infrastructureRows ?? 6,
      col: infraCell.col,
      row: infraCell.row,
    };
  }

  // 附加精灵表（装饰元素）
  if (pack.extraSheets) {
    for (const sheet of pack.extraSheets) {
      const cell = sheet.buildings[type];
      if (cell) {
        return {
          src: sheet.src,
          cols: sheet.cols,
          rows: sheet.rows,
          col: cell.col,
          row: cell.row,
        };
      }
    }
  }

  const spriteKey = pack.buildingToSprite[type];
  if (!spriteKey) return null;

  const index = pack.spriteOrder.indexOf(spriteKey);
  if (index < 0) return null;

  return {
    src: pack.src,
    cols: pack.cols,
    rows: pack.rows,
    col: index % pack.cols,
    row: Math.floor(index / pack.cols),
  };
}

/**
 * Small sprite-sheet based icon for a building tool.
 * Uses the same red-background filtering as the game canvas so the icon
 * looks exactly like the building placed on the map.
 */
export const BuildingThumb = React.memo(function BuildingThumb({
  tool,
  pack,
  size = 36,
}: {
  tool: Tool;
  pack: SpritePack;
  size?: number;
}) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const source = resolveThumbSource(tool, pack);
  const sourceSrc = source?.src;

  useEffect(() => {
    if (!sourceSrc) return;
    let active = true;
    loadSpriteImage(sourceSrc, true)
      .then((img) => {
        if (active) setImageSrc(img.src);
      })
      .catch(() => {
        if (active) setImageSrc(null);
      });
    return () => {
      active = false;
    };
  }, [sourceSrc]);

  const activeSrc = sourceSrc ? imageSrc : null;

  // Road tools have no sprite cell; draw a compact isometric road glyph instead.
  if (isRoadTool(tool)) {
    return <RoadToolGlyph tool={tool as RoadBuildingType} size={size} />;
  }

  if (!source || !activeSrc) return <span className="w-9 h-9 shrink-0" aria-hidden="true" />;

  const xPercent = source.cols > 1 ? (source.col / (source.cols - 1)) * 100 : 0;
  const yPercent = source.rows > 1 ? (source.row / (source.rows - 1)) * 100 : 0;

  return (
    <span
      aria-hidden="true"
      className="shrink-0 rounded-sm bg-muted/40"
      style={{
        width: size,
        height: size,
        display: 'inline-block',
        backgroundImage: `url(${activeSrc})`,
        backgroundSize: `${source.cols * 100}% ${source.rows * 100}%`,
        backgroundPosition: `${xPercent}% ${yPercent}%`,
        backgroundRepeat: 'no-repeat',
      }}
    />
  );
});

export default BuildingThumb;
