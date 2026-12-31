'use client';

import React, { useEffect, useState } from 'react';
import { LogOut, UserRound } from 'lucide-react';
import { useAuth, displayNameOf, maskIdentityOf } from '@/context/AuthContext';
import { LoginDialog } from '@/components/auth/LoginDialog';

/**
 * 页头的账号入口：未登录显示「登录 / 注册」，已登录显示头像、昵称与退出按钮。
 * 第三方登录回调失败时自动打开登录弹窗展示原因。
 */
export function AccountMenu() {
  const { status, user, loginError, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (loginError) setOpen(true);
  }, [loginError]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  if (status === 'signedIn' && user) {
    return (
      <div className="flex items-center gap-2.5">
        <span
          title={maskIdentityOf(user) || undefined}
          className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-200/30 bg-amber-200/10 text-amber-100/90"
        >
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <UserRound className="h-3.5 w-3.5" />
          )}
        </span>
        <span className="hidden max-w-[120px] truncate text-[12px] tracking-wide text-white/70 sm:inline">
          {displayNameOf(user)}
        </span>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          title="退出登录"
          className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] tracking-[0.12em] text-white/50 transition-colors hover:border-amber-200/40 hover:text-amber-100 disabled:opacity-50"
        >
          <LogOut className="h-3 w-3" />
          <span>{signingOut ? '退出中…' : '退出'}</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-full border border-amber-200/35 bg-amber-200/[0.08] px-4 py-1.5 text-[11px] tracking-[0.16em] text-amber-100/90 transition-colors hover:border-amber-200/60 hover:bg-amber-200/15"
      >
        <UserRound className="h-3.5 w-3.5" />
        <span>登录 / 注册</span>
      </button>
      {/* 用 key 让每次打开都拿到全新状态的弹窗（无需在 effect 里重置状态） */}
      <LoginDialog key={open ? 'open' : 'closed'} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
