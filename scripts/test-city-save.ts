import assert from 'node:assert/strict';
import { decompressFromUTF16 } from 'lz-string';
import { createInitialGameState, simulateTick } from '@/lib/simulation';
import { serializeAndCompressAsync } from '@/lib/saveWorkerManager';

async function checkSave() {
  const city = createInitialGameState(96, '清河 🌊 "北区"');
  city.serviceNodes = [{
    x: 2, y: 1, type: 'police', capacity: 100, load: 12, validUntilTick: 50,
    etaCache: new Map([['1,0', 0.5]]),
  }];
  Object.assign(city, { optional: undefined });
  const expected = JSON.stringify(city);
  let tickRan = false;
  setTimeout(() => {
    simulateTick(city);
    tickRan = true;
  }, 0);
  const compressed = await serializeAndCompressAsync(city, { chunkGrid: true });
  assert.ok(tickRan, '大城市保存必须主动让出主线程');
  assert.ok(decompressFromUTF16(compressed) === expected, '保存期间的下一轮模拟不得改变当前快照');
  console.log('✓ 中文、表情、可选字段及运行时 Map 与原 JSON 逐字一致');
  const small = { title: '旧格式', rows: [1, null, false] };
  assert.equal(decompressFromUTF16(await serializeAndCompressAsync(small)), JSON.stringify(small));
  console.log('✓ 大地图分段保存，保留普通存档路径');
}

void checkSave();
