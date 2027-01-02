import assert from 'node:assert/strict';
import type { Tile } from '@/types/game';
import { createBuildingOriginFinder } from '@/components/game/buildingHelpers';
import { sampledRoadAccess, toolForTile } from '@/components/game/toolSampling';

function tile(type: Tile['building']['type'], fields: Partial<Tile['building']> = {}): Tile {
  return { building: { type, ...fields }, zone: 'none' } as Tile;
}

for (const type of ['grass', 'water', 'empty'] as const) assert.equal(toolForTile(tile(type)), null);
for (const type of ['tree', 'tree_cherry', 'house_small', 'avenue', 'road_oneway', 'community_gate_main'] as const) {
  const source = tile(type, { orientation: 1, level: 2, onFire: true });
  Object.freeze(source.building);
  assert.equal(toolForTile(source), type);
}
assert.equal(toolForTile({ ...tile('grass'), zone: 'commercial' }), 'zone_commercial');
assert.equal(toolForTile({ ...tile('house_small'), zone: 'residential' }), 'house_small');
assert.equal(toolForTile(tile('bridge')), 'road');
assert.equal(toolForTile(tile('bridge', { bridgeTrackType: 'hsr' })), 'hsr');
assert.equal(toolForTile(tile('rail', { railGrade: 'high_speed' })), 'hsr');
assert.equal(toolForTile({ ...tile('road'), terrainSpan: 'tunnel' }), 'terrain_tunnel');
assert.equal(toolForTile({ ...tile('road'), terrainSpan: 'bridge' }), 'terrain_bridge');

const crossing: Tile = { ...tile('road_oneway'), elevated: { type: 'highway' } };
assert.equal(toolForTile(crossing), 'elevated_highway');
assert.equal(toolForTile(crossing, false), 'road_oneway');
for (const ramp of ['up', 'down'] as const) {
  const legacy: Tile = { ...crossing, elevated: { type: 'road', ramp } };
  assert.equal(toolForTile(legacy), 'elevated_road');
  assert.equal(sampledRoadAccess(legacy), ramp === 'up' ? 'entrance' : 'exit');
}
assert.equal(sampledRoadAccess(crossing), 'both');
assert.equal(sampledRoadAccess({ ...crossing, elevated: { type: 'road', ramp: 'both', height: 2, baseLevel: 1,
  oneWay: { from: 'north', to: 'south' } } }), 'link');
assert.equal(toolForTile({ ...crossing, elevated: { type: 'avenue', ramp: 'both' } }), 'elevated_avenue');
assert.equal(toolForTile({ ...crossing, elevated: { type: 'rail', railGrade: 'high_speed' } }), 'hsr_elevated');
assert.equal(toolForTile({ ...crossing, elevated: { type: 'station' } }), 'rail_station_elevated');
assert.equal(toolForTile({ ...crossing, elevated: { type: 'station', railGrade: 'high_speed' } }), 'hsr_station_elevated');

const grid = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => tile('empty')));
grid[0][0] = tile('airport');
const origin = createBuildingOriginFinder(grid, grid.length)(3, 3);
assert.ok(origin);
assert.equal(toolForTile(grid[origin.originY][origin.originX]), 'airport');

console.log('✓ 3D 取同款保留地面、高架、分区和多格建筑类型');
