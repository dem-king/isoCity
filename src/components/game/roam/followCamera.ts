import * as THREE from 'three';
import type { GameState } from '@/types/game';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import type { FollowActor, FollowFrame } from '../follow/targets';
import type { VisitPose } from '../entrances';
import { speedMultiplierFor } from '../speedMultiplier';
import { actorDimensions, actorPose, SEATED_DROP } from './actors3d';
import { cameraFloorLevel } from './camera';
import { villaDriveway } from './buildings';
import { inGarage } from './curbPose';
import { streetLights } from './landscape';
import { CABIN_HEIGHT, elevatorPlan, SHAFT } from './elevator';
import type { createCityLayers } from './cityLayers';

type Grid = GameState['grid'];
type City = ReturnType<typeof createCityLayers>;
type Pose = ReturnType<typeof actorPose>;
const { clamp, lerp, degToRad } = THREE.MathUtils;
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const ground = (grid: Grid, x: number, z: number) => cameraFloorLevel(grid, x, z) * TERRAIN_STEP_3D;

// Lamps are thin enough to pass beside a pedestrian but too close for a
// shoulder camera. Move just the obstructing instances out of the frustum,
// leaving light pools and other lamps in the same batch untouched.
function lampPart(mesh: THREE.InstancedMesh, index: number) {
  if (!mesh.boundingSphere) mesh.computeBoundingSphere();
  const offset = index * 16 + 13;
  const buffer = mesh.instanceMatrix;
  const y = buffer.array[offset];
  return (hide: boolean) => {
    buffer.array[offset] = hide ? -10000 : y;
    buffer.addUpdateRange(offset, 1);
    buffer.needsUpdate = true;
  };
}

function fixture(mesh: THREE.InstancedMesh, point: THREE.Vector3, lamps: NonNullable<ReturnType<typeof streetLights>>, i: number) {
  const pole = lamps.posts[i];
  const parts = [lampPart(mesh, pole), lampPart(mesh, pole + 1), lampPart(lamps.bulbs, i), lampPart(lamps.halos, i)];
  let hidden = false;
  return { point, setHidden(value: boolean) {
    if (value === hidden) return;
    for (const part of parts) part(value);
    hidden = value;
  } };
}

// The buildings are instanced by region. Cache nearby solid parts instead of
// raycasting every instance in the city on every frame. Rebuild on city edits.
function nearbySolids(city: City) {
  const centre = new THREE.Vector3(Infinity, 0, Infinity);
  const boxes: THREE.Box3[] = [];
  const roomParts: THREE.Box3[] = [];
  const decks: THREE.Triangle[] = [];
  const lights: ReturnType<typeof fixture>[] = [];
  const matrix = new THREE.Matrix4(), box = new THREE.Box3();
  const lampPosition = new THREE.Vector3();
  const ray = new THREE.Ray(), hit = new THREE.Vector3();
  const range = 8;
  function instances(node: THREE.Object3D) {
    if (!(node instanceof THREE.InstancedMesh) || node.name === 'lamp' || node.name === 'Street light bulbs' ||
        node.name.startsWith('Doors') || node.name.startsWith('Lift cars')) return;
    if (!node.boundingSphere) node.computeBoundingSphere();
    if (node.boundingSphere!.distanceToPoint(centre) > range) return;
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
    const bounds = node.geometry.boundingBox!;
    // Conservative extents about the local origin, including translated
    // geometry. Project onto X/Z before transforming all eight box corners.
    const ex = Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x));
    const ey = Math.max(Math.abs(bounds.min.y), Math.abs(bounds.max.y));
    const ez = Math.max(Math.abs(bounds.min.z), Math.abs(bounds.max.z));
    const elements = node.instanceMatrix.array;
    const lamps = streetLights(node);
    let lamp = 0;
    for (let i = 0; i < node.count; i++) {
      const j = i * 16;
      // Advance the fixture index even for lamps outside the broad phase.
      if (lamps && i === lamps.posts[lamp]) {
        lampPosition.fromArray(elements, j + 12);
        if (lampPosition.distanceToSquared(centre) < range ** 2) lights.push(fixture(node, lampPosition.clone(), lamps, lamp));
        lamp++;
        i++; // the next instance is the arm
        continue;
      }
      if (Math.abs(elements[j + 12] - centre.x) > range +
          ex * Math.abs(elements[j]) + ey * Math.abs(elements[j + 4]) + ez * Math.abs(elements[j + 8]) ||
          Math.abs(elements[j + 14] - centre.z) > range +
          ex * Math.abs(elements[j + 2]) + ey * Math.abs(elements[j + 6]) + ez * Math.abs(elements[j + 10])) continue;
      node.getMatrixAt(i, matrix);
      box.copy(bounds).applyMatrix4(matrix);
      if (box.distanceToPoint(centre) > range || box.max.y - box.min.y < 0.018) continue;
      if ((node.name === 'Rooms' || node.name === 'Upper rooms') && box.max.y - box.min.y > 0.038) {
        roomParts.push(box.clone().expandByScalar(0.005));
      }
      boxes.push(box.clone().expandByScalar(0.018));
    }
  }
  function restoreLights() {
    for (const lamp of lights) lamp.setHidden(false);
  }
  function hideForegroundLights(eye: THREE.Vector3, target: THREE.Vector3) {
    const dx = eye.x - target.x, dz = eye.z - target.z;
    const lengthSq = Math.max(0.0001, dx * dx + dz * dz);
    for (const lamp of lights) {
      const x = lamp.point.x - target.x, z = lamp.point.z - target.z;
      const t = clamp((x * dx + z * dz) / lengthSq, 0, 1);
      const h = Math.abs(lamp.point.y - lerp(target.y, eye.y, t));
      lamp.setHidden(h < 0.25 && (x - t * dx) ** 2 + (z - t * dz) ** 2 < 0.147 ** 2);
    }
  }
  function refresh(at: THREE.Vector3) {
    if (centre.distanceToSquared(at) < 4) return;
    centre.copy(at);
    restoreLights();
    boxes.length = roomParts.length = decks.length = lights.length = 0;
    city.buildings.traverse(instances);
    // Elevated lanes in landscape.ts are thin, one-sided surfaces. Inspect both
    // faces so a chase camera underneath a bridge cannot pop through its deck.
    const tri = new THREE.Triangle();
    city.roads.traverse(node => {
      if (node instanceof THREE.InstancedMesh) {
        if (node.geometry.type === 'BoxGeometry') instances(node);
        return;
      }
      if (!(node instanceof THREE.Mesh) || node.renderOrder !== 5) return;
      const geometry = node.geometry as THREE.BufferGeometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      if (geometry.boundingSphere!.distanceToPoint(centre) > range) return;
      const index = geometry.index, position = geometry.getAttribute('position');
      if (!index) return;
      for (let i = 0; i < index.count; i += 3) {
        tri.setFromAttributeAndIndices(position, index.getX(i), index.getX(i + 1), index.getX(i + 2));
        if (tri.a.distanceToSquared(centre) < range ** 2) decks.push(tri.clone());
      }
    });
  }
  function limit(at: THREE.Vector3, direction: THREE.Vector3, distance: number) {
    ray.set(at, direction);
    for (const obstacle of boxes) {
      if (ray.intersectBox(obstacle, hit)) distance = Math.min(distance, hit.distanceTo(at) - 0.025);
    }
    for (const { a, b, c } of decks) {
      if (ray.intersectTriangle(a, b, c, false, hit)) distance = Math.min(distance, hit.distanceTo(at) - 0.035);
    }
    return Math.max(0, distance);
  }
  function furniture(at: THREE.Vector3, direction: THREE.Vector3, distance: number) {
    ray.set(at, direction);
    for (const obstacle of roomParts) {
      if (ray.intersectBox(obstacle, hit)) distance = Math.min(distance, hit.distanceTo(at) - 0.008);
    }
    return Math.max(0, distance);
  }
  function enclosed(at: THREE.Vector3) {
    // A station hall or a building entrance can surround the subject itself.
    // Thin trim and furniture must not trigger an exterior cut.
    return boxes.some(b => b.containsPoint(at) && b.max.y - b.min.y > 0.16 &&
      b.max.x - b.min.x > 0.22 && b.max.z - b.min.z > 0.22);
  }
  function rooftop(at: THREE.Vector3) {
    let y = at.y;
    for (const { min, max } of boxes) {
      if (min.x <= at.x && max.x >= at.x && min.z <= at.z && max.z >= at.z) y = Math.max(y, max.y);
    }
    return y;
  }
  return { refresh, limit, furniture, enclosed, rooftop, hideForegroundLights, restoreLights, invalidate() { centre.x = Infinity; } };
}

function belowGround(actor: FollowActor, pose: Pose, grid: Grid) {
  if (actor.kind === 'train' && actor.entity.type === 'metro') return true;
  // Switch before reaching the opaque portal, and wait until the entire
  // vehicle is clear. Tunnels in this view have portals but no interior.
  const { x, z, dx, dz } = pose;
  for (const d of [0, 0.29, -0.29]) {
    if (grid[Math.round(z + dz * d)]?.[Math.round(x + dx * d)]?.terrainSpan === 'tunnel') return true;
  }
  return pose.lift + 0.04 < ground(grid, x, z);
}

// 原楼体批次的包围盒并不包含门洞。室内用门所在的局部坐标系限制镜头伸展。
function roomLimit(visit: VisitPose, at: THREE.Vector3, arm: THREE.Vector3, distance: number) {
  const room = visit.entrance;
  const { threshold, yaw, width, depth } = room;
  const x = at.x - threshold.x, z = at.z - threshold.z;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const clip = (origin: number, along: number, low: number, high: number) => {
    if (along > 1e-5) distance = Math.min(distance, (high - origin) / along);
    if (along < -1e-5) distance = Math.min(distance, (low - origin) / along);
  };
  const lateral = c * x - s * z, forward = s * x + c * z + room.v;
  const along = s * arm.x + c * arm.z;
  const plan = elevatorPlan(room);
  if (visit.elevator && forward < SHAFT.front) {
    clip(lateral, c * arm.x - s * arm.z, -.08, .08);
    clip(forward, along, SHAFT.back + .032, SHAFT.front - .024);
    clip(at.y - visit.lift, arm.y, .02, CABIN_HEIGHT - .014);
  } else {
    clip(lateral, c * arm.x - s * arm.z, -width / 2 + 0.024, width / 2 - 0.024);
    clip(forward, along, room.v - depth + .024, room.v - .021);
    clip(at.y - threshold.lift, arm.y, .021, plan && room.floor ? plan.floorHeight - .032 : .16);
    if (plan && along < 0 && forward > SHAFT.front) {
      const gap = (SHAFT.front + .02 - forward) / along;
      if (Math.abs(lateral + gap * (c * arm.x - s * arm.z)) < SHAFT.halfWidth) distance = Math.min(distance, gap);
    }
  }
  return Math.max(0, distance);
}

function gaze(visit?: VisitPose) {
  if (visit?.elevator && !visit.moving) return -.12;
  if (!visit || visit.moving) return 0.046;
  switch (visit.activity) {
    case 'study':
    case 'read': return .36;
    case 'work': return visit.entrance.bay ? .38 : .49;
    case 'dine': return .68;
    case 'checkout': return .78;
    case 'queue': return 0.23;
    case 'browse': return 0.26;
    default: return 0.046;
  }
}

export function createFollowCamera(camera: THREE.PerspectiveCamera, city: City, reduced: boolean) {
  const obstacles = nearbySolids(city);
  const anchor = new THREE.Vector3(), arm = new THREE.Vector3();
  const focus = new THREE.Vector3(), eyeTarget = new THREE.Vector3();
  let active = false;
  let mode: FollowFrame['mode'] | null = null;
  let heading = 0, yaw = 0, pitch = 0, radius = 0, time = 0;
  let pan = 0, tilt = 0, zoom = 1;
  let surface = false;
  let visit: VisitPose | undefined;
  function reset() {
    pan = tilt = time = 0;
    zoom = 1;
  }
  function adjust(x: number, y: number, dolly: number) {
    pan = turn(pan + x);
    tilt = clamp(tilt + y, -1.15, 1.15);
    zoom = clamp(zoom * Math.exp(dolly), mode === 'eyes' ? 0.65 : 0.45, mode === 'eyes' ? 1.35 : 4);
  }
  function move(actor: FollowActor, view: FollowFrame['mode'], grid: Grid, roadNet: GameState['roadNet'],
                dt: number, speed: number) {
    const pose = actorPose(actor, grid, roadNet);
    const transfer = actor.kind === 'ambulance' && (actor.entity.state === 'responding' ||
      actor.entity.state === 'treating' || (actor.entity.state === 'admitting' && !!pose.interior));
    const { height, length, eye } = actorDimensions(transfer ? 'ped' : actor.kind);
    const { x, z, dx, dz, lift, slope, interior } = pose;
    visit = interior;
    const seated = pose.play?.action === 'swim' ? .071 : interior?.seated || pose.play?.seated ? SEATED_DROP : 0;
    const door = interior?.entrance.floor ? undefined : interior?.entrance.threshold;
    const gapToDoor = door ? Math.hypot(x - door.x, z - door.z) : Infinity;
    const inRoom = interior?.inside;
    // When backing into a garage, the chase camera reaches the overhead
    // door before the car. Retract before the roll-up panels cross the lens.
    const car = actor.kind === 'car' ? actor.entity : actor.kind === 'ped' &&
      actor.entity.state === 'alighting_transit' && actor.entity.vehicleHandoff?.mode === 'car' &&
      inGarage(actor.entity.vehicleHandoff) ? actor.entity.vehicleHandoff.car : undefined;
    let garageLimit = Infinity;
    if (car?.driver?.villaType && car.parking && car.parking.phase !== 'toLot') {
      const bay = villaDriveway(grid, car.driver.homeX, car.driver.homeY);
      garageLimit = Math.max(0, (x - bay.x) * bay.dx + (z - bay.z) * bay.dz - .17);
    }
    const close = inRoom || gapToDoor < 0.2 || garageLimit < .2;
    focus.set(x, lift + 0.006 + eye - seated, z);
    obstacles.refresh(focus);
    // 别墅前院和塔楼雨棚也在整栋模型的包围盒里。通往真实入口的步道始终在地面。
    // The open driveway lies inside the school's or clinic's bounding box.
    // Once the car has joined traffic, normal tunnel detection resumes.
    const parking = actor.kind === 'car' ? actor.entity.departingFrom :
      actor.kind === 'ped' ? actor.entity.vehicleHandoff : undefined;
    const onDriveway = !parking?.revoked && parking?.bay?.forecourt;
    const atHospital = actor.kind === 'ambulance' && (actor.entity.state === 'admitting' ||
      (actor.entity.rescue && actor.entity.rescue.elapsed < actor.entity.rescue.departureSeconds));
    const underground = !interior && !pose.play && !onDriveway && !atHospital &&
      (belowGround(actor, pose, grid) || obstacles.enclosed(focus));
    const newShot = !active || Math.hypot(anchor.x - x, anchor.z - z) > 2;
    if (view !== mode || newShot) reset();
    mode = view;
    active = true;
    if (speed && !reduced) time += dt;
    // Keep damping independent of frame rate. A time-lapse needs quicker
    // steering, but the operator's orbit and the automatic dolly stay real-time.
    const blend = (rate: number) => reduced || newShot ? 1 : 1 - Math.exp(-dt * rate);
    const pace = Math.sqrt(Math.max(1, speedMultiplierFor(speed)));
    const eyes = view === 'eyes' && !underground;
    // Slow the automatic steering on a sharp corner without constraining a
    // deliberate mouse or touch turn. Cut directly only on a new shot.
    const steering = turn(Math.atan2(dx, dz) - heading) * blend(10 * pace);
    const maxTurn = dt * (3.4 + 1.8 * pace);
    heading += eyes && !reduced && !newShot ? clamp(steering, -maxTurn, maxTurn) : steering;
    const auto = view === 'auto' && !underground && !close;
    const sweep = auto ? 1.23 * Math.sin(time * 0.29) : 0;
    const rise = auto ? 0.5 - 0.5 * Math.cos(time * 0.45) : 0;
    const shoulder = actor.kind === 'ambulance' && !eyes && !auto ? (transfer ? .38 : .51) : 0;
    yaw += turn(heading + pan + sweep + shoulder - yaw) * blend(19);
    const pedestrian = actor.kind === 'ped' || actor.kind === 'bike' || transfer;
    const basePitch = underground ? 1.14 : transfer ? (eyes ? .45 : inRoom ? .57 : .49) :
      eyes || garageLimit < .09 ? gaze(interior) : close ? 0.44 : (pedestrian ? 0.32 : 0.36) + 0.51 * rise;
    const nextPitch = clamp(basePitch + tilt - Math.atan(slope) * (underground ? 0 : eyes ? 0.9 : 0.5),
      underground ? 0.78 : eyes ? -1.1 : 0.15, 1.42);
    pitch = underground && !surface ? nextPitch : lerp(pitch, nextPitch, blend(10));

    // Limit lag at high speed, especially near intersections where the lane
    // offset can jump and the subject would otherwise run out of frame.
    if (!eyes && garageLimit > .09) focus.y = lift + 0.006 + height * (inRoom ? 0.76 : 0.58) - seated;
    // The stretcher, rails and attendants fill the centre of the frame.
    // Keep a retracted lens above their heads all the way through the door.
    if (transfer && !eyes) {
      const doorLift = 1 - clamp((gapToDoor - .06) / .12, 0, 1);
      focus.y = lift + .073 + .031 * doorLift;
    }
    // The eye position is magnified by the near-field perspective. Two
    // short filters soften uneven samples and lateral steps at a turn.
    if (eyes && !surface && !newShot) {
      const k = blend(32 + 14 * (pace - 1));
      eyeTarget.lerp(focus, k);
      anchor.lerp(eyeTarget, k);
    } else {
      eyeTarget.copy(focus);
      anchor.lerp(focus, blend(31 * pace));
    }
    const gap = anchor.distanceTo(focus);
    const maxLag = close ? 0.017 : eyes ? (pedestrian ? 0.055 : 0.115) : Math.max(0.025, length * 0.28);
    if (gap > maxLag) anchor.lerp(focus, 1 - maxLag / gap);
    // The camera is attached to the car, not suspended from the last floor.
    // With damping here the floor would pass the lens during fast forwarding.
    if (interior?.elevator || pose.play?.action === 'lift') anchor.y = eyeTarget.y = focus.y;
    if (eyes && pose.play?.action === 'ride') anchor.copy(focus);
    if (underground) {
      anchor.y = Math.max(obstacles.rooftop(focus), ground(grid, x, z)) + 0.06;
    } else if (!close) {
      anchor.y = Math.max(anchor.y, ground(grid, anchor.x, anchor.z) + 0.027);
    }
    const distance = inRoom ? clamp((transfer ? .23 : .15) * zoom, .08, .24) :
      transfer ? clamp(.38 * zoom, .19, 1.5) :
      actor.kind === 'ambulance' && !auto ? clamp(.76 * zoom, .3, 3) :
      clamp((0.55 + length * 2.45) * zoom * (auto ? 1.18 + rise * 1.4 : 1), 0.24, 5);
    const goal = underground ? clamp(3.6 * zoom, 2.4, 5) : eyes ? 0 : distance;
    radius = underground && !surface ? goal : lerp(radius, goal, blend(7));
    surface = underground;
    arm.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    // 在门槛前收回镜头，进屋后重新伸展。第一人称始终停留在同一个人的眼睛位置。
    const facingDoor = door && (door.x - x) * arm.x + (door.z - z) * arm.z > 0;
    if (close && (!transfer || inRoom || facingDoor)) radius = Math.min(radius, Math.max(0, gapToDoor - 0.023));
    radius = Math.min(radius, garageLimit);
    if (inRoom) {
      radius = roomLimit(interior, anchor, arm, radius);
      if (radius > 0.001) radius = obstacles.furniture(anchor, arm, radius);
    } else if (radius > 0.001) {
      // Retract on contact immediately. The damped radius above extends the
      // boom again gradually once the corner of the building is cleared.
      radius = obstacles.limit(anchor, arm, radius);
      for (let d = 0.06; d < radius; d += 0.06) {
        const px = anchor.x + d * arm.x, pz = anchor.z + d * arm.z;
        if (anchor.y + d * arm.y < ground(grid, px, pz) + 0.026) {
          radius = Math.max(0, d - 0.06);
          break;
        }
      }
    }
    camera.position.copy(anchor).addScaledVector(arm, radius);
    obstacles.hideForegroundLights(camera.position, anchor);
    // Keep the horizon level and leave room for the bottom trip panel.
    const framing = underground ? 0 : Math.min(radius * 0.28, pedestrian ? 0.018 : 0.052);
    camera.rotation.set(framing - pitch, yaw + Math.PI, 0, 'YXZ');
    const fov = lerp(camera.fov, eyes ? 64 * zoom : 46, blend(9));
    const near = close ? 0.004 : 0.009;
    if (camera.near !== near || Math.abs(camera.fov - fov) > 0.001) {
      camera.near = near;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    // A close first-person camera must not see the inside of its own model.
    return !underground && radius < Math.max(length, height) * 0.68;
  }
  return {
    move, adjust, reset, anchor, invalidate: obstacles.invalidate,
    get active() { return active; },
    get visit() { return visit; },
    get underground() { return surface; },
    get azimuth() { return turn(yaw + Math.PI); },
    stop() {
      obstacles.restoreLights();
      active = false;
      visit = undefined;
      surface = false;
      mode = null;
    },
  };
}

export function bindFollowInput(canvas: HTMLCanvasElement, follow: ReturnType<typeof createFollowCamera>) {
  const touches = new Map<number, THREE.Vector2>();
  function down(e: PointerEvent) {
    if (!follow.active) return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, new THREE.Vector2(e.clientX, e.clientY));
  }
  function move(e: PointerEvent) {
    const prev = touches.get(e.pointerId);
    if (!prev || !follow.active) return;
    const x = e.clientX, y = e.clientY;
    if (touches.size === 1) {
      const rate = degToRad(205) / Math.max(canvas.clientHeight, 1);
      follow.adjust((prev.x - x) * rate, (y - prev.y) * rate, 0);
    } else if (touches.size === 2) {
      const other = Array.from(touches.values()).find(p => p !== prev)!;
      const ratio = Math.max(10, prev.distanceTo(other)) / Math.max(10, Math.hypot(x - other.x, y - other.y));
      follow.adjust(0, 0, Math.log(ratio));
    }
    prev.set(x, y);
  }
  const up = (e: PointerEvent) => { touches.delete(e.pointerId); };
  function wheel(e: WheelEvent) {
    if (!follow.active) return;
    e.preventDefault();
    follow.adjust(0, 0, clamp(e.deltaY * (e.deltaMode ? 0.04 : 0.0015), -0.4, 0.4));
  }
  function context(e: Event) { if (follow.active) e.preventDefault(); }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('contextmenu', context);
  canvas.addEventListener('wheel', wheel, { passive: false });
  return () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('lostpointercapture', up);
    canvas.removeEventListener('contextmenu', context);
    canvas.removeEventListener('wheel', wheel);
  };
}
