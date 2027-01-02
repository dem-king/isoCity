import { areRoadsConnected, connectsToRoad, isCarRoadType, isRoadBridgeTrack, isRoadType, ROAD_DIRECTION_OFFSETS } from '@/lib/roadTypes';
import type { Tile } from '@/types/game';
import { connectsRampToGround } from '../elevated';
import { getGateAxis, isPedestrianGateType } from '../types/orientation';
import { getFreeRoadTileGeoms } from './cache';
import { oppositeDir, tileOfCoord } from './geometry';
import { rampLandingContact } from './travel';
import type { RoadDir, RoadNet, TileRoadGeom } from './types';

export interface FreeGridConnection {
  /** 从自由格指向网格道路格 (gx, gy) 的方向 */
  dir: RoadDir;
  gx: number;
  gy: number;
  /** 自由路中心线上的接点 */
  x: number;
  y: number;
  /** 连接臂穿过两格边界的位置 */
  bx: number;
  by: number;
  geom: TileRoadGeom;
  /** 已有曲线穿过两格边界；否则需从接点补一段连接臂 */
  through: boolean;
}

const directions = Object.keys(ROAD_DIRECTION_OFFSETS) as RoadDir[];

/** 网格相邻并不意味着曲线在这里有出口。地面车辆选路时由两侧共用同一个连接判定。 */
export function canCrossFreeGrid(net: RoadNet, grid: Tile[][], x: number, y: number, dir: RoadDir): boolean {
  const { dx, dy } = ROAD_DIRECTION_OFFSETS[dir];
  const nx = x + dx;
  const ny = y + dy;
  const from = grid[y]?.[x];
  const to = grid[ny]?.[nx];
  if (!from?.roadEdgeId && !to?.roadEdgeId) return true;
  if (from?.roadEdgeId && to?.roadEdgeId) {
    const next = getFreeRoadTileGeoms(net, nx, ny);
    return getFreeRoadTileGeoms(net, x, y).some(g => (g.outDir === dir || oppositeDir(g.inDir) === dir) &&
      next.some(other => other.edgeId === g.edgeId));
  }
  const other = from?.roadEdgeId ? to : from;
  // 门道和高架匝道保持原有朝向和分层规则。
  if (other?.elevated || (!isRoadType(other?.building.type) && other?.building.type !== 'bridge')) return true;
  return from?.roadEdgeId
    ? getFreeGridConnections(net, grid, x, y).some(link => link.dir === dir)
    : getFreeGridConnections(net, grid, nx, ny).some(link => link.dir === oppositeDir(dir));
}

/** 渲染与车辆共用。网格路先铺时自由路会穿入该格，后铺时须在相邻格中接入。 */
export function getFreeGridConnections(net: RoadNet, grid: Tile[][], x: number, y: number): FreeGridConnection[] {
  const tile = grid[y]?.[x];
  if (!tile?.roadEdgeId) return [];
  const geoms = getFreeRoadTileGeoms(net, x, y);
  const links: FreeGridConnection[] = [];
  for (const dir of directions) {
    const { dx, dy } = ROAD_DIRECTION_OFFSETS[dir];
    const gx = x + dx;
    const gy = y + dy;
    const neighbor = grid[gy]?.[gx];
    if (!neighbor || neighbor.roadEdgeId || neighbor.terrainSpan) continue;
    const b = neighbor.building;
    const ramp = connectsRampToGround(neighbor, dir);
    const gate = isPedestrianGateType(b.type);
    if (b.type === 'bridge') {
      if (!isRoadBridgeTrack(b.bridgeTrackType) || b.bridgeOrientation !== (dx ? 'ns' : 'ew')) continue;
    } else if (gate) {
      if (getGateAxis(b.orientation) !== (dx ? 'ns' : 'ew')) continue;
    } else if (!ramp && !isRoadType(b.type)) continue;

    // 已经穿入网格道路，接点就是两格之间的真实进出点（可能偏离边的中点）。
    const inGrid = getFreeRoadTileGeoms(net, gx, gy);
    const through = geoms.find(g => (g.outDir === dir || oppositeDir(g.inDir) === dir) &&
      inGrid.some(other => other.edgeId === g.edgeId));
    if (through) {
      const i = through.outDir === dir ? through.pts.length - 2 : 0;
      const bx = through.pts[i];
      const by = through.pts[i + 1];
      links.push({ dir, gx, gy, x: bx, y: by, bx, by, geom: through, through: true });
      continue;
    }

    if (!ramp && !gate && !connectsToRoad(tile.building.type, x, y, dir, (tx, ty) => grid[ty]?.[tx]?.building.type)) continue;
    // 并排相邻的两条路，或斜穿时在相邻格已经接上的一条路，不重复生成侧向支路。
    const contact = rampLandingContact(grid, tile, neighbor);
    if (contact === 'duplicate') continue;
    const parallel = contact !== 'aligned' && [-1, 1].some(side => {
      const sx = side * dy;
      const sy = side * dx;
      const sideRoad = grid[gy + sy]?.[gx + sx];
      return sideRoad && !sideRoad.roadEdgeId && isRoadType(sideRoad.building.type) &&
        getFreeRoadTileGeoms(net, x + sx, y + sy).some(g => geoms.some(h => h.edgeId === g.edgeId));
    });
    if (parallel) continue;

    // 优先从本格已有节点接出。直通格以等弧长采样的中点作 T 型接点。
    let best: FreeGridConnection | undefined;
    let distance = Infinity;
    for (const geom of geoms) {
      if (ramp && !isCarRoadType(geom.kind)) continue;
      if (gate && !areRoadsConnected(geom.kind, neighbor.building.type)) continue;
      const edge = net.edges[geom.edgeId];
      const pts = geom.pts;
      const last = pts.length - 2;
      const a = net.nodes[edge.a];
      const b = net.nodes[edge.b];
      const start = tileOfCoord(a.x) === x && tileOfCoord(a.y) === y && Math.hypot(pts[0] - a.x, pts[1] - a.y) < 1e-6;
      const end = tileOfCoord(b.x) === x && tileOfCoord(b.y) === y && Math.hypot(pts[last] - b.x, pts[last + 1] - b.y) < 1e-6;
      // 路头正好在格边时，归属格里只有节点，连接臂仍须从该节点铺到引道。
      // 穿过格角的零长中间格没有节点，不在这里另开出口。
      if (geom.len < 1e-8 && !start && !end) continue;
      const i = start ? 0 : end ? last : last / 2;
      const d = Math.hypot(pts[i] - gx, pts[i + 1] - gy);
      if (d >= distance) continue;
      const px = pts[i];
      const py = pts[i + 1];
      const t = 1 - 0.5 / (dx * (gx - px) + dy * (gy - py));
      const bx = px + (gx - px) * t;
      const by = py + (gy - py) * t;
      best = { dir, gx, gy, x: px, y: py, bx, by, geom, through: false };
      distance = d;
    }
    if (best) links.push(best);
  }
  return links;
}
