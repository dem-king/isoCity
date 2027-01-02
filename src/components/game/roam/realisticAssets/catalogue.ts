import { parcels } from '@/games/isocity/types/sports';
import { campus as expandCampus } from '../campus';
import { publicPlans } from '../../cityLife/civicPlans';
import type { Building, BuildingType } from '@/types/game';
import type { SpriteSourceResult } from '../../buildingSprite';
import { houses } from './houses';
import { utility } from './utility';
import { villas } from './villas';
import { retail } from './retail';
import { civic } from './civic';
import { residences } from './residences';
import type { Builder } from './geometry';

export type Collection = '庄园' | '商铺' | '住宅' | '公共';
export type Portal = { u: number; v: number; width: number; height: number; lift: number };
export interface Design {
  id: string;
  type: BuildingType;
  label: string;
  group: Collection;
  size: number;
  portal: Portal;
  interior: 'standard' | 'custom' | 'outdoor';
  draw: Builder;
}

const catalogue: Design[] = [];
function add(group: Collection, builders: Record<string,Builder>, id: string, type: BuildingType,
             label: string, size: number, x: number, z: number) {
  let draw=builders[id];
  if(type==='school'||type==='university') {size=parcels[type];draw=expandCampus(type,draw);}
  if (!draw) throw new Error('Unregistered design '+id);
  const service=group==='公共';
  const interior = id==='shop:0:2' ? 'outdoor' : service || ['shop:0:0','shop:3:4'].includes(id) ? 'custom' : 'standard';
  const house=builders===houses;
  catalogue.push({id,type,label,group,size,draw,interior,portal:{u:x/20,v:z/20,lift:.014,
    width:house ? .09 : service ? .12 : .125, height:house ? .111 : service ? .168 : .145}});
}

const villaLabels: Record<string,string> = {
  'mansion:0:3':'红砖乔治庄园', 'mansion:0:2':'天台泳池别墅', 'mansion:0:0':'灰瓦廊庐',
  'mansion:1:0':'红砖门廊宅', 'mansion:1:1':'双露台泳池宅', 'mansion:1:4':'红砖列柱府邸',
  'mansion:2:0':'双阁回廊府邸', 'mansion:2:1':'双池空港宅', 'mansion:2:3':'白墙百叶宅',
  'mansion:3:0':'褐瓦石门庄园', 'mansion:3:1':'玻璃中庭别墅', 'mansion:3:2':'红砖弧庭庄园', 'mansion:3:3':'棕榈车院',
  'mansion:4:0':'双烟囱花园宅', 'mansion:4:1':'地中海拱廊庄园', 'mansion:4:3':'日光泳池宅',
  'mansion:5:1':'十字脊列柱庄园', 'mansion:5:2':'天窗列柱府邸', 'mansion:5:4':'尖顶花园古堡',
  'mansion:0:4':'白石柱廊庄园', 'mansion:1:2':'绿顶空庭', 'mansion:1:3':'托斯卡纳泳院',
  'mansion:4:4':'双塔圆堡', 'mansion:4:2':'悬挑花园宅', 'normal:mansion':'环庭泳池庄园',
  'mansion:2:2':'石拱喷泉庭院', 'mansion:2:4':'四角尖塔古堡', 'mansion:3:4':'法式折顶府邸',
  'mansion:5:0':'阶檐红砖宅', 'mansion:5:3':'双翼山墙庄园',
};
for (const [id,label] of Object.entries(villaLabels)) add('庄园',villas,id,'mansion',label,2,0,8.5);

const shopLabels: Record<string,string> = {
  'shop:0:3':'屋顶菜园市集', 'shop:0:4':'玉米饼小馆', 'shop:1:3':'石窑面包坊', 'shop:1:2':'蓝光数码店',
  'shop:4:1':'玻璃花房', 'shop:4:3':'金饰店', 'shop:5:2':'黑胶唱片行', 'shop:1:4':'集装箱餐吧',
  'shop:1:1':'拱额花店', 'shop:4:2':'红砖汽配铺', 'shop:4:4':'茅草海滩店', 'shop:3:0':'双檐茶楼',
  'shop:0:0':'玻璃数码展厅', 'shop:3:4':'清水混凝土展馆', 'shop:0:2':'涂鸦滑板场',
  'shop:3:1':'蓝窗白屋', 'shop:3:2':'雪屋滑雪店', 'shop:4:0':'壁画服饰铺', 'shop:5:0':'霓虹街角吧',
  'normal:shop_small':'糖果屋', 'normal:shop_medium':'红砖百货店',
};
for(const [id,label] of Object.entries(shopLabels)) {
  const medium=id==='normal:shop_medium' || /^shop:([45]:|3:[24])/.test(id);
  add('商铺',retail,id,medium?'shop_medium':'shop_small',label,1,0,6);
}

const homeLabels: Record<string,string> = {
  'dense:0:1':'垂直森林公寓', 'dense:0:2':'弧顶木廊公寓', 'dense:0:3':'空桥庭院',
  'modern:0:0':'银翼露台塔', 'modern:0:1':'环带玻璃塔', 'normal:apartment_high':'海港高层住宅',
  'extra:brick_apartments':'红砖公寓', 'extra:color_block_homes':'彩色街坊',
};
for(const [id,label] of Object.entries(homeLabels)) {
  const type=id.startsWith('extra:') ? id.slice(6) as BuildingType : 'apartment_high';
  add('住宅',residences,id,type,label,2,0,8.5);
}

add('住宅',houses,'extra:solar_house','solar_house','光伏小宅',1,0,5);
add('住宅',houses,'extra:slate_cottage','slate_cottage','青瓦木屋',1,0,5);
add('住宅',houses,'extra:terrace_villa','terrace_villa','露台别墅',2,0,8.5);
add('住宅',houses,'normal:house_medium','house_medium','双层花园宅',1,0,5);

const facilities={...civic,...utility};
for (const plan of publicPlans) add('公共',facilities,...plan);
export const designs: readonly Design[] = catalogue;
export const modelMap: ReadonlyMap<string,Design> = new Map(designs.map(d=>[d.id,d]));

export type Candidate = Pick<Building,'type'|'level'|'style'|'constructionProgress'|'abandoned'>;

/** Call with the actual base-pack result of selectSpriteSource, before view rotation. */
export function matchSprite(b: Candidate, result: SpriteSourceResult): Design | undefined {
  if (b.abandoned || (b.constructionProgress ?? 100)<100 || (b.style && b.style!=='sprites4')) return;
  const {variantType:kind,variant:v}=result;
  const file=result.source.replace(/\.webp$/,'.png');
  const expected:Partial<Record<typeof kind,string>>={
    normal:'sprites_red_water_new',dense:'sprites_red_water_new_dense',modern:'sprites_red_water_new_modern',
    shop:'sprites_red_water_new_shops',mansion:'mansion_alternates',services:'sprites_red_water_new_services',
    extra:b.type==='slate_cottage'?'sprites_red_water_new_shops':b.type==='color_block_homes'?'sprites_red_water_new_dense':'sprites_red_water1',
  };
  if(!expected[kind] || file!=='/assets/'+expected[kind]+'.png') return;
  const id=kind==='normal' || kind==='extra' ? kind+':'+b.type : v && [kind,v.row,v.col].join(':');
  // The base atlas deliberately assigns apartment_low and apartment_high the same cell.
  if(id==='normal:apartment_low') return modelMap.get('normal:apartment_high');
  const model=id && modelMap.get(id);
  return model && model.type===b.type ? model : undefined;
}
