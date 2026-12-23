'use client';

import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { msg, useMessages } from 'gt-next';
import { useGame } from '@/context/GameContext';
import { Tool, TOOL_INFO } from '@/types/game';
import { SpritePack } from '@/lib/renderConfig';
import { BuildingThumb } from '@/components/game/BuildingThumb';
import { ROAD_TOOL_ORDER } from '@/lib/roadTypes';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';

// Translatable category labels
const CATEGORY_LABELS: Record<string, unknown> = {
  TOOLS: msg('Tools'),
  ZONES: msg('Zones'),
  tools: msg('Tools'),
  zones: msg('Zones'),
  zoning: msg('Zoning'),
  expandCity: msg('Expand City'),
  services: msg('Services'),
  residential: msg('住宅'),
  commercial: msg('商业'),
  industrial: msg('工业'),
  research: msg('科研'),
  military: msg('军事'),
  buildings: msg('建筑'),
  searchBuildings: msg('搜索建筑…'),
  parks: msg('Parks'),
  sports: msg('Sports'),
  waterfront: msg('Waterfront'),
  community: msg('Community'),
  utilities: msg('Utilities'),
  special: msg('Special'),
  decorWater: msg('水景喷泉'),
  decorStreet: msg('街道家具'),
  decorNature: msg('景观树木'),
  decorVendor: msg('小吃与摊位'),
};

// UI labels for translation
const UI_LABELS = {
  budget: msg('Budget'),
  statistics: msg('Statistics'),
  advisors: msg('Advisors'),
  settings: msg('Settings'),
};
import {
  BudgetIcon,
  ChartIcon,
  AdvisorIcon,
  SettingsIcon,
} from '@/components/ui/Icons';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { openCommandMenu } from '@/components/ui/CommandMenu';
import { TOOL_HOTKEYS } from '@/components/game/keyboardShortcuts';
import { openShortcutsHelp } from '@/components/game/ShortcutsHelp';
import { Users, Keyboard, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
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

// Hover Submenu Component for collapsible tool categories
// Implements triangle-rule safe zone for forgiving cursor navigation
const HoverSubmenu = React.memo(function HoverSubmenu({
  label,
  tools,
  selectedTool,
  money,
  pack,
  onSelectTool,
  forceOpenUpward = false,
}: {
  label: unknown; // Message object from msg() for translation
  tools: Tool[];
  selectedTool: Tool;
  money: number;
  pack: SpritePack;
  onSelectTool: (tool: Tool) => void;
  forceOpenUpward?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0, buttonHeight: 0, openUpward: false });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const submenuRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastMousePos = useRef<{ x: number; y: number } | null>(null);
  const m = useMessages();
  
  const hasSelectedTool = tools.includes(selectedTool);
  const SUBMENU_GAP = 12; // Gap between sidebar and submenu
  const SUBMENU_MAX_HEIGHT = 360; // Approximate max height of submenu
  
  const clearCloseTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);
  
  const handleMouseEnter = useCallback(() => {
    clearCloseTimeout();
    // Calculate position based on button location
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      
      // Check if opening downward would overflow the screen
      const spaceBelow = viewportHeight - rect.top;
      const openUpward = forceOpenUpward || (spaceBelow < SUBMENU_MAX_HEIGHT && rect.top > SUBMENU_MAX_HEIGHT);
      
      setMenuPosition({
        top: openUpward ? rect.bottom : rect.top,
        left: rect.right + SUBMENU_GAP,
        buttonHeight: rect.height,
        openUpward,
      });
    }
    setIsOpen(true);
  }, [clearCloseTimeout, forceOpenUpward]);
  
  // Triangle rule: Check if cursor is moving toward the submenu
  const isMovingTowardSubmenu = useCallback((e: React.MouseEvent) => {
    if (!lastMousePos.current || !submenuRef.current) return false;
    
    const submenuRect = submenuRef.current.getBoundingClientRect();
    const currentX = e.clientX;
    const currentY = e.clientY;
    const lastX = lastMousePos.current.x;
    const lastY = lastMousePos.current.y;
    
    // Check if moving rightward (toward submenu)
    const movingRight = currentX > lastX;
    
    // Check if cursor is within vertical bounds of submenu (with generous padding)
    const padding = 50;
    const withinVerticalBounds = 
      currentY >= submenuRect.top - padding && 
      currentY <= submenuRect.bottom + padding;
    
    return movingRight && withinVerticalBounds;
  }, []);
  
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    lastMousePos.current = { x: e.clientX, y: e.clientY };
  }, []);
  
  const handleMouseLeave = useCallback((e: React.MouseEvent) => {
    // If moving toward submenu, use a longer delay
    const delay = isMovingTowardSubmenu(e) ? 300 : 100;
    
    clearCloseTimeout();
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, delay);
  }, [clearCloseTimeout, isMovingTowardSubmenu]);
  
  const handleSubmenuEnter = useCallback(() => {
    clearCloseTimeout();
  }, [clearCloseTimeout]);
  
  const handleSubmenuLeave = useCallback(() => {
    clearCloseTimeout();
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 100);
  }, [clearCloseTimeout]);
  
  // Clean up timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);
  
  return (
    <div 
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* Category Header Button */}
      <Button
        ref={buttonRef}
        variant={hasSelectedTool ? 'default' : 'ghost'}
        className={`w-full justify-between gap-2 px-3 py-2.5 h-auto text-sm group transition-all duration-200 ${
          hasSelectedTool ? 'bg-primary text-primary-foreground' : ''
        } ${isOpen ? 'bg-muted/80' : ''}`}
      >
        <span className="font-medium">{m(label as Parameters<typeof m>[0])}</span>
        <svg 
          className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </Button>
      
      {/* Invisible bridge/safe-zone between button and submenu for triangle rule */}
      {isOpen && (
        <div
          className="fixed"
          style={{
            top: `${menuPosition.top}px`,
            left: `${menuPosition.left - SUBMENU_GAP}px`,
            width: `${SUBMENU_GAP + 8}px`, // Overlap slightly with submenu
            height: `${Math.max(menuPosition.buttonHeight, 200)}px`, // Tall enough to cover path
            zIndex: 9998,
          }}
          onMouseEnter={handleSubmenuEnter}
          onMouseLeave={handleSubmenuLeave}
        />
      )}
      
      {/* Flyout Submenu - uses fixed positioning to escape all parent containers */}
      {isOpen && (
        <div 
          ref={submenuRef}
          className="fixed w-64 bg-sidebar backdrop-blur-sm border border-sidebar-border rounded-md shadow-xl overflow-hidden animate-submenu-in"
          style={{ 
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(96, 165, 250, 0.1)',
            zIndex: 9999,
            ...(menuPosition.openUpward 
              ? { bottom: `${window.innerHeight - menuPosition.top}px` }
              : { top: `${menuPosition.top}px` }),
            left: `${menuPosition.left}px`,
          }}
          onMouseEnter={handleSubmenuEnter}
          onMouseLeave={handleSubmenuLeave}
        >
          <div className="px-3 py-2 border-b border-sidebar-border/50 bg-muted/30">
            <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
              {m(label as Parameters<typeof m>[0])} · {tools.length}
            </span>
          </div>
          <div className="p-1.5 flex flex-col gap-0.5 max-h-[60vh] overflow-y-auto">
            {tools.map(tool => {
              const info = TOOL_INFO[tool];
              if (!info) return null;
              const isSelected = selectedTool === tool;
              const canAfford = money >= info.cost;
              
              return (
                <Button
                  key={tool}
                  onClick={() => onSelectTool(tool)}
                  disabled={!canAfford && info.cost > 0}
                  variant={isSelected ? 'default' : 'ghost'}
                  className={`w-full justify-start gap-2 px-3 py-2 h-auto text-sm transition-all duration-150 ${
                    isSelected ? 'bg-primary text-primary-foreground shadow-sm' : 'hover:bg-muted/60'
                  }`}
                  title={`${m(info.description)} - 费用：$${info.cost.toLocaleString()}`}
                >
                  <BuildingThumb tool={tool} pack={pack} size={32} />
                  <span className="flex-1 text-left truncate">{m(info.name)}</span>
                  <span className={`text-xs ${isSelected ? 'opacity-80' : 'opacity-50'}`}>${info.cost.toLocaleString()}</span>
                </Button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});

// Action Submenu Component for executing actions (like expand/shrink city)
const ActionSubmenu = React.memo(function ActionSubmenu({
  label,
  actions,
}: {
  label: unknown;
  actions: { key: string; name: unknown; description: string; onClick: () => void }[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0, buttonHeight: 0, openUpward: false });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const submenuRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastMousePos = useRef<{ x: number; y: number } | null>(null);
  const m = useMessages();
  
  const SUBMENU_GAP = 12;
  const SUBMENU_MAX_HEIGHT = 360;
  
  const clearCloseTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);
  
  const handleMouseEnter = useCallback(() => {
    clearCloseTimeout();
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - rect.top;
      const openUpward = spaceBelow < SUBMENU_MAX_HEIGHT && rect.top > SUBMENU_MAX_HEIGHT;
      
      setMenuPosition({
        top: openUpward ? rect.bottom : rect.top,
        left: rect.right + SUBMENU_GAP,
        buttonHeight: rect.height,
        openUpward,
      });
    }
    setIsOpen(true);
  }, [clearCloseTimeout]);
  
  const isMovingTowardSubmenu = useCallback((e: React.MouseEvent) => {
    if (!lastMousePos.current || !submenuRef.current) return false;
    
    const submenuRect = submenuRef.current.getBoundingClientRect();
    const currentX = e.clientX;
    const currentY = e.clientY;
    const lastX = lastMousePos.current.x;
    
    const movingRight = currentX > lastX;
    const padding = 50;
    const withinVerticalBounds = 
      currentY >= submenuRect.top - padding && 
      currentY <= submenuRect.bottom + padding;
    
    return movingRight && withinVerticalBounds;
  }, []);
  
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    lastMousePos.current = { x: e.clientX, y: e.clientY };
  }, []);
  
  const handleMouseLeave = useCallback((e: React.MouseEvent) => {
    const delay = isMovingTowardSubmenu(e) ? 300 : 100;
    clearCloseTimeout();
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, delay);
  }, [clearCloseTimeout, isMovingTowardSubmenu]);
  
  const handleSubmenuEnter = useCallback(() => {
    clearCloseTimeout();
  }, [clearCloseTimeout]);
  
  const handleSubmenuLeave = useCallback(() => {
    clearCloseTimeout();
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 100);
  }, [clearCloseTimeout]);
  
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);
  
  return (
    <div 
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <Button
        ref={buttonRef}
        variant="ghost"
        className={`w-full justify-between gap-2 px-3 py-2.5 h-auto text-sm group transition-all duration-200 ${isOpen ? 'bg-muted/80' : ''}`}
      >
        <span className="font-medium">{m(label as Parameters<typeof m>[0])}</span>
        <svg 
          className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </Button>
      
      {isOpen && (
        <div
          className="fixed"
          style={{
            top: `${menuPosition.top}px`,
            left: `${menuPosition.left - SUBMENU_GAP}px`,
            width: `${SUBMENU_GAP + 8}px`,
            height: `${Math.max(menuPosition.buttonHeight, 200)}px`,
            zIndex: 9998,
          }}
          onMouseEnter={handleSubmenuEnter}
          onMouseLeave={handleSubmenuLeave}
        />
      )}
      
      {isOpen && (
        <div 
          ref={submenuRef}
          className="fixed w-64 bg-sidebar backdrop-blur-sm border border-sidebar-border rounded-md shadow-xl overflow-hidden animate-submenu-in"
          style={{ 
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(96, 165, 250, 0.1)',
            zIndex: 9999,
            ...(menuPosition.openUpward 
              ? { bottom: `${window.innerHeight - menuPosition.top}px` }
              : { top: `${menuPosition.top}px` }),
            left: `${menuPosition.left}px`,
          }}
          onMouseEnter={handleSubmenuEnter}
          onMouseLeave={handleSubmenuLeave}
        >
          <div className="px-3 py-2 border-b border-sidebar-border/50 bg-muted/30">
            <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">{m(label as Parameters<typeof m>[0])}</span>
          </div>
          <div className="p-1.5 flex flex-col gap-0.5 max-h-48 overflow-y-auto">
            {actions.map(action => (
              <Button
                key={action.key}
                onClick={action.onClick}
                variant="ghost"
                className="w-full justify-start gap-2 px-3 py-2 h-auto text-sm transition-all duration-150 hover:bg-muted/60"
                title={action.description}
              >
                <span className="flex-1 text-left truncate">{m(action.name as Parameters<typeof m>[0])}</span>
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});

// Exit confirmation dialog component
function ExitDialog({ 
  open, 
  onOpenChange, 
  onSaveAndExit, 
  onExitWithoutSaving 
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
  const { state, setTool, setActivePanel, saveCity, expandCity, shrinkCity, currentSpritePack } = useGame();
  const { selectedTool, stats, activePanel } = state;
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [toolSearch, setToolSearch] = useState('');
  const multiplayer = useMultiplayerOptional();
  const hasShownShareModalRef = useRef(false);
  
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
  
  // Direct tool categories (shown inline)
  const directCategories = useMemo(() => ({
    'TOOLS': ['select', 'bulldoze', ...ROAD_TOOL_ORDER, 'rail', 'subway'] as Tool[],
    'ZONES': ['zone_residential', 'zone_commercial', 'zone_industrial'] as Tool[],
  }), []);
  
  // Zoning submenu (shown under ZONES section, before BUILDINGS)
  const zoningSubmenu = useMemo(() => ({
    key: 'zoning',
    label: CATEGORY_LABELS.zoning,
    tools: ['zone_dezone', 'zone_water', 'zone_land'] as Tool[]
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
  
  // Submenu categories (hover to expand) - includes all new assets from main
  const submenuCategories = useMemo(() => [
    {
      key: 'residential',
      label: CATEGORY_LABELS.residential,
      tools: ['house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high'] as Tool[]
    },
    {
      key: 'commercial',
      label: CATEGORY_LABELS.commercial,
      tools: ['shop_small', 'shop_medium', 'office_low', 'office_high', 'mall'] as Tool[]
    },
    {
      key: 'industrial',
      label: CATEGORY_LABELS.industrial,
      tools: ['factory_small', 'factory_medium', 'factory_large', 'warehouse', 'industrial_complex', 'chemical_plant', 'eco_factory', 'heavy_factory', 'construction_site', 'aircraft_hangar'] as Tool[]
    },
    {
      key: 'research',
      label: CATEGORY_LABELS.research,
      tools: ['satellite_station', 'research_lab', 'data_center', 'future_city', 'high_tech_complex'] as Tool[]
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
      key: 'parks', 
      label: CATEGORY_LABELS.parks, 
      tools: ['tree', 'park', 'park_large', 'tennis', 'playground_small', 'playground_large', 'community_garden', 'pond_park', 'park_gate', 'greenhouse_garden', 'mini_golf_course', 'go_kart_track', 'amphitheater', 'roller_coaster_small', 'campground', 'cabin_house', 'mountain_lodge', 'mountain_trailhead'] as Tool[]
    },
    { 
      key: 'sports', 
      label: CATEGORY_LABELS.sports, 
      tools: ['basketball_courts', 'soccer_field_small', 'baseball_field_small', 'football_field', 'baseball_stadium', 'swimming_pool', 'skate_park', 'bleachers_field'] as Tool[]
    },
    { 
      key: 'waterfront', 
      label: CATEGORY_LABELS.waterfront, 
      tools: ['marina_docks_small', 'pier_large'] as Tool[]
    },
    { 
      key: 'community', 
      label: CATEGORY_LABELS.community, 
      tools: ['community_center', 'animal_pens_farm', 'office_building_small'] as Tool[]
    },
    // 可放置装饰元素（复用 coaster 精灵素材）
    {
      key: 'decor_water',
      label: CATEGORY_LABELS.decorWater,
      tools: getDecorToolsByCategory('water') as Tool[],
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
      key: 'utilities', 
      label: CATEGORY_LABELS.utilities, 
      tools: ['power_plant', 'water_tower', 'subway_station', 'rail_station', 'nuclear_plant', 'recycling_center', 'logistics_center', 'sewage_treatment', 'water_treatment', 'water_recycling', 'green_energy_plant', 'desalination_plant'] as Tool[],
      forceOpenUpward: true
    },
    { 
      key: 'special', 
      label: CATEGORY_LABELS.special, 
      tools: ['stadium', 'museum', 'airport', 'space_program', 'city_hall', 'amusement_park', 'prison'] as Tool[],
      forceOpenUpward: true
    },
  ], []);

  // Filter building categories by name / description / category label.
  const filteredSubmenuCategories = useMemo(() => {
    const query = toolSearch.trim().toLowerCase();
    if (!query) return submenuCategories;

    return submenuCategories
      .map(category => {
        const categoryMatch = String(m(category.label as Parameters<typeof m>[0])).toLowerCase().includes(query);
        const tools = categoryMatch ? category.tools : category.tools.filter(tool => {
          const info = TOOL_INFO[tool];
          if (!info) return false;
          return tool.toLowerCase().includes(query) ||
            String(m(info.name)).toLowerCase().includes(query) ||
            String(m(info.description)).toLowerCase().includes(query);
        });
        return { ...category, tools };
      })
      .filter(category => category.tools.length > 0);
  }, [submenuCategories, toolSearch, m]);

  const panelButtons = [
    { panel: 'budget' as const, icon: <BudgetIcon size={16} />, labelKey: 'budget' as const },
    { panel: 'statistics' as const, icon: <ChartIcon size={16} />, labelKey: 'statistics' as const },
    { panel: 'advisors' as const, icon: <AdvisorIcon size={16} />, labelKey: 'advisors' as const },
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
          <div className="flex shrink-0 items-center gap-0.5">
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
              {/* Expand City submenu - appears after TOOLS category */}
              {category === 'TOOLS' && (
                <ActionSubmenu
                  key="expandCity"
                  label={CATEGORY_LABELS.expandCity}
                  actions={expandCityActions}
                />
              )}
              {/* Zoning submenu - appears after ZONES category */}
              {category === 'ZONES' && (
                <HoverSubmenu
                  key={zoningSubmenu.key}
                  label={zoningSubmenu.label}
                  tools={zoningSubmenu.tools}
                  selectedTool={selectedTool}
                  money={stats.money}
                  pack={currentSpritePack}
                  onSelectTool={setTool}
                />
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
            type="search"
            value={toolSearch}
            onChange={(event) => setToolSearch(event.target.value)}
            placeholder={String(m(CATEGORY_LABELS.searchBuildings as Parameters<typeof m>[0]))}
            className="h-8 w-full rounded-md border border-sidebar-border bg-muted/30 px-2 text-xs text-sidebar-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
          />
        </div>
        
        {/* Submenu categories */}
        <div className="px-2 flex flex-col gap-0.5">
          {filteredSubmenuCategories.map(({ key, label, tools, forceOpenUpward }) => (
            <HoverSubmenu
              key={key}
              label={label}
              tools={tools}
              selectedTool={selectedTool}
              money={stats.money}
              pack={currentSpritePack}
              onSelectTool={setTool}
              forceOpenUpward={forceOpenUpward}
            />
          ))}
          {filteredSubmenuCategories.length === 0 && (
            <div className="px-3 py-4 text-center text-xs text-muted-foreground">没有匹配的建筑</div>
          )}
        </div>
      </ScrollArea>
      
      <div className="border-t border-sidebar-border p-2">
        <div className="grid grid-cols-4 gap-1">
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
