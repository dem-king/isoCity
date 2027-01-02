import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import type { GameState } from '@/types/game';

const STORED_POSTS = 20;
const COMPRESSED_CITIZEN_PREFIX = 'lz:';
type LocalFields = 'citizenFeed' | 'citizenFeedHistory' | 'citizenNotebook';

// Generate a UUID v4
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for older environments
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

/** 只对刚解码的旧存档补 ID，手动存档沿用索引里的城市 ID。 */
export function ensureCitySaveId(state: { id?: string }, savedId?: string): void {
  if (!state.id) state.id = savedId || generateUUID();
}

/** 供账号存档和联机快照共用。只浅拷贝城市，保留网格引用。 */
export function withoutCitizenFeed<T extends {
  activePanel?: string;
  citizenFeed?: unknown;
  citizenFeedHistory?: unknown;
  citizenNotebook?: unknown;
}>(state: T): Omit<T, LocalFields> {
  if (!('citizenFeed' in state) && !('citizenFeedHistory' in state) &&
      !('citizenNotebook' in state) && state.activePanel !== 'citizen') return state;
  const snapshot = { ...state };
  delete snapshot.citizenFeed;
  delete snapshot.citizenFeedHistory;
  delete snapshot.citizenNotebook;
  if (snapshot.activePanel === 'citizen') snapshot.activePanel = 'none';
  return snapshot;
}

/** 附属记录只在本机保存，不重复压缩整座城市。 */
export function localCitizenData(state: GameState): string | null {
  const posts = Array.isArray(state.citizenFeed) ? state.citizenFeed.slice(0, STORED_POSTS) : [];
  const history = state.citizenFeedHistory;
  const notebook = Array.isArray(state.citizenNotebook) && state.citizenNotebook.length ? state.citizenNotebook : undefined;
  if (!posts.length && (!history || !Object.keys(history).length) && !notebook) return null;
  return JSON.stringify({
    id: state.id, tick: state.tick, citizenFeed: posts, citizenFeedHistory: history, citizenNotebook: notebook,
  });
}

/** 仅在本机配额不足时调用。复制存档或迁移账号时可能拿到已压缩的值。 */
export function compactCitizenData(raw: string): string | null {
  if (!raw.startsWith('{')) return null;
  const packed = COMPRESSED_CITIZEN_PREFIX + compressToUTF16(raw);
  return packed.length < raw.length ? packed : null;
}

/** 只给刚解码的同一城市同一时刻补数据，具体字段由 migrateGameState 清洗。 */
export function restoreCitizenData(state: GameState, raw: string | null): void {
  if (!raw) return;
  try {
    const data = JSON.parse(raw.startsWith(COMPRESSED_CITIZEN_PREFIX)
      ? decompressFromUTF16(raw.slice(COMPRESSED_CITIZEN_PREFIX.length)) : raw);
    if (!state.id || data?.id !== state.id || !Number.isFinite(state.tick) || data.tick !== state.tick) return;
    state.citizenFeed = data.citizenFeed;
    state.citizenFeedHistory = data.citizenFeedHistory;
    state.citizenNotebook = data.citizenNotebook;
  } catch {
    // 损坏的本地帖子不应阻止城市读档。
  }
}

/** 仅兼容旧的内联存档和未拆分的导入。后台自动存档直接传已拆分的数据。 */
export function splitLegacyCitySave(
  value: string, key: string, existingLocal: string | null = null,
): { value: string; local: string | null } {
  const backup = key === 'isocity-saved-city';
  const unchanged = { value, local: existingLocal };
  let parsed;
  const plain = value.startsWith('{');
  try {
    const json = plain ? value : decompressFromUTF16(value);
    if (!json || !json.startsWith('{')) return unchanged;
    parsed = JSON.parse(json);
  } catch {
    return unchanged;
  }
  const state = backup ? parsed?.state : parsed;
  if (!state || typeof state !== 'object') return unchanged;
  ensureCitySaveId(state, key.startsWith('isocity-city-') ? key.slice('isocity-city-'.length) : undefined);
  const shared = withoutCitizenFeed(state);
  if (shared === state) return unchanged;
  const json = JSON.stringify(backup ? { ...parsed, state: shared } : shared);
  return { value: plain ? json : compressToUTF16(json), local: localCitizenData(state) };
}
