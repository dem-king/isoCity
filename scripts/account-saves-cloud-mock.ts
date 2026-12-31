/**
 * 测试替身：用于 scripts/test-account-saves.ts 的云数据库与账号会话模拟。
 * 通过 esbuild 的 --alias:@/lib/cloud=./scripts/account-saves-cloud-mock.ts 注入，
 * 不参与应用运行时代码。
 */
type Row = { owner_id: string; save_key: string; value: string; updated_at: string };

export const SAVES_TABLE = 'city_saves';

export const mockCloud: {
  /** 当前登录的账号（模拟会话身份，RLS 按它隔离行） */
  user: string | null;
  rows: Row[];
  /** none=正常；writes=写操作失败；all=读写都失败 */
  failMode: 'none' | 'writes' | 'all';
  selectCalls: number;
  upsertCalls: number;
  deleteCalls: number;
} = {
  user: null,
  rows: [],
  failMode: 'none',
  selectCalls: 0,
  upsertCalls: 0,
  deleteCalls: 0,
};

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), 5));
}

function makeQuery(op: 'select' | 'upsert' | 'delete', payload?: Array<{ save_key: string; value: string; updated_at?: string }>) {
  let deleteKey: string | null = null;

  const exec = async () => {
    if (mockCloud.failMode === 'all' || (mockCloud.failMode === 'writes' && op !== 'select')) {
      return { data: null, error: { message: 'mock network failure' } };
    }
    if (!mockCloud.user) {
      // 未登录：RLS 下没有任何可见/可写的行
      if (op === 'select') return { data: [], error: null };
      return { data: null, error: { message: 'new row violates row-level security policy' } };
    }
    if (op === 'select') {
      mockCloud.selectCalls += 1;
      const data = mockCloud.rows
        .filter((row) => row.owner_id === mockCloud.user)
        .map((row) => ({ save_key: row.save_key, value: row.value }));
      return { data, error: null };
    }
    if (op === 'upsert') {
      mockCloud.upsertCalls += 1;
      for (const item of payload ?? []) {
        const index = mockCloud.rows.findIndex((row) => row.owner_id === mockCloud.user && row.save_key === item.save_key);
        const row: Row = { owner_id: mockCloud.user, save_key: item.save_key, value: item.value, updated_at: item.updated_at ?? '' };
        if (index >= 0) mockCloud.rows[index] = row;
        else mockCloud.rows.push(row);
      }
      return { data: null, error: null };
    }
    mockCloud.deleteCalls += 1;
    mockCloud.rows = mockCloud.rows.filter((row) => !(row.owner_id === mockCloud.user && row.save_key === deleteKey));
    return { data: null, error: null };
  };

  const builder: Record<string, unknown> = {
    select: () => builder,
    eq: (_column: string, value: string) => {
      if (op === 'delete') deleteKey = value;
      return builder;
    },
    then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => delay(exec()).then(resolve, reject),
  };
  return builder;
}

export function getCloud() {
  return {
    database: {
      from: (table: string) => {
        if (table !== SAVES_TABLE) throw new Error(`unexpected table: ${table}`);
        return {
          select: () => makeQuery('select'),
          upsert: (payload: { save_key: string; value: string; updated_at?: string } | Array<{ save_key: string; value: string; updated_at?: string }>) =>
            makeQuery('upsert', Array.isArray(payload) ? payload : [payload]),
          delete: () => makeQuery('delete'),
        };
      },
    },
  };
}
