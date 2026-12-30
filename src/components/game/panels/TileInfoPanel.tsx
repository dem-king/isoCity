'use client';

import React, { useMemo } from 'react';
import { useMessages } from 'gt-next';
import { Tile, BuildingType, TOOL_INFO, Tool } from '@/types/game';
import { buildingName, zoneName } from '@/lib/zh';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { CloseIcon } from '@/components/ui/Icons';
import { useGame } from '@/context/GameContext';
import { StylePicker } from '@/components/game/StylePicker';
import { DEFAULT_BUILDING_STYLE_ID, supportsBuildingStyle } from '@/lib/renderConfig';
import {
  ORIENTATION_LABELS,
  ORIENTATIONS,
  isOrientedDecorType,
  isVehicleGateType,
} from '@/games/isocity/types/orientation';
import { 
  SERVICE_CONFIG, 
  SERVICE_BUILDING_TYPES,
  SERVICE_MAX_LEVEL,
  SERVICE_RANGE_INCREASE_PER_LEVEL,
  SERVICE_UPGRADE_COST_BASE,
  getBuildingEffectSummary,
} from '@/lib/simulation';
import { findParkingLotAt, PARK_AND_RIDE_TYPES } from '@/games/isocity/realism/parking';
import { getParkingSpec, PARKING_KIND_LABELS } from '@/games/isocity/types/parking';
import { resolveRealismConfig } from '@/games/isocity/config/realism';
import { isParkingBuildingType } from '@/games/isocity/types/parking';
import { planBusLines, collectBusDepots, collectBusStops, busFleetSizes } from '@/games/isocity/transit/busNetwork';
import { findInterchangeHubs } from '@/games/isocity/transit/interchange';
import { countRailTiles, findPathOnRails, findRailStations } from '@/components/game/railSystem';
import { MAX_BUSES, MAX_BUSES_MOBILE } from '@/components/game/constants';

interface TileInfoPanelProps {
  tile: Tile;
  services: {
    police: number[][];
    fire: number[][];
    health: number[][];
    education: number[][];
    power: boolean[][];
    water: boolean[][];
  };
  onClose: () => void;
  isMobile?: boolean;
}

export function TileInfoPanel({ 
  tile, 
  services, 
  onClose,
  isMobile = false
}: TileInfoPanelProps) {
  const { x, y } = tile;
  const { state, upgradeServiceBuilding, setBuildingStyle, setBuildingOrientation } = useGame();
  const m = useMessages();
  
  // Check if this is a service building
  const isServiceBuilding = SERVICE_BUILDING_TYPES.has(tile.building.type);

  // 停车场信息：占用 / 需求 / 接入与运营状态 / 特性提示
  const parkingInfo = useMemo(() => {
    const lot = findParkingLotAt(state.parking, x, y);
    if (!lot) return null;
    const spec = getParkingSpec(lot.type);
    const isBike = lot.kind === 'bike';
    let transitNearby = false;
    if (lot.kind === 'parkAndRide') {
      const access = resolveRealismConfig(state.realism).modeChoice.transitAccessTiles;
      const x0 = Math.max(0, lot.x - access);
      const x1 = Math.min(state.gridSize - 1, lot.x + lot.size - 1 + access);
      const y0 = Math.max(0, lot.y - access);
      const y1 = Math.min(state.gridSize - 1, lot.y + lot.size - 1 + access);
      for (let yy = y0; yy <= y1 && !transitNearby; yy++) {
        for (let xx = x0; xx <= x1; xx++) {
          const t = state.grid[yy]?.[xx]?.building.type;
          if (t === 'subway_station' || t === 'rail_station' || t === 'grand_rail_terminal') { transitNearby = true; break; }
        }
      }
    }
    return { lot, spec, isBike, transitNearby };
  }, [state.parking, state.grid, state.gridSize, state.realism, x, y]);

  const isParkingTile = isParkingBuildingType(tile.building.type);
  // 非停车场地块：周边公共停车满足率（停车层写入的停车压力 = 1 - 覆盖率）
  const parkingStress = !isParkingTile ? tile.sim?.parkingStress : undefined;

  // 公交 / 高铁运营信息：线路、配车、站间连通状态与日均客流
  const transitInfo = useMemo(() => {
    const t = tile.building.type;
    const ridership = state.realismMetrics?.transitDailyRidership;
    if (t === 'bus_stop' || t === 'bus_terminal') {
      const lines = planBusLines(state.grid, state.gridSize);
      const fleet = busFleetSizes(lines, isMobile ? MAX_BUSES_MOBILE : MAX_BUSES);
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
  }, [tile.building.type, state.grid, state.gridSize, state.realismMetrics, x, y, isMobile]);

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

  const buildingDescription = TOOL_INFO[tile.building.type as Tool]?.description;
  const effectSummary = useMemo(
    () => getBuildingEffectSummary(tile.building.type, tile.building.level),
    [tile.building.type, tile.building.level]
  );
  const isUnderConstruction = tile.building.constructionProgress !== undefined && tile.building.constructionProgress < 100;

  // 写实层指标（A / L / S / N / ETA / η / 开发申请）
  const realismInfo = useMemo(() => {
    const key = `${x},${y}`;
    let nearestEta = Infinity;
    let nearestEtaType = '';
    let nearestEtaFactor = 1;
    for (const node of state.serviceNodes ?? []) {
      if (node.type === 'power' || node.type === 'water') continue;
      const cache = node.etaCache;
      if (!cache) continue;
      let eta: number | undefined;
      if (cache instanceof Map) eta = cache.get(key);
      else if (typeof cache === 'object') eta = (cache as unknown as Record<string, number>)[key];
      if (eta !== undefined && eta < nearestEta) {
        nearestEta = eta;
        nearestEtaType = node.type;
        nearestEtaFactor = node.eta ?? 1;
      }
    }
    const devApp = (state.devQueue ?? []).find((d) => d.tileX === x && d.tileY === y) ?? null;
    const satisfaction = (state.satisfaction ?? []).find((s) => s.tileKey === key) ?? null;
    return {
      accessibility: tile.sim?.accessibility,
      noise: tile.sim?.noise,
      developScore: tile.sim?.developScore,
      nearestEta: Number.isFinite(nearestEta) ? nearestEta : null,
      nearestEtaType,
      nearestEtaFactor,
      devApp,
      satisfaction,
    };
  }, [state.serviceNodes, state.devQueue, state.satisfaction, tile.sim, x, y]);
  const etaTypeName: Record<string, string> = {
    fire: '消防',
    police: '治安',
    health: '医疗',
    education: '教育',
  };
  const devStatusName: Record<string, string> = {
    queued: '排队中（等待批准）',
    approved: '已批准',
    built: '已批准落地',
    rejected: '被拒绝',
  };

  const RESIDENTIAL_TYPES = useMemo(
    () => new Set(['house_small', 'house_medium', 'mansion', 'apartment_low', 'apartment_high']),
    []
  );

  // Estimate enrolled students from the residential population inside this
  // school's service radius. Higher level schools can teach more students.
  const studentInfo = useMemo(() => {
    const type = tile.building.type;
    if (type !== 'school' && type !== 'university') return null;

    const level = tile.building.level;
    const baseRange = SERVICE_CONFIG[type]?.range ?? 0;
    const range = Math.floor(baseRange * (1 + (level - 1) * SERVICE_RANGE_INCREASE_PER_LEVEL));
    const rangeSq = range * range;

    let servedPopulation = 0;
    const grid = state.grid;
    const size = state.gridSize;
    for (let ny = Math.max(0, y - range); ny <= Math.min(size - 1, y + range); ny++) {
      for (let nx = Math.max(0, x - range); nx <= Math.min(size - 1, x + range); nx++) {
        const dx = nx - x;
        const dy = ny - y;
        if (dx * dx + dy * dy > rangeSq) continue;
        const candidate = grid[ny]?.[nx];
        if (!candidate || !RESIDENTIAL_TYPES.has(candidate.building.type)) continue;
        // Only residents that actually receive education coverage enroll
        const coverage = services.education[ny]?.[nx] ?? 0;
        servedPopulation += candidate.building.population * (coverage / 100);
      }
    }

    const capacity = Math.round((type === 'school' ? 160 : 260) * Math.pow(1.5, level - 1));
    const enrolled = Math.min(capacity, Math.round(servedPopulation * (type === 'school' ? 0.12 : 0.07)));

    return { enrolled, capacity, servedPopulation: Math.round(servedPopulation) };
  }, [tile.building.type, tile.building.level, state.grid, state.gridSize, x, y, services, RESIDENTIAL_TYPES]);
  
  // Calculate upgrade cost and info for service buildings
  const upgradeInfo = useMemo(() => {
    if (!isServiceBuilding) return null;
    
    const buildingType = tile.building.type;
    // Service buildings are also Tools, so we can safely cast
    const baseCost = (TOOL_INFO as Record<string, { cost: number }>)[buildingType]?.cost ?? 0;
    const currentLevel = tile.building.level;
    
    if (currentLevel >= SERVICE_MAX_LEVEL) return null;
    
    const upgradeCost = baseCost * Math.pow(SERVICE_UPGRADE_COST_BASE, currentLevel);
    const canAfford = state.stats.money >= upgradeCost;
    const isUnderConstruction = tile.building.constructionProgress !== undefined && tile.building.constructionProgress < 100;
    const isAbandoned = tile.building.abandoned;
    
    // Get base range and calculate effective range
    const config = SERVICE_CONFIG[buildingType as keyof typeof SERVICE_CONFIG];
    const baseRange = config?.range ?? 0;
    const currentEffectiveRange = Math.floor(baseRange * (1 + (currentLevel - 1) * SERVICE_RANGE_INCREASE_PER_LEVEL));
    const nextEffectiveRange = Math.floor(baseRange * (1 + currentLevel * SERVICE_RANGE_INCREASE_PER_LEVEL));
    
    return {
      cost: upgradeCost,
      canAfford,
      isUnderConstruction,
      isAbandoned,
      currentLevel,
      maxLevel: SERVICE_MAX_LEVEL,
      baseRange,
      currentEffectiveRange,
      nextEffectiveRange,
    };
  }, [isServiceBuilding, tile.building, state.stats.money]);
  
  const handleUpgrade = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!upgradeInfo || !upgradeInfo.canAfford) return;
    const success = upgradeServiceBuilding(x, y);
    if (success) {
      // Optionally add notification here
    }
  };
  
  const handleCardClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };
  
  return (
    <Card 
      data-city-ui="tile-info-panel"
      className={`${isMobile ? 'fixed left-0 right-0 w-full rounded-none border-x-0 border-t border-b z-30' : 'absolute top-4 right-4 w-72 z-50 max-h-[calc(100%-15rem)] overflow-y-auto'}`} 
      style={isMobile ? { top: 'calc(72px + env(safe-area-inset-top, 0px))' } : undefined}
      onClick={handleCardClick}
    >
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-sm font-sans">地块（{x}, {y}）</CardTitle>
        <Button variant="ghost" size="icon-sm" onClick={onClose}>
          <CloseIcon size={14} />
        </Button>
      </CardHeader>
      
      <CardContent className="space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">建筑</span>
          <span>{buildingName(tile.building.type)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">分区</span>
          <Badge variant={
            tile.zone === 'residential' ? 'default' :
            tile.zone === 'commercial' ? 'secondary' :
            tile.zone === 'industrial' ? 'outline' : 'secondary'
          } className={
            tile.zone === 'residential' ? 'bg-green-500/20 text-green-400' :
            tile.zone === 'commercial' ? 'bg-blue-500/20 text-blue-400' :
            tile.zone === 'industrial' ? 'bg-amber-500/20 text-amber-400' : ''
          }>
            {zoneName(tile.zone)}
          </Badge>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">等级</span>
          <span>{tile.building.level}/5</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">人口</span>
          <span>{tile.building.population}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">岗位</span>
          <span>{tile.building.jobs}</span>
        </div>

        {transitInfo && (
          <div className="rounded-md border border-sky-400/25 bg-sky-500/10 p-2.5 space-y-1.5 text-xs" data-city-ui>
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
          <div className="rounded-md border border-amber-400/30 bg-amber-500/10 p-2.5 space-y-1.5 text-xs" data-city-ui>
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
            <div className="rounded-md border border-indigo-400/25 bg-indigo-500/10 p-2.5 space-y-2 text-xs" data-city-ui>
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
                <span className="font-mono">{Math.round(lot.turnover)} {isBike ? '辆次' : '辆次'}</span>
              </div>
              {built && !tile.building.abandoned && !lot.connected && (
                <p className="text-amber-300/90 leading-relaxed">
                  停车场 2 格内没有可通车道路，车辆进不来。请把道路修到停车场旁边。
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

        {parkingStress !== undefined && !parkingInfo && (
          <div className="rounded-md bg-muted/40 p-2 text-xs space-y-1" data-city-ui>
            <div className="flex justify-between">
              <span className="text-muted-foreground">周边公共停车满足率</span>
              <span className={parkingStress > 0.5 ? 'text-red-400' : parkingStress > 0.25 ? 'text-amber-400' : 'text-emerald-400'}>
                {Math.round((1 - parkingStress) * 100)}%
              </span>
            </div>
            {parkingStress > 0.3 && (
              <p className="text-amber-300/90 leading-relaxed">
                周边车位偏紧：车辆会占道违停或绕行寻位，拉低居民满意度。可在 5 格服务半径内增设停车场；「数据视图 → 停车」图层可查看缺口（绿=充足，红=紧缺）。
              </p>
            )}
          </div>
        )}

        {isOrientedDecorType(tile.building.type) && (
          <div className="rounded-md bg-muted/40 p-2">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-muted-foreground">设施朝向</span>
              <span className="text-[10px] text-muted-foreground/70">点击即切换 · 可撤销</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ORIENTATIONS.map((orientation) => {
                const active = (tile.building.orientation ?? 0) === orientation;
                return (
                  <button
                    key={orientation}
                    type="button"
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

        {supportsBuildingStyle(tile.building.type) && (
          <div className="rounded-md bg-muted/40 p-2">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-muted-foreground">建筑风格</span>
              <span className="text-[10px] text-muted-foreground/70">点击即换 · 可撤销</span>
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

        {studentInfo && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">在读学生</span>
            <span className={studentInfo.enrolled > 0 ? 'text-sky-400' : 'text-muted-foreground'}>
              {studentInfo.enrolled} / {studentInfo.capacity}
            </span>
          </div>
        )}

        {(buildingDescription || effectSummary.length > 0) && (
          <div className="rounded-md bg-muted/40 p-2.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">功能作用</span>
              <span className={
                tile.building.onFire ? 'text-red-400' :
                isUnderConstruction ? 'text-amber-400' :
                tile.building.abandoned ? 'text-muted-foreground' : 'text-emerald-400'
              }>
                {tile.building.onFire ? '着火中' :
                 isUnderConstruction ? `施工中 ${Math.floor(tile.building.constructionProgress ?? 0)}%` :
                 tile.building.abandoned ? '已废弃' : '运转中'}
              </span>
            </div>
            {buildingDescription && (
              <p className="text-muted-foreground leading-relaxed">{m(buildingDescription as Parameters<typeof m>[0])}</p>
            )}
            {effectSummary.length > 0 && (
              <ul className="space-y-0.5 text-sky-300/90">
                {effectSummary.map((line, idx) => (
                  <li key={idx}>• {line}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        
        <Separator />
        
        <div className="flex justify-between">
          <span className="text-muted-foreground">电力</span>
          <Badge variant={tile.building.powered ? 'default' : 'destructive'}>
            {tile.building.powered ? '已通电' : '未通电'}
          </Badge>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">供水</span>
          <Badge variant={tile.building.watered ? 'default' : 'destructive'} className={tile.building.watered ? 'bg-cyan-500/20 text-cyan-400' : ''}>
            {tile.building.watered ? '已通水' : '未通水'}
          </Badge>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">地价</span>
          <span>${tile.landValue}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">污染</span>
          <span className={tile.pollution > 50 ? 'text-red-400' : tile.pollution > 25 ? 'text-amber-400' : 'text-green-400'}>
            {Math.round(tile.pollution)}%
          </span>
        </div>

        <Separator />
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">写实指标</div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">可达性 A</span>
            <span className="font-mono">{realismInfo.accessibility ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">噪声 N</span>
            <span className="font-mono">{realismInfo.noise ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">开发评分 S</span>
            <span className="font-mono">{realismInfo.developScore ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">地价 L</span>
            <span className="font-mono">{Math.round(tile.landValue)}</span>
          </div>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-muted-foreground">
            最近服务 ETA{realismInfo.nearestEtaType ? `（${etaTypeName[realismInfo.nearestEtaType] ?? realismInfo.nearestEtaType}）` : ''}
          </span>
          <span className="font-mono">
            {realismInfo.nearestEta !== null
              ? `${realismInfo.nearestEta.toFixed(1)} 分钟 · η ${(realismInfo.nearestEtaFactor * 100).toFixed(0)}%`
              : '—'}
          </span>
        </div>
        {realismInfo.satisfaction && (
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">居住满意度</span>
            <span className="font-mono">
              {realismInfo.satisfaction.score}（通勤 {realismInfo.satisfaction.commuteMin} 分）
            </span>
          </div>
        )}
        {tile.zone !== 'none' && (
          <div className="text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">开发申请</span>
              <span
                className={
                  !realismInfo.devApp
                    ? 'text-muted-foreground'
                    : realismInfo.devApp.status === 'rejected'
                      ? 'text-red-400'
                      : realismInfo.devApp.status === 'built'
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                }
              >
                {realismInfo.devApp
                  ? `${devStatusName[realismInfo.devApp.status]}${realismInfo.devApp.score !== undefined ? `（S=${realismInfo.devApp.score}）` : ''}`
                  : '暂无申请'}
              </span>
            </div>
            {realismInfo.devApp?.rejectReason && (
              <p className="text-[10px] text-red-400/90 mt-0.5 leading-relaxed">
                原因：{realismInfo.devApp.rejectReason}
              </p>
            )}
          </div>
        )}
        
        {tile.building.onFire && (
          <>
            <Separator />
            <div className="flex justify-between text-red-400">
              <span>着火中！</span>
              <span>受损 {Math.round(tile.building.fireProgress)}%</span>
            </div>
          </>
        )}
        
        <Separator />
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">公共服务覆盖</div>
        
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">治安</span>
            <span>{Math.round(services.police[y][x])}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">消防</span>
            <span>{Math.round(services.fire[y][x])}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">医疗</span>
            <span>{Math.round(services.health[y][x])}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">教育</span>
            <span>{Math.round(services.education[y][x])}%</span>
          </div>
        </div>
        
        {upgradeInfo && (
          <>
            <Separator />
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">升级</div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">覆盖范围</span>
                <span className="font-mono">
                  {upgradeInfo.currentEffectiveRange} → {upgradeInfo.nextEffectiveRange} 格
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">升级费用</span>
                <span className={`font-mono ${upgradeInfo.canAfford ? 'text-foreground' : 'text-red-400'}`}>
                  ${upgradeInfo.cost.toLocaleString()}
                </span>
              </div>
              <Button
                onClick={handleUpgrade}
                onMouseDown={(e) => e.stopPropagation()}
                disabled={!upgradeInfo.canAfford || upgradeInfo.isUnderConstruction || upgradeInfo.isAbandoned}
                className="w-full"
                size="sm"
              >
                升级到 {upgradeInfo.currentLevel + 1} 级
              </Button>
              {!upgradeInfo.canAfford && (
                <p className="text-xs text-muted-foreground text-center">
                  资金不足
                </p>
              )}
              {upgradeInfo.isUnderConstruction && (
                <p className="text-xs text-muted-foreground text-center">
                  建筑正在施工
                </p>
              )}
              {upgradeInfo.isAbandoned && (
                <p className="text-xs text-muted-foreground text-center">
                  建筑已废弃
                </p>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
