import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 本地服务端存档：同一台机器上所有浏览器（以及部署后所有访问同一服务的设备）
// 共享同一份落盘存档，解决 localStorage 按“浏览器 + 域名/端口”隔离导致的存档不一致。
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 运行时应用目录只读，存档写入实例临时目录（TMPDIR，回退 /tmp）
const SAVES_DIR = path.join(process.env.TMPDIR || '/tmp', 'isocity-data', 'saves');
const MAX_VALUE_LENGTH = 8 * 1024 * 1024;
const MAX_ENTRIES_PER_REQUEST = 64;

// 与 src/lib/saveStorage.ts 中的白名单保持一致
const EXACT_SAVE_KEYS = new Set([
  'isocity-game-state',
  'isocity-saved-city',
  'isocity-saved-cities-index',
  'coaster-tycoon-state',
  'coaster-saved-parks-index',
]);
const SAVE_KEY_PATTERN = /^(isocity-city-|coaster-park-)[A-Za-z0-9_-]{1,128}$/;

function isSaveKey(key: unknown): key is string {
  return typeof key === 'string' && (EXACT_SAVE_KEYS.has(key) || SAVE_KEY_PATTERN.test(key));
}

type SaveEntry = { value: string; updatedAt: number };

// 所有写操作串行执行，避免并发读改写互相覆盖
let writeQueue: Promise<unknown> = Promise.resolve();

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readEntry(key: string): Promise<SaveEntry | null> {
  try {
    const raw = await fs.readFile(path.join(SAVES_DIR, key), 'utf8');
    const parsed = JSON.parse(raw) as Partial<SaveEntry>;
    if (parsed && typeof parsed.value === 'string') {
      return {
        value: parsed.value,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
      };
    }
    return null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      console.error('[api/saves] read failed:', key, error);
    }
    return null;
  }
}

async function writeEntry(key: string, entry: SaveEntry): Promise<void> {
  await fs.mkdir(SAVES_DIR, { recursive: true });
  const file = path.join(SAVES_DIR, key);
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const payload = JSON.stringify(entry);
  await fs.writeFile(tmp, payload, 'utf8');
  try {
    // 先写临时文件再原子改名，避免写一半被读取到损坏的存档
    await fs.rename(tmp, file);
  } catch (error) {
    // Windows 上 rename 可能被杀软/索引短暂占用，回退为直接写
    console.warn('[api/saves] atomic rename failed, falling back to direct write:', key, error);
    await fs.writeFile(file, payload, 'utf8');
    await fs.rm(tmp, { force: true });
  }
}

async function deleteEntry(key: string): Promise<void> {
  try {
    await fs.rm(path.join(SAVES_DIR, key), { force: true });
  } catch (error) {
    console.error('[api/saves] delete failed:', key, error);
    throw error;
  }
}

// GET /api/saves -> { entries: { [key]: compressedValue } }
export async function GET() {
  let names: string[] = [];
  try {
    names = await fs.readdir(SAVES_DIR);
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      console.error('[api/saves] readdir failed:', error);
    }
  }

  const entries: Record<string, string> = {};
  await Promise.all(
    names.filter(isSaveKey).map(async (key) => {
      const entry = await readEntry(key);
      if (entry) entries[key] = entry.value;
    })
  );

  return NextResponse.json({ entries }, { headers: { 'Cache-Control': 'no-store' } });
}

// PUT /api/saves -> 单条 { key, value } 或批量 { entries: { [key]: value } }
export async function PUT(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const updates: Record<string, string> = {};
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const record = body as Record<string, unknown>;
    if (typeof record.key === 'string' && typeof record.value === 'string') {
      if (!isSaveKey(record.key)) {
        return NextResponse.json({ error: 'Key is not an allowed save key' }, { status: 400 });
      }
      updates[record.key] = record.value;
    } else if (record.entries && typeof record.entries === 'object' && !Array.isArray(record.entries)) {
      for (const [key, value] of Object.entries(record.entries as Record<string, unknown>)) {
        if (!isSaveKey(key) || typeof value !== 'string') {
          return NextResponse.json({ error: `Invalid save entry: ${key}` }, { status: 400 });
        }
        updates[key] = value;
      }
    }
  }

  const keys = Object.keys(updates);
  if (keys.length === 0) {
    return NextResponse.json({ error: 'No save entries provided' }, { status: 400 });
  }
  if (keys.length > MAX_ENTRIES_PER_REQUEST) {
    return NextResponse.json({ error: 'Too many entries in one request' }, { status: 400 });
  }
  for (const key of keys) {
    if (updates[key].length > MAX_VALUE_LENGTH) {
      return NextResponse.json({ error: `Save entry too large: ${key}` }, { status: 413 });
    }
  }

  try {
    await enqueueWrite(async () => {
      const now = Date.now();
      for (const key of keys) {
        await writeEntry(key, { value: updates[key], updatedAt: now });
      }
    });
  } catch (error) {
    console.error('[api/saves] write failed:', error);
    return NextResponse.json({ error: 'Failed to persist save' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, saved: keys });
}

// DELETE /api/saves?key=xxx
export async function DELETE(request: NextRequest) {
  const key = request.nextUrl.searchParams.get('key');
  if (!isSaveKey(key)) {
    return NextResponse.json({ error: 'Invalid save key' }, { status: 400 });
  }
  try {
    await enqueueWrite(() => deleteEntry(key));
  } catch {
    return NextResponse.json({ error: 'Failed to delete save' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
