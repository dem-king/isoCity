/**
 * Overlay mode utilities and configuration.
 * Handles visualization overlays for power, water, services, etc.
 */

import { Tile } from '@/types/game';
import { OverlayMode } from './types';
import { isRoadType } from '@/lib/roadTypes';

// ============================================================================
// Types
// ============================================================================

/** Service coverage data for a tile */
export type ServiceCoverage = {
  fire: number;
  police: number;
  health: number;
  education: number;
};

/** Configuration for an overlay mode */
export type OverlayConfig = {
  /** Display label */
  label: string;
  /** Tooltip/title text */
  title: string;
  /** Button background color when active */
  activeColor: string;
  /** Button hover color when active */
  hoverColor: string;
};

// ============================================================================
// Overlay Configuration
// ============================================================================

/** Configuration for each overlay mode */
export const OVERLAY_CONFIG: Record<OverlayMode, OverlayConfig> = {
  none: {
    label: '无',
    title: '无覆盖层',
    activeColor: '',
    hoverColor: '',
  },
  power: {
    label: '电力',
    title: '电网',
    activeColor: 'bg-amber-500',
    hoverColor: 'hover:bg-amber-600',
  },
  water: {
    label: '供水',
    title: '供水系统',
    activeColor: 'bg-blue-500',
    hoverColor: 'hover:bg-blue-600',
  },
  fire: {
    label: '消防',
    title: '消防覆盖',
    activeColor: 'bg-red-500',
    hoverColor: 'hover:bg-red-600',
  },
  police: {
    label: '治安',
    title: '治安覆盖',
    activeColor: 'bg-blue-600',
    hoverColor: 'hover:bg-blue-700',
  },
  health: {
    label: '医疗',
    title: '医疗覆盖',
    activeColor: 'bg-green-500',
    hoverColor: 'hover:bg-green-600',
  },
  education: {
    label: '教育',
    title: '教育覆盖',
    activeColor: 'bg-purple-500',
    hoverColor: 'hover:bg-purple-600',
  },
  subway: {
    label: '地铁',
    title: '地铁覆盖',
    activeColor: 'bg-yellow-500',
    hoverColor: 'hover:bg-yellow-600',
  },
  traffic: {
    label: '拥堵',
    title: '交通拥堵（flow / capacity 与 BPR 速度）',
    activeColor: 'bg-rose-500',
    hoverColor: 'hover:bg-rose-600',
  },
  landValue: {
    label: '地价',
    title: '地价分布（可达性/环境/噪声）',
    activeColor: 'bg-emerald-500',
    hoverColor: 'hover:bg-emerald-600',
  },
  noise: {
    label: '噪声',
    title: '噪声场（交通与工业噪声源）',
    activeColor: 'bg-orange-500',
    hoverColor: 'hover:bg-orange-600',
  },
  accessibility: {
    label: '可达',
    title: '可达性（就业/商业/学校/站点/公园）',
    activeColor: 'bg-sky-500',
    hoverColor: 'hover:bg-sky-600',
  },
  parking: {
    label: '停车',
    title: '停车压力（建筑：绿=车位充足，红=缺口大；停车场：绿=空场，红=满位）',
    activeColor: 'bg-indigo-500',
    hoverColor: 'hover:bg-indigo-600',
  },
  transit: {
    label: '线路',
    title: '公共交通线路：彩色折线 = 公交环线（白圈 = 停靠站，方块 = 车场），紫色 = 高铁轨道与高铁站',
    activeColor: 'bg-violet-500',
    hoverColor: 'hover:bg-violet-600',
  },
};

/** Map of building tools to their corresponding overlay mode */
export const TOOL_TO_OVERLAY_MAP: Record<string, OverlayMode> = {
  power_plant: 'power',
  nuclear_plant: 'power',
  green_energy_plant: 'power',
  water_tower: 'water',
  water_treatment: 'water',
  water_recycling: 'water',
  desalination_plant: 'water',
  fire_station: 'fire',
  police_station: 'police',
  hospital: 'health',
  sewage_treatment: 'health',
  school: 'education',
  university: 'education',
  subway_station: 'subway',
  subway: 'subway',
  // 停车场：选中任一停车场工具时自动切到「停车压力」图层，方便找车位缺口
  parking_lot: 'parking',
  parking_lot_eco: 'parking',
  parking_garage: 'parking',
  parking_underground: 'parking',
  ev_charging_lot: 'parking',
  park_and_ride: 'parking',
  bike_parking: 'parking',
  parking_tower: 'parking',
  // 公共交通：选中公交站牌/总站/高铁站/高铁轨道工具时自动切到「线路」图层
  hsr: 'transit',
  bus_stop: 'transit',
  bus_terminal: 'transit',
  grand_rail_terminal: 'transit',
};

/** Get the button class name for an overlay button */
export function getOverlayButtonClass(mode: OverlayMode, isActive: boolean): string {
  if (!isActive || mode === 'none') return '';
  const config = OVERLAY_CONFIG[mode];
  return `${config.activeColor} ${config.hoverColor}`;
}

// ============================================================================
// Overlay Fill Style Calculation
// ============================================================================

/** Tiles that don't need service coverage (natural/infrastructure) */
const NON_BUILDING_TYPES = new Set([
  'empty', 'grass', 'water', 'road', 'rail', 'tree'
]);

/** Check if a tile has a building that needs service coverage */
function tileNeedsCoverage(tile: Tile): boolean {
  return !NON_BUILDING_TYPES.has(tile.building.type) && !isRoadType(tile.building.type);
}

/** Warning color for uncovered buildings */
const UNCOVERED_WARNING = 'rgba(239, 68, 68, 0.45)'; // Red tint

/** No overlay needed (transparent) */
const NO_OVERLAY = 'rgba(0, 0, 0, 0)';

/**
 * Calculate the fill style color for an overlay tile.
 * 
 * New simplified logic:
 * - Buildings without coverage get a red warning tint
 * - Covered buildings and non-building tiles get no tint
 * - Radius circles are drawn separately to show coverage areas
 * 
 * @param mode - The current overlay mode
 * @param tile - The tile being rendered
 * @param coverage - Service coverage values for the tile
 * @returns CSS color string for the overlay fill
 */
export function getOverlayFillStyle(
  mode: OverlayMode,
  tile: Tile,
  coverage: ServiceCoverage
): string {
  // Only show warning on tiles that have buildings needing coverage
  const needsCoverage = tileNeedsCoverage(tile);
  
  switch (mode) {
    case 'power':
      // Red warning only on unpowered buildings
      if (!needsCoverage) return NO_OVERLAY;
      return tile.building.powered ? NO_OVERLAY : UNCOVERED_WARNING;

    case 'water':
      // Red warning only on buildings without water
      if (!needsCoverage) return NO_OVERLAY;
      return tile.building.watered ? NO_OVERLAY : UNCOVERED_WARNING;

    case 'fire':
      // Red warning only on buildings outside fire coverage
      if (!needsCoverage) return NO_OVERLAY;
      return coverage.fire > 0 ? NO_OVERLAY : UNCOVERED_WARNING;

    case 'police':
      // Red warning only on buildings outside police coverage
      if (!needsCoverage) return NO_OVERLAY;
      return coverage.police > 0 ? NO_OVERLAY : UNCOVERED_WARNING;

    case 'health':
      // Red warning only on buildings outside health coverage
      if (!needsCoverage) return NO_OVERLAY;
      return coverage.health > 0 ? NO_OVERLAY : UNCOVERED_WARNING;

    case 'education':
      // Red warning only on buildings outside education coverage
      if (!needsCoverage) return NO_OVERLAY;
      return coverage.education > 0 ? NO_OVERLAY : UNCOVERED_WARNING;

    case 'traffic': {
      // 只有道路/桥显示拥堵着色：绿 -> 黄 -> 红
      const isRoadTile = isRoadType(tile.building.type) || tile.building.type === 'bridge';
      if (!isRoadTile) return NO_OVERLAY;
      const ratio = Math.max(0, Math.min(1, (tile.traffic ?? 0) / 1.2));
      const r = Math.round(34 + ratio * 205);
      const g = Math.round(197 - ratio * 130);
      const b = Math.round(94 - ratio * 60);
      return `rgba(${r}, ${g}, ${b}, 0.72)`;
    }

    case 'landValue': {
      if (tile.building.type === 'water') return NO_OVERLAY;
      const t = Math.max(0, Math.min(1, ((tile.landValue ?? 50) - 10) / 90));
      // 低地价冷色（蓝灰） → 高地价暖金色
      const r = Math.round(70 + t * 180);
      const g = Math.round(110 + t * 110);
      const b = Math.round(190 - t * 140);
      return `rgba(${r}, ${g}, ${b}, 0.55)`;
    }

    case 'noise': {
      if (tile.building.type === 'water') return NO_OVERLAY;
      const n = Math.max(0, Math.min(100, tile.sim?.noise ?? 0));
      if (n < 4) return NO_OVERLAY;
      const t = n / 100;
      return `rgba(${Math.round(250)}, ${Math.round(204 - t * 150)}, ${Math.round(21)}, ${(0.12 + t * 0.55).toFixed(3)})`;
    }

    case 'accessibility': {
      if (tile.building.type === 'water') return NO_OVERLAY;
      const a = Math.max(0, Math.min(100, tile.sim?.accessibility ?? 0));
      if (a < 1) return NO_OVERLAY;
      const t = a / 100;
      return `rgba(56, 189, 248, ${(0.08 + t * 0.62).toFixed(3)})`;
    }

    case 'parking': {
      // 停车压力：建筑（0=车位充足 → 1=缺口大）；停车场（0=空场 → 1=满位）
      const pressure = tile.sim?.parkingStress;
      if (pressure === undefined || tile.building.type === 'water') return NO_OVERLAY;
      if (pressure <= 0.02) return 'rgba(34, 197, 94, 0.16)';
      const t = Math.max(0, Math.min(1, pressure));
      // 绿 → 黄 → 红
      const r = Math.round(34 + t * 205);
      const g = Math.round(197 - t * 130);
      const b = Math.round(94 - t * 40);
      return `rgba(${r}, ${g}, ${b}, ${(0.22 + t * 0.46).toFixed(3)})`;
    }

    case 'transit': {
      // 线路图层：公交站牌/车场浅蓝底，高铁轨道与高铁站紫色高亮，普铁淡灰蓝
      const b = tile.building;
      if (b.type === 'rail') {
        return b.railGrade === 'high_speed' ? 'rgba(139, 92, 246, 0.72)' : 'rgba(148, 163, 184, 0.32)';
      }
      // 高铁高架桥（跨水）：与高铁轨道同为紫色高亮
      if (b.type === 'bridge' && b.bridgeTrackType === 'hsr') return 'rgba(139, 92, 246, 0.72)';
      if (b.type === 'grand_rail_terminal') return 'rgba(139, 92, 246, 0.45)';
      if (b.type === 'bus_terminal') return 'rgba(14, 165, 233, 0.32)';
      if (b.type === 'bus_stop') return 'rgba(56, 189, 248, 0.45)';
      return NO_OVERLAY;
    }

    case 'subway':
      // Underground view overlay - keep existing behavior
      return tile.hasSubway
        ? 'rgba(245, 158, 11, 0.7)'  // Bright amber for existing subway
        : 'rgba(40, 30, 20, 0.4)';   // Dark brown tint for "underground" view

    case 'none':
    default:
      return NO_OVERLAY;
  }
}

/**
 * Get the overlay mode that should be shown for a given tool.
 * Returns 'none' if the tool doesn't have an associated overlay.
 */
export function getOverlayForTool(tool: string): OverlayMode {
  return TOOL_TO_OVERLAY_MAP[tool] ?? 'none';
}

/** List of all overlay modes (for iteration) */
export const OVERLAY_MODES: OverlayMode[] = [
  'none', 'power', 'water', 'fire', 'police', 'health', 'education', 'subway',
  'traffic', 'landValue', 'noise', 'accessibility', 'parking', 'transit',
];

// ============================================================================
// Service Radius Overlay Helpers
// ============================================================================

/** Map overlay modes to their corresponding service building types */
export const OVERLAY_TO_BUILDING_TYPES: Record<OverlayMode, string[]> = {
  none: [],
  power: ['power_plant', 'nuclear_plant', 'green_energy_plant'],
  water: ['water_tower', 'water_treatment', 'water_recycling', 'desalination_plant'],
  fire: ['fire_station'],
  police: ['police_station'],
  health: ['hospital', 'sewage_treatment'],
  education: ['school', 'university'],
  subway: ['subway_station'],
  traffic: [],
  landValue: [],
  noise: [],
  accessibility: [],
  parking: [],
  transit: [],
};

/** Overlay circle stroke colors (light/visible colors) */
export const OVERLAY_CIRCLE_COLORS: Record<OverlayMode, string> = {
  none: 'transparent',
  power: 'rgba(251, 191, 36, 0.8)',    // Amber
  water: 'rgba(96, 165, 250, 0.8)',    // Blue
  fire: 'rgba(248, 113, 113, 0.8)',    // Light red
  police: 'rgba(147, 197, 253, 0.8)',  // Light blue
  health: 'rgba(134, 239, 172, 0.8)',  // Light green
  education: 'rgba(196, 181, 253, 0.8)', // Light purple
  subway: 'rgba(253, 224, 71, 0.8)',   // Yellow
  traffic: 'transparent',
  landValue: 'transparent',
  noise: 'transparent',
  accessibility: 'transparent',
  parking: 'transparent',
  transit: 'transparent',
};

/** Building highlight glow colors */
export const OVERLAY_HIGHLIGHT_COLORS: Record<OverlayMode, string> = {
  none: 'transparent',
  power: 'rgba(251, 191, 36, 1)',      // Amber
  water: 'rgba(96, 165, 250, 1)',      // Blue  
  fire: 'rgba(239, 68, 68, 1)',        // Red
  police: 'rgba(59, 130, 246, 1)',     // Blue
  health: 'rgba(34, 197, 94, 1)',      // Green
  education: 'rgba(168, 85, 247, 1)',  // Purple
  subway: 'rgba(234, 179, 8, 1)',      // Yellow
  traffic: 'transparent',
  landValue: 'transparent',
  noise: 'transparent',
  accessibility: 'transparent',
  parking: 'transparent',
  transit: 'transparent',
};

/** Overlay circle fill colors (subtle, for area visibility) */
export const OVERLAY_CIRCLE_FILL_COLORS: Record<OverlayMode, string> = {
  none: 'transparent',
  power: 'rgba(251, 191, 36, 0.12)',
  water: 'rgba(96, 165, 250, 0.12)',
  fire: 'rgba(248, 113, 113, 0.12)',
  police: 'rgba(147, 197, 253, 0.12)',
  health: 'rgba(134, 239, 172, 0.12)',
  education: 'rgba(196, 181, 253, 0.12)',
  subway: 'rgba(253, 224, 71, 0.12)',
  traffic: 'transparent',
  landValue: 'transparent',
  noise: 'transparent',
  accessibility: 'transparent',
  parking: 'transparent',
  transit: 'transparent',
};
