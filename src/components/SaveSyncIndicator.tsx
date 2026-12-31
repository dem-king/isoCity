'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Check, RefreshCw, CloudOff } from 'lucide-react';
import { getSaveSyncSnapshot, retrySaveSync, subscribeSaveSync } from '@/lib/saveStorage';

const SYNCED_HINT_DURATION_MS = 2200;

/**
 * 账号云存档的同步状态提示：编辑时短暂显示「同步中」，成功后显示「已同步」约 2 秒后自动隐藏；
 * 同步失败时保留提示，点击即可重试。游客模式不显示。
 */
export function SaveSyncIndicator() {
  const snapshot = useSyncExternalStore(subscribeSaveSync, getSaveSyncSnapshot, getSaveSyncSnapshot);
  // 记录已被计时器隐藏的那次同步时间；新的同步会刷新 lastSyncedAt，提示随之重新出现
  const [dismissedSyncAt, setDismissedSyncAt] = useState<number | null>(null);

  useEffect(() => {
    if (snapshot.status !== 'synced' || snapshot.mode !== 'cloud') return;
    const syncedAt = snapshot.lastSyncedAt;
    const timer = setTimeout(() => setDismissedSyncAt(syncedAt), SYNCED_HINT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [snapshot.status, snapshot.mode, snapshot.lastSyncedAt]);

  if (snapshot.mode !== 'cloud') return null;

  const showSynced =
    snapshot.status === 'synced' &&
    snapshot.lastSyncedAt !== null &&
    dismissedSyncAt !== snapshot.lastSyncedAt;
  const visible = snapshot.status === 'error' || snapshot.status === 'syncing' || showSynced;
  if (!visible) return null;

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

  if (snapshot.status === 'syncing') {
    return (
      <div className="pointer-events-none fixed right-3 top-1/2 z-[70] -translate-y-1/2">
        <div className="flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0b111a]/85 px-3 py-1.5 text-[11px] tracking-[0.08em] text-white/55 shadow-lg backdrop-blur-md">
          <RefreshCw className="h-3 w-3 animate-spin" />
          <span>同步到账号…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed right-3 top-1/2 z-[70] -translate-y-1/2">
      <div className="flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-[#0b111a]/85 px-3 py-1.5 text-[11px] tracking-[0.08em] text-emerald-200/80 shadow-lg backdrop-blur-md">
        <Check className="h-3 w-3" />
        <span>已同步到账号</span>
      </div>
    </div>
  );
}
