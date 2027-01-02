import assert from 'node:assert/strict';
import { BUILDING_STATS, type BuildingType } from '@/games/isocity/types/buildings';

import { BUILDING_STYLE_IDS } from '@/lib/renderConfig';
import { BUILD_TOOLS } from '@/components/game/buildCatalog';
import { isRoadType } from '@/lib/roadTypes';
import { getBuildingSize } from '@/lib/simulation';
import { type Building, type Tile } from '@/types/game';
import { shellKind } from '@/components/game/roam/detailBuildings';
import { createDetailGeometry, type DetailKind } from '@/components/game/roam/detailGeometry';
import { deckModel, modelFor, type Model } from '@/components/game/roam/modelRegistry';
import { designs as homes, type Portal } from '@/components/game/roam/realisticAssets/catalogue';
import { designs as local } from '@/components/game/roam/neighborhoodModels';
import { designs as towers } from '@/components/game/roam/assetPacks/skyline';
import { designs as play } from '@/components/game/roam/assetPacks/recreation';
import { designs as shops } from '@/components/game/roam/assetPacks/streets';
import { designs as transit, spanningStations } from '@/components/game/roam/assetPacks/transport';
import { designs as plants, variants } from '@/components/game/roam/assetPacks/industrial';
import { designs as garden } from '@/components/game/roam/gardenModels';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
const types=(Object.keys(BUILDING_STATS) as BuildingType[]).filter(t=>!isRoadType(t) &&
  !['empty','grass','water','bridge','rail','tree'].includes(t) && !t.startsWith('tree_'));
const styles=BUILDING_STYLE_IDS;
const samples=new Map<string,{b:Building;x:number;z:number}>();
const reached=new Set<string>();
const tools=new Set<string>(BUILD_TOOLS);
const special:Record<DetailKind,string>={cottage:'独栋小宅',villa:'泳池别墅',shop:'书店',bistro:'街角餐厅',tower:'金融塔'};
const shells=new Map<string,{kind:DetailKind;type:string;size:number;label:string;id:string}>();
for(const type of types) {
  const size=getBuildingSize(type);
  for(let i=0;i<styles.length+160;i++){
    const b={type,level:i%5+1,constructionProgress:100,style:styles[i]} as Building;
    const z=7+Math.floor(i/5);
    const k=shellKind(b,i,z);
    if(k) {
      const id='shell:'+k+':'+type;
      shells.set(id,{kind:k,id,type,size:size.width,label:special[k]});
      samples.set(id,{b,x:i,z});
      reached.add(id);
      continue;
    }
    const model=modelFor(b,i,z);
    assert.ok(model&&model.type===type&&model.size===size.width,type);
    samples.set(model.id,{b,x:i,z});
    reached.add(model.id);
  }
}
type Item = {group:string;id:string;type:string;size:number;label:string;portal?:Portal;draw?:Model['draw'];kind?:DetailKind};
const all:Item[]=[];
for(const [group,pack] of [
  ['街区',local],['地标',towers],['文体',play],['街景',shops],['交通',transit],
  ['工农',plants],['工农',variants],['住宅商服',homes],['园林',garden],['专用外壳',[...shells.values()]],
] as const) for(const d of pack) all.push({...d,group});
for(const [key,draw] of Object.entries(spanningStations)){
  const model=transit.find(d=>d.type===key)!;
  all.push({...model,group:'交通',id:model.id+':span',draw});
}
for(const railGrade of ['high_speed','normal']) for(const type of ['road','grass']) {
  const tile={elevated:{type:'station',railGrade},building:{type}} as Tile;
  reached.add(deckModel(tile)!.design.id);
}
assert.equal(all.length,new Set(all.map(d=>d.id)).size);
const precision=(n:number)=>Math.round(n*100)/100;
function geometry(d:Item,far:boolean,open:boolean,mirrored=false) {
  const mesh=d.kind?createDetailGeometry(d.kind,open,mirrored):bake(d.draw!,{lod:far?'far':'near',open,mirrored});
  mesh.computeBoundingBox();
  for(const attr of Object.values(mesh.attributes)) assert.ok(attr.array.every(Number.isFinite),d.id);
  if(mesh.index) assert.ok(mesh.index.count%3===0 && mesh.index.array.every(i=>i<mesh.attributes.position.count),d.id);
  assert.ok(mesh.attributes.position.count>0,d.id);
  return mesh;
}
export { types, styles, reached, tools, all, geometry, precision, samples, type Item };
