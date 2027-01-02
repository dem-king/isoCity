'use client';

import { useBuildMessages } from '@/components/game/useBuildMessages';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { BookOpen, Clock3, Search, Star, X } from 'lucide-react';
import { BUILD_GROUPS, BUILD_TOOLS, searchBuildTools } from '@/components/game/buildCatalog';
import { BuildToolCard, CATALOG_CARD_HEIGHT } from '@/components/game/BuildToolCard';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useGame } from '@/context/GameContext';
import { MAX_FAVORITES, useFavoriteTools } from '@/lib/favoriteTools';
import { useRecentTools } from '@/lib/recentTools';
import { TOOL_INFO, type Tool } from '@/types/game';

interface CatalogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (tool: Tool) => void;
  initialGroup?: string;
  initialSection?: string;
}

interface Bookmark {
  group: string;
  sections: Record<string, string>;
  positions: Map<string, number>;
}

const GAP = 8;
const ROW = CATALOG_CARD_HEIGHT + GAP;
const tabs = [
  { key: 'all', label: '全部' },
  { key: 'favorites', label: '收藏' },
  { key: 'recent', label: '最近' },
  ...BUILD_GROUPS,
];

/** 对话框关闭时不挂载画布。只保存浏览位置，不带回上次输入的搜索词。 */
export function BuildCatalogDialog({ open, ...props }: CatalogProps) {
  const [saved, save] = useState<Bookmark>(() => ({ group: 'all', sections: {}, positions: new Map() }));
  return open ? <Catalog {...props} saved={saved} save={save} /> : null;
}

function Catalog({ initialGroup, initialSection, onSelect, onOpenChange, saved, save }:
  Omit<CatalogProps, 'open'> & { saved: Bookmark; save: (bookmark: Bookmark) => void }) {
  const m = useBuildMessages();
  const { currentStyle, state: { stats, selectedTool } } = useGame();
  const favorites = useFavoriteTools();
  const recent = useRecentTools();
  const [group, setGroup] = useState(initialGroup ?? saved.group);
  const [sections, setSections] = useState(() => initialGroup && initialSection
    ? { ...saved.sections, [initialGroup]: initialSection }
    : saved.sections);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map(saved.positions));
  const active = BUILD_GROUPS.find(item => item.key === group);
  const section = active?.sections.find(item => item.key === sections[group]);
  const search = query.trim();
  const results = useMemo(() => search ? searchBuildTools(search, m) : null, [search, m]);
  const tools = results ?? (group === 'favorites' ? favorites : group === 'recent' ? recent : section?.tools ?? active?.tools ?? BUILD_TOOLS);
  const positionKey = search ? null : `${group}/${section?.key ?? 'all'}`;

  // 只为视口附近的行创建缩略图，浏览全部素材时保留原生滚动条的完整长度。
  // 测量前先按一列保留足够高度，避免窄屏重开时浏览器提前截断末尾的滚动位置。
  const [columns, setColumns] = useState(1);
  const [visibleRows, setVisibleRows] = useState(4);
  const [row, setRow] = useState(0);
  const first = Math.max(row - 1, 0) * columns;
  const end = (row + visibleRows + 2) * columns;
  const rowCount = Math.ceil(tools.length / columns);
  const bindGrid = useCallback((el: HTMLDivElement | null) => {
    grid.current = el;
    if (!el) return;
    const measure = () => {
      setColumns(Math.min(8, Math.max(1, Math.floor(el.clientWidth / 108))));
      setVisibleRows(Math.ceil(el.clientHeight / ROW));
    };
    measure();
    el.scrollTop = positionKey ? positions.current.get(positionKey) ?? 0 : 0;
    setRow(Math.floor(el.scrollTop / ROW));
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [positionKey, setColumns, setRow, setVisibleRows]);

  const close = useCallback(() => {
    save({ group, sections, positions: positions.current });
    onOpenChange(false);
  }, [group, sections, save, onOpenChange]);
  const select = useCallback((tool: Tool) => {
    onSelect(tool);
    close();
  }, [onSelect, close]);

  function changeSearch(value: string) {
    setQuery(value);
    setCursor(value.trim() ? 0 : null);
    if (value.trim() && grid.current) grid.current.scrollTop = 0;
  }

  function browse(key: string, sub?: string) {
    if (sub !== undefined) setSections(prev => ({ ...prev, [key]: sub }));
    setGroup(key);
    changeSearch('');
    input.current?.focus({ preventScroll: true });
  }

  function navigate(event: React.KeyboardEvent<HTMLInputElement>) {
    const el = grid.current;
    if (!el || !tools.length || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey ||
        composing.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    const start = Math.ceil(el.scrollTop / ROW) * columns;
    const current = Math.min(tools.length - 1, cursor ?? start);
    const delta: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    if (event.key === 'Enter') {
      event.preventDefault();
      const tool = tools[current];
      if (tool && (TOOL_INFO[tool].cost <= 0 || stats.money >= TOOL_INFO[tool].cost)) select(tool);
      return;
    }
    if (!Object.hasOwn(delta, event.key)) return;
    event.preventDefault();
    const next = Math.min(tools.length - 1, Math.max(0, current + delta[event.key]));
    setCursor(next);
    const top = Math.floor(next / columns) * ROW;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW > el.scrollTop + el.clientHeight) el.scrollTop = top + ROW - el.clientHeight;
  }

  const full = favorites.length >= MAX_FAVORITES;
  const current = cursor === null ? null : tools[cursor];
  const empty = search ? '没有匹配的素材，试试「公园」「树」或「路灯」'
    : group === 'favorites' ? '点击素材卡上的星标，添加到收藏' : '选过的建造工具会出现在这里';

  return (
    <Dialog open onOpenChange={open => { if (!open) close(); }}>
      <DialogContent
        data-city-ui="build-catalog"
        className="flex h-[min(688px,calc(100dvh_-_32px))] max-w-[968px] flex-col gap-0 overflow-hidden rounded-xl border-foreground/15 bg-card p-0 shadow-2xl"
        onOpenAutoFocus={event => {
          event.preventDefault();
          input.current?.focus({ preventScroll: true });
        }}
        onEscapeKeyDown={event => {
          if (composing.current || event.isComposing || event.keyCode === 229) {
            event.preventDefault();
          } else if (query) {
            event.preventDefault();
            changeSearch('');
            input.current?.focus();
          }
        }}
        onKeyDown={event => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center gap-4 px-4 pb-2 pt-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <BookOpen size={19} className="text-primary" aria-hidden />素材图鉴
          </DialogTitle>
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 focus-within:border-primary">
            <Search size={16} className="shrink-0 text-muted-foreground" aria-hidden />
            <input ref={input} type="search" autoComplete="off" value={query} aria-label="搜索全部素材"
              placeholder="搜索全部素材，例如樱花树、公交站"
              className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
              onChange={event => changeSearch(event.target.value)} onKeyDown={navigate}
              onCompositionStart={() => { composing.current = true; }}
              onCompositionEnd={() => { composing.current = false; }}
            />
            {query && (
              <button type="button" aria-label="清空搜索" className="rounded p-1 text-muted-foreground hover:text-foreground"
                onClick={() => { changeSearch(''); input.current?.focus(); }}>
                <X size={15} aria-hidden />
              </button>
            )}
          </div>
          <span className="text-xs tabular-nums text-foreground/75" aria-live="polite">{tools.length} 项</span>
          <DialogClose asChild>
            <button type="button" aria-label="关闭图鉴" title="关闭图鉴 (Esc)"
              className="grid size-8 place-items-center rounded-lg text-foreground/75 hover:bg-muted hover:text-foreground">
              <X size={18} aria-hidden />
            </button>
          </DialogClose>
        </div>
        {search ? (
          <div className="flex shrink-0 items-center justify-between border-b px-4 py-2 text-xs text-foreground/70">
            全部分类的搜索结果
            <button type="button" className="rounded-md px-2 py-1 text-primary hover:bg-primary/10" onClick={() => browse(group)}>返回分类</button>
          </div>
        ) : (
          <div className="shrink-0 space-y-1.5 border-b px-4 pb-2 pt-1">
            <div role="group" aria-label="素材大类" className="flex flex-wrap gap-1">
              {tabs.map(({ key, label }) => (
                <button key={key} type="button" aria-pressed={key === group} onClick={() => browse(key)}
                  className="flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-foreground/80 hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground">
                  {key === 'favorites' && <Star size={14} aria-hidden />}
                  {key === 'recent' && <Clock3 size={14} aria-hidden />}
                  {m(label)}
                </button>
              ))}
            </div>
            {active && active.sections.length > 1 && (
              <div role="group" aria-label="素材子分类" className="flex flex-wrap items-center gap-1">
                {[{ key: '', label: '全部' }, ...active.sections].map(({ key, label }) => (
                  <button type="button" key={key} aria-pressed={(section?.key ?? '') === key} onClick={() => browse(group, key)}
                    className="rounded-md px-2.5 py-1.5 text-xs text-foreground/75 hover:bg-muted aria-pressed:bg-primary/15 aria-pressed:text-primary">
                    {m(label)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div ref={bindGrid} className="mx-3 my-2 min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none] [scrollbar-gutter:stable]"
          onScroll={({ currentTarget: el }) => {
            if (positionKey) positions.current.set(positionKey, el.scrollTop);
            setRow(Math.floor(el.scrollTop / ROW));
            if (cursor === null) return;
            const top = Math.floor(cursor / columns) * ROW;
            if (top + ROW <= el.scrollTop || top >= el.scrollTop + el.clientHeight) setCursor(null);
          }}>
          {tools.length ? (
            <div className="relative" style={{ height: rowCount * ROW }}>
              <div className="absolute inset-x-1 grid" style={{
                top: Math.floor(first / columns) * ROW + GAP / 2,
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                gap: GAP,
              }}>
                {tools.slice(first, end).map((tool, i) => (
                  <BuildToolCard key={tool} tool={tool} pack={currentStyle}
                    selected={tool === selectedTool} focused={cursor === first + i}
                    canAfford={TOOL_INFO[tool].cost <= 0 || stats.money >= TOOL_INFO[tool].cost}
                    favorite={favorites.includes(tool)} favoritesFull={full} onSelect={select} />
                ))}
              </div>
            </div>
          ) : <p className="grid h-full place-items-center text-sm text-foreground/70">{empty}</p>}
        </div>
        <DialogDescription className="flex shrink-0 items-center justify-between gap-4 border-t px-4 py-2.5 text-xs text-foreground/70">
          <span role="status" className="min-w-0 truncate">
            {current ? <>{m(TOOL_INFO[current].name)} · {m(TOOL_INFO[current].description)}</> :
              full ? `已收藏 ${MAX_FAVORITES} 项，请先取消一项收藏` : `星标收藏 · ${favorites.length} / ${MAX_FAVORITES}`}
          </span>
          <span className="shrink-0">方向键选取　Enter 确认　Esc {query ? '清空' : '关闭'}</span>
        </DialogDescription>
      </DialogContent>
    </Dialog>
  );
}
