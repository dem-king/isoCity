import { fixedLot, lotRadius } from '@/games/isocity/freeLots';
import { buildingTiles, freeBuildings, type FreeBuilding } from '@/games/isocity/freeBuildings';
import { isParcel, parcels, depthOf } from '@/games/isocity/types/sports';
import * as THREE from 'three';
import type { ElevatedLayer, Tile } from '@/types/game';
import type { RoadNet } from '@/games/isocity/roadNet';
import { levelFromMeters, MAX_DECK_METERS, rampSpan } from '@/games/isocity/roadHeight';
import { isRoadType } from '@/lib/roadTypes';
import { changedRoadsideLots } from '../roadsideLots';
import { getGroundMaterial } from '../groundMaterials';
import { bindEntranceRoads, entranceKind } from '../entrances';
import { createGround, createRoads, updateBanks, updateLandscapeLights } from './landscape';
import { createBuildings, updateBuildingLights } from './buildings';
import { createDetailBuildings, type DetailSite } from './detailBuildings';
import { createInteriors, type InteriorSite } from './interiors';
import { createTreeDetails, type TreeSite } from './vegetation';
import { createGroundCover } from './groundCover';
import type { ConstructionBatch } from './construction';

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
const MAX_APPROACH = rampSpan(levelFromMeters(MAX_DECK_METERS));
// 与 buildingTiles 的半开区间一致，区域交界位于两格中心之间。
const regionIndex = (tile: number) => Math.floor((tile + .5) / REGION_SIZE);

// 编辑一小段时，仅为几何或方向有变化的边刷新分区。只改路名时复用三维模型。
function changedEdges(before?: RoadNet, after?: RoadNet) {
  if (before === after) return;
  const changed = new Set<string>();
  if (before) for (const [id, a] of Object.entries(before.edges)) {
    const b = after?.edges[id];
    if (!b || !after || a.kind !== b.kind || a.curve !== b.curve || !!a.reversed !== !!b.reversed ||
        a.cx !== b.cx || a.cy !== b.cy ||
        before.nodes[a.a]?.x !== after.nodes[b.a]?.x || before.nodes[a.a]?.y !== after.nodes[b.a]?.y ||
        before.nodes[a.b]?.x !== after.nodes[b.b]?.x || before.nodes[a.b]?.y !== after.nodes[b.b]?.y) changed.add(id);
  }
  for (const id of Object.keys(after?.edges ?? {})) if (!before?.edges[id]) changed.add(id);
  return changed.size ? changed : undefined;
}

function deckChanged(a?: ElevatedLayer, b?: ElevatedLayer) {
  return a !== b && (a?.type !== b?.type || a?.railGrade !== b?.railGrade ||
    (a?.height ?? 1) !== (b?.height ?? 1) || a?.baseLevel !== b?.baseLevel || a?.ramp !== b?.ramp || a?.slopePart !== b?.slopePart ||
    a?.slopeIndex !== b?.slopeIndex || a?.slopeLength !== b?.slopeLength ||
    a?.oneWay?.from !== b?.oneWay?.from || a?.oneWay?.to !== b?.oneWay?.to ||
    a?.curve !== b?.curve || a?.axis !== b?.axis || !!a?.flipped !== !!b?.flipped);
}

type Lot = { key: number; left: number; right: number; top: number; bottom: number };
type Layer = 'both' | 'buildings';
type View = { camera: THREE.PerspectiveCamera; focus: THREE.Vector3; mobile: boolean };

function large(type: string) {
  return isParcel(type) && parcels[type] > 6;
}

// A runway may span six regions. Edits to the far end must refresh its origin
// even when the origin itself is off screen. Reindex only when a lot changes.
function largeLots(grid: Tile[][], columns: number) {
  const lots: Lot[] = [];
  for (const tile of buildingTiles(grid)) {
    const type = tile.building.type;
    if (!isParcel(type) || parcels[type] <= 6) continue;
    const { x, y } = tile, width = parcels[type];
    const lot = fixedLot(grid, x, y);
    if (lot) {
      const r = lotRadius(lot);
      lots.push({ key: regionIndex(y) * columns + regionIndex(x), left: lot.cx - r, right: lot.cx + r,
        top: lot.cz - r, bottom: lot.cz + r });
      continue;
    }
    lots.push({ key: regionIndex(y) * columns + regionIndex(x), left: x, right: x + width,
      top: y, bottom: y + depthOf(type, width) });
  }
  return lots;
}

function changes(prev: Tile[][], next: Tile[][], columns: number, lots: Lot[], roadsPresent: boolean, roadsChanged?: ReadonlySet<string>) {
  const regions = new Map<number, Layer>();
  let reindex = false;
  if (prev.length !== next.length) {
    for (let key = 0; key < columns * columns; key++) regions.set(key, 'both');
    return { ground: true, regions, reindex: true };
  }
  if (prev === next && !roadsChanged) return { ground: false, regions, reindex };
  let ground = false;
  const dirty = (x: number, y: number, radius: number) => {
    const lastRow = Math.min(columns - 1, regionIndex(y + radius));
    const lastCol = Math.min(columns - 1, regionIndex(x + radius));
    for (let row = Math.max(0, regionIndex(y - radius)); row <= lastRow; row++) {
      for (let col = Math.max(0, regionIndex(x - radius)); col <= lastCol; col++) {
        regions.set(row * columns + col, 'both');
      }
    }
  };
  // 自由建筑不改变地形格。只在新增、移除或可见状态变化时更新建筑和邻近铺装。
  const before = freeBuildings(prev), after = freeBuildings(next);
  if (before !== after) {
    const prior = new Map(before.map(b => [b.id, b]));
    const invalidate = (b: FreeBuilding, grid: Tile[][]) => {
      const [x, y] = b.freeLot;
      if (large(b.type)) reindex = true;
      if ((grid[Math.round(y)]?.[Math.round(x)]?.heightLevel ?? 0) > 6) ground = true;
      dirty(x, y, large(b.type) ? 10 : 7);
    };
    for (const b of after) {
      const old = prior.get(b.id);
      prior.delete(b.id);
      if (old === b) continue;
      if (!old || old.type !== b.type || old.freeLot.some((v, i) => v !== b.freeLot[i])) {
        if (old) invalidate(old, prev);
        invalidate(b, next);
      } else if (old.level !== b.level || old.style !== b.style || old.flipped !== b.flipped ||
          old.abandoned !== b.abandoned || ((old.constructionProgress ?? 100) < 100) !== ((b.constructionProgress ?? 100) < 100)) {
        dirty(b.freeLot[0], b.freeLot[1], 2);
      } else if (old.powered !== b.powered) {
        const key = regionIndex(b.freeLot[1]) * columns + regionIndex(b.freeLot[0]);
        if (!regions.has(key)) regions.set(key, 'buildings');
      }
    }
    for (const b of prior.values()) invalidate(b, prev);
  }
  for (let y = 0; y < next.length; y++) {
    if (!roadsChanged && prev[y] === next[y]) continue;
    for (let x = 0; x < next.length; x++) {
      const a = prev[y][x], b = next[y][x];
      // 改向、交叉口分段和存档切换可能只更新向量，不改变格子的建筑类型。
      const refreshRoad = a.roadEdgeId !== b.roadEdgeId || a.roadTravel !== b.roadTravel || a.building.roadDirection !== b.building.roadDirection ||
        (b.building.type === 'road_oneway' && a.building.flipped !== b.building.flipped) ||
        (b.roadEdgeId && roadsChanged?.has(b.roadEdgeId));
      if (a === b && !refreshRoad) continue;
      const p = a.building, q = b.building;
      if (p.type !== q.type && (large(p.type) || large(q.type))) reindex = true;
      const ea = a.elevated, eb = b.elevated;
      const elevatedChanged = deckChanged(ea, eb) || (a.upperRoads !== b.upperRoads &&
        (a.upperRoads?.length !== b.upperRoads?.length ||
          a.upperRoads?.some((layer, i) => deckChanged(layer, b.upperRoads?.[i]))));
      const reliefChanged = a.heightLevel !== b.heightLevel || a.terrainWater !== b.terrainWater;
      const lotMoved = p.freeLot?.[0] !== q.freeLot?.[0] || p.freeLot?.[1] !== q.freeLot?.[1] ||
        p.freeLot?.[2] !== q.freeLot?.[2];
      if (lotMoved && large(q.type)) reindex = true;
      // Entrance paving belongs to the street batch, even when only the
      // facade variant or completion of the building changed.
      const constructionChanged = ((p.constructionProgress ?? 100) < 100) !== ((q.constructionProgress ?? 100) < 100);
      const gardenChanged = constructionChanged && (getGroundMaterial(q.type) === 'garden' || q.type === 'cabin_house' || q.type === 'mountain_lodge');
      const entranceChanged = (p.flipped !== q.flipped || p.style !== q.style || p.abandoned !== q.abandoned ||
        (p.level !== q.level && (entranceKind(q.type) === 'civic' || q.type === 'power_plant')) ||
        constructionChanged) && (entranceKind(q.type) || q.type === 'power_plant' ||
          q.type === 'parking_underground' || q.type === 'parking_tower');
      if (lotMoved || entranceChanged || gardenChanged || (a.zone !== b.zone && roadsPresent) || refreshRoad || reliefChanged || a.terrainSpan !== b.terrainSpan || a.routeHeight !== b.routeHeight ||
          p.type !== q.type || p.orientation !== q.orientation || p.streetAim?.[0] !== q.streetAim?.[0] ||
          p.streetAim?.[1] !== q.streetAim?.[1] || a.hasRailOverlay !== b.hasRailOverlay ||
          p.bridgeOrientation !== q.bridgeOrientation || p.bridgeTrackType !== q.bridgeTrackType ||
          p.bridgeIndex !== q.bridgeIndex || elevatedChanged) {
        // 高处草地的碎石属于地形网格，铺路、建房或拆除后也要更新。
        const rockChanged = (b.heightLevel ?? 0) > 6 && (p.type === 'grass') !== (q.type === 'grass');
        if (reliefChanged || rockChanged || surface(p.type) !== surface(q.type)) ground = true;
        if (lotMoved && ((p.freeLot && (prev[Math.round(p.freeLot[1])]?.[Math.round(p.freeLot[0])]?.heightLevel ?? 0) > 6) ||
            (q.freeLot && (next[Math.round(q.freeLot[1])]?.[Math.round(q.freeLot[0])]?.heightLevel ?? 0) > 6))) ground = true;
        // The road mesh also owns lot paving, shrubs and entrance paths.
        // Road frontage can reach the origin of a full stadium. Tracks, fences
        // and docks (including their placeholder cells) look up to two tiles away.
        // A two-cell lot can discover a sidewalk four steps beyond the far
        // edge. An intervening building or ramp can block that route too.
        const accessChanged = lotMoved || entranceChanged || p.type !== q.type || ea?.ramp !== eb?.ramp || a.terrainSpan !== b.terrainSpan;
        // A grade reads the widths at both endpoints, even across a region boundary.
        const roadEdit = elevatedChanged || isRoadType(p.type) || isRoadType(q.type);
        const radius = roadEdit ? MAX_APPROACH : lotMoved ? 11 : accessChanged ? 7 : reliefChanged ? 6 : 2;
        // Only a large lot actually facing the edit needs its distant origin
        // refreshed. Avoid invalidating every neighbouring 32×32 region.
        if (accessChanged || reliefChanged || roadEdit) {
          for (const lot of lots) {
            if (x >= lot.left - 4 && x <= lot.right + 3 && y >= lot.top - 4 && y <= lot.bottom + 3) {
              regions.set(lot.key, 'both');
            }
          }
        }
        dirty(x, y, radius);
      } else if (a.zone !== b.zone || p.fencePaths !== q.fencePaths ||
          p.bridgeType !== q.bridgeType || p.bridgeSpan !== q.bridgeSpan || p.style !== q.style ||
          p.powered !== q.powered || p.abandoned !== q.abandoned || p.flipped !== q.flipped ||
          p.level !== q.level || constructionChanged) {
        const key = regionIndex(y) * columns + regionIndex(x);
        if (!regions.has(key)) regions.set(key, 'buildings');
      }
    }
  }
  return { ground, regions, reindex };
}

export function createCityLayers() {
  const terrain = new THREE.Group(), roads = new THREE.Group(), buildings = new THREE.Group();
  const streets: THREE.Group[] = [], blocks: THREE.Group[] = [];
  const decks: DetailSite[][] = [];
  const construction = new Map<number, ConstructionBatch>();
  const details = createDetailBuildings(buildings, REGION_SIZE);
  const interiors = createInteriors(buildings, details.setWalkable);
  const vegetation = createTreeDetails(buildings, REGION_SIZE);
  const meadow = createGroundCover();
  let previous: Tile[][] = [];
  let previousNet: RoadNet | undefined;
  let lots: Lot[] = [];
  const pending = new Map<number, Layer>();
  const resident = new Set<number>();
  const projection = new THREE.Matrix4(), lastView = new THREE.Matrix4();
  const frustum = new THREE.Frustum(), bounds = new THREE.Box3();
  let loading = false;
  function release(key: number) {
    if (streets[key]) disposeGroup(streets[key]);
    if (blocks[key]) disposeGroup(blocks[key]);
    delete streets[key];
    delete blocks[key];
    delete decks[key];
    construction.delete(key);
    details.replace(key, []);
    vegetation.replace(key, []);
    interiors.replace(key, []);
    resident.delete(key);
  }

  function sync(grid: Tile[][], night: number, roadNet?: RoadNet, view?: View) {
    bindEntranceRoads(grid, roadNet, previous);
    const columns = Math.ceil(grid.length / REGION_SIZE);
    // Headless consumers and small towns use the original synchronous path.
    const stream = view && grid.length >= 128 ? view : undefined;
    if (stream) {
      stream.camera.updateMatrixWorld();
      projection.multiplyMatrices(stream.camera.projectionMatrix, stream.camera.matrixWorldInverse);
      if (previous === grid && previousNet === roadNet && !loading && lastView.equals(projection)) return false;
      lastView.copy(projection);
    } else if (previous === grid && previousNet === roadNet && !pending.size) return false;
    const { ground, regions, reindex } = changes(previous, grid, columns, lots, !!roadNet, changedEdges(previousNet, roadNet));
    if (regions.size) changedRoadsideLots(previous, grid, (x, y) => {
      for (const row of [regionIndex(y - 3), regionIndex(y + 5)]) {
        for (const col of [regionIndex(x - 3), regionIndex(x + 5)]) {
          if (row >= 0 && col >= 0 && row < columns && col < columns) regions.set(row * columns + col, 'both');
        }
      }
    });
    if (grid.length !== previous.length) {
      pending.clear();
      for (const key of resident) release(key);
    }
    if (reindex) lots = largeLots(grid, columns);
    if (ground) {
      // Reuse the camera-local instance buffers across terrain edits.
      meadow.group.removeFromParent();
      if (terrain.children.length) disposeGroup(terrain.children[0]);
      terrain.add(createGround(grid), meadow.group);
      streets.length = blocks.length = decks.length = columns * columns;
      interiors.shrink(columns * columns);
    }
    if (ground || regions.size) {
      meadow.sync(grid);
      if (!ground && [...regions.values()].includes('both')) updateBanks(terrain.children[0], grid);
    }
    for (const [key, layer] of regions) {
      if (pending.get(key) !== 'both') pending.set(key, layer);
    }

    // Keep an extra band for shadows and an approaching camera. Rank by
    // distance to the focal point, including the actual footprint of long lots.
    let queue: number[];
    let released = false;
    if (stream) {
      frustum.setFromProjectionMatrix(projection);
      const scores = new Map<number, number>();
      const { focus } = stream;
      function consider(key: number, x: number, z: number, right: number, bottom: number, pad: number) {
        bounds.min.set(x - pad, -1, z - pad);
        bounds.max.set(right + pad, 20, bottom + pad);
        if (!frustum.intersectsBox(bounds)) return;
        const dx = Math.max(0, x - focus.x, focus.x - right);
        const dz = Math.max(0, z - focus.z, focus.z - bottom);
        scores.set(key, Math.min(scores.get(key) ?? Infinity, dx * dx + dz * dz));
      }
      for (let key = 0; key < columns * columns; key++) {
        const x = key % columns * REGION_SIZE, z = Math.floor(key / columns) * REGION_SIZE;
        consider(key, x, z, x + REGION_SIZE, z + REGION_SIZE, 7);
      }
      for (const lot of lots) consider(lot.key, lot.left, lot.top, lot.right, lot.bottom, 4);
      // Retain a small offscreen cache. Never evict a visible region, even
      // when the user zooms all the way out to inspect the whole city.
      for (const key of resident) {
        if (resident.size <= (stream.mobile ? 12 : 24)) break;
        if (scores.has(key)) continue;
        release(key);
        pending.set(key, 'both');
        released = true;
      }
      queue = [...scores.keys()].filter(key => pending.has(key));
      queue.sort((a, b) => scores.get(a)! - scores.get(b)! || Number(resident.has(b)) - Number(resident.has(a)));
    } else {
      queue = [...pending.keys()];
    }
    const start = performance.now();
    let built = 0;
    for (const key of queue) {
      if (stream && built && (built >= (stream.mobile ? 1 : 3) || performance.now() - start > 6)) break;
      const layers = pending.get(key)!;
      pending.delete(key);
      resident.add(key);
      built++;
      const region = { x: key % columns * REGION_SIZE, y: Math.floor(key / columns) * REGION_SIZE, size: REGION_SIZE };
      if (layers === 'both') {
        if (streets[key]) disposeGroup(streets[key]);
        decks[key] = [];
        streets[key] = createRoads(grid, night, region, roadNet, decks[key]);
        roads.add(streets[key]);
      }
      if (blocks[key]) disposeGroup(blocks[key]);
      const sites: DetailSite[] = [];
      const rooms: InteriorSite[] = [];
      const trees: TreeSite[] = [];
      construction.delete(key);
      blocks[key] = createBuildings(grid, night, region, sites, rooms, trees, batch => construction.set(key, batch));
      vegetation.replace(key, trees);
      details.replace(key, sites.concat(decks[key]));
      interiors.replace(key, rooms);
      buildings.add(blocks[key]);
    }
    loading = built < queue.length;
    if (ground || built || released) {
      details.sync(columns, night);
      vegetation.sync(columns);
    }
    previous = grid;
    previousNet = roadNet;
    // Standalone maps do not have a frame loop. Keep their meshes in sync too.
    const advanced = !view && updateConstruction(undefined, false, 0, 0);
    return ground || built > 0 || released || advanced;
  }
  function updateConstruction(camera: THREE.Camera | undefined, mobile: boolean, step: number, time: number) {
    if (!construction.size) return false;
    if (camera) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    }
    let changed = false;
    for (const batch of construction.values()) {
      if (batch.update(previous, step, time, camera, mobile, camera ? frustum : undefined)) changed = true;
    }
    return changed;
  }
  function relight(night: number) {
    details.relight(night);
    for (const key of resident) {
      updateBuildingLights(blocks[key], night);
      updateLandscapeLights(streets[key], night);
    }
  }
  function updateDetails(camera: THREE.PerspectiveCamera, mobile: boolean) {
    // Grass receives shadows only. Moving its culling window does not
    // invalidate the shadow map or change the camera's occluders.
    meadow.update(camera, mobile);
    const changed = details.update(camera, mobile);
    return vegetation.update(camera, mobile) || changed;
  }
  return { terrain, roads, buildings, sync, relight, updateDetails, updateConstruction, updateRides: details.updateRides,
    updateInteriors: interiors.update, visibleInterior: interiors.visible, interiorRevision: interiors.revision,
    get loading() { return loading; }, get grid() { return previous; }, get roadNet() { return previousNet; } };
}
