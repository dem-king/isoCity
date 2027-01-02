import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { type Species, speciesTable, treeGeometry } from '@/components/game/roam/trees/species';

// Find connected patches of fixed-colour geometry. Measure the rendered
// vertices in metres, independent of face order and tessellation density.
function details(type: Species) {
  const { heightM, crownM } = speciesTable[type];
  const geo = treeGeometry(type, true);
  const { position, color, bark, uv } = geo.attributes;
  const scale = new Vector3(crownM, heightM, crownM);
  const adjacent = new Map<number, number[]>();
  const indices = geo.index!.array;
  for (let i = 0; i < indices.length; i++) {
    const v = indices[i];
    if (bark.getX(v) !== 2) continue;
    if (!adjacent.has(v)) adjacent.set(v, []);
    adjacent.get(v)!.push(indices[i % 3 === 2 ? i - 2 : i + 1]);
  }
  const parts: { diameter: number; width: number; height: number }[] = [];
  for (const root of adjacent.keys()) {
    const vertices = new Set([root]);
    for (const i of vertices) {
      for (const j of adjacent.get(i)!) vertices.add(j);
      adjacent.delete(i);
    }
    // Measure individual petals and fruit, excluding textured bunches.
    // The full length of a wisteria spray defines the size of one raceme.
    if (type !== 'tree_wisteria' && [...vertices].some(i => uv.getX(i) !== .5)) continue;
    // Plumeria also has individually modelled green leaves.
    if (type === 'tree_frangipani' && ![...vertices].some(i => color.getX(i) > .85)) continue;
    const pts = [...vertices].map(i => new Vector3().fromBufferAttribute(position, i).multiply(scale));
    const box = new Box3().setFromPoints(pts);
    let diameter = 0, width = 0;
    for (const a of pts) for (const b of pts) {
      diameter = Math.max(diameter, a.distanceTo(b));
      width = Math.max(width, Math.hypot(a.x - b.x, a.z - b.z));
    }
    parts.push({ diameter, width, height: box.max.y - box.min.y });
  }
  geo.dispose();
  return parts;
}

function check(type: Species, minimum: number, dimension: 'diameter' | 'width' | 'height', low: number, high: number) {
  const parts = details(type);
  assert.ok(parts.length >= minimum, type + ' 花果过少');
  for (const part of parts) {
    const cm = part[dimension] * 100;
    assert.ok(cm >= low && cm <= high, `${type} ${dimension} ${cm.toFixed(1)} cm，预期 ${low}–${high} cm`);
  }
}

check('tree_fruit', 16, 'width', 8, 10.5);
check('tree_coconut', 4, 'width', 19, 28);
check('tree_coconut', 4, 'height', 25, 36);
check('tree_dogwood', 30, 'diameter', 7, 12);
check('tree_magnolia', 20, 'diameter', 16, 26);
check('tree_frangipani', 18, 'diameter', 7, 11);
// Each wisteria raceme is represented by several crossing, tapered sprays.
check('tree_wisteria', 42, 'height', 27, 56);
check('tree_wisteria', 42, 'width', 7, 14);
console.log('✓ 近景苹果与椰子、白玉兰、四照花、鸡蛋花和紫藤花穗的实际尺寸');
