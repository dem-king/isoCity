import * as THREE from 'three';
import type { Tile } from '@/types/game';
import type { Boat, Bus, Car } from '@/components/game/types';
import type { FollowActor } from '@/components/game/follow/targets';
import { createPedestrian, handleArrivalAtDestination } from '@/components/game/pedestrianSystem';
import { createActors3D } from '@/components/game/roam/actors3d';
import { createAirWater3D } from '@/components/game/roam/airWater3d';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';
import { modelFor, deckModel, modelYaw } from '@/components/game/roam/modelRegistry';
import { cruisePlan, sail } from '@/components/game/roam/assetPacks/transport/cruise';
import { enterDepot, advanceDepot } from '@/components/game/roam/assetPacks/transport/depot';

const width = 720, height = 432;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width, height);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const sheet = document.createElement('canvas');
sheet.width = width * 2 + 36; sheet.height = 3 * (height + 50) + 12;
const ctx = sheet.getContext('2d')!;
ctx.fillStyle = '#182a32';
ctx.fillRect(0, 0, sheet.width, sheet.height);
const x = 8, y = 9, n = 18;
const grid = Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, i) => ({
  x: i, y: j, building: { type: 'grass', constructionProgress: 100, powered: true, level: 1 }
}))) as Tile[][];
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc5d8e2);
const sun = new THREE.DirectionalLight(0xffefd7, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(1024);
sun.shadow.normalBias = .001;
sun.shadow.bias = -.0002;
Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .01, far: 16 });
sun.shadow.camera.updateProjectionMatrix();
const hemi = new THREE.HemisphereLight(0xe4f0ff, 0xded7c7, 1.9);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshStandardMaterial({ color: 0xc2ccbd }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
const camera = new THREE.PerspectiveCamera(42, width / height, .005, 60);
const actors = createActors3D(), ships = createAirWater3D();
scene.add(floor, sun, sun.target, hemi, actors.group, ships.group);
const night = { value: 0 }, material = createRealisticMaterial(night);
const shots = [
  ['bus_terminal', '公交回库', [.54, .41, 1.42], [-.18, .16, -.02]],
  ['parking_garage', '车辆沿右侧坡道爬升', [1.92, .91, .98], [.69, .34, .02]],
  ['grass', '高架站乘客沿外梯上行', [.44, .57, 1.42], [0, .32, .28]],
  ['subway_station', '穿过绿灯地铁口', [.19, .67, .91], [0, .09, .04]],
  ['marina_docks_small', '游船离泊', [1.52, .62, -1.34], [.54, .03, -.52]],
  ['airport', '航站楼大厅入口', [.062, .129, .19], [0, .128, -.49]],
] as const;
for (const [i, [type, caption, eye, target]] of shots.entries()) {
  for (const row of grid) for (const t of row) { t.building.type = 'grass'; t.elevated = undefined; }
  const tile = grid[y][x];
  tile.building.type = type;
  if (type === 'grass') tile.elevated = { type: 'station', axis: 'ns' };
  const deck = deckModel(tile);
  const design = deck?.design ?? modelFor(tile.building, x, y)!;
  const { size } = design;
  const cx = x + (size - 1) / 2, cz = y + (size - 1) / 2;
  for (let j = 0; j < size; j++) grid[y + size][x + j].building.type = 'road';
  const marina = type === 'marina_docks_small';
  if (marina) for (let j = 0; j < y; j++) for (const t of grid[j]) t.building.type = 'water';
  const geometry = bake(design.draw, { lod: 'near', open: true, mirrored: false });
  geometry.setAttribute('electric', new THREE.InstancedBufferAttribute(new Float32Array([1]), 1));
  const mesh = new THREE.InstancedMesh(geometry, material, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(deck?.yaw ?? modelYaw(grid, x, y, size, size)).setPosition(cx, 0, cz));
  mesh.castShadow = mesh.receiveShadow = true;
  floor.material.color.setHex(marina ? 0x378193 : 0xc6cdc4);
  floor.position.y = marina ? -.055 : -.001;
  scene.add(mesh);
  const people: FollowActor[] = [];
  const hulls: Boat[] = [];
  function person(id: number, t: number) {
    const p = createPedestrian(id, 3, 3, x, y, 'park', [{ x, y: y + size }], 0, 'south');
    p.tileX = x; p.tileY = y + size; p.progress = 0; p.activityAnimTimer = 2 + t;
    p.shirtColor = ['#ca3b2b', '#ebb54a', '#28aabd'][id % 3]; p.hasHat = p.hasDog = false;
    if (deck || type === 'subway_station') {
      p.journey = { journeyId: id, mode: deck ? 'rail' : 'metro', walkTo: 'station', purpose: 'leisure', leg: 'outbound', boardX: x, boardY: y };
      p.state = 'waiting_transit'; p.accessTime = t * (deck ? 7 : 5);
    } else {
      handleArrivalAtDestination(p, grid, n);
      p.activityProgress = t * .32;
    }
    people.push({ kind: 'ped', id, entity: p });
    return p;
  }
  if (type === 'bus_terminal') {
    const fleet: Bus[] = [];
    for (const id of [1, 2, 3]) {
      const b = {
        id, tileX: x, tileY: y + 2, direction: 'north', path: [{ x, y: y + 2 }, { x: x - 1, y: y + 2 }],
        color: ['#e9b847', '#1c82c1', '#b93e37'][id - 1]
      } as Bus;
      enterDepot(b, fleet, { x, y });
      advanceDepot(b, [2.23, 1.58, 2.77][id - 1]); fleet.push(b);
      people.push({ kind: 'bus', id, entity: b });
    }
    person(7, .71);
  } else if (type === 'parking_garage') {
    for (const [id, t] of [1, .73].entries()) {
      const car = {
        id, tileX: x, tileY: y + 2, direction: 'south', progress: 0, color: id ? '#d34829' : '#2773ad',
        parking: { lotKey: x + ',' + y, slot: 0, phase: 'parking', progress: t }
      } as Car;
      people.push({ kind: 'car', id, entity: car });
    }
  } else if (marina) {
    const p = person(31, 1);
    const boat = {
      id: 13, originX: x, originY: y, color: '#c7683a', sizeVariant: 1,
      cruise: cruisePlan(grid, x, y, p.id)
    } as unknown as Boat;
    sail(boat, grid, p, 4.76);
    hulls.push(boat);
    person(24, .81);
  } else {
    person(8, deck ? .51 : .69); person(21, deck ? 1 : .91);
    if (type === 'airport') person(12, .81);
  }
  sun.position.set(cx - 3, 5, cz + 3);
  sun.target.position.set(cx, 0, cz);
  camera.position.set(cx + eye[0], eye[1], cz + eye[2]);
  camera.lookAt(cx + target[0], target[1], cz + target[2]);
  camera.updateMatrixWorld();
  actors.update(people, grid, undefined, 0, null, camera.position, camera);
  ships.update({
    boatsRef: { current: hulls }, airplanesRef: { current: [] }, seaplanesRef: { current: [] },
    helicoptersRef: { current: [] }, bargesRef: { current: [] }
  }, grid, camera);
  renderer.render(scene, camera);
  const sx = 12 + (i % 2) * (width + 12), sy = 12 + Math.floor(i / 2) * (height + 50);
  ctx.drawImage(renderer.domElement, sx, sy);
  ctx.fillStyle = '#e6ece8';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('0' + (i + 1) + '   ' + caption, sx + 8, sy + height + 29);
  ctx.fillStyle = '#94c9cc';
  ctx.font = '15px monospace';
  ctx.fillText(design.id, sx + width - 310, sy + height + 28);
  scene.remove(mesh);
  geometry.dispose(); mesh.dispose();
}
const result = document.createElement('output');
result.textContent = sheet.toDataURL('image/png').split(',')[1];
document.body.replaceChildren(result);
