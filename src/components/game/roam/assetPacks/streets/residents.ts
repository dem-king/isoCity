import type { Building, Tile } from '@/types/game';
import type { Pedestrian } from '../../../types';
import { visitPhase } from '../../../cityLife/visit';
import { concessions, type Station } from './service';

export const isStation = (type: string): type is Station => Object.hasOwn(concessions, type);

// The city job count includes shifts. Limit concurrent trips to the actual
// space at a counter rather than filling the forecourt with idle employees.
export function fullCounter(site: {type:string; x:number; y:number}, work:boolean, people:Pedestrian[]) {
  if (!isStation(site.type)) return false;
  let free = work ? 2 : 6;
  for (const p of people) {
    if (p.destX !== site.x || p.destY !== site.y || !p.journey || p.journey.leg !== 'outbound' ||
        p.returningHome || (p.journey.purpose === 'work') !== work) continue;
    if (--free === 0) return true;
  }
  return false;
}

// The queue belongs to the actual visit. No resident ids, building references or
// sales are retained when a trip is cancelled or the city is replaced.
type Visit = {
  x: number; y: number; station: Station; employee: boolean;
  order: number; mirror: number; rank: number; position: number; nextCheck: number;
  closed: boolean; customer?: Pedestrian;
};
const visits = new WeakMap<Pedestrian, Visit>();
let serial = 0;

export function startCounter(p: Pedestrian, building: Building) {
  visits.delete(p);
  if (!isStation(building.type)) return;
  const employee = p.activity === 'working';
  visits.set(p, {
    x: p.destX, y: p.destY, station: building.type, employee,
    order: ++serial, mirror: building.flipped ? -1 : 1, rank: -1, position: 0, nextCheck: 0, closed: false,
  });
  // Keep the worker's scheduled shift. A cart visit takes less time than a restaurant meal.
  if (!employee) p.activityDuration = 8 + concessions[building.type].seconds;
}

export function counterVisit(p: Pedestrian) {
  const v = visits.get(p);
  if (!v || p.state === 'walking') return;
  const t = visitPhase(p);
  if (t && v.x === t.x && v.y === t.y && (!p.returningHome || t.phase === 'exit')) return v;
}

function queued(other: Pedestrian) {
  if (other.state === 'inside_building') return other.activityProgress < 1;
  return !other.returningHome && (other.state === 'approaching_shop' || other.state === 'entering_building');
}

// Re-evaluate the live roster on arrival and at most four times per simulation
// second while waiting. A disappeared predecessor cannot block the queue.
export function stepCounter(p: Pedestrian, grid: Tile[][], people: Pedestrian[], dt: number) {
  const v = counterVisit(p);
  if (!v || p.state === 'exiting_door' || p.state === 'exiting_building' || p.state === 'leaving_shop') return;
  const b = grid[v.y]?.[v.x]?.building;
  if (!b || b.type !== v.station || b.abandoned || b.powered === false || b.onFire ||
      (b.constructionProgress ?? 100) < 100 || !b.jobs) {
    v.closed = true;
    v.customer = undefined;
    if (!p.receipt) { p.requestedSku = undefined; p.hasBag = false; }
  }
  if (v.closed) return v;
  v.nextCheck -= dt;
  if (v.rank < 0 || (v.nextCheck <= 0 && (v.employee || v.rank))) {
    let ahead = 0, first = Infinity;
    v.customer = undefined;
    for (const other of people) {
      if (other === p || other.destX !== v.x || other.destY !== v.y) continue;
      const a = visits.get(other);
      if (!a || a.station !== v.station || a.closed || !queued(other)) continue;
      if (a.employee === v.employee && a.order < v.order) ahead++;
      if (v.employee && !a.employee && a.order < first && other.state === 'inside_building') {
        v.customer = other;
        first = a.order;
      }
    }
    if (v.rank < 0) v.position = ahead;
    v.rank = ahead;
    v.nextCheck = .25;
  }
  if (v.position > v.rank) {
    v.position = Math.max(v.rank, v.position - dt * 1.1);
    p.walkOffset += dt * 7;
  }
  return v;
}

export function counterStatus(p: Pedestrian) {
  const v = counterVisit(p);
  if (!v) return;
  if (v.closed) return '暂停营业 · 离开摊位';
  if (p.state !== 'inside_building') return visitPhase(p)?.phase === 'exit' ? '离开摊位' : '走向摊位';
  if (v.employee) return !v.rank && v.customer ? '正在接待顾客' : '摊位值班';
  if (v.rank > 0) return '排队中 · 前方 ' + v.rank + ' 人';
  if (v.position > 0) return '走向柜台';
  if (p.receipt === null) return '商品售罄';
  if (p.receipt) return v.station === 'kiosk_ticket' ? '领取门票' : p.activityProgress > .94 ? '已取餐' : '取餐中';
  return p.activityProgress < .24 ? '点单中' : p.activityProgress < .61 ? '等待出品' : '正在付款';
}

// A bus or rail return starts a new walking entity with the original journey id.
export function transferCounter(from:Pedestrian, to:Pedestrian) {
  const v=visits.get(from);
  if (!v || to.doorX!==v.x || to.doorY!==v.y) return;
  to.receipt=from.receipt;
  to.requestedSku=from.requestedSku;
  visits.set(to,{...v,customer:undefined});
}

export function takeaway(p:Pedestrian) {
  if (!p.receipt || !p.hasBag) return;
  // Pausing to chat or to wait for a bus should not put the parcel away.
  if (p.state === 'walking' || p.state === 'idle' || p.state === 'socializing' || p.state === 'waiting_transit') {
    return visits.get(p);
  }
}
