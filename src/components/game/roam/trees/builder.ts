import * as THREE from 'three';

export type Point = [number, number, number];
export const TAU = 2 * Math.PI;
export const radial = (a: number, r: number, y: number): Point => [Math.cos(a) * r, y, Math.sin(a) * r];

export function noiseSource(seed: number) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// One mesh and one material per species. Uniform UVs sample a solid white
// texel for bark and fruit, including in the shadow and picking passes.
export function makeBuilder(close: boolean, needles: boolean) {
  const position: number[] = [], color: number[] = [], bark: number[] = [], index: number[] = [];
  const uv: number[] = [];
  const rgb = new THREE.Color();
  const random = noiseSource(593), variation = noiseSource(8354);
  // 0 = instance-tinted canopy, 1 = wood, 2 = petals/fruit or fixed foliage.
  function vertex(p: Point, tone = 1, u = .5, v = .5, hex?: number, wood = false) {
    uv.push(u, v);
    position.push(...p);
    if (hex === undefined) color.push(tone * (1.28 + .54 * p[1]), tone * 1.72, tone * (1.84 - .3 * p[1]));
    else {
      rgb.setHex(hex);
      color.push(rgb.r * tone, rgb.g * tone, rgb.b * tone);
    }
    bark.push(wood ? 1 : hex === undefined ? 0 : 2);
    return bark.length - 1;
  }

  function tri(i: number, j: number, k: number) {
    index.push(i, j, k);
  }

  function limb(a: Point, b: Point, r: number, tip: number, sides = 5, hex = 0x775036) {
    const axis = new THREE.Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]).normalize();
    const u = new THREE.Vector3(0, 0, 1).cross(axis).normalize();
    if (u.lengthSq() === 0) u.set(1, 0, 0);
    const v = axis.clone().cross(u);
    const start = bark.length;
    for (let i = 0; i < sides; i++) {
      const t = TAU * i / sides;
      const d = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
      const shade = .91 + .14 * Math.sin(13*i + 78*a[1]);
      vertex([a[0] + r*d.x, a[1] + r*d.y, a[2] + r*d.z], shade * .72, .5, .5, hex, true);
      vertex([b[0] + tip*d.x, b[1] + tip*d.y, b[2] + tip*d.z], shade, .5, .5, hex, true);
      const p = start + i*2, q = start + ((i + 1) % sides)*2;
      index.push(p,q,p+1, q,q+1,p+1);
    }
  }

  // Fixed criss-crossed sprays. Raising the centre line gives the close
  // canopy volume and keeps the model readable from above and street level.
  function spray(center: Point, a: number, tilt: number, w: number, h: number, tone = 1, hex?: number, roll = 0) {
    tone *= .79 + .42 * variation();
    const c = Math.cos(a), s = Math.sin(a), dx = Math.cos(tilt), dy = Math.sin(tilt);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    function point(u: number, v: number, bulge: number) {
      const taper = needles ? (tilt > 1 ? 1 - .61*v : 1.14 - .32*v) : 1;
      const along = (2*v-1)*h, lateral = (2*u-1)*w*taper;
      const across = lateral*cr - bulge*sr, up = lateral*sr + bulge*cr;
      const forward = dx*along - dy*up;
      const y = center[1] + dy*along + dx*up;
      return vertex([center[0]+c*forward-s*across, y, center[2]+s*forward+c*across],
        tone * (.65 + (needles ? .61*v : .52*y)), u, v, hex);
    }
    const p = point(0,0,0);
    point(1,0,0);
    point(1,1,0);
    point(0,1,0);
    if (close) {
      const m = point(.5,.5,(.22 + variation() * .37)*w);
      for (let i = 0; i < 4; i++) tri(p+i, p+(i+1)%4, m);
    } else index.push(p,p+1,p+2, p,p+2,p+3);
  }

  function gem([x,y,z]: Point, rx: number, ry: number, rz: number, hex: number, sides = 4) {
    const top = vertex([x,y+ry,z], 1.34, .5, .5, hex);
    const bottom = vertex([x,y-ry,z], .55, .5, .5, hex);
    for (let i = 0; i < sides; i++) {
      const a = i * TAU / sides;
      const p = vertex([x+rx*Math.cos(a),y,z+rz*Math.sin(a)], 1, .5, .5, hex);
      const next = i === sides-1 ? top+2 : p+1;
      index.push(top,next,p, bottom,p,next);
    }
  }

  function fruit(stem: Point, [x, y, z]: Point, r: number, h: number, hex: number, sides: number) {
    const top = vertex(stem, .7, .5, .5, hex);
    const bottom = vertex([x, y - h, z], .58, .5, .5, hex);
    for (let i = 0; i < sides; i++) {
      const a = i * TAU / sides, dx = r * Math.cos(a), dz = r * Math.sin(a);
      const p = vertex([x + dx, y + .48 * h, z + dz], 1.16, .5, .5, hex);
      vertex([x + .86 * dx, y - .53 * h, z + .86 * dz], .9, .5, .5, hex);
      const next = i === sides - 1 ? top + 2 : p + 2;
      tri(top, next, p);
      tri(p, next, p + 1);
      tri(next, next + 1, p + 1);
      tri(bottom, p + 1, next + 1);
    }
  }

  function finish() {
    const geo = new THREE.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position,3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(color,3));
    geo.setAttribute('bark', new THREE.Float32BufferAttribute(bark,1));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();
    // Shade the canopy as a volume instead of lighting each thin leaf plane.
    const normal = new THREE.Vector3();
    for (let i = 0; i < bark.length; i++) {
      if (bark[i]) continue;
      normal.fromArray(position, i*3);
      normal.y = needles ? .37 : normal.y - .46;
      normal.normalize();
      geo.attributes.normal.setXYZ(i,normal.x,normal.y,normal.z);
    }
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
  return { close, random, vertex, tri, limb, spray, gem, fruit, finish };
}

export type TreeBuilder = ReturnType<typeof makeBuilder>;
