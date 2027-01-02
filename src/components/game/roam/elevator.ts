import type { Entrance, PortalPoint, VisitPose } from '../entrances';

/** One tile is 20 metres. The shaft stays in parcel space even if an upper
 * storey is set back from the street or the entrance is mirrored. */
export const SHAFT = { halfWidth: .108, back: -.285, front: -.13, centre: -.223, landing: -.05 };
export const CABIN_HEIGHT = .139;

type Profile = {
  /** Includes the lobby. Internal floor numbers are zero-based. */
  floors: number;
  firstHeight: number;
  floorHeight: number;
  upperWidth: number;
  upperDepth: number;
  upperV: number;
};

function storeys(floors: number, firstHeight: number, floorHeight: number, upperWidth: number,
                 upperV: number, back: number): Profile {
  return { floors, firstHeight, floorHeight, upperWidth, upperV, upperDepth: upperV - back };
}

// Measured to the last usable storey, excluding mechanical rooms and parapets.
// Profiles share the envelope used to cut the shaft and room out of the model.
const profiles: Partial<Record<Entrance['type'], Profile>> = {
  apartment_low: storeys(5, .22, .16, .722, .358, -.375),
  apartment_high: storeys(17, .22, .16, .722, .358, -.375),
  brick_apartments: storeys(5, .22, .16, .852, .38, -.39),
  office_low: storeys(5, .221, .18, .66, .286, -.39),
  office_high: storeys(16, .221, .18, 1.04, .39, -.423),
  glass_office: storeys(4, .221, .1995, 1.17, .47, -.46),
  finance_tower: storeys(12, .257, .18, .44, .145, -.43),
  mall: storeys(4, .222, .218, .805, .52, -.585),
  neighborhood_mall: storeys(3, .222, .207, .689, .326, -.34),
};

// The high-density residential atlas has distinct rooflines. The courtyard
// connects four stacked blocks per wing with three storeys in each block.
const residences: Record<string, Profile> = {
  'dense:0:1': storeys(15, .22, .165, .722, .358, -.375),
  'dense:0:2': storeys(16, .218, .16, .71, .328, -.335),
  'dense:0:3': storeys(13, .218, .16, .6, .28, -.37),
  'modern:0:0': storeys(17, .219, .165, .722, .358, -.375),
  'modern:0:1': storeys(16, .218, .16, .711, .35, -.36),
};

export interface ElevatorPlan extends Profile {
  cabin: PortalPoint;
  landing: PortalPoint;
}

export type ElevatorPhase = 'waiting' | 'opening' | 'boarding' | 'closing' | 'riding' |
  'arriving' | 'leaving' | 'shutting' | 'done';

export interface ElevatorState {
  phase: ElevatorPhase;
  floor: number;
  fromFloor: number;
  toFloor: number;
  floors: number;
  open: number;
  remaining: number;
  done: boolean;
}

export function roomPoint(e: Entrance, u: number, v: number): PortalPoint {
  const s = Math.sin(e.yaw), c = Math.cos(e.yaw);
  return { x: e.threshold.x + e.mirror * u * c + v * s,
    z: e.threshold.z - e.mirror * u * s + v * c, lift: e.threshold.lift };
}

const plans = new WeakMap<Entrance, ElevatorPlan>();
export function elevatorPlan(e: Entrance): ElevatorPlan | null {
  const profile = (e.residenceModel && residences[e.residenceModel]) || profiles[e.type];
  if (!profile) return null;
  let plan = plans.get(e);
  if (!plan) {
    plan = { ...profile, cabin: roomPoint(e, 0, SHAFT.centre - e.v), landing: roomPoint(e, 0, SHAFT.landing - e.v) };
    plans.set(e, plan);
  }
  return plan;
}

const floorIndex = (plan: Profile, n: number) =>
  Number.isFinite(n) ? Math.min(plan.floors - 1, Math.max(0, Math.round(n))) : 0;
const height = (plan: Profile, floor: number) => floor ? plan.firstHeight + plan.floorHeight * (floor - 1) : 0;
const levels = new WeakMap<Entrance, Map<number, Entrance>>();

/** Return the same immutable room for every visitor on a floor. The cache and
 * the lift controller hold no elapsed time and expire with the grid snapshot. */
export function floorEntrance(entry: Entrance, floor: number): Entrance {
  const plan = elevatorPlan(entry);
  if (!plan) return entry;
  floor = floorIndex(plan, floor);
  if (floor === entry.floor) return entry;
  let map = levels.get(entry);
  if (!map) {
    map = new Map([[entry.floor, entry]]);
    levels.set(entry, map);
  }
  const found = map.get(floor);
  if (found) return found;
  const ground = map.get(0)!;
  const { upperWidth: width, upperDepth: depth, upperV: v } = plan;
  const threshold = roomPoint(ground, 0, v - ground.v);
  threshold.lift += height(plan, floor);
  const e = { ...ground, width, depth, v, floor, threshold };
  const at = (u: number, z: number) => roomPoint(e, u, z);
  e.inside = at(0, SHAFT.landing - v);
  // Upper rooms have windows facing the street, never another exit.
  // Switching to flight still needs a point beyond the street frontage.
  e.outside = { ...ground.outside, lift: threshold.lift };
  e.stations = {
    browse: at(-.24 * width, -.55 * depth),
    queue: at(.07 * width, -.43 * depth),
    checkout: at(.21 * width, -.29 * depth),
    work: at(.215 * width, width < .5 ? -.142 : -.57 * depth),
    rest: at(-.21 * width, -.42 * depth),
    dine: at(-.18 * width, -.46 * depth),
  };
  map.set(floor, e);
  levels.set(e, map);
  return e;
}

/** Physical seat, shared by placement of the desks and the people using them. */
export function secondWorkstation(e: Entrance) {
  if (e.width < .5) return roomPoint(e, -.215 * e.width, -.142);
  return roomPoint(e, .215 * e.width, -.245 * e.depth);
}

export function residentFloor(e: Entrance, journeyId: number) {
  const plan = elevatorPlan(e);
  return plan ? 1 + (Math.abs(journeyId) % (plan.floors - 1)) : 0;
}

export function homeLiftSeconds(type: Entrance['type']) {
  return type === 'apartment_low' || type === 'apartment_high' || type === 'brick_apartments' ? 13 : 0;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const rideSeconds = (from: number, to: number) => 1.12 + Math.abs(to - from) * .23;
const wait = .96, door = .61, walk = .86;

export function elevatorSeconds(fromFloor: number, toFloor: number) {
  return fromFloor === toFloor ? 0 : wait + 4 * door + 2 * walk + rideSeconds(fromFloor, toFloor);
}

/** Sample the complete call, door cycle, boarding, ride and walk off. Both
 * direct control and simulated residents use this function. Only the owner
 * of the journey advances the clock, so a pause or LOD swap cannot move it. */
export function manualElevatorPose(entry: Entrance, fromFloor: number, toFloor: number, elapsedSeconds: number): VisitPose {
  const plan = elevatorPlan(entry);
  fromFloor = plan ? floorIndex(plan, fromFloor) : 0;
  toFloor = plan ? floorIndex(plan, toFloor) : 0;
  const start = floorEntrance(entry, fromFloor), end = floorEntrance(entry, toFloor);
  const duration = elevatorSeconds(fromFloor, toFloor);
  const t = Math.max(0, elapsedSeconds);
  const boarding = wait + door, closing = boarding + walk, riding = closing + door;
  const arriving = riding + rideSeconds(fromFloor, toFloor), leaving = arriving + door;
  const shutting = leaving + walk;
  const phase: ElevatorPhase = t >= duration ? 'done' : t < wait ? 'waiting' : t < boarding ? 'opening' :
    t < closing ? 'boarding' : t < riding ? 'closing' : t < arriving ? 'riding' :
    t < leaving ? 'arriving' : t < shutting ? 'leaving' : 'shutting';
  const open = phase === 'opening' ? smooth((t - wait) / door) :
    phase === 'closing' ? smooth((riding - t) / door) : phase === 'arriving' ? smooth((t - arriving) / door) :
    phase === 'shutting' ? smooth((duration - t) / door) : phase === 'boarding' || phase === 'leaving' ? 1 : 0;
  const u = smooth((t - riding) / (arriving - riding));
  const lift = start.threshold.lift + (end.threshold.lift - start.threshold.lift) * u;
  const floor = !plan ? 0 : lift - entry.base - .014 < plan.firstHeight / 2 ? 0 :
    Math.max(1, floorIndex(plan, 1 + (lift - entry.base - .014 - plan.firstHeight) / plan.floorHeight));
  // Load the destination behind the closed doors. Passing another storey
  // changes the indicator digits, never the room geometry or the camera.
  const entrance = u < .5 ? start : end;
  const here = elevatorPlan(entrance);
  const depth = phase === 'done' ? 0 : Math.min(clamp((t - boarding) / walk), clamp((shutting - t) / walk));
  const { landing, cabin } = here ?? { landing: entry.inside, cabin: entry.inside };
  const glance = smooth((t - closing) / .86) * smooth((leaving - t) / .73);
  const angle = entry.yaw + Math.PI * (1 - smooth((t - closing) / (door + .37))) - .125 * glance;
  return {
    x: landing.x + (cabin.x - landing.x) * depth,
    z: landing.z + (cabin.z - landing.z) * depth, lift,
    dx: Math.sin(angle), dz: Math.cos(angle), slope: 0,
    entrance, journeyId: -1, followed: true, inside: true, open: 0,
    moving: phase === 'boarding' || phase === 'leaving', seated: false,
    activity: toFloor > fromFloor ? 'enter' : 'exit',
    elevator: { phase, floor, floors: plan?.floors ?? 1, fromFloor, toFloor, open,
      remaining: Math.max(0, duration - t), done: phase === 'done' },
  };
}
