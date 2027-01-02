import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { createCityLayers, disposeGroup } from '@/components/game/roam/cityLayers';
import { createWeatherFrame } from '@/components/game/roam/weatherFrame';
import { createWeatherSurfaces } from '@/components/game/roam/weatherSurfaces';

const grid = createInitialGameState(16, '雨雪街景', 'plain', 27).grid;
for (const row of grid) for (const tile of row) {
  tile.building = { ...tile.building, type: 'grass', constructionProgress: 100, abandoned: false, powered: true };
  tile.heightLevel = 0;
  tile.terrainWater = false;
}
grid[5][5].building.type = 'house_small';
grid[7][9].building.type = 'water';
for (let x = 1; x <= 10; x++) grid[6][x].building.type = 'road';

const city = createCityLayers();
const noise = new THREE.DataTexture();
let released = false;
noise.addEventListener('dispose', () => { released = true; });
const surfaces = createWeatherSurfaces(city, noise);
city.sync(grid, 0);

// Invoke the same source hooks as WebGLRenderer, including the city's existing
// shader customizations. Geometry tests run without a browser or a WebGL context.
function shaderFor(node: THREE.Object3D | undefined) {
  assert.ok(node instanceof THREE.Mesh);
  const mat: THREE.Material = node.material;
  const source = mat instanceof THREE.MeshPhongMaterial ? THREE.ShaderLib.phong : THREE.ShaderLib.lambert;
  const shader = { ...source, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return { ...shader, mat };
}
const grass = shaderFor(city.terrain.getObjectByName('City ground'));
const water = shaderFor(city.terrain.getObjectByName('City water'));
const road = shaderFor(city.roads.children[0].children.find(node => node.renderOrder === 2));
const roof = shaderFor(city.buildings.getObjectByName('roof'));
const shared = grass.uniforms.cityWeather.value;
for (const surface of [grass, water, road, roof]) {
  assert.equal(surface.uniforms.depositNoise.value, noise);
  assert.equal(surface.uniforms.cityWeather.value, shared);
  assert.equal(surface.fragmentShader.match(/uniform vec4 cityWeather;/g)?.length, 1);
  assert.match(surface.fragmentShader, /totalEmissiveRadiance \+= horizon/);
}
assert.match(water.fragmentShader, /outgoingLight = mix/);
assert.match(road.fragmentShader, /float roadNoise/);
assert.ok(road.mat.customProgramCacheKey().includes('street-1'));
assert.equal(water.uniforms.surfaceResponse.value.x, 0);
assert.ok(roof.uniforms.surfaceResponse.value.x > road.uniforms.surfaceResponse.value.x);
assert.ok(grass.uniforms.surfaceResponse.value.x > road.uniforms.surfaceResponse.value.x);
assert.ok(road.uniforms.surfaceResponse.value.z > grass.uniforms.surfaceResponse.value.z);

const version = road.mat.version;
const { frame } = createWeatherFrame();
assert.equal(surfaces.update({ ...frame, time: 12 }), false);
const rain = { ...frame, time: 13, rain: .8, wetness: .7 };
assert.ok(surfaces.update(rain));
assert.deepEqual(shared.toArray(), [.7, 0, .8, 13]);
assert.equal(surfaces.update(rain), false);
assert.ok(surfaces.update({ ...rain, time: 14 }));
assert.ok(surfaces.update({ ...frame, cover: .8 }));
assert.deepEqual(shared.toArray(), [0, .8, 0, 0]);
assert.equal(road.mat.version, version, '更换天气无需重新编译路面材质');

const camera = new THREE.PerspectiveCamera(54, 1.6, .003, 150);
camera.position.set(5, .28, 6);
camera.lookAt(5, .18, 5);
city.updateDetails(camera, false);
city.updateInteriors(camera, false, [], 0);
const cottage = shaderFor(city.buildings.getObjectByName('Detail cottage open'));
assert.equal(cottage.uniforms.cityWeather.value, shared);
assert.ok(cottage.uniforms.cityNight);
for (const name of ['Rooms', 'Doors']) {
  assert.equal(shaderFor(city.buildings.getObjectByName(name)).uniforms.cityWeather, undefined);
}
const edited = structuredClone(grid);
edited[2][4].heightLevel = 1;
assert.ok(city.sync(edited, 0));
const rebuilt = shaderFor(city.terrain.getObjectByName('City ground'));
assert.notEqual(rebuilt.mat, grass.mat);
assert.equal(rebuilt.uniforms.cityWeather.value, shared);
surfaces.update(frame);
assert.deepEqual(shared.toArray(), [0, 0, 0, 0]);
surfaces.dispose();
const spare = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
city.terrain.add(spare);
assert.equal(shaderFor(spare).uniforms.cityWeather, undefined);
for (const group of [city.terrain, city.roads, city.buildings]) disposeGroup(group);
assert.equal(released, false, '共享噪声纹理由天空模块释放');
noise.dispose();
console.log('✓ 3D 路面积水和积雪材质、楼顶与水面、室内排除、区域替换、资源释放');
