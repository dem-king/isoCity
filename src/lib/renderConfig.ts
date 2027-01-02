// Building thumbnails and the atlas cells shared by 3D model selection.
import { DECOR_DEFINITION_LIST, DECOR_SHEETS, type DecorSheetId } from '@/games/isocity/types/decorations';
import { LANDMARK_DEFINITION_LIST, LANDMARK_SHEETS, type LandmarkSheetId } from '@/games/isocity/types/landmarks';

// ============================================================================
// SPRITE PACK TYPE DEFINITION
// ============================================================================
// Each sprite pack contains all the configuration needed for a specific
// sprite sheet image, including layout and building mappings.
// ============================================================================
export interface SpritePack {
  // Unique identifier for this sprite pack
  id: string;
  // Display name for the UI
  name: string;
  // Path to the sprite sheet image
  src: string;
  // Path to the dense variants sprite sheet (alternative sprites for high-density buildings)
  denseSrc?: string;
  // Dense variant definitions: maps building type to available variants in the dense sheet
  // Each variant specifies row and column (0-indexed) in the dense sprite sheet
  denseVariants?: Record<string, { row: number; col: number }[]>;
  // Path to the modern variants sprite sheet (alternative sprites for modern-style high-density buildings)
  modernSrc?: string;
  // Modern variant definitions: maps building type to available variants in the modern sheet
  // Each variant specifies row and column (0-indexed) in the modern sprite sheet
  modernVariants?: Record<string, { row: number; col: number }[]>;
  // Path to the parks sprite sheet (separate sheet for park/recreation buildings)
  parksSrc?: string;
  // Parks layout configuration (columns and rows for the parks sheet)
  parksCols?: number;
  parksRows?: number;
  // Parks buildings: maps building type to position in parks sprite sheet
  // Each entry specifies the row and column (0-indexed) in the parks sprite sheet
  parksBuildings?: Record<string, { row: number; col: number }>;
  // Number of columns in the sprite sheet
  cols: number;
  // Number of rows in the sprite sheet
  rows: number;
  // Layout order: 'row' = left-to-right then top-to-bottom
  layout: 'row' | 'column';
  // The order of sprites in the sprite sheet (maps to grid positions)
  spriteOrder: readonly string[];
  /** 主图逐行纵向像素范围 [起点, 终点)，末行终点为原图高度。 */
  mainRowBounds?: readonly (readonly [number, number])[];
  /** 同位置不是对应建筑时，整套渲染逻辑沿用原版。 */
  fallbackTypes?: readonly string[];
  // Path to the farms sprite sheet (separate sheet for farm/agricultural buildings)
  farmsSrc?: string;
  // Farms layout configuration (columns and rows for the farms sheet)
  farmsCols?: number;
  farmsRows?: number;
  // Farms variants: maps building type to available variants in the farms sheet
  // Each variant specifies row and column (0-indexed) in the farms sprite sheet
  farmsVariants?: Record<string, { row: number; col: number }[]>;
  // Path to the shops sprite sheet (alternate variants for shop buildings)
  shopsSrc?: string;
  // Shops layout configuration (columns and rows for the shops sheet)
  shopsCols?: number;
  shopsRows?: number;
  // Shops variants: maps building type to available variants in the shops sheet
  // Each variant specifies row and column (0-indexed) in the shops sprite sheet
  shopsVariants?: Record<string, { row: number; col: number }[]>;
  // Path to the stations sprite sheet (rail station variants)
  stationsSrc?: string;
  // Stations layout configuration (columns and rows for the stations sheet)
  stationsCols?: number;
  stationsRows?: number;
  // Stations variants: maps building type to available variants in the stations sheet
  // Each variant specifies row and column (0-indexed) in the stations sprite sheet
  stationsVariants?: Record<string, { row: number; col: number }[]>;
  // Path to the services sprite sheet (for service buildings with level variants)
  servicesSrc?: string;
  // Services layout configuration (columns and rows for the services sheet)
  servicesCols?: number;
  servicesRows?: number;
  // Services variants: maps building type to available level variants in the services sheet
  // Each variant specifies row and column (0-indexed) in the services sprite sheet
  servicesVariants?: Record<string, { row: number; col: number }[]>;
  // Path to the infrastructure sprite sheet (water/power/waste management buildings with level variants)
  infrastructureSrc?: string;
  // Infrastructure layout configuration (columns and rows for the infrastructure sheet)
  infrastructureCols?: number;
  infrastructureRows?: number;
  // Infrastructure variants: maps building type to available level variants in the infrastructure sheet
  // Each variant specifies row and column (0-indexed) in the infrastructure sprite sheet
  infrastructureVariants?: Record<string, { row: number; col: number }[]>;
  // Path to the mansions sprite sheet (alternate mansion variants)
  mansionsSrc?: string;
  // Mansions layout configuration (columns and rows for the mansions sheet)
  mansionsCols?: number;
  mansionsRows?: number;
  // 每行内容在素材里的精确纵向裁剪框（像素，以 2048px 高的原始素材为基准）。
  // 该图集行距并不均匀，按 rows 均分会削掉底座或带进上一行的残片，
  // 因此按行给出实测的 { y, h }；渲染时按实际素材高度等比换算。
  mansionsRowBounds?: { y: number; h: number }[];
  // Mansions variants: maps building type to available variants in the mansions sheet
  // Each variant specifies row and column (0-indexed) in the mansions sprite sheet
  mansionsVariants?: Record<string, { row: number; col: number }[]>;
  // Maps building types to sprite keys in spriteOrder
  buildingToSprite: Record<string, string>;
  // 通用附加精灵表（如装饰元素），按建筑类型映射到单元格
  extraSheets?: ExtraSpriteSheet[];
}

/** 通用附加精灵表配置：一个单元格对应一种可放置类型 */
export interface ExtraSpriteSheet {
  id: string;
  src: string;
  cols: number;
  rows: number;
  /** 单元格四周内缩比例（裁掉精灵图网格线） */
  insetRatio?: number;
  /** 建筑类型 -> 单元格（0 起始） */
  buildings: Record<string, { row: number; col: number }>;
  /** 建筑类型 -> 单元格上下裁剪比例（裁掉相邻行溢出的碎片） */
  crops?: Record<string, { top?: number; bottom?: number }>;
}

// 根据装饰目录生成附加精灵表
function buildDecorExtraSheets(): ExtraSpriteSheet[] {
  return (Object.keys(DECOR_SHEETS) as DecorSheetId[]).map((sheetId) => {
    const sheet = DECOR_SHEETS[sheetId];
    // 程序化绘制的装饰（围栏/围墙）没有精灵表单元格，跳过
    const definitions = DECOR_DEFINITION_LIST.filter(
      (definition) => definition.sheet === sheetId && definition.row !== undefined && definition.col !== undefined
    );
    const buildings: Record<string, { row: number; col: number }> = {};
    const crops: Record<string, { top?: number; bottom?: number }> = {};

    for (const definition of definitions) {
      buildings[definition.type] = { row: definition.row!, col: definition.col! };
      if (definition.cropTop !== undefined || definition.cropBottom !== undefined) {
        crops[definition.type] = { top: definition.cropTop, bottom: definition.cropBottom };
      }
    }

    return {
      id: `decor-${sheetId}`,
      src: sheet.src,
      cols: sheet.cols,
      rows: sheet.rows,
      insetRatio: sheet.insetRatio,
      buildings,
      crops,
    };
  });
}

const DECOR_EXTRA_SHEETS: ExtraSpriteSheet[] = buildDecorExtraSheets();

// 特色建筑和地标按实测行边界裁剪，避免带入相邻建筑的屋顶或底座。
function buildLandmarkExtraSheets(): ExtraSpriteSheet[] {
  return (Object.keys(LANDMARK_SHEETS) as LandmarkSheetId[]).map((sheetId) => {
    const sheet = LANDMARK_SHEETS[sheetId];
    const definitions = LANDMARK_DEFINITION_LIST.filter((definition) => definition.sheet === sheetId);
    const buildings: Record<string, { row: number; col: number }> = {};
    const crops: Record<string, { top: number; bottom: number }> = {};

    for (const definition of definitions) {
      buildings[definition.type] = { row: definition.row, col: definition.col };
      if (sheet.rowEdges) {
        const row = definition.row;
        const cellH = Math.floor(2048 / sheet.rows);
        crops[definition.type] = {
          top: (sheet.rowEdges[row] - row * cellH) / cellH,
          bottom: ((row + 1) * cellH - sheet.rowEdges[row + 1]) / cellH,
        };
      }
    }

    return {
      id: `landmark-${sheetId}`,
      src: sheet.src,
      cols: sheet.cols,
      rows: sheet.rows,
      buildings,
      crops,
    };
  });
}

const LANDMARK_EXTRA_SHEETS: ExtraSpriteSheet[] = buildLandmarkExtraSheets();

/**
 * 公园大门专用图集（单格 1024×1024，已抠好的透明底，不走红底过滤）：
 * 三格宽的整体画作——中间一格是跨路牌坊门洞，左右各一格是花坛/绿篱/景观灯装饰。
 */
export const PARK_GATE_SPRITE_SRC = '/assets/city/park_gate.png';

const PARK_GATE_EXTRA_SHEET: ExtraSpriteSheet = {
  id: 'park-gate',
  src: PARK_GATE_SPRITE_SRC,
  cols: 1,
  rows: 1,
  buildings: { park_gate: { row: 0, col: 0 } },
};

// ============================================================================
// SPRITE PACK: SPRITES4 (Default)
// ============================================================================
const SPRITE_PACK_SPRITES4: SpritePack = {
  id: 'sprites4',
  name: '原版',
  src: '/assets/sprites_red_water_new.png',
  denseSrc: LANDMARK_SHEETS.dense.src,
  denseVariants: {
    // Residential high density (apartment_high) - Row 1, columns 2, 3, 4 (0-indexed: 1, 2, 3)
    apartment_high: [
      { row: 0, col: 1 },
      { row: 0, col: 2 },
      { row: 0, col: 3 },
    ],
    // Office low density - Row 4, columns 1, 2, 4 (0-indexed: row 3, cols 0, 1, 3)
    office_low: [
      { row: 3, col: 0 },
      { row: 3, col: 1 },
      { row: 3, col: 3 },
    ],
    // Office high density - Row 3 columns 1-3, Row 2 column 1 (0-indexed: row 2 cols 0-2, row 1 col 0)
    office_high: [
      { row: 1, col: 0 },
      { row: 2, col: 0 },
      { row: 2, col: 1 },
      { row: 2, col: 2 },
    ],
    // Commercial high density (mall) - Row 2 col 5, Row 3 cols 4-5, Row 4 most columns (0-indexed: row 1 col 4, row 2 cols 3-4, row 3 except col 3)
    mall: [
      { row: 1, col: 4 },
      { row: 2, col: 3 },
      { row: 2, col: 4 },
      { row: 3, col: 0 },
      { row: 3, col: 1 },
      { row: 3, col: 2 },
      { row: 3, col: 4 },
    ],
    // Industrial high density (factory_large) - Row 5, columns 1, 3, 5 (0-indexed: row 4, cols 0, 2, 4)
    factory_large: [
      { row: 4, col: 0 },
      { row: 4, col: 2 },
      { row: 4, col: 4 },
    ],
  },
  cols: 5,
  rows: 6,
  layout: 'row',
  spriteOrder: [
    // Row 0 (indices 0-4, 5 columns)
    'residential',
    'commercial',
    'industrial',
    'fire_station',
    'hospital',
    // Row 1 (indices 5-9, 5 columns)
    'park',
    'park_large',
    'tennis',
    'police_station',
    'school',
    // Row 2 (indices 10-14, 5 columns)
    'university',
    'water_tower',
    'power_plant',
    'stadium',
    'space_program',
    // Row 3 (indices 15-19, 5 columns)
    'tree',
    'house_medium',
    'mansion',
    'house_small',
    'shop_medium',
    // Row 4 (indices 20-24, 5 columns)
    'shop_small',
    'warehouse',
    'factory_small',
    'factory_medium',
    'factory_large',
    // Row 5 (indices 25-29, 5 columns)
    'airport',
    'subway_station',
    'city_hall',
    'museum',
    'amusement_park',
  ] as const,
  // Modern sprite sheet configuration (same layout as dense: 5 cols, 6 rows)
  modernSrc: LANDMARK_SHEETS.modern.src,
  modernVariants: {
    // High density residential (apartment_high) - Row 1, columns 1-2 (0-indexed: row 0, cols 0-1)
    apartment_high: [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ],
    // High density commercial (mall) - Row 3 col 1, Row 4 cols 1, 4, 5 (0-indexed: row 2 col 0, row 3 cols 0, 3, 4)
    mall: [
      { row: 2, col: 0 },
      { row: 3, col: 0 },
      { row: 3, col: 3 },
      { row: 3, col: 4 },
    ],
  },
  parksSrc: LANDMARK_SHEETS.parks.src,
  parksCols: 5,
  parksRows: 6,
  parksBuildings: {
    // Row 0: tennis_court(skip), basketball_courts, playground_small, playground_large, baseball_field_small
    basketball_courts: { row: 0, col: 1 },
    playground_small: { row: 0, col: 2 },
    playground_large: { row: 0, col: 3 },
    baseball_field_small: { row: 0, col: 4 },
    // Row 1: soccer_field_small, football_field, baseball_stadium, community_center, office_building_small
    soccer_field_small: { row: 1, col: 0 },
    football_field: { row: 1, col: 1 },
    baseball_stadium: { row: 1, col: 2 },
    community_center: { row: 1, col: 3 },
    office_building_small: { row: 1, col: 4 },
    // Row 2: swimming_pool, skate_park, mini_golf_course, bleachers_field, go_kart_track
    swimming_pool: { row: 2, col: 0 },
    skate_park: { row: 2, col: 1 },
    mini_golf_course: { row: 2, col: 2 },
    bleachers_field: { row: 2, col: 3 },
    go_kart_track: { row: 2, col: 4 },
    // Row 3: amphitheater, greenhouse_garden, animal_pens_farm, cabin_house, campground
    amphitheater: { row: 3, col: 0 },
    greenhouse_garden: { row: 3, col: 1 },
    animal_pens_farm: { row: 3, col: 2 },
    cabin_house: { row: 3, col: 3 },
    campground: { row: 3, col: 4 },
    // Row 4: marina_docks_small, pier_large, beach_tile(skip), pier_broken(skip), roller_coaster_small
    marina_docks_small: { row: 4, col: 0 },
    pier_large: { row: 4, col: 1 },
    roller_coaster_small: { row: 4, col: 4 },
    // Row 5: community_garden, pond_park, (park_gate 已改用专用图集), mountain_lodge, mountain_trailhead
    community_garden: { row: 5, col: 0 },
    pond_park: { row: 5, col: 1 },
    mountain_lodge: { row: 5, col: 3 },
    mountain_trailhead: { row: 5, col: 4 },
  },
  // Farms sprite sheet configuration (variants for low-density industrial)
  farmsSrc: LANDMARK_SHEETS.farm.src,
  farmsCols: 5,
  farmsRows: 6,
  farmsVariants: {
    // Farm sprites for 1x1 low-density industrial (factory_small only)
    // Excluding rows 2, 3, 4 which have clipping issues (assets bleed from row above)
    factory_small: [
      // Row 0 (top row - no clipping possible)
      { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 0, col: 3 }, { row: 0, col: 4 },
      // Row 1 (verified OK)
      { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 1, col: 2 }, { row: 1, col: 3 }, { row: 1, col: 4 },
      // Row 5 (bottom row)
      { row: 5, col: 0 }, { row: 5, col: 1 }, { row: 5, col: 2 }, { row: 5, col: 3 }, { row: 5, col: 4 },
    ],
  },
  // Shops sprite sheet configuration (variants for shop_small and shop_medium)
  shopsSrc: LANDMARK_SHEETS.shops.src,
  shopsCols: 5,
  shopsRows: 6,
  shopsVariants: {
    // Shop sprites for 1x1 low-density commercial (shop_small and shop_medium)
    // Available rows: 0, 1 (except col 0), 3 (except col 3), 4, 5 (except col 4)
    shop_small: [
      // Row 0 (entire row)
      { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 0, col: 3 }, { row: 0, col: 4 },
      // Row 1 (except col 0)
      { row: 1, col: 1 }, { row: 1, col: 2 }, { row: 1, col: 3 }, { row: 1, col: 4 },
      // Row 3 (except col 3)
      { row: 3, col: 0 }, { row: 3, col: 1 },
    ],
    shop_medium: [
      // Row 3 (except col 3) - continued
      { row: 3, col: 2 }, { row: 3, col: 4 },
      // Row 4 (entire row)
      { row: 4, col: 0 }, { row: 4, col: 1 }, { row: 4, col: 2 }, { row: 4, col: 3 }, { row: 4, col: 4 },
      // Row 5 (except cols 1, 3, and 4)
      { row: 5, col: 0 }, { row: 5, col: 2 },
    ],
  },
  // Stations sprite sheet configuration (rail station variants)
  stationsSrc: '/assets/sprites_red_water_new_stations.png',
  stationsCols: 5,
  stationsRows: 6,
  stationsVariants: {
    // Rail station sprites (2x2 buildings)；整张 5x6 表 30 格全部启用，
    // 运行时按 tile 坐标确定性挑选，绘制端对 row 2/3/4 有逐行 bleeding 补偿。
    rail_station: [
      // Row 0: 大型玻璃穹顶/古典总站
      { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 0, col: 3 }, { row: 0, col: 4 },
      // Row 1: 中小型站房（含乡村木站）
      { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 1, col: 2 }, { row: 1, col: 3 }, { row: 1, col: 4 },
      // Row 2: 现代拱顶/红砖车站
      { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 2 }, { row: 2, col: 3 }, { row: 2, col: 4 },
      // Row 3: 站房与站前广场
      { row: 3, col: 0 }, { row: 3, col: 1 }, { row: 3, col: 2 }, { row: 3, col: 3 }, { row: 3, col: 4 },
      // Row 4: 古典/砖砌车站
      { row: 4, col: 0 }, { row: 4, col: 1 }, { row: 4, col: 2 }, { row: 4, col: 3 }, { row: 4, col: 4 },
      // Row 5: 尽头式站台/货站
      { row: 5, col: 0 }, { row: 5, col: 1 }, { row: 5, col: 2 }, { row: 5, col: 3 }, { row: 5, col: 4 },
    ],
  },
  // Services sprite sheet configuration (service buildings with level progression)
  servicesSrc: '/assets/sprites_red_water_new_services.png',
  servicesCols: 5,
  servicesRows: 6,
  servicesVariants: {
    // Police Station levels - Row 0, columns 1-5 (0-indexed: row 0, cols 0-4)
    police_station: [
      { row: 0, col: 0 }, // Level 1
      { row: 0, col: 1 }, // Level 2
      { row: 0, col: 2 }, // Level 3
      { row: 0, col: 3 }, // Level 4
      { row: 0, col: 4 }, // Level 5
    ],
    // Fire Station levels - Row 1, columns 1-5 (0-indexed: row 1, cols 0-4)
    fire_station: [
      { row: 1, col: 0 }, // Level 1
      { row: 1, col: 1 }, // Level 2
      { row: 1, col: 2 }, // Level 3
      { row: 1, col: 3 }, // Level 4
      { row: 1, col: 4 }, // Level 5
    ],
    // Hospital levels - Row 2, columns 1-5 (0-indexed: row 2, cols 0-4)
    hospital: [
      { row: 2, col: 0 }, // Level 1
      { row: 2, col: 1 }, // Level 2
      { row: 2, col: 2 }, // Level 3
      { row: 2, col: 3 }, // Level 4
      { row: 2, col: 4 }, // Level 5
    ],
    // School levels - Row 3, columns 1-5 (0-indexed: row 3, cols 0-4)
    school: [
      { row: 3, col: 0 }, // Level 1
      { row: 3, col: 1 }, // Level 2
      { row: 3, col: 2 }, // Level 3
      { row: 3, col: 3 }, // Level 4
      { row: 3, col: 4 }, // Level 5
    ],
    // University levels - Row 4, columns 1-5 (0-indexed: row 4, cols 0-4)
    university: [
      { row: 4, col: 0 }, // Level 1
      { row: 4, col: 1 }, // Level 2
      { row: 4, col: 2 }, // Level 3
      { row: 4, col: 3 }, // Level 4
      { row: 4, col: 4 }, // Level 5
    ],
    // Infrastructure levels - Row 5 (0-indexed: row 5)
    // Water Tower and Power Plant variants
    power_plant: [
      { row: 5, col: 0 }, // Level 1
      { row: 5, col: 1 }, // Level 1
      { row: 5, col: 2 }, // Level 2
      { row: 5, col: 3 }, // Level 3
      { row: 5, col: 4 }, // Level 4
    ],
  },
  // Infrastructure sprite sheet configuration (utility buildings with level progression)
  infrastructureSrc: '/assets/sprites_red_water_new_services-2.png',
  infrastructureCols: 5,
  infrastructureRows: 6,
  infrastructureVariants: {
    // Water Tower levels - Row 1, columns 1-5 (0-indexed: row 0, cols 0-4)
    water_tower: [
      { row: 0, col: 0 }, // Level 1
      { row: 0, col: 1 }, // Level 2
      { row: 0, col: 2 }, // Level 3
      { row: 0, col: 3 }, // Level 4
      { row: 0, col: 4 }, // Level 5
    ],
    // Row 1: research / data / energy
    satellite_station: [{ row: 1, col: 0 }],
    research_lab: [{ row: 1, col: 1 }],
    data_center: [{ row: 1, col: 2 }],
    nuclear_plant: [{ row: 1, col: 3 }],
    future_city: [{ row: 1, col: 4 }],
    // Row 2: recycling / logistics / industry
    recycling_center: [{ row: 2, col: 0 }],
    logistics_center: [{ row: 2, col: 1 }],
    industrial_complex: [{ row: 2, col: 2 }],
    chemical_plant: [{ row: 2, col: 3 }],
    eco_factory: [{ row: 2, col: 4 }],
    // Row 3: water / environment
    sewage_treatment: [{ row: 3, col: 0 }],
    water_treatment: [{ row: 3, col: 1 }],
    water_recycling: [{ row: 3, col: 2 }],
    green_energy_plant: [{ row: 3, col: 3 }],
    desalination_plant: [{ row: 3, col: 4 }],
    // Row 4: military / sci-fi
    military_base: [{ row: 4, col: 0 }],
    army_barracks: [{ row: 4, col: 1 }],
    tank_factory: [{ row: 4, col: 2 }],
    military_airport: [{ row: 4, col: 3 }],
    shield_dome: [{ row: 4, col: 4 }],
    // Row 5: civic / industrial / tech
    prison: [{ row: 5, col: 0 }],
    heavy_factory: [{ row: 5, col: 1 }],
    construction_site: [{ row: 5, col: 2 }],
    aircraft_hangar: [{ row: 5, col: 3 }],
    high_tech_complex: [{ row: 5, col: 4 }],
  },
  // Mansions sprite sheet: 30 alternate mansion designs laid out 5 cols × 6 rows
  mansionsSrc: '/assets/mansion_alternates.png',
  mansionsCols: 5,
  mansionsRows: 6,
  // 逐行实测的内容范围（2048px 高素材基准）。原图行距不等（349/349/341/331/332），
  // 曾按 7 行均分裁剪导致除第 0 行外的豪宅都被横切成"只剩屋顶"的半截房。
  mansionsRowBounds: [
    { y: 28, h: 325 },   // row 0 内容 28–352
    { y: 379, h: 323 },  // row 1 内容 379–701
    { y: 722, h: 327 },  // row 2 内容 722–1048
    { y: 1079, h: 304 }, // row 3 内容 1079–1382
    { y: 1401, h: 317 }, // row 4 内容 1401–1717
    { y: 1740, h: 308 }, // row 5 内容 1740–2047
  ],
  mansionsVariants: {
    // 全部 30 套豪宅设计（5 列 × 6 行）。
    mansion: [
      { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 0, col: 3 }, { row: 0, col: 4 },
      { row: 1, col: 0 }, { row: 1, col: 1 }, { row: 1, col: 2 }, { row: 1, col: 3 }, { row: 1, col: 4 },
      { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 2 }, { row: 2, col: 3 }, { row: 2, col: 4 },
      { row: 3, col: 0 }, { row: 3, col: 1 }, { row: 3, col: 2 }, { row: 3, col: 3 }, { row: 3, col: 4 },
      { row: 4, col: 0 }, { row: 4, col: 1 }, { row: 4, col: 2 }, { row: 4, col: 3 }, { row: 4, col: 4 },
      { row: 5, col: 0 }, { row: 5, col: 1 }, { row: 5, col: 2 }, { row: 5, col: 3 }, { row: 5, col: 4 },
    ],
  },
  buildingToSprite: {
    house_small: 'house_small',
    house_medium: 'house_medium',
    mansion: 'mansion',
    apartment_low: 'residential',
    apartment_high: 'residential',
    shop_small: 'shop_small',
    shop_medium: 'shop_medium',
    office_low: 'commercial',
    office_high: 'commercial',
    mall: 'commercial',
    factory_small: 'factory_small',
    factory_medium: 'factory_medium',
    factory_large: 'factory_large',
    warehouse: 'warehouse',
    police_station: 'police_station',
    fire_station: 'fire_station',
    hospital: 'hospital',
    school: 'school',
    university: 'university',
    park: 'park',
    park_large: 'park_large',
    tennis: 'tennis',
    power_plant: 'power_plant',
    water_tower: 'water_tower',
    stadium: 'stadium',
    museum: 'museum',
    airport: 'airport',
    space_program: 'space_program',
    tree: 'tree',
    water: 'water',
    subway_station: 'subway_station',
    // rail_station uses stationsVariants from the stations sprite sheet
    city_hall: 'city_hall',
    amusement_park: 'amusement_park',
  },
  // 装饰元素（水景 / 街道家具 / 景观树木 / 摊位）+ 摩天楼/地标附加图集 + 公园大门专用图集
  extraSheets: [...DECOR_EXTRA_SHEETS, ...LANDMARK_EXTRA_SHEETS, PARK_GATE_EXTRA_SHEET],
};

// ============================================================================
// SPRITE PACK: SPRITES4 HARRY POTTER (Harry Potter themed variant)
// ============================================================================
// Same layout and configuration as SPRITES4, but with Harry Potter themed artwork
const SPRITE_PACK_SPRITES4_HARRY: SpritePack = {
  ...SPRITE_PACK_SPRITES4,
  id: 'sprites4-harry',
  name: '魔法学院',
  src: '/assets/sprites_red_water_new_harry.png',
};

// ============================================================================
// SPRITE PACK: SPRITES4 CHINA (Chinese themed variant)
// ============================================================================
// Same layout and configuration as SPRITES4, but with Chinese themed artwork
const SPRITE_PACK_SPRITES4_CHINA: SpritePack = {
  ...SPRITE_PACK_SPRITES4,
  id: 'sprites4-china',
  name: '中国风',
  src: '/assets/sprites_red_water_new_china.png',
};

// ============================================================================
// SPRITE PACKS: ERA THEMES
// ============================================================================
// The `sprites4-` id prefix keeps the row-overlap crop compensation active.
// ============================================================================
const SPRITE_PACK_ERA_CLASSICS: SpritePack = {
  ...SPRITE_PACK_SPRITES4,
  id: 'sprites4-classics',
  name: '古典时代',
  src: '/assets/ages/classics.png',
};

const SPRITE_PACK_ERA_ENLIGHTENMENT: SpritePack = {
  ...SPRITE_PACK_SPRITES4,
  id: 'sprites4-enlightenment',
  name: '启蒙时代',
  src: '/assets/ages/enlightenment.png',
};

const SPRITE_PACK_ERA_INDUSTRIAL: SpritePack = {
  ...SPRITE_PACK_SPRITES4,
  id: 'sprites4-industrial',
  name: '工业时代',
  src: '/assets/ages/industrial.png',
};

const SPRITE_PACK_ERA_MEDEIVAL: SpritePack = {
  ...SPRITE_PACK_SPRITES4,
  id: 'sprites4-medeival',
  name: '中世纪',
  src: '/assets/ages/medeival.png',
};

export const HD_BUILDINGS_SRC = '/assets/hd_buildings.png';

const SPRITE_PACK_HD: SpritePack = {
  ...SPRITE_PACK_SPRITES4,
  id: 'hd-buildings',
  name: '精致小镇',
  src: HD_BUILDINGS_SRC,
  // 2045×2046 透明底，第四、五行之间有三个孤立的底座碎片。
  mainRowBounds: [[0, 341], [341, 682], [682, 992], [1023, 1350], [1379, 1705], [1705, 2046]],
};

const modernRows = LANDMARK_SHEETS.modern.rowEdges;
const SPRITE_PACK_FUTURE: SpritePack = {
  ...SPRITE_PACK_SPRITES4,
  id: 'future-city',
  name: '未来都市',
  src: LANDMARK_SHEETS.modern.src,
  // 2048×2048 红底，首行双塔和第三行场馆的底座均超出六等分行界。
  mainRowBounds: modernRows?.slice(1).map((end, row) => [modernRows[row], end]),
  // 这两格分别是扭曲高塔和商业综合体。
  fallbackTypes: ['water_tower', 'tree'],
};

// ============================================================================
// SPRITE PACKS REGISTRY
// ============================================================================
// Add new sprite packs here. Each pack can have completely different
// sprite arrangements.
// ============================================================================
export const SPRITE_PACKS: SpritePack[] = [
  SPRITE_PACK_SPRITES4,
  SPRITE_PACK_SPRITES4_HARRY,
  SPRITE_PACK_SPRITES4_CHINA,
  SPRITE_PACK_ERA_CLASSICS,
  SPRITE_PACK_ERA_ENLIGHTENMENT,
  SPRITE_PACK_ERA_INDUSTRIAL,
  SPRITE_PACK_ERA_MEDEIVAL,
  // 分享码使用风格下标，新风格只能追加。各主题通过展开原版继承装饰与地标图集。
  SPRITE_PACK_HD,
  SPRITE_PACK_FUTURE,
];

export function resolveBuildingArtPack(pack: SpritePack, type: string): SpritePack {
  return pack.fallbackTypes?.includes(type) ? SPRITE_PACK_SPRITES4 : pack;
}

// Default sprite pack ID
export const DEFAULT_SPRITE_PACK_ID = 'sprites4';

// ============================================================================
// BUILDING STYLES (per-building artwork style)
// ============================================================================
// 不再用全局主题切换整城美术；每一栋建筑通过 Building.style 记录自己的风格 id。
// 缺省（undefined）即原版风格。所有风格共用同一套 5x6 主表布局。
// ============================================================================
export const BUILDING_STYLES: SpritePack[] = SPRITE_PACKS;
export const DEFAULT_BUILDING_STYLE_ID = DEFAULT_SPRITE_PACK_ID;
export const BUILDING_STYLE_IDS: string[] = SPRITE_PACKS.map((pack) => pack.id);

// 主表里存在的建筑类型，个别主题缺少的外观由 resolveBuildingArtPack 回退到原版。
const STYLEABLE_BUILDING_TYPES = new Set(Object.keys(SPRITE_PACK_SPRITES4.buildingToSprite));

/** 该建筑类型是否拥有多风格外观（主表上的建筑；水面等特殊元素除外） */
export function supportsBuildingStyle(buildingType: string): boolean {
  return buildingType !== 'water' && STYLEABLE_BUILDING_TYPES.has(buildingType);
}

/** 归一化风格 id：原版/非法值统一返回 undefined（存档里缺省即原版） */
export function normalizeBuildingStyleId(styleId?: string | null): string | undefined {
  if (!styleId || styleId === DEFAULT_BUILDING_STYLE_ID) return undefined;
  return SPRITE_PACKS.some((pack) => pack.id === styleId) ? styleId : undefined;
}

/** 按风格 id 取风格包（缺省/非法值回落原版） */
export function getBuildingStylePack(styleId?: string | null): SpritePack {
  if (!styleId) return SPRITE_PACKS[0];
  return SPRITE_PACKS.find((pack) => pack.id === styleId) || SPRITE_PACKS[0];
}

/** 取原版风格包（作为“是否覆盖了专用图集”的比较基准） */
export function getDefaultBuildingStylePack(): SpritePack {
  return SPRITE_PACKS[0];
}

/** 取某栋建筑应使用的风格包 */
export function getPackForBuilding(building?: { style?: string } | null): SpritePack {
  return getBuildingStylePack(building?.style);
}

// Get the sprite sheet coordinates for a building type
export function getSpriteCoords(
  buildingType: string,
  spriteSheetWidth: number,
  spriteSheetHeight: number,
  pack?: SpritePack
): { sx: number; sy: number; sw: number; sh: number } | null {
  const activePack = resolveBuildingArtPack(pack ?? getDefaultBuildingStylePack(), buildingType);
  
  // First, map building type to sprite key
  const spriteKey = activePack.buildingToSprite[buildingType];
  if (!spriteKey) return null;
  
  // Find index in sprite order
  const index = activePack.spriteOrder.indexOf(spriteKey);
  if (index === -1) return null;
  
  // Calculate tile dimensions
  const tileWidth = Math.floor(spriteSheetWidth / activePack.cols);
  const tileHeight = Math.floor(spriteSheetHeight / activePack.rows);
  
  let col: number;
  let row: number;
  
  if (activePack.layout === 'column') {
    col = Math.floor(index / activePack.rows);
    row = index % activePack.rows;
  } else {
    col = index % activePack.cols;
    row = Math.floor(index / activePack.cols);
  }
  
  const bounds = activePack.mainRowBounds;
  if (bounds?.[row]) {
    const scale = spriteSheetHeight / bounds[bounds.length - 1][1];
    const sy = Math.round(bounds[row][0] * scale);
    return { sx: col * tileWidth, sy, sw: tileWidth, sh: Math.round(bounds[row][1] * scale) - sy };
  }

  // Special handling for sprites4-based packs: rows 1-4 include content from rows above, shift source Y down
  // This applies to sprites4 and all its themed variants (harry, china, etc.)
  const isSprites4Based = activePack.id.startsWith('sprites4');
  let sy = row * tileHeight;
  if (isSprites4Based && row > 0 && row <= 4) {
    if (row <= 2) {
      // Rows 1-2: small cumulative shift
      const overlapAmount = tileHeight * 0.1;
      sy += overlapAmount * row;
    } else if (row === 3) {
      // Row 3: minimal shift to avoid picking up content from rows above
      sy += tileHeight * 0.1;
    } else if (row === 4) {
      // Row 4: small shift to avoid picking up house_medium from row 3
      sy += tileHeight * 0.05;
    }
  }
  // Row 5: no shift to avoid cross-contamination
  
  // Special handling for sprites4-based packs: adjust source height for certain sprites
  let sh = tileHeight;
  if (isSprites4Based) {
    if (spriteKey === 'residential' || spriteKey === 'commercial') {
      sh = tileHeight * 1.1; // Add 10% more height at bottom
    }
    if (spriteKey === 'space_program') {
      sh = tileHeight * 0.92; // Crop 8% off the bottom
    }
  }
  
  return {
    sx: col * tileWidth,
    sy: sy,
    sw: tileWidth,
    sh: sh,
  };
}
