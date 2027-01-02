import * as THREE from 'three';

// World coordinates keep the joints aligned across the 32-tile mesh boundaries.
// Fade high frequencies before minification. Distant streets use vertex colours.
const grain = `
  varying vec2 streetXZ;
  float roadSeed(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float roadNoise(vec2 p) {
    vec2 i = floor(p), t = smoothstep(vec2(0.), vec2(1.), fract(p));
    return mix(mix(roadSeed(i),roadSeed(i+vec2(1.,0.)),t.x),
      mix(roadSeed(i+vec2(0.,1.)),roadSeed(i+1.),t.x), t.y);
  }
`;

const finishes = [
  // Offset, chamfered slabs with warm/cool variation and aggregate.
  `
    vec2 block = streetXZ * vec2(14.,21.);
    block.x += .5 * mod(floor(block.y),2.);
    vec2 edge = abs(fract(block)-.5);
    float seam = max(edge.x,edge.y);
    float seed = roadSeed(floor(block));
    float joints = smoothstep(.44,.49,seam);
    float bevel = smoothstep(.40,.46,seam)*(1.-joints);
    float sand = roadSeed(floor(streetXZ*740.))-.5;
    float scale = 1. + (.17*seed - .09 - joints*.35 + bevel*.08)*detail;
    diffuseColor.rgb *= scale + sand*.25*fine;
    diffuseColor.r += .008*(seed-.5)*detail;
  `,
  // Resurfaced bitumen, mottling at two scales and a shallow specular sheen.
  `
    float stone = roadSeed(floor(streetXZ*530.))-.5;
    float coarse = roadNoise(streetXZ * 82.)-.5;
    float wear = roadNoise(streetXZ * 6.4)-.5;
    diffuseColor.rgb *= 1. + (.40*stone+.32*coarse)*fine + wear*.24*detail;
    float grazing = 1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
    diffuseColor.rgb += vec3(.035,.044,.055)*grazing*grazing*detail;
  `,
  `
    float speckle = roadSeed(floor(streetXZ * 360.));
    diffuseColor.rgb *= 1. - fine*(.095 + .42*step(.919,speckle));
  `,
];

export function streetMaterial(layer: number) {
  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true, polygonOffset: true, polygonOffsetUnits: -(layer + 1),
  });
  const finish = finishes[layer];
  if (!finish) return mat;
  mat.customProgramCacheKey = () => 'street-' + layer;
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 streetXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n streetXZ = position.xz;');
    shader.fragmentShader = grain + shader.fragmentShader.replace('#include <normal_fragment_begin>', `
      #include <normal_fragment_begin>
      float px = max(length(dFdx(streetXZ)), length(dFdy(streetXZ)));
      float detail = 1.-smoothstep(.005, .026, px);
      float fine = 1.-smoothstep(.0008, .004, px);
      if (detail > 0.) {
        ${finish}
      }
    `);
  };
  return mat;
}
