import type { Builder } from '../../realisticAssets/geometry';
import type { DecorBuildingType } from '@/games/isocity/types/decorations';
import { furniture } from './furniture';
import { shops } from './shops';
import { services } from './services';
import { food } from './food';
import { checkoutStand } from './checkout';

export const packId = 'streets';
type StreetsType = Extract<DecorBuildingType,
  `food_${string}` | `kiosk_${string}` | `bench_${string}` | `lamp_${string}` |
  `bin_${string}` | `planter_${string}` | `signpost${string}` | 'stone_arch' | 'street_bollard'>;

export type Portal = { u:number; v:number; width:number; height:number; lift:number };
export interface StreetDesign {
  id: `streets:${StreetsType}`;
  type: StreetsType;
  label: string;
  size: 1;
  draw: Builder;
  portal?: Portal;
  atlas: { sheet:'food'|'shops'|'furniture'; row:number; col:number };
}

const builders = { ...food, ...furniture, ...shops, ...services } satisfies Record<StreetsType,Builder>;
const entries: [keyof typeof builders,string,number,number][] = [
  ['food_coffee','咖啡车',2,3], ['food_icecream','冰淇淋车',1,0],
  ['food_taco','塔可小吃车',4,0], ['food_sushi','寿司餐车',4,2],
  ['food_lemonade','柠檬水摊',2,1], ['food_tropical','热带草棚小吃亭',5,4],
  ['food_burger','汉堡摊',0,1], ['food_fries','薯条车',0,2], ['food_corn_dog','脆皮热狗车',0,3],
  ['food_cotton_candy','棉花糖车',1,1], ['food_churros','西班牙油条车',1,3],
  ['food_funnel_cake','炸花饼车',1,4], ['food_smoothie','鲜果昔车',2,2],
  ['food_slush','冰沙车',2,4], ['food_fried_dough','炸面点车',3,3],
  ['food_candy','糖果车',3,4], ['food_gyro','烤肉卷车',4,1], ['food_crepe','可丽饼车',4,3],
  ['food_waffle','华夫饼车',4,4],
  ['kiosk_souvenir','纪念品亭',0,0], ['kiosk_emporium','复古百货店',0,1], ['kiosk_camera','相机店',0,2],
  ['kiosk_ticket','售票亭',0,3], ['kiosk_collectibles','收藏品店',0,4], ['kiosk_plush','毛绒玩具店',1,1],
  ['kiosk_apparel','服装店',1,2], ['kiosk_model','航模店',1,4], ['kiosk_candy','糖果屋',2,0],
  ['kiosk_fudge','手工软糖坊',2,1], ['kiosk_jewelry','珠宝店',2,2], ['kiosk_soda_bar','复古汽水吧',2,4],
  ['kiosk_arcade','街机厅',4,0], ['kiosk_vr','虚拟现实体验馆',4,1], ['kiosk_photo','拍照亭',4,2],
  ['kiosk_portrait','街头画摊',4,3], ['kiosk_face_paint','彩绘摊',4,4], ['kiosk_restroom','公共厕所',5,0],
  ['kiosk_first_aid','医护服务亭',5,1], ['kiosk_lockers','行李寄存处',5,2], ['kiosk_stroller','童车租赁亭',5,3],
  ['kiosk_atm','自动取款机',5,4],
  ['bench_park','公园长椅',0,0], ['bench_metal','金属长椅',0,1], ['bench_ornate','雕花铁椅',0,2],
  ['bench_concrete','水泥长凳',0,3], ['bench_log','原木长凳',0,4],
  ['lamp_vintage','复古路灯',1,0], ['lamp_modern','现代路灯',1,1], ['lamp_castle','城堡灯',1,2],
  ['lamp_double','双头路灯',1,3], ['lamp_path','步道矮灯',1,4],
  ['bin_metal','金属垃圾桶',2,0], ['bin_ornate','雕花果皮箱',2,1], ['bin_bear','小熊果皮箱',2,2],
  ['bin_recycling','三色回收箱',2,3], ['bin_dual','双格垃圾箱',2,4],
  ['planter_flowers','欧式花坛',3,0], ['planter_shrub','陶盆绿植',3,1], ['planter_hook','铁艺吊篮',3,2],
  ['planter_barrel','木桶花盆',3,3], ['planter_tower','多层花塔',3,4],
  ['signpost','指路牌',4,0], ['signpost_map','导览地图',4,2], ['signpost_banner','活动竖旗',4,4],
  ['street_bollard','金属路桩',5,0], ['stone_arch','石拱门',5,3],
];

// The public portal is centred on the passable span. Open counters are not doors.
function threshold(type:StreetsType):Portal|undefined {
  const door=(x:number,z:number,w:number,h:number,lift:number):Portal=>
    ({u:x/20,v:z/20,width:w/20,height:h/20,lift:lift/20});
  if(type in shops) return door(0,3.2,1.566,2.289,.12);
  switch(type) {
    case 'kiosk_restroom': return door(-1.514,1.876,1.302,2.31,.118);
    case 'kiosk_first_aid': return door(-1.368,1.876,1.302,2.31,.118);
    case 'kiosk_photo': return door(.31,.679,1,2.006,.094);
    case 'kiosk_arcade':
    case 'kiosk_vr': return door(0,2.12,1.918,2.432,.12);
    case 'stone_arch': return door(0,0,2.224,2.53,0);
  }
}

export const designs:readonly StreetDesign[]=entries.map(([type,label,row,col])=>({
  id:`streets:${type}`, type, label, size:1, portal:threshold(type),
  draw:type in food ? checkoutStand(type as keyof typeof food) : builders[type],
  atlas:{sheet:type.startsWith('food_')?'food':type.startsWith('kiosk_')?'shops':'furniture',row,col},
}));
