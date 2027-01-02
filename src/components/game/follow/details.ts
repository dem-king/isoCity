import { siteTile } from '@/games/isocity/freeBuildings';
import { diagnoses } from '@/games/isocity/realism/healthcare';
import { rescueStatus } from '../cityLife/rescue';
import { stages } from '../roam/assetPacks/industrial/motion';
import { counterStatus } from '../roam/assetPacks/streets/residents';
import { SKU } from '@/games/isocity/inventory';
import { liftLabels } from '../roam/manualLift';
import { buildingName } from '@/lib/zh';
import { namedArea, type DistrictView } from '@/games/isocity/feedback/names';
import { speedMultiplierFor } from '../speedMultiplier';
import { interiorPose, type VisitPose } from '../entrances';
import type { JourneyPurpose, PedestrianState } from '../types';
import type { Lock } from './targets';
import type { FollowControls } from './useFollow';

const purpose: Record<JourneyPurpose, string> = {
  work: '上班', school: '上学', medical: '就诊', shop: '购物', leisure: '休闲', travel: '出行', tour: '游览', home: '回家',
};
const states: Record<PedestrianState, string> = {
  walking: '步行中', approaching_shop: '走向店门', leaving_shop: '离开商店', approaching_home: '即将到家',
  entering_building: '进门', inside_building: '在室内停留', exiting_building: '出门', at_recreation: '户外休闲',
  at_beach: '海滩休闲', idle: '稍作停留', socializing: '交谈中', exiting_door: '出发', waiting_transit: '候车中',
  boarding_transit: '上车中', inside_transit: '乘车中', alighting_transit: '下车中',
};
const activities: Record<VisitPose['activity'], string> = {
  enter: '进门', exit: '出门', browse: '挑选商品', queue: '排队中', checkout: '正在结账',
  study: '上课中', read: '自习阅读', register: '门诊登记', waiting: '候诊中',
  visit: '参观中', duty: '在岗工作', meet: '社区活动',
  dine: '用餐中', work: '办公中', rest: '在家休息',
};

export function describe(lock: Lock, { actor, pending, grid, time, speed }: ReturnType<FollowControls['read']>, city: DistrictView) {
  const place = (x: number, y: number) => {
    const area = namedArea(city, { x, y });
    const building = buildingName(siteTile(grid, x, y)?.building.type ?? 'empty');
    return area ? area + ' · ' + building : building;
  };
  const person = lock.journeyId != null;
  let origin = '';
  let name = '市民', status = '行程结束', destination = '', activity = '';
  let color = '#6ee7d4';
  if (pending && !actor) {
    color = pending.appearance?.shirtColor ?? pending.bike?.shirtColor ?? pending.carColor ?? color;
    status = speed ? '约 ' + Math.max(1, Math.ceil((pending.at - time) / speedMultiplierFor(speed))) + ' 秒后返程' : '停留中 · 已暂停';
    destination = place(pending.fromX, pending.fromY);
  } else if (actor) {
    const { tileX, tileY } = actor.entity;
    const journey = actor.kind === 'ped' ? actor.entity.journey : actor.kind === 'car' ? actor.entity.driver :
      actor.kind === 'bike' ? actor.entity.journey : actor.kind === 'ambulance' ? undefined : actor.entity.riders?.find(r => person && r.journeyId === lock.journeyId);
    if (journey) {
      activity = purpose[journey.purpose];
      if (journey.leg === 'outbound') {
        if (actor.kind === 'ped' && !actor.entity.returningHome) origin = place(actor.entity.homeX, actor.entity.homeY);
        else if ('homeX' in journey) origin = place(journey.homeX, journey.homeY);
      }
    }
    switch (actor.kind) {
      case 'ambulance': {
        const v = actor.entity, r = v.rescue;
        const hospital = r?.hospital ?? { x: v.stationX, y: v.stationY };
        const target = r?.home ? place(r.home.x, r.home.y) : '事故现场';
        const going = v.state === 'dispatching' || v.state === 'responding';
        name = '救护车';
        color = '#ff6274';
        activity = r?.patient ? r.patient.person.name + ' · ' + diagnoses[r.patient.diagnosis] :
          r?.home ? '居民呼救' : '交通事故';
        status = rescueStatus(v) + (speed ? '' : ' · 已暂停');
        origin = going ? place(v.stationX, v.stationY) : target;
        destination = going ? target : v.state === 'awaiting_route' ? '等待接诊' : place(hospital.x, hospital.y);
        break;
      }
      case 'ped': {
        const p = actor.entity;
        color = p.shirtColor;
        status = states[p.state];
        if (p.returningHome || p.journey?.leg === 'inbound') {
          activity = '回家';
          destination = place(p.homeX, p.homeY);
        } else {
          destination = place(p.destX, p.destY);
        }
        if (p.state === 'walking' && (p.journey?.walkTo === 'stop' || p.journey?.walkTo === 'station')) status = '步行去车站';
        if (p.vehicleHandoff) {
          const bike = p.vehicleHandoff.mode === 'bike';
          if (p.state === 'walking' && p.journey?.walkTo === 'vehicle') status = bike ? '步行去取车' : '步行回停车处';
          if (p.state === 'alighting_transit') {
            const lot = p.vehicleHandoff.bay?.forecourt;
            status = bike ? '停好单车' : lot && p.buildingEntryProgress < .46
              ? siteTile(grid, lot.x, lot.y)?.building.type === 'hospital' ? '驶入医院停车位' : '驶入校内停车位'
              : '停车下车';
          }
          if (p.state === 'boarding_transit') status = bike ? '取车骑行' : '取车上路';
        }
        const visit = interiorPose(p, grid);
        if (visit) {
          status = visit.activity === 'browse' && visit.entrance.variant === 'bookshop'
            ? '翻阅图书' : activities[visit.activity];
          if (visit.activity === 'visit' && visit.entrance.civic?.hall === 'service') status = '办事中';
          if (visit.entrance.bay && visit.activity === 'work') status = '在岗作业';
          if (visit.moving && visit.inside && visit.activity !== 'enter' && visit.activity !== 'exit') status = '在室内走动';
        }
        const ride = visit?.elevator;
        if (ride) status = '电梯' + liftLabels[ride.phase] + ' · ' + (ride.floor + 1) + 'F → ' + (ride.toFloor + 1) + 'F';
        else if (visit?.entrance.floor) status = (visit.entrance.floor + 1) + 'F · ' + status;
        const counter = counterStatus(p);
        if (counter) status = counter;
        const sale = p.receipt;
        if (sale === null) activity = '缺货 · 未付款';
        else if (sale) activity = (sale.substituted ? '改买' : '已购') + SKU[sale.sku].name + ' · $' + sale.price;
        else if (p.requestedSku && !p.returningHome) activity = '选购' + SKU[p.requestedSku].name;
        if (p.state === 'inside_building') {
          // 缩放会暂停部分行人的时钟，真实室内活动以行人进度为准。
          const remaining = (1 - p.activityProgress) * p.activityDuration;
          if (!speed) status += ' · 已暂停';
          else if (!counter && remaining > 0 && !p.returningHome && p.journey?.leg !== 'inbound' && !p.journey?.oneWay) {
            status += ' · 约 ' + Math.ceil(remaining / speedMultiplierFor(speed)) + ' 秒后返程';
          }
        }
        break;
      }
      case 'car': {
        const c = actor.entity;
        name = c.freight ? '配送货车' : c.driver ? '私家车' : c.parking ? '汽车' : '过境汽车';
        color = c.driver?.appearance?.shirtColor ?? c.color;
        status = c.parking?.phase === 'parking' ? '泊车中' : c.parking?.phase === 'exiting' ? '驶出车位' :
          c.departingFrom ? '驶离停车位' : c.driver?.arrived ? '已抵达' : c.unloadTimer != null ? '卸货中' : c.exit ? '驶离城市' :
          c.freight ? '配送中' : c.level ? '高架行驶' : '行车中';
        const run = c.freight?.run;
        if (run) {
          const back = ['leave', 'returning', 'park', 'closing'].includes(run.stage);
          const {home, customer} = run;
          const from = back ? customer : home, to = back ? home : customer;
          if (home.type === 'tractor_shed') name = '农用拖拉机';
          origin = place(from.x, from.y);
          destination = place(to.x, to.y);
          status = stages[run.stage] + (speed ? '' : ' · 已暂停');
        }
        if (c.parking?.phase === 'toLot') destination = '停车场';
        break;
      }
      case 'bike':
        name = actor.entity.kind === 'ebike' ? '电动车' : '自行车';
        color = actor.entity.shirtColor;
        status = actor.entity.arrived ? '已抵达' : '骑行中';
        break;
      case 'bus':
      case 'train': {
        const line = actor.kind === 'bus' ? actor.entity.lineName || '公交车' :
          ({ passenger: '客运列车', high_speed: '高铁', freight: '货运列车', metro: '地铁' })[actor.entity.type];
        name = person ? '市民' : line;
        color = actor.entity.color;
        const stopped = actor.kind === 'bus' ? actor.entity.stopTimer > 0 : actor.entity.atStation;
        status = (person ? '搭乘' + line + ' · ' : '') + (stopped ? '停站' : '运行中');
        if (!person && !(actor.kind === 'train' && actor.entity.type === 'freight')) {
          destination = '乘客 ' + (actor.entity.riders?.length ?? 0) + ' 人';
        }
        break;
      }
    }
    if (journey && 'destX' in journey) destination = journey.leg === 'inbound'
      ? place(journey.homeX, journey.homeY) : place(journey.destX, journey.destY);
    if (actor.kind !== 'train' && actor.kind !== 'ambulance' && actor.entity.waitingFor) {
      status = { signal: '等红灯', rail: '等待列车通过', traffic: '排队中' }[actor.entity.waitingFor];
    }
    if ((actor.kind === 'bike' || actor.kind === 'car') && actor.entity.curbSearch) {
      const search = actor.entity.curbSearch;
      status = search.state === 'waiting' ? '等候路边空位' : '改道寻找车位';
    }
    if ((actor.kind === 'train' && actor.entity.type === 'metro') || grid[tileY]?.[tileX]?.terrainSpan === 'tunnel') {
      status = '地下路段 · 地面跟随';
    }
  }
  const route = [origin, destination].filter(Boolean).join(' → ');
  return { name, color, status, activity, route, id: lock.journeyId ?? lock.id + 1 };
}
