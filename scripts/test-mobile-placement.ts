import assert from 'node:assert/strict';
import { TOOL_INFO, type Tool, type BuildingType } from '@/types/game';
import { createInitialGameState, getWaterAdjacency, placeBuilding, requiresWaterAdjacency } from '@/lib/simulation';
import { mobileFootprint, mobilePlacementError } from '@/components/game/mobilePlacement';

for (const tool of ['house_small', 'tree', 'bulldoze', 'select', 'road', 'subway', 'rail_station_elevated',
  'hsr_station_elevated', 'terrain_bridge', 'terrain_raise', 'zone_residential'] as const) {
  assert.equal(mobileFootprint(tool), null);
}
assert.deepEqual(mobileFootprint('school'), { width: 5, height: 5 });
assert.deepEqual(mobileFootprint('airport'), { width: 168, height: 22 });

const city = createInitialGameState(176);
const site = { x: 2, y: 3 };
const { grid } = city;
for (const row of grid) for (const tile of row) tile.building.type = 'grass';
const corner = grid[4][3];
// Only the four sides of a footprint count. Preserve the saved facing when both banks touch.
const shore = () => getWaterAdjacency(grid, site.x, site.y, 3, 2, grid.length);
grid[2][1].building.type = 'water';
assert.deepEqual(shore(), { hasWater: false, shouldFlip: false });
grid[2][4].building.type = 'water';
assert.deepEqual(shore(), { hasWater: true, shouldFlip: true });
grid[4][5].building.type = 'water';
assert.deepEqual(shore(), { hasWater: true, shouldFlip: false });
grid[2][1].building.type = grid[2][4].building.type = grid[4][5].building.type = 'grass';
const error = (tool: Tool, money = 1e9) => mobilePlacementError(grid, site, tool, money);
const build = (tool: Tool) => {
  const state = { ...city, selectedTool: tool };
  return placeBuilding(state, site.x, site.y, tool as BuildingType, null) !== state;
};

const large = (Object.keys(TOOL_INFO) as Tool[]).filter(mobileFootprint);
for (const tool of large) {
  if (requiresWaterAdjacency(tool as BuildingType)) {
    assert.equal(error(tool), '需要紧邻水域');
    assert.equal(build(tool), false);
    grid[3][1].building.type = 'water';
  }
  assert.equal(error(tool), null, tool);
  assert.equal(build(tool), true, tool);
  assert.equal(mobilePlacementError(grid, { x: grid.length-1, y: 0 }, tool, 1e9), '超出城市边界');
  grid[3][1].building.type = 'grass';
}
assert.equal(error('school', TOOL_INFO.school.cost - 1), '资金不足');
corner.zone = 'residential';
corner.building.type = 'tree';
assert.equal(error('school'), null);
assert.equal(build('school'), true);
for (const type of ['water', 'road', 'empty', 'house_small', 'tree_cherry'] as const) {
  corner.building.type = type;
  assert.ok(error('school'));
  assert.equal(build('school'), false);
}
corner.building.type = 'grass';
corner.elevated = { type: 'road' };
assert.equal(error('school'), '此处有高架');
assert.equal(build('school'), false);
delete corner.elevated;
corner.heightLevel = 3;
assert.ok(error('school')?.includes('平整'));
assert.equal(build('school'), false);
console.log(`✓ 手机端 ${large.length} 种多格建筑选址与实际落位一致，资金、边界、占用、水域、高架和地形检查通过`);
