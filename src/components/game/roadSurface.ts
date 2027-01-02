import { getActiveRoadMaterial, ROAD_MATERIALS, type RoadMaterial } from '@/lib/roadTheme';
import type { RoadBuildingType } from '@/lib/roadTypes';

// 3D 路面与工具栏共用 asphalt。宽度仅用于 80 × 80 的工具图标。
function roadStyles(material: RoadMaterial) {
  const colors = ROAD_MATERIALS[material];
  const paved = material === 'asphalt';
  const style = (width: number, outer: number, asphalt: string, sidewalk: string, curb: string) =>
    ({ width, outer, asphalt, sidewalk, curb });
  const city = (width: number, asphalt: string) => style(width, 33, paved ? asphalt : colors.ASPHALT,
    paved ? '#aaa9a1' : colors.SIDEWALK, paved ? '#686c69' : colors.CURB);
  return {
    road: city(20.8, '#474d52'),
    road_oneway: city(16.8, '#434b50'),
    avenue: city(23.6, '#41494f'),
    highway: style(28.2, 31.5, '#333a41', '#83898b', '#252e34'),
    road_ramp: style(12.8, 15.5, '#3c444b', '#888e8b', '#303739'),
    community_road: style(13.5, 19.1, '#566064', '#bdb9ac', '#77786f'),
    pedestrian_path: style(11.5, 14.7, '#dbc9a6', '#b7a488', '#7f755c'),
    community_path: style(6.7, 9.1, '#c38c70', '#deccb1', '#856852'),
    cobblestone_road: style(10, 12.8, '#9e998c', '#c4bcaa', '#6b685d'),
    dirt_road: style(10.6, 13.2, '#b79666', '#977c54', '#786846'),
    bike_lane: style(8.8, 11.1, '#367e68', '#98ae99', '#36594c'),
    fire_lane: style(14.8, 17.7, '#505453', '#a59f89', '#57534a'),
    garage_ramp: style(13.4, 16.7, '#3b4246', '#959795', '#474c4e'),
  } satisfies Record<RoadBuildingType, ReturnType<typeof style>>;
}

const styles = {
  asphalt: roadStyles('asphalt'),
  concrete: roadStyles('concrete'),
  brick: roadStyles('brick'),
};

export function getRibbonStyle(kind: RoadBuildingType, material = getActiveRoadMaterial()) {
  return styles[material][kind];
}
