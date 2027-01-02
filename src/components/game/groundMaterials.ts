import { DECOR_DEFINITIONS, type DecorCategory } from '@/games/isocity/types/decorations';
import { CITY_BUILDINGS } from '@/games/isocity/types/cityBuildings';
import { isPedestrianGateType, isVehicleGateType } from '@/games/isocity/types/orientation';
import type { BuildingType } from '@/types/game';

/** 'standard' keeps the existing terrain, road, park or building foundation. */
export type GroundMaterial =
  | 'standard' | 'grass' | 'planting' | 'furniture' | 'paving'
  | 'wood' | 'sand' | 'soil' | 'concrete' | 'garden';

// The simulation's "green" bonus applies to both planting and hard plazas.
// Choose the visible surface by use, with exceptions for individual assets.
const categoryGround: Record<DecorCategory, GroundMaterial> = {
  nature: 'planting',
  street: 'furniture',
  water: 'paving',
  waterfront: 'wood',
  vendor: 'paving',
  community: 'furniture',
  fence: 'standard',
};

const groundByType: Partial<Record<BuildingType, GroundMaterial>> = {
  tree: 'planting',
  pond_koi: 'soil',
  pond_lily: 'soil',
  pond_bridge: 'soil',
  pond_reed: 'soil',
  pond_stepping_stones: 'soil',
  waterfall_rock: 'soil',
  waterfall_pool: 'soil',
  waterfall_cliff: 'soil',
  stream_shallow: 'soil',
  stream_rapids: 'soil',
  dune_beach: 'sand',
  weathered_pier: 'wood',
  cargo_wharf: 'concrete',
  sailing_museum: 'wood',
  lighthouse: 'paving',
  water_steps: 'paving',
  beach_umbrella: 'sand',
  lifeguard_tower: 'sand',
  kayak_rack: 'sand',

  community_fence: 'grass',
  community_plot: 'grass',
  pet_corner: 'grass',
  fitness_equipment: 'grass',
  kids_slide: 'grass',
  community_pavilion: 'wood',
  half_basketball: 'paving',
  parcel_station: 'paving',
  security_booth: 'concrete',
  waste_sorting: 'concrete',
  ev_charger: 'concrete',
  ebike_shed: 'concrete',

  house_small: 'garden',
  house_medium: 'garden',
  mansion: 'garden',
  apartment_low: 'garden',
  apartment_high: 'garden',
  shop_small: 'paving',
  shop_medium: 'paving',
  office_low: 'paving',
  office_high: 'paving',
  office_building_small: 'paving',
  mall: 'paving',
  factory_small: 'concrete',
  factory_medium: 'concrete',
  factory_large: 'concrete',
  warehouse: 'concrete',
  logistics_center: 'concrete',
  recycling_center: 'concrete',
  industrial_complex: 'concrete',
  chemical_plant: 'concrete',
  eco_factory: 'concrete',
  heavy_factory: 'concrete',
  tank_factory: 'concrete',
};

const buildingGround: Partial<Record<typeof CITY_BUILDINGS[number]['group'], GroundMaterial>> = {
  residential: 'garden', commercial: 'paving', industrial: 'concrete', agriculture: 'soil',
  parks: 'grass', sports: 'grass', community: 'paving', research: 'paving',
};
for (const { type, group } of CITY_BUILDINGS) {
  groundByType[type] ??= buildingGround[group];
}

for (const { type, category } of DECOR_DEFINITIONS) {
  // Gate passages are surfaced by the road renderer.
  groundByType[type] ??= isVehicleGateType(type) || isPedestrianGateType(type)
    ? 'standard' : categoryGround[category];
}

export function getGroundMaterial(type: BuildingType): GroundMaterial {
  return groundByType[type] ?? 'standard';
}

/** Persistent variation for a world cell. */
export function groundSeed(worldX: number, worldY: number): number {
  const h = Math.imul(worldX, 374761393) ^ Math.imul(worldY, 668265263);
  return Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
}
