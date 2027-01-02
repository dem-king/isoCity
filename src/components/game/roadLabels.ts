import { getFreeRoadTileGeoms, type RoadNet } from '@/games/isocity/roadNet';
import { deckLevel, elevatedCurvePoint, roadLayers, type RoadLevel } from '@/games/isocity/elevated';
import type { Tile } from '@/types/game';
type Label = { name: string; x: number; y: number; angle: number };
type Anchor = { id: string; name: string; x: number; y: number; dx: number; dy: number; roadLevel: RoadLevel };
const namedDeck = (tile: Tile) => tile.elevated?.roadNames || tile.upperRoads?.some(e => e.roadNames);

function collect(tile: Tile, upper: boolean, net: RoadNet | undefined, anchors: Anchor[]) {
  const { x, y } = tile;
  for (const deck of upper ? roadLayers(tile) : [undefined]) {
    const names = (deck ?? tile.building).roadNames;
    if (!names || deck?.ramp) continue;
    const roadLevel = deck ? deckLevel(deck) : 0;
    for (const axis of ['x', 'y'] as const) {
      const name = names[axis];
      if (!name) continue;
      const p = deck?.curve ? elevatedCurvePoint(deck.curve, .5) : null;
      const id = (deck ? 'deck' + roadLevel : axis + (axis === 'x' ? y : x)) + ':' + name;
      anchors.push({ id, name, roadLevel, x: x + (p?.x ?? 0), y: y + (p?.y ?? 0),
        dx: p?.tx ?? Number(axis === 'x'), dy: p?.ty ?? Number(axis === 'y') });
    }
  }
  if (!net || upper || !tile.roadEdgeId) return;
  for (const geom of getFreeRoadTileGeoms(net, x, y)) {
    const edge = net.edges[geom.edgeId];
    if (!edge.roadName || geom.len < .01) continue;
    const pts = geom.pts, i = (pts.length - 2) / 2;
    anchors.push({ id: 'path:' + (edge.streetId ?? edge.id), name: edge.roadName, roadLevel: 0,
      x: pts[i], y: pts[i + 1], dx: pts[i + 2] - pts[i - 2], dy: pts[i + 3] - pts[i - 1] });
  }
}

// The 3D view has no draw queue. Cache candidates per immutable row so camera
// movement and simulation updates do not rescan all the tiles.
const rows = new WeakMap<Tile[], Tile[]>();
export function roadNameAnchors(grid: Tile[][], net?: RoadNet) {
  const paths = net && Object.values(net.edges).some(e => e.roadName) ? net : undefined;
  const anchors: Anchor[] = [];
  for (const row of grid) {
    let list = rows.get(row);
    if (!list) {
      list = row.filter(tile => tile.building.roadNames || namedDeck(tile) || tile.roadEdgeId);
      rows.set(row, list);
    }
    for (const tile of list) {
      if (tile.building.roadNames || paths) collect(tile, false, paths, anchors);
      if (namedDeck(tile)) collect(tile, true, undefined, anchors);
    }
  }
  return anchors;
}

export function positionRoadNames(
  anchors: Anchor[], size: number, measure: (name: string) => number,
  project: (p: Pick<Anchor, 'x' | 'y' | 'roadLevel'>) => { x: number; y: number },
  viewport?: { width: number; height: number },
) {
  const groups = new Map<string, Label[]>();
  for (const a of anchors) {
    const { x, y } = project(a);
    if (viewport && (x < 0 || y < 0 || x > viewport.width || y > viewport.height)) continue;
    const q = project({ x: a.x + a.dx, y: a.y + a.dy, roadLevel: a.roadLevel });
    const angle = Math.atan2(q.y - y, q.x - x);
    const labels = groups.get(a.id) ?? [];
    labels.push({ name: a.name, x, y, angle: Math.abs(angle) > Math.PI / 2 ? angle - Math.PI : angle });
    groups.set(a.id, labels);
  }
  const placed: (Label & { id: string; length: number; w: number; h: number })[] = [];
  for (const [id, labels] of groups) {
    const length = measure(labels[0].name);
    // Depth order is unrelated to distance along a bend. Pick a visible
    // point near the centre, then move outwards to avoid other street names.
    let cx = 0, cy = 0;
    for (const p of labels) { cx += p.x; cy += p.y; }
    cx /= labels.length;
    cy /= labels.length;
    const distance = (p: Label) => (p.x - cx) ** 2 + (p.y - cy) ** 2;
    labels.sort((a, b) => distance(a) - distance(b));
    for (const { name, x, y, angle } of labels) {
      const w = Math.abs(Math.cos(angle)) * length / 2 + size;
      const h = Math.abs(Math.sin(angle)) * length / 2 + size;
      if (placed.some(r => Math.abs(r.x - x) < w + r.w && Math.abs(r.y - y) < h + r.h)) continue;
      placed.push({ id, name, x, y, angle, length, w, h });
      break;
    }
  }
  return placed;
}
