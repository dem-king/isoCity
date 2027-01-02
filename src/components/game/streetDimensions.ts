import { ROAD_TYPE_META, type RoadBuildingType } from '@/lib/roadTypes';

export const ROAD_HALF_WIDTH: Record<RoadBuildingType, number> = {
  road: 0.175, road_oneway: 0.135, highway: 0.39, avenue: 0.285, road_ramp: 0.15,
  dirt_road: 0.145, pedestrian_path: 0.135, bike_lane: 0.09, cobblestone_road: 0.14,
  community_road: 0.115, community_path: 0.105, fire_lane: 0.125, garage_ramp: 0.12,
};

/** 从道路中心线量到人行道或硬路肩外缘，与铺装网格共用。 */
export function streetEdge(kind: RoadBuildingType) {
  return ROAD_HALF_WIDTH[kind] + (ROAD_TYPE_META[kind].sidewalk ? .075 : .022);
}
