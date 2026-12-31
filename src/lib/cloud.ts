import { createWorkBuddyCloud, type WorkBuddyCloudClient } from '@tencent-ai/workbuddy-cloud-sdk';

/**
 * 云服务公开配置（激活云服务时下发的 publicConfig）。
 * 只包含可暴露给前端的应用标识，不含任何密钥；安全性依赖服务端 Origin 精确匹配与数据库 RLS。
 */
export const CLOUD_PUBLIC_CONFIG = {
  endpoint: 'https://iso-city-world.app.workbuddy.host',
  oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey: 'wbpk_N8rBhFO346Ctru4NYINTAR_fU11mFmlpyKaD0bM2f8yd8W5RBt2imXW',
} as const;

/** 用户存档表（按 owner_id + RLS 隔离，客户端永远不传 owner_id） */
export const SAVES_TABLE = 'city_saves';

/** city_saves 表结构（与云数据库保持一致） */
export type CitySaveRow = {
  id: number;
  owner_id: string;
  save_key: string;
  value: string;
  updated_at: string;
  created_at: string;
};

export type CitySaveInsert = {
  id?: number;
  /** 不传：由 DEFAULT auth.uid() 填充，RLS 会拒绝伪造的 owner_id */
  owner_id?: string;
  save_key: string;
  value: string;
  updated_at?: string;
  created_at?: string;
};

export type CloudDatabase = {
  public: {
    Tables: {
      city_saves: {
        Row: CitySaveRow;
        Insert: CitySaveInsert;
        Update: Partial<Pick<CitySaveRow, 'value' | 'updated_at'>>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};

let client: WorkBuddyCloudClient<CloudDatabase> | null = null;

/**
 * 懒加载单例：避免在服务端预渲染阶段初始化（SDK 的凭据存储默认使用 localStorage）。
 * Auth / Database 共用同一个客户端，登录后数据库请求会自动携带会话。
 */
export function getCloud(): WorkBuddyCloudClient<CloudDatabase> {
  if (!client) {
    client = createWorkBuddyCloud<CloudDatabase>({
      endpoint: CLOUD_PUBLIC_CONFIG.endpoint,
      oauthRelayBaseUrl: CLOUD_PUBLIC_CONFIG.oauthRelayBaseUrl,
      publishableKey: CLOUD_PUBLIC_CONFIG.publishableKey,
    });
  }
  return client;
}
