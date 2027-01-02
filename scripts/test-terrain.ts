// npm run test:terrain
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  applyTerrainEdit, cornerHeight, groundHeight, MAX_TERRAIN_LEVEL, planTerrainEdit,
  routeLevel, sampleTerrain, terrainLevel, terrainWaterBodies,
} from '@/games/isocity/terrain';
import { applyTerrainRoute } from '@/games/isocity/terrainRoutes';
import { migrateGameState } from '@/games/isocity/realism/state';
import { withoutCitizenFeed } from '@/lib/citySaveSnapshot';
import { receivedRoomSnapshot } from '@/lib/multiplayer/snapshot';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import {
  bulldozeTile, createInitialGameState, expandGrid, placeLandTerraform, placeWaterTerraform, shrinkGrid,
} from '@/lib/simulation';
import { TOOL_INFO, type GameState, type TerrainPreset, type Tile } from '@/types/game';

const presets: TerrainPreset[] = ['plain', 'hills', 'valley', 'coast'];
const center = { x: 25, y: 25 };
const seed = 0x7f39a0e4;

function natural(tile: Tile) {
  return { heightLevel: tile.heightLevel, water: tile.building.type === 'water', tree: tile.building.type === 'tree' };
}

function terrainSnapshot(grid: Tile[][]) {
  return grid.map(row => row.map(tile => [
    tile.heightLevel, tile.terrainSpan, tile.terrainWater, tile.routeHeight,
    tile.building.type, tile.building.bridgeOrientation,
  ]));
}

for (const preset of presets) {
  const state = createInitialGameState(50, '山城', preset, seed);
  assert.equal(state.terrainPreset, preset);
  assert.equal(state.terrainSeed, seed);
  const tiles = state.grid.flat();
  let flat = 0, peak = 0;
  for (const tile of tiles) {
    const expected = sampleTerrain(preset, seed, 50, tile.x, tile.y);
    assert.deepEqual(natural(tile), expected, '预览与新建地图必须一致');
    assert.ok(expected.heightLevel >= 0 && expected.heightLevel <= MAX_TERRAIN_LEVEL);
    if (expected.water) assert.equal(expected.heightLevel, 0);
    if (!expected.water && !expected.heightLevel) flat++;
    if (expected.heightLevel > peak) peak = expected.heightLevel;
  }
  assert.equal(terrainLevel(state.grid[25][25]), 0);
  assert.notEqual(state.grid[25][25].building.type, 'water');
  assert.ok(flat > tiles.length / 3);
  assert.ok(preset === 'plain' ? peak === 0 : peak >= 5);
  assert.ok(state.waterBodies.some(b => b.tiles.length > 10));
  if (preset === 'coast') assert.ok(state.waterBodies.some(b => b.type === 'ocean'));
  if (preset === 'valley') assert.ok(state.waterBodies.some(b =>
    b.tiles.some(t => t.y === 0) && b.tiles.some(t => t.y === 49)), '谷底河流南北贯通');
  const again = createInitialGameState(50, '另一座城市', preset, seed);
  assert.deepEqual(terrainSnapshot(state.grid), terrainSnapshot(again.grid));
  console.log('✓', preset, '平地占比', Math.round(100 * flat / tiles.length) + '%', '最高', peak, '层');
}

const makeCity = () => createInitialGameState(50, '整地测试', 'plain', seed);
{
  const { grid } = makeCity();
  grid[0][0].heightLevel = 1;
  grid[0][1].heightLevel = 2;
  grid[1][0].heightLevel = 3;
  grid[1][1].heightLevel = 4;
  assert.equal(groundHeight(grid, 1, 0), 2);
  assert.equal(groundHeight(grid, -0.5, 0.5), 2);
  assert.equal(cornerHeight(grid, 1, 1), 2.5);
  grid[0][1].building.type = 'water';
  grid[0][1].heightLevel = 0;
  assert.equal(cornerHeight(grid, 1, 1), 0);
}

{
  const state = makeCity();
  state.stats.money = 5000;
  state.terrainBrush = 1;
  state.grid[25][25].building.type = 'tree';
  const path = [center, { x: 28, y: 25 }, center];
  const preview = planTerrainEdit(state, 'terrain_raise', path);
  assert.equal(preview.valid, true);
  assert.equal(preview.changes.length, 6 * 3);
  assert.equal(preview.cost, 18 * TOOL_INFO.terrain_raise.cost);
  const raised = applyTerrainEdit(state, 'terrain_raise', path);
  assert.equal(raised.stats.money, 5000 - preview.cost);
  assert.equal(raised.grid[25][25].building.type, 'tree');
  assert.equal(raised.grid[25][27].heightLevel, 1);
  assert.equal(state.grid[25][27].heightLevel, 0);
  assert.equal(raised.grid[0], state.grid[0]);
  assert.equal(raised.grid[25][0], state.grid[25][0]);
  const leveled = applyTerrainEdit(raised, 'terrain_level', [center, { x: 31, y: 25 }]);
  assert.equal(leveled.grid[25][32].heightLevel, 1);
  const lowered = applyTerrainEdit(leveled, 'terrain_lower', [center]);
  assert.equal(lowered.grid[25][25].heightLevel, 0);
  assert.equal(applyTerrainEdit(lowered, 'terrain_lower', [center]), lowered);
  assert.equal(applyTerrainEdit(state, 'terrain_raise', [{ x: -1, y: 0 }]), state);
  assert.equal(applyTerrainEdit(state, 'terrain_raise', []), state);
  assert.equal(placeWaterTerraform(raised, 25, 25), raised, '高地上不可直接造水');
  assert.equal(planTerrainEdit({ ...state, terrainBrush: 2 }, 'terrain_raise', [center]).changes.length, 25);
  assert.equal(planTerrainEdit({ ...state, terrainBrush: 2 }, 'terrain_raise', [{ x: 0, y: 0 }]).changes.length, 9);
  state.stats.money = 1;
  assert.equal(applyTerrainEdit(state, 'terrain_raise', path), state);
}

{
  const state = makeCity();
  const path = [center, { x: 27, y: 25 }];
  const tile = state.grid[25][26];
  const obstacles: Partial<Tile>[] = [
    { zone: 'residential' }, { hasSubway: true }, { elevated: { type: 'road' } },
    { building: { ...tile.building, type: 'road' } }, { building: { ...tile.building, type: 'empty' } },
    { building: { ...tile.building, type: 'house_small' } },
  ];
  for (const overlay of obstacles) {
    state.grid[25][26] = { ...tile, ...overlay };
    assert.equal(applyTerrainEdit(state, 'terrain_raise', path), state, '一笔遇到占用时整笔取消');
    assert.equal(applyTerrainEdit(state, 'terrain_river', path), state);
  }
  state.grid[25][25].heightLevel = 1;
  assert.equal(applyTerrainEdit(state, 'terrain_raise', [center]), state, '保护相邻建筑的地基');
  state.grid[25][26] = tile;
  state.grid[25][25].heightLevel = MAX_TERRAIN_LEVEL;
  assert.equal(applyTerrainEdit(state, 'terrain_raise', [center]), state);
}

{
  const state = makeCity();
  const path = [center, { x: 31, y: 31 }];
  const river = applyTerrainEdit(state, 'terrain_river', path);
  const body = river.waterBodies.find(b => b.tiles.some(t => t.x === 25 && t.y === 25));
  assert.equal(body?.tiles.length, 13);
  assert.equal(river.grid[30][30].building.type, 'water');
  assert.equal(applyTerrainEdit(river, 'terrain_river', path), river);
  assert.equal(applyTerrainEdit(river, 'terrain_raise', [center]), river);
  const filled = placeLandTerraform(river, 30, 30);
  assert.equal(filled.grid[30][30].building.type, 'grass');
  assert.ok(!filled.waterBodies.some(b => b.tiles.some(t => t.x === 30 && t.y === 30)));
}

{
  const state = applyTerrainEdit(createInitialGameState(50, '河谷', 'valley', seed), 'terrain_raise', [center]);
  const expanded = expandGrid(state.grid, 50, 15, state);
  const renamed = state.waterBodies.map(w => ({ ...w, name: '山间河' }));
  const expandedWater = terrainWaterBodies(expanded.grid, 'valley', renamed, 15);
  assert.ok(expandedWater.some(w => w.name === '山间河'));
  assert.equal(expanded.grid[40][40].heightLevel, 1);
  assert.deepEqual(natural(expanded.grid[30][7]), sampleTerrain('valley', seed, 50, -8, 15));
  const cropped = shrinkGrid(expanded.grid, expanded.newSize, 15);
  assert.ok(cropped);
  assert.ok(terrainWaterBodies(cropped.grid, 'valley', expandedWater, -15).some(w => w.name === '山间河'));
  assert.deepEqual(terrainSnapshot(cropped.grid), terrainSnapshot(state.grid));
  const shared = decompressGameState(compressGameState({
    ...state, grid: expanded.grid, gridSize: expanded.newSize, citizenGridOffset: 15,
  }));
  assert.equal(shared?.citizenGridOffset, 15);
  assert.equal(shared?.terrainPreset, 'valley');
  assert.equal(shared?.terrainSeed, seed);
  assert.deepEqual(terrainSnapshot(shared!.grid!), terrainSnapshot(expanded.grid));
  const second = expandGrid(shared!.grid!, 80, 15, shared!);
  assert.deepEqual(natural(second.grid[48][100]), sampleTerrain('valley', seed, 50, 70, 18));
}

{
  const base = makeCity();
  base.grid[25][25].heightLevel = 2;
  base.grid[25][28].heightLevel = 3;
  base.grid[25][26].building.type = 'water';
  base.grid[25][35].heightLevel = 5.25;
  base.grid[26][35].heightLevel = 6;
  const bridge = applyTerrainRoute(base, 'terrain_bridge', [center, { x: 28, y: 25 }]);
  assert.equal(bridge.grid[25][26].terrainWater, true);
  assert.equal(routeLevel(bridge.grid[25][26]), 7 / 3);
  const city = applyTerrainRoute(bridge, 'terrain_tunnel', [{ x: 35, y: 24 }, { x: 35, y: 27 }]);
  assert.equal(city.grid[25][35].terrainSpan, 'tunnel');
  assert.equal(routeLevel(city.grid[25][35]), 0);
  assert.equal(terrainLevel(city.grid[25][35]), 5.25);
  const loaded = decompressGameState(compressGameState(city));
  assert.ok(loaded?.grid);
  assert.deepEqual(terrainSnapshot(loaded.grid), terrainSnapshot(city.grid));
  assert.deepEqual(loaded.waterBodies, terrainWaterBodies(city.grid, city.terrainPreset));
  const room = receivedRoomSnapshot(JSON.parse(JSON.stringify(withoutCitizenFeed(city)))) as GameState;
  assert.deepEqual(terrainSnapshot(room.grid), terrainSnapshot(city.grid));
  const restored = bulldozeTile({ ...city, ...loaded }, 26, 25);
  assert.equal(restored.grid[25][26].building.type, 'water');
  assert.equal(restored.grid[25][27].terrainSpan, undefined);
  const mountain = bulldozeTile(restored, 35, 25);
  assert.equal(mountain.grid[25][35].heightLevel, 5.25);
  assert.equal(mountain.grid[25][35].building.type, 'grass');
}

{
  const legacy = createInitialGameState(50, '旧城');
  const before = terrainSnapshot(legacy.grid);
  const loaded = migrateGameState(JSON.parse(JSON.stringify(legacy)));
  assert.deepEqual(terrainSnapshot(loaded.grid), before);
  assert.ok(loaded.grid.flat().every((tile: Tile) => tile.heightLevel === undefined));
  assert.equal(terrainLevel(loaded.grid[0][0]), 0);
  const shared = decompressGameState(compressGameState(legacy));
  assert.deepEqual(terrainSnapshot(shared!.grid!), before);
}
{
  // 首页「加载示例」使用的旧城市，建筑、道路和水体一直延伸到边界。
  const legacy = JSON.parse(readFileSync('public/example-states/example_state_9.json', 'utf8')) as GameState;
  assert.equal(legacy.terrainPreset, undefined);
  const before = structuredClone(legacy.grid);
  const { grid, newSize, terrainSeed } = expandGrid(legacy.grid, legacy.gridSize, 15, legacy);
  assert.deepEqual(legacy.grid, before);
  assert.deepEqual(shrinkGrid(grid, newSize, 15)?.grid, before);
  const added = grid.flat().filter(t => t.x < 15 || t.y < 15 || t.x >= newSize - 15 || t.y >= newSize - 15);
  assert.ok(added.every(t => t.heightLevel !== undefined && t.zone === 'none'));
  assert.ok(added.some(t => terrainLevel(t) >= 6));
  assert.ok(added.some(t => t.building.type === 'tree'));
  assert.ok(added.some(t => t.building.type === 'grass' && terrainLevel(t) === 0));
  assert.ok(added.some(t => t.building.type === 'water'));
  assert.ok(added.every(t => t.building.type !== 'water' || terrainLevel(t) === 0));
  const duplicate = expandGrid(legacy.grid, legacy.gridSize, 15, { id: legacy.id });
  assert.deepEqual(terrainSnapshot(duplicate.grid), terrainSnapshot(grid));
  const different = expandGrid(legacy.grid, legacy.gridSize, 15, { id: 'another-city' });
  assert.notDeepEqual(terrainSnapshot(different.grid), terrainSnapshot(grid));

  const extended = { ...legacy, grid, gridSize: newSize, terrainSeed, citizenGridOffset: 15 };
  const shared = decompressGameState(compressGameState(extended));
  assert.ok(shared?.grid);
  assert.equal(shared.terrainSeed, terrainSeed);
  assert.equal(shared.citizenGridOffset, 15);
  const next = expandGrid(grid, newSize, 15, extended);
  const wide = expandGrid(legacy.grid, legacy.gridSize, 30, legacy);
  const resumed = expandGrid(shared.grid, newSize, 15, shared);
  for (const row of next.grid) for (const tile of row) {
    const { x, y } = tile;
    if (x >= 15 && y >= 15 && x < newSize + 15 && y < newSize + 15) continue;
    assert.deepEqual(natural(tile), natural(wide.grid[y][x]),
      `连续扩建与一次扩建的未开发山脊与河道应完全一致 (${x},${y})`);
    assert.deepEqual(natural(tile), natural(resumed.grid[y][x]));
  }
  assert.deepEqual(shrinkGrid(next.grid, next.newSize, 15)?.grid, grid);
  // 外圈后来铺过的道路也要保护，即使原本该从这里穿过一条河。
  const river = next.grid.flat().find(t => (t.x === 14 || t.y === 14) &&
    Math.max(t.x, t.y) >= 15 && Math.max(t.x, t.y) < 15 + newSize && t.building.type === 'water');
  assert.ok(river);
  const edge = grid[Math.max(0, river.y - 15)][Math.max(0, river.x - 15)];
  edge.building.type = 'road';
  edge.heightLevel = 0;
  const built = expandGrid(grid, newSize, 15, extended).grid;
  assert.equal(built[15 + edge.y][15 + edge.x].building.type, 'road');
  assert.notEqual(built[river.y][river.x].building.type, 'water');
  console.log('✓ 旧城市示例扩建仅生成外围，保留所有内圈地块，分享后继续扩建地形一致');
}

{
  const legacy = createInitialGameState(32, '沿海旧城');
  for (const row of legacy.grid) for (const tile of row) {
    tile.building.type = tile.y < 12 ? 'water' : tile.y === 12 ? 'road' : 'grass';
    if (tile.x === 0 && tile.y > 24) tile.heightLevel = 4.25;
  }
  const { grid } = expandGrid(legacy.grid, 32, 15, { terrainSeed: 0 });
  for (let y = 0; y < 32; y++) {
    const tile = grid[15 + y][14];
    assert.equal(tile.building.type === 'water', y < 12);
    assert.equal(terrainLevel(tile), terrainLevel(legacy.grid[y][0]));
  }
  const cropped = shrinkGrid(grid, 62, 15)!;
  assert.deepEqual(cropped.grid, legacy.grid);
  assert.deepEqual(expandGrid(cropped.grid, 32, 15, { terrainSeed: 0 }).grid, grid);
  console.log('✓ 水岸、沿岸道路与人工高地边界平滑衔接，缩回再扩建保留同一风景');
}
console.log('✓ 地形插值、笔刷、河道、保护既有城市、扩缩图、桥隧、分享和旧档');
