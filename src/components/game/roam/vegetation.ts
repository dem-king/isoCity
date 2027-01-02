import { buildingTiles } from '@/games/isocity/freeBuildings';
import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { MAX_FREE_SIZE, lotCells } from '@/games/isocity/freeLots';
import { buildingLot } from '../roadsideLots';
import { buildingEntrance } from '../entrances';
import type { TileRegion } from './landscape';
import { cameraFloorLevel } from './camera';
import { wetTile } from './riverBank';
import { radial, TAU } from './trees/builder';
import { LEAF_SIZE, leafMap } from './trees/leaves';
import { type Species, speciesTable, treeGeometry } from './trees/species';

type TreeMesh = THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
export type TreeSite = {
  x: number; z: number; base: number; height: number; width: number; yaw: number;
  species: Species; color: number;
  mesh?: TreeMesh; index?: number;
};

const greens = [0x508245, 0x628a46, 0x417045, 0x7d943f, 0x597e3a, 0x729548];
const evergreens = [0x355f42, 0x48744c, 0x476d50, 0x526c40];
const METRES_PER_TILE = 20;

export function isTreeSpecies(type: string): type is Species {
  return Object.hasOwn(speciesTable, type);
}

export function treeSite(x: number, z: number, base: number, height: number, seed: number, type: string): TreeSite {
  // Wild groves keep two batches per region. Manually planted species use
  // their own silhouette at both distances, even when they share leaf pixels.
  const planted = isTreeSpecies(type);
  const species: Species = planted ? type : seed < .23 ? 'tree_pine' : 'tree_oak';
  const design = speciesTable[species];
  const palette = species === 'tree_pine' ? evergreens : greens;
  const color = planted ? design.color : palette[Math.floor(seed * palette.length) % palette.length];
  const width = height * design.crownM / design.heightM * (1 + .04 * Math.sin(seed * 43));
  return { x, z, base, height, width, yaw: (seed * 23 % 1) * TAU, color, species };
}

function plantedTreeSite(x: number, z: number, base: number, age: number, seed: number, species: Species) {
  const height = speciesTable[species].heightM * (.85 + .3 * age) / METRES_PER_TILE;
  return treeSite(x, z, base, height, seed, species);
}

// 保留每格原树。同种相邻才补齐行列，四角都种满才补林地内部。
// 以相邻格为边界，不跨过步道、河岸或未种植的空地，分区独立生成。
export function plantRow(trees: TreeSite[], grid: Tile[][], paths: Set<number>, x: number, z: number,
                         species: Species, rand: (salt: number) => number) {
  const reserved = (i: number, j: number) => paths.has(j * grid.length + i);
  const matching = (i: number, j: number) => grid[j]?.[i]?.building.type === species &&
    !reserved(i, j) && !wetTile(grid[j][i]);
  function add(i: number, j: number, salt: number) {
    const base = cameraFloorLevel(grid, i, j) * TERRAIN_STEP_3D;
    trees.push(plantedTreeSite(i, j, base, rand(4 + salt), rand(3 + salt), species));
  }
  const inset = reserved(x, z) ? .266 : 0;
  add(x + inset, z + inset, 0);
  if (inset || wetTile(grid[z][x])) return;

  // 小冠树每边各补一株（株距 6.67 米），大冠树仅向正方向补一株。
  // 后者偏离格界 0.1 米，保证树干唯一归属，拾取和拆除不会越界。
  const small = speciesTable[species].crownM <= 6.5;
  const step = small ? 1 / 3 : .495;
  for (let dz = small ? -1 : 0; dz <= 1; dz++) {
    if (dz && !matching(x, z + dz)) continue;
    for (let dx = small ? -1 : 0; dx <= 1; dx++) {
      if ((!dx && !dz) || (dx && !matching(x + dx, z)) || (dx && dz && !matching(x + dx, z + dz))) continue;
      add(x + dx * step, z + dz * step, 2 * (5 + dx + 3 * dz));
    }
  }
}

// The approach contains a sidewalk, optional intermediate cells, gate and
// doorstep. Only the intermediate cells can cross an undeveloped green lot.
export function footpathCells(grid: Tile[][], region: TileRegion) {
  const reserved = new Set<number>();
  const pad = Math.max(5, Math.ceil(MAX_FREE_SIZE / Math.SQRT2 + .5));
  const endY = Math.min(grid.length, region.y + region.size + pad);
  const endX = Math.min(grid.length, region.x + region.size + pad);
  const startX = Math.max(0, region.x - pad), startY = Math.max(0, region.y - pad);
  for (const { x, y: z, building } of buildingTiles(grid, startX, startY, endX, endY)) {
    if (building.type === 'grass' || building.type === 'empty' || building.type === 'water') continue;
    const lot = buildingLot(grid, x, z);
    if (lot) {
      // 草地装饰也要给旋转后的地块让位。
      for (const { x: i, y: j } of lotCells(lot)) {
        if (grid[j]?.[i]?.building.type === 'grass') reserved.add(j * grid.length + i);
      }
    }
    const path = buildingEntrance(grid, x, z)?.approach;
    if (!path) continue;
    for (let i = 1; i < path.length - 2; i++) reserved.add(path[i].z * grid.length + path[i].x);
  }
  return reserved;
}

// Outside the map, use three overlapping whorls instead of alpha cutouts.
// The lowest tips meet the slope. Stagger the ridges to break the silhouette
// and shade the sheltered bases where the next tier overhangs them.
export function distantPineGeometry() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  function tier(sides: number, radius: number, base: number, apex: number, angle: number, tone: number) {
    const tip = positions.length / 3;
    positions.push(.04, apex, -.03);
    colors.push(1.34*tone, 1.24*tone, 1.06*tone);
    for (let i = 0; i < sides; i++) {
      const a = angle + TAU*i/sides;
      const r = i%2 ? .72 : 1;
      positions.push(...radial(a, radius*r, base + radius * ((1-r)*.36 + .023*(1+Math.sin(3*a)))));
      const shade = tone * (.61 + .22*Math.cos(a*3+angle));
      colors.push(shade*.86, shade, shade*1.05);
      indices.push(tip, tip+1+(i+1)%sides, tip+1+i);
    }
  }
  tier(8, 1, -.5, .15, .81, .94);
  tier(6, .81, -.25, .34, 1.94, 1.09);
  tier(6, .58, -.004, .5, .21, 1.23);
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Cache CPU prototypes only. Each region owns its GPU buffers, so replacing
// one chunk never invalidates another chunk's attributes or VAO.
const templates = new Map<Species, THREE.BufferGeometry>();
function batch(species: Species, count: number, close: boolean) {
  if (!close && !templates.has(species)) templates.set(species, treeGeometry(species, false));
  const geo = close ? treeGeometry(species, true) : templates.get(species)!.clone();
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide, map: leafMap(speciesTable[species].leaf), alphaTest: .325,
  });
  material.customProgramCacheKey = () => close ? 'leaf-detail' : 'leaf-distance';
  material.onBeforeCompile = shader => {
    shader.vertexShader = `
      attribute float bark;
      varying vec4 vTwig;
    ` + shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      if (bark > .5) vColor.rgb = color.rgb;
      vTwig = vec4(position, bark);
    `);
    // Keep fine leaf gaps at build-camera distance. Alpha-to-coverage produces
    // bright fringes on the canvas when crossing leaf planes overlap.
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      diffuseColor *= texture2D(map, vMapUv, -1.05);
    `).replace('#include <normal_fragment_begin>', `
      #include <normal_fragment_begin>
      if (vTwig.w < .5) normal *= faceDirection;
    `);
    shader.fragmentShader = 'varying vec4 vTwig;\n' + shader.fragmentShader;
    if (!close) return;
    shader.fragmentShader = `
      float treeNoise(vec3 p) {
        p = fract(p * vec3(.1031,.11369,.13787));
        p += dot(p,p.yzx+19.19);
        return fract((p.x+p.y)*p.z);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = vTwig.xyz;
      float px = length(fwidth(p));
      float fine = 1.-smoothstep(.003,.031,px);
      if (vTwig.w > .5 && vTwig.w < 1.5) {
        vec3 grain = vec3(p.x*131.,p.y*9.,p.z*131.);
        diffuseColor.rgb *= 1. + fine * .36 * (treeNoise(floor(grain))-.5);
      }
    `);
  };
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.name = (close ? 'Detail tree ' : 'Trees ') + species;
  mesh.userData.treeSpecies = species;
  mesh.castShadow = mesh.receiveShadow = true;
  // Three's raycaster intersects geometry only. Gaps in foliage must still
  // allow picking the street or a citizen behind it.
  const pixels = material.map!.image.data;
  mesh.raycast = (ray, hits) => {
    let n = hits.length;
    THREE.InstancedMesh.prototype.raycast.call(mesh, ray, hits);
    for (let i = n; i < hits.length; i++) {
      const { x, y } = hits[i].uv!;
      const u = THREE.MathUtils.clamp(Math.floor(x * LEAF_SIZE), 0, LEAF_SIZE - 1);
      const v = THREE.MathUtils.clamp(Math.floor(y * LEAF_SIZE), 0, LEAF_SIZE - 1);
      if (pixels[(v * LEAF_SIZE + u)*4+3]) hits[n++] = hits[i];
    }
    hits.length = n;
  };
  if (close) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  return mesh;
}

// 树冠可能盖过格界。以树干所在格选中栽植地块，仍保留真实交点用于遮挡判断。
export function treeTileAt(hit: THREE.Intersection, grid: Tile[][]) {
  const { object, instanceId } = hit;
  if (!object.userData.treeSpecies || !(object instanceof THREE.InstancedMesh) || instanceId === undefined) return;
  const data = object.instanceMatrix.array;
  const x = Math.round(data[instanceId * 16 + 12]), y = Math.round(data[instanceId * 16 + 14]);
  const type = grid[y]?.[x]?.building.type;
  if (type === 'tree' || type === object.userData.treeSpecies) return { x, y };
}

const matrix = new THREE.Matrix4(), tint = new THREE.Color();
function insert(mesh: TreeMesh, site: TreeSite) {
  const { x, z, base, height, yaw, width } = site;
  const c = width * Math.cos(yaw), s = width * Math.sin(yaw);
  matrix.set(c,0,s,x, 0,height,0,base, -s,0,c,z, 0,0,0,1);
  mesh.setMatrixAt(mesh.count, matrix);
  mesh.setColorAt(mesh.count++, tint.setHex(site.color));
}

// Used by the offline catalogue renderer, with the same lighting shader and
// dimensions as in the streets. The caller owns the preview resources.
export function treePreview(type: string, close = true) {
  if (!isTreeSpecies(type)) throw new Error('Unknown tree species ' + type);
  const site = plantedTreeSite(0, 0, 0, .5, 0, type);
  const mesh = batch(site.species, 1, close);
  insert(mesh, site);
  mesh.computeBoundingSphere();
  return mesh;
}

export function plantTrees(parent: THREE.Group, sites: TreeSite[]) {
  if (!sites.length) return;
  const counts = new Map<Species, number>();
  for (const { species } of sites) counts.set(species, (counts.get(species) ?? 0) + 1);
  const meshes = new Map<Species, TreeMesh>();
  for (const site of sites) {
    const species = site.species;
    let mesh = meshes.get(species);
    if (!mesh) {
      mesh = batch(species, counts.get(species)!, false);
      meshes.set(species, mesh);
      parent.add(mesh);
    }
    site.mesh = mesh;
    site.index = mesh.count;
    insert(mesh,site);
  }
  for (const mesh of meshes.values()) mesh.computeBoundingSphere();
}

function showOriginal(site: TreeSite, show: boolean) {
  const buffer = site.mesh!.instanceMatrix;
  const offset = site.index! * 16 + 13;
  buffer.array[offset] = show ? site.base : -10000;
  buffer.addUpdateRange(offset, 1);
  buffer.needsUpdate = true;
}

const CAPACITY = 36;
export function createTreeDetails(parent: THREE.Group, regionSize: number) {
  const regions = new Map<number, TreeSite[]>(), meshes = new Map<Species, TreeMesh>();
  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere();
  const view = new THREE.Matrix4(), lastView = new THREE.Matrix4();
  let active = new Set<TreeSite>(), hidden = new Set<TreeSite>();
  let columns = 0, wasMobile = false;
  let previousCamera: THREE.PerspectiveCamera | undefined;

  function switchTo(next: Set<TreeSite>, occluding: Set<TreeSite>) {
    if (active.size === next.size && hidden.size === occluding.size &&
        [...active].every(site => next.has(site)) && [...hidden].every(site => occluding.has(site))) return false;
    for (const site of active) if (!next.has(site) && !occluding.has(site)) showOriginal(site, true);
    for (const site of hidden) if (!next.has(site) && !occluding.has(site)) showOriginal(site, true);
    for (const mesh of meshes.values()) mesh.count = 0;
    for (const site of next) {
      let mesh = meshes.get(site.species);
      if (!mesh) {
        mesh = batch(site.species, CAPACITY, true);
        meshes.set(site.species, mesh);
        parent.add(mesh);
      }
      insert(mesh, site);
      if (!active.has(site) && !hidden.has(site)) showOriginal(site, false);
    }
    for (const site of occluding) if (!active.has(site) && !hidden.has(site)) showOriginal(site, false);
    for (const mesh of meshes.values()) {
      mesh.visible = mesh.count > 0;
      mesh.boundingBox = null;
      mesh.computeBoundingSphere();
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
    }
    active = next;
    hidden = occluding;
    return true;
  }

  function update(camera: THREE.PerspectiveCamera, mobile: boolean, force = false): boolean {
    camera.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!force && previousCamera && mobile === wasMobile && lastView.equals(view)) return false;
    lastView.copy(view);
    previousCamera = camera;
    wasMobile = mobile;
    const eye = camera.position, range = mobile ? 4.1 : 6.4;
    if (!regions.size || eye.y > range * 1.21 + 5) return (active.size + hidden.size > 0) && switchTo(new Set(),new Set());
    frustum.setFromProjectionMatrix(view);
    const reach = range * 1.21 + 3;
    const minX = Math.max(0, Math.floor((eye.x - reach) / regionSize));
    const maxX = Math.min(columns - 1, Math.floor((eye.x + reach) / regionSize));
    const minZ = Math.max(0, Math.floor((eye.z - reach) / regionSize));
    const maxZ = Math.min(columns - 1, Math.floor((eye.z + reach) / regionSize));
    const nearest: { site: TreeSite; score: number }[] = [], occluding = new Set<TreeSite>();
    for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) {
      const sites = regions.get(z * columns + x);
      if (!sites) continue;
      for (const site of sites) {
        const keep = active.has(site);
        sphere.center.set(site.x, site.base + site.height*.58, site.z);
        const d2 = sphere.center.distanceToSquared(eye);
        if (d2 > (range * (keep ? 1.21 : 1)) ** 2) continue;
        // A shoulder camera can be inside the canopy. Temporarily remove that
        // tree from both rendering and hit tests, with a wider exit threshold.
        const h = eye.y - site.base;
        const clearance = (h > site.height*.33 ? site.width*.36 : site.width*.09) + (hidden.has(site) ? .061 : .025);
        if (h > -.01 && h < site.height*1.1 &&
            (eye.x-site.x)**2 + (eye.z-site.z)**2 < clearance*clearance) {
          occluding.add(site);
          continue;
        }
        sphere.radius = Math.hypot(.6 * site.height, .6 * site.width) + (keep ? .29 : .08);
        if (frustum.intersectsSphere(sphere)) nearest.push({ site, score: d2 * (keep ? .77 : 1) });
      }
    }
    nearest.sort((a,b) => a.score - b.score);
    return switchTo(new Set(nearest.slice(0, mobile ? 14 : CAPACITY).map(n => n.site)), occluding);
  }

  return {
    update,
    replace(key: number, sites: TreeSite[]) {
      if (sites.length) regions.set(key, sites);
      else regions.delete(key);
    },
    sync(size: number) {
      if (size < columns) for (const key of regions.keys()) if (key >= size*size) regions.delete(key);
      columns = size;
      if (previousCamera) update(previousCamera, wasMobile, true);
    },
  };
}
