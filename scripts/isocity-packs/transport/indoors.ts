import {parcels,depthOf} from '@/games/isocity/types/sports';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { GameState, Tile } from '@/types/game';
import type { Airplane, Car, Train, WorldRenderState } from '@/components/game/types';
import type { ParkingState } from '@/games/isocity/types/realism';
import { useAircraftSystems } from '@/components/game/aircraftSystems';
import { createPedestrian, handleArrivalAtDestination } from '@/components/game/pedestrianSystem';
import { resetParkingVisuals, syncParkingVisuals, advanceParkingCar, updateParkingDynamics } from '@/components/game/parkingVisual';
import { createFreeCamera } from '@/components/game/roam/freeCamera';
import { createActors3D, trafficPose } from '@/components/game/roam/actors3d';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { basement, cabin, doorLeaf, platform, subwayCar } from '@/components/game/roam/assetPacks/transport/rooms';
import { createRoomScene, roomContents } from '@/components/game/roam/assetPacks/transport/roomScene';
import { moveInRoom, roomFloor, type Excursion } from '@/components/game/roam/assetPacks/transport/destinations';
import { metroTrip, stationTrain } from '@/components/game/roam/assetPacks/transport/transfers';
import { space } from '@/components/game/roam/assetPacks/transport/space';
import { basementLevel } from '@/components/game/roam/assetPacks/transport/driving';

const x = 8, y = 8, n = 180;
const grid = Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, i) => ({
  x: i, y: j, building: {
    type: 'grass', population: 0, powered: true, constructionProgress: 100, abandoned: false, level: 1
  }
}))) as Tile[][];
const state = { grid } as GameState;
const types = { parking_underground: 2, airport: parcels.airport, lighthouse: 1, subway_station: 1 };
const still = { right: 0, forward: 0, up: 0, fast: false };
const ref = <T>(current: T) => ({ current });
const rooms = createRoomScene();
let entries = 0, unloaded = 0;
function enter(type: keyof typeof types, side = 0, flip = false) {
  const size = types[type];
  const depth=depthOf(type,size);
  for (const row of grid) for (const t of row) t.building.type = 'grass';
  for (let j = 0; j < depth; j++) for (let i = 0; i < size; i++) grid[y + j][x + i].building.type = 'empty';
  for (let i = 0; i < (side%2?depth:size); i++) grid[side === 0 ? y + depth : side === 2 ? y - 1 : y + i][side === 1 ? x + size : side === 3 ? x - 1 : x + i].building.type = 'road';
  grid[y][x].building.type = type;
  grid[y][x].building.flipped = flip;
  const cam = new THREE.PerspectiveCamera(43, 1.5, .1, 80);
  cam.position.set(x, 5, y + 5);
  const free = createFreeCamera(cam, new THREE.Vector3(x, 0, y), true);
  assert.ok(free.enter('walk', state, { x: x + size - 1, y: y + depth - 1 }));
  free.update(state, still, .03);
  assert.ok(!free.destination()?.action, type + ' premature');
  free.useDestination(); free.update(state, still, .03);
  assert.equal(free.room, undefined);
  for (let i = 0; i < 140 && !free.destination()?.action; i++) free.update(state, { ...still, forward: 1 }, .04);
  assert.ok(free.destination()?.action, type + ' door ' + side + ' ' + flip + ' ' + cam.position.toArray());
  free.useDestination();
  free.update(state, still, .04);
  const room = free.room as Excursion | undefined;
  assert.ok(room && room.type === type);
  assert.ok(Math.abs((roomFloor(type, room.u, room.v) ?? Infinity) - room.level) < 1e-8);
  const layer = rooms.sync(room);
  if (layer) {
    assert.equal(layer, rooms.sync(room));
    layer.update(room, state, [], cam, .4);
    const mesh = layer.scene.getObjectByProperty('isMesh', true) as THREE.Mesh;
    mesh.geometry.addEventListener('dispose', () => unloaded++);
  }
  entries++;
  return { cam, free, room };
}

for (const [name, draw] of Object.entries({ basement, cabin, platform, subwayCar, doorLeaf })) {
  const g = bake(draw), tri = new THREE.Triangle(), p = g.attributes.position, ix = g.index!;
  assert.ok(ix.count / 3 <= 22000);
  for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
  for (let i = 0; i < ix.count; i += 3) {
    tri.a.fromBufferAttribute(p, ix.getX(i)); tri.b.fromBufferAttribute(p, ix.getX(i + 1)); tri.c.fromBufferAttribute(p, ix.getX(i + 2));
    assert.ok(tri.getArea() > 1e-12);
  }
  console.log(name, ix.count / 3);
  g.dispose();
}
for (const type of Object.keys(types) as (keyof typeof types)[]) {
  for (const side of [0, 1, 2, 3]) for (const flip of [true, false]) {
    const { free, cam, room } = enter(type, side, flip);
    const start = cam.position.clone();
    free.update(state, still, .5);
    assert.ok(start.distanceTo(cam.position) < 1e-8);
    if (type === 'airport') {
      moveInRoom(room, 0, -6);
      moveInRoom(room, 2, 0); assert.ok(room.u < .32);
      moveInRoom(room, 0, -32); assert.ok(room.v <= -14.48 && room.v >= -14.59);
    } else if (type === 'subway_station') {
      moveInRoom(room, 0, -8.6);
      moveInRoom(room, 3, 0);
      assert.ok(Math.abs(room.u) < .44, 'gates');
      moveInRoom(room, 0, -24); assert.ok(room.v >= -5.34 && room.v < -5.23, 'track edge');
      assert.equal(room.level, 0);
    } else if (type === 'parking_underground') {
      moveInRoom(room, 0, 24);
      assert.ok(room.v < 3.65, 'car lane');
      moveInRoom(room, -6.5 * room.mirror, 0);
      moveInRoom(room, 0, 14.6);
      assert.ok(room.v > 17);
      moveInRoom(room, 23 * room.mirror, 0);
      assert.ok(room.u > 7.5, 'stall walk');
    } else {
      for (let j = 1; j <= 120; j++) {
        const a = j * Math.PI / 60;
        moveInRoom(room, (2.56 * Math.sin(a) - room.u) * room.mirror, 2.56 * Math.cos(a) - room.v);
        assert.ok(Math.abs(room.u - 2.56 * Math.sin(a)) < .001);
      }
      moveInRoom(room, 0, 2); assert.ok(room.v < 2.8);
      moveInRoom(room, 0, -4); assert.ok(room.v > 1.25);
    }
    free.useDestination(); free.update(state, still, .03); rooms.sync(free.room);
    assert.equal(free.room, undefined);
    assert.ok(cam.position.y > .08 && cam.position.y < .19);
    free.update(state, { ...still, forward: 1 }, .05);
    assert.equal(free.mode, 'walk');
    free.leave(true); assert.deepEqual(cam.position.toArray(), [x, 5, y + 5]);
  }
  const trip = enter(type);
  grid[y][x].building.type = 'grass';
  trip.free.update(state, still, .03);
  assert.equal(trip.free.room, undefined, 'removed');
  assert.ok(trip.cam.position.toArray().every(Number.isFinite));
  rooms.sync(undefined);
  const fly = enter(type);
  fly.free.enter('fly', state);
  assert.equal(fly.free.room, undefined);
  rooms.sync(undefined);
}
assert.equal(unloaded, 30);
type Items = Parameters<typeof roomContents>[3];
const items: Items = [];
{
  const { room } = enter('parking_underground');
  for (let i = 0; i < n; i++) grid[y + 2][i].building.type = 'road';
  const site = space(grid, x, y, 2);
  resetParkingVisuals();
  function occupancy(utilization: number) {
    syncParkingVisuals(grid, n, 7, {
      lots: [{
        key: x + ',' + y, x, y, type: 'parking_underground', size: 2,
        utilization, operational: true, connected: true
      }]
    } as ParkingState);
  }
  occupancy(.25);
  const cars = ref<Car[]>([]);
  for (let i = 0; i < 150 && !cars.current.length; i++) updateParkingDynamics(.5, 1, cars, grid, n, () => 999);
  const car = cars.current[0];
  assert.ok(car);
  let onRamp = false;
  for (let i = 0; i < 1500 && advanceParkingCar(car, .05, grid, n); i++) {
    if (car.parking?.phase !== 'parking') continue;
    const pos = trafficPose(car, grid);
    const [u, v, h] = site.local(pos.x, pos.z, pos.lift);
    if (h < -1 && h > -4) {
      assert.ok(Math.abs(u - 6.7) < .001); assert.ok(Math.abs(h - (.12 + (v - 3.8) * 4.72 / 15)) < .09);
      onRamp = true;
    }
  }
  assert.ok(onRamp);
  cars.current = [];
  roomContents(room, state, [], items);
  assert.equal(items.length, 1); assert.equal(items[0].paint, car.color); assert.equal(items[0].pose.lift, basementLevel / 20);
  occupancy(0); updateParkingDynamics(2, 1, cars, grid, n, () => 1000);
  const out = cars.current[0];
  assert.equal(out.color, car.color);
  assert.equal(out.parking?.phase, 'exiting');
  for (let i = 0; i < 400 && out.parking; i++) advanceParkingCar(out, .05, grid, n);
  assert.equal(out.parking, undefined);
  roomContents(room, state, [], items); assert.equal(items.length, 0);
  resetParkingVisuals();
}
{
  const { room, cam } = enter('subway_station');
  const p = createPedestrian(10, 1, 1, x, y, 'park', [{ x, y: y + 1 }], 0, 'south');
  p.journey = { journeyId: 22, mode: 'metro', walkTo: 'station', purpose: 'leisure', leg: 'outbound', boardX: x, boardY: y };
  p.state = 'waiting_transit'; p.accessTime = 5;
  const t = { type: 'metro', carriages:Array(6), atStation: true, stationWaitTimer: 1.9, stopX: x, stopY: y } as Train;
  const actors = [{ kind: 'ped' as const, id: p.id, entity: p }, { kind: 'train' as const, id: 5, entity: t }];
  const train = roomContents(room, state, actors, items);
  assert.equal(items.length, 1); assert.equal(items[0].pose.lift + .006, -.4);
  assert.deepEqual(train, {count:6, offset: 0, open: 1 });
  rooms.sync(room)?.update(room, state, actors, cam, .2);
  const exterior = createActors3D(); exterior.update(actors, grid, undefined, 0, null);
  assert.ok(!exterior.visibleActors.length);
  p.state = 'boarding_transit'; p.buildingEntryProgress = .98;
  roomContents(room, state, actors, items);
  assert.ok(items[0].pose.z < y - .34);
  p.state = 'alighting_transit'; p.doorX = x; p.doorY = y;
  assert.ok(metroTrip(p, grid)!.t < 0);
  roomContents(room, state, actors, items); assert.equal(items.length, 0);
  t.atStation = false; t.route = [{ x, y }, { x, y: y - 1 }, { x, y: y - 2 }, { x, y: y - 1 }]; t.routeIndex = 0;
  t.routeStops = [{ stationX: x, stationY: y, pathIndex: 0, terminal: true }]; t.progress = .42;
  assert.ok(stationTrain(t, x, y)!.offset > 0);
  t.routeIndex = 3; assert.ok(stationTrain(t, x, y)!.offset < 0);
  assert.equal(stationTrain(t, x + 1, y), undefined);
}
{
  const { room, free, cam } = enter('airport');
  const p = createPedestrian(1, 1, 1, x, y, 'park', [{ x, y: y + 22 }], 0, 'south');
  handleArrivalAtDestination(p, grid, n);
  p.activityProgress = .54;
  p.journey = { journeyId: 29, mode: 'walk', walkTo: 'dest', purpose: 'travel', leg: 'outbound', oneWay: true };
  const residents = ref([p, { ...p, id: 2, journey: { ...p.journey, oneWay: false } }, { ...p, id: 3, destX: x - 1 }]);
  const planes = ref<Airplane[]>([]);
  const world = ref({ grid, gridSize: n, speed: 1 } as WorldRenderState);
  let hooks!: ReturnType<typeof useAircraftSystems>;
  function Air({ capture }: { capture: (api: typeof hooks) => void }) {
    capture(useAircraftSystems({
      airplanesRef: planes, airplaneIdRef: ref(21), airplaneSpawnTimerRef: ref(0),
      pedestriansRef: residents, helicoptersRef: ref([]), helicopterIdRef: ref(0), helicopterSpawnTimerRef: ref(0)
    },
      { worldStateRef: world, gridVersionRef: ref(1), cachedPopulationRef: ref({ gridVersion: 1, count: 3000 }) }));
    return null;
  }
  renderToStaticMarkup(createElement(Air, { capture: a => { hooks = a; } }));
  const random = Math.random;
  try { Math.random = () => .31; hooks.updateAirplanes(.1); } finally { Math.random = random; }
  const flight = planes.current[0];
  assert.equal(flight.state, 'taxiing'); assert.equal(flight.passengers?.[0], p); assert.equal(residents.current.length, 2);
  free.update(state, still, .03, planes.current);
  assert.equal(room.plane, flight);
  world.current.speed = 0;
  const atGate = cam.position.clone();
  hooks.updateAirplanes(12);
  free.update(state, still, .03, planes.current); assert.deepEqual(atGate, cam.position);
  world.current.speed = 1;
  for (let i = 0; i < 1850; i++) { hooks.updateAirplanes(.1); free.update(state, still, .03, planes.current); }
  assert.equal(flight.state, 'taking_off'); assert.ok(cam.position.y > 3);
  const layer = rooms.sync(room)!;
  layer.update(room, state, [], cam, .5); roomContents(room, state, [], items);
  assert.equal(items[0].person, p); assert.ok(items[0].pose.play?.seated);
  assert.equal(items[0].pose.lift + .006, 0);
  planes.current = []; free.update(state, still, .03, planes.current);
  assert.equal(free.room, undefined); assert.ok(cam.position.y < .18);
}
rooms.dispose();
console.log({ entries, unloaded, garage: 'B1 in/out', metro: 'doors and riders', flight: 'taxi, pause, manifest, takeoff, removal' });
