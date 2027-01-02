import type { BuildingType } from '@/types/game';

// Door centres in model metres. The sprite catalogue and trip director share
// these coordinates without loading the drawing code into the simulation.
export const publicPlans: [string, BuildingType, string, number, number, number][] = [
  ['services:2:1','hospital','住院门诊部',2,0,8], ['services:2:3','hospital','环岛医疗中心',2,0,5],
  ['services:2:4','hospital','连廊医院',2,0,2], ['services:3:1','school','游乐场小学',2,-5,2],
  ['services:3:3','school','综合教学楼',2,0,1], ['services:3:4','school','中庭学园',2,0,-5],
  ['services:0:1','police_station','白石门厅警署',1,0,3], ['services:0:3','police_station','联勤警务中心',1,0,3],
  ['services:1:1','fire_station','双车库消防站',1,0,4], ['services:1:3','fire_station','围合消防支队',1,0,0],
  ['services:4:1','university','林荫大学',3,0,-6], ['services:4:2','university','方庭大学',3,0,-12],
  ['services:4:3','university','体育大学',3,-4,-4], ['services:4:4','university','流线科技大学',3,0,0],
  ['services:5:0','power_plant','户外变电站',2,-9,15], ['services:5:1','power_plant','砖砌火电厂',2,-3,14],
  ['services:5:2','power_plant','双机组电厂',2,14,13], ['services:5:4','power_plant','穹顶能源中心',2,0,16],
  ['services:0:0','police_station','红砖警署',1,0,5], ['services:0:2','police_station','空勤警署',1,0,4],
  ['services:1:0','fire_station','单车库消防站',1,5.4,4], ['services:1:2','fire_station','拱顶消防总站',1,0,3],
  ['services:2:0','hospital','社区门诊',2,0,1], ['services:2:2','hospital','十字住院楼',2,0,5],
  ['services:3:0','school','钟楼小学',2,0,10], ['services:4:0','university','柱廊大学',3,0,12],
  ['normal:city_hall','city_hall','穹顶市政厅',2,0,10], ['normal:museum','museum','十字天窗博物馆',3,0,16],
  ['services:0:4','police_station','空防指挥塔',1,0,5], ['services:1:4','fire_station','玻璃幕墙消防局',1,0,6],
  ['services:3:2','school','操场中学',2,-4,1], ['services:5:3','power_plant','双塔电站',2,0,9],
];

export const localDoors: Partial<Record<BuildingType, [number, number, number, number]>> = {
  kindergarten: [0,-.8,3,3.1],
  primary_school: [0,-2.74,3,3.1],
  middle_school: [0,-4,3,3.1],
  high_school: [0,-9.35,4,3.5],
  vocational_school: [0,-.2,3.6,3.4],
  public_library: [0,3.27,4,3.1],
  special_education_school: [0,-3.16,3,3.1],
  international_school: [0,-3.37,4,3.38],
  community_center: [0,3.08,2.5,2.94],
  youth_center: [-1.6,2.2,3,3.1],
  mill_arts_center: [0,-8.42,4,3.46],
};

export type Hall = 'classroom' | 'clinic' | 'reading' | 'gallery' | 'community' | 'service';
export interface CivicPlan {
  hall: Hall;
  u: number;
  v: number;
  width: number;
  depth: number;
  doorWidth: number;
  doorHeight: number;
}

const plans = new Map<string, CivicPlan>();
const defaults = new Map<BuildingType, CivicPlan>();

function add(type: BuildingType, id: string, hall: Hall, x: number, z: number,
             doorWidth: number, doorHeight: number, width: number, depth: number) {
  const plan = { hall, u: x / 20, v: z / 20, width: width / 20, depth: depth / 20,
    doorWidth: doorWidth / 20, doorHeight: doorHeight / 20 };
  plans.set(id, plan);
  if (!defaults.has(type)) defaults.set(type, plan);
}

// Keep the finished walls inside the masonry, even on narrow, offset wings.
const serviceRooms: Partial<Record<BuildingType, [Hall, number[], number[]]>> = {
  hospital: ['clinic', [10, 8, 9, 8, 11], [11, 12, 9, 8.6, 8.6]],
  school: ['classroom', [7.6, 7.2, 7, 8, 6.8], [12, 12, 12, 12, 12]],
  university: ['classroom', [12, 10, 12, 9, 8.8], [13, 13, 13, 11, 11]],
  police_station: ['service', [9, 5, 4.6, 4, 6.5], [9, 9, 9, 9, 9]],
  fire_station: ['service', [3.4, 3.4, 2.9, 4.4, 3.8], [9, 9, 9, 8, 9]],
  city_hall: ['service', [12], [12]],
  museum: ['gallery', [15], [14]],
};
for (const [id, type, , , x, z] of publicPlans) {
  const room = serviceRooms[type];
  if (!room) continue;
  const col = id.startsWith('services:') ? Number(id.split(':')[2]) : 0;
  add(type, id, room[0], x, z, 2.4, 3.36, room[1][col], room[2][col]);
}
const localRooms: Partial<Record<BuildingType, [Hall, number, number]>> = {
  kindergarten: ['classroom', 7.1, 10], primary_school: ['classroom', 6.2, 10],
  middle_school: ['classroom', 5.5, 10], high_school: ['classroom', 8, 12],
  vocational_school: ['classroom', 8.5, 11], special_education_school: ['classroom', 5.8, 10],
  international_school: ['classroom', 9.5, 12], public_library: ['reading', 11, 12],
  community_center: ['community', 8, 9], youth_center: ['community', 8, 10],
  mill_arts_center: ['gallery', 14, 8.6],
};
for (const type of Object.keys(localDoors) as BuildingType[]) {
  const [hall, w, d] = localRooms[type]!;
  add(type, 'local:' + type, hall, ...localDoors[type]!, w, d);
}

export const hasCivicDoor = (type: BuildingType) => defaults.has(type);
export function civicPlan(type: BuildingType, sprite?: string) {
  return (sprite && plans.get(sprite)) || defaults.get(type);
}

// Rows flank a continuous centre aisle. Walking, seated poses and physical
// furniture use the same positions, including on mirrored lots.
const seating = new WeakMap<CivicPlan, readonly { x: number; z: number }[]>();
export function civicSeats(plan: CivicPlan) {
  const cached = seating.get(plan);
  if (cached) return cached;
  const columns = plan.width >= .4 ? 2 : 1;
  const compact = columns === 1 && plan.hall === 'classroom' && plan.depth === .5;
  const rows = compact || plan.depth >= .535 ? 3 : 2;
  const seats: { x: number; z: number }[] = [];
  for (let row = 0; row < rows; row++) {
    // Fill the wall side of each double desk first.
    for (let col = 0; col < columns; col++) for (const sign of [-1, 1]) {
      seats.push({ x: sign * (plan.width / 2 - .056 - col * .084),
        z: -.107 - row * (compact ? .111 : .131) });
    }
  }
  seating.set(plan, seats);
  return seats;
}

export type CivicActivity = 'study' | 'read' | 'register' | 'waiting' | 'visit' | 'duty' | 'meet';

// Head-in visitor parking and a separate reverse-in emergency bay at clinics.
// The measured apron is clear on every school and hospital upgrade.
export const FORECOURT = { across: .082, emergencyAcross: .095, inset: .15, lift: .018 };
