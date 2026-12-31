'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { msg, useMessages } from 'gt-next';
import { useGame } from '@/context/GameContext';
import { Tool, TOOL_INFO } from '@/types/game';
import { useMobile } from '@/hooks/useMobile';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { COMMUNITY_ROAD_TOOL_ORDER, ROAD_TOOL_ORDER } from '@/lib/roadTypes';
import { getDecorToolsByCategory, type DecorCategory } from '@/games/isocity/types/decorations';
import { AGRICULTURE_KEYWORDS, getLandmarkCategory, LANDMARK_TOOL_TYPES } from '@/games/isocity/types/landmarks';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';

// Global callback to open the command menu
let openCommandMenuCallback: (() => void) | null = null;

export function openCommandMenu() {
  openCommandMenuCallback?.();
}

// Define all menu items with categories
// Note: name and description store raw message objects for translation
interface MenuItem {
  id: string;
  type: 'tool' | 'panel';
  tool?: Tool;
  panel?: 'budget' | 'statistics' | 'advisors' | 'settings';
  name: unknown; // Raw message object from msg()
  description: unknown; // Raw message object from msg()
  cost?: number;
  category: string;
  keywords: string[];
}

const MENU_CATEGORIES = [
  { key: 'tools', label: msg('Tools') },
  { key: 'zones', label: msg('Zones') },
  { key: 'zoning', label: msg('Zoning') },
  { key: 'services', label: msg('Services') },
  { key: 'residential', label: msg('住宅') },
  { key: 'commercial', label: msg('商业') },
  { key: 'industrial', label: msg('工业') },
  { key: 'agriculture', label: msg('农田与牧场') },
  { key: 'research', label: msg('科研') },
  { key: 'military', label: msg('军事') },
  { key: 'parking', label: msg('停车场') },
  { key: 'transit', label: msg('公共交通') },
  { key: 'parks', label: msg('Parks') },
  { key: 'sports', label: msg('Sports') },
  { key: 'waterfront', label: msg('Waterfront') },
  { key: 'community', label: msg('Community') },
  { key: 'decor_water', label: msg('水景喷泉') },
  { key: 'decor_waterfront', label: msg('滨水设施') },
  { key: 'decor_street', label: msg('街道家具') },
  { key: 'decor_nature', label: msg('景观树木') },
  { key: 'decor_vendor', label: msg('小吃与摊位') },
  { key: 'decor_community', label: msg('小区设施') },
  { key: 'decor_fence', label: msg('围栏围墙') },
  { key: 'utilities', label: msg('Utilities') },
  { key: 'special', label: msg('Special') },
  { key: 'landmarks', label: msg('摩天楼与地标') },
  { key: 'panels', label: msg('Panels') },
] as const;

// Build menu items from tools
function buildMenuItems(): MenuItem[] {
  const items: MenuItem[] = [];

  // Tools category
  const toolsCategory: Tool[] = ['select', 'bulldoze', ...ROAD_TOOL_ORDER, ...COMMUNITY_ROAD_TOOL_ORDER, 'rail', 'hsr', 'subway'];
  toolsCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'tools',
      keywords: [info.name.toLowerCase(), tool, 'tool', 'infrastructure',
        ...(tool === 'hsr' ? ['高铁', '高铁轨道', '动车', 'hsr', 'high speed', 'rail'] : []),
        ...(COMMUNITY_ROAD_TOOL_ORDER.includes(tool as (typeof COMMUNITY_ROAD_TOOL_ORDER)[number])
          ? ['小区', '小区道路', '小区内部道路', 'community'] : [])],
    });
  });

  // Zones category (R/C/I)
  const zonesCategory: Tool[] = ['zone_residential', 'zone_commercial', 'zone_industrial'];
  zonesCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'zones',
      keywords: [info.name.toLowerCase(), tool, 'zone'],
    });
  });

  // Zoning category (de-zone and terraform tools)
  const zoningCategory: Tool[] = ['zone_dezone', 'zone_water', 'zone_land'];
  zoningCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    const keywords = [info.name.toLowerCase(), tool, 'zoning'];
    if (tool === 'zone_water') {
      keywords.push('water', 'terraform', 'lake', 'ocean');
    } else if (tool === 'zone_land') {
      keywords.push('land', 'terraform', 'grass', 'fill');
    } else {
      keywords.push('remove', 'clear');
    }
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'zoning',
      keywords,
    });
  });

  // Services
  const servicesCategory: Tool[] = ['police_station', 'fire_station', 'hospital', 'school', 'university'];
  servicesCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'services',
      keywords: [info.name.toLowerCase(), tool, 'service', 'building'],
    });
  });

  // Manually placeable growth buildings
  const growthCategories: { key: string; tools: Tool[]; keywords: string[] }[] = [
    { key: 'residential', tools: ['house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high'], keywords: ['house', 'home', 'residential', 'apartment', '住宅', '公寓'] },
    { key: 'commercial', tools: ['shop_small', 'shop_medium', 'office_low', 'office_high', 'mall'], keywords: ['shop', 'office', 'commercial', 'mall', '商店', '写字楼'] },
    { key: 'industrial', tools: ['factory_small', 'factory_medium', 'factory_large', 'warehouse'], keywords: ['factory', 'industrial', 'warehouse', '工厂', '仓库'] },
  ];
  growthCategories.forEach(({ key, tools, keywords }) => {
    tools.forEach(tool => {
      const info = TOOL_INFO[tool];
      items.push({
        id: tool,
        type: 'tool',
        tool,
        name: info.name,
        description: info.description,
        cost: info.cost,
        category: key,
        keywords: [info.name.toLowerCase(), tool, ...keywords],
      });
    });
  });

  // Services-2 sheet buildings
  const services2Categories: { key: string; tools: Tool[]; keywords: string[] }[] = [
    { key: 'research', tools: ['satellite_station', 'research_lab', 'data_center', 'future_city', 'high_tech_complex'], keywords: ['research', 'science', 'data', 'lab', '卫星', '科研', '数据中心', '科技'] },
    { key: 'military', tools: ['military_base', 'army_barracks', 'tank_factory', 'military_airport', 'shield_dome'], keywords: ['military', 'army', 'defense', '军事', '军营', '基地'] },
    { key: 'utilities', tools: ['nuclear_plant', 'recycling_center', 'logistics_center', 'sewage_treatment', 'water_treatment', 'water_recycling', 'green_energy_plant', 'desalination_plant'], keywords: ['utility', 'power', 'water', 'recycle', '核电', '回收', '净水', '能源'] },
    { key: 'industrial', tools: ['industrial_complex', 'chemical_plant', 'eco_factory', 'heavy_factory', 'construction_site', 'aircraft_hangar'], keywords: ['industrial', 'factory', 'chemical', '工业', '工厂', '化工', '机库'] },
    { key: 'special', tools: ['prison'], keywords: ['prison', 'jail', '监狱'] },
  ];
  services2Categories.forEach(({ key, tools, keywords }) => {
    tools.forEach(tool => {
      const info = TOOL_INFO[tool];
      items.push({
        id: tool,
        type: 'tool',
        tool,
        name: info.name,
        description: info.description,
        cost: info.cost,
        category: key,
        keywords: [info.name.toLowerCase(), tool, ...keywords],
      });
    });
  });

  // Parks (includes former recreation items)
  const parksCategory: Tool[] = ['tree', 'park', 'park_large', 'tennis', 'playground_small', 'playground_large', 'community_garden', 'pond_park', 'park_gate', 'greenhouse_garden', 'mini_golf_course', 'go_kart_track', 'amphitheater', 'roller_coaster_small', 'campground', 'cabin_house', 'mountain_lodge', 'mountain_trailhead'];
  parksCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'parks',
      keywords: [info.name.toLowerCase(), tool, 'park', 'green', 'nature', 'recreation', 'entertainment'],
    });
  });

  // Sports
  const sportsCategory: Tool[] = ['basketball_courts', 'soccer_field_small', 'baseball_field_small', 'football_field', 'baseball_stadium', 'swimming_pool', 'skate_park', 'bleachers_field'];
  sportsCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'sports',
      keywords: [info.name.toLowerCase(), tool, 'sports', 'recreation', 'field'],
    });
  });

  // Waterfront
  const waterfrontCategory: Tool[] = ['marina_docks_small', 'pier_large'];
  waterfrontCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'waterfront',
      keywords: [info.name.toLowerCase(), tool, 'water', 'waterfront', 'dock', 'pier', 'marina'],
    });
  });

  // Community
  const communityCategory: Tool[] = ['community_center', 'animal_pens_farm', 'office_building_small'];
  communityCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'community',
      keywords: [info.name.toLowerCase(), tool, 'community', 'building'],
    });
  });

  // 装饰元素（水景 / 街道家具 / 景观树木 / 摊位）
  const decorCategories: { key: string; category: DecorCategory; keywords: string[] }[] = [
    { key: 'decor_water', category: 'water', keywords: ['fountain', 'pond', 'water', 'decor', '喷泉', '水景', '池塘', '装饰'] },
    { key: 'decor_waterfront', category: 'waterfront', keywords: ['pier', 'dock', 'boardwalk', 'lighthouse', 'marina', 'boat', 'beach', 'waterfront', 'decor', '码头', '栈桥', '栈道', '灯塔', '沙滩', '帆船', '滨水', '装饰'] },
    { key: 'decor_street', category: 'street', keywords: ['bench', 'lamp', 'planter', 'decor', '长椅', '路灯', '花坛', '装饰'] },
    { key: 'decor_nature', category: 'nature', keywords: ['tree', 'flower', 'hedge', 'decor', '树', '花', '绿化', '装饰'] },
    { key: 'decor_vendor', category: 'vendor', keywords: ['food', 'kiosk', 'stall', 'decor', '小吃', '摊位', '售货亭', '餐车', '装饰'] },
    { key: 'decor_community', category: 'community', keywords: ['gate', 'community', 'security', 'parcel', 'locker', 'charging', 'fitness', 'playground', 'pavilion', 'garage', '小区', '大门', '门禁', '岗亭', '快递', '垃圾', '充电', '健身', '滑梯', '凉亭', '车库', '设施'] },
    { key: 'decor_fence', category: 'fence', keywords: ['fence', 'wall', 'hedge', 'hoarding', 'railing', 'balustrade', 'enclosure', '围栏', '围墙', '栅栏', '篱笆', '护栏', '围挡', '墙', '围合', '装饰'] },
  ];
  decorCategories.forEach(({ key, category, keywords }) => {
    getDecorToolsByCategory(category).forEach(tool => {
      const info = TOOL_INFO[tool];
      items.push({
        id: tool,
        type: 'tool',
        tool,
        name: info.name,
        description: info.description,
        cost: info.cost,
        category: key,
        keywords: [info.name.toLowerCase(), tool, ...keywords],
      });
    });
  });

  // Utilities
  const utilitiesCategory: Tool[] = ['power_plant', 'water_tower'];
  utilitiesCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'utilities',
      keywords: [info.name.toLowerCase(), tool, 'utility', 'power', 'water', 'infrastructure'],
    });
  });

  // Special
  const specialCategory: Tool[] = ['stadium', 'museum', 'airport', 'space_program', 'city_hall', 'amusement_park'];
  specialCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'special',
      keywords: [info.name.toLowerCase(), tool, 'special', 'landmark', 'attraction'],
    });
  });

  // 特色建筑的分类与桌面和移动建造栏保持一致。
  LANDMARK_TOOL_TYPES.forEach((tool) => {
    const info = TOOL_INFO[tool];
    const category = getLandmarkCategory(tool);
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category,
      keywords: [tool,
        ...(category === 'landmarks'
          ? ['landmark', 'skyscraper', 'tower', '摩天楼', '摩天大楼', '地标', '高楼']
          : category === 'parking'
            ? ['parking', '停车场', '停车', '车位', '车库', 'garage', 'car park']
            : category === 'transit'
              ? ['transit', '交通', '公交', '公交站', 'bus', 'bus stop', '公共交通', '站牌']
              : category === 'agriculture' ? AGRICULTURE_KEYWORDS : []),
        ...(tool === 'grand_rail_terminal' ? ['高铁', '高铁站', '火车总站', 'high speed', 'hsr', 'railway', 'station', 'transit'] : []),
        ...(tool === 'bus_terminal' ? ['公交', '公交总站', '巴士', 'bus', 'depot', 'transit'] : []),
        ...(tool === 'container_port' ? ['港口', '集装箱', '货运', 'port', 'container', 'cargo', 'ship'] : [])],
    });
  });

  // 公共交通（不在特色建筑目录里的普速火车站 / 地铁站）
  const transitLegacyCategory: Tool[] = ['rail_station', 'subway_station'];
  transitLegacyCategory.forEach(tool => {
    const info = TOOL_INFO[tool];
    items.push({
      id: tool,
      type: 'tool',
      tool,
      name: info.name,
      description: info.description,
      cost: info.cost,
      category: 'transit',
      keywords: [info.name.toLowerCase(), tool, 'transit', '交通', '公共交通', '车站', '火车站', '铁路', '地铁', '地铁站', 'station', 'rail', 'subway', 'metro'],
    });
  });

  // Panels
  const panels: { panel: 'budget' | 'statistics' | 'advisors' | 'settings'; name: string; description: string; keywords: string[] }[] = [
    { panel: 'budget', name: '预算', description: '管理城市财政与各项拨款', keywords: ['budget', 'money', 'finance', 'tax', 'funding', '预算', '财政'] },
    { panel: 'statistics', name: '统计', description: '查看城市统计与图表', keywords: ['statistics', 'stats', 'charts', 'data', 'info', '统计', '图表'] },
    { panel: 'advisors', name: '顾问', description: '听取城市顾问的建议', keywords: ['advisors', 'advice', 'help', 'tips', '顾问', '建议'] },
    { panel: 'settings', name: '设置', description: '游戏设置与偏好', keywords: ['settings', 'options', 'preferences', 'config', '设置'] },
  ];

  panels.forEach(({ panel, name, description, keywords }) => {
    items.push({
      id: `panel-${panel}`,
      type: 'panel',
      panel,
      name,
      description,
      category: 'panels',
      keywords,
    });
  });

  return items;
}

const ALL_MENU_ITEMS = buildMenuItems();

export function CommandMenu() {
  const { isMobileDevice } = useMobile();
  const { state, setTool, setActivePanel } = useGame();
  const { stats } = state;
  const m = useMessages();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  
  // Handler to update search and reset selection
  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setSelectedIndex(0);
  }, []);
  
  // Handler for dialog open state changes
  const handleOpenChange = useCallback((newOpen: boolean) => {
    setOpen(newOpen);
    if (newOpen) {
      setSearch('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, []);

  // Register global callback to open the menu
  useEffect(() => {
    openCommandMenuCallback = () => handleOpenChange(true);
    return () => {
      openCommandMenuCallback = null;
    };
  }, [handleOpenChange]);

  // Filter items based on search
  const filteredItems = useMemo(() => {
    if (!search.trim()) return ALL_MENU_ITEMS;

    const searchLower = search.toLowerCase().trim();
    return ALL_MENU_ITEMS.filter(item => {
      // Check name (decode translation for search)
      const name = String(m(item.name as Parameters<typeof m>[0]));
      if (name.toLowerCase().includes(searchLower)) return true;
      // Check description (decode translation for search)
      const description = String(m(item.description as Parameters<typeof m>[0]));
      if (description.toLowerCase().includes(searchLower)) return true;
      // Check keywords
      if (item.keywords.some(kw => kw.includes(searchLower))) return true;
      // Check category
      if (item.category.includes(searchLower)) return true;
      return false;
    });
  }, [search, m]);

  // Group filtered items by category
  const groupedItems = useMemo(() => {
    const groups: Record<string, MenuItem[]> = {};
    filteredItems.forEach(item => {
      if (!groups[item.category]) {
        groups[item.category] = [];
      }
      groups[item.category].push(item);
    });
    return groups;
  }, [filteredItems]);

  // Flat list for keyboard navigation
  const flatItems = useMemo(() => {
    const result: MenuItem[] = [];
    MENU_CATEGORIES.forEach(cat => {
      if (groupedItems[cat.key]) {
        result.push(...groupedItems[cat.key]);
      }
    });
    return result;
  }, [groupedItems]);

  // Handle keyboard shortcut to open
  useEffect(() => {
    // Don't register on mobile
    if (isMobileDevice) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+K or Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileDevice]);

  // Handle item selection
  const handleSelect = useCallback((item: MenuItem) => {
    if (item.type === 'tool' && item.tool) {
      setTool(item.tool);
    } else if (item.type === 'panel' && item.panel) {
      setActivePanel(state.activePanel === item.panel ? 'none' : item.panel);
    }
    setOpen(false);
  }, [setTool, setActivePanel, state.activePanel]);

  // Scroll selected item into view
  useEffect(() => {
    if (!listRef.current || flatItems.length === 0) return;
    
    const selectedElement = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
    if (selectedElement) {
      selectedElement.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, flatItems.length]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % flatItems.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + flatItems.length) % flatItems.length);
        break;
      case 'Enter':
        e.preventDefault();
        if (flatItems[selectedIndex]) {
          handleSelect(flatItems[selectedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        break;
    }
  }, [flatItems, selectedIndex, handleSelect]);

  // Don't render on mobile
  if (isMobileDevice) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent 
        className="p-0 gap-0 max-w-lg overflow-hidden bg-sidebar border-sidebar-border shadow-2xl"
        onKeyDown={handleKeyDown}
      >
        <VisuallyHidden.Root>
          <DialogTitle>指令菜单</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Search input */}
        <div className="flex items-center border-b border-sidebar-border px-3">
          <svg 
            className="w-4 h-4 text-muted-foreground shrink-0" 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <Input
            ref={inputRef}
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="搜索工具、建筑或面板……"
            className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 bg-transparent h-12 text-sm"
          />
          <kbd className="hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border border-sidebar-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Results list */}
        <ScrollArea className="max-h-[360px]">
          <div ref={listRef} className="p-2">
            {flatItems.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                没有找到结果
              </div>
            ) : (
              MENU_CATEGORIES.map(category => {
                const items = groupedItems[category.key];
                if (!items || items.length === 0) return null;

                return (
                  <div key={category.key} className="mb-2">
                    <div className="px-2 py-1.5 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                      {m(category.label as Parameters<typeof m>[0])}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {items.map((item) => {
                        const globalIndex = flatItems.indexOf(item);
                        const isSelected = globalIndex === selectedIndex;
                        const canAfford = item.cost === undefined || item.cost === 0 || stats.money >= item.cost;

                        return (
                          <button
                            key={item.id}
                            data-index={globalIndex}
                            onClick={() => handleSelect(item)}
                            disabled={!canAfford}
                            className={cn(
                              'flex items-center justify-between gap-2 px-3 py-2 rounded-sm text-sm transition-colors text-left w-full',
                              isSelected 
                                ? 'bg-primary text-primary-foreground' 
                                : 'hover:bg-muted/60',
                              !canAfford && 'opacity-50 cursor-not-allowed'
                            )}
                          >
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <span className="font-medium truncate">{m(item.name as Parameters<typeof m>[0])}</span>
                              <span className={cn(
                                'text-xs truncate',
                                isSelected ? 'text-primary-foreground/70' : 'text-muted-foreground'
                              )}>
                                {m(item.description as Parameters<typeof m>[0])}
                              </span>
                            </div>
                            {item.cost !== undefined && item.cost > 0 && (
                              <span className={cn(
                                'text-xs shrink-0',
                                isSelected ? 'text-primary-foreground/70' : 'text-muted-foreground'
                              )}>
                                ${item.cost.toLocaleString()}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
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
