import * as THREE from 'three';
import type { WeatherFrame } from './weatherFrame';

const { clamp, lerp, smoothstep } = THREE.MathUtils;

// Three's fog and the far clip plane both use depth along the viewing axis.
// At the usual 32° depression the top of a 43° lens sees ground at ~2.7
// times the orbit radius. Keep some relief there, even at full map zoom.
export function visibilityDepth(distance: number, altitude: number, mist: number) {
  const aerial = smoothstep(altitude, 24, 165);
  return distance * lerp(1.6 + 1.4 * aerial, 1.47, mist) + lerp(140, 32, mist);
}

// Clouds and surface materials share a small repeatable field. Mipmaps soften
// the thin bands near the horizon as the view approaches the cloud plane.
function weatherNoise() {
  const size = 128;
  const pixels = new Uint8Array(size * size);
  let seed = 937;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  const noise = new THREE.DataTexture(pixels, size, size, THREE.RedFormat);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.generateMipmaps = true;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.magFilter = THREE.LinearFilter;
  noise.needsUpdate = true;
  return noise;
}

export function createAtmosphere(scene: THREE.Scene, mobile: boolean) {
  const fog = scene.fog = new THREE.Fog(0xc9dce3, 35, 155);
  const sky = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = !mobile;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00015;
  Object.assign(sun.shadow.camera, { near: 0.5, far: 270 });

  const uniforms = {
    horizon: { value: fog.color }, zenith: { value: new THREE.Color() },
    lightDir: { value: new THREE.Vector3() }, strength: { value: 0 },
    cloudiness: { value: 0 }, drift: { value: new THREE.Vector2() },
    noiseMap: { value: weatherNoise() },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(480, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        // At map scale the ground can be farther than the sky sphere.
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 zenith, horizon, lightDir;
      uniform float strength, cloudiness;
      uniform sampler2D noiseMap;
      uniform vec2 drift;
      void main() {
        vec3 ray = normalize(direction);
        float sky = smoothstep(.08, .55, ray.y);
        float glare = max(0., dot(lightDir, ray));
        vec3 base = mix(horizon, zenith, min(1., sky * 1.5));
        // Below the horizon the sky must match fully fogged land and water.
        base += vec3(1., .73, .42) * strength * smoothstep(.0, .18, ray.y)
              * (.42 * pow(glare, 32.) + smoothstep(.99965, .99985, glare));
        if (cloudiness > .001) {
          // Project two decks onto the sky. Lower wisps travel faster than
          // the high cloud bank; both disappear into the distant terrain fog.
          vec2 plane = .031 * ray.xz / (.17 + max(0., ray.y));
          vec2 hi = plane - drift;
          vec2 low = plane - drift * 1.45;
          float depth = .50 * texture2D(noiseMap, hi).r
                      + .27 * texture2D(noiseMap, hi * 2.13).r
                      + .16 * texture2D(noiseMap, low * 4.41).r
                      + .07 * texture2D(noiseMap, low * 9.18).r;
          float cloud = smoothstep(.68, .93, depth + .59 * cloudiness);
          float shade = smoothstep(.28, .83, depth);
          vec3 body = mix(horizon, zenith, .65 * shade)
                    * mix(1.43 - .29 * cloudiness, .74, shade);
          body += strength * pow(glare, 6.) * (1. - shade) * vec3(.38, .32, .25);
          base = mix(base, body, cloud * smoothstep(.015, .18, ray.y) * min(1., cloudiness * 6.));
        }
        gl_FragColor = vec4(base, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  // Let opaque buildings and terrain reject covered sky pixels first.
  dome.renderOrder = 100;
  scene.add(sky, sun, sun.target, dome);

  const tint = new THREE.Color();
  function mix(color: THREE.Color, hex: number, amount: number) {
    if (amount > 0) color.lerp(tint.setHex(hex), amount);
  }

  let previousHour = -1, shadowSpan = 0, lastTime = 0;
  function update(weather: WeatherFrame, hour: number, eye: THREE.Vector3, target: THREE.Vector3, gridSize: number) {
    const { rain, storm, snow, cloudy, heat, night, windX, windZ, time } = weather;
    const overcast = Math.min(1, cloudy * 2 + rain * 1.26 + snow * 1.24);
    const mist = Math.min(1, cloudy * .5 + rain * .65 + storm * .32 + snow * 1.24 + heat * .28);
    const distance = eye.distanceTo(target);
    const twilight = Math.max(0, 1 - Math.min(Math.abs(hour - 18.5), Math.abs(hour - 6)) / 2.25);
    dome.position.copy(eye);
    const dt = clamp(time - lastTime, 0, .1);
    lastTime = time;
    uniforms.drift.value.x += dt * windX * .0014;
    uniforms.drift.value.y += dt * windZ * .0014;
    uniforms.cloudiness.value = overcast;
    uniforms.strength.value = (1 - night) * (1 - overcast) ** 2 * (1 + heat * .45);

    // Keep the construction target readable even at full map zoom. Shorten
    // visibility beyond it, particularly in low snow clouds and driving rain.
    fog.near = distance * lerp(.94, .72, mist);
    fog.far = visibilityDepth(distance, eye.y - target.y, mist);
    const horizon = fog.color.setHex(0xd0e2e8);
    mix(horizon, 0xffc798, twilight);
    mix(horizon, 0xa8bbca, overcast);
    mix(horizon, 0x8094a6, storm);
    mix(horizon, 0xe9f3fa, snow);
    mix(horizon, 0xffdfb6, heat);
    mix(horizon, 0x233d5b, night);
    mix(horizon, 0x667c91, snow * night);
    const zenith = uniforms.zenith.value.setHex(0x5d9cd6);
    mix(zenith, 0x869baf, overcast);
    mix(zenith, 0x455973, storm);
    mix(zenith, 0xb9c9d8, snow);
    mix(zenith, 0x060e22, night);
    mix(zenith, 0x34435c, snow * night);

    sun.color.setHex(0xfff1d8);
    mix(sun.color, 0xffcb87, heat);
    mix(sun.color, 0xffa762, twilight);
    mix(sun.color, 0xd4e7fc, overcast);
    mix(sun.color, 0x8db2ff, night);
    sun.intensity = lerp(2.27 + heat * .25, .33, night) * (1 - .87 * overcast);
    sky.color.setHex(0xd3e7ff);
    mix(sky.color, 0xbacddd, storm);
    mix(sky.color, 0xffedd5, heat);
    mix(sky.color, 0x809ed2, night);
    sky.groundColor.setHex(0xe3c7ac);
    mix(sky.groundColor, 0xa9bbcb, rain);
    mix(sky.groundColor, 0xdfe9ff, snow);
    mix(sky.groundColor, 0x526ba0, night);
    sky.intensity = lerp(1.95 + .54 * overcast - .34 * storm + .44 * snow, .68 + .27 * snow, night);

    // Weather changes the contrast of shadows without moving their caster.
    // Only the sun's orbit and the camera's framing invalidate the depth map.
    const span = Math.min(gridSize, Math.max(18, Math.ceil(distance / 12) * 12));
    if (previousHour === hour && span === shadowSpan && sun.target.position.distanceTo(target) <= span / 4) return false;
    previousHour = hour;
    shadowSpan = span;
    const angle = Math.PI * clamp((hour - 5.5) / 14, 0, 1);
    const light = uniforms.lightDir.value;
    light.set(night === 1 ? -0.7 : -Math.cos(angle), night === 1 ? 0.8 : 0.32 + Math.sin(angle), 0.54).normalize();
    sun.position.copy(target).addScaledVector(light, 128);
    sun.target.position.copy(target);
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span });
    sun.shadow.camera.updateProjectionMatrix();
    return true;
  }

  return {
    update,
    noiseMap: uniforms.noiseMap.value,
    dispose() {
      uniforms.noiseMap.value.dispose();
      sun.shadow.dispose();
    },
  };
}
