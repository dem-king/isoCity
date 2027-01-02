import type { CitizenFeedView, CitizenPost, CitizenTopic } from '@/games/isocity/feedback/types';
import { issueStatus } from '@/games/isocity/feedback/issues';
import { siteTile } from '@/games/isocity/freeBuildings';
import type { OverlayMode } from '@/components/game/types';
import {
  deckLevel, ELEVATED_DIR_STEP, rampHeightAt, rampHighDirection, type RoadLevel,
} from '@/games/isocity/elevated';
import type { Tile } from '@/types/game';

type Point = { x: number; y: number };
export type CitizenTarget = Point & { roadLevel?: RoadLevel; highlight?: boolean; roadCenter?: Point };
export type LocatedPost = CitizenPost & { locate: Point };

export function hasCitizenLocation(post: CitizenPost, size: number, grid?: Tile[][]): post is LocatedPost {
  const p = post.locate;
  if (!p || post.scope === 'city' || !Number.isFinite(p.x) || !Number.isFinite(p.y)
      || p.x < 0 || p.y < 0 || p.x >= size || p.y >= size) return false;
  // 仅当原址仍有实体时，才接受手建建筑的小数坐标。
  return grid ? !!siteTile(grid, p.x, p.y) : Number.isInteger(p.x) && Number.isInteger(p.y);
}

const layers: Partial<Record<CitizenTopic, OverlayMode>> = {
  power: 'power', water: 'water', traffic: 'traffic', parking: 'parking', fire: 'fire',
  noise: 'noise', safety: 'police', health: 'health', education: 'education', commute: 'accessibility',
};

export function citizenLayer(post: CitizenPost): OverlayMode | undefined {
  if (post.scope === 'city') return;
  if (post.variant === 'trips_transit') return 'transit';
  if (post.topic === 'accident') return 'traffic';
  return layers[post.topic];
}

/** Old posts lack scope. Never present a citywide event or proxy as a confirmed site. */
export function isCitizenSite(post: CitizenPost, size: number, grid?: Tile[][]): post is LocatedPost {
  if (!hasCitizenLocation(post, size, grid)) return false;
  if (post.scope) return post.scope === 'site';
  if (post.variant) return post.variant === 'parking_local' || post.variant.startsWith('new_');
  return ['power', 'water', 'traffic', 'commute', 'noise', 'pollution', 'health', 'education', 'safety', 'fire', 'leisure'].includes(post.topic);
}

export function citizenSites(view: CitizenFeedView, ignored: CitizenTopic[]): LocatedPost[] {
  return view.citizenFeed.filter((p): p is LocatedPost => !ignored.includes(p.topic)
    && isCitizenSite(p, view.gridSize, view.grid)
    && !p.issue?.retired && issueStatus(view, p) !== 'resolved');
}

export function chooseCitizenReminder(
  posts: CitizenPost[], mode: 'badge' | 'major' | 'featured', ignored: CitizenTopic[],
  tick: number, readTick: number,
): CitizenPost | undefined {
  if (mode === 'badge' || tick <= readTick) return;
  const fresh = posts.filter(p => p.tick === tick && !ignored.includes(p.topic));
  const emergency = fresh.find(p => p.emergency);
  if (emergency || mode === 'major') return emergency;
  return fresh.filter(p => p.priority > 1 || p.likes >= 20 || p.mood === 'proud' || p.mood === 'happy')
    .sort((a, b) => b.priority - a.priority || b.likes - a.likes)[0];
}

export type CitizenProjection = (target: CitizenTarget) => Point;

/** A ramp uses its entry level in traffic statistics, its actual surface height on the map. */
export function citizenRoadHeight({ x, y, roadLevel, roadCenter }: CitizenTarget, grid: Tile[][]) {
  if (roadLevel === undefined) return 0;
  const u = roadCenter?.x ?? Math.round(x), v = roadCenter?.y ?? Math.round(y);
  const tile = grid[v]?.[u];
  const slope = tile?.elevated;
  if (slope?.ramp && (roadLevel === deckLevel(slope) || roadLevel === (slope.baseLevel ?? 0))) {
    const { dx, dy } = ELEVATED_DIR_STEP[rampHighDirection(slope)];
    return rampHeightAt(slope, .5 + dx * (x - u) + dy * (y - v));
  }
  return roadLevel;
}

export interface CitizenCluster extends Point {
  posts: LocatedPost[];
}

/** Feed is capped at 40. Keep anchors on real tiles, grouping nearby pins at the current zoom. */
export function citizenClusters(posts: LocatedPost[], project: CitizenProjection): CitizenCluster[] {
  const result: CitizenCluster[] = [];
  for (const post of posts) {
    const { x, y } = project({ ...post.locate, roadLevel: post.roadLevel });
    const group = result.find(p => Math.abs(p.x - x) < 48 && Math.abs(p.y - y) < 48);
    if (group) group.posts.push(post);
    else result.push({ x, y, posts: [post] });
  }
  return result;
}
