import { siteTile } from '@/games/isocity/freeBuildings';
import { cabinPlan } from '../../../airframes';
import { parcels } from '@/games/isocity/types/sports';
import * as THREE from 'three';
import type { GameState, Tile } from '@/types/game';
import { AIRPLANE_MIN_POPULATION } from '../../../constants';
import type { Airplane } from '../../../types';
import { createBuildingOriginFinder } from '../../../buildingHelpers';
import { buildingLot, roadsideLotAt } from '../../../roadsideLots';
import { airplanePose } from '../../airWater3d';
import type { WalkPosition } from '../../walkSurface';
import { space, type Waypoint } from './space';
import { localFloor } from './walking';
import { basementLevel } from './driving';

const gates = {
  parking_underground: { size: 2, start: [-8.5, 6], door: [-8.5, -.8], label: '乘电梯到 B1', hint: '直行到电梯门前', back: '乘电梯回地面' },
  subway_station: { size: 1, start: [0, 7.6], door: [0, -4.7], label: '下到地铁站厅', hint: '沿台阶下行', back: '返回地铁口' },
  airport: { size: parcels.airport, start: [0, 4], door: [0, -14], label: '登机', hint: '直行到值机柜台', back: '返回航站楼' },
  lighthouse: { size: 1, start: [0, 5.3], door: [0, 1], label: '沿爬梯登塔', hint: '走进塔底', back: '沿爬梯下塔' },
} as const;
type Kind = keyof typeof gates;
type Gate = { type: Kind; x: number; y: number };
export type Excursion = Gate & {
  u: number; v: number; level: number; mirror: number;
  root: THREE.Vector3; rotation: THREE.Quaternion;
  plane?: Airplane;
};
export type DestinationPrompt = { info: string; action?: string };
const basis = new THREE.Euler();
const stallX = [-8.75, -3.05, 2.65, 8.35];
const ticketGates = [1.01, 3.03, 5.05, 6.99];

function locate(grid: Tile[][], col: number, row: number): Gate | undefined {
  const tile = siteTile(grid, col, row);
  if (!tile) return;
  if (tile.building.type === 'empty') {
    const lot = createBuildingOriginFinder(grid, grid.length)(col, row);
    if (!lot) return;
    col = lot.originX; row = lot.originY;
  }
  const b = siteTile(grid, col, row)!.building;
  if (b.abandoned || (b.constructionProgress ?? 100) < 100 || !Object.hasOwn(gates, b.type)) return;
  return { type: b.type as Kind, x: col, y: row };
}

function threshold(grid: Tile[][], gate: Gate, approaching: boolean) {
  const { type, x, y } = gate;
  const { size, start, door } = gates[type];
  const [u, v] = approaching ? start : door;
  const h = localFloor(type, u, v, 0)!;
  const pos = space(grid, x, y, size).world([u, v, h]);
  return { at: { x: pos.x, y: pos.lift + .082, z: pos.z, visit: null }, yaw: Math.atan2(-pos.dx, -pos.dz) };
}

export function approachDestination(grid: Tile[][], col: number, row: number) {
  const gate = locate(grid, col, row);
  if (gate) return threshold(grid, gate, true);
}

function atDestination(grid: Tile[][], walker: WalkPosition) {
  if (walker.visit) return;
  const lot = roadsideLotAt(grid, walker.x, walker.z);
  const gate = locate(grid, lot?.x ?? Math.round(walker.x), lot?.y ?? Math.round(walker.z));
  if (!gate || !lot && buildingLot(grid, gate.x, gate.y)) return;
  const { x, y, type } = gate;
  const [u, v, h] = space(grid, x, y, gates[type].size).local(walker.x, walker.z, walker.y - .082);
  if (Math.abs(h - (localFloor(type, u, v, 0) ?? Infinity)) > .2) return;
  const ready = type === 'parking_underground' ? Math.abs(u + 8.5) < 2.6 && v < 1.6 :
    type === 'subway_station' ? v < -2.4 : type === 'airport' ? v < -11 && Math.abs(u) < 8.4 : Math.hypot(u, v) < 2.8;
  return { gate, ready };
}

export function destinationHint(grid: Tile[][], walker: WalkPosition): DestinationPrompt | undefined {
  const candidate = atDestination(grid, walker);
  if (!candidate) return;
  const { type } = candidate.gate;
  const g = gates[type];
  return {
    info: candidate.ready && type === 'airport' ? '无离港航班时可在地面候机' : g.hint,
    action: candidate.ready ? g.label : undefined
  };
}

export function board(grid: Tile[][], walker: WalkPosition) {
  const candidate = atDestination(grid, walker);
  if (!candidate?.ready) return;
  const gate = candidate.gate;
  const positions: Record<Kind, Waypoint> = {
    parking_underground: [-8.5, -.9, 0], subway_station: [0, 12.7, 2.4],
    lighthouse: [0, 2.56, 0], airport: [0, cabinPlan().front, 0],
  };
  const [u, v, level] = positions[gate.type];
  const room: Excursion = { ...gate, u, v, level, mirror: 1, root: new THREE.Vector3(), rotation: new THREE.Quaternion() };
  return room;
}

export function disembark(grid: Tile[][], room: Excursion) {
  if (locate(grid, room.x, room.y)?.type === room.type) return threshold(grid, room, false);
}

const phases = { taxiing: '登机中', taking_off: '起飞', flying: '巡航', landing: '进近' };
export function roomPrompt(room: Excursion, state: GameState): DestinationPrompt {
  const plane = room.plane;
  let info: string;
  if (room.type === 'airport') {
    if (state.speed === 0) info = '航班已暂停 · 仍可参观';
    else if (plane) info = plane.planeType.toUpperCase() + ' · ' + phases[plane.state];
    else if (state.stats?.population < AIRPLANE_MIN_POPULATION) info = '地面客舱 · 人口满 ' + AIRPLANE_MIN_POPULATION + ' 开航';
    else info = '地面客舱 · 等候离港航班';
  } else if (room.type === 'lighthouse') info = '灯室与环廊';
  else if (room.type === 'parking_underground') info = 'B1 · 沿斑马线前往车位';
  else info = room.v > 4 ? '站厅 · 沿台阶穿过闸机' : '站台 · 请勿跨越黄线';
  return { info, action: gates[room.type].back };
}

// Positions are kept in the same model coordinates as the room builders.
// Never infer a different floor from the terrain directly over a basement.
export function roomFloor(type: Kind, x: number, z: number, variant?:Airplane['planeType']): number | null {
  const u = Math.abs(x);
  switch (type) {
    case 'lighthouse': {
      const r = Math.hypot(x, z);
      return r >= 1.27 && r <= 2.79 ? 0 : null;
    }
    case 'airport': {
      const p=cabinPlan(variant);
      if(Math.abs(z)>p.length/2-.43 || u>p.width/2-.31) return null;
      return Math.abs(z)>=p.front-.12||p.aisles.some(a=>Math.abs(x-a)<.32)?0:null;
    }
    case 'parking_underground':
      if (u > 18.91 || z > 19.11 || z < -10.1) return null;
      if (x > -13.1 && x < -3.86 && z < -1.38 && z > -10.6) return null;
      if (x > 1.8 && x < 11.63 && z < 4.2 && z > -10.23) return null;
      // Keep the entire swept lane and the reserved stalls clear at all times.
      if (x > 10.9 && z < 11.3 || z > 3.64 && z < 11.35 && x > -12.5) return null;
      if (z > 14.83 && z < 16.25 && x > -12.03 && x < 11.63) return null;
      if (z >= 11.35 && z < 17.16 && stallX.some(a => Math.abs(x - a) < 1.76)) return null;
      return 0;
    case 'subway_station':
      if (z > 13.53 || z < -5.34 || u > 59.4) return null;
      if (z >= 6.8) return u < 2.53 ? .2 * Math.min(12, Math.ceil((z - 6.8) / .43)) : null;
      if (z > 2.76 && u > 6.63) return null;
      if (z > 3.02 && z < 5.24 && ticketGates.some(x => Math.abs(u - x) < .59)) return null;
      if ([8,20,28,36,44,52].some(a=>Math.abs(u-a)<.86) && Math.abs(z)<.86 || u > 10.1 && z > 1.69) return null;
      if (u > 2.51 && z > 6.35 || u > 4 && z > 5.46) return null;
      return 0;
  }
}

export function moveInRoom(room: Excursion, dx: number, dz: number) {
  const n = Math.ceil(Math.hypot(dx, dz) / .085);
  function tryStep(x: number, z: number) {
    const level = roomFloor(room.type, x, z,room.plane?.planeType);
    if (level === null) return false;
    room.u = x; room.v = z; room.level = level;
    return true;
  }
  for (let i = 0; i < n; i++) {
    const x = room.u + dx * room.mirror / n, z = room.v + dz / n;
    if (!tryStep(x, z) && !tryStep(x, room.v)) tryStep(room.u, z);
  }
}

// A waiting guest binds once, to a departure at this airport, never to an
// aircraft already in flight. If the fleet drops the flight, return to its desk.
export function anchorRoom(grid: Tile[][], room: Excursion, planes: readonly Airplane[]) {
  const { x, y, type } = room;
  if (locate(grid, x, y)?.type !== type) return false;
  if (type === 'airport') {
    room.mirror = 1;
    if (room.plane && !planes.includes(room.plane)) return false;
    const waiting=!room.plane;
    room.plane ??= planes.find(a => a.airportX === x && a.airportY === y && a.state === 'taxiing');
    if (room.plane) {
      const plan=cabinPlan(room.plane.planeType);
      if(waiting){room.v=plan.front;room.u=plan.aisles[0];}
      const p = airplanePose(room.plane, grid);
      room.rotation.setFromEuler(basis.set(p.pitch, p.yaw - Math.PI / 2, 0, 'YXZ'));
      room.root.set(0,plan.key==="g650"?-.046:-.055,0).applyQuaternion(room.rotation);
      room.root.x += p.x; room.root.y += p.y; room.root.z += p.z;
      return true;
    }
  }
  const site = space(grid, x, y, gates[type].size);
  if (type !== 'airport') room.mirror = site.m;
  const h = type === 'parking_underground' ? basementLevel : type === 'subway_station' ? -8 : type === 'airport' ? 1.48 : 20.645;
  const pos = site.world([0, type === 'airport' ? -77 : 0, h]);
  room.root.set(pos.x, pos.lift, pos.z);
  room.rotation.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, type === 'airport' ? -Math.PI / 2 : Math.atan2(-pos.dx, -pos.dz));
  return true;
}

export function roomEye(room: Excursion, eye: THREE.Vector3) {
  return eye.set(room.mirror * room.u / 20, (room.level + 1.64) / 20, room.v / 20).applyQuaternion(room.rotation).add(room.root);
}
