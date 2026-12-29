/**
 * 存档存储封装（浏览器 localStorage + 本地服务端落盘同步）
 *
 * 存取接口保持同步，和直接操作 localStorage 一样简单：
 * - saveGet / saveSet / saveRemove：立即读写本地缓存，并在后台把改动同步到
 *   `/api/saves`（存在项目根目录 `.data/saves/` 下）。
 * - hydrateSavesFromServer：页面启动时调用，先把服务端存档拉下来再读取；
 *   服务端还没有任何存档时，把当前浏览器里的旧存档迁移上传（首次开启自动同步）。
 *
 * 这样同一台电脑上任何浏览器访问同一个服务，看到的都是同一份存档；
 * 部署到服务器后，不同设备/浏览器也自动共享。localStorage 仍然保留作为本地缓存。
 */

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
// 本地读写（同步，保持原有调用体验）
// ---------------------------------------------------------------------------

export function saveGet(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** 写入本地缓存并排队同步到服务端。localStorage 配额溢出时会抛出异常，交由调用方处理。 */
export function saveSet(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, value);
  queueRemoteWrite(key, value);
}

/** 删除本地缓存并排队同步删除服务端存档。 */
export function saveRemove(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // 忽略本地删除失败（隐私模式等）
  }
  queueRemoteWrite(key, null);
}

// ---------------------------------------------------------------------------
// 远端同步队列（每个 key 只保留最后一次写入，顺序发送，失败重试 2 次）
// ---------------------------------------------------------------------------

const pendingWrites = new Map<string, string | null>();
let flushing = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let consecutiveFailures = 0;

function queueRemoteWrite(key: string, value: string | null): void {
  if (!isSaveKey(key)) return;
  pendingWrites.set(key, value);
  scheduleFlush(0);
}

function scheduleFlush(delayMs: number): void {
  if (retryTimer) return;
  if (delayMs > 0) {
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void flushPendingWrites();
    }, delayMs);
  } else if (!flushing) {
    void flushPendingWrites();
  }
}

async function flushPendingWrites(): Promise<void> {
  if (flushing || typeof window === 'undefined') return;
  flushing = true;
  try {
    while (pendingWrites.size > 0) {
      const next = pendingWrites.entries().next().value as [string, string | null];
      const [key, value] = next;
      pendingWrites.delete(key);
      try {
        const response =
          value === null
            ? await fetchWithTimeout(
                `/api/saves?key=${encodeURIComponent(key)}`,
                { method: 'DELETE' },
                8000
              )
            : await fetchWithTimeout(
                '/api/saves',
                {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ key, value }),
                },
                15000
              );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        consecutiveFailures = 0;
      } catch (error) {
        // 失败：值若在请求期间没被更新的写入覆盖，就放回队列稍后重试
        if (!pendingWrites.has(key)) pendingWrites.set(key, value);
        consecutiveFailures += 1;
        if (consecutiveFailures <= 2) {
          scheduleFlush(1500 * consecutiveFailures);
        } else {
          consecutiveFailures = 0;
          console.warn('[saveSync] 同步存档到服务器失败，本地存档已保留:', key, error);
        }
        return;
      }
    }
  } finally {
    flushing = false;
  }
}

// ---------------------------------------------------------------------------
// 启动拉取 / 首次迁移
// ---------------------------------------------------------------------------

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timer);
  }
}

let hydrateInFlight: Promise<boolean> | null = null;

/**
 * 页面启动时调用一次：从服务端拉取存档并填充本地缓存。
 * 服务端为空时把本地已有存档整体上传，完成首次迁移。
 * 返回 true 表示本地缓存被服务端数据更新过。网络不可用时静默降级为纯本地模式。
 */
export function hydrateSavesFromServer(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (!hydrateInFlight) {
    hydrateInFlight = pullSavesFromServer().finally(() => {
      hydrateInFlight = null;
    });
  }
  return hydrateInFlight;
}

/**
 * 从其他浏览器/标签页切回来时调用：若本地没有待同步的写入，
 * 拉取服务端最新存档覆盖本地缓存（landing 页用来刷新城市列表）。
 */
export async function refreshSavesFromServer(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (flushing || pendingWrites.size > 0) return false; // 本地有未同步的新存档，避免被旧数据覆盖
  return pullSavesFromServer();
}

async function pullSavesFromServer(): Promise<boolean> {
  let response: Response;
  try {
    response = await fetchWithTimeout('/api/saves', { method: 'GET' }, 3000);
  } catch (error) {
    console.warn('[saveSync] 无法连接存档服务，继续使用浏览器本地存档:', error);
    return false;
  }
  if (!response.ok) {
    console.warn('[saveSync] 存档服务返回异常状态:', response.status);
    return false;
  }

  let data: { entries?: Record<string, string> };
  try {
    data = (await response.json()) as { entries?: Record<string, string> };
  } catch {
    return false;
  }

  const remote = data?.entries && typeof data.entries === 'object' ? data.entries : {};
  const remoteKeys = Object.keys(remote).filter(isSaveKey);

  if (remoteKeys.length > 0) {
    // 服务端为准：覆盖本地缓存
    let changed = false;
    for (const key of remoteKeys) {
      const value = remote[key];
      if (typeof value !== 'string') continue;
      try {
        if (window.localStorage.getItem(key) !== value) {
          window.localStorage.setItem(key, value);
          changed = true;
        }
      } catch (error) {
        console.warn('[saveSync] 写入本地存档缓存失败:', key, error);
      }
    }
    return changed;
  }

  // 服务端还没有存档：把本浏览器现有的存档（如升级前自带浏览器里的进度）迁移上去
  const localEntries: Record<string, string> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && isSaveKey(key)) {
        const value = window.localStorage.getItem(key);
        if (value !== null) localEntries[key] = value;
      }
    }
  } catch {
    // 忽略
  }

  const localKeys = Object.keys(localEntries);
  if (localKeys.length > 0) {
    try {
      const upload = await fetchWithTimeout(
        '/api/saves',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entries: localEntries }),
        },
        8000
      );
      if (!upload.ok) {
        console.warn('[saveSync] 首次迁移本地存档失败:', upload.status);
      }
    } catch (error) {
      console.warn('[saveSync] 首次迁移本地存档失败，下次打开会重试:', error);
    }
  }
  return false;
}
