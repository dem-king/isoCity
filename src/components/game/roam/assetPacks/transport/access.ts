import { cabinPlan } from '../../../airframes';
import type { Airplane, Pedestrian } from '../../../types';
import type { Tile } from '@/types/game';

/** Only venues with a continuous route from the street take visitors. */
export const transportVisits = new Set([
  'bus_terminal', 'airport', 'lighthouse', 'marina_docks_small', 'pier_large',
  'viewing_deck', 'boardwalk_wood', 'pier_wood', 'dock_floating', 'sailboat_mooring',
  'sailing_museum', 'beach_umbrella', 'swan_pedal_boat', 'weathered_pier', 'dune_beach', 'kayak_rack',
  'speedboat_jetty', 'water_steps', 'gazebo_waterfront', 'waterfront_cafe', 'seafood_shack',
]);

export function stationSeconds(tile?: Tile) {
  if (tile?.elevated?.type === 'station') return 7;
  switch (tile?.building.type) {
    case 'subway_station': return 5;
    case 'rail_station': case 'grand_rail_terminal': return 17;
    default: return 0;
  }
}

// Only completed one-way trips can leave the city. In particular a visitor
// with an active curb reservation must still be able to pick up their car.
export function boardTravellers(plane: Airplane, pedestrians: Pedestrian[]) {
  if (plane.state !== 'taxiing') return;
  const riders = plane.passengers ??= [];
  const capacity = Math.min(18, 2 * cabinPlan(plane.planeType).rows);
  for (let i = pedestrians.length - 1; i >= 0 && riders.length < capacity; i--) {
    const p = pedestrians[i];
    if (p.state !== 'at_recreation' || !p.journey?.oneWay || p.journey.returnScheduled ||
      p.vehicleHandoff || p.cruise || p.activityProgress < .32 ||
      p.destX !== plane.airportX || p.destY !== plane.airportY) continue;
    riders.push(p);
    pedestrians.splice(i, 1);
  }
}

