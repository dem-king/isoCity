import type { Building, Tile } from '@/types/game';

/** 手建实体只存于 GameState.freeBuildings。模型、施工状态、人口和地块随同一实体保存。 */
export type FreeBuilding = Building & { id: number; parkingStress?: number; freeLot: [number, number, number] };
const EMPTY: readonly FreeBuilding[] = [];
const snapshots = new WeakMap<Tile[][], readonly FreeBuilding[]>();
const indices = new WeakMap<readonly FreeBuilding[], Map<number, FreeBuilding[]>>();
const CHUNK = 8;
const chunkKey = (x: number, y: number) => y * 65536 + x;

// 按世界坐标分桶，仅作邻域查询。每桶可有任意多栋，无需空地格或模拟占位符。
function spatialIndex(buildings: readonly FreeBuilding[]) {
  let index = indices.get(buildings);
  if (!index) {
    index = new Map<number, FreeBuilding[]>();
    for (const b of buildings) {
      const [x, y] = b.freeLot;
      const key = chunkKey(Math.floor(x / CHUNK), Math.floor(y / CHUNK));
      const bucket = index.get(key);
      if (bucket) bucket.push(b);
      else index.set(key, [b]);
    }
    indices.set(buildings, index);
  }
  return index;
}

export function freeBuildings(grid: Tile[][]): readonly FreeBuilding[] {
  return snapshots.get(grid) ?? EMPTY;
}

/** 只关联同一不可变世界快照的两层，给仅读取 grid 的渲染、交通和模拟接口使用。 */
export function bindFreeBuildings(grid: Tile[][], buildings?: readonly FreeBuilding[]) {
  if (buildings?.length) snapshots.set(grid, buildings);
  else snapshots.delete(grid);
}

export function copyWorldGrid(grid: Tile[][], copy = grid.slice()) {
  bindFreeBuildings(copy, snapshots.get(grid));
  return copy;
}

export function withFreeBuildings<T extends { grid: Tile[][] }>(state: T, buildings: FreeBuilding[]) {
  const grid = state.grid.slice();
  bindFreeBuildings(grid, buildings);
  return { ...state, grid, freeBuildings: buildings };
}

export function nextBuildingId(buildings: readonly FreeBuilding[]) {
  let max = 0;
  for (const b of buildings) max = Math.max(max, b.id);
  return max + 1;
}

export function freeBuildingAt(grid: Tile[][], x: number, y: number) {
  const buildings = snapshots.get(grid);
  if (!buildings) return;
  const bucket = spatialIndex(buildings).get(chunkKey(Math.floor(x / CHUNK), Math.floor(y / CHUNK)));
  return bucket?.find(b => b.freeLot[0] === x && b.freeLot[1] === y);
}

export function* buildingsInBounds(grid: Tile[][], left: number, top: number, right: number, bottom: number) {
  const buildings = snapshots.get(grid);
  if (!buildings) return;
  const index = spatialIndex(buildings);
  const x0 = Math.floor(left / CHUNK), x1 = Math.floor(right / CHUNK);
  const y0 = Math.floor(top / CHUNK), y1 = Math.floor(bottom / CHUNK);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const bucket = index.get(chunkKey(i, j));
    if (bucket) for (const b of bucket) {
      const [x, y] = b.freeLot;
      if (x >= left && x <= right && y >= top && y <= bottom) yield b;
    }
  }
}

/** 为只读消费者附上地表的环境数据。任何写入都要更新实体表，不能改地表。 */
function asTile(grid: Tile[][], building: FreeBuilding): Tile {
  const [x, y] = building.freeLot;
  const ground = grid[Math.round(y)][Math.round(x)];
  return { x, y, building, zone: 'none', landValue: ground.landValue, pollution: ground.pollution, crime: ground.crime,
    heightLevel: ground.heightLevel, traffic: 0, hasSubway: false, sim: building.parkingStress === undefined ? ground.sim : {
      accessibility: 0, landValue: ground.landValue, noise: 0, pollution: ground.pollution, developScore: 0,
      ...ground.sim, parkingStress: building.parkingStress,
    } };
}

export function siteTile(grid: Tile[][], x: number, y: number): Tile | undefined {
  const b = freeBuildingAt(grid, x, y);
  return b ? asTile(grid, b) : grid[y]?.[x];
}

export function* freeBuildingTiles(grid: Tile[][]): IterableIterator<Tile> {
  for (const b of freeBuildings(grid)) yield asTile(grid, b);
}

function groundTile(tile: Tile, x: number, y: number) {
  return tile.x === x && tile.y === y ? tile : { ...tile, x, y };
}

export function* buildingTiles(grid: Tile[][], startX = 0, startY = 0, endX = grid.length, endY = grid.length): IterableIterator<Tile> {
  for (let y = startY; y < endY; y++) for (let x = startX; x < endX; x++) yield groundTile(grid[y][x], x, y);
  for (const b of buildingsInBounds(grid, startX - .5, startY - .5, endX - .5, endY - .5)) {
    if (b.freeLot[0] < endX - .5 && b.freeLot[1] < endY - .5) yield asTile(grid, b);
  }
}

/** 稀疏地形的活跃行只裁剪网格，自由实体按自己的集合更新。 */
export function* activeBuildingTiles(grid: Tile[][], rows?: { start: Int32Array; end: Int32Array }): IterableIterator<Tile> {
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = rows?.start[y] ?? 0, end = rows?.end[y] ?? row.length; x < end; x++) yield groundTile(row[x], x, y);
  }
  yield* freeBuildingTiles(grid);
}
