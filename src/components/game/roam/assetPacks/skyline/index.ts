import { parcels } from '@/games/isocity/types/sports';
import { campus as expandCampus } from '../../campus';
import type { Builder } from '../../realisticAssets/geometry';
import type { Portal } from '../../realisticAssets/catalogue';
import { residences } from '../../realisticAssets/residences';
import type { BuildingType } from '@/types/game';
import * as tower from './towers';
import { clockHall, courthouse, theater } from './classic';
import { scienceDome, aquarium, zoo } from './venues';
import { glassOffice, officeLow, officeHigh, mall, neighborhood } from './offices';
import { station, lab, dataCenter, campus, futureCity, complex } from './research';
import { launchPad, exhibition } from './space';
import { department, starCinema, retroCinema, resort } from './commercial';
import { surf, bubble, diner, inn, arcade } from './streets';

const shops='landmark-shops', infra='infrastructure';
export const packId = 'skyline';
type Sheet = 'normal'|'dense'|'landmark-water1'|'landmark-new1'|'landmark-modern'|'landmark-dense'|'landmark-shops'|'infrastructure';
export interface SkylineDesign {
  id: `skyline:${string}`;
  type: BuildingType;
  label:string;
  size:number;
  portal:Portal;
  group:'公共'|'住宅'|'商铺';
  interior:'standard'|'custom'|'outdoor';
  draw:Builder;
  atlas:{sheet:Sheet;row:number;col:number};
  status:'精建'|'基础'|'复用';
  detail:string;
}
function plan(type:BuildingType,label:string,size:number,draw:Builder,z:number,
              sheet:Sheet,row:number,col:number,detail:string,status:SkylineDesign['status']='精建'):SkylineDesign {
  if(type==='space_program'||type==='tech_campus') {size=parcels[type];draw=expandCampus(type,draw);}
  const office=type==='office_low'||type==='office_high'||type==='glass_office';
  const standard=office || ['surf_shop','retro_diner','bubble_cafe','mall','neighborhood_mall'].includes(type);
  const outdoor=type==='city_zoo'||type==='space_exhibition';
  const residence=['vertical_forest_tower','sky_residence_tower','vertical_garden_tower','eco_ring_tower','sky_garden_towers'].includes(type);
  const retail=standard&&!office || ['grand_department_store','retro_cinema','star_cinema','timber_inn','neon_arcade','pool_resort','grand_hotel_tower'].includes(type);
  return {group:residence?'住宅':retail?'商铺':'公共',interior:standard?'standard':outdoor?'outdoor':'custom',
    id:`skyline:${type}`,type,label,size,draw,atlas:{sheet,row,col},status,detail,
    portal:{u:0,v:z/20,width:office?.18:.125,height:office?.16:.145,lift:.014}};
}
const dense='landmark-dense', water='landmark-water1', newer='landmark-new1';
export const designs:readonly SkylineDesign[] = [
  plan('twisted_tower','流线扭曲高塔',2,tower.twisted,7,'landmark-modern',2,1,'三叶扭转玻璃体、外骨架、收束冠顶'),
  plan('vertical_garden_tower','垂直花园公寓塔',2,tower.gardenTower,11,newer,0,0,'砖柱、角阳台、双层退台、屋顶庭园'),
  plan('art_deco_tower','装饰艺术摩天楼',2,tower.deco,12,dense,1,3,'六段石砌退台、竖窗带、尖顶、扇形金饰'),
  plan('eco_ring_tower','环形生态摩天楼',2,tower.ecoRing,14,dense,1,4,'曲线中庭、环廊、空中花园'),
  plan('sky_garden_towers','空中花园双塔',2,tower.skyGardens,7,dense,0,0,'高低双塔、拱底、阶梯花园、连桥'),
  plan('sky_residence_tower','玻璃天际公寓',2,tower.skyResidence,10,water,0,4,'双面凹槽阳台、玻璃角窗、设备层'),
  plan('sky_office_tower','云端中心写字楼',2,tower.cloudOffice,12,water,1,3,'竖向石框、凸出玻璃中轴、机电顶层'),
  plan('grand_hotel_tower','帝都酒店大厦',2,tower.hotel,6,dense,3,4,'错层双翼、蓝玻璃塔芯、落客雨棚'),
  plan('vertical_forest_tower','垂直森林塔',2,residences['dense:0:1'],8.5,dense,0,1,'同格原图。直接复用 realisticAssets/residences.ts 的 dense:0:1','复用'),
  plan('clock_tower_hall','钟楼会堂',2,clockHall,7,water,3,0,'四面钟盘、百叶钟室、四坡屋顶与柱廊'),
  plan('grand_theater','城市大剧院',2,theater,10,water,4,0,'砖券窗、红铜桶拱、双尖塔、门廊灯带'),
  plan('city_courthouse','城市法院',2,courthouse,8,water,3,1,'凹槽式石柱、三角山花、中央步道'),
  plan('science_dome','穹顶科技馆',2,scienceDome,14,water,2,4,'网肋玻璃穹顶、双翼与拱廊'),
  plan('aquarium_house','海洋水族馆',2,aquarium,11,water,4,3,'内凹水幕展窗、鱼群、广场鱼雕水池'),
  plan('city_zoo','城市动物园',parcels.city_zoo,zoo,16,water,4,2,'弧形拱门、双围场、兽舍与简化动物','基础'),
  plan('office_low','低层写字楼',2,officeLow,11,'dense',3,3,'H 型办公庭院、成对边翼、种植平台'),
  plan('office_high','高层写字楼',2,officeHigh,11,'normal',0,1,'横向楼层带、中央玻璃凸窗、楼顶停机坪'),
  plan('glass_office','玻璃办公楼',2,glassOffice,11,water,1,2,'通长窗、悬挑雨棚、屋顶冷却机'),
  plan('mall','购物中心',3,mall,6,'dense',3,1,'玻璃拱顶、通高商业中庭、侧翼橱窗'),
  plan('neighborhood_mall','街区购物广场',2,neighborhood,6,water,1,4,'退进双翼、中庭采光顶、门前广场'),
  plan('satellite_station','卫星站',1,station,6,infra,1,0,'砖房、倾斜抛物面反射器、馈源支架'),
  plan('research_lab','科研中心',1,lab,3,infra,1,1,'L 形实验楼、双天线、玻璃温室'),
  plan('data_center','数据中心',1,dataCenter,6,infra,1,2,'双风机、架空光伏板、拱形天窗'),
  plan('tech_campus','创新研发中心',2,campus,10,water,3,2,'砖砌实验楼、拉杆玻璃中庭、玻璃雨棚'),
  plan('future_city','未来都市',2,futureCity,12,infra,1,4,'弧形实验楼、环形反应堆与发光标牌','基础'),
  plan('high_tech_complex','高科技园区',2,complex,16,infra,5,4,'反应塔群、玻璃隔栅、雷达机房','基础'),
  plan('space_program','航天中心',3,launchPad,10,'normal',2,4,'多级火箭、助推器、桁架发射塔与高架平台'),
  plan('space_exhibition','航天展馆',2,exhibition,16.3,newer,2,4,'展箭、对向拱棚、装配间与入口票亭'),
  plan('star_cinema','星光影城',2,starCinema,10,water,4,1,'弧形灯箱、星形浮雕、复古红金竖翼'),
  plan('grand_department_store','老牌百货公司',2,department,11,water,1,1,'木饰面中轴、橱窗陈列、巨型石材面板'),
  plan('pool_resort','泳池度假酒店',2,resort,6,dense,1,2,'双阳台翼楼、露天泳池、遮阳休闲区'),
  plan('retro_cinema','街区电影院',1,retroCinema,5,shops,2,0,'彩色竖向灯条、凸出字牌、街灯'),
  plan('surf_shop','冲浪用品店',1,surf,6,shops,2,1,'木屋、烟囱、前廊与三色冲浪板'),
  plan('bubble_cafe','泡泡咖啡馆',1,bubble,6,shops,2,2,'四瓣粉蓝穹顶、中央甜筒造型','基础'),
  plan('retro_diner','复古快餐厅',1,diner,6,shops,2,3,'镀铬车厢、圆角窗、红白腰线'),
  plan('timber_inn','木梁客栈',1,inn,5,shops,2,4,'交叉坡屋面、外露斜撑与桶箍'),
  plan('neon_arcade','霓虹街机厅',1,arcade,1,shops,3,3,'大型街机造型、手柄和座椅、霓虹射线','基础'),
];
