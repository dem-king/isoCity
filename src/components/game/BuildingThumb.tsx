'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { BuildingType, Tool } from '@/types/game';
import { getSpriteCoords, resolveBuildingArtPack, type SpritePack } from '@/lib/renderConfig';
import { loadSpriteImage, type SpriteSheet } from './imageLoader';
import { getExtraSpriteRect } from './buildingSprite';
import { getThumbnailBounds } from './thumbnailBounds';
import { isElevatedRoadTool } from '@/games/isocity/elevated';
import { isDrawingRoad, roadKind, type RoadTool } from './roadSketch';
import { useGame } from '@/context/GameContext';
import { ROAD_MATERIALS, type RoadPalette } from '@/lib/roadTheme';
import type { RoadBuildingType } from '@/lib/roadTypes';
import { getRibbonStyle } from './roadSurface';
import { isFenceType } from '@/games/isocity/types/decorations';
import { FenceThumb } from './FenceThumb';

// 烘焙自近景模型，沿用景观图集的格位。
const NATURE_THUMBS = '/assets/isocity-packs/nature-thumbs.webp';

// 图标固定为一小段直路，所有标志都在路段自身的坐标中绘制。
function roadMarkings(kind: RoadBuildingType, width: number, colors: RoadPalette) {
  const stripe = (y: number, color: string, weight = 1.4, dash?: string) =>
    <path d={`M-32 ${y}h64`} stroke={color} strokeWidth={weight} strokeDasharray={dash} />;
  const pair = (y: number, color: string, weight?: number, dash?: string) =>
    <>{stripe(-y, color, weight, dash)}{stripe(y, color, weight, dash)}</>;
  const white = colors.LANE_MARKING;
  const edges = pair(width / 2 - 1.5, white, 1);
  const arrow = <path fill={white} d="M-10 -1.5H2V-4L10 0L2 4V1.5H-10Z" />;
  switch (kind) {
    case 'road':
      return <>{edges}{stripe(0, colors.CENTER_LINE, 2, '6 4')}</>;
    case 'road_oneway':
    case 'road_ramp':
      return <>{edges}{arrow}</>;
    case 'avenue':
      return <>{edges}{stripe(0, colors.CENTER_LINE, 6)}{stripe(0, colors.MEDIAN_PLANTS, 4)}
        {stripe(0, '#9bc765', 5, '5 5')}</>;
    case 'highway':
      return <>{edges}{pair(7, white, 1.3, '5 4')}{stripe(0, colors.MEDIAN_CONCRETE, 3.5)}</>;
    case 'community_road':
      return <>{edges}{stripe(0, white, 1, '3 4')}
        <path d="M0 -5V5" stroke="#efbf47" strokeWidth="4" strokeDasharray="2 2" /></>;
    case 'garage_ramp':
      return <>{pair(5.5, '#eab63b', 2.4, '5 3')}{arrow}</>;
    case 'fire_lane':
      return <g stroke="#edbd47" strokeWidth="1.5">
        {pair(6, '#edbd47')}
        {[-30, -18, -6, 6, 18].map(x => <path key={x} d={`M${x} -6l12 12m-12 0l12 -12`} />)}
      </g>;
    case 'bike_lane':
      return <g stroke="#ecf2df" strokeWidth="1.2" fill="none">
        <circle cx="-4" cy="1" r="2.4" /><circle cx="4" cy="1" r="2.4" />
        <path d="M-4 1L-2 -2H2L4 1M-2 -2L0 1H-4M-23 -2L-20 0L-23 2M18 -2L21 0L18 2" />
      </g>;
    case 'dirt_road':
      return pair(2.6, '#875e38', 2);
    case 'pedestrian_path':
    case 'community_path':
    case 'cobblestone_road':
      return stripe(0, '#70584288', width, kind === 'pedestrian_path' ? '1 6' : '1 3');
  }
}

function RoadToolGlyph({ tool, size }: { tool: RoadTool; size: number }) {
  const { roadMaterial } = useGame();
  return useMemo(() => {
    const elevated = isElevatedRoadTool(tool);
    const kind = roadKind(tool);
    const { width, outer, asphalt, sidewalk, curb } = getRibbonStyle(kind, roadMaterial);
    return (
      <svg aria-hidden className="shrink-0" width={size} height={size} viewBox="0 0 80 80">
        {elevated && <>
          <path fill="#686f76" d="M18 38h9v39h-9zM54 18h9v39h-9z" />
          <path fill="#abb1b3" d="M18 38h4v39h-4zM54 18h4v39h-4z" />
        </>}
        <g transform={`translate(40 ${elevated ? 32 : 40}) rotate(-30)`}>
          <rect x="-32" y={-outer / 2 + (elevated ? 6 : 3)} width="64" height={outer} fill={elevated ? '#58616c' : '#303b43'} />
          <rect x="-32" y={-outer / 2} width="64" height={outer} fill={curb} />
          <rect x="-32" y={1 - outer / 2} width="64" height={outer - 2} fill={sidewalk} />
          <rect x="-32" y={-width / 2} width="64" height={width} fill={asphalt} />
          {roadMarkings(kind, width, ROAD_MATERIALS[roadMaterial])}
        </g>
      </svg>
    );
  }, [tool, size, roadMaterial]);
}

interface ThumbSource {
  src: string;
  cols: number;
  rows: number;
  col: number;
  row: number;
  main?: { pack: SpritePack; type: BuildingType };
  /** 附加图集可能含网格线或跨行内容。 */
  extra?: {
    insetRatio?: number;
    cropTop?: number;
    cropBottom?: number;
  };
}

/**
 * Resolve a stable thumbnail cell for a tool using the currently selected sprite pack.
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
        if (sheet.id === 'decor-trees') {
          return { src: NATURE_THUMBS, cols: sheet.cols, rows: sheet.rows, ...cell };
        }
        const crop = sheet.crops?.[type];
        return {
          src: sheet.src,
          cols: sheet.cols,
          rows: sheet.rows,
          col: cell.col,
          row: cell.row,
          extra: {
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
 * The pre-rendered nature sheet already has alpha and needs no red keying.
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
    loadSpriteImage(source.src, source.src !== NATURE_THUMBS)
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
  const box = getThumbnailBounds(sheet, sample);
  if (!box) return rect;

  // 校准使用降采样图，给轮廓留出抗锯齿边缘。
  const padding = Math.ceil(rect.sh * 0.02);
  const top = Math.max(0, Math.floor(box.minY) - padding);
  const bottom = Math.min(sample.sh, Math.ceil(box.maxY + 1) + padding);
  return { ...rect, sy: rect.sy + top, sh: bottom - top };
}

/** 按图集裁剪，避免露出邻格或截断跨行素材。 */
function drawThumb(
  ctx: CanvasRenderingContext2D,
  sheet: SpriteSheet,
  source: ThumbSource,
  size: number,
) {
  const { cols, rows, col, row, extra } = source;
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
  const calibration = getThumbnailBounds(sheet, rect);
  const left = calibration?.minX ?? 0;
  const top = calibration?.minY ?? 0;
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
  if (isDrawingRoad(tool)) return <RoadToolGlyph tool={tool} size={size} />;
  if (isFenceType(tool)) {
    return <FenceThumb type={tool} size={size} />;
  }
  return <SpriteBuildingThumb tool={tool} pack={pack} size={size} />;
});

export default BuildingThumb;
