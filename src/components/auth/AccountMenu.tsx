'use client';

import { useState } from 'react';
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
      <div className="flex h-11 items-center gap-2 rounded-full bg-white/90 pl-2 pr-1 text-[#143769] shadow-sm">
        <span
          title={maskIdentityOf(user) || undefined}
          className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-blue-600"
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
            <UserRound size={18} />
          )}
        </span>
        <span className="hidden max-w-[120px] truncate text-[12px] tracking-wide font-semibold sm:inline">
          {displayNameOf(user)}
        </span>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          title="退出登录"
          className="flex items-center gap-1 rounded-full px-3 py-2 text-xs transition-colors hover:bg-blue-100 hover:text-blue-700 disabled:opacity-50"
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
        className="flex h-11 items-center gap-2 rounded-full border border-white/70 bg-white/85 px-4 text-sm font-semibold text-[#143769] shadow-[0_4px_14px_rgba(22,79,148,0.07)] transition-colors hover:bg-white hover:text-blue-600 sm:px-5"
      >
        <UserRound size={18} />
        <span>登录 / 注册</span>
      </button>
      {/* 用 key 让每次打开都拿到全新状态的弹窗（无需在 effect 里重置状态） */}
      <LoginDialog key={open || loginError ? 'open' : 'closed'} open={open || Boolean(loginError)} onClose={() => setOpen(false)} />
    </>
  );
}
