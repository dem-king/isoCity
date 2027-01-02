import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { cameraRange } from '@/components/game/roam/camera';
import { createAtmosphere } from '@/components/game/roam/atmosphere';
import { createWeatherFrame } from '@/components/game/roam/weatherFrame';
import { createGround } from '@/components/game/roam/landscape';
import { disposeGroup } from '@/components/game/roam/cityLayers';

const n = 200;
const { grid } = createInitialGameState(n, '远景', 'plain', 22);
const scene = new THREE.Scene();
const atmosphere = createAtmosphere(scene, false);
const { frame } = createWeatherFrame();
const terrain = createGround(grid);
scene.add(terrain);
const land = terrain.getObjectByName('City ground');
const water = terrain.getObjectByName('City water');
assert.ok(land instanceof THREE.Mesh && water instanceof THREE.Mesh);
for (const mesh of [land, water]) {
  for (const attr of Object.values<THREE.BufferAttribute>(mesh.geometry.attributes)) {
    assert.ok(attr.array.every(Number.isFinite), '外海边缘的岸线采样不应越界');
  }
}

// Project the four corners onto flat ground. Rising mountains can only
// bring the first intersection closer. Aim out from the corner of the map.
land.geometry.computeBoundingBox();
const bounds: THREE.Box3 = land.geometry.boundingBox;
const target = new THREE.Vector3();
const ray = new THREE.Raycaster();
const seaLevel = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const { degToRad } = THREE.MathUtils;
for (const aspect of [1465 / 800, 9 / 19.5, 3.2]) {
  const { maxDistance, far } = cameraRange(n, aspect);
  if (aspect >= 1) assert.ok(Math.abs(maxDistance - 405.96) < .01, '保留建造视角最大缩放范围');
  const camera = new THREE.PerspectiveCamera(43, aspect, .1, far);
  for (const tilt of [16, 58]) for (const yaw of [0, 45, 90]) {
    camera.position.setFromSphericalCoords(maxDistance, degToRad(tilt), degToRad(yaw));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    atmosphere.update(frame, 12, camera.position, target, n);
    assert.ok(scene.fog instanceof THREE.Fog && scene.fog.far < far, '远裁剪面必须在全雾化区域之后');
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      const point = ray.ray.intersectPlane(seaLevel, new THREE.Vector3());
      assert.ok(point && bounds.containsPoint(point), '拉远时四角仍应有地面');
      const depth = -point.applyMatrix4(camera.matrixWorldInverse).z;
      assert.ok(depth < scene.fog.far, '晴天俯视的远山不应完全被雾遮住');
    }
  }
}

// A broad port outlet used to end at a straight line 225 tiles offshore.
ray.set(new THREE.Vector3(150, 100, n + 450), new THREE.Vector3(0, -1, 0));
assert.equal(ray.intersectObjects([land, water])[0]?.object, water, '港口外海应继续延伸');
atmosphere.dispose();
disposeGroup(scene);
console.log('✓ 高空视角、竖屏和超宽屏地形覆盖、远景雾化与外海延伸');
