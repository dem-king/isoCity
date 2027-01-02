import { geomPoseAt, getFreeRoadTileGeoms } from '@/games/isocity/roadNet';
import { isRoadType, ROAD_TYPE_META } from '@/lib/roadTypes';
import type { Tile } from '@/types/game';
import { blocksDriveway, buildingEntrance, type PortalPoint } from '../entrances';
import { ROAD_HALF_WIDTH } from '../streetDimensions';
import type { ParkedVehicle, WorldRenderState } from '../types';
import type { CityIndex, TileCoord } from './cityIndex';
import type { CityLifeDeps, CityLifeRuntime } from './engine';

/** 正向为 x 或 y 增大。两个方向的车共用同一车位坐标，不以驶来方向命名。 */
export interface CurbBay extends TileCoord {
  key: string;
  /** Reserved for visitors to one address. x/y on the bay itself stay on the road graph. */
  forecourt?: TileCoord & { walk: PortalPoint; lift: number };
  axis: 'x' | 'y';
  side: 'left' | 'right';
  offset: number;
  /** 车位中心及沿道路正向的单位切向（自由路使用实际弧线）。 */
  cx: number;
  cy: number;
  dx: number;
  dy: number;
}

export type CurbSearch = TileCoord & {
  since: number;
  attempts: number;
} & ({ state: 'waiting'; retryAt: number } | { state: 'rerouting'; target: CurbBay });

export function createCurbs() {
  return {
    bays: new Map<number, CurbBay[]>(), capacity: 0,
    occupied: new Map<string, ParkedVehicle>(),
    searches: new Set<CurbSearch>(),
    // 仅给后到的寻位车辆分流。到达前没有占用权，先到者仍可停车。
    targets: new Set<string>(),
    diversions: 0, routeBudget: 0,
  };
}

export type Curbs = ReturnType<typeof createCurbs>;

/** 拆路后重建同一格时，旧顾客的离店不能释放新车主刚占的车位。 */
export function releaseCurb(curbs: Curbs, v?: ParkedVehicle) {
  if (v?.bay && curbs.occupied.get(v.bay.key) === v) curbs.occupied.delete(v.bay.key);
}

/** 前方断路或寻位目标被拆时停在当前格，交回调度器重新寻位。 */
export function stopCurbSearch(v: ParkedVehicle) {
  const moving = v.mode === 'car' ? v.car : v.bike;
  const from = { x: moving.tileX, y: moving.tileY };
  moving.progress = 0;
  if (v.mode === 'car') {
    const driver = v.car.driver!;
    driver.path = [from];
    driver.pathIndex = 0;
    driver.arrived = true;
  } else {
    v.bike.goal = from;
    v.bike.arrived = true;
  }
}

function road(t?: Tile) {
  return isRoadType(t?.building.type) || t?.building.type === 'bridge';
}

/** 每个直路格每侧一个共享位。窄弯、路口、站台、铁路道口与禁停路段不设车位。 */
export function indexCurbs(curbs: Curbs, world: WorldRenderState, index: CityIndex) {
  const { grid, gridSize: size, roadNet } = world;
  const stops = new Set(index.busStops.map(s => s.roadY * size + s.roadX));
  curbs.bays.clear();
  curbs.capacity = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const tile = grid[y]?.[x], kind = tile?.building.type;
    if (!isRoadType(kind) || (!ROAD_TYPE_META[kind].sidewalk && kind !== 'bike_lane' && kind !== 'dirt_road') ||
        tile.terrainSpan || tile.hasRailOverlay || tile.elevated?.ramp || stops.has(y * size + x)) continue;
    const horizontal = road(grid[y]?.[x - 1]) || road(grid[y]?.[x + 1]);
    const vertical = road(grid[y - 1]?.[x]) || road(grid[y + 1]?.[x]);
    if (horizontal === vertical) continue;
    const axis = horizontal ? 'x' : 'y';
    let dx = horizontal ? 1 : 0, dy = horizontal ? 0 : 1;
    const previous = grid[y - dy]?.[x - dx], next = grid[y + dy]?.[x + dx];
    const height = tile.heightLevel ?? 0;
    if ([previous, next].some(n => road(n) && Math.abs((n?.heightLevel ?? 0) - height) > 1)) continue;
    let mx = x, my = y;
    if (tile.roadEdgeId) {
      const curves = getFreeRoadTileGeoms(roadNet, x, y);
      if (curves.length !== 1 || curves[0].len < .75 || curves[0].inDir !== curves[0].outDir) continue;
      const { x: px, y: py, tx, ty } = geomPoseAt(curves[0], .5);
      const length = Math.hypot(tx, ty), forward = tx * dx + ty * dy;
      if (!length || Math.abs(forward) < .92 * length) continue;
      mx = px;
      my = py;
      dx = tx * Math.sign(forward) / length;
      dy = ty * Math.sign(forward) / length;
    }
    const bays: CurbBay[] = [];
    for (const sign of [-1, 1]) {
      const side = sign < 0 ? 'left' : 'right';
      const offset = -sign * .185;
      const lateral = sign * (ROAD_HALF_WIDTH[kind] + .105);
      const cx = mx + dx * offset - dy * lateral, cy = my + dy * offset + dx * lateral;
      // 留出车身和车位线的空间。自由路贴近格边时，只开放放得下的那一侧。
      if (Math.abs(cx - x) > .39 || Math.abs(cy - y) > .39) continue;
      bays.push({ x, y, axis, key: `${x},${y}:${axis}:${side}`, side, offset, cx, cy, dx, dy });
    }
    if (bays.length) {
      curbs.bays.set(y * size + x, bays);
      curbs.capacity += bays.length;
    }
  }

  const driveways = [];
  for (const site of [...index.schools, ...index.hospitals]) {
    const e = buildingEntrance(grid, site.x, site.y);
    if (!e?.forecourt) continue;
    const { x, y } = e.access;
    const bays = curbs.bays.get(y * size + x);
    if (!bays?.length || Math.abs(bays[0].dx * Math.sin(e.yaw) + bays[0].dy * Math.cos(e.yaw)) > .01) continue;
    const { centre, walk } = e.forecourt;
    driveways.push(e);
    bays.push({
      key: `lot:${site.type}:${site.x},${site.y}`, x, y, axis: bays[0].axis,
      side: e.mirror === 1 ? 'left' : 'right', offset: 0,
      cx: centre.x, cy: centre.z, dx: -Math.sin(e.yaw), dy: -Math.cos(e.yaw),
      forecourt: { x: site.x, y: site.y, walk, lift: centre.lift },
    });
    curbs.capacity++;
  }
  // Lay out entrances on both sides before removing any curbside spaces.
  for (const e of driveways) {
    const { x, y } = e.access;
    const step = Math.abs(Math.sin(e.yaw)) > .5 ? size : 1;
    for (const offset of [-step, 0, step]) {
      const bays = curbs.bays.get(y * size + x + offset);
      if (!bays) continue;
      for (let i = bays.length - 1; i >= 0; i--) {
        const bay = bays[i];
        if (bay.forecourt || !blocksDriveway(e, bay.cx, bay.cy, .085)) continue;
        bays.splice(i, 1);
        curbs.capacity--;
      }
    }
  }
}

/** 只检查活跃实体，不对地图逐帧寻位。提车时直到并道完成才释放车位。 */
export function syncCurbs(curbs: Curbs, deps: CityLifeDeps, rebuilt: boolean) {
  const { grid, gridSize } = deps.worldStateRef.current;
  curbs.occupied.clear();
  curbs.searches.clear();
  curbs.targets.clear();
  curbs.routeBudget = deps.isMobile ? 3 : 8;
  function keep(v?: ParkedVehicle) {
    if (!v?.bay || v.revoked) return;
    if (rebuilt) {
      const { x, y, key } = v.bay;
      const next = curbs.bays.get(y * gridSize + x)?.find(b => b.key === key);
      const kind = grid[y]?.[x]?.building.type;
      if (!next || !isRoadType(kind) || (v.mode === 'car' && !ROAD_TYPE_META[kind].motor) ||
          (next.forecourt && next.forecourt.lift !== v.bay.forecourt?.lift) ||
          Math.hypot(next.cx - v.bay.cx, next.cy - v.bay.cy) > .01) {
        v.revoked = true;
        return;
      }
    }
    curbs.occupied.set(v.bay.key, v);
  }
  function moving(v: { departingFrom?: ParkedVehicle; curbSearch?: CurbSearch }) {
    keep(v.departingFrom);
    if (!v.curbSearch) return;
    curbs.searches.add(v.curbSearch);
    if (v.curbSearch.state === 'rerouting') curbs.targets.add(v.curbSearch.target.key);
  }
  for (const p of deps.pedestriansRef.current) keep(p.vehicleHandoff);
  for (const c of deps.carsRef.current) moving(c);
  for (const b of deps.nonMotorizedVehiclesRef.current) moving(b);
}

export function curbStats(runtime: CityLifeRuntime, x?: number, y?: number, radius = 0) {
  const c = runtime.curbs;
  const global = x == null || y == null;
  const near = (t: TileCoord) => global || Math.abs(t.x - x) + Math.abs(t.y - y) <= radius;
  let capacity = c.capacity, cars = 0, bikes = 0, waiting = 0, rerouting = 0;
  if (!global && runtime.index) {
    capacity = 0;
    const size = runtime.index.gridSize;
    for (let j = Math.max(0, Math.ceil(y - radius)); j <= Math.min(size - 1, y + radius); j++) {
      const span = radius - Math.abs(j - y);
      for (let i = Math.max(0, Math.ceil(x - span)); i <= Math.min(size - 1, x + span); i++) {
        capacity += c.bays.get(j * size + i)?.length ?? 0;
      }
    }
  }
  for (const v of c.occupied.values()) {
    if (!v.bay || !near(v.bay)) continue;
    if (v.mode === 'car') cars++; else bikes++;
  }
  for (const search of c.searches) {
    if (!near(search)) continue;
    if (search.state === 'waiting') waiting++; else rerouting++;
  }
  return { capacity, occupied: cars + bikes, cars, bikes, waiting, rerouting, diversions: c.diversions };
}
