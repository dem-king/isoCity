'use client';

import React from 'react';
import { useGame } from '@/context/GameContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { formatMoney } from '@/lib/money';
import {
  SEASON_NAMES,
  WEATHER_NAMES,
  formatClockTime,
} from '@/games/isocity/realism/clock';

function grade(value: number, good: number, mid: number): string {
  if (value >= good) return 'text-emerald-400';
  if (value >= mid) return 'text-amber-400';
  return 'text-red-400';
}

function accidentSummary(total?: number, handled?: number): string {
  if (total == null || handled == null) return '—';
  if (total === 0) return '0/0';
  return `${handled}/${total} (${Math.round(handled / total * 100)}%)`;
}

export function YearbookPanel() {
  const { state, setActivePanel } = useGame();
  const entries = state.yearbook ?? [];
  const metrics = state.realismMetrics;
  const clock = state.clock;
  const sorted = [...entries].reverse();

  return (
    <Dialog open={true} onOpenChange={() => setActivePanel('none')}>
      <DialogContent className="max-w-[960px] max-h-[85vh] grid-cols-1 overflow-y-auto">
        <DialogHeader>
          <DialogTitle>城市年鉴</DialogTitle>
        </DialogHeader>

        {clock && (
          <div className="rounded-md border border-border/60 bg-muted/30 p-3 text-xs space-y-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-muted-foreground">
                当前 {state.year}年{state.month}月{state.day}日 {formatClockTime(clock)}
              </span>
              <span className="text-muted-foreground">{SEASON_NAMES[clock.season]}</span>
              <span className="text-muted-foreground">{state.realism?.features?.weather === false ? '天气已关闭' : WEATHER_NAMES[clock.weather]}</span>
              <Badge variant="secondary" className="text-[10px]">
                {state.realism?.intensity === 'casual' ? '轻松' : state.realism?.intensity === 'hardcore' ? '硬核' : '写实'}
              </Badge>
              <span className="text-muted-foreground">
                资金 {formatMoney(state.stats.money)}
              </span>
            </div>
            {metrics && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                <div>
                  <div className="text-[10px] text-muted-foreground">平均通勤</div>
                  <div>{metrics.avgCommuteMin.toFixed(1)} 分钟</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">峰值拥堵</div>
                  <div className={grade(1 - Math.min(1, metrics.peakCongestion), 0.6, 0.3)}>
                    {(metrics.peakCongestion * 100).toFixed(0)}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">平均可达性</div>
                  <div>{metrics.avgAccessibility.toFixed(1)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">平均噪声</div>
                  <div className={grade(100 - metrics.avgNoise, 50, 25)}>
                    {metrics.avgNoise.toFixed(1)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">电力供需</div>
                  <div className={metrics.powerRatio < 0.999 ? 'text-red-400' : 'text-emerald-400'}>
                    {(metrics.powerRatio * 100).toFixed(0)}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">供水供需</div>
                  <div className={metrics.waterRatio < 0.999 ? 'text-red-400' : 'text-emerald-400'}>
                    {(metrics.waterRatio * 100).toFixed(0)}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">在途出行</div>
                  <div>{metrics.lastTripCount}</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">本月火灾</div>
                  <div>{metrics.monthIncidents}</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">交通事故（处置/总）</div>
                  <div>{accidentSummary(metrics.monthAccidents, metrics.monthAccidentsHandled)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">平均救护耗时</div>
                  <div>{metrics.monthAmbulanceCount > 0
                    ? `${(metrics.monthAmbulanceSeconds / metrics.monthAmbulanceCount).toFixed(1)} 秒`
                    : '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">本月案件</div>
                  <div>
                    {metrics.monthCrimes ?? 0}
                    {(metrics.monthCrimesEscaped ?? 0) > 0 && (
                      <span className="ml-1 text-[10px] text-red-400">逃 {(metrics.monthCrimesEscaped ?? 0)}</span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-foreground">破案率</div>
                  <div
                    className={
                      metrics.monthCrimes > 0
                        ? grade((metrics.monthCrimesResolved ?? 0) / metrics.monthCrimes, 0.7, 0.4)
                        : 'text-muted-foreground'
                    }
                  >
                    {metrics.monthCrimes > 0
                      ? `${Math.round(((metrics.monthCrimesResolved ?? 0) / metrics.monthCrimes) * 100)}%`
                      : '—'}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {sorted.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            还没有年鉴记录。每月首日会自动记录上月的通勤、空气质量、火灾、交通事故与人口迁移等数据。
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-xs">
              <thead>
                <tr className="text-muted-foreground border-b border-border">
                  <th className="text-left py-2 pr-2 font-medium">月份</th>
                  <th className="text-right py-2 px-2 font-medium">人口</th>
                  <th className="text-right py-2 px-2 font-medium">通勤</th>
                  <th className="text-right py-2 px-2 font-medium">空气</th>
                  <th className="text-right py-2 px-2 font-medium">火灾</th>
                  <th className="text-right py-2 px-2 font-medium">消防响应</th>
                  <th className="text-right py-2 px-2 font-medium">交通事故（处置/总）</th>
                  <th className="text-right py-2 px-2 font-medium">平均救护耗时</th>
                  <th className="text-right py-2 px-2 font-medium">案件(破/总)</th>
                  <th className="text-right py-2 px-2 font-medium">迁入/迁出</th>
                  <th className="text-right py-2 pl-2 font-medium">满意度</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {sorted.map((e, idx) => (
                  <tr key={`${e.year}-${e.month}-${idx}`} className="border-b border-border/40">
                    <td className="py-1.5 pr-2 text-left">{e.year}年{e.month}月</td>
                    <td className="py-1.5 px-2 text-right">{e.population.toLocaleString()}</td>
                    <td className="py-1.5 px-2 text-right">{e.avgCommuteMin.toFixed(1)} 分</td>
                    <td className={`py-1.5 px-2 text-right ${grade(e.airQuality, 75, 50)}`}>{e.airQuality}</td>
                    <td className="py-1.5 px-2 text-right">{e.incidents}</td>
                    <td className="py-1.5 px-2 text-right">
                      {e.avgResponseMin > 0 ? `${e.avgResponseMin.toFixed(1)} 分` : '—'}
                    </td>
                    <td className="py-1.5 px-2 text-right">{accidentSummary(e.accidents, e.accidentsHandled)}</td>
                    <td className="py-1.5 px-2 text-right">
                      {e.avgAmbulanceSeconds != null ? `${e.avgAmbulanceSeconds.toFixed(1)} 秒` : '—'}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      {e.crimes !== undefined ? (
                        <span
                          className={
                            e.crimes > 0 && (e.crimesResolved ?? 0) / e.crimes >= 0.7
                              ? 'text-emerald-400'
                              : e.crimes > 0 && (e.crimesResolved ?? 0) / e.crimes < 0.4
                                ? 'text-red-400'
                                : ''
                          }
                        >
                          {e.crimesResolved ?? 0}/{e.crimes}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      <span className="text-emerald-400">+{e.inMigration}</span>
                      <span className="text-muted-foreground"> / </span>
                      <span className="text-red-400">-{e.outMigration}</span>
                    </td>
                    <td className={`py-1.5 pl-2 text-right ${grade(e.satisfaction ?? 50, 70, 50)}`}>
                      {e.satisfaction !== undefined ? Math.round(e.satisfaction) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="text-[10px] text-muted-foreground leading-relaxed">
          交通事故按轻微 1 分、严重 2 分统计，括号内为加权处置率。平均救护耗时按实际出车到处置完成的游戏秒数计算。无记录时显示“—”。
        </div>
      </DialogContent>
    </Dialog>
  );
}
