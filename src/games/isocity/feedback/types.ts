/**
 * 市民吐槽（Citizen Feed）类型定义
 *
 * 见 ISOCITY_CITIZEN_FEED_PLAN.md §4.2。
 * 这是一个**纯展示层**：所有内容都从写实化层的现成数据派生，不改任何模拟数值。
 */

import type { GameState } from '@/games/isocity/types/game';
import type { RoadLevel } from '@/games/isocity/elevated';

export type CitizenMood = 'angry' | 'annoyed' | 'worried' | 'happy' | 'proud' | 'neutral';

export type CitizenTopic =
  | 'traffic'     // 堵车
  | 'parking'     // 停车难
  | 'power'       // 停电
  | 'water'       // 停水
  | 'commute'     // 通勤远
  | 'health'      // 缺医疗
  | 'education'   // 缺学校
  | 'safety'      // 缺治安 / 治安案件
  | 'fire'        // 消防覆盖
  | 'noise'       // 噪声
  | 'pollution'   // 污染
  | 'leisure'     // 公园 / 休闲（正面）
  | 'life'        // 宜居（正面）
  | 'accident'    // 交通事故
  | 'housing'
  | 'jobs'
  | 'weather';

/** 一条市民帖子（存进 GameState.citizenFeed，最新在前） */
export interface CitizenPost {
  /** `${tick}:${key}` */
  id: string;
  /** 生成时的 tick */
  tick: number;
  author: {
    name: string;
    job: string;
    home: { x: number; y: number } | null;
  };
  mood: CitizenMood;
  topic: CitizenTopic;
  text: string;
  textEn?: string;
  /** 同一条动态下的讨论，按时间从早到晚排列。 */
  comments?: CitizenComment[];
  issue?: import('./issues').CitizenIssue;
  hashtag: string;
  likes: number;
  templateId?: string;
  variant?: string;
  /** 可点击定位（「看看去」） */
  locate?: { x: number; y: number };
  priority: 1 | 2 | 3;
  emergency?: boolean;
  placeName?: string;
  scope?: 'site' | 'city' | 'reference';
  roadLevel?: RoadLevel;
}

export interface CitizenComment {
  id: string;
  tick: number;
  author: CitizenPost['author'];
  mood: CitizenMood;
  text: string;
  textEn: string;
  voice: 'helpful' | 'skeptical' | 'humorous' | 'supportive' | 'curious';
  role: 'neighbor' | 'commuter' | 'resident' | 'author' | 'followUp';
  replyTo?: string;
  likes: number;
  /** 点赞者的稳定住宅键，市长的互动另存在本机笔记中。 */
  likedBy?: string[];
}

export const COMMENT_LIKE_LIMIT = 12;

/** 按原帖发布时的关注度划分，避免后续操作改变讨论上限。 */
export function commentLimit(post: CitizenPost) {
  return post.emergency || post.priority === 3 || post.likes >= 500 ? 15 : 6;
}

/**
 * 生成一条市民帖子需要读取的最小状态切片（供 simulateTick 与单测构造）。
 * 用 Pick 限定，保证这个模块不会碰到模拟层的其它任何字段。
 */
export type CitizenFeedView = Pick<
  GameState,
  | 'grid' | 'gridSize' | 'satisfaction' | 'realismMetrics' | 'roadStates' | 'services' | 'tick' | 'citizenFeed'
  // P1：生活流 / 天气 / 出行 / 月同比 / 就业
  | 'clock' | 'trips' | 'devQueue' | 'yearbook' | 'stats' | 'day'
> & Partial<Pick<GameState, 'districts' | 'roadNet' | 'realism' | 'citizenGridOffset' | 'citizenFeedHistory'>> & {
  /** 由整点报告复用模拟层的遍历结果。 */
  residentKeys?: string[];
  activeFires?: Array<{ x: number; y: number }>;
  amenities?: Array<{ x: number; y: number; justCompleted?: boolean }>;
};

/** 检测层 → 文案层的候选事件（仅在单次生成内存在，不存档） */
export interface CitizenCandidate {
  /** 去重 key：`topic:x,y` */
  key: string;
  topic: CitizenTopic;
  mood: CitizenMood;
  priority: 1 | 2 | 3;
  emergency?: boolean;
  placeName?: string;
  scope?: 'site' | 'city' | 'reference';
  roadLevel?: RoadLevel;
  /** 排序用权重（越大越优先） */
  weight: number;
  /** 吐槽指向的地块（可定位） */
  locate: { x: number; y: number };
  /** 发言人住的住宅地块（决定姓名 / 职业） */
  home: { x: number; y: number };
  hashtag: string;
  /** 文案数值槽位（必须来自当前 state） */
  params: Record<string, string | number>;
  /** 可选：文案变体（compose 的 VARIANT_TEMPLATES 键）；缺省用话题模板 */
  variant?: string;
  /** 可选：同话题 + 同地块的冷却 tick 数（缺省 192）；月报等低频话题可拉长 */
  cooldownTicks?: number;
  /** 按小时段加权，只影响常规动态。 */
  peakHours?: [number, number];
  /** 事实校验：生成前再读一次来源数据，对不上就丢弃（防「胡说」） */
  verify: (view: CitizenFeedView) => boolean;
}
