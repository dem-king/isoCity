import * as THREE from 'three';
import type { GameState } from '@/types/game';
import type { Pt } from '@/games/isocity/roadNet';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import type { Airplane } from '../types';
import { anchorRoom, approachDestination, board, destinationHint, disembark, moveInRoom,
  roomEye, roomPrompt, type Excursion } from './assetPacks/transport/destinations';
import { cameraFloorLevel } from './camera';
import { createManualLift, liftDisplay } from './manualLift';
import { moveWalk, startWalk, type WalkPosition } from './walkSurface';

export type CameraMode = 'build' | 'fly' | 'walk';
export type Motion = { forward: number; right: number; up: number; fast: boolean };
const { clamp, lerp, smoothstep, degToRad } = THREE.MathUtils;
const pitchLimit = degToRad(88);
const ground = (state: GameState, x: number, z: number) =>
  cameraFloorLevel(state.grid, x, z) * TERRAIN_STEP_3D;

/** Free views share the renderer, never the orbit pivot. Keep a single bookmark
 * across fly ↔ walk, including the lens, so a return doesn't depend on yaw. */
export function createFreeCamera(camera: THREE.PerspectiveCamera, target: THREE.Vector3, reduced: boolean) {
  const pose = () => ({
    position: camera.position.clone(), rotation: camera.quaternion.clone(),
    target: target.clone(), fov: camera.fov, near: camera.near,
  });
  let bookmark: ReturnType<typeof pose> | null = null;
  let transition: ReturnType<typeof pose> | null = null;
  let elapsed = 0, returning = false;
  let mode: CameraMode = 'build';
  let yaw = 0, pitch = 0;
  const eye = new THREE.Vector3(), ahead = new THREE.Vector3();
  let walker: WalkPosition | null = null;
  const lift = createManualLift();
  let room: Excursion | undefined, requested = false;
  let prompt: ReturnType<typeof destinationHint>;
  function clearRoom() {
    room = prompt = undefined;
    requested = false;
  }
  function returnToGate(state: GameState) {
    if (!room) return;
    const { x, y } = room;
    const gate = disembark(state.grid, room);
    clearRoom();
    walker = gate?.at ?? startWalk(state, x, y);
    if (!walker) return finish();
    if (gate) yaw = gate.yaw + Math.PI;
    pitch = -.045;
    eye.copy(walker);
    camera.position.copy(eye);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  function lens(fov: number, near: number) {
    if (camera.fov === fov && camera.near === near) return;
    camera.fov = fov;
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  function constrainFlight(state: GameState) {
    const edge = state.grid.length - 1;
    eye.x = clamp(eye.x, 0, edge);
    eye.z = clamp(eye.z, 0, edge);
    // Sample the land mesh, never the topmost road. A raised deck must leave
    // the space below it accessible, even alongside the slope of a ramp.
    eye.y = clamp(eye.y, ground(state, eye.x, eye.z) + .035, Math.max(100, edge * 1.7 + 4));
  }
  function enter(next: Exclude<CameraMode, 'build'>, state: GameState, tile?: Pt) {
    if (mode === next && !returning) return true;
    if (room) returnToGate(state);
    clearRoom();
    const fromAir = mode === 'fly' && !returning;
    const start = fromAir ? eye : tile ? { x: tile.x, z: tile.y } : target;
    const gate = next === 'walk' && !fromAir && tile ? approachDestination(state.grid, tile.x, tile.y) : undefined;
    const landing = next === 'walk' ? gate?.at ?? startWalk(state, start.x, start.z, fromAir ? eye.y : undefined) : null;
    if (next === 'walk' && !landing) return false;
    transition = pose();
    bookmark ??= transition;
    elapsed = 0;
    returning = false;
    const angles = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    yaw = angles.y;
    pitch = angles.x;
    if (landing) {
      eye.copy(landing);
      if (gate) yaw = gate.yaw;
      else if (landing.visit) yaw = landing.visit.entrance.yaw;
      pitch = -.045;
    } else {
      eye.copy(camera.position);
      // Take off at the threshold instead of starting inside a sealed roof.
      if (walker?.visit?.inside) {
        const { outside } = walker.visit.entrance;
        eye.set(outside.x, walker.y, outside.z);
      }
      constrainFlight(state);
    }
    lift.reset();
    walker = landing;
    mode = next;
    return true;
  }
  function finish() {
    if (!bookmark) return;
    camera.position.copy(bookmark.position);
    camera.quaternion.copy(bookmark.rotation);
    target.copy(bookmark.target);
    lens(bookmark.fov, bookmark.near);
    transition = bookmark = null;
    lift.reset();
    clearRoom();
    walker = null;
    mode = 'build';
    returning = false;
  }
  function leave(immediate = false) {
    if (!bookmark) return;
    if (reduced || immediate || room) return finish();
    clearRoom();
    if (returning) return;
    transition = pose();
    returning = true;
    elapsed = 0;
  }
  function look(horizontal: number, vertical: number) {
    if (returning || !bookmark) return;
    yaw -= horizontal;
    pitch = clamp(pitch - vertical, -pitchLimit, pitchLimit);
  }
  function step(state: GameState, motion: Motion, dt: number, planes: readonly Airplane[]) {
    if (requested && room) return returnToGate(state);
    if (requested && walker) {
      room = board(state.grid, walker);
      if (room) {
        yaw = room.type === 'parking_underground' || room.type === 'lighthouse' ? Math.PI : 0;
        pitch = room.type === 'subway_station' ? -.29 : -.11;
        transition = null;
      }
    }
    requested = false;
    const { forward, right, fast, up } = motion;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const seconds = dt / Math.max(1, Math.hypot(forward, right));
    if (room) {
      if (!anchorRoom(state.grid, room, planes)) return returnToGate(state);
      const d = seconds * (room.type === 'lighthouse' || room.type === 'airport' ? 1.65 : 3.2) * (fast ? 1.85 : 1);
      moveInRoom(room, (right * c - forward * s) * d, (-right * s - forward * c) * d);
      roomEye(room, eye);
      prompt = roomPrompt(room, state);
      return;
    }
    prompt = undefined;
    if (walker) {
      const ride = lift.step(state, dt);
      if (ride?.visit) {
        walker = ride;
        eye.copy(ride);
        const turn = Math.atan2(-ride.visit.dx, -ride.visit.dz) - yaw;
        const alpha = 1 - Math.exp(-dt * 10);
        yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * alpha;
        pitch += (-.045 - pitch) * alpha;
        return;
      }
      const d = seconds * (walker.visit ? .17 : .35) * (fast ? 2.4 : 1);
      walker = moveWalk(state, walker, (right * c - forward * s) * d, (-right * s - forward * c) * d);
      eye.copy(walker);
      prompt = destinationHint(state.grid, walker);
    } else {
      const altitude = eye.y - ground(state, eye.x, eye.z);
      const speed = clamp(.85 + altitude * 1.25, .85, 22) * (fast ? 3.5 : 1);
      const along = forward * Math.cos(pitch);
      eye.x += (right * c - along * s) * seconds * speed;
      eye.z -= (right * s + along * c) * seconds * speed;
      eye.y += (forward * Math.sin(pitch) * seconds + up * dt) * speed;
      constrainFlight(state);
    }
  }
  function update(state: GameState, motion: Motion, dt: number, planes: readonly Airplane[] = []) {
    if (!bookmark) return;
    if (!returning) step(state, motion, dt, planes);
    if (!bookmark) return;
    elapsed += dt;
    const t = !transition || reduced ? 1 : smoothstep(elapsed, 0, returning ? .42 : .38);
    if (returning && t === 1) return finish();
    if (returning) {
      camera.position.copy(bookmark.position);
      target.copy(bookmark.target);
      camera.quaternion.copy(bookmark.rotation);
    } else {
      camera.position.copy(eye);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      if (room) camera.quaternion.premultiply(room.rotation);
      // Used for lighting and the minimap only. Looking up can't move the eye.
      target.set(eye.x, ground(state, eye.x, eye.z), eye.z);
    }
    const fov = returning ? bookmark.fov : 67;
    if (transition && t < 1) {
      const from = transition;
      // Move over the street before descending, lift away before returning.
      const planar = returning ? t * t : 1 - (1 - t) ** 2;
      camera.position.lerp(from.position, 1 - planar);
      camera.position.y = lerp(from.position.y, returning ? bookmark.position.y : eye.y,
        returning ? 1 - (1 - t) ** 2 : t * t);
      camera.position.y = Math.max(camera.position.y, ground(state, camera.position.x, camera.position.z) + .035);
      target.lerp(from.target, 1 - t);
      camera.quaternion.slerp(from.rotation, 1 - t);
    } else {
      transition = null;
    }
    // At altitude the street-level near plane cannot resolve the water
    // surface from the lake bed. Keep the close lens inside rooms and cabins.
    const height = mode === 'fly' ? camera.position.y - target.y : 0;
    lens(transition ? lerp(transition.fov, fov, t) : fov, .004 + Math.max(0, height - 12) * .022);
  }
  return {
    enter, leave, look, update,
    destination: () => returning ? undefined : prompt,
    useDestination: () => { if (!returning && prompt?.action) requested = true; },
    get room() { return room; },
    liftPanel: () => returning ? null : liftDisplay(walker?.visit),
    callLift: (to: number) => !returning && lift.call(walker, to),
    get active() { return mode !== 'build'; },
    get mode() { return mode; },
    get visit() { return walker?.visit; },
    get azimuth() {
      camera.getWorldDirection(ahead);
      return Math.atan2(-ahead.x, -ahead.z);
    },
  };
}
