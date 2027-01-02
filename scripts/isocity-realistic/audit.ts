import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import sharp from 'sharp';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { createInitialGameState, getBuildingSize } from '@/lib/simulation';
import { BUILDING_STATS } from '@/games/isocity/types/buildings';
import { calculateSpriteCoords, hasBuildingSprite, selectSpriteSource } from '@/components/game/buildingSprite';
import { buildingEntrance } from '@/components/game/entrances';
import { createBuildings } from '@/components/game/roam/buildings';
import { disposeGroup } from '@/components/game/roam/cityLayers';
import { detailKind } from '@/components/game/roam/detailBuildings';
import { designs, createAssetLibrary, createRealisticGeometry, matchSprite, modelMap, portalPosition } from '@/components/game/roam/realisticAssets';
import type { BuildingType } from '@/types/game';

const pack=getDefaultBuildingStylePack();
const grid=createInitialGameState(48,'素材校验','plain',41).grid;
const empty={...grid[0][0].building,constructionProgress:100,abandoned:false,level:1};
for(const row of grid) for(const t of row) {
  t.building={...empty,type:'grass'};
  t.terrainWater=false;
  t.heightLevel=0;
}
const entries=new Map<string, {type:BuildingType;level:number;x:number;z:number;sheet:string;row:number;col:number;kind:string;current:string;proxyParts:number;id?:string;label?:string}>();
const samples=new Map<string,ReturnType<typeof selectSpriteSource>>();
const paths=new Set<string>();
const abs=(url:string)=>'public'+url;
const output='public/assets/isocity-realistic';
const errors:string[]=[];
for (const type of Object.keys(BUILDING_STATS) as BuildingType[]) {
  if(!hasBuildingSprite(type,pack)) continue;
  const levels=pack.servicesVariants?.[type]?.length ?? pack.infrastructureVariants?.[type]?.length ?? 1;
  const choices=Math.max(pack.stationsVariants?.[type]?.length??0,pack.shopsVariants?.[type]?.length??0,
    pack.mansionsVariants?.[type]?.length??0,pack.farmsVariants?.[type]?.length??0,
    (pack.denseVariants?.[type]?.length??0)+(pack.modernVariants?.[type]?.length??0))+1;
  for(let level=1;level<=levels;level++) for(let x=2;x<2+choices;x++) for(let z=2;z<2+choices;z++){
    const b={...empty,type,level};
    const src=selectSpriteSource(type,b,x,z,pack);
    const n=pack.spriteOrder.indexOf(pack.buildingToSprite[type]);
    const row=src.variant?.row??Math.floor(n/pack.cols), col=src.variant?.col??n%pack.cols;
    if(row<0 || col<0) continue;
    const sheet=existsSync(abs(src.source.replace(/\.png$/,'.webp')))?src.source.replace(/\.png$/,'.webp'):src.source;
    const key=[type,sheet,row,col].join('/');
    if(entries.has(key)) continue;
    const current=detailKind(b,x,z);
    const d=matchSprite(b,src);
    if(current) assert.ok(!d,'已存在专模 '+key);
    if(d){
      assert.equal(matchSprite(b,{...src,source:'/assets/other.png'}),undefined);
      assert.deepEqual(getBuildingSize(type),{width:d.size,height:d.size});
      if(type!=='apartment_low') {
        assert.equal(samples.has(d.id),false);
        samples.set(d.id,src);
      } else assert.equal(d.id,'normal:apartment_high');
      for(const props of [{style:'sprites4-china'},{abandoned:true},{constructionProgress:99}])
        assert.equal(matchSprite({...b,...props},src),undefined);
      if(d.group!=='公共') {
        const map=grid.map(r=>r.slice());
        map[z][x]={...map[z][x],building:b};
        map[z+d.size][x]={...map[z+d.size][x],building:{...empty,type:'road'}};
        const e=buildingEntrance(map,x,z)!;
        assert.ok(e,d.id);
        assert.equal(e.u,d.portal.u);
        assert.equal(e.v,d.portal.v);
        assert.deepEqual(portalPosition(d,{x:e.cx,z:e.cz,base:e.base,yaw:e.yaw,powered:true},e.mirror===-1),e.threshold);
      }
    }
    const city=grid.map(r=>r.slice());
    city[z][x]={...city[z][x],building:b};
    const lot=getBuildingSize(type);
    city[z+lot.height][x]={...city[z+lot.height][x],building:{...empty,type:'road'}};
    const proxy=createBuildings(city,0,{x,y:z,size:1});
    let proxyParts=0;
    proxy.traverse(o=>{ if(o instanceof THREE.InstancedMesh) proxyParts+=o.count; });
    disposeGroup(proxy);
    paths.add(sheet);
    entries.set(key,{type,level,x,z,sheet,row,col,kind:src.variantType,current:current??(proxyParts?'proxy':'unmapped'),proxyParts,id:d?.id,label:d?.label});
  }
}
assert.equal(designs.length,modelMap.size);
assert.equal(samples.size,designs.length,'某个模型没有命中实际图集');
const original: Record<string,string>={};
async function crop(id:string) {
  const d=modelMap.get(id)!;
  const src=samples.get(id)!;
  const file=abs(src.source).replace(/\.png$/,'.webp');
  const im=sharp(file);
  const {width:w,height:h}=await im.metadata();
  const r=calculateSpriteCoords(d.type,src,w!,h!,pack)!;
  const left=Math.round(r.sx),top=Math.round(r.sy);
  const width=Math.min(w!-left,Math.round(r.sw)),height=Math.min(h!-top,Math.round(r.sh));
  const pixels=await im.extract({left,top,width,height}).ensureAlpha().raw().toBuffer();
  for(let i=0;i<pixels.length;i+=4) {
    const dist=(255-pixels[i])**2+pixels[i+1]**2+pixels[i+2]**2;
    if(dist<=(src.variantType==='mansion'?100:133)**2) pixels[i+3]=0;
  }
  // Remove isolated neighbouring roof / smoke fragments at a cell edge. No source sheet is written.
  const seen=new Uint8Array(width*height);
  const stack:number[]=[];
  for(let i=0;i<seen.length;i++) {
    if(seen[i] || !pixels[4*i+3]) continue;
    stack.length=0;
    seen[i]=1;
    stack.push(i);
    for(let n=0;n<stack.length;n++) {
      const j=stack[n],a=j%width;
      for(const l of [j-width,j+width,a?j-1:-1,a<width-1?j+1:-1]) {
        if(l>=0 && l<seen.length && !seen[l] && pixels[4*l+3]) {
          seen[l]=1;
          stack.push(l);
        }
      }
    }
    if(stack.length<width*height*.007 && stack.some(j=>j<4*width || j>(height-4)*width || j%width<4 || j%width>width-4))
      for(const j of stack) pixels[4*j+3]=0;
  }
  // Despill only the one-pixel silhouette. Keep shop signage and tile colours intact.
  for(let i=0;i<width*height;i++) if(pixels[4*i+3] && [i-1,i+1,i+width,i-width].some(j=>!pixels[4*j+3])) {
    pixels[i*4]=Math.min(pixels[i*4],1.24*Math.max(pixels[4*i+1],pixels[4*i+2]));
  }
  const bytes=await sharp(pixels,{raw:{width,height,channels:4}}).trim({threshold:8}).resize({width:320,height:300,fit:'inside',withoutEnlargement:true}).webp({quality:91}).toBuffer();
  original[id]='data:image/webp;base64,'+bytes.toString('base64');
}

const basic=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const library=createAssetLibrary();
const metrics: Array<Record<string,string|number>>=[];
let checks=0;
async function audit() {
  for(const d of designs) {
    const stat: Record<string,string|number>={id:d.id,name:d.label,type:d.type,group:d.group,size:d.size};
    for (const lod of ['near','far'] as const) for(const open of [false,true]) for(const mirrored of [false,true]){
      const g=createRealisticGeometry(d,{lod,open,mirrored});
      const box=g.boundingBox!,half=d.size/2;
      for(const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite),d.id+' contains nonfinite geometry');
      if(box.min.x<-half || box.max.x>half || box.min.z<-half || box.max.z>(d.type==='mansion'||d.type==='terrace_villa'?.75:half))
        errors.push(d.id+' bounds '+JSON.stringify(box));
      if(!open&&!mirrored) {
        stat[lod]=g.index!.count/3;
        stat[lod+'Bytes']=Object.values(g.attributes).reduce((sum,a)=>a.array.byteLength+sum,g.index!.array.byteLength);
        stat[lod+'Height']=Number(box.max.y.toFixed(3));
      }
      const mesh=new THREE.Mesh(g,basic);
      const {u,v}=d.portal;
      let failed=false;
      for (const dx of [-.045,0,.045]) for(const y of [.034,.076,.114,.145]){
        const ray=new THREE.Raycaster(new THREE.Vector3((mirrored?-u:u)+dx,y,half+.01),new THREE.Vector3(0,0,-1),0,half+.01-v+.16);
        const hit=ray.intersectObject(mesh)[0];
        if(Boolean(hit)===open && !failed) {
          errors.push([d.id,lod,open?'blocked':'hole',mirrored,dx,y,hit?.point.z].join(' '));
          failed=true;
        }
        checks++;
      }
      g.dispose();
    }
    if(Number(stat.far)>=Number(stat.near)) errors.push(d.id+' LOD');
    const batch=library.batch(d,{},5);
    assert.equal(batch,library.batch(d,{},5));
    const sites=Array.from({length:5},(_,i)=>({x:i*3,z:4,base:.24,yaw:i*Math.PI/2,powered:i%2===0}));
    const mesh=batch.place(sites);
    assert.equal(mesh.count,5);
    const transform=new THREE.Matrix4();
    for(let i=0;i<sites.length;i++) {
      mesh.getMatrixAt(i,transform);
      assert.ok(transform.determinant()>0);
      assert.equal(mesh.geometry.getAttribute('electric').getX(i),Number(sites[i].powered));
      const p=portalPosition(d,sites[i]);
      const local=new THREE.Vector3(d.portal.u,d.portal.lift,d.portal.v).applyMatrix4(transform);
      assert.ok(local.distanceTo(new THREE.Vector3(p.x,p.lift,p.z))<1e-5);
    }
    batch.place([]);
    assert.equal(mesh.visible,false);
    metrics.push(stat);
    await crop(d.id);
  }
  library.dispose();
  basic.dispose();
  const sorted=[...entries.values()].sort((a,b)=>a.type.localeCompare(b.type)||a.sheet.localeCompare(b.sheet)||a.row-b.row||a.col-b.col);
  console.table(metrics.map(({id,near,far,nearHeight})=>({id,near,far,nearHeight})));
  console.log(designs.length+' designs, '+checks+' door rays, '+sorted.length+' sprite mappings, '+paths.size+' sheets');
  if(errors.length) throw Error([...new Set(errors)].join('\n'));
  const save=(file:string,obj:unknown)=>writeFileSync(output+'/'+file,JSON.stringify(obj,null,2)+'\n');
  save('coverage.json',sorted);
  save('costs.json',metrics);
  writeFileSync(output+'/references.js','window.ISOCITY_REFERENCES='+JSON.stringify(original)+';\n');
}
audit().catch(e=>{ console.error(e); process.exitCode=1; });
