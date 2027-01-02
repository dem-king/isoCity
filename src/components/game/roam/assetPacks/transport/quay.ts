import { parcels } from '@/games/isocity/types/sports';
import type { Tile } from '@/types/game';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { motorEntrance } from '@/games/isocity/transit/frontage';
import { foundationLevel } from '../../../terrainProjection';

export const isCargoDock = (type: string) => type === 'container_port' || type === 'cargo_wharf';

/** Open loading lane between the container stacks, facing the same kerb as the model. */
export function cargoDock(grid: Tile[][], x: number, y: number) {
  const type = grid[y]?.[x]?.building.type;
  if (!isCargoDock(type)) return;
  const size=type==='container_port'?parcels.container_port:parcels.cargo_wharf;
  const centre=(size-1)/2;
  const gate = motorEntrance(grid, x, y, size);
  if (!gate) return;
  const dx = Math.round(Math.sin(gate.yaw)), dz = Math.round(Math.cos(gate.yaw));
  return {
    x, y, type, curb: { x: gate.x, y: gate.y }, drive: {
      x: x + centre + dx * (centre+.11), z: y + centre + dz * (centre+.11), dx, dz, apron: .39, depth: .45,
      lift: foundationLevel(grid, x, y, size, size) * TERRAIN_STEP_3D + .03,
    }
  };
}
