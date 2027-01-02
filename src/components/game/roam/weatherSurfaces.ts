import * as THREE from 'three';
import type { WeatherFrame } from './weatherFrame';

type Layers = Record<'terrain' | 'roads' | 'buildings', THREE.Group>;

// Snow retention, wet darkening, sky reflection and puddle formation.
// The street batches are ordered paving / asphalt / markings / rail / elevated.
const responses = {
  grass: new THREE.Vector4(.97, .35, .02, 0),
  paving: new THREE.Vector4(.61, .38, .44, .6),
  road: new THREE.Vector4(.16, .55, .91, 1),
  paint: new THREE.Vector4(.12, .28, .54, 0),
  roof: new THREE.Vector4(.88, .29, .24, 0),
  worksite: new THREE.Vector4(.32, .36, .12, 0),
  foliage: new THREE.Vector4(.69, .26, .07, 0),
  water: new THREE.Vector4(0, 0, 0, 1),
};

function response(layer: keyof Layers, mesh: THREE.Mesh) {
  if (layer === 'terrain') {
    if (mesh.name === 'City water') return responses.water;
    return mesh.name === 'City ground' ? responses.grass : responses.foliage;
  }
  if (layer === 'roads') {
    if (mesh instanceof THREE.InstancedMesh) return; // lamps, signals and supports
    if (mesh.renderOrder === 1) return responses.paving;
    if (mesh.renderOrder === 2 || mesh.renderOrder === 5) return responses.road;
    return responses.paint;
  }
  // Active decks and haul lanes are cleared more often than finished roofs.
  if (mesh.name === 'Construction sites') return responses.worksite;
  if (mesh.name.startsWith('Trees ') || mesh.name.startsWith('Detail tree ')) return responses.foliage;
  // Interiors, doors, lights and transparent panels have their own batches.
  if (mesh.name.startsWith('Detail ') || (mesh.parent?.name === 'City buildings' &&
      mesh.name !== 'lamp' && mesh.name !== 'sail')) return responses.roof;
}

const declarations = /* glsl */ `
  uniform vec4 cityWeather; // wetness, snow cover, rainfall, elapsed seconds
  uniform vec4 surfaceResponse;
  uniform sampler2D depositNoise;

  // A new impact position each cycle. Rings fade before the cell boundary
  // and disappear when their footprint becomes smaller than a few pixels.
  float rainRing(vec2 cell, float pixel) {
    if (pixel >= .22 || cityWeather.z <= 0.) return 0.;
    vec2 grid = floor(cell);
    float seed = textureLod(depositNoise, (grid + .5) / 128., 0.).r;
    float cycle = cityWeather.w * (.8 + seed) + 37. * seed;
    vec3 hash = fract(vec3(grid, floor(cycle)) * vec3(.1031, .1030, .0973));
    hash += dot(hash, hash.yzx + 33.33);
    vec2 center = .25 + .5 * fract((hash.xx + hash.yz) * hash.zy);
    float age = fract(cycle) * 1.8;
    float d = abs(length(fract(cell) - center) - .27 * age);
    float band = 1. - smoothstep(.0, .026 + .72 * pixel, d);
    return band * (1. - smoothstep(.03, .22, pixel)) * cityWeather.z *
           smoothstep(0., .08, age) * (1. - smoothstep(.15, 1., age));
  }
`;

const finish = /* glsl */ `
  if (cityWeather.x + cityWeather.y + cityWeather.z > 0.) {
    // Both normals and vViewPosition are in view space, including instances
    // and sloping roads. Reconstruct the world position without a new varying.
    vec3 pos = cameraPosition - vViewPosition * mat3(viewMatrix);
    float up = dot(normal, viewMatrix[1].xyz);
    vec3 horizon = vec3(.44,.55,.68);
    #ifdef USE_FOG
      horizon = fogColor * fogColor;
    #endif
    float rings = 0.;
    if (surfaceResponse.w > 0. && cityWeather.z > 0.) {
      vec2 cell = pos.xz * 6.7;
      rings = rainRing(cell, length(fwidth(cell)));
    }
    if (surfaceResponse.x == 0.) {
      totalEmissiveRadiance += horizon * rings * .51;
    } else {
      // Share the sky's mipmapped noise field. The different frequencies
      // keep deposits continuous across lots and the 32-tile region seams.
      float patchiness = .57 * texture2D(depositNoise, pos.xz * .017).r
                       + .30 * texture2D(depositNoise, pos.xz * .074).r
                       + .13 * texture2D(depositNoise, pos.xz * .37).r;
      float slope = smoothstep(.13, .88, up);
      float height = smoothstep(0., 2.4, pos.y);
      float depth = cityWeather.y * (1. + .28 * height) + .92 * (patchiness - .5) - .23 * (1. - slope);
      float cover = surfaceResponse.x * slope * smoothstep(.02, .87, depth) * smoothstep(0., .18, cityWeather.y);
      // Swimming pools and fountains use turquoise in the building batches.
      if (min(diffuseColor.g, diffuseColor.b) - diffuseColor.r > .26) cover = 0.;
      vec3 frost = vec3(.78, .865, .935) * (.87 + .21 * patchiness);
      diffuseColor.rgb = mix(diffuseColor.rgb, frost, cover);

      float wet = cityWeather.x * (1. - cover) * slope;
      float pooled = surfaceResponse.w * smoothstep(.975, .999, up)
                   * smoothstep(.68, .84, patchiness + .32 * wet);
      float glancing = 1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.);
      float sheen = surfaceResponse.z * (.017 + .24 * glancing * glancing);
      float water = pooled * (.12 + .29 * glancing + .76 * rings);
      diffuseColor.rgb *= 1. - wet * surfaceResponse.y * (.94 + .24 * patchiness);
      totalEmissiveRadiance += horizon * wet * (sheen + water);
    }
  }
`;

/** Bind once per new regional mesh or nearby detail batch. All materials read
 * the same mutable weather uniform, so rain and melting never rebuild a mesh. */
export function createWeatherSurfaces(city: Layers, noiseMap: THREE.Texture) {
  const weather = new THREE.Vector4(0, 0, 0, 0);
  const patched = new WeakSet<THREE.Material>();
  const detach: (() => void)[] = [];
  for (const layer of ['terrain', 'roads', 'buildings'] as const) {
    const root = city[layer];
    function bind(node: THREE.Object3D) {
      if (!(node instanceof THREE.Mesh)) return;
      const profile = response(layer, node);
      const mat = node.material;
      if (!profile || !(mat instanceof THREE.MeshLambertMaterial || mat instanceof THREE.MeshPhongMaterial ||
          mat instanceof THREE.MeshStandardMaterial)
          || mat.transparent || patched.has(mat)) return;
      patched.add(mat);
      // Keep street grain, lit windows, water glints and tree LOD variants.
      // Three's default cache key is computed from onBeforeCompile itself.
      const key = mat.customProgramCacheKey();
      const compile = mat.onBeforeCompile;
      mat.customProgramCacheKey = () => key + '/weather';
      mat.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        shader.uniforms.cityWeather = { value: weather };
        shader.uniforms.surfaceResponse = { value: profile };
        shader.uniforms.depositNoise = { value: noiseMap };
        shader.fragmentShader = declarations + shader.fragmentShader.replace(
          '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + finish);
      };
      mat.needsUpdate = true;
    }
    root.traverse(bind);
    const add = ({ child }: THREE.Object3DEventMap['childadded']) => child.traverse(bind);
    root.addEventListener('childadded', add);
    detach.push(() => root.removeEventListener('childadded', add));
  }
  return {
    update({ wetness, cover, rain, time }: WeatherFrame) {
      const phase = rain > 0 ? time : 0;
      if (weather.x === wetness && weather.y === cover && weather.z === rain && weather.w === phase) return false;
      weather.set(wetness, cover, rain, phase);
      return true;
    },
    dispose() {
      // Region materials belong to the city; the sky owns the shared texture.
      for (const remove of detach) remove();
    },
  };
}
