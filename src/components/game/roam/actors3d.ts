import { siteTile } from '@/games/isocity/freeBuildings';
import { metroTrip } from './assetPacks/transport/transfers';
import { isCargoDock } from './assetPacks/transport/quay';
import { passengerPose } from './assetPacks/transport/passengers';
import { depotPose, parkedCar, parkingPose } from './assetPacks/transport/driving';
import { BUS_DOORS, MANOEUVRE } from './assetPacks/transport/depot';
import * as THREE from 'three';
import type { GameState } from '@/types/game';
import type { Car, Pedestrian, TrainCarriage, TrainType } from '../types';
import type { NonMotorizedVehicle } from '../nonMotorizedSystem';
import { sameActor, selectable, type ActorKind, type FollowActor } from '../follow/targets';
import { visitPhase } from '../cityLife/visit';
import { interiorPose, type VisitPose } from '../entrances';
import { buildingLot } from '../roadsideLots';
import { EXIT_JOIN_PROGRESS, forEachParkedPublicCar, forEachParkedVillaCar } from '../parkingVisual';
import { roadHeightAt } from '../terrainProjection';
import { MAX_TERRAIN_LEVEL, TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import { MAX_DECK_METERS } from '@/games/isocity/roadHeight';
import { villaDriveway } from './buildings';
import { handoffMotion, handoffPose, inGarage, parkedPose, pullAway, riding } from './curbPose';
import { carriedOrder, counterPose, type CounterMotion } from './assetPacks/streets/motion';
import { counterVisit } from './assetPacks/streets/residents';
import { recreationPose, type Play } from './assetPacks/recreation/motion';
import { fleetVehicle } from './assetPacks/industrial/fleet';
import { currentStop, dockingPose, inTraffic, seconds } from './assetPacks/industrial/motion';
import { ambulanceMotion } from './ambulance';
import { ambulanceBody, medicalTeam, patient, type RescuePart } from './ambulanceModel';
import { stock } from '../rollingStock';
import { roadPose, railPose } from './trafficPose';
import { createCitizenModel, citizenGeometry, citizenMaterial, SEATED_DROP } from './citizenModel';
import { canopyGeometry, fabric, outdoorGear, streetWeather } from './weatherGear';
import type { WeatherFrame } from './weatherFrame';

type Grid = GameState['grid'];
type Net = GameState['roadNet'];
type Pose = ReturnType<typeof roadPose> & { interior?: VisitPose; play?: Play; counter?: CounterMotion };
export { SEATED_DROP };
const { lerp, clamp } = THREE.MathUtils;
const dimensions = {
  ambulance: { length: .284, width: .111, height: .144, eye: .084 },
  car:   { length: 0.225, width: 0.090, height: 0.075, eye: 0.061 },
  ped:   { length: 0.024, width: 0.032, height: 0.089, eye: 0.082 },
  bike:  { length: 0.090, width: 0.040, height: 0.090, eye: 0.082 },
  bus:   { length: 0.600, width: 0.125, height: 0.160, eye: 0.101 },
  train: { length: stock.passenger.length/20, width: stock.passenger.width/20, height: stock.passenger.height/20, eye: .139 },
};

export function actorDimensions(kind: ActorKind) {
  return dimensions[kind];
}

export function trafficPose(car: Car, grid: GameState['grid'], roadNet?: GameState['roadNet']) {
  const { driver, parking } = car;
  const run = car.freight?.run;
  if (run && !inTraffic(run.stage)) {
    const from = run.stage === 'leave' && !run.customer.drive && run.arrival
      ? roadPose({ ...car, direction: run.arrival, freight: undefined }, grid, roadNet) : undefined;
    return dockingPose(run, roadPose(car, grid, roadNet), from);
  }
  if (!driver?.villaType && parking && parking.phase !== 'toLot') {
    const progress = parking.phase === 'exiting' ? EXIT_JOIN_PROGRESS : 0;
    return parkingPose(grid, parking, roadPose({ ...car, progress }, grid, roadNet));
  }
  if (!driver?.villaType || !parking || parking.phase === 'toLot') {
    return pullAway(roadPose(car, grid, roadNet), car.departingFrom, car.fadeIn, grid, roadNet);
  }

  const progress = parking.phase === 'exiting' ? EXIT_JOIN_PROGRESS : 0;
  const road = roadPose({ ...car, progress }, grid, roadNet);
  const { dx, dz, slope } = road;
  const bay = villaDriveway(grid, driver.homeX, driver.homeY);
  const p = THREE.MathUtils.smoothstep(parking.progress ?? 0, 0, 1);
  const t = parking.phase === 'exiting' ? 1 - p : p;
  // 远处的路缘可能隔着其他房屋，只在相邻车道和院子之间连续转向。
  const rx = road.x - bay.x, rz = road.z - bay.z;
  if (rx * bay.dx + rz * bay.dz <= 0 || Math.hypot(rx, rz) > 1.15) return t < 0.5 ? road : bay;
  const turn = Math.atan2(dx * bay.dz - dz * bay.dx, dx * bay.dx + dz * bay.dz);
  const angle = Math.atan2(dz, dx) + t * turn;
  return {
    x: lerp(road.x, bay.x, t), z: lerp(road.z, bay.z, t),
    dx: Math.cos(angle), dz: Math.sin(angle), lift: lerp(road.lift, bay.lift, t), slope: slope * (1 - t),
  };
}

function pedestrianPose(p: Pedestrian, grid: Grid, net?: Net): Pose {
  const pos = roadPose(p, grid, net, 'ped');
  const handoff = handoffMotion(p);
  if (handoff !== undefined && p.vehicleHandoff) return handoffPose(p, p.vehicleHandoff, handoff, pos, grid, net);
  const v = p.vehicleHandoff;
  if (p.state === 'walking' && !v?.revoked && v?.bay?.forecourt && p.path.length === 1) {
    return { ...pos, ...v.bay.forecourt.walk, dx: v.bay.dx, dz: v.bay.dy, slope: 0 };
  }
  const passenger = passengerPose(p, grid, pos);
  if (passenger) {
    // Station and terrace paths already include the finished deck height.
    // The street and bus door still use the vehicle's pavement datum.
    const busDoor = p.stopDoor && (p.state === 'boarding_transit' || p.state === 'alighting_transit');
    if (!p.cruise && !busDoor) {
      const blend = p.state === 'at_recreation' ? Math.min(1, p.activityProgress * 50,
        p.journey?.oneWay ? 1 : (1 - p.activityProgress) * 50) : 1;
      passenger.lift -= .006 * Math.max(0, blend);
    }
    return passenger;
  }
  if (p.state === 'at_recreation') {
    const visit = recreationPose(p, grid, pos);
    if (visit) return visit;
  }
  const counter = counterPose(p, grid, pos);
  if (counter) return counter;
  const interior = interiorPose(p, grid, pos);
  if (interior) {
    const { x, z, dx, dz, lift, slope } = interior;
    // "lift" on the street is below the pavement. Inside, VisitPose already
    // measures the finished floor. Blend the offset in on the approach.
    const { entrance: e } = interior;
    const distance = (x - e.threshold.x) * Math.sin(e.yaw) + (z - e.threshold.z) * Math.cos(e.yaw);
    const floor = interior.inside ? 1 : 1 - THREE.MathUtils.smoothstep(distance, .1, .32);
    return { x, z, dx, dz, lift: lift - .006 * floor, slope, interior };
  }
  if (p.state === 'at_recreation' || p.state === 'at_beach') {
    const swimming = p.activity === 'beach_swimming';
    const moving = p.activity === 'jogging' || p.activity === 'walking_dog';
    const angle = p.activityAnimTimer * (p.activity === 'jogging' ? 0.22 : 0.13);
    const lot = swimming ? undefined : buildingLot(grid, p.destX, p.destY);
    const x = (swimming ? p.beachTileX : lot?.cx ?? p.destX) + (moving ? Math.sin(angle) * 0.24 : p.activityOffsetX / 54);
    const z = (swimming ? p.beachTileY : lot?.cz ?? p.destY) + (moving ? Math.cos(angle) * 0.24 : p.activityOffsetY / 54);
    const lift = swimming ? -0.126 : roadHeightAt(grid, x, z, true) * TERRAIN_STEP_3D;
    return { x, z, dx: moving ? Math.cos(angle) : pos.dx, dz: moving ? -Math.sin(angle) : pos.dz, lift, slope: 0 };
  }

  // 走到临街的一侧，不让人眼镜头直接穿过建筑中心或跨过相邻楼房。
  const fromDoor = p.state === 'exiting_door';
  const leaving = fromDoor || p.state === 'leaving_shop' || p.state === 'exiting_building';
  const approach = p.state === 'approaching_shop' || p.state === 'approaching_home';
  if (!approach && !leaving && p.state !== 'entering_building') return pos;
  const gx = fromDoor ? p.doorX ?? p.homeX : p.destX, gz = fromDoor ? p.doorY ?? p.homeY : p.destY;
  const lot = buildingLot(grid, gx, gz);
  const toX = (lot?.cx ?? gx) - pos.x;
  const toZ = (lot?.cz ?? gz) - pos.z;
  const d = Math.hypot(toX, toZ);
  if (d < 0.01) return pos;
  const entered = p.state === 'exiting_building' || p.state === 'entering_building';
  const t = entered && (p.activity === 'shopping' || p.returningHome) ? 1 :
    clamp(p.state === 'leaving_shop' ? 1 - p.buildingEntryProgress : p.buildingEntryProgress, 0, 1);
  const reach = Math.min(d, 0.34) * t;
  const x = pos.x + toX / d * reach, z = pos.z + toZ / d * reach;
  const sign = leaving ? -1 : 1;
  return { x, z, dx: toX / d * sign, dz: toZ / d * sign, lift: roadHeightAt(grid, x, z, true) * TERRAIN_STEP_3D, slope: 0 };
}

/** 点选、镜头和模型均使用模拟实体当前的同一套世界坐标。 */
export function actorPose(actor: FollowActor, grid: Grid, roadNet?: Net): Pose {
  switch (actor.kind) {
    case 'ambulance': return ambulanceMotion(actor.entity, grid, roadNet).focus;
    case 'car': return trafficPose(actor.entity, grid, roadNet);
    case 'ped': return pedestrianPose(actor.entity, grid, roadNet);
    case 'bike': {
      const bike = actor.entity;
      return pullAway(roadPose(bike, grid, roadNet, 'bike'), bike.departingFrom, bike.fadeIn, grid, roadNet);
    }
    case 'bus': {
      const bus = actor.entity, visit = bus.depotVisit;
      if (!visit) return roadPose(bus, grid, roadNet);
      const approach = visit.elapsed < MANOEUVRE ? { ...bus, direction: visit.arrival, path: undefined } : bus;
      return depotPose(grid, visit, roadPose(approach, grid, roadNet));
    }
    case 'train': return railPose(actor.entity, grid);
  }
}

// 贴地的接触阴影、车灯照地面均用渐变贴图。它们随车移动，不需每帧重烘整座城市的阴影。
function groundMaterial(light: boolean) {
  const size = 32;
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / size, v = (y + 0.5) / size;
    const d = Math.hypot(u - 0.5, v - 0.5);
    data[(y * size + x) * 4 + 3] = 255 * (1 - THREE.MathUtils.smoothstep(d, light ? 0 : 0.2, 0.5));
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, opacity: light ? 0.42 : 0.38,
    blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
    polygonOffset: true, polygonOffsetUnits: -6,
  });
}

// 相同几何和材质的零件共用实例批次。只上传本帧用到的部分，缩放时复用之前的分配。
export function instanceLayer(group: THREE.Group, geometry: () => THREE.BufferGeometry, capacity: number,
                       material: () => THREE.Material = () => new THREE.MeshLambertMaterial()) {
  const meshes: THREE.InstancedMesh[] = [];
  let count = 0;
  function create(color: THREE.Color) {
    const mesh = new THREE.InstancedMesh(geometry(), material(), capacity);
    mesh.frustumCulled = false;
    mesh.receiveShadow = mesh.material instanceof THREE.MeshLambertMaterial;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, color);
    mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  }
  return {
    add(matrix: THREE.Matrix4, color: THREE.Color) {
      const mesh = meshes[Math.floor(count / capacity)] ??= create(color);
      const i = count++ % capacity;
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    },
    finish() {
      for (const mesh of meshes) {
        mesh.count = Math.min(capacity, count);
        mesh.visible = mesh.count > 0;
        count -= mesh.count;
        if (!mesh.visible) continue;
        for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
          if (!attr) continue;
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, mesh.count * attr.itemSize);
          attr.needsUpdate = true;
        }
      }
      count = 0;
    },
  };
}

const glass = 0x32485b, rubber = 0x202534, steel = 0xb9c9d1, hair = 0x422f2c;
type Paint = string | number;
export function createActors3D() {
  const group = new THREE.Group();
  group.name = 'City traffic';
  const boxes = instanceLayer(group, () => new THREE.BoxGeometry(), 2048);
  const lights = instanceLayer(group, () => new THREE.BoxGeometry(), 512, () => new THREE.MeshBasicMaterial());
  const wheels = instanceLayer(group, () => new THREE.CylinderGeometry(0.5, 0.5, 1, 10).rotateX(Math.PI / 2), 512);
  const plane = () => new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
  const shadows = instanceLayer(group, plane, 512, () => groundMaterial(false));
  const beams = instanceLayer(group, plane, 256, () => groundMaterial(true));
  const rounded = instanceLayer(group, citizenGeometry, 1024, citizenMaterial);
  const canopies = instanceLayer(group, canopyGeometry, 256,
    () => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: true }));
  let weather: ReturnType<typeof streetWeather> = 'clear';
  const matrix = new THREE.Matrix4(), localToWorld = new THREE.Matrix4();
  const colors = new Map<Paint, THREE.Color>();
  const frustum = new THREE.Frustum(), bounds = new THREE.Sphere();
  // 先按格子粗筛，避免为视野外的角色解算道路曲线。半径覆盖相邻格、地形、高架和车灯。
  const midHeight = (MAX_TERRAIN_LEVEL * TERRAIN_STEP_3D + MAX_DECK_METERS / 20) / 2;
  const tileRadius = Math.hypot(2.5, midHeight + 0.25);
  function tileInView(x: number, z: number) {
    bounds.center.set(x, midHeight, z);
    bounds.radius = tileRadius;
    return frustum.intersectsSphere(bounds);
  }
  const cars: Car[] = [];
  const visibleActors: { actor: FollowActor; pose: Pose }[] = [];
  let visibleCount = 0;
  let pose: Pose, c = 1, s = 0, near = false, dark = false, distanceSq = 0;
  function begin(p: Pose, eye: THREE.Vector3 | undefined, camera: THREE.Camera | undefined, headlights: boolean, train=false) {
    distanceSq = eye ? (eye.x - p.x) ** 2 + (eye.z - p.z) ** 2 + (eye.y - p.lift) ** 2 : 0;
    near = distanceSq < 13 ** 2;
    if (camera) {
      // 留出边缘容差，避免车头、接地阴影或夜间光斑还在画面内时就消失。
      bounds.center.set(p.x, p.lift + 0.06, p.z);
      bounds.radius = train?.78:near && dark && headlights ? 0.85 : 0.3;
      if (!frustum.intersectsSphere(bounds)) return false;
    }
    pose = p;
    c = 1 / Math.hypot(1, p.slope);
    s = c * p.slope;
    return true;
  }
  // 本地坐标 +X 朝前、+Y 向上、+Z 朝右。车轮、车窗、灯光及人物骨骼共用同一车身基底。
  function part(paint: Paint, length: number, height: number, width: number, up: number,
                ahead = 0, side = 0, tilt = 0, layer = boxes) {
    const { x, z, dx, dz, lift } = pose;
    const forward = c * ahead - s * up;
    const co = tilt ? c * Math.cos(tilt) - s * Math.sin(tilt) : c;
    const si = tilt ? s * Math.cos(tilt) + c * Math.sin(tilt) : s;
    matrix.set(
      dx * co * length, -dx * si * height, -dz * width, x + dx * forward - dz * side,
      si * length, co * height, 0, 0.006 + lift + c * up + s * ahead,
      dz * co * length, -dz * si * height, dx * width, z + dz * forward + dx * side,
      0, 0, 0, 1
    );
    submit(paint, layer);
  }
  function submit(paint: Paint, layer: typeof boxes) {
    // setColorAt 复制线性 RGB；重复的车漆、服装和材质色只需解析一次。
    let color = colors.get(paint);
    if (!color) {
      color = new THREE.Color(paint);
      colors.set(paint, color);
    }
    layer.add(matrix, color);
  }
  function axle(ahead: number, side: number, d: number) {
    for (const z of [-side, side]) {
      part(rubber, d, d, 0.012, d / 2, ahead, z, 0, wheels);
      part(steel, d * 0.54, d * 0.54, 0.013, d / 2, ahead, z, 0, wheels);
    }
  }
  function footprint(kind: ActorKind, headlights: boolean, type?:TrainType) {
    if (!near) return;
    const { length, width } = type?{length:stock[type].length/20,width:stock[type].width/20}:dimensions[kind];
    part(0x171d28, length * 1.65, 1, width * 1.7, 0.003, 0, 0, 0, shadows);
    if (dark && headlights) part(0xffdfaa, 0.66, 1, 0.25, 0.005, length / 2 + 0.28, 0, 0, beams);
  }
  function lamps(x: number, z: number, y: number) {
    if (!near && !dark) return;
    for (const side of [-z, z]) {
      part(dark ? 0xffefbd : 0xdfeef5, 0.004, 0.01, 0.015, y, x, side, 0, lights);
      part(dark ? 0xff422b : 0xb91d29, 0.004, 0.01, 0.015, y, -x, side, 0, lights);
    }
  }
  function car(paint: Paint, truck = false, parked = false) {
    // Metres at 20 m/tile: 4.50 x 1.80 car, 2.70 wheelbase, 64 cm tyres.
    // The floor pan ends at the wheel wells. Keep the same centre at every LOD.
    const {length, width, height} = dimensions.car;
    const close = distanceSq < 9 && !truck;
    part(paint, .154, .021, width, .031);
    part(paint, length-.006, .023, width-.003, .0295);
    if (truck) {
      part(0xf3ece0, .142, .099, .094, .068, -.038);
      part(glass, .063, .034, .087, .058, .073);
      part(paint, .07, .006, .09, .078, .073);
    } else {
      part(glass, .113, .027, .080, .055, -.011);
      part(paint, .102, .007, .079, height-.0035, -.011, 0, 0, rounded);
      if (near) {
        // Fill the tapered cabin between the slanted pillars and the
        // rectangular centre of the glazing, including from the side.
        part(glass,.143,.013,.079,.047,-.01);
        part(glass,.127,.008,.079,.057,-.01);
        part(0x456279, .006, .045, .078, .055, .056, 0, .84);
        part(0x395163, .006, .042, .078, .055, -.076, 0, -.73);
        part(paint, .047, .007, .085, .042, .085, 0, -.087);
        part(paint, .028, .007, .085, .043, -.096, 0, .036);
      }
    }
    const lens = parked || !dark ? boxes : lights;
    const end = length/2-.002;
    if (near || dark) for(const side of [-1,1]) {
      part(dark && !parked ? 0xfff0cc : 0xe7eff1, .004, .007, .019, .035, end, side*.031, 0, lens);
      part(dark && !parked ? 0xff5038 : 0xc13e39, .004, .008, .019, .035, -end, side*.031, 0, lens);
    }
    if (!near) return;
    if (!close) {
      for(const axleX of [-.0675,.0675]) axle(axleX,.039,.032);
      return;
    }
    part(rubber,.192,.005,.073,.016);
    part(rubber,.002,.011,.036,.031,.110);
    for(const sign of [-1,1]){
      part(steel,.002,.003,.075,.021,sign*.111);
      part(0xe4ddca,.002,.006,.02,.031,sign*.111);
      part(paint,.005,.045,.005,.055,.056,sign*.039,.84);
      part(paint,.007,.042,.005,.055,-.076,sign*.039,-.73);
      part(rubber,.005,.029,.003,.055,-.012,sign*.040);
      part(steel,.129,.0015,.002,.041,-.01,sign*.044);
      part(rubber,.0012,.022,.001,.031,-.01,sign*.045);
      part(paint,.009,.005,.011,.05,.042,sign*.046,0,rounded);
      part(steel,.002,.004,.008,.05,.039,sign*.047);
      for(const x of [-.05,.006]) part(steel,.01,.0018,.002,.037,x,sign*.045);
      for(const x of [-.0675,.0675]){
        part(rubber,.032,.032,.011,.016,x,sign*.0395,0,wheels);
        part(steel,.021,.021,.012,.016,x,sign*.0395,0,wheels);
        part(0x48535c,.017,.017,.013,.016,x,sign*.0395,0,wheels);
        for(let i=0;i<3;i++) part(steel,.018,.0025,.001,.016,x,sign*.046,i*Math.PI/3);
      }
    }
  }
  const drawFreight: Parameters<typeof fleetVehicle>[0] = (paint, l, h, w, y, x, z, tyre) =>
    part(paint, l, h, w, y, x, z, 0, tyre ? wheels : boxes);
  function passengerVehicle(color: Paint, coach?: TrainCarriage, head = true, type:TrainType="passenger") {
    if (!coach) {
      const {length,width,height}=dimensions.bus;
      part(color,length-.004,.061,width,.055);
      part(dark?0xffd697:glass,length-.006,.055,width-.003,.112,0,0,0,dark?lights:boxes);
      part(0xe9ebe5,length-.004,.012,width,.145);
      part(0x9eaab6,.176,.009,width*.73,height-.0045,-.047);
      if(near){
        for(let i=1;i<9;i++) part(0xe9ebe5,.005,.056,width,.112,length*(i/9-.5));
        for(const x of [BUS_DOORS.front,BUS_DOORS.rear]) {
          part(glass,.059,.11,.004,.08,x,width/2);
          for(const j of [-1,0,1]) part(steel,.002,.11,.004,.08,x+j*.029,width/2+.001);
        }
        if(distanceSq < 9) {
          for(const side of [-1,1]) {
            part(steel,.592,.004,.002,.029,0,side*.062);
            part(0xf1dfad,.592,.006,.002,.074,0,side*.062);
            part(0x263e46,.592,.004,.002,.135,0,side*.062);
            for(const a of [-.168,.131]) {
              part(rubber,.029,.029,.002,.024,a,side*.063,0,wheels);
              part(steel,.022,.022,.002,.024,a,side*.064,0,wheels);
            }
            part(steel,.005,.01,.115,.033,side*.297);
          }
          for(let i=0;i<6;i++) part(steel,.044,.002,.002,.039+i*.004,-.254,.063);
          for(const x of [BUS_DOORS.front,BUS_DOORS.rear]) {
            part(0x304050,.057,.032,.003,.041,x,BUS_DOORS.side);
            part(0xb9c9d1,.002,.109,.002,.08,x,.067);
          }
          part(rubber,.005,.014,.101,.129,.297);
          part(0xf3cb64,.003,.006,.063,.129,.2985,0,0,lights);
          part(0xe4ddca,.002,.008,.026,.038,.299);
        }
        axle(-.168,.056,.048);
        axle(.131,.056,.048);
      }
      if(head) lamps(length/2-.002,.048,.045);
      return;
    }
    const {width:w,length:l,height:h}=stock[type];
    const trim=0xe5e8e7,rail=.075;
    const piece=(paint:Paint,x:number,y:number,z:number,a=0,b=0,layer=boxes)=>
      part(paint,x/20,y/20,z/20,(a+rail)/20,b/20,0,0,layer);
    piece(steel,l,.25,w-.24,.98);
    piece(rubber,l-6,.5,w-.63,.63);
    if(near) for(const end of [-1,1]){
      const axleX=end*(l/2-3);
      piece(steel,3.54,.35,1.96,.6,axleX);
      for(const x of [axleX-1.19,axleX+1.19]) for(const side of [-1,1])
        part(rubber,.046,.046,.008,(rail+.46)/20,x/20,side*.7525/20,0,wheels);
    }
    if(coach.type.startsWith('freight')){
      if(coach.type==='freight_tank') {
        piece(0xd0d5d3,l-1,h-1.105,2.88,(h+1.105)/2,0,rounded);
        if(near) for(const x of [-4,0,4]) piece(steel,.13,h-1.105,2.89,(h+1.105)/2,x,rounded);
      } else if(coach.type!=='freight_flat'){
        piece(color,l-.38,h-1.105,w-.045,(h+1.105)/2);
        if(near) for(let j=1;j<14;j++) piece(steel,.082,h-1.2,w,h/2+.56,j-7);
      }
      return;
    }
    const cab=head||coach.type.endsWith('_head')||coach.type==='emu_nose';
    const nose=type==='high_speed'&&cab?3:0;
    const dir=head?1:-1,offset=-dir*nose/2;
    piece(color,l-nose,.72,w,1.465,offset);
    piece(dark?0xffd697:glass,l-nose,1.25,w-.04,2.45,offset,dark?lights:boxes);
    piece(trim,l-nose,h-3.245,w,(h+2.905)/2,offset);
    piece(steel,l-nose-.28,.17,w-.49,h-.085,offset);
    if(nose) for(let j=0;j<6;j++){
      const height=2.61-j*.29;
      piece(j<2?glass:trim,.5,height,w-.34*j,1.105+height/2,dir*(l/2-nose+.25+j*.5));
    }
    if(near){
      if(coach.type==='emu_pantograph') {
        for(const sign of [-1,1]) {
          part(steel,.07,.005,.007,.214,sign*.032,0,sign*.38);
          part(steel,.07,.005,.007,.24,sign*.032,0,-sign*.38);
        }
        part(rubber,.013,.005,.089,.253);
      }
      const windows=Math.floor((l-nose-4)/1.72);
      for(let j=0;j<=windows;j++) piece(trim,.14,1.26,w,2.45,offset+(l-nose-4)*(j/windows-.5));
      for(const s of [-1,1]) {
        const door=offset+s*((l-nose)/2-1.26);
        piece(trim,1.32,2.24,w-.02,2.23,door);
        piece(glass,.92,.82,w,2.52,door);
        piece(0x9eaab6,2.26,.19,1.65,h-.096,offset+s*4);
      }
    }
    if(head) lamps((l/2-.06)/20,(w/2-.41-nose*.2)/20,.078);
  }
  const closeCitizen = createCitizenModel((local, paint, round) => {
    matrix.multiplyMatrices(localToWorld, local);
    submit(paint, round ? rounded : boxes);
  });
  function person(p: Pedestrian, hideBody: boolean) {
    const visit = pose.interior;
    const play = pose.play;
    const seated = play?.seated ?? visit?.seated;
    const stall = pose.counter ?? carriedOrder(p);
    const gear = stall || (play && !play.moving) ? 'none' : outdoorGear(p, weather, visit);
    const umbrella = gear === 'umbrella' || gear === 'parasol';
    const shirt = gear === 'raincoat' ? fabric(p.id) : p.shirtColor;
    const walking = stall ? stall.moving : play ? play.moving : visit ? visit.moving : handoffMotion(p) !== undefined || p.state === 'walking' || p.state === 'approaching_home' ||
      p.state === 'approaching_shop' || p.state === 'leaving_shop' ||
      p.activity === 'jogging' || p.activity === 'walking_dog';
    // Keep the shaft in the right hand across both levels of detail.
    if (umbrella && !hideBody) {
      part(gear === 'parasol' ? 0xf0cd91 : fabric(p.id), .073, .032, .073, .103, .013, .013, 0, canopies);
      if (near) {
        part(steel, .0014, .065, .0014, .088, .013, .013);
        part(rubber, .003, .011, .003, .057, .013, .013);
      }
    }
    // Only close-up citizens need articulated fingers and faces.
    if (distanceSq < 2.2 ** 2) {
      const { x, z, dx, dz, lift } = pose;
      localToWorld.set(
        dx * c * .001, -dx * s * .001, -dz * .001, x,
        s * .001, c * .001, 0, lift + .006,
        dz * c * .001, -dz * s * .001, dx * .001, z,
        0, 0, 0, 1
      );
      closeCitizen(p, visit, hideBody, walking, hideBody && umbrella ? 'none' : gear, play, stall);
      return;
    }
    if (hideBody) return;
    if (play?.action === 'swim') {
      part(p.skinColor, .013, .014, .012, .009);
      part(shirt, .036, .01, .023, .001, -.017);
      return;
    }
    const step = walking ? Math.sin(play ? play.clock * 9 : p.state === 'inside_building' ? p.activityProgress * p.activityDuration * 8 : p.walkOffset) : 0;
    const bob = seated ? -SEATED_DROP : Math.abs(step) * 0.002;
    part(shirt, 0.016, 0.037, 0.023, 0.056 + bob);
    part(p.skinColor, 0.012, 0.013, 0.011, 0.081 + bob);
    if (!near) {
      part(p.pantsColor, 0.016, 0.038, 0.02, 0.019);
      return;
    }
    const covered = gear === 'winter_hat' || gear === 'raincoat';
    part(covered ? fabric(p.id) : p.hasHat ? p.hatColor : hair, p.hasHat ? .017 : .014, covered ? .007 : .005, .013, .0865 + bob);
    part(gear === 'raincoat' ? shirt : hair, .005, .009, .013, .082 + bob, -.004);
    if (gear === 'winter_hat') part(fabric(p.id), .017, .004, .018, .075 + bob);
    if (stall?.employee) part(0x156958, .002, .033, .018, .05, .009);
    if (stall?.carrying) part(0xffedc2, .008, .01, .008, .043, .005, -.016);
    else if (!stall && p.hasBag && !seated) part(0x925935, 0.011, 0.027, 0.023, 0.053 + bob, -0.015);
    for (const side of [-1, 1]) {
      const swing = step * side;
      if (seated) {
        part(p.pantsColor, 0.026, 0.009, 0.008, 0.026, 0.008, side * 0.005);
        part(p.pantsColor, 0.008, 0.022, 0.007, 0.015, 0.017, side * 0.005);
        part(rubber, 0.015, 0.007, 0.0065, 0.004, 0.02, side * 0.005);
      } else {
        part(p.pantsColor, 0.011, 0.035, 0.01, 0.023 + bob, swing * 0.008, side * 0.007, swing * 0.46);
        part(rubber, 0.015, 0.007, 0.0065, 0.004 + bob * 2, 0.003 + swing * 0.016, side * 0.007);
      }
      if (umbrella && side === 1) {
        part(shirt, .01, .018, .009, .055 + bob, 0, .016);
        part(p.skinColor, .019, .008, .008, .053 + bob, .007, .015, .62);
        continue;
      }
      part(shirt, 0.011, 0.018, 0.009, 0.059 + bob, -swing * 0.004, side * 0.013, -swing * 0.45);
      part(p.skinColor, 0.008, 0.015, 0.008, 0.044 + bob, -swing * 0.011, side * 0.013, -swing * 0.45);
    }
  }
  function bike(b: NonMotorizedVehicle, parked = false) {
    if (distanceSq < 2.2 ** 2) {
      const electric = b.kind === 'ebike';
      const skin = b.journey?.appearance?.skinColor ?? 0xe4b28e;
      const pants = b.journey?.appearance?.pantsColor ?? 0x35425c;
      const angle = b.progress * Math.PI * 12;
      const tube = (paint: Paint, d: number, x: number, y: number, tx: number, ty: number,
                    z = 0, smooth = false) => {
        part(paint, Math.hypot(tx - x, ty - y) + d * .5, d, d, (y + ty) / 2, (x + tx) / 2,
          z, Math.atan2(ty - y, tx - x), smooth ? rounded : boxes);
      };
      part(b.color, .059, electric ? .006 : .0027, electric ? .011 : .003, .018);
      tube(b.color, .003, -.030, .016, -.008, .039);
      tube(b.color, .003, -.008, .039, .001, .016);
      tube(b.color, .003, .001, .016, .022, .039);
      tube(b.color, .003, .030, .016, .021, .053);
      tube(steel, .002, -.008, .039, -.009, .044);
      part(rubber, .018, .005, .012, .044, -.008, 0, 0, rounded);
      part(rubber, .004, .004, .041, .054, .021);
      if (electric) {
        part(b.color, .03, .014, .015, .024, -.006, 0, .08, rounded);
        part(rubber, .023, .004, .016, .021, -.004);
        tube(b.color, .007, .019, .024, .023, .046);
      } else tube(b.color, .0026, -.008, .037, .022, .039);
      if (b.hasBox) {
        part(b.boxColor, .024, .021, .028, .045, -.034);
        part(rubber, .025, .002, .029, .051, -.034);
        part(steel, .002, .004, .007, .049, -.046);
      }
      const lens = dark && !parked ? lights : boxes;
      part(0xfaf0c6, .004, .006, .008, .047, .026, 0, 0, lens);
      part(0xb72d25, .004, .004, .008, .034, -.034, 0, 0, lens);
      for (const side of [-1, 1]) {
        const x = side * .03;
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          part(rubber, .0086, electric ? .004 : .0027, electric ? .008 : .004, .016 + .0145 * Math.cos(a),
            x - .0145 * Math.sin(a), 0, a);
        }
        for (let i = 0; i < 4; i++) part(steel, .027, .0009, .001, .016, x, 0, angle + i * Math.PI / 4);
        part(electric ? rubber : steel, .007, .007, .008, .016, x, 0, 0, wheels);
        if (parked) continue;
        const px = electric ? .009 : side * Math.cos(angle) * .007;
        const py = electric ? .021 : .017 + side * Math.sin(angle) * .007;
        if (!electric) tube(steel, .0017, 0, .017, px, py, side * .007);
        tube(pants, .008, -.007, .046, .01, py + .018, side * .009, true);
        tube(pants, .007, .01, py + .018, px, py + .002, side * .009, true);
        part(rubber, .013, .005, .007, py + .002, px + .002, side * .009, 0, rounded);
        tube(b.shirtColor, .008, .005, .067, .012, .056, side * .013, true);
        tube(skin, .006, .012, .056, .021, .054, side * .013, true);
        part(skin, .007, .006, .007, .054, .021, side * .014, 0, rounded);
      }
      if (parked) return;
      part(b.shirtColor, .019, .034, .024, .061, 0, 0, -.32, rounded);
      part(skin, .013, .013, .011, .081, .008, 0, 0, rounded);
      part(hair, .007, .011, .011, .082, .004, 0, 0, rounded);
      part(b.helmetColor ?? hair, .016, .007, .014, .087, .008, 0, 0, rounded);
      if (b.helmetColor) part(rubber, .011, .002, .018, .087, .016, 0, -.12, rounded);
      for (const side of [-1, 1]) part(rubber, .002, .002, .002, .082, .016, side * .0035, 0, rounded);
      return;
    }
    part(b.color, 0.059, 0.01, 0.009, 0.025);
    if (!parked) part(b.shirtColor, 0.02, 0.033, 0.024, 0.061, 0, 0, -0.31);
    if (!parked) part(0xe4b28e, 0.013, 0.013, 0.011, 0.081, 0.008);
    if (b.hasBox) part(b.boxColor, 0.024, 0.021, 0.028, 0.045, -0.034);
    if (!near) return;
    if (!parked) part(b.helmetColor ?? hair, 0.016, 0.006, 0.014, 0.087, 0.007);
    part(b.color, 0.005, 0.035, 0.006, 0.036, 0.026, 0, 0.18);
    part(rubber, 0.006, 0.005, 0.043, 0.054, 0.023);
    for (const side of [-1, 1]) {
      const pedal = side * Math.sin(b.progress * Math.PI * 12);
      part(rubber, 0.032, 0.032, 0.006, 0.016, side * 0.03, 0, 0, wheels);
      part(steel, 0.022, 0.022, 0.007, 0.016, side * 0.03, 0, 0, wheels);
      if (parked) continue;
      part(0x35425c, 0.011, 0.029, 0.008, 0.033 + pedal * 0.004, 0.002, side * 0.01, 0.45 + pedal * 0.24);
      part(b.shirtColor, 0.009, 0.026, 0.009, 0.06, 0.013, side * 0.013, 0.85);
    }
  }

  const rescuePart: RescuePart = (color, l, h, w, y, x, z, tilt, layer) =>
    part(color, l, h, w, y, x, z, tilt, layer === 'round' ? rounded :
      layer === 'light' ? lights : layer === 'wheel' ? wheels : boxes);

  function record(actor: FollowActor, pose: Pose) {
    if (!selectable(actor)) return;
    const slot = visibleActors[visibleCount++] ??= { actor, pose };
    slot.actor = actor;
    slot.pose = pose;
  }
  function update(actors: FollowActor[], grid: Grid, roadNet: Net, night: number,
                  hidden: FollowActor | null, eye?: THREE.Vector3, camera?: THREE.Camera,
                  visibleInterior?: (x: number, y: number, visit?: VisitPose) => boolean, frame?: WeatherFrame,
                  riders?: ReadonlySet<Pedestrian>) {
    weather = streetWeather(frame);
    if (camera) {
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem, camera.reversedDepth);
    }
    dark = night > 0.25;
    visibleCount = 0;
    cars.length = 0;
    for (const actor of actors) {
      if (actor.kind === 'ambulance') {
        const v = actor.entity;
        const motion = ambulanceMotion(v, grid, roadNet);
        const appearance = v.rescue?.patient?.person.appearance ?? v.id;
        const { van, focus, team, patient: casualty } = motion;
        const hide = !!hidden && sameActor(actor, hidden);
        const visit = focus.interior;
        const active = v.state !== 'treating' && v.state !== 'admitting';
        if (begin(van, eye, camera, active)) {
          footprint('ambulance', active);
          if (!hide || (team && Math.hypot(focus.x - van.x, focus.z - van.z) > .17)) {
            ambulanceBody(rescuePart, v, near, motion.open);
            if (!hide) record(actor, van);
            if (motion.aboard && near) patient(rescuePart, appearance, .045);
          }
        }
        if (visit?.inside && !visibleInterior?.(visit.entrance.x, visit.entrance.y, visit)) continue;
        if (team && begin(team, eye, camera, false)) {
          medicalTeam(rescuePart, v, motion.walking, hide);
          if (!hide) record(actor, focus);
        }
        if (casualty && begin(casualty, eye, camera, false)) {
          patient(rescuePart, appearance, motion.patientHeight);
        }
        continue;
      }
      // 包括第一人称隐藏的车辆，避免它们在住宅车位再显示一次。
      if (actor.kind === 'car') cars.push(actor.entity);
      if (actor.kind === 'ped' && (actor.entity.state === 'inside_transit' ||
          (metroTrip(actor.entity, grid)?.t ?? -1) >= 0)) continue;
      // A parked vehicle has its own bounds and can remain in view while
      // its owner is walking several tiles away or inside a culled room.
      if (actor.kind === 'ped' && actor.entity.vehicleHandoff && !actor.entity.vehicleHandoff.revoked) {
        const p = actor.entity, v = actor.entity.vehicleHandoff;
        const vehicle = v.mode === 'car' ? v.car : v.bike;
        const aboard = riding(p);
        if (!inGarage(v) && (!v.dropOff || aboard) && !(aboard && hidden && sameActor(actor, hidden)) &&
            (!camera || tileInView(vehicle.tileX, vehicle.tileY))) {
          const t = p.state === 'alighting_transit' ? p.buildingEntryProgress : 1;
          const bay = parkedPose(v, grid, roadNet, t);
          if (begin(bay, eye, camera, false)) {
            footprint(v.mode, false);
            if (v.mode === 'car') {
              if (near && t >= .46) part(0x777975, .263, .003, .13, -.004);
              car(v.car.color, false, true);
            } else bike(v.bike, !aboard);
          }
        }
        if (aboard) {
          if ((!hidden || !sameActor(actor, hidden)) && (!camera || tileInView(vehicle.tileX, vehicle.tileY))) {
            record(actor, actorPose(actor, grid, roadNet));
          }
          continue;
        }
      }
      const indoor = actor.kind === 'ped' && actor.entity.state === 'inside_building' && !counterVisit(actor.entity);
      if (indoor && !visibleInterior?.(actor.entity.destX, actor.entity.destY)) continue;
      const hideBody = !!hidden && sameActor(actor, hidden);
      if (actor.kind === 'train') {
        if (actor.entity.type === 'metro') continue;
        for (let i = 0; i < actor.entity.carriages.length; i++) {
          const carriage = actor.entity.carriages[i];
          if (camera && !tileInView(carriage.tileX, carriage.tileY)) continue;
          const p = railPose(actor.entity, grid, i);
          if (!begin(p, eye, camera, !i,true)) continue;
          footprint('train', !i,actor.entity.type);
          if (hideBody) continue;
          record(actor, p);
          passengerVehicle(carriage.color, carriage, !i,actor.entity.type);
        }
        continue;
      }
      // 退界建筑与路缘可能相隔四格。门前步道和入口必须能独立进入视野。
      const run = actor.kind === 'car' && actor.entity.freight?.run;
      const maneuvering = run && !inTraffic(run.stage);
      const awayFromTile = maneuvering || (actor.kind === 'bus' && actor.entity.depotVisit) || (actor.kind === 'car' && actor.entity.parking) ||
        (actor.kind === 'ped' && (actor.entity.state === 'at_recreation' || actor.entity.state === 'at_beach' || actor.entity.accessTime != null || actor.entity.trainDoor || actor.entity.state === 'exiting_door'));
      if (camera && !indoor && !awayFromTile && !tileInView(actor.entity.tileX, actor.entity.tileY)) {
        const visit = actor.kind === 'ped' && visitPhase(actor.entity);
        if (!visit || !tileInView(visit.x, visit.y)) continue;
      }
      const p = actorPose(actor, grid, roadNet);
      if (indoor && !p.interior) continue;
      // The medium and far shells use parked vehicles. Suppress free-floating
      // passengers only for those sites. Their journeys keep running.
      if (riders && actor.kind === 'ped' && (p.play?.action === 'ride' || p.play?.action === 'swing') &&
          !riders.has(actor.entity)) continue;
      if (run && maneuvering && visibleInterior) {
        const { drive, x, y, type } = currentStop(run);
        if (!isCargoDock(type) && drive && !visibleInterior(x, y) && (p.x-drive.x)*drive.dx + (p.z-drive.z)*drive.dz < .084) continue;
      }
      if (p.interior?.inside && !visibleInterior?.(p.interior.entrance.x, p.interior.entrance.y, p.interior)) continue;
      const headlights = actor.kind === 'car' || actor.kind === 'bus';
      if (!begin(p, eye, camera, headlights)) continue;
      // A doorway is narrower than two people. A passing face must not
      // enclose the lens while the player and a visitor cross the threshold.
      // Keep simulating both and leave the followed traveller's hands intact.
      if (eye && !hideBody && (actor.kind === 'ped' || actor.kind === 'bike') &&
          distanceSq < .12 ** 2 && (eye.x - p.x) ** 2 + (eye.z - p.z) ** 2 < .038 ** 2 &&
          eye.y > p.lift && eye.y < p.lift + .112) continue;
      if (!p.play || p.play.moving) footprint(actor.kind, headlights);
      if (hideBody && actor.kind !== 'ped') continue;
      if (!hideBody) record(actor, p);
      switch (actor.kind) {
        case 'car':
          if (run) {
            fleetVehicle(drawFreight, actor.entity.color, run.home.type === 'tractor_shed', near, run.stage,
              run.elapsed / seconds(run.stage, currentStop(run).drive));
            if (dark) lamps(.079, .026, .04);
          } else car(actor.entity.color, !!actor.entity.freight);
          break;
        case 'bus': passengerVehicle(actor.entity.color); break;
        case 'ped': person(actor.entity, hideBody); break;
        case 'bike': bike(actor.entity); break;
      }
    }
    visibleActors.length = visibleCount;
    const disembarking = hidden?.kind === 'ped' && hidden.entity.state === 'alighting_transit' &&
      hidden.entity.buildingEntryProgress < .32 && hidden.entity.vehicleHandoff?.mode === 'car'
      ? hidden.entity.vehicleHandoff.car.driver : undefined;
    const parkingInView = (x: number, y: number) => {
      if (!camera) return true;
      const lot = siteTile(grid, x, y)?.building.freeLot;
      return lot ? tileInView(lot[0], lot[1]) : tileInView(x, y) || tileInView(x + 1, y + 1);
    };
    forEachParkedPublicCar(grid, parkingInView, (x, y, slot, color) => {
      const bay = parkedCar(grid, x, y, slot);
      if (!bay || !begin(bay, eye, camera, false)) return;
      footprint('car', false);
      car(color, false, true);
    });
    forEachParkedVillaCar(grid, cars, villa => {
      if (disembarking?.villaType && disembarking.homeX === villa.x && disembarking.homeY === villa.y) return;
      if (!parkingInView(villa.x, villa.y)) return;
      if (!begin(villaDriveway(grid, villa.x, villa.y), eye, camera, false)) return;
      footprint('car', false);
      car(villa.color, false, true);
    });
    finish();
  }
  // An isolated station, car park or cabin uses the same vehicles and
  // articulated citizens as the street without submitting the whole city.
  function roomActors(items: readonly { pose: Pose; person?: Pedestrian; paint?: string; parked?: boolean }[],
                      eye: THREE.Vector3) {
    dark = false;
    weather = 'clear';
    for (const item of items) {
      if (!begin(item.pose, eye, undefined, false)) continue;
      if (item.person) {
        if (Math.hypot(eye.x - pose.x, eye.z - pose.z) < .032) continue;
        if (!item.pose.play?.seated) footprint('ped', false);
        person(item.person, false);
      } else if (item.paint) {
        footprint('car', false);
        car(item.paint, false, item.parked);
      }
    }
    finish();
  }
  function finish() {
    boxes.finish();
    rounded.finish();
    canopies.finish();
    wheels.finish();
    lights.finish();
    shadows.finish();
    beams.finish();
  }
  return { group, update, roomActors, visibleActors };
}
