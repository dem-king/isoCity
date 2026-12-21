export type RoadMaterial = 'asphalt' | 'concrete' | 'brick';

export interface RoadPalette {
  ASPHALT: string;
  ASPHALT_DARK: string;
  ASPHALT_LIGHT: string;
  LANE_MARKING: string;
  CENTER_LINE: string;
  MEDIAN_CONCRETE: string;
  MEDIAN_PLANTS: string;
  SIDEWALK: string;
  CURB: string;
  TRAFFIC_LIGHT_POLE: string;
  TRAFFIC_LIGHT_RED: string;
  TRAFFIC_LIGHT_YELLOW: string;
  TRAFFIC_LIGHT_GREEN: string;
  TRAFFIC_LIGHT_OFF: string;
}

export const ROAD_MATERIALS: Record<RoadMaterial, RoadPalette> = {
  asphalt: {
    ASPHALT: '#4a4a4a',
    ASPHALT_DARK: '#3a3a3a',
    ASPHALT_LIGHT: '#5a5a5a',
    LANE_MARKING: '#ffffff',
    CENTER_LINE: '#fbbf24',
    MEDIAN_CONCRETE: '#9ca3af',
    MEDIAN_PLANTS: '#56764d',
    SIDEWALK: '#9ca3af',
    CURB: '#6b7280',
    TRAFFIC_LIGHT_POLE: '#374151',
    TRAFFIC_LIGHT_RED: '#ef4444',
    TRAFFIC_LIGHT_YELLOW: '#fbbf24',
    TRAFFIC_LIGHT_GREEN: '#22c55e',
    TRAFFIC_LIGHT_OFF: '#1f2937',
  },
  concrete: {
    ASPHALT: '#9ca3a8',
    ASPHALT_DARK: '#7d858b',
    ASPHALT_LIGHT: '#b4bbc0',
    LANE_MARKING: '#f8fafc',
    CENTER_LINE: '#d97706',
    MEDIAN_CONCRETE: '#cbd5e1',
    MEDIAN_PLANTS: '#6b8f5e',
    SIDEWALK: '#cbd5e1',
    CURB: '#94a3b8',
    TRAFFIC_LIGHT_POLE: '#374151',
    TRAFFIC_LIGHT_RED: '#ef4444',
    TRAFFIC_LIGHT_YELLOW: '#fbbf24',
    TRAFFIC_LIGHT_GREEN: '#22c55e',
    TRAFFIC_LIGHT_OFF: '#1f2937',
  },
  brick: {
    ASPHALT: '#8c5a4a',
    ASPHALT_DARK: '#6b4034',
    ASPHALT_LIGHT: '#a5705d',
    LANE_MARKING: '#f5e6d3',
    CENTER_LINE: '#e2b714',
    MEDIAN_CONCRETE: '#b98a76',
    MEDIAN_PLANTS: '#5f7d52',
    SIDEWALK: '#c2a08a',
    CURB: '#8a624f',
    TRAFFIC_LIGHT_POLE: '#374151',
    TRAFFIC_LIGHT_RED: '#ef4444',
    TRAFFIC_LIGHT_YELLOW: '#fbbf24',
    TRAFFIC_LIGHT_GREEN: '#22c55e',
    TRAFFIC_LIGHT_OFF: '#1f2937',
  },
};

let activeRoadMaterial: RoadMaterial = 'asphalt';

export function setActiveRoadMaterial(material: RoadMaterial): void {
  activeRoadMaterial = ROAD_MATERIALS[material] ? material : 'asphalt';
}

export function getActiveRoadMaterial(): RoadMaterial {
  return activeRoadMaterial;
}

export function getRoadColors(): RoadPalette {
  return ROAD_MATERIALS[activeRoadMaterial];
}
