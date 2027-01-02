import type { Building, BuildingType } from '@/types/game';
import { type SpritePack, getDefaultBuildingStylePack, getSpriteCoords, resolveBuildingArtPack } from '@/lib/renderConfig';

// ============================================================================
// Types
// ============================================================================

/** 豪宅图集逐行裁剪框的基准素材高度（mansionsRowBounds 的像素坐标基于 2048px 高的原图） */
const MANSION_ROW_BOUND_BASE_HEIGHT = 2048;

type SpriteBuilding = Pick<Building,
  'type' | 'level' | 'constructionProgress' | 'abandoned' | 'flipped' | 'style' | 'orientation' | 'freeLot'
>;

/** 自由建筑的存储格会让位给道路或新建筑，外观始终按地块中心选取。 */
export function appearanceCell([x, y]: NonNullable<Building['freeLot']>): [number, number] {
  return [Math.round(x), Math.round(y)];
}

/** Result of sprite source selection */
export interface SpriteSourceResult {
  /** Path to the sprite sheet to use */
  source: string;
  /** Type of variant being used */
  variantType: 'normal' | 'parks' | 'dense' | 'modern' | 'farm' | 'shop' | 'station' | 'services' | 'infrastructure' | 'mansion' | 'extra';
  /** Variant coordinates if using a variant sheet (row, col) */
  variant: { row: number; col: number } | null;
  /** 使用附加精灵表时的表 ID */
  extraSheetId?: string;
}

/** Sprite coordinates within a sheet */
export interface SpriteCoords {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface CellGeometry {
  cols: number;
  rows: number;
  row: number;
  col: number;
  /** 单元格四周内缩比例（裁掉网格线） */
  insetRatio?: number;
  /** 顶部裁剪比例，负数向上扩展 */
  cropTop?: number;
  /** 底部裁剪比例，负数向下扩展 */
  cropBottom?: number;
}

/** 缩略图与图集校验共用实际取图框，允许跨行取回伸出单元格的部分。 */
export function getExtraSpriteRect(sheetWidth: number, sheetHeight: number, geometry: CellGeometry): SpriteCoords {
  const { cols, rows, col, row, insetRatio = 0, cropTop = 0, cropBottom = 0 } = geometry;
  const cellW = Math.floor(sheetWidth / cols);
  const cellH = Math.floor(sheetHeight / rows);
  const inset = Math.round(Math.min(cellW, cellH) * insetRatio);
  const sy = Math.max(0, row * cellH + inset + Math.round(cellH * cropTop));
  const bottom = Math.min(sheetHeight, (row + 1) * cellH - inset - Math.round(cellH * cropBottom));
  return { sx: col * cellW + inset, sy, sw: cellW - inset * 2, sh: bottom - sy };
}

// ============================================================================
// Sprite Source Selection
// ============================================================================

/**
 * Whether a building type has any renderable sprite in the active pack
 * (main sheet, parks, stations, services, infrastructure, farms, shops,
 * modern/dense/mansion variants, or extra decor sheets).
 */
export function hasBuildingSprite(
  buildingType: BuildingType,
  activePack: SpritePack = getDefaultBuildingStylePack()
): boolean {
  if (activePack.buildingToSprite[buildingType]) return true;
  if (activePack.parksSrc && activePack.parksBuildings?.[buildingType]) return true;
  if (activePack.stationsSrc && activePack.stationsVariants?.[buildingType]) return true;
  if (activePack.servicesSrc && activePack.servicesVariants?.[buildingType]) return true;
  if (activePack.infrastructureSrc && activePack.infrastructureVariants?.[buildingType]) return true;
  if (activePack.farmsSrc && activePack.farmsVariants?.[buildingType]) return true;
  if (activePack.shopsSrc && activePack.shopsVariants?.[buildingType]) return true;
  if (activePack.modernSrc && activePack.modernVariants?.[buildingType]) return true;
  if (activePack.denseSrc && activePack.denseVariants?.[buildingType]) return true;
  if (activePack.mansionsSrc && activePack.mansionsVariants?.[buildingType]) return true;
  if (activePack.extraSheets?.some((sheet) => sheet.buildings[buildingType])) return true;
  return false;
}

/** The lot and level determine which 3D model variant matches the reference artwork. */
export function selectSpriteSource(
  buildingType: BuildingType,
  building: SpriteBuilding,
  tileX: number,
  tileY: number,
  pack: SpritePack = getDefaultBuildingStylePack()
): SpriteSourceResult {
  if (building.freeLot) [tileX, tileY] = appearanceCell(building.freeLot);
  const activePack = resolveBuildingArtPack(pack, buildingType);
  // 风格包解析：建筑自己的风格优先；只有风格包自带对应专用图集时才使用它，
  // 否则回落到风格主表里的建筑，避免主题建筑突然变成原版美术。
  const basePack = getDefaultBuildingStylePack();
  const isThemedPack = activePack.id !== basePack.id;
  const spriteKeyForType = activePack.buildingToSprite[buildingType];
  const inMainSheet = !!spriteKeyForType && activePack.spriteOrder.includes(spriteKeyForType);
  const usesOwnSheet = (src?: string, baseSrc?: string) => !!src && src !== baseSrc;
  const themedDense = usesOwnSheet(activePack.denseSrc, basePack.denseSrc);
  const themedModern = usesOwnSheet(activePack.modernSrc, basePack.modernSrc) && activePack.modernSrc !== activePack.denseSrc;
  const themedFarms = usesOwnSheet(activePack.farmsSrc, basePack.farmsSrc);
  const themedShops = usesOwnSheet(activePack.shopsSrc, basePack.shopsSrc);
  const themedStations = usesOwnSheet(activePack.stationsSrc, basePack.stationsSrc);
  const themedServices = usesOwnSheet(activePack.servicesSrc, basePack.servicesSrc);
  const themedInfrastructure = usesOwnSheet(activePack.infrastructureSrc, basePack.infrastructureSrc);
  const themedMansions = usesOwnSheet(activePack.mansionsSrc, basePack.mansionsSrc);
  // Check if this is a parks building
  const isParksBuilding = !!(activePack.parksBuildings && activePack.parksBuildings[buildingType]);
  
  // Parks buildings
  if (isParksBuilding && activePack.parksSrc) {
    return {
      source: activePack.parksSrc,
      variantType: 'parks',
      variant: activePack.parksBuildings![buildingType],
    };
  }

  // 附加精灵表（装饰元素等通用映射）
  if (activePack.extraSheets) {
    for (const sheet of activePack.extraSheets) {
      const cell = sheet.buildings[buildingType];
      if (cell) {
        return {
          source: sheet.src,
          variantType: 'extra',
          variant: cell,
          extraSheetId: sheet.id,
        };
      }
    }
  }
  
  // Dense/Modern variants (combined pool for random selection)
  if (activePack.denseSrc && activePack.denseVariants && activePack.denseVariants[buildingType] &&
      (!isThemedPack || themedDense || themedModern)) {
    const denseVariants = (!isThemedPack || themedDense) ? activePack.denseVariants[buildingType] : [];
    const modernVariants = activePack.modernSrc && activePack.modernVariants && activePack.modernVariants[buildingType] &&
                           (!isThemedPack || themedModern)
      ? activePack.modernVariants[buildingType]
      : [];
    
    const allVariants = [
      ...denseVariants.map(v => ({ ...v, type: 'dense' as const })),
      ...modernVariants.map(v => ({ ...v, type: 'modern' as const })),
    ];
    
    // Deterministic random based on tile position
    const totalOptions = 1 + allVariants.length;
    const seed = (tileX * 31 + tileY * 17) % totalOptions;
    
    if (seed > 0 && allVariants.length > 0) {
      const selectedVariant = allVariants[seed - 1];
      if (selectedVariant.type === 'modern') {
        return {
          source: activePack.modernSrc!,
          variantType: 'modern',
          variant: { row: selectedVariant.row, col: selectedVariant.col },
        };
      } else {
        return {
          source: activePack.denseSrc,
          variantType: 'dense',
          variant: { row: selectedVariant.row, col: selectedVariant.col },
        };
      }
    }
  }
  
  // Modern variants only (no dense)
  if (activePack.modernSrc && activePack.modernVariants && activePack.modernVariants[buildingType] &&
      (!isThemedPack || themedModern)) {
    const variants = activePack.modernVariants[buildingType];
    const totalOptions = 1 + variants.length;
    const seed = (tileX * 31 + tileY * 17) % totalOptions;
    
    if (seed > 0 && variants.length > 0) {
      return {
        source: activePack.modernSrc,
        variantType: 'modern',
        variant: variants[seed - 1],
      };
    }
  }
  
  // Farm variants (low-density industrial)
  if (activePack.farmsSrc && activePack.farmsVariants && activePack.farmsVariants[buildingType] &&
      (!isThemedPack || themedFarms)) {
    const variants = activePack.farmsVariants[buildingType];
    const totalOptions = 1 + variants.length;
    const seed = (tileX * 31 + tileY * 17) % totalOptions;
    
    if (seed > 0 && variants.length > 0) {
      return {
        source: activePack.farmsSrc,
        variantType: 'farm',
        variant: variants[seed - 1],
      };
    }
  }
  
  // Shop variants (low-density commercial)
  if (activePack.shopsSrc && activePack.shopsVariants && activePack.shopsVariants[buildingType] &&
      (!isThemedPack || themedShops)) {
    const variants = activePack.shopsVariants[buildingType];
    const totalOptions = 1 + variants.length;
    const seed = (tileX * 31 + tileY * 17) % totalOptions;
    
    if (seed > 0 && variants.length > 0) {
      return {
        source: activePack.shopsSrc,
        variantType: 'shop',
        variant: variants[seed - 1],
      };
    }
  }
  
  // Station variants (rail stations)
  // rail_station 不在主表里，主题风格也继续用车站图集
  if (activePack.stationsSrc && activePack.stationsVariants && activePack.stationsVariants[buildingType] &&
      (!isThemedPack || !inMainSheet || themedStations)) {
    const variants = activePack.stationsVariants[buildingType];
    if (variants.length > 0) {
      const variantIndex = (tileX * 7 + tileY * 13) % variants.length;
      return {
        source: activePack.stationsSrc,
        variantType: 'station',
        variant: variants[variantIndex],
      };
    }
  }
  
  // Services variants (level-based selection)
  if (activePack.servicesSrc && activePack.servicesVariants && activePack.servicesVariants[buildingType] &&
      (!isThemedPack || !inMainSheet || themedServices)) {
    const variants = activePack.servicesVariants[buildingType];
    if (variants.length > 0) {
      // Use building.level (1-based) to select variant (0-based index)
      // Clamp level to available variants: Math.min(building.level - 1, variants.length - 1)
      const levelIndex = Math.max(0, Math.min(building.level - 1, variants.length - 1));
      return {
        source: activePack.servicesSrc,
        variantType: 'services',
        variant: variants[levelIndex],
      };
    }
  }
  
  // Infrastructure variants (level-based selection for utility buildings)
  if (activePack.infrastructureSrc && activePack.infrastructureVariants && activePack.infrastructureVariants[buildingType] &&
      (!isThemedPack || !inMainSheet || themedInfrastructure)) {
    const variants = activePack.infrastructureVariants[buildingType];
    if (variants.length > 0) {
      const levelIndex = Math.max(0, Math.min(building.level - 1, variants.length - 1));
      return {
        source: activePack.infrastructureSrc,
        variantType: 'infrastructure',
        variant: variants[levelIndex],
      };
    }
  }
  

  // Mansion variants (alternate mansion designs)
  if (activePack.mansionsSrc && activePack.mansionsVariants && activePack.mansionsVariants[buildingType] &&
      (!isThemedPack || !inMainSheet || themedMansions)) {
    const variants = activePack.mansionsVariants[buildingType];
    const totalOptions = 1 + variants.length;
    const seed = (tileX * 31 + tileY * 17) % totalOptions;

    if (seed > 0 && variants.length > 0) {
      return {
        source: activePack.mansionsSrc,
        variantType: 'mansion',
        variant: variants[seed - 1],
      };
    }
  }

  // Default: normal sprite sheet
  return {
    source: activePack.src,
    variantType: 'normal',
    variant: null,
  };
}

// ============================================================================
// Sprite Coordinates Calculation
// ============================================================================

/**
 * Calculate sprite coordinates within the selected sheet.
 * Handles all the special cropping and offset adjustments for different sprite types.
 */
export function calculateSpriteCoords(
  buildingType: BuildingType,
  source: SpriteSourceResult,
  sheetWidth: number,
  sheetHeight: number,
  activePack: SpritePack = getDefaultBuildingStylePack()
): SpriteCoords | null {
  const { variantType, variant } = source;
  
  // Parks buildings
  if (variantType === 'parks' && variant) {
    const parksCols = activePack.parksCols || 5;
    const parksRows = activePack.parksRows || 6;
    const tileWidth = Math.floor(sheetWidth / parksCols);
    const tileHeight = Math.floor(sheetHeight / parksRows);
    
    let sourceY = variant.row * tileHeight;
    let sourceH = tileHeight;
    
    // Special handling for buildings with content bleeding from adjacent rows
    if (buildingType === 'marina_docks_small') {
      sourceY += tileHeight * 0.15;
      sourceH = tileHeight * 0.85;
    } else if (buildingType === 'pier_large') {
      sourceY += tileHeight * 0.2;
      sourceH = tileHeight * 0.8;
    } else if (buildingType === 'amphitheater') {
      sourceY += tileHeight * 0.1;
    } else if (buildingType === 'mini_golf_course') {
      sourceY += tileHeight * 0.2;
      sourceH = tileHeight * 0.8;
    } else if (buildingType === 'cabin_house') {
      sourceY += tileHeight * 0.1;
    } else if (buildingType === 'go_kart_track') {
      sourceY += tileHeight * 0.1;
    } else if (buildingType === 'greenhouse_garden') {
      sourceY += tileHeight * 0.1;
      sourceH = tileHeight * 0.9;
    } else if (buildingType === 'bleachers_field') {
      sourceH = tileHeight * 1.1;
    }
    
    return {
      sx: variant.col * tileWidth,
      sy: sourceY,
      sw: tileWidth,
      sh: sourceH,
    };
  }
  
  // Dense variants
  if (variantType === 'dense' && variant) {
    const tileWidth = Math.floor(sheetWidth / activePack.cols);
    const tileHeight = Math.floor(sheetHeight / activePack.rows);
    
    let sourceY = variant.row * tileHeight;
    let sourceH = tileHeight;
    
    // Per-building adjustments for dense variants
    if (buildingType === 'mall') {
      sourceY += tileHeight * 0.12;
    } else if (buildingType === 'factory_large') {
      sourceY += tileHeight * 0.05;
      sourceH = tileHeight * 0.95;
    } else if (buildingType === 'apartment_high') {
      sourceH = tileHeight * 1.05;
    } else if (buildingType === 'office_high') {
      sourceY += tileHeight * 0.1;
      sourceH = tileHeight * 0.98;
    } else if (buildingType === 'office_low') {
      sourceY += tileHeight * 0.1;
    }
    
    return {
      sx: variant.col * tileWidth,
      sy: sourceY,
      sw: tileWidth,
      sh: sourceH,
    };
  }
  
  // Modern variants
  if (variantType === 'modern' && variant) {
    const tileWidth = Math.floor(sheetWidth / activePack.cols);
    const tileHeight = Math.floor(sheetHeight / activePack.rows);
    
    let sourceY = variant.row * tileHeight;
    let sourceH = tileHeight;
    
    if (buildingType === 'mall') {
      sourceY += tileHeight * 0.15;
      if (variant.row === 3) {
        sourceH = tileHeight * 0.95;
      } else {
        sourceH = tileHeight * 0.85;
      }
    } else if (buildingType === 'apartment_high') {
      sourceH = tileHeight * 1.05;
    }
    
    return {
      sx: variant.col * tileWidth,
      sy: sourceY,
      sw: tileWidth,
      sh: sourceH,
    };
  }
  
  // Farm variants
  if (variantType === 'farm' && variant) {
    const farmsCols = activePack.farmsCols || 5;
    const farmsRows = activePack.farmsRows || 6;
    const tileWidth = Math.floor(sheetWidth / farmsCols);
    const tileHeight = Math.floor(sheetHeight / farmsRows);
    
    return {
      sx: variant.col * tileWidth,
      sy: variant.row * tileHeight,
      sw: tileWidth,
      sh: tileHeight,
    };
  }
  
  // Shop variants
  if (variantType === 'shop' && variant) {
    const shopsCols = activePack.shopsCols || 5;
    const shopsRows = activePack.shopsRows || 6;
    const tileWidth = Math.floor(sheetWidth / shopsCols);
    const tileHeight = Math.floor(sheetHeight / shopsRows);
    
    return {
      sx: variant.col * tileWidth,
      sy: variant.row * tileHeight,
      sw: tileWidth,
      sh: tileHeight,
    };
  }
  
  // Station variants
  if (variantType === 'station' && variant) {
    const stationsCols = activePack.stationsCols || 5;
    const stationsRows = activePack.stationsRows || 6;
    const tileWidth = Math.floor(sheetWidth / stationsCols);
    const tileHeight = Math.floor(sheetHeight / stationsRows);
    
    let sourceY = variant.row * tileHeight;
    let sourceH = tileHeight;
    
    // Special handling for station rows with bleeding
    if (variant.row === 2) {
      sourceY += tileHeight * 0.1;
    } else if (variant.row === 3) {
      sourceY += tileHeight * 0.1;
      sourceH -= tileHeight * 0.05;
    } else if (variant.row === 4) {
      sourceY += tileHeight * 0.1;
      sourceH -= tileHeight * 0.1;
    }
    
    return {
      sx: variant.col * tileWidth,
      sy: sourceY,
      sw: tileWidth,
      sh: sourceH,
    };
  }

  // Mansion variants (alternate mansion designs)
  if (variantType === 'mansion' && variant) {
    const mansionsCols = activePack.mansionsCols || 5;
    const tileWidth = Math.floor(sheetWidth / mansionsCols);

    // 优先使用逐行实测的裁剪框：图集行距不均，均分网格会切掉底座/串行。
    const rowBound = activePack.mansionsRowBounds?.[variant.row];
    if (rowBound) {
      const scale = sheetHeight / MANSION_ROW_BOUND_BASE_HEIGHT;
      const sourceY = Math.max(0, Math.round(rowBound.y * scale));
      const sourceH = Math.max(1, Math.min(Math.round(rowBound.h * scale), sheetHeight - sourceY));
      return {
        sx: variant.col * tileWidth,
        sy: sourceY,
        sw: tileWidth,
        sh: sourceH,
      };
    }

    // 兜底：规则网格裁剪（未提供 rowBounds 的素材）
    const mansionsRows = activePack.mansionsRows || 6;
    const tileHeight = Math.floor(sheetHeight / mansionsRows);

    // Extend height to capture full building (1.05 base + 0.15 for bottom).
    // Clamp to the sheet bottom: the last row would otherwise sample past the
    // image edge, which makes the browser scale the clipped source into the
    // destination rect and visibly stretches those mansions.
    const sourceY = variant.row * tileHeight;
    const sourceH = Math.min(tileHeight * 1.20, sheetHeight - sourceY);

    return {
      sx: variant.col * tileWidth,
      sy: sourceY,
      sw: tileWidth,
      sh: sourceH,
    };
  }
  
  // 附加精灵表（装饰元素）
  if (variantType === 'extra' && variant) {
    const sheet = activePack.extraSheets?.find((s) => s.id === source.extraSheetId);
    const cols = sheet?.cols ?? 5;
    const rows = sheet?.rows ?? 6;
    const crop = sheet?.crops?.[buildingType];
    return getExtraSpriteRect(sheetWidth, sheetHeight, {
      cols, rows, row: variant.row, col: variant.col,
      insetRatio: sheet?.insetRatio, cropTop: crop?.top, cropBottom: crop?.bottom,
    });
  }

  // Services variants
  if (variantType === 'services' && variant) {
    const servicesCols = activePack.servicesCols || 5;
    const servicesRows = activePack.servicesRows || 6;
    const tileWidth = Math.floor(sheetWidth / servicesCols);
    const tileHeight = Math.floor(sheetHeight / servicesRows);
    
    return {
      sx: variant.col * tileWidth,
      sy: variant.row * tileHeight,
      sw: tileWidth,
      sh: tileHeight,
    };
  }
  
  // Infrastructure variants
  if (variantType === 'infrastructure' && variant) {
    const infraCols = activePack.infrastructureCols || 5;
    const infraRows = activePack.infrastructureRows || 6;
    const tileWidth = Math.floor(sheetWidth / infraCols);
    const tileHeight = Math.floor(sheetHeight / infraRows);
    
    return {
      sx: variant.col * tileWidth,
      sy: variant.row * tileHeight,
      sw: tileWidth,
      sh: tileHeight,
    };
  }
  
  // Main sheet
  const coords = getSpriteCoords(buildingType, sheetWidth, sheetHeight, activePack);
  
  // Special handling for factory_large base sprite
  if (buildingType === 'factory_large' && coords && !activePack.mainRowBounds) {
    const tileHeight = Math.floor(sheetHeight / activePack.rows);
    coords.sh = coords.sh - tileHeight * 0.08;
  }
  
  return coords;
}
