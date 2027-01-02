/** npm run test:citizen-saves。云端使用账号存档测试替身。 */
import assert from 'node:assert/strict';
import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import { mockCloud } from './account-saves-cloud-mock';
import { createInitialGameState } from '@/lib/simulation';
import type { GameState } from '@/types/game';
import { migrateGameState } from '@/games/isocity/realism/state';
import { advanceCitizenComments } from '@/games/isocity/feedback/comments';
import { ensureCitySaveId, withoutCitizenFeed } from '@/lib/citySaveSnapshot';
import { receivedRoomSnapshot } from '@/lib/multiplayer/snapshot';
import {
  activateSaveOwner, copyCitySave, deactivateSaveOwner, flushSavesNow, importCitySave, prepareCitySave,
  readLocalCitizenFeed, refreshSavesFromServer, retrySaveSync, roomCityWithLocalFeed, saveGet, saveInitialCity, saveRemove, saveSet,
} from '@/lib/saveStorage';

const entries = new Map<string, string>();
let quota = Infinity;
let failIndexWrite = false;
Object.assign(globalThis, { window: { localStorage: {
  get length() { return entries.size; },
  key: (i: number) => Array.from(entries.keys())[i] ?? null,
  setItem: (key: string, value: string) => {
    let size = value.length;
    for (const [k, v] of entries) if (k !== key) size += v.length;
    if (size > quota || (failIndexWrite && key.endsWith('isocity-saved-cities-index'))) {
      throw new DOMException('Storage full', 'QuotaExceededError');
    }
    entries.set(key, value);
  },
  getItem: (key: string) => entries.get(key) ?? null,
  removeItem: (key: string) => entries.delete(key),
} } });

const auto = 'isocity-game-state';
const manual = 'isocity-city-test';
const backup = 'isocity-saved-city';
const encode = (state: unknown) => compressToUTF16(JSON.stringify(state));
const decode = (value: string) => JSON.parse(decompressFromUTF16(value));
const city = createInitialGameState(16, '栖水');
city.tick = 1900;
city.activePanel = 'citizen';
city.citizenGridOffset = 15;
city.citizenFeedHistory = { 'monthly:2026-1': 1250 };
city.citizenFeed = Array.from({ length: 40 }, (_, i) => ({
  id: String(i), tick: city.tick - i * 4, topic: 'life', text: '好评', hashtag: '#宜居',
  author: { name: '王明', job: '医生', home: { x: 2, y: 3 } }, mood: 'happy', likes: 3, priority: 1,
}));
city.citizenFeed[8].comments = [{
  id: '8:comment', tick: 1880, mood: 'happy', role: 'neighbor', voice: 'supportive',
  author: { name: '小陈', home: { x: 5, y: 5 }, job: '店员' },
  text: '我家就在旁边，也喜欢这里。', textEn: 'I live nearby and like it here, too.',
  likedBy: ['-13,-12'], likes: 1,
}];
// 这条帖已在最近 20 条以外，单独记在市长的追踪列表中。
city.citizenNotebook = [{
  post: {
    ...city.citizenFeed[30], topic: 'water', mood: 'angry', text: '家里没水了', scope: 'site', locate: { x: 2, y: 3 },
    comments: [{
      ...city.citizenFeed[8].comments[0], id: '30:comment', mood: 'worried',
      text: '你们那边什么时候恢复供水？', textEn: 'When will the water be back?',
    }, {
      id: '30:answer', tick: 1884, mood: 'worried', role: 'author', voice: 'helpful',
      author: city.citizenFeed[30].author, replyTo: '30:comment', likes: 0,
      text: '还没接到通知。', textEn: 'We have not heard yet.',
    }],
    issue: {
      kind: 'water', homeType: 'house_small', homeAge: 15, before: { value: 0 }, now: { value: 1 },
      healthySince: 1892, followUpTick: 1896, checkedTick: 1900,
    },
  },
  liked: true, bookmarked: true, tracking: true, reply: 'checking', replyTick: 1884,
  commentActions: [{ commentId: '30:answer', liked: true, reply: 'received', replyTick: 1888 }],
}];

function checkNotebook(state: GameState) {
  const [note] = state.citizenNotebook ?? [];
  assert.ok(note?.tracking && note.bookmarked && note.liked);
  assert.equal(note.reply, 'checking');
  assert.equal(note.replyTick, 1884);
  assert.equal(note.post.id, '30');
  assert.equal(note.post.issue?.followUpTick, 1896);
  assert.equal(note.post.issue?.before.value, 0);
  assert.equal(note.post.comments?.[1].replyTo, '30:comment');
  assert.equal(note.post.comments?.[0].textEn, 'When will the water be back?');
  assert.equal(note.post.comments?.[0].likes, 1);
  assert.deepEqual(note.commentActions, [{ commentId: '30:answer', liked: true, reply: 'received', replyTick: 1888 }]);
}

function load(key: string): GameState {
  const saved = decode(saveGet(key)!);
  const state = key === backup ? saved.state : saved;
  readLocalCitizenFeed(key, state);
  return migrateGameState(state);
}

function checkCloud() {
  for (const row of mockCloud.rows) {
    assert.ok(!row.save_key.endsWith(':citizen'));
    const saved = decode(row.value);
    const state = row.save_key === backup ? saved.state : saved;
    assert.ok(!('citizenFeed' in state) && !('citizenFeedHistory' in state) && !('citizenNotebook' in state));
    assert.doesNotMatch(JSON.stringify(saved), /30:answer|8:comment|commentActions/);
    assert.notEqual(state.activePanel, 'citizen');
    assert.equal(state.citizenGridOffset, 15);
  }
}

function checkQuota() {
  const extra = auto + ':citizen';
  saveInitialCity(auto, city);
  const mainSize = saveGet(auto)!.length;
  const plain = saveGet(extra)!;
  assert.equal(JSON.parse(plain).citizenNotebook[0].post.id, '30');
  checkNotebook(load(auto));
  saveRemove(auto);

  quota = mainSize + Math.floor(plain.length / 2);
  saveInitialCity(auto, city);
  const packed = saveGet(extra)!;
  assert.ok(packed.length < plain.length);
  checkNotebook(load(auto));
  assert.equal(load(auto).citizenFeed[8].comments?.[0].id, '8:comment');
  assert.doesNotMatch(JSON.stringify(withoutCitizenFeed(load(auto))), /30:answer|8:comment|commentActions/);
  quota = Infinity;
  assert.ok(copyCitySave(auto, manual));
  assert.equal(saveGet(manual + ':citizen'), packed);
  checkNotebook(load(manual));
  saveRemove(manual);

  // 旧评论阻碍主值扩容时优先保存城市，压缩后仍放不下也不能误用旧记录。
  const next = { ...city, tick: city.tick + 4 };
  quota = encode(prepareCitySave(next).snapshot).length;
  saveInitialCity(auto, next);
  assert.equal(load(auto).tick, next.tick);
  assert.equal(saveGet(extra), null);
  quota = mainSize + plain.length;
  saveInitialCity(auto, city);
  const large = Array.from({ length: quota }, (_, i) => String.fromCharCode(1000 + i)).join('');
  assert.throws(() => saveInitialCity(auto, { ...city, cityName: large }), { name: 'QuotaExceededError' });
  assert.equal(saveGet(extra), plain);
  checkNotebook(load(auto));
  quota = Infinity;
  saveRemove(auto);
  console.log('✓ 正常使用 JSON，配额不足才压缩评论，空间仅够城市时保进度，主值失败可还原旧记录');
}

function checkSavedJourney() {
  const state = structuredClone(city);
  for (const [x, y] of [[2, 3], [5, 5]]) Object.assign(state.grid[y][x].building, {
    type: 'house_small', age: 12, population: 10, constructionProgress: 100, onFire: false, abandoned: false,
  });
  state.grid[6][5].building.type = 'road';
  state.grid[6][5].elevated = { type: 'road' };
  state.trips = [{
    id: 8, originX: 5, originY: 5, destX: 5, destY: 7, destType: 'job', mode: 'car', departTick: 1896,
    path: [{ x: 5, y: 5 }, { x: 5, y: 6, level: 1 }, { x: 5, y: 7, level: 0 }],
  }];
  state.citizenFeed = [{
    ...state.citizenFeed[1], id: '1896:traffic:5,6', topic: 'traffic', mood: 'angry', text: '这段高架堵车',
    scope: 'site', priority: 3, locate: { x: 5, y: 6 }, roadLevel: 1,
  }];
  const role = (v: GameState, roadLevel: 0 | 1) => advanceCitizenComments({
    ...v, citizenFeed: [{ ...v.citizenFeed[0], roadLevel }],
  })[0].comments?.[0].role;
  assert.equal(role(state, 1), 'commuter');
  assert.equal(role(state, 0), 'neighbor');
  saveInitialCity(auto, state);
  const restored = load(auto);
  assert.equal(role(restored, 1), 'commuter');
  assert.equal(role(restored, 0), 'neighbor');
  assert.deepEqual(restored.trips[0].path, state.trips[0].path);
  console.log('✓ 读档保留高架和地面路径层级，同一坐标下走高架的居民不会被误判为经过地面路');
}

async function checkImportedCities() {
  const index = 'isocity-saved-cities-index';
  const original = 'isocity-city-' + city.id;
  saveInitialCity(auto, city);
  saveInitialCity(original, city);
  const oldMeta = {
    id: city.id, cityName: city.cityName, population: city.stats.population, money: city.stats.money,
    year: city.year, month: city.month, gridSize: city.gridSize, savedAt: 123,
  };
  saveSet(index, JSON.stringify([oldMeta]));
  const oldValue = saveGet(original);
  const state = { ...withoutCitizenFeed(city), citizenFeed: [] };
  const initial = structuredClone(state);
  const first = await importCitySave(state);
  const second = await importCitySave(state);
  assert.deepEqual(state, initial);
  assert.deepEqual(second.slice(1), first);
  assert.deepEqual(second[2], oldMeta);
  assert.equal(new Set(second.map(c => c.id)).size, 3);
  assert.deepEqual(JSON.parse(saveGet(index)!), second);
  for (const meta of second.slice(0, 2)) {
    const key = 'isocity-city-' + meta.id;
    const saved = decode(saveGet(key)!);
    assert.equal(saved.id, meta.id);
    assert.equal(saved.cityName, city.cityName);
    assert.deepEqual(saved.cities, city.cities);
    assert.ok(!('citizenFeed' in saved) && !('citizenNotebook' in saved));
    assert.equal(saveGet(key + ':citizen'), null);
  }
  for (const key of [auto, original]) {
    assert.equal(saveGet(key), oldValue);
    checkNotebook(load(key));
  }
  assert.ok(await flushSavesNow());
  const cloud = mockCloud.rows.filter(r => r.owner_id === 'B');
  assert.deepEqual(JSON.parse(cloud.find(r => r.save_key === index)!.value), second);
  for (const meta of second) {
    assert.ok(cloud.some(r => r.save_key === 'isocity-city-' + meta.id));
  }
  console.log('✓ 重复导入同一城市创建独立手动档，保留原档、自动存档和地图内的城市 ID');

  const before = new Map(entries);
  const writes = mockCloud.upsertCalls;
  quota = 0;
  await assert.rejects(importCitySave(state), { name: 'QuotaExceededError' });
  quota = Infinity;
  failIndexWrite = true;
  await assert.rejects(importCitySave(state), { name: 'QuotaExceededError' });
  failIndexWrite = false;
  assert.deepEqual(entries, before);
  for (const invalid of ['{', '{}', '[null]']) {
    entries.set('isocity:cache:B:' + index, invalid);
    await assert.rejects(importCitySave(state), /列表/);
    assert.equal(saveGet(index), invalid);
    assert.equal(entries.size, before.size);
  }
  const pending = importCitySave(state);
  deactivateSaveOwner();
  await assert.rejects(pending, /账号/);
  assert.equal(entries.size, 0);
  assert.equal(mockCloud.upsertCalls, writes);
  console.log('✓ 导入时主档或索引写满、既有索引损坏、账号切换均安全失败，未推送不完整存档');

  const [guest] = await importCitySave(state);
  assert.deepEqual(JSON.parse(entries.get(index)!), [guest]);
  assert.equal(load('isocity-city-' + guest.id).id, guest.id);
  assert.equal(saveGet(auto), null);
  assert.equal(mockCloud.upsertCalls, writes);
  console.log('✓ 无已有存档的游客首次导入后可读回城市，不会自动切换游戏或上传');
}

async function main() {
  checkQuota();
  checkSavedJourney();
  const save = prepareCitySave(city);
  assert.equal(save.snapshot.grid, city.grid);
  assert.equal(save.snapshot.activePanel, 'none');
  assert.equal(city.activePanel, 'citizen');
  assert.equal(city.citizenFeed.length, 40);
  assert.ok(!('citizenFeed' in save.snapshot) && !('citizenFeedHistory' in save.snapshot));
  const remote = receivedRoomSnapshot(city);
  assert.ok(remote && remote.citizenFeed.length === 0 && !remote.citizenFeedHistory);
  assert.ok(!('citizenNotebook' in remote) && !('citizenNotebook' in save.snapshot));
  assert.doesNotMatch(JSON.stringify(remote), /30:answer|8:comment|commentActions/);
  checkNotebook(city);
  assert.equal(withoutCitizenFeed(save.snapshot), save.snapshot);
  console.log('✓ 联机快照保留网格、清理旧房间记录，不修改原状态或重复复制已清理的快照');

  saveInitialCity(auto, { ...city, citizenFeed: [], citizenFeedHistory: {} });
  checkNotebook(load(auto));
  console.log('✓ 最近动态为空时仍保存收藏、追踪、原作者回访、评论对话及市长对原帖和评论的独立互动');

  const imported = { ...city, id: '' };
  saveInitialCity(auto, imported);
  assert.equal(imported.id, '');
  assert.ok(load(auto).id);
  assert.equal(load(auto).citizenFeed.length, 20);
  ensureCitySaveId(imported);
  assert.ok(imported.id);
  saveInitialCity(auto, imported);
  assert.equal(load(auto).id, imported.id);
  assert.equal(load(auto).citizenFeed.length, 20);
  assert.deepEqual(load(auto).citizenFeedHistory, city.citizenFeedHistory);
  console.log('✓ 早期无 ID 导入档在首次保存前已获得稳定 ID，读回历史和冷却');

  saveInitialCity(auto, city);
  assert.equal(load(auto).citizenFeed.length, 20);
  const received = roomCityWithLocalFeed(remote);
  saveInitialCity(auto, received);
  const reloaded = roomCityWithLocalFeed(remote);
  checkNotebook(reloaded);
  assert.equal(reloaded.citizenFeed.length, 20);
  assert.deepEqual(reloaded.citizenFeedHistory, city.citizenFeedHistory);
  assert.equal(remote.citizenFeed.length, 0);
  assert.equal(remote.citizenFeedHistory, undefined);
  assert.equal(roomCityWithLocalFeed({ ...remote, tick: remote.tick + 1 }).citizenFeed.length, 0);
  assert.equal(roomCityWithLocalFeed({ ...city, id: 'foreign' }).citizenFeed.length, 0);
  console.log('✓ 重进同一房间时启动器和联机同步均恢复本机帖子，其他城市和时刻不复用');
  save.write(manual, encode(save.snapshot));
  assert.ok(copyCitySave(manual, auto));
  const backupValue = encode({ state: save.snapshot, info: { cityName: city.cityName } });
  const plainLength = saveGet(auto + ':citizen')!.length;
  quota = [...entries.values()].reduce((sum, value) => sum + value.length, 0) + backupValue.length + Math.floor(plainLength / 2);
  save.write(backup, backupValue);
  quota = Infinity;
  assert.ok(saveGet(backup + ':citizen')!.length < plainLength);
  for (const key of [manual, auto, backup]) {
    const restored = load(key);
    checkNotebook(restored);
    assert.equal(restored.citizenFeed[8].comments?.[0].id, '8:comment');
    assert.deepEqual(restored.citizenFeed[8].comments?.[0].likedBy, ['-13,-12']);
    assert.deepEqual(load(key).citizenFeed.map(p => p.id), city.citizenFeed.slice(0, 20).map(p => p.id));
    assert.deepEqual(load(key).citizenFeedHistory, city.citizenFeedHistory);
  }
  for (const mismatch of [{ id: 'other' }, { tick: 100 }]) {
    const state = { ...city, ...mismatch, citizenFeed: [], citizenFeedHistory: {}, citizenNotebook: [] };
    readLocalCitizenFeed(auto, state);
    assert.deepEqual(state.citizenFeed, []);
    assert.deepEqual(state.citizenFeedHistory, {});
    assert.deepEqual(state.citizenNotebook, []);
  }
  console.log('✓ 手动、自动、分享备份和启动器切换保留 20 帖与冷却，城市或时刻不符不复用');

  // 用户上次退出时，某个手动档仍使用旧版内联格式。
  const legacy = 'isocity-city-legacy';
  entries.set(legacy, encode({ ...city, id: undefined }));
  // 旧标签页只覆盖主存档，可能留下同一城市同一时刻的过期附属键。
  const oldPost = { ...city.citizenFeed[0], text: '最新主值中的帖子' };
  const oldMain = encode({ ...city, citizenFeed: [oldPost] });
  entries.set(manual, oldMain);
  mockCloud.user = 'A';
  mockCloud.failMode = 'writes';
  assert.ok((await activateSaveOwner('A')).ok);
  mockCloud.failMode = 'none';
  retrySaveSync();
  assert.ok(await flushSavesNow());
  assert.equal(mockCloud.rows.length, 4);
  checkCloud();
  checkNotebook(load(backup));
  assert.equal(entries.has(auto + ':citizen'), false);
  assert.equal(load(legacy).id, 'legacy');
  assert.equal(load(legacy).citizenFeed.length, 20);
  checkNotebook(load(legacy));
  assert.deepEqual(load(manual).citizenFeed[0].text, oldPost.text);
  assert.equal(await refreshSavesFromServer(), false);
  assert.equal(load(auto).citizenFeed.length, 20);
  console.log('✓ 游客迁移、旧档、断网补传、账号刷新保留本机帖子，云端不带广场字段');

  const physical = 'isocity:cache:A:' + manual;
  saveInitialCity(manual, city);
  assert.ok(await flushSavesNow());
  entries.set(physical, oldMain);
  assert.ok(copyCitySave(manual, auto));
  assert.ok(await flushSavesNow());
  checkCloud();
  assert.equal(load(auto).citizenFeed.length, 1);
  assert.equal(load(auto).citizenFeed[0].text, oldPost.text);
  console.log('✓ 旧版标签页覆盖主值时，迁移和手动转自动均优先保留内联帖子，云端不带帖子');

  const pending = prepareCitySave(city);
  pending.write(auto, encode(pending.snapshot));
  saveSet(backup, encode({ state: city }));
  saveRemove(manual);
  assert.ok(await flushSavesNow());
  checkCloud();
  assert.equal(saveGet(manual + ':citizen'), null);
  const row = mockCloud.rows.find(item => item.save_key === auto)!;
  row.value = encode({ ...save.snapshot, tick: 2100 });
  assert.equal(await refreshSavesFromServer(), true);
  assert.equal(load(auto).citizenFeed.length, 0);
  assert.equal(load(auto).citizenNotebook?.length, 0);
  assert.equal(load(backup).citizenFeed.length, 20);
  deactivateSaveOwner();
  assert.equal(entries.size, 0);
  mockCloud.user = 'B';
  assert.ok((await activateSaveOwner('B')).ok);
  pending.write(auto, encode(pending.snapshot));
  assert.equal(roomCityWithLocalFeed(remote).citizenFeed.length, 0);
  assert.equal(saveGet(auto), null);
  assert.equal(entries.size, 0);
  console.log('✓ 删除、换档、退出和跨账号的延迟保存不会留下错配记录');
  await checkImportedCities();
}

void main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
