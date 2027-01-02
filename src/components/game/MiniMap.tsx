'use client';

import type { CameraFootprint } from './roam/scene';
import React, { useRef, useCallback, useEffect, useMemo } from 'react';
import { msg } from 'gt-next';
import { useMessages } from 'gt-next';
import { useGame } from '@/context/GameContext';
import type { GameState } from '@/types/game';
import { Card } from '@/components/ui/card';
import { isRoadType, ROAD_TYPE_META } from '@/lib/roadTypes';
import { edgeEndpoints } from '@/games/isocity/roadNet/geometry';
import { activeElevatedCurve, isElevatedRoadKind } from '@/games/isocity/elevated';
import { isPedestrianGateType, isVehicleGateType } from '@/games/isocity/types/orientation';
import { EDUCATION_BUILDING_TYPES } from '@/games/isocity/types/education';
import { isParcel, parcels, depthOf } from '@/games/isocity/types/sports';
import { citySites, INITIAL_CITY_SIDE, terrainLevel } from '@/games/isocity/terrain';
import { freeBuildings } from '@/games/isocity/freeBuildings';
import { freeLotTouchesCell } from '@/games/isocity/freeLots';
import { getBuildingSize } from '@/lib/buildingSize';
import { BUILDING_STATS, COMMERCIAL_BUILDINGS, INDUSTRIAL_BUILDINGS, type BuildingType } from '@/games/isocity/types/buildings';

// Service buildings for minimap color mapping
const SERVICE_BUILDINGS = new Set([
  'police_station', 'fire_station', 'hospital', 'school', 'university',
  ...EDUCATION_BUILDING_TYPES,
]);

// Park buildings for minimap color mapping
const PARK_BUILDINGS = new Set([
  'park', 'park_large', 'tennis', 'basketball_courts', 'playground_small', 
  'playground_large', 'baseball_field_small', 'soccer_field_small', 'football_field', 
  'baseball_stadium', 'community_center', 'swimming_pool', 'skate_park', 
  'mini_golf_course', 'bleachers_field', 'go_kart_track', 'amphitheater', 
  'greenhouse_garden', 'animal_pens_farm', 'cabin_house', 'campground',
  'marina_docks_small', 'pier_large', 'roller_coaster_small', 'community_garden',
  'pond_park', 'park_gate', 'mountain_lodge', 'mountain_trailhead', 'office_building_small'
]);

interface MiniMapProps {
  onNavigate?: (gridX: number, gridY: number) => void;
  viewport?: CameraFootprint | null;
}

function buildingColor(type: BuildingType) {
  if (type === 'power_plant' || type === 'nuclear_plant' || type === 'green_energy_plant') return '#f97316';
  if (type === 'water_tower' || type === 'water_treatment' || type === 'water_recycling' || type === 'desalination_plant') return '#06b6d4';
  if (SERVICE_BUILDINGS.has(type)) return '#c084fc';
  if (PARK_BUILDINGS.has(type)) return '#84cc16';
  if (BUILDING_STATS[type]?.maxPop > 0) return '#22c55e';
  if (COMMERCIAL_BUILDINGS.includes(type)) return '#38bdf8';
  if (INDUSTRIAL_BUILDINGS.includes(type)) return '#f59e0b';
  return undefined;
}

// Population and traffic changes replace the grid without changing the map.
function sameMap(a: GameState['grid'] | null, b: GameState['grid']) {
  if (!a || a.length !== b.length) return false;
  const prevLots = freeBuildings(a), lots = freeBuildings(b);
  if (prevLots.length !== lots.length) return false;
  if (prevLots !== lots && lots.some((lot, i) => lot.type !== prevLots[i].type ||
      lot.onFire !== prevLots[i].onFire || lot.freeLot !== prevLots[i].freeLot)) return false;
  for (let y = 0; y < b.length; y++) {
    if (a[y] === b[y]) continue;
    for (let x = 0; x < b.length; x++) {
      const prev = a[y][x], tile = b[y][x];
      if (prev === tile) continue;
      if (prev.zone !== tile.zone || prev.building.type !== tile.building.type ||
          prev.building.onFire !== tile.building.onFire || prev.heightLevel !== tile.heightLevel ||
          prev.terrainSpan !== tile.terrainSpan || prev.elevated !== tile.elevated ||
          prev.roadEdgeId !== tile.roadEdgeId) return false;
    }
  }
  return true;
}

function suggestedSite(state: Pick<GameState, 'grid' | 'gridSize' | 'terrainPreset' | 'citizenGridOffset' | 'selectedTool'>) {
  const offset = state.citizenGridOffset ?? 0;
  const n = state.gridSize - offset * 2;
  if (!state.terrainPreset || n < INITIAL_CITY_SIDE) return;
  const tool = state.selectedTool;
  const sites = citySites(n);
  const site = tool === 'airport' || tool === 'military_airport' ? sites.airport :
    tool === 'container_port' ? sites.port :
    tool === 'university' || tool === 'nuclear_plant' || tool === 'amusement_park' || tool === 'city_zoo' ? sites.campus : null;
  if (!site || !isParcel(tool)) return;
  const x = site.x + offset, y = site.y + offset;
  const width = parcels[tool], height = depthOf(tool, width);
  if (x < 0 || y < 0 || x + width > state.gridSize || y + height > state.gridSize) return;
  for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) {
    const tile = state.grid[j][i];
    if (tile.zone !== 'none' || tile.elevated || tile.terrainSpan || tile.heightLevel || freeLotTouchesCell(state.grid, i, j) ||
        (tile.building.type !== 'grass' && tile.building.type !== 'tree')) return;
  }
  return { x, y, width, height };
}

// Translatable label
const MINIMAP_LABEL = msg('Minimap');

export const MiniMap = React.memo(function MiniMap(props: MiniMapProps) {
  const { state } = useGame();
  return <CityMap state={state} {...props} />;
});

export function CityMapPreview({ state }: { state: GameState }) {
  return <CityMap state={state} preview />;
}

function CityMap({ state, preview, onNavigate, viewport }: MiniMapProps & {
  state: GameState;
  preview?: boolean;
}) {
  const { grid, gridSize, roadNet, terrainPreset, citizenGridOffset, selectedTool } = state;
  const size = Math.max(gridSize, 140);
  const site = useMemo(() => !preview && onNavigate
    ? suggestedSite({ grid, gridSize, terrainPreset, citizenGridOffset, selectedTool }) : undefined,
    [preview, onNavigate, grid, gridSize, terrainPreset, citizenGridOffset, selectedTool]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastGridRef = useRef<typeof grid | null>(null);
  const lastNetRef = useRef(roadNet);
  const m = useMessages();
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const scale = size / gridSize;
    
    const redraw = lastNetRef.current !== roadNet || !sameMap(lastGridRef.current, grid);
    lastGridRef.current = grid;
    lastNetRef.current = roadNet;
    if (redraw) {
      ctx.fillStyle = '#0b1723';
      ctx.fillRect(0, 0, size, size);
      
      const lots: { x: number; y: number; w: number; h: number; color: string }[] = [];
      const decks: { x: number; y: number; color: string }[] = [];
      for (let y = 0; y < gridSize; y++) {
        let start = 0, previous = '';
        for (let x = 0; x < gridSize; x++) {
          const tile = grid[y][x];
          // Occupied cells form a staircase. Draw the path itself over the terrain below.
          const buildingType = tile.roadEdgeId && roadNet?.edges[tile.roadEdgeId] ? 'grass' : tile.building.type;
          if (isElevatedRoadKind(tile.elevated)) {
            decks.push({ x, y, color: ROAD_TYPE_META[tile.elevated.type].minimapColor });
          }
          let color = '#2d5a3d';
          
          // Prioritized color checks using Set for common cases
          if (tile.terrainSpan === 'bridge') color = '#f9c272';
          else if (tile.terrainSpan === 'tunnel') color = (x + y) % 2 ? '#f5cb92' : '#655d53';
          else if (buildingType === 'water') color = '#0ea5e9';
          else if ((buildingType === 'grass' || buildingType === 'tree') && tile.zone === 'none' && tile.heightLevel) {
            const level = terrainLevel(tile);
            const shade = Math.min(12, Math.max(-12, (level - terrainLevel(grid[y]?.[x - 1])) * 8));
            const base = buildingType === 'tree' ? 23 : 32;
            color = level >= 9 ? `hsl(200 16% ${80 + shade}%)` :
              level >= 6 ? `hsl(63 9% ${49 + shade}%)` : `hsl(104 31% ${base + level * 2 + shade}%)`;
          }
          else if (isRoadType(buildingType)) color = ROAD_TYPE_META[buildingType].minimapColor;
          // 可通行门道按路面着色，保持小地图上的道路连续不断线
          else if (isVehicleGateType(buildingType) || isPedestrianGateType(buildingType)) color = ROAD_TYPE_META.road.minimapColor;
          else if (buildingType === 'tree') color = '#166534';
          else if (tile.building.onFire) color = '#ef4444';
          else if (tile.zone === 'residential' && buildingType !== 'grass') color = '#22c55e';
          else if (tile.zone === 'residential') color = '#14532d';
          else if (tile.zone === 'commercial' && buildingType !== 'grass') color = '#38bdf8';
          else if (tile.zone === 'commercial') color = '#1d4ed8';
          else if (tile.zone === 'industrial' && buildingType !== 'grass') color = '#f59e0b';
          else if (tile.zone === 'industrial') color = '#b45309';
          else if (buildingType !== 'grass') color = buildingColor(buildingType) ?? color;
          
          if (isParcel(buildingType) && tile.zone === 'none') {
            if (!tile.building.onFire) {
              if (buildingType === 'airport' || buildingType === 'military_airport') color = '#9bacc3';
              else if (buildingType === 'container_port') color = '#e6b56f';
              else if (color === '#2d5a3d') color = '#c084fc';
            }
            const w = parcels[buildingType];
            lots.push({ x, y, w, h: depthOf(buildingType, w), color });
          }
          if (color !== previous) {
            if (previous) {
              ctx.fillStyle = previous;
              ctx.fillRect(start * scale, y * scale, Math.ceil((x - start) * scale), Math.ceil(scale));
            }
            start = x;
            previous = color;
          }
        }
        ctx.fillStyle = previous;
        ctx.fillRect(start * scale, y * scale, Math.ceil((gridSize - start) * scale), Math.ceil(scale));
      }
      for (const lot of lots) {
        ctx.fillStyle = lot.color;
        ctx.fillRect(lot.x * scale, lot.y * scale, lot.w * scale, lot.h * scale);
      }
      for (const b of freeBuildings(grid)) {
        const [cx, cz, yaw] = b.freeLot;
        const side = getBuildingSize(b.type).width * scale;
        ctx.save();
        ctx.translate((cx + .5) * scale, (cz + .5) * scale);
        ctx.rotate(-yaw);
        ctx.fillStyle = b.onFire ? '#ef4444' : buildingColor(b.type) ?? '#c084fc';
        ctx.fillRect(-side / 2, -side / 2, side, side);
        ctx.restore();
      }

      if (roadNet || decks.length) {
        ctx.save();
        ctx.scale(scale, scale);
        ctx.translate(0.5, 0.5);
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(0.9 / scale, 0.8);
        if (roadNet) for (const edge of Object.values(roadNet.edges)) {
          const ends = edgeEndpoints(roadNet, edge);
          if (!ends) continue;
          const { a, b, ctrl } = ends;
          ctx.strokeStyle = ROAD_TYPE_META[edge.kind].minimapColor;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          if (ctrl) ctx.quadraticCurveTo(ctrl.x, ctrl.y, b.x, b.y);
          else ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        for (const { x, y, color } of decks) {
          const span = activeElevatedCurve(grid, x, y);
          if (!span) {
            ctx.fillStyle = color;
            ctx.fillRect(x - 0.5, y - 0.5, 1, 1);
            continue;
          }
          // Each span covers less than one tile. Its chord is sufficient at this scale.
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.moveTo(x + span.a.x, y + span.a.y);
          ctx.lineTo(x + span.b.x, y + span.b.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }, [grid, gridSize, roadNet, size]);

  const navigateToPosition = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onNavigate) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const tile = (fraction: number) => Math.max(0, Math.min(gridSize - 1, Math.floor(fraction * gridSize)));
    onNavigate(tile((e.clientX - rect.left) / rect.width), tile((e.clientY - rect.top) / rect.height));
  }, [onNavigate, gridSize]);

  if (preview) {
    return <canvas ref={canvasRef} width={size} height={size} role="img" aria-label="城市地图预览"
      className="size-24 shrink-0 rounded-md border border-white/10" />;
  }

  return (
    <Card className="p-2.5 shadow-lg bg-card/90 border-border/70 backdrop-blur-sm">
      <div className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground font-semibold mb-2">
        {m(MINIMAP_LABEL)}
      </div>
      <div className="relative overflow-hidden rounded-md border border-border/60">
        <canvas
          ref={canvasRef}
          width={size}
          height={size}
          aria-label="城市小地图，点击或拖动移动镜头"
          className="block size-[140px] cursor-pointer touch-none select-none"
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            navigateToPosition(e);
          }}
          onPointerMove={e => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) navigateToPosition(e);
          }}
        />
        {site && <svg aria-hidden="true" viewBox={`0 0 ${gridSize} ${gridSize}`}
          className="pointer-events-none absolute inset-0 size-full">
          <rect {...site} fill="#ffc54940" stroke="#ffda78" strokeDasharray="4 2" vectorEffect="non-scaling-stroke" />
          <circle cx={site.x + .5} cy={site.y + .5} r={gridSize / 53} fill="#ffda78" stroke="#473423" />
        </svg>}
        {/* Camera movement only changes this vector overlay, never the map bitmap. */}
        {viewport && (
          <svg aria-hidden="true" viewBox={`0 0 ${gridSize} ${gridSize}`}
            className="pointer-events-none absolute inset-0 size-full">
            <polygon points={viewport.corners
              .map(p => `${p.gridX},${p.gridY}`).join(' ')}
              fill="rgba(204,244,255,.15)" stroke="rgba(255,255,255,.92)"
              strokeWidth="1.7" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            {viewport.center && (
              <path d="M0 -7 L5 5 L0 3 L-5 5 Z" fill="#fff" stroke="#11364b" strokeWidth="1.3" strokeLinejoin="round"
                transform={`translate(${viewport.center.gridX} ${viewport.center.gridY}) rotate(${-45 - viewport.angle}) scale(${gridSize / 140})`} />
            )}
          </svg>
        )}
      </div>
      {site && <button type="button" className="mt-1.5 w-full rounded bg-amber-400/15 py-1 text-xs text-amber-600 dark:text-amber-300"
        onClick={() => onNavigate?.(site.x, site.y)}>定位建议落点</button>}
      <div className="mt-2 grid grid-cols-4 gap-1 text-[8px]">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-green-500 rounded-sm" />
          <span className="text-muted-foreground">R</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-blue-500 rounded-sm" />
          <span className="text-muted-foreground">C</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-amber-500 rounded-sm" />
          <span className="text-muted-foreground">I</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-pink-500 rounded-sm" />
          <span className="text-muted-foreground">S</span>
        </div>
      </div>
    </Card>
  );
}
