import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { createInitialGameState } from '@/lib/simulation';
import { createBuildings } from '@/components/game/roam/buildings';
import { disposeGroup } from '@/components/game/roam/cityLayers';
import type { DetailSite } from '@/components/game/roam/detailBuildings';
import { bake } from '@/components/game/roam/realisticAssets/geometry';

// Width, height and depth in metres. Check actual vertices rather than the
// requested instance scale. In particular a unit icosahedron spans only ~0.85.
const sizes: Record<string, [number, number, number]> = {
  hedge_block: [3.6, 1.4, 1.2], topiary_ball: [1.25, 1.25, 1.25],
  topiary_spiral: [1.7, 2.4, 1.7], topiary_elephant: [5.3, 3, 2.9],
  flower_pot: [1.06, 1.1, 1], flower_bed: [4.25, .64, 2.65],
  flower_border: [4.8, 1.18, 3.1], flower_meadow: [5.4, .84, 4.6],
  flower_groundcover: [5.4, .25, 4.6], flower_stepping_stones: [4.8, .29, 19.2],
};
const types = getDecorToolsByCategory('nature').filter(type => !type.startsWith('tree_'));
assert.deepEqual(types.sort(), Object.keys(sizes).sort());

const grid = createInitialGameState(16, '园艺尺寸', 'plain', 31).grid;
for (const row of grid) for (const tile of row) {
  Object.assign(tile, { zone: 'none', terrainWater: false, heightLevel: 3 });
  Object.assign(tile.building, { type: 'grass', constructionProgress: 100, abandoned: false });
}
const x = 7, z = 7;
grid[z][x+1].building.type = 'road';
const point = new THREE.Vector3(), transform = new THREE.Matrix4();
const compare = (type: string, bounds: THREE.Box3) => {
  assert.ok(Math.abs(bounds.min.y * 20) < .002, type + ' 底部贴地');
  const actual = bounds.getSize(new THREE.Vector3()).multiplyScalar(20).toArray();
  for (const [i, expected] of sizes[type].entries()) {
    assert.ok(Math.abs(actual[i]-expected) <= .075 * expected, type + ' 尺寸异常 ' + actual);
  }
};

for (const type of types) {
  // A rotated, mirrored lot on a plateau exercises the actual regional transforms.
  Object.assign(grid[z][x].building, { type, flipped: true });
  const sites: DetailSite[] = [];
  const region = createBuildings(grid, 0, { x, y: z, size: 1 }, sites);
  assert.equal(sites.length, 1, type);
  const [site] = sites;
  assert.ok(site.design && site.design.type === type);
  assert.equal(site.base, 3 * TERRAIN_STEP_3D);
  assert.equal(site.yaw, Math.PI/2);
  assert.equal(site.mirror, -1);
  const local = new THREE.Matrix4().makeRotationY(site.yaw).setPosition(site.x, site.base, site.z).invert();
  const bounds = new THREE.Box3();
  const treads: THREE.Vector3[] = [];
  for (const { mesh, start, heights } of site.proxy) {
    const position = mesh.geometry.attributes.position;
    for (let i=0; i<heights.length; i++) {
      mesh.getMatrixAt(start+i, transform);
      transform.premultiply(local);
      const piece = new THREE.Box3();
      for (let j=0; j<position.count; j++) {
        piece.expandByPoint(point.fromBufferAttribute(position,j).applyMatrix4(transform));
      }
      bounds.union(piece);
      if (type === 'flower_stepping_stones' && mesh.name === 'box' && piece.max.y * 20 > .07) {
        const width = (piece.max.x-piece.min.x)*20;
        assert.ok(width >= .5 && width <= .59);
        treads.push(piece.getCenter(new THREE.Vector3()));
      }
    }
  }
  compare(type,bounds);
  if (type === 'flower_stepping_stones') {
    assert.equal(treads.length,31);
    for (let i=1; i<treads.length; i++) {
      const stride = treads[i].distanceTo(treads[i-1])*20;
      assert.ok(stride >= .6 && stride < .65, '汀步中心间距 ' + stride);
    }
  }
  for (const lod of ['near','far'] as const) {
    const geo = bake(site.design.draw, { lod, mirrored: true });
    assert.ok(geo.index!.count/3 <= (lod === 'near' ? 3100 : 1100), type + ' 三角形预算');
    compare(type,geo.boundingBox!);
    if (treads.length) {
      // Check the walking surface at each actual proxy centre, even after mirroring.
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
      const ray = new THREE.Raycaster();
      for (const centre of treads) {
        ray.ray.origin.set(centre.x,1,centre.z);
        ray.ray.direction.set(0,-1,0);
        const hit = ray.intersectObject(mesh)[0];
        assert.ok(hit && Math.abs(hit.point.y*20-.085) < .001, lod + ' 汀步错位');
      }
      mesh.material.dispose();
    }
    geo.dispose();
  }
  disposeGroup(region);
}
console.log('✓ 10 种园艺实测尺寸、三档贴地、旋转镜像与 31 块汀步落点');
