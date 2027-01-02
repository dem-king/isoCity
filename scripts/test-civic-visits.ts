import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { BuildingType, GameState, Tile } from '@/types/game';
import { getBuildingSize } from '@/lib/simulation';
import { buildCityIndex } from '@/components/game/cityLife/cityIndex';
import { stepCityLife } from '@/components/game/cityLife/engine';
import { civicSeats, localDoors, publicPlans, hasCivicDoor } from '@/components/game/cityLife/civicPlans';
import { destinationPool } from '@/components/game/cityLife/tripPlanner';
import { buildingEntrance, interiorPose } from '@/components/game/entrances';
import { createPedestrian, handleArrivalAtDestination, updatePedestrianState } from '@/components/game/pedestrianSystem';
import { modelFor } from '@/components/game/roam/modelRegistry';
import { moveWalk, startWalk } from '@/components/game/roam/walkSurface';
import { createRoads, streetLights } from '@/components/game/roam/landscape';
import { disposeGroup } from '@/components/game/roam/cityLayers';
import { actorPose } from '@/components/game/roam/actors3d';
import { parkedPose, pullAway } from '@/components/game/roam/curbPose';
import { roadPose } from '@/components/game/roam/trafficPose';
import { cutRooms } from '@/components/game/roam/cutRooms';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { drawRoom, drawDoors } from '@/components/game/roam/interiorGeometry';
import { vehicleVisitFixture } from './vehicle-visit-fixture';

const size = 18;
function lot(type: BuildingType, level = 1, flipped = false, side = 0) {
  const { width } = getBuildingSize(type);
  const grid = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x): Tile => ({
    x, y, zone: 'none', landValue: 50, pollution: 0, crime: 0, traffic: 0, hasSubway: false,
    building: {
      type: [y === 5 + width, x === 5 + width, y === 4, x === 4][side] ? 'road' : 'grass',
      level: 1, population: 0, jobs: 0, powered: true, watered: true,
      onFire: false, fireProgress: 0, age: 0, constructionProgress: 100, abandoned: false,
    },
  })));
  for (let y = 5; y < 5 + width; y++) for (let x = 5; x < 5 + width; x++) {
    grid[y][x].building.type = 'empty';
  }
  Object.assign(grid[5][5].building, { type, level, flipped, jobs: 12 });
  return grid;
}

const types = new Set([...publicPlans.map(p => p[1]).filter(hasCivicDoor), ...Object.keys(localDoors) as BuildingType[]]);
const models = new Set<string>();
for (const type of types) for (const level of [1, 2, 3, 4, 5]) {
  for (const flipped of [false, true]) for (const side of [0, 1, 2, 3]) {
    const grid = lot(type, level, flipped, side);
    const e = buildingEntrance(grid, 5, 5)!;
    const model = modelFor(grid[5][5].building, 5, 5)!;
    assert.ok(e?.civic && model && 'portal' in model, type);
    const portal = model.portal as { u: number; v: number; height: number; width: number };
    const actual = [e.u, e.v, e.civic.doorWidth, e.civic.doorHeight];
    assert.ok([portal.u, portal.v, portal.width, portal.height]
      .every((value, i) => Math.abs(actual[i] - value) < 1e-8), model.id);
    assert.ok(Math.abs(Math.cos(e.yaw - side * Math.PI / 2) - 1) < 1e-6);
    assert.equal(e.mirror, flipped ? -1 : 1);
    assert.equal(!!e.forecourt, e.civic.hall === 'classroom' || e.civic.hall === 'clinic');
    const state = { grid } as GameState;
    const step = (front: number) => [Math.sin(e.yaw) * front, Math.cos(e.yaw) * front] as const;
    const [dx, dz] = step(model.size / 2 - e.v + .16);
    const start = startWalk(state, e.threshold.x + dx, e.threshold.z + dz, 0)!;
    const crossed = moveWalk(state, start, ...step(e.v - model.size / 2 - .18));
    assert.ok(crossed.visit?.inside && crossed.visit.open === 1, model.id + ' free walk in');
    const back = moveWalk(state, crossed, dx, dz);
    assert.ok(back.visit === null, model.id + ' free walk out');
    const id = model.id + '/' + e.mirror;
    if (models.has(id)) continue;
    models.add(id);
    const g = cutRooms(bake(model.draw, { open: true, mirrored: flipped }), e, false);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const ray = new THREE.Raycaster();
    // Head, shoulder and knee clearance through the entire approach and lobby.
    for (const offset of [-.018, 0, .018]) for (const h of [.031, .065, .1]) {
      ray.set(new THREE.Vector3(e.u * e.mirror + offset, h, model.size / 2), new THREE.Vector3(0, 0, -1));
      ray.far = model.size / 2 - e.v + e.depth - .025;
      assert.equal(ray.intersectObject(m).length, 0, id + ' path');
    }
    if (e.forecourt) {
      if (type === 'hospital') {
        const bay = e.forecourt.emergency!;
        for (const offset of [-.055, 0, .055]) for (const y of [.034, .065, .117, .154]) {
          ray.set(new THREE.Vector3(bay.x - e.cx + offset, y, model.size / 2), new THREE.Vector3(0, 0, -1));
          ray.far = .30;
          assert.equal(ray.intersectObject(m).length, 0, id + ' emergency bay');
        }
      }
      for (const offset of [-.043, 0, .043]) for (const y of [.034, .065]) {
        ray.set(new THREE.Vector3(e.forecourt.centre.x - e.cx + offset, y, model.size / 2), new THREE.Vector3(0, 0, -1));
        ray.far = .24;
        assert.equal(ray.intersectObject(m).length, 0, id + ' drive');
      }
    }
    let parts = 0;
    drawRoom((x, y, z, w, h, d) => {
      assert.ok(Math.min(w, h, d) > 0 && Number.isFinite(x + y + z));
      if (y + h / 2 > .025 && y - h / 2 < .103 && z + d / 2 > -e.depth + .1)
        assert.ok(Math.abs(x) - w / 2 > .018, id + ' aisle');
      parts++;
    }, { entrance: e, paint: 0, powered: true, proxy: [] });
    assert.ok(parts > 20 && parts <= 192, id + ' room budget');
    drawDoors((x, y, z, w) => assert.ok(Math.abs(x) - w / 2 > .018), e, 1, 0);
    g.dispose();
    m.material.dispose();
  }
}
console.log('✓', types.size, '类公共建筑', models.size / 2, '种外观，四个临街方向、镜像、门洞、停车净空与室内通道');

for (const type of types) {
  const grid = lot(type);
  const entry = buildingEntrance(grid, 5, 5)!;
  const { x, y } = entry.access;
  const index = buildCityIndex({ grid, gridSize: size, version: 1 });
  assert.ok(!index.shops.length, type + ' should not be a shop');
  const purpose = entry.civic!.hall === 'classroom' ? 'school' : type === 'hospital' ? 'medical' :
    entry.civic!.hall === 'service' ? 'work' : 'leisure';
  assert.ok(destinationPool(index, purpose, 'rain').some(s => s.type === type), type);
  const people = [0, 1].map(id => {
    const p = createPedestrian(id, 1, 1, 5, 5, 'commercial', [{ x, y }], 0, 'east');
    p.journey = { journeyId: id, purpose, mode: 'walk', leg: 'outbound', walkTo: 'dest', pocketed: false };
    handleArrivalAtDestination(p, grid, size, 'rain');
    assert.equal(p.state, 'entering_building');
    assert.notEqual(p.activity, 'shopping');
    return p;
  });
  const places = people.map((p, i) => {
    updatePedestrianState(p, 12, 1, grid, size, people);
    assert.equal(p.state, 'inside_building');
    assert.equal(p.visitSlot, i);
    p.activityProgress = .5;
    const pose = interiorPose(p, grid)!;
    assert.ok(pose.inside && !pose.moving);
    if (pose.seated) {
      const seat = civicSeats(entry.civic!)[i];
      assert.ok(Math.abs(pose.x - entry.threshold.x - seat.x) < 1e-6);
      assert.ok(Math.abs(pose.z - entry.threshold.z - seat.z) < 1e-6);
    }
    return pose;
  });
  assert.notDeepEqual([places[0].x, places[0].z], [places[1].x, places[1].z]);
}

function simultaneousArrivals() {
  const { grid, deps, first, runtime } = vehicleVisitFixture('car', .1, 'hospital');
  assert.ok(first.kind === 'car');
  const { destX, destY } = first.entity.driver!;
  const { x, y } = buildingEntrance(grid, destX, destY)!.access;
  deps.carsRef.current = [1, 2].map(id => {
    const car = structuredClone(first.entity);
    Object.assign(car, { id, tileX: x, tileY: y, unloadTimer: .65 });
    Object.assign(car.driver!, { journeyId: id, path: [{ x: x - 1, y }, { x, y }], pathIndex: 1, arrived: true });
    return car;
  });
  const step = () => {
    runtime.tripAccumulator = 0;
    stepCityLife(deps, runtime, .1);
  };
  step();
  const parked = [...runtime.curbs.occupied.values()];
  assert.equal(parked.length, 2);
  assert.equal(parked.filter(p => p.bay?.forecourt).length, 1, '院内满位时另一辆停在路边');
  const lot = parked.find(p => p.bay?.forecourt)!;
  const curb = parked.find(p => !p.bay?.forecourt)!;
  assert.ok(lot.mode === 'car');
  const roads = createRoads(grid, 0);
  const poles: THREE.Vector3[] = [];
  roads.traverse(mesh => {
    if (!(mesh instanceof THREE.InstancedMesh)) return;
    for (const i of streetLights(mesh)?.posts ?? []) {
      poles.push(new THREE.Vector3().fromArray(mesh.instanceMatrix.array, i * 16 + 12));
    }
  });
  assert.ok(poles.length > 0);
  for (const direction of ['north', 'south'] as const) {
    lot.car.direction = direction;
    const road = roadPose(lot.car, grid);
    for (let i = 0; i <= 50; i++) {
      for (const p of [parkedPose(lot, grid, undefined, .46 * i / 50), pullAway(road, lot, i / 50, grid)]) {
        assert.ok(Math.hypot(p.x - curb.bay!.cx, p.z - curb.bay!.cy) > .17, '路边车位不能挡住进出车辆');
        for (const pole of poles) {
          const dx = pole.x - p.x, dz = pole.z - p.z;
          assert.ok(Math.abs(dx * p.dx + dz * p.dz) > .085 || Math.abs(dx * p.dz - dz * p.dx) > .046,
            '车辆转弯时不可撞上路灯');
        }
      }
    }
  }
  disposeGroup(roads);
  grid[destY][destX].building.type = 'grass';
  deps.gridVersionRef.current++;
  step();
  assert.equal(runtime.pending.length, 0);
  assert.equal(runtime.curbs.occupied.size, 0);
  assert.ok(deps.pedestriansRef.current.every(p => p.returningHome && !p.vehicleHandoff));
}

{
  const grid = lot('hospital');
  const index = (version: number) => buildCityIndex({ grid, gridSize: size, version });
  const b = grid[5][5].building;
  b.jobs = 0;
  assert.equal(index(1).hospitals.length, 1);
  b.onFire = true;
  assert.equal(index(2).hospitals.length, 0);
  b.onFire = false;
  for (const cell of grid.flat()) if (cell.building.type === 'road') cell.building.type = 'grass';
  assert.equal(index(3).hospitals.length, 0, '拆路后不能沿旧入口进院');
  for (const row of grid) row[4].building.type = 'road';
  assert.equal(index(4).hospitals[0].door?.x, 4, '重铺后改走临街方向');
}

function roundTrip(type: BuildingType, mode: 'car' | 'bike', expected: string[]) {
  const { first, grid, tick, runtime } = vehicleVisitFixture(mode, .1, type);
  const trip = first.kind === 'car' ? first.entity.driver! : first.entity.journey!;
  const e = buildingEntrance(grid, trip.destX, trip.destY)!;
  const stages = new Set<string>();
  let reached = false, finished = false, collected = false, home = false;
  for (let frame = 0; frame < 5300; frame++) {
    const a = tick();
    if (!a) { finished = true; break; }
    if (a.kind !== 'ped') continue;
    const p = a.entity;
    if (p.returningHome) { home = true; continue; }
    const pose = actorPose(a, grid);
    if (p.state === 'alighting_transit') {
      const vehicle = p.vehicleHandoff!;
      assert.equal(vehicle.mode, mode);
      assert.equal(!!vehicle.bay?.forecourt, mode === 'car');
      if (mode === 'car') {
        const parked = parkedPose(vehicle, grid);
        assert.equal(parked.x, e.forecourt!.centre.x);
        assert.equal(parked.z, e.forecourt!.centre.z);
      }
      reached = true;
    }
    if (pose.interior?.open === 1) stages.add(pose.interior.activity);
    if (p.state === 'inside_building' && !pose.interior?.moving) {
      assert.ok(pose.interior?.inside);
      stages.add(pose.interior.activity);
      assert.ok(!p.requestedSku && !p.receipt);
    }
    if (p.state === 'boarding_transit') collected = true;
  }
  assert.deepEqual([...stages], ['enter', ...expected, 'exit'], type);
  assert.ok(reached && collected && finished && home);
  tick(); // 同步上一帧行人到家后释放的路边车位。
  assert.equal(runtime.pending.length, 0);
  assert.equal(runtime.curbs.occupied.size, 0);
}
const random = Math.random;
try {
  Math.random = () => .96;
  simultaneousArrivals();
  roundTrip('primary_school', 'car', ['study']);
  roundTrip('hospital', 'car', ['register', 'waiting']);
  roundTrip('high_school', 'bike', ['study']);
  Math.random = () => .2;
  roundTrip('hospital', 'car', ['duty']);
} finally {
  Math.random = random;
}
console.log('✓ 上课、门诊登记及候诊、员工到岗，车辆进院、步行、开门、取车与返家');
