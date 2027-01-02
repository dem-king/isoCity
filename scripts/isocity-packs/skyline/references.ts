import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { getBuildingSize } from '@/lib/simulation';
import { selectSpriteSource, calculateSpriteCoords } from '@/components/game/buildingSprite';
import { BUILD_GROUPS } from '@/components/game/buildCatalog';
import { expected } from './expected';
import assert from 'node:assert/strict';

const pack = getDefaultBuildingStylePack();
export function sources() {
  const catalogue = BUILD_GROUPS.find(g => g.key === 'buildings')!.tools;
  return expected.map(type => {
    assert.ok(catalogue.includes(type),type);
    const size = getBuildingSize(type);
    // Prefer the office courtyard and vaulted mall over the generic commercial tile.
    const x = type === 'office_low' ? 1 : type === 'mall' ? 11 : 0;
    const src = selectSpriteSource(type, {type,level:1,constructionProgress:100,abandoned:false},x,0,pack);
    const n = pack.spriteOrder.indexOf(pack.buildingToSprite[type]);
    const row = src.variant?.row ?? Math.floor(n/pack.cols), col = src.variant?.col ?? n%pack.cols;
    const sheet = src.extraSheetId ?? src.variantType;
    return { type, size, src, sheet, row, col, x };
  });
}
export async function originals() {
  sharp.concurrency(1);
  const items = [];
  for (const [i, {type,src,sheet,row,col}] of sources().entries()) {
    const file = 'public'+src.source.replace(/\.png$/,'.webp');
    const im = sharp(file);
    const {width:w,height:h} = await im.metadata();
    const rect = calculateSpriteCoords(type,src,w!,h!,pack)!;
    const left = Math.round(rect.sx), top = Math.round(rect.sy);
    const width = Math.min(w!-left,Math.round(rect.sw)), height = Math.min(h!-top,Math.round(rect.sh));
    const pixels = await im.extract({left,top,width,height}).ensureAlpha().raw().toBuffer();
    for(let j=0;j<pixels.length;j+=4)
      if ((255-pixels[j])**2 + pixels[j+1]**2 + pixels[j+2]**2 < 155**2) pixels[j+3] = 0;
    const base = sharp(pixels,{raw:{width,height,channels:4}}).trim({threshold:8});
    const input = await base.resize(240,232,{fit:'contain',background:'#e7ecee'}).png().toBuffer();
    const x = (i%5)*240, y = Math.floor(i/5)*260;
    items.push({input, left:x,top:y});
    const label = `<svg width="240" height="28"><text x="5" y="18" font-family="Helvetica" font-size="13">${type}  ${sheet.replace('landmark-','')} ${row},${col}</text></svg>`;
    items.push({input:Buffer.from(label),left:x,top:y+232});
  }
  writeFileSync('public/assets/isocity-packs/skyline/originals.webp',await sharp({
    create:{width:1200,height:260*Math.ceil(expected.length/5),channels:3,background:'#f7f9fa'}
  }).composite(items).webp({quality:90}).toBuffer());
}
