/**
 * 治安写实模型（IsoCity）
 *
 * 与 fireCombat.ts 同构：canvas 车辆系统负责案件生成、出警与现场处置，
 * 本模块提供共享常量/判定函数，以及「案件结算登记表」——
 * 案件是破获还是嫌疑人逃脱，由 canvas 上报，simulateTick 每 tick 读取，
 * 折算成治安压力（crimePressure），进而影响 stats.safety、满意度与月度年鉴。
 */

import type { Tile } from '@/types/game';
import { getCrimeSeverity, type CrimeSeverity, type CrimeType } from '@/components/game/incidentData';

/** 每个警察局同时在编的巡逻车数量（含出警、现场处置、归队途中） */
export const MAX_POLICE_CARS_PER_STATION = 2;

/** 警车在道路上行驶速度（格/游戏秒，模拟速度 1x 时） */
export const POLICE_CAR_SPEED = 0.9;

/** 治安压力上限（0~100） */
export const CRIME_PRESSURE_MAX = 100;

/** 治安压力对 stats.safety 的折算系数 */
export const CRIME_PRESSURE_SAFETY_FACTOR = 0.45;

/** 治安压力对城市幸福度的折算系数（在空间满意度覆盖之后扣除） */
export const CRIME_PRESSURE_HAPPINESS_FACTOR = 0.18;

/** 未破案件推高治安压力的系数 */
export const CRIME_ESCAPE_SHOCK = 1.6;

/** 破获案件缓解治安压力的系数 */
export const CRIME_RESOLVE_RELIEF = 0.6;

/** 案件严重度权重（用于治安压力折算） */
export function crimeSeverityWeight(severity: CrimeSeverity): number {
  switch (severity) {
    case 'critical':
      return 5.5;
    case 'high':
      return 3.2;
    case 'medium':
      return 1.8;
    default:
      return 1;
  }
}

/** 严重度排序值（调度优先级：数字越大越优先） */
export const CRIME_SEVERITY_RANK: Record<CrimeSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export const CRIME_SEVERITY_LABEL: Record<CrimeSeverity, string> = {
  low: '轻微',
  medium: '一般',
  high: '严重',
  critical: '危急',
};

/** 警车到场后的现场处置时长（游戏秒）：越严重的案件耗时越久 */
export function policeSceneSeconds(severity: CrimeSeverity): number {
  switch (severity) {
    case 'critical':
      return 9;
    case 'high':
      return 6;
    case 'medium':
      return 4;
    default:
      return 3;
  }
}

/** 治安压力每日自然回落（治安覆盖率越高回落越快） */
export function dailyCrimePressureDecay(avgPoliceCoverage: number): number {
  const coverage = Math.max(0, Math.min(100, avgPoliceCoverage));
  return 1 + coverage * 0.03;
}

/**
 * 时段对案件发生率的影响：深夜最多、清晨最少。
 * hour 为 0~24 的时钟小时（可带小数）。
 */
export function crimeTimeOfDayFactor(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 22 || h < 5) return 1.55; // 深夜
  if (h >= 18) return 1.25; // 傍晚至夜间
  if (h < 8) return 0.7; // 清晨
  if (h < 17) return 0.85; // 白天
  return 1.0; // 17:00-18:00
}

/**
 * 地块当前「人流活动度」对发案概率的修正系数（1 = 中性）。
 * 犯罪跟着人和机会走：住宅深夜高危、商业营业时段（9-21）高危、
 * 办公/工业区白天高危；深夜空无一人的商场写字楼几乎不发案。
 * 与 crimeTimeOfDayFactor 相乘使用：前者管「什么时候总体多发」，
 * 本函数管「此刻哪里有人、哪里有机会」。
 */
export function crimeActivityBias(
  population: number,
  jobs: number,
  isCommercial: boolean,
  hour: number
): number {
  const h = ((hour % 24) + 24) % 24;
  const residentialBias = population > 0
    ? (h >= 22 || h < 6 ? 1.5 : h >= 18 ? 1.1 : h >= 9 ? 0.5 : 0.9)
    : 0;
  const workBias = jobs > 0
    ? (isCommercial
        ? (h >= 9 && h < 21 ? 1.6 : h >= 21 && h < 23 ? 0.7 : 0.25)
        : (h >= 8 && h < 18 ? 1.15 : 0.2))
    : 0;
  const bias = Math.max(residentialBias, workBias);
  return bias > 0 ? bias : 0.15; // 无人在场的建筑仍保留极低的基础发案可能
}

/** 已建成、未废弃且通电的警察局才能接警出车 */
export function isPoliceStationOperational(building: Tile['building'] | undefined): boolean {
  if (!building || building.abandoned) return false;
  if (building.constructionProgress !== undefined && building.constructionProgress < 100) return false;
  if (building.powered === false) return false;
  return true;
}

/** 城市里是否至少有一座可出警的警察局（供提示框说明「无人出警」的原因） */
export function hasOperationalPoliceStation(grid: Tile[][], gridSize: number): boolean {
  if (!grid || gridSize <= 0) return false;
  for (let y = 0; y < gridSize; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < gridSize; x++) {
      const tile = row[x];
      if (tile?.building.type === 'police_station' && isPoliceStationOperational(tile.building)) return true;
    }
  }
  return false;
}

/** 一起进行中的治安案件（canvas 侧持有的运行时状态） */
export interface CrimeIncident {
  x: number;
  y: number;
  type: CrimeType;
  severity: CrimeSeverity;
  /** 嫌疑人逃离倒计时（游戏秒；已派警时冻结） */
  timeRemaining: number;
  /** 案件初报时的总倒计时 */
  totalTime: number;
  /** 已派出的警车 id（null = 尚未派警） */
  vehicleId: number | null;
  /** 出警时预估的单程行驶耗时（游戏秒，用于统计响应时间） */
  dispatchSeconds: number;
}

/** 案件结算结果：canvas 上报给模拟层 */
export interface CrimeOutcome {
  kind: 'resolved' | 'escaped';
  crimeType: CrimeType;
  x: number;
  y: number;
  /** 破案时：从出警到现场处置完毕的总耗时（游戏秒） */
  responseSeconds?: number;
}

// ---------------------------------------------------------------------------
// 案件结算登记表（canvas 写入，simulateTick 读取；模式与 fireCombat 压制力表一致）
// ---------------------------------------------------------------------------

const pendingOutcomes: CrimeOutcome[] = [];

/** 上报一起案件的结局（破获或嫌疑人逃脱） */
export function reportCrimeOutcome(outcome: CrimeOutcome): void {
  pendingOutcomes.push(outcome);
  if (pendingOutcomes.length > 64) pendingOutcomes.shift();
}

/** 取出并清空 pending 的结算（simulateTick 每 tick 调用一次） */
export function drainCrimeOutcomes(): CrimeOutcome[] {
  if (pendingOutcomes.length === 0) return [];
  return pendingOutcomes.splice(0, pendingOutcomes.length);
}

/** 清空未结算队列（重开/读档时调用，避免旧城市案件串档） */
export function clearCrimeOutcomes(): void {
  pendingOutcomes.length = 0;
}

/** 把一组结算折算进治安压力与月度统计（纯函数，供 simulation 调用） */
export function applyCrimeOutcomes(
  outcomes: CrimeOutcome[],
  pressure: number
): {
  pressure: number;
  resolved: number;
  escaped: number;
  responseSeconds: number;
} {
  let p = pressure;
  let resolved = 0;
  let escaped = 0;
  let responseSeconds = 0;
  for (const outcome of outcomes) {
    const weight = crimeSeverityWeight(getCrimeSeverity(outcome.crimeType));
    if (outcome.kind === 'resolved') {
      resolved += 1;
      responseSeconds += outcome.responseSeconds ?? 0;
      p = Math.max(0, p - weight * CRIME_RESOLVE_RELIEF);
    } else {
      escaped += 1;
      p = Math.min(CRIME_PRESSURE_MAX, p + weight * CRIME_ESCAPE_SHOCK);
    }
  }
  return { pressure: p, resolved, escaped, responseSeconds };
}
