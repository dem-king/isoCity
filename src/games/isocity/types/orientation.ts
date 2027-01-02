/** 南北向通道沿世界 x 轴，东西向沿世界 y 轴，与 ROAD_DIRECTION_OFFSETS 一致。 */
export type DecorOrientation = 0 | 1;

export const ORIENTATION_LABELS = ['南北向', '东西向'] as const;

export const ORIENTATIONS: DecorOrientation[] = [0, 1];

/** 支持手动调整朝向的小区设施 */
export const ORIENTED_DECOR_TYPES = new Set<string>([
  'community_gate_main',
  'parking_barrier',
  'pedestrian_gate',
  'garage_entrance',
  'security_booth',
  'community_fence',
  'community_signpost',
  'park_gate',
]);

/** 机动车可穿行的门道（大门本体兼作路面通道） */
export const VEHICLE_GATE_TYPES = new Set<string>([
  'community_gate_main',
  'parking_barrier',
  'garage_entrance',
  'park_gate',
]);

/** 行人可穿行的门道（含人行门禁） */
export const PEDESTRIAN_GATE_TYPES = new Set<string>([
  'community_gate_main',
  'parking_barrier',
  'garage_entrance',
  'pedestrian_gate',
  'park_gate',
]);

/** 通道轴向（ns 沿世界 x 轴，ew 沿世界 y 轴） */
export function getGateAxis(orientation: DecorOrientation | undefined): 'ns' | 'ew' {
  return orientation === 1 ? 'ew' : 'ns';
}

export function isOrientedDecorType(type: string | null | undefined): boolean {
  return !!type && ORIENTED_DECOR_TYPES.has(type);
}

export function isVehicleGateType(type: string | null | undefined): boolean {
  return !!type && VEHICLE_GATE_TYPES.has(type);
}

export function isPedestrianGateType(type: string | null | undefined): boolean {
  return !!type && PEDESTRIAN_GATE_TYPES.has(type);
}
