import { TICKS_PER_DAY } from '@/games/isocity/config/realism';
import type { CitizenPost, CitizenTopic } from '@/games/isocity/feedback/types';

/** 一次发帖或评论记一次发言。同一市长的操作不反复抬高热度。 */
export function discussionHeat(post: CitizenPost): number {
  return 1 + (post.comments?.length ?? 0);
}

/** 讨论热度和影响严重程度分开，少量评论的热门帖子也可以凭点赞入选。 */
export function isHotPost(post: CitizenPost): boolean {
  const count = post.comments?.length ?? 0;
  return count >= 4 || (count >= 2 && post.likes >= 50) || post.likes >= 200;
}

/** 限最近一天，优先展示有新讨论的热帖，过滤掉已过时的地点和看过的弹幕。 */
export function chooseHotPost(
  posts: CitizenPost[], tick: number, ignored: CitizenTopic[], seen: ReadonlySet<string>,
): CitizenPost | undefined {
  let selected: CitizenPost | undefined;
  let best = -Infinity;
  for (const post of posts) {
    if (post.tick > tick || tick - post.tick >= TICKS_PER_DAY || post.issue?.retired ||
        seen.has(post.id) || ignored.includes(post.topic) || !isHotPost(post)) continue;
    const activity = post.comments?.at(-1)?.tick ?? post.tick;
    const score = discussionHeat(post) + Math.min(5, Math.log2(post.likes + 1) / 2)
      - 6 * (tick - activity) / TICKS_PER_DAY;
    if (score > best) { best = score; selected = post; }
  }
  return selected;
}
