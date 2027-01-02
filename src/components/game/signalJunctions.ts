import { curveTangentAt, edgeEndpoints, geomPoseAt, getFreeRoadTileGeoms, oppositeDir, tileOfCoord,
  type RoadNet, type TileRoadGeom } from '@/games/isocity/roadNet';
import { getFreeGridConnections, type FreeGridConnection } from '@/games/isocity/roadNet/gridConnections';
import { isDirectedRoad } from '@/games/isocity/roadNet/travel';
import { isCarRoadType, isRoadType, ROAD_DIRECTION_OFFSETS, ROAD_TYPE_META,
  type RoadBuildingType, type RoadDirection } from '@/lib/roadTypes';
import type { Tile } from '@/types/game';
import { analyzeRoadLanes, getAdjacentRoads } from './trafficSystem';
import { getOneWayDirection } from './utils';

// The tangent points towards the driver. On diagonals, multiple approaches
// can share a grid edge, so keep the signal phase separate from the grid step.
type Arm = {
  facing: RoadDirection;
  phaseDir: RoadDirection;
  edgeId?: string;
  dx: number;
  dz: number;
  kind: RoadBuildingType;
  incoming: boolean;
};
export type SignalJunction = { x: number; z: number; arms: Arm[] };

function arm(facing: RoadDirection, x: number, z: number, kind: RoadBuildingType, incoming: boolean, edgeId?: string): Arm {
  const length = Math.hypot(x, z);
  const step = ROAD_DIRECTION_OFFSETS[facing];
  return { facing, phaseDir: facing, kind, incoming, edgeId,
    dx: length ? x / length : step.dx, dz: length ? z / length : step.dy };
}

function gridIncoming(grid: Tile[][], x: number, z: number, facing: RoadDirection) {
  const flow = getOneWayDirection(grid, grid.length, x, z);
  return !flow || flow === oppositeDir(facing);
}

const directions = Object.keys(ROAD_DIRECTION_OFFSETS) as RoadDirection[];

export function gridSignalJunction(grid: Tile[][], net: RoadNet | undefined, x: number, z: number): SignalJunction | undefined {
  const tile = grid[z][x], kind = tile.building.type;
  if (!isRoadType(kind) || !ROAD_TYPE_META[kind].trafficLights || tile.terrainSpan) return;
  const adjacent = getAdjacentRoads(grid, grid.length, x, z);
  if (Number(adjacent.north) + Number(adjacent.east) + Number(adjacent.south) + Number(adjacent.west) < 3) return;
  const partners = analyzeRoadLanes(grid, grid.length, x, z)?.partners;
  const arms: Arm[] = [];
  for (const dir of directions) {
    if (!adjacent[dir] || partners?.[dir]) continue;
    const { dx, dy } = ROAD_DIRECTION_OFFSETS[dir];
    const neighbor = grid[z + dy][x + dx];
    if (net && neighbor.roadEdgeId) {
      // The connecting asphalt is owned by the neighbouring free-road tile.
      const link = getFreeGridConnections(net, grid, x + dx, z + dy).find(l => l.gx === x && l.gy === z);
      if (!link || !isCarRoadType(link.geom.kind)) continue;
      const road = link.through ? link.geom.kind : kind;
      const incoming = !link.through || !isDirectedRoad(road) || (link.geom.outDir === link.dir) !== !!link.geom.reversed;
      arms.push(arm(dir, link.bx - x, link.by - z, road, incoming));
    } else {
      if ((neighbor.terrainSpan || neighbor.building.type === 'bridge') &&
          (neighbor.building.bridgeOrientation === 'ew') !== !!dy) continue;
      arms.push(arm(dir, dx, dy, kind, gridIncoming(grid, x + dx, z + dy, dir)));
    }
  }
  if (arms.length >= 3) return { x, z, arms };
}

// Pair the most nearly opposite tangents. Use the other phase for the
// crossing street, even if both roads enter through the same grid edge.
function pairApproaches(arms: Arm[]) {
  if (arms.length > 4) return;
  let a = arms[0], b = arms[1], best = Infinity;
  for (let i = 0; i < arms.length; i++) for (let j = i + 1; j < arms.length; j++) {
    const u = arms[i], v = arms[j];
    const dot = u.dx * v.dx + u.dz * v.dz;
    if (dot < best) { a = u; b = v; best = dot; }
  }
  const alongX = Math.abs(a.dx - b.dx) >= Math.abs(a.dz - b.dz);
  for (const approach of arms) {
    const ns = (approach === a || approach === b) === alongX;
    approach.phaseDir = ns ? (approach.dx < 0 ? 'north' : 'south') : (approach.dz < 0 ? 'east' : 'west');
  }
}

export function freeSignalJunctions(net: RoadNet, grid: Tile[][], x: number, z: number,
  geoms: TileRoadGeom[] = getFreeRoadTileGeoms(net, x, z),
  links: FreeGridConnection[] = getFreeGridConnections(net, grid, x, z)): SignalJunction[] {
  const branches = links.filter(link => !link.through && isCarRoadType(grid[link.gy][link.gx].building.type));
  if (geoms.length < 3 && !branches.length) return [];

  // Crossings split the original edges at a shared node. Merely touching the
  // same raster cell (including a zero-length corner span) is not a junction.
  const nodes: SignalJunction[] = [];
  const at = (px: number, pz: number) => {
    const found = nodes.find(n => Math.hypot(n.x - px, n.z - pz) < 1e-6);
    if (found) return found;
    const node: SignalJunction = { x: px, z: pz, arms: [] };
    nodes.push(node);
    return node;
  };
  for (const geom of geoms) {
    if (!isCarRoadType(geom.kind)) continue;
    const edge = net.edges[geom.edgeId];
    const ends = edgeEndpoints(net, edge);
    if (!ends) continue;
    const add = (node: SignalJunction, start: boolean, tx: number, tz: number) => {
      const incoming = !isDirectedRoad(geom.kind) || start === !!geom.reversed;
      node.arms.push(start ? arm(geom.outDir, tx, tz, geom.kind, incoming, geom.edgeId)
        : arm(oppositeDir(geom.inDir), -tx, -tz, geom.kind, incoming, geom.edgeId));
    };
    let endpoint = false;
    for (const start of [true, false]) {
      const p = start ? ends.a : ends.b;
      if (tileOfCoord(p.x) !== x || tileOfCoord(p.y) !== z) continue;
      const t = curveTangentAt(ends.a, ends.b, ends.ctrl, start ? 0 : 1);
      add(at(p.x, p.y), start, t.x, t.y);
      endpoint = true;
    }
    // A grid branch built later attaches to the middle of an unsplit curve.
    if (!endpoint && branches.some(link => link.geom === geom)) {
      const p = geomPoseAt(geom, .5);
      const node = at(p.x, p.y);
      add(node, true, p.tx, p.ty);
      add(node, false, p.tx, p.ty);
    }
  }
  for (const link of branches) {
    const kind = grid[link.gy][link.gx].building.type;
    if (!isRoadType(kind)) continue;
    const incoming = gridIncoming(grid, link.gx, link.gy, link.dir);
    at(link.x, link.y).arms.push(arm(link.dir, link.gx - link.x, link.gy - link.y, kind, incoming));
  }
  const junctions = nodes.filter(n => n.arms.length >= 3 && n.arms.some(a => ROAD_TYPE_META[a.kind].trafficLights));
  for (const node of junctions) pairApproaches(node.arms);
  return junctions;
}

export function signalDirection(junctions: SignalJunction[], net: RoadNet | undefined,
  vehicle: { tileX: number; tileY: number; direction: RoadDirection; entryDir?: RoadDirection }): RoadDirection {
  const { tileX, tileY, direction, entryDir } = vehicle;
  const facing = oppositeDir(direction);
  let first: Arm | undefined;
  for (const junction of junctions) for (const approach of junction.arms) {
    if (!approach.incoming || approach.facing !== facing) continue;
    if (!first) { first = approach; continue; }
    // At a shared boundary identify the approach by the segment the vehicle
    // just traversed, including zero-length tiles at exact diagonal corners.
    const match = getFreeRoadTileGeoms(net, tileX, tileY).some(g => g.edgeId === approach.edgeId &&
      ((g.outDir === direction && (!entryDir || g.inDir === entryDir)) ||
       (g.inDir === facing && (!entryDir || g.outDir === oppositeDir(entryDir)))));
    if (match) return approach.phaseDir;
  }
  return first?.phaseDir ?? direction;
}
