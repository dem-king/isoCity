import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getShopInventory, stockRatio } from '@/games/isocity/inventory';
import type { GameState } from '@/types/game';
import type { Pt } from '@/games/isocity/roadNet';
import { actorDimensions, actorPose, createActors3D } from './actors3d';
import { bindFollowInput, createFollowCamera } from './followCamera';
import { createRoomScene } from './assetPacks/transport/roomScene';
import { createFreeCamera, type CameraMode } from './freeCamera';
import { bindFreeInput, cameraInputBlocked, type LookState } from './freeInput';
import { followResolution, followSeconds } from '../follow/motion';
import { selectable, type ActorKey, type FollowFrame } from '../follow/targets';
import { getDarkness } from '../lightingSystem';
import { createConstructionClock } from './construction';
import { aerialRadius, cameraFloorLevel, cameraRange, focusLevel, type RoamCamera } from './camera';
import { createCityLayers, disposeGroup } from './cityLayers';
import { roadsideLotAt } from '../roadsideLots';
import { treeTileAt } from './vegetation';
import { createSignalController } from './signals';
import { createAtmosphere } from './atmosphere';
import { createWeatherFrame, type WeatherInput } from './weatherFrame';
import { createWeatherSurfaces } from './weatherSurfaces';
import { createWeatherShelter } from './weatherShelter';
import { createPrecipitation3D } from './precipitation3d';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { createEditorLayer, type EditorPreview } from './editorLayer';
import { createAirWater3D, type AirWaterFleet } from './airWater3d';
import { visitPhase } from '../cityLife/visit';
import type { VisitPose } from '../entrances';
import type { OverlayMode } from '../types';
import type { DistrictMap } from '../districtMap';
import { citizenRoadHeight, type CitizenTarget } from '../citizenMap';
import { DECK_HEIGHT } from './interchange';

export type Snapshot = {
  state: GameState;
  overlay: OverlayMode;
  districts?: DistrictMap | null;
  hour: number;
  trafficTime?: number;
  weather?: WeatherInput;
};
export type CameraFootprint = { center: { gridX: number; gridY: number }; corners: { gridX: number; gridY: number }[]; angle: number };
type Preset = 'skyline' | 'district' | 'aerial' | 'build';
export type Scene = ReturnType<typeof createScene>;
const { clamp, lerp, degToRad } = THREE.MathUtils;

export { trafficPose } from './actors3d';

type City = ReturnType<typeof createCityLayers>;
type VisibleActors = ReturnType<typeof createActors3D>['visibleActors'];

/** 仅点击时求交，取真实可见的地形、水面、路桥或屋顶，排除光晕和远景装饰。 */
function cityTargets(city: City) {
  const targets: THREE.Object3D[] = [city.buildings];
  city.terrain.traverse(node => {
    if (node.name === 'City ground' || node.name === 'City water') targets.push(node);
  });
  city.roads.traverse(node => {
    if (node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh)) targets.push(node);
  });
  return targets;
}

export function pickCityTile(ray: THREE.Raycaster, city: City) {
  const hit = ray.intersectObjects(cityTargets(city), true)[0];
  if (!hit) return null;
  const tree = treeTileAt(hit, city.grid);
  if (tree) return tree;
  const { point } = hit;
  const lot = roadsideLotAt(city.grid, point.x, point.z);
  if (lot) return { x: lot.x, y: lot.y };
  const x = Math.round(point.x), y = Math.round(point.z);
  return city.grid[y]?.[x] ? { x, y } : null;
}

// Pick from the poses of the last rendered frame, including train carriages.
// Moving array indices and parked cars are never treated as actor identifiers.
export function pickVisibleActor(
  camera: THREE.PerspectiveCamera, city: City, visible: VisibleActors, size: { width: number; height: number },
  x: number, y: number, tolerance: number,
): ActorKey | null {
  if (!size.width || !size.height || !visible.length) return null;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(x / size.width * 2 - 1, 1 - y / size.height * 2), camera);
  const local = new THREE.Ray(), matrix = new THREE.Matrix4(), inverse = new THREE.Matrix4();
  const box = new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5));
  const centre = new THREE.Vector3(), projected = new THREE.Vector3(), hit = new THREE.Vector3();
  const candidates: { key: ActorKey; position: THREE.Vector3; gap: number; distance: number }[] = [];
  for (const { actor, pose } of visible) {
    if (!selectable(actor)) continue;
    const { length, width, height } = actorDimensions(actor.kind);
    const { x: px, z, lift, dx, dz, slope } = pose;
    const c = 1 / Math.hypot(1, slope), s = slope * c;
    centre.set(px, lift + 0.006 + height / 2, z);
    projected.copy(centre).project(camera);
    if (projected.z < -1 || projected.z > 1) continue;
    const distance = centre.distanceTo(camera.position);
    const scale = size.height * camera.projectionMatrix.elements[5] / (2 * distance);
    const gap = Math.hypot((projected.x + 1) * size.width / 2 - x, (1 - projected.y) * size.height / 2 - y);
    if (gap > tolerance + scale * Math.hypot(length, height, width)) continue;
    matrix.set(
      dx * c * length, -dx * s * height, -dz * width, px,
      s * length, c * height, 0, centre.y,
      dz * c * length, -dz * s * height, dx * width, z,
      0, 0, 0, 1,
    );
    const direct = local.copy(ray.ray).applyMatrix4(inverse.copy(matrix).invert()).intersectBox(box, hit);
    if (!direct && gap > tolerance + scale * width / 2) continue;
    const position = direct ? hit.clone().applyMatrix4(matrix) : centre.clone();
    candidates.push({ key: { kind: actor.kind, id: actor.id }, position, gap: direct ? 0 : gap,
      distance: camera.position.distanceTo(position) });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.gap - b.gap || a.distance - b.distance);
  const targets = cityTargets(city);
  for (const { key, position, distance } of candidates.slice(0, 4)) {
    // Test the actual line of sight to the candidate even on a near miss.
    ray.set(camera.position, position.sub(camera.position).normalize());
    ray.far = distance - 0.003;
    if (!ray.intersectObjects(targets, true).length) return key;
  }
  return null;
}

export function createScene(
  canvas: HTMLCanvasElement, initial: RoamCamera, getSnapshot: () => Snapshot,
  mobile: boolean, onFailure: () => void, getFrame: () => FollowFrame,
  fleet: AirWaterFleet, onView: (view: CameraFootprint) => void,
  onIndoors?: (inside: boolean) => void,
  onMode?: (mode: CameraMode) => void, onLook?: (state: LookState) => void,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  const nativeRatio = Math.min(window.devicePixelRatio || 1, mobile ? 1.4 : 1.75);
  const resolution = followResolution(nativeRatio);
  renderer.setPixelRatio(nativeRatio);
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const atmosphere = createAtmosphere(scene, mobile);
  const climate = createWeatherFrame();
  const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 650);

  const traffic = createActors3D();
  const airWater = createAirWater3D();
  scene.add(traffic.group, airWater.group);
  // Show the projected position while a mountain or a subway hides the target.
  const locator = new THREE.Mesh(
    new THREE.RingGeometry(0.097, 0.127, 40),
    new THREE.MeshBasicMaterial({ color: 0x5fffe3, depthTest: false, depthWrite: false, transparent: true }),
  );
  locator.rotation.x = -Math.PI / 2;
  locator.renderOrder = 20;
  locator.visible = false;
  scene.add(locator);
  const controls = new OrbitControls(camera, canvas);
  const home = new THREE.Vector3(initial.x, focusLevel(getSnapshot().state.grid, initial.x, initial.y) * TERRAIN_STEP_3D, initial.y);
  const startAngle = Math.PI / 4 + initial.rotation * Math.PI / 2;
  const startRadius = clamp((mobile ? 16 : 24) / initial.zoom, 9, 70);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  controls.enableDamping = !reducedMotion.matches;
  controls.dampingFactor = 0.145;
  controls.screenSpacePanning = false;
  controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
  controls.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
  controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
  controls.touches.ONE = THREE.TOUCH.PAN;
  controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
  controls.minPolarAngle = degToRad(7);
  controls.maxPolarAngle = degToRad(80);
  controls.minDistance = 1.1;
  function updateRange(n: number) {
    const range = cameraRange(n, camera.aspect);
    controls.maxDistance = range.maxDistance;
    camera.far = range.far;
    camera.updateProjectionMatrix();
  }
  updateRange(getSnapshot().state.grid.length);
  controls.zoomToCursor = true;
  controls.rotateSpeed = 0.65;
  controls.target.copy(home);
  camera.position.setFromSphericalCoords(startRadius, degToRad(58), startAngle).add(home);
  controls.update();

  const city = createCityLayers();
  const cityView = { camera, focus: controls.target, mobile };
  const surfaces = createWeatherSurfaces(city, atmosphere.noiseMap);
  const shelter = createWeatherShelter(scene, city.buildings, city.roads, mobile);
  const precipitation = createPrecipitation3D(scene, mobile, shelter.uniforms);
  const signals = createSignalController(city.roads);
  scene.add(city.terrain, city.roads, city.buildings);
  const editor = createEditorLayer(scene, city);
  const follow = createFollowCamera(camera, city, !controls.enableDamping);
  const unbindFollow = bindFollowInput(canvas, follow);
  const roomScene = createRoomScene();
  const free = createFreeCamera(camera, controls.target, !controls.enableDamping);
  const input = bindFreeInput(canvas, free, () => setCameraMode('build'), state => onLook?.(state));

  let dirty = true;
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    camera.aspect = w / h;
    updateRange(getSnapshot().state.grid.length);
    renderer.setSize(w, h, false);
    dirty = true;
  });
  resize.observe(canvas);
  controls.addEventListener('change', () => { dirty = true; });
  let flight: { from: THREE.Spherical; to: THREE.Spherical; begin: number; centerFrom?: THREE.Vector3 } | null = null;
  controls.addEventListener('start', () => { flight = null; });
  const visitors: VisitPose[] = [];
  let indoors: boolean | undefined;
  const held = new Set<string>();
  const azimuth = () => free.active ? free.azimuth : follow.active ? follow.azimuth : controls.getAzimuthalAngle();
  function flushOrbit() {
    // Drain accumulated pan/rotation before handing the lens to another mode.
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damping;
  }
  function resumeBuild() {
    controls.enabled = true;
    held.clear();
    input.pause();
    onMode?.('build');
    dirty = true;
  }
  function setCameraMode(next: CameraMode, options: { immediate?: boolean; tile?: Pt } = {}) {
    if (next === 'build') {
      if (!free.active) return true;
      input.pause();
      free.leave(options.immediate);
      if (!free.active) resumeBuild();
      return true;
    }
    if (follow.active) releaseCamera(performance.now());
    if (!free.active) flushOrbit();
    if (!free.enter(next, getSnapshot().state, options.tile)) return false;
    flight = null;
    held.clear();
    controls.enabled = false;
    input.pause();
    onLook?.('drag');
    onMode?.(next);
    dirty = true;
    return true;
  }
  function reset() {
    if (free.active) return;
    roadFocus = undefined;
    if (follow.active) follow.reset();
    else {
      controls.target.copy(home);
      camera.position.setFromSphericalCoords(startRadius, degToRad(58), startAngle).add(home);
      camera.lookAt(home);
      dirty = true;
    }
    flight = null;
  }
  const keyName = (e: KeyboardEvent) => e.key === '+' ? '=' : e.key === '_' ? '-' : e.key.toLowerCase();
  const onKey = (e: KeyboardEvent) => {
    if (free.active || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
        cameraInputBlocked(e.target)) return;
    const k = keyName(e);
    if ((k === 'home' || k.startsWith('arrow')) && (e.target as Element)?.closest?.('[data-city-ui="tile-info-panel"]')) return;
    if (k === 'home') reset();
    else if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','q','e','=','-'].includes(k)) {
      if (!e.repeat) held.add(k);
      flight = null;
    } else return;
    e.preventDefault();
  };
  const keyUp = (e: KeyboardEvent) => held.delete(keyName(e));
  const blur = () => held.clear();
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', blur);
  canvas.addEventListener('webglcontextlost', onFailure);

  const direction = new THREE.Vector3();
  const displacement = new THREE.Vector3();
  const orbit = new THREE.Spherical();
  let roadFocus: CitizenTarget | undefined;
  function pivotHeight(grid: GameState['grid'], x: number, z: number) {
    let lift = 0;
    if (roadFocus) {
      // Retain the requested deck while orbiting. Ease back down when panning away.
      const d = Math.hypot(x - roadFocus.x, z - roadFocus.y);
      if (d >= 3) roadFocus = undefined;
      else lift = citizenRoadHeight(roadFocus, grid) * DECK_HEIGHT * (1 - THREE.MathUtils.smoothstep(d, .1, 3));
    }
    return focusLevel(grid, x, z) * TERRAIN_STEP_3D + lift;
  }
  function releaseCamera(time: number) {
    if (!follow.active) return;
    const theta = follow.azimuth;
    const distance = Math.max(0.3, controls.getDistance());
    const from = new THREE.Spherical(distance, Math.acos(clamp(
      (camera.position.y - controls.target.y) / distance, 0.12, 0.99)), theta);
    flight = { from, to: new THREE.Spherical(6, degToRad(49), theta), begin: time };
    follow.stop();
    controls.enabled = true;
    held.clear();
    dirty = true;
  }
  function move(time: number, dt: number, grid: GameState['grid']) {
    releaseCamera(time);
    controls.minDistance = flight && flight.from.radius < 1.1 ? 0.2 : 1.1;
    // At city scale, a longer near distance keeps paving and runways distinct
    // from the ground in the depth buffer. Street-level lenses stay unchanged.
    const near = .1 + Math.max(0, controls.getDistance() - 28) * .065;
    if (Math.abs(camera.near - near) > 1e-5 || camera.fov !== 43) {
      const t = controls.enableDamping && flight ? THREE.MathUtils.smoothstep(time - flight.begin, 0, 720) : 1;
      camera.near = camera.near < .1 && t < 1 ? lerp(.009, .1, t) : near;
      camera.fov = lerp(camera.fov, 43, t);
      camera.updateProjectionMatrix();
      dirty = true;
    }
    if (flight) {
      const t = controls.enableDamping ? THREE.MathUtils.smoothstep(time - flight.begin, 0, 720) : 1;
      const { from, to, centerFrom } = flight;
      if (centerFrom) {
        const mid = (grid.length - 1) / 2;
        controls.target.x = lerp(centerFrom.x, mid, t);
        controls.target.z = lerp(centerFrom.z, mid, t);
      }
      camera.position.setFromSphericalCoords(lerp(from.radius, to.radius, t), lerp(from.phi, to.phi, t), lerp(from.theta, to.theta, t)).add(controls.target);
      if (t >= 1) flight = null;
    }
    if (held.size) {
      const key = (a: string, b = a) => Number(held.has(a) || held.has(b));
      const x = key('d','arrowright') - key('a','arrowleft');
      const z = key('s','arrowdown') - key('w','arrowup');
      orbit.setFromVector3(direction.subVectors(camera.position, controls.target));
      orbit.theta += (key('e') - key('q')) * dt * 1.38;
      orbit.radius *= Math.exp((key('-') - key('=')) * dt);
      const c = Math.cos(orbit.theta), s = Math.sin(orbit.theta);
      displacement.set(c*x + s*z, 0, c*z - s*x).multiplyScalar(dt * orbit.radius * 0.53);
      controls.target.add(displacement);
      camera.position.setFromSpherical(orbit).add(controls.target);
    }
    controls.update(dt);
    // Keep the pivot inside the city, without changing the lens or tilt at an edge.
    const target = controls.target;
    const x = clamp(target.x, 0, grid.length - 1), z = clamp(target.z, 0, grid.length - 1);
    displacement.set(x - target.x, pivotHeight(grid, x, z) - target.y, z - target.z);
    target.add(displacement);
    camera.position.add(displacement);
    // 贴近山坡环绕时，镜头下方地面可能比观察目标高。
    const floor = cameraFloorLevel(grid, camera.position.x, camera.position.z) * TERRAIN_STEP_3D + 0.24;
    if (camera.position.y < floor) {
      camera.position.y = floor;
      camera.lookAt(target);
      dirty = true;
    }
  }

  const lastPosition = new THREE.Vector3(), lastRotation = new THREE.Quaternion();
  let lastNight = -1;
  let hadTraffic = false;
  let wasFalling = false;
  let lastSky = 0;
  let lastFrame = 0, frameId = 0;
  const construction = createConstructionClock();
  let lastSiteShadow = 0, pendingSiteShadow = false;
  let previous: Snapshot | undefined;
  let preview: EditorPreview | null = null;
  let previewDirty = false, previewPixel = 0;
  const ray = new THREE.Raycaster(), cursor = new THREE.Vector2();
  const reportedCamera = new THREE.Matrix4().multiplyScalar(0);
  const reportedProjection = new THREE.Matrix4();
  let reportedAt = -Infinity;
  // Intersect the actual frustum with the plane at the camera target. Oblique
  // views near the horizon are clipped to a finite distance on the minimap.
  function reportCamera(time: number) {
    if (time - reportedAt < 90 || (camera.matrixWorld.equals(reportedCamera) && camera.projectionMatrix.equals(reportedProjection))) return;
    reportedAt = time;
    reportedCamera.copy(camera.matrixWorld);
    reportedProjection.copy(camera.projectionMatrix);
    const angle = azimuth();
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => {
      ray.setFromCamera(cursor.set(x, y), camera);
      const dir = ray.ray.direction;
      const t = clamp((controls.target.y - camera.position.y) / Math.min(-.001, dir.y), .01, city.grid.length * 3);
      return { gridX: camera.position.x + t * dir.x + .5, gridY: camera.position.z + t * dir.z + .5 };
    });
    onView({ corners, center: { gridX: controls.target.x + .5, gridY: controls.target.z + .5 }, angle: angle * 180 / Math.PI - 45 });
  }
  function render(time: number) {
    const snapshot = getSnapshot();
    const { state, overlay, districts, hour } = snapshot;
    const { grid, roadNet, speed } = state;
    const night = getDarkness(hour);
    const elapsed = time - lastFrame;
    const dt = followSeconds(elapsed);
    lastFrame = time;
    const weatherTime = climate.frame.time;
    if (climate.update(snapshot.weather, night, dt, reducedMotion.matches, speed === 0)) dirty = true;
    const weather = climate.frame;
    const { actors, subject: tracked, mode } = getFrame();
    const subject = free.active ? null : tracked;
    const ratio = resolution(elapsed / 1000, speed > 0 || !!snapshot.weather?.preview);
    if (ratio !== renderer.getPixelRatio()) {
      renderer.setPixelRatio(ratio);
      dirty = true;
    }
    // On large maps the camera also controls which regions are resident.
    if (grid !== city.grid || roadNet !== city.roadNet) {
      if (city.grid.length && city.grid.length !== grid.length) {
        setCameraMode('build', { immediate: true });
        const shift = (grid.length - city.grid.length) / 2;
        displacement.set(shift, 0, shift);
        controls.target.add(displacement);
        camera.position.add(displacement);
        home.add(displacement);
        flight = null;
        updateRange(grid.length);
      }
      dirty = true;
    }
    const rebuilt = city.sync(grid, night, roadNet, cityView);
    if (rebuilt) {
      renderer.shadowMap.needsUpdate = true;
      follow.invalidate();
      if (preview) previewDirty = true;
      dirty = true;
    }
    if (signals(snapshot.trafficTime ?? 0, rebuilt)) dirty = true;
    if (previous?.state !== state || previous.overlay !== overlay || previous.districts !== districts) {
      editor.overlay(overlay, state);
      editor.district(districts, state);
      previous = snapshot;
      dirty = true;
    }
    let hidden = null;
    const previousFov = camera.fov;
    const exploring = free.active;
    if (exploring) {
      free.update(state, input.motion(), dt, fleet.airplanesRef.current);
      if (!free.active) resumeBuild();
    } else if (subject) {
      if (!follow.active) {
        flushOrbit();
        controls.enabled = false;
        flight = null;
        held.clear();
        dirty = true;
      }
      if (held.size) {
        const pressed = (...keys: string[]) => Number(keys.some(k => held.has(k)));
        follow.adjust((pressed('q', 'a', 'arrowleft') - pressed('e', 'd', 'arrowright')) * dt * 1.65,
          (pressed('s', 'arrowdown') - pressed('w', 'arrowup')) * dt, (pressed('-') - pressed('=')) * dt);
      }
      if (follow.move(subject, mode, grid, roadNet, dt, speed)) hidden = subject;
      controls.target.copy(follow.anchor);
    } else {
      move(time, dt, grid);
    }
    if (exploring || subject) {
      if (previousFov !== camera.fov || lastPosition.distanceToSquared(camera.position) > 1e-12 ||
          lastRotation.angleTo(camera.quaternion) > 1e-6) dirty = true;
      lastPosition.copy(camera.position);
      lastRotation.copy(camera.quaternion);
    }
    // The lens stays above ground when tracking a subway train.
    const room = free.room;
    roomScene.sync(room);
    const inside = room && room.type !== 'lighthouse' ? true : !!(free.visit ?? follow.visit)?.inside;
    if (indoors !== inside) {
      indoors = inside;
      onIndoors?.(indoors);
    }
    if (room && (room.type === 'parking_underground' || room.type === 'subway_station')) {
      if (dirty || speed) {
        camera.updateMatrixWorld();
        roomScene.render(renderer, camera, room, state, actors, night);
        dirty = false;
      }
      reportCamera(time);
      frameId = requestAnimationFrame(animate);
      return;
    }
    locator.visible = follow.underground;
    if (locator.visible) locator.position.copy(follow.anchor);
    if (atmosphere.update(weather, hour, camera.position, controls.target, grid.length)) {
      renderer.shadowMap.needsUpdate = dirty = true;
    }
    if (lastNight !== night) {
      city.relight(night);
      lastNight = night;
    }
    // Advance only within the current simulation step. Completion, demolition
    // and access to a building remain entirely controlled by the grid.
    construction.advance(state.tick, speed, dt, reducedMotion.matches);
    if (city.updateConstruction(camera, mobile, construction.step, construction.time)) {
      pendingSiteShadow = dirty = true;
    }
    const siteShadow = pendingSiteShadow && time - lastSiteShadow >= 160;
    if (siteShadow) {
      if (subject) follow.invalidate();
      renderer.shadowMap.needsUpdate = dirty = true;
      pendingSiteShadow = false;
      lastSiteShadow = time;
    }
    const detailsChanged = city.updateDetails(camera, mobile);
    if (detailsChanged) {
      dirty = true;
      renderer.shadowMap.needsUpdate = true;
      follow.invalidate();
    }
    // Only the followed traveller and pedestrians near the camera need an
    // interior pose. The city-life clock advances independently of this list.
    visitors.length = 0;
    if (free.visit) visitors.push(free.visit);
    const range = mobile ? 4 : 7;
    if (subject || camera.position.y <= range + 2.5) for (const a of actors) {
      if (a.kind === 'ambulance') {
        const followed = subject?.kind === 'ambulance' && subject.id === a.id;
        const visit = followed ? follow.visit : actorPose(a, grid, roadNet).interior;
        if (visit) {
          visit.followed = followed;
          visitors.push(visit);
        }
        continue;
      }
      if (a.kind !== 'ped' || a.entity.state === 'walking') continue;
      const followed = subject?.kind === 'ped' && subject.id === a.id;
      // Fully indoor visitors no longer operate the door. Only resolve their
      // pose in the visible room pass, unless this traveller drives the camera.
      if (!followed && a.entity.state === 'inside_building') continue;
      if (!followed && camera.position.y > range + 2.5) continue;
      const phase = visitPhase(a.entity);
      if (!phase || (!followed && (Math.abs(phase.x - camera.position.x) > range ||
          Math.abs(phase.y - camera.position.z) > range))) continue;
      const visit = followed ? follow.visit : actorPose(a, grid, roadNet).interior;
      if (!visit) continue;
      visit.followed = followed;
      visitors.push(visit);
    }
    const revision = city.interiorRevision();
    if (city.updateInteriors(camera, mobile, visitors, night, actors, (x, y) => {
      const shop = getShopInventory(state, x, y);
      return shop ? stockRatio(shop) : 1;
    })) dirty = true;
    const roomsChanged = revision !== city.interiorRevision();
    if (roomsChanged) {
      renderer.shadowMap.needsUpdate = true;
      follow.invalidate();
    }
    const falling = precipitation(weather, canvas.height / renderer.getPixelRatio(), inside, reducedMotion.matches);
    shelter.update(renderer, camera.position, falling, rebuilt || siteShadow || detailsChanged || roomsChanged);
    if (falling !== wasFalling || (falling && weather.time !== weatherTime)) dirty = true;
    wasFalling = falling;
    if (surfaces.update(weather)) dirty = true;
    // Drift in a quiet overcast skyline needs only infrequent redraws.
    if (!inside && weather.cloudy > 0 && weather.time - lastSky >= .15) dirty = true;
    const active = actors.length > 0 || airWater.active(fleet);
    if (dirty || (speed && active) || (hadTraffic && !active)) {
      camera.updateMatrixWorld();
      // 合并一帧内的指针移动。只给圆心和刻度换算像素尺寸，路宽仍按世界坐标。
      if (previewDirty || preview?.handles || preview?.curve) {
        const pixel = 2 * controls.getDistance() * renderer.getPixelRatio() /
          (Math.max(1, canvas.height) * camera.projectionMatrix.elements[5]);
        if (previewDirty || Math.abs(pixel - previewPixel) > previewPixel * .01) {
          editor.preview(preview, pixel);
          previewPixel = pixel;
          previewDirty = false;
        }
      }
      const riders = city.updateRides(actors);
      traffic.update(actors, grid, roadNet, night, hidden, camera.position, camera, city.visibleInterior, weather, riders);
      airWater.update(fleet, grid, camera, room?.plane);
      hadTraffic = active;
      renderer.render(scene, camera);
      if (room?.type === 'airport') roomScene.render(renderer, camera, room, state, actors, night);
      lastSky = weather.time;
      dirty = false;
    }
    reportCamera(time);
    frameId = requestAnimationFrame(animate);
  }
  function animate(time: number) {
    try {
      render(time);
    } catch (error) {
      console.error('3D 城市绘制失败', error);
      onFailure();
    }
  }
  frameId = requestAnimationFrame(animate);
  return {
    setCameraMode, lockPointer: input.lock, steer: input.steer, lift: input.lift,
    get exploring() { return free.active; },
    destination: free.destination, useDestination: free.useDestination,
    liftPanel: free.liftPanel, callLift: free.callLift,
    pick(clientX: number, clientY: number, groundOnly = false) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height || clientX < rect.left || clientX >= rect.right ||
          clientY < rect.top || clientY >= rect.bottom) return null;
      cursor.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2);
      ray.setFromCamera(cursor, camera);
      return editor.pick(ray, groundOnly);
    },
    setEditing(active: boolean) {
      controls.mouseButtons.LEFT = active ? null : THREE.MOUSE.PAN;
      controls.touches.ONE = active ? null : THREE.TOUCH.PAN;
      controls.touches.TWO = active ? THREE.TOUCH.DOLLY_PAN : THREE.TOUCH.DOLLY_ROTATE;
    },
    preview(next: EditorPreview | null) {
      if (!preview && !next) return;
      preview = next;
      previewDirty = true;
      dirty = true;
    },
    project(target: CitizenTarget) {
      const { x, y } = target;
      // 路名也会在 React 渲染期间投影，直接读取相机画面对应的网格。
      // getSnapshot 是 Effect Event，只能在帧循环或事件处理中调用。
      const grid = city.grid;
      if (!grid.length) return { x: -1000, y: -1000 };
      const height = focusLevel(grid, x, y) * TERRAIN_STEP_3D + (citizenRoadHeight(target, grid) * DECK_HEIGHT || .03);
      const point = new THREE.Vector3(x, height, y).project(camera);
      if (point.z > 1 || point.z < -1) return { x: -1000, y: -1000 };
      return { x: (point.x + 1) * canvas.clientWidth / 2, y: (1 - point.y) * canvas.clientHeight / 2 };
    },
    navigate(target: CitizenTarget) {
      setCameraMode('build', { immediate: true });
      releaseCamera(performance.now());
      if (flight?.centerFrom) flight = null;
      const { x, y } = target;
      roadFocus = target.roadLevel === undefined ? undefined : target;
      const level = pivotHeight(getSnapshot().state.grid, x, y);
      displacement.set(x, level, y).sub(controls.target);
      camera.position.add(displacement);
      controls.target.add(displacement);
      dirty = true;
    },
    rotate(steps: number) {
      if (free.active) return free.look(steps * Math.PI / 2, 0);
      if (follow.active) return;
      const from = new THREE.Spherical().setFromVector3(direction.subVectors(camera.position, controls.target));
      const to = flight?.to.clone() ?? from.clone();
      to.theta += steps * Math.PI / 2;
      flight = { from, to, begin: performance.now() };
    },
    pickActor(clientX: number, clientY: number) {
      const rect = canvas.getBoundingClientRect();
      return pickVisibleActor(camera, city, traffic.visibleActors, rect, clientX - rect.left,
        clientY - rect.top, mobile ? 17 : 9);
    },
    resetFollowView() { follow.reset(); },
    preset(name: Preset) {
      setCameraMode('build', { immediate: true });
      releaseCamera(performance.now());
      const from = new THREE.Spherical().setFromVector3(direction.subVectors(camera.position, controls.target));
      const [radius, tilt] = {
        skyline: [17, 79], district: [27, 55], build: [mobile ? 12 : 17, 29],
        aerial: [aerialRadius(getSnapshot().state.grid.length, camera.aspect), 16],
      }[name];
      flight = { from, to: new THREE.Spherical(radius, degToRad(tilt), from.theta), begin: performance.now(),
        centerFrom: name === 'aerial' ? controls.target.clone() : undefined };
    },
    location() {
      return { x: controls.target.x, y: controls.target.z };
    },
    dispose() {
      cancelAnimationFrame(frameId);
      resize.disconnect();
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
      canvas.removeEventListener('webglcontextlost', onFailure);
      unbindFollow();
      input.dispose();
      roomScene.dispose();
      controls.dispose();
      editor.dispose();
      shelter.dispose();
      surfaces.dispose();
      disposeGroup(scene);
      atmosphere.dispose();
      renderer.dispose();
      // React can remount effects on the same canvas (resize across the mobile
      // breakpoint, fast refresh). Lose the context only after actual removal.
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
