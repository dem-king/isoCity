import * as THREE from 'three';
import { DECOR_SHEETS, getDecorDefinitionsByCategory } from '@/games/isocity/types/decorations';
import { designs } from '@/components/game/roam/gardenModels';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createRealisticMaterial } from '@/components/game/roam/realisticAssets/material';
import { treePreview } from '@/components/game/roam/vegetation';

const { rows, cols } = DECOR_SHEETS.trees;
const items = getDecorDefinitionsByCategory('nature');
const cell = 320;
const resolution = 896;
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(resolution, resolution);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 10);
const sun = new THREE.DirectionalLight(0xffefd3, 2.85);
sun.position.set(-1.75, 4, 3.5);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -.00012;
sun.shadow.normalBias = .001;
const sunOffset = sun.position.clone();
const rim = new THREE.DirectionalLight(0xfff9cd, 1.12);
rim.position.set(1, 1.8, -2);
scene.add(sun, sun.target, rim, new THREE.HemisphereLight(0xe9f6ff, 0xf3dbbe, 1.75));

function canvas(width: number, height: number) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const ctx = element.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}
const sheet = canvas(cols * cell, rows * cell);
const frame = canvas(resolution, resolution);
const gardenMaterial = createRealisticMaterial();

function gardenPreview(type: string) {
  const design = designs.find(d => d.type === type);
  if (!design) throw Error('Missing garden design ' + type);
  return new THREE.Mesh(bake(design.draw, { lod: 'near' }), gardenMaterial);
}

// Keep the fruit visible under the canopy and separate the bamboo culms.
const angles: Record<string, [yaw: number, pitch: number]> = {
  tree_coconut: [.16, .065], tree_banana: [.3, .24], tree_bamboo: [1.11, .26],
  topiary_elephant: [.48, .29], flower_pot: [.64, .5],
};

// Fit the visible foliage, excluding transparent areas of leaf cards.
function render(type: string) {
  const tree = type.startsWith('tree_');
  const model = tree ? treePreview(type) : gardenPreview(type);
  model.castShadow = model.receiveShadow = true;
  scene.add(model);
  const bounds = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
  // Fit the shadow map to each subject, from a small pot to a mature redwood.
  const radius = bounds.radius * 1.04;
  sun.target.position.copy(bounds.center);
  sun.position.copy(bounds.center).add(sunOffset);
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 2, far: 8 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .002 * radius;
  const [yaw, pitch] = angles[type] ?? [.64, tree ? .27 : type.startsWith('topiary_') ? .32 : .61];
  camera.position.set(Math.sin(yaw), Math.tan(pitch), Math.cos(yaw)).normalize().multiplyScalar(3).add(bounds.center);
  camera.lookAt(bounds.center);
  camera.zoom = .98 / bounds.radius;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  scene.remove(model);
  model.geometry.dispose();
  if (model.material !== gardenMaterial) {
    model.material.map?.dispose();
    model.material.dispose();
  }

  frame.clearRect(0, 0, resolution, resolution);
  frame.drawImage(renderer.domElement, 0, 0);
  const pixels = frame.getImageData(0, 0, resolution, resolution).data;
  let left = resolution, right = 0, top = resolution, bottom = 0;
  for (let y = 0; y < resolution; y++) for (let x = 0; x < resolution; x++) {
    if (pixels[(y * resolution + x) * 4 + 3] < 16) continue;
    left = Math.min(left, x); right = Math.max(right, x + 1);
    top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  if (left >= right || top >= bottom) throw Error('Empty image ' + type);
  const w = right - left, h = bottom - top;
  const scale = cell * .9 / Math.max(w, h);
  const x = (cell - w * scale) / 2, y = (cell - h * scale) / 2 - .012 * cell;
  const base = new THREE.Vector3().project(camera);
  const rootX = x + ((base.x + 1) * resolution / 2 - left) * scale;
  const rootY = y + ((1 - base.y) * resolution / 2 - top) * scale;
  if (type === 'hedge_block' || (type.startsWith('flower_') && type !== 'flower_pot')) {
    // A ground-hugging bed casts a short shadow matching its footprint.
    sheet.shadowColor = 'rgba(24,38,19,.5)';
    sheet.shadowOffsetX = 3;
    sheet.shadowOffsetY = 6;
    sheet.shadowBlur = 9;
  } else {
    sheet.save();
    sheet.translate(rootX, rootY);
    sheet.scale(cell * (tree ? .26 : .4), cell * (tree ? .054 : .116));
    const contact = sheet.createRadialGradient(0, 0, 0, 0, 0, 1);
    contact.addColorStop(0, 'rgba(24,38,19,.41)');
    contact.addColorStop(1, 'rgba(24,38,19,0)');
    sheet.fillStyle = contact;
    sheet.fillRect(-1, -1, 2, 2);
    sheet.restore();
  }
  sheet.drawImage(frame.canvas, left, top, w, h, x, y, w * scale, h * scale);
}

const occupied = new Set<number>();
for (const { type, sheet: id, row, col } of items) {
  if (id !== 'trees' || row === undefined || col === undefined || row >= rows || col >= cols ||
      occupied.has(row * cols + col)) throw Error('Invalid tree sheet cell ' + type);
  occupied.add(row * cols + col);
  sheet.save();
  sheet.translate(col * cell, row * cell);
  sheet.beginPath();
  sheet.rect(0, 0, cell, cell);
  sheet.clip();
  render(type);
  sheet.restore();
  const cellData = sheet.getImageData(col * cell, row * cell, cell, cell).data;
  if (!cellData.some((value, i) => i % 4 === 3 && value === 255)) throw Error('Empty cell ' + type);
}
document.body.textContent = sheet.canvas.toDataURL();
if (location.search === '?preview') {
  const step = cell + 52;
  const preview = canvas(cols * cell, rows * step);
  preview.fillStyle = '#f6f7f0';
  preview.fillRect(0, 0, preview.canvas.width, preview.canvas.height);
  preview.font = '500 24px "PingFang SC", sans-serif';
  preview.textAlign = 'center';
  preview.fillStyle = '#284537';
  for (let row = 0; row < rows; row++) {
    const line = items.filter(item => item.row === row).sort((a, b) => a.col! - b.col!);
    line.forEach(({ name, col }, i) => {
      const x = Math.round(((i + .5) * cols / line.length - .5) * cell), y = row * step;
      preview.drawImage(sheet.canvas, col! * cell, row * cell, cell, cell, x, y, cell, cell);
      preview.fillText(name, x + cell / 2, y + cell + 20);
    });
  }
  document.body.textContent += '\n' + preview.canvas.toDataURL();
}
