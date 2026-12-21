'use client';

import React, { useEffect, useState } from 'react';
import { BuildingType, Tool } from '@/types/game';
import { SpritePack } from '@/lib/renderConfig';
import { loadSpriteImage } from './imageLoader';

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
  if (tool === 'road' || tool === 'road_oneway' || tool === 'pedestrian_path') {
    const oneWay = tool === 'road_oneway';
    const pedestrian = tool === 'pedestrian_path';
    return (
      <svg
        aria-hidden="true"
        className="shrink-0"
        width={size}
        height={size}
        viewBox="0 0 36 36"
      >
        <polygon points="18,6 33,18 18,30 3,18" fill="currentColor" opacity="0.18" />
        <path d="M9 18L27 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
        {oneWay ? (
          <path d="M22 14L27 18L22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ) : pedestrian ? (
          <>
            <circle cx="13" cy="18" r="1.6" fill="currentColor" />
            <circle cx="18" cy="18" r="1.6" fill="currentColor" />
            <circle cx="23" cy="18" r="1.6" fill="currentColor" />
          </>
        ) : null}
      </svg>
    );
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
