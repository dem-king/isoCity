'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Check, RefreshCw, CloudOff } from 'lucide-react';
import { getSaveSyncSnapshot, retrySaveSync, subscribeSaveSync } from '@/lib/saveStorage';

const SYNCED_HINT_DURATION_MS = 2200;
// 游戏内每几秒就有一次后台自动存档：快速完成的同步不打扰用户，
// 只有明显耗时较长（网络慢 / 积压重试）时才显示「同步中」。
const SYNCING_HINT_DELAY_MS = 1200;

/**
 * 账号云存档的同步状态提示：
 * - 「已同步到账号」只在登录后首次载入存档、以及同步失败后恢复成功时短暂出现约 2 秒，
 *   后台自动存档成功时保持安静，不反复弹提示打断游戏。
 * - 同步耗时较长时显示「同步中」；同步失败时保留提示，点击即可重试。游客模式不显示。
 */
export function SaveSyncIndicator() {
  const snapshot = useSyncExternalStore(subscribeSaveSync, getSaveSyncSnapshot, getSaveSyncSnapshot);
  // 记录已被计时器隐藏的那次提示时间；新的提示（新的 announcedSyncedAt）会再次出现
  const [dismissedNoticeAt, setDismissedNoticeAt] = useState<number | null>(null);
  // 已经持续超过阈值的那一次同步编号；仅在计时器回调里更新，避免无意义的状态重置
  const [slowSyncEpisode, setSlowSyncEpisode] = useState<number | null>(null);

  const noticeAt = snapshot.mode === 'cloud' ? snapshot.announcedSyncedAt : null;

  useEffect(() => {
    if (snapshot.status !== 'synced' || noticeAt === null) return;
    const timer = setTimeout(() => setDismissedNoticeAt(noticeAt), SYNCED_HINT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [snapshot.status, noticeAt]);

  useEffect(() => {
    if (snapshot.mode !== 'cloud' || snapshot.status !== 'syncing') return;
    const episode = snapshot.syncEpisode;
    const timer = setTimeout(() => setSlowSyncEpisode(episode), SYNCING_HINT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [snapshot.mode, snapshot.status, snapshot.syncEpisode]);

  if (snapshot.mode !== 'cloud') return null;

  if (snapshot.status === 'error') {
    return (
      <div className="pointer-events-none fixed right-3 top-1/2 z-[70] -translate-y-1/2">
        <button
          type="button"
          onClick={() => retrySaveSync()}
          title={snapshot.error ?? undefined}
          className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-red-300/35 bg-[#1a0f12]/90 px-3 py-1.5 text-[11px] tracking-[0.08em] text-red-200/90 shadow-lg backdrop-blur-md transition-colors hover:border-red-300/60 hover:bg-[#241317]/95"
        >
          <CloudOff className="h-3 w-3" />
          <span>同步失败 · 点击重试</span>
        </button>
      </div>
    );
  }

  if (snapshot.status === 'syncing' && slowSyncEpisode === snapshot.syncEpisode) {
    return (
      <div className="pointer-events-none fixed right-3 top-1/2 z-[70] -translate-y-1/2">
        <div className="flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0b111a]/85 px-3 py-1.5 text-[11px] tracking-[0.08em] text-white/55 shadow-lg backdrop-blur-md">
          <RefreshCw className="h-3 w-3 animate-spin" />
          <span>同步到账号…</span>
        </div>
      </div>
    );
  }

  const showSynced =
    snapshot.status === 'synced' &&
    noticeAt !== null &&
    dismissedNoticeAt !== noticeAt;
  if (!showSynced) return null;

  return (
    <div className="pointer-events-none fixed right-3 top-1/2 z-[70] -translate-y-1/2">
      <div className="flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-[#0b111a]/85 px-3 py-1.5 text-[11px] tracking-[0.08em] text-emerald-200/80 shadow-lg backdrop-blur-md">
        <Check className="h-3 w-3" />
        <span>已同步到账号</span>
      </div>
    </div>
  );
}
