'use client';

import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { msg, useMessages } from 'gt-next';
import { useGame } from '@/context/GameContext';
import { Tool, TOOL_INFO } from '@/types/game';
import { SpritePack } from '@/lib/renderConfig';
import { ToolThumb } from '@/components/game/ToolThumb';
import { StylePicker } from '@/components/game/StylePicker';
import { COMMUNITY_ROAD_TOOL_ORDER, ROAD_TOOL_ORDER } from '@/lib/roadTypes';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';
import { AGRICULTURE_KEYWORDS, getLandmarkToolsByCategory } from '@/games/isocity/types/landmarks';
import { useRecentTools } from '@/lib/recentTools';
import { useFavoriteTools, toggleFavoriteTool } from '@/lib/favoriteTools';

// Translatable category labels
const CATEGORY_LABELS: Record<string, unknown> = {
  TOOLS: msg('Tools'),
  ZONES: msg('Zones'),
  tools: msg('Tools'),
  zones: msg('Zones'),
  zoning: msg('Zoning'),
  expandCity: msg('Expand City'),
  services: msg('Services'),
  parking: msg('停车场'),
  transit: msg('公共交通'),
  residential: msg('住宅'),
  commercial: msg('商业'),
  industrial: msg('工业'),
  agriculture: msg('农田与牧场'),
  research: msg('科研'),
  military: msg('军事'),
  buildings: msg('建筑'),
  searchBuildings: msg('搜索建筑…'),
  recent: msg('最近使用'),
  favorites: msg('收藏'),
  roads: msg('道路与轨道'),
  communityRoads: msg('小区道路'),
  parks: msg('Parks'),
  sports: msg('Sports'),
  waterfront: msg('Waterfront'),
  community: msg('Community'),
  utilities: msg('Utilities'),
  special: msg('Special'),
  landmarks: msg('摩天楼与地标'),
  decorWater: msg('水景喷泉'),
  decorWaterfront: msg('滨水设施'),
  decorStreet: msg('街道家具'),
  decorNature: msg('景观树木'),
  decorVendor: msg('小吃与摊位'),
  decorCommunity: msg('小区设施'),
  decorFence: msg('围栏围墙'),
};

// UI labels for translation
const UI_LABELS = {
  budget: msg('Budget'),
  statistics: msg('Statistics'),
  advisors: msg('Advisors'),
  settings: msg('Settings'),
  yearbook: msg('年鉴'),
  blueprint: msg('蓝图'),
};
import {
  BudgetIcon,
  ChartIcon,
  AdvisorIcon,
  SettingsIcon,
  TrophyIcon,
  MuseumIcon,
} from '@/components/ui/Icons';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { openCommandMenu } from '@/components/ui/CommandMenu';
import { TOOL_HOTKEYS } from '@/components/game/keyboardShortcuts';
import { openShortcutsHelp } from '@/components/game/ShortcutsHelp';
import { Users, Keyboard, PanelLeftClose, PanelLeftOpen, Star } from 'lucide-react';
import { ShareModal } from '@/components/multiplayer/ShareModal';
import { useMultiplayerOptional } from '@/context/MultiplayerContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

/** 键盘聚焦建筑搜索框的全局事件名（Game 层按 G 时派发） */
export const FOCUS_BUILD_SEARCH_EVENT = 'isocity:focus-build-search';

// ============================================================================
// Click-to-expand accordion section (replaces hover flyouts)
// ============================================================================
const AccordionSection = React.memo(function AccordionSection({
  id,
  label,
  count,
  isOpen,
  onToggle,
  children,
}: {
  id: string;
  label: unknown;
  count?: number;
  isOpen: boolean;
  onToggle: (id: string) => void;
  children: React.ReactNode;
}) {
  const m = useMessages();

  return (
    <div data-accordion-id={id}>
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={isOpen}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-sm transition-colors duration-150 ${
          isOpen
            ? 'bg-muted/70 text-sidebar-foreground'
            : 'text-muted-foreground hover:bg-muted/40 hover:text-sidebar-foreground'
        }`}
      >
        <span className="font-medium truncate">{m(label as Parameters<typeof m>[0])}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          {typeof count === 'number' && (
            <span className="text-[10px] font-mono opacity-50">{count}</span>
          )}
          <svg
            className={`w-3.5 h-3.5 opacity-60 transition-transform duration-150 ${isOpen ? 'rotate-90' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </span>
      </button>
      {isOpen && <div className="pt-1 pb-1.5">{children}</div>}
    </div>
  );
});

// ============================================================================
// Building card grid (2 columns) - direct selection, no hover menus
// ============================================================================
const BuildingCardGrid = React.memo(function BuildingCardGrid({
  tools,
  selectedTool,
  money,
  pack,
  onSelectTool,
  favorites,
  onToggleFavorite,
}: {
  tools: Tool[];
  selectedTool: Tool;
  money: number;
  pack: SpritePack;
  onSelectTool: (tool: Tool) => void;
  favorites?: Tool[];
  onToggleFavorite?: (tool: Tool) => void;
}) {
  const m = useMessages();

  return (
    <div className="grid grid-cols-2 gap-1 px-1">
      {tools.map((tool) => {
        const info = TOOL_INFO[tool];
        if (!info) return null;
        const isSelected = selectedTool === tool;
        const canAfford = money >= info.cost;
        const disabled = !canAfford && info.cost > 0;
        const priceLabel = info.cost > 0 ? `$${info.cost.toLocaleString()}` : '免费';
        const hotkey = TOOL_HOTKEYS[tool];
        const isFavorite = favorites?.includes(tool) ?? false;

        return (
          <div key={tool} className="relative">
            <button
              type="button"
              onClick={() => onSelectTool(tool)}
              disabled={disabled}
              title={`${m(info.description)} · ${priceLabel}${hotkey ? ` · 快捷键：${hotkey}` : ''}${disabled ? ' · 资金不足' : ''}`}
              className={`flex w-full flex-col items-center gap-0.5 rounded-md border px-1.5 py-1.5 text-center transition-colors duration-100 ${
                isSelected
                  ? 'border-primary bg-primary/15 text-sidebar-foreground'
                  : 'border-transparent bg-muted/25 text-sidebar-foreground hover:bg-muted/60'
              } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <ToolThumb tool={tool} pack={pack} size={34} />
              <span className="w-full truncate text-[11px] leading-tight">{m(info.name)}</span>
              <span
                className={`text-[10px] font-mono leading-none ${
                  disabled ? 'text-red-400' : 'text-muted-foreground'
                }`}
              >
                {priceLabel}
              </span>
            </button>
            {hotkey && (
              <kbd className="pointer-events-none absolute left-1 top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded border border-sidebar-border bg-muted/70 px-1 font-mono text-[9px] text-muted-foreground">
                {hotkey}
              </kbd>
            )}
            {onToggleFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(tool);
                }}
                title={isFavorite ? '取消收藏' : '收藏'}
                aria-label={isFavorite ? '取消收藏' : '收藏'}
                aria-pressed={isFavorite}
                className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded text-muted-foreground/50 hover:bg-muted/70 hover:text-amber-400 transition-colors"
              >
                <Star className={`h-3 w-3 ${isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
});

// ============================================================================
// Recent tools strip (small icon buttons)
// ============================================================================
const RecentToolsStrip = React.memo(function RecentToolsStrip({
  tools,
  selectedTool,
  money,
  pack,
  onSelectTool,
}: {
  tools: Tool[];
  selectedTool: Tool;
  money: number;
  pack: SpritePack;
  onSelectTool: (tool: Tool) => void;
}) {
  const m = useMessages();
  if (tools.length === 0) return null;

  return (
    <div className="grid grid-cols-4 gap-1">
      {tools.slice(0, 8).map((tool) => {
        const info = TOOL_INFO[tool];
        if (!info) return null;
        const isSelected = selectedTool === tool;
        const disabled = info.cost > 0 && money < info.cost;
        return (
          <button
            key={tool}
            type="button"
            onClick={() => onSelectTool(tool)}
            disabled={disabled}
            title={`${m(info.name)} · $${info.cost}`}
            className={`flex items-center justify-center rounded-md border py-1 transition-colors duration-100 ${
              isSelected
                ? 'border-primary bg-primary/15'
                : 'border-transparent bg-muted/25 hover:bg-muted/60'
            } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <ToolThumb tool={tool} pack={pack} size={26} />
          </button>
        );
      })}
    </div>
  );
});

// Exit confirmation dialog component
function ExitDialog({
  open,
  onOpenChange,
  onSaveAndExit,
  onExitWithoutSaving,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaveAndExit: () => void;
  onExitWithoutSaving: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>退出到主菜单</DialogTitle>
          <DialogDescription>
            退出前要保存你的城市吗？
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={onExitWithoutSaving}
            className="w-full sm:w-auto"
          >
            不保存直接退出
          </Button>
          <Button
            onClick={onSaveAndExit}
            className="w-full sm:w-auto"
          >
            保存并退出
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Memoized Sidebar Component
export const Sidebar = React.memo(function Sidebar({
  onExit,
  collapsed = false,
  onToggleCollapse,
}: {
  onExit?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const { state, setTool, setActivePanel, saveCity, expandCity, shrinkCity, currentStyle, setCurrentStyle } = useGame();
  const { selectedTool, stats, activePanel } = state;
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [toolSearch, setToolSearch] = useState('');
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const multiplayer = useMultiplayerOptional();
  const hasShownShareModalRef = useRef(false);
  const recentTools = useRecentTools();
  const favorites = useFavoriteTools();

  // Auto-show share modal when first connecting as host (not guest)
  // Guests have initialState set (received from host), hosts don't
  useEffect(() => {
    const isHost = multiplayer?.connectionState === 'connected' && multiplayer?.roomCode && !multiplayer?.initialState;
    if (isHost && !hasShownShareModalRef.current) {
      hasShownShareModalRef.current = true;
      // Defer to the next tick: opening a dialog synchronously from an effect
      // triggers a cascading render on mount.
      const timer = window.setTimeout(() => setShowShareModal(true), 0);
      return () => window.clearTimeout(timer);
    }
  }, [multiplayer?.connectionState, multiplayer?.roomCode, multiplayer?.initialState]);

  // G 键：聚焦建筑搜索框
  useEffect(() => {
    const handleFocusSearch = () => {
      if (collapsed) return;
      searchInputRef.current?.scrollIntoView({ block: 'center' });
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    };
    window.addEventListener(FOCUS_BUILD_SEARCH_EVENT, handleFocusSearch);
    return () => window.removeEventListener(FOCUS_BUILD_SEARCH_EVENT, handleFocusSearch);
  }, [collapsed]);

  const m = useMessages();

  const handleSaveAndExit = useCallback(() => {
    saveCity();
    setShowExitDialog(false);
    onExit?.();
  }, [saveCity, onExit]);

  const handleExitWithoutSaving = useCallback(() => {
    setShowExitDialog(false);
    onExit?.();
  }, [onExit]);

  const toggleCategory = useCallback((id: string) => {
    const next = openCategory === id ? null : id;
    setOpenCategory(next);
    if (next) {
      // 展开后如果内容超出侧栏可视区，把它滚进视野，避免"点了没反应"的错觉
      window.setTimeout(() => {
        document
          .querySelector(`[data-accordion-id="${next}"]`)
          ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 40);
    }
  }, [openCategory]);

  // Direct tool categories (shown inline)
  const directCategories = useMemo(() => ({
    'TOOLS': ['select', 'bulldoze'] as Tool[],
    'ZONES': ['zone_residential', 'zone_commercial', 'zone_industrial'] as Tool[],
  }), []);

  // 道路与轨道收进一个手风琴，缩短首屏；1/2/3 等快捷键仍然有效
  const roadTools = useMemo(
    () => [...ROAD_TOOL_ORDER, 'rail', 'hsr', 'subway'] as Tool[],
    []
  );

  // 小区内部道路：与小区大门、围墙、小区设施配套
  const communityRoadTools = useMemo(
    () => [...COMMUNITY_ROAD_TOOL_ORDER] as Tool[],
    []
  );

  // Zoning submenu (shown under ZONES section, before BUILDINGS)
  const zoningSubmenu = useMemo(() => ({
    key: 'zoning',
    label: CATEGORY_LABELS.zoning,
    tools: ['zone_dezone', 'zone_water', 'zone_land'] as Tool[],
  }), []);

  // Expand City submenu (shown under TOOLS section)
  const expandCityActions = useMemo(() => [
    {
      key: 'expand_city',
      name: TOOL_INFO['expand_city'].name,
      description: '向城市四边各扩展 15 格',
      onClick: expandCity,
    },
    {
      key: 'shrink_city',
      name: TOOL_INFO['shrink_city'].name,
      description: '从城市四边各收缩 15 格',
      onClick: shrinkCity,
    },
  ], [expandCity, shrinkCity]);

  // Submenu categories (click to expand accordion)
  const submenuCategories = useMemo(() => [
    {
      key: 'residential',
      label: CATEGORY_LABELS.residential,
      tools: ['house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high', ...getLandmarkToolsByCategory('residential')] as Tool[]
    },
    {
      key: 'commercial',
      label: CATEGORY_LABELS.commercial,
      tools: ['shop_small', 'shop_medium', 'office_low', 'office_high', 'mall', ...getLandmarkToolsByCategory('commercial')] as Tool[]
    },
    {
      key: 'industrial',
      label: CATEGORY_LABELS.industrial,
      tools: ['factory_small', 'factory_medium', 'factory_large', 'warehouse', 'industrial_complex', 'chemical_plant', 'eco_factory', 'heavy_factory', 'construction_site', 'aircraft_hangar', ...getLandmarkToolsByCategory('industrial')] as Tool[]
    },
    {
      key: 'agriculture',
      label: CATEGORY_LABELS.agriculture,
      tools: getLandmarkToolsByCategory('agriculture'),
    },
    {
      key: 'research',
      label: CATEGORY_LABELS.research,
      tools: ['satellite_station', 'research_lab', 'data_center', 'future_city', 'high_tech_complex', ...getLandmarkToolsByCategory('research')] as Tool[]
    },
    {
      key: 'military',
      label: CATEGORY_LABELS.military,
      tools: ['military_base', 'army_barracks', 'tank_factory', 'military_airport', 'shield_dome'] as Tool[]
    },
    {
      key: 'services',
      label: CATEGORY_LABELS.services,
      tools: ['police_station', 'fire_station', 'hospital', 'school', 'university'] as Tool[]
    },
    {
      // 停车场：地面/生态/停车楼/地下/充电/换乘/自行车/立体车库
      key: 'parking',
      label: CATEGORY_LABELS.parking,
      tools: [...getLandmarkToolsByCategory('parking')] as Tool[]
    },
    {
      key: 'parks',
      label: CATEGORY_LABELS.parks,
      tools: ['tree', 'park', 'park_large', 'tennis', 'playground_small', 'playground_large', 'community_garden', 'pond_park', 'park_gate', 'greenhouse_garden', 'mini_golf_course', 'go_kart_track', 'amphitheater', 'roller_coaster_small', 'campground', 'cabin_house', 'mountain_lodge', 'mountain_trailhead', ...getLandmarkToolsByCategory('parks')] as Tool[]
    },
    {
      key: 'sports',
      label: CATEGORY_LABELS.sports,
      tools: ['basketball_courts', 'soccer_field_small', 'baseball_field_small', 'football_field', 'baseball_stadium', 'swimming_pool', 'skate_park', 'bleachers_field', ...getLandmarkToolsByCategory('sports')] as Tool[]
    },
    {
      key: 'waterfront',
      label: CATEGORY_LABELS.waterfront,
      tools: ['marina_docks_small', 'pier_large', ...getLandmarkToolsByCategory('waterfront')] as Tool[]
    },
    {
      key: 'community',
      label: CATEGORY_LABELS.community,
      tools: ['community_center', 'animal_pens_farm', 'office_building_small', ...getLandmarkToolsByCategory('community')] as Tool[]
    },
    // 可放置装饰元素（复用 coaster 精灵素材）
    {
      key: 'decor_water',
      label: CATEGORY_LABELS.decorWater,
      tools: getDecorToolsByCategory('water') as Tool[],
    },
    {
      key: 'decor_waterfront',
      label: CATEGORY_LABELS.decorWaterfront,
      tools: getDecorToolsByCategory('waterfront') as Tool[],
    },
    {
      key: 'decor_street',
      label: CATEGORY_LABELS.decorStreet,
      tools: getDecorToolsByCategory('street') as Tool[],
    },
    {
      key: 'decor_nature',
      label: CATEGORY_LABELS.decorNature,
      tools: getDecorToolsByCategory('nature') as Tool[],
    },
    {
      key: 'decor_vendor',
      label: CATEGORY_LABELS.decorVendor,
      tools: getDecorToolsByCategory('vendor') as Tool[],
    },
    {
      key: 'decor_community',
      label: CATEGORY_LABELS.decorCommunity,
      tools: getDecorToolsByCategory('community') as Tool[],
    },
    {
      key: 'decor_fence',
      label: CATEGORY_LABELS.decorFence,
      tools: getDecorToolsByCategory('fence') as Tool[],
    },
    {
      // 公共交通：地标目录 transit 组（集装箱港口 / 中央火车总站 / 公交总站 / 公交站）+ 普速火车站 / 地铁站；高铁轨道归「道路与轨道」分组
      key: 'transit',
      label: CATEGORY_LABELS.transit,
      tools: [...getLandmarkToolsByCategory('transit'), 'rail_station', 'subway_station'] as Tool[]
    },
    {
      key: 'utilities',
      label: CATEGORY_LABELS.utilities,
      tools: ['power_plant', 'water_tower', 'nuclear_plant', 'recycling_center', 'logistics_center', 'sewage_treatment', 'water_treatment', 'water_recycling', 'green_energy_plant', 'desalination_plant'] as Tool[],
    },
    {
      key: 'special',
      label: CATEGORY_LABELS.special,
      tools: ['stadium', 'museum', 'airport', 'space_program', 'city_hall', 'amusement_park', 'prison'] as Tool[],
    },
    {
      key: 'landmarks',
      label: CATEGORY_LABELS.landmarks,
      tools: [...getLandmarkToolsByCategory('landmarks')] as Tool[],
    },
  ], []);

  // 分类展开时，数字键 1-9 直接选第 N 个卡片（捕获阶段拦截，避免被全局 1/2/3 道路快捷键抢走）
  useEffect(() => {
    if (!openCategory) return;
    const handleNumberKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      if (!/^[1-9]$/.test(e.key)) return;
      const category = submenuCategories.find((c) => c.key === openCategory);
      const tools = category?.tools
        ?? (openCategory === 'roads'
          ? roadTools
          : openCategory === 'communityRoads'
            ? communityRoadTools
            : openCategory === 'zoning'
              ? zoningSubmenu.tools
              : undefined);
      const tool = tools?.[Number(e.key) - 1];
      if (!tool) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const info = TOOL_INFO[tool];
      if (!info || (info.cost > 0 && stats.money < info.cost)) return;
      setTool(tool);
    };
    window.addEventListener('keydown', handleNumberKey, true);
    return () => window.removeEventListener('keydown', handleNumberKey, true);
  }, [openCategory, submenuCategories, roadTools, communityRoadTools, zoningSubmenu, stats.money, setTool]);

  // 搜索结果：直接平铺，不再依赖展开分类
  const searchResults = useMemo(() => {
    const query = toolSearch.trim().toLowerCase();
    if (!query) return [];
    const seen = new Set<Tool>();
    const results: Tool[] = [];
    // 小区道路也能在搜索框直接命中（如输入「小区」「消防」「地库」）
    for (const tool of communityRoadTools) {
      if (seen.has(tool)) continue;
      const info = TOOL_INFO[tool];
      if (!info) continue;
      if (
        tool.toLowerCase().includes(query) ||
        String(m(info.name)).toLowerCase().includes(query) ||
        String(m(info.description)).toLowerCase().includes(query)
      ) {
        seen.add(tool);
        results.push(tool);
      }
    }
    for (const category of submenuCategories) {
      const categoryLabel = String(m(category.label as Parameters<typeof m>[0])).toLowerCase();
      const categoryMatch = categoryLabel.includes(query) ||
        (category.key === 'agriculture' && AGRICULTURE_KEYWORDS.some(keyword => keyword.includes(query)));
      for (const tool of category.tools) {
        if (seen.has(tool)) continue;
        const info = TOOL_INFO[tool];
        if (!info) continue;
        const hit = categoryMatch ||
          tool.toLowerCase().includes(query) ||
          String(m(info.name)).toLowerCase().includes(query) ||
          String(m(info.description)).toLowerCase().includes(query);
        if (hit) {
          seen.add(tool);
          results.push(tool);
        }
      }
    }
    return results;
  }, [submenuCategories, communityRoadTools, toolSearch, m]);

  const isSearching = toolSearch.trim().length > 0;

  const handleSearchKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && searchResults.length > 0) {
      const first = searchResults[0];
      const info = TOOL_INFO[first];
      if (info && (info.cost <= 0 || stats.money >= info.cost)) {
        event.preventDefault();
        setTool(first);
        // 选完把焦点还给画布，后续单键快捷键（空格 / O / M ...）才能生效
        searchInputRef.current?.blur();
      }
    } else if (/^[1-9]$/.test(event.key) && searchResults.length > 0) {
      const tool = searchResults[Number(event.key) - 1];
      const info = tool ? TOOL_INFO[tool] : null;
      if (tool && info && (info.cost <= 0 || stats.money >= info.cost)) {
        event.preventDefault();
        setTool(tool);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (toolSearch) {
        setToolSearch('');
      } else {
        searchInputRef.current?.blur();
      }
    }
  }, [searchResults, stats.money, setTool, toolSearch]);

  const panelButtons = [
    { panel: 'budget' as const, icon: <BudgetIcon size={16} />, labelKey: 'budget' as const },
    { panel: 'statistics' as const, icon: <ChartIcon size={16} />, labelKey: 'statistics' as const },
    { panel: 'advisors' as const, icon: <AdvisorIcon size={16} />, labelKey: 'advisors' as const },
    { panel: 'yearbook' as const, icon: <TrophyIcon size={16} />, labelKey: 'yearbook' as const },
    { panel: 'blueprint' as const, icon: <MuseumIcon size={16} />, labelKey: 'blueprint' as const },
    { panel: 'settings' as const, icon: <SettingsIcon size={16} />, labelKey: 'settings' as const },
  ];

  // 折叠态：窄竖条，仅保留展开按钮与面板快捷入口
  if (collapsed) {
    return (
      <div className="w-12 bg-sidebar border-r border-sidebar-border flex flex-col h-screen fixed left-0 top-0 z-40">
        <div className="flex items-center justify-center py-3 border-b border-sidebar-border">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleCollapse}
            title="展开侧边栏"
            className="h-8 w-8 text-muted-foreground hover:text-sidebar-foreground"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </Button>
        </div>
        <div className="mt-auto border-t border-sidebar-border py-2 flex flex-col items-center gap-1">
          {panelButtons.map(({ panel, icon, labelKey }) => (
            <Button
              key={panel}
              onClick={() => setActivePanel(activePanel === panel ? 'none' : panel)}
              variant={activePanel === panel ? 'default' : 'ghost'}
              size="icon-sm"
              className="h-8 w-8"
              title={String(m(UI_LABELS[labelKey]))}
            >
              {icon}
            </Button>
          ))}
        </div>
        <ExitDialog
          open={showExitDialog}
          onOpenChange={setShowExitDialog}
          onSaveAndExit={handleSaveAndExit}
          onExitWithoutSaving={handleExitWithoutSaving}
        />
        {multiplayer && (
          <ShareModal
            open={showShareModal}
            onOpenChange={setShowShareModal}
          />
        )}
      </div>
    );
  }

  return (
    <div className="w-56 bg-sidebar border-r border-sidebar-border flex flex-col h-screen fixed left-0 top-0 z-40">
      <div className="px-2.5 py-4 border-b border-sidebar-border">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[13px] text-sidebar-foreground font-bold tracking-tight whitespace-nowrap">大帅哥城市</span>
          <div className="flex shrink-0 items-center gap-0.5 [&>button]:min-w-0">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={openCommandMenu}
              title="搜索 (Ctrl+K)"
              className="h-6 w-6 text-muted-foreground hover:text-sidebar-foreground"
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={openShortcutsHelp}
              title="快捷键 (?)"
              className="h-6 w-6 text-muted-foreground hover:text-sidebar-foreground"
            >
              <Keyboard className="w-3.5 h-3.5" />
            </Button>
            {/* Invite button - only show if in multiplayer context */}
            {multiplayer && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setShowShareModal(true)}
                title="邀请玩家"
                className="h-6 w-6 text-muted-foreground hover:text-sidebar-foreground"
              >
                <Users className="w-3.5 h-3.5" />
              </Button>
            )}
            {onExit && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setShowExitDialog(true)}
                title="退出到主菜单"
                className="h-6 w-6 text-muted-foreground hover:text-sidebar-foreground"
              >
                <svg
                  className="w-3.5 h-3.5 -scale-x-100"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onToggleCollapse}
              title="收起侧边栏"
              className="h-6 w-6 text-muted-foreground hover:text-sidebar-foreground"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 py-2">
        {/* 建筑风格：全部风格素材平铺展示，点选后新建筑使用该风格 */}
        <div className="px-2 pb-2">
          <div className="px-2 pb-1.5 text-[10px] font-bold tracking-widest text-muted-foreground">新建筑风格（可混搭）</div>
          <StylePicker
            buildingType="house_medium"
            selectedStyleId={currentStyle.id}
            onSelect={setCurrentStyle}
            columns={3}
            size={30}
          />
          <p className="px-2 pt-1.5 text-[10px] leading-snug text-muted-foreground/70">
            选好风格放新建筑，已有建筑保持自己的风格；点地图上的建筑可单栋换风格，不同风格可同时存在
          </p>
        </div>
        <div className="mx-4 mb-2 h-px bg-sidebar-border/50" />

        {/* Direct categories (TOOLS, ZONES) */}
        {Object.entries(directCategories).map(([category, tools]) => (
          <div key={category} className="mb-1">
            {/* Separator above ZONES */}
            {category === 'ZONES' && (
              <div className="mx-4 my-2 h-px bg-sidebar-border/50" />
            )}
            <div className="px-4 py-2 text-[10px] font-bold tracking-widest text-muted-foreground">
              {m((CATEGORY_LABELS[category] || category) as Parameters<typeof m>[0])}
            </div>
            <div className="px-2 flex flex-col gap-0.5">
              {tools.map(tool => {
                const info = TOOL_INFO[tool];
                if (!info) return null;
                const isSelected = selectedTool === tool;
                const canAfford = stats.money >= info.cost;
                const hotkey = TOOL_HOTKEYS[tool];

                return (
                  <Button
                    key={tool}
                    onClick={() => setTool(tool)}
                    disabled={!canAfford && info.cost > 0}
                    variant={isSelected ? 'default' : 'ghost'}
                    className={`w-full justify-start gap-2 px-3 py-2 h-auto text-sm ${
                      isSelected ? 'bg-primary text-primary-foreground' : ''
                    }`}
                    title={`${m(info.description)}${info.cost > 0 ? ` - 费用：$${info.cost}` : ''}${hotkey ? ` - 快捷键：${hotkey}` : ''}`}
                  >
                    <span className="flex-1 text-left truncate">{m(info.name)}</span>
                    {hotkey && (
                      <kbd className={`inline-flex h-4 min-w-[18px] shrink-0 items-center justify-center rounded border px-1 font-mono text-[10px] ${
                        isSelected
                          ? 'border-primary-foreground/30 bg-primary-foreground/15 text-primary-foreground/80'
                          : 'border-sidebar-border bg-muted/60 text-muted-foreground'
                      }`}>
                        {hotkey}
                      </kbd>
                    )}
                    {info.cost > 0 && (
                      <span className="text-xs opacity-60">${info.cost}</span>
                    )}
                  </Button>
                );
              })}

              {/* 道路与轨道 accordion - appears after TOOLS category */}
              {category === 'TOOLS' && (
                <AccordionSection
                  id="roads"
                  label={CATEGORY_LABELS.roads}
                  count={roadTools.length}
                  isOpen={openCategory === 'roads'}
                  onToggle={toggleCategory}
                >
                  <BuildingCardGrid
                    tools={roadTools}
                    selectedTool={selectedTool}
                    money={stats.money}
                    pack={currentStyle}
                    onSelectTool={setTool}
                    favorites={favorites}
                    onToggleFavorite={toggleFavoriteTool}
                  />
                </AccordionSection>
              )}

              {/* 小区道路 accordion - 与道路与轨道相邻，方便围合小区后铺设内部路网 */}
              {category === 'TOOLS' && (
                <AccordionSection
                  id="communityRoads"
                  label={CATEGORY_LABELS.communityRoads}
                  count={communityRoadTools.length}
                  isOpen={openCategory === 'communityRoads'}
                  onToggle={toggleCategory}
                >
                  <BuildingCardGrid
                    tools={communityRoadTools}
                    selectedTool={selectedTool}
                    money={stats.money}
                    pack={currentStyle}
                    onSelectTool={setTool}
                    favorites={favorites}
                    onToggleFavorite={toggleFavoriteTool}
                  />
                </AccordionSection>
              )}

              {/* Expand City accordion - appears after TOOLS category */}
              {category === 'TOOLS' && (
                <AccordionSection
                  id="expandCity"
                  label={CATEGORY_LABELS.expandCity}
                  isOpen={openCategory === 'expandCity'}
                  onToggle={toggleCategory}
                >
                  <div className="px-1 flex flex-col gap-0.5">
                    {expandCityActions.map(action => (
                      <button
                        key={action.key}
                        type="button"
                        onClick={action.onClick}
                        title={action.description}
                        className="w-full rounded-md px-2 py-1.5 text-left text-xs text-sidebar-foreground hover:bg-muted/60 transition-colors"
                      >
                        <span className="block font-medium">{m(action.name)}</span>
                        <span className="block text-[10px] text-muted-foreground">{action.description}</span>
                      </button>
                    ))}
                  </div>
                </AccordionSection>
              )}

              {/* Zoning accordion - appears after ZONES category */}
              {category === 'ZONES' && (
                <AccordionSection
                  id={zoningSubmenu.key}
                  label={zoningSubmenu.label}
                  count={zoningSubmenu.tools.length}
                  isOpen={openCategory === zoningSubmenu.key}
                  onToggle={toggleCategory}
                >
                  <BuildingCardGrid
                    tools={zoningSubmenu.tools}
                    selectedTool={selectedTool}
                    money={stats.money}
                    pack={currentStyle}
                    onSelectTool={setTool}
                    favorites={favorites}
                    onToggleFavorite={toggleFavoriteTool}
                  />
                </AccordionSection>
              )}
            </div>
          </div>
        ))}

        {/* Separator */}
        <div className="mx-4 my-2 h-px bg-sidebar-border/50" />

        {/* Buildings header + search */}
        <div className="px-4 py-2 text-[10px] font-bold tracking-widest text-muted-foreground">
          {m(CATEGORY_LABELS.buildings as Parameters<typeof m>[0])}
        </div>
        <div className="px-3 pb-2">
          <input
            ref={searchInputRef}
            type="search"
            value={toolSearch}
            onChange={(event) => setToolSearch(event.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder={String(m(CATEGORY_LABELS.searchBuildings as Parameters<typeof m>[0]))}
            className="h-8 w-full rounded-md border border-sidebar-border bg-muted/30 px-2 text-xs text-sidebar-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
          />
          <div className="mt-1 text-[10px] text-muted-foreground/70">
            按 <kbd className="rounded border border-sidebar-border bg-muted/60 px-1 font-mono">Ctrl+K</kbd> 全局搜索 · <kbd className="rounded border border-sidebar-border bg-muted/60 px-1 font-mono">G</kbd> 聚焦搜索
          </div>
        </div>

        {/* 收藏 */}
        {!isSearching && favorites.length > 0 && (
          <div className="px-3 pb-2">
            <div className="mb-1 text-[10px] font-bold tracking-widest text-muted-foreground">
              {m(CATEGORY_LABELS.favorites as Parameters<typeof m>[0])}
            </div>
            <RecentToolsStrip
              tools={favorites}
              selectedTool={selectedTool}
              money={stats.money}
              pack={currentStyle}
              onSelectTool={setTool}
            />
          </div>
        )}

        {/* 最近使用 */}
        {!isSearching && recentTools.length > 0 && (
          <div className="px-3 pb-2">
            <div className="mb-1 text-[10px] font-bold tracking-widest text-muted-foreground">
              {m(CATEGORY_LABELS.recent as Parameters<typeof m>[0])}
            </div>
            <RecentToolsStrip
              tools={recentTools}
              selectedTool={selectedTool}
              money={stats.money}
              pack={currentStyle}
              onSelectTool={setTool}
            />
          </div>
        )}

        {/* 搜索结果直接平铺 */}
        {isSearching ? (
          <div className="px-2 pb-2">
            {searchResults.length > 0 ? (
              <>
                <div className="px-2 pb-1 text-[10px] text-muted-foreground">
                  找到 {searchResults.length} 个建筑 · Enter 选择第一个
                </div>
                <BuildingCardGrid
                  tools={searchResults}
                  selectedTool={selectedTool}
                  money={stats.money}
                  pack={currentStyle}
                  onSelectTool={setTool}
                  favorites={favorites}
                  onToggleFavorite={toggleFavoriteTool}
                />
              </>
            ) : (
              <div className="px-3 py-4 text-center text-xs text-muted-foreground">没有匹配的建筑</div>
            )}
          </div>
        ) : (
          /* 分类手风琴：点击展开，一次只开一个 */
          <div className="px-2 flex flex-col gap-0.5">
            {submenuCategories.map(({ key, label, tools }) => (
              <AccordionSection
                key={key}
                id={key}
                label={label}
                count={tools.length}
                isOpen={openCategory === key}
                onToggle={toggleCategory}
              >
                <BuildingCardGrid
                  tools={tools}
                  selectedTool={selectedTool}
                  money={stats.money}
                  pack={currentStyle}
                  onSelectTool={setTool}
                  favorites={favorites}
                  onToggleFavorite={toggleFavoriteTool}
                />
              </AccordionSection>
            ))}
          </div>
        )}
      </ScrollArea>

      <div className="border-t border-sidebar-border p-2">
        <div className="grid grid-cols-3 gap-1">
          {panelButtons.map(({ panel, icon, labelKey }) => (
            <Button
              key={panel}
              onClick={() => setActivePanel(activePanel === panel ? 'none' : panel)}
              variant={activePanel === panel ? 'default' : 'ghost'}
              size="sm"
              className="flex-col gap-1 h-auto py-1.5 px-1 text-[10px] leading-none"
              title={String(m(UI_LABELS[labelKey]))}
            >
              {icon}
              <span>{m(UI_LABELS[labelKey])}</span>
            </Button>
          ))}
        </div>
      </div>

      <ExitDialog
        open={showExitDialog}
        onOpenChange={setShowExitDialog}
        onSaveAndExit={handleSaveAndExit}
        onExitWithoutSaving={handleExitWithoutSaving}
      />

      {multiplayer && (
        <ShareModal
          open={showShareModal}
          onOpenChange={setShowShareModal}
        />
      )}
    </div>
  );
});

export default Sidebar;
