import * as THREE from 'three';

const { lerp, smoothstep } = THREE.MathUtils;

export function hash(x: number, z: number, seed = 0): number {
  let k = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1274126177);
  k = Math.imul(k ^ (k >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
}

export function noise(x: number, z: number, period = 0): number {
  const i = Math.floor(x), j = Math.floor(z);
  const u = smoothstep(x - i, 0, 1), v = smoothstep(z - j, 0, 1);
  const a = period ? i % period : i, b = period ? j % period : j;
  const c = period ? (i + 1) % period : i + 1, d = period ? (j + 1) % period : j + 1;
  return lerp(lerp(hash(a, b), hash(c, b), u), lerp(hash(a, d), hash(c, d), u), v);
}

// 平铺纹理只在创建场景时生成。草地用多尺度斑驳，水面用切线空间波纹法线。
export function texture(size: number, pixel: (u: number, v: number) => number[]): THREE.DataTexture {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) data.set(pixel((i % size) / size, Math.floor(i / size) / size), i * 4);
  const map = new THREE.DataTexture(new Uint8Array(data.buffer), size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// The same CPU source survives a shoreline edit. Clones have their own
// transforms and can be released with the city that owns them.
let turf: THREE.DataTexture | undefined;
function meadowMap() {
  if (turf) return turf.clone();
  const size = 512;
  turf = texture(size, (u, v) => {
    const grain = hash(u*size, v*size);
    const variation = noise(u*11, v*11, 11) * .55 + noise(u*31, v*31, 31) * .29 + noise(u*84, v*84, 84) * .16;
    return [variation * 255, 54 + 90 * grain, grain * 255, 255];
  });
  // A tileable cut-grass layer in the green channel. Let sunlit tips
  // overlap darker roots, with neighbouring blades following the same lay.
  const pixels = turf.image.data;
  for (let i = 0; i < 42000; i++) {
    const x = hash(i,1)*size, y = hash(i,2)*size;
    const angle = 6 * noise(x / 32, y / 32, 16) + hash(i,3) * 2.8;
    const dx = Math.cos(angle), dy = Math.sin(angle), length = 3 + hash(i,4) * 8;
    const shade = 55 + hash(i,5) * 99;
    for (let j = 0; j < length; j++) {
      const u = Math.floor(x + j * dx) & (size-1), v = Math.floor(y + j * dy) & (size-1);
      pixels[(v*size+u)*4+1] = shade + 90 * j / length;
    }
  }
  turf.anisotropy = 4;
  return turf.clone();
}

// View-depth fog alone cannot hide the sides of a wide or off-centre
// frustum. Fade the last rings radially, using the same fog as the sky.
function horizonFog(shader: THREE.WebGLProgramParametersWithUniforms, horizon: THREE.Vector2) {
  shader.uniforms.sceneryBounds = { value: horizon };
  shader.vertexShader = `
    uniform vec2 sceneryBounds;
    #ifdef USE_FOG
      uniform float fogFar;
    #endif
  ` + shader.vertexShader.replace('#include <fog_vertex>', `
    #include <fog_vertex>
    #ifdef USE_FOG
      float radius = length(position.xz - sceneryBounds.x) / sceneryBounds.y;
      vFogDepth = mix(vFogDepth, max(vFogDepth, fogFar), smoothstep(.08, .74, radius));
    #endif
  `);
}

export function grassMaterial(horizon: THREE.Vector2) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: meadowMap() });
  material.onBeforeCompile = shader => {
    horizonFog(shader, horizon);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 p = vMapUv;
      vec3 detail = texture2D(map, p * .73).rgb;
      vec3 clusterTint = texture2D(map, mat2(.24, -.18, .18, .24) * p).rgb;
      float field = texture2D(map, p * .084).r;
      float grass = smoothstep(.01, .072, diffuseColor.g - diffuseColor.r);
      float warmth = .52 * (field - .5) + .36 * (clusterTint.r - .5) + .12 * (detail.r - .5);
      vec3 shade = vec3(.91,.97,.88) + warmth * vec3(1.38,.83,.31);
      float blades = .92 * (detail.g - .54) + .29 * (clusterTint.g - .54);
      float grit = .85 + .34 * (detail.b - .5) + .2 * (clusterTint.r - .5);
      diffuseColor.rgb *= mix(vec3(grit), shade * (1. + blades), grass);
    `);
  };
  return material;
}

// Round the normals and vary the radius without adding faces to every
// pebble. Use the same grain channel as the sandy part of the ground.
export function riverStone() {
  const geo = new THREE.IcosahedronGeometry();
  const { position, normal, uv } = geo.attributes;
  const color = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i).lerp(p, .85).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
    p.multiplyScalar(.84 + .3 * hash(p.x*97, p.z*67, p.y*31));
    position.setXYZ(i, p.x, p.y, p.z);
    uv.setXY(i, p.x * .21, p.z * .21);
    const tone = .65 + .35 * p.y;
    color.setXYZ(i, tone, tone, tone);
  }
  geo.setAttribute('color', color);
  return geo;
}

let waves: THREE.DataTexture | undefined;
export function waterMaterial(horizon: THREE.Vector2) {
  waves ??= texture(256, (u, v) => [
    128 + (noise(16*u, 16*v, 16) - .5)*43 + (noise(52*u, 52*v, 52) - .5)*22,
    128 + (noise(32*u, 32*v, 32) - .5)*60 + (noise(94*u, 94*v, 94) - .5)*33,
    255, 255,
  ]);
  const normalMap = waves.clone();
  normalMap.repeat.set(.37, .88);
  const material = new THREE.MeshPhongMaterial({
    normalMap, vertexColors: true, specular: 0x3e555a, shininess: 95, emissive: 0x030f16,
  });
  material.onBeforeCompile = shader => {
    horizonFog(shader, horizon);
    shader.vertexShader = 'attribute float bankDepth; varying float vBankDepth;\n' +
      'varying vec2 vCrossWave;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vBankDepth = bankDepth;
        vCrossWave = mat2(.80,.60,-.60,.80) * (uv * vec2(.64,1.52)) - normalMapTransform[2].yx;
      `);
    shader.fragmentShader = 'varying float vBankDepth; varying vec2 vCrossWave;\n' + shader.fragmentShader
      .replace('#include <normal_fragment_maps>', `
        vec2 swell = texture2D(normalMap, vNormalMapUv).xy * 2. - 1.;
        mat2 turn = mat2(.80, .60, -.60, .80);
        vec2 wave = texture2D(normalMap, vCrossWave).xy * 2. - 1.;
        vec2 ripple = swell * .75 + wave * turn * .64;
        normal = normalize(tbn * vec3(ripple, 1.));
      `).replace('#include <opaque_fragment>', `
        #ifdef USE_FOG
          float grazing = 1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.);
          vec3 sky = fogColor * mix(vec3(.33,.56,.81), vec3(1.), grazing);
          float breaks = 1. - smoothstep(.001, .042, abs(vBankDepth - .012 + .19 * ripple.x));
          outgoingLight = mix(outgoingLight, sky, .036 + .52 * pow(grazing, 3.));
          outgoingLight = mix(outgoingLight, fogColor, breaks * clamp(.18 + ripple.y*2., .015, .42));
        #endif
        #include <opaque_fragment>
      `);
  };
  return material;
}
