import { cabinPlan } from '../../../airframes';
import * as THREE from 'three';
import type { GameState } from '@/types/game';
import type { FollowActor } from '../../../follow/targets';
import { forEachParkedPublicCar } from '../../../parkingVisual';
import { createActors3D, trafficPose } from '../../actors3d';
import { bake } from '../../realisticAssets/geometry';
import { createRealisticMaterial } from '../../realisticAssets/material';
import { parkedCar } from './driving';
import type { Excursion } from './destinations';
import { basement, platform, flightCabin, metroDoors, metroShell } from './rooms';
import { metroPose, metroTrip, stationTrain } from './transfers';
import { space } from './space';

type RoomActor = Parameters<ReturnType<typeof createActors3D>['roomActors']>[0][number];
type CarPosition = NonNullable<ReturnType<typeof stationTrain>>;

export function roomContents(room: Excursion, state: GameState, actors: FollowActor[], items: RoomActor[]) {
  const { grid, roadNet } = state;
  const { x, y, type } = room;
  items.length = 0;
  let train: CarPosition | undefined;
  if (type === 'parking_underground') {
    const key = x + ',' + y;
    forEachParkedPublicCar(grid, (a, b) => a === x && b === y, (a, b, index, paint) => {
      const pose = parkedCar(grid, a, b, index);
      if (pose) items.push({ pose, paint, parked: true });
    });
    for (const a of actors) {
      if (a.kind !== 'car' || a.entity.parking?.lotKey !== key || a.entity.parking.phase === 'toLot') continue;
      const pose = trafficPose(a.entity, grid, roadNet);
      if (pose.lift < room.root.y + .234) items.push({ pose, paint: a.entity.color });
    }
  } else if (type === 'subway_station') {
    const site = space(grid, x, y, 1);
    for (const a of actors) {
      if (a.kind === 'train') {
        const pos = stationTrain(a.entity, x, y);
        if (pos && (!train || Math.abs(pos.offset) < Math.abs(train.offset))) train = pos;
      }
      if (a.kind !== 'ped') continue;
      const p = a.entity, leg = metroTrip(p, grid);
      if (!leg || leg.x !== x || leg.y !== y || leg.t < 0) continue;
      const pose = metroPose(site, p, leg.t, leg.leaving);
      const moving = leg.t !== 1;
      items.push({
        person: p, pose: {
          ...pose, lift: pose.lift - .006, play: {
            action: moving ? 'walk' : 'watch', moving, seated: false, clock: p.activityAnimTimer / 4,
            cycle: 0, reach: 0, target: 0
          }
        }
      });
    }
  } else if (type === 'airport') {
    room.plane?.passengers?.forEach((person, i) => {
      // Riders and camera share the fuselage frame, including pitch.
      const plan=cabinPlan(room.plane?.planeType);
      const col=i%2===0?plan.seats[0]:plan.seats[plan.seats.length-1];
      const row=Math.floor(Math.floor(i/2)*plan.rows/Math.min(9, plan.rows));
      items.push({
        person, pose: {
          x: col/20, z: (row-(plan.rows-1)/2)*plan.pitch/20, lift: -.006, dx: 0, dz: -1, slope: 0,
          play: { action: 'rest', moving: false, seated: true, clock: 0, cycle: 0, reach: 0, target: 0 }
        }
      });
    });
  }
  return train;
}

function assemble(type: Exclude<Excursion['type'], 'lighthouse'>, mirrored: boolean, variant?:ReturnType<typeof cabinPlan>['key']) {
  const scene = new THREE.Scene(), group = new THREE.Group(), traffic = createActors3D();
  const brightness = { value: .42 };
  const mat = createRealisticMaterial(brightness);
  const geometry = bake(type === 'airport' ? flightCabin(variant) : type === 'subway_station' ? platform : basement, { mirrored });
  const shell = new THREE.Mesh(geometry, mat);
  const ambient = new THREE.HemisphereLight(0xe4f6ff, 0xd7e2ea, 2.14);
  const key = new THREE.DirectionalLight(0xffeed3, 1.98);
  key.position.set(-2, 4, 2);
  group.add(shell);
  scene.add(group, ambient, key);
  const inFlight = type === 'airport';
  if (inFlight) group.add(traffic.group);
  else {
    scene.background = new THREE.Color(0x10232e);
    scene.add(traffic.group);
  }
  let coachCount=6;
  const coach = type === 'subway_station' ? new THREE.Mesh(bake(metroShell(coachCount)), mat) : undefined;
  let leaf = coach && bake(metroDoors(coachCount));
  if (coach && leaf) {
    coach.add(new THREE.Mesh(leaf, mat), new THREE.Mesh(leaf, mat));
    group.add(coach);
  }
  const eye = new THREE.Vector3();
  const items: RoomActor[] = [];
  return {
    type, scene, mirrored, variant,
    update(room: Excursion, state: GameState, actors: FollowActor[], camera: THREE.Camera, night: number) {
      group.position.copy(room.root);
      group.quaternion.copy(room.rotation);
      group.scale.x = mirrored ? 1 : room.mirror;
      if (inFlight) {
        brightness.value = .19 + .36 * night;
        ambient.intensity = 2.21 - night * 1.11;
        key.intensity = 1.56 - night * 1.02;
        eye.set(room.u / 20, .082, room.v / 20);
      } else eye.copy(camera.position);
      const train = roomContents(room, state, actors, items);
      traffic.roomActors(items, eye);
      if (coach) {
        coach.visible = !!train;
        if (train) {
          if(coachCount!==train.count){
            coachCount=train.count;
            coach.geometry.dispose();leaf?.dispose();
            coach.geometry=bake(metroShell(coachCount));
            leaf=bake(metroDoors(coachCount));
            for(const door of coach.children) if(door instanceof THREE.Mesh) door.geometry=leaf;
          }
          coach.position.set(train.offset / 20, 0, -8.19 / 20);
          const slide = (.375 + .77 * train.open) / 20;
          coach.children[0].position.x = -slide;
          coach.children[1].position.x = slide;
        }
      }
    },
    dispose() {
      geometry.dispose();
      coach?.geometry.dispose();
      leaf?.dispose();
      mat.dispose();
      traffic.group.traverse(node => {
        if (!(node instanceof THREE.InstancedMesh)) return;
        node.dispose();
        node.geometry.dispose();
        for (const m of Array.isArray(node.material) ? node.material : [node.material]) m.dispose();
      });
      scene.clear();
    }
  };
}

// Never allocate a room per city lot. The gallery is on the world mesh.
// Below ground, avoid drawing the entire city. In flight, preserve the city
// colour buffer through the windows and start a fresh depth buffer for trim.
export function createRoomScene() {
  let active: ReturnType<typeof assemble> | undefined;
  function dispose() {
    active?.dispose();
    active = undefined;
  }
  function sync(room: Excursion | undefined) {
    const type = room?.type;
    // Bake reflected lettering once so the B1 marker is readable on either
    // frontage. Door motion on the train stays in its own local frame.
    const mirrored = room?.type === 'parking_underground' && room.mirror < 0;
    const variant=type==='airport'?cabinPlan(room?.plane?.planeType).key:undefined;
    if (active && (active.type !== type || active.mirrored !== mirrored || active.variant!==variant)) dispose();
    if (type && type !== 'lighthouse') active ??= assemble(type, mirrored,variant);
    return active;
  }
  function render(renderer: THREE.WebGLRenderer, camera: THREE.Camera, room: Excursion, state: GameState, actors: FollowActor[], night: number) {
    const layer = sync(room);
    if (!layer) return;
    layer.update(room, state, actors, camera, night);
    const auto = renderer.autoClear;
    try {
      if (room.type === 'airport') {
        renderer.autoClear = false;
        renderer.clearDepth();
      }
      renderer.render(layer.scene, camera);
    } finally { renderer.autoClear = auto; }
  }
  return { sync, render, dispose };
}
