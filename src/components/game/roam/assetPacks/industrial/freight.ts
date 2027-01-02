import { siteTile } from '@/games/isocity/freeBuildings';
import { cargoDock, isCargoDock } from '../transport/quay';
import type { Tile } from '@/types/game';
import type { Car } from '@/components/game/types';
import { roadsideLot } from '@/components/game/roadsideLots';
import { buildingEntrance } from '@/components/game/entrances';
import { findDrivingPath, findNearestRoadToBuilding, getDirectionToTile, isRoadTile } from '@/components/game/utils';
import { currentStop, inTraffic, mergeProgress, occupiesLane, seconds, type Stop, type FreightRun } from './motion';
import { hasIndustrialDoor, isDispatchSite } from './bay';

type Cell = { x: number; y: number };
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

function stopAt(grid: Tile[][], {x,y}: Cell, dispatch: boolean): Stop | undefined {
  const b = siteTile(grid, x, y)?.building;
  if (!b || b.abandoned || b.onFire || (b.constructionProgress ?? 100) < 100) return;
  const type = b.type;
  if(isCargoDock(type)) return cargoDock(grid,x,y);
  const e = hasIndustrialDoor(type) && buildingEntrance(grid,x,y);
  if(e && e.bay?.motor) {
    const {threshold, bay, access:curb} = e;
    const lot = roadsideLot(grid, x, y);
    const dx = lot?.dx ?? Math.round(Math.sin(e.yaw)), dz = lot?.dz ?? Math.round(Math.cos(e.yaw));
    // 自由路按实际门前投影接驳，网格道路仍只允许装卸口正前方的路格。
    if ((lot || (Math.round(threshold.x + dx*(bay.apron+.5)) === curb.x &&
        Math.round(threshold.z + dz*(bay.apron+.5)) === curb.y)) &&
        isRoadTile(grid,grid.length,curb.x,curb.y) &&
        !grid[curb.y][curb.x].terrainSpan && grid[curb.y][curb.x].building.type !== 'bridge') {
      return {x,y,type,curb,drive:{...threshold,dx,dz,apron:bay.apron,depth:bay.depth}};
    }
  }
  if(dispatch) return;
  const curb = findNearestRoadToBuilding(grid,grid.length,x,y);
  if(curb) return {x,y,type,curb};
}

function route(grid: Tile[][], from: Stop, to: Stop) {
  const a = from.curb, b = to.curb;
  if(same(a,b)) return;
  const path = findDrivingPath(grid,grid.length,a.x,a.y,b.x,b.y);
  if(path && path.length>1 && same(path[0],a) && same(path[path.length-1],b)) return path;
}

export function planDelivery(grid: Tile[][], cars: readonly Car[], source: Cell, dest: Cell) {
  const sourceType=siteTile(grid, source.x, source.y)?.building.type;
  if(!sourceType || same(source,dest) || !(isDispatchSite(sourceType)||isCargoDock(sourceType))) return;
  const home = stopAt(grid,source,true), customer = stopAt(grid,dest,false);
  if(!home || !customer) return;
  for(const car of cars) {
    const run = car.freight?.run;
    if(!run) continue;
    if([run.home,run.customer].some(s => same(s,source) || same(s,dest) ||
        same(s.curb,home.curb) || same(s.curb,customer.curb))) return;
  }
  const path = route(grid,home,customer);
  if(!path) return;
  // A directed network can have a completely different return leg.
  const back = route(grid,customer,home);
  if(!back) return;
  const run: FreightRun = { home,customer,stage:'loading',elapsed:0,back };
  return { path, pathIndex:0, run };
}

function validStop(grid: Tile[][], stop: Stop) {
  const b = siteTile(grid, stop.x, stop.y)?.building;
  if(!b || b.type !== stop.type || b.abandoned || b.onFire || (b.constructionProgress ?? 100) < 100 ||
     !isRoadTile(grid,grid.length,stop.curb.x,stop.curb.y)) return false;
  if(!stop.drive) return true;
  if(isCargoDock(stop.type)) {
    const current=cargoDock(grid,stop.x,stop.y);
    return !!current && same(current.curb,stop.curb) && current.drive.lift===stop.drive.lift;
  }
  const e = buildingEntrance(grid,stop.x,stop.y);
  return !!e?.bay && same(e.access,stop.curb) && e.threshold.x === stop.drive.x &&
    e.threshold.z === stop.drive.z && e.threshold.lift === stop.drive.lift;
}

export function arriveFreight(car: Car) {
  const run = car.freight?.run;
  if(!run) return;
  car.progress = 0;
  car.waitingFor = undefined;
  run.elapsed = 0;
  run.arrival = car.direction;
  run.stage = run.stage === 'returning' ? 'park' : run.customer.drive ? 'dock' : 'unloading';
}

// Let the existing traffic system advance the road phases, including signal
// queues, rail crossings, ramps and congestion. No second vehicle clock.
export function updateFreight(car: Car, grid: Tile[][], dt: number, lane?: readonly Car[]): 'road'|'hold'|'done' {
  const f = car.freight;
  const run = f?.run;
  if(!f || !run) return 'road';
  if(!validStop(grid,run.home) || !validStop(grid,run.customer)) return 'done';
  if(dt <= 0) return 'hold';
  if(inTraffic(run.stage)) return 'road';
  // Yield before the first frame on the carriageway. Once on it, the car
  // is indexed like any other vehicle, including during a reverse manoeuvre.
  if((run.stage === 'depart' || run.stage === 'leave') && lane &&
    !occupiesLane(run) && occupiesLane(run,dt) &&
    lane.some(other => other !== car && other.progress < .5)) {
    car.waitingFor = 'traffic';
    return 'hold';
  }
  car.waitingFor = undefined;
  const duration = seconds(run.stage,currentStop(run).drive);
  run.elapsed += dt;
  if(run.elapsed < duration) return 'hold';
  run.elapsed -= duration;
  switch(run.stage) {
    case 'loading': car.progress=mergeProgress; run.stage='depart'; break;
    case 'depart': run.stage='outbound'; break;
    case 'dock': run.stage='unloading'; break;
    case 'unloading': {
      // Re-plan after a possible road edit while the driver was unloading.
      const back = route(grid,run.customer,run.home);
      if(!back) return 'done';
      run.back = back;
      f.path = back;
      f.pathIndex = 0;
      car.direction = getDirectionToTile(car.tileX,car.tileY,back[1].x,back[1].y)!;
      car.entryDir = undefined;
      car.elevatedTurn = undefined;
      car.progress = run.customer.drive ? mergeProgress : 0;
      run.stage='leave';
      break;
    }
    case 'leave': run.stage='returning'; break;
    case 'park': run.stage='closing'; break;
    case 'closing': run.elapsed=duration; return 'done';
  }
  return 'hold';
}
