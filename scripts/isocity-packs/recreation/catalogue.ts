import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { BUILD_TOOLS } from '@/components/game/buildCatalog';
import { selectSpriteSource } from '@/components/game/buildingSprite';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { getBuildingSize } from '@/lib/simulation';
import { TOOL_INFO, type BuildingType, type Building, type Tool } from '@/types/game';

const pack=getDefaultBuildingStylePack();
const scope=readFileSync('scripts/isocity-packs/recreation/scope.txt','utf8').trim().split(/\r?\n/);
export const records=scope.map(line=>{
  const [key,label]=line.split(' '),type=key as Tool & BuildingType;
  assert.ok(BUILD_TOOLS.includes(type),type);
  const {width:size,height}=getBuildingSize(type);
  assert.equal(height,size,type);
  assert.equal(TOOL_INFO[type].size??1,size,type);
  const src=selectSpriteSource(type,{type,level:1,constructionProgress:100} as Building,2,2,pack);
  const idx=pack.spriteOrder.indexOf(pack.buildingToSprite[type]);
  const {row,col}=src.variant??{row:Math.floor(idx/pack.cols),col:idx%pack.cols};
  const sheet=src.extraSheetId??src.variantType;
  const file=src.source.replace(/\.png$/,'.webp');
  assert.ok(existsSync('public'+file) && row>=0 && col>=0,type);
  return {type,label,size,sheet,row,col,file};
});
assert.equal(new Set(records.map(r=>r.type)).size,67);
if(process.argv[2]==='--print') console.table(records);
