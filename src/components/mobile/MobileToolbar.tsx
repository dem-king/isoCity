'use client';

import React, { useCallback, useState } from 'react';
import {
  ChevronUp, Ellipsis, Grid2X2, Hammer, MousePointer2, Pipette, RotateCw, Route, Star, Trash2, Trees, Undo2, X,
} from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { type Tool, TOOL_INFO } from '@/types/game';
import { useBuildMessages } from '@/components/game/useBuildMessages';
import { ToolThumb } from '@/components/game/ToolThumb';
import { type BuildSection } from '@/components/game/buildCatalog';
import { TerrainBrushPicker } from '@/components/game/TerrainControls';
import { isWall } from '@/games/isocity/districts';
import { isTerrainTool } from '@/games/isocity/terrain';
import { isDrawingRoad } from '@/components/game/roadSketch';
import { surfaceTrackType } from '@/components/game/trackDrag';
import { mobileFootprint } from '@/components/game/mobilePlacement';
import { isOrientedDecorType, ORIENTATION_LABELS } from '@/games/isocity/types/orientation';
import { useFavoriteTools } from '@/lib/favoriteTools';
import { useRecentTools } from '@/lib/recentTools';
import { MobileCityMenu, type CityMenuProps } from './MobileCityMenu';
import { MobileBuildSheet } from './MobileBuildSheet';
import {
  defaultQuickSection, locateMobileTool, mobileQuickTools, mobileSections, type MobileGroup, type MobileSectionMemory,
} from './mobileBuild';
import styles from './MobileBuild.module.css';

interface MobileToolbarProps extends CityMenuProps {
  onDistricts: () => void;
  picking: boolean;
  onPick: (active: boolean) => void;
  onSelect: (tool: Tool) => void;
}

type Menu = 'build' | 'city' | null;
const revealCurrent = (node: HTMLButtonElement | null) => {
  const parent = node?.parentElement;
  if (!node || !parent) return;
  if (node.offsetLeft < parent.scrollLeft || node.offsetLeft + node.offsetWidth > parent.scrollLeft + parent.clientWidth) {
    parent.scrollLeft = node.offsetLeft - (parent.clientWidth - node.clientWidth) / 2;
  }
};

function ToolStrip({ tools, onSelect, shelf = false }: {
  tools: Tool[]; onSelect: (tool: Tool) => void; shelf?: boolean;
}) {
  const m = useBuildMessages();
  const { currentStyle, state: { stats, selectedTool } } = useGame();
  return (
    <div role="group" aria-label={shelf ? '固定素材栏' : '快捷素材'} className={shelf ? styles.strip : styles.shortcuts}>
      {tools.map(tool => (
        <button key={tool} type="button" ref={selectedTool === tool ? revealCurrent : undefined}
          aria-pressed={selectedTool === tool} aria-label={m(TOOL_INFO[tool].name)}
          disabled={TOOL_INFO[tool].cost > 0 && stats.money < TOOL_INFO[tool].cost} onClick={() => onSelect(tool)}>
          <ToolThumb tool={tool} pack={currentStyle} size={shelf ? 42 : 27} />
          {shelf && <span>{m(TOOL_INFO[tool].name)}</span>}
        </button>
      ))}
    </div>
  );
}

function toolHint(tool: Tool) {
  if (isWall(tool)) return '顶部切换绘制方式';
  if (isDrawingRoad(tool) || surfaceTrackType(tool)) return '双指移动地图';
  if (tool.startsWith('terrain_')) return isTerrainTool(tool) ? '拖动编辑' : '直线拖动';
  if (mobileFootprint(tool)) return '选址后确认';
  if (tool === 'bulldoze') return '轻点拆除';
  return '轻点连续放置';
}

export function MobileToolbar({ onDistricts, picking, onPick, onSelect, ...cityMenu }: MobileToolbarProps) {
  const { state: { selectedTool, stats }, currentStyle, blueprintStamp, placementOrientation,
    togglePlacementOrientation, canUndo, undo } = useGame();
  const favorites = useFavoriteTools();
  const recent = useRecentTools();
  const m = useBuildMessages();
  const [menu, setMenu] = useState<Menu>(null);
  const [group, setGroup] = useState<MobileGroup>('buildings');
  const [memory, setMemory] = useState<MobileSectionMemory>({});
  const [positions] = useState(() => new Map<string, number>());
  const [reveal, setReveal] = useState<Tool>();
  const [pinned, setPinned] = useState(false);
  const [shelf, setShelf] = useState<BuildSection | null>(null);
  const idle = selectedTool === 'select' && !picking && !blueprintStamp;
  const showShelf = pinned && shelf && !idle && !blueprintStamp && !picking && selectedTool !== 'bulldoze';
  const sections = React.useMemo(() => mobileSections(group, favorites, recent), [group, favorites, recent]);
  const section = sections.find(item => item.key === memory[group]) ?? sections[0];
  const info = TOOL_INFO[selectedTool] ?? TOOL_INFO.select;
  const selectedGroup = locateMobileTool(selectedTool, memory)?.group;
  const setSection = (key: string) => {
    setReveal(undefined);
    setMemory(previous => ({ ...previous, [group]: key }));
  };

  function browse(next: MobileGroup, current?: Tool) {
    setGroup(next);
    setReveal(current);
    if (current) {
      const match = locateMobileTool(current, memory);
      if (match) setMemory(prev => ({ ...prev, [match.group]: match.section }));
    } else if (next === 'quick') {
      setMemory(prev => ({ ...prev, quick: defaultQuickSection(favorites, recent) }));
    }
    setMenu('build');
  }

  const choose = useCallback((tool: Tool) => {
    onSelect(tool);
    setMenu(null);
  }, [onSelect]);

  const pick = useCallback((tool: Tool, search: boolean) => {
    let source = section;
    if (search) {
      const match = locateMobileTool(tool, memory);
      if (match) {
        setGroup(match.group);
        setMemory(prev => ({ ...prev, [match.group]: match.section }));
        source = mobileSections(match.group, favorites, recent).find(item => item.key === match.section)!;
      }
    }
    setShelf(pinned ? source : null);
    choose(tool);
  }, [choose, favorites, memory, pinned, recent, section]);

  function direct(tool: Tool) {
    setShelf(null);
    choose(tool);
  }

  const landscape = selectedGroup === 'landscape';
  const zoning = selectedGroup === 'zones';
  const roads = selectedGroup === 'roads';
  return (
    <>
      <div className={styles.bar} data-mobile-toolbar data-city-ui="mobile-tools">
        {showShelf && (
          <div className={styles.shelf}>
            <ToolStrip key={shelf.key} shelf tools={shelf.key === 'favorites' ? favorites : shelf.tools} onSelect={choose} />
            <button type="button" aria-label="收起固定素材栏" onClick={() => { setShelf(null); setPinned(false); }}>
              <X size={18} />
            </button>
          </div>
        )}
        <div className={styles.utility}>
          {picking || blueprintStamp ? (
            <div className={styles.message} role="status">
              {picking ? <><Pipette size={17} />轻点地图上的建筑、树木或道路取同款</> :
                <span className="truncate">蓝图 · {blueprintStamp?.name}　轻点左上角放置</span>}
            </div>
          ) : <>
            {!isTerrainTool(selectedTool) && <button type="button" className={styles.quick}
              onClick={() => browse('quick')}><Star size={16} />常用</button>}
            {idle ? (
              <ToolStrip tools={mobileQuickTools(favorites, recent)} onSelect={direct} />
            ) : (
              <button type="button" className={styles.current} aria-label={selectedGroup ? `查看同类素材 · ${m(info.name)}` : '退出拆除'}
                onClick={() => selectedGroup ? browse(selectedGroup, selectedTool) : direct('select')}>
                <span className={styles.currentThumb} aria-hidden>
                  {selectedTool === 'bulldoze' ? <Trash2 size={18} className="text-red-300" /> :
                    <ToolThumb tool={selectedTool} pack={currentStyle} size={29} />}
                </span>
                <span role="status" className="min-w-0 text-left">
                  <span className="block truncate text-[12px] font-medium">{selectedTool === 'bulldoze' ? '拆除' : m(info.name)}</span>
                  <span className="block truncate text-[10px] text-slate-400">
                    {info.cost > 0 && <span className="mr-1 text-emerald-300">${info.cost.toLocaleString()}</span>}
                    <span className={info.cost > 0 ? styles.hint : undefined}>{toolHint(selectedTool)}</span>
                  </span>
                </span>
                {selectedGroup && <ChevronUp size={13} className="shrink-0 text-slate-400" />}
              </button>
            )}
            {isTerrainTool(selectedTool) && <TerrainBrushPicker />}
            {isOrientedDecorType(selectedTool) && !isWall(selectedTool) && <button type="button" className={styles.orient}
              onClick={togglePlacementOrientation} aria-label="切换装饰朝向">
              <RotateCw size={15} />{placementOrientation === undefined ? '自动' : ORIENTATION_LABELS[placementOrientation]}
            </button>}
            {!isTerrainTool(selectedTool) && <button type="button" onClick={() => { setShelf(null); onPick(true); }}>
              <Pipette size={17} />取样
            </button>}
          </>}
          <button type="button" aria-label="撤销" disabled={cityMenu.placementPending || !canUndo} onClick={() => undo()}><Undo2 size={18} /></button>
          <button type="button" aria-label="更多城市工具" onClick={() => setMenu('city')}><Ellipsis size={21} /></button>
        </div>
        <nav className={styles.nav} aria-label="建造工具">
          <button type="button" aria-pressed={idle} onClick={() => direct('select')}>
            {idle ? <MousePointer2 /> : <X />}{idle ? '选择' : '取消'}
          </button>
          <button type="button" aria-pressed={selectedTool === 'bulldoze'} className={styles.remove}
            disabled={stats.money < TOOL_INFO.bulldoze.cost} onClick={() => direct(selectedTool === 'bulldoze' ? 'select' : 'bulldoze')}>
            <Trash2 />拆除
          </button>
          <button type="button" aria-pressed={roads} onClick={() => roads ? browse('roads', selectedTool) : direct('road')}>
            <Route />道路
          </button>
          <button type="button" aria-pressed={zoning} onClick={() => browse('zones')}><Grid2X2 />分区</button>
          <button type="button" aria-pressed={landscape} onClick={() => browse('landscape')}><Trees />景观</button>
          <button type="button" className={styles.build} aria-haspopup="dialog" onClick={() => browse(group)}>
            <Hammer />建造
          </button>
        </nav>
      </div>
      {menu === 'build' && <MobileBuildSheet onDistricts={() => { setMenu(null); onDistricts(); }} group={group} sections={sections} section={section}
        reveal={reveal} positions={positions} onGroup={browse} onSection={setSection}
        pinned={pinned} onPin={() => setPinned(prev => !prev)} onSelect={pick} onClose={() => setMenu(null)} />}
      {menu === 'city' && <MobileCityMenu {...cityMenu} onClose={() => setMenu(null)} />}
    </>
  );
}

export default MobileToolbar;
