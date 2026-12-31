'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { activateSaveOwner, deactivateSaveOwner, retrySaveSync } from '@/lib/saveStorage';
import { SaveSyncIndicator } from '@/components/SaveSyncIndicator';

/**
 * 账号存档的加载闸门：
 * - 已登录：在渲染页面之前把该账号的云端存档拉取到本机缓存（账号为空时迁移本机游客进度），
 *   保证各页面首次读取存档时拿到的就是账号里的那一份；拉取失败时给出重试入口，不静默进入空存档。
 * - 未登录（游客）：直接进入，使用本机 localStorage 存档。
 */
export function SaveSyncProvider({ children }: { children: React.ReactNode }) {
  const { status, user, signOut } = useAuth();
  const userId = status === 'signedIn' ? user?.id ?? null : null;

  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const previousUserId = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (!userId) {
      // 从已登录回到未登录：清掉该账号在本机的缓存，回到游客存档空间
      if (previousUserId.current) {
        deactivateSaveOwner();
      }
      previousUserId.current = null;
      setLoadError(null);
      setReady(true);
      return;
    }

    setReady(false);
    setLoadError(null);
    activateSaveOwner(userId).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        previousUserId.current = userId;
        setReady(true);
      } else {
        setLoadError(result.error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  // 网络恢复时自动重试尚未同步成功的写入
  useEffect(() => {
    const onOnline = () => retrySaveSync();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  const retryLoad = useCallback(() => setAttempt((value) => value + 1), []);

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }, [signOut]);

  if (userId && loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060a11] px-5">
        <div className="w-full max-w-[420px] rounded-sm border border-white/12 bg-[#0b111a]/95 p-8 text-center shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)]">
          <div className="text-[10px] tracking-[0.32em] text-amber-200/70">SAVE SYNC</div>
          <h2 className="mt-3 font-display text-2xl font-light tracking-[0.04em] text-white/95">
            暂时无法读取账号存档
          </h2>
          <p className="mt-3 text-[13px] leading-relaxed text-white/50">{loadError}</p>
          <p className="mt-2 text-[12px] leading-relaxed text-white/35">
            请检查网络后重试；你的进度仍然安全保存在云端，不会丢失。
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={retryLoad}
              className="rounded-sm border border-amber-200/45 bg-amber-200/15 px-6 py-2.5 text-[12px] font-medium tracking-[0.18em] text-amber-50 transition-colors hover:border-amber-200/70 hover:bg-amber-200/25"
            >
              重试
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="rounded-sm border border-white/15 bg-white/[0.04] px-6 py-2.5 text-[12px] tracking-[0.18em] text-white/65 transition-colors hover:border-white/30 hover:text-white/90 disabled:opacity-50"
            >
              {signingOut ? '退出中…' : '退出登录'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060a11]">
        <div className="flex items-center gap-3 text-xs tracking-[0.3em] text-white/40">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300/70" />
          <span>{userId ? '正在加载账号存档...' : '加载存档中...'}</span>
        </div>
      </div>
    );
  }

  return (
    <>
      {children}
      <SaveSyncIndicator />
    </>
  );
}
