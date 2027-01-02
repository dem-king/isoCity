import { siteTile } from '@/games/isocity/freeBuildings';
import { dockYaw, motorEntrance, parkingYaw } from '@/games/isocity/transit/frontage';
import { buildingLot } from '../roadsideLots';
import type { Building, Tile } from '@/types/game';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { isRoadType } from '@/lib/roadTypes';
import { isFenceType } from '@/games/isocity/types/decorations';
import { isOrientedDecorType, isPedestrianGateType } from '@/games/isocity/types/orientation';
import { selectSpriteSource } from '../buildingSprite';
import { designs as base, matchSprite } from './realisticAssets/catalogue';
import type { Builder } from './realisticAssets/geometry';
import { designs as industrial, matchIndustrial } from './assetPacks/industrial';
import { designs as skyline } from './assetPacks/skyline';
import { designs as recreation } from './assetPacks/recreation';
import { designs as streets } from './assetPacks/streets';
import { designs as transit, spanningStations, stationType, stationYaw } from './assetPacks/transport';
import { designs as local } from './neighborhoodModels';
import { designs as gardens } from './gardenModels';

export type Model = { id: string; type: string; label: string; size: number; width?: number; depth?: number; portal?: { u: number }; draw: Builder };
const defaults = new Map<string, Model>();
const atlas = new Set<string>();
for (const pack of [local, skyline, recreation, streets, transit, industrial, base, gardens]) {
  for (const design of pack) {
    if (!defaults.has(design.type) || design.id === 'normal:' + design.type) defaults.set(design.type, design);
    if (pack === base || pack === industrial) atlas.add(design.type);
  }
}

// A building keeps its save type. Only the base atlas varies with lot coordinates,
// construction level and style. Never substitute a different building category.
export function modelFor(b: Building, x: number, y: number): Model | undefined {
  if (b.abandoned || (b.constructionProgress ?? 100) < 100) return;
  const fallback = defaults.get(b.type);
  if (!fallback || !atlas.has(b.type) || (b.style && b.style !== 'sprites4')) return fallback;
  const src = selectSpriteSource(b.type, b, x, y, getDefaultBuildingStylePack());
  const exact = matchSprite(b, src) ?? matchIndustrial(b, src);
  return exact?.type === b.type ? exact : fallback;
}

export function deckModel(tile: Tile) {
  const key = stationType(tile.elevated);
  if (!key) return;
  const model = defaults.get(key)!;
  const span = isRoadType(tile.building.type) || tile.building.type === 'rail';
  return { yaw: stationYaw(tile.elevated?.axis), design: span ?
    { ...model, id: model.id + ':span', draw: spanningStations[key] } : model };
}

const coast = /pier|marina|wharf|harbor|harbour|beach|promenade|quay|ferry|shore|dock|seaport|kayak|mooring|lighthouse/;
export function modelYaw(grid: Tile[][], x: number, y: number, w: number, d: number) {
  const { type, orientation } = siteTile(grid, x, y)!.building;
  const lot = buildingLot(grid, x, y);
  if (lot) return parkingYaw(type, lot.yaw);
  if (isPedestrianGateType(type)) return orientation === 1 ? 0 : Math.PI / 2;
  if (isOrientedDecorType(type)) return orientation === 1 ? Math.PI / 2 : 0;
  if (isFenceType(type)) return grid[y - 1]?.[x]?.building.type === type ||
    grid[y + 1]?.[x]?.building.type === type ? Math.PI / 2 : 0;
  if (type === 'airport' || type==='military_airport') return 0; // world-space runway and helipad in airWater3d
  const driveway = motorEntrance(grid, x, y, w);
  if (driveway) return driveway.yaw;
  const coastal = coast.test(type);
  const station = type === 'rail_station' || type === 'grand_rail_terminal';
  if (type === 'pier_large' || type === 'marina_docks_small' || type === 'container_port' || type === 'cargo_wharf') return dockYaw(grid, x, y, w);
  let best = -Infinity, yaw = 0;
  for (let side = 0; side < 4; side++) {
    if(station && w!==d && side%2) continue;
    let score = 0;
    for (let i = 0; i < (side % 2 ? d : w); i++) {
      const col = side === 1 ? x + w : side === 3 ? x - 1 : x + i;
      const row = side === 0 ? y + d : side === 2 ? y - 1 : y + i;
      const other = grid[row]?.[col]?.building.type;
      if (!other) continue;
      if (isRoadType(other)) score += 4;
      if (coastal) score += other === 'water' || other === 'bridge' ? -3 : 0;
      if (station && (other === 'rail' || grid[row][col].hasRailOverlay)) score -= 20;
    }
    if (score > best) { best = score; yaw = side * Math.PI / 2; }
  }
  return yaw;
}
