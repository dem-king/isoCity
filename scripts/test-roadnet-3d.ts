import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameState } from '@/types/game';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createRoads, ROAD_HALF_WIDTH, streetLights, updateLandscapeLights } from '@/components/game/roam/landscape';
import { roadPose } from '@/components/game/roam/trafficPose';
import { commitFreeRoad, getFreeRoadTileGeom, nearestOnPolyline, reverseOneWayRoad, sampleEdgeForRender } from '@/games/isocity/roadNet';
import { ROAD_BUILDING_TYPES, ROAD_TYPE_META, isCarRoadType } from '@/lib/roadTypes';

function lamps(root: THREE.Group) {
  const lights: { pole: THREE.Vector3; bulb: THREE.Vector3 }[] = [];
  root.traverse(mesh => {
    if (!(mesh instanceof THREE.InstancedMesh)) return;
    const fixtures = streetLights(mesh);
    if (!fixtures) return;
    assert.equal(fixtures.posts.length, fixtures.bulbs.count);
    assert.equal(fixtures.posts.length, fixtures.halos.count);
    fixtures.posts.forEach((post, index) => lights.push({
      pole: new THREE.Vector3().fromArray(mesh.instanceMatrix.array, post * 16 + 12),
      bulb: new THREE.Vector3().fromArray(fixtures.bulbs.instanceMatrix.array, index * 16 + 12),
    }));
  });
  return lights.sort((a, b) => a.pole.x - b.pole.x || a.pole.z - b.pole.z);
}

// 沿 32×32 分区边界两侧取位，用射线检查车身确实位于漫游场景的弯道路面上。
export function testRoadNet3D(base: GameState) {
  const city = createCityLayers();
  const ray = new THREE.Raycaster();
  for (const kind of ROAD_BUILDING_TYPES) {
    const built = commitFreeRoad(base, { ax: 19, ay: 31, cx: 28, cy: 17, bx: 42, by: 38, kind });
    assert.ok(built.ok);
    const { grid, roadNet } = built.state;
    const streets = createRoads(grid, 0, undefined, roadNet);
    const asphalt = streets.children.find(c => c.renderOrder === 2);
    assert.ok(asphalt instanceof THREE.Mesh);
    assert.ok(city.sync(grid, 0, roadNet));
    const chunks = city.roads.children.flatMap(group => group.children)
      .filter((m): m is THREE.Mesh => m instanceof THREE.Mesh && m.renderOrder === 2);
    assert.ok(chunks.length >= 2);
    assert.equal(chunks.reduce((sum, mesh) => sum + mesh.geometry.index!.count, 0), asphalt.geometry.index.count);
    const fixtures = lamps(streets);
    assert.deepEqual(lamps(city.roads), fixtures, '分区边界不能重复或漏放路灯');
    assert.equal(fixtures.length > 0, ROAD_TYPE_META[kind].streetLamps, kind + ' 应遵守路灯配置');
    if (fixtures.length) {
      const edge = roadNet!.edges[built.edgeId];
      const path = sampleEdgeForRender(roadNet!, edge);
      assert.ok(fixtures.length >= edge.len / 3 && fixtures.length <= edge.len + 1);
      for (const { pole, bulb } of fixtures) {
        const margin = nearestOnPolyline(path, pole.x, pole.z).dist - ROAD_HALF_WIDTH[kind];
        assert.ok(margin > 0 && margin < .08, kind + ' 灯杆应在弯道外缘');
        assert.ok(nearestOnPolyline(path, bulb.x, bulb.z).dist < ROAD_HALF_WIDTH[kind], '灯头应朝向路面');
      }
    }
    if (kind === 'road_oneway') {
      const reversed = reverseOneWayRoad(built.state, built.edgeId);
      assert.ok(city.sync(grid, 0, reversed.roadNet), '仅路段方向变化时需更新箭头');
    }
    for (const x of [31, 32]) {
      const y = grid.findIndex(row => row[x].roadEdgeId);
      const geom = getFreeRoadTileGeom(roadNet, x, y);
      assert.ok(geom && geom.len > 0);
      if (!isCarRoadType(kind)) continue;
      const pose = roadPose({ tileX: x, tileY: y, direction: geom.outDir, entryDir: geom.inDir, progress: 0.5 },
        grid, roadNet);
      assert.ok(Math.abs(Math.hypot(pose.dx, pose.dz) - 1) < 1e-6);
      ray.set(new THREE.Vector3(pose.x, 1, pose.z), new THREE.Vector3(0, -1, 0));
      assert.ok(ray.intersectObjects(chunks).length, kind + ' 车辆偏离曲线路面');
    }
    disposeGroup(streets);
  }
  const line = commitFreeRoad(base, { ax: 17, ay: 24, bx: 42, by: 24 });
  assert.ok(line.ok);
  const cross = commitFreeRoad(line.state, { ax: 32, ay: 15, bx: 32, by: 40 });
  assert.ok(cross.ok);
  const streets = createRoads(cross.state.grid, 1, undefined, cross.state.roadNet);
  const poles = lamps(streets).map(light => light.pole);
  assert.ok(poles.some(p => p.x < 31) && poles.some(p => p.x > 33));
  assert.ok(poles.every(p => Math.hypot(p.x - 32, p.z - 24) > .7), '路灯避开路口和信号灯');
  const bulbs = streets.getObjectByName('Street light bulbs');
  assert.ok(bulbs instanceof THREE.InstancedMesh && bulbs.material instanceof THREE.MeshLambertMaterial);
  assert.ok(bulbs.material.emissiveIntensity > 0);
  updateLandscapeLights(streets, 0);
  assert.equal(bulbs.material.emissiveIntensity, 0);
  disposeGroup(streets);
  for (const group of [city.terrain, city.roads, city.buildings]) disposeGroup(group);
  console.log('  · 3D 弯道路面、分区接缝、路灯布置与昼夜切换、改向和车道取位通过');
}
