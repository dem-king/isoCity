import * as THREE from 'three';
import { noiseSource, TAU } from './builder';

export type LeafKind = 'broadleaf' | 'smallleaf' | 'blossom' | 'magnolia' | 'dogwood' | 'willow' | 'bamboo' | 'conifer' | 'banana' | 'palm';

export const LEAF_SIZE = 256;
const leafMaps = new Map<LeafKind, THREE.DataTexture>();
// Paint shared cutouts in linear RGB. A clone shares its source with
// every region and LOD but can be disposed independently with its material.
export function leafMap(species: LeafKind): THREE.DataTexture {
  const cached = leafMaps.get(species);
  if (cached) return cached.clone();
  const data = new Uint8ClampedArray(LEAF_SIZE ** 2 * 4);
  const random = noiseSource(193);
  // Midtone RGB outside the silhouette prevents a black halo in mip levels.
  for (let i = 0; i < data.length; i += 4) data[i] = data[i+1] = data[i+2] = 119;

  // Tapered strokes from a to b, shaded across the midrib.
  function blade(x: number, y: number, dx: number, dy: number, width: number, tone: number) {
    const length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length;
    const left = Math.max(0, Math.floor(x + Math.min(dx, 0) - width));
    const top = Math.max(0, Math.floor(y + Math.min(dy, 0) - width));
    const right = Math.min(LEAF_SIZE, x + Math.max(dx, 0) + width);
    const bottom = Math.min(LEAF_SIZE, y + Math.max(dy, 0) + width);
    for (let j = top; j < bottom; j++) for (let i = left; i < right; i++) {
      const t = ((i-x)*ux + (j-y)*uy) / length, d = (j-y)*ux - (i-x)*uy;
      if (Math.abs(d) > 4 * width * t * (1-t)) continue;
      const k = (j * LEAF_SIZE + i) * 4;
      const light = tone * (.58 + .5*t + (d > 0 ? .23 : 0));
      data[k] = light * (.74 + light * .0017);
      data[k+1] = light;
      data[k+2] = light * (1.19 - light * .0013);
      data[k+3] = 255;
    }
  }
  if (species === 'banana') {
    // Smooth margins, fine oblique ribs and a few tears following the venation.
    const tears = [-.67, -.32, -.21, .22, .43, .76, .86];
    for (let y = 0; y < LEAF_SIZE; y++) for (let x = 0; x < LEAF_SIZE; x++) {
      const t = y / 255, d = (x - 128) / 115;
      const rib = t - Math.abs(d) * .11;
      if (Math.abs(d) > Math.sin(t * Math.PI) ** .55 * (1 - .16*t)) continue;
      if (Math.abs(d) > .21 && tears.some(r => r*d > 0 && Math.abs(rib - Math.abs(r)) < .018 * (Math.abs(d)-.18))) continue;
      const g = 116 + 27 * t + 14 * Math.sin(230 * rib) + (d < 0 ? 13 : -18) + 10 * random();
      const p = 4 * (y*256 + x);
      data[p] = g * .92;
      data[p+1] = g;
      data[p+2] = g * .69;
      data[p+3] = 255;
    }
    blade(128,-100,0,355,4,210);
  } else if (species === 'bamboo' || species === 'willow') {
    const bamboo = species === 'bamboo';
    // Multiple long, fine shoots. Weeping tips taper into separate filaments.
    const n = bamboo ? 7 : 12;
    for (let i=0; i<n; i++) {
      const edge = (i / (n - 1) - .5) * 2;
      const x = 128 + edge * (bamboo ? 8 : 85), dx = edge * (bamboo ? 81 : 13);
      const h = (248 - Math.abs(edge) * (bamboo ? 86 : 50)) * (.86 + random() * .14);
      blade(x,-12,dx,h+13,1.8,130);
      for (let j = 0; j < (bamboo ? 11 : 20); j++) {
        const f = random() * .86;
        const side = j%2 ? 1 : -1;
        blade(x+f*dx, f*h, dx*.16+side*(bamboo ? 42 : 21)*(.4+random()), (bamboo ? 68 : 40) * (.5+random()),
          bamboo ? 5.2 : 3.2, 73+random()*121);
      }
    }
  } else if (species !== 'palm' && species !== 'conifer') {
    // Leaf fans have a shared light level, with smaller, brighter outer tips.
    const small = species === 'smallleaf' || species === 'dogwood';
    const count = species === 'blossom' ? 270 : small ? 205 : 139;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4, r = Math.sqrt(i / count) * (78 + 27 * random());
      const x = 128 + r * Math.cos(angle), y = 128 + r * Math.sin(angle);
      const light = 15 + 188 * random() + .41 * r;
      if (species === 'blossom') {
        // 樱花和蓝花楹的近景花簇宽约 2–3 米，每朵约占 3–6 个纹素。
        for (let j = 0; j < 17; j++) {
          const cx = x + (random()-.5)*25, cy = y + (random()-.5)*25;
          const size = 1.5 + random()*1.5;
          for (let petal = 0; petal < 5; petal++) {
            const a = petal * TAU / 5 + j;
            blade(cx,cy,Math.cos(a)*size,Math.sin(a)*size,size*.52,light+26+random()*69);
          }
        }
        continue;
      }
      const scale = small ? .55 : .72;
      for (let j = 0; j < 12; j++) {
        const a = j * 2.4 + random(), size = (10 + 16 * random()) * scale;
        blade(x, y, size * Math.cos(a), size * Math.sin(a), (2 + 3 * random()) * scale, light + random() * 79);
      }
    }
    // Keep fine white flowers visible between the modelled branch tips. Tint
    // the foliage before painting the petals so both survive mip filtering.
    if (species === 'magnolia' || species === 'dogwood') {
      const large = species === 'magnolia';
      const green = new THREE.Color(large ? 0x466733 : 0x62833c);
      for (let i = 0; i < data.length; i += 4) {
        data[i] *= green.r;
        data[i+1] *= green.g;
        data[i+2] *= green.b;
      }
      const blooms = large ? 22 : 48, petals = large ? 6 : 4;
      for (let i = 0; i < blooms; i++) {
        const a = i * 2.4, r = Math.sqrt((i + .5) / blooms) * (80 + 20 * random());
        const x = 128 + r * Math.cos(a), y = 128 + r * Math.sin(a);
        const size = (large ? 10 : 5) * (.8 + .32 * random());
        const light = 117 + 92 * random();
        for (let p = 0; p < petals; p++) {
          const angle = a + p * TAU / petals;
          blade(x, y, size * Math.cos(angle), size * Math.sin(angle), size * (large ? .34 : .46), light);
        }
        blade(x-1, y, 2.5, 0, 1.3, 68);
      }
    }
  } else {
    const palm = species === 'palm';
    blade(128, -20, 0, 291, 5, 147);
    const count = palm ? 48 : 17;
    for (const side of [-1, 1]) for (let i = 0; i < count; i++) {
      const y = 3 + 218 * (i + random() * .78) / count;
      const dx = side * (palm ? 99 : 82) * (.65 + random() * .5) * Math.sin((.12 + y/263)*Math.PI) ** .68;
      const dy = 18 + Math.min(226-y, random() * 49);
      const shade = 49 + random() * 159;
      blade(128, y, dx, dy, palm ? 4.6 : 3.9, shade);
      if (!palm) for (let j = 0; j < 33; j++) {
        const t = random(), a = -1 + random() * 2.4;
        blade(128 + dx*t, y + dy*t, side * 26 * Math.cos(a), 14 * Math.sin(a), 1.68, shade + t*62 + 44*random());
      }
    }
  }
  // Trunks use a constant UV in an opaque patch, including in shadow passes.
  for (let j = 127; j <= 128; j++) data.fill(255, (j * LEAF_SIZE + 127) * 4, (j * LEAF_SIZE + 129) * 4);
  const map = new THREE.DataTexture(new Uint8Array(data.buffer), LEAF_SIZE, LEAF_SIZE);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  leafMaps.set(species, map);
  return map.clone();
}
