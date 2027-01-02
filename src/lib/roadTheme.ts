export type RoadMaterial = 'asphalt' | 'concrete' | 'brick';

export interface RoadPalette {
  ASPHALT: string;
  LANE_MARKING: string;
  CENTER_LINE: string;
  MEDIAN_CONCRETE: string;
  MEDIAN_PLANTS: string;
  SIDEWALK: string;
  CURB: string;
}

export const ROAD_MATERIALS: Record<RoadMaterial, RoadPalette> = {
  asphalt: {
    ASPHALT: '#4a4a4a',
    LANE_MARKING: '#ffffff',
    CENTER_LINE: '#fbbf24',
    MEDIAN_CONCRETE: '#9ca3af',
    MEDIAN_PLANTS: '#56764d',
    SIDEWALK: '#9ca3af',
    CURB: '#6b7280',
  },
  concrete: {
    ASPHALT: '#9ca3a8',
    LANE_MARKING: '#f8fafc',
    CENTER_LINE: '#d97706',
    MEDIAN_CONCRETE: '#cbd5e1',
    MEDIAN_PLANTS: '#6b8f5e',
    SIDEWALK: '#cbd5e1',
    CURB: '#94a3b8',
  },
  brick: {
    ASPHALT: '#8c5a4a',
    LANE_MARKING: '#f5e6d3',
    CENTER_LINE: '#e2b714',
    MEDIAN_CONCRETE: '#b98a76',
    MEDIAN_PLANTS: '#5f7d52',
    SIDEWALK: '#c2a08a',
    CURB: '#8a624f',
  },
};

let activeRoadMaterial: RoadMaterial = 'asphalt';

export function setActiveRoadMaterial(material: RoadMaterial): void {
  activeRoadMaterial = ROAD_MATERIALS[material] ? material : 'asphalt';
}

export function getActiveRoadMaterial(): RoadMaterial {
  return activeRoadMaterial;
}
