import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createInitialGameState } from '@/lib/simulation';
import { buildingEntrance, entranceKind } from '@/components/game/entrances';
import { createAssetLibrary, portalPosition, type Design } from '@/components/game/roam/realisticAssets';
import { bake } from '@/components/game/roam/realisticAssets/geometry';
import { designs, packId } from '@/components/game/roam/assetPacks/skyline';
import { originals, sources } from './references';
import { expected } from './expected';

const out='public/assets/isocity-packs/skyline';
const catalogue=sources();
assert.equal(packId,'skyline');
assert.equal(new Set(designs.map(d=>d.id)).size,designs.length);
assert.deepEqual(designs.map(d=>d.type).sort(),[...expected].sort());
const grid=createInitialGameState(32,'Skyline','plain',41).grid;
const empty={...grid[0][0].building,constructionProgress:100,abandoned:false,level:1};
for(const row of grid) for(const t of row) {
  t.building={...empty,type:'grass'};
  t.terrainWater=false;
  t.heightLevel=0;
}
const sampleMaterial=new T.MeshBasicMaterial({side:T.DoubleSide});
const library=createAssetLibrary(), materials=new Set<T.Material>();
const report=[], warnings=new Set<string>();
let rays=0, models=0, entrances=0;
const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3();
for(const d of designs) {
  const full:Design=d;
  const ref=catalogue.find(r=>r.type===d.type)!;
  assert.equal(d.interior==='standard',!!entranceKind(d.type),d.type+' interior');
  assert.equal(d.id,packId+':'+d.type);
  assert.deepEqual(ref.size,{width:d.size,height:d.size});
  assert.deepEqual(d.atlas,{sheet:ref.sheet,row:ref.row,col:ref.col},d.type);
  const half=d.size/2;
  const roomClearance=new T.Box3(
    new T.Vector3((entranceKind(d.type)==='office'?-.64:-.37)+.018,.032,-d.portal.v+.018),
    new T.Vector3((entranceKind(d.type)==='office'?.64:.37)-.018,.196,d.portal.v-.018));
  const triangle=new T.Triangle(a,b,c);
  const stats={near:0,far:0,nearBytes:0,farBytes:0,height:0};
  const warn=(msg:string)=>warnings.add(d.type+' '+msg);
  for(const lod of ['near','far'] as const) for(const open of [false,true]) {
    const regular=bake(d.draw,{lod,open});
    for(const mirrored of [false,true]) {
      const g=mirrored?bake(d.draw,{lod,open,mirrored}):regular;
      models++;
      const p=g.attributes.position, t=g.index!, bounds=g.boundingBox!;
      for(const attr of Object.values(g.attributes)) {
        assert.equal(attr.count,p.count);
        assert.ok(attr.array.every(Number.isFinite),d.type+' finite');
      }
      assert.equal(t.count%3,0);
      assert.ok(t.array.every(i=>i<p.count));
      assert.ok(g.boundingSphere && Number.isFinite(g.boundingSphere.radius));
      if(Math.min(bounds.min.x,bounds.min.z)<-half || Math.max(bounds.max.x,bounds.max.z)>half || bounds.min.y<-.001)
        warn(lod+' bounds '+JSON.stringify(bounds));
      if(mirrored) {
        assert.equal(p.count,regular.attributes.position.count);
        for(let i=0;i<p.count;i++) {
          const old=regular.attributes.position;
          // Signs counter-flip just their glyphs so mirrored text stays readable.
          const glyph=lod==='near' && g.attributes.surface.getZ(i)===2 &&
            ['star_cinema','retro_cinema','grand_department_store','city_zoo'].includes(d.type) && p.getY(i)>.25;
          if (!glyph) assert.ok(p.getX(i)===-old.getX(i)&&p.getY(i)===old.getY(i)&&p.getZ(i)===old.getZ(i),d.type+' mirrored vertex '+i);
        }
        for(let i=0;i<t.count;i+=3) {
          const orig=regular.index!;
          assert.ok(orig.getX(i)===t.getX(i+1)&&orig.getX(i+1)===t.getX(i)&&orig.getX(i+2)===t.getX(i+2));
        }
      } else {
        for(let i=0;i<t.count;i+=3) {
          a.fromBufferAttribute(p,t.getX(i)); b.fromBufferAttribute(p,t.getX(i+1)); c.fromBufferAttribute(p,t.getX(i+2));
          if(open && d.interior==='standard' && roomClearance.intersectsTriangle(triangle)) warn(lod+' blocked room');
          if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-21) warn(lod+' degenerate triangle at '+a.toArray().map(n=>n.toFixed(3)));
        }
      }
      if(!mirrored&&!open) {
        stats[lod]=t.count/3;
        stats[lod==='near'?'nearBytes':'farBytes']=t.array.byteLength+Object.values(g.attributes).reduce((n,v)=>n+v.array.byteLength,0);
        if(lod==='near') stats.height=Number(bounds.max.y.toFixed(3));
      }
      const mesh=new T.Mesh(g,sampleMaterial);
      const {u,v,width,height,lift}=d.portal;
      // Clear to the indoor waypoint, not merely a missing front polygon.
      for(const dx of [-.42,0,.42]) for(const r of [.12,.42,.71,.94]) {
        const ray=new T.Raycaster(new T.Vector3((mirrored?-u:u)+dx*width,lift+r*height,half+.01),new T.Vector3(0,0,-1),0,half+.01-v+.16);
        const hit=ray.intersectObject(mesh)[0];
        if(Boolean(hit)===open) warn([lod,open?'blocked':'hole',dx,r,hit?.point.z].join(' '));
        rays++;
      }
      if(mirrored) g.dispose();
    }
    regular.dispose();
  }
  assert.ok(stats.near>stats.far,d.type);
  const poses=[0,1,2,3].map(i=>({x:i*4,z:6,base:.22,yaw:i*Math.PI/2,powered:i%2===0}));
  for(const lod of ['near','far'] as const) {
    const batch=library.batch(full,{lod},4);
    assert.equal(batch,library.batch(full,{lod},4));
    const mesh=batch.place(poses);
    assert.equal(mesh.count,4);
    materials.add(mesh.material);
    poses.forEach((site,i)=>{
      const m=new T.Matrix4();
      mesh.getMatrixAt(i,m);
      assert.ok(m.determinant()>.99);
      assert.equal(mesh.geometry.attributes.electric.getX(i),+site.powered);
      const target=portalPosition(full,site);
      const pos=new T.Vector3(d.portal.u,d.portal.lift,d.portal.v).applyMatrix4(m);
      assert.ok(pos.distanceTo(new T.Vector3(target.x,target.lift,target.z))<1e-5);
      const dir=new T.Vector3(0,0,1).transformDirection(m);
      assert.ok(dir.distanceTo(new T.Vector3(Math.sin(site.yaw),0,Math.cos(site.yaw)))<1e-6);
    });
    batch.place([]);
    assert.equal(mesh.visible,false);
  }
  if(entranceKind(d.type)) for(const flipped of [false,true]) for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]]) {
    const map=grid.map(row=>row.slice());
    map[10][10]={...map[10][10],building:{...empty,type:d.type,flipped}};
    const x=10+(dx>0?d.size:dx),z=10+(dz>0?d.size:dz);
    map[z][x]={...map[z][x],building:{...empty,type:'road'}};
    const e=buildingEntrance(map,10,10)!;
    assert.ok(e,d.type);
    assert.equal(d.portal.u,e.u);
    assert.equal(d.portal.v,e.v);
    const q=portalPosition(full,{x:e.cx,z:e.cz,base:e.base,yaw:e.yaw,powered:true},flipped);
    assert.ok(Math.hypot(q.x-e.threshold.x,q.z-e.threshold.z,q.lift-e.threshold.lift)<1e-6);
    entrances++;
  }
  report.push({id:d.id,type:d.type,label:d.label,status:d.status,size:d.size,interior:d.interior,portal:d.portal,atlas:d.atlas,
    file:ref.src.source.replace(/\.png$/,'.webp'),spriteSample:[ref.x,0],...stats,detail:d.detail});
}
assert.equal(materials.size,2);
library.dispose();
sampleMaterial.dispose();
console.table(report.map(({type,near,far,height})=>({type,near,far,height})));
console.log({models,rays,entrances,materials:materials.size});
if(warnings.size) throw Error([...warnings].join('\n'));
writeFileSync(out+'/coverage.json',JSON.stringify(report,null,2)+'\n');
const summary=report.map(d=>`| ${d.label} | \`${d.type}\` | ${d.status} | ${d.size}×${d.size} | ${d.atlas.sheet} (${d.atlas.row}, ${d.atlas.col}) | ${d.near} | ${d.far} | ${d.detail} |`);
writeFileSync(out+'/coverage.md',[
  '# Skyline 建筑对照表','',
  '独立模型包，尚未写入游戏主注册表。每类一款，图集坐标从 0 开始。三角面为未镜像、关门状态。字节数、门槛坐标与复现原图所用的采样位置见 [coverage.json](coverage.json)。','',
  '| 建筑 | 类型 | 进度 | 占地 | 图集 (行, 列) | 近景 | 远景 | 特征与来源 |',
  '|---|---|---|---|---|---:|---:|---|',...summary,'',
].join('\n'));
originals().catch(e=>{console.error(e);process.exitCode=1;});
