import './test-service';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { BUILD_GROUPS } from '@/components/game/buildCatalog';
import { selectSpriteSource } from '@/components/game/buildingSprite';
import { DECOR_BY_TYPE } from '@/games/isocity/types/decorations';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { isStation } from '@/components/game/roam/assetPacks/streets/residents';
import { designs, packId, type StreetDesign } from '@/components/game/roam/assetPacks/streets';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createAssetLibrary, portalPosition } from '@/components/game/roam/realisticAssets';

const expected=new Set(BUILD_GROUPS.flatMap(g=>g.sections)
  .filter(s=>s.key==='decor_street'||s.key==='decor_vendor').flatMap(s=>s.tools));
assert.equal(packId,'streets');
assert.equal(expected.size,66);
assert.equal(designs.length,expected.size);
assert.deepEqual(new Set(designs.map(d=>d.type)),expected);
assert.equal(new Set(designs.map(d=>d.id)).size,expected.size);
const issues:string[]=[];
const test=(ok:boolean,msg:string)=>{if(!ok) issues.push(msg);};
const lib=createAssetLibrary();
const materials=new Set<THREE.Material>();
const names=new Set<string>();
const faceMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const a=new THREE.Vector3(), b=a.clone(), c=a.clone();
const table:string[]=[];
const counts={near:[] as number[],far:[] as number[]};
const fans=[0,Math.PI/2,Math.PI,3*Math.PI/2];
let combos=0,rays=0,bytes=0,portals=0;

// Broad phase only. Flood from the ground across the bounds of the indexed
// triangle fans. The tolerance includes enamel, fine joints and metal inlays.
function checkSupport(g:THREE.BufferGeometry,name:string) {
  const pos=g.getAttribute('position'),index=g.index!.array;
  const boxes:THREE.Box3[]=[];
  let last=-1;
  for(let i=0;i<index.length;i+=3) {
    const x=index[i],y=index[i+1],z=index[i+2];
    if(Math.min(x,y,z)>last) boxes.push(new THREE.Box3());
    for(const j of [x,y,z]) boxes[boxes.length-1].expandByPoint(a.fromBufferAttribute(pos,j));
    last=Math.max(last,x,y,z);
  }
  const tolerance=.013/20;
  const joined=boxes.filter(part=>part.min.y<=tolerance);
  let loose=boxes.filter(part=>part.min.y>tolerance);
  for(let i=0;i<joined.length&&loose.length;i++) {
    const box=joined[i].expandByScalar(tolerance);
    loose=loose.filter(other=>{
      if(!box.intersectsBox(other)) return true;
      joined.push(other);
      return false;
    });
  }
  test(!loose.length,name+' 独立分量 '+loose.length);
}

function inspect(g:THREE.BufferGeometry,name:string) {
  const pos=g.getAttribute('position'),index=g.index!;
  assert(index.count>0 && index.count%3===0,name);
  assert(pos.count<65536 && index.array instanceof Uint16Array,name);
  for(const key of ['position','normal','surface','color']) {
    const attr=g.getAttribute(key);
    assert.equal(attr.count,pos.count,name);
    assert(attr.array.every(Number.isFinite),name);
  }
  for(let n=0;n<index.count;n+=3){
    const i=index.getX(n),j=index.getX(n+1),l=index.getX(n+2);
    assert(i<pos.count&&j<pos.count&&l<pos.count,name);
    a.fromBufferAttribute(pos,i);
    b.fromBufferAttribute(pos,j).sub(a);
    c.fromBufferAttribute(pos,l).sub(a);
    assert(b.cross(c).lengthSq()>1e-23,name+' degenerate '+n);
  }
  const {min,max}=g.boundingBox!;
  test(Math.abs(min.y)<.00015,name+' 地面 '+(min.y*20).toFixed(4));
  test(max.y>.015&&max.y<.46,name+' 高度 '+max.y*20);
  for(const yaw of fans){
    const box=g.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(yaw));
    test(Math.max(Math.abs(box.min.x),Math.abs(box.min.z),box.max.x,box.max.z)<.5,name+' 超出占地');
  }
  return index.count/3;
}

function checkPortal(d:StreetDesign,g:THREE.BufferGeometry,mirrored:boolean,open:boolean) {
  if(!d.portal) return;
  const {u,v,width,height,lift}=d.portal;
  assert(width>.039&&height>.096&&lift<.015);
  const x=mirrored?-u:u;
  const mesh=new THREE.Mesh(g,faceMaterial);
  const ray=new THREE.Raycaster();
  ray.far=.032;
  const pass=open||['stone_arch','kiosk_arcade','kiosk_vr'].includes(d.type);
  const offsets=pass?[-.46,-.25,0,.25,.46]:[.25];
  for(const t of offsets) for(const h of [.042,.49,.79,.971]){
    ray.set(new THREE.Vector3(x+t*width,lift+h*height,v+.016),new THREE.Vector3(0,0,-1));
    const clear=ray.intersectObject(mesh,false).length===0;
    test(clear===pass,d.type+' portal '+[mirrored,open,t,h].join('/'));
    rays++;
  }
}

for(const d of designs) {
  assert.equal(d.id,'streets:'+d.type);
  assert(!names.has(d.label),d.label);
  names.add(d.label);
  const def=DECOR_BY_TYPE[d.type];
  assert.equal(d.size,def.size);
  assert.equal(d.label,def.name);
  const result=selectSpriteSource(d.type,{type:d.type,level:1,abandoned:false,constructionProgress:100},1,1,getDefaultBuildingStylePack());
  assert.equal(result.variantType,'extra',d.id);
  assert.equal(result.extraSheetId,'decor-'+d.atlas.sheet);
  assert.deepEqual(result.variant,{row:d.atlas.row,col:d.atlas.col});
  const file=result.source.replace(/\.png$/,'.webp');
  assert(existsSync('public'+file),file);
  if(d.portal) portals++;
  let span='',lift='';
  for(const lod of ['near','far'] as const) {
    for(const open of [false,true]) {
      const normal=bake(d.draw,{lod,open});
      const mirror=bake(d.draw,{lod,open,mirrored:true});
      checkSupport(normal,d.id+' '+lod+' '+open);
      const n=inspect(normal,d.id+' '+lod);
      assert.equal(inspect(mirror,d.id+' '+lod),n);
      combos+=2;
      for(const flip of [true,false]) checkPortal(d,flip?mirror:normal,flip,open);
      const box=normal.boundingBox!,inv=mirror.boundingBox!;
      assert(Math.abs(box.max.x+inv.min.x)+Math.abs(box.min.x+inv.max.x)<.00001,d.id);
      if(!open){
        counts[lod].push(n);
        bytes+=normal.index!.array.byteLength+Object.values(normal.attributes).reduce((s,v)=>s+v.array.byteLength,0);
        const size=box.getSize(new THREE.Vector3()).multiplyScalar(20);
        if(lod==='near'){
          span=[size.x,size.z,size.y].map(v=>v.toFixed(2)).join(' × ');
          if(d.portal) lift=[d.portal.u,d.portal.v,d.portal.width,d.portal.height,d.portal.lift].map(v=>Number(v.toFixed(5))).join(' / ');
        }
      }
      normal.dispose();
      mirror.dispose();
    }
    // The current public library type requires a collection and portal even though
    // batch() only consumes id + draw. Adapt the metadata in this test only.
    const adapter={...d,group:'商铺' as const,interior:'outdoor' as const,portal:d.portal??{u:0,v:0,width:0,height:0,lift:0}};
    const batch=lib.batch(adapter,{lod},4);
    assert.equal(batch,lib.batch(adapter,{lod},4));
    const mesh=batch.place(fans.map((yaw,i)=>({x:i,z:i,base:0,yaw,powered:i%2===0})));
    assert.equal(mesh.count,4);
    assert.equal(mesh.geometry.index!.count/3,counts[lod].at(-1));
    assert.deepEqual(Array.from(mesh.geometry.getAttribute('electric').array),[1,0,1,0]);
    materials.add(mesh.material);
    for(const [i,yaw] of fans.entries()) {
      const m=new THREE.Matrix4();
      mesh.getMatrixAt(i,m);
      assert(a.set(0,0,1).transformDirection(m).distanceTo(b.set(Math.sin(yaw),0,Math.cos(yaw)))<1e-6);
      if(d.portal) for(const mirrored of [true,false]){
        const p=portalPosition(adapter,{x:i,z:i,base:0,yaw,powered:true},mirrored);
        a.set((mirrored?-1:1)*d.portal.u,d.portal.lift,d.portal.v).applyMatrix4(m);
        assert(a.distanceTo(b.set(p.x,p.lift,p.z))<1e-6,d.type);
      }
    }
  }
  const near=counts.near.at(-1)!,far=counts.far.at(-1)!;
  test(near>far,d.type+' 远景未减面');
  test(near<=5200&&far<=1200,d.type+' 超过预算 '+near+'/'+far);
  table.push('| '+[d.type,d.label,'已精建',isStation(d.type)?'已接入':'—',file.split('/').at(-1)+' '+d.atlas.row+','+d.atlas.col,span,near,far,lift||'—'].join(' | ')+' |');
}
assert.equal(materials.size,2);
lib.dispose();
faceMaterial.dispose();
for(const [lod,v] of Object.entries(counts)) console.log(lod, 'min / mean / max / sum',Math.min(...v),Math.round(v.reduce((a,b)=>a+b)/v.length),Math.max(...v),v.reduce((a,b)=>a+b));
console.log({designs:designs.length,combos,portals,rays,bytes,materials:materials.size});
if(issues.length) console.log([...new Set(issues)].slice(-25));
assert.equal(issues.length,0);
writeFileSync('scripts/isocity-packs/streets/coverage.md',[
  '# 商业摊位与街道家具覆盖对照','',
  '从 buildCatalog 的 decor_street、decor_vendor 两组去重，对照默认风格 selectSpriteSource 和实际烘焙结果。居民柜台列仅标记本组新增的排队、交付和岗位动作，横线表示沿用游戏原有行为。','',
  '已精建指有对应图集外形、功能构件、近景细节和独立远景分支。复用指直接采用既有整款模型。共用车架、商品或建筑结构仍逐款核对。','',
  '原图均在 `public/assets/city/`，行列从 0 开始。包围盒为近景、关门、未镜像时的模型单位，含外挑件。入口单位为格。','',
  '| 类型 | 名称 | 状态 | 居民柜台 | 图集 行,列 | 宽 × 深 × 高 | 近景三角 | 远景三角 | u / v / 宽 / 高 / 抬升 |',
  '|---|---|---|---|---|---|---:|---:|---|',...table,'',
].join('\n'));
