import { depthOf, parcels } from '@/games/isocity/types/sports';
import { terminalZ } from './airfield';
import type { BuildingType } from '@/games/isocity/types/buildings';
import type { Tool } from '@/games/isocity/types/game';
import type { Builder } from '../../realisticAssets/geometry';
import { airport, busTerminal, stop, subway } from './terminals';
import { elevated, grandTerminal, station } from './rail';
import { bikes, garage, lot, tower, underground } from './parking';
import { lighthouse, port } from './harbour';
import { kayaks, museum, swan } from './boats';
import { crossPier, floating, marina, mooring, pier, promenade, ruin } from './piers';
import { cafe, dune, gazebo, lifeguard, shack, steps, umbrella } from './shore';

export const packId = 'transport';
type StationTool = Extract<'rail_station_elevated' | 'hsr_station_elevated', Tool>;
export type TransportType = BuildingType | StationTool;
export type Portal = { u:number; v:number; width:number; height:number; lift:number };
export type Atlas = {
  sheet:'normal'|'station'|'parks'|'transit'|'water1'|'waterfront'|'parking'|'dense'|'rides';
  row:number;
  col:number;
};

export interface TransportDesign {
  id: `transport:${TransportType}`;
  type: TransportType;
  label: string;
  size: number;
  width?: number;
  depth?: number;
  draw: Builder;
  portal?: Portal;
  atlas?: Atlas;
}

function asset(type:TransportType,label:string,size:TransportDesign['size'],draw:Builder,
               sheet?:Atlas['sheet'],cell=0,door?:[number,number,number,number,number]):TransportDesign {
  const d:TransportDesign={id:`transport:${type}`,type,label,size,draw};
  if(depthOf(type,size)!==size) Object.assign(d,{width:size,depth:depthOf(type,size)});
  if(sheet) d.atlas={sheet,row:Math.floor(cell/5),col:cell%5};
  if(door) {
    const [u,v,width,height,lift]=door;
    d.portal={u:u/20,v:v/20,width:width/20,height:height/20,lift:lift/20};
  }
  return d;
}

export const designs:readonly TransportDesign[]=[
  asset('bus_stop','蓝标公交候车亭',1,stop,'transit'),
  asset('bus_terminal','三跨公交总站',2,busTerminal,'water1',27,[10.5,-3,3.5,3.24,.24]),
  asset('subway_station','铸铁绿灯地铁口',1,subway,'normal',26),
  asset('rail_station','玻璃拱顶火车站',parcels.rail_station,station,'station',0,[0,18.05,4.17,3.92,.64]),
  asset('grand_rail_terminal','中央高铁总站',parcels.grand_rail_terminal,grandTerminal,'water1',26),
  asset('airport','民航机场',parcels.airport,airport,'normal',25,[0,terminalZ-4,4.37,3.72,.26]),
  asset('rail_station_elevated','高架普速站',1,elevated(false)),
  asset('hsr_station_elevated','高架高铁站',1,elevated(true)),
  asset('parking_lot','路边停车场',1,lot('parking_lot'),'parking'),
  asset('parking_lot_eco','树阵生态停车场',2,lot('parking_lot_eco'),'parking',1),
  asset('parking_garage','三层坡道停车楼',2,garage,'parking',2),
  asset('parking_underground','地下停车广场',2,underground,'parking',3),
  asset('ev_charging_lot','充电停车场',2,lot('ev_charging_lot'),'parking',4),
  asset('park_and_ride','换乘停车场',2,lot('park_and_ride'),'parking',5),
  asset('bike_parking','双排自行车棚',1,bikes,'parking',6),
  asset('parking_tower','自动升降车库',1,tower,'parking',7),
  asset('container_port','四台岸桥集装箱港',parcels.container_port,port(false),'water1',25),
  asset('cargo_wharf','内港装卸码头',parcels.cargo_wharf,port(true),'dense',23),
  asset('lighthouse','礁岸灯塔',1,lighthouse,'waterfront',4,[0,3.39,2.31,3.06,1.1]),
  asset('pier_wood','系泊木栈桥',1,pier,'waterfront'),
  asset('dock_floating','轮胎护舷浮码头',1,floating,'waterfront',1),
  asset('sailboat_mooring','帆船泊位',1,mooring(true),'waterfront',2),
  asset('speedboat_jetty','快艇泊位',1,mooring(false),'waterfront',3),
  asset('boardwalk_wood','木板栈道',1,promenade(false),'waterfront',5),
  asset('viewing_deck','临水观景台',1,promenade(true),'waterfront',6),
  asset('water_steps','亲水石阶',1,steps,'waterfront',7),
  asset('gazebo_waterfront','铜绿顶凉亭',1,gazebo,'waterfront',8),
  asset('lifeguard_tower','木构救生塔',1,lifeguard,'waterfront',9),
  asset('beach_umbrella','彩篷沙滩躺椅',1,umbrella,'waterfront',10),
  asset('swan_pedal_boat','天鹅脚踏船',1,swan,'waterfront',11),
  asset('kayak_rack','三艇木架',1,kayaks,'waterfront',12),
  asset('seafood_shack','渔港海鲜摊',1,shack,'waterfront',13),
  asset('waterfront_cafe','滨水咖啡露台',1,cafe,'waterfront',14),
  asset('marina_docks_small','游艇码头',2,marina,'parks',20),
  asset('pier_large','丁字栈桥',1,crossPier,'parks',21),
  asset('dune_beach','草丛沙丘',1,dune,'parks',22),
  asset('weathered_pier','旧栈桥遗址',1,ruin,'parks',23),
  asset('sailing_museum','古帆船博物馆',2,museum,'rides',29),
];

// These are deck tools. They are never legal values of tile.building.type.
export function stationType(e?:{type:string;railGrade?:string}):StationTool | undefined {
  if(e?.type==='station') return e.railGrade==='high_speed'?'hsr_station_elevated':'rail_station_elevated';
}
/** Choose the clear-span version when a ground road crosses below the station. */
export const spanningStations = {
  rail_station_elevated:elevated(false,true),
  hsr_station_elevated:elevated(true,true),
} as const;
export const stationYaw = (axis?:'ns'|'ew') => axis==='ew'?Math.PI/2:0;
