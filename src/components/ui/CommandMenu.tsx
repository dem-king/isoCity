'use client';

import { useBuildMessages } from '@/components/game/useBuildMessages';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { msg } from 'gt-next';
import { useGame } from '@/context/GameContext';
import { useCitizenEnglish, useCitizenFeedEnabled } from '@/components/game/panels/citizenFeedStore';
import { TOOL_INFO, type Tool, type GameState } from '@/types/game';
import { useMobile } from '@/hooks/useMobile';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { BUILD_GROUPS, BUILD_TOOLS, searchBuildTools } from '@/components/game/buildCatalog';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';

// Global callback to open the command menu
let openCommandMenuCallback: (() => void) | null = null;

export function openCommandMenu() {
  openCommandMenuCallback?.();
}

type PanelCommand = {
  panel: Exclude<GameState['activePanel'], 'none'>;
  name: string;
  description: string;
  keywords: string[];
};

// 选择、拆除和管理面板是全局指令，其余工具及排序规则由建造目录维护。
const PANEL_COMMANDS: PanelCommand[] = [
  { panel: 'budget', name: '预算', description: '管理城市财政与各项拨款', keywords: ['budget', 'money', 'finance', 'tax', 'funding', '预算', '财政'] },
  { panel: 'statistics', name: '统计', description: '查看城市统计与图表', keywords: ['statistics', 'stats', 'charts', 'data', 'info', '统计', '图表'] },
  { panel: 'advisors', name: '顾问', description: '听取城市顾问的建议', keywords: ['advisors', 'advice', 'help', 'tips', '顾问', '建议'] },
  { panel: 'citizen', name: '市民广场', description: '看市民近况，追踪问题与回访', keywords: ['city square', 'citizen', 'feed', 'chirper', 'complaints', 'feedback', '市民', '吐槽', '反馈', '广场', '回访', '追踪'] },
  { panel: 'yearbook', name: '年鉴', description: '回顾城市发展历程', keywords: ['yearbook', '历史'] },
  { panel: 'blueprint', name: '蓝图', description: '管理城市蓝图', keywords: ['blueprint', '复制'] },
  { panel: 'settings', name: '设置', description: '游戏设置与偏好', keywords: ['settings', 'options', 'preferences', 'config', '设置'] },
];

type Command = Tool | PanelCommand;
const MODE_TOOLS = ['select', 'bulldoze'] as const;
const MODES_LABEL = msg('Tools');
const PANELS_LABEL = msg('Panels');
const TOOL_GROUP = new Map<Tool, string>(
  BUILD_GROUPS.flatMap(group => group.tools.map(tool => [tool, group.label] as const))
);

function groupLabel(item: Command) {
  return typeof item === 'string' ? TOOL_GROUP.get(item) ?? MODES_LABEL : PANELS_LABEL;
}

function canAfford(item: Command, money: number) {
  if (typeof item !== 'string') return true;
  const cost = TOOL_INFO[item].cost;
  return cost <= 0 || money >= cost;
}

function isComposing(event: KeyboardEvent) {
  return event.isComposing || event.keyCode === 229;
}

export function CommandMenu({ onSelectTool }: { onSelectTool?: (tool: Tool) => void } = {}) {
  const { isMobileDevice } = useMobile();
  const { state, setTool, setActivePanel } = useGame();
  const citizenFeedEnabled = useCitizenFeedEnabled();
  const citizenEnglish = useCitizenEnglish();
  const m = useBuildMessages();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const composing = useRef(false);

  const handleOpenChange = useCallback((next: boolean) => {
    if (next) {
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], dialog[open]')) return;
      setSearch('');
      setSelectedIndex(0);
    }
    composing.current = false;
    setOpen(next);
  }, []);

  useEffect(() => {
    if (isMobileDevice) return;
    openCommandMenuCallback = () => handleOpenChange(true);
    function toggle(event: KeyboardEvent) {
      if (event.defaultPrevented || isComposing(event) || composing.current || event.altKey || event.shiftKey) return;
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (!event.repeat) handleOpenChange(!open);
    }
    window.addEventListener('keydown', toggle);
    return () => {
      openCommandMenuCallback = null;
      window.removeEventListener('keydown', toggle);
    };
  }, [handleOpenChange, isMobileDevice, open]);

  const query = search.trim().toLowerCase();
  const items = useMemo<Command[]>(() => {
    if (!open) return [];
    const commands = [
      ...MODE_TOOLS,
      ...PANEL_COMMANDS.filter(item => item.panel !== 'citizen' || citizenFeedEnabled),
    ];
    if (!query) return [...commands, ...BUILD_TOOLS];

    // 有结果时不再按大类重排。精确的面板名和模式名优先，弱相关的说明放在建造结果之后。
    const direct: Command[] = [];
    const related: Command[] = [];
    for (const command of commands) {
      const mode = typeof command === 'string';
      const info = mode ? TOOL_INFO[command] : command;
      const title = m(info.name).toLowerCase();
      const id = mode ? command : command.panel;
      const keywords = mode
        ? (command === 'select' ? ['选择', '工具', 'tools'] : ['拆除', '推土机', '拆迁', '工具', 'tools'])
        : command.keywords;
      if (title.startsWith(query) || id === query || (mode && keywords.includes(query))) {
        direct.push(command);
      } else if (title.includes(query) || id.includes(query) || keywords.some(keyword => keyword.includes(query)) ||
          m(info.description).toLowerCase().includes(query)) {
        related.push(command);
      }
    }
    return [...direct, ...searchBuildTools(query, m), ...related];
  }, [open, query, m, citizenFeedEnabled]);

  const active = Math.min(selectedIndex, items.length - 1);
  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, open, query]);

  function handleSelect(item: Command) {
    if (!canAfford(item, state.stats.money)) return;
    handleOpenChange(false);
    if (typeof item === 'string') {
      (onSelectTool ?? setTool)(item);
    } else {
      setActivePanel(state.activePanel === item.panel ? 'none' : item.panel);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (composing.current || isComposing(e.nativeEvent)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!items.length) return;
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      setSelectedIndex((active + delta + items.length) % items.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[active]) handleSelect(items[active]);
    }
  }

  // 选中后立即移除输入框，避免关闭动画期间吞掉下一个建造快捷键。
  if (isMobileDevice || !open) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="p-0 gap-0 max-w-lg overflow-hidden bg-sidebar border-sidebar-border shadow-2xl"
        aria-describedby={undefined}
        onOpenAutoFocus={event => {
          event.preventDefault();
          inputRef.current?.focus();
        }}
        onEscapeKeyDown={event => {
          if (composing.current || isComposing(event)) event.preventDefault();
        }}
      >
        <VisuallyHidden.Root>
          <DialogTitle>指令菜单</DialogTitle>
        </VisuallyHidden.Root>
        <div className="flex items-center border-b border-sidebar-border px-3">
          <svg
            className="w-4 h-4 text-muted-foreground shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <Input
            ref={inputRef}
            value={search}
            role="combobox"
            aria-label="全局搜索"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls="city-commands"
            aria-activedescendant={active >= 0 ? `city-command-${active}` : undefined}
            onChange={e => { setSearch(e.target.value); setSelectedIndex(0); }}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            placeholder="搜索工具、建筑或面板……"
            className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 bg-transparent h-12 text-sm"
          />
          <kbd className="hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border border-sidebar-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            ESC
          </kbd>
        </div>

        <ScrollArea className="max-h-[min(360px,60dvh)]">
          <div ref={listRef} role="listbox" aria-label="搜索结果" id="city-commands" className="p-2">
            {items.length === 0 && <div className="py-6 text-center text-sm text-muted-foreground">没有找到结果</div>}
            {items.map((item, index) => {
              const tool = typeof item === 'string';
              const info = tool ? TOOL_INFO[item] : item;
              const cost = tool ? TOOL_INFO[item].cost : 0;
              const activeItem = index === active;
              const enabled = canAfford(item, state.stats.money);
              const citizen = !tool && item.panel === 'citizen' && citizenEnglish;
              const label = groupLabel(item);

              return (
                <React.Fragment key={tool ? item : item.panel}>
                  {!query && (!index || label !== groupLabel(items[index - 1])) && (
                    <div className="px-2 py-1.5 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                      {m(label)}
                    </div>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={activeItem}
                    id={`city-command-${index}`}
                    tabIndex={-1}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => handleSelect(item)}
                    disabled={!enabled}
                    className={cn(
                      'flex items-center justify-between gap-2 px-3 py-2 mb-0.5 rounded-sm text-sm transition-colors text-left w-full',
                      activeItem ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/60',
                      !enabled && 'opacity-65 cursor-not-allowed'
                    )}
                  >
                    <span className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-medium truncate">{citizen ? 'City Square' : m(info.name)}</span>
                      <span className={cn('text-xs truncate', activeItem ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                        {citizen ? 'Read posts and track local issues' : m(info.description)}
                      </span>
                    </span>
                    <span className={cn('flex shrink-0 gap-2 text-xs', activeItem ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                      {!enabled ? '资金不足' : query && m(label)}
                      {cost > 0 && <span>${cost.toLocaleString()}</span>}
                    </span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </ScrollArea>

        {/* Footer hint */}
        <div className="flex items-center justify-between border-t border-sidebar-border px-3 py-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="inline-flex h-4 items-center rounded border border-sidebar-border bg-muted px-1 font-mono text-[10px]">↑</kbd>
              <kbd className="inline-flex h-4 items-center rounded border border-sidebar-border bg-muted px-1 font-mono text-[10px]">↓</kbd>
              <span>导航</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="inline-flex h-4 items-center rounded border border-sidebar-border bg-muted px-1 font-mono text-[10px]">↵</kbd>
              <span>选择</span>
            </span>
          </div>
          <span className="flex items-center gap-1">
            <kbd className="inline-flex h-4 items-center rounded border border-sidebar-border bg-muted px-1 font-mono text-[10px]">Ctrl</kbd>
            <kbd className="inline-flex h-4 items-center rounded border border-sidebar-border bg-muted px-1 font-mono text-[10px]">K</kbd>
            <span>切换</span>
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
