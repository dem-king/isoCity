import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DEFAULT_GRID_SIZE, bulldozeTile, createInitialGameState, expandGrid, placeBuilding, simulateTick } from '@/lib/simulation';
import { citySites, terrainWaterBodies } from '@/games/isocity/terrain';
import { planBerth } from '@/components/game/portTraffic';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { findNearestRoadToBuilding } from '@/components/game/utils';
import { createCitySaveFile, readCitySaveFile } from '@/lib/citySaveFile';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { accessibilityAt, collectAccessibilityAnchors, computeUrbanLayer } from '@/games/isocity/realism/urban';
import { resolveRealismConfig } from '@/games/isocity/config/realism';
import type { GameState, TerrainPreset } from '@/types/game';

assert.equal(DEFAULT_GRID_SIZE, 200);
const { airport, port, campus } = citySites(DEFAULT_GRID_SIZE);

function build(preset: TerrainPreset, seed: number) {
  let s = createInitialGameState(undefined, '大地图', preset, seed);
  assert.equal(s.gridSize, 200);
  for (const [site, type] of [[airport, 'airport'], [port, 'container_port'], [campus, 'nuclear_plant']] as const) {
    for (let j = -1; j < site.h; j++) for (let i = 0; i < site.w; i++) {
      const tile = s.grid[site.y + j][site.x + i];
      assert.ok(!tile.heightLevel && tile.building.type === 'grass', [type, i, j, preset, seed].join(' '));
    }
    s = placeBuilding(s, site.x, site.y, type, null);
    assert.equal(s.grid[site.y][site.x].building.type, type);
  }
  s = placeBuilding(s, port.x + 5, port.y - 1, 'road', null);
  assert.ok(planBerth(s.grid, port.x, port.y));
  assert.ok(s.waterBodies.some(b => b.type === 'ocean' && b.tiles.some(t => t.x === port.x && t.y === port.y + port.h)));
  if (preset === 'valley') assert.ok(s.waterBodies.some(b =>
    b.tiles.some(t => t.y === 0) && b.tiles.some(t => t.y === 199)), '河流必须保持贯通');
  return s;
}

function growth(s: GameState) {
  let grid = s.grid;
  for (let offset = 15; offset <= 30; offset += 15) {
    grid = expandGrid(grid, grid.length, 15, { ...s, citizenGridOffset: offset - 15 }).grid;
    assert.equal(grid.length, 200 + 2 * offset);
    assert.equal(grid[airport.y + offset][airport.x + offset].building.type, 'airport');
    assert.equal(grid[port.y + offset][port.x + offset].building.type, 'container_port');
    assert.ok(planBerth(grid, port.x + offset, port.y + offset));
    assert.ok(terrainWaterBodies(grid, s.terrainPreset).some(b => b.type === 'ocean'));
  }
  grid[259][259].building.type = 'road';
  assert.deepEqual(findNearestRoadToBuilding(grid, 260, 239, 239), { x: 259, y: 259 });
  assert.equal(findNearestRoadToBuilding(grid, 260, 237, 237), null);
}

function simulation(s: GameState) {
  s.disastersEnabled = false;
  const last = s.grid[airport.y + airport.h - 1][airport.x + airport.w - 1];
  const plant = s.grid[campus.y][campus.x];
  plant.building.constructionProgress = 100;
  const orphan = s.grid[70][110];
  orphan.building.type = 'empty';
  s.grid[52][60].hasSubway = true;
  const next = simulateTick(s);
  assert.equal(next.grid[last.y][last.x].building.type, 'empty');
  assert.equal(next.grid[70][110].building.type, 'grass');
  assert.ok(next.grid[campus.y - 1][campus.x].building.powered, '供电范围应唤醒未开发区域');
  assert.ok(next.budget.transportation.cost >= 5);
  assert.equal(orphan.building.type, 'empty');
  const removed = bulldozeTile(next, campus.x, campus.y);
  assert.notEqual(removed, next);
  assert.ok(!simulateTick(removed).grid[campus.y - 1][campus.x].building.powered);
  const old = JSON.stringify(next.grid);
  const daily = simulateTick({ ...next, tick: 95 });
  assert.equal(JSON.stringify(next.grid) === old, true, '日结不得改动旧快照');
  assert.equal(daily.grid[last.y][last.x].building.type, 'empty');
  const cfg = resolveRealismConfig(s.realism);
  const anchors = collectAccessibilityAnchors(daily.grid, 200);
  const city = computeUrbanLayer(daily, daily.grid, 200, daily.services, {}, cfg);
  assert.ok(anchors.length);
  for (const row of daily.grid) for (const tile of row) {
    const { x, y } = tile;
    const value = tile.building.type === 'water' ? 0
      : accessibilityAt(x, y, anchors, cfg.accessibilityTau, cfg.minutesPerTileCar);
    assert.equal(city.accessibilities[y * 200 + x], Math.fround(value));
  }
  console.log('✓ 模拟、供电、孤立占位、撤销快照及全图 40,000 格可达性');
}

function streaming(s: GameState) {
  s.grid[airport.y][airport.x].building.constructionProgress = 100;
  const layers = createCityLayers();
  const camera = new THREE.PerspectiveCamera(43, 1.4, .1, 1000);
  const focus = new THREE.Vector3(181, 0, 15);
  const view = { camera, focus, mobile: true };
  const drain = () => {
    let count = 0;
    do {
      layers.sync(s.grid, 0, s.roadNet, view);
      layers.updateDetails(camera, view.mobile);
      assert.ok(++count <= 55, '分帧构建应当收敛');
    } while (layers.loading);
    assert.ok(!layers.sync(s.grid, 0, s.roadNet, view));
  };
  camera.position.set(182, 10, 21);
  camera.lookAt(focus);
  assert.ok(layers.sync(s.grid, 0, s.roadNet, view));
  assert.equal(layers.roads.children.length, 1);
  drain();
  const origin = layers.buildings.children.find(o =>
    new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).x > 130);
  assert.ok(origin, '从远端观察也要加载机场本体');
  const close = layers.roads.children.length;
  assert.ok(close < 49);
  layers.relight(1);
  s = placeBuilding(s, 181, airport.y + airport.h, 'road', null);
  drain();
  assert.ok(!origin.parent, '跑道东侧编辑要刷新西侧原点分区');
  focus.set(100, 0, 100);
  camera.position.set(100, 390, 105);
  camera.lookAt(focus);
  view.mobile = false;
  drain();
  assert.equal(layers.roads.children.length, 49);
  view.mobile = true;
  focus.set(149, 0, 171);
  camera.position.set(150, 8, 177);
  camera.lookAt(focus);
  drain();
  assert.ok(layers.roads.children.length <= 12, '近景回收视野外缓存');
  layers.relight(0);
  const expanded = expandGrid(s.grid, 200, 15, s);
  s = { ...s, grid: expanded.grid, gridSize: 230 };
  drain();
  assert.equal(layers.grid.length, 230);
  assert.ok(layers.sync(createInitialGameState(32, '小城', 'plain', 4).grid, 1, undefined, view));
  assert.equal(layers.roads.children.length, 1);
  for (const layer of [layers.terrain, layers.roads, layers.buildings]) disposeGroup(layer);
  console.log('✓ 三维首帧 1 区、跑道近景 ' + close + ' 区、俯瞰 49 区、昼夜、扩城与小图切换');
}

async function main() {
  for (const preset of ['coast', 'hills', 'valley', 'plain'] as const) {
    for (const seed of [0, 93, 1001, 9567123, 0xffffffff]) {
      const s = build(preset, seed);
      if (seed === 93) growth(s);
    }
  }
  console.log('✓ 20 张地图实际建造，四种地形扩到 230、260 格，保留港口航道');
  const s = build('hills', 93);
  const shared = decompressGameState(compressGameState(s));
  const file = await createCitySaveFile(s);
  const saved = await readCitySaveFile(file);
  for (const state of [shared, saved]) {
    assert.equal(state?.gridSize, 200);
    assert.equal(state.terrainSeed, 93);
    assert.equal(state.grid?.[airport.y][airport.x].building.type, 'airport');
    assert.ok(planBerth(state.grid!, port.x, port.y));
  }
  console.log('✓ 分享及 .isocity 文件往返，压缩文件 ' + file.size + ' 字节');
  simulation(s);
  streaming(s);
}
main().catch(error => { console.error(error); process.exitCode = 1; });

