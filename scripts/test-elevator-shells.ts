import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState, getBuildingSize } from '@/lib/simulation';
import { buildingEntrance, type Entrance } from '@/components/game/entrances';
import { cutRooms } from '@/components/game/roam/cutRooms';
import { elevatorPlan, SHAFT } from '@/components/game/roam/elevator';
import { createDetailGeometry } from '@/components/game/roam/detailGeometry';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { modelMap } from '@/components/game/roam/realisticAssets/catalogue';
import { designs } from '@/components/game/roam/assetPacks/skyline';
import { housing } from '@/components/game/roam/neighborhoodModels/housing';
import type { BuildingType } from '@/types/game';

const template = createInitialGameState(16, '楼板', 'plain', 27).grid;
for (const row of template) for (const tile of row) {
  Object.assign(tile.building, { type: 'grass', constructionProgress: 100, abandoned: false, powered: true });
  tile.terrainWater = false;
  tile.heightLevel = 2;
  tile.zone = 'none';
}
const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const ray = new THREE.Raycaster();
const a = new THREE.Vector3(), b = new THREE.Vector3();
function probe(e: Entrance, geometry: THREE.BufferGeometry) {
  const mesh = new THREE.Mesh(geometry, material);
  const x = e.mirror * e.u;
  const floor = e.threshold.lift - e.base;
  const clear = (start: THREE.Vector3, end: THREE.Vector3) => {
    ray.far = start.distanceTo(end);
    ray.set(start, end.sub(start).normalize());
    const hit = ray.intersectObject(mesh)[0];
    assert.ok(!hit, [e.type, e.mirror, ...start.toArray(), 'hit', ...hit?.point.toArray() ?? []].join('/'));
  };
  for (const offset of [-.023, 0, .023]) {
    clear(a.set(x + offset, floor + .087, e.v + .149), b.set(x + offset, floor + .087, e.v - .19));
  }
  const plan = elevatorPlan(e);
  if (!plan) return;
  const top = floor + plan.firstHeight + plan.floorHeight * (plan.floors - 2);
  for (const offset of [-.084, 0, .084]) for (const v of [SHAFT.back + .015, SHAFT.centre, SHAFT.front - .012]) {
    clear(a.set(x + offset, floor, v), b.set(x + offset, top + .14, v));
  }
  for (const y of [top + .087, floor + plan.firstHeight + .087]) {
    const half = plan.upperWidth / 2 - .02;
    clear(a.set(x - half, y, SHAFT.landing), b.set(x + half, y, SHAFT.landing));
    clear(a.set(x, y, SHAFT.centre), b.set(x, y, plan.upperV - .015));
  }
}

function entry(type: BuildingType, flipped: boolean) {
  const grid = structuredClone(template);
  const x = 5, y = 6;
  Object.assign(grid[y][x].building, { type, flipped });
  grid[y + getBuildingSize(type).height][x].building.type = 'road';
  return buildingEntrance(grid, x, y)!;
}
const fixtures = [
  ...designs.filter(d => d.interior === 'standard'),
  ...[...modelMap.values()].filter(d => d.type === 'apartment_high'),
  modelMap.get('extra:brick_apartments')!,
  modelMap.get('normal:shop_medium')!, modelMap.get('normal:mansion')!,
  ...housing, { type: 'finance_tower' as const, draw: null },
];
for (const d of fixtures) for (const mirrored of [false, true]) {
  const e = entry(d.type, mirrored);
  if (d.type === 'apartment_high' && 'id' in d) e.residenceModel = d.id;
  const geometry = d.draw ? bake(d.draw, { open: true, mirrored: e.mirror === -1 })
    : createDetailGeometry('tower', true, mirrored);
  const shell = cutRooms(geometry, e, !d.draw);
  assert.ok(shell.index && shell.index.count > 0);
  assert.ok(shell.index.count >= geometry.index!.count * .6, d.type + ' 应保留外立面和屋顶');
  for (const [name, attr] of Object.entries(shell.attributes)) {
    const original = geometry.attributes[name];
    assert.equal(attr.array.constructor, original.array.constructor);
    assert.equal(attr.normalized, original.normalized);
    assert.equal(attr.itemSize, original.itemSize);
    assert.equal(attr.count, shell.attributes.position.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  assert.ok(shell.index.array.every(i => i < shell.attributes.position.count));
  probe(e, shell);
  shell.dispose();
}
material.dispose();
console.log('✓ ' + fixtures.length + ' 种真实外壳双向镜像，门洞、井道和上下层净空，保留索引及压缩属性');
