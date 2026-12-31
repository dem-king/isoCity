'use client';

import { speedMultiplierFor } from './speedMultiplier';
import React, { useEffect, useState } from 'react';
import { FireIcon, SafetyIcon } from '@/components/ui/Icons';
import type { Tile } from '@/types/game';
import {
  getCrimeDescription,
  getCrimeName,
  getFireDescriptionForTile,
  getFireNameForTile,
  type CrimeType,
} from './incidentData';
import {
  CRIME_SEVERITY_LABEL,
  hasOperationalPoliceStation,
  policeSceneSeconds,
  type CrimeIncident,
} from '@/games/isocity/realism/crimeWatch';
import type { EmergencyVehicle } from './types';

export interface HoveredIncidentInfo {
  x: number;
  y: number;
  type: 'fire' | 'crime';
  crimeType?: CrimeType;
  screenX: number;
  screenY: number;
}

interface IncidentTooltipProps {
  incident: HoveredIncidentInfo;
  incidentsRef: React.MutableRefObject<Map<string, CrimeIncident>>;
  vehiclesRef: React.MutableRefObject<EmergencyVehicle[]>;
  grid: Tile[][];
  gridSize: number;
  /** 当前模拟速度 0~3，用于把游戏内 ETA 折算成玩家感知的真实秒 */
  gameSpeed: number;
}

const SEVERITY_BADGE: Record<string, string> = {
  low: 'bg-slate-500/25 text-slate-300',
  medium: 'bg-amber-500/25 text-amber-300',
  high: 'bg-orange-500/25 text-orange-300',
  critical: 'bg-red-500/25 text-red-300',
};

/** 警车距离到场还剩多少真实秒 */
function policeEtaSeconds(vehicle: EmergencyVehicle, speedMultiplier: number): number {
  const remainingTiles = Math.max(0, vehicle.path.length - 1 - vehicle.pathIndex - vehicle.progress);
  const perSecond = Math.max(0.01, vehicle.speed * speedMultiplier);
  return remainingTiles / perSecond;
}

interface CrimeStatus {
  text: string;
  className: string;
  /** 进度条 0..1：出警中/处置中为已完成比例，等待中为嫌疑人剩余时间比例 */
  bar: number;
  barClass: string;
}

export function resolveCrimeStatus(
  incident: CrimeIncident,
  vehicle: EmergencyVehicle | null,
  stationAvailable: boolean,
  speedMultiplier: number
): CrimeStatus {
  if (vehicle?.state === 'dispatching') {
    const eta = speedMultiplier > 0 ? Math.max(1, Math.ceil(policeEtaSeconds(vehicle, speedMultiplier))) : null;
    const totalTiles = Math.max(1, vehicle.path.length - 1);
    return {
      text: eta === null ? '警车已出动 · 游戏已暂停' : `警车已出动 · 约 ${eta} 秒后到场`,
      className: 'text-sky-300',
      bar: Math.min(1, Math.max(0, (vehicle.pathIndex + vehicle.progress) / totalTiles)),
      barClass: 'bg-sky-400',
    };
  }

  if (vehicle?.state === 'responding') {
    const sceneSeconds = policeSceneSeconds(incident.severity);
    const remain = Math.max(0, Math.ceil(sceneSeconds - vehicle.respondTime));
    return {
      text: `警方现场处置中 · 剩余 ${remain} 秒`,
      className: 'text-emerald-300',
      bar: Math.min(1, Math.max(0, vehicle.respondTime / sceneSeconds)),
      barClass: 'bg-emerald-400',
    };
  }

  if (incident.vehicleId !== null) {
    // 已派警但车辆对象暂时不在列表里（换帧/重置瞬间）：按已出警展示
    return {
      text: '警车已出动 · 正在赶来',
      className: 'text-sky-300',
      bar: 0.5,
      barClass: 'bg-sky-400',
    };
  }

  const remain = Math.max(0, Math.ceil(incident.timeRemaining));
  const bar = incident.totalTime > 0 ? Math.max(0, Math.min(1, incident.timeRemaining / incident.totalTime)) : 0;
  if (!stationAvailable) {
    return {
      text: `无可用警察局（需建成、通电）· ${remain} 秒后逃离`,
      className: 'text-red-300',
      bar,
      barClass: 'bg-red-400',
    };
  }
  return {
    text: `等待出警 · 嫌疑人 ${remain} 秒后逃离`,
    className: 'text-amber-300',
    bar,
    barClass: 'bg-amber-400',
  };
}

interface CrimeSnapshot {
  found: boolean;
  incident: CrimeIncident | null;
  vehicle: EmergencyVehicle | null;
  stationAvailable: boolean;
}

const EMPTY_SNAPSHOT: CrimeSnapshot = { found: false, incident: null, vehicle: null, stationAvailable: false };

/**
 * 事件悬停提示：火灾沿用原有展示；治安案件会实时刷新
 * （倒计时 / 警车 ETA / 现场处置进度 / 无可用警局提示），
 * 定时器只驱动本组件重渲染，不触碰画布主组件。
 */
export function IncidentTooltip({
  incident,
  incidentsRef,
  vehiclesRef,
  grid,
  gridSize,
  gameSpeed,
}: IncidentTooltipProps) {
  const isCrime = incident.type === 'crime';
  const [snapshot, setSnapshot] = useState<CrimeSnapshot | null>(null);

  useEffect(() => {
    if (!isCrime) return;
    const key = `${incident.x},${incident.y}`;
    const read = () => {
      const record = incidentsRef.current.get(key);
      if (!record) {
        setSnapshot(EMPTY_SNAPSHOT);
        return;
      }
      const vehicle =
        record.vehicleId !== null ? vehiclesRef.current.find((v) => v.id === record.vehicleId) ?? null : null;
      const stationAvailable = vehicle !== null ? true : hasOperationalPoliceStation(grid, gridSize);
      setSnapshot({ found: true, incident: record, vehicle, stationAvailable });
    };
    read();
    const timer = window.setInterval(read, 250);
    return () => window.clearInterval(timer);
  }, [isCrime, incident.x, incident.y, incidentsRef, vehiclesRef, grid, gridSize]);

  const tooltipWidth = 220;
  const padding = 16;
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1920;
  const wouldOverflowRight = incident.screenX + padding + tooltipWidth > viewportWidth - padding;
  const left = wouldOverflowRight ? incident.screenX - tooltipWidth - padding : incident.screenX + padding;

  const live = isCrime ? snapshot?.incident ?? null : null;
  // 悬停期间案件被处置/嫌疑人逃脱：案件图标已消失，提示一并收起
  if (isCrime && (!snapshot || !snapshot.found || !live)) return null;

  const status =
    live && snapshot
      ? resolveCrimeStatus(live, snapshot.vehicle, snapshot.stationAvailable, speedMultiplierFor(gameSpeed))
      : null;

  const title = isCrime
    ? live
      ? getCrimeName(live.type)
      : ''
    : getFireNameForTile(incident.x, incident.y);

  const description = isCrime
    ? live
      ? getCrimeDescription(live.type)
      : ''
    : getFireDescriptionForTile(incident.x, incident.y);

  return (
    <div className="fixed pointer-events-none z-[100]" style={{ left, top: incident.screenY - 8 }}>
      <div className="bg-sidebar border border-sidebar-border rounded-md shadow-lg px-3 py-2 w-[240px]">
        {/* Header */}
        <div className="flex gap-2 items-center mb-1">
          {isCrime ? (
            <SafetyIcon size={14} className="text-blue-400" />
          ) : (
            <FireIcon size={14} className="text-red-400" />
          )}
          <span className="text-xs font-semibold text-sidebar-foreground">{title}</span>
          {live && (
            <span
              className={`ml-auto text-[10px] leading-none px-1.5 py-0.5 rounded ${SEVERITY_BADGE[live.severity] ?? SEVERITY_BADGE.medium}`}
            >
              {CRIME_SEVERITY_LABEL[live.severity]}
            </span>
          )}
        </div>

        {/* Description */}
        <p className="text-[11px] text-muted-foreground leading-tight">{description}</p>

        {/* 治安处置状态 */}
        {status && live && (
          <div className="mt-2 pt-2 border-t border-sidebar-border/50 space-y-1">
            <div className={`flex items-center gap-1.5 text-[11px] leading-tight ${status.className}`}>
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-current animate-pulse shrink-0" />
              <span>{status.text}</span>
            </div>
            <div className="h-1 w-full rounded-full bg-sidebar-border/60 overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-200 ${status.barClass}`}
                style={{ width: `${Math.round(Math.min(1, Math.max(0, status.bar)) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Location */}
        <div className="mt-1.5 pt-1.5 border-t border-sidebar-border/50 text-[10px] text-muted-foreground/60 font-mono">
          ({incident.x}, {incident.y})
        </div>
      </div>
    </div>
  );
}
