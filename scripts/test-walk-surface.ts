import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState, getBuildingSize } from '@/lib/simulation';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { applyTerrainRoute } from '@/games/isocity/terrainRoutes';
import { buildingEntrance } from '@/components/game/entrances';
import { moveWalk, startWalk } from '@/components/game/roam/walkSurface';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import type { BuildingType } from '@/types/game';

const city = createInitialGameState(16, '步行测试', 'plain', 27);
for (const row of city.grid) for (const tile of row) {
  tile.building = { ...tile.building, type: 'grass', constructionProgress: 100, abandoned: false };
  tile.heightLevel = 0;
  tile.terrainWater = false;
}
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
const eye = .088;

function place(type: BuildingType, dx = 0, dz = 1, flipped = false) {
  const state = structuredClone(city);
  const { width, height } = getBuildingSize(type);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    state.grid[6 + j][6 + i].building.type = i || j ? 'empty' : type;
  }
  state.grid[6][6].building.flipped = flipped;
  state.grid[6 + (dz > 0 ? height : dz)][6 + (dx > 0 ? width : dx)].building.type = 'road';
  return state;
}

for (const type of ['house_small', 'shop_small', 'corner_bistro', 'office_high', 'finance_tower', 'pool_villa'] as const) {
  for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) for (const mirror of [true, false]) {
    const state = place(type, dx, dz, mirror);
    const e = buildingEntrance(state.grid, 6, 6)!;
    const spawn = startWalk(state, e.cx, e.cz)!;
    near(spawn.x, e.outside.x);
    near(spawn.z, e.outside.z);
    const landing = startWalk(state, e.outside.x, e.outside.z)!;
    assert.ok(landing.visit && !landing.visit.inside && landing.visit.open > 0, type);
    const threshold = moveWalk(state, landing, -dx * .112, -dz * .112);
    assert.equal(threshold.visit?.open, 1);
    const room = moveWalk(state, threshold, -dx * .14, -dz * .14);
    assert.ok(room.visit?.inside && room.visit.followed);
    near(room.y, .082 + e.threshold.lift);
    const back = moveWalk(state, room, -dx * 4, -dz * 4);
    assert.ok(back.visit?.inside && !back.visit.open);
    assert.ok(Math.hypot(back.x - e.threshold.x, back.z - e.threshold.z) < e.depth);
    const side = moveWalk(state, room, dz * 4, -dx * 4);
    assert.ok(side.visit?.inside);
    const exit = moveWalk(state, room, dx * .25, dz * .25);
    assert.ok(exit.visit && !exit.visit.inside && exit.visit.activity === 'exit');
    const offAxis = moveWalk(state, landing, dz * .095, -dx * .095);
    assert.ok(!moveWalk(state, offAxis, -dx, -dz).visit?.inside, '窗户和墙禁止穿越');
    const jamb = moveWalk(state, landing, dz * .056, -dx * .056);
    assert.ok(moveWalk(state, jamb, -dx * .23, -dz * .23).visit?.inside, '门框内侧可贴边滑入');
    assert.ok(!startWalk(state, room.x, room.z, 3)!.visit?.inside, '飞行落地不可进入封闭房间');
    const changed = structuredClone(state);
    changed.grid[6][6].building.abandoned = true;
    assert.equal(moveWalk(changed, room, 0, 0).visit, null);
  }
}
console.log('✓ 6 种建筑 × 4 朝向 × 2 镜像，步行开门、进出、墙面及室内碰撞、建筑关闭后恢复');

{
  const state = place('house_small');
  const layers = createCityLayers();
  layers.sync(state.grid, 0);
  const camera = new THREE.PerspectiveCamera(67, 1.6, .004, 200);
  const e = buildingEntrance(state.grid, 6, 6)!;
  const street = startWalk(state, 6, 7)!;
  const nearDoor = moveWalk(state, street, 0, e.threshold.z - street.z + .05);
  assert.equal(nearDoor.visit?.open, 1);
  camera.position.copy(nearDoor);
  camera.updateMatrixWorld();
  layers.updateDetails(camera, true);
  const ray = new THREE.Raycaster(camera.position, new THREE.Vector3(0, 0, -1), 0, .14);
  layers.updateInteriors(camera, true, [], 0);
  assert.ok(ray.intersectObject(layers.buildings).length, '无人时由实物门扇遮挡');
  layers.updateInteriors(camera, true, [nearDoor.visit!], 0);
  assert.equal(ray.intersectObject(layers.buildings).length, 0, '玩家的开门状态驱动实际三维门扇');
  const room = moveWalk(state, nearDoor, 0, -.26);
  camera.position.copy(room);
  camera.rotation.y = Math.PI;
  layers.updateInteriors(camera, true, [room.visit!], 0);
  assert.ok(layers.visibleInterior(6, 6) && room.visit?.inside);
  const outside = moveWalk(state, room, 0, 1);
  assert.ok(!outside.visit && outside.z > 7);
  for (const group of [layers.terrain, layers.roads, layers.buildings]) disposeGroup(group);
  console.log('✓ 从街道进屋后转身走出，三维门扇射线和移动端室内可见性');
}

{
  const state = place('hospital');
  // Completed hospitals have a public entrance. Test a closed multi-tile lot explicitly.
  state.grid[6][6].building.constructionProgress = 60;
  assert.equal(buildingEntrance(state.grid, 6, 6), null);
  const { width, height } = getBuildingSize('hospital');
  const street = startWalk(state, 6, 6 + height)!;
  const blocked = moveWalk(state, street, 0, -5);
  assert.ok(blocked.z >= 6 + height - .5 && !blocked.visit);
  const slide = moveWalk(state, blocked, width - .6, -.2);
  assert.ok(slide.x > 6 && slide.z >= 6 + height - .5);
  assert.ok(moveWalk(city, startWalk(city, 1, 1)!, -5, 0).x > -.5);
  const water = structuredClone(city);
  for (const row of water.grid) for (const tile of row) tile.building.type = 'water';
  assert.equal(startWalk(water, 2, 2), null);
  water.grid[2][4].building.type = 'road';
  const dry = startWalk(water, 2, 2)!;
  near(dry.x, 4);
  assert.ok(moveWalk(water, dry, -5, 0).x >= 3.5);
  console.log('✓ 未开放建筑占地与滑墙、地图边界、水面和最近落脚点');
}

{
  const state = structuredClone(city);
  state.grid[5][4].heightLevel = 2;
  near(moveWalk(state, startWalk(state, 3, 5)!, .5, 0).y, eye + TERRAIN_STEP_3D);
  state.grid[7][3].heightLevel = 3;
  state.grid[7][9].heightLevel = 4;
  state.grid[7][6].building.type = 'water';
  const valley = applyTerrainRoute(state, 'terrain_bridge', [{ x: 3, y: 7 }, { x: 9, y: 7 }]);
  const deck = moveWalk(valley, startWalk(valley, 3, 7)!, 3, 0);
  near(deck.y, 3.5 * TERRAIN_STEP_3D + eye);
  assert.ok(moveWalk(valley, deck, 0, 1).z < 7.25);
  near(moveWalk(valley, deck, 3, 0).x, 9);
  state.grid[8][5].building = { ...state.grid[8][5].building, type: 'bridge', bridgeOrientation: 'ew' };
  const bridge = startWalk(state, 5, 8)!;
  assert.ok(moveWalk(state, bridge, 1, 0).x < 5.25);
  near(moveWalk(state, bridge, 0, 1).z, 9);
  console.log('✓ 贴地行走，跨谷桥标高、跨水桥方向及桥面边界');
}

{
  const state = structuredClone(city);
  for (let x = 3; x <= 8; x++) state.grid[6][x].building.type = 'road';
  state.grid[6][4].elevated = { type: 'road', ramp: 'both', slopePart: 'low' };
  state.grid[6][5].elevated = { type: 'road', ramp: 'both', slopePart: 'high' };
  for (const x of [6, 7]) state.grid[6][x].elevated = { type: 'road' };
  const top = moveWalk(state, startWalk(state, 3, 6)!, 3, 0);
  near(top.y, eye + .354);
  assert.ok(moveWalk(state, top, 0, 1).z < 6.18);
  near(moveWalk(state, top, -3, 0).y, eye);
  near(startWalk(state, 6, 6, 3)!.y, top.y);
  near(startWalk(state, 6, 6, .13)!.y, eye);
  const under = moveWalk(state, startWalk(state, 6, 5, .15)!, 0, 1);
  near(under.z, 6);
  near(under.y, eye);
  console.log('✓ 高架渐变坡道、桥面防坠与底层通行');
}
