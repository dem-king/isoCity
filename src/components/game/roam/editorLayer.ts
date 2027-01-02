import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { isRoadType } from '@/lib/roadTypes';
import { getBuildingSize } from '@/lib/simulation';
import type { GameState, Tile } from '@/types/game';
import { deckLevel, elevatedAt, ELEVATED_DIR_STEP, isElevatedRoadKind, rampHighDirection, roadLayers, type RoadLevel } from '@/games/isocity/elevated';
import { curvePointAt, curveTangentAt, edgeEndpoints, type FreeRoadDraft, type Pt } from '@/games/isocity/roadNet';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { activeBuildingTiles } from '@/games/isocity/freeBuildings';
import { planBusLines } from '@/games/isocity/transit/busNetwork';
import { districtColor, districtContours, type DistrictMap } from '../districtMap';
import { getOverlayFillStyle, OVERLAY_HIGHLIGHT_COLORS, OVERLAY_TO_BUILDING_TYPES } from '../overlays';
import { roadHeightAt } from '../terrainProjection';
import type { OverlayMode } from '../types';
import { cameraFloorLevel } from './camera';
import type { createCityLayers } from './cityLayers';
import { createEditorPicker } from './editorPicking';
import type { ElevatedRoadPlan } from '@/games/isocity/elevatedRoadPlan';
import { DECK_HEIGHT, deckSections, PAVEMENT_HEIGHT, rampHeight3D, type DeckSection } from './interchange';
import { ROAD_HALF_WIDTH } from '../streetDimensions';
import { streetEnds, type RoadSelection } from '../roadSelection';
import { lotPoint, buildingLot, type LotPose, type BuildingLot } from '../roadsideLots';

export type { EditorHit } from './editorPicking';
export type EditorPreview = {
  tiles: Pt[];
  lots?: BuildingLot[];
  siteHint?: string;
  valid: boolean;
  color?: number;
  level?: RoadLevel;
  deckPlan?: Extract<ElevatedRoadPlan, { ok: true }>;
  removal?: boolean;
  curve?: FreeRoadDraft;
  handles?: { points: Pt[]; radius: number; levels?: RoadLevel[] };
  fence?: boolean;
  selection?: boolean;
  road?: RoadSelection;
};

type Paint = { color: THREE.Color; alpha: number };
type Stroke = (x0: number, z0: number, x1: number, z1: number, accent?: boolean) => void;
const paint = (hex: number | string, alpha: number): Paint => ({ color: new THREE.Color(hex), alpha });

function lotProjection(lot: LotPose) {
  return (u: number, v: number) => {
    const { x, z } = lotPoint(lot, u, v);
    return { x, y: z };
  };
}

function markerHeight(grid: Tile[][], x: number, z: number, elevated: RoadLevel, lift = .014) {
  const u = Math.round(x), v = Math.round(z);
  const tile = grid[v]?.[u];
  let h = cameraFloorLevel(grid, x, z);
  if (tile?.terrainSpan === 'bridge') h = Math.max(h, roadHeightAt(grid, x, z, true));
  const water = tile?.building.type === 'water' && !elevated;
  let y = (water ? -.055 : h * TERRAIN_STEP_3D) + lift;
  if (elevated) {
    const e = elevatedAt(tile, elevated);
    if (e?.ramp) {
      const { dx, dy } = ELEVATED_DIR_STEP[rampHighDirection(e)];
      y += rampHeight3D(e, .5 + dx * (x - u) + dy * (z - v));
    } else y += DECK_HEIGHT * elevated;
  }
  return y;
}

// 数据图、城区与施工填色各用一次绘制。按需扩容，鼠标拖动时只上传本帧写入的区域。
// 在楼群中也能看清用地与地下线路，且不影响拾取、阴影与场景深度。
class TintLayer {
  private mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
    transparent: true, vertexColors: true, depthTest: false, depthWrite: false,
    side: THREE.DoubleSide, fog: false, toneMapped: false,
  }));
  private positions = new THREE.BufferAttribute(new Float32Array(0), 3);
  private colors = new THREE.BufferAttribute(new Uint8Array(0), 4, true);
  private count = 0;
  private grid: Tile[][] = [];
  elevation: RoadLevel = 0;
  lift = .014;

  constructor(scene: THREE.Scene, name: string, order: number) {
    this.mesh.name = name;
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
    this.mesh.material.forceSinglePass = true;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  begin(grid: Tile[][]) {
    this.count = 0;
    this.grid = grid;
    this.elevation = 0;
  }

  private grow() {
    const capacity = Math.max(256, this.positions.count * 2);
    const xyz = new Float32Array(capacity * 3), rgba = new Uint8Array(capacity * 4);
    xyz.set(this.positions.array);
    rgba.set(this.colors.array);
    this.positions = new THREE.BufferAttribute(xyz, 3).setUsage(THREE.DynamicDrawUsage);
    this.colors = new THREE.BufferAttribute(rgba, 4, true).setUsage(THREE.DynamicDrawUsage);
    const indices = new Uint32Array(capacity / 4 * 6);
    for (let i = 0; i < capacity; i += 4) indices.set([i, i + 1, i + 3, i + 1, i + 2, i + 3], i / 4 * 6);
    this.mesh.geometry.dispose();
    this.mesh.geometry = new THREE.BufferGeometry();
    this.mesh.geometry.setAttribute('position', this.positions);
    this.mesh.geometry.setAttribute('color', this.colors);
    this.mesh.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  }

  finish() {
    this.grid = [];
    this.mesh.visible = this.count > 0;
    this.mesh.geometry.setDrawRange(0, this.count / 4 * 6);
    if (!this.count) return;
    for (const attr of [this.positions, this.colors]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, this.count * attr.itemSize);
      attr.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }

  private point(x: number, z: number, { color, alpha }: Paint, height?: number) {
    if (this.count === this.positions.count) this.grow();
    this.positions.setXYZ(this.count, x, height ?? markerHeight(this.grid, x, z, this.elevation, this.lift), z);
    this.colors.setXYZW(this.count++, color.r, color.g, color.b, alpha);
  }

  private rect(x0: number, z0: number, x1: number, z1: number, ink: Paint) {
    this.point(x0, z0, ink);
    this.point(x0, z1, ink);
    this.point(x1, z1, ink);
    this.point(x1, z0, ink);
  }

  tile(x: number, z: number, ink: Paint, radius = .5) {
    // 格心是地形顶点，坡地需在中心分四块，三角形的对角线与地表一致。
    for (let j = z - 1; j <= z + 1; j++) for (let i = x - 1; i <= x + 1; i++) {
      if (this.grid[j]?.[i]?.heightLevel || this.grid[j]?.[i]?.terrainSpan) {
        this.rect(x - radius, z - radius, x, z, ink);
        this.rect(x, z - radius, x + radius, z, ink);
        this.rect(x - radius, z, x, z + radius, ink);
        this.rect(x, z, x + radius, z + radius, ink);
        return;
      }
    }
    this.rect(x - radius, z - radius, x + radius, z + radius, ink);
  }

  // 沿服务设施的实际占地标边，竣工后加亮，避免原点格的实心色块遮住模型。
  facility({ x, y, building }: Tile, source: Paint) {
    const { width, height } = getBuildingSize(building.type, this.grid, x, y);
    const pose = buildingLot(this.grid, x, y) ?? { cx: x + (width - 1) / 2, cz: y + (height - 1) / 2, dx: 0, dz: 1 };
    const point = lotProjection(pose);
    const built = (building.constructionProgress ?? 100) >= 100;
    const ink = built ? source : { color: source.color, alpha: .58 };
    const r = built ? .029 : .012, w = width / 2 - .01 - r, d = height / 2 - .01 - r;
    for (const side of [-1, 1]) {
      this.segment(point(-w - r, side * d), point(w + r, side * d), r, ink);
      this.segment(point(side * w, -d + r), point(side * w, d - r), r, ink);
    }
  }

  segment(a: Pt, b: Pt, radius: number, ink: Paint) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (!len) return;
    const dx = radius * (b.y - a.y) / len, dz = radius * (a.x - b.x) / len;
    this.point(a.x + dx, a.y + dz, ink);
    this.point(a.x - dx, a.y - dz, ink);
    this.point(b.x - dx, b.y - dz, ink);
    this.point(b.x + dx, b.y + dz, ink);
  }

  dot(p: Pt, radius: number, ink: Paint, steps = 16, cap?: { angle: number; line: Stroke }) {
    const start = cap ? cap.angle - Math.PI / 2 : 0;
    const step = (cap ? Math.PI : 2 * Math.PI) / steps;
    for (let i = 0; i < steps; i++) {
      const a = start + i * step, b = a + step;
      const x = p.x + Math.cos(a) * radius, z = p.y + Math.sin(a) * radius;
      const u = p.x + Math.cos(b) * radius, v = p.y + Math.sin(b) * radius;
      this.point(p.x, p.y, ink);
      this.point(x, z, ink);
      this.point(u, v, ink);
      this.point(p.x, p.y, ink);
      cap?.line(x, z, u, v);
    }
  }

  // 直接使用桥面绘制的断面，预览和落位共用弯道、坡度、路幅与分岔口。
  deck(sections: DeckSection[], ink: Paint, edges: number[], selected = false) {
    const sides = ({ x, z, y, tx, tz, half }: DeckSection) => [-half, half].map(d => {
      const px = x - d * tz, pz = z + d * tx;
      const py = selected ? roadHeightAt(this.grid, px, pz, true) * TERRAIN_STEP_3D + y
        : cameraFloorLevel(this.grid, px, pz) * TERRAIN_STEP_3D + y + .014;
      return { x: px, y: py, z: pz };
    });
    let last = sides(sections[0]);
    for (let i = 1; i < sections.length; i++) {
      const next = sides(sections[i]);
      for (const p of [last[0], last[1], next[1], next[0]]) this.point(p.x, p.z, ink, p.y);
      for (let j = 0; j < 2; j++) {
        const a = last[j], b = next[j];
        edges.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
      last = next;
    }
  }

  path(curve: FreeRoadDraft, ink: Paint, radius: number, line: Stroke, caps?: { start: boolean; end: boolean }) {
    const a = { x: curve.ax, y: curve.ay }, b = { x: curve.bx, y: curve.by };
    const c = curve.cx === undefined || curve.cy === undefined ? undefined : { x: curve.cx, y: curve.cy };
    const length = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y);
    const steps = THREE.MathUtils.clamp(Math.ceil((c ? length(a, c) + length(c, b) : length(a, b)) * 6), 1, 4096);
    let left: Pt | undefined, right: Pt | undefined;
    for (let i = 0; i <= steps; i++) {
      const p = curvePointAt(a, b, c, i / steps);
      const tangent = curveTangentAt(a, b, c, i / steps);
      const len = Math.hypot(tangent.x, tangent.y);
      if (len < 1e-8) continue;
      if ((i === 0 && caps?.start) || (i === steps && caps?.end)) {
        this.dot(p, radius, ink, 12, { angle: Math.atan2(tangent.y, tangent.x) + (i ? 0 : Math.PI), line });
      }
      const dx = radius * tangent.y / len, dz = radius * -tangent.x / len;
      const l = { x: p.x + dx, y: p.y + dz }, r = { x: p.x - dx, y: p.y - dz };
      if (left && right) {
        this.point(left.x, left.y, ink);
        this.point(right.x, right.y, ink);
        this.point(r.x, r.y, ink);
        this.point(l.x, l.y, ink);
        line(left.x, left.y, l.x, l.y);
        line(right.x, right.y, r.x, r.y);
      }
      left = l;
      right = r;
    }
  }
}

function paintSelectedRoad(grid: Tile[][], road: RoadSelection, markers: TintLayer, edges: number[], line: Stroke) {
  const ink = paint(0x67d8ff, .25);
  if (road.layer === 'vector') {
    const end = streetEnds(road.edges);
    for (const edge of road.edges) {
      const path = edgeEndpoints(road.net, edge);
      if (!path) continue;
      const { a, b, ctrl } = path;
      markers.path({ ax: a.x, ay: a.y, bx: b.x, by: b.y, cx: ctrl?.x, cy: ctrl?.y },
        ink, ROAD_HALF_WIDTH[edge.kind], line, { start: end(edge.a), end: end(edge.b) });
    }
    return;
  }
  if (road.layer === 'ground') {
    const half = ROAD_HALF_WIDTH[road.kind];
    const tx = Number(road.cells[0].axis === 'x'), tz = 1 - tx;
    const along = road.cells.map(p => tx ? p.x : p.y);
    const start = Math.min(...along), end = Math.max(...along);
    for (const { x, y: z } of road.cells) {
      const s = tx ? x : z;
      const strip = [s === start ? -half : -.5, 0, s === end ? half : .5].map(t => ({
        x: x + tx * t, z: z + tz * t, tx, tz, y: PAVEMENT_HEIGHT, half,
      }));
      markers.deck(strip, ink, edges, true);
    }
    return;
  }
  for (const { x, y, height, axis } of road.cells) {
    const deck = elevatedAt(grid[y]?.[x], height);
    if (!isElevatedRoadKind(deck)) continue;
    for (const strip of deckSections(grid, x, y, deck, axis)) markers.deck(strip, ink, edges, true);
  }
}

function paintOverlay(layer: TintLayer, state: GameState, mode: Exclude<OverlayMode, 'none'>) {
  const { grid, services } = state;
  // 同一图层常只有少量不同的 rgba 值。
  const palette = new Map<string, Paint>();
  function rgba(style: string) {
    let tint = palette.get(style);
    if (!tint) {
      const [r, g, b, alpha] = style.slice(5, -1).split(',').map(Number);
      tint = { color: new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace), alpha };
      palette.set(style, tint);
    }
    return tint;
  }
  const sources = OVERLAY_TO_BUILDING_TYPES[mode];
  const source = sources.length ? rgba(OVERLAY_HIGHLIGHT_COLORS[mode]) : null;
  const served = source && { color: source.color, alpha: .24 };
  const service = mode === 'power' || mode === 'water' || mode === 'fire' || mode === 'police' ||
    mode === 'health' || mode === 'education' ? services[mode] : null;
  const coverage = { fire: 0, police: 0, health: 0, education: 0 };
  for (const tile of activeBuildingTiles(grid)) {
    const { building } = tile;
    const x = Math.round(tile.x), y = Math.round(tile.y);
    if (building.type === 'water' && !tile.elevated) continue;
    layer.elevation = mode === 'transit' && (tile.elevated?.type === 'rail' || tile.elevated?.type === 'station') ? 1 : 0;
    if (source && sources.includes(building.type)) {
      layer.facility(tile, source);
      continue;
    }
    if (service) {
      coverage.fire = services.fire[y][x];
      coverage.police = services.police[y][x];
      coverage.health = services.health[y][x];
      coverage.education = services.education[y][x];
    }
    const tint = rgba(getOverlayFillStyle(mode, tile, coverage));
    const ink = tint.alpha ? tint : service?.[y][x] && served;
    if (ink) {
      if (building.freeLot) {
        const [cx, cz, yaw] = building.freeLot;
        const half = getBuildingSize(building.type).width / 2;
        const point = lotProjection({ cx, cz, dx: Math.sin(yaw), dz: Math.cos(yaw) });
        layer.segment(point(-half, 0), point(half, 0), half, ink);
      } else layer.tile(x, y, ink);
    }
    if (mode === 'traffic' && isElevatedRoadKind(tile.elevated)) {
      for (const e of roadLayers(tile)) {
        const road = state.roadStates[x + ',' + y + ',' + deckLevel(e)];
        const traffic = road?.capacity ? road.flow / road.capacity : 0;
        layer.elevation = deckLevel(e);
        layer.tile(x, y, rgba(getOverlayFillStyle(mode, {
          ...tile, building: { ...building, type: e.type as Tile['building']['type'] }, traffic,
        }, coverage)), .32);
      }
    }
  }
  if (mode !== 'transit') return;
  layer.elevation = 0;
  const white = paint(0xffffff, 1);
  for (const { path, color, stops, depot } of planBusLines(grid, grid.length)) {
    const ink = paint(color, .98);
    for (let i = 1; i < path.length; i++) layer.segment(path[i - 1], path[i], .073, ink);
    for (const stop of stops) {
      layer.dot(stop, .26, white);
      layer.dot(stop, .18, ink);
    }
    layer.tile(depot.x, depot.y, white, .37);
    layer.tile(depot.x, depot.y, ink, .29);
  }
}

const zones = {
  residential: paint(0x38d886, .54),
  commercial: paint(0x5597f4, .58),
  industrial: paint(0xffb345, .56),
};

function paintZones(layer: TintLayer, grid: Tile[][], editing: boolean) {
  for (const row of grid) for (const { x, y, zone, building } of row) {
    if (zone === 'none' || !zones[zone] || (!editing && building.type !== 'grass' && building.type !== 'tree')) continue;
    layer.tile(x, y, zones[zone], .463);
  }
}

function paintDistricts(layer: TintLayer, state: GameState, selected?: string) {
  const { gridSize: size, districts = [] } = state;
  const stride = size + 1;
  const corner = (index: number) => ({ x: index % stride - .5, y: Math.floor(index / stride) - .5 });
  const underlay = paint(0x0a1e30, .65);
  for (const area of districts) {
    const active = area.id === selected;
    const color = districtColor(area);
    const fill = paint(color, active ? .35 : .14), rim = paint(color, .98);
    for (const cell of area.cells) layer.tile(cell % size, Math.floor(cell / size), fill);
    for (const ring of districtContours(area.cells, size)) {
      for (let i = 0; i < ring.length; i++) {
        const a = corner(ring[i]), b = corner(ring[(i + 1) % ring.length]);
        layer.segment(a, b, active ? .088 : .063, underlay);
        if (area.kind === 'community') {
          b.x = THREE.MathUtils.lerp(a.x, b.x, .68);
          b.y = THREE.MathUtils.lerp(a.y, b.y, .68);
        }
        layer.segment(a, b, active ? .059 : .036, rim);
      }
    }
  }
}

// 只描占地暴露在外的边，包括缺口和孔洞。预览可以越过地图边界，
// 因此使用占地自己的行宽并在左右留空，避免相邻行首尾被误判为共边。
function traceFootprint(tiles: Pt[], line: Stroke) {
  let min = Infinity, max = -Infinity;
  for (const { x } of tiles) {
    min = Math.min(min, x);
    max = Math.max(max, x);
  }
  const stride = max - min + 3;
  const cells = new Set(tiles.map(({ x, y }) => y * stride + x));
  // 每半格采样一次坡面，仅在外角加短亮线。向内微收以免采到邻格桥面或水岸。
  const r = .49, tip = .18;
  function side(x: number, z: number, dx: number, dz: number, from: boolean, to: boolean) {
    const a = from ? r : .5, b = to ? r : .5;
    line(x - dx * a, z - dz * a, x, z);
    line(x, z, x + dx * b, z + dz * b);
    if (from) line(x - dx * r, z - dz * r, x - dx * (r - tip), z - dz * (r - tip), true);
    if (to) line(x + dx * r, z + dz * r, x + dx * (r - tip), z + dz * (r - tip), true);
  }
  for (const { x, y } of tiles) {
    const key = y * stride + x;
    const west = !cells.has(key - 1), east = !cells.has(key + 1);
    const north = !cells.has(key - stride), south = !cells.has(key + stride);
    if (north) side(x, y - r, 1, 0, west, east);
    if (south) side(x, y + r, 1, 0, west, east);
    if (west) side(x - r, y, 0, 1, north, south);
    if (east) side(x + r, y, 0, 1, north, south);
  }
}

// +v 指向街道。填色、边线和角标都沿实际地块旋转，施工时在临街侧内沿画出朝向。
function traceRoadsideLot(lot: BuildingLot, line: Stroke, markers: TintLayer, fill?: Paint, guide = false) {
  const r = lot.size / 2 - .01;
  const point = lotProjection(lot);
  if (fill) markers.segment(point(0, -r), point(0, r), r, fill);
  const corners = [point(-r, -r), point(-r, r), point(r, r), point(r, -r)];
  const tip = .18 / (2 * r);
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    const x = (b.x - a.x) * tip, z = (b.y - a.y) * tip;
    line(a.x, a.y, b.x, b.y);
    line(a.x, a.y, a.x + x, a.y + z, true);
    line(b.x, b.y, b.x - x, b.y - z, true);
  }
  if (guide) {
    const nose = point(0, r - .065);
    for (const side of [-.11, .11]) {
      const wing = point(side, r - .155);
      line(wing.x, wing.y, nose.x, nose.y, true);
    }
  }
}

// 环径与路面同宽。起笔时加四个短刻度，拖动后只保留两端的环和圆心。
function traceHandle(p: Pt, radius: number, markers: TintLayer, ink: Paint, line: Stroke, pixel: number, ticks: boolean) {
  const steps = radius > pixel * 60 ? 96 : 48;
  markers.dot(p, radius, ink, steps);
  const center = Math.min(radius * .3, pixel * 2.8);
  markers.dot(p, center, paint(0x092336, .86));
  markers.dot(p, center * .68, paint(0xffffff, 1));
  let x = p.x + radius, z = p.y;
  for (let i = 1; i <= steps; i++) {
    const angle = i * 2 * Math.PI / steps;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const u = p.x + radius * dx, v = p.y + radius * dz;
    line(x, z, u, v);
    if (ticks && i % (steps / 4) === 0) {
      line(u + dx * pixel * 4, v + dz * pixel * 4, u + dx * pixel * 9, v + dz * pixel * 9, true);
    }
    x = u;
    z = v;
  }
}

// 描边按屏幕像素计，镜头拉近时不会压住路面。选中和施工互斥，共用动态线段缓冲。
function createOutlines(scene: THREE.Scene) {
  const rim = new LineSegmentsGeometry(), corners = new LineSegmentsGeometry();
  const edges: number[] = [], accents: number[] = [];
  function stroke(name: string, geometry: LineSegmentsGeometry, order: number, color: number, linewidth: number, opacity: number) {
    const line = new LineSegments2(geometry, new LineMaterial({
      color, linewidth, opacity, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    line.name = name;
    line.renderOrder = order;
    line.frustumCulled = false;
    line.visible = false;
    scene.add(line);
    return line;
  }
  const selection = [
    stroke('Selection shadow', rim, 18, 0x061d32, 4.5, .72),
    stroke('Selection outline', rim, 18.1, 0x67d8ff, 1.65, .95),
    stroke('Selection corners', corners, 18.2, 0xe6fbff, 3.2, 1),
  ];
  const shadow = stroke('Construction shadow', rim, 18.1, 0x102e3c, 3, .64);
  const outline = stroke('Construction outline', rim, 18.2, 0xffffff, 1.4, .98);
  const accent = stroke('Construction accents', corners, 18.3, 0xf1ffff, 2.3, 1);
  accent.material.alphaToCoverage = true;
  const strokes = [...selection, shadow, outline, accent];

  function update(geometry: LineSegmentsGeometry, points: number[]) {
    // instanceStart、instanceEnd 共用交错缓冲。长距离拖动时按倍数扩容。
    const start = geometry.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute | undefined;
    if (!start || start.array.length < points.length) {
      if (start) geometry.dispose();
      const buffer = new Float32Array(Math.max(points.length, (start?.array.length ?? 0) * 2));
      buffer.set(points);
      geometry.setPositions(buffer);
    } else {
      start.array.set(points);
      start.data.clearUpdateRanges();
      start.data.addUpdateRange(0, points.length);
      start.needsUpdate = true;
    }
    geometry.instanceCount = points.length / 6;
  }

  function show(grid: Tile[][], p: EditorPreview | null, markers: TintLayer, pixel: number) {
    for (const stroke of strokes) stroke.visible = false;
    if (!p || !grid.length) return;
    edges.length = accents.length = 0;
    const elevated = p.level ?? 0;
    markers.elevation = elevated;
    // 路径不开深度测试。近景下抬高几厘米就会使圆心偏离射线落点。
    markers.lift = p.road ? PAVEMENT_HEIGHT : p.handles || p.curve ? 0 : .014;
    const line: Stroke = (x, z, u, v, bright) => {
      const out = bright ? accents : edges;
      out.push(x, markerHeight(grid, x, z, markers.elevation, markers.lift), z, u, markerHeight(grid, u, v, markers.elevation, markers.lift), v);
    };
    const base = !p.valid ? 0xff5264 : p.color ?? 0x43efbc;
    const fill = paint(base, p.curve ? .12 : p.valid ? .18 : .24);
    let tiles = p.tiles;
    if (p.lots?.length && !p.road && !p.deckPlan) {
      // 同一笔可能还包括普通地块和高架。只剔除已用临街轮廓替代的逻辑格。
      const covered = new Set<string>();
      markers.elevation = 0;
      for (const lot of p.lots) {
        traceRoadsideLot(lot, line, markers, p.selection ? undefined : fill, !p.selection && !p.removal);
        const size = lot.free ? 1 : lot.size;
        for (let y = lot.y; y < lot.y + size; y++) for (let x = lot.x; x < lot.x + size; x++) {
          covered.add(`${x},${y}`);
        }
      }
      tiles = tiles.filter(({ x, y }) => !covered.has(`${x},${y}`));
      markers.elevation = elevated;
    }
    if (p.selection) {
      if (p.road) paintSelectedRoad(grid, p.road, markers, edges, line);
      else if (tiles.length) traceFootprint(tiles, line);
      for (const stroke of selection) stroke.visible = stroke.geometry === corners ? !!accents.length : !!edges.length;
    } else {
      if (!p.deckPlan && !p.removal) for (const { x, y } of tiles) markers.tile(x, y, fill, .49);
      const handle = (point: Pt, radius: number) =>
        traceHandle(point, radius, markers, paint(base, .24), line, pixel, !p.curve && !p.deckPlan);
      if (p.deckPlan || p.removal) {
        // 仅浅拷贝施工涉及的行，以便邻格查询能看到即将建成的匝道。
        const virtual = grid.slice();
        p.deckPlan?.steps.forEach((step, i) => {
          if (step.kind === 'existing') return;
          const { x, y } = tiles[i];
          if (virtual[y] === grid[y]) virtual[y] = grid[y].slice();
          const tile = grid[y][x];
          if (step.kind === 'landing') virtual[y][x] = { ...tile, building: { ...tile.building, type: 'road' } };
          else virtual[y][x] = { ...tile, elevated: step.layer, upperRoads: undefined };
        });
        const flat: Pt[] = [];
        const surface = paint(base, .48);
        tiles.forEach(({ x, y }, i) => {
          const tile = virtual[y]?.[x];
          const step = p.deckPlan?.steps[i];
          const layer = step?.kind === 'build' ? step.layer
            : step?.kind === 'existing' ? elevatedAt(tile, step.level) : undefined;
          const e = p.removal ? tile?.upperRoads?.at(-1) ?? tile?.elevated : layer;
          if (step && (!isElevatedRoadKind(e) || step.kind === 'landing')) {
            // 引道沿格心到相邻坡脚的共享边绘制，保留玩家看得到的原路路幅。
            markers.elevation = 0;
            const kind = tile.building.type;
            const radius = ROAD_HALF_WIDTH[isRoadType(kind) ? kind : 'road'];
            for (const neighbor of [tiles[i - 1], tiles[i + 1]]) {
              if (!neighbor) continue;
              markers.path({ ax: x, ay: y, bx: (x + neighbor.x) / 2, by: (y + neighbor.y) / 2 }, surface, radius, line);
            }
            return;
          }
          if (!isElevatedRoadKind(e)) {
            markers.elevation = e ? deckLevel(e) : 0;
            markers.tile(x, y, fill, .49);
            flat.push({ x, y });
            return;
          }
          for (const strip of deckSections(virtual, x, y, e)) markers.deck(strip, surface, edges);
          if (e.oneWay && e.ramp) {
            const { dx, dy } = ELEVATED_DIR_STEP[e.oneWay.to];
            const h = (t: number) => markerHeight(virtual, x + dx * t, y + dy * t, deckLevel(e));
            for (const side of [-.09, .09]) {
              accents.push(x - dx * .09 + dy * side, h(-.09), y - dy * .09 - dx * side,
                x + dx * .1, h(.1), y + dy * .1);
            }
          }
        });
        if (flat.length) traceFootprint(flat, line);
      } else if (p.curve) {
        const c = p.curve;
        const radius = p.fence ? .045 : ROAD_HALF_WIDTH[c.kind ?? 'road'];
        markers.path(c, paint(base, .42), radius, line);
        if (!p.handles) {
          handle({ x: c.ax, y: c.ay }, p.fence ? .12 : radius);
          if (c.ax !== c.bx || c.ay !== c.by) handle({ x: c.bx, y: c.by }, p.fence ? .12 : radius);
        }
      } else if (!p.handles && tiles.length) {
        traceFootprint(tiles, line);
      }
      if (p.handles) {
        const { points, radius, levels } = p.handles;
        if (levels && points.length === 2 && !p.curve && !p.deckPlan) {
          // 第二次点按仅设置切线。用虚线区分控制柄与可施工的桥面。
          const [a, b] = points;
          const n = Math.min(256, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / Math.max(pixel * 10, .12)));
          const ay = markerHeight(grid, a.x, a.y, levels[0], 0);
          const by = markerHeight(grid, b.x, b.y, levels[1], 0);
          for (let i = 0; i < n; i++) for (const t of [i / n, (i + .5) / n]) {
            edges.push(THREE.MathUtils.lerp(a.x, b.x, t), THREE.MathUtils.lerp(ay, by, t), THREE.MathUtils.lerp(a.y, b.y, t));
          }
        }
        for (const [i, point] of points.entries()) {
          markers.elevation = levels?.[i] ?? elevated;
          handle(point, radius);
        }
      }
      outline.material.color.setHex(base);
      shadow.visible = outline.visible = !!edges.length;
      accent.visible = !!accents.length;
    }
    if (edges.length) update(rim, edges);
    if (accents.length) update(corners, accents);
  }

  return {
    show,
    dispose() {
      for (const line of strokes) {
        line.removeFromParent();
        line.material.dispose();
      }
      rim.dispose();
      corners.dispose();
    },
  };
}

export function createEditorLayer(scene: THREE.Scene, city: ReturnType<typeof createCityLayers>) {
  const outlines = createOutlines(scene);
  const markers = new TintLayer(scene, 'Construction preview', 18);
  const districts = new TintLayer(scene, 'District boundaries', 17);
  const data = new TintLayer(scene, 'City overlay', 16);
  let mode: OverlayMode = 'none';
  let editingZones = false;
  let lastGrid: Tile[][] | undefined, lastServices: GameState['services'] | undefined;
  let lastRoads: GameState['roadStates'] | undefined;
  let lastNet: GameState['roadNet'];
  let lastDistricts: GameState['districts'], selectedDistrict: string | undefined;
  let districtGrid: Tile[][] | undefined;

  function district(map: DistrictMap | null | undefined, state: GameState) {
    const grid = map ? state.grid : undefined;
    if (districtGrid === grid && (!map || (map.selected === selectedDistrict && state.districts === lastDistricts))) return;
    districtGrid = grid;
    selectedDistrict = map?.selected;
    lastDistricts = map ? state.districts : undefined;
    districts.begin(state.grid);
    if (map) paintDistricts(districts, state, map.selected);
    districts.finish();
  }

  function preview(p: EditorPreview | null, pixel = .02) {
    markers.begin(city.grid);
    outlines.show(city.grid, p, markers, pixel);
    markers.finish();
  }

  function overlay(next: OverlayMode, state: GameState) {
    const zoning = state.selectedTool === 'zone_residential' || state.selectedTool === 'zone_commercial' ||
      state.selectedTool === 'zone_industrial' || state.selectedTool === 'zone_dezone';
    if (mode === next && state.grid === lastGrid && (next === 'none' ? zoning === editingZones :
      state.services === lastServices && state.roadStates === lastRoads && state.roadNet === lastNet)) return;
    mode = next;
    editingZones = zoning;
    lastGrid = state.grid;
    lastServices = next === 'none' ? undefined : state.services;
    lastRoads = next === 'none' ? undefined : state.roadStates;
    lastNet = next === 'none' ? undefined : state.roadNet;
    data.begin(state.grid);
    if (mode === 'none') paintZones(data, state.grid, zoning);
    else paintOverlay(data, state, mode);
    data.finish();
  }

  return {
    pick: createEditorPicker(city), preview, overlay, district,
    dispose() {
      outlines.dispose();
      markers.dispose();
      districts.dispose();
      data.dispose();
      lastGrid = lastServices = lastRoads = lastNet = lastDistricts = districtGrid = undefined;
    },
  };
}
