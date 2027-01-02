import { siteTile } from '@/games/isocity/freeBuildings';
import { promenade } from './promenade';
import type { Tile } from '@/types/game';
import { isRoadType } from '@/lib/roadTypes';
import { createBuildingOriginFinder } from '../../../buildingHelpers';
import { buildingLot, roadsideLotAt, type BuildingLot } from '../../../roadsideLots';
import { designs, stationType } from './index';
import { space, unit } from './space';

const sizes = new Map<string, number>(designs.map(d => [d.type, d.size]));
const abs = Math.abs;
export function isSpan(tile: Tile) {
  return isRoadType(tile.building.type) || tile.building.type === 'rail';
}

// Model units. Restrict rail access to the safe side of the tactile paving.
// The two sides of an elevated station are related by a half turn.
function platformHeight(x: number, z: number, prior: number, span: boolean) {
  const u = z < 0 ? -x : x, v = abs(z);
  if (v >= 3.93 && v <= 6.45 && prior > 4) {
    if (v > 5.28 && (abs(u) < .66 || abs(abs(u) - 8) < .66 || abs(u - 4) < 2.07)) return null;
    return 7.94;
  }
  if (v >= 6.38 && v <= 9.58 && u >= -9.48 && u <= -6.44) {
    if (span) return 7.94 * unit((9.4 - v) / 2.75);
    if (prior > 4) return 7.94;
  }
  if (!span && v >= 7.46 && v <= 9.23 && u >= -6.46 && u <= 7.3) return 7.94 * unit((7 - u) / 13.32);
  if (prior > 4) return null;
  if (!span && abs(abs(u) - 8.28) < .91 && abs(v - 8.6) < .91) return null;
  if (!span && v > 6.86 && u < 6.56 && u > -6.45) return null;
  return 0;
}

/** Passable floor polygons and stairs shared by the free walk and station tests.
 * null blocks a step, undefined hands it back to the normal city surface. */
export function localFloor(type: string, x: number, z: number, prior: number, span = false): number | null | undefined {
  const u = abs(x), v = abs(z);
  switch (type) {
    case 'rail_station_elevated': case 'hsr_station_elevated':
      return platformHeight(x, z, prior, span);
    case 'rail_station':
      if(u>20 && v>13.92) return .64;
      if (v < 13.92 || u > 7.72 || (abs(v - 18.05) < .65 && u > 1.63)) return null;
      return .64;
    case 'grand_rail_terminal':
      if(u>20 && v>13.92) return .77;
      if (v < 13.92 || u > 17.74 || abs(v - 16.28) < .69 && abs(x - Math.round(x / 8) * 8) < .68 ||
        abs(u - 12) < 2.5 && abs(v - 17.24) < 1.17) return null;
      return .77;
    case 'subway_station':
      if (u > 3.18 || z < -6.31) return null;
      if (z >= 5.07) return .16 + .24 * Math.min(7, Math.max(0, Math.ceil((9.735 - z) / .61)));
      return z < -1.61 ? .26 : .36 + .185 * Math.min(8, Math.floor((z + 1.614) / .747));
    case 'airport':
      if(z>22) return .17;
      if(z < -35.6) return null;
      if(u>38.21 && z>0) return .16;
      if (z < -15.97 || z > 26.2 || u > 8.34 && z < 8) return null;
      if (abs(z + 4) < .73 && u > 1.68 || abs(z - 4.8) < .61 && (abs(u - 4) < .61 || abs(u - 9) < .61)) return null;
      return u <= 11.82 && z < 7.58 ? .26 : .17;
    case 'bus_terminal':
      if (z < -7.86 || x < 5.9 || x > 15.1 || abs(z + 3) < .66 && abs(x - 10.5) > 1.29) return null;
      return z <= .5 ? .24 : .12;
    case 'container_port': case 'cargo_wharf': return u < 8.4 && z >= -30 ? .6 : null;
    case 'bus_stop': return z > 2.65 && u < 5.64 ? .16 : null;
    case 'lighthouse':
      if (z < -2.15 && u < .91) return null;
      if (z > 6) return u <= 1.67 ? 1.1 * unit((9.68 - z) / 3.3) : null;
      if (z >= 2.55 && u <= .75 || Math.hypot(x, z) < 2.87 || z > 4.18 && Math.hypot(x, z) < 5.7) return 1.1;
      return null;
    case 'marina_docks_small':
      return z > 14.27 || z >= -15.15 && (u < 1.46 || abs(u - 17) < 1.46) ? .21 : null;
    case 'pier_large':
      return z >= -7.31 && (u < 1.45 || z <= -4.22 && u < 8.76) ? .24 : null;
    case 'pier_wood': return u < 3.41 && z > -6.57 ? .89 : null;
    case 'dock_floating': return u < 5.24 && v <= 5.74 || u < 1.36 && z > 5.74 ? 1.05 - .86 * unit((z - 6.12) / 3.72) : null;
    case 'sailboat_mooring': case 'speedboat_jetty':
      return z >= 6.94 && u < 6.12 || abs(x + 5.82) < 1.06 && z > -4.85 ? .72 : null;
    case 'boardwalk_wood': return u < 6.13 ? 1 - .3 * unit((v - 9.14) / .68) : null;
    case 'viewing_deck':
      if (z > 3.58 && u > 2.12 || u > 6.09 || z < -5.3) return null;
      return .19 + 1.5 * unit((9.84 - z) / 5.51);
    case 'water_steps':
      if (u > 6.39 || z < -5.48) return null;
      if(z>9.92) return .13;
      return promenade.find(t=>z>=t.z-t.depth/2)?.top??.13;
    case 'gazebo_waterfront':
      if (Math.hypot(x, z) < 4.03 || abs(u - 2.37) < 1.12 && z >= 3.17) return z > 8.67 ? 0 : z > 7.9 ? .7 : 1.16;
      return null;
    case 'waterfront_cafe': return u<6.12 && Math.hypot(u-3.6, Math.min(abs(z-1.75),abs(z+3.32)))>1.55 ? .16 : null;
    case 'seafood_shack': return u < 4.98 && z > 3.48 ? .16 : null;
    case 'lifeguard_tower':
      if (u <= 2.02 && z >= -2.85 && z < .56) return 5.97;
      return u < .8 && z >= .56 ? .16 + 5.81 * unit((9.73 - z) / 8.36) : null;
    case 'sailing_museum':
      return abs(x + 5.84) < 1.07 && z > 1.47 ? .83 + 4.99 * unit((12.89 - z) / 9.26) : null;
    case 'swan_pedal_boat': return abs(x - 5.62) < .81 && z > -1.98 ? .77 : null;
    case 'weathered_pier':
      return abs(x + 6.64) < 1.12 && z > -8.67 ? z > 5 ? .93 : .82 : null;
    case 'kayak_rack': return u < 7.38 && z >= 8.56 || u > 7.81 && z > -4 ? .16 : null;
    case 'beach_umbrella': return u < 1.17 && z > -1.08 ? .16 : null;
    case 'dune_beach': return u < 1.33 && z > -6.68 ? .13 + .036 * (z + 6.6) : null;
    case 'parking_lot': case 'parking_lot_eco': case 'ev_charging_lot': case 'park_and_ride':
      return v < (type === 'parking_lot' ? 1.72 : 4.65) ? .12 : null;
    case 'parking_underground':
      if (x < -14.68 || x > -2.37 || z < -1.64) return z > 16.92 ? .12 : null;
      if (Math.abs(z - 2) < .75 && (Math.abs(x + 11.56) < 1.94 || Math.abs(x + 5.42) < 1.94)) return null;
      return z < 9.84 ? .132 : .12;
    case 'parking_tower': return z > 8.26 || x > 6.98 ? .16 : null;
    case 'parking_garage': {
      if (u < 13.2) {
        const f = Math.max(0, Math.min(3, Math.round((prior - .12) / 4)));
        if (f === 0 && z > 16 && u > 3.32 || f > 0 && v > 17.02) return null;
        if (f < 3 && (abs(u - 5.18) < .69 || abs(u - 12.74) < .69) && (v < .73 || abs(v - 16.95) < .73)) return null;
        if (abs(x + 11.49) < 2.16 && abs(z + 10.51) < 2.64) return null;
        if (f === 3 && abs(u - 7.2) < 2.1 && abs(v - 7.6) < 3.38 || f === 3 && u < 2.1 && abs(v - 7.6) < 3.38) return null;
        return .12 + 4 * f;
      }
      if (u > 18.22 || v > 16.86 || u < 14.06 && v < 13.6) return null;
      const ramp = x > 0 ? (prior < 6 ? 0 : 2) : 1;
      return .12 + 4 * (ramp + unit((13 - z * Math.sign(x)) / 26));
    }
    case 'bike_parking': return u < 7.38 && z > 3.57 ? .13 : null;
    default: return undefined;
  }
}

export function transportFloor(grid: Tile[][], x: number, z: number, previous?: number,
  lot: BuildingLot | null = roadsideLotAt(grid, x, z) ?? null) {
  let col = lot?.x ?? Math.round(x), row = lot?.y ?? Math.round(z);
  const tile = lot ? siteTile(grid, col, row) : grid[row]?.[col];
  if (!tile || !lot && tile.building.freeLot) return;
  const deck = stationType(tile.elevated);
  if (!deck && tile.building.type === 'empty') {
    const origin = createBuildingOriginFinder(grid, grid.length)(col, row);
    if (!origin) return;
    col = origin.originX; row = origin.originY;
  }
  const b = siteTile(grid, col, row)!.building, type = deck ?? b.type, size = sizes.get(type);
  if (!size) return;
  // The unoccupied part of a shifted parking lot's old grid footprint is open.
  if (!lot && !deck && buildingLot(grid, col, row)) return space(grid, col, row, size).base;
  if (!deck && (b.abandoned || (b.constructionProgress ?? 100) < 100)) return;
  const site = space(grid, col, row, size, !!deck);
  const [u, v, h] = site.local(x, z, previous ?? site.base);
  const y = localFloor(type, u, v, h, isSpan(tile));
  return y == null ? y : site.base + y / 20;
}
