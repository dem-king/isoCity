import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { roadHeightAt } from '../terrainProjection';
import type { Instance } from './landscape';

export type GuideSign = {
  x: number; z: number; y: number;
  tx: number; tz: number;
  kind: 'entrance' | 'exit' | 'diverge' | 'link';
};

const sheets = new Map<GuideSign['kind'], THREE.CanvasTexture>();
const SIGN_CENTER = .305;
const BACKING_HEIGHT = .125;
export const GUIDE_SIGN_TOP = SIGN_CENTER + BACKING_HEIGHT / 2;

function signFace(kind: GuideSign['kind']) {
  // Regions dispose their own material. Share the source artwork across rebuilds.
  const sheet = sheets.get(kind);
  if (sheet) return sheet.clone();
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#00744d';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = ctx.fillStyle = '#fafffc';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.strokeRect(8, 8, 496, 176);
  ctx.textAlign = 'center';
  ctx.font = 'bold 88px "PingFang SC","Microsoft YaHei",sans-serif';
  ctx.fillText(kind === 'link' ? '联 络' : kind === 'entrance' ? '入 口' : '出 口', 183, 107);
  ctx.font = 'bold 40px Arial,sans-serif';
  ctx.fillText(kind === 'link' ? 'CONNECTOR' : kind === 'entrance' ? 'ENTRANCE' : 'EXIT', 183, 156);
  ctx.translate(399, 96);
  if (kind === 'diverge') ctx.rotate(Math.PI / 4);
  ctx.beginPath();
  ctx.moveTo(-14, 58);
  ctx.lineTo(-14, -4);
  ctx.lineTo(-49, -4);
  ctx.lineTo(0, -62);
  ctx.lineTo(49, -4);
  ctx.lineTo(14, -4);
  ctx.lineTo(14, 58);
  ctx.fill();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  sheets.set(kind, map);
  return map.clone();
}

/** One batch per kind of sign. The green face points upstream, the grey backing faces away. */
export function addGuideSigns(group: THREE.Group, grid: Tile[][], signs: GuideSign[], structures: Instance[]) {
  if (!signs.length) return;
  for (const kind of ['entrance', 'exit', 'diverge', 'link'] as const) {
    const batch = signs.filter(s => s.kind === kind);
    if (!batch.length) continue;
    const map = signFace(kind);
    const faces = new THREE.InstancedMesh(new THREE.PlaneGeometry(.32, .12),
      new THREE.MeshBasicMaterial({ color: map ? 0xffffff : 0x00744d, map, toneMapped: false }), batch.length);
    faces.name = 'Highway ' + kind;
    const matrix = new THREE.Matrix4();
    for (const [i, { x, z, y, tx, tz }] of batch.entries()) {
      const base = y + roadHeightAt(grid, x, z, true) * TERRAIN_STEP_3D;
      const yaw = Math.atan2(-tx, -tz);
      const px = x - tz * .177, pz = z + tx * .177;
      const mid = base + SIGN_CENTER;
      structures.push(
        [px, base + .028, pz, .026, .056, .031, 0x737e83, yaw],
        [px, base + .177, pz, .013, .354, .013, 0x98a5a9, yaw],
        [x - tz * .014, mid + .034, z + tx * .014, .343, .011, .012, 0x969da4, yaw],
        [x - tz * .014, mid - .035, z + tx * .014, .343, .011, .012, 0x838d90, yaw],
        [x - tx * .011, mid, z - tz * .011, .325, BACKING_HEIGHT, .009, 0xb9c4c6, yaw],
      );
      faces.setMatrixAt(i, matrix.makeRotationY(yaw).setPosition(x - tx * .016, mid, z - tz * .016));
    }
    group.add(faces);
  }
}
