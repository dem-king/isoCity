import * as THREE from 'three';
import { deckLevel, type RoadLevel } from '@/games/isocity/elevated';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { buildingLot, roadsideLotAt } from '../roadsideLots';
import { createBuildingOriginFinder } from '../buildingHelpers';
import { cameraFloorLevel } from './camera';
import { DECK_HEIGHT } from './interchange';
import { treeTileAt } from './vegetation';
import type { createCityLayers } from './cityLayers';

export type EditorHit = {
  x: number;
  y: number;
  /** 格心坐标，保留小数以便自由道路吸附。 */
  point: { x: number; y: number };
  level: RoadLevel;
};

type City = ReturnType<typeof createCityLayers>;
type FaceRange = { bounds: THREE.Box3; start: number; end: number };

// 地表是贯穿全城、延伸到远山的索引网格。岸边还有额外的沙滩面，直接按
// heightLevel 求交会误选水岸。按相邻三角面分段，保留渲染使用的原始顶点。
function faceRanges(geometry: THREE.BufferGeometry) {
  const ranges: FaceRange[] = [];
  const positions = geometry.getAttribute('position');
  const indices = geometry.getIndex()!;
  const vertex = new THREE.Vector3();
  for (let start = 0; start < indices.count; start += 64 * 3) {
    const end = Math.min(start + 64 * 3, indices.count);
    const bounds = new THREE.Box3();
    for (let i = start; i < end; i++) {
      bounds.expandByPoint(vertex.fromBufferAttribute(positions, indices.getX(i)));
    }
    ranges.push({ bounds, start, end });
  }
  return ranges;
}

export function createEditorPicker(city: City) {
  // 地形和道路更新时 cityLayers 会替换相应网格。旧索引随几何体一起释放。
  const cache = new WeakMap<THREE.BufferGeometry, FaceRange[]>();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const hit = new THREE.Vector3(), best = new THREE.Vector3();
  const inverse = new THREE.Matrix4(), local = new THREE.Ray();
  const intersections: THREE.Intersection[] = [];

  return (ray: THREE.Raycaster, groundOnly = false): EditorHit | null => {
    let distance = Infinity;
    let level: RoadLevel = 0;
    let tree: ReturnType<typeof treeTileAt>;
    function accept(point: THREE.Vector3, elevated: boolean, hit?: THREE.Intersection) {
      const d = ray.ray.origin.distanceTo(point);
      if (d >= distance || d < ray.near || d > ray.far) return;
      distance = d;
      tree = hit && treeTileAt(hit, city.grid);
      best.copy(point);
      level = 0;
      if (elevated) {
        const tile = city.grid[Math.round(point.z)]?.[Math.round(point.x)];
        const primary = tile?.elevated;
        level = deckLevel(primary);
        if (tile?.upperRoads?.length) {
          const y = point.y - cameraFloorLevel(city.grid, point.x, point.z) * TERRAIN_STEP_3D;
          for (const layer of tile.upperRoads) {
            if (Math.abs(y - DECK_HEIGHT * deckLevel(layer)) < Math.abs(y - DECK_HEIGHT * level)) level = deckLevel(layer);
          }
        }
      }
    }

    function surface(node: THREE.Object3D) {
      if (!(node instanceof THREE.Mesh) || node instanceof THREE.InstancedMesh) return;
      const geometry = node.geometry as THREE.BufferGeometry;
      const indices = geometry.getIndex();
      if (!indices) return;
      local.copy(ray.ray).applyMatrix4(inverse.copy(node.matrixWorld).invert());
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      if (!local.intersectsSphere(geometry.boundingSphere!)) return;
      let ranges = cache.get(geometry);
      if (!ranges) {
        ranges = faceRanges(geometry);
        cache.set(geometry, ranges);
      }
      const positions = geometry.getAttribute('position');
      // createRoads 仅将高架桥面与坡道放到第 5 层。通过命中的网格区分
      // 上下两层，不把高架旁边露出的地面或跨谷桥误判成高架道路。
      const elevated = node.renderOrder === 5;
      for (const { bounds, start, end } of ranges) {
        if (!local.intersectsBox(bounds)) continue;
        for (let i = start; i < end; i += 3) {
          a.fromBufferAttribute(positions, indices.getX(i));
          b.fromBufferAttribute(positions, indices.getX(i + 1));
          c.fromBufferAttribute(positions, indices.getX(i + 2));
          if (local.intersectTriangle(a, b, c, true, hit)) accept(hit.applyMatrix4(node.matrixWorld), elevated);
        }
      }
    }

    city.terrain.traverse(node => {
      if (node.name === 'City ground' || node.name === 'City water') surface(node);
    });
    if (!groundOnly) {
      city.roads.traverse(surface);
      // 建筑按 32×32 分区实例化。悬停笔刷绕过整个实例层，点击才对命中
      // 分区包围球的楼体求交，选中前景的屋顶而非后方空地。
      city.buildings.traverseVisible(node => {
        if (!(node instanceof THREE.Mesh)) return;
        ray.intersectObject(node, false, intersections);
        if (intersections.length) accept(intersections[0].point, false, intersections[0]);
        intersections.length = 0;
      });
    }
    if (!Number.isFinite(distance)) return null;
    const lot = tree || (!groundOnly && !level && roadsideLotAt(city.grid, best.x, best.z));
    const x = lot ? lot.x : Math.floor(best.x + .5), y = lot ? lot.y : Math.floor(best.z + .5);
    // 空出来的原格不再选中或拆除已经挪到街边的建筑。建造工具仍取得真实地面坐标。
    if (!lot && !groundOnly && !level) {
      const owner = city.grid[y]?.[x]?.building.type === 'empty' && createBuildingOriginFinder(city.grid, city.grid.length)(x, y);
      if (buildingLot(city.grid, owner ? owner.originX : x, owner ? owner.originY : y)) return null;
    }
    return lot || city.grid[y]?.[x] ? { x, y, point: { x: best.x, y: best.z }, level } : null;
  };
}
