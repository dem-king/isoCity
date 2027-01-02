'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle, Loader2, MessageCircle, Sparkles, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const methods = [
  {
    id: 'workbuddy', label: 'WorkBuddy 账号', icon: Sparkles, action: '使用 WorkBuddy 登录',
    hint: '点击后跳转到 WorkBuddy 授权页面，确认授权即可自动回到这里，无需手机号或短信验证码。',
  },
  {
    id: 'wechat', label: '微信登录', icon: MessageCircle, action: '使用微信登录',
    hint: '点击后跳转到微信授权页面，用微信扫码或确认即可登录。授权完成后会自动回到这里。',
  },
] as const;

export function LoginDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { loginError, clearLoginError, startWorkBuddyLogin, startWechatLogin } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const notice = formError || loginError;

  async function login(method: (typeof methods)[number]['id']) {
    if (busy) return;
    setBusy(true);
    setFormError(null);
    const startLogin = method === 'workbuddy' ? startWorkBuddyLogin : startWechatLogin;
    try {
      setFormError(await startLogin());
    } catch {
      setFormError('登录暂时不可用，请稍后重试。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={next => {
      if (!next) {
        clearLoginError();
        onClose();
      }
    }}>
      <DialogContent
        onOpenAutoFocus={() => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={() => opener.current?.focus()}
        className="!mx-auto !my-0 z-[90] max-h-[92dvh] max-w-[440px] gap-5 overflow-y-auto overscroll-contain rounded-[26px] border-white bg-white bg-gradient-to-b from-[#e7f5ff] to-white to-40% p-5 text-[#103466] shadow-[0_24px_92px_rgba(7,42,90,0.25)] sm:p-7"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="text-xl font-bold tracking-normal sm:text-2xl">登录城市账号</DialogTitle>
            <DialogClose aria-label="关闭登录窗口" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-[#446487] transition-colors hover:bg-blue-100 hover:text-[#1769ef]">
              <X size={20} aria-hidden />
            </DialogClose>
          </div>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-[#456180]">
            登录后，城市进度会保存到你的账号。换一台电脑登录，也能接着上次的进度继续建造。
          </DialogDescription>
        </div>

        <Tabs defaultValue="workbuddy" onValueChange={() => setFormError(null)} className="min-w-0">
          <TabsList aria-label="登录方式" className="grid h-auto grid-cols-2 gap-1 rounded-2xl bg-[#eff6ff] p-1 text-[#456180]">
            {methods.map(({ id, label, icon: Icon }) => (
              <TabsTrigger key={id} value={id} disabled={busy}
                className="min-h-11 gap-1.5 rounded-xl px-1 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#105bd5] sm:text-sm">
                <Icon size={16} aria-hidden className="max-[360px]:hidden" />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          {notice && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-800">
              <AlertCircle size={16} aria-hidden className="mt-0.5 shrink-0" />
              <span className="min-w-0 break-words">{notice}</span>
            </div>
          )}

          {methods.map(({ id, action, hint, icon: Icon }) => (
            <TabsContent key={id} value={id} className="mt-5 space-y-4">
              <button
                type="button" onClick={() => login(id)} disabled={busy} aria-busy={busy}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1769ef] text-base font-bold text-white shadow-[0_3px_0_#0f4cbc] transition-colors hover:bg-[#105bd5] disabled:cursor-wait disabled:opacity-70"
              >
                {busy ? <Loader2 size={18} aria-hidden className="motion-safe:animate-spin" /> : <Icon size={18} aria-hidden />}
                {busy ? '正在登录…' : action}
              </button>
              <p className="text-[13px] leading-relaxed text-[#456180]">{hint}</p>
            </TabsContent>
          ))}
        </Tabs>

        <p className="border-t border-[#e1ebf6] pt-4 text-xs leading-relaxed text-[#53708e]">
          登录需要在应用发布后的线上域名下使用。本地开发预览时可以先以游客身份体验。
        </p>
      </DialogContent>
    </Dialog>
  );
}
