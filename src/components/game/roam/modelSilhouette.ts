import type { Builder } from './realisticAssets/geometry';
import type { Sculpt, Skin } from './realisticAssets/kit';
import type { Model } from './modelRegistry';

type Shape = 'wall' | 'box' | 'roof' | 'crown' | 'drum' | 'cone';
interface Volume {
  x: number; z: number; y: number; w: number; h: number; d: number;
  yaw: number; shape: Shape; skin: Skin; color: number; weight: number;
}
const silhouettes = new WeakMap<Builder, Volume[]>();
const blank = () => {};

/** Read the architect's masses before tessellation. Keep the principal wings,
 * podium, roof and skyline in the existing instanced regional buffers even at
 * map altitude. No mesh, texture or cloned scene graph per building. */
export function silhouette(model: Model): readonly Volume[] {
  const cached = silhouettes.get(model.draw);
  if (cached) return cached;
  const parts: Volume[] = [];
  let ox = 0, oy = 0, oz = 0, yaw = 0;
  let ceiling = 0;
  // Cabinets, carts and signs are measured in metres and can be much smaller
  // than the minimum mass of a building wing. Still cap regional batch size.
  const minWeight = model.id.startsWith('streets:') || model.id.startsWith('local:') ? .04 : 4;
  function emit(shape: Shape, u: number, y: number, v: number, w: number, h: number, d: number,
                color: number, skin: Skin = 'plain', a = 0) {
    if (w <= 0 || h <= 0 || d <= 0) return;
    const floor = oy + y - h / 2;
    const roof = shape === 'roof';
    const wall = shape === 'box' && h >= 2.45 && w >= 2 && d >= 2 && skin !== 'grass' && skin !== 'leaf';
    if (wall) shape = 'wall';
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const x = ox + u * c + v * s, z = oz - u * s + v * c;
    // Large horizontal surfaces are visible from above, even on a flat roof.
    // Thin upright frames and individual window panes belong to closer LODs.
    const weight = (w * d * Math.max(.58, h) + Math.min(w, d) * h * 2) *
      (roof ? 1.7 : shape === 'crown' ? .26 : 1);
    if (weight < minWeight) return;
    parts.push({ shape, x: x / 20, z: z / 20, y: floor / 20, w: w / 20, h: h / 20, d: d / 20,
      yaw: yaw + a, color, skin, weight });
  }
  const kit: Sculpt = {
    near: false, open: false, mirrored: false,
    at(x, y, z, angle, draw) {
      const px = ox, py = oy, pz = oz, previous = yaw;
      ox += Math.cos(yaw) * x + Math.sin(yaw) * z;
      oz += Math.cos(yaw) * z - Math.sin(yaw) * x;
      oy += y;
      yaw += angle;
      draw();
      ox = px; oy = py; oz = pz; yaw = previous;
    },
    box(x, y, z, w, h, d, color, skin, angle) { emit('box', x, y, z, w, h, d, color, skin, angle); },
    roof(x, base, z, w, h, d, color, skin, _inset, angle) {
      emit('roof', x, base + h / 2, z, w, h, d, color, skin ?? 'tile', angle);
    },
    ball(x, y, z, w, h, d, color, skin) { emit('crown', x, y, z, w, h, d, color, skin ?? 'leaf'); },
    tree(x, y, z, h, color) { emit('crown', x, y + h * .53, z, h * .6, h, h * .6, color ?? 0x59864c, 'leaf'); },
    drum(x, y, z, w, h, color, skin, top = w) {
      emit(top < w / 3 ? 'cone' : 'drum', x, y, z, w, h, w, color, skin);
    },
    face(points) { for (const p of points) ceiling = Math.max(ceiling, (oy + p[1]) / 20); },
    win: blank, hvac: blank, rail: blank, beam: blank,
  };
  model.draw(kit);
  const limit = model.size === 1 ? 7 : 12;
  const chosen = parts.sort((a, b) => b.weight - a.weight).slice(0, limit);
  const top = chosen.reduce((v, p) => Math.max(v, p.y + p.h), 0);
  // A twisted or vaulted shell may be built entirely out of facade polygons.
  // Never leave a mast dangling above an omitted tower or lose its height.
  if (ceiling > top + .38 && ceiling > 1) {
    const w = model.size * .48;
    emit('drum', 0, ceiling * 10, 0, w * 20, ceiling * 20, w * 20, 0x52748a, 'curtain');
    chosen.push(parts[parts.length - 1]);
  }
  silhouettes.set(model.draw, chosen);
  return chosen;
}
