/**
 * 存档存储封装（账号云存档 + 本机缓存）
 *
 * 对游戏代码保持原来的同步接口（saveGet / saveSet / saveRemove），内部按登录状态分流：
 * - 未登录（游客）：读写浏览器 localStorage 原生的存档键，纯本机保存，行为与最初版本一致。
 * - 已登录：读写带账号前缀的本机缓存键，并在后台把每次改动同步到云端 `city_saves` 表
 *   （按 owner_id + RLS 隔离，客户端不传 owner_id）。登录时先从云端拉取，因此换一台电脑
 *   登录同一个账号，就能接着上次的进度继续建造。
 * - 首次登录且账号下还没有任何存档时，会把本机游客进度整体迁移到账号。
 *
 * 写队列每个存档键只保留最后一次写入，顺序发送，失败自动重试；重试耗尽后保留在本机并
 * 通过订阅状态提示用户重试，不静默丢数据。
 */

import { getCloud, SAVES_TABLE } from '@/lib/cloud';

const EXACT_SAVE_KEYS = [
  'isocity-game-state', // 当前城市自动存档
  'isocity-saved-city', // 查看分享城市前的备份
  'isocity-saved-cities-index', // 多城市存档索引
  'coaster-tycoon-state', // IsoCoaster 当前乐园自动存档
  'coaster-saved-parks-index', // IsoCoaster 多乐园存档索引
];

const SAVE_KEY_PATTERN = /^(isocity-city-|coaster-park-)[A-Za-z0-9_-]{1,128}$/;

export function isSaveKey(key: string): boolean {
  return EXACT_SAVE_KEYS.includes(key) || SAVE_KEY_PATTERN.test(key);
}

// ---------------------------------------------------------------------------
// 同步状态（供 UI 订阅）
// ---------------------------------------------------------------------------

export type SaveSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export type SaveSyncSnapshot = {
  mode: 'guest' | 'cloud';
  status: SaveSyncStatus;
  pending: number;
  lastSyncedAt: number | null;
  error: string | null;
};

let snapshot: SaveSyncSnapshot = {
  mode: 'guest',
  status: 'idle',
  pending: 0,
  lastSyncedAt: null,
  error: null,
};

const listeners = new Set<() => void>();

function publish(patch: Partial<SaveSyncSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // 单个订阅者出错不影响其它订阅者
    }
  });
}

export function subscribeSaveSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSaveSyncSnapshot(): SaveSyncSnapshot {
  return snapshot;
}

// ---------------------------------------------------------------------------
// 本机读写：物理键按登录账号隔离
// ---------------------------------------------------------------------------

const USER_CACHE_PREFIX = 'isocity:cache:';
const MAX_AUTO_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1500;

/** 当前同步归属的账号；null 表示游客（直接使用原生存档键） */
let activeUserId: string | null = null;

function physicalKey(logicalKey: string): string {
  return activeUserId ? `${USER_CACHE_PREFIX}${activeUserId}:${logicalKey}` : logicalKey;
}

function listUserCacheKeys(userId: string): string[] {
  const prefix = `${USER_CACHE_PREFIX}${userId}:`;
  const keys: string[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(prefix)) keys.push(key);
    }
  } catch {
    // localStorage 不可用
  }
  return keys;
}

/** 收集游客存档（原生键） */
function readGuestSaves(): Record<string, string> {
  const entries: Record<string, string> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && isSaveKey(key)) {
        const value = window.localStorage.getItem(key);
        if (value !== null) entries[key] = value;
      }
    }
  } catch {
    // 忽略
  }
  return entries;
}

function clearGuestSaves(): void {
  try {
    for (const key of Object.keys(readGuestSaves())) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // 忽略
  }
}

/**
 * 用云端数据整体替换某账号的本机缓存。返回是否发生变更以及缓存是否完整写入
 * （浏览器配额不足时写不完整，需要调用方决定是否继续）。
 */
function writeUserCache(userId: string, entries: Record<string, string>): { changed: boolean; complete: boolean } {
  const prefix = `${USER_CACHE_PREFIX}${userId}:`;
  let changed = false;
  try {
    const desired = new Map<string, string>();
    for (const [key, value] of Object.entries(entries)) desired.set(prefix + key, value);

    for (const physical of listUserCacheKeys(userId)) {
      if (!desired.has(physical)) {
        window.localStorage.removeItem(physical);
        changed = true;
      }
    }

    for (const [physical, value] of desired) {
      if (window.localStorage.getItem(physical) === value) continue;
      try {
        window.localStorage.setItem(physical, value);
        changed = true;
      } catch (error) {
        // 配额不足：先清掉该账号旧缓存再整体重写一次
        console.warn('[saveSync] 本机缓存写入失败，尝试清理旧缓存后重试:', error);
        for (const old of listUserCacheKeys(userId)) window.localStorage.removeItem(old);
        changed = true;
        for (const [p, v] of desired) window.localStorage.setItem(p, v);
        break;
      }
    }
    return { changed, complete: true };
  } catch (error) {
    console.warn('[saveSync] 写入本机账号缓存失败:', error);
    return { changed, complete: false };
  }
}

export function saveGet(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(physicalKey(key));
  } catch {
    return null;
  }
}

/** 写入本机缓存并排队同步到云端。localStorage 配额溢出时会抛出异常，交由调用方处理。 */
export function saveSet(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(physicalKey(key), value);
  if (activeUserId && isSaveKey(key)) {
    pendingWrites.set(key, value);
    publish({ pending: pendingWrites.size, status: 'syncing', error: null });
    scheduleFlush(0);
  }
}

/** 删除本机缓存并排队删除云端存档。 */
export function saveRemove(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(physicalKey(key));
  } catch {
    // 忽略本地删除失败（隐私模式等）
  }
  if (activeUserId && isSaveKey(key)) {
    pendingWrites.set(key, null);
    publish({ pending: pendingWrites.size, status: 'syncing', error: null });
    scheduleFlush(0);
  }
}

// ---------------------------------------------------------------------------
// 云端写队列
// ---------------------------------------------------------------------------

const pendingWrites = new Map<string, string | null>();
let flushing = false;
let flushRequested = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let consecutiveFailures = 0;
/** 游客存档迁移上传失败后置位：后续补传成功时再把本机游客键清掉 */
let clearGuestAfterFlush = false;

function scheduleFlush(delayMs: number): void {
  if (delayMs > 0) {
    if (!retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = null;
        void flushPendingWrites();
      }, delayMs);
    }
    return;
  }
  if (flushing) {
    flushRequested = true;
    return;
  }
  void flushPendingWrites();
}

async function sendWrite(key: string, value: string | null): Promise<boolean> {
  const database = getCloud().database;
  if (value === null) {
    const { error } = await database.from(SAVES_TABLE).delete().eq('save_key', key);
    return !error;
  }
  const { error } = await database
    .from(SAVES_TABLE)
    .upsert({ save_key: key, value, updated_at: new Date().toISOString() }, { onConflict: 'owner_id,save_key' });
  return !error;
}

async function flushPendingWrites(): Promise<boolean> {
  if (flushing) return false;
  if (!activeUserId || pendingWrites.size === 0) return pendingWrites.size === 0;

  const owner = activeUserId;
  flushing = true;
  publish({ status: 'syncing', pending: pendingWrites.size, error: null });
  try {
    while (pendingWrites.size > 0) {
      if (activeUserId !== owner) return false;
      const [key, value] = pendingWrites.entries().next().value as [string, string | null];
      let ok = false;
      try {
        ok = await sendWrite(key, value);
      } catch {
        ok = false;
      }
      if (activeUserId !== owner) return false;
      if (!ok) {
        consecutiveFailures += 1;
        if (consecutiveFailures <= MAX_AUTO_RETRIES) {
          publish({ status: 'syncing', pending: pendingWrites.size });
          scheduleFlush(RETRY_BASE_DELAY_MS * consecutiveFailures);
        } else {
          consecutiveFailures = 0;
          publish({ status: 'error', pending: pendingWrites.size, error: '存档已保存在本机，但同步到账号失败' });
        }
        return false;
      }
      // 发送期间同键可能又有更新的写入，别把新的删掉
      if (pendingWrites.get(key) === value) pendingWrites.delete(key);
      consecutiveFailures = 0;
      publish({ pending: pendingWrites.size });
    }

    if (clearGuestAfterFlush) {
      clearGuestAfterFlush = false;
      clearGuestSaves();
    }
    publish({ status: 'synced', pending: 0, error: null, lastSyncedAt: Date.now() });
    return true;
  } finally {
    flushing = false;
    if (flushRequested) {
      flushRequested = false;
      if (pendingWrites.size > 0 && activeUserId === owner) void flushPendingWrites();
    }
  }
}

/** 手动重试同步（UI 上「同步失败 · 点击重试」调用） */
export function retrySaveSync(): void {
  if (!activeUserId) return;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  consecutiveFailures = 0;
  if (pendingWrites.size > 0) {
    publish({ status: 'syncing', error: null, pending: pendingWrites.size });
    scheduleFlush(0);
  }
}

/** 尽量把队列里的写入发完（退出登录前调用），返回是否全部同步成功 */
export async function flushSavesNow(timeoutMs = 5000): Promise<boolean> {
  if (typeof window === 'undefined') return true;
  if (!activeUserId || pendingWrites.size === 0) return true;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  const deadline = Date.now() + timeoutMs;
  while (pendingWrites.size > 0 && Date.now() < deadline) {
    if (flushing) {
      await new Promise((resolve) => setTimeout(resolve, 60));
      continue;
    }
    const before = pendingWrites.size;
    await flushPendingWrites();
    if (pendingWrites.size > 0 && pendingWrites.size === before) break; // 本轮失败，不再空等
  }
  return pendingWrites.size === 0;
}

// ---------------------------------------------------------------------------
// 登录 / 退出时的账号切换
// ---------------------------------------------------------------------------

export type ActivateSavesResult =
  | { ok: true; changed: boolean; migrated: boolean }
  | { ok: false; error: string };

let activationInFlight: { userId: string; promise: Promise<ActivateSavesResult> } | null = null;

async function fetchCloudSaves(): Promise<{ ok: true; entries: Record<string, string> } | { ok: false; error: string }> {
  try {
    const { data, error } = await getCloud().database.from(SAVES_TABLE).select('save_key, value');
    if (error) {
      return { ok: false, error: error.message?.trim() || '读取账号存档失败' };
    }
    const entries: Record<string, string> = {};
    if (Array.isArray(data)) {
      for (const row of data as Array<{ save_key?: unknown; value?: unknown }>) {
        if (typeof row?.save_key === 'string' && typeof row?.value === 'string' && isSaveKey(row.save_key)) {
          entries[row.save_key] = row.value;
        }
      }
    }
    return { ok: true, entries };
  } catch (error) {
    return { ok: false, error: error instanceof Error && error.message ? error.message : '读取账号存档失败' };
  }
}

function resetQueue(): void {
  pendingWrites.clear();
  consecutiveFailures = 0;
  flushRequested = false;
  clearGuestAfterFlush = false;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

async function activateInternal(userId: string): Promise<ActivateSavesResult> {
  // 先记住浏览器里的游客存档（原生键），登录过程中它们不会被改动
  const guestEntries = readGuestSaves();

  const pulled = await fetchCloudSaves();
  if (!pulled.ok) {
    return { ok: false, error: pulled.error };
  }

  resetQueue();
  activeUserId = userId;

  const cloudKeys = Object.keys(pulled.entries);
  if (cloudKeys.length > 0) {
    // 账号已有云端存档：以云端为准覆盖本机缓存
    const written = writeUserCache(userId, pulled.entries);
    if (!written.complete) {
      activeUserId = null;
      return { ok: false, error: '本机浏览器存储空间不足，无法缓存账号存档。请清理浏览器存储后重试。' };
    }
    publish({ mode: 'cloud', status: 'synced', pending: 0, error: null, lastSyncedAt: Date.now() });
    return { ok: true, changed: written.changed, migrated: false };
  }

  const guestKeys = Object.keys(guestEntries);
  if (guestKeys.length > 0) {
    // 账号还没有任何存档：把本机游客进度迁移进账号
    const written = writeUserCache(userId, guestEntries);
    if (!written.complete) {
      activeUserId = null;
      return { ok: false, error: '本机浏览器存储空间不足，无法缓存账号存档。请清理浏览器存储后重试。' };
    }
    const now = new Date().toISOString();
    const payload = guestKeys.map((key) => ({ save_key: key, value: guestEntries[key], updated_at: now }));
    let uploadOk = false;
    try {
      const { error } = await getCloud()
        .database
        .from(SAVES_TABLE)
        .upsert(payload, { onConflict: 'owner_id,save_key' });
      uploadOk = !error;
    } catch {
      uploadOk = false;
    }
    if (uploadOk) {
      clearGuestSaves();
      publish({ mode: 'cloud', status: 'synced', pending: 0, error: null, lastSyncedAt: Date.now() });
    } else {
      // 上传失败：本机账号缓存已有一份，同时排队重试，游客键等补传成功后再清
      for (const key of guestKeys) pendingWrites.set(key, guestEntries[key]);
      clearGuestAfterFlush = true;
      publish({
        mode: 'cloud',
        status: 'error',
        pending: pendingWrites.size,
        error: '本地进度已载入，但上传到账号失败',
      });
    }
    return { ok: true, changed: written.changed, migrated: true };
  }

  // 账号与游客都没有存档：全新开始
  const written = writeUserCache(userId, {});
  publish({ mode: 'cloud', status: 'synced', pending: 0, error: null, lastSyncedAt: Date.now() });
  return { ok: true, changed: written.changed, migrated: false };
}

/**
 * 切换到某个账号的存档空间：拉取云端存档填充本机缓存；账号为空时迁移本机游客进度。
 */
export function activateSaveOwner(userId: string): Promise<ActivateSavesResult> {
  if (activationInFlight) {
    if (activationInFlight.userId === userId) return activationInFlight.promise;
    const previous = activationInFlight.promise;
    const chained = previous.catch(() => undefined).then(() => activateInternal(userId));
    activationInFlight = { userId, promise: chained };
    chained.finally(() => {
      if (activationInFlight?.promise === chained) activationInFlight = null;
    });
    return chained;
  }
  const promise = activateInternal(userId);
  activationInFlight = { userId, promise };
  promise.finally(() => {
    if (activationInFlight?.promise === promise) activationInFlight = null;
  });
  return promise;
}

/** 退出登录：清掉该账号在本机的缓存，回到游客存档空间 */
export function deactivateSaveOwner(): void {
  const userId = activeUserId;
  activeUserId = null;
  resetQueue();
  if (userId) {
    try {
      for (const key of listUserCacheKeys(userId)) window.localStorage.removeItem(key);
    } catch {
      // 忽略
    }
  }
  publish({ mode: 'guest', status: 'idle', pending: 0, error: null, lastSyncedAt: null });
}

// ---------------------------------------------------------------------------
// 切回页面时刷新（登录状态下从云端拉最新，避免旧数据覆盖未同步的本地修改）
// ---------------------------------------------------------------------------

const refreshingPromises = new Map<string, Promise<boolean>>();

export async function refreshSavesFromServer(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const userId = activeUserId;
  if (!userId) return false;
  if (flushing || pendingWrites.size > 0) return false;

  const existing = refreshingPromises.get(userId);
  if (existing) return existing;

  const task = (async () => {
    const pulled = await fetchCloudSaves();
    if (!pulled.ok) return false;
    if (activeUserId !== userId) return false;
    if (flushing || pendingWrites.size > 0) return false; // 拉取期间又有新写入，跳过这次覆盖
    if (Object.keys(pulled.entries).length === 0) return false;
    const written = writeUserCache(userId, pulled.entries);
    if (written.changed) {
      publish({ lastSyncedAt: Date.now() });
    }
    return written.changed;
  })().finally(() => {
    refreshingPromises.delete(userId);
  });

  refreshingPromises.set(userId, task);
  return task;
}
