import type { BuildingType, Tile } from '@/types/game';
import { parcelSizes } from '@/games/isocity/types/sports';
import { DECOR_DEFINITION_LIST } from '@/games/isocity/types/decorations';
import { LANDMARK_BUILDING_SIZES } from '@/games/isocity/types/landmarks';

// Building sizes for multi-tile buildings (width x height)
const BUILDING_SIZES: Partial<Record<BuildingType, { width: number; height: number }>> = {
  power_plant: { width: 2, height: 2 },
  hospital: { width: 2, height: 2 },
  museum: { width: 3, height: 3 },
  park_large: { width: 3, height: 3 },
  mansion: { width: 2, height: 2 },
  apartment_low: { width: 2, height: 2 },
  apartment_high: { width: 2, height: 2 },
  office_low: { width: 2, height: 2 },
  office_high: { width: 2, height: 2 },
  mall: { width: 3, height: 3 },
  // Industrial buildings - small is 1x1, medium is 2x2, large is 3x3
  factory_medium: { width: 2, height: 2 },
  factory_large: { width: 3, height: 3 },
  warehouse: { width: 2, height: 2 },
  city_hall: { width: 2, height: 2 },
  // Parks (new sprite sheet)
  playground_large: { width: 2, height: 2 },
  amphitheater: { width: 2, height: 2 },
  greenhouse_garden: { width: 2, height: 2 },
  marina_docks_small: { width: 2, height: 2 },
  mountain_lodge: { width: 2, height: 2 },
  mountain_trailhead: { width: 3, height: 3 },
  // Services-2 sheet buildings with 2x2 footprints
  future_city: { width: 2, height: 2 },
  industrial_complex: { width: 2, height: 2 },
  chemical_plant: { width: 2, height: 2 },
  eco_factory: { width: 2, height: 2 },
  shield_dome: { width: 2, height: 2 },
  high_tech_complex: { width: 2, height: 2 },
  // 装饰元素中的多格类型（如 2x2 音乐喷泉）
  ...Object.fromEntries(
    DECOR_DEFINITION_LIST
      .filter((definition) => definition.size > 1)
      .map((definition) => [definition.type, { width: definition.size, height: definition.size }])
  ) as Partial<Record<BuildingType, { width: number; height: number }>>,
  // 摩天大楼、地标、农田和各类可独立建造的设施。
  ...LANDMARK_BUILDING_SIZES,
  ...parcelSizes,
};

// Get the size of a building (how many tiles it spans)
export function getBuildingSize(buildingType: BuildingType, _grid?: Tile[][], _x=0, _y=0): { width: number; height: number } {
  return BUILDING_SIZES[buildingType] ?? { width: 1, height: 1 };
}
