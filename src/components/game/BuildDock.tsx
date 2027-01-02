'use client';

import { useBuildMessages } from '@/components/game/useBuildMessages';
import React, { useEffect, useRef, useState } from 'react';
import {
  Building2, ChevronDown, ChevronLeft, ChevronRight, Grid2X2, Landmark, Mountain, MousePointer2,
  PanelsTopLeft, Pin, Pipette, Route, Rows2, Search, Star, TramFront, Trash2, Trees, type LucideIcon,
} from 'lucide-react';
import { type Tool, TOOL_INFO } from '@/types/game';
import { useGame } from '@/context/GameContext';
import { useRecentTools } from '@/lib/recentTools';
import { MAX_FAVORITES, moveFavoriteTool, useFavoriteTools } from '@/lib/favoriteTools';
import { cn } from '@/lib/utils';
import { BUILD_GROUPS, STARTER_TOOLS, type BuildGroupKey, type BuildSection } from './buildCatalog';
import { BuildToolCard } from './BuildToolCard';
import styles from './BuildDock.module.css';

export type DockGroup = BuildGroupKey | 'quick';
const icons: Record<DockGroup, LucideIcon> = {
  quick: Star, roads: Route, zones: Grid2X2, buildings: Building2, services: Landmark,
  transit: TramFront, landscape: Trees, terrain: Mountain,
};

type DockProps = {
  group: DockGroup | null;
  pinned: boolean;
  togglePin: () => void;
  onDistricts: () => void;
  onGroup: (group: DockGroup | null) => void;
  onSelect: (tool: Tool) => void;
  onCatalog: (initialGroup?: string, initialSection?: string) => void;
  picking: boolean;
  onPick: (active: boolean) => void;
};

export function useDockPreference(name: 'pinned' | 'two-rows') {
  const key = `isocity-build-${name}`;
  const [enabled, setEnabled] = useState(() => {
    try { return typeof window !== 'undefined' && localStorage.getItem(key) === '1'; }
    catch { return false; }
  });
  return [enabled, () => {
    setEnabled(!enabled);
    try { localStorage.setItem(key, enabled ? '0' : '1'); }
    catch { /* 隐私模式下仍保留本次游戏的设置 */ }
  }] as const;
}

function Action({ label, icon: Icon, active, onClick, disabled, text }: {
  label: string; icon: LucideIcon; active?: boolean; onClick: () => void; disabled?: boolean; text?: string;
}) {
  return (
    <button type="button" className={styles.action} title={label} aria-label={label}
      aria-pressed={active} onClick={onClick} disabled={disabled}>
      <Icon size={16} aria-hidden />{text && <span>{text}</span>}
    </button>
  );
}

export function BuildDock({ group, onDistricts, pinned, togglePin, onGroup, onSelect, onCatalog, picking, onPick }: DockProps) {
  const m = useBuildMessages();
  const { state: { selectedTool, stats }, currentStyle, blueprintStamp } = useGame();
  const favorites = useFavoriteTools();
  const recent = useRecentTools();
  const [twoRows, toggleRows] = useDockPreference('two-rows');
  const [last, setLast] = useState<Partial<Record<DockGroup, string>>>({});
  const [offsets, setOffsets] = useState<Record<string, number>>({});
  const [columns, setColumns] = useState(8);
  const [dragging, setDragging] = useState<Tool | null>(null);
  const [dropTarget, setDropTarget] = useState<Tool | null>(null);
  const dock = useRef<HTMLDivElement>(null);
  const wheelAt = useRef(0);

  useEffect(() => {
    if (!dock.current) return;
    const observer = new ResizeObserver(([entry]) => {
      // 为真实名称留出空间，窄屏用分页，不缩成认不出的字母。
      setColumns(Math.min(8, Math.max(5, Math.floor((entry.contentRect.width - 12) / 86))));
    });
    observer.observe(dock.current);
    return () => observer.disconnect();
  }, []);

  const quick: BuildSection[] = [
    { key: 'favorites', label: '我的收藏', tools: favorites },
    { key: 'recent', label: '最近使用', tools: recent },
    { key: 'starter', label: '开局常用', tools: STARTER_TOOLS },
  ];
  const groups = [{ key: 'quick' as const, label: '常用', sections: quick }, ...BUILD_GROUPS];
  const sections = groups.find(item => item.key === group)?.sections ?? [];
  const section = sections.find(item => item.key === (group && last[group])) ?? sections[0];
  const size = columns * (twoRows ? 2 : 1);
  const count = section?.tools.length ?? 0;
  const pages = Math.ceil(count / size);
  const page = section && count ? Math.min(pages - 1, Math.floor((offsets[section.key] ?? 0) / size)) : 0;
  const visible = section?.tools.slice(page * size, (page + 1) * size) ?? [];
  const sortable = section?.key === 'favorites' && count > 1;

  function turn(delta: number) {
    if (section && page + delta >= 0 && page + delta < pages) {
      setOffsets(prev => ({ ...prev, [section.key]: (page + delta) * size }));
    }
  }

  function open(key: DockGroup) {
    if (key === 'quick' && group !== key) {
      const previous = quick.find(item => item.key === last.quick);
      if (!previous?.tools.length || previous.key === 'starter') {
        const first = favorites.length ? 'favorites' : recent.length ? 'recent' : 'starter';
        setLast(prev => ({ ...prev, quick: first }));
      }
    }
    onGroup(key === group ? null : key);
  }

  function reorder(tool: Tool, target: Tool) {
    const index = favorites.indexOf(target);
    if (index < 0) return;
    moveFavoriteTool(tool, target);
    setOffsets(prev => ({ ...prev, favorites: index }));
    setDragging(null);
    setDropTarget(null);
  }

  return (
    <div ref={dock} className={styles.dock} data-city-ui="build-dock">
      {group && section && (
        <section id="city-build-tray" aria-label="建造素材" className={cn(styles.surface, styles.tray)}
          onWheel={e => {
            if (pages <= 1 || e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < 3) return;
            if (e.timeStamp - wheelAt.current < 280) return;
            wheelAt.current = e.timeStamp;
            turn(Math.sign(e.deltaY));
          }}>
          <div className={styles.header}>
            <div className={styles.filters} role="group" aria-label="素材分类">
              {group === 'zones' && <button type="button" onClick={onDistricts}>城区与小区</button>}
              {sections.map(item => (
                <button key={item.key} type="button" aria-pressed={section.key === item.key}
                  title={m(item.label) + ' · ' + item.tools.length + ' 项'}
                  onClick={() => setLast(prev => ({ ...prev, [group]: item.key }))}>
                  {m(item.label)}
                </button>
              ))}
            </div>
            <div className={styles.actions}>
              {pages > 1 && <>
                <Action label="上一页" icon={ChevronLeft} onClick={() => turn(-1)} disabled={!page} />
                <span className="min-w-7 text-center text-[11px] tabular-nums text-muted-foreground" aria-live="polite">
                  {page + 1} / {pages}
                </span>
                <Action label="下一页" icon={ChevronRight} onClick={() => turn(1)} disabled={page + 1 >= pages} />
              </>}
              <Action icon={Pin} active={pinned} label={pinned ? '取消固定，选中后收起' : '固定素材栏，选中后保持展开'}
                text={pinned ? '已固定' : '固定'} onClick={togglePin} />
              {count > columns && <Action icon={Rows2} active={twoRows} label={twoRows ? '只看一排' : '展开两排'} onClick={toggleRows} />}
              <Action icon={PanelsTopLeft} label="在图鉴中浏览此类" onClick={() => onCatalog(
                group === 'quick' ? (section.key === 'starter' ? 'all' : section.key) : group, group === 'quick' ? undefined : section.key
              )} />
              <Action icon={ChevronDown} label="收起素材栏" onClick={() => onGroup(null)} />
            </div>
          </div>
          {visible.length > 0 ? (
            <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
              {visible.map(tool => (
                <div key={tool} className={cn('min-w-0 rounded-lg', dragging === tool && 'opacity-50', dropTarget === tool && 'ring-2 ring-primary')}
                  draggable={sortable}
                  onDragStart={e => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', tool);
                    setDragging(tool);
                  }}
                  onDragOver={e => {
                    if (!sortable || !dragging) return;
                    e.preventDefault();
                    setDropTarget(tool);
                  }}
                  onDrop={e => {
                    if (!dragging || !sortable) return;
                    e.preventDefault();
                    reorder(dragging, tool);
                  }}
                  onDragEnd={() => { setDragging(null); setDropTarget(null); }}
                  onKeyDown={e => {
                    if (!sortable || !e.shiftKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const target = favorites[favorites.indexOf(tool) + (e.key === 'ArrowLeft' ? -1 : 1)];
                    if (!target) return;
                    reorder(tool, target);
                    if (!visible.includes(target)) {
                      requestAnimationFrame(() => dock.current?.querySelector<HTMLButtonElement>(
                        `[data-tool="${tool}"] button:enabled`
                      )?.focus({ preventScroll: true }));
                    }
                  }}>
                  <BuildToolCard tool={tool} pack={currentStyle} selected={tool === selectedTool && !picking}
                    canAfford={TOOL_INFO[tool].cost <= 0 || stats.money >= TOOL_INFO[tool].cost}
                    favorite={favorites.includes(tool)} favoritesFull={favorites.length >= MAX_FAVORITES}
                    compact size={54} onSelect={onSelect} />
                </div>
              ))}
            </div>
          ) : (
            <p className="py-5 text-center text-xs text-muted-foreground">
              {section.key === 'recent' ? '选过的建造工具会出现在这里' : '点击素材右上角的星标，添加到我的收藏'}
            </p>
          )}
          {sortable && <p className="mt-1.5 text-center text-[11px] text-muted-foreground">拖动收藏调整顺序，也可聚焦后按 Shift + ← / →</p>}
        </section>
      )}
      <nav className={cn(styles.surface, styles.nav)} aria-label="建造工具">
        <button type="button" aria-label="选择" title="选择 (Esc)" aria-pressed={selectedTool === 'select' && !picking && !blueprintStamp}
          onClick={() => onSelect('select')}><MousePointer2 /><span>选择</span></button>
        <button type="button" aria-label="拆除" title="拆除 (B)" aria-pressed={selectedTool === 'bulldoze'} disabled={stats.money < TOOL_INFO.bulldoze.cost}
          onClick={() => onSelect('bulldoze')}><Trash2 /><span>拆除</span></button>
        <span className={styles.divider} />
        {groups.map(({ key, label }) => {
          const Icon = icons[key];
          const activeTool = key !== 'quick' && BUILD_GROUPS.find(item => item.key === key)?.tools.includes(selectedTool);
          return (
            <button type="button" key={key} aria-expanded={group === key} aria-controls={group === key ? 'city-build-tray' : undefined}
              className={!group && activeTool ? styles.using : undefined} onClick={() => open(key)}>
              <Icon /><span>{m(label)}</span>
            </button>
          );
        })}
        <span className={styles.divider} />
        <button type="button" title="地图取同款 (T)" aria-label="取样" aria-pressed={picking} aria-keyshortcuts="T"
          onClick={() => onPick(!picking)}><Pipette /><span>取样<kbd>T</kbd></span></button>
        <button type="button" title="素材图鉴和搜索 (G)" aria-label="图鉴" aria-keyshortcuts="G"
          onClick={() => onCatalog()}><Search /><span>图鉴<kbd>G</kbd></span></button>
      </nav>
    </div>
  );
}
