import type { Building } from '@/types/game';
import type { SpriteSourceResult } from '@/components/game/buildingSprite';
import { type Entry, entry, floor, pad, pi } from './common';
import { workshops, processPlants, densePlants } from './industry';
import { signatureFarms, farmWorks } from './farm';
import { utilities, waterLevels } from './utilities';
import { crops } from './crops';
import { ranch } from './ranch';
import { tractor, truck } from './equipment';

export const packId = 'industrial';
export type { Entry as IndustrialDesign } from './common';

// Keep the type-level inventory unique. Position and level variants have separate IDs.
export const designs:readonly Entry[] = [
  ...workshops,...processPlants,...signatureFarms,...crops,...ranch,...farmWorks,...utilities,
];
// Ten extra-sheet cells are also chosen procedurally for low-density factories.
// Retain the actual save type and source ID, while sharing the canonical builder.
function farmVariant(d:Entry, row:number, col:number, label=d.label):Entry{
  return {...d,id:`industrial:factory_small:farm${row}${col}`,type:'factory_small',label,
    atlas:{sheet:'farm',row,col,kind:'farm'},reuseOf:d.id,grade:'复用',feature:'复用 '+d.id};
}
const farms = [...crops,...ranch].filter(d=>d.atlas.row<2)
  .map(d=>farmVariant(d,d.atlas.row,d.atlas.col));
const equipment = ['红色拖拉机','联合收割机','农用翻斗车'].map((label,i)=>
  entry('factory_small',label,1,'farm',50+i,'小工厂位置变体 · '+label,k=>{
    pad(k,1,i===2?0x8c9250:0x9d7847,'grass');
    if(i===2) truck(k,0,0,0xae4a31,'tipper',-.32);
    else {
      for(let j=0;j<12;j++) k.box(j*1.52-8.36,floor+.015,0,.46,.032,18.3,0x765030,'grass');
      tractor(k,0,0,pi*.13,i===1);
    }
  },undefined,'基础',':farm5'+i));
export const variants: readonly Entry[] = [
  ...densePlants,...waterLevels,...farms,...equipment,
  farmVariant(waterLevels[0],5,3,'农用水塔'),
  farmVariant(ranch.find(d=>d.type==='tractor_shed')!,5,4,'农机棚'),
];

const key=(type:string,kind:string,row?:number,col?:number)=>
  kind==='normal'?type:[type,kind,row,col].join('/');
const byCell=new Map([...designs,...variants].map(d=>[key(d.type,d.atlas.kind,d.atlas.row,d.atlas.col),d]));

/** Supply the exact base-pack result before any camera rotation. */
export function matchIndustrial(b:Pick<Building,'type'|'style'|'abandoned'|'constructionProgress'>,src:SpriteSourceResult){
  if(b.abandoned || (b.constructionProgress??100)<100 || (b.style && b.style!=='sprites4')) return;
  return byCell.get(key(b.type,src.variantType,src.variant?.row,src.variant?.col));
}

/** Compatibility adapter for the shared library's required group, interior and portal.
 * Never use the zero-size placeholder as an access point. The pack itself omits such portals.
 */
export function asLibraryDesign(d:Entry){
  return {
    ...d, id:d.reuseOf??d.id, group:'公共' as const,
    interior:d.portal?'custom' as const:'outdoor' as const,
    portal:d.portal??{u:0,v:0,width:0,height:0,lift:0},
  };
}
