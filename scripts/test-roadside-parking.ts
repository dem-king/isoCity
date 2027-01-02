import { copyWorldGrid, freeBuildings, siteTile, withFreeBuildings } from '@/games/isocity/freeBuildings';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { dispatchHome } from '@/components/game/cityLife/rescue';
import { normalizeHealthcare, resizeHealthcare } from '@/games/isocity/realism/healthcareSave';
import { reportIllness } from '@/games/isocity/realism/healthcare';
import { buildCityIndex, findSiteAt, resolveSiteAccess } from '@/components/game/cityLife/cityIndex';
import { bindEntranceRoads, buildingEntrance, exteriorVariant } from '@/components/game/entrances';
import {
  advanceParkingCar, forEachParkedPublicCar, forEachParkedVillaCar, resetParkingVisuals,
  syncParkingReturns, syncParkingVisuals, updateParkingDynamics,
} from '@/components/game/parkingVisual';
import type { Car } from '@/components/game/types';
import { buildingLot, frontageAt, lotPoint, roadsideLot } from '@/components/game/roadsideLots';
import { findNearestRoadToBuilding, findNearestTileForMode } from '@/components/game/utils';
import { villaCarAppearance, villaCurb } from '@/components/game/villaParking';
import { board } from '@/components/game/roam/assetPacks/transport/destinations';
import { parkedCar, parkingPose } from '@/components/game/roam/assetPacks/transport/driving';
import { space } from '@/components/game/roam/assetPacks/transport/space';
import { createBuildings, villaDriveway } from '@/components/game/roam/buildings';
import { planBuildingSite } from '@/components/game/roam/buildingSite';
import { disposeGroup } from '@/components/game/roam/cityLayers';
import type { DetailSite } from '@/components/game/roam/detailBuildings';
import { createRoads } from '@/components/game/roam/landscape';
import { modelFor } from '@/components/game/roam/modelRegistry';
import { moveWalk, startWalk } from '@/components/game/roam/walkSurface';
import { resolveRealismConfig } from '@/games/isocity/config/realism';
import { computeClock } from '@/games/isocity/realism/clock';
import { getShopInventory, normalizeInventory, purchase } from '@/games/isocity/inventory';
import { activeRows } from '@/games/isocity/realism/activeRows';
import { resizeCityData } from '@/games/isocity/resizeCityData';
import { runTrafficLayer } from '@/games/isocity/realism/traffic';
import { findParkingLot, findParkingLotAt, normalizeParkingState, runParkingLayer } from '@/games/isocity/realism/parking';
import { commitFreeRoad, removeRoadEdge, type FreeRoadDraft } from '@/games/isocity/roadNet';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { motorEntrance } from '@/games/isocity/transit/frontage';
import { getParkingSpec, PARKING_BUILDING_TYPES } from '@/games/isocity/types/parking';
import { createInitialGameState, getBuildingSize, placeBuilding } from '@/lib/simulation';
import type { GameState } from '@/types/game';

function town(road?: FreeRoadDraft) {
  const state = createInitialGameState(28, '斜街停车', 'plain', 20);
  state.stats.money = 100000;
  for (const row of state.grid) for (const tile of row) {
    tile.building.type = 'grass';
    tile.zone = 'none';
    tile.heightLevel = 0;
    delete tile.terrainWater;
  }
  if (!road) return state;
  const next = commitFreeRoad(state, road);
  assert.ok(next.ok);
  return next.state;
}

const clock = computeClock(2026, 1, 5, 0), cfg = resolveRealismConfig();
const simulate = (state: GameState) => runParkingLayer(state, state.grid, state.gridSize, clock, cfg).state;
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-5, x + ' ≠ ' + y);
const diagonal = { ax: 4, ay: 4, bx: 22, by: 22 };
const base = town(diagonal);

function build(state: GameState, selectedTool: GameState['selectedTool'], x: number, y: number, yaw?: number) {
  const { draft, origin } = planBuildingSite({ ...state, selectedTool }, {
    x: Math.round(x), y: Math.round(y), aim: { x, y }, yaw,
  });
  assert.ok(origin.freeLot, selectedTool + ' 使用独立地块');
  assert.deepEqual([origin.x, origin.y], origin.freeLot.slice(0, 2));
  const b = siteTile(draft.grid, origin.x, origin.y)!.building;
  assert.equal(b.type, selectedTool);
  assert.equal(draft.grid.flat().some(t => t.building === b), false);
  Object.assign(b, { constructionProgress: 100, powered: true, watered: true });
  return { state: draft, x: origin.x, y: origin.y, b };
}

for (const type of PARKING_BUILDING_TYPES) for (const flipped of [false, true]) {
  const size = getBuildingSize(type).width;
  const across = (size / 2 + .34) * (flipped ? -1 : 1) / Math.SQRT2;
  const { state, x, y, b } = build(base, type, 12 - across, 12 + across);
  const { grid, roadNet } = state;
  b.flipped = flipped;
  assert.ok(simulate(state).lots[0].operational, type + ' 在首次渲染前也能接路');
  bindEntranceRoads(grid, roadNet);
  const lot = roadsideLot(grid, x, y)!;
  assert.ok(lot, type);
  const sites: DetailSite[] = [];
  disposeGroup(createBuildings(grid, 0, undefined, sites));
  const model = sites.find(s => s.design?.type === type)!;
  close(model.x, lot.cx);
  close(model.z, lot.cz);
  const site = space(grid, x, y, size);
  const lateral = ['parking_lot', 'parking_lot_eco', 'ev_charging_lot', 'park_and_ride'].includes(type);
  close(model.yaw + (lateral ? Math.PI / 2 : 0), lot.yaw);
  const offset = (type === 'parking_underground' ? 6.7 : type === 'parking_tower' ? -1.54 : 0) * site.m / 20;
  const front = frontageAt(grid, lot, offset);
  const gate = motorEntrance(grid, x, y, size);
  if (type !== 'bike_parking') {
    assert.ok(gate);
    assert.deepEqual([gate.x, gate.y, gate.yaw], [front.access.x, front.access.y, model.yaw]);
  } else assert.equal(gate, undefined);
  const roads = createRoads(grid, 0, undefined, roadNet);
  const gatePoint = lotPoint(lot, offset, size / 2 + .006);
  const ray = new THREE.Raycaster(new THREE.Vector3(gatePoint.x, 3, gatePoint.z), new THREE.Vector3(0, -1, 0));
  assert.ok(ray.intersectObject(roads, true).some(hit => hit.object.renderOrder === 1), type + ' 入口铺面接到路边');
  disposeGroup(roads);
  const road = { x: front.x, z: front.z, dx: front.dz, dz: -front.dx, lift: 0, slope: 0 };
  for (const [slot, spec] of getParkingSpec(type)!.slots.entries()) {
    const bay = parkedCar(grid, x, y, slot)!;
    if (!spec.hidden) {
      const u = (spec.u - size / 2) * site.m, v = spec.v - size / 2;
      const point = lotPoint(lot, lateral ? -v : u, lateral ? u : v);
      close(bay.x, point.x);
      close(bay.z, point.z);
    }
    for (const phase of ['parking', 'exiting'] as const) {
      const pose = parkingPose(grid, { lotKey: x + ',' + y, phase, slot, progress: phase === 'parking' ? 1 : 0 }, road);
      for (const key of ['x', 'z', 'dx', 'dz', 'lift'] as const) close(pose[key], bay[key]);
    }
  }
  const walkOffset = type === 'parking_underground' ? -8.5 * site.m / 20 : 0;
  const outside = lotPoint(lot, walkOffset, size / 2 + .04);
  const inside = lotPoint(lot, walkOffset, type === 'bike_parking' ? .26 : type === 'parking_tower' ? .45 : 0);
  const at = startWalk(state, outside.x, outside.z, 0)!;
  const walked = moveWalk(state, at, inside.x - at.x, inside.z - at.z);
  close(walked.x, inside.x);
  close(walked.z, inside.z);
  if (type === 'parking_underground') assert.equal(board(grid, walked)?.type, type);
}
console.log('✓ 8 种停车设施沿斜路对齐，镜像车道、车位、进出动画和步行电梯共用实际地块');

for (const kind of ['bike_lane', 'pedestrian_path', undefined] as const) {
  const state = town(kind && { ...diagonal, kind });
  for (const type of ['parking_lot', 'bike_parking'] as const) {
    const built = placeBuilding(state, 11, 13, type, null);
    built.grid[13][11].building.constructionProgress = 100;
    const result = simulate(built);
    assert.equal(result.totalCapacity, 0);
    assert.equal(result.bikeCapacity, type === 'bike_parking' && kind ? 36 : 0);
    assert.equal(result.lots[0].connected, type === 'bike_parking' && !!kind);
  }
}
{
  const blocked = town({ ax: 3, ay: 10, bx: 22, by: 10 });
  const state = placeBuilding(placeBuilding(blocked, 12, 11, 'house_small', null), 12, 12, 'parking_lot', null);
  state.grid[12][12].building.constructionProgress = 100;
  assert.equal(simulate(state).lots[0].connected, false, '车道不能穿楼');
}
console.log('✓ 无路、慢行道与隔楼道路不提供汽车车位，自行车棚允许慢行道');

{
  const { state, x, y } = build(town({ ...diagonal, ax: 0, ay: 0 }), 'parking_lot', 11.35, 12.45);
  const { grid, gridSize, roadNet } = state;
  const parking = simulate(state);
  parking.lots[0].utilization = 1 / 6;
  const moving = { current: [] as Car[] };
  resetParkingVisuals();
  syncParkingVisuals(grid, gridSize, 1, parking);
  const original = Math.random;
  try {
    Math.random = () => 0; // 固定为从地图边缘入城。
    updateParkingDynamics(1, 1, moving, grid, gridSize, () => 1);
  } finally { Math.random = original; }
  const car = moving.current[0];
  assert.ok(car?.parking);
  const street = roadsideLot(grid, x, y)!;
  assert.deepEqual(car.parking.path?.at(-1), street.front.access);
  const nextGrid = copyWorldGrid(grid);
  bindEntranceRoads(nextGrid, roadNet);
  parking.lots[0].turnover = 45;
  const next = simulate({ ...state, grid: nextGrid, parking });
  assert.ok(findParkingLot(next, x, y)!.turnover >= 45, '下一模拟步保留累计周转量');
  syncParkingVisuals(nextGrid, gridSize, 2, parking);
  assert.equal(car.parking.lotKey, `${x},${y}`);
  for (let i = 0; i < 500 && advanceParkingCar(car, .2, nextGrid, gridSize); i++) {}
  const occupied = (g: GameState['grid']) => {
    const slots: number[] = [];
    forEachParkedPublicCar(g, () => true, (cx, cy, i) => {
      assert.deepEqual([cx, cy], [x, y]);
      slots.push(i);
    });
    return slots;
  };
  assert.deepEqual(occupied(nextGrid), [0], '车位预订跨模拟步完成入场');
  syncParkingVisuals(grid, gridSize, 3, parking);
  assert.deepEqual(occupied(grid), [0], '已停车辆保持原车位');
  const removed = removeRoadEdge(state, street.front.edgeId);
  bindEntranceRoads(removed.grid, removed.roadNet);
  syncParkingVisuals(removed.grid, gridSize, 4, parking);
  assert.deepEqual(occupied(removed.grid), [], '暂停拆路时旧的运营状态不能继续显示可用车位');
  resetParkingVisuals();
}
console.log('✓ 车辆从地图边缘沿斜路驶入，跨模拟步保留预订和已停车辆，暂停拆路时停用车位');

{
  const { state, x, y, b } = build(town(), 'mansion', 11.2, 22.35, .58);
  const { grid, gridSize } = state;
  b.population = 2;
  const trip = { villaType: 'mansion' as const, toX: x, toY: y, fromX: 1, fromY: 2, at: 5 };
  syncParkingVisuals(grid, gridSize, 1, null);
  syncParkingReturns([trip]);
  const next = withFreeBuildings(state, structuredClone(state.freeBuildings!));
  syncParkingVisuals(next.grid, gridSize, 2, null);
  forEachParkedVillaCar(next.grid, [], () => assert.fail('住户外出后不能重复显示私家车'));
  syncParkingReturns([]);
  const parked: number[] = [];
  forEachParkedVillaCar(next.grid, [], car => parked.push(car.seed));
  assert.deepEqual(parked, [villaCarAppearance(11, 22).seed]);
  const home = siteTile(next.grid, x, y)!.building;
  assert.equal(modelFor(home, x, y)?.id, modelFor(b, x, y)?.id);
  assert.equal(exteriorVariant(home, x, y), 'villa');
  resetParkingVisuals();
}
console.log('✓ 别墅私家车与返程记录按独立建筑的精确坐标匹配');

for (const type of ['parking_lot', 'pool_villa'] as const) {
  const { draft, origin } = planBuildingSite({ ...base, selectedTool: type }, { x: 11, y: 13, aim: { x: 11.1, y: 13.2 } });
  const { x, y } = origin;
  assert.ok(origin.freeLot);
  Object.assign(siteTile(draft.grid, x, y)!.building, { constructionProgress: 100, powered: true, population: 2 });
  const street = roadsideLot(draft.grid, x, y)!;
  assert.ok(street);
  const attached = type === 'parking_lot' ? motorEntrance(draft.grid, x, y, 1) : villaCurb(draft.grid, x, y);
  assert.ok(attached);
  const before = buildingLot(draft.grid, x, y);
  const detached = removeRoadEdge(draft, street.front.edgeId);
  bindEntranceRoads(detached.grid, detached.roadNet);
  assert.deepEqual(buildingLot(detached.grid, x, y), before);
  assert.equal(roadsideLot(detached.grid, x, y), undefined);
  if (type === 'parking_lot') {
    assert.equal(simulate(detached).totalCapacity, 0);
    assert.deepEqual(parkedCar(detached.grid, x, y, 0), parkedCar(draft.grid, x, y, 0));
  } else {
    assert.equal(villaCurb(detached.grid, x, y), undefined);
    const bay = villaDriveway(detached.grid, x, y);
    const point = lotPoint(street, .4, .875);
    close(bay.x, point.x);
    close(bay.z, point.z);
    close(bay.reach, 0);
  }
}

for (const type of ['parking_underground', 'pool_villa'] as const) {
  const empty = town();
  empty.grid[11][10].building.type = 'road';
  for (let j = 11; j <= 16; j++) for (let i = 11; i <= 16; i++) empty.grid[j][i].heightLevel = 3;
  const { state, x, y, b } = build(empty, type, 13.13, 13.38, -.64);
  const { grid, gridSize } = state;
  b.flipped = true;
  const sites: DetailSite[] = [];
  disposeGroup(createBuildings(grid, 0, undefined, sites));
  assert.equal(sites.length, 1);
  const [site] = sites;
  close(site.x, 13.13);
  close(site.z, 13.38);
  close(site.yaw, -.64);
  close(site.base, 3 * TERRAIN_STEP_3D);
  assert.equal(site.mirror, -1);
  assert.equal(buildingEntrance(grid, x, y), null);
  assert.equal(motorEntrance(grid, x, y, 2), undefined);
  assert.equal(villaCurb(grid, x, y), undefined);
  assert.equal(findNearestRoadToBuilding(grid, gridSize, x, y), null);
  assert.equal(findNearestTileForMode(grid, gridSize, x, y, 'pedestrian'), null);
  assert.deepEqual(resolveSiteAccess(grid, gridSize, x, y, 2, 2), { door: null, curb: null, bikeCurb: null });
  const free = startWalk(state, 11, 11, 0)!;
  close(free.x, 11);
  close(free.z, 11);
  if (type === 'parking_underground') {
    assert.equal(simulate(state).totalCapacity, 0);
    const door = space(grid, x, y, 2).world([-8.5, 0, .132]);
    close(door.lift, site.base + .132 / 20);
    const lobby = startWalk(state, door.x, door.z, site.base)!;
    assert.equal(board(grid, lobby)?.type, type);
  }
}
console.log('✓ 自由地块拆路后保留姿态，车位、步行和入口使用实地高度，不吸附到远处道路');

{
  // 斜向紧挨的两块 1×1 用地中心都落在 (11, 12) 这一格内。
  const a = build(base, 'parking_lot', 10.60, 11.68);
  const b = build(a.state, 'parking_tower', a.x + Math.SQRT1_2, a.y + Math.SQRT1_2);
  assert.deepEqual([Math.round(b.x), Math.round(b.y)], [Math.round(a.x), Math.round(a.y)]);
  close(Math.hypot(a.x - b.x, a.y - b.y), 1);
  const { grid, gridSize } = b.state;
  const layer = runParkingLayer(b.state, grid, gridSize, clock, cfg, activeRows(grid));
  assert.equal(layer.state.totalCapacity, 42);
  assert.equal(layer.state.lots.length, 2);
  assert.equal(layer.stress[12 * gridSize + 11], -1, '地表不承担建筑压力');
  assert.deepEqual(Array.from(layer.stress.slice(gridSize ** 2)), [0, 0]);
  const normalized = normalizeParkingState(JSON.parse(JSON.stringify(layer.state)));
  const left = findParkingLot(normalized, a.x, a.y)!;
  const right = findParkingLot(normalized, b.x, b.y)!;
  assert.notEqual(left.key, right.key);
  assert.equal(findParkingLotAt(normalized, a.x + .28, a.y + .28), left);
  assert.equal(findParkingLotAt(normalized, b.x - .28, b.y - .28), right);
  left.turnover = 73;
  const expanded = resizeCityData({ ...b.state, parking: normalized }, gridSize + 10);
  assert.equal(findParkingLot(expanded.parking, a.x + 5, a.y + 5)?.key, left.key);
  const reordered = withFreeBuildings(b.state, [...freeBuildings(grid)].reverse());
  const snap = simulate({ ...reordered, parking: normalized });
  assert.equal(findParkingLot(snap, a.x, a.y)?.turnover, 73);
  assert.equal(findParkingLot(snap, b.x, b.y)?.turnover, 0);
}
console.log('✓ 同格内相邻独立停车场各自计算容量、压力、旋转范围与累计周转量');

{
  const home = build(base, 'pool_villa', 5.74, 7.54);
  home.b.population = 12;
  const shop = build(home.state, 'corner_bistro', 17.30, 18.42);
  shop.b.jobs = 30;
  const { state } = shop;
  const { grid, gridSize } = state;
  const index = buildCityIndex({ grid, gridSize, version: 1 });
  assert.equal(index.totalPopulation, 12);
  assert.equal(index.totalJobs, 30);
  assert.deepEqual(findSiteAt(index, home.x, home.y)?.curb, villaCurb(grid, home.x, home.y));
  assert.deepEqual(index.shops[0].door, buildingEntrance(grid, shop.x, shop.y)?.access);
  const morning: typeof clock = { ...clock, hour: 8, dayOfWeek: 1, isHoliday: false };
  const rows = activeRows(grid);
  const parking = runParkingLayer(state, grid, gridSize, morning, cfg, rows);
  assert.equal(parking.homeCarShareByFlat[gridSize ** 2], 1);
  assert.equal(parking.stress[gridSize ** 2 + 1], 1);
  const forceCar = resolveRealismConfig();
  forceCar.modeChoice.alpha.car = 100;
  const traffic = runTrafficLayer(state, grid, morning, forceCar, parking, rows);
  assert.ok(traffic.trips.length);
  for (const trip of traffic.trips) {
    assert.equal(trip.mode, 'car');
    assert.deepEqual([trip.originX, trip.originY, trip.destX, trip.destY], [home.x, home.y, shop.x, shop.y]);
    assert.ok(trip.path);
    assert.ok(trip.path.every(p => Number.isInteger(p.x) && Number.isInteger(p.y)));
    assert.deepEqual(trip.path[0], index.homes[0].curb);
    assert.deepEqual(trip.path.at(-1), index.shops[0].curb);
    assert.equal(trip.parkingSearchMinutes, parking.searchMinutesByFlat[gridSize ** 2 + 1]);
  }
  const sale = purchase({ ...state, inventory: traffic.inventory, speed: 1 }, { x: shop.x, y: shop.y, customerId: '1' });
  assert.ok(sale.receipt);
  const inventory = normalizeInventory(sale.inventory, grid, traffic.trips, state.tick);
  assert.equal(getShopInventory({ grid, inventory }, shop.x, shop.y)?.sold, 1);
}
console.log('✓ 独立住宅出发、沿街商店到访与收银沿用精确地址，车辆只经过整数道路格');

{
  const home = build(base, 'house_small', 8.3, 9.42);
  home.b.population = 2;
  const hospital = build(home.state, 'hospital', 17.9, 16.1);
  const { grid, gridSize, tick } = hospital.state;
  const index = buildCityIndex({ grid, gridSize, version: 1 });
  assert.equal(index.hospitals.length, 1);
  const book = reportIllness(hospital.state, siteTile(grid, home.x, home.y)!, 0);
  assert.ok(typeof book !== 'string');
  const van = dispatchHome(grid, index, [], { current: 1 }, undefined, book.cases[0]);
  assert.ok(typeof van !== 'string');
  assert.deepEqual([van.stationX, van.stationY], [hospital.x, hospital.y]);
  assert.deepEqual(van.path.at(-1), index.homes[0].door);
  const address = { x: hospital.x, y: hospital.y };
  book.cases[0] = { ...book.cases[0], hospital: address, vehicle: van };
  const saved = normalizeHealthcare(book, gridSize, tick)!;
  assert.deepEqual(saved.cases[0].vehicle?.rescue?.hospital, address);
  const moved = resizeHealthcare(saved, 5, gridSize + 10);
  assert.equal(moved.cases[0].vehicle?.stationX, hospital.x + 5);
  assert.equal(moved.cases[0].home?.y, home.y + 5);
}
console.log('✓ 斜街救护车从医院驶到住户门口，读档和扩城后仍能定位建筑');
