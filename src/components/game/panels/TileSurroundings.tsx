'use client';

import { useMemo } from 'react';
import { useGame } from '@/context/GameContext';
import type { Tile } from '@/types/game';
import { zoneName } from '@/lib/zh';
import { terrainLevel, routeLevel } from '@/games/isocity/terrain';
import { terrainBuildError } from '@/games/isocity/terrainBuild';
import { DistrictAddress } from '../DistrictPanel';

const coverage = [
  ['police', '治安'], ['fire', '消防'], ['health', '医疗'], ['education', '教育'],
] as const;

export function TileSurroundings({ tile }: { tile: Tile }) {
  const { x, y } = tile;
  const { state } = useGame();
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

  const terrain = tile.building.type === 'water' ? '水面' : terrainBuildError(state.grid, x, y)
    ? '陡坡' : terrainLevel(tile) > 0 ? '山地' : '平原';
  const metrics = [
    ['地价', '$' + Math.round(tile.landValue)], ['污染', Math.round(tile.pollution) + '%'],
    ['可达性', realismInfo.accessibility], ['噪声', realismInfo.noise],
    ['开发评分', realismInfo.developScore], ['分区', zoneName(tile.zone)],
  ] as const;

  return (
    <>
      <DistrictAddress x={x} y={y} />
      <section>
        <h3 className="mb-3 text-[13px] font-medium">公共服务覆盖</h3>
        <dl className="grid grid-cols-2 gap-x-5 gap-y-3">
          {coverage.map(([key, name]) => {
            const percent = Math.round(state.services[key][y][x]);
            return (
              <div key={key} className="grid grid-cols-2 items-center gap-y-1.5">
                <dt className="text-muted-foreground">{name}</dt>
                <dd className="text-right">{percent}%</dd>
                <dd aria-hidden className="col-span-2 h-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-sky-300" style={{ width: percent + '%' }} />
                </dd>
              </div>
            );
          })}
        </dl>
      </section>
      <dl className="grid grid-cols-2 gap-x-5 gap-y-2.5 border-y border-white/10 py-3.5">
        {metrics.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-1">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={label === '污染' && tile.pollution > 25
              ? tile.pollution > 50 ? 'text-rose-300' : 'text-amber-300' : undefined}>
              {value ?? '—'}
            </dd>
          </div>
        ))}
        <div className="col-span-2 flex justify-between">
          <dt className="text-muted-foreground">地形与高度</dt>
          <dd>{terrain} · {terrainLevel(tile)} 层</dd>
        </div>
        {tile.terrainSpan && (
          <div className="col-span-2 flex justify-between">
            <dt className="text-muted-foreground">{tile.terrainSpan === 'bridge' ? '跨谷桥' : '穿山隧道'}</dt>
            <dd>路面 {Number(routeLevel(tile).toFixed(2))} 层</dd>
          </div>
        )}
      </dl>
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">
          最近服务{realismInfo.nearestEtaType ? `（${etaTypeName[realismInfo.nearestEtaType] ?? realismInfo.nearestEtaType}）` : ''}
        </span>
        <span className="font-mono">
          {realismInfo.nearestEta !== null
            ? `${realismInfo.nearestEta.toFixed(1)} 分钟 · 效率 ${(realismInfo.nearestEtaFactor * 100).toFixed(0)}%`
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
            <p className="text-xs text-red-400/90 mt-0.5 leading-relaxed">
              原因：{realismInfo.devApp.rejectReason}
            </p>
          )}
        </div>
      )}
    </>
  );
}
