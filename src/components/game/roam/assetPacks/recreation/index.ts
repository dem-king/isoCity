import type { Builder } from '../../realisticAssets/geometry';
import type { Portal } from '../../realisticAssets/catalogue';
import type { BuildingType } from '@/types/game';
import { pitches, isPitch, parcels } from '@/games/isocity/types/sports';
import * as competition from './competition';
import * as fields from './fields';
import * as gardens from './gardens';
import * as hills from './highlands';
import * as play from './play';
import * as rides from './rides';
import * as water from './water';
import * as ponds from './ponds';
import { stadium, stadiumFront } from './stadium';

export const packId = 'recreation';
export interface RecreationDesign {
  id: `recreation:${string}`;
  type: BuildingType;
  label: string;
  size: number;
  draw: Builder;
  portal?: Portal;
  atlas: {sheet:string; row:number; col:number};
  status: '精建'|'基础'|'复用';
}

function entry(type:BuildingType,label:string,size:RecreationDesign['size'],sheet:string,row:number,col:number,
               draw:Builder,threshold?:number,status:RecreationDesign['status']='精建'): RecreationDesign {
  const d:RecreationDesign={id:`recreation:${type}`,type,label,size,draw,atlas:{sheet,row,col},status};
  if(threshold!==undefined) d.portal={u:0,v:threshold/20,lift:.014,width:.13,height:.1525};
  return d;
}
const p='parks', f='decor-fountains', m='normal', l='landmark-new1', r='landmark-rides';
const original:readonly RecreationDesign[]=[
  entry('basketball_courts','篮球场',1,p,0,1,fields.basketball),
  entry('soccer_field_small','社区足球场',1,p,1,0,fields.soccer),
  entry('baseball_field_small','小型棒球场',2,p,0,4,fields.littleLeague),
  entry('football_field','美式橄榄球场',2,p,1,1,fields.football),
  entry('baseball_stadium','双层棒球馆',3,p,1,2,k=>stadium(k,'baseball'),stadiumFront(false,true)),
  entry('swimming_pool','露天泳池',1,p,2,0,fields.pool),
  entry('skate_park','滑板公园',1,p,2,1,fields.skate),
  entry('bleachers_field','风雨看台球场',1,p,2,3,fields.bleachers),
  entry('clay_tennis_court','社区网球场',1,'landmark-parks',0,0,k=>fields.tennis(k,'clay')),
  entry('twin_tennis_courts','双联网球场',2,l,1,2,k=>fields.tennis(k,'twin')),
  entry('fountain_plaza','广场喷泉',1,f,0,0,k=>water.classic(k,'plaza')),
  entry('fountain_tiered','层叠喷泉',1,f,1,0,k=>water.classic(k,'tiered')),
  entry('fountain_angel','天使雕像喷泉',1,f,0,2,water.angel,undefined,'基础'),
  entry('fountain_dolphin','海豚喷泉',1,f,0,3,k=>water.dolphin(k,false)),
  entry('fountain_lotus','莲花喷泉',1,f,1,3,k=>water.lotus(k)),
  entry('pond_koi','锦鲤池',1,f,3,0,k=>ponds.pond(k,'koi')),
  entry('pond_lily','睡莲池',1,f,3,3,k=>ponds.pond(k,'lily')),
  entry('waterfall_rock','假山瀑布',1,f,2,3,k=>ponds.waterfall(k,'rock')),
  entry('fountain_musical','音乐喷泉',2,f,5,4,k=>water.show(k,'musical')),
  entry('fountain_three_tier','三层圆泉',1,f,0,1,k=>water.classic(k,'three')),
  entry('fountain_geometric','方柱喷泉',1,f,0,4,water.geometric),
  entry('fountain_ring','环形水柱喷泉',1,f,1,1,k=>water.show(k,'ring')),
  entry('fountain_leaping_dolphin','跃豚水幕',1,f,1,2,k=>water.dolphin(k,true)),
  entry('fountain_column','石柱叠泉',1,f,1,4,k=>water.classic(k,'column')),
  entry('fountain_dome','穹顶水宫',2,f,2,0,k=>water.palace(k,false)),
  entry('fountain_neon','霓虹喷泉',2,f,2,1,k=>water.show(k,'neon')),
  entry('fountain_marble','白石水庭',2,f,2,2,k=>water.palace(k,true)),
  entry('fountain_cascade','拱形水幕喷泉',2,f,2,4,k=>water.show(k,'cascade')),
  entry('pond_bridge','木桥小池',1,f,3,1,k=>ponds.pond(k,'bridge')),
  entry('pond_reed','芦苇塘',1,f,3,2,k=>ponds.pond(k,'reed')),
  entry('pond_stepping_stones','汀步水池',1,f,3,4,k=>ponds.pond(k,'stones')),
  entry('waterfall_pool','山石小瀑',1,f,4,0,k=>ponds.waterfall(k,'pool')),
  entry('waterfall_steps','石阶叠水',1,f,4,1,k=>ponds.waterfall(k,'steps')),
  entry('waterfall_cliff','崖壁瀑布',1,f,4,2,k=>ponds.waterfall(k,'cliff')),
  entry('stream_shallow','浅石溪流',1,f,4,3,k=>ponds.stream(k,false)),
  entry('stream_rapids','山涧急流',1,f,4,4,k=>ponds.stream(k,true)),
  entry('splash_playground','儿童戏水池',2,f,5,0,play.splash),
  entry('fountain_grid','棋盘喷泉',2,f,5,1,k=>water.show(k,'grid')),
  entry('fountain_mist','雾泉广场',2,f,5,2,k=>water.show(k,'mist'),undefined,'基础'),
  entry('fountain_color_jets','彩色旱喷广场',2,f,5,3,k=>water.show(k,'color')),
  entry('park','街心公园',1,m,1,0,gardens.park),
  entry('park_large','双湖公园',3,m,1,1,k=>gardens.lakeside(k,true)),
  entry('tennis','灯光网球场',1,m,1,2,k=>fields.tennis(k,'club')),
  entry('playground_small','小型游乐场',1,p,0,2,k=>play.playground(k,false)),
  entry('playground_large','大型游乐场',2,p,0,3,k=>play.playground(k,true)),
  entry('community_garden','社区花园',1,p,5,0,gardens.garden),
  entry('pond_park','池塘公园',1,p,5,1,k=>gardens.lakeside(k,false)),
  entry('park_gate','公园大门',1,'park-gate',0,0,gardens.gate),
  entry('greenhouse_garden','温室花园',2,p,3,1,gardens.greenhouse,7),
  entry('mini_golf_course','迷你高尔夫',parcels.mini_golf_course,p,2,2,gardens.golf),
  entry('go_kart_track','卡丁车赛道',parcels.go_kart_track,p,2,4,play.kart),
  entry('amphitheater','露天剧场',2,p,3,0,hills.theater),
  entry('roller_coaster_small','小型过山车',parcels.roller_coaster_small,p,4,4,rides.roller),
  entry('campground','林间营地',1,p,3,4,hills.campsite),
  entry('cabin_house','林间木屋',1,p,3,3,k=>hills.lodge(k,false),4.35),
  entry('mountain_lodge','山间旅舍',2,p,5,3,k=>hills.lodge(k,true),7),
  entry('mountain_trailhead','登山步道入口',3,p,5,4,hills.trail),
  entry('woodland_pond','林间湖公园',2,l,1,0,k=>gardens.woodland(k,false)),
  entry('carnival_park','城市嘉年华',3,'landmark-water1',4,4,k=>rides.fair(k,false)),
  entry('ferris_wheel','摩天轮',2,r,0,3,rides.ferris),
  entry('observation_tower','高空观景塔',2,r,1,2,play.tower,8.79),
  entry('log_flume','激流勇进',parcels.log_flume,r,4,0,k=>rides.river(k,true)),
  entry('river_rapids','峡谷漂流',parcels.river_rapids,r,4,1,k=>rides.river(k,false)),
  entry('stadium','城市体育场',3,m,2,3,k=>stadium(k,'city'),stadiumFront(false,false)),
  entry('amusement_park','主题游乐园',parcels.amusement_park,m,5,4,k=>rides.fair(k,true)),
  entry('modern_football_stadium','现代足球场',3,l,2,3,k=>stadium(k,'modern'),stadiumFront(true,false)),
  entry('central_sports_park','中央运动公园',2,l,1,1,k=>gardens.woodland(k,true)),
];

const full = {
  central_sports_park: gardens.sportsPark,
  basketball_courts: competition.basketball,
  tennis: k=>competition.tennis(k,'club'),
  clay_tennis_court: k=>competition.tennis(k,'clay'),
  soccer_field_small: k=>competition.soccer(k),
  baseball_field_small: k=>competition.baseball(k,false),
  football_field: competition.gridiron,
  swimming_pool: competition.pool,
  stadium: k=>competition.stadium(k,false),
  modern_football_stadium: k=>competition.stadium(k,true),
  baseball_stadium: k=>competition.baseball(k,true),
} satisfies Record<keyof typeof pitches, Builder>;
export const designs:readonly RecreationDesign[]=original.map(d=>{
  if(d.type==='twin_tennis_courts') return {...d,draw:k=>competition.tennis(k,'twin')};
  if(!isPitch(d.type)) return d;
  return {...d,size:pitches[d.type],draw:full[d.type],
    ...(d.portal && {portal:{...d.portal,v:competition.gateZ/20}})};
});
