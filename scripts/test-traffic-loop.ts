import assert from 'node:assert/strict';
import { positionFlight } from '@/components/game/flightScale';
import { parcelSizes } from '@/games/isocity/types/sports';
import { startTrafficLoop, stepTraffic } from '@/components/game/useTrafficLoop';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { InstancedMesh, PerspectiveCamera } from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { gridToScreen } from '@/components/game/utils';
import { isOverWater } from '@/components/game/gridFinders';
import { TILE_HEIGHT, TILE_WIDTH } from '@/components/game/types';
import { useAircraftSystems, type AircraftSystemRefs } from '@/components/game/aircraftSystems';
import { useBargeSystem, type BargeSystemRefs } from '@/components/game/bargeSystem';
import { useBoatSystem, type BoatSystemRefs } from '@/components/game/boatSystem';
import { useSeaplaneSystem, type SeaplaneSystemRefs } from '@/components/game/seaplaneSystem';
import { airWaterPose, createAirWater3D } from '@/components/game/roam/airWater3d';

const frames = new Map<number, FrameRequestCallback>();
let time = 0;
let id = 0;
const clock = {
  performance: { now: () => time },
  requestAnimationFrame(fn: FrameRequestCallback) { frames.set(++id, fn); return id; },
  cancelAnimationFrame(key: number) { frames.delete(key); },
};

const calls: string[] = [];
const advance = (name: string) => (dt: number) => {
  assert.ok(dt > 0);
  calls.push(name);
};
let dt = 0;
const loop = {
  mobile: false,
  following: false,
  paused: false,
  updateIncidents: advance('incidents'),
  updateCars: advance('cars'),
  updateBuses: advance('buses'),
  updateCityLife(delta: number) {
    dt = delta;
    advance('life')(delta);
  },
  updatePedestrians: advance('pedestrians'),
  updateNonMotorizedVehicles: advance('bikes'),
  updateAirplanes: advance('planes'),
  updateHelicopters: advance('helicopters'),
  updateSeaplanes: advance('seaplanes'),
  updateBoats: advance('boats'),
  updateBarges: advance('barges'),
  updateTrains: advance('trains'),
  updateSignals: advance('signals'),
};
const order = ['incidents', 'cars', 'buses', 'life', 'pedestrians', 'bikes',
  'planes', 'helicopters', 'seaplanes', 'boats', 'barges', 'trains', 'signals'];

function frame(elapsed: number, expected: string[]) {
  assert.equal(frames.size, 1, 'one simulation clock');
  const [key, fn] = Array.from(frames)[0];
  frames.delete(key);
  time += elapsed;
  fn(time);
  assert.deepEqual(calls.splice(0), expected);
}

const start = () => startTrafficLoop(elapsed => stepTraffic(elapsed, loop), clock);
start()(); // Strict Mode effect setup + cleanup
assert.equal(frames.size, 0);
const stop = start();
frame(16, order);
loop.mobile = true;
frame(16, []);
frame(18, order);
assert.equal(dt, .034, 'mobile throttling retains the skipped time');
loop.following = true;
frame(16, order);
frame(6000, order);
assert.equal(dt, .06, 'avoid large follow jumps after a long stall');
loop.paused = true;
frame(100, []);
loop.paused = false;
loop.following = false;
loop.mobile = false;
frame(16, order);
assert.equal(dt, .016, 'time spent paused is discarded');
stop();
assert.equal(frames.size, 0, 'unmount cancels the sole pending frame');
console.log('✓ 共享交通时钟、海空更新、跟随、暂停、移动端节流和卸载');

// Exercise the actual update callbacks with no browser, canvas or WebGL context.
const ref = <T>(current: T) => ({ current });
const fleet: AircraftSystemRefs & BargeSystemRefs & BoatSystemRefs & SeaplaneSystemRefs = {
  airplanesRef: ref([]), airplaneIdRef: ref(0), airplaneSpawnTimerRef: ref(0),
  helicoptersRef: ref([]), helicopterIdRef: ref(0), helicopterSpawnTimerRef: ref(0),
  seaplanesRef: ref([]), seaplaneIdRef: ref(0), seaplaneSpawnTimerRef: ref(0),
  boatsRef: ref([]), boatIdRef: ref(0), boatSpawnTimerRef: ref(0),
  bargesRef: ref([]), bargeIdRef: ref(0), bargeSpawnTimerRef: ref(0),
};
const size = 184;
const { grid } = createInitialGameState(size, '海空', 'plain', 27);
for (const row of grid) for (const tile of row) {
  tile.building.type = tile.x < 10 ? 'water' : 'grass';
  tile.heightLevel = 0;
}
grid[14][10].building.type = 'marina_docks_small';
for (let y = 12; y < 12 + parcelSizes.airport.height; y++) {
  for (let x = 14; x < 14 + parcelSizes.airport.width; x++) grid[y][x].building.type = 'empty';
}
grid[12][14].building.type = 'airport';
grid[36][23].building.type = 'hospital';
grid[40][15].building.population = 5000;
const state = {
  worldStateRef: ref({ grid, gridSize: size, speed: 1 }),
  gridVersionRef: ref(1), cachedPopulationRef: ref({ count: 0, gridVersion: -1 }),
  isMobile: false,
};
function useSystems() {
  const aircraft = useAircraftSystems(fleet, state);
  const ships = useBargeSystem(fleet, state);
  const boats = useBoatSystem(fleet, state);
  const seaplanes = useSeaplaneSystem(fleet, state);
  return { ...aircraft, ...ships, ...boats, ...seaplanes };
}
let systems!: ReturnType<typeof useSystems>;
function Harness({ capture }: { capture: (s: typeof systems) => void }) {
  capture(useSystems());
  return null;
}
renderToStaticMarkup(createElement(Harness, { capture: s => { systems = s; } }));
const models = createAirWater3D();
const random = Math.random;
try {
  const start = gridToScreen(9.25, 4.875, 0, 0), end = gridToScreen(10.25, 4.875, 0, 0);
  const pose = airWaterPose({
    x: start.screenX + TILE_WIDTH / 2, y: start.screenY + TILE_HEIGHT / 2,
    angle: Math.atan2(end.screenY - start.screenY, end.screenX - start.screenX),
  });
  assert.ok(Math.hypot(pose.x - 9.25, pose.z - 4.875, pose.yaw) < 1e-8);
  const overWater = (p: typeof start) => isOverWater(grid, size, p.screenX + TILE_WIDTH / 2, p.screenY + TILE_HEIGHT / 2);
  assert.equal(overWater(start), true);
  assert.equal(overWater(end), false);
  let seed = 12;
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  Object.assign(loop, systems);
  for (let i = 0; i < 10; i++) stepTraffic(16, loop);
  for (const actors of [fleet.airplanesRef, fleet.helicoptersRef, fleet.seaplanesRef, fleet.boatsRef, fleet.bargesRef]) {
    assert.equal(actors.current.length, 1, 'Traffic advances independently of the camera');
  }
  assert.equal(fleet.boatsRef.current[0].age.toFixed(2), '0.16');
  assert.equal(models.active(fleet), true);
  // A newly spawned inbound flight may still be beyond the map boundary.
  const aircraft = fleet.airplanesRef.current[0];
  Object.assign(aircraft, { departure: true, elapsed: 166 });
  positionFlight(aircraft, 0);
  models.update(fleet, grid);
  assert.equal(models.group.children.length, 5, 'box, rounded, fuselage, fin and wing instances are batched');
  for (const batch of models.group.children) {
    assert.ok(batch instanceof InstancedMesh && batch.visible && batch.count > 0);
    assert.ok(batch.instanceMatrix.array.every(Number.isFinite));
  }
  const camera = new PerspectiveCamera(50, 1, 0.1, 50);
  camera.position.set(13, 30, 12);
  camera.lookAt(12, 100, 13);
  camera.updateMatrixWorld();
  models.update(fleet, grid, camera);
  assert.ok(models.group.children.every(batch => !batch.visible), 'looking away culls ships and planes');
  assert.equal(models.active(fleet), true, 'culling does not remove live traffic');
  camera.lookAt(12, 0, 13);
  camera.updateMatrixWorld();
  models.update(fleet, grid, camera);
  assert.ok(models.group.children.some(batch => batch.visible), 'looking back restores the instances');
  grid[12][14].building.type = 'grass';
  state.gridVersionRef.current++;
  stepTraffic(16, loop);
  assert.equal(fleet.airplanesRef.current.length, 0, 'removing an airport invalidates cached routes');
  for (const actors of [fleet.helicoptersRef, fleet.seaplanesRef, fleet.boatsRef, fleet.bargesRef]) actors.current.length = 0;
  assert.equal(models.active(fleet), false);
  models.update(fleet, grid);
  assert.ok(models.group.children.every(batch => !batch.visible), 'no frozen instances remain');
} finally {
  Math.random = random;
}
console.log('✓ 海空真实实体、航向投影、机场缓存刷新、3D 批次与视锥剔除');
