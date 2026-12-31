/**
 * 交通事故写实模型（IsoCity）
 *
 * 与 crimeWatch.ts / fireCombat.ts 同构：canvas 车辆系统负责事故生成、
 * 救护车出车与现场处置，本模块提供共享常量与判定函数。
 * 事故发生在路面上：车流量越大、时段越拥挤、雨雪湿滑，事故率越高；
 * 没有医院的画面层事故仍会以「轻微剐蹭自行挪车」的方式自清。
 */

import type { Weather } from '../types/realism';

/** 每家医院同时在编的救护车数量（含出车、现场处置、归队途中） */
export const MAX_AMBULANCES_PER_HOSPITAL = 1;

/** 全城同时进行中的事故上限（画面演出密度控制） */
export const MAX_ACTIVE_ACCIDENTS = 2;

/** 救护车行驶速度（格/游戏秒，模拟速度 1x 时） */
export const AMBULANCE_SPEED = 0.85;

/** 无人处置时轻微剐蹭的自行挪车时间（游戏秒） */
export const ACCIDENT_SELF_CLEAR_SECONDS = 40;

/** 救护车到场后的现场处置时长（游戏秒）：伤情越重越久 */
export function accidentSceneSeconds(severity: AccidentSeverity): number {
  return severity === 'serious' ? 14 : 8;
}

export type AccidentSeverity = 'minor' | 'serious';

/** 一起进行中的交通事故（canvas 侧持有的运行时状态） */
export interface AccidentIncident {
  x: number;
  y: number;
  severity: AccidentSeverity;
  /** 自清倒计时（游戏秒；已派救护车时冻结） */
  timeRemaining: number;
  /** 事故初报时的总倒计时 */
  totalTime: number;
  /** 已派出的救护车 id（null = 尚未派车） */
  vehicleId: number | null;
  /** 出车时预估的单程行驶耗时（游戏秒） */
  dispatchSeconds: number;
}

/**
 * 一次事故判定的发生概率（每次检查调用一次）。
 * - 时段：早晚高峰与雨雪天事故率显著上升，深夜车少绝对数低；
 * - 天气：暴雨/降雪湿滑路面，制动距离变长；
 * - 路况：数据层 BPR 流量/容量比越高越容易追尾。
 */
export function accidentSpawnChance(hour: number, weather: Weather, congestionRatio: number): number {
  const h = ((hour % 24) + 24) % 24;
  let hourFactor = 0.8;
  if ((h >= 7 && h < 9.5) || (h >= 17 && h < 19.5)) hourFactor = 1.6; // 高峰
  else if (h >= 9.5 && h < 17) hourFactor = 1.0; // 白天平峰
  else if (h >= 19.5 && h < 23) hourFactor = 0.9; // 夜间
  else if (h >= 23 || h < 5) hourFactor = 0.45; // 深夜车少

  const weatherFactor = weather === 'storm' ? 2.2
    : weather === 'snow' ? 2.0
    : weather === 'rain' ? 1.7
    : weather === 'heatwave' ? 1.1
    : 1;

  // 拥堵比（flow/capacity）0~2.5+，线性放大并封顶
  const flowFactor = 0.4 + Math.min(1.6, Math.max(0, congestionRatio) * 0.8);

  return 0.045 * hourFactor * weatherFactor * flowFactor;
}

/** 事故严重度：拥堵追尾更容易出严重事故 */
export function pickAccidentSeverity(
  congestionRatio: number,
  rng: () => number
): AccidentSeverity {
  const seriousChance = Math.min(0.45, 0.12 + congestionRatio * 0.12);
  return rng() < seriousChance ? 'serious' : 'minor';
}

// ---------------------------------------------------------------------------
// 事故结算登记表（canvas 写入，simulateTick 读取；模式与 fireCombat/crimeWatch 一致）
// 事故不再是纯演出：救护车处置/轻微自清都上报模拟层，折算成事故压力，
// 拉低城市幸福度，并计入月度统计与年鉴。
// ---------------------------------------------------------------------------

export interface AccidentOutcome {
  kind: 'handled' | 'self_cleared';
  severity: AccidentSeverity;
  x: number;
  y: number;
  /** handled：从出车到处置完毕的总耗时（游戏秒） */
  responseSeconds?: number;
}

/** 事故压力上限（0~100）——与 crimePressure 同构 */
export const ACCIDENT_PRESSURE_MAX = 100;

/** 事故压力对幸福度的折算系数（低于治安的 0.18：事故是突发扰动而非持续恐慌） */
export const ACCIDENT_PRESSURE_HAPPINESS_FACTOR = 0.08;

/** 事故压力每日自然回落 */
export function dailyAccidentPressureDecay(): number {
  return 2;
}

/** 各结局对事故压力的冲击：严重 > 轻微；无人送医（自清）比及时处置冲击更大 */
export function accidentPressureShock(kind: AccidentOutcome['kind'], severity: AccidentSeverity): number {
  const base = severity === 'serious' ? 2.4 : 0.8;
  return kind === 'handled' ? base : base * 1.8;
}

/** 严重度统计权重（月度事故按严重度加权计数） */
export function accidentSeverityWeight(severity: AccidentSeverity): number {
  return severity === 'serious' ? 2 : 1;
}

const pendingAccidentOutcomes: AccidentOutcome[] = [];

/** 上报一起事故的结局（送医处置或轻微自清） */
export function reportAccidentOutcome(outcome: AccidentOutcome): void {
  pendingAccidentOutcomes.push(outcome);
  if (pendingAccidentOutcomes.length > 64) pendingAccidentOutcomes.shift();
}

/** 取出并清空 pending 的结算（simulateTick 每 tick 调用一次） */
export function drainAccidentOutcomes(): AccidentOutcome[] {
  if (pendingAccidentOutcomes.length === 0) return [];
  return pendingAccidentOutcomes.splice(0, pendingAccidentOutcomes.length);
}

/** 清空未结算队列（重开/读档时调用，避免旧城市事故串档） */
export function clearAccidentOutcomes(): void {
  pendingAccidentOutcomes.length = 0;
}

/** 把一组结算折算进事故压力与月度统计（纯函数，供 simulation 调用） */
export function applyAccidentOutcomes(
  outcomes: AccidentOutcome[],
  pressure: number
): { pressure: number; handled: number; total: number; responseSeconds: number; responseCount: number } {
  let p = pressure;
  let handled = 0;
  let total = 0;
  let responseSeconds = 0;
  let responseCount = 0;
  for (const outcome of outcomes) {
    const weight = accidentSeverityWeight(outcome.severity);
    total += weight;
    if (outcome.kind === 'handled') {
      handled += weight;
      const seconds = outcome.responseSeconds;
      if (seconds !== undefined && Number.isFinite(seconds) && seconds >= 0) {
        responseSeconds += seconds;
        responseCount++;
      }
    }
    p = Math.min(ACCIDENT_PRESSURE_MAX, Math.max(0, p + accidentPressureShock(outcome.kind, outcome.severity)));
  }
  return { pressure: p, handled, total, responseSeconds, responseCount };
}
