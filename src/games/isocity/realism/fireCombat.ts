/**
 * 真实灭火模型（IsoCity）
 *
 * 时间基线：simulateTick 每 tick = 15 游戏分钟（TICK_MINUTES）。
 * - 火势每 tick 自然增长（无人扑救时约 111 tick 烧毁，速度 1 下约 45 秒）。
 * - 消防车真实开到现场（canvas 车辆系统）后，在下面的登记表里登记压制力；
 *   simulateTick 每 tick 读取该压制力并削减 fireProgress。
 * - 火势越旺，压制效率越低（黄金期效应）：早到早灭，晚到需要补水或增援。
 */

/** 无消防时每 tick 火势增长量（0~100） */
export const FIRE_GROWTH_PER_TICK = 0.9;

/** 单辆消防车每 tick 的基础压制力 */
export const FIRE_TRUCK_POWER = 3.0;

/** 每个消防局同时在编消防车数量（含归队途中） */
export const MAX_TRUCKS_PER_STATION = 2;

/** 水罐满载可连续喷射的时间（秒；随模拟速度倍率消耗） */
export const FIRE_TRUCK_WATER_SECONDS = 15;

/** 明火扑灭后消防车原地确认的停留时间（秒） */
export const FIRE_SCENE_LINGER_SECONDS = 1.5;

export interface FireFootprint {
  width: number;
  height: number;
}

/** 建筑抗火强度：占地越大越难压制（1x1=1，2x2=2，3x3=3） */
export function fireToughness(footprint: FireFootprint): number {
  return Math.sqrt(Math.max(1, footprint.width * footprint.height));
}

/** 该建筑起火时需要同时到场的消防车数量 */
export function fireTruckDemand(footprint: FireFootprint): number {
  const area = footprint.width * footprint.height;
  if (area >= 9) return 3;
  if (area >= 4) return 2;
  return 1;
}

/** 火势越旺扑救越难：早期（黄金时间）效率最高，火势 100 时约降至 0.74 倍 */
export function fireCombatEffectiveness(fireProgress: number): number {
  const p = Math.max(0, Math.min(100, fireProgress));
  return 1 / (0.45 + (p / 100) * 0.75);
}

// ---------------------------------------------------------------------------
// 现场压制力登记表（canvas 车辆系统写入，simulation 读取）
// ---------------------------------------------------------------------------

interface TruckSuppression {
  x: number;
  y: number;
  power: number;
}

const activeSuppression = new Map<number, TruckSuppression>();

/** 登记某辆消防车正在对 (x, y) 喷水压制（每帧调用） */
export function setTruckFireSuppression(id: number, x: number, y: number, power: number): void {
  const existing = activeSuppression.get(id);
  if (existing) {
    existing.x = x;
    existing.y = y;
    existing.power = power;
    return;
  }
  activeSuppression.set(id, { x, y, power });
}

/** 移除某辆消防车的压制力（收工/离开/被移除时调用） */
export function clearTruckFireSuppression(id: number): void {
  activeSuppression.delete(id);
}

/** 清空所有压制力（重开/读档/重置时调用） */
export function clearAllFireSuppression(): void {
  activeSuppression.clear();
}

/** 读取 (x, y) 当前所有到场消防车的总压制力 */
export function getFireSuppressionAt(x: number, y: number): number {
  if (activeSuppression.size === 0) return 0;
  let total = 0;
  for (const truck of activeSuppression.values()) {
    if (truck.x === x && truck.y === y) total += truck.power;
  }
  return total;
}

// ---------------------------------------------------------------------------
// 分类起火率：建筑类型 × 季节 × 楼龄
// 替换旧「全类型统一 0.00003/天」——化工厂不会和民宅一样易燃，
// 冬季取暖/夏季空调电路过载推高住宅火灾，老旧建筑线路老化更危险。
// ---------------------------------------------------------------------------

const FIRE_PRONE_CRITICAL = new Set<string>(['chemical_plant', 'heavy_factory']);
const FIRE_PRONE_HIGH = new Set<string>(['factory_large', 'industrial_complex', 'warehouse', 'refinery']);
const FIRE_PRONE_MEDIUM = new Set<string>([
  'factory_small', 'factory_medium', 'tank_factory', 'aircraft_hangar',
  'data_center', 'logistics_center', 'construction_site',
]);
const RESIDENTIAL_TYPES = new Set<string>([
  'house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high', 'cabin_house',
]);

/** 基准起火率：每建筑每日（原值 0.00003，住宅取 0.7 倍略降，使商业工业火灾相对更常见） */
const BASE_IGNITE_PER_DAY = 0.00003;

export function randomFireIgniteChance(
  type: string,
  ageDays: number,
  season: 'spring' | 'summer' | 'autumn' | 'winter'
): number {
  let typeFactor = 1;
  if (FIRE_PRONE_CRITICAL.has(type)) typeFactor = 4;
  else if (FIRE_PRONE_HIGH.has(type)) typeFactor = 3;
  else if (FIRE_PRONE_MEDIUM.has(type)) typeFactor = 2.5;
  else if (RESIDENTIAL_TYPES.has(type)) typeFactor = 0.7;

  // 季节：冬季取暖（含住宅明火）、夏季空调电路过载
  const seasonFactor = season === 'winter' ? 1.25 : season === 'summer' ? 1.15 : 1;
  // 楼龄：电气线路老化，最老建筑 +60%
  const ageFactor = 1 + Math.min(0.6, Math.max(0, ageDays) / 200);

  return BASE_IGNITE_PER_DAY * typeFactor * seasonFactor * ageFactor;
}
