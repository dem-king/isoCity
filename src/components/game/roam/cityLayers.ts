import * as THREE from 'three';
import type { Tile } from '@/types/game';
import { isRoadType } from '@/lib/roadTypes';
import { createGround, createRoads, updateLandscapeLights } from './landscape';
import { createBuildings, updateBuildingLights } from './buildings';

export function disposeGroup(root: THREE.Object3D) {
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node instanceof THREE.InstancedMesh) node.dispose();
    node.geometry.dispose();
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
  root.removeFromParent();
}

// Simulation ticks also replace grids when population or traffic changes.
// Compare only fields visible in the meshes and refresh each layer independently.
function surface(type: Tile['building']['type']) {
  if (type === 'marina_docks_small') return 2;
  return type === 'water' || type === 'bridge' || type === 'pier_large' ? 1 : 0;
}

const REGION_SIZE = 32;
const regionIndex = (tile: number) => Math.floor(tile / REGION_SIZE);

function changes(prev: Tile[][], next: Tile[][], columns: number) {
  const regions = new Map<number, 'both' | 'buildings'>();
  if (prev.length !== next.length) {
    for (let key = 0; key < columns * columns; key++) regions.set(key, 'both');
    return { ground: true, regions };
  }
  let ground = false;
  for (let y = 0; y < next.length; y++) {
    if (prev[y] === next[y]) continue;
    for (let x = 0; x < next.length; x++) {
      const a = prev[y][x], b = next[y][x];
      if (a === b) continue;
      const p = a.building, q = b.building;
      if (p.type !== q.type || p.orientation !== q.orientation || a.hasRailOverlay !== b.hasRailOverlay ||
          p.bridgeOrientation !== q.bridgeOrientation || p.bridgeTrackType !== q.bridgeTrackType ||
          p.bridgeIndex !== q.bridgeIndex) {
        if (surface(p.type) !== surface(q.type)) ground = true;
        // The road mesh also owns lot paving, shrubs and entrance paths.
        // Road frontage can reach the origin of a 4×4 airport. Tracks, fences
        // and docks (including their placeholder cells) look up to two tiles away.
        const radius = isRoadType(p.type) || isRoadType(q.type) ? 4 : 2;
        const lastRow = Math.min(columns - 1, regionIndex(y + radius));
        const lastCol = Math.min(columns - 1, regionIndex(x + radius));
        for (let row = Math.max(0, regionIndex(y - radius)); row <= lastRow; row++) {
          for (let col = Math.max(0, regionIndex(x - radius)); col <= lastCol; col++) {
            regions.set(row * columns + col, 'both');
          }
        }
      } else if (a.zone !== b.zone || p.bridgeType !== q.bridgeType || p.bridgeSpan !== q.bridgeSpan || p.style !== q.style ||
          p.powered !== q.powered || p.abandoned !== q.abandoned ||
          p.level !== q.level ||
          Math.floor((p.constructionProgress ?? 100) / 25) !== Math.floor((q.constructionProgress ?? 100) / 25)) {
        const key = regionIndex(y) * columns + regionIndex(x);
        if (!regions.has(key)) regions.set(key, 'buildings');
      }
    }
  }
  return { ground, regions };
}

export function createCityLayers() {
  const terrain = new THREE.Group(), roads = new THREE.Group(), buildings = new THREE.Group();
  const streets: THREE.Group[] = [], blocks: THREE.Group[] = [];
  let previous: Tile[][] = [];
  function sync(grid: Tile[][], night: number) {
    const columns = Math.ceil(grid.length / REGION_SIZE);
    const { ground, regions } = changes(previous, grid, columns);
    if (ground) {
      if (terrain.children.length) disposeGroup(terrain.children[0]);
      terrain.add(createGround(grid));
      // When the map shrinks, the extra regions will no longer be replaced below.
      for (const layer of streets.splice(columns * columns)) disposeGroup(layer);
      for (const layer of blocks.splice(columns * columns)) disposeGroup(layer);
    }
    for (const [key, layers] of regions) {
      const region = { x: key % columns * REGION_SIZE, y: Math.floor(key / columns) * REGION_SIZE, size: REGION_SIZE };
      if (layers === 'both') {
        if (streets[key]) disposeGroup(streets[key]);
        streets[key] = createRoads(grid, night, region);
        roads.add(streets[key]);
      }
      if (blocks[key]) disposeGroup(blocks[key]);
      blocks[key] = createBuildings(grid, night, region);
      buildings.add(blocks[key]);
    }
    previous = grid;
    return ground || regions.size > 0;
  }
  function relight(night: number) {
    for (const block of blocks) updateBuildingLights(block, night);
    for (const street of streets) updateLandscapeLights(street, night);
  }
  return { terrain, roads, buildings, sync, relight, get grid() { return previous; } };
}
