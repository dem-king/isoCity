import * as T from 'three';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { designs,variants,packId,matchIndustrial,asLibraryDesign } from '@/components/game/roam/assetPacks/industrial';
import { bayFor, isDispatchSite } from '@/components/game/roam/assetPacks/industrial/bay';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { createAssetLibrary, portalPosition, type Design } from '@/components/game/roam/realisticAssets';
import { getDefaultBuildingStylePack } from '@/lib/renderConfig';
import { calculateSpriteCoords, selectSpriteSource } from '@/components/game/buildingSprite';
import { getBuildingSize } from '@/lib/simulation';
import { BUILD_GROUPS,BUILD_TOOLS } from '@/components/game/buildCatalog';

const dir='public/assets/isocity-packs/industrial/';
const pack=getDefaultBuildingStylePack();
const expected= new Set(BUILD_GROUPS.flatMap(g=>g.sections)
  .filter(s=>['industrial','agriculture','utilities'].includes(s.key)).flatMap(s=>s.tools)
  .filter(t=>t!=='power_plant'));
expected.add('waste_transfer_station');
const problems:string[]=[];
const all=[...designs,...variants];
assert.equal(new Set(all.map(d=>d.id)).size,all.length);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const library=createAssetLibrary();
const v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
const stats=[];
const batches=new Set<T.InstancedMesh>();
const samples=new Set<string>();
let checks=0,rayChecks=0;
for(const d of all){
  const check=(test:boolean,msg:string)=>{if(!test) problems.push(d.type+' '+msg);};
  assert.ok(d.id.startsWith(packId+':'));
  assert.ok(BUILD_TOOLS.some(t=>t===d.type));
  assert.deepEqual(getBuildingSize(d.type),{width:d.size,height:d.size});
  const {kind,sheet,row,col}=d.atlas;
  let path='',crop;
  for(let i=0;i<16;i++){
    const src=selectSpriteSource(d.type,{type:d.type,level:d.type==='water_tower'?col+1:1,constructionProgress:100,abandoned:false},16,i,pack);
    const n=pack.spriteOrder.indexOf(pack.buildingToSprite[d.type]);
    if(src.variantType===kind&&(src.variant?.row??Math.floor(n/5))===row&&(src.variant?.col??n%5)===col){
      const b={type:d.type,abandoned:false,constructionProgress:100};
      assert.equal(matchIndustrial(b,src),d);
      for(const props of [{style:'sprites4-china'},{abandoned:true},{constructionProgress:88}] as const)
        assert.equal(matchIndustrial({...b,...props},src),undefined);
      path=src.source.replace(/\.png$/,'.webp');
      const side=sheet==='infrastructure'?1024:2048;
      crop=calculateSpriteCoords(d.type,src,side,side,pack);
      samples.add([d.type,kind,row,col].join('/'));
      break;
    }
  }
  check(!!path && (sheet==='normal'||path.includes(sheet==='infrastructure'?'services-2':sheet)), 'sprite '+path);
  const tris={near:0,far:0},bytes={near:0,far:0};
  for(const lod of ['near','far'] as const) for(const open of [false,true]) {
    const normal=bake(d.draw,{lod,open});
    for(const mirrored of [false,true]){
      const g=mirrored?bake(d.draw,{lod,open,mirrored}):normal;
      const box=g.boundingBox!, half=d.size/2, tag=lod+' '+open;
      if(!mirrored) {
        check(box.min.x>=-half && box.max.x<=half && box.min.z>=-half && box.max.z<=half && box.min.y>=-.00001,
          tag+' bounds '+JSON.stringify(box));
        const count=g.index!.count/3;
        tris[lod]=Math.max(tris[lod],count);
        bytes[lod]=Math.max(bytes[lod],Object.values(g.attributes).reduce((sum,attr)=>sum+attr.array.byteLength,g.index!.array.byteLength));
      }
      for(const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite),d.id+' '+tag);
      const ix=g.index!, p=g.getAttribute('position');
      if (d.type === 'nuclear_plant') {
        // The site lawn alone can keep the overall minimum at zero even if
        // the supports float. Measure the actual foot vertices of each tower.
        const feet = [0, 0];
        for (let j = 0; j < p.count; j++) {
          const x = p.getX(j)*20, y = p.getY(j)*20, z = p.getZ(j)*20;
          if (y > 1 || Math.abs(Math.hypot(Math.abs(x)-78, z+99)-40) > 1) continue;
          feet[x < 0 ? 0 : 1]++;
          check(Math.abs(y - .135) < .00001, tag+' tower foot off slab');
        }
        check(feet.every(n => n > 0) && box.min.y === 0, tag+' missing tower supports or ground contact');
      }
      assert.ok(ix.count%3===0 && ix.count>0 && ix.array.every(i=>i<p.count));
      let bad=0;
      for(let j=0;j<ix.count;j+=3){
        v.fromBufferAttribute(p,ix.getX(j));
        a.fromBufferAttribute(p,ix.getX(j+1)).sub(v);
        b.fromBufferAttribute(p,ix.getX(j+2)).sub(v);
        if(a.cross(b).lengthSq()<1e-22) bad++;
      }
      check(!bad,tag+' degenerate '+bad);
      if(mirrored){
        const src=normal.attributes;
        for(let i=0;i<p.count;i++){
          assert.equal(p.getX(i)+src.position.getX(i),0);
          assert.equal(p.getY(i),src.position.getY(i));
          assert.equal(p.getZ(i),src.position.getZ(i));
          assert.ok(Math.abs(g.attributes.normal.getX(i)+src.normal.getX(i))<.01);
        }
      }
      if(d.portal){
        const mesh=new T.Mesh(g,mat);
        const {u,v:front,width,height,lift}=d.portal;
        for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
          mesh.rotation.y=yaw; mesh.updateMatrixWorld();
          for(const dx of [-.49,-.375,-.25,-.125,0,.125,.25,.375,.49]) for(const dy of [.045,.25,.58,.8,.98]) {
            const point=new T.Vector3((mirrored?-1:1)*(u+dx*width),lift+dy*height,half+.015).applyMatrix4(mesh.matrixWorld);
            const aim=new T.Vector3(0,0,-1).transformDirection(mesh.matrixWorld);
            const ray=new T.Raycaster(point,aim,0,half+.015-front+.065);
            const hit=ray.intersectObject(mesh)[0];
            if(!!hit===open){
              const where=d.id+' '+tag+' blocked/missing '+dx+'/'+dy;
              if(!problems.includes(where))problems.push(where);
            }
            rayChecks++;
          }
        }
      }
      if(mirrored) g.dispose();
      checks++;
    }
    normal.dispose();
  }
  check(tris.far<tris.near,JSON.stringify(tris));
  // The host currently uses a narrower group union. The batch code only reads id and draw.
  const test=asLibraryDesign(d) satisfies Design;
  if (d.portal) for(const mirrored of [false,true]) for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
    const site={x:2,z:-1,yaw,base:.43,powered:true};
    const pt=portalPosition(test,site,mirrored);
    const pos=new T.Vector3((mirrored?-1:1)*d.portal.u,d.portal.lift,d.portal.v).applyMatrix4(
      new T.Matrix4().makeRotationY(yaw).setPosition(site.x,site.base,site.z));
    assert.ok(pos.distanceTo(new T.Vector3(pt.x,pt.lift,pt.z))<1e-8);
  }
  const batch=library.batch(test,{lod:'far'},4);
  assert.equal(batch,library.batch(test,{lod:'far'},4));
  const mesh=batch.place([0,1,2,3].map(i=>({x:i*3,z:0,base:.1,yaw:i*Math.PI/2,powered:i%2===0})));
  batches.add(mesh);
  if(d.reuseOf){
    const original=all.find(s=>s.id===d.reuseOf)!;
    assert.equal(d.draw,original.draw);
    assert.equal(batch,library.batch(asLibraryDesign(original),{lod:'far'},4));
  }
  assert.equal(mesh.count,4);
  assert.equal(mesh.geometry.attributes.electric.getX(1),0);
  assert.equal(mesh.geometry.attributes.electric.getX(2),1);
  const bay=bayFor(d);
  const access=!bay?'无门洞':!bay.motor?'步行':isDispatchSite(d.type)?'步行、发车返仓':'步行、到厂装卸';
  stats.push({...d,path,crop,...tris,bytes,access,depth:bay?.depth});
}
assert.equal(batches.size,new Set(all.map(d=>d.draw)).size);
const prototypes=batches.size;
library.dispose();
mat.dispose();
console.log('Models',all.length,'types',designs.length,'matches',samples.size,'prototypes',prototypes,'geometry',checks,'rays',rayChecks);
console.table(stats.map(d=>[d.type,d.near,d.far]));
if(problems.length){console.error([...new Set(problems)].slice(0,40));process.exit(1);}
if(!process.argv.includes('--partial')){
  assert.equal(expected.size,52);
  assert.deepEqual(new Set(designs.map(d=>d.type)),expected);
  assert.equal(designs.length,expected.size);
  assert.equal(all.length,samples.size);
  writeFileSync(dir+'metrics.json',JSON.stringify({checks,rayChecks,prototypes,stats},null,2)+'\n');
}
