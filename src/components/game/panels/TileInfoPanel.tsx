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
