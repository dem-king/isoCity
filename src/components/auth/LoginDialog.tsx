'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { X, Loader2, AlertCircle, Sparkles, MessageCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

type LoginTab = 'workbuddy' | 'wechat';

/**
 * 登录弹窗：只提供免费、无需短信的登录方式。
 * - WorkBuddy 账号登录（默认）：同标签页跳转授权，回调后自动回到本站
 * - 微信登录：微信授权页扫码/确认，回调后自动回到本站
 */
export function LoginDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { loginError, clearLoginError, startWorkBuddyLogin, startWechatLogin } = useAuth();

  const [tab, setTab] = useState<LoginTab>('workbuddy');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<LoginTab | null>(null);

  const handleClose = useCallback(() => {
    setFormError(null);
    setBusy(null);
    clearLoginError();
    onClose();
  }, [clearLoginError, onClose]);

  // Esc 关闭
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleClose]);

  if (!open) return null;

  const handleWorkBuddy = async () => {
    if (busy) return;
    setBusy('workbuddy');
    setFormError(null);
    const message = await startWorkBuddyLogin();
    setBusy(null);
    if (message) setFormError(message);
  };

  const handleWechat = async () => {
    if (busy) return;
    setBusy('wechat');
    setFormError(null);
    const message = await startWechatLogin();
    setBusy(null);
    if (message) setFormError(message);
  };

  const notice = formError || loginError;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 px-5 backdrop-blur-sm"
      onClick={handleClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-dialog-title"
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-[420px] overflow-hidden rounded-sm border border-white/12 bg-[#0b111a]/95 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)]"
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-[radial-gradient(80%_100%_at_50%_0%,rgba(240,190,110,0.16),transparent_72%)]"
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={handleClose}
          aria-label="关闭登录窗口"
          className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full text-white/40 transition-colors hover:bg-white/10 hover:text-white/80"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative px-7 pb-8 pt-8 sm:px-8">
          <div className="text-[10px] tracking-[0.32em] text-amber-200/70">ACCOUNT</div>
          <h2
            id="login-dialog-title"
            className="mt-2.5 font-display text-[26px] font-light leading-tight tracking-[0.04em] text-white/95"
          >
            登录 ISO 世界
          </h2>
          <p className="mt-2.5 text-[13px] leading-relaxed text-white/50">
            登录后，城市进度会保存到你的账号。换一台电脑登录，也能接着上次的进度继续建造。
          </p>

          {/* 登录方式切换 */}
          <div className="mt-6 grid grid-cols-2 gap-1 rounded-sm border border-white/10 bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('workbuddy');
                setFormError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-sm px-3 py-2 text-[12px] tracking-[0.12em] transition-colors ${
                tab === 'workbuddy' ? 'bg-amber-200/15 text-amber-100' : 'text-white/45 hover:text-white/75'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              WorkBuddy 账号
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('wechat');
                setFormError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-sm px-3 py-2 text-[12px] tracking-[0.12em] transition-colors ${
                tab === 'wechat' ? 'bg-emerald-200/15 text-emerald-100' : 'text-white/45 hover:text-white/75'
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              微信登录
            </button>
          </div>

          {notice && (
            <div className="mt-4 flex items-start gap-2 rounded-sm border border-red-300/25 bg-red-400/10 px-3 py-2.5 text-[12px] leading-relaxed text-red-200/90">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {tab === 'workbuddy' ? (
            <div className="mt-5 space-y-4">
              <button
                type="button"
                onClick={handleWorkBuddy}
                disabled={busy !== null}
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-amber-200/45 bg-amber-200/15 px-6 py-3 text-[13px] font-medium tracking-[0.2em] text-amber-50 transition-colors hover:border-amber-200/70 hover:bg-amber-200/25 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy === 'workbuddy' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                使用 WorkBuddy 登录
              </button>
              <p className="text-[11px] leading-relaxed text-white/40">
                点击后跳转到 WorkBuddy 授权页面，确认授权即可自动回到这里，无需手机号或短信验证码。
              </p>
              <p className="text-[11px] leading-relaxed text-white/30">
                登录需要在应用发布后的线上域名下使用；本地开发预览时可以先以游客身份体验。
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <button
                type="button"
                onClick={handleWechat}
                disabled={busy !== null}
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-emerald-300/40 bg-emerald-300/12 px-6 py-3 text-[13px] font-medium tracking-[0.2em] text-emerald-50 transition-colors hover:border-emerald-300/65 hover:bg-emerald-300/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy === 'wechat' ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
                使用微信登录
              </button>
              <p className="text-[11px] leading-relaxed text-white/40">
                点击后跳转到微信授权页面，用微信扫码或确认即可登录；授权完成后会自动回到这里。
              </p>
              <p className="text-[11px] leading-relaxed text-white/30">
                微信登录同样需要在应用发布后的线上域名下使用；本地开发预览时可以先以游客身份体验。
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
