/**
 * 账号云存档状态机回归测试（不依赖真实云服务）：
 * 游客本地存档 → 首次登录迁移 → 写入合并 → 换设备拉取 → 账号隔离 → 断网重试 → 切回刷新 → 退出。
 *
 * 运行：npm run test:account-saves
 */
import {
  activateSaveOwner,
  deactivateSaveOwner,
  flushSavesNow,
  getSaveSyncSnapshot,
  refreshSavesFromServer,
  retrySaveSync,
  saveGet,
  saveRemove,
  saveSet,
  subscribeSaveSync,
} from '@/lib/saveStorage';
import { mockCloud } from './account-saves-cloud-mock';

class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(key: string) {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
  keys() {
    return Array.from(this.map.keys());
  }
}

const storage = new MemoryStorage();
(globalThis as unknown as { window: { localStorage: MemoryStorage } }).window = { localStorage: storage };

let passed = 0;
let failed = 0;
function check(name: string, condition: boolean, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function cloudRows(userId: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const row of mockCloud.rows) {
    if (row.owner_id === userId) result[row.save_key] = row.value;
  }
  return result;
}

async function main() {
  // 订阅状态，确认 publish 会通知监听者
  let notifications = 0;
  const unsubscribe = subscribeSaveSync(() => {
    notifications += 1;
  });

  // ---------- A. 游客模式：纯本机存档，不触碰云端 ----------
  storage.setItem('isocity-game-state', 'guest-state');
  storage.setItem('isocity-saved-cities-index', '[{"id":"c1"}]');
  storage.setItem('isocity-city-c1', 'city-c1-data');
  check('A1 游客读取本机存档', saveGet('isocity-game-state') === 'guest-state');
  saveSet('isocity-saved-city', 'share-backup');
  check('A2 游客写入落在本机原生键', storage.getItem('isocity-saved-city') === 'share-backup');
  saveRemove('isocity-saved-city');
  check('A3 游客删除本机原生键', storage.getItem('isocity-saved-city') === null);
  check('A4 游客模式不访问云端', mockCloud.selectCalls === 0 && mockCloud.upsertCalls === 0);
  check('A5 游客模式刷新为空操作', (await refreshSavesFromServer()) === false);
  check('A6 游客模式状态快照', getSaveSyncSnapshot().mode === 'guest');

  // ---------- B. 首次登录：游客进度迁移进账号 ----------
  mockCloud.user = 'user-A';
  const migrated = await activateSaveOwner('user-A');
  check('B1 首次登录激活成功且为迁移', migrated.ok && migrated.migrated === true);
  const rowsA = cloudRows('user-A');
  check('B2 游客存档已上传到账号', rowsA['isocity-game-state'] === 'guest-state' && rowsA['isocity-city-c1'] === 'city-c1-data' && rowsA['isocity-saved-cities-index'] === '[{"id":"c1"}]');
  check('B3 迁移后本机游客键已清空', storage.getItem('isocity-game-state') === null && storage.getItem('isocity-city-c1') === null);
  check('B4 已登录读取到账号缓存', saveGet('isocity-game-state') === 'guest-state' && saveGet('isocity-city-c1') === 'city-c1-data');
  check('B5 状态快照为 cloud/synced', getSaveSyncSnapshot().mode === 'cloud' && getSaveSyncSnapshot().status === 'synced');
  const announcedAfterActivate = getSaveSyncSnapshot().announcedSyncedAt;
  check('B6 登录载入存档后提示一次「已同步」', typeof announcedAfterActivate === 'number');

  // ---------- C. 写入合并与同步 ----------
  saveSet('isocity-game-state', 'state-v2');
  saveSet('isocity-game-state', 'state-v3');
  saveSet('isocity-game-state', 'state-v4');
  const flushed = await flushSavesNow(3000);
  check('C1 连续写入全部同步完成', flushed === true);
  check('C2 云端只保留最后一次写入', cloudRows('user-A')['isocity-game-state'] === 'state-v4');
  // 常规自动存档成功只刷新 lastSyncedAt，不应再次触发「已同步」提示
  check(
    'C2b 后台自动存档成功不重新触发提示',
    getSaveSyncSnapshot().announcedSyncedAt === announcedAfterActivate && typeof getSaveSyncSnapshot().lastSyncedAt === 'number'
  );
  saveRemove('isocity-city-c1');
  check('C3 删除操作同步完成', (await flushSavesNow(3000)) === true && cloudRows('user-A')['isocity-city-c1'] === undefined);
  check('C4 本机缓存同步删除', saveGet('isocity-city-c1') === null);

  // ---------- D. 换一台电脑（全新浏览器）登录同一账号 ----------
  deactivateSaveOwner();
  storage.clear();
  // 另一台电脑的游客键（不应影响账号数据）
  storage.setItem('isocity-game-state', 'other-device-guest');
  const secondDevice = await activateSaveOwner('user-A');
  check('D1 新设备登录成功且不是迁移', secondDevice.ok && secondDevice.migrated === false);
  check('D2 新设备拿到账号里最新的存档', saveGet('isocity-game-state') === 'state-v4');
  check('D3 新设备账号缓存不含已删除的城市', saveGet('isocity-city-c1') === null);
  check('D4 新设备的游客进度保持原样未被账号覆盖', storage.getItem('isocity-game-state') === 'other-device-guest');

  // ---------- E. 账号隔离 ----------
  deactivateSaveOwner();
  storage.clear();
  mockCloud.user = 'user-B';
  const userB = await activateSaveOwner('user-B');
  check('E1 另一个账号登录看不到 A 的存档', userB.ok && saveGet('isocity-game-state') === null);
  saveSet('isocity-game-state', 'b-state');
  check('E2 账号 B 写入只落到 B 名下', (await flushSavesNow(3000)) === true && cloudRows('user-B')['isocity-game-state'] === 'b-state');
  check('E3 账号 A 的云端数据未受影响', cloudRows('user-A')['isocity-game-state'] === 'state-v4');

  // ---------- F. 断网写入、自动重试耗尽、手动重试 ----------
  deactivateSaveOwner();
  storage.clear();
  mockCloud.user = 'user-A';
  const backToA = await activateSaveOwner('user-A');
  check('F1 切回账号 A 恢复云端数据', backToA.ok && saveGet('isocity-game-state') === 'state-v4');
  mockCloud.failMode = 'writes';
  saveSet('isocity-game-state', 'offline-v5');
  await flushSavesNow(500);
  check('F2 断网时本机写入保留', saveGet('isocity-game-state') === 'offline-v5');
  check('F3 断网后有待同步项', getSaveSyncSnapshot().pending >= 1);
  check('F4 云端仍是旧值（未丢失、未错写）', cloudRows('user-A')['isocity-game-state'] === 'state-v4');
  // 断网期间继续编辑：每次自动重试都失败，连续失败次数耗尽后进入 error 状态
  for (let i = 0; i < 4 && getSaveSyncSnapshot().status !== 'error'; i += 1) {
    saveSet('isocity-game-state', 'offline-v5');
    await flushSavesNow(200);
  }
  check('F5 重试耗尽后状态为 error 且保留待同步项', getSaveSyncSnapshot().status === 'error' && getSaveSyncSnapshot().pending >= 1);
  await new Promise((resolve) => setTimeout(resolve, 5));
  const announcedBeforeRecovery = getSaveSyncSnapshot().announcedSyncedAt;
  mockCloud.failMode = 'none';
  retrySaveSync();
  const recovered = await flushSavesNow(3000);
  check('F6 恢复网络后手动重试成功', recovered === true && cloudRows('user-A')['isocity-game-state'] === 'offline-v5');
  check('F7 重试成功后状态回到 synced', getSaveSyncSnapshot().status === 'synced' && getSaveSyncSnapshot().pending === 0);
  check(
    'F8 失败恢复成功后重新提示一次「已同步」',
    typeof getSaveSyncSnapshot().announcedSyncedAt === 'number' && getSaveSyncSnapshot().announcedSyncedAt !== announcedBeforeRecovery
  );
  const announcedAfterRecovery = getSaveSyncSnapshot().announcedSyncedAt;

  // ---------- G. 切回页面时从云端拉取其它设备的更新 ----------
  mockCloud.rows.push({ owner_id: 'user-A', save_key: 'isocity-city-c9', value: 'from-other-device', updated_at: '' });
  mockCloud.rows = mockCloud.rows.map((row) =>
    row.owner_id === 'user-A' && row.save_key === 'isocity-saved-cities-index'
      ? { ...row, value: '[{"id":"c1"},{"id":"c9"}]' }
      : row
  );
  const refreshed = await refreshSavesFromServer();
  check('G1 刷新拉到其它设备的新存档', refreshed === true && saveGet('isocity-city-c9') === 'from-other-device');
  check('G2 刷新同时更新索引', saveGet('isocity-saved-cities-index') === '[{"id":"c1"},{"id":"c9"}]');
  check('G2b 后台刷新不触发「已同步」提示', getSaveSyncSnapshot().announcedSyncedAt === announcedAfterRecovery);

  // 有未同步写入时，刷新不应覆盖本机
  mockCloud.failMode = 'writes';
  saveSet('isocity-game-state', 'local-pending-v6');
  mockCloud.rows = mockCloud.rows.map((row) =>
    row.owner_id === 'user-A' && row.save_key === 'isocity-game-state' ? { ...row, value: 'cloud-v6-from-other' } : row
  );
  const blockedRefresh = await refreshSavesFromServer();
  check('G3 有未同步写入时刷新不覆盖本机', blockedRefresh === false && saveGet('isocity-game-state') === 'local-pending-v6');
  mockCloud.failMode = 'none';
  retrySaveSync();
  await flushSavesNow(3000);
  check('G4 补传后云端采用本机较新的值', cloudRows('user-A')['isocity-game-state'] === 'local-pending-v6');

  // ---------- H. 退出登录：清账号缓存、回到游客空间 ----------
  const notifyBefore = notifications;
  deactivateSaveOwner();
  check('H1 退出后账号缓存被清理', storage.keys().every((key) => !key.startsWith('isocity:cache:')));
  check('H2 退出后回到游客模式', getSaveSyncSnapshot().mode === 'guest' && saveGet('isocity-game-state') === null);
  check('H3 退出后状态变化会通知订阅者', notifications > notifyBefore);
  saveSet('isocity-game-state', 'guest-again');
  check('H4 退出后写入是本机游客键且不影响账号', storage.getItem('isocity-game-state') === 'guest-again' && cloudRows('user-A')['isocity-game-state'] === 'local-pending-v6');
  unsubscribe();

  // ---------- I. 迁移上传失败：先保住本机，补传成功后清游客键 ----------
  storage.clear();
  storage.setItem('isocity-game-state', 'guest-c');
  storage.setItem('isocity-city-c1', 'city-c1-c');
  mockCloud.user = 'user-C';
  mockCloud.failMode = 'writes';
  const migrateFail = await activateSaveOwner('user-C');
  check('I1 迁移上传失败仍进入账号空间', migrateFail.ok && migrateFail.migrated === true);
  check('I2 上传失败时状态为 error 且排队待同步', getSaveSyncSnapshot().status === 'error' && getSaveSyncSnapshot().pending === 2);
  check('I3 上传失败时本机数据可正常读取', saveGet('isocity-game-state') === 'guest-c');
  check('I4 上传失败时游客原生键暂不清除', storage.getItem('isocity-game-state') === 'guest-c');
  mockCloud.failMode = 'none';
  retrySaveSync();
  check('I5 补传成功', (await flushSavesNow(3000)) === true && cloudRows('user-C')['isocity-game-state'] === 'guest-c' && cloudRows('user-C')['isocity-city-c1'] === 'city-c1-c');
  check('I6 补传成功后清理游客原生键', storage.getItem('isocity-game-state') === null && storage.getItem('isocity-city-c1') === null);

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
