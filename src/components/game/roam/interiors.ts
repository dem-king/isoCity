import * as THREE from 'three';
import { getBuildingSize } from '@/lib/simulation';
import { sampleVisit, type Entrance, type VisitPose } from '../entrances';
import type { FollowActor } from '../follow/targets';
import { currentStop, gateAt, inTraffic } from './assetPacks/industrial/motion';
import { isVilla } from '../villaParking';
import { showProxy, type DetailSite } from './detailBuildings';
import { createRoomBatch, drawDoors, drawRoom } from './interiorGeometry';
import { elevatorPlan, floorEntrance } from './elevator';
import { drawCabin, drawLiftDoors } from './elevatorGeometry';

export interface InteriorSite {
  entrance: Entrance;
  powered: boolean;
  paint: number;
  detail?: DetailSite;
  proxy: DetailSite['proxy'];
  open?: number;
  garageOpen?: number;
  stock?: number;
  upper?: Entrance;
  rider?: VisitPose;
}

const key = (x: number, y: number) => x + ',' + y;
const bucket = (x: number, y: number) => Math.round(y) * 65536 + Math.round(x);
const CAPACITY = 5;

type SetWalkable = (sites: Set<DetailSite>, camera: THREE.PerspectiveCamera, mobile: boolean) => void;

export function createInteriors(parent: THREE.Group, setWalkable: SetWalkable) {
  const regions = new Map<number, InteriorSite[]>();
  const sites = new Map<number, Set<InteriorSite>>();
  let active: InteriorSite[] = [];
  let revision = 0;
  let rooms: ReturnType<typeof createRoomBatch> | undefined;
  let doors: ReturnType<typeof createRoomBatch> | undefined;
  let levels: ReturnType<typeof createRoomBatch> | undefined;
  let lifts: ReturnType<typeof createRoomBatch> | undefined;
  const night = { value: 0 };
  const projection = new THREE.Matrix4(), frustum = new THREE.Frustum(), sphere = new THREE.Sphere();

  function replace(region: number, list: InteriorSite[]) {
    for (const old of regions.get(region) ?? []) {
      const id = bucket(old.entrance.cx, old.entrance.cz);
      const block = sites.get(id);
      if (block?.delete(old) && !block.size) sites.delete(id);
    }
    for (const site of list) {
      const id = bucket(site.entrance.cx, site.entrance.cz);
      const block = sites.get(id);
      if (block) block.add(site);
      else sites.set(id, new Set([site]));
    }
    if (list.length) regions.set(region, list);
    else regions.delete(region);
  }

  const working = new Set<string>();
  function nearest(camera: THREE.PerspectiveCamera, mobile: boolean, visitors: readonly VisitPose[]) {
    const eye = camera.position, range = mobile ? 2.4 : 3.6;
    const reach = working.size ? (mobile ? 5 : 8) : range;
    if (!sites.size || eye.y > reach + 6) return [];
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const followed = visitors.find(v => v.followed);
    const candidates: { site: InteriorSite; score: number }[] = [];
    // 查找周围地块中心。斜街两座相邻建筑可能共用同一个整数格。
    const r = Math.ceil(reach * 1.2 + 2.5);
    const x0 = Math.floor(eye.x), y0 = Math.floor(eye.z);
    for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) {
      const block = sites.get(bucket(x, y));
      if (!block) continue;
      for (const site of block) {
        const e = site.entrance, keep = active.includes(site);
        const focus = followed?.entrance.x === e.x && followed.entrance.y === e.y;
        sphere.center.set(e.cx, (focus ? followed.lift : e.base) + .12, e.cz);
        const distance = sphere.center.distanceToSquared(eye);
        const loading = working.size && working.has(key(e.x, e.y));
        if (distance > ((loading ? reach : range) * (keep ? 1.2 : 1)) ** 2) continue;
        sphere.radius = Math.max(.75, getBuildingSize(e.type).width * .73);
        if (!focus && !frustum.intersectsSphere(sphere)) continue;
        candidates.push({ site, score: focus ? -2 : loading ? -1 + distance / 140 : distance * (keep ? .76 : 1) });
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    return candidates.slice(0, mobile ? 2 : CAPACITY).map(c => c.site);
  }

  function update(camera: THREE.PerspectiveCamera, mobile: boolean, visitors: readonly VisitPose[],
                  darkness: number, actors: readonly FollowActor[] = [], stockAt?: (x: number, y: number) => number) {
    working.clear();
    for (const a of actors) {
      const run = a.kind === 'car' && a.entity.freight?.run;
      if (!run || inTraffic(run.stage)) continue;
      const stop = currentStop(run);
      if (stop.drive) working.add(key(stop.x, stop.y));
    }
    const next = nearest(camera, mobile, visitors);
    const changed = next.length !== active.length || next.some(site => !active.includes(site));
    const relit = night.value !== darkness;
    night.value = darkness;
    if (!next.length && !active.length) return false;
    let furnished = changed, floorChanged = changed, liftMoved = changed;
    const hasLifts = next.some(site => elevatorPlan(site.entrance));
    for (const site of next) {
      const e = site.entrance;
      if (e.kind === 'shop') {
        const ratio = stockAt?.(e.x, e.y) ?? 1;
        const stock = Number.isFinite(ratio) ? Math.round(30 * Math.min(1, Math.max(0, ratio))) / 30 : 1;
        if (stock !== site.stock) {
          site.stock = stock;
          furnished = true;
        }
      }
      if (!elevatorPlan(e)) continue;
      const same = (v: VisitPose) => v.entrance.x === e.x && v.entrance.y === e.y && v.entrance.type === e.type;
      const focus = visitors.find(v => v.followed && same(v));
      const upper = focus?.entrance.floor ? floorEntrance(e, focus.entrance.floor) : undefined;
      if (site.upper !== upper) {
        floorChanged = true;
        site.upper = upper;
      }
      // Only one car is visible per shaft. A followed rider takes priority.
      // For a bystander in the lobby use the nearest actual hall call, drawn
      // from the same clock as its occupant. Never advance an offscreen lift.
      let rider = focus?.elevator ? focus : visitors.find(v => v.elevator && same(v));
      if (!rider) for (const a of actors) {
        if (a.kind !== 'ped' || a.entity.state !== 'inside_building') continue;
        const p = a.entity;
        if (p.destX !== e.x || p.destY !== e.y || (p.activityProgress > .14 && p.activityProgress < .86)) continue;
        const candidate = sampleVisit(p, e, { x: e.x, y: e.y, phase: 'inside', progress: p.activityProgress });
        if (candidate.elevator && (!candidate.entrance.floor || candidate.entrance.floor === upper?.floor)) {
          rider = candidate;
          break;
        }
      }
      const prev = site.rider;
      if (rider?.journeyId !== prev?.journeyId || rider?.lift !== prev?.lift ||
          rider?.elevator?.open !== prev?.elevator?.open || rider?.elevator?.phase !== prev?.elevator?.phase ||
          rider?.elevator?.toFloor !== prev?.elevator?.toFloor) liftMoved = true;
      site.rider = rider;
    }
    if (floorChanged) revision++;
    if (changed) {
      for (const site of active) if (!next.includes(site)) showProxy(site, true);
      const opened = new Set<DetailSite>();
      rooms ??= createRoomBatch(parent, 'Rooms', CAPACITY * 192, night);
      doors ??= createRoomBatch(parent, 'Doors', CAPACITY * 24, night);
      for (const site of next) {
        if (site.detail) opened.add(site.detail);
        else if (!active.includes(site)) showProxy(site, false);
      }
      setWalkable(opened, camera, mobile);
      active = next;
    }
    if (furnished && rooms) {
      rooms.clear();
      for (const site of active) {
        rooms.at(site);
        drawRoom(rooms.part, site);
      }
      rooms.finish();
    }
    if ((floorChanged || furnished) && (levels || active.some(s => s.upper))) {
      levels ??= createRoomBatch(parent, 'Upper rooms', CAPACITY * 224, night);
      levels.clear();
      for (const site of active) {
        if (!site.upper) continue;
        const upper = { ...site, entrance: site.upper };
        levels.at(upper);
        drawRoom(levels.part, upper);
      }
      levels.finish();
    }
    if ((liftMoved || floorChanged) && (lifts || hasLifts)) {
      lifts ??= createRoomBatch(parent, 'Lift cars', CAPACITY * 128, night);
      lifts.clear();
      for (const site of active) {
        if (!elevatorPlan(site.entrance)) continue;
        lifts.at(site);
        drawLiftDoors(lifts.part, site.entrance, site.rider);
        if (site.rider) drawCabin(lifts.part, site.entrance, site.rider);
        if (site.upper) {
          lifts.at({ ...site, entrance: site.upper });
          drawLiftDoors(lifts.part, site.upper, site.rider);
        }
      }
      lifts.finish();
    }
    let moving = changed;
    for (const site of active) {
      const { x, y, type } = site.entrance;
      let open = 0, garageOpen = 0;
      // Concurrent arrivals share one door. A traveller leaving the trigger
      // volume cannot close it on the next person.
      for (const v of visitors) {
        if (v.entrance.x !== x || v.entrance.y !== y || v.open <= Math.abs(open)) continue;
        // Encode which half of a revolving leaf's turn is active. The next
        // visitor can take over without reversing the previous half turn.
        const passed = v.activity === 'enter' ? v.inside : v.activity === 'exit' && !v.inside;
        open = site.entrance.door === 'revolve' && passed ? -v.open : v.open;
      }
      if (site.entrance.bay && working.has(key(x, y))) for (const actor of actors) {
        if (actor.kind !== 'car' || !actor.entity.freight?.run) continue;
        open = Math.max(open, gateAt(actor.entity.freight.run, x, y));
      }
      if (isVilla(type)) for (const actor of actors) {
        if (actor.kind === 'ped' && actor.entity.state === 'alighting_transit') {
          const { vehicleHandoff: v, buildingEntryProgress: t } = actor.entity;
          if (v?.mode === 'car' && v.car.parking?.phase === 'parking' &&
              v.car.driver?.homeX === x && v.car.driver.homeY === y) {
            garageOpen = Math.max(garageOpen, 1 - THREE.MathUtils.smoothstep(t, .47, .83));
          }
        }
        if (actor.kind !== 'car') continue;
        const { driver, parking } = actor.entity;
        if (!driver?.villaType || driver.homeX !== x || driver.homeY !== y || !parking || parking.phase === 'toLot') continue;
        const t = parking.progress ?? 0;
        const travel = parking.phase === 'exiting' ? t : 1 - t;
        const opening = parking.phase === 'parking' ? 1 : THREE.MathUtils.smoothstep(travel, 0, .13);
        garageOpen = Math.max(garageOpen, opening *
          (1 - THREE.MathUtils.smoothstep(travel, .62, 1)));
      }
      if (open !== site.open || garageOpen !== site.garageOpen) moving = true;
      site.open = open;
      site.garageOpen = garageOpen;
    }
    if (moving && doors) {
      doors.clear();
      for (const site of active) {
        doors.at(site);
        drawDoors(doors.part, site.entrance, site.open!, site.garageOpen!);
      }
      doors.finish();
    }
    return moving || relit || liftMoved || floorChanged || furnished;
  }

  return {
    update, replace,
    revision: () => revision,
    shrink(count: number) {
      for (const region of regions.keys()) if (region >= count) replace(region, []);
    },
    visible(x: number, y: number, visit?: VisitPose) {
      const site = active.find(s => s.entrance.x === x && s.entrance.y === y);
      if (!site || !visit) return !!site;
      if (visit.elevator && site.rider?.journeyId !== visit.journeyId) return false;
      return !visit.entrance.floor || site.upper?.floor === visit.entrance.floor;
    },
  };
}
