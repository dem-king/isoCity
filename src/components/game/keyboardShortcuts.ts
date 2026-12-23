import type { Tool } from '@/types/game';

/**
 * 桌面端单键工具快捷键。
 * 键位参考同类城市建造游戏（B = 推土机，R/C/I = 分区），并避开
 * Q/E（旋转视角）、W/A/S/D（平移）、P（暂停）等已有按键。
 */
export const TOOL_HOTKEYS: Partial<Record<Tool, string>> = {
  select: 'Esc',
  bulldoze: 'B',
  road: '1',
  avenue: '2',
  highway: '3',
  zone_residential: 'R',
  zone_commercial: 'C',
  zone_industrial: 'I',
};

/** 反向映射：按下的键（小写）-> 工具。不包含 Esc（由取消逻辑处理）。 */
export const KEY_TO_TOOL: Record<string, Tool> = {
  b: 'bulldoze',
  '1': 'road',
  '2': 'avenue',
  '3': 'highway',
  r: 'zone_residential',
  c: 'zone_commercial',
  i: 'zone_industrial',
};
