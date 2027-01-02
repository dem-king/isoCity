// 多层高架：按实际施工流程验证预览、联机路径回放、分层、方向和撤销前状态。
import assert from 'node:assert/strict';
import './test-interchange-traffic';
import './test-interchange-3d';
import './test-interchange-editor';
import './test-interchange-storage';
import {
  activeElevatedCurve, deckLevel, elevatedAt, elevatedRoadConnections, hasRampPair,
  rampEntryLevel, rampExitLevel, rampHeightAt, rampHighDirection, rampLowDirection, roadLayers,
  type DeckLevel, type ElevatedRoadTool, type RoadAccess,
} from '@/games/isocity/elevated';
import { buildElevatedRoadPath, planElevatedRoad } from '@/games/isocity/elevatedRoadPlan';
import { levelFromMeters, levelMeters, MAX_DECKS, rampSpan } from '@/games/isocity/roadHeight';
import { findDrivingPath } from '@/components/game/utils';
import { sampledRoadAccess } from '@/components/game/toolSampling';
import { migrateGameState } from '@/games/isocity/realism/state';
import { buildStraightPath, commitRoadBridge, trackPreview } from '@/components/game/trackDrag';
import { commitFreeRoad, validateFreeRoadDraft, type FreeRoadDraft } from '@/games/isocity/roadNet';
import { buildElevatedRoad, bulldozeTile, createInitialGameState, placeBuilding } from '@/lib/simulation';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { TOOL_INFO, type GameState } from '@/types/game';

function flat() {
  const state = createInitialGameState(52);
  state.stats.money = 1e6;
  for (const row of state.grid) for (const tile of row) {
    tile.heightLevel = 0;
    tile.building.type = 'grass';
    tile.zone = 'none';
  }
  return state;
}

function build(state: GameState, draft: FreeRoadDraft, height: DeckLevel, access: RoadAccess = 'both',
               tool: ElevatedRoadTool = 'elevated_highway') {
  const path = buildElevatedRoadPath(state.grid, draft, height, access);
  assert.equal(path[0].height, height);
  assert.equal(path[0].access, access);
  const plan = planElevatedRoad(state.grid, path, tool);
  assert.ok(plan.ok, plan.ok ? '' : plan.reason);
  const built = buildElevatedRoad(state, JSON.parse(JSON.stringify(path)), tool);
  assert.equal(state.stats.money - built.stats.money, plan.cost);
  assert.equal(planElevatedRoad(state.grid, path, tool, plan.cost - 1).ok, false);
  return built;
}

const across = { ax: 4, ay: 25, bx: 46, by: 25 };
const along = { ax: 25, ay: 4, bx: 25, by: 46 };
const diagonal = { ax: 3, ay: 8, bx: 43, by: 48 };
const ground = flat();
for (const { ax, ay, bx, by } of [across, along, diagonal]) {
  ground.grid[ay][ax].building.type = 'road';
  ground.grid[by][bx].building.type = 'road';
}

// 竖路向上起坡再向右转。控制点即使在预留直坡内，也不能让桥面回头穿过坡脚。
{
  const city = flat();
  const road = commitFreeRoad(city, { ax: 10, ay: 35, bx: 10, by: 24 });
  assert.ok(road.ok);
  for (const base of [city, road.state]) for (const reverse of [false, true]) {
    for (const [bx, by] of [[18, 19], [13, 20]]) for (const control of [{}, { cx: 10, cy: 19 }, { cx: 10, cy: 22 }]) {
      const ends = reverse ? { ax: bx, ay: by, bx: 10, by: 24 } : { ax: 10, ay: 24, bx, by };
      const draft = { ...ends, ...control };
      const path = buildElevatedRoadPath(base.grid, draft);
      assert.equal(new Set(path.map(p => p.x + 52 * p.y)).size, path.length);
      const plan = planElevatedRoad(base.grid, path, 'elevated_highway');
      assert.ok(plan.ok && plan.slopes === 2);
      assert.equal(plan.steps.filter(s => s.kind === 'landing').length, 2);
      const after = build(base, draft, 1);
      assert.ok(findDrivingPath(after.grid, 52, 10, 24, bx, by));
      assert.ok(findDrivingPath(after.grid, 52, bx, by, 10, 24));
      assert.equal(after.grid[by][bx].building.type, 'road');
      if (base === road.state) {
        assert.equal(after.grid[24][10].roadEdgeId, road.edgeId);
        assert.ok(findDrivingPath(after.grid, 52, 10, 35, bx, by));
        if ('cx' in control) assert.equal(after.grid[23][10].building.type, 'road');
      }
    }
  }
  console.log('✓ 空地和自由路端起建短弯，双向绘制、坡顶防折返、平路接入与通车');
}

{
  const city = flat();
  const plan = (bx: number, by = 10) => planElevatedRoad(city.grid,
    buildElevatedRoadPath(city.grid, { ax: 5, ay: 10, bx, by }), 'elevated_road');
  for (const short of [plan(10), plan(10, 11)]) {
    assert.ok(!short.ok && /起点和终点.*再拉长 1 格/.test(short.reason));
  }
  assert.ok(plan(11).ok);
  city.grid[10][6].building.type = 'water';
  const wet = plan(16);
  assert.ok(!wet.ok && /起点.*水面/.test(wet.reason));
  city.grid[10][6].building.type = 'grass';
  city.grid[10][16].building.type = 'house_small';
  const occupied = plan(16);
  assert.ok(!occupied.ok && /终点.*建筑/.test(occupied.reason));
  console.log('✓ 过短高架提示缺少格数，坡脚受阻提示具体端点与障碍');
}

// 分段建造时可以不落地。显式接入地面路时仍保留缓坡，坡顶至少留一格桥面。
{
  const city = flat();
  const draft = { ax: 8, ay: 8, bx: 9, by: 8 };
  const path = buildElevatedRoadPath(city.grid, draft, 2, 'both', true);
  assert.equal(path[0].keepDeck, true);
  const plan = planElevatedRoad(city.grid, path, 'elevated_road');
  assert.ok(plan.ok && plan.slopes === 0);
  assert.equal(plan.cost, 2 * TOOL_INFO.elevated_road.cost);
  const deck = buildElevatedRoad(city, JSON.parse(JSON.stringify(path)), 'elevated_road');
  assert.equal(deck.grid[8][8].building.type, 'grass');
  assert.equal(deck.grid[8][9].elevated?.height, 2);
  const extension = buildElevatedRoadPath(deck.grid, { ax: 9, ay: 8, bx: 11, by: 10, cx: 11, cy: 8 }, 2, 'both', true);
  const longer = buildElevatedRoad(deck, extension, 'elevated_road');
  assert.equal(longer.grid[8][9], deck.grid[8][9]);
  assert.equal(longer.grid[10][11].elevated?.height, 2);
  assert.ok(extension.every(p => !longer.grid[p.y][p.x].elevated?.ramp));
  city.grid[8][8].building.type = 'road';
  for (const bx of [10, 11]) {
    const branch = buildElevatedRoadPath(city.grid, { ...draft, bx }, 1, 'both', true);
    const check = planElevatedRoad(city.grid, branch, 'elevated_road');
    if (bx === 10) assert.ok(!check.ok && /起点.*再拉长 1 格/.test(check.reason));
    else assert.ok(check.ok && check.slopes === 1 && check.steps[0].kind === 'existing');
  }
  const exit = buildElevatedRoadPath(city.grid, { ...draft, bx: 19 }, 1, 'exit', true);
  assert.equal(exit[0].keepDeck, undefined);
  assert.equal(planElevatedRoad(city.grid, exit, 'elevated_road').ok, false);
  console.log('✓ 分段桥面可从两格起建、续接，保留显式地面接坡与出入口规则');
}

// 分段主线可以只给一端留地面接坡；0 不能成为桥面高度或坡道低层数据。
{
  const city = flat();
  for (const height of [1, 7.3, 36].map(levelFromMeters)) {
    for (const down of [false, true]) for (const curve of [false, true]) {
      const by = curve ? 18 : 5;
      const ends = down ? { ax: 34, ay: by, bx: 4, by: 5 } : { ax: 4, ay: 5, bx: 34, by };
      const draft = curve ? { ...ends, cx: 28, cy: 5 } : ends;
      const start = down ? height : 0, end = down ? 0 : height;
      const path = buildElevatedRoadPath(city.grid, draft, end, 'both', true, start);
      assert.equal(path[0].startHeight, start);
      assert.equal(path[0].height, end);
      const replay = JSON.parse(JSON.stringify(path));
      const plan = planElevatedRoad(city.grid, replay, 'elevated_road');
      assert.ok(plan.ok && plan.slopes === 1);
      assert.equal(plan.steps.filter(s => s.kind === 'landing').length, 1);
      assert.equal(plan.cost, TOOL_INFO.road.cost + (path.length - 1) * TOOL_INFO.elevated_road.cost);
      const built = buildElevatedRoad(city, replay, 'elevated_road');
      const saved = decompressGameState(compressGameState(built))!.grid!;
      assert.equal(saved[5][4].building.type, 'road');
      assert.equal(saved[5][4].elevated, undefined);
      assert.equal(deckLevel(saved[by][34].elevated), height);
      assert.equal(saved[by][34].elevated?.ramp, undefined);
      assert.equal(saved[5][5].elevated?.slopeLength, rampSpan(height));
      for (const { x, y } of path) {
        if (x === 4 && y === 5) continue;
        const layer = saved[y][x].elevated!;
        assert.ok(layer && deckLevel(layer) === height && layer.baseLevel === undefined);
        if (layer.ramp) assert.ok(hasRampPair(saved, x, y));
      }
    }
  }
  for (const [access, keepDeck, startHeight, height] of [
    ['both', true, 0, 0], ['both', true, undefined, 0], ['both', false, 1, 0], ['both', false, 0, 1],
    ['link', true, 0, 1], ['exit', true, 1, 0], ['entrance', true, 0, 1],
  ] as const) {
    assert.deepEqual(buildElevatedRoadPath(city.grid, across, height, access, keepDeck, startHeight), []);
    const invalid = buildStraightPath({ x: 4, y: 25 }, { x: 46, y: 25 }, 'h');
    Object.assign(invalid[0], { height, startHeight, access, keepDeck });
    assert.equal(buildElevatedRoad(city, invalid, 'elevated_road'), city);
  }
  const up = buildElevatedRoadPath(city.grid, { ax: 4, ay: 5, bx: 16, by: 5 }, 1, 'both', true, 0);
  const half = buildElevatedRoad(city, up, 'elevated_road');
  const down = buildElevatedRoadPath(half.grid, { ax: 16, ay: 5, bx: 28, by: 5 }, 0, 'both', true, 1);
  const whole = buildElevatedRoad(half, down, 'elevated_road');
  assert.ok(findDrivingPath(whole.grid, 52, 4, 5, 28, 5));
  assert.ok(findDrivingPath(whole.grid, 52, 28, 5, 4, 5));
  console.log('✓ 地面与指定桥面间分段升降、双向直线和曲线、极端高度、保存与重放');
}

// 高度精确到分米。升降方向不改变桥头位置，双向主线和单向联络匝道的路权独立。
{
  const city = flat();
  for (const [lowMeters, highMeters] of [[1, 36], [7.2, 7.3], [7.5, 17.1]]) {
    const low = levelFromMeters(lowMeters), high = levelFromMeters(highMeters);
    for (const down of [false, true]) for (const bend of [{}, { cx: 28, cy: 5 }]) {
      const start = down ? high : low, end = down ? low : high;
      const draft = { ax: 5, ay: 5, bx: 28, by: 18, ...bend };
      const path = buildElevatedRoadPath(city.grid, draft, end, 'both', true, start);
      assert.equal(path[0].startHeight, start);
      assert.equal(path[0].height, end);
      const plan = planElevatedRoad(city.grid, path, 'elevated_road');
      assert.ok(plan.ok && plan.slopes === 1);
      assert.equal(plan.cost, path.length * TOOL_INFO.elevated_road.cost);
      const built = buildElevatedRoad(city, JSON.parse(JSON.stringify(path)), 'elevated_road');
      assert.equal(deckLevel(built.grid[5][5].elevated), start);
      assert.equal(deckLevel(built.grid[18][28].elevated), end);
      const slope = path.filter(p => built.grid[p.y][p.x].elevated?.ramp);
      assert.equal(slope.length, rampSpan(high, low));
      if (down) slope.reverse();
      for (const [i, p] of slope.entries()) {
        const part = built.grid[p.y][p.x].elevated!;
        assert.equal(part.baseLevel, low);
        assert.equal(part.height, high);
        assert.equal(part.oneWay, undefined);
        assert.ok(hasRampPair(built.grid, p.x, p.y));
        assert.equal(rampEntryLevel(part, low), low);
        assert.equal(rampExitLevel(part, low), i === slope.length - 1 ? high : low);
        assert.equal(rampExitLevel(part, high), i === 0 ? low : high);
        if (i === 0) assert.equal(levelMeters(rampHeightAt(part, 0)), lowMeters);
        if (i === slope.length - 1) assert.equal(levelMeters(rampHeightAt(part, 1)), highMeters);
      }
      const removed = bulldozeTile(built, slope[0].x, slope[0].y);
      assert.ok(slope.every(p => !removed.grid[p.y][p.x].elevated));
    }
  }
  console.log('✓ 1 至 36 米自由桥面、分米级升降、双向斜坡接续与整坡拆除');
}

{
  const atHeight = (state: GameState, draft: FreeRoadDraft, meters: number) => {
    const path = buildElevatedRoadPath(state.grid, draft, levelFromMeters(meters), 'both', true);
    return { built: buildElevatedRoad(state, path, 'elevated_road'), plan: planElevatedRoad(state.grid, path, 'elevated_road') };
  };
  const city = flat();
  const lower = atHeight(city, across, 7.5).built;
  const close = atHeight(lower, along, 13.4);
  assert.equal(close.built, lower);
  assert.ok(!close.plan.ok && close.plan.reason.includes('5.9 米'));
  const stack = atHeight(lower, along, 13.5).built;
  assert.deepEqual(roadLayers(stack.grid[25][25]).map(e => levelMeters(deckLevel(e))), [7.5, 13.5]);
  // 起点重叠时只能接到明示的低层，且不应交叉连到相邻异高桥面。
  const other = atHeight(stack, { ax: 37, ay: 8, bx: 47, by: 8 }, 17.1).built;
  const branch = { ax: 25, ay: 25, bx: 37, by: 8, cx: 35, cy: 16 };
  const low = levelFromMeters(7.5), high = levelFromMeters(17.1);
  const selected = buildElevatedRoadPath(other.grid, branch, high, 'both', false, low);
  const linked = planElevatedRoad(other.grid, selected, 'elevated_road');
  // 此路口的四个方向已被两条主线占用，斜坡不能覆盖既有桥面。
  assert.equal(linked.ok, false);
  const stacked = atHeight(lower, across, 13.5).built;
  const targets = atHeight(stacked, { ...across, ay: 8, by: 8 }, 17.1).built;
  const toBridge = { ax: 25, ay: 25, bx: 25, by: 8 };
  const connected = buildElevatedRoad(targets,
    buildElevatedRoadPath(targets.grid, toBridge, high, 'both', false, low), 'elevated_road');
  assert.equal(connected.grid[24][25].elevated?.baseLevel, low);
  assert.equal(elevatedRoadConnections(connected.grid, 52, 25, 25, low).east, true);
  assert.equal(elevatedRoadConnections(connected.grid, 52, 25, 25, levelFromMeters(13.5)).east, false);
  // 显式拾取低处桥面时，反向绘制的单向联络坡也接到指定桥头。旧路径仍接最高桥面。
  const descending = { ax: 25, ay: 8, bx: 25, by: 25 };
  const link = buildElevatedRoadPath(targets.grid, descending, low, 'link', false, high);
  assert.equal(link[0].startHeight, high);
  assert.equal(link[0].height, low);
  const directed = buildElevatedRoad(targets, JSON.parse(JSON.stringify(link)), 'elevated_road');
  assert.equal(directed.grid[24][25].elevated?.baseLevel, low);
  assert.equal(directed.grid[24][25].elevated?.oneWay?.to, 'west');
  const oldLink = buildElevatedRoadPath(targets.grid, descending, low, 'link');
  assert.equal(oldLink[0].height, high);
  assert.equal(oldLink[0].startHeight, undefined);
  assert.equal(buildElevatedRoad(targets, oldLink, 'elevated_road').grid[24][25].elevated?.baseLevel, levelFromMeters(13.5));
  const wrongLevel = buildElevatedRoadPath(targets.grid, descending, levelFromMeters(7.6), 'link', false, high);
  assert.equal(planElevatedRoad(targets.grid, wrongLevel, 'elevated_road').ok, false);
  const parallel = atHeight(lower, { ...across, ay: 24, by: 24 }, 7.6).built;
  assert.equal(elevatedRoadConnections(parallel.grid, 52, 18, 25, low).east, false);
  let multi = city;
  for (const level of [13, 1, 7, 31, 25, 19]) multi = atHeight(multi, across, level).built;
  assert.equal(roadLayers(multi.grid[25][25]).length, MAX_DECKS);
  const seventh = atHeight(multi, across, 36);
  assert.equal(seventh.built, multi);
  assert.ok(!seventh.plan.ok && seventh.plan.reason.includes('6 层'));
  for (const type of ['road', 'rail', 'bridge'] as const) {
    const ground = flat();
    ground.grid[25][25].building.type = type;
    const rejected = atHeight(ground, across, 5.9);
    assert.ok(!rejected.plan.ok && rejected.plan.reason.includes('6 米净空'));
    assert.equal(rejected.built, ground);
    assert.ok(atHeight(ground, across, 6).plan.ok);
    const tooLow = atHeight(city, across, 5.9).built;
    if (type !== 'bridge') assert.equal(placeBuilding({ ...tooLow, selectedTool: type }, 25, 25, type, null).grid, tooLow.grid);
  }
  console.log('✓ 同格异高桥面、平行异高桥面、最大层数与地面道路铁路净空');
}

{
  const city = flat();
  const road = commitFreeRoad(city, { ax: 2, ay: 12, bx: 8, by: 12 });
  assert.ok(road.ok);
  for (const reverse of [false, true]) {
    const draft = reverse ? { ax: 34, ay: 18, bx: 8, by: 12 } : { ax: 8, ay: 12, bx: 34, by: 18 };
    const height = levelFromMeters(11.9), other = levelFromMeters(22.5);
    const path = buildElevatedRoadPath(road.state.grid, draft, reverse ? other : height, 'both', true, reverse ? height : other);
    const built = buildElevatedRoad(road.state, path, 'elevated_road');
    assert.equal(built.grid[12][8].roadEdgeId, road.edgeId);
    assert.equal(built.grid[12][8].elevated, undefined);
    assert.equal(built.grid[12][9].building.type, 'road');
    assert.ok(hasRampPair(built.grid, 10, 12));
    assert.equal(built.grid[12][10].elevated?.baseLevel, undefined);
    assert.equal(built.grid[12][10].elevated?.slopeLength, rampSpan(height));
    assert.equal(built.grid[18][34].elevated?.height, height);
  }
  const line = buildStraightPath({ x: 25, y: 17 }, { x: 25, y: 33 }, 'v');
  for (const meters of [5.9, 6]) {
    const path = buildElevatedRoadPath(city.grid, across, levelFromMeters(meters), 'both', true);
    const deck = buildElevatedRoad(city, path, 'elevated_road');
    for (const kind of ['road', 'bike_lane'] as const) {
      const draft = { ...along, kind };
      const check = validateFreeRoadDraft(deck, draft);
      assert.equal(check.ok, meters === 6);
      if (!check.ok) assert.match(check.reason, /净空.*5\.9 米/);
      assert.equal(commitFreeRoad(deck, draft).ok, check.ok);
    }
    for (const kind of ['road', 'rail', 'hsr'] as const) {
      assert.equal(trackPreview(deck.grid, line, kind)[8], meters === 6 ? 'land' : 'invalid');
    }
    const river = flat();
    river.grid[25][25].building.type = 'water';
    const over = buildElevatedRoad(river, path, 'elevated_road');
    assert.equal(trackPreview(over.grid, line, 'road')[8], meters === 6 ? 'valid' : 'invalid');
    assert.equal(!!commitRoadBridge(over, along)?.ok, meters === 6);
  }
  console.log('✓ 明示桥头、地面吸附接坡、桥下道路和铁路反向施工净空');
}

{
  const top = build(ground, across, 3);
  const crossed = build(top, along, 1, 'both', 'elevated_road');
  const triple = build(crossed, diagonal, 2, 'both', 'elevated_avenue');
  const center = triple.grid[25][25];
  assert.deepEqual(roadLayers(center).map(deckLevel), [1, 2, 3]);
  assert.equal(elevatedAt(center, 0), undefined);
  assert.equal(elevatedAt(center, 3), top.grid[25][25].elevated);
  assert.equal(elevatedAt(center, 1), crossed.grid[25][25].elevated);
  assert.deepEqual(elevatedRoadConnections(triple.grid, 52, 25, 25),
    { north: false, south: false, east: true, west: true });
  assert.deepEqual(elevatedRoadConnections(triple.grid, 52, 25, 25, 3),
    { north: true, south: true, east: false, west: false });
  assert.ok(activeElevatedCurve(triple.grid, 25, 25, 2));
  assert.equal(activeElevatedCurve(triple.grid, 25, 25, 1), undefined);

  const torn = bulldozeTile(triple, 25, 25);
  assert.deepEqual(roadLayers(torn.grid[25][25]).map(deckLevel), [1, 2]);
  assert.equal(roadLayers(center).length, 3, '拆桥不得改写撤销快照');
  const fixed = build(torn, { ax: 25, ay: 25, bx: 25, by: 25 }, 3);
  assert.deepEqual(fixed.grid[25][25], center);
  assert.equal(torn.stats.money - fixed.stats.money, TOOL_INFO.elevated_highway.cost);
  const lower = bulldozeTile(torn, 25, 25);
  assert.equal(lower.grid[25][25].upperRoads, undefined);
  assert.equal(lower.grid[25][25].elevated, crossed.grid[25][25].elevated);
  assert.equal(bulldozeTile(lower, 25, 25).grid[25][25].elevated, undefined);
  const branch = build(top, along, 3);
  assert.ok(Object.values(elevatedRoadConnections(branch.grid, 52, 25, 25, 3)).every(Boolean));
  assert.equal(buildElevatedRoad(ground, [{ x: 25, y: 25, height: 3 }], 'elevated_road'), ground);
  console.log('✓ 三层交叉、平层相接、分层查询、按层拆除和单点修补');
}

for (const height of [1, 2, 3] as const) {
  const mainline = build(ground, across, height);
  const count = 2 * height;
  let previous = 0;
  for (let i = 0; i < count; i++) {
    const e = mainline.grid[25][5 + i].elevated!;
    assert.equal(e.slopeIndex, i);
    assert.equal(e.slopeLength, count);
    assert.ok(hasRampPair(mainline.grid, 5 + i, 25));
    assert.equal(rampHeightAt(e, 0), previous);
    previous = rampHeightAt(e, 1);
    assert.equal(rampExitLevel(e, 0), i === count - 1 ? height : 0);
    assert.equal(rampExitLevel(e, height), i === 0 ? 0 : height);
  }
  assert.equal(previous, height);
  const removed = bulldozeTile(mainline, 5 + Math.floor(count / 2), 25);
  for (let i = 0; i < count; i++) assert.equal(removed.grid[25][5 + i].elevated, undefined);
  assert.equal(deckLevel(removed.grid[25][5 + count].elevated), height);
  const short = buildElevatedRoadPath(ground.grid, { ...across, bx: 4 + 2 * count }, height);
  assert.equal(planElevatedRoad(ground.grid, short, 'elevated_road').ok, false);
  assert.equal(planElevatedRoad(ground.grid, buildElevatedRoadPath(ground.grid, across, height, 'exit'),
    'elevated_highway').ok, false, '两条地面路间不能凭空架设出口');

  const feeder = commitFreeRoad(mainline, { ax: 25, ay: 6, bx: 25, by: 12, kind: 'avenue' });
  assert.ok(feeder.ok);
  for (const access of ['entrance', 'exit'] as const) {
    for (const reverse of [false, true]) for (const bend of [{}, { cx: 28, cy: 21 }]) {
      const ends = reverse ? { ax: 25, ay: 25, bx: 25, by: 12 } : { ax: 25, ay: 12, bx: 25, by: 25 };
      const draft = { ...ends, ...bend };
      const state = build(feeder.state, draft, height, access);
      assert.equal(state.grid[13][25].building.type, 'road');
      assert.equal(state.grid[25][25].elevated, mainline.grid[25][25].elevated);
      const path = buildElevatedRoadPath(feeder.state.grid, draft, height, access);
      let slopes = 0, connectors = 0;
      for (const { x, y } of path) {
        const e = state.grid[y][x].elevated;
        if (!e || y === 25) continue;
        assert.ok(e.oneWay);
        assert.equal(deckLevel(e), height);
        if (!e.ramp) { connectors++; continue; }
        slopes++;
        assert.ok(hasRampPair(state.grid, x, y));
        assert.equal(sampledRoadAccess(state.grid[y][x]), access);
        assert.equal(e.oneWay.to, access === 'entrance' ? rampHighDirection(e) : rampLowDirection(e));
        assert.equal(rampEntryLevel(e), access === 'entrance' ? 0 : height);
      }
      assert.equal(slopes, count);
      assert.ok(connectors > 0);
    }
  }

  const manual = commitFreeRoad(mainline, { ax: 16, ay: 17, bx: 16, by: 23 });
  assert.ok(manual.ok);
  for (const tool of ['ramp_up', 'ramp_down'] as const) {
    const state = placeBuilding({ ...manual.state, selectedTool: tool }, 16, 24, 'road_ramp', null);
    const e = state.grid[24][16].elevated!;
    assert.equal(e.height, height);
    assert.equal(rampEntryLevel(e), tool === 'ramp_up' ? 0 : height);
    assert.equal(rampExitLevel(e), tool === 'ramp_up' ? height : 0);
    const restored = migrateGameState(structuredClone(state));
    assert.equal(restored.selectedTool, 'elevated_road');
    assert.deepEqual(restored.grid[24][16].elevated, e, '读档只迁移旧工具，不改变已建单格匝道');
  }
  console.log(`✓ ${height} 层高架，${count} 格缓坡，双向拖动、直线与曲线出入口、手动匝道`);
}
