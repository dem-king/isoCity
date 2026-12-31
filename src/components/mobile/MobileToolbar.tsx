'use client';

import React, { useCallback, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { msg, useMessages } from 'gt-next';
import { useLocale } from 'gt-next/client';
import {
  Armchair, Blocks, BookOpen, Building2, Castle, Check, ChevronDown, CircleOff, Construction,
  Eraser, Factory, Fence, FlaskConical, Grid2X2, House, LandPlot, Landmark, Layers, Map, Mountain,
  MousePointer2, Palette, ParkingSquare, Search, Shield, Store, TrainFront, TrainFrontTunnel, Trash2, Trees,
  Utensils, Waves, Wheat, X, Zap,
} from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { type BuildingType, type Tool, TOOL_INFO } from '@/types/game';
import { SERVICE_BUILDING_TYPES } from '@/lib/simulation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToolThumb } from '@/components/game/ToolThumb';
import { StylePicker } from '@/components/game/StylePicker';
import { COMMUNITY_ROAD_TOOL_ORDER, ROAD_TOOL_ORDER } from '@/lib/roadTypes';
import { surfaceTrackType } from '@/components/game/trackDrag';
import type { OverlayMode } from '@/components/game/types';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';
import { getLandmarkToolsByCategory } from '@/games/isocity/types/landmarks';
import {
  SubwayIcon, TreeIcon, PowerIcon, WaterIcon, BudgetIcon, ChartIcon,
  AdvisorIcon, TrophyIcon, SettingsIcon, FireIcon, HealthIcon, EducationIcon, SafetyIcon,
} from '@/components/ui/Icons';

const quickTools = ['select', 'bulldoze', 'road', 'rail', 'zone_residential', 'zone_commercial', 'zone_industrial'] as const;

// These tools have no building sprite. Use the same symbols here and in the shortcut bar.
const toolSymbols: Partial<Record<Tool, React.ReactNode>> = {
  select: <MousePointer2 size={22} fill="currentColor" />,
  bulldoze: <Trash2 size={22} className="text-red-400" />,
  rail: <TrainFront size={22} />,
  hsr: <TrainFrontTunnel size={22} />,
  subway: <SubwayIcon size={20} />,
  zone_dezone: <Eraser size={20} />,
  zone_water: <Waves size={20} className="text-sky-400" />,
  zone_land: <Mountain size={20} className="text-emerald-400" />,
  zone_residential: <House size={22} className="fill-green-400/15 text-green-400" />,
  zone_commercial: <Store size={22} className="fill-blue-400/15 text-blue-400" />,
  zone_industrial: <Factory size={22} className="fill-amber-400/15 text-amber-400" />,
};

function RoadShortcut() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M8 3 2 21h20L16 3Z" fill="currentColor" fillOpacity=".15" stroke="none" />
      <path d="M8 3 2 21M16 3l6 18M12 4v2m0 4v3m0 4v4" />
    </svg>
  );
}

function toolName(tool: Tool) {
  return tool === 'bulldoze' ? '拆除' : (TOOL_INFO[tool] ?? TOOL_INFO.select).name;
}

function supportsUpgrade(tool: Tool) {
  return SERVICE_BUILDING_TYPES.has(tool as BuildingType);
}

const toolCategories = {
  'TOOLS': ['select', 'bulldoze', ...ROAD_TOOL_ORDER, ...COMMUNITY_ROAD_TOOL_ORDER, 'rail', 'hsr', 'subway'] as Tool[],
  'ZONES': ['zone_residential', 'zone_commercial', 'zone_industrial'] as Tool[],
  'ZONING': ['zone_dezone', 'zone_water', 'zone_land'] as Tool[],
  'UTILITIES': ['power_plant', 'water_tower', 'nuclear_plant', 'recycling_center', 'logistics_center', 'sewage_treatment', 'water_treatment', 'water_recycling', 'green_energy_plant', 'desalination_plant'] as Tool[],
  'SERVICES': ['police_station', 'fire_station', 'hospital', 'school', 'university'] as Tool[],
  'RESIDENTIAL': ['house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high', ...getLandmarkToolsByCategory('residential')] as Tool[],
  'COMMERCIAL': ['shop_small', 'shop_medium', 'office_low', 'office_high', 'mall', ...getLandmarkToolsByCategory('commercial')] as Tool[],
  'INDUSTRIAL': ['factory_small', 'factory_medium', 'factory_large', 'warehouse', 'industrial_complex', 'chemical_plant', 'eco_factory', 'heavy_factory', 'construction_site', 'aircraft_hangar', ...getLandmarkToolsByCategory('industrial')] as Tool[],
  'AGRICULTURE': getLandmarkToolsByCategory('agriculture'),
  'RESEARCH': ['satellite_station', 'research_lab', 'data_center', 'future_city', 'high_tech_complex', ...getLandmarkToolsByCategory('research')] as Tool[],
  'MILITARY': ['military_base', 'army_barracks', 'tank_factory', 'military_airport', 'shield_dome'] as Tool[],
  'PARKING': [...getLandmarkToolsByCategory('parking')] as Tool[],
  'TRANSIT': [...getLandmarkToolsByCategory('transit'), 'rail_station', 'subway_station'] as Tool[],
  'PARKS': ['tree', 'park', 'park_large', 'tennis', 'playground_small', 'playground_large', 'community_garden', 'pond_park', 'park_gate', 'greenhouse_garden', 'mini_golf_course', 'go_kart_track', 'amphitheater', 'roller_coaster_small', 'campground', 'cabin_house', 'mountain_lodge', 'mountain_trailhead', ...getLandmarkToolsByCategory('parks')] as Tool[],
  'SPORTS': ['tennis', 'basketball_courts', 'soccer_field_small', 'baseball_field_small', 'football_field', 'baseball_stadium', 'swimming_pool', 'skate_park', 'bleachers_field', ...getLandmarkToolsByCategory('sports')] as Tool[],
  'WATERFRONT': ['marina_docks_small', 'pier_large', ...getLandmarkToolsByCategory('waterfront')] as Tool[],
  'COMMUNITY': ['community_center', 'animal_pens_farm', 'office_building_small', ...getLandmarkToolsByCategory('community')] as Tool[],
  'DECOR_WATER': getDecorToolsByCategory('water') as Tool[],
  'DECOR_WATERFRONT': getDecorToolsByCategory('waterfront') as Tool[],
  'DECOR_STREET': getDecorToolsByCategory('street') as Tool[],
  'DECOR_NATURE': getDecorToolsByCategory('nature') as Tool[],
  'DECOR_VENDOR': getDecorToolsByCategory('vendor') as Tool[],
  'DECOR_COMMUNITY': getDecorToolsByCategory('community') as Tool[],
  'DECOR_FENCE': getDecorToolsByCategory('fence') as Tool[],
  'SPECIAL': ['stadium', 'museum', 'airport', 'space_program', 'city_hall', 'amusement_park', 'prison'] as Tool[],
  'LANDMARKS': [...getLandmarkToolsByCategory('landmarks')] as Tool[],
};

type Category = keyof typeof toolCategories;

// The rail order is independent of the tool order within each category.
const categoryOptions = {
  RESIDENTIAL: { label: msg('住宅'), icon: House },
  COMMERCIAL: { label: msg('商业'), icon: Store },
  INDUSTRIAL: { label: msg('工业'), icon: Factory },
  TOOLS: { label: msg('道路工具'), icon: Construction },
  ZONES: { label: msg('Zones'), icon: Grid2X2 },
  ZONING: { label: msg('Zoning'), icon: Map },
  TRANSIT: { label: msg('公共交通'), icon: TrainFront },
  PARKING: { label: msg('停车场'), icon: ParkingSquare },
  UTILITIES: { label: msg('Utilities'), icon: Zap },
  SERVICES: { label: msg('Services'), icon: HealthIcon },
  PARKS: { label: msg('Parks'), icon: TreeIcon },
  SPORTS: { label: msg('Sports'), icon: TrophyIcon },
  WATERFRONT: { label: msg('Waterfront'), icon: Waves },
  COMMUNITY: { label: msg('Community'), icon: AdvisorIcon },
  AGRICULTURE: { label: msg('农田与牧场'), icon: Wheat },
  RESEARCH: { label: msg('科研'), icon: FlaskConical },
  MILITARY: { label: msg('军事'), icon: Shield },
  SPECIAL: { label: msg('Special'), icon: Castle },
  LANDMARKS: { label: msg('摩天楼与地标'), icon: Building2 },
  DECOR_WATER: { label: msg('水景喷泉'), icon: WaterIcon },
  DECOR_WATERFRONT: { label: msg('滨水设施'), icon: Waves },
  DECOR_STREET: { label: msg('街道家具'), icon: Armchair },
  DECOR_NATURE: { label: msg('景观树木'), icon: Trees },
  DECOR_VENDOR: { label: msg('小吃与摊位'), icon: Utensils },
  DECOR_COMMUNITY: { label: msg('小区设施'), icon: Blocks },
  DECOR_FENCE: { label: msg('围栏围墙'), icon: Fence },
} satisfies Record<Category, { label: string; icon: React.ElementType }>;

const categories = Object.keys(categoryOptions) as Category[];
const allTools = [...new Set(categories.flatMap(category => toolCategories[category]))];

const panels = [
  { id: 'budget', label: msg('Budget'), icon: BudgetIcon },
  { id: 'statistics', label: msg('Statistics'), icon: ChartIcon },
  { id: 'advisors', label: msg('Advisors'), icon: AdvisorIcon },
  { id: 'yearbook', label: msg('年鉴'), icon: BookOpen },
  { id: 'blueprint', label: msg('蓝图'), icon: Map },
  { id: 'settings', label: msg('Settings'), icon: SettingsIcon },
] as const;

const overlays = [
  { id: 'none', label: msg('None'), icon: CircleOff },
  { id: 'power', label: msg('Power'), icon: PowerIcon },
  { id: 'water', label: msg('Water'), icon: WaterIcon },
  { id: 'fire', label: msg('Fire'), icon: FireIcon },
  { id: 'police', label: msg('Police'), icon: SafetyIcon },
  { id: 'health', label: msg('Health'), icon: HealthIcon },
  { id: 'education', label: msg('Education'), icon: EducationIcon },
  { id: 'subway', label: msg('Subway'), icon: SubwayIcon },
] as const;

interface MobileToolbarProps {
  onOpenPanel: (panel: typeof panels[number]['id']) => void;
  overlayMode?: OverlayMode;
  setOverlayMode?: (mode: OverlayMode) => void;
}

// Most catalog names are already Chinese. Avoid hundreds of missing translations per keystroke.
function useMenuText() {
  const locale = useLocale();
  const translate = useMessages();
  return useCallback((label: string) => (
    locale === 'zh' && /[\u4e00-\u9fff]/.test(label) ? label : translate(label)
  ), [locale, translate]);
}

// Reopening the menu should reveal both the category and the selected material.
function revealSelection(button: HTMLButtonElement | null) {
  button?.scrollIntoView({ block: 'nearest' });
}

function MaterialPicker({ category, onCategoryChange, onSelect }: {
  category: Category;
  onCategoryChange: (category: Category) => void;
  onSelect: (tool: Tool) => void;
}) {
  const { state: { selectedTool, stats }, currentStyle } = useGame();
  const m = useMenuText();
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const tools = useMemo(() => {
    if (!query) return toolCategories[category];
    return allTools.filter(tool => m(TOOL_INFO[tool].name).toLowerCase().includes(query)
      || (tool === 'bulldoze' && toolName(tool).includes(query)));
  }, [category, query, m]);

  function selectTool(tool: Tool) {
    if (query && !toolCategories[category].includes(tool)) {
      const match = categories.find(key => toolCategories[key].includes(tool));
      if (match) onCategoryChange(match);
    }
    onSelect(tool);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mx-3 my-2 flex h-11 shrink-0 items-center gap-2 rounded-xl border border-border bg-background pl-3 text-muted-foreground focus-within:border-primary">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          enterKeyHint="search"
          aria-label="搜索素材"
          placeholder="搜索素材名称"
          value={search}
          onChange={event => setSearch(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-sm placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden"
        />
        {search && (
          <Button size="icon" variant="ghost" className="h-11 w-11" aria-label="清空搜索" onClick={() => setSearch('')}>
            <X size={18} />
          </Button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 border-t border-border">
        {!query && (
          <nav aria-label="素材分类" className="w-[96px] shrink-0 space-y-1 overflow-y-auto overscroll-contain border-r border-border bg-background/60 px-1 py-2 min-[375px]:w-[108px]">
            {categories.map(key => {
              const { label, icon: Icon } = categoryOptions[key];
              const active = category === key;
              return (
                <Button
                  key={key}
                  ref={active ? revealSelection : undefined}
                  aria-pressed={active}
                  variant="ghost"
                  className={`h-auto min-h-12 w-full justify-start gap-1 whitespace-normal rounded-lg px-1.5 text-left text-[13px] leading-5 min-[375px]:gap-1.5 min-[375px]:px-2 min-[375px]:text-sm ${
                    active ? 'bg-primary/20 font-semibold text-blue-300 hover:bg-primary/20 hover:text-blue-300' : 'text-slate-300'
                  }`}
                  onClick={() => onCategoryChange(key)}
                >
                  <Icon size={16} className="shrink-0" />
                  <span className="text-balance">{m(label)}</span>
                </Button>
              );
            })}
          </nav>
        )}

        <div
          key={query || category}
          className="min-w-0 flex-1 overflow-y-auto overscroll-contain p-2 min-[375px]:px-3"
          aria-label={query ? '搜索结果' : m(categoryOptions[category].label)}
          role="group"
        >
          {tools.length === 0 && (
            <p role="status" className="py-10 text-center text-sm text-slate-300">没有找到素材，试试其他名称</p>
          )}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,96px),1fr))] gap-2">
            {tools.map(tool => {
              const info = TOOL_INFO[tool];
              const selected = selectedTool === tool;
              const disabled = info.cost > 0 && stats.money < info.cost;
              return (
                <button
                  type="button"
                  key={tool}
                  ref={selected && !query ? revealSelection : undefined}
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => selectTool(tool)}
                  className={`relative flex min-w-0 flex-col items-center gap-1 rounded-xl border px-1 py-2 text-sm transition-colors focus-visible:outline-primary disabled:opacity-50 ${
                    selected ? 'border-primary bg-primary/15' : 'border-border bg-secondary/70 hover:border-primary/60'
                  }`}
                >
                  {selected && <Check size={18} className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-primary-foreground" />}
                  <span aria-hidden="true" className="grid h-20 place-items-center [&_canvas]:bg-transparent">
                    {toolSymbols[tool]
                      ? <span className="scale-[2]">{toolSymbols[tool]}</span>
                      : <ToolThumb tool={tool} pack={currentStyle} size={80} />}
                  </span>
                  <span className="w-full break-words font-medium leading-5">{m(toolName(tool))}</span>
                  {info.cost > 0 && (
                    <span className="mt-auto flex flex-wrap items-center justify-center gap-1">
                      <span className={`font-mono text-xs ${disabled ? 'text-red-400' : 'text-green-400'}`}>
                        ${info.cost.toLocaleString()}
                      </span>
                      {supportsUpgrade(tool) && (
                        <span className="rounded bg-blue-400/15 px-1 text-[10px] leading-4 text-blue-200">可升级</span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

const menuTabs = [
  { id: 'materials', label: '素材', icon: Blocks },
  { id: 'styles', label: '风格', icon: Palette },
  { id: 'overlays', label: '覆盖', icon: Layers },
  { id: 'management', label: '管理', icon: Landmark },
];

export function MobileToolbar({ onOpenPanel, overlayMode = 'none', setOverlayMode }: MobileToolbarProps) {
  const { state, setTool, expandCity, shrinkCity, currentStyle, setCurrentStyle } = useGame();
  const { selectedTool, stats } = state;
  const selectedInfo = TOOL_INFO[selectedTool] ?? TOOL_INFO.select;
  const [showMenu, setShowMenu] = useState(false);
  const [category, setCategory] = useState<Category>('RESIDENTIAL');
  const m = useMenuText();

  function handleToolSelect(tool: Tool) {
    setTool(selectedTool === tool ? 'select' : tool);
    setShowMenu(false);
  }

  return (
    <Dialog.Root open={showMenu} onOpenChange={setShowMenu}>
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-card safe-area-bottom safe-area-left safe-area-right">
        <Card className="rounded-none border-x-0 border-b-0 bg-card/95 backdrop-blur-sm">
          <div className="flex items-center justify-between border-b border-sidebar-border/50 bg-secondary/30 px-4 py-1.5 text-xs">
            <span className="min-w-0 truncate font-medium text-slate-300">
              {selectedTool === 'select' ? '轻点建筑，查看信息或升级' : m(toolName(selectedTool))}
              {surfaceTrackType(selectedTool) && (
                <span className="ml-2 text-blue-200">单指拖动铺设，双指移动或缩放地图</span>
              )}
              {supportsUpgrade(selectedTool) && <span className="ml-2 text-blue-200">建成后切换到「选择」升级</span>}
            </span>
            {selectedInfo.cost > 0 && (
              <span className={`shrink-0 font-mono ${stats.money >= selectedInfo.cost ? 'text-green-400' : 'text-red-400'}`}>
                ${selectedInfo.cost.toLocaleString()}
              </span>
            )}
          </div>

          <div role="group" aria-label="建造工具" className="grid grid-cols-8 py-1.5 min-[360px]:px-1 min-[384px]:gap-0.5 min-[384px]:px-2">
            {quickTools.map(tool => (
              <Button
                key={tool}
                aria-pressed={selectedTool === tool}
                variant="ghost"
                size="icon"
                className="h-[52px] w-full min-w-0 flex-col gap-1 rounded-lg text-[11px] leading-tight text-slate-200 aria-pressed:bg-primary/20 aria-pressed:font-semibold aria-pressed:text-blue-200 aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-blue-400/60 min-[384px]:text-xs"
                onClick={() => handleToolSelect(tool)}
              >
                <span aria-hidden="true">{tool === 'road' ? <RoadShortcut /> : toolSymbols[tool]}</span>
                {m(toolName(tool))}
              </Button>
            ))}
            <Dialog.Trigger asChild>
              <Button variant="secondary" size="icon" aria-label="打开素材菜单" className="h-[52px] w-full min-w-0 flex-col gap-1 rounded-lg bg-primary/15 text-[11px] leading-tight text-blue-200 min-[384px]:text-xs">
                <Grid2X2 size={22} />
                素材
              </Button>
            </Dialog.Trigger>
          </div>
        </Card>
      </div>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-sm" />
        <Dialog.Content
          data-fullscreen
          aria-describedby={undefined}
          onEscapeKeyDown={event => event.stopPropagation()}
          className="fixed inset-x-0 bottom-0 z-[10000] mx-auto h-[90dvh] max-h-[calc(100dvh-var(--safe-area-inset-top)-8px)] max-w-5xl overflow-hidden rounded-t-2xl border-t border-sidebar-border bg-card shadow-lg safe-area-bottom safe-area-left safe-area-right landscape:h-[96dvh] motion-safe:animate-in motion-safe:slide-in-from-bottom-8 motion-safe:duration-150"
        >
          <Dialog.Title className="sr-only">建造素材与城市管理</Dialog.Title>
          <Tabs defaultValue="materials" className="flex h-full flex-col">
            <div className="flex shrink-0 items-center gap-1 border-b border-border p-2">
              <TabsList aria-label="工具菜单" className="h-auto min-w-0 flex-1 gap-1 bg-transparent p-0">
                {menuTabs.map(({ id, label, icon: Icon }) => (
                  (id !== 'overlays' || setOverlayMode) && (
                    <TabsTrigger
                      key={id}
                      value={id}
                      className="h-11 min-w-0 flex-1 gap-1 rounded-lg px-0 text-slate-300 data-[state=active]:bg-primary/20 data-[state=active]:font-semibold data-[state=active]:text-blue-300"
                    >
                      <Icon size={17} />
                      {label}
                    </TabsTrigger>
                  )
                ))}
              </TabsList>
              <Dialog.Close asChild>
                <Button size="icon" variant="ghost" aria-label="关闭素材菜单" className="h-11 w-11 shrink-0 rounded-full text-slate-300">
                  <X size={22} />
                </Button>
              </Dialog.Close>
            </div>

            <TabsContent value="materials" forceMount className="mt-0 min-h-0 flex-1 data-[state=inactive]:hidden">
              <MaterialPicker category={category} onCategoryChange={setCategory} onSelect={handleToolSelect} />
            </TabsContent>

            <TabsContent value="styles" className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
              <h2 className="mb-1 font-semibold">新建筑风格</h2>
              <p className="mb-4 text-sm text-slate-300">仅用于新建的建筑，同一座城市可以混搭多种风格。</p>
              <StylePicker
                selectedStyleId={currentStyle.id}
                onSelect={setCurrentStyle}
                columns={3}
                size={80}
                variant="large"
              />
            </TabsContent>

            {setOverlayMode && (
              <TabsContent value="overlays" className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
                <h2 className="mb-3 font-semibold">{m(msg('View Overlays'))}</h2>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {overlays.map(({ id, label, icon: Icon }) => (
                    <Button
                      key={id}
                      variant={overlayMode === id ? 'default' : 'secondary'}
                      aria-pressed={overlayMode === id}
                      className="h-16 gap-2 rounded-xl"
                      onClick={() => { setOverlayMode(id); setShowMenu(false); }}
                    >
                      <Icon size={20} />
                      {m(label)}
                      {overlayMode === id && <Check size={16} />}
                    </Button>
                  ))}
                </div>
              </TabsContent>
            )}

            <TabsContent value="management" className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
              <h2 className="mb-3 font-semibold">{m(msg('City Management'))}</h2>
              <div className="grid grid-cols-3 gap-2">
                {panels.map(({ id, label, icon: Icon }) => (
                  <Button
                    key={id}
                    variant="secondary"
                    className="h-20 flex-col gap-2 rounded-xl px-1"
                    onClick={() => { onOpenPanel(id); setShowMenu(false); }}
                  >
                    <Icon size={22} className="text-blue-300" />
                    {m(label)}
                  </Button>
                ))}
              </div>
              <details className="group mt-4 border-t border-border">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-medium">
                  <LandPlot size={18} />
                  {m(msg('Expand City'))}
                  <ChevronDown size={18} className="ml-auto group-open:rotate-180" />
                </summary>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" className="h-12 rounded-lg" onClick={() => { expandCity(); setShowMenu(false); }}>
                    {m(TOOL_INFO.expand_city.name)}
                  </Button>
                  <Button variant="secondary" className="h-12 rounded-lg" onClick={() => { shrinkCity(); setShowMenu(false); }}>
                    {m(TOOL_INFO.shrink_city.name)}
                  </Button>
                </div>
              </details>
            </TabsContent>
          </Tabs>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default MobileToolbar;
