import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createCitySaveFile, readCitySaveFile } from '@/lib/citySaveFile';
import { compressGameState, decompressGameState } from '@/lib/shareState';
import { receivedRoomSnapshot } from '@/lib/multiplayer/snapshot';
import { bindFreeBuildings, freeBuildings, siteTile } from '@/games/isocity/freeBuildings';
import { cityJsonParts, decompressAndParseAsync, serializeAndCompressAsync } from '@/lib/saveWorkerManager';
import { migrateCitySave } from '@/lib/citySaveMigration';
import { applyDistrictEdit, districtsAt, syncCommunities } from '@/games/isocity/districts';
import { resizeCityData } from '@/games/isocity/resizeCityData';
import { TICKS_PER_DAY } from '@/games/isocity/config/realism';
import { createInitialGameState, simulateTick } from '@/lib/simulation';

async function checkCitySaveFile() {
  const city = createInitialGameState(50, '清河/西区:*?"<>|\\', 'hills', 12345);
  city.activePanel = 'settings';
  city.tick = 1900;
  city.grid[25][25].building.type = 'road';
  const paths = [
    [{ x: -.5, y: -.22 }, { x: -.17, y: .04 }, { x: .12, y: .28 }],
    [{ x: .12, y: .28 }, { x: .5, y: -.075 }],
  ];
  for (const [x, type] of [[26, 'fence_iron'], [27, 'community_fence']] as const) {
    city.grid[25][x].building.type = type;
    city.grid[25][x].building.fencePaths = paths;
  }
  city.grid[25][28].building.type = 'wall_brick';
  const ground = city.grid[12][15].building;
  city.freeBuildings = [
    { ...ground, id: 42, type: 'mansion', level: 2, population: 6, age: 7, flipped: true, freeLot: [14.6523, 12.491, 23 * Math.PI / 180] },
    { ...ground, id: 19, type: 'parking_lot', level: 1, constructionProgress: 37, freeLot: [20.25, 16.25, 0] },
    { ...ground, id: 91, type: 'parking_lot', level: 1, constructionProgress: 42, freeLot: [21.25, 16.25, 0] },
  ];
  bindFreeBuildings(city.grid, city.freeBuildings);
  city.roadNet = {
    v: 1, nextId: 4, nodes: { a: { x: 2, y: 2 }, b: { x: 12, y: 6 } },
    edges: { e: { id: 'e', a: 'a', b: 'b', kind: 'road', curve: 'quad', cx: 7, cy: -2, len: 12, roadName: '弯月路' } },
  };
  city.citizenFeed = [{
    id: '1899:life', tick: 1899, topic: 'life', text: '仅留本机', hashtag: '#宜居',
    author: { name: '小陈', job: '医生', home: null }, mood: 'happy', likes: 1, priority: 1,
  }];
  city.citizenFeedHistory = { life: 1899 };
  city.citizenNotebook = [{ post: city.citizenFeed[0], bookmarked: true }];
  const original = JSON.stringify(city);
  const file = await createCitySaveFile(city);
  assert.ok(JSON.stringify(city) === original, '导出不得修改当前游戏');
  assert.match(file.name, /\.isocity$/);
  assert.doesNotMatch(file.name, /[\\/:*?"<>|]/);
  assert.ok(file.size < Buffer.byteLength(original) / 2, '压缩文件应显著小于原始存档');

  // 独立解压检查实际写入的内容，防止导入时才过滤本机数据。
  const backup = JSON.parse(gunzipSync(await file.arrayBuffer()).toString('utf8'));
  assert.equal(backup.format, 'isocity');
  assert.equal(backup.version, 1);
  for (const key of ['citizenFeed', 'citizenFeedHistory', 'citizenNotebook']) {
    assert.ok(!(key in backup.state), `导出的文件包含本机数据 ${key}`);
  }
  const restored = await readCitySaveFile(file);
  assert.equal(restored.activePanel, 'none');
  assert.equal(restored.cityName, city.cityName);
  assert.equal(restored.tick, city.tick);
  assert.equal(restored.terrainSeed, city.terrainSeed);
  assert.equal(restored.terrainPreset, city.terrainPreset);
  assert.equal(restored.grid[25][25].building.type, 'road');
  assert.deepEqual(restored.roadNet, city.roadNet);
  const sharedCity = decompressGameState(compressGameState(city));
  const roomCity = receivedRoomSnapshot(JSON.parse(original));
  assert.ok(roomCity);
  assert.equal(receivedRoomSnapshot({ grid: [], stats: {}, settings: {} }), null);
  const local = await decompressAndParseAsync<typeof city>(await serializeAndCompressAsync(city, { chunkGrid: true }));
  assert.ok(local);
  for (const snapshot of [restored, sharedCity, roomCity, migrateCitySave(local)]) {
    assert.ok(snapshot?.grid);
    assert.deepEqual(snapshot.freeBuildings, city.freeBuildings);
    assert.equal(freeBuildings(snapshot.grid), snapshot.freeBuildings);
    assert.equal(siteTile(snapshot.grid, 14.6523, 12.491)?.building, snapshot.freeBuildings?.[0]);
    assert.equal(snapshot.grid[12][15].building.type, ground.type, '独立实体不占用地形格');
    assert.ok(snapshot.grid.every(row => row.every(t => !t.building.freeLot)));
    assert.deepEqual(snapshot?.grid?.[25][26].building.fencePaths, paths);
    assert.deepEqual(snapshot?.grid?.[25][27].building.fencePaths, paths);
    assert.equal(snapshot?.grid?.[25][28].building.fencePaths, undefined);
  }
  const malformed = JSON.parse(original);
  for (const patch of [{ freeLot: [-8, 12, 0] }, { id: 0 }, { id: 19 }, { freeLot: [20.25, 16.25, .3] },
    { freeLot: [14, 12, null] }, { type: 'grass' }]) {
    malformed.freeBuildings[0] = { ...city.freeBuildings[0], ...patch };
    await assert.rejects(readCitySaveFile(JSON.stringify(malformed)), { code: 'invalid' });
    assert.equal(receivedRoomSnapshot(malformed), null);
    assert.equal(decompressGameState(compressGameState(malformed)), null);
  }
  const batch = { grid: [[]], freeBuildings: Array.from({ length: 305 }, (_, i) => ({ ...city.freeBuildings![0], id: i + 1 })) };
  const parts = await cityJsonParts(batch);
  assert.equal(parts.join(''), JSON.stringify(batch));
  assert.ok(parts.filter(p => p.includes('"freeLot"')).length > 1, '实体数量较多时分批序列化');
  console.log('✓ 独立实体在备份、分享、自动存档和联机保留精确坐标、编号和状态，分批存储并拒绝越界、重叠和重号');
  const invalid = JSON.parse(original);
  invalid.grid[25][26].building.fencePaths = [[{ x: 1, y: 1 }, { x: 0, y: 0 }]];
  await assert.rejects(readCitySaveFile(JSON.stringify(invalid)), { code: 'invalid' });
  console.log('✓ 备份、分享和联机保留自由围栏折线，兼容旧围墙并拒绝越界折线');
  const legacyWithFeed = await readCitySaveFile(original);
  assert.equal(legacyWithFeed.citizenFeed.length, 0);
  assert.equal(legacyWithFeed.citizenNotebook?.length ?? 0, 0);
  assert.deepEqual(restored.grid.flat().map(t => t.heightLevel), city.grid.flat().map(t => t.heightLevel));
  console.log('✓ 压缩备份保留城市和地形，排除本机记录，导出前后游戏不变');

  const block = createInitialGameState(32, '有围墙的旧城', 'plain');
  for (let y = 8; y <= 13; y++) for (let x = 8; x <= 13; x++) {
    block.grid[y][x].building.type = x === 8 || x === 13 || y === 8 || y === 13 ? 'wall_brick' : 'grass';
  }
  block.grid[10][10].zone = 'residential';
  block.speed = 0;
  const migrated = await readCitySaveFile(JSON.stringify(block));
  const community = districtsAt(migrated, 10, 10).community;
  assert.ok(community, '暂停的旧城加载时即识别已围合住宅区');
  const renamed = applyDistrictEdit(migrated, { type: 'rename', id: community.id, name: '明月里' });
  const named = applyDistrictEdit(renamed, {
    type: 'paint', id: 'west', name: '西城区', start: { x: 0, y: 0 }, end: { x: 15, y: 15 },
  });
  const shared = decompressGameState(compressGameState(named));
  const imported = await readCitySaveFile(await createCitySaveFile(named));
  const room = receivedRoomSnapshot(JSON.parse(JSON.stringify(named)));
  assert.ok(room);
  assert.deepEqual(room.districts, named.districts);
  assert.deepEqual(imported.districts, named.districts);
  assert.deepEqual(shared?.districts, named.districts);
  const expanded = { ...named, ...resizeCityData(named, 62), gridSize: 62 };
  assert.equal(districtsAt(expanded, 25, 25).community?.name, '明月里');
  assert.deepEqual(resizeCityData(expanded, 32).districts, named.districts);
  assert.equal(syncCommunities(imported), imported);
  assert.equal(simulateTick(imported).districts, imported.districts);
  Object.assign(imported.grid[8][11].building, { onFire: true, fireProgress: 100 });
  const burned = simulateTick(imported);
  assert.equal(districtsAt(burned, 10, 10).community, undefined);
  assert.equal(districtsAt(burned, 10, 10).district?.name, '西城区');
  console.log('✓ 旧城自动识别小区，备份、分享、联机和扩缩保留地名，火灾破墙后仅移除小区');

  const legacy = readFileSync('public/example-states/example_state.json', 'utf8');
  const oldCity = JSON.parse(legacy);
  for (const source of [legacy, new File([legacy], '旧存档.json')]) {
    const imported = await readCitySaveFile(source);
    assert.equal(imported.cityName, oldCity.cityName);
    assert.equal(imported.tick, oldCity.tick * TICKS_PER_DAY + 48, '旧档以天计时，迁移到当日正午');
    assert.equal(imported.gridSize, oldCity.gridSize);
  }
  console.log('✓ 兼容早期无版本号的 JSON 文件和粘贴文本');

  await assert.rejects(readCitySaveFile('这不是存档'), { code: 'invalid' });
  await assert.rejects(readCitySaveFile(JSON.stringify({ ...oldCity, stats: { population: 0, money: 0 } })));
  await assert.rejects(readCitySaveFile(JSON.stringify({ ...oldCity, waterBodies: [null] })));
  await assert.rejects(readCitySaveFile(JSON.stringify({ ...oldCity, grid: oldCity.grid.slice(1) })));
  await assert.rejects(readCitySaveFile(JSON.stringify({ ...backup, format: 'other' })), { code: 'invalid' });
  await assert.rejects(readCitySaveFile(JSON.stringify({ ...oldCity, cityName: undefined })), { code: 'invalid' });
  await assert.rejects(readCitySaveFile(file.slice(0, -8)));
  const future = gzipSync(JSON.stringify({ ...backup, version: 999 }));
  await assert.rejects(readCitySaveFile(new Blob([Uint8Array.from(future)])), { code: 'version' });
  console.log('✓ 拒绝无效数据、残缺地图、非城市存档、截断文件和未知格式版本');
}

void checkCitySaveFile();
