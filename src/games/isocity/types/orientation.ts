/**
 * 小区设施的朝向与通行语义
 *
 * 等距网格的两条轴：
 * - 南北向 (ns)：世界 x 轴，屏幕上 左上 ↔ 右下（ROAD_DIRECTION_OFFSETS north/south）
 * - 东西向 (ew)：世界 y 轴，屏幕上 右上 ↔ 左下（ROAD_DIRECTION_OFFSETS east/west）
 *
 * 等距投影下，水平镜像恰好把一条轴变成另一条轴（等价于绕垂直轴旋转 90°），
 * 因此对前后对称的门/道闸/围墙只需两种朝向即可覆盖四个物理方向。
 */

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
]);

/** 机动车可穿行的门道（大门本体兼作路面通道） */
export const VEHICLE_GATE_TYPES = new Set<string>([
  'community_gate_main',
  'parking_barrier',
  'garage_entrance',
]);

/** 行人可穿行的门道（含人行门禁） */
export const PEDESTRIAN_GATE_TYPES = new Set<string>([
  'community_gate_main',
  'parking_barrier',
  'garage_entrance',
  'pedestrian_gate',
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

/**
 * 朝向设施的确定性镜像状态，替代原先按坐标随机镜像。
 *
 * 世界朝向只有两种（南北向 / 东西向），而等距投影下视角旋转 90° 恰好等价于
 * 把一条轴镜像成另一条轴：因此屏幕上的镜像状态 = 世界朝向 ⊕ 视角旋转奇偶。
 * 漏掉视角旋转项会让门/围墙在旋转后的视角里看起来朝向翻转，围墙也会判定不上门柱。
 *
 * 返回 undefined 表示非朝向设施，继续沿用原有逻辑。
 */
export function getOrientedMirror(
  type: string | null | undefined,
  orientation?: DecorOrientation,
  viewRotation: number = 0
): boolean | undefined {
  if (!isOrientedDecorType(type)) return undefined;
  // community_gate_main 基础精灵两柱沿右上↔左下（世界 y 轴），通道沿南北向（世界 x 轴）；
  // 其余朝向设施同样以 orientation === 1 作为镜像态。
  const worldMirror = orientation === 1;
  const rotatedQuarter = (((Math.round(viewRotation) % 4) + 4) % 4) % 2 === 1;
  return rotatedQuarter ? !worldMirror : worldMirror;
}
