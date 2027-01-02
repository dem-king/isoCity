import * as THREE from 'three';
import type { Building } from '@/types/game';
import { createRideLayer } from './assetPacks/recreation/machines';
import { movingEquipment } from './assetPacks/recreation/schedule';
import { FORECOURT } from '../cityLife/civicPlans';
import { cutRooms } from './cutRooms';
import { bake } from './realisticAssets/geometry';
import { createRealisticMaterial } from './realisticAssets/material';
import type { Model } from './modelRegistry';
import { exteriorVariant, type Entrance } from '../entrances';
import { createDetailGeometry, createDetailMaterial, type DetailKind } from './detailGeometry';

export function detailKind(b: Building, gx: number, gz: number): DetailKind | undefined {
  if (b.style && b.style !== 'sprites4') return;
  return shellKind(b, gx, gz);
}

// Themed editions share the door position and silhouette with a new finish.
// Only the original sprite sheet selects the special bookshop and mansion.
export function shellKind(b: Building, gx: number, gz: number): DetailKind | undefined {
  const variant = exteriorVariant(b, gx, gz);
  return variant === 'bookshop' ? 'shop' : variant === 'standard' ? undefined : variant;
}

export interface DetailSite {
  kind: DetailKind | 'asset';
  design?: Model;
  style?: string;
  entrance?: Entrance;
  x: number;
  z: number;
  base: number;
  yaw: number;
  fence?: { length: number; rise: number };
  mirror?: 1 | -1;
  powered: boolean;
  // Only the lightweight shells are swapped. The retaining wall and driveway
  // stay in the regional batch as the camera moves.
  proxy: { mesh: THREE.InstancedMesh; start: number; heights: Float32Array }[];
}

export function showProxy(site: Pick<DetailSite, 'proxy'>, visible: boolean) {
  for (const { mesh, start, heights } of site.proxy) {
    const buffer = mesh.instanceMatrix;
    // Keep the original bounds. Moving parts below the scene also removes
    // them from picking, camera collision checks and the shadow pass.
    for (let i = 0; i < heights.length; i++) buffer.array[16 * (start + i) + 13] = visible ? heights[i] : -10000;
    buffer.addUpdateRange(start * 16, heights.length * 16);
    buffer.needsUpdate = true;
  }
}

const CAPACITY = 14;
const MEDIUM = 36;
const up = new THREE.Vector3(0, 1, 0);

const palettes: Record<string, [number, number, number]> = {
  'sprites4-harry': [0x9b8064, 0x41404d, 0x604e40],
  'sprites4-china': [0xe6d7be, 0x455b67, 0xaa3e2f],
  'sprites4-classics': [0xeccf9d, 0xb35838, 0xf6e9cf],
  'sprites4-enlightenment': [0xdac6af, 0x506178, 0x76513d],
  'sprites4-industrial': [0xb36643, 0x545e64, 0x635550],
  'sprites4-medeival': [0xb79a73, 0x623936, 0x4c3a2f],
  'hd-buildings': [0xffe6bd, 0x5d8796, 0x776b4d],
  'future-city': [0xc1d4e4, 0x6a8fad, 0x336d88],
};

function finishStyle(geometry: THREE.BufferGeometry, style: string, original: boolean) {
  const palette = palettes[style];
  if (!palette) return;
  const { surface, color, normal, position } = geometry.attributes;
  const tint = new THREE.Color(), paint = new THREE.Color();
  // Preserve windows, vegetation, water and lit signage. Recolour masonry,
  // cladding and trim once in linear colour space, retaining vertex shading.
  for (let i = 0; i < color.count; i++) {
    const skin = surface.getZ(i);
    const roof = original ? skin === 11 : skin === 13 || skin === 6;
    const frame = original ? skin === 16 : skin === 7 || skin === 8;
    const wall = original ? skin === 3 || skin === 10 || skin === 15 : (skin >= 3 && skin <= 5) || skin === 14;
    if (!roof && !frame && !wall && !(skin === 0 && position.getY(i) > .12)) continue;
    const base = palette[roof || (!wall && !frame && normal.getY(i) > .7) ? 1 : frame ? 2 : 0];
    tint.fromBufferAttribute(color, i).lerp(paint.setHex(base), frame ? .5 : .64);
    color.setXYZ(i, tint.r, tint.g, tint.b);
  }
}

// Geometry belongs to a single scene, shared between all lots of one variant.
// Transformations, power and inventory never need to rebake the shell.
function createBatch(site: DetailSite, material: THREE.Material, open: boolean, medium: boolean) {
  const mirrored = site.mirror === -1;
  let geometry: THREE.BufferGeometry;
  if (site.kind === 'asset') {
    const recreation = site.design!.id.startsWith('recreation:');
    const inUse = site.design!.type==='kiosk_photo' || (site.design!.id.startsWith('transport:') && 'portal' in site.design!) || recreation && ('portal' in site.design! || (!medium && movingEquipment(site.design!.type)));
    const design = site.design!;
    const forecourt = site.entrance?.forecourt;
    const civic = site.entrance?.civic;
    geometry = bake(k => {
      design.draw(k);
      if (!forecourt || !civic) return;
      const x = (civic.u + FORECOURT.across) * 20, z = (design.size / 2 - FORECOURT.inset) * 20;
      k.box(x, .248, z, 2.19, .191, 5.86, 0x767d80, 'concrete');
      for (const sign of [-1, 1]) k.box(x + sign * 1.04, .359, z, .076, .028, 5.75, 0xf0f0df);
      k.box(x, .388, z - 2.38, 1.91, .095, .23, 0xd9a539, 'metal');
      if (forecourt.emergency) {
        const bay = (civic.u - FORECOURT.emergencyAcross) * 20;
        k.box(bay, .248, z, 2.72, .191, 5.86, 0x984541, 'concrete');
        for (const sign of [-1, 1]) k.box(bay + sign * 1.28, .359, z, .095, .028, 5.75, 0xf3eddd);
        k.box(bay, .359, z, 1.68, .028, .52, 0xfffcf4);
        k.box(bay, .359, z, .52, .028, 1.68, 0xfffcf4);
      }
    }, { lod: medium ? 'far' : 'near', open: open || inUse, mirrored });
  } else {
    geometry = createDetailGeometry(site.kind, open, mirrored);
  }
  if (open && site.entrance && !site.entrance.bay && (site.kind === 'asset' || site.kind === 'tower')) {
    geometry = cutRooms(geometry, site.entrance, site.kind === 'tower');
  }
  if (site.style && site.style !== 'sprites4') finishStyle(geometry, site.style, !site.design);
  const capacity = medium ? MEDIUM : CAPACITY;
  const power = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
  geometry.setAttribute('electric', power.setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = 'Detail ' + (site.design?.id ?? site.kind) + (open ? ' open' : medium ? ' medium' : '');
  mesh.castShadow = !medium;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  let bytes = geometry.index?.array.byteLength ?? 0;
  for (const attr of Object.values(geometry.attributes)) bytes += attr.array.byteLength;
  return { mesh, power, bytes };
}

export function createDetailBuildings(parent: THREE.Group, regionSize: number) {
  const regions = new Map<number, DetailSite[]>();
  const distant = new Map<number, DetailSite[]>();
  const batches = new Map<string, ReturnType<typeof createBatch>>();
  let walkable = new Set<DetailSite>();
  const night = { value: 0 };
  const materials = [createDetailMaterial(night), createRealisticMaterial(night), createRealisticMaterial(night, true)];
  const transform = new THREE.Matrix4(), projection = new THREE.Matrix4(), lastView = new THREE.Matrix4();
  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere();
  let active = new Map<DetailSite, boolean>();
  const rides = createRideLayer(parent, materials[1], CAPACITY);
  let columns = 0;
  let previousCamera: THREE.PerspectiveCamera | undefined;
  let wasMobile = false, pending = false;
  let totalBytes = 0;

  function switchTo(next: Map<DetailSite, boolean>, refresh = false) {
    if (!refresh && active.size === next.size && [...active].every(([site, mid]) => next.get(site) === mid)) return false;
    for (const site of active.keys()) if (!next.has(site)) showProxy(site, true);
    for (const { mesh } of batches.values()) mesh.count = 0;
    let built = 0;
    pending = false;
    for (const [site, medium] of next) {
      const open = walkable.has(site);
      const key = (site.style ?? 'sprites4') + '/' + (site.design?.id ?? site.kind) + (open ? '-open' : medium ? '-mid' : '') + (site.entrance?.forecourt ? '-lot' : '') + (site.mirror === -1 ? '-mirror' : '');
      let batch = batches.get(key);
      if (!batch) {
        // Keep the existing regional instance until its replacement is ready.
        if (medium && built >= (wasMobile ? 1 : 3) && !active.has(site)) {
          next.delete(site);
          pending = true;
          continue;
        }
        batch = createBatch(site, materials[site.design ? medium ? 2 : 1 : 0], open, medium);
        built++;
        totalBytes += batch.bytes;
        parent.add(batch.mesh);
      } else batches.delete(key);
      batches.set(key, batch);
      const { mesh, power } = batch;
      transform.makeRotationAxis(up, site.yaw).setPosition(site.x, site.base, site.z);
      if (site.fence) {
        // 所有围栏模型沿局部 X 轴跨一格。只改变这一列，使横杆贴坡、立柱保持竖直。
        transform.elements[0] *= site.fence.length;
        transform.elements[1] = site.fence.rise;
        transform.elements[2] *= site.fence.length;
      }
      mesh.setMatrixAt(mesh.count, transform);
      power.setX(mesh.count++, Number(site.powered));
      if (!active.has(site)) showProxy(site, false);
    }
    const limit = (wasMobile ? 12 : 40) * 1024 * 1024;
    for (const [key, { mesh, power, bytes }] of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) {
        if (totalBytes > limit || batches.size > (wasMobile ? 36 : 96)) {
          mesh.removeFromParent();
          mesh.geometry.dispose();
          mesh.dispose();
          totalBytes -= bytes;
          batches.delete(key);
        }
        continue;
      }
      mesh.boundingBox = null;
      mesh.computeBoundingSphere();
      mesh.instanceMatrix.needsUpdate = power.needsUpdate = true;
    }
    active = next;
    return true;
  }

  function update(camera: THREE.PerspectiveCamera, mobile: boolean, force = false): boolean {
    camera.updateMatrixWorld();
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!force && !pending && previousCamera && wasMobile === mobile && lastView.equals(projection)) return false;
    lastView.copy(projection);
    previousCamera = camera;
    wasMobile = mobile;
    const eye = camera.position;
    const range = mobile ? 8 : 13;
    const mediumRange = mobile ? 11 : 19;
    if ((eye.y > mediumRange * 1.22 + 6 && !walkable.size) || !regions.size) {
      pending = false;
      return active.size > 0 && switchTo(new Map());
    }
    frustum.setFromProjectionMatrix(projection);
    const nearby: { site: DetailSite; score: number; close: boolean }[] = [];
    // Only inspect neighbouring chunks. A wider exit radius and a priority
    // bonus for existing instances prevent flicker near a distance/budget tie.
    // A runway origin can be over five chunks from the camera. Include
    // only those distant chunks which actually contain a long site.
    const reach = mediumRange * 1.22 + 12;
    const firstX = Math.max(0, Math.floor((eye.x - reach) / regionSize));
    const firstZ = Math.max(0, Math.floor((eye.z - reach) / regionSize));
    const endX = Math.min(columns - 1, Math.floor((eye.x + reach) / regionSize));
    const endZ = Math.min(columns - 1, Math.floor((eye.z + reach) / regionSize));
    const groups:DetailSite[][]=[];
    for (let z = firstZ; z <= endZ; z++) for (let x = firstX; x <= endX; x++) {
      const group=regions.get(z*columns+x);
      if(group) groups.push(group);
    }
    for(const long of distant.values()) if(!groups.includes(long)) groups.push(long);
    for (const sites of groups) {
      if (!sites) continue;
      for (const site of sites) {
        const keep = active.has(site);
        const size = site.design?.size ?? 1;
        const tower = site.kind === 'tower' || /tower|office_high|apartment_high/.test(site.design?.type ?? '');
        const small = !tower && site.kind !== 'villa' && size === 1;
        const h = tower ? 1.05 : small ? .25 : Math.min(size,5) * .29;
        sphere.center.set(site.x, site.base + h, site.z);
        const distance = size<4?sphere.center.distanceToSquared(eye):
          Math.max(0,Math.abs(eye.x-site.x)-size/2)**2+
          Math.max(0,Math.abs(eye.z-site.z)-(site.design?.depth??size)/2)**2+
          Math.max(0,Math.abs(eye.y-site.base)-h)**2;
        const threshold = range * (small ? .72 : 1) * (active.get(site) === false ? 1.22 : 1);
        const close = distance <= threshold * threshold;
        if (!close && (!site.design || distance > (mediumRange * (keep ? 1.15 : 1)) ** 2)) continue;
        sphere.radius = (tower ? 2.45 : small ? .86 : Math.max(1.49, size * .84)) + (keep ? .5 : 0);
        if (frustum.intersectsSphere(sphere)) nearby.push({ site, score: distance * (keep ? .8 : 1), close });
      }
    }
    nearby.sort((a, b) => a.score - b.score);
    const selected = new Map<DetailSite, boolean>();
    for (const site of walkable) selected.set(site, false);
    let near = selected.size, mid = 0;
    for (const { site, close } of nearby) {
      if (walkable.has(site)) continue;
      if (close && near < (mobile ? 5 : CAPACITY)) {
        selected.set(site, false);
        near++;
      } else if (site.design && mid < (mobile ? 12 : MEDIUM)) {
        selected.set(site, true);
        mid++;
      }
    }
    return switchTo(selected, force);
  }

  return {
    update,
    updateRides(actors: Parameters<typeof rides>[1]) { return rides(active, actors); },
    setWalkable(sites: Set<DetailSite>, camera: THREE.PerspectiveCamera, mobile: boolean) {
      if (walkable.size === sites.size && [...walkable].every(site => sites.has(site))) return;
      walkable = sites;
      update(camera, mobile, true);
    },
    relight(value: number) { night.value = value; },
    replace(key: number, sites: DetailSite[]) {
      for (const site of regions.get(key) ?? []) walkable.delete(site);
      if(sites.some(s=>(s.design?.size??0)>12)) distant.set(key,sites); else distant.delete(key);
      if (sites.length) regions.set(key, sites);
      else regions.delete(key);
    },
    sync(size: number, darkness: number) {
      night.value = darkness;
      if (size < columns) for (const key of regions.keys()) if (key >= size * size) {
        for (const site of regions.get(key)!) walkable.delete(site);
        regions.delete(key); distant.delete(key);
      }
      columns = size;
      if (previousCamera) update(previousCamera, wasMobile, true);
    },
  };
}
