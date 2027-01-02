import { BUILD_GROUPS, STARTER_TOOLS, type BuildGroupKey, type BuildSection } from '@/components/game/buildCatalog';
import { type Tool } from '@/types/game';

export type MobileGroup = BuildGroupKey | 'quick';
export type MobileSectionMemory = Partial<Record<MobileGroup, string>>;
export const MOBILE_GROUPS = [
  { key: 'quick' as const, label: '常用' },
  ...BUILD_GROUPS,
];

export function mobileSections(group: MobileGroup, favorites: Tool[], recent: Tool[]): BuildSection[] {
  if (group === 'quick') {
    return [
      { key: 'favorites', label: '我的收藏', tools: favorites },
      { key: 'recent', label: '最近使用', tools: recent },
      { key: 'starter', label: '开局常用', tools: STARTER_TOOLS },
    ];
  }
  return BUILD_GROUPS.find(item => item.key === group)!.sections;
}

/** 点当前素材可回到对应子类。取样和搜索可能产生从未浏览过的素材。 */
export function locateMobileTool(tool: Tool, memory: MobileSectionMemory) {
  const group = BUILD_GROUPS.find(item => item.tools.includes(tool));
  if (!group) return null;
  const previous = group.sections.find(section => section.key === memory[group.key] && section.tools.includes(tool));
  const section = previous ?? group.sections.find(section => section.tools.includes(tool))!;
  return { group: group.key, section: section.key };
}

// 固定收藏顺序，最近使用补空位。新玩家保留铁路和三类分区的直接入口。
const initial: Tool[] = ['rail', 'zone_residential', 'zone_commercial', 'zone_industrial'];
export function mobileQuickTools(favorites: Tool[], recent: Tool[]): Tool[] {
  return [...new Set([...favorites, ...recent, ...initial])].slice(0, 8);
}

export function defaultQuickSection(favorites: Tool[], recent: Tool[]) {
  return favorites.length ? 'favorites' : recent.length ? 'recent' : 'starter';
}

