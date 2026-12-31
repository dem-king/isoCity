import { isRoadTool, isSlowRoadType } from '@/lib/roadTypes';
import { matchesTrackType, MAX_BRIDGE_SPAN } from '@/lib/simulation';
import type { Tile, Tool } from '@/types/game';

export type RoadPathPoint = { x: number; y: number };
export type TrackAxis = 'h' | 'v' | null;
export type TrackDrag = {
  tool: Tool;
  start: RoadPathPoint;
  end: RoadPathPoint;
  axis: TrackAxis;
};

export function surfaceTrackType(tool: Tool) {
  if (isRoadTool(tool)) return 'road';
  return tool === 'rail' || tool === 'hsr' ? tool : null;
}

// 起步时容易滑入相邻格，拖出两格再锁定方向。短拖在松开时按主轴补线。
export function snapTrackEnd(start: RoadPathPoint, end: RoadPathPoint, axis: TrackAxis) {
  const dx = Math.abs(end.x - start.x);
  const dy = Math.abs(end.y - start.y);
  if (!axis && Math.max(dx, dy) >= 2) axis = dx >= dy ? 'h' : 'v';
  return {
    axis,
    end: { x: axis === 'v' ? start.x : end.x, y: axis === 'h' ? start.y : end.y },
  };
}

export function moveTouchTrack(track: TrackDrag, point: RoadPathPoint | null, distancePx: number): TrackDrag {
  // A tap on a tile edge can drift across it. Once drawing, allow dragging back to the start.
  const atStart = track.start.x === track.end.x && track.start.y === track.end.y;
  if (!point || (atStart && distancePx < 6)) return track;
  const { axis, end } = snapTrackEnd(track.start, point, track.axis);
  if (track.end.x === end.x && track.end.y === end.y && track.axis === axis) return track;
  return { ...track, end, axis };
}

/** Include every tile in order, even when a fast drag skips several touch events. */
export function buildStraightPath(start: RoadPathPoint, end: RoadPathPoint, axis: TrackAxis): RoadPathPoint[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const horizontal = axis ? axis === 'h' : Math.abs(dx) >= Math.abs(dy);
  const length = Math.abs(horizontal ? dx : dy);
  const stepX = horizontal ? Math.sign(dx) : 0;
  const stepY = horizontal ? 0 : Math.sign(dy);
  return Array.from({ length: length + 1 }, (_, i) => ({
    x: start.x + stepX * i,
    y: start.y + stepY * i,
  }));
}

/** Inside the drag we can lay a new approach. Outside it only an existing track counts. */
export function trackPreview(grid: Tile[][], path: RoadPathPoint[], tool: Tool) {
  const trackType = surfaceTrackType(tool);
  const status: ('land' | 'valid' | 'invalid')[] = path.map(({ x, y }) =>
    grid[y]?.[x]?.building.type === 'water' ? 'invalid' : 'land');
  if (!trackType || isSlowRoadType(tool) || !status.includes('land')) return status;

  const hasApproach = (index: number) => {
    const point = path[index];
    if (!point) {
      const edge = index < 0 ? path[0] : path[path.length - 1];
      const next = index < 0 ? path[1] : path[path.length - 2];
      const outside = grid[2 * edge.y - next.y]?.[2 * edge.x - next.x];
      return outside && matchesTrackType(outside, trackType);
    }
    const tile = grid[point.y]?.[point.x];
    if (!tile) return false;
    const { type, railGrade } = tile.building;
    return matchesTrackType(tile, trackType) || type === 'grass' || type === 'tree' ||
      (trackType === 'road' && type === 'rail' && railGrade !== 'high_speed');
  };

  for (let i = 0; i < path.length; i++) {
    if (status[i] === 'land') continue;
    const start = i;
    while (status[i + 1] === 'invalid') i++;
    if (i - start + 1 <= MAX_BRIDGE_SPAN && hasApproach(start - 1) && hasApproach(i + 1)) {
      status.fill('valid', start, i + 1);
    }
  }
  return status;
}
