import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { GameState } from '@/types/game';
import { ROAD_DIRECTION_OFFSETS } from '@/lib/roadTypes';
import { getDarkness } from '../lightingSystem';
import { normalizeViewRotation } from '../viewRotation';
import type { Car } from '../types';
import type { RoamCamera } from './camera';
import { createCityLayers, disposeGroup } from './cityLayers';

type Snapshot = Pick<GameState, 'grid' | 'speed'> & { hour: number; overcast: number };
type Preset = 'skyline' | 'district' | 'aerial' | 'build';
export type Scene = ReturnType<typeof createScene>;
const { clamp, lerp, degToRad } = THREE.MathUtils;

// Follow the simulation's actual traffic. Its XY coordinates become XZ in 3D.
function createTraffic() {
  const count = 850;
  const group = new THREE.Group();
  function layer(material: THREE.Material) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  }
  const body = layer(new THREE.MeshLambertMaterial());
  const cabin = layer(new THREE.MeshLambertMaterial({ color: 0x45535d }));
  const headlights = layer(new THREE.MeshBasicMaterial({ color: 0xffecc4 }));
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  function update(cars: Car[], night: number) {
    const total = Math.min(count, cars.length);
    headlights.visible = night > 0.25;
    for (let i = 0; i < total; i++) {
      const car = cars[i];
      const { dx, dy } = ROAD_DIRECTION_OFFSETS[car.direction];
      const x = car.tileX + dx * car.progress - dy * 0.096;
      const z = car.tileY + dy * car.progress + dx * 0.096;
      body.setMatrixAt(i, matrix.makeScale(dx ? 0.154 : 0.075, 0.046, dx ? 0.075 : 0.154).setPosition(x, 0.038, z));
      body.setColorAt(i, color.set(car.color));
      cabin.setMatrixAt(i, matrix.makeScale(dx ? 0.088 : 0.068, 0.027, dx ? 0.068 : 0.088).setPosition(x, 0.073, z));
      if (headlights.visible) {
        headlights.setMatrixAt(i, matrix.makeScale(dx ? 0.01 : 0.06, 0.016, dx ? 0.06 : 0.01)
          .setPosition(x + dx * 0.078, 0.04, z + dy * 0.078));
      }
    }
    for (const mesh of [body, cabin, headlights]) {
      mesh.count = total;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (body.instanceColor) body.instanceColor.needsUpdate = true;
  }
  return { group, update };
}

export function createScene(
  canvas: HTMLCanvasElement, initial: RoamCamera, getSnapshot: () => Snapshot,
  getCars: () => Car[], mobile: boolean, onFailure: () => void,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.4 : 1.75));
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const fog = scene.fog = new THREE.Fog(0xc9dce3, 35, 155);
  const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 650);
  const sky = new THREE.HemisphereLight(0xc7e4ff, 0xffe6c6);
  const sun = new THREE.DirectionalLight();
  sun.castShadow = !mobile;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00015;
  Object.assign(sun.shadow.camera, { near: 0.5, far: 270 });
  scene.add(sky, sun, sun.target);

  // The dome fades into the same colour as the distant terrain.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(480, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      horizon: { value: fog.color }, zenith: { value: new THREE.Color() },
      lightDir: { value: new THREE.Vector3() }, strength: { value: 0 },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 zenith, horizon, lightDir;
      uniform float strength;
      void main() {
        vec3 ray = normalize(direction);
        float sky = smoothstep(.08, .55, ray.y);
        float glare = max(0., dot(lightDir, ray));
        vec3 base = mix(horizon, zenith, min(1., sky * 1.5));
        base += vec3(1., .73, .42) * strength * (.42 * pow(glare, 32.) + smoothstep(.99965, .99985, glare));
        gl_FragColor = vec4(base, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(dome);

  const traffic = createTraffic();
  scene.add(traffic.group);
  const marker = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.63, depthWrite: false, depthTest: false }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  marker.renderOrder = 20;
  scene.add(marker);
  const controls = new OrbitControls(camera, canvas);
  const home = new THREE.Vector3(initial.x, 0, initial.y);
  const startAngle = Math.PI / 4 + initial.rotation * Math.PI / 2;
  const startRadius = clamp((mobile ? 16 : 24) / initial.zoom, 9, 70);
  controls.enableDamping = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.dampingFactor = 0.145;
  controls.screenSpacePanning = false;
  controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
  controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
  controls.touches.ONE = THREE.TOUCH.PAN;
  controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
  controls.minPolarAngle = degToRad(7);
  controls.maxPolarAngle = degToRad(80);
  controls.minDistance = 4;
  controls.maxDistance = Math.max(100, getSnapshot().grid.length * 1.7);
  controls.zoomToCursor = true;
  controls.rotateSpeed = 0.65;
  controls.target.copy(home);
  camera.position.setFromSphericalCoords(startRadius, degToRad(58), startAngle).add(home);
  controls.update();

  let dirty = true;
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    dirty = true;
  });
  resize.observe(canvas);
  controls.addEventListener('change', () => { dirty = true; });
  let flight: { from: THREE.Spherical; to: THREE.Spherical; begin: number } | null = null;
  controls.addEventListener('start', () => { flight = null; });
  const held = new Set<string>();
  const keyName = (e: KeyboardEvent) => e.key === '+' ? '=' : e.key === '_' ? '-' : e.key.toLowerCase();
  const onKey = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = keyName(e);
    if (k === 'home') {
      controls.target.copy(home);
      camera.position.setFromSphericalCoords(startRadius, degToRad(58), startAngle).add(home);
      flight = null;
    } else if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','q','e','=','-'].includes(k)) {
      held.add(k);
      flight = null;
    } else return;
    e.preventDefault();
  };
  const keyUp = (e: KeyboardEvent) => held.delete(keyName(e));
  const blur = () => held.clear();
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', blur);
  canvas.addEventListener('webglcontextlost', onFailure);

  const direction = new THREE.Vector3();
  const displacement = new THREE.Vector3();
  const orbit = new THREE.Spherical();
  function move(time: number, dt: number, size: number) {
    if (flight) {
      const t = controls.enableDamping ? THREE.MathUtils.smoothstep(time - flight.begin, 0, 720) : 1;
      const { from, to } = flight;
      camera.position.setFromSphericalCoords(lerp(from.radius, to.radius, t), lerp(from.phi, to.phi, t), from.theta).add(controls.target);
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
    displacement.set(clamp(target.x, 0, size - 1) - target.x, -target.y, clamp(target.z, 0, size - 1) - target.z);
    target.add(displacement);
    camera.position.add(displacement);
    dome.position.copy(camera.position);
  }

  const city = createCityLayers();
  scene.add(city.terrain, city.roads, city.buildings);
  let previousHour = -1, previousCloud = -1;
  let shadowSpan = 0;
  let lastFrame = 0, lastScan = -Infinity, frameId = 0;
  function render(time: number) {
    const { grid, speed, hour, overcast } = getSnapshot();
    const night = getDarkness(hour);
    const dt = Math.min((time - lastFrame) / 1000, 0.06);
    lastFrame = time;
    move(time, dt, grid.length);
    if (grid !== city.grid && (!speed || time - lastScan >= 1100)) {
      if (city.sync(grid, night)) {
        renderer.shadowMap.needsUpdate = true;
        dirty = true;
      }
      lastScan = time;
    }
    const distance = controls.getDistance();
    const span = Math.min(grid.length, Math.max(18, Math.ceil(distance / 12) * 12));
    const relight = previousHour !== hour || previousCloud !== overcast;
    if (relight || span !== shadowSpan || sun.target.position.distanceTo(controls.target) > span / 4) {
      const twilight = Math.max(0, 1 - Math.min(Math.abs(hour - 18.5), Math.abs(hour - 6)) / 2.25);
      const angle = Math.PI * clamp((hour - 5.5) / 14, 0, 1);
      const uniforms = dome.material.uniforms;
      const light = uniforms.lightDir.value as THREE.Vector3;
      light.set(night === 1 ? -0.7 : -Math.cos(angle), night === 1 ? 0.8 : 0.32 + Math.sin(angle), 0.54).normalize();
      sun.position.copy(controls.target).addScaledVector(light, 128);
      sun.target.position.copy(controls.target);
      Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span });
      sun.shadow.camera.updateProjectionMatrix();
      shadowSpan = span;
      renderer.shadowMap.needsUpdate = dirty = true;
      fog.color.set(0xd0e2e8).lerp(new THREE.Color(0xffc798), twilight).lerp(new THREE.Color(0xb4c6ce), overcast).lerp(new THREE.Color(0x233d5b), night);
      uniforms.zenith.value.set(0x5d9cd6).lerp(new THREE.Color(0x8a99ad), overcast).lerp(new THREE.Color(0x060e22), night);
      uniforms.strength.value = (1 - night) * (1 - overcast);
      sun.color.set(0xfff1d8).lerp(new THREE.Color(0xffa762), twilight).lerp(new THREE.Color(0x8db2ff), night);
      sun.intensity = lerp(2.27, 0.33, night) * (1 - 0.73 * overcast);
      sky.color.set(0xd3e7ff).lerp(new THREE.Color(0x809ed2), night);
      sky.groundColor.set(0xe3c7ac).lerp(new THREE.Color(0x526ba0), night);
      sky.intensity = lerp(1.95 + 0.5 * overcast, 0.68, night);
      city.relight(night);
      previousHour = hour;
      previousCloud = overcast;
    }
    if (dirty || (speed && getCars().length)) {
      fog.near = distance * 0.94;
      fog.far = distance * 1.6 + lerp(140, 70, overcast);
      traffic.update(getCars(), night);
      renderer.render(scene, camera);
      dirty = false;
    }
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
    // Raycast only on an explicit tap. A foreground roof must not select a
    // distant field behind the tower when the camera is close to the ground.
    pick(clientX: number, clientY: number) {
      const rect = canvas.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(
        (clientX - rect.left) / rect.width * 2 - 1,
        1 - (clientY - rect.top) / rect.height * 2,
      ), camera);
      const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      if (!hit) return null;
      ray.far = camera.position.distanceTo(hit);
      const point = ray.intersectObject(city.buildings, true)[0]?.point ?? hit;
      const x = Math.round(point.x), y = Math.round(point.z);
      return getSnapshot().grid[y]?.[x] ? { x, y } : null;
    },
    highlight(tile: { x: number; y: number } | null, size: number, valid: boolean) {
      marker.visible = !!tile;
      if (tile) {
        marker.material.color.set(valid ? 0x45e5ab : 0xfc6158);
        marker.scale.setScalar(size - 0.035);
        marker.position.set(tile.x + (size - 1) / 2, 0.035, tile.y + (size - 1) / 2);
      }
      dirty = true;
    },
    refresh() { lastScan = -Infinity; },
    preset(name: Preset) {
      const from = new THREE.Spherical().setFromVector3(direction.subVectors(camera.position, controls.target));
      const [radius, tilt] = {
        skyline: [17, 79], district: [27, 55], build: [mobile ? 12 : 17, 29],
        aerial: [Math.min(controls.maxDistance, getSnapshot().grid.length * 1.35), 16],
      }[name];
      flight = { from, to: new THREE.Spherical(radius, degToRad(tilt), from.theta), begin: performance.now() };
    },
    location(): RoamCamera {
      const rotation = normalizeViewRotation((controls.getAzimuthalAngle() - Math.PI / 4) / (Math.PI / 2));
      const zoom = initial.zoom * startRadius / controls.getDistance();
      return { x: controls.target.x, y: controls.target.z, zoom, rotation };
    },
    dispose() {
      cancelAnimationFrame(frameId);
      resize.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
      canvas.removeEventListener('webglcontextlost', onFailure);
      controls.dispose();
      disposeGroup(scene);
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
