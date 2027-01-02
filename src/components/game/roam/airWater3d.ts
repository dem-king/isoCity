import { siteTile } from '@/games/isocity/freeBuildings';
import { feeder } from '../portTraffic';
import { airframes,helipad } from '../flightScale';
import { depthOf,lotDepth,parcels } from '@/games/isocity/types/sports';
import * as THREE from 'three';
import { TERRAIN_STEP_3D } from '@/games/isocity/terrain';
import type { GameState } from '@/types/game';
import { type Airplane, type Barge, type Boat, type Helicopter, type Seaplane } from '../types';
import { screenToGridFloat } from '../utils';
import { foundationLevel } from '../terrainProjection';
import { instanceLayer } from './actors3d';

type Grid = GameState['grid'];
type Ref<T> = { readonly current: readonly T[] };
export type AirWaterFleet = {
  airplanesRef: Ref<Airplane>;
  helicoptersRef: Ref<Helicopter>;
  seaplanesRef: Ref<Seaplane>;
  boatsRef: Ref<Boat>;
  bargesRef: Ref<Barge>;
};

function active(fleet: AirWaterFleet) {
  return !!(fleet.airplanesRef.current.length || fleet.helicoptersRef.current.length ||
    fleet.seaplanesRef.current.length || fleet.boatsRef.current.length || fleet.bargesRef.current.length);
}

const water = -0.055; // Water plane in landscape.ts.
const { lerp, clamp } = THREE.MathUtils;
type Moving = Pick<Boat, 'x' | 'y' | 'angle'>;

// Convert the fixed flight and shipping coordinates and heading to model space.
export function airWaterPose(actor: Moving) {
  const pos = screenToGridFloat(actor.x, actor.y, 0, 0);
  const ahead = screenToGridFloat(actor.x + Math.cos(actor.angle), actor.y + Math.sin(actor.angle), 0, 0);
  return { x: pos.gridX, z: pos.gridY, yaw: Math.atan2(pos.gridY - ahead.gridY, ahead.gridX - pos.gridX) };
}

const surfaceLevels=new WeakMap<Grid,Map<string,number>>();
function airfieldLevel(grid:Grid,x:number,z:number,size:number,depth:number) {
  let levels=surfaceLevels.get(grid);
  if(!levels){levels=new Map();surfaceLevels.set(grid,levels);}
  const id=x+','+z;
  let height=levels.get(id);
  if(height===undefined){height=foundationLevel(grid,x,z,size,depth)*TERRAIN_STEP_3D;levels.set(id,height);}
  return height;
}
function pad(grid:Grid,x:number,z:number,size:number) {
  const pos=helipad(x,z,siteTile(grid,x,z)?.building.freeLot?1:size),d=depthOf(size===parcels.airport?'airport':'',size);
  return {sx:pos.x,sy:pos.y,dx:0,dz:0,y:airfieldLevel(grid,x,z,size,d)+.73};
}
export function airplanePose(plane: Airplane, grid: Grid) {
  const p=airWaterPose(plane),[length,,height,diameter]=airframes[plane.planeType];
  const base=airfieldLevel(grid,plane.airportX,plane.airportY,parcels.airport,lotDepth.airport);
  const axle=height*.123+diameter/2;
  const pitch=plane.state==='taking_off'||plane.state==='flying'?Math.min(.115,plane.altitude*3,Math.max(0,1-plane.altitude)*.35):plane.state==='landing'?-Math.min(.052,plane.altitude*2):0;
  return {...p,y:base+(.18+axle+720*plane.altitude)/20,scale:length/21,pitch};
}
const padSize = { airport: parcels.airport, hospital: 2, police: 1, mall: 3 };

const navy = 0x26374a, white = 0xeff4f4, glass = 0x244961, metal = 0xa2b4bd;
const cargo = [0xbd5336, 0x236380, 0xe9a941, 0x538974, 0xd7d8cb];

// Unit longitudinal sections. Preserve a cylindrical cabin with a swept
// tailcone, radome and a tapered airfoil; all aircraft reuse the same buffers.
function fuselage(){
  const profile=[
    [-.5,.018,.21],[-.475,.122,.17],[-.394,.361,.09],[-.31,.5,0],
    [.331,.5,0],[.407,.45,-.02],[.46,.298,-.083],[.491,.146,-.113],[.5,.008,-.129]
  ];
  const p:number[]=[],tri:number[]=[],n=24;
  profile.forEach(([x,r,dy],i)=>{
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n;
      p.push(x,r*Math.cos(a)+dy,r*Math.sin(a));
      const b=i*n+j,c=i*n+(j+1)%n;
      if(i) tri.push(b-n,c-n,c,c,b,b-n);
    }
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setIndex(tri);g.computeVertexNormals();
  return g;
}
function wing() {
  const geo=new THREE.BoxGeometry(1,1,1,1,1,2);
  const a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
    const t=2*Math.abs(a.getZ(i));
    a.setXYZ(i,a.getX(i)*(.26-.205*t)+.07-.278*t,a.getY(i)*(.13-.095*t)+.33*t-.2,a.getZ(i));
  }
  geo.computeVertexNormals();
  return geo;
}
// The root runs into the tail cone. Both edges sweep aft to a narrow tip.
function verticalFin() {
  const geo=new THREE.BoxGeometry(1,1,1);
  const a=geo.attributes.position;
  for(let i=0;i<a.count;i++) {
    const top=a.getY(i)>0;
    a.setXYZ(i,top?-.443+.063*a.getX(i):-.338+.214*a.getX(i),top?1:0,a.getZ(i)*(top?.046:.13));
  }
  geo.computeVertexNormals();
  return geo;
}
export function createAirWater3D() {
  const group = new THREE.Group();
  group.name = 'Aircraft and ships';
  const boxes = instanceLayer(group, () => new THREE.BoxGeometry(), 512);
  const tubes=instanceLayer(group,fuselage,16),foils=instanceLayer(group,wing,16);
  const fins=instanceLayer(group,verticalFin,16);
  const hulls = instanceLayer(group, () => new THREE.SphereGeometry(0.5, 12, 8), 256);
  const frame = new THREE.Object3D(), piece = new THREE.Object3D();
  const transform = new THREE.Matrix4(), color = new THREE.Color();
  const frustum = new THREE.Frustum(), bounds = new THREE.Sphere();

  // Local +X is the nose. One matrix per craft, shared by its instanced parts.
  function begin(x: number, y: number, z: number, yaw: number, size = 1, pitch = 0) {
    frame.position.set(x, y, z);
    frame.rotation.set(0, yaw, pitch, 'YXZ');
    frame.scale.setScalar(size);
    frame.updateMatrix();
  }
  function part(paint: THREE.ColorRepresentation, x: number, y: number, z: number,
                length: number, height: number, width: number, yaw = 0, rounded = false, pitch = 0) {
    piece.position.set(x, y, z);
    piece.scale.set(length, height, width);
    piece.rotation.set(0, yaw, pitch);
    piece.updateMatrix();
    transform.multiplyMatrices(frame.matrix, piece.matrix);
    (rounded ? hulls : boxes).add(transform, color.set(paint));
  }
  function airplane(paint: string, type: Airplane['planeType'], ground:boolean) {
    // All coordinates within this frame are metres. Preserve the actual wing
    // span when changing sweep, without scaling the wheels or engines with it.
    const [l,b,h,d,n]=airframes[type],floats=type==='seaplane',aft=type==='g650';
    const gear=floats?1.765:h*.123+d/2,tail=h-gear;
    const fit=(layer:typeof tubes,span:number)=>{
      piece.matrix.makeScale(l,d,span);
      transform.multiplyMatrices(frame.matrix,piece.matrix);
      layer.add(transform,color.set(white));
    };
    fit(tubes,d);
    if(!floats) fit(foils,b);
    part(glass,l*.43,d*.215,0,l*.065,d*.18,d*.58,0,true);
    if(type==='747') part(white,l*.22,d*.255,0,l*.47,d*.73,d*.88,0,true);
    piece.matrix.makeScale(l,tail,d);
    transform.multiplyMatrices(frame.matrix,piece.matrix);
    fins.add(transform,color.set(paint));
    if(!floats) {
      // A paired nose gear and multi-axle bogies on the heavy variants.
      if(ground) {
        for(const axle of [l*.356,-l*.095]) for(const side of [-1,1]) {
          const z=side*(axle>0?.22:d*.61),r=axle>0?Math.min(.52,gear*.105):Math.min(.7,gear*.14);
          const axles=axle>0||aft||type==='737'?1:type==='747'?2:3;
          part(metal,axle,-gear*.56,z,r*.44,gear*.86,r*.44);
          part(metal,axle,-gear+r,z,r*(2.45*(axles-1)+.75),r*.59,r*.42);
          for(let i=0;i<axles;i++) {
            const x=axle+(i-(axles-1)/2)*r*2.45;
            part(navy,x,-gear+r,z,r*2,r*2,r*.89,0,true);
            part(metal,x,-gear+r,z+side*r*.4,r*.83,r*.83,r*.135,0,true);
          }
        }
      }
    }
    for(const s of [-1,1]) {
      part(white,-l*.38,tail*.17,s*b*.101,l*.094,d*.075,b*.205,-s*.36);
      if(!floats) part(paint,-l*.202,d*.202,s*(b/2-.078),l*.052,d*.201,.15);
      if(floats) part(white,l*.055,d*.39,s*b/4,l*.153,d*.0715,b/2);
      part(paint,0,-d*.05,s*d*.499,l*.573,d*.048,.045);
      if(floats) {
        part(metal,0,-.8,s*1.12,.16,1.66,.14);
        part(white,0,-1.47,s*1.12,6.6,.59,.65,0,true);
      } else {
        for(let i=0;i<n/2;i++) {
          const u=aft?-l*.279:l*(.08-.101*i),z=s*(aft?d*.734:b*(.185+i*.146));
          const e=d*(aft?.48:.568),y=aft?0:-d*.429;
          part(metal,u,y,z,e*1.71,e,e,0,true);
          part(navy,u+e*.666,y,z,e*.14,e*.67,e*.67);
          if(!aft) part(metal,u-e*.364,-d*.24,z,e*.49,d*.36,e*.18);
        }
        for(let i=0;i<Math.floor(l*.595/(aft?1.31:.725));i++) {
          const x=l*.294-(aft?1.31:.725)*i;
          part(glass,x,d*.088,s*d*.491,.314,.407,.084);
          if(type==='a380'||type==='747'&&x>l*.09)
            part(glass,x,d*.301,s*d*(type==='a380'?.405:.433),.306,.368,.11);
        }
      }
    }
  }
  function containerShip(paint: string) {
    // All parts share a metre frame. Seven bays of 40-foot boxes, six
    // abreast, leave a working alley on each side of the hatch covers.
    const {length,beam,draft}=feeder;
    // A flared bow, bulb below the waterline and a raised foredeck.
    part(paint,52,-2.61,0,14,4.7,6.12,0,true);
    for(let i=0;i<11;i++) {
      const t=(i+.5)/11;
      const extent=beam*(1-t*t*.92);
      const bottom=-draft+t*t*8;
      part(paint,48+(length/2-48)*t,(bottom+4)/2,0,1,4-bottom,extent);
      part(metal,48+(length/2-48)*t,4,0,1,.4,extent);
    }
    part(paint,-4,(4-draft)/2,0,104,draft+4,beam-.015);
    part(0x9a4335,-4,-1.92,0,104.1,3.8,beam);
    part(paint,-57.5,1.32,0,3,5.36,beam-1.42);
    part(metal,-53.5,4,0,11,.4,beam-1.42);
    part(metal,-3,4,0,103,.4,beam);
    part(white,53,5.13,0,.26,1.86,.26);
    part(white,-46,10.45,0,10.5,12.5,14.4);
    part(glass,-45,17.41,0,10.9,1.42,16.9);
    part(white,-45,18.3,0,11.3,.4,17.3);
    part(metal,-45,20.15,0,.26,3.3,.26);
    part(white,-45,21.9,0,.45,.2,3.4);
    part(navy,-53,11.55,0,3.25,14.7,4.7);
    for(const sign of [-1,1]) {
      for(let j=0;j<4;j++) part(glass,-45.9,6.14+j*2.88,sign*7.21,8.7,.74,.1);
      part(white,-4,4.69,sign*9.15,103,.1,.1);
      for(let j=0;j<14;j++) part(white,-54+7.86*j,4.44,sign*9.15,.095,.5,.095);
    }
    for(let i=0;i<7;i++) for(let j=0;j<6;j++){
      const count=1+(i*7+j*5)%3;
      for(let k=0;k<count;k++) {
        part(cargo[(i+2*j+3*k)%cargo.length],-33.7+12.36*i,4.2+2.591*(k+.5),(j-2.5)*2.51,
          12.192,2.591,2.438);
      }
    }
  }
  function update(fleet: AirWaterFleet, grid: Grid, camera?: THREE.Camera, aboard?: Airplane) {
    if (camera) {
      transform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(transform, camera.coordinateSystem, camera.reversedDepth);
    }
    function visible(x: number, y: number, z: number, radius: number) {
      if (!camera) return true;
      bounds.center.set(x, y, z);
      bounds.radius = radius;
      return frustum.intersectsSphere(bounds);
    }
    for (const plane of fleet.airplanesRef.current) {
      if (plane === aboard) continue;
      const { x, y, z, scale, pitch, yaw } = airplanePose(plane, grid);
      if (x < -15 || z < -15 || x > grid.length + 15 || z > grid.length + 15) continue;
      if (!visible(x, y, z, 0.85 * scale)) continue;
      begin(x, y, z, yaw, .05, pitch);
      airplane(plane.color, plane.planeType,plane.altitude<.10);
    }
    for (const heli of fleet.helicoptersRef.current) {
      const p = airWaterPose(heli);
      const a = pad(grid, heli.originX, heli.originY, padSize[heli.originType]);
      const b = pad(grid, heli.destX, heli.destY, padSize[heli.destType]);
      const u = b.sx - a.sx, v = b.sy - a.sy;
      const fraction = clamp(((heli.x - a.sx) * u + (heli.y - a.sy) * v) / Math.max(1, u * u + v * v), 0, 1);
      const x = p.x + lerp(a.dx, b.dx, fraction), z = p.z + lerp(a.dz, b.dz, fraction);
      const y = lerp(lerp(a.y, b.y, fraction), 5.2, heli.altitude * 2);
      if (!visible(x, y, z, 0.42)) continue;
      begin(x, y, z, p.yaw);
      part(heli.color, 0, 0.109, 0, 0.321, 0.161, 0.148, 0, true);
      part(glass, 0.088, 0.124, 0, 0.157, 0.12, 0.14, 0, true);
      part(heli.color, -0.187, 0.119, 0, 0.289, 0.038, 0.035);
      part(heli.color, -0.315, 0.146, 0, 0.048, 0.119, 0.018);
      part(navy, -0.31, 0.163, 0.018, 0.117, 0.012, 0.01, 0, false, heli.rotorAngle);
      part(metal, 0, 0.198, 0, 0.023, 0.068, 0.023);
      for (const sign of [-1, 1]) {
        part(navy, 0, 0.02, sign * 0.066, 0.25, 0.015, 0.014);
        part(metal, 0, 0.045, sign * 0.055, 0.023, 0.064, 0.026);
        part(navy, 0, 0.231, 0, 0.546, 0.007, 0.021, heli.rotorAngle + sign * Math.PI / 4);
      }
    }
    for (const plane of fleet.seaplanesRef.current) {
      const p = airWaterPose(plane);
      const y = lerp(water + 0.084, 4.7, plane.altitude);
      if (!visible(p.x, y, p.z, 0.51)) continue;
      begin(p.x, y, p.z, p.yaw, .05);
      airplane(plane.color, 'seaplane',false);
    }
    for (const boat of fleet.boatsRef.current) {
      const p = airWaterPose(boat);
      if (!visible(p.x, water, p.z, 0.45)) continue;
      begin(p.x, water, p.z, p.yaw, boat.sizeVariant ? 1.25 : 1);
      part(boat.color, 0, 0.022, 0, 0.375, 0.1, 0.147, 0, true);
      part(white, 0, 0.057, 0, 0.338, 0.057, 0.142, 0, true);
      part(glass, -0.022, 0.099, 0, 0.135, 0.046, 0.102);
      part(white, -0.029, 0.126, 0, 0.138, 0.014, 0.117);
      if (!boat.cruise && boat.state !== 'docked') for (const sign of [-1, 1]) {
        part(0xc5e1e3, -0.198, 0.005, sign * 0.081, 0.214, 0.008, 0.019, sign * 0.365, true);
      }
    }
    for (const ship of fleet.bargesRef.current) {
      const p = airWaterPose(ship);
      if (ship.berth) {
        if (visible(p.x, water, p.z, 3.25)) {
          begin(p.x, water, p.z, p.yaw, .05);
          containerShip(ship.color);
        }
        continue;
      }
      if (!visible(p.x, water, p.z, 0.68)) continue;
      begin(p.x, water, p.z, p.yaw);
      part(ship.color, 0, 0.045, 0, 1.235, 0.212, 0.378, 0, true);
      part(ship.color, 0, 0.083, 0, 1.022, 0.128, 0.328);
      part(white, -0.37, 0.216, 0, 0.186, 0.154, 0.26);
      part(glass, -0.37, 0.294, 0, 0.171, 0.046, 0.28);
      part(white, -0.37, 0.328, 0, 0.197, 0.023, 0.302);
      for (let i = 0; i < 3; i++) {
        const x = -.157 + i * .31;
        if (ship.cargoType === 0) {
          for (const sign of [-1, 1]) part(cargo[(i + sign + 1) % cargo.length], x, .211, .062 * sign, .3029, .12955, .1219);
        } else part(metal, x, 0.165, 0, 0.222, 0.118, 0.281, 0, ship.cargoType === 2);
      }
    }
    boxes.finish();
    hulls.finish();tubes.finish();foils.finish();fins.finish();
  }
  return { group, active, update };
}
