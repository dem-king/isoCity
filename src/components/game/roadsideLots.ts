import { crossesSegment, fixedLot, inBounds, lotCells, lotRadius, makeLot, MAX_FREE_SIZE, nearbyFixedLots, overlaps,
  type BuildingLot, type FreeLot, type LotPose, type Square } from '@/games/isocity/freeLots';
import { freeBuildingAt, freeBuildings, siteTile } from '@/games/isocity/freeBuildings';
import { terrainBuildError, terrainToolKind } from '@/games/isocity/terrainBuild';
export type { BuildingLot, LotPose } from '@/games/isocity/freeLots';
import { edgeEndpoints, getFreeRoadTileGeoms, type RoadNet, type TileRoadGeom } from '@/games/isocity/roadNet';
import { terrainLevel } from '@/games/isocity/terrain';
import { isCarRoadType, isPedestrianWalkableType, isRoadType, type RoadBuildingType } from '@/lib/roadTypes';
import { isCarParkingType, PARKING_BUILDING_TYPES } from '@/games/isocity/types/parking';
import { getBuildingSize } from '@/lib/buildingSize';
import type { BuildingType, Tile } from '@/types/game';
import { RESIDENTIAL_BUILDINGS, COMMERCIAL_BUILDINGS, INDUSTRIAL_BUILDINGS } from '@/games/isocity/types/buildings';
import { LANDMARK_DEFINITION_LIST } from '@/games/isocity/types/landmarks';
import { createBuildingOriginFinder } from './buildingHelpers';
import { hasCivicDoor } from './cityLife/civicPlans';
import { streetEdge } from './streetDimensions';

type Span = { x: number; y: number; geom: TileRoadGeom; stride: number };
type Foot = {
  x: number; z: number; dx: number; dz: number; distance: number;
  kind: RoadBuildingType; edgeId: string; access: { x: number; y: number };
};
export type RoadsideLot = BuildingLot & { front: Foot };

// 自动分区及旧存档的沿街求解范围。新建地块独立保存位置。
const MAX_SIZE = 3;
// 旧版 streetAim 最多从邻近两圈选址，兼容存档中的两格加一格偏移。
const MAX_LOT_SHIFT = Math.hypot(2, 1);
const SETBACK = .012;

// 码头、交通设施、围栏等有专用朝向及接驳规则，不能跟着附近的道路转动。
const buildings = new Set<BuildingType>([
  ...RESIDENTIAL_BUILDINGS, ...COMMERCIAL_BUILDINGS, ...INDUSTRIAL_BUILDINGS,
  ...PARKING_BUILDING_TYPES,
  'power_plant', 'water_tower', 'green_energy_plant', 'office_building_small',
  'industrial_complex', 'chemical_plant', 'eco_factory',
]);
for (const { type, group } of LANDMARK_DEFINITION_LIST) {
  if (['residential', 'commercial', 'industrial', 'skyscraper'].includes(group)) buildings.add(type);
}

export function canFaceStreet(type: BuildingType) {
  return buildings.has(type) || hasCivicDoor(type);
}

export function lotPoint(lot: LotPose, u: number, v: number) {
  return { x: lot.cx + u * lot.dz + v * lot.dx, z: lot.cz - u * lot.dx + v * lot.dz };
}

function crosses(lot: Square, { geom: { kind, pts }, stride }: Span) {
  for (let i = stride; i < pts.length; i += stride) {
    if (crossesSegment(lot, pts[i - stride], pts[i - stride + 1], pts[i], pts[i + 1], streetEdge(kind))) return true;
  }
  return false;
}

function streets(grid: Tile[][], net: RoadNet, cx: number, cz: number, radius: number) {
  const spans: Span[] = [];
  for (let y = Math.ceil(cz - radius); y <= cz + radius; y++) {
    for (let x = Math.ceil(cx - radius); x <= cx + radius; x++) {
      const t = grid[y]?.[x];
      if (!t?.roadEdgeId || t.terrainSpan || !isRoadType(t.building.type)) continue;
      for (const geom of getFreeRoadTileGeoms(net, x, y)) {
        if (geom.len > 1e-8) spans.push({ x, y, geom, stride: net.edges[geom.edgeId].curve === 'line' ? geom.pts.length - 2 : 2 });
      }
    }
  }
  return spans;
}

function nearest(spans: Span[], cx: number, cz: number, edge?: string) {
  const hits = new Map<string, Foot>();
  for (const { x, y, stride, geom: { pts, kind, edgeId } } of spans) {
    if (edge && edgeId !== edge) continue;
    for (let i = stride; i < pts.length; i += stride) {
      const a = pts[i - stride], b = pts[i - stride + 1], tx = pts[i] - a, tz = pts[i + 1] - b;
      const len = Math.hypot(tx, tz);
      if (len < 1e-8) continue;
      const t = Math.max(0, Math.min(1, ((cx - a) * tx + (cz - b) * tz) / (len * len)));
      const px = a + t * tx, pz = b + t * tz, distance = Math.hypot(px - cx, pz - cz);
      if (distance >= (hits.get(edgeId)?.distance ?? Infinity)) continue;
      const side = (px - cx) * tz - (pz - cz) * tx < 0 ? -1 : 1;
      hits.set(edgeId, { x: px, z: pz, dx: side * tz / len, dz: -side * tx / len,
        distance, kind, edgeId, access: { x, y } });
    }
  }
  return [...hits.values()].sort((a, b) => a.distance - b.distance);
}

// 无专用泊位、跑道、轨道或动态游乐设施的普通公共建筑也可直接手建。
const manualBuildings = new Set<BuildingType>([
  'satellite_station', 'research_lab', 'data_center', 'future_city', 'recycling_center',
  'logistics_center', 'sewage_treatment', 'water_treatment', 'water_recycling', 'shield_dome',
  'heavy_factory', 'high_tech_complex', 'science_dome', 'clock_tower_hall', 'grand_theater',
  'aquarium_house', 'star_cinema', 'city_courthouse', 'grand_department_store', 'waste_transfer_station',
  'tech_campus', 'cabin_house', 'mountain_lodge', 'farmhouse', 'farmers_market', 'farm_winery',
  'park', 'park_large', 'community_garden', 'pond_park', 'woodland_pond', 'greenhouse_garden',
  'campground', 'mountain_trailhead', 'observation_tower', 'amphitheater', 'skate_park',
  'basketball_courts', 'tennis', 'clay_tennis_court', 'twin_tennis_courts', 'soccer_field_small',
  'baseball_field_small', 'bleachers_field', 'central_sports_park', 'swimming_pool', 'stadium',
  'football_field', 'baseball_stadium', 'modern_football_stadium', 'mini_golf_course',
]);

export function supportsFreeLot(type: BuildingType) {
  if (!canFaceStreet(type) && !manualBuildings.has(type)) return false;
  const { width, height } = getBuildingSize(type);
  return width === height && width <= MAX_FREE_SIZE;
}

function canConnect(type: BuildingType, kind: RoadBuildingType) {
  return isPedestrianWalkableType(kind) && (type === 'bike_parking' ||
    kind !== 'bike_lane' && (!isCarParkingType(type) || isCarRoadType(kind)));
}

// 自由选址也兼容旧的方格道路。仅手建地块解析这些路段，以免改变旧存档的沿街排列。
function siteStreets(grid: Tile[][], net: RoadNet | undefined, cx: number, cz: number, radius: number) {
  const spans = net ? streets(grid, net, cx, cz, radius) : [];
  for (let y = Math.ceil(cz - radius); y <= cz + radius; y++) {
    for (let x = Math.ceil(cx - radius); x <= cx + radius; x++) {
      const t = grid[y]?.[x];
      if (!t || t.roadEdgeId || t.terrainSpan || !isRoadType(t.building.type)) continue;
      const kind = t.building.type;
      const east = isRoadType(grid[y][x + 1]?.building.type) || isRoadType(grid[y][x - 1]?.building.type);
      const south = isRoadType(grid[y + 1]?.[x]?.building.type) || isRoadType(grid[y - 1]?.[x]?.building.type);
      if (east || !south) spans.push({ x, y, stride: 2, geom: { edgeId: 'row/' + y, kind, len: 1,
        pts: [x - .5, y, x + .5, y], inDir: 'east', outDir: 'east' } });
      if (south || !east) spans.push({ x, y, stride: 2, geom: { edgeId: 'col/' + x, kind, len: 1,
        pts: [x, y - .5, x, y + .5], inDir: 'south', outDir: 'south' } });
    }
  }
  return spans;
}

/** 吸附只提供选址建议。手动指定朝向时，指针直接决定地块中心。 */
export function* sitePoses(grid: Tile[][], net: RoadNet | undefined, type: BuildingType, cx: number, cz: number, yaw?: number): Generator<FreeLot> {
  if (yaw !== undefined) {
    yield [cx, cz, yaw];
    return;
  }
  const { width } = getBuildingSize(type);
  const spans = siteStreets(grid, net, cx, cz, width / 2 + 2.5);
  const hits = nearest(spans, cx, cz);
  if (hits.some(h => h.distance < streetEdge(h.kind))) return;
  for (const front of hits) {
    const { dx, dz, kind, distance } = front;
    if (!canConnect(type, kind)) continue;
    const target = width / 2 + streetEdge(kind) + SETBACK;
    if (distance > target + 1 || Math.abs((front.x - cx) * dz - (front.z - cz) * dx) > .05) continue;
    const angle = Math.atan2(dx, dz);
    const bend = net?.edges[front.edgeId]?.curve === 'quad';
    for (const extra of bend ? [0, .04, .1, .2] : [0]) {
      const x = front.x - dx * (target + extra), z = front.z - dz * (target + extra);
      yield [x, z, angle];
      if (bend) continue;
      // 与相邻同向地块直接共边，不将滑动距离量化为格子或固定步长。
      const slides: number[] = [];
      for (const other of nearbyFixedLots(grid, x, z, width / 2 + .5)) {
        if (Math.abs(dx * other.dz - dz * other.dx) > 1e-5) continue;
        const along = (other.cx - x) * dz - (other.cz - z) * dx;
        const shift = along - Math.sign(along) * (width + other.size) / 2;
        if (Math.abs(shift) > 1e-6 && Math.abs(shift) < .45) slides.push(shift);
      }
      for (const s of slides.sort((a, b) => Math.abs(a) - Math.abs(b))) yield [x + dz * s, z - dx * s, angle];
    }
  }
  yield [cx, cz, 0];
}

/** 正面已接通才报告临街。拆路、改路不会重新投影已建好的地块。 */
function fixedFront(grid: Tile[][], net: RoadNet | undefined, lot: BuildingLot): RoadsideLot | undefined {
  const { cx, cz, dx, dz, x, y, size } = lot;
  const type = siteTile(grid, x, y)!.building.type;
  const spans = siteStreets(grid, net, cx, cz, size / 2 + 2);
  for (const front of nearest(spans, cx, cz)) {
    if (!canConnect(type, front.kind) || front.dx * dx + front.dz * dz < .98 ||
        Math.abs((front.x - cx) * dz - (front.z - cz) * dx) > .22 ||
        front.distance > size / 2 + streetEdge(front.kind) + .32 ||
        terrainLevel(grid[front.access.y][front.access.x]) !== terrainLevel(grid[Math.round(cz)][Math.round(cx)])) continue;
    return { ...lot, front };
  }
}

// 只做实地几何和地形检测，任何建筑都不需要向地形格申请位置。
export function canPlaceFreeLot(grid: Tile[][], net: RoadNet | undefined, type: BuildingType, pose: FreeLot): boolean {
  return !freeLotPlacementError(grid, net, type, pose);
}

export function freeLotPlacementError(grid: Tile[][], net: RoadNet | undefined, type: BuildingType, pose: FreeLot): string | undefined {
  if (!pose.every(Number.isFinite)) return '位置或朝向无效';
  const [cx, cz] = pose;
  const size = getBuildingSize(type).width;
  const lot = makeLot(cx, cz, size, pose);
  if (!inBounds(lot, grid.length)) return '超出城市边界';
  const radius = lotRadius(lot);
  if (siteStreets(grid, net, cx, cz, radius + 1.5).some(s => crosses(lot, s))) return '占用道路';
  const level = terrainLevel(grid[Math.round(cz)][Math.round(cx)]);
  const ownerAt = createBuildingOriginFinder(grid, grid.length);
  const terrainKind = terrainToolKind(type);
  for (const { x, y } of lotCells(lot)) {
    const t = grid[y]?.[x];
    if (!t) return '超出城市边界';
    if (t.terrainWater || t.building.type === 'water') return '地块伸入水面';
    if (t.elevated || t.terrainSpan || t.hasRailOverlay || t.building.type === 'rail' || t.building.type === 'bridge') return '与桥隧或轨道重叠';
    if (terrainLevel(t) !== level || terrainBuildError(grid, x, y, 1, 1, terrainKind)) return '请先平整地形';
    if (isRoadType(t.building.type) || t.building.type === 'grass' || t.building.type === 'tree') continue;
    const owner = t.building.type === 'empty' ? ownerAt(x, y) : null;
    if (!roadsideLot(grid, owner?.originX ?? x, owner?.originY ?? y)) return '与已有设施重叠';
  }
  for (const other of nearbyFixedLots(grid, cx, cz, radius)) if (overlaps(other, lot)) return '与相邻地块重叠';
  // 旧存档与自动分区的建筑可能已从原格移出，检查附近的真实占地。
  const reach = radius + MAX_SIZE / Math.SQRT2 + MAX_LOT_SHIFT;
  for (let y = Math.ceil(cz - reach - 1); y <= cz + reach; y++) for (let x = Math.ceil(cx - reach - 1); x <= cx + reach; x++) {
    const b = grid[y]?.[x]?.building;
    if (!b || b.freeLot || !canFaceStreet(b.type)) continue;
    const other = roadsideLot(grid, x, y);
    if (other && overlaps(other, lot)) return '与相邻地块重叠';
  }
}

function lotDistance(lot: BuildingLot, x: number, z: number) {
  const u = x - lot.cx, v = z - lot.cz;
  return Math.max(Math.abs(u * lot.dz - v * lot.dx), Math.abs(u * lot.dx + v * lot.dz)) - lot.size / 2;
}

type Proposal = RoadsideLot & { originalGap: number; needs?: Set<number> };

function clear(grid: Tile[][], lot: Proposal) {
  const { cx, cz, dx, dz, x, y, size } = lot;
  const level = terrainLevel(grid[y][x]);
  const radius = (Math.abs(dx) + Math.abs(dz)) * size / 2 + .5;
  for (let j = Math.ceil(cz - radius); j <= cz + radius; j++) for (let i = Math.ceil(cx - radius); i <= cx + radius; i++) {
    if (!overlaps(lot, { cx: i, cz: j, dx: 0, dz: 1, size: 1 })) continue;
    const t = grid[j]?.[i];
    if (!t || t.terrainSpan || t.elevated || t.terrainWater || t.hasRailOverlay || terrainLevel(t) !== level) return false;
    if (i >= x && i < x + size && j >= y && j < y + size) continue;
    if (t.building.freeLot || t.roadEdgeId && isRoadType(t.building.type)) continue; // 实际边界单独检查。
    if (t.building.type === 'grass' && t.zone === 'none') continue;
    // 斜街连排时会扫过邻楼原格的一角。只有该邻楼也能安全对齐，才允许腾出这部分。
    const owner = t.building.type === 'empty' ? createBuildingOriginFinder(grid, grid.length)(i, j) : null;
    const type = owner?.buildingType ?? t.building.type;
    if (!canFaceStreet(type)) return false;
    (lot.needs ??= new Set()).add((owner?.originY ?? j) * grid.length + (owner?.originX ?? i));
  }
  for (const other of nearbyFixedLots(grid, cx, cz, radius)) if (overlaps(lot, other)) return false;
  return true;
}

// 连排地块的前后角在弯道上会相互挤压。二次曲线的二阶导数在法线
// 上的符号决定向哪边展开。以半对角线为限，接近 45° 时平滑减到零，
// 避免切换主轴时跳位。只是候选位置，仍需检查四边和全部相邻地块。
function curveSpread(net: RoadNet, front: Foot, size: number) {
  const edge = net.edges[front.edgeId];
  if (edge.curve !== 'quad') return 0;
  const ends = edgeEndpoints(net, edge);
  if (!ends?.ctrl) return 0;
  const { a, b, ctrl } = ends, { dx, dz } = front;
  const bend = Math.sign((a.x + b.x - 2 * ctrl.x) * dx + (a.y + b.y - 2 * ctrl.y) * dz);
  const tilt = Math.abs(dz) > Math.abs(dx) ? dx : dz;
  return -bend * (size / Math.SQRT2) * tilt * (1 - 2 * tilt ** 2) ** 3;
}

// 在直路上可以沿切线滑动，不改变朝向和退距。先尝试原位，只有局部
// 冲突才会继续枚举。手动点选时还可以利用道路栅格露出的地面。
function* offsets(preferred: number, slide: boolean) {
  yield preferred;
  if (!slide) return;
  if (preferred) yield 0;
  for (let step = 1; step <= 20; step++) {
    yield step / 20;
    yield -step / 20;
  }
}

function* candidates(grid: Tile[][], net: RoadNet, x: number, y: number, size: number): Generator<Proposal> {
  const level = terrainLevel(grid[y][x]);
  for (let j = y; j < y + size; j++) for (let i = x; i < x + size; i++) {
    if (terrainLevel(grid[j]?.[i]) !== level) return;
  }
  const cx = x + (size - 1) / 2, cz = y + (size - 1) / 2;
  const { type, streetAim } = grid[y][x].building;
  const ax = cx + (streetAim?.[0] ?? 0), az = cz + (streetAim?.[1] ?? 0);
  const limit = streetAim ? MAX_LOT_SHIFT : 1;
  const spans = streets(grid, net, cx, cz, size / Math.SQRT2 + limit + 1);
  const fronts = nearest(spans, ax, az).filter(({ kind }) => isPedestrianWalkableType(kind) &&
    (type === 'bike_parking' || (kind !== 'bike_lane' && (!isCarParkingType(type) || isCarRoadType(kind)))));
  for (const front of fronts) {
    const { dx, dz, distance, kind } = front;
    const target = size / 2 + streetEdge(kind) + SETBACK;
    if (terrainLevel(grid[front.access.y][front.access.x]) !== level) continue;
    // 越过断头路端点时不把附近建筑拖到路头。
    if (distance > target + 1 || Math.abs((front.x - ax) * dz - (front.z - az) * dx) > .05) continue;
    // 隐藏的逻辑原点和可见地块必须在同一侧。
    const depth = (front.x - cx) * dx + (front.z - cz) * dz;
    if (depth <= 0 || Math.abs(depth - target) > limit + .2) continue;
    const straight = net.edges[front.edgeId].curve === 'line';
    // 路口的单格建筑尽量同时贴住两条人行道，避免留下不足一格的边角。
    const side = !streetAim && straight && size === 1 && fronts.find(f => net.edges[f.edgeId].curve === 'line' &&
      Math.abs(dx * f.dx + dz * f.dz) < .02 && f.distance < size / 2 + streetEdge(f.kind) + .6);
    const alongX = Math.abs(dz) > Math.abs(dx);
    // 接近对角线时两轴分量相近。多格地块直接垂直投影，避免锁定
    // 一条轴把前移放大成横移，在平行道路间挤到另一排。
    const lock = Math.abs(Math.abs(dz) - Math.abs(dx)) > (straight && size > 1 ? .12 : 1e-6);
    const spread = curveSpread(net, front, size);
    for (const extra of straight ? [0] : [0, .04, .1, .2]) {
      const shift = distance - target - extra;
      // 一般连排锁定变化较大的坐标，保证相邻格沿街间距。
      const preferred = streetAim ? 0 : side ? (side.distance - size / 2 - streetEdge(side.kind) - SETBACK) * (side.dx * dz - side.dz * dx)
        : !lock ? 0 : alongX ? (spread - dx * shift) / dz : (dz * shift - spread) / dx;
      for (const along of offsets(preferred, straight)) {
        const px = ax + dx * shift + dz * along, pz = az + dz * shift - dx * along;
        if (Math.hypot(px - cx, pz - cz) > limit + 1e-6) continue;
        const foot = along ? nearest(spans, px, pz, front.edgeId)[0] : { ...front, distance: target + extra };
        if (!foot || Math.abs((foot.x - px) * dz - (foot.z - pz) * dx) > .05) continue;
        const lot = { x, y, size, cx: px, cz: pz, dx, dz, yaw: Math.atan2(dx, dz),
          front: foot, originalGap: distance - target };
        if (!spans.some(span => crosses(lot, span)) && clear(grid, lot)) yield lot;
      }
    }
  }
}

// 以不可变的网格快照和道路几何为准，只计算请求到的地块，不遍历整座城市。
type Layout = { net: RoadNet; first: Map<number, Proposal | null>; fitted: Map<number, Proposal>; lots: Map<number, RoadsideLot | null> };
const layouts = new WeakMap<Tile[][], Layout>();
// 人口、车辆和施工进度也会生成新快照。没有地块或路网变更时复用布局。
function sameParcels(a: Tile[][], b: Tile[][]) {
  if (a.length !== b.length) return false;
  const prev = freeBuildings(a), next = freeBuildings(b);
  if (prev.length !== next.length) return false;
  if (prev !== next && next.some((lot, i) => lot.id !== prev[i].id ||
      lot.type !== prev[i].type || lot.freeLot !== prev[i].freeLot)) return false;
  for (let y = 0; y < a.length; y++) {
    if (a[y] === b[y]) continue;
    for (let x = 0; x < a.length; x++) {
      const t = a[y][x], u = b[y][x];
      if (t !== u && (t.building.type !== u.building.type || t.building.freeLot !== u.building.freeLot || t.zone !== u.zone || t.roadEdgeId !== u.roadEdgeId ||
          t.building.streetAim?.[0] !== u.building.streetAim?.[0] || t.building.streetAim?.[1] !== u.building.streetAim?.[1] ||
          t.heightLevel !== u.heightLevel || t.terrainWater !== u.terrainWater || t.terrainSpan !== u.terrainSpan ||
          t.hasRailOverlay !== u.hasRailOverlay || !!t.elevated !== !!u.elevated)) return false;
    }
  }
  return true;
}

export function bindRoadsideLots(grid: Tile[][], net?: RoadNet, previous?: Tile[][]) {
  if (layouts.get(grid)?.net === net) return false;
  const old = previous && layouts.get(previous);
  if (previous && old && old.net === net && sameParcels(grid, previous)) layouts.set(grid, old);
  else if (net) layouts.set(grid, { net, first: new Map(), fitted: new Map(), lots: new Map() });
  else layouts.delete(grid);
  return true;
}

// 连排依赖可能越过分区边界。邻格范围之外也只检查上次实际用过的地块。
export function changedRoadsideLots(before: Tile[][], after: Tile[][], refresh: (x: number, y: number) => void) {
  const prior = layouts.get(before);
  if (!prior || prior === layouts.get(after) || before.length !== after.length) return;
  for (const [k, old] of prior.lots) {
    if (k < 0) continue; // 独立实体由场景按编号比较快照。
    const x = k % after.length, y = Math.floor(k / after.length);
    const lot = roadsideLot(after, x, y);
    if (old?.cx !== lot?.cx || old?.cz !== lot?.cz || old?.yaw !== lot?.yaw) refresh(x, y);
  }
}

function firstChoice(grid: Tile[][], layout: Layout, x: number, y: number) {
  const type = grid[y]?.[x]?.building.type;
  if (!type || grid[y][x].building.freeLot || !canFaceStreet(type)) return;
  const key = y * grid.length + x;
  if (!layout.first.has(key)) {
    const { width, height } = getBuildingSize(type);
    const lot = width === height && width <= MAX_SIZE && candidates(grid, layout.net, x, y, width).next().value;
    layout.first.set(key, lot || null);
  }
  return layout.first.get(key);
}

function* neighbors(grid: Tile[][], layout: Layout, lot: Proposal, reach: number) {
  const radius = (lot.size + MAX_SIZE) / Math.SQRT2 + reach;
  const low = radius + (MAX_SIZE - 1) / 2;
  for (let j = Math.ceil(lot.cz - low); j <= lot.cz + radius; j++) for (let i = Math.ceil(lot.cx - low); i <= lot.cx + radius; i++) {
    if (i === lot.x && j === lot.y) continue;
    const other = firstChoice(grid, layout, i, j);
    if (other) yield other;
  }
}

// 只把首选地块互相挤压的邻楼放在一起求解。相对的两排即使进深
// 略有不足，也可以沿街错开。限定组数和尝试次数，密集城区仍可实时预览。
function fittedChoice(grid: Tile[][], layout: Layout, lot: Proposal) {
  const keyOf = (p: Proposal) => p.y * grid.length + p.x;
  const key = keyOf(lot);
  const known = layout.fitted.get(key);
  if (known) return known;
  const group = new Set([lot]);
  for (const p of group) {
    for (const other of neighbors(grid, layout, p, MAX_LOT_SHIFT)) {
      if (overlaps(p, other)) group.add(other);
      if (group.size > 6) {
        layout.fitted.set(key, lot);
        return lot;
      }
    }
  }
  if (group.size === 1) {
    layout.fitted.set(key, lot);
    return lot;
  }

  const manual = (p: Proposal) => Number(!!grid[p.y][p.x].building.streetAim);
  const order = [...group].sort((a, b) => b.size - a.size || manual(a) - manual(b) || keyOf(a) - keyOf(b));
  const options = order.map(p => {
    const fixed = [...neighbors(grid, layout, p, 3 * MAX_LOT_SHIFT)].filter(other => !group.has(other));
    return [...candidates(grid, layout.net, p.x, p.y, p.size)].filter(q =>
      !fixed.some(other => overlaps(q, other)) &&
      (!q.needs || [...q.needs].every(k => firstChoice(grid, layout, k % grid.length, Math.floor(k / grid.length)))));
  });
  const chosen: Proposal[] = [];
  let budget = 1024;
  function fit(remaining: Proposal[][]): boolean {
    if (!remaining.length) return true;
    const [current, ...others] = remaining;
    for (const option of current) {
      if (--budget < 0) return false;
      // 任意一栋没有可行位置就提前换方案，避免穷举后面数栋的组合。
      const next = others.map(list => list.filter(p => !overlaps(p, option)));
      if (next.some(list => !list.length)) continue;
      chosen.push(option);
      if (fit(next)) return true;
      chosen.pop();
    }
    return false;
  }
  const ok = fit(options);
  order.forEach((p, i) => layout.fitted.set(keyOf(p), ok ? chosen[i] : p));
  return layout.fitted.get(key)!;
}

// 仍然无法同时排下时，优先保留离路近的一栋。用原点打破平局，结果与加载顺序无关。
function winsSpace(grid: Tile[][], layout: Layout, lot: Proposal, key: number) {
  for (const base of neighbors(grid, layout, lot, MAX_LOT_SHIFT)) {
    const other = fittedChoice(grid, layout, base);
    if (!overlaps(lot, other)) continue;
    const diff = other.originalGap - lot.originalGap;
    if (diff < -1e-6 || Math.abs(diff) <= 1e-6 && other.y * grid.length + other.x < key) return false;
  }
  return true;
}

export function roadsideLot(grid: Tile[][], x: number, y: number): RoadsideLot | undefined {
  const layout = layouts.get(grid);
  const entity = freeBuildingAt(grid, x, y);
  if (!entity && !grid[y]?.[x]) return;
  if (!layout) {
    const lot = fixedLot(grid, x, y);
    return lot && fixedFront(grid, undefined, lot);
  }
  const key = entity ? -entity.id : y * grid.length + x;
  if (layout.lots.has(key)) return layout.lots.get(key) ?? undefined;
  const fixed = fixedLot(grid, x, y);
  if (fixed) {
    const connected = fixedFront(grid, layout.net, fixed);
    layout.lots.set(key, connected ?? null);
    return connected;
  }
  const lot = firstChoice(grid, layout, x, y);
  if (!lot) return;
  // 依赖可成环，整组校验通过再缓存。失败只否决当前请求，不能误伤另一排。
  const group = new Set([key]);
  for (const k of group) {
    if (layout.lots.get(k)) continue;
    const base = firstChoice(grid, layout, k % grid.length, Math.floor(k / grid.length));
    const next = base && fittedChoice(grid, layout, base);
    if (!next || layout.lots.has(k) || !winsSpace(grid, layout, next, k)) {
      layout.lots.set(key, null);
      return;
    }
    next.needs?.forEach(origin => group.add(origin));
  }
  for (const k of group) layout.lots.set(k, layout.fitted.get(k)!);
  return layout.lots.get(key)!;
}

export function buildingLot(grid: Tile[][], x: number, y: number): BuildingLot | undefined {
  return fixedLot(grid, x, y) ?? roadsideLot(grid, x, y);
}

const doorProjections = new WeakMap<RoadsideLot, Map<number, Foot>>();
/** 偏心门、镜像门要沿门前的路段再投影一次，不能接到路口的另一条街。 */
export function frontageAt(grid: Tile[][], lot: RoadsideLot, u: number) {
  let projections = doorProjections.get(lot);
  const known = projections?.get(u);
  if (known) return known;
  const p = lotPoint(lot, u, lot.size / 2);
  const net = layouts.get(grid)?.net;
  const hit = u ? nearest(siteStreets(grid, net, p.x, p.z, 1.5), p.x, p.z, lot.front.edgeId)[0] : undefined;
  const foot = hit ?? { ...lot.front, distance: Math.hypot(lot.front.x - p.x, lot.front.z - p.z) };
  if (!projections) {
    projections = new Map();
    doorProjections.set(lot, projections);
  }
  projections.set(u, foot);
  return foot;
}

/** 拾取和步行先按真实地块命中，再回查模拟原点。 */
export function roadsideLotAt(grid: Tile[][], x: number, z: number) {
  for (const lot of nearbyFixedLots(grid, x, z, 0)) if (lotDistance(lot, x, z) <= 0) return lot;
  if (!layouts.has(grid)) return;
  const high = MAX_SIZE / Math.SQRT2 + MAX_LOT_SHIFT;
  const low = high + (MAX_SIZE - 1) / 2;
  for (let j = Math.max(0, Math.ceil(z - low)); j <= z + high && j < grid.length; j++) {
    for (let i = Math.max(0, Math.ceil(x - low)); i <= x + high && i < grid.length; i++) {
      if (grid[j][i].building.freeLot) continue;
      const lot = roadsideLot(grid, i, j);
      if (lot && lotDistance(lot, x, z) <= 0) return lot;
    }
  }
}
