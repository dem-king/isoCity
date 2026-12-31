'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { CloudSession, CloudUser } from '@tencent-ai/workbuddy-cloud-sdk';
import { getCloud } from '@/lib/cloud';
import { flushSavesNow } from '@/lib/saveStorage';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

/** 本应用开放的免费登录方式：WorkBuddy 账号授权登录、微信网页授权登录（均无需短信） */
export type OAuthProvider = 'workbuddy' | 'wechat';

type AuthContextValue = {
  status: AuthStatus;
  user: CloudUser | null;
  /** 授权登录失败（如被拒绝、本地预览不支持）时留给登录弹窗展示的提示 */
  loginError: string | null;
  clearLoginError: () => void;
  /** 发起 WorkBuddy 账号登录（同标签页整页跳转，回调落在站点根路径） */
  startWorkBuddyLogin: () => Promise<string | null>;
  /** 发起微信网页授权登录（同标签页整页跳转，回调落在站点根路径） */
  startWechatLogin: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const IDP_HINT_PROVIDERS: readonly OAuthProvider[] = ['workbuddy', 'wechat'];

/** 授权回调会带回 code/state/provider，处理完必须从地址栏清掉，否则刷新会重放已消费的 code */
function stripOAuthParamsFromUrl(): void {
  const url = new URL(window.location.href);
  for (const key of ['code', 'state', 'provider']) {
    url.searchParams.delete(key);
  }
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

/** 回调落地页必须是站点根路径（静态托管没有 /auth/callback 这类子路径），业务参数原样带上 */
function buildOAuthRedirectUrl(): string {
  const url = new URL(window.location.href);
  url.pathname = '/';
  url.hash = '';
  for (const key of ['code', 'state', 'provider', 'idp_hint']) {
    url.searchParams.delete(key);
  }
  return url.toString();
}

/**
 * 外层访问控制完成登录后会把浏览器带回应用并附上 idp_hint，提示自动发起对应方式的授权。
 * 读取后立刻从地址栏移除，避免重复触发。
 */
function takeIdpHint(): OAuthProvider | null {
  const url = new URL(window.location.href);
  const hint = url.searchParams.get('idp_hint');
  if (!hint) return null;
  url.searchParams.delete('idp_hint');
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  return (IDP_HINT_PROVIDERS as readonly string[]).includes(hint) ? (hint as OAuthProvider) : null;
}

/** 接口异常时的兜底，避免登录恢复阶段卡死在加载页 */
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      }
    );
  });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<CloudSession | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const sessionRef = useRef<CloudSession | null>(null);

  const updateSession = useCallback((next: CloudSession | null) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  // 启动时恢复登录态：先处理授权回调（必须在任何守卫之前），再读本地会话
  useEffect(() => {
    let cancelled = false;
    const cloud = getCloud();

    const restore = async () => {
      const url = new URL(window.location.href);
      const hasCallback = url.searchParams.has('code') || url.searchParams.has('error');

      if (hasCallback) {
        const provider = url.searchParams.get('provider');
        if (provider === 'workbuddy' || provider === 'wechat') {
          const handleCallback =
            provider === 'workbuddy' ? cloud.auth.handleWorkBuddyCallback : cloud.auth.handleWechatWebCallback;
          if (typeof handleCallback !== 'function') {
            stripOAuthParamsFromUrl();
            if (!cancelled) setLoginError('暂时无法使用此方式登录，请稍后重试。');
          } else {
            try {
              const { data, error } = await handleCallback.call(cloud.auth, url.search);
              stripOAuthParamsFromUrl();
              if (error || !data) {
                if (!cancelled) setLoginError(error?.message?.trim() || '登录未完成，请重新尝试。');
              } else if (!cancelled) {
                updateSession(data);
                setLoginError(null);
                setStatus('signedIn');
                return;
              }
            } catch {
              stripOAuthParamsFromUrl();
              if (!cancelled) setLoginError('登录未完成，请重新尝试。');
            }
          }
        } else {
          // 未识别的回调：清掉参数并提示
          stripOAuthParamsFromUrl();
          if (!cancelled) setLoginError('授权回调缺少有效的登录方式，请重新登录。');
        }
      }

      const result = await withTimeout(
        cloud.auth.getSession().catch(() => ({ data: null, error: null })),
        8000,
        { data: null, error: null } as { data: CloudSession | null; error: null }
      );
      if (cancelled) return;
      if (result.data) {
        updateSession(result.data);
        setStatus('signedIn');
        return;
      }

      // 外层访问控制回跳时的自动登录提示（使用后已从地址栏移除，不会循环）
      const hint = takeIdpHint();
      if (hint) {
        try {
          const started = await cloud.auth.signInWithOAuth({ provider: hint, redirectTo: buildOAuthRedirectUrl() });
          if (started.data?.url) {
            window.location.assign(started.data.url);
            return; // 页面即将跳转，保持加载态
          }
        } catch {
          // 自动登录发起失败则回到普通未登录状态，由用户手动点击登录
        }
      }

      updateSession(null);
      setStatus('signedOut');
    };

    void restore();

    // 订阅登录态变化：token 刷新、其它标签页登出等都以 SDK 广播为准
    const unsubscribe = cloud.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT') {
        updateSession(null);
        setStatus('signedOut');
        return;
      }
      if (nextSession) {
        updateSession(nextSession);
        setStatus('signedIn');
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [updateSession]);

  const startWorkBuddyLogin = useCallback(async (): Promise<string | null> => {
    const cloud = getCloud();
    try {
      const { data, error } = await cloud.auth.signInWithOAuth({
        provider: 'workbuddy',
        redirectTo: buildOAuthRedirectUrl(),
      });
      if (error) {
        return error.message?.trim() || 'WorkBuddy 登录暂时不可用，请稍后重试。';
      }
      if (data?.url) {
        // 必须同一标签页跳转：本地 PKCE 证明保存在当前标签页的 sessionStorage 里
        window.location.assign(data.url);
        return null;
      }
      // 空地址：外层访问已经完成授权，直接读取当前会话
      const existing = await cloud.auth.getSession();
      if (existing.data) {
        updateSession(existing.data);
        setLoginError(null);
        setStatus('signedIn');
        return null;
      }
      return 'WorkBuddy 登录未完成，请重试。';
    } catch {
      return 'WorkBuddy 登录暂时不可用，请稍后重试。';
    }
  }, [updateSession]);

  const startWechatLogin = useCallback(async (): Promise<string | null> => {
    const cloud = getCloud();
    try {
      const { data, error } = await cloud.auth.signInWithOAuth({
        provider: 'wechat',
        redirectTo: buildOAuthRedirectUrl(),
      });
      if (error || !data?.url) {
        return error?.message?.trim() || '微信登录暂时不可用，请稍后重试。';
      }
      window.location.assign(data.url);
      return null;
    } catch {
      return '微信登录暂时不可用，请稍后重试。';
    }
  }, []);

  const signOut = useCallback(async () => {
    // 先尽量把还没同步到云端的存档写上去，再退出
    await flushSavesNow(5000);
    try {
      await getCloud().auth.signOut();
    } catch {
      // SDK 在断网时也会清本地登录态，这里不阻塞退出
    }
    updateSession(null);
    setLoginError(null);
    setStatus('signedOut');
  }, [updateSession]);

  const clearLoginError = useCallback(() => setLoginError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: session?.user ?? null,
      loginError,
      clearLoginError,
      startWorkBuddyLogin,
      startWechatLogin,
      signOut,
    }),
    [status, session, loginError, clearLoginError, startWorkBuddyLogin, startWechatLogin, signOut]
  );

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060a11]">
        <div className="flex items-center gap-3 text-xs tracking-[0.3em] text-white/40">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300/70" />
          <span>正在恢复登录状态...</span>
        </div>
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth 必须在 <AuthProvider> 内使用');
  return context;
}

/** 展示用昵称：优先账号昵称，其次手机号/邮箱脱敏，再退到通用称呼 */
export function displayNameOf(user: CloudUser | null): string {
  if (!user) return '玩家';
  if (user.name?.trim()) return user.name.trim();
  if (user.phone) {
    const digits = user.phone.replace(/\D/g, '');
    const tail = digits.slice(-4);
    return tail ? `玩家 ${tail}` : '玩家';
  }
  if (user.email) return user.email.split('@')[0];
  return '玩家';
}

/** 展示用账号标识：手机号/邮箱均脱敏 */
export function maskIdentityOf(user: CloudUser | null): string {
  if (!user) return '';
  if (user.phone) {
    const digits = user.phone.replace(/\D/g, '');
    const local = digits.length > 11 ? digits.slice(-11) : digits;
    if (local.length >= 7) return `${local.slice(0, 3)}****${local.slice(-4)}`;
    return local;
  }
  if (user.email) {
    const [name, domain] = user.email.split('@');
    if (!domain) return user.email;
    const head = name.slice(0, 2);
    return `${head}${name.length > 2 ? '***' : ''}@${domain}`;
  }
  return '';
}
