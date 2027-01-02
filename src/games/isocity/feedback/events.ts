/** 从已结算的事件和当前行程采样。这里不消耗任何模拟队列，也不修改地块。 */
import { getCrimeSeverity } from '@/components/game/incidentData';
import type { CrimeOutcome } from '@/games/isocity/realism/crimeWatch';
import type { AccidentOutcome } from '@/games/isocity/realism/accidents';
import { TICKS_PER_DAY, TICK_MINUTES } from '@/games/isocity/config/realism';
import type { Trip } from '@/games/isocity/types/realism';
import { getEducationProfile } from '@/games/isocity/types/education';
import { isLandmarkBuildingType, LANDMARK_BY_TYPE } from '@/games/isocity/types/landmarks';
import { roadNameChoices, normalizeRoadName } from '@/games/isocity/roadNames';
import { deckLevel } from '@/games/isocity/elevated';
import { activeBuildingTiles, siteTile } from '@/games/isocity/freeBuildings';
import type { CitizenCandidate, CitizenFeedView } from '@/games/isocity/feedback/types';
import { hash01, stableTileKey } from '@/games/isocity/feedback/names';

type Point = { x: number; y: number };
type Resident = Point & { population: number };
type History = Record<string, number>;
const HOUR = 60 / TICK_MINUTES;
export const INCIDENT_WINDOW = 4 * HOUR;
const OPEN_SHOPS = new Set(['shop_small', 'shop_medium', 'mall', 'grand_department_store', 'farmers_market']);
const DESTINATIONS = new Set(['museum', 'stadium', 'amusement_park', 'city_hall', 'space_program', 'observation_tower']);
export function citizenVenue(type: string) {
  if (type === 'grass' || type === 'empty' || type === 'water' || type === 'tree' || type === 'road') return;
  if (getEducationProfile(type)?.isSchool) return 'school';
  if (OPEN_SHOPS.has(type)) return 'shop';
  if (type === 'public_library') return 'library';
  if (DESTINATIONS.has(type)) return 'landmark';
  if (isLandmarkBuildingType(type)) {
    const info = LANDMARK_BY_TYPE[type];
    if (info.group === 'commercial' && info.visitorVenue) return 'shop';
    if ((info.group === 'landmark' && type !== 'waste_transfer_station') ||
        info.group === 'skyscraper' || info.culturalVenue) return 'landmark';
  }
}

function nearest(homes: Resident[], { x, y }: Point): Resident {
  let best = homes[0];
  let distance = Infinity;
  for (const home of homes) {
    const d = Math.abs(home.x - x) + Math.abs(home.y - y);
    if (d < distance) { best = home; distance = d; }
  }
  return best;
}

/** 多条道路交叠时不猜具体路名。交通层能明确区分地面/高架，事故记录则没有这一信息。 */
export function streetName(view: CitizenFeedView, { x, y }: Point, level?: number): string | undefined {
  const tile = view.grid[y]?.[x];
  if (!tile || !(tile.building.roadNames || tile.elevated?.roadNames || tile.upperRoads?.some(e => e.roadNames) ||
      tile.roadEdgeId || tile.roadTravel !== undefined)) return;
  // Traffic keys on a ramp use the entry level, names live on the ramp's high level.
  const height = tile.elevated?.ramp && level === (tile.elevated.baseLevel ?? 0) ? deckLevel(tile.elevated) : level;
  const matches = roadNameChoices(view, x, y).filter(({ target }) =>
    height === undefined || height === (target.layer === 'elevated' ? target.height : 0));
  const names = new Set(matches.map(choice => typeof choice.name === 'string' ? normalizeRoadName(choice.name) : ''));
  if (names.size === 1) return names.values().next().value || undefined;
}

const OUTCOMES = {
  crash_handled: { topic: 'accident', hashtag: '#事故处置', mood: 'worried' },
  crash_cleared: { topic: 'accident', hashtag: '#事故撤离', mood: 'worried' },
  crime_resolved: { topic: 'safety', hashtag: '#案件破获', mood: 'happy' },
  crime_escaped: { topic: 'safety', hashtag: '#治安提醒', mood: 'worried' },
} as const;

/** 模拟在每个刻度消费结算，发帖只在整点进行。把近期结果按坐标、结局合并，跨扩城保持原位置。 */
export function recordIncidentResults(
  history: History, crimes: CrimeOutcome[], accidents: AccidentOutcome[], tick: number, offset: number,
): History {
  if (!crimes.length && !accidents.length) return history;
  const next = { ...history };
  const save = ({ x, y }: Point, variant: keyof typeof OUTCOMES, urgent: boolean) => {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return;
    next[`incident:${variant}:${Number(urgent)}:${stableTileKey(x, y, offset)}`] = tick;
  };
  for (const crime of crimes) {
    const severity = getCrimeSeverity(crime.crimeType);
    const escaped = crime.kind === 'escaped';
    save(crime, escaped ? 'crime_escaped' : 'crime_resolved', escaped && (severity === 'critical' || severity === 'high'));
  }
  for (const crash of accidents) {
    save(crash, crash.kind === 'handled' ? 'crash_handled' : 'crash_cleared', crash.severity === 'serious');
  }
  return next;
}

export const INCIDENT_KEY = /^incident:(crash_handled|crash_cleared|crime_resolved|crime_escaped):([01]):(-?\d+),(-?\d+)$/;

export function detectIncidents(view: CitizenFeedView, homes: Resident[], out: CitizenCandidate[]) {
  // 现场按实际燃烧状态复核，火已扑灭时不播报旧火警。
  const fires = view.activeFires ?? activeBuildingTiles(view.grid);
  let largest: Point | undefined;
  let progress = -1;
  let count = 0;
  for (const p of fires) {
    const { x, y } = p;
    const b = 'building' in p ? p.building : siteTile(view.grid, x, y)?.building;
    if (!b?.onFire) continue;
    count++;
    if (b.fireProgress > progress) { largest = { x, y }; progress = b.fireProgress; }
  }
  if (largest) {
    const { x, y } = largest;
    const host = nearest(homes, largest);
    out.push({
      key: `fire_active:${stableTileKey(x, y, view.citizenGridOffset)}`,
      topic: 'fire', emergency: true, priority: 3, weight: 150 + progress / 10, mood: 'worried',
      variant: 'fire_active', hashtag: '#火情', params: { n: count }, scope: 'site',
      home: { x: host.x, y: host.y }, locate: { x, y },
      verify: v => siteTile(v.grid, x, y)?.building?.onFire === true,
    });
  }

  const offset = view.citizenGridOffset ?? 0;
  // 同一时段只选每类最重要、最近的一处，避免一波案件占满窗口。
  const recent = new Map<string, { event: CitizenCandidate; at: number }>();
  for (const [key, at] of Object.entries(view.citizenFeedHistory ?? {})) {
    if (at > view.tick || view.tick - at >= INCIDENT_WINDOW) continue;
    const match = key.match(INCIDENT_KEY);
    if (!match) continue;
    const variant = match[1] as keyof typeof OUTCOMES;
    const urgent = match[2] === '1';
    const pos = { x: Number(match[3]) + offset, y: Number(match[4]) + offset };
    if (!view.grid[pos.y]?.[pos.x]) continue;
    const { topic, hashtag, mood } = OUTCOMES[variant];
    const prev = recent.get(topic);
    if (prev && (prev.event.emergency !== urgent ? prev.event.emergency : prev.at >= at)) continue;
    const host = nearest(homes, pos);
    recent.set(topic, { at, event: {
      key: `${key}:${at}`, variant, topic, hashtag, mood,
      priority: urgent ? 3 : 2, emergency: urgent, weight: urgent ? 130 : 81,
      locate: pos, scope: 'site', home: { x: host.x, y: host.y }, params: {},
      placeName: streetName(view, pos),
      verify: v => v.citizenFeedHistory?.[key] === at && v.tick >= at && v.tick - at < INCIDENT_WINDOW &&
        !!v.grid[pos.y]?.[pos.x],
    } });
  }
  for (const { event } of recent.values()) out.push(event);
}

const MODE = {
  walk: ['走路', 'on foot'], bike: ['骑车', 'by bike'], car: ['开车', 'by car'],
  bus: ['坐公交', 'by bus'], metro: ['坐地铁', 'by metro'], rail: ['坐火车', 'by train'],
  high_speed: ['坐高铁', 'by high-speed train'], transit: ['坐公共交通', 'by public transit'],
} as const;
const PURPOSE = {
  job: ['去上班', 'to work'], school: ['去上学', 'to school'],
  shop: ['去逛店', 'to the shops'], park: ['去公园', 'to the park'],
} as const;

function validDestination(view: CitizenFeedView, t: Trip) {
  const b = siteTile(view.grid, t.destX, t.destY)?.building;
  if (!b || b.abandoned || b.onFire || (b.constructionProgress ?? 100) < 100) return false;
  // 目的地池为空时交通模拟可能改选其他类型的建筑，必须对实际终点复核。
  switch (t.destType) {
    case 'school': return getEducationProfile(b.type)?.isSchool === true;
    case 'job': return b.jobs > 0;
    case 'shop': return citizenVenue(b.type) === 'shop' && b.jobs > 0 && b.powered && b.watered;
    case 'park': return b.type === 'park' || b.type === 'park_large' || b.type === 'pond_park';
    default: return false;
  }
}

/** 行程代表一组居民。只能说“我们楼有人”，不能认定该画像就是某个具体乘客。 */
export function detectNeighborhoodTrip(view: CitizenFeedView, homes: Resident[], out: CitizenCandidate[]) {
  if (view.realism?.features?.traffic === false || !view.trips?.length) return;
  const residential = new Set(homes.map(r => `${r.x},${r.y}`));
  let best: Trip | undefined;
  let bestScore = -1;
  const hour = Math.floor(view.tick / HOUR) % 24;
  for (const t of view.trips) {
    if (!t || t.freight || !Object.hasOwn(PURPOSE, t.destType) || !((t.weight ?? 1) > 0) ||
        !Object.hasOwn(MODE, t.mode === 'transit' ? t.transitKind ?? 'transit' : t.mode) ||
        !Number.isSafeInteger(t.departTick) ||
        t.departTick > view.tick || t.departTick <= view.tick - HOUR || (t.arriveTick ?? Infinity) <= view.tick ||
        !residential.has(`${t.originX},${t.originY}`) || !validDestination(view, t)) continue;
    const score = hash01(`trip:${t.id}:${view.tick}`) + (t.mode === 'transit' ? 0.6 : 0) +
      (t.destType === 'school' && hour <= 9 ? 0.6 : 0);
    if (score > bestScore) { bestScore = score; best = t; }
  }
  if (!best || best.destType === 'home' || best.destType === 'freight') return;
  const { id, originX: x, originY: y, destX, destY, destType, mode, transitKind, departTick } = best;
  const transport = MODE[mode === 'transit' ? transitKind ?? 'transit' : mode];
  if (!transport) return;
  const purpose = PURPOSE[destType];
  const topic = destType === 'school' ? 'education' : destType === 'park' ? 'leisure' : destType === 'job' ? 'commute' : 'life';
  out.push({
    key: `journey:${id}:${stableTileKey(x, y, view.citizenGridOffset)}`,
    topic, priority: 1, mood: mode === 'car' ? 'neutral' : 'happy', weight: 63,
    variant: 'journey', hashtag: '#街坊出行', home: { x, y }, locate: { x: destX, y: destY }, scope: 'site',
    params: { mode: transport[0], modeEn: transport[1], purpose: purpose[0], purposeEn: purpose[1], affected: best.weight ?? 1 },
    peakHours: destType === 'job' || destType === 'school' ? [6, 10] : [11, 19],
    verify: v => v.realism?.features?.traffic !== false && v.trips.some(t => t?.id === id && !t.freight &&
      (t.weight ?? 1) > 0 && t.originX === x && t.originY === y &&
      t.destX === destX && t.destY === destY && t.mode === mode && t.transitKind === transitKind &&
      t.destType === destType && t.departTick === departTick && v.tick >= departTick && v.tick - departTick < HOUR &&
      (t.arriveTick ?? Infinity) > v.tick && validDestination(v, t)),
  });
}

/** 只从真实完成的设施里生成日常场景，开工、完工、实际营业是三个不同状态。 */
export function detectNeighborhoodVenues(view: CitizenFeedView, homes: Resident[], out: CitizenCandidate[]) {
  const day = Math.floor(view.tick / TICKS_PER_DAY);
  const venues = view.amenities ?? activeBuildingTiles(view.grid);
  const selected = new Map<string, { rank: number; pos: Point; opened: boolean }>();
  for (const p of venues) {
    const b = 'building' in p ? p.building : siteTile(view.grid, p.x, p.y)?.building;
    if (!b || b.onFire || b.abandoned || (b.constructionProgress ?? 100) < 100) continue;
    const kind = citizenVenue(b.type);
    if (!kind || (kind === 'shop' && (!b.powered || !b.watered || b.jobs <= 0))) continue;
    const opened = 'justCompleted' in p && p.justCompleted === true;
    const rank = (opened ? 1 : 0) + hash01(`${day}:venue:${stableTileKey(p.x, p.y, view.citizenGridOffset)}`);
    if (rank > (selected.get(kind)?.rank ?? -1)) selected.set(kind, { rank, pos: { x: p.x, y: p.y }, opened });
  }
  for (const [kind, { pos, opened }] of selected) {
    const { x, y } = pos;
    const building = siteTile(view.grid, x, y)?.building;
    if (!building) continue;
    const type = building.type;
    const host = nearest(homes, pos);
    const school = kind === 'school';
    const shop = kind === 'shop';
    const library = kind === 'library';
    const night = kind === 'landmark' && Math.floor(view.tick / HOUR) % 24 === 1 && building.powered;
    const topic = school ? 'education' : shop ? 'life' : 'leisure';
    const variant = shop && opened ? 'shop_open' : school && opened ? 'school_open' :
      night ? 'landmark_night' : `visit_${kind}`;
    const hashtag = shop ? (opened ? '#新店开张' : '#逛街') : school ? (opened ? '#校园落成' : '#校园') :
      library ? '#去读书' : night ? '#城市夜景' : '#城市地标';
    const label = isLandmarkBuildingType(type) ? LANDMARK_BY_TYPE[type].name : undefined;
    out.push({
      key: `${variant}:${stableTileKey(x, y, view.citizenGridOffset)}`,
      topic, variant, hashtag, scope: 'site', mood: 'happy', priority: opened ? 2 : 1,
      weight: opened ? 75 : 40, peakHours: school ? [6, 10] : shop ? [11, 19] : [14, 21],
      home: { x: host.x, y: host.y }, locate: pos,
      placeName: typeof label === 'string' ? label : undefined,
      params: { affected: host.population },
      verify: v => {
        const b = siteTile(v.grid, x, y)?.building;
        return !!b && b.type === type && !b.abandoned && !b.onFire && (b.constructionProgress ?? 100) >= 100 &&
          (!night || (b.powered && Math.floor(v.tick / HOUR) % 24 === 1)) &&
          (!shop || (b.powered && b.watered && b.jobs > 0)) &&
          (!opened || !!v.amenities?.some(p => p.x === x && p.y === y && p.justCompleted));
      },
    });
  }
}
