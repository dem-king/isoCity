import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { createFreeCamera, type Motion } from '@/components/game/roam/freeCamera';
import { freeKey } from '@/components/game/roam/freeInput';
import './test-walk-surface';

const state = createInitialGameState(32, '镜头回归', 'plain', 38);
state.speed = 0;
for (const row of state.grid) for (const tile of row) {
  tile.building.type = tile.y === 13 ? 'road' : 'grass';
  tile.terrainWater = false;
  tile.heightLevel = 0;
}
state.grid[12][12].building = {
  ...state.grid[12][12].building, type: 'house_small', constructionProgress: 100, abandoned: false,
};
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
function setup(reduced = false) {
  const camera = new THREE.PerspectiveCamera(43, 1.5, .1, 650);
  const target = new THREE.Vector3(12, 0, 12);
  camera.position.set(12, 6, 20);
  camera.lookAt(target);
  const build = camera.clone();
  const free = createFreeCamera(camera, target, reduced);
  const direction = () => camera.getWorldDirection(new THREE.Vector3());
  function run(frames = 30, action: Partial<Motion> = {}) {
    const motion = { forward: 0, right: 0, up: 0, fast: false, ...action };
    for (let i = 0; i < frames; i++) free.update(state, motion, 1 / 60);
    assert.ok(camera.position.toArray().every(Number.isFinite));
  }
  function checkReturn() {
    free.leave();
    if (!reduced) {
      run(4);
      assert.ok(free.active, '回程动画结束前不能恢复编辑');
    }
    run();
    assert.equal(free.mode, 'build');
    assert.deepEqual(target.toArray(), [12, 0, 12]);
    assert.ok(build.position.equals(camera.position));
    assert.ok(build.quaternion.equals(camera.quaternion));
    assert.ok(build.projectionMatrix.equals(camera.projectionMatrix));
  }
  return { camera, free, direction, run, checkReturn };
}

for (const reduced of [false, true]) {
  const { camera, free, direction, run, checkReturn } = setup(reduced);
  const eye = camera.position;
  assert.ok(free.enter('fly', state));
  run();
  assert.equal(free.mode, 'fly');
  near(eye.y, 6);
  free.look(0, -Math.atan2(6, 8));
  run();
  near(direction().y, 0);
  const start = eye.clone();
  free.look(.5, -.8);
  run();
  assert.ok(direction().y > .7 && direction().x > 0);
  assert.ok(eye.equals(start), '自由观察不绕焦点移动');
  free.look(-.5, .8);
  run(10, { forward: 1 });
  const distance = start.z - eye.z;
  near(eye.y, 6);
  run(10, { right: 1, fast: true });
  assert.ok(distance > 0 && eye.x > start.x + distance * 3);
  run(10, { up: 1 });
  assert.ok(eye.y > 6);
  run(180, { up: -1 });
  near(eye.y, .035);
  near(camera.near, .004);
  run(60, { up: 1, fast: true });
  run(90, { up: 1, fast: true });
  assert.ok(camera.near > .5, '高空自由飞行应能分辨湖面和湖底');
  run(90, { forward: 1, right: 1, fast: true });
  near(eye.z, 0);
  near(eye.x, state.grid.length - 1);
  assert.ok(free.enter('walk', state));
  run();
  near(eye.y, .088);
  checkReturn();
}
console.log('✓ 俯仰与水平视线、原地环视、方向/加速/升降、边界、暂停移动、平滑及减弱动效、建造镜头复原');

{
  const { free, run, checkReturn } = setup();
  assert.ok(free.enter('walk', state));
  run();
  assert.equal(free.visit?.inside, false);
  run(80, { forward: 1 });
  assert.ok(free.visit?.inside && free.visit.followed);
  free.look(Math.PI, -1.2);
  run(100, { forward: 1 });
  assert.ok(!free.visit?.inside, '仰视时仍可从原门水平走出');
  assert.ok(free.enter('fly', state));
  run();
  checkReturn();
  console.log('✓ 镜头对准门廊、进屋、转身走出、再飞行后返回原建造视角');
}

{
  const { free, run, checkReturn, camera } = setup();
  state.grid[12][8].building = { ...state.grid[12][12].building };
  assert.ok(free.enter('walk', state, { x: 8, y: 12 }));
  run();
  assert.equal(free.visit?.entrance.x, 8);
  const outside = camera.position.clone();
  run(80, { forward: 1 });
  assert.ok(free.visit?.inside);
  assert.ok(free.enter('fly', state));
  run();
  near(camera.position.distanceTo(outside), 0);
  checkReturn();
  console.log('✓ 从选中的建筑门口步行，室内切飞行时从门外起飞，保留原建造焦点');
}

{
  state.grid[20][12].elevated = { type: 'road' };
  const { camera, free, run } = setup(true);
  free.enter('fly', state);
  run(180, { up: -1 });
  near(camera.position.y, .035);
  assert.ok(camera.position.y < .354, '可飞到高架下方');
  state.grid[20][12].heightLevel = 4;
  run();
  near(camera.position.y, 4 * TERRAIN_STEP_3D + .035);
  console.log('✓ 飞行按地面限高，允许桥下观察，地形变更时抬升');
}

const key = (key: string, code: string, props?: Partial<KeyboardEvent>) =>
  freeKey({ key, code, ...props } as KeyboardEvent);
assert.equal(key(' ', 'Space'), 'Space');
assert.equal(key(' ', ''), 'Space');
assert.equal(key('Control', 'ControlLeft', { ctrlKey: true }), 'ControlLeft');
assert.equal(key('x', 'KeyX'), 'KeyX');
assert.equal(key('b', 'KeyB'), 'block');
assert.equal(key('4', 'Digit4'), 'block');
assert.equal(key('5', 'Digit5'), 'block');
assert.equal(key('0', 'Digit0'), null, '0 已不再切换道路绘制方式');
assert.equal(key('Escape', 'Escape'), 'Escape');
assert.equal(key('v', 'KeyV'), null);
for (const props of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { isComposing: true }, { defaultPrevented: true }]) {
  assert.equal(key('w', 'KeyW', props), null);
}
console.log('✓ 空格与 Ctrl、备用下降键、工具冲突、输入法、系统组合键及 V 键不占用');
