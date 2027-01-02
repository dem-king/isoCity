'use client';

import { buildingTiles } from '@/games/isocity/freeBuildings';
import { formatCoordinates } from '../formatCoordinates';
import { useMemo, type RefObject, type ReactNode } from 'react';
import {
  CarFront, ChevronDown, ChevronsUp, Droplet, GraduationCap, LandPlot, Layers3,
  LocateFixed, MapPinned, Pipette, Waves, X, Zap,
} from 'lucide-react';
import { BUILDING_STATS, TOOL_INFO, type Tile } from '@/types/game';
import { buildingName, zoneName } from '@/lib/zh';
import { formatMoney } from '@/lib/money';
import { isRoadType } from '@/lib/roadTypes';
import { useGame } from '@/context/GameContext';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DEFAULT_BUILDING_STYLE_ID, getPackForBuilding, supportsBuildingStyle } from '@/lib/renderConfig';
import { useBuildMessages } from '../useBuildMessages';
import { RoadNameEditor } from '../RoadNameEditor';
import { roadOptions } from '../roadSelection';
import { StylePicker } from '../StylePicker';
import { ToolThumb } from '../ToolThumb';
import { toolForTile, type SamplePoint } from '../toolSampling';
import { isDecorBuildingType } from '@/games/isocity/types/decorations';
import {
  ORIENTATION_LABELS,
  ORIENTATIONS,
  isOrientedDecorType,
  isVehicleGateType,
} from '@/games/isocity/types/orientation';
import {
  SERVICE_MAX_LEVEL, getBuildingSize, getServiceUpgradeInfo, getBuildingEffectSummary,
} from '@/lib/simulation';
import { findParkingLot, parkingBounds, parkingDistance } from '@/games/isocity/realism/parking';
import { PARKING_KIND_LABELS, isParkingBuildingType } from '@/games/isocity/types/parking';
import { getEducationProfile, getEducationCapacity } from '@/games/isocity/types/education';
import { resolveRealismConfig } from '@/games/isocity/config/realism';
import { planBusLines, collectBusDepots, collectBusStops, busFleetSizes } from '@/games/isocity/transit/busNetwork';
import { findInterchangeHubs } from '@/games/isocity/transit/interchange';
import { countRailTiles, findPathOnRails, findRailStations } from '@/components/game/railSystem';
import { MAX_BUSES } from '../constants';
import type { CityLifeRuntime } from '../cityLife/engine';
import { MedicalPanel } from './MedicalPanel';
import { StockPanel } from './StockPanel';
import { CurbPanel } from './CurbPanel';
import { TileSurroundings } from './TileSurroundings';
import styles from './TileInfoPanel.module.css';

interface TileInfoPanelProps {
  runtimeRef?: RefObject<CityLifeRuntime>;
  onWatchAmbulance?: (id: number) => void;
  tile: Tile;
  point: SamplePoint;
  onSelectRoad: (next: SamplePoint) => void;
  onClose: () => void;
  onPickTool?: () => void;
  onLocate?: (x: number, y: number) => void;
  parkingOverlay: boolean;
  onToggleParking?: () => void;
}

const tabs = [
  ['overview', '概览', Layers3], ['area', '周边', MapPinned], ['parking', '停车', CarFront],
] as const;
const content = 'mt-0 min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 text-xs focus-visible:ring-inset';
const action = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-sky-300';

function Metric({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 flex-1 text-center">
      <dt className="mb-1 text-xs text-muted-foreground">{label}</dt>
      <dd className="text-base font-semibold leading-5">{children}</dd>
    </div>
  );
}

// 只在查看学校概览时，按教育覆盖率和学龄人口比例估算在读人数。
function Enrollment({ tile, range, active }: { tile: Tile; range: number; active: boolean }) {
  const { state: { grid, services } } = useGame();
  const { building, x, y } = tile;
  const profile = getEducationProfile(building.type);
  const capacity = getEducationCapacity(building.type, building.level);
  const enrolled = useMemo(() => {
    if (!active || !capacity || !profile) return 0;
    let servedPopulation = 0;
    for (const home of buildingTiles(grid, Math.max(0, Math.floor(x - range)), Math.max(0, Math.floor(y - range)),
      Math.min(grid.length, Math.ceil(x + range) + 1), Math.min(grid.length, Math.ceil(y + range) + 1))) {
      if ((home.x - x) ** 2 + (home.y - y) ** 2 > range * range) continue;
      const population = home.building.population;
      if (population > 0) servedPopulation += population * services.education[Math.round(home.y)][Math.round(home.x)] / 100;
    }
    return Math.min(capacity, Math.round(servedPopulation * profile.studentShare));
  }, [active, capacity, profile, x, y, range, grid, services.education]);
  if (!capacity) return null;
  const percent = Math.round(enrolled / capacity * 100);
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[13px] font-medium">
          <GraduationCap size={17} className="text-sky-300" />
          {active ? '预计在读' : '规划学位'}
        </h3>
        <div className="flex items-baseline gap-1.5">
          {active && <><strong className="text-xl font-semibold text-sky-200">{enrolled}</strong><span className="text-muted-foreground">/</span></>}
          <span className="text-sm">{capacity} {active ? '人' : '个'}</span>
        </div>
      </div>
      {active && <>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-sky-300 transition-[width]" style={{ width: enrolled / capacity * 100 + '%' }} />
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>学位使用率 {percent}%</span><span>剩余 {capacity - enrolled} 个学位</span>
        </div>
      </>}
    </section>
  );
}

export function TileInfoPanel({
  runtimeRef, onWatchAmbulance, tile, point, onSelectRoad, onClose, onPickTool, onLocate, parkingOverlay, onToggleParking,
}: TileInfoPanelProps) {
  const { x, y, building } = tile;
  const coords = formatCoordinates(tile);
  const { type, abandoned, onFire, level } = building;
  const { state, upgradeServiceBuilding, setBuildingStyle, setBuildingOrientation } = useGame();
  const m = useBuildMessages();
  const deck = !!tile.elevated && (point.elevated ?? true);
  const roads = roadOptions(state, point);
  const street = !deck && isRoadType(type) && !tile.terrainSpan ? roads.selected?.kind : undefined;
  const tool = street ?? toolForTile(tile, deck, point.deckHeight);
  const info = tool && TOOL_INFO[tool];
  const natural = !deck && (type === 'grass' || type === 'water' || type === 'empty' || type === 'tree');
  const route = deck || type === 'bridge' || type === 'rail' || isRoadType(type);
  const facility = !natural && !route && !isDecorBuildingType(type);
  const name = info && (deck || tile.terrainSpan || tool === 'hsr') ? m(info.name) : buildingName(street ?? type);
  const size = deck ? { width: 1, height: 1 } : getBuildingSize(type,state.grid,tile.x,tile.y);
  const upgrade = !deck ? getServiceUpgradeInfo(building, state.stats.money) : null;
  const next = upgrade?.next;
  const underConstruction = (building.constructionProgress ?? 100) < 100;
  const active = !underConstruction && !abandoned && !onFire;
  const stats = BUILDING_STATS[type];
  const residential = stats?.maxPop > 0 || building.population > 0;
  const hasJobs = stats?.maxJobs > 0 || building.jobs > 0;
  const isParkingTile = !deck && isParkingBuildingType(type);
  const parkingStress = !isParkingTile ? tile.sim?.parkingStress : undefined;
  const effectSummary = useMemo(() => deck ? [] : getBuildingEffectSummary(type, level), [deck, type, level]);

  // 停车场信息：占用 / 需求 / 接入与运营状态 / 特性提示
  const parkingInfo = useMemo(() => {
    if (!isParkingTile) return null;
    // 拾取已返回实际建筑的索引，多格范围查询会误选相邻的自由停车场。
    const lot = findParkingLot(state.parking, x, y);
    if (!lot || lot.type !== type) return null;
    const isBike = lot.kind === 'bike';
    let transitNearby = false;
    if (lot.kind === 'parkAndRide') {
      const access = resolveRealismConfig(state.realism).modeChoice.transitAccessTiles;
      const area = parkingBounds(state.grid, x, y, lot.size);
      const x0 = Math.max(0, Math.ceil(area.left - access));
      const x1 = Math.min(state.gridSize - 1, area.right + access);
      const y0 = Math.max(0, Math.ceil(area.top - access));
      const y1 = Math.min(state.gridSize - 1, area.bottom + access);
      for (let yy = y0; yy <= y1 && !transitNearby; yy++) {
        for (let xx = x0; xx <= x1; xx++) {
          if (parkingDistance(xx, yy, area) > access) continue;
          const t = state.grid[yy]?.[xx]?.building.type;
          if (t === 'subway_station' || t === 'rail_station' || t === 'grand_rail_terminal') { transitNearby = true; break; }
        }
      }
    }
    return { lot, isBike, transitNearby };
  }, [isParkingTile, state.parking, state.grid, state.gridSize, state.realism, x, y, type]);

  // 公交 / 高铁运营信息：线路、配车、站间连通状态与日均客流
  const transitInfo = useMemo(() => {
    const t = tile.building.type;
    const ridership = state.realismMetrics?.transitDailyRidership;
    if (t === 'bus_stop' || t === 'bus_terminal') {
      const lines = planBusLines(state.grid, state.gridSize);
      const fleet = busFleetSizes(lines, MAX_BUSES);
      const related = lines
        .map((line, i) => ({ line, buses: fleet[i] ?? 0 }))
        .filter(({ line }) =>
          t === 'bus_terminal'
            ? line.depot.x === x && line.depot.y === y
            : line.stops.some((s) => s.x === x && s.y === y)
        );
      return {
        kind: 'bus' as const,
        lines: related,
        depotCount: collectBusDepots(state.grid, state.gridSize).length,
        stopCount: collectBusStops(state.grid, state.gridSize).length,
        dailyRidership: Math.round(ridership?.bus ?? 0),
      };
    }
    if (t === 'grand_rail_terminal') {
      const stations = findRailStations(state.grid, state.gridSize, 'high_speed');
      const trackTiles = countRailTiles(state.grid, state.gridSize, 'high_speed');
      let connectedStation = false;
      for (const s of stations) {
        if (s.x === x && s.y === y) continue;
        if (findPathOnRails(state.grid, state.gridSize, x, y, s.x, s.y, 'high_speed')) {
          connectedStation = true;
          break;
        }
      }
      return {
        kind: 'hsr' as const,
        stationCount: stations.length,
        trackTiles,
        connectedStation,
        dailyRidership: Math.round(ridership?.high_speed ?? 0),
      };
    }
    return null;
  }, [tile.building.type, state.grid, state.gridSize, state.realismMetrics, x, y]);

  // 综合换乘枢纽：总站紧邻轨道站（≤2 格）时同台换乘；站牌所在线路直达枢纽车场也算接入
  const interchangeInfo = useMemo(() => {
    const t = tile.building.type;
    if (t !== 'bus_terminal' && t !== 'bus_stop' && t !== 'rail_station' && t !== 'subway_station' && t !== 'grand_rail_terminal') {
      return null;
    }
    const lines = planBusLines(state.grid, state.gridSize);
    const hubs = findInterchangeHubs(state.grid, state.gridSize, lines);
    if (hubs.length === 0) return null;
    let matched: typeof hubs[number] | null = null;
    if (t === 'bus_terminal') {
      matched = hubs.find((h) => h.depot.x === x && h.depot.y === y) ?? null;
    } else if (t === 'bus_stop') {
      const relatedLineIds = lines
        .filter((l) => l.stops.some((s) => s.x === x && s.y === y))
        .map((l) => l.id);
      matched = hubs.find((h) => h.lineIds.some((id) => relatedLineIds.includes(id))) ?? null;
    } else {
      matched = hubs.find((h) => h.stations.some((s) => s.x === x && s.y === y)) ?? null;
    }
    if (!matched) return null;
    const kindName: Record<string, string> = { high_speed: '高铁', rail: '普铁', metro: '地铁' };
    const kinds = Array.from(new Set(matched.stations.map((s) => kindName[s.kind] ?? s.kind)));
    return { summary: kinds.map((k) => `公交 ↔ ${k}`).join(' / ') };
  }, [tile.building.type, state.grid, state.gridSize, x, y]);
  const status = onFire ? '着火中' : abandoned ? '已废弃'
    : underConstruction ? `施工中 ${Math.floor(building.constructionProgress)}%`
    : isParkingTile && parkingInfo && !parkingInfo.lot.operational ? '暂停运营'
    : transitInfo?.kind === 'bus' && !transitInfo.lines.length ? '未成线'
    : transitInfo?.kind === 'hsr' && !transitInfo.connectedStation ? '未连通'
    : residential ? '已建成' : '运营中';
  const statusTone = onFire ? 'text-rose-300' : abandoned ? 'text-muted-foreground'
    : status === '运营中' || status === '已建成' ? 'text-emerald-300' : 'text-amber-300';
  const parkingShortage = parkingStress !== undefined && parkingStress > .3;
  const showStats = !route && (facility || hasJobs || residential);
  const utilities = !natural && showStats;

  return (
    <aside data-city-ui="tile-info-panel" aria-label="地块信息"
      className={`${styles.panel} z-50 text-foreground tabular-nums motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-2 motion-safe:duration-150`}
      onClick={event => event.stopPropagation()}
      onKeyDown={event => {
        if (event.key.startsWith('Arrow') || event.key === ' ' || event.key === 'Home' || event.key === 'End') event.stopPropagation();
      }}>
      <header className={styles.header}>
        <div aria-hidden className="grid size-14 shrink-0 place-items-center rounded-xl border border-sky-200/10 bg-sky-200/[.055] [&_canvas]:bg-transparent">
          {tool ? <ToolThumb tool={tool} pack={getPackForBuilding(building)} size={50} />
            : type === 'water' ? <Waves className="text-sky-300" /> : <LandPlot className="text-emerald-300" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h2 className="break-words text-[17px] font-semibold leading-6">{name}</h2>
            {facility && <span className={`inline-flex items-center gap-1 text-xs ${statusTone}`}>
              <span className="size-1.5 rounded-full bg-current" />{status}
            </span>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <button type="button" disabled={!onLocate} title="将视角移到这里" aria-label={`定位${name}（${coords}）`}
              onClick={() => onLocate?.(x + (size.width - 1) / 2, y + (size.height - 1) / 2)}
              className="flex items-center gap-1 rounded py-1 text-sky-200 hover:text-white focus-visible:outline-sky-300">
              <LocateFixed size={14} />{coords}
            </button>
            <span className="h-3 w-px bg-white/20" />
            <span>{deck ? '高架层' : street ? '地面层' : `占地 ${size.width} × ${size.height}`}</span>
          </div>
        </div>
        <button type="button" aria-label="关闭地块信息" title="关闭 (Esc)" onClick={onClose}
          className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center self-start rounded-lg text-muted-foreground hover:bg-white/10 hover:text-white focus-visible:outline-sky-300">
          <X size={17} />
        </button>
      </header>

      <Tabs defaultValue="overview" className={styles.tabs}>
        <TabsList aria-label="地块详情" className="h-10 shrink-0 gap-2 rounded-none border-b border-white/10 bg-transparent px-3 py-0">
          {tabs.map(([value, label, Icon]) => (
            <TabsTrigger key={value} value={value}
              className="h-full flex-1 gap-1.5 rounded-none border-b-2 border-transparent px-1 text-[13px] hover:text-white data-[state=active]:border-sky-300 data-[state=active]:bg-transparent data-[state=active]:text-sky-200 data-[state=active]:shadow-none">
              <Icon size={15} />{label}
              {value === 'parking' && parkingShortage && <span aria-label="停车位紧缺" className="size-1.5 rounded-full bg-amber-300" title="停车位紧缺" />}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className={content}>
          {onFire && <p className="font-medium text-rose-300">火灾受损 {Math.round(building.fireProgress)}%</p>}
          {upgrade && <Enrollment tile={tile} range={upgrade.range} active={active} />}
          {showStats && (
            <dl className="flex divide-x divide-white/10 rounded-xl bg-white/[.045] py-3">
              {residential && <Metric label="居民">{building.population.toLocaleString()}</Metric>}
              {hasJobs && <Metric label="岗位">{building.jobs.toLocaleString()}</Metric>}
              {upgrade && <Metric label="服务半径">{upgrade.range} <span className="text-xs font-normal">格</span></Metric>}
              {facility && <Metric label="等级">{level}<span className="text-xs font-normal text-muted-foreground"> / {SERVICE_MAX_LEVEL}</span></Metric>}
              {!upgrade && <Metric label="地价">${Math.round(tile.landValue)}</Metric>}
            </dl>
          )}
          {!deck && (residential || type === 'hospital') && <MedicalPanel tile={tile} watch={onWatchAmbulance}/>}
          {utilities && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className={`inline-flex items-center gap-1 ${building.powered ? 'text-slate-200' : 'text-amber-300'}`}>
                <Zap size={14} className={building.powered ? 'text-amber-200' : ''} />{building.powered ? '已通电' : '未通电'}
              </span>
              <span className={`inline-flex items-center gap-1 ${building.watered ? 'text-slate-200' : 'text-amber-300'}`}>
                <Droplet size={14} className={building.watered ? 'text-sky-300' : ''} />{building.watered ? '已通水' : '未通水'}
              </span>
              {tile.zone !== 'none' && <span className="ml-auto text-muted-foreground">{zoneName(tile.zone)}</span>}
            </div>
          )}
          {!showStats && (
            <dl className="flex justify-between text-[13px]">
              <dt className="text-muted-foreground">地价</dt><dd>${Math.round(tile.landValue)}</dd>
              <dt className="text-muted-foreground">分区</dt><dd>{zoneName(tile.zone)}</dd>
            </dl>
          )}
          {route && <RoadNameEditor point={point} options={roads} onSelect={onSelectRoad} />}
          {!deck && <StockPanel state={state} x={x} y={y} compact />}
          {transitInfo && (
            <div className="rounded-xl border border-sky-400/25 bg-sky-500/10 p-2.5 space-y-1.5 text-xs" data-city-ui>
              {transitInfo.kind === 'bus' ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sky-200">公交线路</span>
                    <span className={transitInfo.lines.length > 0 ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                      {transitInfo.lines.length > 0 ? '运营中' : '未成线'}
                    </span>
                  </div>
                  {transitInfo.lines.length > 0 ? (
                    <>
                      {transitInfo.lines.map(({ line: l, buses }) => (
                        <div key={l.id} className="flex justify-between">
                          <span>
                            <span className="inline-block h-2 w-2 rounded-full mr-1.5" style={{ background: l.color }} />
                            {l.name}（环线）
                          </span>
                          <span className="font-mono">{l.stops.length} 站 · {l.length} 格 · 配车 {buses} 辆</span>
                        </div>
                      ))}
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">全城公交日均客流</span>
                        <span className="font-mono">约 {transitInfo.dailyRidership} 人次</span>
                      </div>
                      <p className="text-muted-foreground leading-relaxed">
                        车辆按线路循环、到站停靠；起终点都靠近同一条线路站点的通勤者才会改乘公交（覆盖半径 3 格）。
                      </p>
                    </>
                  ) : (
                    <p className="text-amber-300/90 leading-relaxed">
                      {tile.building.type === 'bus_terminal'
                        ? `尚未开通线路：至少需要 2 个紧邻机动车道的「公交站」，并能经道路与总站连通（当前 ${transitInfo.stopCount} 个站、${transitInfo.depotCount} 个可用车场）。`
                        : '本站暂未接入线路：请把站牌建在紧邻机动车道的位置，并确保城里有临路的「公交总站」，且站牌能经道路到达总站。'}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sky-200">高铁运营</span>
                    <span className={transitInfo.connectedStation ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                      {transitInfo.connectedStation ? '已通动车组' : '未连通'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">高铁站 / 高铁轨道</span>
                    <span className="font-mono">{transitInfo.stationCount} 座 / {transitInfo.trackTiles} 格</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">高铁日均客流</span>
                    <span className="font-mono">约 {transitInfo.dailyRidership} 人次</span>
                  </div>
                  {!transitInfo.connectedStation && (
                    <p className="text-amber-300/90 leading-relaxed">
                      需用「高铁轨道」把本站与另一座「中央火车总站」连通，才会开行站间动车组并在中途高铁站停靠。
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {interchangeInfo && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2.5 space-y-1.5 text-xs" data-city-ui>
              <div className="flex items-center justify-between">
                <span className="font-medium text-amber-200">综合换乘枢纽</span>
                <span className="text-emerald-400 font-medium">同台换乘</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">可换乘</span>
                <span className="font-mono">{interchangeInfo.summary}</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                总站与轨道站相邻（≤2 格）组成枢纽：先乘公交到枢纽再换乘轨道/高铁（或反向）的联程出行已纳入通勤方式选择。
              </p>
            </div>
          )}

          {parkingInfo && (() => {
            const { lot, isBike, transitNearby } = parkingInfo;
            const utilizationPct = Math.round(lot.utilization * 100);
            const built = (tile.building.constructionProgress ?? 100) >= 100;
            const statusText = !built
              ? `施工中 ${Math.floor(tile.building.constructionProgress ?? 0)}%`
              : tile.building.abandoned
                ? '已废弃'
                : !lot.connected
                  ? '未接入道路（无法停车）'
                  : !lot.operational
                    ? '未通电（无法运营）'
                    : '运营中';
            const statusClass = statusText === '运营中'
              ? 'text-emerald-400'
              : statusText.startsWith('施工中')
                ? 'text-amber-400'
                : 'text-red-400';
            const barColor = utilizationPct >= 92 ? 'bg-red-500' : utilizationPct >= 70 ? 'bg-amber-500' : 'bg-emerald-500';
            return (
              <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/10 p-2.5 space-y-2 text-xs" data-city-ui>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-indigo-200">
                    {PARKING_KIND_LABELS[lot.kind] ?? '停车场'}
                  </span>
                  <span className={`${statusClass} font-medium`}>{statusText}</span>
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-muted-foreground">{isBike ? '停放自行车' : '车位占用'}</span>
                    <span className="font-mono">
                      {isBike ? Math.round(lot.occupied) : lot.occupied.toFixed(1)} / {lot.capacity} {isBike ? '辆' : '位'}
                      <span className="ml-1 text-muted-foreground">({utilizationPct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/60">
                    <div className={`h-full ${barColor} transition-all`} style={{ width: `${Math.min(100, utilizationPct)}%` }} />
                  </div>
                </div>
                {!isBike && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">本时段需求 / 满位溢出</span>
                    <span className="font-mono">{lot.demand.toFixed(1)} / {lot.overflow.toFixed(1)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">累计周转</span>
                  <span className="font-mono">{Math.round(lot.turnover)} 辆次</span>
                </div>
                {built && !tile.building.abandoned && !lot.connected && (
                  <p className="text-amber-300/90 leading-relaxed">
                    {isBike ? '请将自行车道、步道或普通道路接到车棚旁边。' : '请把可通车的街道修到停车场入口旁，保持车道畅通。'}
                  </p>
                )}
                {built && lot.connected && !tile.building.powered && !lot.operational && (
                  <p className="text-amber-300/90 leading-relaxed">
                    停车楼照明 / 充电桩 / 升降机需要通电，接入电网后才开始运营。
                  </p>
                )}
                {lot.kind === 'parkAndRide' && (
                  <p className={transitNearby ? 'text-emerald-300/90 leading-relaxed' : 'text-amber-300/90 leading-relaxed'}>
                    {transitNearby
                      ? '换乘已生效：附近居民可开车到此停车，再换乘地铁 / 火车 / 高铁进城。'
                      : '换乘未生效：需建在地铁站、火车站或高铁站 5 格范围内，才能吸引开车族换乘轨道。'}
                  </p>
                )}
                {lot.kind === 'ev' && lot.operational && (
                  <p className="text-emerald-300/90 leading-relaxed">充电桩运营中：提升周边地价与居民满意度。</p>
                )}
                {lot.operational && !isBike && lot.overflow > 0.5 && (
                  <p className="text-red-300/90 leading-relaxed">
                    车位已满：仍有约 {lot.overflow.toFixed(1)} 个车位需求没停进来，周边会出现违停与绕行寻位。
                  </p>
                )}
                {lot.operational && !isBike && lot.overflow <= 0.5 && utilizationPct >= 88 && (
                  <p className="text-amber-300/90 leading-relaxed">接近满位，高峰时段可能溢出，可考虑扩建停车楼。</p>
                )}
              </div>
            );
          })()}
          {!deck && !tile.building.fencePaths && isOrientedDecorType(type) && (
            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-muted-foreground">设施朝向</span>
                <span className="text-[11px] text-muted-foreground">点击即切换 · 可撤销</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ORIENTATIONS.map((orientation) => {
                  const active = (tile.building.orientation ?? 0) === orientation;
                  return (
                    <button
                      key={orientation}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setBuildingOrientation(x, y, orientation)}
                      className={`rounded border px-2 py-1.5 text-xs transition-colors ${
                        active
                          ? 'border-primary bg-primary/15 text-primary font-medium'
                          : 'border-border/60 bg-background/50 text-muted-foreground hover:text-foreground hover:border-primary/50'
                      }`}
                    >
                      {ORIENTATION_LABELS[orientation]}
                    </button>
                  );
                })}
              </div>
              {isVehicleGateType(tile.building.type) && (
                <p className="mt-1.5 text-[10px] text-muted-foreground/80">
                  通道沿{ORIENTATION_LABELS[tile.building.orientation ?? 0]}贯穿，两端接路后车辆与行人可穿行
                </p>
              )}
            </div>
          )}

          {!deck && supportsBuildingStyle(type) && (
            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-muted-foreground">建筑风格</span>
                <span className="text-[11px] text-muted-foreground">点击即换 · 可撤销</span>
              </div>
              <StylePicker
                buildingType={tile.building.type}
                selectedStyleId={tile.building.style ?? DEFAULT_BUILDING_STYLE_ID}
                onSelect={(styleId) => setBuildingStyle(x, y, styleId)}
                columns={4}
                size={30}
              />
            </div>
          )}
          {(info || effectSummary.length > 0) && (
            <div className="space-y-2 border-t border-white/10 pt-3 text-muted-foreground">
              {info && <p className="text-[13px] leading-[1.65]">{m(info.description)}</p>}
              {effectSummary.length > 0 && (
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-1 py-1 text-sky-200 hover:text-white [&::-webkit-details-marker]:hidden">
                    功能与影响<ChevronDown size={14} className="transition-transform group-open:rotate-180" />
                  </summary>
                  <ul className="mt-1 list-disc space-y-1 pl-4 leading-relaxed marker:text-sky-300">
                    {effectSummary.map(line => <li key={line}>{line}</li>)}
                  </ul>
                </details>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="area" className={content}>
          <TileSurroundings tile={tile} />
        </TabsContent>

        <TabsContent value="parking" className={content}>
          {parkingStress !== undefined && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <span>周边停车场需求满足率</span>
                <strong className={parkingShortage ? 'text-amber-300' : 'text-emerald-300'}>
                  {Math.round((1 - parkingStress) * 100)}%
                </strong>
              </div>
              {parkingShortage && (
                <p className="leading-relaxed text-amber-200">车位紧缺，车辆可能绕行。可在 5 格内增设停车场，减少居民的寻位时间。</p>
              )}
            </div>
          )}
          {runtimeRef && <CurbPanel runtimeRef={runtimeRef} x={x} y={y} />}
          {onToggleParking && (
            <button type="button" aria-pressed={parkingOverlay} onClick={onToggleParking}
              className={action + ' w-full bg-sky-300/10 text-sky-200 hover:bg-sky-300/20'}>
              <Layers3 size={15} />{parkingOverlay ? '关闭停车图层' : '查看停车图层'}
            </button>
          )}
        </TabsContent>
      </Tabs>

      {(onPickTool || upgrade) && (
        <footer className={`${styles.actions} space-y-2.5`}>
          {upgrade && (
            <div className="flex items-center justify-between gap-2 text-xs">
              {next ? <>
                <span className="text-muted-foreground">升级后服务半径</span>
                <span>{upgrade.range} <span className="text-muted-foreground">→</span> <b className="font-medium text-sky-200">{next.range} 格</b></span>
              </> : <span className="text-emerald-300">已升至最高等级</span>}
            </div>
          )}
          <div className="flex gap-2">
            {onPickTool && <button type="button" onClick={onPickTool} title="选取同款建造工具"
              className={action + ' border border-white/15 bg-white/5 hover:bg-white/10 ' + (next ? '' : 'flex-1')}>
              <Pipette size={15} />取同款
            </button>}
            {next && <button type="button" disabled={!!next.blockedReason} onClick={() => upgradeServiceBuilding(x, y)}
              className={action + ' flex-1 bg-sky-200 text-slate-950 enabled:hover:bg-sky-100 disabled:bg-white/10 disabled:text-muted-foreground'}>
              <ChevronsUp size={16} />{next.blockedReason || `升级到 ${next.level} 级`}
              <span className="border-l border-current/25 pl-2">{formatMoney(next.cost)}</span>
            </button>}
          </div>
        </footer>
      )}
    </aside>
  );
}
