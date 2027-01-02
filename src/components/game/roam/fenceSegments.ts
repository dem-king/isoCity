import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import type { FencePaths, WallTool } from '@/games/isocity/types/decorations';
import type { Tile } from '@/types/game';
import { cameraFloorLevel } from './camera';

// 远景轮廓沿用 gardenModels 和 neighborhoodModels/gates 里各材质的实际尺寸（米）。
const profiles: Record<WallTool, [height: number, depth: number, color: number]> = {
  community_fence: [2.76, .77, 0xa35741],
  fence_iron: [1.65, .12, 0x304049],
  fence_picket: [1.15, .12, 0xf3eddd],
  fence_rail: [1.15, .12, 0x94613d],
  fence_bamboo: [1.8, .14, 0xc3ac6c],
  hedge_wall: [2.8, 1.7, 0x477145],
  wall_brick: [3.06, 1, 0xb57055],
  wall_stone: [3.06, 1, 0x9c9486],
  wall_plaster: [3.06, 1, 0xe5d6be],
  fence_chainlink: [2.4, .08, 0x969da0],
  fence_glass: [1.15, .08, 0x95c6c7],
  hoarding_construction: [2.4, .08, 0x45768f],
  balustrade_stone: [1.15, .22, 0xe7d9bb],
};

export function fenceProfile(type: WallTool) {
  const [height, depth, color] = profiles[type];
  return { height: height / 20, depth: depth / 20, color };
}

/** 格内折线跨越地形三角面时，仅在坡度变化处增加接缝。 */
export function* fenceSegments(grid: Tile[][], x: number, z: number, paths: FencePaths) {
  for (const path of paths) for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const cuts = new Set([0, 1]);
    // 格心为地形顶点，格内三角面交线是局部坐标的两轴和 x + z = 0。
    for (const [u, v] of [[a.x, b.x], [a.y, b.y], [a.x + a.y, b.x + b.y]]) {
      if (u * v < 0) cuts.add(u / (u - v));
    }
    const dx = b.x - a.x, dz = b.y - a.y;
    const points = [...cuts].sort((u, v) => u - v).map(t => {
      const px = x + a.x + dx * t, pz = z + a.y + dz * t;
      return { t, x: px, z: pz, h: cameraFloorLevel(grid, px, pz) * TERRAIN_STEP_3D };
    });
    let start = points[0];
    for (let j = 1; j < points.length; j++) {
      const next = points[j], after = points[j + 1];
      if (after && Math.abs(next.h - start.h - (after.h - start.h) * (next.t - start.t) / (after.t - start.t)) < .0001) continue;
      const length = Math.hypot(next.x - start.x, next.z - start.z);
      if (length > 1e-6) yield {
        x: (start.x + next.x) / 2, z: (start.z + next.z) / 2, base: (start.h + next.h) / 2,
        yaw: -Math.atan2(dz, dx), length, rise: next.h - start.h,
      };
      start = next;
    }
  }
}
