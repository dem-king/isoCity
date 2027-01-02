'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Building2, ChevronDown, ChevronsUp, Grid2X2, Landmark, Mountain, Pin, Route,
  Search, Star, TramFront, Trees, X, type LucideIcon,
} from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { searchBuildTools, type BuildSection } from '@/components/game/buildCatalog';
import { BuildToolCard } from '@/components/game/BuildToolCard';
import { useBuildMessages } from '@/components/game/useBuildMessages';
import { MAX_FAVORITES, useFavoriteTools } from '@/lib/favoriteTools';
import { SERVICE_BUILDING_TYPES, requiresWaterAdjacency } from '@/lib/simulation';
import { TOOL_INFO, type Tool, type BuildingType } from '@/types/game';
import { MOBILE_GROUPS, type MobileGroup } from './mobileBuild';
import styles from './MobileBuild.module.css';

const icons: Record<MobileGroup, LucideIcon> = {
  quick: Star, roads: Route, zones: Grid2X2, buildings: Building2, services: Landmark,
  transit: TramFront, landscape: Trees, terrain: Mountain,
};
const SEARCH_BATCH = 24;

interface SheetProps {
  onDistricts: () => void;
  group: MobileGroup;
  sections: BuildSection[];
  section: BuildSection;
  onGroup: (group: MobileGroup) => void;
  onSection: (section: string) => void;
  onSelect: (tool: Tool, search: boolean) => void;
  onClose: () => void;
  pinned: boolean;
  onPin: () => void;
  positions: Map<string, number>;
  reveal?: Tool;
}

// 软键盘不一定改变布局视口，输入法弹出时把整个选择器放在可见区域内。
function useVisibleArea() {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = panel.current;
    if (!viewport || !element) return;
    const resize = () => {
      element.style.setProperty('--visible-height', viewport.height + 'px');
      element.style.setProperty('--keyboard', Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) + 'px');
    };
    resize();
    viewport.addEventListener('resize', resize);
    viewport.addEventListener('scroll', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      viewport.removeEventListener('scroll', resize);
    };
  }, []);
  return panel;
}

export function MobileBuildSheet({
  group, sections, section, onDistricts, onGroup, onSection, onSelect, onClose, pinned, onPin, positions, reveal,
}: SheetProps) {
  const { currentStyle, state: { stats, selectedTool } } = useGame();
  const m = useBuildMessages();
  const favorites = useFavoriteTools();
  const panel = useVisibleArea();
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [limit, setLimit] = useState(SEARCH_BATCH);
  const drag = useRef<number | null>(null);
  const search = query.trim();
  const tools = useMemo(() => search ? searchBuildTools(search, m) : section.tools, [m, search, section.tools]);
  const input = useRef<HTMLInputElement>(null);
  const browsing = !searching;
  const hasMore = !!search && tools.length > limit;
  const selectTool = useCallback((tool: Tool) => onSelect(tool, !!search), [onSelect, search]);
  const full = favorites.length >= MAX_FAVORITES;
  const activeSection = section.key;
  const alignTabs = useCallback((el: HTMLButtonElement | null) => {
    if (!el?.parentElement) return;
    const row = el.parentElement;
    row.scrollLeft = el.offsetLeft - (row.clientWidth - el.clientWidth) / 2;
  }, []);
  const restore = useCallback((list: HTMLDivElement | null) => {
    if (!list) return;
    list.scrollTop = search ? 0 : positions.get(activeSection) ?? 0;
    if (!search && reveal) {
      const current = list.querySelector<HTMLElement>(`[data-tool="${reveal}"]`);
      if (current && (current.offsetTop < list.scrollTop ||
          current.offsetTop + current.offsetHeight > list.scrollTop + list.clientHeight)) {
        list.scrollTop = current.offsetTop - 8;
      }
    }
  }, [positions, activeSection, reveal, search]);

  function updateSearch(value: string) {
    setQuery(value);
    setLimit(SEARCH_BATCH);
  }

  function leaveSearch() {
    updateSearch('');
    setSearching(false);
    input.current?.blur();
  }

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[10000] bg-black/35" />
        <Dialog.Content data-fullscreen data-city-ui="mobile-build" ref={panel}
          className={styles.sheet} data-expanded={expanded || searching}
          aria-describedby={undefined}
          onOpenAutoFocus={event => event.preventDefault()}
          onEscapeKeyDown={event => {
            if (event.isComposing || event.keyCode === 229) event.preventDefault();
            else if (!browsing) { event.preventDefault(); leaveSearch(); }
          }}>
          <Dialog.Title className="sr-only">建造素材</Dialog.Title>
          {browsing && <div aria-hidden className={styles.handle}
            onPointerDown={event => {
              drag.current = event.clientY;
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerCancel={() => { drag.current = null; }}
            onPointerUp={event => {
              if (drag.current === null) return;
              const delta = event.clientY - drag.current;
              drag.current = null;
              if (delta < -30) setExpanded(true);
              if (delta > 36) {
                if (expanded) setExpanded(false);
                else onClose();
              }
            }} />}
          <div className={styles.actions}>
            <div className={styles.search}>
              <Search size={17} aria-hidden />
              <input ref={input} type="search" enterKeyHint="search" autoComplete="off"
                aria-label="搜索素材" placeholder="搜索全部素材" value={query} onFocus={() => setSearching(true)}
                onChange={event => updateSearch(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
                    if (search) event.currentTarget.blur();
                    else leaveSearch();
                  }
                }} />
              {query && <button type="button" aria-label="清空搜索"
                onPointerDown={event => event.preventDefault()}
                onClick={() => { updateSearch(''); input.current?.focus(); }}><X size={16} /></button>}
            </div>
            {browsing ? <>
              <button type="button" aria-label={pinned ? '取消固定素材栏' : '固定素材栏'} aria-pressed={pinned}
                onClick={onPin} className={styles.pin}>
                <Pin size={16} />{pinned ? '已固定' : '固定'}
              </button>
              <button type="button" aria-label={expanded ? '收起到半屏' : '展开大图鉴'} className={styles.expand}
                onClick={() => setExpanded(prev => !prev)}>
                {expanded ? <ChevronDown size={20} /> : <ChevronsUp size={20} />}
              </button>
            </> : <button type="button" className="px-2 text-sm text-blue-200" onClick={leaveSearch}>取消</button>}
            <Dialog.Close aria-label="关闭建造素材"><X size={20} /></Dialog.Close>
          </div>
          {browsing && (sections.length > 1 || group === 'zones') && (
            <div className={styles.sections} role="group" aria-label="素材子分类" key={group}>
              {group === 'zones' && <button type="button" onClick={onDistricts}>城区与小区</button>}
              {sections.map(item => (
                <button key={item.key} type="button" aria-pressed={activeSection === item.key}
                  ref={activeSection === item.key ? alignTabs : undefined}
                  onClick={() => onSection(item.key)}>{m(item.label)}</button>
              ))}
            </div>
          )}
          {searching && <p role="status" className={styles.results}>
            {search ? `全部分类 · 找到 ${tools.length} 项` : `当前分类 · ${m(section.label)}`}
          </p>}
          <div key={activeSection} ref={restore} role="group" aria-label={search ? '搜索结果' : m(section.label) + '素材'}
            className={styles.scroller}
            onScroll={event => {
              const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
              if (browsing) positions.set(activeSection, scrollTop);
              // 广义词可能命中整个目录，按需绘制缩略图，避免同时创建几百个画布。
              if (hasMore && scrollHeight - scrollTop - clientHeight < 300) setLimit(limit + SEARCH_BATCH);
            }}>
            {tools.length ? (
              <div className={styles.cards}>
                {(hasMore ? tools.slice(0, limit) : tools).map(tool => (
                  <BuildToolCard key={tool} tool={tool} pack={currentStyle} selected={selectedTool === tool}
                    favorite={favorites.includes(tool)} favoritesFull={full} touch size={68}
                    badge={requiresWaterAdjacency(tool as BuildingType) ? '临水'
                      : SERVICE_BUILDING_TYPES.has(tool as BuildingType) ? '可升级' : undefined}
                    canAfford={TOOL_INFO[tool].cost <= 0 || stats.money >= TOOL_INFO[tool].cost}
                    onSelect={selectTool} />
                ))}
              </div>
            ) : <p className="mx-auto max-w-64 py-8 text-center text-sm leading-6 text-slate-300">
              {search ? '没找到匹配素材，试试「樱花」「路灯」或「公交站」'
                : activeSection === 'recent' ? '选过的素材会出现在这里' : '点素材右上角的星标，加入我的收藏'}
            </p>}
            {hasMore && <button type="button" className="mt-1 h-11 w-full text-sky-200"
              onClick={() => setLimit(limit + SEARCH_BATCH)}>显示更多</button>}
          </div>
          {browsing && <>
            {(pinned || full) && <p className={styles.note}>
              {full ? '收藏已满，取消一项后可继续收藏' : '选完保留一排素材，左右滑动换款'}
            </p>}
            <nav aria-label="建造分类" className={styles.groups}>
              {MOBILE_GROUPS.map(({ key, label }) => {
                const Icon = icons[key];
                return <button key={key} type="button" aria-pressed={group === key} onClick={() => onGroup(key)}>
                  <Icon size={17} aria-hidden />{m(label)}
                </button>;
              })}
            </nav>
          </>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
