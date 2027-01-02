import * as THREE from 'three';
import type { WeatherFrame } from './weatherFrame';
import type { ShelterUniforms } from './weatherShelter';

// Each particle lives in a repeating volume in world space. Only wrap at
// its outer edge (where opacity is zero), so panning, tilting or turning
// the camera reveals the same particles from a different angle.
const vertexShader = `
  attribute vec4 seed;
  uniform vec3 travel, velocity;
  uniform vec4 roofArea;
  uniform sampler2D roofMap;
  uniform float seconds, density, viewportHeight;
  varying vec2 local;
  varying float opacity;

  void main() {
    float layer = float(gl_InstanceID % 3);
    float radius = 1.15 * exp2(2. * layer);
    float scale = exp2(1.16 * layer);
    float size = seed.w;
    float phase = size * 43. + seed.y * 19.;
    vec3 rate = vec3(.87 + .26 * seed.z, .72 + .52 * size, .87 + .26 * seed.z) * scale;
    vec3 offset = travel * rate;
    #ifndef RAIN
      float t = seconds * (.82 + .74 * seed.y) + phase;
      offset.xz += scale * (.016 + .043 * seed.x) *
        vec2(sin(t) + .36 * sin(t * 2.45), cos(t * 1.31));
      offset.y += scale * .009 * sin(1.95 * t);
    #endif

    vec3 eye = fract(seed.xyz + (offset - cameraPosition) / (radius * 2.) + .5) - .5;
    float r = length(eye) * 2.;
    vec3 view = mat3(viewMatrix) * (eye * (2. * radius));
    // Reject the back half of each volume before computing the billboard.
    if (view.z >= -.035 || r >= 1.) {
      gl_Position = vec4(2., 2., 2., 1.);
      return;
    }
    float mask = smoothstep(.10,.34,r) * (1. - smoothstep(.77,1.,r));
    if (roofArea.z > 0.) {
      vec3 world = cameraPosition + eye * (2. * radius);
      vec2 uv = (world.xz - roofArea.xy) * vec2(1., -1.) * roofArea.z + .5;
      if (all(lessThan(abs(uv - .5), vec2(.5)))) {
        float roof = (1. - textureLod(roofMap, uv, 0.).x) * roofArea.w;
        if (roof > .001 && world.y < roof) {
          gl_Position = vec4(2., 2., 2., 1.);
          return;
        }
      }
    }
    float fade = smoothstep(0., .045, density - float(gl_InstanceID) / CAPACITY);
    float px = -2. * view.z / (viewportHeight * projectionMatrix[1][1]);
    local = position.xy;

    #ifdef RAIN
      // Project velocity too. A streak seen along its path foreshortens to
      // a bead when looking straight down or into the wind.
      vec3 v = mat3(viewMatrix) * (velocity * rate);
      vec2 projected = v.xy - view.xy * (v.z / view.z);
      float speed = length(projected);
      vec2 dir = speed > .0001 ? projected / speed : vec2(0., -1.);
      float trail = clamp(.012 * speed / px, 1.25, 16.);
      float width = clamp(.00045 * scale / px, .62, 1.08);
      view.xy += px * (dir * local.y * trail + vec2(dir.y, -dir.x) * width * local.x);
      opacity = mask * fade * (.45 + .34 * size) * (1. - .16 * layer);
    #else
      float tumble = sin(t * 2.6);
      float width = clamp((.00074 + .00188 * size) * scale / px, 1.15, 4.4);
      #ifdef LITTER
        width *= 1.34;
        local = mat2(cos(t), sin(t), -sin(t), cos(t)) * local;
        local.y *= 1.65;
      #endif
      view.xy += px * position.xy * vec2(width, width * (.83 + .13 * tumble));
      opacity = mask * fade * (.65 + .29 * size + .06 * tumble) * (1. - .12 * layer);
    #endif

    gl_Position = projectionMatrix * vec4(view, 1.);
  }`;

const fragmentShader = `
  uniform vec3 tint;
  varying float opacity;
  varying vec2 local;
  void main() {
    #ifdef RAIN
      float weight = smoothstep(0., 1., .5 + local.y * .5)
        * (1. - smoothstep(.68, 1., local.y)) * (1. - .78 * local.x * local.x);
    #else
      float weight = 1. - smoothstep(.14, 1., dot(local, local));
    #endif
    gl_FragColor = vec4(tint, opacity * weight);
    #include <colorspace_fragment>
  }`;

type Kind = 'rain' | 'snow' | 'litter';

function createField(kind: Kind, capacity: number, seeds: THREE.InstancedBufferAttribute, shelter: ShelterUniforms) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0,
  ], 3));
  geometry.setAttribute('seed', seeds);
  const uniforms = {
    ...shelter,
    travel: { value: new THREE.Vector3() }, velocity: { value: new THREE.Vector3() },
    seconds: { value: 0 }, density: { value: 0 }, viewportHeight: { value: 1 },
    tint: { value: new THREE.Color() },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    defines: { [kind.toUpperCase()]: 1, CAPACITY: capacity.toFixed(1) },
    uniforms, vertexShader, fragmentShader, transparent: true, depthTest: true, depthWrite: false,
  }));
  mesh.name = 'Weather ' + kind;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 5;

  function update(frame: WeatherFrame, intensity: number, height: number) {
    const { night, time, windX, windZ, storm } = frame;
    const dt = Math.min(.1, time - uniforms.seconds.value);
    uniforms.seconds.value = time;
    mesh.visible = intensity > .003;
    if (!mesh.visible) return;
    const density = Math.min(1, intensity + .02);
    geometry.instanceCount = Math.ceil(capacity * density);
    uniforms.density.value = density;
    uniforms.viewportHeight.value = Math.max(1, height);
    const rain = kind === 'rain';
    const wind = rain ? .87 : .54;
    const fall = rain ? .64 + storm * .32 : kind === 'snow' ? .087 : .064;
    uniforms.velocity.value.set(windX * wind, -fall, windZ * wind);
    uniforms.travel.value.addScaledVector(uniforms.velocity.value, dt);
    uniforms.tint.value.setHex(rain ? 0xcbe4f7 : kind === 'snow' ? 0xf6fcff :
      frame.petals > frame.leaves ? 0xffc2ce : 0xe9a456).multiplyScalar(1 - night * .55);
  }
  return { mesh, update };
}

/** At most one draw per active type. No per-particle CPU updates or uploads. */
export function createPrecipitation3D(scene: THREE.Scene, mobile: boolean, shelter: ShelterUniforms) {
  const capacity = mobile ? 12600 : 28200;
  const data = new Float32Array(capacity * 4);
  let seed = 8227;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed / 4294967296;
  }
  const seeds = new THREE.InstancedBufferAttribute(data, 4);
  const rain = createField('rain', capacity, seeds, shelter);
  const snow = createField('snow', capacity, seeds, shelter);
  const litter = createField('litter', capacity, seeds, shelter);
  scene.add(rain.mesh, snow.mesh, litter.mesh);
  return function update(frame: WeatherFrame, height: number, sheltered: boolean, reduced: boolean) {
    const scale = sheltered || reduced ? 0 : 1;
    rain.update(frame, frame.rain * scale, height);
    snow.update(frame, frame.snow * scale, height);
    litter.update(frame, Math.max(frame.petals, frame.leaves) * .065 * scale, height);
    return rain.mesh.visible || snow.mesh.visible || litter.mesh.visible;
  };
}
