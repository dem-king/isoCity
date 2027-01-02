import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialClock } from '@/games/isocity/realism/clock';
import { createWeatherFrame, weatherForView, type WeatherInput } from '@/components/game/roam/weatherFrame';
import { createAtmosphere } from '@/components/game/roam/atmosphere';
import { createPrecipitation3D } from '@/components/game/roam/precipitation3d';
import { createWeatherShelter } from '@/components/game/roam/weatherShelter';
import { disposeGroup } from '@/components/game/roam/cityLayers';
import { createActors3D } from '@/components/game/roam/actors3d';
import { createPedestrian } from '@/components/game/pedestrianSystem';
import { outdoorGear } from '@/components/game/roam/weatherGear';
import { createInitialGameState } from '@/lib/simulation';
import './test-weather-clock';
import './test-weather-surfaces';

const clock = Object.freeze(createInitialClock());
const clear: WeatherInput = { weather: 'clear', weatherIntensity: 0 };
const snow: WeatherInput = { weather: 'snow', weatherIntensity: .81 };
const storm: WeatherInput = { weather: 'storm', weatherIntensity: .98 };
const rain: WeatherInput = { weather: 'rain', weatherIntensity: .5 };
const preview = weatherForView(clock, true, false, 'snow');
assert.equal(weatherForView(clock, false, true, 'storm'), undefined);
assert.equal(weatherForView(clock, true, false, 'auto'), undefined);
assert.equal(weatherForView(clock, true, true, 'auto'), clock);
assert.equal(preview?.weather, 'snow');
assert.ok(preview?.preview);

const { frame, update } = createWeatherFrame();
const step = (input: WeatherInput | undefined, count = 1) => {
  for (let i = 0; i < count; i++) update(input, 0, 1 / 60, false);
};
step(clear);
assert.equal(update(clear, 0, .05, false), false);
step(snow, 60);
assert.ok(frame.snow > frame.cover && frame.cover > 0, '先飘雪，再积雪');
const paused = { ...frame };
assert.equal(update(snow, 0, .05, false, true), false);
assert.deepEqual(frame, paused);
step(snow, 540);
const accumulated = frame.cover;
step({ ...snow, weatherIntensity: .36 }, 30);
assert.equal(frame.cover, accumulated);
step(clear, 180);
assert.ok(frame.snow < .01 && frame.cover > .25 && frame.wetness > 0, '雪后积雪渐融，地面湿润');
step(undefined);
assert.equal(frame.wetness + frame.rain + frame.cover + frame.snow, 0);
step(preview, 150);
assert.ok(frame.cover > .2);
step(clear);
assert.equal(frame.cover + frame.snow + frame.wetness, 0, '预览不留下积雪');
step(rain, 60);
assert.ok(frame.rain > frame.wetness && frame.wetness > 0);
step(storm, 150);
assert.ok(frame.storm > .9 && frame.windX > 0 && frame.windZ < 0);
step(clear, 180);
assert.ok(frame.rain < .01 && frame.wetness > .3, '雨停后路面慢慢变干');
const time = frame.time;
update(storm, .8, .03, true);
assert.equal(frame.time, time);
assert.equal(frame.storm, storm.weatherIntensity);
update(storm, .8, .03, false, true);
assert.equal(frame.time, time);
update(preview, .8, .03, false, true);
assert.ok(frame.time > time);
console.log('✓ 降水、积雪、融化、风向、雨后干燥、预览隔离和减少动态效果');

const scene = new THREE.Scene();
const atmosphere = createAtmosphere(scene, false);
const eye = new THREE.Vector3(5, 6, 9);
const pivot = new THREE.Vector3(4, 0, 5);
function light(input: WeatherInput, relight = false) {
  update(input, 0, .03, true);
  assert.equal(atmosphere.update(frame, 12, eye, pivot, 40), relight);
  assert.ok(scene.fog instanceof THREE.Fog);
  const sun = scene.children.find(obj => obj instanceof THREE.DirectionalLight);
  assert.ok(sun instanceof THREE.DirectionalLight);
  return { distance: scene.fog.far, intensity: sun.intensity };
}
const sunlight = light(clear, true), drizzle = light(rain), downpour = light(storm);
assert.ok(sunlight.distance > drizzle.distance && drizzle.distance > downpour.distance);
assert.ok(sunlight.intensity > drizzle.intensity && drizzle.intensity > downpour.intensity);

const buildings = new THREE.Group(), roads = new THREE.Group();
scene.add(buildings, roads);
const shelter = createWeatherShelter(scene, buildings, roads, false);
const roof = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
roof.castShadow = true;
buildings.add(roof);
const deck = roof.clone();
deck.castShadow = false;
deck.renderOrder = 5;
roads.add(deck);
let passes = 0;
let current: THREE.WebGLRenderTarget | null = null;
const renderer = {
  shadowMap: { enabled: true },
  getRenderTarget: () => current,
  setRenderTarget: (target: THREE.WebGLRenderTarget | null) => { current = target; },
  render(_scene: THREE.Scene, camera: THREE.Camera) {
    passes++;
    assert.ok(current?.depthTexture);
    assert.ok(camera.layers.test(roof.layers) && camera.layers.test(deck.layers));
    assert.equal(this.shadowMap.enabled, false);
  },
};
function capture(changed = false) {
  shelter.update(renderer as unknown as THREE.WebGLRenderer, eye, true, changed);
  assert.equal(scene.overrideMaterial, null);
  assert.equal(renderer.shadowMap.enabled, true);
  assert.equal(current, null);
}
capture();
assert.equal(passes, 0);
eye.y = .09;
capture();
capture();
assert.equal(passes, 1, '行人视角复用遮挡贴图');
capture(true);
eye.x += 3;
capture();
assert.equal(passes, 3, '重建街区或走出缓存范围才刷新');

const particles = createPrecipitation3D(scene, false, shelter.uniforms);
const drops = scene.getObjectByName('Weather rain');
assert.ok(drops instanceof THREE.Mesh && drops.geometry instanceof THREE.InstancedBufferGeometry);
assert.ok(drops.material.depthTest && !drops.material.depthWrite);
assert.ok(particles(frame, 900, false, false));
const count = drops.geometry.instanceCount;
light(rain);
particles(frame, 900, false, false);
assert.ok(drops.geometry.instanceCount > 0 && drops.geometry.instanceCount < count);
light(snow);
assert.ok(particles(frame, 900, false, false));
assert.ok(!drops.visible && scene.getObjectByName('Weather snow')?.visible);
assert.equal(particles(frame, 900, true, false), false);
assert.equal(particles(frame, 900, false, true), false);
light(clear);
assert.equal(particles(frame, 900, false, false), false);
let disposed = 0;
drops.geometry.addEventListener('dispose', () => disposed++);
atmosphere.noiseMap.addEventListener('dispose', () => disposed++);
shelter.dispose();
atmosphere.dispose();
disposeGroup(scene);
assert.equal(disposed, 2);
console.log('✓ 天空与视距、雨雪密度、室内与高架遮挡缓存、阴影更新和资源回收');

const city = createInitialGameState(16, '雨天出行', 'plain', 12);
const path = [{ x: 8, y: 7 }, { x: 9, y: 7 }, { x: 10, y: 7 }];
for (const { x, y } of path) city.grid[y][x].building.type = 'road';
const people = Array.from({ length: 20 }, (_, id) => {
  const entity = createPedestrian(id, 8, 6, 10, 6, 'school', path, 0, 'south');
  entity.state = 'walking';
  return { kind: 'ped' as const, id, entity };
});
const batch = createActors3D();
const umbrellas = people.filter(p => outdoorGear(p.entity, 'rain') === 'umbrella');
assert.ok(umbrellas.length > 0 && umbrellas.length < people.length);
assert.ok(people.some(p => outdoorGear(p.entity, 'snow') === 'winter_hat'));
const renderPeople = () => batch.update(people, city.grid, undefined, 0, null, undefined, undefined, undefined, frame);
update(rain, 0, .05, true);
renderPeople();
const canopies = batch.group.children.find(m => m instanceof THREE.InstancedMesh && m.geometry.name === 'Umbrella canopy');
assert.ok(canopies instanceof THREE.InstancedMesh);
assert.equal(canopies.count, umbrellas.length);
umbrellas[0].entity.state = 'entering_building';
renderPeople();
assert.equal(canopies.count, umbrellas.length - 1);
update(snow, 0, .05, true);
renderPeople();
assert.equal(canopies.visible, false);
disposeGroup(batch.group);
console.log('✓ 市民雨天撑伞、进门收伞、雪天戴冬帽');
