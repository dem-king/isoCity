import assert from 'node:assert/strict';
import { roadDraft } from '@/components/game/roadSketch';
import { planFreeFence, snapFencePoint, type FreeFenceDraft } from '@/games/isocity/freeFence';
import { validFencePaths, FENCE_DECOR_TYPES, type WallTool } from '@/games/isocity/types/decorations';
import { TOOL_INFO, type GameState } from '@/types/game';
import { bulldozeTile, commitFreeFence, createInitialGameState, placeBuilding } from '@/lib/simulation';
import { compressGameState, decompressGameState } from '@/lib/shareState';

const city = createInitialGameState(24);
city.stats.money = 10_000;
for (const row of city.grid) for (const tile of row) {
  tile.building.type = 'grass';
  tile.zone = 'none';
  tile.heightLevel = 0;
}
const draw = (state: GameState, draft: FreeFenceDraft) => {
  const result = commitFreeFence(state, draft);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
};

const diagonal: FreeFenceDraft = { kind: 'fence_iron', ax: 1.2, ay: 1.2, bx: 7.1, by: 7.1 };
for (const kind of [...FENCE_DECOR_TYPES, 'community_fence'] as WallTool[]) {
  const draft = { ...diagonal, kind };
  const plan = planFreeFence(city, draft);
  assert.ok(plan.ok);
  assert.equal(plan.added, 7);
  const next = draw(city, draft);
  assert.equal(next.stats.money, city.stats.money - 7 * TOOL_INFO[kind].cost);
  assert.equal(next.grid[0], city.grid[0]);
  assert.equal(next.grid[1][2], city.grid[1][2], '格角切线不能占地');
  assert.equal(next.roadNet, city.roadNet);
  assert.equal(next.grid.flat().filter(t => t.building.type === kind).length, 7);
  const shared = decompressGameState(compressGameState(next));
  for (const { x, y, paths } of plan.cells) {
    const b = next.grid[y][x].building;
    assert.equal(b.type, kind);
    assert.deepEqual(b.fencePaths, paths);
    assert.deepEqual(shared?.grid?.[y][x].building.fencePaths, paths);
    assert.equal(next.grid[y][x].roadEdgeId, undefined);
  }
  assert.equal(commitFreeFence(next, draft).ok, false, '重画不能重复扣费');
}
console.log('✓ 全部围栏与小区围墙自由斜建、占地、计价、分享数据一致');

const a = { x: 2.25, y: 8.25 }, b = { x: 14.25, y: 8.25 }, c = { x: 8.25, y: 2.25 };
const curve = roadDraft({ tool: 'wall_stone', phase: 'end', a, b, c });
assert.equal(curve.kind, undefined);
assert.equal(roadDraft({ tool: 'avenue', phase: 'drag', a, b }).kind, 'avenue');
const draft = { ...curve, kind: 'wall_stone' } as const;
const first = draw(city, draft);
assert.equal(first.grid[5][8].building.type, 'wall_stone');
assert.equal(first.grid[8][8].building.type, 'grass', '曲线不能退化为弦');
assert.ok(first.grid.flat().filter(t => t.building.fencePaths).every(t => validFencePaths(t.building.fencePaths)));
assert.deepEqual(snapFencePoint(first.grid, { x: 14.32, y: 8.33 }), b);
const extension = { kind: 'wall_stone', ax: b.x, ay: b.y, bx: b.x, by: 13 } as const;
const second = draw(first, extension);
assert.equal(second.stats.money, first.stats.money - 5 * TOOL_INFO.wall_stone.cost);
assert.equal(first.grid[8][14].building.fencePaths?.length, 1, '历史快照应保持原样');
assert.equal(second.grid[8][14].building.fencePaths?.length, 2, '两笔共享转角');
const removed = bulldozeTile(second, 14, 11);
assert.equal(removed.grid[11][14].building.fencePaths, undefined);
assert.deepEqual(removed.grid[10][14].building.fencePaths, second.grid[10][14].building.fencePaths);
assert.deepEqual(snapFencePoint(removed.grid, { x: 14.24, y: 10.63 }), { x: 14.25, y: 10.5 });
const sharp = draw(city, { kind: 'wall_brick', ax: 3, ay: 3, bx: 16, by: 5 });
const joined = draw(sharp, { kind: 'wall_brick', ax: 3, ay: 3, bx: 16, by: 7 });
assert.equal(joined.grid[3][4].building.fencePaths?.length, 2, '锐角共用多格');
assert.equal(commitFreeFence(sharp, { kind: 'wall_brick', ax: 3, ay: 3.1, bx: 4, by: 3.25 }).ok, false);
console.log('✓ 三点曲线、转角续建、锐角和逐格拆除');

const gate = placeBuilding(city, 8, 8, 'community_gate_main', null, undefined, 0);
assert.deepEqual(snapFencePoint(gate.grid, { x: 8.1, y: 7.65 }), { x: 8, y: 7.5 });
assert.deepEqual(snapFencePoint(gate.grid, { x: 8.49, y: 8 }), { x: 8.49, y: 8 });
const side = draw(gate, { kind: 'community_fence', ax: 8, ay: 7.5, bx: 4, by: 4 });
assert.equal(side.grid[8][8], gate.grid[8][8]);
const old = placeBuilding(city, 5, 6, 'fence_picket', null);
assert.deepEqual(snapFencePoint(old.grid, { x: 5.55, y: 6.05 }), { x: 5.5, y: 6 });
assert.equal(draw(old, { kind: 'fence_picket', ax: 5.5, ay: 6, bx: 10, by: 9 }).grid[6][5], old.grid[6][5]);
console.log('✓ 门柱和旧围栏对齐，保留通道');

for (const type of ['water', 'road', 'empty', 'house_small', 'rail'] as const) {
  const blocked = structuredClone(city);
  blocked.grid[5][5].building.type = type;
  assert.equal(commitFreeFence(blocked, diagonal).ok, false, type);
  assert.equal(blocked.grid[1][1].building.type, 'grass');
  assert.equal(blocked.stats.money, city.stats.money);
}
const cash = { ...city, stats: { ...city.stats, money: 7 * TOOL_INFO.fence_iron.cost - 1 } };
assert.equal(commitFreeFence(cash, diagonal).ok, false);
for (const edit of [{ ax: NaN }, { by: Infinity }, { ax: -1 }, { cy: 4 }, { bx: 1.2, by: 1.2 }, { cx: 9, cy: 9 }]) {
  assert.equal(commitFreeFence(city, { ...diagonal, ...edit }).ok, false);
}
assert.equal(city.grid.flat().every(t => t.building.type === 'grass'), true);
console.log('✓ 非法坐标、障碍物和余额不足时整笔取消');
