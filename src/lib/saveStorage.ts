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

import { compressToUTF16 } from 'lz-string';
import { getCloud, SAVES_TABLE } from '@/lib/cloud';
import { compactCitizenData, ensureCitySaveId, localCitizenData, restoreCitizenData, splitLegacyCitySave, withoutCitizenFeed } from '@/lib/citySaveSnapshot';
import { serializeAndCompressAsync } from '@/lib/saveWorkerManager';
import type { GameState, SavedCityMeta } from '@/types/game';

const CITY_INDEX_KEY = 'isocity-saved-cities-index';
const EXACT_SAVE_KEYS = [
  'isocity-game-state', // 当前城市自动存档
  'isocity-saved-city', // 查看分享城市前的备份
  CITY_INDEX_KEY, // 多城市存档索引
];

const SAVE_KEY_PATTERN = /^isocity-city-[A-Za-z0-9_-]{1,128}$/;

// 放在对应存档的物理键旁，包含账号前缀；后缀含冒号，不能命中云同步白名单。
const CITIZEN_SUFFIX = ':citizen';
function isCitySnapshot(key: string): boolean {
  return key !== CITY_INDEX_KEY && isSaveKey(key);
}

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
  /** 最近一次成功同步的时间（包含后台自动存档，仅用于状态记录，不直接触发提示） */
  lastSyncedAt: number | null;
  /**
   * 值得明确告知用户的「已同步」时间：仅在登录后首次载入存档、以及同步失败后恢复成功时刷新。
   * 游戏内每 5 秒一次的后台自动存档不会改动它，避免反复弹「已同步」打断体验。
   */
  announcedSyncedAt: number | null;
  /** 第几次进入「同步中」状态的自增编号；同一次同步期间保持不变，离开「同步中」归零 */
  syncEpisode: number;
  error: string | null;
};

let snapshot: SaveSyncSnapshot = {
  mode: 'guest',
  status: 'idle',
  pending: 0,
  lastSyncedAt: null,
  announcedSyncedAt: null,
  syncEpisode: 0,
  error: null,
};

let nextSyncEpisode = 1;

/** 进入 error 状态后置位：之后第一次同步成功时需要重新提示「已同步」 */
let awaitingErrorRecovery = false;

const listeners = new Set<() => void>();

function publish(patch: Partial<SaveSyncSnapshot>): void {
  const next = { ...snapshot, ...patch };
  if (next.status === 'syncing' && snapshot.status !== 'syncing') {
    next.syncEpisode = nextSyncEpisode;
    nextSyncEpisode += 1;
  } else if (next.status !== 'syncing') {
    next.syncEpisode = 0;
  }
  snapshot = next;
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
let ownerRevision = 0;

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
function readGuestSaves(local?: Map<string, string>): Record<string, string> {
  const entries: Record<string, string> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && isSaveKey(key)) {
        const value = window.localStorage.getItem(key);
        if (value !== null) entries[key] = value;
        if (value !== null && local && isCitySnapshot(key)) {
          const extra = window.localStorage.getItem(key + CITIZEN_SUFFIX);
          if (extra) local.set(key, extra);
        }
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
      if (isCitySnapshot(key)) window.localStorage.removeItem(key + CITIZEN_SUFFIX);
    }
  } catch {
    // 忽略
  }
}

function outOfQuota(error: unknown): boolean {
  return error instanceof DOMException &&
    (error.name === 'QuotaExceededError' || error.code === 22 || error.code === 1014);
}

function writeLocalCitizenData(physical: string, value: string | null): void {
  try {
    if (value) window.localStorage.setItem(physical, value);
    else window.localStorage.removeItem(physical);
  } catch (error) {
    if (value && outOfQuota(error)) {
      try {
        const packed = compactCitizenData(value);
        if (packed) return window.localStorage.setItem(physical, packed);
      } catch { /* 压缩后仍放不下，保留已经写入的城市进度。 */ }
    }
    // 不能让过期的本机记录覆盖新存档。
    try { window.localStorage.removeItem(physical); } catch { /* 存储不可用 */ }
  }
}

/**
 * 用云端数据整体替换某账号的本机缓存。返回是否发生变更以及缓存是否完整写入
 * （浏览器配额不足时写不完整，需要调用方决定是否继续）。
 */
function writeUserCache(
  userId: string,
  entries: Record<string, string>,
  guestExtras?: Map<string, string>,
): { changed: boolean; complete: boolean } {
  const prefix = `${USER_CACHE_PREFIX}${userId}:`;
  let changed = false;
  try {
    const desired = new Map<string, string>();
    const extras = new Map<string, string>();
    for (const [key, value] of Object.entries(entries)) {
      const physical = prefix + key;
      desired.set(physical, value);
      if (!isCitySnapshot(key)) continue;
      // 同一账号刷新到完全相同的城市时保留本机帖子，换存档或远端删除时一起清理。
      const local = guestExtras ? guestExtras.get(key) :
        window.localStorage.getItem(physical) === value ? window.localStorage.getItem(physical + CITIZEN_SUFFIX) : null;
      if (local) extras.set(physical + CITIZEN_SUFFIX, local);
    }

    for (const physical of listUserCacheKeys(userId)) {
      if (!desired.has(physical) && !extras.has(physical)) {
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
    for (const [physical, value] of extras) {
      if (window.localStorage.getItem(physical) !== value) writeLocalCitizenData(physical, value);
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
  if (isCitySnapshot(key)) {
    const split = splitLegacyCitySave(value, key);
    writeSave(key, split.value, split.local);
  } else {
    writeSave(key, value);
  }
}

function writeSave(key: string, value: string, local?: string | null): void {
  if (typeof window === 'undefined') return;
  const physical = physicalKey(key);
  const extra = physical + CITIZEN_SUFFIX;
  try {
    window.localStorage.setItem(physical, value);
  } catch (error) {
    if (local === undefined || !outOfQuota(error)) throw error;
    // 旧评论可能占满当前槽位的剩余空间。只腾出本槽位，主值重试失败则还原旧记录。
    const previous = window.localStorage.getItem(extra);
    if (!previous) throw error;
    window.localStorage.removeItem(extra);
    try {
      window.localStorage.setItem(physical, value);
    } catch (retryError) {
      writeLocalCitizenData(extra, previous);
      throw retryError;
    }
  }
  if (local !== undefined) writeLocalCitizenData(extra, local);
  enqueueSaves([key, value]);
}

/** 在异步压缩之前拆分，压缩期间若切换账号则丢弃旧写入。 */
export function prepareCitySave(state: GameState) {
  const owner = activeUserId;
  // 启动器可直接写入尚未经过迁移的示例档，不能修改传入对象。
  const city = state.id ? state : { ...state };
  if (!city.id) ensureCitySaveId(city);
  const local = localCitizenData(city);
  return {
    snapshot: withoutCitizenFeed(city),
    write(key: string, compressed: string) {
      if (owner !== activeUserId) return false;
      writeSave(key, compressed, local);
      return true;
    },
  };
}

/** 启动器需要在挂载 GameProvider 之前同步写好初始状态。 */
export function saveInitialCity(key: string, state: GameState): void {
  const save = prepareCitySave(state);
  save.write(key, compressToUTF16(JSON.stringify(save.snapshot)));
}

/** 把已验证、迁移的外部存档加入列表，保留当前自动存档和原来的同名城市。 */
export async function importCitySave(state: GameState): Promise<SavedCityMeta[]> {
  const revision = ownerRevision;
  // 只替换存档 ID。地图内的城市 ID 仍与各建筑的归属一一对应。
  const { snapshot: city } = prepareCitySave({ ...state, id: '' });
  const compressed = await serializeAndCompressAsync(city, { chunkGrid: true });
  if (revision !== ownerRevision || activationInFlight) {
    throw new Error('账号已切换，请重新导入存档。');
  }
  if (compressed.length > 5 * 1024 * 1024) {
    throw new DOMException('城市过大，无法保存到本机。', 'QuotaExceededError');
  }

  // 压缩期间列表可能变化。读取失败时不能把旧索引当成空列表覆盖。
  const storage = window.localStorage;
  const indexKey = physicalKey(CITY_INDEX_KEY);
  const raw = storage.getItem(indexKey);
  let saved: unknown;
  try {
    saved = JSON.parse(raw ?? '[]');
  } catch {
    saved = null;
  }
  if (!Array.isArray(saved) || saved.some(c =>
    typeof c?.id !== 'string' || !c.id || typeof c.cityName !== 'string' ||
    ![c.population, c.money, c.year, c.month, c.gridSize, c.savedAt].every(Number.isFinite)
  )) {
    throw new Error('现有城市列表损坏，已取消导入。');
  }
  const key = 'isocity-city-' + city.id;
  const physical = physicalKey(key);
  if (city.id === state.id || saved.some(c => c.id === city.id) || storage.getItem(physical) !== null) {
    throw new Error('存档编号冲突，请重新导入。');
  }
  const cities: SavedCityMeta[] = [{
    id: city.id, cityName: city.cityName, population: city.stats.population, money: city.stats.money,
    year: city.year, month: city.month, gridSize: city.gridSize, savedAt: Date.now(),
  }, ...saved];
  const index = JSON.stringify(cities);
  // 两个本机键都写入成功后再排队同步，防止配额不足时留下无索引的城市。
  storage.setItem(physical, compressed);
  try {
    storage.setItem(indexKey, index);
  } catch (error) {
    storage.removeItem(physical);
    throw error;
  }
  enqueueSaves([key, compressed], [CITY_INDEX_KEY, index]);
  return cities;
}

export function readLocalCitizenFeed(key: string, state: GameState): void {
  restoreCitizenData(state, saveGet(key + CITIZEN_SUFFIX));
}

/** 重新加入同一时刻的城市时只使用本机记录，避免写回的空列表抹掉历史。 */
export function roomCityWithLocalFeed(state: GameState): GameState {
  const city: GameState = { ...withoutCitizenFeed(state), citizenFeed: [] };
  readLocalCitizenFeed('isocity-game-state', city);
  return city;
}

/** 启动器把一个手动存档切换为当前城市时，连同其本机广场记录一起复制。 */
export function copyCitySave(from: string, to: string): boolean {
  const value = saveGet(from);
  if (!value) return false;
  // 旧版本标签页可能只覆盖了主值，附属键存在也必须检查主值中的内联帖子。
  const split = splitLegacyCitySave(value, from, saveGet(from + CITIZEN_SUFFIX));
  writeSave(to, split.value, split.local);
  return true;
}

/** 删除本机缓存并排队删除云端存档。 */
export function saveRemove(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(physicalKey(key));
    if (isCitySnapshot(key)) window.localStorage.removeItem(physicalKey(key) + CITIZEN_SUFFIX);
  } catch {
    // 忽略本地删除失败（隐私模式等）
  }
  enqueueSaves([key, null]);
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

function enqueueSaves(...writes: [string, string | null][]): void {
  if (!activeUserId || writes.some(([key]) => !isSaveKey(key))) return;
  for (const [key, value] of writes) {
    // 批量导入时，即使队列中已有旧索引，也要先同步新城市再同步新索引。
    if (writes.length > 1) pendingWrites.delete(key);
    pendingWrites.set(key, value);
  }
  publish({ pending: pendingWrites.size, status: 'syncing', error: null });
  scheduleFlush(0);
}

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
          awaitingErrorRecovery = true;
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
    const syncedAt = Date.now();
    const recovered = awaitingErrorRecovery;
    awaitingErrorRecovery = false;
    publish({
      status: 'synced',
      pending: 0,
      error: null,
      lastSyncedAt: syncedAt,
      // 常规自动存档保持安静；只有失败恢复后才再次提示，让用户知道补传成功了
      ...(recovered ? { announcedSyncedAt: syncedAt } : {}),
    });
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
  ownerRevision++;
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
  const guestExtras = new Map<string, string>();
  const guestEntries = readGuestSaves(guestExtras);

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
    awaitingErrorRecovery = false;
    const syncedAt = Date.now();
    publish({ mode: 'cloud', status: 'synced', pending: 0, error: null, lastSyncedAt: syncedAt, announcedSyncedAt: syncedAt });
    return { ok: true, changed: written.changed, migrated: false };
  }

  const guestKeys = Object.keys(guestEntries);
  if (guestKeys.length > 0) {
    // 账号还没有任何存档：把本机游客进度迁移进账号
    for (const key of guestKeys) {
      if (!isCitySnapshot(key)) continue;
      const split = splitLegacyCitySave(guestEntries[key], key, guestExtras.get(key));
      guestEntries[key] = split.value;
      if (split.local) guestExtras.set(key, split.local);
      else guestExtras.delete(key);
    }
    const written = writeUserCache(userId, guestEntries, guestExtras);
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
      awaitingErrorRecovery = false;
      const syncedAt = Date.now();
      publish({ mode: 'cloud', status: 'synced', pending: 0, error: null, lastSyncedAt: syncedAt, announcedSyncedAt: syncedAt });
    } else {
      // 上传失败：本机账号缓存已有一份，同时排队重试，游客键等补传成功后再清
      for (const key of guestKeys) pendingWrites.set(key, guestEntries[key]);
      clearGuestAfterFlush = true;
      awaitingErrorRecovery = true;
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
  awaitingErrorRecovery = false;
  const syncedAt = Date.now();
  publish({ mode: 'cloud', status: 'synced', pending: 0, error: null, lastSyncedAt: syncedAt, announcedSyncedAt: syncedAt });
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
  awaitingErrorRecovery = false;
  if (userId) {
    try {
      for (const key of listUserCacheKeys(userId)) window.localStorage.removeItem(key);
    } catch {
      // 忽略
    }
  }
  publish({ mode: 'guest', status: 'idle', pending: 0, error: null, lastSyncedAt: null, announcedSyncedAt: null });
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
