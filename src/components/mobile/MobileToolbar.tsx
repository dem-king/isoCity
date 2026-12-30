'use client';

import React, { useState } from 'react';
import { msg, useMessages } from 'gt-next';
import { useGame } from '@/context/GameContext';
import { Tool, TOOL_INFO } from '@/types/game';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BuildingThumb } from '@/components/game/BuildingThumb';
import { StylePicker } from '@/components/game/StylePicker';
import { ROAD_TOOL_ORDER } from '@/lib/roadTypes';
import type { OverlayMode } from '@/components/game/types';
import { getDecorToolsByCategory } from '@/games/isocity/types/decorations';
import { getLandmarkToolsByCategory } from '@/games/isocity/types/landmarks';
import {
  CloseIcon,
  RoadIcon,
  RailIcon,
  SubwayIcon,
  TreeIcon,
  PowerIcon,
  WaterIcon,
  BudgetIcon,
  ChartIcon,
  AdvisorIcon,
  TrophyIcon,
  SettingsIcon,
  FireIcon,
  HealthIcon,
  EducationIcon,
  SafetyIcon,
} from '@/components/ui/Icons';

// Tool category icons
const CategoryIcons: Record<string, React.ReactNode> = {
  'TOOLS': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  ),
  'ZONES': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
    </svg>
  ),
  'ZONING': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 4l16 16M20 4L4 20" />
      <circle cx="12" cy="12" r="8" />
    </svg>
  ),
  'SERVICES': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 21h18" />
      <path d="M5 21V7l8-4v18" />
      <path d="M19 21V11l-6-4" />
      <path d="M9 9v.01" />
      <path d="M9 12v.01" />
      <path d="M9 15v.01" />
      <path d="M9 18v.01" />
    </svg>
  ),
  'PARKING': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M9 17V7h3.4a3 3 0 0 1 0 6H9" />
    </svg>
  ),
  'PARKS': <TreeIcon size={20} />,
  'RESIDENTIAL': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 11l9-8 9 8" />
      <path d="M5 10v10h14V10" />
      <rect x="9" y="14" width="6" height="6" />
    </svg>
  ),
  'COMMERCIAL': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 9h18l-1.5-5h-15L3 9z" />
      <path d="M5 9v11h14V9" />
      <path d="M9 20v-6h6v6" />
    </svg>
  ),
  'INDUSTRIAL': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 20V9l6 4V9l6 4V4h6v16H3z" />
      <path d="M7 20v-4M12 20v-4M17 20v-4" />
    </svg>
  ),
  'SPORTS': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v12M6 12h12" />
    </svg>
  ),
  'WATERFRONT': <WaterIcon size={20} />,
  'COMMUNITY': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  'UTILITIES': <PowerIcon size={20} />,
  'SPECIAL': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  ),
  'LANDMARKS': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 21h18" />
      <path d="M5 21V7l5-4v18" />
      <path d="M10 21V3l6 4v14" />
      <path d="M16 21V11h3v10" />
      <path d="M7.5 9h.01M7.5 12h.01M7.5 15h.01M12.5 9h.01M12.5 12h.01M12.5 15h.01" />
    </svg>
  ),
  'DECOR_WATER': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 2s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z" />
      <path d="M9 15a3 3 0 003 3" />
    </svg>
  ),
  'DECOR_WATERFRONT': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M2 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0 2 1.5 2 1.5" />
      <path d="M4 13h16" />
      <path d="M6 13V8M18 13V8" />
      <path d="M10 13V6h4v7" />
    </svg>
  ),
  'DECOR_STREET': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 19h16" />
      <path d="M6 19v-6h12v6" />
      <path d="M6 13V9a2 2 0 012-2h8a2 2 0 012 2v4" />
    </svg>
  ),
  'DECOR_NATURE': <TreeIcon size={20} />,
  'DECOR_VENDOR': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 10h18l-2-5H5l-2 5z" />
      <path d="M5 10v9h14v-9" />
      <path d="M9 19v-5h6v5" />
    </svg>
  ),
  'DECOR_FENCE': (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 21V5l2-2 2 2v16" />
      <path d="M15 21V5l2-2 2 2v16" />
      <path d="M3 9h18" />
      <path d="M3 15h18" />
    </svg>
  ),
};

// Tool icons for quick access (Partial because not all tools need custom icons)
const QuickToolIcons: Partial<Record<Tool, React.ReactNode>> = {
  select: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M4 4l16 8-8 3-3 8z" />
    </svg>
  ),
  bulldoze: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18M6 6v14a2 2 0 002 2h8a2 2 0 002-2V6M9 6V4a2 2 0 012-2h2a2 2 0 012 2v2" />
    </svg>
  ),
  road: <RoadIcon size={20} />,
  rail: <RailIcon size={20} />,
  subway: <SubwayIcon size={20} />,
  tree: <TreeIcon size={20} />,
  zone_residential: (
    <div className="w-5 h-5 rounded-sm bg-green-500 flex items-center justify-center text-[10px] font-bold text-white">R</div>
  ),
  zone_commercial: (
    <div className="w-5 h-5 rounded-sm bg-blue-500 flex items-center justify-center text-[10px] font-bold text-white">C</div>
  ),
  zone_industrial: (
    <div className="w-5 h-5 rounded-sm bg-amber-500 flex items-center justify-center text-[10px] font-bold text-white">I</div>
  ),
  zone_dezone: (
    <div className="w-5 h-5 rounded-sm bg-gray-500 flex items-center justify-center text-[10px] font-bold text-white">X</div>
  ),
  zone_water: (
    <div className="w-5 h-5 rounded-sm bg-cyan-500 flex items-center justify-center text-[10px] font-bold text-white">~</div>
  ),
  zone_land: (
    <div className="w-5 h-5 rounded-sm bg-emerald-600 flex items-center justify-center text-[10px] font-bold text-white">▲</div>
  ),
  police_station: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 1l9 4v6c0 5.5-3.8 10.7-9 12-5.2-1.3-9-6.5-9-12V5l9-4z" />
    </svg>
  ),
  fire_station: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2c-1.5 4-1.5 6 0 8 1.5-2 1.5-4 0-8zM8 10c-2 4-2 6 0 10 2-4 2-6 0-10zM16 10c-2 4-2 6 0 10 2-4 2-6 0-10z" />
    </svg>
  ),
  hospital: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  ),
  school: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  ),
  university: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M2 20h20" />
      <path d="M5 20V8l7-4 7 4v12" />
      <path d="M9 20v-4h6v4" />
    </svg>
  ),
  park: <TreeIcon size={20} />,
  park_large: <TreeIcon size={20} />,
  tennis: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M4.5 4.5c5 5 10 5 15 0" />
      <path d="M4.5 19.5c5-5 10-5 15 0" />
    </svg>
  ),
  power_plant: <PowerIcon size={20} />,
  water_tower: <WaterIcon size={20} />,
  subway_station: <SubwayIcon size={20} />,
  stadium: <TrophyIcon size={20} />,
  museum: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M2 20h20" />
      <path d="M4 20v-6h4v6" />
      <path d="M10 20v-6h4v6" />
      <path d="M16 20v-6h4v6" />
      <path d="M2 14h20" />
      <path d="M12 3l10 7H2l10-7z" />
    </svg>
  ),
  airport: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
    </svg>
  ),
  space_program: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2L4 5v6.5c0 6 5.5 10.5 8 11.5 2.5-1 8-5.5 8-11.5V5l-8-3z" />
    </svg>
  ),
  city_hall: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M2 20h20" />
      <path d="M4 20v-8l8-8 8 8v8" />
      <rect x="9" y="14" width="6" height="6" />
    </svg>
  ),
  amusement_park: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2v20" />
      <path d="M2 12h20" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
};

// Category labels for translation
const CATEGORY_LABELS: Record<string, unknown> = {
  'TOOLS': msg('Tools'),
  'ZONES': msg('Zones'),
  'EXPAND_CITY': msg('Expand City'),
  'ZONING': msg('Zoning'),
  'UTILITIES': msg('Utilities'),
  'SERVICES': msg('Services'),
  'RESIDENTIAL': msg('住宅'),
  'COMMERCIAL': msg('商业'),
  'INDUSTRIAL': msg('工业'),
  'AGRICULTURE': msg('农田与牧场'),
  'RESEARCH': msg('科研'),
  'MILITARY': msg('军事'),
  'PARKING': msg('停车场'),
  'TRANSIT': msg('公共交通'),
  'PARKS': msg('Parks'),
  'SPORTS': msg('Sports'),
  'WATERFRONT': msg('Waterfront'),
  'COMMUNITY': msg('Community'),
  'SPECIAL': msg('Special'),
  'LANDMARKS': msg('摩天楼与地标'),
  'DECOR_WATER': msg('水景喷泉'),
  'DECOR_WATERFRONT': msg('滨水设施'),
  'DECOR_STREET': msg('街道家具'),
  'DECOR_NATURE': msg('景观树木'),
  'DECOR_VENDOR': msg('小吃与摊位'),
  'DECOR_COMMUNITY': msg('小区设施'),
  'DECOR_FENCE': msg('围栏围墙'),
};

// UI labels for translation
const UI_LABELS = {
  viewOverlays: msg('View Overlays'),
  none: msg('None'),
  power: msg('Power'),
  water: msg('Water'),
  fire: msg('Fire'),
  police: msg('Police'),
  health: msg('Health'),
  education: msg('Education'),
  subway: msg('Subway'),
  budget: msg('Budget'),
  statistics: msg('Statistics'),
  advisors: msg('Advisors'),
  settings: msg('Settings'),
};

const toolCategories = {
  'TOOLS': ['select', 'bulldoze', ...ROAD_TOOL_ORDER, 'rail', 'hsr', 'subway'] as Tool[],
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
  'PARKS': ['park', 'park_large', 'tennis', 'playground_small', 'playground_large', 'community_garden', 'pond_park', 'park_gate', 'greenhouse_garden', 'mini_golf_course', 'go_kart_track', 'amphitheater', 'roller_coaster_small', 'campground', 'cabin_house', 'mountain_lodge', 'mountain_trailhead', ...getLandmarkToolsByCategory('parks')] as Tool[],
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

interface MobileToolbarProps {
  onOpenPanel: (panel: 'budget' | 'statistics' | 'advisors' | 'settings' | 'yearbook' | 'blueprint') => void;
  overlayMode?: OverlayMode;
  setOverlayMode?: (mode: OverlayMode) => void;
}

export function MobileToolbar({ onOpenPanel, overlayMode = 'none', setOverlayMode }: MobileToolbarProps) {
  const { state, setTool, expandCity, shrinkCity, currentStyle, setCurrentStyle } = useGame();
  const { selectedTool, stats } = state;
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [expandCityExpanded, setExpandCityExpanded] = useState(false);
  const m = useMessages();

  const handleCategoryClick = (category: string) => {
    if (expandedCategory === category) {
      setExpandedCategory(null);
    } else {
      setExpandedCategory(category);
    }
  };

  const handleToolSelect = (tool: Tool, closeMenu: boolean = false) => {
    // If the tool is already selected and it's not 'select', toggle back to select
    if (selectedTool === tool && tool !== 'select') {
      setTool('select');
    } else {
      setTool(tool);
    }
    setExpandedCategory(null);
    if (closeMenu) {
      setShowMenu(false);
    }
  };

  return (
    <>
      {/* Bottom Toolbar */}
      <div className="fixed bottom-0 left-0 right-0 z-50 safe-area-bottom">
        <Card className="rounded-none border-x-0 border-b-0 bg-card/95 backdrop-blur-sm">
          {/* Selected tool info - now above the toolbar */}
          {selectedTool && TOOL_INFO[selectedTool] && (
            <div className="flex items-center justify-between px-4 py-1.5 border-b border-sidebar-border/50 bg-secondary/30 text-xs">
              <span className="text-foreground font-medium">
                {m(TOOL_INFO[selectedTool].name)}
              </span>
              {TOOL_INFO[selectedTool].cost > 0 && (
                <span className={`font-mono ${stats.money >= TOOL_INFO[selectedTool].cost ? 'text-green-400' : 'text-red-400'}`}>
                  ${TOOL_INFO[selectedTool].cost}
                </span>
              )}
            </div>
          )}

          <div className="flex items-center justify-around px-2 py-2 gap-1">
            {/* Quick access tools */}
            <Button
              variant={selectedTool === 'select' ? 'default' : 'ghost'}
              size="icon"
              className="h-11 w-11"
              onClick={() => handleToolSelect('select')}
            >
              {QuickToolIcons.select}
            </Button>

            <Button
              variant={selectedTool === 'bulldoze' ? 'default' : 'ghost'}
              size="icon"
              className="h-11 w-11 text-red-400"
              onClick={() => handleToolSelect('bulldoze')}
            >
              {QuickToolIcons.bulldoze}
            </Button>

            <Button
              variant={selectedTool === 'road' ? 'default' : 'ghost'}
              size="icon"
              className="h-11 w-11"
              onClick={() => handleToolSelect('road')}
            >
              {QuickToolIcons.road}
            </Button>

            <Button
              variant={selectedTool === 'rail' ? 'default' : 'ghost'}
              size="icon"
              className="h-11 w-11"
              onClick={() => handleToolSelect('rail')}
            >
              {QuickToolIcons.rail}
            </Button>

            {/* Zone buttons */}
            <Button
              variant={selectedTool === 'zone_residential' ? 'default' : 'ghost'}
              size="icon"
              className="h-11 w-11"
              onClick={() => handleToolSelect('zone_residential')}
            >
              {QuickToolIcons.zone_residential}
            </Button>

            <Button
              variant={selectedTool === 'zone_commercial' ? 'default' : 'ghost'}
              size="icon"
              className="h-11 w-11"
              onClick={() => handleToolSelect('zone_commercial')}
            >
              {QuickToolIcons.zone_commercial}
            </Button>

            <Button
              variant={selectedTool === 'zone_industrial' ? 'default' : 'ghost'}
              size="icon"
              className="h-11 w-11"
              onClick={() => handleToolSelect('zone_industrial')}
            >
              {QuickToolIcons.zone_industrial}
            </Button>

            {/* More tools menu button */}
            <Button
              variant={showMenu ? 'default' : 'secondary'}
              size="icon"
              className="h-11 w-11"
              onClick={() => setShowMenu(!showMenu)}
            >
              {showMenu ? (
                <CloseIcon size={20} />
              ) : (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="1" />
                  <circle cx="19" cy="12" r="1" />
                  <circle cx="5" cy="12" r="1" />
                </svg>
              )}
            </Button>
          </div>
        </Card>
      </div>

      {/* Expanded Tool Menu */}
      {showMenu && (
        <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" onClick={() => setShowMenu(false)}>
          <Card
            className="absolute bottom-20 left-2 right-2 max-h-[70vh] overflow-y-auto overscroll-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* City Management section at top */}
            <div className="p-3 border-b border-border flex-shrink-0">
              <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                {m(msg('City Management'))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 w-full text-xs"
                  onClick={() => { onOpenPanel('budget'); setShowMenu(false); }}
                >
                  {m(UI_LABELS.budget)}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 w-full text-xs"
                  onClick={() => { onOpenPanel('statistics'); setShowMenu(false); }}
                >
                  {m(UI_LABELS.statistics)}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 w-full text-xs"
                  onClick={() => { onOpenPanel('advisors'); setShowMenu(false); }}
                >
                  {m(UI_LABELS.advisors)}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 w-full text-xs"
                  onClick={() => { onOpenPanel('yearbook'); setShowMenu(false); }}
                >
                  年鉴
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 w-full text-xs"
                  onClick={() => { onOpenPanel('blueprint'); setShowMenu(false); }}
                >
                  蓝图
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 w-full text-xs"
                  onClick={() => { onOpenPanel('settings'); setShowMenu(false); }}
                >
                  {m(UI_LABELS.settings)}
                </Button>
              </div>
            </div>

            {/* 建筑风格：全部风格素材平铺，点选后新建筑使用该风格 */}
            <div className="p-3 border-b border-border flex-shrink-0">
              <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                新建筑风格（可混搭）
              </div>
              <StylePicker
                buildingType="house_medium"
                selectedStyleId={currentStyle.id}
                onSelect={setCurrentStyle}
                columns={3}
                size={34}
              />
            </div>

            {/* Overlay Toggle Section */}
            {setOverlayMode && (
              <div className="p-3 border-b border-border flex-shrink-0">
                <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                  {m(UI_LABELS.viewOverlays)}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <Button
                    variant={overlayMode === 'none' ? 'default' : 'ghost'}
                    size="sm"
                    className="h-10 w-full text-xs"
                    onClick={() => setOverlayMode('none')}
                  >
                    {m(UI_LABELS.none)}
                  </Button>
                  <Button
                    variant={overlayMode === 'power' ? 'default' : 'ghost'}
                    size="sm"
                    className={`h-10 w-full text-xs ${overlayMode === 'power' ? 'bg-amber-500 hover:bg-amber-600' : ''}`}
                    onClick={() => setOverlayMode('power')}
                  >
                    {m(UI_LABELS.power)}
                  </Button>
                  <Button
                    variant={overlayMode === 'water' ? 'default' : 'ghost'}
                    size="sm"
                    className={`h-10 w-full text-xs ${overlayMode === 'water' ? 'bg-blue-500 hover:bg-blue-600' : ''}`}
                    onClick={() => setOverlayMode('water')}
                  >
                    {m(UI_LABELS.water)}
                  </Button>
                  <Button
                    variant={overlayMode === 'fire' ? 'default' : 'ghost'}
                    size="sm"
                    className={`h-10 w-full text-xs ${overlayMode === 'fire' ? 'bg-red-500 hover:bg-red-600' : ''}`}
                    onClick={() => setOverlayMode('fire')}
                  >
                    {m(UI_LABELS.fire)}
                  </Button>
                  <Button
                    variant={overlayMode === 'police' ? 'default' : 'ghost'}
                    size="sm"
                    className={`h-10 w-full text-xs ${overlayMode === 'police' ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                    onClick={() => setOverlayMode('police')}
                  >
                    {m(UI_LABELS.police)}
                  </Button>
                  <Button
                    variant={overlayMode === 'health' ? 'default' : 'ghost'}
                    size="sm"
                    className={`h-10 w-full text-xs ${overlayMode === 'health' ? 'bg-green-500 hover:bg-green-600' : ''}`}
                    onClick={() => setOverlayMode('health')}
                  >
                    {m(UI_LABELS.health)}
                  </Button>
                  <Button
                    variant={overlayMode === 'education' ? 'default' : 'ghost'}
                    size="sm"
                    className={`h-10 w-full text-xs ${overlayMode === 'education' ? 'bg-purple-500 hover:bg-purple-600' : ''}`}
                    onClick={() => setOverlayMode('education')}
                  >
                    {m(UI_LABELS.education)}
                  </Button>
                  <Button
                    variant={overlayMode === 'subway' ? 'default' : 'ghost'}
                    size="sm"
                    className={`h-10 w-full text-xs ${overlayMode === 'subway' ? 'bg-yellow-500 hover:bg-yellow-600' : ''}`}
                    onClick={() => setOverlayMode('subway')}
                  >
                    {m(UI_LABELS.subway)}
                  </Button>
                </div>
              </div>
            )}

            <div>
              <div className="p-2 space-y-1 pb-4">
                {/* Category buttons */}
                {Object.entries(toolCategories).map(([category, tools]) => (
                  <div key={category}>
                    {/* Expand City section - appears before ZONING */}
                    {category === 'ZONING' && (
                      <div className="mb-1">
                        <Button
                          variant={expandCityExpanded ? 'secondary' : 'ghost'}
                          className="w-full justify-start gap-3 h-12"
                          onClick={() => setExpandCityExpanded(!expandCityExpanded)}
                        >
                          <span className="flex-1 text-left font-medium">{m((CATEGORY_LABELS['EXPAND_CITY']) as Parameters<typeof m>[0])}</span>
                          <svg
                            className={`w-4 h-4 transition-transform ${expandCityExpanded ? 'rotate-180' : ''}`}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M6 9l6 6 6-6" />
                          </svg>
                        </Button>

                        {/* Expand City actions */}
                        {expandCityExpanded && (
                          <div className="pl-4 py-1 space-y-0.5">
                            <Button
                              variant="ghost"
                              className="w-full justify-start gap-3 h-11"
                              onClick={() => { expandCity(); setShowMenu(false); }}
                            >
                              <span className="flex-1 text-left">{m(TOOL_INFO['expand_city'].name)}</span>
                            </Button>
                            <Button
                              variant="ghost"
                              className="w-full justify-start gap-3 h-11"
                              onClick={() => { shrinkCity(); setShowMenu(false); }}
                            >
                              <span className="flex-1 text-left">{m(TOOL_INFO['shrink_city'].name)}</span>
                            </Button>
                          </div>
                        )}
                      </div>
                    )}

                    <Button
                      variant={expandedCategory === category ? 'secondary' : 'ghost'}
                      className="w-full justify-start gap-3 h-12"
                      onClick={() => handleCategoryClick(category)}
                    >
                      <span className="flex-1 text-left font-medium">{m((CATEGORY_LABELS[category] || category) as Parameters<typeof m>[0])}</span>
                      <svg
                        className={`w-4 h-4 transition-transform ${expandedCategory === category ? 'rotate-180' : ''}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </Button>

                    {/* Expanded tools */}
                    {expandedCategory === category && (
                      <div className="pl-4 py-1 space-y-0.5">
                        {tools.map((tool) => {
                          const info = TOOL_INFO[tool];
                          if (!info) return null;
                          const canAfford = stats.money >= info.cost;

                          return (
                            <Button
                              key={tool}
                              variant={selectedTool === tool ? 'default' : 'ghost'}
                              className="w-full justify-start gap-3 h-11"
                              disabled={!canAfford && info.cost > 0}
                              onClick={() => handleToolSelect(tool, true)}
                            >
                              <BuildingThumb tool={tool} pack={currentStyle} size={32} />
                              <span className="flex-1 text-left">{m(info.name)}</span>
                              {info.cost > 0 && (
                                <span className={`text-xs font-mono ${canAfford ? 'text-green-400' : 'text-red-400'}`}>
                                  ${info.cost}
                                </span>
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

export default MobileToolbar;
