import * as THREE from 'three';
import type { RoadDirection } from '@/lib/roadTypes';
import type { Instance } from './landscape';
import { canProceedThroughIntersection, getTrafficLightState, type TrafficLightState } from '../trafficSystem';

export type Signal = {
  x: number; z: number; base: number; dx: number; dz: number; reach: number; phaseDir: RoadDirection;
};
const bulbs = new WeakMap<THREE.Group, { heads: Signal[]; lenses: THREE.InstancedMesh }>();
const on = [0xff291e, 0xffb925, 0x1dfa87].map(hex => new THREE.Color(hex).multiplyScalar(1.5));
const off = new THREE.Color(0x304044);

/** Each housing shares the street furniture batch. All the lenses in a
 * district use just one draw and one colour upload per light change. */
export function addSignals(group: THREE.Group, heads: Signal[], structures: Instance[]) {
  if (!heads.length) return;
  const material = new THREE.MeshBasicMaterial({ toneMapped: false });
  // Only the lit lens needs a larger footprint in the district view. Keep it
  // depth tested, so buildings and the back of the housing still block it.
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      if (max(instanceColor.r, instanceColor.g) > .9) {
        float depth = -(modelViewMatrix * instanceMatrix[3]).z;
        transformed *= clamp(depth * .105, 1., 2.7);
      }
    `);
  };
  const lenses = new THREE.InstancedMesh(new THREE.SphereGeometry(.5, 10, 6), material, heads.length * 3);
  lenses.name = 'Traffic signals';
  const matrix = new THREE.Matrix4();
  const size = new THREE.Vector3(.035, .035, .021);
  for (const [i, { x, z, base, dx, dz, reach }] of heads.entries()) {
    // Keep the entire fixture level on slopes. Local +Z faces the approach,
    // local -X extends from the curb over the incoming lane.
    const yaw = Math.atan2(dx, dz);
    const hx = x - dz * reach, hz = z + dx * reach;
    const y = base + .239;
    structures.push(
      [x, base + .025, z, .03, .05, .03, 0x48545a, yaw],
      [x, base + .135, z, .016, .27, .016, 0x35434b, yaw],
      [x, base + .052, z, .021, .014, .021, 0xffbb39, yaw],
      [(x + hx) / 2, base + .258, (z + hz) / 2, reach, .015, .015, 0x35434b, yaw],
      [hx, y, hz, .055, .134, .036, 0x142127, yaw],
      [hx + dx * .012, y, hz + dz * .012, .062, .14, .006, 0xffbc36, yaw],
    );
    matrix.makeRotationY(yaw).scale(size);
    for (let k = 0; k < 3; k++) {
      matrix.setPosition(hx + dx * .021, y + (1 - k) * .042, hz + dz * .021);
      lenses.setMatrixAt(3 * i + k, matrix);
    }
  }
  bulbs.set(group, { heads, lenses });
  group.add(lenses);
  setPhase(group, getTrafficLightState(0));
}

function setPhase(group: THREE.Group, phase: TrafficLightState) {
  const signals = bulbs.get(group);
  if (!signals) return false;
  const { lenses, heads } = signals;
  for (let i = 0; i < heads.length; i++) {
    const active = !canProceedThroughIntersection(heads[i].phaseDir, phase) ? 0 : phase.startsWith('yellow') ? 1 : 2;
    for (let k = 0; k < 3; k++) lenses.setColorAt(i * 3 + k, k === active ? on[k] : off);
  }
  lenses.instanceColor!.needsUpdate = true;
  return true;
}

export function createSignalController(roads: THREE.Group) {
  let phase: TrafficLightState | undefined;
  return (time: number, rebuilt: boolean) => {
    const next = getTrafficLightState(time);
    if (!rebuilt && next === phase) return false;
    phase = next;
    let changed = false;
    for (const group of roads.children) if (group instanceof THREE.Group && setPhase(group, next)) changed = true;
    return changed;
  };
}
