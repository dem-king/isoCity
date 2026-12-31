'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { BuildingType, Tool } from '@/types/game';
import { getSpriteCoords, resolveBuildingArtPack, type SpritePack } from '@/lib/renderConfig';
import { loadSpriteImage, type SpriteSheet } from './imageLoader';
import { getBuildingCalibration, getCellCalibration, getExtraSpriteRect } from './spriteCalibration';
import { isRoadTool, type RoadBuildingType } from '@/lib/roadTypes';
import { isFenceType } from '@/games/isocity/types/decorations';
import { FenceThumb } from './FenceThumb';

/** 道路工具的等距缩略图（无精灵图，按类型绘制专属配色与标线） */
const ROAD_GLYPH_PALETTE: Record<RoadBuildingType, { base: string; band: string }> = {
  road: { base: '#46484c', band: '#5a5d63' },
  road_oneway: { base: '#46484c', band: '#5a5d63' },
  highway: { base: '#2c2f34', band: '#4a4e55' },
  avenue: { base: '#474b50', band: '#5d636a' },
  road_ramp: { base: '#3c4046', band: '#565a61' },
  cobblestone_road: { base: '#56764d', band: '#a39a8b' },
  dirt_road: { base: '#56764d', band: '#a0865f' },
  bike_lane: { base: '#56764d', band: '#3f8a63' },
  pedestrian_path: { base: '#56764d', band: '#d2c5a9' },
  community_road: { base: '#56764d', band: '#555b5e' },
  community_path: { base: '#56764d', band: '#c9a383' },
  fire_lane: { base: '#4a4d50', band: '#484c50' },
  garage_ramp: { base: '#43474c', band: '#3f4348' },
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
          {/* 单向匝道：两侧白实线边线 + 同向导向箭头（不再画中央虚线 / 双向箭头） */}
          <line x1="9" y1="13.9" x2="27" y2="13.9" stroke="rgba(255,255,255,0.72)" strokeWidth="0.7" />
          <line x1="9" y1="18.1" x2="27" y2="18.1" stroke="rgba(255,255,255,0.72)" strokeWidth="0.7" />
          <path d="M14 14.5 L17 16 L14 17.5 M19.5 14.5 L22.5 16 L19.5 17.5" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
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
      {tool === 'community_road' && (
        <>
          <line x1="8" y1="13.6" x2="28" y2="13.6" stroke="rgba(255,255,255,0.65)" strokeWidth="0.6" />
          <line x1="8" y1="18.4" x2="28" y2="18.4" stroke="rgba(255,255,255,0.65)" strokeWidth="0.6" />
          <line x1="10" y1="16" x2="26" y2="16" stroke="rgba(255,255,255,0.55)" strokeWidth="0.6" strokeDasharray="1.6 2.2" />
          <path d="M16 13.8 H20 V18.2 H16 Z" fill="#facc15" />
          <path d="M17 13.8 L18.6 18.2 M18.6 13.8 L20 18.2" stroke="#23262a" strokeWidth="0.8" />
        </>
      )}
      {tool === 'community_path' && (
        <>
          <path d="M11 13.4 V18.6 M15 13.4 V18.6 M19 13.4 V18.6 M23 13.4 V18.6" stroke="rgba(116,84,62,0.45)" strokeWidth="0.6" />
          <line x1="8" y1="16" x2="28" y2="16" stroke="rgba(116,84,62,0.35)" strokeWidth="0.6" />
          <circle cx="10.5" cy="11.5" r="1" fill="#f48fb1" />
          <circle cx="26" cy="20.5" r="1" fill="#ffe082" />
        </>
      )}
      {tool === 'fire_lane' && (
        <>
          <line x1="8" y1="13.8" x2="28" y2="13.8" stroke="#facc15" strokeWidth="0.9" />
          <line x1="8" y1="18.2" x2="28" y2="18.2" stroke="#facc15" strokeWidth="0.9" />
          <path d="M10 18.2 L14.4 13.8 M16 18.2 L20.4 13.8 M22 18.2 L26.4 13.8 M13.6 13.8 L18 18.2 M19.6 13.8 L24 18.2" stroke="rgba(250,204,21,0.55)" strokeWidth="0.55" />
          <polygon points="18,14 20,16 18,18 16,16" fill="#facc15" stroke="#26241e" strokeWidth="0.5" />
        </>
      )}
      {tool === 'garage_ramp' && (
        <>
          <path d="M9 13.4 H27 V14.6 H9 Z M9 17.4 H27 V18.6 H9 Z" fill="#facc15" />
          <path d="M11 13.4 L13 14.6 M15 13.4 L17 14.6 M19 13.4 L21 14.6 M23 13.4 L25 14.6 M11 17.4 L13 18.6 M15 17.4 L17 18.6 M19 17.4 L21 18.6 M23 17.4 L25 18.6" stroke="#1e2126" strokeWidth="0.8" />
          <path d="M14 16 H23 M20.5 14.6 L23 16 L20.5 17.4" fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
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
  main?: { pack: SpritePack; type: BuildingType };
  /** 附加图集按与地图相同的裁剪框取景。 */
  extra?: {
    landmark: boolean;
    insetRatio?: number;
    cropTop?: number;
    cropBottom?: number;
  };
}

/**
 * Resolve a stable thumbnail cell for a tool using the currently selected sprite pack.
 * Construction/abandoned/dense variants are intentionally ignored so the icon always
 * matches the base building artwork.
 */
function resolveThumbSource(tool: Tool, style: SpritePack): ThumbSource | null {
  const type = tool as BuildingType;
  const pack = resolveBuildingArtPack(style, type);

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
  if (infraCell && pack.infrastructureSrc && !(pack.mainRowBounds && pack.buildingToSprite[type])) {
    return {
      src: pack.infrastructureSrc,
      cols: pack.infrastructureCols ?? 5,
      rows: pack.infrastructureRows ?? 6,
      col: infraCell.col,
      row: infraCell.row,
    };
  }

  const stationCell = pack.stationsVariants?.[type]?.[0];
  if (stationCell && pack.stationsSrc) {
    return {
      src: pack.stationsSrc,
      cols: pack.stationsCols ?? 5,
      rows: pack.stationsRows ?? 6,
      col: stationCell.col,
      row: stationCell.row,
    };
  }

  // 附加精灵表（装饰元素）
  if (pack.extraSheets) {
    for (const sheet of pack.extraSheets) {
      const cell = sheet.buildings[type];
      if (cell) {
        const crop = sheet.crops?.[type];
        return {
          src: sheet.src,
          cols: sheet.cols,
          rows: sheet.rows,
          col: cell.col,
          row: cell.row,
          extra: {
            landmark: sheet.id.startsWith('landmark-'),
            insetRatio: sheet.insetRatio ?? 0,
            cropTop: crop?.top ?? 0,
            cropBottom: crop?.bottom ?? 0,
          },
        };
      }
    }
  }

  const spriteKey = pack.buildingToSprite[type];
  if (!spriteKey) return null;

  const index = pack.spriteOrder.indexOf(spriteKey);
  if (index < 0) return null;

  const isHouse = type === 'house_small' || type === 'house_medium' || type === 'mansion';
  return {
    src: pack.src,
    cols: pack.cols,
    rows: pack.rows,
    col: index % pack.cols,
    row: Math.floor(index / pack.cols),
    main: style.mainRowBounds || isHouse ? { pack: style, type } : undefined,
  };
}

/**
 * Small sprite-sheet based icon for a building tool.
 * Uses the same red-background filtering as the game canvas so the icon
 * looks exactly like the building placed on the map.
 */
const SpriteBuildingThumb = React.memo(function SpriteBuildingThumb({
  tool,
  pack,
  size = 36,
}: {
  tool: Tool;
  pack: SpritePack;
  size?: number;
}) {
  const source = useMemo(() => resolveThumbSource(tool, pack), [tool, pack]);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    let active = true;
    loadSpriteImage(source.src, true)
      .then((sheet) => {
        if (!active) return;
        const pixels = Math.max(1, Math.round(size * (window.devicePixelRatio || 1)));
        canvas.width = canvas.height = pixels;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.imageSmoothingQuality = 'high';
        drawThumb(ctx, sheet, source, pixels);
      })
      .catch(() => {
        // 图集加载失败时保留空白图标，工具仍可用。
      });
    return () => {
      active = false;
    };
  }, [source, size]);

  // Road tools have no sprite cell; draw a compact isometric road glyph instead.
  if (isRoadTool(tool)) {
    return <RoadToolGlyph tool={tool as RoadBuildingType} size={size} />;
  }

  if (!source) return <span className="w-9 h-9 shrink-0" aria-hidden="true" />;

  return (
    <canvas
      key={`${source.src}|${tool}|${size}`}
      ref={canvasRef}
      aria-hidden="true"
      className="shrink-0 rounded-sm bg-muted/40"
      style={{ width: size, height: size, display: 'inline-block' }}
    />
  );
});

function getMainThumbRect(sheet: SpriteSheet, main: NonNullable<ThumbSource['main']>) {
  const { pack, type } = main;
  const rect = getSpriteCoords(type, sheet.width, sheet.height, pack);
  if (!rect || pack.mainRowBounds) return rect;

  // 旧图集住宅上方有邻格碎片，工业时代的底座还会下探近一成格高。
  const sample = { ...rect, sh: Math.min(rect.sh * 1.1, sheet.height - rect.sy) };
  const box = getBuildingCalibration(pack.src, sample, false);
  if (!box) return rect;

  // 校准使用降采样图，给轮廓留出抗锯齿边缘。
  const padding = Math.ceil(rect.sh * 0.02);
  const top = Math.max(0, Math.floor(box.minY) - padding);
  const bottom = Math.min(sample.sh, Math.ceil(box.maxY + 1) + padding);
  return { ...rect, sy: rect.sy + top, sh: bottom - top };
}

/** 按地图实际取图框绘制，避免露出邻格或截断跨行素材。 */
function drawThumb(
  ctx: CanvasRenderingContext2D,
  sheet: SpriteSheet,
  source: ThumbSource,
  size: number,
) {
  const { src, cols, rows, col, row, extra } = source;
  if (source.main) {
    const rect = getMainThumbRect(sheet, source.main);
    if (!rect) return;
    const { sx, sy, sw, sh } = rect;
    const scale = size / Math.max(sw, sh);
    ctx.drawImage(sheet, sx, sy, sw, sh, (size - sw * scale) / 2, (size - sh * scale) / 2, sw * scale, sh * scale);
    return;
  }
  if (!extra) {
    const cellW = sheet.width / cols;
    const cellH = sheet.height / rows;
    ctx.drawImage(sheet, col * cellW, row * cellH, cellW, cellH, 0, 0, size, size);
    return;
  }

  const geometry = { cols, rows, col, row, ...extra };
  const rect = getExtraSpriteRect(sheet.width, sheet.height, geometry);
  const { sx, sy, sw, sh } = rect;
  if (sw <= 0 || sh <= 0) return;
  const calibration = extra.landmark
    ? getBuildingCalibration(src, rect, false)
    : getCellCalibration(src, geometry);

  // 地标的包围盒相对裁剪框，装饰则相对原始单元格。统一换算后居中，主体占 84%。
  const originX = extra.landmark ? sx : col * Math.floor(sheet.width / cols);
  const originY = extra.landmark ? sy : row * Math.floor(sheet.height / rows);
  const left = calibration ? originX + calibration.minX - sx : 0;
  const top = calibration ? originY + calibration.minY - sy : 0;
  const boxW = calibration ? calibration.maxX - calibration.minX + 1 : sw;
  const boxH = calibration ? calibration.maxY - calibration.minY + 1 : sh;
  const scale = size * 0.84 / Math.max(boxW, boxH);
  const dx = size / 2 - (left + boxW / 2) * scale;
  const dy = size / 2 - (top + boxH / 2) * scale;
  ctx.drawImage(sheet, sx, sy, sw, sh, dx, dy, sw * scale, sh * scale);
}

/**
 * 工具缩略图入口：围栏/围墙走程序化画布缩略图（无精灵表），其余建筑走精灵表单元格。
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
  if (isFenceType(tool)) {
    return <FenceThumb type={tool} size={size} />;
  }
  return <SpriteBuildingThumb tool={tool} pack={pack} size={size} />;
});

export default BuildingThumb;
