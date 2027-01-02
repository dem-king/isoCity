import { MAX_LOT_SIDE, MAX_LOT_DEPTH } from '@/games/isocity/types/sports';
import { Tile, BuildingType } from '@/types/game';
import { getBuildingSize } from '@/lib/buildingSize';
import { isRoadType } from '@/lib/roadTypes';
type BuildingSizeFn = (buildingType: BuildingType) => { width: number; height: number };
/** World-space picking is independent of the renderer's view metadata. */
export function createBuildingOriginFinder(
  grid: Tile[][],
  gridSize: number,
  sizeOf: BuildingSizeFn = getBuildingSize
) {
  return (gridX: number, gridY: number) => {
    const maxSize = MAX_LOT_SIDE;

    const tile = grid[gridY]?.[gridX];
    if (!tile) return null;

    if (tile.building.type !== 'empty' &&
        tile.building.type !== 'grass' &&
        tile.building.type !== 'water' &&
        !isRoadType(tile.building.type) &&
        tile.building.type !== 'rail' &&
        tile.building.type !== 'tree') {
      const size = sizeOf(tile.building.type);
      if (size.width > 1 || size.height > 1) {
        return { originX: gridX, originY: gridY, buildingType: tile.building.type };
      }
      return null;
    }

    if (tile.building.type === 'empty') {
      const depth = sizeOf === getBuildingSize ? MAX_LOT_DEPTH : maxSize;
      for (let dy = 0; dy < depth && dy <= gridY; dy++) {
        for (let dx = 0; dx < maxSize && dx <= gridX; dx++) {
          const originX = gridX - dx;
          const originY = gridY - dy;

          if (originX >= 0 && originX < gridSize && originY >= 0 && originY < gridSize) {
            const originTile = grid[originY][originX];

            if (!originTile.building.freeLot && originTile.building.type !== 'empty' &&
                originTile.building.type !== 'grass' &&
                originTile.building.type !== 'water' &&
                !isRoadType(originTile.building.type) &&
                originTile.building.type !== 'tree') {
              const size = sizeOf(originTile.building.type);

              if (size.width > 1 || size.height > 1) {
                if (gridX >= originX && gridX < originX + size.width &&
                    gridY >= originY && gridY < originY + size.height) {
                  return { originX, originY, buildingType: originTile.building.type };
                }
              }
            }
            // Any earlier origin on this row would have to own this cell.
            if (originTile.building.type !== 'empty') break;
          }
        }
      }
    }

    return null;
  };
}
