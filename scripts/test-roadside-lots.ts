import { freeBuildings, siteTile, withFreeBuildings } from '@/games/isocity/freeBuildings';
import { districtsAt } from '@/games/isocity/districts';
import { computeSatisfaction } from '@/games/isocity/realism/urban';
import { resolveRealismConfig } from '@/games/isocity/config/realism';
import { setTruckFireSuppression, clearTruckFireSuppression } from '@/games/isocity/realism/fireCombat';
import { lotCells } from '@/games/isocity/freeLots';
import { planTerrainEdit } from '@/games/isocity/terrain';
import { mobilePlacementError } from '@/components/game/mobilePlacement';
import assert from 'node:assert/strict';
import './test-roadside-parking';
import * as THREE from 'three';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { createInitialGameState, simulateTick, upgradeServiceBuilding, placeBuilding, bulldozeTile, expandGrid, shrinkGrid, placeZoneArea, placeWaterTerraform } from '@/lib/simulation';
import { commitFreeRoad, nearestOnPolyline, sampleEdgeForRender, type FreeRoadDraft } from '@/games/isocity/roadNet';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { buildPreview } from '@/components/game/roam/buildPreview';
import { planBuildingSite, type BuildingPoint } from '@/components/game/roam/buildingSite';
import { buildingBrushDraft, extendLotBrush, isBrushBuilding, planBuildingBrush } from '@/components/game/roam/buildingBrush';
import { createEditorLayer } from '@/components/game/roam/editorLayer';
import { modelFor } from '@/components/game/roam/modelRegistry';
import { startWalk, moveWalk } from '@/components/game/roam/walkSurface';
import { supportsFreeLot, buildingLot, frontageAt, lotPoint, roadsideLot, roadsideLotAt } from '@/components/game/roadsideLots';
import { bindEntranceRoads, buildingEntrance, entranceAccess } from '@/components/game/entrances';
import { ROAD_HALF_WIDTH, streetEdge } from '@/components/game/streetDimensions';
import { TOOL_INFO, type BuildingType, type GameState } from '@/types/game';

function town(...roads: FreeRoadDraft[]) {
  let state = createInitialGameState(28, '沿街地块', 'plain', 73);
  state.stats.money = 100000;
  for (const row of state.grid) for (const t of row) {
    t.building.type = 'grass';
    t.zone = 'none';
    t.heightLevel = 0;
    delete t.terrainWater;
  }
  for (const road of roads) {
    const next = commitFreeRoad(state, road);
    assert.ok(next.ok);
    state = next.state;
  }
  return state;
}
function build(state: GameState, x: number, y: number, type: BuildingType) {
  const next = placeBuilding(state, x, y, type, null);
  assert.notEqual(next, state);
  Object.assign(next.grid[y][x].building, { constructionProgress: 100, level: 1 });
  return next;
}
const diagonal = { ax: 4, ay: 4, bx: 22, by: 22 };
const city = createCityLayers();
const sync = (state: GameState) => city.sync(state.grid, 0, state.roadNet);
const close = (x: number, y: number, tolerance = .001) =>
  assert.ok(Math.abs(x - y) < tolerance, x + ' ≠ ' + y);
{
  const state = build(town(diagonal), 11, 13, 'house_small');
  sync(state);
  const door = buildingEntrance(state.grid, 11, 13)!;
  close(door.yaw, Math.PI * .75);
  const distance = (x: number, z: number) => (z - x) / Math.SQRT2;
  close(distance(door.cx, door.cz) - .5, ROAD_HALF_WIDTH.road + .075, .05);
  close(distance(door.sidewalk.x, door.sidewalk.z), ROAD_HALF_WIDTH.road + .016);
  assert.equal(door.approach.length, 3);
  assert.deepEqual(entranceAccess(state.grid, 11, 13), door.access);
  const start = startWalk(state, door.outside.x, door.outside.z)!;
  const inside = moveWalk(state, start, -.24 / Math.SQRT2, .24 / Math.SQRT2);
  assert.ok(inside.visit?.inside, '从实际门口沿斜向走进房间');
  const save = decompressGameState(compressGameState(state))!;
  city.sync(save.grid!, 0, save.roadNet);
  const loaded = buildingEntrance(save.grid!, 11, 13)!;
  close(loaded.cx, door.cx);
  close(loaded.cz, door.cz);
  close(loaded.yaw, door.yaw);
  console.log('✓ 斜街住宅正面、退距、人行道、进门和分享存档重载');
}

const scene = new THREE.Scene();
const editor = createEditorLayer(scene, city);
const ray = (x: number, z: number) => new THREE.Raycaster(new THREE.Vector3(x, 8, z), new THREE.Vector3(0, -1, 0));
function plan(state: GameState, selectedTool: GameState['selectedTool'], x: number, y: number, brush: BuildingPoint[] = [], aim?: BuildingPoint['aim']) {
  return buildPreview({
    state: { ...state, selectedTool }, hover: { x, y, aim }, selectedTile: null, brush, drag: null, pickingTool: false,
    blueprintStamp: null, linear: false, zoning: false,
    road: { active: false, preview: null, sketch: null, invalid: false, elevated: null },
    terrain: { active: false, preview: null, invalid: false },
  })!;
}
{
  // 与截图相同的双向斜交街区，变电站门在地块左侧。
  const street = { ax: 4.18, ay: 22.18, bx: 22.18, by: 4.18 };
  const state = town(street, diagonal);
  sync(state);
  const pending = plan(state, 'power_plant', 13, 10);
  assert.equal(pending.lots?.length, 1);
  editor.preview(pending);
  const preview = scene.getObjectByName('Construction preview') as THREE.Mesh;
  assert.equal(preview.geometry.drawRange.count, 6);
  const worksite = placeBuilding(state, 13, 10, 'power_plant', null);
  sync(worksite);
  assert.deepEqual(roadsideLot(worksite.grid, 13, 10), pending.lots![0]);
  const built = build(state, 13, 10, 'power_plant');
  sync(built);
  const lot = roadsideLot(built.grid, 13, 10)!;
  assert.deepEqual(pending.lots![0], lot);
  for (const tool of ['select', 'bulldoze'] as const) {
    const p = plan(built, tool, 13, 10);
    assert.deepEqual(p.lots, [lot]);
    editor.preview(p);
    const line = scene.getObjectByName(tool === 'select' ? 'Selection outline' : 'Construction outline') as THREE.Mesh<THREE.InstancedBufferGeometry>;
    assert.equal(line.geometry.instanceCount, 4);
    const corners = line.geometry.getAttribute('instanceStart');
    for (let i = 0; i < 4; i++) {
      const x = corners.getX(i) - lot.cx, z = corners.getZ(i) - lot.cz;
      close(Math.abs(x * lot.dx + z * lot.dz), .99);
      close(Math.abs(x * lot.dz - z * lot.dx), .99);
    }
  }
  const b = built.grid[10][13].building;
  const model = modelFor(b, 13, 10)!;
  assert.equal(model.id, 'services:5:0');
  const u = model.portal!.u * (b.flipped ? -1 : 1);
  const front = frontageAt(built.grid, lot, u);
  const path = lotPoint(lot, u, 1.006);
  const hits = ray(path.x, path.z).intersectObject(city.roads, true);
  assert.ok(hits.some(hit => hit.object.renderOrder === 1), '门前铺装衔接到人行道');
  const point = lotPoint(lot, .88, .8);
  const pick = editor.pick(ray(point.x, point.z))!;
  assert.deepEqual([pick.x, pick.y], [13, 10], '选中旋转后超出原格的部分仍命中整栋');
  const ground = editor.pick(ray(point.x, point.z), true)!;
  assert.ok(ground.x > 14 || ground.x < 13 || ground.y > 11 || ground.y < 10);
  close(front.distance - streetEdge(front.kind), .012);
  const expanded = build(built, 15, 9, 'water_tower');
  sync(expanded);
  const tower = roadsideLot(expanded.grid, 15, 9)!;
  close(frontageAt(expanded.grid, tower, 0).distance, streetEdge('road') + .012);
  console.log('✓ 变电站非居中入口、水塔、施工预览、选中、拆除和跨格拾取');
}
{
  for (const slope of [0, .08, .3, .5, .75, 1]) {
    const state = town({ ax: 4, ay: 4, bx: 24, by: 4 + 20 * slope });
    for (const tool of ['house_small', 'power_plant'] as const) {
      const size = tool === 'power_plant' ? 2 : 1;
      const cells = [];
      let placed = state;
      for (let x = 7; x < 20; x += size) {
        let y = Math.ceil(4 + slope * (x - 4));
        while (placeBuilding(placed, x, y, tool, null) === placed && y < 24) y++;
        cells.push({ x, y });
        placed = build(placed, x, y, tool);
      }
      const preview = plan(state, tool, 7, cells[0].y, cells);
      assert.equal(preview.lots?.length, cells.length, tool + ' 连建时不能退回原格，斜率 ' + slope);
      bindEntranceRoads(placed.grid, placed.roadNet);
      let last = -Infinity;
      for (const [i, p] of cells.entries()) {
        const lot = roadsideLot(placed.grid, p.x, p.y)!;
        assert.deepEqual(lot, preview.lots![i]);
        close(lot.dx + lot.dz * slope, 0);
        const along = (lot.cx + lot.cz * slope) / Math.hypot(1, slope);
        assert.ok(along - last >= size - 1e-5, '连排无重叠');
        last = along;
      }
    }
  }
  console.log('✓ 不同斜率的连续笔刷预览与逐栋建成的位置相同');
}
{
  for (const kind of ['avenue', 'road_oneway'] as const) {
    const state = build(town({ ax: 3, ay: 9, bx: 23, by: 9, cx: 13, cy: 17, kind }), 11, 14, 'pool_villa');
    state.grid[14][11].building.flipped = true;
    sync(state);
    const lot = roadsideLot(state.grid, 11, 14)!;
    const net = state.roadNet!;
    const curve = sampleEdgeForRender(net, net.edges[lot.front.edgeId]);
    for (let u = -1; u <= 1; u += .05) {
      const p = lotPoint(lot, u, 1);
      const gap = nearestOnPolyline(curve, p.x, p.z).dist - streetEdge(kind);
      assert.ok(gap > -.003 && gap < .25, '弯道整条临街边应留在人行道外');
    }
    const e = buildingEntrance(state.grid, 11, 14)!;
    close(nearestOnPolyline(curve, e.sidewalk.x, e.sidewalk.z).dist, ROAD_HALF_WIDTH[kind] + .016, .008);
    const gate = e.approach[1];
    assert.ok(Math.hypot(gate.x - e.sidewalk.x, gate.z - e.sidewalk.z) < .24, '镜像门前不能斜穿整个地块');
  }
  console.log('✓ 林荫大道、单行道、弯道退距和别墅镜像门');
}
{
  const state = town({ ax: 3, ay: 6, bx: 23, by: 6, cx: 13, cy: 8 });
  const row = Array.from({ length: 11 }, (_, i) => ({ x: i + 8, y: 8 }));
  const lots = plan(state, 'house_small', 8, 8, row).lots!;
  assert.equal(lots.length, row.length, '浅弯处相邻地块的内角不能挤回原格');
  assert.ok(lots[0].dx * lots.at(-1)!.dx < 0);
  for (let i = 1; i < lots.length; i++) {
    const a = lots[i - 1], b = lots[i];
    for (const v of [-.5, .5]) assert.ok(lotPoint(a, -.5, v).x <= lotPoint(b, .5, v).x + .001);
  }
  console.log('✓ 弯道连续摆放时前后两角有足够间距');
}
{
  const side = { ax: 3, ay: 8.4, bx: 23, by: 8.4 };
  const blocked = build(town(side), 10, 10, 'house_small');
  blocked.grid[9][10].building.type = 'water';
  const elevated = build(town(side), 10, 10, 'house_small');
  elevated.grid[9][10].elevated = { type: 'road' };
  const distant = build(town(side), 10, 17, 'house_small');
  const highway = build(town({ ...side, kind: 'highway' }), 10, 10, 'house_small');
  for (const state of [blocked, elevated, distant, highway]) {
    sync(state);
    assert.ok(!roadsideLot(state.grid, 10, state === distant ? 17 : 10));
  }
  const fresh = build(town(side), 10, 10, 'house_small');
  sync(fresh);
  assert.ok(roadsideLot(fresh.grid, 10, 10));
  const unchanged = fresh.grid.slice();
  city.sync(unchanged, 0, fresh.roadNet);
  assert.equal(roadsideLot(unchanged, 10, 10), roadsideLot(fresh.grid, 10, 10));
  city.sync(unchanged, 0);
  assert.ok(!roadsideLot(unchanged, 10, 10));
  console.log('✓ 水域、高架、远地、高速不吸附，快照复用和路网清除');
}
{
  // 两排地块的可用进深比四格少约 0.1 格，不能强行把院墙叠在一起。
  let state = town({ ax: 8, ay: 10.84, bx: 16.5, by: 19.34 },
    { ax: 5, ay: 14.10, bx: 13.6, by: 22.7 }, { ax: 17, ay: 10.86, bx: 6.5, by: 21.36 });
  const homes = [{ x: 13, y: 18 }, { x: 11, y: 18 }, { x: 13, y: 20 }];
  for (const { x, y } of homes) state = build(state, x, y, 'mansion');
  state = build(build(state, 15, 16, 'police_station'), 16, 17, 'fire_station');
  sync(state);
  const lots = homes.map(p => roadsideLot(state.grid, p.x, p.y)!);
  for (const [i, lot] of lots.entries()) {
    assert.ok(lot, '窄街区不能整体回退到方格朝向');
    close(Math.abs(lot.dx), Math.SQRT1_2);
    close(lot.front.distance - 1, streetEdge('road') + .012);
    for (const other of lots.slice(0, i)) {
      const dx = lot.cx - other.cx, dz = lot.cz - other.cz;
      assert.ok(Math.max(Math.abs(dx + dz), Math.abs(dx - dz)) / Math.SQRT2 >= 2 - 1e-6);
    }
  }
  const police = roadsideLot(state.grid, 15, 16)!;
  // 鼠标真正命中警局旁的草地，取整后却是道路。预览、点选、拖建、重载都要一致。
  const aim = { x: 13.79, y: 15.54 };
  const at = { x: 14, y: 16, aim };
  const tool = { ...state, selectedTool: 'parking_lot' as const };
  assert.equal(tool.grid[16][14].building.type, 'road');
  assert.equal(placeBuilding(tool, 14, 16, 'parking_lot', null), tool);
  const preview = plan(tool, 'parking_lot', 14, 16, [], aim);
  assert.ok(preview.valid && preview.lots?.length === 1);
  assert.equal(preview.siteHint, '车场入口已接机动车道');
  const { origin, draft } = planBuildingSite(tool, at);
  assert.ok(origin.freeLot);
  assert.deepEqual(planBuildingBrush(tool, [at]), [origin]);
  const committed = placeBuilding(tool, origin.x, origin.y, 'parking_lot', null, undefined, undefined, undefined, origin.freeLot);
  assert.equal(committed.grid[16][14], tool.grid[16][14], '保留路网和通行格');
  sync(committed);
  const lot = roadsideLot(committed.grid, origin.x, origin.y)!;
  assert.deepEqual(lot, preview.lots[0]);
  assert.deepEqual(lot, roadsideLot(draft.grid, origin.x, origin.y));
  close(lot.cx + lot.cz, aim.x + aim.y);
  assert.deepEqual(roadsideLot(committed.grid, 15, 16), police);
  const exposed = editor.pick(ray(12.52, 19.94));
  assert.equal(exposed, null, '空地不能误选相邻别墅');
  const reload = decompressGameState(compressGameState(committed))!;
  bindEntranceRoads(reload.grid!, reload.roadNet);
  assert.deepEqual(roadsideLot(reload.grid!, origin.x, origin.y), lot);
  for (const p of [...homes].reverse()) {
    assert.deepEqual(roadsideLot(reload.grid!, p.x, p.y), roadsideLot(state.grid, p.x, p.y));
  }
  const bikeTool = { ...committed, selectedTool: 'bike_parking' as const };
  const add = planBuildingSite(bikeTool, { x: 13, y: 20, aim: { x: 12.52, y: 19.94 } });
  assert.notEqual(add.draft, bikeTool, '可在别墅原格露出的地面补建车棚');
  assert.ok(roadsideLot(add.draft.grid, add.origin.x, add.origin.y));
  homes.forEach((p, i) => {
    const updated = roadsideLot(add.draft.grid, p.x, p.y)!;
    close(updated.cx, lots[i].cx);
    close(updated.cz, lots[i].cz);
    close(updated.yaw, lots[i].yaw);
    assert.deepEqual(updated.front, lots[i].front);
  });
  for (const [x, y] of [[14.08, 16.92], [lot.cx, lot.cz], [police.cx, police.cz], [15, 21]]) {
    const blocked = planBuildingSite(bikeTool, { x: Math.round(x), y: Math.round(y), aim: { x, y } });
    assert.equal(blocked.draft === bikeTool, true, '道路、停车场、警局及邻楼超出原格部分不可叠建');
  }
  console.log('✓ 两排相对的别墅沿街错开，警局旁和院子之间补建，预览、笔刷、存档一致');
}

{
  const empty = town();
  const aim = { x: 10.1, y: 7.3 };
  const preview = plan(empty, 'parking_lot', 10, 7, [], aim);
  assert.ok(preview.valid);
  assert.match(preview.siteHint!, /补接机动车道/);
  const parked = build(empty, 10, 7, 'parking_lot');
  const road = commitFreeRoad(parked, { ax: 4, ay: 5.7, bx: 22, by: 5.7 });
  assert.ok(road.ok);
  sync(road.state);
  const lot = roadsideLot(road.state.grid, 10, 7)!;
  assert.ok(lot, '可先建停车场，铺路后自动对齐');
  close(lot.front.distance - .5, streetEdge('road') + .012);
  const neighbor = plan(road.state, 'parking_lot', 10, 7, [], { x: lot.cx, y: lot.cz });
  assert.equal(neighbor.valid, false);
  assert.match(neighbor.siteHint!, /相邻地块重叠，放不下 1×1/);
  for (let i = 0; i < 50; i++) {
    const y = 5.7 + .26 + .05 * i;
    assert.ok(plan(road.state, 'parking_lot', 17, Math.round(y), [], { x: 17.16, y }).valid,
      '从路缘到自由空地的连续点选不应有死区');
  }
  console.log('✓ 允许先建停车场后接路，选址提示区分可以施工和可以通车');
}

{
  // 四邻连通的斜路向一侧额外占格，同样长的道路两侧应能摆下一样多的地块。
  for (const type of ['parking_lot', 'mansion'] as const) for (const side of [-1, 1]) {
    const size = type === 'parking_lot' ? 1 : 2;
    let state: GameState = { ...town(diagonal), selectedTool: type };
    const placed = [];
    for (let i = 0; i < 20 / size; i++) {
      const centre = 6 + i * (size + .025) / Math.SQRT2;
      const across = side * (size / 2 + streetEdge('road') + .012) / Math.SQRT2;
      const aim = { x: centre + across, y: centre - across };
      const { draft, origin } = planBuildingSite(state, { x: Math.round(aim.x), y: Math.round(aim.y), aim });
      assert.notEqual(draft === state, true, type + ' 第 ' + i + ' 栋');
      placed.push({ ...origin, aim });
      state = draft;
    }
    for (const p of placed) {
      const lot = roadsideLot(state.grid, p.x, p.y)!;
      assert.ok(lot);
      close(lot.cx, p.aim.x);
      close(lot.cz, p.aim.y);
    }
  }
  console.log('✓ 斜路两侧分别连续放下 20 座停车场或 10 栋豪宅，沿街位置保持在指针处');
}
{
  const state = { ...town(), selectedTool: 'police_station' as const };
  const yaw = Math.PI / 4, d = Math.SQRT1_2 / 2;
  const left = { x: 12, y: 12, aim: { x: 12 - d, y: 12 + d }, yaw };
  const right = { x: 12, y: 12, aim: { x: 12 + d, y: 12 - d }, yaw };
  const a = planBuildingSite(state, left);
  assert.ok(a.origin.freeLot);
  const city2 = { ...a.draft, selectedTool: 'parking_lot' as const };
  const b = planBuildingSite(city2, right);
  assert.ok(b.origin.freeLot, '同一格内实际共边的地块可分别落位');
  assert.notDeepEqual([a.origin.x, a.origin.y], [b.origin.x, b.origin.y]);
  const tried = planBuildingSite(city2, { ...right, aim: { ...right.aim, x: right.aim.x - .001 } });
  assert.equal(tried.draft === city2, true, '实际重叠时拒绝建造');
  const reload = decompressGameState(compressGameState(b.draft))!;
  for (const { origin: p } of [a, b]) {
    const lot = buildingLot(reload.grid!, p.x, p.y)!;
    assert.deepEqual([lot.cx, lot.cz, lot.yaw], p.freeLot);
    assert.deepEqual(roadsideLotAt(reload.grid!, lot.cx, lot.cz), lot);
    assert.equal(roadsideLot(reload.grid!, p.x, p.y), undefined);
  }
  sync(b.draft);
  for (const { origin: p } of [a, b]) {
    const [x, z] = p.freeLot!;
    const picked = editor.pick(ray(x, z));
    assert.deepEqual([picked?.x, picked?.y], [p.x, p.y]);
    const preview = plan(b.draft, 'bulldoze', p.x, p.y);
    assert.equal(preview.lots?.length, 1);
    assert.equal(preview.lots?.[0].cx, x);
  }
  const erased = bulldozeTile(b.draft, a.origin.x, a.origin.y);
  assert.equal(roadsideLotAt(erased.grid, a.origin.x, a.origin.y), undefined);
  assert.deepEqual(siteTile(erased.grid, b.origin.x, b.origin.y)?.building.freeLot, b.origin.freeLot);
  assert.ok(siteTile(b.draft.grid, a.origin.x, a.origin.y)?.building.freeLot);
  console.log('✓ 同一逻辑格内两栋 45° 建筑可共边，跨格拾取、读档、独立拆除且保留旧快照');
}
{
  const state = { ...town(), selectedTool: 'mansion' as const };
  const yaw = 23 * Math.PI / 180;
  const at = { x: 10, y: 12, aim: { x: 10.316, y: 12.183 }, yaw };
  const { draft, origin } = planBuildingSite(state, at);
  assert.deepEqual(origin.freeLot, [10.316, 12.183, yaw]);
  const { x, y } = origin;
  const lot = buildingLot(draft.grid, x, y)!;
  for (const s of [state, draft]) {
    sync(s);
    const preview = plan(s, 'mansion', at.x, at.y, [at]);
    assert.equal(preview.valid, s === state);
    assert.deepEqual(preview.lots, [lot]);
    editor.preview(preview);
    const fill = scene.getObjectByName('Construction preview') as THREE.Mesh;
    assert.equal(fill.geometry.drawRange.count, 6, '可建和冲突时都只显示旋转后的地块，不叠加整格色块');
  }
  assert.equal(draft.grid.flat().filter(t => t.building.type === 'empty').length, 0);
  assert.equal(mobilePlacementError(state.grid, origin, 'mansion', state.stats.money), null);
  const covered = [...lotCells(lot)].find(p => p.x === 11 && p.y === 12)!;
  assert.ok(covered && draft.grid[covered.y][covered.x].building.type === 'grass');
  assert.ok(placeBuilding(draft, covered.x, covered.y, 'park', null) === draft);
  assert.ok(placeZoneArea(draft, covered, covered, 'residential') === draft);
  assert.ok(placeWaterTerraform(draft, covered.x, covered.y) === draft);
  assert.ok(!planTerrainEdit(draft, 'terrain_raise', [covered]).valid);
  assert.ok(!commitFreeRoad(draft, { ax: 3, ay: 13.4, bx: 23, by: 13.4 }).ok);
  const clearRoad = commitFreeRoad(draft, { ax: 3, ay: 13.84, bx: 23, by: 13.84 });
  assert.ok(clearRoad.ok);
  sync(clearRoad.state);
  assert.deepEqual(buildingLot(clearRoad.state.grid, x, y), lot, '后修道路保持原地块不动');
  const expanded = expandGrid(draft.grid, draft.gridSize, 3, draft);
  const shifted = buildingLot(expanded.grid, x + 3, y + 3)!;
  close(shifted.cx, lot.cx + 3);
  close(shifted.cz, lot.cz + 3);
  const back = shrinkGrid(expanded.grid, expanded.newSize, 3)!;
  close(buildingLot(back.grid, x, y)!.cx, lot.cx);
  const near = planBuildingSite(state, { x: 1, y: 10, aim: { x: 1, y: 10 }, yaw });
  assert.ok(near.origin.freeLot);
  const cut = shrinkGrid(near.draft.grid, state.gridSize, 1)!;
  assert.equal(cut.freeBuildings.length, 0);
  assert.equal(planBuildingSite(state, { ...at, x: 0, aim: { x: .763, y: 12 } }).draft === state, true);
  assert.equal(planBuildingSite(state, { ...at, yaw: NaN }).draft === state, true);
  const common = { x: 7.279, y: 8.049 };
  const plain = planBuildingSite(state, { x: 7, y: 8, aim: common });
  assert.deepEqual(plain.origin.freeLot, [common.x, common.y, 0], '远离道路时不会吸回格心');
  const fromNeighbor = planBuildingSite(state, { x: 8, y: 8, aim: common });
  assert.deepEqual(fromNeighbor.origin, plain.origin, '地块位置只取决于指针世界坐标');
  console.log('✓ 精确角度和中心点、地块边界、道路反向碰撞、分区与地形保护、扩缩城');
}
{
  const road = town({ ax: 4, ay: 9, bx: 23, by: 9 });
  const state = { ...road, selectedTool: 'parking_lot' as const };
  const target = { x: 11, y: 8, aim: { x: 11.38246, y: 7.71 } };
  const snapped = planBuildingSite(state, target), free = planBuildingSite(state, { ...target, yaw: 0 });
  assert.ok(snapped.origin.freeLot && free.origin.freeLot);
  close(snapped.origin.freeLot[1], 9 - .5 - streetEdge('road') - .012);
  assert.deepEqual(free.origin.freeLot, [target.aim.x, target.aim.y, 0]);
  assert.ok(!roadsideLot(free.draft.grid, free.origin.x, free.origin.y));
  const away = { ...town(), selectedTool: 'parking_lot' as const };
  const built = planBuildingSite(away, { ...target, yaw: 0 });
  const connect = commitFreeRoad(built.draft, { ax: 4, ay: 8.51, bx: 23, by: 8.51 });
  assert.ok(connect.ok);
  sync(connect.state);
  const access = roadsideLot(connect.state.grid, built.origin.x, built.origin.y)!;
  assert.ok(access);
  close(access.cz, target.aim.y);
  close(access.yaw, 0);
  console.log('✓ 自动吸附和自由摆放可切换，先放车场再接路不改变落点');
}
{
  const empty = town();
  const types = (Object.keys(TOOL_INFO) as GameState['selectedTool'][]).filter(type => isBrushBuilding(type) && supportsFreeLot(type));
  assert.ok(types.includes('university') && types.includes('school') && types.includes('parking_lot'));
  for (const type of types) {
    const { draft, origin } = planBuildingSite({ ...empty, selectedTool: type }, {
      x: 14, y: 13, aim: { x: 13.623, y: 12.784 }, yaw: 17 * Math.PI / 180,
    });
    assert.ok(origin.freeLot, type);
    const lot = buildingLot(draft.grid, origin.x, origin.y)!;
    const corner = lotPoint(lot, lot.size * .49, -lot.size * .49);
    assert.deepEqual(roadsideLotAt(draft.grid, corner.x, corner.z), lot, type);
    assert.equal(siteTile(draft.grid, origin.x, origin.y)?.building.type, type);
    assert.equal(draft.freeBuildings?.length, 1);
    assert.ok(draft.grid.every((row, i) => row === empty.grid[i]));
    assert.equal(bulldozeTile(draft, origin.x, origin.y).freeBuildings?.length, 0);
  }
  console.log('✓ ' + types.length + ' 种手建建筑逐一验证非整数中心、17° 旋转、边角拾取与拆除');
}
{
  // 先建车场。路中心线与车场中心的四舍五入结果相同，但实际尚有 0.05 格的间距。
  const state = { ...town(), selectedTool: 'parking_lot' as const };
  const at = { x: 10, y: 9, aim: { x: 10.37, y: 8.6 }, yaw: 0 };
  const { draft, origin } = planBuildingSite(state, at);
  assert.deepEqual([origin.x, origin.y], [at.aim.x, at.aim.y]);
  const b = draft.freeBuildings![0];
  const road = commitFreeRoad(draft, { ax: 3, ay: 9.4, bx: 22, by: 9.4 });
  assert.ok(road.ok);
  sync(road.state);
  assert.equal(road.state.grid[9][10].building.type, 'road');
  const moved = roadsideLotAt(road.state.grid, at.aim.x, at.aim.y)!;
  assert.ok(moved);
  assert.equal(siteTile(road.state.grid, moved.x, moved.y)?.building, b);
  assert.ok(roadsideLot(road.state.grid, moved.x, moved.y));
  assert.equal(draft.grid[9][10].building.type, 'grass');
  console.log('✓ 先建停车场，后修道路与停车场共用原逻辑格，不覆盖车辆入口和建筑记录');
}
{
  for (const yaw of [undefined, Math.PI / 4, 17 * Math.PI / 180]) {
    const state = { ...(yaw === undefined ? town(diagonal) : town()), selectedTool: 'parking_lot' as const };
    const angle = yaw ?? -Math.PI / 4;
    const point = (s: number) => {
      const aim = { x: 8.6 + Math.cos(angle) * s, y: 13.4 - Math.sin(angle) * s };
      if (yaw === undefined) aim.y -= 3.6;
      return { x: Math.round(aim.x), y: Math.round(aim.y), aim, yaw };
    };
    for (const steps of [[0, 10, 0], Array.from({ length: 101 }, (_, i) => i / 10)]) {
      let prev: BuildingPoint | null = null;
      const cells = new Map<number, BuildingPoint>();
      for (const step of steps) prev = extendLotBrush(state, cells, prev, point(step));
      const origins = planBuildingBrush(state, cells.values());
      assert.equal(cells.size, 11);
      assert.equal(origins.length, 11);
      for (const [i, p] of origins.entries()) {
        const [x, y] = p.freeLot!;
        if (i) {
          const [a, b] = origins[i - 1].freeLot!;
          close(Math.hypot(x - a, y - b), 1, 1e-6);
        }
        if (yaw !== undefined) close(p.freeLot![2], yaw);
      }
    }
  }
  console.log('✓ 斜向拖建按真实地块宽度连续共边，快拖、慢拖与原路折返一致');
}
{
  // 先围一圈再向内补建，检查路网栅格不会阻碍连续摆放。
  const street = { ax: 4, ay: 24, bx: 24, by: 4 };
  const points = [];
  for (let u = -7.5; u < 8; u++) for (let v = -7.5; v < 8; v++) {
    const across = v + Math.sign(v) * (streetEdge('road') + .012);
    const aim = { x: 14 + (across + u) * Math.SQRT1_2, y: 14 + (across - u) * Math.SQRT1_2 };
    points.push({ aim, x: Math.round(aim.x), y: Math.round(aim.y), yaw: Math.PI / 4, order: Math.max(Math.abs(u), Math.abs(across)) });
  }
  points.sort((a, b) => b.order - a.order);
  for (const roadFirst of [true, false]) {
    const state = { ...(roadFirst ? town(street) : town()), selectedTool: 'house_small' as const };
    state.stats.money = points.length * TOOL_INFO.house_small.cost;
    const { origins, draft } = buildingBrushDraft(state, points);
    assert.equal(origins.length, points.length);
    if (roadFirst) {
      const preview = plan(state, 'house_small', 14, 14, points);
      assert.deepEqual(preview.lots?.map(l => [l.cx, l.cz]), points.map(p => [p.aim.x, p.aim.y]));
    }
    const result = roadFirst ? { ok: true as const, state: draft } : commitFreeRoad(draft, street);
    assert.ok(result.ok);
    const grid = decompressGameState(compressGameState(result.state))!.grid!;
    assert.equal(freeBuildings(grid).filter(t => t.type === 'house_small').length, points.length);
    for (const { aim, yaw } of points) {
      const lot = roadsideLotAt(grid, aim.x, aim.y)!;
      assert.deepEqual([lot.cx, lot.cz, lot.yaw], [aim.x, aim.y, yaw]);
    }
    assert.ok(state.grid.flat().every(t => !t.building.freeLot));
  }
  console.log('✓ 斜街两侧由外向内密铺 256 栋，先建路或先建楼均能填满，逐栋验证读档后位置与朝向');
}
{
  const blocked = town({ ax: 1, ay: 10.6, bx: 26, by: 10.6 }, { ax: 1, ay: 12.4, bx: 26, by: 12.4 });
  for (const row of blocked.grid) for (const t of row) if (t.building.type === 'grass') t.building.type = 'water';
  assert.ok(blocked.grid.flat().every(t => t.building.type === 'water' || t.building.type === 'road'));
  const original = JSON.stringify(blocked.grid);
  assert.match(plan(blocked, 'police_station', 13, 11, [], { x: 13.4, y: 10.6 }).siteHint!, /占用道路/);
  assert.match(plan(blocked, 'police_station', 13, 6, [], { x: 13.4, y: 6.1 }).siteHint!, /水面/);
  const police = planBuildingSite({ ...blocked, selectedTool: 'police_station' }, {
    x: 13, y: 12, aim: { x: 13.4, y: 11.5 }, yaw: 0,
  });
  assert.ok(police.origin.freeLot, '只要路幅之间有空间，整张地图无可用记录格仍可建造');
  const parking = planBuildingSite({ ...police.draft, selectedTool: 'parking_lot' }, {
    x: 14, y: 12, aim: { x: 14.4, y: 11.5 }, yaw: 0,
  });
  assert.ok(parking.origin.freeLot);
  assert.equal(JSON.stringify(parking.draft.grid), original);
  assert.equal(parking.draft.freeBuildings?.length, 2);
  assert.ok(roadsideLot(parking.draft.grid, 14.4, 11.5));
  const loaded = decompressGameState(compressGameState(parking.draft))!;
  assert.deepEqual(loaded.freeBuildings, parking.draft.freeBuildings);
  const ground = (grid: GameState['grid']) => grid.map(row => row.map(t => [t.building.type, t.roadEdgeId, t.heightLevel]));
  assert.deepEqual(ground(loaded.grid!), ground(blocked.grid));
  const restored = JSON.stringify(loaded.grid);
  const erased = bulldozeTile({ ...parking.draft, ...loaded }, 13.4, 11.5);
  assert.equal(erased.freeBuildings?.[0].id, parking.draft.freeBuildings![1].id);
  assert.equal(JSON.stringify(erased.grid), restored);
  assert.equal(parking.draft.freeBuildings?.length, 2);
  console.log('✓ 全城地形格都已是水或路，仍可在实际路幅之间建警局和停车场，存档与拆除均独立');
}
{
  let state = town();
  const targets = [
    ['power_plant', 10.15, 8.1], ['water_tower', 14.4, 8.12], ['police_station', 12.1, 11.1],
    ['house_small', 12 - Math.SQRT1_2 / 2, 14 + Math.SQRT1_2 / 2],
    ['house_small', 12 + Math.SQRT1_2 / 2, 14 - Math.SQRT1_2 / 2],
  ] as const;
  for (const [tool, x, y] of targets) {
    const site = planBuildingSite({ ...state, selectedTool: tool }, { x: Math.round(x), y: Math.round(y), aim: { x, y }, yaw: Math.PI / 4 });
    assert.ok(site.origin.freeLot, tool);
    state = site.draft;
  }
  state.disastersEnabled = false;
  const snapshot = JSON.stringify(state.freeBuildings);
  const before = state;
  for (let i = 0; i < 96; i++) state = simulateTick(state);
  assert.equal(JSON.stringify(before.freeBuildings), snapshot);
  assert.ok(state.freeBuildings!.every(b => b.constructionProgress === 100 && b.watered && b.powered));
  assert.equal(state.budget.police.cost, 50);
  assert.ok(state.freeBuildings!.slice(-2).every(b => b.population > 0));
  assert.equal(state.stats.population, state.freeBuildings!.reduce((sum, b) => sum + b.population, 0));
  assert.equal(state.stats.jobs, state.freeBuildings!.reduce((sum, b) => sum + b.jobs, 0));
  assert.equal(state.grid.flat().filter(t => t.building.type !== 'grass').length, 0);
  const upgraded = upgradeServiceBuilding(state, 12.1, 11.1)!;
  assert.equal(upgraded.freeBuildings![2].level, state.freeBuildings![2].level + 1);
  const homes = state.freeBuildings!.slice(-2);
  const sat = computeSatisfaction(state.grid, state.gridSize, state.services, state.serviceNodes, state.realismMetrics, resolveRealismConfig(state.realism));
  assert.equal(sat.totalPopulation, state.stats.population);
  assert.deepEqual(new Set(sat.list.map(s => s.tileKey)), new Set(homes.map(b => b.freeLot.slice(0, 2).join(','))));
  const districts = [{ id: 'a', name: '街区', kind: 'district' as const, cells: [14 * state.gridSize + 12] }];
  for (const { freeLot: [x, y] } of homes) assert.equal(districtsAt({ ...state, districts }, x, y).district, districts[0]);
  console.log('✓ 独立实体可接水电、完工、入住、计入统计和预算、升级，同格住宅不会互相覆盖');
  const fires = withFreeBuildings({ ...state, disastersEnabled: true }, state.freeBuildings!.map(b =>
    homes.includes(b) ? { ...b, onFire: true, fireProgress: 1 } : b));
  const [x, y] = homes[0].freeLot;
  setTruckFireSuppression(42, x, y, 3);
  try {
    const saved = simulateTick(fires);
    assert.deepEqual(saved.freeBuildings!.slice(-2).map(b => b.onFire), [false, true]);
    assert.deepEqual(fires.freeBuildings!.slice(-2).map(b => b.onFire), [true, true]);
  } finally {
    clearTruckFireSuppression(42);
  }
  console.log('✓ 同格住宅分别计算满意度和火情，消防车只扑灭指定楼栋');
}
editor.dispose();
for (const group of [city.buildings, city.roads, city.terrain]) disposeGroup(group);
