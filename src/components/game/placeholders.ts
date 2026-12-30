// ============================================================================
// PLACEHOLDER BUILDING COLORS
// ============================================================================
// Colors for rendering buildings before sprites are loaded
// Based on zone/category for visual consistency

import { DECOR_DEFINITION_LIST, type DecorCategory } from '@/games/isocity/types/decorations';
import { LANDMARK_DEFINITION_LIST, type LandmarkGroup } from '@/games/isocity/types/landmarks';

export interface PlaceholderColor {
  top: string;
  left: string;
  right: string;
  height: number;
}

export const PLACEHOLDER_COLORS: Record<string, PlaceholderColor> = {
  // Residential - greens
  house_small: { top: '#4ade80', left: '#22c55e', right: '#86efac', height: 0.6 },
  house_medium: { top: '#4ade80', left: '#22c55e', right: '#86efac', height: 0.8 },
  mansion: { top: '#22c55e', left: '#16a34a', right: '#4ade80', height: 1.0 },
  apartment_low: { top: '#22c55e', left: '#16a34a', right: '#4ade80', height: 1.2 },
  apartment_high: { top: '#16a34a', left: '#15803d', right: '#22c55e', height: 1.8 },
  // Commercial - blues
  shop_small: { top: '#60a5fa', left: '#3b82f6', right: '#93c5fd', height: 0.5 },
  shop_medium: { top: '#60a5fa', left: '#3b82f6', right: '#93c5fd', height: 0.7 },
  office_low: { top: '#3b82f6', left: '#2563eb', right: '#60a5fa', height: 1.3 },
  office_high: { top: '#2563eb', left: '#1d4ed8', right: '#3b82f6', height: 2.0 },
  mall: { top: '#1d4ed8', left: '#1e40af', right: '#2563eb', height: 1.0 },
  // Industrial - oranges/ambers
  factory_small: { top: '#fbbf24', left: '#f59e0b', right: '#fcd34d', height: 0.6 },
  factory_medium: { top: '#f59e0b', left: '#d97706', right: '#fbbf24', height: 0.9 },
  factory_large: { top: '#d97706', left: '#b45309', right: '#f59e0b', height: 1.2 },
  warehouse: { top: '#fbbf24', left: '#f59e0b', right: '#fcd34d', height: 0.7 },
  // Services - purples/pinks
  police_station: { top: '#818cf8', left: '#6366f1', right: '#a5b4fc', height: 0.8 },
  fire_station: { top: '#f87171', left: '#ef4444', right: '#fca5a5', height: 0.8 },
  hospital: { top: '#f472b6', left: '#ec4899', right: '#f9a8d4', height: 1.2 },
  school: { top: '#c084fc', left: '#a855f7', right: '#d8b4fe', height: 0.8 },
  university: { top: '#a855f7', left: '#9333ea', right: '#c084fc', height: 1.0 },
  // Parks - teals
  park: { top: '#2dd4bf', left: '#14b8a6', right: '#5eead4', height: 0.2 },
  park_large: { top: '#14b8a6', left: '#0d9488', right: '#2dd4bf', height: 0.3 },
  tennis: { top: '#5eead4', left: '#2dd4bf', right: '#99f6e4', height: 0.2 },
  tree: { top: '#22c55e', left: '#16a34a', right: '#4ade80', height: 0.5 },
  // Utilities - grays
  power_plant: { top: '#9ca3af', left: '#6b7280', right: '#d1d5db', height: 1.0 },
  water_tower: { top: '#60a5fa', left: '#3b82f6', right: '#93c5fd', height: 1.4 },
  subway_station: { top: '#6b7280', left: '#4b5563', right: '#9ca3af', height: 0.5 },
  // Special - golds
  stadium: { top: '#fbbf24', left: '#f59e0b', right: '#fcd34d', height: 0.8 },
  museum: { top: '#e879f9', left: '#d946ef', right: '#f0abfc', height: 0.9 },
  airport: { top: '#9ca3af', left: '#6b7280', right: '#d1d5db', height: 0.4 },
  space_program: { top: '#f1f5f9', left: '#e2e8f0', right: '#f8fafc', height: 1.5 },
  city_hall: { top: '#fbbf24', left: '#f59e0b', right: '#fcd34d', height: 1.2 },
  amusement_park: { top: '#fb7185', left: '#f43f5e', right: '#fda4af', height: 0.8 },
  // Default for unknown/park buildings
  default: { top: '#9ca3af', left: '#6b7280', right: '#d1d5db', height: 0.6 },
};

// 装饰元素占位色（按类别区分，精灵图加载前短暂显示）
const DECOR_PLACEHOLDER_COLORS: Record<DecorCategory, PlaceholderColor> = {
  water: { top: '#7dd3fc', left: '#38bdf8', right: '#bae6fd', height: 0.3 },
  waterfront: { top: '#99d5d0', left: '#4fa3a5', right: '#c7ebe6', height: 0.4 },
  street: { top: '#d6d3d1', left: '#a8a29e', right: '#e7e5e4', height: 0.45 },
  nature: { top: '#86efac', left: '#4ade80', right: '#bbf7d0', height: 0.7 },
  vendor: { top: '#fdba74', left: '#fb923c', right: '#fed7aa', height: 0.5 },
  community: { top: '#e2c8a4', left: '#c49a6c', right: '#f2e2cc', height: 0.6 },
  fence: { top: '#d8cbb8', left: '#a58e72', right: '#efe3d0', height: 0.4 },
};

for (const definition of DECOR_DEFINITION_LIST) {
  PLACEHOLDER_COLORS[definition.type] = DECOR_PLACEHOLDER_COLORS[definition.category];
}

// 摩天楼/地标占位色（精灵图加载前短暂显示）：摩天楼用深蓝高盒，地标用金色
const LANDMARK_PLACEHOLDER_COLORS: Record<LandmarkGroup, PlaceholderColor> = {
  skyscraper: { top: '#60a5fa', left: '#1d4ed8', right: '#93c5fd', height: 2.0 },
  landmark: { top: '#fcd34d', left: '#b45309', right: '#fde68a', height: 1.2 },
  residential: PLACEHOLDER_COLORS.house_medium,
  commercial: PLACEHOLDER_COLORS.shop_medium,
  industrial: PLACEHOLDER_COLORS.factory_medium,
  research: PLACEHOLDER_COLORS.university,
  agriculture: { top: '#bbd986', left: '#75994c', right: '#91b75e', height: 0.35 },
  parks: PLACEHOLDER_COLORS.park,
  sports: PLACEHOLDER_COLORS.tennis,
  waterfront: DECOR_PLACEHOLDER_COLORS.waterfront,
  community: DECOR_PLACEHOLDER_COLORS.community,
  parking: { top: '#9aa3ad', left: '#4b5560', right: '#7d8792', height: 0.18 },
  transit: { top: '#60a5fa', left: '#1e40af', right: '#93c5fd', height: 0.55 },
};

for (const definition of LANDMARK_DEFINITION_LIST) {
  PLACEHOLDER_COLORS[definition.type] = LANDMARK_PLACEHOLDER_COLORS[definition.group];
}

/**
 * Draw a placeholder isometric building box when sprites aren't loaded yet.
 * Uses simple colored 3D boxes that match the zone/category.
 */
export function drawPlaceholderBuilding(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  buildingType: string,
  tileWidth: number,
  tileHeight: number
): void {
  const colors = PLACEHOLDER_COLORS[buildingType] || PLACEHOLDER_COLORS.default;
  const boxHeight = tileHeight * colors.height;
  
  const w = tileWidth;
  const h = tileHeight;
  const cx = x + w / 2;
  const topY = y - boxHeight;
  
  // Draw left face (darker)
  ctx.fillStyle = colors.left;
  ctx.beginPath();
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(cx, y + h);
  ctx.lineTo(cx, topY + h);
  ctx.lineTo(x, topY + h / 2);
  ctx.closePath();
  ctx.fill();
  
  // Draw right face (lighter)
  ctx.fillStyle = colors.right;
  ctx.beginPath();
  ctx.moveTo(x + w, y + h / 2);
  ctx.lineTo(cx, y + h);
  ctx.lineTo(cx, topY + h);
  ctx.lineTo(x + w, topY + h / 2);
  ctx.closePath();
  ctx.fill();
  
  // Draw top face
  ctx.fillStyle = colors.top;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(x + w, topY + h / 2);
  ctx.lineTo(cx, topY + h);
  ctx.lineTo(x, topY + h / 2);
  ctx.closePath();
  ctx.fill();
  
  // Add subtle edge lines
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(x + w, topY + h / 2);
  ctx.lineTo(cx, topY + h);
  ctx.lineTo(x, topY + h / 2);
  ctx.closePath();
  ctx.stroke();
}
