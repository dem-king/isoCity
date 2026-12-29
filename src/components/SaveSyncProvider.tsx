'use client';

import { useEffect, useState } from 'react';
import { hydrateSavesFromServer } from '@/lib/saveStorage';

/**
 * 在渲染整个应用之前先把服务端存档拉取到本地缓存（localStorage），
 * 保证各页面首次读取存档时拿到的就是多浏览器共享的那一份。
 * 服务不可用时 hydrateSavesFromServer 会静默降级，不会卡住进入游戏。
 */
export function SaveSyncProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    hydrateSavesFromServer().finally(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060a11]">
        <div className="flex items-center gap-3 text-xs tracking-[0.3em] text-white/40">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300/70" />
          <span>加载存档中...</span>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
