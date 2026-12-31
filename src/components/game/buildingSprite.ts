/**
 * Building Sprite Utilities
 * 
 * Handles sprite sheet selection, coordinate calculation, and positioning
 * for building sprites. Extracted from CanvasIsometricGrid.tsx for better
 * code organization and reusability.
 */

import { Building, BuildingType } from '@/types/game';
import { SpritePack, getActiveSpritePack, getDefaultBuildingStylePack, getPackForBuilding, getSpriteCoords, resolveBuildingArtPack } from '@/lib/renderConfig';
import { getBuildingSize, requiresWaterAdjacency } from '@/lib/simulation';
import { TILE_WIDTH, TILE_HEIGHT } from './types';
import { getOrientedMirror } from '@/games/isocity/types/orientation';
import { getBuildingCalibration, getCellCalibration, getExtraSpriteRect } from './spriteCalibration';
import { getOrLoadSprite } from './imageLoader';
import { getViewBuildingSize, type ViewRotation } from './viewRotation';
import { groundSeed, isLandscapeTree } from './groundMaterials';

// ============================================================================
// Types
// ============================================================================

/** 豪宅图集逐行裁剪框的基准素材高度（mansionsRowBounds 的像素坐标基于 2048px 高的原图） */
const MANSION_ROW_BOUND_BASE_HEIGHT = 2048;

type SpriteBuilding = Pick<Building,
  'type' | 'level' | 'constructionProgress' | 'abandoned' | 'flipped' | 'style' | 'orientation'
>;

/** Result of sprite source selection */
export interface SpriteSourceResult {
  /** Path to the sprite sheet to use */
  source: string;
  /** Type of variant being used */
  variantType: 'normal' | 'construction' | 'abandoned' | 'parks' | 'parksConstruction' | 'parksAbandoned' | 'dense' | 'modern' | 'farm' | 'shop' | 'station' | 'services' | 'infrastructure' | 'mansion' | 'extra';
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

/** Calculated sprite positioning and sizing */
export interface SpritePositioning {
  /** Draw position X */
  drawX: number;
  /** Draw position Y */
  drawY: number;
  /** Destination width */
  destWidth: number;
  /** Destination height */
  destHeight: number;
  /** 以占地中心线镜像，避免翻转带有不对称留白的素材时发生位移。 */
  centerX: number;
}

/** Full sprite render info combining source, coords, and positioning */
export interface SpriteRenderInfo {
  source: SpriteSourceResult;
  coords: SpriteCoords;
  positioning: SpritePositioning;
  /** Whether the sprite should be horizontally flipped */
  shouldFlip: boolean;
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
  activePack: SpritePack = getActiveSpritePack()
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

/**
 * Determine which sprite sheet to use for a building.
 * 
 * Priority order:
 * 1. Parks construction (parks building under construction)
 * 2. Construction (regular building under construction, phase 2)
 * 3. Abandoned (abandoned buildings)
 * 4. Parks (parks/recreation buildings)
 * 5. Dense/Modern variants (high-density building variants)
 * 6. Farm variants (low-density industrial)
 * 7. Shop variants (low-density commercial)
 * 8. Station variants (rail stations)
 * 9. Services variants (level-based service buildings)
 * 10. Normal (default sprite sheet)
 */
export function selectSpriteSource(
  buildingType: BuildingType,
  building: SpriteBuilding,
  tileX: number,
  tileY: number,
  pack: SpritePack = getActiveSpritePack()
): SpriteSourceResult {
  const activePack = resolveBuildingArtPack(pack, buildingType);
  const isUnderConstruction = building.constructionProgress !== undefined &&
                              building.constructionProgress < 100;
  const constructionProgress = building.constructionProgress ?? 100;
  const isConstructionPhase = isUnderConstruction && constructionProgress >= 40;
  const isAbandoned = building.abandoned === true;

  // 风格包解析：建筑自己的风格优先；只有风格包自带对应专用图集时才使用它，
  // 否则回落到风格主表里的建筑，避免主题建筑突然变成原版美术。
  const basePack = getDefaultBuildingStylePack();
  const isThemedPack = activePack.id !== basePack.id;
  const spriteKeyForType = activePack.buildingToSprite[buildingType];
  const inMainSheet = !!spriteKeyForType && activePack.spriteOrder.includes(spriteKeyForType);
  const usesOwnSheet = (src?: string, baseSrc?: string) => !!src && src !== baseSrc;
  const themedConstruction = usesOwnSheet(activePack.constructionSrc, basePack.constructionSrc);
  const themedAbandoned = usesOwnSheet(activePack.abandonedSrc, basePack.abandonedSrc);
  const themedDense = usesOwnSheet(activePack.denseSrc, basePack.denseSrc);
  const themedModern = usesOwnSheet(activePack.modernSrc, basePack.modernSrc) && activePack.modernSrc !== activePack.denseSrc;
  const themedFarms = usesOwnSheet(activePack.farmsSrc, basePack.farmsSrc);
  const themedShops = usesOwnSheet(activePack.shopsSrc, basePack.shopsSrc);
  const themedStations = usesOwnSheet(activePack.stationsSrc, basePack.stationsSrc);
  const themedServices = usesOwnSheet(activePack.servicesSrc, basePack.servicesSrc);
  const themedInfrastructure = usesOwnSheet(activePack.infrastructureSrc, basePack.infrastructureSrc);
  const themedMansions = usesOwnSheet(activePack.mansionsSrc, basePack.mansionsSrc);
  const skipSharedVariant = isThemedPack && inMainSheet;
  
  // Check if this is a parks building
  const isParksBuilding = !!(activePack.parksBuildings && activePack.parksBuildings[buildingType]);
  
  // Parks construction phase
  if (isConstructionPhase && isParksBuilding && activePack.parksConstructionSrc) {
    return {
      source: activePack.parksConstructionSrc,
      variantType: 'parksConstruction',
      variant: activePack.parksBuildings![buildingType],
    };
  }
  
  // Regular construction phase
  // Only buildings drawn from the main sheet have a matching construction
  // cell; variant-only buildings (infrastructure, services, etc.) would resolve
  // to no cell at all, so they keep rendering their own sprite instead.
  if (isConstructionPhase && activePack.constructionSrc && activePack.buildingToSprite[buildingType] &&
      (!isThemedPack || themedConstruction)) {
    return {
      source: activePack.constructionSrc,
      variantType: 'construction',
      variant: null,
    };
  }
  
  // Abandoned buildings
  if (isAbandoned && activePack.abandonedSrc && activePack.buildingToSprite[buildingType] &&
      (!isThemedPack || themedAbandoned)) {
    return {
      source: activePack.abandonedSrc,
      variantType: 'abandoned',
      variant: null,
    };
  }
  
  // Parks abandoned state: dedicated derelict parks sheet, same cell layout.
  // Buildings that also exist in the main sheet were already handled by the
  // generic abandoned branch above; parks-only types land here.
  if (isAbandoned && isParksBuilding && activePack.parksAbandonedSrc) {
    return {
      source: activePack.parksAbandonedSrc,
      variantType: 'parksAbandoned',
      variant: activePack.parksBuildings![buildingType],
    };
  }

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
  activePack: SpritePack = getActiveSpritePack()
): SpriteCoords | null {
  const { variantType, variant } = source;
  
  // Parks buildings (including parks construction & abandoned)
  if ((variantType === 'parks' || variantType === 'parksConstruction' || variantType === 'parksAbandoned') && variant) {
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
  
  // Normal, construction, or abandoned - use getSpriteCoords
  const coords = getSpriteCoords(buildingType, sheetWidth, sheetHeight, activePack);
  
  // Special handling for factory_large base sprite
  if (buildingType === 'factory_large' && coords && !activePack.mainRowBounds) {
    const tileHeight = Math.floor(sheetHeight / activePack.rows);
    coords.sh = coords.sh - tileHeight * 0.08;
  }
  
  return coords;
}

// ============================================================================
// Scale Calculation
// ============================================================================

/**
 * Calculate the scale multiplier for a building sprite.
 */
export function calculateSpriteScale(
  buildingType: BuildingType,
  source: SpriteSourceResult,
  building: SpriteBuilding,
  activePack: SpritePack = getActiveSpritePack()
): number {
  const { variantType, variant } = source;
  const buildingSize = getBuildingSize(buildingType);
  const isMultiTile = buildingSize.width > 1 || buildingSize.height > 1;
  const isConstructionPhase = building.constructionProgress !== undefined && 
                              building.constructionProgress >= 40 && 
                              building.constructionProgress < 100;
  const isAbandoned = building.abandoned === true;
  
  // Base scale: multi-tile buildings scale with footprint
  let scaleMultiplier = isMultiTile ? Math.max(buildingSize.width, buildingSize.height) : 1;
  
  // Per-building scale adjustments
  const buildingScales: Record<string, number> = {
    airport: 1.0,
    school: 1.05,
    university: 0.95,
    space_program: 1.06,
    stadium: 0.7,
    water_tower: 0.9,
    subway_station: 0.7,
    police_station: 0.97,
    fire_station: 0.97,
    hospital: 0.9,
    house_small: 1.08,
    apartment_low: 1.15,
    apartment_high: 1.38,
    office_high: 1.20,
  };
  
  if (buildingType in buildingScales) {
    scaleMultiplier *= buildingScales[buildingType];
  }

  if (variantType === 'normal' && activePack.mainScales) {
    scaleMultiplier *= activePack.mainScales[activePack.buildingToSprite[buildingType]] ?? 1;
  }
  
  // Variant-specific scale adjustments
  if (variantType === 'dense') {
    if (buildingType === 'mall') {
      scaleMultiplier *= 0.85;
    }
    if (activePack.denseScales && buildingType in activePack.denseScales) {
      scaleMultiplier *= activePack.denseScales[buildingType];
    }
    // Per-variant adjustments
    if (buildingType === 'office_high' && variant && variant.row === 2 && variant.col === 1) {
      scaleMultiplier *= 0.7;
    }
    if (buildingType === 'office_high' && variant && variant.row === 2 && variant.col === 2) {
      scaleMultiplier *= 0.7; // 3rd row, 3rd col - shrunk 30%
    }
  }
  
  if (variantType === 'modern') {
    if (buildingType === 'mall') {
      scaleMultiplier *= 0.85;
    }
    if (activePack.modernScales && buildingType in activePack.modernScales) {
      scaleMultiplier *= activePack.modernScales[buildingType];
    }
  }
  
  if (variantType === 'farm' && activePack.farmsScales && buildingType in activePack.farmsScales) {
    scaleMultiplier *= activePack.farmsScales[buildingType];
  }
  
  if (variantType === 'shop' && activePack.shopsScales && buildingType in activePack.shopsScales) {
    scaleMultiplier *= activePack.shopsScales[buildingType];
  }
  
  if (variantType === 'station' && activePack.stationsScales && buildingType in activePack.stationsScales) {
    scaleMultiplier *= activePack.stationsScales[buildingType];
  }
  
  if (variantType === 'services' && activePack.servicesScales && buildingType in activePack.servicesScales) {
    scaleMultiplier *= activePack.servicesScales[buildingType];
  }
  
  if (variantType === 'infrastructure' && activePack.infrastructureScales && buildingType in activePack.infrastructureScales) {
    scaleMultiplier *= activePack.infrastructureScales[buildingType];
  }

  if (variantType === 'mansion' && activePack.mansionsScales && buildingType in activePack.mansionsScales) {
    scaleMultiplier *= activePack.mansionsScales[buildingType];
  }

  if (variantType === 'extra') {
    const sheet = activePack.extraSheets?.find((s) => s.id === source.extraSheetId);
    if (sheet?.scales && buildingType in sheet.scales) {
      scaleMultiplier *= sheet.scales[buildingType];
    }
  }

  if ((variantType === 'parks' || variantType === 'parksConstruction' || variantType === 'parksAbandoned') &&
      activePack.parksScales && buildingType in activePack.parksScales) {
    scaleMultiplier *= activePack.parksScales[buildingType];
  }
  
  if (isConstructionPhase && activePack.constructionScales && buildingType in activePack.constructionScales) {
    scaleMultiplier *= activePack.constructionScales[buildingType];
  }
  
  if (isAbandoned && activePack.abandonedScales && buildingType in activePack.abandonedScales) {
    scaleMultiplier *= activePack.abandonedScales[buildingType];
  }
  
  // Apply global scale from sprite pack
  const globalScale = activePack.globalScale ?? 1;
  scaleMultiplier *= globalScale;
  
  return scaleMultiplier;
}

// ============================================================================
// Offset Calculation
// ============================================================================

/**
 * Calculate vertical and horizontal offsets for a building sprite.
 * Returns offsets as multipliers of tile height/width.
 */
export function calculateSpriteOffsets(
  buildingType: BuildingType,
  source: SpriteSourceResult,
  building: SpriteBuilding,
  activePack: SpritePack = getActiveSpritePack()
): { vertical: number; horizontal: number } {
  const { variantType, variant } = source;
  const isConstructionPhase = building.constructionProgress !== undefined && 
                              building.constructionProgress >= 40 && 
                              building.constructionProgress < 100;
  const isAbandoned = building.abandoned === true;
  const isParksBuilding = variantType === 'parks' || variantType === 'parksConstruction' || variantType === 'parksAbandoned';
  
  let verticalOffset = 0;
  let horizontalOffset = 0;
  
  // Determine vertical offset based on priority order
  if (isConstructionPhase && isParksBuilding && activePack.parksConstructionVerticalOffsets && 
      buildingType in activePack.parksConstructionVerticalOffsets) {
    verticalOffset = activePack.parksConstructionVerticalOffsets[buildingType];
  } else if (isConstructionPhase && activePack.constructionVerticalOffsets && 
             buildingType in activePack.constructionVerticalOffsets) {
    verticalOffset = activePack.constructionVerticalOffsets[buildingType];
  } else if (isAbandoned && activePack.abandonedVerticalOffsets && 
             buildingType in activePack.abandonedVerticalOffsets) {
    verticalOffset = activePack.abandonedVerticalOffsets[buildingType];
  } else if (isParksBuilding && activePack.parksVerticalOffsets && 
             buildingType in activePack.parksVerticalOffsets) {
    verticalOffset = activePack.parksVerticalOffsets[buildingType];
  } else if (variantType === 'dense' && activePack.denseVerticalOffsets && 
             buildingType in activePack.denseVerticalOffsets) {
    verticalOffset = activePack.denseVerticalOffsets[buildingType];
    // Per-variant offset adjustments
    if (buildingType === 'mall' && variant && variant.row === 2 && variant.col === 4) {
      verticalOffset += 0.5;
    }
    if (buildingType === 'mall' && variant && variant.row === 3 && variant.col === 0) {
      verticalOffset += 0.3; // 4th row, 1st col - shifted down 0.3 tiles
    }
    if (buildingType === 'mall' && variant && variant.row === 3 && variant.col === 1) {
      verticalOffset += 0.5; // 4th row, 2nd col - shifted down 0.5 tiles
    }
    if (buildingType === 'mall' && variant && variant.row === 3 && variant.col === 2) {
      verticalOffset += 0.3; // 4th row, 3rd col - shifted down 0.3 tiles
    }
    if (buildingType === 'office_high' && variant && variant.row === 2 && variant.col === 0) {
      verticalOffset += 0.2; // 3rd row, 1st col - shifted down 0.2 tiles
    }
    if (buildingType === 'office_high' && variant && variant.row === 2 && variant.col === 1) {
      verticalOffset += 0.1;
    }
    if (buildingType === 'office_high' && variant && variant.row === 2 && variant.col === 2) {
      verticalOffset += 0.1; // 3rd row, 3rd col - shifted down 0.1 tiles
    }
  } else if (variantType === 'modern' && activePack.modernVerticalOffsets && 
             buildingType in activePack.modernVerticalOffsets) {
    verticalOffset = activePack.modernVerticalOffsets[buildingType];
  } else if (variantType === 'farm' && activePack.farmsVerticalOffsets && 
             buildingType in activePack.farmsVerticalOffsets) {
    verticalOffset = activePack.farmsVerticalOffsets[buildingType];
  } else if (variantType === 'shop' && activePack.shopsVerticalOffsets && 
             buildingType in activePack.shopsVerticalOffsets) {
    verticalOffset = activePack.shopsVerticalOffsets[buildingType];
  } else if (variantType === 'station' && activePack.stationsVerticalOffsets &&
             buildingType in activePack.stationsVerticalOffsets) {
    verticalOffset = activePack.stationsVerticalOffsets[buildingType];
  } else if (variantType === 'services' && activePack.servicesVerticalOffsets && 
             buildingType in activePack.servicesVerticalOffsets) {
    verticalOffset = activePack.servicesVerticalOffsets[buildingType];
  } else if (variantType === 'infrastructure' && activePack.infrastructureVerticalOffsets && 
             buildingType in activePack.infrastructureVerticalOffsets) {
    verticalOffset = activePack.infrastructureVerticalOffsets[buildingType];
  } else if (variantType === 'mansion' && activePack.mansionsVerticalOffsets &&
             buildingType in activePack.mansionsVerticalOffsets) {
    verticalOffset = activePack.mansionsVerticalOffsets[buildingType];
  } else if (variantType === 'extra') {
    const sheet = activePack.extraSheets?.find((s) => s.id === source.extraSheetId);
    if (sheet?.verticalOffsets && buildingType in sheet.verticalOffsets) {
      verticalOffset = sheet.verticalOffsets[buildingType];
    }
  } else if (activePack.buildingVerticalOffsets && buildingType in activePack.buildingVerticalOffsets) {
    verticalOffset = activePack.buildingVerticalOffsets[buildingType];
  } else {
    const spriteKey = activePack.buildingToSprite[buildingType];
    if (spriteKey && activePack.verticalOffsets[spriteKey]) {
      verticalOffset = activePack.verticalOffsets[spriteKey];
    }
  }
  
  // Special per-building adjustments
  if (buildingType === 'hospital') {
    verticalOffset -= 0.1;
  }
  
  // Horizontal offsets
  const spriteKey = activePack.buildingToSprite[buildingType];
  if (spriteKey && activePack.horizontalOffsets[spriteKey]) {
    horizontalOffset = activePack.horizontalOffsets[spriteKey];
  }
  
  if (isParksBuilding && activePack.parksHorizontalOffsets && 
      buildingType in activePack.parksHorizontalOffsets) {
    horizontalOffset = activePack.parksHorizontalOffsets[buildingType];
  }
  
  if (variantType === 'farm' && activePack.farmsHorizontalOffsets && 
      buildingType in activePack.farmsHorizontalOffsets) {
    horizontalOffset = activePack.farmsHorizontalOffsets[buildingType];
  }
  
  if (variantType === 'shop' && activePack.shopsHorizontalOffsets && 
      buildingType in activePack.shopsHorizontalOffsets) {
    horizontalOffset = activePack.shopsHorizontalOffsets[buildingType];
  }
  
  if (variantType === 'station' && activePack.stationsHorizontalOffsets && 
      buildingType in activePack.stationsHorizontalOffsets) {
    horizontalOffset = activePack.stationsHorizontalOffsets[buildingType];
  }
  
  if (variantType === 'services' && activePack.servicesHorizontalOffsets && 
      buildingType in activePack.servicesHorizontalOffsets) {
    horizontalOffset = activePack.servicesHorizontalOffsets[buildingType];
  }
  
  if (variantType === 'infrastructure' && activePack.infrastructureHorizontalOffsets && 
      buildingType in activePack.infrastructureHorizontalOffsets) {
    horizontalOffset = activePack.infrastructureHorizontalOffsets[buildingType];
  }

  if (variantType === 'extra') {
    const sheet = activePack.extraSheets?.find((s) => s.id === source.extraSheetId);
    if (sheet?.horizontalOffsets && buildingType in sheet.horizontalOffsets) {
      horizontalOffset = sheet.horizontalOffsets[buildingType];
    }
  }
  
  return { vertical: verticalOffset, horizontal: horizontalOffset };
}

// ============================================================================
// Auto-Snap Calibration (建筑和装饰素材自动吸附)
// ============================================================================

export interface CalibratedAnchorFraction {
  /** 落地点锚在目标绘制矩形内的横向归一化位置（0 = 左边缘，1 = 右边缘） */
  fracX: number;
  /** 落地点锚在目标绘制矩形内的纵向归一化位置（0 = 上边缘，1 = 下边缘） */
  fracY: number;
  /** 底座占绘制框宽度的比例，用于限制过大的建筑。 */
  footprintFraction?: number;
  /** 主体上下界以外的邻行碎片不参与绘制。 */
  contentY?: { top: number; bottom: number };
}

/**
 * 取实际裁剪框内的地面锚点。普通建筑按等距底座校准，装饰按轮廓或指定锚点校准。
 *
 * 需要与道路对齐的门架、尚未加载或无法分析的精灵图，回退到配置的偏移。
 */
export function getCalibratedAnchorFraction(
  buildingType: BuildingType,
  source: SpriteSourceResult,
  coords: SpriteCoords,
  sheetWidth: number,
  sheetHeight: number,
  activePack: SpritePack = getActiveSpritePack()
): CalibratedAnchorFraction | null {
  if (source.variantType !== 'extra' || source.extraSheetId?.startsWith('landmark-')) {
    const base = getBuildingCalibration(source.source, coords, buildingType === 'tree');
    if (!base) return null;
    return {
      fracX: base.anchorX / coords.sw,
      fracY: base.anchorY / coords.sh,
      footprintFraction: base.footprintWidth && base.footprintWidth / coords.sw,
      contentY: {
        top: Math.max(0, base.minY - 3),
        bottom: Math.min(coords.sh, base.maxY + 4),
      },
    };
  }
  if (!source.variant || !source.extraSheetId) return null;

  const sheet = activePack.extraSheets?.find((s) => s.id === source.extraSheetId);
  if (!sheet) return null;

  const cols = sheet.cols || 5;
  const rows = sheet.rows || 6;
  const cellW = Math.floor(sheetWidth / cols);
  const cellH = Math.floor(sheetHeight / rows);
  if (cellW <= 0 || cellH <= 0 || coords.sw <= 0 || coords.sh <= 0) return null;

  const crop = sheet.crops?.[buildingType];

  // 锚点用单元格坐标记录，这里换算到「实际绘制的裁剪矩形」（inset / crop 之后）内的比例
  const cellX = source.variant.col * cellW;
  const cellY = source.variant.row * cellH;

  // 手填覆盖优先：少数轮廓（如层叠花塔这类「宽口窄底」的盆器）像素启发式会误判落地点，
  // 用 definitions 里声明的单元格归一化锚点直接定位，不再走像素校准。
  const override = sheet.anchors?.[buildingType];
  const calibration = override ? {
    anchorX: override.x * cellW, anchorY: override.y * cellH, mode: 'manual',
  } : getCellCalibration(sheet.src, {
    cols,
    rows,
    row: source.variant.row,
    col: source.variant.col,
    insetRatio: sheet.insetRatio ?? 0,
    cropTop: crop?.top ?? 0,
    cropBottom: crop?.bottom ?? 0,
  });
  if (!calibration || calibration.mode === 'frame') return null;

  const fracX = (cellX + calibration.anchorX - coords.sx) / coords.sw;
  const fracY = (cellY + calibration.anchorY - coords.sy) / coords.sh;
  if (!Number.isFinite(fracX) || !Number.isFinite(fracY)) return null;
  return {
    fracX: Math.min(1, Math.max(0, fracX)),
    fracY: Math.min(1, Math.max(0, fracY)),
  };
}

// ============================================================================
// Combined Sprite Render Info
// ============================================================================

/**
 * Get complete sprite rendering information for a building.
 * Combines source selection, coordinate calculation, and positioning.
 */
export function getSpriteRenderInfo(
  buildingType: BuildingType,
  building: SpriteBuilding,
  tileX: number,
  tileY: number,
  screenX: number,
  screenY: number,
  sheetWidth: number,
  sheetHeight: number,
  options: {
    hasAdjacentRoad?: boolean;
    shouldFlipForRoad?: boolean;
    viewRotation?: ViewRotation;
    source?: SpriteSourceResult;
  } = {},
  activePack: SpritePack = getPackForBuilding(building)
): SpriteRenderInfo | null {
  const source = options.source ?? selectSpriteSource(buildingType, building, tileX, tileY, activePack);
  const coords = calculateSpriteCoords(buildingType, source, sheetWidth, sheetHeight, activePack);
  if (!coords || coords.sw <= 0 || coords.sh <= 0) return null;

  const { width, height } = getViewBuildingSize(buildingType, options.viewRotation ?? 0);
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  const centerX = screenX + w / 2 + (width - height) * w / 4;
  const centerY = screenY + (width + height) * h / 4;
  const anchor = getCalibratedAnchorFraction(buildingType, source, coords, sheetWidth, sheetHeight, activePack);
  // 只缩放有落地点的树，保持根部固定。花境和绿篱须等宽才能连续拼接。
  const treeScale = anchor && isLandscapeTree(buildingType)
    ? 0.94 + (groundSeed(tileX, tileY) >>> 28) * 0.008 : 1;
  const preferredWidth = w * 1.2 * calculateSpriteScale(buildingType, source, building, activePack) * treeScale;
  const destWidth = anchor?.footprintFraction
    ? Math.min(preferredWidth, (width + height) * w / 2 / anchor.footprintFraction)
    : preferredWidth;
  const scale = destWidth / coords.sw;
  let drawX: number;
  let drawY: number;
  if (anchor) {
    drawX = centerX - anchor.fracX * destWidth;
    drawY = centerY - anchor.fracY * coords.sh * scale;
    if (anchor.contentY) {
      // 去掉上下行串入的碎片，同时补偿目标位置，保持已校准的底座不动。
      const { top, bottom } = anchor.contentY;
      coords.sy += top;
      coords.sh = bottom - top;
      drawY += top * scale;
    }
  } else {
    // 门架、手调素材和无法读取像素的图集保留原来的偏移。
    const offsets = calculateSpriteOffsets(buildingType, source, building, activePack);
    const depth = width + height - 2;
    const destHeight = coords.sh * scale;
    const push = depth > 0 ? depth * h / 4 : destHeight * 0.15;
    drawX = centerX - destWidth / 2 + offsets.horizontal * w;
    drawY = screenY + (width + height) * h / 2 - destHeight + push + offsets.vertical * h;
  }
  // Determine flip - waterfront / decor assets should never be mirrored
  const isWaterfrontAsset = requiresWaterAdjacency(buildingType);
  const shouldRoadMirror = (() => {
    if (isWaterfrontAsset) return false;
    // 装饰素材保持原始朝向：镜像会让招牌文字反转、朝向语义颠倒
    if (source.variantType === 'extra') return false;
    
    if (options.hasAdjacentRoad) {
      return options.shouldFlipForRoad ?? false;
    }
    // Deterministic random mirroring for visual variety
    const mirrorSeed = (tileX * 47 + tileY * 83) % 100;
    return mirrorSeed < 50;
  })();
  
  const baseFlipped = building.flipped === true;
  const orientedMirror = getOrientedMirror(buildingType, building.orientation, options.viewRotation);
  const shouldFlip = orientedMirror !== undefined ? orientedMirror : (baseFlipped !== shouldRoadMirror);
  
  return {
    source,
    coords,
    positioning: {
      drawX,
      drawY,
      destWidth,
      destHeight: coords.sh * scale,
      centerX,
    },
    shouldFlip,
  };
}

/** 已解析的建筑精灵绘制指令：可复用于建筑层与行人遮挡擦除。 */
export interface BuildingSpriteDrawOp {
  image: CanvasImageSource;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  drawX: number;
  drawY: number;
  destWidth: number;
  destHeight: number;
  /** 非空时以该 x 为轴水平镜像 */
  flipCenterX: number | null;
}

/** 解析建筑当前应绘制的精灵及其位置（不含实际绘制）。 */
export function getBuildingSpriteDrawOp(
  building: SpriteBuilding,
  world: { x: number; y: number },
  screenX: number,
  screenY: number,
  pack: SpritePack,
  viewRotation: ViewRotation,
  road?: { hasAdjacentRoad: boolean; shouldFlipForRoad: boolean } | null,
): BuildingSpriteDrawOp | null {
  const source = selectSpriteSource(building.type, building, world.x, world.y, pack);
  const sheet = getOrLoadSprite(source.source);
  if (!sheet) return null;
  const info = getSpriteRenderInfo(
    building.type, building, world.x, world.y, screenX, screenY,
    sheet.width, sheet.height,
    { source, viewRotation, hasAdjacentRoad: road?.hasAdjacentRoad, shouldFlipForRoad: road?.shouldFlipForRoad },
    pack
  );
  if (!info) return null;

  const { sx, sy, sw, sh } = info.coords;
  const { drawX, drawY, destWidth, destHeight, centerX } = info.positioning;
  return {
    image: sheet,
    sx, sy, sw, sh,
    drawX, drawY, destWidth, destHeight,
    flipCenterX: info.shouldFlip ? centerX : null,
  };
}

/** 按已解析的绘制指令把建筑精灵画到目标上下文。 */
export function drawSpriteOp(ctx: CanvasRenderingContext2D, op: BuildingSpriteDrawOp): void {
  if (op.flipCenterX !== null) {
    ctx.save();
    ctx.translate(2 * op.flipCenterX, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(op.image, op.sx, op.sy, op.sw, op.sh, op.drawX, op.drawY, op.destWidth, op.destHeight);
  if (op.flipCenterX !== null) ctx.restore();
}

/** 正式绘制和放置预览共用世界坐标选图、占地定位及镜像。 */
export function drawBuildingSprite(
  ctx: CanvasRenderingContext2D,
  building: SpriteBuilding,
  world: { x: number; y: number },
  screenX: number,
  screenY: number,
  pack: SpritePack,
  viewRotation: ViewRotation,
  road?: { hasAdjacentRoad: boolean; shouldFlipForRoad: boolean } | null,
): boolean {
  const op = getBuildingSpriteDrawOp(building, world, screenX, screenY, pack, viewRotation, road);
  if (!op) return false;
  drawSpriteOp(ctx, op);
  return true;
}
