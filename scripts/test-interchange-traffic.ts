import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Mesh, Raycaster, Vector3 } from 'three';
import { createInitialGameState, buildElevatedRoad } from '@/lib/simulation';
import { buildElevatedRoadPath, planElevatedRoad } from '@/games/isocity/elevatedRoadPlan';
import { type DeckLevel, type RoadAccess, type RoadLevel } from '@/games/isocity/elevated';
import { buildRoadGraph, dijkstraMinutes, findRoadPath, layeredFlatOf, nodeAtCoord, pathNodesToCoords, roadTileKey } from '@/games/isocity/realism/roadGraph';
import { levelFromMeters, MAX_DECKS, rampSpan } from '@/games/isocity/roadHeight';
import { roadPositionKey } from '@/games/isocity/elevatedTravel';
import { migrateGameState } from '@/games/isocity/realism/state';
import { segmentSpeedRatio } from '@/games/isocity/realism/ambient';
import { computeClock } from '@/games/isocity/realism/clock';
import { runTrafficLayer } from '@/games/isocity/realism/traffic';
import { resolveRealismConfig } from '@/games/isocity/config/realism';
import type { TileCoord } from '@/games/isocity/types/realism';
import type { GameState } from '@/types/game';
import { roadPose } from '@/components/game/roam/trafficPose';
import { createRoads } from '@/components/game/roam/landscape';
import { disposeGroup } from '@/components/game/roam/cityLayers';
import { canVehicleEnterCell, findDrivingPath, getDirectionToTile, getVehicleDirectionOptionsAtLevel, levelAfterLeavingTile, vehicleElevationUnits } from '@/components/game/utils';
import { useVehicleSystems, type VehicleSystemRefs, type VehicleSystemState } from '@/components/game/vehicleSystems';
import type { Car } from '@/components/game/types';
import { commitRoadBridge, reverseRoadBridge } from '@/components/game/trackDrag';
import { getLaneFlowInfo } from '@/components/game/trafficSystem';
import { commitFreeRoad } from '@/games/isocity/roadNet/apply';
import { getFreeGridConnections } from '@/games/isocity/roadNet/gridConnections';
import { listFreeTileExitOptions, resolveFreeRoadTraversal, sampleTraversalWorld } from '@/components/game/freeRoadVehiclePath';

const size = 40;
type Point = [number, number];
const west: Point = [2, 20], east: Point = [37, 20], north: Point = [20, 2], south: Point = [20, 37];

function city(...roads: Point[]) {
  const state = createInitialGameState(size, '立交测试', 'plain', 1267);
  state.stats.money = 1e8;
  for (const row of state.grid) for (const tile of row) {
    tile.building.type = 'grass';
    tile.heightLevel = 0;
  }
  for (const [x, y] of roads) state.grid[y][x].building.type = 'road';
  return state;
}

function build(state: GameState, [ax, ay]: Point, [bx, by]: Point, height: DeckLevel, mode: RoadAccess = 'both', curved = false) {
  const bend = curved ? { cx: 23, cy: 15 } : {};
  const path = buildElevatedRoadPath(state.grid, { ax, ay, bx, by, ...bend }, height, mode);
  const plan = planElevatedRoad(state.grid, path, 'elevated_highway');
  assert.ok(plan.ok, plan.ok ? '' : plan.reason);
  const after = buildElevatedRoad(state, path, 'elevated_highway');
  assert.equal(state.stats.money - after.stats.money, plan.cost);
  return after;
}

// 比较实时车辆与模拟交通图。夹具只留一条可用路径，因此每一格及其所在高度都应一致。
function route({ grid, roadNet }: GameState, start: Point, end: Point, allowed = true) {
  const graph = buildRoadGraph(grid, size, undefined, 1);
  const from = nodeAtCoord(graph, ...start), to = nodeAtCoord(graph, ...end);
  assert.ok(from >= 0 && to >= 0);
  const driving = findDrivingPath(grid, size, ...start, ...end);
  const path = findRoadPath(graph, from, to);
  const minutes = dijkstraMinutes(graph, from, 1000).dist[layeredFlatOf(graph, to)];
  const label = start.join(',') + ' → ' + end.join(',');
  assert.equal(!!driving, allowed, '逐格寻路 ' + label);
  assert.equal(!!path, allowed, 'A* ' + label);
  assert.equal(Number.isFinite(minutes), allowed, 'Dijkstra ' + label);
  if (!path || !driving) return [];
  assert.deepEqual(driving, pathNodesToCoords(graph, path.path));
  let level: RoadLevel = 0;
  for (const [i, p] of driving.entries()) {
    assert.equal(p.level ?? 0, level);
    const q = driving[i + 1];
    if (!q) break;
    const dir = getDirectionToTile(p.x, p.y, q.x, q.y)!;
    assert.ok(getVehicleDirectionOptionsAtLevel(grid, size, p.x, p.y, level, undefined, roadNet).includes(dir));
    level = levelAfterLeavingTile(grid, size, p.x, p.y, level);
    assert.ok(canVehicleEnterCell(grid, size, q.x, q.y, dir, level));
    const pose = (progress: number) => roadPose({
      tileX: p.x, tileY: p.y, direction: dir, progress, level: p.level, path: driving, pathIndex: i,
    }, grid, roadNet);
    const left = pose(.5 - 1e-7), right = pose(.5 + 1e-7);
    assert.ok(Math.abs(left.lift - right.lift) < 1e-5, '跨格边时车身高度应连续 ' + label);
    assert.ok(Math.hypot(left.x - right.x, left.z - right.z) < 1e-5, '跨格边时车身位置应连续 ' + label);
    assert.ok(Math.hypot(left.dx - right.dx, left.dz - right.dz) < .01, '跨格边时车头朝向应连续 ' + label);
    const units = vehicleElevationUnits(grid, size, p.x, p.y, p.level ?? 0, .5);
    const e = grid[p.y][p.x].elevated;
    const expected = e?.ramp && !e.baseLevel ? units * (.36 - .006 / (e.height ?? 1)) : units ? .36 * units - .006 : 0;
    assert.ok(Math.abs(pose(0).lift - expected) < 1e-6);
  }
  assert.equal(level, 0);
  return driving;
}

// 让真实驾驶员逐帧通过分流、合流和两次以上换层，并检查车头预判没有走错出口。
function drive({ grid, roadNet }: GameState, path: TileCoord[]) {
  const [first, second] = path, last = path.at(-1)!;
  const car: Car = {
    id: 1, tileX: first.x, tileY: first.y, progress: .05, speed: .85, age: 0, maxAge: 9999,
    color: '#789abc', laneOffset: 4, direction: getDirectionToTile(first.x, first.y, second.x, second.y)!,
    driver: { path, pathIndex: 0, purpose: 'work', leg: 'outbound', homeX: first.x, homeY: first.y,
      destX: last.x, destY: last.y, arrived: false },
  };
  const ref = <T,>(current: T) => ({ current });
  const refs: VehicleSystemRefs = {
    carsRef: ref([car]), carIdRef: ref(1), carSpawnTimerRef: ref(999),
    busesRef: ref([]), busIdRef: ref(0), busSpawnTimerRef: ref(999),
    emergencyVehiclesRef: ref([]), emergencyVehicleIdRef: ref(0), emergencyDispatchTimerRef: ref(999),
    activeCrimeIncidentsRef: ref(new Map()), crimeSpawnTimerRef: ref(999),
    activeAccidentsRef: ref(new Map()), accidentSpawnTimerRef: ref(999), truckSpawnTimerRef: ref(999),
    pedestriansRef: ref([]), pedestrianIdRef: ref(0), pedestrianSpawnTimerRef: ref(999),
    trafficLightTimerRef: ref(0), trainsRef: ref([]),
  };
  const state: VehicleSystemState = {
    worldStateRef: ref({ grid, roadNet, gridSize: size, speed: 1,
      clock: computeClock(2026, 1, 7, 12) }),
    gridVersionRef: ref(0), cachedRoadTileCountRef: ref({ count: 0, gridVersion: -1 }),
    cachedIntersectionMapRef: ref({ map: new Map(), gridVersion: -1 }),
    state: { services: { police: [] }, stats: { population: 10 } }, isMobile: false,
  };
  type Systems = ReturnType<typeof useVehicleSystems>;
  let vehicles!: Systems;
  function Probe({ capture }: { capture: (systems: Systems) => void }) {
    capture(useVehicleSystems(refs, state));
    return null;
  }
  renderToStaticMarkup(createElement(Probe, { capture: (systems: Systems) => { vehicles = systems; } }));
  for (let frame = 0; frame < 1800 && !car.driver?.arrived; frame++) {
    vehicles.updateCars(.1);
    assert.ok(car.driver);
    const i = car.driver.pathIndex;
    assert.deepEqual([car.tileX, car.tileY, car.level ?? 0], [path[i].x, path[i].y, path[i].level ?? 0]);
    if (car.elevatedTurn) {
      const q = path[i + 1], r = path[i + 2];
      assert.equal(car.elevatedTurn.exitDir, getDirectionToTile(q.x, q.y, r.x, r.y));
    }
  }
  assert.ok(car.driver?.arrived);
}

for (const h of [1, 2, 3] as const) {
  const s = build(city(west, east, north, south), west, east, h);
  const forward = route(s, west, east);
  assert.equal(forward.filter(p => s.grid[p.y][p.x].elevated?.ramp).length, 4 * h);
  assert.equal(forward.find(p => p.x === 20)?.level, h);
  drive(s, route(s, east, west));
  const broken = structuredClone(s);
  delete broken.grid[20][2 + h].elevated;
  route(broken, west, east, false);
  route(broken, east, west, false);

  for (const other of [1, 2, 3] as const) {
    const crossing = build(s, north, south, other);
    route(crossing, west, east);
    route(crossing, south, north);
    const turn = route(crossing, west, south, h === other);
    if (h === other) drive(crossing, turn);
  }
  for (const access of ['entrance', 'exit'] as const) for (const reverse of [false, true]) {
    const center: Point = [20, 20];
    const branch = build(s, reverse ? center : north, reverse ? north : center, h, access, reverse);
    const [from, to] = access === 'entrance' ? [north, east] : [east, north];
    drive(branch, route(branch, from, to));
    route(branch, to, from, false);
    assert.ok(!canVehicleEnterCell(branch.grid, size, 20, 3, 'south', 0));
  }
}
console.log('✓ 三级高架双向换层、所有同层与异层交叉、双向拖建单行出入口及断坡');

{
  const plain = city(west, east);
  const positions = new Set<number>();
  for (let dm = 10; dm <= 360; dm++) {
    const level = levelFromMeters(dm / 10);
    const s = build(plain, west, east, level);
    const path = route(s, west, east);
    assert.equal(path.find(p => p.x === 20)?.level, level);
    assert.equal(path.filter(p => s.grid[p.y][p.x].elevated?.ramp).length, rampSpan(level) * 2);
    positions.add(roadPositionKey(size, 20, 20, level));
    if ([10, 71, 73, 179, 359, 360].includes(dm)) drive(s, route(s, east, west));
  }
  assert.equal(positions.size, 351);
}

{
  // 同一地块六座桥和一条地面路。相邻 6.1 米桥面不能与 6.0 米桥面平接。
  let s = city([20, 20]);
  const levels = [6, 12, 18, 24, 30, 36].map(levelFromMeters);
  for (const height of levels) {
    const path = buildElevatedRoadPath(s.grid, { ax: 15, ay: 20, bx: 25, by: 20 }, height, 'both', true);
    s = buildElevatedRoad(s, path, 'elevated_highway');
  }
  const adjacent = levelFromMeters(6.1);
  s.grid[21][20].elevated = { type: 'road', height: adjacent };
  const graph = buildRoadGraph(s.grid, size, undefined, 1);
  assert.equal(graph.nodeOf.length, size * size + 11 * MAX_DECKS + 1);
  const center = [0, ...levels].map(h => nodeAtCoord(graph, 20, 20, h));
  assert.equal(new Set(center).size, MAX_DECKS + 1);
  assert.ok(center.every(i => i >= 0));
  for (const h of levels) {
    const a = nodeAtCoord(graph, 15, 20, h), b = nodeAtCoord(graph, 25, 20, h);
    const reached = dijkstraMinutes(graph, a, 1000).reached;
    assert.ok(reached.includes(b) && reached.every(i => graph.nodeLevel[i] === h));
    assert.equal(findRoadPath(graph, a, nodeAtCoord(graph, 20, 21, adjacent)), null);
    assert.ok(!canVehicleEnterCell(s.grid, size, 20, 21, 'west', h));
  }
}
console.log('✓ 1 至 36 米全部 351 个高度的逐格寻路、六层桥面和地面路独立、避免 0.1 米误接');

for (const [lowMeters, highMeters] of [[7.5, 17.1], [8.2, 8.3], [1, 36]]) {
  const low = levelFromMeters(lowMeters), high = levelFromMeters(highMeters);
  const a: Point = [2, 11], b: Point = [37, 11], c: Point = [2, 28], d: Point = [37, 28];
  const base = build(build(city(a, b, c, d), a, b, low), c, d, high);
  for (const reverse of [false, true]) {
    const draft = { ax: 20, ay: reverse ? 28 : 11, bx: 20, by: reverse ? 11 : 28 };
    const path = buildElevatedRoadPath(base.grid, draft, reverse ? low : high, 'both', reverse, reverse ? high : low);
    const joined = buildElevatedRoad(base, path, 'elevated_highway');
    for (const [start, end, entry] of [[a, d, low], [d, a, high]] as const) {
      const driving = route(joined, start, end);
      const slope = driving.filter(p => joined.grid[p.y][p.x].elevated?.baseLevel);
      assert.equal(slope.length, rampSpan(high, low));
      assert.ok(slope.every(p => p.level === entry));
      drive(joined, driving);
    }
    const link = build(base, [20, draft.ay], [20, draft.by], high, 'link');
    drive(link, route(link, reverse ? d : a, reverse ? a : d));
    route(link, reverse ? a : d, reverse ? d : a, false);
  }
}
console.log('✓ 自定义起终高度之间自动双向变坡、分段施工、单向联络与实车通行');

for (const [low, high] of [[1, 2], [1, 3], [2, 3]] as const) {
  const a: Point = [2, 11], b: Point = [37, 11], c: Point = [2, 28], d: Point = [37, 28];
  const base = build(build(city(a, b, c, d), a, b, low), c, d, high);
  route(base, a, d, false);
  for (const up of [true, false]) for (const curved of [true, false]) {
    const lower: Point = [20, 11], upper: Point = [20, 28];
    const joined = build(base, up ? lower : upper, up ? upper : lower, high, 'link', curved);
    const [from, to] = up ? [a, d] : [d, a];
    const path = route(joined, from, to);
    drive(joined, path);
    route(joined, to, from, false);
    const ramp = path.filter(p => joined.grid[p.y][p.x].elevated?.baseLevel);
    assert.equal(ramp.length, 2 * (high - low));
    assert.ok(ramp.every(p => p.level === (up ? low : high)));
    assert.ok(!canVehicleEnterCell(joined.grid, size, 20, 12, 'west', 0));
    const broken = structuredClone(joined);
    delete broken.grid[12][20].elevated;
    route(broken, from, to, false);
  }
}
console.log('✓ 一至三层共六个方向的直线及曲线联络匝道、实际车流、出入口预判和 3D 车身接缝');

for (const height of [3, levelFromMeters(13.7)]) {
  const s = build(city(west, east), west, east, height);
  const path = route(s, west, east);
  const pathIndex = path.findIndex(p => p.x === 20);
  for (let x = 20; x < 37; x++) {
    if (!s.grid[20][x].elevated?.ramp) s.grid[20][x].building.type = 'road';
    s.grid[21][x].building.type = 'road';
  }
  s.grid[21][37].building.type = 'road';
  s.trips = [{ id: 1, mode: 'car', destType: 'home', originX: 2, originY: 20,
    destX: 37, destY: 20, path, pathIndex, departTick: 10, weight: 5 }];
  const saved = migrateGameState(JSON.parse(JSON.stringify(s)));
  assert.equal(saved.trips[0].path?.[pathIndex].level, height);
  const tick = () => runTrafficLayer(s, s.grid, computeClock(2026, 1, 7, 11), resolveRealismConfig());
  const normal = tick();
  assert.ok(normal.roadStates[roadTileKey(20, 20, height)].flow > 0);
  assert.equal(normal.roadStates['20,20'].flow, 0);
  delete s.grid[20][21].elevated;
  const blocked = tick();
  assert.equal(blocked.arrivedWeight, 0);
  assert.equal(blocked.roadStates['20,20'].flow, 0);
  assert.equal(blocked.trips.length, 0, '桥面被拆后不得直接跳到桥下地面改道');
}

{
  const speeds = { '20,20': { speed: 5, freeSpeed: 10 }, '20,20,3': { speed: 7, freeSpeed: 10 } };
  assert.equal(segmentSpeedRatio(speeds, 20, 20), .5);
  assert.equal(segmentSpeedRatio(speeds, 20, 20, .3, 1), 1);
  assert.equal(segmentSpeedRatio(speeds, 20, 20, .3, 3), .7);
  for (const kind of ['road', 'road_ramp', 'road_oneway'] as const) {
    const s = city(west, east, [20, 19]);
    for (let x = 16; x <= 24; x++) s.grid[20][x].building.type = 'water';
    const result = commitRoadBridge(s, { ax: 2, ay: 20, bx: 37, by: 20, kind });
    assert.ok(result?.ok);
    const bridge = result.state;
    route(bridge, west, east);
    route(bridge, east, west, kind === 'road');
    route(bridge, west, [20, 19], false);
    route(bridge, [20, 19], west, false);
    if (kind !== 'road') {
      assert.equal(getLaneFlowInfo(bridge.grid, size, 20, 20).dir, 'south');
      const reversed = reverseRoadBridge(bridge, 20, 20);
      route(reversed, east, west);
      route(reversed, west, east, false);
    }
    bridge.grid[20][20].building.bridgeTrackType = 'rail';
    assert.equal(nodeAtCoord(buildRoadGraph(bridge.grid, size, undefined, 1), 20, 20), -1);
  }
}
console.log('✓ 各层独立拥堵、公路桥轴向准入、单行桥调向、铁路桥禁行机动车');

// 斜路向前接弯桥，或向右接直桥。路头正好在格边时，最后一格内的线段可为零长度。
for (const [ax, ay, bx, by] of [[15, 34, 15.5, 15.5], [18, 34, 16.35, 16.5], [16, 34, 16.5, 16.12]]) {
  for (const flip of [false, true]) for (const curved of [false, true]) {
    const free = commitFreeRoad(city(), flip ? { ax: bx, ay: by, bx: ax, by: ay } : { ax, ay, bx, by });
    assert.ok(free.ok);
    const x = Math.round(bx), y = Math.round(by);
    const target = curved ? { bx: 36, by: 4, cx: x, cy: 4 } : { bx: 36, by: y };
    const plan = buildElevatedRoadPath(free.state.grid, { ax: bx, ay: by, ...target });
    const s = buildElevatedRoad(free.state, plan, 'elevated_highway');
    const foot = plan[1];
    assert.equal(s.grid[foot.y][foot.x].building.type, 'road');
    const link = getFreeGridConnections(s.roadNet!, s.grid, x, y).find(l => l.gx === foot.x && l.gy === foot.y);
    assert.ok(link && Math.hypot(link.x - bx, link.y - by) < 1e-6);
    const streets = createRoads(s.grid, 0, undefined, s.roadNet);
    const asphalt = streets.children.find(c => c.renderOrder === 2);
    assert.ok(asphalt instanceof Mesh);
    const ray = new Raycaster();
    for (let k = 1; k < 20; k++) {
      ray.set(new Vector3(bx + (foot.x - bx) * k / 20, 1, by + (foot.y - by) * k / 20), new Vector3(0, -1, 0));
      assert.ok(ray.intersectObject(asphalt).length, '路头到坡脚之间应连续铺有路面');
    }
    disposeGroup(streets);
    const start: Point = [ax, ay], end: Point = [target.bx, target.by];
    const path = route(s, start, end);
    const i = path.findIndex(p => p.x === foot.x && p.y === foot.y);
    assert.deepEqual(path[i - 1], { x, y }, '引道只接路头，不能在同一条斜路的上一格抄近路');
    const entry = getDirectionToTile(path[i - 2].x, path[i - 2].y, x, y)!;
    const options = listFreeTileExitOptions(s.roadNet, x, y, entry, free.edgeId, s.grid);
    assert.ok(options.some(o => o.exitDir === link.dir));
    const traversal = resolveFreeRoadTraversal(s.roadNet, s.grid, x, y, entry, link.dir);
    assert.ok(traversal);
    const tail = sampleTraversalWorld(traversal, 1);
    assert.ok(Math.hypot(tail.x - foot.x, tail.y - foot.y) < 1e-6);
    drive(s, path);
    drive(s, route(s, end, start));
  }
}
console.log('✓ 自由路端点贴格边、斜路转高架、连接臂位置和双向实车通行');
