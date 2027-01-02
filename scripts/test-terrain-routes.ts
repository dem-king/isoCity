import assert from 'node:assert/strict';
import {
  bulldozeTile, createInitialGameState, expandGrid, generateRandomAdvancedCity, getBuildingSize,
  placeBuilding, placeSubway, placeWaterTerraform, placeZoneArea, shrinkGrid, simulateTick,
} from '@/lib/simulation';
import { captureBlueprint, validateBlueprintPlacement } from '@/games/isocity/blueprints';
import { planElevatedRoad } from '@/games/isocity/elevatedRoadPlan';
import { validateFreeRoadDraft } from '@/games/isocity/roadNet';
import { buildRoadGraph, findRoadPath, nearestRoadNode, nodeAtCoord } from '@/games/isocity/realism/roadGraph';
import { routeLevel, sampleTerrain, terrainLevel } from '@/games/isocity/terrain';
import { terrainBuildError, terrainToolKind } from '@/games/isocity/terrainBuild';
import { applyTerrainRoute, planTerrainRoute } from '@/games/isocity/terrainRoutes';
import { trackPreview } from '@/components/game/trackDrag';
import { findDrivingPath, findPathForMode, findPathOnRoads } from '@/components/game/utils';
import { resolveSiteAccess } from '@/components/game/cityLife/cityIndex';
import { findRoadAccess } from '@/games/isocity/transit/busNetwork';
import { hasRoadAccess } from '@/games/isocity/realism/parking';
import { resizeCityData } from '@/games/isocity/resizeCityData';
import { TICKS_PER_DAY } from '@/games/isocity/config/realism';
import { TOOL_INFO, type GameState } from '@/types/game';

function emptyCity(size = 32): GameState {
  const state = createInitialGameState(size, '山城', 'plain', 834);
  for (const row of state.grid) for (const tile of row) {
    tile.building.type = 'grass';
    tile.heightLevel = 0;
  }
  state.stats.money = 50000;
  state.waterBodies = [];
  return state;
}

{
  const state = emptyCity();
  const { grid } = state;
  grid[7][5].heightLevel = 3;
  const start = { x: 4, y: 7 }, end = { x: 8, y: 7 };
  const path = Array.from({ length: 5 }, (_, i) => ({ x: i + start.x, y: start.y }));
  assert.ok(terrainBuildError(grid, 4, 7, 1, 1, 'road'));
  assert.equal(placeBuilding(state, 4, 7, 'road', null), state);
  assert.equal(placeBuilding(state, 4, 7, 'rail', null), state);
  assert.equal(placeBuilding({ ...state, selectedTool: 'rail_elevated' }, 4, 7, 'rail', null).grid, state.grid);
  assert.equal(placeZoneArea(state, start, start, 'residential'), state);
  assert.equal(placeWaterTerraform(state, 5, 7), state);
  assert.equal(planElevatedRoad(grid, path, 'elevated_road').ok, false);
  assert.equal(validateFreeRoadDraft(state, { ax: 4, ay: 7, bx: 8, by: 7, kind: 'road' }).ok, false);
  assert.deepEqual(trackPreview(grid, path, 'road'), ['invalid', 'invalid', 'invalid', 'land', 'land']);
  grid[7][5].heightLevel = 2;
  assert.notEqual(placeBuilding(state, 5, 7, 'cabin_house', null), state);
  assert.equal(placeBuilding(state, 5, 7, 'house_small', null), state);
  grid[7][5].heightLevel = 1;
  const built = placeBuilding(state, 4, 7, 'school', null);
  assert.equal(built.grid[7][4].building.type, 'school');
  assert.equal(terrainLevel(built.grid[7][5]), 1);
  assert.equal(terrainLevel(bulldozeTile(built, 5, 7).grid[7][5]), 1);
  assert.equal(placeBuilding(state, 4, 7, 'road', null).grid[7][4].building.type, 'road');
  const copy = captureBlueprint({ grid: built.grid, gridSize: built.gridSize, originX: 4, originY: 7,
    width: 5, height: 5, name: '山城小学' });
  assert.ok(copy.ok);
  for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid.length; x++) {
    grid[y][x].heightLevel = Math.min(2, Math.max(0, x + y - 11));
  }
  assert.equal(placeBuilding(state, 4, 7, 'school', null), state);
  assert.equal(validateBlueprintPlacement(state, copy.slot, 4, 7).ok, false);
  console.log('✓ 缓坡与陡坡、地基、分区、道路预览、自由道路、高架及蓝图');
}

{
  const state = emptyCity();
  const { grid } = state;
  const path = [{ x: 3, y: 6 }, { x: 9, y: 6 }];
  grid[6][3].heightLevel = 3;
  grid[6][9].heightLevel = 4;
  grid[6][6].building.type = 'water';
  grid[6][9].building.type = 'road';
  const plan = planTerrainRoute(state, 'terrain_bridge', path);
  assert.ok(plan.ok);
  assert.equal(plan.cost, TOOL_INFO.terrain_bridge.cost * 6);
  assert.equal(plan.path.length, 7);
  const poor = { ...state, stats: { ...state.stats, money: plan.cost - 1 } };
  assert.equal(applyTerrainRoute(poor, 'terrain_bridge', path), poor);
  assert.equal(applyTerrainRoute(state, 'terrain_tunnel', path), state);
  assert.equal(applyTerrainRoute(state, 'terrain_bridge', [path[0], { x: 4, y: 7 }]), state);
  const built = applyTerrainRoute(state, 'terrain_bridge', path);
  assert.equal(grid[6][6].building.type, 'water');
  assert.equal(built.grid[6][6].terrainWater, true);
  assert.equal(built.grid[6][6].terrainSpan, 'bridge');
  assert.equal(routeLevel(built.grid[6][6]), 3.5);
  assert.equal(built.stats.money, state.stats.money - plan.cost);
  assert.deepEqual(applyTerrainRoute(state, 'terrain_bridge', path.slice().reverse()).grid, built.grid);
  assert.equal(placeWaterTerraform(built, 4, 6), built);
  assert.equal(placeSubway(built, 6, 6), built);
  assert.equal(placeBuilding(built, 7, 6, 'rail', null), built);
  assert.equal(placeZoneArea(built, { x: 7, y: 6 }, { x: 7, y: 6 }, 'residential'), built);
  assert.equal(findDrivingPath(built.grid, 32, 3, 6, 9, 6)?.length, 7);
  const removed = bulldozeTile(built, 5, 6);
  assert.equal(removed.grid[6][6].building.type, 'water');
  assert.equal(removed.grid[6][7].terrainSpan, undefined);
  assert.equal(removed.grid[6][7].routeHeight, undefined);
  assert.equal(removed.grid[6][9].building.type, 'road');
  assert.equal(bulldozeTile(built, 3, 6).grid[6][6].building.type, 'water');
  const clipped = shrinkGrid(built.grid, built.gridSize, 4)!;
  assert.equal(clipped.grid[2][2].building.type, 'water');
  assert.equal(clipped.grid[2][3].terrainSpan, undefined);
  console.log('✓ 跨谷桥报价、反向绘制、通行、保护及拆除后恢复水面');
}

{
  const state = emptyCity();
  const path = [{ x: 8, y: 3 }, { x: 8, y: 9 }];
  for (let y = 4; y <= 8; y++) state.grid[y][8].heightLevel = 4;
  state.grid[6][7].building.type = 'road';
  const built = applyTerrainRoute(state, 'terrain_tunnel', path);
  assert.equal(built.grid[6][8].terrainSpan, 'tunnel');
  assert.equal(routeLevel(built.grid[6][8]), 0);
  assert.equal(terrainLevel(built.grid[6][8]), 4);
  assert.equal(placeSubway(built, 8, 6), built);
  assert.equal(placeWaterTerraform(built, 8, 3), built);
  assert.equal(findDrivingPath(built.grid, 32, 8, 3, 8, 9)?.length, 7);
  assert.equal(findDrivingPath(built.grid, 32, 8, 9, 8, 3)?.length, 7);
  assert.equal(findDrivingPath(built.grid, 32, 8, 3, 7, 6), null);
  assert.equal(findPathForMode(built.grid, 32, 8, 3, 7, 6, 'pedestrian'), null);
  assert.equal(findPathOnRoads(built.grid, 32, 8, 3, 7, 6, true), null);
  const access = resolveSiteAccess(built.grid, 32, 9, 6, 1, 1);
  assert.notDeepEqual(access.door, { x: 8, y: 6 });
  assert.notDeepEqual(access.curb, { x: 8, y: 6 });
  assert.equal(findRoadAccess(built.grid, 32, 9, 6), null);
  assert.equal(hasRoadAccess(built.grid, 32, 9, 6, 1, 1, 1), false);
  for (const mode of ['traffic', 'service'] as const) {
    const graph = buildRoadGraph(built.grid, 32, undefined, 1, mode);
    const from = nodeAtCoord(graph, 8, 3);
    assert.equal(nearestRoadNode(graph, 9, 6, 1), -1);
    assert.ok(findRoadPath(graph, from, nodeAtCoord(graph, 8, 9)));
    assert.equal(findRoadPath(graph, from, nodeAtCoord(graph, 7, 6)), null);
  }
  const removed = bulldozeTile(built, 8, 6);
  assert.equal(removed.grid[6][8].building.type, 'grass');
  assert.equal(terrainLevel(removed.grid[6][8]), 4);
  assert.equal(routeLevel(removed.grid[6][8]), 4);
  assert.equal(removed.grid[6][7].building.type, 'road');
  console.log('✓ 穿山隧道、地面/地下分离、禁止侧向接入、交通及应急路径');
}

{
  const state = emptyCity();
  // 模拟加载旧版已划区的陡坡，日结申请与直接放置执行同一地形限制。
  state.grid[8][7].zone = 'residential';
  state.grid[8][8].heightLevel = 3;
  state.grid[8][6].building.type = 'road';
  state.tick = TICKS_PER_DAY - 1;
  const next = simulateTick(state);
  assert.equal(next.grid[8][7].building.type, 'grass');
  assert.match(next.devQueue[0]?.rejectReason ?? '', /坡度/);
  assert.ok((next.grid[8][7].sim?.developScore ?? Infinity) <= 0);
  console.log('✓ 写实层日结禁止在旧存档的陡坡上自动开发');
}

{
  for (const preset of ['plain', 'hills', 'valley', 'coast'] as const) {
    const state = createInitialGameState(32, '扩图', preset, 923);
    assert.equal(state.terrainPreset, preset);
    assert.equal(state.terrainSeed, 923);
    const key = state.grid[16][16];
    key.heightLevel = 11;
    const expanded = expandGrid(state.grid, 32, 4, state);
    assert.equal(expanded.grid[20][20].heightLevel, 11);
    assert.equal(expanded.grid[3][19].heightLevel, sampleTerrain(preset, 923, 32, 15, -1).heightLevel);
    assert.deepEqual(shrinkGrid(expanded.grid, expanded.newSize, 4)?.grid, state.grid);
    const city = generateRandomAdvancedCity(48, '随机城', preset, 923);
    for (const row of city.grid) for (const { x, y, building } of row) {
      if (['grass', 'water', 'tree', 'empty'].includes(building.type)) continue;
      const { width, height } = getBuildingSize(building.type);
      assert.equal(terrainBuildError(city.grid, x, y, width, height, terrainToolKind(building.type)), null);
    }
  }
  console.log('✓ 四种预设、随机开发、扩图接续与缩图保留自定义高度');
}

{
  const state = emptyCity();
  state.serviceNodes = [{
    x: 4, y: 6, id: 'fire:4,6', type: 'fire', capacity: 300, load: 125,
    validUntilTick: 21, etaCache: new Map([['5,6', 1.2], ['9,8', 3.4]]),
  }];
  state.trips = [
    { id: 1, mode: 'car', departTick: 4, originX: 5, originY: 6, destX: 7, destY: 6, destType: 'job',
      path: [{ x: 5, y: 6 }, { x: 6, y: 6, level: 1 }, { x: 7, y: 6 }], pathIndex: 1.5 },
    { id: 2, mode: 'walk', departTick: 16, originX: 7, originY: 6, destX: 5, destY: 6, destType: 'home', arriveTick: 18 },
  ];
  state.parking = { ...state.parking, totalCapacity: 16, totalOccupied: 4.5, lots: [{
    key: '8,9', x: 8, y: 9, type: 'parking_lot_eco', kind: 'eco', size: 2, capacity: 16, occupied: 4.5,
    demand: 5, utilization: 0.281, connected: true, operational: true, turnover: 142, overflow: 0,
  }] };
  const { cities, serviceNodes, trips, parking } = state;
  const original = structuredClone({ cities, serviceNodes, trips, parking });
  const expanded = resizeCityData(state, 62);
  assert.deepEqual(expanded.cities[0].bounds, { minX: 0, minY: 0, maxX: 61, maxY: 61 });
  assert.equal(expanded.serviceNodes[0].id, 'fire:19,21');
  assert.equal(expanded.serviceNodes[0].etaCache?.get('20,21'), 1.2);
  assert.deepEqual(expanded.trips[0].path?.[1], { x: 21, y: 21, level: 1 });
  assert.equal(expanded.trips[1].destX, 20);
  assert.equal(expanded.parking.lots[0].key, '23,24');
  const larger = { ...state, ...expanded, gridSize: 62 };
  assert.deepEqual(resizeCityData(larger, 32), original);
  assert.deepEqual({ cities, serviceNodes, trips, parking }, original);

  larger.cities = [
    { ...cities[0], bounds: { minX: 12, minY: 18, maxX: 39, maxY: 48 } },
    { ...cities[0], id: 'east', bounds: { minX: 47, minY: 22, maxX: 52, maxY: 24 } },
  ];
  larger.serviceNodes[0].etaCache?.set('14,19', 6);
  larger.serviceNodes.push({ ...serviceNodes[0], id: 'retired' });
  larger.trips[0].path![1].x = 14;
  larger.trips[1].originY = 47;
  larger.parking.lots[0].x = 46; // 缩图后 2×2 停车场仅剩左半边。
  const clipped = resizeCityData(larger, 32);
  assert.deepEqual(clipped.cities.map(c => c.bounds), [{ minX: 0, minY: 3, maxX: 24, maxY: 31 }]);
  assert.deepEqual(clipped.serviceNodes, original.serviceNodes);
  assert.deepEqual(clipped.trips, []);
  assert.deepEqual(clipped.parking.lots, []);
  assert.equal(clipped.parking.totalCapacity, 0);
  assert.equal(clipped.parking.totalOccupied, 0);
  console.log('✓ 扩缩图同步城市辖区、服务缓存、高架路径、返程与停车记录，清理裁掉的坐标');
}
