import {parcels,depthOf,isParcel} from '@/games/isocity/types/sports';
import { useVehicleSystems, type VehicleSystemRefs, type VehicleSystemState } from '@/components/game/vehicleSystems';
import { advanceParkingCar, forEachParkedPublicCar, resetParkingVisuals, syncParkingVisuals, updateParkingDynamics } from '@/components/game/parkingVisual';
import type { ParkingState } from '@/games/isocity/types/realism';
import * as THREE from 'three';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { GameState, Tile } from '@/types/game';
import { getParkingSpec } from '@/games/isocity/types/parking';
import type { Boat, Bus, Car, Pedestrian, Train, WorldRenderState } from '@/components/game/types';
import { createPedestrian, handleArrivalAtDestination, updatePedestrianState } from '@/components/game/pedestrianSystem';
import { useBoatSystem } from '@/components/game/boatSystem';
import { buildCityIndex } from '@/components/game/cityLife/cityIndex';
import { createCityLifeRuntime, stepCityLife } from '@/components/game/cityLife/engine';
import { actorPose, createActors3D, trafficPose } from '@/components/game/roam/actors3d';
import { airWaterPose } from '@/components/game/roam/airWater3d';
import { startWalk, moveWalk } from '@/components/game/roam/walkSurface';
import { modelFor, modelYaw, deckModel } from '@/components/game/roam/modelRegistry';
import { designs } from '@/components/game/roam/assetPacks/transport';
import { enterDepot, advanceDepot, MANOEUVRE } from '@/components/game/roam/assetPacks/transport/depot';
import { space, type Pose } from '@/components/game/roam/assetPacks/transport/space';
import { metroTrip } from '@/components/game/roam/assetPacks/transport/transfers';
import { basement } from '@/components/game/roam/assetPacks/transport/rooms';
import { basementLevel, parkedCar } from '@/components/game/roam/assetPacks/transport/driving';
import { cruisePlan, sail } from '@/components/game/roam/assetPacks/transport/cruise';
import { planDelivery, updateFreight } from '@/components/game/roam/assetPacks/industrial/freight';
import { motorEntrance } from '@/games/isocity/transit/frontage';

const n = 180, x = 7, y = 8;
const ref = <T>(current: T) => ({ current });
const grid: Tile[][] = Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, i) => ({
  x: i, y: j, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
  building: {
    type: 'grass', level: 1, population: 0, jobs: 0, powered: true, watered: true, onFire: false,
    fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false
  },
})));
const state = { grid } as GameState;
const tile = grid[y][x];
function place(type: Tile['building']['type'], size = 1, side = 0, flipped = false) {
  if(isParcel(type)) size=parcels[type];
  const depth=depthOf(type,size);
  for (const row of grid) for (const t of row) { t.building.type = 'grass'; t.elevated = undefined; }
  for (let i = 0; i < depth; i++) for (let j = 0; j < size; j++) grid[y + i][x + j].building.type = 'empty';
  tile.building.type = type;
  tile.building.flipped = flipped;
  for (let i = 0; i < (side%2?depth:size); i++) grid[side === 0 ? y + depth : side === 2 ? y - 1 : y + i][side === 1 ? x + size : side === 3 ? x - 1 : x + i].building.type = 'road';
}
const near = (a: number, b: number, msg = '') => assert.ok(Math.abs(a - b) < .0001, msg + ' ' + a + ' != ' + b);
const check = (p: Pose) => {
  for (const a of [p.x, p.z, p.dx, p.dz, p.slope, p.lift]) assert.ok(Number.isFinite(a));
  near(Math.hypot(p.dx, p.dz), 1, 'heading');
};
const visitor = () => createPedestrian(43, 3, 5, x, y, 'park', [{ x, y: y + 1 }], 0, 'south');
const pedPose = (entity: Pedestrian) => actorPose({ kind: 'ped', id: entity.id, entity }, grid);
let parkingChecks = 0, walkChecks = 0, registered = 0, clearances = 0;
const collisions = new Map<string, string>();
function clearance(g: THREE.BufferGeometry, site: ReturnType<typeof space>, pose: Pose, id: string) {
  const pos = g.getAttribute('position'), ix = g.index!;
  const tri = new THREE.Triangle(), box = new THREE.Box3();
  const half = new THREE.Vector3(.035, .031, .035);
  for (const d of [-.041, 0, .041]) {
    const [u, v, h] = site.local(pose.x + pose.dx * d, pose.z + pose.dz * d, pose.lift + pose.slope * d);
    const origin = new THREE.Vector3(u / 20, h / 20 + .046, v / 20);
    box.min.copy(origin).sub(half);
    box.max.copy(origin).add(half);
    clearances++;
    for (let i = 0; i < ix.count; i += 3) {
      tri.a.fromBufferAttribute(pos, ix.getX(i));
      tri.b.fromBufferAttribute(pos, ix.getX(i + 1));
      tri.c.fromBufferAttribute(pos, ix.getX(i + 2));
      if (box.intersectsTriangle(tri)) {
        if (!collisions.has(id)) collisions.set(id, [u, v, h, ...tri.a.toArray().map(n => n * 20)].map(n => n.toFixed(2)).join(' '));
        break;
      }
    }
  }
}
for (const d of designs) {
  if (d.type === 'rail_station_elevated' || d.type === 'hsr_station_elevated') {
    place('grass');
    tile.elevated = { type: 'station', axis: 'ns', railGrade: d.type === 'hsr_station_elevated' ? 'high_speed' : undefined };
    assert.equal(deckModel(tile)?.design.id, d.id);
  } else {
    place(d.type, d.size);
    assert.equal(modelFor(tile.building, x, y)?.id, d.id, d.type);
  }
  registered++;
}
for (const side of [0, 1, 2, 3]) for (const flip of [false, true]) {
  for (const d of designs) {
    const spec = getParkingSpec(d.type);
    if (!spec?.slots.length) continue;
    place(spec.type, d.size, side, flip);
    const geo = side === 0 && !flip ? bake(d.draw, { lod: 'near', open: true }) : undefined;
    const below = geo && d.type === 'parking_underground' ? bake(basement).translate(0, basementLevel / 20, 0) : undefined;
    const site = space(grid, x, y, d.size);
    const gate = motorEntrance(grid, x, y, d.size)!;
    assert.equal(gate.yaw, modelYaw(grid, x, y, d.size, d.size));
    for (let i = 0; i < spec.slots.length; i++) {
      const target = parkedCar(grid, x, y, i)!;
      const car = {
        id: i, tileX: gate.x, tileY: gate.y, direction: 'south', progress: 0,
        parking: { lotKey: x + ',' + y, slot: i, phase: 'parking', progress: 0 }
      } as Car;
      const p = car.parking!;
      let last: Pose | undefined;
      const garage = spec.type === 'parking_garage';
      for (const phase of ['parking', 'exiting'] as const) {
        p.phase = phase;
        const steps = garage ? 240 : 60;
        for (let j = 0; j <= steps; j++) {
          p.progress = j / steps;
          const pos = trafficPose(car, grid);
          check(pos);
          if (geo) clearance(geo, site, pos, d.type + ' ' + phase);
          if (below && pos.lift < site.base) clearance(below, site, pos, 'B1 ' + phase);
          if (last) {
            assert.ok(Math.hypot(pos.x - last.x, pos.z - last.z, pos.lift - last.lift) < .105, spec.type);
            if (garage) assert.ok(phase === 'parking' ? pos.lift >= last.lift - 1e-5 : pos.lift <= last.lift + 1e-5);
          }
          if (j === (phase === 'parking' ? steps : 0)) {
            for (const k of ['x', 'z', 'dx', 'dz', 'lift'] as const) near(pos[k], target[k], d.type + ' ' + k);
          }
          last = pos;
        }
      }
      parkingChecks++;
    }
    geo?.dispose();
    below?.dispose();
  }
  for (const [kind, size] of [['parking_lot', 1], ['parking_lot_eco', 2], ['ev_charging_lot', 2], ['park_and_ride', 2], ['parking_garage', 2]] as const) {
    place(kind, size, side, flip);
    const s = space(grid, x, y, size);
    const points = (kind === 'parking_garage' ?
      [[0, 21], [0, 14.83], [16.24, 14.83], [16.24, -14.83], [-16.24, -14.83], [-16.24, 14.83], [16.24, 14.83], [16.24, -14.83], [0, -14.83]] :
      [[s.m * (10 * size + 1), 0], [0, 0]]).map(([a, b]) => s.world([a, b, 0]));
    let at = startWalk(state, points[0].x, points[0].z, 0)!;
    for (const point of points.slice(1)) {
      at = moveWalk(state, at, point.x - at.x, point.z - at.z);
      near(at.x, point.x, kind + ' up x'); near(at.z, point.z, kind + ' up z');
    }
    near(at.y, .082 + (kind === 'parking_garage' ? 12.12 : .12) / 20);
    for (const point of points.reverse().slice(1)) at = moveWalk(state, at, point.x - at.x, point.z - at.z);
    near(at.y, .088); near(at.x, points.at(-1)!.x); near(at.z, points.at(-1)!.z);
    walkChecks++;
  }
  for (const [type, size, u, v, h] of [
    ['airport', 168, 0, -12, .26], ['bus_terminal', 2, 10.5, -6, .24], ['rail_station', 10, 0, 14.4, .64],
    ['grand_rail_terminal', 12, 3.72, 14.4, .77], ['subway_station', 1, 0, -4, .26], ['lighthouse', 1, 0, 0, 1.1],
    ['pier_wood', 1, 0, -6, .89], ['pier_large', 1, 0, -5.7, .24], ['marina_docks_small', 2, 17, -7, .21],
    ['water_steps', 1, 0, -4.8, .13 + 2 * 2.25 / 14], ['viewing_deck', 1, 0, -4.7, 1.69], ['dock_floating', 1, 0, 0, 1.05],
    ['gazebo_waterfront', 1, 2.4, 1, 1.16], ['sailing_museum', 2, -5.84, 2, 5.82], ['lifeguard_tower', 1, 0, -1.9, 5.97],
    ['swan_pedal_boat', 1, 5.62, 0, .77], ['weathered_pier', 1, -6.64, -5, .82], ['beach_umbrella', 1, 0, 2, .16],
    ['dune_beach', 1, 0, -5, .1876], ['kayak_rack', 1, 0, 9, .16], ['waterfront_cafe', 1, 0, 5, .16],
    ['seafood_shack', 1, 0, 4, .16], ['boardwalk_wood', 1, 0, 0, 1], ['sailboat_mooring', 1, -5.82, 0, .72],
    ['speedboat_jetty', 1, -5.82, 0, .72], ['bus_stop', 1, 0, 4, .16], ['bike_parking', 1, 0, 5, .13],
    ['cargo_wharf', 6, 5, 6, .6], ['container_port', 10, 5, 6, .6],
    ['parking_tower', 1, 0, 9, .16], ['parking_underground', 2, 0, 18, .12],
  ] as const) {
    place(type, size, side, flip);
    const s = space(grid, x, y, size);
    const a = s.world([u, type === 'airport' ? 37 : depthOf(type,size) * 10 + 1, 0]), b = s.world([u, v, 0]);
    const start = startWalk(state, a.x, a.z, 0);
    assert.ok(start, type);
    const inside = moveWalk(state, start, b.x - a.x, b.z - a.z);
    near(inside.x, b.x, type + ' x'); near(inside.z, b.z, type + ' z');
    near(inside.y, h / 20 + .082, type + ' y');
    if (type === 'rail_station' || type === 'grand_rail_terminal' || type === 'subway_station') {
      const unsafe = s.world([u, type === 'subway_station' ? -8 : 10, 0]);
      const wall = moveWalk(state, inside, unsafe.x - b.x, unsafe.z - b.z);
      assert.ok(Math.hypot(wall.x - unsafe.x, wall.z - unsafe.z) > .05, type + ' blocked');
    }
    const back = moveWalk(state, inside, a.x - b.x, a.z - b.z);
    near(back.x, a.x, type); near(back.z, a.z, type);
    walkChecks++;
  }
}
for (const axis of ['ns', 'ew'] as const) for (const span of [false, true]) for (const grade of [undefined, 'high_speed'] as const) {
  place(span ? 'road' : 'grass');
  tile.elevated = { type: 'station', axis, railGrade: grade };
  const index = buildCityIndex({ grid, gridSize: n, version: 1 });
  assert.equal((grade ? index.highSpeedStations : index.railStations).length, 1);
  const s = space(grid, x, y, 1, true);
  const points = (span ? [[-8.12, 11], [-8.12, 6.65], [-7.05, 6.65], [-7.05, 4.2], [1, 4.2]] :
    [[6.94, 11], [6.94, 8.33], [-7.05, 8.33], [-7.05, 4.2], [1, 4.2]]).map(([a, b]) => s.world([a, b, 0]));
  let at = startWalk(state, points[0].x, points[0].z, 0)!;
  for (const point of points.slice(1)) {
    at = moveWalk(state, at, point.x - at.x, point.z - at.z);
    near(at.x, point.x, 'deck x ' + span); near(at.z, point.z, 'deck z ' + span);
  }
  near(at.y, .397 + .082);
  for (const point of points.reverse().slice(1)) at = moveWalk(state, at, point.x - at.x, point.z - at.z);
  near(at.y, .088);
  walkChecks++;
}

place('bus_terminal', 2);
const fleet: Bus[] = [];
for (let i = 0; i < 4; i++) {
  const b = { id: i, tileX: x, tileY: y + 2, direction: 'south', progress: 0, pathIndex: 2, path: [{ x, y: y + 2 }, { x: x + 1, y: y + 2 }, { x, y: y + 2 }], stopTimer: 1 } as Bus;
  assert.equal(enterDepot(b, fleet, { x, y }, false, 1), i < 3);
  if (i < 3) fleet.push(b);
}
assert.equal(new Set(fleet.map(b => b.depotVisit!.bay)).size, 3);
for (const b of fleet) {
  assert.equal(b.stopTimer, 0);
  assert.ok(advanceDepot(b, MANOEUVRE));
  const pose = actorPose({ kind: 'bus', id: b.id, entity: b }, grid);
  check(pose);
  const seat = space(grid, x, y, 2).local(pose.x, pose.z);
  near(seat[0], -13.225 + b.depotVisit!.bay * 7.05); near(seat[1], -11);
  advanceDepot(b, 1 + MANOEUVRE);
  assert.equal(b.depotVisit, undefined);
}
// Run the actual fixed-route scheduler across the end-of-line seam, including a pause.
for (let i = 1; i < n - 1; i++) grid[y + 2][i].building.type = 'road';
for (const i of [2, 5, 12, 15]) grid[y + 1][i].building.type = 'bus_stop';
const busRefs: VehicleSystemRefs = {
  carsRef: ref([]), carIdRef: ref(1), carSpawnTimerRef: ref(0),
  busesRef: ref([]), busIdRef: ref(0), busSpawnTimerRef: ref(0),
  emergencyVehiclesRef: ref([]), emergencyVehicleIdRef: ref(0), emergencyDispatchTimerRef: ref(0),
  activeCrimeIncidentsRef: ref(new Map()), crimeSpawnTimerRef: ref(0), activeAccidentsRef: ref(new Map()),
  accidentSpawnTimerRef: ref(0), truckSpawnTimerRef: ref(0), pedestriansRef: ref([]), pedestrianIdRef: ref(0),
  pedestrianSpawnTimerRef: ref(0), 
  trafficLightTimerRef: ref(0), trainsRef: ref([]),
};
const schedule: VehicleSystemState = {
  worldStateRef: ref({ grid, gridSize: n, speed: 1 }),
  gridVersionRef: ref(1), cachedRoadTileCountRef: ref({ count: 0, gridVersion: -1 }),
  cachedIntersectionMapRef: ref({ map: new Map(), gridVersion: -1 }),
  state: { services: { police: [] }, stats: { population: 10 } }, isMobile: false,
};
let vehicles!: ReturnType<typeof useVehicleSystems>;
function Scheduler({ capture }: { capture: (hooks: typeof vehicles) => void }) {
  capture(useVehicleSystems(busRefs, schedule));
  return null;
}
renderToStaticMarkup(createElement(Scheduler, { capture: api => { vehicles = api; } }));
vehicles.updateBuses(.05);
const first = busRefs.busesRef.current[0];
assert.ok(first?.depotVisit);
schedule.worldStateRef.current.speed = 0;
const held = first.depotVisit.elapsed;
vehicles.updateBuses(.5);
near(first.depotVisit.elapsed, held);
schedule.worldStateRef.current.speed = 1;
let laps = 0, stops = 0;
for (let i = 0; i < 8000 && laps < 2; i++) {
  const prior = !!first.depotVisit;
  vehicles.updateBuses(.05);
  assert.ok(busRefs.busesRef.current.includes(first), 'same bus object survives a lap');
  if (first.stopTimer > 0) stops++;
  if (first.depotVisit) {
    assert.equal(first.stopTimer, 0);
    if (!prior) laps++;
  }
}
assert.equal(laps, 2); assert.ok(stops > 1);

place('parking_garage', 2);
for (let i = 0; i < n; i++) grid[y + 2][i].building.type = 'road';
resetParkingVisuals();
function occupancy(utilization: number) {
  syncParkingVisuals(grid, n, 1, {
    lots: [{
      key: x + ',' + y, x, y, type: 'parking_garage', size: 2, utilization,
      operational: true, connected: true
    }]
  } as ParkingState);
}
occupancy(1 / 6);
const moving = ref<Car[]>([]);
for (let i = 0; i < 100 && !moving.current.length; i++) updateParkingDynamics(.5, 1, moving, grid, n, () => 100);
assert.equal(moving.current.length, 1);
const arriving = moving.current[0];
for (let i = 0; i < 2000 && advanceParkingCar(arriving, .05, grid, n); i++) check(trafficPose(arriving, grid));
moving.current = [];
const parked: string[] = [];
forEachParkedPublicCar(grid, () => true, (a, b, slot, color) => {
  parked.push(color);
  near(parkedCar(grid, a, b, slot)!.lift, .606);
  assert.equal(arriving.parking?.slot, slot);
});
assert.deepEqual(parked, [arriving.color]);
occupancy(0);
updateParkingDynamics(2, 1, moving, grid, n, () => 101);
const departure = moving.current[0];
assert.equal(departure.color, arriving.color);
assert.equal(departure.parking?.phase, 'exiting');
for (let i = 0; i < 400 && departure.parking; i++) advanceParkingCar(departure, .05, grid, n);
assert.equal(departure.parking, undefined);
resetParkingVisuals();

for (const kind of ['container_port', 'cargo_wharf'] as const) {
  const span=parcels[kind];
  place(kind, span);
  for (let i = 1; i <= n - 2; i++) grid[y + span][i].building.type = 'road';
  grid[y + span - 1][3].building.type = 'shop_small';
  const freight = planDelivery(grid, [], { x, y }, { x: 3, y: y + span - 1 });
  assert.ok(freight, kind);
  const car = { freight, tileX: x, tileY: y + span, direction: 'north', progress: 0 } as Car;
  assert.equal(updateFreight(car, grid, .25), 'hold');
  const pose = trafficPose(car, grid);
  near(pose.lift, .03); near(pose.x, x + (span-1)/2);
  tile.building.type = 'grass';
  assert.equal(updateFreight(car, grid, .25), 'done');
}

place('grass');
tile.elevated = { type: 'station', axis: 'ns' };
for (let i = x + 1; i <= x + 6; i++) {
  grid[y][i].elevated = { type: i === x + 6 ? 'station' : 'rail', axis: 'ns' };
  grid[y + 1][i].building.type = 'road';
}
const p = visitor();
p.tileX = x; p.tileY = y + 1; p.progress = 0; p.age = 125;
p.state = 'waiting_transit'; p.journey = {
  journeyId: 555, mode: 'rail', purpose: 'leisure', leg: 'outbound',
  walkTo: 'station', lineId: 111, boardX: x, boardY: y, alightStationX: x, alightStationY: y
};
const train = {
  id: 71, tileX: x, tileY: y, progress: 0, direction: 'south', atStation: true, stationWaitTimer: 20,
  lineId: 111, stopX: x, stopY: y, riders: []
} as unknown as Train;
const ws = { grid, gridSize: n, speed: 1 } as WorldRenderState;
const deps = {
  worldStateRef: ref(ws), gridVersionRef: ref(1), pedestriansRef: ref<Pedestrian[]>([]), pedestrianIdRef: ref(50),
  carsRef: ref([]), carIdRef: ref(0), busesRef: ref([]), trainsRef: ref([train]), isMobile: false,
  nonMotorizedVehiclesRef: ref([]), nonMotorizedIdRef: ref(0)
};
const runtime = createCityLifeRuntime();
stepCityLife(deps, runtime, .05);
const service = runtime.index!.railLines.find(l => l.kind === 'rail');
assert.ok(service && service.stops.length === 2, 'Elevated line must be planned by the game');
p.journey.lineId = train.lineId = service.id;
p.journey.alightStationX = x + 6;
deps.pedestriansRef.current = [p];
p.accessTime = 0; p.tileX = x; p.tileY = y + 1; p.journey.walkTo = 'station';
for (let i = 0; i < 139; i++) {
  stepCityLife(deps, runtime, .05);
  assert.equal(p.state, 'waiting_transit');
  check(pedPose(p));
}
near(pedPose(p).lift + .006, .397);
for (let i = 0; i < 24 && !train.riders?.length; i++) stepCityLife(deps, runtime, .05);
assert.equal(train.riders?.[0]?.journeyId, 555);
assert.ok(!deps.pedestriansRef.current.includes(p));
train.tileX = train.stopX = x + 6;
stepCityLife(deps, runtime, .05);
const out = deps.pedestriansRef.current.find(q => q.journey?.journeyId === 555)!;
assert.ok(out);
assert.equal(out.state, 'alighting_transit'); near(pedPose(out).lift + .006, .397);
for (let i = 0; i < 142; i++) stepCityLife(deps, runtime, .05);
assert.equal(out.state, 'walking');

// The lower station handover must survive a change of pedestrian ID.
place('subway_station');
for (let i = x + 1; i <= x + 6; i++) {
  if (i === x + 6) grid[y][i].building.type = 'subway_station';
  else grid[y][i].hasSubway = true;
  grid[y + 1][i].building.type = 'road';
}
const metro = createCityLifeRuntime();
deps.gridVersionRef.current++;
deps.pedestriansRef.current = [];
stepCityLife(deps, metro, .05);
const line = metro.index!.railLines.find(l => l.kind === 'metro');
assert.ok(line && line.stops.length === 2);
const traveller = visitor();
Object.assign(traveller, { tileX: x, tileY: y + 1, progress: 0, state: 'waiting_transit', accessTime: 0 });
traveller.journey = { ...p.journey, journeyId: 556, mode: 'metro', walkTo: 'station', lineId: line.id, boardX: x, boardY: y, alightStationX: x + 6 };
Object.assign(train, { type: 'metro', tileX: x, stopX: x, lineId: line.id });
deps.pedestriansRef.current = [traveller];
for (let i = 0; i < 80; i++) stepCityLife(deps, metro, .05);
assert.ok((metroTrip(traveller, grid)?.t ?? -1) > 0);
for (let i = 0; i < 48 && !train.riders?.length; i++) stepCityLife(deps, metro, .05);
assert.equal(train.riders?.[0]?.journeyId, 556);
assert.ok(!deps.pedestriansRef.current.includes(traveller));
train.tileX = train.stopX = x + 6;
stepCityLife(deps, metro, .05);
const alighted = deps.pedestriansRef.current.find(q => q.journey?.journeyId === 556)!;
assert.ok(alighted && alighted !== traveller);
assert.equal(metroTrip(alighted, grid)?.x, x + 6);
assert.ok(metroTrip(alighted, grid)!.t > 1);
for (let i = 0; i < 74; i++) stepCityLife(deps, metro, .05);
assert.ok(metroTrip(alighted, grid)!.t < 0);
for (let i = 0; i < 32; i++) stepCityLife(deps, metro, .05);
assert.equal(alighted.state, 'walking');
for (const row of grid) for (const t of row) t.hasSubway = false;

place('lighthouse');
const keeper = visitor();
handleArrivalAtDestination(keeper, grid, n);
for (const [progress, lift] of [[.31, 1.1], [.45, 20.645], [.66, 20.645], [.71, 1.1]]) {
  keeper.activityProgress = progress;
  near(pedPose(keeper).lift + .006, lift / 20);
}

function waterfront(marina: boolean, flip = false, side = 0) {
  const size = marina ? 2 : 1;
  place(marina ? 'marina_docks_small' : 'pier_large', size, side, flip);
  for (const row of grid) for (const t of row) {
    if ([t.y < y, t.x < x, t.y >= y + size, t.x >= x + size][side]) t.building.type = 'water';
  }
}
let boatTrips = 0;
for (const side of [0, 1, 2, 3]) for (const marina of [true, false]) for (const flip of [true, false]) {
  waterfront(marina, flip, side);
  const q = visitor();
  handleArrivalAtDestination(q, grid, n);
  q.activityProgress = .4;
  const boat = { id: 19, originX: x, originY: y, sizeVariant: 1, cruise: cruisePlan(grid, x, y, q.id) } as unknown as Boat;
  assert.ok(boat.cruise);
  near(boat.cruise.yaw, side * Math.PI / 2);
  boatTrips++;
  let aboard = 0;
  for (let i = 0; i < 1100 && boat.cruise; i++) {
    assert.equal(sail(boat, grid, q, .05), true);
    if (q.cruise) {
      updatePedestrianState(q, .05, 1, grid, n, [q]);
      near(q.activityProgress, .4);
      if (boat.state === 'touring' && !q.cruise.walking) {
        const pos = pedPose(q), hull = airWaterPose(boat);
        near(Math.hypot(pos.x - hull.x, pos.z - hull.z), .115 * 1.25);
        near(pos.lift, -.055 + .085 * 1.25);
        aboard++;
      }
    }
  }
  assert.ok(aboard > 100);
  assert.equal(boat.cruise, undefined); assert.equal(q.cruise, undefined); assert.equal(q.sailed, true);
}
waterfront(true, false, 2);
const rider = visitor();
handleArrivalAtDestination(rider, grid, n);
rider.activityProgress = .45;
const refs = { boatsRef: ref<Boat[]>([]), boatIdRef: ref(31), boatSpawnTimerRef: ref(0), pedestriansRef: ref([rider]) };
let boats!: ReturnType<typeof useBoatSystem>;
function Hook({ capture }: { capture: (api: ReturnType<typeof useBoatSystem>) => void }) {
  capture(useBoatSystem(refs, { worldStateRef: ref(ws), isMobile: false }));
  return null;
}
renderToStaticMarkup(createElement(Hook, { capture: api => { boats = api; } }));
boats.updateBoats(.1);
assert.equal(rider.cruise?.boatId, 31);
ws.speed = 0;
const age = refs.boatsRef.current[0].cruise?.elapsed;
boats.updateBoats(1);
assert.equal(refs.boatsRef.current[0].cruise?.elapsed, age);
ws.speed = 1;
tile.building.type = 'grass';
boats.updateBoats(.1);
assert.equal(rider.cruise, undefined);
const actors = createActors3D();
actors.update([{ kind: 'ped', id: rider.id, entity: rider }], grid, undefined, 0, null);
assert.equal(actors.visibleActors.length, 1);
assert.deepEqual([...collisions], []);
console.log({ registered, parkingChecks, walkChecks, clearances, laps, depots: fleet.length, cargo: 2, trainJourney: 555, metroJourney: 556, boatTrips });
