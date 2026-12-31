/**
 * 全局统一速度倍率表（IsoCity 拟真修正）
 *
 * 模拟层的权威节律：speedIntervalMs { 1: 2000, 2: 1000, 3: 500 } → 1x / 2x / 4x。
 * 此前各画面系统各自为政（汽车 2.5x、案件 3x、船只 2x、施工 2.6x…），
 * 导致换挡时所有实体的「1 游戏分钟」对应的真实秒数互不相同——高速档下
 * 船跑得比数据层慢一半、红绿灯相对周期被拉长 4 倍。
 *
 * 本表是唯一权威来源：车辆、行人、公交车、自行车、船只、飞机、列车、
 * 应急车辆、施工动画、治安/事故事件计时全部引用它。
 */

export function speedMultiplierFor(speed: number | undefined | null): number {
  if (!speed) return 0; // 暂停
  switch (speed) {
    case 1: return 1;
    case 2: return 2;
    case 3: return 4;
    default: return 1;
  }
}
