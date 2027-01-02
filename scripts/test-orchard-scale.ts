import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { createBuildings } from '@/components/game/roam/buildings';
import { disposeGroup } from '@/components/game/roam/cityLayers';
import type { DetailSite } from '@/components/game/roam/detailBuildings';
import { bake } from '@/components/game/roam/realisticAssets/geometry';

const grid = createInitialGameState(16, '苹果园', 'plain', 25).grid;
for (const row of grid) for (const tile of row) {
  Object.assign(tile, { zone: 'none', terrainWater: false, heightLevel: 2 });
  Object.assign(tile.building, { type: 'grass', constructionProgress: 100, abandoned: false });
}
const x = 7, z = 7;
grid[z][x].building.type = 'fruit_orchard';
const close = (a: number, b: number) => assert.ok(Math.abs(a-b) < .0001, a + ' ≠ ' + b);

for (const mirrored of [false, true]) {
  grid[z][x].building.flipped = mirrored;
  grid[z][x+1].building.type = mirrored ? 'road' : 'grass';
  const sites: DetailSite[] = [];
  const group = createBuildings(grid, 0, { x, y: z, size: 1 }, sites);
  assert.equal(sites.length,1);
  const [site] = sites;
  assert.ok(site.design?.type === 'fruit_orchard');
  close(site.yaw, mirrored ? Math.PI/2 : 0);
  const local = new THREE.Matrix4().makeRotationY(site.yaw).setPosition(site.x, site.base, site.z).invert();
  const roots: THREE.Vector3[] = [], tops: THREE.Vector3[] = [];
  for (const { mesh, start, heights } of site.proxy) {
    const m = new THREE.Matrix4();
    for (let i=0; i<heights.length; i++) {
      mesh.getMatrixAt(start+i,m);
      m.premultiply(local);
      const bounds = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position as THREE.BufferAttribute)
        .applyMatrix4(m);
      const centre = bounds.getCenter(new THREE.Vector3()).multiplyScalar(20);
      if (mesh.name === 'crown') tops.push(centre.setY(bounds.max.y*20));
      else if (bounds.max.y*20 > 1) roots.push(centre.setY(bounds.min.y*20));
    }
  }
  assert.equal(roots.length,9);
  assert.equal(tops.length,9);
  for (const [i, root] of roots.entries()) {
    close(root.x, (mirrored ? -1 : 1)*(Math.floor(i/3)-1)*6.32);
    close(root.z, (i%3-1)*6.14);
    close(root.y,.22);
    close(tops[i].x,root.x);
    close(tops[i].z,root.z);
    assert.ok(Math.abs(tops[i].y-root.y-4.5) <= .24);
  }

  for (const lod of ['near','far'] as const) {
    let trunks = 0, apples = 0;
    const stem = new THREE.Vector3();
    const geo = bake(k => site.design!.draw({
      ...k,
      box(a,y,b,w,h,d,...other) {
        if (h > 1) {
          const root = roots[trunks++];
          close(mirrored ? -a : a, root.x);
          close(b,root.z);
          close(y-h/2,root.y);
        }
        k.box(a,y,b,w,h,d,...other);
      },
      beam(a,y,b,u,v,t,...other) {
        stem.set(u,v,t);
        k.beam(a,y,b,u,v,t,...other);
      },
      ball(a,y,b,w,h,d,color,skin) {
        if (color === 0xd4321b || color === 0xe58628) {
          apples++;
          assert.ok(Math.abs(h*.850650808-.09) < .01 && w <= .101 && d <= .101);
          close(stem.x,a);
          close(stem.z,b);
          assert.ok(stem.y > y && stem.y-y < .425*h, '苹果梗未接触果实');
        }
        k.ball(a,y,b,w,h,d,color,skin);
      },
    }), { lod, mirrored });
    assert.equal(trunks,9);
    assert.equal(apples, lod === 'near' ? 63 : 0);
    assert.ok(geo.index!.count/3 <= (lod === 'near' ? 5100 : 324));
    const p = geo.attributes.position;
    const heights = new Array<number>(9).fill(0);
    for (let j=0; j<p.count; j++) {
      const i = 3*(1+Math.round(p.getX(j)*20/(mirrored ? -6.32 : 6.32))) + 1+Math.round(p.getZ(j)*20/6.14);
      if (p.getY(j)*20 > 1) heights[i] = Math.max(heights[i],p.getY(j)*20);
    }
    heights.forEach((v,i) => close(v,tops[i].y));
    geo.dispose();
  }
  disposeGroup(group);
}
console.log('✓ 苹果园三档共用九株果树的落点与高度，镜像旋转、挂果尺寸、枝梗连接及三角形预算');
