'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { activateSaveOwner, deactivateSaveOwner, retrySaveSync } from '@/lib/saveStorage';
import { LoaderCircle } from 'lucide-react';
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
      <div className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-sky-200 to-sky-50 px-5 text-[#103466]">
        <div className="w-full max-w-[420px] rounded-[26px] bg-white p-8 text-center shadow-[0_24px_92px_rgba(7,42,90,0.25)]">
          <h2 className="text-2xl font-bold">
            暂时无法读取账号存档
          </h2>
          <p className="mt-3 text-[13px] leading-relaxed text-[#53708e]">{loadError}</p>
          <p className="mt-2 text-[12px] leading-relaxed text-[#53708e]">
            请检查网络后重试，或退出账号使用本机存档。
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={retryLoad}
              className="rounded-xl bg-[#1769ef] px-6 py-3 text-sm font-bold text-white hover:bg-[#105bd5]"
            >
              重试
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="rounded-xl bg-blue-50 px-6 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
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
      <div role="status" className="grid min-h-dvh place-content-center bg-gradient-to-b from-sky-200 to-sky-50">
        <div className="flex items-center gap-3 text-sm font-medium text-[#103466]">
          <LoaderCircle className="size-5 text-[#1769ef] motion-safe:animate-spin" aria-hidden />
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
